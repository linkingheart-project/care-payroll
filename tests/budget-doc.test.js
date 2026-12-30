/* 예산서 작성·출력·희망이음 불러오기. 이름과 금액은 모두 지어낸 것이다 */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
global.localStorage = global.localStorage || { getItem() { return null; }, setItem() {}, removeItem() {} };
['tax-table', 'rates', 'engine', 'pack', 'store', 'sheet', 'budget', 'budget-fill', 'budget-forms', 'budget-plan', 'budget-doc', 'budget-guide', 'budget-out', 'budget-hope'].forEach((f) => require(path.join(__dirname, '../assets/js', f + '.js')));
const L = globalThis.LTC, B = L.budget, D = L.bdoc, O = L.bout, H = L.bhope, CODE = '31234567890';
const total = (p, s) => B.total(p, s), one = (d) => D.calculate(d), sheet = (name, text) => ({ name, rows: text.trim().split('\n').map((l) => l.split('|')) });

test('예시 예산: 수가·보험료·퇴직적립을 셈한 값이 바뀌지 않는다', () => {
  const c = one(D.demo(D.blank(2026, 0)));
  assert.deepEqual([c.income, c.expense, c.balance], [421113600, 421113600, 0]);
  assert.deepEqual(c.groups.map((g) => [g.unit, g.total]), [[57020, 328435200], [25320, 30384000], [34120, 62234400]]);
  assert.deepEqual(c.staff.map((p) => p.total), [267228000, 35688040, 30420000, 69358200]);
});

test('기관 유형 8가지 모두 예시로 셈하고, 과목 합계와 예산서 합계가 같다', () => {
  for (let t = 0; t < 8; t += 1) [CODE, '11234567890'].forEach((code) => { const d = D.demo(Object.assign(D.blank(2026, t), { code })), c = one(d), { plan, whys } = D.planOf(d); assert.equal(total(plan, 'i'), c.income, `${t}`); assert.equal(total(plan, 'o'), c.expense, `${t}`); assert.ok(Object.values(whys).every((v) => v.length <= 300)); });
});

test('예전 화면에서 적은 예산을 예산서로 열어도 과목별 금액이 하나도 바뀌지 않는다', () => {
  const plan = { i112: 5000000, i611: 28000000, i612: 1200000, i911: 700000, o111: 20000000, o112: 3000000, o115: 1500000, o116: 2100000, o136: 6000000, o132: 1100000, o811: 1200000 }, v = { plan, whys: { o132: '사무용품' }, lines: { o136: [{ name: '사무실', price: 500000, months: 12, qty: 1 }] }, round: 0 };
  const d = D.fromPlan(v, { year: 2026, biz: 'care', name: '가상센터', code: CODE }), back = D.planOf(d);
  assert.deepEqual(back.plan, plan); const rent = d.cost.find((r) => r.cat === '임차료'); assert.deepEqual([rent.price, rent.times, rent.memo], [500000, 12, '사무실']);
  const odd = D.fromPlan({ plan: Object.assign({}, plan, { o136: 6000001 }), lines: v.lines, whys: {}, round: 0 }, { year: 2026, biz: 'bath', code: CODE }); assert.equal(D.planOf(odd).plan.o136, 6000001); assert.equal(odd.type, 1);
});

test('추경: 저장한 예산의 경정액이 다음 추경의 기정액이 되고, 바꾸기 전에는 증감이 없다', () => {
  const d = D.demo(Object.assign(D.blank(2026, 0), { code: CODE, name: '가상센터' })), r = D.revise(d), c = one(r); assert.deepEqual([r.kind, r.round], [1, 1]); assert.equal(D.prevSum ? c.incoming.reduce((a, x) => a + (x.prev || 0), 0) : 0, 421113600); assert.ok(c.incoming.concat(c.outgoing).every((x) => x.amount === x.prev));
  r.cost[0].price += 100000; const c2 = one(r); assert.equal(c2.expense - 421113600, 1200000); const again = D.revise(r); assert.equal(again.round, 2); assert.equal(one(again).outgoing.reduce((a, x) => a + (x.prev || 0), 0), c2.expense);
  const old = D.basePlan(D.fromPlan({ plan: { i611: 900, o111: 500, o136: 400 }, whys: {}, round: 1 }, { year: 2026, biz: 'care', code: CODE }), { i611: 1000, o111: 600, o132: 400 }, '본예산'), c3 = one(old), sum = (l) => l.reduce((a, x) => a + (x.prev || 0), 0); assert.deepEqual([sum(c3.incoming), sum(c3.outgoing), c3.income, c3.expense], [1000, 1000, 900, 900]);
});

