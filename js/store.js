// 모든 데이터는 이 폰 안(IndexedDB)에만 저장한다.
import { EXERCISES, LIFT_ROUTINES, STRETCH_ROUTINES } from './data/exercises.js';
import { historyOf, autoTitle, num, doneSets, lastSetAt } from './calc.js';
import { isNative, native, syncWorkout } from './native.js';

const fresh = () => ({ v: 1, settings: { bodyKg: 70, rest: 60, sound: true, awake: true, lock: true, call: 2, voice: false, goal: 3, checks: ['workout', 'stretch', 'water', 'meal', 'sleep', 'weight', 'steps'], lastBackup: 0 }, routines: structuredClone(LIFT_ROUTINES), stretches: structuredClone(STRETCH_ROUTINES), workouts: [], custom: [], videos: {}, notes: {}, basics: {}, days: {}, habits: [], foods: [], plan: null, given: STRETCH_ROUTINES.map((r) => r.id) });
export const S = { ...fresh(), active: null };
const byId = new Map(EXERCISES.map((e) => [e.id, e]));
export const getEx = (id) => byId.get(id) || S.custom.find((e) => e.id === id) || { id, name: '삭제된 운동', group: '기타', equip: '', type: 'kg', main: [], sub: [], how: [], avoid: [] };
export const allExercises = () => [...S.custom, ...EXERCISES];
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// ── 저장소
let dbp, conn;
const db = () => (dbp ||= new Promise((ok, no) => { const r = indexedDB.open('ounwan', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => { conn = r.result; ok(conn); }; r.onerror = () => no(r.error); }));
// 사파리는 떠나는 페이지가 저장소를 쥐고 있으면 다음 페이지가 열리지 않는다. 떠날 때는 새로 쓰지 말고 연결을 닫는다.
export function leaveDb() { conn?.close(); conn = dbp = undefined; }
const tx = async (mode, fn) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('kv', mode), q = fn(t.objectStore('kv')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); };
const plain = () => { const { active, ...rest } = S; return JSON.parse(JSON.stringify(rest)); };

export const status = { error: null };
let timer = 0;
export const flushPending = () => { if (timer) flush(); };
export function save() { clearTimeout(timer); timer = setTimeout(flush, 120); }
export async function flush() {
  clearTimeout(timer); timer = 0;
  if (isNative) native('mirror', { text: backupText() }); // 앱에서는 파일로도 한 벌 더 둔다
  try { await tx('readwrite', (s) => s.put(plain(), 'main')); status.error = null; } catch (e) { status.error = e; dispatchEvent(new CustomEvent('saveerror')); }
}
// 진행 중인 운동은 앱이 갑자기 꺼져도 남도록 바로 저장한다.
export function saveActive() { try { S.active ? localStorage.setItem('ounwan.active', JSON.stringify(S.active)) : localStorage.removeItem('ounwan.active'); } catch { /* 저장 공간 부족은 flush에서 알린다 */ } syncWorkout(S, getEx); }

function adopt(data) {
  const f = fresh();
  Object.assign(S, f, data, { settings: { ...f.settings, ...(data.settings || {}) } });
  S.workouts.sort((a, b) => b.start - a.start);
  // 나중에 추가된 기본 스트레칭 루틴은 한 번만 넣어 준다. 지운 것은 다시 넣지 않는다.
  const given = data.given || ['s-upper', 's-lower', 's-full'];
  S.stretches.push(...structuredClone(STRETCH_ROUTINES.filter((r) => !given.includes(r.id) && !S.stretches.some((x) => x.id === r.id))));
  S.given = f.given;
}
export async function load() {
  let data = await tx('readonly', (s) => s.get('main'));
  if (!data && isNative) { const text = await native('mirror.read'); if (text) try { data = parseBackup(text); } catch { /* 읽을 수 없으면 새로 시작 */ } }
  if (data) adopt(data);
  try { S.active = JSON.parse(localStorage.getItem('ounwan.active') || 'null'); } catch { S.active = null; }
  syncWorkout(S, getEx);
  navigator.storage?.persist?.().catch(() => {});
}

