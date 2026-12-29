/* 기초평가 회차: 날짜가 달라도 한 회차면 한 줄, 사유가 생겨 다시 하면 새 줄 */
const test = require('node:test'), assert = require('node:assert');
const N = require('../assets/js/care-notes.js').notes;
const mk = (rows) => rows.map(([type, date, kind], i) => ({ id: `n${i}`, clientId: 'c', type, date, kind }));
const ids = () => { let n = 0; return () => `r${(n += 1)}`; };
const see = (l) => l.map((g) => `${g.h}-${g.no} ${g.why} ${g.recs.map((r) => r.type).join(',')}`);
const base = () => mk([['fall', '2026-01-08'], ['sore', '2026-01-09'], ['cog', '2026-01-11'], ['fall', '2026-04-15'], ['need', '2026-04-17'], ['fall', '2026-07-01'], ['cog', '2026-07-04']]);
test('회차를 정하지 않은 기록: 며칠에 나눠 써도 한 줄, 같은 평가를 다시 하면 새 줄, 기록은 바꾸지 않음', () => {
  const notes = base(), was = JSON.stringify(notes), l = N.roundsOf({ id: 'c' }, notes, '2026');
  assert.deepEqual(see(l), ['1-1 정기 fall,sore,cog', '1-2 추가 fall,need', '2-1 정기 fall,cog']);
  assert.equal(l[0].from + l[0].to, '2026-01-082026-01-11'); assert.equal(JSON.stringify(notes), was);
  assert.deepEqual(N.roundsOf({ id: 'c' }, notes, '2025'), []); assert.deepEqual(N.roundsOf({ id: 'x' }, notes, '2026'), []);
});
test('새 회차를 만들어도 이미 있던 줄은 그대로이고, 빈 회차가 옛 기록을 끌어가지 않음', () => {
  const c = { id: 'c' }, notes = base(), id = ids(), before = see(N.roundsOf(c, notes, '2026')), r = N.addRound(c, notes, { y: '2026', h: 2, why: '낙상·사고', at: '2026-07-02' }, id), l = N.roundsOf(c, notes, '2026');
  assert.deepEqual(see(l).filter((x) => !x.includes('낙상')), before); assert.deepEqual(l.find((g) => g.id === r).recs, []); assert.equal(c.rounds.length, 4);
  notes.push({ id: 'z', clientId: 'c', type: 'fall', date: '2026-12-08', round: r }); assert.equal(see(N.roundsOf(c, notes, '2026')).pop(), '2-2 낙상·사고 fall');
  assert.equal(N.addRound(c, notes, { y: '2026', h: 1, why: '없는 이유', at: '2026-12-08' }, id) && c.rounds[4].at + c.rounds[4].why, '2026-06-30');
});
test('적어 둔 회차: 가까운 날의 새 기록은 붙고 먼 것은 새 줄, 지운 회차의 기록도 사라지지 않음', () => {
  const c = { id: 'c' }, notes = mk([['fall', '2026-01-08']]), id = ids(); N.fixRounds(c, notes, '2026', id); assert.equal(notes[0].round, 'r1');
  notes.push({ id: 'a', clientId: 'c', type: 'sore', date: '2026-01-20' }, { id: 'b', clientId: 'c', type: 'cog', date: '2026-06-01' }); assert.deepEqual(see(N.roundsOf(c, notes, '2026')), ['1-1 정기 fall,sore', '1-2 추가 cog']);
  c.rounds = []; assert.equal(N.roundsOf(c, notes, '2026').reduce((n, g) => n + g.recs.length, 0), 3);
  const n1 = c.rounds.length; N.fixRounds(c, notes, '2026', id); const n2 = c.rounds.length; N.fixRounds(c, notes, '2026', id); assert.ok(n2 > n1 && c.rounds.length === n2);
});
test('방문요양과 방문목욕 계획은 같은 회차, 반기를 넘긴 기록도 고른 회차에 남음, 저장할 때 회차를 지킴', () => {
  const notes = mk([['plan', '2026-02-01', '방문요양'], ['plan', '2026-02-02', '방문목욕'], ['plan', '2026-02-03', '방문요양']]); assert.deepEqual(N.roundsOf({ id: 'c' }, notes, '2026').map((g) => g.recs.length), [2, 1]);
  const c = { id: 'c', rounds: [{ id: 'k', y: '2026', h: 1, why: '정기', at: '2026-06-30' }] }, late = N.clean({ clientId: 'c', type: 'fall', date: '2026-07-02', score: 3, round: 'k' });
  assert.equal(late.round, 'k'); assert.deepEqual(see(N.roundsOf(c, [late], '2026')), ['1-1 정기 fall']); assert.equal(N.clean({ clientId: 'c', type: 'duty', date: '2026-07-02', round: 'k' }).round, undefined);
});
