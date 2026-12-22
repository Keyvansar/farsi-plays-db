// Deno-native behavioral test runner for Supabase Edge Functions (executed in CI).

import {
  GET_SCRIPT_SAMPLE_URL_TESTS,
  NOTIFY_CONTACT_REQUEST_TESTS,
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
