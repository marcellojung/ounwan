// 오늘 화면의 조각들: 오늘 할 운동, 오늘 체크, 식사 기록
import { h, icon, iconBtn, sheet, toast } from '../dom.js';
import { S, getEx, save, uid } from '../store.js';
import { go, back, refresh } from '../app.js';
import { num, startOfDay, kg } from '../calc.js';
import { dayKey, CUP, cupsFor, eaten, nutrition, weekPlan } from '../health.js';
import { FOODS } from '../data/foods.js';
import { pic } from './common.js';

export const CHECKS = { workout: ['body', '운동'], stretch: ['stretch', '스트레칭'], water: ['drop', '물'], meal: ['meal', '식사'], sleep: ['moon', '잠'], weight: ['scale', '몸무게'], steps: ['walk', '걸음'] };
export const day = (t = Date.now()) => (S.days[dayKey(t)] ||= {});
const n0 = (v) => Math.round(v).toLocaleString('ko-KR');

// ── 오늘 할 운동
export function todayPlan(begin) {
  const p = weekPlan(S.plan, S.routines, S.workouts, getEx);
  if (!p) return h('button', { class: 'card bcard planask', onclick: () => go('plan') }, h('span', { class: 'grow' }, h('b', {}, '내 계획 만들기'), h('span', { class: 'dim small' }, '목표와 요일을 고르면 주간 운동과 하루 칼로리를 정해 드립니다.')), icon('right', 20));
  const s = p.next, doneN = p.list.filter((x) => x.did).length, head = h('div', { class: 'row' }, h('h2', {}, p.did ? '오늘 운동 완료' : p.isDay ? '오늘 할 운동' : '오늘은 쉬는 날'), h('button', { class: 'text-btn small', onclick: () => go('plan') }, `이번 주 ${doneN}/${p.list.length}`));
  if (!s) return h('section', { class: 'card plancard' }, head, h('p', { class: 'dim' }, '이번 주 계획을 모두 끝냈습니다. 스트레칭으로 몸을 풀어 주세요.'));
  const why = p.swapped ? '원래 차례인 부위가 아직 회복 중이라 순서를 바꿨습니다.' : p.ready < 0.6 ? '쓸 부위가 아직 덜 회복됐습니다. 무게를 낮추거나 하루 더 쉬세요.' : !p.isDay ? `하고 싶다면 다음 차례는 ${s.name}입니다.` : `쓸 부위가 ${Math.round(p.ready * 100)}% 회복됐습니다.`;
  if (p.did) return h('section', { class: 'card plancard' }, head, h('p', { class: 'dim' }, `수고했어요. 다음 차례는 ${s.name}입니다.`));
  return h('section', { class: 'card plancard' }, head, h('div', { class: 'routine' }, h('div', { class: 'card-main' }, h('h3', {}, s.name), h('div', { class: 'pics' }, s.items.slice(0, 5).map((i) => pic(getEx(i), 's')), s.items.length > 5 && h('span', { class: 'dim num' }, `+${s.items.length - 5}`)))), h('p', { class: 'dim small' }, why),
    !S.active && !p.did && h('button', { class: `btn ${p.isDay ? 'primary' : ''} big`, onclick: () => begin({ items: s.items }) }, icon('play'), `${s.name} 시작`));
}

