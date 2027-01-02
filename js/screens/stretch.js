import { h, fill, keepFocus, icon, iconBtn, sheet, confirmSheet, toast, css } from '../dom.js';
import { S, getEx, allExercises, save, logStretch, uid, getPoint, setPoint } from '../store.js';
import { go, swap, refresh, tickers } from '../app.js';
import { EXERCISES, MUSCLE_KO, STRETCH_TOOLS } from '../data/exercises.js';
import { AREAS, ZONES, inZone, routineIn } from '../data/stretches.js';
import { MOTIONS } from '../body/motions.js';
import { viewer } from '../body/stage.js';
import { stage } from './exercise.js';
import { pic, seg, chips, stepper } from './common.js';
import { say, hush, talking, preload, secs, voiceNow, voiceOn } from '../voice.js';
import { pickSheet } from './voicepick.js';
import { musicPart } from './musicpick.js';
import { setQuiet } from '../quiet.js';
import { hold as holdMusic, onTrack } from '../music.js';
import { SAY, intro, cues } from '../coach.js';
import { beep } from '../sound.js';
import { ago, quickPlan, startOfDay } from '../calc.js';
import { isNative, syncStretch } from '../native.js';
import { artFor } from '../lockart.js';

const gap = () => Math.min(60, Math.max(3, Math.round(S.settings.gap) || 5)); // 인터벌: 동작 사이 쉬는 시간(초)
const all = EXERCISES.filter((e) => e.group === '스트레칭');
// 가만히 버티는 동작인지, 반복해서 움직이는 동작인지
const holds = (e) => MOTIONS[e.id]?.hold ?? !MOTIONS[e.id];
const lost = (e) => e.group === '기타'; // 목록에서 지운 동작. 따라 할 자세도 기록할 이름도 없어 건너뛴다
const steps = (r) => r.items.map((id) => getEx(id)).filter((e) => !lost(e)).flatMap((e) => (e.sides === 2 ? [{ e, side: 1 }, { e, side: 2 }] : [{ e, side: 0 }]));
// 멈춘 곳. 12시간 안이고 그사이 루틴의 동작을 바꾸지 않았을 때만 이어 할 수 있다.
const find = (id) => (id === 'quick' ? S.quick : S.stretches.find((x) => x.id === id)), order = (list) => list.map((s) => s.e.id + s.side).join(), mark = (w) => JSON.stringify([w.title, w.items]);
export function stopped() {
  const p = getPoint(), r = p && find(p.id), list = r ? steps(r) : [], past = Date.now() - p?.at; if (!list[p?.i] || !(past >= 0 && past < 12 * 3600000) || order(list) !== p.order || !Array.isArray(p.done)) return null;
  return { ...p, name: r.name, where: `${list.length}동작 중 ${p.i + 1}번째 "${list[p.i].e.name}"부터` };
}
// 하다 만 루틴이면 이어 할지 묻는다. play/는 멈춘 곳이 있으면 거기서 시작한다.
function begin(r) {
  const p = stopped(), run = () => go('play/' + r.id); if (p?.id !== r.id) return run();
  confirmSheet('멈춘 곳부터 이어 할까요?', `${p.where} 할 수 있습니다.`, '이어 하기', run, { no: '처음부터', onno: () => { setPoint(null); run(); } });
}
function rest() {
  const p = stopped(); return p && h('section', { class: 'note' }, h('b', {}, `하던 스트레칭: ${p.name}`), h('p', { class: 'dim' }, `${p.where} 이어 할 수 있습니다.`), h('div', { class: 'row2' }, h('button', { class: 'btn', onclick: () => { setPoint(null); refresh(); } }, '그만하기'), h('button', { class: 'btn primary', onclick: () => go('play/' + p.id) }, '이어 하기')));
}
// 도구와 부위를 따로 골라 겹쳐서 거른다. 루틴과 동작 목록에 함께 쓴다.
let tool = '전체', zone = '전체', areas = new Set(), long = 10, kit = '맨몸';
const onFloor = (id) => { const m = MOTIONS[id]; return (m.loop?.[0] || m.B).p[1] < 0.7 ? 1 : 0; };
const span = (r) => { const s = steps(r).length * (r.sec + gap()); return !s ? '할 동작 없음' : s < 60 ? `약 ${s}초` : `약 ${Math.round(s / 60)}분`; };
// 동작 시간과 인터벌 조절. 고칠 때마다 on을 부른다.
const times = (sec, setSec, on) => [
  h('div', { class: 'set' }, h('div', { class: 'grow' }, h('b', {}, '동작 시간'), h('p', { class: 'dim small' }, '한 동작을 유지하거나 반복하는 시간')), stepper('동작 시간', sec, 10, 180, (v) => { setSec(v); save(); on(); })),
  h('div', { class: 'set' }, h('div', { class: 'grow' }, h('b', {}, '인터벌'), h('p', { class: 'dim small' }, '동작 사이에 쉬는 시간. 모든 루틴에 적용됩니다.')), stepper('인터벌', gap(), 3, 60, (v) => { S.settings.gap = v; save(); on(); }))];

