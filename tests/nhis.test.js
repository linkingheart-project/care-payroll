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
  assert.equal(N.kindOf([['처리상태', '청구년월', '수급자명', '수급자인정번호', '서비스구분', '총액', '공단부담금', '수급자부담금', '가산금']]).kind, 'fixed');
  assert.match(N.kindOf([['일자', '계획\n시작시간', '수급자\n인정번호', '근무\n시작시간']]).other, /청구내역상세/);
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
  assert.deepEqual(N.apply(data, v, { addNew: false }, newId), { add: 0, fix: 1, staff: 0, staffAdd: 0 });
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
  assert.deepEqual(v.staff.map((x) => [x.rec.name, x.state]), [['윤새봄', 'fill'], ['한도담', 'new']]);
  assert.deepEqual(N.apply(data, v, {}, newId), { add: 0, fix: 0, staff: 1, staffAdd: 0 });
  assert.deepEqual([data.staff[0].birth, data.staff[0].birthDay, data.staff[0].join, data.staff[0].leave], ['1970-05', 11, '2026-09-01', undefined]);
  assert.deepEqual(data.staff[0].past, [{ join: '2024-03-02', leave: '2024-09-30' }]);
  assert.equal(data.staff.length, 1);
  // 공단에서 끝난 근무는 퇴사일로 넣는다
  const gone = { clients: [], staff: [{ id: 's2', name: '한도담', join: '2026-11-01' }] };
  const rows = DEVICES.slice(0, 1).concat([['1', '한도담', '1965-01-02', '요양보호사', '1.0', '', 'N', '2026-11-01', '2026-11-30']]);
  N.apply(gone, N.preview([N.read(rows, TODAY)], gone, false), {}, newId);
  assert.equal(gone.staff[0].leave, '2026-11-30');
  // 등록되지 않은 직원은 새로 넣는다. 끝난 근무는 퇴사로
  const fresh = { clients: [], staff: [] };
  assert.equal(N.apply(fresh, N.preview(files, fresh, false), { addNew: true }, newId).staffAdd, 2);
  assert.deepEqual(fresh.staff.map((s) => [s.name, s.birth, s.join, s.leave, s.past.length, s.contracts.length]), [['윤새봄', '1970-05', '2026-09-01', '', 1, 0], ['한도담', '1965-01', '2026-11-01', '', 0, 0]]);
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

test('공단 자료: 계약이 모두 끝난 수급자는 종결로 넣고, 다시 이용 시작하면 이전 이용이 남는다', () => {
  require(path.join(__dirname, '../assets/js/client-flow.js'));
  const DEAL = [['급여계약통보서'], ['성명', '등급', '생년월일', '급여종류', '계약일자', '계약\n시작일', '계약\n종료일', '최종급여\n제공일자', '년월', '횟수', '총금액(원)'],
    ['마루한', '3', '1941-02-03', '방문요양', '2025-01-02', '2025-01-05', '2025-12-31', '', '2025-01', '20.0', '100.0'],
    ['마루한', '3', '1941-02-03', '방문목욕', '2025-03-02', '2025-03-05', '2026-02-28', '', '2025-03', '4.0', '100.0'],
    ['바다솔', '4', '1939-09-09', '방문요양', '2026-06-01', '2026-06-01', '2027-05-31', '', '2026-06', '20.0', '100.0']];
  const data = { clients: [], staff: [] };
  N.apply(data, N.preview([N.read(DEAL, TODAY)], data, false), { addNew: true }, newId);
  const [a, b] = data.clients;
  assert.deepEqual([a.name, a.flow.service.date, a.flow.end.date, b.name, b.flow.service.date, b.flow.end], ['마루한', '2025-01-05', '2026-02-28', '바다솔', '2026-06-01', undefined]);
  const F = globalThis.LTC.clientFlow;
  assert.equal(F.status(a, TODAY), 'end');
  const again = F.reopen(a, '2026-12-01');
  assert.equal(F.ended(again), false);
  assert.deepEqual([again.past.length, again.past[0].from, again.past[0].to, again.flow.contract.date], [1, '2025-01-05', '2026-02-28', '2026-12-01']);
  // 이미 이용 중으로 적힌 수급자에게는 종결일을 저절로 넣지 않는다
  const live = { clients: [{ id: 'c9', name: '마루한', birth: '1941-02-03', grade: '3', copay: '' }], staff: [] };
  const v = N.preview([N.read(DEAL, TODAY)], live, false);
  assert.match(v.clients[0].notes.join(), /공단 계약은 2026-02-28에 끝났습니다/);
  N.apply(live, v, { addNew: false }, newId);
  assert.equal((live.clients[0].flow || {}).end, undefined);
});

