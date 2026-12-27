// Deno-native behavioral test runner for Supabase Edge Functions (executed in CI).

import {
  ADMIN_USER_OPS_TESTS,
  GET_SCRIPT_SAMPLE_URL_TESTS,
  NOTIFY_CONTACT_REQUEST_TESTS,
  SUBMIT_GUEST_INTAKE_TESTS,
  UPLOAD_SCRIPT_SAMPLE_TESTS,
} from './_shared/edgeTestScenarios.ts';

for (const tc of NOTIFY_CONTACT_REQUEST_TESTS) {
  Deno.test(`notify-contact-request: ${tc.name}`, async () => {
    await tc.run();
  });
}

for (const tc of GET_SCRIPT_SAMPLE_URL_TESTS) {
  Deno.test(`get-script-sample-url: ${tc.name}`, async () => {
    await tc.run();
  });
}

for (const tc of ADMIN_USER_OPS_TESTS) {
  Deno.test(`admin-user-ops: ${tc.name}`, async () => {
    await tc.run();
  });
}

for (const tc of SUBMIT_GUEST_INTAKE_TESTS) {
  Deno.test(`submit-guest-intake: ${tc.name}`, async () => {
    await tc.run();
  });
}

for (const tc of UPLOAD_SCRIPT_SAMPLE_TESTS) {
  Deno.test(`upload-script-sample: ${tc.name}`, async () => {
    await tc.run();
  });
}
