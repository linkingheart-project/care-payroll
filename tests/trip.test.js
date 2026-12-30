/* 방문 출장 계산. 이름과 주소는 모두 지어낸 것이다 */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
require(path.join(__dirname, '../assets/js/trip.js'));
const T = globalThis.LTC.trip, M = '2031-03', D = `${M}-03`; // 2031-03-03은 월요일
const C = { a: { name: '가', addr: '시험시 동구 하나로 1' }, b: { name: '나', addr: '시험시 동구 하나로 1' }, c: { name: '다', addr: '시험시 서구 두리로 2' }, d: { name: '라', addr: '시험군 세읍 세로 3' } };
const trips = (o) => Object.assign(T.blank(), o);
const plan = (...ids) => ids.reduce((p, id, i) => T.addVisit(p, D, id, `v${i + 1}`), Object.assign(T.newPlan('s1', M), { origin: '센터' }));
const times = (p) => T.dayLine(p, D, C, trips()).stops.map((s) => [s.arrive, s.start, s.end, s.depart].map((n) => (n === null ? null : T.fromMin(n))));

test('출장 하루 시간: 이동 분, 같은 주소 20분, 손으로 넣은 시각이 먼저', () => {
  const s = T.dayLine(plan('c'), D, C, trips()).stops[0];
  assert.deepEqual([s.state, s.arrive, s.notes], ['unknown', null, ['이동 시간 없음']]);
  assert.deepEqual(times(Object.assign(plan('c', 'd'), { drive: 15 })), [['08:15', '08:15', '08:55', '08:55'], ['09:10', '09:10', '09:50', '09:50']]);
  const line = T.dayLine(Object.assign(plan('a', 'b', 'c'), { drive: 30 }), D, C, trips());
  assert.deepEqual(line.stops.map((x) => [x.consult, x.drive]), [[20, 30], [20, 0], [40, 30]]);
  assert.deepEqual([T.fromMin(line.stops[2].depart), T.fromMin(line.back), line.ready], ['10:20', '10:50', true]);
  let p = T.editVisit(Object.assign(plan('c', 'd'), { drive: 15 }), 'v1', { driveMin: 22, end: '09:30', depart: '09:45' });
  p = T.editVisit(p, 'v2', { arrive: '10:30' });
  assert.deepEqual(times(p), [['08:22', '08:22', '09:30', '09:45'], ['10:30', '10:30', '11:10', '11:10']]);
});
test('출장: 앞뒤가 안 맞는 시각, 떨어진 같은 주소, 끝낼 시각 넘김, 출발지 차례', () => {
  const p = T.editVisit(Object.assign(plan('c', 'd'), { drive: 15 }), 'v2', { arrive: '08:30' });
  assert.deepEqual(T.dayLine(p, D, C, trips()).stops[1].notes, ['시각의 앞뒤가 맞지 않음']);
  assert.equal(T.dayLine(Object.assign(plan('c'), { drive: 15, end: '08:30' }), D, C, trips()).over, true);
  assert.deepEqual(T.dayLine(Object.assign(plan('a', 'c', 'b'), { drive: 10 }), D, C, trips()).stops[2].notes, ['같은 주소는 붙여서 방문']);
  const q = T.setDay(plan('c'), `${M}-02`, { destination: '숙소' });
  assert.equal(T.originOf(q, D), '숙소');
  assert.equal(T.destinationOf(T.setDay(q, D, { origin: '지사' }), D), '지사');
  assert.equal(T.setDay(q, `${M}-02`, { destination: '' }).days.length, 0);
});
test('출장 방문 조건: 가능 시간까지 기다림, 넣을 수 없는 까닭', () => {
  const w = [{ dow: 1, kind: '가능', from: '10:00', to: '12:00' }, { dow: 1, kind: '불가', from: '11:00', to: '11:30' }], pref = { blockedDays: [2], excluded: [`${M}-05`], windows: w };
  const s = T.dayLine(Object.assign(plan('c'), { drive: 15 }), D, C, trips({ prefs: { c: { windows: [w[0]] } } })).stops[0];
  assert.deepEqual([s.state, s.waited, T.fromMin(s.start)], ['ok', 105, '10:00']);
  assert.deepEqual([[710, 750], [730, 770], [630, 670]].map(([a, b]) => T.timeRule(pref, D, a, b)), ['', '가능 시간 밖', '방문 불가 시간과 겹침']);
  const p = plan('a'), other = Object.assign(T.newPlan('s2', M), { visits: [{ id: 'x', day: `${M}-06`, seq: 1, clientId: 'b', confirmedAt: 'x' }] });
  const t = trips({ plans: [p, other], prefs: { c: pref }, blocks: [{ id: 'k', clientId: 'd', reason: '병원 입원', from: `${M}-10`, to: '' }] });
  assert.deepEqual([['c', '04'], ['c', '05'], ['d', '12'], ['d', '09'], ['a', '06'], ['b', '06']].map(([id, d]) => T.placement(t, p, id, `${M}-${d}`, C)),
    ['방문하지 않는 요일', '방문하지 않는 날짜', '방문 불가 기간 (병원 입원)', '', '이달 다른 날에 이미 넣음', '다른 직원이 이미 확정함']);
  assert.equal(T.placement(t, Object.assign({}, p, { max: 1 }), 'b', D, C), '하루 1곳을 넘음');
  assert.equal(T.placement(t, p, 'b', '2031-04-01', C), '이 달 밖의 날짜');
});
test('출장 옮기기와 확정: 옮긴 자리부터 시각을 비우고, 확정한 방문은 풀기 전에는 바뀌지 않는다', () => {
  let p = Object.assign(plan('a', 'c', 'd'), { drive: 10 }); ['v1', 'v2', 'v3'].forEach((id) => { p = T.editVisit(p, id, { driveMin: 12, arrive: '09:00' }); });
  const show = (x, d) => T.dayVisits(x, d || D).map((v) => [v.id, v.seq, v.arrive]);
  assert.deepEqual(show(T.moveVisit(p, 'v3', D, 1)), [['v1', 1, '09:00'], ['v3', 2, ''], ['v2', 3, '']]);
  const m = T.moveVisit(p, 'v2', `${M}-04`, 0);
  assert.deepEqual([show(m), show(m, `${M}-04`)], [[['v1', 1, '09:00'], ['v3', 2, '']], [['v2', 1, '']]]);
  const t = trips({ blocks: [{ id: 'k', clientId: 'd', reason: '병원 입원', from: D, to: '' }] }), r = T.confirmDay(t, Object.assign(plan('a', 'c', 'd'), { drive: 10 }), D, C, 'now');
  assert.deepEqual([r.done, r.left], [2, ['라: 병원 입원']]);
  const v = r.plan.visits.find((x) => x.id === 'v2'); assert.deepEqual([v.arrive, v.start, v.end, v.depart, v.driveMin], ['09:00', '09:00', '09:40', '09:40', 10]);
  assert.equal(T.moveVisit(r.plan, 'v2', D, 0), r.plan); assert.equal(T.removeVisit(r.plan, 'v2'), r.plan); assert.equal(T.tidyDay(r.plan, D, C, {}), r.plan);
  assert.equal(T.editVisit(r.plan, 'v2', { arrive: '11:00' }).visits.find((x) => x.id === 'v2').arrive, '09:00');
  assert.deepEqual([T.unconfirm(r.plan, 'v2').visits.find((x) => x.id === 'v2')].map((x) => [x.confirmedAt, x.arrive]), [['', '09:00']]);
  assert.deepEqual(T.dayVisits(T.tidyDay(plan('a', 'c', 'b', 'd'), D, C, { d: { windows: [{ dow: 1, kind: '가능', from: '08:30', to: '10:00' }] } }), D).map((x) => x.clientId), ['d', 'a', 'b', 'c']);
});
test('출장: 지난달 불러오기, 한 달 숫자, 지역, 할 일', () => {
  const V = (id, d, seq, clientId, o) => Object.assign({ id, day: `2031-02-${d}`, seq, clientId, jobs: ['duty'], consent: '' }, o), prev = Object.assign(T.newPlan('s1', '2031-02'), { origin: '센터', drive: 20, visits: [V('p1', '03', 1, 'a', { arrive: '09:00', confirmedAt: 'x' }), V('p2', '03', 2, 'c'), V('p3', '04', 1, 'd'), V('p4', '05', 1, 'zz')] });
  const t = trips({ blocks: [{ id: 'k', clientId: 'd', reason: '월중 급여 종료', from: `${M}-01`, to: `${M}-31` }] }); let n = 0;
  const r = T.copyFromPrev(prev, T.newPlan('s1', M), t, C, () => `n${++n}`);
  assert.deepEqual([r.copied, r.skipped.map((x) => x.why), r.plan.drive], [2, ['방문 불가 기간 (월중 급여 종료)', '수급자 자료 없음'], 20]);
  assert.deepEqual(r.plan.visits.map((v) => [v.day, v.clientId, v.arrive, v.confirmedAt]), [[D, 'a', undefined, undefined], [D, 'c', undefined, undefined]]);
  const p = plan('a', 'c'); p.visits[0].confirmedAt = 'x';
  const s = T.stats(Object.assign(t, { plans: [p] }), M, ['a', 'b', 'c', 'd']);
  assert.deepEqual([s.eligible, s.assigned, s.confirmed, s.days, s.byDay[D]], [3, 2, 1, 1, [{ staffId: 's1', count: 2, confirmed: 1 }]]);
  assert.deepEqual(['강원특별자치도 춘천시 후평동 1', '서울특별시 강남구 역삼동', ''].map(T.regionOf), ['춘천시', '강남구', '지역 없음']);
  assert.deepEqual(T.jobsDue('a', M, [{ clientId: 'a', type: 'duty', date: D }, { clientId: 'a', type: 'need', date: '2031-01-05' }, { clientId: 'a', type: 'review', date: '2030-12-05' }]), ['consult']);
  assert.deepEqual(T.jobsDue('a', '2031-06', [{ clientId: 'a', type: 'need', date: '2030-06-20' }]), ['duty', 'consult', 'need', 'review']);
});
test('옛 출장 자료: 이름과 주소가 모두 같은 분만, 시각이 다 있을 때만 확정, 두 번 넣어도 겹치지 않음', () => {
  const people = T.readOld({ recipients: [{ id: 'r1', name: '시험가', address: '시험시 시험구  시험로 1' }, { id: 'r2', name: '시험 나', address: '옛주소 3' }, { id: 'r3', name: '없는 분', address: '어딘가' }, { id: 'r4', name: '시험 다', address: '시험로 4' }] }).people;
  const clients = [{ id: 'c1', name: '시험 가', addr: '시험시 시험구 시험로 1 (101동)' }, { id: 'c2', name: '시험 나', addr: '시험로 2' }, { id: 'c4', name: '시험 다', addr: '시험로 4' }];
  assert.deepEqual([T.readOld({ recipients: [{ name: '가' }] }), T.readOld({ month: '2026-13', authors: [] }), T.readOld(null)], [null, null, null]);
  assert.deepEqual(T.matchOld(people, clients), { same: { r1: 'c1', r4: 'c4' }, unsure: ['시험 나'], none: ['없는 분'], ask: [{ id: 'r2', name: '시험 나', address: '옛주소 3', list: [{ id: 'c2', addr: '시험로 2' }] }] });
  assert.deepEqual([T.matchOld(people, clients, { r2: 'c2' }).same.r2, T.matchOld(people, clients, { r2: 'c1' }).same.r2], ['c2', undefined]);
  const full = { arrival: '09:00', start: '09:00', end: '09:40', depart: '09:40' }, v = (d, recipientId, confirmed, manualTimes) => ({ day: `2026-09-${d}`, recipientId, confirmed, driveMin: 10, manualTimes });
  const months = [T.readOld({ month: '2026-09', authors: [{ username: 'kim', defaultDepartTime: '08:30', daySettings: { '2026-09-02': { origin: '센터', departTime: '09:00' }, '2026-09-20': { origin: '안 씀' } }, visits: [v('02', 'r1', true, full), v('02', 'r2', true, full), v('03', 'r4', true, { arrival: '09:00' }), v('04', 'r1')] }] })];
  let n = 0; const run = (staffOf, t) => T.previewOld(people, months, clients, staffOf, t || trips(), () => `n${++n}`, 'now');
  assert.deepEqual([run({}).plans, run({}).unmapped], [[], ['kim']]);
  const r = run({ kim: 's1' }), p = r.plans[0];
  assert.deepEqual([p.plan.visits.map((x) => [x.day.slice(8), x.clientId, x.confirmedAt]), p.confirmed, p.plan.depart, p.plan.days.length], [[['02', 'c1', 'now'], ['03', 'c4', '']], 1, '08:30', 1]);
  assert.deepEqual(r.skipped.map((x) => x.why), ['이름과 주소가 같은 수급자를 찾지 못함', '확정이었지만 시각이 덜 적혀 확정 전으로 옮김', '한 달에 두 번째 방문']);
  assert.equal(run({ kim: 's1' }, trips({ plans: [p.plan] })).plans.length, 0);
});
test('옛 방문 조건: 가능한 요일은 나머지를 막고, 날마다 같은 시간은 요일마다 펼친다', () => {
  assert.deepEqual(T.oldRule({ allowedDays: [1, 3], blockedFrom: '12:00', blockedTo: '13:00', excludedDates: ['2026-09-10', '틀림'] }), { blockedDays: [0, 2, 4, 5, 6], windows: [{ dow: 1, kind: '불가', from: '12:00', to: '13:00' }, { dow: 3, kind: '불가', from: '12:00', to: '13:00' }], excluded: ['2026-09-10'] });
  const r = T.oldRule({ allowedFrom: '10:00', allowedTo: '15:00', weeklyWindows: [{ day: 2, kind: 'allow', start: '09:00', end: '12:00' }, { day: 4, kind: 'allow', start: '16:00', end: '18:00' }, { day: 2, kind: 'block', start: '11:00', end: '11:30' }] });
  assert.deepEqual(r, { blockedDays: [0, 1, 3, 4, 5, 6], windows: [{ dow: 2, kind: '가능', from: '10:00', to: '12:00' }, { dow: 2, kind: '불가', from: '11:00', to: '11:30' }], excluded: [] });
  assert.deepEqual(T.oldRule(null), { blockedDays: [], windows: [], excluded: [] });
});
test('옛 방문 불가: 퇴원일은 갈 수 있는 날, 달마다 되풀이된 입원은 한 건, 이미 있는 것은 그대로', () => {
  const E = (recipient_id, reason, effective_date, o) => Object.assign({ recipient_id, reason, effective_date }, o), same = { r1: 'c1', r2: 'c2', r3: 'c3' };
  const people = [{ id: 'r1', rule: { serviceEndDate: '2026-09-20' } }, { id: 'r2', rule: { blockedDays: [1] } }, { id: 'r3', rule: { blockedDays: [2], serviceEndDate: '2026-08-01' } }, { id: 'r9', rule: { blockedDays: [1] } }];
  const entries = T.readOld({ entries: [E('r2', 'hospitalized', '2026-08-05', { discharge_date: '2026-09-03' }), E('r2', 'hospitalized', '2026-08-05', { discharge_date: '2026-09-03' }), E('r2', 'hospitalized', '2026-10-05'), E('r2', 'hospitalized', '2026-07-05', { discharge_date: '2026-07-05' }), E('r1', 'benefit_end', '2026-10-01', { source: 'service_end' }), E('r1', 'benefit_end', '2026-10-01'), E('r2', 'benefit_end', '2026-11-10'), E('r9', 'hospitalized', '2026-10-01')] }).entries;
  const places = T.readOld({ presets: [{ name: '사무실', address: '시험로 1' }, { name: '집', address: '시험로 2' }, { name: '빈 곳' }] }).places; let n = 0;
  const r = T.previewRules(people, entries, places, same, { c3: '2026-08-01' }, { plans: [], prefs: { c3: { blockedDays: [2] } }, blocks: [{ id: 'k', clientId: 'c2', reason: '병원 입원', from: '2026-10-05', to: '' }], places: [{ name: '센터', address: '시험로  1' }] }, () => `n${++n}`);
  assert.deepEqual(r.blocks.map((b) => [b.clientId, b.reason, b.from, b.to]), [['c1', '월중 급여 종료', '2026-09-21', ''], ['c2', '병원 입원', '2026-08-05', '2026-09-02'], ['c2', '월중 급여 종료', '2026-11-10', '2026-11-30']]);
  assert.deepEqual([Object.keys(r.prefs), r.kept, r.lost, r.places.map((p) => p.name)], [['c2'], { prefs: 1, blocks: 1, places: 1 }, 2, ['집']]);
  assert.equal(T.readOld({ entries: [{ recipient_id: 'r1', reason: '모름', effective_date: '2026-10-01' }] }), null);
});
