import { describe, expect, it } from "vitest";
import { normalizeTasteSeed, tasteSeedHref } from "../lib/taste-map";
import { tasteSeeds } from "../lib/taste-map-seeds";

describe("Taste Map seeds", () => {
  it("deduplicates without changing the original display credit", () => {
    const glyphCredit = "⣎⡇ꉺლ༽இ•̛)ྀ◞ ༎ຶ ༽ৣৢ؞ৢ؞ؖ ꉺლ";
    expect(tasteSeeds([` ${glyphCredit} `, " Sara Landry ", "sara landry"])).toEqual([
      glyphCredit,
      "Sara Landry",
    ]);
    expect(tasteSeeds(["E\u0301", "É", "E"])).toEqual(["E\u0301", "E"]);
  });

  it("folds fullwidth and Unicode case variants but preserves the first display credit", () => {
    expect(tasteSeeds(["Ｓａｒａ", "Sara", "Straße", "STRASSE"])).toEqual(["Ｓａｒａ", "Straße"]);
  });

  it("caps unique nonblank seeds after filtering", () => {
    expect(tasteSeeds(["", "Damru", " ", "damru", "Lifafa", "Zofa", "Fourth"])).toEqual([
      "Damru",
      "Lifafa",
      "Zofa",
    ]);
  });

  it("keeps artist punctuation as text instead of adding URL parameters", () => {
    const name = "Artist & Alias #2 + guest";
    const url = new URL(tasteSeedHref(name), "https://example.invalid");
    expect(url.pathname).toBe("/discover");
    expect([...url.searchParams]).toEqual([["artist", name]]);
  });

  it("limits the seed length without splitting Unicode surrogate pairs", () => {
    expect(normalizeTasteSeed("a".repeat(118) + "🎧" + "x")).toBe("a".repeat(118) + "🎧");
    expect(normalizeTasteSeed("a".repeat(119) + "🎧")).toBe("a".repeat(119));
  });

  it("does not split a joined emoji or drop a combining mark at the limit", () => {
    expect(normalizeTasteSeed("a".repeat(118) + "👩‍👧")).toBe("a".repeat(118));
    expect(normalizeTasteSeed("a".repeat(119) + "e\u0301")).toBe("a".repeat(119));
  });
});
