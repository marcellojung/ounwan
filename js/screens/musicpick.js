// 배경 음악 고르는 칸. 스트레칭 따라 하기, 운동, 설정에서 함께 쓴다.
import { h, fill, sheet, toast, keepFocus } from '../dom.js';
import { S, save } from '../store.js';
import { KINDS } from '../data/music.js';
import { canPlay, setKind, kindOf, setVolume, next, onTrack } from '../music.js';
import * as music from '../music.js';
import { setQuiet, pipe } from '../quiet.js';
import { isNative, resync } from '../native.js';
import { canShowOnLock } from '../nowplaying.js';
import { again, stop } from '../liftcoach.js';
import { seg } from './common.js';

const fail = () => toast('음악을 받지 못했습니다. 인터넷 연결을 확인해 주세요.');
const named = (s, label) => { s.setAttribute('aria-label', label); return s; };
export const kinds = (where, draw, listen) => named(seg(KINDS, kindOf(where), (v) => { setKind(where, v, { fail, listen }); save(); draw(); }), '배경 음악');
export const loud = (draw) => named(seg([[1, '작게'], [2, '보통'], [3, '크게']], S.settings.musicVol, (v) => { setVolume(v); save(); draw(); }), '음악 크기');
// 스위치 한 칸. get = 지금 값, set = 누르면 부른다
function sw(label, about, get, set) {
  const b = h('button', { class: 'switch', role: 'switch', 'aria-label': label, onclick: () => { set(); draw(); } }, h('i', {})), draw = () => { b.classList.toggle('on', !!get()); b.setAttribute('aria-checked', String(!!get())); };
  draw(); return h('div', { class: 'set' }, h('div', { class: 'grow' }, h('b', {}, label), h('p', { class: 'dim small' }, about)), b);
}
// 다른 앱의 소리와 함께 쓸 때 만지는 두 칸. after = 음성·음악 끄기를 바꾼 뒤 부른다
export const quietRows = (after) => [
  sw('음성·음악 끄기', isNative ? '음성 안내와 배경 음악을 한꺼번에 끕니다.' : '음성 안내와 배경 음악, 잠금화면 표시를 한꺼번에 끕니다.', () => S.settings.quiet, () => { setQuiet(!S.settings.quiet); after?.(); }),
  sw('알림음', '휴식이 끝나거나 동작이 바뀔 때 울립니다. 다른 앱의 소리와 함께 나옵니다. 폰이 무음이면 들리지 않을 수 있습니다.', () => S.settings.sound, () => { S.settings.sound = !S.settings.sound; save(); pipe(); }),
];
// 운동 자세 음성. 운동 중에 켜면 보고 있는 운동부터 바로 말한다. draw = 바꾼 뒤 부른다
export const coachRow = (draw) => sw('자세 음성 안내', '운동을 시작할 때 자세를, 쉬는 동안 다음 세트에서 신경 쓸 점을 읽어 줍니다. 다른 앱의 소리와 함께 나옵니다.', () => S.settings.voiceLift, () => { S.settings.voiceLift = !S.settings.voiceLift; save(); if (S.settings.voiceLift) again(); else stop(); draw?.(); });
// 웹 앱의 잠금화면 카드. 켜면 다른 앱의 소리가 멈추므로 처음에는 꺼져 있다
export const lockRow = () => !isNative && canShowOnLock && sw('잠금화면에 표시', '세트와 남은 휴식 시간을 띄우고, 잠겨 있어도 종료음을 울립니다. 대신 켜 두면 운동이나 스트레칭을 시작할 때 다른 앱의 음악과 유튜브가 멈춥니다.', () => S.settings.lockCard, () => { S.settings.lockCard = !S.settings.lockCard; save(); resync(S); });
// 음성·음악을 끈 동안 쓸 수 없는 칸은 흐리게 하고 누를 수 없게 한다
export const muted = (el) => { if (el) { el.inert = !!S.settings.quiet; el.classList.toggle('muted', !!S.settings.quiet); } return el; };
// after = 음성·음악을 끄거나 켠 뒤 부른다
export function musicPart(where, after) {
  const part = h('div', { class: 'voices' }, where === 'lift' && coachRow(), lockRow(), musicBox(where)), all = h('div', { class: 'voices' }, quietRows(() => { muted(part); after?.(); }), part); muted(part); return all;
}
function musicBox(where) {
  if (!canPlay) return null;
  const box = h('div', { class: 'voices' }), song = h('span', { class: 'dim small grow', 'aria-live': 'polite' });
  const name = () => { song.textContent = S.settings.quiet ? '음성·음악 끄기를 켜 두었습니다.' : music.yielded() ? '다른 앱의 소리를 끊지 않도록 멈춰 두었습니다. 들으려면 위에서 종류를 다시 누르세요.' : music.track ? `${music.track.name} · ${music.track.by}` : '음악을 받는 중입니다.'; };
  const draw = () => keepFocus(box, () => fill(box, h('h3', {}, '배경 음악'), !isNative && kindOf(where) && h('p', { class: 'dim small' }, '켜 둔 동안 다른 앱의 음악과 유튜브는 멈춥니다.'), kinds(where, draw), kindOf(where) && [h('div', { class: 'song' }, song, h('button', { class: 'text-btn', onclick: next }, '다음 곡')), h('h3', {}, '음악 크기'), loud(draw)]));
  draw(); name(); onTrack(name); return box;
}
export const musicSheet = (where, onclose) => sheet('소리', musicPart(where), { onclose: () => { onTrack(null); onclose?.(); } });