test('공단 자료: 일정계획은 일정으로, RFID 전송내용은 기록함으로, 청구확정내역은 확정 본인부담금으로 넣는다', () => {
  const SCHED = [['일자', '시작시간', '종료시간', '수급자명', '수급자\n인정번호', '요양보호사명', '생년월일', '요양보호사번호', '종사자구분', '가족여부', '가족관계', '서비스구분', '수가코드', '수가명', '수가'],
    ['46329.0', '09:00', '10:30', '강보리', 'L0000001234', '윤새봄', '25699.0', 'x', '11.요양보호사 1급', 'N', '', '방문요양', 'A', '90분이상', '1'],
    ['46331.0', '09:00', '10:30', '강보리', 'L0000001234', '윤새봄', '25699.0', 'x', '11.요양보호사 1급', 'N', '', '방문요양', 'A', '90분이상', '1'],
    ['46330.0', '14:00', '15:00', '강보리', 'L0000001234', '윤새봄', '25699.0', 'x', '11.요양보호사 1급', 'N', '', '방문목욕', 'B', '방문목욕 차량을 이용하지 아니한 경우', '1'],
    ['46330.0', '14:00', '15:00', '강보리', 'L0000001234', '한도담', '23744.0', 'x', '11.요양보호사 1급', 'N', '', '방문목욕', 'B', '방문목욕 차량을 이용하지 아니한 경우', '1'],
    ['46330.0', '16:00', '16:20', '강보리', 'L0000001234', '이관리', '23744.0', 'x', '3.사회복지사', 'N', '', '방문요양', 'A', '', '1']];
  const head = ['인정번호', '수급자명', '요양보호사명', '구분', '급여종류', '급여제공년월', '시작일시', '종료일시', '수정일시', '총시간', '전송구분', '사용여부', '신체활동', '인지자극활동', '일상생활 함께하기', '인지행동변화 관리', '정서지원', '가사 및 일상생활', '신체기능', '식사기능', '인지기능', '대변실수횟수', '소변실수횟수', '특이사항'];
  const rf = (staff, role, svc, at, mins, used, extra) => ['L0000001234', '강보리', staff, role, svc, '202611', at, '-', '-', mins, '자동', used].concat(extra || ['60 분', '-', '-', '-', '-', '30 분', '유지', '유지', '악화', '-', '1', '식사를 남김']);
  const RFID = [head, rf('윤새봄', '11.요양보호사 1급', '요양', '2026-11-03 09:02:11', '92', 'Y'), rf('윤새봄', '11.요양보호사 1급', '목욕', '2026-11-04 14:01:00', '60', 'Y'), rf('한도담', '11.요양보호사 1급', '목욕', '2026-11-04 14:03:00', '58', 'Y'),
    rf('이관리', '3.사회복지사', '요양', '2026-11-04 16:00:00', '20', 'Y'), rf('윤새봄', '11.요양보호사 1급', '요양', '2026-11-06 09:00:00', '', 'N')];
  const FIXED = [['처리상태', '청구년월', '수급자명', '수급자인정번호', '서비스구분', '총액', '공단부담금', '수급자부담금', '가산금'], ['지급', '202611', '강보리', 'L0000001234', '방문요양', '100000.0', '85000.0', '15000.0', '0.0'], ['지급', '202611', '강보리', 'L0000001234', '방문목욕', '50000.0', '42500.0', '7500.0', '0.0'], ['심사불능', '202611', '강보리', 'L0000001234', '방문요양', '9.0', '9.0', '9.0', '0.0']];
  const files = [N.read(SCHED, TODAY), N.read(RFID, TODAY), N.read(FIXED, TODAY)];
  assert.deepEqual(files.map((f) => f.kind), ['sched', 'rfid', 'fixed']);
  const data = { clients: [{ id: 'c1', name: '강보리', no: 'L0000001234' }], staff: [{ id: 's1', name: '윤새봄' }, { id: 's2', name: '한도담' }], months: {} };
  const monthOf = (ym) => (data.months[ym] = data.months[ym] || {}), plansOf = (ym) => (data.months[ym] || {}).plans || [];
  const plan = N.planVisits(files, data, plansOf, newId), m = plan.months['2026-11'];
  assert.deepEqual([m.add.length, m.done.length, m.unused, m.worse, plan.visits.length, plan.fixedBad, plan.noStaff], [3, 2, 1, 2, 1, 1, ['이관리']]);
  assert.deepEqual(N.applyVisits(data, plan, monthOf), { add: 3, done: 2, visits: 1, fixed: 1 });
  const plans = data.months['2026-11'].plans.slice().sort((a, b) => a.date.localeCompare(b.date));
  assert.deepEqual(plans.map((p) => [p.date, p.time, p.service, p.code, p.staffId, p.staffId2, p.done, p.from, p.to]), [['2026-11-03', '09:00', 'care', '90', 's1', '', true, '09:02', '10:34'], ['2026-11-04', '14:00', 'bath', 'none', 's1', 's2', true, '14:01', '15:01'], ['2026-11-05', '09:00', 'care', '90', 's1', '', false, undefined, undefined]]);   // 정한 시각은 그대로, 태그 시각은 실제 시작·끝에
  assert.equal(plans[0].note, '신체활동 60분, 가사 및 일상생활 30분 / 신체기능 유지, 식사기능 유지, 인지기능 악화, 소변 실수 1회 / 특이사항: 식사를 남김');
  assert.equal(data.months['2026-11'].copay.fixed.c1, 22500);
  assert.equal(data.clients[0].flow.visit.date, '2026-11-04');
  // 다시 올리면 더 들어가지 않는다
  const again = N.planVisits(files, data, plansOf, newId).months['2026-11'];
  assert.deepEqual([again.add.length, again.done.length, again.same], [0, 0, 5]);
  // 태그를 먼저 올리고 일정계획을 나중에 올려도 정한 시각이 채워진다
  const late = { clients: [{ id: 'c1', name: '강보리', no: 'L0000001234' }], staff: data.staff, months: {} }, mo2 = (ym) => (late.months[ym] = late.months[ym] || {}), of2 = (ym) => (late.months[ym] || {}).plans || [];
  N.applyVisits(late, N.planVisits([files[1]], late, of2, newId), mo2); N.applyVisits(late, N.planVisits([files[0]], late, of2, newId), mo2);
  assert.deepEqual(late.months['2026-11'].plans.map((p) => [p.date, p.time, p.from || '']).sort(), [['2026-11-03', '09:00', '09:02'], ['2026-11-04', '14:00', '14:01'], ['2026-11-05', '09:00', '']]);
  const l3 = N.planVisits(files, late, of2, newId).months['2026-11']; assert.deepEqual([l3.add.length, l3.done.length, l3.same], [0, 0, 5]);
  // 정한 분이 아닌 요양보호사가 가면 원래 정한 분을 남기고, 짝이 없는 태그는 계획에 없던 방문으로 표시한다. 순서를 바꿔 올려도, 다시 올려도 같다
  const swap = N.read([head, rf('한도담', '11.요양보호사 1급', '요양', '2026-11-03 09:02:11', '92', 'Y'), rf('윤새봄', '11.요양보호사 1급', '요양', '2026-11-09 10:00:00', '92', 'Y')], TODAY);
  [[files[0], swap], [swap, files[0]]].forEach((order) => {
    const d = { clients: [{ id: 'c1', name: '강보리', no: 'L0000001234' }], staff: data.staff, months: {} }, mo = (ym) => (d.months[ym] = d.months[ym] || {}), of = (ym) => (d.months[ym] || {}).plans || [];
    order.forEach((f) => N.applyVisits(d, N.planVisits([f], d, of, newId), mo));
    const at = (day) => d.months['2026-11'].plans.find((p) => p.date === day && p.service === 'care');
    assert.deepEqual([at('2026-11-03').staffId, at('2026-11-03').sid0, at('2026-11-03').time, at('2026-11-03').from], ['s2', 's1', '09:00', '09:02']);
    assert.equal(at('2026-11-09').ex, 1); assert.ok(!at('2026-11-03').ex);
    const re = N.planVisits([files[0], swap], d, of, newId).months['2026-11']; assert.deepEqual([re.add.length, re.done.length], [0, 0]);
  });
});

