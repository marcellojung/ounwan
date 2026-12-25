import { h, icon, iconBtn, sheet, css } from '../dom.js';
import { S, getEx, save, logStretch } from '../store.js';
import { go, swap, tickers } from '../app.js';
import { EXERCISES, MUSCLE_KO, STRETCH_TOOLS } from '../data/exercises.js';
import { MOTIONS } from '../body/motions.js';
import { viewer } from '../body/stage.js';
import { stage } from './exercise.js';
import { pic, seg } from './common.js';
import { beep } from '../sound.js';
import { ago } from '../calc.js';
import { isNative, syncStretch } from '../native.js';
import { artFor } from '../lockart.js';

const READY = 5, all = EXERCISES.filter((e) => e.group === '스트레칭');
// 가만히 버티는 동작인지, 반복해서 움직이는 동작인지
const holds = (e) => MOTIONS[e.id]?.hold ?? !MOTIONS[e.id];
const steps = (r) => r.items.flatMap((id) => { const e = getEx(id); return e.sides === 2 ? [{ e, side: 1 }, { e, side: 2 }] : [{ e, side: 0 }]; });
const mins = (r) => Math.round((steps(r).length * (r.sec + READY)) / 60);

export function stretch() {
  return h('main', { class: 'screen' }, h('header', { class: 'home-top' }, h('h1', {}, '스트레칭'), h('button', { class: 'text-btn', onclick: () => go('routine/new-stretch') }, '루틴 만들기')),
    h('div', { class: 'cards' }, S.stretches.map((r) => { const last = S.workouts.find((w) => w.kind === 'stretch' && w.title === r.name); return h('article', { class: 'card routine st' },
      h('button', { class: 'card-main', onclick: () => detail(r) }, h('div', { class: 'row' }, h('h3', {}, r.name), h('span', { class: 'dim small' }, `약 ${mins(r)}분${last ? ' · ' + ago(last.start) : ''}`)), h('div', { class: 'pics' }, r.items.slice(0, 5).map((i) => pic(getEx(i), 's')), r.items.length > 5 && h('span', { class: 'dim num' }, `+${r.items.length - 5}`))),
      h('button', { class: 'btn soft', 'aria-label': `${r.name} 시작`, onclick: () => go('play/' + r.id) }, '시작')); })),
    STRETCH_TOOLS.map((t) => [h('div', { class: 'sec-head' }, h('h2', {}, `${t} 동작`)),
    h('div', { class: 'grid' }, all.filter((e) => e.equip === t).map((e) => h('button', { class: 'tile', onclick: () => go('ex/' + e.id) }, pic(e), h('b', {}, e.name), h('span', { class: 'dim small' }, e.main.map((m) => MUSCLE_KO[m]).join(', ')))))]));
}
function detail(r) {
  sheet(r.name, (close) => { const cap = h('p', { class: 'dim' }), box = h('div', {}); const draw = () => { cap.textContent = `약 ${mins(r)}분 · 좌우가 있는 동작은 양쪽을 따로 합니다.`; box.replaceChildren(seg([20, 30, 45, 60].map((v) => [v, `${v}초`]), r.sec, (v) => { r.sec = v; save(); draw(); })); }; draw();
    return [cap, r.note && h('p', { class: 'dim' }, r.note), h('div', { class: 'field' }, '한 동작 시간', box), h('ul', { class: 'plain' }, r.items.map((i) => { const e = getEx(i); return h('li', { class: 'xrow' }, pic(e, 's'), h('b', { class: 'grow' }, e.name), h('span', { class: 'dim small' }, e.sides === 2 ? '좌우' : '')); })),
      h('div', { class: 'row2' }, h('button', { class: 'btn', onclick: () => { close(); go('routine/' + r.id); } }, icon('edit', 20), '수정'), h('button', { class: 'btn primary', onclick: () => { close(); go('play/' + r.id); } }, '시작'))]; });
}

