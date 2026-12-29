/* 기본급 나누기, 비과세 한도, 60시간·60세, 신고할 일, 휴일수당, 공제 항목, 신고서 */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
['tax-table', 'rates', 'engine', 'filing', 'tax-report', 'labor', 'client-flow', 'staff-flow', 'schedule', 'eval', 'copay', 'equip', 'budget', 'weekly', 'docs'].forEach((f) => require(path.join(__dirname, '../assets/js', f + '.js')));
const L = globalThis.LTC;

const MIN = 10320, YM = '2026-12';
const org = { five: true, sundayPremium: true, longevityNet: true, tenurePay: 0 }; // 근속수당은 contracts.test.js에서 따로 본다
const line = (p, key) => p.lines.filter((l) => l.key === key).reduce((a, l) => a + l.amount, 0);
const ded = (p, key) => p.deductions.find((d) => d.key === key).amount;
const contract = (o) => Object.assign({ id: 'k', target: 'base', code: '', from: '', payType: 'hourly', hourly: 0, juhyuIncluded: true, annualIncluded: true, extraName: '기타수당' }, o);
const worker = (c, o) => Object.assign({ id: 'a', name: '가', job: 'caregiver', longevity: 'none', birth: '1980-05', join: '2020-01-01', contracts: [].concat(c) }, o);
const visit = (count, o) => Object.assign({ id: 'v' + count, clientId: 'c', staffId: 'a', service: 'care', code: '180', count }, o);
// months: {'2026-11': 방문 횟수 또는 한 달 자료}
const data = (staff, months, o) => ({
  org: Object.assign({}, org, o), staff: [].concat(staff), clients: [{ id: 'c', name: '수', grade: '3', copay: 'general' }], rateOverrides: {},
  months: Object.fromEntries(Object.entries(months).map(([k, v]) => [k, Object.assign(L.emptyMonth(), typeof v === 'number' ? { visits: [visit(v)] } : v)])),
});
const pay = (staff, months, ym = YM, o) => L.computeMonth(data(staff, months, o), ym).pays[0];
const why = (p) => p.filings.map((f) => `${f.why}:${f.type}:${f.kinds.join('+')}`);

/* ---------- 기본급 나누기 ---------- */

test('기본급: 시급, 주휴, 연차를 최저시급으로 채우고 남는 돈이 기타수당이다', () => {
  const s = L.splitPay(contract({ payType: 'visit' }), 45000, 3, MIN);
  assert.deepEqual([s.wage, s.juhyu, s.annual, s.extra, s.short], [30960, 6192, 1782, 6066, 0]);
  const low = L.splitPay(contract({ payType: 'visit' }), 33000, 3, MIN);
  assert.deepEqual([low.wage, low.juhyu, low.annual, low.extra], [30960, 2040, 0, 0]);
  assert.equal(low.short, 38934 - 33000);
});

test('기본급: 월급은 근무 174시간과 주휴 35시간으로 나눈다', () => {
  const s = L.splitPay(contract({ payType: 'monthly' }), 2600000, 0, MIN);
  assert.deepEqual([s.wage, s.juhyu, s.annual], [174 * MIN, 35 * MIN, 174 * 594]);
  assert.equal(s.wage + s.juhyu + s.annual + s.extra, 2600000);
});

test('기본급: 어떻게 나눠도 지급총액은 계약 금액 그대로다', () => {
  for (const extraName of ['기타수당', '식대', '차량유지비', '교통지원비']) {
    const p = pay(worker(contract({ hourly: 15000, extraName })), { [YM]: 26 });
    assert.equal(p.gross, 78 * 15000);
    assert.equal(p.lines.reduce((a, l) => a + l.amount, 0), p.gross);
  }
});

test('식대·차량유지비: 월 20만 원까지만 비과세, 넘는 금액은 기타수당으로 옮긴다', () => {
  const p = pay(worker(contract({ hourly: 17000, extraName: '식대' })), { [YM]: 26 });
  const extra = 78 * (17000 - 10320 - 2064 - 594); // 시간마다 남는 돈
  assert.equal(line(p, 'meal'), 200000);
  assert.equal(line(p, 'extra'), extra - 200000);
  assert.equal(p.nontax, 200000);
  assert.deepEqual(p.moved, [{ kind: 'meal', amount: extra - 200000 }]);
  // 기본급과 따로 주는 식대가 있으면 더해서 20만 원
  const both = pay(worker(contract({ hourly: 14000, extraName: '식대', meal: 150000 })), { [YM]: 26 });
  assert.equal(line(both, 'meal'), 200000);
  assert.equal(line(both, 'extra'), 78 * 1022 + 150000 - 200000);
  // 차량유지비는 따로 20만 원
  const car = pay(worker(contract({ hourly: 12978, meal: 200000, car: 300000 })), { [YM]: 26 });
  assert.deepEqual([line(car, 'meal'), line(car, 'car'), line(car, 'extra'), car.nontax], [200000, 200000, 100000, 400000]);
});

/* ---------- 60시간과 나이 ---------- */

test('월 60시간 미만은 국민연금과 건강보험을, 만 60세 이상은 국민연금을 떼지 않는다', () => {
  const c = contract({ hourly: 13000 });
  const taken = (p) => ['np', 'hi', 'ltc', 'ei'].map((k) => ded(p, k) > 0);
  assert.deepEqual(taken(pay(worker(c), { [YM]: 20 })), [true, true, true, true]);
  assert.deepEqual(taken(pay(worker(c), { [YM]: 19 })), [false, false, false, true]);
  assert.deepEqual(taken(pay(worker(c, { birth: '1966-11' }), { [YM]: 20 })), [false, true, true, true]);
  assert.deepEqual(taken(pay(worker(c, { birth: '1966-12' }), { [YM]: 20 })), [true, true, true, true], '만 60세가 되는 달까지는 낸다');
  assert.deepEqual(taken(pay(worker(c, { ins: { npKeep: true, hiKeep: true } }), { [YM]: 19 })), [true, true, true, true]);
  assert.deepEqual(taken(pay(worker(c, { join: '2026-12-02' }), { [YM]: 20 })), [false, false, false, true], '1일이 아닌 날 입사한 달');
  // 주 소정근로시간을 정했어도 시급제는 실제 근무시간(57시간)으로 본다. 월급제는 주 소정근로시간
  assert.equal(pay(worker(contract({ hourly: 13000, weekly: 15 })), { [YM]: 19 }).insured.np, false);
  assert.equal(pay(worker(contract({ payType: 'monthly', monthly: 2400000, weekly: 40 })), { [YM]: 0 }).insured.np, true);
});

test('신고할 일: 지난달과 견줘 60시간을 넘거나 밑돌면 알린다', () => {
  const s = worker(contract({ hourly: 13000 }));
  assert.deepEqual(why(pay(s, { '2026-11': 19, [YM]: 20 })), ['hours:join:np+hi']);
  assert.deepEqual(why(pay(s, { '2026-11': 20, [YM]: 19 })), ['hours:leave:np+hi']);
  assert.deepEqual(why(pay(s, { '2026-11': 20, [YM]: 21 })), []);
  assert.deepEqual(why(pay(s, { [YM]: 19 })), [], '지난달 실적이 없으면 견주지 않는다');
  // 국민연금이 빠지는 나이면 건강보험만
  assert.deepEqual(why(pay(worker(contract({ hourly: 13000 }), { birth: '1960-01' }), { '2026-11': 19, [YM]: 20 })), ['hours:join:hi']);
  // 고용보험이 빠져 있었다면 함께 가입
  assert.deepEqual(why(pay(worker(contract({ hourly: 13000 }), { ins: { ei: 'none' } }), { '2026-11': 19, [YM]: 20 })), ['hours:join:np+hi+ei']);
  // 일한 지 3개월이 안 된 직원이 60시간 미만이 되면 고용보험도 해지
  assert.deepEqual(why(pay(worker(contract({ hourly: 13000 }), { join: '2026-11-01' }), { '2026-11': 20, [YM]: 19 })), ['hours:leave:np+hi+ei']);
});

