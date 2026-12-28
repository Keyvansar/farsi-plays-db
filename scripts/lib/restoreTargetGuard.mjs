/**
 * Fail-closed destination safety guard for backup-restore and restore-drill scripts.
 *
 * Ensures destructive / mutating restore operations (Storage uploads with
 * `upsert: true`, sentinel seeding in `verify-backup-restore.mjs`, etc.) can
 * ONLY target localhost/loopback or explicitly approved non-production
 * Supabase scratch/staging project refs — NEVER the live production project.
 */

export const KNOWN_PRODUCTION_PROJECT_REF = 'fznjnpbomymaufuskeyt';

const LOCALHOST_HOSTS = new Set([
  'localhost',
  '127.0.0.1',
  '::1',
  '[::1]',
  'host.docker.internal',
]);

const SUPABASE_HOST_RE = /^([a-z0-9]{10,})\.supabase\.co$/i;
const PROJECT_REF_RE = /^[a-z0-9]{10,}$/i;

/**
 * Parse a comma-separated list of approved scratch/staging project refs
 * (e.g. from `RESTORE_ALLOWED_PROJECT_REFS` or repeated `--allow-target-ref`).
 */
export function parseAllowedProjectRefs(rawValue) {
  const items = Array.isArray(rawValue)
    ? rawValue
    : String(rawValue || '').split(',');
  const refs = [];
  for (const item of items) {
    const clean = String(item || '').trim().toLowerCase();
    if (!clean) continue;
    if (!PROJECT_REF_RE.test(clean)) {
      throw new Error(`Invalid Supabase project ref in allowlist: "${item}"`);
    }
    if (clean === KNOWN_PRODUCTION_PROJECT_REF) {
      throw new Error(
        `Refusing to allowlist known production project "${KNOWN_PRODUCTION_PROJECT_REF}" as a restore target.`,
      );
    }
    if (!refs.includes(clean)) {
      refs.push(clean);
    }
  }
  return refs;
}

/**
 * Validate a restore destination URL using a strict fail-closed policy:
 *  - Always rejects missing/malformed URLs or non-http(s) protocols.
 *  - Always rejects the known production project (`fznjnpbomymaufuskeyt`),
 *    even if someone passes it in `allowedProjectRefs`.
 *  - Permits local Docker/Supabase loopback hosts (`localhost`, `127.0.0.1`,
 *    `[::1]`, `host.docker.internal`) without extra flags.
 *  - Rejects all other remote hosts by default unless the host is a valid
 *    `<ref>.supabase.co` URL whose `<ref>` is explicitly listed in
 *    `allowedProjectRefs` (from `RESTORE_ALLOWED_PROJECT_REFS` or `--allow-target-ref`).
 */
export function assertSafeRestoreTargetUrl(targetUrl, options = {}) {
  const raw = String(targetUrl || '').trim();
  if (!raw) {
    throw new Error('Restore destination URL is required and cannot be empty.');
  }

  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error(`Invalid restore destination URL: "${raw}"`);
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(
      `Refusing restore destination with unsupported protocol "${parsed.protocol}" (expected http: or https:).`,
    );
  }

  const hostname = parsed.hostname.toLowerCase();
  const normalizedUrl = parsed.href.toLowerCase();

  // Unconditional hard block on the known production project reference
  if (
    hostname.includes(KNOWN_PRODUCTION_PROJECT_REF) ||
    normalizedUrl.includes(KNOWN_PRODUCTION_PROJECT_REF)
  ) {
    throw new Error(
      `Refusing to restore into live production project "${KNOWN_PRODUCTION_PROJECT_REF}" (${parsed.origin}). Restore drills must target localhost or an isolated scratch/staging project.`,
    );
  }

  // Validate allowlist first so smuggling production ref in allowlist always fails loudly
  const allowedRefs = parseAllowedProjectRefs(options.allowedProjectRefs || []);

  if (LOCALHOST_HOSTS.has(hostname)) {
    return {
      origin: parsed.origin,
      kind: 'localhost',
      projectRef: null,
    };
  }

  const supaMatch = hostname.match(SUPABASE_HOST_RE);
  if (!supaMatch) {
    throw new Error(
      `Refusing unapproved remote restore destination "${parsed.origin}". Only localhost/127.0.0.1 or explicitly approved <project-ref>.supabase.co scratch/staging targets are permitted.`,
    );
  }

  const projectRef = supaMatch[1].toLowerCase();
  if (projectRef === KNOWN_PRODUCTION_PROJECT_REF) {
    throw new Error(
      `Refusing to restore into live production project "${KNOWN_PRODUCTION_PROJECT_REF}".`,
    );
  }

  if (!allowedRefs.includes(projectRef)) {
    throw new Error(
      `Refusing to restore into unapproved remote Supabase project "${projectRef}" (${parsed.origin}). Pass --allow-target-ref ${projectRef} or set RESTORE_ALLOWED_PROJECT_REFS=${projectRef} only for a verified scratch/staging project.`,
    );
  }

  return {
    origin: parsed.origin,
    kind: 'approved_staging',
    projectRef,
  };
}
