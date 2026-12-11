import caseFolding from "./unicode-data/case-folding.json";
import confusables from "./unicode-data/confusables.json";

function mapCodePoints(input: string, table: Readonly<Record<string, string>>): string {
  return Array.from(
    input,
    (character) => table[String(character.codePointAt(0))] ?? character
  ).join("");
}

export function toNfc(raw: string): string {
  return raw.normalize("NFC");
}

export function toCaseFoldedKey(raw: string): string {
  return mapCodePoints(raw.normalize("NFKC"), caseFolding).normalize("NFKC");
}

export function toSkeletonKey(raw: string): string {
  const folded = toCaseFoldedKey(raw);
  if (!/[\p{L}\p{N}]/u.test(folded)) {
    return `sym:${toNfc(raw)}`;
  }
  const decomposed = folded.normalize("NFD").replace(/\p{Default_Ignorable_Code_Point}/gu, "");
  return mapCodePoints(decomposed, confusables).normalize("NFD");
}
