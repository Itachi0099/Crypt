export const starterGenres = [
  "Indie",
  "Techno",
  "Hard Techno",
  "Dub Techno",
  "Industrial Hardstyle",
] as const;
const recognizedGenres = [
  ...starterGenres,
  "Ambient",
  "Acid Techno",
  "House",
  "Psytrance",
  "Schranz",
  "Indie Rock",
  "R&B",
];
const commonMisspellings = new Map([
  ["tehcno", "Techno"],
  ["hard tehcno", "Hard Techno"],
]);

export function knownGenre(query: string) {
  return recognizedGenres.find((genre) => genre.toLowerCase() === query.trim().toLowerCase());
}

export function suggestedGenre(query: string) {
  return commonMisspellings.get(query.trim().toLowerCase());
}
