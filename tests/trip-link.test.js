/* 출장 시스템과 서로 맞추기 (모두 가상 자료) */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
require(path.join(__dirname, '../assets/js/trip.js'));
require(path.join(__dirname, '../assets/js/triplink.js'));
const L = globalThis.LTC.tripLink;
let n = 0; const newId = () => `n${++n}`, copy = (x) => JSON.parse(JSON.stringify(x));
const clients = [{ id: 'c1', name: '김하나', addr: '가상시 가상구 가상로 1' }, { id: 'c2', name: '이둘', addr: '가상시 가상구 가상로 2' }, { id: 'c3', name: '박셋', addr: '가상시 가상구 가상로 3' }], staff = [{ id: 's1', name: '정가상' }, { id: 's2', name: '최가상' }];
const T4 = (a, b, c, d) => ({ arrival: a, start: b, end: c, depart: d });
const base = () => ({ role: 'admin', recipients: [['r1', '김하나', 1], ['r2', '이둘', 2], ['r3', '박셋', 3]].map(([id, name, k]) => ({ id, name, address: `가상시 가상구 가상로 ${k}`, constraints: {} })), performers: [{ username: 'kim', names: ['정가상'] }],
  months: [{ month: '2026-12', authors: [{ username: 'kim', defaultDepartTime: '08:30', defaultEndTime: '17:00', daySettings: { '2026-12-03': { origin: '센터', returnDriveMin: 12 } }, visits: [{ day: '2026-12-03', recipientId: 'r1', confirmed: true, driveMin: 10, manualTimes: T4('09:00', '09:00', '09:40', '09:40') }, { day: '2026-12-03', recipientId: 'r2', confirmed: false, driveMin: 15, manualTimes: {} }] }] }],
  unavailable: [{ month: '2026-12', entries: [{ recipient_id: 'r3', reason: 'hospitalized', effective_date: '2026-12-10', discharge_date: null, source: 'hospitalization' }] }], consents: [{ day: '2026-12-03', recipientId: 'r1', status: 'final' }], places: [{ name: '센터', address: '가상시 센터로 1' }] });
