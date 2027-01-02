// 모든 데이터는 이 폰 안(IndexedDB)에만 저장한다.
import { EXERCISES, LIFT_ROUTINES, STRETCH_ROUTINES } from './data/exercises.js';
import { autoTitle, num, doneSets, blank, lastSetAt, fmtFull, merge, changes, same, typeOf, AIM, toUnit, toKg } from './calc.js';
import { isNative, native, syncWorkout } from './native.js';

const fresh = () => ({ v: 1, settings: { bodyKg: 70, rest: 60, sound: true, quiet: false, awake: true, lockCard: false, call: 2, voice: false, voiceLift: false, voiceId: '', voiceRate: 1, voicePitch: 1, musicStretch: 'calm', musicLift: '', musicVol: 2, gap: 5, quick: 30, goal: 3, checks: ['workout', 'stretch', 'weight'], lastBackup: 0, backupLater: 0, suggest: true }, routines: structuredClone(LIFT_ROUTINES), stretches: structuredClone(STRETCH_ROUTINES), workouts: [], custom: [], videos: {}, notes: {}, units: {}, basics: {}, days: {}, habits: [], foods: [], plan: null, given: [...LIFT_ROUTINES, ...STRETCH_ROUTINES].map((r) => r.id) });
export const S = { ...fresh(), active: null };
const byId = new Map(EXERCISES.map((e) => [e.id, e]));
const find = (id) => byId.get(id) || S.custom.find((e) => e.id === id) || { id, name: '삭제된 운동', group: '기타', equip: '', type: 'kg', main: [], sub: [], how: [], avoid: [] };
export const getEx = (id) => { const e = find(id); return S.units[id] === 'lb' ? { ...e, unit: 'lb' } : e; }; // S.units = lb로 적는 운동
export const allExercises = () => [...S.custom, ...EXERCISES];
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// ── 저장소
let dbp, conn;
const db = () => (dbp ||= new Promise((ok, no) => { const r = indexedDB.open('ounwan', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => { conn = r.result; ok(conn); }; r.onerror = () => no(r.error); }));
function closeDb() { conn?.close(); conn = dbp = undefined; }
// fn이 돌려준 함수는 모두 쓴 바로 뒤에 부른다.
const tx = async (mode, fn) => { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('kv', mode), end = fn(t.objectStore('kv')); t.oncomplete = () => ok(end?.()); t.onerror = t.onabort = () => no(t.error); }); };
const kept = () => { const { active, ...rest } = S; return rest; }, plain = () => JSON.parse(JSON.stringify(kept())), newest = (a, b) => b.start - a.start;

export const status = { error: null };
const failed = (e) => { status.error = e; closeDb(); dispatchEvent(new CustomEvent('saveerror')); return false; }; // 연결이 끊긴 것일 수 있으니 다음에는 새로 연다
const synced = (lost) => queueMicrotask(() => dispatchEvent(new CustomEvent('synced', { detail: lost }))); // 다른 탭의 것을 가져왔으니 화면을 다시 그린다
let timer = 0, rev, base, edits = 0, saved = 0; // rev = 마지막으로 읽거나 쓴 판의 번호, base = 그 내용, edits = 바꾼 횟수, saved = 그 가운데 저장한 데까지
const mirror = () => { if (isNative) native('mirror', { text: backupText() }); }; // 앱에서는 파일로도 한 벌 더 둔다
export const flushPending = () => { if (timer) flush(); };
export function save() { edits++; clearTimeout(timer); timer = setTimeout(flush, 120); }
// 저장했으면 true. 그사이 다른 탭에서 저장했으면 이 탭에서 바꾼 것만 그 위에 얹는다. all이면 합치지 않고 통째로 바꾼다.
export async function flush(all) {
  edits++; clearTimeout(timer); timer = 0; mirror();
  try {
    await tx('readwrite', (s) => {
      let id = uid(), n, mine, out; const r = s.get('rev'), write = () => { s.put(out, 'main'); s.put(id, 'rev'); };
      r.onsuccess = () => {
        n = edits; mine = out = plain(); if (all || r.result === rev) return write();
        const q = s.get('main'); q.onsuccess = () => { if (q.result) { out = merge(base, mine, q.result); out.workouts.sort(newest); } if (same(out, q.result)) id = r.result; else write(); };
      };
      return () => {
        rev = id; base = out; saved = n; setDrafts(drafts().filter((d) => !holds(out.workouts, d))); if (n === edits) setLates(lates().filter((x) => !taken.has(x.id)));
        if (out !== mine) { adopt(merge(mine, kept(), structuredClone(out))); synced(); }
      };
    });
    status.error = null; return true;
  } catch (e) { return failed(e); }
}

