// 새 버전 받기. 브라우저에 맡기면 앱을 오래 열어 둬야만 바뀌므로, 열 때마다 직접 확인하고 받으면 바로 바꾼다.
import { S } from './store.js';
import { toast } from './dom.js';
const sw = navigator.serviceWorker;
let reg = null, ready = false;

export const version = async () => { try { return ((await caches.keys()).filter((k) => k.startsWith('ounwan-')).at(-1) || '').slice(7, 13); } catch { return ''; } };
// 고르는 중이거나 적는 중, 운동 도중에는 화면을 새로 열지 않고 기다린다. 막 켠 직후는 괜찮다.
const calm = () => !/^#\/(play|pick|routine)/.test(location.hash) && !document.querySelector('.sheet-wrap') && !document.activeElement?.matches('input, textarea, select') && !document.hidden && (!S.active || performance.now() < 15000);
export function applyUpdate(force) { if (ready && (force || calm())) { ready = false; location.reload(); } }
const check = () => reg?.update().catch(() => {}); // 인터넷이 없으면 다음에 확인한다

export async function startUpdates() {
  if (!sw || !/^https?:$/.test(location.protocol)) return;
  let had = !!sw.controller;
  sw.addEventListener('controllerchange', () => { if (!had) { had = true; return; } ready = true; applyUpdate(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { applyUpdate(); check(); } });
  addEventListener('nav', () => setTimeout(applyUpdate, 0));
  try { reg = await sw.register('./sw.js', { updateViaCache: 'none' }); check(); } catch { /* 오프라인 저장 없이도 앱은 동작한다 */ }
}
// 설정의 "새 버전 확인"
export async function checkNow() {
  if (ready) return applyUpdate(true);
  if (!reg) return toast('이 브라우저에서는 확인할 수 없습니다.');
  try { await reg.update(); } catch { return toast('확인하지 못했습니다. 인터넷 연결을 확인해 주세요.'); }
  if (reg.installing || reg.waiting || ready) { toast('새 버전을 받는 중입니다. 곧 바뀝니다.'); setTimeout(() => applyUpdate(true), 4000); } else toast('최신 버전입니다.');
}
