// 매일 체크, 회복, 주간 계획, 칼로리 계산. 화면과 무관한 순수 함수만 둔다. 모두 어림값이다.
import { DAY, num, doneSets, totals, startOfDay, startOfWeek, addDays } from './calc.js';
import { LIFT_ROUTINES } from './data/exercises.js';

export const dayKey = (t) => { const d = new Date(t), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };

// ── 칼로리: 기초대사량은 Mifflin-St Jeor 식, 여기에 활동량을 곱하고 목표에 맞춰 더하거나 뺀다.
export const GOALS = [['gain', '근육 늘리기'], ['keep', '유지하기'], ['lose', '체지방 줄이기']];
export const ACTIVITY = [[1.2, '거의 앉아 있음'], [1.375, '가볍게 움직임'], [1.55, '꽤 움직임'], [1.725, '많이 움직임']];
export function nutrition(p, kg) {
  if (!p || !p.age || !p.height || !p.sex || !kg) return null;
  const bmr = 10 * kg + 6.25 * p.height - 5 * p.age + (p.sex === 'm' ? 5 : -161), burn = bmr * (p.activity || 1.375), young = p.age < 18, goal = young && p.goal === 'lose' ? 'keep' : p.goal;
  const kcal = Math.round(Math.max(bmr, burn * { gain: 1.1, keep: 1, lose: 0.85 }[goal]) / 10) * 10; // 기초대사량 아래로는 내리지 않는다
  const ref = Math.min(kg, 25 * (p.height / 100) ** 2), protein = Math.round(ref * { gain: 1.8, keep: 1.6, lose: 2 }[goal]), fat = Math.round((kcal * 0.25) / 9);
  return { bmr: Math.round(bmr), burn: Math.round(burn / 10) * 10, kcal, protein, fat, carb: Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4)), young };
}

// ── 회복: 큰 근육은 사흘, 작은 근육은 이틀을 기준으로 한 세트 수만큼 오래 걸린다고 본다.
const BIG = new Set(['quads', 'hamstrings', 'glutes', 'back', 'chest', 'lowerBack']);
export const restHours = (m) => (BIG.has(m) ? 72 : 48);
export const setsBy = (items, getEx) => { const o = {}; for (const it of items) { const ex = getEx(it.ex), n = doneSets(it).length; if (!n || ex.group === '스트레칭') continue; for (const m of ex.main || []) o[m] = (o[m] || 0) + n; for (const m of ex.sub || []) o[m] = (o[m] || 0) + n * 0.4; } return o; };
export function recovery(workouts, getEx, now = Date.now()) {
  const out = {};
  for (const w of workouts) {
    if (w.kind === 'stretch' || now - w.end > 4 * DAY || w.start > now) continue;
    for (const [m, n] of Object.entries(setsBy(w.items, getEx))) { const T = restHours(m), left = Math.min(1, n / 8) * T - (now - w.end) / 3600000; if (left > 0 && left > (out[m]?.left || 0)) out[m] = { left, ready: Math.max(0, 1 - left / T) }; }
  }
  return out; // 여기에 없는 근육은 다 회복된 것
}

