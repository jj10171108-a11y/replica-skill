// 소리 풍선: 소리를 듣고 맞는 풍선을 터뜨린다
import { el, img, tap, sleep, rand, pick, center, burst, shuffle } from '../util.js';
import * as St from '../state.js';
import { genQuestion, wordText } from '../data.js';
import { say, sfx, urls } from '../audio.js';
import * as Se from '../session.js';
import { hud, mascot, roundBtn, react } from '../ui.js';

const COLORS = ['#ff7aa8', '#6cc0f5', '#7fd64f', '#ffb13d', '#b08cff', '#ff8e6e'];

export async function run(ctx) {
  const root = ctx.screen('island' + ctx.island);
  const h = hud(root); const m = mascot('idle', 'corner-mascot bob'); root.append(m);
  const ROUNDS = 6;
  let right = 0;
  for (let r = 0; r < ROUNDS; r++) {
    const q = genQuestion(ctx.island, Se.sess.used);
    Se.sess.used.add(q.key);
    const layer = el('div', 'abs', { style: { inset: 0 } }); root.append(layer);
    const sound = () => (q.audio ? say(...q.audio) : null);
    let bubble = null;
    if (q.type === 'text_pic') {   // 낱말 읽기: 소리 없이 글자를 보고 그림 찾기
      bubble = el('div', 'bubble popin', { style: { left: '50%', top: '28px', transform: 'translateX(-50%)', fontSize: '84px' }, text: q.word }); layer.append(bubble);
    } else {
      const sp = roundBtn(layer, 'btn_sound', 1150, 22, () => sound(), { small: true }); sp.classList.add('speaker');
    }
    const n = q.options.length, W = 1280, gap = (W - 160) / n;
    const balloons = q.options.map((o, i) => {
      const color = COLORS[(i + r) % COLORS.length];
      const body = el('div', 'body' + (o.img ? ' pic' : ''), { style: { background: color, borderBottomColor: color } });
      if (o.img) body.append(img(`words/${o.img}.webp`, 'pic')); else body.textContent = o.label;
      if (o.kind === 'syl' || o.kind === 'cons' || o.kind === 'vow') body.style.fontSize = '104px';
      const b = el('div', 'balloon float', { style: { left: 80 + gap * i + gap / 2 - 95 + 'px', top: 560 + 'px', '--dur': rand(2.6, 3.8) + 's', '--dl': -rand(0, 2) + 's' } }, [body, el('div', 'string')]);
      b.dataset.id = o.id; layer.append(b);
      b.animate([{ top: '760px', opacity: 0 }, { top: rand(250, 330) + 'px', opacity: 1 }], { duration: 700 + i * 120, easing: 'cubic-bezier(.2,1.2,.4,1)', fill: 'forwards' });
      return b;
    });
    await sleep(500);
    sound();
    if (Math.random() < .12) goldenFairy(ctx, layer, h);
    let wrongs = 0, done = false;
    await new Promise((resolve) => {
      for (const b of balloons) tap(b, async () => {
        if (done) return;
        if (b.dataset.id === q.target) {
          done = true; sfx('pop');
          const pos = center(b); b.remove(); burst(pos.x, pos.y, { n: 16 });
          if (wrongs === 0) { Se.recordStat(q.stat, true); right++; }   // 오답은 첫 오답 때 이미 기록됨
          await Se.correct(pos, { hudApi: h, mascotEl: m, stat: q.stat, firstTry: false });
          if (q.audio) await say(...q.audio); else await say('word', q.target, q.word);
          resolve();
        } else {
          wrongs++; Se.wrong({ stat: q.stat, mascotEl: m, firstTry: wrongs === 1 });
          b.classList.remove('wobble'); void b.offsetWidth; b.classList.add('wobble');
          if (wrongs === 1) { await Se.retryLine(); if (q.audio) sound(); }
          if (wrongs >= 2) { const c = balloons.find((x) => x.dataset.id === q.target); c?.classList.add('glow'); }
        }
      });
    });
    balloons.forEach((b) => b.remove()); bubble?.remove(); await sleep(250); layer.remove();
  }
  return { right, rounds: ROUNDS };
}

// 황금 요정: 가끔 지나가는 깜짝 보상 (놓쳐도 벌 없음)
function goldenFairy(ctx, layer, h) {
  const f = el('div', 'abs', { style: { left: '-200px', top: '120px', width: '150px', zIndex: 30 } },
    [img('chars/fairy_c.webp', '', { style: 'width:150px;filter:sepia(1) saturate(5) hue-rotate(-8deg) brightness(1.15) drop-shadow(0 0 18px #ffd400)' })]);
  layer.append(f); say('line', 'golden');
  const a = f.animate([{ left: '-200px', top: '120px' }, { left: '500px', top: '60px' }, { left: '1480px', top: '150px' }], { duration: 6500, easing: 'linear', fill: 'forwards' });
  tap(f, async () => {
    a.cancel(); sfx('golden'); const p = center(f); burst(p.x, p.y, { n: 24, spread: 300 }); f.remove();
    const s = St.get(); s.gems++; St.save(); ctx.toast('💎 보석을 얻었어요!');
  });
  a.onfinish = () => f.remove();
}
