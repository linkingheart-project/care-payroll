'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
['tax-table', 'rates', 'engine', 'care-notes', 'form-kit', 'form-specs', 'carefor-duty', 'carefor-forms'].forEach((f) => require(path.join(__dirname, '../assets/js', f + '.js')));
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

/* 업무수행일지·직원변경 상담·내역 목록 (모두 가상) */
const DUTY24 = '장기요양급여 제공기준 및 급여비용 산정방법 등에 관한 세부사항 [별지 제24호의 서식]';
const at = (o) => { const r = []; Object.keys(o).forEach((k) => { r[Number(k)] = o[k]; }); return Array.from(r, (x) => x || ''); };
const dutyNew = (name, no, when, svc) => [[DUTY24], [], ['가정방문급여 급여관리 업무수행 일지'], [], ['가상센터'], [], ['1.기본정보'], at({ 0: '수급자', 3: name, 10: '생년월일 : 1940.01.01 (여)' }), at({ 10: `인정번호 : ${no}` }),
  at({ 0: '방문정보', 3: `방문일시 : ${when}`, 21: '■ 급여제공 중 방문 □ 급여제공 외 시간 방문' }), at({ 3: '방문장소 : ■ 수급자 자택 □ 기타 장소( )' }), at({ 0: '방문자', 3: '한도담', 11: '(서명)', 15: '시설장(관리책임자)', 22: '윤새봄' }), [], ['2. 욕구조사'],
  at({ 0: '가.보유질환', 3: '□ 없음' }), at({ 3: '■ 있음(당뇨, 기타(무릎 통증))' }), at({ 0: '나.영양상태', 3: '□ 양호' }), at({ 3: '■ 불량(식욕부진, 기타(적당))' }), at({ 0: '1) 보행상태', 3: '□ 자립보행 가능 □ 보행 불가', 13: '■ 보장구를 사용하여 자립보행 가능 □ 보장구를 사용하여 부축을 받아 보행 가능' }),
  at({ 0: '2) 신체기능', 3: '바닥에 앉은 상태에서 일어서기', 10: '□ 혼자수행 ■ 지시(준비) 도움' }), at({ 3: '누운 상태에서 몸 일으켜 앉기', 10: '■ 혼자수행 □ 지시(준비) 도움' }), at({ 0: '1) 식사하기', 8: '[1]', 15: '3) 양치질하기(틀니관리)', 26: '[3]' }), at({ 0: '1) 인지기능', 3: '□ 양호 ■ 기억력 저하([V]단기, [ ]장기) □ 판단력 저하' }),
  at({ 0: '심신상태 구분', 9: '유지', 12: '악화', 16: '호전', 18: '판단근거(구체적 변화 내용)' }), at({ 0: '가. 식사 및 영양상태', 9: '□', 12: '■', 16: '□', 18: '식사량이 줄었음' }), at({ 0: '나. 신체상태', 4: '가) 보행', 9: '■', 12: '□', 16: '□', 18: '전과 같음' }), ['사. 기타 및 종합의견'], ['전반적으로 안정적임'],
  ['4. 급여제공계획 및 내용 확인'], at({ 0: '급여종류', 2: '필요영역', 7: '필요내용', 16: '계획에 따른 급여제공 확인내용' }), at({ 16: '필요내용 제공여부' }), at({ 0: svc, 2: '신체활동', 7: '몸 씻기 도움', 16: '■ 제공 □ 미제공', 19: '잘 제공됨' }), at({ 0: '방문간호', 16: '□ 제공 □ 미제공' }),
  ['6. 수급자(보호자) 상담'], at({ 0: '상담자 성명 및 관계', 3: '가상딸 (자녀)' }), ['식사 준비를 더 부탁하심'], ['7. 향후계획 및 기타사항'], at({ 0: '수급자 욕구 확인', 3: '□ 서비스 욕구 변화 있음', 17: '■ 변화 없음' }), at({ 0: '급여제공계획 재작성 여부', 3: '■ 급여제공계획 유지 □ 욕구조사 재실시 및 급여제공계획서 재작성' }),
  at({ 0: '급여제공 관련', 3: '식사량을 살펴보고' }), at({ 0: '유의사항 및 세부계획', 3: '다음 방문 때 확인함' }), at({ 0: '수급자(보호자) 성명', 5: name, 13: '급여제공자 성명', 23: '윤새봄', 27: '(서명)' })];
