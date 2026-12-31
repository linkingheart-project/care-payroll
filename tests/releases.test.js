/* 출시노트: 새 판을 올릴 때마다 한 덩이가 있어야 하고, 번호가 차례대로여야 한다 */
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), J = path.join(__dirname, '../assets/js');
require(path.join(J, 'releases.js')); require(path.join(J, 'desk.js'));
const LTC = globalThis.LTC, L = LTC.RELEASES, read = (f) => fs.readFileSync(path.join(J, f), 'utf8');
test('맨 위 출시노트가 지금 배포 번호의 것이고, 왼쪽 메뉴의 판 번호와 같다', () => {
  assert.equal(L[0].build, /NEWEST = '(\w+)'/.exec(read('version.js'))[1]); assert.equal(/RELEASE = '([\d.]+)'/.exec(read('ui.js'))[1], L[0].v);
});
test('번호는 0.00.0 모양이고 새 것이 위에 있다', () => {
  L.forEach((r, i) => { assert.match(r.v, /^\d\.\d\d\.\d$/); assert.match(r.date, /^\d{4}-\d\d-\d\d$/); assert.ok(r.title); if (i) { assert.ok(L[i - 1].v > r.v, r.v); assert.ok(L[i - 1].date >= r.date, r.v); } });
});
test('줄마다 메뉴 이름과 내용이 있고, 적힌 화면이 실제로 있다', () => {
  L.forEach((r) => { let n = 0; LTC.releases.KINDS.forEach(([k]) => LTC.releases.lines(r, k).forEach((l) => { n += 1; assert.ok(l.where && l.text, r.v); if (l.page) assert.ok(fs.existsSync(path.join(__dirname, '..', `${l.page.split('?')[0]}.html`)), l.page); })); assert.ok(n, r.v); });
});
test('공지 목록에는 모두, 홈에는 가장 새 판만 함께 나온다', () => {
  const d = { posts: [{ id: '1', date: '2026-12-01', pin: true }, { id: '2', date: '2020-01-01' }] }, T = '2026-12-31';
  assert.deepEqual(LTC.desk.board(d, T).map((p) => p.id), ['1', ...L.map((r) => `rel:${r.v}`), '2']); assert.deepEqual(LTC.desk.board(d, T, true).map((p) => p.id), ['1', `rel:${L[0].v}`, '2']);
});
