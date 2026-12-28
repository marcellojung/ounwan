// 바벨, 벤치, 케이블 같은 기구. 손·발 위치를 따라 움직이는 것과 고정된 것이 있다.
import { add, sub, mul, cross, len, norm, mid, mat, ortho, apply3, rotX, ident3, lerp3, DEG } from './math.js';

const STEEL = [0.34, 0.35, 0.38], DARK = [0.04, 0.042, 0.048], FRAME = [0.1, 0.103, 0.115], PAD = [0.055, 0.057, 0.066], RUBBER = [0.03, 0.031, 0.036], CABLE = [0.26, 0.27, 0.29], WALL = [0.075, 0.078, 0.088], FOAM = [0.1, 0.17, 0.26], BAND = [0.12, 0.36, 0.42], MAT = [0.075, 0.085, 0.115];

export const box = (c, s, col = FRAME, R = ident3(), gloss = 0.06) => ({ mesh: 'box', m: mat(R, c, s), col, gloss });
export function rod(a, b, r, col = STEEL, gloss = 0.3) {
  const v = sub(b, a), y = norm(v), x = ortho([1, 0, 0], y) || ortho([0, 0, 1], y);
  return { mesh: 'cyl', m: mat([x, y, cross(x, y)], mid(a, b), [r, len(v), r]), col, gloss };
}

function barbell(c, ax, { r = 0.225, half = 0.95, ez = false }) {
  const P = (d) => add(c, mul(ax, d));
  const out = [rod(P(-half), P(half), 0.0145)];
  const ps = ez ? half - 0.14 : half - 0.33;
  for (const s of [-1, 1]) {
    out.push(rod(P(s * (ps - 0.03)), P(s * (ps - 0.005)), 0.03, STEEL));
    if (r) { out.push(rod(P(s * ps), P(s * (ps + 0.045)), r, DARK, 0.16)); out.push(rod(P(s * (ps + 0.05)), P(s * (ps + 0.08)), r * 0.72, FRAME, 0.16)); }
  }
  return out;
}
function dumbbell(c, ax, r = 0.062, half = 0.125) {
  const P = (d) => add(c, mul(ax, d)), out = [rod(P(-half), P(half), 0.015)];
  for (const s of [-1, 1]) out.push(rod(P(s * 0.058), P(s * half), r, DARK, 0.18), rod(P(s * half), P(s * (half + 0.012)), r * 0.6, STEEL, 0.2));
  return out;
}
const AX = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };

// 고무 밴드: 점들을 잇는 납작한 줄 (얇은 줄 세 가닥을 나란히 놓아 띠처럼 보이게 한다)
const strap = (pts, wide, r = 0.0065) => [-1, 0, 1].flatMap((k) => pts.slice(1).map((p, i) => rod(add(pts[i], mul(wide, k * 0.011)), add(p, mul(wide, k * 0.011)), r, BAND, 0.08)));

