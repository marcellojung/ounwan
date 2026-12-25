// 다시 부르기: 휴식이 끝난 뒤 한참 아무 조작이 없으면 소리, 화면, 잠금화면 카드, 알림으로 부른다.
import { S, getEx, saveActive } from './store.js';
import { h } from './dom.js';
import { beep } from './sound.js';
import { callAt, lastSetAt } from './calc.js';
import { isNative, workoutLive } from './native.js';
import { go } from './app.js';

let base = Date.now(), busyUntil = 0, n = 0, bar = null, noted = false;
const reg = () => navigator.serviceWorker?.getRegistration().catch(() => null);
export const canNotify = !isNative && 'Notification' in globalThis && 'serviceWorker' in navigator;

function clear() {
  bar?.remove(); bar = null;
  if (S.active?.call) { delete S.active.call; saveActive(); }
  if (noted) { noted = false; reg()?.then((r) => r?.getNotifications({ tag: 'call' })).then((l) => l?.forEach((x) => x.close())); }
}
// 조작이 있었다. 여기서부터 다시 센다.
export function act() { base = Date.now(); n = 0; clear(); }
// 시간을 재며 버티는 세트처럼, 폰을 만지지 않아도 운동 중인 동안
export const busy = (until) => { busyUntil = until; };

function ring(a, now) {
  const { ex, name, detail } = workoutLive({ ...a, call: 0 }, getEx), min = Math.round((now - lastSetAt(a)) / 60000);
  const title = ex ? `마지막 세트 뒤 ${min}분이 지났습니다` : '모든 세트를 끝냈습니다', body = ex ? `다음: ${name} ${detail}` : '운동을 저장해 주세요.';
  a.call = n; saveActive(); beep('call');
  const then = (fn) => () => { act(); fn(); }, open = () => { if (!location.hash.startsWith('#/workout')) go('workout'); };
  bar?.remove();
  bar = h('div', { class: 'call', role: 'alert' }, h('b', {}, title), h('p', { class: 'small' }, body), h('div', { class: 'call-b' },
    ex && h('button', { onclick: then(() => { a.rest = { end: Date.now() + 180000, total: 180 }; saveActive(); }) }, '3분 더 쉬기'),
    h('button', { onclick: then(() => { open(); dispatchEvent(new Event('askfinish')); }) }, '운동 끝내기'),
    h('button', { class: 'go', onclick: then(open) }, '계속하기')));
  document.body.append(bar);
  if (canNotify && document.hidden && Notification.permission === 'granted') { noted = true; reg()?.then((r) => r?.showNotification(title, { body, tag: 'call', renotify: true, icon: './icons/icon-192.png', lang: 'ko' })).catch(() => {}); }
}

export function callTick(now) {
  const a = S.active; if (isNative) return;
  if (!a) { if (bar) clear(); return; }
  // 쉬는 중, 스트레칭 따라 하는 중, 앱 안에서 영상을 보는 중에는 세지 않는다.
  if (a.rest || location.hash.startsWith('#/play') || (!document.hidden && document.activeElement?.tagName === 'IFRAME')) { base = now; return; }
  const at = callAt(a, getEx, Math.max(base, busyUntil), n, S.settings.call); if (at === null || now < at) return;
  // 화면이 꺼져 앱이 멈춰 있다가 뒤늦게 깨어났으면 부르지 않고 다시 센다.
  if (now - at > (document.hidden ? 65000 : 4000)) { base = now; n = 0; return; }
  n++; ring(a, now);
}

const touch = (e) => { if (!e.target.closest?.('.call')) act(); };
for (const t of ['pointerdown', 'keydown', 'input']) addEventListener(t, touch, { passive: true, capture: true });
// 폰을 다시 열면 그때부터 세되, 떠 있는 안내는 직접 누를 때까지 남겨 둔다.
document.addEventListener('visibilitychange', () => { if (!document.hidden) { base = Date.now(); n = 0; } });
