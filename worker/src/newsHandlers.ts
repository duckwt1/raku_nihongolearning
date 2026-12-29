import { readerSources, type ReaderSource } from '@raku/core';
export type NewsSourceId = ReaderSource;
const asahiHeadlines = 'https://news.google.com/rss/search?q=site%3Awww.asahi.com&hl=ja&gl=JP&ceid=JP%3Aja';
const extraFeeds = {
  asahi: 'https://www.asahi.com/rss/asahi/newsheadlines.rdf',
  mainichi: 'https://mainichi.jp/rss/etc/mainichi-flash.rss',
  itmedia: 'https://rss.itmedia.co.jp/rss/2.0/news_bursts.xml',
  impress: 'https://www.watch.impress.co.jp/data/rss/1.0/ipw/feed.rdf'
};

export interface RubySegment {
  text: string;
  furigana?: string;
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
  /** True when the summary itself is the complete short card (e.g. NHK RSS Flash) */
  isFlashOnly?: boolean;
}

export interface NewsArticleParagraph {
  text: string;
  segments?: RubySegment[];
}

export interface NewsArticleDetail {
  id: string;
  source: NewsSourceId;
  title: string;
  titleSegments?: RubySegment[];
  url: string;
  publishedAt?: string;
  mediaName?: string;
  imageUrl?: string;
  paragraphs: NewsArticleParagraph[];
  truncated?: boolean;
  hasFurigana: boolean;
}

export interface NewsHandlerResult<T> {
  ok: true;
  data: T;
  cacheSeconds: number;
}

export interface NewsHandlerError {
  ok: false;
  status: number;
  error: string;
}

const FETCH_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'ja,vi;q=0.8,en;q=0.6'
};

const YAHOO_CATEGORY_FEEDS: Record<string, string> = {
  'top-picks': 'https://news.yahoo.co.jp/rss/topics/top-picks.xml',
  domestic: 'https://news.yahoo.co.jp/rss/topics/domestic.xml',
  world: 'https://news.yahoo.co.jp/rss/topics/world.xml',
  business: 'https://news.yahoo.co.jp/rss/topics/business.xml',
  it: 'https://news.yahoo.co.jp/rss/topics/it.xml',
  science: 'https://news.yahoo.co.jp/rss/topics/science.xml',
  entertainment: 'https://news.yahoo.co.jp/rss/topics/entertainment.xml',
  sports: 'https://news.yahoo.co.jp/rss/topics/sports.xml'
};

const NHK_CATEGORY_FEEDS: Record<string, string> = {
  cat0: 'https://news.web.nhk/n-data/conf/na/rss/cat0.xml',
  cat1: 'https://news.web.nhk/n-data/conf/na/rss/cat1.xml',
  cat3: 'https://news.web.nhk/n-data/conf/na/rss/cat3.xml',
  cat4: 'https://news.web.nhk/n-data/conf/na/rss/cat4.xml',
  cat5: 'https://news.web.nhk/n-data/conf/na/rss/cat5.xml',
  cat6: 'https://news.web.nhk/n-data/conf/na/rss/cat6.xml',
  cat7: 'https://news.web.nhk/n-data/conf/na/rss/cat7.xml'
};

const MATCHA_EASY_FEED = 'https://matcha-jp.com/easy/feed';

const MAX_SHORT_PARAGRAPHS = 7;
const MAX_MATCHA_PARAGRAPHS = 6;
const MAX_ARTICLE_CHARS = 1800;

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#(\d+);/g, (_, dec: string) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&amp;/g, '&');
}

export function stripHtmlTags(html: string): string {
  return decodeHtmlEntities(html.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ''))
    .replace(/[ \t\u3000]+/g, ' ')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

/**
 * Parses HTML containing <ruby>...</ruby> into clean RubySegment[] and plain text.
 * Supports both <ruby>漢字<rt>かんじ</rt></ruby> and <ruby><rb>漢字</rb><rp>(</rp><rt>かんじ</rt><rp>)</rp></ruby>.
 */
