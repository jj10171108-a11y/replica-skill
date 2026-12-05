// 오디오: 사전 녹음 음성(WebAudio 버퍼) + 효과음 + 코드 합성 배경음악(오프라인, 저작권 문제 없음)
import { get } from './state.js';

let ctx, master, voiceGain, sfxGain, bgmGain;
const buffers = new Map();       // url -> AudioBuffer | null(실패)
const inflight = new Map();
let voiceSrc = null;
let duck = 0;

export function unlock() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = 1; master.connect(ctx.destination);
  voiceGain = ctx.createGain(); voiceGain.gain.value = 1.0; voiceGain.connect(master);
  sfxGain = ctx.createGain(); sfxGain.gain.value = .7; sfxGain.connect(master);
  bgmGain = ctx.createGain(); bgmGain.gain.value = .5; bgmGain.connect(master);
  startBgm();
}

async function load(url) {
  if (buffers.has(url)) return buffers.get(url);
  if (inflight.has(url)) return inflight.get(url);
  const p = (async () => {
    try {
      const r = await fetch(url); if (!r.ok) throw 0;
      const ab = await r.arrayBuffer();
      const buf = await ctx.decodeAudioData(ab);
      buffers.set(url, buf); return buf;
    } catch { buffers.set(url, null); return null; }
    finally { inflight.delete(url); }
  })();
  inflight.set(url, p); return p;
}
export const preload = (urls) => { if (ctx) urls.forEach((u) => load(u)); };

const url = {
  syl: (s) => `assets/audio/syl/${s.codePointAt(0).toString(16)}.mp3`,
  name: (j) => `assets/audio/name/${j.codePointAt(0).toString(16)}.mp3`,
  word: (img) => `assets/audio/word/${img}.mp3`,
  line: (k) => `assets/audio/line/${k}.mp3`,
  sfx: (k) => `assets/audio/sfx/${k}.mp3`,
};
export const urls = url;

// 기기(브라우저) 한국어 음성: 글자 소리용. 합성 녹음의 단음절은 억양이 어색해서 선택지로 둔다.
function koVoice() {
  try { const v = speechSynthesis.getVoices(); return v.find((x) => /^ko[-_]KR/i.test(x.lang)) || v.find((x) => /^ko/i.test(x.lang)) || null; } catch { return null; }
}
const deviceOk = () => 'speechSynthesis' in window && !!koVoice();
function speakFallback(text, { pitch = 1.3, rate = .85 } = {}) {
  try {
    if (!text || !('speechSynthesis' in window)) return Promise.resolve();
    return new Promise((res) => {
      const u = new SpeechSynthesisUtterance(text); u.lang = 'ko-KR'; u.rate = rate; u.pitch = pitch;
      const v = koVoice(); if (v) u.voice = v;
      let fin = false; const done = () => { if (fin) return; fin = true; setDuck(-1); res(); };
      u.onend = u.onerror = done; setTimeout(done, 3000);   // 끝 이벤트가 안 오는 기기에서도 멈추지 않게
      setDuck(1); speechSynthesis.speak(u);
    });
  } catch { return Promise.resolve(); }
}

export function stopVoice() { try { voiceSrc?.stop(); } catch {} voiceSrc = null; try { if ('speechSynthesis' in window) speechSynthesis.cancel(); } catch {} }

