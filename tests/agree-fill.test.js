const test = require('node:test'), assert = require('node:assert'), path = require('path'), J = path.join(__dirname, '..', 'assets', 'js'), L = (f) => require(path.join(J, `${f}.js`));
['tax-table', 'rates', 'engine', 'care-notes', 'form-kit', 'form-specs', 'signs', 'sheet', 'staff-import', 'client-import', 'client-flow', 'agree-fill'].forEach(L); const LTC = globalThis.LTC, K = LTC.formKit, SP = K.SPECS.plan;
const data = () => ({ org: { sgAt: Date.parse('2026-12-31') }, clients: [{ id: 'c1', name: '가람', guardian: '나래', guardianRel: '자녀', guardianTel: '010-0000-0000', sgn: { g: { f: 'client/x.png' } } }], staff: [{ id: 's1', name: '다솜', job: 'social' }, { id: 's2', name: '라온', job: 'director' }], snotes: [],
  notes: [{ id: 'p', type: 'plan', kind: '방문요양', clientId: 'c1', staffId: 's1', date: '2026-01-22', text: '케어포에서 옮김', form: { [K.keyOf(SP, /^급여제공계획 작성$/)]: [['방문요양', '', '', '', '2026.01.22', '2026.01.23']] } }, { id: 'r', type: 'review', clientId: 'c1', staffId: 's1', date: '2026-08-01', text: '케어포에서 옮김' }, { id: 'n', type: 'plan', clientId: 'c1', date: '2026-12-31', text: '새로 씀' },
    { id: 'd', type: 'duty', clientId: 'c1', date: '2026-02-10' }, { id: 'd0', type: 'duty', clientId: 'c1', date: '2026-01-22' }] });
