/* 예산·결산. 이름과 금액은 모두 지어낸 것이다 */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
global.localStorage = global.localStorage || { getItem() { return null; }, setItem() {}, removeItem() {} };
['tax-table', 'rates', 'engine', 'pack', 'store', 'sheet', 'budget', 'budget-fill', 'budget-forms', 'budget-plan'].forEach((f) => require(path.join(__dirname, '../assets/js', f + '.js')));
const L = globalThis.LTC, B = L.budget, F = L.budgetForms, ORG = { name: '가상센터', careNo: '31234567890' };
const row = (r, k) => r[k[0]].rows.find((x) => x.key === k), book = (o) => Object.assign(B.blank(), o);
const texts = (l) => l.map((x) => x.text).join('\n');
const flat = (f) => f.head.concat(...f.body).map((r) => r.map((c) => (c && typeof c === 'object' ? c.v : c)));

test('과목표: 기관기호 첫 자리로 규칙을 고르고, 규칙마다 쓰는 과목이 다르다', () => {
  assert.deepEqual(['31234567890', '11234567890', '', '3'].map(B.ruleOf), [1, 2, 0, 1]);
  assert.deepEqual([1, 2].map((r) => [B.accounts('i', r).length, B.accounts('o', r).length]), [[29, 38], [29, 34]]);
  assert.equal(new Set(B.ALL.map((a) => a.key)).size, B.ALL.length);
  assert.deepEqual(['임차료', '차량 유지비', '통신비·전산 사용료', '간식'].map(B.guessOut), ['o136', 'o135', 'o133', 'o137']);
});

test('나누기 전 예산은 잃지 않고 방문요양에 두고 표시한다. 이미 적은 것이 있으면 둘 다 남긴다', () => {
  const old = { main: { i611: 1000, o111: 900 }, extras: [{ id: 'x', plan: { i611: 1200 } }], actual: { o811: 5 } }, d = { budget: { 2026: JSON.parse(JSON.stringify(old)) } };
  B.adopt(d);
  assert.deepEqual(Object.keys(d.budget), ['2026:care']);
  const b = d.budget['2026:care'];
  assert.deepEqual([b.main, b.extras[0].plan, b.actual, b.one], [old.main, old.extras[0].plan, old.actual, true]);
  B.adopt(d); assert.deepEqual(d.budget['2026:care'].main, old.main);
  const two = { budget: { 2026: JSON.parse(JSON.stringify(old)), '2026:care': book({ main: { i611: 7 } }) } };
  B.adopt(two); assert.equal(two.budget['2026:care'].main.i611, 7); assert.equal(two.budget['2026'].main.i611, 1000);
});

test('추경이 있으면 마지막 추경이 예산이고, 세입과 세출이 다르면 알린다', () => {
  const b = book({ main: { i611: 1000, o111: 800, o811: 200 } });
  assert.equal(B.current(b).name, '본예산'); assert.deepEqual(B.checks(b), []);
  b.extras.push({ id: 'x', plan: { i611: 1500, o111: 1200, o811: 200 }, whys: {} });
  assert.equal(B.current(b).name, '1차 추가경정예산');
  assert.match(B.checks(b)[0].text, /세입 합계와 세출 합계가 100원 다릅니다/);
});

test('결산 증감은 예산에서 결산을 뺀 금액이고 넘으면 ▲로 적는다. 손으로 적은 금액이 먼저다', () => {
  const b = book({ main: { i611: 1500, o111: 1200, o811: 200 }, actual: { o811: 0, i611: '' } }), r = B.report(b, { auto: { i611: 1400, o111: 1300, o811: 50 }, rule: 1 });
  assert.deepEqual([row(r, 'o111').gap.total, B.signed(row(r, 'o111').gap.total), row(r, 'o111').pct], [-100, '▲100', 108.3]);
  assert.deepEqual([row(r, 'o811').done.total, row(r, 'o811').manual, row(r, 'i611').done.total, row(r, 'i611').gap.total], [0, true, 1400, 100]);
});

