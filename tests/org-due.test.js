const test = require('node:test'), assert = require('node:assert/strict'), path = require('path');
['tax-table', 'rates', 'engine', 'client-flow', 'staff-flow', 'schedule', 'docs', 'weekly', 'agree', 'care-notes', 'equip', 'leave', 'org-due', 'board', 'ready'].forEach((f) => require(path.join(__dirname, '../assets/js', f + '.js')));
const L = globalThis.LTC, O = L.orgDue, T = '2026-12-31';
test('기한: 변경신고 14일, 계좌 15일, 폐업 30일 전, 산업재해 한 달, 열람 10일', () => {
  const s = (type, date, x, at) => O.state({ type, date, x: x || {} }, at || T);
  assert.deepEqual(s('change', '2026-12-20'), { u: 'soon', t: '신고하기', by: '2027-01-03' }); assert.equal(s('change', '2026-12-01').u, 'over'); assert.equal(s('change', '2026-12-01', { sent: '2026-12-10' }).u, 'done');
  assert.equal(s('account', '2026-12-20').by, '2027-01-04'); assert.equal(s('close', '2027-03-31').by, '2027-03-01'); assert.equal(s('view', '2026-12-25').by, '2027-01-04'); assert.equal(s('view', '2026-12-01', { late: '2026-12-08' }).u, 'done');
  assert.equal(s('harm', '2026-12-10', { rest: '1' }).u, 'done'); assert.equal(s('harm', '2027-01-31', { rest: '3' }).by, '2027-02-28');
});
test('유출은 신고 대상일 때만 신고가 남고, 위험성평가는 끝내지 않은 대책이 남는다', () => {
  assert.deepEqual(O.left({ type: 'leak', x: { told: T } }), []); assert.deepEqual(O.left({ type: 'leak', x: { told: T, need: ['1천 명 이상'] } }).map((x) => x[0]), ['sent']);
  const risk = (end) => ({ type: 'risk', date: T, x: { told: T, rows: [['욕실', '미끄러짐', '줄여야 함', '매트', '김하나', end], ['현관', '턱', '괜찮음', '', '', '']] } });
  assert.deepEqual(O.left(risk('')).map((x) => x[0]), ['fix']); assert.deepEqual(O.left(risk(T)), []); assert.equal(O.keepTo(risk(T)), '2029-12-31');
});
test('저장: 모르는 값은 버리고, office 안에만 둔다', () => {
  const d = { office: { docs: { a: 1 } } }; assert.equal(O.put(d, { type: 'zzz', date: T }), null);
  O.put(d, { id: 'a', type: 'account', date: T, x: { what: '비밀번호', sent: '어제', paper: ['인감증명서', '사진'] } }); assert.deepEqual(d, { office: { docs: { a: 1 }, dues: [{ id: 'a', type: 'account', date: T, x: { paper: ['인감증명서'] } }] } }); O.drop(d, 'a'); assert.deepEqual(d.office.dues, []);
});
test('퇴사: 14일 안에 임금과 퇴직금, 합의하면 그날까지. 예전 퇴사자는 새로 빨갛게 만들지 않는다', () => {
  const s = (leave, out) => O.outPay({ leave, flow: { out } }, T); assert.deepEqual(s('2026-12-20'), { u: 'soon', t: '임금·퇴직금 주기', by: '2027-01-03' }); assert.equal(s('2026-12-10', { wage: '2026-12-15' }).t, '퇴직금 주기'); assert.equal(s('2026-12-10', { wage: '2026-12-15', none: true }).u, 'done');
  assert.equal(s('2026-12-10', { agree: '2026-12-11', until: '2027-01-31' }).by, '2027-01-31'); assert.equal(s('2025-05-01').u, 'old');
  const data = { org: {}, clients: [], staff: [{ id: 's', name: '김하나', join: '2024-01-01', leave: '2026-12-10' }], months: {}, notes: [], snotes: [], equip: [] }; const j = L.ready.duties(data, { today: T, ym: '2026-12' }).find((r) => /임금·퇴직금/.test(r.name)); assert.deepEqual([j.u, j.names], ['over', ['김하나']]);
});
test('연차 촉진: 끝나기 6개월 전부터 열흘 안에 알리고, 답이 없으면 두 달 전까지 정해 알린다', () => {
  const s = { id: 's', join: '2024-07-05' }, d = (v) => ({ org: {}, snotes: [], months: {}, leaveSet: v ? { s: { 'p:2026-07-05': v } } : {} });
  assert.equal(O.push(s, d(), '2027-01-04'), null); const a = O.push(s, d(), '2027-01-05'); assert.deepEqual([a.left, a.step, a.u], [15, ['남은 날 알리기', '2027-01-14'], 'todo']); assert.equal(a.setBy, '2027-05-05');
  assert.equal(O.push(s, d({ ask: '2027-01-06' }), '2027-01-20').step[0], '쓸 날 정해 알리기'); assert.equal(O.push(s, d({ ask: '2027-01-06', got: '2027-01-10' }), '2027-01-20').done, true);
});
test('복지용구 정기점검: 빌린 다음 달부터 매월, 분기마다 한 번은 방문', () => {
  const c = { id: 'c', name: '강보리' }, eq = [{ clientId: 'c', kind: 'rent', itemId: 'ebed', date: '2026-08-10', to: '' }], n = (date, method, x) => ({ type: 'gear', clientId: 'c', date, method, x }), V = (l, t) => L.equip.visits(eq, l, c, '2026', t || T);
  const v = V([n('2026-09-03', '유선'), n('2026-10-05', '방문'), n('2026-12-02', '유선')]); assert.deepEqual(v.months.map((m) => m.u).slice(7), ['none', 'done', 'done', 'over', 'done']); assert.deepEqual(v.quarters.map((q) => q.u), ['none', 'none', 'over', 'done']); assert.equal(v.lack, false);
  assert.equal(V([n('2026-12-02', '유선')]).lack, true); assert.equal(V([n('2026-12-02', '유선', { noGo: '입원' })]).lack, false); assert.equal(V([], '2026-12-01').lack, true);
});
