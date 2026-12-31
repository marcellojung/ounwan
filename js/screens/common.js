import { h, icon, iconBtn } from '../dom.js';
import { thumb, bodyMap } from '../body/stage.js';
import { MOTIONS } from '../body/motions.js';
import { MUSCLE_KO } from '../data/exercises.js';
import { back } from '../app.js';
import { S, getEx } from '../store.js';
import { historyOf, load, num, typeOf } from '../calc.js';

export const has3d = (ex) => !!MOTIONS[ex.id];
export const heatFor = (ex) => ({ ...Object.fromEntries((ex.sub || []).map((m) => [m, 0.34])), ...Object.fromEntries((ex.main || []).map((m) => [m, 1])) });
export function pic(ex, cls = '') {
  if (!has3d(ex)) return h('div', { class: `pic none ${cls}` }, ex.name.slice(0, 1));
  const c = h('canvas', { class: `pic ${cls}`, width: 1, height: 1, 'aria-hidden': 'true' }); thumb(c, ex.id, heatFor(ex)); return c;
}
// 엑스레이 그림. id는 b:squat처럼 기본기 동작 이름
export function xpic(b, cls = '') { const c = h('canvas', { class: `pic ${cls}`, width: 1, height: 1, 'aria-hidden': 'true' }); thumb(c, 'b:' + b.id, heatFor(b), b.motion.loop ? 0 : 1, true); return c; }
export const head = (title, { right, fallback, sub } = {}) => h('header', { class: 'top' }, iconBtn('left', '뒤로', () => back(fallback)), h('div', { class: 'top-t' }, h('h1', {}, title), sub && h('p', { class: 'dim' }, sub)), right || h('span', { class: 'icon-btn' }));
export function maps(heat) {
  const a = h('canvas', { width: 1, height: 1 }), b = h('canvas', { width: 1, height: 1 }); bodyMap(a, heat, false); bodyMap(b, heat, true);
  const all = Object.entries(heat).sort((x, y) => y[1] - x[1]), hot = all.filter(([, v]) => v > 0.5), on = (hot.length ? hot : all.slice(0, 3)).map(([k]) => MUSCLE_KO[k]); // 조금만 썼으면 많이 쓴 순서로 셋
  return h('div', { class: 'maps', role: 'img', 'aria-label': on.length ? `주로 쓴 근육: ${on.join(', ')}` : '아직 쓴 근육이 없습니다' }, a, b);
}
export const lastText = (ex) => {
  const p = historyOf(S.workouts, ex.id)[0], type = p && typeOf(ex, p.sets); if (!p) return '';
  if (type === 'sec') return `최근 ${p.sec}초`; if (type === 'cardio') return `최근 ${num(p.sets[0].min)}분`;
  return p.kg ? `최근 ${load(getEx(ex.id), p.kg)}` : `최근 ${p.reps}회`;
};
// 시간이나 횟수 조절: − 30초 +
export function stepper(label, val, lo, hi, on, by = 5, unit = '초') {
  const out = h('b', { class: 'num', 'aria-live': 'polite' }), set = (v) => { val = Math.min(hi, Math.max(lo, v)); out.textContent = `${val}${unit}`; less.disabled = val <= lo; more.disabled = val >= hi; };
  const press = (d) => { set(d > 0 ? Math.floor(val / by) * by + by : Math.ceil(val / by) * by - by); on(val); };
  const less = h('button', { 'aria-label': `${label} 줄이기`, onclick: () => press(-1) }, icon('minus', 22)), more = h('button', { 'aria-label': `${label} 늘리기`, onclick: () => press(1) }, icon('plus', 22));
  set(val); return h('div', { class: 'tstep', role: 'group', 'aria-label': label }, less, out, more);
}
export const seg = (opts, val, on) => h('div', { class: 'seg', role: 'tablist' }, opts.map(([v, l]) => h('button', { class: v === val ? 'on' : '', role: 'tab', 'aria-selected': String(v === val), onclick: () => on(v) }, l)));
export const chips = (opts, val, on) => h('div', { class: 'chips' }, opts.map((o) => h('button', { class: `chip ${o === val ? 'on' : ''}`, 'aria-pressed': String(o === val), onclick: () => on(o) }, o)));
