import { h, icon, iconBtn, sheet, toast, confirmSheet } from '../dom.js';
import { S, getEx, save } from '../store.js';
import { go, back, refresh, tickers } from '../app.js';
import { viewer } from '../body/stage.js';
import { VIDEOS } from '../data/videos.js';
import { isNative, native } from '../native.js';
import { session } from '../nowplaying.js';
import { MUSCLE_KO } from '../data/exercises.js';
import { historyOf, kg, inUnit, toUnit, unitOf, fmtFull, setLabel } from '../calc.js';
import { head, has3d, heatFor, xpic } from './common.js';
import { basicOf } from '../data/basics.js';
import { lineChart } from './plot.js';
import { unitSheet } from './unit.js';
import { hear } from '../liftcoach.js';
import { talking } from '../voice.js';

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
  const ray = h('button', { class: 'ctl', 'aria-pressed': 'false', onclick: () => { v.xray = !v.xray; ray.setAttribute('aria-pressed', String(v.xray)); } }, '엑스레이');
  return h('div', { class: 'ctls scroll' }, play, slow, ray, h('span', { class: 'grow' }), [['앞', 0], ['옆', 90], ['뒤', 180]].map(([l, y]) => h('button', { class: 'ctl', onclick: () => v.view(y) }, l)));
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
      session('auto'); // 폰이 무음이어도 영상 소리는 나오게 한다. 다른 앱의 소리는 멈춘다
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
  const key = ex.type === 'sec' ? 'sec' : ex.type === 'cardio' ? 'km' : hist.some((p) => p.kg) ? 'rm' : 'reps', unit = { sec: '초', km: 'km', rm: unitOf(ex), reps: '회' }[key], name = { sec: '버틴 시간', km: '거리', rm: '예상 1RM', reps: '최다 횟수' }[key];
  const pts = hist.slice(0, 30).reverse().map((p) => ({ t: p.start, v: key === 'rm' ? inUnit(ex, p.rm) : p[key] })).filter((p) => p.v > 0); if (pts.length < 2) return null;
  return lineChart({ title: `${name} 변화`, unit, pts, f: (v) => (key === 'rm' ? Math.round(v) : kg(v)) });
}

// 자세 듣기. 말하는 동안에는 멈추기로 바뀐다
function hearBtn(ex) {
  const b = h('button', { class: 'text-btn unitb', onclick: () => { if (S.settings.quiet) return toast('음성·음악 끄기를 켜 두어 들을 수 없습니다.'); hear(ex); draw(); } }); let was = null;
  const draw = () => { const on = talking(); if (on === was) return; was = on; b.setAttribute('aria-label', on ? '자세 설명 멈추기' : '자세 설명 듣기'); b.replaceChildren(icon(on ? 'pause' : 'play', 16), on ? '멈추기' : '듣기'); };
  draw(); tickers.add(draw); return { el: b, off: () => tickers.delete(draw) };
}

export function exercise(id) {
  const ex = getEx(id), hist = historyOf(S.workouts, id), best = hist.length ? { kg: Math.max(...hist.map((p) => p.kg)), rm: Math.max(...hist.map((p) => p.rm)), reps: Math.max(...hist.map((p) => p.reps)), sec: Math.max(...hist.map((p) => p.sec)), km: Math.max(...hist.map((p) => p.km)) } : null;
  const isCustom = S.custom.some((e) => e.id === id), stat = (v, u, l) => h('div', {}, h('b', { class: 'num' }, v, h('small', {}, u)), h('span', {}, l));
  const stats = best && (ex.type === 'sec' ? [stat(best.sec, '초', '최장 시간')] : ex.type === 'cardio' ? [stat(kg(best.km), 'km', '최장 거리')] : best.kg ? [stat(kg(toUnit(ex, best.kg)), unitOf(ex), '최고 무게'), stat(Math.round(inUnit(ex, best.rm)), unitOf(ex), '예상 1RM')] : [stat(best.reps, '회', '최다 횟수')]);
  const talk = ex.how.length > 0 && hearBtn(ex);
  return { full: true, onleave: () => { viewer().stop(); if (talk) talk.off(); }, el: h('main', { class: 'screen ex split' }, head(ex.name, { fallback: 'library', sub: [ex.group, ex.equip].filter(Boolean).join(' · '), right: isCustom && iconBtn('trash', '운동 삭제', () => confirmSheet('이 운동을 목록에서 지울까요?', '지난 기록은 남지만 이름이 "삭제된 운동"으로 보입니다.', '지우기', () => { S.custom = S.custom.filter((e) => e.id !== id); for (const r of [...S.routines, ...S.stretches]) r.items = r.items.filter((i) => i !== id); save(); back('library'); }, { danger: true })) }),
    stage(ex), has3d(ex) && controls(),
    h('div', { class: 'muscles' }, ex.main.map((m) => h('span', { class: 'm main' }, MUSCLE_KO[m])), ex.sub.map((m) => h('span', { class: 'm' }, MUSCLE_KO[m]))),
    ex.how.length > 0 && h('section', {}, h('div', { class: 'row' }, h('h2', { class: 'grow' }, '하는 방법'), talk.el), h('ol', { class: 'steps' }, ex.how.map((t) => h('li', {}, t)))),
    ex.avoid.length > 0 && h('section', {}, h('h2', {}, '주의할 점'), h('ul', { class: 'avoid' }, ex.avoid.map((t) => h('li', {}, t)))),
    basicOf(id) && h('button', { class: 'card bcard', onclick: () => go('lesson/' + basicOf(id).id) }, xpic(basicOf(id), 's'), h('span', { class: 'grow' }, h('b', {}, `기본기: ${basicOf(id).name}`), h('span', { class: 'dim small' }, '틀린 자세와 바른 자세를 엑스레이로 비교합니다.')), icon('right', 20)),
    h('section', {}, h('h2', {}, '자세 영상'), video(ex)),
    h('section', {}, h('h2', {}, '내 메모'), h('textarea', { rows: 2, placeholder: '의자 4칸, 손잡이 넓게 등 나만의 세팅', value: S.notes[id] || '', oninput: (e) => { S.notes[id] = e.target.value; save(); } })),
    h('section', {}, h('div', { class: 'row' }, h('h2', { class: 'grow' }, '내 기록'), (ex.type === 'kg' || best?.kg > 0) && h('button', { class: 'text-btn unitb', 'aria-label': `무게 단위 ${unitOf(ex)}, 바꾸기`, onclick: () => unitSheet(id, { after: refresh }) }, unitOf(ex), icon('swap', 15))), best ? [h('div', { class: 'stats two' }, stats), chart(ex, hist), h('ul', { class: 'plain hist' }, hist.slice(0, 10).map((p) => h('li', {}, h('button', { onclick: () => go('log/' + p.id) }, h('span', { class: 'dim num' }, fmtFull(p.start)), h('span', { class: 'num' }, p.sets.map((s) => setLabel(ex, s)).join('  '))))))] : h('p', { class: 'dim' }, '아직 기록이 없습니다.'))) };
}
