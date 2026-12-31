const test = require('node:test'), assert = require('node:assert');
['rates', 'engine', 'gather', 'care-rec', 'precheck', 'rec-fill'].forEach((f) => require(`../assets/js/${f}.js`));
const L = globalThis.LTC, F = L.recFill, NOTE = '신체활동 60분, 정서지원 30분, 가사 및 일상생활 90분 / 신체기능 유지, 식사기능 유지, 인지기능 유지, 소변 실수 2회 / 특이사항: 무릎이 아픔';
const c = (d, start, end, o) => Object.assign({ clientId: 'c', staffId: 's', service: 'care', code: '180', date: `2026-10-${d}`, start, end }, o), v = (d, o) => Object.assign({ id: `p${d}`, clientId: 'c', staffId: 's', service: 'care', code: '180', date: `2026-10-${d}`, time: '10:00', done: false, note: '' }, o);
const D = (plans, cs, o) => ({ clients: [{ id: 'c', name: '가상' }], staff: [], months: { '2026-10': Object.assign({ visits: [], plans, cv: L.precheck.pack(cs) }, o) } }), go = (d) => F.list(d, '2026-10', '2026-10-31'); let n = 0; const id = () => `n${(n += 1)}`;
const old = v('01', { done: true, from: '10:00', to: '13:00', note: NOTE, rec: { it: [0, 6], sg: { w: 'M1 1L20 20' }, by: '본인' } });

test('정한 시간을 넘는 분은 모두 신체활동에 더한다', () => {
  const did = { 신체활동: 60, 정서지원: 30, '가사 및 일상생활': 90 }; assert.deepEqual(F.split(did, 180, 180, 192), { 신체활동: 72, 정서지원: 30, '가사 및 일상생활': 90 });
  assert.deepEqual(F.split({ ...did, 신체활동: 75 }, 180, 180, 180), did);   // 지난번에 넘겨 더한 15분은 빼고
  assert.deepEqual(F.split(did, 180, 120, 125), { 신체활동: 45, 정서지원: 20, '가사 및 일상생활': 60 });
  assert.equal(Object.values(F.split(did, 180, 180, 171)).reduce((a, b) => a + b), 171); assert.deepEqual(F.split({}, 180, 180, 180), {});
});
test('기록 없는 방문을 청구 시각으로 채우고 특이사항·실수·서명은 비운다', () => {
  const d = D([old, v('05'), v('06', { rf: 1, done: true, note: NOTE }), v('07')], [c('01', '10:00', '13:00'), c('05', '10:03', '13:10'), c('06', '10:00', '13:00'), c('08', '14:00', '17:00')]), g = go(d);
  assert.deepEqual(g.list.map((o) => [o.c.date.slice(8), !!o.p, o.from]), [['05', true, '2026-10-01'], ['08', false, '2026-10-06']]); assert.equal(g.lost, 1); assert.equal(F.apply(d, '2026-10', g.list, id), 2);
  const p = d.months['2026-10'].plans.find((x) => x.id === 'p05'), r = L.careRec.of(p); assert.equal(p.from, '10:03'); assert.equal(p.to, '13:10'); assert.equal(L.careRec.sum(r), 187); assert.equal(r.did['신체활동'], 67); assert.deepEqual(r.it, [0, 6]); assert.equal(r.memo, ''); assert.equal(r.wet, 0); assert.deepEqual(r.sg, {}); assert.equal(r.by, '');
  assert.equal(go(d).list.length, 0); assert.equal(d.months['2026-10'].plans.length, 5);   // 다시 열어도 두 번 채우지 않는다
  assert.equal(F.undo(d, '2026-10'), 2); assert.deepEqual(d.months['2026-10'].plans.map((x) => [x.id, x.done, !!x.rec]), [['p01', true, true], ['p05', false, false], ['p06', true, false], ['p07', false, false]]); assert.equal(go(d).list.length, 2);
});
test('지난 기록이 없으면 시각만 넣고, 청구 시각이 없는 달은 채우지 않는다', () => {
  const d = D([v('05')], [c('05', '10:00', '13:00', { bad: true })]), g = go(d); assert.equal(g.list[0].only, true); assert.equal(g.list[0].c.bad, true); F.apply(d, '2026-10', g.list, id); const p = d.months['2026-10'].plans[0]; assert.equal(p.to, '13:00'); assert.equal(p.rec, undefined); assert.equal(go(d).list.length, 0);
  assert.equal(go(D([v('05')], [])).has, false); assert.equal(F.list({ months: {} }, '2026-10', '2026-10-31').has, false);
});
test('목욕은 목욕 기록에서만, 두 번째 직원은 청구 실적에 한 사람뿐일 때만 가져온다', () => {
  const b = { service: 'bath', code: 'in' }, d = D([old, v('02', { ...b, done: true, from: '09:00', to: '10:00', rec: { place: '차량내 목욕', way: ['전신 입욕'], pre: [], post: ['몸단장'] } })], [c('01', '10:00', '13:00'), c('02', '09:00', '10:00', b), c('09', '09:00', '10:05', b)], { visits: [{ clientId: 'c', staffId: 's', service: 'bath', staffId2: 't' }] }), g = go(d);
  assert.equal(g.list.length, 1); assert.equal(g.list[0].with, 't'); F.apply(d, '2026-10', g.list, id); const p = d.months['2026-10'].plans[2]; assert.equal(p.staffId2, 't'); assert.equal(p.rec.place, '차량내 목욕'); assert.equal(L.careRec.of(p).memo, '');
});
test('서명을 받은 기록은 되돌리지 않는다', () => { const d = D([old, v('05')], [c('01', '10:00', '13:00'), c('05', '10:00', '13:00')]); F.apply(d, '2026-10', go(d).list, id); d.months['2026-10'].plans[1].rec.sg = { c: 'M1 1L2 2' }; assert.equal(F.undo(d, '2026-10'), 0); });
test('마감한 달은 방문 시각만 넣고 실적은 그대로 둔다', () => {
  ['sheet', 'client-import'].forEach((f) => require(`../assets/js/${f}.js`)); require('../assets/js/claims.js'); const d = D([], [], { closed: true, visits: [{ id: 'keep' }] }), no = 'L0000000001'; d.clients[0].no = no;
  const k = L.claims.times(d, { ym: '2026-10', lines: [{ client: { name: '가상', tail: L.clientImport.tailOf(no), no }, worker: '', service: 'care', code: '180', date: '2026-10-05', start: '10:00', end: '13:00', bad: false }] }); assert.equal(k, 1); assert.deepEqual(d.months['2026-10'].visits, [{ id: 'keep' }]); assert.equal(go(d).list.length, 1); assert.equal(d.clients.length, 1);
});
