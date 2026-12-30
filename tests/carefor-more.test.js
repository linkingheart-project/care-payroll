'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
['tax-table', 'rates', 'engine', 'care-notes', 'carefor-more'].forEach((f) => require(path.join(__dirname, '../assets/js', f + '.js')));
const L = globalThis.LTC, M = L.careforMore;
let n = 0; const id = () => 'x' + (n += 1);
const CL = [{ id: 'c1', name: '강보리' }, { id: 'c2', name: '나들꽃' }], ST = [{ id: 's1', name: '윤새봄' }, { id: 's2', name: '한도담' }];

test('케어포 상담일지 현황에서 날짜마다 상담일지를 만든다', () => {
  const rows = [['방문요양 상담일지 현황'], ['작성일 : 2026년'], ['가상센터'], [],
    ['연번', '현황', '수급자명', '복지사', '등급', '1월', '2월', '', '3월', '급여반영'],
    ['* 상담완료수 / 대상수', '', '', '', '', '1 / 2'],
    ['1', '수급중', '강보리', '한도담', '3등급', '2026.01.05', '2026.02.03 외 1', '', '미작성', '미반영'],
    ['2', '수급중', '모르는이', '한도담', '4등급', '2026.01.09', '', '', '', '']];
  assert.equal(M.kindOf(rows), 'consult');
  const items = M.readNotes('consult', rows, CL, ST);
  assert.equal(items[0].id, 'c1'); assert.deepEqual(items[0].recs.map((r) => r.date), ['2026-01-05', '2026-02-03']);
  assert.equal(items[0].recs[0].staffId, 's2');
  const r = M.applyNotes([], items, id);
  assert.equal(r.add, 2); assert.deepEqual(r.miss, ['모르는이']);
  assert.equal(M.applyNotes(r.list, items, id).dup, 2);
});

test('케어포 기초평가 현황에서 점수와 날짜를 읽는다', () => {
  const rows = [['수급자 기초평가 현황(2026년)'], ['(2026년)'], ['가상센터'], [],
    ['연번', '현황', '수급자명 (복지사)', '계약일 (계약해지일)', '기초평가', '', '', '', '', '', '', '급여제공 계획 (연1회)'],
    ['', '', '', '', '낙상위험도 (반기 1회)', '', '욕창위험도 (반기 1회)', '', '인지기능 (반기 1회)', '', '욕구사정 (연 1회)'],
    ['', '', '', '', '상반기', '하반기', '상반기', '하반기', '상반기', '하반기'],
    ['1', '수급중', '강보리 (한도담)', '2025.02.01', '12점 [고위험] 한도담(03.10)', '미작성', '20점 한도담(03.10)', '미작성', '25점 [K] [저하의심] 한도담(26.03.11)', '미작성', '작성완료 (9/9) 한도담(03.12)', '작성완료']];
  assert.equal(M.kindOf(rows), 'assess');
  const recs = M.readNotes('assess', rows, CL, ST)[0].recs;
  assert.deepEqual(recs.map((r) => [r.type, r.date, r.score]), [['fall', '2026-03-10', 12], ['sore', '2026-03-10', 20], ['cog', '2026-03-11', 25], ['need', '2026-03-12', undefined]]);
  assert.equal(recs[2].result, '저하의심');
  const out = M.applyNotes([], [{ name: '강보리', id: 'c1', recs }], id);
  assert.equal(out.add, 4); assert.equal(out.list.find((x) => x.type === 'fall').result, '고위험');
});

test('요양보호사 상담일지 현황은 직원 상담으로 넣는다', () => {
  const rows = [['요양보호사 상담일지 현황'], ['작성일 : 2026년'], ['가상센터'], [],
    ['연번', '현황', '상담대상자명', '입사일(급여개시일)', '퇴사일', '1분기', '', '2분기', '3분기', '4분기'], ['* 상담완료수 / 대상직원수'],
    ['1', '근무중', '윤새봄', '2025.03.04', '', '2026.03.20', '', '2026.06.18', '미작성', '미작성']];
  assert.equal(M.kindOf(rows), 'talk');
  const items = M.readNotes('talk', rows, CL, ST);
  assert.equal(items[0].id, 's1'); assert.equal(items[0].recs.length, 2); assert.equal(items[0].recs[0].type, 'talk');
});

