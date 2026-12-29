import { describe, expect, it } from 'vitest';
import {
  extractMatchaArticleFromRss,
  extractYahooPreloadedState,
  handleNewsArticle,
  handleNewsFeed,
  isAllowedArticleUrl,
  parseRssItems,
  parseRubyHtml
} from './newsHandlers.js';
import { handleDictLookup } from './dictHandler.js';
import worker from './index.js';

describe('News Reader Handlers & Security', () => {
  it('enforces strict SSRF allowlist on article URLs', () => {
    expect(isAllowedArticleUrl('yahoo', 'https://news.yahoo.co.jp/pickup/6604430')).toBe(true);
    expect(isAllowedArticleUrl('yahoo', 'https://news.yahoo.co.jp/articles/abc123')).toBe(true);
    expect(isAllowedArticleUrl('matcha', 'https://matcha-jp.com/easy/1166')).toBe(true);

    expect(isAllowedArticleUrl('yahoo', 'http://news.yahoo.co.jp/pickup/6604430')).toBe(false);
    expect(isAllowedArticleUrl('yahoo', 'https://evil.example.com/pickup/1')).toBe(false);
    expect(isAllowedArticleUrl('yahoo', 'https://169.254.169.254/latest/meta-data')).toBe(false);
    expect(isAllowedArticleUrl('matcha', 'https://matcha-jp.com/ja/1166')).toBe(false);
  });

  it('rejects disallowed article URLs through worker route', async () => {
    const req = new Request(
      'http://localhost/api/news/article?source=yahoo&url=https://evil.com/secret'
    );
    const res = await worker.fetch(req, {}, {} as ExecutionContext);
    expect(res.status).toBe(400);
  });

  it('parses ruby furigana HTML cleanly', () => {
    const parsed = parseRubyHtml(
      'JR<ruby><rb>渋谷</rb><rp>(</rp><rt>しぶや</rt><rp>)</rp></ruby><ruby>駅<rt>えき</rt></ruby>へ'
    );
    expect(parsed.text).toBe('JR渋谷駅へ');
    expect(parsed.segments).toEqual([
      { text: 'JR' },
      { text: '渋谷', furigana: 'しぶや' },
      { text: '駅', furigana: 'えき' },
      { text: 'へ' }
    ]);
  });

  it('parses NHK RSS items as short flash cards', () => {
    const xml = `<?xml version="1.0" encoding="utf-8"?>
      <rss><channel>
        <item>
          <title>台風13号 影響は長時間続く</title>
          <link>http://www3.nhk.or.jp/news/html/20260808/k1001.html</link>
          <pubDate>Sat, 08 Aug 2026 21:54:30 +0900</pubDate>
          <description>大型で非常に強い台風13号は海上を進んでいます。</description>
        </item>
      </channel></rss>`;

    const items = parseRssItems(xml, 'nhk', 'cat0');
    expect(items).toHaveLength(1);
    expect(items[0]!.url).toBe('https://www3.nhk.or.jp/news/html/20260808/k1001.html');
    expect(items[0]!.isFlashOnly).toBe(true);
    expect(items[0]!.summary).toContain('台風13号');
  });

  it('extracts Yahoo __PRELOADED_STATE__ and resolves pickup -> article', async () => {
    const state = {
      articleDetail: {
        headline: '東京で桜が開花',
        mediaName: 'TBS NEWS DIG',
        paragraphs: [
          {
            objectItems: [{ thumb: { uri: 'https://img.example.jp/sakura.jpg' } }],
            textDetails: [{ text: '気象庁は今日、東京の桜が開花したと発表しました。' }]
          },
          {
            textDetails: [{ text: '平年より3日早い開花となり、週末は見頃を迎えそうです。' }]
          }
        ]
      }
    };
    const articleHtml = `<html><script>window.__PRELOADED_STATE__ = ${JSON.stringify(state)};</script></html>`;
    expect(extractYahooPreloadedState(articleHtml)).toEqual(state);

    const mockFetch: typeof fetch = async (input) => {
      const u = String(input);
      if (u.includes('/pickup/')) {
        return new Response('<a href="https://news.yahoo.co.jp/articles/deadbeef123">full</a>', {
          status: 200
        });
      }
      return new Response(articleHtml, { status: 200 });
    };

    const res = await handleNewsArticle(
      new URL('http://localhost/api/news/article?source=yahoo&url=https://news.yahoo.co.jp/pickup/123'),
      mockFetch
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.article.title).toBe('東京で桜が開花');
      expect(res.data.article.mediaName).toBe('TBS NEWS DIG');
      expect(res.data.article.imageUrl).toBe('https://img.example.jp/sakura.jpg');
      expect(res.data.article.paragraphs).toHaveLength(2);
    }
  });

  it('extracts short ruby paragraphs from MATCHA Easy RSS', () => {
    const xml = `<rss><channel><item>
      <title><![CDATA[<ruby>浅草<rt>あさくさ</rt></ruby>の<ruby>散歩<rt>さんぽ</rt></ruby>]]></title>
      <link>https://matcha-jp.com/easy/999</link>
      <content:encoded><![CDATA[
        <p><ruby><rb>東京</rb><rt>とうきょう</rt></ruby>の<ruby><rb>浅草</rb><rt>あさくさ</rt></ruby>は外国人にとても人気がある観光地です。</p>
        <p>Photo by PIXTA</p>
        <p>お寺の近くにはおいしい和菓子のお店がたくさん並んでいます。</p>
      ]]></content:encoded>
    </item></channel></rss>`;

    const detail = extractMatchaArticleFromRss(xml, 'https://matcha-jp.com/easy/999');
    expect(detail).not.toBeNull();
    expect(detail?.hasFurigana).toBe(true);
    expect(detail?.paragraphs).toHaveLength(2);
    expect(detail?.paragraphs[0]?.segments?.[0]).toEqual({ text: '東京', furigana: 'とうきょう' });
  });

  it('returns 400 on invalid news source', async () => {
    const res = await handleNewsFeed(new URL('http://localhost/api/news/feed?source=unknown'));
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.status).toBe(400);
  });
});

