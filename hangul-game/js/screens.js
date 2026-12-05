// 화면 흐름: 타이틀 → 지도 → (새 글자 소개 → 문 3번 → 보스 → 상자 → 결과) → 지도
import { el, img, tap, sleep, rand, pick, shuffle, center, burst, today } from './util.js';
import * as St from './state.js';
import { C, island } from './data.js';
import { say, sfx, unlock, stopVoice } from './audio.js';
import { setScreen, hud, mascot, roundBtn, fairy, toast, overlay, react, award, MASCOT_IMG } from './ui.js';
import * as Se from './session.js';
import * as R from './rewards.js';
import * as balloon from './games/balloon.js';
import * as merge from './games/merge.js';
import * as trace from './games/trace.js';
import * as cook from './games/cook.js';
import * as match from './games/match.js';
import * as mole from './games/mole.js';
import * as blank from './games/blank.js';
import * as boss from './games/boss.js';
import { openParent } from './parent.js';

const GAMES = { balloon, merge, trace, cook, match, mole, blank };
// 섬을 열 때마다 새로운 종류의 게임이 문에 추가된다
const UNLOCK_ISLAND = { balloon: 1, merge: 1, trace: 1, cook: 2, match: 2, mole: 3, blank: 4 };
const DOOR_IMG = { mole: 'balloon', blank: 'cook' }, DOOR_FILTER = { mole: 'hue-rotate(95deg) saturate(1.2)', blank: 'hue-rotate(200deg) saturate(1.2)' };
const GAME_NAME = { balloon: '소리 풍선', merge: '글자 합체', trace: '별빛 쓰기', cook: '낱말 요리', match: '짝꿍 찾기', mole: '요정 잡기', blank: '빈칸 채우기' };
// 모험 중 '집으로' 버튼: 한 번 더 확인(실수 방지), 확인하면 저장 후 지도로
function homeBtn(s) {
  const b = roundBtn(s, 'btn_back', 24, 104, () => {
    const box = el('div', 'panel popin', { style: { textAlign: 'center' } }, [mascot('sleep', '', ), el('div', '', { text: '그만할까요?', style: { fontSize: '48px' } })]);
    box.firstChild.style.width = '200px';
    const row = el('div', '', { style: { display: 'flex', gap: '40px', justifyContent: 'center', marginTop: '10px' } });
    const o = overlay(box);
    const stay = el('div', 'bigplay', { style: { position: 'relative', width: '130px', height: '130px', animation: 'none' } }, [img('ui/btn_play.webp')]);
    const leave = el('div', 'rbtn', { style: { position: 'relative', width: '130px', height: '130px' } }, [img('ui/btn_back.webp')]);
    tap(stay, () => o.close()); tap(leave, () => { St.save(); location.hash = '#home'; location.reload(); });
    row.append(leave, stay); box.append(row);
  }, { small: true });
  b.style.zIndex = 80; return b;
}
const bgScreen = (name, cls = '') => { const s = setScreen(cls); s.append(img(`bg/${name}.jpg`, 'bg')); return s; };

// ── 타이틀 ────────────────────────────────────────────
export function title() {
  const s = bgScreen('title', 'title');
  s.append(img('ui/logo.webp', 'title-logo'));
  { const v = el('div', 'abs', { style: { left: '12px', bottom: '8px', fontSize: '18px', color: '#fff', opacity: .7, textShadow: '0 1px 2px #0008' }, text: '' }); s.append(v); try { caches.keys().then((ks) => { v.textContent = '버전 ' + (ks.map((k) => k.replace('byeolkong-', '')).sort().pop() || '-'); }); } catch {} }
  const m = mascot('idle', 'title-mascot bob'); s.append(m);
  tap(m, () => { sfx('tap'); react(m, 'cheer'); });
  const play = el('div', 'bigplay', { style: { left: '550px', top: '470px' } }, [img('ui/btn_play.webp')]);
  tap(play, async () => { unlock(); sfx('tap'); const S = St.get(); if (!S.helloDone) { S.helloDone = true; St.save(); await say('line', 'hello_first'); } home(true); });
  s.append(play);
  roundBtn(s, 'btn_gear', 1150, 600, () => openParent(), { small: true });
}