// ── localStorage. 바로 적히지만 자리가 작다. 바뀔 때마다 적는 것과, 저장하지 못한 채 끝날 수 있는 것을 둔다.
const parse = (t) => { try { return JSON.parse(t); } catch { return null; } };
const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } }, put = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; } catch { return false; } };
const listOf = (k) => [parse(read(k))].flat().filter(Boolean), setList = (k, l) => { const t = l.length ? JSON.stringify(l) : null; return t === read(k) || put(k, t); };
// 아직 기록에 넣지 않은 스트레칭들. 같은 기록이 더 늦게 끝난 것으로 들어 있어야 넣은 것이다. (따라 하는 중에 다른 탭을 열면 앞부분만 들어간다)
const DRAFT = 'ounwan.stretch', drafts = () => listOf(DRAFT).filter((w) => w.items), setDrafts = (l) => setList(DRAFT, l), holds = (l, d) => l.some((w) => w.id === d.id && w.end >= d.end);
// 따라 하다 나간 곳. 내용은 screens/stretch.js가 정한다. 없어도 기록에는 영향이 없다
const POINT = 'ounwan.point';
export const getPoint = () => parse(read(POINT));
export const setPoint = (p) => put(POINT, p && JSON.stringify(p));
// 저장하지 못한 채 떠난 탭이 남긴 것 { id, was, now }. 다음에 열거나 앞으로 온 탭이 얹는다. taken = 이 탭이 남겼거나 얹은 것, left = 이 탭이 남긴 것과 그때의 내용
const LATE = 'ounwan.late', lates = () => listOf(LATE), setLates = (l) => setList(LATE, l), taken = new Set(); let left = null;
// 떠날 때. 사파리는 떠나는 페이지가 저장소를 쥐고 있으면 다음 페이지가 열리지 않고, 크롬은 쓰던 것도 끊는다. 그래서 새로 쓰지 않고, 바뀐 곳만 남긴 뒤 연결을 닫는다.
export function leaveApp() {
  saveActive();
  if (base && edits !== saved) { const all = plain(), [was, now] = changes(base, all), id = uid(); if (setLates([...lates().filter((x) => x.id !== left?.id), { id, was, now }])) { taken.add(id); left = { id, all }; clearTimeout(timer); timer = 0; } }
  closeDb();
}
// 남긴 것을 얹는다. 그 뒤에 다른 탭에서도 바꾼 곳은 나중에 저장한 것을 둔다.
function takeLates() { const l = lates().filter((x) => !taken.has(x.id)); for (const x of l) { taken.add(x.id); adopt(merge(x.was, plain(), x.now)); } return l.length > 0; }

// ── 진행 중인 운동: 앱이 갑자기 꺼져도 남도록 바꿀 때마다 localStorage에 적는다. 가득 찼으면(spare) IndexedDB에 적는다.
const KEY = 'ounwan.active';
let seen = null, side = null, last = null, spare = false; // seen, side = localStorage와 IndexedDB에 적혀 있던 것을 마지막으로 본 내용(side가 있으면 그쪽이 새것), last = 이 탭이 마지막으로 적은 내용
const json = (a) => (a ? JSON.stringify(a) : null), sameSets = (a, b) => same(parse(a)?.items, parse(b)?.items);
export function saveActive() {
  const now = json(S.active);
  if (now !== last && !takeActive(true)) {
    const was = spare; last = now; spare = !put(KEY, now); if (!spare) seen = now;
    if (spare || was) saveSide();
  }
  syncWorkout(S, getEx);
}
// IndexedDB는 읽어 봐야 안다. 다른 탭에서 세트를 바꿔 놓았으면 덮지 않고 가져온다.
function saveSide() {
  let had, now, ok;
  tx('readwrite', (s) => {
    const q = s.get('active'); q.onsuccess = () => { had = json(q.result); now = spare ? json(S.active) : null; ok = had === side || sameSets(had, side); if (ok) s.put(parse(now), 'active'); };
    return () => { if (ok) side = now; else if (!takeActive(true, had)) saveSide(); };
  }).catch(failed);
}
// 다른 탭에서 바꾼 운동을 가져온다. mine = 이 탭에서도 바꾼 참이면, 저쪽에서 세트를 바꿨을 때만 따른다. 옛 화면이 새 세트를 덮지 않게 한다.
// got = IndexedDB에서 방금 읽은 것. 주지 않으면 바로 볼 수 있는 localStorage만 본다.
function takeActive(mine, got) {
  const was = side ?? seen, k = read(KEY), now = got !== undefined ? got ?? k : k !== seen ? k : was;
  if (got !== undefined) { side = got; spare = !!got; } else if (k !== seen) side = null;
  seen = k; if (now === was || (mine && sameSets(now, was))) return false;
  S.active = parse(now); last = now; syncWorkout(S, getEx); synced(mine); return true;
}
// 앞으로 돌아왔을 때와 운동을 끝내기 전에, 그동안 다른 탭에서 저장한 것을 가져온다. 하던 운동이 저쪽 것으로 바뀌었으면 true. 처음 읽기 전이면 아직 할 일이 없다.
export async function pull(mine) {
  if (!base) return false; let took = takeActive(mine);
  if (left) { if (!lates().some((x) => x.id === left.id)) base = left.all; left = null; } // 떠난 사이 다른 탭이 얹었으면 이미 저장된 것이다
  try {
    const [no, got] = await tx('readonly', (s) => { const q = ['rev', 'active'].map((k) => s.get(k)); return () => q.map((x) => x.result); });
    if (last === (side ?? seen)) took = takeActive(mine, json(got)) || took; // 이 탭에서 방금 바꾼 것을 적는 중이면 saveSide가 견준다
    const late = takeLates(); if (late) synced(); if (late || no !== rev || edits !== saved) await flush();
  } catch { closeDb(); }
  return took;
}

