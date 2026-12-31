// 스트레칭과 운동의 음성 안내. 설정에서 AI 목소리를 골랐으면 미리 만든 음성 파일(js/voice)을, 아니면 폰에 든 한국어 음성을 쓴다.
import { S } from './store.js';
import { AI, VOICES } from './data/voices.js';
import { audio, wake, doze } from './sound.js';
import { duck } from './music.js';
import { stretch } from './speed.js';
const synth = typeof speechSynthesis === 'undefined' ? null : speechSynthesis;
let queue = [], now = null; // now = 지금 나오는 말. 멈추면 { stop }을 부른다

// 한국어 음성이 여러 개면 이름으로 보아 자연스러운 것부터 늘어놓는다.
const GOOD = [/premium|프리미엄/i, /enhanced|고품질|향상/i, /natural|neural|siri/i, /google|online/i, /yuna|유나/i];
function korean(list) {
  const rank = (v) => { const i = GOOD.findIndex((r) => r.test(`${v.name} ${v.voiceURI}`)); return (i < 0 ? GOOD.length : i) + (/super-compact/.test(v.voiceURI) ? 0.5 : 0); };
  return list.filter((v) => /^ko\b/i.test(v.lang.replace('_', '-'))).sort((a, b) => rank(a) - rank(b));
}
const phoneVoices = () => synth?.getVoices() || []; phoneVoices(); // 사파리·크롬은 처음 부른 뒤에야 목록을 채운다
export const onVoices = (fn) => { if (synth) synth.onvoiceschanged = fn; }; // 목록이 늦게 채워지면 알려 준다

