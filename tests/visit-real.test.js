/* 공단 '서비스관리자 전송내역' → 사회복지사 방문일정 확정. 이름과 번호는 모두 가상 */
const test = require('node:test'), assert = require('node:assert/strict');
global.LTC = undefined;
const LTC = require('../assets/js/trip.js');
const T = (LTC.trip || globalThis.LTC.trip);
let n = 0; const id = () => `n${n += 1}`, o = (x) => Object.assign({ newId: id, now: '2026-12-31 17:00' }, x);
const base = () => Object.assign(T.blank(), { plans: [Object.assign(T.newPlan('s1', '2026-11'), { visits: [
  { id: 'a', day: '2026-11-03', seq: 1, clientId: 'c1', jobs: ['duty'], consent: 'ok', consentFor: '2026-11-03 10:00' },
  { id: 'b', day: '2026-11-04', seq: 1, clientId: 'c2', jobs: [], consent: '', driveMin: 20 },
  { id: 'c', day: '2026-11-05', seq: 1, clientId: 'c3', jobs: [], consent: '' }] })] });
const at = (r, sid, cid) => (r.plans.find((p) => p.staffId === sid) || { visits: [] }).visits.filter((v) => v.clientId === cid).map((v) => [v.day, v.start, v.end, !!v.confirmedAt]);
const ROWS = [{ cid: 'c1', sid: 's1', date: '2026-11-03', start: '10:05', end: '10:30' }, { cid: 'c2', sid: 's1', date: '2026-11-10', start: '09:00', end: '09:20' }, { cid: 'c3', sid: 's2', date: '2026-11-05', start: '14:00', end: '14:20' }, { cid: 'c4', sid: 's1', date: '2026-11-03', start: '09:00', end: '09:25' }, { cid: 'c4', sid: 's1', date: '2026-11-03', start: '09:05', end: '09:40' }];

