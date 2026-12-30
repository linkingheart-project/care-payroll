const { test } = require('node:test'), assert = require('node:assert');
const N = require('../assets/js/care-notes.js').notes;
let n = 0; const id = () => `e${(n += 1)}`;
const sheet = (name, title, when, who, how) => ({ name, rows: [['노인인권교육 실시'], [], ['예시 센터'], [], ['교육명', title], ['교육일시', when, '작성자', '한여름'], ['참석자명', `직원 : ${who}`], ['강사명', '한여름'], ['교육방법', how || '자체교육'], ['교육내용', '배운 내용']] });
const staff = [{ id: 's1', name: '한여름' }, { id: 's2', name: '김하나' }, { id: 's3', name: '박세은', leave: '2024-01-01' }, { id: 's4', name: '박세은', join: '2025-01-01' }, { id: 's5', name: '송가온' }, { id: 's6', name: '송가온' }];

test('교육일지 한 장을 참석한 직원마다 나누고, 이름에 두 과목이 있으면 둘 다 넣는다', () => {
  const r = N.eduBook([sheet('a', '노인인권 및 학대예방교육', '2026.03.29 일요일 (13:00 ~18:00)', '김하나, 박세은, 없는이, 송가온'), sheet('b', '운영규정 교육', '2026.01.04 일요일', '한여름')], staff, [], id);
  assert.equal(r.books, 2); assert.equal(r.add, 5); assert.deepEqual(r.unknown, ['없는이']); assert.deepEqual(r.twin, ['송가온']);
  const h = r.list.filter((x) => x.clientId === 's2'); assert.deepEqual(h.map((x) => x.kind).sort(), ['노인인권', '노인학대']); assert.equal(h[0].date, '2026-03-29'); assert.equal(h[0].staffId, 's1'); assert.match(h[0].to, /^13:00~18:00 · 강사 한여름 · 자체교육$/); assert.match(h[0].text, /배운 내용/);
  assert.ok(r.list.some((x) => x.clientId === 's4')); assert.ok(!r.list.some((x) => x.clientId === 's3'));
  assert.deepEqual(r.list.filter((x) => x.clientId === 's1').map((x) => x.kind), ['운영규정']);
});
test('다시 올리면 새로 넣지 않고, 빈칸만 채우며 적어 둔 글은 그대로 둔다', () => {
  const s = [sheet('a', '2024년 노인학대 예방 및 신고의무자 교육', '2024.12.31 화요일 (06:00 ~07:00)', '김하나')], a = N.eduBook(s, staff, [], id); assert.equal(a.add, 1); assert.equal(a.list[0].kind, '노인학대');
  const b = N.eduBook(s, staff, a.list, id); assert.equal(b.add + b.fill, 0); assert.equal(b.same, 1);
  const c = N.eduBook(s, staff, [{ id: 'z', clientId: 's2', type: 'edu', kind: '노인학대', date: '2024-12-31', staffId: '', to: '', text: '직접 적음' }], id); assert.equal(c.fill, 1); assert.equal(c.list.length, 1); assert.equal(c.list[0].text, '직접 적음'); assert.equal(c.list[0].staffId, 's1');
  assert.equal(N.eduBook([{ rows: [['직원명', '종류']] }], staff, [], id), null);
});
test('파일은 붙지 않았어도 수료증에서 읽어 넣은 일지면 내용만 더한다', () => {
  const r = N.eduBook([sheet('a', '노인인권교육', '2026.05.31 일요일', '김하나')], staff, [{ id: 'q', clientId: 's2', type: 'edu', kind: '노인인권', date: '2026-03-01', to: '1시간', text: '수료증 파일: 3.pdf' }], id);
  assert.equal(r.cert, 1); assert.equal(r.list.length, 1); assert.equal(r.list[0].date, '2026-03-01');
});
test('그 해 수료증이 있는 교육은 그 일지에 내용만 더하고 새로 만들지 않는다', () => {
  const file = { path: 'p/1.pdf', name: '수료증.pdf', size: 1 }, have = [{ id: 'k', clientId: 's2', type: 'edu', kind: '노인인권', date: '2026-02-10', staffId: '', to: '1시간', text: '수료증 확인', file }, { id: 'o', clientId: 's2', type: 'edu', kind: '노인인권', date: '2025-02-10', to: '', text: '', file }];
  const s = [sheet('a', '노인인권교육', '2026.05.31 일요일 (18:00 ~22:00)', '김하나, 한여름')], a = N.eduBook(s, staff, have, id);
  assert.equal(a.cert, 1); assert.equal(a.add, 1); assert.equal(a.list.length, 3);
  const k = a.list.find((x) => x.id === 'k'); assert.equal(k.date, '2026-02-10'); assert.equal(k.to, '1시간'); assert.equal(k.text, '수료증 확인\n배운 내용'); assert.deepEqual(k.file, file); assert.equal(a.list.find((x) => x.id === 'o').text, '');
  const b = N.eduBook(s, staff, a.list, id); assert.equal(b.add + b.cert + b.fill, 0); assert.equal(b.same, 2);
});
test('PDF·사진에서 읽은 교육일지 글도 줄로 나누고, 수료증 글은 교육일지로 보지 않는다', () => {
  const text = '노인인권교육 실시\n교육명 노인인권교육 교육일시 2026.05.31 일요일 (18:00 ~22:00) 작성자 한여름\n참석자명 직원 : 김하나, 한여름\n강사명 한여름 교육방법 자체교육\n교육내용 교육명: 인권의 뜻 교육내용: 존엄';
  const r = N.eduBook([{ rows: N.eduText(text) }], staff, [], id); assert.equal(r.add, 2); assert.match(r.list[0].text, /교육명: 인권의 뜻 교육내용: 존엄$/); assert.equal(r.list[0].date, '2026-05-31');
  assert.deepEqual(N.eduText('수료증 성명 김하나 교육과정명 노인인권교육 교육기간 2026.05.01 ~ 2026.05.31'), []);
});
