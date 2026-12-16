# Releasing Crypt

Crypt uses trunk-based development. Open pull requests from short-lived
branches into `main`, run CI, and delete the branches after merging. Tag the
tested commit on `main` for each release. GitHub Actions verifies pull
requests and pushes to `main`.

## Vercel automatic deployments

Track `main` in the Production environment for the `crypt-review` project.
The project uses this custom command under **Settings → Build and Deployment
→ Ignored Build Step** to build pushes from `main` and skip other refs:

```sh
[ "$VERCEL_GIT_COMMIT_REF" != main ]
```

Vercel skips a build when the command returns zero. Manage the branch rule
in the project settings. [Vercel documentation](https://vercel.com/docs/project-configuration/project-settings#ignored-build-step)

The [Production smoke workflow](https://github.com/Itachi0099/Crypt/actions/workflows/production-smoke.yml)
runs after a successful Vercel production deployment. It checks the deployed
revision, public discovery pages, and the vault API on the public site.
CI uploads the HTML report and Playwright test artifacts when browser tests fail.

## Rollback

`rollback/pre-record-deck-0251647` preserves commit
[`0251647`](https://github.com/Itachi0099/Crypt/commit/02516478bb49758a01db465aa68dd1e63faf1f27),
the snapshot before the Archive record deck. Use Vercel’s rollback to restore
a known-good production deployment when one is available. If the pre-deck
snapshot is needed for a code fix, use the rollback branch as a reference
and open a revert or fix pull request into `main`. Check database migration
compatibility before rolling back application code. A code rollback does
not restore database state.

## v0.2.0 release verification

[`v0.2.0`](https://github.com/Itachi0099/Crypt/tree/v0.2.0) points to
`9756ba3491e171757d77422fd1e223fda5ee2c86`. The
[release CI run](https://github.com/Itachi0099/Crypt/actions/runs/49104505521/attempts/1)
and [rerun on the same commit](https://github.com/Itachi0099/Crypt/actions/runs/49104505521/attempts/2)
both passed lint, type checking, unit tests, the production build, PostgreSQL 16
migrations and seed, four database constraint tests, and 13 Chromium
Playwright tests. The database constraint tests ran in their dedicated step.

### Not verified in CI at release time

- The FFmpeg-dependent server audio test was skipped.
- Playwright ran Chromium only. Firefox, WebKit, and audible playback from
  live third-party providers were outside the release CI coverage.
