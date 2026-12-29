import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  BookOpen,
  ClipboardPaste,
  ExternalLink,
  Eye,
  EyeOff,
  Newspaper,
  RefreshCw,
  Search,
  Sparkles,
  Square,
  Volume2
} from 'lucide-react-native';
import type { SavedPhraseCandidate } from '@raku/core';
import { useRakuTheme } from '@/providers/ThemeProvider';
import { useStudy } from '@/providers/StudyProvider';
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
} from '@/services/newsApi';
import { speakJapanese, stopJapaneseSpeech } from '@/services/speech';
import { hapticSelect, hapticTap } from '@/services/haptics';
import { NewsWordLookupSheet } from '@/components/NewsWordLookupSheet';
import { KanjiBottomSheet } from '@/components/KanjiBottomSheet';

import { readerSources, newsSentences, feedNotice, type createNewsReader } from '@raku/core';

function TranslateSentence({ text, accent }: { text: string; accent: string }) {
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
  return <View>
    <Pressable accessibilityRole="button" disabled={busy} onPress={toggle}
      style={{ alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' }}>
      <Text style={{color: accent, fontWeight: '600'}}>{label}</Text>
    </Pressable>
    {result || error ? <Text selectable accessibilityLiveRegion="polite"
      style={{color: accent, lineHeight: 22, paddingBottom: 8}}>{result || error}</Text> : null}
  </View>;
}

type NewsTab = NewsSourceId | 'custom';

const SAMPLE_CUSTOM_TEXT = `東京の桜が平年より早く開花し、週末は多くの花見客でにぎわいました。
気象庁によると、暖かい日が続いたことが影響しているということです。
来週にかけて満開を迎える見込みで、各地の公園ではライトアップも行われます。`;

const FONT_SIZES = [16, 18, 21] as const;
const LINE_HEIGHTS = [30, 34, 38] as const;

export default function NewsScreen() {
  const { colors, typography } = useRakuTheme();
  const { decks, customKanjiMap, addPhraseToDeck } = useStudy();

  const [sourceTab, setSourceTab] = useState<NewsTab>('yahoo');
  const [yahooCategory, setYahooCategory] = useState('top-picks');
  const [nhkCategory, setNhkCategory] = useState('cat0');

  const [feedItems, setFeedItems] = useState<NewsFeedItem[]>([]);
  const [isLoadingFeed, setIsLoadingFeed] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [feedError, setFeedError] = useState<string | null>(null);

  const [activeArticle, setActiveArticle] = useState<NewsArticleDetail | null>(null);
  const [isLoadingArticle, setIsLoadingArticle] = useState(false);
  const [articleError, setArticleError] = useState<string | null>(null);

  const [showFurigana, setShowFurigana] = useState(true);
  const [fontScaleIdx, setFontScaleIdx] = useState(1);
  const [isSpeakingAll, setIsSpeakingAll] = useState(false);

  // Dictionary lookup sheet state
  const [lookupVisible, setLookupVisible] = useState(false);
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupContext, setLookupContext] = useState('');
  const [lookupEntries, setLookupEntries] = useState<DictEntry[]>([]);
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [selectedDeckId, setSelectedDeckId] = useState('deck_news_reading');
  const [selectedKanjiChar, setSelectedKanjiChar] = useState<string | null>(null);

  // Custom paste state
  const [customTitle, setCustomTitle] = useState('');
  const [customText, setCustomText] = useState('');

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
      if (forceRefresh) {
        setIsRefreshing(true);
      } else {
        setIsLoadingFeed(true);
      }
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
        if (requestId === feedSeq.current) setIsRefreshing(false);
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

    hapticTap();
    const seq = ++lookupSeqRef.current;
    lookupRequest.current?.abort();
    const controller = new AbortController();
    lookupRequest.current = controller;
    setLookupQuery(clean);
    setLookupEntries([]);
    setLookupContext(paragraphText?.trim() || '');
    setLookupVisible(true);
    setIsLookingUp(true);
    setLookupError(null);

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
    hapticSelect();
    stopJapaneseSpeech();
    setIsSpeakingAll(false);
    setArticleError(null);
    setLookupQuery('');
    setLookupEntries([]);
    setLookupContext('');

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
    hapticSelect();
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
    hapticTap();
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
      rate: 0.9,
      onDone: () => setIsSpeakingAll(false)
    });
  };

  const handleSaveWord = (phrase: SavedPhraseCandidate, deckId: string): boolean => {
    const id = addPhraseToDeck(phrase, deckId);
    if (!id) {
      Alert.alert('Đã có trong bộ thẻ', `Từ "${phrase.surface}" đã tồn tại trong bộ thẻ này.`);
      return false;
    }
    return true;
  };

  const totalCharCount = useMemo(() => {
    if (!activeArticle) return 0;
    return activeArticle.paragraphs.reduce((acc, p) => acc + p.text.length, activeArticle.title.length);
  }, [activeArticle]);

  const fontSize = FONT_SIZES[fontScaleIdx] ?? 18;
  const lineHeight = LINE_HEIGHTS[fontScaleIdx] ?? 34;

  const renderInteractiveText = (text: string, paragraphText: string, extraStyle?: object) => {
    const tokens = segmentJapaneseText(text);
    return (
      <Text
        style={[
          {
            color: colors.ink,
            fontFamily: typography.fontFamily.jpNative.regular,
            fontSize,
            lineHeight
          },
          extraStyle
        ]}
      >
        {tokens.map((tok, idx) => {
          if (!tok.lookupable) {
            return <Text key={idx}>{tok.text}</Text>;
          }
          const isSelected = lookupQuery === tok.text;
          return (
            <Text
              key={idx}
              onPress={() => void runWordLookup(tok.text, paragraphText)}
              style={
                isSelected
                  ? {
                      color: colors.accent,
                      backgroundColor: colors.accentSoft,
                      textDecorationLine: 'underline'
                    }
                  : undefined
              }
            >
              {tok.text}
            </Text>
          );
        })}
      </Text>
    );
  };

  const renderRubyParagraph = (segments: RubySegment[], paragraphText: string) => {

    return (
      <View style={styles.rubyWrap}>
        {segments.map((seg, idx) => {
          if (seg.furigana) {
            const isSelected = lookupQuery === seg.text;
            return (
              <Pressable
                key={`rb_${idx}`}
                onPress={() => void runWordLookup(seg.text, paragraphText, seg.lemma)}
                style={[
                  styles.rubyBlock,
                  isSelected && { backgroundColor: colors.accentSoft, borderRadius: 6 }
                ]}
              >
                {showFurigana && <Text
                  style={[
                    styles.rubyRt,
                    { color: colors.muted, fontFamily: typography.fontFamily.jpNative.regular }
                  ]}
                >
                  {seg.furigana}
                </Text>}
                <Text
                  style={[
                    styles.rubyBase,
                    {
                      color: isSelected ? colors.accent : colors.ink,
                      fontFamily: typography.fontFamily.jpNative.medium,
                      fontSize
                    }
                  ]}
                >
                  {seg.text}
                </Text>
              </Pressable>
            );
          }
          const tokens = segmentJapaneseText(seg.text);
          return tokens.map((tok, tIdx) => (
            <Pressable
              key={`pl_${idx}_${tIdx}`}
              disabled={!tok.lookupable}
              onPress={() => void runWordLookup(tok.text, paragraphText)}
              style={styles.plainRubyAligned}
            >
              <Text
                style={[
                  styles.rubyBase,
                  {
                    color: lookupQuery === tok.text ? colors.accent : colors.ink,
                    fontFamily: typography.fontFamily.jpNative.regular,
                    fontSize
                  }
                ]}
              >
                {tok.text}
              </Text>
            </Pressable>
          ));
        })}
      </View>
    );
  };

  // ==================== READER VIEW ====================
  if (activeArticle) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas }]} edges={['top']}>
        {/* Reader Toolbar */}
        <View
          style={[
            styles.readerToolbar,
            { backgroundColor: colors.surface, borderBottomColor: colors.line }
          ]}
        >
          <Pressable
            onPress={() => {
              hapticSelect();
              stopJapaneseSpeech();
              setIsSpeakingAll(false);
              lookupSeqRef.current++;
              lookupRequest.current?.abort();
              setIsLookingUp(false);
              setActiveArticle(null);
              setLookupVisible(false);
            }}
            style={styles.backBtn}
          >
            <ArrowLeft size={18} color={colors.ink} />
            <Text
              style={[
                styles.backBtnText,
                { color: colors.ink, fontFamily: typography.fontFamily.viNative.bold }
              ]}
            >
              Tin tức
            </Text>
          </Pressable>

          <View style={styles.toolbarActions}>
            {(annotate || activeArticle.hasFurigana) && (
              <Pressable
                onPress={() => {
                  hapticSelect();
                  setShowFurigana((v) => !v);
                }}
                style={[
                  styles.toolChip,
                  {
                    backgroundColor: showFurigana ? colors.accentSoft : colors.canvas,
                    borderColor: showFurigana ? colors.accent : colors.line
                  }
                ]}
              >
                {showFurigana ? (
                  <Eye size={14} color={colors.accent} />
                ) : (
                  <EyeOff size={14} color={colors.muted} />
                )}
                <Text
                  style={[
                    styles.toolChipText,
                    {
                      color: showFurigana ? colors.accent : colors.muted,
                      fontFamily: typography.fontFamily.viNative.bold
                    }
                  ]}
                >
                  Ruby
                </Text>
              </Pressable>
            )}

            <Pressable
              onPress={() => {
                hapticSelect();
                setFontScaleIdx((i) => (i + 1) % FONT_SIZES.length);
              }}
              style={[
                styles.toolChip,
                { backgroundColor: colors.canvas, borderColor: colors.line }
              ]}
            >
              <Text
                style={[
                  styles.toolChipText,
                  { color: colors.ink, fontFamily: typography.fontFamily.viNative.bold }
                ]}
              >
                {fontScaleIdx === 0 ? 'A-' : fontScaleIdx === 1 ? 'A' : 'A+'}
              </Text>
            </Pressable>

            <Pressable
              onPress={handleToggleSpeakAll}
              style={[
                styles.toolChip,
                {
                  backgroundColor: isSpeakingAll ? colors.signalSoft : colors.canvas,
                  borderColor: isSpeakingAll ? colors.signal : colors.line
                }
              ]}
            >
              {isSpeakingAll ? (
                <Square size={13} color={colors.signal} />
              ) : (
                <Volume2 size={14} color={colors.accent} />
              )}
              <Text
                style={[
                  styles.toolChipText,
                  {
                    color: isSpeakingAll ? colors.signal : colors.ink,
                    fontFamily: typography.fontFamily.viNative.bold
                  }
                ]}
              >
                {isSpeakingAll ? 'Dừng' : 'Nghe'}
              </Text>
            </Pressable>

            {activeArticle.url && (
              <Pressable
                onPress={() => void Linking.openURL(activeArticle.url!)}
                style={[
                  styles.toolChip,
                  { backgroundColor: colors.canvas, borderColor: colors.line }
                ]}
                accessibilityLabel="Mở bài gốc"
              >
                <ExternalLink size={14} color={colors.muted} />
              </Pressable>
            )}
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.readerContent} showsVerticalScrollIndicator={false}>
          <View
            style={[
              styles.articleCard,
              { backgroundColor: colors.surface, borderColor: colors.line }
            ]}
          >
            {/* Meta */}
            <View style={styles.metaLine}>
              <View style={[styles.sourcePill, { backgroundColor: colors.accentSoft }]}>
                <Text
                  style={[
                    styles.sourcePillText,
                    { color: colors.accent, fontFamily: typography.fontFamily.viNative.bold }
                  ]}
                >
                  {activeArticle.mediaName || activeArticle.source.toUpperCase()}
                </Text>
              </View>
              {activeArticle.publishedAt ? (
                <Text
                  style={[
                    styles.metaTime,
                    { color: colors.muted, fontFamily: typography.fontFamily.viNative.regular }
                  ]}
                >
                  {formatNewsTime(activeArticle.publishedAt)} · ~{totalCharCount} chữ
                </Text>
              ) : (
                <Text
                  style={[
                    styles.metaTime,
                    { color: colors.muted, fontFamily: typography.fontFamily.viNative.regular }
                  ]}
                >
                  ~{totalCharCount} chữ
                </Text>
              )}
            </View>

            {/* Title */}
            {titleParts?.length ? renderRubyParagraph(titleParts, activeArticle.title) : renderInteractiveText(activeArticle.title, activeArticle.title, {
              fontFamily: typography.fontFamily.jpNative.bold,
              fontSize: 21,
              lineHeight: 32
            })}

            <TranslateSentence text={activeArticle.title} accent={colors.accent} />
            {!annotate && <Text style={{color: colors.muted}} onPress={() => setRetry(n => n + 1)}>
              {dictionaryError ? 'Chưa tải được furigana · Thử lại' : 'Đang tải từ điển furigana…'}
            </Text>}
            {/* Tip */}
            <View
              style={[
                styles.tipBox,
                { backgroundColor: colors.canvas, borderColor: colors.line }
              ]}
            >
              <Text
                style={[
                  styles.tipText,
                  { color: colors.muted, fontFamily: typography.fontFamily.viNative.regular }
                ]}
              >
                Chạm vào bất kỳ từ nào để tra nghĩa tiếng Việt ngay (0 AI token) và lưu vào FSRS.
              </Text>
            </View>

            {activeArticle.imageUrl ? (
              <Image
                source={{ uri: activeArticle.imageUrl }}
                style={[styles.heroImage, { borderColor: colors.line }]}
                resizeMode="cover"
              />
            ) : null}

            {/* Paragraphs */}
            <View style={styles.paragraphsWrap}>
              {sentences.map((para, idx) => (
                <View key={idx} style={styles.paragraphRow}>
                  <View style={{ flex: 1 }}>
                    {para.segments && para.segments.length > 0
                      ? renderRubyParagraph(para.segments, para.text)
                      : renderInteractiveText(para.text, para.text)}
                    <TranslateSentence text={para.text} accent={colors.accent} />
                  </View>
                  <Pressable
                    onPress={() => {
                      hapticTap();
                      setIsSpeakingAll(false);
                      speakJapanese(para.text, { rate: 0.9 });
                    }}
                    style={styles.paraSpeakBtn}
                    accessibilityLabel="Nghe đọc đoạn này"
                  >
                    <Volume2 size={15} color={colors.muted} />
                  </Pressable>
                </View>
              ))}
            </View>

            {activeArticle.truncated && activeArticle.url ? (
              <Pressable
                onPress={() => void Linking.openURL(activeArticle.url!)}
                style={[
                  styles.sourceFooter,
                  { backgroundColor: colors.subtle, borderColor: colors.line }
                ]}
              >
                <Text
                  style={[
                    styles.sourceFooterText,
                    { color: colors.muted, fontFamily: typography.fontFamily.viNative.regular }
                  ]}
                >
                  {activeArticle.source !== 'yahoo' && activeArticle.source !== 'matcha'
                    ? 'Tin RSS · Mở toàn văn trên trang gốc.'
                    : 'Bài đã được rút gọn để đọc nhanh. Chạm để đọc toàn văn trên trang gốc.'}
                </Text>
                <ExternalLink size={15} color={colors.accent} />
              </Pressable>
            ) : null}
          </View>
        </ScrollView>

        {/* Floating lookup FAB */}
        <Pressable
          onPress={() => {
            hapticSelect();
            setLookupVisible(true);
          }}
          style={[styles.fab, { backgroundColor: colors.accent }]}
        >
          <Search size={16} color={colors.onAccent} />
          <Text
            style={[
              styles.fabText,
              { color: colors.onAccent, fontFamily: typography.fontFamily.viNative.bold }
            ]}
          >
            {lookupQuery ? `Tra: ${lookupQuery}` : 'Tra từ'}
          </Text>
        </Pressable>

        <NewsWordLookupSheet
          visible={lookupVisible}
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
          onSelectKanji={(ch) => {
            setLookupVisible(false);
            setSelectedKanjiChar(ch);
          }}
          onSaveWord={handleSaveWord}
          onClose={() => setLookupVisible(false)}
        />

        <KanjiBottomSheet char={selectedKanjiChar} onClose={() => setSelectedKanjiChar(null)} />
      </SafeAreaView>
    );
  }

  // ==================== FEED VIEW ====================
  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.canvas }]} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.feedContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          sourceTab !== 'custom' ? (
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => void loadFeed(true)}
              tintColor={colors.accent}
            />
          ) : undefined
        }
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <View style={styles.headerTitleRow}>
              <Newspaper size={20} color={colors.accent} />
              <Text
                style={[
                  styles.screenTitle,
                  { color: colors.ink, fontFamily: typography.fontFamily.viNative.bold }
                ]}
              >
                Đọc báo tiếng Nhật
              </Text>
            </View>
            <Text
              style={[
                styles.screenSubtitle,
                { color: colors.muted, fontFamily: typography.fontFamily.viNative.regular }
              ]}
            >
              Tin ngắn mỗi ngày · chạm từ tra nhanh 0 AI token · lưu thẳng vào FSRS.
            </Text>
          </View>
          {sourceTab !== 'custom' && (
            <Pressable
              onPress={() => {
                hapticTap();
                void loadFeed(true);
              }}
              style={[
                styles.refreshBtn,
                { backgroundColor: colors.surface, borderColor: colors.line }
              ]}
              accessibilityLabel="Làm mới tin"
            >
              <RefreshCw size={16} color={colors.accent} />
            </Pressable>
          )}
        </View>

        {/* Source tabs */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.sourceTabsRow}
        >
          {(
            [
              { id: 'yahoo', label: 'Yahoo! News', desc: 'Tin ngắn 3–7 đoạn' },
              { id: 'nhk', label: 'NHK ONE', desc: 'RSS 1–2 câu' },
              ...readerSources,
              { id: 'matcha', label: 'MATCHA Easy', desc: 'Kho bài dễ' },
              { id: 'custom', label: 'Dán bài đọc', desc: 'Copy & tra ngay' }
            ] as const
          ).map((tab) => {
            const active = sourceTab === tab.id;
            return (
              <Pressable
                key={tab.id}
                onPress={() => {
                  hapticSelect();
                  setSourceTab(tab.id);
                  setArticleError(null);
                }}
                style={[
                  styles.sourceTabCard,
                  {
                    backgroundColor: active ? colors.accentSoft : colors.surface,
                    borderColor: active ? colors.accent : colors.line
                  }
                ]}
              >
                <Text
                  style={[
                    styles.sourceTabLabel,
                    {
                      color: active ? colors.accent : colors.ink,
                      fontFamily: typography.fontFamily.viNative.bold
                    }
                  ]}
                >
                  {tab.label}
                </Text>
                <Text
                  style={[
                    styles.sourceTabDesc,
                    {
                      color: active ? colors.accent : colors.muted,
                      fontFamily: typography.fontFamily.viNative.regular
                    }
                  ]}
                >
                  {tab.desc}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {sourceTab !== 'custom' && !isLoadingFeed && notice ? <Text style={{color: colors.muted, padding: 12}}>{notice}</Text> : null}
        {/* Category pills */}
        {sourceTab === 'yahoo' && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.catRow}
          >
            {YAHOO_CATEGORIES.map((cat) => {
              const active = yahooCategory === cat.id;
              return (
                <Pressable
                  key={cat.id}
                  onPress={() => {
                    hapticSelect();
                    setYahooCategory(cat.id);
                  }}
                  style={[
                    styles.catPill,
                    {
                      backgroundColor: active ? colors.accent : colors.surface,
                      borderColor: active ? colors.accent : colors.line
                    }
                  ]}
                >
                  <Text
                    style={[
                      styles.catPillText,
                      {
                        color: active ? colors.onAccent : colors.muted,
                        fontFamily: typography.fontFamily.viNative.bold
                      }
                    ]}
                  >
                    {cat.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        {sourceTab === 'nhk' && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.catRow}
          >
            {NHK_CATEGORIES.map((cat) => {
              const active = nhkCategory === cat.id;
              return (
                <Pressable
                  key={cat.id}
                  onPress={() => {
                    hapticSelect();
                    setNhkCategory(cat.id);
                  }}
                  style={[
                    styles.catPill,
                    {
                      backgroundColor: active ? colors.accent : colors.surface,
                      borderColor: active ? colors.accent : colors.line
                    }
                  ]}
                >
                  <Text
                    style={[
                      styles.catPillText,
                      {
                        color: active ? colors.onAccent : colors.muted,
                        fontFamily: typography.fontFamily.viNative.bold
                      }
                    ]}
                  >
                    {cat.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        {/* Loading / error article banner */}
        {isLoadingArticle && (
          <View
            style={[
              styles.banner,
              { backgroundColor: colors.accentSoft, borderColor: colors.accent }
            ]}
          >
            <ActivityIndicator size="small" color={colors.accent} />
            <Text
              style={[
                styles.bannerText,
                { color: colors.accent, fontFamily: typography.fontFamily.viNative.bold }
              ]}
            >
              Đang tải nội dung bài báo...
            </Text>
          </View>
        )}

        {articleError && (
          <View
            style={[
              styles.banner,
              { backgroundColor: colors.signalSoft, borderColor: colors.signal }
            ]}
          >
            <Text
              style={[
                styles.bannerText,
                { color: colors.signal, fontFamily: typography.fontFamily.viNative.medium }
              ]}
            >
              {articleError}
            </Text>
          </View>
        )}

        {/* Custom paste view */}
        {sourceTab === 'custom' ? (
          <View
            style={[
              styles.customCard,
              { backgroundColor: colors.surface, borderColor: colors.line }
            ]}
          >
            <View style={styles.customHeader}>
              <View style={styles.customTitleRow}>
                <ClipboardPaste size={17} color={colors.accent} />
                <Text
                  style={[
                    styles.customTitle,
                    { color: colors.ink, fontFamily: typography.fontFamily.viNative.bold }
                  ]}
                >
                  Dán đoạn báo tiếng Nhật
                </Text>
              </View>
              <Pressable
                onPress={() => {
                  hapticTap();
                  setCustomTitle('東京の桜が開花（Mẫu thử）');
                  setCustomText(SAMPLE_CUSTOM_TEXT);
                }}
                style={[
                  styles.sampleBtn,
                  { backgroundColor: colors.canvas, borderColor: colors.line }
                ]}
              >
                <Sparkles size={13} color={colors.accent} />
                <Text
                  style={[
                    styles.sampleBtnText,
                    { color: colors.accent, fontFamily: typography.fontFamily.viNative.bold }
                  ]}
                >
                  Mẫu thử
                </Text>
              </Pressable>
            </View>

            <TextInput
              value={customTitle}
              onChangeText={setCustomTitle}
              placeholder="Tiêu đề bài đọc (không bắt buộc)..."
              placeholderTextColor={colors.muted}
              style={[
                styles.inputBox,
                {
                  backgroundColor: colors.canvas,
                  borderColor: colors.lineStrong,
                  color: colors.ink,
                  fontFamily: typography.fontFamily.jpNative.regular
                }
              ]}
            />

            <TextInput
              value={customText}
              onChangeText={setCustomText}
              multiline
              textAlignVertical="top"
              placeholder="Dán nội dung bài báo NHK, đoạn hội thoại hoặc truyện tiếng Nhật..."
              placeholderTextColor={colors.muted}
              style={[
                styles.textArea,
                {
                  backgroundColor: colors.canvas,
                  borderColor: colors.lineStrong,
                  color: colors.ink,
                  fontFamily: typography.fontFamily.jpNative.regular
                }
              ]}
            />

            <Pressable
              disabled={!customText.trim()}
              onPress={handleOpenCustomArticle}
              style={[
                styles.primaryBtn,
                {
                  backgroundColor: colors.accent,
                  opacity: customText.trim() ? 1 : 0.45
                }
              ]}
            >
              <BookOpen size={16} color={colors.onAccent} />
              <Text
                style={[
                  styles.primaryBtnText,
                  { color: colors.onAccent, fontFamily: typography.fontFamily.viNative.bold }
                ]}
              >
                Mở trình đọc & tra từ
              </Text>
            </Pressable>
          </View>
        ) : isLoadingFeed ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={colors.accent} />
            <Text
              style={[
                styles.loadingText,
                { color: colors.muted, fontFamily: typography.fontFamily.viNative.regular }
              ]}
            >
              Đang tải bản tin mới nhất...
            </Text>
          </View>
        ) : feedError ? (
          <View
            style={[
              styles.errorCard,
              { backgroundColor: colors.surface, borderColor: colors.line }
            ]}
          >
            <Text
              style={[
                styles.errorTitle,
                { color: colors.signal, fontFamily: typography.fontFamily.viNative.bold }
              ]}
            >
              {feedError}
            </Text>
            <Pressable
              onPress={() => void loadFeed(true)}
              style={[styles.retryBtn, { borderColor: colors.accent }]}
            >
              <Text
                style={[
                  styles.retryBtnText,
                  { color: colors.accent, fontFamily: typography.fontFamily.viNative.bold }
                ]}
              >
                Thử tải lại
              </Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.feedList}>
            {feedItems.map((item) => (
              <Pressable
                key={item.id}
                disabled={isLoadingArticle}
                onPress={() => void handleOpenFeedItem(item)}
                style={[
                  styles.feedCard,
                  { backgroundColor: colors.surface, borderColor: colors.line }
                ]}
              >
                <View style={styles.feedCardTop}>
                  {item.imageUrl ? (
                    <Image
                      source={{ uri: item.imageUrl }}
                      style={[styles.thumb, { borderColor: colors.line }]}
                      resizeMode="cover"
                    />
                  ) : null}
                  <View style={{ flex: 1, gap: 4 }}>
                    <View style={styles.cardMetaRow}>
                      <View style={[styles.cardSourceTag, { backgroundColor: colors.accentSoft }]}>
                        <Text
                          style={[
                            styles.cardSourceText,
                            {
                              color: colors.accent,
                              fontFamily: typography.fontFamily.viNative.bold
                            }
                          ]}
                        >
                          {item.mediaName}
                        </Text>
                      </View>
                      {item.publishedAt ? (
                        <Text
                          style={[
                            styles.cardTime,
                            {
                              color: colors.muted,
                              fontFamily: typography.fontFamily.viNative.regular
                            }
                          ]}
                        >
                          {formatNewsTime(item.publishedAt)}
                        </Text>
                      ) : null}
                    </View>

                    <Text
                      numberOfLines={2}
                      style={[
                        styles.cardTitle,
                        { color: colors.ink, fontFamily: typography.fontFamily.jpNative.bold }
                      ]}
                    >
                      {item.title}
                    </Text>

                    {item.summary ? (
                      <Text
                        numberOfLines={2}
                        style={[
                          styles.cardSummary,
                          {
                            color: colors.muted,
                            fontFamily: typography.fontFamily.jpNative.regular
                          }
                        ]}
                      >
                        {item.summary}
                      </Text>
                    ) : null}
                  </View>
                </View>

                <View style={[styles.cardFooter, { borderTopColor: colors.line }]}>
                  <View style={styles.cardFooterLeft}>
                    <BookOpen size={13} color={colors.accent} />
                    <Text
                      style={[
                        styles.cardFooterText,
                        { color: colors.accent, fontFamily: typography.fontFamily.viNative.bold }
                      ]}
                    >
                      {item.isFlashOnly ? 'Đọc tin nhanh & tra từ' : 'Đọc bài ngắn & tra từ'}
                    </Text>
                  </View>
                  {item.source === 'matcha' && (
                    <View style={[styles.rubyPill, { backgroundColor: colors.subtle }]}>
                      <Text
                        style={[
                          styles.rubyPillText,
                          {
                            color: colors.muted,
                            fontFamily: typography.fontFamily.viNative.medium
                          }
                        ]}
                      >
                        Furigana
                      </Text>
                    </View>
                  )}
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1
  },
  feedContainer: {
    padding: 16,
    gap: 14,
    paddingBottom: 32
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  screenTitle: {
    fontSize: 20
  },
  screenSubtitle: {
    fontSize: 13,
    marginTop: 4,
    lineHeight: 19
  },
  refreshBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  sourceTabsRow: {
    gap: 8,
    paddingVertical: 2
  },
  sourceTabCard: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 8,
    minWidth: 118
  },
  sourceTabLabel: {
    fontSize: 13
  },
  sourceTabDesc: {
    fontSize: 11,
    marginTop: 2
  },
  catRow: {
    gap: 6
  },
  catPill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6
  },
  catPillText: {
    fontSize: 12
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11
  },
  bannerText: {
    fontSize: 13,
    flex: 1
  },
  customCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    gap: 12
  },
  customHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8
  },
  customTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7
  },
  customTitle: {
    fontSize: 15
  },
  sampleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5
  },
  sampleBtnText: {
    fontSize: 12
  },
  inputBox: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
    fontSize: 14
  },
  textArea: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    minHeight: 140,
    fontSize: 14,
    lineHeight: 22
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 46,
    borderRadius: 12
  },
  primaryBtnText: {
    fontSize: 14
  },
  loadingWrap: {
    paddingVertical: 48,
    alignItems: 'center',
    gap: 10
  },
  loadingText: {
    fontSize: 13
  },
  errorCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 20,
    alignItems: 'center',
    gap: 12
  },
  errorTitle: {
    fontSize: 14,
    textAlign: 'center'
  },
  retryBtn: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 8
  },
  retryBtnText: {
    fontSize: 13
  },
  feedList: {
    gap: 12
  },
  feedCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    gap: 10
  },
  feedCardTop: {
    flexDirection: 'row',
    gap: 12
  },
  thumb: {
    width: 82,
    height: 76,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth
  },
  cardMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6
  },
  cardSourceTag: {
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2
  },
  cardSourceText: {
    fontSize: 10
  },
  cardTime: {
    fontSize: 11
  },
  cardTitle: {
    fontSize: 15,
    lineHeight: 22
  },
  cardSummary: {
    fontSize: 12,
    lineHeight: 18
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 8
  },
  cardFooterLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  cardFooterText: {
    fontSize: 12
  },
  rubyPill: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2
  },
  rubyPillText: {
    fontSize: 10
  },
  readerToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
    paddingRight: 8
  },
  backBtnText: {
    fontSize: 14
  },
  toolbarActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  toolChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 9,
    height: 32
  },
  toolChipText: {
    fontSize: 12
  },
  readerContent: {
    padding: 14,
    paddingBottom: 92
  },
  articleCard: {
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
    gap: 14
  },
  metaLine: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8
  },
  sourcePill: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3
  },
  sourcePillText: {
    fontSize: 11
  },
  metaTime: {
    fontSize: 12
  },
  tipBox: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8
  },
  tipText: {
    fontSize: 12,
    lineHeight: 17
  },
  heroImage: {
    width: '100%',
    height: 190,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth
  },
  paragraphsWrap: {
    gap: 14
  },
  paragraphRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6
  },
  paraSpeakBtn: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4
  },
  rubyWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    rowGap: 6
  },
  rubyBlock: {
    alignItems: 'center',
    paddingHorizontal: 1
  },
  rubyRt: {
    fontSize: 10,
    lineHeight: 12
  },
  rubyBase: {
    lineHeight: 24
  },
  plainRubyAligned: {
    justifyContent: 'flex-end'
  },
  sourceFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12
  },
  sourceFooterText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17
  },
  fab: {
    position: 'absolute',
    right: 16,
    bottom: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: 16,
    height: 44,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 5
  },
  fabText: {
    fontSize: 13
  }
});
