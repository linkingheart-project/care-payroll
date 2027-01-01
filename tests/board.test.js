/* 통합 현황. 이름과 번호는 모두 지어낸 것이다 */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
['tax-table', 'rates', 'engine', 'client-flow', 'staff-flow', 'schedule', 'docs', 'weekly', 'care-notes', 'board'].forEach((f) => require(path.join(__dirname, '../assets/js', f + '.js')));
const B = globalThis.LTC.board, TODAY = '2026-12-29';
const data = {
  clients: [{ id: 'c1', name: '강보리', no: 'L0000001234', grade: '3', copay: 'general', birth: '1940-03-05', certTo: '2027-01-31', tel: '010-0000-0000', flow: { contract: { date: '2026-01-02' }, service: { date: '2026-01-05' } }, docs: [{ id: 'd1', name: '장기요양인정서', date: '2026-01-02' }] },
    { id: 'c2', name: '나들꽃', tail: '5678', flow: { service: { date: '2025-01-05' }, end: { date: '2026-03-01' } } }],
  staff: [{ id: 's1', name: '윤새봄', job: 'caregiver', join: '2025-01-02', birth: '1970-01' }, { id: 's2', name: '한도담', job: 'caregiver', join: '2024-01-02', leave: '2026-02-01' }],
  months: { '2026-12': { plans: [{ clientId: 'c1', date: '2026-12-01', done: true }, { clientId: 'c1', date: '2026-12-02', done: false }, { clientId: 'c1', date: '2026-12-30', done: false }] } },
};
const opts = (o) => Object.assign({ today: TODAY, ym: '2026-12', weekly: [{ clientId: 'c1', week: '2026-12-07', text: '식사를 잘 하심. 걷기 연습을 함.', written: '2026-12-09', staffId: 's1', checked: '2026-12-10' }], copay: (ym) => (ym === '2026-11' ? { c1: { due: 1000, paid: 400 } } : null) }, o);

test('통합 현황: 묶음마다 줄은 사람, 칸은 챙길 것이고 맨 위에 한 사람 / 대상 수를 센다', () => {
  const t = B.build('c-basic', data, opts());
  assert.deepEqual(t.rows.map((r) => r.name), ['강보리']);                                   // 이용이 끝난 사람은 기본으로 뺀다
  assert.deepEqual(t.rows[0].cells.map((c) => c.k), ['ok', 'ok', 'ok', 'ok', 'warn', 'ok', 'ok', 'miss', 'miss']);   // 인정 만료 33일 남음
  assert.equal(t.rows[0].cells[4].s, '33일 남음');
  const all = B.build('c-basic', data, opts({ all: true }));
  assert.deepEqual(all.rows.map((r) => [r.name, r.sub]), [['강보리', ''], ['나들꽃', '종결']]);
  assert.deepEqual([all.rows[1].cells[0].t, all.rows[1].cells[0].k, all.count[0]], ['끝 5678', 'warn', { done: 2, target: 2 }]);
  assert.equal(B.lacking(all.rows[1]), true);
});
test('통합 현황: 주간 기록은 주마다, 일정과 본인부담금은 달마다 보여 준다', () => {
  const w = B.build('c-weekly', data, opts());
  assert.deepEqual(w.cols.map((c) => c.label), ['11.30~12.6', '12.7~12.13', '12.14~12.20', '12.21~12.27', '12.28~1.3']);
  assert.deepEqual(w.rows[0].cells.map((c) => c.t), ['미작성', '26.12.09', '미작성', '미작성', '미작성']);
  assert.deepEqual([w.rows[0].cells[1].s, w.count[1]], ['윤새봄', { done: 1, target: 1 }]);
  const v = B.build('c-visit', data, opts()).rows[0].cells;
  assert.deepEqual([v[11].t, v[11].k, v[11].s, v[0].k], ['1/3', 'miss', '1건 미기록', 'na']);
  const c = B.build('c-copay', data, opts()).rows[0].cells;
  assert.deepEqual([c[10].t, c[10].s, c[11].k], ['일부', '미납 600', 'na']);
});
test('통합 현황: 서류와 직원 묶음', () => {
  const d = B.build('c-docs', data, opts());
  assert.deepEqual(d.rows[0].cells.map((c) => c.t), ['26.01.02', '없음', '없음', '없음', '없음', '없음', '–']);
  const s = B.build('s-basic', data, opts());
  assert.deepEqual([s.rows.length, s.rows[0].cells[0].t, s.rows[0].cells[3].t, s.rows[0].cells[4].k], [1, '요양보호사', '1년 11개월', 'miss']);
  assert.equal(B.build('s-flow', data, opts({ all: true })).rows.length, 2);
});