test('저장하면 과목별 예산으로도 남아 한눈에·결산이 그대로 읽는다', () => {
  const data = { budget: {} }, d = D.demo(Object.assign(D.blank(2026, 0), { code: CODE })), b = B.book(data, '2026', 'care'); D.put(b, d, true, '2026-01-02T00:00:00Z'); assert.equal(total(b.main, 'o'), 421113600); assert.equal(B.filled(b), true);
  const e = D.put({ id: 'x', date: '2026-05-01' }, D.revise(d), false); b.extras.push(e); const vs = B.versions(b); assert.deepEqual(vs.map((v) => v.name), ['본예산', '1차 추가경정예산']); assert.equal(B.current(b).round, 1); assert.equal(B.staffOf(vs[0]).reduce((a, p) => a + p.pay.reduce((x, y) => x + y, 0), 0), 402694240);
  b.loose = { o116: 777 }; const r = B.report(b, { auto: {}, staff: [{ id: 's', name: '가', role: '요양보호사', kind: 'care', direct: true, pay: [100, 0, 0, 0, 10] }], rule: 1 }); assert.equal(r.o.rows.find((x) => x.key === 'o116').done.total, 787); assert.deepEqual([r.loose[4], r.listed], [777, 110]);
});

test('청구 자료로 이용 그룹을, 급여 자료로 인력을 만든다', () => {
  const v = (id, code, count, service) => ({ clientId: id, service: service || 'care', code: String(code), count }), data = { clients: [{ id: 'a', grade: '3', copay: 'general' }, { id: 'b', grade: '3', copay: 'general' }, { id: 'c', grade: '4', copay: 'general' }], months: { '2026-01': { visits: [v('a', 180, 20), v('b', 180, 10), v('c', 60, 20, 'family'), v('a', 60, 4, 'bath')] }, '2026-02': { visits: [v('a', 180, 20)] } } };
  const g = D.groupsFrom(data, ['2026-01', '2026-02'], 0); assert.deepEqual(g.map((x) => [x.tier, x.grade, x.count, x.freq]), [[5, 2, 1.5, 16.67], [8, 2, 0.5, 20]]);
  const part = { staff: { s1: { id: 's1', name: '가가', role: '요양보호사', job: 'caregiver', w: { care: 60 }, amounts: [{ care: 600000 }, { care: 180000 }, {}, { care: 65000 }, { care: 80000 }] } } }, out = D.staffFrom({ staff: [{ id: 's1' }] }, ['2026-01'], [part], 0, 0); assert.equal(out.rows.length, 1); assert.deepEqual([out.rows[0].basis, out.rows[0].hours, out.rows[0].targetHourly], ['시급', 60, 13000]);
});