export function stretch() {
  return h('main', { class: 'screen' }, h('header', { class: 'home-top st' }, h('h1', {}, '스트레칭'), h('button', { class: 'btn soft', onclick: () => go('routine/new-stretch') }, icon('plus', 20), '루틴 만들기')),
    rest(), quick(), browse());
}
const card = (r) => { const last = S.workouts.find((w) => w.kind === 'stretch' && w.title === r.name); return h('article', { class: 'card routine st' },
  h('button', { class: 'card-main', onclick: () => detail(r) }, h('div', { class: 'row' }, h('h3', {}, r.name), h('span', { class: 'dim small' }, `${span(r)}${last ? ' · ' + ago(last.start) : ''}`)), h('div', { class: 'pics' }, r.items.slice(0, 5).map((i) => pic(getEx(i), 's')), r.items.length > 5 && h('span', { class: 'dim num' }, `+${r.items.length - 5}`))),
  h('button', { class: 'btn soft', 'aria-label': `${r.name} 시작`, disabled: !steps(r).length, onclick: () => begin(r) }, '시작')); };
// 부위만 고르면 바로 시작한다. 덜 해 본 동작부터 시간에 맞게 고른다.
function quick() {
  const box = h('section', { class: 'card quick' });
  const draw = () => {
    const can = all.filter((e) => e.equip === kit), has = (a) => can.some((e) => e.area === a); for (const a of [...areas]) if (!has(a)) areas.delete(a); // 그 도구로 할 동작이 없는 부위는 고를 수 없다
    const r = quickPlan(can, [...areas], long, S.settings.quick, gap(), S.workouts);
    r.items.sort((x, y) => onFloor(x) - onFloor(y)); // 섰다 누웠다 하지 않게 서서 하는 동작부터
    fill(box, h('h2', {}, '어디가 뻐근한가요?'),
      seg(STRETCH_TOOLS.map((t) => [t, t]), kit, (v) => { kit = v; draw(); }),
      h('div', { class: 'wrapchips' }, AREAS.map((a) => h('button', { class: `chip ${areas.has(a) ? 'on' : ''}`, disabled: !has(a), 'aria-pressed': String(areas.has(a)), onclick: () => { areas.has(a) ? areas.delete(a) : areas.add(a); draw(); } }, a))),
      seg([[5, '5분'], [10, '10분'], [15, '15분']], long, (v) => { long = v; draw(); }),
      h('div', { class: 'timeline' }, h('span', { class: 'dim small num' }, `동작 ${S.settings.quick}초 · 인터벌 ${gap()}초`), h('button', { class: 'text-btn', onclick: () => sheet('시간 조절', () => times(S.settings.quick, (v) => { S.settings.quick = v; }, draw)) }, '시간 조절')),
      areas.size ? h('div', { class: 'pics' }, r.items.slice(0, 5).map((i) => pic(getEx(i), 's')), r.items.length > 5 && h('span', { class: 'dim num' }, `+${r.items.length - 5}`)) : null,
      h('button', { class: 'btn primary big', disabled: !r.items.length, onclick: () => { S.quick = { id: 'quick', name: [...areas].slice(0, 2).join(', ') + (areas.size > 2 ? ' 외' : '') + (kit === '맨몸' ? '' : ` ${kit}로`) + ' 풀기', ...r }; save(); if (getPoint()?.id === 'quick') setPoint(null); go('play/quick'); } }, icon('play'), !areas.size ? '부위를 골라 주세요' : r.items.length ? `${r.items.length}동작 따라 하기` : '동작 시간을 줄여 주세요'));
  };
  draw(); return box;
}
function browse() {
  const box = h('div', { class: 'browse' }), bars = h('div', { class: 'filters' });
  const bar = (label, opts, val, on) => { const c = chips(['전체', ...opts], val, on); c.setAttribute('role', 'group'); c.setAttribute('aria-label', label); return h('div', { class: 'filter' }, h('span', { class: 'dim small', 'aria-hidden': 'true' }, label), c); };
  const draw = () => {
    const at = [...bars.querySelectorAll('.chips')].map((c) => c.scrollLeft);
    keepFocus(bars, () => fill(bars, bar('도구', STRETCH_TOOLS, tool, (v) => { tool = v; draw(); }), bar('부위', ZONES, zone, (v) => { zone = v; draw(); })));
    bars.querySelectorAll('.chips').forEach((c, i) => { c.scrollLeft = at[i] || 0; });
    const list = allExercises().filter((e) => e.group === '스트레칭' && (tool === '전체' || e.equip === tool) && (zone === '전체' || inZone(e, zone)));
    const uses = (r) => { const l = r.items.map(getEx); return (tool === '전체' || (tool === '맨몸' ? l.length > 0 && l.every((e) => e.equip === tool) : l.some((e) => e.equip === tool))) && (zone === '전체' || routineIn(l, zone)); }, mine = S.stretches.filter(uses);
    fill(box, h('div', { class: 'sec-head' }, h('h2', {}, '루틴'), h('span', { class: 'dim small num' }, `${mine.length}개`)), mine.length ? h('div', { class: 'cards' }, mine.map(card)) : h('p', { class: 'dim' }, '여기에 맞는 루틴이 없습니다. 아래 동작으로 루틴을 만들 수 있습니다.'),
      h('div', { class: 'sec-head' }, h('h2', {}, '동작 모두 보기'), h('span', { class: 'dim small num' }, `${list.length}개`)),
      h('div', { class: 'grid' }, list.map((e) => h('button', { class: 'tile', onclick: () => go('ex/' + e.id) }, pic(e), h('b', {}, e.name), h('span', { class: 'dim small' }, [e.equip !== '맨몸' && e.equip, e.area && e.main.map((m) => MUSCLE_KO[m]).join(', ')].filter(Boolean).join(' · '))))));
  };
  draw(); return [bars, box];
}
function detail(r) {
  const was = [r.sec, gap()].join();
  sheet(r.name, (close) => { const cap = h('p', { class: 'dim' }); const draw = () => { cap.textContent = `${span(r)} · 좌우가 있는 동작은 양쪽을 따로 합니다.`; }; draw();
    return [cap, r.note && h('p', { class: 'dim' }, r.note), times(r.sec, (v) => { r.sec = v; }, draw), h('ul', { class: 'plain' }, r.items.map((i) => { const e = getEx(i); return h('li', { class: 'xrow' }, pic(e, 's'), h('b', { class: 'grow' }, e.name), h('span', { class: 'dim small' }, lost(e) ? '건너뜁니다' : e.sides === 2 ? '좌우' : '')); })),
      h('div', { class: 'row2' }, h('button', { class: 'btn', onclick: () => { close(); go('routine/' + r.id); } }, icon('edit', 20), '수정'), h('button', { class: 'btn primary', disabled: !steps(r).length, onclick: () => { close(); begin(r); } }, '시작'))]; }, { onclose: () => { if ([r.sec, gap()].join() !== was) refresh(); } }); // 목록과 빠른 시작에도 바뀐 시간을 보인다
}

