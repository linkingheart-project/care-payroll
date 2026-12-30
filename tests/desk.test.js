/* 공지, 업무 인계, 비품, 목욕장비 소독. 이름은 모두 지어낸 것이다 */
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
['tax-table', 'rates', 'engine', 'client-flow', 'staff-flow', 'schedule', 'docs', 'weekly', 'care-notes', 'board', 'eval', 'budget', 'selfcheck', 'desk', 'ready'].forEach((f) => require(path.join(__dirname, '../assets/js', f + '.js')));
const LTC = globalThis.LTC, D = LTC.desk, T = '2026-12-29';
const base = () => ({ org: {}, clients: [{ id: 'a', name: '강보리', grade: '3', copay: 'general', flow: { service: { date: '2026-01-05' } } }, { id: 'b', name: '나들꽃', grade: '4', copay: 'general', flow: { service: { date: '2025-01-05' }, end: { date: '2026-12-10' } } }, { id: 'c', name: '도라지', grade: '4', copay: 'general', flow: { service: { date: '2025-01-05' } } }],
  staff: [{ id: 's', name: '윤새봄', job: 'caregiver' }, { id: 't', name: '한도담', job: 'social' }],
  months: { '2026-11': { visits: [{ service: 'bath', count: 3, clientId: 'a', staffId: 's' }], plans: [] }, '2026-12': { visits: [], plans: [
    { id: 'p1', date: '2026-12-02', time: '10:00', service: 'bath', code: 'in', clientId: 'a', staffId: 's' }, { id: 'p2', date: '2026-12-02', time: '13:00', service: 'bath', code: 'home', clientId: 'c', staffId: 's' }, { id: 'p3', date: '2026-12-30', service: 'bath', clientId: 'a', staffId: 's' }, { id: 'p4', date: '2026-12-03', service: 'care', clientId: 'b', staffId: 's' }] } } });

test('공지: 고정한 글이 먼저, 고정 날짜가 지나면 날짜순', () => {
  const d = { posts: [{ id: '1', date: '2026-12-01', pin: true, pinTo: '2026-12-31' }, { id: '2', date: '2026-12-20' }, { id: '3', date: '2026-11-01', pin: true, pinTo: '2026-12-28' }] };
  assert.deepEqual(D.posts(d, T).map((p) => p.id), ['1', '2', '3']);
});

test('업무 인계: 맡은 수급자만, 종결한 분은 빼고 남은 일을 모은다', () => {
  const d = base(); assert.deepEqual(D.clientsOf(d, 's', T, {}).map((c) => c.name), ['강보리', '도라지']);
  assert.deepEqual(D.clientsOf(d, 't', T, { c: 't', a: 's' }).map((c) => c.name), ['도라지']);
  const l = D.leftText(d, ['a'], { today: T }); assert.equal(l.length, 1); assert.match(l[0], /^강보리: .*12월 방문상담 쓰기/);
});

test('비품: 소비기한과 버림', () => {
  assert.equal(D.goodsState({ state: '쓰는 중', exp: '2026-12-01' }, T).st, 'over'); assert.equal(D.goodsState({ state: '쓰는 중', exp: '2027-01-10' }, T).t, '12일 남음');
  assert.equal(D.goodsState({ state: '버림', exp: '2026-12-01' }, T).t, '버림'); assert.equal(D.goodsState({ state: '쓰는 중' }, T).st, 'done');
});

test('소독: 목욕한 날마다 모이고, 필수 칸이 비면 쓴 것으로 보지 않는다', () => {
  const d = base(); let l = D.bathDays(d, '2026-12', T); assert.equal(l.length, 1); assert.deepEqual([l[0].need, l[0].done, l[0].lack], [2, 0, ['소독 기록 없음']]);     // 아직 오지 않은 날은 뺀다
  assert.equal(D.cleanDraft(d, l[0].list[0], '2026-12-02').tub, '차량욕조'); assert.equal(D.cleanDraft(d, l[0].list[1], '2026-12-02').tub, '');
  d.cleans = [{ id: 'x', date: '2026-12-02', time: '10:00', clientId: 'a', tub: '차량욕조', product: '살균표백제', by: 's' }, { id: 'y', date: '2026-12-02', time: '13:00', clientId: 'c', tub: '욕조 안 씀', memo: '' }];
  l = D.bathDays(d, '2026-12', T); assert.deepEqual([l[0].done, l[0].lack], [1, ['입욕이 어려운 까닭']]); d.cleans[1].memo = '침상 목욕'; assert.equal(D.bathDays(d, '2026-12', T)[0].done, 2);
  d.cleans.push({ id: 'z', date: '2026-12-05', time: '', clientId: 'a', tub: '가정용 욕조', product: '', by: 's' }); assert.equal(D.bathDays(d, '2026-12', T)[0].date, '2026-12-05'); assert.deepEqual(D.bathYear(d, '2026', T), { need: 3, done: 2, months: [{ ym: '2026-12', left: 1 }] });
  assert.equal(D.bathClaimed(d, '2026-11'), 3); assert.equal(D.bathClaimed(d, '2026-12'), 0);
});

