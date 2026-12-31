const test = require('node:test'), assert = require('node:assert');
const L = require("../assets/js/rates.js"); require("../assets/js/tax-table.js"); ['engine', 'attend', 'schedule', 'terms', 'precheck'].forEach((f) => require(`../assets/js/${f}.js`));
const X = globalThis.LTC || L, P = X.precheck, T = '2026-12-31';
let n = 0; const v = (o) => Object.assign({ id: `p${n += 1}`, clientId: 'c', staffId: 's', staffId2: '', service: 'care', code: '180', time: '09:00', date: '2026-10-06', done: true, note: '' }, o);
const data = (plans, c, o) => Object.assign({ version: 2, org: {}, rateOverrides: {}, clients: [Object.assign({ id: 'c', name: '가', grade: '3', copay: 'general' }, c)], staff: [{ id: 's', name: '나' }, { id: 't', name: '다' }], months: { '2026-10': Object.assign(X.emptyMonth(), { plans }) } }, o);
const rules = (plans, c, o) => P.run(data(plans, c, o), '2026-10', T).map((x) => (x.rule === 'why' ? 'why:' + x.why : x.rule));

test('문제없는 한 달에는 아무것도 나오지 않는다', () => { assert.deepEqual(rules([v(), v({ date: '2026-10-07' })]), []); });
test('방문요양: 하루 3회, 간격 2시간, 사유', () => {
  assert.deepEqual(rules([v({ code: '60', time: '08:00' }), v({ code: '60', time: '11:00' })]), ['why:twice']);
  assert.deepEqual(rules([v({ code: '60', time: '08:00', rs: { twice: '식사 도움이 필요해 요청함' } }), v({ code: '60', time: '10:00', rs: { twice: '요청' } })]), ['gap']);
  assert.ok(rules([8, 11, 14, 17].map((h) => v({ code: '30', time: `${String(h).padStart(2, '0')}:00` }))).includes('many'));
});
test('긴 방문: 3·4등급 210분은 월 4일, 1·2등급 270분은 월 8일, 같은 날 다른 방문은 안 됨', () => {
  const days = (k, code) => Array.from({ length: k }, (_, i) => v({ code, date: `2026-10-${String([6, 7, 8, 12, 13, 14, 15, 16, 19][i]).padStart(2, '0')}`, rs: { long: '요청' } }));
  assert.deepEqual(rules(days(4, '210')), []); assert.deepEqual(rules(days(5, '210')), ['longn']); assert.deepEqual(rules(days(8, '270'), { grade: '1' }), []); assert.deepEqual(rules(days(9, '270'), { grade: '1' }), ['longn']);
  assert.deepEqual(rules([v({ code: '240' })], { grade: '2' }), []); assert.deepEqual(rules([v({ code: '210' })]), ['why:long']);
  assert.ok(rules([v({ code: '240', rs: { twice: 'ㅇ' } }), v({ code: '30', time: '17:00', rs: { twice: 'ㅇ' } })], { grade: '1' }).includes('longday'));
});
test('실제 시각이 있으면 정한 시간이 아니라 실제 시간으로 본다', () => { assert.deepEqual(rules([v({ code: '180', from: '09:00', to: '12:40' })]), ['why:long']); });
test('가족요양: 하루 1회, 60분은 월 20일, 다른 방문요양과 같은 날 안 됨, 160시간', () => {
  const f = (d, o) => v(Object.assign({ service: 'family', code: '60', date: `2026-10-${String(d).padStart(2, '0')}` }, o));
  assert.deepEqual(rules(Array.from({ length: 21 }, (_, i) => f(i + 1))), ['fam20']); assert.deepEqual(rules(Array.from({ length: 31 }, (_, i) => f(i + 1, { code: '90' }))), []);
  assert.deepEqual(rules([f(6), f(6, { time: '15:00' })]), ['fam1']); assert.deepEqual(rules([f(6), v({ staffId: 't', time: '14:00' })]), ['famother']);
  assert.deepEqual(rules([f(6, { from: '09:00', to: '09:50' })]), ['famt']);
  const D = data([f(6)]); D.clients.push({ id: 'd', name: '라', grade: '1', copay: 'general' }); for (let i = 1; i <= 27; i += 1) D.months['2026-10'].plans.push(v({ clientId: 'd', code: '360', time: '12:00', date: `2026-10-${String(i).padStart(2, '0')}` })); assert.ok(P.run(D, '2026-10', T).some((x) => x.rule === 'fam160' && x.clientId === 'c'));
});
test('방문목욕: 두 명, 앞 목욕부터 7일 안에 한 번, 60분, 방문요양과 같은 시간 안 됨', () => {
  const b = (o) => v(Object.assign({ service: 'bath', code: 'none', staffId2: 't' }, o));
  assert.deepEqual(rules([b()]), []); assert.deepEqual(rules([b({ staffId2: '' })]), ['solo']); assert.deepEqual(rules([b({ staffId2: '', rs: { wash: '본인 요청' } })]), []);
  assert.deepEqual(rules([b(), b({ date: '2026-10-08' })]), ['why:bath']); assert.deepEqual(rules([b({ date: '2026-10-07' }), b({ date: '2026-10-14' }), b({ date: '2026-10-21' })]), []); assert.deepEqual(rules([b({ date: '2026-10-08' }), b({ date: '2026-10-12' })]), ['why:bath']);
  assert.deepEqual(rules([b({ from: '09:00', to: '09:50' })]), ['batht']); assert.ok(rules([b({ time: '10:00' }), v()]).includes('both'));
});
test('밤·일요일·공휴일 방문은 사유를 본다. 앞날 일정에는 아직 묻지 않는다', () => {
  assert.deepEqual(rules([v({ date: '2026-10-04' })]), ['why:extra']); assert.deepEqual(rules([v({ date: '2026-10-09' })]), ['why:extra']); assert.deepEqual(rules([v({ time: '20:00' })]), ['why:extra']);
  assert.deepEqual(P.run(data([v({ date: '2026-10-04', done: false })]), '2026-10', '2026-10-01').length, 0);
});
test('5등급은 인지활동형만, 인지지원등급은 방문요양 안 됨, 인정 만료·이용 종결·퇴사', () => {
  assert.deepEqual(rules([v()], { grade: '5' }), ['g5']); assert.deepEqual(rules([v({ cog: 1 })], { grade: '5' }), ['cogm']); assert.deepEqual(rules([v({ cog: 1, note: '특이사항: 그림 맞추기를 끝까지 함' })], { grade: '5' }), []); assert.deepEqual(rules([v({ note: '인지자극활동 60분' })], { grade: '5' }), []); assert.deepEqual(rules([v()], { grade: '6' }).slice(0, 1), ['grade']);
  assert.deepEqual(rules([v()], { certTo: '2026-10-05' }), ['term']); assert.deepEqual(rules([v()], { flow: { end: { date: '2026-10-05' } } }), ['gone']);
  const D = data([v()]); D.staff[0].leave = '2026-10-01'; assert.deepEqual(P.run(D, '2026-10', T).map((x) => x.rule), ['stafft']);
});
test('두 명이 함께 간 방문요양은 사유를 보고 횟수는 한 번으로 센다', () => { assert.deepEqual(rules([v(), v({ staffId: 't' })]), ['why:pair']); });
test('한도: 일정으로 센 금액과 청구한 금액', () => {
  const r = X.ratesFor('2026-10', {}), one = P.limits(data([v()]), '2026-10').c; assert.equal(one.used, r.care['180']); assert.equal(one.left, r.limit['3'] - r.care['180']); assert.equal(one.from, 'plan');
  assert.equal(P.priceOf(v({ date: '2026-10-04' }), r), 74130); assert.equal(P.priceOf(v({ date: '2026-10-09' }), r), 85530); assert.equal(P.priceOf(v({ won: 12340 }), r), 12340);
  const D = data([v()]); D.months['2026-10'].visits = [{ id: 'x', src: 'claim', clientId: 'c', staffId: 's', service: 'care', code: '180', count: 30, sunday: 0, holiday: 0, night: 0, amount: 1710600, severe: 0 }]; const z = P.limits(D, '2026-10').c; assert.equal(z.from, 'claim'); assert.equal(z.used, 1710600); assert.equal(z.over, 1710600 - r.limit['3']); assert.ok(P.run(D, '2026-10', T).some((x) => x.rule === 'limit'));
});
test('270분 이상 금액: 270분은 240분 금액만, 넘는 시간은 그 시간의 금액, 480분은 두 번', () => {
  const r = X.ratesFor('2026-10', {}); assert.equal(X.visitPrice('care', '270', r), r.care['240']); assert.equal(X.visitPrice('care', '300', r), r.care['240'] + r.care['30']); assert.equal(X.visitPrice('care', '450', r), r.care['240'] + r.care['180']); assert.equal(X.visitPrice('care', '480', r), r.care['240'] * 2);
});
test('가족요양 채운 날: 90분은 날마다, 60분은 20일, 이용한 기간만', () => {
  const f = (d, code) => v({ service: 'family', code, date: `2026-10-${String(d).padStart(2, '0')}` }), D = data([1, 2, 3].map((d) => f(d, '90')), { flow: { end: { date: '2026-10-05' } } }), x = P.family(D, '2026-10', D.clients[0], T);
  assert.deepEqual([x.code, x.need, x.got, x.short, x.miss], ['90', 5, 3, 2, ['2026-10-04', '2026-10-05']]); const E = data([1, 2].map((d) => f(d, '60'))), y = P.family(E, '2026-10', E.clients[0], T); assert.deepEqual([y.need, y.got, y.short], [20, 2, 18]);
  assert.equal(P.family(data([v()]), '2026-10', D.clients[0], T), null);
});
test('청구 시각을 작게 담고 태그와 짝짓는다', () => {
  const a = v({ from: '09:00', to: '12:00' }), b = v({ date: '2026-10-07', from: '09:00', to: '12:00' }), c = v({ date: '2026-10-08', from: '09:00', to: '12:00' }), rows = [['2026-10-06', '09:00', '12:03'], ['2026-10-07', '09:30', '12:30'], ['2026-10-09', '09:00', '12:00']].map(([date, start, end]) => ({ clientId: 'c', staffId: 's', service: 'care', code: '180', date, start, end }));
  const D = data([a, b, c]); D.months['2026-10'].cv = P.pack(rows); assert.equal(P.unpack('2026-10', D.months['2026-10'].cv).length, 3); const z = P.pairs(D, '2026-10'); assert.deepEqual([a, b, c].map((p) => z.of.get(p.id).state), ['same', 'time', 'none']); assert.equal(z.only.length, 1); assert.equal(P.pairs(data([a]), '2026-10').has, false);
});