const make = {
  // 폼롤러: 몸이 움직인 거리의 절반만큼 같은 방향으로 굴러간다.
  // ax: 'z'면 등 밑에 세로로 놓고, hand면 손을 얹은 자리를 따라 구른다.
  foam: (o, J) => { if (o.ax === 'z') return [rod([0, 0.072, o.z - o.l], [0, 0.072, o.z], 0.072, FOAM, 0.05), rod([0, 0.072, o.z - o.l - 0.002], [0, 0.072, o.z + 0.002], 0.03, DARK, 0.05)]; const z = o.hand ? mid(J.a.Wr, J.b.Wr)[2] + 0.05 : o.z + (J.pelvis[2] - o.z0) / 2, w = (o.w || 0.6) / 2, x = o.x || 0; return [rod([x - w, 0.072, z], [x + w, 0.072, z], 0.072, FOAM, 0.05), rod([x - w - 0.002, 0.072, z], [x + w + 0.002, 0.072, z], 0.03, DARK, 0.05)]; },
  // 두 손 사이의 밴드
  band: (o, J) => strap([J.a.Gr, J.b.Gr], [0, 1, 0]),
  // 뒤통수에 두르고 두 손으로 앞에서 잡은 밴드
  bandHead: (o, J) => { const P = (x, z) => add(J.neck, apply3(J.Rn, [x, 0.115, z])); return strap([J.a.Gr, P(0.088, 0.03), P(0.07, -0.06), P(0, -0.092), P(-0.07, -0.06), P(-0.088, 0.03), J.b.Gr], [0, 1, 0]); },
  // 두 손에서 한 발바닥으로 이어지는 밴드
  bandFoot: (o, J) => { const F = J[o.side || 'l'], sole = add(F.An, add(mul(F.Rf[1], -0.085), mul(F.Rf[2], 0.07))), P = (x) => add(sole, mul(F.Rf[0], x)); return strap([J.a.Gr, P(0.05), P(-0.05), J.b.Gr], F.Rf[2]); },
  // 두 무릎 위에 두른 고리 밴드
  bandLoop: (o, J) => {
    const at = (s) => lerp3(J[s].K, J[s].H, 0.2), A = at('l'), B = at('r'), ax = norm(add(J.l.th, J.r.th)), u = ortho(sub(A, B), ax), v = cross(ax, u), r = o.r || 0.078, pts = [];
    for (const [c, from] of [[A, -90], [B, 90]]) for (let i = 0; i <= 8; i++) { const t = (from + i * 22.5) * DEG; pts.push(add(c, add(mul(u, Math.cos(t) * r), mul(v, Math.sin(t) * r)))); }
    return strap([...pts, pts[0]], ax);
  },
  bar: (o, J) => barbell(add(mid(J.a.Gr, J.b.Gr), o.off || [0, 0, 0]), norm(sub(J.a.Gr, J.b.Gr)), o),
  // 등에 지는 바벨: 가슴 좌표 기준
  backbar: (o, J) => barbell(add(J.chestMid, apply3(J.Rc, o.at || [0, 0.035, -0.115])), J.Rc[0], o),
  db: (o, J) => (o.side ? [o.side] : ['a', 'b']).flatMap((s) => {
    let ax = AX[o.ax || 'x'];
    if (o.ax === 'perp') ax = ortho([0, 1, 0], J[s].fo) && norm(cross(J[s].fo, [1, 0, 0]));
    return dumbbell(J[s].Gr, norm(ax), o.r);
  }),
  db1: (o, J) => dumbbell(add(mid(J.a.Gr, J.b.Gr), o.off || [0, 0, 0]), AX[o.ax || 'y'], 0.075, 0.13),
  handle: (o, J) => {
    const c = mid(J.a.Gr, J.b.Gr), ax = norm(sub(J.a.Gr, J.b.Gr)), h = o.half || len(sub(J.a.Gr, J.b.Gr)) / 2 + 0.06;
    return [rod(add(c, mul(ax, -h)), add(c, mul(ax, h)), 0.0155)];
  },
  grip: (o, J) => ['a', 'b'].map((s) => rod(add(J[s].Gr, mul(AX[o.ax || 'x'], -0.065)), add(J[s].Gr, mul(AX[o.ax || 'x'], 0.065)), 0.019, DARK)),
  rope: (o, J) => {
    const m = mid(J.a.Gr, J.b.Gr), k = add(m, mul(norm(sub(o.from, m)), 0.17));
    return [...['a', 'b'].flatMap((s) => [rod(k, J[s].Gr, 0.013, DARK, 0.05), rod(J[s].Gr, add(J[s].Gr, mul(norm(sub(J[s].Gr, k)), 0.06)), 0.021, DARK, 0.05)]), rod(k, o.from, 0.0055, CABLE)];
  },
  cable: (o, J) => (o.to === 'each' ? ['a', 'b'].map((s, i) => rod([o.from[0] * (i ? -1 : 1), o.from[1], o.from[2]], J[s].Gr, 0.0055, CABLE)) : [rod(o.from, mid(J.a.Gr, J.b.Gr), 0.0055, CABLE)]),
  // 케이블 기둥과 무게추
  tower: (o) => {
    const [x, , z] = o.at, h = o.h || 2.2, w = 0.16, out = [];
    for (const s of [-1, 1]) out.push(box([x + s * w, h / 2, z], [0.045, h, 0.07]));
    out.push(box([x, h, z], [w * 2 + 0.05, 0.06, 0.09]), box([x, 0.03, z], [w * 2 + 0.16, 0.06, 0.42]));
    for (let i = 0; i < 9; i++) out.push(box([x, 0.13 + i * 0.062, z], [w * 2 - 0.07, 0.05, 0.12], DARK));
    if (o.arm) out.push(box([x, h, z + o.arm / 2], [0.06, 0.06, Math.abs(o.arm)]));
    return out;
  },
  bench: (o) => {
    const z = o.z || 0, x = o.x || 0, top = o.top || 0.45, ang = o.angle || 0, back = o.back || 0.82, seat = o.seat ?? 0.42, w = o.w || 0.27, t = 0.07;
    const R = rotX(ang), out = [];
    if (seat) out.push(box([x, top - t / 2, z + seat / 2], [w, t, seat], PAD));
    const dir = apply3(R, [0, 0, -1]), nr = apply3(R, [0, 1, 0]);
    out.push(box(add([x, top, z], add(mul(dir, back / 2 + 0.01), mul(nr, -t / 2))), [w, t, back], PAD, R));
    const zb = z - Math.cos(ang * DEG) * back * 0.72, yb = top + Math.sin(ang * DEG) * back * 0.72 - t;
    out.push(rod([x, top - t, z + seat * 0.7], [x, 0.03, z + seat * 0.7], 0.025, FRAME), rod([x, yb, zb], [x, 0.03, ang > 40 ? z - 0.35 : zb], 0.025, FRAME));
    out.push(box([x, 0.02, z + seat * 0.7], [0.42, 0.04, 0.05]), box([x, 0.02, ang > 40 ? z - 0.35 : zb], [0.42, 0.04, 0.05]));
    out.push(box([x, top - t - 0.02, (z + seat * 0.7 + (ang > 40 ? z - 0.1 : zb)) / 2], [0.05, 0.04, Math.abs(z + seat * 0.7 - (ang > 40 ? z - 0.1 : zb))]));
    return out;
  },
  // 벤치 프레스 거치대
  rack: (o) => [-1, 1].flatMap((s) => [rod([s * 0.62, 0, o.z], [s * 0.62, o.h, o.z], 0.024, FRAME), box([s * 0.62, 0.02, o.z], [0.06, 0.04, 0.5]), box([s * 0.62, o.h, o.z + 0.04], [0.05, 0.03, 0.12])]),
  box: (o) => [box(o.c, o.s, { pad: PAD, wall: WALL, mat: MAT, dark: DARK, rubber: RUBBER }[o.col] || FRAME, o.rx ? rotX(o.rx) : undefined)],
  mat: (o) => [{ ...box([o.x || 0, 0.006, o.z || 0], [o.w || 0.68, 0.012, o.l || 1.8], MAT, undefined, 0.02), noShadow: true }],
  rod: (o) => [rod(o.a, o.b, o.r || 0.02, o.col === 'pad' ? PAD : o.col === 'frame' ? FRAME : STEEL, o.col ? 0.08 : 0.3)],
  // 축에서 손까지 이어지는 머신 팔
  lever: (o, J) => ['a', 'b'].flatMap((s, i) => { const k = i ? -1 : 1, p = [o.from[0] * k, o.from[1], o.from[2]], g = J[s].Gr, q = add(g, [0.09 * k, 0, 0]); return [rod(p, q, 0.022, FRAME, 0.1), rod(add(g, [-0.05 * k, 0, 0]), q, 0.018, DARK)]; }),
  roller: (o, J) => {
    const c = add(mid(J.l.An, J.r.An), [0, 0, 0]), f = mul(ortho(J.l.th, J.l.sn) || J.l.Rs[2], o.side === 'back' ? -1 : 1), p = add(add(c, mul(J.l.Rs[2], (o.side === 'back' ? -1 : 1) * 0.095)), mul(J.l.sn, -0.05));
    const kn = mid(J.l.K, J.r.K), out = [rod(add(p, [-0.22, 0, 0]), add(p, [0.22, 0, 0]), 0.05, PAD, 0.05)];
    for (const s of [-1, 1]) out.push(rod(add(kn, [s * 0.25, 0, 0]), add(p, [s * 0.25, 0, 0]), 0.018, FRAME));
    return out;
  },
  sled: (o, J) => { const c = mid(J.l.An, J.r.An), R = J.l.Rf, up = R[1]; return [box(add(add(c, mul(up, -0.105)), mul(R[2], 0.05)), [0.62, 0.035, 0.44], FRAME, R), rod(add(add(c, mul(up, -0.13)), [-0.3, 0, 0]), add(add(c, mul(up, -0.13)), [0.3, 0, 0]), 0.03, STEEL), ...[-1, 1].map((s) => rod(add(add(c, mul(up, -0.3)), [s * 0.3, 0, 0]), add(add(c, mul(up, -0.3)), [s * 0.36, 0, 0]), 0.15, DARK))]; },
  kneepads: (o, J) => ['l', 'r'].flatMap((s, i) => { const k = J[s].K, out = norm(sub(k, J[s === 'l' ? 'r' : 'l'].K)), c = add(k, add(mul(out, 0.075), [0, 0.01, -0.04])); return [box(c, [0.045, 0.17, 0.2], PAD), rod(c, [i ? -0.12 : 0.12, 0.42, 0.05], 0.018, FRAME)]; }),
  pedals: (o, J) => ['l', 'r'].flatMap((s, i) => { const f = add(J[s].An, [0, -0.1, 0.06]), c = [i ? -0.09 : 0.09, o.c[1], o.c[2]]; return [box(f, [0.09, 0.025, 0.12], DARK), rod(c, [c[0], f[1], f[2]], 0.014)]; }),
};

export function buildProps(list, J) { return (list || []).flatMap(([k, o]) => make[k](o || {}, J)); }
