# Crypt R0 verification

The demo workflow takes a starting point from the catalog, runs a bounded
investigation, and shows source-backed relationships in the graph and table.
A depth-2 investigation of **⣾⣽⣻⢿** produced 12 nodes and 14 relationships.
The nodes include the starting artist, one alias, three releases, two labels,
and five other artists.

| Acceptance criterion          | Evidence                                                                                                                                                     |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Unicode identity preservation | Fixtures and tests cover fullwidth names, symbol-only names, combining marks, right-to-left text, and emoji.                                                 |
| Reversible alias links        | The browser workflow confirmed an alias and undid the review. The API returned both actions and the original claim in the review history.                    |
| Artist name collisions        | The Unicode search test returned the Latin and Cyrillic lookalikes as distinct artists.                                                                      |
| Relationship persistence      | Three migrations and the demo seed applied. Integration checks covered typed endpoints, data-origin isolation, and required evidence.                        |
| Source provenance             | The browser inspector displayed the archived snippet, confidence, and source record.                                                                         |
| Graph rendering               | Cytoscape rendered the 12-node demo in the in-app browser. The relationship table exposed its claims and evidence controls, and Alt+V switched to the table. |
| Investigation state           | API checks covered approval, pause, resume, cancellation, and task limits. A running job resumed at process startup and completed without a new API request. |
| Adapter contracts             | All eight demo engines passed contract tests for all seven documented outcomes.                                                                              |
| Type checking                 | `pnpm typecheck` passed across the workspace.                                                                                                                |
| Production build              | `pnpm build` passed.                                                                                                                                         |

Lint, 94 unit tests, and four database integration tests passed. The local sandbox
blocked native PostgreSQL shared memory and the Chromium launch required by
Playwright. Database verification used PGlite through a PostgreSQL socket, and the
browser journey was exercised manually in the in-app browser. CI is configured
to run the automated browser and database checks against PostgreSQL 16.

R0 uses local fixtures with source snippets and uses catalog tag overlap for
sound similarity. Live catalogs, real identity resolution, and audio analysis
are future work. Vault collections retain individual findings and filtered graph snapshots with their evidence. A full accessibility audit remains open.
