// 목소리 고르는 창. 설정과 스트레칭 따라 하기에서 함께 쓴다.
import { h, icon, toast, sheet, fill, keepFocus } from '../dom.js';
import { S, save } from '../store.js';
import { say, voiceChoices, voiceNow, preloadAll } from '../voice.js';
import { SAY } from '../coach.js';
import { seg } from './common.js';
import { muted } from './musicpick.js';

export const RATES = [[0.85, '느리게'], [1, '보통'], [1.1, '빠르게']];
export const listen = (texts) => say(texts, { force: true, fail: () => toast('AI 목소리를 받지 못했습니다. 인터넷 연결을 확인해 주세요.') });
export const setVoice = (k, v) => { S.settings[k] = v; save(); listen(SAY.breath); };
// draw = 고를 때마다 부른다. live = 따라 하는 중: 꺼져 있던 음성도 고르면 켜지고, 말하는 속도도 함께 바꾼다
// top = 맨 위에 둘 칸을 만드는 함수. 음성·음악을 끄거나 켜면 부를 함수를 넘긴다
export function pickSheet(draw, { live = false, top, onclose } = {}) {
  const box = h('div', { class: 'voices' }), one = (v) => { const on = (!live || S.settings.voice) && v.id === voiceNow()?.id; return h('button', { 'aria-pressed': String(on), onclick: () => { if (live) S.settings.voice = true; setVoice('voiceId', v.id); keepFocus(box, list); draw(); } }, h('span', { class: 'grow' }, h('b', {}, v.name), v.about && h('span', { class: 'dim small' }, v.about)), on && icon('check', 22)); };
  const part = (title, l) => l.length > 0 && [h('h3', {}, title), h('div', { class: 'menu' }, l.map(one))];
  const speed = () => { const s = seg(RATES, S.settings.voiceRate, (v) => { setVoice('voiceRate', v); keepFocus(box, list); }); s.setAttribute('aria-label', '말하는 속도'); return [h('h3', {}, '말하는 속도'), s]; };
  const list = () => { const l = voiceChoices(); fill(box, live && S.settings.voice && speed(), part('AI 목소리', l.filter((v) => v.ai)), part('폰에 든 목소리', l.filter((v) => !v.ai))); };
  list(); muted(box); preloadAll(SAY.breath); sheet(top ? '소리' : '목소리 고르기', [top?.(() => { muted(box); list(); draw(); }), h('p', { class: 'dim' }, top ? '목소리는 누르면 바로 들려줍니다.' : '누르면 바로 들려줍니다.'), box], { onclose });
}
