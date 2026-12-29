// 기구가 없거나 쓰는 사람이 있을 때 같은 부위의 다른 운동으로 바꾸는 창. 운동 중과 루틴 만들기에서 함께 쓴다.
import { h, fill, sheet } from '../dom.js';
import { allExercises } from '../store.js';
import { similar } from '../calc.js';
import { MUSCLE_KO } from '../data/exercises.js';
import { pic, chips, lastText } from './common.js';

let equip = '전체'; // 고른 기구는 다음에 열 때도 이어 간다
// not = 이미 들어 있는 운동, top = 맨 위에 둘 칸, onpick = 고른 운동을 받는 함수
export function swapSheet(ex, { not = [], top, onpick, onclose } = {}) {
  const { near, rest } = similar(ex, allExercises(), not), all = [...near, ...rest], kinds = [...new Set(all.map((e) => e.equip).filter(Boolean))], box = h('div', { class: 'swaps' });
  return sheet('다른 운동으로 바꾸기', (close) => {
    const row = (e) => h('button', { class: 'xrow', onclick: () => { close(); onpick(e); } }, pic(e), h('div', { class: 'grow' }, h('b', {}, e.name), h('span', { class: 'dim small' }, [e.equip, lastText(e)].filter(Boolean).join(' · '))));
    const draw = () => {
      const on = kinds.includes(equip) ? equip : '전체', part = (title, l) => { const x = l.filter((e) => on === '전체' || e.equip === on); return x.length > 0 && [h('h3', {}, title), h('div', { class: 'swaplist' }, x.map(row))]; };
      fill(box, kinds.length > 1 && chips(['전체', ...kinds], on, (v) => { const x = box.querySelector('.chips').scrollLeft; equip = v; draw(); box.querySelector('.chips').scrollLeft = x; }), part(`${ex.main.map((m) => MUSCLE_KO[m]).join(' · ')} 운동`, near), part(`${ex.group}의 다른 운동`, rest));
    };
    draw(); return [h('p', { class: 'dim' }, `"${ex.name}" 대신 할 운동입니다.`), top, all.length ? box : h('p', {}, '비슷한 운동을 찾지 못했습니다. 운동 추가에서 골라 주세요.')];
  }, { onclose });
}
