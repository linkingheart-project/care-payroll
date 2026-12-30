'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
['tax-table', 'rates', 'engine', 'past-deals'].forEach((f) => require(path.join(__dirname, '../assets/js', f + '.js')));
const L = globalThis.LTC, P = L.pastDeals;
let n = 0; const id = () => 'd' + (n += 1);
// 가상 급여대장 한 줄: 시간당 금액을 기본급·주휴·연차로 나눈다
const line = (sid, h, svc, base, more) => Object.assign({ id: sid, n: '가상', j: '2024-03-04', job: '요양보호사', k: '시급제', h, d: 10, pay: { 기본급: Math.round(base * h / 10) * 10, 주휴수당: Math.round(base * 0.2 * h / 10) * 10, 연차수당: Math.round(base * 0.0576 * h / 10) * 10 }, ded: {}, org: {}, svc }, more);
const months = (list) => list.map(([y, m]) => `${y}-${String(m).padStart(2, '0')}`);

test('시간당 금액이 바뀌면 계약 기간을 나누고, 급여가 없던 달이 끼어도 같은 금액이면 한 계약으로 둔다', () => {
  const wage = {}, hours = {}, put = (ym, h, rate, base) => { wage[ym] = [line('s1', h, { 방문요양: rate * h }, base)]; hours[ym] = { s1: { care: h, family: 0, bath: 0 } }; };
  months([[2024, 3], [2024, 4], [2024, 6], [2024, 7]]).forEach((ym, i) => put(ym, 20 + i, 12400, 9860)); months([[2025, 1], [2025, 2], [2025, 3]]).forEach((ym, i) => put(ym, 30 - i, 12614, 10030)); put('2026-01', 20, 13500, 10734);
  const r = P.build({ wage, hours, from: '2022-11', until: '2025-12', leave: { s1: '2025-03-15' } }).s1;
  assert.deepEqual(r.deals.map((d) => [d.svc, d.from, d.to, d.rate, d.n, d.gap || 0]), [['care', '2024-03-04', '2024-07-31', 12400, 4, 1], ['care', '2025-01-01', '2025-03-15', 12614, 3, 0]]); assert.equal(r.deals[1].base, 10030); assert.equal(r.checks.length, 0);
});

test('일반요양·가족요양·방문목욕을 따로 정리하고, 앞뒤와 맞지 않는 달은 계약으로 만들지 않고 남긴다', () => {
  const wage = {}, hours = {}; months([[2025, 1], [2025, 2], [2025, 3], [2025, 4]]).forEach((ym, i) => { const odd = i === 2; wage[ym] = [line('s1', 34, { 방문요양: odd ? 411111 : 14008 * 30, 방문목욕: 20000 * 4 }, 11138, { ded: { 가족요양본인부담금: 50000 } })]; hours[ym] = { s1: { care: 0, family: 30, bath: 4 } }; });
  const r = P.build({ wage, hours }).s1; assert.deepEqual(r.deals.map((d) => [d.svc, d.rate, d.from, d.to, d.n, !!d.copay]), [['family', 14008, '2025-01-01', '2025-04-30', 3, true], ['bath', 20000, '2025-01-01', '2025-04-30', 4, false]]);
  assert.deepEqual(r.checks.map((c) => [c.ym, c.svc, c.rate]), [['2025-03', 'family', 13704]]);
});

test('월급제는 금액마다 한 계약, 한 달을 다 채우지 않은 달은 확인할 달로 둔다', () => {
  const m = (won) => line('s1', 209, {}, 0, { k: '월급제', job: '사회복지사', pay: { 기본급: won, '식대(비과세)': 200000 } }), wage = { '2024-05': [m(900000)], '2024-06': [m(2100000)], '2024-07': [m(2100000)], '2025-01': [m(2200000)], '2025-02': [m(2200000)] };
  const r = P.build({ wage, hours: {} }).s1; assert.deepEqual(r.deals.map((d) => [d.unit, d.rate, d.from, d.to]), [['month', 2100000, '2024-06-01', '2024-07-31'], ['month', 2200000, '2025-01-01', '2025-02-28']]); assert.deepEqual(r.deals[0].items['식대(비과세)'], [200000, 200000, 2]); assert.deepEqual(r.checks.map((c) => c.ym), ['2024-05']);
});

test('다시 정리해도 사람이 확인하거나 고친 계약은 그대로 두고, 지금 급여계약은 건드리지 않는다', () => {
  const made = { s1: { deals: [{ svc: 'care', from: '2025-01-01', to: '2025-06-30', rate: 13000, unit: 'hour', n: 6, hours: [1, 2], items: {} }, { svc: 'bath', from: '2025-01-01', to: '2025-06-30', rate: 20000, unit: 'hour', n: 6, hours: [1, 2], items: {} }], checks: [{ ym: '2025-07', svc: 'care', why: '가', won: 1, h: 1 }] } };
  const staff = [{ id: 's1', contracts: [{ id: 'c' }], pastDeals: [{ id: 'k', svc: 'care', from: '2025-02-01', to: '2025-05-31', rate: 13333, ok: true }, { id: 'old', svc: 'bath', from: '2025-01-01', to: '2025-03-31', rate: 1 }], pastChecks: [{ ym: '2025-07', svc: 'care', why: '가', ok: true }] }, { id: 's2' }];
  const r = P.apply(staff, made, id); assert.deepEqual(r.list[0].pastDeals.map((d) => [d.id, d.rate]), [['old', 20000], ['k', 13333]]); assert.deepEqual([r.n, r.kept, r.checks], [1, 1, 0]); assert.deepEqual(r.list[0].contracts, [{ id: 'c' }]); assert.equal(r.list[1].pastDeals, undefined);
});

test('일정에서 일반요양·가족요양 시간과 목욕 횟수를 센다', () => {
  assert.deepEqual(P.hoursOf([{ service: 'care', code: '180', staffId: 'a' }, { service: 'family', code: '90', staffId: 'a' }, { service: 'bath', code: 'none', staffId: 'a', staffId2: 'b' }]), { a: { care: 3, family: 1.5, bath: 1 }, b: { care: 0, family: 0, bath: 1 } });
});
