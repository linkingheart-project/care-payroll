/* 인건비 지출내역. 이름과 금액은 모두 지어낸 것이다 */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
['tax-table', 'rates', 'engine', 'past-pay', 'payratio'].forEach((f) => require(path.join(__dirname, `../assets/js/${f}.js`)));
const LTC = globalThis.LTC, R = LTC.payratio;
const visit = (o) => Object.assign({ id: 'v', clientId: 'a', staffId: 's', service: 'care', code: '180', count: 20, sunday: 0, holiday: 0, night: 0 }, o);
const month = (o) => Object.assign(LTC.emptyMonth(), o);
const person = (o) => Object.assign({ id: 's', name: '다온', job: 'caregiver', unit: 'care', payType: 'hourly', hourly: 13000, juhyuIncluded: true, join: '2020-01-01', birth: '1970-05-05' }, o);
const staff = () => [person({}), person({ id: 't', name: '라온', bathPay: 30000 }), person({ id: 'o', name: '마루', job: 'social', payType: 'monthly', monthly: 2500000, weekly: 40 }), person({ id: 'd', name: '아라', job: 'director', payType: 'monthly', monthly: 3000000 })];
const data = (o) => ({ version: 2, org: {}, staff: staff(), rateOverrides: {}, templates: [], clients: [{ id: 'a', name: '가온', grade: '3', copay: 'general' }, { id: 'b', name: '나래', grade: '1', copay: 'general' }], months: { '2026-10': month(Object.assign({ visits: [visit({}), visit({ id: 'w', clientId: 'b', count: 10, service: 'family', code: '60' }), visit({ id: 'x', clientId: 'b', staffId: 't', staffId2: 's', service: 'bath', code: 'in', count: 4 })] }, o)) } });

test('심사결정금액: 올린 공단 자료에서 본인부담금과 가산을 나눈다', () => {
  const m = LTC.computeMonth(data({ claimed: { a: { care: [1000000, 90000, 40000] }, b: { care: [500000, 0, 20000], bath: [300000, 45000, 10000] } } }), '2026-10'), x = R.auto(m, 'care'), c = R.calc(x);
  assert.deepEqual(x.claim, { cost: 1350000, add: 60000, xcost: 0, xadd: 0, self: 90000 }); assert.deepEqual([x.from, x.clients, c.cost, c.add, c.base], ['claimed', 2, 1440000, 60000, 1500000]);
  assert.deepEqual(R.auto(m, 'bath').claim, { cost: 245000, add: 10000, xcost: 0, xadd: 0, self: 45000 });
});
test('공단 자료가 없으면 방문 실적의 급여비용을 쓴다', () => {
  const m = LTC.computeMonth(data(), '2026-10'), all = R.KINDS.reduce((a, [k]) => { const c = R.calc(R.auto(m, k)); return a + c.cost + c.add; }, 0); assert.equal(R.auto(m, 'care').from, 'calc');
  assert.ok(Math.abs(all - (m.revenue.benefit + m.visits.reduce((a, x) => a + (x.rev.severe || 0) + (x.rev.nurse || 0), 0))) <= 3);
});
test('인건비: 급여유형마다 나눈 금액을 더하면 급여대장과 같고 시설장은 넣지 않는다', () => {
  const m = LTC.computeMonth(data(), '2026-10'), care = R.auto(m, 'care').rows, bath = R.auto(m, 'bath').rows, t = (x) => Object.values(x).reduce((a, r) => a + R.payOf(r), 0), want = m.pays.filter((p) => p.staff.job !== 'director').reduce((a, p) => a + p.laborCost, 0);
  assert.ok(Math.abs(t(care) + t(bath) - want) <= 6); assert.deepEqual([care.care.n, care.social.n, bath.care.n], [1, 1, 2]); assert.equal(bath.social, undefined);
  m.ratios.forEach((r) => assert.ok(Math.abs(t(r.id === 'care' ? care : bath) - r.labor) <= 6));
});
test('비율은 둘째 자리에서 반올림하고 ③과 겸직하지 않은 사람의 ⑩은 넣지 않는다', () => {
  const x = R.blank('care'); x.claim = { cost: 800, add: 100, xcost: 50, xadd: 10, self: 100 }; Object.assign(x.rows.care, { wage: 700, ins: 50, ret: 25, dualPay: 999 });
  assert.deepEqual(R.calc(x), { cost: 950, add: 110, labor: 775, base: 1000, pct: 77.5 }); x.rows.care.dual = true; assert.equal(R.calc(x).labor, 1774);
  assert.equal(R.need(775, 1000, 87), 95); assert.equal(R.need(870, 1000, 87), 0); assert.equal(R.calc(R.blank('bath')).pct, null);
});
test('사회복지사 등 인정 인원', () => assert.deepEqual([14, 15, 29, 30, 59, 60, 117].map(R.allowed), [0, 1, 1, 2, 2, 3, 4]));
test('저장하고 지워도 다른 급여유형과 신고 표시는 그대로', () => {
  const d = data(), m = d.months['2026-10'], x = R.blank('care'); m.filed = { 'hire:s': '2026-10-05' }; x.claim.cost = 100; x.rows.care.wage = 90;
  R.keep(m, 'care', x, { long: 'care' }, '2026-11-05'); R.keep(m, 'bath', R.blank('bath'), { long: 'care' }, '2026-11-05'); x.rows.care.wage = 1;
  assert.equal(R.saved(d, '2026-10', 'care').rows.care.wage, 90); assert.deepEqual(R.grants(d, '2026-10'), { long: 'care' });
  const y = R.yearOf(d, '2026', 'care', (ym) => LTC.computeMonth(d, ym)); assert.deepEqual([y.cells[9].src, y.cells[9].pct, y.pct, y.months, y.cells[0].pct], ['saved', 90, 90, 1, null]);
  R.drop(m, 'care'); assert.equal(R.saved(d, '2026-10', 'care'), null); assert.ok(R.saved(d, '2026-10', 'bath')); R.drop(m, 'bath'); assert.deepEqual(m.filed, { 'hire:s': '2026-10-05' });
  assert.equal(R.yearOf(d, '2026', 'care', (ym) => LTC.computeMonth(d, ym)).cells[9].src, 'calc');
});
test('명세서를 여기서 보내지 않은 달은 파일로 올린 급여대장을 쓰고, 끝나지 않은 달은 비운다', () => {
  assert.deepEqual([R.useFile({}, true), R.useFile({ slips: { s: {} } }, true), R.useFile({ closed: 'x' }, true), R.useFile({}, null)], [true, false, false, false]);
  const d = data(), go = (ym) => LTC.computeMonth(d, ym), at = (t) => R.yearOf(d, '2026', 'care', go, null, null, t).cells[9].pct; assert.equal(at('2026-10'), null); assert.ok(at('2026-11') > 0);
});
