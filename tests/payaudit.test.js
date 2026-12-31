const test = require('node:test'), assert = require('node:assert'), path = require('path');
['tax-table', 'rates', 'engine', 'payaudit'].forEach((f) => require(path.join(__dirname, '../assets/js', f + '.js')));
const L = globalThis.LTC, A = L.payaudit, base = (o) => Object.assign({ id: 's1', n: '윤새봄', b: '1970-01', j: '2025-01-02', job: '요양보호사', k: '시급제', h: 80, d: 20, pay: {}, ded: {}, org: { 산재보험: 10 }, sum: 0, cut: 0, net: 0 }, o);
const of = (x, ym, o) => A.row(x, ym, o).map((r) => [r.item, r.dir, r.sure]), has = (l, i) => l.find((r) => r[0] === i);
const W = L.ratesFor('2026-03').minWage;
function good(o) { const h = 80, b = Math.round(W * 1.2 * h), t = b, R = L.ratesFor('2026-03'), hi = Math.floor(t * R.hi / 2000) * 10, ded = { 국민연금: Math.floor(t / 1000) * 1000 * R.np / 200, 건강보험: hi, 장기요양보험: Math.floor(hi * R.ltc / 1000) * 10, 고용보험: Math.floor(t * R.ei / 1000) * 10 }, cut = Object.values(ded).reduce((a, v) => a + v, 0); return base(Object.assign({ h, pay: { 기본급: b, 연차수당: 1 }, ded, sum: b + 1, cut, net: b + 1 - cut }, o)); }
test('급여 점검: 법대로 준 급여에서는 정해진 잘못이 나오지 않는다', () => { assert.deepEqual(of(good(), '2026-03').filter((r) => r[2]), []); });
test('급여 점검: 최저임금보다 적으면 미지급, 차이는 최저임금까지', () => {
  const x = good(); x.pay = { 기본급: W * 80 - 8000, 주휴수당: W * 16 + 1000, 연차수당: 1 }; const r = A.row(x, '2026-03').find((y) => y.item === '최저임금'); assert.equal(r.dir, 'under'); assert.ok(r.sure); assert.equal(r.diff, 8000); assert.match(r.law, /최저임금법/);
});
test('급여 점검: 주휴수당이 시급에 들어 있으면 잡지 않고, 빠졌으면 잡는다', () => {
  assert.ok(!has(of(good(), '2026-03'), '주휴수당')); const x = good(); x.pay = { 기본급: W * 80 }; assert.deepEqual(has(of(x, '2026-03'), '주휴수당'), ['주휴수당', 'under', false]);
  const y = good({ h: 40 }); y.pay = { 기본급: W * 40 }; assert.ok(!has(of(y, '2026-03'), '주휴수당'));
});
test('급여 점검: 고용보험을 덜 떼면 과지급, 더 떼면 미지급', () => {
  const x = good(); x.ded.고용보험 -= 1000; assert.equal(has(of(x, '2026-03'), '고용보험료')[1], 'over'); x.ded.고용보험 += 2000; assert.equal(has(of(x, '2026-03'), '고용보험료')[1], 'under');
});
test('급여 점검: 서류를 봐야 아는 것은 정해졌다고 하지 않는다', () => {
  const x = good({ b: '1960-01' }); assert.deepEqual(has(of(x, '2026-03'), '국민연금'), ['국민연금', 'under', false]); const y = good(); delete y.ded.건강보험; delete y.ded.장기요양보험; assert.deepEqual(has(of(y, '2026-03'), '건강보험료'), ['건강보험료', 'over', false]);
  assert.deepEqual(has(of(good(), '2026-03', { off: 3 }), '휴일 가산수당'), ['휴일 가산수당', 'under', false]);
});
test('급여 점검: 실수령액이 합계와 다르면 잡고, 직원마다 묶는다', () => {
  const x = good(); x.net -= 5000; const l = A.row(x, '2026-03'), p = A.people(l.concat(A.row(x, '2026-04'))); assert.equal(l.find((r) => r.item === '실수령액').diff, 5000); assert.equal(p.length, 1); assert.deepEqual([p[0].from, p[0].to], ['2026-03', '2026-04']);
});
test('급여 점검: 방문 일정에서 공휴일과 밤 시간, 가족요양 시간을 센다', () => {
  const e = A.extra([{ staffId: 'a', service: 'care', code: '120', date: '2026-01-01', from: '21:00' }, { staffId: 'a', service: 'family', code: '60', date: '2026-01-02', from: '09:00' }, { staffId: 'a', service: 'care', code: '60', date: '2026-01-05', from: '09:00', done: false }], (d) => d === '2026-01-01'); assert.deepEqual([e.a.off, e.a.night, e.a.kin], [2, 1, 1]); assert.deepEqual([[...e.a.offOn], [...e.a.svc], [...e.a.nightOn]], [['2026-01-01'], ['일반 방문요양'], ['2026-01-01']]);
});

