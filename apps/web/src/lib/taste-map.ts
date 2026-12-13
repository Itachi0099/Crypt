export const MAX_TASTE_SEED_LENGTH = 120;
export const MAX_TASTE_SEEDS = 3;

export function normalizeTasteSeed(value: string) {
  let result = "";
  for (const character of value.trim()) {
    if (result.length + character.length > MAX_TASTE_SEED_LENGTH) break;
    result += character;
  }
  return result;
}

export function tasteSeeds(values: string[]) {
  const seen = new Set<string>();
  const seeds: string[] = [];
  for (const value of values.slice(0, MAX_TASTE_SEEDS)) {
    const name = normalizeTasteSeed(value);
    const key = name.normalize("NFC").toLowerCase();
    if (!name || seen.has(key)) continue;
    seen.add(key);
    seeds.push(name);
  }
  return seeds;
}

export function tasteSeedHref(name: string) {
  return `/discover?${new URLSearchParams({ artist: normalizeTasteSeed(name) })}`;
}
