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
    const { error: roleErr } = await adminClient.from('user_roles').upsert({
      user_id: userId,
      role,
    });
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

  const { data: unverifiedEdition, error: edUnverErr } = await adminClient
    .from('farsi_editions')
    .insert({
      work_id: sharedWork.id,
      title_fa: 'نمایشنامه تاییدنشده نمونه',
      publisher: 'نشر نمونه',
      publication_status: 'unproduced',
      is_verified: false,
      is_auto_hidden: false,
      submitted_by: owner.userId,
    })
    .select('id')
    .single();
  assert.equal(edUnverErr, null, `Failed seeding unverified edition: ${edUnverErr?.message}`);

  t.after(async () => {
    await adminClient.from('pending_submissions').delete().eq('submitter_name', '__rls_rate_limit_probe__');
    await adminClient.from('flags').delete().eq('details', '__rls_flag_probe__');
    await adminClient.from('person_contact_requests').delete().eq('requester_user_id', contributor.userId);
    await adminClient.from('user_library_entries').delete().eq('user_id', owner.userId);
    await adminClient.from('farsi_editions').delete().eq('work_id', sharedWork.id);
    await adminClient.from('works').delete().eq('id', sharedWork.id);
    for (const u of [contributor, owner, moderator, admin, disposableUser]) {
      await adminClient.auth.admin.deleteUser(u.userId).catch(() => {});
    }
  });

  await t.test('1. Public catalog visibility & hidden/unverified isolation across roles', async () => {
    // Guest can read verified non-hidden edition, never hidden or unverified
    const { data: guestRows, error: guestErr } = await guest
      .from('farsi_editions')
      .select('id, title_fa, is_verified')
      .in('id', [verifiedEdition.id, hiddenEdition.id, unverifiedEdition.id]);
    assert.equal(guestErr, null);
    assert.deepEqual(
      (guestRows || []).map((r) => r.id),
      [verifiedEdition.id],
      'Guest must only see verified, non-hidden editions',
    );

    // Other contributor also cannot see hidden or another user’s unverified edition
    const { data: contribRows, error: contribErr } = await contributor.client
      .from('farsi_editions')
      .select('id')
      .in('id', [verifiedEdition.id, hiddenEdition.id, unverifiedEdition.id]);
    assert.equal(contribErr, null);
    assert.deepEqual(
      (contribRows || []).map((r) => r.id),
      [verifiedEdition.id],
      'Non-owner contributor must not see hidden or others’ unverified editions',
    );

    // Moderator sees all 3 including hidden and unverified
    const { data: modRows, error: modErr } = await moderator.client
      .from('farsi_editions')
      .select('id')
      .in('id', [verifiedEdition.id, hiddenEdition.id, unverifiedEdition.id]);
    assert.equal(modErr, null);
    assert.equal((modRows || []).length, 3, 'Moderator should see verified, hidden, and unverified editions');
  });

  await t.test('2. Column-level privacy: anon cannot read private submitter/storage columns directly', async () => {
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
  });

  await t.test('3. HIGH #1 Regression: guest pending_submissions 64 KB cap & 40/hr rate limit enforced', async () => {
    // 64 KB payload cap must block oversized guest submission immediately
    const hugeSynopsis = 'الف'.repeat(40_000); // > 64 KB UTF-8
    const { error: hugeErr } = await guest.from('pending_submissions').insert({
      submission_type: 'new_edition',
      submitter_name: '__rls_rate_limit_probe__',
      payload: { title_fa: 'تست حجم زیاد', synopsis: hugeSynopsis },
    });
    assert.notEqual(hugeErr, null, 'Oversized (>64KB) guest pending_submission MUST be rejected');

    // Insert 40 small guest submissions -> should succeed, 41st MUST fail
    const batch40 = Array.from({ length: 40 }, (_, i) => ({
      submission_type: 'new_edition',
      submitter_name: '__rls_rate_limit_probe__',
      payload: { title_fa: `تست محدودیت ${i + 1}` },
    }));
    const { error: batchErr } = await guest.from('pending_submissions').insert(batch40);
    assert.equal(batchErr, null, `First 40 guest submissions should succeed, got: ${batchErr?.message}`);

    const { error: overflowErr } = await guest.from('pending_submissions').insert({
      submission_type: 'new_edition',
      submitter_name: '__rls_rate_limit_probe__',
      payload: { title_fa: 'تست چهل و یکم' },
    });
    assert.notEqual(overflowErr, null, '41st guest pending_submission within 1 hour MUST be blocked by rate limit');
  });

  await t.test('4. HIGH #2 Regression: confirmed user cannot rewrite shared verified work written_year', async () => {
    // Contributor attaches an unproduced play to the existing shared work via RPC
    const { data: createdPlay, error: createRpcErr } = await contributor.client.rpc('create_unproduced_play', {
      p_title_fa: 'نسخه آزمایشی کاربر',
      p_playwright_fa: ['نویسنده نمونه یک'],
      p_source_language: 'fa',
      p_existing_work_id: sharedWork.id,
      p_written_year: 1352,
      p_written_year_calendar: 'solar',
    });
    assert.equal(createRpcErr, null, `create_unproduced_play failed: ${createRpcErr?.message}`);
    const editionId = createdPlay?.edition_id || createdPlay?.id;
    assert.ok(editionId, 'Expected created edition_id from create_unproduced_play');

    // Now contributor attempts to change the year to 1 via update_unproduced_play_by_owner
    const { error: attackErr } = await contributor.client.rpc('update_unproduced_play_by_owner', {
      p_edition_id: editionId,
      p_title_fa: 'نسخه آزمایشی کاربر',
      p_written_year: 1,
      p_written_year_calendar: 'solar',
    });
    assert.notEqual(
      attackErr,
      null,
      'Non-moderator owner edit MUST be blocked from rewriting written_year on a shared multi-edition work',
    );

    // Double-check the shared work row is completely untouched
    const { data: afterWork } = await adminClient
      .from('works')
      .select('written_year, written_year_calendar')
      .eq('id', sharedWork.id)
      .single();
    assert.equal(afterWork?.written_year, 1352, 'Shared work written_year must remain 1352');
    assert.equal(afterWork?.written_year_calendar, 'solar');

    // Clean up contributor's unproduced edition
    await adminClient.from('farsi_editions').delete().eq('id', editionId);
  });

  await t.test('5. Edit another user’s work / unproduced play denied for contributor', async () => {
    const { error: otherEditErr } = await contributor.client.rpc('update_unproduced_play_by_owner', {
      p_edition_id: unverifiedEdition.id,
      p_title_fa: 'تغییر غیرمجاز',
    });
    assert.notEqual(otherEditErr, null, 'Contributor must NOT edit another user’s unproduced play');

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

      const { error: rpcRoleErr } = await client.rpc('admin_set_user_role', {
        p_target_user_id: contributor.userId,
        p_role: 'admin',
      });
      assert.notEqual(rpcRoleErr, null, `${name} MUST NOT call admin_set_user_role`);
    }

    // Admin CAN change a user’s role and then demote them
    const { error: promoteErr } = await admin.client.rpc('admin_set_user_role', {
      p_target_user_id: disposableUser.userId,
      p_role: 'contributor',
    });
    assert.equal(promoteErr, null, `Admin role update failed: ${promoteErr?.message}`);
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
      status: 'read',
      is_owned: true,
      lending_status: 'private',
      lending_note: 'یادداشت کاملاً خصوصی',
    });
    assert.equal(libErr, null, `Owner library insert failed: ${libErr?.message}`);

    // Contributor cannot read owner's private library rows
    const { data: snoopedLib } = await contributor.client
      .from('user_library_entries')
      .select('id, lending_note')
      .eq('user_id', owner.userId);
    assert.deepEqual(snoopedLib || [], [], 'Other users must NEVER read another user’s private library entries');

    // Guest cannot read any library entries
    const { data: guestLib } = await guest.from('user_library_entries').select('id');
    assert.deepEqual(guestLib || [], [], 'Guest must NEVER read user_library_entries');

    // Contact request privacy: contributor sends to owner; third party (moderator) cannot read it
    const { data: reqRow, error: reqErr } = await adminClient
      .from('person_contact_requests')
      .insert({
        requester_user_id: contributor.userId,
        target_user_id: owner.userId,
        person_name: 'نویسنده نمونه یک',
        person_role: 'playwright',
        subject_type: 'read_script',
        message: 'درخواست خصوصی تست',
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

  await t.test('9. Private storage script-samples isolation (no cross-user upload/download)', async () => {
    const fakePdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]); // %PDF-1.4
    const ownerPath = `${owner.userId}/11111111-1111-4111-8111-111111111111.pdf`;

    // Contributor tries uploading into owner's folder -> MUST fail
    const { error: crossUploadErr } = await contributor.client.storage
      .from('script-samples')
      .upload(ownerPath, fakePdf, { contentType: 'application/pdf', upsert: true });
    assert.notEqual(crossUploadErr, null, 'Contributor must NOT upload into another user’s script-samples path');

    // Guest tries creating signed URL or downloading directly -> MUST fail
    const { error: guestDlErr } = await guest.storage.from('script-samples').download(ownerPath);
    assert.notEqual(guestDlErr, null, 'Guest must NOT download from private script-samples bucket');
  });
});
