/* 실행: node --test */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
['tax-table', 'rates', 'engine'].forEach((f) => require(path.join(__dirname, '../assets/js', f + '.js')));
const L = globalThis.LTC;

const org = { five: true, sundayPremium: true, longevityNet: true };
const data = (o) => Object.assign({ org, staff: [], clients: [], months: {}, rateOverrides: {} }, o);
const month = (o) => Object.assign(L.emptyMonth(), o);
const line = (p, key) => (p.lines.find((l) => l.key === key) || { amount: 0 }).amount;
const ded = (p, key) => p.deductions.find((l) => l.key === key).amount;

test('간이세액표: 원문 표의 값과 같다', () => {
  // 별표 2 원문에서 직접 옮긴 값
  assert.equal(L.tableTax(1059999, 1), 0);
  assert.equal(L.tableTax(1060000, 1), 1040);
  assert.equal(L.tableTax(2605000, 1), 39690);
  assert.equal(L.tableTax(2600000, 2), 32020);
  assert.equal(L.tableTax(2805000, 9), 2630);
  assert.equal(L.tableTax(9059999, 1), 1200540);
  assert.equal(L.tableTax(9790000, 11), 914970);
  assert.equal(L.tableTax(10000000, 1), 1507400);
  // 1,200만 원: 1,507,400 + 2,000,000×98%×35% + 25,000
  assert.equal(L.tableTax(12000000, 1), 1507400 + 686000 + 25000);
});

test('간이세액표: 빠진 구간이 없고 급여가 오르면 세액이 줄지 않는다', () => {
  let prev = -1;
  for (let w = 770000; w <= 10000000; w += 5000) {
    const t = L.tableTax(w, 1);
    assert.ok(t >= prev, w + '원에서 세액이 줄어듦');
    prev = t;
  }
});

test('소득세: 자녀 공제, 80% 선택, 소액부징수', () => {
  assert.equal(L.incomeTax(2605000, 1, 1, 100), 39690 - 20830);
  assert.equal(L.incomeTax(2605000, 1, 2, 100), 0);
  assert.equal(L.incomeTax(2605000, 1, 0, 80), 31750); // 31,752 → 10원 미만 버림
  assert.equal(L.incomeTax(1060000, 1, 0, 80), 0);     // 832원 → 1천 원 미만
});

test('4대보험: 2026년 월 250만 원', () => {
  const r = L.ratesFor('2026-12', {});
  const i = L.insurance({}, 2500000, r);
  assert.deepEqual(i.worker, { np: 118750, hi: 89870, ltc: 11800, ei: 22500, total: 242920 });
  // 사업주: 고용 22,500 + 6,250, 산재 16,500
  assert.deepEqual(i.employer, { np: 118750, hi: 89870, ltc: 11800, ei: 28750, wc: 16500, total: 265670 });
});

test('4대보험: 2027년 요율과 국민연금 상·하한', () => {
  const r = L.ratesFor('2027-01', {});
  assert.equal(r.year, 2027);
  const i = L.insurance({}, 2500000, r);
  assert.equal(i.worker.np, 125000);
  assert.equal(i.worker.ltc, 12490); // 89,870 × 13.90% = 12,491.9
  assert.equal(L.insurance({}, 9000000, r).worker.np, 329500); // 상한 659만
  assert.equal(L.ratesFor('2026-06', {}).npMax, 6370000);
  assert.equal(L.ratesFor('2026-07', {}).npMax, 6590000);
  assert.equal(L.insurance({ ins: { np: false, ei: 'stab' } }, 1000000, r).worker.np, 0);
  assert.equal(L.insurance({ ins: { np: false, ei: 'stab' } }, 1000000, r).worker.ei, 0);
  assert.equal(L.insurance({ ins: { np: false, ei: 'stab' } }, 1000000, r).employer.ei, 2500);
});

