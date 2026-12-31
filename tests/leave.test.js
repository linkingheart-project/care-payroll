/* 연차: 입사일 기준 발생·사용·남은 날, 적용되지 않는 경우, 휴가 중 남은 방문 */
const test = require('node:test'), assert = require('node:assert');
['tax-table', 'rates', 'engine', 'client-flow', 'staff-flow', 'docs', 'care-notes', 'leave', 'board', 'papers'].forEach((f) => require(`../assets/js/${f}.js`)); const L = globalThis.LTC;
const V = L.leave, N = L.notes, T = '2026-12-30';
const g = (join, at) => { const p = V.periodOf(join, at || T); return p && [p.n, p.grant, p.from, p.to]; };
const rec = (o) => N.clean(Object.assign({ id: 'r', type: 'leave', clientId: 'a', kind: '연차', date: '2026-12-31' }, o));
const who = (o) => Object.assign({ id: 'a', name: '정다온', job: 'social', join: '2023-03-02', payType: 'monthly', monthly: 2500000 }, o), data = (o) => Object.assign({ org: {}, staff: [who()], clients: [], notes: [], snotes: [], months: {} }, o);
test('발생: 1년 전에는 달마다 1일(최대 11일), 1년 15일, 3년 16일, 최대 25일', () => {
  assert.deepEqual(g('2026-12-01'), [0, 0, '2026-12-01', '2027-12-01']); assert.deepEqual(g('2026-11-30'), [0, 1, '2026-11-30', '2027-11-30']);
  assert.deepEqual(g('2025-12-31'), [0, 11, '2025-12-31', '2026-12-31']); assert.deepEqual(g('2025-12-30'), [1, 15, '2026-12-30', '2027-12-30']);
  assert.equal(g('2024-12-30')[1], 15); assert.equal(g('2023-12-30')[1], 16); assert.equal(g('2021-12-30')[1], 17); assert.equal(g('2005-12-30')[1], 25); assert.equal(g('1990-01-01')[1], 25);
  assert.equal(g('2027-01-02'), null); assert.equal(g(''), null); assert.equal(g('2026-01-31', '2026-02-27')[1], 0); assert.equal(g('2026-01-31', '2026-02-28')[1], 1); assert.deepEqual(g('2024-02-29', '2025-02-28'), [1, 15, '2025-02-28', '2026-02-28']);
});
test('쓴 날: 반차 0.5일, 여러 날은 토·일요일 빼고, 병가와 유급휴일 대체는 빼지 않음, 지난 기간에 쓴 것은 세지 않음', () => {
  assert.equal(V.daysOf(rec({ kind: '반차' })), 0.5); assert.equal(V.daysOf(rec({ date: '2026-12-24', x: { to: '2026-12-29' } })), 4); assert.equal(V.daysOf(rec({ date: '2026-12-27' })), 1); assert.equal(V.daysOf(rec({ x: { days: '3', to: '2027-01-20' } })), 3);
  const D = data({ snotes: [rec({}), rec({ kind: '반차', date: '2026-10-02' }), rec({ kind: '병가', date: '2026-10-05' }), rec({ kind: '유급휴일 대체', date: '2026-10-06' }), rec({ date: '2026-03-01' })] }), r = V.of(D.staff[0], D, T);
  assert.deepEqual([r.grant, r.used, r.left, r.period.to, r.why], [16, 1.5, 14.5, '2027-03-02', '']); assert.equal(r.last.date, '2026-10-06');
});
test('적용되지 않는 경우와 직접 고친 날수', () => {
  const D = data(), why = (s, d) => V.of(s, Object.assign(data(), d), T).why;
  assert.equal(why(who(), { org: { five: false } }), '5인 미만'); assert.equal(why(who({ weekly: 14 })), '주 15시간 미만'); assert.equal(why(who({ join: '' })), '입사일 없음'); assert.equal(why(who({ join: '2027-01-02' })), '입사 전'); assert.equal(why(who({ ins: { owner: true } })), '대표자');
  D.leaveSet = { a: { '2026-03-02': 12 } }; assert.deepEqual([V.of(D.staff[0], D, T).grant, V.of(D.staff[0], D, T).own], [12, true]); assert.equal(V.of(D.staff[0], D, '2027-03-02').grant, 16); // 다음 1년에는 다시 저절로 센다
  const h = who({ payType: 'hourly', monthly: 0, hourly: 13000, job: 'caregiver' }), m = (n) => ({ visits: [{ id: 'v', clientId: 'c', staffId: 'a', service: 'care', code: '180', count: n }], stays: [], work: {}, expenses: [], income: [] });
  const E = (n) => data({ staff: [h], clients: [{ id: 'c', name: '강보리', grade: '3', copay: 'general' }], months: { '2026-11': m(n) } }); assert.equal(V.of(h, E(12), T).why, '주 15시간 미만'); assert.equal(V.of(h, E(24), T).why, '');
});
test('휴가 동안 남은 방문을 할 일로, 대신 갈 직원에게 넘기면 사라짐', () => {
  const r = rec({ x: { to: '2027-01-04' } }), plan = (id, date, o) => Object.assign({ id, date, clientId: 'c', staffId: 'a', service: 'care', code: '180' }, o), D = data({ snotes: [r], months: { '2026-12': { visits: [], plans: [plan('1', '2026-12-30'), plan('2', '2026-12-31'), plan('3', '2026-12-31', { done: true })] }, '2027-01': { visits: [], plans: [plan('4', '2027-01-04', { staffId: 'b', staffId2: 'a' })] } } });
  assert.deepEqual(V.visitsOn(D, r).map((p) => p.id), ['2', '4']);
  const todo = () => L.board.staffWork(D.staff[0], D, { today: T }).by.work.list.filter((x) => /휴가/.test(x.text)); assert.equal(todo().length, 1); assert.equal(todo()[0].by, '2026-12-31'); assert.equal(todo()[0].n.id, 'r');
  D.months['2026-12'].plans[1].staffId = 'b'; D.months['2027-01'].plans[0].staffId2 = 'b'; assert.equal(todo().length, 0);
  const row = L.board.build('s-leave', D, { today: T, ym: '2026-12', byYear: true }).rows[0].cells; assert.deepEqual(row.map((c) => c.t), ['23.03.02', '16일', '3일', '13일', '27.03.02', '–', '26.12.31']);
});
test('엑셀로 받은 휴가를 다시 올려도 대신 갈 직원과 날수가 그대로', () => {
  const staff = [who(), who({ id: 'b', name: '한결' })], r = rec({ text: '가족 행사', x: { to: '2027-01-04', days: '2', cover: 'b' } }), rows = N.rowsOf([r], [], staff, 'staff'), back = N.merge([], rows, [], staff, () => 'n', 'staff');
  assert.equal(back.add, 1); assert.deepEqual(back.list[0].x, r.x); assert.equal(N.merge([r], rows, [], staff, () => 'n', 'staff').same, 1);
});
test('연차 대장과 휴가 사용대장: 적용되지 않는 직원은 까닭을 적고, 그 해 휴가만 날짜 순으로', () => {
  const s = [who(), who({ id: 'b', name: '한결', join: '2026-06-01', weekly: 10 })], D = data({ staff: s, snotes: [rec({ x: { to: '2027-01-04' } }), rec({ id: 'q', date: '2026-10-02', kind: '반차' }), rec({ id: 'z', date: '2025-10-02' })] }), a = L.papers.leaveBook(s, D, T), b = L.papers.leaveUse(s, D, '2026');
  assert.match(a, /2027\.03\.02/); assert.match(a, /주 15시간 미만/); assert.ok(b.indexOf('2026.10.02') < b.indexOf('2026.12.31 ~ 2027.01.04') && b.indexOf('2026.10.02') > 0); assert.ok(!b.includes('2025.10.02'));
});
