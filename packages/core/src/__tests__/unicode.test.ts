import { describe, expect, it } from "vitest";
import { toCaseFoldedKey, toNfc, toSkeletonKey } from "../unicode.js";

describe("Unicode artist identities", () => {
  it.each(["⣾⣽⣻⢿", "†‡†", "V̴O̴I̴D̴", "خطّ الليل", "🔮✨"])("preserves %s for display", (name) => {
    expect(toNfc(name)).toBe(name.normalize("NFC"));
    expect(toCaseFoldedKey(name)).not.toBe("");
  });

  it("applies full Unicode folding and canonical equivalence", () => {
    expect(toCaseFoldedKey("ＮＥＯ ＴＯＫＹＯ")).toBe("neo tokyo");
    expect(toCaseFoldedKey("Straße")).toBe("strasse");
    expect(toCaseFoldedKey("CAFE\u0301")).toBe(toCaseFoldedKey("café"));
    expect(toSkeletonKey("⣾⣽⣻⢿")).toBe("sym:⣾⣽⣻⢿");
  });

  it("detects lookalikes without conflating their search keys", () => {
    expect(toCaseFoldedKey("Silt Tone")).not.toBe(toCaseFoldedKey("Ѕilt Tone"));
    expect(toSkeletonKey("Silt Tone")).toBe(toSkeletonKey("Ѕilt Tone"));
  });
});
