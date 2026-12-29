export const readerSources = [
  { id: 'asahi', label: 'Asahi', desc: 'Thời sự' },
  { id: 'mainichi', label: 'Mainichi', desc: 'Tin nhanh' },
  { id: 'itmedia', label: 'ITmedia', desc: 'Công nghệ' },
  { id: 'impress', label: 'Impress Watch', desc: 'Đời sống số' }
] as const;

export type ReaderSource = typeof readerSources[number]['id'] | 'yahoo' | 'matcha' | 'nhk';
export type ReadingPart = { text: string; furigana?: string; lemma?: string };
type Paragraph = { text: string; segments?: ReadingPart[] };

export function feedNotice(items: { publishedAt: string }[], now = Date.now()) {
  if (!items.length) return '';
  const latest = Math.max(...items.map(i => Date.parse(i.publishedAt)).filter(Number.isFinite));
  if (!Number.isFinite(latest)) return 'Chưa xác định được ngày cập nhật của nguồn tin.';
  return now - latest > 72 * 3600000
    ? 'Tin lưu trữ · Bài gần nhất ngày ' + new Date(latest).toLocaleDateString('vi-VN') + '. Chọn nguồn khác để đọc tin mới.'
    : '';
}

// Split before rendering so each tap carries its actual sentence, even for repeated words.
export function newsSentences(p: Paragraph): Paragraph[] {
  const result: Paragraph[] = [];
  let parts: ReadingPart[] = [];
  function flush() {
    const text = parts.map(s => s.text).join('');
    if (text.trim()) result.push({ text, segments: parts });
    parts = [];
  }
  const original = p.segments?.map(s => s.text).join('').trim() === p.text.trim() ? p.segments : [{ text: p.text }];
  for (const part of original) {
    if (part.furigana) { parts.push(part); continue; }
    for (const text of part.text.match(/[^。！？!?]+[。！？!?]*[」』）”]*|[。！？!?]+[」』）”]*/g) || []) {
      parts.push({ text });
      if (/[。！？!?][」』）”]*$/.test(text)) flush();
    }
  }
  flush();
  return result;
}

type Buckets = Record<string, string>;
export function createNewsReader(buckets: Buckets) {
  const cache = new Map<string, Map<string, ReadingPart>>();
  function words(initial: string) {
    let forms = cache.get(initial);
    if (forms) return forms;
    forms = new Map();
    for (const row of (buckets[initial] || '').split('\n')) {
      const [text, furigana, lemma] = row.split(':');
      if (text && furigana) forms.set(text, { text, furigana, lemma: lemma || text });
    }
    cache.set(initial, forms);
    return forms;
  }
  function annotate(part: ReadingPart): ReadingPart[] {
    const {text} = part;
    if (part.furigana) return [{ ...part, lemma: words(text[0]!).get(text)?.lemma || text }];
    const out: ReadingPart[] = [];
    let start = 0;
    for (let i = 0; i < text.length;) {
      if (!buckets[text[i]!]) { i++; continue; }
      const forms = words(text[i]!);
      let hit: ReadingPart | undefined;
      for (let end = Math.min(i + 16, text.length); end > i; end--) {
        hit = forms.get(text.slice(i, end));
        if (hit) break;
      }
      if (!hit) { i++; continue; }
      if (i > start) out.push({ text: text.slice(start, i) });
      i += hit.text.length;
      // Attach common auxiliaries to the stem, keeping the dictionary lookup intact.
      const suffix = hit.lemma !== hit.text && /[ぁ-ん]$/.test(hit.lemma || '')
        ? /^(?:ませんでした|ました|ません|ます|なかった|ない|れました|れている|ている|でいる|った|た|だ|て|で)/.exec(text.slice(i))?.[0] : '';
      out.push(suffix ? { ...hit, text: hit.text + suffix, furigana: hit.furigana + suffix } : hit);
      i += suffix?.length || 0;
      start = i;
    }
    if (start < text.length) out.push({ text: text.slice(start) });
    return out;
  }
  return (p: Paragraph): Paragraph => ({
    text: p.text, segments: (p.segments?.length ? p.segments : [{text: p.text}]).flatMap(annotate)
  });
}

export function newsTools(url: string, translate: (text: string) => Promise<string>) {
  let loading: Promise<ReturnType<typeof createNewsReader>> | undefined;
  const translations = new Map<string, Promise<string>>();
  return {
    load() {
      return loading ??= fetch(url).then(async r => {
        if (!r.ok) throw Error();
        const data = await r.json() as { buckets: Buckets };
        if (!data.buckets?.['日']) throw Error();
        return createNewsReader(data.buckets);
      }).catch(e => { loading = undefined; throw e; });
    },
    translate(text: string) {
      const cached = translations.get(text);
      if (cached) return cached;
      const pending = translate(text).catch(e => { translations.delete(text); throw e; });
      if (translations.size >= 200) translations.delete(translations.keys().next().value!);
      translations.set(text, pending);
      return pending;
    }
  };
}
