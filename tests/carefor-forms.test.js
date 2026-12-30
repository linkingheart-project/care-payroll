'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
['tax-table', 'rates', 'engine', 'care-notes', 'form-kit', 'form-specs', 'carefor-forms'].forEach((f) => require(path.join(__dirname, '../assets/js', f + '.js')));
const L = globalThis.LTC, F = L.careforForms;
let n = 0; const id = () => 'f' + (n += 1);
const CL = [{ id: 'c1', name: '강보리', no: 'L1234567890' }], ST = [{ id: 's1', name: '윤새봄' }, { id: 's2', name: '한도담' }];
const HEAD = (t) => [[t], [], ['가상센터'], [], ['수급자', '', '강보리', '', '생년월일(성별)', '1940.01.01 (여)'], ['인정번호', '', 'L1234567890', '', '등급', '3등급']];

test('고른 보기만 남긴다', () => {
  assert.equal(F.picked('● 양호 ○ 청결불량 ○ 기타 ( )'), '양호');
  assert.equal(F.picked('■ 당뇨 □ 고혈압 ■ 기타 ( 갑상선 )'), '당뇨, 기타 ( 갑상선 )');
  assert.equal(F.picked('그냥 글'), '그냥 글');
});

test('낙상위험도 서식에서 합계와 항목 점수를 읽는다', () => {
  const rows = HEAD('낙상위험도').concat([['작성일', '', '2026.03.10'], [], ['구 분', '4점', '3점', '2점', '점수'], ['연령', '', '80세 이상', '', '3'], ['배변', '실금', '', '', '4'], ['합계점수', '', '', '', '7'], ['※ 해석'], ['비고', '밤에 화장실 갈 때 주의'], ['작성자명 :', '', '한도담', '(서명)']]);
  const it = F.readSheet(rows);
  assert.equal(it.kind, 'fall'); assert.equal(it.rec.date, '2026-03-10'); assert.equal(it.rec.score, 7); assert.equal(it.writer, '한도담');
  assert.match(it.rec.text, /연령 3점, 배변 4점\n밤에/);
});

test('욕구사정 평가지를 영역별로 나눠 읽고, 날짜만 있던 기록에 내용을 채운다', () => {
  const rows = HEAD('욕구사정 평가지(연 1회)').concat([['키/체중', '', '150cm', '', '작성일', '2026.03.12', '작성자', '한도담'], [],
    ['1. 영양상태'], ['구분', '', '', '', '', '확인'], ['영양', '', '영양상태', '', '', '● 양호 ○ 부족'], ['', '', '식사형태', '', '', '■ 일반식 □ 죽식'], ['판단근거(영양)', '', '', '', '', '잘 드심'],
    ['4. 신체상태(일상생활 동작 수행능력)'], ['구분', '', '', '', '', '확인'], ['세수하기', '', '', '', '', '○ 완전자립 ● 부분도움 ○ 완전도움'],
    ['5. 인지상태'], ['인지영역', '지남력', '총점'], ['점수', '3 / 5', '20 / 30'], ['1', '망상 ( 의심 )', '', '', '', '■'], ['2', '환각 ( 헛것 )', '', '', '', '□'],
    ['10. 총평'], ['구분', '', '', '', '', '확인'], ['총평', '', '', '', '', '전반적으로 안정적임']]);
  const it = F.readSheet(rows), a = it.rec.areas;
  assert.equal(it.kind, 'need'); assert.equal(a['영양 상태'], '영양상태: 양호\n식사형태: 일반식\n판단근거: 잘 드심');
  assert.equal(a['신체 상태'], '세수하기: 부분도움'); assert.equal(a['인지 상태'], '지남력 3 / 5, 총점 20 / 30\n망상'); assert.equal(a['총평'], '전반적으로 안정적임');
  const old = L.notes.put([], { type: 'need', clientId: 'c1', date: '2026-03-12', text: '케어포에서 옮김 (내용은 케어포 원본)' }, id).list;
  const r = F.apply(old, [it], CL, ST, id, false);
  assert.equal(r.fill, 1); assert.equal(r.list.length, 1); assert.equal(r.list[0].staffId, 's2'); assert.equal(r.list[0].areas['총평'], '전반적으로 안정적임');
  assert.equal(F.apply(r.list, [it], CL, ST, id, false).dup, 1);
  const diff = Object.assign({}, it, { rec: Object.assign({}, it.rec, { areas: Object.assign({}, it.rec.areas, { '총평': '상태가 나빠짐' }), file: { path: 'carefor/n.xls', name: 'n.xls', size: 1 } }) });
  const q = F.apply(r.list, [diff], CL, ST, id, false, true);
  assert.equal(q.pairs.length, 1); assert.equal(q.dup, 0); assert.equal(F.apply(r.list, [it], CL, ST, id, false, true).pairs.length, 0);
  assert.equal(F.choose(q.list, q.pairs[0], 'new').list[0].areas['총평'], '상태가 나빠짐');
  const keep = F.choose(q.list, q.pairs[0], 'old').list[0]; assert.equal(keep.areas['총평'], '전반적으로 안정적임'); assert.equal(keep.file.path, 'carefor/n.xls');
  const withFile = Object.assign({}, it, { rec: Object.assign({}, it.rec, { file: { path: 'carefor/abc.xls', name: '욕구사정.xls', size: 10 } }) });
  const k = F.apply(r.list, [withFile], CL, ST, id, false);
  assert.equal(k.filed, 1); assert.equal(k.list[0].file.path, 'carefor/abc.xls'); assert.equal(k.list[0].areas['총평'], '전반적으로 안정적임');
});

