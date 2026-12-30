/* 휴대폰에 앱으로 설치할 때 필요한 파일. 화면과 자료는 저장해 두지 않고 늘 새로 받는다. 인터넷이 끊겼을 때 안내 화면만 보여 준다 */
const BOX = 'maeumieum-app-1', OFF = 'offline.html';
self.addEventListener('install', (e) => { e.waitUntil(caches.open(BOX).then((c) => c.add(new Request(OFF, { cache: 'reload' }))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((l) => Promise.all(l.filter((k) => k.startsWith('maeumieum-app-') && k !== BOX).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => { if (e.request.mode === 'navigate' && e.request.method === 'GET') e.respondWith(fetch(e.request).catch(() => caches.match(OFF).then((r) => r || Response.error()))); });