// 따라 하기: 준비 5초 → 유지 → 다음 동작으로 자동으로 넘어간다.
export function play(id) {
  const r = S.stretches.find((x) => x.id === id); if (!r || !r.items.length) { swap('stretch'); return null; }
  const list = steps(r), started = Date.now(), done = [];
  let i = 0, phase = 'ready', left = READY, last = performance.now(), paused = false, asking = false, over = false, lastBeep = 0;
  const name = h('h1', {}), side = h('p', { class: 'side' }), big = h('b', { class: 'count num' }), cap = h('span', { class: 'dim' }), cue = h('p', { class: 'cue' }), next = h('p', { class: 'dim small' }), box = h('div', { class: 'pstage' }), dash = h('div', { class: 'dashes' }), ring = h('div', { class: 'ring' }, big, cap);
  const playBtn = iconBtn('pause', '멈추기', () => pause(!paused), 'huge');
  function pause(v) { paused = v; viewer().playing = !v; playBtn.replaceChildren(icon(v ? 'play' : 'pause', 34)); playBtn.setAttribute('aria-label', v ? '계속하기' : '멈추기'); live(); }
  // 잠금화면 표시
  const sideText = (s) => ['', '첫 번째 쪽', '반대쪽'][s.side];
  function live() {
    const s = list[i], n = list[i + 1], now = Date.now(), len = phase === 'ready' ? READY : r.sec;
    syncStretch({ id: 's' + started, start: started, ex: s.e.id, name: s.e.name, detail: paused ? '잠시 멈춤' : sideText(s) || `${i + 1}/${list.length}번째 동작`, done: i, total: list.length, timer: phase === 'ready' ? '준비' : holds(s.e) ? '유지' : '반복', after: '동작 끝',
      ...(!paused && { from: Math.round(now - (len - left) * 1000), end: Math.round(now + left * 1000), ...(phase === 'hold' && { alertTitle: n ? '다음 동작으로 넘어가세요' : '스트레칭 끝!', alertBody: n ? [n.e.name, sideText(n)].filter(Boolean).join(' · ') : r.name }) }) }, S, getEx);
  }
  function show() {
    const s = list[i]; phase = 'ready'; left = READY;
    box.replaceChildren(stage(s.e)); viewer().canvas.style.transform = s.side === 2 ? 'scaleX(-1)' : ''; viewer().playing = !paused;
    name.textContent = s.e.name; side.textContent = sideText(s); cue.textContent = s.e.how.at(-1);
    next.textContent = list[i + 1] ? `다음: ${list[i + 1].e.name}${list[i + 1].side === 2 ? ' (반대쪽)' : ''}` : '마지막 동작입니다.';
    dash.replaceChildren(...list.map((_, k) => h('span', { class: k === i ? 'on' : k < i ? 'done' : '' }, h('i', {}))));
    live();
  }
  const credit = () => { if (phase === 'hold' && r.sec - left >= 5) done.push({ ex: list[i].e.id, sec: Math.min(r.sec, r.sec - left) }); };
  function step(d) { if (d > 0) credit(); if (i + d >= list.length) return end(); i = Math.max(0, i + d); show(); }
  function end() { if (over) return; over = true; if (!done.length) return swap('stretch'); const w = logStretch(r.name, started, done); swap(`log/${w.id}/new`); }
  function quit() { if (asking) return; asking = true; const was = paused; pause(true); sheet('스트레칭을 끝낼까요?', (close) => [h('p', { class: 'dim' }, done.length ? `지금까지 한 ${done.length}동작을 기록합니다.` : '아직 끝낸 동작이 없어 기록되지 않습니다.'), h('div', { class: 'row2' }, h('button', { class: 'btn', onclick: () => { close(); end(); } }, '끝내기'), h('button', { class: 'btn primary', onclick: close }, '계속하기'))], { onclose: () => { asking = false; if (!over) pause(was); } }); }
  const tick = () => {
    const now = performance.now(), dt = (now - last) / 1000; last = now; if (paused || over) return;
    left -= dt;
    if (left <= 0) { if (phase === 'ready') { phase = 'hold'; left = r.sec; lastBeep = 0; beep('go'); live(); } else { left = 0; beep('end'); return step(1); } }
    const s = Math.ceil(left); if (phase === 'hold' && s <= 3 && s !== lastBeep) { lastBeep = s; beep('tick'); }
    big.textContent = s; cap.textContent = phase === 'ready' ? '준비' : holds(list[i].e) ? '초 유지' : '초 반복'; ring.classList.toggle('ready', phase === 'ready'); css(ring, { '--p': phase === 'ready' ? 0 : 1 - left / r.sec });
  };
  tickers.add(tick); show(); tick();
  // 잠긴 뒤 다음 동작으로 넘어가도 그림이 있도록 미리 만들어 둔다.
  if (!isNative && S.settings.lock) r.items.forEach((x, k) => setTimeout(() => artFor(x), 400 * (k + 1)));
  return { full: true, onleave: () => { tickers.delete(tick); syncStretch(null, S, getEx); const v = viewer(); v.canvas.style.transform = ''; v.playing = true; v.stop(); }, el: h('main', { class: 'screen play' }, h('header', { class: 'wtop' }, iconBtn('x', '끝내기', quit), h('div', { class: 'wtime' }, r.name), h('span', { class: 'icon-btn' })), dash, box, h('div', { class: 'pinfo' }, name, side, ring, cue, next), h('div', { class: 'pctl' }, iconBtn('left', '이전 동작', () => step(-1)), playBtn, iconBtn('skip', '다음 동작', () => step(1)))) };
}
