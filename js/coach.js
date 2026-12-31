// 스트레칭과 운동의 음성 안내 대본. 무엇을 언제 말할지만 정한다. (소리는 voice.js, 음성 파일은 tools/voice/make.mjs)
import { MUSCLE_KO } from './data/exercises.js';
import { SCRIPT } from './data/script.js';
import { LIFT_SCRIPT } from './data/liftscript.js';
// GPT가 다듬은 문장이 있으면 그것을 읽는다. 화면 글자는 바뀌지 않는다.
const best = (t) => SCRIPT[t] || t;

// 안내할 때만 쓰는 말
const BASE = { first: '첫 동작이에요.', next: '다음 동작이에요.', last: '마지막 동작이에요.', one: '한쪽부터 할게요.', other: '이제 반대쪽이에요. 같은 방법으로 해요.', breath: '숨을 참지 말고, 길게 내쉬면서 힘을 빼세요.', move: '반동 없이, 천천히 끝까지 움직이세요.', stay: '좋아요. 그대로 편안하게 유지하세요.', half: '절반 지났어요. 잘하고 있어요.', ten: '이제 10초 남았어요.', done: '스트레칭이 끝났어요. 수고하셨어요.' };
export const SAY = Object.fromEntries(Object.entries(BASE).map(([k, t]) => [k, best(t)]));

// "내린다." → "내리세요." 설명은 '~한다'로 적혀 있어 소리 내어 읽으면 딱딱하다.
const ODD = { 만다: '말아 주세요', 던다: '덜어 주세요', 깐다: '깔아 주세요', 눕는다: '누우세요', 걷는다: '걸으세요', 싣는다: '실으세요', 된다: '돼요', 없다: '없어요' };
const verb = (w) => {
  if (ODD[w]) return ODD[w];
  if (w.endsWith('는다')) return w.slice(0, -2) + '으세요';
  const c = w.charCodeAt(w.length - 2) - 0xac00; // '다' 앞 글자가 ㄴ 받침이면 떼고 '세요'를 붙인다
  return w.endsWith('다') && c >= 0 && c % 28 === 4 ? w.slice(0, -2) + String.fromCharCode(0xac00 + c - 4) + '세요' : w;
};
const plain = (t) => (t.match(/[^.]+\.?/g) || []).map((s) => s.trim()).map((s) => s.replace(/\.$/, '').replace(/지 않는다$/, '지 마세요').replace(/(\S+다)$/, verb) + '.').join(' ');
// "바를 당기세요"는 "발을 당기세요"와 소리가 같다. 읽을 때는 봉이라고 한다
const bar = (t) => t.replace(/(^|[^가-힣])바(를|가|에|는)?(?![가-힣])/g, (_, a, j) => `${a}봉${{ 를: '을', 가: '이', 에: '에', 는: '은' }[j] || ''}`);
export const spoken = (t) => bar(LIFT_SCRIPT[t] || best(plain(t)));

const EASY = { traps: '어깨 위쪽', back: '등', triceps: '팔 뒤쪽', forearms: '팔뚝', abs: '배', quads: '허벅지 앞쪽', hamstrings: '허벅지 뒤쪽' };
const feel = (e) => { const w = e.main.slice(0, 2).map((m) => EASY[m] || MUSCLE_KO[m]).join(', '); return best(`${w}${(w.charCodeAt(w.length - 1) - 0xac00) % 28 ? '이' : '가'} 시원하게 늘어나는지 느껴 보세요.`); };
export const nameOf = (e) => best(e.name.replace('90/90', '구십 구십') + '.');

