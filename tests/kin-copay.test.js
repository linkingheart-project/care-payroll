/* 2027년 1월 급여부터 가족요양 본인부담금 공제를 통장 입금으로 정하기, 더 받은 돈의 사유와 비급여 이용 */
const test = require('node:test'), assert = require('node:assert/strict');
['tax-table', 'rates', 'engine', 'billing'].forEach((f) => require(require('node:path').join(__dirname, `../assets/js/${f}.js`)));
const L = globalThis.LTC, B = L.billing;
const month = (o) => Object.assign({ work: {}, visits: [], stays: [], expenses: [], income: [], filed: {}, closed: null }, o);
const deal = (copayDeduct) => ({ id: 'k1', from: '2027-01', to: '2027-12', target: 'family', code: '60', payType: 'visit', perVisit: 20000, hourly: 0, copayDeduct, juhyuIncluded: true, annualIncluded: true });
const make = (deduct, o) => ({ org: {}, rateOverrides: {}, staff: [{ id: 's', name: '가상직원', job: 'caregiver', join: '2020-01-01', payType: 'hourly', hourly: 0, contracts: [deal(deduct)] }], clients: [{ id: 'c', name: '가상수급', grade: '3', copay: 'general' }], deposits: (o || {}).deposits || [], months: { [(o || {}).ym || '2027-01']: month({ visits: [{ id: 'v', staffId: 's', clientId: 'c', service: 'family', code: '60', count: 20 }], copay: { pays: (o || {}).pays || [] } }) } });
const run = (d, ym) => { const m = L.computeMonth(d, ym || '2027-01'), p = m.pays[0]; return { copay: p.copay, from: m.bills[0].fromPay, self: m.bills[0].selfPay, say: p.warnings.map((w) => w.text).join(' ') }; };
const other = [{ id: 'z', date: '2027-02-05', name: '다른분', amount: 1000, src: 'bank' }];
const paid = (o) => Object.assign({ id: 'p', clientId: 'c', date: '2027-02-03', amount: 50000, name: '보호자', how: '계좌이체', src: 'bank' }, o);

test('통장을 올리기 전에는 급여계약대로', () => { assert.equal(run(make(false)).copay, 0); const r = run(make(true)); assert.ok(r.copay > 0); assert.equal(r.copay, r.self); });
test('2026년 급여는 통장을 올려도 급여계약대로', () => { const d = make(false, { ym: '2026-12', deposits: other }); d.staff[0].contracts[0].from = '2026-01'; assert.equal(run(d, '2026-12').copay, 0); });
test('미공제 계약인데 입금이 없으면 공제하고 까닭을 알린다', () => { const r = run(make(false, { deposits: other })); assert.ok(r.self > 0); assert.equal(r.copay, r.self); assert.equal(r.from, r.self); assert.match(r.say, /통장\(2월 5일까지\)에 없어 급여에서 공제/); });
test('공제 계약인데 입금이 있으면 공제를 뺀다', () => { const r = run(make(true, { pays: [paid()] })); assert.equal(r.copay, 0); assert.equal(r.from, 0); assert.match(r.say, /공제를 뺐습니다/); });
test('다음 달 입금이 아직 없는 통장으로는 정하지 않는다', () => { assert.equal(run(make(false, { deposits: [Object.assign({}, other[0], { date: '2027-01-31' })] })).copay, 0); });
test('급여 공제로 적은 입금은 받은 돈으로 세지 않는다', () => { assert.ok(run(make(true, { deposits: other, pays: [paid({ how: '급여 공제', src: 'carefor' })] })).copay > 0); });
test('올렸지만 저장하지 않은 그분 입금이 있으면 계약대로 두고 확인하게 한다', () => { const r = run(make(false, { deposits: other.concat({ id: 'w', date: '2027-02-04', name: '보호자', amount: 50000, clientId: 'c' }) })); assert.equal(r.copay, 0); assert.match(r.say, /입금 맞추기에서 확인/); });
test('마감한 달은 나중에 통장을 올려도 바뀌지 않는다', () => { const d = make(false); const m = d.months['2027-01']; m.closed = '2027-02-01T00:00:00Z'; m.snapshot = JSON.parse(JSON.stringify({ staff: d.staff, clients: d.clients, org: d.org, rates: L.ratesFor('2027-01', {}), rules: L.RULES, kinPay: L.kinCopay(d, '2027-01') })); d.deposits = other; assert.equal(run(d).copay, 0); m.snapshot.kinPay = { to: '2027-02-05', by: { c: 'none' } }; assert.ok(run(d).copay > 0); });

