import { h, icon, iconBtn, sheet, toast, confirmSheet } from '../dom.js';
import { S, getEx, save } from '../store.js';
import { go, back, refresh } from '../app.js';
import { viewer } from '../body/stage.js';
import { VIDEOS } from '../data/videos.js';
import { isNative, native } from '../native.js';
import { MUSCLE_KO } from '../data/exercises.js';
import { historyOf, kg, fmtFull, setLabel } from '../calc.js';
import { head, has3d, heatFor } from './common.js';

export function stage(ex, { compact } = {}) {
  if (!has3d(ex)) return h('div', { class: 'stage none' }, h('p', { class: 'dim' }, '직접 추가한 운동은 3D 동작이 없습니다.'));
  const v = viewer(); v.speed = 1; v.playing = true; v.canvas.style.transform = ''; v.show(ex.id, heatFor(ex), { compact });
  if (!v.r) return h('div', { class: 'stage none' }, h('p', { class: 'dim' }, '이 기기에서는 3D를 표시할 수 없습니다.'));
  return h('div', { class: `stage ${compact ? 'compact' : ''}` }, v.canvas);
}
export function controls() {
  const v = viewer();
  const play = iconBtn('pause', '멈추기', () => { v.playing = !v.playing; play.replaceChildren(icon(v.playing ? 'pause' : 'play')); play.setAttribute('aria-label', v.playing ? '멈추기' : '재생'); }, 'ctl');
  const slow = h('button', { class: 'ctl', 'aria-pressed': 'false', onclick: () => { v.speed = v.speed === 1 ? 0.4 : 1; slow.setAttribute('aria-pressed', String(v.speed !== 1)); } }, '느리게');
  return h('div', { class: 'ctls' }, play, slow, h('span', { class: 'grow' }), [['앞', 0], ['옆', 90], ['뒤', 180]].map(([l, y]) => h('button', { class: 'ctl', onclick: () => v.view(y) }, l)));
}
export const ytId = (u) => (u.match(/(?:youtu\.be\/|v=|shorts\/|embed\/|live\/)([\w-]{11})/) || [])[1];

