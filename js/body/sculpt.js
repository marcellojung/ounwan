// 근육 모양 덩어리(타원체, 뿔 모양 캡슐)를 부드럽게 이어 붙여 몸 부위별 메시를 만든다.
// 외부 3D 모델 파일을 쓰지 않으므로 앱이 가볍고 오프라인에서도 그대로 동작한다.
import { rotX, rotY, rotZ, mul3 } from './math.js';

export const MUSCLES = ['neck', 'traps', 'shoulders', 'chest', 'back', 'lowerBack', 'biceps', 'triceps', 'forearms',
  'abs', 'obliques', 'glutes', 'quads', 'hamstrings', 'adductors', 'calves'];

const E = (e, r, m, k = 0.012, rot) => ({ e, r, m, k, rot });
const C = (a, b, ra, rb, m, k = 0.012) => ({ a, b, ra, rb, m, k });
const S = (p) => ({ ...p, sym: true });

// 좌표: 몸통은 아래 관절이 원점이고 +y가 위. 팔다리는 몸쪽 관절이 원점이고 -y가 끝쪽.
// +z가 앞, +x가 몸 바깥쪽(왼쪽 기준). 단위는 미터.
const PARTS = {
  pelvis: { cell: 0.0105, shorts: () => 1, prims: [
    E([0, 0.03, 0.0], [0.142, 0.1, 0.092]),
    S(E([0.066, -0.028, -0.062], [0.078, 0.088, 0.066], 'glutes', 0.014)),
    S(E([0.112, 0.022, -0.012], [0.045, 0.075, 0.064], 'glutes', 0.02)),
    S(E([0.028, 0.085, 0.074], [0.034, 0.05, 0.022], 'abs', 0.012)),
    S(C([0.09, 0, 0.01], [0.09, -0.05, 0.01], 0.078, 0.07, null, 0.03)),
    S(C([0.027, 0.06, -0.066], [0.027, 0.13, -0.07], 0.024, 0.024, 'lowerBack', 0.014)),
  ] },
  waist: { cell: 0.0095, prims: [
    E([0, 0.055, 0], [0.122, 0.125, 0.084]),
    S(E([0.031, -0.012, 0.074], [0.033, 0.029, 0.021], 'abs', 0.007)),
    S(E([0.032, 0.046, 0.078], [0.034, 0.028, 0.022], 'abs', 0.007)),
    S(E([0.033, 0.103, 0.082], [0.035, 0.028, 0.023], 'abs', 0.007)),
    S(E([0.096, 0.045, 0.018], [0.039, 0.092, 0.058], 'obliques', 0.012)),
    S(C([0.029, -0.04, -0.068], [0.03, 0.14, -0.078], 0.026, 0.026, 'lowerBack', 0.012)),
  ] },
  chest: { cell: 0.0105, prims: [
    E([0, 0.115, -0.006], [0.148, 0.185, 0.102]),
    S(E([0.033, 0.028, 0.086], [0.034, 0.03, 0.02], 'abs', 0.008)),
    S(E([0.078, 0.158, 0.072], [0.09, 0.066, 0.042], 'chest', 0.007, [0, 18, 14])),
    S(E([0.074, 0.198, 0.05], [0.082, 0.042, 0.036], 'chest', 0.014, [0, 14, 0])),
    S(E([0.118, 0.075, -0.05], [0.056, 0.135, 0.062], 'back', 0.01, [0, 0, 8])),
    S(E([0.075, 0.12, -0.088], [0.066, 0.09, 0.03], 'back', 0.012)),
    S(E([0.036, 0.185, -0.092], [0.042, 0.105, 0.028], 'traps', 0.008)),
    S(C([0.028, 0.305, -0.03], [0.145, 0.243, -0.022], 0.036, 0.032, 'traps', 0.016)),
    S(C([0.029, -0.03, -0.078], [0.03, 0.09, -0.092], 0.025, 0.02, 'lowerBack', 0.012)),
    S(E([0.158, 0.222, -0.01], [0.05, 0.05, 0.05], null, 0.03)),
  ] },
  head: { cell: 0.0085, prims: [
    C([0, -0.02, -0.018], [0, 0.11, 0.0], 0.058, 0.05, 'neck', 0.02),
    S(C([0.045, -0.01, 0.0], [0.045, 0.1, -0.012], 0.018, 0.018, 'neck', 0.014)),
    E([0, 0.196, -0.004], [0.073, 0.09, 0.091], null, 0.02),
    E([0, 0.142, 0.03], [0.053, 0.062, 0.058], null, 0.025),
    E([0, 0.108, 0.06], [0.026, 0.02, 0.024], null, 0.02),
    E([0, 0.196, 0.074], [0.05, 0.012, 0.016], null, 0.016),
    C([0, 0.188, 0.088], [0, 0.162, 0.101], 0.007, 0.012, null, 0.012),
    S(E([0.074, 0.17, -0.004], [0.01, 0.026, 0.017], null, 0.006)),
  ] },
  upperArm: { cell: 0.0085, prims: [
    C([0, 0, 0], [0, -0.3, 0], 0.045, 0.034, null, 0.02),
    E([0.026, -0.018, 0.0], [0.046, 0.082, 0.045], 'shoulders', 0.012),
    E([0.002, -0.02, 0.03], [0.044, 0.076, 0.036], 'shoulders', 0.009),
    E([0.002, -0.018, -0.03], [0.044, 0.074, 0.036], 'shoulders', 0.009),
    E([-0.004, -0.175, 0.023], [0.034, 0.088, 0.034], 'biceps', 0.008),
    E([0.016, -0.15, -0.024], [0.03, 0.098, 0.035], 'triceps', 0.008),
    E([-0.018, -0.17, -0.02], [0.026, 0.092, 0.032], 'triceps', 0.008),
    E([0, -0.3, 0], [0.036, 0.036, 0.036], null, 0.016),
  ] },
  forearm: { cell: 0.0085, prims: [
    C([0, 0, 0], [0, -0.26, 0], 0.036, 0.024, null, 0.02),
    E([0.015, -0.068, 0.01], [0.029, 0.084, 0.03], 'forearms', 0.01),
    E([-0.014, -0.078, 0.004], [0.027, 0.086, 0.031], 'forearms', 0.01),
    E([0, -0.075, -0.018], [0.026, 0.08, 0.024], 'forearms', 0.012),
  ] },
  fist: { cell: 0.0075, prims: [
    C([0, 0.01, 0], [0, -0.05, 0], 0.024, 0.03, null, 0.02),
    E([0, -0.068, -0.004], [0.042, 0.036, 0.026], null, 0.02),
    C([-0.032, -0.088, 0.018], [0.032, -0.088, 0.018], 0.019, 0.021, null, 0.012),
    C([0.034, -0.05, 0.018], [0.008, -0.07, 0.04], 0.013, 0.012, null, 0.01),
  ] },
  palm: { cell: 0.0075, prims: [
    C([0, 0.01, 0], [0, -0.03, 0], 0.024, 0.024, null, 0.02),
    E([0, -0.062, 0], [0.041, 0.05, 0.017], null, 0.02),
    E([0, -0.115, 0.004], [0.037, 0.058, 0.012], null, 0.016),
    C([0.032, -0.045, 0.006], [0.056, -0.088, 0.016], 0.013, 0.01, null, 0.012),
  ] },
  thigh: { cell: 0.0105, shorts: (y) => Math.min(1, Math.max(0, (y + 0.175) / 0.008)), prims: [
    C([0, 0, 0], [0, -0.44, 0], 0.074, 0.046, null, 0.02),
    E([0.002, -0.2, 0.036], [0.044, 0.175, 0.048], 'quads', 0.01),
    E([0.043, -0.225, 0.01], [0.038, 0.165, 0.052], 'quads', 0.009),
    E([-0.03, -0.335, 0.028], [0.031, 0.075, 0.036], 'quads', 0.009),
    E([0.026, -0.235, -0.043], [0.034, 0.16, 0.038], 'hamstrings', 0.008),
    E([-0.022, -0.235, -0.043], [0.033, 0.16, 0.038], 'hamstrings', 0.008),
    E([-0.044, -0.13, -0.002], [0.038, 0.125, 0.05], 'adductors', 0.012),
    E([0, -0.438, 0.01], [0.046, 0.048, 0.046], null, 0.014),
  ] },
  shin: { cell: 0.0095, prims: [
    C([0, 0, 0], [0, -0.43, 0], 0.045, 0.031, null, 0.02),
    E([0.021, -0.115, -0.036], [0.033, 0.1, 0.037], 'calves', 0.008),
    E([-0.02, -0.125, -0.036], [0.034, 0.112, 0.039], 'calves', 0.008),
    E([0, -0.21, -0.026], [0.036, 0.11, 0.026], 'calves', 0.012),
    E([0.014, -0.15, 0.022], [0.024, 0.13, 0.022], null, 0.012),
    E([0, -0.43, 0], [0.034, 0.034, 0.036], null, 0.012),
  ] },
  foot: { cell: 0.0085, floor: -0.083, prims: [
    C([0, 0, 0], [0, -0.045, -0.03], 0.034, 0.036, null, 0.02),
    C([0, -0.055, -0.035], [0.002, -0.06, 0.1], 0.032, 0.036, null, 0.02),
    C([0, -0.01, 0.01], [0.002, -0.052, 0.1], 0.034, 0.03, null, 0.02),
    E([-0.008, -0.064, 0.145], [0.04, 0.02, 0.042], null, 0.02),
  ] },
};