// 인터벌이 길면 자세 잡는 설명을 미리 한다. 마지막 설명(실제로 늘리는 단계)은 늘 동작할 때 한다.
const ahead = (e, side, gap) => (side === 2 ? 0 : Math.max(0, Math.min(e.how.length - 1, Math.floor((gap - 6) / 5))));
// 준비 시간에 하는 말. brief = 말이 느려 준비 시간을 넘길 때 없어도 되는 말을 뺀다
export function intro(e, { side = 0, first = false, last = false, gap = 5, brief = false } = {}) {
  if (side === 2) return [SAY.other];
  if (brief) return [...(last ? [SAY.last] : []), nameOf(e), ...(side === 1 && !last ? [SAY.one] : [])];
  return [first ? SAY.first : last ? SAY.last : SAY.next, nameOf(e), ...(side === 1 ? [SAY.one] : []), ...e.how.slice(0, ahead(e, side, gap)).map(spoken)];
}
// 동작하는 동안 할 말: [{ at: 시작하고 몇 초 뒤, say: 읽을 말, show: 화면에 보일 글, step }]
export function cues(e, { side = 0, sec = 30, hold = true, gap: ready = 5 } = {}) {
  const room = Math.floor((sec - 4) / 4) + 1; // 짧으면 앞의 준비 설명을 줄이고, 실제로 늘리는 마지막 설명은 꼭 한다
  const lines = [], add = (t, x = {}) => lines.push({ say: spoken(t), show: t, ...x }), soft = (t) => lines.push({ say: t, show: t });
  if (side === 2) { e.how.slice(1).slice(-room).forEach((t) => add(t, { step: true })); if (e.avoid[1]) add(e.avoid[1]); soft(hold ? SAY.breath : SAY.move); if (hold) soft(feel(e)); }
  else { e.how.slice(ahead(e, side, ready)).slice(-room).forEach((t) => add(t, { step: true })); if (e.avoid[0]) add(e.avoid[0]); soft(hold ? SAY.breath : SAY.move); if (hold) soft(feel(e)); if (e.avoid[1]) add(e.avoid[1]); }
  if (sec >= 60) soft(hold ? SAY.stay : SAY.breath);
  const steps = lines.filter((l) => l.step).length, gap = Math.min(7, Math.max(4, sec / (steps + 2))), ten = sec >= 40 ? sec - 10 : Infinity, half = sec >= 60 ? sec / 2 : Infinity, out = [];
  let t = 0;
  for (const l of lines) {
    for (const x of [half, ten]) if (t > x - 5 && t < x + 4) t = x + 4;
    if (t > sec - 4) break;
    out.push({ at: t, ...l }); t += l.step ? gap : Math.max(gap, 6);
  }
  if (half < Infinity) out.push({ at: half, say: SAY.half }); if (ten < Infinity) out.push({ at: ten, say: SAY.ten });
  return out.sort((a, b) => a.at - b.at);
}
// 음성 파일로 만들어 둘 문장 전부
export function allLines(list, holds = () => true) {
  const s = new Set(Object.values(SAY));
  for (const e of list) for (const t of [nameOf(e), ...[...e.how, ...e.avoid].map(spoken), ...(holds(e) ? [feel(e)] : [])]) s.add(t);
  return [...s];
}

// ── 운동. 세트를 하는 동안에는 말하지 않고, 운동을 시작할 때와 쉬는 동안에 말한다. (말하는 때는 liftcoach.js)
export const LIFT = { set: '다음 세트 시작할게요.', last: '이제 마지막 세트예요.', next: '다음 운동이에요.', done: '세트를 모두 끝냈어요. 수고하셨어요.' };
// 운동을 시작할 때: 이름, 자세, 가장 중요한 주의할 점. 직접 추가해 설명이 없는 운동은 말하지 않는다
export const liftName = (e) => LIFT_SCRIPT[e.name] || nameOf(e); // 짧은 이름은 끝소리가 묻혀 다른 말로 들려서 말끝을 붙인다
export const liftIntro = (e) => (e.how.length ? [liftName(e), ...e.how.map(spoken), ...e.avoid.slice(0, 1).map(spoken)] : []);
// 쉬는 동안: 다음 세트에서 신경 쓸 것 하나. n = 끝낸 세트 수. 처음에 말하지 않은 주의할 점부터 세트마다 돌아가며 말한다
export function liftTip(e, n) { const l = [...e.avoid.slice(1), ...e.how.slice(-2), ...e.avoid.slice(0, 1)]; return l.length ? spoken(l[Math.max(0, n - 1) % l.length]) : null; }
// 버티는 세트: [{ at: 시작하고 몇 초 뒤, say }]
export function holdCues(e, sec) {
  const out = []; if (sec >= 15 && e.how.length) out.push({ at: 4, say: spoken(e.how.at(-1)) });
  if (sec >= 60) out.push({ at: sec / 2, say: SAY.half }); if (sec >= 30) out.push({ at: sec - 10, say: SAY.ten }); return out;
}
export const liftLines = (list) => [...new Set([...Object.values(LIFT), ...list.flatMap((e) => [liftName(e), ...[...e.how, ...e.avoid].map(spoken)])])];