// ── 지도(홈) ──────────────────────────────────────────
const PINS = [[.17, .36], [.43, .2], [.81, .24], [.35, .62], [.73, .68]];
let welcomed = false;
export async function home(first = false) {
  const S = St.get(); const s = bgScreen('map', 'home');
  const h = hud(s);
  // 일주일 별빛 달력(빠져도 벌 없음)
  const cal = el('div', 'abs', { style: { left: '28px', top: '96px', display: 'flex', gap: '6px', background: '#fff8', padding: '6px 12px', borderRadius: '22px' } });
  for (let i = 6; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; cal.append(img(S.calendar[k] ? 'ui/star.webp' : 'ui/star_empty.webp', '', { style: 'width:34px' })); }
  s.append(cal);
  const cur = Math.min(S.unlocked, 5);
  C.islands.forEach((isl, i) => {
    const locked = isl.id > S.unlocked; const done = S.islandSessions[isl.id] || 0;
    const pin = el('div', `island-pin ${locked ? 'locked' : ''} ${isl.id === cur ? 'current' : ''}`, { style: { left: PINS[i][0] * 1280 + 'px', top: PINS[i][1] * 720 + 'px' } });
    pin.append(el('div', 'ring'), el('div', 'nm', { text: isl.name }), el('div', 'pin-hit'));
    const dots = el('div', 'dots'); for (let k = 0; k < St.SESSIONS_PER_ISLAND; k++) dots.append(el('i', k < done ? 'on' : '')); pin.append(dots);
    if (!locked) pin.append(el('div', 'cnt', { text: `${Math.min(done, St.SESSIONS_PER_ISLAND)}/${St.SESSIONS_PER_ISLAND}` }));
    if (locked) pin.append(img('ui/gem.webp', 'lock', { style: 'filter:grayscale(1)' }));
    tap(pin, () => { if (locked) { sfx('wrong'); pin.classList.remove('shake'); void pin.offsetWidth; pin.classList.add('shake'); return; } sfx('tap'); adventure(isl.id); });
    s.append(pin);
  });
  if (cur < 5) { const left = Math.max(0, St.SESSIONS_PER_ISLAND - (S.islandSessions[cur] || 0)); s.append(el('div', 'bubble', { style: { left: '52%', top: '640px', transform: 'translateX(-50%)', fontSize: '28px', whiteSpace: 'nowrap' }, text: left > 0 ? `${island(cur).name} 모험을 ${left}번 더 하면 ${island(cur + 1).name}이 열려요!` : `${island(cur + 1).name}이 열렸어요!` })); }
  const m = mascot('idle', 'corner-mascot bob'); m.style.width = '190px'; s.append(m); tap(m, () => { sfx('tap'); room(); });
  roundBtn(s, 'album', 1150, 600, () => album(), { small: false });
  roundBtn(s, 'btn_gear', 1150, 24, () => openParent(), { small: true }); { const g = St.get(); const afford = Object.entries(R.ITEMS).some(([id, v]) => !g.items[id] && (g.gems || 0) >= (R.PRICE[v.tier] || 6));
    const b = el('div', 'abs' + (afford ? ' bob' : ''), { style: { left: '1010px', top: '520px', display: 'flex', alignItems: 'center', gap: '8px', background: afford ? '#ffe27a' : '#fffd', padding: '8px 20px 8px 12px', borderRadius: '34px', fontSize: '32px', color: '#5a3b1f', boxShadow: '0 5px 0 #0003', cursor: 'pointer', whiteSpace: 'nowrap', border: '4px solid #fff' } }, [img('ui/gem.webp', '', { style: 'width:46px;height:46px;object-fit:contain' }), el('span', '', { text: `${g.gems || 0}` }), el('span', '', { text: '꾸미기', style: { fontSize: '30px' } })]);
    tap(b, () => { sfx('tap'); room(); }); s.append(b); }
  roundBtn(s, 'btn_back', 24, 600, () => title(), { small: true }).style.left = '230px';
  if (S.giftDay !== today()) {
    const g = roundBtn(s, 'gift', 1020, 610, () => dailyGift(g), { small: true }); g.classList.add('bob');
  }
  if (St.limitReached()) return sleepy(s);
  if (!welcomed || first) { welcomed = true; if (S.sessions > 0) say('line', 'welcome'); }
}

