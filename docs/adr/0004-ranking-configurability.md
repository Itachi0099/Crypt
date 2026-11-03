# ADR 0004: Multi-Dimensional Ranking Model and Provenance Gating

**Status:** Accepted  
**Date:** 2026-11-03  
**Deciders:** Lead Engineer  
**Consulted:** CRYPT Product Definition v1.0.1

---

## Context

Commercial recommendation systems rely heavily on collaborative filtering and play-count signals, inherently reinforcing popularity bias and burying underground or inactive artists. Conversely, a platform like CRYPT requires ranking that highlights obscurity, historical archival significance, and obscure sonic connections.

However, hardcoding ranking weights in source code creates an inflexible system that cannot be tuned for different research scenarios (e.g. an "Archivist Mode" prioritizing historical significance vs an "Underground DJ Mode" prioritizing obscure dance music). Furthermore, mixing evidence confidence into the recommendation score creates a dangerous incentive where well-documented mainstream artists outrank obscure gems simply because their data is more certain.

## Decision

### 1. Standardized Discovery Metric Vocabulary

Discovery scoring evaluates candidates across five orthogonal dimensions, all normalized to the $[0, 100]$ interval:

- **$S_s$ (Sound Similarity):** Timbral and acoustic proximity, genre affinity, and sound-design correlation.
- **$S_i$ (Identity Uniqueness):** Typographic distinctiveness, cryptic Unicode symbols, and homoglyphs.
- **$S_o$ (Obscurity):** Multi-source inverse popularity (calculated from low follower counts, micro-pressings, netlabel distribution).
- **$S_a$ (Archive Significance):** Defunct label status, physical rarity, out-of-print status, and historical importance.
- **$S_c$ (Connection Relevance):** Shortest path distance, collaborator density, and scene cohesion in the knowledge graph.

### 2. Configurable Linear Combination

The composite discovery score $S \in [0, 100]$ is computed as:
$$S = w_s S_s + w_i S_i + w_o S_o + w_a S_a + w_c S_c$$
where weights are strictly defined via an externalized, Zod-validated configuration schema:

- Default weights: $w_s = 0.20, w_i = 0.20, w_o = 0.30, w_a = 0.15, w_c = 0.15$ ($\sum w = 1.0$).
- Weights may be overridden per investigation or preset (e.g., `archival_focus`, `sonic_exploration`, `cryptic_identity`).

### 3. Strict Separation of Evidence Confidence as a Gate

Evidence confidence ($C_e \in [0, 100]$) is **never** an additive component of $S$. Instead, it serves as an epistemic **gate**:
$$\text{PassesGate}(e) \iff C_e(e) \ge \text{config.minEvidenceConfidence}$$
Findings that fail the confidence threshold are rejected or routed to the "Unverified Hypothesis" quarantine view. This prevents high-confidence mainstream entities from artificially boosting their underground score $S$, and prevents low-confidence guesses from masquerading as verified discoveries.

## Consequences

### Positive

- Fully configurable discovery behavior without code modifications or recompilation.
- Pure recommendation score reflects underground research value, unpolluted by certainty bias.
- Clear mathematical contract easy to unit-test and verify against synthetic fixtures.

### Negative / Trade-offs

- Requires normalizing distinct upstream metrics to $[0, 100]$ scales before evaluating the formula.
- Users must understand the distinction between discovery ranking ($S$) and epistemic certainty ($C_e$).