test('통합 현황: 기초평가는 반기마다, 상담일지는 달마다, 안내사항은 제공 여부를 보여 준다', () => {
  const N = globalThis.LTC.notes; let n = 0; const id = () => 'r' + (++n);
  let list = [];
  [{ type: 'fall', date: '2026-02-03', score: 12 }, { type: 'sore', date: '2026-08-03', score: 20 }, { type: 'need', date: '2026-02-03', areas: { '질병': '고혈압' } },
    { type: 'consult', date: '2026-03-10', text: '식사량 줄어듦', action: '죽으로 바꿈' }, { type: 'consult', date: '2026-03-20', text: '전화' }, { type: 'guide', date: '2026-01-05', kind: '수급자 안전관리 자료' }]
    .forEach((r) => { list = N.put(list, Object.assign({ clientId: 'c1' }, r), id).list; });
  const d = Object.assign({}, data, { notes: list });
  const a = B.build('c-assess', d, opts()).rows[0].cells;
  assert.deepEqual(a.map((c) => c.t), ['26.02.03', '미작성', '미작성', '26.08.03', '미작성', '미작성', '26.02.03']);
  assert.deepEqual([a[0].s, a[3].s, a[6].s], ['12점 고위험', '20점 낮음', '작성 1/9']);
  const c = B.build('c-consult', d, opts()).rows[0].cells;
  assert.deepEqual([c[0].t, c[2].t, c[2].s, c[12].t], ['미작성', '26.03.20', '외 1건', '1건']);
  const g = B.build('c-guide', d, opts()).rows[0].cells;
  assert.deepEqual(g.map((x) => x.t), ['26.01.05', '미작성', '안내 전']);
  // 엑셀로 다시 올려도 같은 기록은 넣지 않고, 새 기록은 수급자 전 과정 날짜를 맞춘다
  const cl = [{ id: 'c1', name: '강보리', no: 'L0000001234' }];
  const again = N.merge(list, N.rowsOf(list, cl, []), cl, [], id);
  assert.deepEqual([again.add, again.same], [0, 6]);
  const more = N.merge(list, N.template(), cl, [{ id: 's1', name: '윤새봄' }], id);
  assert.deepEqual([more.add, more.list.slice(-1)[0].result, more.list.slice(-1)[0].staffId, cl[0].flow.visit.date, cl[0].flow.assess.date], [2, '고위험', 's1', '2026-01-15', '2026-01-15']);
});

test('기본 이용 일정으로 그달 일정을 만들고, 등급이 바뀌면 이력을 남긴다', () => {
  const L = globalThis.LTC; let n = 0; const id = () => 'p' + (++n);
  const routine = [{ days: [1, 3], service: 'care', time: '09:00', code: '90', staffId: 's1' }];
  const first = L.schedule.fromRoutine(routine, 'c1', '2026-12', [], id);
  assert.deepEqual([first.length, first[0].date, first[0].time, first[0].code, first[0].staffId], [9, '2026-12-02', '09:00', '90', 's1']);
  assert.equal(L.schedule.fromRoutine(routine, 'c1', '2026-12', first, id).length, 0);
  const c = { grade: '3', copay: 'general', certTo: '' };
  assert.equal(L.clientFlow.track(c, { grade: '2', copay: 'general', certTo: '2028-01-01' }, TODAY), 1);
  assert.deepEqual(c.history, [{ at: TODAY, field: 'grade', label: '등급', from: '3', to: '2' }]);
});

