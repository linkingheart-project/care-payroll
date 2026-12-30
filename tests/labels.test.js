/* 라벨지. 이름과 주소는 모두 지어낸 것이다 */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
require(path.join(__dirname, '../assets/js/labels.js'));
const L = globalThis.LTC.labels, items = (n) => Array.from({ length: n }, (_, i) => ({ lines: [['n', `가상${i}`]] })), cells = (h) => (h.match(/<div class="lab( small)?">/g) || []).length;

test('라벨 용지는 모두 A4 안에 들어간다', () => {
  Object.entries(L.SIZES).forEach(([k, s]) => { assert.equal(s.c * s.r, Number(k)); assert.ok(s.c * s.w + (s.c - 1) * s.x <= 210 && s.r * s.h <= 297, k); });
});
test('쓴 칸은 비우고, 넘치면 다음 장으로', () => {
  assert.deepEqual(L.pages(items(17), '16', 0).map(cells), [16, 1]); assert.deepEqual(L.pages(items(15), '16', 3).map(cells), [16, 2]);
  assert.match(L.pages(items(1), '16', 2)[0], /<div class="lab"><\/div><div class="lab"><\/div><div class="lab"><p/); assert.deepEqual(L.pages([], '16', 3), []);
});
test('받는 분: 보호자가 있으면 보호자, 없으면 본인. 글은 안전하게 바꾼다', () => {
  assert.equal(L.address({ name: '가온', guardian: '나래', guardianRel: '딸', addr: '가상시 1' })[1][1], '나래 (가온 님 딸) 귀하'); assert.equal(L.address({ name: '가온' })[1][1], '가온 귀하');
  assert.ok(L.pages([{ lines: [['n', '<b>']] }], '8', 0)[0].includes('&lt;b&gt;'));
});
