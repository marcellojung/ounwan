// 스트레칭 음성 안내. 폰에 들어 있는 한국어 음성을 쓰므로 인터넷이 필요 없다.
import { S } from './store.js';
const synth = typeof speechSynthesis === 'undefined' ? null : speechSynthesis;
export const hush = () => { try { synth?.cancel(); } catch { /* 지원 안 함 */ } };
export function say(text) {
  if (!S.settings.voice || !synth || !text) return;
  try { synth.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'ko-KR'; u.voice = synth.getVoices().find((v) => v.lang.startsWith('ko')) || null; u.rate = 0.98; synth.speak(u); } catch { /* 지원 안 함 */ }
}