test('직원 기록: 교육·건강검진을 넣으면 통합 현황과 직원 전 과정에 잡힌다', () => {
  const N = globalThis.LTC.notes; let n = 0; const id = () => 'q' + (++n);
  const staff = [{ id: 's1', name: '나들꽃', birth: '1970-03', join: '2025-01-02' }];
  const got = N.merge([], N.template('staff'), [], staff, id, 'staff');
  assert.deepEqual([got.add, got.unknown.length, got.list.map((r) => r.type).join(), staff[0].flow.train.date, staff[0].flow.health.date], [3, 0, 'edu,health,cert', '2026-03-10', '2026-05-02']);
  assert.equal(N.merge(got.list, N.rowsOf(got.list, [], staff, 'staff'), [], staff, id, 'staff').same, 3);
  const cells = B.build('s-notes', { clients: [], staff, months: {}, snotes: got.list }, opts()).rows[0].cells;
  assert.deepEqual(cells.map((c) => c.t), ['요양보호사', '26.05.02', '미작성']);
  const edu = B.build('s-edu', { clients: [], staff, months: {}, snotes: got.list }, opts()).rows[0].cells;
  assert.deepEqual([edu.length, edu[2].t, edu[5].t, edu[0].n.type], [12, '26.03.10', '미작성', 'edu']);
  assert.equal(B.build('s-edu2', { clients: [], staff, months: {}, snotes: got.list }, opts()).cols.map((c) => c.label).join(), '운영규정,급여제공지침,신규직원 교육,인지프로그램');
  assert.equal(N.clean({ clientId: 's1', type: 'edu', date: '2026-01-02', kind: '개인정보 보호' }).kind, '개인정보');
  assert.equal(N.certOf('', '수료증/장애인학대/나들꽃', staff, TODAY).kind, '장애인학대');
  { const sh = [{ rows: [[], ['', '', '', '요양보호사 보수교육 대상자 명단'], [], ['', '순번', '교육연도', '', '이수여부', '이수일', '', '면제가능여부', '', '성명', '', '', '생년월일'], ['', '1', '2026', '', 'Y', '2026-06-20', '', 'N', '', '나들꽃', '', '', ''], ['', '2', '2025', '', 'N', '', '', 'Y', '', '나들꽃', '', '', ''], ['', '3', '2026', '', 'N', '', '', 'N', '', '한도담', '', '', ''], ['', '4', '2026', '', 'Y', '2026-07-01', '', 'N', '', '없는사람', '', '', '']] }];
    const b1 = N.bosu(sh, staff, [], () => 'b' + Math.random()); assert.deepEqual([b1.add, b1.undone, b1.exempt, b1.unknown.length, b1.list[0].kind, b1.list[0].date], [1, 1, 1, 1, '보수교육', '2026-06-20']);
    assert.equal(N.bosu(sh, staff, b1.list, () => 'x').same, 1);
    assert.equal(b1.exempts.length, 1); { const sid = b1.exempts[0][1], bo = {}; bo['2026'] = {}; bo['2026'][sid] = 1; assert.equal(b1.exempts[0][0], '2025'); const tb = B.build('s-edu', { clients: [], staff, months: {}, snotes: [], bosu: bo }, opts()); assert.equal(tb.rows.find((r) => r.id === sid).cells[4].t, '면제 가능'); } assert.equal(N.bosu([{ rows: [['날짜', '종류']] }], staff, [], () => 'x'), null);
    assert.equal(N.certOf('요양보호사 보수교육 이수증 성명 나들꽃 개인정보 보호 포함 이수일 2026.06.20', '', staff, TODAY).kind, '보수교육'); }
  assert.equal(N.certOf('수 료 증 이 름: 나들꽃 위 사람은 2024.11.07. - 2024.11.09. 에 실시한 노인인권 교육과정을 수료하였으므로 2024년 11월 01일 한국기관장', '', staff, TODAY).date, '2024-11-01');
  assert.equal(N.certOf('성명 : 나들꽃 학습기간 : 2024년 11월 02일 ~ 2024년 11월 05일 자살 방지 교육 2024년 11월 06일 도지사', '', staff, TODAY).date, '2024-11-06');
  { const P = require('../assets/js/pdftext.js').pdfText, enc = (s) => new TextEncoder().encode(s).buffer; assert.equal(P.madeOn(enc('%PDF-1.4 /CreationDate (D:20260310120000+09)')), '2026-03-10'); assert.equal(P.madeOn(enc('xxExif 2026:05:02 10:11:12')), '2026-05-02'); assert.equal(P.madeOn(enc('nothing')), ''); }
});

test('회의록: 반기별 건수를 세고, 업무수행일지는 달마다 잡힌다', () => {
  const L = globalThis.LTC, M = L.meet;
  const a = M.clean({ id: 'm1', kind: 'case', date: '2026-03-02', clientId: 'c1', staffIds: ['s1', ''], topic: ' 낙상 ', apply: '반영' });
  assert.deepEqual([a.staffIds.length, a.topic, a.apply, M.clean({ kind: 'x', date: '2026-01-01' }), M.clean({ kind: 'staff', date: '' })], [1, '낙상', '반영', null, null]);
  assert.deepEqual(M.summary([a, M.clean({ kind: 'case', date: '2026-09-01' }), M.clean({ kind: 'board', date: '2026-09-01' }), M.clean({ kind: 'staff', date: '2025-09-01' })], 2026), { case: [1, 1], staff: 0, board: 1 });
  const got = L.notes.put([], { clientId: 'c1', type: 'duty', date: '2026-04-07', kind: '방문목욕', text: '확인' }, () => 'd1');
  const cells = B.build('c-duty', Object.assign({}, data, { notes: got.list }), opts()).rows[0].cells;
  assert.deepEqual([cells.length, cells[3].t, cells[2].t], [12, '26.04.07', '미작성']);
});