function sleepy(s) {
  const o = overlay(el('div', '', {}, [mascot('sleep', '', ), el('div', 'bubble', { text: '잘 자! 내일 또 만나!', style: { position: 'static', marginTop: '10px' } })]));
  o.firstChild.firstChild.style.width = '380px'; o.firstChild.style.textAlign = 'center'; say('line', 'sleepy');
  const g = el('div', 'abs', { style: { left: '24px', bottom: '24px' } }); roundBtn(o, 'btn_gear', 1150, 600, () => openParent(), { small: true });
}

async function dailyGift(btn) {
  const S = St.get(); S.giftDay = today(); S.calendar[today()] = true; St.save(); btn.remove(); sfx('chest');
  const r = R.rollOne(S); R.claim(S, r); S.stars += 10; St.save();
  await showReward(r, '오늘의 선물!'); home();
}

// ── 앨범 / 방 ────────────────────────────────────────
export function album() {
  const S = St.get(); const s = bgScreen('island1', 'album'); s.append(el('div', 'abs', { style: { inset: 0, background: '#fff9' } }));
  roundBtn(s, 'btn_back', 24, 20, () => home(), { small: true });
  const own = Object.keys(S.stickers).length, total = C.words.length + 1;
  s.append(el('div', 'bubble', { style: { left: '50%', top: '22px', transform: 'translateX(-50%)' }, text: `스티커북  ${own} / ${total}` }));
  const grid = el('div', 'abs', { style: { left: '60px', right: '60px', top: '120px', bottom: '24px', overflowY: 'auto', display: 'grid', gridTemplateColumns: 'repeat(8,1fr)', gap: '14px', padding: '10px', alignContent: 'start' } });
  const all = [...C.words.map((w) => ({ id: w.img, name: w.w })), { id: R.GOLDEN, name: '황금 별콩이' }];
  for (const it of all) {
    const has = S.stickers[it.id];
    const src = it.id === R.GOLDEN ? 'chars/evo4_captain.webp' : `words/${it.id}.webp`;
    const c = el('div', 'card', { style: { position: 'relative', width: 'auto', height: '150px', fontSize: '28px', borderWidth: '5px', borderRadius: '22px' } }, [
      img(src, '', { style: `width:92px;height:92px;${has ? '' : 'filter:brightness(0);opacity:.18'}` }), el('div', '', { text: has ? it.name : '?', style: { fontSize: '30px', marginTop: '4px' } })]);
    if (it.id === R.GOLDEN && has) c.style.background = 'linear-gradient(#fff3b0,#ffd84d)';
    if (has) tap(c, () => { sfx('tap'); if (it.id !== R.GOLDEN) say('word', it.id, it.name); });
    grid.append(c);
  }
  s.append(grid);
}

