// 잠금화면에 보낼 내용을 만들고, 아이폰 앱(ios/)이면 앱으로, 웹 앱이면 재생 카드로 보낸다.
import { num, load, pending, typeOf } from './calc.js';
import { showOnLock } from './nowplaying.js';
const port = globalThis.webkit?.messageHandlers?.ounwan;
export const isNative = !!port;
export async function native(type, data = {}) { if (!port) return null; try { return await port.postMessage({ type, ...data }); } catch { return null; } }

const goal = (ex, type, s) => (type === 'sec' ? num(s.sec) && `${num(s.sec)}초` : type === 'cardio' ? num(s.min) && `${num(s.min)}분` : num(s.reps) && `${num(s.kg) ? `${load(ex, s.kg)} × ` : ''}${num(s.reps)}회`) || '';
// 잠금화면에 보여 줄 내용: 다음에 할 세트와 휴식 시간
export function workoutLive(a, getEx) {
  if (!a || a.editId) return null;
  const base = { id: a.id, start: a.start, timer: '휴식', after: '휴식 끝' }, sets = a.items.flatMap((i) => i.sets), done = sets.filter((s) => s.done).length;
  if (!a.items.length) return { ...base, name: '운동 준비 중', detail: '운동을 골라 주세요', done: 0, total: 0 };
  const item = pending(a);
  if (!item) return { ...base, name: a.call ? '운동을 저장해 주세요' : '모든 세트 완료', detail: '운동완료를 눌러 저장하세요', done, total: sets.length };
  const ex = getEx(item.ex), n = item.sets.findIndex((s) => !s.done), name = ex.name, detail = [`${n + 1}/${item.sets.length}세트`, goal(ex, typeOf(ex, item.sets), item.sets[n])].filter(Boolean).join(' · ');
  if (a.call) return { ...base, ex: item.ex, name: '다음 세트 할 시간입니다', detail: `${name} ${detail}`, done, total: sets.length };
  return { ...base, ex: item.ex, name, detail, done, total: sets.length, ...(a.rest && { from: a.rest.end - a.rest.total * 1000, end: a.rest.end, alertTitle: '휴식 끝! 다음 세트', alertBody: `${name} ${detail}` }) };
}

let last = '', stretching = false, now = null;
// 음성·음악 끄기를 켰으면 웹 앱의 잠금화면 카드도 끈다. 카드를 띄우려면 소리 없는 음원이라도 재생해야 한다
function send(state, S) { const { lock, sound, quiet } = S.settings, s = JSON.stringify([state, lock, quiet, sound]); now = state; if (s === last) return; last = s; if (port) native('live', { state, sound }); else showOnLock(lock && !quiet ? state : null); }
export const resync = (S) => send(now, S);
export const syncWorkout = (S, getEx) => { if (!stretching) send(workoutLive(S.active, getEx), S); };
// 스트레칭 따라 하기 중에는 그 내용을 대신 보여 준다. state가 null이면 끝.
export function syncStretch(state, S, getEx) { stretching = !!state; if (state) send(state, S); else syncWorkout(S, getEx); }
