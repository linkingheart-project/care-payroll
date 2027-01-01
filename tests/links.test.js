const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
const js = (f) => path.join(__dirname, '..', 'assets', 'js', f);
globalThis.LTC = globalThis.LTC || {}; ['tax-table.js', 'rates.js', 'engine.js', 'client-flow.js', 'staff-flow.js', 'care-notes.js', 'links.js'].forEach((f) => require(js(f)));
const L = globalThis.LTC.links;
const data = () => ({
  clients: [{ id: 'aa1', name: '가상일', docs: [{ id: 'd1', name: '이용계약서', date: '2026-01-02' }], flow: { end: { date: '2026-12-01', rec: 'n5' } }, rounds: [{ id: 'r1', y: 2026, h: 1, why: '정기', at: '2026-03-01' }] }, { id: 'aa2', name: '가상이' }, { id: 'aa3', name: '가상일' }],
  staff: [{ id: 'bb1', name: '직원일', contracts: [{ id: 'k1', templateId: 't1', from: '2026-01-01', to: '' }] }, { id: 'bb2', name: '직원이' }],
  months: {
    '2026-11': { closed: true, snapshot: { staff: [{ id: 'bb1' }] }, visits: [{ id: 'v1', clientId: 'aa1', staffId: 'bb1', service: 'care', code: '180', count: 20 }], stays: [], plans: [], work: { bb1: {} }, filed: { 'bb1|quit': '2026-11-30' }, copay: { fixed: { aa1: 1000 }, receipts: {}, pays: [{ id: 'p1', dep: 'x1', clientId: 'aa1', amount: 700, date: '2026-12-03' }] } },
    '2026-12': { visits: [{ id: 'v2', clientId: 'aa1', staffId: 'bb1', service: 'care', code: '180', count: 3 }], stays: [], plans: [{ id: 'q1', date: '2026-12-05', clientId: 'aa1', staffId: 'bb1', service: 'care', code: '180', time: '09:00', done: true }], work: {} },
  },
  notes: [{ id: 'n1', type: 'fall', clientId: 'aa1', date: '2026-03-02', staffId: 'bb2', round: 'r1', score: 5, file: { path: 'a/1', name: '원본.pdf' } }, { id: 'n2', type: 'sore', clientId: 'aa1', date: '2026-03-20', round: 'r1' }, { id: 'n3', type: 'plan', kind: '방문요양', clientId: 'aa1', date: '2026-06-25' }, { id: 'n4', type: 'duty', clientId: 'aa1', date: '2026-12-05', link: 'n6' }, { id: 'n5', type: 'close', clientId: 'aa1', date: '2026-12-01' }, { id: 'n6', type: 'consult', clientId: 'aa1', date: '2026-12-05', link: 'n4' }],
  snotes: [{ id: 's1', type: 'edu', kind: '노인인권', clientId: 'bb1', date: '2026-05-01' }, { id: 's2', type: 'edu', kind: '노인인권', clientId: 'bb2', date: '2026-05-01' }],
  deposits: [{ id: 'x2', clientId: 'aa1', amount: 500, date: '2026-12-09', name: '가상보호자' }], meetings: [{ id: 'm1', kind: 'case', clientId: 'aa1', date: '2026-06-01', topic: '가상 주제', staffIds: ['bb1', 'bb2'] }],
  trips: { plans: [{ staffId: 'bb2', month: '2026-12', visits: [{ id: 'tv1', clientId: 'aa1', day: '2026-12-05', jobs: ['duty'] }] }], blocks: [], prefs: { aa1: { blockedDays: [0] } }, duty: { aa1: 'bb2' }, asks: [{ id: 'as1', visitId: 'tv1', clientId: 'aa1', day: '2026-12-05' }] },
  bosu: { 2026: { bb1: true } }, attend: { '2026-12-05': { bb1: { in: '09:00' } } }, workDay: { '2026-12-06': { bb1: { off: true } } }, templates: [{ id: 't1' }],
});
const of = (S, re) => S.filter((s) => re.test(s.label)), n = (S, re) => of(S, re).reduce((a, s) => a + s.rows.length, 0);

