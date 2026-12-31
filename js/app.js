// 화면 이동, 하단 탭, 진행 중 막대
import { h, icon, toast } from './dom.js';
import { S, load, flushPending, leaveApp, saveActive, pull } from './store.js';
import { clock, startOfDay } from './calc.js';
import { unlock, beep, awake } from './sound.js';
import { art } from './nowplaying.js';
import { onScreen, kick } from './music.js';
import { artFor } from './lockart.js';
import { startUpdates } from './update.js';
import { coachTick, restOver } from './liftcoach.js';
import { callTick } from './call.js';
import { home } from './screens/home.js';
import { library, pick } from './screens/library.js';
import { exercise } from './screens/exercise.js';
import { stretch, play } from './screens/stretch.js';
import { history, log } from './screens/history.js';
import { workout } from './screens/workout.js';
import { basics, lesson } from './screens/basics.js';
import { plan, recover } from './screens/plan.js';
import { settings, routineEdit, draft } from './screens/settings.js';

const routes = { home, library, pick, ex: exercise, stretch, play, basics, lesson, history, log, plan, recover, workout, settings, routine: routineEdit };
const TABS = [['home', 'home', '홈'], ['library', 'body', '운동'], ['basics', 'bone', '기본기'], ['stretch', 'stretch', '스트레칭'], ['history', 'cal', '기록']];
art.get = artFor;
const root = document.getElementById('app'), scroll = new Map();
let cur = '', leave = null, drawn = 0; // drawn = 화면을 그린 날

const nav = () => { dispatchEvent(new Event('nav')); render(); };
const at = () => window.history.state?.i || 0;
export const go = (path) => { window.history.pushState({ i: at() + 1 }, '', '#/' + path); nav(); };
export const swap = (path) => { window.history.replaceState({ i: at() }, '', '#/' + path); nav(); };
export const back = (fallback = 'home') => { if (at() > 0) window.history.back(); else swap(fallback); };
export const refresh = () => render(true);

function render(keep) {
  const [name, ...args] = (location.hash.replace(/^#\//, '') || 'home').split('/').map(decodeURIComponent);
  const path = location.hash, y = window.scrollY;
  if (!keep) scroll.set(cur, y);
  leave?.(); leave = null;
  if (name !== 'routine' && name !== 'pick') draft.key = null; // 저장하지 않고 나간 루틴 편집은 버린다
  const fn = routes[name] || home;
  let out; try { out = fn(...args); } catch (e) { out = broken(e); } if (!out) return;
  const { el, onleave, full } = out.el ? out : { el: out };
  leave = onleave || null; cur = path; drawn = startOfDay(Date.now());
  root.replaceChildren(el);
  document.body.classList.toggle('full', !!full);
  const tabs = document.getElementById('tabs');
  tabs.hidden = !!full;
  tabs.replaceChildren(...(full ? [] : [mini(), h('div', { class: 'tabs-in' }, TABS.map(([id, ic, label]) => h('button', { class: id === name || (id === 'history' && name === 'log') || (id === 'library' && name === 'ex') ? 'on' : '', onclick: () => { if (name !== id) go(id); else window.scrollTo({ top: 0, behavior: 'smooth' }); } }, icon(ic), h('span', {}, label))))].filter(Boolean)));
  window.scrollTo(0, keep ? y : TABS.some((t) => t[0] === name) ? scroll.get(path) || 0 : 0);
  onScreen(name);
  awake(name === 'workout' || name === 'play' || name === 'lesson');
}
// 기록이 손상돼 화면을 그리지 못해도 설정에는 갈 수 있게 한다.
const broken = (e) => h('main', { class: 'screen' }, h('div', { class: 'empty' }, h('h2', {}, '화면을 열지 못했습니다'), h('p', {}, '기록 일부가 손상됐을 수 있습니다. 설정에서 백업을 내보내거나 불러올 수 있습니다.'), h('p', { class: 'dim' }, String(e?.message || e)), h('button', { class: 'btn primary', onclick: () => go('settings') }, '설정 열기')));
function mini() {
  if (!S.active) return null;
  return h('button', { class: 'mini', onclick: () => go('workout') }, h('i', { class: 'pulse' }), h('b', {}, S.active.editId ? '기록 수정 중' : '운동 중'), h('span', { class: 'num', id: 'mini-time' }, ''), h('span', { class: 'mini-go' }, '이어서 하기', icon('up', 18)));
}

// 시계: 0.25초마다 경과 시간과 휴식 시간을 갱신한다. 끝나는 시각을 저장하므로 화면이 꺼졌다 켜져도 정확하다.
export const tickers = new Set();
setInterval(() => {
  const a = S.active, now = Date.now();
  if (a?.rest && now >= a.rest.end) { const r = a.rest, late = now - r.end > 4000; a.rest = null; saveActive(); if (!late) { beep('end'); restOver(r); } document.body.classList.remove('flash'); void document.body.offsetWidth; document.body.classList.add('flash'); if (!cur.startsWith('#/workout')) toast('휴식 끝! 다음 세트를 시작하세요.'); }
  const m = document.getElementById('mini-time'); if (m && a) m.textContent = a.editId ? '' : a.rest ? `휴식 ${clock(Math.ceil((a.rest.end - now) / 1000))}` : clock((now - a.start) / 1000);
  for (const f of tickers) f(now);
  callTick(now); coachTick(now);
  if (drawn && drawn !== startOfDay(now) && /^(#\/home)?$/.test(cur) && !document.querySelector('.sheet-wrap')) refresh(); // 켜 둔 채 자정을 넘기면 오늘 화면으로 바꾼다
}, 250);

addEventListener('popstate', nav);
addEventListener('pointerdown', unlock, { passive: true }); addEventListener('touchend', unlock, { passive: true });
addEventListener('pointerdown', kick, { passive: true }); addEventListener('touchend', kick, { passive: true });
document.addEventListener('visibilitychange', () => { if (document.hidden) { saveActive(); flushPending(); } else pull(); });
addEventListener('pagehide', leaveApp);
addEventListener('saveerror', () => toast('저장하지 못했습니다. 설정에서 백업 파일을 내보내 주세요.'));
// 다른 탭에서 바꾼 것을 가져왔을 때. 따라 하거나 고르는 중인 화면은 처음으로 돌아가므로 그대로 둔다.
addEventListener('synced', (e) => { if (!/^#\/(play|lesson|pick|routine)/.test(cur)) refresh(); if (e.detail) toast(S.active ? '다른 창에서 기록한 세트를 불러왔습니다. 방금 누른 것은 다시 눌러 주세요.' : '다른 창에서 끝낸 운동입니다. 방금 누른 것은 저장하지 않았습니다.'); });

load().then(() => { if (S.active && !location.hash) swap('workout'); else render(); }, (e) => { root.replaceChildren(h('div', { class: 'empty' }, h('h2', {}, '기록을 불러오지 못했습니다'), h('p', {}, '사파리의 개인정보 보호 탭에서는 저장할 수 없습니다. 일반 탭이나 홈 화면 앱에서 열어 주세요.'), h('p', { class: 'dim' }, String(e?.message || e)))); });

// 오프라인 실행. 개발 중에는 ?sw를 붙였을 때만 켠다.
if (location.hostname !== 'localhost' || new URLSearchParams(location.search).has('sw')) startUpdates();
