import { h, icon, iconBtn, toast, confirmSheet, sheet, fill, keepFocus } from '../dom.js';
import { S, save, flush, getEx, uid, backupText, parseBackup, restore, wipe, newItem, swapIn } from '../store.js';
import { go, back, refresh } from '../app.js';
import { fmtFull, num, blank, AIM, aimText } from '../calc.js';
import { head, pic, seg, stepper } from './common.js';
import { isNative, native, syncWorkout } from '../native.js';
import { canShowOnLock } from '../nowplaying.js';
import { version, checkNow } from '../update.js';
import { canNotify } from '../call.js';
import { hush, voiceChoices, voiceNow, onVoices } from '../voice.js';
import { listen, setVoice, pickSheet, RATES } from './voicepick.js';
import { SAY, LIFT } from '../coach.js';
import { canPlay } from '../music.js';
import { kinds, loud, quietRows, coachRow, muted } from './musicpick.js';
import { TRACKS } from '../data/music.js';
import { swapSheet } from './swap.js';

const row = (label, desc, ctl) => h('div', { class: 'set' }, h('div', { class: 'grow' }, h('b', {}, label), desc && h('p', { class: 'dim small' }, desc)), ctl);
const toggle = (k, label, after) => h('button', { class: `switch ${S.settings[k] ? 'on' : ''}`, role: 'switch', 'aria-checked': String(S.settings[k]), 'aria-label': label, onclick: (e) => { S.settings[k] = !S.settings[k]; e.currentTarget.classList.toggle('on', S.settings[k]); e.currentTarget.setAttribute('aria-checked', String(S.settings[k])); save(); after?.(); } }, h('i', {}));
const number = (k, label, unit, lo, hi, whole) => h('label', { class: 'unit' }, h('input', { class: 'num', inputmode: 'decimal', value: S.settings[k], 'aria-label': `${label} (${unit})`, onchange: (e) => { const raw = num(e.target.value) || S.settings[k], v = Math.min(hi, Math.max(lo, whole ? Math.round(raw) : raw)); S.settings[k] = v; e.target.value = v; save(); } }), unit);

// 음성 안내를 켰을 때만 보이는 칸: 목소리, 속도, 높낮이. 바꾸면 바로 한 문장을 들려준다.
function voiceRows(draw) {
  const v = voiceNow(), many = voiceChoices().length > 1, three = (k, label, opts) => { const s = seg(opts, S.settings[k], (x) => { setVoice(k, x); draw(); }); s.setAttribute('aria-label', label); return row(label, '', s); };
  const about = v && (v.ai ? `${v.name} · AI 목소리. 처음 듣는 문장은 인터넷이 필요합니다.` : many ? v.name : `${v.name} · 이 기기에서 쓸 수 있는 한국어 목소리는 이것 하나입니다.`);
  return (S.settings.voice || S.settings.voiceLift) && [v && row('목소리', about, many && h('button', { class: 'btn', onclick: () => pickSheet(draw) }, '바꾸기')),
    // 값은 사파리의 유나로 재어 정했다: 0.85는 0.8배, 1.1은 1.3배 빠르기이고, 높낮이는 0.8이면 거의 같게 들린다. AI 목소리의 높낮이는 바꿀 수 없다
    three('voiceRate', '말하는 속도', RATES), !v?.ai && three('voicePitch', '목소리 높낮이', [[0.6, '낮게'], [1, '보통'], [1.25, '높게']])];
}