const IN = sheet('세입', '관|항|목|당초예산액\n입소자부담금수입|입소비용수입|본인부담금수입|15\n요양급여수입|요양급여수입|장기요양급여수입|85\n합계|||100'), OUT = sheet('세출', '관|항|목|당초예산액\n사무비|인건비|급여|80\n사무비|운영비|공공요금|15\n사무비|운영비|제세공과금|5\n합계|||100');
test('희망이음 파일: 세입·세출 두 파일을 함께 읽고, 급여는 직접비·간접비로 나눠야 한다', () => {
  const f = H.read([IN, OUT]).list[0], a = H.amounts(f, { unit: 1, rule: 1, type: 0 }); assert.deepEqual([a.income, a.cost, a.incomeOk, a.costOk], [100, 100, true, true]); const i = a.rows.findIndex((r) => r.pay); assert.ok(i >= 0 && !a.rows[i].cat);
  a.rows[i].cat = 'split'; const rows = H.spread(a.rows, { [i]: 60 }); assert.deepEqual(rows.filter((r) => /급여\(/.test(r.cat)).map((r) => r.amount), [60, 20]); assert.throws(() => H.spread(a.rows, { [i]: 81 }), /./);
  const d = H.revision(null, { year: 2026, type: 0, round: 0, code: CODE, name: '가상센터' }, rows); assert.deepEqual([d.kind, d.round], [1, 1]); const c = one(d); assert.equal(c.outgoing.reduce((s, x) => s + (x.prev || 0), 0), 100); assert.deepEqual([total(H.planFrom(rows), 'i'), total(H.planFrom(rows), 'o')], [100, 100]);
});

test('희망이음 파일: 단위 천원과 경정 열을 알아보고, 합계가 다르면 알린다', () => {
  const s = sheet('세입', '세입예산서\n단위: 천원\n관|항|목|기정예산액|경정예산액|증감액\n입소자부담금수입|입소비용수입|본인부담금수입|1|2|1\n요양급여수입|요양급여수입|장기요양급여수입|1|2|1\n합계|||2|4|2'), o = sheet('세출', '단위: 천원\n관|항|목|기정예산액|경정예산액|증감액\n사무비|운영비|임차료|1|4|3\n합계|||1|4|3'), x = H.read([s, o]).list[0], a = H.amounts(x, { unit: x.units[0], rule: 1, type: 0 }); assert.deepEqual([x.units[0], a.income, a.cost], [1000, 4000, 4000]);
  const bad = H.read([IN, sheet('세출', '관|항|목|예산액\n사무비|운영비|임차료|90\n합계|||100')]).list[0], b = H.amounts(bad, { unit: 1, rule: 1, type: 0 }); assert.equal(b.costOk, false); assert.throws(() => H.read([sheet('아무 표', '이름|나이\n가|3')]), (e) => e.friendly === true);
});

test('출력물: 만든 엑셀을 다시 읽으면 합계가 같고 직원 이름은 가져오지 않는다', async () => {
  const d = D.demo(Object.assign(D.blank(2026, 0), { code: CODE, name: '가상센터' })), c = one(d); d.staff[0].nickname = '가상이름'; const list = []; for (const i of [1, 2, 3]) { const u = L.sheet.writeBook([O.official(d, one(d), i, { now: '2026-12-30 10:00' })]); (await L.sheet.readSheets(u.buffer ? u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength) : u)).forEach((s) => list.push(s)); }
  const r = D.revise(d); r.cost[0].price += 1250; const cr = one(r), u2 = L.sheet.writeBook([O.official(r, cr, 1, { now: '2026-12-30 10:00' })]), back = H.read(await L.sheet.readSheets(u2.buffer ? u2.buffer.slice(u2.byteOffset, u2.byteOffset + u2.byteLength) : u2)).list[0], ar = H.amounts(back, { unit: 1, rule: 1, type: 0 }); assert.equal(back.parts[0].pick[0].label, '경정예산액'); assert.deepEqual([ar.income, ar.cost], [cr.income, cr.expense]);
  const f = H.read(list).list[0], a = H.amounts(f, { unit: 1, rule: 1, type: 0 }); assert.deepEqual([a.income, a.cost, a.totalOk], [c.income, c.expense, true]); assert.ok(!JSON.stringify(a.rows).includes('가상이름'));
});

