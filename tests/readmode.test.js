/* 읽기 화면 먼저, 메뉴를 옮겨도 왼쪽 메뉴는 그대로: 모든 화면에 두 파일이 제자리에 들어 있어야 한다 */
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), pages = fs.readdirSync(ROOT).filter((f) => f.endsWith('.html') && !['offline.html', 'view.html', 'sign.html', 'family.html', 'ask.html'].includes(f)), read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
test('왼쪽 메뉴 바로 뒤에서 rail0.js를 부른다', () => { pages.forEach((f) => assert.match(read(f), /<aside id="rail"><\/aside>\s*<script src="assets\/js\/rail0\.js\?v=\d+"><\/script>/, f)); });
test('창을 띄우는 화면은 읽기 화면 파일을 ui.js 뒤, 화면 파일 앞에서 부른다', () => {
  pages.forEach((f) => { const m = /data-next="([^"]*)"/.exec(read(f)); if (!m) return; const l = m[1].split(' '), i = l.indexOf('readmode'); assert.ok(i > l.indexOf('ui'), f); l.forEach((n, k) => { if (n.startsWith('pages/')) assert.ok(i < k, `${f}: ${n}`); }); });
});
test('인쇄할 때는 읽기 화면 꾸밈이 섞이지 않는다', () => { const c = read('assets/css/app.css'), i = c.indexOf('/* 읽기 화면 */'); assert.ok(i > 0); assert.match(c.slice(i, i + 60), /@media screen/); });
test("표 칸의 '쓰기'와 새로 쓰는 기록은 바로 작성 창으로 열린다", () => {
  const fs = require('node:fs'), path = require('node:path'), js = (n) => fs.readFileSync(path.join(__dirname, '../assets/js', n + '.js'), 'utf8');
  assert.match(js('readmode'), /td\.bd-click'\) \|\| el\.matches\('\.nt-cell'\)\) return .*쓰기.*'write'/); assert.match(js('notes-ui'), /if \(!old \|\| \(preset && preset\.write\)\) form\.dataset\.noread = '1'/);
});
