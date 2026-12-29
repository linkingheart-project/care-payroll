/* 서버 저장: 로그인하면 자료를 서버(Supabase)에도 저장해 다른 기기에서 이어 쓴다.
   자료는 계속 이 브라우저에도 저장하므로 인터넷이 끊겨도 쓸 수 있고, 다시 이어지면 서버에 올린다.
   아래 주소와 키는 공개해도 되는 값이다. 서버의 자료는 로그인한 본인만 읽고 쓸 수 있게 잠겨 있다. */
(function (root) {
  const LTC = root.LTC, store = LTC.store;
  if (typeof document === 'undefined' || typeof fetch !== 'function') return;
  const BASE = 'https://kcoqugnxunsfjfcrronp.supabase.co', API_KEY = 'sb_publishable_yO3tJ_jJWJDmu7Hzz7VWvQ_RyDSmszs';
  const TABLE = '/rest/v1/care_payroll_data', SKEY = 'ltc-pay.cloud', BKEY = 'ltc-pay.cloud.backup', DKEY = 'ltc-pay.v1';
  const read = () => { try { return JSON.parse(localStorage.getItem(SKEY)) || {}; } catch (e) { return {}; } };
  const write = () => { try { localStorage.setItem(SKEY, JSON.stringify(s)); } catch (e) { /* 무시 */ } changed(); };
  let s = read(), quiet = false, timer = null, busy = null, lastError = '';
  const listeners = [];
  const changed = () => listeners.forEach((f) => { try { f(); } catch (e) { /* 무시 */ } });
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
  // 로그인 표가 곧 끝나면 새로 받는다. 다시 받지 못하면 로그인을 다시 해야 한다
  async function token() {
    if (!s.access) return null;
    if (s.exp - Date.now() > 60000) return s.access;
    const r = await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: JSON.stringify({ refresh_token: s.refresh }) });
    if (r.ok && r.body && r.body.access_token) { keep(r.body); return s.access; }
    if (r.status >= 400 && r.status < 500) { s = { email: s.email, expired: true }; write(); say('서버 로그인이 끝났습니다. 설정·백업에서 다시 로그인하세요.'); }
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
  function apply(found) {
    quiet = true;
    try { store.replaceAll(found.data); } finally { quiet = false; }
    s.at = found.updated_at; s.dirty = false; s.pending = false; write();
    if (LTC.ui) { LTC.ui.renderRail(); LTC.ui.render(); }
  }
  // 이 기기 자료를 서버에 올린다. force가 아니면 서버 자료가 그사이 바뀌지 않았을 때만 올린다
  async function push(force) {
    if (!s.access || (s.pending && !force) || store.data.sample || store.data.loadError) return false;
    const t = await token();
    if (!t) return false;
    const body = JSON.stringify({ data: plain() });
    let r;
    if (s.at && !force) {
      r = await call(`${TABLE}?user_id=eq.${s.uid}&updated_at=eq.${encodeURIComponent(s.at)}&select=updated_at`, { method: 'PATCH', body, headers: { Prefer: 'return=representation' } }, t);
      if (r.ok && Array.isArray(r.body) && !r.body.length) { await settle(); return false; }
    } else {
      r = await call(`${TABLE}?on_conflict=user_id&select=updated_at`, { method: 'POST', body, headers: { Prefer: 'resolution=merge-duplicates,return=representation' } }, t);
    }
    if (!r.ok || !Array.isArray(r.body) || !r.body[0]) { lastError = message(r); changed(); return false; }
    lastError = ''; s.at = r.body[0].updated_at; s.dirty = false; s.pending = false; write();
    return true;
  }
  /* ---------- 자동으로 맞추기 ---------- */

  // 덮인 쪽 자료는 이 브라우저에 한 벌 남겨 둔다. 남기지 못하면(저장 공간 부족) 덮지 않는다
  function keepBackup(from, data, at) {
    try { localStorage.setItem(BKEY, LTC.pack.enc(JSON.stringify({ from, at: at || new Date().toISOString(), saved: new Date().toISOString(), data }))); return true; } catch (e) { return false; }
  }
  const readBackup = () => { try { return JSON.parse(LTC.pack.dec(localStorage.getItem(BKEY))); } catch (e) { return null; } };
  // 창을 열어 고치는 중이거나 글자를 넣는 중이면 화면을 갈아 끼우지 않는다
  function editing() {
    if (document.querySelector('dialog[open]')) return true;
    const a = document.activeElement;
    return !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type !== 'checkbox' && a.type !== 'search';
  }
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(JSON.parse(JSON.stringify(b)));
  /* 서버와 이 기기의 자료가 둘 다 바뀌었을 때: 더 나중에 고친 쪽으로 맞추고, 덮인 쪽은 보관한다.
     고친 때를 모르는 예전 상태에서는 올리지 못한 변경이 있는 이 기기를 쓴다 */
  async function settle() {
    const got = await row('data,updated_at');
    if (got.fail) return false;
    if (!got.row) { s.at = null; s.pending = false; write(); return hasData(store.data) ? push(true) : true; }
    const found = got.row;
    if (same(found.data, plain())) { s.at = found.updated_at; s.dirty = false; s.pending = false; write(); return true; }
    const serverAt = Date.parse(found.updated_at) || 0;
    const mine = hasData(store.data) && (s.changedAt ? s.changedAt > serverAt : !!(s.dirty || s.pending));
    if (mine) {
      if (!keepBackup('server', found.data, found.updated_at)) { s.pending = true; write(); return false; }
      s.pending = false; s.at = found.updated_at; write();
      const ok = await push(true);
      if (ok) say('다른 기기에서 저장한 자료가 있었습니다. 더 나중에 고친 이 기기 자료로 맞췄습니다. 덮인 자료는 설정·백업에서 되살릴 수 있습니다.');
      return ok;
    }
    if (editing()) return false; // 고치던 일이 끝난 뒤 다음 확인 때 맞춘다
    if (hasData(store.data) && !keepBackup('local', plain(), s.changedAt ? new Date(s.changedAt).toISOString() : '')) { s.pending = true; write(); return false; }
    const had = hasData(store.data);
    apply(found);
    if (had) say('다른 기기에서 더 나중에 저장한 자료로 맞췄습니다. 이 기기에 있던 자료는 설정·백업에서 되살릴 수 있습니다.');
    return true;
  }
  // 보관한 자료를 되살린다. 지금 자료는 그 자리에 다시 보관해서 한 번 더 되돌릴 수 있다
  function restoreBackup() {
    const b = readBackup();
    if (!b || !b.data) return false;
    const now = plain();
    store.replaceAll(b.data);
    keepBackup(b.from === 'server' ? 'local' : 'server', now, new Date().toISOString());
    if (LTC.ui) { LTC.ui.renderRail(); LTC.ui.render(); }
    changed();
    return true;
  }
  const dropBackup = () => { try { localStorage.removeItem(BKEY); } catch (e) { /* 무시 */ } changed(); };

  async function pull() {
    const got = await row('data,updated_at');
    if (got.fail) return false;
    if (!got.row) { say('서버에 저장된 자료가 없습니다.'); return false; }
    apply(got.row);
    return true;
  }
  // 로그인한 바로 뒤: 한쪽에만 자료가 있으면 그쪽을 쓰고, 둘 다 있고 서로 다르면 고르게 한다
  async function firstSync() {
    const got = await row('data,updated_at');
    if (got.fail) return;
    const mine = hasData(store.data);
    if (!got.row) { s.at = null; write(); if (mine) await push(true); return; }
    if (!mine) { apply(got.row); return; }
    if (JSON.stringify(got.row.data) === JSON.stringify(JSON.parse(JSON.stringify(plain())))) { s.at = got.row.updated_at; s.dirty = false; write(); return; }
    await settle();
  }
  // 화면을 열 때: 다른 기기에서 저장한 것이 있으면 불러오고, 올리지 못한 것이 있으면 올린다
  async function check() {
    if (!s.access) return;
    if (s.pending) { await settle(); return; } // 예전에 고르기를 기다리던 상태도 알아서 맞춘다
    const got = await row('updated_at');
    if (got.fail) return;
    if (!got.row) { if (hasData(store.data)) await push(true); return; }
    if (got.row.updated_at !== s.at) {
      if (s.dirty) { await settle(); return; }
      if (editing()) return; // 고치던 일이 끝난 뒤 다음 확인 때 불러온다
      if (await pull()) say('다른 기기에서 저장한 자료를 불러왔습니다.');
      return;
    }
    if (s.dirty) await push();
  }
  const run = (job) => { busy = (busy || Promise.resolve()).then(job).catch(() => { lastError = '서버에 닿지 못했습니다. 인터넷을 확인하세요. 자료는 이 기기에 저장되어 있습니다.'; changed(); }); return busy; };

  async function signIn(email, password) {
    const r = await call('/auth/v1/token?grant_type=password', { method: 'POST', body: JSON.stringify({ email, password }) });
    if (!r.ok || !r.body || !r.body.access_token) return message(r);
    s = { changedAt: s.changedAt }; keep(r.body, email);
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
    s = {}; write();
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
        timer = setTimeout(() => run(() => push()), 1500);
      }
      return out;
    };
  });
  // 다른 화면으로 넘어가기 전에 올리지 못한 것은 다음 화면을 열 때 올린다
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && s.access && s.dirty && !s.pending) { clearTimeout(timer); run(() => push()); } });
  if (s.access) setTimeout(() => run(check), 0);
  // 화면을 열어 둔 동안에도 알아서 맞춘다: 1분마다, 창으로 돌아올 때, 인터넷이 다시 이어질 때
  let lastCheck = 0;
  const auto = () => { if (!s.access || document.visibilityState === 'hidden' || Date.now() - lastCheck < 5000) return; lastCheck = Date.now(); run(check); };
  setInterval(auto, 60000);
  document.addEventListener('visibilitychange', auto);
  root.addEventListener('focus', auto);
  root.addEventListener('online', auto);
  // 같은 브라우저의 다른 탭에서 저장하면 이 탭도 그 자료로 바꾼다
  root.addEventListener('storage', (e) => {
    if (e.key === SKEY) { s = read(); changed(); return; }
    if (e.key !== DKEY || !e.newValue) return;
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
    signIn: (e, p) => run(() => null).then(() => signIn(e, p)),
    signUp,
    signOut,
    saveNow: () => run(() => push()).then(() => !s.dirty && !lastError),
    useServer: () => run(pull),
    useLocal: () => run(() => push(true)),
    syncNow: () => run(check).then(() => !s.dirty && !s.pending && !lastError),
    restoreBackup, dropBackup,
    get backup() { const b = readBackup(); return b && b.data ? { from: b.from, at: b.at, saved: b.saved } : null; },
    onChange: (f) => listeners.push(f),
    get state() { return { on: !!s.access, email: s.email || '', at: s.at || '', dirty: !!s.dirty, pending: !!s.pending, expired: !!s.expired, error: lastError }; },
  };
})(typeof window !== 'undefined' ? window : globalThis);
