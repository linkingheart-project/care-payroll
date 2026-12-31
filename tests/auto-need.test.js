/* 기초평가 자동작성. 이름과 내용은 모두 지어낸 것이다 */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
['tax-table', 'rates', 'engine', 'form-kit', 'form-specs', 'gather', 'auto-duty', 'need-lines', 'med-read', 'auto-need'].forEach((f) => require(path.join(__dirname, '../assets/js', f + '.js')));
const LTC = globalThis.LTC, N = LTC.autoNeed, K = LTC.formKit, R = K.rowsOf(K.SPECS.need), k = (s, re) => R.find((r) => r.type !== 'h' && r.secNo === s && re.test(r.label)).key, sec = (w, n) => { const t = (w.rows.find((r) => r.id === `s${n}`) || {}).value; return t === undefined ? t : t.replace(/^[\s\S]*?판단근거: /, ''); };
const P = (t, l) => Object.fromEntries(K.rowsOf(K.SPECS[t]).filter((r) => r.type === 'p' || r.type === 'n').map((r, i) => [r.key, l[i]]).filter((q) => q[1] !== undefined));
const F = { [k(1, /순환/)]: [0], [k(2, /세수/)]: 0, [k(2, /화장실/)]: 1, [k(2, /몸 씻/)]: 3, [k(3, /^보행상태/)]: [1], [k(3, /보장구/)]: [0], [k(5, /인지기능/)]: [1], [k(5, /인지기능/) + '>1']: [0], [k(6, /동거인/)]: [1] };

test('체크하지 않은 구역은 글을 만들지 않고 없음으로 쓰지도 않는다', () => {
  const w = N.write(F, {}); assert.equal(sec(w, 4), undefined); assert.equal(sec(w, 7), undefined); assert.ok(w.ask.some((t) => /만들지 않은 글: 간호관리, 거주환경, 희망하는 서비스/.test(t))); assert.ok(!/행동증상/.test(sec(w, 5))); assert.ok(w.ask.some((t) => /행동증상/.test(t))); assert.deepEqual(N.write({}, {}).rows, []);
});
test('도움 수준을 묶어 한 문장으로 쓰고 조사를 맞춘다', () => {
  assert.match(sec(N.write(F, {}), 2), /^면담 결과 세수는 스스로 할 수 있는 것으로 확인됨\n화장실 이용은 기억력 저하로 지시나 준비 도움이 필요한 상태임\n몸 씻기는 스스로 하지 못하여 전적인 도움이 필요한 상태임\n/); assert.match(sec(N.write(F, {}), 3), /^관찰 결과 지팡이를 사용하여 스스로 보행할 수 있는 것으로 확인됨\n/); assert.match(sec(N.write(F, {}), 5), /^면담 결과 단기 기억력 저하가 있는 것으로 확인됨\n/);
});
test('같은 것을 체크하면 언제나 같은 글이고, 구역마다 맺는말이 다르다', () => {
  const a = N.write(F, { grade: '3등급' }), b = N.write(JSON.parse(JSON.stringify(F)), { grade: '3등급' }); assert.deepEqual(a, b); const ends = a.rows.map((r) => r.value.split('\n').pop()); assert.equal(new Set(ends).size, ends.length); assert.match(sec(a, 9), /^본 수급자는 3등급으로 고혈압을 앓고 있으며 기억력 저하와 보행 불안정이 함께 확인되는 상태임\n/);
});
test('면담에서 들은 말과 본 것은 말한 사람을 밝혀 넣는다', () => {
  const w = N.write(F, { memo: { 3: { client: '계단에서 무릎이 아파요' }, 6: { keeper: '주말마다 가요' } } }); assert.match(sec(w, 3), /면담 중 수급자가 계단에서 무릎이 아프다고 진술함(\n|$)/); assert.match(sec(w, 6), /보호자 상담 결과/); assert.ok(w.rows.find((r) => r.id === 's3').why.some((t) => /수급자가 한 말/.test(t)));
});
test('지난 욕구사정과 견주어 달라진 도움은 종합의견에 한 번만 쓴다', () => {
  const w = N.write(F, { last: Object.assign({}, F, { [k(2, /화장실/)]: 0 }) }); assert.match(sec(w, 9), /지난 욕구사정에 비해 화장실 이용에 필요한 도움이 늘었음/); assert.ok(!/지난 욕구사정/.test(w.rows.slice(0, -1).map((r) => r.value).join())); assert.ok(!/지난 욕구사정/.test(sec(N.write(F, { last: F }), 9)));
});
test('서로 맞지 않는 체크를 알린다', () => {
  assert.ok(N.write({ [k(1, /^보유질환$/)]: [0], [k(1, /순환/)]: [0] }, {}).ask.some((t) => /함께 체크/.test(t))); assert.ok(N.write({ [k(3, /^보행상태/)]: [0], [k(3, /실내 보행/)]: 3 }, {}).ask.some((t) => /보행상태/.test(t))); assert.ok(N.write({ [k(3, /낙상/)]: [0] }, { fall: P('fall', [0, 0, 0, 2]) }).ask.some((t) => /낙상경험/.test(t)));
});
test('비어도 되는 칸은 확인 필요에 넣지 않는다', () => {
  assert.deepEqual(N.blank({ [k(4, /통증간호/)]: [0] }, 4).filter((x) => /통증/.test(x)), []); assert.equal(N.blank({ [k(4, /통증간호/)]: [1] }, 4).filter((x) => /통증/.test(x)).length, 2); assert.ok(!N.blank(F, 1).some((x) => /보유질환$|뇌신경계$/.test(x)));
});
test('위험도 특이사항은 높은 항목을 이유로 들고, 사고나 진단으로 쓰지 않는다', () => {
  const f = N.risk('fall', P('fall', [3, 0, 3, 0, 1, 2, 4]), {}); assert.match(f.rows[0].value, /^여러 약의 복용과 보행장애가 확인되고 화장실 이용에 도움이 필요하여 이동 시 부축/); assert.ok(!/넘어졌|사고/.test(f.rows[0].value)); assert.ok(f.ask.some((t) => /낙상 사고 기록/.test(t)));
  assert.match(N.risk('sore', P('sore', [4, 4, 4, 4, 4, 3]), {}).rows[0].value, /확인되지 않아/); const c = N.risk('cog', P('cog', [4, 1, 2, 1, 2, 1, 1, 2, 2, 3, 3, 1]), {}); assert.match(c.rows[0].value, /기억력에서 어려움/); assert.ok(!/치매/.test(c.rows[0].value)); assert.deepEqual(N.risk('fall', {}, {}).rows, []);
  assert.ok(N.risk('fall', P('fall', [3]), {}).ask[0].startsWith('고르지 않은 항목')); assert.equal(f.rows[0].both, true);
});
