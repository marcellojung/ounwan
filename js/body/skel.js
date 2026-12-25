// 관절 자세(rig.js) → 몸 메시(body.bin)를 움직이는 뼈 행렬. 반대쪽 몸은 좌우를 뒤집어 같은 메시를 한 번 더 그린다.
import { add, sub, mul, dot, cross, norm, ortho, apply3, mul3, rotY, DEG } from './math.js';
import { BONES, REST as Q } from './bodymeta.js';

const T3 = (m) => [[m[0][0], m[1][0], m[2][0]], [m[0][1], m[1][1], m[2][1]], [m[0][2], m[1][2], m[2][2]]];
const frame = (d, f) => { const y = mul(norm(d), -1), z = ortho(f, y) || ortho([0, 0, 1], y) || ortho([0, 1, 0], y); return [cross(y, z), y, z]; };
const Z = [0, 0, 1], dir = (a, b) => norm(sub(b, a)), I3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
function quat(m) { // 열 기준 회전 → 사원수
  const [a, b, c] = m, t = a[0] + b[1] + c[2]; let q;
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(b[2] - c[1]) / s, (c[0] - a[2]) / s, (a[1] - b[0]) / s, s / 4]; }
  else if (a[0] > b[1] && a[0] > c[2]) { const s = Math.sqrt(1 + a[0] - b[1] - c[2]) * 2; q = [s / 4, (b[0] + a[1]) / s, (c[0] + a[2]) / s, (b[2] - c[1]) / s]; }
  else if (b[1] > c[2]) { const s = Math.sqrt(1 + b[1] - a[0] - c[2]) * 2; q = [(b[0] + a[1]) / s, s / 4, (c[1] + b[2]) / s, (c[0] - a[2]) / s]; }
  else { const s = Math.sqrt(1 + c[2] - a[0] - b[1]) * 2; q = [(c[0] + a[2]) / s, (c[1] + b[2]) / s, s / 4, (a[1] - b[0]) / s]; }
  return q;
}
function half(A, B) { // 두 회전의 가운데
  const p = quat(A), q = quat(B), s = p[0] * q[0] + p[1] * q[1] + p[2] * q[2] + p[3] * q[3] < 0 ? -1 : 1, r = p.map((v, i) => v + q[i] * s), l = Math.hypot(...r) || 1, [x, y, z, w] = r.map((v) => v / l);
  return [[1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)], [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)], [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)]];
}
const turn = (k, deg) => { const c = Math.cos(deg * DEG), s = Math.sin(deg * DEG), f = (v) => add(add(mul(v, c), mul(cross(k, v), s)), mul(k, dot(k, v) * (1 - c))); return I3.map(f); };
const between = (a, b) => { a = norm(a); b = norm(b); const x = cross(a, b), s = Math.hypot(...x); return s < 1e-6 ? I3 : turn(mul(x, 1 / s), Math.atan2(s, dot(a, b)) / DEG); };
const at = (R, rest, pose) => ({ R, t: sub(pose, apply3(R, rest)) }); // 기준 자세의 점 rest가 pose로 가는 움직임
const move = (m, p) => add(apply3(m.R, p), m.t);

// 기준 자세의 마디 틀
const F = { up: frame(dir(Q.S, Q.E), Z), fo: frame(dir(Q.E, Q.W), Z), th: frame(dir(Q.H, Q.K), Z), sn: frame(dir(Q.K, Q.A), Z), hd: dir(Q.W, mul(Q.mcp.reduce(add), 0.25)) };
F.hn = norm(cross(F.hd, Q.knuckle)); F.hand = frame(F.hd, F.hn); F.k = cross(F.hn, F.hd);
// 아래팔 비틀림: 손바닥이 팔꿈치 안쪽과 같은 쪽을 보면 0, 엄지가 앞을 보면 90, 뒤집으면 180
const twistOf = (fo, Ff, n) => { const y = mul(fo, -1), z0 = ortho(Ff, y) || Ff, x0 = cross(y, z0), zn = ortho(n, y) || z0, th = cross(y, zn), a = Math.atan2(dot(th, z0), dot(th, x0)) / DEG; return a < -100 ? a + 360 : a; };
const twisted = (fo, Ff, a) => { const y = mul(norm(fo), -1), z0 = ortho(Ff, y) || Ff, x0 = cross(y, z0); return frame(fo, sub(mul(z0, Math.cos(a * DEG)), mul(x0, Math.sin(a * DEG)))); };
const foR = dir(Q.E, Q.W), twR = twistOf(foR, Z, F.hn), TW = [1, 2].map((k) => T3(twisted(foR, Z, (twR * k) / 3)));
const inv = { up: T3(F.up), fo: T3(F.fo), th: T3(F.th), sn: T3(F.sn), hand: T3(F.hand), foot: T3(rotY(7.6)) };
// 손가락: 마디마다 손등에서 굽은 각도(0은 곧게, 90은 직각). 엄지는 손 좌표(손끝, 손바닥, 엄지 쪽) 방향
const POSE = {
  fist: { bend: [68, 158, 205], fan: 0, thumb: [[0.75, 0.45, 0.48], [0.7, 0.55, -0.45], [0.25, 0.3, -0.92]] },
  open: { bend: [18, 38, 50], fan: 0.4, thumb: null },
  palm: { bend: [-2, 2, 4], fan: 0.8, thumb: null },
};
const inHand = (v) => [dot(v, F.hd), dot(v, F.hn), dot(v, F.k)];
const HANDS = Object.fromEntries(Object.entries(POSE).map(([name, h]) => {
  const o = {}, root = { R: I3, t: [0, 0, 0] };
  for (let f = 0; f < 4; f++) {
    const P = [Q.mcp[f], Q.pip[f], Q.dip[f], Q.tip[f]], d0 = inHand(sub(P[1], P[0])), fan = Math.atan2(d0[2], d0[0]) / DEG, un = turn(F.hn, fan * (1 - h.fan)); let up = root;
    // un: 부채꼴로 벌어진 손가락을 모은다
    for (let s = 0; s < 3; s++) { const d = inHand(apply3(un, sub(P[s + 1], P[s]))), rest = Math.atan2(d[1], d[0]) / DEG, R = mul3(turn(F.k, rest - h.bend[s] - (s ? 0 : f * 2 * (name === 'fist' ? 1 : 0))), un); o[`f${f + 1}${'abc'[s]}`] = up = at(R, P[s], move(up, P[s])); }
  }
  const T = [Q.th0, Q.th1, Q.th2, Q.th3]; let up = root;
  for (let s = 0; s < 3; s++) { const v = h.thumb?.[s]; up = at(v ? between(sub(T[s + 1], T[s]), add(add(mul(F.hd, v[0]), mul(F.hn, v[1])), mul(F.k, v[2]))) : I3, T[s], move(up, T[s])); o[`t${s}`] = up; }
  return [name, o];
}));
const within = (a, b) => ({ R: mul3(a.R, b.R), t: move(a, b.t) });

