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
  const e = A.extra([{ staffId: 'a', service: 'care', code: '120', date: '2026-01-01', from: '21:00' }, { staffId: 'a', service: 'family', code: '60', date: '2026-01-02', from: '09:00' }, { staffId: 'a', service: 'care', code: '60', date: '2026-01-05', from: '09:00', done: false }], (d) => d === '2026-01-01'); assert.deepEqual(e.a, { off: 2, night: 1, kin: 1 });
});
