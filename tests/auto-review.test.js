/* 결과평가 자동작성. 이름과 내용은 모두 지어낸 것이다 */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
['tax-table', 'rates', 'engine', 'form-kit', 'form-specs', 'gather', 'auto-duty', 'auto-review'].forEach((f) => require(path.join(__dirname, '../assets/js', f + '.js')));
const LTC = globalThis.LTC, A = LTC.autoDuty, R = LTC.autoReview, K = LTC.formKit, D = K.SPECS.duty;
const k = (re, sec) => K.rowsOf(D).find((r) => r.type !== 'h' && r.secNo === sec && re.test(r.label)).key, PK = K.keyOf(K.SPECS.plan, /^급여제공계획 내용$/);
const BASE = { [k(/식사하기/, 1)]: 0, [k(/나\. 영양상태/, 1)]: 0, [k(/보행상태/, 1)]: 1, [k(/세수하기/, 1)]: 0, [k(/양치질/, 1)]: 0, [k(/1\) 인지기능/, 1)]: [1], [k(/2\) 행동증상/, 1)]: 0, [k(/동거인/, 1)]: [1] };
const E = (t) => Object.assign({}, BASE, Object.fromEntries(A.ITEMS.map((it) => [K.rowsOf(D).find((x) => x.type === 'e' && it.e.test(x.label)).key, t[it.id] || 0])));
const PLAN = [['방문요양', '신체활동지원', '안전하게 이동한다', '이동 시 부축 도움', '', '주5회', '30', ''], ['', '', '', '몸씻기 도움', '', '주2회', '20', ''], ['', '정서지원', '안정된 정서를 유지한다', '말벗', '', '주5회', '10', ''], ['방문목욕', '전문목욕', '청결을 유지한다', '전신목욕', '', '주1회', '60', '']];
const data = (last) => ({ months: { '2026-11': { plans: [{ clientId: 'c', done: true, date: '2026-11-03', service: 'care', note: '신체활동 60분, 가사 및 일상생활 50분 / 신체기능 유지' }] } }, notes: [
  { id: 'p', type: 'plan', clientId: 'c', kind: '방문요양', date: '2026-07-06', form: { [PK]: PLAN } }, { id: '1', type: 'duty', clientId: 'c', kind: '방문요양', date: '2026-09-12', form: E({}) }, { id: '2', type: 'duty', clientId: 'c', kind: '방문요양', date: '2026-11-18', form: E(last || {}) },
  { id: 'x', type: 'duty', clientId: 'other', kind: '방문요양', date: '2026-11-19', form: E({ eat: 1 }) }, { id: 'f', type: 'fall', clientId: 'c', date: '2026-07-01', score: 15 }, { id: 's', type: 'sore', clientId: 'c', date: '2026-07-01', score: 17 }] });
const G = (last, o) => R.gather(data(last), Object.assign({ clientId: 'c', date: '2026-12-22', kind: '방문요양' }, o)), row = (w, id) => w.rows.find((r) => r.id === id);

test('평가 기간은 계획일이나 직전 결과평가 다음 날부터이고 그 수급자의 기록만 모은다', () => {
  const g = G(); assert.equal(g.from, '2026-07-06'); assert.deepEqual(g.duties.map((r) => r.id), ['1', '2']); assert.equal(g.fall.level, '고위험'); assert.equal(g.sore.level, '위험');
  const d = data(); d.notes.push({ id: 'r', type: 'review', clientId: 'c', kind: '방문요양', date: '2026-10-01', text: '유지됨', form: { a: 1 } }); assert.equal(R.gather(d, { clientId: 'c', date: '2026-12-22', kind: '방문요양' }).from, '2026-10-02'); assert.equal(G(null, { from: '2026-10-15' }).duties.length, 1);
});
test('계획 표를 세부목표로 묶고, 기록에 없는 도움은 제공으로 정하지 않는다', () => {
  const l = R.goals(G()); assert.deepEqual(l.map((q) => [q.area, q.items.map((t) => [t.what, t.give])]), [['신체활동지원', [['이동 시 부축 도움', '제공'], ['몸씻기 도움', '제공']]], ['정서지원', [['말벗', '']]]]);
  assert.deepEqual(R.goals(G(null, { kind: '방문목욕' })).map((q) => q.area), ['전문목욕']);
});
test('달성률과 향후계획은 고른 것만 넣고, 고르지 않은 것은 확인 필요에 알린다', () => {
  const w = R.write(G(), { type: 0, goal: { 0: 80 }, why: {}, next: [] }); assert.deepEqual(row(w, 'plan').value.map((r) => r[7]), ['80', '', '']); assert.ok(w.ask.some((t) => /달성률: 1개/.test(t))); assert.ok(w.ask.some((t) => /향후계획/.test(t))); assert.ok(!w.rows.some((r) => r.name === '향후계획'));
  assert.ok(R.write(G(), { type: 0, goal: {}, give: { '1-0': '미제공' }, why: {}, next: [0] }).ask.some((t) => /사유/.test(t)));
});
test('변화가 없으면 같다고 본 근거와 함께 계획 유지가, 달라졌으면 재작성이 총평에 담긴다', () => {
  const a = row(R.write(G(), { type: 0, next: [0] }), 'sum'), b = row(R.write(G({ walk: 1 }), { type: 0, trend: { walk: 1 }, next: [1] }), 'sum'); assert.ok(a.both);
  assert.match(a.value, /전반적으로 유지되고 있으며/); assert.match(a.value, /업무수행일지와 위험도 평가를 살펴본 결과 상태가 동일하여/); assert.match(a.value, /지속하는 것이 적절함\.$/); assert.match(b.value, /^이동이 계획 수립 당시보다 저하되어/); assert.match(b.value, /재작성할 예정임\.$/);
  // 횟수와 날짜를 세어 적지 않고, '계획 수립 당시'를 두 번 쓰지 않는다
  [a, b].forEach((r) => { assert.doesNotMatch(r.value, /\d/); assert.equal((r.value.match(/계획 수립 당시/g) || []).length, 1); });
});
test('유지와 악화가 섞인 항목은 미리 고르지 않고 총평에도 넣지 않는다', () => {
  const w = R.write(G({ walk: 1 }), { type: 0, next: [0] }); assert.equal(row(w, 'walk'), undefined); assert.ok(w.ask.some((t) => /^보행:/.test(t))); assert.doesNotMatch(row(w, 'sum').value, /이동[,이은]/);
});
test('같은 자료와 같은 답이면 늘 같은 글이고, 자료가 없으면 지어내지 않는다', () => {
  const x = { type: 0, goal: { 0: 100, 1: 100 }, memo: { walk: { by: '보호자', t: '자주 휘청거려요' } }, next: [0] }, s = JSON.stringify(R.write(G(), x)); for (let i = 0; i < 10; i += 1) assert.equal(JSON.stringify(R.write(G(), x)), s); assert.match(row(JSON.parse(s), 'walk').value, /보호자에 따르면 자주 휘청거린다고 함\./);
  const e = R.write(R.gather({ notes: [], months: {} }, { clientId: 'z', date: '2026-12-22', kind: '방문요양' }), { type: 0, next: [] }); assert.deepEqual(e.rows.map((r) => r.id).filter((i) => A.ITEMS.some((it) => it.id === i)), []); assert.ok(e.ask.length > 8);
});
