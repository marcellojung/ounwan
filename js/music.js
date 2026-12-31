// 배경 음악. 스트레칭과 운동에서 따로 고르고, 트레이너가 말하는 동안에는 작아진다.
import { S } from './store.js';
import { audio } from './sound.js';
import { silentWav, video, resumed, music as card } from './nowplaying.js';
import { TRACKS } from './data/music.js';
export const canPlay = typeof Audio === 'function';
const at = {}, urls = new Map(), LOUD = { 1: 0.22, 2: 0.45, 3: 0.9 };
let ours = true, away = false; // ours = 이 앱이 멈춰 둔 것, away = 다른 앱이 소리를 내서 양보하는 중(nowplaying.js와 같다)
let el, gain, scene = '', kind = '', held = false, talk = false, job = 0, off = 0, ready = false;
export let track = null; // 지금 나오는 곡
let changed = null; export const onTrack = (fn) => { changed = fn; };

// 파일을 통째로 받아서 튼다. 사파리는 저장해 둔 파일을 나눠 달라고 하면 못 읽는다
const file = (t) => { if (!urls.has(t.file)) urls.set(t.file, fetch('./js/music/' + t.file).then((r) => { if (!r.ok) throw new Error(r.status); return r.blob(); }).then((b) => URL.createObjectURL(b)).catch((e) => { urls.delete(t.file); throw e; })); return urls.get(t.file); };
const list = (k) => TRACKS.filter((t) => t.kind === k), pickAt = (k, n) => { const l = list(k); return l[((n % l.length) + l.length) % l.length]; };
const level = () => (kind && !held ? (LOUD[S.settings.musicVol] || LOUD[2]) * (talk ? 0.35 : 1) : 0);
function volume(sec = 0.15) { const v = level(); if (gain) gain.gain.setTargetAtTime(v, gain.context.currentTime, sec); else if (el) el.volume = v; }
export const yielded = () => away;
const take = () => { if (!away) return; away = false; if (kind) { card.on = true; card.session('playback'); changed?.(); } }; // 양보를 거두고 다시 낸다
const halt = () => { if (el && !el.paused) { ours = true; el.pause(); } };
const go = () => { ours = false; card.session('playback'); el.play().catch((e) => { if (e?.name === 'NotAllowedError' && el.paused) ours = true; }); };
const giveWay = () => { away = ours = true; el.pause(); card.on = false; card.session('transient'); changed?.(); }; // pause()를 또 부르는 까닭은 nowplaying.js에
function setup() {
  if (!el) {
    el = new Audio(); el.addEventListener('ended', () => { if (ready) next(); });
    el.addEventListener('play', () => { if (away) halt(); });
    el.addEventListener('pause', () => { if (video()) ours = true; if (kind && !ours && el.paused && !el.ended) giveWay(); });
  }
  const ctx = audio(); // 아이폰은 재생기의 소리 크기를 바꿀 수 없어 음성과 같은 통로로 낸다
  if (ctx?.createMediaElementSource && !gain) { gain = ctx.createGain(); gain.gain.value = 0; ctx.createMediaElementSource(el).connect(gain).connect(ctx.destination); el.volume = 1; }
}
// 화면을 누른 순간에만 재생을 허용하는 폰이 있어, 멈춰 있으면 누를 때마다 다시 켠다
export function kick() { if (!kind || held || away || !el || video()) return; card.check(); if (away) return; setup(); if (ready && el.paused && !el.ended) go(); volume(); }
// asleep = 곡만 준비해 두고 틀지는 않는다
async function start(fail, asleep = false) {
  const mine = ++job, k = kind, l = list(k); away = asleep; clearTimeout(off); setup(); if (!asleep) { card.on = true; card.session('playback'); }
  ready = false; if (!el.src) { el.src = URL.createObjectURL(new Blob([silentWav(1)], { type: 'audio/wav' })); if (!asleep) go(); } // 누른 순간에 한 번 켜 두면, 다 받은 뒤에도 재생할 수 있다
  at[k] ??= Math.floor(Math.random() * l.length);
  for (let n = 0; n < l.length; n++) {
    const t = pickAt(k, at[k]); let u; try { u = await file(t); } catch { if (mine !== job) return; at[k]++; continue; } // 못 받으면 받아 둔 다른 곡으로
    if (mine !== job) return;
    el.src = u; ready = ours = true; track = t; changed?.(); if (!held && !away) go(); volume(0.6);
    file(pickAt(k, at[k] + 1)).catch(() => {}); return;
  }
  track = null; changed?.(); fail?.();
}
export function next() { if (!kind) return; at[kind] = (at[kind] || 0) + 1; start(); }
function stop() { job++; kind = ''; track = null; ready = away = false; changed?.(); if (!el) return; clearTimeout(off); if (S.settings.quiet) halt(); else { volume(0.1); off = setTimeout(() => { if (!kind) halt(); }, 500); } card.on = false; card.session('transient'); }
function use(k, fail, asleep) { k = canPlay && !S.settings.quiet && list(k).length ? k : ''; if (k === kind) return kick(); if (!k) return stop(); kind = k; start(fail, asleep); }

// 멈춤. 따라 하기를 멈추면 음악도 멈춘다
export function hold(v) { held = v; if (!el || !kind) return; clearTimeout(off); if (v) { volume(0.05); off = setTimeout(() => { if (held) halt(); }, 250); } else kick(); }
// 말하는 동안 줄인다
export function duck(v) { if (talk === v) return; talk = v; volume(v ? 0.08 : 0.4); }
const KEY = { stretch: 'musicStretch', lift: 'musicLift' };
// 화면이 바뀔 때 부른다. 운동 음악은 운동을 접어 두고 다른 화면을 봐도 이어진다
let first = true;
export function onScreen(name) {
  const a = S.active, lifting = !!a && !a.editId && a.items.length > 0, to = name === 'play' ? 'stretch' : lifting && (name === 'workout' || scene === 'lift') ? 'lift' : '';
  if (to !== scene) { held = false; take(); } scene = to;
  const again = first && to === 'lift' && resumed(a.start); first = false; if (again) use(S.settings[KEY.lift], null, true); else tune(); // again = 하던 운동을 이어서 연 것. nowplaying.js의 resumed와 같은 까닭으로 틀지 않는다
}
export const tune = () => use(scene && S.settings[KEY[scene]]); // 지금 화면에 맞는 음악으로
export function setKind(where, k, { fail, listen } = {}) { S.settings[KEY[where]] = k; take(); clearTimeout(trial); if (listen && scene !== where) { held = false; use(k, fail); if (k) trial = setTimeout(tune, 15000); } else if (scene === where) use(k, fail); }
let trial; // 설정에서 고르면 15초만 들려준다
export function setVolume(v) { S.settings.musicVol = v; volume(); }
export const kindOf = (where) => S.settings[KEY[where]] || '';
card.check = () => { if (kind && ready && !held && !away && el.paused && !el.ended && (!ours || card.lost?.())) giveWay(); }; // 알림음 통로를 다시 열기 전에 본다
card.pause = () => { if (kind) halt(); }; card.play = () => { take(); kick(); };