// ── 오늘 체크
export function checklist() {
  const box = h('section', { class: 'checks' });
  const draw = () => {
    const d = day(), t0 = startOfDay(Date.now()), did = S.workouts.filter((w) => w.start >= t0), cups = Math.round(num(d.water) / CUP), goalCups = cupsFor(S.settings.bodyKg), ate = eaten(d), need = nutrition(S.plan, S.settings.bodyKg);
    const on = { workout: did.some((w) => w.kind !== 'stretch'), stretch: did.some((w) => w.kind === 'stretch'), water: cups >= goalCups, meal: (d.meals || []).length > 0, sleep: !!d.sleep, weight: !!d.kg, steps: !!d.steps };
    const val = { workout: on.workout ? '완료' : '', stretch: on.stretch ? '완료' : '', water: `${cups} / ${goalCups}잔`, meal: ate.kcal ? `${n0(ate.kcal)}${need ? ` / ${n0(need.kcal)}` : ''}kcal` : '', sleep: d.sleep ? `${kg(d.sleep)}시간` : '', weight: d.kg ? `${kg(d.kg)}kg` : '', steps: d.steps ? `${n0(d.steps)}걸음` : '' };
    const act = { workout: () => go(S.active ? 'workout' : 'library'), stretch: () => go('stretch'), water: () => waterSheet(draw), meal: () => go('meal'), sleep: () => ask('잠', '잔 시간', '시간', 'sleep', [5, 6, 7, 8, 9], 0, 24, draw), weight: () => ask('몸무게', '지금 몸무게', 'kg', 'kg', [], 30, 250, draw), steps: () => ask('걸음', '오늘 걸음 수', '걸음', 'steps', [3000, 5000, 8000, 10000], 0, 100000, draw) };
    const list = S.settings.checks.filter((k) => CHECKS[k]), total = list.length + S.habits.length, done = list.filter((k) => on[k]).length + S.habits.filter((x) => d.habits?.[x.id]).length;
    box.replaceChildren(h('div', { class: 'row' }, h('h2', {}, '오늘 체크'), h('button', { class: 'text-btn small num', 'aria-label': '체크할 것 고르기', onclick: () => manage(draw) }, `${done}/${total} · 고르기`)),
      h('div', { class: 'cklist' }, list.map((k) => h('div', { class: `ck ${on[k] ? 'on' : ''}` }, h('button', { class: 'ckmain', onclick: act[k] }, h('i', {}, icon(on[k] ? 'check' : CHECKS[k][0], 20)), h('b', { class: 'grow' }, CHECKS[k][1]), h('span', { class: 'num dim' }, val[k] || '기록하기')),
        k === 'water' && iconBtn('plus', '물 한 잔 추가', () => { d.water = num(d.water) + CUP; save(); draw(); }))),
      S.habits.map((x) => { const v = !!d.habits?.[x.id]; return h('div', { class: `ck ${v ? 'on' : ''}` }, h('button', { class: 'ckmain', role: 'checkbox', 'aria-checked': String(v), onclick: () => { d.habits = { ...d.habits, [x.id]: !v }; save(); draw(); } }, h('i', {}, icon(v ? 'check' : 'flag', 20)), h('b', { class: 'grow' }, x.name))); })));
  };
  draw(); return box;
}
function waterSheet(after) {
  sheet('물', (close) => { const d = day(), big = h('b', { class: 'num bignum' }), cap = h('p', { class: 'dim center' }, `한 잔은 ${CUP}ml입니다. 몸무게로 어림한 목표는 ${cupsFor(S.settings.bodyKg)}잔입니다.`), set = (v) => { d.water = Math.max(0, v); save(); big.textContent = `${Math.round(d.water / CUP)}잔`; after(); }; set(num(d.water));
    return [h('div', { class: 'stepper' }, iconBtn('minus', '한 잔 빼기', () => set(num(d.water) - CUP)), big, iconBtn('plus', '한 잔 더하기', () => set(num(d.water) + CUP))), cap, h('button', { class: 'btn primary big', onclick: close }, '확인')]; });
}
function ask(title, label, unit, key, quick, lo, hi, after) {
  sheet(title, (close) => { const d = day(), input = h('input', { class: 'num', inputmode: 'decimal', value: d[key] ?? '', placeholder: key === 'kg' ? String(S.settings.bodyKg) : '0', 'aria-label': label });
    const put = (raw) => { const v = num(raw); if (raw !== '' && (!v || v < lo || v > hi)) return toast(`${lo}에서 ${n0(hi)} 사이로 적어 주세요.`); if (raw === '') delete d[key]; else { d[key] = v; if (key === 'kg') S.settings.bodyKg = v; } save(); after(); close(); };
    return [quick.length ? h('div', { class: 'wrapchips' }, quick.map((v) => h('button', { class: `chip ${d[key] === v ? 'on' : ''}`, onclick: () => put(String(v)) }, `${n0(v)}${unit === '걸음' ? '' : unit}`))) : null, h('label', { class: 'unit wide' }, input, unit), key === 'steps' && h('p', { class: 'dim small' }, '워치나 건강 앱에 보이는 걸음 수를 옮겨 적으세요. 웹앱은 건강 앱을 직접 읽을 수 없습니다.'), h('button', { class: 'btn primary big', onclick: () => put(String(input.value).trim()) }, '저장')]; });
}
function manage(after) {
  let name = '';
  sheet('체크할 것 고르기', () => { const box = h('div', { class: 'cksets' }), input = h('input', { type: 'text', placeholder: '예: 영양제 먹기', maxlength: 20, oninput: (e) => { name = e.target.value; } });
    const sw = (v, label, on) => h('button', { class: `switch ${v ? 'on' : ''}`, role: 'switch', 'aria-checked': String(v), 'aria-label': label, onclick: on }, h('i', {}));
    const draw = () => { box.replaceChildren(...Object.entries(CHECKS).map(([k, [ic, l]]) => { const v = S.settings.checks.includes(k); return h('div', { class: 'set' }, icon(ic, 20), h('b', { class: 'grow' }, l), sw(v, l, () => { S.settings.checks = Object.keys(CHECKS).filter((x) => (x === k ? !v : S.settings.checks.includes(x))); save(); after(); draw(); })); }),
      ...S.habits.map((x) => h('div', { class: 'set' }, icon('flag', 20), h('b', { class: 'grow' }, x.name), iconBtn('trash', `${x.name} 지우기`, () => { S.habits = S.habits.filter((y) => y !== x); save(); after(); draw(); })))); }; draw();
    return [box, h('div', { class: 'addrow' }, input, h('button', { class: 'btn', onclick: () => { if (!name.trim()) return toast('무엇을 체크할지 적어 주세요.'); S.habits.push({ id: uid(), name: name.trim() }); name = input.value = ''; save(); after(); draw(); } }, '추가'))]; });
}