test('수료증: PDF 글자를 읽어 직원·과목·날짜를 찾는다', async () => {
  require('../assets/js/pdftext.js');
  const L = globalThis.LTC, hex = (s) => Array.from(s, (c) => c.charCodeAt(0).toString(16).padStart(4, '0')).join('');
  const words = '나들꽃노인권및학대예방교육수료증', codes = {}; Array.from(new Set(words)).forEach((ch, i) => { codes[ch] = (i + 1).toString(16).padStart(4, '0'); });
  const enc = (s) => '<' + Array.from(s, (c) => codes[c]).join('') + '>';
  const cmap = `beginbfchar\n${Object.keys(codes).map((ch) => `<${codes[ch]}> <${hex(ch)}>`).join('\n')}\nendbfchar`;
  const content = `BT /F1 12 Tf ${enc('수료증')} Tj ET BT [${enc('나')} -200 ${enc('들')} -200 ${enc('꽃')}] TJ ET BT ${enc('노인인권및학대예방교육')} Tj ET BT (2026. 3. 10.) Tj ET`;
  const pdf = `%PDF-1.4\n1 0 obj\n<< /Length ${cmap.length} >>\nstream\n${cmap}\nendstream\nendobj\n2 0 obj\n<< /Length ${content.length} >>\nstream\n${content}\nendstream\nendobj\n%%EOF`;
  const text = await L.pdfText.read(Uint8Array.from(pdf, (c) => c.charCodeAt(0)).buffer);
  const staff = [{ id: 's1', name: '나들꽃' }, { id: 's2', name: '윤새봄' }];
  assert.deepEqual(L.notes.certOf(text, 'scan001', staff, TODAY), { staffId: 's1', kind: '노인인권', date: '2026-03-10', by: 'text' });
  assert.deepEqual(L.notes.certOf('', '윤새봄_성희롱예방_2026-05-02', staff, TODAY), { staffId: 's2', kind: '직장 내 성희롱', date: '2026-05-02', by: 'name' });
  assert.equal(L.notes.certOf('', 'IMG_0001', staff, TODAY).staffId, '');
});

test('압축파일 안의 파일을 하나씩 꺼내고, 수료일 옆 날짜를 먼저 고른다', async () => {
  const L = globalThis.LTC, zlib = require('zlib'), enc = new TextEncoder();
  const entry = (name, data) => { const n = enc.encode(name), z = zlib.deflateRawSync(Buffer.from(data)); const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(0x800, 6); lh.writeUInt16LE(8, 8); lh.writeUInt32LE(z.length, 18); lh.writeUInt32LE(data.length, 22); lh.writeUInt16LE(n.length, 26); return { n, z, lh, data }; };
  const es = [entry('수료증/나들꽃_감염예방.pdf', '%PDF-1.4 x'), entry('수료증/', '')]; let off = 0; const parts = [], cds = [];
  es.forEach((e) => { const cd = Buffer.alloc(46); cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt16LE(0x800, 8); cd.writeUInt16LE(8, 10); cd.writeUInt32LE(e.z.length, 20); cd.writeUInt32LE(e.data.length, 24); cd.writeUInt16LE(e.n.length, 28); cd.writeUInt32LE(off, 42); cds.push(cd, Buffer.from(e.n)); parts.push(e.lh, Buffer.from(e.n), e.z); off += 30 + e.n.length + e.z.length; });
  const cdBuf = Buffer.concat(cds), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(es.length, 8); end.writeUInt16LE(es.length, 10); end.writeUInt32LE(cdBuf.length, 12); end.writeUInt32LE(off, 16);
  const list = await L.pdfText.zipList(new Blob([Buffer.concat(parts.concat(cdBuf, end))]));
  assert.deepEqual([list.length, list[0].name, Buffer.from(await list[0].bytes()).toString()], [1, '나들꽃_감염예방.pdf', '%PDF-1.4 x']);
  const got = L.notes.certOf('교육기간 2026.03.01 ~ 2026.03.31 수료일 : 2026년 3월 20일 나 들 꽃 자살 예방', '수료증/장애인학대/scan1', [{ id: 's1', name: '나들꽃' }], TODAY);
  assert.deepEqual([got.date, got.kind, got.staffId], ['2026-03-20', '자살예방', 's1']);
});