test('지금 이용 중인 수급자로 이용 그룹을 저절로 채운다', () => {
  const v = (clientId, code, count, service) => ({ clientId, code, count, service: service || 'care' }), c = (id, grade, copay, more) => Object.assign({ id, name: `가상${id}`, grade, copay }, more);
  const data = { clients: [c('a', '3', 'general'), c('b', '3', 'general'), c('d', '4', 'cut60'), c('e', '3', 'general', { flow: { end: { date: '2026-12-01' } } }), c('f', '2', 'general'), c('g', '5', 'general')],
    months: { '2026-10': { visits: [v('a', '180', 10), v('d', '60', 18, 'family')] }, '2026-11': { visits: [v('a', '180', 20), v('b', '180', 24), v('e', '180', 20), v('b', 'in', 4, 'bath')] }, '2026-12': { visits: [], plans: [{ clientId: 'f', service: 'care', minutes: 120 }, { clientId: 'f', service: 'care', minutes: 120 }] } } };
  const r = D.groupsNow(data, '2026-12-30', 0), row = (g) => [D.options(2026, 0)[g.tier], g.grade + 1, g.co, g.count, g.freq];
  assert.deepEqual(r.groups.map(row), [['120분 이상', 1, 15, 1, 2], ['180분 이상', 3, 15, 2, 22], ['가족요양 60분', 3, 6, 1, 18]]); assert.deepEqual([r.people, r.none, r.months], [4, ['가상g'], ['2026-10', '2026-11', '2026-12']]);
  const both = { clients: [c('p', '1', 'general'), c('q', '2', 'general'), c('r', '3', 'general'), c('s', '4', 'general'), c('t', '5', 'general')], months: { '2026-12': { visits: ['p', 'q', 'r', 's', 't'].map((id, i) => v(id, '180', 10 + i)), stays: ['p', 'q'].map((clientId) => ({ clientId, service: 'day', days: 20 })) } } };
  assert.deepEqual(D.groupsNow(both, '2026-12-30', 0).groups.map((g) => [D.gradeName(0, g.grade), g.count, g.freq]), [['1~2등급', 2, 10.5], ['3~4등급', 2, 12.5], ['5등급', 1, 14]]);
  assert.deepEqual([D.gradeName(2, 0), D.gradeName(0, 1), D.gradeName(0, 3)], ['1등급', '1~2등급', '3~4등급']);
  assert.deepEqual(D.groupsNow(data, '2026-12-30', 1).groups.map((g) => [g.count, g.freq]), [[1, 4]]);
  const d = D.blank(2027, 0); assert.equal(D.autoGroups(d, data, '2026-12-30'), true); assert.deepEqual([d.groups.length, D.isAuto(d), D.empty(d), D.empty(d, true)], [3, true, true, false]);
  d.groups[0].count = 9; assert.equal(D.isAuto(d), false); assert.equal(D.autoGroups(d, data, '2026-12-30'), false); assert.equal(d.groups[0].count, 9);   // 고친 것은 건드리지 않는다
  assert.equal(D.autoGroups(d, data, '2026-12-30', true), true); assert.equal(d.groups[0].count, 1);
  const o = D.blank(2027, 0); o.groups = [Object.assign(D.newGroup(0), { grade: 3, count: 1 })]; o.auto = { type: 0, text: JSON.stringify(o.groups) }; assert.equal(D.autoGroups(o, data, '2026-12-30'), true); assert.equal(o.groups.length, 3);   // 묶기 전에 저절로 채운 것
  d.groups = [D.newGroup(0)]; assert.equal(D.autoGroups(d, data, '2026-12-30'), false);   // 일부러 비운 것은 다시 채우지 않는다
});

