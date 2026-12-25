// 화면에 보이는 3D 시범(Viewer)과 목록용 작은 그림(thumb)을 담당한다.
import { MOTIONS, POSE_MAP } from './motions.js';
import { BASIC_MOTIONS } from '../data/basics.js';
import { marksOf, lookAtPart } from './marks.js';
import { solve, blend, full, prep } from './rig.js';
import { buildProps } from './props.js';
import { Renderer, bodyReady, loadBody } from './gl.js';
import { fit, fitUnder, camera, distFor, bodyPts, itemPts, HELD } from './fit.js';

const cache = {};
export const prepared = (id) => motion(id);
function motion(id) {
  if (cache[id]) return cache[id];
  const m = MOTIONS[id] || BASIC_MOTIONS[id], c = { ...m, ...prep(m) };
  c.pts = {};
  return (cache[id] = c);
}
const ease = (t) => t * t * (3 - 2 * t);

export function poseAt(m, t) {
  if (m.frames) { const n = m.frames.length, x = (((t % 1) + 1) % 1) * n, i = Math.floor(x); return blend(m.frames[i], m.frames[(i + 1) % n], n > 4 ? x - i : ease(x - i)); }
  return blend(m.fa, m.fb, t);
}
// 쥔 기구를 보고 봉의 방향과 쥐는 법을 정한다. 동작에 grip이 적혀 있으면 그대로 쓴다.
export function holdOf(m) {
  if (m.hold3) return m.hold3;
  const has = (re) => (m.props || []).find(([k]) => re.test(k)), p = has(/^(bar|backbar|handle|grip|db|db1|lever|rope)$/) || has(/^(cable|band|bandFoot)$/), [k, o = {}] = p || [], ax = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }[o.ax];
  const side = k === 'rope' || k === 'cable' || k === 'db1' || (k === 'db' && o.ax && o.ax !== 'x') || (k === 'grip' && o.ax && o.ax !== 'x');
  return (m.hold3 = { grip: m.grip || (side ? 'side' : 'over'), axis: k ? ax || [1, 0, 0] : null });
}
export function sceneAt(m, t) {
  const { J } = solve(poseAt(m, t), m.hands, holdOf(m));
  return { items: buildProps(m.props, J), J };
}
// 카메라가 담아야 할 것. t를 주면 그 자세만, 없으면 움직이는 내내.
function ptsOf(m, t = null) {
  const key = t === null ? 'all' : t.toFixed(2); if (m.pts[key]) return m.pts[key];
  const held = (m.props || []).filter(([k]) => HELD.test(k)), n = m.frames ? Math.max(8, m.frames.length * 2) : 0;
  return (m.pts[key] = (t !== null ? [t] : n ? Array.from({ length: n }, (_, i) => i / n) : [0, 0.25, 0.5, 0.75, 1]).flatMap((x) => { const { J } = solve(poseAt(m, x), m.hands, holdOf(m)); return [...bodyPts(J), ...itemPts(buildProps(held, J))]; }));
}
export const fitCamera = (m, yaw, pitch, aspect, { t = null, zoom = 1, mx, my } = {}) => camera(fit(ptsOf(m, t), yaw, pitch, aspect, mx, my), yaw, pitch, aspect, zoom);
export { camera };

// ── 목록용 그림: WebGL 화면 하나를 돌려 쓰며 필요한 것만 그린다.
let off, offFail = false;
const thumbs = new Map(), queue = [];
let running = false;
function offscreen(w, h) {
  if (offFail) return null;
  try { off ||= new Renderer(document.createElement('canvas')); } catch { offFail = true; return null; }
  if (off.canvas.width !== w || off.canvas.height !== h) { off.canvas.width = w; off.canvas.height = h; }
  return off;
}
function paint(cv, src) { cv.width = src.width; cv.height = src.height; cv.getContext('2d').drawImage(src, 0, 0); }
function snapshot(r) { const c = document.createElement('canvas'); paint(c, r.canvas); return c; }
function pump() {
  if (!bodyReady.done) { loadBody(); running = true; bodyReady.then(pump); return; }
  let job; do job = queue.shift(); while (job && !job.cv.isConnected && !job.force); // 이미 떠난 화면의 그림은 건너뛴다
  if (!job) { running = false; return; }
  running = true;
  job.run();
  setTimeout(pump, 0);
}
function enqueue(cv, run, force) { queue.push({ cv, run, force }); if (!running) { running = true; requestAnimationFrame(pump); } }