test('수급자를 지울 때 연결된 자료를 종류별로 모두 찾는다', () => {
  const r = L.person(data(), 'client', ['aa1'], [{ id: 'w1', clientId: 'aa1', week: '2026-12-01', text: '가상' }]), S = r.sections;
  assert.deepEqual([n(S, /^방문 실적$/), n(S, /방문 일정/), n(S, /받은 본인부담금/), n(S, /확정 본인부담금/), n(S, /은행 입금/), n(S, /사례관리 회의/), n(S, /출장 방문$/), n(S, /출장 방문 조건/), n(S, /수정요청/), n(S, /상태변화기록/), n(S, /서류 대장/), n(S, /진행 단계/)], [2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]);
  assert.equal(of(S, /^방문 실적$/).find((s) => s.fate === L.GONE).rows[0].d, '2026-12'); // 마감하지 않은 달만 함께 지운다
  assert.match(of(S, /^방문 실적$/).find((s) => s.fate !== L.GONE).fate, /마감/);
  assert.equal(n(S, /낙상위험도|욕창위험도|급여제공계획|업무수행일지|종결|상담일지/), 6); assert.equal(n(S, /그 밖의/), 0);
  assert.deepEqual(r.twins, [{ name: '가상일', n: 1 }]);
});
test('여러 명이면 연결된 자료가 없는 사람을 따로 알려 준다', () => {
  const r = L.person(data(), 'client', ['aa1', 'aa2']); assert.deepEqual(r.free, ['aa2']); assert.equal(r.sections[0].rows[0].who, '가상일');
});
test('직원을 지울 때 급여·기록·계약과 담당한 일을 찾는다', () => {
  const S = L.person(data(), 'staff', ['bb1']).sections;
  assert.deepEqual([n(S, /^방문 실적$/), n(S, /마감한 달의 급여/), n(S, /근무시간/), n(S, /신고 표시/), n(S, /^교육$/), n(S, /참석/), n(S, /보수교육 대상/), n(S, /출퇴근/) + n(S, /다르게 정한 근무/), n(S, /급여 계약/)], [2, 1, 1, 1, 1, 1, 1, 2, 1]);
  assert.equal(n(L.person(data(), 'staff', ['bb2']).sections, /작성한 수급자 기록 · 낙상위험도/), 1);
});
test('기록을 지울 때 같은 회차·함께 쓴 기록·뒤에 쓴 서류를 찾는다', () => {
  const d = data(), S = L.note(d, d.notes[0], 'client');
  assert.deepEqual([n(S, /붙인 파일/), n(S, /같은 회차/), n(S, /뒤에 쓴 급여제공계획/)], [1, 1, 1]); assert.equal(of(S, /붙인 파일/)[0].fate, L.GONE);
  const T = L.note(d, d.notes[3], 'client'); assert.equal(n(T, /함께 쓴 상담일지/), 1); assert.equal(n(T, /출장 방문/), 1); assert.equal(L.count(T), 2);
  assert.match(of(L.note(d, d.notes[4], 'client'), /종결 표시/)[0].fate, /이용 중/);
  assert.equal(n(L.note(d, d.snotes[0], 'staff'), /같은 교육/), 1);
});
test('입금·계약·급여 틀·일정·회의록에 연결된 것을 찾는다', () => {
  const d = data();
  assert.deepEqual(L.pays(d, [{ id: 'x1' }]).map((s) => [s.label, s.fate, s.rows.length]), [['납부로 맞춘 급여 월', '다시 미납', 1]]); assert.equal(L.pays(d, [d.deposits[0]]).length, 0);
  assert.equal(L.count(L.contract(d, d.staff[0], d.staff[0].contracts[0])), 2); assert.equal(L.count(L.template(d, d.templates[0])), 1);
  const P = L.plan(d, '2026-12', d.months['2026-12'].plans[0]); assert.deepEqual([n(P, /급여기록/), n(P, /이날 쓴/), n(P, /방문 실적/)], [1, 2, 1]);
  assert.deepEqual([n(L.meeting(d, d.meetings[0]), /참석/), n(L.tripVisit(d, d.trips.plans[0].visits[0], 'bb2'), /수정요청/), L.any(d, { id: 'zz9' }).length], [2, 1, 0]);
});
test('찾기만 할 때 자료는 바뀌지 않는다', () => { const d = data(), was = JSON.stringify(d); L.person(d, 'client', ['aa1']); L.person(d, 'staff', ['bb1']); d.notes.forEach((r) => L.note(d, r, 'client')); assert.equal(JSON.stringify(d), was); });

test('급여계약 선택 삭제 확인은 겹치는 달을 한 번만 표시하고 선택 밖의 달은 제외한다', () => {
  const month = {work:{a:{}}};
  const data = {months:{'2026-01':month,'2026-02':month,'2026-03':{...month,closed:true},'2026-04':month}};
  const sections = globalThis.LTC.links.contract(data,{id:'a'},[
    {from:'2026-01',to:'2026-01'}, {from:'2026-01',to:'2026-01'}, {from:'2026-03',to:'2026-03'}
  ]);
  require('node:assert/strict').deepEqual(sections.flatMap(x=>x.rows.map(r=>r.d)).sort(),['2026-01','2026-03']);
});