describe('Zero-AI Dictionary Lookup Handler', () => {
  it('returns Mazii Vietnamese results and falls back to Jisho + Mazii deinflection', async () => {
    const mockFetch: typeof fetch = async (input, init) => {
      const u = String(input);
      if (u.includes('mazii.net')) {
        const body = JSON.parse(String(init?.body || '{}')) as { query?: string };
        if (body.query === '台風') {
          return new Response(
            JSON.stringify({
              found: true,
              data: [
                {
                  word: '台風',
                  phonetic: 'たいふう',
                  han: 'THAI PHONG',
                  level: ['N4'],
                  short_mean: 'bão bùng',
                  means: [{ kind: 'n', mean: 'bão bùng', examples: [] }]
                }
              ]
            }),
            { status: 200 }
          );
        }
        if (body.query === '食べる') {
          return new Response(
            JSON.stringify({
              found: true,
              data: [
                {
                  word: '食べる',
                  phonetic: 'たべる',
                  han: 'THỰC',
                  level: ['N5'],
                  short_mean: 'ăn',
                  means: [{ kind: 'v1', mean: 'ăn', examples: [] }]
                }
              ]
            }),
            { status: 200 }
          );
        }
        return new Response(JSON.stringify({ found: false, data: [] }), { status: 200 });
      }
      if (u.includes('jisho.org')) {
        return new Response(
          JSON.stringify({
            data: [
              {
                slug: '食べる',
                jlpt: ['jlpt-n5'],
                japanese: [{ word: '食べる', reading: 'たべる' }],
                senses: [{ english_definitions: ['to eat'], parts_of_speech: ['Ichidan verb'] }]
              }
            ]
          }),
          { status: 200 }
        );
      }
      return new Response('', { status: 404 });
    };

    const directRes = await handleDictLookup(
      new URL('http://localhost/api/dict/lookup?q=' + encodeURIComponent('台風')),
      mockFetch
    );
    expect(directRes.ok).toBe(true);
    if (directRes.ok) {
      expect(directRes.data.entries[0]?.word).toBe('台風');
      expect(directRes.data.entries[0]?.hanViet).toBe('THAI PHONG');
      expect(directRes.data.entries[0]?.shortMeaning).toBe('bão bùng');
    }

    // Conjugated verb: Mazii miss -> Jisho deinflects to 食べる -> Mazii returns Vietnamese meaning!
    const deinflectRes = await handleDictLookup(
      new URL('http://localhost/api/dict/lookup?q=' + encodeURIComponent('食べました')),
      mockFetch
    );
    expect(deinflectRes.ok).toBe(true);
    if (deinflectRes.ok) {
      expect(deinflectRes.data.entries[0]?.word).toBe('食べる');
      expect(deinflectRes.data.entries[0]?.lang).toBe('vi');
      expect(deinflectRes.data.entries[0]?.shortMeaning).toBe('ăn');
    }
  });
});

describe('News source adapters', () => {
  it('reads RDF, CDATA, dates and removes duplicate or invalid links', () => {
    const item = '<item rdf:about="x"><title><![CDATA[東京]]></title><link>http://www.asahi.com/articles/test</link><dc:date>2026-12-29</dc:date></item>';
    const result = parseRssItems(item + item + item.replace('http://','file://'), 'asahi', 'latest');
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ title:'東京', mediaName:'Asahi', publishedAt:'2026-12-29', isFlashOnly:true, url:'https://www.asahi.com/articles/test' });
  });

  it('requests NHK ONE and surfaces empty upstream feeds', async () => {
    let target = '';
    const response = await handleNewsFeed(new URL('https://local/api/news/feed?source=nhk'), async input => {
      target = String(input);
      return new Response('<rss/>');
    });
    expect(target).toBe('https://news.web.nhk/n-data/conf/na/rss/cat0.xml');
    expect(response).toMatchObject({ok:false,status:502});
  });

  it('uses attributed Asahi headlines when the direct feed is unavailable', async () => {
    const result = await handleNewsFeed(new URL('https://local/api/news/feed?source=asahi'), async input =>
      String(input).startsWith('https://news.google.com/rss/search?')
        ? new Response('<item><title>東京 - 朝日新聞</title><link>https://news.google.com/rss/articles/test</link><description>東京</description></item>')
        : new Response(null, {status:403})
    );
    expect(result).toMatchObject({ok:true, data:{items:[{title:'東京', summary:'', mediaName:'Asahi · Google News', isFlashOnly:true}]}});
  });

  it('requires login to translate', async () => {
    const req = new Request('https://local/api/news/translate', {method:'POST',body:'{}'});
    expect((await worker.fetch(req, {}, {} as ExecutionContext)).status).toBe(401);
  });
});
