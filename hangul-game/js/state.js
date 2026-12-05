// 진행 데이터(기기 안 localStorage에만 저장, 개인정보 수집 없음)
import { today } from './util.js';
const KEY = 'byeolkong_v1';

export const STAGE_AT = [0, 40, 250, 700];   // 알→아기→꼬마→대장에 필요한 누적 별 (docs/03)
export const SESSIONS_PER_ISLAND = 6;

const fresh = () => ({
  v: 1, stars: 0, stage: 0, gems: 0, sessions: 0,
  islandSessions: {}, unlocked: 1,
  letters: {},                // 낱자 숙련도 {id:{box,seen,right,wrong}}
  syl: {},                    // 음절 숙련도
  introduced: {},             // 소개한 자모
  stickers: {}, items: {}, equipped: null,
  chestsSinceRare: 0, lastGames: [],
  calendar: {}, giftDay: '', playLog: {}, rescued: 0,
  settings: { sfx: true, bgm: true, limit: 20, sylVoice: 'device' },
});

let S;
export function load() {
  try { S = Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY) || '{}')); }
  catch { S = fresh(); }
  S.settings = Object.assign(fresh().settings, S.settings);
  return S;
}
export const get = () => S || load();
export function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} }
export function reset() { S = fresh(); save(); return S; }

export function stageFor(stars) { let s = 0; STAGE_AT.forEach((n, i) => { if (stars >= n) s = i; }); return s; }
export function nextGoal(stars) { for (let i = 1; i < STAGE_AT.length; i++) if (stars < STAGE_AT[i]) return { from: STAGE_AT[i - 1], to: STAGE_AT[i] }; return null; }

export function record(kind, id, ok) {
  const bag = kind === 'syl' ? S.syl : S.letters;
  const r = (bag[id] ||= { box: 0, seen: 0, right: 0, wrong: 0 });
  r.seen++; if (ok) { r.right++; r.box = Math.min(4, r.box + 1); } else { r.wrong++; r.box = Math.max(0, r.box - 1); }
}
export const boxOf = (id) => (get().letters[id]?.box ?? 0);

export function addPlayTime(sec) {
  const t = today(); S.playLog[t] = (S.playLog[t] || 0) + sec;
}
export const playedToday = () => S.playLog[today()] || 0;
export function limitReached() { return S.settings.limit > 0 && playedToday() >= S.settings.limit * 60; }

// 오류 기록(최근 8개): 아이 기기에서 문제가 났을 때 부모 화면에서 확인
export function logError(where, e) {
  try { const S = get(); (S.errors ||= []).push({ t: new Date().toISOString().slice(0, 19), w: where, m: String(e && (e.message || e)).slice(0, 120), s: String((e && e.stack) || '').split('\n')[1]?.trim().slice(0, 100) || '' }); S.errors = S.errors.slice(-8); save(); } catch {}
  console.error(where, e);
}