const LISTS = ['main', 'sub', 'how', 'avoid']; // 운동마다 있어야 하는 목록
function adopt(data) {
  const f = fresh();
  Object.assign(S, f, data, { settings: { ...f.settings, voiceLift: !!data.settings?.voice, ...(data.settings || {}) } });
  S.workouts.sort(newest); // voiceLift가 생기기 전의 기록이면 스트레칭 음성을 켜 둔 사람에게만 켠다
  // 전에는 직접 추가한 스트레칭도 무게로 적게 되어 있었다. 횟수나 분으로 적은 적이 없으면 초로 바꾼다.
  for (const e of S.custom) { for (const k of LISTS) e[k] ||= []; if (e.group === '스트레칭' && !S.workouts.some((w) => w.items?.some((i) => i.ex === e.id && i.sets?.some((s) => s?.reps || s?.min)))) e.type = 'sec'; }
  // 나중에 추가된 기본 루틴은 한 번만 넣어 준다. 지운 것은 다시 넣지 않는다. 처음 네 개의 운동 루틴은 전부터 있던 것이다.
  const given = [...(data.given || ['s-upper', 's-lower', 's-full']), 'r-push', 'r-pull', 'r-legs', 'r-shoulder'];
  S.routines.push(...structuredClone(LIFT_ROUTINES.filter((r) => !given.includes(r.id) && !S.routines.some((x) => x.id === r.id))));
  S.stretches.push(...structuredClone(STRETCH_ROUTINES.filter((r) => !given.includes(r.id) && !S.stretches.some((x) => x.id === r.id))));
  S.given = f.given;
}
export async function load() {
  let [data, no, extra] = await tx('readonly', (s) => { const q = ['main', 'rev', 'active'].map((k) => s.get(k)); return () => q.map((x) => x.result); });
  if (!data && isNative) { const text = await native('mirror.read'); if (text) try { data = parseBackup(text); } catch { /* 읽을 수 없으면 새로 시작 */ } }
  if (data) adopt(data);
  rev = no; base = plain(); seen = read(KEY); side = json(extra); spare = !!extra; last = side ?? seen; S.active = parse(last);
  const late = takeLates(), l = drafts(), add = l.filter((d) => !holds(S.workouts, d)); // 떠난 탭이 남긴 것, 도중에 꺼졌거나 저장하지 못한 스트레칭
  S.workouts = [...add, ...S.workouts.filter((w) => !add.some((d) => d.id === w.id))].sort(newest); if (late || l.length) flush();
  syncWorkout(S, getEx);
  navigator.storage?.persist?.().catch(() => {});
}

