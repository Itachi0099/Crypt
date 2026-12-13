# Crypt R0 verification and hosted preview

The R0 plan called for a fixture-only milestone with explicit approval between phases. The repository shipped live catalog work before that freeze. Commit `612f0b1` combined much of the work covered by phases 2 through 6. The hosted site is a review preview. The original phase approvals and release freeze have no recorded sign-off.

## Verification record

The legacy tag `v0.1.0-preview.1` points to `6db3ac8` only. It is not a label
for later preview changes or a sign-off on the original R0 release gates.

The hosted preview at `6db3ac8` passed [GitHub Actions run 48829320292](https://github.com/Itachi0099/Crypt/actions/runs/48829320292). That run executed lint, TypeScript checks, unit tests, a production build, PostgreSQL 16 migrations and seeded constraint tests, and the Chromium Playwright suite. Earlier local verification used PGlite and manual browser checks because the sandbox blocked native PostgreSQL and Playwright. The Actions run supplies independent PostgreSQL and Playwright evidence.

| Area                                    | Evidence and remaining scope                                                                                                                                                      |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unicode and name collisions             | Unit tests cover NFC, confusable skeletons, mixed scripts, and symbol-only names. The browser workflow starts from the Unicode fixture.                                           |
| Reversible alias claims                 | Manual API verification exercised confirm and undo against a demo relationship. Full automated coverage of reversible linking of multiple aliases remains open.                   |
| Relationship persistence and provenance | PostgreSQL tests cover typed endpoints, origin isolation, and evidence requirements. The browser suite opens the graph evidence inspector and saves a finding and graph snapshot. |
| Graph and runner                        | Playwright exercises the demo relationship table and the approval and cancellation flow. The complete investigation acceptance matrix and full accessibility audit remain open.   |
| Adapter contracts                       | Unit tests exercise the simulated outcomes of the demo adapters.                                                                                                                  |
| Type checks and build                   | Both passed in the cited Actions run.                                                                                                                                             |

## Features in the hosted preview

- **Live Discovery** searches MusicBrainz, Internet Archive Netlabels, Audius, and Discogs when configured. Bandcamp, SoundCloud, and Discogs also have public source lookup options.
- **Investigate** lists active and past runs and links each run’s findings to the graph’s evidence inspector. Live runs follow catalog evidence, including Discogs labels and releases. Audius currently contributes search results with links to the original catalog pages.
- **Listening** uses provider players for eligible Bandcamp and Internet Archive records. Crypt can compare audio and generate short highlights from supported Archive recordings with compatible licenses. Source availability and file limits affect coverage.
- **Vault** saves findings and graph snapshots to the current browser’s anonymous workspace. Public source and correction suggestions can be filed via the repository’s GitHub form.

## Open release work

- The browser UUID is a bearer identifier stored in an HTTP-only cookie. The hosted preview uses Secure cookies over HTTPS. Account sign-in, recoverable workspaces, and multi-user permissions remain open. The development `APP_SECRET` placeholder is part of environment validation and does not authenticate browsers.
- MusicBrainz uses a shared PostgreSQL rate gate and response cache. Its upstream can still return 503, and the interface lets visitors retry that source while other results remain available. Audio request limits and caches remain local to each process.
- A full accessibility audit, public traffic and resource-limit checks, and maintainer approval of the release gates remain open. Crypt’s original project code is licensed under [AGPL-3.0-only](../LICENSE).
- The proposed next identity milestone is an evidence-backed mapping from source records to canonical artists and releases. See [ADR 0006](adr/0006-live-source-records.md).
