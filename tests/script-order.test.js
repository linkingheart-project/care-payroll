/* 화면 파일은 모두 boot.js의 data-next 안에 있어야 한다. 밖에 따로 적으면 다시 열 때 공통 파일보다 먼저 실행되어 화면이 멈춘다 */
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), pages = fs.readdirSync(ROOT).filter((f) => f.endsWith('.html') && !['offline.html', 'view.html', 'sign.html', 'family.html', 'ask.html'].includes(f));
test('boot.js 뒤에 따로 적은 파일이 없다', () => {
  assert.ok(pages.length > 40);
  pages.forEach((f) => { const s = fs.readFileSync(path.join(ROOT, f), 'utf8'), i = s.indexOf('assets/js/boot.js'); if (i < 0) return assert.ok(!/assets\/js\/ui\.js/.test(s), `${f}: ui.js를 boot 없이 연다`); assert.ok(!s.slice(i + 5).includes('<script'), `${f}: boot.js 뒤에 <script>가 있다`); });
});
test('data-next의 파일이 모두 있고 겹치지 않으며, 공통 화면 파일이 화면별 파일보다 먼저다', () => {
  pages.forEach((f) => {
    const m = /boot\.js[^>]*data-next="([^"]*)"/.exec(fs.readFileSync(path.join(ROOT, f), 'utf8')); if (!m) return; const l = m[1].split(' ').filter(Boolean);
    assert.equal(new Set(l).size, l.length, `${f}: 겹친 파일`); l.forEach((n) => assert.ok(fs.existsSync(path.join(ROOT, 'assets/js', `${n}.js`)), `${f}: ${n}.js가 없다`));
    l.forEach((n, i) => { if (n.startsWith('pages/')) assert.ok(l.includes('ui') && l.indexOf('ui') < i, `${f}: ${n}이 ui보다 먼저다`); });
  });
});
