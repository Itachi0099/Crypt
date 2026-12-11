import { describe, expect, it } from "vitest";
import { canonicalJson } from "../canonical-json.js";

describe("canonical task JSON", () => {
  it("sorts integer-like keys lexically and retains keys named __proto__", () => {
    expect(canonicalJson(JSON.parse('{"2":"two","10":"ten","__proto__":"value"}'))).toBe(
      '{"10":"ten","2":"two","__proto__":"value"}'
    );
  });

  it("normalizes nested strings and preserves null array entries", () => {
    expect(canonicalJson({ b: [undefined, "cafe\u0301"], a: { absent: undefined } })).toBe(
      '{"a":{},"b":[null,"café"]}'
    );
  });
});