export function parseRubyHtml(html: string): { text: string; segments: RubySegment[] } {
  const decoded = decodeHtmlEntities(html)
    .replace(/<rp>[\s\S]*?<\/rp>/gi, '')
    .replace(/<br\s*\/?>/gi, ' ');

  const segments: RubySegment[] = [];
  const rubyRegex = /<ruby[^>]*>([\s\S]*?)<\/ruby>/gi;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = rubyRegex.exec(decoded)) !== null) {
    if (match.index > lastIndex) {
      const plain = decoded.slice(lastIndex, match.index).replace(/<[^>]+>/g, '');
      if (plain) {
        segments.push({ text: plain });
      }
    }

    const inner = match[1] || '';
    const rtMatch = /<rt[^>]*>([\s\S]*?)<\/rt>/i.exec(inner);
    const furigana = rtMatch && rtMatch[1] ? rtMatch[1].replace(/<[^>]+>/g, '').trim() : '';
    const baseText = inner
      .replace(/<rt[^>]*>[\s\S]*?<\/rt>/gi, '')
      .replace(/<[^>]+>/g, '')
      .trim();

    if (baseText) {
      segments.push(furigana ? { text: baseText, furigana } : { text: baseText });
    }

    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < decoded.length) {
    const tail = decoded.slice(lastIndex).replace(/<[^>]+>/g, '');
    if (tail) {
      segments.push({ text: tail });
    }
  }

  const cleanedSegments = segments
    .map((seg) => ({
      ...seg,
      text: seg.text.replace(/\s+/g, ' ')
    }))
    .filter((seg) => seg.text.length > 0);

  const plainText = cleanedSegments.map((s) => s.text).join('').trim();
  return { text: plainText, segments: cleanedSegments };
}

function extractTagValue(block: string, tagName: string): string {
  const regex = new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const match = regex.exec(block);
  return match && match[1] ? match[1].trim() : '';
}

function extractAttrValue(block: string, tagName: string, attrName: string): string {
  const regex = new RegExp(`<${tagName}[^>]*\\b${attrName}="([^"]+)"[^>]*>`, 'i');
  const match = regex.exec(block);
  return match && match[1] ? decodeHtmlEntities(match[1].trim()) : '';
}