test('급여대장에서 4대보험 가입 여부와 계좌를 읽는다', () => {
  const rows = [['2026년 11월 급여대장'], ['근무기간'],
    ['', '순번', '직원명', '생년월일', '입사일', '직책', '급여구분', '근로시간', '근로일수', '급여', '', '공제', '', '', '', '실 수령액', '기관부담금', '', '', '', '은행명', '계좌번호'],
    ['', '', '', '', '', '', '', '', '', '기본급', '소득합계', '국민연금', '건강보험', '장기요양보험', '고용보험', '', '국민연금', '건강보험', '고용보험', '산재보험'], [],
    ['', '1', '윤새봄', '1970.01.01', '2025.03.04', '요양보호사', '시급', '60', '20', '700000', '700000', '0', '0', '0', '6300', '693700', '0', '0', '8000', '5000', '농협은행', '3020000000001'],
    ['', '2', '한도담', '1980.01.01', '2024.01.02', '사회복지사', '월급', '209', '22', '2500000', '2500000', '112500', '88000', '11000', '22500', '2266000', '112500', '88000', '28000', '18000', '', ''],
    ['', '3', '쉬는이', '', '', '', '', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0', '0', '', '']];
  assert.equal(M.kindOf(rows), 'ledger');
  const items = M.readLedger(rows, ST);
  assert.equal(items.length, 2); assert.deepEqual(items[0].ins, { np: false, hi: false, ei: true, wc: true }); assert.equal(items[0].account, '3020000000001');
  const r = M.applyLedger([{ id: 's1', name: '윤새봄', ins: { ei: 'benefit' } }, { id: 's2', name: '한도담' }], items, false);
  assert.equal(r.fix, 2); assert.equal(r.list[0].ins.np, false); assert.equal(r.list[0].ins.ei, 'benefit'); assert.equal(r.list[1].ins.np, true); assert.equal(r.list[1].ins.ei, 'full');
});

test('지난 급여대장을 항목마다 읽고 합계 줄과 견주며, 직원은 이름과 생년월로 맞춘다', () => {
  const rows = [['2025년 03월 급여대장'], [], ['가상센터'], [],
    ['연번', '직원명', '생년월일', '입사일', '직책', '급여구분', '근로시간', '근로일수', '급여', '', '', '공제', '', '', '실수령액', '은행명', '계좌번호'],
    ['', '', '', '', '', '', '', '', '기본급', '주휴수당', '소득합계', '고용보험', '가족요양 본인부담금', '공제합계', '', '', ''],
    ['1', '윤새봄', '1970.01.02', '2024.01.01', '요양보호사', '시급제', '20', '10', '200,000', '40,000', '240,000', '2,160', '50,000', '52,160', '187,840', '', ''],
    ['2', '윤새봄', '1981.05.06', '2024.01.01', '요양보호사', '시급제', '10', '5', '100,000', '20,000', '120,000', '1,080', '0', '1,080', '118,920', '', ''],
    ['', '합계', '', '', '', '', '', '', '300,000', '60,000', '360,000', '3,240', '50,000', '53,240', '306,760', '', '']];
  const w = M.readWages(rows); assert.equal(w.ym, '2025-03'); assert.equal(w.rows.length, 2); assert.deepEqual(w.off, []); assert.equal(w.checked, true);
  assert.equal(w.rows[0].ded['가족요양본인부담금'], 50000); assert.deepEqual([w.rows[1].pay['기본급'], w.rows[1].net], [100000, 118920]);
  const who = M.wageWho([{ id: 'a', name: '윤새봄', birth: '1970-01' }, { id: 'b', name: '윤새봄', birth: '1981-05' }, { id: 'c', name: '한도담' }]);
  assert.deepEqual(w.rows.map(who), ['a', 'b']); assert.equal(who({ n: '한도담', b: '' }), 'c'); assert.equal(who({ n: '윤새봄', b: '1999-01-01' }), '');
  assert.deepEqual([M.wageSum(w.rows).sum, M.wageSum(w.rows).net], [360000, 306760]);
});
