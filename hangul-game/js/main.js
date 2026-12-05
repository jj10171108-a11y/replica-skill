// 부팅: 스테이지 스케일, 소리 잠금 해제, 에셋 예열, 서비스워커, 플레이 시간 기록
import * as St from './state.js';
import { loadContent } from './data.js';
import { unlock } from './audio.js';
import * as Sc from './screens.js';
const { title } = Sc;

if (/[?&]fast/.test(location.search)) window.__fast = true;
const stage = document.getElementById('stage');
function fit() {
  const k = Math.min(innerWidth / 1280, innerHeight / 720);
  stage.style.transform = `scale(${k})`;
  document.body.classList.toggle('portrait', innerHeight > innerWidth * 1.05);
}
addEventListener('resize', fit); addEventListener('orientationchange', fit); fit();
addEventListener('pointerdown', () => unlock(), { once: true });
document.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('gesturestart', (e) => e.preventDefault());

// 플레이 시간: 모험 중에만 1초씩 센다(탭이 보일 때만)
setInterval(() => { if (window.__playing && !document.hidden) { St.addPlayTime(1); if (Math.random() < .1) St.save(); } }, 1000);
addEventListener('pagehide', () => St.save());
addEventListener('error', (e) => St.logError('window', e.error || e.message));
addEventListener('unhandledrejection', (e) => St.logError('promise', e.reason));

(async () => {
  St.load();
  await loadContent();
  window.__app = { St, Sc };   // 테스트용
  if (location.hash === '#home') { history.replaceState(null, '', location.pathname + location.search); Sc.home(true); } else title();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !/[?&]nosw/.test(location.search)) { const had = !!navigator.serviceWorker.controller; navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !window.__playing) location.reload(); }); navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {}); }
})();
