import { h, icon, iconBtn, confirmSheet, sheet } from '../dom.js';
import { S, getEx, startWorkout, lastDone, saveActive, save } from '../store.js';
import { isNative, syncWorkout } from '../native.js';
import { canShowOnLock, resumeLock } from '../nowplaying.js';
import { go } from '../app.js';
import { startOfWeek, startOfDay, addDays, heatOf, totals, fmtDay, ago, DAY, kg } from '../calc.js';
import { pic, maps } from './common.js';
import { MUSCLE_KO } from '../data/exercises.js';

// 첫 운동에서 한 번만 묻는다. 음악이 멈추는 기능이라 마음대로 켜지 않는다.
function askLock() {
  if (isNative || !canShowOnLock || typeof S.settings.lock === 'boolean') return;
  const set = (on) => { S.settings.lock = on; save(); syncWorkout(S, getEx); resumeLock(); };
  sheet('잠금화면에도 표시할까요?', (close) => [h('p', {}, '화면을 잠가도 지금 할 세트와 남은 휴식 시간이 보이고, 휴식이 끝나면 소리가 납니다.'), h('p', { class: 'dim' }, '켜 두면 운동하는 동안 다른 음악 앱의 소리가 멈춥니다. 설정에서 언제든 바꿀 수 있습니다.'),
    h('div', { class: 'row2' }, h('button', { class: 'btn', onclick: () => { set(false); close(); } }, '음악 들을래요'), h('button', { class: 'btn primary', onclick: () => { set(true); close(); } }, '표시하기'))]);
}
export function begin(opts) {
  const run = () => { startWorkout(opts); go('workout'); if (!opts.items?.length) go('pick/workout'); askLock(); };
  if (!S.active) return run();
  confirmSheet('이미 운동 중이에요', `진행 중인 운동에 ${S.active.items.length}개 종목이 있습니다. 버리고 새로 시작할까요?`, '버리고 새로 시작', () => { S.active = null; saveActive(); run(); }, { danger: true, no: '이어서 하기' });
}

export function home() {
  const now = Date.now(), w0 = startOfWeek(now), week = S.workouts.filter((w) => w.start >= w0), recent = S.workouts.filter((w) => w.start > now - 7 * DAY && w.kind !== 'stretch');
  const heat = heatOf(recent.flatMap((w) => w.items), getEx, 12), vol = week.reduce((s, w) => s + totals(w, getEx).volume, 0);
  const lifted = new Set(week.filter((w) => w.kind !== 'stretch').map((w) => startOfDay(w.start))), stretched = new Set(week.filter((w) => w.kind === 'stretch').map((w) => startOfDay(w.start)));
  const groups = { chest: 1, back: 1, shoulders: 1, quads: 1, glutes: 1, biceps: 1, triceps: 1, abs: 1 };
  const missing = Object.keys(groups).filter((m) => !(heat[m] > 0.3)).map((m) => MUSCLE_KO[m]);
  return h('main', { class: 'screen home' },
    h('header', { class: 'home-top' }, h('div', {}, h('p', { class: 'dim' }, fmtDay(now)), h('h1', {}, lifted.has(startOfDay(now)) ? '오운완!' : '오늘 운동')), iconBtn('gear', '설정', () => go('settings'))),
    h('section', { class: 'week', 'aria-label': '이번 주' },
      h('div', { class: 'days' }, ['월', '화', '수', '목', '금', '토', '일'].map((d, i) => { const t = addDays(w0, i); return h('div', { class: `day ${lifted.has(t) ? 'did' : ''} ${stretched.has(t) ? 'str' : ''} ${t === startOfDay(now) ? 'today' : ''}` }, h('span', {}, d), h('i', {}, lifted.has(t) || stretched.has(t) ? icon('check', 16) : new Date(t).getDate())); })),
      h('p', { class: 'dim' }, week.length ? ['이번 주 ', h('b', { class: 'num' }, week.length), '번 · 볼륨 ', h('b', { class: 'num' }, kg(vol)), 'kg'] : '이번 주 기록이 아직 없습니다.')),
    h('section', { class: 'mapcard' }, maps(heat), h('div', { class: 'mapcap' }, h('b', {}, '최근 7일 자극 부위'), h('p', { class: 'dim' }, recent.length ? (missing.length ? `쉬고 있는 부위: ${missing.slice(0, 4).join(', ')}` : '큰 근육을 고르게 썼습니다.') : '운동을 기록하면 쓴 근육이 붉게 표시됩니다.'))),
    S.active ? h('button', { class: 'btn primary big', onclick: () => go('workout') }, icon('play'), '운동 이어서 하기') : h('button', { class: 'btn primary big', onclick: () => begin({}) }, icon('plus'), '빈 운동 시작'),
    h('div', { class: 'sec-head' }, h('h2', {}, '내 루틴'), h('button', { class: 'text-btn', onclick: () => go('routine/new') }, '루틴 만들기')),
    h('div', { class: 'cards' }, S.routines.map((r) => { const last = lastDone(r.items); return h('article', { class: 'card routine' },
      h('button', { class: 'card-main', onclick: () => routineSheet(r) }, h('div', { class: 'row' }, h('h3', {}, r.name), h('span', { class: 'dim small' }, last ? ago(last.start) : '아직 안 함')),
        h('div', { class: 'pics' }, r.items.slice(0, 5).map((i) => pic(getEx(i), 's')), r.items.length > 5 && h('span', { class: 'dim num' }, `+${r.items.length - 5}`))),
      h('button', { class: 'btn soft', 'aria-label': `${r.name} 시작`, onclick: () => begin({ title: '', items: r.items }) }, '시작')); })),
    S.workouts[0] && [h('div', { class: 'sec-head' }, h('h2', {}, '최근 기록'), h('button', { class: 'text-btn', onclick: () => go('history') }, '모두 보기')), h('div', { class: 'cards' }, S.workouts.slice(0, 3).map(workoutCard))]);
}
export function workoutCard(w) {
  const t = totals(w, getEx, S.settings.bodyKg);
  return h('button', { class: `card wcard ${w.kind === 'stretch' ? 'st' : ''}`, onclick: () => go('log/' + w.id) }, h('div', { class: 'row' }, h('h3', {}, w.title), h('span', { class: 'dim small' }, ago(w.start))),
    h('p', { class: 'dim small' }, w.items.map((i) => getEx(i.ex).name).join(', ')),
    h('p', { class: 'num small' }, w.kind === 'stretch' ? `${t.exercises}동작 · ${Math.max(1, t.minutes)}분` : `${t.exercises}종목 · ${t.sets}세트 · ${kg(t.volume)}kg · ${t.minutes}분`));
}
function routineSheet(r) {
  sheet(r.name, (close) => [h('ul', { class: 'plain' }, r.items.map((i) => { const ex = getEx(i); return h('li', { class: 'xrow' }, pic(ex, 's'), h('b', {}, ex.name), h('span', { class: 'dim small' }, ex.equip)); })),
    h('div', { class: 'row2' }, h('button', { class: 'btn', onclick: () => { close(); go('routine/' + r.id); } }, icon('edit', 20), '수정'), h('button', { class: 'btn primary', onclick: () => { close(); begin({ items: r.items }); } }, '이 루틴으로 시작'))]);
}