// 음성 재생 → 끝나면 resolve. 배경음악은 음성 동안 낮춘다(덕킹)
const waitVisible = () => new Promise((res) => { if (!document.hidden) return res(); const f = () => { if (!document.hidden) { document.removeEventListener('visibilitychange', f); res(); } }; document.addEventListener('visibilitychange', f); });
// 앱을 내리거나 화면을 끄면 소리를 모두 멈추고, 돌아오면 이어서 재생한다
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { try { stopVoice(); } catch {} try { ctx?.suspend(); } catch {} }
  else { try { if (ctx && ctx.state === 'suspended') ctx.resume(); } catch {} }
});
addEventListener('pagehide', () => { try { stopVoice(); ctx?.suspend(); } catch {} });
export async function say(kind, key, fallbackText) {
  if (!ctx || window.__fast) return;
  if (document.hidden) await waitVisible();
  // 글자·음절 소리: 설정이 '기기 음성'이고 기기에 한국어 음성이 있으면 그걸로 읽는다
  if (kind === 'syl' && get().settings.sylVoice === 'device' && deviceOk()) { stopVoice(); return speakFallback(fallbackText || key, { pitch: 1.1, rate: .8 }); }
  const u = url[kind](key);
  const buf = await load(u);
  if (!buf) return speakFallback(fallbackText);
  stopVoice();
  const src = ctx.createBufferSource(); src.buffer = buf; src.connect(voiceGain); voiceSrc = src;
  setDuck(1);
  // 음성이 끝날 때까지 기다리되, 오디오가 멈춘 기기에서도 화면이 얼지 않게 길이+1초 뒤에는 무조건 진행
  if (ctx.state !== 'running') { try { ctx.resume(); } catch {} }
  return new Promise((res) => {
    let fin = false;
    const done = () => { if (fin) return; fin = true; if (voiceSrc === src) { voiceSrc = null; setDuck(-1); } res(); };
    src.onended = done; setTimeout(done, (buf.duration || 1) * 1000 + 1000);
    try { src.start(); } catch { done(); }
  });
}
function setDuck(d) {
  duck = Math.max(0, duck + d); if (!bgmGain) return;
  const t = ctx.currentTime; bgmGain.gain.cancelScheduledValues(t); bgmGain.gain.linearRampToValueAtTime(duck > 0 ? .16 : .5, t + .15);
}

export async function sfx(name, vol = 1) {
  if (!ctx || !get().settings.sfx || document.hidden) return;
  const buf = await load(url.sfx(name)); if (!buf) return;
  const src = ctx.createBufferSource(); src.buffer = buf;
  const g = ctx.createGain(); g.gain.value = vol; src.connect(g).connect(sfxGain); src.start();
}

// 칭찬/재시도 대사: 같은 말 반복하지 않도록 최근 사용 제외
const recent = [];
export function sayRandom(list, pre) {
  const c = list.filter((k) => !recent.includes(k)); const k = c[Math.floor(Math.random() * c.length)] || list[0];
  recent.push(k); if (recent.length > 3) recent.shift();
  return say('line', k);
}

// ── 코드 합성 배경음악: 오르골 풍 5음계, 느린 아르페지오 ───────────────
let bgmTimer = null, step = 0;
const PENTA = [0, 2, 4, 7, 9];                // 도 레 미 솔 라
const CHORDS = [[0, 4, 7], [9, 0, 4], [5, 9, 0], [7, 11, 2]];   // C Am F G (반음 기준 근음)
function note(freq, t, dur, vol, type = 'sine') {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g).connect(bgmGain); o.start(t); o.stop(t + dur + .05);
}
const hz = (semi) => 261.63 * Math.pow(2, semi / 12);
function startBgm() {
  if (bgmTimer) return;
  const beat = 60 / 84;
  let next = ctx.currentTime + .2;
  bgmTimer = setInterval(() => {
    if (!get().settings.bgm) { next = ctx.currentTime + .2; return; }
    while (next < ctx.currentTime + .6) {
      const bar = Math.floor(step / 8) % CHORDS.length, ch = CHORDS[bar], i = step % 8;
      const arp = [0, 1, 2, 1, 2, 1, 2, 1][i];
      note(hz(ch[arp] + 12), next, 1.1, .05, 'triangle');
      if (i === 0) { note(hz(ch[0] - 12), next, 2.2, .06, 'sine'); }
      if (i % 4 === 2 && Math.random() < .6) note(hz(PENTA[Math.floor(Math.random() * 5)] + 24), next + beat * .25, .9, .025, 'sine');
      step++; next += beat / 2;
    }
  }, 120);
}
