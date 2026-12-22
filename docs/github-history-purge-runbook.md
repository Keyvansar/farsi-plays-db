# Runbook: Purging Historical Backup Commits from GitHub (P1 Privacy Remediation)

Even after removing `backups/` from `main` and enforcing `scripts/repoHygiene.test.js` in CI, GitHub can still serve previously committed files directly by their old commit SHA (`raw.githubusercontent.com/.../<old-sha>/backups/...`) until:

1. Every branch, tag, and non-PR ref is rewritten to drop the `backups/` directory and `*.csv` / `*.dump` / `*.bak` files; and
2. GitHub purges its cached views and orphaned commit objects.

> **Why this is a manual operator step:** Rewriting remote git history and requesting GitHub cached-view removal require repository admin credentials on GitHub and cannot be executed from a local workspace alone.

---

## Step 1 — Create a Fresh Mirror Clone

Run locally outside your normal working directory:

```bash
git clone --mirror https://github.com/<OWNER>/<REPO>.git repo-cleanup.git
cd repo-cleanup.git
```

## Step 2 — Rewrite All Refs with `git-filter-repo`

Install [`git-filter-repo`](https://github.com/newren/git-filter-repo) (`pip install git-filter-repo` or `brew install git-filter-repo`), then remove all historical backup paths:

```bash
git filter-repo --invert-paths \
  --path backups \
  --path-glob '*.csv' \
  --path-glob '*.dump' \
  --path-glob '*.bak' \
  --path-glob '*-debug.html'
```

Verify zero matching paths remain anywhere in history:

```bash
git rev-list --all --objects | grep -E '(^| )(backups/|\.csv$|\.dump$|\.bak$|-debug\.html$)' || echo "CLEAN"
```

Expected output: `CLEAN`.

## Step 3 — Force-Push All Branches and Tags

Re-add the `origin` remote (removed automatically by `git-filter-repo` as a safety guard) and push cleaned refs:

```bash
git remote add origin https://github.com/<OWNER>/<REPO>.git
git push origin --force --all
git push origin --force --tags
```

Also inspect GitHub for:
- **Other branches or stale tags** in the repository UI (delete any uncleaned refs).
- **Pull request refs** or **public forks** (if a fork retains the old commit, notify or remove the fork if owned by you).

## Step 4 — Request GitHub Cached-Content Removal

Because GitHub caches commit objects and raw URLs even after force-pushing:

1. Open GitHub Support → [Removing sensitive data from a repository](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository).
2. Submit a request to **purge cached views and unreferenced commit objects** for `<OWNER>/<REPO>`, citing the exposed commit SHA(s) and raw CSV path.

## Step 5 — Verify HTTP 404 on the Old Raw URL

After GitHub confirms the purge, verify that the old raw URL no longer returns data:

```bash
curl -I "https://raw.githubusercontent.com/<OWNER>/<REPO>/<OLD_COMMIT_SHA>/backups/<FILENAME>.csv"
```

Expected status: **`HTTP/2 404`**. Only mark this P1 finding closed after confirming HTTP 404.
