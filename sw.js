// sw.js — アプリの画面をiPadに保存して、ネットがなくても開けるようにする
// 版を上げるときは CACHE の名前を変える
const CACHE = 'kikiusa-v0.9.7-2';
const FILES = [
  './', './index.html', './style.css', './app.js', './parse.js', './db.js', './auto.js',
  './manifest.webmanifest', './icon.svg', './icon-180.png', './icon-192.png', './icon-512.png',
];

self.addEventListener('install', (e) => {
  // cache: 'reload' … ブラウザに残った古いファイル（最大10分）ではなく、必ずサーバーから新しいものを取る
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('kikiusa-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).catch(() =>
      req.mode === 'navigate' ? caches.match('./index.html') : Response.error()))
  );
});
