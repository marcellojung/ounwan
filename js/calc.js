// 기록 계산. 화면과 무관한 순수 함수만 둔다.
export const DAY = 86400000;
export const num = (v) => { const n = typeof v === 'string' ? parseFloat(v.replace(',', '.')) : v; return Number.isFinite(n) ? n : 0; };

// 예상 1RM (Epley 공식)
export const e1rm = (kg, reps) => (!kg || !reps ? 0 : reps === 1 ? kg : kg * (1 + reps / 30));

// 덤벨은 한 개 무게를 적고 볼륨은 양손으로 계산한다. 덤벨 하나를 두 손으로 드는 운동은 예외.
const ONE_DB = new Set(['ohExt', 'twist']);
export const volumeFactor = (ex) => (ex && ex.equip === '덤벨' && !ONE_DB.has(ex.id) ? 2 : 1);

export const setVolume = (ex, s) => num(s.kg) * num(s.reps) * volumeFactor(ex);
export const doneSets = (item) => item.sets.filter((s) => s.done);

export function bestOf(sets) {
  let kg = 0, rm = 0, reps = 0, sec = 0, km = 0;
  for (const s of sets) { kg = Math.max(kg, num(s.kg)); rm = Math.max(rm, e1rm(num(s.kg), num(s.reps))); reps = Math.max(reps, num(s.reps)); sec = Math.max(sec, num(s.sec)); km = Math.max(km, num(s.km)); }
  return { kg, rm, reps, sec, km };
}

export function totals(w, getEx, bodyKg = 70) {
  let sets = 0, reps = 0, volume = 0, exercises = 0, cardioMin = 0;
  for (const it of w.items) {
    const ds = doneSets(it); if (!ds.length) continue;
    const ex = getEx(it.ex); exercises++;
    for (const s of ds) { sets++; reps += num(s.reps); volume += setVolume(ex, s); cardioMin += num(s.min); }
  }
  const minutes = Math.max(0, (w.end - w.start) / 60000);
  // 칼로리는 활동 강도(MET) × 체중 × 시간으로 어림한 값이다.
  const rest = Math.max(0, minutes - cardioMin);
  const kcal = Math.round(bodyKg / 60 * (rest * (w.kind === 'stretch' ? 2.3 : 5) + Math.min(cardioMin, minutes || cardioMin) * 8));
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

// 이 운동에서 새로 세운 기록. 이전 기록이 없으면 신기록으로 치지 않는다.
export function newRecord(workouts, w, item, ex) {
  const past = historyOf(workouts, item.ex, w.start); if (!past.length) return null;
  const now = bestOf(doneSets(item)), mx = (k) => Math.max(...past.map((p) => p[k]));
  if (ex.type === 'sec') return now.sec > mx('sec') ? '최장 시간' : null;
  if (ex.type === 'cardio') return now.km > mx('km') ? '최장 거리' : null;
  if (now.kg > mx('kg')) return '최고 무게';
  if (now.rm > mx('rm') + 0.01) return '최고 1RM';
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
  if (ex.type === 'sec') return `${num(s.sec)}초`;
  if (ex.type === 'cardio') return `${num(s.min)}분${num(s.km) ? ` ${num(s.km)}km` : ''}`;
  return num(s.kg) ? `${kg(num(s.kg))}×${num(s.reps)}` : `${num(s.reps)}회`;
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
  for (let k = 0; piles.some((p) => p[k]); k++) for (const p of piles) { const e = p[k]; if (!e) continue; const t = (e.sides === 2 ? 2 : 1) * (sec + ready); if (t <= left + ready) { out.push(e); left -= t; } }
  return { sec, items: list.filter((e) => out.includes(e)).sort((a, b) => ORDER(a) - ORDER(b)).map((e) => e.id) };
}
const LAST = ['등·코어', '엉덩이·고관절', '안쪽 허벅지', '뒤허벅지'], ORDER = (e) => (e.area === '워밍업' ? 0 : LAST.includes(e.area) ? 2 : 1); // 서서 하는 것부터 바닥으로
