import { h, icon, sheet, toast } from '../dom.js';
import { S, allExercises, getEx, startWorkout, addItems, save, uid } from '../store.js';
import { go, swap, back } from '../app.js';
import { GROUPS, MUSCLE_KO, STRETCH_TOOLS } from '../data/exercises.js';
import { ZONES, inZone } from '../data/stretches.js';
import { pic, head, chips, lastText } from './common.js';
import { stage } from './exercise.js';
import { viewer } from '../body/stage.js';
import { draft } from './settings.js';

const st = { group: '전체', q: '' };
const HOME = '집에서'; // 기구 없이 하는 운동만 보기
const norm = (s) => s.toLowerCase().replace(/\s/g, '');

// tools가 있으면 운동 부위 대신 스트레칭 도구(맨몸, 폼롤러, 밴드)와 부위(목·어깨, 상체, 하체, 전신)로 나눈다.
function list(groups, onpick, picked, state, tools) {
  const box = h('div', { class: 'xlist' }), bar = h('div', { class: 'sticky' });
  const draw = () => {
    const q = norm(state.q), hit = allExercises().filter((e) => groups.includes(e.group) && (q || state.group === '전체' || (tools ? e.equip === state.group || inZone(e, state.group) : state.group === HOME ? e.home : e.group === state.group)) && (!q || norm(e.name + e.equip + e.group).includes(q)));
    box.replaceChildren(...(hit.length ? hit.map((e) => { const n = picked?.indexOf(e.id) ?? -1; return h('button', { class: `xrow ${n >= 0 ? 'on' : ''}`, 'data-id': e.id, 'aria-pressed': picked ? String(n >= 0) : undefined, onclick: () => { onpick(e); if (picked) draw(); } }, pic(e), h('div', { class: 'grow' }, h('b', {}, e.name), h('span', { class: 'dim small' }, [e.group, e.equip, lastText(e)].filter(Boolean).join(' · '))), picked ? h('i', { class: 'pickmark num' }, n >= 0 ? n + 1 : icon('plus', 18)) : icon('right', 18)); }) : [h('p', { class: 'empty dim' }, `"${state.q}"에 맞는 운동이 없습니다. 아래에서 직접 추가할 수 있어요.`)]));
    bar.querySelector('.chips')?.replaceWith(mkChips());
  };
  const show = (g) => { state.group = g; state.q = ''; bar.querySelector('input').value = ''; draw(); window.scrollTo(0, 0); }, mkChips = () => chips(['전체', ...(tools || [HOME, ...groups])], state.q ? '전체' : state.group, show);
  // 방금 추가한 운동은 목록 맨 위에 보인다. 걸러져 있으면 전체로 바꾸고, 이 목록에 없는 부위면 어디에 넣었는지 알린다.
  const added = (e) => { if (!groups.includes(e.group)) return toast('스트레칭 탭의 "동작 모두 보기"에 넣었습니다.'); draw(); if (!box.querySelector(`[data-id="${e.id}"]`)) show('전체'); window.scrollTo(0, 0); };
  bar.append(h('label', { class: 'search' }, icon('search', 20), h('input', { type: 'search', placeholder: '운동 이름 검색', value: state.q, autocomplete: 'off', oninput: (e) => { state.q = e.target.value; draw(); } })), mkChips());
  draw();
  return [bar, box, h('button', { class: 'btn', onclick: () => custom(groups, added) }, icon('plus', 20), '목록에 없는 운동 직접 추가')];
}
const LIFT = GROUPS.filter((g) => g !== '스트레칭');
export function library() { return h('main', { class: 'screen' }, h('header', { class: 'home-top' }, h('h1', {}, '운동')), list(LIFT, (e) => go('ex/' + e.id), null, st)); }