const CL2 = CL.concat({ id: 'c2', name: '오나리', no: 'L2222222222' }, { id: 'c3', name: '차다온' }, { id: 'c4', name: '차다온' });

test('업무수행일지 새 서식: 사람·시각·서식 칸을 읽고 갈라진 줄도 잇는다', () => {
  const it = F.readSheet(dutyNew('강보리', 'L1234567890', '2026.03.10 10:00~10:40', '방문요양')), r = it.rec, SP = L.formKit.SPECS.duty, g = (re, sec) => r.form[L.formKit.keyOf(SP, re, sec)];
  assert.deepEqual([it.kind, it.name, it.no, it.writer, r.date, r.kind, r.to], ['duty', '강보리', 'L1234567890', '한도담', '2026-03-10', '방문요양', '10:00~10:40 · 윤새봄']);
  assert.equal(r.text, '전반적으로 안정적임\n영양상태 기타: 적당'); assert.equal(r.action, '식사량을 살펴보고\n다음 방문 때 확인함');
  assert.deepEqual([g(/^방문장소$/), g(/보유질환/), r.form[L.formKit.keyOf(SP, /보유질환/) + ':1'], g(/영양상태$/, 1), r.form[L.formKit.keyOf(SP, /영양상태$/, 1) + '>1']], [0, 1, '당뇨, 기타(무릎 통증)', 1, [0, 3]]);
  assert.deepEqual([g(/보행상태/), g(/바닥에/), g(/누운/), g(/식사하기/), g(/양치질/), g(/인지기능/, 1), r.form[L.formKit.keyOf(SP, /인지기능/, 1) + '>1']], [1, 1, 0, 1, 3, [1], [0]]);
  assert.deepEqual([g(/식사 및 영양/), r.form[L.formKit.keyOf(SP, /식사 및 영양/) + ':why'], g(/— 보행/)], [1, '식사량이 줄었음', 0]); assert.deepEqual(g(/확인$/, 3), [['방문요양', '신체활동', '몸 씻기 도움', '제공', '잘 제공됨', '']]);
  assert.equal(g(/^상담 내용$/), '상담자: 가상딸 (자녀)\n식사 준비를 더 부탁하심'); assert.deepEqual(g(/욕구 확인/), [1]); assert.equal(g(/재작성 여부/), 0);
});

test('한 파일에 섞인 여러 수급자를 사람별로 나눠 넣고, 같은 날 요양·목욕은 따로 둔다', () => {
  const its = [dutyNew('강보리', 'L1234567890', '2026.03.10 10:00~10:40', '방문요양'), dutyNew('강보리', 'L1234567890', '2026.03.10 14:00~14:40', '방문목욕'), dutyNew('오나리', 'L2222222222', '2026.03.10 11:00~11:40', '방문요양'), dutyNew('차다온', '', '2026.03.11 11:00~11:40', '방문요양')].map(F.readSheet);
  const r = F.apply([], its, CL2, ST, id, false, true); assert.deepEqual(r.list.map((x) => [x.clientId, x.kind]), [['c1', '방문요양'], ['c1', '방문목욕'], ['c2', '방문요양']]); assert.deepEqual(r.miss, ['차다온']);
  const again = F.apply(r.list, its, CL2, ST, id, false, true); assert.deepEqual([again.add, again.dup, again.pairs.length], [0, 3, 0]);
  const pick = F.apply(r.list, [Object.assign({}, its[3], { pick: 'c4' })], CL2, ST, id, false, true); assert.equal(pick.list[3].clientId, 'c4');
  const blank = [{ id: 'b', clientId: 'c1', type: 'duty', date: '2026-03-10', kind: '방문요양', staffId: '', text: '케어포에서 옮김 (내용은 케어포 원본)' }], q = F.apply(blank, its.slice(0, 2), CL2, ST, id, false, true); assert.deepEqual([q.fill, q.add, q.list.length], [1, 1, 2]);
  const twice = [its[0], F.readSheet(dutyNew('강보리', 'L1234567890', '2026.03.10 16:00~16:40', '방문요양'))], w = F.apply([], twice, CL2, ST, id, false, true); assert.equal(w.add, 2, '같은 날 두 번 방문은 두 건'); assert.equal(F.apply(w.list, twice, CL2, ST, id, false, true).dup, 2);
});