function normalizeUrl(raw: string): string {
  const decoded = decodeHtmlEntities(raw).trim();
  if (/^http:\/\/(?:www3\.nhk\.or\.jp|www\.asahi\.com)\//.test(decoded)) {
    return decoded.replace(/^http:\/\//, 'https://');
  }
  return decoded;
}

function makeItemId(source: NewsSourceId, url: string, fallbackIndex: number): string {
  const slug = url.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(-48);
  return `${source}_${slug || fallbackIndex}`;
}

export function parseRssItems(
  xml: string,
  source: NewsSourceId,
  category: string,
  limit = 16
): NewsFeedItem[] {
  const items: NewsFeedItem[] = [];
  const itemRegex = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
  let match: RegExpExecArray | null;
  let index = 0;

  while ((match = itemRegex.exec(xml)) !== null && items.length < limit) {
    const block = match[1] || '';
    const rawTitle = extractTagValue(block, 'title');
    const rawLink = extractTagValue(block, 'link');
    const rawDesc = extractTagValue(block, 'description');
    const rawPubDate = extractTagValue(block, 'pubDate') || extractTagValue(block, 'dc:date');
    const imageUrl =
      extractAttrValue(block, 'media:thumbnail', 'url') ||
      extractAttrValue(block, 'enclosure', 'url') ||
      extractTagValue(block, 'image') ||
      undefined;

    const url = normalizeUrl(rawLink);
    if (!rawTitle || !/^https:\/\//i.test(url) || items.some(i => i.url === url)) continue;

    if (source === 'matcha') {
      const parsedTitle = parseRubyHtml(rawTitle);
      const summary = stripHtmlTags(decodeHtmlEntities(rawDesc));
      items.push({
        id: makeItemId(source, url, index++),
        source,
        category,
        title: parsedTitle.text,
        titleSegments: parsedTitle.segments,
        summary,
        url,
        publishedAt: rawPubDate,
        imageUrl,
        mediaName: 'MATCHA Easy',
        isFlashOnly: false
      });
    } else {
      const title = stripHtmlTags(decodeHtmlEntities(rawTitle));
      const summary = stripHtmlTags(decodeHtmlEntities(rawDesc));
      items.push({
        id: makeItemId(source, url, index++),
        source,
        category,
        title,
        summary,
        url,
        publishedAt: rawPubDate,
        imageUrl,
        mediaName: readerSources.find(t => t.id === source)?.label ?? (source === 'nhk' ? 'NHKニュース' : 'Yahoo!ニュース'),
        isFlashOnly: source !== 'yahoo'
      });
    }
  }

  return items;
}

/**
 * Extracts balanced JSON object assigned to `window.__PRELOADED_STATE__ = {...}`
 */
export function extractYahooPreloadedState(html: string): Record<string, unknown> | null {
  const marker = 'window.__PRELOADED_STATE__';
  const markerIdx = html.indexOf(marker);
  if (markerIdx === -1) return null;

  const braceStart = html.indexOf('{', markerIdx);
  if (braceStart === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = braceStart; i < html.length; i++) {
    const ch = html[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) {
        const jsonText = html.slice(braceStart, i + 1);
        try {
          return JSON.parse(jsonText) as Record<string, unknown>;
        } catch {
          return null;
        }
      }
    }
  }

  return null;
}

function extractYahooParagraphsFromState(state: Record<string, unknown>): {
  title: string;
  mediaName?: string;
  publishedAt?: string;
  imageUrl?: string;
  paragraphs: string[];
} | null {
  const articleDetail = state.articleDetail as Record<string, unknown> | undefined;
  if (!articleDetail) return null;

  const headline = typeof articleDetail.headline === 'string' ? articleDetail.headline : '';
  const mediaName =
    typeof articleDetail.mediaName === 'string'
      ? articleDetail.mediaName
      : typeof (articleDetail.media as Record<string, unknown> | undefined)?.name === 'string'
        ? String((articleDetail.media as Record<string, unknown>).name)
        : undefined;
  const publishedAt =
    typeof articleDetail.publishedTime === 'string'
      ? articleDetail.publishedTime
      : typeof articleDetail.dateTime === 'string'
        ? articleDetail.dateTime
        : undefined;

  let imageUrl: string | undefined;
  const paragraphs: string[] = [];
  const rawParagraphs = Array.isArray(articleDetail.paragraphs) ? articleDetail.paragraphs : [];

  for (const para of rawParagraphs) {
    if (!para || typeof para !== 'object') continue;
    const pObj = para as Record<string, unknown>;

    if (!imageUrl && Array.isArray(pObj.objectItems)) {
      for (const objItem of pObj.objectItems) {
        const thumb = (objItem as Record<string, unknown> | undefined)?.thumb as
          | Record<string, unknown>
          | undefined;
        if (thumb && typeof thumb.uri === 'string' && thumb.uri.startsWith('https://')) {
          imageUrl = thumb.uri;
          break;
        }
      }
    }

    const textDetails = Array.isArray(pObj.textDetails) ? pObj.textDetails : [];
    const joined = textDetails
      .map((td) => (td && typeof td === 'object' && typeof (td as Record<string, unknown>).text === 'string'
        ? String((td as Record<string, unknown>).text)
        : ''))
      .join('')
      .trim();

    if (joined) {
      for (const line of joined.split(/\n+/)) {
        const cleanLine = line.replace(/^[\s\u3000]+/, '').trim();
        if (cleanLine.length >= 10) {
          paragraphs.push(cleanLine);
        }
      }
    }
  }

  return { title: headline, mediaName, publishedAt, imageUrl, paragraphs };
}

function trimShortParagraphs(
  paragraphs: NewsArticleParagraph[],
  maxCount: number,
  maxChars = MAX_ARTICLE_CHARS
): { paragraphs: NewsArticleParagraph[]; truncated: boolean } {
  const result: NewsArticleParagraph[] = [];
  let charCount = 0;
  let truncated = false;

  for (const p of paragraphs) {
    if (result.length >= maxCount || (result.length >= 2 && charCount + p.text.length > maxChars)) {
      truncated = true;
      break;
    }
    result.push(p);
    charCount += p.text.length;
  }

  return { paragraphs: result, truncated };
}

export function isAllowedArticleUrl(source: NewsSourceId, rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    if (source === 'yahoo') {
      return (
        parsed.hostname === 'news.yahoo.co.jp' &&
        (parsed.pathname.startsWith('/pickup/') || parsed.pathname.startsWith('/articles/'))
      );
    }
    if (source === 'matcha') {
      return parsed.hostname === 'matcha-jp.com' && parsed.pathname.startsWith('/easy/');
    }
    return false;
  } catch {
    return false;
  }
}