test('가산금수입을 최근 달 가산금으로 저절로 넣고 이용 그룹을 따라간다', () => {
  const g = (o) => Object.assign(D.newGroup(0), { tier: 5, co: 15, freq: 20, span: 12 }, o), data = { months: { '2026-10': { visits: [{ service: 'care' }] }, '2026-11': { visits: [{ service: 'care' }] }, '2026-12': { visits: [{ service: 'bath' }] } } };
  assert.deepEqual([D.addMonths(data, '2026-12-30', 0), D.addMonths(data, '2026-12-30', 1)], [['2026-10', '2026-11'], ['2026-12']]);
  const d = D.blank(2026, 0); d.groups = [g({ grade: 0, count: 2 }), g({ grade: 2, count: 8 })]; d.auto = { type: 0, text: JSON.stringify(d.groups) }; const month = D.calculate(d).groups.map((x) => x.total / 12), all = month[0] + month[1];
  const part = (ym) => ({ ym, benefit: { care: all }, grades: { care: { 1: { people: 2 }, 3: { people: 8 } } }, adds: { care: { severe: 100000, heavy: month[0], place: 500000, long: 60000 } } });
  const row = () => d.income[0].details.map((x) => [x.name, x.price, x.times]);
  assert.equal(D.autoAdds(d, data, '2026-12-30', (l) => l.map(part)), true); assert.deepEqual(row(), [['중증 수급자 가산', 100000, 12], ['사회복지사 등 배치 가산', 500000, 12], ['장기근속 장려금', 60000, 12]]); assert.equal(D.calculate(d).incoming[2].amount, 7920000); assert.equal(D.empty(d), true);
  d.groups[0].count = 4; D.autoAdds(d, data, '2026-12-30', () => assert.fail()); const up = (all + month[0]) / all, to10 = (v) => Math.round(v / 10) * 10; assert.deepEqual(row(), [['중증 수급자 가산', 200000, 12], ['사회복지사 등 배치 가산', to10(500000 * up), 12], ['장기근속 장려금', to10(60000 * up), 12]]);   // 모두 급여비용(공단부담금 + 본인부담금)을 따른다
  assert.deepEqual(D.addRates(d).map((x) => Math.round(x.base)), [Math.round(month[0] * 2), Math.round(all + month[0]), Math.round(all + month[0])]);
  d.groups = [d.groups[0], g({ grade: 2, count: 4 }), g({ grade: 2, count: 4 })]; D.autoAdds(d, data, '2026-12-30', () => assert.fail()); assert.equal(row()[1][1], to10(500000 * up));   // 같은 급여비용이면 그룹을 나누어도 같다
  d.income[0].details[1].price = 1; d.groups[0].count = 6; D.autoAdds(d, data, '2026-12-30', () => assert.fail()); assert.equal(row()[0][1], 200000); assert.equal(d.income.length, 1);   // 직접 고친 뒤에는 건드리지 않는다
  const e = D.blank(2026, 0); e.groups = [g({ grade: 0, count: 2 }), g({ grade: 2, count: 8 })]; e.income = [Object.assign(D.newLine('가산금수입', 0, 1), { detailed: true, details: [{ name: '인력 추가배치 가산', price: 0, qty: 1, times: 12 }, { name: '그 밖의 가산', price: 0, qty: 1, times: 12 }] })];
  assert.equal(D.autoAdds(e, { months: {} }, '2026-12-30', () => []), false); assert.equal(e.autoAdd, undefined);   // 자료가 아직 없으면 다음에 다시 본다
  assert.equal(D.autoAdds(e, data, '2026-12-30', (l) => l.map(part)), true); assert.deepEqual([e.income.length, e.income[0].details[0].price, D.calculate(e).incoming[2].amount], [1, 100000, 7920000]);   // 금액이 빈 줄은 그 줄을 채운다
  const h = D.blank(2026, 0); h.income = [D.newLine('가산금수입', 5000, 12)]; assert.equal(D.autoAdds(h, data, '2026-12-30', () => assert.fail()), false); assert.equal(h.income[0].price, 5000);   // 금액이 있으면 그대로
  d.income = []; assert.equal(D.autoAdds(d, data, '2026-12-30', () => assert.fail()), false);   // 지우면 다시 넣지 않는다
});
test('새 예산서는 10월부터 다음 해 수가로 시작한다', () => {
  assert.deepEqual(['2026-09-30', '2026-10-01', '2026-12-30', '2027-01-02', '2099-12-01'].map(D.budgetYear), [2026, 2027, 2027, 2027, Math.max(...D.YEARS())]);
  const d = D.blank(2026, 0); assert.equal(D.lateYear(d, '2026-12-30'), true); d.groups = [Object.assign(D.newGroup(0), { count: 1, freq: 20, span: 12, tier: 3 })]; d.auto = { type: 0, text: JSON.stringify(d.groups) }; assert.equal(D.lateYear(d, '2026-12-30'), true);
  const old = D.calculate(d).groups[0].total; d.year = 2027; assert.equal(D.lateYear(d, '2026-12-30'), false); assert.deepEqual([old, D.calculate(d).groups[0].total], [43430 * 240, 45080 * 240]);
  assert.equal(D.lateYear(Object.assign(D.blank(2026, 0), { yearSet: true }), '2026-12-30'), false); assert.equal(D.lateYear(Object.assign(D.blank(2026, 0), { kind: 1 }), '2026-12-30'), false);   // 고른 연도와 추경은 그대로
});

