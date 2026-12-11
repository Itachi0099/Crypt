import { AdapterOutcomeEnum } from "@crypt/domain";
import { describe, expect, it } from "vitest";
import { SourceResultSchema } from "../contracts.js";
import { createDemoAdapter } from "../demo-adapters.js";
import { DEMO_ENGINES } from "../demo-catalog.js";

describe.each(DEMO_ENGINES)("demo %s adapter", (engine) => {
  it.each(AdapterOutcomeEnum.options)("returns a valid %s result", async (outcome) => {
    const result = await createDemoAdapter(engine).execute(
      {
        id: "task",
        engineName: engine,
        targetEntityId: "braille",
        targetEntityType: "Artist",
        depth: 0,
        input: { outcome },
      },
      { investigationId: "demo", depth: 0, timeoutMs: 1000 }
    );
    expect(SourceResultSchema.parse(result).outcome).toBe(outcome);
    if (outcome !== "success" && outcome !== "partial") expect(result.data).toEqual([]);
  });
});
