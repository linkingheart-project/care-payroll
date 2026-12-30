/* 예산·결산. 이름과 금액은 모두 지어낸 것이다 */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
global.localStorage = global.localStorage || { getItem() { return null; }, setItem() {}, removeItem() {} };
['tax-table', 'rates', 'engine', 'pack', 'store', 'sheet', 'budget', 'budget-fill', 'budget-forms'].forEach((f) => require(path.join(__dirname, '../assets/js', f + '.js')));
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
  assert.deepEqual([all('i112'), all('i611'), all('i612'), all('o111', 'o112'), all('o115'), all('o116')], [5365500, 36437670, 2520000, 34596452, 2495968, 2929640]);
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
