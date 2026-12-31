/* 고친 부분만 올리기: 바뀐 묶음만 담는지, 합치면 똑같아지는지, 두 컴퓨터가 함께 고쳐도 남는지 */
const test = require('node:test'), assert = require('node:assert'), S = require('../assets/js/sync.js');
const base = () => ({ version: 2, org: { name: '예시', tel: '1' }, staff: [{ id: 'a', n: 1 }, { id: 'b', n: 2 }, { id: 'c', n: 3 }], notes: [], months: { '2026-11': { visits: [1], work: { a: 1 } }, '2026-12': { visits: [2], closed: null } }, claimLog: [{ x: 1 }], sample: false });
const copy = (o) => JSON.parse(JSON.stringify(o)), eq = (a, b) => assert.equal(S.text(a), S.text(b));
const go = (f) => { const a = base(), b = copy(a); f(b); const p = S.diff(S.digest(a), b); if (p) eq(S.merge(a, copy(p)), b); else eq(a, b); return p; };
test('안 바뀌면 보낼 것이 없고, 이름 순서만 다른 것은 바뀐 것이 아니다', () => {
  assert.equal(go(() => {}), null); const a = base(); assert.equal(S.diff(S.digest(a), Object.fromEntries(Object.entries(a).reverse())), null);
  assert.equal(S.diff(S.digest(a), Object.assign(base(), { loadError: true, none: undefined })), null);
});
test('한 건을 고치면 그 한 건만 담는다', () => {
  const p = go((d) => { d.staff[1].n = 9; }); assert.deepEqual(S.units(p), ['staff/b']); assert.equal(p.lists.staff.order, undefined);
  assert.deepEqual(S.units(go((d) => { d.months['2026-12'].visits.push(3); })), ['months/2026-12/visits']); assert.deepEqual(S.units(go((d) => { d.org.tel = '2'; })), ['org/tel']);
});
test('넣기·지우기·순서·비우기·새 묶음이 그대로 합쳐진다', () => {
  [(d) => d.staff.push({ id: 'd' }), (d) => d.staff.unshift({ id: 'd' }), (d) => d.staff.reverse(), (d) => d.staff.splice(1, 1), (d) => { d.staff = []; }, (d) => d.notes.push({ id: 'n' }), (d) => { d.months['2027-01'] = { visits: [] }; },
    (d) => { delete d.months['2026-11']; }, (d) => { delete d.months['2026-12'].closed; }, (d) => { d.attend = { '2026-12-30': { a: { in: '09:00' } } }; }, (d) => { delete d.claimLog; }, (d) => { d.claimLog.push({ x: 2 }); }, (d) => { d.staff[0] = { id: 'z' }; d.staff.reverse(); d.org = {}; },
    (d) => { d.staff.push({ n: 1 }); }, (d) => { d.months = {}; }, (d) => { d.org = null; }].forEach(go);
});
test('두 컴퓨터가 서로 다른 것을 고치면 둘 다 남는다', () => {
  const a = base(), h = S.digest(a), one = copy(a), two = copy(a); one.staff[0].n = 7; one.staff.push({ id: 'x' }); two.staff[2].n = 8; two.org.tel = '5'; two.staff.push({ id: 'y' });
  const p = S.diff(h, one), q = S.diff(h, two); assert.equal(S.clash(p, q), 0); const m = S.merge(S.merge(a, p), q);
  assert.deepEqual(m.staff, [{ id: 'a', n: 7 }, { id: 'b', n: 2 }, { id: 'c', n: 8 }, { id: 'x' }, { id: 'y' }]); assert.equal(m.org.tel, '5');
});
test('같은 것을 고치면 겹친 것으로 센다', () => {
  const h = S.digest(base()), f = (g) => { const d = base(); g(d); return S.diff(h, d); };
  assert.equal(S.clash(f((d) => { d.staff[0].n = 7; }), f((d) => { d.staff[0].n = 8; })), 1); assert.equal(S.clash(f((d) => { delete d.months['2026-12']; }), f((d) => { d.months['2026-12'].visits = []; })), 1); assert.equal(S.clash(f((d) => { d.months['2026-12'].visits = []; }), f((d) => { delete d.months['2026-12']; })), 1);
});
test('마구 고쳐 본 300번도 똑같이 합쳐진다', () => {
  let r = 7; const n = (k) => { r = (r * 48271) % 2147483647; return r % k; };
  for (let i = 0; i < 300; i += 1) go((d) => { for (let j = 0; j < 4; j += 1) { const w = n(6); if (w === 0) d.staff.splice(n(4), 0, { id: 'q' + i + j }); else if (w === 1) d.staff.splice(n(4), 1); else if (w === 2) d.staff.sort(() => n(3) - 1); else if (w === 3) d.months['2026-1' + n(3)] = { visits: [n(9)] }; else if (w === 4) d.org['k' + n(3)] = n(9); else if (d.staff[0]) d.staff[0].n = n(99); } });
});
test('큰 묶음은 나눠 보내도 한 번에 보낸 것과 같다', () => {
  const was = { notes: [{ id: 'a', t: 1 }, { id: 'b', t: 1 }, { id: 'c', t: 1 }], staff: [{ id: 's' }], org: { n: 1 } }, now = JSON.parse(JSON.stringify(was));
  now.notes.splice(1, 1); now.notes[0].t = 2; for (let i = 0; i < 300; i += 1) now.notes.push({ id: 'n' + i, t: '글'.repeat(50) }); now.staff.push({ id: 's2' }); now.org.n = 2;
  let base = S.digest(was), srv = was, p = S.diff(base, now), n = 0, part; while ((part = S.piece(p, 3000))) { n += 1; assert.ok(JSON.stringify(part).length < 3200); srv = S.merge(srv, part); base = S.advance(base, part); assert.deepEqual(base, S.digest(srv)); p = S.diff(base, now); }
  assert.ok(n > 5); assert.deepEqual(S.merge(srv, p), now); assert.equal(S.piece({ v: 1, keys: { x: 'z'.repeat(9000) }, drop: [], lists: {}, maps: {}, deep: {} }, 3000), null);
});
test('다른 기기에서 지운 것은 이 기기에서 고쳤어도 되살아나지 않는다', () => {
  const a = base(), h = S.digest(a), one = copy(a), two = copy(a); one.staff[0].n = 5; one.staff[1].n = 6; two.staff.splice(0, 1);
  const p = S.diff(h, one), q = S.diff(h, two); assert.equal(S.giveWay(p, q), 1); assert.deepEqual(S.merge(two, p).staff, [{ id: 'b', n: 6 }, { id: 'c', n: 3 }]);
  const only = copy(a); only.staff[0].n = 5; const r = S.diff(h, only); assert.equal(S.giveWay(r, q), 1); assert.equal(S.none(r), true); assert.equal(S.giveWay(null, q), 0);
});
test('합친 수급자의 옛 등록이 다시 올라와도 남긴 분에게 모은다', () => {
  const d = { clients: [{ id: 'new', name: '가나다', was: ['old'] }, { id: 'old', name: '가나다' }, { id: 'z' }], notes: [{ id: 'n1', type: 'duty', clientId: 'new', date: '1', text: 't', staffId: 's' }, { id: 'n2', type: 'duty', clientId: 'old', date: '1', text: 't', file: { path: 'p' } }, { id: 'n3', type: 'plan', clientId: 'old', date: '2' }, { id: 'n4', clientId: 'z' }],
    formDocs: [{ id: 'ag-new', pid: 'new' }, { id: 'ag-old', pid: 'old' }], months: { '2026-12': { visits: [{ id: 'v1', clientId: 'new', staffId: 'a', date: '3' }, { id: 'v2', clientId: 'old', staffId: 'b', date: '3' }, { id: 'v3', clientId: 'old', staffId: 'a', date: '3' }], copay: { fixed: { new: 1, old: 2 } } } } };
  assert.ok(S.fold(d) > 0); assert.deepEqual(d.clients.map((c) => c.id), ['new', 'z']); assert.deepEqual(d.notes.map((n) => n.id + n.clientId), ['n1new', 'n3new', 'n4z']);
  assert.deepEqual(d.formDocs, [{ id: 'ag-new', pid: 'new' }]); assert.deepEqual(d.months['2026-12'].visits.map((v) => v.id), ['v1', 'v2']); assert.deepEqual(d.months['2026-12'].copay.fixed, { new: 1 });
  assert.ok(!JSON.stringify(Object.assign({}, d, { clients: [] })).includes('old')); assert.equal(S.fold(d), 0);
  const stale = { clients: [{ id: 'new' }, { id: 'old' }], notes: [] }; assert.ok(S.fold(stale, d) > 0); assert.deepEqual(stale.clients, [{ id: 'new', was: ['old'] }]); assert.equal(S.fold({ clients: [{ id: 'q' }] }), 0);
});
