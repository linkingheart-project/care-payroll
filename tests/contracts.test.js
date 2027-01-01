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

test('템플릿: 가족요양 60·90분(급여공제·미공제), 일반요양 120·180·240분, 방문목욕', () => {
  assert.deepEqual(L.defaultTemplates().map((t) => [t.target, t.code, t.copayDeduct]), [
    ['family', '60', true], ['family', '60', false], ['family', '90', true], ['family', '90', false],
    ['care', '120', false], ['care', '180', false], ['care', '240', false], ['bath', '', false],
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

/* ---------- 서비스별·수급자별 계약과 계약 기간 ---------- */

test('요양 계약은 요양에만, 목욕 계약은 목욕에만 쓴다', () => {
  const s = worker([contract({ id: 'c', target: 'care', hourly: 13000 }), contract({ id: 'b', target: 'bath', payType: 'visit', perVisit: 30000 })]);
  const p = run(s, [visit({ id: '1', count: 10 }), visit({ id: '2', service: 'bath', code: 'home', count: 4 })]).pays[0];
  assert.equal(p.gross, 30 * 13000 + 4 * 30000 + line(p, 'severe'));
  assert.deepEqual(p.services.map((x) => [x.label, x.amount]), [['일반요양', 390000], ['방문목욕', 120000]]);
  // 목욕 계약만 있으면 요양 급여는 빠졌다고 알린다
  const only = run(worker([contract({ id: 'b', target: 'bath', payType: 'visit', perVisit: 30000 })]), [visit({ id: '1', count: 10 }), visit({ id: '2', service: 'bath', code: 'home', count: 4 })]).pays[0];
  assert.equal(only.gross, 120000 + line(only, 'severe'));
  assert.deepEqual(only.without, [{ target: 'care', code: '180' }]);
});

test('수급자마다 다른 계약: 그 수급자에게 간 방문만 그 계약으로 계산한다', () => {
  const s = worker([contract({ id: 'all', target: 'care', hourly: 12000 }), contract({ id: 'x', target: 'care', code: '180', clientId: 'x', hourly: 14000 })]);
  const d = { org, staff: [s], rateOverrides: {}, clients: [{ id: 'c', name: '수', grade: '3' }, { id: 'x', name: '다른', grade: '3' }],
    months: { '2026-12': month({ visits: [visit({ id: '1', count: 10 }), visit({ id: '2', clientId: 'x', count: 10 })] }) } };
  const p = L.computeMonth(d, '2026-12').pays[0];
  assert.equal(p.gross, 30 * 12000 + 30 * 14000);
  assert.deepEqual(p.services.map((x) => [x.label, x.hours, x.unit]), [['일반요양', 30, 12000], ['일반요양 180분 (다른)', 30, 14000]]);
  const now = L.termsAt(s, '2026-12');
  assert.equal(L.contractFor(now, 'care', '180', 'x').id, 'x');
  assert.equal(L.contractFor(now, 'care', '180', 'c').id, 'all');
  assert.equal(L.contractFor(now, 'bath', 'home', 'x'), undefined);
});

test('계약 기간: 회계연도는 1월부터 12월, 끝난 계약은 새 계약 전까지 이어 쓰고 알린다', () => {
  assert.deepEqual(L.fiscalYear('2026-07'), { from: '2026-01', to: '2026-12' });
  const s = worker([contract({ hourly: 12000, from: '2026-01', to: '2026-12' })]);
  const p = run(s, [visit({ count: 10 })], '2027-01').pays[0];
  assert.equal(line(p, 'base') + line(p, 'extra') + line(p, 'juhyu') + line(p, 'annual-in'), 360000);
  assert.ok(p.warnings.some((w) => w.text.includes('급여계약 기간이 2026년 12월에 끝났습니다')));
  assert.ok(!run(s, [visit({ count: 10 })], '2026-12').pays[0].warnings.some((w) => w.text.includes('끝났습니다')));
  // 기간이 끝난 새 계약보다 기간이 남은 옛 계약을 쓴다
  const two = worker([contract({ id: 'old', hourly: 11000 }), contract({ id: 'new', hourly: 13000, from: '2026-06', to: '2026-08' })]);
  assert.equal(L.termsAt(two, '2026-07').base.id, 'new');
  assert.equal(L.termsAt(two, '2026-09').base.id, 'old');
});

test('계약 적용: 기간 안에서는 새 계약만 쓰고, 그 전과 그 뒤의 계약은 남긴다', () => {
  const s = worker([contract({ id: 'a', hourly: 11000 }), contract({ id: 'b', hourly: 12000, from: '2026-06' }), contract({ id: 'c', hourly: 12500, from: '2027-03' }), contract({ id: 'f', target: 'family', code: '60', from: '2026-06', payType: 'visit', perVisit: 1 })]);
  const next = L.assignContract(s, contract({ id: 'n', hourly: 13000, from: '2026-01', to: '2026-12' }));
  assert.deepEqual(next.contracts.map((c) => c.id).sort(), ['a', 'c', 'f', 'n']);
  assert.deepEqual(['2025-12', '2026-01', '2026-06', '2026-12', '2027-03'].map((ym) => L.termsAt(next, ym).base.id), ['a', 'n', 'n', 'n', 'c']);
  // 더 나중까지 쓰기로 한 계약은 새 기간 다음 달부터로 미룬다
  const long = L.assignContract(worker([contract({ id: 'b', hourly: 12000, from: '2026-06', to: '2027-05' })]), contract({ id: 'n', hourly: 13000, from: '2026-01', to: '2026-12' }));
  assert.deepEqual(long.contracts.map((c) => [c.id, c.from, c.to]), [['b', '2027-01', '2027-05'], ['n', '2026-01', '2026-12']]);
});

test('고용보험료 지원: 가족요양·방문목욕은 직원 고용보험료만큼 과세 수당으로 넣는다', () => {
  const on = { ins: { np: false, hi: false, ei: 'full', wc: true } };
  const fam = worker([contract({ id: 'f', target: 'family', code: '60', payType: 'visit', perVisit: 15000 })], on);
  const p = run(fam, [visit({ service: 'family', code: '60', count: 20 })]).pays[0];
  const ei = p.deductions.find((d) => d.key === 'ei').amount;
  assert.ok(ei > 0);
  assert.equal(line(p, 'eisup'), ei);
  assert.equal(p.lines.find((l) => l.key === 'eisup').nontax, 0);
  assert.equal(ei, Math.floor(p.gross * 0.009 / 10) * 10); // 수당을 더한 급여에 매긴 보험료와 같다
  // 일반요양도 했으면 가족요양으로 번 몫만큼만
  const both = worker([contract({ hourly: 13000 }), contract({ id: 'f', target: 'family', code: '60', payType: 'visit', perVisit: 15000 })], on);
  const q = run(both, [visit({ id: '1', count: 10 }), visit({ id: '2', service: 'family', code: '60', count: 20 })]).pays[0];
  const qei = q.deductions.find((d) => d.key === 'ei').amount;
  assert.ok(line(q, 'eisup') > 0 && line(q, 'eisup') < qei);
  // 일반요양만 했으면 넣지 않는다
  assert.equal(line(run(worker([contract({ hourly: 13000 })], on), [visit({ count: 10 })]).pays[0], 'eisup'), 0);
});

test('1년 이상 일반요양: 근속수당은 시간당 500원, 장기근속 장려금은 가족요양 시간을 빼고 따진다', () => {
  const who = (o) => worker([contract({ hourly: 13000 }), contract({ id: 'f', target: 'family', code: '60', payType: 'visit', perVisit: 15000 })], Object.assign({ longevity: 'auto', join: '2025-06-01' }, o));
  const p = run(who(), [visit({ count: 20 })]).pays[0]; // 일반요양 60시간, 근속 19개월
  assert.equal(line(p, 'tenure'), 60 * 500);
  assert.equal(p.longevity.amount, 50000);
  // 1년이 안 됐으면 둘 다 없다
  const young = run(who({ join: '2026-06-01' }), [visit({ count: 20 })]).pays[0];
  assert.deepEqual([line(young, 'tenure'), young.longevity], [0, null]);
  // 가족요양만 60시간 넘게 해도 장려금과 근속수당은 없다
  const fam = run(who(), [visit({ service: 'family', code: '90', count: 60 })]).pays[0];
  assert.deepEqual([line(fam, 'tenure'), fam.longevity], [0, null]);
  // 설정에서 금액을 바꾸거나 0으로 끈다
  const d = (tenurePay) => L.computeMonth({ org: Object.assign({}, org, { tenurePay }), staff: [who()], clients: [{ id: 'c', name: '수', grade: '3' }], rateOverrides: {}, months: { '2026-12': month({ visits: [visit({ count: 20 })] }) } }, '2026-12').pays[0];
  assert.deepEqual([line(d(700), 'tenure'), line(d(0), 'tenure')], [42000, 0]);
});

test('장기근속 장려금: 요양보호사가 아닌 대상 직종도 자동, 위생원은 2026년부터, 사무원은 대상이 아니다', () => {
  const who = (job) => worker([contract({ payType: 'monthly', monthly: 2400000 })], { job, longevity: 'auto', join: '2022-06-01' });
  const at = (job, ym) => { const p = run(who(job), [], ym).pays[0]; return p.longevity ? p.longevity.amount : 0; };
  assert.deepEqual(['social', 'nurse', 'cleaner', 'office'].map((j) => at(j, '2026-12')), [140000, 140000, 140000, 0]);
});

test('고용보험료 지원: 지원금을 더해 오른 보험료까지 맞춘다 (270,000원 → 2,430원 → 2,450원)', () => {
  const s = worker([contract({ id: 'f', target: 'family', code: '60', payType: 'visit', perVisit: 23500, juhyuIncluded: true, annualIncluded: true, extraName: '식대' })], { ins: { np: false, hi: false, ei: 'full', wc: true } });
  const p = run(s, [visit({ service: 'family', code: '60', count: 20 })], '2026-11').pays[0];
  assert.deepEqual([p.taxable, line(p, 'eisup'), p.deductions.find((d) => d.key === 'ei').amount, p.gross, p.net], [272450, 2450, 2450, 472450, 470000]);
});

test('중증 가산금은 가족요양과 그 수급자의 목욕에는 없고, 장기근속 장려금은 전액 준다', () => {
  const heavy = { grade: '1' };
  const s = worker([contract({ hourly: 13000 }), contract({ id: 'f', target: 'family', code: '60', payType: 'visit', perVisit: 15000 }), contract({ id: 'b', target: 'bath', payType: 'visit', perVisit: 30000 })], { longevity: 'auto', join: '2025-06-01' });
  // 일반요양 180분 20회는 가산금이 있다
  const care = run(s, [visit({ count: 20 })], '2026-12', heavy).pays[0];
  assert.equal(line(care, 'severe'), 20 * 6000);
  assert.equal(line(care, 'longevity'), 50000);
  // 가족요양과, 같은 수급자에게 간 목욕은 없다
  const fam = run(s, [visit({ id: '1', service: 'family', code: '60', count: 20 }), visit({ id: '2', service: 'bath', code: 'home', count: 4 })], '2026-12', heavy).pays[0];
  assert.equal(line(fam, 'severe'), 0);
});

test('추가 수당: 계약에 넣은 수당은 그 계약으로 계산한 방문에만 1회, 1시간, 매월로 붙는다', () => {
  const s = worker([
    contract({ hourly: 13000, adds: [{ name: '직책수당', per: 'month', amount: 30000 }] }),
    contract({ id: 'f', target: 'family', code: '60', payType: 'visit', perVisit: 15000, adds: [{ name: '교통비', per: 'visit', amount: 1000 }, { name: '위험수당', per: 'hour', amount: 200 }] }),
    contract({ id: 'b', target: 'bath', payType: 'visit', perVisit: 30000, adds: [{ name: '목욕수당', per: 'month', amount: 20000 }] }),
  ]);
  const p = run(s, [visit({ id: '1', count: 10 }), visit({ id: '2', service: 'family', code: '60', count: 20 })]).pays[0];
  const by = (label) => (p.lines.find((l) => l.label === label) || { amount: 0 }).amount;
  assert.deepEqual([by('직책수당'), by('교통비'), by('위험수당'), by('목욕수당')], [30000, 20000, 4000, 0]); // 목욕은 하지 않았다
  assert.ok(!L.sameTerms(s.contracts[1], Object.assign({}, s.contracts[1], { adds: [] })));
});

test('직접 고친 금액: 고친 줄은 그 금액을 쓰고 세금과 보험료는 바뀐 급여로 계산한다', () => {
  const s = worker([contract({ hourly: 13000 })]);
  const v = [visit({ count: 20 })];
  const base = run(s, v).pays[0];
  const first = base.lines[0], id = `${first.key}|${first.label}`;
  const fix = { pay: { [id]: first.amount + 100000 }, ded: { tax: 1230 } };
  const q = L.computeMonth({ org, staff: [s], clients: [{ id: 'c', name: '수', grade: '3', copay: 'general' }], rateOverrides: {}, months: { '2026-12': month({ visits: v, work: { [s.id]: { fix } } }) } }, '2026-12').pays[0];
  assert.equal(q.gross, base.gross + 100000);
  assert.equal(q.lines[0].auto, first.amount);
  assert.equal(q.tax, 1230);
  assert.equal(q.taxable, base.taxable + 100000);
  assert.equal(q.net, q.gross - q.deducted);
  assert.equal(q.fixes, 2);
  assert.equal(base.fixes, 0);
});

test('직접 넣은 기본 항목: 계산된 금액이 없어도 식대와 야간수당을 넣을 수 있다', () => {
  const s = worker([contract({ hourly: 13000 })]);
  const v = [visit({ count: 20 })];
  const at = (fix) => L.computeMonth({ org, staff: [s], clients: [{ id: 'c', name: '수', grade: '3', copay: 'general' }], rateOverrides: {}, months: { '2026-12': month({ visits: v, work: { [s.id]: fix ? { fix } : {} } }) } }, '2026-12').pays[0];
  const base = at(), q = at({ pay: { 'meal|식대': 250000, 'night|야간근로수당': 10000 }, ded: {} });
  assert.equal(q.gross, base.gross + 260000);
  assert.equal(q.nontax, base.nontax + 200000); // 식대는 20만 원까지만 비과세
  assert.equal(q.taxable, base.taxable + 60000);
});

test('직접 고친 본인부담금 공제: 급여계약과 상관없이 그 금액을 뺀다', () => {
  const s = worker([contract({ hourly: 13000 })]);
  const v = [visit({ count: 20 })];
  const at = (fix) => L.computeMonth({ org, staff: [s], clients: [{ id: 'c', name: '수', grade: '3', copay: 'general' }], rateOverrides: {}, months: { '2026-12': month({ visits: v, work: { [s.id]: fix ? { fix } : {} } }) } }, '2026-12').pays[0];
  const base = at(), q = at({ pay: {}, ded: { copay: 30000 } });
  assert.equal(q.deducted, base.deducted + 30000);
  assert.equal(q.net, base.net - 30000);
  assert.equal(q.gross, base.gross);
});

test('본인부담금: 급여 종류마다 10원 미만을 버리고, 가족요양 공제에 그 수급자의 방문목욕도 더한다', () => {
  const s = worker([contract({ id: 'f', target: 'family', code: '60', payType: 'visit', perVisit: 15000, copayDeduct: true })]);
  const other = Object.assign({}, worker([contract({ hourly: 13000 })]), { id: 'o', name: '다른' });
  const m = L.computeMonth({ org, staff: [s, other], clients: [{ id: 'c', name: '수', grade: '3', copay: 'general' }], rateOverrides: {},
    months: { '2026-12': month({ visits: [visit({ id: '1', service: 'family', code: '60', count: 20 }), visit({ id: '2', service: 'bath', code: 'home', count: 4, staffId: 'o', staffId2: '' })] }) } }, '2026-12');
  const b = m.bills[0], care = b.selfBy.care, bath = b.selfBy.bath;
  assert.equal(care.self, Math.floor(care.total * 0.15 / 10) * 10);
  assert.equal(bath.self, Math.floor(bath.total * 0.15 / 10) * 10);
  assert.equal(b.copay, care.self + bath.self);
  const p = m.pays.find((x) => x.staff.id === s.id);
  assert.equal(p.copay, care.self + bath.self);
  assert.equal(b.fromPay, b.copay);
});

test('급여비용 가산: 사회복지사 등 배치 가산은 기준금액 × 가산점수 ÷ 수급자 수 × 1.8', () => {
  assert.equal(L.addPoints('care', { sw1: 1 }, 20, 20).points, 1.8);
  assert.equal(L.addPoints('care', { sw1: 1, sw2: 1 }, 20, 20).points, 1.8); // 30명 미만은 1명만 인정
  assert.equal(L.addPoints('care', { sw1: 1, sw2: 1 }, 40, 40).points, 3.2); // 1.8 + 1.2 + 0.2
  assert.equal(L.addPoints('care', { sw1: 1, rate: 80 }, 20, 20).points, 1.44);
  assert.equal(L.addPoints('care', { sw1: 1 }, 10, 10).points, 0); // 15명 미만
  assert.equal(L.addPoints('day', { extra: 5, rn: 0.6 }, 8, 8).points, 3.2); // 인정범위 2.6점 + 간호사 0.6점
  const s = worker([contract({ hourly: 13000 })]);
  const clients = Array.from({ length: 15 }, (x, i) => ({ id: 'c' + i, name: '수' + i, grade: '3', copay: 'general' }));
  const visits = clients.map((c, i) => visit({ id: 'v' + i, clientId: c.id, count: 10 }));
  const at = (adds) => L.computeMonth({ org: Object.assign({}, org, adds ? { adds } : {}), staff: [s], clients, rateOverrides: {}, months: { '2026-12': month({ visits }) } }, '2026-12');
  const base = at(), m = at({ care: { sw1: 1 } }), a = m.adds[0];
  assert.equal(a.clients, 15);
  assert.equal(a.amount, Math.round(a.base * 1.8 / 15 * 1.8 / 10) * 10);
  assert.equal(m.revenue.total, base.revenue.total + a.amount);
  assert.equal(base.revenueParts.staffing, 0);
});

test('급여비용 가산: 방문요양과 방문목욕은 합쳐서 계산한다', () => {
  const s = worker([contract({ hourly: 13000 })]);
  const clients = Array.from({ length: 16 }, (x, i) => ({ id: 'c' + i, name: '수' + i, grade: '3', copay: 'general' }));
  const visits = clients.slice(0, 15).map((c, i) => visit({ id: 'v' + i, clientId: c.id, count: 10 }));
  visits.push(visit({ id: 'b0', clientId: 'c0', service: 'bath', code: 'in', count: 2 }), visit({ id: 'b1', clientId: 'c15', service: 'bath', code: 'in', count: 2 }));
  const m = L.computeMonth({ org: Object.assign({}, org, { adds: { care: { sw1: 1 } } }), staff: [s], clients, rateOverrides: {}, months: { '2026-12': month({ visits }) } }, '2026-12');
  assert.equal(m.adds.length, 1);
  const a = m.adds[0];
  assert.equal(a.clients, 16); // 두 급여를 다 받는 수급자는 1명
  assert.equal(a.amount, Math.round(a.base * 1.8 / 16 * 1.8 / 10) * 10);
  assert.equal(a.split.care + a.split.bath, a.amount);
  assert.ok(a.split.bath > 0);
});

test('급여비용 가산: 청구명세서를 올린 급여는 명세서의 가산금액을 쓴다', () => {
  const s = worker([contract({ hourly: 13000 })]);
  const clients = Array.from({ length: 15 }, (x, i) => ({ id: 'c' + i, name: '수' + i, grade: '3', copay: 'general' }));
  const visits = clients.map((c, i) => visit({ id: 'v' + i, clientId: c.id, count: 10 }));
  visits.push(visit({ id: 'b0', clientId: 'c0', service: 'bath', code: 'in', count: 2 }));
  const addPaid = { care: { items: { a: [3000, 70000, 82000], b: [1200, 30000, 35000] }, points: 3.2, clients: 117 } };
  const at = (o) => L.computeMonth({ org: Object.assign({}, org, { adds: { care: { sw1: 1 } } }), staff: [s], clients, rateOverrides: {}, months: { '2026-12': Object.assign(month({ visits }), o) } }, '2026-12');
  const base = at({}), m = at({ addPaid }), a = m.adds[0];
  assert.equal(a.split.care, 4200);
  assert.equal(a.split.bath, base.adds[0].split.bath); // 올리지 않은 목욕은 계산한 금액
  assert.equal(a.calc, base.adds[0].amount);
  assert.equal(m.revenue.total, base.revenue.total - base.adds[0].split.care + 4200);
  assert.deepEqual(L.addPaidOf({ addPaid }).care.count, 2);
});

test('대표자는 고용보험과 산재보험을 계산하지 않는다', () => {
  const ins = { np: true, hi: true, ei: 'full', wc: true, set: true };
  const pay = (o) => run(worker([contract({ hourly: 13000 })], { ins: Object.assign({}, ins, o) }), [visit({ count: 30 })]).pays[0];
  const a = pay({}), b = pay({ owner: true });
  assert.ok(a.worker.ei > 0 && a.employer.ei > 0 && a.employer.wc > 0);
  assert.equal(b.worker.ei, 0);
  assert.equal(b.employer.ei, 0);
  assert.equal(b.employer.wc, 0);
  assert.equal(b.worker.np, a.worker.np);
  assert.equal(b.worker.hi, a.worker.hi);
  assert.equal(L.insuranceOf({ ins: { owner: false, ei: 'full' } }).ei, 'full');
});

require('../assets/js/filing.js');
for (const [target, code, hours, weekly] of [
  ['family', '60', 20, '5'], ['family', '90', 45, '10'],
  ['care', '180', 60, '14'], ['care', '120', 40, '9'],
]) {
  test('취득 신고 계약 기준 ' + target + code, () => {
    const s = worker([contract({ target, code, hourly: 13001 })], { join: '2026-12-21' });
    for (const visits of [[], [visit({ service: target, code: target === 'care' ? '150' : '60', count: 2 })]]) {
      const data = { org, staff: [s], clients: visits.length ? [{ id: 'c', grade: '3' }] : [],
        rateOverrides: {}, months: { '2026-12': month({ visits }) } };
      const row = L.filing.rowOf('join', { staff: s, ym: '2026-12', taxable: 123, insured: { hours: 0 } },
        [{ kinds: ['ei'], date: s.join }], data);
      assert.equal(row.weekly, weekly);
      assert.equal(row.income, (Math.floor(hours * 13001 / 10) * 10).toLocaleString('ko-KR'));
    }
  });
}

test('취득 신고서: 매월 주 계약시간을 정수로 반올림한다', () => {
  for (const ym of ['2026-11', '2026-12']) {
    for (const [weekly, expected] of [[12.49, '12'], [12.5, '13']]) {
      const staff = worker([], { weekly });
      const data = { org, staff: [staff], clients: [], months: { [ym]: month() } };
      const row = L.filing.rowOf('join', { staff, ym, insured: { hours: 0 } },
        [{ kinds: ['ei'], why: 'manual', date: '' }], data);
      assert.equal(row.weekly, expected);
    }
  }
});

test('추가수당 과세 선택과 비과세 한도, 같은 이름 분리', () => {
  const pay = adds => run(worker([contract({hourly:13000,adds})]),[visit({count:10})]).pays[0];
  const extra = (name,amount,nontax) => ({name,per:'month',amount,nontax});
  const p=pay([extra('교통비',30000,true),extra('교통비',40000,false),extra('식대',250000,true),extra('식대',50000,false)]);
  assert.equal(p.gross-pay([]).gross,370000);
  assert.equal(p.nontax,230000);
  assert.equal(p.taxable-pay([]).taxable,140000);
  assert.equal(pay([extra('식대',90000,undefined)]).nontax,90000);
});

test('명세서 열람은 이름과 생년월일 6자리가 모두 맞아야 한다', async () => {
  const {birth6,proofOf}=require('../assets/js/delivery');
  assert.equal(birth6('2000-02',29),'000229');
  assert.equal(birth6('1999-02',29),'');
  assert.equal(birth6('1980-12',''),'');
  const proof=await proofOf('가 나','000229');
  assert.equal(proof,await proofOf('가나','000229'));
  assert.notEqual(proof,await proofOf('가나','000228'));
  assert.notEqual(proof,await proofOf('나다','000229'));
  await assert.rejects(proofOf('가나','00229'));
});

test('명세서 일괄 발송 대상: 보낼 수 있는 직원만 고르고, 이미 접수한 직원과 정보가 빠진 직원은 뺀다', () => {
  const { slipTargets, slipPick, maskPhone } = require('../assets/js/delivery');
  const person = (id, name, o) => Object.assign({ id, name, birth: '1980-05', birthDay: '11', slipPhone: '0100000' + id }, o);
  const staff = [person('1001', '다'), person('1002', '가'), person('1003', '나', { slipPhone: '' }), person('1004', '라', { birthDay: '' }),
    person('1005', '마', { slipPhone: '01000001001' }), person('1006', '바'), person('1007', '새이름'), person('1008', '아')];
  const pays = staff.map((s) => ({ staff: { id: s.id, name: s.id === '1007' ? '사' : s.name }, gross: s.id === '1008' ? 0 : 500000, net: 480000 }))
    .concat({ staff: { id: '1009', name: '자' }, gross: 300000, net: 300000 });
  const rows = slipTargets(pays, staff, { 1006: { state: 'ok', at: '2026-12-28T01:00:00Z' }, 1002: { state: 'check' } });
  assert.deepEqual(rows.map((r) => r.name), ['가', '나', '다', '라', '마', '바', '사', '자'], '가나다순, 급여가 없는 직원은 뺀다');
  const of = (name) => rows.find((r) => r.name === name);
  assert.deepEqual(['가', '나', '다', '라', '마', '바', '사', '자'].map((n) => of(n).status), ['check', 'fix', 'ready', 'fix', 'ready', 'sent', 'fix', 'fix']);
  assert.deepEqual([of('나').reason, of('라').reason, of('사').reason, of('자').reason], ['휴대전화 미등록', '생년월일 미등록', '마감한 뒤 이름이 바뀌었습니다', '직원 정보가 지워졌습니다']);
  assert.deepEqual([of('다').same, of('마').same, of('바').same], [2, 2, 1], '같은 번호를 쓰는 직원 수');
  assert.equal(of('다').phone, '010-****-1001');
  assert.equal(maskPhone('123'), '');
  assert.deepEqual(slipPick(rows).map((r) => r.name), ['다', '마'], '전체 발송');
  assert.deepEqual(slipPick(rows, ['1005', '1006', '1003']).map((r) => r.name), ['마'], '고른 직원 가운데 보낼 수 있는 사람만');
  assert.deepEqual(slipPick(rows, []), []);
  assert.deepEqual(rows.filter((r) => r.again).map((r) => r.name), ['가', '바'], '이미 접수한 직원만 다시 보낼 수 있다');
  assert.deepEqual(slipPick(rows, ['1001', '1006'], true).map((r) => r.name), ['바'], '다시 보내기는 접수한 직원만');
});

test('전달 결과: 알림톡이 실패해 문자로 대신 갔으면 문자 결과를 보고, 아직 처리 중이면 기다린다', () => {
  const { resultOf, resultLabel } = require('../assets/js/delivery');
  const m = (type, status, code, reason) => ({ type, status, code, reason });
  assert.equal(resultOf([]), null);
  assert.equal(resultLabel(resultOf([m('ATA', 'COMPLETE', '4000', '정상 처리')])), '전달됨 (알림톡)');
  assert.equal(resultLabel(resultOf([m('ATA', 'COMPLETE', '3104', '카카오톡 미사용자'), m('LMS', 'COMPLETE', '4000', '정상 처리')])), '전달됨 (문자)');
  assert.equal(resultLabel(resultOf([m('ATA', 'COMPLETE', '3104', '카카오톡 미사용자'), m('LMS', 'SENDING', '3000', '')])), '전달 중');
  assert.equal(resultLabel(resultOf([m('ATA', 'PENDING', '2000', '')])), '전달 중');
  assert.equal(resultLabel(resultOf([m('ATA', 'COMPLETE', '3107', '알림톡 차단한 사용자')])), '전달 실패: 알림톡 차단한 사용자 (3107)');
});

test('일반요양 동일 시급은 빠진 시간에만 적용하고 원본과 별도 수당을 보존한다', () => {
  const s = worker(['120','180','240'].map(code => contract({ target:'care', code, hourly:13500, adds:[{ per:'month', name:'별도', amount:1000 }] })));
  const before = JSON.stringify(s);
  const v = [visit({code:'60',count:1}), visit({code:'270',count:2,hours:10}), visit({code:'210',count:1})];
  const p = run(s,v).pays[0];
  assert.equal(p.noPay,false);
  assert.deepEqual(p.without,[]);
  assert.deepEqual(p.services.map(x=>x.amount),[13500,135000,47250]);
  assert.equal(p.gross,195750);
  assert.equal(JSON.stringify(s),before);
  assert.equal(L.contractFor(p.terms,'care','180').adds.length,1);
  assert.equal(L.contractFor(p.terms,'care','210','c',{rules:5}),undefined);
});

test('공통 시급은 다른 단가·수급자·다른 서비스·마감한 달에 번지지 않는다', () => {
  const c = {target:'care',code:'180',hourly:13500};
  const v = [visit({code:'210',count:1})];
  const check = (...cs) => run(worker(cs.map(contract)),v).pays[0];
  assert.equal(check(c).noPay,false);
  for (const other of [{hourly:14000},{payType:'visit',perVisit:30000},{hourly:0},{juhyuIncluded:true}])
    assert.equal(check(c,{...c,code:'120',...other}).noPay,true);
  for (const other of [{clientId:'other'},{target:'family'},{to:'2025-12'},{from:'2027-01'}])
    assert.equal(check({...c,...other}).noPay,true);
  assert.equal(check(c,{...c,clientId:'c',code:'210',hourly:15000}).services[0].unit,15000);
  assert.equal(check(c,{...c,code:'210',hourly:14500}).services[0].unit,14500);
  assert.equal(check(c,{hourly:12000}).services.at(-1).unit,12000);
  const staff = [worker([contract(c)])], clients = [{id:'c',grade:'3',copay:'general'}], ym='2026-12';
  const snapshot = {staff,clients,org,rates:L.ratesFor(ym,{}),rules:5};
  const data = {staff,clients,org,months:{[ym]:month({visits:v,closed:'2027-01-01',snapshot})}};
  assert.equal(L.computeMonth(data,ym).pays[0].noPay,true);
  snapshot.rules=L.RULES;
  assert.equal(L.computeMonth(data,ym).pays[0].noPay,false);
});
