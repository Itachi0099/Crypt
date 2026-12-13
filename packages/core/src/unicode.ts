import { mapCodePoints, toCaseFoldedKey } from "./case-folding.js";
import confusables from "./unicode-data/confusables.json";

export { toCaseFoldedKey } from "./case-folding.js";

export function toNfc(raw: string): string {
  return raw.normalize("NFC");
}

export function toSkeletonKey(raw: string): string {
  const folded = toCaseFoldedKey(raw);
  if (!/[\p{L}\p{N}]/u.test(folded)) {
    return `sym:${toNfc(raw)}`;
  }
  const decomposed = folded.normalize("NFD").replace(/\p{Default_Ignorable_Code_Point}/gu, "");
  return mapCodePoints(decomposed, confusables).normalize("NFD");
}
