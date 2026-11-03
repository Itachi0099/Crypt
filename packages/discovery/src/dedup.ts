import { canonicalSha256 } from "@crypt/core";
import { TaskDedupInput } from "./types.js";

/**
 * Computes a deterministic deduplication key for an investigation task.
 * Uses RFC 8785 canonical JSON sorting and NFC-normalized string properties.
 */
export function generateTaskDedupKey(input: TaskDedupInput): string {
  const canonicalPayload = {
    depth: input.depth,
    engineName: input.engineName.trim().normalize("NFC"),
    parameters: input.parameters ?? {},
    targetEntityId: input.targetEntityId.trim().normalize("NFC"),
    targetEntityType: input.targetEntityType.trim().normalize("NFC"),
  };

  return canonicalSha256(canonicalPayload);
}