export async function exportBackup() {
  const at = Date.now(), name = `오운완-백업-${fmtFull(at).replace(/\./g, '')}.json`, file = new File([backupText()], name, { type: 'application/json' }), ok = () => { S.settings.lastBackup = at; save(); refresh(); };
  const cur = S.active, lack = cur && !cur.editId && cur.items.some((i) => i.sets.some(blank)) ? ' 하던 운동에서 횟수나 시간이 빈 세트는 넣지 않았습니다.' : '';
  if (isNative) { if (await native('share', { name, text: backupText() })) { ok(); toast('백업 파일을 내보냈습니다.' + lack); } return; }
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); ok(); toast('백업 파일을 내보냈습니다.' + lack); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = h('a', { href: URL.createObjectURL(file), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  // 내려받기는 막히거나 취소돼도 앱이 알 수 없다. 받았는지 묻고 나서 백업한 것으로 친다.
  confirmSheet('백업 파일을 받았나요?', `받은 파일 목록에 "${name}"이 있는지 확인해 주세요.${lack}`, '받았어요', () => { ok(); toast('백업을 마쳤습니다.'); }, { no: '아니요' });
}
export function settings() {
  const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const d = parseBackup(await f.text(), true); confirmSheet('백업을 불러올까요?', `백업에는 운동 기록 ${d.workouts.length}개가 있습니다. 지금 폰에 있는 기록 ${S.workouts.length}개를 대신합니다.${S.active?.editId ? ' 고치던 내용은 사라집니다.' : ''}`, '불러오기', async () => { if (!(await restore(d))) return toast('불러오지 못했습니다. 원래 기록은 그대로 있습니다.'); toast(`기록 ${d.workouts.length}개를 불러왔습니다.`); refresh(); }, { danger: S.workouts.length > 0 }); } catch (err) { toast(err instanceof SyntaxError ? '백업 파일을 읽을 수 없습니다.' : err.message); } } });
  const installed = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  const ver = h('span', { class: 'num' }, '확인 중'); version().then((v) => { ver.textContent = v || '개발용'; });
  const wait = h('div', {}), drawWait = () => wait.replaceChildren(seg([[0, '끄기'], ...[1, 2, 3, 5].map((v) => [v, `${v}분`])], S.settings.call, (v) => { S.settings.call = v; save(); drawWait(); })); drawWait();
  const voice = h('div', { class: 'vset' }), drawVoice = () => keepFocus(voice, () => fill(voice, voiceRows(drawVoice))); drawVoice(); onVoices(drawVoice);
  const songs = h('div', { class: 'vset' }), drawSongs = () => keepFocus(songs, () => fill(songs, row('스트레칭', '', kinds('stretch', drawSongs, true)), row('운동', '', kinds('lift', drawSongs, true)), row('음악 크기', '', loud(drawSongs)))); drawSongs();
  const allow = canNotify && Notification.permission, notify = allow && row('알림으로도 부르기', { granted: '화면이 꺼져 있을 때 폰 알림도 함께 보냅니다. 끄려면 폰 설정의 알림에서 오운완을 끄세요.', denied: '알림이 막혀 있습니다. 폰 설정의 알림에서 오운완을 켜 주세요.' }[allow] || '화면이 꺼져 있을 때 폰 알림도 함께 보냅니다.', allow === 'default' ? h('button', { class: 'btn', onclick: () => Notification.requestPermission().then(refresh) }, '알림 켜기') : h('span', { class: 'dim' }, allow === 'granted' ? '켜짐' : '꺼짐'));
  const lock = h('section', { class: 'note', hidden: true });
  if (isNative) native('status').then((s) => { if (!s || (s.live && s.alerts)) return; lock.hidden = false; lock.append(h('b', {}, s.live ? '휴식 종료 알림이 꺼져 있습니다' : '잠금화면 표시가 꺼져 있습니다'), h('p', { class: 'dim' }, s.live ? '화면이 잠긴 동안 휴식이 끝나도 알려 줄 수 없습니다. 아이폰 설정에서 알림을 켜 주세요.' : '아이폰 설정에서 실시간 현황을 켜면 운동 중인 세트와 휴식 시간이 잠금화면에 보입니다.'), h('button', { class: 'text-btn hot', onclick: () => native('settings') }, '아이폰 설정 열기')); });
  return { full: true, onleave: () => { onVoices(null); hush(); }, el: h('main', { class: 'screen settings' }, head('설정'),
    lock, !installed && !isNative && h('section', { class: 'note' }, h('b', {}, '홈 화면에 추가하기'), h('p', { class: 'dim' }, '사파리 아래쪽 공유 버튼 → "홈 화면에 추가"를 누르면 앱처럼 쓸 수 있습니다. 홈 화면 앱과 사파리는 기록을 따로 저장하니, 추가한 뒤에는 홈 화면 앱에서만 기록하세요.')),
    h('section', {}, h('h2', {}, '소리'), quietRows(refresh), muted(voice)),
    h('section', {}, h('h2', {}, '운동'), row('몸무게', '칼로리를 어림할 때 씁니다.', number('bodyKg', '몸무게', 'kg', 30, 250)), row('기본 휴식 시간', '세트를 완료하면 자동으로 시작됩니다.', number('rest', '기본 휴식 시간', '초', 10, 600)), row('다음 무게 추천', '지난번 세트를 모두 채웠으면 조금 올려 보라고 권합니다.', toggle('suggest', '다음 무게 추천')), muted(coachRow(() => { drawVoice(); if (S.settings.voiceLift && !S.active) listen([LIFT.set]); })), !isNative && canShowOnLock && muted(row('잠금화면에 표시', '운동 중인 세트와 남은 휴식 시간을 잠금화면에 띄우고, 잠겨 있어도 종료음을 울립니다. 운동을 시작할 때 다른 앱의 음악이 멈춥니다. 음악을 다시 틀면 그대로 두고, 대신 이 표시를 쉽니다.', toggle('lock', '잠금화면에 표시', () => syncWorkout(S, getEx)))), row('운동 중 화면 켜 두기', isNative ? '꺼도 휴식 시간은 잠금화면에 계속 보입니다.' : '잠금화면 표시를 끈 상태로 화면이 잠기면 종료음이 울리지 않습니다.', toggle('awake', '운동 중 화면 켜 두기'))),
    h('section', {}, h('h2', {}, '스트레칭'), row('인터벌', '동작과 동작 사이에 쉬면서 자세를 바꾸는 시간입니다.', number('gap', '인터벌', '초', 3, 60, true)), muted(row('음성 안내', '자세, 주의할 점, 호흡, 남은 시간을 읽어 줍니다.', toggle('voice', '음성 안내', () => { drawVoice(); if (S.settings.voice) listen([SAY.first, SAY.breath]); else hush(); })))),
    canPlay && muted(h('section', { class: 'msec' }, h('h2', {}, '배경 음악'), h('p', { class: 'dim' }, '트레이너 음성과 따로 켜고 끕니다. 고르면 잠깐 들려주고, 음성이 나올 때는 저절로 작아집니다. 처음 듣는 곡은 인터넷이 필요합니다. 켜 두면 다른 음악 앱의 소리는 멈춥니다.'), songs)),
    !isNative && h('section', {}, h('h2', {}, '다시 부르기'), h('p', { class: 'dim' }, `세트를 하나 이상 끝낸 뒤 휴식이 끝나고 이 시간 동안 아무 조작이 없으면 소리와 안내로 부릅니다. 세 번까지 부릅니다.${canShowOnLock ? ' 화면이 잠긴 동안에는 "잠금화면에 표시"가 켜져 있어야 부를 수 있습니다.' : ''}`), wait, notify),
    h('section', {}, h('h2', {}, '백업'), h('p', { class: 'dim' }, `기록은 이 폰에만 있습니다. 폰을 바꾸거나 앱을 지우기 전에 꼭 내보내세요. ${S.settings.lastBackup ? `마지막 백업: ${fmtFull(S.settings.lastBackup)}` : '아직 백업한 적이 없습니다.'}`), h('div', { class: 'row2' }, h('button', { class: 'btn', onclick: () => file.click() }, '불러오기'), h('button', { class: 'btn primary', onclick: exportBackup }, '내보내기')), file),
    h('section', {}, h('h2', {}, '계산 방법'), h('p', { class: 'dim' }, '볼륨은 무게 × 횟수의 합입니다. 덤벨은 한 개 무게를 적으면 두 개로 계산합니다. 1RM은 Epley 공식, 칼로리는 몸무게와 시간으로 어림한 값입니다. 하루 칼로리 목표는 Mifflin-St Jeor 식에 활동량을 곱해 구합니다.')),
    h('section', {}, h('h2', {}, '3D 몸 모형'), h('p', { class: 'dim small' }, 'Z-Anatomy – The libre 3D atlas of anatomy (CC BY-SA 4.0)와 그 바탕인 BodyParts3D, © The Database Center for Life Science (CC Attribution 4.0 International)의 근육과 뼈를 다듬고 줄여 만들었습니다. 이 앱의 몸 모형 파일(body.bin)도 CC BY-SA 4.0으로 나눕니다.'), h('a', { class: 'text-btn', href: 'https://www.z-anatomy.com', target: '_blank', rel: 'noopener' }, 'Z-Anatomy 보기')),
    canPlay && h('section', {}, h('h2', {}, '음악의 출처'), h('p', { class: 'dim small' }, '모두 만든 사람이 CC0로 공개해 누구나 쓸 수 있는 곡입니다. 길이와 소리 크기만 다듬었습니다.'), h('ul', { class: 'plain dim small' }, TRACKS.map((t) => h('li', {}, h('a', { href: t.from, target: '_blank', rel: 'noopener' }, `${t.name} · ${t.by}`))))),
    !isNative && h('section', {}, h('h2', {}, '앱 버전'), row(ver, '앱을 열 때마다 새 버전을 확인하고 저절로 바뀝니다.', h('button', { class: 'btn', onclick: checkNow }, '새 버전 확인'))),
    h('section', {}, h('button', { class: 'text-btn danger', onclick: () => confirmSheet('모든 기록을 지울까요?', `운동 기록 ${S.workouts.length}개, 루틴, 계획, 매일 체크, 메모, 저장한 영상이 모두 사라집니다. 되돌릴 수 없습니다.`, '모두 지우기', async () => { if (!(await wipe())) return toast('지우지 못했습니다. 원래 기록은 그대로 있습니다.'); toast('모두 지웠습니다.'); back(); }, { danger: true }) }, '모든 기록 지우기'))) };
}

