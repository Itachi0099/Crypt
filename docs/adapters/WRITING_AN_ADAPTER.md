# Writing a source adapter

A source adapter asks one outside source (an API, an archive, a public index) about an entity and returns a standard result. CRYPT combines results from many adapters, so each one stays small and independent.

Adapters live in `packages/source-adapters/src/`. Read these first:

- `contracts.ts`: the `SourceAdapter` interface and the `SourceResult` schema.
- `demo-adapters.ts`: the smallest working adapter (`createDemoAdapter`).
- `musicbrainz.ts` and `internet-archive.ts`: live catalog clients built on `live-http.ts`. They expose search and lookup functions. Use the demo adapter as the example for the `SourceAdapter` interface.

## The contract

```ts
interface SourceAdapter<TInput, TOutput> {
  readonly id: string;
  readonly name: string;
  readonly supportedEntityTypes: readonly string[];
  execute(
    task: ResearchTask<TInput>,
    context: AdapterExecutionContext
  ): Promise<SourceResult<TOutput>>;
}
```

`execute` returns a `SourceResult`, validated by `SourceResultSchema`:

| Field                        | Meaning                                                                                                              |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `source`                     | Human-readable source name                                                                                           |
| `sourceUrl`                  | A real URL a person can open to see the evidence                                                                     |
| `entityType`                 | What the result describes                                                                                            |
| `outcome`                    | One of `success`, `partial`, `no_results`, `rate_limited`, `auth_required`, `temporarily_unavailable`, `unsupported` |
| `data`                       | Your typed payload                                                                                                   |
| `observedAt` / `retrievedAt` | ISO timestamps: when the source says it was true, and when you fetched it                                            |
| `confidence`                 | Integer 0-100 for how well the source supports the claim                                                             |
| `evidenceType`               | `direct`, `indexed`, `archived`, or `inferred` (how the data was obtained)                                           |
| `errorMessage`               | Optional, for failure outcomes                                                                                       |

## Rules

1. **Return an outcome; do not throw.** A source being down, slow, or rate-limited is normal. Return `temporarily_unavailable` or `rate_limited` so the investigation continues without it.
2. **`no_results` is not "does not exist."** It means this source found nothing. Do not turn it into a claim that a release or artist is missing.
3. **Cite a real source URL.** Every result must point at something a person can check.
4. **Do not overstate confidence.** A name match alone is weak evidence. Use a low confidence and `inferred` where you are guessing, and never present a guess as verified.
5. **Keep names exactly as the source gave them.** Do not convert to ASCII or normalize in stored values. See [ADR 0001](../adr/0001-unicode-handling.md).
6. **Be a good API citizen.** Respect the source's rate limits and terms of use. Use `catalogClient(name, intervalMs, userAgent)` from `live-http.ts`, which spaces requests per source and sends a descriptive User-Agent.
7. **No copyrighted audio.** Link to sources and openly licensed recordings. Do not host or redistribute music.
8. **No network in unit tests.** Test against saved fixtures. Run your output through `SourceResultSchema.parse` in a test so contract breaks fail early.

## A good first adapter

Pick a source with an open API and terms that allow this use, write the adapter against fixtures, and open a pull request. Good candidates are sources that add aliases, credits, or release links that the current adapters do not cover.

## What is not settled yet

The `SourceAdapter` interface and result schema are stable. The way an adapter is registered and chosen by the investigation runner is still being settled. Before you build one, open an issue saying which source you plan to use. We will confirm the approach and the wiring so your work is not wasted.