// ── 식사 기록
const MEALS = ['아침', '점심', '저녁', '간식'];
export function meal() {
  const d = day(), need = nutrition(S.plan, S.settings.bodyKg), e = eaten(d), meals = d.meals || (d.meals = []);
  const bar = (l, v, goal, unit) => { const i = h('i', {}); i.style.width = `${goal ? Math.min(100, (v / goal) * 100) : 0}%`; return h('li', {}, h('span', {}, l), h('span', { class: `track ${goal && v > goal * 1.1 ? 'over' : ''}` }, i), h('b', { class: 'num' }, n0(v), h('small', {}, goal ? ` / ${n0(goal)}${unit}` : unit))); };
  return { full: true, el: h('main', { class: 'screen' }, h('header', { class: 'top' }, iconBtn('left', '뒤로', () => back('home')), h('div', { class: 'top-t' }, h('h1', {}, '오늘 식사')), h('span', { class: 'icon-btn' })),
    h('section', { class: 'card' }, h('ul', { class: 'bars macro' }, bar('칼로리', e.kcal, need?.kcal, 'kcal'), bar('단백질', e.p, need?.protein, 'g'), bar('탄수화물', e.c, need?.carb, 'g'), bar('지방', e.f, need?.fat, 'g')), need ? h('p', { class: 'dim small' }, need.kcal > e.kcal ? `${n0(need.kcal - e.kcal)}kcal 남았습니다.` : '오늘 목표를 채웠습니다.') : h('button', { class: 'text-btn hot', onclick: () => go('plan') }, '하루 목표 칼로리 정하기', icon('right', 18))),
    MEALS.map((m) => { const list = meals.filter((x) => x.when === m); return h('section', {}, h('div', { class: 'sec-head' }, h('h2', {}, m), h('button', { class: 'text-btn', onclick: () => addFood(m) }, '추가')), list.length ? h('ul', { class: 'plain' }, list.map((x) => h('li', { class: 'xrow' }, h('span', { class: 'grow' }, h('b', {}, x.name), h('span', { class: 'dim small' }, x.amount)), h('span', { class: 'num' }, `${n0(x.kcal)}kcal`), iconBtn('x', `${x.name} 빼기`, () => { meals.splice(meals.indexOf(x), 1); save(); refresh(); })))) : h('p', { class: 'dim small' }, '아직 적은 것이 없습니다.')); }),
    h('p', { class: 'dim small' }, '음식의 칼로리와 영양소는 흔한 한 끼 양으로 어림한 값입니다.')) };
}
function addFood(when) {
  const often = {}; for (const x of Object.values(S.days)) for (const m of x.meals || []) often[m.name] = (often[m.name] || 0) + 1;
  const mine = S.foods.map((f) => [f.name, f.amount, f.kcal, f.p, f.c, f.f]), all = [...mine, ...FOODS].sort((a, b) => (often[b[0]] || 0) - (often[a[0]] || 0));
  sheet(`${when} 추가`, (close) => { let q = '', x = 1; const list = h('ul', { class: 'plain foods' }), mult = h('div', {});
    const put = (f) => { const r = (v) => Math.round(num(v) * x * 10) / 10; day().meals.push({ when, name: f[0], amount: x === 1 ? f[1] : `${f[1]} × ${x}`, kcal: r(f[2]), p: r(f[3]), c: r(f[4]), f: r(f[5]) }); save(); close(); refresh(); };
    const draw = () => { mult.replaceChildren(h('div', { class: 'seg' }, [0.5, 1, 1.5, 2].map((v) => h('button', { class: v === x ? 'on' : '', 'aria-pressed': String(v === x), onclick: () => { x = v; draw(); } }, `${v}인분`)))); const hit = all.filter((f) => f[0].replace(/\s/g, '').includes(q.replace(/\s/g, ''))); list.replaceChildren(...hit.map((f) => h('li', {}, h('button', { class: 'xrow', onclick: () => put(f) }, h('span', { class: 'grow' }, h('b', {}, f[0]), h('span', { class: 'dim small' }, `${f[1]} · 단백질 ${n0(num(f[3]) * x)}g`)), h('span', { class: 'num' }, `${n0(f[2] * x)}kcal`)))), h('li', {}, h('button', { class: 'xrow', onclick: () => { close(); ownFood(when, q); } }, icon('edit', 20), h('b', { class: 'grow' }, q ? `"${q}" 직접 적기` : '직접 적기')))); };
    draw(); return [h('label', { class: 'search' }, icon('search', 20), h('input', { type: 'search', placeholder: '음식 찾기', oninput: (e) => { q = e.target.value.trim(); draw(); } })), mult, list]; });
}
function ownFood(when, name) {
  const f = { name, amount: '1인분', kcal: '', p: '', c: '', f: '' }, field = (k, l, mode = 'decimal') => h('label', { class: 'field' }, l, h('input', { type: 'text', inputmode: mode, value: f[k], oninput: (e) => { f[k] = e.target.value; } }));
  sheet('음식 직접 적기', (close) => [field('name', '이름', 'text'), h('div', { class: 'row2' }, field('kcal', '칼로리 (kcal)'), field('p', '단백질 (g)')), h('div', { class: 'row2' }, field('c', '탄수화물 (g)'), field('f', '지방 (g)')), h('p', { class: 'dim small' }, '포장지의 영양 정보를 옮겨 적으면 정확합니다. 다음부터는 목록에 나옵니다.'),
    h('button', { class: 'btn primary big', onclick: () => { if (!f.name.trim() || !num(f.kcal)) return toast('이름과 칼로리를 적어 주세요.'); const o = { name: f.name.trim(), amount: f.amount, kcal: num(f.kcal), p: num(f.p), c: num(f.c), f: num(f.f) }; S.foods = [o, ...S.foods.filter((x) => x.name !== o.name)]; day().meals.push({ when, ...o }); save(); close(); refresh(); } }, '저장')]);
}
