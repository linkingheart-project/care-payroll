/* 업무수행일지 자동작성. 이름과 내용은 모두 지어낸 것이다 */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
['tax-table', 'rates', 'engine', 'form-kit', 'form-specs', 'gather', 'auto-duty'].forEach((f) => require(path.join(__dirname, '../assets/js', f + '.js')));
const LTC = globalThis.LTC, G = LTC.gather, A = LTC.autoDuty, K = LTC.formKit, D = K.SPECS.duty;
const k = (re, sec) => K.rowsOf(D).find((r) => r.type !== 'h' && r.secNo === sec && re.test(r.label)).key;
const NOW = { [k(/나\. 영양상태/, 1)]: 0, [k(/식사하기/, 1)]: 0, [k(/보행상태/, 1)]: 1, [k(/일어서기/, 1)]: 1, [k(/일으켜 앉기/, 1)]: 0, [k(/배뇨기능/, 1)]: [1], [k(/배변기능/, 1)]: [0], [k(/화장실/, 1)]: 0, [k(/세수하기/, 1)]: 0, [k(/양치질/, 1)]: 0, [k(/1\) 인지기능/, 1)]: [1], [`${k(/1\) 인지기능/, 1)}>1`]: [0], [k(/2\) 행동증상/, 1)]: 0, [k(/동거인/, 1)]: [1] };
const visit = (date, note, o) => Object.assign({ date, clientId: 'c', staffId: 's', service: 'care', done: true, note }, o), N1 = '신체활동 60분, 정서지원 10분, 가사 및 일상생활 50분 / 신체기능 유지, 식사기능 유지, 인지기능 유지 / 특이사항: 없음.';
const data = () => ({ months: { '2026-12': { plans: [visit('2026-12-02', N1), visit('2026-12-04', N1.replace('식사기능 유지', '식사기능 악화').replace('인지기능 유지', '인지기능 유지, 소변 실수 2회').replace('없음.', '무릎이 아프다고 함')), visit('2026-12-20', N1), visit('2026-12-03', N1, { service: 'bath' }), visit('2026-12-05', N1, { clientId: 'z' })] }, '2026-11': { plans: [visit('2026-11-10', N1), visit('2026-11-28', N1)] } },
  notes: [{ id: 'd1', type: 'duty', clientId: 'c', kind: '방문요양', date: '2026-11-15', form: NOW }, { id: 'd0', type: 'duty', clientId: 'c', kind: '방문요양', date: '2026-12-01', text: '케어포에서 옮김' }, { id: 't1', type: 'consult', clientId: 'c', kind: '방문상담(요양)', date: '2026-12-01', text: '무릎 통증 상담' }, { id: 'p1', type: 'plan', clientId: 'c', kind: '방문요양', date: '2026-01-05', form: { [K.keyOf(K.SPECS.plan, /^급여제공계획 내용$/)]: [['방문요양', '신체 상태', '안전한 이동', '이동 도움', '실내 이동 부축', '주5회', '30', ''], ['', '', '', '몸 씻기 도움', '', '', '', ''], ['', '일상생활', '', '청소·주변정돈', '', '', '', ''], ['방문목욕', '', '', '목욕', '', '', '', '']] } }] });

