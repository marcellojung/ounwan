// 통계: 주간 목표, 횟수와 볼륨, 근육별 세트, 근력 변화, 몸무게·잠·걸음·물
import { h, fill, css } from '../dom.js';
import { S, getEx, save } from '../store.js';
import { startOfWeek, startOfDay, addDays, fmtDate, historyOf, kg, DAY } from '../calc.js';
import { weeks, streak, series, setsBy, CUP } from '../health.js';
import { MUSCLE_KO } from '../data/exercises.js';
import { chips, seg } from './common.js';
import { lineChart, barChart, rows } from './plot.js';

let kind = 'count', lift = null;
export const goalDays = () => S.plan?.days?.length || S.settings.goal;
export function stats() {
  const now = Date.now(), w0 = startOfWeek(now), goal = goalDays(), n = new Set(S.workouts.filter((w) => w.kind !== 'stretch' && w.start >= w0).map((w) => startOfDay(w.start))).size, st = streak(S.workouts, goal, now), W = weeks(S.workouts, getEx, 12, now);
  const wk = h('div', { class: 'col' }), drawWk = () => { const K = { count: ['주마다 운동한 횟수', '번', (v) => v], volume: ['주마다 든 무게', '톤', (v) => kg(v)], minutes: ['주마다 운동한 시간', '분', (v) => Math.round(v)] }[kind]; fill(wk, seg([['count', '횟수'], ['volume', '볼륨'], ['minutes', '시간']], kind, (v) => { kind = v; drawWk(); }), barChart({ title: K[0], unit: K[1], f: K[2], goal: kind === 'count' ? goal : 0, name: (p) => `${fmtDate(p.t)} 주`, pts: W.map((w) => ({ t: w.t, v: kind === 'volume' ? w.volume / 1000 : w[kind] })) }) || h('p', { class: 'dim' }, '운동을 기록하면 여기에 그래프가 생깁니다.')); }; drawWk();
  const recent = S.workouts.filter((w) => w.start > now - 28 * DAY && w.kind !== 'stretch'), sets = Object.entries(setsBy(recent.flatMap((w) => w.items), getEx)).map(([m, v]) => ({ name: MUSCLE_KO[m], v: v / 4 })).sort((a, b) => b.v - a.v), low = Object.keys(MUSCLE_KO).filter((m) => !['neck', 'forearms', 'adductors', 'lowerBack', 'traps', 'obliques'].includes(m) && !sets.some((s) => s.name === MUSCLE_KO[m] && s.v >= 4)).map((m) => MUSCLE_KO[m]);
  // 근력: 무게를 두 번 이상 기록한 운동 가운데 자주 한 순서
  const cnt = {}; for (const w of S.workouts) for (const i of w.items) if (getEx(i.ex).type === 'kg') cnt[i.ex] = (cnt[i.ex] || 0) + 1;
  const lifts = Object.keys(cnt).filter((id) => cnt[id] > 1).sort((a, b) => cnt[b] - cnt[a]).slice(0, 8); if (!lifts.includes(lift)) lift = lifts[0];
  const pw = h('div', { class: 'col' }), drawPw = () => { const pts = historyOf(S.workouts, lift).filter((p) => p.rm > 0).slice(0, 40).reverse().map((p) => ({ t: p.start, v: p.rm })), names = lifts.map((i) => getEx(i).name), up = pts.length > 1 ? pts.at(-1).v - pts[0].v : 0, x = pw.querySelector('.chips')?.scrollLeft || 0; fill(pw, chips(names, getEx(lift).name, (v) => { lift = lifts[names.indexOf(v)]; drawPw(); }), lineChart({ title: '예상 1RM', unit: 'kg', f: Math.round, pts }) || h('p', { class: 'dim' }, '두 번 이상 하면 그래프가 생깁니다.'), pts.length > 1 && h('p', { class: 'dim small' }, Math.abs(up) < 0.5 ? '처음과 비슷합니다.' : `처음보다 ${kg(Math.abs(up))}kg ${up > 0 ? '늘었습니다.' : '줄었습니다.'}`)); pw.querySelector('.chips').scrollLeft = x; };
  if (lifts.length) drawPw();
  const daily = (key, title, unit, f, o = {}) => { const pts = series(S.days, key, 14, now).map((p) => ({ ...p, v: o.div ? p.v / o.div : p.v })), got = pts.filter((p) => p.v), avg = got.reduce((s, p) => s + p.v, 0) / (got.length || 1); return got.length ? [barChart({ title, unit, f, pts, cls: 'calm' }), h('p', { class: 'dim small chartcap' }, `2주 동안 적은 날 평균 ${f(avg)}${unit}`)] : null; };
  const body = Object.entries(S.days).filter(([, d]) => d.kg).map(([k, d]) => ({ t: new Date(k + 'T00:00').getTime(), v: d.kg })).sort((a, b) => a.t - b.t).slice(-60);
  const goalSeg = h('div', {}), drawGoal = () => goalSeg.replaceChildren(seg([2, 3, 4, 5, 6].map((v) => [v, `${v}일`]), S.settings.goal, (v) => { S.settings.goal = v; save(); drawGoal(); }));
  const ring = css(h('div', { class: 'ring goalring', role: 'img', 'aria-label': `이번 주 목표 ${goal}일 가운데 ${n}일` }, h('b', { class: 'num' }, n), h('span', { class: 'dim' }, `/ ${goal}일`)), { '--p': Math.min(1, n / goal) }); if (!S.plan) drawGoal();
  const life = [body.length > 1 ? lineChart({ title: '몸무게', unit: 'kg', f: kg, pts: body, cls: 'calm' }) : null, daily('sleep', '잠', '시간', kg), daily('steps', '걸음', '걸음', (v) => Math.round(v).toLocaleString('ko-KR')), daily('water', '물', '잔', (v) => Math.round(v), { div: CUP })];
  return h('div', { class: 'statpage' },
    h('section', { class: 'goalrow' }, ring, h('div', { class: 'grow' }, h('h2', {}, n >= goal ? '이번 주 목표 달성' : `이번 주 ${goal - n}일 남음`), h('p', { class: 'dim' }, st ? `목표를 ${st}주 이어서 지켰습니다.` : '이번 주 목표를 채우면 이어진 주가 시작됩니다.'))), !S.plan && h('div', { class: 'field' }, '일주일 목표', goalSeg),
    h('section', {}, wk),
    h('section', {}, h('h2', {}, '근육별 주간 세트'), sets.length ? [h('p', { class: 'dim small' }, `최근 4주 평균입니다. 보조로 쓴 근육은 0.4세트로 셉니다.${low.length ? ` 적은 부위: ${low.slice(0, 4).join(', ')}` : ''}`), rows(sets.slice(0, 12), '세트', (v) => (v >= 10 ? Math.round(v) : Math.round(v * 10) / 10))] : h('p', { class: 'dim' }, '최근 4주 기록이 없습니다.')),
    lifts.length ? h('section', {}, h('h2', {}, '근력 변화'), pw) : null,
    h('section', {}, h('h2', {}, '몸과 생활'), life.some(Boolean) ? life : h('p', { class: 'dim' }, '홈의 "오늘 체크"에서 몸무게, 잠, 걸음, 물을 적으면 여기에 모입니다.')));
}
