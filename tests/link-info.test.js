/* 직원·수급자 정보가 다른 화면으로 이어지는지. 이름과 번호는 모두 지어낸 것이다 */
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path'), fs = require('node:fs'), vm = require('node:vm');
['tax-table', 'rates', 'engine', 'holidays', 'client-flow', 'pact'].forEach((f) => require(path.join(__dirname, `../assets/js/${f}.js`)));
const L = globalThis.LTC, F = L.clientFlow;
const load = (data) => { const w = { localStorage: { getItem: () => JSON.stringify(data), setItem() {}, removeItem() {} }, location: { search: '' }, URLSearchParams, console, alert() {}, btoa, atob, TextEncoder, TextDecoder }; w.window = w; vm.createContext(w);
  ['tax-table', 'rates', 'engine', 'pack', 'sync', 'store'].forEach((f) => vm.runInContext(fs.readFileSync(path.join(__dirname, `../assets/js/${f}.js`), 'utf8'), w)); w.LTC.store.replaceAll(data); return w.LTC.store.data; };

test('직원 휴대전화는 줄표가 있든 없든 숫자 11자리로 맞춘다', () => {
  const d = load({ staff: [{ id: 'a', name: '가', slipPhone: '010-0000-0001' }, { id: 'b', name: '나', slipPhone: '01000000002' }, { id: 'c', name: '다', phone: '010 0000 0003' }, { id: 'd', name: '라', slipPhone: '02-000-0000' }, { id: 'e', name: '마' }], clients: [], months: {} });
  assert.deepEqual(Array.from(d.staff, (s) => s.slipPhone || ''), ['01000000001', '01000000002', '01000000003', '02-000-0000', '']);
});
test('직원 번호가 바뀌면 그 직원이 보호자인 수급자의 연락처도 바뀌고, 다른 번호를 적어 둔 분은 그대로다', () => {
  const d = { clients: [{ id: '1', guardian: '가', guardianBy: 'a', guardianTel: '010-0000-0001' }, { id: '2', guardian: '가', guardianTel: '01000000001' }, { id: '3', guardian: '가', guardianTel: '010-9999-0000' }, { id: '4', guardian: '남', guardianTel: '010-0000-0001' }] };
  assert.equal(F.telMove(d, { id: 'a', name: '가', slipPhone: '01000000009' }, '010-0000-0001'), 2);
  assert.deepEqual(d.clients.map((c) => c.guardianTel.replace(/\D/g, '').slice(-4)), ['0009', '0009', '0000', '0001']);
  assert.equal(F.telMove(d, { id: 'a', name: '가', slipPhone: '01000000009' }, '010-0000-0009'), 0);
});
test('저절로 넣은 보호자 번호는 줄표가 달라도 같은 번호로 보고 담당이 바뀌면 따라간다', () => {
  const v = (id) => ({ clientId: 'c', service: 'family', staffId: id, count: 20 }), d = { staff: [{ id: 'a', name: '가', slipPhone: '01000000001' }, { id: 'b', name: '나', slipPhone: '01000000002' }], clients: [{ id: 'c', name: '수', guardian: '가', guardianBy: 'a', guardianTel: '010-0000-0001' }], months: { '2026-12': { visits: [v('b')] } } };
  F.guardFill(d); assert.equal(d.clients[0].guardian, '나'); assert.equal(d.clients[0].guardianTel.replace(/\D/g, ''), '01000000002');
});
test('이용계약서는 서명 전이면 지금 수급자 정보를 따라가고, 서명한 것은 그대로다', () => {
  const c = { id: 'c', name: '수', tel: '010-0000-0005', addr: '새 주소' }, p = { who: { name: '수', tel: '010-0000-0001', addr: '옛 주소', guardianAddr: '가상' } };
  assert.deepEqual([L.pact.fresh(p, c).who.tel, L.pact.fresh(p, c).who.addr, L.pact.fresh(p, c).who.guardianAddr], ['010-0000-0005', '새 주소', '가상']);
  assert.equal(L.pact.fresh(Object.assign({ signed: '2026-01-01' }, p), c).who.addr, '옛 주소');
});
const staff = { id: 'a', name: '가', job: 'caregiver', longevity: 'none', birth: '1980-05', join: '2020-01-01', contracts: [{ id: 'k', target: 'base', code: '', from: '', payType: 'hourly', hourly: 13000, juhyuIncluded: false, annualIncluded: false, weekly: 15, extraName: '기타수당' }] };
const pay = (visits, plans, more) => { const d = { org: { five: true, sundayPremium: true }, staff: [staff], clients: [{ id: 'c', name: '수', grade: '3', copay: 'general' }, { id: 'f', name: '가족', grade: '3', copay: 'general' }], rateOverrides: {}, months: { '2025-10': Object.assign(L.emptyMonth(), { visits, plans }, more) } };
  const p = L.computeMonth(d, '2025-10').pays[0]; return ['holprem', 'paidhol'].map((k) => p.lines.filter((l) => l.key === k).reduce((a, l) => a + l.amount, 0)); };
const care = (o) => Object.assign({ id: 'v', clientId: 'c', staffId: 'a', service: 'care', code: '180', count: 20, holiday: 1 }, o), fam = { id: 'w', clientId: 'f', staffId: 'a', service: 'family', code: '60', count: 20 };
test('그날 가족요양도 한 공휴일의 일반 방문에는 휴일 가산수당을 넣지 않는다', () => {
  assert.ok(pay([care(), fam]).every((n) => n > 0), '다른 날 가족요양을 한 것은 그대로 준다');
  assert.deepEqual(pay([care({ holFam: 1 }), fam]), [0, 0]);
  const p = (clientId, service, code, date) => ({ clientId, staffId: 'a', service, code, date, done: true });
  assert.deepEqual(pay([care(), fam], [p('c', 'care', '180', '2025-10-03'), p('f', 'family', '60', '2025-10-03')]), [0, 0], '방문 일정의 날짜로도 가린다');
  assert.ok(pay([care(), fam], [p('c', 'care', '180', '2025-10-03'), p('f', 'family', '60', '2025-10-04')]).every((n) => n > 0));
  assert.deepEqual(pay([care({ holiday: 0, sunday: 1, sunFam: 1 }), fam]), [0, 0], '일요일도 같다'); assert.ok(pay([care({ holiday: 0, sunday: 1 }), fam])[0] > 0);
});
