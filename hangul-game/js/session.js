// 한 번의 모험(세션) 상태와 정답/오답 처리 (보상 즉각 층)
import * as St from './state.js';
import { sfx, say, sayRandom } from './audio.js';
import { C } from './data.js';
import { burst, center, sleep } from './util.js';
import { award, react } from './ui.js';

export let sess = null;
export function newSession(island) {
  sess = { island, stars: 0, right: 0, wrong: 0, combo: 0, bestCombo: 0, used: new Set(), games: [], gems: 0, rescued: 0, t0: Date.now() };
  return sess;
}

export function recordStat(stat, ok) { for (const [k, id] of stat || []) St.record(k === 'L' ? 'letter' : 'syl', id, ok); }

// 정답: 별 1, 3연속마다 +1, 칭찬 음성(항상은 아님) — 벌 없음
export async function correct(pos, { hudApi, mascotEl, stat, praise = true, firstTry = true } = {}) {
  sess.right++; sess.combo++; sess.bestCombo = Math.max(sess.bestCombo, sess.combo);
  if (firstTry) recordStat(stat, true);
  sfx('correct'); burst(pos.x, pos.y, { n: 12 });
  let n = 1, bonus = false;
  if (sess.combo > 0 && sess.combo % 3 === 0) { n = 2; bonus = true; }
  sess.stars += n;
  const aw = award(n, pos, hudApi);
  if (mascotEl) react(mascotEl, 'cheer');
  if (praise && Math.random() < .75) { await (bonus ? say('line', 'combo') : sayRandom(C.praise)); }
  await aw;
}

export function wrong({ stat, mascotEl, firstTry = true } = {}) {
  sess.wrong++; sess.combo = 0;
  if (firstTry) recordStat(stat, false);
  sfx('wrong');
  if (mascotEl) react(mascotEl, 'think', 900);
}
export const retryLine = () => sayRandom(C.retry);