test('업무수행일지 옛 서식과 방문불가 서식', () => {
  const old = [[DUTY24], [], ['사회복지사 업무수행일지'], [], ['가상센터'], [], at({ 0: '수급자명', 2: '강보리', 4: '등급', 5: '3등급', 8: '수급자(보호자)', 11: '강보리' }), at({ 4: '인정번호', 5: 'L1234567890' }), [], at({ 0: '욕구사정', 1: '신체상태', 3: '보행이 불편함' }), at({ 1: '종 합', 3: '.' }),
    at({ 0: '급여제공', 1: '급여목표', 3: '낙상 예방' }), at({ 0: '계획', 3: '이어진 글' }), at({ 0: '급여제공계획', 1: '필요 급여내용', 3: '이동 도움' }), at({ 0: '보호자 상담', 3: '만족하심' }), at({ 0: '급여 및', 1: '확인내용', 3: '계획대로' }), at({ 0: '인지활동 프로그램 제공확인', 1: '조치사항', 3: '계속 살핌' }), at({ 1: '급여제공자', 3: '윤새봄', 6: '윤새봄' }),
    at({ 0: '요양보호사 방문일정', 3: '2024.05.02 ( 09:00 ~ 12:00 )' }), at({ 0: '방문장소', 3: '수급자 가정' }), at({ 0: '급여제공 중 방문여부', 3: '방문' }), at({ 0: '방문불가 사유', 3: '해당없음' }), at({ 0: '방문 일시', 3: '2024.05.02 ( 10:00 ~ 10:30 )', 9: '방문자', 10: '한도담', 12: '한도담' })];
  const it = F.readSheet(old), SP = L.formKit.SPECS.duty; assert.deepEqual([it.name, it.no, it.writer, it.rec.date, it.rec.to, it.rec.action], ['강보리', 'L1234567890', '한도담', '2024-05-02', '10:00~10:30 · 급여 09:00~12:00 윤새봄', '계속 살핌']);
  assert.equal(it.rec.text, '신체상태: 보행이 불편함\n급여목표: 낙상 예방\n이어진 글'); assert.equal(it.rec.form[L.formKit.keyOf(SP, /^상담 내용$/)], '만족하심'); assert.deepEqual(it.rec.form[L.formKit.keyOf(SP, /확인$/, 3)], [['방문요양', '', '이동 도움', '', '계획대로', '']]);
  const no = F.readSheet([[DUTY24], [], ['가정방문급여 급여관리 업무수행 일지'], [], ['가상센터'], [], ['1.기본정보'], ['수급자', '강보리'], ['', '', '', '', '인정번호 : L1234567890'], ['방문정보', '방문일시 : 2026.04.30'], ['방문불가 사유', '□ 사망 ■ 입원 □ 월 중 급여제공 종료 □ 기타( )'], ['', '내용 : 병원에 계심']]);
  assert.deepEqual([no.rec.date, no.rec.text], ['2026-04-30', '방문하지 못함: 입원\n병원에 계심']);
});