function expand(prims) {
  const out = [];
  for (const p of prims) {
    const base = { ...p };
    if (base.e && base.rot) base.R = mul3(mul3(rotY(base.rot[1]), rotX(base.rot[0])), rotZ(base.rot[2]));
    out.push(base);
    if (p.sym) {
      const f = (v) => [-v[0], v[1], v[2]];
      const q = { ...p };
      if (q.e) q.e = f(q.e); else { q.a = f(q.a); q.b = f(q.b); }
      if (q.e && q.rot) q.R = mul3(mul3(rotY(-q.rot[1]), rotX(q.rot[0])), rotZ(-q.rot[2]));
      out.push(q);
    }
  }
  return out;
}

function primDist(p, x, y, z) {
  if (p.e) {
    let a = x - p.e[0], b = y - p.e[1], c = z - p.e[2];
    if (p.R) {
      const R = p.R;
      const u = a * R[0][0] + b * R[0][1] + c * R[0][2], v = a * R[1][0] + b * R[1][1] + c * R[1][2], w = a * R[2][0] + b * R[2][1] + c * R[2][2];
      a = u; b = v; c = w;
    }
    const r = p.r;
    const k0 = Math.hypot(a / r[0], b / r[1], c / r[2]);
    const k1 = Math.hypot(a / (r[0] * r[0]), b / (r[1] * r[1]), c / (r[2] * r[2]));
    return k1 < 1e-9 ? -Math.min(r[0], r[1], r[2]) : (k0 * (k0 - 1)) / k1;
  }
  const bx = p.b[0] - p.a[0], by = p.b[1] - p.a[1], bz = p.b[2] - p.a[2];
  const px = x - p.a[0], py = y - p.a[1], pz = z - p.a[2];
  const t = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
  return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (p.ra + (p.rb - p.ra) * t);
}