export function pick(to) {
  const sel = [], own = { group: '전체', q: '' }, isStretch = to === 'stretch';
  if (to !== 'workout' && !draft.key) { swap(isStretch ? 'routine/new-stretch' : 'routine/new'); return null; } // 넣을 루틴이 없으면 루틴부터 만든다
  const put = () => { if (to !== 'workout') { draft.r.items.push(...sel); back('routine/' + draft.key); } else if (S.active) { addItems(sel); back('workout'); } else { startWorkout({ items: sel }); swap('workout'); } };
  const btn = h('button', { class: 'btn primary big', disabled: true, onclick: put }, '운동을 골라 주세요');
  // 마지막으로 고른 운동의 동작을 아래에서 보여 준다.
  const peek = h('div', { class: 'peek', hidden: true });
  const show = (id) => {
    peek.hidden = !id; page.classList.toggle('peeking', !!id); if (!id) { viewer().stop(); peek.replaceChildren(); return; }
    const e = getEx(id);
    peek.replaceChildren(stage(e, { compact: true }), h('div', { class: 'peek-t' }, h('b', {}, e.name), h('span', { class: 'dim small' }, [e.group, e.equip].filter(Boolean).join(' · ')), e.main.length > 0 && h('span', { class: 'm main small' }, e.main.map((m) => MUSCLE_KO[m]).join(', '))));
    // 누른 줄이 미리보기에 가려지면 그만큼 올린다.
    requestAnimationFrame(() => { const row = page.querySelector(`[data-id="${id}"]`)?.getBoundingClientRect(), p = peek.getBoundingClientRect(), hide = row && row.bottom - p.top + 8; if (hide > 0 && p.right > row.left) /* 가로 모드에서는 나란히 있어 가리지 않는다 */ window.scrollBy({ top: hide, behavior: 'smooth' }); });
  };
  const on = (e) => { const i = sel.indexOf(e.id); if (i >= 0) sel.splice(i, 1); else sel.push(e.id); show(sel.at(-1)); btn.disabled = !sel.length; btn.textContent = sel.length ? `${sel.length}개 추가` : '운동을 골라 주세요'; };
  const page = h('main', { class: 'screen has-foot pick split' }, head(isStretch ? '동작 고르기' : '운동 고르기'), list(isStretch ? ['스트레칭'] : [...LIFT, '스트레칭'], on, sel, own, isStretch && [...STRETCH_TOOLS, ...ZONES]), h('footer', { class: 'foot' }, peek, btn));
  return { full: true, onleave: () => viewer().stop(), el: page };
}
// groups = 이 목록에 있는 부위. 스트레칭만 고르는 중이면 스트레칭으로만 만든다.
function custom(groups, done) {
  const only = groups.length === 1, o = { name: '', group: only ? groups[0] : '가슴', type: 'kg' };
  const main = { 가슴: 'chest', 등: 'back', 어깨: 'shoulders', 하체: 'quads', 팔: 'biceps', 코어: 'abs', 유산소: 'quads', 스트레칭: 'lowerBack' };
  sheet('운동 직접 추가', (close) => {
    // 스트레칭은 따라 하기에서 초로만 적으므로 기록 방식을 고정한다
    const fix = () => { t.disabled = o.group === '스트레칭'; t.value = t.disabled ? 'sec' : o.type; }, g = h('select', { disabled: only, onchange: (e) => { o.group = e.target.value; fix(); } }, (only ? groups : GROUPS).map((v) => h('option', { value: v }, v))), t = h('select', { onchange: (e) => { o.type = e.target.value; } }, [['kg', '무게 × 횟수'], ['body', '맨몸 (횟수)'], ['sec', '버티는 시간'], ['cardio', '분 · 거리']].map(([v, l]) => h('option', { value: v }, l))); fix();
    return [h('label', { class: 'field' }, '이름', h('input', { type: 'text', placeholder: '예: 티바 로우', oninput: (e) => { o.name = e.target.value; } })), h('label', { class: 'field' }, '부위', g), h('label', { class: 'field' }, '기록 방식', t),
      h('button', { class: 'btn primary big', onclick: () => { const name = o.name.trim(); if (!name) return toast('운동 이름을 적어 주세요.'); if (allExercises().some((e) => norm(e.name) === norm(name))) return toast('같은 이름의 운동이 이미 있습니다.'); const e = { id: 'c-' + uid(), name, group: o.group, equip: '직접 추가', type: t.value, main: [main[o.group]], sub: [], how: [], avoid: [] }; S.custom.unshift(e); save(); close(); done(e); } }, '추가')];
  });
}
