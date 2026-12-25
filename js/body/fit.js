// 카메라 맞추기: 몸 전체와 손에 든 기구가 화면 밖으로 나가지 않는 가장 가까운 자리를 계산한다.
import { DEG, add, sub, mul, dot, mid } from './math.js';
export const FOV = 26;
const T = Math.tan((FOV / 2) * DEG);
// 손과 함께 움직이는 기구. 케이블 기둥이나 매트처럼 서 있는 것은 잘려도 된다.
export const HELD = /^(bar|backbar|db|db1|handle|grip)$/;

// 몸을 감싸는 공들: [중심, 반지름]
export function bodyPts(J) {
  const out = [[J.head, 0.02], [mid(J.neck, J.head), 0.12], [J.pelvis, 0.17], [J.waist, 0.15], [J.chestMid, 0.17]];
  for (const s of ['a', 'b']) { const A = J[s]; out.push([A.S, 0.09], [A.El, 0.055], [A.Gr, 0.055]); if (!A.fist) out.push([add(A.Gr, mul(A.hd, 0.09)), 0.035]); }
  for (const s of ['l', 'r']) { const L = J[s], at = (y, z) => add(L.An, add(mul(L.Rf[1], y), mul(L.Rf[2], z))); out.push([L.H, 0.12], [L.K, 0.075], [L.An, 0.06], [at(-0.045, -0.055), 0.06], [at(-0.05, 0.16), 0.065]); }
  return out;
}
// 기구를 감싸는 상자의 여덟 꼭짓점
export function itemPts(items) {
  return items.flatMap(({ mesh, m }) => { const o = [m[12], m[13], m[14]], k = mesh === 'box' ? 0.5 : 0.72, ax = [mul([m[0], m[1], m[2]], k), mul([m[4], m[5], m[6]], 0.5), mul([m[8], m[9], m[10]], k)];
    return [0, 1, 2, 3, 4, 5, 6, 7].map((b) => [ax.reduce((p, a, i) => add(p, mul(a, b >> i & 1 ? 1 : -1)), o), 0]); });
}
const axes = (yaw, pitch) => { const y = yaw * DEG, p = pitch * DEG, s = Math.sin(y), c = Math.cos(y), sp = Math.sin(p), cp = Math.cos(p); return { r: [c, 0, -s], u: [-s * sp, cp, -c * sp], f: [s * cp, sp, c * cp] }; };
// 모든 공이 화면의 가로 mx, 세로 my 안에 들어오는 { c: 볼 곳, d: 거리 }. top을 주면 위쪽만 그 높이까지 쓴다.
export function fit(pts, yaw, pitch, aspect, mx = 0.92, my = 0.93, top = my) {
  const { r, u, f } = axes(yaw, pitch), tx = T * aspect * mx, ty = T * my, tu = T * top;
  let R = -1e9, L = 1e9, U = -1e9, D = 1e9, far = 1e9, near = -1e9;
  for (const [p, q] of pts) { const x = dot(p, r), y = dot(p, u), z = dot(p, f); R = Math.max(R, x + q + z * tx); L = Math.min(L, x - q - z * tx); U = Math.max(U, y + q + z * tu); D = Math.min(D, y - q - z * ty); far = Math.min(far, z); near = Math.max(near, z); }
  const z = (far + near) / 2, d = Math.max((R - L) / (2 * tx), (U - D) / (tu + ty), near + 2.2);
  return { c: add(add(mul(r, (R + L) / 2), mul(u, (U - d * tu + D + d * ty) / 2)), mul(f, z)), d: d - z };
}
// frame: { c, d } 또는 { c, r }(반지름 r인 공이 들어오는 거리)
export function camera(frame, yaw, pitch, aspect, zoom = 1) {
  const d = (frame.d ?? distFor(frame.r, aspect)) / zoom;
  return { fov: FOV, target: frame.c, eye: add(frame.c, mul(axes(yaw, pitch).f, d)) };
}
export const distFor = (r, aspect) => (r / Math.sin((FOV / 2) * DEG) / Math.min(1, aspect)) * 0.93;
// 왼쪽 위와 오른쪽 위에 놓인 표시(corner: { l, r 너비, h 높이 }, 화면 점 단위)에 몸이 닿으면 그 아래로 내려 맞춘다.
export function fitUnder(pts, yaw, pitch, w, h, corner, mx, my = 0.93) {
  const F = fit(pts, yaw, pitch, w / h, mx, my); if (!corner) return F;
  const cam = camera(F, yaw, pitch, w / h), top = 1 - (2 * corner.h) / h;
  const hit = pts.some(([p, q]) => { const [x, y] = project(cam, p, w / h), k = q / F.d / T, kx = k * h / w; return y + k > top && (x - kx < -1 + (2 * corner.l) / w || x + kx > 1 - (2 * corner.r) / w); });
  return hit ? fit(pts, yaw, pitch, w / h, mx, my, top) : F;
}
export function project(cam, p, aspect) { // 시험용: 화면 위 위치(-1~1)
  const v = sub(cam.eye, cam.target), l = Math.hypot(...v), f = mul(v, 1 / l), yaw = Math.atan2(f[0], f[2]) / DEG, pitch = Math.asin(f[1]) / DEG, { r, u } = axes(yaw, pitch), q = sub(p, cam.eye), z = -dot(q, f);
  return [dot(q, r) / z / T / aspect, dot(q, u) / z / T];
}
