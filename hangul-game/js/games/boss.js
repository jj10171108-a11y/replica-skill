// 쉿구름 보스전: 배운 소리를 들려주면 쉿구름이 풀려난다 (복습 총정리, 벌 없음)
import { el, img, tap, sleep, rand, center, burst, shuffle } from '../util.js';
import { genQuestion } from '../data.js';
import { say, sfx } from '../audio.js';
import * as Se from '../session.js';
import { hud, mascot, roundBtn } from '../ui.js';

export async function run(ctx) {
  const root = ctx.screen('island' + ctx.island);
  const h = hud(root); const m = mascot('idle', 'corner-mascot bob'); root.append(m);
  const cloud = img('chars/cloud_boss.webp', 'abs', { style: { left: '820px', top: '60px', width: '360px', zIndex: 5 } }); root.append(cloud);
  cloud.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-18px)' }, { transform: 'translateY(0)' }], { duration: 2600, iterations: Infinity, easing: 'ease-in-out' });
  const hearts = el('div', 'abs', { style: { left: '850px', top: '30px', display: 'flex', gap: '8px', zIndex: 6 } });
  const HP = 3; const hs = []; for (let i = 0; i < HP; i++) { const x = img('ui/heart.webp', '', { style: 'width:56px' }); hs.push(x); hearts.append(x); } root.append(hearts);
  await say('line', 'boss_intro');
  let right = 0;
  for (let r = 0; r < HP; r++) {
    const q = genQuestion(ctx.island, Se.sess.used, r === HP - 1 ? undefined : undefined); Se.sess.used.add(q.key);
    const layer = el('div', 'abs', { style: { inset: 0 } }); root.append(layer);
    const sound = () => (q.audio ? say(...q.audio) : null);
    let bubble;
    if (q.type === 'text_pic') { bubble = el('div', 'bubble popin', { style: { left: '40px', top: '40px', fontSize: '84px' }, text: q.word }); layer.append(bubble); }
    else roundBtn(layer, 'btn_sound', 40, 22, () => sound(), { small: true });
    const n = q.options.length, cw = 190, gap = 30, x0 = (1280 - (n * cw + (n - 1) * gap)) / 2 - 60;
    const cards = q.options.map((o, i) => {
      const c = el('div', 'card popin', { style: { left: x0 + i * (cw + gap) + 'px', top: '390px', width: cw + 'px', height: '230px', fontSize: '96px', animationDelay: i * 90 + 'ms' } });
      if (o.img) c.append(img(`words/${o.img}.webp`)); else c.textContent = o.label; c.dataset.id = o.id; layer.append(c); return c;
    });
    await sleep(600); sound();
    let wrongs = 0, done = false;
    await new Promise((resolve) => { for (const c of cards) tap(c, async () => {
      if (done) return;
      if (c.dataset.id === q.target) {
        done = true; const from = center(c); sfx('boss_hit');
        const beam = img('ui/star.webp', 'fxp', { style: 'width:90px' }); beam.style.left = from.x + 'px'; beam.style.top = from.y + 'px'; document.getElementById('fx').append(beam);
        const to = center(cloud); const a = beam.animate([{ transform: 'translate(-50%,-50%) scale(1) rotate(0)' }, { transform: `translate(calc(-50% + ${to.x - from.x}px), calc(-50% + ${to.y - from.y}px)) scale(1.6) rotate(540deg)` }], { duration: 650, easing: 'ease-in' });
        await new Promise((r2) => (a.onfinish = r2)); beam.remove(); burst(to.x, to.y, { n: 18 });
        cloud.classList.remove('shake'); void cloud.offsetWidth; cloud.classList.add('shake'); hs[r].style.filter = 'grayscale(1) opacity(.4)';
        if (wrongs === 0) { right++; Se.recordStat(q.stat, true); }
        await Se.correct(from, { hudApi: h, mascotEl: m, firstTry: false });
        if (q.audio) await say(...q.audio); else await say('word', q.target, q.word);
        resolve();
      } else {
        wrongs++; Se.wrong({ stat: q.stat, mascotEl: m, firstTry: wrongs === 1 });
        c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); cloud.classList.remove('wobble'); void cloud.offsetWidth; cloud.classList.add('wobble');
        if (wrongs === 1) { await Se.retryLine(); sound(); } if (wrongs >= 2) cards.find((x) => x.dataset.id === q.target)?.classList.add('glow');
      }
    }); });
    layer.remove(); await sleep(200);
  }
  // 승리: 구름이 순해진다
  sfx('boss_win'); cloud.src = 'assets/chars/cloud_happy.webp'; cloud.classList.add('popin'); const c = center(cloud); burst(c.x, c.y, { n: 36, spread: 380 });
  await say('line', 'boss_win'); await sleep(1200);
  return { right, rounds: HP };
}
