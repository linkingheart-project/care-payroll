/* 복지용구 급여확인서 읽기(모두 지어낸 글) */
const test = require('node:test'), assert = require('node:assert');
const { equip: Q } = require('../assets/js/equip.js');
const HEAD = '복지용구 급여확인서\n수급자성명 가나다\n유효기간    2026.12.20 ~ 2028.12.19\n연한도액 적용구간    2026.12.20 ~ 2027.12.19, 2027.12.20 ~ 2028.12.19\n복지용구 급여내용\n구입품목    대여품목\n';
const CAN = '사용이 가능한    이동변기, 목욕의자, 안전손잡이, 미끄럼방지용품, 간이변기, 지팡이, 자세변환용구, 요실금팬티, 경사로(실내용)    수동휠체어, 전동침대, 수동침대, 욕창예방매트리스, 배회감지기, 경사로(실외용)\n';
const NO = '사용이 불필요한    성인용보행기, 욕창예방방석, 욕창예방매트리스    이동욕조, 목욕리프트\n', TAIL = '발행일 현재 제공받은 복지용구    이동변기 [401-101]\n발행일자 : 2026년 12월 22일\n';
const no = (r) => Object.keys(r.marks).filter((k) => r.marks[k] === 'no').sort().join(' '), NOS = 'cushion lift mattress-buy tub walker';
test('급여확인서: 가능·불필요 품목, 유효기간, 적용구간, 받은 품목', () => {
  const r = Q.readPaper(HEAD + CAN + NO + TAIL);
  assert.deepEqual([r.from, r.until], ['2026-12-20', '2028-12-19']); assert.deepEqual(r.limits.map((x) => x.to), ['2027-12-19', '2028-12-19']);
  assert.equal(no(r), NOS); assert.equal(r.marks['mattress-rent'], 'can'); assert.equal(Object.keys(r.marks).length, 20); assert.equal(r.got[0].code, '401-101'); assert.deepEqual(r.weak, []);
});
test('불필요 이름표를 못 읽어도 차례가 돌아가는 줄에서 나눈다', () => assert.equal(no(Q.readPaper(HEAD + CAN + NO.replace('사용이 불필요한', '.러들고') + TAIL)), NOS));
test('구입·대여 칸이 붙어 읽히면 욕창예방매트리스는 정하지 않고 묻는다', () => {
  const r = Q.readPaper(HEAD + CAN + NO.replace('매트리스    이', '매트리스 이') + TAIL); assert.equal(r.marks['mattress-buy'], undefined); assert.notEqual(r.marks['mattress-rent'], 'no'); assert.equal(r.marks.tub, 'no'); assert.equal(r.marks.walker, 'no'); assert.ok(r.weak.includes('items'));
});
test('두 번 읽은 것이 서로 다르면 비워 둔다', () => { const r = Q.readPaper(HEAD + CAN + NO + TAIL, HEAD + CAN.replace('이동변기, ', '') + NO.replace('성인용', '이동변기, 성인용') + TAIL); assert.equal(r.marks.toilet, undefined); assert.equal(r.marks.cane, 'can'); });
test('불필요 품목을 대여 중이면 알린다', () => {
  const c = { id: 'c1', certFrom: '2026-12-20', equipCert: { from: '2026-12-20', until: '2028-12-19', limits: [], can: [], no: ['tub'] } };
  const s = Q.summary([{ clientId: 'c1', itemId: 'tub', kind: 'rent', date: '2026-12-21', amount: 1000 }], c, '2026-12-30'); assert.ok(s.warns.some((w) => w.text.includes('불필요한 품목')));
});
