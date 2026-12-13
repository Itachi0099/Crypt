export const MAX_TASTE_SEED_LENGTH = 120;
export const MAX_TASTE_SEEDS = 3;

const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });

export function normalizeTasteSeed(value: string) {
  let result = "";
  for (const { segment } of graphemes.segment(value.trim())) {
    if (result.length + segment.length > MAX_TASTE_SEED_LENGTH) break;
    result += segment;
  }
  return result;
}

export function tasteSeedHref(name: string) {
  return `/discover?${new URLSearchParams({ artist: normalizeTasteSeed(name) })}`;
}
