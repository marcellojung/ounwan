import { h, fill, icon, iconBtn, sheet, css } from '../dom.js';
import { S, getEx, save, logStretch } from '../store.js';
import { go, swap, tickers } from '../app.js';
import { EXERCISES, MUSCLE_KO } from '../data/exercises.js';
import { AREAS } from '../data/stretches.js';
import { MOTIONS } from '../body/motions.js';
import { viewer } from '../body/stage.js';
import { stage } from './exercise.js';
import { pic, seg, chips } from './common.js';
import { say, hush } from '../voice.js';
import { beep } from '../sound.js';
import { ago, quickPlan } from '../calc.js';
import { isNative, syncStretch } from '../native.js';
import { artFor } from '../lockart.js';

const READY = 5, all = EXERCISES.filter((e) => e.group === '스트레칭');
// 가만히 버티는 동작인지, 반복해서 움직이는 동작인지
const holds = (e) => MOTIONS[e.id]?.hold ?? !MOTIONS[e.id];
const steps = (r) => r.items.flatMap((id) => { const e = getEx(id); return e.sides === 2 ? [{ e, side: 1 }, { e, side: 2 }] : [{ e, side: 0 }]; });
const FILTERS = ['전체', ...AREAS, '폼롤러', '밴드'];
let filter = '전체', areas = new Set(), long = 10;
const onFloor = (id) => { const m = MOTIONS[id]; return (m.loop?.[0] || m.B).p[1] < 0.7 ? 1 : 0; };
const mins = (r) => Math.round((steps(r).length * (r.sec + READY)) / 60);

export function stretch() {
  return h('main', { class: 'screen' }, h('header', { class: 'home-top' }, h('h1', {}, '스트레칭'), h('button', { class: 'text-btn', onclick: () => go('routine/new-stretch') }, '루틴 만들기')),
    quick(), h('div', { class: 'sec-head' }, h('h2', {}, '루틴')),
    h('div', { class: 'cards' }, S.stretches.map((r) => { const last = S.workouts.find((w) => w.kind === 'stretch' && w.title === r.name); return h('article', { class: 'card routine st' },
      h('button', { class: 'card-main', onclick: () => detail(r) }, h('div', { class: 'row' }, h('h3', {}, r.name), h('span', { class: 'dim small' }, `약 ${mins(r)}분${last ? ' · ' + ago(last.start) : ''}`)), h('div', { class: 'pics' }, r.items.slice(0, 5).map((i) => pic(getEx(i), 's')), r.items.length > 5 && h('span', { class: 'dim num' }, `+${r.items.length - 5}`))),
      h('button', { class: 'btn soft', 'aria-label': `${r.name} 시작`, onclick: () => go('play/' + r.id) }, '시작')); })),
    browse());
}
// 부위만 고르면 바로 시작한다. 덜 해 본 동작부터 시간에 맞게 고른다.
function quick() {
  const box = h('section', { class: 'card quick' });
  const draw = () => {
    const r = quickPlan(all.filter((e) => e.equip === '맨몸'), [...areas], long, 30, READY, S.workouts);
    r.items.sort((x, y) => onFloor(x) - onFloor(y)); // 섰다 누웠다 하지 않게 서서 하는 동작부터
    fill(box, h('h2', {}, '어디가 뻐근한가요?'),
      h('div', { class: 'wrapchips' }, AREAS.map((a) => h('button', { class: `chip ${areas.has(a) ? 'on' : ''}`, 'aria-pressed': String(areas.has(a)), onclick: () => { areas.has(a) ? areas.delete(a) : areas.add(a); draw(); } }, a))),
      seg([[5, '5분'], [10, '10분'], [15, '15분']], long, (v) => { long = v; draw(); }),
      areas.size ? h('div', { class: 'pics' }, r.items.slice(0, 5).map((i) => pic(getEx(i), 's')), r.items.length > 5 && h('span', { class: 'dim num' }, `+${r.items.length - 5}`)) : null,
      h('button', { class: 'btn primary big', disabled: !areas.size, onclick: () => { S.quick = { id: 'quick', name: [...areas].slice(0, 2).join(', ') + (areas.size > 2 ? ' 외' : '') + ' 풀기', ...r }; save(); go('play/quick'); } }, icon('play'), areas.size ? `${r.items.length}동작 따라 하기` : '부위를 골라 주세요'));
  };
  draw(); return box;
}
function browse() {
  const box = h('section', { class: 'browse' });
  const draw = () => { const on = (e) => filter === '전체' || e.area === filter || e.equip === filter, list = all.filter(on);
    box.replaceChildren(h('div', { class: 'sec-head' }, h('h2', {}, '동작 모두 보기'), h('span', { class: 'dim small num' }, `${list.length}개`)), chips(FILTERS, filter, (v) => { filter = v; const x = box.querySelector('.chips').scrollLeft; draw(); box.querySelector('.chips').scrollLeft = x; }),
      h('div', { class: 'grid' }, list.map((e) => h('button', { class: 'tile', onclick: () => go('ex/' + e.id) }, pic(e), h('b', {}, e.name), h('span', { class: 'dim small' }, e.equip === '맨몸' ? e.main.map((m) => MUSCLE_KO[m]).join(', ') : e.equip))))); };
  draw(); return box;
}
function detail(r) {
  sheet(r.name, (close) => { const cap = h('p', { class: 'dim' }), box = h('div', {}); const draw = () => { cap.textContent = `약 ${mins(r)}분 · 좌우가 있는 동작은 양쪽을 따로 합니다.`; box.replaceChildren(seg([20, 30, 45, 60].map((v) => [v, `${v}초`]), r.sec, (v) => { r.sec = v; save(); draw(); })); }; draw();
    return [cap, r.note && h('p', { class: 'dim' }, r.note), h('div', { class: 'field' }, '한 동작 시간', box), h('ul', { class: 'plain' }, r.items.map((i) => { const e = getEx(i); return h('li', { class: 'xrow' }, pic(e, 's'), h('b', { class: 'grow' }, e.name), h('span', { class: 'dim small' }, e.sides === 2 ? '좌우' : '')); })),
      h('div', { class: 'row2' }, h('button', { class: 'btn', onclick: () => { close(); go('routine/' + r.id); } }, icon('edit', 20), '수정'), h('button', { class: 'btn primary', onclick: () => { close(); go('play/' + r.id); } }, '시작'))]; });
}