test('엑셀로 올린 기록이 이미 있는 것과 내용이 다르면 견주어 고르게 모은다', () => {
  const N = globalThis.LTC.notes, cl = [{ id: 'c1', name: '강보리', no: 'L0000001234' }]; let n = 0; const id = () => 'z' + (++n);
  const first = N.merge([], N.template(), cl, [], id);
  const rows = N.template(); rows[1][10] = '내용을 바꿈';
  const again = N.merge(first.list, rows, cl, [], id);
  assert.deepEqual([again.add, again.same, again.dups.length, again.dups[0].rec.text, again.dups[0].old.text.length > 0], [0, 1, 1, '내용을 바꿈', true]);
});

test('통합 현황: 조회 연도에 이용·근무한 사람만', () => {
  const B = require('../assets/js/board.js').board || globalThis.LTC.board;
  const data = { clients: [{ id: 'a', name: '가', flow: { service: { date: '2024-03-01' }, end: { date: '2025-02-10' } } }, { id: 'b', name: '나', flow: { service: { date: '2026-05-01' } } }, { id: 'c', name: '다' }],
    staff: [{ id: 's1', name: '라', join: '2023-01-02', leave: '2024-12-31' }, { id: 's2', name: '마', join: '2026-02-01' }], months: { '2024-06': { visits: [{ clientId: 'c', staffId: 's2' }] } } };
  const names = (id, ym) => B.build(id, data, { today: '2026-12-29', ym, byYear: true, weekly: [], copay: () => null }).rows.map((r) => r.name).join('');
  assert.equal(names('c-basic', '2024-12'), '가다'); assert.equal(names('c-basic', '2025-12'), '가'); assert.equal(names('c-basic', '2026-12'), '나다');
  assert.equal(names('s-basic', '2024-12'), '라마'); assert.equal(names('s-basic', '2025-12'), ''); assert.equal(names('s-basic', '2026-12'), '마');
});

test('법정 교육: 그 해 말일 전에 퇴사한 직원은 해당 없음', () => {
  const d = { clients: [], staff: [{ id: 'a', name: '가', join: '2024-01-02', leave: '2026-12-31' }, { id: 'b', name: '나', join: '2024-01-02' }], snotes: [] };
  const rows = globalThis.LTC.board.build('s-edu', d, { today: '2026-12-29', ym: '2026-12', byYear: true, weekly: [], copay: () => null }).rows;
  assert.ok(rows[0].cells.every((c) => c.k === 'na')); assert.ok(rows[1].cells.every((c) => c.k === 'miss'));
});
test('모니터링 자가진단: 결과 판정', () => {
  require('../assets/js/selfcheck.js'); const S = globalThis.LTC.selfcheck, all = (v) => Object.fromEntries(S.ITEMS.map((it) => [it.n, v]));
  assert.equal(S.addMonth('2026-02'), '2025-12');
  assert.equal(S.judge(all('Y')).ok, true); assert.equal(S.judge({}).done, false);
  const a = all('Y'); a[4] = 'N'; delete a[5]; assert.deepEqual([S.judge(a).done, S.judge(a).ok], [true, true]);
  const b = all('Y'); b[7] = 'N'; assert.deepEqual([S.judge(b).ok, S.judge(b).failed], [false, [7]]);
  const c = all('Y'); [6, 8, 11, 12, 13, 14].forEach((n) => { c[n] = 'N'; }); assert.equal(S.judge(c).ratio, 57); assert.equal(S.judge(c).ok, false);
  assert.equal(S.statusOf({ ans: all('Y'), reg: '2026-02-10' }), 'ok');
});

test('보수교육: 홀수년에는 홀수년생, 짝수년에는 짝수년생만 대상', () => {
  const d = { clients: [], staff: [{ id: 'a', name: '가', join: '2024-01-02', birth: '1961-03' }, { id: 'b', name: '나', join: '2024-01-02', birth: '1962-05' }], snotes: [] };
  const at = (ym) => { const t = globalThis.LTC.board.build('s-edu', d, { today: '2027-12-29', ym, byYear: true, weekly: [], copay: () => null }), i = t.cols.findIndex((c) => c.label === '보수교육'); return t.rows.map((r) => r.cells[i].t); };
  assert.deepEqual(at('2026-12'), ['대상 아님', '미작성']); assert.deepEqual(at('2027-12'), ['미작성', '대상 아님']);
});

