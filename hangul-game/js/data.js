// 커리큘럼 데이터와 출제 로직 (숙련도가 낮은 글자가 더 자주 나온다)
import { get, boxOf } from './state.js';
import { pick, shuffle, rand } from './util.js';

export let C;   // content.json
export async function loadContent() { C = await (await fetch('data/content.json')).json(); C.letterMap = Object.fromEntries(C.letters.map((l) => [l.id, l])); C.wordMap = Object.fromEntries(C.words.map((w) => [w.img, w])); return C; }

const CONFUSABLE = [['ㅐ', 'ㅔ']];
const confusable = (a, b) => CONFUSABLE.some(([x, y]) => (a === x && b === y) || (a === y && b === x));

export const island = (n) => C.islands.find((i) => i.id === n);
export function learned(n) { const s = new Set(); C.islands.filter((i) => i.id <= n).forEach((i) => i.new.forEach((j) => s.add(j))); return s; }
export const learnedList = (n) => C.letters.filter((l) => learned(n).has(l.id));
export const consOf = (n) => learnedList(n).filter((l) => l.kind === 'cons');
export const vowOf = (n) => learnedList(n).filter((l) => l.kind === 'vow');

export function wordPool(n) { const L = learned(n); return C.words.filter((w) => w.island >= 1 && w.island <= n && w.syl.every((s) => { const [c, v, t] = C.syllables[s]; return L.has(c) && L.has(v) && (!t || L.has(t)); })); }
export function sylPool(n) {   // 합체 기계용 음절
  const L = learned(n); const out = [];
  for (const [s, [c, v, t]] of Object.entries(C.syllables)) { if (!L.has(c) || !L.has(v)) continue; if (t) { if (n >= 4 && L.has(t) && wordPool(n).some((w) => w.syl.includes(s))) out.push(s); } else out.push(s); }
  return out;
}
export const sylParts = (s) => C.syllables[s];
export const hasSyl = (s) => !!C.syllables[s];

// 숙련도 가중 뽑기: 낮은 box일수록, 이번 세션에 안 나온 것일수록 자주
function weighted(items, keyFn, used) {
  const w = items.map((it) => { const k = keyFn(it); const base = [9, 6, 4, 2, 1][boxOf(k)] ?? 3; return used.has(k) ? base * .15 : base; });
  const sum = w.reduce((a, b) => a + b, 0); let r = Math.random() * sum;
  for (let i = 0; i < items.length; i++) { r -= w[i]; if (r <= 0) return items[i]; }
  return items[items.length - 1];
}

export function genQuestion(n, used = new Set(), forceType) {
  const isl = island(n);
  const wp = wordPool(n);
  let type = forceType;
  if (!type) {
    const r = Math.random();
    if (isl.reading) type = r < .6 ? 'text_pic' : r < .8 ? 'word_pic' : 'sound_syl';
    else if (n >= 4) type = r < .4 ? 'sound_syl' : r < .8 ? 'word_pic' : 'sound_letter';
    else type = r < .35 ? 'sound_letter' : r < .7 ? 'sound_syl' : 'word_pic';
  }
  if ((type === 'word_pic' || type === 'text_pic') && wp.length < 3) type = 'sound_letter';
  const count = n <= 1 ? 3 : 4;

  if (type === 'sound_letter') {
    const pool = learnedList(n).filter((l) => !(isl.batang && n >= 4 && false));
    const t = weighted(pool, (l) => l.id, used);
    const same = pool.filter((l) => l.kind === t.kind && l.id !== t.id && !confusable(l.id, t.id));
    const opts = shuffle([t, ...shuffle(same).slice(0, count - 1)]);
    return { type, key: t.id, target: t.id, audio: ['syl', t.sound, t.name], options: opts.map((l) => ({ id: l.id, label: l.id, kind: l.kind })), stat: [['L', t.id]] };
  }
  if (type === 'sound_syl') {
    const pool = sylPool(n); const t = weighted(pool, (s) => sylParts(s)[0], used);
    const [c, v, tt] = sylParts(t);
    const near = pool.filter((s) => s !== t && (sylParts(s)[0] === c || sylParts(s)[1] === v || Math.random() < .25) && !(sylParts(s)[0] === c && confusable(sylParts(s)[1], v)));
    const dis = shuffle(near.length >= count - 1 ? near : pool.filter((s) => s !== t)).slice(0, count - 1);
    return { type, key: t, target: t, audio: ['syl', t, t], options: shuffle([t, ...dis]).map((s) => ({ id: s, label: s, kind: 'syl' })), stat: [['L', c], ['L', v]] };
  }
  // 낱말 ↔ 그림
  const t = pick(wp.filter((w) => !used.has(w.img)).length ? wp.filter((w) => !used.has(w.img)) : wp);
  const dis = shuffle(wp.filter((w) => w.img !== t.img && w.w[0] !== t.w[0])).slice(0, count - 1);
  const opts = shuffle([t, ...dis]).map((w) => ({ id: w.img, label: w.w, img: w.img, kind: 'pic' }));
  return { type, key: t.img, target: t.img, word: t.w, audio: type === 'word_pic' ? ['word', t.img, t.w] : null, options: opts, stat: [] };
}

