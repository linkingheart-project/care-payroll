const test = require('node:test'), assert = require('node:assert/strict');
require('../assets/js/client-flow.js'); require('../assets/js/care-notes.js'); require('../assets/js/docs.js'); require('../assets/js/board.js'); require('../assets/js/weekly.js');
const { clientFlow: F, notes: N, board: B, weekly: W } = global.LTC || window.LTC;
const c = () => ({ id: 'c1', name: '가상', flow: { service: { date: '2026-01-05' }, holds: [{ from: '2026-03-10', to: '2026-05-04', why: '장기입원' }], hold: { date: '2026-08-20', why: '수급자(보호자) 요청' } } });
test('보류한 날: 재개일부터는 보류가 아니다', () => {
  assert.equal(F.holdOn(c(), '2026-03-09'), null); assert.equal(F.holdOn(c(), '2026-03-10').why, '장기입원'); assert.equal(F.holdOn(c(), '2026-05-03').why, '장기입원'); assert.equal(F.holdOn(c(), '2026-05-04'), null); assert.ok(F.holdOn(c(), '2027-01-01'));
  assert.equal(F.holdAll(c(), '2026-04-01', '2026-04-31'), true); assert.equal(F.holdAll(c(), '2026-05-01', '2026-05-31'), false); assert.equal(F.holdPart(c(), '2026-05-01', '2026-05-31'), true); assert.equal(F.holdPart(c(), '2026-06-01', '2026-06-31'), false);
});
test('달 내내 보류하면 그달 기록은 안 써도 되고, 하루라도 이용하면 쓴다', () => {
  assert.equal(N.freeOf(c(), 'duty', '2026-04-01', '2026-04-30'), '보류 중'); assert.equal(N.freeOf(c(), 'consult', '2026-04-01', '2026-04-30'), '보류 중'); assert.equal(N.freeOf(c(), 'duty', '2026-03-01', '2026-03-31'), ''); assert.equal(N.freeOf(c(), 'fall', '2026-01-01', '2026-06-30'), ''); assert.equal(N.lastDuty(c(), '2026-03-01', '2026-03-31'), true);
  const used = (ym) => F.usedIn({ clients: [c()], months: {} }, ym, { today: '2026-09-10' })(c()); assert.equal(used('2026-04'), false); assert.equal(used('2026-05'), true); assert.equal(used('2026-09'), false);
  assert.equal(W.targets([c()], '2026-04-06').length, 0); assert.equal(W.targets([c()], '2026-05-04').length, 1);
});
test('상태와 다시 이용', () => {
  assert.equal(B.stageOf(c(), { months: {} }, '2026-08-19'), '이용 중'); assert.equal(B.stageOf(c(), { months: {} }, '2026-08-20'), '보류');
  const x = c(); x.flow = F.resume(x.flow, '2026-09-01'); assert.equal(x.flow.hold, undefined); assert.equal(x.flow.holds.length, 2); assert.equal(B.stageOf(x, { months: {} }, '2026-09-01'), '이용 중');
  x.flow = Object.assign({}, x.flow, { hold: { date: '2026-10-01', why: '장기입원' }, end: { date: '2026-10-20' } }); assert.match(B.stageOf(x, { months: {} }, '2026-11-01'), /종결/);
});
test('맞지 않는 보류 날짜는 까닭을 알린다', () => {
  assert.match(F.holdBad(c(), -1, { from: '2026-01-01', to: '' }), /급여 시작일/); assert.match(F.holdBad(c(), -1, { from: '2026-04-01', to: '' }), /겹칩니다/); assert.match(F.holdBad(c(), -1, { from: '2026-08-20', to: '2026-08-20' }), /재개일/); assert.equal(F.holdBad(c(), -1, { from: '2026-08-20', to: '2026-09-01' }), ''); assert.match(F.holdBad(c(), 0, { from: '2026-03-10', to: '2026-09-01' }), /겹칩니다/);
});
