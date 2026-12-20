/* 급여계약: 달마다 맞는 계약, 방문별 금액, 본인부담금 급여공제 */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
['tax-table', 'rates', 'engine'].forEach((f) => require(path.join(__dirname, '../assets/js', f + '.js')));
const L = globalThis.LTC;

const org = { five: true, sundayPremium: true, longevityNet: true };
const month = (o) => Object.assign(L.emptyMonth(), o);
const visit = (o) => Object.assign({ id: 'v', clientId: 'c', staffId: 'a', service: 'care', code: '180', count: 20 }, o);
const line = (p, key) => (p.lines.find((l) => l.key === key) || { amount: 0 }).amount;
const contract = (o) => Object.assign({ id: 'k', target: 'base', code: '', from: '', payType: 'hourly', hourly: 0, juhyuIncluded: false }, o);
const worker = (contracts, o) => Object.assign({ id: 'a', name: '가', job: 'caregiver', longevity: 'none', ins: { np: false, hi: false, ei: 'none', wc: true }, contracts }, o);
const run = (staff, visits, ym = '2026-12', client = {}) => L.computeMonth({
  org, staff: [staff], clients: [Object.assign({ id: 'c', name: '수', grade: '3', copay: 'general' }, client)], rateOverrides: {}, months: { [ym]: month({ visits }) },
}, ym);

test('계약: 시작 달이 지난 것 중 가장 늦은 계약을 쓴다', () => {
  const s = worker([contract({ id: '1', hourly: 11000 }), contract({ id: '3', hourly: 13000, from: '2026-12' }), contract({ id: '2', hourly: 12000, from: '2026-09' })]);
  const pay = (ym) => run(s, [visit({ count: 10 })], ym).pays[0].gross;
  assert.equal(pay('2026-08'), 30 * 11000);
  assert.equal(pay('2026-09'), 30 * 12000);
  assert.equal(pay('2026-11'), 30 * 12000);
  assert.equal(pay('2026-12'), 30 * 13000);
});

test('계약: 계약을 넣기 전 자료는 직원 정보의 급여 조건으로 계산한다', () => {
  const old = { id: 'a', name: '가', job: 'caregiver', payType: 'hourly', hourly: 12000, longevity: 'none' };
  assert.equal(run(old, [visit({ count: 10 })]).pays[0].gross, 360000);
  // 새 계약을 넣어도 그 전 달은 그대로다
  const next = L.withContract(old, contract({ hourly: 13000, from: '2026-12' }));
  assert.equal(next.hourly, undefined);
  assert.equal(run(next, [visit({ count: 10 })], '2026-11').pays[0].gross, 360000);
  assert.equal(run(next, [visit({ count: 10 })], '2026-12').pays[0].gross, 390000);
});

test('계약: 같은 방문, 같은 시작 달의 계약은 새것으로 바꾼다', () => {
  const [t] = L.defaultTemplates();
  const one = L.withContract(worker([]), L.contractFrom(Object.assign(t, { perVisit: 15000 }), '2026-12', 'x'));
  const two = L.withContract(one, L.contractFrom(Object.assign(t, { perVisit: 16000 }), '2026-12', 'y'));
  assert.equal(one.contracts[0].perVisit, 15000, '템플릿을 고쳐도 이미 적용한 계약은 그대로');
  assert.deepEqual(two.contracts.map((c) => [c.id, c.perVisit, c.templateId]), [['y', 16000, t.id]]);
});

test('템플릿: 가족요양 60·90분(급여공제·미공제), 일반요양 120·180·240분', () => {
  assert.deepEqual(L.defaultTemplates().map((t) => [t.target, t.code, t.copayDeduct]), [
    ['family', '60', true], ['family', '60', false], ['family', '90', true], ['family', '90', false],
    ['care', '120', false], ['care', '180', false], ['care', '240', false],
  ]);
});

test('방문별 계약: 가족요양은 1회 금액, 나머지 근무는 기본 계약으로 계산한다', () => {
  const s = worker([contract({ hourly: 12000 }), contract({ id: 'f', target: 'family', code: '60', payType: 'visit', perVisit: 15000 })]);
  const p = run(s, [visit({ id: '1', service: 'family', code: '60', count: 20 }), visit({ id: '2', count: 5 })]).pays[0];
  assert.equal(line(p, 'base-family-60'), 20 * 10320); // 시급 몫은 최저시급, 나머지는 기타수당
  assert.equal(line(p, 'base'), 15 * 10320);
  assert.equal(line(p, 'extra'), 480000 - 35 * 10320);
  assert.equal(p.gross, 480000);
  assert.equal(p.workedHours, 35);
});

