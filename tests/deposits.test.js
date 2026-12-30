/* 은행 입금내역: 이름 칸 고르기, 달을 나누지 않고 맞추기, 본인부담금이 아닌 입금 빼기 (모두 지어낸 이름) */
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../assets/js/copay.js').copay;
const people = [{ id: 'a', names: ['강보리', '김보호'] }, { id: 'b', names: ['나들꽃', '김보호'] }, { id: 'c', names: ['도라지', '박자녀'] }, { id: 'd', names: ['마루한', ''] }];
const dep = (date, name, amount, o) => Object.assign({ id: date + name + amount, date, name, amount }, o);
const run = (deps, bills, o) => C.matchAll(deps, people, bills, o).map((x) => [x.clientId, x.parts.map((p) => `${p.id}:${p.ym}:${p.amount}`).join(' '), x.skip || x.wait]);

test('입금내역: 거래내용에 은행 이름만 있으면 이름이 든 칸을 읽는다', () => {
  const rows = [['거래일자', '거래시간', '출금금액', '입금금액', '거래후잔액', '거래내용', '거래기록사항', '거래점', '거래메모'],
    ['2026/12/07', '10:11', 0, '28,660', 1, 'NH올원뱅크', '강보리', '농협', ''], ['2026/12/15', '09:00', 0, '362,760', 1, 'PC기업은행', '재가장기요양', '기업', ''], ['2026/12/16', '09:00', 0, '50,000', 1, '폰카카오', '박자녀', '카카오', '11월분']];
  assert.deepEqual(C.parseDeposits(rows, ['강보리', '박자녀']).map((d) => d.name), ['강보리', '재가장기요양', '박자녀']);
  assert.deepEqual(C.parseDeposits(rows).map((d) => d.name), ['강보리', '재가장기요양', '박자녀']);
  // 이름이 '거래내용'에 들어오는 은행
  const other = [['거래일시', '적요', '입금액', '거래내용'], ['2026-12-07', '타행이체', 1000, '강보리'], ['2026-12-08', '인터넷', 2000, '홍모름']];
  assert.deepEqual(C.parseDeposits(other).map((d) => d.name), ['강보리', '홍모름']);
  assert.match(C.parseDeposits(rows)[2].memo, /11월분/);
});
test('입금 맞추기: 여러 달 입금을 한 번에, 이름을 찾은 분의 바로 앞 달에 맞춘다', () => {
  const bills = [{ id: 'c', ym: '2026-09', left: 100 }, { id: 'c', ym: '2026-10', left: 100 }, { id: 'c', ym: '2026-11', left: 100 }, { id: 'd', ym: '2026-10', left: 70 }, { id: 'd', ym: '2026-11', left: 90 }];
  assert.deepEqual(run([dep('2026-12-05', '박자녀', 100), dep('2026-11-05', '박자녀', 100), dep('2026-12-06', '마루한본인', 160), dep('2023-05-01', '도라지', 100)], bills),
    [['c', '', 'nodata'], ['c', 'c:2026-10:100', ''], ['c', 'c:2026-11:100', ''], ['d', '', 'month']]);
});
test('입금 맞추기: 금액이 같다고 다른 분이나 먼 달에 붙이지 않는다', () => {
  const bills = [{ id: 'c', ym: '2026-04', left: 5000 }, { id: 'c', ym: '2026-11', left: 7000 }, { id: 'a', ym: '2026-11', left: 9000 }];
  assert.deepEqual(run([dep('2026-12-05', '도라지', 5000)], bills), [['c', '', 'month']]);   // 4월과 금액이 같아도 묻는다
  assert.deepEqual(run([dep('2026-12-05', '도라지', 3000)], bills), [['c', '', 'month']]);
  assert.deepEqual(run([dep('2026-12-05', '도라지', 6995)], bills), [['c', '', 'month']]); // 금액이 똑같아야 한다
  assert.deepEqual(run([dep('2026-12-05', '모르는분', 9000)], bills), [['', '', '']]);
});
test('입금 맞추기: 급여 월이 적혀 있으면 그 달에 맞춘다', () => {
  assert.deepEqual([C.monthIn(dep('2026-12-05', '도라지4월분', 1)), C.monthIn(dep('2026-01-05', '도라지 12월', 1)), C.monthIn(dep('2026-12-05', '도라지10월11월', 1)), C.monthIn(dep('2026-12-05', '도라지', 1))], ['2026-04', '2025-12', '', '']);
  const bills = [{ id: 'c', ym: '2026-04', left: 5000 }, { id: 'c', ym: '2026-11', left: 5000 }];
  assert.deepEqual(run([dep('2026-12-05', '도라지4월분', 5000)], bills), [['c', 'c:2026-04:5000', '']]);
});
test('금액만 보고 붙었던 입금을 가려낸다', () => {
  const p = (dep, ym, date, o) => ({ ym, p: Object.assign({ dep, date, name: '도라지', src: 'bank' }, o) });
  assert.deepEqual([...C.forced([p('1', '2026-11', '2026-12-05'), p('2', '2026-04', '2026-12-05'), p('3', '2026-11', '2026-12-05', { why: 'amount' }), p('4', '2026-04', '2026-12-05', { by: 'hand' }), p('5', '2026-04', '2026-12-05', { name: '도라지4월분' }), p('6', '2026-04', '2026-12-05', { src: 'hand' })])], ['2', '3']);
});
test('입금 맞추기: 한 보호자가 두 분 몫을 낼 때', () => {
  const bills = [{ id: 'a', ym: '2026-11', left: 100 }, { id: 'b', ym: '2026-11', left: 200 }];
  assert.deepEqual(run([dep('2026-12-05', '김보호', 300)], bills), [['a', 'a:2026-11:100 b:2026-11:200', '']]);
  assert.deepEqual(run([dep('2026-12-05', '김보호', 200)], bills), [['b', 'b:2026-11:200', '']]);
  assert.deepEqual(run([dep('2026-12-05', '김보호', 150)], bills), [['a', '', 'month']]); // 두 분을 함께 보여 주고 묻는다
  assert.deepEqual(run([dep('2026-12-05', '나들꽃(김보호)', 150)], bills), [['b', '', 'month']]);
});
test('입금 맞추기: 전에 맞춘 이름을 기억하고, 은행 이름은 기억하지 않는다', () => {
  const bills = [{ id: 'd', ym: '2026-11', left: 100 }], paid = [{ name: '최사위', clientId: 'd' }, { name: '폰카카오', clientId: 'd' }];
  assert.deepEqual(run([dep('2026-12-05', '최사위', 100)], bills, { paid }), [['d', 'd:2026-11:100', '']]);
  assert.deepEqual(run([dep('2026-12-05', '폰카카오', 55)], bills, { paid }), [['', '', '']]);
});
test('입금 맞추기: 공단 급여비용·전입금·할인·이자·기관 이름은 뺀다', () => {
  const o = { org: '가온누리 재가복지센터', more: ['정산금'] }, skip = (n) => C.skipOf(n, o.org, o.more);
  ['재가장기의료', '재가장기요양', '전입금', '할인', '카드할인', '예금이자', '가온누리', '가온누리재가복', '정산금', '대표 전입금', '대표전출금', '오입금 반환', '건강보험', '국민건강보험공단', '건보공단'].forEach((n) => assert.ok(skip(n), n));
  ['강보리', '이자영', '가온솔', 'PC기업은행', ''].forEach((n) => assert.equal(skip(n), '', n));
  assert.equal(C.skipOf('가온누리', '주식회사 가온누리', []), '기관 이름');
  // 금액이 같아도 빼고, 수급자 이름이 함께 있으면 빼지 않는다. 직접 풀거나 뺀 것은 건드리지 않는다
  const bills = [{ id: 'd', ym: '2026-11', left: 100 }];
  assert.deepEqual(run([dep('2026-12-05', '재가장기요양', 100)], bills, o), [['', '', '재가장기']]);
  assert.deepEqual(run([dep('2026-12-05', '마루한장기요양', 100)], bills, o), [['d', 'd:2026-11:100', '']]);
  assert.deepEqual(run([dep('2026-12-05', '마루한 오입금', 100)], bills, o), [['', '', '오입금']]);   // 오입금·대표 전출입은 이름이 있어도 뺀다
  assert.deepEqual(run([dep('2026-12-05', '전입금', 100, { hold: true })], bills, o), [['', '', '']]);
});
test('입금내역: 이미 올린 입금은 건너뛰고, 같은 날 같은 금액 두 건은 두 건으로 센다', () => {
  const x = dep('2026-12-05', '강보리', 100);
  assert.equal(C.fresh([x, x], [x]).length, 1); assert.equal(C.fresh([x, x], []).length, 2);
  assert.equal(C.fresh([dep('2026-12-05', '김보호', 300)], [{ date: '2026-12-05', name: '김보호', amount: 100, sum: 300 }]).length, 0);
});
test('입금내역: 이름이 빠진 채 올라간 입금은 같은 파일을 다시 올리면 이름을 채운다', () => {
  const old = [dep('2026-12-01', '폰카카오', 100), dep('2026-12-01', '폰카카오', 100), dep('2026-12-02', '강보리', 100), dep('2026-12-03', 'PC기업은행', 50)];
  const n = (d, name, amount, memo) => Object.assign(dep(d, name, amount), { memo });
  const r = C.repair([n('2026-12-01', '강보리', 100, '폰카카오'), n('2026-12-01', '나들꽃', 100, '폰카카오'), n('2026-12-01', '도라지', 100, '폰카카오'), n('2026-12-02', '송나래', 100, '폰카카오'), n('2026-12-03', '마루한', 50, '스마트당행')], old);
  assert.deepEqual(r.fix.map((x) => [old.indexOf(x.old), x.dep.name]), [[0, '강보리'], [1, '나들꽃']]);
  assert.deepEqual(r.add.map((x) => x.name), ['도라지', '송나래', '마루한']);
});
test('배포 번호: 화면마다 적힌 번호와 version.js가 같다', () => {
  const fs = require('node:fs'), path = require('node:path'), root = path.join(__dirname, '..');
  const v = /NEWEST = '(\w+)'/.exec(fs.readFileSync(path.join(root, 'assets/js/version.js'), 'utf8'))[1], html = fs.readFileSync(path.join(root, 'board.html'), 'utf8');
  assert.ok(html.includes(`boot.js?v=${v}`) && html.includes(`store.js?v=${v}`));
});
test('입금 하나를 고른 달에 나눈다: 오래된 달부터, 남으면 마지막 달에', () => {
  const m = [{ ym: '2026-11', left: 50000 }, { ym: '2026-10', left: 30000 }], S = (n, l) => C.split(n, l || m).map((x) => [x.ym, x.amount]);
  assert.deepEqual(S(80000), [['2026-10', 30000], ['2026-11', 50000]]); assert.deepEqual(S(90000), [['2026-10', 30000], ['2026-11', 60000]]);
  assert.deepEqual(S(20000), [['2026-10', 20000]]); assert.deepEqual(S(70000, [{ ym: '2026-09', left: 0 }]), [['2026-09', 70000]]);
});
test('미리 체크: 입금액과 같은 가장 가까운 앞 달(석 달 안), 없으면 고르지 않는다', () => {
  const bills = [{ id: 'c', ym: '2026-08', left: 5000 }, { id: 'c', ym: '2026-09', left: 6000 }, { id: 'c', ym: '2026-10', left: 5000 }, { id: 'c', ym: '2026-11', left: 7000 }, { id: 'c', ym: '2026-12', left: 9000 }], by = (o) => dep('2026-12-05', '모르는이', o.n, { clientId: 'c' });
  assert.deepEqual(run([by({ n: 5000 }), by({ n: 6000 }), by({ n: 9000 }), by({ n: 5000 })], bills), [['c', 'c:2026-10:5000', ''], ['c', 'c:2026-09:6000', ''], ['c', '', 'month'], ['c', '', 'month']]); // 이달과 넉 달 전은 고르지 않는다
  assert.deepEqual(run([dep('2027-01-05', '도라지', 5000)], bills.slice(0, 3)), [['c', '', 'nodata']]);   // 바로 앞 달 청구자료가 없으면 묻는다
  assert.deepEqual(run([dep('2026-12-05', '김보호', 300, { clientId: 'a', also: ['b'] })], [{ id: 'a', ym: '2026-11', left: 100 }, { id: 'b', ym: '2026-11', left: 200 }]), [['a', 'a:2026-11:100 b:2026-11:200', '']]);
});
test('수급자·보호자·달이 함께 적힌 입금: 금액이 똑같은 달만', () => {
  const people = [{ id: 'a', names: ['강보리', '김보호'] }, { id: 'b', names: ['나들꽃', '이보호'] }, { id: 'e', names: ['이보호', ''] }, { id: 'z', names: ['강보리', ''] }, { id: 'y', names: ['한솔', '정이'] }];
  const bills = [['a', '2026-05', 700], ['a', '2026-06', 500], ['a', '2026-07', 500], ['a', '2026-08', 900], ['b', '2026-06', 300], ['b', '2026-07', 400], ['y', '2026-06', 100]].map(([id, ym, left]) => ({ id, ym, left }));
  const go = (date, name, n, o) => { const r = C.matchAll([Object.assign({ date, name, amount: n }, o)], people, bills.map((x) => Object.assign({}, x)), {})[0]; return [r.clientId, r.parts.map((p) => `${p.ym}:${p.amount}`).join(' '), (r.also || []).join()]; };
  assert.deepEqual(go('2026-08-05', '강보리7월김보호', 500), ['a', '2026-07:500', '']);   // 이름이 같은 z는 보호자가 달라 아니다
  assert.deepEqual(go('2026-07-10', '강보리7월김보호', 500), ['a', '2026-06:500', '']);   // 낸 달(7월)을 적은 분: 앞 달
  assert.deepEqual(go('2026-07-10', '이보호7월나들꽃', 300), ['b', '2026-06:300', '']);
  assert.deepEqual(go('2026-07-10', '이보호7월나들꽃', 400), ['b', '2026-07:400', '']);   // 이달 것을 미리 낸 것
  assert.deepEqual(go('2026-08-05', '강보리7월김보호', 450), ['a', '', '']);              // 금액이 다르면 체크하지 않는다
  assert.deepEqual(go('2026-07-10', '이보호', 300), ['b', '2026-06:300', '']);            // 이름이 같은 다른 분(e)은 그 무렵 청구가 없다
  assert.deepEqual(go('2026-07-10', '강보리', 500), ['a', '2026-06:500', '']);            // 이름이 두 줄로 든 분: 청구가 있는 쪽
  assert.deepEqual(go('2026-09-05', '강보리6,7월', 1000), ['a', '2026-06:500 2026-07:500', '']);
  assert.deepEqual(go('2026-09-05', '강보리2606김보호', 500), ['a', '2026-06:500', '']);
  assert.deepEqual([go('2026-07-10', '정이', 100)[0], go('2026-07-10', '정이슬', 100)[0]], ['y', '']);   // 두 글자 이름은 똑같을 때만
  assert.deepEqual([C.payMonth({ date: '2026-07-10', name: '가7월' }), C.payMonth({ date: '2026-08-10', name: '가7월' }), C.payMonth({ date: '2026-07-10', name: '가' }), C.monthIn({ date: '2026-01-05', name: '가2025년12월' })], ['2026-06', '2026-07', '2026-06', '2025-12']);
});