const gemPill = (parent, x, y) => parent.append(el('div', 'abs', { style: { left: x + 'px', top: y + 'px', display: 'flex', alignItems: 'center', gap: '8px', background: '#fffd', padding: '6px 18px 6px 10px', borderRadius: '30px', fontSize: '34px', color: '#5a3b1f', boxShadow: '0 4px 0 #0002' } }, [img('ui/gem.webp', '', { style: 'width:44px;height:44px;object-fit:contain' }), el('span', '', { text: String(St.get().gems || 0) })]));
const ANCHOR = { head: { l: 50, t: 4, w: 56 }, eyes: { l: 50, t: 36, w: 58 }, neck: { l: 50, t: 80, w: 40 }, hand: { l: 88, t: 6, w: 38 } };
export function room() {
  const S = St.get(); const s = bgScreen('island1', 'room');
  roundBtn(s, 'btn_back', 24, 20, () => home(), { small: true });
  const box = el('div', 'abs bob', { style: { left: '50%', top: '60px', width: '300px', transform: 'translateX(-50%)' } });
  const m = mascot('idle'); m.style.width = '100%'; box.append(m);
  let layer = null;
  const wear = (id) => {
    layer?.remove(); layer = null; S.equipped = id || null; St.save(); if (!id) return;
    const a = ANCHOR[R.ITEMS[id].slot]; layer = img(`items/${id}.webp`, 'abs', { style: { left: a.l + '%', top: a.t + '%', width: a.w + '%', transform: 'translateX(-50%)' } }); box.append(layer);
  };
  s.append(box); if (S.equipped) wear(S.equipped);
  const tray = el('div', 'abs panel', { style: { left: '60px', right: '60px', bottom: '24px', display: 'flex', gap: '14px', justifyContent: 'center', flexWrap: 'wrap' } });
  for (const [id, v] of Object.entries(R.ITEMS)) {
    const has = S.items[id]; const price = R.PRICE[v.tier] || 6; const can = (S.gems || 0) >= price;
    const c = el('div', 'card', { style: { position: 'relative', width: '96px', height: '96px', borderWidth: '4px', borderRadius: '20px' } }, [img(`items/${id}.webp`, '', { style: `width:70px;height:70px;object-fit:contain;${has ? '' : 'filter:brightness(0);opacity:.2'}` })]);
    if (!has) c.append(el('div', '', { style: { position: 'absolute', left: '50%', bottom: '-14px', transform: 'translateX(-50%)', display: 'flex', alignItems: 'center', gap: '2px', background: can ? '#ffe27a' : '#eee', borderRadius: '16px', padding: '0 10px', fontSize: '24px', whiteSpace: 'nowrap', border: '3px solid #fff' } }, [img('ui/gem.webp', '', { style: 'width:26px;height:26px' }), el('span', '', { text: String(price) })]));
    if (has) tap(c, () => { sfx('tap'); wear(S.equipped === id ? null : id); burst(640, 200, { n: 10 }); });
    else tap(c, () => { if (!can) { sfx('wrong'); toast(`보석이 ${price - (S.gems || 0)}개 더 필요해요. 보물상자에서 모아요!`, 2200); return; } S.gems -= price; S.items[id] = true; S.equipped = id; St.save(); sfx('golden'); room(); });
    tray.append(c);
  }
  s.append(tray); gemPill(s, 1090, 24);
  s.append(el('div', 'bubble', { style: { left: '50%', top: '16px', transform: 'translateX(-50%)' }, text: '별콩이 방' }));
}

// ── 모험 ──────────────────────────────────────────────
const ctxFor = (n) => ({ island: n, screen: (bg) => { const s = bgScreen(bg || 'island' + n, 'game'); homeBtn(s); return s; }, toast });

async function adventure(n) {
  const S = St.get(); const isl = island(n);
  Se.newSession(n);
  const t0 = Date.now(); window.__playing = true;
  // 어느 단계에서 오류가 나도 멈추지 않고 다음 단계로 (기록은 부모 화면에서 확인)
  const safe = async (name, fn) => { try { return await fn(); } catch (e) { St.logError(name, e); return null; } };
  try {
    await safe('intro', () => intro(n));
    const ctx = ctxFor(n);
    for (let core = 0; core < 3; core++) {
      const unlocked = Object.keys(GAMES).filter((g) => UNLOCK_ISLAND[g] <= n);
      const g = await doors(n, core, unlocked);
      await safe('game:' + g, () => GAMES[g].run(ctx)); Se.sess.games.push(g); S.lastGames = [g, ...S.lastGames].slice(0, 2); St.save();
    }
    await safe('boss', () => boss.run(ctxFor(n)));
    await safe('chest', () => chest(n));
    await safe('results', () => results(n));
  } finally { window.__playing = false; St.addPlayTime((Date.now() - t0) / 1000 * 0); St.save(); }
  home();
}

