// 재생 카드에 넣을 동작 그림을 한 번씩만 만들어 둔다.
import { motionArt } from './body/stage.js';
import { has3d, heatFor } from './screens/common.js';
import { getEx } from './store.js';
const made = new Map();
export function artFor(id, ready) {
  if (made.has(id)) return made.get(id);
  // 화면이 잠긴 동안에는 3D를 그릴 수 없으니 다음 기회에 만든다.
  setTimeout(() => { if (made.has(id) || document.hidden) return; const ex = getEx(id); made.set(id, has3d(ex) ? motionArt(id, heatFor(ex)) : null); if (made.get(id)) ready?.(); }, 60);
  return null;
}
