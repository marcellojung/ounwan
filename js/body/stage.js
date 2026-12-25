// 화면에 보이는 3D 시범(Viewer)과 목록용 작은 그림(thumb)을 담당한다.
import { MOTIONS, POSE_MAP } from './motions.js';
import { solve, blend, full } from './rig.js';
import { buildProps } from './props.js';
import { Renderer } from './gl.js';
import { DEG, add, sub, len } from './math.js';

const cache = {};
function motion(id) {
  if (cache[id]) return cache[id];
  const m = MOTIONS[id], c = { ...m };
  if (m.loop) c.frames = m.loop.map(full); else { c.fa = full(m.A); c.fb = full(m.B); }
  c.frame = m.view || frameOf(c);
  return (cache[id] = c);
}
const ease = (t) => t * t * (3 - 2 * t);

export function poseAt(m, t) {
  if (m.frames) { const n = m.frames.length, x = (((t % 1) + 1) % 1) * n, i = Math.floor(x); return blend(m.frames[i], m.frames[(i + 1) % n], n > 4 ? x - i : ease(x - i)); }
  return blend(m.fa, m.fb, t);
}
export function sceneAt(m, t) {
  const { items, J } = solve(poseAt(m, t), m.hands);
  return { items: [...items, ...buildProps(m.props, J)], J };
}
// 시작·끝 자세의 관절이 모두 들어오도록 카메라가 볼 중심과 반지름을 정한다.
function frameOf(m) {
  const pts = [];
  for (const t of m.frames ? m.frames.map((_, i) => i / m.frames.length) : [0, 0.5, 1]) {
    const { J } = solve(poseAt(m, t), m.hands);
    pts.push(J.pelvis, J.head, J.neck);
    for (const s of ['a', 'b']) pts.push(J[s].El, J[s].Gr);
    for (const s of ['l', 'r']) pts.push(J[s].K, add(J[s].An, [0, -0.08, 0]));
  }
  const lo = [0, 1, 2].map((i) => Math.min(...pts.map((p) => p[i]))), hi = [0, 1, 2].map((i) => Math.max(...pts.map((p) => p[i])));
  const c = lo.map((v, i) => (v + hi[i]) / 2);
  return { c, r: Math.max(...pts.map((p) => len(sub(p, c)))) + ((m.props || []).some(([k]) => /bar$/.test(k)) ? 0.17 : 0.1) };
}
export function camera(frame, yaw, pitch, aspect, zoom = 1) {
  const fov = 26, f = Math.min(1, aspect), d = (frame.r / Math.sin((fov / 2) * DEG) / f) * 0.93 / zoom;
  const y = yaw * DEG, p = pitch * DEG;
  return { fov, target: frame.c, eye: add(frame.c, [Math.sin(y) * Math.cos(p) * d, Math.sin(p) * d, Math.cos(y) * Math.cos(p) * d]) };
}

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
  const job = queue.shift();
  if (!job) { running = false; return; }
  running = true;
  if (job.cv.isConnected || job.force) job.run();
  setTimeout(pump, 0);
}
function enqueue(cv, run, force) { queue.push({ cv, run, force }); if (!running) { running = true; requestAnimationFrame(pump); } }

export function drawThumb(id, heat, t = 0.5, px = 168) {
  const m = motion(id), r = offscreen(px, px); if (!r) return null;
  r.setHeat(heat);
  r.draw(sceneAt(m, m.frames ? m.at ?? 0.02 : t).items, camera(m.frame, m.cam[0], m.cam[1], 1, 1.06), { floor: false });
  return snapshot(r);
}
export function thumb(cv, id, heat, t) {
  const hit = thumbs.get(id);
  if (hit) { paint(cv, hit); return; }
  enqueue(cv, () => { let s = thumbs.get(id); if (!s) { s = drawThumb(id, heat, t); if (!s) return; thumbs.set(id, s); } paint(cv, s); });
}
// 재생 카드용 그림: 시작 자세(흐리게)와 끝 자세를 한 장에 겹쳐 움직임을 보여 준다.
export function motionArt(id, heat, size = 512) {
  const m = motion(id), n = Math.round(size * 0.74), cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = cv.height = size;
  const bg = g.createLinearGradient(0, 0, 0, size); bg.addColorStop(0, '#34343b'); bg.addColorStop(1, '#17171a'); g.fillStyle = bg; g.fillRect(0, 0, size, size);
  for (const [t, at, alpha] of [[0, 0, 0.5], [1, size - n, 1]]) {
    const r = offscreen(n, n); if (!r) return null;
    r.setHeat(heat); r.draw(sceneAt(m, m.frames ? t / 2 : t).items, camera(m.frame, m.cam[0], m.cam[1], 1, 1.08), { floor: false });
    g.globalAlpha = alpha; g.drawImage(r.canvas, at, at);
  }
  return cv.toDataURL('image/jpeg', 0.9);
}
// 앞·뒤 전신 그림. heat는 근육별 0~1.
export function bodyMap(cv, heat, back) {
  enqueue(cv, () => {
    const w = 440, h = 860, r = offscreen(w, h); if (!r) return;
    r.setHeat(heat);
    const { items } = solve(full(POSE_MAP));
    r.draw(items, camera({ c: [0, 0.9, 0], r: 0.93 }, back ? 158 : 22, 3, 1.0, 0.93), { floor: false });
    paint(cv, r.canvas);
  });
}

// ── 손가락으로 돌려 볼 수 있는 시범 화면
export class Viewer {
  constructor() {
    this.canvas = document.createElement('canvas'); this.canvas.className = 'stage-canvas';
    try { this.r = new Renderer(this.canvas); } catch { this.r = null; }
    this.speed = 1; this.playing = true; this.zoom = 1; this.time = 0;
    this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.r = null; });
    this.canvas.addEventListener('webglcontextrestored', () => { this.r = new Renderer(this.canvas); });
    const pts = new Map(); let pinch = 0;
    const c = this.canvas;
    c.addEventListener('pointerdown', (e) => { c.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); this.touched = true; });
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
    [this.yaw, this.pitch] = this.m.cam; this.zoom = 1;
    if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(this.tick); }
  }
  view(yaw, pitch = 8) { this.yaw = yaw; this.pitch = pitch; }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; }

  // 시간 → 동작 위치. 실제 반복처럼 내릴 때와 올릴 때, 멈추는 구간을 나눈다.
  phase() {
    const m = this.m;
    if (m.frames) return this.time / m.period;
    const [go, h1, back, h0] = m.hold ? [2.2, 2.6, 1.8, 0.7] : m.slow ? [2.2, 0.7, 2.2, 0.7] : [1.25, 0.35, 1.45, 0.4];
    let t = this.time % (go + h1 + back + h0);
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
    this.r.draw(sceneAt(this.m, this.phase()).items, camera(this.m.frame, this.yaw, this.pitch, w / h, this.zoom * (this.compact ? 1.0 : 0.98)), { floor: !this.compact });
  }
}
let shared;
export const viewer = () => (shared ||= new Viewer());
