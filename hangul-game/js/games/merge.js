// 글자 합체!: 자음 요정 + 모음 요정(+ 받침 요정)을 합체 기계에 넣어 글자를 만든다
import { el, img, tap, sleep, rand, center, burst, shuffle } from '../util.js';
import { genMerge, composeSyl, hasSyl, C } from '../data.js';
import { say, sfx } from '../audio.js';
import * as Se from '../session.js';
import { hud, mascot, roundBtn, fairy, react } from '../ui.js';

export async function run(ctx) {
  const root = ctx.screen('island' + ctx.island);
  const h = hud(root); const m = mascot('idle', 'corner-mascot bob'); root.append(m);
  const ROUNDS = 5; let right = 0;
  await say('line', 'merge_hint');
  for (let r = 0; r < ROUNDS; r++) {
    const q = genMerge(ctx.island, Se.sess.used); Se.sess.used.add(q.c);
    const layer = el('div', 'abs', { style: { inset: 0 } }); root.append(layer);
    const hasT = !!q.t;
    // 목표 말풍선(글자 모양 + 소리 듣기)
    const goal = el('div', 'bubble popin', { style: { left: '50%', top: '22px', transform: 'translateX(-50%)', fontSize: '76px', display: 'flex', gap: '18px', alignItems: 'center' } }, [el('span', '', { text: q.syl })]);
    layer.append(goal); tap(goal, () => say('syl', q.syl, q.syl));
    roundBtn(layer, 'btn_sound', 1150, 22, () => say('syl', q.syl, q.syl), { small: true });
    // 슬롯
    const slotY = 200, slots = [];
    const names = hasT ? ['c', 'v', 't'] : ['c', 'v'];
    const total = names.length * 170 + 90 + 220; let x0 = (1280 - total) / 2;
    names.forEach((k, i) => {
      const s = el('div', 'abs slot ' + k, { style: { left: x0 + i * 170 + 'px', top: slotY + 'px', width: '140px', height: '180px', border: '6px dashed #fff', borderRadius: '30px', background: '#fff5' } });
      s.dataset.k = k; s.append(img(k === 'v' ? 'chars/fairy_v.webp' : 'chars/fairy_c.webp', '', { style: 'position:absolute;inset:14px;width:calc(100% - 28px);height:calc(100% - 28px);object-fit:contain;opacity:.16;filter:grayscale(1)' }));
      layer.append(s); slots.push(s);
    });
    const eq = el('div', 'abs', { style: { left: x0 + names.length * 170 - 20 + 'px', top: slotY + 50 + 'px', fontSize: '80px', color: '#fff', textShadow: '0 4px 0 #0003' }, text: '→' }); layer.append(eq);
    const result = el('div', 'card', { style: { left: x0 + names.length * 170 + 70 + 'px', top: slotY - 20 + 'px', fontSize: '130px' } });
    result.append(img('ui/door_merge.webp', '', { style: 'width:150px;height:150px;opacity:.9' })); layer.append(result);
    // 트레이
    const tray = []; const place = (k) => slots.find((s) => s.dataset.k === k);
    const trays = [{ k: 'c', list: q.cons, y: 450, kind: 'cons' }, { k: 'v', list: q.vows, y: 450, kind: 'vow' }];
    if (hasT) trays.push({ k: 't', list: q.fins, y: 450, kind: 'cons' });
    const groups = trays.length; const perW = 1100 / groups; let gi = 0;
    for (const g of trays) {
      const gx = 90 + gi * perW; const n = g.list.length; const w = g.kind === 'vow' ? 110 : 160; const stepx = Math.min(w + 10, (perW - 20) / n);
      g.list.forEach((j, i) => {
        const f = fairy(j, g.kind, { x: gx + i * stepx + (perW - n * stepx) / 2 - 20, y: g.y }); f.dataset.k = g.k; f.classList.add('bob'); f.style.animationDelay = -rand(0, 2) + 's';
        layer.append(f); tray.push({ f, jamo: j, k: g.k, home: { x: parseFloat(f.style.left), y: g.y }, slot: null });
      });
      layer.append(el('div', 'abs', { style: { left: gx + 'px', top: '412px', width: perW - 20 + 'px', textAlign: 'center', fontSize: '30px', color: '#fff', textShadow: '0 2px 0 #0003' }, text: { c: '자음', v: '모음', t: '받침' }[g.k] }));
      gi++;
    }
    const filled = {}; let wrongs = 0, busy = false, done = false, fin = false;

    const moveTo = (t, pos, ms = 260) => { t.f.classList.remove('bob'); t.f.style.transition = `left ${ms}ms cubic-bezier(.3,1.3,.5,1), top ${ms}ms cubic-bezier(.3,1.3,.5,1)`; t.f.style.left = pos.x + 'px'; t.f.style.top = pos.y + 'px'; };
    const slotPos = (s) => ({ x: parseFloat(s.style.left) - 5 + (s.dataset.k === 'v' ? 20 : 0), y: parseFloat(s.style.top) - 4 });
    const putIn = async (t) => {
      if (busy || done) return; const s = place(t.k); if (filled[t.k]) return;
      filled[t.k] = t; t.slot = s; sfx('tap'); say('name', t.jamo);
      moveTo(t, slotPos(s));
      if (names.every((k) => filled[k])) { busy = true; await sleep(450); await combine(); busy = false; }
    };
    const takeOut = (t) => { if (busy || done || !t.slot) return; filled[t.k] = null; t.slot = null; moveTo(t, t.home); t.f.classList.add('bob'); sfx('tap'); };
    const combine = async () => {
      const syl = composeSyl(filled.c.jamo, filled.v.jamo, hasT ? filled.t.jamo : '');
      sfx('merge'); layer.classList.add('shake'); await sleep(500); layer.classList.remove('shake');
      result.innerHTML = ''; result.append(el('div', 'popin', { text: syl, style: { color: '#5a3b1f' } }));
      const c = center(result); burst(c.x, c.y, { n: 18 });
      if (syl === q.syl) {
        done = true; right += wrongs === 0 ? 1 : 0;
        if (wrongs === 0) Se.recordStat([['L', q.c], ['L', q.v]], true);
        await Se.correct(c, { hudApi: h, mascotEl: m, firstTry: false, praise: true });
        await say('syl', syl, syl); await sleep(500); fin = true;
      } else {
        wrongs++; Se.wrong({ stat: [['L', q.c], ['L', q.v]], mascotEl: m, firstTry: wrongs === 1 });
        if (hasSyl(syl)) await say('syl', syl, syl);   // 틀려도 '다른 글자가 만들어졌어!' — 실제 소리를 들려준다
        await Se.retryLine();
        for (const t of tray) if (t.slot) takeOut2(t);
        result.innerHTML = ''; result.append(img('ui/door_merge.webp', '', { style: 'width:150px;height:150px;opacity:.9' }));
        if (wrongs >= 2) for (const t of tray) if ([q.c, q.v, q.t].includes(t.jamo)) t.f.classList.add('glow');
      }
    };
    const takeOut2 = (t) => { filled[t.k] = null; t.slot = null; moveTo(t, t.home, 400); };
    // 입력: 탭(자동 배치) + 드래그
    for (const t of tray) {
      let sx, sy, drag = false, ox, oy;
      t.f.style.pointerEvents = 'auto'; t.f.style.touchAction = 'none'; t.f.style.cursor = 'pointer';
      t.f.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; drag = false; t.f.setPointerCapture(e.pointerId); const k = document.getElementById('stage').getBoundingClientRect().width / 1280; t.k2 = k; ox = parseFloat(t.f.style.left); oy = parseFloat(t.f.style.top); });
      t.f.addEventListener('pointermove', (e) => { if (sx === undefined || t.slot) return; const dx = (e.clientX - sx) / t.k2, dy = (e.clientY - sy) / t.k2; if (!drag && Math.hypot(dx, dy) > 14) { drag = true; t.f.classList.remove('bob'); t.f.style.transition = 'none'; t.f.style.zIndex = 70; } if (drag) { t.f.style.left = ox + dx + 'px'; t.f.style.top = oy + dy + 'px'; } });
      t.f.addEventListener('pointerup', (e) => {
        const wasDrag = drag; sx = undefined; t.f.style.zIndex = '';
        if (t.slot && !wasDrag) return takeOut(t);
        if (wasDrag) { const c = center(t.f); const s = place(t.k); const sc = center(s); if (Math.hypot(c.x - sc.x, c.y - sc.y) < 140) putIn(t); else moveTo(t, t.home); }
        else putIn(t);
      });
    }
    await say('syl', q.syl, q.syl);
    await new Promise((res) => { const iv = setInterval(() => { if (fin) { clearInterval(iv); res(); } }, 150); });
    layer.remove();
  }
  return { right, rounds: ROUNDS };
}