test('지금 급여계약으로 인력을 채운다: 예산 연도 계약, 예산 연도 최저임금, 최근 달 근무시간', () => {
  const c = (o) => Object.assign({ id: 'k', target: 'base', code: '', from: '', to: '', payType: 'hourly', hourly: 0, juhyuIncluded: true }, o), s = (id, o) => Object.assign({ id, name: `가상${id}`, job: 'caregiver', join: '2024-01-02', longevity: 'none' }, o);
  const v = (staffId, code, count, service) => ({ id: staffId + code + service, clientId: 'c', staffId, code: String(code), count, service: service || 'care' }), mon = (n) => ({ visits: [v('a', 180, n), v('b', 180, 20), v('d', 180, 30), v('x', 180, 20), v('b', 60, 20, 'family')], stays: [], work: { a: { fix: { pay: { 'base|기본급': 9990000 } }, allow: [{ name: '그달 상여', amount: 500000 }] } } });
  const data = { org: { tenurePay: 0 }, rateOverrides: {}, clients: [{ id: 'c', name: '가상수급', grade: '3', copay: 'general' }],
    staff: [s('a', { contracts: [c({ id: 'a1', hourly: 13000, to: '2026-12' }), c({ id: 'a2', hourly: 14000, from: '2027-01' })] }), s('b', { contracts: [c({ id: 'b1', target: 'care', hourly: 14000 }), c({ id: 'b2', target: 'family', hourly: 23000 })] }), s('d', { contracts: [c({ id: 'd1', hourly: 12500 })] }),
      s('m', { job: 'social', contracts: [c({ id: 'm1', payType: 'monthly', monthly: 2500000, weekly: 40 })], join: '2026-12-15' }), s('n', { contracts: [c({ id: 'n1', hourly: 14000 })] }), s('x', { leave: '2026-12-20', contracts: [c({ id: 'x1', hourly: 14000 })] })],
    months: { '2026-10': mon(20), '2026-11': mon(10) } };
  const r = D.staffNow(data, '2026-12-30', 0, 2027), by = (n) => r.each.find((p) => p.nickname === n);
  assert.deepEqual(r.each.map((p) => p.nickname).sort(), ['가상a', '가상b', '가상d', '가상m'], '그만둔 직원은 뺀다'); assert.deepEqual([r.months, r.min, r.none], [['2026-10', '2026-11'], 10700, ['가상n']]);
  assert.deepEqual([by('가상a').targetHourly, by('가상a').hours], [14000, 45], '2027년 계약을 쓰고, 그달에 고친 금액과 상여는 뺀다');
  assert.deepEqual([by('가상b').hours, by('가상b').targetHourly], [80, Math.ceil((60 * 14000 + 20 * 23000 + 4630) / 80)], '계약마다 일한 시간으로 나눠 셈하고 고용보험료 지원금을 더한다');
  assert.deepEqual([by('가상m').basis, one(Object.assign(D.blank(2027, 0), { staff: [by('가상m')] })).staff[0].monthly], ['월급', 2500000], '이달 들어온 월급 직원도 한 달치로');
  assert.deepEqual([by('가상n'), by('가상a').cover, by('가상d').cover, by('가상m').cover], [undefined, [true, true, true, true, true, false], [true, true, true, true, true, true], [true, true, true, true, true, true]], '퇴직적립금은 주 15시간이 넘는 직원만');
  const lite = D.staffNow(Object.assign({}, data, { months: { '2026-11': { visits: [v('b', 60, 20, 'family')], stays: [], work: {} } } }), '2026-12-30', 0, 2027).each.find((p) => p.nickname === '가상b'); assert.deepEqual([lite.cover[0], lite.cover[1], lite.cover[2], lite.cover[4], lite.cover[5]], [false, false, false, true, false], '한 달 20시간이면 국민연금·건강보험·퇴직적립금이 없다');
  { const turn = (x) => (Array.isArray(x) ? x.map(turn) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).reverse().map((k) => [k, turn(x[k])])) : x), e = D.blank(2027, 0); D.autoStaff(e, data, '2026-12-30'); const back = turn(JSON.parse(JSON.stringify(e))); assert.equal(D.isAutoStaff(back), true, '서버에 다녀와 칸 순서가 바뀌어도 손대지 않은 것으로 본다'); back.staff[0].count += 1; assert.equal(D.isAutoStaff(back), false); }
  { const e = D.blank(2027, 0); D.autoStaff(e, data, '2026-12-30'); delete e.autoStaff.v; assert.equal(D.autoStaff(e, data, '2026-12-30'), true, '예전 셈으로 채운 인력은 손대지 않았으면 다시 채운다'); }
  assert.deepEqual(r.low, ['가상d'], '12,500원은 2026년 기준(12,384원)은 넘지만 2027년 기준(12,840원)보다 낮다');
  const d = D.blank(2027, 0); assert.equal(D.autoStaff(d, data, '2026-12-30'), true); assert.deepEqual([d.staff.length, D.isAutoStaff(d), D.empty(d), D.empty(d, true)], [4, true, true, false]); assert.equal(D.autoStaff(d, data, '2026-12-30'), false);
  d.year = 2026; assert.equal(D.autoStaff(d, data, '2026-12-30'), true); assert.deepEqual([d.staff.some((p) => p.targetHourly === 13000), d.autoStaff.low], [true, []], '2026년 예산은 2026년 계약으로');
  d.staff[0].count = 2; d.year = 2027; assert.equal(D.autoStaff(d, data, '2026-12-30'), false, '고친 인력은 건드리지 않는다'); assert.equal(D.empty(d), false);
  assert.equal(data.months['2026-10'].work.a.fix.pay['base|기본급'], 9990000, '원래 자료는 그대로');
});

