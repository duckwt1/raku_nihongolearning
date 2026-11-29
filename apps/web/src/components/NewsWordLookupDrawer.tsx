import { useEffect, useState } from 'react';
import {
  BookMarked,
  Check,
  Loader2,
  Plus,
  Search,
  Volume2,
  X
} from 'lucide-react';
import { getKanjiByChar, type Deck, type Kanji, type SavedPhraseCandidate } from '@raku/core';
import {
  extractKanjiFromText,
  type DictEntry
} from '../services/newsApi';
import { speakJapanese } from '../services/speech';

interface NewsWordLookupPanelProps {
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
  onClose?: () => void;
  mode?: 'sidebar' | 'sheet';
}

export function NewsWordLookupPanel({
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
  onClose,
  mode = 'sidebar'
}: NewsWordLookupPanelProps) {
  const [inputValue, setInputValue] = useState(query);
  const [savedWords, setSavedWords] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    setInputValue(query);
  }, [query]);

  const wordDecks = decks.filter((d) => d.cardType === 'word');
  const kanjiChars = extractKanjiFromText(
    [query, entries[0]?.word || ''].join('')
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputValue.trim();
    if (trimmed) onSearchWord(trimmed);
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
      setSavedWords((prev) => {
        const next = new Set(prev);
        next.add(entry.word);
        return next;
      });
    }
  };

  const content = (
    <div className="flex h-full flex-col">
      {/* Header + manual lookup input */}
      <div className="border-b border-raku-line px-4 py-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookMarked className="h-4 w-4 text-raku-accent" aria-hidden="true" />
            <h3 className="text-sm font-bold text-raku-ink">Tra từ điển nhanh</h3>
            <span className="rounded-full bg-raku-accent-soft px-2 py-0.5 text-[10px] font-semibold text-raku-accent">
              0 AI token
            </span>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng bảng tra từ"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-raku-muted hover:bg-raku-subtle hover:text-raku-ink"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="mt-2.5 flex gap-1.5">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-raku-muted" />
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Chạm từ trong bài hoặc nhập..."
              className="w-full rounded-lg border border-raku-line-strong bg-raku-canvas py-1.5 pl-8 pr-2.5 font-jp text-sm text-raku-ink placeholder:font-sans placeholder:text-raku-muted focus:border-raku-accent focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-raku-accent px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-raku-accent-hover"
          >
            Tra
          </button>
        </form>

        {/* Deck selector for 1-click FSRS save */}
        <div className="mt-2 flex items-center gap-2 text-xs text-raku-muted">
          <span className="shrink-0">Lưu vào:</span>
          <select
            value={selectedDeckId}
            onChange={(e) => onSelectDeckId(e.target.value)}
            aria-label="Chọn bộ thẻ để lưu từ vựng"
            className="min-w-0 flex-1 truncate rounded-md border border-raku-line bg-raku-surface px-2 py-1 text-xs font-medium text-raku-ink focus:border-raku-accent focus:outline-none"
          >
            <option value="deck_news_reading">Từ vựng Đọc báo (mặc định)</option>
            {wordDecks
              .filter((d) => d.id !== 'deck_news_reading')
              .map((deck) => (
                <option key={deck.id} value={deck.id}>
                  {deck.name}
                </option>
              ))}
          </select>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3.5">
        {!query ? (
          <div className="rounded-xl border border-dashed border-raku-line-strong bg-raku-canvas/60 px-4 py-8 text-center">
            <p className="text-sm font-semibold text-raku-ink">
              Chạm vào bất kỳ từ nào trong bài báo
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-raku-muted">
              Hệ thống tự tách từ và tra nhanh nghĩa tiếng Việt + Hán Việt qua từ điển. Bạn cũng có thể <strong>bôi đen</strong> một cụm từ dài để tra chính xác hơn.
            </p>
          </div>
        ) : (
          <>
            {/* Quick Kanji strip */}
            {kanjiChars.length > 0 && (
              <div>
                <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-raku-muted">
                  Chữ Hán trong từ (chạm để xem chi tiết)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {kanjiChars.map((ch) => {
                    const k = getKanjiByChar(ch, customKanjiMap);
                    return (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => onSelectKanji(ch)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-raku-line bg-raku-canvas px-2.5 py-1 transition-colors hover:border-raku-accent"
                      >
                        <span className="font-jp text-base font-bold text-raku-ink">{ch}</span>
                        {k?.hanViet[0] && (
                          <span className="text-[11px] font-semibold text-raku-accent">
                            {k.hanViet[0]}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {isLoading && (
              <div className="flex items-center justify-center gap-2 py-8 text-sm text-raku-muted">
                <Loader2 className="h-4 w-4 animate-spin text-raku-accent" />
                <span>Đang tra từ “{query}”...</span>
              </div>
            )}

            {!isLoading && error && (
              <div className="rounded-xl border border-raku-vermilion/30 bg-raku-vermilion-soft px-3.5 py-3 text-xs text-raku-vermilion">
                {error}
              </div>
            )}

            {!isLoading && !error && entries.length === 0 && (
              <div className="rounded-xl border border-raku-line bg-raku-canvas px-4 py-6 text-center">
                <p className="text-sm font-semibold text-raku-ink">
                  Chưa tìm thấy từ “{query}”
                </p>
                <p className="mt-1 text-xs text-raku-muted">
                  Thử bỏ bớt trợ từ/đuôi chia động từ ở ô tìm kiếm bên trên, hoặc chạm vào từng chữ Hán.
                </p>
              </div>
            )}

            {!isLoading &&
              entries.map((entry, idx) => {
                const isSaved = savedWords.has(entry.word);
                return (
                  <div
                    key={`${entry.source}_${entry.word}_${entry.reading}_${idx}`}
                    className="rounded-xl border border-raku-line bg-raku-canvas/70 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <span className="font-jp text-xl font-bold text-raku-ink">
                            {entry.word}
                          </span>
                          {entry.reading && entry.reading !== entry.word && (
                            <span className="font-jp text-sm text-raku-muted">
                              【{entry.reading}】
                            </span>
                          )}
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          {entry.hanViet && (
                            <span className="rounded bg-raku-accent-soft px-1.5 py-0.5 text-[11px] font-bold tracking-wide text-raku-accent">
                              {entry.hanViet}
                            </span>
                          )}
                          {entry.jlptLevels.map((lvl) => (
                            <span
                              key={lvl}
                              className="rounded border border-raku-line bg-raku-surface px-1.5 py-0.5 text-[10px] font-bold text-raku-ink"
                            >
                              {lvl}
                            </span>
                          ))}
                          <span className="rounded bg-raku-subtle px-1.5 py-0.5 text-[10px] font-medium text-raku-muted">
                            {entry.source === 'raku'
                              ? 'Kho Raku'
                              : entry.source === 'mazii'
                                ? 'Mazii VI'
                                : 'Jisho EN'}
                          </span>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => speakJapanese(entry.reading || entry.word, { rate: 0.9 })}
                          title="Nghe phát âm"
                          aria-label={`Nghe phát âm ${entry.word}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-raku-line bg-raku-surface text-raku-muted transition-colors hover:border-raku-accent hover:text-raku-accent"
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveEntry(entry)}
                          className={`inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                            isSaved
                              ? 'border border-raku-accent/40 bg-raku-accent-soft text-raku-accent'
                              : 'bg-raku-accent text-white hover:bg-raku-accent-hover'
                          }`}
                        >
                          {isSaved ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              Đã lưu
                            </>
                          ) : (
                            <>
                              <Plus className="h-3.5 w-3.5" />
                              Lưu thẻ
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Senses */}
                    <div className="space-y-1.5 border-t border-raku-line/70 pt-2">
                      {entry.senses.map((sense, sIdx) => (
                        <div key={sIdx} className="text-sm leading-relaxed">
                          <div className="flex flex-wrap items-baseline gap-1.5">
                            {sense.pos && (
                              <span className="rounded bg-raku-subtle px-1.5 py-0.5 text-[10px] font-semibold text-raku-muted">
                                {sense.pos}
                              </span>
                            )}
                            <span className="font-medium text-raku-ink">{sense.meaning}</span>
                          </div>
                          {sense.examples.length > 0 && (
                            <div className="mt-1 space-y-1 pl-2 border-l-2 border-raku-line">
                              {sense.examples.map((ex, exIdx) => (
                                <div key={exIdx} className="text-xs">
                                  <div className="font-jp text-raku-ink">{ex.jp}</div>
                                  <div className="text-raku-muted">{ex.vi}</div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}

            {contextSentence && (
              <div className="rounded-lg border border-raku-line/80 bg-raku-subtle/60 px-3 py-2 text-xs">
                <div className="font-semibold text-raku-muted">Câu trong bài (sẽ lưu kèm thẻ):</div>
                <p className="mt-0.5 font-jp leading-relaxed text-raku-ink">{contextSentence}</p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );

  if (mode === 'sheet') {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Tra từ điển nhanh"
        onClick={onClose}
        className="fixed inset-0 z-40 flex items-end justify-center bg-raku-ink/40 backdrop-blur-[1px] lg:hidden"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="flex max-h-[82dvh] w-full flex-col overflow-hidden rounded-t-2xl border-t border-raku-line bg-raku-surface shadow-xl animate-raku-enter"
        >
          <div className="flex justify-center pt-2" aria-hidden="true">
            <span className="h-1 w-10 rounded-full bg-raku-line-strong" />
          </div>
          {content}
        </div>
      </div>
    );
  }

  return (
    <aside className="raku-card hidden lg:flex lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6.5rem)] lg:flex-col overflow-hidden">
      {content}
    </aside>
  );
}