const blank = () => ({ plans: [], blocks: [], prefs: {}, places: [] }), opt = (link) => ({ clients, staff, link: link || {}, ended: {}, newId, now: '2026-12-01T00:00:00Z' }), M = ['2026-12'];
const cmp = (t, him, link) => L.compare(L.ours(t, M), him.items, (link || {}).base, L.reach(him));
/* 처음 한 번 맞춘 뒤의 모습 */
function synced() {
  const msg = base(), him = L.theirs(msg, opt()), list = cmp(blank(), him), t = L.take(blank(), list, newId, him), done = new Set(list.map((x) => x.key));
  return { msg, him, list, t, link: { users: him.who, people: him.people.same, base: L.remember(L.ours(t, M), him.items, {}, done, M) } };
}
test('처음 맞추면 출장 시스템 것이 모두 들어오고, 다시 견주면 다른 것이 없다', () => {
  const s = synced(); assert.ok(s.list.every((x) => x.act === 'take'));
  const p = s.t.plans[0]; assert.deepEqual([p.staffId, p.depart, p.end, p.visits.length, p.days[0].origin], ['s1', '08:30', '17:00', 2, '센터']);
  assert.equal(p.visits[0].consent, 'ok'); assert.ok(p.visits[0].confirmedAt); assert.equal(s.t.blocks[0].reason, '병원 입원'); assert.equal(s.t.places.length, 1);
  assert.deepEqual(cmp(s.t, L.theirs(s.msg, opt(s.link)), s.link), []);
});
test('한쪽만 고치면 그쪽을 따르고, 둘 다 고치면 고르게 한다', () => {
  const s = synced(), t = copy(s.t), v = t.plans[0].visits.find((x) => x.clientId === 'c2'); v.day = '2026-12-04'; v.arrive = '10:00'; v.start = '10:00'; v.end = '10:40'; v.depart = '10:40';
  let him = L.theirs(s.msg, opt(s.link)), list = cmp(t, him, s.link); assert.deepEqual(list.map((x) => [x.key, x.act]), [['v|2026-12|s1|c2', 'send']]);
  const out = L.send(list, him, t.plans); assert.deepEqual(out.no, []); const op = out.ops[0]; assert.deepEqual([op.op, op.user, op.month, op.set[0].id, op.set[0].day, op.set[0].was.day], ['plan', 'kim', '2026-12', 'r2', '2026-12-04', '2026-12-03']);
  const msg = copy(s.msg); msg.months[0].authors[0].visits[1].day = '2026-12-07'; him = L.theirs(msg, opt(s.link)); assert.deepEqual(cmp(t, him, s.link).map((x) => x.act), ['ask']);
  list = cmp(s.t, him, s.link); assert.deepEqual(list.map((x) => x.act), ['take']); const u = L.take(s.t, list, newId); assert.equal(u.plans[0].visits.find((x) => x.clientId === 'c2').day, '2026-12-07'); assert.equal(s.t.plans[0].visits.find((x) => x.clientId === 'c2').day, '2026-12-03');
});
test('우리만 쓰는 칸(할 일·기다림)은 지키고, 시각이 바뀌면 약속을 비운다', () => {
  const s = synced(), t = copy(s.t), v = t.plans[0].visits[0]; v.jobs = ['duty']; v.waitMin = 5;
  const msg = copy(s.msg); msg.months[0].authors[0].visits[0].manualTimes = T4('09:10', '09:10', '09:50', '09:50'); msg.consents = [];
  const him = L.theirs(msg, opt(s.link)), list = cmp(t, him, s.link), u = L.take(t, list, newId).plans[0].visits.find((x) => x.clientId === 'c1'); assert.deepEqual([u.jobs, u.waitMin, u.arrive, u.consent, u.id], [['duty'], 5, '09:10', '', v.id]);
});
test('뺀 방문은 다른 쪽에서도 빠지지만, 그분이나 직원을 잇지 못한 것은 뺀 것으로 보지 않는다', () => {
  const s = synced(), msg = copy(s.msg); msg.months[0].authors[0].visits.splice(1, 1); let him = L.theirs(msg, opt(s.link)), list = cmp(s.t, him, s.link); assert.deepEqual(list.map((x) => [x.key, x.act]), [['v|2026-12|s1|c2', 'take']]); assert.equal(L.take(s.t, list, newId).plans[0].visits.length, 1);
  const gone = copy(s.msg); gone.recipients.splice(1, 1); gone.months[0].authors[0].visits.splice(1, 1); him = L.theirs(gone, opt(s.link)); assert.deepEqual(cmp(s.t, him, s.link), []);
  const other = copy(s.msg); other.performers = []; other.months[0].authors[0].username = 'zz'; him = L.theirs(other, opt({ people: s.link.people, base: s.link.base })); assert.deepEqual(him.unmapped, ['zz']); assert.deepEqual(cmp(s.t, him, s.link).filter((x) => 'vd'.includes(x.kind)), []);
  const t = copy(s.t); t.plans[0].visits.pop(); him = L.theirs(s.msg, opt(s.link)); const out = L.send(cmp(t, him, s.link), him, t.plans); assert.equal(out.ops[0].drop[0].id, 'r2'); assert.equal(out.ops[0].set.length, 0);
});
test('한 번 이은 분은 주소가 달라져도 그대로 잇고, 처음 보는 분은 고르게 한다', () => {
  const s = synced(), msg = copy(s.msg); msg.recipients[0].address = '다른시 다른로 9'; assert.equal(L.theirs(msg, opt(s.link)).people.same.r1, 'c1'); assert.deepEqual(L.theirs(msg, opt()).people.ask.map((x) => x.id), ['r1']); assert.equal(L.theirs(msg, Object.assign(opt(), { pick: { r1: 'c1' } })).people.same.r1, 'c1');
});
test('입원·급여 종료·방문 조건·장소를 출장 시스템 일로 바꾼다', () => {
  const s = synced(), t = copy(s.t); t.blocks[0].to = '2026-12-20'; t.blocks.push({ id: 'b2', clientId: 'c2', from: '2026-12-15', to: '', reason: '월중 급여 종료' }); t.prefs.c1 = { blockedDays: [0], windows: [{ dow: 1, kind: '가능', from: '09:00', to: '12:00' }], excluded: ['2026-12-25'] }; t.places.push({ name: '분점', address: '가상시 분점로 2' });
  const him = L.theirs(s.msg, opt(s.link)), out = L.send(cmp(t, him, s.link), him, t.plans); assert.deepEqual(out.ops.map((o) => o.op).sort(), ['hospital', 'place', 'rule', 'stop']);
  const h = out.ops.find((o) => o.op === 'hospital'); assert.deepEqual([h.id, h.back, h.isNew], ['r3', '2026-12-21', false]); const r = out.ops.find((o) => o.op === 'rule').constraints; assert.equal(r.weeklyWindows.filter((w) => w.kind === 'allow').length, 6);
  // 보낸 조건을 다시 읽어도 하지 않는 요일은 같고, 월요일은 그대로다
  const back = globalThis.LTC.trip.oldRule(r); assert.deepEqual(back.blockedDays, [0]); assert.deepEqual(back.windows.filter((w) => w.dow === 1), [{ dow: 1, kind: '가능', from: '09:00', to: '12:00' }]);
});
test('넣지 못한 것은 다음에 다시 살피고, 넣은 것은 다시 묻지 않는다', () => {
  const s = synced(), t = copy(s.t); t.prefs.c1 = { blockedDays: [0], windows: [], excluded: [] }; const him = L.theirs(s.msg, opt(s.link)), list = cmp(t, him, s.link), mine = L.ours(t, M);
  assert.equal(cmp(t, him, { base: L.remember(mine, him.items, s.link.base, new Set(), M) }).length, 1); assert.equal(cmp(t, him, { base: L.remember(mine, him.items, s.link.base, new Set(list.map((x) => x.key)), M) }).length, 0);
});
test('출장 시스템에 계정이 없는 직원과 명단에 없는 분은 까닭을 알린다', () => {
  const s = synced(), t = copy(s.t); t.plans.push(Object.assign({}, copy(t.plans[0]), { staffId: 's2', days: [], visits: [Object.assign(copy(t.plans[0].visits[0]), { clientId: 'c3', consent: '' })] })); t.prefs.c9 = { blockedDays: [1], windows: [], excluded: [] };
  const him = L.theirs(s.msg, opt(s.link)), out = L.send(cmp(t, him, s.link), him, t.plans); assert.equal(out.ops.length, 0); assert.deepEqual(out.no.map((x) => x.why).sort(), ['출장 시스템 명단에 없는 분', '출장 시스템에 계정이 없는 직원']);
});
test('이름만 같은 분은 고르기 전에는 견주지 않고, 옮겨 온 일정에 이어진 분은 미리 골라 준다', () => {
  const s = synced(), t = copy(s.t); t.plans.forEach((p) => { p.source = 'old'; }); const msg = copy(s.msg); msg.recipients[0].address = '가상시 다른구 다른로 9';
  const him = L.theirs(msg, opt()); assert.equal(him.people.ask.length, 1); assert.deepEqual([...L.waiting(him)], ['c1']);
  const list = L.compare(L.ours(t, M), him.items, undefined, L.reach(him), L.waiting(him)); assert.ok(!list.some((x) => x.key.includes('c1')));
  assert.deepEqual(L.guess(him, t.plans), { r1: 'c1' }); const him2 = L.theirs(msg, Object.assign(opt(), { pick: { r1: 'c1' } })); assert.equal(L.waiting(him2).size, 0); assert.deepEqual(L.compare(L.ours(t, M), him2.items, undefined, L.reach(him2), L.waiting(him2)), []);
});
test('첫 연동에서는 옮겨 온 계획의 다른 것을 저절로 보내지 않고 출장 시스템 쪽을 먼저 골라 둔다', () => {
  const s = synced(), t = copy(s.t); t.plans.forEach((p) => { p.source = 'old'; }); const msg = copy(s.msg), a = msg.months[0].authors[0]; a.visits[0].manualTimes = T4('13:00', '13:00', '13:40', '13:40'); a.visits.splice(1, 1);
  const him = L.theirs(msg, opt()), raw = cmp(t, him), list = L.first(raw, {}, t.plans); assert.ok(raw.some((x) => x.act === 'send')); assert.ok(!list.some((x) => x.act === 'send')); assert.ok(list.filter((x) => x.act === 'ask').every((x) => x.pre === 'take'));
  assert.deepEqual(L.first(raw, { base: {} }, t.plans), raw); t.plans.forEach((p) => { p.source = ''; }); assert.deepEqual(L.first(raw, {}, t.plans), raw);
});
