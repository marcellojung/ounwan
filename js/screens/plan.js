// 내 계획(목표 → 주간 운동·칼로리)과 근육 회복
import { h, fill, icon, toast, sheet } from '../dom.js';
import { go } from '../app.js';
import { S, getEx, save } from '../store.js';
import { num, fmtDay, DAY } from '../calc.js';
import { GOALS, ACTIVITY, PICK_DAYS, nutrition, weekPlan, recovery } from '../health.js';
import { MUSCLE_KO } from '../data/exercises.js';
import { head, seg, pic, maps } from './common.js';
import { begin } from './home.js';

const WD = ['월', '화', '수', '목', '금', '토', '일'];
export function plan() {
  // 둘러보거나 내 몸 정보만 적어서는 요일을 정하지 않는다. 요일을 고르거나 "이 계획으로 하기"를 누르면 그때부터 내 계획이고, 주간 목표도 그 요일을 따른다.
  let chosen = !!S.plan?.days?.length;
  const p = { goal: 'gain', activity: 1.375, ...S.plan, days: chosen ? S.plan.days : [...PICK_DAYS[3]] }, ask = !chosen && h('button', { class: 'btn primary big', onclick: () => { chosen = true; keep(); toast('계획을 정했습니다. 홈에서 차례대로 권해 드립니다.'); } }, '이 계획으로 하기');
  const goal = h('div', {}), sex = h('div', {}), days = h('div', { class: 'wdays' }), out = h('section', {}), food = h('section', {});
  // 고친 것에 딸린 곳만 다시 그린다. 적는 칸까지 새로 만들면 다음 칸으로 넘어가던 초점이 사라진다.
  const keep = (draw) => { S.plan = { ...p, days: chosen ? p.days : [] }; if (chosen && ask) ask.remove(); save(); draw?.(); drawFood(); };
  const field = (k, label, unit, get, set, lo, hi) => h('label', { class: 'field' }, label, h('span', { class: 'unit wide' }, h('input', { class: 'num', inputmode: 'decimal', value: get() || '', placeholder: '–', 'aria-label': `${label} (${unit})`, onchange: (e) => { const v = num(e.target.value), bad = v && (v < lo || v > hi); if (bad) toast(`${lo}에서 ${hi} 사이로 적어 주세요.`); else set(v); e.target.value = get() || ''; if (!bad) keep(); } }), unit));
  const drawGoal = () => goal.replaceChildren(seg(GOALS, p.goal, (v) => { p.goal = v; keep(drawGoal); })), drawSex = () => sex.replaceChildren(seg([['m', '남성'], ['f', '여성']], p.sex, (v) => { p.sex = v; keep(drawSex); }));
  // 요일마다 할 루틴 고르기. 고르지 않은 요일은 앱이 정한다.
  const pickDay = (s) => sheet(`${WD[s.day]}요일에 할 루틴`, (close) => {
    const one = (id, name, about) => { const on = (s.own || '') === id; return h('button', { 'aria-pressed': String(on), onclick: () => { p.own = { ...p.own }; if (id) p.own[s.day] = id; else delete p.own[s.day]; chosen = true; close(); keep(drawDays); } }, h('span', { class: 'grow' }, h('b', {}, name), h('span', { class: 'dim small' }, about)), on && icon('check')); };
    return h('div', { class: 'menu picks' }, S.routines.filter((r) => r.items.length).map((r) => one(r.id, r.name, `${r.items.length}종목`)), one('', '앱에 맡기기', '운동하는 날 수에 맞춰 부위를 나눕니다.'), h('button', { onclick: () => { close(); go('routine/new'); } }, icon('plus'), '새 루틴 만들기'));
  });
  function drawDays() {
    days.replaceChildren(...WD.map((d, i) => h('button', { class: p.days.includes(i) ? 'on' : '', 'aria-pressed': String(p.days.includes(i)), onclick: () => { p.days = p.days.includes(i) ? p.days.filter((x) => x !== i) : [...p.days, i].sort(); chosen = true; keep(drawDays); } }, d)));
    const w = weekPlan(p, S.routines, S.workouts, getEx);
    fill(out, h('h2', {}, w ? `주 ${w.list.length}일 계획` : '주간 계획'), w ? h('div', { class: 'cards' }, w.list.map((s) => h('article', { class: `card routine ${s.did ? 'didit' : ''}` }, h('b', { class: 'wd' }, WD[s.day]), h('div', { class: 'card-main' }, h('button', { class: 'dayname', 'aria-label': `${WD[s.day]}요일 루틴 바꾸기`, onclick: () => pickDay(s) }, h('h3', {}, s.name), h('span', { class: 'hot small' }, '바꾸기')), h('div', { class: 'pics' }, s.items.slice(0, 4).map((i) => pic(getEx(i), 's')), s.items.length > 4 && h('span', { class: 'dim num' }, `+${s.items.length - 4}`))), s.did ? h('span', { class: 'green', 'aria-label': '이번 주에 했음' }, icon('check')) : h('button', { class: 'btn soft', 'aria-label': `${s.name} 시작`, onclick: () => begin({ items: s.items, goals: s.goals, routine: s.routine }) }, '시작')))) : h('p', { class: 'dim' }, '운동할 요일을 하나 이상 골라 주세요.'),
      w && h('p', { class: 'dim small' }, '요일을 놓쳐도 괜찮습니다. 홈에서는 아직 안 한 것 중 가장 잘 회복된 차례를 권합니다.'));
  }
  function drawFood() {
    const n = nutrition(p, S.settings.bodyKg);
    fill(food, h('h2', {}, '하루 칼로리'), n ? [h('div', { class: 'card kcal' }, h('b', { class: 'num bignum' }, n.kcal.toLocaleString('ko-KR'), h('small', {}, 'kcal')), h('div', { class: 'stats three' }, [[n.protein, '단백질'], [n.carb, '탄수화물'], [n.fat, '지방']].map(([v, l]) => h('div', {}, h('b', { class: 'num' }, v, h('small', {}, 'g')), h('span', {}, l)))), h('p', { class: 'dim small' }, `하루에 쓰는 양은 약 ${n.burn.toLocaleString('ko-KR')}kcal입니다. ${n.young && p.goal === 'lose' ? '만 18세가 안 되면 칼로리를 줄이지 않습니다.' : { gain: '근육이 늘도록 10% 더 먹습니다.', keep: '쓰는 만큼 먹습니다.', lose: '15% 덜 먹되 기초대사량 아래로는 내리지 않습니다.' }[p.goal]}`)), h('p', { class: 'dim small' }, '어림값입니다. 2주쯤 몸무게를 보며 조절하세요. 지병이 있거나 임신 중이면 의사와 먼저 상의하세요.')] : h('p', { class: 'dim' }, '위의 내 몸 정보를 모두 적으면 계산해 드립니다.'));
  }
  const act = h('select', { 'aria-label': '평소 활동량', onchange: (e) => { p.activity = +e.target.value; keep(); } }, ACTIVITY.map(([v, l]) => h('option', { value: v, selected: v === p.activity }, l)));
  const body = h('div', { class: 'bodyform' }, h('div', { class: 'field' }, '성별', sex), h('div', { class: 'row3' }, field('age', '나이', '세', () => p.age, (v) => { p.age = v; }, 10, 100), field('height', '키', 'cm', () => p.height, (v) => { p.height = v; }, 120, 230), field('kg', '몸무게', 'kg', () => S.settings.bodyKg, (v) => { if (v) S.settings.bodyKg = v; }, 30, 250)), h('label', { class: 'field' }, '운동 말고 평소 활동량', act));
  drawGoal(); drawSex(); drawDays(); drawFood();
  return { full: true, el: h('main', { class: 'screen planpage' }, head('내 계획'), h('section', {}, h('h2', {}, '목표'), goal), h('section', {}, h('h2', {}, '운동할 요일'), days), out, ask, h('section', {}, h('h2', {}, '내 몸 정보'), h('p', { class: 'dim small' }, '칼로리 계산에만 쓰고 이 폰 밖으로 나가지 않습니다.'), body), food) };
}

