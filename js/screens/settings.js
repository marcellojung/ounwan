import { h, icon, iconBtn, toast, confirmSheet } from '../dom.js';
import { S, save, flush, getEx, uid, backupText, parseBackup, restore, wipe } from '../store.js';
import { go, back, refresh } from '../app.js';
import { fmtFull, num } from '../calc.js';
import { head, pic, seg } from './common.js';
import { isNative, native, syncWorkout } from '../native.js';
import { canShowOnLock } from '../nowplaying.js';
import { version, checkNow } from '../update.js';
import { canNotify } from '../call.js';

const row = (label, desc, ctl) => h('div', { class: 'set' }, h('div', { class: 'grow' }, h('b', {}, label), desc && h('p', { class: 'dim small' }, desc)), ctl);
const toggle = (k, label, after) => h('button', { class: `switch ${S.settings[k] ? 'on' : ''}`, role: 'switch', 'aria-checked': String(S.settings[k]), 'aria-label': label, onclick: (e) => { S.settings[k] = !S.settings[k]; e.currentTarget.classList.toggle('on', S.settings[k]); e.currentTarget.setAttribute('aria-checked', String(S.settings[k])); save(); after?.(); } }, h('i', {}));
const number = (k, unit, lo, hi) => h('label', { class: 'unit' }, h('input', { class: 'num', inputmode: 'decimal', value: S.settings[k], 'aria-label': unit, onchange: (e) => { const v = Math.min(hi, Math.max(lo, num(e.target.value) || S.settings[k])); S.settings[k] = v; e.target.value = v; save(); } }), unit);