test('수가표: 보도자료의 본인부담금과 맞아떨어진다', () => {
  const r6 = L.YEARS[2026], r7 = L.YEARS[2027];
  const c = (v, p) => Math.round(v * p / 100);
  assert.deepEqual(L.CARE_CODES.map((m) => c(r6.care[m], 15)), [2618, 3798, 5118, 6515, 7596, 8553, 9530, 10512]);
  assert.deepEqual(L.CARE_CODES.map((m) => c(r7.care[m], 15)), [2717, 3942, 5313, 6762, 7884, 8879, 9891, 10911]);
  assert.deepEqual([1, 2, 3, 4, 5, 6].map((g) => c(r7.day[8][g], 15)), [10829, 10031, 9263, 9009, 8753, 8753]);
  assert.deepEqual([1, 2, 3, 4, 5].map((g) => c(r7.day[13][g], 15)), [12792, 11850, 10949, 10694, 10442]);
  assert.deepEqual([1, 2, 3].map((g) => c(r7.home.d[g], 20)), [19276, 17882, 16888]);
  assert.deepEqual([1, 2, 3].map((g) => c(r7.group.d[g], 20)), [15452, 14338, 13216]);
  assert.deepEqual([1, 2, 3, 4, 5].map((g) => c(r7.short.d[g], 15)), [11505, 10655, 9842, 9582, 9321]);
  assert.deepEqual(['in', 'home', 'none'].map((g) => c(r7.bath[g], 15)), [13821, 12461, 7781]);
  assert.deepEqual([15, 30, 60].map((g) => c(r7.nurse[g], 15)), [6645, 8334, 10026]);
});

test('시급제 요양보호사: 주휴 별도', () => {
  const s = { id: 'a', name: '가', job: 'caregiver', unit: 'care', payType: 'hourly', hourly: 12000, longevity: 'none', family: 1 };
  const d = data({
    staff: [s], clients: [{ id: 'c', name: '수', grade: '3', copay: 'general' }],
    months: { '2026-12': month({ visits: [{ id: 'v', clientId: 'c', staffId: 'a', service: 'care', code: '180', count: 26 }] }) },
  });
  const m = L.computeMonth(d, '2026-12');
  const p = m.pays[0];
  assert.equal(p.hours, 78);
  assert.equal(line(p, 'base') + line(p, 'extra'), 936000);
  assert.equal(line(p, 'base'), 78 * 10320);
  assert.equal(line(p, 'juhyu'), 187200); // 78h ÷ 5 = 15.6h × 12,000
  assert.equal(p.gross, 1123200);
  assert.equal(ded(p, 'np'), 53340); // 1,123,000 × 4.75% = 53,342.5
  assert.equal(p.severance, 93600);
  assert.equal(p.net, p.gross - p.deducted);
  // 매출 57,020 × 26, 본인부담 15%
  assert.equal(m.revenue.total, 1482520);
  assert.equal(m.bills[0].copay, 222370);
  assert.equal(m.revenue.nhis + m.revenue.selfPay, m.revenue.total);
  assert.equal(m.profit, m.revenue.total - p.laborCost);
});

test('시급제: 주휴 포함 시급은 총액이 같고 최저임금은 ÷1.2로 본다', () => {
  const s = { id: 'a', name: '가', job: 'caregiver', unit: 'care', payType: 'hourly', hourly: 12300, juhyuIncluded: true, longevity: 'none' };
  const p = L.payroll(s, { hours: 100 }, [], { ym: '2026-12', rates: L.ratesFor('2026-12'), org });
  assert.equal(line(p, 'base') + line(p, 'juhyu'), 1230000);
  assert.ok(p.warnings.some((w) => w.level === 'error' && w.text.includes('최저임금'))); // 10,250 < 10,320
  const ok = L.payroll(Object.assign({}, s, { hourly: 12384 }), { hours: 100 }, [], { ym: '2026-12', rates: L.ratesFor('2026-12'), org });
  assert.ok(!ok.warnings.some((w) => w.text.includes('최저임금')));
  // 2027년에는 같은 시급이 최저임금 미달이 된다
  const next = L.payroll(Object.assign({}, s, { hourly: 12384 }), { hours: 100 }, [], { ym: '2027-01', rates: L.ratesFor('2027-01'), org });
  assert.ok(next.warnings.some((w) => w.text.includes('최저임금')));
});

test('주 15시간 미만이면 주휴수당과 퇴직적립이 없다', () => {
  const s = { id: 'a', name: '가', job: 'caregiver', payType: 'hourly', hourly: 12000, longevity: 'none' };
  const p = L.payroll(s, { hours: 50 }, [], { ym: '2026-12', rates: L.ratesFor('2026-12'), org });
  assert.equal(line(p, 'juhyu'), 0);
  assert.equal(p.severance, 0);
  assert.equal(p.gross, 600000);
});