test('소독과 인계가 지표와 기관 할 일에 이어진다', () => {
  const d = base(), O = { today: T, year: '2026', weekly: [] }, it = LTC.ready.items('bath', d, O).find((r) => r.it.name === '목욕장비'); assert.deepEqual(it.cr[1].a.miss, [{ name: '12월 2번' }]); assert.equal(it.page, 'desk?v=bath');
  d.hands = [{ id: 'h', date: '2026-12-20', from: 's', to: 't', text: '없음', clients: [] }]; const l = LTC.ready.duties(d, O); assert.equal(l.find((r) => r.name === '목욕장비 소독 기록').left, '12월 2번'); assert.equal(l.find((r) => r.name === '업무 인계 확인').left, '확인 전 1건');
});

test('복지·포상: 제공한 날의 분기로 보고, 인정하지 않는 것과 대표만 받은 것은 뺀다', () => {
  const d = base(); d.staff.push({ id: 'o', name: '대표님', ins: { owner: true } }); const g = (id, date, kind, ids, o) => Object.assign({ id, date, kind, ids, item: 'x' }, o);
  d.welfares = [g('1', '2026-02-10', '명절선물', ['s', 't'], { buy: '2025-12-30', signed: true, proof: '서류철' }), g('2', '2026-05-01', '회식', ['s']), g('3', '2026-06-30', '상품권·현물', ['o']), g('4', '2026-09-20', '명절선물', ['s'], { signed: true })];
  const Q = D.giftYear(d, '2026', T); assert.deepEqual(Q.map((q) => [q.list.length, q.ok, q.full, q.lack.join()]), [[1, true, true, ''], [2, false, false, ''], [1, true, false, '관련자료'], [0, false, false, '']]);
  assert.deepEqual(D.giftYear(d, '2026', '2026-06-30').map((q) => q.due), [true, true, false, false]); assert.deepEqual(D.giftsTo(d, 's', '2026').map((r) => r.id), ['1', '2', '4']);
  const it = LTC.ready.items('care', d, { today: T, year: '2026' }).find((r) => r.it.no === 7); assert.deepEqual([it.cr[2].a.need, it.cr[2].a.done, it.cr[2].st], [4, 2, 'no']);
  const du = LTC.ready.duties(d, { today: T }).find((r) => r.name === '직원 복지·포상'); assert.deepEqual([du.every, du.left], ['분기', '2분기, 4분기']);
});

test('보낸 내역: 임금명세서와 근로계약서를 한 줄씩 모으고, 다시 보낸 뒤 옛 결과는 쓰지 않는다', () => {
  const D = globalThis.LTC.desk, data = { staff: [{ id: 'a', name: '가온' }, { id: 'b', name: '나래' }], months: { '2026-11': { slips: { a: { state: 'ok', at: '2026-12-10T16:30:00.000Z', group: 'G1', res: { g: 'G1', s: 'ok', via: '알림톡', why: '' } }, b: { state: 'ok', at: '2026-12-11T01:00:00.000Z', group: 'G2', res: { g: 'G0', s: 'fail', via: '문자', why: '번호 없음' } }, z: { state: 'check', at: '2026-12-09T01:00:00.000Z' } } }, '2026-10': {} }, org: { laborSent: { 2026: { b: { state: 'ok', at: '2026-01-02T01:00:00.000Z', group: 'L', res: { g: 'L', s: 'fail', via: '알림톡', why: '차단' } } } } } };
  assert.deepEqual(D.sentList(data).map((r) => [r.day, r.time, r.kind, r.term, r.name, r.s, r.via, r.why]), [['2026-12-11', '10:00', '임금명세서', '2026-11', '나래', 'got', '', ''], ['2026-12-11', '01:30', '임금명세서', '2026-11', '가온', 'ok', '알림톡', ''], ['2026-12-09', '10:00', '임금명세서', '2026-11', '지워진 직원', 'check', '', ''], ['2026-01-02', '10:00', '근로계약서', '2026', '나래', 'fail', '알림톡', '차단']]);
  assert.deepEqual(D.sentList({}), []);
});
