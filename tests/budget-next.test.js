/* 기존 예산서로 다음 해 예산서 만들기. 이름과 금액은 모두 지어낸 것이다 */
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
global.localStorage = global.localStorage || { getItem() { return null; }, setItem() {}, removeItem() {} };
['tax-table', 'rates', 'engine', 'pack', 'store', 'sheet', 'budget', 'budget-fill', 'budget-forms', 'budget-plan', 'budget-doc', 'budget-next'].forEach((f) => require(path.join(__dirname, '../assets/js', f + '.js')));
const L = globalThis.LTC, D = L.bdoc, B = L.budget, TODAY = '2026-12-30', parts = (data) => (l) => l.map((m) => B.monthParts(L.computeMonth(data, m)));
const old = () => D.demo(D.blank(2026, 0)), run = (d, o, data) => { const x = data || L.store.sample('2026-12'); return D.carry(d, x, TODAY, parts(x), Object.assign({ groups: 'keep', staff: 'keep', raise: 0, cost: 0 }, o)); };
test('그대로 두면 인원·횟수·시급은 같고 수가와 보험료율만 새해 것이다', () => {
  const a = old(), text = JSON.stringify(a), { d } = run(a, { adds: false }), c = D.calculate(d), was = D.calculate(a); assert.equal(JSON.stringify(a), text, '기존 예산서는 그대로'); assert.deepEqual([d.year, d.kind], [2027, 0]);
  assert.deepEqual(d.groups.map((g) => [g.count, g.freq]), a.groups.map((g) => [g.count, g.freq])); assert.deepEqual(d.staff.map((p) => [p.count, p.hours, p.wage]), a.staff.map((p) => [p.count, p.hours, p.wage])); assert.equal(c.groups[0].unit, D.price(d, d.groups[0])); assert.ok(c.groups[0].unit > was.groups[0].unit);
  assert.deepEqual(d.cost.map((r) => r.price), a.cost.map((r) => r.price)); assert.equal(c.incoming.reduce((s, r) => s + r.prev, 0), was.income); assert.equal(c.outgoing.reduce((s, r) => s + r.prev, 0), was.expense);
});
test('새해 근로계약으로 다시 계산하면 이름 없이 묶은 인력이 들어간다', () => {
  const data = L.store.sample('2026-12'), { d } = run(old(), { staff: 'deal' }, data), r = D.staffNow(data, TODAY, 0, 2027); assert.equal(d.carried.staff, 'deal'); assert.deepEqual(d.staff, r.rows); assert.equal(d.autoStaff.year, 2027); assert.ok(d.staff.every((p) => !p.nickname));
  assert.equal(D.autoStaff(d, data, TODAY), false, '열어도 다시 바뀌지 않는다');
});
test('급여와 운영비 인상률', () => {
  const a = old(), { d } = run(a, { raise: 10, cost: 5, adds: false }); d.staff.forEach((p, i) => { const q = a.staff[i]; if (p.targetHourly) assert.equal(p.targetHourly, Math.round(q.targetHourly * 1.1)); else assert.equal(p.wage, Math.round(q.wage * 1.1)); }); const flat = (l) => l.flatMap((r) => (r.detailed ? r.details : [r]).map((x) => x.price)); assert.deepEqual(flat(d.cost), flat(a.cost).map((v) => Math.round(v * 1.05)));
  assert.ok(D.calculate(d).labor > D.calculate(run(a, { adds: false }).d).labor);
});
test('금액만 적은 예산서는 수가가 바뀐 비율을 곱하고 알린다', () => {
  const a = D.fromPlan({ plan: { i112: 15000000, i611: 85000000, o111: 60000000, o215: 1000000, i911: 500000 }, whys: {} }, { year: 2026, biz: 'care', name: '예시', code: '31234567890' }), up = D.priceUp(a), { d, notes } = run(a, {}); assert.ok(up > 0 && up < 15, String(up));
  assert.equal(d.groups[0].fix.fund, Math.round(85000000 * (1 + up / 100))); assert.ok(notes.some((t) => t.includes('수가가 바뀐 비율'))); assert.ok(notes.some((t) => t.includes('이월금'))); assert.equal(d.income.find((r) => /이월/.test(r.cat)).price, 500000);
});
test('가산금은 최근 달 비율로 다시 계산하고 전년도 금액과 같은 줄에 놓인다', () => {
  const data = L.store.sample('2026-12'), a = old(); a.income = a.income.filter((r) => r.cat !== '가산금수입').concat(D.newLine('가산금수입', 1000000, 12)); const { d } = run(a, {}, data), rows = D.calculate(d).incoming.filter((r) => r.cat === '가산금수입');
  assert.equal(rows.length, 1); assert.equal(rows[0].prev, 12000000); if (d.carried.adds) assert.ok(rows[0].amount > 0 && rows[0].amount !== 12000000);
});
test('큰 항목 견줌: 총세입·총세출은 예산서와 같다', () => { const a = old(), { d } = run(a, {}), c = D.compare(a, d), y = D.calculate(d), get = (n) => c.rows.find((r) => r[0] === n)[2]; assert.equal(get('총세입'), y.income); assert.equal(get('총세출'), y.expense); assert.equal(get('인건비') + get('운영비 등'), y.expense); });
