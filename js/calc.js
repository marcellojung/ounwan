// 기록 계산. 화면과 무관한 순수 함수만 둔다.
export const DAY = 86400000;
export const num = (v) => { const n = typeof v === 'string' ? parseFloat(v.replace(',', '.')) : v; return Number.isFinite(n) ? n : 0; };

// 무게는 언제나 kg으로 저장하고, 운동마다 고른 단위(ex.unit)로 적고 보여 준다. 볼륨과 통계는 모두 kg으로 센다.
const LB = 0.45359237, plain = (v) => { const r = Math.round(v * 1000) / 1000; return Math.abs(v - r) < 1e-9 ? r : null; }; // 사람이 적은 숫자면 그 숫자, 환산해서 소수가 길어진 것이면 null
export const unitOf = (ex) => (ex.unit === 'lb' ? 'lb' : 'kg');
export const inUnit = (ex, v) => (ex.unit === 'lb' ? num(v) / LB : num(v));
export const toKg = (ex, v) => (ex.unit === 'lb' ? num(v) * LB : num(v));
export const toUnit = (ex, v) => { const n = inUnit(ex, v); return plain(n) ?? Math.round(n * 10) / 10; };
export const load = (ex, v) => `${kg(toUnit(ex, v))}${unitOf(ex)}`;

// 예상 1RM (Epley 공식)
export const e1rm = (kg, reps) => (!kg || !reps ? 0 : reps === 1 ? kg : kg * (1 + reps / 30));

// 덤벨은 한 개 무게를 적고 볼륨은 양손으로 계산한다. 덤벨 하나를 두 손으로 드는 운동은 예외.
const ONE_DB = new Set(['ohExt', 'twist']);
export const volumeFactor = (ex) => (ex && ex.equip === '덤벨' && !ONE_DB.has(ex.id) ? 2 : 1);

export const setVolume = (ex, s) => num(s.kg) * num(s.reps) * volumeFactor(ex);
export const doneSets = (item) => item.sets.filter((s) => s.done);
export const blank = (s) => s.done && !num(s.reps) && !num(s.sec) && !num(s.min); // 끝낸 뒤에 횟수나 시간을 지운 세트
// 횟수로 적는 종목이라도 초만 적은 기록(따라 한 스트레칭)은 초로 다룬다.
export const typeOf = (ex, sets) => (sets.some((s) => s.sec !== undefined) && !sets.some((s) => num(s.reps)) ? 'sec' : ex.type);

// 루틴에서 운동마다 정해 두는 목표 { n: 세트 수, v: 횟수·초·분 }. [세트의 칸, 이름, 단위, 처음 값, 가장 적게, 가장 많게, 한 번에]
export const AIM = { kg: ['reps', '횟수', '회', 10, 1, 100, 1], body: ['reps', '횟수', '회', 10, 1, 100, 1], sec: ['sec', '시간', '초', 30, 5, 600, 5], cardio: ['min', '시간', '분', 20, 5, 180, 5] };
export const aimText = (ex, g) => (!g ? '' : ex.type === 'cardio' ? `${g.v}분` : `${g.n}세트 × ${g.v}${AIM[ex.type][2]}`);

// 같은 부위의 다른 운동. near = 주동근이 겹치는 운동을 쓰는 근육이 비슷한 차례로, rest = 같은 부위의 나머지. not = 빼고 볼 운동.
// 기구가 없어서 바꾸는 것이므로 같은 기구를 쓰는 운동은 조금 뒤로 보낸다. 기구 없이 집에서 하는 운동(home)은 그대로 둔다.
export function similar(ex, all, not = []) {
  const load = (e) => ({ ...Object.fromEntries((e.sub || []).map((m, i) => [m, i ? 0.3 : 0.45])), ...Object.fromEntries((e.main || []).map((m) => [m, 1])) }), size = (o) => Math.hypot(...Object.values(o)) || 1;
  const mine = load(ex), like = (e) => { const o = load(e); return Object.entries(o).reduce((s, [m, v]) => s + v * (mine[m] || 0), 0) / size(o) / size(mine) - (e.equip === ex.equip && !e.home ? 0.1 : 0) - (e.type === ex.type ? 0 : 0.05); };
  const kind = (e) => (e.group === '스트레칭' ? 1 : e.type === 'cardio' ? 2 : 0), pool = all.filter((e) => e.id !== ex.id && !not.includes(e.id) && kind(e) === kind(ex));
  const near = pool.filter((e) => e.main?.some((m) => ex.main.includes(m))).map((e) => [like(e), e]).sort((a, b) => b[0] - a[0]).map(([, e]) => e);
  return { near, rest: kind(ex) === 1 ? [] : pool.filter((e) => e.group === ex.group && !near.includes(e)) };
}

