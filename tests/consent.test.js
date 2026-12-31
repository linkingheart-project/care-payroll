const test = require('node:test'), assert = require('node:assert/strict'), path = require('path');
globalThis.LTC = globalThis.LTC || {}; const C = require(path.join(__dirname, '../assets/js/consent.js')).consent;
test('동의서: 고른 답과 종이의 체크 칸이 서로 맞는다', () => {
  const pick = ['y', 'y', 'n', 'y', 'n']; assert.deepEqual(C.toOn('client', pick), [0, 2, 5, 6, 9]); assert.deepEqual(C.toPick('client', C.toOn('client', pick)), pick); assert.deepEqual(C.toPick('staff', []), ['', '', '', '']);
});
test('동의서: 설명과 서명을 따로 남기고, 빠진 것을 알려 준다', () => {
  const y = ['y', 'y', 'n', 'n', 'n'], ok = C.clean({ told: '2026-12-30', signed: '2026-12-31', heard: true, sgC: 'M1 1L2 2', how: '대면', name: '강보리' });
  assert.equal(C.bad('client', y, ok), ''); assert.match(C.bad('client', ['y', '', 'n', 'n', 'n'], ok), /민감정보/);
  assert.match(C.bad('client', y, C.clean({ signed: '2026-12-31', sgC: 'M1 1L2 2' })), /설명한 날/); assert.match(C.bad('client', y, C.clean({ told: '2026-12-30', heard: false, signed: '2026-12-31', sgC: 'M1 1L2 2' })), /설명을 들었습니다/);
  assert.match(C.bad('client', y, C.clean({ told: '2026-12-31', signed: '2026-12-30', sgC: 'M1 1L2 2' })), /늦습니다/); assert.match(C.bad('client', y, C.clean({ told: '2026-12-31', signed: '2026-12-31' })), /서명방법/);
  assert.equal(C.bad('client', y, C.clean({ told: '2026-12-30' })), '', '설명만 하고 서명은 나중에'); assert.equal(C.clean({ sgC: '<script>' }).sgC, undefined);
});
