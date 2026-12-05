// 그림자 맞추기: 새까만 그림자를 보고 어떤 낱말인지 글자를 읽어서 고른다
import { el, img, tap, sleep, pick, center, burst, shuffle } from '../util.js';
import { wordPool } from '../data.js';
import { say, sfx } from '../audio.js';
import * as Se from '../session.js';
import { hud, mascot, roundBtn } from '../ui.js';

export async function run(ctx) {
  const root = ctx.screen('island' + ctx.island);
  const h = hud(root); const m = mascot('idle', 'corner-mascot bob'); root.append(m);
  const ROUNDS = 4; let right = 0;
  const pool = wordPool(ctx.island);
  await say('line', 'shadow_intro');
  for (let r = 0; r < ROUNDS; r++) {
    const fresh = pool.filter((w) => !Se.sess.used.has(w.img));
    const w = pick(fresh.length ? fresh : pool); Se.sess.used.add(w.img);
    const dis = shuffle(pool.filter((x) => x.img !== w.img && x.w[0] !== w.w[0])).slice(0, 2);
    const opts = shuffle([w, ...dis]);
    const layer = el('div', 'abs', { style: { inset: 0 } }); root.append(layer);
    const hear = () => say('word', w.img, w.w);
    roundBtn(layer, 'btn_sound', 1150, 22, hear, { small: true });
    const card = el('div', 'card popin', { style: { left: '470px', top: '70px', width: '340px', height: '320px' } });
    const pic = img(`words/${w.img}.webp`, '', { style: 'width:78%;height:78%;object-fit:contain;filter:brightness(0) opacity(.82);transition:filter .5s' });
    card.append(pic, el('div', 'abs', { style: { left: 0, right: 0, bottom: '6px', textAlign: 'center', fontSize: '44px', color: '#5a3b1f' }, text: '누구일까?' })); layer.append(card);
    let done = false, wrongs = 0;
    const row = el('div', 'abs', { style: { left: 0, right: 0, top: '470px', display: 'flex', justifyContent: 'center', gap: '36px' } }); layer.append(row);
    await new Promise((resolve) => {
      opts.forEach((o) => {
        const c = el('div', 'card popin', { style: { position: 'relative', width: '280px', height: '160px', fontSize: '84px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#5a3b1f', cursor: 'pointer' }, text: o.w });
        c.dataset.id = o.img; tap(c, async () => {
          if (done) return;
          if (o.img === w.img) {
            done = true; sfx('merge'); pic.style.filter = 'none'; card.lastChild.textContent = w.w; c.style.background = '#ffe27a';
            const pos = center(card); burst(pos.x, pos.y, { n: 20 });
            if (wrongs === 0) { right++; Se.recordStat([], true); }
            await Se.correct(pos, { hudApi: h, mascotEl: m, firstTry: false });
            await hear(); await sleep(500); resolve();
          } else {
            wrongs++; Se.wrong({ mascotEl: m, firstTry: false });
            c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); c.style.opacity = .5;
            if (wrongs === 1) await Se.retryLine();
            if (wrongs >= 2) { row.querySelector(`[data-id="${w.img}"]`)?.classList.add('glow'); hear(); }
          }
        });
        row.append(c);
      });
    });
    layer.remove();
  }
  return { right, rounds: ROUNDS };
}
