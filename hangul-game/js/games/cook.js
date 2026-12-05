// 요리 대작전: 손님이 주문한 그림의 낱말을 글자 재료(음절)를 순서대로 냄비에 넣어 만든다
import { el, img, tap, sleep, rand, center, burst } from '../util.js';
import { genCook } from '../data.js';
import { say, sfx } from '../audio.js';
import * as Se from '../session.js';
import { hud, mascot, roundBtn } from '../ui.js';

export async function run(ctx) {
  const root = ctx.screen('island' + ctx.island);
  const h = hud(root); const m = mascot('idle', 'corner-mascot bob'); root.append(m);
  const ROUNDS = 3; let right = 0;
  await say('line', 'cook_intro');
  for (let r = 0; r < ROUNDS; r++) {
    const q = genCook(ctx.island, Se.sess.used); if (!q) break; Se.sess.used.add(q.word.img);
    const layer = el('div', 'abs', { style: { inset: 0 } }); root.append(layer);
    const w = q.word, N = w.syl.length;
    // 손님 + 주문 말풍선
    const cust = img('chars/pose_think.webp', 'abs bob', { style: { left: '930px', top: '210px', width: '260px' } });
    const order = el('div', 'bubble popin', { style: { left: '880px', top: '30px', padding: '10px 18px' } }, [img(`words/${w.img}.webp`, '', { style: 'width:150px;height:150px;object-fit:contain' })]);
    layer.append(cust, order); tap(order, () => say('word', w.img, w.w));
    roundBtn(layer, 'btn_sound', 1150, 22, () => say('word', w.img, w.w), { small: true }).style.left = '1160px';
    // 냄비 + 슬롯
    const pot = img('ui/door_cook.webp', 'abs', { style: { left: '300px', top: '240px', width: '260px' } }); layer.append(pot);
    const sx0 = 430 - (N * 150) / 2 + 0; const slots = [];
    for (let i = 0; i < N; i++) { const s = el('div', 'abs', { style: { left: sx0 + i * 160 + 'px', top: '120px', width: '140px', height: '150px', border: '6px dashed #fff', borderRadius: '26px', background: '#fff5' } }); slots.push(s); layer.append(s); }
    // 재료 카드
    const cards = q.cards.map((syl, i) => {
      const x = 640 - q.cards.length * 100 + i * 200 - 40;
      const c = el('div', 'card bob', { style: { left: x + 'px', top: '470px', width: '170px', height: '200px', fontSize: '100px', animationDelay: -rand(0, 2) + 's' }, text: syl }); c.dataset.syl = syl; layer.append(c); return c;
    });
    let next = 0, wrongs = 0, done = false, fin = false, busy = false;
    for (const c of cards) tap(c, async () => {
      if (done || busy || c.dataset.used) return; busy = true;
      const syl = c.dataset.syl; say('syl', syl, syl);
      if (syl === w.syl[next]) {
        c.dataset.used = 1; c.classList.remove('bob', 'glow'); sfx('pop');
        const s = slots[next]; const sp = { x: parseFloat(s.style.left) - 15, y: parseFloat(s.style.top) - 25 };
        c.style.transition = 'left .35s cubic-bezier(.3,1.3,.5,1), top .35s cubic-bezier(.3,1.3,.5,1)'; c.style.left = sp.x + 'px'; c.style.top = sp.y + 'px'; c.style.transform = 'scale(.82)';
        next++; await sleep(450);
        if (next === N) {
          done = true; sfx('merge'); pot.classList.add('wobble'); const pc = center(pot); burst(pc.x, pc.y, { n: 20 });
          const ans = el('div', 'bubble popin', { style: { left: '300px', top: '420px', fontSize: '80px', transform: 'translateX(-20%)' }, text: w.w }); layer.append(ans);
          if (wrongs === 0) { right++; Se.recordStat([], true); }
          await Se.correct(pc, { hudApi: h, mascotEl: m, firstTry: false });
          await say('word', w.img, w.w); cust.src = 'assets/chars/pose_cheer.webp'; await sleep(900); fin = true;
        }
      } else {
        wrongs++; Se.wrong({ mascotEl: m, firstTry: false }); c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake');
        if (wrongs === 1) await Se.retryLine(); if (wrongs >= 2) cards.find((x) => x.dataset.syl === w.syl[next] && !x.dataset.used)?.classList.add('glow');
      }
      busy = false;
    });
    await sleep(500); say('word', w.img, w.w);
    await new Promise((res) => { const iv = setInterval(() => { if (fin) { clearInterval(iv); res(); } }, 150); });
    layer.remove();
  }
  return { right, rounds: ROUNDS };
}
