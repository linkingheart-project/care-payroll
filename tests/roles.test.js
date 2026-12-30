/* 직원 권한 규칙: 고칠 수 있으면 보이기도 하는지, 급여가 새지 않는지, 새 자료 묶음을 빠뜨리지 않았는지 */
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), R = require('../assets/js/roles.js');
const one = (k, n) => Object.fromEntries(R.MENUS.map(([m]) => [m, m === k ? n : 0]));
test('고칠 수 있는 것은 반드시 보인다', () => {
  const rules = [...Object.values(R.RULES.keys), ...Object.values(R.RULES.month), ...Object.values(R.RULES.parts).flat()];
  rules.forEach((r) => r.edit.forEach((m) => assert.ok(r.see.includes('*') || r.see.includes(m), JSON.stringify(r)))); Object.entries(R.RULES.files).forEach(([k, r]) => assert.ok(r && r.see.length && r.edit.length && r.edit.every((m) => r.see.includes('*') || r.see.includes(m)), k));
});
test('급여를 볼 수 없으면 계좌·계약·마감 보관본의 급여가 하나도 남지 않는다', () => {
  const p = { id: 's', name: '가', account: 'ACC', bank: 'BANK', contracts: ['PAYX'], ins: { x: 'INSX' }, newone: 'NEWX' }, d = { org: { name: '예시', depRule: 'DEP' }, staff: [p], clients: [{ id: 'c', name: '나', tel: 'TELX' }], months: { '2026-11': { work: 'WORKX', slips: 'SLIPX', closed: 'x', snapshot: { staff: [p], clients: [{ id: 'c', tel: 'TELX' }], org: { depRule: 'DEP' }, etc: 'ETCX' } } }, unknown: 'UNKX', deposits: 'DEPO' };
  R.MENUS.filter(([k]) => k !== 'pay').forEach(([k]) => { const t = JSON.stringify(R.view(d, one(k, 2))); assert.ok(!/ACC|BANK|PAYX|INSX|NEWX|WORKX|SLIPX|ETCX|UNKX/.test(t), k + t); if (k !== 'copay') assert.ok(!/DEP/.test(t), k); });
  assert.ok(/PAYX/.test(JSON.stringify(R.view(d, one('pay', 1))))); assert.ok(!/TELX/.test(JSON.stringify(R.view(d, one('staff', 2))))); assert.deepEqual(R.view(d, {}).staff, [{ id: 's', name: '가' }]);
});
test('화면이 쓰는 자료 묶음은 모두 규칙에 있다', () => {
  const dir = path.join(__dirname, '../assets/js'), files = fs.readdirSync(dir).filter((f) => f.endsWith('.js')).map((f) => path.join(dir, f)).concat(fs.readdirSync(path.join(dir, 'pages')).map((f) => path.join(dir, 'pages', f))), seen = new Set();
  files.forEach((f) => { for (const m of fs.readFileSync(f, 'utf8').matchAll(/\b(?:store\.data|D)\.([a-z][a-zA-Z]+)(?= *(?:=[^=>]|\|\| *(?:\[|\{)))/g)) seen.add(m[1]); });
  ['org', 'staff', 'clients', 'months', 'arch', 'loadError', 'weekly', 'overrides'].forEach((k) => seen.delete(k)); assert.deepEqual([...seen].filter((k) => !R.RULES.keys[k]), []);
});
test('아이디와 묶음 이름', () => {
  assert.equal(R.mailOf('Hong01'), 'hong01@staff.linkingheart.kr'); assert.equal(R.mailOf('a@b.kr'), 'a@b.kr'); assert.equal(R.idOf('hong01@staff.linkingheart.kr'), 'hong01'); assert.ok(R.idOk('hong01') && !R.idOk('1ab') && !R.idOk('홍길동') && !R.idOk('abc'));
  assert.equal(R.setName(R.SETS[1][1]), '사회복지사'); assert.equal(R.setName({ client: 2 }), '직접 정함'); assert.deepEqual(R.clean({ client: 7, staff: -2, bad: 1 }).client, 2);
});
