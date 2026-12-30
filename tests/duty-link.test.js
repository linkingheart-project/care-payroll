const { test } = require('node:test'), assert = require('node:assert');
require('../assets/js/care-notes.js');
const N = globalThis.LTC.notes;
let n = 0; const id = () => `n${(n += 1)}`;
const duty = (more) => N.put([], Object.assign({ clientId: 'c1', type: 'duty', date: '2026-12-10', staffId: 's1', kind: '방문요양', text: '잘 지내심' }, more), id);

test('업무수행일지를 쓰면 상담일지가 만들어지고 서로 이어진다', () => {
  const d = duty(), k = N.linkConsult(d.list, d.rec, { text: '식사를 잘 하심', action: '다음 달 확인' }, null, id);
  assert.equal(k.act, 'new'); assert.equal(k.list.length, 2);
  assert.equal(k.consult.date, '2026-12-10'); assert.equal(k.consult.staffId, 's1'); assert.equal(k.consult.kind, '방문상담(요양)'); assert.equal(k.consult.method, '방문');
  assert.equal(k.consult.text, '식사를 잘 하심'); assert.equal(k.duty.link, k.consult.id); assert.equal(k.consult.link, k.duty.id);
});
test('다시 저장하면 새로 만들지 않고 맞추며, 상담일지에서 고친 글은 그대로 둔다', () => {
  const d = duty(), a = N.linkConsult(d.list, d.rec, { text: '처음', action: '' }, null, id);
  const b = N.linkConsult(a.list, Object.assign({}, a.duty, { date: '2026-12-11' }), { text: '바꿈', action: '조치' }, { text: '처음', action: '' }, id);
  assert.equal(b.list.length, 2); assert.equal(b.consult.text, '바꿈'); assert.equal(b.consult.date, '2026-12-11'); assert.equal(b.act, 'sync');
  const own = b.list.map((x) => (x.id === b.consult.id ? Object.assign({}, x, { text: '직접 고침' }) : x));
  const c = N.linkConsult(own, b.duty, { text: '또 바꿈', action: '조치' }, { text: '바꿈', action: '조치' }, id);
  assert.equal(c.consult.text, '직접 고침'); assert.equal(c.list.length, 2);
});
test('같은 날 이미 쓴 상담일지가 있으면 그것과 잇고 글을 덮지 않는다', () => {
  const d = duty({ kind: '방문목욕' }), w = N.put(d.list, { clientId: 'c1', type: 'consult', date: '2026-12-10', staffId: 's2', kind: '상담(목욕)', text: '먼저 쓴 글' }, id);
  const k = N.linkConsult(w.list, d.rec, { text: '넘어온 글', action: '조치' }, null, id);
  assert.equal(k.act, 'join'); assert.equal(k.list.length, 2); assert.equal(k.consult.text, '먼저 쓴 글'); assert.equal(k.consult.action, '조치');
  const o = N.put(d.list, { clientId: 'c2', type: 'consult', date: '2026-12-10', kind: '상담(목욕)', text: '다른 분' }, id);
  assert.equal(N.linkConsult(o.list, d.rec, { text: 'x', action: '' }, null, id).list.length, 3);
});
