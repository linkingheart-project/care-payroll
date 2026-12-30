/* 서버 저장: 가상 서버 하나에 컴퓨터 두 대를 붙여, 고친 부분만 올라가고 서로의 것이 남는지 본다 */
const T = require('node:test'), assert = require('node:assert'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const S = require('../assets/js/sync.js');
const src = ['tax-table', 'rates', 'engine', 'pack', 'store', 'sync', 'cloud'].map((f) => [f, fs.readFileSync(path.join(__dirname, `../assets/js/${f}.js`), 'utf8')]);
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
    if (url.includes('/auth/')) return res(200, { access_token: 'x', refresh_token: 'y', expires_in: 3600, user: { id: 'u' } });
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
