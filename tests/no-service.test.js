/* 계약 중이어도 그달에 이용한 서비스가 없던 분은 업무수행일지·상담일지·상태변화 기록의 대상이 아니다. 이름은 모두 지어낸 것이다 */
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
['tax-table', 'rates', 'engine', 'client-flow', 'staff-flow', 'schedule', 'docs', 'weekly', 'care-notes', 'board'].forEach((f) => require(path.join(__dirname, '../assets/js', f + '.js')));
const { notes: N, board: B, clientFlow: F, weekly: W } = globalThis.LTC;
const c = (id, name) => ({ id, name, flow: { service: { date: '2025-01-02' } } }), a = c('a', '강보리'), b = c('b', '노을빛'), d = c('d', '문가온');
const v = (id, count) => ({ clientId: id, service: 'care', count: count === undefined ? 20 : count }), mk = (months) => ({ clients: [a, b, d], staff: [], notes: [], months }), M = ['2026-05-01', '2026-05-31'];

test('그달 방문이 없으면 일지와 상담은 빼고, 있으면 그대로 둔다', () => {
  const x = mk({ '2026-05': { visits: [v('a'), v('d')] } });
  assert.equal(N.freeOf(b, 'duty', ...M, x), '서비스 없음'); assert.equal(N.freeOf(b, 'consult', ...M, x), '서비스 없음');
  assert.equal(N.freeOf(a, 'duty', ...M, x), ''); assert.equal(N.freeOf(b, 'fall', ...M, x), '', '위험도는 그대로');
  const r = (id) => { const g = B.build('c-duty', x, { today: '2026-12-31', ym: '2026-12' }); return g.rows.find((q) => q.id === id).cells[4]; };
  assert.equal(r('b').t, N.SKIP); assert.equal(r('b').s, '서비스 없음'); assert.equal(r('a').k, 'miss');
  assert.equal(B.build('c-consult', x, { today: '2026-12-31', ym: '2026-12' }).count[4].target, 2, '세는 수에서도 뺀다');
});
test('횟수가 0이면 이용하지 않은 것, 한 것으로 적은 일정은 이용한 것', () => {
  const x = mk({ '2026-05': { visits: [v('a'), v('d'), v('b', 0)] } }); assert.equal(F.noService(x, b, ...M), true);
  x.months['2026-05'].plans = [{ clientId: 'b', done: true, date: '2026-05-04' }]; assert.equal(F.noService(mk(x.months), b, ...M), false);
});
test('실적이 없거나 덜 올린 달, 끝나지 않은 달은 없다고 보지 않는다', () => {
  assert.equal(F.noService(mk({}), b, ...M), false); assert.equal(F.noService(mk({ '2026-05': { visits: [v('a')] } }), b, ...M), false);
  assert.equal(F.noService(mk({ '2099-05': { visits: [v('a'), v('d')] } }), b, '2099-05-01', '2099-05-31'), false);
});
test('상태변화 기록: 두 달에 걸친 주는 한 달이라도 이용했으면 대상', () => {
  const x = mk({ '2026-05': { visits: [v('a'), v('d')] }, '2026-06': { visits: [v('a'), v('b')] } });
  assert.deepEqual(W.targets([a, b], '2026-05-11', x).map((q) => q.id), ['a']); assert.equal(W.targets([b], '2026-06-29', x).length, 1, '아직 자료가 없는 7월에 걸친 주'); assert.equal(W.targets([b], '2026-05-11').length, 1);
});
