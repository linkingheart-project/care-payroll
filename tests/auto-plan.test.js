/* 급여제공계획 자동작성. 이름과 내용은 모두 지어낸 것이다 */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
['tax-table', 'rates', 'engine', 'form-kit', 'form-specs', 'gather', 'auto-duty', 'need-lines', 'med-read', 'auto-need', 'auto-plan'].forEach((f) => require(path.join(__dirname, '../assets/js', f + '.js')));
const LTC = globalThis.LTC, P = LTC.autoPlan, K = LTC.formKit, R = K.rowsOf(K.SPECS.need), k = (s, re) => R.find((r) => r.type !== 'h' && r.secNo === s && re.test(r.label)).key, PK = K.keyOf(K.SPECS.plan, /^급여제공계획 내용$/);
const pts = (t, l) => Object.fromEntries(K.rowsOf(K.SPECS[t]).filter((r) => r.type === 'p' || r.type === 'n').map((r, i) => [r.key, l[i]])), rec = (type, form, more) => Object.assign({ type, date: '2027-01-02', form }, more);
const F = { [k(1, /순환/)]: [0], [k(1, /^복약/)]: [1], [k(1, /영양/)]: [0], [k(2, /세수/)]: 1, [k(2, /양치/)]: 0, [k(2, /몸 씻/)]: 2, [k(2, /식사하기/)]: 0, [k(2, /식사 준비/)]: 3, [k(2, /청소/)]: 0, [k(3, /^보행상태/)]: [3], [k(3, /보장구/)]: [1], [k(5, /인지기능/)]: [0], [k(6, /동거인/)]: [0] };
const X = (o) => Object.assign({ need: rec('need', F), fall: rec('fall', pts('fall', [3, 2, 3, 2, 3, 2, 4])), sore: rec('sore', pts('sore', [4, 4, 4, 4, 4, 3])), cog: rec('cog', {}, { score: 24 }), last: null, kind: '방문요양', date: '2027-01-03', use: '방문요양 주 5회 180분', by: '한여름' }, o);
const val = (w, id) => w.rows.find((r) => r.id === id).value, needs = (w) => val(w, 'tab').map((r) => r[3]);

