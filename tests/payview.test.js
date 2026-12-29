/* 직원 급여 화면 모으기. 이름은 모두 지어낸 것이다 */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
['tax-table', 'rates', 'engine', 'payview'].forEach((f) => require(path.join(__dirname, `../assets/js/${f}.js`)));
const LTC = globalThis.LTC, P = LTC.payview;
const visit = (o) => Object.assign({ id: 'v', clientId: 'a', staffId: 's', service: 'care', code: '180', count: 20, sunday: 0, holiday: 0, night: 0 }, o);
const month = (o) => Object.assign(LTC.emptyMonth(), o);
const person = (o) => Object.assign({ id: 's', name: '다온', job: 'caregiver', unit: 'care', payType: 'hourly', hourly: 13000, juhyuIncluded: true, join: '2020-01-01', birth: '1970-05-05' }, o);
const data = (months, staff) => ({ version: 2, org: {}, staff: staff || [person({})], rateOverrides: {}, templates: [], clients: [{ id: 'a', name: '가온', grade: '3', copay: 'general' }, { id: 'b', name: '나래', grade: '1', copay: 'general' }], months });
const near = (a, b, n) => assert.ok(Math.abs(a - b) <= (n || 5), `${a} ~ ${b}`);

test('급여 한 줄: 지급과 공제가 합계와 딱 맞고, 이체 뒤 금액이 바뀌면 알린다', () => {
  const d = data({ '2026-10': month({ visits: [visit({}), visit({ id: 'w', clientId: 'b' })], work: { s: { deduct: [{ name: '가불금', amount: 10000 }] } } }) });
  let m = LTC.computeMonth(d, '2026-10'), [r] = P.payRows(m);
  assert.equal(r.base + r.rest + r.extra, r.gross); assert.equal(r.ins + r.tax + r.others, r.deducted); assert.equal(r.gross - r.deducted, r.net);
  assert.deepEqual([r.job, r.form, r.others, r.outState, r.retireState], ['요양보호사', '시급', 10000, 'none', 'none']);
  d.months['2026-10'].payout = { s: { date: '2026-11-10', amount: r.net } }; [r] = P.payRows(LTC.computeMonth(d, '2026-10')); assert.equal(r.outState, 'done');
  d.months['2026-10'].payout.s.amount += 1; [r] = P.payRows(LTC.computeMonth(d, '2026-10')); assert.equal(r.outState, 'diff');
});

test('수급자별·직원별로 나눈 돈을 다시 더하면 센터 남는 돈과 같다', () => {
  const staff = [person({}), person({ id: 't', name: '라온', bathPay: 30000 }), person({ id: 'o', name: '마루', job: 'social', payType: 'monthly', monthly: 2500000, weekly: 40 })];
  const d = data({ '2026-10': month({ visits: [visit({}), visit({ id: 'w', clientId: 'b', count: 10 }), visit({ id: 'x', clientId: 'b', staffId: 't', staffId2: 's', service: 'bath', code: 'in', count: 4 })], work: { t: { hours: 5 } }, expenses: [{ name: '임차료', amount: 300000 }], income: [{ name: '기타', amount: 50000 }] }) }, staff);
  const m = LTC.computeMonth(d, '2026-10'), x = P.profitRows(m), t = (list) => list.reduce((a, r) => a + r.left, 0);
  assert.equal(x.clients.length, 2); assert.equal(x.staff.length, 3);
  near(t(x.clients) + x.rest.revenue - x.rest.labor + x.rest.other - x.rest.expenses, m.profit);
  near(t(x.staff) + m.revenueParts.staffing + x.rest.other - x.rest.expenses, m.profit);
  assert.ok(x.clients[0].rate <= x.clients[1].rate);
});

test('장기근속: 가족요양은 빼고 세고, 60시간이 안 되면 모자람', () => {
  const d = data({ '2026-09': month({ visits: [visit({ count: 25 })] }), '2026-10': month({ visits: [visit({ count: 5 }), visit({ id: 'f', service: 'family', code: '60', count: 20 })] }) });
  const [r] = P.longRows(d, '2026', (ym) => LTC.computeMonth(d, ym));
  assert.deepEqual([r.cells[8].hours, r.cells[8].state, r.cells[8].amount], [75, 'done', 130000]); assert.deepEqual([r.cells[9].hours, r.cells[9].state], [15, 'short']);
  assert.equal(r.cells[0], null); assert.equal(r.total, 130000);
});

test('인건비 비율은 달마다와 한 해 합계', () => {
  const d = data({ '2026-09': month({ visits: [visit({})] }), '2026-10': month({ visits: [visit({ count: 10 })] }) }), go = (ym) => LTC.computeMonth(d, ym);
  const [r] = P.ratioRows(d, '2026', go), a = go('2026-09').ratios[0], b = go('2026-10').ratios[0];
  assert.deepEqual([r.id, r.cells[8], r.cells[9], r.cells[0]], ['care', a.pct, b.pct, null]); near(r.pct, (a.labor + b.labor) / (a.revenue + b.revenue) * 100, 0.1);
  assert.equal(P.ratioRows(d, '2026', go, () => false).length, 0);
});

test('보수교육비를 넣고 지워도 다른 수당은 그대로', () => {
  const d = data({ '2026-11': month({ work: { s: { allow: [{ name: '명절 상여', amount: 50000 }] } } }) }); d.snotes = [{ id: 'n', clientId: 's', type: 'edu', kind: '보수교육', date: '2026-10-03' }];
  let [r] = P.eduRows(d, '2026', () => false); assert.equal(r.state, 'pay');
  P.setEdu(d.months['2026-11'], 's', 107200); [r] = P.eduRows(d, '2026', () => false); assert.deepEqual([r.state, r.pay], ['done', { ym: '2026-11', amount: 107200 }]);
  P.setEdu(d.months['2026-11'], 's', 0); assert.deepEqual(d.months['2026-11'].work.s.allow, [{ name: '명절 상여', amount: 50000 }]);
  d.snotes = []; assert.equal(P.eduRows(d, '2026', () => true)[0].state, 'todo'); assert.equal(P.eduRows(d, '2026', () => false).length, 0);
});
