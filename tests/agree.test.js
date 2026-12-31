const test = require('node:test'), assert = require('node:assert/strict'), path = require('path');
require(path.join(__dirname, '../assets/js/care-notes.js')); const { agree: A, notes: N } = globalThis.LTC, S = 'M1 1L2 2', put = (r) => N.put([], Object.assign({ clientId: 'c1', date: '2026-12-01' }, r), () => 'n1').rec;
test('설명한 날과 서명한 날을 따로 남긴다', () => {
  const a = put({ type: 'plan', kind: '방문요양', ag: { how: '대면', told: '2026-12-01', by: 's1', heard: true } }); assert.equal(a.told, undefined); assert.equal(A.next(a), '서명'); assert.equal(A.next({ type: 'plan' }), '설명');
  const b = put({ type: 'plan', kind: '방문요양', ag: { how: '대면', told: '2026-12-01', signed: '2026-12-03', sg: S } }); assert.deepEqual([b.told, A.next(b), A.bad(b.ag, b)], ['2026-12-03', '', '']);
});
test('비대면은 전문을 보내고 전화로 설명해야 끝난다', () => {
  const a = put({ type: 'plan', kind: '방문요양', ag: { how: '비대면', mail: '2026-12-01', mailHow: '우편' } }); assert.deepEqual([a.told, A.next(a)], [undefined, '전화 설명']);
  const b = put({ type: 'plan', kind: '방문요양', ag: { how: '비대면', mail: '2026-12-01', call: '2026-12-02' } }); assert.deepEqual([b.told, A.next(b)], ['2026-12-02', '']); assert.match(A.bad({ how: '비대면', mail: '2026-12-05', call: '2026-12-02' }, b), /늦습니다/);
});
test('설명을 들었다는 체크 없이는 서명을 저장하지 않는다', () => {
  const r = { type: 'plan' }, c = (x) => A.bad(A.clean(x, r), r); assert.match(c({ told: '2026-12-01', heard: false, signed: '2026-12-01', sg: S }), /체크한 뒤/); assert.match(c({ signed: '2026-12-01', sg: S }), /설명한 날/); assert.match(c({ told: '2026-12-01', signed: '2026-12-01' }), /서명방법/); assert.match(c({ told: '2026-12-02', signed: '2026-12-01', paper: true }), /늦습니다/); assert.equal(c({ told: '2026-12-01', signed: '2026-12-01', paper: true }), '');
});
test('옛 기록은 두 날을 같은 날로 읽고, 고쳐 저장해도 날짜가 남는다', () => {
  const o = { type: 'plan', told: '2026-05-01' }; assert.equal(A.next(o), ''); const b = put({ type: 'plan', kind: '방문요양', ag: A.get(o) }); assert.equal(b.told, '2026-05-01'); assert.equal(put({ type: 'plan', kind: '방문요양', told: '2026-05-01' }).told, '2026-05-01');
});
test('안내사항은 8가지를 하나씩, 직원교육은 받은 분의 서명을', () => {
  assert.equal(A.ITEMS['수급자 안전관리 자료'].length, 8); const g = put({ type: 'guide', kind: '수급자 안전관리 자료', ag: { told: '2026-12-01', items: ['낙상 예방', '없는 것'], signed: '2026-12-01', sg: S } }); assert.deepEqual(g.ag.items, ['낙상 예방']); assert.match(A.bad(A.clean({ told: '2026-12-01', signed: '2026-12-01', sg: S }, g), g), /설명한 것/);
  const e = put({ type: 'edu', kind: '노인인권', ag: { told: '2026-12-01', signed: '2026-12-01', sg: S, know: '2026-12-09', mail: '2026-12-01' } }); assert.deepEqual([e.ag.know, e.ag.mail], ['2026-12-09', undefined]); assert.ok(A.rows(e).some((x) => x[0] === '아는지 확인한 날')); assert.equal(put({ type: 'guide', kind: '직원인권 보호지침', ag: { by: 's1', to: '가' } }).ag, undefined);
});