// ── 백업
export const backupText = () => JSON.stringify({ app: 'ounwan', exported: new Date().toISOString(), data: plain() }, null, 1);
export function parseBackup(text) {
  const j = JSON.parse(text);
  if (j.app !== 'ounwan' || !Array.isArray(j.data?.workouts)) throw new Error('이 앱의 백업 파일이 아닙니다.');
  for (const w of j.data.workouts) if (!Number.isFinite(w.start) || !Array.isArray(w.items) || w.items.some((i) => typeof i.ex !== 'string' || !Array.isArray(i.sets))) throw new Error('백업 파일이 손상되었습니다.');
  return j.data;
}
export async function restore(data) { adopt(data); await flush(); }
export async function wipe() { Object.assign(S, fresh(), { active: null }); saveActive(); await flush(); }

// ── 운동 진행
const emptySet = (ex) => (ex.type === 'sec' ? { sec: ex.group === '스트레칭' ? 30 : null } : ex.type === 'cardio' ? { min: null, km: null } : { kg: null, reps: null });
// 지난번에 한 무게·횟수를 그대로 채워 둔다.
export function newItem(exId, source) {
  const ex = getEx(exId), prev = source || historyOf(S.workouts, exId)[0]?.sets;
  const n = ex.type === 'cardio' ? 1 : ex.type === 'sec' ? (ex.sides === 2 ? 2 : 3) : 4;
  const sets = prev?.length ? prev.map(({ kg, reps, sec, min, km }) => JSON.parse(JSON.stringify({ kg, reps, sec, min, km }))) : Array.from({ length: n }, () => emptySet(ex));
  return { ex: exId, sets: sets.map((s) => ({ ...s, done: false })) };
}
export function startWorkout({ title = '', items = [], source } = {}) {
  S.active = { id: uid(), kind: 'lift', title, start: Date.now(), idx: 0, rest: null, items: items.map((id) => newItem(id, source?.items.find((i) => i.ex === id) && doneSets(source.items.find((i) => i.ex === id)))) };
  saveActive();
}
export function editWorkout(w) { S.active = { ...structuredClone(w), idx: 0, rest: null, editId: w.id }; saveActive(); }
export function addItems(ids) { const a = S.active, at = a.items.length; for (const id of ids) a.items.push(newItem(id)); a.idx = at; saveActive(); }

// 끝내기를 잊었으면 마지막 세트 시각을 끝난 시각으로 본다.
export function endTime(a) {
  if (a.editId) return a.end;
  const last = lastSetAt(a), now = Date.now();
  return last && now - last > 20 * 60000 ? last + 60000 : now;
}
export function finishWorkout() {
  const a = S.active, end = endTime(a);
  const items = a.items.map((i) => ({ ex: i.ex, sets: doneSets(i).map((s) => { const o = {}; for (const k of ['kg', 'reps', 'sec', 'min', 'km']) if (s[k] !== null && s[k] !== undefined && s[k] !== '') o[k] = num(s[k]); return { ...o, done: true }; }) })).filter((i) => i.sets.length);
  const w = { id: a.editId || a.id, kind: a.kind || 'lift', title: a.title || autoTitle(a.start, a.kind), start: a.start, end: Math.max(end, a.start), items };
  S.workouts = [w, ...S.workouts.filter((x) => x.id !== w.id)].sort((x, y) => y.start - x.start);
  S.active = null; saveActive(); flush();
  return w;
}
export function logStretch(title, start, done) {
  const m = new Map(); for (const { ex, sec } of done) m.set(ex, [...(m.get(ex) || []), { sec: Math.round(sec), done: true }]);
  const w = { id: uid(), kind: 'stretch', title: title || autoTitle(start, 'stretch'), start, end: Date.now(), items: [...m].map(([ex, sets]) => ({ ex, sets })) };
  S.workouts = [w, ...S.workouts]; flush(); return w;
}
export function removeWorkout(id) { S.workouts = S.workouts.filter((w) => w.id !== id); flush(); }
export const lastDone = (items) => S.workouts.find((w) => w.kind !== 'stretch' && w.items.filter((i) => items.includes(i.ex)).length >= Math.max(1, Math.ceil(items.length * 0.6)));
