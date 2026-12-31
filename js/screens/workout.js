import { h, fill, icon, iconBtn, keepFocus, sheet, toast, confirmSheet, css } from '../dom.js';
import { S, getEx, saveActive, save, finishWorkout, record, newItem, swapItem, swapIn } from '../store.js';
import { go, swap, back, tickers } from '../app.js';
import { viewer } from '../body/stage.js';
import { historyOf, num, kg, load, inUnit, toUnit, toKg, unitOf, clock, setLabel, ago, doneSets, blank, typeOf, totals, autoTitle, nextLoad } from '../calc.js';
import { stage } from './exercise.js';
import { pic } from './common.js';
import { swapSheet } from './swap.js';
import { unitSheet, unitText } from './unit.js';
import { arrive, holding, allDone as cheer } from '../liftcoach.js';
import { beep } from '../sound.js';
import { busy } from '../call.js';
import { musicSheet } from './musicpick.js';
import { kindOf } from '../music.js';

const COLS = { kg: [['kg', 'KG', 'decimal'], ['reps', '렙', 'numeric']], body: [['kg', '추가 KG', 'decimal'], ['reps', '렙', 'numeric']], sec: [['sec', '초', 'numeric']], cardio: [['min', '분', 'decimal'], ['km', 'KM', 'decimal']] };
const need = { kg: 'reps', body: 'reps', sec: 'sec', cardio: 'min' };
let hold = null, ticking = null; // 재고 있는 세트와 이 화면의 시계. 자세를 보러 다녀오는 동안에도 이어서 잰다
const typed = new WeakMap(); // 세트마다 직접 적은 칸

