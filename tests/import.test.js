/* 엑셀·붙여 넣기로 직원, 수급자, 청구내역 가져오기. 이름과 번호는 모두 지어낸 것이다 */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const zlib = require('node:zlib');
['tax-table', 'rates', 'engine', 'sheet', 'staff-import', 'client-import', 'claims', 'xls', 'statements'].forEach((f) => require(path.join(__dirname, '../assets/js', f + '.js')));
const L = globalThis.LTC;

let n = 0;
const newId = () => 'id' + (++n);
const buffer = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.length);

/* ---------- 파일 읽기 ---------- */

// 시험용 xlsx: 필요한 파일만 넣은 압축 파일을 만든다
function zip(files) {
  const parts = [], dir = [];
  let at = 0;
  Object.entries(files).forEach(([name, text]) => {
    const raw = Buffer.from(text), body = zlib.deflateRawSync(raw), label = Buffer.from(name);
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(20, 4); head.writeUInt16LE(8, 8);
    head.writeUInt32LE(zlib.crc32 ? zlib.crc32(raw) : 0, 14); head.writeUInt32LE(body.length, 18); head.writeUInt32LE(raw.length, 22); head.writeUInt16LE(label.length, 26);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); head.copy(c, 10, 8, 30); c.writeUInt32LE(at, 42);
    parts.push(head, label, body); dir.push(c, label);
    at += 30 + label.length + body.length;
  });
  const d = Buffer.concat(dir), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(Object.keys(files).length, 8); end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(d.length, 12); end.writeUInt32LE(at, 16);
  return Buffer.concat(parts.concat(d, end));
}

test('xlsx: 공유 글자, 바로 적은 글자, 날짜, 빈칸을 읽는다', async () => {
  const file = zip({
    'xl/workbook.xml': '<workbook xmlns:r="r"><sheets><sheet name="직원" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>',
    'xl/sharedStrings.xml': '<sst><si><t>이름</t></si><si><t>입사일</t></si><si><r><t>가상</t></r><r><t>하나 &amp; 둘</t></r></si></sst>',
    'xl/styles.xml': '<styleSheet><cellXfs><xf numFmtId="0"/><xf numFmtId="14"/></cellXfs></styleSheet>',
    'xl/worksheets/sheet1.xml': '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="D1" t="inlineStr"><is><t>시급</t></is></c></row>'
      + '<row r="2"><c r="A2" t="s"><v>2</v></c><c r="B2" s="1"><v>45353</v></c><c r="D2"><v>12900</v></c></row></sheetData></worksheet>',
  });
  const [sheet] = await L.sheet.readSheets(buffer(file));
  assert.equal(sheet.name, '직원');
  assert.deepEqual(sheet.rows, [['이름', '입사일', '', '시급'], ['가상하나 & 둘', '2024-03-02', '', '12900']]);
});

test('CSV: 엑셀이 저장한 한글(EUC-KR)과 따옴표 안의 쉼표를 읽는다', async () => {
  // '이름,시급\r\n가상,"12,900"' (EUC-KR)
  const euc = Buffer.from([0xc0, 0xcc, 0xb8, 0xa7, 0x2c, 0xbd, 0xc3, 0xb1, 0xde, 0x0d, 0x0a, 0xb0, 0xa1, 0xbb, 0xf3, 0x2c, 0x22, 0x31, 0x32, 0x2c, 0x39, 0x30, 0x30, 0x22]);
  const [sheet] = await L.sheet.readSheets(buffer(euc));
  assert.deepEqual(sheet.rows, [['이름', '시급'], ['가상', '12,900']]);
});

/* ---------- 직원 ---------- */

const staffOf = (text, o) => {
  const rows = L.sheet.parseText(text);
  return L.staffImport.build(Object.assign({ rows, defaults: {}, existing: [], ym: '2026-12', rates: L.ratesFor('2026-12', {}), templates: L.defaultTemplates() }, L.staffImport.detect(rows), o));
};

