// 웹 앱용 잠금화면 표시. 소리 없는 음원을 재생해 잠금화면의 재생 카드에 세트와 남은 휴식 시간을 띄운다.
// 재생 중에는 화면이 잠겨도 타이머가 계속 돌아 휴식 종료음도 울린다. 대신 켤 때 다른 음악 앱의 소리는 멈춘다.
// 그 뒤에 다른 앱이 소리를 내면 이쪽이 멈춘다. 그때는 양보하고 다시 켜지 않는다. 화면을 누를 때마다 다시 켜면 그 앱의 소리가 매번 끊긴다.
const ms = globalThis.navigator?.mediaSession;
export const canShowOnLock = !!ms && typeof globalThis.MediaMetadata === 'function';
let el, cur = null, ours = true, away = false; // ours = 이 앱이 멈춰 둔 것(또는 아직 안 튼 것), away = 다른 앱에 양보하는 중
// 운동 id로 동작 그림을 주는 함수. app.js가 넣어 준다. 아직 없으면 만들어 두고 ready를 부른다.
export const art = { get: () => null };

export function silentWav(sec = 20, rate = 8000) {
  const n = sec * rate, b = new Uint8Array(44 + n).fill(128), v = new DataView(b.buffer), text = (at, s) => [...s].forEach((c, i) => { b[at + i] = c.charCodeAt(0); });
  text(0, 'RIFF'); v.setUint32(4, 36 + n, true); text(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); text(36, 'data'); v.setUint32(40, n, true);
  return b;
}
export const music = { on: false, lost: null, pipe: null, // sound.js가 넣어 준다. lost = 다른 앱이 소리를 가져갔는지, pipe = 소리 통로를 열어 둘지 닫을지 다시 정한다
  session: (t) => { if (t === 'playback' || !cur || away) session(t); } }; // 배경 음악(music.js)이 쓰는 자리. 잠금화면의 재생·멈춤도 함께 듣는다
// playback = 폰의 소리를 이 앱이 차지한다(잠금화면 카드, 배경 음악). transient = 다른 앱의 소리와 섞는다
export let mode = '';
export const session = (type) => { mode = type; try { if (navigator.audioSession) navigator.audioSession.type = type; } catch { /* 지원 안 함 */ } music.pipe?.(); };
// 하던 운동을 이어서 연 것인지. 유튜브를 보는 동안 폰이 이 앱을 정리하면 돌아올 때 새로 열린다. 그때 잠금화면 카드와 음악을 저절로 켜면 유튜브가 끊기므로 켜지 않는다
export const resumed = (start) => Date.now() - start > 10000;
let first = true;
// 아이폰은 화면을 누른 순간에만 재생을 허용하므로, 누를 때마다 멈춰 있으면 다시 켠다.
// 이 앱이 멈추지 않았는데 멈춰 있으면 다른 앱이 소리를 가져간 것이다. 멈췄다는 알림(pause)이 늦게 올 수 있어 여기서도 본다.
export function resumeLock() { if (video()) return; music.check?.(); if (!cur || away || !el?.paused) return; if (ours && !music.lost?.()) go(); else giveWay(); }
// 앱 안에서 유튜브 자세 영상을 트는 중. 아이폰은 영상을 틀면 이 앱의 다른 재생기를 멈춘다. 다른 앱이 가져간 것이 아니므로 영상이 있는 화면을 나가면 다시 켠다
export const video = () => !!document.querySelector('iframe.vid');
const go = () => { ours = false; session('playback'); el.play().catch((e) => { if (e?.name === 'NotAllowedError' && el.paused) ours = true; }); }; // 폰이 막은 것이면 다음에 누를 때 다시 켠다
const halt = () => { if (el && !el.paused) { ours = true; el.pause(); } };
// 이미 멈춘 재생기에 pause()를 또 부르는 까닭: 아이폰은 밀려난 재생기를 "틀던 중"으로 기억했다가, 뒤에 알림음이 울리면 함께 되살려 다른 앱의 음악을 다시 끊는다. pause()를 부르면 잊는다.
function giveWay() { away = ours = true; el.pause(); ms.playbackState = 'paused'; if (!music.on) session('transient'); }

// 휴식 중에는 막대의 남은 시간이 곧 남은 휴식 시간이고, 아닐 때는 지난 시간이 운동 시간이다. (사파리는 무한대 길이를 받지 않는다)
export function position(state, now = Date.now()) {
  if (state.held) return { duration: state.held.len, position: Math.min(state.held.len, Math.max(0, state.held.len - state.held.left)), playbackRate: 1 }; // 멈춰 둔 스트레칭
  if (state.end > now) { const duration = (state.end - state.from) / 1000; return { duration, position: Math.min(duration, Math.max(0, duration - (state.end - now) / 1000)), playbackRate: 1 }; }
  const gone = Math.max(0, (now - state.start) / 1000), span = 3 * 3600;
  return { duration: span * (Math.floor(gone / span) + 1), position: gone, playbackRate: 1 };
}

export function showOnLock(state) {
  if (!canShowOnLock) return;
  const was = cur, again = first && !!state && resumed(state.start); cur = state; first = false;
  if (!state) { if (!was) return; halt(); ms.metadata = null; ms.playbackState = 'none'; if (!music.on) session('transient'); return; }
  if (!el) {
    el = new Audio(URL.createObjectURL(new Blob([silentWav()], { type: 'audio/wav' }))); el.loop = true;
    el.addEventListener('play', () => { if (away) halt(); else ms.playbackState = 'playing'; }); // 양보하는 중에 폰이 되살리면 다시 멈춘다
    el.addEventListener('pause', () => { if (!cur || !el.paused) return; if (video()) ours = true; if (ours) ms.playbackState = 'paused'; else giveWay(); });
    ms.setActionHandler('play', () => { away = false; if (el.paused) go(); music.play?.(); }); ms.setActionHandler('pause', () => { halt(); music.pause?.(); });
  }
  if (!was) { away = again; if (away) session('transient'); else if (el.paused) go(); } else resumeLock();
  const left = state.end ? state.end - Date.now() : 0, resting = left > 0;
  const img = state.ex && art.get(state.ex, () => { if (cur?.ex === state.ex) showOnLock(cur); });
  ms.metadata = new MediaMetadata({ title: resting && state.timer === '휴식' ? `휴식 중 · 다음 ${state.name}` : state.name, artist: state.detail, album: state.total ? `오운완 ${state.done}/${state.total} 완료` : '오운완', artwork: [img ? { src: img, sizes: '512x512', type: 'image/jpeg' } : { src: new URL('icons/icon-512.png', document.baseURI).href, sizes: '512x512', type: 'image/png' }] });
  ms.playbackState = state.held || el.paused ? 'paused' : 'playing';
  try { ms.setPositionState(position(state)); } catch { /* 막대 없이 글자만 보인다 */ }
}
