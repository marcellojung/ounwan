// 자세 한 장(관절 목표값)을 몸 부위별 위치/회전으로 푼다.
// 팔다리는 손·발 위치만 주면 팔꿈치·무릎을 계산하고(IK), 방향을 직접 줄 수도 있다(FK).
import { add, sub, mul, dot, cross, len, norm, lerp, lerp3, slerp, ortho, apply3, mul3, rotX, rotY, rotZ } from './math.js';

export const L = { waist: 0.108, chest: 0.142, neck: 0.3, shoulder: [0.18, 0.235, -0.012], hip: 0.092, upperArm: 0.3, forearm: 0.26, grip: 0.08, thigh: 0.44, shin: 0.43 };
const mir = (v) => v && [-v[0], v[1], v[2]];

function mirrorArm(a) { return a && { ...a, h: mir(a.h), H: mir(a.H), e: mir(a.e), u: mir(a.u), f: mir(a.f), g: mir(a.g), flat: mir(a.flat) }; }
function mirrorLeg(l) { return l && { ...l, k: mir(l.k), n: mir(l.n), t: mir(l.t), s: mir(l.s), yaw: l.yaw === undefined ? undefined : -l.yaw }; }

// 한쪽만 적은 자세를 양쪽으로 채운다.
export function full(p) {
  return { p: p.p, pr: p.pr || [0, 0, 0, 0], sp: p.sp || [0, 0, 0], nk: p.nk || [0, 0, 0], sh: p.sh || [0, 0, 0],
    a: p.a, b: p.b || mirrorArm(p.a), l: p.l, r: p.r || mirrorLeg(p.l) };
}

