const test = require('node:test'), assert = require('node:assert'), path = require('node:path');
['rates', 'engine', 'schedule', 'gather', 'care-rec', 'precheck', 'papers'].forEach((f) => require(path.join(__dirname, '../assets/js', f + '.js')));
const L = globalThis.LTC, R = L.careRec, NOTE = '신체활동 60분, 가사 및 일상생활 30분 / 신체기능 유지, 인지기능 악화, 소변 실수 1회 / 특이사항: 식사를 남김';
const c = { id: 'c', name: '강보리', grade: '3', guardian: '강새별' }, v = (o) => Object.assign({ id: o.id || o.date, date: '2026-10-06', time: '09:00', from: '09:00', to: '10:30', clientId: 'c', staffId: 's', service: 'care', code: '90', done: true, note: '' }, o);
const D = (plans, more) => ({ clients: [c], staff: [{ id: 's', name: '윤새봄' }, { id: 't', name: '한도담' }], months: { '2026-10': Object.assign({ plans }, more) }, org: {} });
test('태그 글을 기록지 칸으로 읽고, 다시 쓰면 같은 글이 된다', () => {
  const x = R.of(v({ note: NOTE })); assert.deepEqual([x.did, x.state, x.wet, x.soil, x.memo], [{ 신체활동: 60, '가사 및 일상생활': 30 }, { 신체기능: '유지', 인지기능: '악화' }, 1, 0, '식사를 남김']);
  assert.equal(R.noteOf(x), NOTE); assert.equal(R.has(v({})), false); assert.equal(R.has(v({ note: NOTE })), true);
});
test('직전 방문 불러오기: 한 일과 상태만 가져오고 실수 횟수·특이사항·서명은 비운다', () => {
  const a = v({ date: '2026-10-05', note: NOTE, rec: { it: [0, 6], sg: { c: 'M1 1L2 2' }, by: '본인' } }), b = v({ date: '2026-10-07' }), x = R.before(D([b, a, v({ date: '2026-10-06', service: 'bath', note: '특이사항: 가' })]), b);
  assert.deepEqual([x.from, x.v.it, x.v.did['신체활동'], x.v.wet, x.v.memo, x.v.sg, x.v.by], ['2026-10-05', [0, 6], 60, 0, '', {}, '']); assert.equal(R.before(D([a]), a), null);
});
test('손으로 쓴 기록지는 주가 끝나면 드려야 한다. 태그로 들어온 것과 드린 것은 빠진다', () => {
  const d = D([v({ date: '2026-10-06', rec: {} }), v({ date: '2026-10-08', rec: {} }), v({ date: '2026-10-13', rec: {}, rf: 1 }), v({ date: '2026-10-20', rec: {} })]);
  assert.deepEqual(R.toGive(d, '2026-10', '2026-10-12').map((x) => [x.week, x.end, x.dates.length]), [['2026-10-05', '2026-10-11', 2]]); assert.equal(R.toGive(d, '2026-10', '2026-10-11').length, 0);
  const rule = (o) => L.precheck.all(o, '2026-10', '2026-10-12').filter((x) => x.rule === 'give').length; assert.equal(rule(d), 1); d.months['2026-10'].gave = { 'c|2026-10-05': '2026-10-11' }; assert.equal(rule(d), 0);
});
test('태그를 올린 달에 태그도 기록지도 없는 방문만 기록지 없음으로 본다', () => {
  const rule = (l) => L.precheck.all(D(l), '2026-10', '2026-10-30').filter((x) => x.rule === 'norec').map((x) => x.dates); assert.deepEqual(rule([v({ date: '2026-10-06' })]), []);
  assert.deepEqual(rule([v({ date: '2026-10-06', rf: 1, note: NOTE }), v({ date: '2026-10-07' }), v({ date: '2026-10-08', rec: {} }), v({ date: '2026-10-12', done: false })]), [['2026-10-07']]);
});
test('제공기록지 인쇄: 시간·상태·횟수·한 일·사유가 칸에 들어가고 서명이 그려진다', () => {
  const d = D([v({ note: NOTE, rec: { it: [0, 6], sg: { w: 'M1 1L20 20', c: 'M2 2L30 30' }, by: '자녀' }, rs: { extra: '일요일 요청' } }), v({ date: '2026-10-07' }), v({ date: '2026-10-08', done: false, note: '특이사항: 안 간 날' })]), h = L.papers.careSheets(c, '2026-10', d).join('');
  assert.ok(h.includes('60 분') && h.includes('30 분') && h.includes('1 회') && h.includes('식사를 남김. 일요일 요청') && h.includes('강새별(자녀)')); assert.equal((h.match(/☑/g) || []).length, 2); assert.equal((h.match(/class="sgv"/g) || []).length, 2); assert.equal((h.match(/n3 on/g) || []).length, 2); assert.ok(!h.includes('안 간 날')); assert.equal((h.match(/<tr class="sd">/g) || []).length, 2); // 다녀온 이틀이 한 줄씩
  const b = L.papers.bathSheets(c, '2026-10', D([v({ service: 'bath', code: 'none', staffId2: 't', note: '특이사항: 물 온도 조절', rec: { place: '대중목욕탕', way: ['침상'], pre: [], post: ['몸단장'] } })])).join(''); assert.equal((b.match(/✓/g) || []).length, 3); assert.ok(b.includes('물 온도 조절'));
});
test('제공기록지 특이사항은 내용이 같아도 날짜마다 한 줄이다', () => {
  const l = [5, 6, 7].map((d) => v({ date: `2026-10-0${d}`, note: '특이사항: 없음.' })), h = L.papers.careSheets(c, '2026-10', D(l)).join(''); assert.deepEqual([...h.matchAll(/<tr class="sd">.*?<th>([^<]*)<\/th><td colspan="8" class="say">([^<]*)/g)].map((m) => [m[1], m[2]]), [['10/5', '없음.'], ['10/6', '없음.'], ['10/7', '없음.']]);
  const e = L.papers.careSheets(c, '2026-10', D([])).join(''); assert.equal((e.match(/<tr class="sd">/g) || []).length, 2);
});
test('서명 획에는 숫자와 M·L만 남긴다', () => { assert.equal(R.clean('M1 1L2 2'), 'M1 1L2 2'); assert.equal(R.clean('M1 1"/><script>'), ''); });
test("특이사항에 '이상 없음'이라고만 적어도 기록지에 그대로 남는다", () => {
  const p = { service: 'bath', done: true, note: '가정내 목욕 / 특이사항: 이상 없음', rec: { place: '가정내 목욕' } };
  assert.equal(R.of(p).memo, '이상 없음'); assert.match(R.noteOf(R.of(p), true), /특이사항: 이상 없음/); assert.equal(L.gather.visitOf(p.note).memo, '');
});
test('수기 기록지: 직접 쓴 것, 전송내역 직접, 청구 시각으로 채운 것만 고르고 태그 전송과 빈 방문은 뺀다', () => {
  const R = L.careRec, v = (o) => Object.assign({ id: 'a', clientId: 'c', service: 'care', date: '2026-12-01', done: true }, o);
  assert.deepEqual([v({ rec: { it: [0] } }), v({ rf: 1, hand: 1 }), v({ rf: 1, note: '신체활동 60분' }), v({ af: { done: false }, rec: {} }), v({}), v({ done: false, rec: {} }), v({ service: 'nurse', rec: {} })].map(R.byHand), ['own', 'sent', '', 'fill', '', '', '']);
  const data = { months: { '2026-12': { plans: [v({ id: '1', rf: 1, hand: 1 }), v({ id: '2', rf: 1, rec: {}, date: '2026-12-02' })] } } };
  assert.deepEqual(R.toGive(data, '2026-12', '2026-12-31').map((o) => o.ids), [['1']]);
});
const plan = (o, rows) => Object.assign({ id: 'p1', type: 'plan', kind: '방문요양', clientId: 'c', date: '2026-09-01', form: { '1||급여제공계획작성': [['방문요양', '', '', '2026.09.01~2026.10.10', '2026.09.01']], '2||급여제공계획내용': rows } }, o);
const ROWS = [['방문요양', '신체활동지원', '', '양치질 도움'], ['', '', '', '이동변기 사용 도움'], ['', '', '', '이동 시 부축 도움'], ['', '', '', '정확한 복약도움(시간, 용량, 용법 등)'], ['', '일상생활지원,환경관리', '', '취사'], ['', '', '', '장보기'], ['', '인지관리지원', '', '행동변화와 관련된 영양문제 관리']];
test('기록지 체크: 그날 유효한 급여제공계획대로', () => {
  const d = D([]); d.notes = [plan({}, ROWS), plan({ id: 'p2', date: '2026-10-11', form: { '1||급여제공계획작성': [['방문요양', '', '', '2026.10.11~2027.10.10']], '2||급여제공계획내용': [['방문요양', '신체활동지원', '', '몸씻기 도움']] } }), plan({ id: 'b', kind: '방문목욕', form: { '1||급여제공계획작성': [['방문목욕', '', '', '2026.09.01~2027.08.31']], '2||급여제공계획내용': [['방문목욕', '전문목욕', '', '목욕 준비', '목욕 전 피부색, 욕창 등 상태 확인'], ['', '', '', '목욕 수행', '전신 목욕 수행'], ['', '', '', '목욕 후 뒷정리', '깨끗한 옷 갈아입기, 목욕 물품 정리정돈']] } })];
  const PL = R.plansOf(d, 'c'), W = (o) => R.withPlan(v(o), PL); assert.deepEqual(W({}).it, [0, 4, 5, 6, 7]); assert.equal(W({}).plan, '2026-09-01'); assert.deepEqual(W({ date: '2026-10-11' }).it, [1]); assert.deepEqual(W({ date: '2026-08-31' }).it, []); assert.deepEqual(W({ date: '2027-10-11' }).it, []);
  assert.deepEqual(W({ note: '신체활동 60분' }).it, [0, 4, 5], '시간이 있는 갈래만'); assert.deepEqual(W({ rec: { it: [2] } }).it, [2]); assert.deepEqual(W({ rec: { it: [], ck: 1 } }).it, []); assert.deepEqual(W({ rec: { it: [2] }, af: {} }).it, [0, 4, 5, 6, 7]);
  const b = W({ service: 'bath' }); assert.deepEqual([b.way, b.pre, b.post, b.place], [['전신 입욕'], ['욕창', '얼굴색·피부색'], ['몸단장', '주변정리'], '']);
  d.months['2026-10'].plans = [v({}), v({ date: '2026-10-20', done: false })]; assert.equal((L.papers.careSheets(c, '2026-10', d).join('').match(/☑/g) || []).length, 5);
});
test('수기 기록지는 한 달 치를 이어 적고, 7번이 넘으면 다음 장', () => {
  const l = [1, 6, 8, 13, 15, 20, 22, 27].map((d) => v({ date: `2026-10-${String(d).padStart(2, '0')}`, rec: { it: [0] } })); assert.equal(L.papers.careSheets(c, '2026-10', D(l)).length, 5); assert.equal(L.papers.careSheets(c, '2026-10', D(l), true).length, 2);
});
test('가족요양 기록지는 드리지 않아도 된다. 섞인 주는 드린다', () => {
  const d = D([v({ date: '2026-10-06', rec: {}, service: 'family', code: '60' }), v({ date: '2026-10-07', rec: {}, service: 'bath' }), v({ date: '2026-10-13', rec: {}, service: 'family', code: '60' }), v({ date: '2026-10-14', rec: {}, staffId: 't' })]);
  assert.deepEqual(R.toGive(d, '2026-10', '2026-10-30').map((x) => x.free), [true, false]); assert.deepEqual(L.precheck.all(d, '2026-10', '2026-10-30').filter((x) => x.rule === 'give').flatMap((x) => x.dates), ['2026-10-13', '2026-10-14']);
});
test('빈 기록지: 그달 이용하는 분의 급여·요양보호사마다 한 줄, 일정이 없으면 앞의 달에서', () => {
  const d = D([v({}), v({ date: '2026-10-07' }), v({ date: '2026-10-08', staffId: 't' }), v({ date: '2026-10-09', service: 'bath', staffId2: 't' }), v({ date: '2026-10-09', service: 'nurse' })]);
  d.clients.push({ id: 'e', name: '끝난분', flow: { end: { date: '2026-09-30' } } }, { id: 'n', name: '새로운분', flow: { contract: { date: '2026-10-20' } } }, { id: 'o', name: '오래전분', flow: { contract: { date: '2025-01-01' } } });
  const ids = (ym) => R.blanks(d, ym).map((r) => r.id); assert.deepEqual(ids('2026-10'), ['c|care|s', 'c|care|t', 'c|bath|s+t', 'n|care|']); assert.deepEqual(ids('2026-11').slice(0, 3), ['c|care|s', 'c|care|t', 'c|bath|s+t']); assert.equal(ids('2027-03').length, 0);
  d.staff[1].leave = '2026-10-31'; assert.deepEqual(ids('2026-11').slice(0, 2), ['c|care|s', 'c|bath|s']);
  const h = L.papers.careBlank(d.clients[0], '2026-11', d, ['s']); assert.equal((h.match(/윤새봄/g) || []).length, 7); assert.ok(h.includes('강보리') && h.includes('( 2026 )년') && !h.includes('☑') && !/n3 on|class="sg[vi]"/.test(h)); assert.equal((h.match(/<tr class="sd">/g) || []).length, 7);
  const b = L.papers.bathBlank(d.clients[0], '2026-11', d, ['s', 't']); assert.equal((b.match(/한도담/g) || []).length, 3); assert.equal((b.match(/✓/g) || []).length, 0); assert.equal((L.papers.bathSheets(d.clients[0], '2026-11', D([]), true).join('').match(/윤새봄/g) || []).length, 0);
});