// 루틴 만들기·수정. 운동을 고르러 다녀와도 내용이 남도록 draft에 둔다. 새로고침해도 이어서 만들도록 떠날 때 이 창(sessionStorage)에 적어 둔다.
const DRAFT = 'ounwan.routine';
export const draft = { key: null, r: null };
try { Object.assign(draft, JSON.parse(sessionStorage.getItem(DRAFT))); } catch { /* 읽을 수 없으면 새로 만든다 */ }
const keep = () => { try { if (draft.key) sessionStorage.setItem(DRAFT, JSON.stringify(draft)); else sessionStorage.removeItem(DRAFT); } catch { /* 적을 자리가 없으면 남기지 않는다 */ } };
addEventListener('pagehide', keep); document.addEventListener('visibilitychange', () => document.hidden && keep());
// 이 루틴에서 할 세트 수와 횟수(초·분). 정하지 않으면 지난번에 한 대로 채운다.
function aimSheet(r, e, draw) {
  const [k, label, unit, first, lo, hi, by] = AIM[e.type], was = r.goals?.[e.id], last = newItem(e.id).sets, g = was ? { ...was } : { n: e.type === 'cardio' ? 1 : Math.min(20, last.length), v: Math.min(hi, Math.max(lo, num(last.at(-1)[k]) || first)) };
  const line = (name, ctl) => h('div', { class: 'set' }, h('b', { class: 'grow' }, name), ctl);
  sheet(e.name, (close) => { const put = (x) => { r.goals = { ...r.goals }; if (x) r.goals[e.id] = x; else delete r.goals[e.id]; close(); draw(); };
    return [e.type !== 'cardio' && line('세트', stepper('세트', g.n, 1, 20, (v) => { g.n = v; }, 1, '세트')), line(label, stepper(label, g.v, lo, hi, (v) => { g.v = v; }, by, unit)),
      e.type === 'kg' && h('p', { class: 'dim small' }, '무게는 지난번에 든 무게로 채워 둡니다.'), h('button', { class: 'btn primary big', onclick: () => put(g) }, '정하기'), was && h('button', { class: 'text-btn', onclick: () => put(null) }, '지난번에 한 대로 하기')]; });
}
export function routineEdit(id) {
  const isNew = id.startsWith('new'), st = id === 'new-stretch' || S.stretches.some((r) => r.id === id), pool = st ? 'stretches' : 'routines';
  if (draft.key !== id) { const src = S[pool].find((r) => r.id === id); if (!isNew && !src) { back(); return null; } draft.key = id; draft.r = isNew ? { id: uid(), name: '', items: [], ...(st ? { sec: 30 } : {}) } : structuredClone(src); }
  const r = draft.r, box = h('ul', { class: 'plain' }), done = () => { draft.key = null; back(st ? 'stretch' : 'home'); };
  const goal = (e) => h('button', { class: `aim num ${r.goals?.[e.id] ? 'on' : ''}`, 'aria-label': `${e.name} ${e.type === 'cardio' ? '시간' : '세트와 횟수'} 정하기`, onclick: () => aimSheet(r, e, draw) }, aimText(e, r.goals?.[e.id]) || (e.type === 'cardio' ? '시간 정하기' : e.type === 'sec' ? '세트·시간 정하기' : '세트·횟수 정하기'));
  const guide = () => h('li', { class: 'dim' }, st ? '할 동작을 순서대로 넣어 주세요.' : '할 운동을 순서대로 넣고, 운동마다 세트와 횟수를 정하세요. 만든 루틴은 홈에서 바로 시작하고, 내 계획에서 요일마다 넣을 수 있습니다.');
  const draw = () => box.replaceChildren(...(r.items.length ? r.items.map((i, n) => h('li', { class: 'xrow' }, pic(getEx(i), 's'), h('div', { class: 'grow' }, h('b', {}, getEx(i).name), h('div', { class: 'aims' }, !st && goal(getEx(i)), h('button', { class: 'aim swap', 'aria-label': `${getEx(i).name} 바꾸기`, onclick: () => swapSheet(getEx(i), { not: r.items, onpick: (e) => { swapIn(r, i, e.id); draw(); } }) }, icon('swap', 16), '바꾸기'))), iconBtn('up', '위로', () => { if (n) { r.items.splice(n - 1, 0, r.items.splice(n, 1)[0]); draw(); } }, n ? '' : 'off'), iconBtn('x', `${getEx(i).name} 빼기`, () => { r.items.splice(n, 1); draw(); }))) : [guide()]));
  draw();
  return { full: true, el: h('main', { class: 'screen has-foot' }, h('header', { class: 'top' }, iconBtn('left', '뒤로', done), h('div', { class: 'top-t' }, h('h1', {}, isNew ? '루틴 만들기' : '루틴 수정')), !isNew ? iconBtn('trash', '루틴 삭제', () => confirmSheet('이 루틴을 지울까요?', '지난 운동 기록은 그대로 남습니다.', '지우기', () => { S[pool] = S[pool].filter((x) => x.id !== id); flush(); done(); }, { danger: true })) : h('span', { class: 'icon-btn' })),
    h('label', { class: 'field' }, '루틴 이름', h('input', { type: 'text', value: r.name, placeholder: st ? '예: 아침 스트레칭' : '예: 가슴 · 삼두', oninput: (e) => { r.name = e.target.value; } })), box, h('button', { class: 'btn', onclick: () => go(st ? 'pick/stretch' : 'pick/routine') }, icon('plus', 20), st ? '동작 추가' : '운동 추가'),
    h('footer', { class: 'foot' }, h('button', { class: 'btn primary big', onclick: () => { r.name = r.name.trim(); if (!r.name) return toast('루틴 이름을 적어 주세요.'); if (!r.items.length) return toast('운동을 하나 이상 넣어 주세요.'); const at = S[pool].findIndex((x) => x.id === r.id); if (r.goals) r.goals = Object.fromEntries(Object.entries(r.goals).filter(([i]) => r.items.includes(i))); if (at >= 0) S[pool][at] = r; else S[pool].unshift(r); flush(); done(); if (isNew) toast('루틴을 만들었습니다.'); } }, '저장'))) };
}