export function drawThumb(id, heat, t = 0.5, px = 168, xray = false) {
  const m = motion(id), r = offscreen(px, px); if (!r) return null;
  r.setHeat(heat);
  const at = m.frames ? m.at ?? 0.02 : t;
  r.draw(sceneAt(m, at), fitCamera(m, m.cam[0], m.cam[1], 1, { t: at, mx: 0.96, my: 0.96 }), { floor: false, xray });
  return snapshot(r);
}
export function thumb(cv, id, heat, t, xray) {
  const hit = thumbs.get(id);
  if (hit) { paint(cv, hit); return; }
  enqueue(cv, () => { let s = thumbs.get(id); if (!s) { s = drawThumb(id, heat, t, undefined, xray); if (!s) return; thumbs.set(id, s); } paint(cv, s); });
}
// 재생 카드용 그림: 시작 자세(흐리게)와 끝 자세를 한 장에 겹쳐 움직임을 보여 준다.
export function motionArt(id, heat, size = 512) {
  const m = motion(id), n = Math.round(size * 0.74), cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = cv.height = size;
  const bg = g.createLinearGradient(0, 0, 0, size); bg.addColorStop(0, '#34343b'); bg.addColorStop(1, '#17171a'); g.fillStyle = bg; g.fillRect(0, 0, size, size);
  for (const [t, at, alpha] of [[0, 0, 0.5], [1, size - n, 1]]) {
    const r = offscreen(n, n); if (!r) return null;
    r.setHeat(heat); r.draw(sceneAt(m, m.frames ? t / 2 : t), fitCamera(m, m.cam[0], m.cam[1], 1), { floor: false });
    g.globalAlpha = alpha; g.drawImage(r.canvas, at, at);
  }
  return cv.toDataURL('image/jpeg', 0.9);
}
// 앞·뒤 전신 그림. heat는 근육별 0~1.
export function bodyMap(cv, heat, back) {
  enqueue(cv, () => {
    const w = 440, h = 860, r = offscreen(w, h); if (!r) return;
    r.setHeat(heat);
    const { J } = solve(full(POSE_MAP), 'palm');
    r.draw({ items: [], J }, camera({ c: [0, 0.9, 0], r: 0.93 }, back ? 158 : 22, 3, 1.0, 0.93), { floor: false });
    paint(cv, r.canvas);
  });
}

