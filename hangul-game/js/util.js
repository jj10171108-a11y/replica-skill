// 공통 유틸: DOM 생성, 난수, 대기, 파티클
export const $ = (s, r = document) => r.querySelector(s);
export const sleep = (ms) => new Promise((r) => setTimeout(r, window.__fast ? ms / 12 : ms));   // ?fast 는 테스트용(10배속)
export const rand = (a, b) => a + Math.random() * (b - a);
export const randInt = (a, b) => Math.floor(rand(a, b + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const shuffle = (arr) => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function el(tag, cls = '', props = {}, kids = []) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  for (const [k, v] of Object.entries(props)) {
    if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (k === 'text') e.textContent = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v !== undefined && v !== null) e.setAttribute(k, v);
  }
  for (const c of [].concat(kids)) if (c) e.append(c);
  return e;
}
export const img = (src, cls = '', props = {}) => el('img', cls, { src: `assets/${src}`, draggable: 'false', alt: '', ...props });

// 탭 반응: 눌림 효과 + 핸들러(포인터 이벤트로 통일, 더블탭 확대 방지)
export function tap(node, fn) {
  node.classList.add('tappable');
  node.addEventListener('pointerdown', (e) => { node.classList.add('pressed'); });
  const up = () => node.classList.remove('pressed');
  node.addEventListener('pointerup', up); node.addEventListener('pointerleave', up); node.addEventListener('pointercancel', up);
  node.addEventListener('click', (e) => { e.stopPropagation(); fn(e); });
  return node;
}

// 스테이지 좌표(1280x720) 기준 중심 위치 얻기
export function center(node) {
  const stage = document.getElementById('stage');
  const sr = stage.getBoundingClientRect(); const r = node.getBoundingClientRect();
  const k = sr.width / 1280;
  return { x: (r.left + r.width / 2 - sr.left) / k, y: (r.top + r.height / 2 - sr.top) / k };
}

// 파티클: 별/색종이 터뜨리기
export function burst(x, y, { n = 14, spread = 220, star = true, layer } = {}) {
  const host = layer || document.getElementById('fx');
  const colors = ['#ffd84d', '#ff9ec4', '#8fd3ff', '#a8e67a', '#b79cff', '#ff8a3d'];
  for (let i = 0; i < n; i++) {
    const p = star && i % 2 === 0 ? img('ui/star.webp', 'fxp', { style: `width:${rand(26, 44)}px` })
      : el('div', 'fxp', { style: `width:${rand(10, 18)}px;height:${rand(10, 18)}px;background:${pick(colors)};border-radius:${Math.random() < .5 ? '50%' : '3px'}` });
    p.style.left = x + 'px'; p.style.top = y + 'px';
    host.append(p);
    const a = rand(0, Math.PI * 2), d = rand(spread * .4, spread);
    const dx = Math.cos(a) * d, dy = Math.sin(a) * d - rand(40, 120);
    const anim = p.animate([
      { transform: 'translate(-50%,-50%) scale(.2) rotate(0deg)', opacity: 1 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(1) rotate(${rand(-200, 200)}deg)`, opacity: 1, offset: .55 },
      { transform: `translate(calc(-50% + ${dx * 1.05}px), calc(-50% + ${dy + 180}px)) scale(.8) rotate(${rand(-300, 300)}deg)`, opacity: 0 },
    ], { duration: rand(900, 1400), easing: 'cubic-bezier(.2,.7,.3,1)' });
    anim.onfinish = () => p.remove();
  }
}

// 별이 날아가 HUD 별 카운터로 들어가는 연출
export function flyStar(from, toNode, { delay = 0 } = {}) {
  const host = document.getElementById('fx');
  const to = toNode ? center(toNode) : { x: 1160, y: 50 };
  const s = img('ui/star.webp', 'fxp', { style: 'width:48px' });
  s.style.left = from.x + 'px'; s.style.top = from.y + 'px'; host.append(s);
  const a = s.animate([
    { transform: 'translate(-50%,-50%) scale(.4)', opacity: 0 },
    { transform: 'translate(-50%,-50%) scale(1.3)', opacity: 1, offset: .2 },
    { transform: `translate(calc(-50% + ${to.x - from.x}px), calc(-50% + ${to.y - from.y}px)) scale(.7)`, opacity: 1 },
  ], { duration: 800, delay, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'both' });
  return new Promise((res) => { a.onfinish = () => { s.remove(); res(); }; });
}

export function today() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