function build(part) {
  const prims = expand(part.prims);
  const field = (x, y, z) => {
    let d = 1e3;
    for (const p of prims) {
      const q = primDist(p, x, y, z);
      const h = Math.max(p.k - Math.abs(d - q), 0) / p.k;
      d = Math.min(d, q) - h * h * p.k * 0.25;
    }
    return part.floor !== undefined ? Math.max(d, part.floor - y) : d;
  };
  const lo = [1e3, 1e3, 1e3], hi = [-1e3, -1e3, -1e3];
  for (const p of prims) {
    const pts = p.e ? [[p.e, Math.max(...p.r)]] : [[p.a, p.ra], [p.b, p.rb]];
    for (const [c, r] of pts) for (let i = 0; i < 3; i++) {
      const rr = p.e && !p.rot ? p.r[i] : r;
      lo[i] = Math.min(lo[i], c[i] - rr); hi[i] = Math.max(hi[i], c[i] + rr);
    }
  }
  const s = part.cell;
  for (let i = 0; i < 3; i++) { lo[i] -= s * 2.5; hi[i] += s * 2.5; }
  const nx = Math.ceil((hi[0] - lo[0]) / s) + 1, ny = Math.ceil((hi[1] - lo[1]) / s) + 1, nz = Math.ceil((hi[2] - lo[2]) / s) + 1;
  const grid = new Float32Array(nx * ny * nz);
  const id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) grid[id(i, j, k)] = field(lo[0] + i * s, lo[1] + j * s, lo[2] + k * s);

  // 표면이 지나는 칸마다 점 하나를 두고, 부호가 바뀌는 모서리마다 사각형을 잇는다.
  const vert = new Int32Array(nx * ny * nz).fill(-1);
  const pos = [], idx = [];
  const corner = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const edge = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const v = corner.map(([a, b, c]) => grid[id(i + a, j + b, k + c)]);
    let n = 0, x = 0, y = 0, z = 0;
    for (const [a, b] of edge) {
      if (v[a] < 0 === v[b] < 0) continue;
      const t = v[a] / (v[a] - v[b]), A = corner[a], B = corner[b];
      x += A[0] + (B[0] - A[0]) * t; y += A[1] + (B[1] - A[1]) * t; z += A[2] + (B[2] - A[2]) * t; n++;
    }
    if (!n) continue;
    vert[id(i, j, k)] = pos.length / 3;
    pos.push(lo[0] + (i + x / n) * s, lo[1] + (j + y / n) * s, lo[2] + (k + z / n) * s);
  }
  const quad = (a, b, c, d, flip) => { if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const a = grid[id(i, j, k)] < 0;
    if (a !== grid[id(i + 1, j, k)] < 0) quad(vert[id(i, j - 1, k - 1)], vert[id(i, j, k - 1)], vert[id(i, j, k)], vert[id(i, j - 1, k)], !a);
    if (a !== grid[id(i, j + 1, k)] < 0) quad(vert[id(i - 1, j, k - 1)], vert[id(i - 1, j, k)], vert[id(i, j, k)], vert[id(i, j, k - 1)], !a);
    if (a !== grid[id(i, j, k + 1)] < 0) quad(vert[id(i - 1, j - 1, k)], vert[id(i, j - 1, k)], vert[id(i, j, k)], vert[id(i - 1, j, k)], !a);
  }

  const count = pos.length / 3;
  const P = new Float32Array(pos), N = new Float32Array(count * 3), shade = new Float32Array(count * 2);
  const weights = new Float32Array(count * MUSCLES.length);
  for (let v = 0; v < count; v++) {
    const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], e = 0.003;
    let a = field(x + e, y, z) - field(x - e, y, z), b = field(x, y + e, z) - field(x, y - e, z), c = field(x, y, z + e) - field(x, y, z - e);
    const l = Math.hypot(a, b, c) || 1; a /= l; b /= l; c /= l;
    N.set([a, b, c], v * 3);
    // 근육 사이 골이 어둡게 보이도록 점마다 가려진 정도를 미리 계산한다.
    let occ = 0;
    for (const [h, w] of [[0.008, 26], [0.02, 12], [0.045, 4]]) occ += Math.max(0, h - field(x + a * h, y + b * h, z + c * h)) * w;
    shade[v * 2] = Math.max(0.28, 1 - occ);
    shade[v * 2 + 1] = part.shorts ? part.shorts(y) : 0;
    const ds = prims.map((p) => primDist(p, x, y, z)), dm = Math.min(...ds);
    let sum = 0;
    const ws = ds.map((d) => { const w = Math.exp(-(d - dm) / 0.0028); sum += w; return w; });
    prims.forEach((p, i) => { if (p.m) weights[v * MUSCLES.length + MUSCLES.indexOf(p.m)] += ws[i] / sum; });
  }
  return { pos: P, normal: N, shade, weights, index: new Uint16Array(idx) };
}

let cache;
export function bodyParts() {
  if (!cache) { cache = {}; for (const k in PARTS) cache[k] = build(PARTS[k]); }
  return cache;
}