test('예산·결산 연간 일정', () => {
  require('../assets/js/budget.js'); const S = globalThis.LTC.budget.schedule('2027', { '2026:settle': '2027-03-10' }, '2026-12-29');
  assert.deepEqual(S.map((r) => r.due), ['2026-12-27', '2027-01-16', '2027-03-31', '2027-03-30', '2027-12-27', '2027-08-15']);
  assert.deepEqual(S.map((r) => r.state), ['err', 'warn', 'ok', 'gray', 'gray', 'gray']);
  assert.equal(globalThis.LTC.budget.schedule('2027', { '2026:settle': '2027-03-10', '2027:plan': '2026-12-20' }, '2027-04-29').length, 5); assert.match(S[5].how, /^예산서를/);
});

test('서류 대장: 다른 기록으로 확인되는 서류는 갖춘 것으로', () => {
  const D = globalThis.LTC.docs, c = { id: 'c1', name: '가', certFrom: '2026-01-01', certTo: '2027-12-31' }, data = { notes: [{ clientId: 'c1', type: 'need', date: '2026-03-02' }], formDocs: [] };
  const r = D.rows(c, 'client', '2026-12-29', D.link(c, 'client', data));
  assert.deepEqual(r.list.filter((x) => x.state === 'ok').map((x) => x.name).sort(), ['욕구사정 평가서', '장기요양인정서']);
  assert.equal(r.list.filter((x) => x.state === 'miss').length, 4); assert.equal(D.rows(c, 'client', '2026-12-29').list.filter((x) => x.state === 'miss').length, 6);
});

test('달력: 한 달의 일 모으기', () => {
  require('../assets/js/calendar.js'); const d = { org: { payday: '다음 달 10일' }, clients: [{ id: 'c', name: '가', certTo: '2027-01-20' }], staff: [{ id: 's', name: '나', join: '2027-01-04' }], meetings: [{ kind: 'staff', date: '2027-01-15' }],
    snotes: [{ clientId: 's', type: 'edu', kind: '노인인권', date: '2027-01-08' }, { clientId: 's', type: 'edu', kind: '노인인권', date: '2027-01-08' }], calendar: [{ id: 'm', date: '2027-01-08', text: '메모' }, { id: 'x', date: '2027-02-01', text: '다른 달' }] };
  const ev = globalThis.LTC.calendar.events(d, '2027-01', '2027-01-05').map((e) => `${e.date.slice(8)} ${e.text}`);
  ['04 입사: 나', '08 교육: 노인인권 (2명)', '08 메모', '10 급여일', '15 직원 회의', '16 2027년 예산 공고', '20 인정 만료: 가', '31 모니터링 자가진단 등록'].forEach((x) => assert.ok(ev.includes(x), x));
  assert.ok(!ev.some((x) => x.includes('다른 달')));
});