// 따라 하기: 준비 5초 → 유지 → 다음 동작으로 자동으로 넘어간다.
export function play(id) {
  const r = id === 'quick' ? S.quick : S.stretches.find((x) => x.id === id); if (!r || !r.items.length) { swap('stretch'); return null; }
  const list = steps(r), started = Date.now(), done = [];
  let i = 0, phase = 'ready', left = READY, last = performance.now(), paused = false, asking = false, over = false, lastBeep = 0;
  const name = h('h1', {}), side = h('p', { class: 'side' }), big = h('b', { class: 'count num' }), cap = h('span', { class: 'dim' }), cue = h('p', { class: 'cue' }), next = h('p', { class: 'dim small' }), box = h('div', { class: 'pstage' }), dash = h('div', { class: 'dashes' }), ring = h('div', { class: 'ring' }, big, cap);
  const playBtn = iconBtn('pause', '멈추기', () => pause(!paused), 'huge');
  function pause(v) { paused = v; if (v) hush(); viewer().playing = !v; playBtn.replaceChildren(icon(v ? 'play' : 'pause', 34)); playBtn.setAttribute('aria-label', v ? '계속하기' : '멈추기'); live(); }
  // 잠금화면 표시
  const sideText = (s) => ['', '첫 번째 쪽', '반대쪽'][s.side];
  function live() {
    const s = list[i], n = list[i + 1], now = Date.now(), len = phase === 'ready' ? READY : r.sec;
    syncStretch({ id: 's' + started, start: started, ex: s.e.id, name: s.e.name, detail: paused ? '잠시 멈춤' : sideText(s) || `${i + 1}/${list.length}번째 동작`, done: i, total: list.length, timer: phase === 'ready' ? '준비' : holds(s.e) ? '유지' : '반복', after: '동작 끝',
      ...(!paused && { from: Math.round(now - (len - left) * 1000), end: Math.round(now + left * 1000), ...(phase === 'hold' && { alertTitle: n ? '다음 동작으로 넘어가세요' : '스트레칭 끝!', alertBody: n ? [n.e.name, sideText(n)].filter(Boolean).join(' · ') : r.name }) }) }, S, getEx);
  }
  // 설명은 시간에 맞춰 한 단계씩 넘어간다
  let cueAt = -1;
  function guide() { const how = list[i].e.how, k = phase === 'ready' ? 0 : Math.min(how.length - 1, Math.floor((1 - left / r.sec) * how.length)); if (k !== cueAt) { cueAt = k; cue.textContent = how[k]; if (phase === 'hold') say(how[k]); } }
  const talk = h('button', { class: 'text-btn', 'aria-pressed': String(!!S.settings.voice), onclick: () => { S.settings.voice = !S.settings.voice; save(); talk.setAttribute('aria-pressed', String(S.settings.voice)); talk.textContent = voiceText(); S.settings.voice ? say(cue.textContent) : hush(); } }, voiceText());
  function voiceText() { return S.settings.voice ? '음성 켜짐' : '음성 꺼짐'; }
  function show() {
    const s = list[i]; phase = 'ready'; left = READY; cueAt = -1; say([sideText(s) === '반대쪽' ? '반대쪽' : s.e.name, sideText(s) === '첫 번째 쪽' ? '한쪽 먼저' : ''].filter(Boolean).join('. '));
    box.replaceChildren(stage(s.e)); viewer().canvas.style.transform = s.side === 2 ? 'scaleX(-1)' : ''; viewer().playing = !paused;
    name.textContent = s.e.name; side.textContent = sideText(s);
    next.textContent = list[i + 1] ? `다음: ${list[i + 1].e.name}${list[i + 1].side === 2 ? ' (반대쪽)' : ''}` : '마지막 동작입니다.';
    dash.replaceChildren(...list.map((_, k) => h('span', { class: k === i ? 'on' : k < i ? 'done' : '' }, h('i', {}))));
    guide(); live();
  }
  const credit = () => { if (phase === 'hold' && r.sec - left >= 5) done.push({ ex: list[i].e.id, sec: Math.min(r.sec, r.sec - left) }); };
  function step(d) { if (d > 0) credit(); if (i + d >= list.length) return end(); i = Math.max(0, i + d); show(); }
  function end() { if (over) return; over = true; if (!done.length) return swap('stretch'); const w = logStretch(r.name, started, done); swap(`log/${w.id}/new`); }
  function quit() { if (asking) return; asking = true; const was = paused; pause(true); sheet('스트레칭을 끝낼까요?', (close) => [h('p', { class: 'dim' }, done.length ? `지금까지 한 ${done.length}동작을 기록합니다.` : '아직 끝낸 동작이 없어 기록되지 않습니다.'), h('div', { class: 'row2' }, h('button', { class: 'btn', onclick: () => { close(); end(); } }, '끝내기'), h('button', { class: 'btn primary', onclick: close }, '계속하기'))], { onclose: () => { asking = false; if (!over) pause(was); } }); }
  const tick = () => {
    const now = performance.now(), dt = (now - last) / 1000; last = now; if (paused || over) return;
    left -= dt;
    if (left <= 0) { if (phase === 'ready') { phase = 'hold'; left = r.sec; lastBeep = 0; beep('go'); live(); } else { left = 0; beep('end'); return step(1); } }
    guide();
    const s = Math.ceil(left); if (phase === 'hold' && s <= 3 && s !== lastBeep) { lastBeep = s; beep('tick'); }
    big.textContent = s; cap.textContent = phase === 'ready' ? '준비' : holds(list[i].e) ? '초 유지' : '초 반복'; ring.classList.toggle('ready', phase === 'ready'); css(ring, { '--p': phase === 'ready' ? 0 : 1 - left / r.sec });
  };
  tickers.add(tick); show(); tick();
  // 잠긴 뒤 다음 동작으로 넘어가도 그림이 있도록 미리 만들어 둔다.
  if (!isNative && S.settings.lock) r.items.forEach((x, k) => setTimeout(() => artFor(x), 400 * (k + 1)));
  return { full: true, onleave: () => { tickers.delete(tick); hush(); syncStretch(null, S, getEx); const v = viewer(); v.canvas.style.transform = ''; v.playing = true; v.stop(); }, el: h('main', { class: 'screen play' }, h('header', { class: 'wtop' }, iconBtn('x', '끝내기', quit), h('div', { class: 'wtime' }, r.name), talk), dash, box, h('div', { class: 'pinfo' }, name, side, ring, cue, next), h('div', { class: 'pctl' }, iconBtn('left', '이전 동작', () => step(-1)), playBtn, iconBtn('skip', '다음 동작', () => step(1)))) };
}