test('신고할 일: 입사, 퇴사, 만 60세, 만 65세 이후 입사', () => {
  const c = contract({ hourly: 13000 });
  const hire = pay(worker(c, { join: '2026-12-01' }), { [YM]: 20 });
  assert.deepEqual(why(hire), ['hire:join:np+hi+ei+wc']);
  assert.equal(hire.filings[0].date, '2026-12-01');
  const quit = pay(worker(c, { leave: '2026-12-31' }), { '2026-11': 20, [YM]: 20 });
  assert.deepEqual(why(quit), ['quit:leave:np+hi+ei+wc']);
  assert.equal(quit.filings[0].date, '2027-01-01', '상실일은 퇴사 다음 날');
  assert.deepEqual(why(pay(worker(c, { birth: '1966-12' }), { '2026-11': 20, [YM]: 20 })), ['age:leave:np']);
  assert.deepEqual(why(pay(worker(c, { birth: '1966-10' }), { '2026-11': 20, [YM]: 20 })), []);
  assert.deepEqual(why(pay(worker(c, { birth: '1955-01', join: '2022-01-01' }), { '2026-11': 20, [YM]: 20 })), ['age65:check:ei']);
  assert.deepEqual(why(pay(worker(c, { birth: '1955-01', join: '2022-01-01', ins: { ei: 'stab' } }), { '2026-11': 20, [YM]: 20 })), []);
});

test('신고할 일: 신고함으로 표시하면 알리지 않는다', () => {
  const s = worker(contract({ hourly: 13000 })), months = { '2026-11': 19, [YM]: { visits: [visit(20)], filed: { 'a:hours:join': '2026-12-20' } } };
  const m = L.computeMonth(data(s, months), YM);
  assert.equal(m.pays[0].filings[0].done, '2026-12-20');
  assert.ok(!m.warnings.some((w) => w.filing));
});

/* ---------- 휴일·가산수당 ---------- */

test('공휴일 근무: 5인 이상 시급제는 2.5배, 설정에서 끄면 1.5배, 5인 미만은 가산 없음', () => {
  const s = worker(contract({ hourly: 13000, juhyuIncluded: false, annualIncluded: false, weekly: 15 }));
  const months = { [YM]: { visits: [visit(10, { holiday: 1 })] } };
  const add = (o) => { const p = pay(s, months, YM, o); return [line(p, 'holprem'), line(p, 'paidhol')]; };
  assert.deepEqual(add(), [3 * 13000 * 0.5, 3 * 13000]);
  assert.deepEqual(add({ holidayPay: false }), [3 * 13000 * 0.5, 0]);
  assert.deepEqual(add({ five: false }), [0, 0]);
});

test('주 15시간 미만이면 휴일 가산을 넣지 않고 알린다', () => {
  const p = pay(worker(contract({ hourly: 13000 })), { [YM]: { visits: [visit(10, { holiday: 1, sunday: 1 })] } });
  assert.deepEqual([line(p, 'holprem'), line(p, 'paidhol')], [0, 0]);
  assert.ok(p.warnings.some((w) => w.text.includes('휴일수당을 넣지 않았습니다')));
});

test('통상시급: 기타수당은 넣고 주휴·연차수당과 차량유지비는 뺀다', () => {
  const rate = (extraName) => pay(worker(contract({ hourly: 15000, extraName })), { [YM]: 26 }).ordinary;
  assert.equal(rate('기타수당'), 15000 - 2064 - 594);
  assert.equal(rate('차량유지비'), 10320);
  const p = pay(worker(contract({ hourly: 15000 })), { [YM]: { visits: [visit(26)], work: { a: { ot: 2, hol: 8, hol8: 2, night: 4 } } } });
  const o = 12342;
  assert.deepEqual([line(p, 'ot'), line(p, 'hol'), line(p, 'hol8'), line(p, 'night')], [2 * o * 1.5, 8 * o * 1.5, 2 * o * 2, 4 * o * 0.5]);
});

/* ---------- 공제 항목 ---------- */

test('공제 항목: 감경, 고정 금액, 두루누리, 실업급여 제외', () => {
  const r = L.ratesFor(YM), ins = (o) => L.insurance({ ins: o }, 2000000, r);
  assert.deepEqual([ins({}).worker.np, ins({}).worker.hi, ins({}).worker.ltc, ins({}).worker.ei], [95000, 71900, 9440, 18000]);
  assert.equal(ins({ ltcCut: 30 }).worker.ltc, 6610);
  assert.equal(ins({ hiCut: 50 }).worker.hi, 35950);
  assert.equal(ins({ hiFix: 50000 }).worker.hi, 50000);
  assert.equal(ins({ eiFix: 0 }).worker.ei, 0);
  assert.deepEqual([ins({ duru: true }).worker.np, ins({ duru: true }).worker.ei], [19000, 3600]);
  assert.deepEqual([ins({ ei: 'stab' }).worker.ei, ins({ ei: 'stab' }).employer.ei], [0, 5000]);
});

/* ---------- 마감한 달 ---------- */

test('규칙을 바꾸기 전에 마감한 달은 그때 방식 그대로 계산한다', () => {
  const s = worker(contract({ hourly: 12900, annualIncluded: undefined, extraName: undefined }), { ins: { np: true, hi: true, ei: 'full', wc: true } });
  const d = data(s, { '2026-11': 19, [YM]: 19 });
  Object.assign(d.months[YM], { closed: 'x', snapshot: { staff: d.staff, clients: d.clients, org, rates: L.ratesFor(YM) } });
  const p = L.computeMonth(d, YM).pays[0];
  assert.deepEqual([line(p, 'base'), line(p, 'extra'), line(p, 'annual-in')], [735300, 0, 0]);
  assert.ok(ded(p, 'np') > 0);
  assert.deepEqual(p.filings, []);
  d.months[YM].snapshot.rules = L.RULES;
  assert.equal(line(L.computeMonth(d, YM).pays[0], 'base'), 57 * MIN);
});

/* ---------- 신고서 ---------- */

const rowsOf = (d, ym, type) => {
  const compute = (k) => L.computeMonth(d, k);
  return compute(ym).pays.map((p) => L.filing.rowOf(type, p, p.filings.filter((f) => f.type === type), d, compute));
};

test('취득 신고서: 알 수 있는 값만 채우고 주민등록번호는 비운다', () => {
  const [r] = rowsOf(data(worker(contract({ hourly: 13000, weekly: 20 }), { join: '2026-12-01' }), { [YM]: 26 }), YM, 'join');
  assert.deepEqual([r.np, r.hi, r.ei, r.wc], [true, true, true, true]);
  assert.deepEqual([r.name, r.date, r.npCode, r.hiCode, r.jobCode, r.weekly, r.rrn], ['가', '2026.12.01', '01', '', '550', '20', '']);
  assert.ok(r.need.includes('rrn') && r.need.includes('hiCode'));
  // 달 중간에 입사하면 한 달치로 환산한 금액
  const [half] = rowsOf(data(worker(contract({ payType: 'monthly', monthly: 2400000 }), { join: '2026-12-17' }), { [YM]: 0 }), YM, 'join');
  assert.equal(half.income, '2,400,000');
});

