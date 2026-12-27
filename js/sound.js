// 휴식 종료음과 화면 켜짐 유지. 아이폰은 첫 터치 이후에만 소리를 허용한다.
import { S } from './store.js';
import { isNative, native } from './native.js';
import { resumeLock } from './nowplaying.js';
let ctx;
export const audio = () => ctx; // 음성 안내도 같은 통로로 낸다
export function unlock() {
  resumeLock();
  if (ctx) { if (ctx.state !== 'running') ctx.resume().catch(() => {}); return; }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'transient'; } catch { /* 지원 안 함 */ }
  ctx = new A();
}
export function beep(kind = 'end') {
  if (isNative && kind !== 'tick') native('vibrate');
  if (!S.settings.sound || !ctx) return;
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  const notes = { end: [[0, 880], [0.16, 880], [0.32, 1320]], tick: [[0, 660]], go: [[0, 990], [0.14, 1320]], call: [0, 0.9, 1.8].flatMap((t) => [[t, 1047], [t + 0.16, 1319], [t + 0.32, 1568]]) }[kind], loud = kind === 'call' ? 0.9 : 0.5;
  for (const [at, f] of notes) {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
    o.frequency.value = f; o.type = 'triangle'; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(loud, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.16);
  }
  navigator.vibrate?.({ end: [120, 60, 120], call: [400, 200, 400, 200, 400] }[kind] || 40);
}
let lock, want = false;
export async function awake(on) {
  want = on && S.settings.awake;
  if (isNative) { native('awake', { on: want }); return; }
  try { if (want && !lock && !document.hidden) { lock = await navigator.wakeLock?.request('screen'); lock?.addEventListener('release', () => { lock = null; }); } else if (!want && lock) { await lock.release(); lock = null; } } catch { lock = null; }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && want) awake(true); });
