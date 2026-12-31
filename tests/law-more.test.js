/* 누리집·법령에서 확인해 넣은 것. 이름은 모두 지어낸 것이다 */
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
['terms', 'rates', 'form-kit', 'form-specs', 'cog-form', 'care-notes', 'docs', 'precheck'].forEach((f) => { try { require(path.join(__dirname, '../assets/js', f + '.js')); } catch (e) { if (f !== 'terms') throw e; } });
const L = globalThis.LTC, N = L.notes, K = L.formKit;

test('범죄경력 회신 받은 날이 비었거나 입사일보다 늦으면 알린다', () => {
  const s = { join: '2026-05-01' }, d = (date) => ({ name: '범죄경력 조회 회신서', date });
  assert.deepEqual([L.docs.lateOf(s, d('')), L.docs.lateOf(s, d('2026-05-02')), L.docs.lateOf(s, d('2026-05-01')), L.docs.lateOf({}, d('')), L.docs.lateOf(s, { name: '자격증 사본' })], ['회신 받은 날 없음', '입사일보다 늦음', '', '', '']);
});
test('평가에서 나온 위험이 계획에 없으면 찾아 준다', () => {
  const l = [{ id: 'f', clientId: 'c', type: 'fall', date: '2026-07-01', score: 15 }, { id: 's', clientId: 'c', type: 'sore', date: '2026-07-01', score: 20 }, { id: 'g', clientId: 'c', type: 'cog', date: '2026-07-01', result: '저하의심' }, { id: 'o', clientId: 'c', type: 'sore', date: '2024-07-01', score: 8 }], P = (text) => ({ clientId: 'c', date: '2026-08-01', text });
  assert.deepEqual(N.planGaps(l, P('식사 돕기')).map((g) => [g.type, g.level]), [['fall', '고위험'], ['cog', '저하의심']]);
  assert.deepEqual(N.planGaps(l, P('낙상을 막도록 부축하고 인지활동을 함')), []);
});
test('산업안전보건교육 시간은 채용과 반기로 나눠 더한다', () => {
  const r = (kind, date, to) => ({ id: date, clientId: 's', type: 'edu', kind, date, to }), S = N.safeEdu([r('산업안전보건(채용 시)', '2026-01-02', '8시간'), r('산업안전보건(정기)', '2026-03-02', '2시간'), r('산업안전보건(정기)', '2026-05-02', '13:00~16:30'), r('산업안전보건(정기)', '2025-05-02', '2시간')], 's', '2026');
  assert.deepEqual([S.hire.min, S.half[0].min, S.half[0].n, S.half[1].n], [480, 330, 2, 0]); assert.equal(N.LAW_EDU.length, 12); assert.deepEqual(N.EVAL_EDU, ['운영규정', '급여제공지침', '신규직원 교육', '인지프로그램']); assert.equal(N.TYPES.edu.kinds.slice(-1)[0], '그 밖');
});
test('인지평가 만 나이: 실제 생년월일이 있으면 그것으로 센다', () => {
  const G = L.cogForm, c = { birth: '1940-08-10' }; assert.equal(G.ageOf({ date: '2026-08-09', form: {} }, c), '85세'); assert.equal(G.ageOf({ date: '2026-08-10', form: {} }, c), '86세'); assert.equal(G.ageOf({ date: '2026-08-10', form: { [G.KEY.real]: '1938-02-01' } }, c), '88세 (실제 생년월일)'); assert.equal(G.ageOf({ date: '2026-08-10' }, { birth: '1940' }), '');
});
