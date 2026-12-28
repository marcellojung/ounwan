// 배경 음악 고르는 칸. 스트레칭 따라 하기, 운동, 설정에서 함께 쓴다.
import { h, fill, sheet, toast, keepFocus } from '../dom.js';
import { S, save } from '../store.js';
import { KINDS } from '../data/music.js';
import { canPlay, setKind, kindOf, setVolume, next, onTrack } from '../music.js';
import * as music from '../music.js';
import { seg } from './common.js';

const fail = () => toast('음악을 받지 못했습니다. 인터넷 연결을 확인해 주세요.');
const named = (s, label) => { s.setAttribute('aria-label', label); return s; };
export const kinds = (where, draw, listen) => named(seg(KINDS, kindOf(where), (v) => { setKind(where, v, { fail, listen }); save(); draw(); }), '배경 음악');
export const loud = (draw) => named(seg([[1, '작게'], [2, '보통'], [3, '크게']], S.settings.musicVol, (v) => { setVolume(v); save(); draw(); }), '음악 크기');
export function musicPart(where) {
  if (!canPlay) return null;
  const box = h('div', { class: 'voices' }), song = h('span', { class: 'dim small grow', 'aria-live': 'polite' });
  const name = () => { song.textContent = music.track ? `${music.track.name} · ${music.track.by}` : '음악을 받는 중입니다.'; };
  const draw = () => keepFocus(box, () => fill(box, h('h3', {}, '배경 음악'), kinds(where, draw), kindOf(where) && [h('div', { class: 'song' }, song, h('button', { class: 'text-btn', onclick: next }, '다음 곡')), h('h3', {}, '음악 크기'), loud(draw)]));
  draw(); name(); onTrack(name); return box;
}
export const musicSheet = (where, onclose) => sheet('배경 음악', musicPart(where), { onclose: () => { onTrack(null); onclose?.(); } });
