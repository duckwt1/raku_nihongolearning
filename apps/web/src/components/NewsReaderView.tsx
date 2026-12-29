import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  ClipboardPaste,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Newspaper,
  RefreshCw,
  Search,
  Sparkles,
  Square,
  Volume2
} from 'lucide-react';
import type { Deck, Kanji, SavedPhraseCandidate } from '@raku/core';
import {
  reader,
  fetchNewsArticle,
  fetchNewsFeed,
  formatNewsTime,
  lookupDictionary,
  NHK_CATEGORIES,
  segmentJapaneseText,
  YAHOO_CATEGORIES,
  type DictEntry,
  type NewsArticleDetail,
  type NewsArticleParagraph,
  type NewsFeedItem,
  type NewsSourceId,
  type RubySegment
} from '../services/newsApi';
import { speakJapanese, stopJapaneseSpeech } from '../services/speech';
import { NewsWordLookupPanel } from './NewsWordLookupDrawer';

import { readerSources, newsSentences, feedNotice, type createNewsReader } from '@raku/core';

function TranslateSentence({ text }: { text: string }) {
  const [result, setResult] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function toggle() {
    if (result) { setResult(''); return; }
    setBusy(true);
    setError('');
    try { setResult(await reader.translate(text)); }
    catch (e) { setError(e instanceof Error ? e.message : 'Không thể dịch câu.'); }
    finally { setBusy(false); }
  }
  const label = busy ? 'Đang dịch…' : result ? 'Ẩn dịch' : error ? 'Thử lại' : 'Dịch câu · AI';
  return <div className="text-sm leading-relaxed">
    <button type="button" className="py-1.5 font-medium text-raku-accent hover:underline" disabled={busy} onClick={toggle}>{label}</button>
    <div aria-live="polite">{result && <p className="rounded-lg bg-raku-subtle p-3 text-raku-ink">{result}</p>}
      {error && <p className="text-red-600">{error}</p>}</div>
  </div>;
}

type NewsTab = NewsSourceId | 'custom';

interface NewsReaderViewProps {
  decks: Deck[];
  customKanjiMap?: ReadonlyMap<string, Kanji>;
  onSelectKanji: (char: string) => void;
  onSavePhraseToDeck: (phrase: SavedPhraseCandidate, preferredDeckId?: string) => string | null;
}

const SAMPLE_CUSTOM_TEXT = `東京の桜が平年より早く開花し、週末は多くの花見客でにぎわいました。
気象庁によると、暖かい日が続いたことが影響しているということです。
来週にかけて満開を迎える見込みで、各地の公園ではライトアップも行われます。`;

const FONT_SIZE_CLASSES = [
  'text-[16px] leading-[2.0]',
  'text-[18px] leading-[2.1]',
  'text-[21px] leading-[2.2]'
];

