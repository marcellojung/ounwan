// 3D 계산용 작은 도구 모음. 벡터는 [x,y,z], 행렬은 WebGL과 같은 열 우선 16칸 배열.
export const DEG = Math.PI / 180;
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const lerp = (a, b, t) => a + (b - a) * t;
export const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const mid = (a, b) => lerp3(a, b, 0.5);

export function slerp(a, b, t) {
  a = norm(a); b = norm(b);
  const c = Math.min(1, Math.max(-1, dot(a, b)));
  const o = Math.acos(c);
  if (o < 1e-3) return norm(lerp3(a, b, t));
  const s = Math.sin(o) || 1e-6;
  return norm(add(mul(a, Math.sin((1 - t) * o) / s), mul(b, Math.sin(t * o) / s)));
}

// v에서 n 방향 성분을 뺀 단위 벡터. 거의 평행하면 null.
export function ortho(v, n) {
  const r = sub(v, mul(n, dot(v, n)));
  return len(r) < 1e-3 ? null : norm(r);
}

// 3x3 회전은 [xAxis, yAxis, zAxis]로 표현한다.
export const ident3 = () => [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
export const apply3 = (m, v) => add(add(mul(m[0], v[0]), mul(m[1], v[1])), mul(m[2], v[2]));
export const mul3 = (a, b) => [apply3(a, b[0]), apply3(a, b[1]), apply3(a, b[2])];
export const rotX = (d) => { const c = Math.cos(d * DEG), s = Math.sin(d * DEG); return [[1, 0, 0], [0, c, s], [0, -s, c]]; };
export const rotY = (d) => { const c = Math.cos(d * DEG), s = Math.sin(d * DEG); return [[c, 0, -s], [0, 1, 0], [s, 0, c]]; };
export const rotZ = (d) => { const c = Math.cos(d * DEG), s = Math.sin(d * DEG); return [[c, s, 0], [-s, c, 0], [0, 0, 1]]; };

export const mat = (r, o, s = [1, 1, 1]) => [
  r[0][0] * s[0], r[0][1] * s[0], r[0][2] * s[0], 0,
  r[1][0] * s[1], r[1][1] * s[1], r[1][2] * s[1], 0,
  r[2][0] * s[2], r[2][1] * s[2], r[2][2] * s[2], 0,
  o[0], o[1], o[2], 1,
];

export function mul4(a, b) {
  const o = new Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  }
  return o;
}

export function perspective(fovDeg, aspect, near, far) {
  const f = 1 / Math.tan((fovDeg * DEG) / 2), nf = 1 / (near - far);
  return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0];
}

export function lookAt(eye, target) {
  const z = norm(sub(eye, target)), x = norm(cross([0, 1, 0], z)), y = cross(z, x);
  return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1];
}

// 법선 변환용 역전치 3x3 (열 우선 9칸)
export function normalMat(m) {
  const a = [m[0], m[1], m[2]], b = [m[4], m[5], m[6]], c = [m[8], m[9], m[10]];
  const x = cross(b, c), y = cross(c, a), z = cross(a, b);
  const s = dot(a, x) < 0 ? -1 : 1;
  return [...mul(x, s), ...mul(y, s), ...mul(z, s)];
}
