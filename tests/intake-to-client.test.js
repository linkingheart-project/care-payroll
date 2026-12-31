/* 초기상담 → 수급자 기본정보. 이름과 번호는 지어낸 것이다 */
const test = require('node:test'), assert = require('node:assert');
globalThis.window = globalThis.window || globalThis; require('../assets/js/client-flow.js'); const F = globalThis.LTC.clientFlow;
test('상담에 적은 이름, 등급, 보호자, 연락처, 상담한 날이 기본정보로 넘어간다', () => {
  const c = F.fromIntake({ id: 'i1', name: '강보리', grade: '3', guardian: '나들꽃', guardianRel: '자녀', guardianTel: '010-0000-0000', date: '2026-12-30', staffId: 's1' }, 'c9', [{ id: 's1', job: 'social' }]);
  assert.deepEqual([c.id, c.name, c.grade, c.guardian, c.guardianRel, c.guardianTel, c.flow.consult.date, c.keeper], ['c9', '강보리', '3', '나들꽃', '자녀', '010-0000-0000', '2026-12-30', 's1']);
  assert.equal(F.fromIntake({ name: '배수수', date: '2026-12-30', staffId: 's2' }, 'c8', [{ id: 's2', job: 'care' }]).keeper, undefined);
});
test('본인이 문의했으면 보호자가 아니라 본인 연락처로 넣는다', () => { const c = F.fromIntake({ name: '강보리', guardian: '강보리', guardianRel: '본인', guardianTel: '010-0000-0000', date: '2026-12-30' }, 'c9', []); assert.deepEqual([c.tel, c.guardian, c.guardianRel, c.guardianTel], ['010-0000-0000', '', '', '']); });
