import { getApiUrl } from './apiClient';

import { newsTools, type ReaderSource } from '@raku/core';
import { postAiEndpoint } from './conversationApi';
export type NewsSourceId = ReaderSource;
export const reader = newsTools('/ipadic-v1.json', async text => {
  const result = await postAiEndpoint<{translation: string}>('/api/news/translate', {text});
  return result.translation;
});

export interface RubySegment {
  text: string;
  furigana?: string;
  lemma?: string;
}

export interface NewsFeedItem {
  id: string;
  source: NewsSourceId;
  category: string;
  title: string;
  titleSegments?: RubySegment[];
  summary: string;
  url: string;
  publishedAt: string;
  imageUrl?: string;
  mediaName?: string;
  isFlashOnly?: boolean;
}

export interface NewsArticleParagraph {
  text: string;
  segments?: RubySegment[];
}

export interface NewsArticleDetail {
  id: string;
  source: NewsSourceId | 'custom';
  title: string;
  titleSegments?: RubySegment[];
  url?: string;
  publishedAt?: string;
  mediaName?: string;
  imageUrl?: string;
  paragraphs: NewsArticleParagraph[];
  truncated?: boolean;
  hasFurigana: boolean;
}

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

export interface NewsCategoryOption {
  id: string;
  label: string;
}

export const YAHOO_CATEGORIES: NewsCategoryOption[] = [
  { id: 'top-picks', label: 'Nổi bật' },
  { id: 'domestic', label: 'Trong nước' },
  { id: 'world', label: 'Quốc tế' },
  { id: 'business', label: 'Kinh tế' },
  { id: 'it', label: 'Công nghệ' },
  { id: 'science', label: 'Khoa học' },
  { id: 'sports', label: 'Thể thao' },
  { id: 'entertainment', label: 'Giải trí' }
];

export const NHK_CATEGORIES: NewsCategoryOption[] = [
  { id: 'cat0', label: 'Tin chính' },
  { id: 'cat1', label: 'Xã hội' },
  { id: 'cat3', label: 'Khoa học & Văn hóa' },
  { id: 'cat4', label: 'Chính trị' },
  { id: 'cat5', label: 'Kinh tế' },
  { id: 'cat6', label: 'Quốc tế' },
  { id: 'cat7', label: 'Thể thao' }
];

export interface TextToken {
  text: string;
  lookupable: boolean;
}

const FEED_CACHE_TTL_MS = 10 * 60 * 1000;
const ARTICLE_CACHE_TTL_MS = 30 * 60 * 1000;
const DICT_STORAGE_KEY = 'raku_news_dict_cache_v1';
const MAX_DICT_STORAGE_ITEMS = 160;

const feedCache = new Map<string, { ts: number; items: NewsFeedItem[] }>();
const articleCache = new Map<string, { ts: number; article: NewsArticleDetail }>();
const dictMemoryCache = new Map<string, DictEntry[]>();

function loadPersistedDictCache(): Record<string, DictEntry[]> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(DICT_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, DictEntry[]>) : {};
  } catch {
    return {};
  }
}

function savePersistedDictCache(query: string, entries: DictEntry[]): void {
  if (typeof window === 'undefined' || entries.length === 0) return;
  try {
    const current = loadPersistedDictCache();
    current[query] = entries;
    const keys = Object.keys(current);
    if (keys.length > MAX_DICT_STORAGE_ITEMS) {
      const overflow = keys.length - MAX_DICT_STORAGE_ITEMS;
      for (let i = 0; i < overflow; i++) {
        delete current[keys[i]!];
      }
    }
    window.localStorage.setItem(DICT_STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Ignore storage quota errors
  }
}

export async function fetchNewsFeed(
  source: NewsSourceId,
  category: string,
  options: { forceRefresh?: boolean } = {}
): Promise<NewsFeedItem[]> {
  const key = `${source}:${category}`;
  if (!options.forceRefresh) {
    const cached = feedCache.get(key);
    if (cached && Date.now() - cached.ts < FEED_CACHE_TTL_MS) {
      return cached.items;
    }
  }

  const params = new URLSearchParams({ source, category });
  const res = await fetch(getApiUrl(`/api/news/feed?${params.toString()}`));
  const data = (await res.json().catch(() => ({}))) as {
    items?: NewsFeedItem[];
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || `Không thể tải danh sách tin (HTTP ${res.status})`);
  }

  const items = Array.isArray(data.items) ? data.items : [];
  feedCache.set(key, { ts: Date.now(), items });
  return items;
}

