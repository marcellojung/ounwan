// 무게 단위 바꾸는 창. 기구마다 kg이나 lb로 적혀 있어 운동마다 따로 기억한다. 운동 화면과 운동 설명에서 함께 쓴다.
import { h, icon, sheet, toast } from '../dom.js';
import { S, getEx, setUnit } from '../store.js';
import { load, num, unitOf } from '../calc.js';

export const unitText = (u) => (u === 'lb' ? 'lb로' : 'kg으로');
export function unitSheet(id, { onclose, after } = {}) {
  const e = getEx(id), to = unitOf(e) === 'lb' ? 'kg' : 'lb', next = { ...e, unit: to }, has = (i) => i.ex === id && i.sets.some((s) => num(s.kg));
  const past = S.workouts.filter((w) => w.id !== S.active?.editId && w.items.some(has)), now = S.active?.items.filter(has) || [], at = [...now, ...past.flatMap((w) => w.items.filter(has))][0]?.sets.findLast((s) => num(s.kg))?.kg; // at = 보기로 보여 줄 무게. 하던 운동이나 가장 최근 것
  return sheet('무게 단위', (close) => {
    const put = (keep) => { setUnit(id, to, keep); close(); after?.(); toast(`이 운동은 이제 ${unitText(to)} 적습니다.`); };
    const pick = (title, text, keep) => h('button', { onclick: () => put(keep) }, h('span', { class: 'grow' }, h('b', {}, title), h('span', { class: 'dim small' }, text)), icon('right', 20));
    const same = load(e, at).replace(/[a-z]+$/, to);
    return [h('p', { class: 'dim' }, `${e.name}은(는) 지금 ${unitText(unitOf(e))} 적고 있습니다. 운동마다 따로 기억합니다.`),
      !at ? h('button', { class: 'btn primary big', onclick: () => put(false) }, `${unitText(to)} 바꾸기`)
        : h('div', { class: 'units' },
          pick(`숫자는 그대로 두고 ${unitText(to)}`, `${load(e, at)} → ${same}. 그동안 ${to} 숫자를 적어 왔다면 고르세요.${past.length ? ` 지난 기록 ${past.length}번도 함께 고칩니다.` : ''}`, true),
          pick(`${unitText(to)} 환산`, `${load(e, at)} → ${load(next, at)}. 그동안 ${unitText(unitOf(e))} 맞게 적었다면 고르세요. 실제 무게는 그대로입니다.`, false))];
  }, { onclose });
}
