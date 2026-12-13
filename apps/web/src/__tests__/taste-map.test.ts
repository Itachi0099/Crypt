import { describe, expect, it } from "vitest";
import { normalizeTasteSeed, tasteSeedHref, tasteSeeds } from "../lib/taste-map";

describe("Taste Map seeds", () => {
  it("deduplicates without changing the original display credit", () => {
    const glyphCredit = "⣎⡇ꉺლ༽இ•̛)ྀ◞ ༎ຶ ༽ৣৢ؞ৢ؞ؖ ꉺლ";
    expect(tasteSeeds([` ${glyphCredit} `, " Sara Landry ", "sara landry"])).toEqual([
      glyphCredit,
      "Sara Landry",
    ]);
    expect(tasteSeeds(["E\u0301", "É", "E"])).toEqual(["E\u0301", "E"]);
  });

  it("ignores empty values and limits the starter to three slots", () => {
    expect(tasteSeeds([" ", "Damru", "Lifafa", "Fourth"])).toEqual(["Damru", "Lifafa"]);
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
});
