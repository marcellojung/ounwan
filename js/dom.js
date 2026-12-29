// 작은 화면 도구: 요소 만들기, 아이콘, 아래에서 올라오는 창, 알림 띠
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = v; else if (k === 'style') Object.assign(el.style, v);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el && !['list', 'form', 'type', 'role'].includes(k)) el[k] = v; else el.setAttribute(k, v === true ? '' : v);
  }
  add(el, kids); return el;
}
function add(el, kids) { for (const c of kids) { if (Array.isArray(c)) add(el, c); else if (c !== null && c !== undefined && c !== false) el.append(c); } }
// 안을 새로 채운다. h처럼 배열을 펴고 빈 값은 건너뛴다.
export const fill = (el, ...kids) => { el.replaceChildren(...h('div', {}, kids).childNodes); return el; };
export const css = (el, vars) => { for (const k in vars) el.style.setProperty(k, vars[k]); return el; };

const P = {
  bone: '<path d="M8.500 10.500 13.500 15.500M8.200 10.800a2.300 2.300 0 1 1-2.900-2.900 2.300 2.300 0 1 1 3.700-2.300c.4 1-.1 2-.5 2.700l5.200 5.200c.7-.4 1.700-.9 2.700-.5a2.300 2.300 0 1 1-2.300 3.700 2.300 2.300 0 1 1-2.900-2.900z" transform="translate(1.500 1.200)"/>',
  scale: '<rect x="4" y="5" width="16" height="14.500" rx="3"/><path d="M8.500 10a5 5 0 0 1 7 0L12 13z"/>', chart: '<path d="M4.500 19.500h15M7.500 16v-4.500M12 16V6.500M16.500 16V9.500"/>',
  home: '<path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>',
  body: '<circle cx="12" cy="5" r="2.4"/><path d="M5 9.5c4.5 1.4 9.500 1.400 14 0M12 10.500v4.500M12 15l-3.500 6M12 15l3.500 6"/>',
  stretch: '<circle cx="6.500" cy="7" r="2.200"/><path d="M4 19h16M6 19c0-5 2-7 5.500-7.500L20 9M11.500 11.500 15 19"/>',
  cal: '<rect x="4" y="5.500" width="16" height="14.500" rx="2.500"/><path d="M4 10h16M8.500 3.500v4M15.500 3.500v4"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M18.400 5.600l-2.100 2.100M7.700 16.300l-2.100 2.100"/>',
  left: '<path d="m14.500 5-7 7 7 7"/>', right: '<path d="m9.500 5 7 7-7 7"/>', down: '<path d="m5 9 7 7 7-7"/>', up: '<path d="m5 15 7-7 7 7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>', checks: '<path d="m2.500 13 4 4L15 8M11 16l1.200 1L21.500 8"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>', flag: '<path d="M6 21V4M6 5h11l-2.500 4L17 13H6"/>', list: '<path d="M9 6h11M9 12h11M9 18h11M4.500 6h.01M4.500 12h.01M4.500 18h.01"/>',
  play: '<path d="M8 5.500v13l10.500-6.500z" fill="currentColor"/>', pause: '<path d="M8.500 5.500v13M15.500 5.500v13" stroke-width="3"/>', skip: '<path d="M6 5.500v13l9-6.500zM18 5.500v13"/>',
  trash: '<path d="M5 7h14M10 7V4.500h4V7M7 7l.8 12.500h8.400L17 7"/>', edit: '<path d="M5 19h3.500L19 8.500 15.500 5 5 15.500z"/>', search: '<circle cx="11" cy="11" r="6"/><path d="m15.500 15.500 4.500 4.500"/>',
  yt: '<rect x="3" y="6" width="18" height="12.500" rx="3.500"/><path d="m10.500 9.500 4.500 2.750-4.500 2.750z" fill="currentColor"/>', link: '<path d="M14 5h5v5M19 5l-8 8M11 6H6.500A1.500 1.500 0 0 0 5 7.500v10A1.500 1.500 0 0 0 6.500 19h10a1.500 1.500 0 0 0 1.500-1.500V13"/>',
  mute: '<path d="M4 9.500v5h3.500l4.500 4v-13l-4.500 4z"/><path d="m15.500 9.500 5 5M20.500 9.500l-5 5"/>', swap: '<path d="M5 8.500h13M14.500 5 18 8.500 14.500 12M19 15.500H6M9.500 12 6 15.500 9.500 19"/>',
  music: '<path d="M9 17.500V6l10-2v11.500"/><circle cx="6.500" cy="17.500" r="2.500"/><circle cx="16.500" cy="15.500" r="2.500"/>',
  info: '<circle cx="12" cy="12" r="8.500"/><path d="M12 11v5M12 8h.01"/>', redo: '<path d="M5 12a7 7 0 1 0 2.200-5.100M5 4.500v3.500h3.500"/>', more: '<path d="M6 12h.01M12 12h.01M18 12h.01" stroke-width="3"/>',
};
export const icon = (n, size = 24) => { const s = document.createElement('span'); s.className = 'ic'; s.innerHTML = `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]}</svg>`; return s; };
export const iconBtn = (n, label, onclick, cls = '') => h('button', { class: `icon-btn ${cls}`, 'aria-label': label, disabled: cls === 'off', onclick }, icon(n));
// 안을 다시 그려도 키보드 초점은 누르던 버튼 자리에 남긴다. 적던 칸은 되돌리지 않는다. (폰에서 키보드가 다시 올라온다)
export function keepFocus(box, draw) {
  const all = () => [...box.querySelectorAll('button')], name = (b) => b.getAttribute('aria-label') || b.textContent, from = document.activeElement, at = all().indexOf(from), was = at >= 0 && name(from);
  draw(); if (at < 0) return; const l = all(), on = (b) => b && !b.disabled, as = (b) => on(b) && name(b) === was;
  ([l[at]].find(as) || l.find(as) || l.slice(at).find(on) || l.reverse().find(on))?.focus({ preventScroll: true });
}

