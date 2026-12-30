/* 본인부담률·인정등급 이력, 공단 자료에서 이력을 모으는 것. 이름과 번호는 모두 지어낸 것이다 */
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
['tax-table', 'rates', 'engine', 'sheet', 'client-import', 'client-flow', 'terms', 'docs', 'nhis'].forEach((f) => require(path.join(__dirname, '../assets/js', f + '.js')));
const L = globalThis.LTC, T = L.terms, N = L.nhis, F = L.clientFlow, DAY = '2026-12-30';

test('인정 이력: 다음 인정이 시작하면 앞의 것을 끊고, 갱신한 것은 시작하는 날부터 지금 값이 된다', () => {
  const c = { id: 'c1', name: '강보리', history: [] };
  T.add(c, 'grade', [{ from: '2024-01-01', to: '2026-12-31', grade: '4', no: 'L0000001234', seq: '101' }, { from: '2026-07-01', to: '2027-06-30', grade: '3', seq: '102' }, { from: '2027-07-01', to: '2029-06-30', grade: '2', seq: '103' }], DAY);
  assert.deepEqual(c.certs.map((t) => [t.from, t.to, t.full || '', t.grade]), [['2024-01-01', '2026-06-30', '2026-12-31', '4'], ['2026-07-01', '2027-06-30', '', '3'], ['2027-07-01', '2029-06-30', '', '2']]);
  assert.deepEqual([c.grade, c.certFrom, c.certTo, c.issueNo, c.no], ['3', '2026-07-01', '2027-06-30', '102', 'L0000001234']);
  assert.equal(T.until(c), '2029-06-30'); assert.equal(F.endOfCert(c), '2029-06-30');
  assert.equal(L.clientAsOf(c, '2025-01-01').grade, '4');
  assert.equal(T.add(c, 'grade', [{ seq: '102', grade: '3', to: '2027-06-30', from: '2026-07-01' }], DAY), false);   // 다시 넣어도 그대로
  T.edit(c, 'grade', 1, null, DAY); assert.deepEqual([c.certs.length, c.certs[0].to, c.grade], [2, '2026-12-31', '4']);   // 지우면 앞의 것이 원래 끝까지
});

test('본인부담률: 청구한 금액으로 정하고, 바뀐 날은 공단 이력에서 찾는다', () => {
  const r = T.copayFrom({ '2024-05': [15000, 100000], '2024-06': [9000, 100000], '2024-07': [9000, 100000], '2024-09': [0, 100000] }, [['2024-06-10', '', 'cut40', ''], ['2024-01-01', '2024-06-09', 'general', ''], ['2024-06-10', '', 'cut60', '의료급여']], []);
  assert.deepEqual(r.terms.map((t) => [t.from, t.to, t.kind]), [['2024-01-01', '2024-06-09', 'general'], ['2024-06-10', '2024-08-31', 'cut40'], ['2024-09-01', '', 'none']]);
  assert.equal(T.rateOf(8600, 100000), 9); assert.equal(T.rateOf(50000, 100000), null);   // 한 달에 두 부담률이 섞인 달
  const data = { months: { '2026-01': { claimed: { c1: { care: [110000, 15000, 10000] } } } }, clients: [{ id: 'c1', history: [] }, { id: 'c2', copay: 'cut40', history: [] }] };
  assert.equal(T.rebuild(data, DAY).changed, 1); assert.deepEqual([data.clients[0].copay, data.clients[1].copayTerms], ['general', undefined]);
  T.add(data.clients[0], 'copay', [{ from: '2026-03-01', to: '', kind: 'none', src: '직접 등록' }], DAY); T.rebuild(data, DAY);
  assert.deepEqual(data.clients[0].copayTerms.map((t) => t.kind), ['general', 'none']);   // 직접 넣은 것은 다시 계산해도 남는다
});

test('이력이 있는 수급자의 기본정보·서류에서 바꾼 등급도 이력에 들어간다', () => {
  const c = { id: 'c1', history: [] }; T.add(c, 'grade', [{ from: '2026-01-01', to: '2027-12-31', grade: '4', src: '공단' }], DAY);
  F.logTerms(c, 'grade', [{ at: '2026-06-01', to: '3' }], DAY, '장기요양인정서');
  assert.deepEqual([c.grade, c.certs.length, L.clientAsOf(c, '2026-05-01').grade], ['3', 2, '4']);
  c.certFrom = '2026-12-01'; c.certTo = '2028-11-30'; c.grade = '2'; T.touch(c, '장기요양인정서', DAY);
  assert.deepEqual(c.certs.map((t) => [t.from, t.to, t.grade]), [['2026-01-01', '2026-05-31', '4'], ['2026-06-01', '2026-11-30', '3'], ['2026-12-01', '2028-11-30', '2']]);
});

test('공단 자료: 인정·계약·계획 통보 이력을 모두 넣고, 다시 올려도 늘지 않는다', () => {
  const GR = [['수급자성명', '인정관리번호', '성별', '생년월일', '인정등급', '인정유효기간', '급여종류', '계약기간', '급여계약일'], ['강보리', 'L0000001234', '여', '1940-03-05', '4등급', '2023-01-01~2024-12-31', '방문요양', '2023-02-01~2024-12-31', '2023-01-30'], ['강보리', 'L0000001234', '여', '1940-03-05', '3등급', '2025-01-01~2027-12-31', '방문요양', '2025-01-01~2027-12-31', '2024-12-28']];
  const f = N.read(GR, DAY); if (!f || f.kind !== 'grade') return assert.fail('인정등급이력으로 알아보지 못함');
  const data = { clients: [], staff: [], months: {} }; let n = 0; const id = () => 'n' + (++n);
  N.apply(data, N.preview([f], data, false), { addNew: true, today: DAY }, id); const c = data.clients[0];
  assert.deepEqual([c.certs.map((t) => t.grade), c.grade, c.sex, (c.deals || []).length], [['4', '3'], '3', '여', 2]);
  const v = N.preview([f], data, false); assert.deepEqual(v.clients.map((x) => x.state), ['same']);
});

test('서류 올리기: 앞선 인정서도 이력에 남고, 미리 받은 갱신 인정서는 시작하는 날부터 적용된다', () => {
  ['care-notes', 'docread'].forEach((f) => require(path.join(__dirname, '../assets/js', f + '.js')));
  const c = { id: 'c1', name: '강보리', history: [], docs: [], grade: '3', certFrom: '2025-01-01', certTo: '2027-06-30' }, data = { clients: [c], staff: [], notes: [] }; let n = 0;
  const put = (from, until, grade, issueNo) => L.docread.apply(data, { who: 'client', kind: 'certi', pid: 'c1', date: from, from, until, v: { grade, no: 'L0000001234', issueNo }, name: 'a.pdf' }, DAY, () => 'n' + (++n));
  put('2023-01-01', '2024-12-31', '4', '101'); assert.deepEqual([c.grade, c.certTo, c.certs.length], ['3', '2027-06-30', 2]);
  put('2027-07-01', '2029-06-30', '2', '103'); assert.deepEqual([c.grade, c.certTo, c.certs.map((t) => t.grade), T.until(c)], ['3', '2027-06-30', ['4', '3', '2'], '2029-06-30']);
});
