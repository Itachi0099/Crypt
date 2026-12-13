# Crypt

Crypt is an underground music research tool. Start with an artist, alias, release,
or label, follow the relationships in the catalog, inspect their sources, and
save discoveries to the vault.

The [hosted review site](https://crypt-review.vercel.app) is a preview. See the
[verification report](docs/R0_COMPLETION_REPORT.md) for CI evidence and open
release checks. The legacy `v0.1.0-preview.1` tag identifies commit `6db3ac8`
only; it does not cover later preview changes or mark an R0 freeze.

The demo mode uses a labeled fictional catalog. Sound scores use overlap between catalog tags.
The other ranking signals are name collision count, inverse listener counts,
archive status, and distance from the starting point. The evidence confidence
threshold determines which claims are eligible for the graph and rankings.

## Taste Map starter

Open `/taste-map` from the CRYPT homepage for a hand-curated trail of real
catalog records, distinct from live search and the fictional demo, or enter
up to three artist names. Picking a name prefills an artist search, but CRYPT
only queries its catalog providers once you submit that search. Names are not
automatically treated as verified identities. No Spotify account is needed.
The separate SymphonyGraph app remains available for its 3D presets and
CSV/JSON imports.

## Live discovery

Open `/discover` to search MusicBrainz, Internet Archive Netlabels, Audius, and
Discogs when configured. Audius results link to the original records. MusicBrainz artist and label links lead to releases by catalog ID.
Archive creator links lead to releases listed under that credit. Catalog
results retain their source links, and a failed provider leaves the other
provider's results available.

Choose **Browse audio-ready netlabels** to find Archive releases with explicit
CC0, CC BY, or CC BY-SA metadata. Pick a reference from those recordings or
choose a local audio file. Queue recordings from the results or add tracks
individually, then compare up to six recordings. Crypt analyzes the first
45 seconds of each file in the browser and ranks it by spectral balance,
brightness, pitch profile, and tempo where a stable pulse is detected. The
16 MB input limit applies to local files and Archive recordings. The interface
links each Archive candidate to its source and license.

Use **Start excavation** on a MusicBrainz artist or track, or **Excavate
track** on an eligible Archive recording. A live excavation follows credits,
label catalogs, Archive creator credits, and shared tags. With a usable
openly licensed Archive reference, it automatically compares up to four
candidate releases. The graph records the source and basis for each suggestion.
Save a finding or the visible graph to a live collection in the vault.

MusicBrainz uses PostgreSQL for shared request spacing and cached responses.
Excavation progress, graph evidence, and vault items also use PostgreSQL.
Manual audio comparison runs in the browser.
Install FFmpeg on the server for automatic audio comparison, or set
`CRYPT_FFMPEG` to the path of the executable. Catalog research can continue if
audio is unavailable. Set `CRYPT_CATALOG_USER_AGENT` to an application name,
version, and your contact URL if you deploy another instance.

### Cross-platform discovery

Live excavations check MusicBrainz URL relationships for Bandcamp, SoundCloud,
and Discogs listings. Open an edge under **Cross-platform links** to inspect the
catalog relationship and the destination. Archive release matches based on
title and credit appear as possible matches. Crypt keeps each source record
separate, including distinct records that point to the same external page.

Open **Bandcamp, SoundCloud, and Discogs** in Live discovery to trace a public
platform URL back to MusicBrainz. SoundCloud public previews are available
through oEmbed. Bandcamp discovery uses catalog links. Its documented partner
API handles account operations. [Bandcamp API](https://bandcamp.com/developer)

### Direct platform search

Use a personal access token or your registered app’s Consumer Key and Consumer
Secret from [Discogs Developer Settings](https://www.discogs.com/settings/developers).
Register a Crypt app in [SoundCloud Your Apps](https://soundcloud.com/you/apps) to
get its Client ID and Client Secret. SoundCloud requires Artist Pro to register an app.
With a free SoundCloud account, select linked SoundCloud pages under
**Cross-platform links** to load public previews. Discogs direct search works
with either Discogs credential option.
[SoundCloud registration guide](https://developers.soundcloud.com/docs/api/register-app.html)

Add the values to the ignored `apps/web/.env.local` file and restart the web server.
Use the environment or secrets manager for a deployed server.

```dotenv
CRYPT_DISCOGS_TOKEN=
# Alternatively, leave CRYPT_DISCOGS_TOKEN blank and set these two values.
CRYPT_DISCOGS_CONSUMER_KEY=
CRYPT_DISCOGS_CONSUMER_SECRET=
CRYPT_SOUNDCLOUD_CLIENT_ID=
CRYPT_SOUNDCLOUD_CLIENT_SECRET=
```

Start a new live excavation. **Direct platform search** in its graph shows each
provider's findings and why they matched. Crypt distinguishes URLs independently
recorded in MusicBrainz from possible matches based on names, titles, or credits.
Discogs searches artists and releases, so a track excavation looks there for the
release that contains the track. Direct API results are short-lived, and the vault
keeps evidence from independently recorded catalog links.
[Discogs API terms](https://support.discogs.com/hc/en-us/articles/360009334593-API-Terms-of-Use) · [SoundCloud API terms](https://developers.soundcloud.com/docs/api/terms-of-use)

### Dig through Discogs

Paste a Discogs artist, label, or release URL in Live discovery and choose
**Excavate on Discogs**. Live excavations also follow explicit Discogs links
from MusicBrainz. Crypt samples the artist’s main discography, finds labels
through specific editions, and looks for releases by other artists on those
labels. A smaller label catalog and EP or single formats raise the discovery
score. The score reflects those catalog signals.

Choose a release under **Discogs finds** in the graph to inspect the label and
source records. **Save finding** keeps Crypt’s recorded observation and links
to the current Discogs pages in the vault.

### Listen to an excavation

Select a recording or release in the graph, investigation, or vault. **Play
highlight** ranks passages in the first 150 seconds of a supported Archive
recording and plays up to 15 seconds. It favors sustained sound and rhythmic
changes and includes the recording and license links. A MusicBrainz or Discogs
record can use a matching Archive edition when the title and artist agree.
**Find audio** on catalog releases checks for a highlight and shows linked
streaming pages or search options when no clip is available. **Open on**
opens the original catalog record. **Play here with Internet Archive** and
**Play here with Bandcamp** open the respective provider’s embedded player.
FFmpeg powers highlight analysis and encoding.

### Hosted review

The Vercel project uses `apps/web` as its root directory and Node.js 22.
Use `cd ../.. && pnpm db:generate && pnpm --filter @crypt/web... build`
as the build command. Provision a separate PostgreSQL database for the review
environment, set `DATABASE_URL` and `CRYPT_SECURE_COOKIES=true`, then run
`pnpm db:migrate` and `pnpm db:seed` against that database before the first
deployment. The hosted build traces its own FFmpeg executable for licensed
audio analysis and highlights.

## Run locally

Use Node.js 22, pnpm 9, and PostgreSQL 16.

```sh
pnpm install --frozen-lockfile
docker compose up -d --wait postgres
cp .env.example .env
export DATABASE_URL="postgresql://crypt_user:crypt_password@localhost:5432/crypt_dev?schema=public"
pnpm db:generate
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Open [Crypt](http://localhost:3000), start with **⣾⣽⣻⢿**, and run a depth-2
excavation. Select a relationship in the graph or table to inspect its evidence.
Use **Alt+V** to switch between the canvas and table. Save an individual finding or the visible graph to a vault collection. The vault and investigation
history belong to the current browser and persist across reloads. Clearing its
cookie loses access to that anonymous workspace.

Set `CRYPT_RANKING_CONFIG` to a JSON object to override ranking weights and the
evidence threshold. The five weights must sum to 1.

```json
{
  "weights": { "ws": 0.2, "wi": 0.2, "wo": 0.3, "wa": 0.15, "wc": 0.15 },
  "minEvidenceConfidenceGate": 50
}
```

## Verify

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
CRYPT_DB_INTEGRATION=1 pnpm --filter @crypt/database exec vitest run src/__tests__/constraints.test.ts
pnpm --filter @crypt/web exec playwright install chromium
pnpm test:e2e
```

The browser tests use the seeded demo database. [Product requirements](docs/CRYPT_PRD.md)
describe R0 and the longer-term source integration plans.

## License

Crypt’s original project code is licensed under the [GNU Affero General Public
License, version 3 only](LICENSE) (`AGPL-3.0-only`). Third-party code and data
remain subject to their respective licenses and notices.