test('같은 날은 시각만, 다른 날은 옮겨서, 다른 직원 것은 간 사람에게, 없으면 새로 확정한다', () => {
  const t = base(), was = JSON.stringify(t), r = T.confirmReal(t, ROWS, o());
  assert.equal(JSON.stringify(t), was, '원래 자료는 그대로');
  assert.deepEqual(r.by, { '2026-11': { add: 1, fix: 1, move: 1, swap: 1, same: 0 } });
  assert.deepEqual([at(r, 's1', 'c1'), at(r, 's1', 'c2'), at(r, 's1', 'c3'), at(r, 's2', 'c3'), at(r, 's1', 'c4')], [[['2026-11-03', '10:05', '10:30', true]], [['2026-11-10', '09:00', '09:20', true]], [], [['2026-11-05', '14:00', '14:20', true]], [['2026-11-03', '09:00', '09:40', true]]]);
  assert.deepEqual(r.plans[0].visits.filter((v) => v.day === '2026-11-03').sort((a, b) => a.seq - b.seq).map((v) => v.clientId), ['c4', 'c1'], '그날 순서는 시각대로');
  assert.deepEqual(r.plans[0].visits.find((v) => v.id === 'a').jobs, ['duty']);
});
test('다시 올려도 두 번 들어가지 않고, 옮기지 않기로 하면 짜 둔 방문이 남는다', () => {
  const r = T.confirmReal(base(), ROWS, o()), again = T.confirmReal(Object.assign(base(), { plans: r.plans }), ROWS, o());
  assert.deepEqual(again.by['2026-11'], { add: 0, fix: 0, move: 0, swap: 0, same: 4 }); assert.equal(again.log.length, 0);
  const keep = T.confirmReal(base(), ROWS, o({ off: new Set(['s1|c2|2026-11-10', 's2|c3|2026-11-05']) }));
  assert.deepEqual(at(keep, 's1', 'c2'), [['2026-11-10', '09:00', '09:20', true], ['2026-11-04', undefined, undefined, false]].sort());
  assert.deepEqual([at(keep, 's1', 'c3').length, at(keep, 's2', 'c3').length], [1, 1]);
});
test('방문비율관리(제출) 파일: 쪽마다 칸이 밀려도 날짜와 시각을 읽고, 이름과 생년월일로 찾는다', () => {
  ['sheet', 'terms', 'client-import', 'staff-import', 'nhis'].forEach((f) => { try { require(`../assets/js/${f}.js`); } catch (e) { if (f === 'nhis') throw e; } });
  const L = globalThis.LTC, H = ['NO', '수급자', '생년월일', '급여유형', '방문자', '직종', '', '', '시작시간', '익일', '', '종료시간', '일자', '', '방문\n시작시간', '익일', '방문\n종료시간', '입력방법', '', '미방문사유', '시간외방문', '비율포함'], B = ['', '', '', '', ''];
  const rows = [B.concat('방문비율관리(제출)'), H, ['1', '가온', '1940-01-02', '방문요양', '한도담', '3.사회복지사', '', '', '08:30', 'N', '', '10:00', '2026-11-09', '', '09:32', 'N', '09:53', '자동', '', '', 'N', 'Y'], ['2', '가온', '1950-01-02', '방문요양', '한도담', '3.사회복지사', '', '08:30', 'N', '', '10:01', '2026-11-10', '09:32', 'N', '09:50', '직접', '', 'N', 'Y'], ['3', '나래', '1941-01-02', '방문요양', '', '', '', '', 'N', '', '', '', '', 'N', '', '', '', 'N']];
  assert.equal(L.nhis.kindOf(rows).kind, 'ratio'); const f = L.nhis.read(rows, '2026-12-31'); assert.deepEqual(f.list.map((x) => [x.date, x.time, x.end, x.cbirth]), [['2026-11-09', '09:32', '09:53', '1940-01-02'], ['2026-11-10', '09:32', '09:50', '1950-01-02']]);
  const d = { clients: [{ id: 'c1', name: '가온', birth: '1940-01-02', no: 'L1' }, { id: 'c2', name: '가온', birth: '1950-01-02' }], staff: [{ id: 's1', name: '한도담' }], months: {} }, p = L.nhis.planVisits([f], d, () => [], id);
  assert.deepEqual(p.sent.map((x) => [x.cid, x.sid, x.date, x.start]), [['c1', 's1', '2026-11-09', '09:32'], ['c2', 's1', '2026-11-10', '09:32']]);
});
test('한 달에 두 번 간 것과 두 분이 함께 간 것은 모두 확정하고, 시각이 겹쳐도 막지 않는다', () => {
  const r = T.confirmReal(T.blank(), [{ cid: 'c1', sid: 's1', date: '2026-11-03', start: '07:30', end: '08:00' }, { cid: 'c2', sid: 's1', date: '2026-11-03', start: '07:50', end: '08:10' }, { cid: 'c1', sid: 's1', date: '2026-11-20', start: '10:00', end: '' }, { cid: 'c1', sid: 's2', date: '2026-11-03', start: '07:30', end: '08:00' }], o());
  assert.equal(r.by['2026-11'].add, 4); assert.deepEqual(at(r, 's1', 'c1')[1], ['2026-11-20', '10:00', '10:20', true], '끝난 시각이 없으면 20분 뒤');
  const E = { cid: 'c9', sid: 's1', date: '2026-11-21', start: '10:00', end: '' }, bare = Object.assign(T.blank(), { plans: [Object.assign(T.newPlan('s1', '2026-11'), { visits: [{ id: 'z', day: E.date, seq: 1, clientId: 'c9', start: '10:00', end: '', src: 'nhis', confirmedAt: 'x' }] })] });
  assert.deepEqual(at(T.confirmReal(bare, [E], o()), 's1', 'c9'), [['2026-11-21', '10:00', '10:20', true]], '전에 비워 둔 것도 채운다'); const line = T.dayLine(r.plans[0], '2026-11-03', { c1: { name: '가', addr: '가로 1' }, c2: { name: '나', addr: '나로 1' } }, T.blank());
  assert.deepEqual(line.stops.map((s) => s.state), ['ok', 'ok']);
});
