# Database Runtime Authorization Integration Tests

This suite executes real SQL / PostgREST / Auth / Storage requests against a local Supabase PostgreSQL instance (`supabase start`) after replaying all migrations from scratch (`supabase db reset`).

Unlike static SQL regex checks (`scripts/check-migration-invariants.mjs`), these tests verify **runtime PostgreSQL authorization**, triggers, RLS policies, column grants, and storage permissions across all five roles:

| Operation | Guest (`anon`) | Contributor | Owner | Moderator | Admin |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Browse verified public catalog | Yes | Yes | Yes | Yes | Yes |
| Read hidden / unverified records | No | No | Own only | Yes | Yes |
| Read private `farsi_editions` columns (`submitter_email`, `submitted_by`, `script_sample_path`) | No | No | Via RPC | Via RPC | Via RPC |
| Guest submission rate limit (40 per 5 minutes & 64 KB cap) & flag limit | Enforced | N/A | N/A | N/A | N/A |
| Mutate `works.written_year` on a shared multi-edition work | No | No | Blocked | Yes | Yes |
| Edit another user's unproduced play | No | No | Own only | Yes | Yes |
| Read another user's private library / lending status | No | No | Own only | No | No |
| Read another user's contact requests | No | No | Participant only | No | No |
| Upload/read unauthorized private `script-samples` | No | No | Direct upload revoked (via `upload-script-sample`); own delete only; signed URL read | Via signed URL | Via signed URL |
| Change user roles (`user_roles` / `admin_set_user_role`) | No | No | No | No | Yes |
| Invited user default role (`handle_new_user` S3 fail-closed) | N/A | `contributor` | `contributor` | Explicit admin promotion only | Explicit admin promotion only |
| Refactored JSONB search RPCs (`search_*_json`) parity, visibility & regression matrix | Verified | Verified | Verified | Verified | Verified |
| Append-only `enrichment_manual_reviews` immutability & actor stamping | No | No | No | Insert only | Insert only |
| Immediate access revocation after role demotion / deletion | N/A | Enforced | Enforced | Enforced | Enforced |

## Running Locally

```bash
supabase start
supabase db reset
SUPABASE_URL=http://127.0.0.1:54321 \
SUPABASE_ANON_KEY="$(supabase status -o env | grep ANON_KEY | cut -d= -f2 | tr -d '\"')" \
SUPABASE_SERVICE_ROLE_KEY="$(supabase status -o env | grep SERVICE_ROLE_KEY | cut -d= -f2 | tr -d '\"')" \
node --test tests/db/rls-authorization.test.mjs
```

In GitHub Actions, the `db-authorization` job in `.github/workflows/ci.yml` starts local Supabase automatically, replays all migrations on a clean database, and runs this suite.
