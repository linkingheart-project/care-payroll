/* 급여개시·종료 때 쓰지 않아도 되는 기록. 이름은 모두 지어낸 것이다 */
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
['tax-table', 'rates', 'engine', 'client-flow', 'staff-flow', 'schedule', 'docs', 'weekly', 'care-notes', 'board'].forEach((f) => require(path.join(__dirname, '../assets/js', f + '.js')));
const N = globalThis.LTC.notes, B = globalThis.LTC.board, c = (s, e) => ({ id: 'c', name: '강보리', flow: Object.assign({ service: { date: s } }, e ? { end: { date: e } } : {}) });
const H1 = ['2026-01-01', '2026-06-30'], H2 = ['2026-07-01', '2026-12-31'], Y = ['2026-01-01', '2026-12-31'];

test('수급자: 종료한 달·반기·해는 안 써도 되고, 급여개시한 반기의 결과평가도 뺀다', () => {
  const x = c('2025-03-02', '2026-08-14');
  assert.equal(N.freeOf(x, 'consult', '2026-08-01', '2026-08-31'), '종료한 달'); assert.equal(N.freeOf(x, 'consult', '2026-07-01', '2026-07-31'), '');
  assert.deepEqual(['fall', 'sore', 'cog', 'review'].map((t) => N.freeOf(x, t, ...H2)), Array(4).fill('종료한 반기')); assert.equal(N.freeOf(x, 'fall', ...H1), '');
  assert.deepEqual(['need', 'plan', 'act'].map((t) => N.freeOf(x, t, ...Y)), Array(3).fill('종료한 해'));
  assert.equal(N.freeOf(x, 'duty', '2026-08-01', '2026-08-31'), '', '업무수행일지는 사유라도 적는다'); assert.equal(N.lastDuty(x, '2026-08-01', '2026-08-31'), true);
  assert.equal(N.freeOf(c('2026-08-03'), 'review', ...H2), '급여개시한 반기'); assert.equal(N.freeOf(c('2026-08-03'), 'fall', ...H2), '', '위험도는 급여개시일까지 해야 한다');
  assert.equal(N.freeOf(c('2026-08-03', '2026-10-01'), 'plan', ...Y), '', '시작하면서 쓰는 계획은 빼지 않는다');
});
test('수급자: 2025년 결과평가는 12월 개시만, 상담 결과 반영은 12월 개시만 예외', () => {
  assert.equal(N.freeOf(c('2025-09-01'), 'review', '2025-07-01', '2025-12-31'), ''); assert.equal(N.freeOf(c('2025-12-03'), 'review', '2025-07-01', '2025-12-31'), '급여개시한 반기');
  assert.equal(N.freeOf(c('2026-12-02'), 'act', ...Y), '12월 급여개시'); assert.equal(N.freeOf(c('2026-11-02'), 'act', ...Y), '');
  assert.equal(N.noReview(c('2026-02-01', '2026-09-01')), true); assert.equal(N.noReview(c('2025-08-01', '2026-09-01')), false);
});
test('직원: 입사한 분기의 상담, 퇴사한 기간의 교육, 11월 이후 입사의 보수교육', () => {
  const Q = B.quarters('2026'), s = { id: 's', job: 'caregiver', birth: '1970-01-01', join: '2026-02-10', leave: '2026-08-20' };
  assert.deepEqual(Q.map((q) => N.freeStaff(s, 'talk', q[0], q[1])), ['입사한 분기', '', '퇴사한 분기', '']); assert.deepEqual(Q.map((q) => B.talkDue(s, q, '2026-12-31')), [false, true, false, false]);
  assert.equal(N.freeStaff(s, '노인인권', ...H2), '퇴사한 반기'); assert.equal(N.freeStaff(s, '노인인권', ...H1), ''); assert.equal(N.freeStaff(s, 'health', ...Y), '', '입사한 해의 검진은 근무 시작 전에 낸다');
  const nov = { id: 'n', job: 'caregiver', birth: '1970-01-01', join: '2026-11-03' }; assert.equal(B.bosuDue(nov, '2026', {}), false); assert.equal(B.bosuDue(Object.assign({ past: [{ join: '2025-01-01', leave: '2026-07-31' }] }, nov), '2026', {}), true, '같은 해 다시 들어온 직원은 대상');
});
test('전체 현황: 안 써도 되는 칸은 대상 수에서 빠지고, 눌러서 쓸 수는 있다', () => {
  const d = { clients: [c('2025-03-02', '2026-08-14')], staff: [], notes: [], months: {}, meetings: [] }, o = { today: '2026-12-31', ym: '2026-12', all: true, byYear: true }, k = (g) => B.build(g, d, o).rows[0].cells;
  assert.deepEqual(k('c-review').slice(0, 2).map((x) => x.t), ['미작성', '안 써도 됨']); assert.equal(k('c-review')[1].n.type, 'review'); assert.equal(k('c-review')[1].k, 'na');
  assert.deepEqual([6, 7, 8].map((i) => k('c-consult')[i].t), ['미작성', '안 써도 됨', '종결 후']); assert.equal(k('c-duty')[7].s, '못 갔으면 사유만');
});
test('급여개시 앞 달과 해지 뒤 달은 못 쓰고, 안 써도 되는 달은 쓸 수 있다', () => {
  const x = c('2026-03-20', '2026-08-14'); x.flow.contract = { date: '2026-02-26' };
  assert.match(N.blockOf(x, 'duty', '2026-02-28'), /3월부터/); assert.equal(N.blockOf(x, 'duty', '2026-03-02'), ''); assert.equal(N.blockOf(x, 'consult', '2026-08-31'), ''); assert.match(N.blockOf(x, 'consult', '2026-09-01'), /8월까지/);
  assert.equal(N.blockOf(x, 'need', '2026-02-27'), '', '욕구사정은 계약한 달부터'); assert.match(N.blockOf(x, 'need', '2026-01-31'), /2월부터/); assert.match(N.blockOf(x, 'plan', '2026-09-01'), /8월까지/);
  assert.equal(N.blockOf(x, 'due', '2026-10-01'), '', '미납 관리는 해지 뒤에도 쓴다'); assert.equal(N.blockOf({ flow: { contract: { date: '2026-05-01' } } }, 'consult', '2026-04-01'), '', '급여개시일이 없으면 막지 않는다');
  x.past = [{ from: '2025-01-02', to: '2025-06-30' }]; assert.equal(N.blockOf(x, 'duty', '2025-06-10'), ''); assert.notEqual(N.blockOf(x, 'duty', '2025-07-01'), '');
});
