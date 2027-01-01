/* 서버 저장: 로그인하면 자료를 서버(Supabase)에도 저장해 다른 기기에서 이어 쓴다.
   고칠 때마다 고친 부분만 서버에 올리고(sync.js), 서버가 합친다. 두 기기가 서로 다른 것을 고치면 둘 다 남는다.
   이 브라우저의 것은 빨리 열려고 둔 사본이다. 올리지 못한 것이 있으면 왼쪽 아래에 빨갛게 알리고 다시 올린다.
   아래 주소와 키는 공개해도 되는 값이다. 서버의 자료는 로그인한 본인만 읽고 쓸 수 있게 잠겨 있다. */
(function (root) {
  const LTC = root.LTC, store = LTC.store;
  if (typeof document === 'undefined' || typeof fetch !== 'function') return;
  const BASE = 'https://kcoqugnxunsfjfcrronp.supabase.co', API_KEY = 'sb_publishable_yO3tJ_jJWJDmu7Hzz7VWvQ_RyDSmszs';
  const TABLE = '/rest/v1/care_payroll_data', SKEY = LTC.big ? LTC.big.SKEY : 'ltc-pay.cloud2', BKEY = 'ltc-pay.cloud.backup', DKEY = LTC.big ? LTC.big.KEY : 'ltc-pay.v2', HKEY = 'ltc-pay.cloud.base', WKEY = 'ltc-pay.cloud.who', S = LTC.sync;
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
  // 직원 계정이면 그 직원에게 보이는 것만 다룬다(화면이 기본값으로 채운 안 보이는 칸은 올리지 않는다)
  const seen = (d) => (s.member ? LTC.roles.view(d, s.member.perm) : d);
  const plain = () => { const { loadError, ...rest } = store.data; return seen(rest); };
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
    if ([400, 401, 403].includes(r.status)) { s = Object.assign({ email: s.email, expired: true, stay: !!s.stay, hold: !!s.pending }, s.member ? { member: s.member, at: s.at, dirty: s.dirty } : {}, unsent()); write(); say('서버 로그인이 끝났습니다. 설정·백업에서 다시 로그인하세요.'); }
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

  /* ---------- 직원 계정 ----------
     직원은 표를 직접 읽지 않는다. 서버가 권한에 맞는 것만 추려 주고(open), 고친 것도 서버가 권한을 보고 받는다(save) */
  const rpc = (name, body, t) => call(`/rest/v1/rpc/care_payroll_${name}`, { method: 'POST', body: JSON.stringify(body) }, t);
  const who = () => { try { return localStorage.getItem(WKEY) || ''; } catch (e) { return ''; } };
  // 이 컴퓨터에 받아 둔 자료를 모두 지운다: 저장 칸, 큰 저장소의 기록, 보관한 지난 달, 주간 기록 사본, 덮인 쪽 사본
  async function wipe() {
    quiet = true; try { store.reset(); } finally { quiet = false; } mem = null; [HKEY, BKEY].forEach((k) => { try { localStorage.removeItem(k); } catch (e) { /* 무시 */ } });
    await Promise.all([LTC.big && LTC.big.clear && LTC.big.clear(), LTC.arch && LTC.arch.clear(), root.indexedDB && box.drop(), root.indexedDB && new Promise((ok) => { try { const q = root.indexedDB.open('ltc-pay-weekly', 1); q.onupgradeneeded = () => q.result.createObjectStore('kv'); q.onerror = q.onblocked = ok; q.onsuccess = () => { try { const x = q.result.transaction('kv', 'readwrite'); x.objectStore('kv').clear(); x.oncomplete = x.onerror = x.onabort = () => { q.result.close(); ok(); }; } catch (e) { q.result.close(); ok(); } }; setTimeout(ok, 5000); } catch (e) { ok(); } })].map((x) => Promise.resolve(x).catch(() => 0)));
  }
  const redraw = () => { if (LTC.ui) { LTC.ui.renderRail(); LTC.ui.render(); } };
  async function leave() { s = { email: s.email }; lastError = ''; await wipe(); write(); say('이 계정은 쓸 수 없게 되었습니다. 기관 대표에게 물어보세요.'); redraw(); }
  // moved: 대표가 권한을 바꿨다. 새 권한의 자료를 다시 받을 때까지는 아무것도 올리지 않는다
  function perms(b) { const m = s.member; if (S.text(b.perm) !== S.text(m.perm) || b.name !== m.name) { s.member = Object.assign({}, m, { name: b.name, perm: b.perm, moved: m.moved || S.text(b.perm) !== S.text(m.perm) }); write(); } }
  async function open(p) {
    const t = await token(); if (!t) return { fail: true };
    const r = await rpc('open', p, t); if (!r.ok || !r.body) return { fail: true, r };
    if (r.body.off) { await leave(); return { fail: true }; } if (r.body.perm) perms(r.body); return { row: r.body };
  }

  async function row(select) {
    const t = await token();
    if (!t) return { fail: true };
    const r = await call(`${TABLE}?select=${select}`, { method: 'GET' }, t);
    if (!r.ok || !Array.isArray(r.body)) return { fail: true, r };
    if (!r.body[0] && levelOf(t) !== 'aal2') {   // 다른 컴퓨터에서 2단계 인증을 켰으면 여기서는 아무것도 보이지 않는다. 자료가 없는 것으로 보지 않는다
      const u = await call('/auth/v1/user', { method: 'GET' }, t); if (!u.ok) return { fail: true, r: u };
      if (verified(u.body).length) { s = Object.assign({ email: s.email, expired: true, stay: !!s.stay, hold: !!s.pending }, unsent()); write(); say('2단계 인증이 켜졌습니다. 다시 로그인하고 번호를 넣어 주세요.'); changed(); return { fail: true }; }
    }
    return { row: r.body[0] || null };
  }
  /* ---------- 나눠 담기 ----------
     상담·평가·일지 기록(notes, snotes)은 서버의 care_payroll_recs 표에 한 건씩, 나머지는 main 칸에 둔다. 기록 하나를 고치면 그 한 줄만 바뀐다.
     아직 옮기지 않은 자료는 예전처럼 data 칸을 쓴다(s.split이 없을 때). 옮겼는지는 main_at이 있는지로 안다 */
  const KEPT = ['notes', 'snotes'], RECS = 'care_payroll_recs', PAGE = 500;
  const col = () => (s.split ? { at: 'main_at', patch: 'mpatch', data: 'main' } : { at: 'updated_at', patch: 'patch', data: 'data' });
  // 옮긴 뒤인지 본다. 아직이면 새 길이 열려 있는지까지 함께 두드려 본다
  async function where() {
    if (s.split || !s.access || s.member) return;
    const got = await row(`main_at,ids,${RECS}(box,id)&${RECS}.at=gt.2000-01-01&${RECS}.order=box,id&${RECS}.limit=1&${RECS}.offset=0`);
    if (!got.fail && (!got.row || got.row.main_at)) { s.split = true; write(); }
  }
  async function stamp() { if (s.member) { const g = await open({ p_at: s.at || '2000-01-01T00:00:00Z' }); return g.fail ? g : { row: { updated_at: s.member.moved ? '*' : g.row.at } }; } await where(); const c = col(), got = await row(c.at); return got.fail || !got.row ? got : { row: { updated_at: got.row[c.at] } }; }
  /* 서버 자료 한 벌. 나눠 담은 것은 차례(ids)와 마지막으로 맞춘 뒤 바뀐 기록만 받고, 나머지는 이 컴퓨터에 있는 같은 기록을 쓴다.
     읽는 사이에 다른 기기가 저장해 빠진 것이 있으면 처음부터 다시 읽는다 */
  async function whole() {
    await where();
    if (!s.split && !s.member) return row('data,updated_at');
    const mem_ = !!s.member;
    for (let turn = 0; turn < 3; turn += 1) {
      const got = mem_ ? await open({}) : await row('main,main_at,ids'); if (got.fail || !got.row) return got;
      const head = got.row, data = mem_ ? head.data : head.main, at = mem_ ? head.at : head.main_at, base = baseOf(s.at), have = {}; let known = 0, total = 0;
      if (!data || !at) return { fail: true };
      KEPT.forEach((b) => {
        const ids = (head.ids || {})[b], m = have[b] = new Map(); if (!ids) return; total += ids.length;
        const was = base && base[b] && base[b].t === 'l' ? new Map(base[b].v) : null, mine = store.data[b];
        if (was && Array.isArray(mine)) { S.clean(mine).forEach((x) => { if (x && was.has(x.id) && was.get(x.id) === S.hash(x)) m.set(x.id, x); }); known += m.size; }
      });
      const upto = `${RECS}.at=lte.${encodeURIComponent(at)}`, take = (l) => l.forEach((x) => { if (have[x.box]) have[x.box].set(x.id, x.rec); });
      for (let n = 0; total; n += PAGE) {
        const g = mem_ ? await open({ p_to: at, p_since: known ? s.at : null, p_page: n / PAGE }) : await row(`${RECS}(box,id,rec)&${upto}${known ? `&${RECS}.at=gt.${encodeURIComponent(s.at)}` : ''}&${RECS}.order=box,id&${RECS}.limit=${PAGE}&${RECS}.offset=${n}`);
        const l = g.row && g.row[mem_ ? 'recs' : RECS]; if (g.fail || !Array.isArray(l)) return { fail: true, r: g.r }; take(l); if (l.length < PAGE) break;
      }
      const lack = () => KEPT.flatMap((b) => ((head.ids || {})[b] || []).filter((id) => !have[b].has(id)).map((id) => [b, id]));
      for (let left = known ? lack() : [], i = 0; i < left.length; i += 60) {
        const g = mem_ ? await open({ p_to: at, p_ids: left.slice(i, i + 60).map((x) => x[1]) }) : await row(`${RECS}(box,id,rec)&${upto}&${RECS}.id=in.(${left.slice(i, i + 60).map((x) => encodeURIComponent(JSON.stringify(x[1]))).join(',')})`);
        const l = g.row && g.row[mem_ ? 'recs' : RECS]; if (g.fail || !Array.isArray(l)) return { fail: true, r: g.r }; take(l);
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
  function keepBase(at, data, mark) { const h = mark || S.digest(seen(norm(data))); mem = { at, h }; try { localStorage.setItem(HKEY, LTC.pack.enc(JSON.stringify(mem))); } catch (e) { try { localStorage.removeItem(HKEY); } catch (x) { /* 무시 */ } } return h; }
  let mem = null, full = '', emptyTry = false, later = false;
  function baseOf(at) {
    if (!at) return null;
    if (!mem || mem.at !== at) { try { mem = JSON.parse(LTC.pack.dec(localStorage.getItem(HKEY))); } catch (e) { mem = null; } }
    return mem && mem.at === at && mem.h ? mem.h : null;
  }
  // 이 기기의 자료를 바꾼다. 브라우저에 담지 못하면 바꾸지 않은 것으로 본다
  let folded = 0; // 합친 수급자를 다시 모은 수. 있으면 서버에도 올린다
  function swap(data) {
    const old = store.data, next = S.clean(data); let ok = false; quiet = true; folded = s.member ? 0 : S.fold(next);
    try { ok = store.replaceAll(next) !== false; if (!ok) store.replaceAll(old); } finally { quiet = false; }
    if (!ok) { lastError = '이 컴퓨터의 브라우저 저장 공간이 가득 차 서버 자료를 불러오지 못했습니다.'; changed(); }
    return ok;
  }
  function apply(found) {
    if (!swap(found.data)) { full = found.updated_at; return false; }
    full = '';
    keepBase(found.updated_at, found.data); lastError = '';
    s.at = found.updated_at; s.dirty = folded > 0; if (folded) s.changedAt = Date.now(); s.pending = false; delete s.stale; if (s.member) { s.member = Object.assign({}, s.member); delete s.member.moved; } write();
    redraw();
    return true;
  }
  const fail = (text) => { lastError = s.expired ? '' : text; changed(); return false; };
  // 서버가 올린 것을 받지 않았을 때. 크기 한도 때문이면 그때를 적어 두고 까닭을 알린다
  const refuse = (r) => { const b = r.body || {}; if (!(b.code === '23514' && /_size/.test(b.message || ''))) return fail(message(r)); s.block = Date.now(); write(); return fail(BIG); };
  // 고친 부분을 서버에 올린다. force면 서버 자료를 이 기기 자료와 똑같게 만든다
  async function push(force) {
    if (s.member && s.access && (force || s.member.moved)) return settle();
    if (store.lost && s.access) return regain();
    if (!s.access || (s.pending && !force) || store.data.sample || store.data.loadError) return false;
    if (s.block && Date.now() - s.block < REST) { fail(BIG); tell(); return false; }
    const t = await token();
    if (!t) return s.access ? fail('서버 로그인을 확인하지 못했습니다. 1분마다 다시 해 봅니다.') : false;
    busyNow = true; tell();
    try {
      await where();
      const doc = S.clean(plain()), when = s.changedAt, c = s.member ? { at: 'at' } : col(), saved = (x) => x.body[0][c.at];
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
        if (s.member && s.member.moved) return settle();
        at = got.row.updated_at; base = keepBase(at, got.row.data);
      }
      // 이 기기의 자료가 비어 있으면(브라우저 자료가 지워진 때) 서버 자료를 지우지 않는다
      if (!force && !hasData(doc) && ['staff', 'clients'].some((k) => base[k] && base[k].t === 'l')) return fail('이 컴퓨터의 자료가 비어 있어 서버에 올리지 않았습니다. 설정·백업에서 서버 자료 불러오기를 눌러 주세요.');
      // 화면이 기본값으로 채운 빈 묶음은 직원이 고친 것이 아니다
      const diff = () => { const p = S.diff(base, doc); if (!p || !s.member) return p; Object.keys(p.keys).forEach((k) => { if (/^(\[\]|\{\}|null|"")$/.test(JSON.stringify(p.keys[k]))) delete p.keys[k]; }); return S.units(p).length || Object.keys(p.lists).length ? p : null; };
      // 한 묶음을 올린다 → 서버 답. 직원 계정은 서버 기능을 거치고, 권한이 없어 받지 않은 수(no)를 함께 받는다
      let no = 0; const send = async (part, t_) => {
        if (!s.member) return call(`${TABLE}?user_id=eq.${s.uid}&${c.at}=eq.${encodeURIComponent(at)}&select=${c.at}`, { method: 'PATCH', body: JSON.stringify({ [c.patch]: part }), headers: { Prefer: 'return=representation' } }, t_);
        const x = await rpc('save', { p_at: at, p_patch: part, p_perm: s.member.perm }, t_), b = x.body || {}; if (!x.ok) return x; if (b.off) { await leave(); return { gone: true }; } if (b.moved) { s.member = Object.assign({}, s.member, { moved: true }); write(); return { ok: true, body: [] }; } no += b.no || 0; return { ok: true, body: b.conflict ? [] : [{ [c.at]: b.at }] };
      };
      const end = (at2, doc2) => { done(at2, doc2, when); if (no) { s.stale = true; write(); say(`고칠 권한이 없는 것은 저장하지 않았습니다(${no}곳).`); later = true; } return true; };
      let patch = diff();
      if (!patch) return done(at, null, when);
      const at_ = (n) => { step = { n, of: n + Math.max(0, Math.ceil(JSON.stringify(patch).length / PIECE) - 1) }; tell(); }; let turn = 1; at_(turn);
      // 한꺼번에 많이 넣었을 때는 서버가 버겁지 않게 나눠 올린다. 중간에 끊겨도 올린 데까지는 남고 다음에 이어서 올린다
      for (let part = S.piece(patch, PIECE); part; part = S.piece(patch, PIECE)) {
        r = await send(part, await token() || t); if (r.gone) return false;
        if (!r.ok || !Array.isArray(r.body)) return refuse(r);
        if (!r.body.length) { if (force) return fail('다른 기기에서 함께 저장하고 있습니다. 1분마다 다시 올립니다.'); return await join(); }
        at = saved(r); base = keepBase(at, null, S.advance(base, part)); s.at = at; write(); tell();
        patch = diff(); if (!patch) return end(at, null);
        turn += 1; at_(turn);
        await new Promise((ok) => setTimeout(ok, 400));
      }
      r = await send(patch, t); if (r.gone) return false;
      if (!r.ok || !Array.isArray(r.body)) return refuse(r);
      if (!r.body.length) { if (force) return fail('다른 기기에서 함께 저장하고 있습니다. 1분마다 다시 올립니다.'); return await join(); }
      return end(saved(r), doc);
    } finally { busyNow = false; step = null; tell(); }
  }
  // 올리는 사이에 또 고쳤으면 아직 다 올린 것이 아니다
  function done(at, doc, when) { if (doc) keepBase(at, doc); lastError = ''; s.at = at; s.dirty = s.changedAt !== when; s.pending = false; delete s.block; write(); return true; }
  // 다른 기기가 먼저 저장했을 때: 서버 자료에 이 기기에서 고친 것만 얹는다. 같은 것을 서로 다르게 고쳤으면 더 나중에 고친 쪽을 쓰고 다른 쪽은 보관한다
  let turns = 0;
  async function join() {
    if (s.member && s.member.moved) return settle();
    if (store.lost) return regain();
    const got = await whole();
    if (got.fail) return fail(got.r ? message(got.r) : DOWN);
    if (s.member && s.member.moved) return settle();
    const base = baseOf(s.at);
    if (!got.row || !base) return settle();
    if (editing()) return fail('다른 기기에서 저장한 것이 있습니다. 열어 둔 창을 닫으면 합쳐서 올립니다.');
    let mine = S.diff(base, plain()); const theirs = S.diff(base, norm(got.row.data)), kept = S.giveWay(mine, theirs); if (S.none(mine)) mine = null; const n = S.clash(mine, theirs);
    let data = mine ? S.merge(got.row.data, mine) : got.row.data;
    if (kept && !n && !s.member) { const was = s.changedAt; if (!await keepBackup('local', plain(), new Date(s.changedAt || Date.now()).toISOString())) { s.pending = true; write(); return false; } if (s.changedAt !== was || editing()) return fail('다른 기기에서 저장한 것이 있습니다. 고치던 것이 끝나면 합쳐서 올립니다.'); }
    if (n) {
      const late = (s.changedAt || 0) > (Date.parse(got.row.updated_at) || 0);
      if (!late && theirs) data = S.merge(data, theirs);
      const was = s.changedAt; if (!s.member && !await keepBackup(late ? 'server' : 'local', late ? got.row.data : plain(), late ? got.row.updated_at : new Date(s.changedAt || Date.now()).toISOString())) { s.pending = true; write(); return false; }
      if (s.changedAt !== was || editing()) return fail('다른 기기에서 저장한 것이 있습니다. 고치던 것이 끝나면 합쳐서 올립니다.'); // 사본을 두는 사이에 고친 것이 있으면 다음에 다시 합친다
    }
    if (!swap(data)) return false;
    keepBase(got.row.updated_at, got.row.data); s.at = got.row.updated_at; const more = !!mine || folded > 0; s.dirty = more; write();
    if (LTC.ui) { LTC.ui.renderRail(); LTC.ui.render(); }
    say(n ? `다른 기기에서 고친 것과 합쳤습니다. 같은 것을 고친 ${n}곳은 더 나중에 고친 쪽으로 맞췄${s.member ? '습니다' : '고, 다른 쪽은 설정·백업에서 되살릴 수 있습니다'}.` : `다른 기기에서 저장한 것과 합쳤습니다.${kept ? ` 그쪽에서 지운 ${kept}건은 지운 대로 두었습니다.` : ''}`);
    if (!more) return true;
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
  const same = (a, b) => S.text(seen(S.clean(store.normalize(S.clean(a))))) === S.text(S.clean(b));
  /* 서버와 이 기기의 자료가 둘 다 바뀌었을 때: 더 나중에 고친 쪽으로 맞추고, 덮인 쪽은 보관한다.
     고친 때를 모르는 예전 상태에서는 올리지 못한 변경이 있는 이 기기를 쓴다 */
  async function settle() {
    if (s.member) {   // 직원 계정: 서버의 것으로 맞춘다. 창을 열어 고치는 중이면 닫을 때까지 기다린다
      if (editing()) { later = true; return fail('바뀐 자료가 있습니다. 열어 둔 창을 닫으면 다시 불러옵니다.'); }
      const g = await whole(); if (g.fail) return s.access ? fail(g.r ? message(g.r) : DOWN) : false; if (editing()) { later = true; return false; }
      const lost_ = s.dirty, ok = apply(g.row); if (ok && lost_) say('권한이나 자료가 바뀌어 방금 고친 것은 저장하지 못했습니다. 다시 확인해 주세요.'); return ok;
    }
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
      const own = S.clean(plain()); if (S.fold(own, found.data) && !swap(own)) return false; // 합친 수급자가 예전 자료 때문에 다시 둘이 되지 않게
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
    if (s.member && !LTC.big.dead) return settle();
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
  const dropBackup = () => { if (s.access && !s.member) LTC.cloud.files.remove(KEPT_AT); try { localStorage.removeItem(BKEY); } catch (e) { /* 무시 */ } changed(); return box.drop(); };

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
    if (s.member) { if (s.dirty && baseOf(s.at)) await check(); else await settle(); return; }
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
    if (!s.access) return; if (LTC.winmove && LTC.winmove.busy()) { later = true; return; } // 새 창으로 옮기는 동안은 자료를 바꾸지 않고, 끝난 뒤에 맞춘다
    if (store.lost) { await regain(); return; }
    if (s.stale && !s.dirty) { if (editing()) { later = true; return; } await pull(true); return; } // 받지 않은 것이 있으면 서버의 값으로 되돌린다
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
  /* 접근 기록: 접속, 백업 파일 받기, 붙인 파일 내려받기를 서버에 남긴다. 같은 것은 한 시간에 한 번만 보낸다. 남기지 못해도 하던 일은 그대로 된다 */
  const device = () => { const u = (root.navigator && root.navigator.userAgent) || '', o = /Android/.test(u) ? '안드로이드' : /iPhone|iPad/.test(u) ? '아이폰' : /Windows/.test(u) ? '윈도우' : /Mac OS/.test(u) ? '맥' : '그 밖의 기기', b = /Edg\//.test(u) ? '엣지' : /SamsungBrowser/.test(u) ? '삼성 인터넷' : /Whale/.test(u) ? '웨일' : /Chrome|CriOS/.test(u) ? '크롬' : /Firefox/.test(u) ? '파이어폭스' : /Safari/.test(u) ? '사파리' : '그 밖의 브라우저'; return `${o} ${b}`; };
  const NKEY = 'ltc-pay.cloud.noted';
  async function jot(act, what) {
    try { const now = Date.now(), k = `${act}/${what}`, l = Object.fromEntries(Object.entries(JSON.parse(localStorage.getItem(NKEY)) || {}).filter(([, t]) => now - t < 3600000)); if (l[k] || !s.access || store.data.sample) return; const t = await token(); if (!t) return; l[k] = now; localStorage.setItem(NKEY, JSON.stringify(l)); await rpc('me', { p_act: act, p_what: what }, t); } catch (e) { /* 무시 */ }
  }
  // 서버에 닿지 못하면 1분을 기다리지 않고 3초, 10초, 30초 뒤에 다시 해 본다(컴퓨터를 막 켠 때)
  let tries = 0; const again = () => { if (!lastError || !s.access) { tries = 0; return; } if (lastError !== DOWN || tries >= 3) return; setTimeout(() => { if (lastError === DOWN && s.access) run(check); }, [3000, 10000, 30000][tries]); tries += 1; };
  const run = (job) => { busy = (busy || Promise.resolve()).then(job).catch(() => { lastError = DOWN; busyNow = false; step = null; changed(); tell(); }).then((x) => { again(); return x; }); return busy; };

  // ok: 이 컴퓨터에 남은 다른 계정의 자료를 지워도 되는지 물어본 뒤
  const CREW = '/functions/v1/care-payroll-member';   // 직원 로그인과 비밀번호는 서버 기능이 확인한다
  async function signIn(name, password, ok, stay) {
    const email = LTC.roles ? LTC.roles.mailOf(name) : name, mine = !!LTC.roles && LTC.roles.isStaff(email);
    const r = mine ? await call(CREW, { method: 'POST', body: JSON.stringify({ op: 'login', login: email, pw: password }) }) : await call('/auth/v1/token?grant_type=password', { method: 'POST', body: JSON.stringify({ email, password }) });
    if (!r.ok || !r.body || !r.body.access_token) return mine && r.body && r.body.error ? r.body.error : message(r);
    const f = verified(r.body.user); half = null; if (!mine && f.length && levelOf(r.body.access_token) !== 'aal2') { half = { body: r.body, email, stay, f }; return 'code'; }
    return into(r.body, email, ok, stay);
  }
  /* 2단계 인증: 비밀번호가 맞으면 half에 잠시 두고, 등록한 기기의 여섯 자리 번호까지 맞아야 들어간다. 번호는 서버가 확인한다 */
  let half = null;
  const levelOf = (t) => { try { return JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).aal || 'aal1'; } catch (e) { return 'aal1'; } };
  const verified = (u) => ((u && u.factors) || []).filter((x) => x.status === 'verified' && x.factor_type === 'totp');
  const six = (v) => String(v || '').replace(/\D/g, '');
  async function tryCode(f, code, t) {
    for (const x of f) {
      const c = await call(`/auth/v1/factors/${x.id}/challenge`, { method: 'POST', body: '{}' }, t); if (!c.ok || !c.body || !c.body.id) { if (c.status === 429) return { bad: message(c) }; if (c.status === 401) return { bad: '시간이 지났습니다. 비밀번호부터 다시 넣어 주세요.', over: true }; continue; }
      const v = await call(`/auth/v1/factors/${x.id}/verify`, { method: 'POST', body: JSON.stringify({ challenge_id: c.body.id, code }) }, t); if (v.ok && v.body && v.body.access_token) return { body: v.body }; if (v.status === 429) return { bad: message(v) };
    }
    return { bad: '번호가 맞지 않습니다. 인증 앱에 지금 보이는 번호를 넣어 주세요.' };
  }
  async function signCode(v, ok) {
    if (!half) return '비밀번호부터 다시 넣어 주세요.'; const code = six(v); if (!half.done) { if (code.length !== 6) return '여섯 자리 번호를 넣어 주세요.'; const r = await tryCode(half.f, code, half.body.access_token); if (r.over) half = null; if (!r.body) return r.bad; half.done = r.body; }
    const h = half, out = await into(h.done, h.email, ok, h.stay); if (out !== 'replace') half = null; return out;
  }
  const two = {
    async list() { const t = await bossOnly(), r = await call('/auth/v1/user', { method: 'GET' }, t); if (!r.ok) throw Error(message(r)); return verified(r.body).map((x) => ({ id: x.id, name: x.friendly_name || '기기', at: x.created_at })); },
    async start(name) {   // 끝내지 않은 등록이 남아 있으면 먼저 지운다
      const t = await bossOnly(), u = await call('/auth/v1/user', { method: 'GET' }, t); if (!u.ok) throw Error(message(u));
      for (const x of (u.body.factors || []).filter((x) => x.status !== 'verified')) await call(`/auth/v1/factors/${x.id}`, { method: 'DELETE' }, t);
      const r = await call('/auth/v1/factors', { method: 'POST', body: JSON.stringify({ factor_type: 'totp', friendly_name: name, issuer: '마음이음' }) }, t); if (!r.ok || !r.body || !r.body.totp) throw Error(message(r));
      const q = r.body.totp.qr_code; return { id: r.body.id, secret: r.body.totp.secret, qr: q.startsWith('data:') ? q : `data:image/svg+xml;utf-8,${encodeURIComponent(q)}` };
    },
    async finish(id, v) { const code = six(v); if (code.length !== 6) return '여섯 자리 번호를 넣어 주세요.'; const t = await bossOnly(), r = await tryCode([{ id }], code, t); if (!r.body) return r.bad; keep(r.body); return ''; },
    async drop(id) { const t = await bossOnly(), r = await call(`/auth/v1/factors/${id}`, { method: 'DELETE' }, t); if (!r.ok) throw Error(message(r)); },
  };
  // 비밀번호와 번호가 맞은 뒤: 이 컴퓨터를 이 계정에 맞춘다
  async function into(body, email, ok, stay) {
    const r = { body }, uid = r.body.user && r.body.user.id, before = s, me = await rpc('me', { p_act: '접속', p_what: device() }, r.body.access_token), m = me.ok && me.body && me.body.member ? me.body : null;
    if (!me.ok && ![401, 403, 404].includes(me.status)) return message(me);
    if (m && !m.on) return '쓸 수 없게 된 계정입니다. 기관 대표에게 물어보세요.';
    const other = who() !== uid && (m || who());   // 이 컴퓨터에 다른 계정의 자료가 있을 수 있다
    if (other && hasData(store.data) && !ok) return 'replace';
    if (other) await wipe();
    s = other || (s.was && s.was !== email) ? {} : { changedAt: s.changedAt };   // 다른 계정으로 로그인한 것이면 앞 계정의 자료로 덮지 않는다
    if (m) { s.member = { owner: m.owner, name: m.name, perm: m.perm, fresh: !!m.fresh }; if (!other && before.member) { s.at = before.at; s.dirty = before.dirty; if (S.text(before.member.perm) !== S.text(m.perm) || before.member.moved) s.member.moved = true; } }
    s.stay = !!stay; keep(r.body, email); try { localStorage.setItem(WKEY, uid); } catch (e) { /* 무시 */ } used(true);
    await firstSync(); if (!m) await keptBack();
    return '';
  }
  async function signUp(email, password) {
    if (password.length < 8) return '비밀번호를 8자 이상 넣어 주세요.';
    const r = await call('/auth/v1/signup', { method: 'POST', body: JSON.stringify({ email, password }) });
    if (!r.ok) return message(r);
    if (r.body && r.body.access_token) { s = {}; keep(r.body, email); await firstSync(); return ''; }
    return 'confirm';
  }
  /* 서버에 다 올라갔는지: 못 올린 것을 마저 올려 보고, 서버에 자료가 있는 것까지 확인한다. 하나라도 모르면 false */
  async function allSent() {
    if (store.data.sample) return true; if (!s.access || store.data.loadError || store.lost) return false;
    const up = async () => { if (s.pending) await settle(); else if (s.dirty) await push(); return !s.dirty && !s.pending; };
    if (!await up()) return false;
    if (LTC.arch && LTC.arch.left().length) { const n = await LTC.arch.flush(); if (LTC.arch.left().length) return false; if (n) { store.save(); clearTimeout(timer); if (!await up()) return false; } }
    const got = await stamp(); return !got.fail && !s.dirty && (got.row ? !!s.at : !hasData(store.data));
  }
  /* 되살리려고 둔 사본(덮인 쪽 자료)은 이 컴퓨터에만 있다. 지우기 전에 서버의 본인 폴더에 올려 두고, 다시 로그인하면 가져온다 */
  const KEPT_AT = 'kept/last';
  async function keptUp() { if (!mark()) return true; const b = await readBackup(); if (!b) return true; return !!(await LTC.cloud.files.put(KEPT_AT, new Blob([LTC.pack.enc(JSON.stringify(b))]), 'application/octet-stream')).ok; }
  async function keptBack() { try { if (mark() || !s.access || s.member || !root.Blob) return; const f = await LTC.cloud.files.get(KEPT_AT); if (f && await stow(JSON.parse(LTC.pack.dec(await f.text())))) changed(); } catch (e) { /* 사본이 없어도 쓰는 데는 지장이 없다 */ } }
  // 돌려주는 것: 'clean' 자료까지 지우고 나감 · 'left' 못 올린 것이 있어 자료를 남기고 나감 · 'held' 나가지 않음(저절로 나갈 때만)
  async function signOut(auto) {
    clearTimeout(timer); const mine = !!s.member; let ok = false; try { ok = await allSent() && (mine || await keptUp()); } catch (e) { /* 확인하지 못하면 올라가지 않은 것으로 본다 */ }
    if (auto === true && !ok) return 'held';   // 저절로 나갈 때는 서버에 다 올라간 것을 확인해야만 나간다
    const t = s.access, clean = mine || ok; if (clean) { clearTimeout(timer); s.dirty = false; await wipe(); } // 직원 계정의 자료는 늘, 대표 계정의 자료는 서버에 다 올라갔을 때 지운다
    s = clean ? {} : unsent(); mem = null; lastError = ''; try { localStorage.removeItem(HKEY); } catch (e) { /* 무시 */ } write();
    if (t) { try { await call('/auth/v1/logout?scope=local', { method: 'POST' }, t); } catch (e) { /* 이 기기에서는 이미 로그아웃했다 */ } }
    return clean ? 'clean' : 'left';
  }

  /* ---------- 오래 쓰지 않으면 저절로 로그아웃 ----------
     두 시간 동안 마우스도 글쇠도 움직이지 않으면 서버에 다 올라간 것을 확인하고 나간다. ‘로그인 상태 유지’를 고르면 하지 않는다.
     마지막으로 쓴 때는 창끼리 함께 본다. 쓰다 만 글이 있는 창이 하나라도 있으면 기다린다 */
  const AKEY = 'ltc-pay.cloud.act', EKEY = 'ltc-pay.cloud.edit', IDLE = 7200000, SOON = 300000, OUT = 'ltc-out', BACK = 'ltc-back';
  const num_ = (k) => { try { return Number(localStorage.getItem(k)) || 0; } catch (e) { return 0; } }, put_ = (k, v) => { try { if (v) localStorage.setItem(k, String(v)); else localStorage.removeItem(k); } catch (e) { /* 무시 */ } };
  const timed = () => !s.stay && (!!s.access || (!!s.expired && !s.changedAt)) && !root.LTC_PRACTICE_ON;
  let usedAt = 0, draft = null, drafted = false, note = null, going = false;
  const hush = () => { if (note) { const d = note; note = null; if (d.open) d.close(); d.remove(); } };
  function used(now) { const t = Date.now(); if (now !== true && (t - usedAt < 20000 || !timed())) return; const last = num_(AKEY); if (now !== true && last && t - last > IDLE) { idle(); return; } usedAt = t; put_(AKEY, t); hush(); }
  const writing = () => { if (!draft || !draft.isConnected) return false; const d = draft.closest('dialog'); return d ? d.open : draft.tagName === 'TEXTAREA'; };
  function idle() {
    if (!timed() || going) return; const t = Date.now(), last = num_(AKEY); if (!last) { put_(AKEY, t); return; }
    if (writing()) { drafted = true; put_(EKEY, t); } else if (drafted) { drafted = false; put_(EKEY, 0); }
    if (t - num_(EKEY) < 43200000) { hush(); return; }
    if (t - last >= IDLE) { going = true; hush(); run(leaveIdle).then(() => { going = false; }); return; }
    if (t - last >= IDLE - SOON && !note && document.visibilityState !== 'hidden' && !document.querySelector('dialog[open]')) warn();
  }
  function warn() {
    const d = note = document.createElement('dialog'); d.className = 'ask'; d.setAttribute('aria-labelledby', 'idle-t');
    d.innerHTML = '<form method="dialog"><div class="body"><h2 id="idle-t">5분 뒤 자동으로 로그아웃합니다</h2><p>오래 쓰지 않아 자료를 지키려고 로그아웃합니다. 계속 쓰려면 화면을 누르세요.</p></div><div class="foot"><button type="submit" class="btn main">계속 쓰기</button></div></form>';
    d.addEventListener('close', () => { if (note === d) { note = null; d.remove(); used(true); } }); document.body.appendChild(d); d.showModal();
  }
  async function leaveIdle() {
    if (!timed() || Date.now() - num_(AKEY) < IDLE) return;   // 그사이 다른 창에서 썼다
    if (s.access) { const r = await signOut(true); if (r === 'held') { if (!idle.told) { idle.told = true; say('서버에 올리지 못한 것이 있어 자동 로그아웃을 미뤘습니다.'); } if (!lastError) lastError = DOWN; changed(); return; } }
    else { if (s.hold || mark() || store.lost || store.data.loadError || (LTC.arch && LTC.arch.left().length)) return; await wipe();   // 로그인이 이미 풀려 서버에 물어볼 수 없다. 이 컴퓨터에만 있는 것이 하나라도 있으면 지우지 않는다
      s = {}; mem = null; lastError = ''; write(); }
    door('idle');
  }
  // 로그인 화면으로 보낸다. 로그인하면 보던 화면으로 돌아온다
  function door(why) { try { sessionStorage.setItem(OUT, why); if (!/settings\.html$/.test(root.location.pathname || '')) sessionStorage.setItem(BACK, root.location.href); } catch (e) { /* 무시 */ } if (/settings\.html$/.test(root.location.pathname || '')) { root.location.hash = 'login'; if (root.location.reload) root.location.reload(); } else if (root.location.replace) root.location.replace('settings.html#login'); }
  ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'].forEach((k) => document.addEventListener(k, used, { passive: true, capture: true }));
  document.addEventListener('input', (e) => { const t = e.target; if (t && t.closest && (t.closest('dialog') || t.tagName === 'TEXTAREA')) draft = t; }, true);
  setInterval(idle, 30000); root.addEventListener('pagehide', () => { if (drafted) put_(EKEY, 0); });

  // 저장할 때마다 서버에도 올린다 (잠깐 모았다가 한 번에)
  ['save', 'closeMonth', 'reopenMonth', 'replaceAll', 'reset'].forEach((name) => {
    const inner = store[name];
    store[name] = function () {
      const out = inner.apply(store, arguments);
      if (!quiet && draft && draft.closest && !draft.closest('dialog')) draft = null;   // 저장했으니 쓰다 만 글이 아니다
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
  if (timed() && num_(AKEY) && Date.now() - num_(AKEY) >= IDLE && Date.now() - num_(EKEY) >= 43200000) setTimeout(() => { going = true; run(leaveIdle).then(() => { going = false; if (s.access) run(check); }); }, 0);
  else { if (timed()) used(true); if (s.access) setTimeout(() => run(check).then(() => jot('접속', device())), 0); }
  // 로그아웃해 비운 컴퓨터에서는 어느 화면을 열어도 로그인 화면이 먼저 나온다
  if (!s.access && !s.expired && !s.changedAt && who() && !root.LTC_PRACTICE_ON && !store.data.sample && !hasData(store.data) && !/settings\.html$/.test(root.location.pathname || '')) door('');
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
    if (e.key === SKEY) { const old = s; s = read(); if ((old.member || s.member || (old.access && !s.access && !s.expired && !s.changedAt)) && (old.uid !== s.uid || !!old.access !== !!s.access) && root.location.reload) { root.location.reload(); return; } changed(); return; }
    if (!e.newValue || !(e.key === DKEY || (LTC.big && LTC.big.news(e.key, e.newValue)))) return;
    const swap = () => {
      if (editing()) { setTimeout(swap, 3000); return; }
      store.load();
      if (LTC.ui) { LTC.ui.renderRail(); LTC.ui.render(); }
    };
    swap();
  });

  async function week(p) { const t = await token(); if (!t) return null; const r = await rpc('week', p, t); return r.ok && r.body && !r.body.off ? r.body : null; }
  const bossOnly = async () => { const t = await token(); if (!t || s.member) throw Error('대표 계정으로 로그인한 뒤에 할 수 있습니다.'); return t; };
  LTC.cloud = {
    // 대표 계정: 직원 계정 보기·권한 바꾸기(team), 계정 만들기·새 비밀번호(member)
    async team(p) { const t = await bossOnly(), r = await rpc('team', { p: p || {} }, t); if (!r.ok) throw Error(message(r)); return r.body; },
    async member(p) { const t = await bossOnly(), r = await call(CREW, { method: 'POST', body: JSON.stringify(p) }, t); if (!r.ok) throw Error((r.body && r.body.error) || message(r)); return r.body; },
    async trial(p) { const t = await bossOnly(), r = await call('/functions/v1/care-trial', { method: 'POST', body: JSON.stringify(p) }, t); if (!r.ok) throw Error((r.body && r.body.error) || message(r)); return r.body; },
    async sign(p) { const t = await bossOnly(), r = await call('/functions/v1/care-sign', { method: 'POST', body: JSON.stringify(p) }, t); if (!r.ok) throw Error((r.body && r.body.error) || message(r)); return r.body; },
    async family(p) { const t = await bossOnly(), r = await call('/functions/v1/care-family', { method: 'POST', body: JSON.stringify(p) }, t); if (!r.ok) throw Error((r.body && r.body.error) || message(r)); return r.body; },
    async ask(p) { const t = await token(); if (!t) throw Error('로그인한 뒤에 할 수 있습니다.'); const r = await call('/functions/v1/care-ask', { method: 'POST', body: JSON.stringify(p) }, t); if (!r.ok) throw Error((r.body && r.body.error) || message(r)); return r.body; },   // 보호자 질문지: 권한은 서버가 가린다
    async password(pw) {
      if (pw.length < 4) return '비밀번호를 4자 이상 넣어 주세요.';
      const t = await token(); if (!t) return '다시 로그인한 뒤에 바꿔 주세요.';
      if (s.member) { const x = await call(CREW, { method: 'POST', body: JSON.stringify({ op: 'pw', pw }) }, t); if (!x.ok) return (x.body && x.body.error) || message(x); }
      const r = s.member ? { ok: true } : await call('/auth/v1/user', { method: 'PUT', body: JSON.stringify({ password: pw }) }, t); if (!r.ok) return /same|different/i.test((r.body && r.body.msg) || '') ? '지금 비밀번호와 다른 것으로 넣어 주세요.' : message(r);
      if (s.member) { await rpc('me', { p_done: true }, t); s.member = Object.assign({}, s.member, { fresh: false }); write(); } return '';
    },
    async delivery(payload) {
      if (s.member) throw Error('보내기는 대표 계정에서만 할 수 있습니다.');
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
        try { const res = await fetch(`${BASE}/storage/v1/object/care-payroll-files/${s.member ? s.member.owner : s.uid}/${path}`, { method: 'POST', headers: { apikey: API_KEY, Authorization: `Bearer ${t}`, 'Content-Type': type || 'application/octet-stream', 'x-upsert': 'true' }, body: blob }); return res.ok ? { ok: true } : { fail: true, status: res.status }; } catch (e) { return { fail: true }; }
      },
      async get(path) {
        const t = await token(); if (!t) return null;
        try { const res = await fetch(`${BASE}/storage/v1/object/authenticated/care-payroll-files/${s.member ? s.member.owner : s.uid}/${path}`, { headers: { apikey: API_KEY, Authorization: `Bearer ${t}` } }); if (res.ok && !/^(arch|kept)\/|\/(sg|photo)-/.test(path)) jot('파일', path.split('/').slice(0, 2).join('/')); return res.ok ? await res.blob() : null; } catch (e) { return null; }
      },
      async remove(path) {
        const t = await token(); if (!t) return false;
        try { const res = await fetch(`${BASE}/storage/v1/object/care-payroll-files/${s.member ? s.member.owner : s.uid}/${path}`, { method: 'DELETE', headers: { apikey: API_KEY, Authorization: `Bearer ${t}` } }); return res.ok; } catch (e) { return false; }
      },
    },
    // 주간 상태변화 기록은 급여 자료와 따로, 서버의 weekly 칸에만 둔다
    weeklyStore: {
      get on() { return !!s.access && !store.data.sample && !s.expired; },
      async stamp() { if (s.member) { const w = await week({ p_stamp: true }); return w ? { at: w.at || '' } : { fail: true }; } const g = await row('weekly_at'); return g.fail ? { fail: true } : { none: !g.row, at: (g.row && g.row.weekly_at) || '' }; },
      async load() { if (s.member) { const w = await week({}); if (!w) throw Error('서버에서 주간 기록을 불러오지 못했습니다.'); return { list: w.list || [], at: w.at || '' }; } const g = await row('weekly,weekly_at'); if (g.fail) throw Error('서버에서 주간 기록을 불러오지 못했습니다.'); return { none: !g.row, list: (g.row && Array.isArray(g.row.weekly) && g.row.weekly) || [], at: (g.row && g.row.weekly_at) || '' }; },
      // at: 마지막으로 읽은 때. 그사이 다른 기기에서 바뀌었으면 { conflict: true }
      async save(list, at) {
        if (s.member) { const w = await week({ p_at: at || null, p_list: list }); return !w ? { fail: true } : w.conflict ? { conflict: true } : { at: w.at || '' }; }
        const t = await token();
        if (!t) return { fail: true };
        const r = await call(`${TABLE}?user_id=eq.${s.uid}&weekly_at=${at ? 'eq.' + encodeURIComponent(at) : 'is.null'}&select=weekly_at`, { method: 'PATCH', body: JSON.stringify({ weekly: list }), headers: { Prefer: 'return=representation' } }, t);
        if (!r.ok || !Array.isArray(r.body)) return { fail: true };
        return r.body.length ? { at: r.body[0].weekly_at || '' } : { conflict: true };
      },
    },
    // 주간 상태변화 기록지 시스템에서 기록을 읽어 온다 (서버가 대신 읽는다)
    async weekly(payload) {
      if (s.member) throw Error('기록지 시스템에서 가져오기는 대표 계정에서만 할 수 있습니다.');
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
    jot, two, code: (v, ok) => { let out; return run(async () => { out = await signCode(v, ok); changed(); }).then(() => (out === undefined ? '서버에 닿지 못했습니다. 인터넷을 확인하세요.' : out)); },
    signIn: (e, p, ok, stay) => run(() => null).then(() => signIn(e, p, ok, stay)),
    stay(on) { s = Object.assign({}, s, { stay: !!on }); write(); used(true); },   // 로그인 상태 유지
    get came() { try { const r = [sessionStorage.getItem(OUT) || '', sessionStorage.getItem(BACK) || '']; return { why: r[0], back: r[1] }; } catch (e) { return { why: '', back: '' }; } },
    here() { try { sessionStorage.removeItem(OUT); sessionStorage.removeItem(BACK); } catch (e) { /* 무시 */ } },
    signUp,
    signOut: () => { let r; return run(async () => { r = await signOut(); }).then(() => r || 'left'); },
    saveNow: () => run(() => { delete s.block; return push(); }).then(() => !s.dirty && !lastError),
    useServer: () => run(() => pull()),
    useLocal: () => run(() => { delete s.block; return push(true); }),
    syncNow: () => run(() => { delete s.block; return check(); }).then(() => !s.dirty && !s.pending && !lastError),
    restoreBackup, dropBackup,
    get backup() { const b = mark(); return b && (b.data || b.db) ? { from: b.from, at: b.at, saved: b.saved } : null; },
    onChange: (f) => listeners.push(f),
    get state() { return { on: !!s.access, email: s.email || '', at: s.at || '', stay: !!s.stay, dirty: !!s.dirty, pending: !!s.pending, expired: !!s.expired, error: lastError, full: !!s.block, busy: busyNow, step, member: s.member || null, unsent: !!(s.dirty || (!s.access && s.changedAt)) }; },
  };
})(typeof window !== 'undefined' ? window : globalThis);