export function bestOf(sets) {
  let kg = 0, rm = 0, reps = 0, sec = 0, km = 0;
  for (const s of sets) { kg = Math.max(kg, num(s.kg)); rm = Math.max(rm, e1rm(num(s.kg), num(s.reps))); reps = Math.max(reps, num(s.reps)); sec = Math.max(sec, num(s.sec)); km = Math.max(km, num(s.km)); }
  return { kg, rm, reps, sec, km };
}

export function totals(w, getEx, bodyKg = 70) {
  let sets = 0, reps = 0, volume = 0, exercises = 0, cardioMin = 0, held = 0;
  for (const it of w.items) {
    const ds = doneSets(it); if (!ds.length) continue;
    const ex = getEx(it.ex); exercises++;
    for (const s of ds) { sets++; reps += num(s.reps); volume += setVolume(ex, s); cardioMin += num(s.min); held += num(s.sec) / 60; }
  }
  const minutes = Math.max(0, (w.end - w.start) / 60000, cardioMin + held); // 달리기나 버티기를 마친 뒤 몰아서 적으면 앱을 켜 둔 시간이 더 짧다
  // 칼로리는 활동 강도(MET) × 체중 × 시간으로 어림한 값이다.
  const kcal = Math.round(bodyKg / 60 * ((minutes - cardioMin) * (w.kind === 'stretch' ? 2.3 : 5) + cardioMin * 8));
  return { sets, reps, volume: Math.round(volume), exercises, minutes: Math.round(minutes), kcal, intensity: minutes >= 1 ? Math.round(volume / minutes) : 0 };
}

// 한 운동의 지난 기록 (최신순)
export function historyOf(workouts, exId, before = Infinity) {
  const out = [];
  for (const w of workouts) {
    if (w.start >= before) continue;
    const sets = w.items.filter((i) => i.ex === exId).flatMap(doneSets);
    if (sets.length) out.push({ id: w.id, start: w.start, sets, ...bestOf(sets) });
  }
  return out.sort((a, b) => b.start - a.start);
}

// 다음 무게 추천. 지난번에 가장 무거운 무게로 한 세트들이 첫 세트의 횟수를 끝까지 지켰으면 올리고, 줄었으면 유지한다.
// 올릴 폭이 무게의 1/8을 넘으면(가벼운 덤벨 등) 15회까지는 무게 대신 횟수를 늘린다. 1/3을 넘으면 15회를 채워도 몇 번 못 드는 무게라 권하지 않는다. 3주 넘게 쉬었으면 올리지 않는다.
// lb 기구는 5lb나 10lb씩 는다. 환산한 무게(88.2lb 등)는 기구에 있을 만한 숫자로 맞춘다.
export const stepOf = (ex) => (ex.unit === 'lb' ? (ex.equip !== '덤벨' && (ex.group === '하체' || ex.id === 'deadlift') ? 10 : 5) : ex.equip === '덤벨' ? 2 : ex.group === '하체' || ex.id === 'deadlift' ? 5 : 2.5);
export function nextLoad(ex, last, now = Date.now()) {
  if (ex.type !== 'kg' || !last) return null;
  const from = Math.max(...last.sets.map((s) => num(s.kg))), top = last.sets.filter((s) => num(s.kg) === from), reps = num(top[0]?.reps), step = stepOf(ex), w = inUnit(ex, from);
  if (!from || top.length < 2 || reps < 3) return null; // 한 번만 든 최고 무게로는 판단하지 않는다
  if (now - last.start > 21 * DAY) return { kind: 'back', from, reps };
  if (top.some((s) => num(s.reps) < reps)) return { kind: 'keep', from, reps };
  if (step > w / 8 && reps < 15) return { kind: 'reps', from, reps, to: Math.min(15, reps + 2) };
  return step > w / 3 ? null : { kind: 'up', from, reps, to: toKg(ex, plain(w) === null ? Math.round((w + step) / step) * step : Math.round((w + step) * 100) / 100) };
}