test('직원변경 상담일지, 그리고 내용 없는 내역 목록은 상담일지가 없는 날만', () => {
  const ch = F.readSheet([['직원변경 상담일지'], [], ['가상센터'], [], ['수급자', '강보리'], ['인정번호', 'L1234567890'], [], ['상담종류', '', '방문요양'], ['상담일시', '', '2026.02.06(금) 10:00 ~ 10:15', '', '', '', '', '상담구분', '', '기타'], ['상담대상자명 (관계)', '', '가상딸 (자녀)', '', '', '', '', '상담방법', '', '전화통화'], ['변경전직원', '', '윤새봄', '', '', '', '', '변경후직원', '', '한도담'], ['변경일', '', '2026.02.09'], ['상담직원명', '', '한도담'], ['상담내용', '', '직원이 바뀐다고 알려 드림'], ['조치내용', '', '인계함']]);
  assert.deepEqual([ch.kind, ch.rec.kind, ch.rec.method, ch.rec.date, ch.rec.action], ['consult', '직원변경 상담', '전화', '2026-02-06', '인계함']); assert.match(ch.rec.text, /바뀌기 전 직원: 윤새봄 · 바뀐 직원: 한도담 · 바뀐 날: 2026\.02\.09/);
  { const less = { kind: 'consult', name: '강보리', no: 'L1234567890', writer: '한도담', rec: { type: 'consult', date: '2026-02-06', kind: '직원변경 상담', method: '전화', to: '가상딸 (자녀)', text: '상담구분: 기타\n직원이 바뀐다고 알려 드림', action: '인계함' } }, one = F.apply([], [less], CL2, ST, id, false, true), two = F.apply(one.list, [ch], CL2, ST, id, false, true), back = F.apply(two.list, [less], CL2, ST, id, false, true);
    assert.deepEqual([two.list.length, two.fill, two.pairs.length], [1, 1, 0]); assert.match(two.list[0].text, /바뀐 직원: 한도담/); assert.deepEqual([back.dup, back.pairs.length], [1, 0]); const edited = one.list.map((x) => Object.assign({}, x, { text: x.text + '\n손으로 더 적음' })); assert.equal(F.apply(edited, [ch], CL2, ST, id, false, true).pairs.length, 1, '손으로 고친 기록은 묻는다'); }
  const rows = [['매월 방문상담 실시, 상담결과 반영(연 1회)'], ['조회기간 : 2026.01.01 ~ 2026.12.31 수급자명 : 강보리'], ['가상센터'], [], ['연번', '상담일시', '상담대상자', '', '', '상담종류', '상담직원'], ['1', '2026.02.06 10:00 ~ 10:15', '강보리', '', '', '방문', '한도담'], ['2', '2026.03.06 10:00 ~ 10:15', '강보리', '', '', '방문', '한도담']];
  assert.equal(L.careforDuty.kindOf(rows), 'list'); const l = L.careforDuty.readList(rows); assert.deepEqual(l.map((x) => [x.name, x.rec.date]), [['강보리', '2026-02-06'], ['강보리', '2026-03-06']]);
  const r = F.apply([], l.concat(ch), CL2, ST, id, false, true); assert.deepEqual([r.add, r.dup, r.list.map((x) => x.date)], [2, 1, ['2026-02-06', '2026-03-06']]); assert.equal(r.list[0].kind, '직원변경 상담');
});

const planOf = (title, kind, aim) => F.readSheet([['■ 별지'], [title], [], ['①수급자', '성명', '강보리', '생년월일', '1940.01.01'], ['', '장기요양등급', '3등급', '장기요양인정번호', 'L1234567890'],
  ['④ 급여제공 계획작성', '장기요양 급여종류', '장기요양급여 계약일', '장기요양급여 제공계획서 적용기간', '작성일', '통보일'], ['', kind, '2026.01.01', '2026.01.01~2026.12.31', '2026.01.02'],
  ['⑤급여제공계획내용'], ['목표', kind, aim], ['급여종류', '장기요양 필요영역', '장기요양 세부목표', '장기요양 필요내용', '세부 제공내용', '횟수', '시간 (분)', '작성자'],
  [kind, '신체활동지원', '청결 유지', '도움', '돕기', '일 1회', '10', '한도담'], ['종합의견', '의견'], ['', '총괄확인자', '한도담']]);
const MADE = '급여제공 계획 수립, 통보, 제공 및 기록 (방문요양,방문목욕,방문간호)', AGAIN = '급여제공 결과평가를 반영한 급여제공계획 재작성(30일 이내)';

