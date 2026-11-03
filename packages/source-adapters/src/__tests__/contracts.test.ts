import { describe, expect, it } from "vitest";
import { SourceResultSchema } from "../contracts.js";

describe("SourceAdapter Contract Schemas", () => {
  it("validates valid SourceResult payload", () => {
    const valid = {
      source: "Mock Bandcamp Adapter",
      sourceUrl: "https://underground.bandcamp.com/artist/test",
      entityType: "Artist",
      outcome: "success",
      data: { name: "Test Artist" },
      observedAt: new Date().toISOString(),
      retrievedAt: new Date().toISOString(),
      confidence: 95,
      evidenceType: "direct",
    };

    const parsed = SourceResultSchema.parse(valid);
    expect(parsed.outcome).toBe("success");
    expect(parsed.confidence).toBe(95);
    expect(parsed.evidenceType).toBe("direct");
  });

  it("validates error outcomes with optional errorMessage", () => {
    const errorResult = {
      source: "Mock Discogs Adapter",
      sourceUrl: "https://api.discogs.com/artists/123",
      entityType: "Artist",
      outcome: "rate_limited",
      data: null,
      observedAt: new Date().toISOString(),
      retrievedAt: new Date().toISOString(),
      confidence: 0,
      evidenceType: "indexed",
      errorMessage: "HTTP 429 Too Many Requests",
    };

    const parsed = SourceResultSchema.parse(errorResult);
    expect(parsed.outcome).toBe("rate_limited");
    expect(parsed.errorMessage).toBe("HTTP 429 Too Many Requests");
  });
});