export function extractMatchaArticleFromRss(
  xml: string,
  targetUrl: string
): NewsArticleDetail | null {
  const itemRegex = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
  let match: RegExpExecArray | null;

  while ((match = itemRegex.exec(xml)) !== null) {
    const block = match[1] || '';
    const link = normalizeUrl(extractTagValue(block, 'link'));
    if (link !== targetUrl) continue;

    const rawTitle = extractTagValue(block, 'title');
    const parsedTitle = parseRubyHtml(rawTitle);
    const contentEncoded = extractTagValue(block, 'content:encoded');
    const imageUrl =
      extractAttrValue(block, 'media:thumbnail', 'url') ||
      extractAttrValue(block, 'enclosure', 'url') ||
      undefined;
    const publishedAt = extractTagValue(block, 'pubDate') || undefined;

    const rawHtml = decodeHtmlEntities(contentEncoded);
    const pMatches = [...rawHtml.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)];
    const allParagraphs: NewsArticleParagraph[] = [];

    for (const pm of pMatches) {
      const inner = pm[1] || '';
      if (/^(\s|<img[^>]*>|<a[^>]*>\s*<img[^>]*>\s*<\/a>)+$/i.test(inner)) continue;
      const parsed = parseRubyHtml(inner);
      if (parsed.text.length >= 12 && !/Photo by|PIXTA|Picture courtesy/i.test(parsed.text)) {
        allParagraphs.push({
          text: parsed.text,
          segments: parsed.segments
        });
      }
    }

    const { paragraphs, truncated } = trimShortParagraphs(allParagraphs, MAX_MATCHA_PARAGRAPHS);
    if (paragraphs.length === 0) return null;

    return {
      id: makeItemId('matcha', targetUrl, 0),
      source: 'matcha',
      title: parsedTitle.text,
      titleSegments: parsedTitle.segments,
      url: targetUrl,
      publishedAt,
      mediaName: 'MATCHA Easy',
      imageUrl,
      paragraphs,
      truncated,
      hasFurigana: paragraphs.some((p) => p.segments?.some((s) => Boolean(s.furigana)))
    };
  }

  return null;
}

