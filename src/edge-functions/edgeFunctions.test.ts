// @vitest-environment node
import { describe, it } from 'vitest';
import {
  ADMIN_USER_OPS_TESTS,
  GET_SCRIPT_SAMPLE_URL_TESTS,
  NOTIFY_CONTACT_REQUEST_TESTS,
  SUBMIT_GUEST_INTAKE_TESTS,
  UPLOAD_SCRIPT_SAMPLE_TESTS,
} from '../../supabase/functions/_shared/edgeTestScenarios.ts';

describe('Edge Function: notify-contact-request', () => {
  for (const tc of NOTIFY_CONTACT_REQUEST_TESTS) {
    it(tc.name, async () => {
      await tc.run();
    });
  }
});

describe('Edge Function: get-script-sample-url', () => {
  for (const tc of GET_SCRIPT_SAMPLE_URL_TESTS) {
    it(tc.name, async () => {
      await tc.run();
    });
  }
});

describe('Edge Function: admin-user-ops', () => {
  for (const tc of ADMIN_USER_OPS_TESTS) {
    it(tc.name, async () => {
      await tc.run();
    });
  }
});

describe('Edge Function: submit-guest-intake', () => {
  for (const tc of SUBMIT_GUEST_INTAKE_TESTS) {
    it(tc.name, async () => {
      await tc.run();
    });
  }
});

describe('Edge Function: upload-script-sample', () => {
  for (const tc of UPLOAD_SCRIPT_SAMPLE_TESTS) {
    it(tc.name, async () => {
      await tc.run();
    });
  }
});
