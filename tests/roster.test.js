const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
['tax-table.js', 'rates.js', 'engine.js', 'client-flow.js', 'roster.js'].forEach((f) => require(path.join(__dirname, '..', 'assets', 'js', f)));
const R = globalThis.LTC.roster;
const c = (id, name, o) => Object.assign({ id, name }, o), flow = (s, e, why) => ({ service: { date: s }, ...(e ? { end: { date: e, memo: why || '' } } : {}) });
const data = () => ({ months: { '2026-12': { visits: [{ clientId: 'a', service: 'care' }, { clientId: 'd', service: 'family' }], plans: [{ clientId: 'a', service: 'care' }] } },
  clients: [c('a', '가', { grade: '2', copay: 'general', birth: '1940-12-05', certFrom: '2026-02-01', certTo: '2027-01-31', flow: flow('2024-01-01'), history: [{ at: '2026-02-03', field: 'grade', from: '3', to: '2' }] }),
    c('b', '나', { grade: '4', copay: 'cut60', birth: '1950-12-31', certFrom: '2025-06-01', certTo: '2030-05-31', flow: flow('2024-03-01'), history: [{ at: '2025-06-01', field: 'grade', from: '3', to: '4' }] }),
    c('c', '다', { grade: '3', copay: 'cut40', birth: '1930-01-01', certFrom: '2025-07-01', certTo: '2026-12-01', flow: flow('2024-03-01', '2026-06-30', '사망') }),
    c('d', '라', { grade: '', birth: '', certFrom: '2026-03-01', flow: {} }),
    c('e', '마', { grade: '1', certFrom: '2026-03-01', certTo: '2027-02-28', flow: flow('2026-01-10'), past: [{ from: '2025-01-01', to: '2025-05-01', flow: { end: { memo: '장기입원' } } }] }), c('z', '')],
  respites: [{ id: 'r1', clientId: 'e', kind: 'day', date: '2026-04-01', time: '09:00' }, { id: 'r2', clientId: 'e', kind: 'day', date: '2026-04-02' }, { id: 'r3', clientId: 'e', kind: 'short', date: '2026-08-02', days: 3 }, { id: 'r4', clientId: 'e', kind: 'short', date: '2025-08-02', days: 9 }] });
const ids = (l) => l.map((x) => (x.c || x).id).join('');
test('생일·급여 시작·종결 명단', () => {
  const d = data(); assert.equal(ids(R.births(d, '2026-12')), 'ab'); assert.equal(R.births(d, '2026-12')[0].age, 86);
  assert.deepEqual(R.starts(d, 2024).map((x) => x.c.id), ['a', 'b', 'c']); assert.deepEqual(R.starts(d, 2026).map((x) => [x.c.id, x.again]), [['e', true]]); assert.equal(ids(R.starts(d, 2025)), 'e');
  assert.deepEqual(R.ends(d, 2026).map((x) => [x.c.id, x.why, x.from]), [['c', '사망', '2024-03-01']]); assert.equal(R.ends(d, 2025)[0].why, '장기입원');
});
test('달마다 통계는 그달 이용한 분만 세고 합이 맞는다', () => {
  const s = R.monthly(data(), '2026-12', '2026-12-30'); assert.equal(ids(s.list), 'abde');
  assert.equal(s.grid.reduce((a, g) => a + g.all.length, 0), 4); s.grid.forEach((g) => assert.equal(g.cells.reduce((a, l) => a + l.length, 0), g.all.length));
  assert.equal(s.ages.reduce((a, x) => a + x[1].length, 0), 4); assert.deepEqual(s.work.map((x) => x[1].length), [1, 3, 2, 2]); assert.equal(ids(R.using(data(), '2026-05')), 'abce');
});
test('인정 만료는 이용 중인 분 가운데 지났거나 석 달 안', () => assert.deepEqual(R.expiring(data(), '2026-12-30').map((x) => [x.c.id, x.left]), [['a', 32], ['e', 60]]));
test('등급 유지·호전율은 6개월 이상 이용하고 갱신한 분만 센다', () => {
  const g = R.grades(data(), '2024-01-01', '2026-12-30'); assert.deepEqual(g.rows.map((r) => [r.c.id, r.st]), [['a', 'down'], ['c', 'same'], ['b', 'up']]);
  assert.deepEqual([g.good, g.pct, g.score], [2, 67, 0.75]); assert.equal(R.grades(data(), '2020-01-01', '2020-12-31').pct, null);
});
test('가족휴가는 종일 방문요양 2회를 1일로, 한 해 12일까지', () => {
  const x = R.restRows(data(), 2026)[0]; assert.deepEqual(x.list.map((l) => [l.used, l.left]), [[0.5, 11.5], [1, 11], [4, 8]]); assert.equal(R.restLeft(data(), 'e', 2026, 'r3'), 11); assert.equal(R.restLeft(data(), 'e', 2025), 3);
  assert.equal(R.restOk({ grade: '3' }, {}), false); assert.equal(R.restOk({ grade: '3' }, { dementia: true }), true); assert.equal(R.restOk({ grade: '2' }), true);
});
