# CRYPT front-door journey (proposal)

Status: proposal for decision. Product owner approves before UI work lands.
Source: CRYPT Product Definition v1.0, §1.3 (the solution) and §17 (product identity).

## The one journey

A visitor types one obscure name and leaves with one connection they did not know about.

1. **Dig.** The visitor enters an artist, release, or label name on the home page.
2. **Identity.** CRYPT shows who the name resolves to, with its evidence and confidence. Name collisions and unverified matches are shown as such, never as settled facts.
3. **Surprise.** One connection is shown with its path: "found through a shared label credit," with the source linked.
4. **Listen or keep.** The visitor can play an example or save the find to the vault.

Everything on the front door serves these four steps. Anything that doesn't is one click away, not in the first view.

## What the front door shows

- One search field, labeled for what it searches (live catalogs). Demo entities are not the primary search path.
- Three starting points, each a short path through the journey (genre starters and the Taste Map qualify).
- No feed, no dashboard metrics, no recent-activity panel. Those are not the journey.

## What moves out of the first view

| Current destination | Proposed placement                                                      |
| ------------------- | ----------------------------------------------------------------------- |
| Investigate         | Reached from a result ("explore this further"), not the main nav        |
| Graph               | Reached from a result as its visual layer; the list view is the default |
| Audio lab           | Reached from a result that has a playable example                       |
| Vault               | Stays in the header; it is where saved finds live                       |
| Taste Map           | Stays as a starting point, not a top-level destination                  |

Target top-level navigation: Discover, Vault. Two items. The brand link goes home.

## Rules for every surface

- **Provenance is always visible.** Every claim shows its source and whether it is verified, probable, or inferred. Nothing is presented as fact without a source.
- **Demo data is labeled wherever it appears.** The DEMO badge is never hidden.
- **Every data view has four states**: loading, empty, partial (one source failed), and error. Each says which source it is about.
- **Keyboard first.** Every path in the journey works without a mouse, and the graph has a list alternative.
- **Motion is optional.** Anything animated respects `prefers-reduced-motion`.

## Success test

A first-time visitor, given one obscure artist name and no instructions, reaches step 3 in under two minutes and can say why the connection was suggested.

## Open questions for the product owner

1. Is the Taste Map a starting point or a separate product? (The current /taste-map route is built into CRYPT. SymphonyGraph is a separate app.)
2. Should Investigate survive as a page, or only as a result action?
3. Which two or three starting points ship on day one?
