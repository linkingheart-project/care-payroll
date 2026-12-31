/* 급여청구·본인부담금 모으기. 이름은 모두 지어낸 것이다 */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
['tax-table', 'rates', 'engine', 'billing'].forEach((f) => require(path.join(__dirname, `../assets/js/${f}.js`)));
const LTC = globalThis.LTC, B = LTC.billing;
const visit = (o) => Object.assign({ id: 'v', clientId: 'a', staffId: 's', service: 'care', code: '180', count: 10, sunday: 0, holiday: 0, night: 0 }, o);
const month = (o) => Object.assign(LTC.emptyMonth(), o);
const data = (months) => ({ version: 2, org: {}, staff: [], rateOverrides: {}, clients: [{ id: 'a', name: '가온', grade: '3', copay: 'general' }, { id: 'b', name: '나래', grade: '4', copay: 'none' }], months });

test('달 한 줄: 계산 금액과 공단 확정 금액, 입금 상태', () => {
  const d = data({ '2026-10': month({ visits: [visit({}), visit({ id: 'w', clientId: 'b' })] }) }), bill = LTC.computeMonth(d, '2026-10').bills.find((b) => b.client.id === 'a');
  let [a, b] = B.monthRows(d, '2026-10');
  assert.deepEqual([a.self, a.due, a.left, a.state, a.fixed, b.state, b.due], [bill.selfPay, bill.selfPay, bill.selfPay, 'none', false, 'zero', 0]);
  d.months['2026-10'].copay = { fixed: { a: 50000 }, pays: [{ id: 'p', clientId: 'a', date: '2026-11-05', amount: 30000, src: 'bank' }], receipts: { a: { no: '123456789' } } };
  [a] = B.monthRows(d, '2026-10'); assert.deepEqual([a.self, a.calc, a.paid, a.left, a.state, a.receipt, B.howOf(a.pays[0])], [50000, bill.selfPay, 30000, 20000, 'part', '123456789', '계좌이체']);
  d.months['2026-10'].copay.pays.push({ id: 'q', clientId: 'a', date: '2026-11-07', amount: 20000, how: '카드' });
  [a] = B.monthRows(d, '2026-10'); assert.deepEqual([a.left, a.state, B.howOf(a.pays[1])], [0, 'paid', '카드']);
});

test('급여에서 공제하기로 한 달에 통장으로 받으면 받은 만큼은 공제하지 않은 것으로 본다', () => {
  const m = { bills: [{ client: { id: 'a', name: '가온' }, total: 1000, nhis: 850, selfPay: 150, fromPay: 150 }] }, row = (pays) => { const [r] = B.monthRows({ months: { '2026-10': { copay: { pays: pays.map((amount) => ({ clientId: 'a', date: '2026-11-05', amount })) } } } }, '2026-10', m); return [r.fromPay, r.due, r.left, r.can, r.state]; };
  assert.deepEqual(row([]), [150, 0, 0, 150, 'zero']);      // 미납은 아니지만 입금이 오면 맞출 수 있다
  assert.deepEqual(row([150]), [0, 150, 0, 0, 'paid']);
  assert.deepEqual(row([50]), [100, 50, 0, 100, 'paid']);
});