test('인지선별검사, 결과평가, 급여제공계획을 읽는다', () => {
  const cog = F.readSheet(HEAD('인지선별검사 (CIST)').concat([['검사일자', '', '2026년 03월 11일 수요일'], ['결과요약표'], ['인지영역', '지남력', '총점'], ['점수', '3 / 5', '13 / 30'], ['판정', '□ 정상', '■ 인지저하 의심'], ['비고', '재검 필요']]));
  assert.equal(cog.rec.date, '2026-03-11'); assert.equal(cog.rec.score, 13); assert.equal(cog.rec.result, '저하의심');
  const rv = F.readSheet(HEAD('급여제공 결과평가').concat([['급여구분', '방문요양'], ['작성일', '2026.05.15', '', '작성자명', '한도담'], ['총평 (종합소견)', '목표를 대체로 이룸']]));
  assert.equal(rv.kind, 'review'); assert.equal(rv.rec.text, '목표를 대체로 이룸');
  const plan = F.readSheet([['■ 노인장기요양보험법 시행규칙 [별지 제11호의3서식]'], ['급여제공 계획 수립, 통보, 제공 및 기록 (방문요양,방문목욕,방문간호)'], [],
    ['①수급자', '성명', '강보리', '생년월일', '1940.01.01'], ['', '장기요양등급', '3등급', '장기요양인정번호', 'L1234567890'],
    ['④ 급여제공 계획작성', '장기요양 급여종류', '장기요양급여 계약일', '장기요양급여 제공계획서 적용기간', '작성일', '통보일'], ['', '방문요양', '2026.01.01', '2026.01.01~2026.12.31', '2026.01.02'],
    ['⑤급여제공계획내용'], ['목표', '방문요양', '안전한 일상 유지'], ['급여종류', '장기요양 필요영역', '장기요양 세부목표', '장기요양 필요내용', '세부 제공내용', '횟수', '시간 (분)', '작성자'],
    ['방문요양', '신체활동지원', '청결 유지', '세면 도움', '세수 돕기', '일 1회', '10', '한도담'], ['', '', '', '몸씻기 도움', '물 뿌리기', '필요시', '30', '한도담'],
    ['종합의견', '낙상 주의'], ['', '총괄확인자', '한도담']]);
  assert.equal(plan.kind, 'plan'); assert.equal(plan.rec.date, '2026-01-02'); assert.equal(plan.rec.to, '2026.01.01~2026.12.31'); assert.equal(plan.rec.action, '낙상 주의');
  assert.equal(plan.rec.text, '목표: 안전한 일상 유지\n[신체활동지원]\n· 세부목표: 청결 유지\n  - 세면 도움: 세수 돕기 (일 1회, 10분)\n  - 몸씻기 도움: 물 뿌리기 (필요시, 30분)');
  const r = F.apply([], [cog, rv, plan], CL, ST, id, false);
  assert.equal(r.add, 3); assert.equal(r.list.find((x) => x.type === 'plan').kind, '방문요양');
  const c = { id: 'c1' }; L.notes.touchFlow(c, r.list.find((x) => x.type === 'plan')); assert.equal(c.flow.plan.date, '2026-01-02');
});

