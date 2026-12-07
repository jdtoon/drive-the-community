const INVISIBLE_FORMAT_CHARS_PATTERN = /[\u200B-\u200D\uFEFF\u2060\u00AD]/g;
const COLLAPSE_WHITESPACE_PATTERN = /\s+/g;

/**
 * Normalizes dua text deterministically via Unicode NFKC, removes zero-width
 * and invisible formatting characters (while preserving Arabic letters and
 * tashkeel \u064B-\u065F, \u0670), collapses consecutive whitespace, and trims.
 */
export function normalizeDuaText(raw: string): string {
  return raw
    .normalize("NFKC")
    .replace(INVISIBLE_FORMAT_CHARS_PATTERN, "")
    .replace(COLLAPSE_WHITESPACE_PATTERN, " ")
    .trim();
}