test('직원 여러 명: 열을 맞추고 주민등록번호에서는 태어난 달만 쓴다', () => {
  const [a, b] = staffOf('직원 명단\n성명\t직책\t시급\t입사일자\t주민등록번호\n가상하나\t요양보호사\t12,900원\t2024.3.2\t700511-2000000\n가상둘\t사회복지사\t월 2,300,000\t24/5/1\t1960-01-02');
  assert.equal(a.staff.name, '가상하나');
  assert.equal(a.staff.hourly, 12900);
  assert.equal(a.staff.join, '2024-03-02');
  assert.equal(a.staff.birth, '1970-05');
  assert.ok(a.ok);
  assert.ok(!JSON.stringify(a).includes('2000000'));
  assert.equal(b.staff.job, 'social');
  assert.deepEqual([b.staff.payType, b.staff.monthly, b.staff.hourly], ['monthly', 2300000, 0]);
  assert.equal(b.staff.ins.np, true, '나이는 달마다 자동으로 따지므로 끄지 않는다');
  assert.ok(b.notes.some((t) => t.includes('만 60세')));
});

test('직원 여러 명: 4대보험을 한 칸에 적은 명단', () => {
  const ins = staffOf('이름\t시급\t4대보험\n가\t13000\t가입\n나\t13000\t미가입\n다\t13000\t고용, 산재').map((x) => x.staff.ins);
  assert.deepEqual(ins, [{ np: true, hi: true, ei: 'full', wc: true, set: true }, { np: false, hi: false, ei: 'none', wc: true, set: true }, { np: false, hi: false, ei: 'full', wc: true, set: true }]);
});

test('직원 여러 명: 읽지 못한 값은 비우고 알리며 처음부터 골라 두지 않는다', () => {
  const [a] = staffOf('이름\t시급\t입사일\n가상하나\t13000\t2025-13-40');
  assert.equal(a.staff.join, '');
  assert.equal(a.ok, false);
  assert.match(a.problems[0], /입사일/);
});

test('직원 여러 명: 이미 있는 사람은 표에 적힌 항목만 고친다', () => {
  const old = { id: 'a', name: '가상 하나', job: 'caregiver', join: '2020-01-01', contracts: [{ id: 'k', target: 'base', code: '', from: '', payType: 'hourly', hourly: 12000, juhyuIncluded: true }] };
  const [a] = staffOf('이름\t시급\n가상하나\t13,000', { existing: [old] });
  assert.equal(a.old, 'a');
  assert.equal(a.ok, false);
  const next = L.staffImport.merge(old, a, newId, '2026-12', '');
  assert.equal(next.join, '2020-01-01');
  assert.equal(L.termsAt(next, '2026-12').base.hourly, 13000);
});

test('직원 여러 명: 템플릿을 함께 적용한다', () => {
  const templates = L.defaultTemplates().map((t) => Object.assign(t, { perVisit: 15000, hourly: 13000 }));
  const [a, b] = staffOf('이름\t급여계약\n가\t가족요양 60분 공제, 일반요양 180분\n나\t', { templates, defaults: { template: 't-care-120' } });
  assert.deepEqual(a.templates.map((t) => t.id), ['t-family-60-copay', 't-care-180']);
  assert.deepEqual(b.templates.map((t) => t.id), ['t-care-120']);
  const s = L.staffImport.create(a, newId, '');
  assert.deepEqual(Object.keys(L.termsAt(s, '2026-12')).filter((k) => k !== 'base').sort(), ['care-180', 'family-60']);
});

/* ---------- 수급자 ---------- */

const clientsOf = (text, existing = []) => {
  const rows = L.sheet.parseText(text);
  return L.clientImport.build(Object.assign({ rows, defaults: { copay: '' }, existing }, L.clientImport.detect(rows)));
};

test('수급자 여러 명: 등급과 본인부담 구분을 읽고 인정번호는 전체를 둔다', () => {
  const list = clientsOf('수급자명\t장기요양인정번호\t등급\t본인부담구분\n수하나\tL0000001234\t3등급\t일반\n수둘\tL0000005678-101\t인지지원등급\t감경 40%\n수셋\t\t2\t기초수급');
  assert.deepEqual(list.map((x) => [x.client.name, x.client.tail, x.client.grade, x.client.copay]), [['수하나', '1234', '3', 'general'], ['수둘', '5678', '6', 'cut40'], ['수셋', '', '2', 'none']]);
  assert.equal(L.clientImport.noOf('L0012345678-101'), 'L0012345678'); assert.equal(L.clientImport.noOf('1234'), '');
  assert.deepEqual(list.map((x) => x.client.no), ['L0000001234', 'L0000005678', '']);
});

