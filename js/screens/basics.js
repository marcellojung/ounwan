// 엑스레이 기본기: 목록과 한 동작 배우기(바른 자세 → 흔한 실수 → 연습)
import { h, icon, iconBtn, css } from '../dom.js';
import { S, save, getEx } from '../store.js';
import { go, back, swap, tickers } from '../app.js';
import { BASICS } from '../data/basics.js';
import { MUSCLE_KO } from '../data/exercises.js';
import { viewer, cycle } from '../body/stage.js';
import { beep } from '../sound.js';
import { pic, xpic, heatFor, seg } from './common.js';

const doneCount = () => BASICS.filter((b) => S.basics[b.id]).length;
export function basics() {
  const n = doneCount(), next = BASICS.find((b) => !S.basics[b.id]) || BASICS[0];
  return h('main', { class: 'screen' }, h('header', { class: 'home-top' }, h('h1', {}, '엑스레이 기본기')),
    h('p', { class: 'dim' }, '뼈와 근육이 비치는 몸으로 열 가지 움직임을 배웁니다. 이것만 바르게 하면 다른 운동도 자세가 잡힙니다.'),
    h('div', { class: 'prog', role: 'img', 'aria-label': `열 가지 중 ${n}가지 완료` }, BASICS.map((b) => h('i', { class: S.basics[b.id] ? 'on' : '' }))),
    h('button', { class: 'btn primary big', onclick: () => go('lesson/' + next.id) }, icon('play'), n === 0 ? '첫 번째부터 시작' : n < 10 ? `이어서: ${next.name}` : '처음부터 다시 보기'),
    h('div', { class: 'grid' }, BASICS.map((b, i) => h('button', { class: `tile xr ${S.basics[b.id] ? 'ok' : ''}`, onclick: () => go('lesson/' + b.id) }, xpic(b), h('b', {}, `${i + 1}. ${b.name}`), h('span', { class: 'dim small' }, b.main.map((m) => MUSCLE_KO[m]).join(', ')), S.basics[b.id] && h('i', { class: 'okmark', 'aria-label': '완료' }, icon('check', 16))))));
}

