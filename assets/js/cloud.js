/* 서버 저장: 로그인하면 자료를 서버(Supabase)에도 저장해 다른 기기에서 이어 쓴다.
   자료는 계속 이 브라우저에도 저장하므로 인터넷이 끊겨도 쓸 수 있고, 다시 이어지면 서버에 올린다.
   아래 주소와 키는 공개해도 되는 값이다. 서버의 자료는 로그인한 본인만 읽고 쓸 수 있게 잠겨 있다. */
(function (root) {
  const LTC = root.LTC, store = LTC.store;
  if (typeof document === 'undefined' || typeof fetch !== 'function') return;
  const BASE = 'https://kcoqugnxunsfjfcrronp.supabase.co', API_KEY = 'sb_publishable_yO3tJ_jJWJDmu7Hzz7VWvQ_RyDSmszs';
  const TABLE = '/rest/v1/care_payroll_data', SKEY = 'ltc-pay.cloud';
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
      if (r.ok && Array.isArray(r.body) && !r.body.length) { s.pending = true; write(); say('다른 기기에서 저장한 자료가 있어 서버 저장을 멈췄습니다. 설정·백업에서 어느 자료를 쓸지 골라 주세요.'); return false; }
    } else {
      r = await call(`${TABLE}?on_conflict=user_id&select=updated_at`, { method: 'POST', body, headers: { Prefer: 'resolution=merge-duplicates,return=representation' } }, t);
    }
    if (!r.ok || !Array.isArray(r.body) || !r.body[0]) { lastError = message(r); changed(); return false; }
    lastError = ''; s.at = r.body[0].updated_at; s.dirty = false; s.pending = false; write();
    return true;
  }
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
    s.pending = true; write();
  }
  // 화면을 열 때: 다른 기기에서 저장한 것이 있으면 불러오고, 올리지 못한 것이 있으면 올린다
  async function check() {
    if (!s.access || s.pending) return;
    const got = await row('updated_at');
    if (got.fail) return;
    if (!got.row) { if (hasData(store.data)) await push(true); return; }
    if (got.row.updated_at !== s.at) {
      if (s.dirty) { s.pending = true; write(); say('다른 기기에서 저장한 자료가 있어 서버 저장을 멈췄습니다. 설정·백업에서 어느 자료를 쓸지 골라 주세요.'); return; }
      if (await pull()) say('다른 기기에서 저장한 자료를 불러왔습니다.');
      return;
    }
    if (s.dirty) await push();
  }
  const run = (job) => { busy = (busy || Promise.resolve()).then(job).catch(() => { lastError = '서버에 닿지 못했습니다. 인터넷을 확인하세요. 자료는 이 기기에 저장되어 있습니다.'; changed(); }); return busy; };

  async function signIn(email, password) {
    const r = await call('/auth/v1/token?grant_type=password', { method: 'POST', body: JSON.stringify({ email, password }) });
    if (!r.ok || !r.body || !r.body.access_token) return message(r);
    s = {}; keep(r.body, email);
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

  LTC.cloud = {
    async delivery(payload) {
      const t = await token();
      if (!t || s.pending || store.data.sample) throw Error('설정에서 로그인과 동기화 상태를 확인하세요. 예시 자료는 발송할 수 없습니다.');
      const r = await call('/functions/v1/payroll-slip', {method:'POST',body:JSON.stringify(payload)}, t);
      if (!r.ok) throw Object.assign(Error(r.body?.error || '로그인 또는 발송 설정을 확인하세요.'), { status: r.status });
      return r.body;
    },
    signIn: (e, p) => run(() => null).then(() => signIn(e, p)),
    signUp,
    signOut,
    saveNow: () => run(() => push()).then(() => !s.dirty && !lastError),
    useServer: () => run(pull),
    useLocal: () => run(() => push(true)),
    onChange: (f) => listeners.push(f),
    get state() { return { on: !!s.access, email: s.email || '', at: s.at || '', dirty: !!s.dirty, pending: !!s.pending, expired: !!s.expired, error: lastError }; },
  };
})(typeof window !== 'undefined' ? window : globalThis);
