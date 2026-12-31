// 휴식 종료음과 화면 켜짐 유지. 아이폰은 첫 터치 이후에만 소리를 허용한다.
import { S } from './store.js';
import { isNative, native } from './native.js';
import { resumeLock, session, mode, video, music as card } from './nowplaying.js';
let ctx, idle = 0, opened = false; // opened = 통로가 한 번이라도 열렸다
export const audio = () => ctx; // 음성 안내도 같은 통로로 낸다
card.lost = () => ctx?.state === 'interrupted'; // 잠금화면에서 멈춰 둔 사이에 다른 앱이 음악을 틀었어도 안다
// 이 앱이 폰의 소리를 차지한 동안(playback)에는 통로를 열어 둔다. 화면이 잠겨도 종료음이 나야 하기 때문이다.
// 아닐 때는 소리를 낼 때만 열고 곧 닫는다. 열어 둔 채 유튜브에 다녀오면 아이폰이 통로를 스스로 되살리면서 폰의 소리를 다시 잡는다. 앱이 닫아 둔 것은 되살리지 않는다.
const solo = () => mode === 'playback';
export async function wake() { clearTimeout(idle); if (ctx && ctx.state !== 'running') await Promise.race([ctx.resume().catch(() => {}), new Promise((ok) => setTimeout(ok, 1000))]); if (ctx?.state === 'running') opened = true; }
export function doze(sec = 3) { clearTimeout(idle); if (ctx && !solo()) idle = setTimeout(still, sec * 1000); }
export const still = () => { clearTimeout(idle); ctx?.suspend?.().catch(() => {}); };
card.pipe = () => { if (solo()) wake(); else if (document.hidden) still(); else doze(); };
document.addEventListener('visibilitychange', () => { if (document.hidden && !solo()) still(); }); // 다른 앱으로 갈 때 바로 닫는다
export function unlock() {
  if (S.settings.quiet && !S.settings.sound) return; // 낼 소리가 하나도 없으면 소리 통로를 열지 않는다
  resumeLock();
  if (!video() && !solo() && mode !== 'transient') session('transient'); // 알림음만 낼 때는 다른 앱의 음악이나 유튜브와 섞여 나오게 한다
  const A = window.AudioContext || window.webkitAudioContext; if (!ctx && !A) return;
  ctx ||= new A(); if (solo()) wake(); else if (!opened) { wake(); doze(); } // 아이폰은 화면을 누른 그 순간에 resume()을 불러야 처음 열린다. 그 뒤로는 누르지 않아도 다시 열 수 있다
}
export async function beep(kind = 'end') {
  if (isNative && kind !== 'tick') native('vibrate');
  if (!S.settings.sound || !ctx) return;
  navigator.vibrate?.({ end: [120, 60, 120], call: [400, 200, 400, 200, 400] }[kind] || 40);
  if (ctx.state !== 'running') await wake();
  if (ctx.state !== 'running') return; // 못 열었으면 그만둔다. 적어 두면 나중에 열릴 때 엉뚱하게 울린다
  const notes = { end: [[0, 880], [0.16, 880], [0.32, 1320]], tick: [[0, 660]], go: [[0, 990], [0.14, 1320]], call: [0, 0.9, 1.8].flatMap((t) => [[t, 1047], [t + 0.16, 1319], [t + 0.32, 1568]]) }[kind], loud = kind === 'call' ? 0.9 : 0.5;
  for (const [at, f] of notes) {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
    o.frequency.value = f; o.type = 'triangle'; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(loud, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.16);
  }
  doze(kind === 'call' ? 5 : 3);
}
let lock, want = false;
export async function awake(on) {
  want = on && S.settings.awake;
  if (isNative) { native('awake', { on: want }); return; }
  try { if (want && !lock && !document.hidden) { lock = await navigator.wakeLock?.request('screen'); lock?.addEventListener('release', () => { lock = null; }); } else if (!want && lock) { await lock.release(); lock = null; } } catch { lock = null; }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && want) awake(true); });