// 따로 만든 결산 계산에 같은 금액을 넣어 얻은 값과 견준다
const SAME = () => ({
  staff: [['p0', '가', '요양보호사', true, [32000000, 4100000, 0, 3008333, 3377210]], ['p1', '나', '사회복지사', true, [27600000, 1200000, 0, 2400000, 2694440]], ['p2', '다', '시설장', false, [12000000, 0, 0, 0, 1123000]]].map(([id, name, role, direct, pay]) => ({ id, name, role, direct, kind: 'etc', pay })),
  b: book({
    main: { i112: 12000000, i611: 98000000, i612: 4000000, o111: 70000000, o112: 9000000, o115: 6500000, o116: 7500000, o136: 7200000, o135: 1000000, o811: 500000 },
    actual: { i112: 11480300, i611: 101220450, i612: 3915000, o111: 71750000, o136: 7200000, o135: 1350000 }, info: { o136: { doneAid: 600000 } },
    grants: [{ id: 'g', date: '2026-03-02', key: 'i413', amount: 600000, agency: '가상시' }], reserve: [{ id: 'r', date: '2026-08-01', amount: 120000, why: '수도' }],
    moves: [{ id: 't', date: '2026-09-10', from: 'o112', to: 'o135', amount: 400000, why: '수리' }],
  }),
});
test('결산 합계, 직접인건비 비율, 전용 뒤 금액이 따로 계산한 값과 같다', () => {
  const { b, staff } = SAME(), r = B.report(b, { staff, rule: 1 }), four = (x) => [x.aid, x.own, x.gift, x.total];
  assert.deepEqual([four(r.i.done), four(r.i.gap)], [[600000, 116615750, 0, 117215750], [-600000, -2615750, 0, -3215750]]);
  assert.deepEqual([four(r.o.done), four(r.o.gap)], [[600000, 97722983, 0, 98322983], [-600000, 3977017, 0, 3377017]]);
  assert.deepEqual([r.carry, r.labor, r.listed, r.direct, r.ratio], [18892767, 89652983, 89502983, 76379983, 65.5]);
  assert.deepEqual(r.moves.map((x) => [x.plan, x.amount, x.ready, x.spent]), [[9000000, -400000, 8600000, 5300000], [1000000, 400000, 1400000, 1350000]]);
});

test('출력을 막는 점검: 기관기호, 다른 해 날짜, 예비비와 명세의 합, 예산보다 많은 전용', () => {
  const { b, staff } = SAME(), look = (o) => B.review(b, B.report(b, { staff, rule: 1 }), Object.assign({ year: '2026', org: ORG, target: 87 }, o));
  assert.deepEqual(look().errors, []);
  assert.match(texts(look({ org: { name: '가상센터' } }).errors), /기관기호 11자리/);
  b.reserve[0].date = '2025-08-01'; assert.match(texts(look().errors), /2026년이 아닙니다/); b.reserve[0].date = '2026-08-01';
  b.actual.o811 = 130000; assert.match(texts(look().errors), /예비비 결산액 130,000원과 사용 명세의 합 120,000원이 다릅니다/); delete b.actual.o811;
  b.moves[0].amount = 9000001; assert.ok(look().errors.length > 0);
  b.moves[0].amount = 400000; assert.match(texts(look().notes), /직접인건비|87/);
});

test('저절로 채우기: 사업마다 나눈 금액의 합이 급여·청구 계산과 같다', () => {
  const d = L.store.sample('2026-12'), y = B.fillYear(d, '2026', {}), ms = Object.keys(d.months).filter((k) => k.startsWith('2026')).map((k) => L.computeMonth(d, k));
  const all = (...k) => k.reduce((a, c) => a + Object.values(y.by).reduce((s, v) => s + (v.auto[c] || 0), 0), 0), t = (f) => ms.reduce((a, m) => a + f(m), 0);
  assert.ok(y.by.care && y.by.bath);
  assert.deepEqual([all('i112'), all('i611'), all('i612'), all('o111', 'o112'), all('o115'), all('o116')], [t((m) => m.revenue.selfPay), t((m) => m.revenue.nhis), t((m) => m.revenue.grants), t((m) => m.cost.wage), t((m) => m.cost.severance), t((m) => m.cost.employer)]);
  assert.deepEqual([all('i112'), all('i611'), all('i612'), all('o111', 'o112'), all('o115'), all('o116')], [5365510, 36437690, 2520000, 34596452, 2495968, 2929640]);
  Object.values(y.by).forEach((v) => B.PAY.forEach((k, i) => assert.equal(v.staff.reduce((a, p) => a + p.pay[i], 0), v.auto[k] || 0)));
  // 운영비 이름에 사업을 정하면 그 사업에만 들어간다
  const rent = y.info.names.find((n) => n.key === 'o136'), z = B.fillYear(d, '2026', { map: { [`o|${rent.name}`]: { key: 'o136', biz: 'bath' } } });
  assert.equal(z.by.bath.auto.o136, rent.amount); assert.ok(!z.by.care.auto.o136);
});

