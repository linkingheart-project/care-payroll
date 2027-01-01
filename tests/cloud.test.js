/* 서버 저장: 가상 서버 하나에 컴퓨터 두 대를 붙여, 고친 부분만 올라가고 서로의 것이 남는지 본다 */
const T = require('node:test'), assert = require('node:assert'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const S = require('../assets/js/sync.js'), R = require('../assets/js/roles.js');
const src = ['tax-table', 'rates', 'engine', 'pack', 'store', 'roles', 'sync', 'cloud'].map((f) => [f, fs.readFileSync(path.join(__dirname, `../assets/js/${f}.js`), 'utf8')]);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let NEW = false; // 켜면 기록을 나눠 담는 서버
function server(data) {
  if (NEW) return split(data);
  const sv = { row: data ? { data, updated_at: 't0' } : null, n: 0, sizes: [], broken: 0, calls: [], slow: 0 };
  sv.fetch = async (url, o) => {
    const res = (status, body) => ({ ok: status < 300, status, json: async () => JSON.parse(JSON.stringify(body)) }), q = new URL(url).searchParams, m = (o && o.method) || 'GET';
    sv.calls.push(m); if (sv.slow) await wait(sv.slow);
    if (sv.broken === 'net') throw Error('net');
    if (url.includes('/auth/')) return res(200, { access_token: 'x', refresh_token: 'y', expires_in: 3600, user: { id: 'u' } });
    if (url.includes('/rpc/')) return res(404, { code: 'PGRST202' });
    if ((q.get('select') || '').startsWith('main')) return res(400, { message: 'column does not exist' });
    if (m === 'GET') return res(200, sv.row ? [q.get('select') === 'updated_at' ? { updated_at: sv.row.updated_at } : sv.row] : []);
    if (sv.broken) return res(500, { message: 'canceling statement due to statement timeout' });
    const b = JSON.parse(o.body); sv.sizes.push(o.body.length); sv.last = b;
    if (m === 'PATCH' && (!sv.row || q.get('updated_at') !== 'eq.' + sv.row.updated_at)) return res(200, []);
    sv.n += 1; sv.row = { data: b.patch ? S.merge(sv.row.data, b.patch) : b.data, updated_at: new Date(Date.now() + sv.n).toISOString() };
    return res(200, [{ updated_at: sv.row.updated_at }]);
  };
  return sv;
}
/* 기록을 나눠 담는 서버: 서버의 care_payroll_main_touch와 같은 일을 한다. row.data는 다시 모은 자료 */
function split(data) {
  const sv = { main: null, at: '', ids: {}, recs: [], n: 0, sizes: [], broken: 0, calls: [], asks: [], slow: 0, got: 0, get row() { if (!sv.at) return null; const d = JSON.parse(JSON.stringify(sv.main)); Object.keys(sv.ids).forEach((b) => { d[b] = sv.ids[b].map((id) => sv.recs.find((r) => r.box === b && r.id === id).rec); }); return { data: d, updated_at: sv.at }; } };
  sv.put = (d) => { sv.n += 1; const at = new Date(Date.now() + sv.n).toISOString(), was = new Map(sv.recs.map((r) => [r.box + r.id, r])); sv.recs = []; sv.ids = {}; sv.main = JSON.parse(JSON.stringify(d));
    ['notes', 'snotes'].forEach((b) => { const l = sv.main[b]; if (!Array.isArray(l) || !l.length || !l.every((x) => x && typeof x.id === 'string')) return; sv.ids[b] = l.map((x) => x.id); l.forEach((x) => { const o = was.get(b + x.id); sv.recs.push(o && S.text(o.rec) === S.text(x) ? o : { box: b, id: x.id, rec: x, at }); }); sv.main[b] = []; }); sv.at = at; };
  if (data) sv.put(data);
  sv.fetch = async (url, o) => {
    const res = (status, body) => ({ ok: status < 300, status, json: async () => JSON.parse(JSON.stringify(body)) }), q = new URL(url).searchParams, m = (o && o.method) || 'GET', sel = q.get('select') || '';
    sv.calls.push(m); if (sv.slow) await wait(sv.slow);
    if (sv.broken === 'net') throw Error('net');
    if (url.includes('/auth/')) { const b = JSON.parse((o && o.body) || '{}'); if (b.refresh_token && sv.over) return res(400, { msg: 'Invalid Refresh Token' }); const id = /^m@/.test(b.email || '') || b.refresh_token === 'm' ? 'm' : 'u'; return res(200, { access_token: id, refresh_token: id, expires_in: 3600, user: { id } }); }
    if (url.includes('/functions/v1/care-payroll-member')) { const b = JSON.parse(o.body); (sv.crew = sv.crew || []).push(b); if (b.op === 'pw') { sv.pw = b.pw; return res(200, { ok: true }); } return b.pw === (sv.pw || '1234') ? res(200, { access_token: 'm', refresh_token: 'm', expires_in: 3600, user: { id: 'm' } }) : res(400, { error: '아이디 또는 비밀번호가 맞지 않습니다. 4번 더 틀리면 잠깁니다.' }); }
    if (url.includes('/rpc/')) {   // 직원 계정: 서버의 care_payroll_open·save와 같은 일을 한다
      if (!sv.perm) return res(404, { code: 'PGRST202' });
      const b = JSON.parse(o.body), f = url.split('care_payroll_')[1], mem = o.headers.Authorization === 'Bearer m', box = ['notes', 'snotes'].filter((k) => R.can(sv.perm, R.RULES.keys[k].see, 1)); (sv.rpc = sv.rpc || []).push(f);
      if (f === 'me') return res(200, mem ? { member: true, on: !sv.off, name: '홍길동', perm: sv.perm, owner: 'u' } : { member: false });
      if (sv.off) return res(200, { off: true });
      if (f === 'open' && b.p_to) { const l = sv.recs.filter((x) => box.includes(x.box) && x.at <= b.p_to && (!b.p_since || x.at > b.p_since) && (!b.p_ids || b.p_ids.includes(x.id))).sort((x, y) => (x.box + x.id < y.box + y.id ? -1 : 1)).slice((b.p_page || 0) * 500, (b.p_page || 0) * 500 + 500); sv.got += l.length; return res(200, { recs: l.map(({ box: x, id, rec }) => ({ box: x, id, rec })) }); }
      if (f === 'open') { const h = { at: sv.at, perm: sv.perm, name: '홍길동' }; return res(200, b.p_at ? h : Object.assign(h, { ids: Object.fromEntries(Object.entries(sv.ids).filter(([k]) => box.includes(k))), data: R.view(sv.main, sv.perm) })); }
      if (f === 'save') { if (sv.broken) return res(500, { message: 'x' }); if (S.text(b.p_perm) !== S.text(sv.perm)) return res(200, { moved: true }); if (b.p_at !== sv.at) return res(200, { conflict: true }); sv.last = b.p_patch; const p = JSON.parse(JSON.stringify(b.p_patch)), no = (p.lists.staff || { set: [] }).set.length; delete p.lists.staff; sv.put(S.merge(sv.row.data, p)); return res(200, { at: sv.at, no }); }
    }
    if (o && o.headers && o.headers.Authorization === 'Bearer m') return res(200, []); // 직원은 표를 직접 읽지 못한다
    if (/updated_at|(^|,)data|patch/.test(sel)) return res(403, { code: '42501', message: 'permission denied for table care_payroll_data' });
    if (m === 'GET') {
      if (!sv.at) return res(200, []); const r = { main_at: sv.at }; sv.asks.push(sel); if (/(^|,)main(,|$)/.test(sel)) r.main = sv.main; if (/(^|,)ids(,|$)/.test(sel)) r.ids = sv.ids;
      if (sel.includes('care_payroll_recs(')) { const at = q.getAll('care_payroll_recs.at'), id = q.get('care_payroll_recs.id'), n = Number(q.get('care_payroll_recs.offset') || 0), lim = Number(q.get('care_payroll_recs.limit') || 1e9);
        const l = sv.recs.filter((x) => at.every((a) => (a.startsWith('gt.') ? x.at > a.slice(3) : x.at <= a.slice(4))) && (!id || JSON.parse(`[${id.slice(4, -1)}]`).includes(x.id))).sort((a, b) => (a.box + a.id < b.box + b.id ? -1 : 1)).slice(n, n + lim); r.care_payroll_recs = l.map(({ box, id: i, rec }) => ({ box, id: i, rec })); if (sel.includes('rec)')) sv.got += l.length; if (sv.hook) sv.hook(); }
      return res(200, [r]);
    }
    if (sv.broken) return res(500, { message: 'canceling statement due to statement timeout' });
    const b = JSON.parse(o.body); sv.sizes.push(o.body.length); sv.last = b; assert.ok(!('data' in b) && !('patch' in b), '옛 칸에 쓰지 않는다');
    if (m === 'PATCH' && (!sv.at || q.get('main_at') !== 'eq.' + sv.at)) return res(200, []);
    sv.put(b.mpatch ? S.merge(sv.row.data, b.mpatch) : b.main); return res(200, [{ main_at: sv.at }]);
  };
  return sv;
}
function pc(sv, saved) {
  const mem = new Map(saved || []), ev = {}, on = (k, f) => { (ev[k] = ev[k] || []).push(f); };
  const localStorage = { cap: Infinity, getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => { if (k === 'ltc-pay.v2' && String(v).length > localStorage.cap) throw Error('quota'); mem.set(k, String(v)); }, removeItem: (k) => mem.delete(k) };
  const w = { console, URL, URLSearchParams, setTimeout: (f, ms) => { const t = setTimeout(f, Math.min(ms, 20)); return t; }, clearTimeout, setInterval: () => 0, Event: class { constructor(t) { this.type = t; } }, fetch: sv.fetch, localStorage, location: { search: '' }, alert: () => { w.alerts += 1; }, alerts: 0, addEventListener: on, dialog: false,
    document: { visibilityState: 'visible', activeElement: null, querySelector: () => (w.dialog ? {} : null), addEventListener: on, dispatchEvent: () => {} } };
  w.window = w; w.globalThis = w; vm.createContext(w); src.forEach(([f, t]) => { vm.runInContext(t, w, { filename: f }); if (f === 'store') w.LTC.store.load(); });
  w.mem = mem; w.d = () => w.LTC.store.data; w.edit = (f) => { f(w.d()); w.LTC.store.save(); }; w.st = () => w.LTC.cloud.state; w.sync = async () => { await wait(40); await w.LTC.cloud.syncNow(); return w.st(); };
  return w;
}
const DATA = () => { const l = (k, n) => Array.from({ length: n }, (_, i) => ({ id: k + i, name: `예시 ${k}${i}`, text: '가'.repeat(200) })); return { version: 2, org: { name: '예시센터' }, staff: l('s', 60), clients: l('c', 60), notes: l('n', 400), snotes: [], months: { '2026-12': { visits: [], stays: [], expenses: [] } }, sample: false }; };
const login = async (w) => { assert.equal(await w.LTC.cloud.signIn('a@example.invalid', 'x'), ''); await w.sync(); };
const both = async () => { const sv = server(DATA()), a = pc(sv), b = pc(sv); await login(a); await login(b); return [sv, a, b]; };

[false, true].forEach((mode) => {
const test = (name, job) => T(`${name}${mode ? ' (기록을 나눠 담은 서버)' : ''}`, () => { NEW = mode; return job(); });
test('합친 수급자: 예전 자료를 가진 기기가 저절로 채운 것을 올려도 다시 둘이 되지 않는다', async () => {
  const [sv, a, b] = await both(); a.edit((d) => { d.clients.push({ id: 'keep1', name: '가나다' }, { id: 'twin1', name: '가나다' }); d.notes.push({ id: 'tn1', type: 'plan', clientId: 'twin1', date: '2026-04-22' }); }); await a.sync(); await b.sync();
  a.edit((d) => { d.clients = d.clients.filter((c) => c.id !== 'twin1'); d.clients.find((c) => c.id === 'keep1').was = ['twin1']; d.notes.find((n) => n.id === 'tn1').clientId = 'keep1'; }); await a.sync(); await wait(30);
  b.edit((d) => { d.clients.find((c) => c.id === 'twin1').agf = 1; const n = d.notes.find((x) => x.id === 'tn1'); n.ag = 1; d.notes.push({ id: 'tn2', type: 'duty', clientId: 'twin1', date: '2026-05-01' }); }); await b.sync(); await b.sync(); await a.sync();
  const D = sv.row.data; assert.equal(D.clients.filter((c) => c.name === '가나다').length, 1); assert.ok(!JSON.stringify(D.notes).includes('twin1')); assert.equal(D.notes.find((n) => n.id === 'tn2').clientId, 'keep1'); assert.equal(b.st().dirty, false);
});
test('고친 한 건만 올라가고, 다른 컴퓨터에 보인다', async () => {
  const [sv, a, b] = await both(); a.edit((d) => { d.notes[3].text = '고침'; }); assert.equal(a.st().dirty, true); await a.sync();
  assert.equal(a.st().dirty, false); assert.ok(sv.sizes.at(-1) < 5000, String(sv.sizes)); assert.equal(sv.row.data.notes[3].text, '고침'); assert.equal(sv.row.data.notes.length, 400);
  await b.sync(); assert.equal(b.d().notes[3].text, '고침');
});
test('두 컴퓨터가 서로 다른 것을 고치면 둘 다 남는다', async () => {
  const [sv, a, b] = await both(); a.edit((d) => { d.staff[0].name = '가'; d.staff.push({ id: 'new1' }); }); b.edit((d) => { d.staff[1].name = '나'; d.org.tel = '02'; }); await a.sync(); await b.sync(); await a.sync();
  [sv.row.data, a.d(), b.d()].forEach((d) => { assert.equal(d.staff[0].name, '가'); assert.equal(d.staff[1].name, '나'); assert.equal(d.staff.length, 61); assert.equal(d.org.tel, '02'); }); assert.equal(a.st().error + b.st().error, '');
});
test('같은 것을 고치면 나중 것을 쓰고 앞의 것은 보관한다', async () => {
  const [sv, a, b] = await both(); a.edit((d) => { d.staff[0].name = '먼저'; }); await a.sync(); await wait(30); b.edit((d) => { d.staff[0].name = '나중'; }); await b.sync();
  assert.equal(sv.row.data.staff[0].name, '나중'); assert.equal(b.LTC.cloud.backup.from, 'server');
});
test('서버가 거절하거나 인터넷이 끊기면 알리고, 되살아나면 올린다', async () => {
  const [sv, a] = await both();
  for (const how of [500, 'net']) { sv.broken = how; a.edit((d) => { d.org.fax = String(how); }); await a.sync(); assert.equal(a.st().dirty, true); assert.ok(a.st().error); sv.broken = 0; await a.sync(); assert.equal(a.st().dirty, false); assert.equal(a.st().error, ''); assert.equal(sv.row.data.org.fax, String(how)); }
});
test('올리지 못하고 닫아도 다시 열면 올린다(예전 방식에서 넘어온 때도)', async () => {
  const [sv, a] = await both(); sv.broken = 500; a.edit((d) => { d.org.fax = '7'; }); await a.sync(); sv.broken = 0; a.mem.delete('ltc-pay.cloud.base');
  const again = pc(sv, a.mem); await again.sync(); assert.equal(sv.row.data.org.fax, '7'); assert.ok(sv.sizes.at(-1) < 5000); assert.equal(again.st().dirty, false);
});
test('올리는 사이에 또 고친 것도 올라간다', async () => {
  const [sv, a] = await both(); sv.slow = 30; a.edit((d) => { d.org.x = 1; }); await wait(45); a.edit((d) => { d.org.y = 2; }); await wait(400); sv.slow = 0; await a.sync(); assert.equal(sv.row.data.org.x, 1); assert.equal(sv.row.data.org.y, 2); assert.equal(a.st().dirty, false);
});
test('내려받는 사이에 고친 것을 덮지 않는다', async () => {
  const [sv, a, b] = await both(); a.edit((d) => { d.org.x = 1; }); await a.sync(); sv.slow = 40; const p = b.LTC.cloud.syncNow(); await wait(60); b.edit((d) => { d.org.y = 2; }); await p; sv.slow = 0; await b.sync(); await b.sync(); assert.equal(sv.row.data.org.x, 1); assert.equal(sv.row.data.org.y, 2); assert.equal(b.d().org.x, 1);
});
test('이 컴퓨터 자료가 비어 있어도 서버 자료를 지우지 않는다', async () => {
  const [sv, a] = await both(); a.mem.delete('ltc-pay.v2'); const again = pc(sv, a.mem); await again.sync(); assert.equal(again.d().staff.length, 60); assert.equal(sv.row.data.staff.length, 60);
  a.edit((d) => { d.staff = []; d.clients = []; d.months = {}; }); await a.sync(); assert.equal(sv.row.data.staff.length, 60); assert.ok(a.st().error);
});
test('저장 공간이 모자라면 알리고, 옛 자료를 새것인 척하지 않는다', async () => {
  const [sv, a, b] = await both(); a.edit((d) => { d.notes.push({ id: 'big', text: Array.from({ length: 9000 }, (_, i) => String.fromCharCode(44032 + (i * 7919) % 11000)).join('') }); }); await a.sync();
  b.localStorage.cap = b.mem.get('ltc-pay.v2').length + 2000; const at = b.st().at; await b.sync(); assert.ok(b.st().error); assert.equal(b.st().at, at); assert.equal(b.d().notes.length, 400); const n = b.alerts; await b.sync(); assert.equal(b.alerts, n);
});
test('창을 열어 두고 적는 중이면 기다렸다가 합친다', async () => {
  const [sv, a, b] = await both(); a.edit((d) => { d.org.x = 1; }); await a.sync(); b.edit((d) => { d.org.y = 1; }); b.dialog = true; await b.sync(); assert.equal(b.d().org.x, undefined); assert.equal(b.st().dirty, true); b.dialog = false; await b.sync(); assert.equal(sv.row.data.org.y, 1); assert.equal(b.d().org.x, 1);
});
test('첫 로그인: 서버가 비어 있으면 통째로 올리고, 예시 자료는 올리지 않는다', async () => {
  const sv = server(null), a = pc(sv); a.edit((d) => { Object.assign(d, DATA()); }); await login(a); assert.equal(sv.row.data.staff.length, 60); assert.equal(a.st().dirty, false);
});
test('한꺼번에 많이 넣으면 나눠 올리고, 중간에 끊겨도 이어서 올린다', async () => {
  const [sv, a, b] = await both(), many = (k) => Array.from({ length: 700 }, (_, i) => ({ id: k + i, clientId: 'c1', text: '나'.repeat(2000) })); sv.sizes = [];
  const seen = []; a.document.dispatchEvent = () => { const x = a.st().step; if (x) seen.push(`${x.n}/${x.of}`); };
  a.edit((d) => { d.notes = d.notes.concat(many('m')); d.org.name = '바꾼 센터'; }); for (let i = 0; i < 40 && a.st().dirty; i += 1) { await wait(60); await a.LTC.cloud.syncNow(); }
  assert.equal(sv.row.data.notes.length, 1100); assert.equal(sv.row.data.org.name, '바꾼 센터'); assert.deepEqual([...new Set(seen)].slice(0, 3), ['1/3', '2/3', '3/3'], '몇 묶음 가운데 몇 번째인지 알린다'); assert.equal(a.st().step, null); assert.ok(sv.sizes.length >= 3 && Math.max(...sv.sizes) < 620000, String(sv.sizes)); await b.sync(); assert.equal(b.d().notes.length, 1100);
  const real = sv.fetch; let cut = 0; a.fetch = async (u, o) => { if (o && o.method === 'PATCH') { cut += 1; if (cut === 2) throw Error('net'); } return real(u, o); };
  a.edit((d) => { d.notes = d.notes.concat(many('k')); });
  for (let i = 0; i < 40 && a.st().dirty; i += 1) { await wait(60); await a.LTC.cloud.syncNow(); } assert.equal(sv.row.data.notes.length, 1800); assert.equal(new Set(sv.row.data.notes.map((x) => x.id)).size, 1800); assert.ok(cut > 3, '끊긴 뒤 이어서 올린다');
});
test('서버에 한 건도 없던 기록을 한꺼번에 넣어도 나눠 올린다', async () => {
  const [sv, a, b] = await both(); a.edit((d) => { d.snotes = []; d.notes = []; }); await a.sync(); sv.sizes = [];
  a.edit((d) => { d.notes = Array.from({ length: 900 }, (_, i) => ({ id: 'z' + i, clientId: 'c1', text: '나'.repeat(2000) })); }); for (let i = 0; i < 40 && a.st().dirty; i += 1) { await wait(60); await a.LTC.cloud.syncNow(); }
  assert.equal(sv.row.data.notes.length, 900); assert.deepEqual(sv.row.data.notes.map((x) => x.id), a.d().notes.map((x) => x.id)); assert.ok(sv.sizes.length >= 3 && Math.max(...sv.sizes) < 620000, String(sv.sizes)); await b.sync(); assert.equal(b.d().notes.length, 900);
});
const LIMIT = { message: 'new row for relation "care_payroll_data" violates check constraint "care_payroll_data_size"', code: '23514' };
test('서버 크기 한도를 넘으면 까닭을 알리고, 되풀이해 올리지 않으며, 한도가 늘면 모두 올린다', async () => {
  const [sv, a] = await both(), real = sv.fetch; let hits = 0, shut = true; const gate = async (url, o) => { if (shut && o && o.method === 'PATCH') { hits += 1; return { ok: false, status: 400, json: async () => LIMIT }; } return real(url, o); }; a.fetch = gate;
  a.edit((d) => { d.org.fax = '1'; }); await wait(80); assert.equal(hits, 1); assert.equal(a.st().full, true); assert.match(a.st().error, /한도/);
  for (let i = 0; i < 5; i += 1) { a.edit((d) => { d.org.fax = `${i + 2}`; }); await wait(40); } assert.equal(hits, 1, '고칠 때마다 다시 올리지 않는다'); assert.equal(a.st().dirty, true);
  sv.fetch = gate; const again = pc(sv, a.mem); assert.equal(again.st().full, true, '화면을 새로 열어도 알린다'); await wait(60); assert.equal(hits, 1); assert.equal(again.d().org.fax, '6');
  await again.LTC.cloud.saveNow(); assert.equal(hits, 2, '눌러서는 다시 해 본다'); assert.equal(again.st().full, true);
  shut = false; await again.LTC.cloud.saveNow(); assert.equal(again.st().full, false); assert.equal(again.st().dirty, false); assert.equal(again.st().error, ''); assert.equal(sv.row.data.org.fax, '6');
});
test('올리지 못한 채 로그아웃했다가 다시 로그인해도 이 컴퓨터에서 고친 것이 남는다', async () => {
  const [sv, a] = await both(); sv.broken = 500; a.edit((d) => { d.org.fax = '남음'; }); await a.sync(); sv.broken = 0; await a.LTC.cloud.signOut(); await wait(10); await login(a); assert.equal(a.d().org.fax, '남음'); assert.equal(sv.row.data.org.fax, '남음');
});
});

/* ---------- 로그아웃 때 자료 지우기 ---------- */
const AKEY = 'ltc-pay.cloud.act', old = () => String(Date.now() - 3 * 3600000), clean = (w) => w.d().staff.length === 0 && ![...w.mem.values()].some((v) => String(w.LTC.pack.dec(v)).includes('예시 s0'));
T('대표가 로그아웃하면 서버에 올린 뒤 이 컴퓨터의 자료를 지운다', async () => {
  NEW = true; const [sv, a] = await both(); a.edit((d) => { d.notes[0].text = '나가기 직전'; }); assert.equal(await a.LTC.cloud.signOut(), 'clean'); assert.equal(sv.row.data.notes[0].text, '나가기 직전'); assert.ok(clean(a)); assert.equal(sv.row.data.staff.length, 60);
  await login(a); assert.equal(a.d().staff.length, 60); assert.equal(a.d().notes[0].text, '나가기 직전'); assert.equal(a.st().dirty, false); assert.equal(sv.row.data.staff.length, 60);
});
T('인터넷이 끊겼거나 서버가 받지 않으면 지우지 않는다', async () => {
  NEW = true; for (const why of ['net', 500]) { const [sv, a] = await both(); a.edit((d) => { d.org.fax = '못 올림'; }); sv.broken = why; assert.equal(await a.LTC.cloud.signOut(), 'left'); assert.equal(a.d().org.fax, '못 올림'); assert.equal(a.st().on, false); assert.equal(a.st().unsent, true); }
  const [sv, a] = await both(); sv.broken = 'net'; assert.equal(await a.LTC.cloud.signOut(), 'left'); assert.equal(a.d().staff.length, 60);   // 고친 것이 없어도 확인하지 못하면 둔다
});
T('지난 달 실적을 서버에 못 올렸거나 보관 사본을 못 올리면 지우지 않는다', async () => {
  NEW = true; { const [, a] = await both(); let n = 1; a.LTC.arch = { left: () => (n ? [1] : []), flush: async () => 0, clear: () => {}, attach: () => {}, check: () => {} }; assert.equal(await a.LTC.cloud.signOut(), 'left'); assert.equal(a.d().staff.length, 60); await login(a); a.LTC.arch.flush = async () => { n = 0; return 1; }; let put = ''; a.Blob = Blob; a.LTC.cloud.files.put = async (x) => { put = x; return { ok: true }; }; const had = a.mem.has('ltc-pay.cloud.backup'); assert.equal(await a.LTC.cloud.signOut(), 'clean'); assert.equal(put, had ? 'kept/last' : ''); }
  const [, a] = await both(); a.Blob = Blob; a.mem.set('ltc-pay.cloud.backup', a.LTC.pack.enc(JSON.stringify({ side: 'local', at: 'x', data: { staff: [{ id: 'q' }] } }))); a.LTC.cloud.files.put = async () => ({ ok: false }); assert.equal(await a.LTC.cloud.signOut(), 'left'); assert.ok(a.mem.has('ltc-pay.cloud.backup')); assert.equal(a.d().staff.length, 60);
});
T('두 시간 동안 쓰지 않았으면 올린 뒤 나가고, 로그인 상태 유지를 골랐거나 못 올렸으면 그대로 둔다', async () => {
  NEW = true; const again = async (stay, f) => { const sv = server(DATA()), a = pc(sv); assert.equal(await a.LTC.cloud.signIn('a@example.invalid', 'x', false, stay), ''); await a.sync(); assert.equal(a.st().stay, stay); a.mem.set(AKEY, old()); if (f) f(sv, a); const b = pc(sv, a.mem); await wait(120); return [sv, b]; };
  { const [sv, b] = await again(false); assert.equal(b.st().on, false); assert.ok(clean(b)); assert.equal(sv.row.data.staff.length, 60); }
  { const [, b] = await again(true); assert.equal(b.st().on, true); assert.equal(b.d().staff.length, 60); }
  { const [, b] = await again(false, (sv) => { sv.broken = 'net'; }); assert.equal(b.st().on, true); assert.equal(b.d().staff.length, 60); }
  { const [sv, b] = await again(false, (sv_, a) => { a.edit((d) => { d.org.fax = '마지막'; }); a.mem.set(AKEY, old()); }); assert.equal(sv.row.data.org.fax, '마지막'); assert.ok(clean(b)); }
  { const [, b] = await again(false, (sv, a) => { a.mem.set('ltc-pay.cloud.edit', String(Date.now() - 60000)); }); assert.equal(b.st().on, true, '쓰다 만 글이 있는 창이 있으면 기다린다'); }
  { const [, b] = await again(false, (sv, a) => { a.mem.set(AKEY, String(Date.now() - 3600000)); }); assert.equal(b.st().on, true); }
});
T('로그인이 풀린 채 두 시간이 지나면 자료를 지우되, 이 컴퓨터에만 있는 것이 있으면 두지 않고 남긴다', async () => {
  NEW = true; const cut = async (f) => { const sv = server(DATA()), a = pc(sv); await login(a); sv.over = 1; const k = JSON.parse(a.mem.get('ltc-pay.cloud2')); k.exp = 0; a.mem.set('ltc-pay.cloud2', JSON.stringify(k)); const b = pc(sv, a.mem); await b.sync(); assert.equal(b.st().expired, true); if (f) f(b); b.mem.set(AKEY, old()); const c = pc(sv, b.mem); await wait(80); return c; };
  assert.ok(clean(await cut())); assert.equal((await cut((b) => b.edit((d) => { d.org.fax = '새로 고침'; }))).d().org.fax, '새로 고침'); assert.equal((await cut((b) => b.mem.set('ltc-pay.cloud.backup', b.LTC.pack.enc('{"side":"local"}')))).d().staff.length, 60);
});

T('예전 방식으로 쓰다가 서버가 옮겨져도 고치던 것까지 이어지고, 바뀐 기록만 받는다', async () => {
  NEW = false; const old = server(DATA()), a = pc(old), b = pc(old); await login(a); await login(b); a.edit((d) => { d.notes[5].text = '옮기기 전'; }); await a.sync(); await b.sync(); const at = old.row.updated_at;
  const sv = split(old.row.data); sv.at = at; sv.recs.forEach((r) => { r.at = at; }); a.fetch = b.fetch = sv.fetch; b.edit((d) => { d.notes[6].text = '옮기는 사이 고침'; d.org.tel = '02'; });
  await b.sync(); assert.equal(b.st().error, ''); assert.equal(sv.row.data.notes[6].text, '옮기는 사이 고침'); assert.equal(sv.row.data.notes[5].text, '옮기기 전'); assert.ok(sv.sizes.at(-1) < 5000); sv.got = 0; await a.sync(); assert.equal(a.d().notes[6].text, '옮기는 사이 고침'); assert.equal(a.d().notes.length, 400); assert.equal(sv.got, 1, '바뀐 한 건만 받는다');
  b.edit((d) => { d.notes.splice(0, 2); d.notes.reverse(); }); await b.sync(); await a.sync(); assert.deepEqual(a.d().notes.map((x) => x.id), b.d().notes.map((x) => x.id)); assert.deepEqual(JSON.parse(JSON.stringify(a.d())), JSON.parse(JSON.stringify(b.d())));
});
T('기록을 받는 사이에 다른 기기가 저장해도 빠진 기록이 없다', async () => {
  NEW = true; const [sv, a, b] = await both(); a.edit((d) => { for (let i = 0; i < 30; i += 1) d.notes[i].text = `가${i}`; }); await a.sync(); let once = true;
  sv.hook = () => { if (!once) return; once = false; const d = sv.row.data; d.notes[1].text = '사이에'; d.notes.splice(10, 1); d.notes.push({ id: 'late', text: '새것' }); sv.put(d); }; await b.sync(); sv.hook = null; await b.sync(); assert.equal(b.d().notes[1].text, '사이에'); assert.equal(b.d().notes.length, 400); assert.ok(b.d().notes.some((x) => x.id === 'late')); assert.equal(b.d().notes[0].text, '가0');
  const c = pc(sv); sv.got = 0; await login(c); assert.equal(c.d().notes.length, 400); assert.equal(sv.got, 400, '처음 여는 컴퓨터는 모두 받는다');
});

/* ---------- 직원 계정 ---------- */
const PERM = { client: 2, staff: 1, plan: 0, claim: 0, copay: 0, pay: 0, office: 0, eval: 0 };
const crew = () => { const d = DATA(); d.staff.forEach((x) => { x.account = '계좌'; x.contracts = [{ a: 1 }]; }); d.deposits = [{ id: 'd1' }]; d.snotes = [{ id: 'k1', t: 1 }]; d.arch = { visits: { '2025-01': { n: 1, h: 'v' } }, wage: { '2025-01': { n: 1, h: 'WAGEX' } } }; d.months = { '2026-12': { visits: [{ id: 'v' }], work: { s1: { a: 1 } }, copay: {} } }; const sv = split(d); sv.perm = PERM; return sv; };
const enter = async (w, ok) => { const r = await w.LTC.cloud.signIn('m@example.invalid', 'x', ok); if (!r) await w.sync(); return r; };
T('직원으로 로그인하면 볼 수 있는 자료만 컴퓨터에 남고, 고친 것은 서버에 들어간다', async () => {
  const sv = crew(), w = pc(sv); assert.equal(await enter(w), ''); assert.equal(w.d().staff.length, 60); assert.equal(w.d().notes.length, 400); assert.equal(w.d().staff[0].account, undefined); assert.equal(w.d().deposits, undefined); assert.equal(w.d().months['2026-12'].work.s1, undefined); assert.ok(w.d().arch.visits && !w.d().arch.wage);
  assert.equal(w.st().dirty, false); assert.equal(sv.last, undefined); // 들어오기만 해서는 아무것도 올리지 않는다
  const got = sv.got; w.edit((d) => { d.notes[3].text = '직원이 고침'; }); await w.sync(); assert.equal(sv.row.data.notes[3].text, '직원이 고침'); assert.deepEqual(S.units(sv.last), ['notes/n3']); assert.equal(sv.row.data.staff[0].account, '계좌'); assert.equal(sv.row.data.deposits.length, 1); assert.equal(sv.row.data.arch.wage['2025-01'].h, 'WAGEX'); assert.equal(sv.got, got);
});
T('권한이 없는 것을 고치면 서버 값으로 되돌아온다', async () => {
  const sv = crew(), w = pc(sv); await enter(w); w.edit((d) => { d.staff[0].name = '바꿈'; }); await w.sync(); await w.sync(); await w.sync(); assert.equal(w.d().staff[0].name, '예시 s0'); assert.equal(sv.row.data.staff[0].name, '예시 s0'); assert.equal(w.st().dirty, false);
});
T('대표와 직원이 함께 고쳐도 둘 다 남고, 바뀐 기록만 다시 받는다', async () => {
  const sv = crew(), a = pc(sv), w = pc(sv); await login(a); await enter(w); a.edit((d) => { d.notes[1].text = '대표'; }); await a.sync(); const got = sv.got; w.edit((d) => { d.notes[2].text = '직원'; }); await w.sync(); assert.ok(sv.got - got <= 2, String(sv.got - got)); await a.sync();
  assert.equal(sv.row.data.notes[1].text, '대표'); assert.equal(sv.row.data.notes[2].text, '직원'); assert.equal(w.d().notes[1].text, '대표'); assert.equal(a.d().notes[2].text, '직원'); assert.equal(a.d().staff[0].account, '계좌');
});
T('권한을 바꾸면 곧바로 보이는 것이 바뀌고, 계정을 멈추면 자료가 지워진다', async () => {
  const sv = crew(), w = pc(sv); await enter(w); sv.perm = Object.assign({}, PERM, { client: 0, copay: 2 }); await w.sync(); assert.equal((w.d().notes || []).length, 0); assert.equal(w.d().deposits.length, 1); assert.equal(w.st().member.perm.copay, 2); assert.equal(sv.last, undefined);
  sv.off = 1; await w.sync(); assert.equal(w.d().staff.length, 0); assert.equal(w.st().on, false); assert.equal(w.st().member, null);
});
T('고치는 사이에 권한이 바뀌면 올리지 않고 서버 자료로 맞춘다', async () => {
  const sv = crew(); sv.perm = Object.assign({}, PERM, { staff: 2 }); const w = pc(sv); await enter(w); sv.perm = Object.assign({}, PERM, { staff: 2, pay: 2 }); w.edit((d) => { d.staff[0].name = '바꿈'; }); await w.sync(); await w.sync(); assert.equal(sv.row.data.staff[0].account, '계좌'); assert.equal(sv.last, undefined); assert.equal(w.d().staff[0].account, '계좌'); assert.equal(w.st().dirty, false);
});
T('대표 자료가 있던 컴퓨터에서 직원이 로그인하면 먼저 묻고, 나가면 자료를 남기지 않는다', async () => {
  const sv = crew(), w = pc(sv); await login(w); sv.broken = 500; w.edit((d) => { d.org.fax = '못 올림'; }); assert.equal(await w.LTC.cloud.signOut(), 'left'); sv.broken = 0; assert.equal(w.d().staff[0].account, '계좌'); assert.equal(await enter(w), 'replace'); assert.equal(w.d().staff[0].account, '계좌'); assert.equal(w.st().on, false);
  assert.equal(await enter(w, true), ''); assert.equal(w.d().staff[0].account, undefined); w.edit((d) => { d.notes[0].text = '나가기 전'; }); await w.LTC.cloud.signOut(); assert.equal(sv.row.data.notes[0].text, '나가기 전'); assert.equal(w.d().staff.length, 0); assert.equal([...w.mem.values()].some((v) => String(w.LTC.pack.dec(v)).includes('나가기 전')), false);
});
T('직원 로그인이 풀렸다가 같은 사람이 다시 들어오면 못 올린 것을 마저 올리고, 대표가 들어오면 대표 자료를 덮지 않는다', async () => {
  const cut = async () => { const sv = crew(), w = pc(sv); await enter(w); sv.broken = 1; w.edit((d) => { d.notes[0].text = '못 올림'; }); sv.over = 1; const k = JSON.parse(w.mem.get('ltc-pay.cloud2')); k.exp = 0; k.dirty = true; const w2 = pc(sv, [...w.mem].map(([a, b]) => [a, a === 'ltc-pay.cloud2' ? JSON.stringify(k) : b])); await w2.sync(); assert.equal(w2.st().expired, true); sv.over = 0; sv.broken = 0; return [sv, w2]; };
  { const [sv, w] = await cut(); assert.equal(await enter(w), ''); await w.sync(); assert.equal(sv.row.data.notes[0].text, '못 올림'); assert.equal(sv.row.data.staff[0].account, '계좌'); }
  const [sv, w2] = await cut(), n = sv.n; assert.equal(await w2.LTC.cloud.signIn('a@example.invalid', 'x'), 'replace'); assert.equal(await w2.LTC.cloud.signIn('a@example.invalid', 'x', true), ''); await w2.sync(); assert.equal(sv.row.data.staff[0].account, '계좌'); assert.equal(w2.d().staff[0].account, '계좌'); assert.ok(sv.n - n <= 1); assert.equal(sv.row.data.deposits.length, 1); assert.equal(sv.row.data.notes[0].text.includes('못 올림'), false);
});
T('직원 아이디로 로그인하면 비밀번호는 서버 기능이 확인하고, 정한 그대로 보낸다', async () => {
  const sv = crew(), w = pc(sv), url = []; const f = w.fetch; w.fetch = (u, o) => { url.push(u); return f(u, o); }; assert.match(await w.LTC.cloud.signIn('hong01', '0000'), /4번 더/); assert.equal(w.st().on, false); assert.equal(await w.LTC.cloud.signIn('hong01', '1234'), ''); assert.equal(w.st().member.name, '홍길동');
  assert.ok(!url.some((u) => u.includes('grant_type=password'))); assert.deepEqual(JSON.parse(JSON.stringify(sv.crew[1])), { op: 'login', login: 'hong01@staff.linkingheart.kr', pw: '1234' }); assert.equal(await w.LTC.cloud.password('12'), '비밀번호를 4자 이상 넣어 주세요.'); assert.equal(await w.LTC.cloud.password('5678'), ''); assert.equal(sv.pw, '5678');
});
T('2단계 인증을 켠 대표는 번호까지 맞아야 들어가고, 켜기 전 로그인은 자료가 없는 것으로 보지 않는다', async () => {
  const tok = (aal) => `h.${Buffer.from(JSON.stringify({ aal })).toString('base64url')}.s`, sv = server(DATA()), w = pc(sv), f = w.fetch, FA = [{ id: 'f1', status: 'verified', factor_type: 'totp' }, { id: 'f2', status: 'unverified', factor_type: 'totp' }]; let on = true, tried = [];
  const res = (status, body) => ({ ok: status < 300, status, json: async () => body }); w.fetch = (u, o) => {
    const t = String((o.headers || {}).Authorization || ''), two = t.includes(tok('aal2')), fs = on ? FA : []; if (u.includes('grant_type=password')) return res(200, { access_token: tok('aal1'), refresh_token: 'r', expires_in: 3600, user: { id: 'u', factors: fs } });
    if (u.endsWith('/auth/v1/user')) return res(200, { id: 'u', factors: fs }); if (u.includes('/challenge')) { tried.push(u); return res(200, { id: 'c' }); } if (u.endsWith('/verify')) return JSON.parse(o.body).code === '123456' ? res(200, { access_token: tok('aal2'), refresh_token: 'r2', expires_in: 3600, user: { id: 'u', factors: FA } }) : res(422, { error_code: 'mfa_verification_failed' });
    if (on && !two && u.includes('care_payroll_data')) return res(200, []); return f(u, o); };
  assert.equal(await w.LTC.cloud.signIn('a@example.invalid', 'x'), 'code'); assert.equal(w.st().on, false); assert.match(await w.LTC.cloud.code('12'), /여섯 자리/); assert.match(await w.LTC.cloud.code('000000'), /맞지 않습니다/); assert.equal(w.st().on, false); assert.equal(await w.LTC.cloud.code('123 456'), ''); assert.equal(w.st().on, true); assert.ok(w.LTC.store.data.clients.length > 0 || w.LTC.store.data.staff.length > 0); assert.ok(tried.every((x) => x.includes('/f1/'))); assert.match(await w.LTC.cloud.code('123456'), /비밀번호부터/);
  on = false; const b = pc(sv), g = b.fetch; b.fetch = (u, o) => (u.includes('grant_type=password') || u.endsWith('/auth/v1/user') || (on && u.includes('care_payroll_data')) ? w.fetch(u, o) : g(u, o)); assert.equal(await b.LTC.cloud.signIn('a@example.invalid', 'x'), ''); const n = b.LTC.store.data.staff.length; on = true; await b.LTC.cloud.saveNow(); await b.LTC.cloud.useServer().catch(() => {}); assert.equal(b.st().on, false); assert.equal(b.st().expired, true); assert.equal(b.LTC.store.data.staff.length, n);
});