test('수급자 여러 명: 청구내역으로 등록된 수급자의 빈 등급을 채운다', () => {
  const old = { id: 'c1', name: '수하나', tail: '1234', grade: '', copay: '' };
  const [a, b] = clientsOf('이름\t인정번호\t등급\t구분\n수하나\tL0000001234\t4등급\t일반\n수하나\tL0000009999\t1등급\t일반', [old]);
  assert.equal(a.old, 'c1');
  assert.deepEqual(L.clientImport.merge(old, a), { id: 'c1', name: '수하나', tail: '1234', no: 'L0000001234', grade: '4', copay: 'general' });
  assert.equal(b.old, undefined, '이름이 같아도 번호가 다르면 다른 사람이다');
});

/* ---------- 공단 청구내역 ---------- */

const HEAD = ['처리상태', '수급자성명', '인정관리번호', '일자', '서비스시작시간', '서비스종료시간', '요양보호사명', '수가코드', '수가명', '수가', '감산점수', '감산비율'];
const row = (o) => {
  const x = Object.assign({ status: '청구의뢰', client: '수하나', no: 'L0000001234', date: '2026-10-05', start: '09:00', end: '12:00', worker: '직원가', code: 'B1100008', label: '방문당 180분', price: 57020 }, o);
  return [x.status, x.client, x.no, x.date, x.start, x.end, x.worker, x.code, x.label, String(x.price), '0', '0'];
};
const parse = (list) => { const rows = [HEAD].concat(list.map(row)); return L.claims.parse(Object.assign({ rows }, L.claims.detect(rows))); };
const empty = () => ({ org: { five: true, sundayPremium: true, longevityNet: true }, staff: [], clients: [], months: {}, rateOverrides: {} });
const put = (list) => {
  const data = empty();
  parse(list).months.forEach((m) => L.claims.apply(data, m, { newId }));
  return data;
};

test('청구내역: 열 열 개를 자동으로 맞추고 달마다 나눈다', () => {
  const p = parse([{}, { date: '2026-10-06' }, { date: '2026-11-02' }]);
  assert.deepEqual(p.missing, []);
  assert.equal(p.unread, 0);
  assert.deepEqual(p.months.map((m) => [m.ym, m.count, m.total]).sort(), [['2026-10', 2, 114040], ['2026-11', 1, 57020]]);
});

test('청구내역: 직원과 수급자를 등록하고 공단 금액을 매출로 쓴다', () => {
  const data = put([{ price: 57020 }, { date: '2026-10-06', price: 50000 }]);
  assert.deepEqual([data.staff.length, data.clients.length, data.clients[0].tail, data.clients[0].grade], [1, 1, '1234', '']);
  const m = L.computeMonth(data, '2026-10');
  assert.equal(m.revenue.total, 107020);
  assert.equal(m.pays[0].workedHours, 6);
  assert.equal(m.noPay, 1);
});

test('청구내역: 방문목욕은 직원 두 명의 줄을 한 번으로 묶는다', () => {
  const bath = { code: 'B2500000', label: '차량이용(차량내)', price: 88990 };
  const list = [bath, Object.assign({ worker: '직원나' }, bath)].map((x) => Object.assign({}, x, { label: '방문목욕 차량내' }));
  const m = L.computeMonth(put(list), '2026-10');
  assert.equal(m.revenue.total, 88990);
  assert.equal(m.month.visits.length, 1);
  assert.equal(m.pays.length, 2);
  // 한 명의 줄만 심사불능이어도 두 번 세지 않는다
  assert.equal(L.computeMonth(put([list[0], Object.assign({}, list[1], { status: '심사불능' })]), '2026-10').revenue.total, 88990);
});