test('인건비는 이름을 빼고 급여 조건이 같은 사람을 한 줄로 묶는다', () => {
  const c = (o) => Object.assign({ id: 'k', target: 'base', code: '', from: '', to: '', payType: 'hourly', hourly: 14000, juhyuIncluded: true }, o), s = (id, o, m) => Object.assign({ id, name: `가상${id}`, job: 'caregiver', join: '2024-01-02', longevity: 'none', contracts: [c(o)] }, m), v = (staffId, count) => ({ id: staffId, clientId: 'c', staffId, code: '180', count, service: 'care' });
  const data = { org: { tenurePay: 0 }, rateOverrides: {}, clients: [{ id: 'c', name: '가상수급', grade: '3', copay: 'general' }], staff: [s('a'), s('b', { id: 'k2' }), s('d', { hourly: 15000 }), s('e'), s('m', { payType: 'monthly', monthly: 2500000, weekly: 40 }, { job: 'social' }), s('n', { payType: 'monthly', monthly: 2500000, weekly: 40 }, { job: 'social' })],
    months: { '2026-11': { visits: [v('a', 22), v('b', 24), v('d', 22), v('e', 5)], stays: [], work: {} } } };
  const r = D.staffNow(data, '2026-12-30', 0, 2027), total = (staff) => D.calculate(Object.assign(D.blank(2027, 0), { staff })).labor;
  assert.deepEqual(r.rows.map((p) => [p.role, p.count, p.targetHourly || p.wage, p.hours, p.nickname]), [['요양보호사', 2, 14000, 69, ''], ['요양보호사', 1, 15000, 66, ''], ['요양보호사', 1, 14000, 15, ''], ['사회복지사', 2, 2236300, 120, '']], '금액이 다르거나 보험·퇴직적립이 다르면 따로 둔다');
  const f = (id, code, won, n) => [s(id, { target: 'family', code, payType: 'visit', hourly: 0, perVisit: won }), { id, clientId: 'c', staffId: id, code, count: n, service: 'family' }], fam = [f('p', '60', 23500, 20), f('q', '60', 23500, 18), f('w', '90', 32010, 28), f('y', '90', 32010, 30)], g = D.staffNow(Object.assign({}, data, { staff: fam.map((x) => x[0]), months: { '2026-11': { visits: fam.map((x) => x[1]), stays: [], work: {} } } }), '2026-12-30', 0, 2027);
  assert.deepEqual(g.rows.map((p) => [p.count, p.hours]).sort(), [[2, 19], [2, 43.5]], '가족요양 60분과 90분은 1회 금액이 달라 따로 묶는다'); assert.ok(Math.abs(total(g.rows) - total(g.each)) < 2000);
  assert.ok(Math.abs(total(r.rows) - total(r.each)) < 1000, '묶어도 합계는 그대로'); assert.equal(JSON.stringify(r.rows).includes('가상'), false);
});