test('전체 현황: 상태와 먼저 할 일을 급한 순서로 낸다', () => {
  assert.deepEqual(data.clients.map((c) => B.stageOf(c, data)), ['이용 중', '종결']);
  assert.equal(B.stageOf({ id: 'x', flow: { consult: { date: '2026-12-01' } } }, data), '초기상담');
  assert.equal(B.stageOf({ id: 'x', flow: { consult: { date: '2026-12-01' }, contract: { date: '2026-12-02' } } }, data), '시작 준비');
  assert.equal(B.stageOf({ id: 'x' }, data), '이용 중');                                      // 단계 날짜가 없으면 이미 이용 중으로 본다
  assert.deepEqual(['2026-12-28', '2026-12-29', '2027-01-05', '2027-01-06', ''].map((d) => B.urgent(d, TODAY)), ['over', 'soon', 'soon', 'todo', 'todo']);
  const w = B.workOf(data.clients[0], data, opts());
  assert.equal(w.stage, '이용 중');
  assert.deepEqual([w.all[0].u, B.tagOf(w.all[0], TODAY)], ['over', '기한 지남']);
  const rank = { over: 0, soon: 1, todo: 2 }; w.all.forEach((x, i) => { if (i) assert.ok(rank[w.all[i - 1].u] <= rank[x.u]); });
  assert.deepEqual(w.by.pay.list.map((x) => [x.v, x.text]), [['미납', '11월분 본인부담금 600원 받기']]);
  assert.ok(w.all.some((x) => x.text === '기록 없는 방문 1건 쓰기'));
  assert.ok(!w.all.some((x) => x.text.includes('12.7~12.13')));                                 // 쓴 주는 할 일에 없다
  assert.deepEqual(B.workOf(data.clients[1], data, opts()).all, []);                          // 종결한 분은 남은 돈 말고는 할 일이 없다
  const h = B.build('c-home', data, opts({ all: true }));
  assert.deepEqual([h.cols.length, h.rows.length, h.rows[0].cells.length], [7, 2, 7]);
});
test('급여제공계획·결과평가·사례관리·종결 표', () => {
  const N = globalThis.LTC.notes, d = Object.assign({}, data, { notes: N.put([], { clientId: 'c1', type: 'plan', date: '2026-12-05', kind: '방문요양', staffId: 's1', told: '2026-12-06', sent: '엉뚱' }, () => 'n1').list, meetings: [{ id: 'm1', kind: 'case', clientId: 'c1', date: '2026-05-14', by: 's1', staffIds: [], apply: '일정을 바꿈' }] });
  assert.deepEqual([d.notes[0].told, d.notes[0].sent], ['2026-12-06', undefined]);               // 날짜가 아닌 값은 버린다
  const p = B.build('c-plan', d, opts()), at = (l) => p.rows[0].cells[p.cols.findIndex((c) => c.label === l)];
  assert.deepEqual([at('계획서 (방문요양)').k, at('설명').t, at('서명').t, at('요양보호사 숙지').t, at('공단 통보').t], ['ok', '26.12.06', '26.12.06', '확인 전', '통보']);
  assert.equal(at('계획서 (방문목욕)').k, 'na');                                               // 방문목욕을 쓰지 않는 분
  assert.deepEqual(B.build('c-review', d, opts()).rows[0].cells.map((c) => c.k), ['na', 'miss', 'na', 'warn']); // 상반기에 급여를 시작한 분은 하반기부터
  assert.deepEqual(B.build('c-case', d, opts()).rows[0].cells.slice(3).map((c) => c.t), ['26.05.14', '반영함', '미작성']);
  const e = B.build('c-end', d, opts());
  assert.deepEqual(e.rows.map((r) => [r.name, r.cells[0].t]), [['나들꽃', '25.01.05 ~ 26.03.01']]);
  assert.equal(B.build('c-end', d, opts({ ym: '2025-12' })).rows.length, 0);
});
test('직원 할 일: 단계, 분기 상담, 홀·짝수년생 보수교육, 새 직원 교육 기한', () => {
  const Q = B.quarters('2026'), care = { id: 'a', name: '가온', job: 'caregiver', join: '2026-05-10', birth: '1970-01' };
  assert.deepEqual(['2027-01-04', '2026-01-02'].map((j) => B.staffStage({ join: j }, TODAY)), ['입사 준비', '근무 중']);
  assert.equal(B.staffStage({ join: '2024-01-02', leave: '2026-02-01' }, TODAY), '퇴사');
  assert.deepEqual(Q.map((q) => B.talkDue(care, q, TODAY)), [false, false, true, true]);        // 입사한 다음 분기부터
  assert.deepEqual(Q.map((q) => B.talkDue(Object.assign({}, care, { job: 'social' }), q, TODAY)), [false, false, false, false]);
  assert.deepEqual([B.bosuDue(care, '2026', {}), B.bosuDue(care, '2027', {}), B.bosuDue(care, '2026', { bosu: { 2026: { a: true } } })], [true, false, false]);
  const w = B.staffWork(data.staff[0], data, opts()), talk = w.by.talk.list;
  assert.equal(w.stage, '근무 중');
  assert.deepEqual([talk.length, talk[0].u, talk[3].u], [4, 'over', 'soon']);
  const N = globalThis.LTC.notes, done = Object.assign({}, data, { snotes: [{ id: 't1', clientId: 's1', type: 'talk', date: '2026-11-03' }] });
  assert.equal(B.staffWork(data.staff[0], done, opts()).by.talk.list.length, 3);                 // 쓴 분기는 빠진다
  const fresh = B.staffWork({ id: 'n', name: '새별', job: 'caregiver', join: '2026-12-28', birth: '1971-01' }, data, opts());
  assert.equal(fresh.by.talk.list.length, 0);
  assert.ok(fresh.by.edu.list.some((x) => x.text.includes('신규직원 교육') && x.by === '2027-01-03'));  // 입사일부터 7일 안
  assert.ok(N);
  ['s-home', 's-docs', 's-health', 's-talk', 's-griev', 's-out'].forEach((g) => { const t = B.build(g, data, opts({ all: true })); assert.equal(t.rows.length, 2, g); t.rows.forEach((r) => assert.equal(r.cells.length, t.cols.length, g)); });
});

