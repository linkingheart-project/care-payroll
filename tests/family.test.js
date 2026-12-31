const test = require('node:test'), assert = require('node:assert'), path = require('path');
['tax-table', 'rates', 'engine', 'store', 'schedule', 'copay', 'billing', 'family'].forEach((f) => { try { require(path.join(__dirname, '../assets/js', f + '.js')); } catch (e) { if (f !== 'store') throw e; } });
const L = globalThis.LTC, F = L.family, T = '2026-12-31';
const data = { org: { name: '예시센터', tel: '02-000-0000', owner: '한나래' }, staff: [{ id: 's1', name: '윤새봄', account: '1' }], clients: [{ id: 'c1', name: '강보리', birth: '1940-01-01', no: 'L0000000001', memo: '비밀', fam: { id: 'a'.repeat(64) } }, { id: 'c2', name: '나들꽃' }], months: { '2026-12': { plans: [
  { id: 'p1', clientId: 'c1', staffId: 's1', service: 'care', code: '60', date: '2026-12-30', time: '09:00', done: true, from: '09:03', to: '10:04', note: '기록 내용' }, { id: 'p2', clientId: 'c1', staffId: 's1', service: 'care', code: '60', date: '2026-12-29', time: '09:00' }, { id: 'p3', clientId: 'c2', staffId: 's1', service: 'care', code: '60', date: '2026-12-30', time: '11:00' }, { id: 'p4', clientId: 'c1', staffId: 's1', service: 'care', code: '60', date: '2026-11-01', time: '09:00' }] }, '2027-01': { plans: [{ id: 'p5', clientId: 'c1', staffId: 's1', service: 'bath', code: 'none', date: '2027-01-02', time: '14:00' }] } } };
test('보호자 열람: 앞뒤 네 주의 그분 방문만, 다녀간 것은 실제 시각으로 보낸다', () => {
  assert.deepEqual(F.span(T), ['2026-11-30', '2027-01-31']); assert.deepEqual(F.monthsOf(T), ['2026-11', '2026-12', '2027-01']);
  assert.deepEqual(F.visits(data, 'c1', T), [['2026-12-29', '09:00', '10:00', '방문요양', '윤새봄', 'ask'], ['2026-12-30', '09:03', '10:04', '방문요양', '윤새봄', 'done'], ['2027-01-02', '14:00', '', '방문목욕', '윤새봄', 'plan']]);
});
test('보호자 열람: 기록 내용, 인정번호, 메모, 다른 분 자료는 나가지 않는다', () => {
  const p = JSON.stringify(F.pack(data, data.clients[0], { cost: false }, T)); ['기록 내용', 'L0000000001', '비밀', '나들꽃', '한나래', '1940'].forEach((x) => assert.ok(!p.includes(x), x)); assert.equal(JSON.parse(p).months.length, 0);
  assert.equal(F.birthOf(data.clients[0]), '400101'); assert.match(F.lack(data, data.clients[1]), /생년월일/); assert.equal(F.lack(data, data.clients[0]), '');
});
test('보호자 열람: 고른 달부터 지난달까지, 받은 기록이 없는 달은 못 냈다고 하지 않는다', () => {
  const was = L.billing, row = (o) => Object.assign({ id: 'c1', total: 1000, nhis: 850, self: 150, due: 150, ded: 0, paid: 0, left: 150, state: 'none', pays: [], backs: [] }, o), R = { '2026-08': row({}), '2026-09': row({}), '2026-10': row({ due: 0, left: 0, ded: 150, state: 'zero' }), '2026-11': row({ paid: 100, left: 50, state: 'part', pays: [{ date: '2026-12-05', amount: 100, how: '현금' }] }), '2026-12': row({}) };
  L.billing = Object.assign({}, was, { monthsWith: () => Object.keys(R), monthRows: (d, ym) => [R[ym]], blankMonth: (d, ym) => ym === '2026-09' });
  try { assert.deepEqual(F.months(data, 'c1', '2026-09', T).map((m) => [m.ym, m.st, m.left, m.pays]), [['2026-11', 'part', 50, [['2026-12-05', 100, '현금']]], ['2026-10', 'ded', 0, []], ['2026-09', 'ask', 0, []]]); } finally { L.billing = was; }
});
test('보호자 열람: 내용이 바뀐 주소만 새로 맞춘다', async () => {
  const c = data.clients[0], h = await F.hash(F.pack(data, c, c.fam, T), '400101'), r = (o) => [Object.assign({ id: c.fam.id, state: 'seen', hash: h }, o)];
  assert.equal((await F.stale(data, r({}), T)).length, 0); assert.equal((await F.stale(data, r({ hash: 'x' }), T)).length, 1); assert.equal((await F.stale(data, r({ state: 'late' }), T)).length, 1); assert.equal((await F.stale(data, r({ state: 'shut', hash: 'x' }), T)).length, 0);
});