/* 까닭 고르기 */
const X = () => A.row((() => { const x = good(); delete x.ded.고용보험; return x; })(), '2026-03'), ei = (l) => l.find((x) => x.item === '고용보험료');
test('급여 점검: 까닭을 고르면 확인할 것에서 빠지고, 확인 전으로 돌리면 다시 나온다', () => {
  let staff = [{ id: 's1', name: '윤새봄' }, { id: 's2' }]; const x = ei(X()); assert.equal(x.sure, false); const w = A.waysOf(A.settle([x], staff)[0]).map((r) => r[0]); assert.ok(w.includes('center') && w.includes('bad') && w.includes('etc'));
  const r = A.answer(staff, [x], 'center', '노무사 확인', '2026-12-31'); assert.equal(r.n, 1); staff = r.list; assert.equal(staff[1].payOk, undefined);
  const y = A.settle([x], staff)[0]; assert.ok(y.done); assert.equal(A.wayName(y), '센터가 대신 냈음'); assert.equal(y.ans.m, '노무사 확인'); assert.deepEqual([A.total([y]).ask, A.total([y]).no, A.total([y]).done], [0, 0, 1]);
  staff = A.answer(staff, [y], '', '', '').list; assert.equal(staff[0].payOk, undefined); assert.equal(A.settle([y], staff)[0].done, false); assert.equal(A.total(A.settle([y], staff)).ask, 1);
});
test('급여 점검: 잘못된 것이 맞다고 하면 더 준 돈에 들어가고, 급여 금액이 바뀌면 다시 묻는다', () => {
  const x = ei(X()), staff = A.answer([{ id: 's1' }], [x], 'bad', '', '2026-12-31').list, y = A.settle([x], staff)[0]; assert.ok(y.sure && !y.done && !y.first); assert.equal(A.total([y]).over, x.diff);
  assert.equal(A.settle([Object.assign({}, x, { paid: 5000 })], staff)[0].ans, undefined);
});
test('급여 점검: 처음부터 정해진 것도 뒤에 정산했다고 적으면 빠지고, 같은 까닭끼리 묶인다', () => {
  const g = good(); g.net -= 5000; const l = A.settle(A.row(g, '2026-03').concat(A.row(g, '2026-04')), []), k = A.kinds(l); assert.equal(k[0].list.length, 2); assert.deepEqual(A.waysOf(l[0]).map((r) => r[0]), ['later', 'asis', 'etc']);
  const s = A.answer([{ id: 's1' }], l, 'later', '', '2026-12-31').list; assert.equal(A.total(A.settle(l, s)).nu, 0);
});
test('급여 점검: 가족요양은 휴일·야간수당 점검에 나오지 않고, 일반 요양을 함께 했으면 그 시간만 센다', () => {
  const v = (clientId, staffId, service) => ({ clientId, staffId, service, code: '60', count: 20 }), p = (clientId, staffId, o) => Object.assign({ clientId, staffId, service: 'care', code: '60', date: '2026-01-01', from: '05:00' }, o);
  const d = { months: { '2025-12': { visits: [v('c4', 'mix', 'family')] }, '2026-01': { visits: [v('c1', 'fam', 'family'), v('c2', 'mix', 'family'), v('c3', 'mix', 'care')] } } };
  const e = A.extra([p('c1', 'fam'), p('c9', 'fam'), p('c2', 'mix'), p('c3', 'mix'), p('c4', 'mix')], (x) => x === '2026-01-01', A.kinOf(d, '2026-01'));
  assert.deepEqual(e.fam, { off: 0, night: 0, kin: 2 }); assert.deepEqual([e.mix.off, e.mix.night, e.mix.kin], [0, 1, 2], '그날 가족요양도 했으면 일반 요양의 휴일 시간도 빼고, 다른 날이면 센다');
  const e2 = A.extra([p('c2', 'mix', { date: '2026-01-02' }), p('c3', 'mix')], (x) => x === '2026-01-01', A.kinOf(d, '2026-01')); assert.equal(e2.mix.off, 1);
  assert.ok(!of(good(), '2026-03', e.fam).some((r) => /가산수당/.test(r[0]))); assert.ok(!of(good(), '2026-03', e.mix).some((r) => r[0] === '휴일 가산수당')); assert.ok(has(of(good(), '2026-03', e2.mix), '휴일 가산수당')); assert.ok(has(of(good(), '2026-03', e.mix), '야간 가산수당'));
});
test('급여 점검: 가족관계가 적힌 일정, 일반 요양과 섞인 짝, 청구가 없는 달도 가족요양을 가려낸다', () => {
  const v = (clientId, staffId, service, code) => ({ clientId, staffId, service, code, count: 20 }), p = (clientId, staffId, o) => Object.assign({ clientId, staffId, service: 'care', code: '60', date: '2026-01-02', from: '05:00' }, o);
  const d = { months: { '2025-11': { visits: [v('c4', 'd', 'family', '60'), v('c4', 'd', 'care', '180')] }, '2026-01': { visits: [v('c2', 'b', 'family', '60'), v('c2', 'b', 'care', '180')], plans: [p('c5', 'e', { kin: '자녀' })] } } }, k = A.kinOf(d, '2026-01');
  assert.ok(k(p('c1', 'a', { kin: '배우자' }), 'a')); assert.ok(k(p('c2', 'b'), 'b')); assert.ok(!k(p('c2', 'b', { code: '180' }), 'b')); assert.ok(k(p('c4', 'd'), 'd')); assert.ok(k(p('c5', 'e'), 'e')); assert.ok(!k(p('c6', 'f'), 'f'));
});
test('급여 점검: 가족목욕은 두 사람 모두 휴일·야간 시간에서 빠지고, 가족이 아닌 목욕은 그대로 센다', () => {
  const v = (clientId, staffId, service) => ({ clientId, staffId, service, code: '60', count: 20 }), b = (clientId, o) => Object.assign({ clientId, staffId: 'fam', staffId2: 'mate', service: 'bath', code: 'home', date: '2026-01-01', time: '05:00' }, o);
  const d = { months: { '2026-01': { visits: [v('c1', 'fam', 'family')] } } }, k = A.kinOf(d, '2026-01'), h = (x) => x === '2026-01-01';
  assert.deepEqual(A.extra([b('c1'), b('c2', { kin: '자녀' })], h, k), { fam: { off: 0, night: 0, kin: 0 }, mate: { off: 0, night: 0, kin: 0 } });
  const e = A.extra([b('c3', { staffId: 'x' })], h, k); assert.deepEqual([e.x.off, e.mate.off], [1, 1]);
});
test('급여 점검: 휴일 가산 까닭에 날짜와 급여 종류가 나온다', () => {
  const r = A.row(good(), '2026-03', { off: 5, offOn: new Set(['2026-03-02', '2026-03-01']), svc: new Set(['일반 방문요양']) }).find((x) => x.item === '휴일 가산수당'); assert.match(r.why, /^3월 1일, 2일에 일반 방문요양 5시간 일했습니다\(공휴일\)\. 가족요양·가족목욕은 뺀 시간입니다\./);
});
