/* 보호자 사정 질문지: 질문이 서류의 실제 칸에 닿는지, 답이 맞는 칸으로 가는지. 이름과 답은 모두 가상이다 */
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path'), J = path.join(__dirname, '../assets/js');
global.window = global; global.LTC = global.LTC || {}; ['tax-table.js', 'rates.js', 'engine.js', 'form-kit.js', 'form-specs.js', 'ask-form.js'].forEach((f) => require(path.join(J, f)));
const F = LTC.askForm, K = LTC.formKit, DOCS = ['need', 'fall', 'sore'];
test('질문마다 가리키는 서류의 칸이 있다', () => { F.QS.forEach((q) => F.mapsOf(q).forEach((m) => assert.ok(F.rowOf(m), `${q.id} ${m}`))); });
test('고른 답이 맞는 칸으로 간다', () => {
  const r = F.toForms({ by: 0, name: '강하늘', tall: '약 150cm', heavy: '45kg' }, { docs: DOCS, birth: '1941-03-15', date: '2027-01-01' }), say = (d, t) => { const x = r.list.find((l) => l.doc === d && l.row.label.replace(/\s/g, '').includes(t)); return x ? K.say(x.row, r.forms[d]) : ''; };
  assert.match(say('need', '면담자'), /보호자.*강하늘/); assert.match(say('need', '키/체중'), /150.*45.*20\.0/); assert.match(say('fall', '연령'), /80세/);
});
test('답이 없으면 칸을 지어내지 않고 직접 볼 칸으로 남긴다', () => { const r = F.toForms({}, { docs: DOCS, birth: '', date: '2027-01-01' }); DOCS.forEach((d) => assert.deepEqual(r.forms[d], {}, d)); assert.ok(F.rowsOf('fall', r, DOCS).every((x) => x.miss)); assert.ok(F.rowsOf('need', r, DOCS).length > 40); });
test('낙상·욕창만 보내면 욕구사정 질문은 나오지 않는다', () => { const l = F.secsFor(['fall', 'sore']).flatMap((s) => s.qs); assert.ok(l.length < F.QS.length); assert.deepEqual(F.toForms({ by: 0 }, { docs: ['fall', 'sore'] }).forms.need, undefined); });
test('이상한 답은 버린다', () => { assert.deepEqual(F.clean({ __proto__: { x: 1 }, zzz: 3, by: 99, med: '<b>' }), {}); });
test('본인이 답하면 돌보는 부담은 묻지 않는다', () => { const q = F.one('load'); assert.equal(F.shown(q, { by: 1, carer: 2 }), false); assert.equal(F.shown(q, { by: 0, carer: 2 }), true); });