test('옛 엑셀(.xls)도 읽고, 쪽마다 나뉜 시트는 이어 붙인 것을 맨 앞에 둔다', async () => {
  ['xls', 'xlsread'].forEach((f) => require(path.join(__dirname, '../assets/js', f + '.js')));
  const L = globalThis.LTC, bytes = L.xls([['이름', '금액'], ['가나다', 1000]], [], 'Page 1');
  const sheets = await L.sheet.readSheets(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
  assert.deepEqual(sheets[0].rows.slice(0, 2), [['이름', '금액'], ['가나다', '1000']]);
});
test('공단 자료: 달마다 나눠 받은 같은 종류 파일을 함께 올리면 모두 들어간다', () => {
  const H = ['처리상태', '청구년월', '수급자명', '수급자인정번호', '서비스구분', '총액', '공단부담금', '수급자부담금', '가산금'], row = (ym, self) => ['지급', ym, '강보리', 'L0000001234', '방문요양', '100000', '0', String(self), '0'];
  const f = (name, rows) => Object.assign(N.read(rows, TODAY), { name });
  const j = N.join([f('청구확정내역_202611.xlsx', [H, row('202611', 300), row('202611', 50)]), f('청구확정내역_202610.xlsx', [H, row('202610', 200)]), f('청구확정내역_202611 (1).xlsx', [H, row('202611', 310)])]);
  assert.deepEqual([j.length, j[0].names.length, j[0].rows], [1, 3, 4]);
  const plan = N.planVisits(j, { clients: [{ id: 'c1', name: '강보리', no: 'L0000001234' }], staff: [] }, () => [], () => 'x');
  assert.deepEqual(plan.fixed, { '2026-10': { c1: 200 }, '2026-11': { c1: 310 } });   // 같은 달 파일이 둘이면 뒤의 것만
  const W = ['성명', '생년월일', '보유자격증', '근무기간'], w = (term) => [W, ['윤새봄', '1970-05-10', '요양보호사 1급', term]];
  const s = N.join([f('요양보호사정보_202611.xlsx', w('2025-01-02~2026-11-30')), f('요양보호사정보_202501.xlsx', w('2025-01-02~'))]);
  assert.deepEqual(s[0].list.map((x) => x.terms), [[{ join: '2025-01-02', leave: '2026-11-30' }]]);   // 뒤 달 파일의 퇴사일
});
test('공단 자료: 시작·끝 시각이 든 RFID 전송내역과 계약자 명부를 읽고, 납부표는 까닭을 알려 준다', () => {
  const H = ['NO', '구분', '수급자 성명 (서명)', '인정관리번호', '요양 요원 (서명)', '급여 종류', '총시간', '급여계약통보', '', '서비스제공', '', '사용여부'], S = ['', '', '', '', '', '', '', '시작', '종료', '시작', '종료', ''];
  const row = (how, a, b, use) => ['1', how, '강보리 (Y)', 'L0000001234', '윤새봄 (N)', '요양', '83분', '', '', a, b, use];
  const r = N.read([H, S, row('자동전송', '2026.12.01 07:44:10', '2026.12.01 09:08:02', '사용'), row('종료미전송', '2026.12.02 07:44:10', '-', '사용'), row('자동전송', '2026.12.03 07:44:10', '2026.12.03 08:44:02', '미사용')], TODAY);
  assert.deepEqual([r.kind, r.label, r.list.length], ['rfid', 'RFID 전송내역', 3]);
  assert.deepEqual(r.list.map((x) => [x.date, x.time, x.mins, x.client, x.staff, x.half, x.used]), [['2026-12-01', '07:44', 84, '강보리', '윤새봄', false, true], ['2026-12-02', '07:44', 0, '강보리', '윤새봄', true, true], ['2026-12-03', '07:44', 60, '강보리', '윤새봄', false, false]]);
  const d = N.read([['계약자 명부 조회'], ['성명', '등급', '생년월일', '급여종류', '계약일자', '계약시작일', '계약종료일', '최종급여 제공일자'], ['강보리', '4등급', '1950-01-10', '방문요양', '2023-09-08', '2023-09-08', '2024-12-01', '2024-12-01']], TODAY);
  assert.deepEqual([d.kind, d.label, d.list.length, d.list[0].flow.end.date, d.list[0].deals[0].svc], ['deal', '계약자 명부', 1, '2024-12-01', 'care']);
  assert.match(N.kindOf([['수급자', '등급', '본인 부담율', '월한도액', '금월', '금월 본인 부담금']]).other, /납부표/);
});
test('공단에 같은 입사일로 근무 중과 퇴사가 함께 있으면 퇴사일을 넣지 않고, 퇴사일 뒤에 방문이 있으면 알린다', () => {
  require(path.join(__dirname, '../assets/js/client-flow.js'));
  const W = ['성명', '생년월일', '보유자격증', '근무기간'], r = (t) => ['윤새봄', '1970-05-10', '요양보호사 1급', t], f = (name, ...t) => Object.assign(N.read([W, ...t.map(r)], TODAY), { name });
  const mk = (visits) => ({ clients: [], staff: [{ id: 's1', name: '윤새봄', birth: '1970-05', join: '2025-01-06', leave: '' }], months: { '2026-11': { visits } } }), V = [{ staffId: 's1', clientId: 'c', service: 'family', code: '60', count: 20 }];
  const look = (d, files) => N.preview(files, d, false).staff[0], open = '2025-01-06 ~ 9999-12-31', shut = '2025-01-06 ~ 2025-12-01';
  [[open, shut], [shut, open]].forEach((p) => { const x = look(mk([]), [f('요양보호사정보_202512.xlsx', ...p)]); assert.ok(!x.keys.includes('leave')); assert.ok(x.notes.some((t) => t.includes('함께'))); });
  const one = look(mk([]), [f('a.xlsx', shut)]); assert.equal(one.want.leave, '2025-12-01'); assert.ok(one.keys.includes('leave'));   // 퇴사만 있고 방문이 없으면 그대로 넣는다
  const w = look(mk(V), [f('a.xlsx', shut)]); assert.ok(!w.keys.includes('leave')); assert.ok(w.notes.some((t) => t.includes('2026-11')));
  const j = N.join([f('요양보호사정보_202512.xlsx', open, shut), f('요양보호사정보_202611.xlsx', open)]); assert.deepEqual(j[0].list[0].terms, [{ join: '2025-01-06', leave: '' }]);
  const F = globalThis.LTC.clientFlow, d = mk(V); assert.equal(F.workAfter(d, d.staff[0], '2025-12-01'), '2026-11'); assert.equal(F.workAfter(d, d.staff[0], '2026-11-03'), ''); assert.equal(F.workAfter(d, d.staff[0]), '');
});