export async function handleNewsFeed(
  url: URL,
  fetchFn: typeof fetch = fetch
): Promise<NewsHandlerResult<{ source: NewsSourceId; category: string; items: NewsFeedItem[] }> | NewsHandlerError> {
  const sourceParam = (url.searchParams.get('source') || 'yahoo').toLowerCase() as NewsSourceId;
  if (sourceParam !== 'yahoo' && sourceParam !== 'nhk' && sourceParam !== 'matcha' && !readerSources.some(t => t.id === sourceParam)) {
    return { ok: false, status: 400, error: 'Nguồn báo không hợp lệ.' };
  }

  let feedUrl = '';
  let category = '';

  if (sourceParam === 'yahoo') {
    const requestedCat = url.searchParams.get('category') || 'top-picks';
    category = YAHOO_CATEGORY_FEEDS[requestedCat] ? requestedCat : 'top-picks';
    feedUrl = YAHOO_CATEGORY_FEEDS[category]!;
  } else if (sourceParam === 'nhk') {
    const requestedCat = url.searchParams.get('category') || 'cat0';
    category = NHK_CATEGORY_FEEDS[requestedCat] ? requestedCat : 'cat0';
    feedUrl = NHK_CATEGORY_FEEDS[category]!;
  } else if (sourceParam !== 'matcha') {
    category = 'latest';
    feedUrl = extraFeeds[sourceParam];
  } else {
    category = 'easy';
    feedUrl = MATCHA_EASY_FEED;
  }

  try {
    const headers = { Accept: 'application/rss+xml, application/rdf+xml, application/xml, */*' };
    let res = await fetchFn(feedUrl, { headers });
    // Asahi's direct feed can reject edge requests. Only use attributed headlines.
    const syndicated = sourceParam === 'asahi' && !res.ok;
    if (syndicated) res = await fetchFn(asahiHeadlines, { headers });
    if (!res.ok) {
      return { ok: false, status: 502, error: `Không thể tải danh sách tin từ ${sourceParam} (HTTP ${res.status}).` };
    }
    const xml = await res.text();
    const limit = sourceParam === 'nhk' ? 20 : 12;
    let items = parseRssItems(xml, sourceParam, category, limit);
    if (syndicated) {
      items = items.filter(item => item.url.startsWith('https://news.google.com/rss/articles/'))
        .map(item => ({
          ...item,
          title: item.title.replace(/\s*-\s*朝日新聞(?:デジタル)?$/, ''),
          summary: '',
          mediaName: 'Asahi · Google News'
        }));
    }
    if (!items.length) return { ok: false, status: 502, error: 'Nguồn báo không trả về bài hợp lệ. Hãy thử nguồn khác.' };
    return {
      ok: true,
      data: { source: sourceParam, category, items },
      cacheSeconds: 600
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Lỗi kết nối nguồn báo';
    return { ok: false, status: 502, error: `Lỗi tải danh sách tin: ${msg}` };
  }
}

export async function handleNewsArticle(
  url: URL,
  fetchFn: typeof fetch = fetch
): Promise<NewsHandlerResult<{ article: NewsArticleDetail }> | NewsHandlerError> {
  const sourceParam = (url.searchParams.get('source') || 'yahoo').toLowerCase() as NewsSourceId;
  const targetUrl = (url.searchParams.get('url') || '').trim();

  if (sourceParam !== 'yahoo' && sourceParam !== 'matcha') {
    return { ok: false, status: 400, error: 'Chỉ hỗ trợ tải nội dung chi tiết cho yahoo hoặc matcha.' };
  }
  if (!targetUrl || !isAllowedArticleUrl(sourceParam, targetUrl)) {
    return { ok: false, status: 400, error: 'URL bài báo không thuộc danh sách nguồn cho phép.' };
  }

  try {
    if (sourceParam === 'matcha') {
      const feedRes = await fetchFn(MATCHA_EASY_FEED, { headers: FETCH_HEADERS });
      if (!feedRes.ok) {
        return { ok: false, status: 502, error: `Không tải được bài MATCHA Easy (HTTP ${feedRes.status}).` };
      }
      const xml = await feedRes.text();
      const article = extractMatchaArticleFromRss(xml, targetUrl);
      if (!article) {
        return { ok: false, status: 404, error: 'Không tìm thấy nội dung bài viết MATCHA Easy này.' };
      }
      return { ok: true, data: { article }, cacheSeconds: 1800 };
    }

    // Yahoo News flow: resolve pickup URL -> article URL
    let articleUrl = targetUrl;
    if (new URL(targetUrl).pathname.startsWith('/pickup/')) {
      const pickupRes = await fetchFn(targetUrl, { headers: FETCH_HEADERS });
      if (!pickupRes.ok) {
        return { ok: false, status: 502, error: `Không tải được trang tóm tắt Yahoo News (HTTP ${pickupRes.status}).` };
      }
      const pickupHtml = await pickupRes.text();
      const articleLinkMatch = /https:\/\/news\.yahoo\.co\.jp\/articles\/[a-f0-9]+/i.exec(pickupHtml);
      if (!articleLinkMatch) {
        return { ok: false, status: 404, error: 'Không tìm thấy liên kết bài báo chi tiết trên Yahoo News.' };
      }
      articleUrl = articleLinkMatch[0];
    }

    const articleRes = await fetchFn(articleUrl, { headers: FETCH_HEADERS });
    if (!articleRes.ok) {
      return { ok: false, status: 502, error: `Không tải được bài báo Yahoo News (HTTP ${articleRes.status}).` };
    }
    const articleHtml = await articleRes.text();
    const state = extractYahooPreloadedState(articleHtml);
    const extracted = state ? extractYahooParagraphsFromState(state) : null;

    if (!extracted || extracted.paragraphs.length === 0) {
      return { ok: false, status: 422, error: 'Không thể tách nội dung bài báo này. Hãy thử mở bài gốc.' };
    }

    const { paragraphs, truncated } = trimShortParagraphs(
      extracted.paragraphs.map((text) => ({ text })),
      MAX_SHORT_PARAGRAPHS
    );

    return {
      ok: true,
      data: {
        article: {
          id: makeItemId('yahoo', articleUrl, 0),
          source: 'yahoo',
          title: extracted.title,
          url: articleUrl,
          publishedAt: extracted.publishedAt,
          mediaName: extracted.mediaName || 'Yahoo!ニュース',
          imageUrl: extracted.imageUrl,
          paragraphs,
          truncated,
          hasFurigana: false
        }
      },
      cacheSeconds: 1800
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Lỗi tải bài báo';
    return { ok: false, status: 502, error: `Lỗi tải nội dung bài báo: ${msg}` };
  }
}
