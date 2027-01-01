const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
test('직원 화면에서 얼굴 검출 모델을 읽고 자른 사진을 미리 볼 수 있다', () => {
  const root = path.join(__dirname, '..');
  const staff = fs.readFileSync(path.join(root, 'staff.html'), 'utf8');
  const policy = staff.split('\n').find(line => line.includes('Content-Security-Policy'));
  assert.match(policy, /connect-src[^;]*'self'/);
  assert.match(policy, /img-src[^;]*blob:/);
  assert.equal(fs.statSync(path.join(root, 'assets/js/facefinder.bin')).size, 239632);
});