test('상실 신고서: 보수 총액은 올해 자료가 모두 있을 때만 채운다', () => {
  const s = worker(contract({ hourly: 13000 }), { join: '2026-10-01', leave: '2026-12-31' });
  const [r] = rowsOf(data(s, { '2026-10': 20, '2026-11': 20, [YM]: 20 }), YM, 'leave');
  assert.deepEqual([r.date, r.npCode, r.hiCode, r.months, r.reason, r.why], ['2027.01.01', '3', '01', '3', '퇴사', '']);
  assert.equal(r.pay, r.eiPay);
  assert.equal(r.pay, (3 * 60 * 13000).toLocaleString('ko-KR'));
  const [gap] = rowsOf(data(s, { '2026-10': 20, [YM]: 20 }), YM, 'leave');
  assert.deepEqual([gap.pay, gap.months], ['', '']);
  // 60시간 미만이 된 달은 그 전달까지의 급여를 적는다
  const t = worker(contract({ hourly: 13000 }), { join: '2026-10-01' });
  const [down] = rowsOf(data(t, { '2026-10': 20, '2026-11': 20, [YM]: 19 }), YM, 'leave');
  assert.deepEqual([down.date, down.npCode, down.hiCode, down.months, down.pay], ['2026.12.01', '22', '13', '2', '1,560,000']);
});

test('신고서 묶기: 신고할 보험이 같은 사람끼리 네 명씩', () => {
  const row = (i, o) => Object.assign({ id: i, np: true, hi: true, ei: false, wc: false }, o);
  const pages = L.filing.pagesOf([1, 2, 3, 4, 5].map((i) => row(i)).concat(row(6, { ei: true })));
  assert.deepEqual(pages.map((p) => p.map((r) => r.id)), [[1, 2, 3, 4], [5], [6]]);
});

test('신고할 일: 실적을 일부만 넣은 달과 견줄 때는 60시간 알림을 미룬다', () => {
  const staff = ['a', 'b', 'd', 'e', 'f'].map((id) => worker(contract({ hourly: 13000 }), { id, name: id }));
  const all = (n) => ({ visits: n.map((count, i) => visit(count, { id: 'v' + i, staffId: staff[i].id })) });
  const count = (before, n) => { const m = L.computeMonth(data(staff, { '2026-11': all(before), [YM]: all(n) }), YM); return m.pays.reduce((a, p) => a + p.filings.length, 0); };
  const five = [20, 20, 20, 20, 20];
  assert.equal(count(five, [19, 5]), 0);
  assert.equal(count(five, [19, 20, 20]), 3);
  assert.equal(count([20, 20], five), 0);
  assert.equal(count([19, 19, 20], five), 4);
});

test('취득 신고서: 월 소득액과 1주 소정근로시간은 근로계약대로 한 달을 일한 것으로 채운다', () => {
  const s = worker(contract({ hourly: 13000 }), { join: '2026-12-08' });
  const make = (visits) => ({ org: {}, staff: [s], clients: [{ id: 'c', name: '수', grade: '3', copay: 'general' }, { id: 'd', name: '급', grade: '3', copay: 'general' }], rateOverrides: {},
    months: { [YM]: Object.assign(L.emptyMonth(), { visits: visits.map((v, i) => Object.assign({ id: 'v' + i, clientId: 'c', staffId: s.id, service: 'care', code: '180', count: 7, sunday: 0, holiday: 0, night: 0 }, v)) }) } });
  const hours = (visits) => L.filing.contractMonth(make(visits), s, YM).hours;
  assert.equal(hours([{ service: 'family', code: '60' }]), 20);
  assert.equal(hours([{ service: 'family', code: '90' }]), 45);
  assert.equal(hours([{ code: '180' }]), 60);
  assert.equal(hours([{ code: '120' }]), 40);
  assert.equal(hours([{ code: '180' }, { code: '180', clientId: 'd' }]), 120); // 수급자마다 계약 하나
  assert.equal(hours([{ code: '180', count: 9 }, { code: '120', count: 2 }]), 60); // 한 수급자는 가장 많이 한 시간으로
  assert.equal(L.filing.contractMonth(make([{ service: 'bath', code: 'in' }]), s, YM), null);
  const [r] = rowsOf(make([{ code: '180' }]), YM, 'join');
  assert.equal(r.income, '780,000'); // 60시간 × 13,000원. 실제로 일한 7회가 아니다
  assert.equal(r.weekly, '14'); // 60시간 ÷ 4.345주
});

test('취득 신고서: 입사한 달에 일한 기록이 없어도 급여계약으로 월 소득액을 채운다', () => {
  const s = worker([contract({ hourly: 0 }), contract({ id: 'f', target: 'family', code: '60', payType: 'visit', perVisit: 15000 })], { join: '2026-12-30' });
  const d = { org: {}, staff: [s], clients: [{ id: 'c', name: '수', grade: '3', copay: 'general' }], rateOverrides: {}, months: { [YM]: L.emptyMonth() } };
  const got = L.filing.contractMonth(d, s, YM);
  assert.equal(got.hours, 20);
  assert.ok(got.taxable >= 300000, '15,000원 × 20회 이상');
  // 일한 기록이 있어도 계약에 있는 다른 서비스를 더한다 (일반요양 180분 60시간 + 가족요양 60분 20시간)
  const both = Object.assign({}, d, { months: { [YM]: Object.assign(L.emptyMonth(), { visits: [visit(3)] }) } });
  assert.equal(L.filing.contractMonth(both, s, YM).hours, 80);
  // 서비스 계약이 없으면 알 수 없다
  assert.equal(L.filing.contractMonth(d, worker(contract({ hourly: 13000 }), { join: '2026-12-30' }), YM), null);
});

/* ---------- 국세청 신고 자료 ---------- */

test('국세청 신고 자료: 한 달 합계가 급여대장과 같고, 올해 누계는 달마다 더한 값이다', () => {
  const s = worker(contract({ payType: 'hourly', hourly: 13000 }));
  const d = data(s, { '2026-11': 20, '2026-12': 22, '2025-12': 20 });
  const m = L.computeMonth(d, YM), p = m.pays[0], rep = L.taxReport.taxMonth(m), r = rep.rows[0];
  assert.equal(rep.total.people, 1);
  assert.deepEqual([r.gross, r.taxable, r.nontax, r.tax, r.ltax], [p.gross, p.taxable, p.nontax, ded(p, 'tax'), ded(p, 'ltax')]);
  assert.equal(r.gross, r.taxable + r.nontax);
  assert.equal(r.meal + r.car + r.otherFree, r.nontax);
  const nov = L.taxReport.taxMonth(L.computeMonth(d, '2026-11')).rows[0];
  const y = L.taxReport.taxYear(d, YM);
  assert.deepEqual(y.months, ['2026-11', '2026-12']);
  assert.deepEqual([y.rows[0].gross, y.rows[0].tax, y.rows[0].months], [r.gross + nov.gross, r.tax + nov.tax, 2]);
  assert.equal(L.taxReport.taxYear(d, '2026-11').rows[0].gross, nov.gross);
  const sheet = L.taxReport.monthSheet(rep, '센터', '2026년 12월');
  assert.deepEqual(sheet[sheet.length - 1].slice(4, 6), [p.gross, p.taxable]);
});

test('간이지급명세서: 반기의 월별 과세 급여를 홈택스 서식 열 순서로 만든다', () => {
  const s = worker(contract({ payType: 'hourly', hourly: 13000 }));
  const d = data(s, { '2026-11': 20, '2026-12': 22, '2026-06': 20 });
  const h = L.taxReport.taxHalf(d, YM), r = h.rows[0];
  const tx = (k) => L.computeMonth(d, k).pays[0].taxable;
  assert.deepEqual([h.half, h.rows.length, r.start, r.end], ['하', 1, '2026-07-01', '2026-12-31']);
  assert.deepEqual(r.pay, [0, 0, 0, 0, tx('2026-11'), tx('2026-12')]);
  const sheet = L.taxReport.halfSheet(h);
  assert.equal(sheet[0].length, 20);
  assert.deepEqual(sheet[1].slice(0, 8), [1, '', s.name, '1', '1', '', '20260701', '20261231']);
  assert.deepEqual(sheet[1].slice(16), [tx('2026-11'), 0, tx('2026-12'), 0]);
  assert.equal(L.taxReport.taxHalf(d, '2026-06').rows[0].pay[5], tx('2026-06'));
});

