import { err, ok, type Result } from "@final-third/errors";
import { type QiyamPassage, qiyamPassageSchema } from "@final-third/rpc-types";
import { z } from "zod";
import {
  CURATED_QURAN_PASSAGE_SPECS,
  type CuratedQuranPassageSpec,
} from "../fallback/curated-qiyam.js";

const QURAN_API_BASE_URL = "https://api.quran.com/api/v4";
const QURAN_AUDIO_CDN_BASE = "https://verses.quran.com/";
export const UPSTREAM_FETCH_TIMEOUT_MS = 3000;

const quranVerseSchema = z.object({
  verse_key: z.string().min(1),
  text_uthmani: z.string().min(1),
  translations: z
    .array(
      z.object({
        text: z.string().min(1),
      }),
    )
    .min(1),
  audio: z
    .object({
      url: z.string().min(1).nullable().optional(),
    })
    .nullable()
    .optional(),
});

const quranApiResponseSchema = z.object({
  verses: z.array(quranVerseSchema).min(1),
});

const quranPassageListSchema = z
  .array(qiyamPassageSchema)
  .length(CURATED_QURAN_PASSAGE_SPECS.length);

function stripHtmlAndNormalize(text: string): string {
  return text
    .replace(/<sup[^>]*>[\s\S]*?<\/sup>/gi, "")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeAudioUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) {
    return null;
  }
  const trimmed = rawUrl.trim();
  if (trimmed.length === 0) {
    return null;
  }

  let candidate: string;
  if (trimmed.startsWith("https://")) {
    candidate = trimmed;
  } else if (trimmed.startsWith("//")) {
    candidate = `https:${trimmed}`;
  } else {
    candidate = `${QURAN_AUDIO_CDN_BASE}${trimmed.replace(/^\/+/, "")}`;
  }

  const parsed = z.string().url().safeParse(candidate);
  return parsed.success ? parsed.data : null;
}

function buildQuranPassageUrl(spec: CuratedQuranPassageSpec): string {
  const params = new URLSearchParams({
    language: "en",
    words: "false",
    translations: "131",
    fields: "text_uthmani",
    audio: "7",
    from: String(spec.fromAyah),
    to: String(spec.toAyah),
    per_page: "20",
  });
  return `${QURAN_API_BASE_URL}/verses/by_chapter/${spec.surah}?${params.toString()}`;
}

function parseAyahNumber(verseKey: string, expectedSurah: number): number | null {
  const parts = verseKey.split(":");
  if (parts.length !== 2) {
    return null;
  }
  const surahNum = Number(parts[0]);
  const ayahNum = Number(parts[1]);
  if (!Number.isInteger(surahNum) || !Number.isInteger(ayahNum) || surahNum !== expectedSurah) {
    return null;
  }
  return ayahNum;
}

async function fetchSingleCuratedPassage(
  spec: CuratedQuranPassageSpec,
  fetchFn: typeof fetch,
): Promise<Result<QiyamPassage, string>> {
  const url = buildQuranPassageUrl(spec);

  let response: Response;
  try {
    response = await fetchFn(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(UPSTREAM_FETCH_TIMEOUT_MS),
    });
  } catch (error) {
    return err(error instanceof Error ? error.message : String(error));
  }

  if (!response.ok) {
    return err(`Quran Foundation HTTP ${response.status} for ${spec.id}`);
  }

  let json: unknown;
  try {
    json = await response.json();
  } catch {
    return err(`Quran Foundation returned invalid JSON for ${spec.id}`);
  }

  const parsed = quranApiResponseSchema.safeParse(json);
  if (!parsed.success) {
    return err(`Quran Foundation schema mismatch for ${spec.id}`);
  }

  const matchingVerses = parsed.data.verses
    .map((verse) => ({
      verse,
      ayah: parseAyahNumber(verse.verse_key, spec.surah),
    }))
    .filter(
      (entry): entry is { verse: z.infer<typeof quranVerseSchema>; ayah: number } =>
        entry.ayah !== null && entry.ayah >= spec.fromAyah && entry.ayah <= spec.toAyah,
    )
    .sort((a, b) => a.ayah - b.ayah);

  const selectedVerses =
    matchingVerses.length > 0 ? matchingVerses.map((entry) => entry.verse) : parsed.data.verses;

  const arabicText = selectedVerses
    .map((v) => v.text_uthmani.trim())
    .filter((v) => v.length > 0)
    .join(" ۝ ");

  const translation = selectedVerses
    .map((v) => stripHtmlAndNormalize(v.translations[0]?.text ?? ""))
    .filter((v) => v.length > 0)
    .join(" ");

  if (arabicText.length === 0 || translation.length === 0) {
    return err(`Quran Foundation returned empty text for ${spec.id}`);
  }

  const audioUrl =
    spec.fromAyah === spec.toAyah ? normalizeAudioUrl(selectedVerses[0]?.audio?.url) : null;

  const candidate: QiyamPassage = {
    id: spec.id,
    kind: "quran",
    sourceLabel: spec.sourceLabel,
    arabicText,
    translation,
    audioUrl,
    attribution: spec.attribution,
  };

  const validated = qiyamPassageSchema.safeParse(candidate);
  if (!validated.success) {
    return err(`Normalized passage failed schema validation for ${spec.id}`);
  }

  return ok(validated.data);
}

export async function fetchCuratedQuranPassages(
  fetchFn: typeof fetch,
): Promise<Result<readonly QiyamPassage[], string>> {
  const results = await Promise.all(
    CURATED_QURAN_PASSAGE_SPECS.map((spec) => fetchSingleCuratedPassage(spec, fetchFn)),
  );

  const passages: QiyamPassage[] = [];
  for (const result of results) {
    if (!result.ok) {
      return err(result.error);
    }
    passages.push(result.value);
  }

  const validatedList = quranPassageListSchema.safeParse(passages);
  if (!validatedList.success) {
    return err("Curated Quran passage list count or schema mismatch");
  }

  return ok(validatedList.data);
}
