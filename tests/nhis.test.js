/* 공단 자료 올리기. 이름과 번호는 모두 지어낸 것이다 */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
['rates', 'sheet', 'client-import', 'docs', 'nhis'].forEach((f) => require(path.join(__dirname, '../assets/js', f + '.js')));
const N = globalThis.LTC.nhis;
let n = 0; const newId = () => 'n' + (++n);
const TODAY = '2026-12-29';

const COPAY = [['수급자명', '인정관리번호', '자격', '적용일자', '종료일자'], ['강보리', 'L0000001234', '일반', '45000.0', '46000.0'], ['강보리', 'L0000001234', '감경(40%)', '46001.0', '2958465.0'], ['나들꽃', 'L0000005678', '기초', '45000.0', '2958465.0']];
const PLAN = [
  ['NO', '', '장기요양\n인정번호', 'SEQ', '생년월일', '성명', '급여종류', '급여\n계약일', '인정유효기간', '작성일', '적용기간', '등급', '수급자 동의정보', ''],
  ['', '', '', '', '', '', '', '', '', '', '', '', '동의\n여부', '동의일자'],
  ['1', '', 'L0000001234', '1', '1940-03-05', '강보리', '방문요양', '45000.0', '2026-01-01~2027-12-31', '2026-01-10', '2026-01-10~2026-12-31', '3등급', 'Y', '46032.0'],
  ['2', '', 'L0000001234', '2', '1940-03-05', '강보리', '방문요양', '45000.0', '2026-01-01~2027-12-31', '2025-01-10', '2025-01-10~2025-12-31', '3등급', 'Y', '45667.0'],
  ['3', '', 'L0000009999', '1', '1938-07-07', '다솜이', '방문목욕', '45100.0', '2026-01-01~2026-12-31', '____-__-__', '____-__-__~____-__-__', '4등급', '', ''],
];
const DEVICES = [['NO', '성명', '생년월일', '직종', '근무\n개월', '휴대폰번호', '프로그램\n관리자', '근무\n시작일자', '근무\n종료일자'], ['1', '윤새봄', '1970-05-11', '요양보호사', '9.0', '', 'N', '2024-03-02', '2024-09-30'], ['2', '윤새봄', '1970-05-11', '요양보호사', '3.0', '', 'N', '2026-09-01', ' '], ['3', '한도담', '1965-01-02', '요양보호사', '1.0', '', 'N', '2026-11-01', '']];

test('공단 자료: 파일 종류를 알아보고, 읽지 않는 파일은 안내한다', () => {
  assert.equal(N.kindOf(COPAY).kind, 'copay');
  assert.deepEqual(N.kindOf([['제목'], PLAN[0]]), { kind: 'plan', header: 1 });
  assert.equal(N.kindOf(DEVICES).kind, 'devices');
  assert.match(N.kindOf([['처리상태', '청구년월', '수급자명', '수급자인정번호', '서비스구분', '총액', '공단부담금']]).other, /청구확정내역/);
  assert.equal(N.kindOf([['이름', '나이']]), null);
  assert.equal(N.day('46032.0'), '2026-01-10'); assert.equal(N.day('20250625'), '2025-06-25'); assert.equal(N.day('2958465.0'), ''); assert.equal(N.day('____-__-__'), '');
});

