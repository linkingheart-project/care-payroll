const test = require('node:test'), assert = require('node:assert/strict'), path = require('path');
['tax-table', 'rates', 'engine', 'client-flow', 'staff-flow', 'schedule', 'docs', 'weekly', 'care-notes', 'care-rec', 'board', 'papers'].forEach((f) => require(path.join(__dirname, '../assets/js', f + '.js')));
const L = globalThis.LTC, S = 'M1 1L2 2';
test('기록지를 드린 기록: 옛 날짜 글과 새 기록을 함께 읽고, 제공대장을 만든다', () => {
  const G = L.careRec.gaveOf; assert.deepEqual(G('2026-10-12'), { on: '2026-10-12' }); assert.deepEqual(G(undefined), { on: '' }); assert.deepEqual(G({ on: '2026-10-12', how: '비둘기', by: 's1', to: ' 가 ', sg: '나쁜 글' }), { on: '2026-10-12', by: 's1', to: '가' }); assert.equal(G({ on: '2026-10-12', how: '우편', sg: S }).sg, S);
  const d = { org: {}, clients: [{ id: 'c1', name: '강보리' }], staff: [{ id: 's1', name: '김하나' }], months: { '2026-10': { gave: { 'c1|2026-10-05': { on: '2026-10-12', how: '직접 드림', by: 's1', to: '강자녀', sg: S } }, plans: [{ id: 'p', clientId: 'c1', staffId: 's1', service: 'care', date: '2026-10-06', done: true, rec: { it: {} } }] } } };
  const l = L.careRec.toGive(d, '2026-10', '2026-10-20'); assert.equal(l[0].gave, '2026-10-12'); const h = L.papers.giveBook(l, '2026-10', d); assert.match(h, /강자녀/); assert.match(h, /직접 드림/); assert.match(h, /<svg class="sgv"/);
});
test('직원상담: 조치가 필요하면 30일 안에 할 일로 알리고, 조치한 날과 반영한 날을 따로 본다', () => {
  const s = { id: 's1', name: '김하나', job: 'caregiver', join: '2024-01-01' }, mk = (x) => ({ org: {}, clients: [], staff: [s], months: {}, notes: [], snotes: [Object.assign({ id: 't', clientId: 's1', type: 'talk', date: '2026-10-05', text: '가', method: '대면' }, x)] }), o = { ym: '2026-12', year: '2026', today: '2026-12-10' };
  const row = (d) => L.board.build('s-talk', d, o).rows[0].cells.slice(4).map((c) => c.t); assert.deepEqual(row(mk({ x: { need: '필요함' } })), ['조치하기', '–']); assert.deepEqual(row(mk({ x: { need: '필요함', done: '2026-10-20' }, action: '나' })), ['26.10.20', '반영 쓰기']); assert.deepEqual(row(mk({ x: { need: '필요함', done: '2026-10-20', on: '2026-11-01' } })), ['26.10.20', '26.11.01']); assert.equal(row(mk({ action: '전에 쓴 것' }))[0], '1건');
});
test('사례관리 회의: 직원마다 의견과 서명, 반영한 날과 평가한 날, 인정 요건', () => {
  const M = L.meet, m = M.clean({ kind: 'case', date: '2026-10-01', staffIds: ['a', 'b', 'c'], say: [{ staffId: 'a', t: '의견 없음', sg: S }, { staffId: 'z', t: '안 온 사람' }], applyOn: '2026-10-20', reviewOn: '엉뚱', solved: '해결 안 됨', more: '다시 봄' });
  assert.deepEqual(m.say, [{ staffId: 'a', t: '의견 없음', sg: S }]); assert.deepEqual([m.applyOn, m.reviewOn, m.solved, m.more], ['2026-10-20', undefined, '해결 안 됨', '다시 봄']);
  const st = [{ id: 'a', job: 'director' }, { id: 'b', job: 'caregiver' }, { id: 'c', job: 'caregiver' }]; assert.equal(M.short(m, st), ''); assert.equal(M.short({ staffIds: ['b'] }, st), '참석 1명(3명 이상), 시설장'); assert.equal(M.clean({ kind: 'staff', date: '2026-10-01', staffIds: ['a'], say: [{ staffId: 'a', t: 'x' }] }).say, undefined);
});
