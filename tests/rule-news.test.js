const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
['rates', 'rule-news'].forEach((f) => require(path.join(__dirname, '../assets/js', `${f}.js`)));
const R = globalThis.LTC.ruleNews;
test('두 해의 숫자를 견주면 달라진 것과 같은 것이 나뉜다', () => {
  const l = R.compare(2027), of = (g, t) => l.find((x) => x.g === g && x.t.startsWith(t));
  assert.deepEqual([of('임금·보험', '최저시급').a, of('임금·보험', '최저시급').b], ['10,320원', '10,700원']); assert.equal(of('임금·보험', '건강보험').same, true); assert.equal(of('가산', '유급휴일 방문요양').b, '60%'); assert.equal(of('인건비 지출비율', '방문요양').d, 0.2); assert.equal(of('월 한도액', '1등급').up, 15.1);
  assert.deepEqual(R.compare(2021), []);
});
test('달라진 규칙은 시행일 차례이고 여는 화면이 있다', () => {
  R.years().forEach((y) => { const l = R.of(y); assert.deepEqual(l.map((r) => r.from), l.map((r) => r.from).slice().sort()); l.forEach((r) => { assert.match(r.from, /^\d{4}-\d{2}-\d{2}$/); assert.ok(r.what && r.todo && r.law); assert.ok(fs.existsSync(path.join(__dirname, '..', `${r.go[0].split('?')[0]}.html`)), r.go[0]); }); });
});
