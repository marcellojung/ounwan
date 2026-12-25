// 작은 그래프 두 가지: 선(변화)과 막대(기간별 양). 한 그래프에 한 값만 그리고, 짚으면 그 값이 위에 보인다.
import { h } from '../dom.js';
import { fmtFull, fmtDate } from '../calc.js';
const W = 340, H = 150, L = 6, R = 40, T = 14, B = 22;
const near = (svg, e, pts, X) => { const b = svg.getBoundingClientRect(), x = ((e.clientX - b.left) / b.width) * W; return pts.reduce((a, c) => (Math.abs(X(c) - x) < Math.abs(X(a) - x) ? c : a)); };
const frame = (title, tip, svg, cls) => h('figure', { class: `chart ${cls}` }, h('figcaption', {}, h('b', {}, title), tip), svg);
export function lineChart({ title, unit, pts, f = (v) => v, cls = '' }) {
  if (pts.length < 2) return null;
  const t0 = pts[0].t, t1 = pts.at(-1).t, vs = pts.map((p) => p.v), lo0 = Math.min(...vs), hi0 = Math.max(...vs), pad = Math.max((hi0 - lo0) * 0.2, hi0 * 0.03, 0.5), lo = Math.max(0, lo0 - pad), hi = hi0 + pad;
  const X = (p) => L + ((p.t - t0) / (t1 - t0 || 1)) * (W - L - R), Y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B), last = pts.at(-1), mk = (v) => `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="grid"/>`;
  const svg = h('div', { class: 'plot' }); svg.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${title}, ${f(pts[0].v)}${unit}에서 ${f(last.v)}${unit}">${mk(lo + (hi - lo) * 0.05)}${mk((lo + hi) / 2)}${mk(hi - (hi - lo) * 0.05)}<path d="M${pts.map((p) => `${X(p).toFixed(1)} ${Y(p.v).toFixed(1)}`).join('L')}" class="line"/><line class="cross" y1="${T}" y2="${H - B}" hidden/><circle class="dot" r="4.5" cx="${X(last)}" cy="${Y(last.v)}"/><text x="${W - R + 8}" y="${Y(last.v) + 4}" class="val">${f(last.v)}</text><text x="${L}" y="${H - 5}" class="ax">${fmtFull(t0).slice(2)}</text><text x="${W - R}" y="${H - 5}" class="ax" text-anchor="end">${fmtFull(t1).slice(2)}</text></svg>`;
  const tip = h('p', { class: 'tip dim small num' }, `${fmtFull(last.t)} · ${f(last.v)}${unit}`), dot = svg.querySelector('.dot'), cross = svg.querySelector('.cross');
  const move = (e) => { const p = near(svg, e, pts, X); dot.setAttribute('cx', X(p)); dot.setAttribute('cy', Y(p.v)); cross.removeAttribute('hidden'); cross.setAttribute('x1', X(p)); cross.setAttribute('x2', X(p)); tip.textContent = `${fmtFull(p.t)} · ${f(p.v)}${unit}`; };
  svg.addEventListener('pointerdown', move); svg.addEventListener('pointermove', move);
  return frame(title, tip, svg, cls);
}
// goal이 있으면 목표선을 긋는다. name(p)는 짚었을 때 보일 기간 이름
export function barChart({ title, unit, pts, f = (v) => v, goal = 0, name = (p) => fmtDate(p.t), cls = '' }) {
  if (!pts.some((p) => p.v > 0)) return null;
  const hi = Math.max(goal, ...pts.map((p) => p.v)) * 1.08, slot = (W - L * 2) / pts.length, w = Math.min(22, slot - 2), X = (p) => L + (pts.indexOf(p) + 0.5) * slot, Y = (v) => T + (1 - v / hi) * (H - T - B), base = H - B;
  const bar = (p) => { const x = X(p) - w / 2, y = Math.min(base - 1, Y(p.v)), r = Math.min(4, w / 2, base - y); return p.v > 0 ? `<path class="bar1" data-t="${p.t}" d="M${x} ${base}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${base}Z"/>` : ''; };
  const svg = h('div', { class: 'plot' }), got = pts.filter((p) => p.v > 0), last = got.at(-1); svg.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${title}. ${got.map((p) => `${name(p)} ${f(p.v)}${unit}`).join(', ')}"><line x1="${L}" x2="${W - L}" y1="${base}" y2="${base}" class="grid"/>${goal ? `<line x1="${L}" x2="${W - L}" y1="${Y(goal)}" y2="${Y(goal)}" class="goal"/><text x="${W - L}" y="${Y(goal) - 5}" class="ax" text-anchor="end">목표 ${f(goal)}${unit}</text>` : ''}${pts.map(bar).join('')}<text x="${L}" y="${H - 5}" class="ax">${name(pts[0])}</text><text x="${W - L}" y="${H - 5}" class="ax" text-anchor="end">${name(pts.at(-1))}</text></svg>`;
  const tip = h('p', { class: 'tip dim small num' }), pick = (p) => { tip.textContent = `${name(p)} · ${f(p.v)}${unit}`; svg.querySelectorAll('.bar1').forEach((e) => e.classList.toggle('on', e.dataset.t === String(p.t))); }; pick(last);
  const move = (e) => pick(near(svg, e, pts, X)); svg.addEventListener('pointerdown', move); svg.addEventListener('pointermove', move);
  return frame(title, tip, svg, cls);
}
// 가로 막대 목록
export const rows = (list, unit, f = (v) => v) => { const hi = Math.max(...list.map((r) => r.v), 1); return h('ul', { class: 'bars' }, list.map((r) => { const i = h('i', {}); i.style.width = `${Math.max(1.5, (r.v / hi) * 100)}%`; return h('li', {}, h('span', {}, r.name), h('span', { class: 'track' }, i), h('b', { class: 'num' }, f(r.v), h('small', {}, unit))); })); };
