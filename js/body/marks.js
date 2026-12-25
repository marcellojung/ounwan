// 뼈 위에 긋는 안내선. 바른 자세는 초록, 틀린 자세는 주황으로 그린다.
import { add, sub, mul, mid, len, norm, lerp3, ortho, cross, mat } from './math.js';
export const GOOD = [0.16, 0.86, 0.44], BAD = [1, 0.66, 0.08];
const sole = (F, z) => add(F.An, add(mul(F.Rf[1], -0.055), mul(F.Rf[2], z)));
const S = { a: 'l', b: 'r' };
// 각 이름이 돌려주는 것: 이을 점들의 목록
const LINES = {
  spine: (J) => [[J.pelvis, J.waist, J.chest, J.chestMid, J.neck, J.head]],
  neck: (J) => [[J.chest, J.chestMid, J.neck, J.head]],
  belly: (J) => [[J.pelvis, J.waist, J.chest]],
  line: (J) => [[J.head, J.neck, J.chestMid, J.waist, J.pelvis, mid(J.l.K, J.r.K), mid(J.l.An, J.r.An)]],
  plumb: (J) => [[mid(J.a.Gr, J.b.Gr), J.chestMid, J.pelvis, mid(J.l.An, J.r.An)]],
  knees: (J) => ['l', 'r'].map((s) => [J[s].H, J[s].K, J[s].An]),
  feet: (J) => ['l', 'r'].map((s) => [sole(J[s], -0.06), sole(J[s], 0.17)]),
  hips: (J) => [[J.l.H, J.r.H], ...['l', 'r'].map((s) => [J[s].H, J[s].K])],
  shoulders: (J) => [[J.a.S, J.b.S]],
  arms: (J) => ['a', 'b'].map((s) => [J[s].S, J[s].El, J[s].Gr]),
};
// 가까이 볼 곳: 가운데 점과 보일 반지름
const LOOK = {
  feet: (J) => [mid(J.l.An, J.r.An), 0.42], knees: (J) => [mid(J.l.K, J.r.K), 0.56], hips: (J) => [mid(J.pelvis, mid(J.l.K, J.r.K)), 0.62], belly: (J) => [J.waist, 0.5],
  shoulders: (J) => [J.chestMid, 0.52], head: (J) => [J.neck, 0.45], elbows: (J) => [mid(J.a.El, J.b.El), 0.5], hands: (J) => [mid(J.a.Gr, J.b.Gr), 0.55],
};
export const lookAtPart = (name, J) => LOOK[name]?.(J) || null;
export function marksOf(names, J, bad) {
  const out = [], col = bad ? BAD : GOOD;
  const tube = (a, b, r) => { const v = sub(b, a), y = norm(v), x = ortho([1, 0, 0], y) || ortho([0, 0, 1], y); out.push({ mesh: 'cyl', m: mat([x, y, cross(x, y)], mid(a, b), [r, len(v), r]), col, gloss: 2 }); };
  const dot = (p, r) => out.push({ mesh: 'ball', m: mat([[1, 0, 0], [0, 1, 0], [0, 0, 1]], p, [r, r, r]), col, gloss: 2 });
  for (const n of (names || '').split(' ')) for (const pts of LINES[n]?.(J) || []) {
    const smooth = pts.length > 4 ? pts.flatMap((p, i) => (i + 1 < pts.length ? [0, 1, 2, 3].map((k) => curve(pts, i, k / 4)) : [p])) : pts;
    smooth.slice(1).forEach((p, i) => { tube(smooth[i], p, 0.0085); }); if (smooth !== pts) smooth.forEach((p) => dot(p, 0.0085));
    if (n === 'feet') pts.forEach((p) => dot(p, 0.014)); else (smooth === pts ? pts : [pts[0], pts.at(-1)]).forEach((p) => dot(p, 0.021));
  }
  return out;
}
function curve(P, i, t) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)]; if (!t) return b; const q = lerp3(b, c, t), m1 = mul(sub(c, a), 0.5), m2 = mul(sub(d, b), 0.5), h = t * t * (3 - 2 * t); return add(lerp3(b, c, h), add(mul(sub(m1, sub(c, b)), t * (1 - t) * (1 - t)), add(mul(sub(m2, sub(c, b)), -t * t * (1 - t)), mul(sub(q, lerp3(b, c, h)), 1)))); }
export const hasMark = (n) => n in LINES, hasLook = (n) => n in LOOK;
