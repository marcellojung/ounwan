// 운동 중 자세 음성. 무슨 말을 할지는 coach.js가 정하고, 여기서는 말할 때를 고른다.
import { S, getEx, saveActive } from './store.js';
import { LIFT, SAY, liftName, spoken, liftIntro, liftTip, holdCues } from './coach.js';
import { say, hush, talking, preload, voiceOn } from './voice.js';
import { pending, doneSets } from './calc.js';
import { mode } from './nowplaying.js';

const ON = 'voiceLift', here = () => /^#\/(workout|ex)(\/|$)/.test(location.hash);
let mine = false, intro = null, touched = false; // touched = 앱을 연 뒤 화면을 한 번이라도 눌렀다. 그 전에는 아이폰이 소리를 내지 못한다. mine = 여기서 시킨 말이 나오는 중, intro = 지금 소개하는 운동 { id, at }
// 다른 앱에 가 있는 동안에는 말하지 않는다. 유튜브를 보는 중에 소리 통로를 다시 열면 그 소리가 끊길 수 있다. 앱 안에서 자세 영상을 볼 때도 겹치지 않게 한다
const away = () => document.hidden && mode !== 'playback', ok = () => touched && voiceOn(ON) && S.active && !S.active.editId && here() && !away() && document.activeElement?.tagName !== 'IFRAME';
const tell = (texts, after = false) => { mine = true; say(texts, { on: ON, after, soft: mode !== 'playback' }); }; // 다른 앱의 소리와 섞어 쓸 때는 폰 목소리로 바꾸지 않는다. 폰 목소리는 그 소리를 끊을 수 있다
export function stop() { intro = null; if (mine) { mine = false; hush(); } }

// 운동 화면에 it이 보인다. 이번 운동에서 처음이면 이름과 자세를 말한다. 넘기다가 잠깐 지나친 운동은 말한 것으로 치지 않는다
export function arrive(it) {
  const a = S.active; if (intro?.id === it.ex) return;
  if (!ok() || a.told?.includes(it.ex) || it.sets.every((s) => s.done)) return stop();
  const e = getEx(it.ex), l = liftIntro(e), next = pending({ ...a, idx: a.items.indexOf(it) + 1 }); if (!l.length) return stop();
  intro = { id: it.ex, at: Date.now() }; if (a.rest) a.rest.told = true; tell(l);
  preload([...Object.values(LIFT), ...e.avoid.map((_, n) => liftTip(e, n + 1)), ...(next && next !== it ? liftIntro(getEx(next.ex)) : [])], ON);
}
// 음성을 켠 순간. 보고 있는 운동을 다시 소개한다
export function again() { const a = S.active, it = a?.items[a.idx]; if (!it) return; intro = null; a.told = a.told?.filter((id) => id !== it.ex); arrive(it); }

// 휴식이 끝나기 15초 전에 다음 세트에서 신경 쓸 것을 한 번 말한다. 다음이 다른 운동이면 그 이름을 말한다
export function coachTick(now) {
  if (mine && !talking()) mine = false;
  const a = S.active; if (!a) return;
  if (intro && now - intro.at > 4000) { a.told = [...(a.told || []), intro.id]; intro = null; saveActive(); }
  const r = a.rest, left = r ? (r.end - now) / 1000 : 0; if (!r || r.told || r.total < 25 || left > 15 || left < 6 || !ok() || talking()) return;
  r.told = true; const it = pending(a); if (!it) return; const e = getEx(it.ex), t = it === a.items[a.idx] ? liftTip(e, doneSets(it).length) : [LIFT.next, e.how.length && liftName(e)]; if (t) tell(t);
}
// 휴식이 끝났다. 종료음 바로 뒤에 말한다. rest = 끝난 휴식
export function restOver(rest) {
  setTimeout(() => {
    const a = S.active, it = a && pending(a); if (!it || a.rest || !ok()) return; const left = it.sets.filter((s) => !s.done).length;
    if (it !== a.items[a.idx]) { if (!rest.told) tell([LIFT.next, getEx(it.ex).how.length && liftName(getEx(it.ex))], true); } else tell(left === 1 && it.sets.length > 1 ? LIFT.last : LIFT.set, true);
  }, 700);
}
// 버티는 세트를 재는 중. h = { sec, cues }, left = 남은 초
export function holding(h, e, left) {
  h.cues ||= holdCues(e, h.sec); const c = h.cues[0], t = h.sec - left; if (!c || t < c.at) return;
  h.cues.shift(); if (t - c.at < 2 && ok() && (!talking() || c.say === SAY.ten)) tell(c.say);
}
export const allDone = () => { if (ok()) tell(LIFT.done); };
// 운동 설명의 듣기 버튼. 음성 안내를 꺼 두었어도 들려준다
export function hear(e) { if (talking()) { intro = null; mine = false; return hush(); } mine = true; say([liftName(e), ...[...e.how, ...e.avoid].map(spoken)], { force: true }); }

addEventListener('pointerdown', () => { touched = true; }, { once: true, capture: true, passive: true });
addEventListener('nav', () => { if (!here()) stop(); });
document.addEventListener('visibilitychange', () => { if (away()) stop(); });