// 백업을 권할 때: 마지막 백업 뒤로 운동을 다섯 번 넘게 했고 2주가 지났을 때. '나중에'를 누르면 2주 동안 다시 묻지 않는다.
export function backupDue(workouts, { lastBackup = 0, backupLater = 0 }, now = Date.now()) {
  const fresh = workouts.filter((w) => w.end > lastBackup), first = Math.min(...fresh.map((w) => w.start));
  return fresh.length >= 5 && now - (lastBackup || first) >= 14 * DAY && now - backupLater >= 14 * DAY ? fresh.length : 0;
}

// 두 탭에서 따로 고친 기록 합치기. base = 마지막으로 읽거나 쓴 것, mine = 이 탭, theirs = 지금 저장된 것.
// 한쪽만 바꾼 것은 그쪽을 따르고, 둘 다 바꿨으면 id나 이름이 같은 것끼리 나눠 다시 본다. 그래도 겹치면 이 탭의 것이 남는다.
export const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const ids = (l) => Array.isArray(l) && l.every((x) => x?.id);
export function merge(base, mine, theirs) {
  if (same(mine, theirs) || same(theirs, base)) return mine; if (same(mine, base) || mine === undefined) return theirs;
  const obj = (o) => !!o && typeof o === 'object' && !Array.isArray(o), by = (l) => (ids(l) ? Object.fromEntries(l.map((x) => [x.id, x])) : {});
  if (ids(mine) && ids(theirs)) return Object.values(merge(by(base), by(mine), by(theirs)));
  if (!obj(mine) || !obj(theirs)) return mine;
  return Object.fromEntries(Object.keys({ ...mine, ...theirs }).map((k) => [k, merge(base?.[k], mine[k], theirs[k])]).filter(([, v]) => v !== undefined));
}
// 바뀐 곳만 추린 [고치기 전, 고친 뒤]. merge에 넣으면 그만큼만 얹는다.
export function changes(base, mine) {
  const was = {}, now = {}, trim = (a, b) => { const m = new Map(b.map((x) => [x.id, JSON.stringify(x)])); return a.filter((x) => m.get(x.id) !== JSON.stringify(x)); };
  for (const k of Object.keys({ ...base, ...mine })) if (!same(base[k], mine[k])) [was[k], now[k]] = ids(base[k]) && ids(mine[k]) ? [trim(base[k], mine[k]), trim(mine[k], base[k])] : [base[k], mine[k]];
  return [was, now];
}

// 이 운동에서 새로 세운 기록. 이전 기록이 없으면 신기록으로 치지 않는다.
export function newRecord(workouts, w, item, ex) {
  const past = historyOf(workouts, item.ex, w.start); if (!past.length) return null;
  const now = bestOf(doneSets(item)), mx = (k) => Math.max(...past.map((p) => p[k])), slack = ex.unit === 'lb' ? 0.03 : 0; // 환산해 보여 준 88.2lb를 그대로 다시 적은 것은 신기록이 아니다
  if (ex.type === 'sec') return now.sec > mx('sec') ? '최장 시간' : null;
  if (ex.type === 'cardio') return now.km > mx('km') ? '최장 거리' : null;
  if (now.kg > mx('kg') + slack) return '최고 무게';
  if (now.rm > mx('rm') + 0.01 + slack * 1.5) return '최고 1RM';
  if (ex.type === 'body' && !now.kg && now.reps > mx('reps')) return '최다 횟수';
  return null;
}

// 근육별 자극 정도(0~1). 주동근은 세트당 1, 보조근은 0.4로 센다.
export function heatOf(items, getEx, full) {
  const m = {};
  for (const it of items) {
    const ex = getEx(it.ex), n = doneSets(it).length; if (!ex || !n) continue;
    for (const k of ex.main || []) m[k] = (m[k] || 0) + n;
    for (const k of ex.sub || []) m[k] = (m[k] || 0) + n * 0.4;
  }
  const top = full || Math.max(1, ...Object.values(m));
  for (const k in m) m[k] = Math.min(1, 0.18 + 0.82 * (m[k] / top));
  return m;
}

