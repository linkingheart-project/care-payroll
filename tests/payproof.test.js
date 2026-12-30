'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
['tax-table', 'rates', 'engine', 'copay', 'billing', 'payproof'].forEach((f) => require(path.join(__dirname, '../assets/js', f + '.js')));
const L = globalThis.LTC, P = L.payproof;
const HEAD = ['연번', '수급자명', '입금일자', '입금자명', '입금방법', '입금비고', '', '', '조정사유', '', '', '처리자', '입금액', '조정액', '청구조정액', '선납적용액'];
const row = (no, name, date, payer, amount, note) => [no, name, date, payer, '계좌이체', note || '', '', '', '', '', '', '담당', amount, '0', amount, '0'];
const ROWS = [['본인부담금 입금내역'], ['입금일 : 2025.01.01 ~ 2025.12.31'], ['가상센터'], [], HEAD,
  row('1', '강보리', '2025.03.05', '김보호', '50,000'), row('', '', '2025.04.05', '김보호', '50,000'), row('', '', '2025.05.20', '강보리', '61,500', '급여공제'), ['', '', '합계', '', '', '', '', '', '', '', '', '', '161,500', '0', '', ''],
  row('2', '나들꽃', '2025.03.20', '나들꽃', '30,000'), row('3', '없는이', '2025.03.20', '없는이', '10,000')];
const CL = [{ id: 'c1', name: '강보리' }, { id: 'c2', name: '나들꽃' }];
const bills = () => [{ id: 'c1', ym: '2025-02', left: 50000 }, { id: 'c1', ym: '2025-03', left: 47000 }, { id: 'c1', ym: '2025-04', left: 61500 }, { id: 'c2', ym: '2025-02', left: 30000 }];

test('케어포 입금내역: 이름은 첫 줄에만 있어도 아래 줄로 이어 읽고 합계 줄은 뺀다', () => {
  const r = P.read(ROWS); assert.equal(r.length, 5); assert.deepEqual(r.map((x) => x.name), ['강보리', '강보리', '강보리', '나들꽃', '없는이']);
  assert.deepEqual([r[2].amount, r[2].note, r[2].date], [61500, '급여공제', '2025-05-20']); assert.equal(new Set(r.map((x) => x.key)).size, 5); assert.deepEqual(P.read([['다른 표']]), []);
});

test('통장에 있으면 통장과 같음, 급여대장에서 뗀 돈과 같으면 급여에서 공제, 아무것도 없으면 근거 없음', () => {
  const o = { rows: P.read(ROWS), clients: CL, bills: bills(), active: () => true, pays: [],
    deps: [{ id: 'd1', date: '2025-03-05', amount: 50000, name: '김보호' }, { id: 'd2', date: '2025-04-07', amount: 50000, name: '김보호4월' }, { id: 'd3', date: '2025-03-20', amount: 30000, name: '다른이' }],
    wage: { '2025-04': [{ id: 's1', n: '도라지', ded: { 가족요양본인부담금: 61500 } }] }, kin: P.kinOf([[{ clientId: 'c1', staffId: 's1', kin: true }, { clientId: 'c2', staffId: 's2' }]]) };
  const out = P.build(o); assert.deepEqual(out.map((x) => [x.src, x.cid, x.picks.map((p) => p.ym).join()]), [['bank', 'c1', '2025-02'], ['bank', 'c1', ''], ['wage', 'c1', '2025-04'], ['none', 'c2', ''], ['none', '', '']]);
  assert.equal(out[1].dep.id, 'd2');   // 사흘 안, 이름이 들어 있음. 금액이 그달 본인부담금과 달라 달은 정하지 않는다
  // 저장한 것은 다시 나오지 않고, 근거로 쓴 급여 공제도 다시 쓰지 않는다
  const pays = [{ clientId: 'c1', date: '2025-05-20', amount: 61500, cf: out[2].id, sid: 's1', wym: '2025-04' }, { clientId: 'c1', date: '2025-03-06', amount: 50000 }], again = P.build(Object.assign({}, o, { pays, bills: bills() }));
  assert.deepEqual(again.map((x) => x.r.date), ['2025-04-05', '2025-03-20', '2025-03-20']);
});

test('이름이 같은 분이 둘이면 그 무렵 청구한 한 분으로, 둘 다 청구했으면 정하지 않는다', () => {
  const rows = P.read(ROWS).slice(0, 1), two = [{ id: 'a', name: '강보리' }, { id: 'b', name: '강보리' }];
  assert.equal(P.people(rows, two, (id) => id === 'b').get(rows[0]), 'b'); assert.equal(P.people(rows, two, () => true).has(rows[0]), false);
});

test('한 직원이 두 분을 돌보면 두 분 몫의 합이 뗀 돈과 같을 때 급여에서 공제로 본다', () => {
  const rows = [{ key: '1', name: '가', date: '2025-05-20', amount: 10000 }, { key: '2', name: '나', date: '2025-05-20', amount: 20000 }], who = new Map([[rows[0], 'c1'], [rows[1], 'c2']]), kin = new Map([['c1', new Set(['s'])], ['c2', new Set(['s'])]]);
  const w = P.wages(rows, { '2025-04': [{ id: 's', ded: { 가족요양본인부담금: 30000 } }] }, kin, who); assert.deepEqual(rows.map((r) => w.get(r).ok), [true, true]);
  assert.equal(P.wages(rows, { '2025-04': [{ id: 's', ded: { 가족요양본인부담금: 29000 } }] }, kin, who).get(rows[0]).ok, false);
});

test('서비스 실적은 없고 청구확정만 있는 지난 달도 본인부담금을 세되, 입금을 하나도 넣지 않은 달은 미납으로 세지 않는다', () => {
  const D = { clients: [{ id: 'c1', name: '강보리', copay: 'general' }], staff: [], months: { '2025-02': { claimed: { c1: { care: [400000, 60000, 0] } }, copay: { fixed: { c1: 60000 }, pays: [] } }, '2025-03': { claimed: { c1: { care: [400000, 60000, 0] } }, copay: { fixed: { c1: 60000 }, pays: [{ id: 'p', clientId: 'c1', date: '2025-04-01', amount: 20000, how: '급여 공제' }] } } } };
  assert.deepEqual(L.billing.monthsWith(D), ['2025-02', '2025-03']); const r = L.billing.monthRows(D, '2025-02')[0]; assert.deepEqual([r.self, r.total, r.nhis, r.left], [60000, 400000, 340000, 60000]);
  const u = L.billing.unpaid(D, '2026-01'); assert.deepEqual(u.map((x) => [x.id, x.left, x.months.length]), [['c1', 40000, 1]]); assert.equal(L.billing.yearRows(D, 2025)[0].left[1], 0); assert.equal(L.billing.howOf({ how: '급여 공제' }), '급여 공제');
});
