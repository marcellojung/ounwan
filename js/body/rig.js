// 자세 한 장(관절 목표값)을 몸 부위별 위치/회전으로 푼다.
// 팔다리는 손·발 위치만 주면 팔꿈치·무릎을 계산하고(IK), 방향을 직접 줄 수도 있다(FK).
import { add, sub, mul, dot, cross, len, norm, lerp, lerp3, slerp, ortho, mat, apply3, mul3, rotX, rotY, rotZ, DEG } from './math.js';

export const L = { waist: 0.1, chest: 0.13, neck: 0.29, shoulder: [0.185, 0.225, -0.01], hip: 0.095, upperArm: 0.3, forearm: 0.26, grip: 0.08, thigh: 0.44, shin: 0.43 };
const SKIN = [0.5, 0.505, 0.52];
const mir = (v) => v && [-v[0], v[1], v[2]];

function mirrorArm(a) { return a && { ...a, h: mir(a.h), H: mir(a.H), e: mir(a.e), u: mir(a.u), f: mir(a.f), g: mir(a.g), flat: mir(a.flat) }; }
function mirrorLeg(l) { return l && { ...l, k: mir(l.k), n: mir(l.n), t: mir(l.t), s: mir(l.s), yaw: l.yaw === undefined ? undefined : -l.yaw }; }

// 한쪽만 적은 자세를 양쪽으로 채운다.
export function full(p) {
  return { p: p.p, pr: p.pr || [0, 0, 0, 0], sp: p.sp || [0, 0, 0], nk: p.nk || [0, 0, 0], sh: p.sh || [0, 0, 0],
    a: p.a, b: p.b || mirrorArm(p.a), l: p.l, r: p.r || mirrorLeg(p.l) };
}

const DIRS = new Set(['u', 'f', 't', 's', 'e', 'n', 'g', 'flat']);
function blendLimb(a, b, t) {
  const o = {};
  for (const k in a) {
    if (a[k] === undefined) continue;
    const v = b[k] === undefined ? a[k] : b[k];
    o[k] = typeof a[k] === 'number' ? lerp(a[k], v, t) : DIRS.has(k) ? slerp(a[k], v, t) : lerp3(a[k], v, t);
  }
  return o;
}
const ln = (a, b, t) => { const o = []; for (let i = 0; i < Math.max(a.length, b.length); i++) o.push(lerp(a[i] || 0, b[i] || 0, t)); return o; };
export function blend(A, B, t) {
  return { p: ln(A.p, B.p, t), pr: ln(A.pr, B.pr, t), sp: ln(A.sp, B.sp, t), nk: ln(A.nk, B.nk, t), sh: ln(A.sh, B.sh, t),
    a: blendLimb(A.a, B.a, t), b: blendLimb(A.b, B.b, t), l: blendLimb(A.l, B.l, t), r: blendLimb(A.r, B.r, t) };
}

// 두 마디 관절: 목표점까지 닿도록 중간 관절 위치를 구한다.
function ik(S, T, a, b, pole) {
  const v = sub(T, S), raw = len(v), d = Math.min((a + b) * 0.9995, Math.max(Math.abs(a - b) * 1.02 + 1e-3, raw)), n = norm(v);
  const x = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - x * x));
  const pd = ortho(pole, n) || ortho([0.1, 0.2, 1], n);
  const J = add(S, add(mul(n, x), mul(pd, h)));
  return { J, E: add(S, mul(n, d)), miss: Math.max(0, raw - (a + b)) };
}

// 마디 방향 d와 앞쪽 f로 회전 행렬을 만든다. (-y가 끝쪽)
function bone(d, f) {
  const y = mul(norm(d), -1);
  const z = ortho(f, y) || ortho([0, 0, 1], y) || ortho([0, 1, 0], y);
  return [cross(y, z), y, z];
}

