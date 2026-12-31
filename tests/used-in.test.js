/* 그달에 이용한 분. 이름은 모두 지어낸 것이다 */
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
require(path.join(__dirname, '../assets/js/client-flow.js'));
const F = globalThis.LTC.clientFlow, c = (id, s, e, o) => Object.assign({ id, flow: Object.assign({}, s && { service: { date: s } }, e && { end: { date: e } }) }, o);
const data = { months: { '2023-02': { visits: [{ clientId: 'old' }] }, '2026-12': { plans: [{ clientId: 'plan' }] } }, clients: [
  c('was', '2022-11-01', '2023-02-01'), c('gone', '2022-11-01', '2023-01-31'), c('mid', '2023-02-28'), c('later', '2023-03-01'), c('now', '2025-01-01'), c('next', '2027-01-04'),
  c('old'), c('blank'), c('plan', '2027-02-01'), { id: 'talk', flow: { consult: { date: '2026-12-01' } } }, { id: 'sign', flow: { contract: { date: '2026-12-10' } } }, c('back', '2026-05-01', '', { past: [{ from: '2023-01-01', to: '2023-02-10' }] })] };
const ids = (ym, o) => data.clients.filter(F.usedIn(data, ym, Object.assign({ today: '2026-12-31' }, o))).map((x) => x.id);
test('지난달은 그달에 이용한 분만: 나중에 시작한 분과 전에 끝난 분은 빼고, 다시 이용한 분의 지난 기간은 넣는다', () => {
  assert.deepEqual(ids('2023-02'), ['was', 'mid', 'old', 'back']); assert.deepEqual(ids('2023-02', { ahead: true }), ids('2023-02')); assert.deepEqual(ids('2022-10'), []);
});
test('이번 달: 날짜 없는 분은 이용 중, 상담만 한 분은 빼고, 곧 시작할 분은 ahead일 때만', () => {
  assert.deepEqual(ids('2026-12'), ['mid', 'later', 'now', 'old', 'blank', 'plan', 'sign', 'back']); assert.deepEqual(ids('2026-12', { ahead: true }).filter((x) => !ids('2026-12').includes(x)), ['next']);
  assert.equal(F.startsAfter(data.clients[5], '2026-12'), '2027-01-04'); assert.equal(F.startsAfter(data.clients[4], '2026-12'), '');
});
test('그달에 일한 직원', () => { assert.deepEqual([{}, { join: '2023-03-02' }, { join: '2023-02-28' }, { leave: '2023-01-31' }, { leave: '2023-02-01' }].map((s) => F.workedIn(s, '2023-02')), [true, false, true, false, true]); });
test('인정번호가 같은 빈 등록은 이용하는 분으로 세지 않는다', () => {
  const F = globalThis.LTC.clientFlow, a = { id: 'a', name: '가람', no: 'L1', flow: { service: { date: '2025-01-01' }, end: { date: '2026-04-22' } } }, b = { id: 'b', name: '가람 (5등급)', no: 'L1' }, c = { id: 'c', name: '나래', no: 'L2' };
  const on = F.usedIn({ clients: [a, b, c], months: {} }, '2027-01', { today: '2026-12-31', ahead: true }); assert.equal(on(b), false); assert.equal(on(a), false);
  assert.equal(on(c), F.usedIn({ clients: [c], months: {} }, '2027-01', { today: '2026-12-31', ahead: true })(c));
});