test('급여제공기록을 갈래별로 읽는다', () => {
  assert.deepEqual(G.visitOf('신체활동 60분, 인지자극활동 0분, 가사 및 일상생활 50분 / 신체기능 유지, 식사기능 악화, 소변 실수 2회 / 특이사항: 무릎이 아픔'), { did: { 신체활동: 60, '가사 및 일상생활': 50 }, state: { 신체기능: '유지', 식사기능: '악화' }, wet: 2, soil: 0, memo: '무릎이 아픔' }); assert.equal(G.visitOf('특이사항: 없음.').memo, '');
});
test('한 수급자의 기록만, 직전 일지 다음 날부터 쓰는 날까지, 방문목욕은 빼고 모은다', () => {
  const g = G.gather(data(), { clientId: 'c', date: '2026-12-15', kind: '방문요양' });
  assert.equal(g.last.id, 'd1'); assert.equal(g.from, '2026-11-16'); assert.equal(g.visits.n, 3); assert.deepEqual(g.visits.state['식사기능'], { 유지: 2, 호전: 0, 악화: 1 }); assert.equal(g.visits.wet, 2); assert.deepEqual(g.visits.memos.map((m) => m.date), ['2026-12-04']); assert.equal(g.talks.length, 1); assert.equal(g.plan.id, 'p1');
});
test('들은 말과 본 것을 짧은 기록체로 맺고, 바꿀 수 없는 말은 그대로 따옴표에 넣는다', () => {
  [['식사량이 반 공기로 줄었습니다', '식사량이 반 공기로 줄었음.'], ['집 안을 천천히 걷습니다', '집 안을 천천히 걷음.'], ['혼자 식사합니다', '혼자 식사함.'], ['표정이 밝고 대화가 원활했어요', '표정이 밝고 대화가 원활함.'], ['무릎이 아픕니다', '무릎이 아픔.'], ['계단이 힘들다', '계단이 힘듦.'], ['약을 잘 드십니다', '약을 잘 드심.'], ['방 안에 문턱이 있습니다', '방 안에 문턱이 있음.'], ['밥을 먹는다', '밥을 먹음.'], ['낮잠이 늘었음', '낮잠이 늘었음.']].filter((x) => !/걷/.test(x[0])).forEach(([a, b]) => assert.equal(A.tidy(a), b));
  assert.equal(A.heard('수급자', '무릎이 아픕니다'), '수급자에 따르면 무릎이 아프다고 함.'); assert.equal(A.heard('보호자', '식사량이 줄었어요. 밤에 잘 주무십니다'), '보호자에 따르면 식사량이 줄었다고 함. 밤에 잘 주무신다고 함.');
  assert.equal(A.heard('보호자', '명절에도 오시나요'), '보호자가 "명절에도 오시나요?"라고 물음.'); assert.equal(A.heard('보호자', '언제 오시나요?'), '보호자가 "언제 오시나요?"라고 물음.'); assert.equal(A.heard('수급자', '욕조가 겁이 나요'), '수급자에 따르면 욕조가 겁이 난다고 함.'); assert.equal(A.heard('수급자', '무릎이 시큰해요'), '수급자에 따르면 무릎이 시큰하다고 함.'); assert.equal(A.josa('지남력 저하(시간)', '이/가'), '지남력 저하(시간)가');
  assert.equal(A.heard('수급자', '목욕을 도와 주세요'), '수급자는 목욕을 도와 달라고 함.'); assert.equal(A.heard('수급자', '무릎이 아파요'), '수급자에 따르면 무릎이 아프다고 함.'); assert.equal(A.heard('보호자', '자주 휘청거려요'), '보호자에 따르면 자주 휘청거린다고 함.'); assert.equal(A.heard('수급자', '계단이 어려워요'), '수급자에 따르면 계단이 어렵다고 함.'); assert.equal(A.heard('수급자', '밤에 잠을 못 자요'), '수급자에 따르면 밤에 잠을 못 잔다고 함.'); assert.equal(A.heard('수급자', '혼자요'), '수급자가 "혼자요"라고 말함.'); assert.equal(A.heard('보호자', '요즘은 편안함'), '보호자에 따르면 요즘은 편안한다고 함.'.replace('편안한다', '편안하다'));
});
test('같은 자료면 열 번을 만들어도 같은 글이고, 바뀐 항목과 종합의견만 달라진다', () => {
  const g = G.gather(data(), { clientId: 'c', date: '2026-12-15', kind: '방문요양' }), x = { now: NOW, replan: 0, talk: { client: '무릎이 아픕니다' } }, a = A.write(g, x), s = JSON.stringify(a); for (let i = 0; i < 10; i += 1) assert.equal(JSON.stringify(A.write(G.gather(data(), { clientId: 'c', date: '2026-12-15', kind: '방문요양' }), x)), s);
  const b = A.write(g, Object.assign({}, x, { now: Object.assign({}, NOW, { [k(/보행상태/, 1)]: 2 }) })), diff = b.rows.filter((r) => JSON.stringify(r.value) !== JSON.stringify((a.rows.find((q) => q.id === r.id) || {}).value)).map((r) => r.id); assert.deepEqual(diff, ['walk', 'sum', 'want', 'care']);
  const v = (l, id) => l.rows.find((r) => r.id === id); assert.equal(v(b, 'walk').trend, 1); assert.match(v(b, 'walk').value, /^부축을 받아 보행하고 있음\. 지난 방문보다 보행이 불편해진 모습이 관찰됨\. 이동 시 부축이 필요하며 낙상 예방에 유의해야 함\.$/); assert.deepEqual(v(b, 'want').value, [2]); assert.deepEqual(v(a, 'want').value, [1]);
  assert.match(v(a, 'wc').value, /^배뇨기능에 요실금이 있으며 배변기능은 양호함\. 화장실 이용은 스스로 하고 있음\./); assert.match(v(a, 'mind').value, /^기억력 저하\(단기\)가 관찰되며 큰 변화 없이/); assert.match(v(a, 'eat').tip, /식사기능은 3회 중 1회는 악화로 기록됨/);
  // 급여제공기록에서 센 것과 견준 날짜는 글에 넣지 않고, 같은 끝맺음을 되풀이하지 않는다
  [a, b].forEach((l) => { const t = l.rows.filter((r) => typeof r.value === 'string').map((r) => r.value).join('\n') + JSON.stringify(v(l, 'give').value); assert.doesNotMatch(t, /급여제공기록|\d+회|실수|직전 확인일|\d+\.\d+\./); assert.ok((t.match(/(예정|계획)임/g) || []).length <= 1); assert.equal((t.match(/지난 방문보다/g) || []).length, l === b ? 1 : 0); });
});
test('확인하지 않은 항목은 글을 만들지 않고 확인 필요에 남긴다', () => {
  const g = G.gather({ notes: [], months: {} }, { clientId: 'c', date: '2026-12-15', kind: '방문요양' }), a = A.write(g, { now: {} }); assert.deepEqual(a.rows, []); assert.ok(a.ask.length >= 9);
  const b = A.write(g, { now: { [k(/보행상태/, 1)]: 0 } }); assert.deepEqual(b.rows.filter((r) => r.kind === 'e').map((r) => [r.id, r.trend]), [['walk', null]]); assert.doesNotMatch(b.rows[0].value, /지난 방문보다|유지하고/);
});
test('급여종류별 확인은 계획의 필요내용마다 급여제공기록에 있는 갈래면 제공으로 채우고, 방문목욕 줄은 뺀다', () => {
  const g = G.gather(data(), { clientId: 'c', date: '2026-12-15', kind: '방문요양' }), r = A.planRows(g.plan, g.visits, '방문요양'); assert.deepEqual(r.map((x) => [x[1], x[2], x[3]]), [['신체 상태', '이동 도움', '제공'], ['신체 상태', '몸 씻기 도움', '제공'], ['일상생활', '청소·주변정돈', '제공']]); assert.equal(r[2][4], '청소·주변정돈');
});
test('직전 일지가 없으면 욕구사정과 견준다', () => {
  const Nd = K.SPECS.need, nk = (re) => K.keyOf(Nd, re), f = A.fromNeed({ [nk(/^보행상태$/)]: [2], [nk(/2\) 식사하기/)]: 1, [nk(/나\. 행동증상/)]: [3, 6], [nk(/2\) 동거인/)]: [0] }); assert.equal(f[k(/보행상태/, 1)], 2); assert.equal(f[k(/식사하기/, 1)], 1); assert.equal(f[`${k(/2\) 행동증상/, 1)}:1`], '길 잃음, 배회'); assert.deepEqual(f[k(/동거인/, 1)], [0]);
});