test('청구내역: 심사불능 뒤 다시 청구한 방문은 한 번만 세고, 불능으로 끝난 방문은 매출에서 뺀다', () => {
  const again = parse([{ status: '심사불능' }, { status: '청구의뢰' }, { status: '지급', start: '09:03' }]).months[0];
  assert.deepEqual([again.count, again.total, again.repeated, again.rejected], [1, 57020, 2, 0]);
  const m = L.computeMonth(put([{ status: '심사불능' }]), '2026-10');
  assert.equal(m.revenue.total, 0);
  assert.equal(m.pays[0].workedHours, 3);
});

test('청구내역: 심사불능으로 남은 방문은 모두 넣기, 근무시간만 넣기, 모두 빼기 중에 고른다', () => {
  // 직원가 2건 중 1건 불능(중증 가산 포함), 직원나는 불능 1건뿐
  const [raw] = parse([{}, { date: '2026-10-06', status: '심사불능' }, { date: '2026-10-06', status: '심사불능', code: 'B1703001', label: '중증 수급자 가산', price: 6000 },
    { date: '2026-10-07', status: '심사불능', client: '수둘', no: 'L0000005678', worker: '직원나' }]).months;
  assert.deepEqual([raw.rejected, raw.lost], [2, 57020 * 2 + 6000]);
  const result = (mode) => {
    const data = empty(), m = L.claims.choose(raw, mode);
    L.claims.apply(data, m, { newId });
    const c = L.computeMonth(data, '2026-10');
    assert.equal(c.revenue.total, m.total);
    return [m.count, c.revenue.total, L.sum(c.pays, (x) => x.workedHours), data.staff.length, data.clients.length];
  };
  assert.deepEqual(result('sales'), [3, 57020 * 3 + 6000, 9, 2, 2]);
  assert.deepEqual(result('hours'), [3, 57020, 9, 2, 2]);
  assert.deepEqual(result('skip'), [1, 57020, 3, 1, 1], '뺀 방문만 한 직원과 수급자는 새로 등록하지 않는다');
  assert.deepEqual(result(undefined), result('hours'));
});

test('청구내역: 같은 날 다른 시간의 방문은 따로 센다', () => {
  assert.equal(parse([{}, { start: '15:00', end: '18:00' }]).months[0].count, 2);
});

test('청구내역: 중증 가산은 방문에 합치고 직원 가산금으로 잡는다', () => {
  const m = L.computeMonth(put([{}, { code: 'B1703001', label: '중증 수급자 가산', price: 6000 }]), '2026-10');
  assert.equal(m.month.visits.length, 1);
  assert.equal(m.revenue.benefit, 57020);
  assert.equal(m.revenue.grants, 6000);
});

test('청구내역: 일요일·공휴일 가산과 270분 이상 방문의 근무시간', () => {
  const [v] = parse([{ date: '2026-10-04', code: 'B1100108', label: '방문당 180분 (심야/일요일)' }]).months[0].visits;
  assert.equal(v.sunday, 1);
  const m = L.computeMonth(put([{ start: '09:00', end: '14:40', code: 'B1100011', label: '방문당 270분이상', price: 90000 }]), '2026-10');
  assert.equal(m.pays[0].workedHours, 5.5);
});

test('청구내역: 다시 올리면 전에 가져온 줄만 바꾸고 마감한 달은 알린다', () => {
  const data = put([{}, { date: '2026-10-06' }]);
  data.months['2026-10'].visits.push({ id: 'mine', clientId: data.clients[0].id, staffId: data.staff[0].id, service: 'care', code: '120', count: 1 });
  const [m] = parse([{}]).months;
  assert.deepEqual([L.claims.plan(data, m).manual, L.claims.plan(data, m).before], [1, 2]);
  L.claims.apply(data, m, { newId, keepManual: true });
  assert.deepEqual(data.months['2026-10'].visits.map((v) => v.count), [1, 1]);
  L.claims.apply(data, m, { newId });
  assert.deepEqual(data.months['2026-10'].visits.map((v) => v.src), ['claim']);
  assert.equal(data.staff.length, 1);
  data.months['2026-10'].closed = '2026-11-01';
  assert.ok(L.claims.plan(data, m).closed);
});