// 설정에서 고르는 목소리: [{ id, name, about, ai }]. AI 목소리가 먼저이고, 고른 적이 없거나 고른 것이 이 폰에 없으면 맨 앞의 것을 쓴다.
const NAMES = { yuna: '유나', eddy: '에디', flo: '플로', grandma: '할머니', grandpa: '할아버지', reed: '리드', rocko: '로코', sandy: '샌디', shelley: '셸리' };
export function voiceChoices() {
  const ids = new Set(), names = new Map(), out = AI.map((v) => ({ id: v.id, name: v.name, about: v.about, ai: true }));
  for (const v of korean(phoneVoices())) {
    const short = v.name.replace(/\s*[-(]\s*(한국어|대한민국|Korean?\b).*$/i, '') || v.name, name = NAMES[short.toLowerCase()] || short, n = (names.get(name) || 0) + 1;
    if (ids.has(v.voiceURI) || (n > 1 && /super-compact/.test(v.voiceURI))) continue; // 같은 목소리를 두 번 알려 주는 기기가 있다. 사파리의 super-compact는 이름이 같은 것과 소리도 같다
    ids.add(v.voiceURI); names.set(name, n);
    out.push({ id: v.voiceURI, name: n > 1 ? `${name} ${n}` : name });
  }
  return out;
}
export const voiceNow = () => { const l = voiceChoices(); return l.find((v) => v.id === S.settings.voiceId) || l[0]; };
const phoneVoice = () => { const l = korean(phoneVoices()); return l.find((v) => v.voiceURI === S.settings.voiceId) || l[0] || null; };
const pack = () => { const id = S.settings.voiceId; return AI.find((v) => v.id === id) || (korean(phoneVoices()).some((v) => v.voiceURI === id) ? null : AI[0]); };

// ── AI 목소리 파일
const files = new Map(), bufs = new Map(), here = new Set(); // here = 다 받은 파일
let slow = 0; // 연달아 늦은 횟수. 두 번 늦으면 다 받은 파일만 쓴다
const url = (text, p = pack()) => (p && VOICES[text] ? `./js/voice/${p.dir}/${VOICES[text]}.${p.ext}` : null);
const file = (u) => { if (!files.has(u)) files.set(u, fetch(u).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((b) => { here.add(u); slow = 0; return b; }).catch((e) => { files.delete(u); throw e; })); return files.get(u); };
const fetchAll = (list) => { for (const u of list) if (u) file(u).catch(() => {}); };
// 다음에 할 말을 미리 받아 둔다. 끊겨도 폰 음성으로 이어지므로 오류는 넘긴다.
// 스트레칭(voice)과 운동(voiceLift)을 따로 켠다. 음성·음악 끄기를 켜면 둘 다 나오지 않는다
export const voiceOn = (k = 'voice') => S.settings[k] && !S.settings.quiet;
export function preload(texts, k) { if (voiceOn(k)) fetchAll(texts.map((t) => url(t))); }
export const preloadAll = (text) => fetchAll(AI.map((p) => url(text, p))); // 목소리를 고르는 동안 바로 들을 수 있게 모든 목소리로 받아 둔다
async function decode(ctx, u, rate) {
  const key = `${rate} ${u}`; if (bufs.has(key)) return bufs.get(key);
  let b = await ctx.decodeAudioData((await file(u)).slice(0));
  if (rate !== 1) { const x = stretch(b.getChannelData(0), rate, b.sampleRate); b = ctx.createBuffer(1, x.length, b.sampleRate); b.copyToChannel(x, 0); }
  bufs.set(key, b); if (bufs.size > 16) bufs.delete(bufs.keys().next().value); return b;
}
const speed = () => { const r = S.settings.voiceRate || 1; return r > 1 ? 1.18 : r < 1 ? 0.86 : 1; }; // 폰 목소리와 비슷한 만큼 느껴지게 한다
// 이 말을 하는 데 걸릴 시간(초). 목소리마다 글자 하나를 읽는 시간(pace)으로 어림한다
export const secs = (texts) => [texts].flat().join('').length * (pack()?.pace || 0.135) / speed();
async function clip(text, job, end) {
  const ctx = audio(), u = url(text); if (!ctx || !u) return false;
  await wake(); doze(10); // 소리를 낼 때만 통로를 연다(sound.js)
  if (now !== job) return true; if (ctx.state !== 'running' || (!job.fail && slow >= 2 && !here.has(u))) return false;
  try {
    const wait = new Promise((_, no) => setTimeout(() => { slow += here.has(u) ? 0 : 1; no(new Error('늦음')); }, job.fail ? 8000 : 1500)), b = await Promise.race([decode(ctx, u, speed()), wait]); if (now !== job) return true;
    if (ctx.state !== 'running') return false; // 전화 등으로 소리가 끊긴 상태
    const src = ctx.createBufferSource(); src.buffer = b; src.connect(ctx.destination); const quit = () => { src.onended = null; try { src.stop(); } catch { /* 이미 끝남 */ } }, late = setTimeout(() => { quit(); end(); }, b.duration * 1000 + 1500);
    src.onended = end; job.done = () => clearTimeout(late); job.stop = () => { clearTimeout(late); quit(); }; src.start(); doze(b.duration + 2); return true;
  } catch { return now !== job; }
}

// ── 폰 목소리
let cut = -Infinity; const quiet = () => { cut = performance.now(); synth.cancel(); }; // 사파리는 말을 끊자마자 새로 말하면 그 말을 빠뜨린다. 조금 띄운다
function phone(text, job, end) {
  if (!synth) return end();
  try {
    const u = new SpeechSynthesisUtterance(text), rate = S.settings.voiceRate || 1; u.lang = 'ko-KR'; u.voice = phoneVoice(); u.rate = rate; u.pitch = S.settings.voicePitch || 1; u.onend = u.onerror = end;
    const late = setTimeout(() => { u.onend = u.onerror = null; quiet(); end(); }, 3000 + text.length * 300 / Math.min(1, rate)); // 끝났다고 알려 주지 않는 기기가 있다
    let soon; job.stop = () => { clearTimeout(late); clearTimeout(soon); u.onend = u.onerror = null; quiet(); }; job.done = () => clearTimeout(late); job.u = u;
    const wait = cut + 120 - performance.now(); if (wait > 0) soon = setTimeout(() => synth.speak(u), wait); else synth.speak(u); // 아이폰은 첫 말을 누른 그 순간에 시작해야 하므로 끊은 적이 없으면 바로 한다
  } catch { end(); }
}
async function run() {
  if (now || !queue.length) { if (!now) duck(false); return; }
  const { text, fail, soft } = queue.shift(), job = { stop() {}, fail }; now = job; duck(true);
  const end = () => { if (now !== job) return; job.done?.(); now = null; run(); };
  if (url(text)) { if (await clip(text, job, end) || now !== job) return; if (fail) { hush(); return fail(); } if (soft) return end(); }
  phone(text, job, end);
}
export const talking = () => !!now || queue.length > 0;
export function hush() { queue = []; const j = now; now = null; j?.stop(); duck(false); }
// 하던 말을 멈추고 새로 말한다. after를 켜면 하던 말이 끝난 뒤에 잇는다. fail을 주면 AI 목소리를 못 받았을 때 폰 목소리로 바꾸지 않고 fail을 부른다(목소리를 고르며 들어 볼 때).
// on = 어느 쪽 설정을 따를지. force면 꺼 두었어도 말한다(직접 누른 듣기). soft면 AI 목소리를 못 받았을 때 폰 목소리로 바꾸지 않고 그 말을 건너뛴다.
export function say(texts, { after = false, fail, on, force, soft } = {}) {
  if (force ? S.settings.quiet : !voiceOn(on)) return;
  if (!after) hush();
  queue.push(...[texts].flat().filter(Boolean).map((text) => ({ text, fail, soft }))); run();
}
