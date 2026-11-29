import { SEED_WORDS } from '@raku/core';

export interface DictExample {
  jp: string;
  vi: string;
  reading?: string;
}

export interface DictSense {
  pos?: string;
  meaning: string;
  examples: DictExample[];
}

export interface DictEntry {
  word: string;
  reading: string;
  hanViet?: string;
  jlptLevels: string[];
  shortMeaning: string;
  senses: DictSense[];
  accent?: string;
  lang: 'vi' | 'en';
  source: 'raku' | 'mazii' | 'jisho';
}

export interface DictLookupResult {
  query: string;
  entries: DictEntry[];
}

export interface DictHandlerOk {
  ok: true;
  data: DictLookupResult;
  cacheSeconds: number;
}

export interface DictHandlerErr {
  ok: false;
  status: number;
  error: string;
}

const MAZII_POS_MAP: Record<string, string> = {
  n: 'Danh từ',
  v: 'Động từ',
  v1: 'Động từ nhóm 2',
  v5: 'Động từ nhóm 1',
  vs: 'Danh từ + する',
  adj: 'Tính từ',
  'adj-i': 'Tính từ đuôi い',
  'adj-na': 'Tính từ đuôi な',
  adv: 'Phó từ',
  conj: 'Liên từ',
  prt: 'Trợ từ',
  exp: 'Cụm từ / Quán dụng ngữ',
  pref: 'Tiền tố',
  suf: 'Hậu tố'
};

function formatPos(rawKind?: string): string | undefined {
  if (!rawKind) return undefined;
  const first = rawKind.split(',')[0]?.trim().toLowerCase() || '';
  if (!first) return undefined;
  return MAZII_POS_MAP[first] || rawKind;
}

function lookupInSeedWords(query: string): DictEntry[] {
  const normalized = query.trim();
  const matches = SEED_WORDS.filter(
    (w) => w.surface === normalized || w.readings.includes(normalized)
  ).slice(0, 3);

  return matches.map((w) => ({
    word: w.surface,
    reading: w.readings[0] || '',
    hanViet: w.hanVietBreakdown.length > 0 ? w.hanVietBreakdown.join(' ') : undefined,
    jlptLevels: w.jlpt ? [w.jlpt] : [],
    shortMeaning: w.meaningVi,
    senses: [
      {
        pos: w.pos,
        meaning: w.meaningVi,
        examples:
          w.exampleJp && w.exampleVi ? [{ jp: w.exampleJp, vi: w.exampleVi }] : []
      }
    ],
    lang: 'vi' as const,
    source: 'raku' as const
  }));
}

interface MaziiRawExample {
  content?: string;
  mean?: string;
  transcription?: string;
}

interface MaziiRawMean {
  mean?: string;
  kind?: string;
  examples?: MaziiRawExample[] | null;
}

interface MaziiRawEntry {
  word?: string;
  phonetic?: string;
  han?: string;
  short_mean?: string;
  level?: string[];
  means?: MaziiRawMean[];
  pronunciation?: Array<{ kana?: string; accent?: string }>;
}

async function queryMazii(query: string, fetchFn: typeof fetch): Promise<DictEntry[]> {
  try {
    const res = await fetchFn('https://mazii.net/api/search', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'User-Agent': 'RakuNihongo/1.0'
      },
      body: JSON.stringify({
        dict: 'javi',
        type: 'word',
        query,
        page: 1,
        limit: 5
      })
    });
    if (!res.ok) return [];

    const payload = (await res.json()) as { found?: boolean; data?: MaziiRawEntry[] };
    if (!payload.found || !Array.isArray(payload.data)) return [];

    const entries: DictEntry[] = [];
    for (const item of payload.data.slice(0, 4)) {
      const word = (item.word || '').trim();
      if (!word) continue;
      const reading = (item.phonetic || item.pronunciation?.[0]?.kana || '').trim();
      const accent = item.pronunciation?.[0]?.accent;
      const hanViet = item.han && item.han.trim() ? item.han.trim() : undefined;
      const jlptLevels = Array.isArray(item.level)
        ? item.level.filter((l): l is string => typeof l === 'string' && /^N[1-5]$/.test(l))
        : [];

      const senses: DictSense[] = Array.isArray(item.means)
        ? item.means
            .filter((m) => typeof m.mean === 'string' && m.mean.trim().length > 0)
            .slice(0, 4)
            .map((m) => ({
              pos: formatPos(m.kind),
              meaning: (m.mean || '').trim(),
              examples: Array.isArray(m.examples)
                ? m.examples
                    .filter((ex) => ex.content && ex.mean)
                    .slice(0, 2)
                    .map((ex) => ({
                      jp: String(ex.content).trim(),
                      vi: String(ex.mean).trim(),
                      reading: ex.transcription ? String(ex.transcription).trim() : undefined
                    }))
                : []
            }))
        : [];

      const shortMeaning = (item.short_mean || senses[0]?.meaning || '').trim();
      if (!shortMeaning) continue;

      entries.push({
        word,
        reading,
        hanViet,
        jlptLevels,
        shortMeaning,
        senses: senses.length > 0 ? senses : [{ meaning: shortMeaning, examples: [] }],
        accent,
        lang: 'vi',
        source: 'mazii'
      });
    }

    return entries;
  } catch {
    return [];
  }
}