test('입금을 적으면 청구한 금액 대신 실제로 받은 돈을 쓴다', () => {
  const d = L.store.sample('2026-12'), c = d.clients[0], m = d.months['2026-12'];
  m.copay = Object.assign({}, m.copay, { pays: [{ id: 'q', clientId: c.id, date: '2026-12-20', amount: 12340 }] });
  const y = B.fillYear(d, '2026', {});
  assert.ok(y.info.pays >= 1); assert.ok(Object.values(y.by).reduce((a, v) => a + (v.auto.i112 || 0), 0) < y.info.selfDue);
});

test('결산을 확정하면 남은 돈이 다음 해 전년도이월금이 된다. 후원금은 따로 넘긴다', () => {
  const d = { budget: { '2026:care': book({ done: { at: '2027-01-10', carry: 5000, gift: 1200 } }), '2026:bath': book({ main: { i611: 1 } }) } };
  assert.deepEqual([B.carryIn(d, '2027', 'care'), B.carryIn(d, '2027', 'bath')], [{ i911: 3800, i912: 1200 }, {}]);
  assert.equal(B.fillOne(d, '2027', 'care', { by: {} }).from.i911[1], '2026년 결산');
  d.budget['2026:care'].done.carry = -9; d.budget['2026:care'].done.gift = 0; assert.equal(B.carryIn(d, '2027', 'care').i911 || 0, 0);
});

test('결산 서식: 법정 별지가 빠짐없이 들어가고, 후원금이 없으면 해당 없음으로 낸다', () => {
  const { b, staff } = SAME(), r = B.report(b, { staff, rule: 1 }), forms = F.settleForms(b, r, { org: ORG, year: '2026', biz: 'care' }), law = forms.map((f) => (/별지 제(\d+)호/.exec(f.law) || [])[1]).filter(Boolean);
  ['2', '3', '4', '5', '6', '7', '8', '9', '10'].forEach((n) => assert.ok(law.includes(n), `별지 ${n}호`));
  assert.match(JSON.stringify(flat(forms.find((f) => /후원금/.test(f.title)))), /해당 없음/);
  const g = (x) => Object.assign({ id: '1', date: '2026-03-02', amount: 50000, key: 'i512', kind: '지역사회 후원금품', from: '가상후원', who: '개인', detail: '간식비' }, x), bk = book({ main: b.main, actual: b.actual, gifts: [g({}), g({ id: '2', goods: '1', thing: '쌀', qty: '2포', who: '비영리법인', npo: '기타', etc: '재단', taxed: '1' })], giftOuts: [{ id: '3', date: '2026-04-01', amount: 50000, detail: '간식', bond: '1' }] }), gf = F.settleForms(bk, B.report(bk, { staff, rule: 1 }), { org: ORG, year: '2026', biz: 'care' }).find((f) => /후원금/.test(f.title)), all = JSON.stringify(gf.body);
  gf.body.forEach((k) => assert.ok(L.sheet.gridOf(k, 17).grid.every((r) => r.length === 17 && r.every(Boolean)), '17칸'));
  ['1. 후원금 수입명세서', '2. 후원품 수입명세서', '3. 후원금 사용명세서', '4. 후원품 사용명세서', '5. 후원금 전용계좌', '비영리법인\n구분', '모금자 기관\n여부', '기부금단체\n여부', '결연후원\n금품 여부', '산출기준', '사용처', '금융기관 등의 명칭', '계좌명의', '재단', '쌀'].forEach((t) => assert.ok(all.includes(JSON.stringify(t).slice(1, -1)), t));
  const none = F.settleForms(book({ main: b.main, actual: b.actual }), B.report(book({ main: b.main, actual: b.actual }), { staff, rule: 1 }), { org: ORG, year: '2026', biz: 'care' });
  assert.ok(!none.some((f) => /전용|예비비|보조금/.test(f.name)));
});

test('추경예산서에는 기정·경정·증감·사유가 있다', () => {
  const b = book({ main: { i611: 1000, o111: 1000 }, extras: [{ id: 'x', date: '2026-05-01', why: '늘어남', plan: { i611: 1500, o111: 1500 }, whys: { o111: '사람을 더 씀' } }] }), vs = B.versions(b);
  const [, out] = F.planForms(vs[1], vs[0], { org: ORG, year: '2026', biz: 'care', rule: 1 }), g = flat(out);
  ['기정', '경정', '증감', '사유'].forEach((w) => assert.ok(g[0].concat(g[1]).some((c) => String(c).includes(w)), w));
  const pay = g.find((r) => r.some((c) => String(c).includes('급여'))); assert.ok([1000, 1500, 500, '사람을 더 씀'].every((v) => pay.includes(v)));
});

