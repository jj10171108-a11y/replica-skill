// 두더지 요정 잡기: 소리를 듣고, 구멍에서 쏙 나오는 요정 중 맞는 글자·그림을 재빨리 누른다
import { el, img, tap, sleep, rand, pick, center, burst, shuffle } from '../util.js';
import { genQuestion } from '../data.js';
import { say, sfx } from '../audio.js';
import * as Se from '../session.js';
import { hud, mascot, roundBtn } from '../ui.js';

const HOLES = [[250, 250], [590, 250], [930, 250], [250, 470], [590, 470], [930, 470]];

export async function run(ctx) {
  const root = ctx.screen('island' + ctx.island);
  const h = hud(root); const m = mascot('idle', 'corner-mascot bob'); root.append(m);
  const ROUNDS = 4; let right = 0;
  await say('line', 'mole_intro');
  for (let r = 0; r < ROUNDS; r++) {
    const q = genQuestion(ctx.island, Se.sess.used, r % 2 ? 'sound_syl' : undefined);
    Se.sess.used.add(q.key);
    const layer = el('div', 'abs', { style: { inset: 0 } }); root.append(layer);
    const sound = () => (q.audio ? say(...q.audio) : null);
    if (q.type === 'text_pic') layer.append(el('div', 'bubble popin', { style: { left: '50%', top: '28px', transform: 'translateX(-50%)', fontSize: '84px' }, text: q.word }));
    else roundBtn(layer, 'btn_sound', 1150, 22, () => sound(), { small: true });
    const slots = HOLES.map(([x, y]) => {
      const hole = el('div', 'abs', { style: { left: x - 100 + 'px', top: y + 70 + 'px', width: '200px', height: '56px', borderRadius: '50%', background: 'radial-gradient(#3b2410, #5a3b1f)', boxShadow: '0 6px 0 #0003' } });
      const clip = el('div', 'abs', { style: { left: x - 110 + 'px', top: y - 90 + 'px', width: '220px', height: '190px', overflow: 'hidden', pointerEvents: 'none' } });
      layer.append(hole, clip); return { x, y, clip, busy: false };
    });
    let done = false, wrongs = 0, spawns = 0;
    const spawn = (slot, opt) => {
      slot.busy = true;
      const body = el('div', 'abs', { style: { left: '10px', top: '190px', width: '200px', height: '170px', pointerEvents: 'auto', cursor: 'pointer', touchAction: 'none' } });
      body.append(img('chars/fairy_c.webp', '', { style: 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain' }));
      const lab = opt.img ? img(`words/${opt.img}.webp`, '', { style: 'position:absolute;left:50%;top:44%;width:84px;height:84px;object-fit:contain;transform:translate(-50%,-50%)' })
        : el('div', 'abs', { style: { left: 0, right: 0, top: '38%', textAlign: 'center', fontSize: (opt.label || '').length > 1 ? '56px' : '64px', color: '#5a3b1f', lineHeight: 1 }, text: opt.label });
      body.append(lab); slot.clip.append(body);
      const up = body.animate([{ top: '190px' }, { top: '30px' }], { duration: 320, easing: 'cubic-bezier(.2,1.4,.4,1)', fill: 'forwards' });
      let hit = false;
      const retire = async () => { if (hit) return; await sleep(1500); if (hit) return; const dn = body.animate([{ top: '30px' }, { top: '190px' }], { duration: 260, fill: 'forwards' }); await new Promise((r2) => (dn.onfinish = r2)); body.remove(); slot.busy = false; };
      retire();
      tap(body, async () => {
        if (done || hit) return;
        hit = true;
        if (opt.id === q.target) {
          done = true; sfx('pop'); const pos = center(body); body.remove(); burst(pos.x, pos.y, { n: 16 });
          if (wrongs === 0) { Se.recordStat(q.stat, true); right++; }
          await Se.correct(pos, { hudApi: h, mascotEl: m, stat: q.stat, firstTry: false });
          if (q.audio) await say(...q.audio); else await say('word', q.target, q.word);
        } else {
          wrongs++; Se.wrong({ stat: q.stat, mascotEl: m, firstTry: wrongs === 1 });
          body.classList.remove('shake'); void body.offsetWidth; body.classList.add('shake');
          setTimeout(() => { hit = false; }, 600);
          if (wrongs === 1) { await Se.retryLine(); sound(); }
        }
      });
    };
    await sleep(500); sound();
    const loop = (async () => {
      while (!done) {
        const free = slots.filter((s) => !s.busy);
        if (free.length) {
          spawns++;
          const target = q.options.find((o) => o.id === q.target);
          const wrong = q.options.filter((o) => o.id !== q.target);
          const opt = (spawns % 3 === 1 || wrongs >= 2 && spawns % 2) ? target : pick(wrong.length ? wrong : [target]);
          spawn(pick(free), opt);
        }
        await sleep(wrongs >= 2 ? 1100 : 800);
      }
    })();
    await new Promise((res) => { const iv = setInterval(() => { if (done) { clearInterval(iv); res(); } }, 150); });
    await loop; await sleep(500);
    layer.remove();
  }
  return { right, rounds: ROUNDS };
}
