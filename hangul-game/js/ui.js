// 공통 UI: 화면 전환, HUD, 별콩이, 요정, 토스트, 오버레이
import { el, img, tap, sleep, center, burst, flyStar } from './util.js';
import * as St from './state.js';
import { sfx, say } from './audio.js';

export const screenHost = () => document.getElementById('screen');
export function setScreen(cls = '') {
  const host = screenHost();
  const old = [...host.children];
  const s = el('div', 'screen ' + cls);
  s.style.opacity = 0; host.append(s);
  s.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, fill: 'forwards' });
  setTimeout(() => old.forEach((o) => o.remove()), 270);
  return s;
}

export const MASCOT_IMG = ['evo1_egg', 'byeolkong', 'evo3_kid', 'evo4_captain'];
export function mascot(pose = 'idle', cls = '') {
  const st = St.get().stage;
  const name = pose === 'idle' ? MASCOT_IMG[st] : st === 0 ? 'evo1_egg' : { cheer: 'pose_cheer', think: 'pose_think', sleep: 'pose_sleep' }[pose] || MASCOT_IMG[st];
  return img(`chars/${name}.webp`, cls);
}
// 별콩이 표정 잠깐 바꾸기 (알 단계는 흔들기만)
export async function react(node, pose, ms = 1100) {
  if (St.get().stage === 0) { node.classList.remove('wobble'); void node.offsetWidth; node.classList.add('wobble'); return; }
  const base = node.src; node.src = `assets/chars/pose_${pose}.webp`; node.classList.add('popin');
  await sleep(ms); node.src = base; node.classList.remove('popin');
}

export function hud(parent, { grow = true } = {}) {
  const sc = el('div', 'starcount', {}, [img('ui/star.webp'), el('span', '', { text: '0' })]);
  const bar = el('div', 'growbar', {}, [el('i')]);
  const box = el('div', 'hud', {}, grow ? [sc, bar] : [sc]);
  parent.append(box);
  const api = { node: sc, count: sc.querySelector('span'), bar: bar.querySelector('i'), shown: St.get().stars,
    refresh(animate = true) {
      const to = St.get().stars; const from = api.shown; api.shown = to;
      if (!animate || from === to) api.count.textContent = to;
      else { const t0 = performance.now(); const step = (t) => { const k = Math.min(1, (t - t0) / 600); api.count.textContent = Math.round(from + (to - from) * k); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); sc.classList.remove('wobble'); void sc.offsetWidth; sc.classList.add('wobble'); }
      const g = St.nextGoal(to); api.bar.style.width = (g ? Math.min(100, (to - g.from) / (g.to - g.from) * 100) : 100) + '%';
    } };
  api.refresh(false);
  return api;
}

export function roundBtn(parent, icon, x, y, fn, { small = false, cls = '' } = {}) {
  const b = el('div', `rbtn ${small ? 'small' : ''} ${cls}`, { style: { left: x + 'px', top: y + 'px' } }, [img(`ui/${icon}.webp`)]);
  tap(b, () => { sfx('tap'); fn(b); }); parent.append(b); return b;
}

// 글자 요정: 배지에 글자를 직접 그린다 (이미지의 한글은 깨질 수 있어서)
const HUES = { 'ㄱ': 0, 'ㄴ': 40, 'ㄷ': 80, 'ㄹ': 120, 'ㅁ': 160, 'ㅂ': 200, 'ㅅ': 240, 'ㅇ': 280, 'ㅈ': 320, 'ㅊ': 20, 'ㅋ': 60, 'ㅌ': 100, 'ㅍ': 140, 'ㅎ': 180,
  'ㅏ': 0, 'ㅓ': 45, 'ㅗ': 90, 'ㅜ': 135, 'ㅡ': 180, 'ㅣ': 225, 'ㅐ': 270, 'ㅔ': 315 };
export function fairy(jamo, kind, { x = 0, y = 0, scale = 1 } = {}) {
  const isV = kind === 'vow';
  const f = el('div', `fairy ${isV ? 'v' : 'c'}`, { style: { left: x + 'px', top: y + 'px', transform: scale !== 1 ? `scale(${scale})` : '' } },
    [img(isV ? 'chars/fairy_v.webp' : 'chars/fairy_c.webp', 'fb', { style: `filter:hue-rotate(${HUES[jamo] ?? 0}deg) saturate(1.05)` }),
     el('div', `gl ${isV ? 'v' : 'c'}`, { text: jamo })]);
  f.dataset.jamo = jamo; return f;
}

export function toast(text, ms = 1600) {
  const t = el('div', 'toast', { text }); screenHost().append(t); setTimeout(() => t.remove(), ms); return t;
}

export function overlay(content, { dim = true } = {}) {
  const o = el('div', 'overlay'); if (!dim) o.style.background = 'transparent'; o.append(content);
  screenHost().append(o); o.close = () => o.remove(); return o;
}

// 별 지급: 상태 갱신 + 날아가는 연출 + HUD 갱신
export async function award(n, from, hudApi) {
  const s = St.get(); s.stars += n; St.save();
  const tasks = [];
  for (let i = 0; i < Math.min(n, 5); i++) tasks.push(flyStar(from, hudApi?.node, { delay: i * 120 }));
  sfx('star');
  await Promise.all(tasks); hudApi?.refresh(true);
}
