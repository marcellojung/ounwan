// 음성·음악 끄기. 음성, 배경 음악, 잠금화면 카드를 한꺼번에 끈다. 다른 앱의 음악이나 유튜브가 끊기지 않게 할 때 쓴다. 알림음은 따로 켜고 끄며, 다른 앱의 소리와 섞여 나온다.
// 하나씩 정해 둔 설정은 그대로 두므로 다시 켜면 전처럼 나온다.
import { S, save } from './store.js';
import { hush } from './voice.js';
import { still, unlock } from './sound.js';
import { tune } from './music.js';
import { resync } from './native.js';
export function setQuiet(v) {
  S.settings.quiet = v; save(); if (v) hush(); else unlock(); // 음악은 소리 통로가 있어야 크기를 맞춘다
  tune(); resync(S); pipe();
}
// 알림음을 켜거나 끈 뒤 부른다. 낼 소리가 없으면 소리 통로를 닫는다
export const pipe = () => { if (S.settings.quiet && !S.settings.sound) still(); else unlock(); };
