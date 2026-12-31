/* 서명 보관함: 파일 이름 읽기, 사람 맞추기, 날짜에 맞는 서명, 옮겨 온 서류에만 붙이기 */
const test = require('node:test'), assert = require('node:assert');
global.LTC = {}; ['engine', 'rates', 'care-notes', 'signs', 'papers'].forEach((f) => { try { require(`../assets/js/${f}.js`); } catch (e) { if (f === 'signs') throw e; } });
const S = global.LTC.signs, id = (d, n) => Date.parse(d).toString(36) + n;
const data = () => ({ org: { name: '가상센터', stamp: 'data:image/png;base64,AA' }, staff: [{ id: 's1', name: '김가상', birth: '1970-03' }, { id: 's2', name: '이둘', birth: '1980-01' }, { id: 's3', name: '이둘', birth: '1981-02' }], clients: [{ id: 'c1', name: '박예시', no: 'L0000001234', guardian: '박보호', flow: { contract: { date: '2025-06-01' } } }, { id: 'c2', name: '최둘', no: 'L0000005555' }, { id: 'c3', name: '최둘', no: 'L0000006666' }], notes: [], snotes: [], months: {} });
test('파일 이름에서 누구의 서명인지 읽는다', () => {
  assert.deepEqual(S.parse('수급자박예시_이용.png'), { who: 'client', name: '박예시', key: '', side: 'c', guard: '', old: '', state: '이용' });
  assert.equal(S.parse('a/수급자박예시_보호자박보호_퇴소.png').guard, '박보호'); assert.equal(S.parse('수급자박예시_보호자_이전계약20240105_이용.png').old, '2024-01-05'); assert.equal(S.parse('수급자박예시_보호자_이전계약20240105_이용.png').side, 'g');
  assert.equal(S.parse('수급자최둘_5555_이용.png').key, '5555'); assert.equal(S.parse('수급자최둘5555_이용.png').key, '5555'); assert.equal(S.parse('수급자최둘5555_이용.png').name, '최둘');
  assert.deepEqual([S.parse('직원_김가상_700311_활동중.png').name, S.parse('직원_김가상_700311_활동중.png').key], ['김가상', '700311']); assert.equal(S.parse('직원김가상_재직.png').name, '김가상'); assert.equal(S.parse('직원이둘_800101_퇴사.png').key, '800101'); assert.equal(S.parse('사진.png'), null);
});
test('이름이 겹치면 번호로 가르고, 못 가르면 남긴다', () => {
  const d = data(), f = (n) => S.find(S.parse(n), d); assert.deepEqual(f('수급자최둘_6666_이용.png').ids, ['c3']); assert.equal(f('수급자최둘_이용.png').why, 'twin'); assert.equal(f('수급자최둘_9999_이용.png').why, 'key'); assert.deepEqual(f('직원_이둘_810203_퇴사.png').ids, ['s3']); assert.equal(f('직원_없음이_810203_퇴사.png').why, 'none');
  const m = S.match([{ name: '직원_김가상_700311_활동중.png' }, { name: '직원김가상_재직.png' }], d); assert.equal(m.list.length, 1); assert.equal(m.same, 1);
});
test('서류 날짜에 맞는 계약의 서명을 쓴다', () => {
  const d = data(), c = d.clients[0], put = (n, f) => S.put(d, S.parse(n), 'c1', { f: `client/c1/${f}.png` }); put('수급자박예시_이용.png', 'now'); put('수급자박예시_이전계약20230101_이용.png', 'a'); put('수급자박예시_이전계약20240601_이용.png', 'b');
  const at = (x) => S.ofClient(c, 'c', x).f.slice(10, -4); assert.equal(at('2022-05-01'), 'a'); assert.equal(at('2024-05-31'), 'a'); assert.equal(at('2024-06-01'), 'b'); assert.equal(at('2025-05-31'), 'b'); assert.equal(at('2025-06-01'), 'now'); assert.equal(S.pick(d, 'near', 'c1', '2026-01-01').f, 'client/c1/now.png');
});
test('옮겨 온 기록에만 붙이고, 새로 쓴 것과 서명을 기다리는 것에는 붙이지 않는다', () => {
  const d = data(); S.put(d, S.parse('수급자박예시_보호자박보호_이용.png'), 'c1', { f: 'client/c1/g.png' }); S.put(d, S.parse('직원_김가상_700311_활동중.png'), 's1', { f: 'staff/s1/s.png' }); d.org.sgAt = Date.parse('2026-12-31T12:00:00Z');
  const n = (day, o) => Object.assign({ id: id(day, 'abcde'), type: 'plan', clientId: 'c1', staffId: 's1', date: '2026-02-03' }, o), html = (r) => S.mark(r, d, '동의자');
  assert.match(html(n('2026-06-01')), /data-sgf="client\/c1\/g\.png"[^]*2026\. 2\. 3\./); assert.equal(html(n('2027-01-05')), ''); assert.ok(html(n('2027-01-05', { file: { path: 'carefor/ab.xls' } }))); assert.equal(html(n('2026-06-01', { ag: { told: '2026-02-03' } })), ''); assert.ok(html(n('2026-06-01', { ag: { signed: '2026-02-03', paper: true } })));
  const v = (o) => Object.assign({ date: '2026-05-01', done: true, rec: { it: [1] }, staffId: 's1', clientId: 'c1', service: 'care' }, o); assert.ok(S.visit(v(), d)); assert.ok(!S.visit(v({ af: 1 }), d)); assert.ok(!S.visit(v({ rec: { it: [1], nw: 1 } }), d)); assert.ok(!S.visit(v({ rec: null }), d)); assert.ok(!S.visit(v({ date: '2027-01-02' }), d));
});
test('서명이 없는 서류를 사람과 서류로 모은다', () => {
  const d = data(); S.put(d, S.parse('직원_김가상_700311_활동중.png'), 's1', { f: 'staff/s1/s.png' }); d.org.sgAt = Date.parse('2026-12-31T12:00:00Z'); d.notes = [1, 2].map((i) => ({ id: id('2026-06-01', `abcd${i}`), type: 'plan', clientId: 'c1', staffId: 's1', date: `2026-0${i}-03` })); d.months = { '2026-05': { plans: [{ date: '2026-05-01', done: true, rec: { it: [1] }, staffId: 's2', clientId: 'c2', service: 'care' }] } };
  const b = S.lackBook(d); assert.equal(b.n, 4); assert.deepEqual(b.people.map((x) => [x.who, x.name, x.n]), [['수급자', '최둘', 1], ['보호자', '박보호', 2], ['직원', '이둘', 1]]); assert.equal(b.people[1].of, '박예시');
});
