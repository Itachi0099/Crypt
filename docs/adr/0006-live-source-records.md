# ADR 0006 — Preserve live source records before resolving identities

**Status** — Records the implementation in the hosted preview  
**Date** — 2026-12-12

## Context

A MusicBrainz artist, a Discogs profile, an Archive uploader credit, and a Bandcamp page can all refer to the same artist. Shared names, catalog tags, and partial credits provide reasons to investigate a possible link. Those signals alone can also join different artists.

## Decision

Live excavations store their source references in `CatalogNode`. Each row retains the provider reference, display name, type, link, and tags. The identifier is a hash of the reference. For example, MusicBrainz uses its entity ID and kind, while an Archive track uses its item ID and filename. A named Archive credit is a search reference whose ID uses the case-folded name.

Live relationships refer to `CatalogNode` endpoints and carry evidence, confidence, and an assertion status. Fixture investigations use the typed Artist, Alias, Release, and Label endpoints and carry the `demo` origin. The graph projects both representations through the existing evidence model.

## Consequences

The same recording or artist can appear as several nodes with distinct provenance. The vault and graph can retain their existing source references and evidence when a link is later accepted, rejected, or revised.

Canonical identity resolution is proposed follow-up work. It should introduce a reviewable mapping between source references and canonical IDs, preserve competing claims, and keep existing graph and vault references resolvable. Names and similarity scores alone should never merge source records. The product decision and design for that mapping still need review.

Implementation references include [source references](../../apps/web/src/lib/real-catalog.ts), [live relationship persistence](../../apps/web/src/lib/real-runner.ts), and the [Prisma schema](../../prisma/schema.prisma).
