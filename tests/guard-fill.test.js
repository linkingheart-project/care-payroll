const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
['tax-table.js', 'rates.js', 'engine.js', 'client-flow.js'].forEach((f) => require(path.join(__dirname, '..', 'assets', 'js', f)));
const F = globalThis.LTC.clientFlow, v = (clientId, service, staffId, count) => ({ clientId, service, staffId, count });
const data = () => ({ staff: [{ id: 's1', name: '가나', phone: '010-0000-0001' }, { id: 's2', name: '다라', slipPhone: '010-0000-0002' }, { id: 's3', name: '마바' }],
  clients: [{ id: 'a', name: '하나', fam: { rel: '자녀' } }, { id: 'b', name: '두리', guardian: '직접적음' }, { id: 'c', name: '세찬' }, { id: 'd', name: '네온' }, { id: 'e', name: '' }, { id: 'f', name: '여섯' }],
  months: { '2026-10': { visits: [v('a', 'family', 's1', 20), v('d', 'family', 's1', 20)] }, '2026-11': { visits: [v('a', 'family', 's2', 18), v('a', 'family', 's1', 2), v('b', 'family', 's1', 20), v('c', 'care', 's3', 20), v('d', 'care', 's3', 20), v('e', 'family', 's1', 3)] }, '2026-12': { plans: [{ clientId: 'f', service: 'family', staffId: 's3' }] } } });
test('보호자가 빈 가족요양 수급자만 마지막 달의 가족요양 직원으로 채운다', () => {
  const d = data(), of = (id) => d.clients.find((c) => c.id === id); assert.equal(F.guardFill(d), 2); assert.deepEqual([of('a').guardian, of('a').guardianBy, of('a').guardianTel, of('a').guardianRel], ['다라', 's2', '010-0000-0002', '자녀']);
  assert.equal(of('b').guardian, '직접적음'); assert.equal(of('c').guardian, undefined); assert.equal(of('d').guardian, undefined, '지금은 일반요양'); assert.equal(of('e').guardian, undefined); assert.equal(of('f').guardian, '마바'); assert.equal(F.guardFill(d), 0, '두 번 해도 그대로');
});
test('저절로 넣은 분은 담당이 바뀌면 따라가고, 직접 적은 연락처는 둔다', () => {
  const d = data(), a = d.clients[0]; F.guardFill(d); d.months['2026-12'].visits = [v('a', 'family', 's1', 20)]; assert.equal(F.guardFill(d), 1); assert.deepEqual([a.guardian, a.guardianTel], ['가나', '010-0000-0001']);
  a.guardianTel = '010-9999-0000'; d.months['2026-12'].visits = [v('a', 'family', 's2', 20)]; F.guardFill(d); assert.deepEqual([a.guardian, a.guardianTel], ['다라', '010-9999-0000']);
});