// ── 백업. 하던 운동은 끝낸 세트까지 기록으로 넣는다. (횟수나 시간을 지운 세트는 뺀다)
export function backupText() {
  const data = plain(), a = S.active, w = a && !a.editId && record(a); if (w && w.items.length) data.workouts = [w, ...data.workouts.filter((x) => x.id !== w.id)];
  return JSON.stringify({ app: 'ounwan', exported: new Date().toISOString(), data }, null, 1);
}
// 앱이 읽다가 멈출 만한 곳을 찾아 이름을 돌려준다.
const obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o), str = (s) => typeof s === 'string', list = (l, ok) => Array.isArray(l) && l.every((x) => ok(x)), each = (o, ok) => obj(o) && Object.values(o).every(ok), routine = (r) => obj(r) && list(r.items, str) && (r.goals === undefined || each(r.goals, (g) => obj(g) && Number.isInteger(g.n) && g.n > 0 && g.n <= 50 && Number.isFinite(g.v)));
const PARTS = { routines: ['루틴', (v) => list(v, routine)], stretches: ['스트레칭 루틴', (v) => list(v, routine)], given: ['스트레칭 루틴', (v) => list(v, str)], quick: ['빠른 스트레칭', routine], custom: ['직접 추가한 운동', (v) => list(v, (e) => str(e?.id) && str(e.name) && LISTS.every((k) => e[k] === undefined || list(e[k], str)))],
  days: ['매일 체크', (v) => each(v, obj)], habits: ['습관', (v) => list(v, obj)], plan: ['계획', (v) => v === null || (obj(v) && list(v.days, Number.isFinite) && (v.own === undefined || each(v.own, str)))], settings: ['설정', (v) => obj(v) && (v.checks === undefined || list(v.checks, str))], videos: ['저장한 영상', obj], notes: ['메모', obj], units: ['무게 단위', obj], basics: ['기본기', obj] };
function broken(d) {
  const n = d.workouts.findIndex((w) => !Number.isFinite(w?.start) || !Number.isFinite(w.end) || !list(w.items, (i) => str(i?.ex) && list(i.sets, obj)));
  if (n >= 0) return `${Number.isFinite(d.workouts[n]?.start) ? fmtFull(d.workouts[n].start) : `${n + 1}번째`} 운동 기록`;
  return Object.entries(PARTS).find(([k, [, ok]]) => d[k] !== undefined && !ok(d[k]))?.[1][0];
}
// file = 사용자가 고른 파일. 앱이 스스로 남긴 사본은 조금 어긋나도 살리고, 백업한 것으로 치지 않는다.
export function parseBackup(text, file) {
  const j = JSON.parse(text);
  if (j?.app !== 'ounwan' || !Array.isArray(j.data?.workouts)) throw new Error('이 앱의 백업 파일이 아닙니다.');
  if (!file) return j.data;
  const bad = broken(j.data), at = Date.parse(j.exported); if (bad) throw new Error(`백업 파일이 손상되었습니다. (${bad})`);
  const ids = new Set(), idOf = (w) => { const id = str(w.id) && /^[\w-]+$/.test(w.id) && !ids.has(w.id) ? w.id : uid(); ids.add(id); return id; }; // id가 없거나 겹치면 그 기록을 열거나 지울 수 없다
  return { ...j.data, workouts: j.data.workouts.map((w) => ({ ...w, id: idOf(w), end: Math.max(w.start, w.end) })), settings: { ...j.data.settings, lastBackup: Math.max(j.data.settings?.lastBackup || 0, at <= Date.now() ? at : 0) } };
}
// 통째로 바꾸면 아직 저장하지 못한 것도 버린다. 저장하지 못하면 원래대로 되돌리고 false를 준다.
async function replace(fn) { const was = { ...S }; fn(); if (await flush(true)) { setDrafts([]); setLates([]); setPoint(null); return true; } Object.assign(S, was); mirror(); return false; }
// 고치던 옛 기록은 버리고, 새로 하던 운동은 거기에 쓰는 직접 추가한 종목과 함께 둔다.
export async function restore(data) {
  const a = S.active, custom = data.custom || [], mine = a && !a.editId ? S.custom.filter((e) => a.items.some((i) => i.ex === e.id) && !custom.some((x) => x.id === e.id)) : [];
  if (!(await replace(() => adopt({ ...data, custom: [...mine, ...custom] })))) return false; if (S.active?.editId) { S.active = null; saveActive(); } return true;
}
export async function wipe() { if (!(await replace(() => Object.assign(S, fresh(), { active: null })))) return false; saveActive(); return true; }