/* ---------- 근로계약서 ---------- */

test('근로계약서: 급여 항목을 최저시급 기준으로 나누고, 적용기간에 걸친 계약만 쓴다', () => {
  const visit90 = contract({ target: 'family', code: '90', payType: 'visit', perVisit: 32010, extraName: '식대', from: '2027-01', to: '2027-12' });
  const old = contract({ id: 'o', target: 'family', code: '60', payType: 'visit', perVisit: 20000, from: '2026-01', to: '2026-12' });
  const s = worker([visit90, old], { birthDay: 3, bank: '국민은행', account: '123' });
  const d = L.labor.laborDoc(s, { name: '센터', owner: '대표', address: '주소', payday: '다음 달 20일' }, { signed: '2027-01-01', from: '2027-01-01', to: '2027-12-31' }, 10700, { np: false, hi: false });
  assert.equal(d.wages.length, 1);
  assert.deepEqual(d.wages[0].rows, [['기본시급', 16050], ['주휴수당', 3210], ['연차수당', 924], ['식대', 11826]]);
  assert.equal(d.wages[0].rows.reduce((a, r) => a + r[1], 0), 32010);
  assert.deepEqual([d.start, d.from, d.payday, d.birth], ['2020년 01월 01일', '2027년 01월 01일', '익월 20일', '1980.05.03.']);
  assert.deepEqual(d.ins, { ei: true, wc: true, np: false, hi: false });
  assert.deepEqual(d.missing, []);
  assert.deepEqual(L.labor.laborDoc(worker([]), {}, { from: '2027-01-01', to: '2027-12-31' }, 10700).missing, ['급여계약', '계좌', '대표자 이름', '기관 주소']);
});

test('근로계약서: 기본급과 따로 주는 식대·차량유지비(비과세)를 적는다', () => {
  const c1 = contract({ target: 'family', code: '90', payType: 'visit', perVisit: 32010, from: '2027-01', to: '2027-12' });
  const s = worker([c1], { birthDay: 3, bank: '국민은행', account: '123', meal: 100000, car: 50000 });
  const d = L.labor.laborDoc(s, { name: '센터', owner: '대표', address: '주소' }, { from: '2027-01-01', to: '2027-12-31' }, 10700);
  assert.deepEqual(d.fixed, [['식대', 100000], ['차량유지비', 50000]]);
  assert.deepEqual(d.wages[0].after, [['식대 (월, 비과세)', 100000], ['차량유지비 (월, 비과세)', 50000]]);
  // 월급 계약이면 급여 항목에 넣고 월 합계에 더한다
  const cm = contract({ payType: 'monthly', monthly: 2200000, from: '2027-01', to: '2027-12' });
  const w = L.labor.laborDoc(worker([cm], { meal: 200000 }), {}, { from: '2027-01-01', to: '2027-12-31' }, 10700).wages[0];
  assert.equal(w.amount, 2400000);
  assert.deepEqual(w.rows[w.rows.length - 1], ['식대 (비과세)', 200000]);
  assert.equal(w.rows.reduce((t, r) => t + r[1], 0), 2400000);
  assert.equal(w.after, undefined);
  // 월 수당이 더 있어도 월 합계는 표에 적힌 금액을 모두 더한 값이다
  const ca = contract({ payType: 'monthly', monthly: 2300000, from: '2027-01', to: '2027-12', adds: [{ name: '직책보조비', per: 'month', amount: 500000, nontax: true }, { name: '장기근속 수당', per: 'month', amount: 100000 }] });
  const wa = L.labor.laborDoc(worker([ca], { meal: 200000 }), {}, { from: '2027-01-01', to: '2027-12-31' }, 10700).wages[0];
  assert.equal(wa.amount, 3100000);
  assert.deepEqual(wa.rows.map((r) => r[0]).slice(-3), ['장기근속 수당 (월)', '직책보조비 (월, 비과세)', '식대 (비과세)']);
  assert.equal(wa.rows.reduce((t, r) => t + r[1], 0), 3100000);
  assert.deepEqual(L.labor.laborDoc(worker([c1]), {}, { from: '2027-01-01', to: '2027-12-31' }, 10700).fixed, []);
});

/* ---------- 수급자 전 과정 ---------- */

test('수급자 전 과정: 기록한 단계는 done, 그다음 단계가 now, 종결하면 할 일이 없다', () => {
  const F = L.clientFlow, T = '2026-12-29';
  assert.equal(F.STAGES.length, 10);
  const c = { grade: '3', copay: 'normal', flow: { consult: { date: '2026-11-01' }, contract: { date: '2026-11-03', memo: '계약서 2부' } } };
  const st = F.states(c, T);
  assert.deepEqual(st.slice(0, 4).map((x) => x.state), ['done', 'done', 'now', 'todo']);
  assert.equal(st[1].memo, '계약서 2부');
  assert.deepEqual(F.todos(c, T), [{ level: 'info', text: '다음 단계: 욕구사정·위험도' }]);
  assert.equal(F.status(c, T), 'ok');
  const over = Object.assign({}, c, { grade: '', flow: Object.assign({}, c.flow, { end: { date: '2026-12-01' } }) });
  assert.deepEqual(F.todos(over, T), []);
  assert.equal(F.status(over, T), 'end');
  assert.ok(!F.states(over, T).some((x) => x.state === 'now'));
});

test('수급자 전 과정: 등급·본인부담 구분이 비면 수정 필요, 인정 유효기간 90일 전부터 알린다', () => {
  const F = L.clientFlow, T = '2026-12-29';
  assert.equal(F.status({ grade: '', copay: 'normal' }, T), 'err');
  assert.equal(F.daysTo('2027-03-29', T), 90);
  const soon = { grade: '3', copay: 'normal', certTo: '2027-03-29' }, far = { grade: '3', copay: 'normal', certTo: '2027-03-30' }, past = { grade: '3', copay: 'normal', certTo: '2026-12-28' };
  assert.equal(F.status(soon, T), 'warn');
  assert.equal(F.states(soon, T).find((x) => x.id === 'renew').state, 'due');
  assert.equal(F.status(far, T), 'ok');
  assert.equal(F.states(far, T).find((x) => x.id === 'renew').state, 'todo');
  assert.equal(F.status(past, T), 'err');
  assert.ok(F.todos(past, T).some((x) => x.text.includes('1일 지났습니다')));
  assert.equal(F.daysTo('', T), null);
});

/* ---------- 종사자 전 과정 ---------- */

test('종사자 전 과정: 입사일·퇴사일은 직원 정보에서 가져오고, 퇴사하면 할 일이 없다', () => {
  const F = L.staffFlow, T = '2026-12-29';
  assert.equal(F.STAGES.length, 9);
  const s = { join: '2024-03-02', birth: '1970-05', flow: { recruit: { date: '2024-02-20', memo: '자격증 확인' } } };
  const st = F.states(s, T);
  assert.deepEqual(st.slice(0, 4).map((x) => [x.id, x.state, x.date]), [['recruit', 'done', '2024-02-20'], ['join', 'done', '2024-03-02'], ['train', 'now', ''], ['work', 'todo', '']]);
  assert.equal(F.status(s, T), 'ok');
  assert.deepEqual(F.todos(s, T), [{ level: 'info', text: '다음 단계: 신규 교육' }]);
  assert.equal(F.status({ birth: '1970-05' }, T), 'err');
  const gone = Object.assign({}, s, { leave: '2026-11-30', join: '' });
  assert.equal(F.status(gone, T), 'end');
  assert.deepEqual(F.todos(gone, T), []);
  assert.equal(F.states(gone, T)[8].state, 'done');
});