// 합체 기계 문제
export function genMerge(n, used = new Set()) {
  const pool = sylPool(n); const t = weighted(pool, (s) => sylParts(s)[0], used); const [c, v, tt] = sylParts(t);
  const L = learned(n);
  const cons = shuffle([c, ...shuffle(consOf(n).map((l) => l.id).filter((x) => x !== c)).slice(0, 3)]);
  const vows = shuffle([v, ...shuffle(vowOf(n).map((l) => l.id).filter((x) => x !== v && !confusable(x, v))).slice(0, 2)]);
  let fins = null;
  if (tt) { const f = ['ㄴ', 'ㅁ', 'ㅇ', 'ㄹ', 'ㄱ', 'ㅂ'].filter((x) => L.has(x)); fins = shuffle([tt, ...shuffle(f.filter((x) => x !== tt)).slice(0, 2)]); }
  return { syl: t, c, v, t: tt, cons, vows, fins };
}
export function composeSyl(c, v, t = '') {
  const Lx = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', Vx = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
  const Tx = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
  return String.fromCharCode(0xAC00 + (Lx.indexOf(c) * 21 + Vx.indexOf(v)) * 28 + Tx.indexOf(t));
}

// 요리 문제: 2음절 이상 낱말
export function genCook(n, used = new Set()) {
  const wp = wordPool(n).filter((w) => w.syl.length >= 2 && !used.has(w.img)); const pool = wp.length ? wp : wordPool(n).filter((w) => w.syl.length >= 2);
  if (!pool.length) return null;
  const w = pick(pool); const sp = sylPool(n).filter((s) => !w.syl.includes(s));
  const extra = shuffle(sp).slice(0, 2);
  return { word: w, cards: shuffle([...new Set(w.syl), ...extra]) };
}
export function genMatch(n, used = new Set(), k = 3) { const wp = wordPool(n); const fresh = wp.filter((w) => !used.has(w.img)); return shuffle(fresh.length >= k ? fresh : wp).slice(0, k); }
export function genTrace(n, used = new Set()) {
  if (n >= 4 && Math.random() < .6) { const w = pick(wordPool(n).filter((x) => x.syl.length === 1)); if (w) return { text: w.w, stat: [] }; }
  const pool = learnedList(n); const t = weighted(pool, (l) => l.id, used); return { text: t.id, stat: [['L', t.id]], sound: t };
}
export const wordText = (img) => C.wordMap[img]?.w || '';
export const rarityOfSticker = (img) => (C.wordMap[img]?.island ? 'c' : 'r');