test('비급여 이용은 더 받은 돈에서 빠지고, 입금을 지우면 함께 지워진다', () => {
  const d = make(false, { ym: '2026-12' }); d.staff[0].contracts[0].from = '2026-01'; const self = run(d, '2026-12').self, box = (ym) => d.months[ym].copay;
  box('2026-12').pays.push(paid({ id: 'p1', dep: 'd1', amount: self + 500, gap: '목욕용품' })); assert.equal(B.overs(d).filter((x) => !x.done).length, 1);
  B.putBack(box, { id: 'n1', cid: 'c', ym: '2026-12', date: '2027-01-02', amount: 500, non: true, pay: 'd1', memo: '목욕용품' });
  assert.equal(B.overs(d).filter((x) => !x.done).length, 0); const r = B.monthRows(d, '2026-12')[0]; assert.equal(r.state, 'paid'); assert.equal(B.backText(r.backs[0]), '비급여 이용');
  const y = B.yearRows(d, '2026')[0]; assert.equal(y.non[11], 500); assert.equal(y.paid[11], self); assert.deepEqual(y.pays.map((p) => [p.amount, p.non, p.item]), [[self + 500, 500, '목욕용품']]);
  box('2026-12').pays = []; B.tidy(d); assert.equal('backs' in box('2026-12'), false);
});
test('모자란 사유는 못 받은 달에 함께 나온다', () => { const d = make(false, { ym: '2026-12', pays: [paid({ amount: 100, gap: '나누어 입금' })] }); assert.equal(B.unpaid(d, '2027-01')[0].months[0].say, '나누어 입금'); });
test('못 받은 달에는 사유를 적을 입금 번호가 함께 나온다', () => { const d = make(false, { ym: '2026-12', pays: [paid({ amount: 100, dep: 'd9' })] }); assert.equal(B.unpaid(d, '2027-01')[0].months[0].pay, 'd9'); assert.equal(B.unpaid(make(false, { ym: '2026-12' }), '2027-01')[0].months[0].pay, ''); });
test('근거 없는 입금의 사유가 가리키는 방법은 모두 입금 방법에 있다', () => { Object.entries(B.BASIS_HOW).forEach(([k, v]) => { assert.ok(B.BASIS.includes(k)); assert.ok(B.HOWS.includes(v)); }); });
test('이름이 같은 분은 수급자-보호자로 가려 본다', () => {
  const T = require('../assets/js/copay.js').copay.tags([{ id: 'a', name: '가나다', guardian: '라마바' }, { id: 'b', name: '가나 다', contacts: [{ name: '사아자' }] }, { id: 'c', name: '차카타' }, { id: 'd', name: '파하가', birth: '1940-01-01' }, { id: 'e', name: '파하가', birth: '1942-01-01' }, { id: 'f', name: '나나나', birth: '1940-01-01', no: 'L0000001111-101' }, { id: 'g', name: '나나나', birth: '1940-02-01', no: 'L0000002222' }]);
  assert.equal(T.name.a, '가나다-라마바'); assert.equal(T.name.b, '가나 다-사아자'); assert.equal(T.name.c, '차카타'); assert.equal(T.label.c, '차카타-보호자 없음'); assert.equal(T.name.d, '파하가-보호자 없음 (40년생)'); assert.equal(T.name.f, '나나나-보호자 없음 (인정번호 끝 1111)'); assert.deepEqual(T.same('a'), ['a', 'b']); assert.deepEqual(T.find('파 하가'), ['d', 'e']);
});
test('케어포 입금: 이름이 같으면 입금한 분이 보호자인 분으로 본다', () => {
  const P = require('../assets/js/payproof.js').payproof, cs = [{ id: 'a', name: '가나다', guardian: '라마바' }, { id: 'b', name: '가나다', guardian: '사아자' }], rows = [{ name: '가나다', payer: '사아자', date: '2026-12-05' }, { name: '가나다', payer: '모르는이', date: '2026-12-05' }], w = P.people(rows, cs, () => true);
  assert.equal(w.get(rows[0]), 'b'); assert.equal(w.get(rows[1]), undefined);
});
