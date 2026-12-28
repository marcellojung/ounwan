// 웹 앱용 잠금화면 표시. 소리 없는 음원을 재생해 잠금화면의 재생 카드에 세트와 남은 휴식 시간을 띄운다.
// 재생 중에는 화면이 잠겨도 타이머가 계속 돌아 휴식 종료음도 울린다. 대신 다른 음악 앱의 소리는 멈춘다.
const ms = globalThis.navigator?.mediaSession;
export const canShowOnLock = !!ms && typeof globalThis.MediaMetadata === 'function';
let el, cur = null;
// 운동 id로 동작 그림을 주는 함수. app.js가 넣어 준다. 아직 없으면 만들어 두고 ready를 부른다.
export const art = { get: () => null };

export function silentWav(sec = 20, rate = 8000) {
  const n = sec * rate, b = new Uint8Array(44 + n).fill(128), v = new DataView(b.buffer), text = (at, s) => [...s].forEach((c, i) => { b[at + i] = c.charCodeAt(0); });
  text(0, 'RIFF'); v.setUint32(4, 36 + n, true); text(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); text(36, 'data'); v.setUint32(40, n, true);
  return b;
}
export const music = { on: false, session: (t) => { if (t === 'playback' || !cur) session(t); } }; // 배경 음악(music.js)이 쓰는 자리. 잠금화면의 재생·멈춤도 함께 듣는다
const session = (type) => { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch { /* 지원 안 함 */ } };
// 아이폰은 화면을 누른 순간에만 재생을 허용하므로, 누를 때마다 멈춰 있으면 다시 켠다.
export function resumeLock() { if (cur && el?.paused) el.play().catch(() => {}); }

// 휴식 중에는 막대의 남은 시간이 곧 남은 휴식 시간이고, 아닐 때는 지난 시간이 운동 시간이다. (사파리는 무한대 길이를 받지 않는다)
export function position(state, now = Date.now()) {
  if (state.held) return { duration: state.held.len, position: Math.min(state.held.len, Math.max(0, state.held.len - state.held.left)), playbackRate: 1 }; // 멈춰 둔 스트레칭
  if (state.end > now) { const duration = (state.end - state.from) / 1000; return { duration, position: Math.min(duration, Math.max(0, duration - (state.end - now) / 1000)), playbackRate: 1 }; }
  const gone = Math.max(0, (now - state.start) / 1000), span = 3 * 3600;
  return { duration: span * (Math.floor(gone / span) + 1), position: gone, playbackRate: 1 };
}

export function showOnLock(state) {
  if (!canShowOnLock) return;
  const was = cur; cur = state;
  if (!state) { if (!was) return; el?.pause(); ms.metadata = null; ms.playbackState = 'none'; if (!music.on) session('transient'); return; }
  if (!el) {
    el = new Audio(URL.createObjectURL(new Blob([silentWav()], { type: 'audio/wav' }))); el.loop = true;
    el.addEventListener('play', () => { ms.playbackState = 'playing'; }); el.addEventListener('pause', () => { if (cur) ms.playbackState = 'paused'; });
    ms.setActionHandler('play', () => { resumeLock(); music.play?.(); }); ms.setActionHandler('pause', () => { el.pause(); music.pause?.(); });
  }
  if (!was) session('playback');
  resumeLock();
  const left = state.end ? state.end - Date.now() : 0, resting = left > 0;
  const img = state.ex && art.get(state.ex, () => { if (cur?.ex === state.ex) showOnLock(cur); });
  ms.metadata = new MediaMetadata({ title: resting && state.timer === '휴식' ? `휴식 중 · 다음 ${state.name}` : state.name, artist: state.detail, album: state.total ? `오운완 ${state.done}/${state.total} 완료` : '오운완', artwork: [img ? { src: img, sizes: '512x512', type: 'image/jpeg' } : { src: new URL('icons/icon-512.png', document.baseURI).href, sizes: '512x512', type: 'image/png' }] });
  ms.playbackState = state.held || el.paused ? 'paused' : 'playing';
  try { ms.setPositionState(position(state)); } catch { /* 막대 없이 글자만 보인다 */ }
}
