// 보상 상자: 등급 확률 + 희귀 보장(5상자) + 중복 방지 (docs/03)
import * as St from './state.js';
import { C } from './data.js';
import { pick, shuffle } from './util.js';

export const ITEMS = {
  party: { name: '파티 모자', tier: 'rare', slot: 'head' }, chef: { name: '요리사 모자', tier: 'rare', slot: 'head' },
  flower: { name: '꽃 왕관', tier: 'rare', slot: 'head' }, sunglasses: { name: '멋쟁이 안경', tier: 'rare', slot: 'eyes' },
  bowtie: { name: '나비넥타이', tier: 'rare', slot: 'neck' }, bunny: { name: '토끼 머리띠', tier: 'rare', slot: 'head' },
  headphones: { name: '헤드폰', tier: 'rare', slot: 'head' }, balloons: { name: '풍선 다발', tier: 'rare', slot: 'hand' },
  crown: { name: '황금 왕관', tier: 'special', slot: 'head' }, wizard: { name: '마법사 모자', tier: 'special', slot: 'head' },
  astro: { name: '우주 헬멧', tier: 'special', slot: 'head' },
};
export const GOLDEN = 'golden_byeolkong';
// 보석: 상자를 열 때마다 모이고, 별콩이 방에서 아직 없는 꾸미기 아이템을 살 때 쓴다
export const GEM_BONUS = { common: 1, rare: 2, special: 3, legend: 5 };
export const PRICE = { rare: 6, special: 15 };

const tierRoll = (pity) => {
  if (pity >= 5) return 'rare';
  const r = Math.random() * 100; return r < 60 ? 'common' : r < 90 ? 'rare' : r < 99 ? 'special' : 'legend';
};

function pool(tier, S, exclude) {
  const own = (kind, id) => (kind === 'sticker' ? S.stickers[id] : S.items[id]);
  const ex = (kind, id) => exclude.some((e) => e.kind === kind && e.id === id);
  const stk = (t) => C.words.filter((w) => (t === 'common' ? w.island > 0 : w.island === 0)).map((w) => ({ kind: 'sticker', id: w.img })).filter((r) => !own('sticker', r.id) && !ex('sticker', r.id));
  const itm = (t) => Object.entries(ITEMS).filter(([, v]) => v.tier === t).map(([id]) => ({ kind: 'item', id })).filter((r) => !own('item', r.id) && !ex('item', r.id));
  if (tier === 'legend') return S.stickers[GOLDEN] ? [] : [{ kind: 'sticker', id: GOLDEN }];
  if (tier === 'common') return stk('common');
  if (tier === 'rare') return itm('rare').length ? itm('rare') : stk('rare');
  return itm('special');
}

export function rollOne(S, exclude = []) {
  let tier = tierRoll(S.chestsSinceRare);
  const order = { legend: ['legend', 'special', 'rare', 'common'], special: ['special', 'rare', 'common'], rare: ['rare', 'common'], common: ['common', 'rare', 'special'] }[tier];
  for (const t of order) { const p = pool(t, S, exclude); if (p.length) return { ...pick(p), tier: t }; }
  return { kind: 'gem', id: 'gem', tier: 'common' };   // 전부 모았으면 보석
}
export function rollThree(S) {
  const out = []; for (let i = 0; i < 3; i++) out.push(rollOne(S, out)); return out;
}
export function claim(S, r) {
  if (r.kind === 'sticker') S.stickers[r.id] = (S.stickers[r.id] || 0) + 1;
  else if (r.kind === 'item') S.items[r.id] = true;
  else S.gems = (S.gems || 0) + 3;
  if (r.kind !== 'gem') S.gems = (S.gems || 0) + (GEM_BONUS[r.tier] || 1);
  S.chestsSinceRare = r.tier === 'common' ? S.chestsSinceRare + 1 : 0;
  St.save();
}
export const stickerName = (id) => (id === GOLDEN ? '황금 별콩이' : C.wordMap[id]?.w || '');