test('방문별 계약: 제공시간이 정확히 맞는 계약이 없으면 시간과 상관없는 계약, 그다음 기본 계약', () => {
  const now = L.termsAt(worker([contract({ hourly: 1 }), contract({ id: '2', target: 'care', hourly: 2 }), contract({ id: '3', target: 'care', code: '180', hourly: 3 })]), '2026-12');
  assert.equal(L.contractFor(now, 'care', '180').hourly, 3);
  assert.equal(L.contractFor(now, 'care', '120').hourly, 2);
  assert.equal(L.contractFor(now, 'family', '60').hourly, 1);
});

test('맞는 계약이 없으면 어떤 방문의 급여가 빠졌는지 알린다', () => {
  const s = worker([contract({ target: 'care', code: '180', hourly: 12000 })]);
  const m = run(s, [visit({ id: '1', count: 5 }), visit({ id: '2', service: 'bath', code: 'in', count: 2 })]);
  assert.equal(m.noPay, 1);
  assert.deepEqual(m.pays[0].without, [{ target: 'bath', code: '' }]);
  assert.equal(m.pays[0].gross, 180000 + line(m.pays[0], 'severe'));
  assert.equal(run(s, [visit({ count: 5 })]).noPay, 0);
});

test('본인부담금 급여공제: 실수령액에서만 빼고 매출과 지급총액은 그대로다', () => {
  const family = (copayDeduct) => worker([contract({ target: 'family', code: '60', payType: 'visit', perVisit: 15000, copayDeduct })]);
  const v = [visit({ service: 'family', code: '60', count: 20 })];
  const on = run(family(true), v), off = run(family(false), v);
  const self = on.bills[0].selfPay;
  assert.ok(self > 0);
  assert.equal(on.pays[0].deductions.find((d) => d.key === 'copay').amount, self);
  assert.equal(on.bills[0].fromPay, self);
  assert.equal(off.pays[0].net - on.pays[0].net, self);
  assert.equal(on.pays[0].gross, off.pays[0].gross);
  assert.equal(on.revenue.total, off.revenue.total);
  // 기초수급자는 낼 돈이 없으니 공제도 없다
  assert.equal(run(family(true), v, '2026-12', { copay: 'none' }).pays[0].copay, 0);
});

test('본인부담금 급여공제: 다른 직원이 한 방문의 본인부담금은 빼지 않는다', () => {
  const s = worker([contract({ target: 'family', code: '60', payType: 'visit', perVisit: 15000, copayDeduct: true })]);
  const other = worker([contract({ hourly: 12000 })], { id: 'b', name: '나' });
  const visits = [visit({ id: '1', service: 'family', code: '60', count: 10 }), visit({ id: '2', staffId: 'b', count: 10 })];
  const m = L.computeMonth({ org, staff: [s, other], clients: [{ id: 'c', name: '수', grade: '3', copay: 'general' }], rateOverrides: {}, months: { '2026-12': month({ visits }) } }, '2026-12');
  const [family, care] = m.visits.map((x) => x.rev.benefit);
  assert.ok(Math.abs(m.pays[0].copay - m.bills[0].selfPay * family / (family + care)) <= 1);
  assert.equal(m.pays[1].copay, 0);
});

test('1회 금액도 주휴를 뺀 시간당 금액으로 최저임금을 확인한다', () => {
  const pay = (perVisit) => run(worker([contract({ target: 'family', code: '60', payType: 'visit', perVisit, juhyuIncluded: true })], { weekly: 15 }), [visit({ service: 'family', code: '60', count: 20 })]).pays[0];
  const low = (p) => p.warnings.some((w) => w.text.includes('최저임금'));
  assert.ok(low(pay(10000)));
  assert.ok(!low(pay(15000)));
});

test('급여 마감한 달은 계약을 바꿔도 그대로다', () => {
  const s = worker([contract({ hourly: 12000 })]);
  const data = { org, staff: [s], clients: [{ id: 'c', name: '수', grade: '3', copay: 'general' }], rateOverrides: {}, months: { '2026-12': month({ visits: [visit({ count: 10 })] }) } };
  Object.assign(data.months['2026-12'], { closed: '2026-12-31', snapshot: JSON.parse(JSON.stringify({ staff: data.staff, clients: data.clients, org, rates: L.ratesFor('2026-12', {}) })) });
  data.staff = [L.withContract(s, contract({ id: 'n', hourly: 20000 }))];
  assert.equal(L.computeMonth(data, '2026-12').pays[0].gross, 360000);
});
