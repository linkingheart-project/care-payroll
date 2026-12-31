/* 인쇄물. 이름은 모두 지어낸 것이다 */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
['tax-table', 'rates', 'engine', 'client-flow', 'schedule', 'weekly', 'care-notes', 'form-kit', 'form-specs', 'billing', 'papers'].forEach((f) => require(path.join(__dirname, '../assets/js', f + '.js')));
const LTC = globalThis.LTC, P = LTC.papers, plain = (h) => h.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
const base = () => ({ org: { name: '해솔센터', careNo: '1-23456', owner: '도하늘', bizNo: '1234567890' + '0', address: '가상시 1' },
  clients: [{ id: 'a', name: '강보리', birth: '1940-02-03', grade: '3', copay: 'general', no: 'L0000000001', flow: { service: { date: '2026-11-05' } } }], staff: [{ id: 's', name: '윤새봄', job: 'caregiver', join: '2024-01-02' }, { id: 't', name: '한도담', job: 'social', join: '2025-01-02' }],
  months: { '2026-11': { plans: [] } }, snotes: [], meetings: [] });
const row = (o) => Object.assign({ id: 'a', client: base().clients[0], ym: '2026-11', total: 1000000, self: 150000, fromPay: 0, due: 150000, paid: 150000, left: 0, receipt: '', pays: [{ date: '2026-12-10', amount: 150000, name: '강보호', how: '계좌이체' }] }, o);