export function recover() {
  const r = recovery(S.workouts, getEx), list = Object.entries(r).sort((a, b) => a[1].ready - b[1].ready), heat = Object.fromEntries(list.map(([m, x]) => [m, 0.2 + 0.8 * (1 - x.ready)])), rest = Object.keys(MUSCLE_KO).filter((m) => m !== 'neck' && !r[m]);
  const when = (left) => (left < 1.5 ? '곧 회복' : left < 24 ? `약 ${Math.round(left)}시간 뒤` : `${fmtDay(Date.now() + left * 3600000)}쯤`);
  return { full: true, el: h('main', { class: 'screen' }, head('근육 회복'), maps(heat), h('p', { class: 'dim center' }, list.length ? '붉을수록 아직 지쳐 있는 부위입니다.' : '모든 근육이 회복됐습니다.'),
    list.length ? h('section', {}, h('h2', {}, '회복 중'), h('ul', { class: 'bars heal' }, list.map(([m, x]) => { const i = h('i', {}); i.style.width = `${Math.max(2, x.ready * 100)}%`; return h('li', {}, h('span', {}, MUSCLE_KO[m]), h('span', { class: 'track' }, i), h('b', { class: 'num' }, `${Math.round(x.ready * 100)}%`), h('small', { class: 'dim' }, when(x.left))); }))) : null,
    h('section', {}, h('h2', {}, '운동해도 좋은 부위'), h('p', {}, rest.map((m) => MUSCLE_KO[m]).join(', '))), h('p', { class: 'dim small' }, '세트 수와 지난 시간으로 어림한 값입니다. 큰 근육은 사흘, 작은 근육은 이틀을 기준으로 봅니다. 뻐근하면 숫자보다 몸을 믿으세요.')) };
}
