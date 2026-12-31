const test = require('node:test'), assert = require('node:assert'), path = require('path');
['care-notes', 'docs', 'attach-in'].forEach((f) => require(path.join(__dirname, '../assets/js', f + '.js')));
const L = globalThis.LTC, A = L.attachIn; let n = 0; const id = () => `n${n += 1}`;
const D = () => ({ clients: [{ id: 'c1', name: '한가람', no: 'L1234567890' }, { id: 'c2', name: '한가람', no: 'L1111112222' }, { id: 'c3', name: '이누리' }], staff: [{ id: 's1', name: '윤새봄', birth: '1970-03', join: '2024-05-01' }, { id: 's2', name: '윤새봄', birth: '1981-12' }, { id: 's3', name: '정다온', join: '2023-01-02' }], snotes: [], notes: [] });
const find = (d, x) => A.match(x, d[x.who === 'client' ? 'clients' : 'staff']);
test('첨부서류: 이름에서 사람·서류·날짜를 읽고, 폴더가 없어도 구분한다', () => {
  const x = A.read('한가람_7890_(갱신)장기요양 인정서_2024-03-05_1.pdf', ''); assert.deepEqual([x.who, x.k, x.n, x.key, x.date, x.seq, x.tag], ['client', 'certi', '한가람', '7890', '2024-03-05', '1', '갱신']); assert.equal(A.showName(x), '장기요양인정서(갱신) 2024-03-05 1.pdf');
  const h = A.read('윤새봄_입사전 건강검진검진일(2024-04-20) 발행일(2024-04-25)_2024-05-01.jpg', '직원관리기록'); assert.deepEqual([h.k, h.date], ['health', '2024-04-20']);
  assert.equal(A.read('개인별_장기.pdf', ''), null); assert.equal(A.read('정다온_20239589_일자없음.jpg', '자격증').k, 'cert'); assert.equal(A.read('한가람_개일별 장기요양 이용계획서_2024-01-01.pdf', '수급자관리기록').k, 'useplan');
  assert.equal(A.read('이누리_개인별 장기요양 인정서_2024-01-01.pdf', '').k, 'certi'); assert.equal(A.read('정다온_입사자 근로계야서_2024-01-01.pdf', '').k, 'labor');
});
test('첨부서류: 같은 이름은 번호와 생년월일로 가리고, 모르면 고르게 남긴다', () => {
  const d = D(), r = (s, f) => find(d, A.read(s, f)); assert.equal(r('한가람_7890_투약서류_2024-01-01.pdf', '').id, 'c1'); assert.deepEqual(r('한가람_투약서류_2024-01-01.pdf', '').many, ['c1', 'c2']); assert.equal(r('윤새봄_811205_입사자 범죄조회_2024-01-01.pdf', '').id, 's2');
  assert.equal(r('없는이_투약서류_2024-01-01.pdf', '').why, '명단에 없는 이름'); assert.equal(r('이누리_투약서류_2024-01-01.pdf', '').id, 'c3'); assert.equal(r('이누리_9999_투약서류_2024-01-01.pdf', '').id, 'c3');
});
test('첨부서류: 같은 서류는 한 줄에 새것부터 붙고, 다시 넣어도 늘지 않는다', () => {
  const d = D(), put = (s) => { const x = A.read(s, ''); return A.place(d, x, find(d, x).id, 1000, '2026-12-31', id); }; ['2023-02-01', '2025-02-01', '2024-02-01'].forEach((y) => put(`이누리_장기요양 인정서_${y}.pdf`)); put('이누리_장기요양 인정서_2024-02-01.pdf');
  const c = d.clients[2]; assert.equal(c.docs.length, 1); assert.equal(c.docs[0].date, '2025-02-01'); assert.deepEqual([c.docs[0].file].concat(c.docs[0].more).map((f) => f.name.slice(8, 12)), ['2025', '2024', '2023']); assert.equal(A.used(d), 3000);
  const x = A.read('이누리_장기요양 인정서_2024-02-01.pdf', ''); assert.ok(A.havePaths(d).has(A.pathOf(x, 'c3')));
});
test('첨부서류: 전에 올린 파일은 그대로 남고, 유효기간은 새 서류가 올 때만 비운다', () => {
  const d = D(), c = d.clients[2]; c.docs = [{ id: 'd1', name: '장기요양인정서', kind: 'in', date: '2025-06-01', until: '2027-05-31', file: { path: 'client/c3/d1.pdf', name: '인정서.pdf', size: 5 } }]; const x = A.read('이누리_장기요양 인정서_2023-02-01.pdf', ''); A.place(d, x, 'c3', 10, '2026-12-31', id);
  assert.deepEqual([c.docs[0].date, c.docs[0].until, c.docs[0].file.name, c.docs[0].more.length], ['2025-06-01', '2027-05-31', '인정서.pdf', 1]);
});
test('첨부서류: 범죄경력은 입사 전 날짜를 대표로, 건강검진과 자격증은 직원 기록에 붙는다', () => {
  const d = D(), put = (s, f) => { const x = A.read(s, f || ''); return A.place(d, x, 's3', 1, '2026-12-31', id); }; put('정다온_입사자 범죄조회 서류_2024-01-05.pdf'); put('정다온_입사자 범죄조회 서류_2022-12-28.pdf'); assert.equal(d.staff[2].docs[0].date, '2022-12-28'); assert.equal(d.staff[2].docs[0].more.length, 1);
  d.snotes = [{ id: 'h', clientId: 's3', type: 'health', date: '2024-04-20', kind: '일반 건강검진', result: '정상' }]; put('정다온_건강검진검진일(2024-04-20)_2024-05-01.jpg'); assert.equal(d.snotes.length, 1); assert.ok(d.snotes[0].file); put('정다온_건강검진검진일(2025-04-20)_2025-05-01.jpg'); assert.equal(d.snotes.length, 2);
  put('정다온_요양보호사 1급_2010-03-02.jpg'); put('정다온_사회복지사2급_2015-03-02.jpg'); assert.deepEqual(d.snotes.filter((r) => r.type === 'cert').map((r) => r.kind), ['요양보호사', '사회복지사']); put('정다온_요양보호사 1급_일자없음.jpg'); assert.equal(d.snotes.filter((r) => r.type === 'cert').length, 2);
});