test('공단 자료: 지금 자격, 가장 최근 계획서로 수급자를 채우고 적어 둔 값은 남긴다', () => {
  const files = [N.read(COPAY, TODAY), N.read(PLAN, TODAY)];
  assert.deepEqual(files.map((f) => [f.kind, f.rows, f.list.length]), [['copay', 3, 2], ['plan', 3, 2]]);
  const data = { clients: [{ id: 'c1', name: '강보리', tail: '1234', grade: '4', copay: '' }, { id: 'c2', name: '나들꽃', grade: '', copay: 'none', no: 'L0000005678' }], staff: [] };
  const v = N.preview(files, data, false);
  assert.deepEqual(v.clients.map((x) => [x.rec.name, x.state]), [['강보리', 'fill'], ['나들꽃', 'same'], ['다솜이', 'new']]);
  assert.match(v.clients[0].notes.join(), /등급이 다릅니다/);
  assert.deepEqual(N.apply(data, v, { addNew: false }, newId), { add: 0, fix: 1, staff: 0 });
  const c = data.clients[0];
  assert.deepEqual([c.no, c.tail, c.grade, c.copay, c.birth, c.certTo, c.flow.plan.date], ['L0000001234', '1234', '4', 'cut40', '1940-03-05', '2027-12-31', '2026-01-10']);
  assert.deepEqual(c.docs.map((d) => [d.name, d.date, d.until, d.sign]), [['급여제공계획서', '2026-01-10', '2026-12-31', 'done']]);
  assert.equal(data.clients.length, 2);
  assert.deepEqual(N.preview(files, data, false).clients.map((x) => x.state), ['same', 'same', 'new']);
  N.apply(data, N.preview(files, data, true), { addNew: true }, newId);
  assert.equal(data.clients[0].grade, '3');
  assert.deepEqual([data.clients[2].name, data.clients[2].no, data.clients[2].grade, (data.clients[2].docs || []).length], ['다솜이', 'L0000009999', '4', 0]);
});

test('공단 자료: 직원은 다시 입사한 줄을 쓰고, 빈 칸만 채우며 새로 만들지 않는다', () => {
  const files = [N.read(DEVICES, TODAY)];
  assert.equal(files[0].list.length, 2);
  const data = { clients: [], staff: [{ id: 's1', name: '윤새봄', birth: '', join: '' }] };
  const v = N.preview(files, data, false);
  assert.deepEqual(v.staff.map((x) => [x.rec.name, x.state]), [['윤새봄', 'fill'], ['한도담', 'none']]);
  assert.deepEqual(N.apply(data, v, {}, newId), { add: 0, fix: 0, staff: 1 });
  assert.deepEqual([data.staff[0].birth, data.staff[0].birthDay, data.staff[0].join, data.staff[0].leave], ['1970-05', 11, '2026-09-01', undefined]);
  assert.deepEqual(data.staff[0].past, [{ join: '2024-03-02', leave: '2024-09-30' }]);
  assert.equal(data.staff.length, 1);
  // 공단에서 끝난 근무는 퇴사일로 넣는다
  const gone = { clients: [], staff: [{ id: 's2', name: '한도담', join: '2026-11-01' }] };
  const rows = DEVICES.slice(0, 1).concat([['1', '한도담', '1965-01-02', '요양보호사', '1.0', '', 'N', '2026-11-01', '2026-11-30']]);
  N.apply(gone, N.preview([N.read(rows, TODAY)], gone, false), {}, newId);
  assert.equal(gone.staff[0].leave, '2026-11-30');
});

test('재입사: 지난 근무 달은 그때의 입사·퇴사일로 보고, 근속수당은 이전 근무까지 더한다', () => {
  require(path.join(__dirname, '../assets/js/tax-table.js')); require(path.join(__dirname, '../assets/js/engine.js'));
  const L = globalThis.LTC, s = { id: 's1', join: '2026-09-01', leave: '', past: [{ join: '2024-03-01', leave: '2025-02-28' }] };
  assert.equal(L.pastMonths(s), 12);
  assert.equal(L.serviceMonths(s, '2026-10'), 2);
  assert.deepEqual([L.asOf(s, '2024-06').join, L.asOf(s, '2024-06').leave, L.pastMonths(L.asOf(s, '2024-06'))], ['2024-03-01', '2025-02-28', 0]);
  assert.equal(L.employedRatio(L.asOf(s, '2025-06'), '2025-06'), 0);
  assert.equal(L.employedRatio(L.asOf(s, '2024-06'), '2024-06'), 1);
  assert.equal(L.asOf(s, '2026-10'), s);
});