// J: rig.solve가 준 관절. flip이면 오른쪽(좌우를 뒤집은 세계에서 계산한 뒤 되돌린다)
export function bones(J, flip) {
  const v = flip ? (p) => [-p[0], p[1], p[2]] : (p) => p, rot = flip ? (m) => [mul(v(m[0]), -1), v(m[1]), v(m[2])] : (m) => m;
  const A = J[flip ? 'b' : 'a'], G = J[flip ? 'r' : 'l'], o = {};
  const Rp = rot(J.Rp), Rw = rot(J.Rw), Rc = rot(J.Rc), Rn = rot(J.Rn);
  o.pelvis = at(Rp, [0, 0, 0], v(J.pelvis)); o.waist = at(Rw, [0, J.L.waist, 0], v(J.waist)); o.chest = at(Rc, [0, J.L.waist + J.L.chest, 0], v(J.chest));
  o.head = at(Rn, Q.neck, v(J.neck)); o.neck = at(half(Rc, Rn), Q.neck, v(J.neck));
  const S = v(A.S), El = v(A.El), Wr = v(A.Wr), up = v(A.up), fo = v(A.fo), Fu = v(A.Fu), Ff = v(A.Ff), sc = move(o.chest, Q.sc), local = apply3(T3(Rc), sub(S, sc));
  o.girdle = at(mul3(Rc, between(sub(Q.S, Q.sc), local)), Q.S, S);
  o.upperArm = at(mul3(frame(up, Fu), inv.up), Q.S, S); o.shHalf = at(half(o.girdle.R, o.upperArm.R), Q.S, S);
  o.forearm = at(mul3(frame(fo, Ff), inv.fo), Q.E, El); o.elHalf = at(half(o.upperArm.R, o.forearm.R), Q.E, El);
  // 손: 쥔 손은 손목을 살짝 젖혀 봉이 아래팔의 연장선에 오게 한다
  const n = ortho(v(A.hn), v(A.hd)) || Ff, hd = A.fist ? norm(sub(mul(v(A.hd), Math.cos(0.3)), mul(n, Math.sin(0.3)))) : v(A.hd), tw = twistOf(fo, Ff, n);
  o.tw1 = at(mul3(twisted(fo, Ff, tw / 3), TW[0]), Q.E, El); o.tw2 = at(mul3(twisted(fo, Ff, (tw * 2) / 3), TW[1]), Q.E, El);
  o.hand = at(mul3(frame(hd, ortho(n, hd) || n), inv.hand), Q.W, Wr);
  const hp = HANDS[A.fist ? 'fist' : A.flat ? 'palm' : 'open']; for (const b in hp) o[b] = within(o.hand, hp[b]);
  const H = v(G.H), K = v(G.K), An = v(G.An);
  o.thigh = at(mul3(frame(v(G.th), v(G.Ft)), inv.th), Q.H, H); o.hipHalf = at(half(Rp, o.thigh.R), Q.H, H);
  o.shin = at(mul3(frame(v(G.sn), v(G.Fs)), inv.sn), Q.K, K); o.knHalf = at(half(o.thigh.R, o.shin.R), Q.K, K);
  o.foot = at(mul3(rot(G.Rf), inv.foot), Q.A, An);
  const out = new Float32Array(BONES.length * 12), sx = flip ? -1 : 1;
  BONES.forEach((b, i) => { const { R, t } = o[b]; for (let r = 0; r < 3; r++) { const s = r ? 1 : sx; out.set([R[0][r] * s, R[1][r] * s, R[2][r] * s, t[r] * s], i * 12 + r * 4); } });
  return out;
}