export async function fetchNewsArticle(
  source: 'yahoo' | 'matcha',
  url: string
): Promise<NewsArticleDetail> {
  const key = `${source}:${url}`;
  const cached = articleCache.get(key);
  if (cached && Date.now() - cached.ts < ARTICLE_CACHE_TTL_MS) {
    return cached.article;
  }

  const params = new URLSearchParams({ source, url });
  const res = await fetch(getApiUrl(`/api/news/article?${params.toString()}`));
  const data = (await res.json().catch(() => ({}))) as {
    article?: NewsArticleDetail;
    error?: string;
  };
  if (!res.ok || !data.article) {
    throw new Error(data.error || `Không thể tải nội dung bài báo (HTTP ${res.status})`);
  }

  articleCache.set(key, { ts: Date.now(), article: data.article });
  return data.article;
}

export async function lookupDictionary(query: string, signal?: AbortSignal): Promise<DictEntry[]> {
  const clean = query.trim();
  if (!clean) return [];

  const memHit = dictMemoryCache.get(clean);
  if (memHit) return memHit;

  const persisted = loadPersistedDictCache();
  if (persisted[clean]) {
    dictMemoryCache.set(clean, persisted[clean]!);
    return persisted[clean]!;
  }

  const params = new URLSearchParams({ q: clean });
  const res = await fetch(getApiUrl(`/api/dict/lookup?${params.toString()}`), { signal });
  const data = (await res.json().catch(() => ({}))) as {
    entries?: DictEntry[];
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || `Tra từ thất bại (HTTP ${res.status})`);
  }

  const entries = Array.isArray(data.entries) ? data.entries : [];
  if (entries.length) dictMemoryCache.set(clean, entries);
  if (entries.length > 0) {
    savePersistedDictCache(clean, entries);
  }
  return entries;
}

const HAS_JP_CONTENT_REGEX = /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF\u3400-\u4DBF]/;
const ONLY_PUNCT_OR_SPACE_REGEX = /^[\s\u3000、。,.!?！？「」『』（）()【】［］\[\]・…―\-–—:：;；/／0-9０-９%％℃]+$/;

let cachedJaSegmenter: Intl.Segmenter | null | undefined;

function getJaSegmenter(): Intl.Segmenter | null {
  if (cachedJaSegmenter !== undefined) return cachedJaSegmenter;
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    try {
      cachedJaSegmenter = new Intl.Segmenter('ja', { granularity: 'word' });
      return cachedJaSegmenter;
    } catch {
      cachedJaSegmenter = null;
      return null;
    }
  }
  cachedJaSegmenter = null;
  return null;
}

export function segmentJapaneseText(text: string): TextToken[] {
  if (!text) return [];
  const segmenter = getJaSegmenter();

  if (segmenter) {
    const tokens: TextToken[] = [];
    for (const seg of segmenter.segment(text)) {
      const piece = seg.segment;
      const lookupable =
        Boolean(seg.isWordLike) &&
        HAS_JP_CONTENT_REGEX.test(piece) &&
        !ONLY_PUNCT_OR_SPACE_REGEX.test(piece);
      tokens.push({ text: piece, lookupable });
    }
    return tokens;
  }

  // Fallback regex segmentation by Japanese script runs
  const chunks = text.match(/[\u4E00-\u9FAF\u3400-\u4DBF]+|[\u30A0-\u30FFー]+|[\u3040-\u309F]+|[^\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF\u3400-\u4DBF]+/g);
  if (!chunks) return [{ text, lookupable: false }];
  return chunks.map((piece) => ({
    text: piece,
    lookupable: HAS_JP_CONTENT_REGEX.test(piece) && !ONLY_PUNCT_OR_SPACE_REGEX.test(piece)
  }));
}

export function extractKanjiFromText(text: string): string[] {
  const matches = text.match(/[\u4E00-\u9FAF\u3400-\u4DBF]/g) || [];
  return [...new Set(matches)];
}

export function extractContainingSentence(paragraph: string, targetWord: string): string {
  const cleanPara = paragraph.trim();
  if (!cleanPara) return '';
  const sentences = cleanPara
    .split(/(?<=[。！？!?])/)
    .map((s) => s.trim())
    .filter(Boolean);
  const found = sentences.find((s) => s.includes(targetWord));
  return (found || sentences[0] || cleanPara).slice(0, 180);
}

export function formatNewsTime(rawDate?: string): string {
  if (!rawDate) return '';
  const date = new Date(rawDate);
  if (Number.isNaN(date.getTime())) return rawDate;

  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin >= 0 && diffMin < 60) {
    return diffMin <= 1 ? 'Vừa đăng' : `${diffMin} phút trước`;
  }
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours >= 0 && diffHours < 24) {
    return `${diffHours} giờ trước`;
  }
  return date.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}
