import { describe, expect, it, vi } from 'vitest';
import { createNewsReader, feedNotice, newsSentences, newsTools } from './newsReader.js';

describe('reading assistance', () => {
  it('retains the tapped sentence and original ruby when a word repeats', () => {
    const segments = [{text:'今日',furigana:'きょう'}, {text:'は休み。今日も雨！'}];
    const parts = newsSentences({ text:'今日は休み。今日も雨！', segments });
    expect(parts.map(p => p.text)).toEqual(['今日は休み。', '今日も雨！']);
    const read = createNewsReader({今:'今日:こんにち'});
    expect(read(parts[0]!).segments?.[0]?.furigana).toBe('きょう');
    expect(read(parts[1]!).segments?.[0]?.furigana).toBe('こんにち');
  });
  it('preserves mixed text while attaching auxiliaries to a lemma', () => {
    const read = createNewsReader({食:'食:しょく\n食べ:たべ:食べる', 行:'行か:いか:行く'});
    const text = '🍣を食べました。行かなかった！';
    const tokens = read({ text }).segments!;
    expect(tokens.map(t => t.text).join('')).toBe(text);
    expect(tokens.filter(t => t.lemma).map(t => t.lemma)).toEqual(['食べる','行く']);
    expect(tokens[1]?.furigana).toBe('たべました');
  });
  it('flags stale feeds using the latest date, independent of order', () => {
    const now = Date.parse('2026-12-29');
    const items = [{publishedAt:'2024-12-01'}];
    expect(feedNotice(items, now)).toContain('lưu trữ');
    expect(feedNotice([...items,{publishedAt:'2026-12-28'}], now)).toBe('');
  });
  it('shares in-flight translations, retries errors and caches successful results', async () => {
    const fn = vi.fn().mockRejectedValueOnce(Error('offline')).mockResolvedValue('Mưa.');
    const reader = newsTools('',fn);
    await expect(reader.translate('雨。')).rejects.toThrow();
    await Promise.all([reader.translate('雨。'), reader.translate('雨。')]);
    expect(await reader.translate('雨。')).toBe('Mưa.');
    expect(fn).toHaveBeenCalledTimes(2);
  });
});
