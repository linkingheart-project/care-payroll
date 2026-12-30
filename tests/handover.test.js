/* 배정·인계와 종결 서류: 바뀐 담당 찾기, 14일 상담, 종결 중 */
const test = require('node:test'), assert = require('node:assert');
const L = require('../assets/js/engine.js'); ['client-flow', 'staff-flow', 'docs', 'care-notes', 'board'].forEach((f) => Object.assign(L, require(`../assets/js/${f}.js`)));
const N = L.notes, B = L.board, T = '2026-12-30';
const v = (staffId, count, service, staffId2) => ({ clientId: 'c', staffId, staffId2, service: service || 'care', code: '180', count });
const staff = [{ id: 'a', name: '정다온' }, { id: 'b', name: '한결' }, { id: 'd', name: '온누리' }], cli = (flow) => ({ id: 'c', name: '강보리', grade: '3', copay: 'general', flow: Object.assign({ contract: { date: '2024-03-01' }, service: { date: '2024-03-03' } }, flow) });
const data = (o) => Object.assign({ clients: [cli()], staff, notes: [], snotes: [], months: { '2026-10': { visits: [v('a', 20)] }, '2026-11': { visits: [v('b', 18), v('d', 2)] } } }, o);
test('바뀐 담당: 절반 이상 맡은 새 직원만, 대신 간 직원·처음 쓰는 급여·오래된 달은 빼고, 인계를 적으면 사라짐', () => {
  const D = data(); assert.deepEqual(N.moved(D.clients[0], D, T), [{ svc: '방문요양', from: 'a', to: 'b', ym: '2026-11' }]);
  assert.deepEqual(N.moved(D.clients[0], D, '2027-03-01'), []);
  D.notes.push({ id: 'n', type: 'assign', kind: '직원 변경', clientId: 'c', date: '2026-10-31', x: { to: 'b', start: '2026-11-02' } }); assert.deepEqual(N.moved(D.clients[0], D, T), []);
  D.months['2026-11'].visits.push(v('d', 4, 'bath', 'a')); assert.deepEqual(N.moved(D.clients[0], D, T), []);
  D.months['2026-10'].visits.push(v('b', 4, 'bath', 'a')); assert.deepEqual(N.moved(D.clients[0], D, T).map((m) => [m.svc, m.from, m.to]), [['방문목욕', 'b', 'd']]); // 2인 목욕에서 한 명만 바뀜
});
test('14일 상담: 첫 급여일부터 센 14일째까지, 상담을 쓰면 끝, 처음 배정은 없음', () => {
  const r = { id: 'n', type: 'assign', kind: '직원 변경', clientId: 'c', date: '2026-12-18', x: { to: 'b', start: '2026-12-20' } }, c = cli();
  assert.equal(N.talkAfter(c, [r], T).by, '2027-01-02'); assert.equal(N.talkAfter(c, [r], '2026-12-19'), null); assert.equal(N.talkAfter(c, [Object.assign({}, r, { kind: '처음 배정' })], T), null);
  assert.ok(N.talkAfter(c, [r, { clientId: 'c', type: 'consult', kind: '방문상담(요양)', date: '2026-12-22' }], T)); assert.equal(N.talkAfter(c, [r, { clientId: 'c', type: 'consult', kind: '직원변경 상담', date: '2026-12-22' }], T), null);
  const w = B.workOf(c, data({ notes: [r], months: {} }), { today: T }); assert.ok(w.by.case.list.some((x) => x.text === '직원변경 상담 쓰기' && x.n.kind === '직원변경 상담' && x.u === 'soon'));
});
test('종결: 서류를 쓰면 종결 중, 남은 서류까지 쓰면 종결, 전에 종결한 분은 그대로 종결', () => {
  const old = cli({ end: { date: '2026-05-01' } }); assert.equal(B.stageOf(old, { notes: [] }), '종결');
  const c = cli(), notes = [], put = (type, date, x) => { const r = N.clean({ id: type, type, clientId: 'c', date, x, kind: '이용자 신청' }); notes.push(r); N.touchFlow(c, r); return r; }, D = data({ clients: [c], notes });
  put('close', '2026-12-26', { why: '타기관 이용', where: '가상센터', 없는칸: 1 }); assert.deepEqual(notes[0].x, { why: '타기관 이용', where: '가상센터' }); assert.deepEqual(c.flow.end, { date: '2026-12-26', memo: '타기관 이용 · 가상센터', rec: 'close' });
  assert.equal(B.stageOf(c, D), '종결 중'); assert.deepEqual(B.workOf(c, D, { today: T }).by.end.list.map((x) => x.text), ['연계기록지 쓰기', '정산·서류 확인 쓰기']); const w = B.workOf(c, D, { today: T }); assert.equal(w.all.length, 2); assert.ok(w.by.end.list.every((x) => w.all.includes(x))); // 탭의 할 일 단추가 전체 목록에서 자기 자리를 찾는다
 
  put('settle', '2026-12-28', { pay: '정산 완료', done: ['서류 보관', '엉뚱'] }); assert.deepEqual(notes[1].x.done, ['서류 보관']); assert.equal(B.stageOf(c, D), '종결 중'); put('transfer', '2026-12-28', { org: '가상센터' }); assert.equal(B.stageOf(c, D), '종결');
  notes[0].x.why = '사망'; assert.equal(N.closing(c, notes).need, 'no');
  const again = L.clientFlow.reopen(c, '2026-12-29'); assert.equal(N.closing(again, notes).close, null); assert.notEqual(B.stageOf(again, D), '종결');
});
test('첫 급여일: 비어 있을 때만 이용 시작일로, 앞으로의 날이면 아직 시작 준비', () => {
  const c = { id: 'c', flow: { contract: { date: '2026-12-28' } } }, r = N.clean({ type: 'assign', clientId: 'c', date: '2026-12-29', kind: '처음 배정', x: { to: 'a', start: '2027-01-04' } });
  N.touchFlow(c, r); assert.equal(c.flow.service.date, '2027-01-04'); assert.equal(B.stageOf(c, { notes: [], months: {} }, T), '시작 준비'); assert.equal(B.stageOf(c, { notes: [], months: {} }, '2027-01-04'), '이용 중');
  r.x.start = '2027-01-10'; N.touchFlow(c, r); assert.equal(c.flow.service.date, '2027-01-04');
});
test('미리 채우기: 욕구사정의 상태를 인계 창에, 옮겨 가는 곳을 연계기록지에', () => {
  const D = data({ notes: [{ id: 'k', type: 'need', clientId: 'c', date: '2026-02-01', areas: { '신체 상태': '부축 필요', '질병': '고혈압', '가족 및 환경': '배우자와 둘이 삶' } }] }), p = N.prefill('assign', D.clients[0], D, T);
  assert.equal(p.kind, '직원 변경'); assert.deepEqual([p.x.from, p.x.to, p.x.body, p.x.ill, p.x.home], ['a', 'b', '부축 필요', '고혈압', '배우자와 둘이 삶']);
  delete D.months['2026-10']; const q = N.prefill('assign', D.clients[0], D, T); assert.deepEqual([q.kind, q.x.from, q.x.to], ['직원 변경', 'b', undefined]); assert.equal(N.prefill('assign', { id: 'z', flow: {} }, D, T).kind, '처음 배정');
  D.notes.push({ id: 'e', type: 'close', clientId: 'c', date: '2026-12-26', x: { where: '가상센터' } }); assert.equal(N.prefill('transfer', D.clients[0], D, T).x.org, '가상센터'); assert.match(N.prefill('transfer', D.clients[0], D, T).x.state, /부축 필요/);
});
