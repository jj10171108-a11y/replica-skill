// 부모 화면: 간단한 계산 게이트 뒤에서 학습 현황·설정 (이 화면만 텍스트 사용)
import { el, tap, randInt } from './util.js';
import * as St from './state.js';
import { C } from './data.js';
import { overlay, screenHost } from './ui.js';
import { sfx } from './audio.js';

export function openParent() {
  const a = randInt(3, 9), b = randInt(3, 9), ans = a * b;
  const box = el('div', 'panel parent', {}, [el('h2', '', { text: '보호자 확인' }), el('p', '', { text: `${a} × ${b} = ?` })]);
  const inp = el('div', 'pg-in', { text: '' }); const pad = el('div', 'pg-pad');
  for (const k of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '지움', '0', '확인']) {
    const kb = el('button', 'pg-key', { text: k }); tap(kb, () => {
      sfx('tap');
      if (k === '지움') inp.textContent = inp.textContent.slice(0, -1);
      else if (k === '확인') { if (+inp.textContent === ans) { o.close(); dashboard(); } else { inp.textContent = ''; box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake'); } }
      else if (inp.textContent.length < 3) inp.textContent += k;
    }); pad.append(kb);
  }
  const close = el('button', 'pg-close', { text: '닫기' }); tap(close, () => o.close());
  box.append(inp, pad, close);
  const o = overlay(box);
}

function dashboard() {
  const S = St.get();
  const mins = Math.round(St.playedToday() / 60);
  const box = el('div', 'panel parent dash');
  box.append(el('h2', '', { text: '학부모 현황' }));
  box.append(el('p', '', { text: `오늘 플레이 ${mins}분 · 누적 모험 ${S.sessions}회 · 별 ${S.stars}개` }));
  // 글자별 숙련도
  const grid = el('div', 'mastery');
  for (const l of C.letters) {
    const r = S.letters[l.id]; const box_ = r ? r.box : -1;
    const c = el('div', 'mc b' + (box_ + 1), { title: r ? `정답 ${r.right} / 시도 ${r.seen}` : '아직 안 배움' }, [el('b', '', { text: l.id }), el('small', '', { text: r ? `${r.right}/${r.seen}` : '-' })]);
    grid.append(c);
  }
  box.append(el('p', 'sm', { text: '글자별 숙련도(진할수록 익숙함, 아래는 정답/시도)' }), grid);
  // 설정
  const lim = el('label', '', { text: '하루 플레이 제한: ' }); const sel = el('select');
  for (const m of [10, 15, 20, 30, 0]) { const op = el('option', '', { value: m, text: m ? m + '분' : '제한 없음' }); op.selected = S.settings.limit === m; sel.append(op); }
  sel.onchange = () => { S.settings.limit = +sel.value; St.save(); }; lim.append(sel);
  const mk = (label, key) => { const l = el('label', '', { text: label + ' ' }); const c = el('input', '', { type: 'checkbox' }); c.checked = !!S.settings[key]; c.onchange = () => { S.settings[key] = c.checked; St.save(); }; l.append(c); return l; };
  const vl = el('label', '', { text: '글자 소리: ' }); const vs = el('select');
  for (const [v, t] of [['device', '기기 한국어 음성'], ['recorded', '녹음 음성']]) { const op = el('option', '', { value: v, text: t }); op.selected = S.settings.sylVoice === v; vs.append(op); }
  vs.onchange = () => { S.settings.sylVoice = vs.value; St.save(); }; vl.append(vs);
  box.append(el('div', 'row', {}, [lim, mk('효과음', 'sfx'), mk('배경음악', 'bgm'), vl]));
  if (S.errors?.length) box.append(el('p', 'sm', { text: '오류 기록(개발자에게 알려 주세요): ' + S.errors.map((x) => `${x.t} ${x.w} ${x.m} ${x.s}`).join(' / ') }));
  const reset = el('button', 'pg-close danger', { text: '진행 초기화' });
  tap(reset, () => { if (confirm('모든 진행 상황을 지울까요?')) { St.reset(); location.reload(); } });
  const unlock = el('button', 'pg-close', { text: '테스트: 모든 섬 열기' });
  tap(unlock, () => { S.unlocked = 5; S.sessions = Math.max(S.sessions || 0, 12); S.stars = Math.max(S.stars || 0, 200); S.stage = St.stageFor(S.stars); for (let i = 1; i <= 5; i++) { S.islandSessions[i] = Math.max(S.islandSessions[i] || 0, 5); } St.save(); location.reload(); });
  const close = el('button', 'pg-close', { text: '닫기' }); tap(close, () => o.close());
  box.append(el('div', 'row', {}, [unlock, reset, close]));
  box.append(el('p', 'sm', { text: '모든 데이터는 이 기기에만 저장되며 외부로 전송되지 않습니다.' }));
  const o = overlay(box);
}
