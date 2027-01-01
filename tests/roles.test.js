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
  assert.equal(R.mailOf('Hong01'), 'hong01@staff.linkingheart.kr'); assert.equal(R.mailOf('a@b.kr'), 'a@b.kr'); assert.equal(R.idOf('hong01@staff.linkingheart.kr'), 'hong01'); assert.ok(R.idOk('hong01') && !R.idOk('1ab') && !R.idOk('abc'));
  assert.equal(R.setName(R.SETS[1][1]), '사회복지사'); assert.equal(R.setName({ client: 2 }), '직접 정함'); assert.deepEqual(R.clean({ client: 7, staff: -2, bad: 1 }).client, 2);
});

test('직원 아이디는 한글 3자부터, 비밀번호는 4자부터 된다', () => {
  for (const id of ['홍길동', '가가가', '힣힣힣힣힣힣', '홍길동01', '가나다abc']) {
    assert.ok(R.idOk(id), id); const m = R.mailOf(id);
    assert.match(m, /^[a-z][a-z0-9]{3,18}@staff\.linkingheart\.kr$/, m); assert.ok(m.length <= 40); assert.equal(R.idOf(m), id);
  }
  assert.equal(R.mailOf('홍길동'.normalize('NFD')), R.mailOf('홍길동')); assert.notEqual(R.mailOf('홍길동'), R.mailOf('홍길둥'));
  for (const id of ['홍길', '가나다라마바사', '홍 길동', 'abc', 'zqabcd', '1홍길동']) assert.ok(!R.idOk(id), id);
  assert.equal(R.idOf('zqa@staff.linkingheart.kr'), 'zqa'); assert.equal(R.idOf('a@b.kr'), 'a@b.kr');
  assert.ok(R.isStaff(R.mailOf('hong01')) && R.isStaff(R.mailOf('홍길동')) && !R.isStaff('a@b.kr') && !R.isStaff(''));
});

test('세부 메뉴 권한: 낮춘 것만 남고, 서비스 묶음의 업무수행일지·상태변화기록·급여제공기록은 수급자 권한을 따른다', () => {
  const G = [['client', ['clients', 'board?g=c-assess']], ['staff', ['staff', 'labor']], ['plan', ['schedule', 'board?g=c-visit', 'weekly', 'board?g=c-duty']], ['claim', ['claims']], ['copay', ['copay']], ['pay', ['payroll']], ['office', ['desk', 'budget']], ['eval', ['eval']]];
  const want = { clients: 2, 'board?g=c-assess': 0, staff: 2, labor: 1, schedule: 1, claims: 0, 'board?g=c-visit': 2, weekly: 1, 'board?g=c-duty': 2, copay: 0, payroll: 1, desk: 2, budget: 2, eval: 1 };
  const p = R.build(G, want); assert.deepEqual(p, { client: 2, staff: 2, plan: 1, claim: 0, copay: 0, pay: 1, office: 2, eval: 1, sub: { 'board?g=c-assess': 0, labor: 1, weekly: 1 } });
  G.forEach(([k, ids]) => ids.forEach((id) => assert.equal(R.subLevel(p, id, k), id === 'budget' ? 1 : want[id], id)));
  assert.equal(R.subLevel(R.build(G, Object.assign({}, want, { payroll: 0 })), 'labor', 'staff'), 0); assert.deepEqual(R.clean(JSON.parse(JSON.stringify(p))), p);
  const only = R.build(G, { 'board?g=c-duty': 1 }); assert.equal(only.client, 1); assert.equal(R.subLevel(only, 'clients', 'client'), 0); assert.equal(R.subLevel(only, 'board?g=c-duty', 'plan'), 1); { const v = R.build(G, { 'board?g=c-visit': 2 }); assert.deepEqual([v.client, v.plan, R.subLevel(v, 'schedule', 'plan'), R.subLevel(v, 'board?g=c-visit', 'plan')], [0, 2, 0, 2]); }
  assert.deepEqual(R.clean({ client: 2, sub: { 'x<y': 0, clients: 2, 'board?g=c-plan': '1' } }).sub, { 'board?g=c-plan': 1 }); assert.equal(R.setName(p), '직접 정함');
});

test('직원상담·고충처리는 그 메뉴를 볼 수 있을 때만 보낸다', () => {
  const d = { snotes: [{ id: 1, type: 'talk' }, { id: 2, type: 'grief' }, { id: 3, type: 'edu' }] }, ids = (p) => (R.view(d, p).snotes || []).map((x) => x.id).join();
  assert.equal(ids({ staff: 2 }), '1,2,3'); assert.equal(ids({ staff: 2, sub: { 'board?g=s-talk': 0 } }), '2,3'); assert.equal(ids({ staff: 1, sub: { 'board?g=s-griev': 0, 'board?g=s-talk': 0 } }), '3'); assert.equal(ids({ staff: 0, eval: 2 }), '3'); assert.equal(ids({}), '');
  assert.deepEqual(R.hush({ staff: 2, sub: { 'board?g=s-talk': 1 } }, 2), ['talk']); assert.deepEqual(R.hush({ staff: 1 }, 2), ['talk', 'grief']);
});
