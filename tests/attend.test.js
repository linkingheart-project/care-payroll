/* 출퇴근·근무일지: 공휴일과 월 기준 근무시간, 정한 시간, 하루 상태, 한 달 합계, 방문 직원, 근무일지, 인쇄 */
const test = require('node:test'), assert = require('node:assert');
['tax-table', 'rates', 'engine', 'client-flow', 'staff-flow', 'docs', 'care-notes', 'schedule', 'leave', 'attend', 'board', 'papers'].forEach((f) => require(`../assets/js/${f}.js`)); const L = globalThis.LTC, A = L.attend, N = L.notes, T = '2026-12-30';
const W = { from: '09:00', to: '18:00', rest: 60, days: [1, 2, 3, 4, 5] }, desk = { id: 's', name: '한여름', job: 'social', join: '2026-01-02' }, care = { id: 'c', name: '김하나', job: 'caregiver', join: '2026-01-02' };
const data = () => ({ org: { name: '예시방문요양센터' }, staff: [desk, care], clients: [{ id: 'k', name: '강보리' }, { id: 'n', name: '나들꽃' }], notes: [], snotes: [], months: {}, workSet: { s: W } });
const leave = (o) => N.clean(Object.assign({ id: 'l', type: 'leave', clientId: 's', date: '2026-12-24', kind: '연차' }, o)), st = (d, day, s) => A.day(s || desk, d, day, T).st;
test('월 기준 근무시간은 토·일요일과 공휴일을 뺀 날수에 8시간을 곱한다', () => {
  assert.deepEqual(['2026-12', '2026-05', '2026-07', '2026-10', '2027-02', '2027-05'].map(A.baseHours), [176, 144, 176, 160, 144, 144]); assert.equal(A.baseHours('2031-01'), null);
  assert.deepEqual(['2026-05-01', '2026-08-17', '2027-12-27', '2026-12-24'].map(A.holiday), ['노동절', '대체공휴일', '대체공휴일', '']);
  let n = 0; for (let d = '2027-01-01'; d <= '2027-12-31'; d = A.plus(d, 1)) if (A.dow(d) === 0 || A.holiday(d)) n += 1; assert.equal(n, 72); // 2027년 월력요항의 공휴일 수
});
test('시각 계산: 휴게시간을 빼고, 밤을 넘기면 이어서 센다', () => {
  assert.equal(A.span('09:00', '18:00', 60), 480); assert.equal(A.span('22:00', '07:00', 60), 480); assert.equal(A.span('09:00', '', 0), 0); assert.equal(A.hoursText(495), '8시간 15분'); assert.equal(A.hoursText(0), '0시간'); assert.deepEqual([A.restFor('09:00', '18:00'), A.restFor('09:00', '13:30'), A.restFor('09:00', '12:00')], [60, 30, 0]);
});
test('하루: 빠짐, 근무 중, 퇴근 빠짐, 쉬는 날, 휴가, 정한 시간 없음, 입사 전', () => {
  const d = data(); assert.deepEqual(['2026-12-28', T, '2026-12-31', '2026-12-27', '2026-12-25', '2026-01-01'].map((x) => st(d, x)), ['miss', 'now', 'wait', 'off', 'off', 'before']); assert.equal(A.day(desk, d, '2026-12-25', T).why, '성탄절');
  A.put(d, 's', T, { in: '08:50', rest: 60 }); A.put(d, 's', '2026-12-29', { in: '08:50', rest: 60 }); A.put(d, 's', '2026-12-28', { in: '09:00', out: '17:00', rest: 60, memo: ' 병원 ' }); assert.deepEqual([T, '2026-12-29', '2026-12-28'].map((x) => st(d, x)), ['in', 'noout', 'ok']);
  const x = A.day(desk, d, '2026-12-28', T); assert.deepEqual([x.mins, x.short, x.memo, x.from], [420, 60, '병원', '09:00']); d.workSet.s = Object.assign({}, W, { from: '10:00' }); assert.equal(A.day(desk, d, '2026-12-28', T).from, '09:00'); assert.equal(A.day(desk, d, '2026-12-23', T).from, '10:00');
  d.snotes = [leave(), leave({ id: 'h', date: '2026-12-23', kind: '반차' })]; assert.deepEqual(['2026-12-24', '2026-12-23'].map((y) => st(d, y)), ['leave', 'miss']); d.workSet = { s: Object.assign({}, W, { start: '2026-12-22' }) }; assert.deepEqual([st(d, '2026-12-22'), st(d, '2026-12-21'), A.month(desk, d, '2026-12', T).miss], ['miss', 'off', 3]); d.workSet = {}; assert.equal(st(d, '2026-12-22'), 'unset');
  A.put(d, 's', '2026-12-28', null); assert.equal(d.attend['2026-12-28'], undefined);
});
test('한 달 합계와 앞 근무일', () => {
  const d = data(); A.daysIn('2026-12').filter((x) => x < '2026-12-29' && A.day(desk, d, x, T).st === 'miss' && x !== '2026-12-24').forEach((x) => A.put(d, 's', x, { in: '09:00', out: '18:00', rest: 60 })); d.snotes = [leave()];
  const m = A.month(desk, d, '2026-12', T); assert.deepEqual([m.mins, m.work, m.leave, m.miss, m.base], [18 * 480, 18, 1, 1, 176]); assert.equal(A.before(desk, d, '2026-12-28', T), '2026-12-23'); assert.equal(A.before(desk, d, '2026-01-02', T), '');
});
test('방문하는 직원은 일정과 기록 시각에서 가져온다', () => {
  const d = data(), p = (o) => Object.assign({ id: 'p', date: '2026-12-29', time: '09:00', clientId: 'k', staffId: 'c', service: 'care', code: '180' }, o); d.months['2026-12'] = { visits: [], plans: [p({ done: true, time: '09:03' }), p({ id: 'q', time: '14:00', code: '120', clientId: 'n' }), p({ id: 'r', date: '2026-12-31' })] };
  const x = A.day(care, d, '2026-12-29', T); assert.deepEqual([x.st, x.from, x.to, x.in, x.out, x.mins, x.n], ['miss', '09:03', '16:00', '09:03', '12:03', 180, 2]); assert.equal(st(d, '2026-12-31', care), 'wait'); assert.equal(st(d, '2026-12-28', care), 'off'); assert.equal(A.isVisitor(desk, d, '2026-12'), false);
});
test('근무일지: 그날 쓴 기록으로 채우고, 엑셀로 오가도 그대로', () => {
  const d = data(); d.notes = [['k', 'consult'], ['n', 'consult'], ['k', 'fall']].map(([clientId, type], i) => ({ id: 'x' + i, type, clientId, staffId: 's', date: T })); assert.equal(A.doneOn(d, desk, T).split('\n').length, 2); assert.match(A.doneOn(d, desk, T), /강보리, 나들꽃/); assert.equal(A.doneOn(d, desk, '2026-12-29'), '');
  const r = N.clean({ id: 'g', type: 'log', clientId: 's', staffId: 's', date: T, x: { did: '방문상담 두 분', next: '사례회의 준비' } }); d.snotes = [r]; assert.equal(A.logOf(d, 's', T), r); assert.ok(r.x.next);
  assert.match(L.papers.logBook(desk, d, '2026-12'), /사례회의 준비/); assert.equal(L.papers.logBook(desk, d, '2026-11'), '');
});
test('출퇴근 근무표는 31일과 합계를 한 장에', () => {
  const d = data(); A.put(d, 's', '2026-12-01', { in: '08:55', out: '18:00', rest: 60 }); const h = L.papers.attendSheet(desk, d, '2026-12', T); assert.equal((h.match(/<tr>/g) || []).length, 32); assert.match(h, /08:55/); assert.match(h, /8시간 5분/); assert.match(h, /월 기준 근무시간 176시간/); assert.match(h, /성탄절/);
});
test('그날만 다르게 정한 근무: 쉬는 날에 일하고, 일하는 날에 쉬고, 되돌린다', () => {
  const d = data(); A.change(d, 's', '2026-12-26', { from: '10:00', to: '15:00', rest: 0, memo: '행사' }); A.change(d, 's', '2026-12-28', { off: true, memo: '토요일 근무 대신' });
  assert.deepEqual([st(d, '2026-12-26'), st(d, '2026-12-28'), A.day(desk, d, '2026-12-26', T).need, A.day(desk, d, '2026-12-28', T).why], ['miss', 'off', 300, '토요일 근무 대신']);
  A.put(d, 's', '2026-12-26', { in: '10:00', out: '15:00', rest: 0 }); assert.deepEqual(d.attend['2026-12-26'].s.s, ['10:00', '15:00']);
  assert.equal(A.rosterDays(A.month(desk, d, '2026-12', T)), 22); // 평일 22일 + 토요일 1일 - 쉬는 날 1일
  A.change(d, 's', '2026-12-28', null); assert.equal(st(d, '2026-12-28'), 'miss'); assert.equal(d.workDay['2026-12-28'], undefined);
  assert.equal(A.change(d, 's', '2026-12-29', { from: '', to: '' }), false);
  const h = L.papers.rosterGrid(d, '2026-12', T, [desk, care]); assert.match(h, /근무일정표/); assert.equal((h.match(/<tr>/g) || []).length, 2); // 정해진 근무가 없는 직원은 빠진다
});
test('유급휴일 근무: 월 기준을 넘은 만큼만, 휴일마다 8시간까지 이월하고, 쓸 날과 이어진다', () => {
  const d = data(), work = (ym) => A.daysIn(ym).filter((x) => A.day(desk, d, x, T).st === 'miss').forEach((x) => A.put(d, 's', x, { in: '09:00', out: '18:00', rest: 60 }));
  work('2026-10'); work('2026-11'); work('2026-12'); A.put(d, 's', '2026-10-09', { in: '09:00', out: '18:00', rest: 60 }); A.put(d, 's', '2026-10-05', { in: '09:00', out: '13:00', rest: 0 }); A.put(d, 's', '2026-12-25', { in: '09:00', out: '18:00', rest: 60 });
  const of = () => A.holidayRows(d, '2026', T).map((r) => [r.date, r.real / 60, r.carry / 60, r.st]);
  assert.deepEqual(of(), [['2026-10-05', 172, 4, 'todo'], ['2026-10-09', 172, 8, 'todo'], ['2026-12-25', A.month(desk, d, '2026-12', T).mins / 60, 0, 'calc']]);
  delete d.attend['2026-10-20']; assert.deepEqual(of().slice(0, 2), [['2026-10-05', 164, 4, 'todo'], ['2026-10-09', 164, 0, 'under']]); // 하루 빠지면 넘은 시간이 줄어든다
  d.snotes = [leave({ date: '2026-10-20' }), leave({ id: 'u', kind: '유급휴일 대체', date: '2026-11-20', x: { holi: '2026-10-09' } })]; assert.deepEqual(of().slice(0, 2), [['2026-10-05', 172, 4, 'todo'], ['2026-10-09', 172, 8, 'used']]); // 연차는 근무시간으로 센다
  assert.equal(A.mark(A.day(desk, Object.assign({}, d, { attend: {} }), '2026-11-20', T)), '휴'); assert.equal(L.leave.of(desk, d, T).used, 1); // 대체로 쉰 날은 연차를 쓰지 않는다
  d.holwork = [{ id: 'h', staffId: 'c', date: '2026-08-17', real: 170 * 60, carry: 120 }]; const all = A.holidayRows(d, '2026', T); assert.deepEqual([all[0].s.id, all[0].st, all[0].base / 60], ['c', 'todo', A.baseHours('2026-08')]);
  const h = L.papers.holidayBook(d, '2026', all); assert.match(h, /별지 제27호서식/); assert.match(h, /2026\.11\.20/); assert.equal((h.match(/<tbody>/g) || []).length, 3); assert.equal(A.holidayRows(d, '2025', T).length, 0);
});
test('한 달 근무를 한꺼번에: 늘 일하는 요일과 같으면 따로 적지 않고, 정한 시간이 없는 직원은 나머지가 쉬는 날', () => {
  const d = data(), w = { from: '09:00', to: '18:00', rest: 60 }, half = { from: '09:00', to: '13:00', rest: 30 }, want = {}; A.daysIn('2026-12').forEach((x) => { const p = A.planFor(d, 's', x); want[x] = p ? { from: p.from, to: p.to, rest: p.rest } : null; });
  assert.equal(A.fill(d, 's', want), 0); assert.deepEqual(d.workDay || {}, {});
  want['2026-12-26'] = half; want['2026-12-28'] = null; assert.equal(A.fill(d, 's', want), 2); assert.equal(A.planFor(d, 's', '2026-12-26').to, '13:00'); assert.equal(A.planFor(d, 's', '2026-12-28'), null);
  want['2026-12-26'] = null; want['2026-12-28'] = Object.assign({}, w, A.setOf(d, 's') && { from: A.setOf(d, 's').from, to: A.setOf(d, 's').to, rest: A.setOf(d, 's').rest }); assert.equal(A.fill(d, 's', want), 2); assert.deepEqual(d.workDay, {});
  const e = { id: 'n', name: '새별', job: 'social' }; d.staff.push(e); const m = {}; A.daysIn('2026-12').forEach((x) => { m[x] = x <= '2026-12-02' ? w : null; }); assert.equal(A.fill(d, 'n', m), 2);
  assert.equal(A.isVisitor(e, d, '2026-12'), false); assert.equal(A.rosterDays(A.month(e, d, '2026-12', T)), 2); assert.equal(A.day(e, d, '2026-12-03', T).st, 'off');
  Object.keys(m).forEach((x) => { m[x] = null; }); A.fill(d, 'n', m); assert.deepEqual(d.workDay, {}); assert.equal(A.shifts({})[0], '09:00|18:00|60');
});
