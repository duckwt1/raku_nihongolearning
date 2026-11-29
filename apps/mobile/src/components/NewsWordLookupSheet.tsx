import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';
import { BookMarked, Check, Plus, Search, Volume2, X } from 'lucide-react-native';
import { getKanjiByChar, type Deck, type Kanji, type SavedPhraseCandidate } from '@raku/core';
import { useRakuTheme } from '@/providers/ThemeProvider';
import { extractKanjiFromText, type DictEntry } from '@/services/newsApi';
import { speakJapanese } from '@/services/speech';
import { hapticSelect, hapticSuccess, hapticTap } from '@/services/haptics';

interface NewsWordLookupSheetProps {
  visible: boolean;
  query: string;
  contextSentence: string;
  entries: DictEntry[];
  isLoading: boolean;
  error: string | null;
  decks: Deck[];
  selectedDeckId: string;
  onSelectDeckId: (deckId: string) => void;
  customKanjiMap?: ReadonlyMap<string, Kanji>;
  onSearchWord: (nextQuery: string) => void;
  onSelectKanji: (char: string) => void;
  onSaveWord: (phrase: SavedPhraseCandidate, deckId: string) => boolean;
  onClose: () => void;
}

export function NewsWordLookupSheet({
  visible,
  query,
  contextSentence,
  entries,
  isLoading,
  error,
  decks,
  selectedDeckId,
  onSelectDeckId,
  customKanjiMap,
  onSearchWord,
  onSelectKanji,
  onSaveWord,
  onClose
}: NewsWordLookupSheetProps) {
  const { colors, typography } = useRakuTheme();
  const [inputValue, setInputValue] = useState(query);
  const [savedWords, setSavedWords] = useState<Set<string>>(() => new Set());
  const [showDeckPicker, setShowDeckPicker] = useState(false);

  useEffect(() => {
    setInputValue(query);
  }, [query]);

  const wordDecks = decks.filter((d) => d.cardType === 'word');
  const activeDeckName =
    selectedDeckId === 'deck_news_reading'
      ? 'Từ vựng Đọc báo'
      : wordDecks.find((d) => d.id === selectedDeckId)?.name || 'Từ vựng Đọc báo';

  const kanjiChars = extractKanjiFromText([query, entries[0]?.word || ''].join(''));

  const handleSearchSubmit = () => {
    const trimmed = inputValue.trim();
    if (!trimmed) return;
    hapticTap();
    onSearchWord(trimmed);
  };

  const handleSaveEntry = (entry: DictEntry) => {
    const ok = onSaveWord(
      {
        surface: entry.word,
        reading: entry.reading || entry.word,
        meaningVi: entry.shortMeaning,
        exampleJp: contextSentence || entry.senses[0]?.examples[0]?.jp || '',
        exampleVi: entry.senses[0]?.examples[0]?.vi || ''
      },
      selectedDeckId
    );
    if (ok) {
      hapticSuccess();
      setSavedWords((prev) => {
        const next = new Set(prev);
        next.add(entry.word);
        return next;
      });
    } else {
      hapticSelect();
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[
            styles.sheet,
            { backgroundColor: colors.surface, borderTopColor: colors.line }
          ]}
          onPress={(e) => e.stopPropagation()}
        >
          {/* Grab handle */}
          <View style={styles.handleWrap}>
            <View style={[styles.handle, { backgroundColor: colors.lineStrong }]} />
          </View>

          {/* Header */}
          <View style={[styles.header, { borderBottomColor: colors.line }]}>
            <View style={styles.headerTopRow}>
              <View style={styles.titleRow}>
                <BookMarked size={17} color={colors.accent} />
                <Text
                  style={[
                    styles.title,
                    { color: colors.ink, fontFamily: typography.fontFamily.viNative.bold }
                  ]}
                >
                  Tra từ điển nhanh
                </Text>
                <View style={[styles.zeroBadge, { backgroundColor: colors.accentSoft }]}>
                  <Text
                    style={[
                      styles.zeroBadgeText,
                      { color: colors.accent, fontFamily: typography.fontFamily.viNative.bold }
                    ]}
                  >
                    0 AI token
                  </Text>
                </View>
              </View>
              <Pressable onPress={onClose} style={styles.closeBtn} accessibilityLabel="Đóng">
                <X size={20} color={colors.muted} />
              </Pressable>
            </View>

            {/* Manual search input */}
            <View style={styles.searchRow}>
              <View
                style={[
                  styles.searchBox,
                  { backgroundColor: colors.canvas, borderColor: colors.lineStrong }
                ]}
              >
                <Search size={15} color={colors.muted} />
                <TextInput
                  value={inputValue}
                  onChangeText={setInputValue}
                  onSubmitEditing={handleSearchSubmit}
                  returnKeyType="search"
                  placeholder="Chạm từ trong bài hoặc nhập..."
                  placeholderTextColor={colors.muted}
                  style={[
                    styles.searchInput,
                    { color: colors.ink, fontFamily: typography.fontFamily.jpNative.regular }
                  ]}
                />
              </View>
              <Pressable
                onPress={handleSearchSubmit}
                style={[styles.searchBtn, { backgroundColor: colors.accent }]}
              >
                <Text
                  style={[
                    styles.searchBtnText,
                    { color: colors.onAccent, fontFamily: typography.fontFamily.viNative.bold }
                  ]}
                >
                  Tra
                </Text>
              </Pressable>
            </View>

            {/* Target deck selector */}
            <View style={styles.deckRow}>
              <Text
                style={[
                  styles.deckLabel,
                  { color: colors.muted, fontFamily: typography.fontFamily.viNative.regular }
                ]}
              >
                Lưu vào:
              </Text>
              <Pressable
                onPress={() => {
                  hapticSelect();
                  setShowDeckPicker((v) => !v);
                }}
                style={[
                  styles.deckChip,
                  { backgroundColor: colors.canvas, borderColor: colors.line }
                ]}
              >
                <Text
                  numberOfLines={1}
                  style={[
                    styles.deckChipText,
                    { color: colors.ink, fontFamily: typography.fontFamily.viNative.medium }
                  ]}
                >
                  {activeDeckName} ▾
                </Text>
              </Pressable>
            </View>

            {showDeckPicker && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.deckPickerList}
              >
                <Pressable
                  onPress={() => {
                    onSelectDeckId('deck_news_reading');
                    setShowDeckPicker(false);
                  }}
                  style={[
                    styles.deckOption,
                    {
                      backgroundColor:
                        selectedDeckId === 'deck_news_reading' ? colors.accent : colors.subtle,
                      borderColor:
                        selectedDeckId === 'deck_news_reading' ? colors.accent : colors.line
                    }
                  ]}
                >
                  <Text
                    style={[
                      styles.deckOptionText,
                      {
                        color:
                          selectedDeckId === 'deck_news_reading' ? colors.onAccent : colors.ink,
                        fontFamily: typography.fontFamily.viNative.medium
                      }
                    ]}
                  >
                    Từ vựng Đọc báo
                  </Text>
                </Pressable>
                {wordDecks
                  .filter((d) => d.id !== 'deck_news_reading')
                  .map((deck) => {
                    const active = selectedDeckId === deck.id;
                    return (
                      <Pressable
                        key={deck.id}
                        onPress={() => {
                          onSelectDeckId(deck.id);
                          setShowDeckPicker(false);
                        }}
                        style={[
                          styles.deckOption,
                          {
                            backgroundColor: active ? colors.accent : colors.subtle,
                            borderColor: active ? colors.accent : colors.line
                          }
                        ]}
                      >
                        <Text
                          style={[
                            styles.deckOptionText,
                            {
                              color: active ? colors.onAccent : colors.ink,
                              fontFamily: typography.fontFamily.viNative.medium
                            }
                          ]}
                        >
                          {deck.name}
                        </Text>
                      </Pressable>
                    );
                  })}
              </ScrollView>
            )}
          </View>

          {/* Content */}
          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            {/* Kanji strip */}
            {kanjiChars.length > 0 && (
              <View style={styles.sectionBlock}>
                <Text
                  style={[
                    styles.sectionLabel,
                    { color: colors.muted, fontFamily: typography.fontFamily.viNative.bold }
                  ]}
                >
                  CHỮ HÁN TRONG TỪ (CHẠM ĐỂ XEM)
                </Text>
                <View style={styles.kanjiStrip}>
                  {kanjiChars.map((ch) => {
                    const k = getKanjiByChar(ch, customKanjiMap);
                    return (
                      <Pressable
                        key={ch}
                        onPress={() => {
                          hapticTap();
                          onSelectKanji(ch);
                        }}
                        style={[
                          styles.kanjiPill,
                          { backgroundColor: colors.canvas, borderColor: colors.line }
                        ]}
                      >
                        <Text
                          style={[
                            styles.kanjiChar,
                            { color: colors.ink, fontFamily: typography.fontFamily.jpNative.bold }
                          ]}
                        >
                          {ch}
                        </Text>
                        {k?.hanViet[0] ? (
                          <Text
                            style={[
                              styles.kanjiHv,
                              {
                                color: colors.accent,
                                fontFamily: typography.fontFamily.viNative.bold
                              }
                            ]}
                          >
                            {k.hanViet[0]}
                          </Text>
                        ) : null}
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            )}

            {isLoading && (
              <View style={styles.centerBox}>
                <ActivityIndicator color={colors.accent} />
                <Text
                  style={[
                    styles.centerText,
                    { color: colors.muted, fontFamily: typography.fontFamily.viNative.regular }
                  ]}
                >
                  Đang tra từ “{query}”...
                </Text>
              </View>
            )}

            {!isLoading && error && (
              <View
                style={[
                  styles.errorBox,
                  { backgroundColor: colors.signalSoft, borderColor: colors.signal }
                ]}
              >
                <Text
                  style={[
                    styles.errorText,
                    { color: colors.signal, fontFamily: typography.fontFamily.viNative.medium }
                  ]}
                >
                  {error}
                </Text>
              </View>
            )}

            {!isLoading && !error && query.length > 0 && entries.length === 0 && (
              <View
                style={[
                  styles.emptyBox,
                  { backgroundColor: colors.canvas, borderColor: colors.line }
                ]}
              >
                <Text
                  style={[
                    styles.emptyTitle,
                    { color: colors.ink, fontFamily: typography.fontFamily.viNative.bold }
                  ]}
                >
                  Chưa tìm thấy từ “{query}”
                </Text>
                <Text
                  style={[
                    styles.emptyDesc,
                    { color: colors.muted, fontFamily: typography.fontFamily.viNative.regular }
                  ]}
                >
                  Thử chỉnh lại từ khóa ở ô phía trên hoặc chạm vào từng chữ Hán.
                </Text>
              </View>
            )}

            {!isLoading &&
              entries.map((entry, idx) => {
                const isSaved = savedWords.has(entry.word);
                return (
                  <View
                    key={`${entry.source}_${entry.word}_${entry.reading}_${idx}`}
                    style={[
                      styles.entryCard,
                      { backgroundColor: colors.canvas, borderColor: colors.line }
                    ]}
                  >
                    <View style={styles.entryHeader}>
                      <View style={{ flex: 1 }}>
                        <View style={styles.wordLine}>
                          <Text
                            style={[
                              styles.entryWord,
                              {
                                color: colors.ink,
                                fontFamily: typography.fontFamily.jpNative.bold
                              }
                            ]}
                          >
                            {entry.word}
                          </Text>
                          {entry.reading && entry.reading !== entry.word ? (
                            <Text
                              style={[
                                styles.entryReading,
                                {
                                  color: colors.muted,
                                  fontFamily: typography.fontFamily.jpNative.regular
                                }
                              ]}
                            >
                              【{entry.reading}】
                            </Text>
                          ) : null}
                        </View>

                        <View style={styles.metaRow}>
                          {entry.hanViet ? (
                            <View style={[styles.hvBadge, { backgroundColor: colors.accentSoft }]}>
                              <Text
                                style={[
                                  styles.hvBadgeText,
                                  {
                                    color: colors.accent,
                                    fontFamily: typography.fontFamily.viNative.bold
                                  }
                                ]}
                              >
                                {entry.hanViet}
                              </Text>
                            </View>
                          ) : null}
                          {entry.jlptLevels.map((lvl) => (
                            <View
                              key={lvl}
                              style={[
                                styles.jlptBadge,
                                { backgroundColor: colors.surface, borderColor: colors.line }
                              ]}
                            >
                              <Text
                                style={[
                                  styles.jlptBadgeText,
                                  {
                                    color: colors.ink,
                                    fontFamily: typography.fontFamily.viNative.bold
                                  }
                                ]}
                              >
                                {lvl}
                              </Text>
                            </View>
                          ))}
                          <View style={[styles.srcBadge, { backgroundColor: colors.subtle }]}>
                            <Text
                              style={[
                                styles.srcBadgeText,
                                {
                                  color: colors.muted,
                                  fontFamily: typography.fontFamily.viNative.medium
                                }
                              ]}
                            >
                              {entry.source === 'raku'
                                ? 'Kho Raku'
                                : entry.source === 'mazii'
                                  ? 'Mazii VI'
                                  : 'Jisho EN'}
                            </Text>
                          </View>
                        </View>
                      </View>

                      <View style={styles.entryActions}>
                        <Pressable
                          onPress={() => {
                            hapticTap();
                            speakJapanese(entry.reading || entry.word, { rate: 0.9 });
                          }}
                          style={[
                            styles.iconBtn,
                            { backgroundColor: colors.surface, borderColor: colors.line }
                          ]}
                          accessibilityLabel="Nghe phát âm"
                        >
                          <Volume2 size={15} color={colors.muted} />
                        </Pressable>

                        <Pressable
                          onPress={() => handleSaveEntry(entry)}
                          style={[
                            styles.saveBtn,
                            {
                              backgroundColor: isSaved ? colors.accentSoft : colors.accent,
                              borderColor: colors.accent
                            }
                          ]}
                        >
                          {isSaved ? (
                            <Check size={14} color={colors.accent} />
                          ) : (
                            <Plus size={14} color={colors.onAccent} />
                          )}
                          <Text
                            style={[
                              styles.saveBtnText,
                              {
                                color: isSaved ? colors.accent : colors.onAccent,
                                fontFamily: typography.fontFamily.viNative.bold
                              }
                            ]}
                          >
                            {isSaved ? 'Đã lưu' : 'Lưu thẻ'}
                          </Text>
                        </Pressable>
                      </View>
                    </View>

                    <View style={[styles.sensesWrap, { borderTopColor: colors.line }]}>
                      {entry.senses.map((sense, sIdx) => (
                        <View key={sIdx} style={styles.senseItem}>
                          <Text
                            style={[
                              styles.senseText,
                              {
                                color: colors.ink,
                                fontFamily: typography.fontFamily.viNative.medium
                              }
                            ]}
                          >
                            {sense.pos ? `[${sense.pos}] ` : ''}
                            {sense.meaning}
                          </Text>
                          {sense.examples.map((ex, exIdx) => (
                            <View
                              key={exIdx}
                              style={[styles.exampleBox, { borderLeftColor: colors.lineStrong }]}
                            >
                              <Text
                                style={[
                                  styles.exampleJp,
                                  {
                                    color: colors.ink,
                                    fontFamily: typography.fontFamily.jpNative.regular
                                  }
                                ]}
                              >
                                {ex.jp}
                              </Text>
                              <Text
                                style={[
                                  styles.exampleVi,
                                  {
                                    color: colors.muted,
                                    fontFamily: typography.fontFamily.viNative.regular
                                  }
                                ]}
                              >
                                {ex.vi}
                              </Text>
                            </View>
                          ))}
                        </View>
                      ))}
                    </View>
                  </View>
                );
              })}

            {contextSentence ? (
              <View
                style={[
                  styles.contextCard,
                  { backgroundColor: colors.subtle, borderColor: colors.line }
                ]}
              >
                <Text
                  style={[
                    styles.contextLabel,
                    { color: colors.muted, fontFamily: typography.fontFamily.viNative.bold }
                  ]}
                >
                  Câu trong bài (sẽ lưu kèm thẻ):
                </Text>
                <Text
                  style={[
                    styles.contextText,
                    { color: colors.ink, fontFamily: typography.fontFamily.jpNative.regular }
                  ]}
                >
                  {contextSentence}
                </Text>
              </View>
            ) : null}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(18, 28, 25, 0.45)'
  },
  sheet: {
    maxHeight: '84%',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderTopWidth: 1,
    overflow: 'hidden'
  },
  handleWrap: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 4
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 999
  },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 10
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7
  },
  title: {
    fontSize: 15
  },
  zeroBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999
  },
  zeroBadgeText: {
    fontSize: 10
  },
  closeBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center'
  },
  searchRow: {
    flexDirection: 'row',
    gap: 8
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 38
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 0
  },
  searchBtn: {
    paddingHorizontal: 14,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center'
  },
  searchBtnText: {
    fontSize: 13
  },
  deckRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  deckLabel: {
    fontSize: 12
  },
  deckChip: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5
  },
  deckChipText: {
    fontSize: 12
  },
  deckPickerList: {
    gap: 6,
    paddingTop: 2
  },
  deckOption: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5
  },
  deckOptionText: {
    fontSize: 12
  },
  body: {
    padding: 16,
    gap: 12,
    paddingBottom: 32
  },
  sectionBlock: {
    gap: 6
  },
  sectionLabel: {
    fontSize: 10,
    letterSpacing: 0.4
  },
  kanjiStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8
  },
  kanjiPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5
  },
  kanjiChar: {
    fontSize: 17
  },
  kanjiHv: {
    fontSize: 11
  },
  centerBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 28,
    gap: 8
  },
  centerText: {
    fontSize: 13
  },
  errorBox: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12
  },
  errorText: {
    fontSize: 13
  },
  emptyBox: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    gap: 4
  },
  emptyTitle: {
    fontSize: 14
  },
  emptyDesc: {
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18
  },
  entryCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    gap: 10
  },
  entryHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10
  },
  wordLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    gap: 4
  },
  entryWord: {
    fontSize: 20
  },
  entryReading: {
    fontSize: 13
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    marginTop: 5
  },
  hvBadge: {
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2
  },
  hvBadgeText: {
    fontSize: 11
  },
  jlptBadge: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2
  },
  jlptBadgeText: {
    fontSize: 10
  },
  srcBadge: {
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2
  },
  srcBadgeText: {
    fontSize: 10
  },
  entryActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderWidth: 1,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center'
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 34,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1
  },
  saveBtnText: {
    fontSize: 12
  },
  sensesWrap: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 8,
    gap: 8
  },
  senseItem: {
    gap: 4
  },
  senseText: {
    fontSize: 14,
    lineHeight: 20
  },
  exampleBox: {
    borderLeftWidth: 2,
    paddingLeft: 8,
    marginTop: 2,
    gap: 2
  },
  exampleJp: {
    fontSize: 12,
    lineHeight: 18
  },
  exampleVi: {
    fontSize: 12,
    lineHeight: 17
  },
  contextCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    gap: 4
  },
  contextLabel: {
    fontSize: 11
  },
  contextText: {
    fontSize: 13,
    lineHeight: 20
  }
});