function InteractiveParagraph({
  paragraph,
  showFurigana,
  selectedWord,
  fontClass,
  onPickToken,
  onSpeakParagraph
}: {
  paragraph: NewsArticleParagraph;
  showFurigana: boolean;
  selectedWord: string;
  fontClass: string;
  onPickToken: (word: string, paragraphText: string, lemma?: string) => void;
  onSpeakParagraph: (paragraphText: string) => void;
}) {
  const renderTokens = (text: string, keyPrefix: string) => {
    const tokens = segmentJapaneseText(text);
    return tokens.map((tok, idx) => {
      if (!tok.lookupable) {
        return <span key={`${keyPrefix}_${idx}`}>{tok.text}</span>;
      }
      const isSelected = selectedWord === tok.text;
      return (
        <span
          key={`${keyPrefix}_${idx}`}
          role="button"
          tabIndex={0}
          onClick={() => onPickToken(tok.text, paragraph.text)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onPickToken(tok.text, paragraph.text);
            }
          }}
          className={`cursor-pointer rounded px-0.5 transition-colors ${
            isSelected
              ? 'bg-raku-accent/20 text-raku-accent underline decoration-raku-accent decoration-2 underline-offset-4'
              : 'hover:bg-raku-accent-soft/80 hover:text-raku-accent'
          }`}
        >
          {tok.text}
        </span>
      );
    });
  };

  const renderRubySegments = (segments: RubySegment[]) => {
    return segments.map((seg, idx) => {
      if (seg.furigana) {
        const isSelected = selectedWord === seg.text;
        return (
          <ruby
            key={`rb_${idx}`}
            onClick={() => onPickToken(seg.text, paragraph.text, seg.lemma)}
            className={`cursor-pointer rounded px-0.5 transition-colors ${
              isSelected
                ? 'bg-raku-accent/20 text-raku-accent'
                : 'hover:bg-raku-accent-soft/80 hover:text-raku-accent'
            }`}
          >
            {seg.text}
            {showFurigana && (
              <rt className="select-none text-[11px] font-normal text-raku-muted">
                {seg.furigana}
              </rt>
            )}
          </ruby>
        );
      }
      return <span key={`plain_${idx}`}>{renderTokens(seg.text, `seg_${idx}`)}</span>;
    });
  };

  return (
    <div className="group relative flex items-start gap-2">
      <div className="min-w-0 flex-1"><p data-sentence={paragraph.text} className={`font-jp text-raku-ink ${fontClass}`}>
        {paragraph.segments && paragraph.segments.length > 0
          ? renderRubySegments(paragraph.segments)
          : renderTokens(paragraph.text, 'p')}
      </p>
      <TranslateSentence text={paragraph.text} /></div>
      <button
        type="button"
        onClick={() => onSpeakParagraph(paragraph.text)}
        title="Nghe đọc đoạn này"
        aria-label="Nghe đọc đoạn văn"
        className="mt-1.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-transparent text-raku-muted opacity-70 transition-all hover:border-raku-line hover:bg-raku-subtle hover:text-raku-accent hover:opacity-100"
      >
        <Volume2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export function NewsReaderView({
  decks,
  customKanjiMap,
  onSelectKanji,
  onSavePhraseToDeck
}: NewsReaderViewProps) {
  const [sourceTab, setSourceTab] = useState<NewsTab>('yahoo');
  const [yahooCategory, setYahooCategory] = useState<string>('top-picks');
  const [nhkCategory, setNhkCategory] = useState<string>('cat0');

  const [feedItems, setFeedItems] = useState<NewsFeedItem[]>([]);
  const [isLoadingFeed, setIsLoadingFeed] = useState(false);
  const [feedError, setFeedError] = useState<string | null>(null);

  const [activeArticle, setActiveArticle] = useState<NewsArticleDetail | null>(null);
  const [isLoadingArticle, setIsLoadingArticle] = useState(false);
  const [articleError, setArticleError] = useState<string | null>(null);

  // Reader settings
  const [showFurigana, setShowFurigana] = useState(true);
  const [fontScaleIdx, setFontScaleIdx] = useState(1);
  const [isSpeakingAll, setIsSpeakingAll] = useState(false);

  // Dictionary lookup state
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupContext, setLookupContext] = useState('');
  const [lookupEntries, setLookupEntries] = useState<DictEntry[]>([]);
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [isMobileSheetOpen, setIsMobileSheetOpen] = useState(false);
  const [selectedDeckId, setSelectedDeckId] = useState('deck_news_reading');

  // Custom pasted text mode
  const [customTitle, setCustomTitle] = useState('');
  const [customText, setCustomText] = useState('');

  // Floating selection lookup button
  const [selectionCandidate, setSelectionCandidate] = useState<string>('');
  const articleBodyRef = useRef<HTMLDivElement | null>(null);
  const lookupRequest = useRef<AbortController | null>(null);
  const lookupSeqRef = useRef(0);

  const currentCategory =
    sourceTab === 'yahoo' ? yahooCategory : sourceTab === 'nhk' ? nhkCategory : sourceTab === 'matcha' ? 'easy' : 'latest';

  const [annotate, setAnnotate] = useState<ReturnType<typeof createNewsReader>>();
  const [dictionaryError, setDictionaryError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!activeArticle || annotate) return;
    let current = true;
    setDictionaryError(false);
    reader.load().then(fn => { if (current) setAnnotate(() => fn); })
      .catch(() => { if (current) setDictionaryError(true); });
    return () => { current = false; };
  }, [activeArticle, annotate, retry]);
  const sentences = useMemo(() => {
    const parts = activeArticle?.paragraphs.flatMap(newsSentences) || [];
    return annotate ? parts.map(annotate) : parts;
  }, [activeArticle, annotate]);
  const titleParts = useMemo(() => activeArticle && annotate
    ? annotate({text: activeArticle.title, segments: activeArticle.titleSegments}).segments
    : activeArticle?.titleSegments, [activeArticle, annotate]);
  const notice = feedNotice(feedItems);
  const feedSeq = useRef(0);
  const loadFeed = useCallback(
    async (forceRefresh = false) => {
      const requestId = ++feedSeq.current;
      if (sourceTab === 'custom') return;
      setIsLoadingFeed(true);
      setFeedError(null);
      try {
        const items = await fetchNewsFeed(sourceTab, currentCategory, { forceRefresh });
        if (requestId === feedSeq.current) setFeedItems(items);
      } catch (err: unknown) {
        if (requestId !== feedSeq.current) return;
        setFeedError(err instanceof Error ? err.message : 'Không thể tải danh sách tin tức.');
        setFeedItems([]);
      } finally {
        if (requestId === feedSeq.current) setIsLoadingFeed(false);
      }
    },
    [sourceTab, currentCategory]
  );

  useEffect(() => {
    void loadFeed(false);
  }, [loadFeed]);

  useEffect(() => {
    return () => {
      stopJapaneseSpeech();
    };
  }, []);

  const runWordLookup = useCallback(async (rawWord: string, paragraphText?: string, lemma?: string) => {
    const clean = rawWord.trim();
    if (!clean) return;

    const seq = ++lookupSeqRef.current;
    lookupRequest.current?.abort();
    const controller = new AbortController();
    lookupRequest.current = controller;
    setLookupQuery(clean);
    setLookupEntries([]);
    setLookupContext(paragraphText?.trim() || '');
    setIsLookingUp(true);
    setLookupError(null);
    setIsMobileSheetOpen(true);

    try {
      let entries = await lookupDictionary(lemma || clean, controller.signal);
      if (!entries.length && lemma && lemma !== clean && lookupSeqRef.current === seq) {
        entries = await lookupDictionary(clean, controller.signal);
      }
      if (lookupSeqRef.current === seq) {
        setLookupEntries(entries);
      }
    } catch (err: unknown) {
      if (lookupSeqRef.current === seq) {
        setLookupEntries([]);
        setLookupError(err instanceof Error ? err.message : 'Lỗi tra cứu từ điển.');
      }
    } finally {
      if (lookupSeqRef.current === seq) {
        setIsLookingUp(false);
      }
    }
  }, []);

  const handleOpenFeedItem = async (item: NewsFeedItem) => {
    stopJapaneseSpeech();
    setIsSpeakingAll(false);
    setArticleError(null);
    setLookupQuery('');
    setLookupEntries([]);
    setLookupContext('');
    setSelectionCandidate('');

    // RSS-only sources expose a headline and optional summary.
    if (item.isFlashOnly) {
      const paragraphs: NewsArticleParagraph[] = item.summary
        ? item.summary
            .split(/\n+/)
            .map((t) => t.trim())
            .filter(Boolean)
            .map((text) => ({ text }))
        : [];

      setActiveArticle({
        id: item.id,
        source: item.source,
        title: item.title,
        url: item.url,
        publishedAt: item.publishedAt,
        mediaName: item.mediaName,
        imageUrl: item.imageUrl,
        paragraphs,
        truncated: true,
        hasFurigana: false
      });
      return;
    }

    setIsLoadingArticle(true);
    try {
      const detail = await fetchNewsArticle(
        item.source === 'matcha' ? 'matcha' : 'yahoo',
        item.url
      );
      setActiveArticle({
        ...detail,
        title: detail.title || item.title,
        titleSegments: detail.titleSegments || item.titleSegments,
        imageUrl: detail.imageUrl || item.imageUrl,
        publishedAt: detail.publishedAt || item.publishedAt
      });
    } catch (err: unknown) {
      setArticleError(
        err instanceof Error ? err.message : 'Không thể tải bài báo này. Hãy thử mở bài gốc.'
      );
    } finally {
      setIsLoadingArticle(false);
    }
  };

  const handleOpenCustomArticle = () => {
    const clean = customText.trim();
    if (!clean) return;
    const paragraphs: NewsArticleParagraph[] = clean
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((text) => ({ text }));

    setActiveArticle({
      id: `custom_${Date.now()}`,
      source: 'custom',
      title: customTitle.trim() || 'Bài đọc tự dán',
      mediaName: 'Văn bản của bạn',
      paragraphs,
      hasFurigana: false
    });
    setLookupQuery('');
    setLookupEntries([]);
    setLookupContext('');
  };

  const handleToggleSpeakAll = () => {
    if (!activeArticle) return;
    if (isSpeakingAll) {
      stopJapaneseSpeech();
      setIsSpeakingAll(false);
      return;
    }
    const fullText = [activeArticle.title, ...activeArticle.paragraphs.map((p) => p.text)].join(
      '。'
    );
    setIsSpeakingAll(true);
    speakJapanese(fullText, {
      rate: 0.92,
      onEnd: () => setIsSpeakingAll(false)
    });
  };

  const selectionContext = useRef('');
  const handleMouseUpInArticle = () => {
    if (typeof window === 'undefined') return;
    const sel = window.getSelection();
    const selected = sel?.toString().trim() || '';
    if (
      selected.length >= 2 &&
      selected.length <= 24 &&
      /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF]/.test(selected)
    ) {
      const owner = sel?.anchorNode?.parentElement?.closest('[data-sentence]');
      selectionContext.current = owner?.getAttribute('data-sentence') || '';
      setSelectionCandidate(selected);
    } else {
      setSelectionCandidate('');
    }
  };

  const totalCharCount = useMemo(() => {
    if (!activeArticle) return 0;
    return activeArticle.paragraphs.reduce((acc, p) => acc + p.text.length, activeArticle.title.length);
  }, [activeArticle]);

  const handleSaveWord = (phrase: SavedPhraseCandidate, deckId: string): boolean => {
    const createdId = onSavePhraseToDeck(phrase, deckId);
    return createdId !== null;
  };

  // ==================== ARTICLE READER MODE ====================
  if (activeArticle) {
    return (
      <div className="space-y-4 animate-raku-enter">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => {
              stopJapaneseSpeech();
              setIsSpeakingAll(false);
              lookupSeqRef.current++;
              lookupRequest.current?.abort();
              setIsLookingUp(false);
              setActiveArticle(null);
              setIsMobileSheetOpen(false);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-raku-line bg-raku-surface px-3 py-2 text-sm font-semibold text-raku-ink transition-colors hover:border-raku-accent hover:text-raku-accent"
          >
            <ArrowLeft className="h-4 w-4" />
            Danh sách tin
          </button>

          <div className="flex flex-wrap items-center gap-1.5">
            {(annotate || activeArticle.hasFurigana) && (
              <button
                type="button"
                onClick={() => setShowFurigana((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  showFurigana
                    ? 'border-raku-accent bg-raku-accent-soft text-raku-accent'
                    : 'border-raku-line bg-raku-surface text-raku-muted hover:text-raku-ink'
                }`}
              >
                {showFurigana ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                Furigana
              </button>
            )}

            {/* Font size switcher */}
            <div className="inline-flex items-center rounded-xl border border-raku-line bg-raku-surface p-0.5 text-xs">
              {(['Nhỏ', 'Vừa', 'Lớn'] as const).map((label, idx) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => setFontScaleIdx(idx)}
                  className={`rounded-lg px-2 py-1 font-semibold transition-colors ${
                    fontScaleIdx === idx
                      ? 'bg-raku-accent text-white'
                      : 'text-raku-muted hover:text-raku-ink'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleToggleSpeakAll}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                isSpeakingAll
                  ? 'border-raku-vermilion bg-raku-vermilion-soft text-raku-vermilion'
                  : 'border-raku-line bg-raku-surface text-raku-ink hover:border-raku-accent hover:text-raku-accent'
              }`}
            >
              {isSpeakingAll ? (
                <>
                  <Square className="h-3.5 w-3.5 fill-current" />
                  Dừng đọc
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5" />
                  Nghe bài
                </>
              )}
            </button>

            {activeArticle.url && (
              <a
                href={activeArticle.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-xl border border-raku-line bg-raku-surface px-3 py-1.5 text-xs font-semibold text-raku-muted transition-colors hover:border-raku-accent hover:text-raku-accent"
              >
                Bài gốc
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </div>

        {/* Floating selection helper */}
        {selectionCandidate && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-raku-accent/40 bg-raku-accent-soft px-3.5 py-2 text-xs">
            <span className="truncate text-raku-ink">
              Đang bôi đen: <strong className="font-jp text-sm">{selectionCandidate}</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                void runWordLookup(selectionCandidate, selectionContext.current);
                setSelectionCandidate('');
              }}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-raku-accent px-2.5 py-1 font-semibold text-white hover:bg-raku-accent-hover"
            >
              <Search className="h-3 w-3" />
              Tra cụm này
            </button>
          </div>
        )}

        {/* Reader + Side Dictionary Layout */}
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
          <article
            ref={articleBodyRef}
            onMouseUp={handleMouseUpInArticle}
            className="raku-card space-y-5 p-5 sm:p-7"
          >
            {/* Meta */}
            <div className="flex flex-wrap items-center gap-2 text-xs text-raku-muted">
              <span className="rounded-full bg-raku-accent-soft px-2.5 py-0.5 font-semibold text-raku-accent">
                {activeArticle.mediaName || activeArticle.source.toUpperCase()}
              </span>
              {activeArticle.publishedAt && (
                <span>{formatNewsTime(activeArticle.publishedAt)}</span>
              )}
              <span>·</span>
              <span>~{totalCharCount} chữ</span>
            </div>

            {/* Interactive Title */}
            <h1 data-sentence={activeArticle.title} className="font-jp text-xl font-bold leading-snug text-raku-ink sm:text-2xl">
              {titleParts?.length
                ? titleParts.map((seg, idx) =>
                    seg.furigana ? (
                      <ruby
                        key={idx}
                        onClick={() => void runWordLookup(seg.text, activeArticle.title, seg.lemma)}
                        className="cursor-pointer rounded px-0.5 hover:bg-raku-accent-soft"
                      >
                        {seg.text}
                        {showFurigana && (
                          <rt className="select-none text-xs font-normal text-raku-muted">
                            {seg.furigana}
                          </rt>
                        )}
                      </ruby>
                    ) : (
                      <span key={idx}>
                        {segmentJapaneseText(seg.text).map((tok, tIdx) =>
                          tok.lookupable ? (
                            <span
                              key={tIdx}
                              onClick={() => void runWordLookup(tok.text, activeArticle.title)}
                              className="cursor-pointer rounded px-0.5 hover:bg-raku-accent-soft hover:text-raku-accent"
                            >
                              {tok.text}
                            </span>
                          ) : (
                            <span key={tIdx}>{tok.text}</span>
                          )
                        )}
                      </span>
                    )
                  )
                : segmentJapaneseText(activeArticle.title).map((tok, idx) =>
                    tok.lookupable ? (
                      <span
                        key={idx}
                        onClick={() => void runWordLookup(tok.text, activeArticle.title)}
                        className="cursor-pointer rounded px-0.5 hover:bg-raku-accent-soft hover:text-raku-accent"
                      >
                        {tok.text}
                      </span>
                    ) : (
                      <span key={idx}>{tok.text}</span>
                    )
                  )}
            </h1>
            <TranslateSentence key={activeArticle.title} text={activeArticle.title} />
            {!annotate && (dictionaryError
              ? <button className="text-sm text-raku-accent" onClick={() => setRetry(n => n + 1)}>Chưa tải được furigana · Thử lại</button>
              : <small>Đang tải từ điển furigana…</small>)}

            {/* Tip */}
            <div className="rounded-xl border border-raku-line bg-raku-canvas/80 px-3.5 py-2 text-xs text-raku-muted">
              Mẹo: Chạm vào bất kỳ từ nào để tra nghĩa tiếng Việt ngay (0 token AI), hoặc bôi đen cụm từ dài rồi bấm <strong>Tra cụm này</strong>.
            </div>

            {activeArticle.imageUrl && (
              <div className="overflow-hidden rounded-xl border border-raku-line bg-raku-subtle">
                <img
                  src={activeArticle.imageUrl}
                  alt={activeArticle.title}
                  loading="lazy"
                  className="max-h-72 w-full object-cover"
                />
              </div>
            )}

            {/* Paragraphs */}
            <div className="space-y-4">
              {sentences.map((para, idx) => (
                <InteractiveParagraph
                  key={idx}
                  paragraph={para}
                  showFurigana={showFurigana}
                  selectedWord={lookupQuery}
                  fontClass={FONT_SIZE_CLASSES[fontScaleIdx] || FONT_SIZE_CLASSES[1]!}
                  onPickToken={runWordLookup}
                  onSpeakParagraph={(paraText) => {
                    setIsSpeakingAll(false);
                    speakJapanese(paraText, { rate: 0.92 });
                  }}
                />
              ))}
            </div>

            {/* Footer / truncation notice */}
            {activeArticle.truncated && activeArticle.url && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-raku-line bg-raku-subtle/70 px-4 py-3 text-xs text-raku-muted">
                <span>
                  {activeArticle.source !== 'yahoo' && activeArticle.source !== 'matcha'
                    ? 'Tin RSS · Xem toàn văn tại nguồn.'
                    : 'Bài đã được rút gọn các đoạn chính để luyện đọc nhanh mỗi ngày.'}
                </span>
                <a
                  href={activeArticle.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-raku-accent hover:underline"
                >
                  Đọc toàn văn trên trang gốc
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            )}
          </article>

          {/* Desktop sticky side dictionary */}
          <NewsWordLookupPanel
            mode="sidebar"
            query={lookupQuery}
            contextSentence={lookupContext}
            entries={lookupEntries}
            isLoading={isLookingUp}
            error={lookupError}
            decks={decks}
            selectedDeckId={selectedDeckId}
            onSelectDeckId={setSelectedDeckId}
            customKanjiMap={customKanjiMap}
            onSearchWord={(w) => void runWordLookup(w)}
            onSelectKanji={onSelectKanji}
            onSaveWord={handleSaveWord}
          />
        </div>

        {/* Mobile floating trigger when sheet closed */}
        {!isMobileSheetOpen && (
          <button
            type="button"
            onClick={() => setIsMobileSheetOpen(true)}
            className="fixed bottom-20 right-4 z-30 inline-flex items-center gap-1.5 rounded-full bg-raku-accent px-4 py-2.5 text-xs font-semibold text-white shadow-lg lg:hidden"
          >
            <Search className="h-3.5 w-3.5" />
            {lookupQuery ? `Tra: ${lookupQuery}` : 'Tra từ điển'}
          </button>
        )}

        {/* Mobile bottom sheet dictionary */}
        {isMobileSheetOpen && (
          <NewsWordLookupPanel
            mode="sheet"
            query={lookupQuery}
            contextSentence={lookupContext}
            entries={lookupEntries}
            isLoading={isLookingUp}
            error={lookupError}
            decks={decks}
            selectedDeckId={selectedDeckId}
            onSelectDeckId={setSelectedDeckId}
            customKanjiMap={customKanjiMap}
            onSearchWord={(w) => void runWordLookup(w)}
            onSelectKanji={onSelectKanji}
            onSaveWord={handleSaveWord}
            onClose={() => setIsMobileSheetOpen(false)}
          />
        )}
      </div>
    );
  }

  // ==================== NEWS FEED & SOURCE PICKER MODE ====================
  return (
    <div className="space-y-5 animate-raku-enter">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Newspaper className="h-5 w-5 text-raku-accent" aria-hidden="true" />
            <h2 className="text-xl font-bold text-raku-ink">Đọc báo tiếng Nhật</h2>
          </div>
          <p className="mt-1 text-sm text-raku-muted">
            Chọn bản tin ngắn gọn mỗi ngày, chạm từ để tra từ điển Việt–Nhật siêu nhanh (0 token AI) và lưu thẳng vào FSRS.
          </p>
        </div>

        {sourceTab !== 'custom' && (
          <button
            type="button"
            onClick={() => void loadFeed(true)}
            disabled={isLoadingFeed}
            className="inline-flex items-center justify-center gap-1.5 self-start rounded-xl border border-raku-line bg-raku-surface px-3.5 py-2 text-xs font-semibold text-raku-ink transition-colors hover:border-raku-accent hover:text-raku-accent disabled:opacity-60 sm:self-auto"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoadingFeed ? 'animate-spin' : ''}`} />
            Làm mới tin
          </button>
        )}
      </div>

      {/* Source Tabs */}
      <div
        role="tablist"
        aria-label="Nguồn báo tiếng Nhật"
        className="flex flex-wrap gap-2"
      >
        {(
          [
            { id: 'yahoo', label: 'Yahoo! News', desc: 'Tin ngắn 3–7 đoạn' },
            { id: 'nhk', label: 'NHK ONE', desc: 'RSS 1–2 câu' },
            ...readerSources,
              { id: 'matcha', label: 'MATCHA Easy', desc: 'Kho bài dễ' },
            { id: 'custom', label: 'Dán bài tự đọc', desc: 'Copy & tra ngay' }
          ] as const
        ).map((tab) => {
          const active = sourceTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setSourceTab(tab.id);
                setArticleError(null);
              }}
              className={`flex flex-col items-start rounded-xl border px-3.5 py-2 text-left transition-all ${
                active
                  ? 'border-raku-accent bg-raku-accent-soft text-raku-accent shadow-xs'
                  : 'border-raku-line bg-raku-surface text-raku-ink hover:border-raku-line-strong'
              }`}
            >
              <span className="text-sm font-bold">{tab.label}</span>
              <span className="text-[11px] opacity-80">{tab.desc}</span>
            </button>
          );
        })}
      </div>

      {sourceTab !== 'custom' && !isLoadingFeed && notice && <p role="status" className="rounded-xl bg-raku-subtle p-3 text-sm text-raku-muted">{notice}</p>}
      {/* Category Pills for Yahoo / NHK */}
      {sourceTab === 'yahoo' && (
        <div className="flex flex-wrap gap-1.5">
          {YAHOO_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setYahooCategory(cat.id)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                yahooCategory === cat.id
                  ? 'bg-raku-accent text-white'
                  : 'border border-raku-line bg-raku-surface text-raku-muted hover:border-raku-accent hover:text-raku-ink'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      )}

      {sourceTab === 'nhk' && (
        <div className="flex flex-wrap gap-1.5">
          {NHK_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setNhkCategory(cat.id)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                nhkCategory === cat.id
                  ? 'bg-raku-accent text-white'
                  : 'border border-raku-line bg-raku-surface text-raku-muted hover:border-raku-accent hover:text-raku-ink'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      )}

      {/* Article loading / error banner */}
      {isLoadingArticle && (
        <div className="flex items-center gap-2.5 rounded-xl border border-raku-accent/30 bg-raku-accent-soft px-4 py-3 text-sm font-medium text-raku-accent">
          <Loader2 className="h-4 w-4 animate-spin" />
          Đang tải nội dung bài báo...
        </div>
      )}

      {articleError && (
        <div className="rounded-xl border border-raku-vermilion/30 bg-raku-vermilion-soft px-4 py-3 text-sm text-raku-vermilion">
          {articleError}
        </div>
      )}

      {/* Custom Paste Mode */}
      {sourceTab === 'custom' ? (
        <div className="raku-card space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ClipboardPaste className="h-4 w-4 text-raku-accent" />
              <h3 className="text-base font-bold text-raku-ink">
                Dán bài báo hoặc đoạn văn tiếng Nhật
              </h3>
            </div>
            <button
              type="button"
              onClick={() => {
                setCustomTitle('東京の桜が開花（Mẫu thử nhanh）');
                setCustomText(SAMPLE_CUSTOM_TEXT);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-raku-line bg-raku-canvas px-2.5 py-1 text-xs font-semibold text-raku-accent hover:border-raku-accent"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Điền đoạn mẫu
            </button>
          </div>

          <input
            type="text"
            value={customTitle}
            onChange={(e) => setCustomTitle(e.target.value)}
            placeholder="Tiêu đề bài đọc (không bắt buộc)..."
            className="w-full rounded-xl border border-raku-line-strong bg-raku-canvas px-3.5 py-2 font-jp text-sm text-raku-ink placeholder:font-sans placeholder:text-raku-muted focus:border-raku-accent focus:outline-none"
          />

          <textarea
            rows={7}
            value={customText}
            onChange={(e) => setCustomText(e.target.value)}
            placeholder="Dán nội dung bài báo NHK, đoạn hội thoại hoặc truyện tiếng Nhật vào đây..."
            className="w-full rounded-xl border border-raku-line-strong bg-raku-canvas p-3.5 font-jp text-sm leading-relaxed text-raku-ink placeholder:font-sans placeholder:text-raku-muted focus:border-raku-accent focus:outline-none"
          />

          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-raku-muted">
              {customText.trim().length} ký tự
            </span>
            <button
              type="button"
              disabled={!customText.trim()}
              onClick={handleOpenCustomArticle}
              className="raku-btn-primary inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <BookOpen className="h-4 w-4" />
              Mở trình đọc & tra từ
            </button>
          </div>
        </div>
      ) : isLoadingFeed ? (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="raku-card h-32 animate-pulse bg-raku-surface/70 p-4"
            />
          ))}
        </div>
      ) : feedError ? (
        <div className="raku-card space-y-3 p-6 text-center">
          <p className="text-sm font-semibold text-raku-vermilion">{feedError}</p>
          <p className="text-xs text-raku-muted">
            Hãy đảm bảo Cloudflare Worker đang chạy ở cổng 8787 (`npm run dev:worker`) khi test local.
          </p>
          <button
            type="button"
            onClick={() => void loadFeed(true)}
            className="raku-btn-secondary mx-auto"
          >
            Thử tải lại
          </button>
        </div>
      ) : feedItems.length === 0 ? (
        <div className="raku-card p-8 text-center text-sm text-raku-muted">
          Chưa có bài viết nào trong chuyên mục này.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {feedItems.map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={isLoadingArticle}
              onClick={() => void handleOpenFeedItem(item)}
              className="raku-card group flex flex-col justify-between gap-3 p-4 text-left transition-all hover:border-raku-accent hover:shadow-sm disabled:opacity-70"
            >
              <div className="flex items-start gap-3">
                {item.imageUrl && (
                  <img
                    src={item.imageUrl}
                    alt=""
                    loading="lazy"
                    className="h-20 w-24 shrink-0 rounded-lg border border-raku-line object-cover"
                  />
                )}
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-raku-muted">
                    <span className="rounded bg-raku-accent-soft px-1.5 py-0.5 font-semibold text-raku-accent">
                      {item.mediaName}
                    </span>
                    {item.publishedAt && <span>{formatNewsTime(item.publishedAt)}</span>}
                  </div>
                  <h3 className="line-clamp-2 font-jp text-[15px] font-bold leading-snug text-raku-ink group-hover:text-raku-accent">
                    {item.title}
                  </h3>
                  {item.summary && (
                    <p className="line-clamp-2 font-jp text-xs leading-relaxed text-raku-muted">
                      {item.summary}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-raku-line/60 pt-2 text-xs font-semibold text-raku-accent">
                <span className="inline-flex items-center gap-1">
                  <BookOpen className="h-3.5 w-3.5" />
                  {item.isFlashOnly ? 'Đọc tin nhanh & tra từ' : 'Đọc bài ngắn & tra từ'}
                </span>
                {item.source === 'matcha' && (
                  <span className="rounded-full bg-raku-subtle px-2 py-0.5 text-[10px] font-medium text-raku-muted">
                    Furigana
                  </span>
                )}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
