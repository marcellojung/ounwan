import { h, icon, iconBtn, confirmSheet, sheet } from '../dom.js';
import { S, getEx, startWorkout, lastDone, save, saveActive } from '../store.js';
import { go, refresh } from '../app.js';
import { startOfWeek, startOfDay, addDays, heatOf, totals, fmtDay, ago, DAY, kg, backupDue, aimText } from '../calc.js';
import { pic, maps } from './common.js';
import { MUSCLE_KO } from '../data/exercises.js';
import { todayPlan, checklist } from './today.js';
import { recovery, streak } from '../health.js';
import { goalDays } from './stats.js';
import { stopped } from './stretch.js';
import { exportBackup } from './settings.js';
import { isNative } from '../native.js';

export function begin(opts) {
  const run = () => { if (!opts.items?.length) return go('pick/workout'); startWorkout(opts); go('workout'); }; // 정해진 종목이 없으면 고른 뒤에 시작한다
  if (!S.active) return run();
  confirmSheet('이미 운동 중이에요', `진행 중인 운동에 ${S.active.items.length}개 종목이 있습니다. 버리고 새로 시작할까요?`, '버리고 새로 시작', () => { S.active = null; saveActive(); run(); }, { danger: true, no: '이어서 하기', onno: () => go('workout') });
}

