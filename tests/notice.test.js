/* 급여내역 안내: 보낼 분, 기한, 보내지 않아도 되는 경우, 한꺼번에 적기, 평가 준비로 이어지기 */
const test = require('node:test'), assert = require('node:assert');
['tax-table', 'rates', 'engine', 'client-flow', 'staff-flow', 'docs', 'care-notes', 'leave', 'board', 'notice', 'eval', 'ready', 'papers'].forEach((f) => require(`../assets/js/${f}.js`)); const L = globalThis.LTC, T = L.notice, N = L.notes;
const v = (clientId, service, count) => ({ id: clientId + service, clientId, staffId: 's', service, code: '180', count }), c = (id, name, o) => Object.assign({ id, name, grade: '3', copay: 'general', flow: { service: { date: '2026-10-01' } } }, o);
const data = () => ({ org: {}, staff: [{ id: 's', name: '윤새봄' }], notes: [], snotes: [], meetings: [], clients: [c('a', '강보리', { guardian: '강나루', guardianRel: '딸' }), c('b', '나들꽃'), c('f', '한도담'), c('x', '안씀')], months: { '2026-11': { visits: [v('a', 'care', 20), v('a', 'bath', 4), v('b', 'care', 10), v('f', 'family', 20)], plans: [] }, '2026-12': { visits: [], plans: [{ id: 'p', clientId: 'a', staffId: 's', service: 'care', date: '2026-12-30' }] } } });
const rec = (o) => N.clean(Object.assign({ id: 'r', type: 'notice', clientId: 'a', date: '2026-12-05', kind: '문자' }, o)), st = (d, ym, t) => T.rows(d, ym, t).map((r) => [r.c.name, r.n, r.st, r.u]);
test('급여를 받은 분만, 기한은 다음 달 말일, 가족요양뿐이면 보내지 않아도 됨', () => {
  const d = data(); assert.deepEqual(st(d, '2026-11', '2026-12-10'), [['강보리', 24, 'todo', 'todo'], ['나들꽃', 10, 'todo', 'todo'], ['한도담', 20, 'skip', 'done']]);
  assert.equal(st(d, '2026-11', '2026-12-30')[0][3], 'soon'); assert.equal(st(d, '2026-11', '2027-01-01')[0][3], 'over'); assert.deepEqual(st(d, '2026-12', '2026-12-31'), [['강보리', 1, 'before', 'none']]); assert.equal(st(d, '2026-12', '2027-01-01')[0][2], 'todo'); assert.equal(T.rows(d, '2026-12', '2027-01-01')[0].by, '2027-01-31');
});
test('보낸 것은 급여 월로 묶고, 못 받았으면 다시, 공단 앱은 설치한 달부터', () => {
  const d = data(); d.notes = [rec({ x: { ym: '2026-10' } })]; assert.equal(st(d, '2026-11', '2026-12-10')[0][2], 'todo'); d.notes = [rec({ x: { ym: '2026-11' } })]; assert.equal(st(d, '2026-11', '2026-12-10')[0][2], 'sent');
  d.notes.push(rec({ id: 'q', date: '2026-12-08', x: { ym: '2026-11', got: '못 받음' } })); assert.deepEqual(st(d, '2026-11', '2026-12-10')[0].slice(2), ['again', 'soon']);
  d.notes = [rec({ kind: '공단 앱', date: '2026-11-20' })]; assert.equal(st(d, '2026-11', '2027-03-01')[0][2], 'app'); d.notes[0].date = '2026-12-01'; assert.equal(st(d, '2026-11', '2026-12-10')[0][2], 'todo');
});
test('새로 쓸 때 받는 분은 보호자, 다음부터는 지난번대로. 잘못된 급여 월은 버린다', () => {
  const d = data(), p = N.prefill('notice', d.clients[0], d, '2027-01-03'); assert.deepEqual([p.kind, p.x.ym, p.x.to, p.x.what.length], ['알림톡', '2026-12', '강나루 (딸)', 2]); assert.equal(N.prefill('notice', d.clients[1], d, '2026-12-03').x.to, '나들꽃 (본인)');
  d.notes = [rec({ x: { ym: '2026-11', to: '강산 (아들)', what: ['납부확인서'] } })]; const q = N.prefill('notice', d.clients[0], d, '2026-12-30'); assert.deepEqual([q.kind, q.x.ym, q.x.to, q.x.what[0]], ['문자', '2026-11', '강산 (아들)', '납부확인서']); assert.equal(rec({ x: { ym: '2026-13' } }).x.ym, undefined);
});
test('한꺼번에 적으면 할 일에서 빠지고, 대장과 엑셀에 그대로 나온다', () => {
  const d = data(); let i = 0; const duty = () => L.ready.duties(d, { today: '2026-12-30', year: '2026' }).find((x) => x.name === '급여내역 안내'); assert.equal(duty().left, '11월분 2명');
  assert.equal(T.addAll(d, { ym: '2026-11', date: '2026-12-05', kind: '알림톡', staffId: 's', what: ['급여제공내역', '급여제공기록지'] }, [{ id: 'a', to: '강나루 (딸)' }, { id: 'b', to: '나들꽃 (본인)' }], () => 'n' + (i += 1)), 2); assert.equal(duty().left, '');
  const h = L.papers.noticeBook(T.rows(d, '2026-11', '2026-12-30').filter((r) => r.recs.length), '2026-11', d); assert.match(h, /급여내역 안내 대장/); assert.match(h, /강나루 \(딸\)/); assert.match(h, /2026\.12\.05/);
  const rows = N.rowsOf(d.notes, d.clients, d.staff), back = N.merge([], rows, d.clients, d.staff, () => 'z' + (i += 1)); assert.deepEqual(back.list.map((r) => r.x), d.notes.map((r) => r.x));
});
test('평가 준비: 끝난 달만 보고, 빠진 달의 창을 연다', () => {
  const d = data(), g = (t) => L.ready.clientDocs(d.clients[0], d, { today: t, year: '2026' }).given; assert.deepEqual([g('2026-12-30').miss, g('2026-12-30').n.ym], [1, '2026-11']); d.notes = [rec({ x: { ym: '2026-11' } })]; assert.deepEqual([g('2026-12-30').st, g('2026-12-30').t], ['done', '12.05']);
  assert.equal(L.ready.clientDocs(d.clients[2], d, { today: '2026-12-30', year: '2026' }).given.st, 'none');
});