test('월급제: 209시간 통상시급, 연장·야간, 비과세 식대, 중도입사', () => {
  const s = { id: 'a', name: '가', job: 'social', unit: 'care', payType: 'monthly', monthly: 2299000, weekly: 40, meal: 0, longevity: 'none' };
  const ctx = { ym: '2026-12', rates: L.ratesFor('2026-12'), org };
  assert.equal(L.monthlyPaidHours(40), 209);
  const p = L.payroll(s, { ot: 10, night: 4 }, [], ctx);
  assert.equal(p.ordinary, 11000);
  assert.equal(line(p, 'ot'), 165000);
  assert.equal(line(p, 'night'), 22000);
  const small = L.payroll(s, { ot: 10, night: 4 }, [], Object.assign({}, ctx, { org: { five: false } }));
  assert.equal(line(small, 'ot'), 110000);
  assert.equal(line(small, 'night'), 0);
  const meal = L.payroll(Object.assign({}, s, { meal: 250000 }), {}, [], ctx);
  assert.equal(meal.nontax, 200000);
  assert.equal(meal.taxable, 2349000);
  const mid = L.payroll(Object.assign({}, s, { join: '2026-12-17' }), {}, [], ctx);
  assert.equal(mid.gross, Math.round(2299000 * 15 / 31));
});

test('재직 기간 밖의 직원은 급여대장에 나오지 않는다', () => {
  const base = { job: 'office', payType: 'monthly', monthly: 2300000 };
  const d = data({ staff: [Object.assign({ id: '1', name: '퇴사', leave: '2026-11-30' }, base), Object.assign({ id: '2', name: '예정', join: '2027-01-02' }, base), Object.assign({ id: '3', name: '재직' }, base)] });
  assert.deepEqual(L.computeMonth(d, '2026-12').pays.map((p) => p.staff.name), ['재직']);
});

test('휴일 방문: 수가 가산과 임금 가산', () => {
  const s = { id: 'a', name: '가', job: 'caregiver', payType: 'hourly', hourly: 13000, weekly: 15, longevity: 'none' };
  const mk = (ym) => L.computeMonth(data({
    staff: [s], clients: [{ id: 'c', name: '수', grade: '3' }],
    months: { [ym]: month({ visits: [{ clientId: 'c', staffId: 'a', service: 'care', code: '180', count: 10, sunday: 2, holiday: 1 }] }) },
  }), ym);
  const a = mk('2026-12');
  // 일요일 57,020×30%=17,106→17,110원 ×2(고시 제52조제2항 반올림), 유급휴일 50%=28,510원
  assert.equal(a.revenue.benefit, 570200 + 34220 + 28510);
  assert.equal(line(a.pays[0], 'holprem'), 9 * 13000 * 0.5);
  assert.equal(line(a.pays[0], 'paidhol'), 3 * 13000); // 공휴일 3시간은 유급휴일수당까지 2.5배
  const b = mk('2027-01');
  // 2027년 유급휴일 60%: 59,190×60%=35,514→35,510
  assert.equal(b.revenue.benefit, 591900 + 17760 * 2 + 35510);
});

test('중증 가산: 매출에 더하고 요양보호사에게 전액 지급, 한도·본인부담에서 제외', () => {
  const s = { id: 'a', name: '가', job: 'caregiver', payType: 'hourly', hourly: 13000, longevity: 'none' };
  const m = L.computeMonth(data({
    staff: [s], clients: [{ id: 'c', name: '수', grade: '1', copay: 'cut40' }],
    months: { '2026-12': month({ visits: [{ clientId: 'c', staffId: 'a', service: 'care', code: '180', count: 20 }] }) },
  }), '2026-12');
  assert.equal(line(m.pays[0], 'severe'), 120000);
  assert.equal(m.revenue.grants, 120000);
  assert.equal(m.bills[0].home, 1140400);
  assert.equal(m.bills[0].copay, 102630); // 1,140,400 × 9% = 102,636
});

test('주 15시간 계약인데 실제 시간이 모자라면 알리고, 소정근로시간을 넣으면 주휴를 준다', () => {
  const run = (extra) => L.computeMonth(data({
    staff: [Object.assign({ id: 'a', name: 'a', job: 'caregiver', payType: 'hourly', hourly: 12000, longevity: 'none' }, extra)],
    clients: [{ id: 'c', name: '수', grade: '3' }],
    months: { '2026-12': month({ visits: [{ clientId: 'c', staffId: 'a', service: 'care', code: '180', count: 20 }] }) },
  }), '2026-12').pays[0];
  const blank = run({}), contract = run({ weekly: 15 });
  assert.ok(!blank.lines.some((l) => l.key === 'juhyu'));
  assert.equal(blank.severance, 0);
  assert.ok(blank.warnings.some((w) => w.text.includes('주 소정근로시간')));
  assert.equal(line(contract, 'juhyu'), Math.round(3 * L.WEEKS * 12000));
  assert.ok(contract.severance > 0);
  assert.ok(!contract.warnings.some((w) => w.text.includes('주 소정근로시간')));
});