// 새 글자 소개 (섬마다 1회)
async function intro(n) {
  const S = St.get(); const isl = island(n); const key = 'island' + n;
  if (S.introduced[key]) return;
  const s = bgScreen('island' + n, 'intro'); homeBtn(s);
  await new Promise(async (resolve) => {
    const next = el('div', 'bigplay', { style: { left: '1040px', top: '500px', width: '150px', height: '150px', display: 'none' } }, [img('ui/btn_play.webp')]);
    tap(next, () => { S.introduced[key] = true; St.save(); resolve(); }); s.append(next);
    if (isl.new.length) {
      s.append(el('div', 'bubble', { style: { left: '50%', top: '24px', transform: 'translateX(-50%)' }, text: `${isl.name}의 새 글자 친구들` }));
      const hi = say('line', 'new_letters');
      const per = Math.ceil(isl.new.length / 2), fs = [];
      isl.new.forEach((j, i) => {
        const L = C.letterMap[j]; const row = Math.floor(i / per), col = i % per;
        const f = fairy(j, L.kind, { x: 640 - per * 100 + col * 200 + (L.kind === 'vow' ? 30 : 0), y: 170 + row * 240 }); f.style.opacity = 0; f.style.cursor = 'pointer'; f.style.pointerEvents = 'auto';
        tap(f, async () => { f.classList.remove('wobble'); void f.offsetWidth; f.classList.add('wobble'); const c = center(f); burst(c.x, c.y, { n: 8 }); await say('name', L.id, L.name); });
        s.append(f); fs.push(f);
      });
      await Promise.race([hi, sleep(6000)]); await sleep(300);
      for (const f of fs) { f.style.opacity = 1; f.classList.add('popin'); sfx('pop'); const L = C.letterMap[f.dataset.jamo]; await say('name', L.id, L.name); await sleep(250); }
    } else if (n === 4) {   // 받침 소개: ㄱ + ㅗ + ㅁ = 곰
      s.append(el('div', 'bubble', { style: { left: '50%', top: '24px', transform: 'translateX(-50%)' }, text: '받침: 글자 아래의 친구' }));
      const parts = [['ㄱ', 'cons', 300, 140], ['ㅗ', 'vow', 460, 140], ['ㅁ', 'cons', 400, 340]];
      for (const [j, k, x, y] of parts) { const f = fairy(j, k, { x, y }); f.classList.add('popin'); s.append(f); sfx('pop'); await say('name', j, C.letterMap[j].name); await sleep(200); }
      await sleep(500); sfx('merge'); const w = img('words/gom.webp', 'abs popin', { style: { left: '720px', top: '180px', width: '260px' } }); s.append(w, el('div', 'bubble popin', { style: { left: '760px', top: '460px', fontSize: '90px' }, text: '곰' })); await say('word', 'gom', '곰');
    } else {
      s.append(el('div', 'bubble', { style: { left: '50%', top: '24px', transform: 'translateX(-50%)' }, text: '글자를 보고 읽어 봐요' }));
      const w = img('words/nabi.webp', 'abs popin', { style: { left: '420px', top: '200px', width: '260px' } }); s.append(w, el('div', 'bubble popin', { style: { left: '740px', top: '260px', fontSize: '110px' }, text: '나비' })); await say('word', 'nabi', '나비');
    }
    next.style.display = 'block'; next.classList.add('popin');
  });
}

// 문 3개 중 하나 고르기 (결정 지점)
function doors(n, core, unlocked) {
  const S = St.get(); const s = bgScreen('island' + n, 'doors-scr'); homeBtn(s);
  const dots = el('div', 'progress-dots'); for (let i = 0; i < 4; i++) dots.append(el('i', i < core ? 'on' : '')); s.append(dots);
  const last = S.lastGames[0];
  let opts = unlocked.filter((g) => g !== last); if (opts.length < 3) opts = unlocked;
  opts = shuffle(opts).slice(0, 3); if (opts.length < 3) opts = shuffle([...opts, ...unlocked]).slice(0, 3);
  const row = el('div', 'doors');
  return new Promise((resolve) => {
    opts.forEach((g, i) => {
      const isNew = UNLOCK_ISLAND[g] > 1 && UNLOCK_ISLAND[g] === n && (S.islandSessions[n] || 0) < 2;
      const d = el('div', 'door popin', { 'data-game': g, style: { animationDelay: i * 120 + 'ms' } }, [img(`ui/door_${DOOR_IMG[g] || g}.webp`, '', DOOR_FILTER[g] ? { style: `filter:${DOOR_FILTER[g]}` } : undefined), el('div', '', { text: GAME_NAME[g], style: { position: 'absolute', left: 0, right: 0, bottom: '26px', textAlign: 'center', fontSize: '34px', color: '#7a4a1a' } }), isNew ? el('div', 'new', { text: '새로!' }) : null]);
      tap(d, async () => { sfx('door'); burst(...Object.values(center(d)), { n: 10 }); await sleep(450); resolve(g); }); row.append(d);
    });
    s.append(row); const m = mascot('idle', 'corner-mascot bob'); s.append(m); say('line', 'door');
  });
}