test('같은 날 쓴 요양 계획과 목욕 계획은 따로 넣고, 이름만 다른 같은 계획은 한 번만 넣는다', () => {
  const its = [planOf(AGAIN, '방문요양', '가'), planOf(AGAIN, '방문목욕', '나'), planOf(MADE, '방문요양', '가'), planOf(MADE, '방문목욕', '나')];
  assert.deepEqual(its.map((x) => x.rec.to), Array(4).fill('2026.01.01~2026.12.31'));
  const r = F.apply([], its.slice(0, 2), CL, ST, id, false, true); assert.deepEqual([r.add, r.pairs.length, r.list.map((x) => x.kind).sort()], [2, 0, ['방문목욕', '방문요양']]);
  const again = F.apply(r.list, its.slice(2), CL, ST, id, false, true); assert.deepEqual([again.add, again.dup, again.pairs.length], [0, 2, 0]);
  const old = r.list.map((x) => Object.assign({}, x, { to: `결과평가 반영 재작성 · ${x.to}` })); assert.deepEqual([F.apply(old, its.slice(2), CL, ST, id, false, true)].map((x) => [x.add, x.dup, x.pairs.length]), [[0, 2, 0]]); // 예전 판이 붙인 말이 있어도 같은 기록
  const mine = r.list.map((x) => (x.kind === '방문요양' ? Object.assign({}, x, { text: '손으로 고친 계획' }) : x)), q = F.apply(mine, its.slice(2), CL, ST, id, false, true); assert.deepEqual([q.add, q.dup, q.pairs.map((p) => p.old.kind)], [0, 1, ['방문요양']]);
  const bare = [{ id: 'z', clientId: 'c1', type: 'plan', date: '2026-01-02', kind: '', text: '구분 없이 적은 계획', staffId: '' }], b = F.apply(bare, its.slice(2), CL, ST, id, false, true); assert.deepEqual([b.add, b.pairs.length], [1, 1]);
  const two = [planOf(MADE, '방문요양', '가'), planOf(MADE, '방문요양', '다')], t = F.apply([], two, CL, ST, id, false, true); assert.deepEqual([t.add, F.apply(t.list, two.slice().reverse(), CL, ST, id, false, true).dup], [2, 2]);
});

test('욕구사정: 날짜로 시작하는 줄은 구역 제목으로 보지 않고, 빠졌던 구역만 더 담긴 기록은 묻지 않고 채운다', () => {
  const rows = (cog) => HEAD('욕구사정 평가지(연 1회)').concat([['키/체중', '', '150cm / 48kg', '', '작성일', '2026.03.12', '작성자', '한도담'], [],
    ['1. 영양상태'], ['구분', '', '', '', '', '확인'], ['영양', '', '영양상태', '', '', '● 양호 ○ 부족']], cog ? [['5. 인지상태'], ['2026.03.12 기준'], ['인지영역', '지남력', '총점'], ['점수', '3 / 5', '20 / 30'], ['판단근거(인지)', '', '', '', '', '날짜를 가끔 헷갈리심']] : []);
  const less = F.readSheet(rows(false)), more = F.readSheet(rows(true)); assert.match(more.rec.areas['인지 상태'], /지남력 3 \/ 5, 총점 20 \/ 30/); assert.match(more.rec.areas['인지 상태'], /날짜를 가끔 헷갈리심/);
  assert.match(JSON.stringify(more.rec), /150/); assert.match(JSON.stringify(more.rec), /48/);
  const a = F.apply([], [less], CL, ST, id, false), b = F.apply(a.list, [more], CL, ST, id, false); assert.deepEqual([b.list.length, b.fill, (b.pairs || []).length], [1, 1, 0]); assert.ok(b.list[0].areas['인지 상태']);
});

