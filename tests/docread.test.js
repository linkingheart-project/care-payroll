const test = require('node:test'), assert = require('node:assert/strict');
globalThis.window = globalThis;
const load = (n) => { try { require(`../assets/js/${n}.js`); } catch (e) { if (!/document/.test(String(e))) throw e; } };
['tax-table', 'rates', 'engine', 'sheet', 'client-import', 'staff-import', 'docs', 'client-flow', 'staff-flow', 'care-notes', 'docread'].forEach(load);
const D = globalThis.LTC.docread, today = '2026-12-30';
const clients = [{ id: 'c1', name: '김가상', no: 'L0012345678', grade: '4', copay: 'general', certTo: '2026-10-31' }, { id: 'c2', name: '박시험', birth: '1940-02' }, { id: 'c3', name: '박시험', birth: '1938-05' }], staff = [{ id: 's1', name: '이모의' }, { id: 's2', name: '한여름' }];
const o = (who, x) => Object.assign({ who, people: who === 'client' ? clients : staff, staff, today, owner: '한여름' }, x);
test('인정서: 사람·등급·유효기간을 읽고 넣으면 수급자 정보가 바뀐다', () => {
  const r = D.read('장기요양인정서\n성명 김가상\n장기요양인정번호 L0012345678-101\n장기요양등급: 3등급\n유효기간 2026.11.01 ~ 2028.10.31\n발급일 2026년 10월 20일', '스캔1.pdf', o('client'));
  assert.equal(r.kind, 'certi'); assert.equal(r.pid, 'c1'); assert.equal(r.v.grade, '3'); assert.equal(r.until, '2028-10-31'); assert.equal(r.date, '2026-10-20'); assert.deepEqual(r.ask, []);
  const data = { clients: JSON.parse(JSON.stringify(clients)), staff, notes: [], snotes: [], months: {} }; let n = 0;
  const a = D.apply(data, Object.assign(r, { who: 'client', name: '스캔1.pdf' }), today, () => `n${n += 1}`); assert.equal(a.act, 'new'); assert.equal(data.clients[0].certTo, '2028-10-31'); assert.equal(data.clients[0].docs.length, 1);
});
test('같은 이름이 둘이면 고르지 않고, 생년월일이 있으면 가린다', () => {
  const a = D.read('낙상위험도 평가\n수급자명 박시험\n평가일 2026-11-02\n총점 8', 'a.pdf', o('client')); assert.equal(a.pid, ''); assert.equal(a.many.length, 2); assert.ok(a.ask.includes('who-many')); assert.equal(a.v.score, '8');
  assert.equal(D.read('낙상위험도 평가\n수급자명 박시험\n생년월일 1938년 5월 3일\n평가일 2026-11-02\n총점 8', 'a.pdf', o('client')).pid, 'c3');
});
test('직원 서류: 건강검진과 근로계약서, 다른 쪽 자료는 알려 준다', () => {
  const h = D.read('일반건강검진 결과통보서\n성명 이모의\n검진일 2026.03.04\n종합판정: 정상', 'b.jpg', o('staff')); assert.equal(h.kind, 'health'); assert.equal(h.pid, 's1'); assert.equal(h.date, '2026-03-04'); assert.ok(h.v.result);
  assert.equal(D.read('표준근로계약서\n근로자 이모의\n계약일 2026.01.02', 'c.pdf', o('staff')).kind, 'labor');
  assert.equal(D.read('범죄경력조회 회신서\n성명 이모의\n회신일 2026.01.02', 'c.pdf', o('client')).other, 'staff');
});
test('읽지 못한 날짜와 종류는 비워 두고 까닭을 남긴다', () => { const r = D.read('아무 글', 'x.pdf', o('client')); assert.equal(r.kind, ''); assert.equal(r.pid, ''); assert.equal(r.date, ''); assert.ok(['kind', 'who', 'date'].every((k) => r.ask.includes(k))); });
test('같은 파일을 다시 넣으면 겹쳐 넣지 않는다', () => {
  const data = { clients: [], staff: JSON.parse(JSON.stringify(staff)), notes: [], snotes: [], months: {} }, r = { who: 'staff', kind: 'health', pid: 's1', date: '2026-03-04', from: '', until: '', v: { kind: '일반 건강검진', result: '정상' }, name: 'b.jpg' }; let n = 0; const id = () => `n${n += 1}`;
  const a = D.apply(data, r, today, id); a.box.file = { name: 'b.jpg', path: 'p' }; assert.equal(D.apply(data, r, today, id).act, 'same'); assert.equal(data.snotes.length, 1);
});