export function solve(pose, hands = 'fist') {
  const items = [], J = {};
  const put = (mesh, R, o, flip) => items.push({ mesh, m: mat(R, o, flip ? [-1, 1, 1] : [1, 1, 1]), col: SKIN, flip, body: true });
  const [pi, ya, ro, sn] = pose.pr;
  const Rp = mul3(mul3(mul3(rotY(ya || 0), rotX(pi || 0)), rotZ(ro || 0)), rotY(sn || 0));
  const half = mul3(mul3(rotX(pose.sp[0] / 2), rotY((pose.sp[1] || 0) / 2)), rotZ((pose.sp[2] || 0) / 2));
  const Rw = mul3(Rp, half), Rc = mul3(Rw, half);
  const oW = add(pose.p, apply3(Rp, [0, L.waist, 0])), oC = add(oW, apply3(Rw, [0, L.chest, 0])), oN = add(oC, apply3(Rc, [0, L.neck, pose.nk[3] || 0])); // nk[3]: 머리가 앞으로 나온 거리
  const Rn = mul3(mul3(mul3(Rc, rotY(pose.nk[1] || 0)), rotX(pose.nk[0] || 0)), rotZ(pose.nk[2] || 0));
  put('pelvis', Rp, pose.p); put('waist', Rw, oW); put('chest', Rc, oC); put('head', Rn, oN);
  Object.assign(J, { pelvis: pose.p, chest: oC, neck: oN, head: add(oN, apply3(Rn, [0, 0.29, 0])), Rp, Rc, Rn });
  J.chestMid = add(oC, apply3(Rc, [0, L.shoulder[1], L.shoulder[2]]));
  J.miss = 0;

  for (const [side, sx] of [['a', 1], ['b', -1]]) {
    const A = pose[side], flip = sx < 0;
    let S = add(oC, apply3(Rc, [sx * L.shoulder[0] + (pose.sh[0] || 0) * sx, L.shoulder[1] + (pose.sh[1] || 0), L.shoulder[2] + (pose.sh[2] || 0)]));
    let up, fo;
    const target = A.H ? add(J.chestMid, apply3(Rc, A.H)) : A.h;
    for (let pass = 0; pass < 2; pass++) {
      if (target) {
        const r = ik(S, target, L.upperArm, L.forearm + (A.flat ? 0 : L.grip), A.e || [sx, -1, 0]);
        up = norm(sub(r.J, S)); fo = norm(sub(r.E, r.J)); if (pass) J.miss = Math.max(J.miss, r.miss);
      } else { up = norm(A.u); fo = norm(A.f); }
      if (!pass) { // 팔을 들면 어깨뼈도 따라 올라간다.
        const lift = Math.max(0, dot(up, Rc[1]) + 0.25) / 1.25;
        S = add(S, apply3(Rc, [-sx * 0.02 * lift, 0.04 * lift, 0]));
      }
    }
    const El = add(S, mul(up, L.upperArm)), Wr = add(El, mul(fo, L.forearm)), Gr = add(Wr, mul(A.flat ? norm(A.flat) : fo, L.grip));
    // 이두 쪽 = 팔뚝이 접히는 방향
    const front = ortho(fo, up);
    const rest = add(mul(Rc[2], -dot(up, Rc[1]) + Math.abs(dot(up, Rc[0]))), mul(Rc[1], dot(up, Rc[2])));
    const bend = front ? Math.min(1, len(cross(up, fo)) / 0.35) : 0;
    const Fu = norm(add(mul(ortho(rest, up) || Rc[1], 1 - bend), mul(front || [0, 0, 0], bend)));
    put('upperArm', bone(up, Fu), S, flip);
    const Ff = ortho(Fu, fo) && bend < 0.99 ? Fu : (ortho(mul(up, -1), fo) || Fu);
    put('forearm', bone(fo, Ff), El, flip);
    // 손: g는 손바닥이 향하는 방향(없으면 팔뚝 앞면)
    // flat: 바닥을 짚은 손. h는 손목 위치, flat은 손가락이 향하는 방향
    put(A.palm || A.flat || hands === 'palm' ? 'palm' : 'fist', A.flat ? bone(A.flat, [0, -1, 0]) : bone(fo, A.g || Ff), Wr, flip);
    J[side] = { S, El, Wr, Gr, up, fo };
  }

  for (const [side, sx] of [['l', 1], ['r', -1]]) {
    const G = pose[side], flip = sx < 0;
    const H = add(pose.p, apply3(Rp, [sx * L.hip, 0, 0]));
    let th, sn2, K, An;
    if (G.k) {
      const r = ik(H, G.k, L.thigh, L.shin, G.n || [sx * 0.15, 0, 1]);
      K = r.J; An = r.E; th = norm(sub(K, H)); sn2 = norm(sub(An, K)); J.miss = Math.max(J.miss, r.miss);
    } else { th = norm(G.t); sn2 = norm(G.s); K = add(H, mul(th, L.thigh)); An = add(K, mul(sn2, L.shin)); }
    const fr = ortho(mul(sn2, -1), th), bend = fr ? Math.min(1, len(cross(th, sn2)) / 0.3) : 0;
    const Ft = norm(add(mul(ortho(add(mul(Rp[2], -dot(th, Rp[1])), mul(Rp[1], dot(th, Rp[2]))), th) || Rp[2], 1 - bend), mul(fr || [0, 0, 0], bend)));
    const Rt = bone(th, Ft), Fs = ortho(Ft, sn2) && bend < 0.5 ? Ft : (ortho(th, sn2) || Ft), Rs = bone(sn2, Fs);
    put('thigh', Rt, H, flip); put('shin', Rs, K, flip);
    // 발: ft가 있으면 바닥 기준 각도, 없고 FK면 정강이에 맞춘다(fa = 발목을 편 각도).
    let Rf;
    if (G.ft !== undefined || G.k) Rf = mul3(rotY(G.yaw || 0), rotX(G.ft || 0));
    else Rf = mul3(Rs, rotX(G.fa || 0));
    put('foot', Rf, An, flip);
    J[side] = { H, K, An, th, sn: sn2, Rf, Rs };
  }
  return { items, J };
}