test('방문목욕: 두 사람에게 나눠 잡는다', () => {
  const w = (id) => ({ id, name: id, job: 'caregiver', payType: 'hourly', hourly: 13000, bathPay: 25000, longevity: 'none' });
  const m = L.computeMonth(data({
    staff: [w('a'), w('b')], clients: [{ id: 'c', name: '수', grade: '2' }],
    months: { '2026-12': month({ visits: [{ clientId: 'c', staffId: 'a', staffId2: 'b', service: 'bath', code: 'in', count: 4 }] }) },
  }), '2026-12');
  assert.equal(line(m.pays[0], 'visit-bath'), 100000);
  assert.equal(line(m.pays[1], 'severe'), 12000);
  assert.equal(m.revenue.total, 88990 * 4 + 24000);
  assert.equal(m.pays[0].revenue, m.revenue.total / 2);
});

test('장기근속 장려금: 구간, 근무시간 요건, 기관부담분 제외', () => {
  const s = { id: 'a', name: '가', job: 'caregiver', unit: 'care', payType: 'hourly', hourly: 13000, join: '2023-12-01' };
  const r = L.ratesFor('2026-12');
  const ctx = { ym: '2026-12', rates: r, org };
  const p = L.payroll(s, { hours: 100 }, [], ctx);
  assert.equal(p.longevity.amount, 110000); // 37개월, 방문형
  const load = 1 + (4.75 + 3.595 * 1.1314 + 0.9 + 0.25 + 0.66) / 100 + 1 / 12;
  assert.equal(p.longevity.pay, Math.floor(110000 / load / 10) * 10);
  assert.equal(L.payroll(s, { hours: 59 }, [], ctx).longevity, null);
  const f = L.payroll({ id: 'b', name: '나', job: 'caregiver', unit: 'home', payType: 'monthly', monthly: 2300000, join: '2019-01-01' }, {}, [], Object.assign({}, ctx, { org: { longevityNet: false } }));
  assert.equal(line(f, 'longevity'), 180000);
  assert.equal(L.payroll({ id: 'c', name: '다', job: 'director', unit: 'home', payType: 'monthly', monthly: 3000000, join: '2019-01-01' }, {}, [], ctx).longevity, null);
});

test('월 한도액 초과분은 전액 본인부담', () => {
  const s = { id: 'a', name: '가', job: 'caregiver', payType: 'hourly', hourly: 13000, longevity: 'none' };
  const m = L.computeMonth(data({
    staff: [s], clients: [{ id: 'c', name: '수', grade: '5' }],
    months: { '2026-12': month({ visits: [{ clientId: 'c', staffId: 'a', service: 'care', code: '180', count: 25 }] }) },
  }), '2026-12');
  const b = m.bills[0];
  assert.equal(b.over, 1425500 - 1208900);
  assert.equal(b.selfPay, Math.floor(1208900 * 0.15 / 10) * 10 + b.over);
  assert.ok(m.warnings.some((w) => w.text.includes('월 한도액')));
});

test('주야간보호: 15일 이상 이용 시 한도 추가, 토·공휴일과 미이용일', () => {
  const m = L.computeMonth(data({
    clients: [{ id: 'c', name: '수', grade: '4' }],
    months: { '2026-12': month({ stays: [{ clientId: 'c', service: 'day', code: '8', days: 22, hol: 1, absent: 2 }] }) },
  }), '2026-12');
  assert.equal(m.revenue.total, 58010 * 22 + 17400 + 29000 * 2);
  assert.equal(m.bills[0].limit, 1691640);
  assert.equal(m.bills[0].over, 0);
});

test('입소시설: 20% 본인부담, 한도 없음, 외박 50%', () => {
  const m = L.computeMonth(data({
    clients: [{ id: 'c', name: '수', grade: '2' }],
    months: { '2027-01': month({ stays: [{ clientId: 'c', service: 'home', code: 'd', days: 28, absent: 3 }] }) },
  }), '2027-01');
  assert.equal(m.revenue.total, 89410 * 28 + 44700 * 3);
  assert.equal(m.bills[0].copay, Math.floor(m.revenue.total * 0.2 / 10) * 10);
});