test('급여비용 명세서: 금액 칸이 서로 맞고, 이용한 기간과 사업자번호가 들어간다', () => {
  const t = plain(P.bill(row(), base(), '2026-12-30'));
  ['[별지 제24호서식] &lt;개정 2013.6.10&gt;', '본인부담금① 150,000', '공단부담금② 850,000', '급여 계③(①+②) 1,000,000', '2026.11.05 ~ 2026.11.30', '123-45-67890', '현금 150,000', '합계 150,000', '2026년 12월 10일'].forEach((x) => assert.ok(t.includes(x), x));
  const c = plain(P.bill(row({ receipt: '123456789', paid: 50000, left: 70000, fromPay: 30000, pays: [{ date: '2026-12-10', amount: 50000, name: '', how: '카드' }] }), base(), '2026-12-30'));
  ['카드 50,000', '현금영수증 30,000', '합계 80,000', '현금승인번호 123456789', '남은 금액 70,000원'].forEach((x) => assert.ok(c.includes(x), x));
});
test('제공기록지: 한 주에 한 장, 기록하지 않은 방문의 시각은 비운다', () => {
  const d = base(), mk = (date, o) => Object.assign({ id: date, date, clientId: 'a', staffId: 's', service: 'care', code: '180', time: '09:00' }, o);
  d.months['2026-11'].plans = [mk('2026-11-02', { done: true, from: '09:05', to: '12:06' }), mk('2026-11-03'), mk('2026-11-09', { done: true }), mk('2026-11-10', { service: 'bath', code: 'in' })];
  const l = P.careSheets(d.clients[0], '2026-11', d), a = plain(l[0]); assert.equal(l.length, 2);
  assert.ok(a.includes('11/2 11/3 / /')); assert.ok(a.includes('총시간 181 분 분')); assert.ok(a.includes('시작시간 09:05 : :')); assert.ok(plain(l[1]).includes('종료시간 12:00'));
  const b = P.bathSheets(d.clients[0], '2026-11', d); assert.equal(b.length, 1); assert.ok(plain(b[0]).includes('11 월 10 일')); assert.equal((b[0].match(/class="b"/g) || []).length, 3);
});
test('일정표와 1~31일 표: 그달 날짜 수와 방문 수', () => {
  const d = base(); d.months['2026-11'].plans = [{ id: '1', date: '2026-11-02', clientId: 'a', staffId: 's', service: 'care', code: '180', time: '09:00' }, { id: '2', date: '2026-11-04', clientId: 'a', staffId: 's', service: 'bath', code: 'in', time: '14:00' }];
  const c = P.monthCal(d, '2026-11', 'c', 'a'); assert.ok(plain(c).includes('09:00~12:00 요양 윤새봄')); assert.ok(plain(c).includes('모두 2번 (요양 1, 목욕 1), 방문요양 3시간')); assert.ok(plain(c).includes('14:00 목욕'));
  const g = P.dayGrid(d, '2026-11', 'c'); assert.equal((g.match(/<th scope="col">/g) || []).length, 32); assert.ok(plain(g).includes('14목')); assert.equal(P.dayGrid(d, '2026-10', 'c'), '');
});
test('기록지, 교육, 회의록: 칸과 서명', () => {
  const d = base(), r = { id: 'n', type: 'consult', clientId: 'a', staffId: 't', date: '2026-11-12', kind: '방문상담(요양)', method: '방문', to: '<딸>', text: '잘 지냄', action: '유지' };
  const t = plain(P.note(r, d, { sign: true })); ['방문상담 일지', '상담한 날 2026.11.12', '&lt;딸&gt;', '조치·급여반영 유지', '한도담 (서명 또는 인)', '급여개시일 2026.11.05'].forEach((x) => assert.ok(t.includes(x), x)); assert.ok(!P.note(r, d, { sign: false }).includes('서명 또는 인'));
  d.snotes = ['s', 't'].map((id) => ({ id, type: 'edu', clientId: id, date: '2026-05-06', kind: '노인인권', to: '1시간' })); const s = P.sessions(d, '2026-01-01', '2026-12-31'); assert.deepEqual([s.length, s[0].names], [1, ['윤새봄', '한도담']]); assert.ok(plain(P.eduSheet(s[0], d, true)).includes('참석 2명'));
  const m = { id: 'm', kind: 'case', date: '2026-06-01', clientId: 'a', staffIds: ['s', 't'], others: '보호자', topic: '낙상', text: '논의', plan: '계획', apply: '', review: '' }; assert.ok(plain(P.meeting(m, d)).includes('급여제공 반영')); assert.ok(plain(P.meeting(m, d, 'sign')).includes('참석 3명'));
});
test('급여 제공 계획서: 적은 칸이 서식 자리에 들어간다', () => {
  const K = LTC.formKit, SP = K.SPECS.plan, form = { [K.keyOf(SP, /^목표 \(방문요양\)/)]: '스스로 걷기', [K.keyOf(SP, /^급여제공계획 내용$/)]: [['방문요양', '신체', '보행', '이동 도움', '부축', '주5회', '60', '한도담']], [K.keyOf(SP, /^급여제공계획 작성$/)]: [['방문요양', '2026.11.01', '1년', '2026.11.05~2027.11.04', '2026.11.04', '2026.11.06']], [K.keyOf(SP, /^성명$/)]: '강보호' };
  const t = plain(P.planSheet({ type: 'plan', clientId: 'a', staffId: 't', date: '2026-11-04', sent: '2026-11-06', form }, base()));
  ['[별지 제11호의3서식]', '스스로 걷기', '방문요양 신체 보행 이동 도움 부축 주5회 60 한도담', '2026.11.05~2027.11.04', '2026년 11월 6일', '강보호'].forEach((x) => assert.ok(t.includes(x), x));
});
test('청구대장과 입금대장: 합계가 맞는다', () => {
  const l = [row(), row({ id: 'b', client: { id: 'b', name: '나들꽃', copay: 'none' }, total: 500000, self: 0, paid: 0, pays: [], fromPay: 0 })];
  assert.ok(plain(P.dueBook(l, '2026-11', base())).includes('합계 2명 1,350,000 150,000 0 1,500,000')); assert.ok(plain(P.paidBook(l, '2026-11', base())).includes('합계 1건 150,000')); assert.ok(plain(P.receipt(l[0], l[0].pays[0], base())).includes('기관 보관용'));
});
test('급여 제공 계획서: 급여 종류마다 한 장이고, 되풀이되는 빈 칸은 위와 합친다', () => {
  const K = LTC.formKit, SP = K.SPECS.plan, body = K.keyOf(SP, /^급여제공계획 내용$/), made = K.keyOf(SP, /^급여제공계획 작성$/), rows = [['방문요양', '신체', '위생', '옷', '갈아입기', '일 1회', '10', '한도담'], ['', '', '', '몸 씻기', '물 뿌리기', '주 1회', '30', '한도담'], ['', '', '낙상', '이동', '부축', '일 1회', '5', '한도담'], ['', '', '', '위험', '조명', '', '', '한도담'], ['', '인지', '향상', '자극', '훈련', '필요시', '20', '한도담']];
  const r = { type: 'plan', clientId: 'a', staffId: 't', date: '2026-11-04', kind: '방문요양', form: { [body]: rows } }, one = P.planSheet(r, base()), pages = (h) => (h.match(/급여 제공 계획서\(방문요양, 방문목욕, 방문간호\)/g) || []).length;
  assert.equal(pages(one), 1); assert.ok(one.includes('<td rowspan="5">방문요양</td>')); assert.ok(one.includes('<td rowspan="4">신체</td>')); assert.equal((one.match(/<td rowspan="2">일 1회<\/td>/g) || []).length, 1); assert.ok(!one.includes('<td>방문간호</td>'));
  const two = Object.assign({}, r, { form: { [body]: rows.concat([['방문목욕', '신체', '청결', '목욕', '전신 목욕', '주 1회', '60', '한도담']]), [made]: [['방문요양'], ['방문목욕']] } }); assert.deepEqual(P.planKinds(two), ['방문요양', '방문목욕']); assert.equal(pages(P.planSheet(two, base())), 2);
  // 값이 있는 횟수·시간은 같아도 합치지 않고, 목표가 바뀌면 이어 합치지 않는다
  assert.deepEqual(P.merged([['a', '1'], ['a', '1'], ['', '']], 1, [1]).map((l) => l.map((x) => x[2])), [[3, 1], [2], []]);
});
