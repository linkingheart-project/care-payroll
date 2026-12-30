const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
['tax-table.js', 'rates.js', 'engine.js', 'leave.js'].forEach((f) => require(path.join(__dirname, '..', 'assets', 'js', f)));
const V = globalThis.LTC.leave, s = { id: 's', join: '2025-01-01', pauses: [{ from: '2026-07-01', to: '', why: '육아휴직' }, { from: '2026-01-10', to: '2026-02-09', why: '질병휴직' }] };
test('휴직 기간에 든 날', () => {
  assert.deepEqual(V.pausesOf(s).map((p) => p.from), ['2026-01-10', '2026-07-01']); assert.equal(V.pauseOn(s, '2026-02-09').why, '질병휴직'); assert.equal(V.pauseOn(s, '2026-02-10'), null); assert.equal(V.pauseOn(s, '2030-01-01').why, '육아휴직'); assert.equal(V.pauseOn({}, '2026-01-01'), null);
  assert.equal(V.pauseAll(s, '2026-07-01', '2026-09-30'), true); assert.equal(V.pauseAll(s, '2026-01-01', '2026-01-20'), false); assert.equal(V.pauseAll(s, '2026-02-01', '2026-03-01'), false);
  assert.equal(V.pauseAll({ pauses: [{ from: '2026-01-01', to: '2026-01-31' }, { from: '2026-02-01', to: '2026-03-31' }] }, '2026-01-01', '2026-03-31'), true);
});
test('겹치거나 입사 앞인 휴직은 넣지 않는다', () => {
  assert.match(V.pauseBad(s, { from: '2026-02-01', to: '2026-03-01' }), /겹칩니다/); assert.match(V.pauseBad(s, { from: '2026-05-01', to: '' }), /겹칩니다/); assert.match(V.pauseBad(s, { from: '2024-05-01', to: '2024-06-01' }), /입사일/); assert.match(V.pauseBad(s, { from: '2026-05-01', to: '2026-04-01' }), /빠릅니다/);
  assert.equal(V.pauseBad(s, { from: '2026-05-01', to: '2026-06-30' }), ''); assert.equal(V.pauseBad(s, { from: '2026-07-01', to: '2026-12-31' }, s.pauses[0]), '');
});
test('휴직 동안 남은 방문은 끝낸 것과 마감한 달을 뺀다', () => {
  const v = (date, o) => Object.assign({ id: date, date, staffId: 's' }, o), d = { months: { '2026-07': { plans: [v('2026-07-02'), v('2026-07-03', { done: true }), v('2026-07-04', { staffId: 'x', staffId2: 's' })] }, '2026-08': { closed: true, plans: [v('2026-08-01')] }, '2026-06': { plans: [v('2026-06-30')] } } };
  assert.equal(V.pauseVisits(d, s, s.pauses[0]).length, 2);
});