test('엑셀: 금액은 숫자 칸으로 들어가고 칸 합치기와 시트 이름이 맞다', () => {
  const xml = Buffer.from(L.sheet.writeBook([{ name: '세입/결산', title: '제목', widths: [10, 10, 4], head: [[{ v: '과목', cs: 2 }, '금액']], body: [[['가', '나', -1234567], [{ v: '계', cs: 2, b: 1 }, 5]]] }, { name: '세입/결산', title: '둘', widths: [5], head: [['가']], body: [] }])).toString('utf8');
  assert.match(xml, /<v>-1234567<\/v>/); assert.ok(!/>-?1,?234,?567<\/t>/.test(xml));
  assert.match(xml, /#,##0;&quot;▲&quot;#,##0/); assert.match(xml, /<mergeCell ref="A3:B3"\/>/);
  assert.match(xml, /name="세입 결산"/); assert.match(xml, /name="세입 결산 2"/);
  assert.ok(Number(/<col min="3" max="3" width="([\d.]+)"/.exec(xml)[1]) >= 13);
  const old = Buffer.from(L.sheet.writeXlsx([['가', '1,000']], '표')).toString('utf8'); assert.match(old, /1,000/);
});

/* ---------- 예산 편성: 산출 줄 · 급여수입 · 인건비 · 점검 ---------- */
const V = (h) => B.versions(Object.assign(B.blank(), h))[0], ref = (d) => { const yms = B.liveMonths(d); return { yms, parts: yms.map((ym) => B.monthParts(L.computeMonth(d, ym))) }; };

test('산출 줄: 단가 × 수량 × 개월의 합이 예산액이 되고 예산서 산출근거에 그대로 나온다', () => {
  const h = { main: {} };
  B.setAccount(h, 'o136', { lines: [{ name: '임차료', price: 600000, months: 12 }, { name: '관리비', price: 1500.5, qty: 30, unit: '평', months: 12 }, { name: '', price: 0 }], why: '보증금 별도' });
  assert.equal(h.main.o136, 7740180); assert.equal(h.lines.o136.length, 2);
  assert.equal(B.whyOf(V(h), 'o136'), '임차료 600,000원 × 12개월 = 7,200,000원\n관리비 1,500.5원 × 30평 × 12개월 = 540,180원\n보증금 별도');
  assert.equal(B.whyShort(V(h), 'o136'), '임차료 600,000원 × 12개월 외 1줄\n보증금 별도');
  const [, out] = F.planForms(V(h), null, { org: ORG, year: '2027', biz: 'care', rule: 1 }), r = flat(out).find((x) => x.includes(7740180)); assert.ok(r.includes(B.whyOf(V(h), 'o136')));
  B.setAccount(h, 'o136', { amount: 500, lines: [] }); assert.equal(h.main.o136, 500); assert.equal(h.lines, undefined); assert.equal(h.whys.o136, '보증금 별도');
  assert.equal(B.lineSum({ price: 0.1, qty: 3, months: 10 }), 3); assert.equal(B.lineText({ name: '보험', price: 5000 }), '보험 5,000원');
});

test('금액만 적은 옛 예산은 그대로 보이고, 읽거나 점검해도 바뀌지 않는다', () => {
  const old = { main: { i611: 1000, o111: 900, o136: 100 }, whys: { o136: '월 임차료' }, extras: [{ id: 'x', plan: { i611: 1200 } }], actual: {} }, d = { budget: { '2026:care': JSON.parse(JSON.stringify(old)) } }, b = B.read(d, '2026', 'care'), v = B.versions(b)[0];
  assert.deepEqual([v.lines, v.staff, v.income], [{}, null, null]); assert.equal(B.whyOf(v, 'o136'), '월 임차료');
  B.planReview(v, { year: '2026', biz: 'care', rule: 1, org: ORG, target: 87 }); F.planForms(v, null, { org: ORG, year: '2026', biz: 'care', rule: 1 });
  assert.deepEqual(d.budget['2026:care'], old); assert.equal(F.planForms(v, null, { org: ORG, year: '2026', biz: 'care', rule: 1 }).length, 2);
});

test('급여수입: 등급별 인원과 1인 월 급여비용이 청구 실적과 맞고, 인상률을 더해 세 과목에 들어간다', () => {
  const d = L.store.sample('2026-12'), { yms, parts } = ref(d), real = B.sum(yms, (ym) => L.computeMonth(d, ym).visits.filter((x) => ['care', 'family'].includes(x.v.service)).reduce((a, x) => a + x.rev.benefit, 0)), b = B.incomeBase(parts, 'care');
  assert.equal(b.benefit, real); assert.equal(b.months, yms.length); assert.ok(b.rows.length > 1);
  const h = { main: { i612: 777 } }, x = { from: yms[0], to: yms[yms.length - 1], who: 'avg', raise: 10, months: 12, add: 0, rows: [{ grade: '3', people: 2, each: 1000000, self: 15 }, { grade: '4', people: 1.5, each: 800000, self: 0 }, { grade: '5', people: 0, each: 5, self: 0 }] }, r = B.setIncome(h, x);
  assert.deepEqual([h.main.i112, h.main.i611, h.main.i612], [165000 * 2 * 12, 935000 * 2 * 12 + 880000 * 1.5 * 12, 777]);
  assert.equal(r.total, 1100000 * 24 + 880000 * 18); assert.equal(h.income.rows.length, 2); assert.ok(h.lines.i611.every((l) => l.by === 'income'));
  B.setIncome(h, Object.assign({}, x, { add: 100 })); assert.equal(h.main.i612, 1200); B.setIncome(h, x); assert.equal(h.main.i612, undefined);
});

test('수가 인상률: 같은 방문을 새 수가로 다시 셈한 비율이고, 수가표가 없는 해는 비운다', () => {
  const d = L.store.sample('2026-12'), yms = B.liveMonths(d), up = B.raiseOf(d, yms, 'care', '2027');
  assert.ok(up > 0 && up < 10); assert.equal(B.raiseOf(d, yms, 'care', '2026'), 0); assert.equal(B.raiseOf(d, yms, 'care', '2099'), null);
});

test('인건비: 급여 자료 월평균으로 채우고, 직원별 합과 과목 합이 같으며 고친 직원은 그대로 둔다', () => {
  const d = L.store.sample('2026-12'), { yms, parts } = ref(d), o = { yms, parts, year: '2026', biz: 'care', raise: 0 }, { rows } = B.staffBase(d, o), h = { main: { o113: 50000 } }, id = Object.keys(rows)[0];
  const avg = B.sum(parts, (p) => B.sum(p.staff[id].amounts, (a) => a.care || 0)) / parts.length; assert.ok(Math.abs(B.sum(rows[id].month, (x) => x) - avg) <= 3);
  B.setStaff(h, rows); const v = V(h), x = B.laborOf(v, 87); assert.equal(x.listed, x.all - 50000); assert.equal(h.main.o113, 50000); assert.ok(B.fromStaff(v, 'o111')); assert.ok(!B.fromStaff(v, 'o113'));
  B.PAY.forEach((k, i) => { if (k !== 'o113') assert.equal(B.sum(x.rows, (p) => p.pay[i]), h.main[k] || 0); });
  const up = B.staffBase(d, Object.assign({}, o, { raise: 10 })).rows[id]; assert.ok(Math.abs(up.month[0] - rows[id].month[0] * 1.1) <= 1);
  const hand = Object.assign({}, rows, { [id]: Object.assign({}, rows[id], { month: [1, 0, 0, 0, 0], hand: true }) }), again = B.mergeStaff(hand, rows); assert.deepEqual(again[id].month, [1, 0, 0, 0, 0]);
  B.setStaff(h, { [id]: Object.assign({}, rows[id], { off: true }) }); assert.equal(h.main.o111, undefined); assert.equal(h.main.o113, 50000);
  assert.ok(!JSON.stringify(v.lines).includes(rows[id].name), '산출근거에 이름을 적지 않는다');
});

test('인건비: 예산 연도 1월에 일하지 않는 직원은 빼고, 보험료는 그해 요율로 바뀐다', () => {
  const d = L.store.sample('2026-12'), { yms, parts } = ref(d), id = Object.keys(parts[0].staff)[0]; d.staff.find((s) => s.id === id).leave = '2026-12-31';
  const r = B.staffBase(d, { yms, parts, year: '2027', biz: 'care', raise: 0 }); assert.ok(!r.rows[id]); assert.equal(r.gone.length, 1);
  const same = B.staffBase(d, { yms, parts, year: '2026', biz: 'care', raise: 0 }).rows; const has = (k) => parts.some((p) => p.staff[k] && p.staff[k].ins.hi); Object.keys(r.rows).forEach((k) => assert.ok(has(k) ? r.rows[k].month[4] > same[k].month[4] : r.rows[k].month[4] >= same[k].month[4], '2027년 연금·건강·고용 요율이 더 높고, 산재는 같다'));
  const own = ['2026-12', '2027-01'].map((m) => { const e = L.insurance({}, 1000000, L.ratesFor(m)).employer; return [e.ei, e.wc]; }); assert.deepEqual(own, [[11500, 6600], [12500, 6600]]);
  const c = B.costOf(1200000, null, '2027', d); assert.equal(c.retire, 100000); assert.equal(c.ins, L.insurance({}, 1200000, L.ratesFor('2027-12')).employer.total);
});

test('직접 인건비 비율: 고시 제11조의2의 표대로 직종을 고르고 소수 둘째 자리에서 반올림하며 부족액을 셈한다', () => {
  assert.deepEqual([['care', 'social'], ['bath', 'social'], ['bath', 'caregiver'], ['nurse', 'caregiver'], ['nurse', 'dental'], ['home', 'therapist'], ['care', 'director']].map(([b, j]) => B.directOf(b, j)), [true, false, true, false, true, true, false]);
  const r = L.ratesFor('2026-12').laborRatio; assert.deepEqual([r.care, r.bath, r.nurse, r.day, r.short, r.home, r.group], [87, 49.7, 60.2, 48.6, 58.9, 62.6, 65.2]);
  const mk = (pay) => { const h = { main: { i611: 8500, i112: 1500 } }; B.setStaff(h, { a: { name: '가상', role: '요양보호사', kind: 'care', direct: true, month: [pay, 0, 0, 0, 0], months: 1 }, b: { name: '가상', role: '시설장', kind: 'etc', direct: false, month: [500, 0, 0, 0, 0], months: 1 } }); return B.laborOf(V(h), 87); };
  assert.deepEqual([mk(8000).ratio, mk(8000).need, mk(8000).ok], [80, 700, false]); assert.deepEqual([mk(8700).ratio, mk(8700).need, mk(8700).ok], [87, 0, true]); assert.deepEqual([mk(8695).ratio, mk(8695).ok, mk(8694).ratio, mk(8694).ok], [87, true, 86.9, false]);
});

test('차액 맞추기: 고른 과목만 바뀌고 세입과 세출이 같아진다. 급여수입과 인건비는 고를 수 없다', () => {
  const mk = () => { const h = { main: { i611: 10000, o111: 6000, o133: 1000, i1012: 5000 } }; B.setAccount(h, 'o136', { lines: [{ name: '임차료', price: 100, months: 10 }] }); B.setAccount(h, 'i1014', { lines: [{ name: '강사료', price: 1500, qty: 1, months: 6 }] }); return h; };
  const h0 = mk(), gap = B.gapOf(V(h0)), list = B.fixChoices(V(h0), 1); assert.equal(gap, 16000);
  assert.ok(list.every((c) => !B.PAY.includes(c.key) && !B.CARE_IN.includes(c.key) && c.to >= 0)); assert.ok(!list.some((c) => c.key === 'i1012' || c.key === 'i1014'), '차액보다 적은 과목은 줄일 수 없다');
  assert.deepEqual(h0, mk(), '목록만 보아서는 바뀌지 않는다');
  list.forEach((c) => { const h = mk(), was = Object.assign({}, h.main); B.applyFix(h, c, '까닭'); assert.equal(B.gapOf(V(h)), 0, c.id); Object.keys(was).filter((k) => k !== c.key).forEach((k) => assert.equal(h.main[k], was[k])); assert.match(B.whyOf(V(h), c.key), /까닭/); });
  const s = { main: { i611: 1000, o111: 1500 } }; B.setAccount(s, 'o133', { lines: [{ name: '전화', price: 100, months: 12 }, { name: '우편', price: 7, qty: 3, months: 100 }] }); B.setAccount(s, 'i611', { amount: 3000 });
  const cut = B.fixChoices(V(s), 1).filter((c) => c.key === 'o133'); assert.equal(B.gapOf(V(s)), -1800); assert.deepEqual(cut.map((c) => [c.kind, c.at, c.price]), [['price', 1, 1]]); B.applyFix(s, cut[0], '우편을 줄임'); assert.equal(B.gapOf(V(s)), 0); assert.equal(s.whys.o133, '우편을 줄임');
});

test('추경은 앞 예산의 산출 줄과 직원을 따로 복사해, 고쳐도 앞 예산이 바뀌지 않는다', () => {
  const h = { main: { i611: 100 } }; B.setAccount(h, 'o136', { lines: [{ name: '임차료', price: 100, months: 12 }], why: '첫 사유' }); B.setStaff(h, { a: { name: '가상', role: '요양보호사', kind: 'care', direct: true, month: [10, 0, 0, 0, 0], months: 12 } });
  const e = B.copyPlan(V(h)), before = JSON.stringify(h); assert.deepEqual(e.plan, h.main); assert.deepEqual(e.whys, {}); e.lines.o136[0].price = 5; e.staff.a.month[0] = 99; B.setStaff(e, e.staff); assert.equal(e.plan.o111, 1188); assert.equal(JSON.stringify(h), before);
});

test('예산 점검: 틀린 곳마다 고치는 자리를 알리고, 맞으면 비며 임직원 보수 일람표가 붙는다', () => {
  const o = { year: '2027', biz: 'bath', rule: 1, org: ORG, target: 49.7 }, h = { main: { i611: 1000 } }; B.setStaff(h, { a: { name: '가상', role: '요양보호사', kind: 'care', direct: true, month: [50, 0, 0, 0, 0], months: 12 } }); B.setAccount(h, 'o133', { amount: 400 });
  let r = B.planReview(V(h), o); assert.deepEqual([r.errors, r.notes], [[], []]);
  const forms = F.planForms(V(h), null, { org: ORG, year: '2027', biz: 'bath', rule: 1 }); assert.equal(forms[2].name, '임직원 보수 일람표'); assert.match(forms[2].law, /제2호/); assert.ok(flat(forms[2]).some((x) => x.includes(600)));
  h.main.o133 = 500; h.lines.o133 = [{ name: '전화', price: 1, qty: 1, months: 12 }]; r = B.planReview(V(h), Object.assign({}, o, { org: {}, target: 87 })); assert.deepEqual(r.errors.map((e) => e.go), ['org', 'fix', 'table', 'staff']); assert.match(texts(r.errors), /270원/);
  assert.equal(B.planReview(V({ main: {} }), o).errors.length, 1);
});

test('예산총칙: 총액은 늘 예산에서 셈하고, 고친 글만 저장하며, 규칙에 따라 기본 문구가 다르다', () => {
  const o = { org: ORG, year: '2027', biz: 'care', rule: 1 }, h = { main: { i611: 1000, o111: 1000 } }, v = V(h);
  assert.match(B.firstRule(v, null, o), /총액은 각각 1,000원/); assert.match(B.firstRule(V({ main: { i611: 1000, o111: 900 } }), null, o), /1,000원, 세출예산의 총액은 900원/);
  const more = Object.assign({}, v, { round: 1, name: '1차 추가경정예산', plan: { i611: 1500, o111: 1500 } }); assert.match(B.firstRule(more, v, o), /세입예산과 세출예산의 총액은 기정예산 1,000원보다 각각 500원 늘었다/); assert.match(B.firstRule(Object.assign({}, more, { plan: { i611: 1000, o111: 900 } }), v, o), /세입예산의 총액은 기정예산과 같다\. 세출예산의 총액은 기정예산 1,000원보다 100원 줄었다/);
  assert.match(B.baseRules(1), /편성한 날부터 7일/); assert.match(B.baseRules(2), /확정된 날부터 7일/); assert.match(B.baseRules(2), /시설운영위원회/); assert.ok(!/운영위원회/.test(B.baseRules(1)));
  B.setRules(h, B.baseRules(1).split('\n').join('\n\n'), 1); assert.equal(h.rules, undefined, '기본 문구는 저장하지 않는다');
  B.setRules(h, '제2조(가상) 고친 글', 1); assert.deepEqual(B.rulesOf(V(h), null, o).slice(1), ['제2조(가상) 고친 글']); assert.equal(B.copyPlan(V(h)).rules, '제2조(가상) 고친 글');
  B.setRules(h, '', 1); assert.equal(h.rules, undefined);
});

test('예산서 묶음: 표지와 예산총칙이 앞에 서고, 규칙이 정한 근거 조문이 붙는다', () => {
  const h = { main: { i611: 1000 } }; B.setStaff(h, { a: { name: '가상', role: '요양보호사', kind: 'care', direct: true, month: [50, 0, 0, 0, 0], months: 12 } });
  const mk = (rule) => F.planBook(V(h), null, { org: ORG, year: '2027', biz: 'care', rule });
  assert.deepEqual(mk(1).map((f) => [f.id, f.basis]), [['cover', ''], ['rules', ''], ['i', '제5조 제1호'], ['o', '제5조 제1호'], ['staff', '제5조 제2호']]);
  assert.deepEqual(mk(2).map((f) => f.basis), ['', '제11조 제1항 제1호', '제11조 제1항 제2호', '제11조 제1항 제2호', '제11조 제1항 제5호']);
  const was = L.papers; L.papers = { sheet: (x) => x.body }; assert.ok(!F.html(mk(1)[0]).includes('단위: 원')); assert.ok(F.html(mk(1)[2]).includes('단위: 원')); L.papers = was; assert.ok(flat(mk(1)[0]).some((x) => x.includes('가상센터')));
});

test('추경 점검: 금액이 바뀐 과목 가운데 사유가 빈 것만 모아 알린다', () => {
  const h = { main: { i611: 1000, o111: 600, o133: 400 } }, prev = V(h), v = { round: 1, id: 'x', name: '1차 추가경정예산', date: '2026-11-20', why: '가상 사유', plan: { i611: 1200, o111: 600, o133: 500, o136: 100 }, whys: { i611: '늘어남', o136: ' ' }, lines: {}, staff: {}, income: null };
  assert.deepEqual(B.changed(v, prev), ['i611', 'o133', 'o136']);
  const o = { year: '2026', biz: 'care', rule: 1, org: ORG, target: 87, prev }, n = (x) => B.planReview(x, o).notes.filter((q) => q.go === 'changed');
  assert.equal(n(v).length, 1); assert.match(n(v)[0].text, /2개/); assert.ok(!/611/.test(n(v)[0].text));
  assert.equal(n(Object.assign({}, v, { whys: { i611: 'ㄱ', o133: 'ㄴ', o136: 'ㄷ' } })).length, 0);
});

test('새해로 넘기기: 마지막 추경을 옮기되 이월금·추경 사유·그만둔 직원은 빼고, 지난해 자료와 새해 추경·결산은 그대로다', () => {
  const d = L.store.sample('2026-12'), [s1, s2] = d.staff, p = (name, pay, months) => ({ name, role: '요양보호사', kind: 'care', direct: true, month: [pay, 0, 0, 0, 0], months });
  s1.leave = ''; s2.leave = '2026-12-31';
  const x = { id: 'x', plan: { i611: 5000, i911: 77, i912: 5 }, whys: { o133: '추경 사유' }, why: '가상', rules: '제2조(가상) 글' }; B.setStaff(x, { [s1.id]: p('가', 10, 12), [s2.id]: p('나', 20, 12), own: Object.assign(p('다', 5, 6), { own: true }) });
  B.setAccount(x, 'o136', { lines: [{ name: '임차료', price: 100, months: 12 }] }); x.plan.o133 = 300; x.plan.o132 = 40;
  d.budget = { '2026:care': book({ main: { i611: 4000, o133: 200, o132: 40 }, whys: { o133: '옛 근거', o132: '그대로인 근거' }, extras: [x] }), '2027:care': book({ main: { i611: 1 }, extras: [{ id: 'n', plan: { i611: 2 } }], actual: { o811: 9 } }) };
  const before = JSON.stringify(d.budget), r = B.nextPlan(d, '2027', 'care'); assert.equal(JSON.stringify(d.budget), before, '보기만 해서는 바뀌지 않는다');
  assert.equal(r.from, '1차 추가경정예산'); assert.deepEqual(r.gone, ['나']); assert.deepEqual(r.part, ['다']);
  assert.deepEqual([r.h.plan.i611, r.h.plan.i911, r.h.plan.i912, r.h.plan.o111, r.h.plan.o136], [5000, undefined, undefined, 150, 1200]); assert.deepEqual(r.h.whys, { o132: '그대로인 근거' });
  const b = d.budget['2027:care']; B.putMain(b, r.h); assert.equal(b.main.o111, 150); assert.equal(b.rules, x.rules); assert.equal(b.lines.o136[0].price, 100); assert.deepEqual([b.extras.length, b.actual.o811], [1, 9]);
  b.lines.o136[0].price = 1; assert.equal(d.budget['2026:care'].extras[0].lines.o136[0].price, 100);
  assert.equal(JSON.stringify(d.budget['2026:care']), JSON.stringify(JSON.parse(before)['2026:care'])); assert.equal(B.nextPlan({ budget: {} }, '2027', 'care'), null);
});

test('2027년 확정 고시(제2026-310호): 인건비 지출비율과 산재보험료율을 고시 기준으로 쓴다', () => {
  const r = L.ratesFor('2027-03'), Y = L.YEARS[2027]; assert.deepEqual([r.laborRatio.care, r.laborRatio.bath, r.laborRatio.nurse, r.laborRatio.day, r.laborRatio.short, r.laborRatio.home, r.laborRatio.group], [87.2, 49.9, 60.6, 48.8, 59.1, 64.7, 65.4]);
  assert.deepEqual([Y.gosi, Y.wc, r.limit[1], r.care[180], r.bath.in], [true, 0.66, 2891400, 59190, 92140]); assert.ok(!Y.pending.some((p) => ['wc', 'laborRatio'].includes(p.key)));
});
