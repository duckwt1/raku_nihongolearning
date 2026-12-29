import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const read = path => readFileSync(require.resolve('kuromoji/' + path));
const features = gunzipSync(read('dict/tid_pos.dat.gz')).toString().split('\0');
const records = gunzipSync(read('dict/tid.dat.gz'));
const best = new Map();
for (let i = 0; i + 10 <= records.length; i += 10) {
  const cost = records.readInt16LE(i + 4);
  const [surface, pos, kind,,,,, base, kana] = features[i / 10].split(',');
  if (!/^[一-龯々][一-龯々ぁ-んー]*$/.test(surface) || !kana || kana === '*') continue;
  const score = cost + (kind === '固有名詞' ? 2500 : 0);
  if (best.has(surface) && best.get(surface).score <= score) continue;
  const reading = kana.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96));
  const lemma = base === surface || base === '*' ? '' : base;
  best.set(surface, { score, reading, lemma });
}
// News dates often use a single kanji for a weekday, e.g. 31日(木).
const weekdays = ['にち', 'げつ', 'か', 'すい', 'もく', 'きん', 'ど'];
[...'日月火水木金土'].forEach((day, i) => {
  for (const form of ['(' + day + ')', '（' + day + '）']) {
    best.set(form, { reading: weekdays[i], lemma: day + '曜日' });
  }
});
const numbers = ['', 'いち', 'に', 'さん', 'よん', 'ご', 'ろく', 'なな', 'はち', 'きゅう'];
const specialDays = ['', 'ついたち', 'ふつか', 'みっか', 'よっか', 'いつか', 'むいか', 'なのか', 'ようか', 'ここのか', 'とおか'];
for (let n = 1; n <= 31; n++) {
  const tens = Math.floor(n / 10);
  const prefix = tens ? (tens === 1 ? '' : numbers[tens]) + 'じゅう' : '';
  const unit = ({7:'しち', 9:'く'})[n % 10] || numbers[n % 10];
  const reading = specialDays[n] || (n === 20 ? 'はつか' : prefix + (n % 10 === 4 ? 'よっか' : unit + 'にち'));
  best.set(n + '日', { reading, lemma: n + '日' });
  if (n <= 12) best.set(n + '月', { reading: prefix + (n === 4 ? 'し' : unit) + 'がつ', lemma: n + '月' });
}
best.set('1日間', { reading: 'いちにちかん', lemma: '一日間' });
// Keep buckets compact. Clients only expand initial characters found in a text.
const buckets = {};
for (const [word, {reading, lemma}] of best) {
  buckets[word[0]] = (buckets[word[0]] || '') + word + ':' + reading + (lemma ? ':' + lemma : '') + '\n';
}
writeFileSync('public/ipadic-v1.json', JSON.stringify({
  notice: read('NOTICE.md').toString(), buckets
}));
console.log('IPADIC:', best.size, 'forms');
