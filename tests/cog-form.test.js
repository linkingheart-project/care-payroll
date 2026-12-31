/* 인지기능평가: 쓸 칸 고르기, 답 → 점수, 치매진단 자료의 유효기간, 빠진 것. 이름과 날짜는 지어낸 것이다 */
const test = require('node:test'), assert = require('node:assert'); globalThis.window = globalThis.window || globalThis;
require('../assets/js/form-kit.js'); require('../assets/js/form-specs.js'); require('../assets/js/cog-form.js'); const L = globalThis.LTC, K = L.formKit, S = K.SPECS.cog, C = L.cogForm, G = C.KEY, k = (re) => K.keyOf(S, re), N = K.rowsOf(S).filter((r) => r.type === 'n');
test('최고점을 모두 더하면 30점이고, 옛 기록의 이름표가 그대로다', () => {
  assert.equal(N.reduce((a, r) => a + r.max, 0), 30); assert.deepEqual([k(/^시간$/, 1), k(/^숫자 바로/), k(/^이해력$/)], ['0|지남력5점|시간', '0|주의력3점|숫자바로따라말하기', '0|언어기능4점|이해력']); assert.equal(N.find((r) => /^숫자 바로/.test(r.label)).max, 2); assert.equal(N.find((r) => /^거꾸로/.test(r.label)).max, 1);
  Object.keys(G).forEach((x) => assert.ok(G[x], x));
});
test('답에서 점수가 나온다', () => { const by = (re) => N.find((r) => re.test(r.label)).by; assert.equal(K.scoreBy(by(/^시간$/), [0, 2]), 2); assert.equal(K.scoreBy(by(/^기억회상/), [2, 2, 1, 0, '']), 5); assert.deepEqual([8, 9, 14, 15].map((n) => K.scoreBy(by(/^유창성$/), n)), [0, 1, 1, 2]); });
test('평가 방법에 맞는 칸만 남긴다', () => {
  const f = { [G.how]: 2, [G.tool]: 0, [k(/^시간$/)]: 4, [`${k(/^시간$/)}:ok`]: [0, 1, 2, 3], [G.paper]: [0], [G.from]: '2027-05-01', [G.to]: '2027-12-25', [G.pic]: 'M1 1L2 2' }, t = C.tidy(f);
  assert.deepEqual(Object.keys(t).sort(), [G.how, G.paper, G.from, G.to].sort()); assert.deepEqual(C.tidy({ [G.how]: 0, [G.tool]: 1, [k(/^시간$/)]: 4, [G.pic]: 'M1 1L2 2' }), { [G.how]: 0, [G.tool]: 1, [G.pic]: 'M1 1L2 2' });
});
test('치매진단 자료는 유효기간이 걸친 반기를 모두 채운다', () => {
  const r = { type: 'cog', date: '2027-05-02', form: { [G.how]: 2, [G.from]: '2027-05-01', [G.to]: '2027-12-25' } }; assert.ok(C.inside(r, '2027-01-01', '2027-06-30') && C.inside(r, '2027-07-01', '2027-12-31')); assert.ok(!C.inside(r, '2028-01-01', '2028-06-30'));
  assert.ok(!C.inside({ type: 'cog', date: '2027-05-02', form: { [G.how]: 0 } }, '2027-07-01', '2027-12-31')); assert.ok(!C.inside({ type: 'fall', date: '2027-05-02' }, '2027-07-01', '2027-12-31'));
});
test('평가 전에 채울 것을 알려 준다', () => {
  const full = Object.fromEntries(N.map((r) => [r.key, r.max])), r = { type: 'cog', date: '2027-03-02', staffId: 's1', score: 30, result: '정상', form: Object.assign({ [G.how]: 0, [G.tool]: 0, [G.meet]: 0, [G.pic]: 'M1 1L2 2' }, full) };
  assert.deepEqual(C.lack(r, {}), []); assert.match(C.lack(Object.assign({}, r, { form: Object.assign({}, r.form, { [G.pic]: '' }) }), {}).join(), /그림/); assert.deepEqual(C.lack(Object.assign({}, r, { form: Object.assign({}, r.form, { [G.pic]: '' }) }), { files: 1 }), []);
  assert.match(C.lack(r, { start: '2027-03-01' }).join(), /급여 시작일/); assert.deepEqual(C.lack(r, { start: '2027-03-01', prev: {} }), []); assert.deepEqual(C.domains(r.form).map((d) => [d.name, d.max]), [['지남력', 5], ['주의력', 3], ['시공간기능', 2], ['집행기능', 6], ['기억력', 10], ['언어기능', 4]]);
  assert.equal(C.over({ [k(/^이해력$/)]: 2 }).label, '이해력');
});
