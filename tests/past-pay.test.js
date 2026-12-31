const test = require('node:test'), assert = require('node:assert'), path = require('path'), J = path.join(__dirname, '..', 'assets', 'js');
['tax-table', 'rates', 'engine'].forEach((f) => require(path.join(J, `${f}.js`))); const LTC = require(path.join(J, 'past-pay.js')), P = (LTC.pastPay || globalThis.LTC.pastPay), E = globalThis.LTC;
const row = (id, o) => Object.assign({ id, n: '가람', job: '요양보호사', k: '시급제', h: 60, pay: { 기본급: 600000, 주휴수당: 120000, 연차수당: 30000, '식대(비과세)': 50000, 장기근속장려금: 60000 }, ded: { 국민연금: 30000, 건강보험: 20000, 장기요양보험: 2000, 고용보험: 5000, 소득세: 1000, 지방소득세: 100, 가족요양본인부담금: 40000 }, org: { 국민연금: 30000, 건강보험: 20000, 산재보험: 6000, 퇴직적립금: 70000 }, sum: 860000, cut: 98100, net: 761900 }, o);
const data = () => ({ org: {}, staff: [{ id: 's1', name: '가람', job: 'caregiver', join: '2022-11-01', ins: {} }, { id: 's2', name: '나래', job: 'caregiver', join: '2022-11-01', ins: {} }], clients: [], templates: [], months: { '2022-11': { visits: [], stays: [], work: { s1: { ot: 0 } }, expenses: [], income: [] } }, rateOverrides: {} });
test('급여대장의 금액이 그대로 나온다', () => {
  const p = P.person(null, row('s1'), '2022-11', { id: 's1', name: '가람', job: 'caregiver' });
  assert.deepStrictEqual([p.gross, p.deducted, p.net, p.worker.total, p.tax, p.localTax, p.others, p.employer.total, p.severance, p.laborCost, p.nontax], [860000, 98100, 761900, 57000, 1000, 100, 40000, 56000, 70000, 986000, 50000]);
  assert.deepStrictEqual(p.lines.map((l) => l.key), ['base', 'juhyu', 'annual', 'meal', 'longevity']); assert.strictEqual(p.noPay, false);
});
test('한 달: 명단에 없는 사람도 급여대장대로 나오고 합계가 맞는다', () => {
  const D = data(), m = E.computeMonth(D, '2022-11'), o = P.over(m, [row('s1'), row('', { n: '다솜' })], null, D.staff);
  assert.strictEqual(o.pays.length, 2); assert.strictEqual(o.noPay, 0); assert.strictEqual(o.cost.wage, 1720000); assert.strictEqual(o.cost.labor, 986000 * 2); assert.strictEqual(o.net, 761900 * 2); assert.strictEqual(o.revenue.total, 120000); assert.ok(o.part);
  assert.strictEqual(m.pays.some((p) => p.ledger), false);
});
test('아직 불러오지 못했으면 합계만 쓴다', () => { const D = data(), o = P.over(E.computeMonth(D, '2022-11'), null, { sum: 10, org: 3, net: 8 }, D.staff); assert.deepStrictEqual([o.ledger.wait, o.cost.labor, o.net, o.pays.length], [true, 13, 8, 0]); });
test('2025년까지는 언제나, 그 뒤는 급여계약이 없는 달만, 마감한 달은 그대로', () => { const f = (ym, gross, closed) => P.applies({ ym, month: { closed }, pays: [{ gross }] }); assert.deepStrictEqual([f('2023-01', 5), f('2026-03', 5), f('2026-03', 0), f('2023-01', 5, 'x')], [true, false, true, false]); });