export async function exportBackup() {
  const name = `오운완-백업-${fmtFull(Date.now()).replace(/\./g, '')}.json`, file = new File([backupText()], name, { type: 'application/json' }), ok = () => { S.settings.lastBackup = Date.now(); save(); refresh(); };
  if (isNative) { if (await native('share', { name, text: backupText() })) { ok(); toast('백업 파일을 내보냈습니다.'); } return; }
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); ok(); toast('백업 파일을 내보냈습니다.'); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = h('a', { href: URL.createObjectURL(file), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); ok(); toast('백업 파일을 저장했습니다.');
}
export function settings() {
  const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const d = parseBackup(await f.text()); confirmSheet('백업을 불러올까요?', `백업에는 운동 기록 ${d.workouts.length}개가 있습니다. 지금 폰에 있는 기록 ${S.workouts.length}개를 대신합니다.`, '불러오기', async () => { await restore(d); toast(`기록 ${d.workouts.length}개를 불러왔습니다.`); refresh(); }, { danger: S.workouts.length > 0 }); } catch (err) { toast(err instanceof SyntaxError ? '백업 파일을 읽을 수 없습니다.' : err.message); } } });
  const installed = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  const ver = h('span', { class: 'num' }, '확인 중'); version().then((v) => { ver.textContent = v || '개발용'; });
  const wait = h('div', {}), drawWait = () => wait.replaceChildren(seg([[0, '끄기'], ...[1, 2, 3, 5].map((v) => [v, `${v}분`])], S.settings.call, (v) => { S.settings.call = v; save(); drawWait(); })); drawWait();
  const allow = canNotify && Notification.permission, notify = allow && row('알림으로도 부르기', { granted: '화면이 꺼져 있을 때 폰 알림도 함께 보냅니다. 끄려면 폰 설정의 알림에서 오운완을 끄세요.', denied: '알림이 막혀 있습니다. 폰 설정의 알림에서 오운완을 켜 주세요.' }[allow] || '화면이 꺼져 있을 때 폰 알림도 함께 보냅니다.', allow === 'default' ? h('button', { class: 'btn', onclick: () => Notification.requestPermission().then(refresh) }, '알림 켜기') : h('span', { class: 'dim' }, allow === 'granted' ? '켜짐' : '꺼짐'));
  const lock = h('section', { class: 'note', hidden: true });
  if (isNative) native('status').then((s) => { if (!s || (s.live && s.alerts)) return; lock.hidden = false; lock.append(h('b', {}, s.live ? '휴식 종료 알림이 꺼져 있습니다' : '잠금화면 표시가 꺼져 있습니다'), h('p', { class: 'dim' }, s.live ? '화면이 잠긴 동안 휴식이 끝나도 알려 줄 수 없습니다. 아이폰 설정에서 알림을 켜 주세요.' : '아이폰 설정에서 실시간 현황을 켜면 운동 중인 세트와 휴식 시간이 잠금화면에 보입니다.'), h('button', { class: 'text-btn hot', onclick: () => native('settings') }, '아이폰 설정 열기')); });
  return { full: true, el: h('main', { class: 'screen settings' }, head('설정'),
    lock, !installed && !isNative && h('section', { class: 'note' }, h('b', {}, '홈 화면에 추가하기'), h('p', { class: 'dim' }, '사파리 아래쪽 공유 버튼 → "홈 화면에 추가"를 누르면 앱처럼 쓸 수 있습니다. 홈 화면 앱과 사파리는 기록을 따로 저장하니, 추가한 뒤에는 홈 화면 앱에서만 기록하세요.')),
    h('section', {}, h('h2', {}, '운동'), row('몸무게', '칼로리와 물 목표를 어림할 때 씁니다.', number('bodyKg', 'kg', 30, 250)), row('기본 휴식 시간', '세트를 완료하면 자동으로 시작됩니다.', number('rest', '초', 10, 600)), row('소리', '휴식이 끝나거나 동작이 바뀔 때 울립니다.', toggle('sound', '소리')), !isNative && canShowOnLock && row('잠금화면에 표시', '운동 중인 세트와 남은 휴식 시간을 잠금화면에 띄우고, 잠겨 있어도 종료음을 울립니다. 켜 두면 운동하는 동안 다른 음악 앱의 소리가 멈춥니다.', toggle('lock', '잠금화면에 표시', () => syncWorkout(S, getEx))), row('운동 중 화면 켜 두기', isNative ? '꺼도 휴식 시간은 잠금화면에 계속 보입니다.' : '잠금화면 표시를 끈 상태로 화면이 잠기면 종료음이 울리지 않습니다.', toggle('awake', '운동 중 화면 켜 두기'))),
    !isNative && h('section', {}, h('h2', {}, '다시 부르기'), h('p', { class: 'dim' }, `세트를 하나 이상 끝낸 뒤 휴식이 끝나고 이 시간 동안 아무 조작이 없으면 소리와 안내로 부릅니다. 세 번까지 부릅니다.${canShowOnLock ? ' 화면이 잠긴 동안에는 "잠금화면에 표시"가 켜져 있어야 부를 수 있습니다.' : ''}`), wait, notify),
    h('section', {}, h('h2', {}, '백업'), h('p', { class: 'dim' }, `기록은 이 폰에만 있습니다. 폰을 바꾸거나 앱을 지우기 전에 꼭 내보내세요. ${S.settings.lastBackup ? `마지막 백업: ${fmtFull(S.settings.lastBackup)}` : '아직 백업한 적이 없습니다.'}`), h('div', { class: 'row2' }, h('button', { class: 'btn', onclick: () => file.click() }, '불러오기'), h('button', { class: 'btn primary', onclick: exportBackup }, '내보내기')), file),
    h('section', {}, h('h2', {}, '계산 방법'), h('p', { class: 'dim' }, '볼륨은 무게 × 횟수의 합입니다. 덤벨은 한 개 무게를 적으면 두 개로 계산합니다. 1RM은 Epley 공식, 칼로리는 몸무게와 시간으로 어림한 값입니다. 하루 칼로리 목표는 Mifflin-St Jeor 식에 활동량을 곱해 구합니다.')),
    h('section', {}, h('h2', {}, '3D 몸 모형'), h('p', { class: 'dim small' }, 'Z-Anatomy – The libre 3D atlas of anatomy (CC BY-SA 4.0)와 그 바탕인 BodyParts3D, © The Database Center for Life Science (CC Attribution 4.0 International)의 근육과 뼈를 다듬고 줄여 만들었습니다. 이 앱의 몸 모형 파일(body.bin)도 CC BY-SA 4.0으로 나눕니다.'), h('a', { class: 'text-btn', href: 'https://www.z-anatomy.com', target: '_blank', rel: 'noopener' }, 'Z-Anatomy 보기')),
    !isNative && h('section', {}, h('h2', {}, '앱 버전'), row(ver, '앱을 열 때마다 새 버전을 확인하고 저절로 바뀝니다.', h('button', { class: 'btn', onclick: checkNow }, '새 버전 확인'))),
    h('section', {}, h('button', { class: 'text-btn danger', onclick: () => confirmSheet('모든 기록을 지울까요?', `운동 기록 ${S.workouts.length}개, 루틴, 계획, 매일 체크, 메모, 저장한 영상이 모두 사라집니다. 되돌릴 수 없습니다.`, '모두 지우기', async () => { await wipe(); toast('모두 지웠습니다.'); back(); }, { danger: true }) }, '모든 기록 지우기'))) };
}

