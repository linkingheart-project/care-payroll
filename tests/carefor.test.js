'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
['tax-table', 'rates', 'engine', 'sheet', 'client-import', 'staff-import', 'carefor'].forEach((f) => require(path.join(__dirname, '../assets/js', f + '.js')));
const L = globalThis.LTC, K = L.carefor;
let n = 0; const id = () => 'id' + (n += 1);

const CLIENTS = [['2026년 12월 수급자 목록'], ['기본정보', '', '', '보호자정보'],
  ['수급현황', '수급자명', '성별', '생년월일', '인정등급', '본인부담률', '급여개시일', '계약해지일', '인정번호', '인정기간', '연락처', '주소', '보호자명', '관계', '휴대폰'],
  ['수급중', '강보리', '여', '1940-03-05', '4등급', '일반(15%)', '2025-02-01', '-', 'L1234567890', '2026-01-01 ~ 2027-12-31', '0511234567', '가상시 가상로 1', '김보호', '가족(자녀)', '01012345678'],
  ['종결', '나들꽃', '여', '1938-01-02', '3등급', '기초(0%)', '2024-05-01', '2026-06-30', 'L0000011112', '2025-01-01 ~ 2026-12-31', '-', '-', '-', '-', '-']];
const STAFF = [['직원목록'], ['근무현황', '직원성명', '성별', '생년월일', '담당직종', '입사일', '퇴사일', '근무개월수', '휴대폰번호', '주소', '건강검진일', '국민연금 가입'],
  ['활동중', '도라지', '여(만 54세)', '1972-04-09', '요양보호사', '2025-04-01', '-', '1년8개월', '010-2222-3333', '가상시 가상로 2', '2026-05-20', '2025-04-01'],
  ['퇴사', '마루한', '남(만 60세)', '1966-01-01', '사회복지사', '2024-01-02', '2026-03-31', '2년', '-', '-', '-', '-']];

test('케어포: 파일 종류와 인정기간을 읽는다', () => {
  assert.equal(K.kindOf(CLIENTS), 'clients');
  assert.equal(K.kindOf(STAFF), 'staff');
  assert.equal(K.kindOf([['이름', '금액']]), null);
  assert.deepEqual(K.periodOf('2026-01-01 ~ 2027-12-31'), ['2026-01-01', '2027-12-31']);
  assert.deepEqual(K.periodOf(''), ['', '']);
});

test('케어포: 수급자 목록을 옮긴다 (인정번호는 전체)', () => {
  const list = K.readClients(CLIENTS, []);
  assert.deepEqual(list.map((x) => [x.name, x.active]), [['강보리', true], ['나들꽃', false]]);
  const out = K.applyClients([], list.filter((x) => x.active), id, false);
  assert.deepEqual([out.add, out.fix], [1, 0]);
  const c = out.list[0];
  assert.deepEqual([c.grade, c.copay, c.tail, c.birth, c.certFrom, c.certTo, c.guardian, c.guardianRel, c.addr], ['4', 'general', '7890', '1940-03-05', '2026-01-01', '2027-12-31', '김보호', '가족(자녀)', '가상시 가상로 1']);
  assert.equal(c.flow.service.date, '2025-02-01');
  assert.equal(c.no, 'L1234567890');
  assert.equal(K.readClients(CLIENTS, [])[1].flow.end.date, '2026-06-30');
});

test('케어포: 이미 있는 수급자는 빈 칸만 채우고, 덮어쓰기를 켜면 바꾼다', () => {
  const old = [{ id: 'a', name: '강보리', grade: '3', copay: 'general', addr: '', guardian: '박옛날', flow: { consult: { date: '2025-01-10', memo: '' } } }];
  const list = K.readClients(CLIENTS, old).filter((x) => x.active);
  assert.equal(list[0].old, 'a');
  const keep = K.applyClients(old, list, id, false).list[0];
  assert.deepEqual([keep.grade, keep.guardian, keep.addr, keep.flow.consult.date, keep.flow.service.date], ['3', '박옛날', '가상시 가상로 1', '2025-01-10', '2025-02-01']);
  const over = K.applyClients(old, list, id, true).list[0];
  assert.deepEqual([over.grade, over.guardian], ['4', '김보호']);
  assert.equal(old[0].grade, '3');
});

test('케어포: 직원목록을 옮긴다 (보험 가입일 칸은 읽지 않는다)', () => {
  const ctx = { ym: '2026-12', rates: L.ratesFor('2026-12', {}), templates: [] };
  const list = K.readStaff(STAFF, [], ctx);
  assert.deepEqual(list.map((x) => [x.name, x.active]), [['도라지', true], ['마루한', false]]);
  const out = K.applyStaff([], list.filter((x) => x.active), id, false, '2026-12');
  const s = out.list[0];
  assert.deepEqual([out.add, s.job, s.join, s.birth, s.address, s.flow.health.date], [1, 'caregiver', '2025-04-01', '1972-04', '가상시 가상로 2', '2026-05-20']);
  assert.ok(Array.isArray(s.contracts) && s.contracts.length === 1);
  assert.equal(list[1].item.staff.leave, '2026-03-31');
});

test('케어포: 해마다 받은 수급자 목록을 한 사람으로 합치고 인정기간과 부담률을 모두 모은다', () => {
  const y = (t, rate, term) => { const r = CLIENTS.map((x) => x.slice()); r[0] = [t]; r[3][5] = rate; r[3][9] = term; return r; };
  const a = K.readClients(y('2025년 12월 수급자 목록', '기초(0%)', '2024-01-01 ~ 2025-12-31'), []), b = K.readClients(y('2026년 12월 수급자 목록', '일반(15%)', '2026-01-01 ~ 2027-12-31'), []);
  const all = K.joinClients([b, a]); assert.equal(all.length, 2); const x = all.find((v) => v.name === '강보리');
  assert.equal(x.item.client.copay, 'general'); assert.deepEqual(x.more.certs.map((c) => c.from).sort(), ['2024-01-01', '2026-01-01']); assert.equal(x.more.copayCf.length, 2);
});