export const startOfDay = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
export const startOfWeek = (t) => { const d = new Date(startOfDay(t)); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };
export const addDays = (t, n) => { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime(); };

const WD = ['일', '월', '화', '수', '목', '금', '토'];
export const fmtDate = (t) => { const d = new Date(t); return `${d.getMonth() + 1}월 ${d.getDate()}일`; };
export const fmtDay = (t) => `${fmtDate(t)} ${WD[new Date(t).getDay()]}요일`;
export const fmtFull = (t) => { const d = new Date(t), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())}`; };
export const autoTitle = (t, kind) => { const h = new Date(t).getHours(); return `${fmtDate(t)}, ${h < 5 ? '새벽' : h < 12 ? '오전' : h < 18 ? '오후' : '저녁'} ${kind === 'stretch' ? '스트레칭' : '운동'}`; };
export const ago = (t, now = Date.now()) => { const d = Math.round((startOfDay(now) - startOfDay(t)) / DAY); return d <= 0 ? '오늘' : d === 1 ? '어제' : d < 14 ? `${d}일 전` : d < 60 ? `${Math.floor(d / 7)}주 전` : `${Math.floor(d / 30)}달 전`; };
export const clock = (s) => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), p = (n) => String(n).padStart(2, '0'); return h ? `${h}:${p(m)}:${p(s % 60)}` : `${p(m)}:${p(s % 60)}`; };
export const kg = (n) => { const r = Math.round(n * 10) / 10; return Number.isInteger(r) ? r.toLocaleString('ko-KR') : r.toFixed(1); };

export function setLabel(ex, s) {
  if (ex.type === 'sec' || (num(s.sec) && !num(s.reps))) return `${num(s.sec)}초`; // 횟수로 적던 스트레칭도 따라 하면 초로 남는다
  if (ex.type === 'cardio') return `${num(s.min)}분${num(s.km) ? ` ${num(s.km)}km` : ''}`;
  return num(s.kg) ? `${kg(toUnit(ex, s.kg))}×${num(s.reps)}` : `${num(s.reps)}회`;
}

// 다음에 할 세트가 있는 종목. 지금 보고 있는 종목부터 찾는다.
export const pending = (a) => [...a.items.slice(a.idx), ...a.items.slice(0, a.idx)].find((i) => i.sets.some((s) => !s.done));
export const lastSetAt = (a) => Math.max(0, ...a.items.flatMap((i) => i.sets.map((s) => s.at || 0)));
// 다시 부를 시각. base = 마지막 조작이나 휴식이 끝난 때, n = 이미 부른 횟수(세 번까지), min = 기다릴 분(0이면 끔)
export function callAt(a, getEx, base, n, min) {
  if (!min || n >= 3 || !a || a.editId || a.rest || !a.items.some((i) => i.sets.some((s) => s.done))) return null;
  const next = pending(a); if (next && getEx(next.ex).type === 'cardio') return null; // 유산소는 하는 동안 폰을 안 만진다
  return base + (n + 1) * min * 60000;
}

// 고른 부위를 번갈아 가며 시간에 맞게 스트레칭을 고른다. 덜 해 본 동작이 먼저다.
export function quickPlan(list, areas, min, sec, ready, workouts = []) {
  const n = {}; for (const w of workouts) if (w.kind === 'stretch') for (const i of w.items) n[i.ex] = (n[i.ex] || 0) + 1;
  const piles = areas.map((a) => list.filter((e) => e.area === a).sort((x, y) => (n[x.id] || 0) - (n[y.id] || 0))), out = [];
  let left = min * 60;
  for (let k = 0; piles.some((p) => p[k]); k++) for (const p of piles) { const e = p[k]; if (!e) continue; const t = (e.sides === 2 ? 2 : 1) * (sec + ready); if (t <= left) { out.push(e); left -= t; } }
  return { sec, items: list.filter((e) => out.includes(e)).sort((a, b) => ORDER(a) - ORDER(b)).map((e) => e.id) };
}
const LAST = ['등·코어', '엉덩이·고관절', '안쪽 허벅지', '뒤허벅지'], ORDER = (e) => (e.area === '워밍업' ? 0 : LAST.includes(e.area) ? 2 : 1); // 서서 하는 것부터 바닥으로