// 루틴 만들기·수정. 운동을 고르러 다녀와도 내용이 남도록 draft에 둔다.
export const draft = { key: null, r: null };
export function routineEdit(id) {
  const isNew = id.startsWith('new'), st = id === 'new-stretch' || S.stretches.some((r) => r.id === id), pool = st ? 'stretches' : 'routines';
  if (draft.key !== id) { const src = S[pool].find((r) => r.id === id); if (!isNew && !src) { back(); return null; } draft.key = id; draft.r = isNew ? { id: uid(), name: '', items: [], ...(st ? { sec: 30 } : {}) } : structuredClone(src); }
  const r = draft.r, box = h('ul', { class: 'plain' }), done = () => { draft.key = null; back(st ? 'stretch' : 'home'); };
  const draw = () => box.replaceChildren(...r.items.map((i, n) => h('li', { class: 'xrow' }, pic(getEx(i), 's'), h('b', { class: 'grow' }, getEx(i).name), iconBtn('up', '위로', () => { if (n) { r.items.splice(n - 1, 0, r.items.splice(n, 1)[0]); draw(); } }, n ? '' : 'off'), iconBtn('x', `${getEx(i).name} 빼기`, () => { r.items.splice(n, 1); draw(); }))));
  draw();
  return { full: true, el: h('main', { class: 'screen has-foot' }, h('header', { class: 'top' }, iconBtn('left', '뒤로', done), h('div', { class: 'top-t' }, h('h1', {}, isNew ? '루틴 만들기' : '루틴 수정')), !isNew ? iconBtn('trash', '루틴 삭제', () => confirmSheet('이 루틴을 지울까요?', '지난 운동 기록은 그대로 남습니다.', '지우기', () => { S[pool] = S[pool].filter((x) => x.id !== id); flush(); done(); }, { danger: true })) : h('span', { class: 'icon-btn' })),
    h('label', { class: 'field' }, '루틴 이름', h('input', { type: 'text', value: r.name, placeholder: st ? '예: 아침 스트레칭' : '예: 가슴 · 삼두', oninput: (e) => { r.name = e.target.value; } })), box, h('button', { class: 'btn', onclick: () => go(st ? 'pick/stretch' : 'pick/routine') }, icon('plus', 20), st ? '동작 추가' : '운동 추가'),
    h('footer', { class: 'foot' }, h('button', { class: 'btn primary big', onclick: () => { r.name = r.name.trim(); if (!r.name) return toast('루틴 이름을 적어 주세요.'); if (!r.items.length) return toast('운동을 하나 이상 넣어 주세요.'); const at = S[pool].findIndex((x) => x.id === r.id); if (at >= 0) S[pool][at] = r; else S[pool].push(r); flush(); done(); } }, '저장'))) };
}
