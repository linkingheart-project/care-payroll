/* 배상책임보험 목록 */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
require(path.join(__dirname, '../assets/js/liab.js'));
const I = globalThis.LTC.liab;
test('보험회사 13곳, 상품 26줄이 있고 판매 기간이 맞다', () => {
  assert.equal(I.companies().length, 13); assert.equal(I.LIST.length, 26);
  I.LIST.forEach((x) => { assert.match(x[3], /^20\d\d-\d\d-\d\d$/); if (x[4]) assert.ok(x[4] > x[3]); });
});
test('회사를 고르면 그 회사 상품만, 상품을 고르면 그 특약만 나온다', () => {
  assert.equal(I.products('현대해상').length, 4); assert.deepEqual(I.products('KB손해보험').map((p) => p.name), ['전문직업인배상책임보험(II)']); assert.equal(I.riders('KB손해보험', '전문직업인배상책임보험(II)').length, 2);
  assert.deepEqual(I.riders('흥국화재', '요양보호사(재가급여서비스)배상책임보험'), [I.NONE]); assert.deepEqual(I.products('없는 회사'), []);
  assert.equal(I.products('한국사회복지공제회').find((p) => p.end).end, '2016-05-19');
});
test('목록에 없는 이름은 직접 입력한 것으로 본다', () => {
  assert.ok(I.known({})); assert.ok(I.known({ company: '흥국화재', product: '요양보호사(재가급여서비스)배상책임보험', rider: '' })); assert.ok(!I.known({ company: '가상보험', product: '가상상품' }));
});
