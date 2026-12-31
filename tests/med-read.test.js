/* 투약 서류에서 복약 칸 채우기. 병원과 내용은 모두 지어낸 것이다 */
const test = require('node:test'), assert = require('node:assert/strict'), M = require('../assets/js/med-read.js');
const A = '처방전\n처방 의료기관 명칭 햇살내과의원\n질병분류기호 I10 E11.9\n노바스크정 5mg 1일1회 30일분\n다이아벡스정 500mg 1일2회 30일분\n조제 약국', one = (t, date) => Object.assign({ date }, M.parse(t));
test('사유와 병원, 진료주기를 읽어 정기적 약 복용에 넣는다', () => { const f = M.fill([one(A, '2026-11-03')]); assert.deepEqual(f.on, [1]); assert.equal(f.text[1], '고혈압, 당뇨(햇살내과의원, 월 1회)'); assert.deepEqual(f.lack, []); assert.deepEqual(f.use, ['고혈압', '당뇨']); assert.deepEqual(f.from, ['2026-11-03']); });
test('조심할 점에 나온 병 이름은 쓰임이 아니다', () => { assert.deepEqual(M.parse('조제 약국 복약안내\n당뇨 환자는 의사와 상의하세요\n타이레놀정 3일분').use, ['통증']); });
test('투약 서류가 아니면 쓰지 않고, 못 읽은 것은 비워 알린다', () => {
  assert.equal(M.parse('장기요양 인정서 고혈압약').med, false); assert.equal(M.fill([one('장기요양 인정서', '2026-01-02')]), null); assert.equal(M.fill([]), null);
  const f = M.fill([one('처방전 조제 약국 투약 30일분', '2026-11-03')]); assert.deepEqual(f.on, [1]); assert.ok(f.lack.includes('사유') && f.lack.includes('병원명'));
});
test('수면제만 있으면 수면장애로 인한 약 복용', () => { const f = M.fill([one('처방전 조제 약국\n졸피뎀정 7일분', '2026-11-03')]); assert.ok(f.on.includes(3)); });

test('약 이름 뒤의 용량을 함께 읽는다', () => { const p = M.parse('조제 약국 1일1회 30일분 복약안내\n노바스크정 5mg\n아리셉트정10밀리그램'); assert.deepEqual(p.drugs.map((d) => [d.name, d.mg]).sort(), [['노바스크', '5'], ['아리셉트', '10']]); });