test('상담일지를 보여 줄 때 끊긴 관계와 두 번 나온 시간을 바로잡고, 저장된 자료는 그대로 둔다', () => {
  const N = L.notes, K = L.formKit, SP = K.SPECS.consult, kr = K.keyOf(SP, /^관계$/), kt = K.keyOf(SP, /^상담시간$/), r = { type: 'consult', kind: '방문상담(요양)', to: '김보호(가족(자녀))', form: { [kr]: '가족(자녀', [kt]: '10:00~10:20' }, text: '상담구분: 방문상담 · 10:00~10:20\n식사를 잘 드심' }, was = JSON.stringify(r), v = N.consultView(r);
  assert.deepEqual([v.to, v.form[kr], v.form[kt], v.text], ['김보호', '가족(자녀)', '10:00~10:20', '식사를 잘 드심']); assert.equal(JSON.stringify(r), was);
  assert.equal(N.consultView({ type: 'consult', to: '수급자(보호자)', text: '잘 지내심' }).to, '수급자(보호자)');
  const c = N.consultView({ type: 'consult', kind: '방문상담(요양)', to: '김보호(자녀)', text: '상담구분: 기타 (직원 인계인수) · 10:00~10:20\n안내함' }); assert.deepEqual([c.form[kr], c.form[kt], c.text], ['자녀', '10:00~10:20', '상담구분: 기타 (직원 인계인수)\n안내함']);
  assert.equal(N.consultView({ type: 'consult', to: '김보호', text: '10시에 병원에 다녀오심' }).text, '10시에 병원에 다녀오심');
});
test('욕구사정: 의견 칸에는 판단근거만 들어가고 체크는 맞는 칸으로, 칸이 없는 것은 그 밖에 남는다', () => {
  const K = L.formKit, S = K.SPECS.need, R = K.rowsOf(S), rows = HEAD('욕구사정 평가지(연 1회)').concat([['키/체중', '', '150cm', '', '작성일', '2026.03.12', '작성자', '한도담'], [],
    ['1. 영양상태'], ['구분', '', '', '', '', '확인'], ['영양', '', '영양상태', '', '', '○ 양호 ● 적당'], ['', '', '식사형태', '', '', '□ 일반식 ■ 죽식 □ 치료식이 ( ■ 당뇨식 □ 저염식 )'], ['', '', '대변상태', '', '', '□ 양호 ■ 지속적인 설사'], ['판단근거', '', '', '', '', '죽을 드심'],
    ['2. 구강상태'], ['치아상태', '', '', '', '', '○ 양호 ● 치아 약함'], ['판단근거', '', '', '', '', '씹기 힘들어하심'],
    ['3. 질병상태'], ['과거 병력', '', '', '', '', ''], ['만성질환', '', '', '', '', '■ 당뇨 ■ 암 ( 위 ) ■ 기타 ( 고지혈증 )'], ['순환기계', '', '', '', '', '■ 뇌경색 ■ 기타 ( 부정맥 )'], ['근골격계', '', '', '', '', '■ 요통, 좌골통 ■ 기타 ( 척추협착증 )'], ['판단근거', '', '', '', '', '약을 드심'],
    ['4. 신체상태(일상생활 동작 수행능력)'], ['일어나 앉기', '', '', '', '', '○ 완전자립 ● 부분도움'], ['옮겨 앉기', '', '', '', '', '● 부분도움'],
    ['5. 의사소통'], ['청력상태', '', '', '', '', '● 큰소리만 들을 수 있다.'], ['6. 가족 및 환경상태'], ['수발 부담', '', '', '', '', '● 가끔 부담됨']]);
  const it = F.readSheet(rows), f = it.rec.form, say = (re) => { const r = R.find((q) => q.key && q.type !== 'T' && q.type !== 'h' && re.test(q.label)); return K.say(r, f); }, ops = R.filter((r) => r.type === 'T' && f[r.key]).map((r) => f[r.key]);
  assert.deepEqual(ops, ['죽을 드심\n\n씹기 힘들어하심\n\n약을 드심']); assert.equal(say(/식사형태/), '죽'); assert.match(say(/^치료식$/), /당뇨식/); assert.equal(say(/배변기능/), '잦은 설사'); assert.match(say(/구강상태/), /기타 \(치아 약함\)/);
  assert.match(say(/내분비/), /당뇨, 고지혈증/); assert.match(say(/뇌신경계/), /뇌졸중/); assert.match(say(/^기타 질환$/), /암.*\(위\).*기타 \(부정맥, 요통, 좌골통, 척추협착증\)/); assert.equal(say(/일으켜 앉기/), '직접(부축) 도움'); assert.equal(say(/청력상태/), '큰 소리만 들림'); assert.equal(say(/부양부담/), '가끔 부담됨');
  assert.match(it.rec.text, /영양상태: 적당/); assert.match(it.rec.text, /순환기계: 뇌경색/); assert.match(it.rec.text, /옮겨 앉기: 부분도움/); assert.ok(!/과거 병력|식사형태|수발 부담/.test(it.rec.text)); assert.match(it.rec.areas['영양 상태'], /영양상태: 적당/);
});