test('청구내역: 손으로 고친 줄은 수가표로 다시 계산한다', () => {
  const data = put([{ price: 1 }]);
  data.clients[0].grade = '3';
  L.claims.release(data.months['2026-10'].visits[0]);
  assert.equal(L.computeMonth(data, '2026-10').revenue.total, L.ratesFor('2026-10', {}).care['180']);
});

test('청구내역: 모르는 수가는 넣지 않고 이름과 건수를 알린다', () => {
  const m = parse([{}, { code: 'Z9', label: '처음 보는 수가' }]).months[0];
  assert.equal(m.count, 1);
  assert.deepEqual(m.unknown, { '처음 보는 수가': 1 });
});

test('은행과 계좌: 이름이나 코드로 은행을 찾고 계좌번호는 숫자만 남긴다', () => {
  assert.deepEqual(['국민', 'KB국민은행', '004', '4', '신한은행', '농협', '카카오뱅크', '모름은행', ''].map(L.bankCode), ['004', '004', '004', '004', '088', '011', '090', null, null]);
  assert.deepEqual(['123-45-678901', '0012345678', '12ab', ''].map(L.accountOf), ['12345678901', '0012345678', null, null]);
  assert.ok(L.staffImport.TEMPLATE.includes('은행') && L.staffImport.TEMPLATE.includes('입금계좌'));
});

test('직원 여러 명 추가: 은행명과 입금계좌 열을 읽고, 이미 있는 직원에게도 넣는다', () => {
  const rows = [['이름', '은행명', '입금계좌번호'], ['가나다', '신한', '110-123-456789'], ['라마바', '없는은행', '12']];
  const d = L.staffImport.detect(rows);
  assert.deepEqual(d.mapping, ['name', 'bank', 'account']);
  const old = { id: 'o', name: '가나다', contracts: [] };
  const items = L.staffImport.build({ rows, header: d.header, mapping: d.mapping, defaults: {}, existing: [old], ym: '2026-12', rates: L.ratesFor('2026-12', {}), templates: [] });
  assert.deepEqual([items[0].staff.bank, items[0].staff.account], ['088', '110123456789']);
  assert.equal(items[1].problems.length, 2);
  const merged = L.staffImport.merge(old, items[0], newId, '2026-12');
  assert.deepEqual([merged.bank, merged.account], ['088', '110123456789']);
});

