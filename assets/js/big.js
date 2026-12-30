/* 큰 저장 공간: 상담·평가·일지 기록(notes, snotes)은 브라우저의 큰 저장소(IndexedDB)에 두고, 나머지는 작은 칸(localStorage)에 둔다.
   - 고친 기록은 먼저 작은 칸의 '고친 것' 줄에 바로 적고, 이어서 큰 저장소에 옮겨 적는다. 옮겨 적기 전에 창을 닫아도 다음에 열 때 이어서 적는다.
     줄은 창마다 따로 쓴다(LOG.창번호). 한 칸을 여러 창이 같이 쓰면 거의 동시에 저장할 때 한쪽이 사라진다.
   - 한꺼번에 많이 넣은 것(far)은 줄에 담지 못하므로 큰 저장소에 바로 적는다. 끝나기 전에 끊기면 다음에 열 때 알아채고(lost) 서버에서 다시 받는다.
   - 읽지 못한 기록은 '지운 것'으로 보지 않는다.
   화면을 그리기 전에 boot.js가 LTC.big.boot()로 한 번 읽고, 그 뒤로는 store.js가 부른다 */
(function (root) {
  const LTC = (root.LTC = root.LTC || {});
  const OLD = 'ltc-pay.v1', KEY = 'ltc-pay.v2', LOG = 'ltc-pay.v2.log', OLDS = 'ltc-pay.cloud', SKEY = 'ltc-pay.cloud2', GONE = '옮김', BOX = ['notes', 'snotes'], PARTS = 128, SMALL = 200000, KEEP = 400000;
  const ls = { get: (k) => { try { return root.localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { root.localStorage.setItem(k, v); }, del: (k) => { try { root.localStorage.removeItem(k); } catch (e) { /* 무시 */ } } };
  const none = () => { const r = {}; BOX.forEach((b) => { r[b] = { ids: [], map: new Map() }; }); return r; };
  const WIN = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);   // 이 창의 번호
  let db = null, on = false, dead = false, lost = false, behind = false, last = none(), live = {}, chain = Promise.resolve(), pending = 0;
  let own = { n: 0, done: 0, items: [] };   // 이 창의 줄. items: { n, at, p } 또는 { n, at, far: 1, wait: 1(적는 중) }. 큰 것의 내용(p)은 기억에만 두고 작은 칸에는 적지 않는다
  let pos = {};                             // 다른 창의 줄을 어디까지 보았는지
  const part = (id) => { let h = 7; for (let i = 0; i < id.length; i += 1) h = (Math.imul(h, 31) + id.charCodeAt(i)) >>> 0; return h % PARTS; };
  const fits = (v) => { if (v === undefined) return true; if (!Array.isArray(v)) return false; const s = new Set(); return v.every((x) => x && typeof x === 'object' && typeof x.id === 'string' && x.id && !s.has(x.id) && s.add(x.id)); };
  const json = (t) => { try { return JSON.parse(t); } catch (e) { return null; } };
  const marker = () => json(ls.get(LOG)) || {};
  function lines() { const r = {}; try { for (let i = 0; i < root.localStorage.length; i += 1) { const k = root.localStorage.key(i); if (k && k.startsWith(`${LOG}.`) && k !== `${LOG}.${WIN}`) { const v = json(root.localStorage.getItem(k)); if (v && Array.isArray(v.items)) r[k.slice(LOG.length + 1)] = v; } } } catch (e) { /* 못 읽으면 없는 것 */ } return r; }
  function keepOwn() {   // 다 옮겨 적은 것은 다른 창이 볼 수 있게 조금만 남긴다
    const out = () => own.items.map((x) => (x.far ? { n: x.n, at: x.at, far: 1, wait: x.wait } : { n: x.n, at: x.at, p: x.p })); let l = out(), size = JSON.stringify(l).length;
    while (own.items.length && own.items[0].n <= own.done && (own.items.length > 40 || size > KEEP)) { size -= JSON.stringify(l.shift()).length; own.items.shift(); }
    ls.set(`${LOG}.${WIN}`, JSON.stringify({ t: Date.now(), n: own.n, done: own.done, items: l }));
  }

  /* ---------- 큰 저장소 ---------- */
  const open = () => new Promise((ok, no) => { const q = root.indexedDB.open('ltc-pay-big', 1); q.onupgradeneeded = () => q.result.createObjectStore('kv'); q.onsuccess = () => { q.result.onversionchange = () => q.result.close(); ok(q.result); }; q.onerror = q.onblocked = () => no(q.error || Error('blocked')); });
  const late = (p, ms) => Promise.race([p, new Promise((ok, no) => { setTimeout(() => no(Error('slow')), ms); })]);
  async function tx(mode, job) { if (!db) db = await late(open(), 8000); let t; try { t = db.transaction('kv', mode); } catch (e) { db = await late(open(), 8000); t = db.transaction('kv', mode); } return new Promise((ok, no) => { const o = t.objectStore('kv'), out = {}; t.oncomplete = () => ok(out.v); t.onerror = t.onabort = () => no(t.error || Error('abort')); job(o, out); }); }
  const readAll = () => tx('readonly', (o, out) => { const v = out.v = new Map(), k = o.getAllKeys(), a = o.getAll(); a.onsuccess = () => { k.result.forEach((x, i) => v.set(x, a.result[i])); }; });
  // 새 차례: 있던 것에서 지운 것을 빼고 새것을 끝에 붙인 뒤, 정해 준 차례(ids)가 있으면 그대로 세운다. 그 차례에 없는 것(다른 창이 넣은 것)은 버리지 않고 끝에 둔다
  function line(was, del, add, ids) { const has = new Set(was), all = was.filter((id) => !del.has(id)).concat(add.filter((id) => !has.has(id) || del.has(id))); if (!ids) return all; const now = new Set(all), at = new Set(ids); return ids.filter((id) => now.has(id)).concat(all.filter((id) => !at.has(id))); }
  // 줄 하나의 한 묶음 { put: Map(번호 → 글), del: [번호], ids: 새 차례 또는 없음 }
  const op = (p) => ({ put: p.put || new Map(p.set.map((x) => [x.id, JSON.stringify(x)])), del: p.del, ids: p.ids });
  function gather(items) {   // 여러 줄을 차례대로 하나로 모은다. 한 묶음을 두 번 읽고 쓰면 앞의 것이 덮이므로 꼭 한 번에 적는다
    const r = {}; BOX.forEach((b) => { r[b] = { put: new Map(), del: new Set(), steps: [] }; });
    items.forEach((it) => BOX.forEach((b) => { if (!it.p || !it.p[b]) return; const p = op(it.p[b]), q = r[b]; p.del.forEach((id) => { q.put.delete(id); q.del.add(id); }); p.put.forEach((s, id) => { q.put.set(id, s); q.del.delete(id); }); q.steps.push(p); })); return r;
  }
  const reline = (was, steps) => steps.reduce((l, p) => line(l, new Set(p.del), [...p.put.keys()], p.ids), was);
  function lay(o, r) {
    BOX.forEach((b) => {
      const p = r[b]; if (!p.steps.length) return; const by = new Map(), add = (id, s) => { const k = part(id); if (!by.has(k)) by.set(k, new Map()); by.get(k).set(id, s); };
      p.del.forEach((id) => add(id, null)); p.put.forEach((s, id) => add(id, s));
      by.forEach((m, k) => { const g = o.get(`${b}/${k}`); g.onsuccess = () => { const out = (g.result || []).filter((s) => !m.has(JSON.parse(s).id)); m.forEach((s) => { if (s !== null) out.push(s); }); o.put(out, `${b}/${k}`); }; });
      const g = o.get(`${b}/ids`); g.onsuccess = () => o.put(reline(g.result || [], p.steps), `${b}/ids`);
    });
  }
  const queue = (job) => { const r = chain.then(job); chain = r.catch(() => {}); return r; };
  // 어느 창의 줄을 큰 저장소에 옮겨 적는다. 어디까지 적었는지(done)를 같은 묶음으로 적으므로 두 번 적히지 않는다
  const write = (win, items) => tx('readwrite', (o) => { const g = o.get('done'); g.onsuccess = () => { const d = g.result || {}, was = d[win] || 0, todo = items.filter((x) => x.n > was); if (!todo.length) return; lay(o, gather(todo)); d[win] = todo[todo.length - 1].n; const old = Object.keys(d); if (old.length > 300) old.slice(0, 100).forEach((k) => { if (k !== win) delete d[k]; }); o.put(d, 'done'); }; });
  const settled = (n) => { own.done = Math.max(own.done, n); own.items.forEach((x) => { if (x.far && x.n <= n) { delete x.wait; delete x.p; } }); try { keepOwn(); } catch (e) { /* 다음에 */ } };
  const flush = (n) => queue(() => write(WIN, own.items.filter((x) => x.n <= n)).then(() => settled(n)));

  /* ---------- 읽기 ---------- */
  function shape(m) {
    const r = none(), arr = {}; let whole = m.has('done');
    BOX.forEach((b) => { const objs = new Map(); for (let k = 0; k < PARTS; k += 1) { const l = m.get(`${b}/${k}`); if (l && l.length) JSON.parse(`[${l.join(',')}]`).forEach((x, i) => { objs.set(x.id, x); r[b].map.set(x.id, l[i]); }); } const ids = m.get(`${b}/ids`) || []; r[b].ids = ids.filter((id) => objs.has(id)); if (r[b].ids.length !== ids.length || objs.size !== ids.length) whole = false; arr[b] = r[b].ids.map((id) => objs.get(id)); });
    return { r, arr, whole };
  }
  // 줄 하나를 얹는다. keep이면 이 창에서 고치고 아직 저장하지 않은 기록은 그대로 둔다
  function put(it, r, arr, keep) {
    BOX.forEach((b) => {
      if (!it.p || !it.p[b] || !arr[b]) return; const p = op(it.p[b]), a = arr[b], at = new Map(a.map((x, i) => [x && x.id, i])), gone = new Set(), dels = new Set(p.del), mine = (id) => keep && at.has(id) && JSON.stringify(a[at.get(id)]) !== r[b].map.get(id);
      dels.forEach((id) => { if (at.has(id) && !mine(id)) gone.add(id); r[b].map.delete(id); });
      p.put.forEach((s, id) => { const my = mine(id), had = r[b].map.has(id), i = at.get(id); r[b].map.set(id, s); if (my) return; if (i === undefined) { if (!(keep && had)) { at.set(id, a.length); a.push(JSON.parse(s)); } return; } gone.delete(id); const o = a[i], y = JSON.parse(s); Object.keys(o).forEach((k) => { if (!(k in y)) delete o[k]; }); Object.assign(o, y); });
      r[b].ids = line(r[b].ids, dels, [...p.put.keys()], p.ids); let next = gone.size ? a.filter((x) => !gone.has(x && x.id)) : null;
      if (p.ids) { const w = new Map(r[b].ids.map((id, i) => [id, i])); next = (next || a).map((x, i) => [w.has(x.id) ? w.get(x.id) : 1e9 + i, x]).sort((x, y) => x[0] - y[0]).map((x) => x[1]); }
      if (next) { const l = next.slice(); a.length = 0; l.forEach((x) => a.push(x)); }
    });
  }
  /* 큰 저장소에 아직 없는 다른 창의 줄을 차례로 얹는다. seen: 창마다 어디까지 들어 있는지. 돌려주는 것: 빠졌거나 아직 적는 중인 것이 있는지 */
  function overlay(all, seen, r, arr, keep) {
    let gap = false, wait = false; const todo = [];
    Object.keys(all).forEach((w) => { let n = seen[w] || 0; for (const x of all[w].items) { if (x.n <= n) continue; if (x.n !== n + 1) gap = true; if (x.far) { if (x.wait) { wait = true; break; } gap = true; } else todo.push(x); n = x.n; } if (!wait && n < all[w].n) { gap = true; n = all[w].n; } seen[w] = n; });
    todo.sort((x, y) => x.at - y.at).forEach((x) => put(x, r, arr, keep)); return { gap, wait };
  }
  // 다른 창이 한꺼번에 넣은 것이 있으면 큰 저장소에서 다시 읽는다. 이 창에서 고치고 아직 저장하지 않은 것은 남긴다
  let again = null;
  function reload() {
    behind = true; if (again) return again;
    again = queue(readAll).then((m) => {
      const got = shape(m), done = m.get('done') || {}, seen = Object.assign({}, done), o = overlay(lines(), seen, got.r, got.arr); own.items.filter((x) => x.n > (done[WIN] || 0) && x.p).forEach((x) => put(x, got.r, got.arr)); Object.keys(seen).forEach((w) => { pos[w] = Math.max(pos[w] || 0, seen[w]); });
      BOX.forEach((b) => {
        const a = live[b] || [], old = new Map(a.map((x) => [x.id, x])), my = new Map(a.filter((x) => JSON.stringify(x) !== last[b].map.get(x.id)).map((x) => [x.id, x])), cut = new Set(last[b].ids.filter((id) => !old.has(id)));
        const next = got.arr[b].filter((x) => !cut.has(x.id)).map((x) => { if (my.has(x.id)) { const y = my.get(x.id); my.delete(x.id); return y; } const z = old.get(x.id); if (!z) return x; Object.keys(z).forEach((k) => { if (!(k in x)) delete z[k]; }); return Object.assign(z, x); }).concat([...my.values()]); a.length = 0; next.forEach((x) => a.push(x)); live[b] = a;
      });
      last = got.r; again = null; behind = false; if (o.gap) setTimeout(reload, 150); if (root.document) root.document.dispatchEvent(new Event('ltc-big'));
    }).catch(() => { again = null; behind = false; });
    return again;
  }

  /* ---------- store.js가 부르는 것 ---------- */
  function attach(d) { if (on) BOX.forEach((b) => { if (Array.isArray(d[b]) && !d[b].length) { if (live[b]) d[b] = live[b]; else live[b] = d[b]; } }); return d; }
  function foreign() { if (!on || dead) return; const o = overlay(lines(), pos, last, live, true); if (o.gap) reload(); }
  /* 저장: 바뀐 기록만 골라 적는다. all이면(통째로 바꿀 때) 없어진 묶음도 비운 것으로 본다. plain에는 빈 자리([])만 남긴다 */
  function commit(plain, all) {
    if (!on) return true; const p = {}, far = {}, undo = []; let size = 0, any = false;
    BOX.forEach((b) => {
      if (plain[b] === undefined && !all && last[b].ids.length && live[b]) plain[b] = live[b];
      const v = plain[b], ok = fits(v), a = ok ? v || [] : [], was = last[b], map = new Map(), ids = [], fresh = new Map(), set = [];
      a.forEach((x) => { const s = JSON.stringify(x); ids.push(x.id); map.set(x.id, s); if (was.map.get(x.id) !== s) { fresh.set(x.id, s); set.push(x); size += s.length; } });
      const del = was.ids.filter((id) => !map.has(id)), flat = line(was.ids, new Set(del), [...fresh.keys()]), order = ids.some((id, i) => id !== flat[i]);
      if (ok && v) { live[b] = v; plain[b] = []; } else live[b] = null;
      if (!(set.length || del.length || order)) return; any = true; size += (del.length + (order ? ids.length : 0)) * 24;
      p[b] = { set, del }; if (order) p[b].ids = ids; far[b] = { put: fresh, del, ids: order ? ids : null }; undo.push([b, was]); last[b] = { ids, map };
    });
    if (!any) return true; const n = own.n + 1, at = Date.now(), back = () => undo.forEach(([b, was]) => { last[b] = was; });
    if (dead) { back(); return false; }
    if (size <= SMALL) { own.n = n; own.items.push({ n, at, p: JSON.parse(JSON.stringify(p)) }); try { keepOwn(); flush(n).catch(() => { /* 줄에 남아 있으니 다음에 다시 적는다 */ }); return true; } catch (e) { own.items.pop(); own.n = n - 1; } }
    own.n = n; own.items.push({ n, at, far: 1, wait: 1, p: far }); try { keepOwn(); } catch (e) { /* 끊겼는지 알 수 없을 뿐이다 */ } pending += 1;
    flush(n).then(() => { pending -= 1; }, () => {
      pending -= 1; const l = own.items.find((x) => x.n === n); if (l) { delete l.p; delete l.wait; } undo.forEach(([b, was]) => { far[b].put.forEach((s, x) => { if (last[b].map.get(x) !== s) return; if (was.map.has(x)) last[b].map.set(x, was.map.get(x)); else { last[b].map.delete(x); last[b].ids = last[b].ids.filter((y) => y !== x); } }); far[b].del.forEach((x) => { if (!last[b].map.has(x)) { last[b].map.set(x, was.map.get(x)); last[b].ids.push(x); } }); });
      try { ls.set(LOG, JSON.stringify(Object.assign(marker(), { lost: 1 }))); } catch (e) { /* 무시 */ } if (root.alert) root.alert('기록을 이 컴퓨터에 저장하지 못했습니다. 디스크가 가득 찼을 수 있습니다. 설정·백업에서 백업 파일을 내려받아 두세요.');
    });
    return true;
  }
  const found = () => { if (!lost) return; lost = false; const m = marker(); delete m.lost; try { ls.set(LOG, JSON.stringify(m)); } catch (e) { /* 무시 */ } };

  /* ---------- 처음 한 번 ---------- */
  function moveKey() { const s = ls.get(OLDS); if (s && !ls.get(SKEY)) ls.set(SKEY, s); if (s) ls.del(OLDS); }   // 옮기기 전 화면이 서버 자료를 되돌리지 못하게 예전 로그인 칸은 비운다
  async function fill(d) {   // 큰 저장소를 비우고 기록을 넣은 뒤 다시 읽어 같은지 본다
    const p = {}; BOX.forEach((b) => { const a = fits(d[b]) ? d[b] || [] : []; p[b] = { put: new Map(a.map((x) => [x.id, JSON.stringify(x)])), del: [], ids: a.map((x) => x.id) }; });
    await tx('readwrite', (o) => { o.clear(); lay(o, gather([{ p }])); o.put({}, 'done'); }); const got = shape(await readAll());
    if (!got.whole || BOX.some((b) => got.r[b].ids.length !== p[b].ids.length || p[b].ids.some((x, i) => got.r[b].ids[i] !== x || got.r[b].map.get(x) !== p[b].put.get(x)))) throw Error('다르게 읽힘'); return got;
  }
  // 닫힌 창이 남긴 줄을 큰 저장소에 옮겨 적고, 다 적은 묵은 줄은 치운다
  function adopt(all) { Object.keys(all).forEach((w) => { const l = all[w], cut = l.items.findIndex((x) => x.wait), items = (cut < 0 ? l.items : l.items.slice(0, cut)).filter((x) => x.p || x.far); if (Date.now() - l.t < 60000 && l.done >= l.n) return; queue(() => write(w, items)).then(() => { const k = `${LOG}.${w}`, now = json(ls.get(k)); if (now && now.n === l.n && Date.now() - now.t > 60000) ls.del(k); }).catch(() => { /* 다음에 */ }); }); }
  async function boot() {
    let v2 = ls.get(KEY); const v1 = ls.get(OLD), has = !!root.indexedDB;
    if (root.navigator && root.navigator.storage && root.navigator.storage.persist) root.navigator.storage.persist().catch(() => {});
    if (v2 === null && v1 === GONE && has) { try { const m = (await readAll()).get('main'); if (m) { ls.set(KEY, m); v2 = m; } } catch (e) { /* 없는 것으로 본다 */ } }
    if (v2 !== null) {
      if (v1 !== null && v1 !== GONE) { if (has) { try { await tx('readwrite', (o) => o.put({ at: Date.now(), text: v1 }, 'stray')); } catch (e) { /* 무시 */ } } ls.set(OLD, GONE); }   // 옮긴 뒤에 예전 화면이 적은 것은 따로 치워 둔다
      moveKey();
      if (marker().on) {
        on = true;
        try {
          for (let i = 0; ; i += 1) {   // 끝나지 않은 큰 저장은 다른 창이 지금 적고 있는 것일 수 있어 잠깐 기다려 본다
            const m = await readAll(), all = lines(), got = shape(m), seen = Object.assign({}, m.get('done') || {}), o = overlay(all, seen, got.r, got.arr); last = got.r; live = got.arr; pos = seen; lost = !!marker().lost || !got.whole || o.gap || o.wait;
            if (!(o.gap || o.wait) || i >= 4) { if (lost) { ls.set(LOG, JSON.stringify({ on: 1, lost: 1 })); Object.keys(all).forEach((w) => { if (all[w].items.some((x) => x.wait)) ls.del(`${LOG}.${w}`); }); } adopt(all); break; } await new Promise((ok) => setTimeout(ok, 250));
          }
        } catch (e) { dead = true; lost = true; }
        return;
      }
    }
    let d = null; const text = v2 !== null ? v2 : v1; if (text === null || text === GONE) d = {}; else { d = json(LTC.pack.dec(text)); }
    if (d && has) {
      try {
        const got = await fill(d), main = Object.assign({}, d), real = text !== null && text !== GONE; BOX.forEach((b) => { if (fits(d[b]) && Array.isArray(d[b])) main[b] = []; }); const t = LTC.pack.enc(JSON.stringify(main));
        if (real) { await tx('readwrite', (o) => o.put(t, 'main')); if (ls.get(v2 !== null ? KEY : OLD) !== text) throw Error('그사이 바뀜'); }
        ls.set(LOG, JSON.stringify({ on: 1 })); try { if (real) ls.set(KEY, t); } catch (e) { ls.set(OLD, GONE); ls.set(KEY, t); }
        last = got.r; live = got.arr; on = true; if (v1 !== null) ls.set(OLD, GONE); moveKey(); return;
      } catch (e) { ls.del(LOG); on = false; last = none(); live = {}; }
    }
    if (v2 === null && v1 !== null && v1 !== GONE) { ls.set(OLD, GONE); try { ls.set(KEY, v1); } catch (e) { ls.set(OLD, v1); throw e; } } moveKey();   // 큰 저장소를 못 쓰는 브라우저: 이름만 바꿔 예전처럼 쓴다
  }
  if (root.addEventListener) root.addEventListener('beforeunload', (e) => { if (pending) { e.preventDefault(); e.returnValue = ''; } });
  // 다른 창이 줄을 적은 알림(storage)인지: 아직 보지 못한 것이 있을 때만 참
  const news = (k, v) => { if (!on || !k || !k.startsWith(`${LOG}.`)) return false; const l = json(v), w = k.slice(LOG.length + 1); return !!l && w !== WIN && l.items.some((x) => x.n > (pos[w] || 0) && !x.wait); };
  // 이 컴퓨터의 기록을 모두 지운다(직원 계정이 나갈 때). 줄에 남은 내용까지 지운다
  async function clear() {
    if (!on) return; await chain; own.items = []; last = none(); try { for (let i = root.localStorage.length - 1; i >= 0; i -= 1) { const k = root.localStorage.key(i); if (k && k.startsWith(`${LOG}.`)) root.localStorage.removeItem(k); } } catch (e) { /* 무시 */ }
    pos = {}; await queue(() => tx('readwrite', (o) => { o.clear(); o.put({ [WIN]: own.n }, 'done'); })).catch(() => 0); own.done = own.n; lost = false; ls.set(LOG, JSON.stringify({ on: 1 }));
  }
  LTC.big = { clear, KEY, LOG, SKEY, BOX, boot, attach, foreign, commit, found, reload, news, idle: async () => { do { await chain; await new Promise((ok) => setTimeout(ok, 5)); } while (pending || again); }, get on() { return on; }, get lost() { return lost; }, get dead() { return dead; } };
})(typeof window !== 'undefined' ? window : globalThis);