export function home() {
  const now = Date.now(), w0 = startOfWeek(now), week = S.workouts.filter((w) => w.start >= w0), recent = S.workouts.filter((w) => w.start > now - 7 * DAY && w.kind !== 'stretch');
  const heat = heatOf(recent.flatMap((w) => w.items), getEx, 12), tired = recovery(S.workouts, getEx), worn = Object.keys(tired).filter((m) => tired[m].ready < 0.7).sort((a, b) => tired[a].ready - tired[b].ready).map((m) => MUSCLE_KO[m]), st = streak(S.workouts, goalDays()), vol = week.reduce((s, w) => s + totals(w, getEx).volume, 0);
  const lifted = new Set(week.filter((w) => w.kind !== 'stretch').map((w) => startOfDay(w.start))), stretched = new Set(week.filter((w) => w.kind === 'stretch').map((w) => startOfDay(w.start)));
  const groups = { chest: 1, back: 1, shoulders: 1, quads: 1, glutes: 1, biceps: 1, triceps: 1, abs: 1 };
  const missing = Object.keys(groups).filter((m) => !(heat[m] > 0.3)).map((m) => MUSCLE_KO[m]);
  const due = backupDue(S.workouts, S.settings, now), planned = !!S.plan?.days?.length, held = !S.active && stopped(); // held = 하다 만 스트레칭
  return h('main', { class: 'screen home' },
    h('header', { class: 'home-top' }, h('div', {}, h('p', { class: 'dim' }, fmtDay(now)), h('h1', {}, lifted.has(startOfDay(now)) ? '오운완!' : '오늘 운동')), iconBtn('gear', '설정', () => go('settings'))),
    h('section', { class: 'week', 'aria-label': '이번 주' },
      h('div', { class: 'days' }, ['월', '화', '수', '목', '금', '토', '일'].map((d, i) => { const t = addDays(w0, i), today = t === startOfDay(now); return h('div', { class: `day ${lifted.has(t) ? 'did' : ''} ${stretched.has(t) ? 'str' : ''} ${today ? 'today' : ''}`, role: 'img', 'aria-label': [fmtDay(t), today && '오늘', lifted.has(t) && '운동 완료', stretched.has(t) && '스트레칭 완료'].filter(Boolean).join(', ') }, h('span', {}, d), h('i', {}, lifted.has(t) || stretched.has(t) ? icon('check', 16) : new Date(t).getDate())); })),
      h('p', { class: 'dim' }, week.length ? ['이번 주 ', h('b', { class: 'num' }, week.length), '번 · 볼륨 ', h('b', { class: 'num' }, kg(vol)), 'kg', st > 1 && ` · ${st}주 연속 목표 달성`] : '이번 주 기록이 아직 없습니다.')),
    // 가장 먼저 할 일: 하던 운동 잇기, 오늘 차례, 아니면 골라서 시작
    S.active && h('button', { class: 'btn primary big', onclick: () => go('workout') }, icon('play'), '운동 이어서 하기'),
    !S.active && !planned && h('button', { class: 'btn primary big', onclick: () => begin({}) }, icon('play'), '운동 골라서 시작'),
    held && h('button', { class: 'btn', onclick: () => go('play/' + held.id) }, icon('play', 20), '스트레칭 이어 하기'),
    todayPlan(begin),
    !S.active && planned && h('button', { class: 'btn', onclick: () => begin({}) }, icon('plus', 20), '다른 운동 골라서 시작'),
    // 아이폰 앱은 기록을 파일로도 남겨 아이폰 백업에 들어가므로 묻지 않는다
    !isNative && !S.active && due > 0 && h('section', { class: 'note' }, h('b', {}, '기록을 백업해 두세요'), h('p', { class: 'dim' }, `${S.settings.lastBackup ? '마지막 백업 뒤로' : '지금까지'} 운동 ${due}번이 이 폰에만 있습니다. 앱을 지우거나 폰을 잃어버리면 사라집니다.`), h('div', { class: 'row2' }, h('button', { class: 'btn', onclick: () => { S.settings.backupLater = now; save(); refresh(); } }, '나중에'), h('button', { class: 'btn primary', onclick: exportBackup }, '백업하기'))),
    h('div', { class: 'sec-head' }, h('h2', {}, '내 루틴'), h('button', { class: 'btn soft', onclick: () => go('routine/new') }, icon('plus', 20), '루틴 만들기')),
    h('div', { class: 'cards' }, S.routines.map((r) => { const last = lastDone(r.items); return h('article', { class: 'card routine' },
      h('button', { class: 'card-main', onclick: () => routineSheet(r) }, h('div', { class: 'row' }, h('h3', {}, r.name), h('span', { class: 'dim small' }, last ? ago(last.start) : '아직 안 함')),
        h('div', { class: 'pics' }, r.items.slice(0, 5).map((i) => pic(getEx(i), 's')), r.items.length > 5 && h('span', { class: 'dim num' }, `+${r.items.length - 5}`))),
      h('button', { class: 'btn soft', 'aria-label': `${r.name} 시작`, onclick: () => begin({ items: r.items, goals: r.goals, routine: r.id }) }, '시작')); })),
    checklist(begin),
    h('section', { class: 'mapcard' }, maps(heat), h('div', { class: 'mapcap' }, h('b', {}, '최근 7일 자극 부위'), h('p', { class: 'dim' }, recent.length ? (missing.length ? `쉬고 있는 부위: ${missing.slice(0, 4).join(', ')}` : '큰 근육을 고르게 썼습니다.') : '운동을 기록하면 쓴 근육이 붉게 표시됩니다.')), h('button', { class: 'btn', onclick: () => go('recover') }, worn.length ? `회복 중: ${worn.slice(0, 3).join(', ')}` : '근육 회복 보기', icon('right', 18))),
    S.workouts[0] && [h('div', { class: 'sec-head' }, h('h2', {}, '최근 기록'), h('button', { class: 'text-btn', onclick: () => go('history') }, '모두 보기')), h('div', { class: 'cards' }, S.workouts.slice(0, 3).map(workoutCard))]);
}
export function workoutCard(w) {
  const t = totals(w, getEx, S.settings.bodyKg);
  return h('button', { class: `card wcard ${w.kind === 'stretch' ? 'st' : ''}`, onclick: () => go('log/' + w.id) }, h('div', { class: 'row' }, h('h3', {}, w.title), h('span', { class: 'dim small' }, ago(w.start))),
    h('p', { class: 'dim small' }, w.items.map((i) => getEx(i.ex).name).join(', ')),
    h('p', { class: 'num small' }, w.kind === 'stretch' ? `${t.exercises}동작 · ${Math.max(1, t.minutes)}분` : `${t.exercises}종목 · ${t.sets}세트 · ${kg(t.volume)}kg · ${t.minutes}분`));
}
function routineSheet(r) {
  sheet(r.name, (close) => [h('ul', { class: 'plain' }, r.items.map((i) => { const ex = getEx(i); return h('li', { class: 'xrow' }, pic(ex, 's'), h('b', { class: 'grow' }, ex.name), h('span', { class: 'dim small num' }, aimText(ex, r.goals?.[i]) || ex.equip)); })),
    h('div', { class: 'row2' }, h('button', { class: 'btn', onclick: () => { close(); go('routine/' + r.id); } }, icon('edit', 20), '수정'), h('button', { class: 'btn primary', onclick: () => { close(); begin({ items: r.items, goals: r.goals, routine: r.id }); } }, '이 루틴으로 시작'))]);
}