// ── 손가락으로 돌려 볼 수 있는 시범 화면
const beat = (m) => (m.hold ? [2.2, 2.6, 1.8, 0.7] : m.slow ? [2.2, 0.7, 2.2, 0.7] : [1.25, 0.35, 1.45, 0.4]);
export const cycle = (m) => (m.frames ? m.period : beat(m).reduce((a, b) => a + b)); // 한 번 하는 데 걸리는 시간(초)
const wide = globalThis.matchMedia?.('(orientation: landscape) and (min-width: 560px) and (max-height: 560px)');
export class Viewer {
  constructor() {
    this.canvas = document.createElement('canvas'); this.canvas.className = 'stage-canvas';
    try { this.r = new Renderer(this.canvas); } catch { this.r = null; }
    this.speed = 1; this.playing = true; this.zoom = 1; this.time = 0;
    this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.r = null; });
    this.canvas.addEventListener('webglcontextrestored', () => { this.r = new Renderer(this.canvas); });
    const pts = new Map(); let pinch = 0;
    const c = this.canvas;
    c.addEventListener('pointerdown', (e) => { c.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); this.touched = true; this.aim = null; });
    c.addEventListener('pointermove', (e) => {
      const o = pts.get(e.pointerId); if (!o) return;
      if (pts.size === 1) { this.yaw -= (e.clientX - o[0]) * 0.55; this.pitch = Math.min(80, Math.max(-8, this.pitch + (e.clientY - o[1]) * 0.35)); }
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) this.zoom = Math.min(2.6, Math.max(0.7, this.zoom * (d / pinch))); pinch = d; }
    });
    const up = (e) => { pts.delete(e.pointerId); pinch = 0; };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    this.tick = this.tick.bind(this);
  }

  show(id, heat, { compact = false } = {}) {
    if (this.id !== id) { this.time = 0; }
    this.id = id; this.m = motion(id); this.heat = heat; this.compact = compact;
    [this.yaw, this.pitch] = this.m.cam; this.zoom = 1; this.xray = false; this.marks = ''; this.bad = false; this.at = null; this.look = null; this.aim = null; this.focus = null; this.corner = null;
    if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(this.tick); }
  }
  view(yaw, pitch = 8) { this.yaw = yaw; this.pitch = pitch; this.aim = null; }
  // 부드럽게 카메라를 옮긴다. look은 가까이 볼 곳(marks.js), 없으면 전체.
  glide(yaw, pitch, look = null) { yaw = this.yaw + ((((yaw - this.yaw) % 360) + 540) % 360) - 180; this.aim = [yaw, pitch]; this.zoom = 1; this.look = look; }
  // 같은 자리에서 다른 동작으로 바꾼다(바른 자세 ↔ 틀린 자세)
  swap(id, bad = false) { this.id = id; this.m = motion(id); this.bad = bad; }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; }

  // 시간 → 동작 위치. 실제 반복처럼 내릴 때와 올릴 때, 멈추는 구간을 나눈다.
  phase() {
    const m = this.m;
    if (m.frames) return this.time / m.period;
    const [go, h1, back] = beat(m);
    let t = this.time % cycle(m);
    if (t < go) return ease(t / go); t -= go;
    if (t < h1) return 1; t -= h1;
    if (t < back) return 1 - ease(t / back);
    return 0;
  }
  tick(now) {
    this.raf = 0;
    if (!this.canvas.isConnected) return;
    this.raf = requestAnimationFrame(this.tick);
    const dt = Math.min(0.1, (now - this.last) / 1000); this.last = now;
    if (this.playing) this.time += dt * this.speed;
    if (!this.r || document.hidden) return;
    const c = this.canvas, k = Math.min(2, devicePixelRatio || 1), w = Math.round(c.clientWidth * k), h = Math.round(c.clientHeight * k);
    if (!w || !h) return;
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    this.r.setHeat(this.heat);
    const k2 = 1 - Math.exp(-dt * 5.5);
    if (this.aim) { this.yaw += (this.aim[0] - this.yaw) * k2; this.pitch += (this.aim[1] - this.pitch) * k2; }
    // at이 있으면 그 자세로 천천히 가서 멈춘다
    const goal = this.phase(); this.pos = this.at === null || this.at === undefined || this.m.frames ? (this.pos === undefined || this.m.frames ? goal : Math.abs(goal - this.pos) < 0.02 || !this.at0 ? goal : this.pos + (goal - this.pos) * k2) : (this.pos ?? 0) + (this.at - (this.pos ?? 0)) * k2;
    this.at0 = this.at !== null && this.at !== undefined ? true : this.at0 && Math.abs(goal - this.pos) > 0.02;
    const scene = sceneAt(this.m, this.pos), part = this.look && lookAtPart(this.look, scene.J), hold = this.at === null || this.at === undefined || this.m.frames ? null : this.at;
    // 평소에는 몸 전체, look이 있으면 그 부위. 가로 모드는 양옆이 흐려지므로 더 안쪽에 맞춘다.
    const F = part ? { c: part[0], d: distFor(part[1], w / h) } : fitUnder(ptsOf(this.m, hold), this.yaw, this.pitch, c.clientWidth, c.clientHeight, this.corner, wide?.matches ? 0.8 : undefined);
    this.focus = !this.focus ? F : { c: this.focus.c.map((v, i) => v + (F.c[i] - v) * k2), d: this.focus.d + (F.d - this.focus.d) * k2 };
    if (this.marks) scene.marks = marksOf(this.marks, scene.J, this.bad);
    this.r.draw(scene, camera(this.focus, this.yaw, this.pitch, w / h, this.zoom), { floor: !this.compact, xray: this.xray });
  }
}
let shared;
export const viewer = () => (shared ||= new Viewer());
