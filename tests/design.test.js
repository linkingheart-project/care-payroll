/* 디자인 설정: 고른 색이 화면에만 들어가고 인쇄물·서비스 표시 색은 그대로인지 */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), css = read('assets/css/app.css'), ui = read('assets/js/ui.js');
const tints = ui.match(/const TINTS = '([^']*)'/)[1].split(' ');
const prints = () => { const out = []; for (const m of css.matchAll(/@media print\b[^{]*\{/g)) { let d = 1, i = m.index + m[0].length; while (d) { d += css[i] === '{' ? 1 : css[i] === '}' ? -1 : 0; i += 1; } out.push(css.slice(m.index, i)); } return out; };
test('바꿀 수 있는 색은 모두 이름과 원래 값을 함께 적는다', () => {
  const used = new Set(Array.from(css.matchAll(/var\(--t([0-9a-f]{6}), #([0-9a-f]{6})\)/g), (m) => { assert.equal(m[1], m[2]); return m[1]; }));
  assert.deepEqual([...used].sort(), tints); assert.ok(tints.includes('1c62c4'));
});
test('인쇄 모양과 서비스 표시 색에는 고른 색이 들어가지 않는다', () => {
  assert.ok(prints().length > 20); prints().forEach((p) => assert.doesNotMatch(p, /--[tfe][0-9a-f]{6}|--rf|--bg0|--fm|--on\b/));
  assert.match(css, /\.sv-care \{ background: #dbe7f6; color: #174a8c; \}/); assert.match(ui, /return `@media screen\{\$\{css\}\}`/);
});
test('처음 모양에서는 색을 하나도 바꾸지 않는다', () => { assert.match(ui, /if \(k\.main !== MAIN\)/); assert.match(ui, /if \(k\.bg !== GROUND\)/); });
test('진한 바탕에 흰 글자를 쓰는 곳은 글자색도 함께 바뀐다', () => {
  for (const m of css.matchAll(/\{([^{}]*background: var\(--(?:f1c62c4|fm)\b[^{}]*)\}/g)) assert.doesNotMatch(m[1], /(?<![-\w])color: #fff\b/);
  assert.match(ui, /const FILLS = '[^']*1c62c4[^']*'/);
});