test('청구명세서(.xls): 명세서마다 가산금액을 읽어 달과 급여별로 모은다', () => {
  // 지어낸 명세서 두 장. 실제 양식처럼 이름표 아래 줄에 금액이 있다
  const page = (name, id, serial, total, base, amount) => [
    ['', '방문목욕 장기요양급여비용 청구명세서'],
    ['기관기호', '00000000000', '기관명칭', '예시센터', '일련번호', serial],
    ['성 명', name, '장기요양\n인정번호', id],
    ['당월급여\n개시일', '2026.11.03', '총 급여일수', 4],
    ['장기요양\n급여비용', '총 액', '가산 후 총액', '본인부담금', '청구액', '가산 후 청구액', '가산기준금', '가산', '점수', '수급자수', '가산금액'],
    ['', total, total + amount, 0, total, total + amount, base, '', '3.2', 117, amount],
  ];
  const rows = page('가나다', 'L0000000001', 1, 100000, 85000, 4180).concat(page('라마바', 'L0000000002', 2, 200000, 170000, 8370));
  const bytes = L.xls(rows, [], '명세서');
  const sheets = L.statements.readXls(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
  assert.equal(sheets[0].rows[2][1], '가나다');
  const groups = L.statements.parse(sheets);
  assert.equal(groups.length, 1);
  const g = groups[0];
  assert.deepEqual([g.ym, g.kind, g.count, g.total, g.base, g.amount, g.points, g.clients], ['2026-11', 'bath', 2, 300000, 255000, 12550, 3.2, 117]);
  assert.ok(!JSON.stringify(g).includes('가나다') && !JSON.stringify(g).includes('L0000000001'));
  const month = {};
  L.statements.apply(month, g, 'a.xls', '2026-12-20');
  L.statements.apply(month, g, 'b.xls', '2026-12-21'); // 같은 명세서를 다시 올려도 두 번 세지 않는다
  assert.equal(L.addPaidOf(month).bath.amount, 12550);
  assert.equal(L.addPaidOf(month).bath.count, 2);
});

test('직원 양식 생일, 휴대전화와 빈칸 보존',()=>{
  const imp=L.staffImport;
  const rows=[imp.TEMPLATE];
  const add=(dob,phone)=>rows.push(rows[0].map(t=>t==='이름'?'예시':t.startsWith('생년월일')?dob:t.includes('휴대전화')?phone:''));
  add('20000229','1000000000');
  add('','');
  add('2000-02','010-1');
  const d=imp.detect(rows);
  const [a,b,c]=imp.build({rows,...d,defaults:{},existing:[],ym:'2026-12',rates:L.ratesFor('2026-12',{}),templates:[]});
  assert.deepEqual([a.staff.birth,a.staff.birthDay,a.staff.slipPhone],['2000-02','29','01000000000']);
  const saved=imp.merge(imp.create(a,newId,''),b,newId,'2026-12');
  assert.deepEqual([saved.birthDay,saved.slipPhone],['29','01000000000']);
  assert.ok(c.problems.length);
  assert.ok(!c.staff.birthDay);
});

/* ---------- 채운 양식 ---------- */

test('채운 양식: 등록된 직원·수급자를 내려받아 그대로 다시 올리면 같은 사람으로 읽히고 값이 그대로다', async () => {
  const s = { id: 's1', name: '김하나', job: 'caregiver', unit: 'care', join: '2022-03-02', leave: '', birth: '1970-05', birthDay: 11, slipPhone: '01000000000', bank: '004', account: '00123456789012', address: '예시시 예시로 1, 101호', family: 2, children: 1, contracts: [] };
  const rows = L.staffImport.filled([s]);
  assert.equal(rows[0].length, rows[1].length);
  const back = (await L.sheet.readSheets(buffer(Buffer.from(L.sheet.writeXlsx(rows, '직원')))))[0].rows;
  assert.deepEqual(back[1].filter(Boolean), rows[1].filter(Boolean));
  const d = L.staffImport.detect(back);
  const [it] = L.staffImport.build({ rows: back, header: d.header, mapping: d.mapping, defaults: {}, existing: [s], ym: '2026-12', rates: L.ratesFor('2026-12', {}), templates: [] });
  assert.equal(it.old, 's1'); assert.deepEqual(it.problems, []);
  const m = L.staffImport.merge(s, it);
  ['name', 'job', 'unit', 'join', 'birth', 'birthDay', 'slipPhone', 'bank', 'account', 'address', 'family', 'children'].forEach((k) => assert.equal(String(m[k]), String(s[k]), k));
  assert.deepEqual(m.contracts, []);

  const c = [{ id: 'c1', name: '강보리', grade: '3', copay: 'cut40', tail: '1234' }, { id: 'c2', name: '나두리', grade: '6', copay: 'none' }];
  const crow = L.clientImport.filled(c);
  const items = L.clientImport.build(Object.assign({ rows: crow, defaults: { copay: '' }, existing: c }, L.clientImport.detect(crow)));
  assert.deepEqual(items.map((x) => [x.old, x.client.grade, x.client.copay, x.problems.length]), [['c1', '3', 'cut40', 0], ['c2', '6', 'none', 0]]);
});

test('업무수행일지·평가지는 명단으로 보지 않고, 수급자 명단은 명단으로 본다', () => {
  const P = globalThis.LTC.sheet.isPaper;
  assert.equal(P([['사회복지사 업무수행일지'], [], ['가상센터'], ['연번', '수급자명', '방문일시'], ['1', '욕구사정, 급여제공계획', '']]), true);
  assert.equal(P([['낙상위험도'], [], ['수급자', '강보리']]), true); assert.equal(P([['', '방문요양 상담일지', '']]), true);
  assert.equal(P([['수급자 목록'], [], ['연번', '수급자명', '인정등급']]), false); assert.equal(P([['이름', '등급', '결과평가'], ['강보리', '3', 'O']]), false); assert.equal(P([['사회복지사 업무수행일지 현황'], ['연번', '수급자명']]), false); assert.equal(P([['수급자 명단', '상담일지 담당']]), false); assert.equal(P([]), false);
});
