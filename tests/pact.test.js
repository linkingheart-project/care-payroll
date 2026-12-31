'use strict';
const test = require('node:test'), assert = require('node:assert/strict'); require('../assets/js/pact.js'); const P = globalThis.LTC.pact, D = globalThis.LTC;
const c = { id: 'c1', name: '강보리', birth: '1940-01-02', guardian: '강자녀', certTo: '2027-09-12', routine: [{ service: 'family', days: [1, 3], time: '09:00' }, { service: 'bath', days: [2], time: '10:00' }], flow: { service: { date: '2026-01-05' } } };
test('새 계약은 수급자 정보와 인정 유효기간에서 채운다', () => {
  const d = P.draft(c, { org: { name: '예시센터' }, formDocs: [] }, '2026-01-02');
  assert.deepEqual(d.svc, ['care', 'bath']); assert.equal(d.date, '2026-01-02'); assert.equal(d.from, '2026-01-05'); assert.equal(d.to, '2027-09-12'); assert.equal(d.who.name, '강보리'); assert.equal(d.org.name, '예시센터'); assert.equal(d.signed, undefined); assert.equal(d.heard, false);
});
test('다시 쓰는 계약은 앞 계약이 끝난 다음 날부터', () => {
  const old = { id: 'w1', fid: P.FID, pid: 'c1', at: 'x', pact: P.clean({ svc: ['care'], date: '2025-01-01', from: '2025-01-01', to: '2026-12-31', calcDay: 5 }) }, d = P.draft(c, { formDocs: [old] }, '2026-12-20');
  assert.equal(d.from, '2027-01-01'); assert.equal(d.calcDay, 5); assert.equal(D.dayAfter('2024-02-28'), '2024-02-29');
});
test('지금 이용하는 계약을 고르고 다른 분의 계약은 섞지 않는다', () => {
  const mk = (id, pid, from, to) => ({ id, fid: P.FID, pid, at: from, pact: { date: from, from, to } }), data = { formDocs: [mk('a', 'c1', '2025-01-01', '2025-12-31'), mk('b', 'c1', '2026-01-01', '2026-12-31'), mk('z', 'c2', '2026-01-01', '2026-12-31'), { id: 'q', fid: 'c-other', pid: 'c1' }] };
  assert.equal(P.now(data, 'c1', '2025-06-01').id, 'a'); assert.equal(P.now(data, 'c1', '2026-06-01').id, 'b'); assert.equal(P.now(data, 'c1', '2028-01-01').id, 'b'); assert.equal(P.list(data, 'c1').length, 2); assert.equal(P.now(data, 'c9', '2026-06-01'), null);
});
test('설명과 서명은 따로 남고, 이상한 값은 버린다', () => {
  const p = P.clean({ told: '2026-01-02', heard: true, sgC: '<svg>', sgG: 'M1 2 L3 4', date: '어제', calcDay: 40, paper: true, how: '텔레파시', said: [1, 0, 1] });
  assert.equal(p.heard, true); assert.equal(p.signed, undefined); assert.equal(p.sgC, undefined); assert.equal(p.sgG, 'M1 2 L3 4'); assert.equal(p.date, undefined); assert.equal(p.calcDay, undefined); assert.equal(p.paper, undefined); assert.equal(p.how, undefined); assert.deepEqual(p.said, [1, 0, 1, 0, 0, 0, 0, 0]);
  assert.equal(P.signed(p), false); assert.deepEqual(P.lack(Object.assign(p, { signed: '2026-01-02' })), ['계약일', '계약 시작', '계약 끝', '부본 드린 날', '계약통보서 보낸 날']);
});
