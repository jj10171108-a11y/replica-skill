// 짝꿍 찾기: 그림 카드와 글자 카드를 뒤집어 같은 낱말끼리 짝을 맞춘다
import { el, img, tap, sleep, rand, shuffle, center, burst } from '../util.js';
import { genMatch } from '../data.js';
import { say, sfx } from '../audio.js';
import * as Se from '../session.js';
import { hud, mascot } from '../ui.js';

export async function run(ctx) {
  const root = ctx.screen('island' + ctx.island);
  const h = hud(root); const m = mascot('idle', 'corner-mascot bob'); root.append(m);
  const ROUNDS = 2; let right = 0;
  await say('line', 'match_intro');
  for (let r = 0; r < ROUNDS; r++) {
    const words = genMatch(ctx.island, Se.sess.used, 3); words.forEach((w) => Se.sess.used.add(w.img));
    const layer = el('div', 'abs', { style: { inset: 0 } }); root.append(layer);
    const deck = shuffle(words.flatMap((w) => [{ w, t: 'pic' }, { w, t: 'txt' }]));
    const cols = 3, cw = 210, ch = 250, gx = 40, gy = 30, x0 = (1280 - (cols * cw + (cols - 1) * gx)) / 2, y0 = 110;
    const cards = deck.map((d, i) => {
      const x = x0 + (i % cols) * (cw + gx), y = y0 + Math.floor(i / cols) * (ch + gy);
      const front = d.t === 'pic' ? [img(`words/${d.w.img}.webp`)] : [el('span', '', { text: d.w.w, style: { fontSize: d.w.w.length > 2 ? '66px' : '84px' } })];
      const c = el('div', 'card', { style: { left: x + 'px', top: y + 'px', width: cw + 'px', height: ch + 'px', perspective: '800px' } });
      const inner = el('div', 'abs', { style: { inset: 0, transition: 'transform .45s', transformStyle: 'preserve-3d' } });
      const f = el('div', 'abs', { style: { inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', backfaceVisibility: 'hidden', background: '#fffdf5', borderRadius: '20px' } }, front);
      const b = el('div', 'abs', { style: { inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', backfaceVisibility: 'hidden', transform: 'rotateY(180deg)', background: 'linear-gradient(135deg,#b79cff,#8fd3ff)', borderRadius: '20px' } }, [img('ui/star.webp', '', { style: 'width:110px;opacity:.9' })]);
      // 기본은 앞면이 보이도록(외우기 시간) → 뒤집으면 뒷면
      inner.style.transform = 'rotateY(0deg)'; inner.append(f, b); c.append(inner); layer.append(c);
      Object.assign(c, { d, inner, up: true, matched: false });
      return c;
    });
    const flip = (c, up) => { c.up = up; c.inner.style.transform = up ? 'rotateY(0deg)' : 'rotateY(180deg)'; };
    await sleep(300); await say('line', 'tap_me').catch(() => {}); await sleep(900);   // 외울 시간
    cards.forEach((c) => flip(c, false)); sfx('flip');
    let first = null, locked = false, matched = 0, wrongs = 0;
    await new Promise((resolve) => {
      for (const c of cards) tap(c, async () => {
        if (locked || c.up || c.matched) return; flip(c, true); sfx('flip'); say('word', c.d.w.img, c.d.w.w);
        if (!first) { first = c; return; }
        const a = first; first = null; locked = true; await sleep(750);
        if (a.d.w.img === c.d.w.img && a.d.t !== c.d.t) {
          a.matched = c.matched = true; matched++; a.classList.add('glow'); c.classList.add('glow'); const p = center(c); burst(p.x, p.y, { n: 16 });
          await Se.correct(p, { hudApi: h, mascotEl: m, firstTry: false, praise: matched === 3 });
          if (wrongs === 0) right++;
          if (matched === 3) { await sleep(500); resolve(); }
        } else { wrongs++; Se.wrong({ mascotEl: m, firstTry: false }); flip(a, false); flip(c, false); sfx('flip'); }
        locked = false;
      });
    });
    layer.remove();
  }
  return { right, rounds: ROUNDS };
}