// 창이 떠 있는 동안 뒤쪽 화면은 누르거나 초점을 옮길 수 없다. 닫으면 창을 연 버튼으로 돌아간다. (적던 칸이면 키보드가 다시 올라오므로 두지 않는다)
const sheets = () => [...document.querySelectorAll('.sheet-wrap:not(.out)')], cover = () => { for (const id of ['app', 'tabs']) document.getElementById(id).inert = sheets().length > 0; };
export function sheet(title, body, { onclose } = {}) {
  const from = document.activeElement, esc = (e) => { if (e.key === 'Escape' && !e.isComposing && sheets().at(-1) === wrap) close(); };
  const close = () => { if (!wrap.isConnected || wrap.inert) return; wrap.classList.add('out'); wrap.inert = true; setTimeout(() => wrap.remove(), 180); removeEventListener('nav', close); removeEventListener('keydown', esc); cover(); if (from?.isConnected && from.matches('button, a')) from.focus({ preventScroll: true }); onclose?.(); };
  const box = h('div', { class: 'sheet', role: 'dialog', 'aria-label': title, 'aria-modal': 'true', tabIndex: -1 }, h('div', { class: 'sheet-head' }, h('h2', {}, title), iconBtn('x', '닫기', () => close())), h('div', { class: 'sheet-body' })), wrap = h('div', { class: 'sheet-wrap', onclick: (e) => e.target === wrap && close() }, box);
  add(wrap.querySelector('.sheet-body'), [typeof body === 'function' ? body(close) : body]);
  document.body.append(wrap); addEventListener('nav', close); addEventListener('keydown', esc); cover(); box.focus({ preventScroll: true }); return close;
}
export function confirmSheet(title, text, yes, onyes, { danger = false, no = '취소', onno } = {}) {
  sheet(title, (close) => [text && h('p', { class: 'dim' }, text), h('div', { class: 'row2' }, h('button', { class: 'btn', onclick: () => { close(); onno?.(); } }, no), h('button', { class: `btn ${danger ? 'danger' : 'primary'}`, onclick: () => { close(); onyes(); } }, yes))]);
}
let tt;
export function toast(text) { document.querySelector('.toast')?.remove(); const t = h('div', { class: 'toast', role: 'status' }, text); document.body.append(t); clearTimeout(tt); tt = setTimeout(() => t.remove(), 2600); }