const PART_KO = { feet: '발', knees: '무릎', hips: '엉덩이', belly: '배', shoulders: '어깨', head: '목', elbows: '팔', hands: '손' };
const PARTS = [['good', '바른 자세'], ['bad', '흔한 실수'], ['drill', '연습']], ANGLES = [['자동', null], ['앞', 5], ['대각선', 42], ['옆', 88], ['뒤', 178]];
export function lesson(id) {
  const b = BASICS.find((x) => x.id === id); if (!b) { swap('basics'); return null; }
  const v = viewer(), idx = BASICS.indexOf(b), nextB = BASICS[idx + 1];
  let part = 'good', i = 0, right = false, angle = null, drill = null, last = performance.now(), near = false;
  v.speed = 1; v.playing = true; v.canvas.style.transform = ''; v.show('b:' + b.id, heatFor(b)); v.xray = true;
  const bar = h('div', { class: 'dashes' }), tabs = h('div', {}), card = h('div', { class: 'lcard', 'aria-live': 'polite' }), foot = h('div', { class: 'row2 lfoot' }), tag = h('span', { class: 'xtag' }), ang = h('div', { class: 'ctls angles' }), close = h('button', { class: 'howto', onclick: () => { near = !near; aim(list()[i]); } });
  const ray = h('button', { class: 'ctl', 'aria-pressed': 'true', onclick: () => { v.xray = !v.xray; ray.setAttribute('aria-pressed', String(v.xray)); } }, '엑스레이');
  const list = () => (part === 'good' ? b.steps : part === 'bad' ? b.wrong : [b.drill]);
  // 각도 버튼은 한 번만 만든다. 연습하는 중에 바꿔도 세던 횟수가 이어진다.
  const angs = ANGLES.map(([l, y]) => h('button', { class: 'ctl', 'aria-pressed': String(angle === y), onclick: () => { angle = y; angs.forEach((x, k) => x.setAttribute('aria-pressed', String(ANGLES[k][1] === y))); aim(part === 'drill' ? null : list()[i]); } }, l)); ang.append(...angs, h('span', { class: 'grow' }), ray);
  function aim(s) { // 카메라: 각도를 직접 고르면 그 각도를 지킨다
    const [y, p] = s?.view || b.motion.cam, look = part !== 'drill' && s?.look; // 처음에는 늘 몸 전체를 보여 주고, 누르면 그 부위를 크게 본다
    v.glide(...(angle === null ? [y, p] : [angle, 8]), near && look ? look : null);
    v.corner = { l: 112, r: look ? 118 : 0, h: 46 }; close.hidden = !look; close.textContent = near ? '몸 전체 보기' : `${PART_KO[look]} 크게 보기`; close.setAttribute('aria-pressed', String(near));
  }
  function show(p = part, n = 0) {
    if (p !== part) { part = p; right = false; } i = n; drill = null; near = false; v.playing = true; v.canvas.style.transform = ''; // 연습하다 옮기면 멈춰 두거나 좌우를 뒤집은 그림을 되돌린다
    const s = list()[i], bad = part === 'bad' && !right;
    v.swap(part === 'bad' && !right ? `b:${b.id}:${i}` : `b:${b.id}`, bad); v.at = part === 'good' ? s.at ?? null : null; v.marks = part === 'drill' ? 'spine' : s.mark; aim(part === 'drill' ? null : s);
    tag.className = `xtag ${bad ? 'bad' : ''}`; tag.textContent = bad ? '틀린 자세' : '바른 자세';
    draw(s);
  }
  function draw(s) {
    tabs.replaceChildren(seg(PARTS, part, (p) => show(p, 0)));
    bar.replaceChildren(...list().map((_, k) => h('button', { class: k === i ? 'on' : k < i ? 'done' : '', 'aria-label': `${k + 1}번째`, onclick: () => show(part, k) }, h('i', {}))));
    if (part === 'good') card.replaceChildren(h('p', { class: 'lstep' }, h('b', { class: 'num' }, i + 1), h('span', {}, s.t)));
    if (part === 'bad') card.replaceChildren(h('h2', {}, s.n), h('p', { class: 'dim' }, s.t), h('p', { class: 'fix' }, icon('check', 20), h('span', {}, s.fix)), seg([[false, '틀린 자세'], [true, '바른 자세']], right, (x) => { right = x; show('bad', i); }));
    if (part === 'drill') drillCard();
    const end = i >= list().length - 1;
    foot.replaceChildren(...(part === 'drill' ? [] : [h('button', { class: 'btn', disabled: part === 'good' && !i, onclick: () => (i ? show(part, i - 1) : show('good', b.steps.length - 1)) }, '이전'), h('button', { class: 'btn primary', onclick: () => step() }, !end ? '다음' : part === 'good' ? '흔한 실수 보기' : '연습하기')]));
  }
  function step() { if (part === 'bad') right = false; if (i < list().length - 1) show(part, i + 1); else show(part === 'good' ? 'bad' : 'drill', 0); }

  // 연습: 화면 속 몸과 같은 빠르기로 횟수를 센다
  function drillCard() {
    const d = b.drill, sides = d.sides || 1, big = h('b', { class: 'count num' }, d.reps ? '0' : d.sec), cap = h('span', { class: 'dim' }, d.reps ? `/ ${d.reps}회` : '초'), ring = h('div', { class: 'ring' }, big, cap), side = h('p', { class: 'side' }, ''), what = d.reps ? `${d.reps}회` : `${d.sec}초`;
    const start = h('button', { class: 'btn primary big', onclick: () => { drill = { ready: 3, t: 0, n: 0, side: 1, lastTick: 4 }; v.time = 0; v.playing = false; start.hidden = true; } }, icon('play'), `${sides > 1 ? '한쪽에 ' : ''}${what} 따라 하기`);
    const finish = () => { drill = null; v.playing = true; beep('end'); S.basics[b.id] = Date.now(); save(); big.textContent = '완료'; ring.classList.add('fin'); cap.textContent = ''; side.textContent = ''; start.hidden = true;
      card.append(h('div', { class: 'row2' }, h('button', { class: 'btn', onclick: () => show('drill', 0) }, '한 번 더'), nextB ? h('button', { class: 'btn primary', onclick: () => swap('lesson/' + nextB.id) }, `다음: ${nextB.name}`) : h('button', { class: 'btn primary', onclick: () => back('basics') }, '목록으로'))); };
    card.replaceChildren(h('div', { class: 'drill' }, side, ring, start), h('p', { class: 'dim small' }, '이 움직임을 쓰는 운동'), h('div', { class: 'chips use' }, b.ex.slice(0, 6).map((e) => h('button', { class: 'usechip', onclick: () => go('ex/' + e) }, pic(getEx(e), 's'), getEx(e).name))));
    card.tick = (dt) => {
      if (!drill) return;
      if (drill.ready > 0) { drill.ready -= dt; const s = Math.ceil(drill.ready); big.textContent = Math.max(1, s); cap.textContent = '준비'; if (s !== drill.lastTick && s > 0) { drill.lastTick = s; beep('tick'); } side.textContent = sides > 1 ? (drill.side === 1 ? '첫 번째 쪽' : '반대쪽') : ''; v.canvas.style.transform = drill.side === 2 ? 'scaleX(-1)' : ''; if (drill.ready <= 0) { v.time = 0; v.playing = true; drill.t = 0; beep('go'); } return; }
      drill.t += dt; const per = d.reps ? cycle(v.m) : 1, n = Math.floor(drill.t / per), goal = d.reps || d.sec; css(ring, { '--p': Math.min(1, drill.t / (goal * per)) });
      big.textContent = d.reps ? Math.min(goal, n) : Math.max(0, goal - n); cap.textContent = d.reps ? `/ ${goal}회` : '초';
      if (n !== drill.n) { drill.n = n; if (d.reps && n < goal) beep('tick'); }
      if (n >= goal) { if (drill.side < sides) { drill.side++; drill.ready = 3; drill.lastTick = 4; drill.t = drill.n = 0; v.playing = false; beep('end'); } else { v.canvas.style.transform = ''; finish(); } }
    };
  }
  const tick = () => { const now = performance.now(), dt = Math.min(1.5, (now - last) / 1000); last = now; if (part === 'drill') card.tick?.(dt); };
  tickers.add(tick); show();
  const stageBox = v.r ? h('div', { class: 'stage lstage' }, v.canvas, tag, close) : h('div', { class: 'stage none' }, h('p', { class: 'dim' }, '이 기기에서는 3D를 표시할 수 없습니다.'));
  return { full: true, onleave: () => { tickers.delete(tick); v.canvas.style.transform = ''; v.playing = true; v.xray = false; v.marks = ''; v.at = null; v.stop(); }, el: h('main', { class: 'screen lesson split' },
    h('header', { class: 'top' }, iconBtn('left', '뒤로', () => back('basics')), h('div', { class: 'top-t center' }, h('h1', {}, b.name), h('p', { class: 'dim small' }, `${idx + 1} / ${BASICS.length}`)), h('span', { class: 'icon-btn' })),
    stageBox, ang, tabs, bar, card, foot) };
}
