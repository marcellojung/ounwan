import { h, icon, iconBtn, sheet, confirmSheet } from '../dom.js';
import { S, getEx, removeWorkout, editWorkout, flush } from '../store.js';
import { go, swap, back, refresh } from '../app.js';
import { totals, heatOf, doneSets, bestOf, newRecord, kg, load, inUnit, toUnit, unitOf, num, fmtFull } from '../calc.js';
import { weightAt } from '../health.js';
import { hush } from '../voice.js';
import { maps, pic, seg } from './common.js';
import { workoutCard, begin } from './home.js';
import { stats } from './stats.js';

const view = { y: 0, m: 0, tab: 'cal' };
export function history() {
  const now = new Date(); if (!view.y) { view.y = now.getFullYear(); view.m = now.getMonth(); }
  const first = new Date(view.y, view.m, 1), days = new Date(view.y, view.m + 1, 0).getDate(), pad = (first.getDay() + 6) % 7, end = new Date(view.y, view.m + 1, 1).getTime();
  const month = S.workouts.filter((w) => w.start >= first.getTime() && w.start < end), by = new Map(); for (const w of month) { const d = new Date(w.start).getDate(); by.set(d, [...(by.get(d) || []), w]); }
  const lifts = month.filter((w) => w.kind !== 'stretch'), vol = lifts.reduce((s, w) => s + totals(w, getEx).volume, 0), min = month.reduce((s, w) => s + totals(w, getEx).minutes, 0);
  const move = (d) => { const n = new Date(view.y, view.m + d, 1); view.y = n.getFullYear(); view.m = n.getMonth(); refresh(); }, isNow = view.y === now.getFullYear() && view.m === now.getMonth();
  const open = (ws) => (ws.length === 1 ? go('log/' + ws[0].id) : sheet(`${view.m + 1}월 ${new Date(ws[0].start).getDate()}일`, h('div', { class: 'cards' }, ws.map(workoutCard))));
  const top = [h('header', { class: 'home-top' }, h('h1', {}, '기록')), seg([['cal', '달력'], ['stats', '통계']], view.tab, (v) => { view.tab = v; refresh(); })];
  if (view.tab === 'stats') return h('main', { class: 'screen' }, top, stats());
  return h('main', { class: 'screen' }, top,
    h('div', { class: 'cal-head' }, iconBtn('left', '이전 달', () => move(-1)), h('h2', { class: 'num' }, `${view.y}년 ${view.m + 1}월`), iconBtn('right', '다음 달', () => move(1), isNow ? 'off' : '')),
    h('div', { class: 'cal' }, ['월', '화', '수', '목', '금', '토', '일'].map((d) => h('span', { class: 'dim small' }, d)), Array.from({ length: pad }, () => h('span', {})), Array.from({ length: days }, (_, i) => { const d = i + 1, ws = by.get(d), today = isNow && d === now.getDate(), cls = `cday num ${ws?.some((w) => w.kind !== 'stretch') ? 'did' : ws ? 'str' : ''} ${today ? 'today' : ''}`; return ws ? h('button', { class: cls, 'aria-label': `${d}일 기록 ${ws.length}개`, onclick: () => open(ws) }, d) : h('span', { class: cls }, d); })),
    h('p', { class: 'legend dim small' }, h('i', { class: 'did' }), '근력·유산소', h('i', { class: 'str' }), '스트레칭만 한 날'),
    h('div', { class: 'stats three' }, [[lifts.length, '번', '운동'], [kg(vol / 1000), '톤', '볼륨'], [min >= 60 ? `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}` : min, min >= 60 ? '' : '분', '시간']].map(([v, u, l]) => h('div', {}, h('b', { class: 'num' }, v, h('small', {}, u)), h('span', {}, l)))),
    month.length ? h('div', { class: 'cards' }, month.map(workoutCard)) : h('p', { class: 'empty dim' }, '이 달에는 기록이 없습니다.'));
}