// 보상 상자: 3개 중 1개 선택
async function chest(n) {
  const S = St.get(); const s = bgScreen('island' + n, 'chest'); s.append(el('div', 'abs', { style: { inset: 0, background: '#0005' } }));
  const rolls = R.rollThree(S); say('line', 'chest_pick'); sfx('whoosh');
  await new Promise((resolve) => {
    let picked = false;
    rolls.forEach((r, i) => {
      const c = img('items/chest_closed.webp', 'abs bob', { style: { left: 150 + i * 340 + 'px', top: '220px', width: '300px', animationDelay: -i * .5 + 's' } });
      c.style.pointerEvents = 'auto'; tap(c, async () => {
        if (picked) return; picked = true; sfx('chest'); c.src = 'assets/items/chest_open.webp'; c.classList.remove('bob'); c.classList.add('popin');
        const p = center(c); burst(p.x, p.y, { n: 30, spread: 340 });
        rolls.forEach((o, j) => { if (j !== i) { const o2 = s.children[2 + j]; if (o2) { o2.style.opacity = .5; o2.style.filter = 'grayscale(.6)'; } } });
        R.claim(S, r); toast(`보석 +${r.kind === 'gem' ? 3 : (R.GEM_BONUS[r.tier] || 1)}`, 1800); await showReward(r, null, s); resolve();
      });
      s.append(c);
    });
  });
}

const rewardSrc = (r) => (r.kind === 'sticker' ? (r.id === R.GOLDEN ? 'chars/evo4_captain.webp' : `words/${r.id}.webp`) : r.kind === 'item' ? `items/${r.id}.webp` : 'ui/gem.webp');
const rewardName = (r) => (r.kind === 'sticker' ? R.stickerName(r.id) : r.kind === 'item' ? R.ITEMS[r.id].name : '무지개 보석');
async function showReward(r, title) {
  const box = el('div', 'panel popin', { style: { textAlign: 'center', minWidth: '520px' } }, [
    title ? el('div', '', { text: title, style: { fontSize: '40px' } }) : null,
    img(rewardSrc(r), r.tier === 'legend' ? 'glow' : '', { style: 'width:280px;height:280px;object-fit:contain' }), el('div', '', { text: rewardName(r), style: { fontSize: '64px' } }),
    r.tier === 'legend' ? el('div', '', { text: '✨ 전설 ✨', style: { fontSize: '36px', color: '#ff8a3d' } }) : r.tier === 'special' ? el('div', '', { text: '특별!', style: { fontSize: '36px', color: '#b79cff' } }) : null]);
  const o = overlay(box); sfx(r.tier === 'legend' ? 'golden' : 'correct'); burst(640, 300, { n: 30, spread: 400 });
  say('line', 'new_card').then(() => { if (r.kind === 'sticker' && r.id !== R.GOLDEN) return say('word', r.id, rewardName(r)); });
  await sleep(600);
  await new Promise((resolve) => { const ok = el('div', 'bigplay', { style: { position: 'relative', width: '120px', height: '120px', margin: '12px auto 0', animation: 'pulse 1.6s infinite' } }, [img('ui/btn_play.webp')]); tap(ok, resolve); box.append(ok); });
  o.close();
}

