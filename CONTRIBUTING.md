# Contributing to CRYPT

CRYPT is a side project that finds music conventional discovery misses. It is built in the open, with no deadline, and contributions of any size are welcome, including questions, bug reports, and documentation.

## Where to start

- **Source adapters** are the best entry point. Each one is self-contained and testable without understanding the whole app. See [Writing a source adapter](docs/adapters/WRITING_AN_ADAPTER.md).
- Issues labeled `good first issue` are small and scoped. Issues labeled `help wanted` are larger.
- Not sure where you fit? Open an issue and describe what you are interested in.

## Run it locally

Use Node.js 22, pnpm 9, and PostgreSQL 16 (Docker Compose provides Postgres).

```sh
pnpm install --frozen-lockfile
docker compose up -d --wait postgres
test -e .env || cp .env.example .env
export DATABASE_URL="postgresql://crypt_user:crypt_password@localhost:5432/crypt_dev?schema=public"
pnpm db:generate
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Then open <http://localhost:3000>.

## Before you open a pull request

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

If you changed the database schema or constraints, also run the database integration tests (see the README, "Verify"). If you changed the interface, run `pnpm test:e2e`.

Tell us in the pull request what you ran. Say so plainly if you could not run something.

## Principles that every change follows

These come from the [product definition](docs/CRYPT_PRD.md) and are enforced in review.

- **Evidence over assumptions.** A factual connection needs a source. Do not present a guess as a fact.
- **Preserve identity.** Never convert artist names to ASCII or otherwise destroy the original spelling. See [ADR 0001](docs/adr/0001-unicode-handling.md).
- **Label demo data.** Demo data is marked `demo` and must never be mixed into real records.
- **Be a good API citizen.** Respect each source's rate limits and terms, and send a descriptive User-Agent.
- **No hosted copyrighted audio.** CRYPT links to sources and licensed recordings. It does not host or redistribute music.
- **Failures are data.** A failing source must not stop an investigation. Return an outcome instead of throwing.

## Sign your commits

Add a `Signed-off-by` line with `git commit -s`. This is the [Developer Certificate of Origin](https://developercertificate.org/). It states that you wrote the change, or have the right to submit it, under the project's license.

## License

CRYPT's original code is licensed under AGPL-3.0-only (see [LICENSE](LICENSE)). By contributing, you agree that your contribution is licensed under the same terms.

## What to expect

This is a side project, so reviews are best-effort. Expect a first response within about a week. Small, focused pull requests are reviewed fastest. If a change is large, open an issue first so we can agree on the approach before you spend time on it.

Please be kind. Keep feedback specific to the work and treat other contributors with respect.
