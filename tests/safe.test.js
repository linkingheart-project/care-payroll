/* 백업 파일: 잠근 것은 맞는 암호로만 열리고, 파일 안에 글이 그대로 보이지 않는다 */
const test = require('node:test'), assert = require('node:assert'), S = require('../assets/js/safe.js');
test('잠갔다가 같은 암호로 열면 그대로다', async () => {
  const t = JSON.stringify({ version: 2, staff: [{ name: '가상 직원' }], x: '가'.repeat(50000) }), u = await S.lock(t, '봄날의산책길은좋다'); assert.ok(S.locked(u)); assert.ok(!Buffer.from(u).includes(Buffer.from('가상 직원'))); assert.ok(u.length < 5000);
  assert.equal(await S.open(u, '봄날의산책길은좋다'), t); assert.equal(await S.open(u, '봄날의산책길은좋다'.normalize('NFD')), t); assert.equal(await S.open(u, '봄날의산책길은좋나'), null);
  const two = await S.lock(t, '봄날의산책길은좋다'); assert.notDeepEqual(two.slice(12, 60), u.slice(12, 60)); const bad = u.slice(); bad[bad.length - 1] ^= 1; assert.equal(await S.open(bad, '봄날의산책길은좋다'), null); const h = u.slice(); h[20] ^= 1; assert.equal(await S.open(h, '봄날의산책길은좋다'), null);
});
test('짧은 암호는 받지 않고, 예전 백업 파일은 잠근 것으로 보지 않는다', async () => { await assert.rejects(S.lock('{}', '1234567')); assert.equal(S.locked(new TextEncoder().encode(JSON.stringify({ version: 2, staff: [], clients: [], months: {}, org: {} }))), false); });
