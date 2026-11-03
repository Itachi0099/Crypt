# ADR 0001: Unicode Handling, Preservation, and Homoglyph Collision Detection

**Status:** Accepted  
**Date:** 2026-11-03  
**Deciders:** Lead Engineer  
**Consulted:** CRYPT Product Definition v1.0.1  

---

## Context
Underground and experimental music producers frequently utilize non-standard naming conventions:
- Pure symbols and Braille characters (e.g. `⣾⣽⣻⢿`, `†‡†`, `//▽▲▽\\`).
- Fullwidth and halfwidth typography (e.g. `ＮＥＯ ＴＯＫＹＯ`).
- Combining diacritical marks and Zalgo text (e.g. `V̴O̴I̴D̴`).
- Right-to-Left (RTL) scripts (Arabic, Hebrew) mixed with LTR punctuation.
- Emojis and surrogate pairs (e.g. `🔮✨`).
- Intentional homoglyphs across character sets to create distinct or confusing identities (e.g. Cyrillic `а` U+0430 vs Latin `a` U+0061).

Conventional music ingestion pipelines (and relational databases configured naively) frequently apply lossy ASCII-folding (e.g. converting `ＮＥＯ` to `NEO` or stripping non-ASCII characters). In CRYPT, this is a fatal flaw: identity distortion destroys underground artist provenance.

## Decision
We enforce a strict four-layer, non-destructive Unicode representation model across all textual entities (`Artist`, `Alias`, `Label`):

1. **`rawName` (Immutable Source Fidelity):**
   - Stored exactly as input byte-for-byte in UTF-8 without modification or stripping.
   - Preserves RTL markers, combining characters, zero-width joiners, and emoji sequences.
   - Rendered as the primary display name in UI headers and entity titles.

2. **`nfcName` (Canonical Composition):**
   - Generated via `rawName.normalize('NFC')` (Unicode Standard Annex #15).
   - Resolves equivalent visual representations composed differently (e.g. single code point `é` U+00E9 vs `e` + combining acute accent `e\u0301`).
   - Used for stable relational equality checks and uniqueness comparisons.

3. **`caseFoldedKey` (Search Indexing):**
   - Generated via Unicode full case-folding: lowercased, whitespace normalized (collapsed multiple whitespaces and trimmed), with standard diacritics preserved.
   - Provides deterministic case-insensitive search without destroying character identities.

4. **`skeletonKey` (Confusables & Homoglyph Detection):**
   - Implements Unicode Technical Report #39 (UTR #39) "Unicode Security Mechanisms" Confusables algorithm.
   - Maps visually indistinguishable characters from disparate scripts to a prototype skeleton (e.g., Cyrillic Small Letter A `а` $\rightarrow$ Latin `a`, Greek Small Letter Omicron `ο` $\rightarrow$ Latin `o`, Fullwidth Latin `Ａ` $\rightarrow$ Latin `A`).
   - Enables detection of **artist name collisions** where two different entities claim identical visual names.

## Consequences

### Positive
- Zero loss of identity: Cryptic and symbolic underground artists retain their precise visual names.
- Homoglyph spoofing and accidental collisions are cleanly surfaced in investigations rather than silently overwritten or merged.
- Fully compatible with PostgreSQL `text` column type in UTF-8 encoding.

### Negative / Trade-offs
- Requires generating four strings per entity on insert/update.
- Memory overhead for storing indices on `nfcName`, `caseFoldedKey`, and `skeletonKey`.
- Confusables skeleton generation requires a bundled deterministic character mapping table.