interface JishoRawEntry {
  slug?: string;
  jlpt?: string[];
  japanese?: Array<{ word?: string; reading?: string }>;
  senses?: Array<{
    english_definitions?: string[];
    parts_of_speech?: string[];
  }>;
}

async function queryJisho(query: string, fetchFn: typeof fetch): Promise<DictEntry[]> {
  try {
    const res = await fetchFn(
      `https://jisho.org/api/v1/search/words?keyword=${encodeURIComponent(query)}`,
      { headers: { 'User-Agent': 'RakuNihongo/1.0' } }
    );
    if (!res.ok) return [];

    const payload = (await res.json()) as { data?: JishoRawEntry[] };
    if (!Array.isArray(payload.data)) return [];

    const entries: DictEntry[] = [];
    for (const item of payload.data.slice(0, 3)) {
      const jp = item.japanese?.[0];
      const word = (jp?.word || jp?.reading || item.slug || '').trim();
      const reading = (jp?.reading || '').trim();
      if (!word) continue;

      const jlptLevels = Array.isArray(item.jlpt)
        ? item.jlpt
            .map((tag) => tag.replace(/^jlpt-/i, '').toUpperCase())
            .filter((tag) => /^N[1-5]$/.test(tag))
        : [];

      const senses: DictSense[] = Array.isArray(item.senses)
        ? item.senses
            .filter((s) => Array.isArray(s.english_definitions) && s.english_definitions.length > 0)
            .slice(0, 3)
            .map((s) => ({
              pos: s.parts_of_speech?.[0],
              meaning: (s.english_definitions || []).join('; '),
              examples: []
            }))
        : [];

      const shortMeaning = senses[0]?.meaning || '';
      if (!shortMeaning) continue;

      entries.push({
        word,
        reading,
        jlptLevels,
        shortMeaning,
        senses,
        lang: 'en',
        source: 'jisho'
      });
    }
    return entries;
  } catch {
    return [];
  }
}

function dedupeEntries(entries: DictEntry[]): DictEntry[] {
  const seen = new Set<string>();
  const out: DictEntry[] = [];
  for (const entry of entries) {
    const key = `${entry.word}|${entry.reading}|${entry.source}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(entry);
  }
  return out;
}

export async function handleDictLookup(
  url: URL,
  fetchFn: typeof fetch = fetch
): Promise<DictHandlerOk | DictHandlerErr> {
  const rawQuery = (url.searchParams.get('q') || '').trim();
  if (!rawQuery) {
    return { ok: false, status: 400, error: 'Thiếu từ khóa cần tra (tham số q).' };
  }
  if (rawQuery.length > 60) {
    return { ok: false, status: 400, error: 'Từ khóa tra cứu quá dài (tối đa 60 ký tự).' };
  }

  // 1. Check built-in seed dictionary first (instant, Vietnamese)
  const localMatches = lookupInSeedWords(rawQuery);

  // 2. Query Mazii (Vietnamese dictionary, free, 0 AI tokens)
  const maziiMatches = await queryMazii(rawQuery, fetchFn);

  let combined = [...localMatches, ...maziiMatches];

  // 3. Fallback to Jisho if Mazii had no exact/any result (Jisho also handles conjugated verbs well)
  if (maziiMatches.length === 0) {
    const jishoMatches = await queryJisho(rawQuery, fetchFn);
    // If Jisho deinflected the word (e.g., 食べました -> 食べる), try looking up that base word in Mazii for Vietnamese meaning!
    const deinflectedBase = jishoMatches[0]?.word;
    if (deinflectedBase && deinflectedBase !== rawQuery) {
      const maziiBaseMatches = await queryMazii(deinflectedBase, fetchFn);
      if (maziiBaseMatches.length > 0) {
        combined = [...combined, ...maziiBaseMatches];
      } else {
        combined = [...combined, ...jishoMatches];
      }
    } else {
      combined = [...combined, ...jishoMatches];
    }
  }

  return {
    ok: true,
    data: {
      query: rawQuery,
      entries: dedupeEntries(combined).slice(0, 6)
    },
    cacheSeconds: 86400
  };
}
