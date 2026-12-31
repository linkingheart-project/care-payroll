/* 평가 준비와 기관 할 일. 이름은 모두 지어낸 것이다 */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
['tax-table', 'rates', 'engine', 'client-flow', 'staff-flow', 'schedule', 'docs', 'weekly', 'care-notes', 'board', 'eval', 'budget', 'selfcheck', 'ready'].forEach((f) => require(path.join(__dirname, '../assets/js', f + '.js')));
const LTC = globalThis.LTC, R = LTC.ready, O = { today: '2026-12-29', year: '2026', weekly: [] };
const n = (clientId, type, date, o) => Object.assign({ id: `${clientId}${type}${date}`, clientId, type, date }, o);
const base = () => ({ org: {}, clients: [{ id: 'a', name: '강보리', grade: '3', copay: 'general', flow: { service: { date: '2026-11-05' } } }, { id: 'b', name: '나들꽃', grade: '4', copay: 'general', flow: { service: { date: '2025-01-05' }, end: { date: '2026-03-10' } } }, { id: 'q', name: '도라지', flow: { consult: { date: '2026-12-20' } } }],
  staff: [{ id: 's', name: '윤새봄', job: 'caregiver', join: '2024-01-02', birth: '1970-01-01' }, { id: 't', name: '한도담', job: 'social', join: '2026-12-26', birth: '1980-01-01' }, { id: 'u', name: '이두리', job: 'caregiver', join: '2024-01-02', leave: '2026-05-01', birth: '1971-01-01' }], months: {}, notes: [], snotes: [], meetings: [] });

test('수급자 서류: 이용한 기간만 챙기고, 빠진 수와 급한 정도를 센다', () => {
  const d = base(); d.notes = [n('a', 'consult', '2026-11-20', { action: '시간 바꿈' }), n('a', 'fall', '2026-11-10'), n('a', 'sore', '2026-11-10'), n('a', 'plan', '2026-11-04', { told: '2026-11-04' }), n('a', 'review', '2026-12-01')];
  const x = R.clientDocs(d.clients[0], d, O);
  assert.deepEqual([x.consult.miss, x.consult.need, x.consult.st, x.consult.s], [1, 2, 'soon', '12월']);
  assert.deepEqual([x.risk.miss, x.risk.s, x.risk.n.type], [1, '인지기능', 'cog']); assert.deepEqual([x.plan.t, x.plan.miss, x.plan.n.id], ['통보', 1, 'aplan2026-11-04']);
  assert.deepEqual([x.again.miss, x.again.by, x.again.st], [1, '2026-12-31', 'soon']); assert.equal(x.act.st, 'done'); assert.equal(x.change.st, 'none');
  assert.equal(x.weekly.need, 9); assert.equal(R.clientDocs(d.clients[0], d, Object.assign({}, O, { weekly: null })).weekly.st, 'none');
  const e = R.clientDocs(d.clients[1], d, O); assert.deepEqual([e.consult.need, e.review.need, e.review.st], [2, 0, 'none']); assert.equal(e.review.t, '안 써도 됨');          // 종결한 분은 끝난 달 앞까지(끝난 달·반기는 확인하지 않는다)
});

test('직원 서류: 대상만 챙기고 퇴사한 뒤에는 남은 일로 세지 않는다', () => {
  const d = base(); d.snotes = [n('s', 'talk', '2026-02-10'), n('s', 'edu', '2026-03-10', { kind: '운영규정' }), n('t', 'health', '2026-08-01')];
  const s = R.staffDocs(d.staff[0], d, O), t = R.staffDocs(d.staff[1], d, O), u = R.staffDocs(d.staff[2], d, O);
  assert.deepEqual([s.talk.miss, s.talk.need, s.bosu.miss, s.rule.miss, s.rule.s, s.fresh.st], [3, 4, 1, 1, '급여제공지침', 'none']);
  assert.deepEqual([t.talk.t, t.fresh.st, t.fresh.s, t.health.st], ['대상 아님', 'soon', '1.01까지'.replace('1.01', '27.1.01'), 'done']);
  assert.deepEqual([u.talk.t, u.talk.miss, u.bosu.t], ['퇴사', 0, '올해 대상 아님']);
});

test('기관 서류: 그해에 확인해야 갖춘 것이고, 배상책임보험은 끝나는 날로 본다', () => {
  const d = base(), at = (o) => { d.office = { docs: o }; }; at({ rule: { at: '2025-12-30' }, liab: { to: '2027-02-28' } });
  assert.equal(R.officeDoc('rule', d, O).miss, 1); assert.equal(R.officeDoc('liab', d, O).st, 'done');
  at({ rule: { at: '2026-05-02' }, liab: { to: '2027-01-10' } }); assert.equal(R.officeDoc('rule', d, O).t, '5.02'); assert.equal(R.officeDoc('liab', d, O).st, 'soon'); at({ liab: { to: '2026-12-01' } }); assert.equal(R.officeDoc('liab', d, O).st, 'over');
});

