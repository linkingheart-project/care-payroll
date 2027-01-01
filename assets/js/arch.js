/* 달마다 따로 두는 큰 자료(지난 달 방문 일정·기록, 옮겨 온 급여대장). 매번 읽지 않고 그달을 열 때만 불러온다.
   - store.data.arch[종류][연월] = { n: 건수, h: 지문, at, up: 서버에 올림, sum: 표에 바로 보일 요약, add: 불러오지 못한 동안 새로 넣은 것 } 만 저장 자료에 두고,
     내용은 줄여서 서버 보관함(arch/종류/연월.지문)과 이 브라우저의 저장소에 둔다.
   - 방문(visits)은 months[연월].plans 자리에 '저장할 때 빠지는 칸'으로 붙인다. 그래서 다른 화면은 지난 달도 이번 달과 똑같이 읽고 고친다. 고치면 다음 저장 때 다시 보관한다 */
(function (root) {
  const LTC = (root.LTC = root.LTC || {});
  const mem = new Map(), busy = new Map(), bad = new Set();   // mem: '종류/연월' → { v, h, wait(아직 불러오지 않은 빈자리) }
  const key = (k, ym) => `${k}/${ym}`, V = 'visits';
  /* 글의 지문 */
  function print(s) { let a = 0x811c9dc5, b = 0x01000193; for (let i = 0; i < s.length; i += 1) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193) >>> 0; b = Math.imul(b + c, 0x85ebca6b) >>> 0; b = ((b << 13) | (b >>> 19)) >>> 0; } return a.toString(36) + b.toString(36) + s.length.toString(36); }
  let cur = null; const store = () => LTC.store, data = () => cur || store().data;
  const box = (k) => { const d = data(); if (!d.arch || typeof d.arch !== 'object') d.arch = {}; if (!d.arch[k]) d.arch[k] = {}; return d.arch[k]; }, at = (k, ym) => (((data().arch || {})[k] || {})[ym]) || null;

  /* ---------- 이 브라우저의 저장소 ---------- */
  let db = null; const open = () => (db = db || new Promise((ok, no) => { const q = root.indexedDB.open('ltc-pay-arch', 1); q.onupgradeneeded = () => q.result.createObjectStore('kv'); q.onsuccess = () => { q.result.onversionchange = () => { q.result.close(); db = null; }; ok(q.result); }; q.onerror = () => { db = null; no(q.error); }; }));
  const tx = async (mode, fn) => { const d = await open(); return new Promise((ok, no) => { const t = d.transaction('kv', mode), r = fn(t.objectStore('kv')); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => no(t.error); }); };
  const here = { get: (p) => tx('readonly', (o) => o.get(p)).catch(() => undefined), set: (p, v) => tx('readwrite', (o) => o.put(v, p)).then(() => true).catch(() => false),
    // 같은 달의 옛것을 지운다(새것이 서버에 올라간 뒤에만 부른다)
    trim: (k, ym, h) => tx('readwrite', (o) => { const q = o.getAllKeys(root.IDBKeyRange.bound(`${key(k, ym)}.`, `${key(k, ym)}.\uffff`)); q.onsuccess = () => q.result.forEach((x) => { if (x !== `${key(k, ym)}.${h}`) o.delete(x); }); }).catch(() => 0),
    clear: () => tx('readwrite', (o) => o.clear()).catch(() => 0) };

  const squeeze = async (s) => (root.CompressionStream ? new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer()) : new TextEncoder().encode(s));
  const loosen = async (u) => (u[0] === 31 && u[1] === 139 ? new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).text() : new TextDecoder().decode(u));
  const FS = () => (LTC.cloud && LTC.cloud.files) || { on: false };

  /* 방문은 저장할 때 빠지는 칸에 붙인다 */
  function hang(ym, rows) { const m = data().months[ym] = data().months[ym] || LTC.emptyMonth(); delete m.plans; Object.defineProperty(m, 'plans', { value: rows, enumerable: false, configurable: true, writable: true }); }
  const own = (ym) => { const m = (data().months || {})[ym], p = m && Object.getOwnPropertyDescriptor(m, 'plans'); return p && p.enumerable && Array.isArray(p.value) && p.value.length ? p.value : null; };   // 저장 자료에 그대로 든 일정
  const stub = (ym) => { const now = { v: ((at(V, ym) || {}).add || []).slice(), h: '', wait: true }; mem.set(key(V, ym), now); hang(ym, now.v); };
  /* 저장 자료를 새로 읽은 뒤마다: 보관한 달의 자리를 다시 잡는다 */
  function attach(d) {
    cur = d; const v = (d.arch || {})[V] || {};
    Object.keys(v).forEach((ym) => { if (own(ym)) return; const m = mem.get(key(V, ym)); if (!m || (!m.wait && m.h !== v[ym].h)) { stub(ym); return; }   // 다른 컴퓨터에서 고친 달은 다시 불러온다
      const now = (d.months[ym] || {}).plans; if (!Array.isArray(now) || (!now.length && now !== m.v)) hang(ym, m.v); });
  }

  /* 넣기: 바로 쓸 수 있게 기억하고, 브라우저와 서버에 적는다 → 서버까지 적으면 true인 약속. sum: 표에 바로 보일 요약 */
  function put(k, ym, v, sum) {
    const s = JSON.stringify(v), h = print(s), was = at(k, ym); mem.set(key(k, ym), { v, h }); bad.delete(key(k, ym));
    if (!was || was.h !== h || was.add) box(k)[ym] = Object.assign({ n: Array.isArray(v) ? v.length : Object.keys(v).length, h, at: new Date().toISOString().slice(0, 19) }, was && was.h === h && was.up ? { up: 1 } : {}, sum ? { sum } : {});
    if (k === V) hang(ym, v);
    return (async () => { const z = await squeeze(s); await here.set(`${key(k, ym)}.${h}`, z); return send(k, ym, h, z); })();
  }
  async function send(k, ym, h, z) { const r = at(k, ym); if (!r || r.h !== h) return false; if (r.up) return true; if (!FS().on) return false; const got = await FS().put(`arch/${key(k, ym)}.${h}`, new Blob([z]), 'application/octet-stream'); if (!got.ok) return false; const now = at(k, ym); if (now && now.h === h) { now.up = 1; here.trim(k, ym, h); } return true; }
  /* 불러오기 → 값, 없으면 null. 이 브라우저에 있으면 그것을, 없으면 서버에서 받는다 */
  function get(k, ym) {
    const r = at(k, ym), K = key(k, ym), m = mem.get(K); if (!r) return Promise.resolve(null); if (m && !m.wait && m.h === r.h) return Promise.resolve(m.v);
    if (busy.has(K)) return busy.get(K);
    const read = async (z) => { try { const s = await loosen(z); return print(s) === r.h ? JSON.parse(s) : null; } catch (e) { return null; } };
    const job = (async () => { try {
      let z = await here.get(`${K}.${r.h}`), v = z ? await read(z) : null;
      if (!v && FS().on) { const b = await FS().get(`arch/${K}.${r.h}`); if (b) { z = new Uint8Array(await b.arrayBuffer()); v = await read(z); if (v) here.set(`${K}.${r.h}`, z); } }
      if (!v) { bad.add(K); return null; } bad.delete(K);
      const at0 = mem.get(K), added = k === V && at0 && at0.wait ? (data().months[ym] || {}).plans || [] : []; mem.set(K, { v, h: r.h });
      if (k === V && !own(ym)) { added.forEach((p) => { if (!v.some((x) => x.id === p.id)) v.push(p); }); hang(ym, v); if (added.length) later(); } return v;
    } finally { busy.delete(K); } })(); busy.set(K, job); return job;
  }
  const waiting = (k, ym) => { const r = at(k, ym), m = mem.get(key(k, ym)); return !!r && (!m || !!m.wait) && !own(ym); };
  /* 이미 불러온 내용만(없으면 null)과, 불러오지 못했는지 */
  const peek = (k, ym) => { const r = at(k, ym), m = mem.get(key(k, ym)); return r && m && !m.wait && m.h === r.h ? m.v : null; }, lost = (k, ym) => bad.has(key(k, ym));
  const failed = (k, ym) => waiting(k, ym) && bad.has(key(k, ym));
  /* 그달 방문을 화면에 쓸 때 부른다. 아직이면 불러온 뒤 화면을 다시 그린다 → '' 준비됨 · 'wait' 불러오는 중 · 'bad' 불러오지 못함 */
  function need(ym) { if (!waiting(V, ym)) return ''; if (bad.has(key(V, ym))) return 'bad'; get(V, ym).then(() => { if (LTC.ui) LTC.ui.render(); }); return 'wait'; }
  const again = () => { bad.clear(); };

  /* 표에 바로 보일 방문 요약: 수급자마다 [일정, 기록함] */
  const sumOf = (rows) => { const s = {}; rows.forEach((p) => { const x = s[p.clientId] = s[p.clientId] || [0, 0]; x[0] += 1; if (p.done) x[1] += 1; }); return s; };
  const keepVisits = (ym, rows) => put(V, ym, rows, sumOf(rows));
  /* 저장하기 직전: 불러와 둔 지난 달 방문을 고쳤으면 다시 보관한다. 아직 불러오지 못한 달에 새로 넣은 것은 저장 자료에 적어 두었다가 합친다 */
  function check() { Object.keys((data().arch || {})[V] || {}).forEach((ym) => { const m = mem.get(key(V, ym)); if (!m || own(ym)) return; const now = (data().months[ym] || {}).plans; if (!Array.isArray(now)) return;
    if (m.wait) { const r = at(V, ym); if (now.length) r.add = now.slice(); else delete r.add; return; }
    if (print(JSON.stringify(now)) !== m.h) keepVisits(ym, now).then((ok) => { if (ok) later(); }); }); }
  let t = 0; const later = () => { clearTimeout(t); t = setTimeout(() => store().save(), 1500); };   // '서버에 올림' 표시를 저장한다

  const left = () => Object.entries(data().arch || {}).flatMap(([k, m]) => Object.entries(m).filter(([, r]) => !r.up).map(([ym]) => [k, ym]));
  /* 아직 서버에 올리지 못한 것을 올린다. 오래된 달의 일정이 저장 자료에 그대로 있으면(석 달째부터) 서버에 올린 뒤 보관으로 돌린다 */
  let going = false; const months = (d, n) => { const i = d.getFullYear() * 12 + d.getMonth() + n; return `${Math.floor(i / 12)}-${String(i % 12 + 1).padStart(2, '0')}`; }, edge = () => months(new Date(), -1);   // 이 달보다 앞선 달을 보관한다
  async function flush() {
    if (going || !FS().on || !root.indexedDB) return 0; going = true; let n = 0;
    try {
      for (const [k, ym] of left()) { const r = at(k, ym), z = r && await here.get(`${key(k, ym)}.${r.h}`); if (z && await send(k, ym, r.h, z)) n += 1; }
      if (!(LTC.cloud.state || {}).member) for (const ym of Object.keys(data().months || {}).filter((x) => x < edge())) { const rows = own(ym); if (!rows || rows.length < 50 || at(V, ym)) continue; const s = JSON.stringify(rows), h = print(s), z = await squeeze(s), got = await FS().put(`arch/${key(V, ym)}.${h}`, new Blob([z]), 'application/octet-stream'); if (!got.ok) break; const now = own(ym); if (!now || print(JSON.stringify(now)) !== h) continue; await here.set(`${key(V, ym)}.${h}`, z); if (own(ym) !== now) continue; box(V)[ym] = { n: now.length, h, at: new Date().toISOString().slice(0, 19), up: 1, sum: sumOf(now) }; mem.set(key(V, ym), { v: now, h }); hang(ym, now); n += 1; }
    } finally { going = false; } if (n) later(); return n;
  }
  /* 많이 불러온 뒤 기억을 덜어 낸다: 서버나 브라우저에 적어 둔 달만 */
  function rest(keep) { [...mem.keys()].forEach((K) => { const [k, ym] = K.split('/'), m = mem.get(K), r = at(k, ym); if (!m || m.wait || (keep || []).includes(ym) || !r || r.h !== m.h) return; if (k === V) { if (own(ym) || print(JSON.stringify((data().months[ym] || {}).plans || [])) !== m.h) return; stub(ym); } else mem.delete(K); }); }
  /* 백업 파일: 보관한 내용까지 담고, 불러올 때 되돌린다 */
  async function dump() { const out = {}, miss = []; for (const [k, m] of Object.entries(data().arch || {})) for (const ym of Object.keys(m)) { const v = await get(k, ym); if (v) (out[k] = out[k] || {})[ym] = v; else miss.push([k, ym]); } return { out, miss }; }
  async function restore(all, next) { next.arch = next.arch || {}; for (const k of Object.keys(all || {})) for (const ym of Object.keys(all[k])) { const v = all[k][ym], s = JSON.stringify(v), h = print(s), was = (next.arch[k] || {})[ym] || {}; await here.set(`${key(k, ym)}.${h}`, await squeeze(s)); next.arch[k] = next.arch[k] || {}; next.arch[k][ym] = Object.assign({ n: Array.isArray(v) ? v.length : Object.keys(v).length, h, at: was.at || '' }, k === V ? { sum: sumOf(v) } : was.sum ? { sum: was.sum } : {}); } }
  LTC.arch = { print, at, put, get, need, waiting, failed, peek, lost, again, attach, check, flush, keepVisits, sumOf, own, left, edge, rest, dump, restore, clear: () => { clearTimeout(t); mem.clear(); return here.clear(); } };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