test('평가에 근거가 있는 필요내용만, 도움 수준에 맞는 것으로 고른다', () => {
  const n = needs(P.write(X())); ['세면 지시 및 지켜보기', '몸씻기 도움', '머리감기 도움', '이동 시 부축 도움', '이동 시 적절한 보조기구 사용 도움', '위험요소 최소화 및 안전관리로 낙상예방', '취사', '말벗 및 위로 등 정서적 지원', '비상연락망 준비', '정확한 복약도움(시간, 용량, 용법 등)'].forEach((t) => assert.ok(n.includes(t), t));
  ['세면도움', '양치질 도움', '청소 및 주변 정돈', '욕창호발부위 사정', '기저귀 교환 도움', '인지기능악화 예방활동(인지활동형 프로그램 이외)'].forEach((t) => assert.ok(!n.includes(t), t));
});
test('계획표는 여덟 칸이고 되풀이되는 말은 첫 줄에만 쓰며, 목표는 세부목표를 모은 것이다', () => {
  const w = P.write(X()), t = val(w, 'tab'); assert.ok(t.every((r) => r.length === 8 && r[3] && r[4] && r[5] && r[6] && r[7] === '한여름')); assert.equal(t[0][0], '방문요양'); assert.equal(t.filter((r) => r[0]).length, 1); const areas = t.map((r) => r[1]).filter(Boolean); assert.equal(new Set(areas).size, areas.length);
  const goals = val(w, 'aim').split('\n'); assert.equal(new Set(goals).size, goals.length); assert.ok(goals.includes('청결상태유지를 통한 자존감 향상')); assert.ok(goals.includes('이동능력의 유지 및 악화예방')); assert.equal(K.rowsOf(K.SPECS.plan).find((r) => r.key === PK).type, 'g');
});
test('종합의견은 올라가 있는 계획서처럼 네 평가와 이용할 급여만 짧게 쓴다', () => {
  assert.deepEqual(P.write(X()), P.write(JSON.parse(JSON.stringify(X())))); const o = val(P.write(X()), 'op'), at = ['- 욕구평가 결과\n영양상태는', '질병상태는 고혈압', '신체상태는 양치질, 식사를 스스로 할 수 있으나 세수, 몸 씻기에는 부분적인 도움이 필요한 상태임', '- 낙상 위험도 평가\n낙상 위험도 평가(Huhn) 결과 19점으로 낙상 위험 아주 높음', '- 욕창 위험도 평가\n욕창 위험도 평가(Braden) 결과 23점으로 욕창 위험 없음', '- 인지기능 평가\n인지기능 평가(CIST) 결과 24점임', '월 한도액내 방문요양 주 5회 180분을 이용하시기로 하심\n수급자와 보호자의'].map((q) => o.indexOf(q));
  assert.ok(at.every((n, i) => n >= 0 && (!i || n > at[i - 1])), at.join()); assert.ok(!/undefined|null|NaN|- 의사소통 지원|- 정서지원|- 급여제공계획|- 종합의견|최신 평가결과/.test(o)); assert.ok(o.split('\n').filter(Boolean).length <= 26); assert.ok(o.split('\n').every((l) => l.length <= 125));
  assert.match(val(P.write(X({ cog: rec('cog', {}, { result: '치매진단' }) })), 'op'), /치매 진단으로 인해 인지기능 평가 미실시/);
});
test('지난 계획: 답이 없는 것은 잇고, 혼자 하게 된 것은 빼고, 횟수와 시간은 그대로 쓴다', () => {
  const last = rec('plan', { [PK]: [['방문요양', '신체활동지원', '청결', '몸씻기 도움', '', '주 2회', '40분', ''], ['', '', '', '양치질 도움', '', '일 1회', '5', ''], ['', '', '', '적절한 수분 섭취', '', '일 1회', '10', ''], ['', '일상생활지원,환경관리', '생활', '화분 물주기', '화분에 물 주기', '주 1회', '5', '']] }, { date: '2026-01-05' }), w = P.write(X({ last })), n = needs(w), wash = val(w, 'tab').find((r) => r[3] === '몸씻기 도움');
  assert.deepEqual([wash[5], wash[6]], ['주 2회', '40']); assert.ok(n.includes('적절한 수분 섭취')); assert.ok(n.includes('화분 물주기')); assert.ok(!n.includes('양치질 도움')); assert.ok(w.ask.some((t) => /뺀 것: 양치질 도움/.test(t))); assert.ok(w.ask.some((t) => /이어 온 것.*적절한 수분 섭취.*화분 물주기/.test(t))); assert.ok(!/※/.test(val(w, 'op')));
  assert.ok(!needs(P.write(X({ last, pick: { water: false }, drop: ['화분 물주기'] }))).some((t) => /수분|화분/.test(t)));
});
test('방문목욕은 네 줄로 만들고 횟수와 시간은 첫 줄에 쓴다', () => {
  const w = P.write(X({ kind: '방문목욕', use: '방문목욕 주 1회 60분' })), t = val(w, 'tab'); assert.equal(t.length, 4); assert.deepEqual([t[0][0], t[0][1], t[0][5], t[0][6]], ['방문목욕', '전문목욕', '주 1회', '60']); assert.match(val(w, 'op'), /목욕 전후 혈압/); assert.equal(w.rows[0].key, K.keyOf(K.SPECS.plan, /^목표 \(방문목욕\)/));
});
test('없는 것은 지어내지 않고 알린다', () => {
  assert.deepEqual(P.write(X({ need: null })).rows, []); const w = P.write(X({ fall: null, use: '', by: '' })); assert.ok(!/낙상 위험도 평가/.test(val(w, 'op'))); assert.ok(!/한도액/.test(val(w, 'op'))); [/낙상위험도 기록이 없어/, /횟수와 시간을 적어/, /작성자를 고르지/].forEach((re) => assert.ok(w.ask.some((t) => re.test(t)), String(re))); assert.ok(P.write(X({ use: '방문요양 주 5회 30분' })).ask.some((t) => /방문 30분보다 깁니다/.test(t)));
});
test('이용할 급여는 이용 일정에서, 없으면 방문 일정에서 센다', () => {
  assert.equal(P.useText(P.uses({}, { id: 'a', routine: [{ service: 'care', days: [1, 2, 3], code: '180' }, { service: 'care', days: [4, 5], code: '180' }, { service: 'bath', days: [6], code: '' }] }, '2027-01-03', '방문요양')), '방문요양 주 5회 180분');
  assert.equal(P.useText(P.uses({ months: { '2026-12': { plans: [1, 2, 3].map(() => ({ clientId: 'a', service: 'bath' })) } } }, { id: 'a' }, '2027-01-03', '방문목욕')), '방문목욕 월 3회 60분'); assert.deepEqual(P.readUse('방문요양 주 5회 180분'), { n: '주 5회', m: '180' });
});