test('수급자 상담과 요양보호사 상담일지를 읽는다', () => {
  const cs = F.readSheet(HEAD('급여제공 변경시 14일 이내 수급자(보호자)와 상담실시').concat([['상담종류', '', '방문요양'], ['상담일시', '', '2026.04.02(목)  10:00 ~ 10:20', '상담구분', '기타 (직원 인계인수)'], ['상담대상자명 (관계)', '', '김보호(자녀)', '상담방법', '전화통화'], ['상담직원명', '', '한도담'], ['상담내용', '', '직원 변경 안내'], ['조치내용', '', '일정 조정']]));
  assert.equal(cs.kind, 'consult'); assert.deepEqual([cs.rec.date, cs.rec.kind, cs.rec.method, cs.rec.to, cs.rec.action], ['2026-04-02', '직원변경 상담', '전화', '김보호(자녀)', '일정 조정']); assert.equal(Object.values(cs.rec.form).join('|'), '자녀|10:00~10:20');
  assert.match(cs.rec.text, /^상담구분: 기타 \(직원 인계인수\) · 10:00~10:20\n직원 변경 안내$/);
  const tk = F.readSheet([['요양보호사 상담일지'], [], ['가상센터'], [], ['상담일시', '2026.01.14(수) 14:00 ~ 14:30'], ['상담대상자명', '윤새봄', '상담방법', '대면상담'], ['상담내용', '업무 어려움 없음'], ['조치대상 여부', '조치대상 아님']]);
  assert.equal(tk.kind, 'talk');
  const r = F.apply([], [tk], ST, ST, id, false);
  assert.equal(r.add, 1); assert.equal(r.list[0].clientId, 's1'); assert.equal(r.list[0].action, '조치대상 아님');
});
test('청구자료에서 급여 종류와 담당 직원을 찾는다: 고른 달에 없으면 가장 가까운 앞 달', () => {
  require('../assets/js/client-flow.js');
  const months = { '2026-10': { visits: [{ clientId: 'c1', staffId: 's1', service: 'family', code: '60', count: 20 }] },
    '2026-11': { visits: [{ clientId: 'c1', staffId: 's1', service: 'family', code: '90', count: 25 }, { clientId: 'c1', staffId: 's1', service: 'family', code: '60', count: 2 }, { clientId: 'c1', staffId: 's2', service: 'bath', code: 'car', count: 4 }, { clientId: 'c2', staffId: 's3', service: 'care', code: '180', count: 20 }] }, '2026-12': { visits: [] } };
  const a = globalThis.LTC.clientFlow.svcInfo('c1', months, '2026-12');
  assert.equal(a.ym, '2026-11'); assert.deepEqual(a.items.map((g) => [g.service, g.code, g.staffIds.join()]), [['family', '90', 's1'], ['bath', 'car', 's2']]);
  assert.equal(globalThis.LTC.clientFlow.svcInfo('c1', months, '2026-10').items[0].code, '60');
  assert.equal(globalThis.LTC.clientFlow.svcInfo('c9', months, '2026-12'), null);
});
test('본인부담 구분이 바뀐 이력: 적용일로 남기고 달마다 그달 값으로 계산한다', () => {
  const CF = globalThis.LTC.clientFlow, L = globalThis.LTC;
  const c = { id: 'c1', name: '강보리', grade: '3', copay: 'general' };
  assert.equal(CF.logTerms(c, 'copay', [{ at: '2026-07-01', to: 'cut40' }], '2026-12-29', '직접'), 1);
  assert.equal(c.copay, 'cut40'); assert.equal(c.history[0].from, 'general');
  assert.equal(L.clientAsOf(c, '2026-06').copay, 'general'); assert.equal(L.clientAsOf(c, '2026-07').copay, 'cut40'); assert.equal(L.clientAsOf(c, '2026-12'), c);
  assert.equal(CF.logTerms(c, 'copay', [{ at: '2026-10-01', to: 'cut40' }], '2026-12-29'), 0); // 같은 값은 변경이 아니다
  CF.logTerms(c, 'copay', [{ at: '2026-11-01', to: 'cut60' }], '2026-12-29');
  assert.deepEqual(c.history.map((h) => [h.at, h.from, h.to]), [['2026-07-01', 'general', 'cut40'], ['2026-11-01', 'cut40', 'cut60']]);
  assert.equal(L.clientAsOf(c, '2026-10').copay, 'cut40'); assert.equal(c.copay, 'cut60');
  const d = { id: 'c2', grade: '', copay: '' }; CF.logTerms(d, 'grade', [{ at: '2025-03-01', to: '4' }, { at: '2026-03-01', to: '3' }], '2026-12-29', '공단 자료', true);
  assert.equal(d.grade, '3'); assert.equal(L.clientAsOf(d, '2025-12').grade, '4'); assert.equal(L.clientAsOf(d, '2024-12').grade, '4');
  assert.equal(CF.copayKindOf(54000, 600000, L.COPAY), 'cut40'); assert.equal(CF.copayKindOf(90000, 600000, L.COPAY), 'general'); assert.equal(CF.copayKindOf(70000, 600000, L.COPAY), '');
  const data = { clients: [{ id: 'c3', grade: '3', copay: 'general' }], months: { '2026-09': { copay: { fixed: { c3: 90000 } } }, '2026-10': { copay: { fixed: { c3: 54000 } } } } };
  assert.equal(CF.scanCopay(data, () => [{ client: { id: 'c3' }, home: 600000, over: 0 }], '2026-12-29', L.COPAY), 1);
  assert.equal(data.clients[0].copay, 'cut40'); assert.equal(L.clientAsOf(data.clients[0], '2026-09').copay, 'general');
  assert.equal(CF.scanCopay(data, () => { throw new Error('다시 훑지 않는다'); }, '2026-12-29', L.COPAY), 0);
});
test('공단 서식 입력 틀: 체크·적은 값을 읽는 글로 만들고, 빨간 별표가 빈 줄을 찾는다', () => {
  const K = globalThis.LTC.formKit, SP = K.SPECS.need, form = {};
  assert.equal(K.tick(SP, form, /뇌신경계|내분비/, '당뇨'), true); assert.equal(K.tick(SP, form, /기타 질환/, '기타', '허리 통증'), true); assert.equal(K.tick(SP, form, /부양부담/, '가끔 부담됨'), true); assert.equal(K.tick(SP, form, /동거인/, '없는 보기'), false);
  form[K.keyOf(SP, /종합의견/)] = '안정적임';
  const a = K.areasOf(SP, form);
  assert.match(a['질병'], /내분비·대사: 당뇨/); assert.match(a['질병'], /기타 질환: 기타 \(허리 통증\)/); assert.match(a['가족 및 환경'], /부양부담: 가끔 부담됨/); assert.equal(a['총평'], '안정적임');
  assert.ok(K.missing(SP, form).length >= 8); assert.ok(!K.missing(SP, form).some((x) => /종합의견/.test(x)));
  const keys = K.rowsOf(SP).filter((r) => r.key).map((r) => r.key); assert.equal(new Set(keys).size, keys.length);
  assert.match(K.render(SP, form), /value="허리 통증"/);
});
test('보호자 관계 글자를 목록 항목으로 맞추고 가족요양 확인을 채운다', () => {
  const F = globalThis.LTC.clientFlow;
  assert.equal(F.relOf('가족(자녀)'), '자녀'); assert.equal(F.relOf('큰딸'), '자녀'); assert.equal(F.relOf('며느리'), '며느리·사위'); assert.equal(F.relOf('처'), '배우자'); assert.equal(F.relOf('외손녀'), '손자녀'); assert.equal(F.relOf('알 수 없음'), '');
  const cs = [{ id: 'a', guardianRel: '가족(자녀)' }, { id: 'b', guardianRel: '지인', fam: { type: '90', rel: '배우자', why: ['spouse65'], check: [], seeded: true } }];
  assert.equal(F.famFill(cs), 2);
  assert.equal(cs[0].guardianRel, '자녀'); assert.deepEqual(cs[0].fam.check, ['told', 'job']); assert.equal(cs[0].fam.rel, '자녀');
  assert.equal(cs[1].guardianRel, '친구·이웃'); assert.deepEqual(cs[1].fam.check, []); assert.equal(cs[1].fam.rel, '배우자');
  assert.equal(F.famFill(cs), 0);
  cs[0].guardianRel = '며느리'; assert.equal(F.famFill(cs), 1); assert.equal(cs[0].fam.rel, '며느리·사위');
});
test('낙상·욕창·인지: 항목별 점수의 합이 총점이 된다', () => {
  const K = globalThis.LTC.formKit;
  for (const k of ['fall', 'sore', 'cog']) { const keys = K.rowsOf(K.SPECS[k]).filter((r) => r.key).map((r) => r.key); assert.equal(new Set(keys).size, keys.length, k); }
  const SP = K.SPECS.sore, form = {}; K.rowsOf(SP).filter((r) => r.type === 'p').forEach((r) => { form[r.key] = r.pts[r.pts.length - 1][1]; });
  assert.equal(K.total(SP, form), 23); assert.equal(K.total(SP, {}), null);
  assert.match(K.scoreText(K.SPECS.fall, { [K.keyOf(K.SPECS.fall, /^연령$/)]: 3 }), /연령 3점/);
});
test('인지선별검사: 쓴 사람은 검사자 칸에서 읽고, 이름이 빠져 있던 기록은 다시 올리면 채운다', () => {
  const rows = (who) => HEAD('인지선별검사 (CIST)').concat([['검사일자', '', '2026년 03월 11일 수요일', '', '검사자', '', who], ['결과요약표'], ['인지영역', '지남력', '총점'], ['점수', '3 / 5', '13 / 30'], ['판정', '□ 정상', '■ 인지저하 의심']]);
  const it = F.readSheet(rows('한도담')); assert.equal(it.writer, '한도담');
  const first = F.apply([], [F.readSheet(rows(''))], CL, ST, id, false); assert.equal(first.list[0].staffId, '');
  const r = F.apply(first.list, [it], CL, ST, id, false, true);
  assert.deepEqual([r.list.length, r.list[0].staffId, r.named, r.dup, r.pairs.length], [1, 's2', 1, 0, 0]);
  assert.deepEqual([F.apply(r.list, [it], CL, ST, id, false).named, F.apply(r.list, [it], CL, ST, id, false).dup], [0, 1]);
});