test('옮겨 온 계획: 비대면·문자, 날짜는 작성일, 1부 드린 날은 다음 방문일, 들은 분은 보호자', () => {
  const d = data(); assert.strictEqual(LTC.agreeFill(d), 2); const p = d.notes[0], a = p.ag;
  assert.deepStrictEqual([a.how, a.mailHow, a.mail, a.call, a.signed, a.callBy, a.to, a.rel, a.copy, a.home, a.app, p.sent, p.told], ['비대면', '문자·카카오톡', '2026-01-22', '2026-01-22', '2026-01-22', 's2', '나래', '자녀', '2026-02-10', '2026-02-10', true, '2026-01-23', '2026-01-22']);
  assert.strictEqual(LTC.agree.bad(a, p), ''); assert.strictEqual(p.form[K.keyOf(SP, /^전화번호/)], '010-0000-0000'); assert.ok(LTC.signs.old(p, d)); assert.ok(LTC.signs.mark(p, d, '동의자'));
  assert.strictEqual(d.notes[1].ag.copy, undefined, '뒤에 방문이 없으면 비운다'); assert.strictEqual(d.notes[2].ag, undefined, '새로 쓴 것은 그대로'); assert.strictEqual(LTC.agreeFill(d), 0);
  d.notes.push({ id: 'd2', type: 'duty', clientId: 'c1', date: '2026-09-05' }); assert.strictEqual(LTC.agreeFill(d), 1); assert.strictEqual(d.notes[1].ag.copy, '2026-09-05');
  d.months = { '2026-08': { sw: [['c1', 's1', '20', '10:00', 40, 1]] } }; d.notes[0].ag.paper = true; delete d.notes[0].ag.app; assert.strictEqual(LTC.agreeFill(d), 2); assert.strictEqual(d.notes[1].ag.copy, '2026-08-20', '공단에 전송한 방문이 더 빠르면 그날'); assert.deepStrictEqual([d.notes[0].ag.paper, d.notes[0].ag.app], [undefined, true]); assert.strictEqual(LTC.agreeFill(d), 0);
});
test('시설장이 입사하기 전 서류는 쓴 사람이 전화한 것으로', () => { const d = data(); d.staff[1].join = '2026-05-01'; LTC.agreeFill(d); assert.deepStrictEqual([d.notes[0].ag.callBy, d.notes[1].ag.callBy], ['s1', 's2']); });
test('사람이 적은 설명·서명은 바꾸지 않는다', () => { const d = data(); d.notes[0].ag = { how: '대면', told: '2026-01-25', heard: true }; LTC.agreeFill(d); assert.deepStrictEqual(d.notes[0].ag, { how: '대면', told: '2026-01-25', heard: true }); });
test('가족요양: 확인한 날은 계약일, 90분 사유는 65세 이상 배우자인지로', () => {
  const F = LTC.clientFlow, c = (id, rel) => ({ id, name: id, flow: { contract: { date: '2026-03-02' } }, fam: { type: '', rel, why: [], check: ['told', 'job'] } }), v = (clientId, staffId, code) => ({ clientId, staffId, service: 'family', code, count: 20 });
  const d = { clients: [c('a', '배우자'), c('b', '배우자'), c('e', '자녀'), c('g', '배우자'), c('h', '자녀'), c('x', '자녀')], staff: [{ id: 'o', birth: '1955-03' }, { id: 'y', birth: '1970-01' }, { id: 'z' }], months: { '2026-11': { visits: [v('a', 'o', '90'), v('b', 'y', '90'), v('e', 'o', '90'), v('g', 'z', '90'), v('h', 'y', '60')] } } };
  assert.strictEqual(F.famDays(d), 5); assert.deepStrictEqual(d.clients.map((x) => x.fam.why.join()), ['spouse65', 'behavior', 'behavior', '', '', '']); assert.deepStrictEqual(d.clients[0].fam.at, { told: '2026-03-02', job: '2026-03-02' }); assert.strictEqual(d.clients[5].fam.at, undefined); assert.strictEqual(F.famDays(d), 0);
});
test('인정번호가 같으면 이름 뒤에 등급이 붙어 있어도 같은 분', () => {
  const I = LTC.clientImport, l = [{ id: '1', name: '가람', no: 'L1234567890' }, { id: '2', name: '나래', no: '' }]; assert.strictEqual(I.findClient(l, { name: '가람 (5등급)', no: 'L1234567890' }).id, '1'); assert.strictEqual(I.findClient(l, { name: '나래(3등급)', no: '' }).id, '2'); assert.strictEqual(I.findClient(l, { name: '가람', no: 'L0000000001' }), undefined); assert.strictEqual(I.bare('가람 (5등급)'), '가람'); assert.strictEqual(I.bare('가람(B)'), '가람(B)');
});
test('서명받은 개인정보 동의서 옮겨 적기: 계약일·입사일, 꼭 필요한 항목만, 한 번만', () => {
  const id = (n) => Date.parse('2026-12-20').toString(36) + n, f = { f: 'client/x.png' }, d = data(); d.notes = []; d.org.owner = '대표'; d.org.sgAt = Date.parse('2026-12-31');
  d.clients = [{ id: id('a'), name: '가람', guardian: '나래', guardianRel: '자녀', sgn: { g: f }, flow: { contract: { date: '2025-03-02' } } }, { id: id('b'), name: '다온', flow: { contract: { date: '2025-04-01' } } }, { id: id('c'), name: '라온', sgn: { c: f }, flow: {} }, { id: 'new1', name: '마루', sgn: { c: f }, flow: { contract: { date: '2025-05-01' } } }]; d.staff = [{ id: id('s'), name: '바다', join: '2024-01-02', sgn: { s: f } }];
  assert.strictEqual(LTC.agreeFill(d), 3); const [a, b, s] = d.formDocs; assert.deepStrictEqual([a.on, a.ag.told, a.ag.signed, a.ag.guardian, a.ag.officer, b.ag.told, b.ag.signed, s.fid, s.on, s.ag.signed], [[0, 2], '2025-03-02', '2025-03-02', '나래', '대표', '2025-04-01', undefined, 's-agree', [0, 2, 4], '2024-01-02']);
  assert.ok(LTC.signs.old(a, d)); assert.ok(!LTC.signs.old(b, d)); assert.ok(!LTC.signs.old({ id: 'x', fid: 'c-agree', ag: { signed: '2027-01-02' } }, d)); assert.strictEqual(LTC.agreeFill(d), 0); assert.strictEqual(LTC.signs.lacks(d).filter((x) => x.name === '다온').length, 1);
  d.clients[1].sgn = { c: f }; assert.strictEqual(LTC.agreeFill(d), 1); assert.strictEqual(b.ag.signed, '2025-04-01'); d.formDocs = [a]; assert.strictEqual(LTC.agreeFill(d), 0, '지운 것은 다시 만들지 않는다');
});
