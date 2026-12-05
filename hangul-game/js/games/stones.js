// 징검다리 건너기: 소리를 듣고 맞는 돌을 밟으며 강을 건넌다 (별콩이가 한 칸씩 폴짝)
import { el, img, tap, sleep, pick, center, burst, shuffle } from '../util.js';
import { genQuestion } from '../data.js';
import { say, sfx } from '../audio.js';
import * as Se from '../session.js';
import { hud, mascot, roundBtn, react } from '../ui.js';

const STEPS = 4, X0 = 330, DX = 215, GOAL_X = 1130;
const YS = { 3: [250, 400, 550], 4: [200, 330, 460, 590] };

export async function run(ctx) {
  const root = ctx.screen('island' + ctx.island);
  const h = hud(root);
  // 강
  root.append(el('div', 'abs', { style: { left: 0, right: 0, top: '150px', height: '500px', background: 'linear-gradient(#6fc7ff99,#2f9be0aa)', borderTop: '8px solid #fff8', borderBottom: '8px solid #fff8' } }));
  root.append(el('div', 'abs', { style: { left: 0, top: '150px', width: '230px', height: '500px', background: '#8fd16a', borderRadius: '0 60px 60px 0', borderRight: '8px solid #fff8' } }));
  root.append(el('div', 'abs', { style: { right: 0, top: '150px', width: '230px', height: '500px', background: '#8fd16a', borderRadius: '60px 0 0 60px', borderLeft: '8px solid #fff8' } }));
  root.append(el('div', 'abs bob', { style: { left: GOAL_X - 20 + 'px', top: '330px', fontSize: '110px' }, text: '🏁' }));
  const hero = mascot('idle', 'abs'); Object.assign(hero.style, { width: '150px', left: '40px', top: '300px', zIndex: 5, pointerEvents: 'none' }); root.append(hero);
  const hop = async (x, y) => {
    const a = hero.animate([{ left: hero.style.left, top: hero.style.top }, { left: parseFloat(hero.style.left) + (x - parseFloat(hero.style.left)) / 2 + 'px', top: Math.min(y, parseFloat(hero.style.top)) - 110 + 'px', offset: .5 }, { left: x + 'px', top: y + 'px' }], { duration: 520, easing: 'ease-in-out', fill: 'forwards' });
    await new Promise((r2) => (a.onfinish = r2)); hero.style.left = x + 'px'; hero.style.top = y + 'px'; a.cancel();
  };
  let right = 0;
  await say('line', 'stones_intro');
  for (let r = 0; r < STEPS; r++) {
    const q = genQuestion(ctx.island, Se.sess.used, 'sound_syl'); Se.sess.used.add(q.key);
    const opts = q.options.slice(0, ctx.island >= 4 ? 4 : 3); if (!opts.some((o) => o.id === q.target)) opts[0] = q.options.find((o) => o.id === q.target);
    const ys = YS[opts.length] || YS[3], x = X0 + r * DX;
    const sound = () => say(...q.audio);
    const btn = roundBtn(root, 'btn_sound', 1150, 22, () => sound(), { small: true });
    let done = false, wrongs = 0; const stones = [];
    await new Promise(async (resolve) => {
      opts.forEach((o, i) => {
        const st = el('div', 'abs popin', { 'data-id': o.id, style: { left: x - 80 + 'px', top: ys[i] - 20 + 'px', width: '160px', height: '110px', borderRadius: '50%', background: 'radial-gradient(#f3ead8,#bdb09a)', border: '6px solid #fff', boxShadow: '0 10px 0 #0003', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '70px', color: '#5a3b1f', cursor: 'pointer', touchAction: 'none', animationDelay: i * 80 + 'ms' }, text: o.label });
        tap(st, async () => {
          if (done) return;
          if (o.id === q.target) {
            done = true; sfx('pop'); stones.forEach((s2) => { if (s2 !== st) s2.style.opacity = .35; });
            await hop(x, ys[i] - 70); const pos = center(st);
            if (wrongs === 0) { Se.recordStat(q.stat, true); right++; }
            await Se.correct(pos, { hudApi: h, mascotEl: hero, stat: q.stat, firstTry: false });
            await say(...q.audio); await sleep(250); resolve();
          } else {
            wrongs++; Se.wrong({ stat: q.stat, mascotEl: hero, firstTry: wrongs === 1 });
            st.classList.remove('shake'); void st.offsetWidth; st.classList.add('shake'); st.style.opacity = .45;
            if (wrongs === 1) { await Se.retryLine(); sound(); }
            if (wrongs >= 2) stones.find((s2) => s2.dataset.id === q.target)?.classList.add('glow');
          }
        });
        root.append(st); stones.push(st);
      });
      await sleep(500); sound();
    });
    btn?.remove();
    stones.forEach((s2) => { s2.classList.remove('glow'); s2.style.pointerEvents = 'none'; delete s2.dataset.id; });   // 지나온 돌은 더 누르지 못하게
  }
  await hop(GOAL_X - 40, 320); sfx('golden'); burst(GOAL_X, 340, { n: 30, spread: 300 }); react(hero, 'cheer'); await sleep(900);
  return { right, rounds: STEPS };
}