export function workout() {
  if (!S.active) { swap('home'); return null; }
  const a = S.active, edit = !!a.editId, time = h('span', { class: 'num' });
  tickers.delete(ticking); if (hold && !a.items.some((i) => i.sets.includes(hold.s))) { hold = null; busy(0); }
  if (!a.items.length) return { full: true, el: h('main', { class: 'screen workout' }, topbar(), h('div', { class: 'empty' }, h('h2', {}, '첫 운동을 골라 주세요'), h('p', { class: 'dim' }, '고른 순서대로 세트를 기록할 수 있습니다.'), h('button', { class: 'btn primary big', onclick: () => go('pick/workout') }, icon('plus'), '운동 추가'), h('button', { class: 'text-btn', onclick: () => finish() }, '운동 끝내기'))) };
  a.idx = Math.min(Math.max(0, a.idx), a.items.length - 1);

  const dashes = h('div', { class: 'dashes' }), stageBox = h('div', { class: 'wstage' }), panel = h('div', { class: 'wpanel' });
  const rest = restBar();
  let shut = null, away = false; // shut = 떠 있는 완료 창을 닫는 함수, away = 다른 화면에 있는 동안
  const item = () => a.items[a.idx], exOf = (it) => { const e = getEx(it.ex); return { ...e, type: typeOf(e, it.sets) }; }, ex = () => exOf(item());

  function topbar() { return h('header', { class: 'wtop' }, iconBtn('down', '접어 두기', () => back()), h('div', { class: 'wtime' }, edit ? h('span', {}, '기록 수정') : time), h('div', { class: 'wright' }, !edit && a.items.length > 0 && musicBtn(), h('button', { class: 'text-btn hot', onclick: () => finish() }, icon('flag', 20), edit ? '수정 완료' : '운동완료'))); }
  function musicBtn() { const b = iconBtn('music', '소리와 음악', () => musicSheet('lift', mark), 'song-btn'), mark = () => { b.classList.toggle('on', !S.settings.quiet && !!kindOf('lift')); b.replaceChildren(icon(S.settings.quiet ? 'mute' : 'music')); }; mark(); return b; }
  function move(i) { if (i < 0 || i >= a.items.length) return; hold = null; a.idx = i; saveActive(); drawAll(); window.scrollTo(0, 0); }

  function drawDashes() { keepFocus(dashes, () => dashes.replaceChildren(...a.items.map((it, i) => h('button', { class: `${i === a.idx ? 'on' : ''} ${it.sets.length && it.sets.every((s) => s.done) ? 'done' : ''}`, 'aria-label': `${i + 1}번째 ${getEx(it.ex).name}`, onclick: () => move(i) }, h('i', {}))))); }
  function drawAll() {
    drawDashes(); const e = ex();
    stageBox.replaceChildren(stage(e, { compact: true }), h('button', { class: 'howto', onclick: () => go('ex/' + e.id) }, icon('info', 18), '자세 보기'), ...(edit ? [] : [h('button', { class: 'howto change', onclick: change }, icon('swap', 18), '운동 바꾸기')]));
    drawPanel(); if (!edit) arrive(item());
  }
  // 기구가 없을 때. 끝낸 세트는 하던 운동에 남고, 남은 세트를 고른 운동으로 한다
  function change() {
    const it = item(), e = getEx(it.ex), r = S.routines.find((x) => x.id === a.routine && x.items.includes(e.id)); let also = false;
    if (it.sets.every((s) => s.done)) return toast('이미 끝낸 운동입니다. 다른 운동은 아래 + 버튼으로 넣어 주세요.');
    const too = r && h('button', { class: 'switch', role: 'switch', 'aria-checked': 'false', 'aria-label': '루틴에서도 바꾸기', onclick: () => { also = !also; too.classList.toggle('on', also); too.setAttribute('aria-checked', String(also)); } }, h('i', {}));
    shut?.(); shut = swapSheet(e, { not: [...a.items.map((i) => i.ex), ...(r?.items || [])], onclose: () => { shut = null; }, top: r && h('div', { class: 'set' }, h('div', { class: 'grow' }, h('b', {}, '루틴에서도 바꾸기'), h('p', { class: 'dim small' }, `"${r.name}"에도 바꿔 넣어 다음부터 이 운동으로 시작합니다.`)), too),
      onpick: (to) => { const k = a.items.indexOf(it); if (S.active !== a || k < 0) return; if (it.sets.includes(hold?.s)) { hold = null; busy(0); } swapItem(k, to.id); if (also) { swapIn(r, e.id, to.id); save(); } drawAll(); window.scrollTo(0, 0); toast(`${to.name}(으)로 바꿨습니다.`); } });
  }
  function drawPanel() {
    const it = item(), e = ex(), past = historyOf(S.workouts.filter((w) => w.id !== a.editId), e.id, a.start).filter((p) => typeOf(getEx(it.ex), p.sets) === e.type), prev = past[0], cols = COLS[e.type].map(([k, l, m]) => [k, k === 'kg' ? l.replace('KG', unitOf(e).toUpperCase()) : l, m]);
    const best = past.length > 0 && { kg: Math.max(...past.map((p) => p.kg)), rm: Math.max(...past.map((p) => p.rm)), reps: Math.max(...past.map((p) => p.reps)), sec: Math.max(...past.map((p) => p.sec)), km: Math.max(...past.map((p) => p.km)) };
    const rows = it.sets.map((s, i) => row(it, e, s, i, cols)), left = it.sets.filter((s) => !s.done).length, lastItem = a.idx === a.items.length - 1;
    keepFocus(panel, () => fill(panel,
      h('div', { class: 'wname' }, h('h1', {}, e.name), a.items.length > 1 && h('div', {}, iconBtn('left', '이전 운동', () => move(a.idx - 1), a.idx ? '' : 'off'), iconBtn('right', '다음 운동', () => move(a.idx + 1), lastItem ? 'off' : ''))),
      h('p', { class: 'dim prev' }, prev ? [`지난번 ${ago(prev.start)}  `, h('span', { class: 'num' }, prev.sets.map((s) => setLabel(e, s)).join('  '))] : `처음 하는 운동입니다. ${e.type === 'kg' ? '가벼운 무게로 시작하세요.' : '자세가 무너지기 전까지만 하세요.'}`),
      tip(it, e, prev),
      css(h('div', { class: 'sets', role: 'table' }, h('div', { class: 'srow shead', role: 'row' }, h('span', {}, '세트'), cols.map(([k, l]) => (k === 'kg' ? h('button', { class: 'unitb', 'aria-label': `${l}, 무게 단위 바꾸기`, onclick: unit }, l, icon('swap', 15)) : h('span', {}, l))), e.type === 'sec' && h('span', {}, '재기'), h('span', {}, '완료')), rows), { '--c': cols.length + (e.type === 'sec' ? 1 : 0) }),
      h('div', { class: 'wacts' },
        h('button', { class: 'blue', onclick: () => { const l = it.sets.at(-1); it.sets.push({ ...(l || newItem(e.id, null, 0, a.start).sets[0]), done: false, at: undefined }); saveActive(); drawPanel(); drawDashes(); } }, icon('plus', 22), '세트추가'),
        h('button', { class: 'dim', disabled: it.sets.length < 2, onclick: () => { if (it.sets.pop() === hold?.s) { hold = null; busy(0); } saveActive(); drawPanel(); drawDashes(); } }, icon('minus', 22), '세트삭제'),
        h('button', { class: 'green', disabled: !left, onclick: () => { const bad = it.sets.findIndex((s) => !s.done && !num(s[need[e.type]])); if (bad >= 0) return nudge(bad); for (const s of it.sets) if (!s.done) { s.done = true; s.at = Date.now(); } if (a.items.every((x) => x.sets.every((y) => y.done))) { a.rest = null; cheer(); } saveActive(); drawPanel(); drawDashes(); } }, icon('checks', 22), '모든 세트완료'),
        lastItem ? h('button', { class: 'hot', onclick: () => finish() }, icon('flag', 22), edit ? '수정 완료' : '운동완료') : h('button', { class: 'hot', onclick: () => move(a.idx + 1) }, icon('right', 22), '다음 운동')),
      best && h('section', {}, h('h2', {}, '최고 기록'), h('div', { class: 'stats two' }, (e.type === 'sec' ? [[best.sec, '초', '최장 시간']] : e.type === 'cardio' ? [[kg(best.km), 'km', '최장 거리']] : best.kg ? [[kg(toUnit(e, best.kg)), unitOf(e), '최고 무게'], [Math.round(inUnit(e, best.rm)), unitOf(e), '예상 1RM']] : [[best.reps, '회', '최다 횟수']]).map(([v, u, l]) => h('div', {}, h('b', { class: 'num' }, v, h('small', {}, u)), h('span', {}, l))))),
      h('section', {}, h('h2', {}, '메모'), h('textarea', { rows: 2, placeholder: '의자 4칸, 손잡이 넓게 등 나만의 세팅', value: S.notes[e.id] || '', oninput: (v) => { S.notes[e.id] = v.target.value; save(); } })),
      h('button', { class: 'btn', onclick: order }, icon('list', 20), `운동 순서와 삭제 (${a.items.length}개)`)));
  }
  function unit() { shut?.(); shut = unitSheet(item().ex, { onclose: () => { shut = null; }, after: drawPanel }); }
  // 다음 무게 추천. 권하기만 하고, 누를 때만 아직 안 한 세트에 넣는다.
  function tip(it, e, prev) {
    if (edit || !S.settings.suggest) return null;
    const box = (text, label, on) => h('div', { class: 'tip' }, h('p', { class: 'grow' }, text), on && h('button', { class: 'btn soft', onclick: () => { on(); saveActive(); drawPanel(); } }, label));
    const say = (v) => `${kg(toUnit(e, v))}${unitText(unitOf(e))}`;
    if (it.up) { const { k, from, to } = it.up, mine = it.sets.filter((s) => s.was !== undefined); if (mine.some((s) => s.done) || !mine.some((s) => num(s[k]) === to)) return null; return box(k === 'kg' ? `${say(to)} 바꿨습니다.` : `${to}회로 바꿨습니다.`, '되돌리기', () => { for (const s of mine) { if (num(s[k]) === to) s[k] = s.was; delete s.was; } delete it.up; }); } // 추천으로 바꾼 세트만 본다
    const r = nextLoad(e, prev, a.start); if (!r || it.sets.some((s) => s.done && num(s.kg) >= r.from)) return null; // 가벼운 준비 세트를 끝낸 것은 괜찮다
    const did = prev.sets.filter((s) => num(s.kg) === r.from).map((s) => num(s.reps)), mine = () => it.sets.filter((s) => !s.done && num(s.kg) === r.from && (r.kind !== 'reps' || (did.includes(num(s.reps)) && num(s.reps) < r.to))); if (!mine().length) return null; // 이미 다른 무게나 지난번과 다른 횟수를 적었으면 권하지 않는다
    if (r.kind === 'back') return box(`오랜만입니다. ${load(e, r.from)}보다 가볍게 시작해 몸을 확인하세요.`);
    if (r.kind === 'keep') return !it.sets.some((s) => num(s.reps) === r.reps) ? null : box(`지난번 ${load(e, r.from)}에서 횟수가 줄었습니다. 같은 무게로 모두 ${r.reps}회를 채워 보세요.`); // 루틴에 다른 횟수를 정해 두었으면 권하지 않는다
    const k = r.kind === 'up' ? 'kg' : 'reps', from = r.kind === 'up' ? r.from : r.reps;
    return box(k === 'kg' ? `지난번 ${load(e, r.from)} ${r.reps}회를 모두 채웠습니다. 오늘은 ${load(e, r.to)} 어떠세요?` : `지난번 ${r.reps}회를 모두 채웠습니다. 같은 무게로 ${r.to}회 어떠세요?`, k === 'kg' ? say(r.to) : `${r.to}회로`, () => { const l = mine(); for (const s of l) { s.was = s[k]; s[k] = r.to; } if (l.length) it.up = { k, from, to: r.to }; }); // 추천이 뜬 뒤에 고친 세트는 건드리지 않게 누를 때 다시 고른다
  }
  function nudge(i) { const c = panel.querySelectorAll('.srow:not(.shead)')[i]?.querySelector(`[data-k="${need[ex().type]}"]`); c?.focus(); c?.classList.add('bad'); toast(`${{ reps: '횟수', sec: '시간', min: '시간' }[need[ex().type]]}를 적어 주세요.`.replace('시간를', '시간을')); }
  function row(it, e, s, i, cols) {
    const run = hold?.s === s; // 재는 동안에는 시간을 고칠 수 없다
    // 칸에 들어올 때 값이 같던 다음 세트는 함께 바꾼다(next). 끝냈거나 재는 중이거나 직접 적은 세트는 그대로 둔다.
    let next = []; const free = (n, k) => !n.done && n !== hold?.s && !typed.get(n)?.has(k) && String(n[k] ?? '') === String(s[k] ?? '');
    const shown = (k) => (k === 'kg' && s.kg !== null && s.kg !== undefined && s.kg !== '' ? toUnit(e, s.kg) : s[k] ?? '');
    const inputs = cols.map(([k, label, mode]) => h('input', { class: 'num', 'data-k': k, inputmode: mode, autocomplete: 'off', enterkeyhint: 'done', 'aria-label': `${i + 1}세트 ${label}`, value: shown(k), readOnly: run, placeholder: k === 'kg' && e.type === 'body' ? '맨몸' : '0',
      onfocus: (v) => { v.target.fresh = true; v.target.select(); next = it.sets.filter((n, j) => j > i && free(n, k)); }, onclick: (v) => { if (v.target.fresh) { v.target.fresh = false; v.target.setSelectionRange(0, 9); } }, onkeydown: (v) => v.key === 'Enter' && v.target.blur(),
      oninput: (v) => {
        v.target.fresh = false; const raw = v.target.value.replace(',', '.').replace(/[^\d.]/g, ''); if (raw !== v.target.value) v.target.value = raw; v.target.classList.remove('bad');
        const val = raw === '' ? null : k === 'kg' && e.unit ? toKg(e, raw) : raw, mark = typed.get(s) || new Set(); s[k] = val; if (val === null) mark.delete(k); else mark.add(k); typed.set(s, mark);
        for (const n of next) { n[k] = val; const f = panel.querySelectorAll('.srow:not(.shead)')[it.sets.indexOf(n)]?.querySelector(`[data-k="${k}"]`); if (f) f.value = raw; }
        saveActive();
      } }));
    return h('div', { class: `srow ${s.done ? 'done' : ''}`, role: 'row' }, h('span', { class: 'num' }, i + 1), inputs,
      e.type === 'sec' && h('button', { class: `hold num ${run ? 'run' : ''}`, 'aria-label': run ? '시간 재기 멈추기' : `${i + 1}세트 시간 재기`, onclick: () => { if (run) { hold = null; busy(0); } else { if (!num(s.sec)) return nudge(i); hold = { item: it, s, end: Date.now() + num(s.sec) * 1000 + 3000, sec: num(s.sec), go: false }; busy(hold.end); a.rest = null; } drawPanel(); } }, run ? '' : icon('play', 18)),
      h('button', { class: 'chk', 'aria-label': `${i + 1}세트 완료`, 'aria-pressed': String(!!s.done), onclick: () => check(it, e, s, i) }, icon('check')));
  }
  function check(it, e, s, i) {
    if (!s.done && !num(s[need[e.type]])) return nudge(i);
    s.done = !s.done; s.at = s.done ? Date.now() : undefined;
    const allDone = a.items.every((x) => x.sets.every((y) => y.done));
    if (!edit) a.rest = s.done && !allDone && e.type !== 'cardio' && e.group !== '스트레칭' ? { end: Date.now() + S.settings.rest * 1000, total: S.settings.rest } : s.done ? null : a.rest;
    if (s.done && allDone) cheer();
    if (s.done && !edit && it.sets.every((x) => x.done) && a.idx < a.items.length - 1) toast(`${e.name} 끝! 다음은 ${getEx(a.items[a.idx + 1].ex).name}`);
    saveActive(); drawPanel(); drawDashes(); rest.draw(Date.now());
  }
  function order() {
    const cur = item();
    sheet('운동 순서', (close) => { const box = h('ul', { class: 'plain' }); const draw = () => box.replaceChildren(...a.items.map((it, i) => h('li', { class: 'xrow' }, pic(getEx(it.ex), 's'), h('div', { class: 'grow' }, h('b', {}, getEx(it.ex).name), h('span', { class: 'dim small num' }, `${doneSets(it).length}/${it.sets.length} 세트`)),
      iconBtn('up', '위로', () => { if (!i) return; a.items.splice(i - 1, 0, a.items.splice(i, 1)[0]); a.idx = a.items.indexOf(cur); saveActive(); draw(); drawDashes(); drawPanel(); }, i ? '' : 'off'),
      iconBtn('trash', `${getEx(it.ex).name} 삭제`, () => { const kill = () => { a.items.splice(a.items.indexOf(it), 1); a.idx = Math.max(0, a.items.indexOf(cur)); saveActive(); close(); swap('workout'); }; if (doneSets(it).length) { close(); confirmSheet(`${getEx(it.ex).name}을(를) 뺄까요?`, `완료한 ${doneSets(it).length}세트도 함께 지워집니다.`, '빼기', kill, { danger: true }); } else kill(); })))); draw(); return box; });
  }
  function restBar() {
    const t = h('b', { class: 'num' }), bar = h('i', { class: 'bar' }), lab = h('span', {});
    const adj = (d) => { if (a.rest) { a.rest.end += d * 1000; a.rest.total = Math.max(5, a.rest.total + d); if (a.rest.end <= Date.now()) a.rest = null; } else { S.settings.rest = Math.min(600, Math.max(10, S.settings.rest + d)); save(); } saveActive(); draw(Date.now()); };
    const main = h('button', { class: 'rest-t', onclick: () => { a.rest = a.rest ? null : { end: Date.now() + S.settings.rest * 1000, total: S.settings.rest }; saveActive(); draw(Date.now()); } }, lab, t);
    const draw = (now) => { const r = a.rest, left = r ? Math.max(0, (r.end - now) / 1000) : 0; el.classList.toggle('run', !!r); lab.textContent = r ? '휴식 중 · 누르면 건너뛰기' : '휴식시간 · 누르면 시작'; const v = r ? Math.ceil(left) : S.settings.rest; t.textContent = v >= 100 ? clock(v) : `${v} 초`; bar.style.transform = `scaleX(${r ? Math.min(1, left / r.total) : 0})`; };
    const el = h('footer', { class: 'rest' }, bar, main, h('div', { class: 'rest-b' }, h('button', { onclick: () => adj(10), 'aria-label': '휴식 10초 늘리기' }, '+10'), h('button', { onclick: () => adj(-10), 'aria-label': '휴식 10초 줄이기' }, '−10'), h('button', { class: 'dim', onclick: () => { if (a.rest) a.rest = { end: Date.now() + S.settings.rest * 1000, total: S.settings.rest }; else { S.settings.rest = 60; save(); } saveActive(); draw(Date.now()); } }, '리셋')), h('button', { class: 'fab', 'aria-label': '운동 추가', onclick: () => go('pick/workout') }, icon('plus', 28)));
    return { el, draw };
  }
  function finish() {
    shut?.(); const onclose = () => { shut = null; };
    const n = a.items.reduce((s, i) => s + doneSets(i).length, 0), left = a.items.reduce((s, i) => s + i.sets.filter((x) => !x.done).length, 0);
    const drop = () => confirmSheet(edit ? '수정을 취소할까요?' : '이번 운동을 버릴까요?', edit ? '바꾼 내용은 저장되지 않습니다.' : '기록한 세트가 모두 사라지고 되돌릴 수 없습니다.', edit ? '수정 취소' : '버리기', () => { const id = a.editId; S.active = null; saveActive(); swap(id ? 'log/' + id : 'home'); }, { danger: true });
    if (!n) { shut = sheet('완료한 세트가 없습니다', (close) => [h('p', { class: 'dim' }, '세트 오른쪽의 체크를 눌러야 기록으로 남습니다.'), h('div', { class: 'row2' }, h('button', { class: 'btn', onclick: () => { close(); drop(); } }, edit ? '수정 취소' : '운동 버리기'), h('button', { class: 'btn primary', onclick: close }, '계속하기'))], { onclose }); return; }
    const bad = a.items.findIndex((i) => i.sets.some(blank)); if (bad >= 0) { move(bad); return nudge(item().sets.findIndex(blank)); }
    const w = record(a), t = totals(w, getEx, S.settings.bodyKg);
    // 저장이 끝날 때까지 창을 잠가 둔다. 그사이 세트를 고치면 저장한 것과 달라진다.
    const put = async (e, close) => { const box = e.currentTarget.closest('.sheet-wrap'); shut = null; box.inert = true; e.currentTarget.textContent = '저장하는 중'; const w = await finishWorkout(); box.inert = false; close(); if (w) swap(`log/${w.id}${edit ? '' : '/new'}`); };
    shut = sheet(edit ? '수정한 기록 저장' : '운동을 끝낼까요?', (close) => [
      h('p', { class: 'num finish' }, `${t.exercises}종목 · ${t.sets}세트 · ${kg(t.volume)}kg · ${t.minutes}분`), !edit && w.end < Date.now() - 60000 && h('p', { class: 'dim small' }, '마지막 세트 이후 한참 지나서, 운동 시간은 마지막 세트까지로 계산했습니다.'),
      left > 0 && h('p', { class: 'dim' }, `체크하지 않은 ${left}세트는 저장하지 않습니다.`), h('label', { class: 'field' }, '제목', h('input', { type: 'text', value: a.title, placeholder: autoTitle(a.start, w.kind), oninput: (e) => { a.title = e.target.value.trim(); saveActive(); } })),
      h('button', { class: 'btn primary big', onclick: (e) => put(e, close) }, edit ? '저장' : '저장하고 끝내기'), h('button', { class: 'text-btn danger', onclick: () => { close(); drop(); } }, edit ? '수정 취소' : '저장하지 않고 버리기')], { onclose });
  }
  const tick = (now) => {
    if (S.active !== a || (away && !hold)) return tickers.delete(tick);
    time.textContent = clock((now - a.start) / 1000); rest.draw(now);
    if (hold) { const left = (hold.end - now) / 1000, b = panel.querySelector('.hold.run');
      if (left <= hold.sec && !hold.go) { hold.go = true; beep('go'); } if (hold.go && left > 0) holding(hold, exOf(hold.item), left);
      if (left <= 0) { const { item: it, s, sec } = hold; hold = null; beep('end'); if (!s.done) { s.sec = sec; check(it, exOf(it), s, it.sets.indexOf(s)); } else drawPanel(); if (shut) finish(); } else if (b) b.textContent = left > hold.sec ? `준비 ${Math.ceil(left - hold.sec)}` : Math.ceil(left); } // 완료 창이 떠 있으면 방금 끝낸 세트까지 다시 센다
  };
  addEventListener('askfinish', finish); tickers.add(ticking = tick); drawAll(); tick(Date.now());
  // 다시 그리거나 떠나면 완료 창도 닫는다. 다른 창에서 바꾼 세트를 가져왔을 때 옛 내용을 보고 저장하지 않게 한다.
  return { full: true, onleave: () => { away = true; shut?.(); removeEventListener('askfinish', finish); if (!hold) { busy(0); tickers.delete(tick); } viewer().stop(); }, el: h('main', { class: 'screen workout split' }, topbar(), dashes, stageBox, panel, rest.el) };
}