// ── 주간 계획
export const DAYS_OF = { fullA: { name: '전신 A', items: ['squat', 'benchBar', 'barRow', 'dbPress', 'plank'] }, fullB: { name: '전신 B', items: ['rdl', 'latPulldown', 'inclineDb', 'lunge', 'legRaise'] }, push: { routine: 'r-push' }, pull: { routine: 'r-pull' }, legs: { routine: 'r-legs' }, shoulder: { routine: 'r-shoulder' }, push2: { name: '가슴 · 어깨', items: ['inclineBar', 'dbPress', 'benchDb', 'latRaise', 'ropePushdown'] }, pull2: { name: '등 · 뒤어깨', items: ['pullup', 'dbRow', 'cableRow', 'facePull', 'hammer'] }, legs2: { name: '하체 · 코어', items: ['deadlift', 'bulgarian', 'legCurl', 'hipThrust', 'crunch'] } };
export const SPLIT = [[], ['fullA'], ['fullA', 'fullB'], ['push', 'pull', 'legs'], ['push', 'pull', 'legs', 'shoulder'], ['push', 'pull', 'legs', 'push2', 'pull2'], ['push', 'pull', 'legs', 'push2', 'pull2', 'legs2'], ['push', 'pull', 'legs', 'push2', 'pull2', 'legs2', 'shoulder']];
export const PICK_DAYS = [[], [2], [1, 4], [0, 2, 4], [0, 1, 3, 4], [0, 1, 2, 4, 5], [0, 1, 2, 3, 4, 5], [0, 1, 2, 3, 4, 5, 6]]; // 0 = 월요일
const weekday = (t) => (new Date(t).getDay() + 6) % 7;
const matches = (w, items) => w.kind !== 'stretch' && w.items.filter((i) => items.includes(i.ex)).length >= Math.max(1, Math.ceil(items.length * 0.5));
export function weekPlan(plan, routines, workouts, getEx, now = Date.now()) {
  if (!plan?.days?.length) return null;
  const w0 = startOfWeek(now), days = [...plan.days].sort((a, b) => a - b), week = workouts.filter((w) => w.start >= w0 && w.kind !== 'stretch'), used = new Set();
  const list = SPLIT[days.length].map((k, i) => {
    const d = DAYS_OF[k], own = routines.find((x) => x.id === plan.own?.[days[i]] && x.items.length), r = own || (d.routine ? [...routines, ...LIFT_ROUTINES].find((x) => x.id === d.routine && x.items.length) : null), items = r?.items || d.items; if (!items?.length) return null; // 기본 루틴을 지웠거나 비웠으면 처음 구성을 쓴다
    const did = [...week].reverse().find((w) => !used.has(w.id) && matches(w, items)); if (did) used.add(did.id);
    return { key: k, name: r?.name || d.name, items, goals: r?.goals, own: own?.id, routine: r && routines.includes(r) ? r.id : undefined, day: days[i], did: did?.start || 0 };
  }).filter(Boolean);
  const today = weekday(now), left = list.filter((s) => !s.did), rec = recovery(workouts, getEx, now), did = week.some((w) => startOfDay(w.start) === startOfDay(now));
  const fresh = (s) => { const n = setsBy(s.items.map((ex) => ({ ex, sets: [{ done: true }] })), getEx), all = Object.values(n).reduce((a, b) => a + b, 0) || 1; return Object.entries(n).reduce((a, [m, v]) => a + v * (rec[m]?.ready ?? 1), 0) / all; };
  // 오늘 요일에 직접 고른 루틴이 있으면 그것을 권한다. 아니면 밀린 날을 먼저 하되, 아직 지친 부위면 더 회복된 날로 바꿔 권한다
  const mine = left.find((s) => s.own && s.day === today); let next = mine || left[0] || null, swapped = false; if (next && !mine && fresh(next) < 0.6) { const b = left.reduce((x, y) => (fresh(y) > fresh(x) + 0.15 ? y : x)); swapped = b !== next; next = b; }
  return { list, next, swapped, ready: next ? fresh(next) : 1, isDay: days.includes(today), did, today };
}

// 그때 몸무게: 그날이나 그 전에 마지막으로 잰 것, 없으면 그 뒤에 처음 잰 것, 한 번도 재지 않았으면 kg
export function weightAt(days, t, kg) {
  const at = dayKey(t), l = Object.keys(days).filter((d) => days[d]?.kg).sort(), d = l.filter((x) => x <= at).at(-1) || l[0]; return d ? days[d].kg : kg;
}

// ── 통계. count = 운동한 횟수, days = 운동한 날(하루에 두 번 해도 하루)
export function weeks(workouts, getEx, n = 12, now = Date.now()) {
  const w0 = startOfWeek(now), out = Array.from({ length: n }, (_, i) => ({ t: addDays(w0, (i - n + 1) * 7), count: 0, days: 0, volume: 0, minutes: 0 })), seen = new Set();
  for (const w of workouts) { const t = startOfWeek(w.start), d = startOfDay(w.start), b = out.find((x) => x.t === t); if (!b || w.kind === 'stretch') continue; const s = totals(w, getEx); b.count++; if (!seen.has(d)) b.days++; seen.add(d); b.volume += s.volume; b.minutes += s.minutes; }
  return out;
}
// 목표를 지킨 주가 몇 주 이어졌는지. 이번 주는 채웠을 때만 센다.
export function streak(workouts, goal, now = Date.now()) {
  const by = new Map(); for (const w of workouts) if (w.kind !== 'stretch') { const t = startOfWeek(w.start), s = by.get(t) || new Set(); s.add(startOfDay(w.start)); by.set(t, s); }
  const ok = (t) => (by.get(t)?.size || 0) >= goal; let t = startOfWeek(now), n = 0; if (ok(t)) n++; for (t = addDays(t, -7); ok(t); t = addDays(t, -7)) n++; return n;
}