// 따라 하기: 인터벌(준비) → 유지 → 다음 동작으로 자동으로 넘어간다.
export function play(id) {
  const r = find(id); if (!r || !steps(r).length) { swap('stretch'); return null; }
  // p = 멈춘 곳, on = 같은 날이고 그때 남긴 기록이 그대로면 그 기록에 잇는다. 아니면 새 기록으로 남긴다
  const at = stopped(), p = at?.id === id ? at : null, on = p && startOfDay(p.started) === startOfDay(Date.now()) && S.active?.editId !== p.key && (!p.done.length || S.workouts.some((w) => w.id === p.key && mark(w) === p.mark));
  const list = steps(r), key = on ? p.key : uid(), started = on ? p.started : Date.now(), done = on ? p.done : [];
  let i = p ? p.i : 0, phase = 'ready', want = gap(), gone = 0, len = want, left = len, spent = on ? p.spent : 0, noted = on ? p.mark : null, last = performance.now(), paused = false, asking = false, over = false, lastBeep = 0;
  const name = h('h1', {}), side = h('p', { class: 'side' }), big = h('b', { class: 'count num' }), cap = h('span', { class: 'dim' }), cue = h('p', { class: 'cue' }), next = h('p', { class: 'dim small' }), box = h('div', { class: 'pstage' }), dash = h('div', { class: 'dashes' }), ring = h('div', { class: 'ring' }, big, cap);
  const playBtn = iconBtn('pause', '멈추기', () => pause(!paused), 'huge');
  // want = 정한 시간, gone = 지난 시간. 정한 시간을 줄였다 되돌려도 남은 시간이 맞는다. spent = 지금까지 타이머가 간 시간(초). 멈춰 두거나 폰이 잠든 시간은 들어가지 않는다
  const fit = () => { len = Math.max(want, gone + 1); left = len - gone; };
  const begin = (p, s) => { phase = p; want = s; gone = 0; fit(); };
  function pause(v) { holdMusic(v); if (!v && paused) last = performance.now(); paused = v; if (v) hush(); if (!v && line) say(line); viewer().playing = !v; playBtn.replaceChildren(icon(v ? 'play' : 'pause', 34)); playBtn.setAttribute('aria-label', v ? '계속하기' : '멈추기'); live(); }
  // 잠금화면 표시
  const sideText = (s) => ['', '첫 번째 쪽', '반대쪽'][s.side];
  function live() {
    const s = list[i], n = list[i + 1], now = Date.now();
    syncStretch({ id: 's' + started, start: started, ex: s.e.id, name: s.e.name, detail: paused ? `잠시 멈춤 · ${Math.ceil(left)}초 남음` : sideText(s) || `${i + 1}/${list.length}번째 동작`, done: i, total: list.length, timer: phase === 'ready' ? '준비' : holds(s.e) ? '유지' : '반복', after: '동작 끝',
      ...(paused && { held: { len, left } }), ...(!paused && { from: Math.round(now - (len - left) * 1000), end: Math.round(now + left * 1000), ...(phase === 'hold' && { alertTitle: n ? '다음 동작으로 넘어가세요' : '스트레칭 끝!', alertBody: n ? [n.e.name, sideText(n)].filter(Boolean).join(' · ') : r.name }) }) }, S, getEx);
  }
  // 화면 글은 시간에 맞춰 한 단계씩 넘어간다. 말은 앞말이 끝나기를 기다리되, 준비 때 하던 말이 길어져도 실제로 늘리는 마지막 설명은 제때 한다.
  // line = 방금 한 말(다시 켜거나 이어 할 때 되풀이한다. 준비 때 하는 말은 배열), told = 그 말을 정할 때의 인터벌. 준비 때 말한 설명은 동작할 때 건너뛴다.
  let plan = [], texts = [], line = null, told = 0; const said = new Set(); // said = 이 동작에서 이미 했거나 때를 놓친 말
  const hello = () => { const s = list[i], o = { side: s.side, first: !i, last: i + (s.side ? 2 : 1) >= list.length, gap: told = gap() }; line = intro(s.e, o); if (secs(line) > told + 2) line = intro(s.e, { ...o, brief: true }); }; // 말이 길면 첫 자세 설명이 밀려난다
  const setPlan = () => { plan = cues(list[i].e, { side: list[i].side, sec: r.sec, hold: holds(list[i].e), gap: told }).filter((c) => c.at >= gone || (c.step && !said.has(c.say))).filter((c) => !c.show || !said.has(c.say)); texts = plan.filter((c) => c.show); };
  function guide() {
    if (phase !== 'hold') return; const t = gone; let c;
    while (texts[0]?.at <= t) cue.textContent = texts.shift().show;
    while ((c = plan[0]) && (c.step ? plan[1]?.step && t >= plan[1].at : t - c.at > (c.show ? 6 : c.say === SAY.ten ? 0.9 : 2))) said.add(plan.shift().say); // 남은 시간은 1초만 늦어도 틀린 말이 된다
    if (!c || t < c.at || (!c.step && left < 3) || (talking() && !(Array.isArray(line) && t >= 4 && c.step && !plan.some((x, k) => k && x.step)))) return;
    plan.shift(); said.add(c.say); line = c.show ? c.say : null; say(c.say); // 남은 시간을 알리는 말은 되풀이하지 않는다
  }
  const timeBtn = h('button', { class: 'timebtn', onclick: () => { if (asking) return; asking = true; const was = paused; pause(true); sheet('시간 조절', (close) => [...times(r.sec, (v) => { r.sec = v; if (id === 'quick') S.settings.quick = v; if (phase === 'hold') retime(v); }, () => { if (phase === 'ready') retime(gap()); drawTime(); }), h('button', { class: 'btn primary big', onclick: close }, was ? '확인' : '이어서 하기')], { onclose: () => { asking = false; if (!over) pause(was); } }); } });
  const drawTime = () => { timeBtn.replaceChildren('동작 ', h('span', { class: 'num' }, `${r.sec}초`), ' · 인터벌 ', h('span', { class: 'num' }, `${gap()}초`), ' 조절'); }, voiceBtn = h('button', { class: 'timebtn', onclick: () => { if (asking) return; asking = true; const was = paused; pause(true); holdMusic(false); pickSheet(drawTalk, { live: true, top: (after) => musicPart('stretch', after), onclose: () => { asking = false; onTrack(null); if (over) return; hush(); if (S.settings.voice) load(); if (phase === 'ready') hello(); pause(was); } }); } }), info = h('div', { class: 'pinfo' }, name, side, ring, cue, next, h('div', { class: 'timebtns' }, timeBtn, voiceBtn));
  // 지금 하고 있는 동작에도 바로 적용한다. 이미 지난 시간은 그대로 둔다.
  function retime(s) {
    if (s === want) return; want = s; fit(); if (phase === 'hold') setPlan(); else hello(); paint();
  }
  const talk = h('button', { class: 'text-btn', 'aria-pressed': String(voiceOn()), onclick: () => { if (S.settings.quiet) { setQuiet(false); S.settings.voice = true; } else S.settings.voice = !S.settings.voice; save(); drawTalk(); if (S.settings.voice) { load(); if (!paused) say(line); } else hush(); } }, voiceText());
  function voiceText() { return voiceOn() ? '음성 켜짐' : '음성 꺼짐'; }
  // 따라 하는 도중에 목소리를 바꾼다. 닫으면 하던 말을 새 목소리로 다시 한다.
  function drawTalk() { talk.setAttribute('aria-pressed', String(voiceOn())); talk.textContent = voiceText(); voiceBtn.textContent = '목소리 · 음악'; voiceBtn.setAttribute('aria-label', `목소리와 음악 바꾸기, 목소리는 지금은 ${voiceOn() ? voiceNow()?.name || '없음' : '꺼짐'}`); }
  function show() {
    const s = list[i]; begin('ready', gap()); said.clear(); cue.textContent = s.e.how.slice(0, -1).join(' '); hello(); if (paused) hush(); else say(line);
    box.replaceChildren(stage(s.e)); viewer().canvas.style.transform = s.side === 2 ? 'scaleX(-1)' : ''; viewer().playing = !paused;
    name.textContent = s.e.name; side.textContent = sideText(s); info.scrollTop = 0; // 글을 넘겨 둔 채 다음 동작으로 가도 이름부터 보인다
    next.textContent = list[i + 1] ? `다음: ${list[i + 1].e.name}${list[i + 1].side === 2 ? ' (반대쪽)' : ''}` : '마지막 동작입니다.';
    dash.replaceChildren(...list.map((_, k) => h('span', { class: k === i ? 'on' : k < i ? 'done' : '' }, h('i', {}))));
    drawTime(); paint(); live(); keep();
  }
  const log = (going) => { const w = logStretch(key, r.name, started, done, Math.round(started + spent * 1000), going); noted = mark(w); return w; };
  // 이어 할 곳을 남긴다. 하던 동작은 처음부터 다시 하므로 동작이 바뀔 때와 나갈 때만 적으면 된다. noted = 지금까지 남긴 기록의 내용
  const keep = () => { if (i || done.length) setPoint({ id, order: order(list), i, done, key, started, spent, mark: noted, at: Date.now() }); else drop(); }, drop = () => { if (getPoint()?.id === id) setPoint(null); };
  const credit = () => { if (phase === 'hold' && gone >= 5) { done.push({ ex: list[i].e.id, sec: Math.min(len, gone) }); log(true); } };
  function step(d) { if (d > 0) credit(); if (i + d >= list.length) return end(true); i = Math.max(0, i + d); show(); }
  function end(full) { if (over) return; over = true; drop(); if (!done.length) return swap('stretch'); swap(`log/${log().id}/new`); if (full) say(SAY.done); }
  // 끝내기를 누르지 않고 뒤로 가기 등으로 나가도 끝낸 동작과 이어 할 곳은 남긴다.
  function leave() { if (over) return; over = true; if (done.length) { log(); toast(`끝낸 ${done.length}동작을 기록했습니다. 이어 할 수 있습니다.`); } keep(); }
  function quit() { if (asking) return; asking = true; const was = paused; pause(true); sheet('스트레칭을 끝낼까요?', (close) => [h('p', { class: 'dim' }, done.length ? `지금까지 한 ${done.length}동작을 기록합니다.` : '아직 끝낸 동작이 없어 기록되지 않습니다.'), h('div', { class: 'row2' }, h('button', { class: 'btn', onclick: () => { close(); end(); } }, '끝내기'), h('button', { class: 'btn primary', onclick: close }, '계속하기')), (i > 0 || done.length > 0) && h('button', { class: 'text-btn', onclick: () => { leave(); swap('stretch'); } }, '나중에 이어 하기')], { onclose: () => { asking = false; if (!over) pause(was); } }); }
  const tick = () => {
    const now = performance.now(), dt = (now - last) / 1000; last = now; if (paused || over) return;
    spent += Math.min(dt, left); gone += dt; left = len - gone;
    if (left <= 0) { if (phase === 'ready') { begin('hold', r.sec); setPlan(); lastBeep = 0; beep('go'); live(); } else { left = 0; gone = len; beep('end'); return step(1); } }
    guide();
    const s = Math.ceil(left); if (phase === 'hold' && s <= 3 && s !== lastBeep) { lastBeep = s; beep('tick'); }
    paint();
  };
  const paint = () => {
    const s = Math.ceil(left); big.textContent = s; cap.textContent = phase === 'ready' ? (i ? '인터벌' : '준비') : holds(list[i].e) ? '초 유지' : '초 반복'; ring.classList.toggle('ready', phase === 'ready'); css(ring, { '--p': phase === 'ready' ? 0 : 1 - left / len });
  };
  // 이 루틴에서 쓸 음성을 미리 받는다
  const load = () => preload(list.flatMap((s, k) => [...intro(s.e, { side: s.side, first: !k, last: false, gap: gap() }), ...cues(s.e, { side: s.side, sec: r.sec, hold: holds(s.e), gap: gap() }).map((c) => c.say)]).concat(SAY.last, SAY.done));
  load(); drawTalk(); tickers.add(tick); show(); tick();
  // 잠긴 뒤 다음 동작으로 넘어가도 그림이 있도록 미리 만들어 둔다.
  if (!isNative && S.settings.lockCard) r.items.forEach((x, k) => setTimeout(() => artFor(x), 400 * (k + 1)));
  return { full: true, onleave: () => { leave(); tickers.delete(tick); hush(); syncStretch(null, S, getEx); const v = viewer(); v.canvas.style.transform = ''; v.playing = true; v.stop(); }, el: h('main', { class: 'screen play' }, h('header', { class: 'wtop' }, iconBtn('x', '끝내기', quit), h('div', { class: 'wtime' }, r.name), talk), dash, box, info, h('div', { class: 'pctl' }, iconBtn('left', '이전 동작', () => step(-1)), playBtn, iconBtn('skip', '다음 동작', () => step(1)))) };
}