// ── 운동 진행
const emptySet = (ex) => (ex.type === 'sec' ? { sec: ex.group === '스트레칭' ? 30 : null } : ex.type === 'cardio' ? { min: null, km: null } : { kg: null, reps: null });
// 루틴에 정해 둔 세트 수와 횟수(초·분)로 맞춘다. 무게는 지난번 것을 두고, 세트가 모자라면 마지막 세트의 무게를 잇는다.
const aim = (ex, sets, g) => { if (!g) return sets; const l = typeOf(ex, sets) === ex.type ? sets : [emptySet(ex)]; return Array.from({ length: g.n }, (_, i) => ({ ...(l[i] || l.at(-1)), ...(g.v ? { [AIM[ex.type][0]]: g.v } : {}) })); }; // v가 없으면 세트 수만 맞춘다
// 지난번에 한 무게·횟수를 그대로 채워 둔다. nth = 같은 종목 가운데 몇 번째인지. 지난번에도 여러 번 했으면 차례끼리 잇고, 모자라면 마지막 것을 쓴다.
// before = 이 운동을 시작한 때. 옛 기록을 고칠 때 그 뒤에 한 것으로 채우지 않는다. goal = 루틴에 정해 둔 목표.
export function newItem(exId, source, nth = 0, before = Infinity, goal) {
  const did = (w) => w.items.filter((i) => i.ex === exId && doneSets(i).length), past = did(S.workouts.find((w) => w.start < before && did(w).length) || { items: [] }), it = past[nth] || past.at(-1);
  const ex = getEx(exId), prev = source || (it && doneSets(it));
  const n = ex.type === 'cardio' ? 1 : ex.type === 'sec' ? (ex.sides === 2 ? 2 : 3) : 4;
  const sets = prev?.length ? prev.map(({ kg, reps, sec, min, km }) => JSON.parse(JSON.stringify({ kg, reps, sec, min, km }))) : Array.from({ length: n }, () => emptySet(ex));
  return { ex: exId, sets: aim(ex, sets, goal).map((s) => ({ ...s, done: false })) };
}
// routine = 시작한 루틴의 id. 하다가 바꾼 운동을 루틴에도 넣을 수 있게 적어 둔다
export function startWorkout({ title = '', items = [], source, goals, routine } = {}) {
  S.active = { id: uid(), kind: 'lift', title, ...(routine && { routine }), start: Date.now(), idx: 0, rest: null, items: items.map((id, k) => newItem(id, source && doneSets(source.items[k]), items.slice(0, k).filter((x) => x === id).length, undefined, goals?.[id])) };
  saveActive();
}
// 하던 운동을 다른 운동으로 바꾼다. 끝낸 세트는 하던 운동의 기록으로 남기고, 남은 세트 수만큼 새 운동을 잇는다.
// 새 운동을 한 적이 있으면 그때의 무게와 횟수로, 처음이면 하려던 횟수(초·분)로 채운다.
export function swapItem(k, to) {
  const a = S.active, it = a.items[k], done = doneSets(it), left = it.sets.filter((s) => !s.done), known = S.workouts.some((w) => w.start < a.start && w.items.some((i) => i.ex === to && doneSets(i).length));
  a.items.splice(k, 1, ...(done.length ? [{ ...it, sets: done }] : []), newItem(to, null, 0, a.start, { n: Math.max(1, left.length), v: known ? 0 : num(left[0]?.[AIM[getEx(to).type][0]]) }));
  a.idx = done.length ? k + 1 : k; saveActive();
}
// 운동의 무게 단위를 바꾼다. 저장한 무게는 kg이라 단위만 바꾸면 환산되어 보인다.
// keep = 적어 둔 숫자를 그대로 둔다. lb 숫자를 kg 칸에 적어 왔을 때이고, 지난 기록과 하던 운동의 무게를 함께 고친다.
export function setUnit(id, unit, keep) {
  const was = getEx(id); if (unit === 'lb') S.units[id] = 'lb'; else delete S.units[id]; const now = getEx(id), a = S.active;
  if (keep) for (const it of [...S.workouts, ...(a ? [a] : [])].flatMap((w) => w.items)) if (it.ex === id) { for (const s of it.sets) { if (num(s.kg)) s.kg = toKg(now, toUnit(was, s.kg)); if (it.up?.k === 'kg') delete s.was; } if (it.up?.k === 'kg') delete it.up; }
  if (a) saveActive(); save();
}
// 루틴에 든 운동을 다른 운동으로 바꾼다. 정해 둔 목표는 재는 것이 같으면(횟수끼리, 초끼리) 이어받는다.
export function swapIn(r, from, to) {
  const g = r.goals?.[from]; r.items = r.items.map((i) => (i === from ? to : i)); if (!g) return;
  r.goals = { ...r.goals }; delete r.goals[from]; if (AIM[getEx(from).type][0] === AIM[getEx(to).type][0]) r.goals[to] = g;
}
export function editWorkout(w) { S.active = { ...structuredClone(w), idx: 0, rest: null, editId: w.id }; saveActive(); }
// 종목이 하나도 없던 운동은 첫 종목을 넣는 지금부터 시간을 잰다.
export function addItems(ids) { const a = S.active, at = a.items.length; if (!at && !a.editId) a.start = Date.now(); for (const id of ids) a.items.push(newItem(id, null, a.items.filter((i) => i.ex === id).length, a.start)); a.idx = at; saveActive(); }

