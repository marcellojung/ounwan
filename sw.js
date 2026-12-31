// tools/build-sw.mjs가 만든 파일입니다. 직접 고치지 마세요.
const CACHE = 'ounwan-1a1fa0f27750';
const FILES = ["./","./css/app.css","./icons/icon-180.png","./icons/icon-192.png","./icons/icon-512.png","./index.html","./js/app.js","./js/body/body.bin","./js/body/bodymeta.js","./js/body/fit.js","./js/body/gl.js","./js/body/marks.js","./js/body/math.js","./js/body/motions.js","./js/body/motions2.js","./js/body/motions3.js","./js/body/props.js","./js/body/rig.js","./js/body/skel.js","./js/body/stage.js","./js/calc.js","./js/call.js","./js/coach.js","./js/data/basics.js","./js/data/exercises.js","./js/data/liftscript.js","./js/data/music.js","./js/data/script.js","./js/data/stretches.js","./js/data/videos.js","./js/data/voices.js","./js/dom.js","./js/health.js","./js/liftcoach.js","./js/lockart.js","./js/music.js","./js/native.js","./js/nowplaying.js","./js/quiet.js","./js/screens/basics.js","./js/screens/common.js","./js/screens/exercise.js","./js/screens/history.js","./js/screens/home.js","./js/screens/library.js","./js/screens/musicpick.js","./js/screens/plan.js","./js/screens/plot.js","./js/screens/settings.js","./js/screens/stats.js","./js/screens/stretch.js","./js/screens/swap.js","./js/screens/today.js","./js/screens/unit.js","./js/screens/voicepick.js","./js/screens/workout.js","./js/sound.js","./js/speed.js","./js/store.js","./js/update.js","./js/voice.js","./manifest.webmanifest"];
self.addEventListener('install', (e) => e.waitUntil(
  caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('ounwan-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // 음성 안내와 배경 음악 파일: 이름에 내용 해시가 들어 있어, 한 번 받으면 앱이 새 버전이 되어도 그대로 쓴다.
  if (/\/js\/(voice|music)\//.test(u.pathname)) { e.respondWith(caches.open('voice').then((c) => c.match(e.request).then((r) => r || fetch(e.request).then((n) => { if (n.ok) e.waitUntil(c.put(e.request, n.clone())); return n; })))); return; }
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request)));
});
// "다시 부르기" 알림을 누르면 앱을 연다.
self.addEventListener('notificationclick', (e) => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((l) => (l[0] ? l[0].focus() : self.clients.openWindow('./')))); });
