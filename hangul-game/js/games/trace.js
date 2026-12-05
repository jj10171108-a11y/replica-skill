// 별빛 따라쓰기: 흐릿한 글자 위를 손가락으로 따라가면 별가루가 반짝이고 글자가 빛난다
import { el, img, tap, sleep, center, burst, clamp } from '../util.js';
import { genTrace, C } from '../data.js';
import { say, sfx } from '../audio.js';
import * as Se from '../session.js';
import { hud, mascot, roundBtn } from '../ui.js';

const CW = 620, CH = 480;

export async function run(ctx) {
  const root = ctx.screen('island' + ctx.island);
  const h = hud(root); const m = mascot('idle', 'corner-mascot bob'); root.append(m);
  const ROUNDS = 4; let right = 0;
  await say('line', 'trace_intro');
  for (let r = 0; r < ROUNDS; r++) {
    const q = genTrace(ctx.island, Se.sess.used); Se.sess.used.add(q.text);
    const layer = el('div', 'abs', { style: { inset: 0 } }); root.append(layer);
    const play = () => (q.sound ? say('syl', q.sound.sound, q.text) : say('syl', q.text, q.text));
    roundBtn(layer, 'btn_sound', 1150, 22, play, { small: true });
    const board = el('div', 'abs', { style: { left: (1280 - CW) / 2 + 'px', top: '120px', width: CW + 'px', height: CH + 'px', background: '#fffdf5cc', borderRadius: '46px', border: '8px solid #fff', boxShadow: '0 12px 0 #0003' } });
    const cv = el('canvas', '', { width: CW * 2, height: CH * 2, style: { width: '100%', height: '100%', borderRadius: '40px', touchAction: 'none' } });
    board.append(cv); layer.append(board);
    const g = cv.getContext('2d'); g.scale(2, 2);
    const FONT = `${q.text.length > 1 ? 300 : 400}px Jua`;
    // 글자 마스크
    const mk = document.createElement('canvas'); mk.width = CW; mk.height = CH; const mg = mk.getContext('2d');
    mg.font = FONT; mg.textAlign = 'center'; mg.textBaseline = 'middle'; mg.fillStyle = '#000'; mg.fillText(q.text, CW / 2, CH / 2 + 24);
    const data = mg.getImageData(0, 0, CW, CH).data; const pts = [];
    for (let y = 8; y < CH; y += 12) for (let x = 8; x < CW; x += 12) if (data[(y * CW + x) * 4 + 3] > 140) pts.push({ x, y, on: false });
    const drawGuide = (glow = 0) => {
      g.clearRect(0, 0, CW, CH); g.font = FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = glow ? `rgba(255,216,77,${.35 + glow * .6})` : 'rgba(120,90,50,.16)'; g.fillText(q.text, CW / 2, CH / 2 + 24);
      g.setLineDash([2, 14]); g.lineCap = 'round'; g.lineWidth = 5; g.strokeStyle = '#ff9a3d'; g.strokeText(q.text, CW / 2, CH / 2 + 24); g.setLineDash([]);
    };
    drawGuide();
    const trail = []; const paint = (x, y) => { g.save(); g.fillStyle = '#ffd84d'; g.shadowColor = '#ffb300'; g.shadowBlur = 14; g.beginPath(); g.arc(x, y, 17, 0, 7); g.fill(); g.restore(); };
    let drawing = false, done = false, lastHint = Date.now(), idleHint = null;
    const progress = () => pts.filter((p) => p.on).length / pts.length;
    const pos = (e) => { const b = cv.getBoundingClientRect(); return { x: (e.clientX - b.left) / b.width * CW, y: (e.clientY - b.top) / b.height * CH }; };
    const hand = img('ui/hand.webp', 'abs', { style: { width: '110px', left: '0', top: '0', display: 'none', zIndex: 20 } }); layer.append(hand);
    const showHint = () => { const p = pts.find((x) => !x.on); if (!p) return; const b = cv.getBoundingClientRect(); const st = document.getElementById('stage').getBoundingClientRect(); const k = st.width / 1280; hand.style.display = 'block'; hand.style.left = ((b.left - st.left) / k + p.x / CW * (b.width / k)) + 'px'; hand.style.top = ((b.top - st.top) / k + p.y / CH * (b.height / k)) + 'px'; hand.classList.add('bob'); };
    idleHint = setInterval(() => { if (!done && Date.now() - lastHint > 5000) showHint(); }, 1000);
    const touch = (p) => { for (const q2 of pts) if (!q2.on && Math.hypot(q2.x - p.x, q2.y - p.y) < 30) q2.on = true; };
    cv.addEventListener('pointerdown', (e) => { if (done) return; drawing = true; cv.setPointerCapture(e.pointerId); hand.style.display = 'none'; lastHint = Date.now(); const p = pos(e); paint(p.x, p.y); touch(p); sfx('tap', .5); });
    cv.addEventListener('pointermove', (e) => { if (!drawing || done) return; lastHint = Date.now(); hand.style.display = 'none'; const p = pos(e); paint(p.x, p.y); touch(p); if (Math.random() < .08) { const c = center(cv); burst(c.x - CW / 2 + p.x, c.y - CH / 2 + p.y, { n: 2, spread: 60 }); } });
    const finish = async () => {
      if (done) return; if (progress() < .74) return; done = true; clearInterval(idleHint); hand.remove();
      drawGuide(1); sfx('merge'); const c = center(cv); burst(c.x, c.y, { n: 28, spread: 340 });
      right++; Se.recordStat(q.stat, true);
      await Se.correct(c, { hudApi: h, mascotEl: m, firstTry: false });
      await play(); await sleep(700);
    };
    cv.addEventListener('pointerup', () => { drawing = false; finish(); }); cv.addEventListener('pointercancel', () => { drawing = false; });
    cv.addEventListener('pointermove', () => { if (drawing) finish(); });
    await say('line', 'tap_me').catch(() => {}); play();
    await new Promise((res) => { const iv = setInterval(() => { if (done) { clearInterval(iv); res(); } }, 150); });
    layer.remove();
  }
  return { right, rounds: ROUNDS };
}