function video(ex) {
  const own = S.videos[ex.id], v = own ? [own.id, '내가 고른 영상', '', own.start || 0] : VIDEOS[ex.id];
  const search = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(ex.name + (ex.group === '스트레칭' ? ' 스트레칭 방법' : ' 자세'));
  const box = h('div', { class: 'video' });
  if (v) {
    const [id, title, ch, start = 0] = v, img = h('img', { src: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, alt: '', loading: 'lazy', onerror: () => img.remove() });
    box.append(h('button', { class: 'vid', 'aria-label': `${title} 재생`, onclick: () => {
      if (!navigator.onLine) return toast('영상은 인터넷에 연결되어 있을 때 볼 수 있습니다.');
      if (isNative) return native('open', { url: `https://www.youtube.com/watch?v=${id}&t=${start}s` });
      box.firstChild.replaceWith(h('iframe', { class: 'vid', src: `https://www.youtube-nocookie.com/embed/${id}?playsinline=1&autoplay=1&rel=0&start=${start}`, title, allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen', allowfullscreen: true, referrerpolicy: 'strict-origin-when-cross-origin' }));
    } }, img, h('i', { class: 'playbtn' }, icon('play', 30))), h('p', { class: 'vcap' }, h('b', {}, title), ch && h('span', { class: 'dim small' }, ch)));
  } else box.append(h('p', { class: 'dim' }, '골라 둔 영상이 없습니다. 유튜브에서 찾아 링크를 저장해 두세요.'));
  box.append(h('div', { class: 'row2' }, h('a', { class: 'btn', href: search, target: '_blank', rel: 'noopener' }, icon('yt', 20), '유튜브에서 찾기'), h('button', { class: 'btn', onclick: () => setVideo(ex) }, icon('link', 20), own ? '영상 바꾸기' : '내 영상 저장')));
  return box;
}
function setVideo(ex) {
  let url = '';
  sheet('내 영상 저장', (close) => [h('p', { class: 'dim' }, '유튜브 앱에서 공유 → 링크 복사를 누른 뒤 여기에 붙여 넣으세요.'), h('label', { class: 'field' }, '유튜브 링크', h('input', { type: 'url', placeholder: 'https://youtu.be/…', oninput: (e) => { url = e.target.value; } })),
    h('button', { class: 'btn primary big', onclick: () => { const id = ytId(url); if (!id) return toast('유튜브 링크가 아닙니다. 주소를 다시 확인해 주세요.'); S.videos[ex.id] = { id, start: +(url.match(/[?&]t=(\d+)/) || [])[1] || 0 }; save(); close(); refresh(); } }, '저장'),
    S.videos[ex.id] && h('button', { class: 'btn', onclick: () => { delete S.videos[ex.id]; save(); close(); refresh(); } }, '기본 영상으로 되돌리기')]);
}

// 기록 변화 그래프: 한 가지 값만 그리는 선 그래프. 손가락으로 짚으면 그날 값이 보인다.
function chart(ex, hist) {
  const key = ex.type === 'sec' ? 'sec' : ex.type === 'cardio' ? 'km' : hist.some((p) => p.kg) ? 'rm' : 'reps', unit = { sec: '초', km: 'km', rm: 'kg', reps: '회' }[key], name = { sec: '버틴 시간', km: '거리', rm: '예상 1RM', reps: '최다 횟수' }[key];
  const pts = hist.slice(0, 30).reverse().map((p) => ({ t: p.start, v: p[key] })).filter((p) => p.v > 0); if (pts.length < 2) return null;
  const W = 340, H = 150, L = 6, R = 40, T = 14, B = 22, t0 = pts[0].t, t1 = pts.at(-1).t, vs = pts.map((p) => p.v), lo0 = Math.min(...vs), hi0 = Math.max(...vs), pad = Math.max((hi0 - lo0) * 0.2, hi0 * 0.03, 0.5), lo = Math.max(0, lo0 - pad), hi = hi0 + pad;
  const X = (t) => L + ((t - t0) / (t1 - t0 || 1)) * (W - L - R), Y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B), f = (v) => (key === 'rm' ? Math.round(v) : kg(v));
  const last = pts.at(-1), mk = (v) => `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="grid"/>`;
  const svg = h('div', { class: 'plot' }); svg.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${name} 변화, ${f(pts[0].v)}${unit}에서 ${f(last.v)}${unit}">${mk(lo + (hi - lo) * 0.05)}${mk((lo + hi) / 2)}${mk(hi - (hi - lo) * 0.05)}<path d="M${pts.map((p) => `${X(p.t).toFixed(1)} ${Y(p.v).toFixed(1)}`).join('L')}" class="line"/><line class="cross" y1="${T}" y2="${H - B}" hidden/><circle class="dot" r="4.5" cx="${X(last.t)}" cy="${Y(last.v)}"/><text x="${W - R + 8}" y="${Y(last.v) + 4}" class="val">${f(last.v)}</text><text x="${L}" y="${H - 5}" class="ax">${fmtFull(t0).slice(2)}</text><text x="${W - R}" y="${H - 5}" class="ax" text-anchor="end">${fmtFull(t1).slice(2)}</text></svg>`;
  const tip = h('p', { class: 'tip dim small num' }, `${fmtFull(last.t)} · ${f(last.v)}${unit}`), dot = svg.querySelector('.dot'), cross = svg.querySelector('.cross');
  const move = (e) => { const b = svg.getBoundingClientRect(), x = ((e.clientX - b.left) / b.width) * W, p = pts.reduce((a, c) => (Math.abs(X(c.t) - x) < Math.abs(X(a.t) - x) ? c : a)); dot.setAttribute('cx', X(p.t)); dot.setAttribute('cy', Y(p.v)); cross.removeAttribute('hidden'); cross.setAttribute('x1', X(p.t)); cross.setAttribute('x2', X(p.t)); tip.textContent = `${fmtFull(p.t)} · ${f(p.v)}${unit}`; };
  svg.addEventListener('pointerdown', move); svg.addEventListener('pointermove', move);
  return h('figure', { class: 'chart' }, h('figcaption', {}, h('b', {}, `${name} 변화`), tip), svg);
}

export function exercise(id) {
  const ex = getEx(id), hist = historyOf(S.workouts, id), best = hist.length ? { kg: Math.max(...hist.map((p) => p.kg)), rm: Math.max(...hist.map((p) => p.rm)), reps: Math.max(...hist.map((p) => p.reps)), sec: Math.max(...hist.map((p) => p.sec)), km: Math.max(...hist.map((p) => p.km)) } : null;
  const isCustom = S.custom.some((e) => e.id === id), stat = (v, u, l) => h('div', {}, h('b', { class: 'num' }, v, h('small', {}, u)), h('span', {}, l));
  const stats = best && (ex.type === 'sec' ? [stat(best.sec, '초', '최장 시간')] : ex.type === 'cardio' ? [stat(kg(best.km), 'km', '최장 거리')] : best.kg ? [stat(kg(best.kg), 'kg', '최고 무게'), stat(Math.round(best.rm), 'kg', '예상 1RM')] : [stat(best.reps, '회', '최다 횟수')]);
  return { full: true, onleave: () => viewer().stop(), el: h('main', { class: 'screen ex split' }, head(ex.name, { fallback: 'library', sub: [ex.group, ex.equip].filter(Boolean).join(' · '), right: isCustom && iconBtn('trash', '운동 삭제', () => confirmSheet('이 운동을 목록에서 지울까요?', '지난 기록은 남지만 이름이 "삭제된 운동"으로 보입니다.', '지우기', () => { S.custom = S.custom.filter((e) => e.id !== id); for (const r of S.routines) r.items = r.items.filter((i) => i !== id); save(); back('library'); }, { danger: true })) }),
    stage(ex), has3d(ex) && controls(),
    h('div', { class: 'muscles' }, ex.main.map((m) => h('span', { class: 'm main' }, MUSCLE_KO[m])), ex.sub.map((m) => h('span', { class: 'm' }, MUSCLE_KO[m]))),
    ex.how.length > 0 && h('section', {}, h('h2', {}, '하는 방법'), h('ol', { class: 'steps' }, ex.how.map((t) => h('li', {}, t)))),
    ex.avoid.length > 0 && h('section', {}, h('h2', {}, '주의할 점'), h('ul', { class: 'avoid' }, ex.avoid.map((t) => h('li', {}, t)))),
    h('section', {}, h('h2', {}, '자세 영상'), video(ex)),
    h('section', {}, h('h2', {}, '내 메모'), h('textarea', { rows: 2, placeholder: '의자 4칸, 손잡이 넓게 등 나만의 세팅', value: S.notes[id] || '', oninput: (e) => { S.notes[id] = e.target.value; save(); } })),
    h('section', {}, h('h2', {}, '내 기록'), best ? [h('div', { class: 'stats two' }, stats), chart(ex, hist), h('ul', { class: 'plain hist' }, hist.slice(0, 10).map((p) => h('li', {}, h('button', { onclick: () => go('log/' + p.id) }, h('span', { class: 'dim num' }, fmtFull(p.start)), h('span', { class: 'num' }, p.sets.map((s) => setLabel(ex, s)).join('  '))))))] : h('p', { class: 'dim' }, '아직 기록이 없습니다.'))) };
}