test('마감한 달은 이후 시급·요율 변경에 흔들리지 않는다', () => {
  const s = { id: 'a', name: '가', job: 'caregiver', payType: 'hourly', hourly: 13000, longevity: 'none' };
  const d = data({ staff: [s], months: { '2026-12': month({ work: { a: { hours: 100 } } }) } });
  const before = L.computeMonth(d, '2026-12').pays[0].gross;
  d.months['2026-12'].closed = '2026-12-31';
  d.months['2026-12'].snapshot = JSON.parse(JSON.stringify({ staff: d.staff, clients: [], org: d.org, rates: L.ratesFor('2026-12') }));
  d.staff[0].hourly = 20000;
  d.rateOverrides = { 2026: { np: 99 } };
  assert.equal(L.computeMonth(d, '2026-12').pays[0].gross, before);
  assert.equal(L.computeMonth(d, '2026-12').rates.np, 9.5);
});

test('수익률: 매출 = 인건비 + 운영비 + 남는 돈, 유형별 합계도 일치', () => {
  const d = data({
    staff: [
      { id: 'a', name: '가', job: 'caregiver', unit: 'care', payType: 'hourly', hourly: 13000, join: '2020-01-01' },
      { id: 'b', name: '나', job: 'social', unit: 'care', payType: 'monthly', monthly: 2400000, weekly: 40 },
      { id: 'd', name: '다', job: 'director', unit: 'care', payType: 'monthly', monthly: 3000000, weekly: 40 },
    ],
    clients: [{ id: 'c', name: '수', grade: '1' }],
    months: { '2026-12': month({
      visits: [{ clientId: 'c', staffId: 'a', service: 'care', code: '180', count: 26 }, { clientId: 'c', staffId: 'a', service: 'nurse', code: '30', count: 2 }],
      expenses: [{ name: '임차료', amount: '1,000,000' }], income: [{ name: '기타', amount: 50000 }],
    }) },
  });
  const m = L.computeMonth(d, '2026-12');
  assert.equal(m.revenue.total, m.cost.wage + m.cost.employer + m.cost.severance + m.cost.expenses + m.profit);
  const svc = Object.values(m.services);
  assert.ok(Math.abs(svc.reduce((a, x) => a + x.revenue, 0) + m.revenue.other - m.revenue.total) < 1);
  assert.ok(Math.abs(svc.reduce((a, x) => a + x.labor, 0) + m.commonLabor - m.cost.labor) < 1);
});

test('시뮬레이션: 제시한 최대 시급을 넣으면 목표 수익률에 닿는다', () => {
  for (const juhyu of ['included', 'extra', 'none']) for (const dayType of ['normal', 'sunday', 'holiday']) for (const heavy of [false, true]) {
    const o = { rates: L.ratesFor('2027-01'), service: 'care', code: '180', hourly: 13000, juhyu, dayType, heavy, ins: {}, severance: true, overhead: 8, target: 5 };
    const max = L.simulateVisit(o).maxHourly;
    const at = L.simulateVisit(Object.assign({}, o, { hourly: max }));
    assert.ok(at.margin >= 0.05 - 1e-9 && at.margin < 0.0515, `${juhyu}/${dayType}: ${at.margin}`);
    assert.ok(Math.abs(at.price - at.wage - at.insurance - at.severance - at.expenses - at.profit) < 1e-6);
  }
});

test('지난해 기준값: 그 달에 시행하던 수가·요율을 쓴다', () => {
  const X = globalThis.LTC, r = (ym) => X.ratesFor(ym);
  assert.deepEqual(['2022-06', '2022-07', '2023-01', '2024-01', '2025-01', '2026-01', '2027-01'].map((m) => [r(m).fallback, r(m).care[180], r(m).ei]), [[false, 50400, 0.8], [false, 50400, 0.9], [false, 52880, 0.9], [false, 54320, 0.9], [false, 55350, 0.9], [false, 57020, 0.9], [false, 59190, 1]]);
  assert.deepEqual(['2022-06', '2022-07', '2024-06', '2025-07'].map((m) => r(m).npMax), [5240000, 5530000, 5900000, 6370000]); assert.equal(r('2022-07').changes, undefined);
  const day = (ym, code) => X.visitRevenue({ service: 'care', code, count: 1, staffId: 's' }, { grade: '1', copay: 'general' }, {}, r(ym)).severe; assert.deepEqual([day('2025-12', '180'), day('2025-12', '120'), day('2026-01', '180'), day('2026-01', '120')], [3000, 0, 6000, 4000]);
  assert.equal(X.longevityOf(r('2025-12')).visit.find((t) => 20 >= t[0]), undefined); assert.equal(X.longevityOf(r('2026-01')).visit.find((t) => 20 >= t[0])[1], 50000);
});
