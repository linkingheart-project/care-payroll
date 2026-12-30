/* 두 창에서 함께 저장할 때. 이름은 모두 지어낸 것이다 */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path'), fs = require('node:fs'), vm = require('node:vm');
const files = ['tax-table', 'rates', 'engine', 'pack', 'sync', 'store'].map((f) => fs.readFileSync(path.join(__dirname, `../assets/js/${f}.js`), 'utf8'));
const box = {}, localStorage = { getItem: (k) => (k in box ? box[k] : null), setItem: (k, v) => { box[k] = String(v); }, removeItem: (k) => { delete box[k]; } };
const open = () => { const w = { localStorage, location: { search: '' }, URLSearchParams, console, alert: (t) => { throw Error(t); }, btoa, atob, TextEncoder, TextDecoder }; w.window = w; vm.createContext(w); files.forEach((f) => vm.runInContext(f, w)); w.LTC.store.load(); return w.LTC.store; };
const plain = (x) => JSON.parse(JSON.stringify(x));

test('나중에 저장한 창이 먼저 저장한 창의 것을 지우지 않는다', () => {
  const a = open(); a.data.clients.push({ id: 'x', name: '가온', tel: '' }, { id: 'y', name: '나래' }); a.data.staff.push({ id: 's', name: '다솜' }); a.save();
  const b = open(), held = b.data.clients[0];
  a.data.clients[1].memo = '첫 창'; a.data.clients.push({ id: 'z', name: '라온' }); a.data.posts = [{ id: 'p', title: '공지' }]; a.save();
  held.tel = '둘째 창'; b.data.staff = b.data.staff.filter((s) => s.id !== 's'); b.monthOf('2026-12').visits.push({ id: 'v' }); b.save();
  const c = open().data; assert.deepEqual(plain(c.clients), [{ id: 'x', name: '가온', tel: '둘째 창' }, { id: 'y', name: '나래', memo: '첫 창' }, { id: 'z', name: '라온' }]);
  assert.deepEqual([c.staff.length, c.posts.length, c.months['2026-12'].visits.length], [0, 1, 1]);
  held.tel = '한 번 더'; b.save(); assert.equal(open().data.clients[0].tel, '한 번 더');   // 합친 뒤에도 쥐고 있던 묶음을 고치면 저장된다
  a.data.clients[1].memo = '첫 창 둘째'; a.save(); const d = open().data; assert.deepEqual([d.clients[0].tel, d.clients[1].memo], ['한 번 더', '첫 창 둘째']);
});
test('통째로 바꾸거나 비울 때는 합치지 않는다', () => {
  const a = open(), b = open(); a.data.clients.push({ id: 'q', name: '마루' }); a.save(); b.replaceAll({ clients: [{ id: 'n', name: '새 자료' }] }); assert.deepEqual(plain(open().data.clients), [{ id: 'n', name: '새 자료' }]);
  a.reset(); assert.equal(open().data.clients.length, 0);
});
test('마감한 달을 다른 창이 저장해도 마감이 풀리지 않는다', () => {
  const a = open(); a.monthOf('2026-11'); a.save(); const b = open(); a.closeMonth('2026-11'); b.data.clients.push({ id: 'k', name: '바다' }); b.save(); assert.ok(open().data.months['2026-11'].closed);
});