test('더 받은 돈: 모아 보고, 돌려주거나 다른 달로 넘기면 두 달 모두 맞고, 지우면 되돌아간다', () => {
  const mk = () => { const d = data({ '2026-10': month({ visits: [visit({})] }), '2026-11': month({ visits: [visit({})] }) }); d.months['2026-10'].copay = { fixed: { a: 50000 }, pays: [{ id: 'p', clientId: 'a', date: '2026-11-05', amount: 70000 }] }; d.months['2026-11'].copay = { fixed: { a: 60000 }, pays: [{ id: 'q', clientId: 'a', date: '2026-12-05', amount: 40000 }] }; return d; };
  const row = (d, ym) => { const r = B.monthRows(d, ym).find((x) => x.id === 'a'); return [r.paid, r.left, r.state]; }, box = (d) => (ym) => d.months[ym].copay, o = { id: 'z', cid: 'a', ym: '2026-10', date: '2026-12-10', amount: 20000 };
  let d = mk(); assert.deepEqual(B.overs(d).map((x) => [x.ym, x.over, x.done]), [['2026-10', 20000, null]]);
  B.putBack(box(d), Object.assign({ way: '계좌이체' }, o)); assert.deepEqual(row(d, '2026-10'), [50000, 0, 'paid']); assert.deepEqual(row(d, '2026-11'), [40000, 20000, 'part']); assert.deepEqual(B.overs(d).map((x) => [x.over, B.backText(x.done)]), [[20000, '돌려줌']]);
  B.dropBack(d, 'z'); assert.deepEqual(row(d, '2026-10'), [70000, 0, 'over']); assert.equal('backs' in d.months['2026-10'].copay, false);
  B.putBack(box(d), Object.assign({ to: '2026-11' }, o)); assert.deepEqual([row(d, '2026-10'), row(d, '2026-11')], [[50000, 0, 'paid'], [60000, 0, 'paid']]); assert.equal(B.unpaid(d, '2027-01').length, 0); assert.equal(B.overs(d).length, 1);
  const y = B.yearRows(d, '2026')[0]; assert.equal(LTC.sum(y.pays, (p) => p.amount), LTC.sum(y.paid, (p) => p));
  B.dropBack(d, 'z'); assert.deepEqual([row(d, '2026-10')[2], row(d, '2026-11')[2]], ['over', 'part']);
});
test('미납은 이달 앞의 달만, 오래된 달부터', () => {
  const d = data({ '2026-09': month({ visits: [visit({})] }), '2026-10': month({ visits: [visit({})], copay: { fixed: { a: 70000 }, pays: [{ clientId: 'a', date: '2026-11-01', amount: 10000 }] } }), '2026-12': month({ visits: [visit({})] }) });
  const [x, ...rest] = B.unpaid(d, '2026-12'), sep = LTC.computeMonth(d, '2026-09').bills[0].selfPay;
  assert.equal(rest.length, 0); assert.deepEqual(x.months.map((m) => [m.ym, m.left]), [['2026-09', sep], ['2026-10', 60000]]); assert.equal(x.left, sep + 60000);
  const [y] = B.yearRows(d, '2026'); assert.deepEqual([y.due[9], y.paid[9], y.left[9], y.day[9], y.due[0]], [70000, 10000, 60000, '2026-11-01', 0]);
});

test('일정·기록·청구 횟수 견주기', () => {
  const plan = (date, o) => Object.assign({ id: date, clientId: 'a', staffId: 's', service: 'care', date }, o);
  const d = data({ '2026-10': month({ visits: [visit({ count: 3, src: 'claim' }), visit({ id: 'w', clientId: 'b', count: 1 })], plans: [plan('2026-10-01', { done: true }), plan('2026-10-02'), plan('2026-10-30'), plan('2026-10-05', { service: 'bath', done: true })] }) });
  const r = B.compare(d, '2026-10', '2026-10-15'), of = (c, s) => r.find((x) => x.clientId === c && x.service === s);
  assert.deepEqual([of('a', 'care').plan, of('a', 'care').done, of('a', 'care').miss, of('a', 'care').claim, of('a', 'care').state, of('a', 'care').src], [3, 1, 1, 3, 'same', true]);
  assert.deepEqual([of('a', 'bath').state, of('b', 'care').state], ['noclaim', 'noplan']);
  d.months['2026-10'].visits[0].count = 5; const x = B.compare(d, '2026-10', '2026-10-15').find((y) => y.clientId === 'a' && y.service === 'care'); assert.deepEqual([x.state, x.gap, x.staff.s], ['diff', 2, { plan: 3, done: 1, claim: 5 }]);
});

test('본인부담금 계산기는 달 계산과 같은 금액을 낸다', () => {
  const d = data({ '2026-10': month({ visits: [visit({ count: 40 })] }) }), b = LTC.computeMonth(d, '2026-10').bills[0], q = B.quote(d, '2026-10', { grade: '3', copay: 'general', visits: [{ service: 'care', code: '180', count: 40 }] });
  assert.deepEqual([q.cost, q.limit, q.over, q.inside, q.pay], [b.total, b.limit, b.over, b.copay, b.selfPay]); assert.ok(q.over > 0);
  assert.equal(B.quote(d, '2026-10', { grade: '3', copay: 'none', visits: [] }).pay, 0);
});

test('연간 현황: 달마다 급여비용·부담금·입금과 직원 급여', () => {
  const d = data({ '2026-10': month({ visits: [visit({}), visit({ id: 'w', clientId: 'b' })], copay: { pays: [{ clientId: 'a', date: '2026-11-05', amount: 10000 }] } }) }), y = B.yearSum(d, '2026'), m = LTC.computeMonth(d, '2026-10'), o = y[9], bill = m.bills.find((b) => b.client.id === 'a');
  assert.deepEqual([y.length, y[0].total, y[0].clients, o.clients, o.n, o.paid], [12, 0, 0, 2, 1, 10000]);
  assert.deepEqual([o.total, o.nhis, o.self, o.left], [LTC.sum(m.bills, (b) => b.total), LTC.sum(m.bills, (b) => b.nhis), bill.selfPay, bill.selfPay - 10000]);
  assert.equal(o.gross - o.cut, o.net); assert.equal(o.total, o.nhis + o.self);
});
