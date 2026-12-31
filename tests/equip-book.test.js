/* 복지용구 대장: 제품관리대장의 줄, 갱신·회수·소독, 연장대여, 수리, 평가 지표 */
const test = require('node:test'), assert = require('node:assert'), path = require('node:path');
['rates', 'engine', 'equip', 'equip-book', 'eval'].forEach((f) => require(path.join(__dirname, '../assets/js', f + '.js')));
const L = globalThis.LTC, B = L.equipBook, T = '2027-06-15';
const rent = (o) => Object.assign({ id: 'r', clientId: 'c', itemId: 'ebed', kind: 'rent', date: '2026-02-01', to: '2027-01-31', product: '가상침대', code: 'E000' }, o);
const full = { date: '2026-02-01', deliver: '기관 직배송', by: 's', how: '방문', place: '가상시 1', who: '나들꽃', rel: '딸', told: true };
test('제품관리대장: 대여·갱신·회수가 한 줄씩, 빠진 필수 칸을 짚는다', () => {
  const r = rent({ set: full }); B.renew(r, -1, { date: '2027-01-20', from: '2027-02-01', to: '2028-01-31' }); assert.equal(r.to, '2028-01-31');
  B.giveBack(r, { date: '2027-05-10', deliver: '기관 직배송', by: 's' }); assert.equal(r.to, '2027-05-10');
  const E = B.events([r]); assert.deepEqual(E.map((e) => [e.name, e.date]), [['회수', '2027-05-10'], ['대여 갱신', '2027-01-20'], ['대여', '2026-02-01']]);
  assert.equal(E[2].to, '2027-01-31'); assert.ok(E.every((e) => !e.goods.length && !e.set.length)); assert.equal(B.washLeft([r]).length, 1); r.clean = { date: '2027-05-12' }; assert.equal(B.washLeft([r]).length, 0);
  B.dropBack(r); assert.equal(r.to, '2028-01-31'); assert.ok(!r.clean && !r.back); B.dropRenew(r, 0); assert.equal(r.to, '2027-01-31'); assert.ok(!r.renew);
  const e = B.events([rent({ code: '' })])[0]; assert.deepEqual(e.goods, ['제품코드', '배송구분']); assert.ok(e.set.includes('사용법 설명'));
});
test('택배로 보낸 것은 전화 설명으로 갈음하지 못한다', () => { assert.ok(B.events([rent({ set: Object.assign({}, full, { deliver: '택배 배송', how: '유선' }) })])[0].bad); assert.ok(!B.events([rent({ set: Object.assign({}, full, { deliver: '택배 배송' }) })])[0].bad); });
test('연장대여: 사용 가능 햇수가 끝난 뒤 그 반까지, 동의서와 점검이 있어야 한다', () => {
  const r = rent({ date: '2017-02-01', to: '' }), x = B.extOf(r, T); assert.deepEqual([x.end, x.max, x.u, x.t], ['2027-01-31', '2032-01-31', 'over', '동의서 받기']);
  r.ext = [{ id: 'x', date: '2027-01-20', from: '2027-02-01', to: '2028-01-31', fit: '적합', checkAt: '2027-01-20', checkBy: 's', agreed: true, signer: '나들꽃', signed: '2027-01-20' }]; assert.equal(B.extOf(r, T).u, 'done');
  r.ext[0].signed = ''; assert.deepEqual([B.extOf(r, T).u, B.extOf(r, T).t], ['todo', '서명받은 날']); r.ext[0].fit = '부적합'; assert.equal(B.extOf(r, T).u, 'over'); assert.equal(B.extOf(rent({ kind: 'buy' }), T), null);
});
test('수리 기록은 계약으로 세지 않고, 평가 준비가 모자란 것을 모은다', () => {
  const fix = B.cleanFix({ id: 'f', date: '2027-03-02', clientId: 'c', itemId: 'ebed', product: '가상침대', code: 'E000', what: '리모컨 고장' }); assert.ok(fix); assert.equal(B.cleanFix({ date: '2027-03-02', what: ' ' }), null);
  const c = { id: 'c', name: '나들꽃' }, r = rent({ to: '' }), data = { clients: [c], notes: [], equip: [r, fix] }; assert.equal(B.deals(data.equip).length, 1); assert.equal(L.equip.summary(data.equip, c, T).list.length, 1);
  const k = B.check(data, '2027', T); assert.deepEqual([k.fix.need, k.fix.done, k.visit.need, k.visit.done, k.goods.need, k.ext.need], [1, 0, 1, 0, 0, 0]); fix.doneAt = '2027-03-03'; fix.did = '리모컨 바꿈'; assert.equal(B.check(data, '2027', T).fix.done, 1);
});
test('복지용구 평가지표 10개, 100점', () => { const l = L.evals.ITEMS.equip; assert.equal(l.length, 10); assert.equal(l.reduce((a, i) => a + i.pts, 0), 100); assert.deepEqual(l.filter((i) => i.isNew).map((i) => i.no), [10]); });
