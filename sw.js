/* 휴대폰에 앱으로 설치할 때 필요한 파일. 화면(html)과 자료는 저장해 두지 않고 늘 새로 받는다. 인터넷이 끊겼을 때 안내 화면만 보여 준다 */
const BOX = 'maeumieum-app-1', OFF = 'offline.html';
self.addEventListener('install', (e) => { e.waitUntil(caches.open(BOX).then((c) => c.add(new Request(OFF, { cache: 'reload' }))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((l) => Promise.all(l.filter((k) => k.startsWith('maeumieum-app-') && k !== BOX).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
/* 화면 파일(주소 끝에 배포 번호 ?v=가 붙은 js·css·글꼴)은 번호가 같으면 내용도 같으므로 한 번만 받아 이 브라우저에 두고 쓴다. 메뉴를 옮길 때마다 서버에 다시 묻지 않는다.
   배포하는 순간에 옛 파일이 새 번호로 담겼을 수 있어, 담은 지 15분이 지난 뒤 한 번만 뒤에서 다시 받아 확인한다(x-ok). 수급자·직원 자료는 여기에 담지 않는다 */
const FILES = `maeumieum-files-${new URL(self.registration.scope).pathname}-`, late = 15 * 60000, sure = new Set();
const verOf = (u) => (u.origin === self.location.origin && /\/assets\/(js|css)\/[^?]+\.(js|css)$/.test(u.pathname) && (/^\?v=(\d{5,})$/.exec(u.search) || [])[1]) || '';
const keep = async (c, req, r, ok) => { const h = new Headers(r.headers); h.set('x-at', String(Date.now())); if (ok) h.set('x-ok', '1'); await c.put(req, new Response(await r.blob(), { status: 200, headers: h })); };
async function trim(v) { const l = (await caches.keys()).filter((k) => k.startsWith(FILES)).sort((a, b) => Number(a.slice(FILES.length)) - Number(b.slice(FILES.length))); await Promise.all(l.slice(0, -2).filter((k) => k !== FILES + v).map((k) => caches.delete(k))); }   // 지난 번호는 하나만 남긴다
async function file(e, v) {
  let c, hit; try { c = await caches.open(FILES + v); hit = await c.match(e.request); } catch (x) { return fetch(e.request); }
  if (hit) { if (!hit.headers.get('x-ok') && !sure.has(e.request.url) && Date.now() - Number(hit.headers.get('x-at')) > late) { sure.add(e.request.url); e.waitUntil(fetch(e.request.url, { cache: 'no-cache' }).then((r) => (r.ok ? keep(c, e.request.url, r, true) : 0)).catch(() => sure.delete(e.request.url))); } return hit; }
  const r = await fetch(e.request); if (r.status === 200 && r.type === 'basic') { const copy = r.clone(); e.waitUntil(keep(c, e.request.url, copy).then(() => trim(v)).catch(() => 0)); } return r;
}
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  if (e.request.mode === 'navigate') { e.respondWith(fetch(e.request).catch(() => caches.match(OFF).then((r) => r || Response.error()))); return; }
  const v = verOf(new URL(e.request.url)); if (v) e.respondWith(file(e, v));
});
