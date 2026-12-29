import crypto from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.SUPABASE_URL || 'http://127.0.0.1:54321';
const ANON_KEY = process.env.SUPABASE_ANON_KEY || '';
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

if (!ANON_KEY || !SERVICE_ROLE_KEY) {
  console.error(
    'Missing SUPABASE_ANON_KEY or SUPABASE_SERVICE_ROLE_KEY. Start local Supabase and pass env vars (see tests/db/README.md).',
  );
  process.exit(1);
}

const adminClient = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

function createAnonClient() {
  return createClient(SUPABASE_URL, ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

async function createAuthedUser(label, role = null) {
  const email = `rls-${label}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`;
  const password = 'TestPassword!2026';

  const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { display_name: `کاربر تست ${label}` },
  });
  assert.equal(createErr, null, `Failed creating test user ${label}: ${createErr?.message}`);
  const userId = created.user.id;

  if (role) {
    const { error: roleErr } = await adminClient
      .from('user_roles')
      .upsert({ user_id: userId, role }, { onConflict: 'user_id' });
    assert.equal(roleErr, null, `Failed assigning role ${role}: ${roleErr?.message}`);
  }

  const client = createClient(SUPABASE_URL, ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { error: signInErr } = await client.auth.signInWithPassword({ email, password });
  assert.equal(signInErr, null, `Failed signing in ${label}: ${signInErr?.message}`);

  return { userId, email, password, client };
}

test('Runtime PostgreSQL Authorization & RLS Matrix', async (t) => {
  const guest = createAnonClient();
  const contributor = await createAuthedUser('contributor');
  const owner = await createAuthedUser('owner');
  const moderator = await createAuthedUser('moderator', 'moderator');
  const admin = await createAuthedUser('admin', 'admin');
  const disposableUser = await createAuthedUser('disposable', 'moderator');

  // Seed synthetic catalog fixtures via service_role (anonymized, never PII)
  const { data: sharedWork, error: workErr } = await adminClient
    .from('works')
    .insert({
      original_title: 'Test Shared Classic',
      title_en: 'Test Shared Classic',
      source_language: 'fa',
      playwright_fa: ['نویسنده نمونه یک'],
      written_year: 1352,
      written_year_calendar: 'solar',
    })
    .select('id, written_year, written_year_calendar, written_year_ce')
    .single();
  assert.equal(workErr, null, `Failed seeding shared work: ${workErr?.message}`);

  const { data: verifiedEdition, error: ed1Err } = await adminClient
    .from('farsi_editions')
    .insert({
      work_id: sharedWork.id,
      title_fa: 'نمایشنامه تاییدشده نمونه',
      publisher: 'نشر نمونه',
      publication_status: 'published',
      publication_year_solar: 1390,
      original_year: 1352,
      original_year_calendar: 'solar',
      is_verified: true,
      is_auto_hidden: false,
      submitter_name: 'ارسال‌کننده خصوصی',
      submitter_email: 'private-submitter@example.test',
      submitted_by: owner.userId,
    })
    .select('id')
    .single();
  assert.equal(ed1Err, null, `Failed seeding verified edition: ${ed1Err?.message}`);

  const { data: hiddenEdition, error: edHiddenErr } = await adminClient
    .from('farsi_editions')
    .insert({
      work_id: sharedWork.id,
      title_fa: 'نمایشنامه مخفی‌شده نمونه',
      publisher: 'نشر نمونه',
      publication_status: 'published',
      is_verified: true,
      is_auto_hidden: true,
      submitted_by: owner.userId,
    })
    .select('id')
    .single();
  assert.equal(edHiddenErr, null, `Failed seeding hidden edition: ${edHiddenErr?.message}`);

  const { data: unverifiedPublishedEdition, error: edUnverErr } = await adminClient
    .from('farsi_editions')
    .insert({
      work_id: sharedWork.id,
      title_fa: 'نمایشنامه چاپی تاییدنشده نمونه',
      publisher: 'نشر نمونه',
      publication_status: 'published',
      is_verified: false,
      is_auto_hidden: false,
      submitted_by: owner.userId,
    })
    .select('id')
    .single();
  assert.equal(edUnverErr, null, `Failed seeding unverified published edition: ${edUnverErr?.message}`);

  const { data: ownerUnproducedEdition, error: edUnprodErr } = await adminClient
    .from('farsi_editions')
    .insert({
      work_id: sharedWork.id,
      title_fa: 'نمایشنامه اجرانشده مالک نمونه',
      publication_status: 'unproduced',
      synopsis: 'خلاصه آزمایشی به اندازه کافی طولانی برای آزمون امنیت ویرایش نمایشنامه اجرانشده مالک.',
      is_verified: false,
      is_auto_hidden: false,
      submitted_by: owner.userId,
    })
    .select('id')
    .single();
  assert.equal(edUnprodErr, null, `Failed seeding owner unproduced edition: ${edUnprodErr?.message}`);

  t.after(async () => {
    await adminClient
      .from('pending_submissions')
      .delete()
      .contains('payload', { probe_tag: '__rls_rate_limit_probe__' });
    await adminClient.from('person_contact_requests').delete().eq('requester_user_id', contributor.userId);
    await adminClient.from('user_library_entries').delete().eq('user_id', owner.userId);
    await adminClient.from('farsi_editions').delete().eq('work_id', sharedWork.id);
    await adminClient.from('works').delete().eq('id', sharedWork.id);
    for (const u of [contributor, owner, moderator, admin, disposableUser]) {
      await adminClient.auth.admin.deleteUser(u.userId).catch(() => {});
    }
  });

  await t.test('1. Public catalog visibility & hidden/unverified isolation across roles', async () => {
    const probedIds = [verifiedEdition.id, hiddenEdition.id, unverifiedPublishedEdition.id];

    // Guest can read verified non-hidden edition, never auto-hidden or unverified published
    const { data: guestRows, error: guestErr } = await guest
      .from('farsi_editions')
      .select('id, title_fa, is_verified')
      .in('id', probedIds);
    assert.equal(guestErr, null, `Guest select failed: ${guestErr?.message}`);
    assert.deepEqual(
      (guestRows || []).map((r) => r.id),
      [verifiedEdition.id],
      'Guest must only see verified, non-hidden published editions',
    );

    // Other contributor also cannot see hidden or unverified published edition
    const { data: contribRows, error: contribErr } = await contributor.client
      .from('farsi_editions')
      .select('id')
      .in('id', probedIds);
    assert.equal(contribErr, null, `Contributor select failed: ${contribErr?.message}`);
    assert.deepEqual(
      (contribRows || []).map((r) => r.id),
      [verifiedEdition.id],
      'Non-moderator contributor must not see hidden or unverified published editions',
    );

    // Moderator sees all 3 including hidden and unverified
    const { data: modRows, error: modErr } = await moderator.client
      .from('farsi_editions')
      .select('id')
      .in('id', probedIds);
    assert.equal(modErr, null, `Moderator select failed: ${modErr?.message}`);
    assert.equal((modRows || []).length, 3, 'Moderator should see verified, hidden, and unverified editions');
  });

  await t.test('2. Column-level privacy: anon cannot read private submitter/account-UUID columns directly', async () => {
    for (const col of ['submitter_email', 'submitter_name', 'submitted_by', 'script_sample_path']) {
      const { error } = await guest
        .from('farsi_editions')
        .select(`id, ${col}`)
        .eq('id', verifiedEdition.id);
      assert.notEqual(
        error,
        null,
        `Anonymous direct SELECT on farsi_editions.${col} MUST be denied by column grants`,
      );
    }

    // Account UUID columns on public tables must not be readable by anon
    const hiddenAnonColumns = [
      ['app_settings', 'updated_by'],
      ['productions', 'submitted_by'],
      ['person_profiles', 'updated_by'],
      ['publisher_profiles', 'updated_by'],
      ['curated_lists', 'created_by'],
      ['curated_list_items', 'added_by'],
    ];
    for (const [table, col] of hiddenAnonColumns) {
      const { error } = await guest.from(table).select(col).limit(1);
      assert.notEqual(
        error,
        null,
        `Anonymous direct SELECT on ${table}.${col} MUST be denied by column grants`,
      );
    }

    // Non-admin authenticated users also cannot read internal actor UUID columns directly
    for (const [table, col] of hiddenAnonColumns) {
      const { error: authColErr } = await contributor.client.from(table).select(col).limit(1);
      assert.notEqual(
        authColErr,
        null,
        `Authenticated direct SELECT on ${table}.${col} MUST be denied by column grants`,
      );
    }
  });

  await t.test('3. HIGH #1 Regression: direct anon pending_submissions blocked, 64 KB cap enforced, and per-IP throttle isolated', async () => {
    // Direct anonymous PostgREST inserts MUST be blocked so guests cannot bypass the
    // IP-aware `submit-guest-intake` Edge Function.
    const { error: directGuestErr } = await guest.from('pending_submissions').insert({
      action_type: 'new_submission',
      payload: {
        probe_tag: '__rls_rate_limit_probe__',
        title_fa: 'تلاش مستقیم مهمان',
      },
    });
    assert.notEqual(
      directGuestErr,
      null,
      'Direct anonymous pending_submissions INSERT MUST be denied (must route through submit-guest-intake Edge Function)',
    );

    // Oversized (>64 KB) authenticated payload MUST still be rejected by the DB trigger
    // Use incompressible random hex bytes (~120 KB) so TOAST compression cannot shrink below 64 KB
    const hugeSynopsis = crypto.randomBytes(60_000).toString('hex');
    const { error: hugeErr } = await contributor.client.from('pending_submissions').insert({
      action_type: 'new_submission',
      submitted_by: contributor.userId,
      payload: {
        probe_tag: '__rls_rate_limit_probe__',
        title_fa: 'تست حجم زیاد',
        synopsis: hugeSynopsis,
      },
    });
    assert.notEqual(hugeErr, null, 'Oversized (>64KB) pending_submission MUST be rejected');

    // Non-service roles MUST NOT be able to execute check_guest_intake_throttle directly
    const { error: anonThrottleErr } = await guest.rpc('check_guest_intake_throttle', {
      p_bucket_key: 'guest_ip:submission:probe_anon',
      p_max_hits: 2,
      p_window_seconds: 600,
    });
    assert.notEqual(anonThrottleErr, null, 'anon MUST NOT be allowed to call check_guest_intake_throttle');

    const { error: authThrottleErr } = await contributor.client.rpc('check_guest_intake_throttle', {
      p_bucket_key: 'guest_ip:submission:probe_auth',
      p_max_hits: 2,
      p_window_seconds: 600,
    });
    assert.notEqual(authThrottleErr, null, 'authenticated MUST NOT be allowed to call check_guest_intake_throttle');

    // Service-role per-IP buckets MUST isolate IP A from IP B
    const bucketA = `guest_ip:submission:__rls_probe_a_${Date.now()}`;
    const bucketB = `guest_ip:submission:__rls_probe_b_${Date.now()}`;
    try {
      const rA1 = await adminClient.rpc('check_guest_intake_throttle', {
        p_bucket_key: bucketA,
        p_max_hits: 2,
        p_window_seconds: 600,
      });
      const rA2 = await adminClient.rpc('check_guest_intake_throttle', {
        p_bucket_key: bucketA,
        p_max_hits: 2,
        p_window_seconds: 600,
      });
      const rA3 = await adminClient.rpc('check_guest_intake_throttle', {
        p_bucket_key: bucketA,
        p_max_hits: 2,
        p_window_seconds: 600,
      });
      assert.equal(rA1.data, true, 'IP A hit 1/2 should be allowed');
      assert.equal(rA2.data, true, 'IP A hit 2/2 should be allowed');
      assert.equal(rA3.data, false, 'IP A hit 3/2 MUST be throttled');

      const rB1 = await adminClient.rpc('check_guest_intake_throttle', {
        p_bucket_key: bucketB,
        p_max_hits: 2,
        p_window_seconds: 600,
      });
      assert.equal(rB1.data, true, 'IP B hit 1/2 MUST remain allowed after IP A is throttled');
    } finally {
      await adminClient.from('edition_interaction_throttle').delete().in('bucket_key', [bucketA, bucketB]);
    }
  });

  await t.test('4. HIGH #2 Regression: confirmed user cannot rewrite shared verified work written_year', async () => {
    // Contributor attaches an unproduced play to the existing shared work via RPC (takes p_play jsonb)
    const { data: createdPlay, error: createRpcErr } = await contributor.client.rpc('create_unproduced_play', {
      p_play: {
        title_fa: 'نسخه آزمایشی کاربر',
        playwright_fa: ['نویسنده نمونه یک'],
        source_language: 'fa',
        existing_work_id: sharedWork.id,
        original_year: 1352,
        original_year_calendar: 'solar',
        synopsis: 'خلاصه آزمایشی به اندازه کافی طولانی برای آزمون جلوگیری از تغییر سال نگارش اثر مشترک.',
      },
    });
    assert.equal(createRpcErr, null, `create_unproduced_play RPC error: ${createRpcErr?.message}`);
    assert.equal(createdPlay?.success, true, `create_unproduced_play failed: ${createdPlay?.error}`);
    const editionId = createdPlay?.edition_id;
    assert.ok(editionId, 'Expected created edition_id from create_unproduced_play');

    // Now contributor attempts to change the year to 1 via update_unproduced_play_by_owner
    await contributor.client.rpc('update_unproduced_play_by_owner', {
      p_edition_id: editionId,
      p_play: {
        title_fa: 'نسخه آزمایشی کاربر',
        original_year: 1,
        original_year_calendar: 'solar',
      },
    });

    // Guard trigger `aaa_guard_shared_work_year` must keep shared work & verified edition untouched
    const { data: afterWork } = await adminClient
      .from('works')
      .select('written_year, written_year_calendar')
      .eq('id', sharedWork.id)
      .single();
    assert.equal(afterWork?.written_year, 1352, 'Shared work written_year must remain 1352');
    assert.equal(afterWork?.written_year_calendar, 'solar');

    const { data: afterVerifiedEd } = await adminClient
      .from('farsi_editions')
      .select('original_year')
      .eq('id', verifiedEdition.id)
      .single();
    assert.equal(afterVerifiedEd?.original_year, 1352, 'Verified sibling edition original_year must remain 1352');

    // Clean up contributor's unproduced edition
    await adminClient.from('farsi_editions').delete().eq('id', editionId);
  });

  await t.test('5. Edit another user’s work / unproduced play denied for contributor', async () => {
    const { data: otherEditRes, error: otherEditErr } = await contributor.client.rpc(
      'update_unproduced_play_by_owner',
      {
        p_edition_id: ownerUnproducedEdition.id,
        p_play: { title_fa: 'تغییر غیرمجاز' },
      },
    );
    assert.ok(
      otherEditErr !== null || otherEditRes?.success === false,
      'Contributor must NOT edit another user’s unproduced play',
    );

    // Direct UPDATE on farsi_editions by contributor must affect 0 rows or error
    const { data: directUpdated, error: directErr } = await contributor.client
      .from('farsi_editions')
      .update({ title_fa: 'تغییر مستقیم غیرمجاز' })
      .eq('id', verifiedEdition.id)
      .select('id');
    assert.ok(
      directErr !== null || !directUpdated || directUpdated.length === 0,
      'Direct UPDATE on farsi_editions must be denied for non-moderator contributor',
    );
  });

  await t.test('6. Role escalation attempts blocked for guest, contributor, and moderator; allowed for admin', async () => {
    for (const [name, client] of [
      ['guest', guest],
      ['contributor', contributor.client],
      ['moderator', moderator.client],
    ]) {
      const { error: directRoleErr } = await client.from('user_roles').insert({
        user_id: contributor.userId,
        role: 'admin',
      });
      assert.notEqual(directRoleErr, null, `${name} MUST NOT directly insert into user_roles`);

      const { data: rpcRoleRes, error: rpcRoleErr } = await client.rpc('admin_set_user_role', {
        p_target_user_id: contributor.userId,
        p_new_role: 'admin',
      });
      assert.ok(
        rpcRoleErr !== null || rpcRoleRes?.success === false,
        `${name} MUST NOT escalate roles via admin_set_user_role`,
      );
    }

    // Admin CAN change a user’s role and demote them
    const { data: demoteRes, error: demoteErr } = await admin.client.rpc('admin_set_user_role', {
      p_target_user_id: disposableUser.userId,
      p_new_role: 'contributor',
    });
    assert.equal(demoteErr, null, `Admin role update RPC error: ${demoteErr?.message}`);
    assert.equal(demoteRes?.success, true, `Admin role update failed: ${demoteRes?.error}`);
  });

  await t.test('7. Access revocation immediately after role demotion', async () => {
    // disposableUser was demoted from moderator -> contributor in test 6
    const { data: hiddenCheck } = await disposableUser.client
      .from('farsi_editions')
      .select('id')
      .eq('id', hiddenEdition.id);
    assert.deepEqual(
      hiddenCheck || [],
      [],
      'Demoted moderator must immediately lose visibility to hidden editions',
    );
  });

  await t.test('8. Personal library & private lending privacy + contact request ownership', async () => {
    // Owner saves a private owned book in their library
    const { error: libErr } = await owner.client.from('user_library_entries').insert({
      user_id: owner.userId,
      edition_id: verifiedEdition.id,
      reading_status: 'read',
      is_owned: true,
      lending_status: 'private',
      personal_note: 'یادداشت کاملاً خصوصی',
    });
    assert.equal(libErr, null, `Owner library insert failed: ${libErr?.message}`);

    // Contributor cannot read owner's private library rows
    const { data: snoopedLib } = await contributor.client
      .from('user_library_entries')
      .select('id, personal_note')
      .eq('user_id', owner.userId);
    assert.deepEqual(snoopedLib || [], [], 'Other users must NEVER read another user’s private library entries');

    // Guest cannot read any library entries
    const { data: guestLib, error: guestLibErr } = await guest.from('user_library_entries').select('id');
    assert.ok(
      guestLibErr !== null || (guestLib || []).length === 0,
      'Guest must NEVER read user_library_entries',
    );

    // Contact request privacy: contributor sends to owner; third party (moderator) cannot read it
    const { data: reqRow, error: reqErr } = await adminClient
      .from('person_contact_requests')
      .insert({
        requester_user_id: contributor.userId,
        target_user_id: owner.userId,
        person_name: 'نویسنده نمونه یک',
        person_name_norm: 'نویسنده نمونه یک',
        person_role: 'playwright',
        subject_type: 'read_script',
        requester_name: 'کاربر تست مشارکت‌کننده',
        message: 'درخواست خصوصی تست برای آزمون امنیت و مالکیت پیام‌ها.',
      })
      .select('id')
      .single();
    assert.equal(reqErr, null, `Seed contact request failed: ${reqErr?.message}`);

    const { data: outsiderRead } = await moderator.client
      .from('person_contact_requests')
      .select('id')
      .eq('id', reqRow.id);
    assert.deepEqual(outsiderRead || [], [], 'Non-participant must not read private contact requests');

    const { data: ownerRead } = await owner.client
      .from('person_contact_requests')
      .select('id')
      .eq('id', reqRow.id);
    assert.equal((ownerRead || []).length, 1, 'Target recipient must be able to read their contact request');
  });

  await t.test('9. Private storage script-samples isolation (direct client uploads blocked; cross-user download/overwrite/delete blocked)', async () => {
    const fakePdf = new TextEncoder().encode('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF\n');
    const ownerPath = `${owner.userId}/11111111-1111-4111-8111-111111111111.pdf`;
    const foreignNewPath = `${owner.userId}/22222222-2222-4222-8222-222222222222.pdf`;

    // 1. Direct client INSERT must be blocked even for the owner (must go through upload-script-sample Edge Function)
    const { error: directOwnerInsertErr } = await owner.client.storage
      .from('script-samples')
      .upload(ownerPath, fakePdf, { contentType: 'application/pdf', upsert: false });
    assert.notEqual(
      directOwnerInsertErr,
      null,
      'Direct client Storage INSERT on script-samples must be blocked so server-side PDF verification cannot be bypassed',
    );

    // 2. Seed a real verified PDF object via service_role (simulating upload-script-sample Edge Function)
    const { error: adminSeedErr } = await adminClient.storage
      .from('script-samples')
      .upload(ownerPath, fakePdf, { contentType: 'application/pdf', upsert: true });
    assert.equal(
      adminSeedErr,
      null,
      `Service-role upload into script-samples must succeed, got: ${adminSeedErr?.message}`,
    );

    try {
      // Owner can read back their own object
      const { data: ownerBlob, error: ownerDlErr } = await owner.client.storage
        .from('script-samples')
        .download(ownerPath);
      assert.equal(ownerDlErr, null, `Owner must be able to download own sample: ${ownerDlErr?.message}`);
      assert.ok(ownerBlob && ownerBlob.size === fakePdf.byteLength, 'Owner download size must match uploaded bytes');

      // 3. Contributor (User B) tries uploading a new file into owner's folder -> MUST fail
      const { error: crossInsertErr } = await contributor.client.storage
        .from('script-samples')
        .upload(foreignNewPath, fakePdf, { contentType: 'application/pdf', upsert: false });
      assert.notEqual(
        crossInsertErr,
        null,
        'Contributor must NOT insert a new file into another user’s script-samples prefix',
      );

      // 4. Contributor (User B) tries overwriting owner's existing file -> MUST fail
      const spoofedBytes = new TextEncoder().encode('%PDF-1.4\nspoof\n%%EOF\n');
      const { error: crossOverwriteErr } = await contributor.client.storage
        .from('script-samples')
        .upload(ownerPath, spoofedBytes, { contentType: 'application/pdf', upsert: true });
      assert.notEqual(
        crossOverwriteErr,
        null,
        'Contributor must NOT overwrite another user’s existing script-samples object',
      );

      // 5. Contributor (User B) tries downloading owner's existing file -> MUST fail
      const { data: contribDlData, error: contribDlErr } = await contributor.client.storage
        .from('script-samples')
        .download(ownerPath);
      assert.ok(
        contribDlErr !== null || contribDlData === null,
        'Contributor must NOT download another user’s private script-samples object',
      );

      // 6. Signed-out guest tries downloading owner's existing file -> MUST fail
      const { data: guestDlData, error: guestDlErr } = await guest.storage
        .from('script-samples')
        .download(ownerPath);
      assert.ok(
        guestDlErr !== null || guestDlData === null,
        'Guest must NOT download an existing object from private script-samples bucket',
      );

      // 7. Contributor (User B) tries deleting owner's existing file -> MUST fail or delete 0 rows
      const { data: contribRemoveData, error: contribRemoveErr } = await contributor.client.storage
        .from('script-samples')
        .remove([ownerPath]);
      assert.ok(
        contribRemoveErr !== null || (contribRemoveData || []).length === 0,
        'Contributor must NOT delete another user’s script-samples object',
      );

      // 8. Integrity check: Owner's object still exists untouched with original bytes
      const { data: afterAttackBlob, error: afterAttackErr } = await owner.client.storage
        .from('script-samples')
        .download(ownerPath);
      assert.equal(afterAttackErr, null, 'Owner object must still exist after unauthorized delete/overwrite attempts');
      const afterBytes = new Uint8Array(await afterAttackBlob.arrayBuffer());
      assert.deepEqual(
        Array.from(afterBytes),
        Array.from(fakePdf),
        'Owner object bytes must remain completely unmodified after cross-user attack attempts',
      );
    } finally {
      await adminClient.storage.from('script-samples').remove([ownerPath, foreignNewPath]).catch(() => {});
    }
  });

  await t.test('10. P2 Concurrency Regression: parallel burst cannot bypass per-user submission rate limit', async () => {
    const burstUser = await createAuthedUser('burst');
    try {
      // Seed 27 submissions first, then launch 10 concurrent single-row inserts in parallel.
      // With advisory locking, at most 3 of the 10 concurrent requests may succeed (total <= 30).
      const initial27 = Array.from({ length: 27 }, (_, i) => ({
        action_type: 'new_submission',
        submitted_by: burstUser.userId,
        payload: {
          probe_tag: '__rls_rate_limit_probe__',
          title_fa: `تست همزمانی اولیه ${i + 1}`,
          seq: i + 1,
        },
      }));
      const { error: seedErr } = await burstUser.client.from('pending_submissions').insert(initial27);
      assert.equal(seedErr, null, `Initial 27 user submissions should succeed, got: ${seedErr?.message}`);

      const parallelResults = await Promise.all(
        Array.from({ length: 10 }, (_, idx) =>
          burstUser.client.from('pending_submissions').insert({
            action_type: 'new_submission',
            submitted_by: burstUser.userId,
            payload: {
              probe_tag: '__rls_rate_limit_probe__',
              title_fa: `تست همزمانی موازی ${idx + 1}`,
              seq: 28 + idx,
            },
          }),
        ),
      );

      const succeeded = parallelResults.filter((r) => !r.error).length;
      const rejected = parallelResults.filter((r) => Boolean(r.error)).length;
      assert.equal(succeeded, 3, `Expected exactly 3 concurrent inserts to succeed (cap 30), got ${succeeded}`);
      assert.equal(rejected, 7, `Expected 7 concurrent inserts to be rejected by rate limit, got ${rejected}`);
    } finally {
      await adminClient.from('pending_submissions').delete().eq('submitted_by', burstUser.userId);
      await adminClient.auth.admin.deleteUser(burstUser.userId).catch(() => {});
    }
  });

  await t.test('11. S3 Regression: auto-hidden edition hides its parent book from public roles', async () => {
    const { data: hiddenBook, error: bookErr } = await adminClient
      .from('books')
      .insert({
        title_fa: 'کتاب دارای نسخه مخفی نمونه',
        publisher: 'نشر نمونه',
      })
      .select('id')
      .single();
    assert.equal(bookErr, null, `Failed seeding hidden book: ${bookErr?.message}`);

    try {
      const { error: linkErr } = await adminClient
        .from('farsi_editions')
        .update({ book_id: hiddenBook.id })
        .eq('id', hiddenEdition.id);
      assert.equal(linkErr, null, `Failed linking hiddenEdition to book: ${linkErr?.message}`);

      const { data: guestBook } = await guest.from('books').select('id').eq('id', hiddenBook.id);
      assert.deepEqual(guestBook || [], [], 'Guest must not see book whose only edition is auto-hidden');

      const { data: contribBook } = await contributor.client.from('books').select('id').eq('id', hiddenBook.id);
      assert.deepEqual(contribBook || [], [], 'Contributor must not see book whose only edition is auto-hidden');

      const { data: modBook } = await moderator.client.from('books').select('id').eq('id', hiddenBook.id);
      assert.equal((modBook || []).length, 1, 'Moderator should still see book with auto-hidden edition');
    } finally {
      await adminClient.from('farsi_editions').update({ book_id: null }).eq('id', hiddenEdition.id);
      await adminClient.from('books').delete().eq('id', hiddenBook.id);
    }
  });

  await t.test('12. S2 Regression: 3 brand-new throwaway accounts cannot sybil auto-hide an edition', async () => {
    const sybils = await Promise.all([
      createAuthedUser('sybil1'),
      createAuthedUser('sybil2'),
      createAuthedUser('sybil3'),
    ]);
    try {
      let lastRes = null;
      for (const s of sybils) {
        const { data, error } = await s.client.rpc('report_edition_flag', {
          p_edition_id: ownerUnproducedEdition.id,
          p_flag_type: 'spam',
          p_description: 'گزارش آزمون مقاومت در برابر حساب‌های تازه',
        });
        assert.equal(error, null, `report_edition_flag RPC error: ${error?.message}`);
        assert.equal(data?.success, true, `report_edition_flag failed: ${data?.error}`);
        lastRes = data;
      }

      assert.equal(lastRes?.distinct_flag_count, 3, 'All 3 flags should still be logged for moderator review');
      assert.equal(lastRes?.trusted_flag_count, 0, 'Brand-new (<24h) accounts must not count as trusted auto-hide votes');
      assert.equal(lastRes?.auto_hidden, false, 'Edition must NOT be auto-hidden by 3 brand-new accounts');

      const { data: edAfter } = await adminClient
        .from('farsi_editions')
        .select('is_auto_hidden, flag_count')
        .eq('id', ownerUnproducedEdition.id)
        .single();
      assert.equal(edAfter?.is_auto_hidden, false, 'farsi_editions.is_auto_hidden must stay false');
      assert.equal(edAfter?.flag_count, 3, 'flag_count should reflect open flags queued for moderators');
    } finally {
      await adminClient.from('flags').delete().eq('edition_id', ownerUnproducedEdition.id);
      await adminClient
        .from('farsi_editions')
        .update({ flag_count: 0, is_auto_hidden: false, auto_hidden_at: null })
        .eq('id', ownerUnproducedEdition.id);
      for (const s of sybils) {
        await adminClient.auth.admin.deleteUser(s.userId).catch(() => {});
      }
    }
  });

  await t.test('13. S4 & Notification Claim Concurrency: real PostgreSQL atomic claim & contact-request lock', async () => {
    const sender = await createAuthedUser('contact-sender');
    try {
      // Ensure owner accepts contact requests on their unproduced play
      const { error: profileUpsertErr } = await adminClient
        .from('user_profiles')
        .upsert({ user_id: owner.userId, accept_contact_requests: true }, { onConflict: 'user_id' });
      assert.equal(profileUpsertErr, null, `Failed upserting owner profile: ${profileUpsertErr?.message}`);

      const { error: allowContactErr } = await adminClient
        .from('farsi_editions')
        .update({ allow_contact_requests: true })
        .eq('id', ownerUnproducedEdition.id);
      assert.equal(allowContactErr, null, `Failed enabling allow_contact_requests: ${allowContactErr?.message}`);

      // Fire 6 parallel contact-request submissions from the same user to the same edition/owner.
      // Advisory locking in submit_person_contact_request must allow exactly 1 pending row.
      const submitBurst = await Promise.all(
        Array.from({ length: 6 }, (_, idx) =>
          sender.client.rpc('submit_person_contact_request', {
            p_person_name: 'نویسنده نمونه یک',
            p_person_role: 'playwright',
            p_subject_type: 'read_script',
            p_message: `پیام آزمایشی همزمانی شماره ${idx + 1} برای بررسی قفل تراکنشی.`,
            p_requester_name: 'کاربر تست همزمانی',
            p_edition_id: ownerUnproducedEdition.id,
          }),
        ),
      );
      const created = submitBurst.filter((r) => !r.error && r.data?.success === true);
      assert.equal(
        created.length,
        1,
        `Expected exactly 1 concurrent submit_person_contact_request to succeed, got ${created.length}`,
      );
      const requestId = created[0].data.request_id;
      assert.ok(requestId, 'Expected request_id from winning submit_person_contact_request');

      // Now simulate 10 concurrent notify-contact-request Edge Function invocations racing to
      // atomically claim the pending notification row via PostgREST conditional UPDATE.
      const nowIso = new Date().toISOString();
      const claimBurst = await Promise.all(
        Array.from({ length: 10 }, () =>
          adminClient
            .from('person_contact_requests')
            .update({
              email_notification_status: 'sending',
              email_notification_attempts: 1,
              email_notification_updated_at: nowIso,
              email_notification_last_error: null,
            })
            .eq('id', requestId)
            .eq('requester_user_id', sender.userId)
            .eq('email_notification_status', 'pending')
            .select('id'),
        ),
      );
      const claimErrors = claimBurst.filter((r) => r.error);
      assert.equal(
        claimErrors.length,
        0,
        `Unexpected errors during notification claim burst: ${claimErrors.map((r) => r.error?.message).join('; ')}`,
      );
      const claimWinners = claimBurst.filter((r) => !r.error && Array.isArray(r.data) && r.data.length === 1);
      assert.equal(
        claimWinners.length,
        1,
        `Expected exactly 1 concurrent notification claim to win in PostgreSQL, got ${claimWinners.length}`,
      );
    } finally {
      await adminClient.from('person_contact_requests').delete().eq('requester_user_id', sender.userId);
      await adminClient.auth.admin.deleteUser(sender.userId).catch(() => {});
    }
  });

  await t.test('14. S4 Daily Cap Concurrency: 7 parallel contact requests to distinct recipients enforce 5/24h cap', async () => {
    const dailySender = await createAuthedUser('daily-sender');
    const targets = [];
    const targetEditionIds = [];
    try {
      for (let i = 1; i <= 7; i += 1) {
        const target = await createAuthedUser(`daily-target-${i}`);
        targets.push(target);

        const { error: profErr } = await adminClient
          .from('user_profiles')
          .upsert({ user_id: target.userId, accept_contact_requests: true }, { onConflict: 'user_id' });
        assert.equal(profErr, null, `Failed upserting target-${i} profile: ${profErr?.message}`);

        const { data: ed, error: edErr } = await adminClient
          .from('farsi_editions')
          .insert({
            work_id: sharedWork.id,
            title_fa: `نمایشنامه تست سقف روزانه ${i}`,
            publication_status: 'unproduced',
            synopsis: 'خلاصه آزمایشی به اندازه کافی طولانی برای آزمون همزمانی سقف روزانه درخواست‌های تماس.',
            allow_contact_requests: true,
            is_verified: false,
            is_auto_hidden: false,
            submitted_by: target.userId,
          })
          .select('id')
          .single();
        assert.equal(edErr, null, `Failed seeding target-${i} unproduced edition: ${edErr?.message}`);
        targetEditionIds.push(ed.id);
      }

      const burst = await Promise.all(
        targetEditionIds.map((editionId, idx) =>
          dailySender.client.rpc('submit_person_contact_request', {
            p_person_name: `نویسنده مقصد ${idx + 1}`,
            p_person_role: 'playwright',
            p_subject_type: 'read_script',
            p_message: `پیام آزمایشی سقف روزانه شماره ${idx + 1} برای بررسی قفل همزمانی پنج درخواست در ۲۴ ساعت.`,
            p_requester_name: 'کاربر تست سقف روزانه',
            p_edition_id: editionId,
          }),
        ),
      );

      const rpcErrors = burst.filter((r) => r.error);
      assert.equal(
        rpcErrors.length,
        0,
        `Unexpected RPC errors during daily-cap burst: ${rpcErrors.map((r) => r.error?.message).join('; ')}`,
      );

      const succeeded = burst.filter((r) => !r.error && r.data?.success === true);
      const rejected = burst.filter((r) => !r.error && r.data?.success === false);
      assert.equal(succeeded.length, 5, `Expected exactly 5 requests to succeed (5/24h cap), got ${succeeded.length}`);
      assert.equal(rejected.length, 2, `Expected exactly 2 requests to be rejected by 5/24h cap, got ${rejected.length}`);
      for (const r of rejected) {
        assert.match(
          String(r.data?.error || ''),
          /سقف ارسال درخواست تماس/,
          `Expected 24-hour cap error message, got: ${r.data?.error}`,
        );
      }
    } finally {
      await adminClient.from('person_contact_requests').delete().eq('requester_user_id', dailySender.userId);
      if (targetEditionIds.length > 0) {
        await adminClient.from('farsi_editions').delete().in('id', targetEditionIds);
      }
      await adminClient.auth.admin.deleteUser(dailySender.userId).catch(() => {});
      for (const target of targets) {
        await adminClient.auth.admin.deleteUser(target.userId).catch(() => {});
      }
    }
  });

  await t.test('15. Admin Controls, Suspensions & Platform Kill Switches', async () => {
    const suspendedTarget = await createAuthedUser('suspend-target');
    const secondAdmin = await createAuthedUser('second-admin', 'admin');
    try {
      // 15a. Non-admin can read public app_settings, cannot read private ones (is_public = false), and cannot write
      const { data: contribPublicSettings, error: contribPublicErr } = await contributor.client
        .from('app_settings')
        .select('key')
        .in('key', ['guest_submissions_enabled', 'contact_relay_paused']);
      assert.equal(contribPublicErr, null, `Reading public app_settings should succeed: ${contribPublicErr?.message}`);
      assert.equal(
        (contribPublicSettings || []).length,
        2,
        'Public app_settings keys (guest_submissions_enabled, contact_relay_paused) should be readable',
      );

      const { data: contribPrivateSettings, error: contribSettingsErr } = await contributor.client
        .from('app_settings')
        .select('key')
        .eq('key', 'auto_hide_flag_threshold');
      assert.equal(contribSettingsErr, null, `Reading app_settings should not error: ${contribSettingsErr?.message}`);
      assert.equal(
        (contribPrivateSettings || []).length,
        0,
        'Non-admin must not read non-public app_settings rows (auto_hide_flag_threshold)',
      );

      const { data: adminPrivateSettings, error: adminSettingsErr } = await admin.client
        .from('app_settings')
        .select('key')
        .eq('key', 'auto_hide_flag_threshold');
      assert.equal(adminSettingsErr, null, `Admin reading app_settings should succeed: ${adminSettingsErr?.message}`);
      assert.equal(
        (adminPrivateSettings || []).length,
        1,
        'Admin must be able to read non-public app_settings rows',
      );

      const { error: directSettingWriteErr } = await contributor.client
        .from('app_settings')
        .update({ value: false })
        .eq('key', 'guest_submissions_enabled');
      assert.notEqual(directSettingWriteErr, null, 'Non-admin must be blocked from updating app_settings');

      const { data: nonAdminSuspendRes, error: nonAdminSuspendRpcErr } = await moderator.client.rpc(
        'admin_set_user_suspension',
        {
          p_target_user_id: suspendedTarget.userId,
          p_suspend: true,
          p_reason: 'unauthorized attempt',
        },
      );
      assert.ok(
        nonAdminSuspendRpcErr !== null || nonAdminSuspendRes?.success === false,
        'Moderator must be rejected by admin_set_user_suspension',
      );

      const { data: nonAdminSettingsRes, error: nonAdminSettingsRpcErr } = await moderator.client.rpc(
        'admin_update_setting',
        {
          p_key: 'guest_submissions_enabled',
          p_value: false,
        },
      );
      assert.ok(
        nonAdminSettingsRpcErr !== null || nonAdminSettingsRes?.success === false,
        'Moderator must be rejected by admin_update_setting',
      );

      const { error: nonAdminOpsErr } = await moderator.client.rpc('admin_list_operations_health');
      assert.notEqual(nonAdminOpsErr, null, 'Moderator must not call admin_list_operations_health');

      // 15b. Admin cannot self-suspend or suspend another admin
      const { data: selfSuspendRes, error: selfSuspendErr } = await admin.client.rpc('admin_set_user_suspension', {
        p_target_user_id: admin.userId,
        p_suspend: true,
        p_reason: 'self test',
      });
      assert.ok(
        selfSuspendErr !== null || selfSuspendRes?.success === false,
        'Admin must not be able to self-suspend',
      );

      const { data: otherAdminSuspendRes, error: otherAdminSuspendErr } = await admin.client.rpc(
        'admin_set_user_suspension',
        {
          p_target_user_id: secondAdmin.userId,
          p_suspend: true,
          p_reason: 'other admin test',
        },
      );
      assert.ok(
        otherAdminSuspendErr !== null || otherAdminSuspendRes?.success === false,
        'Admin must not suspend another admin directly',
      );

      // 15c. Admin suspends contributor -> suspended user cannot submit, flag, or self-unsuspend
      const { data: suspendRes, error: suspendErr } = await admin.client.rpc('admin_set_user_suspension', {
        p_target_user_id: suspendedTarget.userId,
        p_suspend: true,
        p_reason: 'تست تعلیق امنیتی',
        p_expires_at: null,
      });
      assert.equal(suspendErr, null, `Admin suspension should succeed: ${suspendErr?.message}`);
      assert.equal(suspendRes?.success, true, 'Suspension RPC should return success: true');
      assert.equal(suspendRes?.suspended, true, 'Suspension RPC should confirm suspended: true');

      // Suspended user cannot delete their own user_suspensions row
      const { error: selfUnsuspendErr } = await suspendedTarget.client
        .from('user_suspensions')
        .delete()
        .eq('user_id', suspendedTarget.userId);
      assert.notEqual(selfUnsuspendErr, null, 'Suspended user must not delete their own user_suspensions row');

      // Suspension-status privacy: self-check & admin check succeed; cross-user probes by contributor/moderator fail
      const { data: selfSuspendedCheck, error: selfSuspendedErr } = await suspendedTarget.client.rpc('is_user_suspended');
      assert.equal(selfSuspendedErr, null, `Self is_user_suspended() check should succeed: ${selfSuspendedErr?.message}`);
      assert.equal(selfSuspendedCheck, true, 'Suspended user self-check must return true');

      const { data: contribSelfCheck, error: contribSelfErr } = await contributor.client.rpc('is_user_suspended');
      assert.equal(contribSelfErr, null, `Contributor self is_user_suspended() check should succeed: ${contribSelfErr?.message}`);
      assert.equal(contribSelfCheck, false, 'Active contributor self-check must return false');

      const { error: contribCrossProbeErr } = await contributor.client.rpc('is_user_suspended', {
        p_user_id: suspendedTarget.userId,
      });
      assert.notEqual(
        contribCrossProbeErr,
        null,
        'Ordinary authenticated user MUST be denied querying another user’s suspension status',
      );

      const { error: modCrossProbeErr } = await moderator.client.rpc('is_user_suspended', {
        p_user_id: suspendedTarget.userId,
      });
      assert.notEqual(
        modCrossProbeErr,
        null,
        'Moderator MUST be denied querying another user’s suspension status via is_user_suspended(uuid)',
      );

      const { data: adminCrossCheck, error: adminCrossErr } = await admin.client.rpc('is_user_suspended', {
        p_user_id: suspendedTarget.userId,
      });
      assert.equal(adminCrossErr, null, `Active admin is_user_suspended(target) should succeed: ${adminCrossErr?.message}`);
      assert.equal(adminCrossCheck, true, 'Active admin should see suspendedTarget as suspended');

      // Suspended user is blocked from pending_submissions insert
      const { error: suspendedSubmitErr } = await suspendedTarget.client
        .from('pending_submissions')
        .insert({
          submission_type: 'new_edition',
          payload: { title_fa: 'تلاش کاربر معلق' },
          submitted_by: suspendedTarget.userId,
        });
      assert.notEqual(suspendedSubmitErr, null, 'Suspended user must be blocked from inserting pending_submissions');

      // Suspended user is blocked from flagging
      const { data: suspendedFlagRes, error: suspendedFlagErr } = await suspendedTarget.client.rpc(
        'report_edition_flag',
        {
          p_edition_id: unverifiedPublishedEdition.id,
          p_reason: 'wrong_info',
          p_details: 'تلاش گزارش از حساب معلق',
        },
      );
      assert.ok(
        suspendedFlagErr !== null || suspendedFlagRes?.success === false,
        'Suspended user must be blocked from report_edition_flag',
      );
      if (!suspendedFlagErr) {
        assert.match(
          String(suspendedFlagRes?.error || ''),
          /معلق/,
          `Expected suspension error from report_edition_flag, got: ${suspendedFlagRes?.error}`,
        );
      }

      // Suspended contributor is blocked from direct-publish RPCs with a clear suspension message
      const { data: suspendedUnprodRes, error: suspendedUnprodErr } = await suspendedTarget.client.rpc(
        'create_unproduced_play',
        {
          p_play: {
            title_fa: 'نمایشنامه غیرمجاز کاربر معلق',
            playwright_fa: ['نویسنده نمونه'],
            source_language: 'fa',
            synopsis: 'خلاصه آزمایشی به اندازه کافی طولانی برای آزمون جلوگیری از انتشار نمایشنامه توسط کاربر معلق.',
          },
        },
      );
      assert.ok(
        suspendedUnprodErr !== null || suspendedUnprodRes?.success === false,
        'Suspended contributor MUST be blocked from create_unproduced_play',
      );
      if (!suspendedUnprodErr) {
        assert.match(
          String(suspendedUnprodRes?.error || ''),
          /معلق/,
          `Expected clear suspension error from create_unproduced_play, got: ${suspendedUnprodRes?.error}`,
        );
      }

      const { data: suspendedStagedRes, error: suspendedStagedErr } = await suspendedTarget.client.rpc(
        'create_staged_play',
        {
          p_play: {
            title_fa: 'نمایشنامه اجراشده غیرمجاز کاربر معلق',
            playwright_fa: ['نویسنده نمونه'],
            source_language: 'fa',
          },
          p_productions: [
            {
              director_fa: ['کارگردان نمونه'],
              performance_year_solar: 1403,
              city: 'تهران',
              venue: 'تالار نمونه',
            },
          ],
        },
      );
      assert.equal(suspendedStagedErr, null, `create_staged_play RPC should return structured response: ${suspendedStagedErr?.message}`);
      assert.equal(suspendedStagedRes?.success, false, 'Suspended contributor MUST be blocked from create_staged_play');
      assert.match(
        String(suspendedStagedRes?.error || ''),
        /معلق/,
        `Expected clear suspension error from create_staged_play, got: ${suspendedStagedRes?.error}`,
      );

      const { data: suspendedClaimRes, error: suspendedClaimErr } = await suspendedTarget.client.rpc(
        'submit_person_claim',
        {
          p_person_name: 'نویسنده نمونه',
          p_role: 'playwright',
          p_verification_note: 'درخواست آزمایشی از حساب معلق.',
        },
      );
      assert.equal(suspendedClaimErr, null, `submit_person_claim RPC should return structured response: ${suspendedClaimErr?.message}`);
      assert.equal(suspendedClaimRes?.success, false, 'Suspended contributor MUST be blocked from submit_person_claim');
      assert.match(
        String(suspendedClaimRes?.error || ''),
        /معلق/,
        `Expected clear suspension error from submit_person_claim, got: ${suspendedClaimRes?.error}`,
      );

      // Restore suspended contributor
      const { data: unsuspendRes, error: unsuspendErr } = await admin.client.rpc('admin_set_user_suspension', {
        p_target_user_id: suspendedTarget.userId,
        p_suspend: false,
        p_reason: 'پایان تست',
      });
      assert.equal(unsuspendErr, null, `Admin unsuspend should succeed: ${unsuspendErr?.message}`);
      assert.equal(unsuspendRes?.success, true, 'Unsuspend RPC should return success: true');
      assert.equal(unsuspendRes?.suspended, false, 'Unsuspend RPC should confirm suspended: false');

      // 15c-ii. Suspending a moderator IMMEDIATELY revokes moderator role, hidden visibility, and direct edit/delete
      const suspendedMod = await createAuthedUser('suspended-mod', 'moderator');
      try {
        const { data: preRole } = await suspendedMod.client.rpc('get_user_role');
        assert.equal(preRole, 'moderator', 'Fresh moderator should have role moderator before suspension');

        const { data: modSuspRes, error: modSuspErr } = await admin.client.rpc('admin_set_user_suspension', {
          p_target_user_id: suspendedMod.userId,
          p_suspend: true,
          p_reason: 'تست لغو فوری دسترسی ناظر',
          p_expires_at: null,
        });
        assert.equal(modSuspErr, null, `Suspending moderator should succeed: ${modSuspErr?.message}`);
        assert.equal(modSuspRes?.success, true);

        // Existing valid JWT must immediately downgrade to 'guest'
        const { data: postRole } = await suspendedMod.client.rpc('get_user_role');
        assert.equal(postRole, 'guest', 'Suspended moderator get_user_role() MUST immediately return guest');

        // Suspended moderator must lose visibility to hidden editions
        const { data: hiddenWhileSuspended } = await suspendedMod.client
          .from('farsi_editions')
          .select('id')
          .eq('id', hiddenEdition.id);
        assert.deepEqual(
          hiddenWhileSuspended || [],
          [],
          'Suspended moderator MUST immediately lose visibility to hidden editions',
        );

        // Suspended moderator must be blocked from update_edition_direct on verified edition
        const { data: modEditRpcRes, error: modEditRpcErr } = await suspendedMod.client.rpc('update_edition_direct', {
          p_edition_id: verifiedEdition.id,
          p_work_updates: {},
          p_edition_updates: { title_fa: 'ویرایش غیرمجاز ناظر معلق' },
        });
        assert.ok(
          modEditRpcErr !== null || modEditRpcRes?.success === false,
          'Suspended moderator MUST be blocked from update_edition_direct',
        );

        // Suspended moderator must be blocked from direct UPDATE and DELETE on farsi_editions
        const { data: modDirectUpd, error: modDirectUpdErr } = await suspendedMod.client
          .from('farsi_editions')
          .update({ title_fa: 'تغییر مستقیم ناظر معلق' })
          .eq('id', verifiedEdition.id)
          .select('id');
        assert.ok(
          modDirectUpdErr !== null || !modDirectUpd || modDirectUpd.length === 0,
          'Suspended moderator MUST be blocked from direct UPDATE on farsi_editions',
        );

        const { data: modDirectDel, error: modDirectDelErr } = await suspendedMod.client
          .from('farsi_editions')
          .delete()
          .eq('id', verifiedEdition.id)
          .select('id');
        assert.ok(
          modDirectDelErr !== null || !modDirectDel || modDirectDel.length === 0,
          'Suspended moderator MUST be blocked from direct DELETE on farsi_editions',
        );

        // Confirm verified edition still exists with original title
        const { data: verifiedStillIntact } = await adminClient
          .from('farsi_editions')
          .select('id, title_fa')
          .eq('id', verifiedEdition.id)
          .single();
        assert.equal(
          verifiedStillIntact?.title_fa,
          'نمایشنامه تاییدشده نمونه',
          'Verified edition must remain intact after suspended moderator attacks',
        );

        // Unsuspending restores moderator role cleanly
        const { data: modUnsuspRes, error: modUnsuspErr } = await admin.client.rpc('admin_set_user_suspension', {
          p_target_user_id: suspendedMod.userId,
          p_suspend: false,
          p_reason: 'بازگردانی پس از تست',
        });
        assert.equal(modUnsuspErr, null);
        assert.equal(modUnsuspRes?.success, true);

        const { data: restoredRole } = await suspendedMod.client.rpc('get_user_role');
        assert.equal(restoredRole, 'moderator', 'Unsuspended moderator should regain moderator role');
      } finally {
        await adminClient.from('user_suspensions').delete().eq('user_id', suspendedMod.userId);
        await adminClient.auth.admin.deleteUser(suspendedMod.userId).catch(() => {});
      }

      // 15d. Guest submissions kill switch blocks anonymous inserts when disabled
      const { data: disableGuestRes, error: disableGuestErr } = await admin.client.rpc('admin_update_setting', {
        p_key: 'guest_submissions_enabled',
        p_value: false,
        p_reason: 'تست کلید اضطراری',
      });
      assert.equal(disableGuestErr, null, `Disabling guest submissions should succeed: ${disableGuestErr?.message}`);
      assert.equal(disableGuestRes?.success, true, 'Disabling guest submissions must return success: true');

      const { error: blockedGuestInsertErr } = await guest
        .from('pending_submissions')
        .insert({
          submission_type: 'new_edition',
          payload: { title_fa: 'تلاش مهمان هنگام توقف' },
        });
      assert.notEqual(
        blockedGuestInsertErr,
        null,
        'Anonymous pending_submissions insert must be rejected when guest_submissions_enabled is false',
      );

      // Re-enable guest submissions
      const { data: enableGuestRes, error: enableGuestErr } = await admin.client.rpc('admin_update_setting', {
        p_key: 'guest_submissions_enabled',
        p_value: true,
        p_reason: 'بازگردانی پس از تست',
      });
      assert.equal(enableGuestErr, null, `Re-enabling guest submissions should succeed: ${enableGuestErr?.message}`);
      assert.equal(enableGuestRes?.success, true, 'Re-enabling guest submissions must return success: true');

      // 15e. Contact relay kill switch blocks submit_person_contact_request when paused
      const { data: pauseRelayRes, error: pauseRelayErr } = await admin.client.rpc('admin_update_setting', {
        p_key: 'contact_relay_paused',
        p_value: true,
        p_reason: 'تست توقف ارتباط امن',
      });
      assert.equal(pauseRelayErr, null, `Pausing contact relay should succeed: ${pauseRelayErr?.message}`);
      assert.equal(pauseRelayRes?.success, true, 'Pausing contact relay must return success: true');

      const { data: pausedContactRes, error: pausedContactRpcErr } = await contributor.client.rpc(
        'submit_person_contact_request',
        {
          p_person_name: 'نویسنده نمونه',
          p_person_role: 'playwright',
          p_subject_type: 'read_script',
          p_message: 'پیام آزمایشی هنگام توقف موقت سرویس ارتباط امن پایگاه نمایشنامه‌ها.',
          p_requester_name: 'کاربر آزمایشی',
          p_edition_id: ownerUnproducedEdition.id,
        },
      );
      assert.equal(
        pausedContactRpcErr,
        null,
        `Paused contact RPC should return structured response: ${pausedContactRpcErr?.message}`,
      );
      assert.equal(
        pausedContactRes?.success,
        false,
        'Contact request must be rejected while contact_relay_paused is true',
      );
      assert.match(
        String(pausedContactRes?.error || ''),
        /متوقف/,
        `Expected paused-relay error message, got: ${pausedContactRes?.error}`,
      );

      // Restore contact_relay_paused to false
      const { data: unpauseRelayRes, error: unpauseRelayErr } = await admin.client.rpc('admin_update_setting', {
        p_key: 'contact_relay_paused',
        p_value: false,
        p_reason: 'بازگردانی پس از تست',
      });
      assert.equal(unpauseRelayErr, null, `Unpausing contact relay should succeed: ${unpauseRelayErr?.message}`);
      assert.equal(unpauseRelayRes?.success, true, 'Unpausing contact relay must return success: true');
    } finally {
      await adminClient.from('app_settings').update({ value: true }).eq('key', 'guest_submissions_enabled');
      await adminClient.from('app_settings').update({ value: false }).eq('key', 'contact_relay_paused');
      await adminClient.from('user_suspensions').delete().eq('user_id', suspendedTarget.userId);
      await adminClient.auth.admin.deleteUser(suspendedTarget.userId).catch(() => {});
      await adminClient.auth.admin.deleteUser(secondAdmin.userId).catch(() => {});
    }
  });

  await t.test('16. Lending privacy, legacy-note quarantine, and authenticated-only popularity tracking', async () => {
    const privateBorrowerNote = 'امانت نزد سارا رضایی تا ۲۵ بهمن';
    const quarantinedLegacyNote = 'یادداشت قدیمی محرمانه با نام فرهاد';
    const publicTerms = 'فقط تحویل حضوری در اصفهان';
    const reviewedTerms = 'شرایط بررسی‌شده برای امانت در تهران';

    // Ensure owner profile has display_name and city so holder responses can be checked thoroughly
    const { error: profErr } = await adminClient
      .from('user_profiles')
      .upsert(
        {
          user_id: owner.userId,
          display_name: 'دارنده نمونه امانت',
          city: 'اصفهان',
        },
        { onConflict: 'user_id' },
      );
    assert.equal(profErr, null, `Failed upserting owner profile: ${profErr?.message}`);

    // Seed an owned library entry for owner on verifiedEdition
    const { error: libSeedErr } = await adminClient
      .from('user_library_entries')
      .upsert(
        {
          user_id: owner.userId,
          edition_id: verifiedEdition.id,
          reading_status: 'read',
          is_owned: true,
          lending_status: 'private',
          lending_terms: null,
          borrower_note: null,
          legacy_lending_note: null,
        },
        { onConflict: 'user_id,edition_id' },
      );
    assert.equal(libSeedErr, null, `Failed seeding owner library entry: ${libSeedErr?.message}`);

    const suspendedViewer = await createAuthedUser('suspended-popularity');
    try {
      // 16a. Owner sets copy available with public lending_terms
      const { data: availRes, error: availErr } = await owner.client.rpc('set_edition_lending_status', {
        p_edition_id: verifiedEdition.id,
        p_lending_status: 'available',
        p_lending_terms: publicTerms,
        p_borrower_note: null,
        p_update_lending_terms: true,
        p_update_borrower_note: false,
      });
      assert.equal(availErr, null, `set_edition_lending_status(available) failed: ${availErr?.message}`);
      assert.equal(availRes?.success, true);
      assert.equal(availRes?.lending_status, 'available');
      assert.equal(availRes?.lending_terms, publicTerms);

      // Simulate a quarantined pre-migration legacy note still awaiting owner review
      const { error: quarantineSeedErr } = await adminClient
        .from('user_library_entries')
        .update({ legacy_lending_note: quarantinedLegacyNote })
        .eq('user_id', owner.userId)
        .eq('edition_id', verifiedEdition.id);
      assert.equal(quarantineSeedErr, null, `Failed seeding legacy_lending_note: ${quarantineSeedErr?.message}`);

      // Guest calling get_edition_holders gets aggregate counts only + requires_auth: true + empty holders
      const { data: guestAvailHolders, error: guestAvailErr } = await guest.rpc('get_edition_holders', {
        p_edition_id: verifiedEdition.id,
      });
      assert.equal(guestAvailErr, null, `Guest get_edition_holders failed: ${guestAvailErr?.message}`);
      assert.equal(guestAvailHolders?.requires_auth, true, 'Guest must receive requires_auth: true');
      assert.equal(guestAvailHolders?.available_count, 1);
      assert.equal(guestAvailHolders?.lent_count, 0);
      assert.deepEqual(guestAvailHolders?.holders, [], 'Guest must receive empty holders array');
      const guestAvailSerialized = JSON.stringify(guestAvailHolders);
      assert.equal(guestAvailSerialized.includes('دارنده نمونه امانت'), false, 'Guest response must not leak display_name');
      assert.equal(guestAvailSerialized.includes('اصفهان'), false, 'Guest response must not leak city');
      assert.equal(guestAvailSerialized.includes(publicTerms), false, 'Guest response must not leak lending_terms');
      assert.equal(guestAvailSerialized.includes(quarantinedLegacyNote), false, 'Guest response must not leak legacy_lending_note');

      // Signed-in contributor sees holder display_name, city, and lending_terms on available copy, NEVER legacy_lending_note
      const { data: memberAvailHolders, error: memberAvailErr } = await contributor.client.rpc('get_edition_holders', {
        p_edition_id: verifiedEdition.id,
      });
      assert.equal(memberAvailErr, null, `Contributor get_edition_holders failed: ${memberAvailErr?.message}`);
      assert.equal(memberAvailHolders?.requires_auth, false);
      assert.equal(memberAvailHolders?.available_count, 1);
      assert.equal(memberAvailHolders?.holders?.length, 1);
      assert.equal(memberAvailHolders.holders[0].display_name, 'دارنده نمونه امانت');
      assert.equal(memberAvailHolders.holders[0].city, 'اصفهان');
      assert.equal(memberAvailHolders.holders[0].lending_terms, publicTerms);
      assert.equal('borrower_note' in memberAvailHolders.holders[0], false, 'borrower_note key must never be returned by get_edition_holders');
      assert.equal('legacy_lending_note' in memberAvailHolders.holders[0], false, 'legacy_lending_note key must never be returned by get_edition_holders');
      assert.equal(
        JSON.stringify(memberAvailHolders).includes(quarantinedLegacyNote),
        false,
        'Quarantined legacy_lending_note must never leak to signed-in members',
      );

      // 16b. Owner marks copy as lent with private borrower_note (without updating lending_terms)
      const { data: lentRes, error: lentErr } = await owner.client.rpc('set_edition_lending_status', {
        p_edition_id: verifiedEdition.id,
        p_lending_status: 'lent',
        p_lending_terms: null,
        p_borrower_note: privateBorrowerNote,
        p_update_lending_terms: false,
        p_update_borrower_note: true,
      });
      assert.equal(lentErr, null, `set_edition_lending_status(lent) failed: ${lentErr?.message}`);
      assert.equal(lentRes?.success, true);
      assert.equal(lentRes?.lending_status, 'lent');
      assert.equal(lentRes?.borrower_note, privateBorrowerNote);

      // Signed-in contributor calling get_edition_holders on lent copy sees NULL lending_terms and NEVER borrower_note
      const { data: memberLentHolders, error: memberLentErr } = await contributor.client.rpc('get_edition_holders', {
        p_edition_id: verifiedEdition.id,
      });
      assert.equal(memberLentErr, null, `Contributor get_edition_holders(lent) failed: ${memberLentErr?.message}`);
      assert.equal(memberLentHolders?.available_count, 0);
      assert.equal(memberLentHolders?.lent_count, 1);
      assert.equal(memberLentHolders?.holders?.length, 1);
      assert.equal(memberLentHolders.holders[0].lending_status, 'lent');
      assert.equal(memberLentHolders.holders[0].lending_terms, null, 'Lent copies must not display lending_terms');
      const memberLentSerialized = JSON.stringify(memberLentHolders);
      assert.equal(memberLentSerialized.includes(privateBorrowerNote), false, 'Private borrower_note must NEVER leak in get_edition_holders');
      assert.equal(memberLentSerialized.includes('سارا'), false, 'Borrower name must NEVER leak in get_edition_holders');
      assert.equal(memberLentSerialized.includes(quarantinedLegacyNote), false, 'legacy_lending_note must NEVER leak in get_edition_holders');

      // Owner's own get_my_library returns BOTH borrower_note and quarantined legacy_lending_note
      const { data: ownerLib, error: ownerLibErr } = await owner.client.rpc('get_my_library');
      assert.equal(ownerLibErr, null, `Owner get_my_library failed: ${ownerLibErr?.message}`);
      const ownerEntry = (ownerLib?.entries || []).find((e) => e.edition_id === verifiedEdition.id);
      assert.ok(ownerEntry, 'Owner must see own library entry');
      assert.equal(ownerEntry.borrower_note, privateBorrowerNote);
      assert.equal(ownerEntry.legacy_lending_note, quarantinedLegacyNote);

      // Contributor's get_my_library must never return owner's entries
      const { data: contribLib, error: contribLibErr } = await contributor.client.rpc('get_my_library');
      assert.equal(contribLibErr, null, `Contributor get_my_library failed: ${contribLibErr?.message}`);
      const leakedEntry = (contribLib?.entries || []).find((e) => e.edition_id === verifiedEdition.id);
      assert.equal(leakedEntry, undefined, 'Contributor must never see owner library entries');

      // 16c. Returning the copy to available automatically clears borrower_note at the DB level
      const { data: returnRes, error: returnErr } = await owner.client.rpc('set_edition_lending_status', {
        p_edition_id: verifiedEdition.id,
        p_lending_status: 'available',
        p_lending_terms: null,
        p_borrower_note: null,
        p_update_lending_terms: false,
        p_update_borrower_note: false,
      });
      assert.equal(returnErr, null, `Returning copy to available failed: ${returnErr?.message}`);
      assert.equal(returnRes?.success, true);
      assert.equal(returnRes?.borrower_note, null, 'borrower_note must be cleared when copy is returned');

      const { data: afterReturnRow } = await adminClient
        .from('user_library_entries')
        .select('lending_status, lending_terms, borrower_note, legacy_lending_note')
        .eq('user_id', owner.userId)
        .eq('edition_id', verifiedEdition.id)
        .single();
      assert.equal(afterReturnRow?.borrower_note, null, 'DB borrower_note must be NULL after return');
      assert.equal(afterReturnRow?.legacy_lending_note, quarantinedLegacyNote, 'legacy_lending_note stays quarantined until explicitly reviewed');

      // 16d. Explicitly updating lending_terms clears legacy_lending_note at the DB level
      const { data: reviewRes, error: reviewErr } = await owner.client.rpc('set_edition_lending_status', {
        p_edition_id: verifiedEdition.id,
        p_lending_status: 'available',
        p_lending_terms: reviewedTerms,
        p_borrower_note: null,
        p_update_lending_terms: true,
        p_update_borrower_note: false,
      });
      assert.equal(reviewErr, null, `Updating lending_terms failed: ${reviewErr?.message}`);
      assert.equal(reviewRes?.success, true);
      assert.equal(reviewRes?.lending_terms, reviewedTerms);

      const { data: afterReviewRow } = await adminClient
        .from('user_library_entries')
        .select('lending_terms, legacy_lending_note')
        .eq('user_id', owner.userId)
        .eq('edition_id', verifiedEdition.id)
        .single();
      assert.equal(afterReviewRow?.lending_terms, reviewedTerms);
      assert.equal(afterReviewRow?.legacy_lending_note, null, 'DB legacy_lending_note must clear once owner updates lending_terms');

      // 16e. Popularity hardening: anon revoked, signed-in counted once per 6h window, suspended rejected
      const { error: anonPopErr } = await guest.rpc('record_edition_interaction', {
        p_edition_id: verifiedEdition.id,
      });
      assert.notEqual(anonPopErr, null, 'Anonymous call to record_edition_interaction MUST be rejected (EXECUTE revoked from anon)');

      const { data: popBeforeRow } = await adminClient
        .from('edition_popularity_metrics')
        .select('view_count')
        .eq('edition_id', verifiedEdition.id)
        .maybeSingle();
      const countBefore = Number(popBeforeRow?.view_count || 0);

      const { data: firstPopRes, error: firstPopErr } = await contributor.client.rpc('record_edition_interaction', {
        p_edition_id: verifiedEdition.id,
      });
      assert.equal(firstPopErr, null, `Signed-in record_edition_interaction failed: ${firstPopErr?.message}`);
      assert.equal(firstPopRes, true, 'First signed-in interaction should be counted');

      const { data: popAfterFirst } = await adminClient
        .from('edition_popularity_metrics')
        .select('view_count')
        .eq('edition_id', verifiedEdition.id)
        .single();
      assert.ok(
        Number(popAfterFirst?.view_count || 0) > countBefore,
        'edition_popularity_metrics.view_count must increment after signed-in interaction',
      );
      const countAfterFirst = Number(popAfterFirst.view_count);

      // Second immediate call from same user is deduplicated within 6-hour window
      const { data: dupPopRes, error: dupPopErr } = await contributor.client.rpc('record_edition_interaction', {
        p_edition_id: verifiedEdition.id,
      });
      assert.equal(dupPopErr, null);
      assert.equal(dupPopRes, false, 'Repeated interaction from same user within 6h must return false');

      // Suspended user cannot increment popularity
      const { data: suspSetRes, error: suspSetErr } = await admin.client.rpc('admin_set_user_suspension', {
        p_target_user_id: suspendedViewer.userId,
        p_suspend: true,
        p_reason: 'تست محدودیت بازدید',
        p_expires_at: null,
      });
      assert.equal(suspSetErr, null, `Suspending test viewer failed: ${suspSetErr?.message}`);
      assert.equal(suspSetRes?.success, true, 'admin_set_user_suspension must return success: true');
      const { data: suspPopRes, error: suspPopErr } = await suspendedViewer.client.rpc('record_edition_interaction', {
        p_edition_id: verifiedEdition.id,
      });
      assert.equal(suspPopErr, null);
      assert.equal(suspPopRes, false, 'Suspended user interaction must return false');

      const { data: popAfterSusp } = await adminClient
        .from('edition_popularity_metrics')
        .select('view_count')
        .eq('edition_id', verifiedEdition.id)
        .single();
      assert.equal(
        Number(popAfterSusp?.view_count || 0),
        countAfterFirst,
        'Suspended user must not increment edition_popularity_metrics.view_count',
      );
    } finally {
      await adminClient.from('user_suspensions').delete().eq('user_id', suspendedViewer.userId);
      await adminClient.auth.admin.deleteUser(suspendedViewer.userId).catch(() => {});
      await adminClient
        .from('user_library_entries')
        .delete()
        .eq('user_id', owner.userId)
        .eq('edition_id', verifiedEdition.id);
    }
  });

  await t.test('17. Refactored search RPCs (JSONB + legacy wrappers), visibility, grouping, pagination & helper isolation', async () => {
    const marker = 'آزمون‌جستجوی‌هفده';
    let workAId = null;
    let workStagedId = null;
    let workNormId = null;
    const createdBookIds = [];

    try {
      // Seed isolated French work with 2 verified editions + 1 unverified published edition
      const { data: workA, error: workAErr } = await adminClient
        .from('works')
        .insert({
          original_title: 'Test Seventeen French Play',
          title_en: 'Test Seventeen French Play',
          source_language: 'fr',
          playwright_fa: [`نویسنده ${marker}`],
          written_year: 1962,
          written_year_calendar: 'gregorian',
        })
        .select('id')
        .single();
      assert.equal(workAErr, null, `Failed seeding search test workA: ${workAErr?.message}`);
      workAId = workA.id;

      const { data: bookVerified, error: bVerErr } = await adminClient
        .from('books')
        .insert({
          title_fa: `مجموعه تاییدشده ${marker}`,
          publisher: `نشر ${marker}`,
          publication_year_solar: 1395,
          total_page_count: 220,
          is_collection: true,
          publication_status: 'published',
        })
        .select('id')
        .single();
      assert.equal(bVerErr, null, `Failed seeding verified book: ${bVerErr?.message}`);
      createdBookIds.push(bookVerified.id);

      const { data: bookUnverified, error: bUnvErr } = await adminClient
        .from('books')
        .insert({
          title_fa: `کتاب تاییدنشده ${marker}`,
          publisher: `نشر ${marker}`,
          publication_year_solar: 1400,
          total_page_count: 110,
          is_collection: false,
          publication_status: 'published',
        })
        .select('id')
        .single();
      assert.equal(bUnvErr, null, `Failed seeding unverified book: ${bUnvErr?.message}`);
      createdBookIds.push(bookUnverified.id);

      const { data: edA1, error: edA1Err } = await adminClient
        .from('farsi_editions')
        .insert({
          work_id: workA.id,
          book_id: bookVerified.id,
          title_fa: `چاپ نخست ${marker}`,
          translator_fa: [`مترجم ${marker}`],
          publisher: `نشر ${marker}`,
          publication_status: 'published',
          publication_year_solar: 1395,
          page_count: 120,
          cast_total: 4,
          is_in_collection: true,
          is_verified: true,
          is_auto_hidden: false,
          submitted_by: owner.userId,
        })
        .select('id')
        .single();
      assert.equal(edA1Err, null, `Failed seeding edA1: ${edA1Err?.message}`);

      const { data: edA2, error: edA2Err } = await adminClient
        .from('farsi_editions')
        .insert({
          work_id: workA.id,
          title_fa: `چاپ دوم ${marker}`,
          translator_fa: [`مترجم ${marker}`],
          publisher: `نشر ${marker}`,
          publication_status: 'published',
          publication_year_solar: 1401,
          page_count: 85,
          cast_total: 2,
          is_in_collection: false,
          is_verified: true,
          is_auto_hidden: false,
          submitted_by: owner.userId,
        })
        .select('id, book_id')
        .single();
      assert.equal(edA2Err, null, `Failed seeding edA2: ${edA2Err?.message}`);
      if (edA2.book_id) createdBookIds.push(edA2.book_id);

      const { data: edAUnverified, error: edAUnvErr } = await adminClient
        .from('farsi_editions')
        .insert({
          work_id: workA.id,
          book_id: bookUnverified.id,
          title_fa: `چاپ تاییدنشده ${marker}`,
          translator_fa: [`مترجم ${marker}`],
          publisher: `نشر ${marker}`,
          publication_status: 'published',
          publication_year_solar: 1400,
          page_count: 110,
          cast_total: 5,
          is_verified: false,
          is_auto_hidden: false,
          submitted_by: owner.userId,
        })
        .select('id')
        .single();
      assert.equal(edAUnvErr, null, `Failed seeding edAUnverified: ${edAUnvErr?.message}`);

      // Seed isolated staged work + visible & hidden productions
      const { data: workStaged, error: workStagedErr } = await adminClient
        .from('works')
        .insert({
          original_title: 'Test Seventeen Staged Play',
          source_language: 'fa',
          playwright_fa: [`نویسنده صحنه ${marker}`],
        })
        .select('id')
        .single();
      assert.equal(workStagedErr, null, `Failed seeding workStaged: ${workStagedErr?.message}`);
      workStagedId = workStaged.id;

      const { data: edStagedVisible, error: edStagedVisErr } = await adminClient
        .from('farsi_editions')
        .insert({
          work_id: workStaged.id,
          title_fa: `اجرای عمومی ${marker}`,
          publication_status: 'staged_unpublished',
          cast_total: 3,
          is_verified: false,
          is_auto_hidden: false,
          submitted_by: owner.userId,
        })
        .select('id')
        .single();
      assert.equal(edStagedVisErr, null, `Failed seeding edStagedVisible: ${edStagedVisErr?.message}`);

      const { data: edStagedHidden, error: edStagedHidErr } = await adminClient
        .from('farsi_editions')
        .insert({
          work_id: workStaged.id,
          title_fa: `اجرای مخفی ${marker}`,
          publication_status: 'staged_unpublished',
          cast_total: 3,
          is_verified: false,
          is_auto_hidden: true,
          submitted_by: owner.userId,
        })
        .select('id')
        .single();
      assert.equal(edStagedHidErr, null, `Failed seeding edStagedHidden: ${edStagedHidErr?.message}`);

      const { data: prodVisible, error: prodVisErr } = await adminClient
        .from('productions')
        .insert({
          work_id: workStaged.id,
          farsi_edition_id: edStagedVisible.id,
          director_fa: [`کارگردان شیراز ${marker}`],
          city: 'شیراز',
          venue: 'تالار حافظ آزمون',
          year_solar: 1402,
          is_premiere: true,
          is_verified: false,
          is_auto_hidden: false,
          submitted_by: owner.userId,
        })
        .select('id')
        .single();
      assert.equal(prodVisErr, null, `Failed seeding prodVisible: ${prodVisErr?.message}`);

      const { data: prodHidden, error: prodHidErr } = await adminClient
        .from('productions')
        .insert({
          work_id: workStaged.id,
          farsi_edition_id: edStagedVisible.id,
          director_fa: [`کارگردان مخفی ${marker}`],
          city: 'تبریز',
          venue: 'تالار مخفی آزمون',
          year_solar: 1403,
          is_premiere: false,
          is_verified: false,
          is_auto_hidden: true,
          submitted_by: owner.userId,
        })
        .select('id')
        .single();
      assert.equal(prodHidErr, null, `Failed seeding prodHidden: ${prodHidErr?.message}`);

      const assertSearchRpcParity = async (client, legacyFn, jsonFn, params, label) => {
        const { data: legacyRows, error: legacyErr } = await client.rpc(legacyFn, params);
        assert.equal(legacyErr, null, `${label}: legacy ${legacyFn} failed: ${legacyErr?.message}`);
        const { data: jsonRows, error: jsonErr } = await client.rpc(jsonFn, { p_filters: params });
        assert.equal(jsonErr, null, `${label}: json ${jsonFn} failed: ${jsonErr?.message}`);
        assert.deepEqual(
          jsonRows || [],
          legacyRows || [],
          `${label}: ${jsonFn} must return identical rows to legacy ${legacyFn}`,
        );
        return jsonRows || [];
      };

      // 17a. search_editions_json: guest vs moderator visibility, filters, pagination, grouping, and legacy wrapper parity
      const guestEdRows = await assertSearchRpcParity(
        guest,
        'search_editions',
        'search_editions_json',
        {
          search_term: marker,
          source_language: 'fr',
          verified_only: false,
          group_by_work: false,
          sort_by: 'newest',
        },
        'Guest search_editions French unscoped',
      );
      assert.deepEqual(
        guestEdRows.map((r) => r.edition_id).sort(),
        [edA1.id, edA2.id].sort(),
        'Guest search_editions_json must return only the 2 verified French editions and exclude unverified published edition',
      );

      // Moderator with verified_only: false sees all 3 including edAUnverified (exact parity)
      const modEdRows = await assertSearchRpcParity(
        moderator.client,
        'search_editions',
        'search_editions_json',
        {
          search_term: marker,
          source_language: 'fr',
          verified_only: false,
          group_by_work: false,
        },
        'Moderator search_editions unverified visibility',
      );
      assert.deepEqual(
        modEdRows.map((r) => r.edition_id).sort(),
        [edA1.id, edA2.id, edAUnverified.id].sort(),
        'Moderator with verified_only=false must also see unverified published edition',
      );

      // Combined filter check (cast_min=3 + year_max=1398 matches only edA1) with legacy parity
      const filteredEdRows = await assertSearchRpcParity(
        guest,
        'search_editions',
        'search_editions_json',
        {
          search_term: marker,
          source_language: 'fr',
          cast_min: 3,
          year_max: 1398,
        },
        'Guest search_editions cast_min + year_max',
      );
      assert.deepEqual(
        filteredEdRows.map((r) => r.edition_id),
        [edA1.id],
        'Combined cast_min + year_max filter must narrow results to edA1',
      );

      // Scoped search parity (title, author, publisher) and status partitions (published_only vs unpublished_only)
      for (const scope of ['title', 'author', 'publisher']) {
        await assertSearchRpcParity(
          guest,
          'search_editions',
          'search_editions_json',
          { search_term: marker, search_scope: scope },
          `Guest search_editions scope=${scope}`,
        );
      }
      const publishedOnlyRows = await assertSearchRpcParity(
        guest,
        'search_editions',
        'search_editions_json',
        { search_term: marker, status: 'published_only' },
        'Guest search_editions status=published_only',
      );
      const unpublishedOnlyRows = await assertSearchRpcParity(
        guest,
        'search_editions',
        'search_editions_json',
        { search_term: marker, status: 'unpublished_only' },
        'Guest search_editions status=unpublished_only',
      );
      assert.deepEqual(
        publishedOnlyRows.map((r) => r.edition_id).sort(),
        [edA1.id, edA2.id].sort(),
        'published_only must return only verified published editions',
      );
      assert.deepEqual(
        unpublishedOnlyRows.map((r) => r.edition_id).sort(),
        [edStagedVisible.id].sort(),
        'unpublished_only must return only visible unpublished editions',
      );

      // Pagination check (page_size=1 across 2 verified French editions) with parity
      const page1Rows = await assertSearchRpcParity(
        guest,
        'search_editions',
        'search_editions_json',
        {
          search_term: marker,
          source_language: 'fr',
          sort_by: 'newest',
          page_number: 1,
          page_size: 1,
        },
        'Guest search_editions page 1',
      );
      const page2Rows = await assertSearchRpcParity(
        guest,
        'search_editions',
        'search_editions_json',
        {
          search_term: marker,
          source_language: 'fr',
          sort_by: 'newest',
          page_number: 2,
          page_size: 1,
        },
        'Guest search_editions page 2',
      );
      assert.equal(page1Rows.length, 1);
      assert.equal(page2Rows.length, 1);
      assert.equal(Number(page1Rows[0].total_count), 2);
      assert.equal(page1Rows[0].edition_id, edA2.id, 'Newest sort should place 1401 edition first');
      assert.equal(page2Rows[0].edition_id, edA1.id, 'Page 2 should return 1395 edition');

      // Grouping check (group_by_work=true collapses 2 editions of workA into 1 row with matched_edition_count=2)
      const groupedRows = await assertSearchRpcParity(
        guest,
        'search_editions',
        'search_editions_json',
        {
          search_term: marker,
          source_language: 'fr',
          group_by_work: true,
        },
        'Guest search_editions group_by_work=true',
      );
      assert.equal(groupedRows.length, 1, 'group_by_work=true must collapse editions of same work to 1 row');
      assert.equal(Number(groupedRows[0].matched_edition_count), 2);
      assert.equal(Number(groupedRows[0].total_count), 1);

      // 17b. search_books_json + legacy search_books wrapper: visibility, nested plays array & parity
      const expectedVerifiedBookIds = [bookVerified.id, ...(edA2.book_id ? [edA2.book_id] : [])].sort();
      const guestBookRows = await assertSearchRpcParity(
        guest,
        'search_books',
        'search_books_json',
        {
          search_term: marker,
          source_language: 'fr',
          verified_only: false,
        },
        'Guest search_books French verified_only enforcement',
      );
      assert.deepEqual(
        guestBookRows.map((b) => b.book_id).sort(),
        expectedVerifiedBookIds,
        'Guest search_books_json must force verified_only=true and hide unverified books',
      );
      const guestCollectionRow = guestBookRows.find((b) => b.book_id === bookVerified.id);
      assert.ok(guestCollectionRow, 'Verified collection book must be present in guest search_books_json');
      assert.equal(Number(guestCollectionRow.play_count), 1);
      assert.equal(guestCollectionRow.plays?.[0]?.edition_id, edA1.id);

      const modBookRows = await assertSearchRpcParity(
        moderator.client,
        'search_books',
        'search_books_json',
        {
          search_term: marker,
          source_language: 'fr',
          verified_only: false,
        },
        'Moderator search_books unverified visibility',
      );
      assert.deepEqual(
        modBookRows.map((b) => b.book_id).sort(),
        [...expectedVerifiedBookIds, bookUnverified.id].sort(),
        'Moderator search_books_json with verified_only=false must include unverified books',
      );

      const collectionBookRows = await assertSearchRpcParity(
        guest,
        'search_books',
        'search_books_json',
        {
          search_term: marker,
          collection_only: true,
          search_scope: 'title',
        },
        'Guest search_books collection_only + title scope',
      );
      assert.deepEqual(collectionBookRows.map((b) => b.book_id), [bookVerified.id]);

      // 17c. search_productions_json + legacy search_productions: city/director filters, nested productions, visibility, can_edit & parity
      const guestProdRows = await assertSearchRpcParity(
        guest,
        'search_productions',
        'search_productions_json',
        {
          search_term: marker,
          city_filter: 'شیراز',
          director_filter: `کارگردان شیراز ${marker}`,
        },
        'Guest search_productions city + director',
      );
      assert.deepEqual(
        guestProdRows.map((r) => r.edition_id),
        [edStagedVisible.id],
        'Guest search_productions_json must return visible staged play matching city & director, excluding auto-hidden play',
      );
      assert.equal(guestProdRows[0].can_edit_play, false, 'Guest must get can_edit_play=false');
      assert.equal(Number(guestProdRows[0].production_count), 1, 'Guest must not see auto-hidden nested production');
      assert.deepEqual(
        (guestProdRows[0].productions || []).map((p) => p.id),
        [prodVisible.id],
      );
      assert.equal(guestProdRows[0].productions[0].can_edit, false);

      // Owner gets can_edit_play=true and nested can_edit=true; contributor gets false (with exact parity)
      const ownerProdRows = await assertSearchRpcParity(
        owner.client,
        'search_productions',
        'search_productions_json',
        { search_term: marker },
        'Owner search_productions edit capabilities',
      );
      assert.deepEqual(ownerProdRows.map((r) => r.edition_id), [edStagedVisible.id]);
      assert.equal(ownerProdRows[0].can_edit_play, true, 'Owner must get can_edit_play=true on unverified staged play');
      assert.equal(ownerProdRows[0].productions[0].can_edit, true, 'Owner must get can_edit=true on own unverified production');

      const contribProdRows = await assertSearchRpcParity(
        contributor.client,
        'search_productions',
        'search_productions_json',
        { search_term: marker },
        'Contributor search_productions edit capabilities',
      );
      assert.equal(contribProdRows[0].can_edit_play, false, 'Non-owner contributor must get can_edit_play=false');
      assert.equal(contribProdRows[0].productions[0].can_edit, false);

      // Moderator sees both visible and auto-hidden staged plays AND auto-hidden nested productions
      const modProdRows = await assertSearchRpcParity(
        moderator.client,
        'search_productions',
        'search_productions_json',
        { search_term: marker, verified_only: false },
        'Moderator search_productions auto-hidden visibility',
      );
      assert.deepEqual(
        modProdRows.map((r) => r.edition_id).sort(),
        [edStagedVisible.id, edStagedHidden.id].sort(),
        'Moderator must see both visible and auto-hidden staged plays',
      );
      const modVisRow = modProdRows.find((r) => r.edition_id === edStagedVisible.id);
      assert.equal(Number(modVisRow?.production_count), 2, 'Moderator must see both visible and auto-hidden productions');
      assert.deepEqual(
        (modVisRow?.productions || []).map((p) => p.id).sort(),
        [prodVisible.id, prodHidden.id].sort(),
      );

      // 17d. Internal refactored helper functions MUST NOT be executable by anon or authenticated
      const internalHelperCalls = [
        ['_search_normalize_text_array', { p_items: ['تست'] }],
        ['_search_parse_term', { p_raw_term: 'تست' }],
        ['_search_parse_common_filters', { p_filters: {} }],
        ['_search_filter_editions', { p_mode: 'editions', p_filters: {}, p_is_mod: false }],
        [
          '_search_is_edition_visible',
          {
            p_is_mod: false,
            p_verified_only: false,
            p_is_verified: true,
            p_publication_status: 'published',
            p_submitted_by: null,
            p_is_auto_hidden: false,
          },
        ],
        [
          '_search_matches_cast_duration',
          {
            p_cast_total: 2,
            p_duration_minutes: 60,
            p_cast_age_groups: [],
            p_cast_min: null,
            p_cast_max: null,
            p_duration_min: null,
            p_duration_max: null,
            p_age_groups: [],
          },
        ],
        [
          '_search_matches_production_text',
          {
            p_edition_id: verifiedEdition.id,
            p_is_mod: false,
            p_search_pattern: '%تست%',
            p_key_pattern: '%تست%',
            p_compact_key: 'تست',
            p_compact_key_pattern: '%تست%',
            p_include_extended_fields: false,
          },
        ],
        ['_approve_new_edition_submission', { p_payload: {} }],
        [
          '_approve_edition_field_edit',
          {
            p_edition_id: verifiedEdition.id,
            p_work_id: sharedWork.id,
            p_submission_type: 'edit_edition',
            p_payload: {},
            p_reviewer_id: owner.userId,
          },
        ],
      ];

      for (const client of [guest, contributor.client]) {
        for (const [fnName, fnArgs] of internalHelperCalls) {
          const { error: helperErr } = await client.rpc(fnName, fnArgs);
          assert.notEqual(
            helperErr,
            null,
            `Internal ${fnName} must not be callable by anon/authenticated`,
          );
        }
      }

      // 17e. Independent expected-result regression matrix (scopes, Persian normalization,
      //      compact matching, publisher/ISBN, year/cast/gender/duration/age filters,
      //      hidden records & pagination boundaries) — verifies exact expected IDs rather
      //      than relying only on legacy-wrapper equality.
      const m17 = 'ماتریس‌هفده';
      const { data: workNorm, error: workNormErr } = await adminClient
        .from('works')
        .insert({
          original_title: `گفت‌وگو در خانه‌ی آینه ${m17}`,
          title_en: 'Mirror Dialogue MatrixSeventeen',
          source_language: 'de',
          playwright_fa: [`بِرتولت برشت ${m17}`],
          playwright_latin: ['Bertolt Brecht MatrixSeventeen'],
          playwright_aliases: [`نام‌مستعار نویسنده ${m17}`],
          alternative_titles: [`عنوان جایگزین کتابخانه ${m17}`],
          written_year: 1941,
          written_year_calendar: 'gregorian',
        })
        .select('id')
        .single();
      assert.equal(workNormErr, null, `Failed seeding workNorm: ${workNormErr?.message}`);
      workNormId = workNorm.id;

      const { data: bookNorm, error: bookNormErr } = await adminClient
        .from('books')
        .insert({
          title_fa: `کتاب خانه‌ی شیشه‌ای ${m17}`,
          publisher: `انتشارات نیلوفر ${m17}`,
          isbn: '978-600-9917-017-9',
          publication_year_solar: 1397,
          total_page_count: 164,
          is_collection: false,
          publication_status: 'published',
        })
        .select('id')
        .single();
      assert.equal(bookNormErr, null, `Failed seeding bookNorm: ${bookNormErr?.message}`);
      createdBookIds.push(bookNorm.id);

      const { data: edNorm, error: edNormErr } = await adminClient
        .from('farsi_editions')
        .insert({
          work_id: workNorm.id,
          book_id: bookNorm.id,
          title_fa: `گفت‌وگوی آینه ${m17}`,
          translator_fa: [`مترجم یکتای ${m17}`],
          translator_latin: ['Unique Translator MatrixSeventeen'],
          publisher: `انتشارات نیلوفر ${m17}`,
          publication_status: 'published',
          publication_year_solar: 1397,
          page_count: 164,
          synopsis: `خلاصه‌ای درباره سرگذشت تئاتر معاصر در ${m17}`,
          cast_women: 2,
          cast_men: 1,
          cast_nonspecific: 1,
          cast_total: 4,
          duration_minutes: 75,
          cast_age_groups: ['adult'],
          is_verified: true,
          is_auto_hidden: false,
          submitted_by: owner.userId,
        })
        .select('id')
        .single();
      assert.equal(edNormErr, null, `Failed seeding edNorm: ${edNormErr?.message}`);

      const { data: edMono, error: edMonoErr } = await adminClient
        .from('farsi_editions')
        .insert({
          work_id: workNorm.id,
          title_fa: `تک‌گویی کوتاه ${m17}`,
          translator_fa: [`مترجم دوم ${m17}`],
          publisher: `نشر قطره ${m17}`,
          publication_status: 'published',
          publication_year_solar: 1402,
          page_count: 48,
          cast_women: 1,
          cast_men: 0,
          cast_nonspecific: 0,
          cast_total: 1,
          duration_minutes: 35,
          cast_age_groups: ['young_adult'],
          is_verified: true,
          is_auto_hidden: false,
          submitted_by: owner.userId,
        })
        .select('id, book_id')
        .single();
      assert.equal(edMonoErr, null, `Failed seeding edMono: ${edMonoErr?.message}`);
      if (edMono.book_id) createdBookIds.push(edMono.book_id);

      const { data: edHiddenNorm, error: edHiddenNormErr } = await adminClient
        .from('farsi_editions')
        .insert({
          work_id: workNorm.id,
          title_fa: `چاپ مخفی ${m17}`,
          translator_fa: [`مترجم مخفی ${m17}`],
          publisher: `نشر قطره ${m17}`,
          publication_status: 'published',
          publication_year_solar: 1401,
          cast_total: 2,
          is_verified: false,
          is_auto_hidden: true,
          submitted_by: owner.userId,
        })
        .select('id, book_id')
        .single();
      assert.equal(edHiddenNormErr, null, `Failed seeding edHiddenNorm: ${edHiddenNormErr?.message}`);
      if (edHiddenNorm.book_id) createdBookIds.push(edHiddenNorm.book_id);

      const runJsonSearch = async (client, fnName, filters, label) => {
        const { data, error } = await client.rpc(fnName, { p_filters: filters });
        assert.equal(error, null, `${label}: ${fnName} failed: ${error?.message}`);
        return data || [];
      };

      // Scope isolation: synopsis token matches synopsis & all, NOT title
      const synMatch = await runJsonSearch(
        guest,
        'search_editions_json',
        { search_term: `سرگذشت تئاتر معاصر در ${m17}`, search_scope: 'synopsis' },
        'Scope synopsis positive',
      );
      assert.deepEqual(synMatch.map((r) => r.edition_id), [edNorm.id]);
      const synWrongScope = await runJsonSearch(
        guest,
        'search_editions_json',
        { search_term: `سرگذشت تئاتر معاصر در ${m17}`, search_scope: 'title' },
        'Scope synopsis excluded from title',
      );
      assert.deepEqual(synWrongScope, []);

      // Translator scope: both Farsi and Latin translator names match translator scope, NOT author scope
      const trFaRows = await runJsonSearch(
        guest,
        'search_editions_json',
        { search_term: `مترجم یکتای ${m17}`, search_scope: 'translator' },
        'Scope translator Farsi',
      );
      assert.deepEqual(trFaRows.map((r) => r.edition_id), [edNorm.id]);
      const trLatRows = await runJsonSearch(
        guest,
        'search_editions_json',
        { search_term: 'Unique Translator MatrixSeventeen', search_scope: 'translator' },
        'Scope translator Latin',
      );
      assert.deepEqual(trLatRows.map((r) => r.edition_id), [edNorm.id]);
      const trWrongScope = await runJsonSearch(
        guest,
        'search_editions_json',
        { search_term: 'Unique Translator MatrixSeventeen', search_scope: 'author' },
        'Translator Latin excluded from author scope',
      );
      assert.deepEqual(trWrongScope, []);

      // Author scope: Arabic ي/ك + stripped diacritics, Latin author, and playwright_aliases
      const authorNormRows = await runJsonSearch(
        guest,
        'search_editions_json',
        { search_term: 'برتولت برشت ماتريس هفده', search_scope: 'author' },
        'Author Arabic yeh + stripped diacritic + ZWNJ tolerance',
      );
      assert.deepEqual(authorNormRows.map((r) => r.edition_id).sort(), [edNorm.id, edMono.id].sort());
      const authorLatRows = await runJsonSearch(
        guest,
        'search_editions_json',
        { search_term: 'Bertolt Brecht MatrixSeventeen', search_scope: 'author' },
        'Author Latin match',
      );
      assert.deepEqual(authorLatRows.map((r) => r.edition_id).sort(), [edNorm.id, edMono.id].sort());
      const authorAliasRows = await runJsonSearch(
        guest,
        'search_editions_json',
        { search_term: `نام مستعار نویسنده ${m17}`, search_scope: 'author' },
        'Author alias + ZWNJ tolerance',
      );
      assert.deepEqual(authorAliasRows.map((r) => r.edition_id).sort(), [edNorm.id, edMono.id].sort());

      // Persian orthographic normalization + compact matching (no spaces, Arabic ك/ي, no ZWNJ, no ezafe, alef ا vs آ)
      const normTitleRows = await runJsonSearch(
        guest,
        'search_editions_json',
        { search_term: 'گفتوگو در خانه اينه ماتريسهفده', search_scope: 'title' },
        'Original title orthographic & compact match',
      );
      assert.deepEqual(normTitleRows.map((r) => r.edition_id).sort(), [edNorm.id, edMono.id].sort());
      const compactBookTitleRows = await runJsonSearch(
        guest,
        'search_editions_json',
        { search_term: 'كتابخانه شيشه اي ماتريس هفده', search_scope: 'title' },
        'Compact book title match across space + ezafe + Arabic kaf/yeh',
      );
      assert.deepEqual(compactBookTitleRows.map((r) => r.edition_id), [edNorm.id]);
      const altTitleRows = await runJsonSearch(
        guest,
        'search_editions_json',
        { search_term: `عنوان جایگزین کتابخانه ${m17}`, search_scope: 'title' },
        'Alternative title match in title scope',
      );
      assert.deepEqual(altTitleRows.map((r) => r.edition_id).sort(), [edNorm.id, edMono.id].sort());
      const enTitleRows = await runJsonSearch(
        guest,
        'search_editions_json',
        { search_term: 'Mirror Dialogue MatrixSeventeen', search_scope: 'title' },
        'English title match in title scope',
      );
      assert.deepEqual(enTitleRows.map((r) => r.edition_id).sort(), [edNorm.id, edMono.id].sort());

      // Publisher normalization (searching "نشر نیلوفر ..." matches stored "انتشارات نیلوفر ...") + publishers array filter
      const pubNormEdRows = await runJsonSearch(
        guest,
        'search_editions_json',
        { search_term: `نشر نیلوفر ${m17}`, search_scope: 'publisher' },
        'Publisher key normalization in editions',
      );
      assert.deepEqual(pubNormEdRows.map((r) => r.edition_id), [edNorm.id]);
      const pubNormBookRows = await runJsonSearch(
        guest,
        'search_books_json',
        { search_term: `نشر نیلوفر ${m17}`, search_scope: 'publisher' },
        'Publisher key normalization in books',
      );
      assert.deepEqual(pubNormBookRows.map((b) => b.book_id), [bookNorm.id]);
      const pubArrayFilterRows = await runJsonSearch(
        guest,
        'search_editions_json',
        { search_term: m17, publishers: [`نشر نیلوفر ${m17}`] },
        'Publishers array filter narrows to edNorm',
      );
      assert.deepEqual(pubArrayFilterRows.map((r) => r.edition_id), [edNorm.id]);

      // ISBN search in search_books_json (all vs title isolation) + page_count bounds
      const isbnBookRows = await runJsonSearch(
        guest,
        'search_books_json',
        { search_term: '978-600-9917-017-9', search_scope: 'all' },
        'Book ISBN match in all scope',
      );
      assert.deepEqual(isbnBookRows.map((b) => b.book_id), [bookNorm.id]);
      const isbnWrongScope = await runJsonSearch(
        guest,
        'search_books_json',
        { search_term: '978-600-9917-017-9', search_scope: 'title' },
        'Book ISBN excluded from title scope',
      );
      assert.deepEqual(isbnWrongScope, []);
      const bookPageRangeRows = await runJsonSearch(
        guest,
        'search_books_json',
        { search_term: m17, page_count_min: 150, page_count_max: 200 },
        'Book page_count_min/max filter',
      );
      assert.deepEqual(bookPageRangeRows.map((b) => b.book_id), [bookNorm.id]);

      // Year filters: solar publication year + canonical written_year_ce (Gregorian & Solar calendars)
      const pubYearMinRows = await runJsonSearch(
        guest,
        'search_editions_json',
        { search_term: m17, year_min: 1400 },
        'Publication year_min narrows to edMono (1402)',
      );
      assert.deepEqual(pubYearMinRows.map((r) => r.edition_id), [edMono.id]);
      const writtenGregMatch = await runJsonSearch(
        guest,
        'search_editions_json',
        { search_term: m17, written_year_min: 1940, written_year_max: 1945, written_year_calendar: 'gregorian' },
        'Written year Gregorian range match (1941)',
      );
      assert.deepEqual(writtenGregMatch.map((r) => r.edition_id).sort(), [edNorm.id, edMono.id].sort());
      const writtenGregMiss = await runJsonSearch(
        guest,
        'search_editions_json',
        { search_term: m17, written_year_min: 1950, written_year_calendar: 'gregorian' },
        'Written year Gregorian exclusion',
      );
      assert.deepEqual(writtenGregMiss, []);

      // Cast gender breakdown, monologue_only, duration_min/max, and cast_age_groups
      const castGenderRows = await runJsonSearch(
        guest,
        'search_editions_json',
        { search_term: m17, cast_women_min: 2, cast_men_min: 1, cast_nonspecific_min: 1 },
        'Cast gender breakdown filters',
      );
      assert.deepEqual(castGenderRows.map((r) => r.edition_id), [edNorm.id]);
      const monoRows = await runJsonSearch(
        guest,
        'search_editions_json',
        { search_term: m17, monologue_only: true },
        'Monologue filter narrows to cast_total=1 edMono',
      );
      assert.deepEqual(monoRows.map((r) => r.edition_id), [edMono.id]);
      const durationRows = await runJsonSearch(
        guest,
        'search_editions_json',
        { search_term: m17, duration_min: 60, duration_max: 90 },
        'Duration filter narrows to 75-minute edNorm',
      );
      assert.deepEqual(durationRows.map((r) => r.edition_id), [edNorm.id]);
      const ageGroupRows = await runJsonSearch(
        guest,
        'search_editions_json',
        { search_term: m17, age_groups: ['young_adult'] },
        'Age-group filter narrows to young_adult edMono',
      );
      assert.deepEqual(ageGroupRows.map((r) => r.edition_id), [edMono.id]);

      // Hidden/unverified records & pagination boundary beyond last page
      const guestVisibleNorm = await runJsonSearch(
        guest,
        'search_editions_json',
        { search_term: m17, verified_only: false },
        'Guest excludes auto-hidden unverified edHiddenNorm',
      );
      assert.deepEqual(guestVisibleNorm.map((r) => r.edition_id).sort(), [edNorm.id, edMono.id].sort());
      const modVisibleNorm = await runJsonSearch(
        moderator.client,
        'search_editions_json',
        { search_term: m17, verified_only: false },
        'Moderator sees edHiddenNorm with verified_only=false',
      );
      assert.deepEqual(
        modVisibleNorm.map((r) => r.edition_id).sort(),
        [edNorm.id, edMono.id, edHiddenNorm.id].sort(),
      );
      const pastEndPage = await runJsonSearch(
        guest,
        'search_editions_json',
        { search_term: m17, page_number: 99, page_size: 1 },
        'Pagination past last page returns empty array',
      );
      assert.deepEqual(pastEndPage, []);

      // Productions hidden-year isolation: prodHidden is in 1403 (auto-hidden), prodVisible is in 1402
      const guestProd1403 = await runJsonSearch(
        guest,
        'search_productions_json',
        { search_term: marker, year_min: 1403 },
        'Guest productions year_min=1403 excludes auto-hidden 1403 production',
      );
      assert.deepEqual(guestProd1403, []);
      const modProd1403 = await runJsonSearch(
        moderator.client,
        'search_productions_json',
        { search_term: marker, year_min: 1403, verified_only: false },
        'Moderator productions year_min=1403 includes auto-hidden 1403 production',
      );
      assert.deepEqual(modProd1403.map((r) => r.edition_id), [edStagedVisible.id]);
    } finally {
      if (workNormId) {
        await adminClient.from('farsi_editions').delete().eq('work_id', workNormId);
        await adminClient.from('works').delete().eq('id', workNormId);
      }
      if (workStagedId) {
        await adminClient.from('productions').delete().eq('work_id', workStagedId);
        await adminClient.from('farsi_editions').delete().eq('work_id', workStagedId);
        await adminClient.from('works').delete().eq('id', workStagedId);
      }
      if (workAId) {
        await adminClient.from('farsi_editions').delete().eq('work_id', workAId);
        await adminClient.from('works').delete().eq('id', workAId);
      }
      for (const bId of createdBookIds) {
        await adminClient.from('books').delete().eq('id', bId);
      }
    }
  });

  await t.test('18. Append-only enrichment_manual_reviews audit log: RLS, actor stamping & immutability', async () => {
    const reviewedAt = new Date().toISOString();
    const sourceUrl = 'https://www.concordtheatricals.com/p/1000/antigone';

    // Service role inserts a manual-review audit row; attempt to spoof applied_by_db_role must be overwritten
    const { data: inserted, error: insertErr } = await adminClient
      .from('enrichment_manual_reviews')
      .insert({
        work_id: sharedWork.id,
        phase: 'phase_c',
        verification: 'title_only',
        reviewer: 'Keyvan Test Reviewer',
        reviewer_user_id: moderator.userId,
        reviewed_at: reviewedAt,
        reason: 'Verified Concord entry against printed Farsi bibliography',
        source_url: sourceUrl,
        applied_by_db_role: 'spoofed_role',
      })
      .select('*')
      .single();

    assert.equal(insertErr, null, `Service role insert into enrichment_manual_reviews failed: ${insertErr?.message}`);
    assert.equal(inserted.work_id, sharedWork.id);
    assert.equal(inserted.phase, 'phase_c');
    assert.equal(inserted.source_url, sourceUrl);
    assert.notEqual(
      inserted.applied_by_db_role,
      'spoofed_role',
      'BEFORE INSERT trigger must stamp real PostgreSQL current_user instead of caller-supplied value',
    );
    assert.ok(inserted.applied_at, 'applied_at must be stamped by server');

    // Duplicate insert with identical (work_id, phase, reviewer, reviewed_at, source_url) must be blocked by unique index
    const { error: dupErr } = await adminClient.from('enrichment_manual_reviews').insert({
      work_id: sharedWork.id,
      phase: 'phase_c',
      verification: 'title_only',
      reviewer: 'Keyvan Test Reviewer',
      reviewed_at: reviewedAt,
      reason: 'Duplicate retry',
      source_url: sourceUrl,
    });
    assert.notEqual(dupErr, null, 'Duplicate enrichment_manual_reviews entry must violate idempotency unique index');

    // CHECK constraints reject invalid phase and non-http source_url
    const { error: badPhaseErr } = await adminClient.from('enrichment_manual_reviews').insert({
      work_id: sharedWork.id,
      phase: 'phase_z',
      reviewer: 'Keyvan',
      reviewed_at: reviewedAt,
      reason: 'Invalid phase test',
    });
    assert.notEqual(badPhaseErr, null, 'Invalid phase must be rejected by CHECK constraint');

    const { error: badUrlErr } = await adminClient.from('enrichment_manual_reviews').insert({
      work_id: sharedWork.id,
      phase: 'phase_b',
      reviewer: 'Keyvan',
      reviewed_at: reviewedAt,
      reason: 'Invalid URL test',
      source_url: 'javascript:alert(1)',
    });
    assert.notEqual(badUrlErr, null, 'Non-http(s) source_url must be rejected by CHECK constraint');

    // Anon and contributor cannot read or insert into enrichment_manual_reviews
    const { data: anonRows, error: anonReadErr } = await guest
      .from('enrichment_manual_reviews')
      .select('id')
      .eq('id', inserted.id);
    assert.ok(anonReadErr !== null || (anonRows || []).length === 0, 'Anon must not read enrichment_manual_reviews');

    const { data: contribRows, error: contribReadErr } = await contributor.client
      .from('enrichment_manual_reviews')
      .select('id')
      .eq('id', inserted.id);
    assert.equal(contribReadErr, null);
    assert.deepEqual(contribRows || [], [], 'Contributor must not read enrichment_manual_reviews');

    const { error: contribInsertErr } = await contributor.client.from('enrichment_manual_reviews').insert({
      work_id: sharedWork.id,
      phase: 'phase_b',
      reviewer: 'Contrib',
      reviewed_at: reviewedAt,
      reason: 'Unauthorized insert attempt',
    });
    assert.notEqual(contribInsertErr, null, 'Contributor must not insert into enrichment_manual_reviews');

    // Moderator and admin CAN read enrichment_manual_reviews, but CANNOT insert directly
    const { data: modRows, error: modReadErr } = await moderator.client
      .from('enrichment_manual_reviews')
      .select('id, work_id, phase, reviewer, source_url')
      .eq('id', inserted.id);
    assert.equal(modReadErr, null, `Moderator select failed: ${modReadErr?.message}`);
    assert.equal(modRows?.length, 1, 'Moderator must be able to read enrichment_manual_reviews');

    const { data: adminRows, error: adminReadErr } = await admin.client
      .from('enrichment_manual_reviews')
      .select('id')
      .eq('id', inserted.id);
    assert.equal(adminReadErr, null, `Admin select failed: ${adminReadErr?.message}`);
    assert.equal(adminRows?.length, 1, 'Admin must be able to read enrichment_manual_reviews');

    const { error: modInsertErr } = await moderator.client.from('enrichment_manual_reviews').insert({
      work_id: sharedWork.id,
      phase: 'phase_b',
      reviewer: 'Mod',
      reviewed_at: reviewedAt,
      reason: 'Direct client insert attempt',
    });
    assert.notEqual(modInsertErr, null, 'Moderator must not insert directly into enrichment_manual_reviews');

    // Append-only enforcement: even service_role cannot UPDATE or DELETE audit rows
    const { error: updateErr } = await adminClient
      .from('enrichment_manual_reviews')
      .update({ reason: 'Tampered reason' })
      .eq('id', inserted.id);
    assert.notEqual(updateErr, null, 'UPDATE on enrichment_manual_reviews must be blocked (append-only)');

    const { error: deleteErr } = await adminClient
      .from('enrichment_manual_reviews')
      .delete()
      .eq('id', inserted.id);
    assert.notEqual(deleteErr, null, 'DELETE on enrichment_manual_reviews must be blocked (append-only)');
  });

  await t.test('19. S3 Regression: invited users fail closed to contributor role until explicitly promoted', async () => {
    const inviteEmail = `rls-invited-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`;
    const { data: linkData, error: linkErr } = await adminClient.auth.admin.generateLink({
      type: 'invite',
      email: inviteEmail,
    });
    assert.equal(linkErr, null, `Failed generating invite link: ${linkErr?.message}`);
    const invitedUserId = linkData?.user?.id;
    assert.ok(invitedUserId, 'Invite link generation must create a user');

    try {
      const { data: roleRow, error: roleErr } = await adminClient
        .from('user_roles')
        .select('role')
        .eq('user_id', invitedUserId)
        .single();
      assert.equal(roleErr, null, `Failed querying invited user role: ${roleErr?.message}`);
      assert.equal(
        roleRow?.role,
        'contributor',
        'Invited user must fail closed to contributor role (never auto-promoted to moderator by handle_new_user)',
      );
    } finally {
      await adminClient.auth.admin.deleteUser(invitedUserId).catch(() => {});
    }
  });

  await t.test('20. Notifications system: user_notifications, user_notification_preferences, and lending_due_at RLS & isolation', async () => {
    const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);

    // Ensure owner owns verifiedEdition so lending_due_at can be set via RPC
    const { error: upsertLibErr } = await owner.client
      .from('user_library_entries')
      .upsert(
        {
          user_id: owner.userId,
          edition_id: verifiedEdition.id,
          reading_status: 'read',
          is_owned: true,
        },
        { onConflict: 'user_id,edition_id' },
      );
    assert.equal(upsertLibErr, null, `Failed upserting owner library entry: ${upsertLibErr?.message}`);

    // 1. lending_due_at set via set_edition_lending_status(), visible to owner, hidden from anon/contributor
    const { data: lentRes, error: lentErr } = await owner.client.rpc('set_edition_lending_status', {
      p_edition_id: verifiedEdition.id,
      p_lending_status: 'lent',
      p_lending_terms: 'امانت دو هفته‌ای',
      p_borrower_note: 'یادداشت خصوصی امانت‌گیرنده',
      p_update_lending_terms: true,
      p_update_borrower_note: true,
      p_lending_due_at: yesterday,
      p_update_lending_due_at: true,
    });
    assert.equal(lentErr, null, `set_edition_lending_status failed: ${lentErr?.message}`);
    assert.equal(lentRes?.success, true, `set_edition_lending_status returned failure: ${JSON.stringify(lentRes)}`);
    assert.equal(lentRes?.lending_due_at, yesterday, 'lending_due_at must persist when status is lent');

    const { data: ownerLib, error: ownerLibErr } = await owner.client.rpc('get_my_library');
    assert.equal(ownerLibErr, null, `get_my_library failed: ${ownerLibErr?.message}`);
    const ownerEntry = (ownerLib?.entries || []).find((e) => e.edition_id === verifiedEdition.id);
    assert.equal(ownerEntry?.lending_due_at, yesterday, 'Owner get_my_library must expose lending_due_at');

    // Cross-user and anonymous direct SELECT of lending_due_at must be blocked / return 0 rows
    const { data: anonDueRows, error: anonDueErr } = await guest
      .from('user_library_entries')
      .select('lending_due_at')
      .eq('user_id', owner.userId);
    assert.ok(
      anonDueErr !== null || (anonDueRows || []).length === 0,
      'Anon must not read owner lending_due_at',
    );

    const { data: otherDueRows, error: otherDueErr } = await contributor.client
      .from('user_library_entries')
      .select('lending_due_at')
      .eq('user_id', owner.userId);
    assert.equal(otherDueErr, null);
    assert.deepEqual(otherDueRows || [], [], 'Contributor must not read owner lending_due_at');

    // 2. Notification preferences: anon blocked, direct writes blocked, RPC updates respected
    const { error: anonPrefRpcErr } = await guest.rpc('get_notification_preferences');
    assert.notEqual(anonPrefRpcErr, null, 'Anon must not execute get_notification_preferences');

    const { error: anonPrefUpdErr } = await guest.rpc('update_notification_preferences', {
      p_lending_reminder: false,
    });
    assert.notEqual(anonPrefUpdErr, null, 'Anon must not execute update_notification_preferences');

    const { error: directPrefWriteErr } = await owner.client
      .from('user_notification_preferences')
      .insert({ user_id: owner.userId, lending_reminder: false });
    assert.notEqual(
      directPrefWriteErr,
      null,
      'Authenticated users must not INSERT directly into user_notification_preferences',
    );

    const { data: prefOffRes, error: prefOffErr } = await owner.client.rpc(
      'update_notification_preferences',
      {
        p_lending_reminder: false,
        p_realtime_toasts: false,
      },
    );
    assert.equal(prefOffErr, null, `update_notification_preferences failed: ${prefOffErr?.message}`);
    assert.equal(prefOffRes?.success, true);
    assert.equal(prefOffRes?.preferences?.lending_reminder, false);
    assert.equal(prefOffRes?.preferences?.realtime_toasts, false);

    // Contributor cannot read owner's preferences row
    const { data: crossPrefRows, error: crossPrefErr } = await contributor.client
      .from('user_notification_preferences')
      .select('user_id, lending_reminder')
      .eq('user_id', owner.userId);
    assert.equal(crossPrefErr, null);
    assert.deepEqual(crossPrefRows || [], [], 'Contributor must not read owner notification preferences');

    // Direct UPDATE on preferences blocked even after row exists
    const { error: directPrefUpdErr } = await owner.client
      .from('user_notification_preferences')
      .update({ lending_reminder: true })
      .eq('user_id', owner.userId);
    assert.notEqual(
      directPrefUpdErr,
      null,
      'Authenticated users must not UPDATE user_notification_preferences directly',
    );

    // With lending_reminder=false, sync_lending_due_notifications must suppress notification creation
    const { data: syncMutedRes, error: syncMutedErr } = await owner.client.rpc(
      'sync_lending_due_notifications',
    );
    assert.equal(syncMutedErr, null, `sync_lending_due_notifications failed: ${syncMutedErr?.message}`);
    assert.equal(syncMutedRes?.created_count, 0, 'Muted lending_reminder preference must suppress overdue alerts');

    // Re-enable lending_reminder and verify exactly 1 overdue notification is created & deduped
    const { data: prefOnRes, error: prefOnErr } = await owner.client.rpc(
      'update_notification_preferences',
      { p_lending_reminder: true, p_realtime_toasts: true },
    );
    assert.equal(prefOnErr, null);
    assert.equal(prefOnRes?.preferences?.lending_reminder, true);

    const { data: syncRes1, error: syncErr1 } = await owner.client.rpc(
      'sync_lending_due_notifications',
    );
    assert.equal(syncErr1, null);
    assert.equal(syncRes1?.created_count, 1, 'Overdue lent entry must create exactly 1 notification');

    const { data: syncRes2, error: syncErr2 } = await owner.client.rpc(
      'sync_lending_due_notifications',
    );
    assert.equal(syncErr2, null);
    assert.equal(syncRes2?.created_count, 0, 'Repeat sync_lending_due_notifications must dedupe');

    // 3. user_notifications isolation, write-lock, URL CHECK constraint, and lifecycle RPCs
    const { error: anonNotifRpcErr } = await guest.rpc('get_my_notifications');
    assert.notEqual(anonNotifRpcErr, null, 'Anon must not execute get_my_notifications');

    const { data: anonNotifRows, error: anonNotifErr } = await guest
      .from('user_notifications')
      .select('id')
      .eq('user_id', owner.userId);
    assert.ok(
      anonNotifErr !== null || (anonNotifRows || []).length === 0,
      'Anon must not read user_notifications',
    );

    const { error: badUrlNotifErr } = await adminClient.from('user_notifications').insert({
      user_id: owner.userId,
      category: 'lending_reminder',
      event_type: 'bad_url_test',
      title: 'تست آدرس نامعتبر',
      action_url: 'javascript:alert(1)',
    });
    assert.notEqual(
      badUrlNotifErr,
      null,
      'user_notifications action_url CHECK constraint must reject non-relative URLs',
    );

    const { error: directNotifInsertErr } = await owner.client.from('user_notifications').insert({
      user_id: owner.userId,
      category: 'lending_reminder',
      event_type: 'spoofed',
      title: 'اعلان جعلی',
    });
    assert.notEqual(
      directNotifInsertErr,
      null,
      'Authenticated users must not INSERT directly into user_notifications',
    );

    const { data: ownerNotifs, error: ownerNotifsErr } = await owner.client.rpc(
      'get_my_notifications',
      { p_limit: 20, p_offset: 0, p_category: 'lending_reminder', p_unread_only: true },
    );
    assert.equal(ownerNotifsErr, null, `get_my_notifications failed: ${ownerNotifsErr?.message}`);
    assert.equal(ownerNotifs?.success, true);
    assert.ok(
      (ownerNotifs?.items || []).length >= 1,
      'Owner must see the overdue lending notification',
    );
    const overdueNotif = ownerNotifs.items.find((n) => n.event_type === 'lending_overdue');
    assert.ok(overdueNotif?.id, 'Expected lending_overdue notification');

    // Direct SELECT, UPDATE, and DELETE by another user must fail or affect 0 rows
    const { data: crossNotifs, error: crossNotifsErr } = await contributor.client
      .from('user_notifications')
      .select('id')
      .eq('id', overdueNotif.id);
    assert.equal(crossNotifsErr, null);
    assert.deepEqual(crossNotifs || [], [], 'Contributor must not read owner notification');

    const { data: crossMarkRes } = await contributor.client.rpc('mark_notification_read', {
      p_notification_id: overdueNotif.id,
      p_is_read: true,
    });
    assert.equal(crossMarkRes?.success, false, 'Contributor must not mark owner notification read');

    const { data: crossDelRes } = await contributor.client.rpc('delete_notification', {
      p_notification_id: overdueNotif.id,
    });
    assert.equal(crossDelRes?.deleted, false, 'Contributor must not delete owner notification');

    const { error: directNotifUpdateErr } = await owner.client
      .from('user_notifications')
      .update({ is_read: true })
      .eq('id', overdueNotif.id);
    assert.notEqual(
      directNotifUpdateErr,
      null,
      'Authenticated users must not UPDATE user_notifications directly',
    );

    const { error: directNotifDeleteErr } = await owner.client
      .from('user_notifications')
      .delete()
      .eq('id', overdueNotif.id);
    assert.notEqual(
      directNotifDeleteErr,
      null,
      'Authenticated users must not DELETE user_notifications directly',
    );

    // Owner marks notification read via RPC and deletes it cleanly
    const { data: markRes, error: markErr } = await owner.client.rpc('mark_notification_read', {
      p_notification_id: overdueNotif.id,
      p_is_read: true,
    });
    assert.equal(markErr, null);
    assert.equal(markRes?.success, true);
    assert.equal(markRes?.is_read, true);

    const { data: delRes, error: delErr } = await owner.client.rpc('delete_notification', {
      p_notification_id: overdueNotif.id,
    });
    assert.equal(delErr, null);
    assert.equal(delRes?.success, true);
    assert.equal(delRes?.deleted, true);

    // 4. Changing lending_status away from lent clears lending_due_at via reset trigger
    const { data: availRes, error: availErr } = await owner.client.rpc('set_edition_lending_status', {
      p_edition_id: verifiedEdition.id,
      p_lending_status: 'available',
    });
    assert.equal(availErr, null);
    assert.equal(availRes?.success, true);
    assert.equal(
      availRes?.lending_due_at,
      null,
      'Transitioning from lent to available must clear lending_due_at via trigger',
    );

    // 5. Contact request trigger creates a contact_borrow notification for the target user
    const { error: contactNotifTriggerErr } = await adminClient
      .from('person_contact_requests')
      .insert({
        requester_user_id: contributor.userId,
        target_user_id: owner.userId,
        person_name: 'نویسنده تست اعلان',
        person_name_norm: 'نویسنده تست اعلان',
        person_role: 'playwright',
        subject_type: 'read_script',
        requester_name: 'کاربر تست اعلان',
        message: 'پیام تست برای راستی‌آزمایی تریگر اعلان درخواست تماس.',
      });
    assert.equal(
      contactNotifTriggerErr,
      null,
      `Failed inserting contact request for trigger test: ${contactNotifTriggerErr?.message}`,
    );

    const { data: contactNotifs, error: contactNotifsErr } = await owner.client.rpc(
      'get_my_notifications',
      { p_limit: 10, p_offset: 0, p_category: 'contact_borrow', p_unread_only: true },
    );
    assert.equal(contactNotifsErr, null);
    assert.ok(
      (contactNotifs?.items || []).length >= 1,
      'Incoming contact request must trigger a contact_borrow notification for target_user_id',
    );
    const { data: markAllRes, error: markAllErr } = await owner.client.rpc(
      'mark_all_notifications_read',
      { p_category: 'contact_borrow' },
    );
    assert.equal(markAllErr, null);
    assert.equal(markAllRes?.success, true);
    assert.ok((markAllRes?.updated_count || 0) >= 1, 'mark_all_notifications_read must update unread notifications');

    // 6. Orphaned moderator row in user_roles (no auth.users row) must NOT break
    //    pending_submissions / moderator_queue notifications
    const orphanModId = crypto.randomUUID();
    const { error: orphanRoleErr } = await adminClient
      .from('user_roles')
      .insert({ user_id: orphanModId, role: 'moderator' });
    assert.equal(orphanRoleErr, null, `Failed seeding orphan moderator role: ${orphanRoleErr?.message}`);
    let orphanSubId = null;
    try {
      const { data: orphanSub, error: orphanSubErr } = await adminClient
        .from('pending_submissions')
        .insert({
          action_type: 'new_submission',
          submitted_by: contributor.userId,
          payload: { title_fa: 'تست رگرسیون نقش یتیم' },
        })
        .select('id')
        .single();
      assert.equal(
        orphanSubErr,
        null,
        `Orphaned moderator role must not break pending_submissions trigger: ${orphanSubErr?.message}`,
      );
      orphanSubId = orphanSub?.id || null;
    } finally {
      if (orphanSubId) {
        await adminClient.from('pending_submissions').delete().eq('id', orphanSubId);
      }
      await adminClient.from('user_roles').delete().eq('user_id', orphanModId);
    }
  });
});


