/* 인정번호 뒤의 발행번호와 시퀀스 번호. 번호는 모두 지어낸 것이다 */
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
global.localStorage = global.localStorage || { getItem() { return null; }, setItem() {}, removeItem() {} };
['tax-table', 'rates', 'engine', 'pack', 'store', 'sheet', 'client-import', 'client-flow', 'docs', 'care-notes', 'equip', 'docread'].forEach((f) => require(path.join(__dirname, '../assets/js', f + '.js')));
const L = globalThis.LTC, P = L.clientImport.partsOf, D = L.docread, no = 'L1234567801';
test('번호를 셋으로 나눈다', () => {
  [['L1234567801 - 102     ( 002 )', '102', '002'], ['L1234567801-102', '102', ''], ['L1234567801', '', ''], ['장기요양인정번호: l1234567801–102(002)', '102', '002'], ['11234567801-102 (002)', '102', '002'], ['L12345678O1-1O2', '102', ''], ['장기요양인정번호   1234567801 - 102', '102', ''], ['L1234567801 - 102\n1942.03.15', '102', '']].forEach(([t, a, b]) => assert.deepEqual(P(t), { no, issueNo: a, seqNo: b }, t));
  ['01012345678', '발급번호 01190021205000028', '2026.12.20', '', null].forEach((t) => assert.equal(P(t).no, '', String(t)));
});
test('숫자가 하나 빠지거나 더 붙어 읽힌 인정번호는 넣지 않고 뒤 번호만 읽는다', () => {
  assert.deepEqual(P('장기요양인정번호 너234567801 - 101'), { no: '', issueNo: '101', seqNo: '' }); assert.deepEqual(P('L12345678011 - 102 (002)'), { no: '', issueNo: '102', seqNo: '002' });
});
const doc = (title, num) => `${num}\n${title}\n성명 강보리\n장기요양등급 3등급\n유효기간 2026.12.20 ~ 2028.12.19\n발급일 2026년 12월 10일`;
const put = (data, kind, text) => { const r = Object.assign({ who: 'client', name: `${kind}.pdf` }, D.read(text, '', { who: 'client', people: data.clients, today: '2026-12-30', force: kind })); r.kind = kind; r.pid = 'c1'; return [r, D.apply(data, r, '2026-12-30', () => `x${Math.random()}`)]; };
test('인정서는 발행번호를, 이용계획서는 두 번호를 수급자 정보와 서류 대장에 넣는다. 인정번호는 그대로다', () => {
  const data = { clients: [{ id: 'c1', name: '강보리', no, grade: '4', copay: 'general', certFrom: '2024-12-20', certTo: '2026-12-19' }], notes: [] }, c = data.clients[0]; put(data, 'certi', doc('장기요양인정서', '장기요양인정번호 L1234567801 - 102')); assert.deepEqual([c.no, c.issueNo, c.seqNo, c.grade], [no, '102', undefined, '3']); assert.equal(c.docs[0].num, '102');
  put(data, 'useplan', doc('개인별장기요양이용계획서', 'L1234567801-102 ( 002 )')); assert.deepEqual([c.no, c.issueNo, c.seqNo], [no, '102', '002']); assert.equal(c.docs[1].num, '102 (002)');
  const [r, a] = put(data, 'certi', doc('장기요양인정서', 'L1234567801-103').replace('2028.12.19', '2030.12.19')); void r; assert.deepEqual([c.issueNo, c.seqNo], ['103', undefined]); assert.ok(a.info.some((x) => x[0] === 'seqNo' && x[2] === ''), '발행번호가 바뀌면 앞 시퀀스 번호를 비운다');
});
test('앞선 서류는 수급자 정보를 바꾸지 않고 서류 대장에만 번호를 남긴다', () => {
  const data = { clients: [{ id: 'c1', name: '강보리', no, issueNo: '104', certTo: '2030-12-19' }], notes: [] }, c = data.clients[0]; const [, a] = put(data, 'useplan', doc('개인별장기요양이용계획서', 'L1234567801-102 (002)')); assert.equal(a.info.length, 0); assert.equal(c.issueNo, '104'); assert.equal(c.docs[0].num, '102 (002)');
});