// 운동 요약: Fleek 공유 화면과 같은 구성
export function log(id, isNew) {
  const w = S.workouts.find((x) => x.id === id); if (!w) { swap('history'); return null; }
  const t = totals(w, getEx, w.bodyKg || weightAt(S.days, w.start, S.settings.bodyKg)), st = w.kind === 'stretch', d = new Date(w.start); // 몸무게를 적어 두기 전의 기록은 그때 잰 몸무게로 어림한다
  const nth = S.workouts.filter((x) => (x.kind === 'stretch') === st && x.start <= w.start && x.start >= new Date(d.getFullYear(), d.getMonth(), 1).getTime()).length;
  const stat = (v, u, l) => h('div', {}, h('b', { class: 'num' }, typeof v === 'number' ? v.toLocaleString('ko-KR') : v, h('small', {}, u)), h('span', {}, l)), recs = w.items.map((i) => newRecord(S.workouts, w, i, getEx(i.ex)));
  const rename = () => { let v = w.title; sheet('제목 바꾸기', (close) => [h('label', { class: 'field' }, '제목', h('input', { type: 'text', value: v, oninput: (e) => { v = e.target.value; } })), h('button', { class: 'btn primary big', onclick: () => { if (v.trim()) w.title = v.trim(); flush(); close(); refresh(); } }, '저장')]); };
  const menu = () => sheet('기록 관리', (close) => h('div', { class: 'menu' }, h('button', { onclick: () => { close(); rename(); } }, icon('edit'), '제목 바꾸기'), h('button', { onclick: () => { close(); if (S.active) return sheet('먼저 진행 중인 운동을 끝내 주세요', () => h('p', { class: 'dim' }, '운동을 끝낸 뒤 지난 기록을 고칠 수 있습니다.')); editWorkout(w); go('workout'); } }, icon('list'), '세트 고치기'),
    h('button', { class: 'danger', onclick: () => { close(); confirmSheet('이 기록을 지울까요?', '되돌릴 수 없습니다.', '지우기', () => { removeWorkout(w.id); swap('history'); }, { danger: true }); } }, icon('trash'), '기록 지우기')));
  return { full: true, onleave: hush, el: h('main', { class: `screen log ${st ? 'st' : ''}` }, h('header', { class: 'top' }, iconBtn('left', '뒤로', () => (isNew ? swap('home') : back('history'))), h('div', { class: 'top-t center' }, h('h1', {}, w.title), h('p', { class: 'dim num' }, fmtFull(w.start))), iconBtn('more', '기록 관리', menu)),
    isNew && h('p', { class: 'bravo' }, st ? '몸이 한결 가벼워졌을 거예요.' : recs.some(Boolean) ? `오운완! 최고 기록 ${recs.filter(Boolean).length}개를 새로 세웠습니다.` : '오운완! 수고했습니다.'),
    maps(heatOf(w.items, getEx)),
    h('div', { class: 'stats four' }, st ? [stat(nth, '번째', '이번 달'), stat(t.exercises, '', '동작'), stat(Math.max(1, t.minutes), '분', '시간'), stat(t.kcal, 'kcal', '칼로리(추정)')] : [stat(nth, '번째', '이번 달'), stat(t.kcal, 'kcal', '칼로리(추정)'), stat(t.minutes, '분', '시간'), stat(t.volume, 'kg', '볼륨'), stat(t.exercises, '', '종목'), stat(t.sets, '세트', '세트'), stat(t.reps, '회', '횟수'), stat(t.intensity, 'kg/분', '강도')]),
    h('div', { class: 'logs' }, w.items.map((it, n) => { const ex = getEx(it.ex), b = bestOf(doneSets(it)), type = b.sec && !b.reps ? 'sec' : ex.type, sub = type === 'sec' ? `${it.sets.length}세트 · 최장 ${b.sec}초` : type === 'cardio' ? '' : b.kg ? `최고 무게: ${load(ex, b.kg)} | 1RM: ${Math.round(inUnit(ex, b.rm))}${unitOf(ex)}` : `최다 ${b.reps}회`;
      const plate = (s) => (type === 'sec' ? [num(s.sec), '초'] : type === 'cardio' ? [num(s.min), num(s.km) ? `${num(s.km)}km` : '분'] : num(s.kg) ? [toUnit(ex, s.kg), `${num(s.reps)}X`] : [num(s.reps), '회']);
      return h('button', { class: 'lrow', onclick: () => go('ex/' + ex.id) }, h('div', { class: 'grow' }, h('div', { class: 'row' }, h('h3', {}, ex.name), recs[n] && h('span', { class: 'rec' }, recs[n])), sub && h('p', { class: 'dim small num' }, sub), h('div', { class: 'plates' }, doneSets(it).map((s) => { const [v, c] = plate(s); return h('span', {}, h('i', { class: `num ${String(v).length > 3 ? 'sm' : ''}` }, v), h('small', { class: 'num' }, c)); }))), pic(ex, 'l')); })),
    h('div', { class: 'row2 end' }, st ? null : h('button', { class: 'btn', onclick: () => begin({ items: w.items.map((i) => i.ex), source: w }) }, icon('redo', 20), '다시 하기'), isNew ? h('button', { class: 'btn primary', onclick: () => swap('home') }, '확인') : null, isNew && !st && h('button', { class: 'btn', onclick: () => swap('stretch') }, icon('stretch', 20), '스트레칭'))) };
}