// 끝내기를 잊었으면 마지막 세트 시각을 끝난 시각으로 본다.
export function endTime(a) {
  if (a.editId) return a.end;
  const last = lastSetAt(a), now = Date.now();
  return last && now - last > 20 * 60000 ? last + 60000 : now;
}
// 끝낸 세트만 남긴 기록. 스트레칭 동작만 했으면 스트레칭으로, 섞였으면 운동으로 적는다. 목록에서 지운 동작(기타)은 원래 종류를 따른다.
// 몸무게도 적어 두어, 나중에 몸무게가 바뀌어도 이 운동의 칼로리는 그대로 둔다. 옛 기록을 고칠 때는 지금 몸무게를 적지 않는다.
export function record(a) {
  const bodyKg = a.editId ? a.bodyKg : S.settings.bodyKg, items = a.items.map((i) => ({ ex: i.ex, sets: doneSets(i).filter((s) => !blank(s)).map((s) => { const o = {}; for (const k of ['kg', 'reps', 'sec', 'min', 'km']) if (s[k] !== null && s[k] !== undefined && s[k] !== '') o[k] = num(s[k]); return { ...o, done: true }; }) })).filter((i) => i.sets.length);
  const kind = items.length && items.every((i) => ['스트레칭', a.kind === 'stretch' && '기타'].includes(getEx(i.ex).group)) ? 'stretch' : 'lift';
  return { id: a.editId || a.id, kind, title: a.title || autoTitle(a.start, kind), start: a.start, end: Math.max(endTime(a), a.start), items, ...(bodyKg && { bodyKg }) };
}
// 기록을 저장한 뒤에야 하던 운동을 비운다. 저장하지 못했거나, 다른 탭에서 먼저 바꿨거나, 저장하는 동안 세트가 바뀌었으면 하던 그대로 두고 null을 준다.
export async function finishWorkout() {
  if (!S.active || (await pull(true)) || !S.active) return null; const was = S.workouts, sets = json(S.active.items), w = record(S.active);
  S.workouts = [w, ...was.filter((x) => x.id !== w.id)].sort(newest);
  if (!(await flush())) { S.workouts = was; return null; }
  if (S.active && json(S.active.items) !== sets) return null;
  S.active = null; saveActive(); return w;
}
// 따라 하는 동안에는 동작을 끝낼 때마다 임시로 적어 두고(going), 끝나면 기록에 넣는다. 임시로 적은 것은 기록이 저장된 뒤에 지운다. 임시로 적을 자리가 없으면 바로 기록에 넣는다.
// end = 끝난 시각에서 멈춰 둔 시간을 뺀 값. 운동 시간과 칼로리에 쉰 시간이 들어가지 않는다.
export function logStretch(id, title, start, done, end = Date.now(), going = false) {
  const m = new Map(); for (const { ex, sec } of done) m.set(ex, [...(m.get(ex) || []), { sec: Math.round(sec), done: true }]);
  const w = { id, kind: 'stretch', title: title || autoTitle(start, 'stretch'), start, end: Math.max(start, end), items: [...m].map(([ex, sets]) => ({ ex, sets })), bodyKg: S.settings.bodyKg };
  if (!setDrafts([w, ...drafts().filter((d) => d.id !== id)]) || !going) { S.workouts = [w, ...S.workouts.filter((x) => x.id !== id)]; flush(); }
  return w;
}
export function removeWorkout(id) { S.workouts = S.workouts.filter((w) => w.id !== id); setDrafts(drafts().filter((d) => d.id !== id)); flush(); }
export const lastDone = (items) => S.workouts.find((w) => w.items.filter((i) => items.includes(i.ex)).length >= Math.max(1, Math.ceil(items.length * 0.6)));
