/* 사람을 고르는 목록상자 알아보기. 이름은 모두 지어낸 것이다 */
const test = require('node:test'), assert = require('node:assert');
globalThis.window = globalThis; globalThis.LTC = Object.assign(globalThis.LTC || {}, { ui: { esc: String, has: () => true }, store: { data: {} } }); require('../assets/js/pickfind.js');
const K = globalThis.LTC.pickFind.kindOf, o = (value, text) => ({ value, text }), D = { staff: [{ id: 's1', name: '나들꽃' }, { id: 's2', name: '고사리' }], clients: [{ id: 'c1', name: '강보리' }, { id: 'c2', name: '배수수' }] };
test('직원 번호나 이름이 든 목록상자는 직원으로, 수급자가 든 것은 수급자로 본다', () => {
  assert.equal(K([o('', '고르기'), o('s1', '나들꽃'), o('s2', '고사리')], D), 'staff'); assert.equal(K([o('', '전체'), o('나들꽃', '나들꽃')], D), 'staff'); assert.equal(K([o('c1', '강보리 (3등급)'), o('c2', '배수수')], D), 'client');
});
test('등급이나 급여 종류처럼 사람이 아닌 목록상자는 그대로 둔다', () => { assert.equal(K([o('', '고르기'), o('3', '3등급')], D), ''); assert.equal(K([o('', '고르기')], D), ''); assert.equal(K([o('all', '모두'), o('x', '기타'), o('s1', '나들꽃')], D), ''); });
