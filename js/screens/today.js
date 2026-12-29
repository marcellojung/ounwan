// 오늘 화면의 조각들: 오늘 할 운동, 오늘 체크
import { h, icon, iconBtn, sheet, toast } from '../dom.js';
import { S, getEx, save, uid } from '../store.js';
import { go } from '../app.js';
import { num, startOfDay, kg } from '../calc.js';
import { dayKey, weekPlan } from '../health.js';
import { pic } from './common.js';

export const CHECKS = { workout: ['body', '운동'], stretch: ['stretch', '스트레칭'], weight: ['scale', '몸무게'] };
export const day = (t = Date.now()) => (S.days[dayKey(t)] ||= {});

// ── 오늘 할 운동
export function todayPlan(begin) {
  const p = weekPlan(S.plan, S.routines, S.workouts, getEx);
  if (!p) return h('button', { class: 'card bcard planask', onclick: () => go('plan') }, h('span', { class: 'grow' }, h('b', {}, '내 계획 만들기'), h('span', { class: 'dim small' }, '목표와 요일을 고르면 주간 운동과 하루 칼로리를 정해 드립니다.')), icon('right', 20));
  const s = p.next, doneN = p.list.filter((x) => x.did).length, head = h('div', { class: 'row' }, h('h2', {}, p.did ? '오늘 운동 완료' : p.isDay ? '오늘 할 운동' : '오늘은 쉬는 날'), h('button', { class: 'text-btn small', onclick: () => go('plan') }, `이번 주 ${doneN}/${p.list.length}`));
  if (!s) return h('section', { class: 'card plancard' }, head, h('p', { class: 'dim' }, '이번 주 계획을 모두 끝냈습니다. 스트레칭으로 몸을 풀어 주세요.'));
  const why = p.swapped ? '원래 차례인 부위가 아직 회복 중이라 순서를 바꿨습니다.' : p.ready < 0.6 ? '쓸 부위가 아직 덜 회복됐습니다. 무게를 낮추거나 하루 더 쉬세요.' : !p.isDay ? `하고 싶다면 다음 차례는 ${s.name}입니다.` : `쓸 부위가 ${Math.round(p.ready * 100)}% 회복됐습니다.`;
  if (p.did) return h('section', { class: 'card plancard' }, head, h('p', { class: 'dim' }, `수고했어요. 다음 차례는 ${s.name}입니다.`));
  return h('section', { class: 'card plancard' }, head, h('div', { class: 'routine' }, h('div', { class: 'card-main' }, h('h3', {}, s.name), h('div', { class: 'pics' }, s.items.slice(0, 5).map((i) => pic(getEx(i), 's')), s.items.length > 5 && h('span', { class: 'dim num' }, `+${s.items.length - 5}`)))), h('p', { class: 'dim small' }, why),
    !S.active && !p.did && h('button', { class: `btn ${p.isDay ? 'primary' : ''} big`, onclick: () => begin({ items: s.items, goals: s.goals, routine: s.routine }) }, icon('play'), `${s.name} 시작`));
}

// ── 오늘 체크. 켜 둔 채 자정을 넘길 수 있으니 적을 날은 누를 때 정한다.
export function checklist(begin) {
  const box = h('section', { class: 'checks' });
  const draw = () => {
    const d = day(), t0 = startOfDay(Date.now()), did = S.workouts.filter((w) => w.start >= t0);
    const on = { workout: did.some((w) => w.kind !== 'stretch'), stretch: did.some((w) => w.kind === 'stretch'), weight: !!d.kg };
    const val = { workout: on.workout ? '완료' : '', stretch: on.stretch ? '완료' : '', weight: d.kg ? `${kg(d.kg)}kg` : '' };
    const act = { workout: () => (S.active ? go('workout') : begin({})), stretch: () => go('stretch'), weight: () => weightSheet(draw) };
    const list = S.settings.checks.filter((k) => CHECKS[k]), total = list.length + S.habits.length, done = list.filter((k) => on[k]).length + S.habits.filter((x) => d.habits?.[x.id]).length;
    box.replaceChildren(h('div', { class: 'row' }, h('h2', {}, '오늘 체크'), h('button', { class: 'text-btn small num', 'aria-label': '체크할 것 고르기', onclick: () => manage(draw) }, `${done}/${total} · 고르기`)),
      h('div', { class: 'cklist' }, list.map((k) => h('div', { class: `ck ${on[k] ? 'on' : ''}` }, h('button', { class: 'ckmain', onclick: act[k] }, h('i', {}, icon(on[k] ? 'check' : CHECKS[k][0], 20)), h('b', { class: 'grow' }, CHECKS[k][1]), h('span', { class: 'num dim' }, val[k] || '기록하기')))),
      S.habits.map((x) => { const v = !!d.habits?.[x.id]; return h('div', { class: `ck ${v ? 'on' : ''}` }, h('button', { class: 'ckmain', role: 'checkbox', 'aria-checked': String(v), onclick: () => { const d = day(); d.habits = { ...d.habits, [x.id]: !d.habits?.[x.id] }; save(); draw(); } }, h('i', {}, icon(v ? 'check' : 'flag', 20)), h('b', { class: 'grow' }, x.name))); })));
  };
  draw(); return box;
}
function weightSheet(after) {
  sheet('몸무게', (close) => { const input = h('input', { class: 'num', inputmode: 'decimal', value: day().kg ?? '', placeholder: String(S.settings.bodyKg), 'aria-label': '지금 몸무게' });
    const put = () => { const d = day(), raw = String(input.value).trim(), v = num(raw); if (raw !== '' && (!v || v < 30 || v > 250)) return toast('30에서 250 사이로 적어 주세요.'); if (raw === '') delete d.kg; else d.kg = S.settings.bodyKg = v; save(); after(); close(); };
    return [h('label', { class: 'unit wide' }, input, 'kg'), h('button', { class: 'btn primary big', onclick: put }, '저장')]; });
}
function manage(after) {
  let name = '';
  sheet('체크할 것 고르기', () => { const box = h('div', { class: 'cksets' }), input = h('input', { type: 'text', placeholder: '예: 영양제 먹기', maxlength: 20, oninput: (e) => { name = e.target.value; } });
    const sw = (v, label, on) => h('button', { class: `switch ${v ? 'on' : ''}`, role: 'switch', 'aria-checked': String(v), 'aria-label': label, onclick: on }, h('i', {}));
    const draw = () => { box.replaceChildren(...Object.entries(CHECKS).map(([k, [ic, l]]) => { const v = S.settings.checks.includes(k); return h('div', { class: 'set' }, icon(ic, 20), h('b', { class: 'grow' }, l), sw(v, l, () => { S.settings.checks = Object.keys(CHECKS).filter((x) => (x === k ? !v : S.settings.checks.includes(x))); save(); after(); draw(); })); }),
      ...S.habits.map((x) => h('div', { class: 'set' }, icon('flag', 20), h('b', { class: 'grow' }, x.name), iconBtn('trash', `${x.name} 지우기`, () => { S.habits = S.habits.filter((y) => y !== x); save(); after(); draw(); })))); }; draw();
    return [box, h('div', { class: 'addrow' }, input, h('button', { class: 'btn', onclick: () => { if (!name.trim()) return toast('무엇을 체크할지 적어 주세요.'); S.habits.push({ id: uid(), name: name.trim() }); name = input.value = ''; save(); after(); draw(); } }, '추가'))]; });
}