test('재입사: 6개월 안이면 근속기간을 쉰 기간만 빼고 이어서 센다', () => {
  const R = globalThis.LTC.staffFlow.rehire, M = globalThis.LTC.serviceMonths, s = { job: 'caregiver', join: '2025-01-01', leave: '2026-03-31', longevityFrom: '' };
  const x = R(s, '2026-07-01'); assert.deepEqual([x.months, x.from], [15, '2025-04-01']); assert.equal(M({ join: '2026-07-01', longevityFrom: x.from }, '2026-07'), 16);
  const y = R(Object.assign({}, s, { join: '2025-01-10', leave: '2026-03-20' }), '2026-07-15'); assert.equal(y.months, 13); assert.equal(M({ join: '2026-07-15', longevityFrom: y.from }, '2026-07'), 13); assert.equal(M({ join: '2026-07-15', longevityFrom: y.from }, '2026-08'), 14);
  assert.equal(R(s, '2026-09-30').months, 15); assert.deepEqual(R(s, '2026-10-01'), { from: '', months: 0, maybe: true }); assert.equal(R(s, '2027-04-01').maybe, false); assert.equal(R(Object.assign({}, s, { job: 'social' }), '2026-10-01').maybe, false);
  assert.deepEqual(R(s, '2026-03-31'), { from: '', months: 0, maybe: false }); assert.equal(R(Object.assign({}, s, { join: '' }), '2026-05-01').from, ''); assert.equal(R(Object.assign({}, s, { leave: '2025-08-31' }), '2026-02-28').months, 8);
});
test('급여를 시작한 반기에는 결과평가를 알리지 않는다', () => {
  const at = (date) => globalThis.LTC.board.workOf({ id: 'z', name: '가', grade: '3', copay: 'general', flow: { contract: { date }, service: { date } } }, { notes: [], months: {} }, { today: '2026-12-10' }).by.assess.list.map((t) => t.text).filter((t) => /결과평가/.test(t));
  assert.deepEqual(at('2026-07-01'), []); assert.deepEqual(at('2026-06-30'), ['하반기 결과평가 쓰기']); assert.deepEqual(at('2025-12-31'), ['상반기 결과평가 쓰기', '하반기 결과평가 쓰기']);
});

test('시설장과 사회복지사는 출생연도와 관계없이 해마다 보수교육 1회', () => {
  for (const job of ['director', 'social']) {
    const s = { id:'a', name:'직원', job, birth:'1971-01', join:'2026-11-01' };
    const d = { clients:[], staff:[s], months:{}, snotes:[] };
    const tasks = today => B.staffWork(s, d, opts({today})).by.edu.list.filter(x => x.text === '보수교육 이수 쓰기');
    const status = () => {
      const view = B.build('s-edu', d, opts({byYear:true}));
      return view.rows[0].cells[view.cols.findIndex(c => c.label === '보수교육')];
    };
    assert.equal(tasks(TODAY).length, 1);
    assert.equal(status().t, '미작성');
    d.snotes.push({id:'r', clientId:s.id, type:'edu', kind:'보수교육', date:'2026-11-20'});
    assert.equal(tasks(TODAY).length, 0);
    assert.equal(status().k, 'ok');
    assert.equal(tasks('2027-01-01').length, 1);
    assert.equal(B.bosuDue({...s,birth:''}, '2027', d), true);
    assert.equal(B.bosuDue(s, '2027', {bosu:{2027:{a:true}}}), false);
  }
});

test('유효한 가족요양 회당 계약이 있으면 급여계약 정하기를 표시하지 않는다', () => {
  const c = {target:'family', code:'90', payType:'visit', perVisit:32010, hourly:0, monthly:0, from:'2026-01', to:'2026-12'};
  const todo = change => B.staffWork({...data.staff[0], contracts:[{target:'base',payType:'hourly',hourly:0},{...c,...change}]}, data, opts()).by.pay.list.some(x => x.text === '급여계약 정하기');
  assert.equal(todo({}), false);
  assert.equal(todo({perVisit:0}), true);
  assert.equal(todo({to:'2026-11'}), true);
  assert.equal(todo({from:'2027-01'}), true);
  assert.equal(todo({payType:'hourly',hourly:13500}), false);
  assert.equal(todo({payType:'monthly',monthly:2000000}), false);
});
