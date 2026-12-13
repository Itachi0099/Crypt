import caseFolding from "./unicode-data/case-folding.json";

export function mapCodePoints(input: string, table: Readonly<Record<string, string>>): string {
  return Array.from(
    input,
    (character) => table[String(character.codePointAt(0))] ?? character
  ).join("");
}

export function toCaseFoldedKey(raw: string): string {
  return mapCodePoints(raw.normalize("NFKC"), caseFolding).normalize("NFKC");
}
