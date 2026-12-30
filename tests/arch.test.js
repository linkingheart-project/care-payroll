/* 지난 달 자료 따로 보관하기: 저장 자료에는 빠지고, 화면에서는 그대로 읽힌다 */
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
['tax-table', 'rates', 'engine', 'arch'].forEach((f) => require(path.join(__dirname, '../assets/js', f + '.js')));
const L = globalThis.LTC, A = L.arch;

test('보관한 달의 방문은 저장 자료에 들어가지 않고, 고치면 다시 보관한다', () => {
  const data = { months: { '2024-05': { visits: [], plans: [{ id: 'a', clientId: 'c1', done: true }, { id: 'b', clientId: 'c1' }] } } };
  L.store = { data, save() {} }; A.attach(data); assert.equal(A.own('2024-05').length, 2);
  A.keepVisits('2024-05', data.months['2024-05'].plans).catch(() => 0);
  assert.equal(data.months['2024-05'].plans.length, 2); assert.equal(JSON.parse(JSON.stringify(data)).months['2024-05'].plans, undefined);
  assert.deepEqual([data.arch.visits['2024-05'].n, data.arch.visits['2024-05'].sum.c1], [2, [2, 1]]);
  const h = data.arch.visits['2024-05'].h; A.check(); assert.equal(data.arch.visits['2024-05'].h, h);
  data.months['2024-05'].plans.push({ id: 'c', clientId: 'c2' }); A.check(); assert.equal(data.arch.visits['2024-05'].n, 3); assert.notEqual(data.arch.visits['2024-05'].h, h);
  // 저장 자료를 새로 읽어도(다른 창에서 고친 뒤 합칠 때) 그대로 붙는다
  const again = JSON.parse(JSON.stringify(data)); L.store.data = again; A.attach(again); assert.equal(again.months['2024-05'].plans.length, 3); assert.equal(A.waiting('visits', '2024-05'), false);
});

test('아직 불러오지 못한 달에 새로 넣은 일정은 저장 자료에 적어 두었다가 이어 붙인다', () => {
  const data = { months: { '2024-06': { visits: [] } }, arch: { visits: { '2024-06': { n: 5, h: 'x' } } } }; L.store = { data, save() {} }; A.attach(data);
  assert.equal(A.waiting('visits', '2024-06'), true); data.months['2024-06'].plans.push({ id: 'z', clientId: 'c1' }); A.check();
  const next = JSON.parse(JSON.stringify(data)); assert.deepEqual(next.arch.visits['2024-06'].add.map((x) => x.id), ['z']);
});