test('지표별 현황: 기록에서 모자란 사람을 찾고, 직접 정한 값이 먼저다', () => {
  const d = base(), of = (rows, name) => rows.find((r) => r.it.name === name); let rows = R.items('care', d, O);
  assert.equal(rows.length, 26); rows.forEach((r) => assert.ok(r.look && r.page, r.it.name)); R.items('bath', d, O).forEach((r) => assert.ok(r.look && r.page, r.it.name));
  assert.deepEqual(of(rows, '욕구사정').cr[0].a.miss.map((x) => x.name).sort(), ['강보리']); assert.equal(of(rows, '욕구사정').state, 'lack');                    // 초기상담 중인 분은 뺀다
  assert.equal(of(rows, '응급상황 대응').state, 'see'); assert.equal(of(rows, '사례관리').cr[0].a.miss.length, 2);
  d.evalCheck = { 'care:15:1': { state: 'ok' }, 'care:20:1': { state: 'ok' }, 'care:20:2': { state: 'no' } }; rows = R.items('care', d, O);
  assert.equal(of(rows, '욕구사정').state, 'ok'); assert.equal(of(rows, '응급상황 대응').state, 'lack');
});

test('기관 할 일: 수급자와 직원의 남은 일이 하나도 빠지지 않고 모인다', () => {
  const d = base(), l = R.duties(d, O), get = (k) => l.find((r) => r.name === k), B = LTC.board;
  assert.deepEqual(get('방문상담').names, ['강보리']); assert.equal(get('방문상담').u, 'soon'); assert.deepEqual(get('신규직원 교육 (7일 안)').names, ['한도담']); assert.equal(get('사례관리 회의').left, '상반기'); assert.equal(get('고충 처리').u, 'done');
  const who = new Set(d.clients.filter((c) => B.workOf(c, d, O).all.length).concat(d.staff.filter((s) => B.staffWork(s, d, O).all.length)).map((p) => p.name)); assert.deepEqual(new Set(l.flatMap((r) => r.names)), who);
  assert.ok(!get('보수교육').names.includes('이두리'));
});

test('사전 준비자료: 제목 줄과 사람 수가 맞는다', () => {
  const s = R.sheets(base(), O); assert.equal(s.length, 5); s.forEach((x) => x.rows.forEach((r) => assert.equal(r.length, x.rows[0].length, x.name))); assert.equal(s[0].rows.length, 3); assert.equal(s[4].rows.length, 3);
});

test('12월에 입사한 직원은 그해 노인인권교육 대상이 아니고, 다음 해부터 대상이다', () => {
  const B = LTC.board, d = base(), t = d.staff[1]; // 2026-12-26 입사
  assert.deepEqual([B.rightsDue(t, '2026'), B.rightsDue(t, '2027'), B.rightsDue({ join: '2026-11-30' }, '2026'), B.rightsDue({ join: '' }, '2026')], [false, true, true, true]);
  assert.equal(R.staffDocs(t, d, O).human.t, '대상 아님'); assert.equal(R.staffDocs(t, d, O).human.miss, 0);
  const todo = (year, today) => B.staffWork(t, d, { today, year }).by.edu.list.map((x) => x.text).filter((x) => /노인인권/.test(x));
  assert.deepEqual(todo('2026', '2026-12-29'), []); assert.equal(todo('2027', '2027-02-01').length, 1);
  d.snotes = [n('t', 'edu', '2026-12-28', { kind: '노인인권' })]; assert.equal(R.staffDocs(t, d, O).human.st, 'done');
});

test('결과평가 뒤 계획 알림: 방문요양에서 변화가 없으면 총평의 판단근거를 확인하게 하고, 방문목욕은 그대로 다시 쓰게 한다', () => {
  ['form-kit', 'form-specs'].forEach((f) => require(path.join(__dirname, '../assets/js', f + '.js')));
  const K = LTC.formKit, S = K.SPECS.review, want = K.keyOf(S, /^수급자 욕구 확인$/), sum = K.keyOf(S, /기타 및 종합의견/), walk = K.keyOf(S, /보행$/), at = (date, form, o) => { const d = base(); d.notes = [n('a', 'review', date, Object.assign({ kind: '방문요양', form }, o))]; return R.clientDocs(d.clients[0], d, O).again; };
  const ok = at('2026-12-10', { [want]: [2], [sum]: '이동과 식사 상태가 직전 평가와 동일함.' }); assert.deepEqual([ok.t, ok.st, ok.miss, ok.n.type], ['확인', 'soon', 1, 'review']); assert.match(ok.s, /다시 쓰지 않아도 인정됨/);
  const no = at('2026-12-10', { [want]: [2] }); assert.equal(no.t, '확인'); assert.match(no.s, /판단근거를 적으면/);
  assert.equal(at('2026-11-10', { [want]: [2], [sum]: '상태가 유지됨.' }).st, 'done');                                  // 30일이 지나면 알림을 내린다
  assert.equal(at('2026-12-10', { [want]: [2], [walk]: 1, [sum]: '유지됨.' }).t, '쓰기'); assert.equal(at('2026-12-10', { [want]: [2], [sum]: '유지됨.' }, { kind: '방문목욕' }).t, '쓰기'); assert.equal(at('2026-12-10').t, '쓰기');
});