test('종사자 전 과정: 분기 상담 92일, 건강검진 1년이 지나면 알린다', () => {
  const F = L.staffFlow, T = '2026-12-29', base = { join: '2024-03-02', birth: '1970-05' };
  const of = (flow) => Object.assign({}, base, { flow });
  assert.equal(F.status(of({ consult: { date: '2026-09-28' } }), T), 'ok');   // 92일째
  assert.equal(F.status(of({ consult: { date: '2026-09-27' } }), T), 'warn'); // 93일째
  assert.equal(F.states(of({ consult: { date: '2026-09-27' } }), T)[4].state, 'due');
  assert.equal(F.status(of({ health: { date: '2026-01-29' } }), T), 'ok');    // 334일
  assert.equal(F.status(of({ health: { date: '2026-01-27' } }), T), 'warn');  // 336일: 30일 안쪽
  assert.equal(F.status(of({ health: { date: '2025-12-28' } }), T), 'err');   // 366일
});

/* ---------- 일정·기록 ---------- */

test('일정: 달력 주, 요일 반복, 시간 겹침, 기록 상태', () => {
  const S = L.schedule;
  const w = S.weeks('2026-12'); // 2026-12-01은 화요일
  assert.equal(w.length, 5);
  assert.deepEqual(w[0], ['', '', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']);
  assert.equal(w[4][4], '2026-12-31');
  assert.deepEqual(S.repeatDates('2026-12-10', []), ['2026-12-10']);
  assert.deepEqual(S.repeatDates('2026-12-10', [1, 4]), ['2026-12-10', '2026-12-14', '2026-12-17', '2026-12-21', '2026-12-24', '2026-12-28', '2026-12-31']);
  const p = (id, time, code, staffId, o) => Object.assign({ id, date: '2026-12-10', time, code, staffId, service: 'care' }, o);
  assert.deepEqual([...S.clashes([p('a', '09:00', '180', 's1'), p('b', '12:00', '60', 's1'), p('c', '11:30', '60', 's1'), p('d', '09:00', '180', 's2'), p('e', '10:00', 'in', 's9', { staffId2: 's2', service: 'bath' }), p('f', '13:00', '60', 's1')])].sort(), ['a', 'b', 'c', 'd', 'e']);
  assert.equal(S.endText(p('a', '09:00', '180')), '12:00');
  assert.equal(S.statusOf({ date: '2026-12-10', done: true }, '2026-12-29'), 'done');
  assert.equal(S.statusOf({ date: '2026-12-10' }, '2026-12-29'), 'miss');
  assert.equal(S.statusOf({ date: '2026-12-29' }, '2026-12-29'), 'plan');
});

test('일정: 지난달 일정을 같은 주·같은 요일로 옮기고 기록은 비운다', () => {
  const S = L.schedule; let n = 0;
  const src = [{ id: 'x', date: '2026-12-08', time: '09:00', clientId: 'c', staffId: 's', service: 'care', code: '180', done: true, note: '메모' }, { id: 'y', date: '2026-12-31', time: '', clientId: 'c', service: 'care', code: '60' }];
  const out = S.copyMonth(src, '2027-01', () => 'n' + (++n)); // 둘째 화요일 → 2027-01-12, 다섯째 목요일 → 2027-01-29(금 1일 시작이라 다섯째 목요일은 없음)
  assert.equal(out[0].date, '2027-01-12');
  assert.deepEqual([out[0].done, out[0].note, out[0].id], [false, '', 'n1']);
  assert.equal(out.length, 1);
  assert.equal(S.prevMonth('2027-01'), '2026-12');
});

/* ---------- 평가 준비 ---------- */

test('평가 준비: 방문요양 26개·방문목욕 25개 지표, 각 100점', () => {
  const E = L.evals;
  assert.deepEqual([E.ITEMS.care.length, E.ITEMS.bath.length], [26, 25]);
  ['care', 'bath'].forEach((k) => assert.equal(E.ITEMS[k].reduce((a, i) => a + i.pts, 0), 100));
  assert.deepEqual(E.ITEMS.care.filter((i) => i.isNew).map((i) => i.no), [2, 20, 21, 22, 26]);
  assert.deepEqual(E.ITEMS.bath.filter((i) => i.isNew).map((i) => i.no), [2, 20, 21, 22, 23, 24, 25]);
});

test('평가 준비: 쌓인 기록으로 자동 확인하고, 손으로 정한 값이 먼저다', () => {
  const E = L.evals, T = '2026-12-29';
  const data = {
    staff: [{ name: '가', job: 'caregiver', join: '2024-01-02', flow: { consult: { date: '2026-10-05' }, health: { date: '2026-03-01' } } }, { name: '나', job: 'caregiver', join: '2026-03-02', flow: { consult: { date: '2026-09-30' } } },
      { name: '다', job: 'caregiver', join: '2026-11-03' }, { name: '라', job: 'caregiver', join: '2020-01-01', leave: '2026-06-30' }],
    clients: [{ name: 'ㄱ', flow: { visit: { date: '2026-12-03' }, assess: { date: '2026-01-10' } } }, { name: 'ㄴ', flow: { visit: { date: '2026-11-28' }, end: { date: '2026-12-01' } } }, { name: 'ㄷ', flow: {} }],
  };
  const talk = E.autoOf('care:2:1', data, T); // 이번 분기 입사자(다)와 퇴사자(라)는 빼고 본다
  assert.deepEqual([talk.total, talk.done, talk.miss], [2, 1, ['나']]);
  assert.deepEqual(E.autoOf('bath:10:1', data, T).miss, ['나', '다']);
  const visit = E.autoOf('care:11:1', data, T); // 종결한 수급자(ㄴ)는 뺀다
  assert.deepEqual([visit.total, visit.miss], [2, ['ㄷ']]);
  assert.equal(E.autoOf('care:15:1', data, T).done, 1);
  const career = E.autoOf('care:3:1', data, T); // 6개월 이상 2명(가, 나) 가운데 2년 이상 1명
  assert.deepEqual([career.total, career.done, career.ok], [2, 1, true]);
  assert.equal(E.autoOf('care:1:1', data, T), null);
  const it = E.ITEMS.care[1];
  assert.equal(E.itemOf(it, {}, data, T).state, 'no');
  assert.deepEqual(E.itemOf(it, { 'care:2:1': { state: 'ok' }, 'care:2:2': { state: 'ok' } }, data, T), { states: ['ok', 'ok'], state: 'ok', score: 4 });
  assert.equal(E.itemOf(E.ITEMS.care[0], {}, data, T).state, 'none');
  const s = E.summary('care', { 'care:1:1': { state: 'ok' } }, data, T);
  assert.equal(s.ok + s.no + s.none, 26);
  assert.equal(s.total, 100);
});

/* ---------- 본인부담금 수납 ---------- */

test('본인부담금: 은행 입금내역에서 입금만 읽는다', () => {
  const C = L.copay;
  const rows = [['계좌 거래내역'], ['조회기간', '2026-12-01 ~ 2026-12-31'], ['거래일시', '적요', '출금액(원)', '입금액(원)', '잔액'],
    ['2026.12.24 10:11:12', '강보리', '', '192,600', '1,000,000'], ['2026-12-25', '관리비', '50,000', '0', '950,000'], [46383, '김보호(강보리)', 0, 30000, 980000], ['합계', '', '', '', '']];
  assert.deepEqual(C.parseDeposits(rows), [{ date: '2026-12-24', amount: 192600, name: '강보리' }, { date: '2026-12-27', amount: 30000, name: '김보호(강보리)' }]);
  assert.equal(C.parseDeposits([['이름', '금액']]), null);
  assert.equal(C.dateOf('20261227'), '2026-12-27');
  assert.equal(C.dateOf('열두시'), '');
});

test('본인부담금: 입금자명, 보호자 이름, 금액 순으로 수급자에게 맞춘다', () => {
  const C = L.copay;
  const targets = [{ id: 'a', names: ['강보리', '김보호'], due: 192600 }, { id: 'b', names: ['나들꽃', ''], due: 142800 }, { id: 'c', names: ['도라지', undefined], due: 142800 }, { id: 'd', names: ['마루한', ''], due: 78400 }];
  const dep = (name, amount) => ({ date: '2026-12-24', amount, name });
  const out = C.match(targets, [dep('강 보리', 100000), dep('김보호', 92600), dep('한빛복지', 78400), dep('신현우', 142800), dep('모르는분', 5000)]);
  assert.deepEqual(out.matched.map((x) => [x.clientId, x.why]), [['a', 'name'], ['a', 'name'], ['d', 'amount']]);
  assert.deepEqual(out.unmatched.map((x) => x.name), ['신현우', '모르는분']); // 같은 금액이 두 명이면 맞추지 않는다
  assert.deepEqual([C.statusOf(100, 100), C.statusOf(100, 40), C.statusOf(100, 0), C.statusOf(0, 0), C.statusOf(100, 120)], ['done', 'part', 'none', 'zero', 'over']);
  assert.deepEqual([C.receiptOk('261204819'), C.receiptOk('2612048'), C.receiptOk('')], [true, false, false]);
});

/* ---------- 복지용구 ---------- */

test('복지용구: 연 한도액 적용기간은 인정 시작일부터 1년 단위', () => {
  const Q = L.equip;
  assert.equal(Q.ITEMS.length, 27);
  assert.deepEqual(Q.windowOf('2025-03-15', '2026-12-29'), { from: '2026-03-15', to: '2027-03-14', guess: false });
  assert.deepEqual(Q.windowOf('2025-03-15', '2026-03-14'), { from: '2025-03-15', to: '2026-03-14', guess: false });
  assert.deepEqual(Q.windowOf('', '2026-12-29'), { from: '2026-01-01', to: '2026-12-31', guess: true });
  const win = { from: '2026-03-15', to: '2027-03-14' };
  assert.equal(Q.costIn({ kind: 'buy', date: '2026-05-01', amount: 30000, qty: 2 }, win), 60000);
  assert.equal(Q.costIn({ kind: 'buy', date: '2026-03-01', amount: 30000 }, win), 0);
  assert.equal(Q.costIn({ kind: 'rent', date: '2026-01-10', to: '2026-06-20', amount: 50000 }, win), 200000); // 3~6월 네 달
  assert.equal(Q.costIn({ kind: 'rent', date: '2026-12-01', to: '', amount: 50000 }, win), 200000); // 12~3월 네 달
});

test('복지용구: 한도액, 품목 한도, 구입·대여 동시, 급여방식을 확인한다', () => {
  const Q = L.equip, T = '2026-12-29', c = { id: 'c', certFrom: '2026-01-01' };
  const r = (o) => Object.assign({ clientId: 'c', qty: 1 }, o);
  const ok = Q.summary([r({ itemId: 'ebed', kind: 'rent', date: '2026-06-01', amount: 60000 }), r({ itemId: 'handle', kind: 'buy', date: '2026-02-01', amount: 20000, qty: 10 }), r({ itemId: 'cane', kind: 'buy', date: '2026-02-01', amount: 15000, clientId: 'x' })], c, T);
  assert.deepEqual([ok.used, ok.left, ok.renting, ok.warns], [620000, 980000, 1, []]);
  const bad = Q.summary([r({ itemId: 'ebed', kind: 'rent', date: '2026-01-01', amount: 100000 }), r({ itemId: 'mbed', kind: 'rent', date: '2026-06-01', amount: 80000 }),
    r({ itemId: 'cane', kind: 'buy', date: '2025-06-01', amount: 15000 }), r({ itemId: 'cane', kind: 'buy', date: '2026-06-01', amount: 15000 }),
    r({ itemId: 'mattress', kind: 'buy', date: '2026-03-01', amount: 100000 }), r({ itemId: 'mattress', kind: 'rent', date: '2026-10-01', amount: 20000 }),
    r({ itemId: 'wheel', kind: 'buy', date: '2026-03-01', amount: 100000 }), r({ itemId: 'socks', kind: 'buy', date: '2026-03-01', amount: 3000, qty: 7 })], c, T);
  const has = (s) => bad.warns.some((w) => w.text.includes(s));
  assert.ok(has('연 한도액을'));
  assert.ok(has('전동침대·수동침대: 같은 품목을 2개 대여 중'));
  assert.ok(has('지팡이: 사용 가능 햇수 2년 안에 2개를 구입'));
  assert.ok(has('욕창예방매트리스: 구입과 대여를 함께'));
  assert.ok(has('수동휠체어: 대여만 되는 품목'));
  assert.ok(has('미끄럼방지양말: 연 한도액 적용기간 안에 7개'));
  assert.equal(Q.summary([r({ itemId: 'ebed', kind: 'rent', date: '2026-06-01', to: '2027-01-10', amount: 60000 })], c, T).warns[0].level, 'warn');
});

/* ---------- 예산·결산 ---------- */

test('예산·결산: 과목표와 한 해 실적 모으기', () => {
  const B = L.budget;
  assert.equal(B.accounts('i').length, 29);
  assert.equal(B.accounts('o').length, 38);
  assert.equal(new Set(B.ACCOUNTS.map((a) => a.key)).size, B.ACCOUNTS.length);
  assert.deepEqual([B.guessOut('임차료'), B.guessOut('차량 유지비'), B.guessOut('통신비·전산 사용료'), B.guessOut('간식')], ['o136', 'o135', 'o133', 'o137']);
  const m = (o) => ({ revenue: { selfPay: 100, benefit: 900, nhis: 800, grants: 200, other: 0 }, cost: { wage: 600, severance: 50, employer: 60 }, month: { expenses: o } });
  assert.deepEqual(B.autoActual([m([{ name: '임차료', amount: 70 }]), m([{ name: '임차료', amount: 70 }, { name: '소모품', amount: 5 }])]),
    { i112: 200, i611: 1600, i612: 400, o111: 1200, o115: 100, o116: 120, o136: 140, o132: 5 });
});

test('예산·결산: 추경이 있으면 마지막 추경이 예산이고, 손으로 적은 결산액이 먼저다', () => {
  const B = L.budget, b = B.blank();
  b.main = { i611: 1000, o111: 800, o811: 200 };
  assert.equal(B.current(b).name, '본예산');
  assert.deepEqual(B.checks(b, {}), []);
  b.extras.push({ id: 'x', plan: { i611: 1500, o111: 1200, o811: 200 } });
  assert.equal(B.current(b).name, '1차 추가경정예산');
  assert.match(B.checks(b, {})[0].text, /세입 합계와 세출 합계가 100원 다릅니다/);
  b.actual = { o811: 0, i611: '' };
  const so = B.settle(b, { o111: 1300, o811: 50, i611: 1400 }, 'o'), row = (k) => so.rows.find((r) => r.key === k);
  assert.deepEqual([row('o111').actual, row('o111').diff, row('o111').pct, row('o811').actual, row('o811').manual], [1300, 100, 108.3, 0, true]);
  assert.equal(B.settle(b, { i611: 1400 }, 'i').actual, 1400);
  assert.ok(B.checks(b, { o111: 1300 }).some((w) => w.level === 'warn' && w.text.includes('111 급여')));
});

/* ---------- 주간 상태변화 기록 ---------- */

test('주간 기록: 주는 월요일에 시작하고, 이용이 끝난 수급자는 빠진다', () => {
  const W = L.weekly;
  assert.deepEqual([W.weekOf('2026-12-29'), W.weekOf('2026-12-28'), W.weekOf('2027-01-03'), W.shift('2026-12-28', 1), W.label('2026-12-28')], ['2026-12-28', '2026-12-28', '2026-12-28', '2027-01-04', '12월 28일 ~ 1월 3일']);
  const clients = [{ id: 'a', name: '강보리' }, { id: 'b', name: '나들꽃', flow: { end: { date: '2026-12-20' } } }, { id: 'c', name: '도라지', flow: { service: { date: '2027-01-04' } } }, { id: 'd', name: '마루한', flow: { end: { date: '2026-12-30' } } }];
  const recs = [{ id: '1', clientId: 'a', week: '2026-12-28', text: '식사량이 늘고 보행이 안정됨', checked: '' }, { id: '2', clientId: 'd', week: '2026-12-28', text: '기록', checked: '2026-12-29' }, { id: '3', clientId: 'a', week: '2026-12-21', text: '지난주 기록', checked: '' }];
  const s = W.summary(clients, recs, '2026-12-28');
  assert.deepEqual([s.total, s.none, s.wait, s.ok, s.rows.map((x) => x.client.id)], [2, 0, 1, 1, ['a', 'd']]);
  assert.equal(W.summary(clients, recs, '2027-01-04').none, 2);
  assert.deepEqual(W.history(recs, 'a').map((r) => r.week), ['2026-12-28', '2026-12-21']);
  assert.equal(W.count('  가 나\n다 '), 5);
});

test('주간 기록: 붙여 넣은 글에서 원문과 최종 기록을 가른다', () => {
  const W = L.weekly;
  assert.deepEqual(W.split('요양보호사 입력 원문: 식사 잘함, 무릎 통증\n최종 기록: 식사량은 양호하나 무릎 통증을 호소함.'), { raw: '식사 잘함, 무릎 통증', text: '식사량은 양호하나 무릎 통증을 호소함.' });
  assert.deepEqual(W.split('식사량은 양호함.'), { raw: '', text: '식사량은 양호함.' });
  assert.deepEqual(W.split('최종 기록\n보행이 안정됨.'), { raw: '', text: '보행이 안정됨.' });
});

test('주간 기록: 기록지 시스템에서 내보낸 파일을 넣는다', () => {
  const W = L.weekly; let n = 0; const id = () => 'w' + (n += 1);
  const rows = [['week', 'recipient', 'caregiver', 'raw', 'final'], ['2026-12-28', '강보리', '김하나', '식사 잘함', '식사량이 양호함.'], ['2026-12-28', '모르는분', '김하나', '', '기록'], ['2026-12-28', '나들꽃', '', '', '']];
  const items = W.parseExport(rows, '2026-12-21');
  assert.deepEqual(items, [{ name: '강보리', staff: '김하나', week: '2026-12-28', raw: '식사 잘함', text: '식사량이 양호함.', written: '2026-12-28' }, { name: '모르는분', staff: '김하나', week: '2026-12-28', raw: '', text: '기록', written: '2026-12-28' }]);
  assert.equal(W.parseExport([['이름', '금액']], '2026-12-21'), null);
  assert.equal(W.parseExport([['수급자', '최종 기록'], ['강보리', '기록']], '2026-12-21')[0].week, '2026-12-21');
  const clients = [{ id: 'a', name: '강보리' }], staff = [{ id: 's', name: '김하나' }];
  const r1 = W.merge([], items, clients, staff, id, '2026-12-29');
  assert.deepEqual([r1.add, r1.unknown, r1.list[0].staffId, r1.list[0].clientId], [1, ['모르는분'], 's', 'a']);
  assert.equal(W.merge(r1.list, items, clients, staff, id, '2026-12-29').same, 1);
  const checked = [Object.assign({}, r1.list[0], { text: '옛 기록', checked: '2026-12-29' })];
  const r3 = W.merge(checked, items, clients, staff, id, '2026-12-30');
  assert.deepEqual([r3.conflicts.length, r3.conflicts[0].old.checked, r3.conflicts[0].next.text, r3.list[0].text], [1, '2026-12-29', '식사량이 양호함.', '옛 기록']);
  assert.equal(W.resolve(r3.list, r3.conflicts, [])[0].text, '옛 기록');
  const done = W.resolve(r3.list, r3.conflicts, [r3.conflicts[0].id])[0];
  assert.deepEqual([done.text, done.checked], ['식사량이 양호함.', '']);
});

test('주간 기록: 구분 칸으로 원문과 최종 기록이 따로 온 파일', () => {
  const W = L.weekly;
  const rows = [['주차 시작', '요양보호사', '수급자', '구분', '작성상태', '기록'], ['2026-12-28', '김하나', '강보리', '요양보호사 입력 원문', '작성완료', '식사 잘함'], ['2026-12-28', '김하나', '강보리', '최종 기록', '작성완료', '식사량이 양호함.'], ['2026-12-28', '김하나', '나들꽃', '', '미작성', ''], ['2026-12-28', '김하나', '도라지', '기록', '작성완료', '보행이 안정됨.']];
  assert.deepEqual(W.parseExport(rows, '2026-12-21'), [{ name: '강보리', staff: '김하나', week: '2026-12-28', raw: '식사 잘함', text: '식사량이 양호함.', written: '2026-12-28' }, { name: '도라지', staff: '김하나', week: '2026-12-28', raw: '', text: '보행이 안정됨.', written: '2026-12-28' }]);
});

test('주간 기록: 한 수급자를 한 주에 두 사람이 쓰면 한 건으로 합친다', () => {
  const W = L.weekly; let n = 0;
  const items = W.parseExport([['주차 시작', '요양보호사', '수급자', '입력 원문', '최종 기록'], ['2026-12-14', '김하나', '강보리', '원문1', '오전 기록'], ['2026-12-14', '이두리', '강보리', '원문2', '오후 기록']], '');
  const r = W.merge([], items, [{ id: 'a', name: '강보리' }], [{ id: 's', name: '김하나' }], () => 'w' + (n += 1), '2026-12-29');
  assert.deepEqual([r.add, r.list.length, r.list[0].text, r.list[0].raw, r.list[0].staffId], [1, 1, '[김하나] 오전 기록\n[이두리] 오후 기록', '원문1\n원문2', '']);
});

test('주간 기록: 한 달치 기록지는 달에 걸친 주를 그 달 날짜로 자른다', () => {
  const recs = [{ clientId: 'a', week: '2026-11-30', text: '가' }, { clientId: 'a', week: '2026-12-28', text: '나' }, { clientId: 'a', week: '2026-12-14', text: '다' }, { clientId: 'b', week: '2026-12-14', text: '라' }, { clientId: 'a', week: '2026-11-23', text: '마' }];
  assert.deepEqual(L.weekly.monthRows(recs, 'a', '2026-12').map((x) => [x.from, x.to, x.record.text]), [['2026-12-01', '2026-12-06', '가'], ['2026-12-14', '2026-12-20', '다'], ['2026-12-28', '2026-12-31', '나']]);
});

test('주간 기록: 케어포 상태변화 기록지 시트를 읽고, 이미 있는 주는 견줘 보게 넘긴다', () => {
  const W = L.weekly; let n = 0;
  const sheet = { name: '강보리', rows: [['상태변화 기록지'], ['2027.01.03'], ['예시센터'], [], ['수급자', '', '강보리', '생년월일(성별)', '1940.01.01 (여)'], ['인정번호', '', 'L0000000000'], [], ['수급자 상태변화 기록'], [], ['기간', '상태변화기록 내용', '', '', '', '', '작성자'], ['2026.12.01\n~\n2026.12.06', '식사량 양호.', '', '', '', '', '김하나'], ['2026.12.07\n~\n2026.12.13', '보행 안정.', '', '', '', '', '김하나'], [], ['▶주1회 이상 반드시 작성']] };
  const items = W.parseCarefor([sheet, { name: '빈', rows: [['다른 표']] }]);
  assert.deepEqual(items.map((x) => [x.name, x.week, x.text, x.staff]), [['강보리', '2026-11-30', '식사량 양호.', '김하나'], ['강보리', '2026-12-07', '보행 안정.', '김하나']]);
  assert.equal(W.parseCarefor([{ name: 'x', rows: [['주차 시작', '수급자', '기록']] }]), null);
  const old = [{ id: 'o', clientId: 'a', week: '2026-12-07', text: '먼저 있던 기록', checked: '' }];
  const r = W.merge(old, items, [{ id: 'a', name: '강보리' }], [], () => 'w' + (n += 1), '2026-12-29');
  assert.deepEqual([r.add, r.conflicts.length, r.list[0].text], [1, 1, '먼저 있던 기록']);
});

test('주간 기록: 작성일을 읽어 넣고, 같은 기록에 작성일이 비어 있으면 채운다', () => {
  const W = L.weekly; let n = 0; const id = () => 'w' + (n += 1), cl = [{ id: 'a', name: '강보리' }];
  const items = W.parseExport([['주차 시작', '수급자', '작성일', '최종 기록'], ['2026-12-14', '강보리', '2026.12.18 09:30', '기록']], '');
  assert.equal(items[0].written, '2026-12-18');
  assert.equal(W.merge([], items, cl, [], id, '2026-12-29').list[0].written, '2026-12-18');
  const r = W.merge([{ id: 'o', clientId: 'a', week: '2026-12-14', text: '기록' }], items, cl, [], id, '2026-12-29');
  assert.deepEqual([r.same, r.dated, r.list[0].written], [1, 1, '2026-12-18']);
});

test('저장 글 줄이기: 줄였다 풀면 원래 글과 같고, 옛 글은 그대로 읽는다', () => {
  const P = require(path.join(__dirname, '../assets/js/pack.js'));
  const rec = (i) => JSON.stringify({ id: 'w' + i, clientId: 'c' + (i % 7), week: '2026-12-' + String(1 + (i % 28)).padStart(2, '0'), text: '식사량이 양호하고 보행이 안정됨. 😀 ' + i, raw: '' });
  const big = '[' + Array.from({ length: 3000 }, (x, i) => rec(i)).join(',') + ']';
  const small = P.enc(big);
  assert.equal(P.dec(small), big);
  assert.ok(small.length < big.length / 2);
  assert.equal(P.dec('{"a":1}'), '{"a":1}');
  assert.equal(P.dec(P.enc('짧은 글')), '짧은 글');
  assert.equal(P.dec(null), null);
});

test('주간 기록: 케어포 글 머리의 ‘05일(금) :’에서 작성일을 읽는다', () => {
  const W = L.weekly;
  assert.equal(W.writtenFrom('04일(금) : 식사 양호', '2026-11-30'), '2026-12-04');
  assert.equal(W.writtenFrom('05일(금) : 요일이 틀려도 날짜로', '2026-11-30'), '2026-12-05');
  assert.equal(W.writtenFrom('2일(토) : x', '2026-12-28'), '2027-01-02');
  assert.equal(W.writtenFrom('날짜 없이 쓴 글', '2026-12-28'), '');
  const recs = [{ week: '2026-12-14', text: '18일(금) : 가' }, { week: '2026-12-14', text: '나', written: '' }, { week: '2026-12-14', text: '19일(토) : 다', written: '2026-12-20' }];
  assert.equal(W.fillWritten(recs), 1);
  assert.deepEqual(recs.map((r) => r.written || ''), ['2026-12-18', '', '2026-12-20']);
});

test('주간 기록: 케어포 글 머리 날짜는 떼어 작성일로, 기록지 시스템은 작성 주차를 작성일로', () => {
  const W = L.weekly;
  const sheet = { name: 'x', rows: [['수급자', '', '강보리'], ['기간', '상태변화기록 내용', '작성자'], ['2026.12.01\n~\n2026.12.06', '04일(금) : 식사량 양호.', '김하나']] };
  assert.deepEqual(W.parseCarefor([sheet]).map((x) => [x.text, x.written]), [['식사량 양호.', '2026-12-04']]);
  assert.equal(W.stripLead('날짜 없는 글'), '날짜 없는 글');
  assert.equal(W.parseExport([['주차 시작', '수급자', '기록'], ['2026-12-14', '강보리', '기록']], '')[0].written, '2026-12-14');
  assert.equal(W.parseExport([['주차 시작', '수급자', '작성일', '기록'], ['2026-12-14', '강보리', '2026-12-18', '기록']], '')[0].written, '2026-12-18');
});

test('주간 기록: 같은 작성자의 같은 주 기록이 여러 번 오면 이어 붙이지 않고 긴 것 하나만 남긴다', () => {
  const W = L.weekly; let n = 0;
  const it = (staff, text) => ({ name: '강보리', staff, week: '2026-12-21', raw: '', text });
  const r = W.merge([], [it('김하나', '짧은 글'), it('김하나', '조금 더 긴 글입니다'), it('김하나', '짧은 글'), it('김하나', '중간 글')], [{ id: 'a', name: '강보리' }], [{ id: 's', name: '김하나' }], () => 'w' + (n += 1), '2026-12-29');
  assert.deepEqual([r.add, r.list.length, r.list[0].text, r.list[0].staffId], [1, 1, '조금 더 긴 글입니다', 's']);
  const r2 = W.merge([], [it('김하나', '가'), it('이두리', '나'), it('김하나', '가나다'), it('이두리', '나')], [{ id: 'a', name: '강보리' }], [], () => 'w' + (n += 1), '2026-12-29');
  assert.equal(r2.list[0].text, '[김하나] 가나다\n[이두리] 나');
});

test('서류 대장: 빠진 기본 서류, 기한, 서명 대기, 해당 없음', () => {
  const D = L.docs, T = '2026-12-29'; let n = 0; const id = () => 'd' + (n += 1);
  const p = { id: 'c1', name: '강보리' };
  assert.deepEqual([D.summary(p, 'client', T).miss, D.summary(p, 'client', T).level], [6, 'err']);
  D.put(p, { name: '장기요양인정서', kind: 'in', date: '2026-01-01', until: '2027-01-10' }, id);
  D.put(p, { name: '장기요양급여 이용계약서', kind: 'deal', date: '2026-01-02', sign: 'wait' }, id);
  D.put(p, { name: '욕구사정 평가서', kind: 'plan', until: '2026-12-01' }, id);
  const st = (name) => D.rows(p, 'client', T).list.find((x) => x.name === name).state;
  assert.deepEqual([st('장기요양인정서'), st('장기요양급여 이용계약서'), st('욕구사정 평가서'), st('급여제공계획서')], ['soon', 'sign', 'over', 'miss']);
  D.skip(p, '표준장기요양이용계획서', true);
  assert.deepEqual([D.summary(p, 'client', T).miss, D.rows(p, 'client', T).skipped], [2, ['표준장기요양이용계획서']]);
  const d = p.docs[0]; D.put(p, Object.assign({}, d, { until: '2028-01-01' }), id);
  assert.deepEqual([p.docs.length, st('장기요양인정서')], [3, 'ok']);
  D.remove(p, d.id); assert.equal(st('장기요양인정서'), 'miss');
  assert.equal(D.put(p, { name: '  ' }, id), null);
  assert.equal(D.summary({ id: 's', docs: D.BASE.staff.map(([name], i) => ({ id: 'x' + i, name })) }, 'staff', T).level, 'ok');
});
test('일정: 월요일부터 시작하는 달력', () => {
  const S = globalThis.LTC.schedule, w = S.weeks('2026-12', true);
  assert.deepEqual(w[0], ['', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
  assert.equal(w.flat().filter(Boolean).length, 31);
  assert.equal(S.weeks('2026-11', true)[0][6], '2026-11-01');                                  // 1일이 일요일인 달
  assert.equal(S.weeks('2026-12')[0][2], '2026-12-01');                                       // 기관 연간 일정은 일요일부터 그대로
});