// 결과: 별 정산, 부화/진화, 섬 진행
async function results(n) {
  const S = St.get(); const before = S.stage;
  S.sessions++; S.islandSessions[n] = (S.islandSessions[n] || 0) + 1; S.calendar[today()] = true;
  let bonus = 15; S.stars += bonus; Se.sess.stars += bonus;
  if (S.sessions === 1 && S.stars < St.STAGE_AT[1]) { const top = St.STAGE_AT[1] - S.stars; S.stars += top; Se.sess.stars += top; bonus += top; }   // 첫 회차에 반드시 부화
  S.stage = St.stageFor(S.stars);
  let unlockedNew = false;
  if (S.islandSessions[n] >= St.SESSIONS_PER_ISLAND && S.unlocked === n && n < 5) { S.unlocked = n + 1; unlockedNew = true; }
  St.save();
  const s = bgScreen('island' + n, 'results'); s.append(el('div', 'abs', { style: { inset: 0, background: '#0004' } }));
  const h = hud(s); h.shown = S.stars - Se.sess.stars; h.refresh(false);
  const m = mascot('idle', 'abs bob'); m.src = `assets/chars/${before === 0 ? 'evo1_egg' : 'pose_cheer'}.webp`; Object.assign(m.style, { left: '470px', top: '140px', width: '340px' }); s.append(m);
  const panel = el('div', 'bubble popin', { style: { left: '50%', top: '30px', transform: 'translateX(-50%)', fontSize: '60px', display: 'flex', alignItems: 'center', gap: '14px' } }, [img('ui/star.webp', '', { style: 'width:70px' }), el('span', '', { text: `+${Se.sess.stars}` })]);
  s.append(panel); sfx('star'); await sleep(900); h.refresh(true);
  s.append(el('div', 'bubble popin', { style: { left: '50%', top: '520px', transform: 'translateX(-50%)', fontSize: '40px' }, text: `맞힌 것 ${Se.sess.right}개  ·  최고 연속 ${Se.sess.bestCombo}` }));
  if (n < 5) { const d = Math.min(S.islandSessions[n], St.SESSIONS_PER_ISLAND), left = St.SESSIONS_PER_ISLAND - d; const row = el('div', 'bubble popin', { style: { left: '40px', top: '560px', fontSize: '30px', display: 'flex', gap: '10px', alignItems: 'center' } }, [el('span', '', { text: left > 0 ? `${island(n + 1).name}까지` : `${island(n + 1).name} 열림!` })]); for (let k = 0; k < St.SESSIONS_PER_ISLAND; k++) row.append(img(k < d ? 'ui/star.webp' : 'ui/star_empty.webp', '', { style: 'width:44px' })); s.append(row); }
  await sleep(1800);
  if (S.stage > before) await evolve(before, S.stage);
  if (unlockedNew) { toast(`${island(n + 1).name}이 열렸어요!`, 2600); sfx('golden'); await sleep(1800); }
  const done = el('div', 'bigplay', { style: { left: '560px', top: '560px', width: '140px', height: '140px' } }, [img('ui/btn_play.webp')]); s.append(done);
  say('line', 'bye');
  await new Promise((resolve) => tap(done, resolve));
}

async function evolve(from, to) {
  const wrap = el('div', 'abs', { style: { inset: 0 } });
  const o = overlay(wrap); o.style.background = '#fffbe6f0';
  const old = img(`chars/${MASCOT_IMG[from]}.webp`, 'abs', { style: { left: '440px', top: '130px', width: '400px' } }); wrap.append(old);
  await sleep(400); old.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.2) rotate(-6deg)' }, { transform: 'scale(.9) rotate(6deg)' }, { transform: 'scale(1.3)', filter: 'brightness(3)' }], { duration: 1600 });
  sfx(from === 0 ? 'hatch' : 'evolve'); await sleep(1500); old.remove();
  const nw = img(`chars/${MASCOT_IMG[to]}.webp`, 'abs popin', { style: { left: '440px', top: '130px', width: '400px' } }); wrap.append(nw);
  burst(640, 330, { n: 44, spread: 520 }); say('line', from === 0 ? 'hatch' : 'evolve'); await sleep(3200);
  o.close();
}

export { ctxFor };
