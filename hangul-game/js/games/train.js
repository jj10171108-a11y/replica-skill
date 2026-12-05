// 낱말 기차: 그림을 보고, 흩어진 글자 칸을 순서대로 기차에 태워 낱말을 완성한다
import { el, img, tap, sleep, pick, center, burst, shuffle } from '../util.js';
import { wordPool } from '../data.js';
import { say, sfx } from '../audio.js';
import * as Se from '../session.js';
import { hud, mascot, roundBtn } from '../ui.js';

const CAR_W = 170, GAP = 18;
const COLORS = ['#ff8f8f', '#ffc46b', '#8fd4ff', '#a5e58a'];
const car = (text, color, extra = {}) => el('div', 'abs', { style: { width: CAR_W + 'px', height: '150px', borderRadius: '26px', background: color, border: '6px solid #fff', boxShadow: '0 8px 0 #0003', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '92px', color: '#5a3b1f', ...extra }, text });
const wheels = (c) => { for (const x of [26, CAR_W - 70]) c.append(el('div', 'abs', { style: { left: x + 'px', bottom: '-22px', width: '44px', height: '44px', borderRadius: '50%', background: '#5a3b1f', border: '6px solid #fff' } })); return c; };

export async function run(ctx) {
  const root = ctx.screen('island' + ctx.island);
  const h = hud(root); const m = mascot('idle', 'corner-mascot bob'); root.append(m);
  const ROUNDS = 3; let right = 0;
  const pool = wordPool(ctx.island).filter((w) => w.syl.length >= 2 && w.syl.length <= 3);
  await say('line', 'train_intro');
  for (let r = 0; r < ROUNDS; r++) {
    const fresh = pool.filter((w) => !Se.sess.used.has(w.img));
    const w = pick(fresh.length ? fresh : pool); Se.sess.used.add(w.img);
    const n = w.syl.length, total = n * CAR_W + (n - 1) * GAP, x0 = 640 - total / 2 + 60;
    const layer = el('div', 'abs', { style: { inset: 0 } }); root.append(layer);
    roundBtn(layer, 'btn_sound', 1150, 22, () => say('word', w.img, w.w), { small: true });
    layer.append(el('div', 'card popin', { style: { left: '60px', top: '110px', width: '250px', height: '230px' } }, [img(`words/${w.img}.webp`, '', { style: 'width:80%;height:80%;object-fit:contain' })]));
    // 기차 선로와 빈 칸
    layer.append(el('div', 'abs', { style: { left: '0', right: '0', top: '470px', height: '16px', background: 'repeating-linear-gradient(90deg,#8a5a2b 0 40px,#c9965a 40px 54px)', borderRadius: '8px', opacity: .8 } }));
    const train = el('div', 'abs', { style: { left: 0, top: '300px', width: '1280px', height: '170px' } }); layer.append(train);
    const engine = wheels(el('div', 'abs', { style: { left: x0 - CAR_W - GAP + 'px', top: '10px', width: CAR_W - 30 + 'px', height: '150px', borderRadius: '26px 60px 26px 26px', background: '#6a8dff', border: '6px solid #fff', boxShadow: '0 8px 0 #0003', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '70px' }, text: '🚂' }));
    engine.style.left = x0 - (CAR_W - 30) - GAP + 'px'; train.append(engine);
    const slots = w.syl.map((s, i) => { const sl = wheels(el('div', 'abs', { style: { left: x0 + i * (CAR_W + GAP) + 'px', top: '10px', width: CAR_W + 'px', height: '150px', borderRadius: '26px', background: '#fff7', border: '6px dashed #fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '92px', color: '#5a3b1f' } })); train.append(sl); return sl; });
    // 흩어진 글자 칸
    const order = shuffle(w.syl.map((s, i) => ({ s, i })));
    const bank = el('div', 'abs', { style: { left: 0, right: 0, top: '540px', height: '170px' } }); layer.append(bank);
    let filled = 0, done = false, wrongs = 0;
    await new Promise((resolve) => {
      const bw = n * CAR_W + (n - 1) * 40;
      order.forEach((o, k) => {
        const c = car(o.s, COLORS[o.i % COLORS.length], { left: 640 - bw / 2 + k * (CAR_W + 40) + 'px', top: '10px', cursor: 'pointer', touchAction: 'none' }); c.classList.add('popin'); c.dataset.s = o.s;
        tap(c, async () => {
          if (done || c.dataset.used) return;
          if (o.s === w.syl[filled]) {
            c.dataset.used = 1; const idx = filled; filled++;
            sfx('merge'); say('syl', o.s, o.s);
            const sl = slots[idx]; sl.textContent = ''; sl.style.border = '6px solid #fff'; sl.style.background = COLORS[o.i % COLORS.length]; sl.textContent = o.s; sl.classList.add('popin');
            c.style.visibility = 'hidden';
            const p = center(sl); burst(p.x, p.y, { n: 8 });
            if (filled === n) {
              done = true; if (wrongs === 0) { right++; Se.recordStat([], true); }
              await sleep(500); await Se.correct(center(train), { hudApi: h, mascotEl: m, firstTry: false });
              await say('word', w.img, w.w);
              sfx('whoosh'); const go = train.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-30px)', offset: .15 }, { transform: 'translateX(1500px)' }], { duration: 1500, easing: 'ease-in', fill: 'forwards' });
              await new Promise((r2) => (go.onfinish = r2)); resolve();
            }
          } else {
            wrongs++; Se.wrong({ mascotEl: m, firstTry: false });
            c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake');
            if (wrongs === 1) await Se.retryLine();
            if (wrongs >= 2) [...bank.children].find((x) => x.dataset.s === w.syl[filled] && !x.dataset.used)?.classList.add('glow');
          }
        });
        bank.append(c);
      });
      sleep(400).then(() => say('word', w.img, w.w));
    });
    layer.remove();
  }
  return { right, rounds: ROUNDS };
}
