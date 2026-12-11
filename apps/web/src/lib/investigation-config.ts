import { DEMO_ENGINES } from "@crypt/source-adapters";
import { z } from "zod";

export const investigationConfig = z.object({
  seedId: z.string().min(1).max(80),
  depth: z.number().int().min(0).max(5),
  maxTasks: z.number().int().min(1).max(200),
  maxRequests: z.number().int().min(1).max(200),
  timeoutSeconds: z.number().int().min(1).max(120),
  mode: z.enum(["fully_autonomous", "semi_autonomous"]),
  engines: z
    .array(z.enum(DEMO_ENGINES))
    .min(1)
    .max(DEMO_ENGINES.length)
    .transform((engines) => [...new Set(engines)]),
});

export type InvestigationConfig = z.infer<typeof investigationConfig>;
