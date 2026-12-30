/* 서버 저장: 로그인하면 자료를 서버(Supabase)에도 저장해 다른 기기에서 이어 쓴다.
   고칠 때마다 고친 부분만 서버에 올리고(sync.js), 서버가 합친다. 두 기기가 서로 다른 것을 고치면 둘 다 남는다.
   이 브라우저의 것은 빨리 열려고 둔 사본이다. 올리지 못한 것이 있으면 왼쪽 아래에 빨갛게 알리고 다시 올린다.
   아래 주소와 키는 공개해도 되는 값이다. 서버의 자료는 로그인한 본인만 읽고 쓸 수 있게 잠겨 있다. */
(function (root) {
  const LTC = root.LTC, store = LTC.store;
  if (typeof document === 'undefined' || typeof fetch !== 'function') return;
  const BASE = 'https://kcoqugnxunsfjfcrronp.supabase.co', API_KEY = 'sb_publishable_yO3tJ_jJWJDmu7Hzz7VWvQ_RyDSmszs';
  const TABLE = '/rest/v1/care_payroll_data', SKEY = LTC.big ? LTC.big.SKEY : 'ltc-pay.cloud2', BKEY = 'ltc-pay.cloud.backup', DKEY = LTC.big ? LTC.big.KEY : 'ltc-pay.v2', HKEY = 'ltc-pay.cloud.base', S = LTC.sync;
  const DOWN = '서버에 닿지 못했습니다. 인터넷을 확인하세요. 1분마다 다시 올립니다.';
  // 서버의 자료 크기 한도(care_payroll_data_size)를 넘으면 다시 올려도 받지 않는다. 서버만 버거워지므로 10분에 한 번만 다시 해 본다
  const BIG = '자료가 서버 저장 한도를 넘어 서버가 받지 않습니다. 고친 내용은 이 컴퓨터에만 있습니다. 한도를 늘릴 때까지 설정·백업에서 백업 파일을 받아 두고, 브라우저 기록을 지우지 마세요.', REST = 600000;
  const read = () => { try { return JSON.parse(localStorage.getItem(SKEY)) || {}; } catch (e) { return {}; } };
  const write = () => { try { localStorage.setItem(SKEY, JSON.stringify(s)); } catch (e) { /* 무시 */ } changed(); };
  let s = read(), quiet = false, timer = null, busy = null, lastError = s.block ? BIG : '', busyNow = false, step = null; // step: 나눠 올릴 때 지금 몇 번째인지 {n, of}
  const listeners = [];
  const changed = () => listeners.forEach((f) => { try { f(); } catch (e) { /* 무시 */ } });
  // 저장 상태가 바뀌면 왼쪽 아래 표시만 고친다(화면은 다시 그리지 않는다)
  const tell = () => { try { document.dispatchEvent(new Event('ltc-saving')); } catch (e) { /* 무시 */ } };
  const plain = () => { const { loadError, ...rest } = store.data; return rest; };
  const hasData = (d) => !!d && !d.sample && ((d.staff || []).length > 0 || (d.clients || []).length > 0
    || Object.keys(d.months || {}).some((k) => ['visits', 'stays', 'expenses'].some((f) => (d.months[k][f] || []).length > 0)));
  const say = (text) => { if (LTC.ui && LTC.ui.toast) LTC.ui.toast(text); };

  async function call(path, opt, token) {
    const res = await fetch(BASE + path, Object.assign({}, opt, {
      headers: Object.assign({ apikey: API_KEY, Authorization: `Bearer ${token || API_KEY}`, 'Content-Type': 'application/json' }, opt && opt.headers),
    }));
    let body = null;
    try { body = await res.json(); } catch (e) { /* 내용이 없는 응답 */ }
    return { ok: res.ok, status: res.status, body };
  }
  function keep(body, email) {
    s = Object.assign({}, s, { access: body.access_token, refresh: body.refresh_token, exp: Date.now() + (body.expires_in || 3600) * 1000, uid: body.user && body.user.id ? body.user.id : s.uid, email: email || s.email, expired: false });
    write();
  }
  // 올리지 못한 것이 있으면 로그인이 풀려도 고친 때를 남긴다. 다시 로그인했을 때 서버의 옛 자료로 덮이지 않게 한다
  const unsent = () => (s.dirty && s.changedAt ? { changedAt: s.changedAt, was: s.email } : {});
  // 로그인 표가 곧 끝나면 새로 받는다. 다시 받지 못하면 로그인을 다시 해야 한다
  async function token() {
    if (!s.access) return null;
    if (s.exp - Date.now() > 60000) return s.access;
    const other = read(); if (other.access && other.refresh !== s.refresh && other.exp - Date.now() > 60000) { s = other; return s.access; } // 다른 탭이 방금 새로 받은 것
    const r = await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: JSON.stringify({ refresh_token: s.refresh }) });
    if (r.ok && r.body && r.body.access_token) { keep(r.body); return s.access; }
    if ([400, 401, 403].includes(r.status)) { s = Object.assign({ email: s.email, expired: true }, unsent()); write(); say('서버 로그인이 끝났습니다. 설정·백업에서 다시 로그인하세요.'); }
    return null;
  }
  const message = (r) => {
    const m = (r.body && (r.body.msg || r.body.error_description || r.body.message || r.body.error)) || '';
    if (/invalid login credentials/i.test(m)) return '이메일이나 비밀번호가 맞지 않습니다.';
    if (/email not confirmed/i.test(m)) return '가입할 때 받은 확인 메일의 링크를 먼저 눌러 주세요.';
    if (/already registered|already been registered/i.test(m)) return '이미 가입한 이메일입니다. 로그인하세요.';
    if (/password/i.test(m) && /(least|short|weak)/i.test(m)) return '비밀번호가 너무 짧거나 쉽습니다. 더 길게 넣어 주세요.';
    if (/signups? not allowed|disabled/i.test(m)) return '지금은 새로 가입할 수 없게 되어 있습니다.';
    if (r.status === 429) return '잠시 뒤에 다시 해 주세요. 짧은 시간에 너무 여러 번 시도했습니다.';
    return `서버가 요청을 받지 않았습니다 (${r.status}${m ? `: ${m}` : ''}).`;
  };

  async function row(select) {
    const t = await token();
    if (!t) return { fail: true };
    const r = await call(`${TABLE}?select=${select}`, { method: 'GET' }, t);
    if (!r.ok || !Array.isArray(r.body)) return { fail: true, r };
    return { row: r.body[0] || null };
  }
  /* ---------- 나눠 담기 ----------
     상담·평가·일지 기록(notes, snotes)은 서버의 care_payroll_recs 표에 한 건씩, 나머지는 main 칸에 둔다. 기록 하나를 고치면 그 한 줄만 바뀐다.
     아직 옮기지 않은 자료는 예전처럼 data 칸을 쓴다(s.split이 없을 때). 옮겼는지는 main_at이 있는지로 안다 */
  const KEPT = ['notes', 'snotes'], RECS = 'care_payroll_recs', PAGE = 500;
  const col = () => (s.split ? { at: 'main_at', patch: 'mpatch', data: 'main' } : { at: 'updated_at', patch: 'patch', data: 'data' });
  // 옮긴 뒤인지 본다. 아직이면 새 길이 열려 있는지까지 함께 두드려 본다
  async function where() {
    if (s.split || !s.access) return;
    const got = await row(`main_at,ids,${RECS}(box,id)&${RECS}.at=gt.2000-01-01&${RECS}.order=box,id&${RECS}.limit=1&${RECS}.offset=0`);
    if (!got.fail && (!got.row || got.row.main_at)) { s.split = true; write(); }
  }
  async function stamp() { await where(); const c = col(), got = await row(c.at); return got.fail || !got.row ? got : { row: { updated_at: got.row[c.at] } }; }
  /* 서버 자료 한 벌. 나눠 담은 것은 차례(ids)와 마지막으로 맞춘 뒤 바뀐 기록만 받고, 나머지는 이 컴퓨터에 있는 같은 기록을 쓴다.
     읽는 사이에 다른 기기가 저장해 빠진 것이 있으면 처음부터 다시 읽는다 */
  async function whole() {
    await where();
    if (!s.split) return row('data,updated_at');
    for (let turn = 0; turn < 3; turn += 1) {
      const got = await row('main,main_at,ids'); if (got.fail || !got.row) return got;
      const head = got.row, data = head.main, at = head.main_at, base = baseOf(s.at), have = {}; let known = 0, total = 0;
      if (!data || !at) return { fail: true };
      KEPT.forEach((b) => {
        const ids = (head.ids || {})[b], m = have[b] = new Map(); if (!ids) return; total += ids.length;
        const was = base && base[b] && base[b].t === 'l' ? new Map(base[b].v) : null, mine = store.data[b];
        if (was && Array.isArray(mine)) { S.clean(mine).forEach((x) => { if (x && was.has(x.id) && was.get(x.id) === S.hash(x)) m.set(x.id, x); }); known += m.size; }
      });
      const upto = `${RECS}.at=lte.${encodeURIComponent(at)}`, take = (l) => l.forEach((x) => { if (have[x.box]) have[x.box].set(x.id, x.rec); });
      for (let n = 0; total; n += PAGE) {
        const g = await row(`${RECS}(box,id,rec)&${upto}${known ? `&${RECS}.at=gt.${encodeURIComponent(s.at)}` : ''}&${RECS}.order=box,id&${RECS}.limit=${PAGE}&${RECS}.offset=${n}`);
        if (g.fail || !g.row || !Array.isArray(g.row[RECS])) return { fail: true, r: g.r }; take(g.row[RECS]); if (g.row[RECS].length < PAGE) break;
      }
      const lack = () => KEPT.flatMap((b) => ((head.ids || {})[b] || []).filter((id) => !have[b].has(id)).map((id) => [b, id]));
      for (let left = known ? lack() : [], i = 0; i < left.length; i += 60) {
        const g = await row(`${RECS}(box,id,rec)&${upto}&${RECS}.id=in.(${left.slice(i, i + 60).map((x) => encodeURIComponent(JSON.stringify(x[1]))).join(',')})`);
        if (g.fail || !g.row || !Array.isArray(g.row[RECS])) return { fail: true, r: g.r }; take(g.row[RECS]);
      }
      if (lack().length) continue;
      KEPT.forEach((b) => { const ids = (head.ids || {})[b]; if (ids && ids.length) data[b] = ids.map((id) => have[b].get(id)); });
      return { row: { data, updated_at: at } };
    }
    return { fail: true };
  }
  // 서버 자료의 지문. 무엇을 고쳤는지 가리는 데 쓴다. 남기지 못하면 다음에 서버에서 다시 읽는다
  // 빈 칸을 기본값으로 저절로 채운 것은 고친 것으로 세지 않는다
  const PIECE = 600000; // 한 번에 올리는 글자 수
  function norm(data) {
    const raw = S.clean(data); if (!(Number(raw.version) >= 2)) return raw;
    const n = S.clean(store.normalize(S.clean(raw))); Object.keys(n).forEach((k) => { if (!(k in raw)) delete n[k]; }); return n;
  }
  function keepBase(at, data, mark) { const h = mark || S.digest(norm(data)); mem = { at, h }; try { localStorage.setItem(HKEY, LTC.pack.enc(JSON.stringify(mem))); } catch (e) { try { localStorage.removeItem(HKEY); } catch (x) { /* 무시 */ } } return h; }
  let mem = null, full = '', emptyTry = false, later = false;
  function baseOf(at) {
    if (!at) return null;
    if (!mem || mem.at !== at) { try { mem = JSON.parse(LTC.pack.dec(localStorage.getItem(HKEY))); } catch (e) { mem = null; } }
    return mem && mem.at === at && mem.h ? mem.h : null;
  }
  // 이 기기의 자료를 바꾼다. 브라우저에 담지 못하면 바꾸지 않은 것으로 본다
  function swap(data) {
    const old = store.data; let ok = false; quiet = true;
    try { ok = store.replaceAll(S.clean(data)) !== false; if (!ok) store.replaceAll(old); } finally { quiet = false; }
    if (!ok) { lastError = '이 컴퓨터의 브라우저 저장 공간이 가득 차 서버 자료를 불러오지 못했습니다.'; changed(); }
    return ok;
  }
  function apply(found) {
    if (!swap(found.data)) { full = found.updated_at; return false; }
    full = '';
    keepBase(found.updated_at, found.data); lastError = '';
    s.at = found.updated_at; s.dirty = false; s.pending = false; write();
    if (LTC.ui) { LTC.ui.renderRail(); LTC.ui.render(); }
    return true;
  }
  const fail = (text) => { lastError = text; changed(); return false; };
  // 서버가 올린 것을 받지 않았을 때. 크기 한도 때문이면 그때를 적어 두고 까닭을 알린다
  const refuse = (r) => { const b = r.body || {}; if (!(b.code === '23514' && /_size/.test(b.message || ''))) return fail(message(r)); s.block = Date.now(); write(); return fail(BIG); };
  // 고친 부분을 서버에 올린다. force면 서버 자료를 이 기기 자료와 똑같게 만든다
  async function push(force) {
    if (store.lost && s.access) return regain();
    if (!s.access || (s.pending && !force) || store.data.sample || store.data.loadError) return false;
    if (s.block && Date.now() - s.block < REST) { fail(BIG); tell(); return false; }
    const t = await token();
    if (!t) return s.access ? fail('서버 로그인을 확인하지 못했습니다. 1분마다 다시 해 봅니다.') : false;
    busyNow = true; tell();
    try {
      await where();
      const doc = S.clean(plain()), when = s.changedAt, c = col(), saved = (x) => x.body[0][c.at];
      let at = s.at, base = force ? null : baseOf(at), r;
      if (!base) {
        const got = await whole();
        if (got.fail) return fail(got.r ? message(got.r) : DOWN);
        if (!got.row) {
          r = await call(`${TABLE}?on_conflict=user_id&select=${c.at}`, { method: 'POST', body: JSON.stringify({ [c.data]: doc }), headers: { Prefer: 'resolution=merge-duplicates,return=representation' } }, t);
          if (!r.ok || !Array.isArray(r.body) || !r.body[0]) return refuse(r);
          return done(saved(r), doc, when);
        }
        if (!force && at && got.row.updated_at !== at) { await settle(); return false; }
        at = got.row.updated_at; base = keepBase(at, got.row.data);
      }
      // 이 기기의 자료가 비어 있으면(브라우저 자료가 지워진 때) 서버 자료를 지우지 않는다
      if (!force && !hasData(doc) && ['staff', 'clients'].some((k) => base[k] && base[k].t === 'l')) return fail('이 컴퓨터의 자료가 비어 있어 서버에 올리지 않았습니다. 설정·백업에서 서버 자료 불러오기를 눌러 주세요.');
      let patch = S.diff(base, doc);
      if (!patch) return done(at, null, when);
      const at_ = (n) => { step = { n, of: n + Math.max(0, Math.ceil(JSON.stringify(patch).length / PIECE) - 1) }; tell(); }; let turn = 1; at_(turn);
      // 한꺼번에 많이 넣었을 때는 서버가 버겁지 않게 나눠 올린다. 중간에 끊겨도 올린 데까지는 남고 다음에 이어서 올린다
      for (let part = S.piece(patch, PIECE); part; part = S.piece(patch, PIECE)) {
        r = await call(`${TABLE}?user_id=eq.${s.uid}&${c.at}=eq.${encodeURIComponent(at)}&select=${c.at}`, { method: 'PATCH', body: JSON.stringify({ [c.patch]: part }), headers: { Prefer: 'return=representation' } }, await token() || t);
        if (!r.ok || !Array.isArray(r.body)) return refuse(r);
        if (!r.body.length) { if (force) return fail('다른 기기에서 함께 저장하고 있습니다. 1분마다 다시 올립니다.'); return await join(); }
        at = saved(r); base = keepBase(at, null, S.advance(base, part)); s.at = at; write(); tell();
        patch = S.diff(base, doc); if (!patch) return done(at, null, when);
        turn += 1; at_(turn);
        await new Promise((ok) => setTimeout(ok, 400));
      }
      r = await call(`${TABLE}?user_id=eq.${s.uid}&${c.at}=eq.${encodeURIComponent(at)}&select=${c.at}`, { method: 'PATCH', body: JSON.stringify({ [c.patch]: patch }), headers: { Prefer: 'return=representation' } }, t);
      if (!r.ok || !Array.isArray(r.body)) return refuse(r);
      if (!r.body.length) { if (force) return fail('다른 기기에서 함께 저장하고 있습니다. 1분마다 다시 올립니다.'); return await join(); }
      return done(saved(r), doc, when);
    } finally { busyNow = false; step = null; tell(); }
  }
  // 올리는 사이에 또 고쳤으면 아직 다 올린 것이 아니다
  function done(at, doc, when) { if (doc) keepBase(at, doc); lastError = ''; s.at = at; s.dirty = s.changedAt !== when; s.pending = false; delete s.block; write(); return true; }
  // 다른 기기가 먼저 저장했을 때: 서버 자료에 이 기기에서 고친 것만 얹는다. 같은 것을 서로 다르게 고쳤으면 더 나중에 고친 쪽을 쓰고 다른 쪽은 보관한다
  let turns = 0;
  async function join() {
    if (store.lost) return regain();
    const got = await whole();
    if (got.fail) return fail(got.r ? message(got.r) : DOWN);
    const base = baseOf(s.at);
    if (!got.row || !base) return settle();
    if (editing()) return fail('다른 기기에서 저장한 것이 있습니다. 열어 둔 창을 닫으면 합쳐서 올립니다.');
    const mine = S.diff(base, plain()), theirs = S.diff(base, norm(got.row.data)), n = S.clash(mine, theirs);
    let data = mine ? S.merge(got.row.data, mine) : got.row.data;
    if (n) {
      const late = (s.changedAt || 0) > (Date.parse(got.row.updated_at) || 0);
      if (!late && theirs) data = S.merge(data, theirs);
      const was = s.changedAt; if (!await keepBackup(late ? 'server' : 'local', late ? got.row.data : plain(), late ? got.row.updated_at : new Date(s.changedAt || Date.now()).toISOString())) { s.pending = true; write(); return false; }
      if (s.changedAt !== was || editing()) return fail('다른 기기에서 저장한 것이 있습니다. 고치던 것이 끝나면 합쳐서 올립니다.'); // 사본을 두는 사이에 고친 것이 있으면 다음에 다시 합친다
    }
    if (!swap(data)) return false;
    keepBase(got.row.updated_at, got.row.data); s.at = got.row.updated_at; s.dirty = !!mine; write();
    if (LTC.ui) { LTC.ui.renderRail(); LTC.ui.render(); }
    say(n ? `다른 기기에서 고친 것과 합쳤습니다. 같은 것을 고친 ${n}곳은 더 나중에 고친 쪽으로 맞췄고, 다른 쪽은 설정·백업에서 되살릴 수 있습니다.` : '다른 기기에서 저장한 것과 합쳤습니다.');
    if (!mine) return true;
    if (turns >= 3) return fail('다른 기기에서 함께 저장하고 있습니다. 1분마다 다시 올립니다.');
    turns += 1; try { return await push(); } finally { turns -= 1; }
  }
  /* ---------- 자동으로 맞추기 ---------- */

  // 덮인 쪽 자료는 이 브라우저에 한 벌 남겨 둔다. 남기지 못하면(저장 공간 부족) 덮지 않는다
  /* 사본은 본 자료만큼 커서 작은 저장 칸(localStorage)에 함께 두면 금방 찬다. 큰 저장소(IndexedDB)에 두고, 작은 칸에는 언제 것인지만 적는다 */
  const box = {
    open() { return new Promise((ok, no) => { if (!root.indexedDB) { no(new Error('none')); return; } const q = root.indexedDB.open('ltc-pay', 1); q.onupgradeneeded = () => q.result.createObjectStore('box'); q.onsuccess = () => ok(q.result); q.onerror = q.onblocked = () => no(q.error); }); },
    run: (mode, job) => Promise.race([box.go(mode, job), new Promise((ok, no) => { setTimeout(() => no(new Error('slow')), 15000); })]),   // 답이 없으면 기다리지 않는다
    async go(mode, job) { const db = await box.open(); try { return await new Promise((ok, no) => { const tx = db.transaction('box', mode), r = job(tx.objectStore('box')); tx.oncomplete = () => ok(r.result); tx.onerror = tx.onabort = () => no(tx.error); }); } finally { db.close(); } },
    async put(v) { try { await box.run('readwrite', (o) => o.put(v, 'backup')); const back = await box.get(); return !!back && back.saved === v.saved && !!back.text; } catch (e) { return false; } },
    async get() { try { return await box.run('readonly', (o) => o.get('backup')); } catch (e) { return null; } },
    async drop() { try { await box.run('readwrite', (o) => o.delete('backup')); } catch (e) { /* 무시 */ } },
  };
  const mark = () => { try { return JSON.parse(LTC.pack.dec(localStorage.getItem(BKEY))); } catch (e) { return null; } };
  async function stow(b) {
    const { from, at, saved, data } = b; if (!(await box.put({ from, at, saved, text: LTC.pack.enc(JSON.stringify(data)) }))) return false;
    try { localStorage.setItem(BKEY, JSON.stringify({ from, at, saved, db: true })); return true; } catch (e) { return false; }
  }
  async function keepBackup(from, data, at) {
    const b = { from, at: at || new Date().toISOString(), saved: new Date().toISOString(), data }; if (await stow(b)) return true;
    try { localStorage.setItem(BKEY, LTC.pack.enc(JSON.stringify(b))); return true; } catch (e) { return false; }   // 큰 저장소를 못 쓰는 브라우저
  }
  async function readBackup() { const m = mark(); if (!m || m.data) return m; const b = await box.get(); try { return b && b.text ? { from: b.from, at: b.at, saved: b.saved, data: JSON.parse(LTC.pack.dec(b.text)) } : null; } catch (e) { return null; } }
  // 예전에 작은 칸에 둔 사본은 큰 저장소로 옮긴다. 옮긴 것을 다시 읽어 확인한 뒤에만 작은 칸을 비운다
  async function moveBackup() { const m = mark(); if (m && m.data && await stow(m)) changed(); }
  // 창을 열어 고치는 중이거나 글자를 넣는 중이면 화면을 갈아 끼우지 않는다
  function editing() {
    if (LTC.ui && LTC.ui.typing) return LTC.ui.typing();
    if (document.querySelector('dialog[open]')) return true;
    const a = document.activeElement;
    return !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type !== 'checkbox' && a.type !== 'search';
  }
  const same = (a, b) => S.text(S.clean(store.normalize(S.clean(a)))) === S.text(S.clean(b));
  /* 서버와 이 기기의 자료가 둘 다 바뀌었을 때: 더 나중에 고친 쪽으로 맞추고, 덮인 쪽은 보관한다.
     고친 때를 모르는 예전 상태에서는 올리지 못한 변경이 있는 이 기기를 쓴다 */
  async function settle() {
    if (store.lost) return regain();
    const got = await whole();
    if (got.fail) return false;
    if (!got.row) { s.at = null; s.pending = false; write(); return hasData(store.data) ? push(true) : true; }
    const found = got.row;
    if (same(found.data, plain())) { keepBase(found.updated_at, found.data); lastError = ''; s.at = found.updated_at; s.dirty = false; s.pending = false; write(); return true; }
    const serverAt = Date.parse(found.updated_at) || 0;
    const mine = hasData(store.data) && (s.changedAt ? s.changedAt > serverAt : !!(s.dirty || s.pending));
    if (mine) {
      if (!await keepBackup('server', found.data, found.updated_at)) { s.pending = true; write(); return false; }
      s.pending = false; s.at = found.updated_at; write();
      const ok = await push(true);
      if (ok) say('다른 기기에서 저장한 자료가 있었습니다. 더 나중에 고친 이 기기 자료로 맞췄습니다. 덮인 자료는 설정·백업에서 되살릴 수 있습니다.');
      return ok;
    }
    if (editing()) return false; // 고치던 일이 끝난 뒤 다음 확인 때 맞춘다
    const was = s.changedAt; if (hasData(store.data) && !await keepBackup('local', plain(), s.changedAt ? new Date(s.changedAt).toISOString() : '')) { s.pending = true; write(); return false; }
    if (s.changedAt !== was || editing()) return false; // 사본을 두는 사이에 고쳤으면 다음 확인 때 다시 견준다
    const had = hasData(store.data);
    if (!apply(found)) return false;
    if (had) say('다른 기기에서 더 나중에 저장한 자료로 맞췄습니다. 이 기기에 있던 자료는 설정·백업에서 되살릴 수 있습니다.');
    return true;
  }
  /* 이 컴퓨터에서 기록을 다 읽지 못했을 때: 빠진 것을 지운 것으로 보지 않고 서버에서 다시 받는다. 이 컴퓨터에서 고쳐 아직 올리지 못한 것은 그 위에 얹는다 */
  async function regain() {
    if (LTC.big.dead) return fail('이 브라우저의 저장 공간을 열지 못했습니다. 화면을 새로고침하세요. 그래도 같으면 브라우저를 껐다 켜세요.');
    const got = await whole(); if (got.fail) return fail(got.r ? message(got.r) : DOWN);
    if (editing()) { later = true; return fail('이 컴퓨터에 빠진 기록이 있습니다. 열어 둔 창을 닫으면 서버에서 다시 받습니다.'); }
    if (!got.row) return fail('이 컴퓨터에 빠진 기록이 있는데 서버에도 저장된 자료가 없습니다. 설정·백업에서 백업 파일을 불러오세요.');
    const base = baseOf(s.at), doc = S.clean(plain()), row_ = got.row.data;
    KEPT.forEach((b) => {
      const was = base && base[b] && base[b].t === 'l' ? new Map(base[b].v) : null, srv = Array.isArray(row_[b]) ? row_[b] : [], ids = new Set(srv.map((x) => x.id)), set = (Array.isArray(doc[b]) ? doc[b] : []).filter((x) => x && x.id && (was ? was.get(x.id) !== S.hash(x) : !ids.has(x.id)));
      doc[b] = set.length ? S.merge({ x: srv }, { v: 1, keys: {}, drop: [], maps: {}, deep: {}, lists: { x: { set, del: [] } } }).x : srv; if (!doc[b].length && row_[b] === undefined) delete doc[b];
    });
    const mineLate = !base && hasData(doc) && (s.changedAt || 0) > (Date.parse(got.row.updated_at) || 0), now = norm(row_), mine = S.diff(base && base.staff ? Object.assign({}, base, KEPT.reduce((o, b) => { if (row_[b] !== undefined) o[b] = S.digest({ x: row_[b] }).x; return o; }, {})) : S.digest(now), doc);
    const data = base ? (mine ? S.merge(row_, mine) : row_) : mineLate ? doc : S.merge(row_, { v: 1, keys: {}, drop: [], maps: {}, deep: {}, lists: KEPT.reduce((o, b) => { if (doc[b]) o[b] = { set: doc[b], del: [] }; return o; }, {}) });
    if (!base && !mineLate && hasData(doc)) await keepBackup('local', plain(), s.changedAt ? new Date(s.changedAt).toISOString() : '');
    if (!swap(data)) return false; keepBase(got.row.updated_at, row_); lastError = ''; s.at = got.row.updated_at; s.dirty = !!S.diff(baseOf(s.at), plain()); s.pending = false; write();
    if (LTC.ui) { LTC.ui.renderRail(); LTC.ui.render(); } say('이 컴퓨터에 빠진 기록이 있어 서버에서 다시 받았습니다.');
    return s.dirty ? push() : true;
  }
  // 보관한 자료를 되살린다. 지금 자료는 그 자리에 다시 보관해서 한 번 더 되돌릴 수 있다
  async function restoreBackup() {
    const b = await readBackup();
    if (!b || !b.data) return false;
    const now = plain();
    if (store.replaceAll(b.data) === false) { store.replaceAll(now); return false; }
    await keepBackup(b.from === 'server' ? 'local' : 'server', now, new Date().toISOString());
    if (LTC.ui) { LTC.ui.renderRail(); LTC.ui.render(); }
    changed();
    return true;
  }
  const dropBackup = () => { try { localStorage.removeItem(BKEY); } catch (e) { /* 무시 */ } changed(); return box.drop(); };

  async function pull(auto) {
    const got = await whole();
    if (got.fail) { if (s.access) fail(got.r ? message(got.r) : DOWN); return false; }
    if (!got.row) { say('서버에 저장된 자료가 없습니다.'); return false; }
    // 내려받는 사이에 고친 것이 있으면 덮지 않고 합친다
    if (auto === true && s.dirty) { if (baseOf(s.at)) await join(); else await settle(); return false; }
    if (auto === true && editing()) return false;
    return apply(got.row);
  }
  // 로그인한 바로 뒤: 한쪽에만 자료가 있으면 그쪽을 쓰고, 둘 다 있고 서로 다르면 고르게 한다
  async function firstSync() {
    if (store.lost) { await regain(); return; }
    const got = await whole();
    if (got.fail) return;
    const mine = hasData(store.data);
    if (!got.row) { s.at = null; write(); if (mine) await push(true); return; }
    if (!mine) { apply(got.row); return; }
    if (same(got.row.data, plain())) { keepBase(got.row.updated_at, got.row.data); s.at = got.row.updated_at; s.dirty = false; write(); return; }
    await settle();
  }
  // 화면을 열 때: 다른 기기에서 저장한 것이 있으면 불러오고, 올리지 못한 것이 있으면 올린다
  async function check() {
    if (!s.access) return;
    if (store.lost) { await regain(); return; }
    if (s.pending) { await settle(); return; } // 예전에 고르기를 기다리던 상태도 알아서 맞춘다
    const got = await stamp();
    if (got.fail) { if (s.access) fail(got.r ? message(got.r) : DOWN); return; }
    if (!got.row) { if (hasData(store.data)) await push(true); return; }
    if (got.row.updated_at !== s.at) {
      if (s.dirty) { if (baseOf(s.at)) await join(); else await settle(); return; }
      if (editing()) { later = true; return; } // 고치던 일이 끝나면 바로 불러온다
      if (full === got.row.updated_at) return; // 저장 공간이 모자라 이미 못 담은 것
      if (await pull(true)) say('다른 기기에서 저장한 자료를 불러왔습니다.');
      return;
    }
    if (!s.dirty && !emptyTry && !store.data.sample && !hasData(store.data)) { emptyTry = true; await pull(true); return; }
    if (s.dirty) await push(); else if (lastError) { lastError = ''; changed(); }
  }
  // 서버에 닿지 못하면 1분을 기다리지 않고 3초, 10초, 30초 뒤에 다시 해 본다(컴퓨터를 막 켠 때)
  let tries = 0; const again = () => { if (!lastError || !s.access) { tries = 0; return; } if (lastError !== DOWN || tries >= 3) return; setTimeout(() => { if (lastError === DOWN && s.access) run(check); }, [3000, 10000, 30000][tries]); tries += 1; };
  const run = (job) => { busy = (busy || Promise.resolve()).then(job).catch(() => { lastError = DOWN; busyNow = false; step = null; changed(); tell(); }).then((x) => { again(); return x; }); return busy; };

  async function signIn(email, password) {
    const r = await call('/auth/v1/token?grant_type=password', { method: 'POST', body: JSON.stringify({ email, password }) });
    if (!r.ok || !r.body || !r.body.access_token) return message(r);
    s = s.was && s.was !== email ? {} : { changedAt: s.changedAt }; keep(r.body, email);   // 다른 계정으로 로그인한 것이면 앞 계정의 자료로 덮지 않는다
    await firstSync();
    return '';
  }
  async function signUp(email, password) {
    const r = await call('/auth/v1/signup', { method: 'POST', body: JSON.stringify({ email, password }) });
    if (!r.ok) return message(r);
    if (r.body && r.body.access_token) { s = {}; keep(r.body, email); await firstSync(); return ''; }
    return 'confirm';
  }
  async function signOut() {
    const t = s.access;
    s = unsent(); mem = null; lastError = ''; try { localStorage.removeItem(HKEY); } catch (e) { /* 무시 */ } write();
    if (t) { try { await call('/auth/v1/logout?scope=local', { method: 'POST' }, t); } catch (e) { /* 이 기기에서는 이미 로그아웃했다 */ } }
  }

  // 저장할 때마다 서버에도 올린다 (잠깐 모았다가 한 번에)
  ['save', 'closeMonth', 'reopenMonth', 'replaceAll', 'reset'].forEach((name) => {
    const inner = store[name];
    store[name] = function () {
      const out = inner.apply(store, arguments);
      // 마지막으로 고친 때. 서버 자료와 어긋났을 때 어느 쪽이 나중인지 가린다
      if (!quiet) { s.changedAt = Date.now(); if (!s.access) { try { localStorage.setItem(SKEY, JSON.stringify(s)); } catch (e) { /* 무시 */ } } }
      if (!quiet && s.access) {
        s.dirty = true;
        try { localStorage.setItem(SKEY, JSON.stringify(s)); } catch (e) { /* 무시 */ }
        clearTimeout(timer);
        tell();
        timer = setTimeout(() => run(() => push()), 700);
      }
      return out;
    };
  });
  // 다른 화면으로 넘어가기 전에 올리지 못한 것은 다음 화면을 열 때 올린다
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && s.access && s.dirty && !s.pending) { clearTimeout(timer); run(() => push()); } });
  setTimeout(() => run(moveBackup), 0);
  if (s.access) setTimeout(() => run(check), 0);
  // 화면을 열어 둔 동안에도 알아서 맞춘다: 1분마다, 창으로 돌아올 때, 인터넷이 다시 이어질 때
  let lastCheck = 0;
  const auto = () => { if (!s.access || document.visibilityState === 'hidden' || Date.now() - lastCheck < 5000) return; lastCheck = Date.now(); run(check); };
  setInterval(auto, 60000); setInterval(() => { if (later && s.access && !editing()) { later = false; run(check); } }, 3000);
  root.addEventListener('pageshow', (e) => { if (e.persisted) { lastCheck = 0; auto(); } });
  document.addEventListener('visibilitychange', auto);
  root.addEventListener('focus', auto);
  root.addEventListener('online', auto);
  // 같은 브라우저의 다른 탭에서 저장하면 이 탭도 그 자료로 바꾼다
  root.addEventListener('storage', (e) => {
    if (e.key === SKEY) { s = read(); changed(); return; }
    if (!e.newValue || !(e.key === DKEY || (LTC.big && LTC.big.news(e.key, e.newValue)))) return;
    const swap = () => {
      if (editing()) { setTimeout(swap, 3000); return; }
      store.load();
      if (LTC.ui) { LTC.ui.renderRail(); LTC.ui.render(); }
    };
    swap();
  });

  LTC.cloud = {
    async delivery(payload) {
      const t = await token();
      if (!t || s.pending || store.data.sample) throw Error('설정에서 로그인과 동기화 상태를 확인하세요. 예시 자료는 발송할 수 없습니다.');
      const r = await call('/functions/v1/payroll-slip', {method:'POST',body:JSON.stringify(payload)}, t);
      if (!r.ok) throw Object.assign(Error(r.body?.error || '로그인 또는 발송 설정을 확인하세요.'), { status: r.status });
      return r.body;
    },
    // 기록에 붙이는 파일(수료증 등)은 서버의 비공개 보관함에, 로그인한 사람의 폴더 아래에 둔다
    files: {
      get on() { return !!s.access && !store.data.sample && !s.expired; },
      async put(path, blob, type) {
        const t = await token(); if (!t) return { fail: true };
        try { const res = await fetch(`${BASE}/storage/v1/object/care-payroll-files/${s.uid}/${path}`, { method: 'POST', headers: { apikey: API_KEY, Authorization: `Bearer ${t}`, 'Content-Type': type || 'application/octet-stream', 'x-upsert': 'true' }, body: blob }); return res.ok ? { ok: true } : { fail: true, status: res.status }; } catch (e) { return { fail: true }; }
      },
      async get(path) {
        const t = await token(); if (!t) return null;
        try { const res = await fetch(`${BASE}/storage/v1/object/authenticated/care-payroll-files/${s.uid}/${path}`, { headers: { apikey: API_KEY, Authorization: `Bearer ${t}` } }); return res.ok ? await res.blob() : null; } catch (e) { return null; }
      },
      async remove(path) {
        const t = await token(); if (!t) return false;
        try { const res = await fetch(`${BASE}/storage/v1/object/care-payroll-files/${s.uid}/${path}`, { method: 'DELETE', headers: { apikey: API_KEY, Authorization: `Bearer ${t}` } }); return res.ok; } catch (e) { return false; }
      },
    },
    // 주간 상태변화 기록은 급여 자료와 따로, 서버의 weekly 칸에만 둔다
    weeklyStore: {
      get on() { return !!s.access && !store.data.sample && !s.expired; },
      async stamp() { const g = await row('weekly_at'); return g.fail ? { fail: true } : { none: !g.row, at: (g.row && g.row.weekly_at) || '' }; },
      async load() { const g = await row('weekly,weekly_at'); if (g.fail) throw Error('서버에서 주간 기록을 불러오지 못했습니다.'); return { none: !g.row, list: (g.row && Array.isArray(g.row.weekly) && g.row.weekly) || [], at: (g.row && g.row.weekly_at) || '' }; },
      // at: 마지막으로 읽은 때. 그사이 다른 기기에서 바뀌었으면 { conflict: true }
      async save(list, at) {
        const t = await token();
        if (!t) return { fail: true };
        const r = await call(`${TABLE}?user_id=eq.${s.uid}&weekly_at=${at ? 'eq.' + encodeURIComponent(at) : 'is.null'}&select=weekly_at`, { method: 'PATCH', body: JSON.stringify({ weekly: list }), headers: { Prefer: 'return=representation' } }, t);
        if (!r.ok || !Array.isArray(r.body)) return { fail: true };
        return r.body.length ? { at: r.body[0].weekly_at || '' } : { conflict: true };
      },
    },
    // 주간 상태변화 기록지 시스템에서 기록을 읽어 온다 (서버가 대신 읽는다)
    async weekly(payload) {
      const t = await token();
      if (!t || store.data.sample) throw Error('설정에서 로그인한 뒤에 가져올 수 있습니다.');
      const r = await call('/functions/v1/weekly-pull', { method: 'POST', body: JSON.stringify(payload) }, t);
      if (!r.ok) throw Object.assign(Error((r.body && r.body.error) || '기록지 시스템에서 가져오지 못했습니다.'), { status: r.status });
      return r.body;
    },
    // 자동작성의 메모 나누기: 이름과 번호를 가린 메모만 보낸다. 지피티 열쇠는 서버에만 있다
    async memo(payload) {
      const t = await token();
      if (!t || store.data.sample) throw Error('설정에서 로그인한 뒤에 쓸 수 있습니다.');
      const r = await call('/functions/v1/care-memo-split', { method: 'POST', body: JSON.stringify(payload) }, t);
      if (!r.ok) throw Object.assign(Error((r.body && r.body.error) || '지피티에 닿지 못했습니다. 잠시 뒤 다시 해 주세요.'), { status: r.status });
      return r.body;
    },
    signIn: (e, p) => run(() => null).then(() => signIn(e, p)),
    signUp,
    signOut,
    saveNow: () => run(() => { delete s.block; return push(); }).then(() => !s.dirty && !lastError),
    useServer: () => run(() => pull()),
    useLocal: () => run(() => { delete s.block; return push(true); }),
    syncNow: () => run(() => { delete s.block; return check(); }).then(() => !s.dirty && !s.pending && !lastError),
    restoreBackup, dropBackup,
    get backup() { const b = mark(); return b && (b.data || b.db) ? { from: b.from, at: b.at, saved: b.saved } : null; },
    onChange: (f) => listeners.push(f),
    get state() { return { on: !!s.access, email: s.email || '', at: s.at || '', dirty: !!s.dirty, pending: !!s.pending, expired: !!s.expired, error: lastError, full: !!s.block, busy: busyNow, step }; },
  };
})(typeof window !== 'undefined' ? window : globalThis);