// 한 동작의 자세들을 푼 꼴로 바꾼다: 반복이면 frames, 아니면 시작 fa와 끝 fb.
// 팔을 방향(u·f)으로 적은 자세와 손 위치(h·H)로 적은 자세가 섞여 있으면 손 위치로 맞춘다.
export function prep(m) {
  const P = (m.loop || [m.A, m.B]).map(full);
  for (const s of ['a', 'b']) {
    const ref = P.map((p) => p[s]).find((a) => a.h || a.H);
    if (!ref) { if (P.some((p) => p[s].flat)) P.forEach((p, i) => { if (!p[s].flat) { const j = solve(p, m.hands).J[s]; P[i] = { ...p, [s]: { ...p[s], flat: j.hd, g: j.hn } }; } }); continue; }
    const key = ref.H ? 'H' : 'h', flat = P.some((p) => p[s].flat);
    P.forEach((p, i) => {
      const A = p[s]; if (A[key] && !A.flat === !flat) return;
      const { J } = solve(p, m.hands), j = J[s], at = flat ? j.Wr : j.Gr, d = sub(at, J.chestMid);
      P[i] = { ...p, [s]: { [key]: key === 'H' ? [0, 1, 2].map((k) => dot(d, J.Rc[k])) : at, e: norm(sub(j.El, lerp3(j.S, at, 0.5))), ...(flat ? { flat: j.hd } : {}), ...(ref.g || flat ? { g: j.hn } : {}), ...(A.hang ? { hang: 1 } : {}) } };
    });
  }
  return m.loop ? { frames: P } : { fa: P[0], fb: P[1] };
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

// 손바닥 방향. axis는 쥔 봉의 방향, grip은 over(오버) · under(언더) · side(마주 보기)
function palm(fo, sx, grip, axis) {
  const inward = [-sx, 0, 0], y = mul(fo, -1);
  if (grip === 'side' || !axis) return ortho(inward, fo) || ortho([0, 0, 1], fo);
  let th = ortho(axis, fo); if (!th) return ortho(inward, fo) || [0, 0, 1];
  if ((th[0] * sx < 0) !== (grip !== 'under')) th = mul(th, -1);
  return cross(th, y);
}

export function solve(pose, hands = 'fist', hold = {}) {
  const J = { L };
  const [pi, ya, ro, sn] = pose.pr;
  const Rp = mul3(mul3(mul3(rotY(ya || 0), rotX(pi || 0)), rotZ(ro || 0)), rotY(sn || 0));
  const half = mul3(mul3(rotX(pose.sp[0] / 2), rotY((pose.sp[1] || 0) / 2)), rotZ((pose.sp[2] || 0) / 2));
  const Rw = mul3(Rp, half), Rc = mul3(Rw, half);
  const oW = add(pose.p, apply3(Rp, [0, L.waist, 0])), oC = add(oW, apply3(Rw, [0, L.chest, 0])), oN = add(oC, apply3(Rc, [0, L.neck, (pose.nk[3] || 0) - 0.025])); // nk[3]: 머리가 앞으로 나온 거리
  const Rn = mul3(mul3(mul3(Rc, rotY(pose.nk[1] || 0)), rotX(pose.nk[0] || 0)), rotZ(pose.nk[2] || 0));
  Object.assign(J, { pelvis: pose.p, waist: oW, chest: oC, neck: oN, head: add(oN, apply3(Rn, [0, 0.275, 0.02])), Rp, Rw, Rc, Rn });
  J.chestMid = add(oC, apply3(Rc, [0, L.shoulder[1], L.shoulder[2]]));
  J.miss = 0;

  for (const [side, sx] of [['a', 1], ['b', -1]]) {
    const A = pose[side];
    let S = add(oC, apply3(Rc, [sx * L.shoulder[0] + (pose.sh[0] || 0) * sx, L.shoulder[1] + (pose.sh[1] || 0), L.shoulder[2] + (pose.sh[2] || 0)]));
    let up, fo;
    const target = A.H ? add(J.chestMid, apply3(Rc, A.H)) : A.h;
    for (let pass = 0; pass < 2; pass++) {
      if (target) {
        const r = ik(S, target, L.upperArm, L.forearm + (A.flat ? 0 : L.grip), A.e || [sx, -1, 0]);
        up = norm(sub(r.J, S)); fo = norm(sub(r.E, r.J)); if (pass && !A.hang) J.miss = Math.max(J.miss, r.miss);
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
    const Ff = ortho(Fu, fo) && bend < 0.99 ? Fu : (ortho(mul(up, -1), fo) || Fu);
    // 손: g는 손바닥이 향하는 방향. 없으면 쥔 기구에 맞추고, 빈손은 몸 쪽을 본다.
    // flat: 바닥·머리에 댄 손. h는 손목 위치, flat은 손가락이 향하는 방향(손바닥은 g, 없으면 아래)
    const flat = !!A.flat, fist = !(A.palm || flat || hands === 'palm'), hd = flat ? norm(A.flat) : fo;
    const hn = A.g || (flat ? [0, -1, 0] : palm(fo, sx, fist ? hold.grip : 'side', fist && hold.axis));
    J[side] = { S, El, Wr, Gr, up, fo, Fu, Ff, hd, hn, fist, flat };
  }

  for (const [side, sx] of [['l', 1], ['r', -1]]) {
    const G = pose[side];
    const H = add(pose.p, apply3(Rp, [sx * L.hip, 0, 0]));
    let th, sn2, K, An;
    if (G.k) {
      const r = ik(H, G.k, L.thigh, L.shin, G.n || [sx * 0.15, 0, 1]);
      K = r.J; An = r.E; th = norm(sub(K, H)); sn2 = norm(sub(An, K)); J.miss = Math.max(J.miss, r.miss);
    } else { th = norm(G.t); sn2 = norm(G.s); K = add(H, mul(th, L.thigh)); An = add(K, mul(sn2, L.shin)); }
    const fr = ortho(mul(sn2, -1), th), bend = fr ? Math.min(1, len(cross(th, sn2)) / 0.3) : 0;
    const Ft = norm(add(mul(ortho(add(mul(Rp[2], -dot(th, Rp[1])), mul(Rp[1], dot(th, Rp[2]))), th) || Rp[2], 1 - bend), mul(fr || [0, 0, 0], bend)));
    const Fs = ortho(Ft, sn2) && bend < 0.5 ? Ft : (ortho(th, sn2) || Ft), Rs = bone(sn2, Fs);
    // 발: ft가 있으면 바닥 기준 각도, 없고 FK면 정강이에 맞춘다(fa = 발목을 편 각도).
    let Rf;
    if (G.ft !== undefined || G.k) Rf = mul3(rotY(G.yaw || 0), rotX(G.ft || 0));
    else Rf = mul3(Rs, rotX(G.fa || 0));
    J[side] = { H, K, An, th, sn: sn2, Ft, Fs, Rf, Rs };
  }
  return { J };
}
