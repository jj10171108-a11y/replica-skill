// 빠진 글자 채우기: 그림을 보고, 낱말에서 비어 있는 글자를 골라 채운다
import { el, img, tap, sleep, rand, pick, center, burst, shuffle } from '../util.js';
import { wordPool, sylPool } from '../data.js';
import { say, sfx } from '../audio.js';
import * as Se from '../session.js';
import { hud, mascot, roundBtn } from '../ui.js';

export async function run(ctx) {
  const root = ctx.screen('island' + ctx.island);
  const h = hud(root); const m = mascot('idle', 'corner-mascot bob'); root.append(m);
  const ROUNDS = 4; let right = 0;
  const pool = wordPool(ctx.island).filter((w) => w.syl.length >= 2);
  await say('line', 'blank_intro');
  for (let r = 0; r < ROUNDS; r++) {
    const fresh = pool.filter((w) => !Se.sess.used.has(w.img));
    const w = pick(fresh.length ? fresh : pool); Se.sess.used.add(w.img);
    const hole = Math.floor(Math.random() * w.syl.length), ans = w.syl[hole];
    const others = shuffle([...new Set([...pool.flatMap((x) => x.syl), ...sylPool(ctx.island)])].filter((s) => s !== ans && s.length === 1)).slice(0, 2);
    const opts = shuffle([ans, ...others]);
    const layer = el('div', 'abs', { style: { inset: 0 } }); root.append(layer);
    roundBtn(layer, 'btn_sound', 1150, 22, () => say('word', w.img, w.w), { small: true });
    layer.append(el('div', 'card popin', { style: { left: '470px', top: '90px', width: '340px', height: '300px' } }, [img(`words/${w.img}.webp`, '', { style: 'width:78%;height:78%;object-fit:contain' })]));
    const word = el('div', 'abs', { style: { left: 0, right: 0, top: '410px', display: 'flex', justifyContent: 'center', gap: '16px' } });
    const boxes = w.syl.map((s, i) => el('div', 'card', { style: { position: 'relative', width: '130px', height: '150px', fontSize: '96px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#5a3b1f' }, text: i === hole ? '?' : s }));
    boxes.forEach((b) => word.append(b)); layer.append(word);
    let done = false, wrongs = 0;
    const row = el('div', 'abs', { style: { left: 0, right: 0, top: '580px', display: 'flex', justifyContent: 'center', gap: '30px' } });
    layer.append(row);
    await new Promise((resolve) => {
      opts.forEach((o) => {
        const c = el('div', 'card popin', { style: { position: 'relative', width: '150px', height: '120px', fontSize: '76px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#5a3b1f', cursor: 'pointer' }, text: o });
        c.dataset.id = o; tap(c, async () => {
          if (done) return;
          if (o === ans) {
            done = true; sfx('merge'); boxes[hole].textContent = ans; boxes[hole].style.background = '#ffe27a'; boxes[hole].classList.add('popin');
            const pos = center(boxes[hole]); burst(pos.x, pos.y, { n: 18 });
            if (wrongs === 0) { right++; Se.recordStat([], true); }
            await Se.correct(pos, { hudApi: h, mascotEl: m, firstTry: false });
            await say('word', w.img, w.w); await sleep(500); resolve();
          } else {
            wrongs++; Se.wrong({ mascotEl: m, firstTry: false });
            c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake');
            if (wrongs === 1) await Se.retryLine();
            if (wrongs >= 2) row.querySelector(`[data-id="${ans}"]`)?.classList.add('glow');
          }
        });
        row.append(c);
      });
      sleep(400).then(() => say('word', w.img, w.w));
    });
    layer.remove();
  }
  return { right, rounds: ROUNDS };
}
