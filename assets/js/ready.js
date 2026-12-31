/* 평가 준비와 기관 할 일: 쌓인 기록에서 갖춘 것과 모자란 것을 모은다. 화면과 무관한 순수 함수만 둔다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {}, B = LTC.board, p2 = (n) => String(n).padStart(2, '0');
  const plus = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10), lastDay = (ym) => `${ym}-${p2(new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0)).getUTCDate())}`;
  const yearOf = (y) => [[`${y}-01-01`, `${y}-12-31`, `${y}년`]], monthsOf = (y) => Array.from({ length: 12 }, (_, i) => [`${y}-${p2(i + 1)}-01`, lastDay(`${y}-${p2(i + 1)}`), `${i + 1}월`]);
  const flowOf = (c, k) => ((c.flow || {})[k] || {}).date || '', startOf = (c) => flowOf(c, 'service') || flowOf(c, 'contract'), endOf = (c) => flowOf(c, 'end');
  const RANK = { over: 0, soon: 1, todo: 2 };
  /* 서류 한 칸: {st: done|over|soon|todo|none, t: 글, s: 작은 글, miss: 빠진 수, need: 챙길 수, n: 기록 창} */
  const none = (t, n) => ({ st: 'none', t: t || '–', s: '', miss: 0, need: 0, n: n || null });
  const short = (d, year) => (d.slice(0, 4) === year ? `${Number(d.slice(5, 7))}.${d.slice(8)}` : `${d.slice(2, 4)}.${Number(d.slice(5, 7))}.${d.slice(8)}`);
  function check(recs, periods, o) {
    const list = recs.slice().sort((a, b) => b.date.localeCompare(a.date)), lack = periods.filter((p) => !list.some((r) => (r.date >= p[0] && r.date <= p[1]) || (LTC.cogForm && LTC.cogForm.covers(r, p)))), n = o.n || null;
    if (lack.length) return { st: B.urgent(lack[0][1], o.today), t: '쓰기', s: lack.length > 1 ? `${lack.length}번 빠짐` : periods.length > 1 ? lack[0][2] : '', miss: lack.length, need: periods.length, n: n && Object.assign({}, n, { id: '' }), by: lack[0][1] };
    if (!list.length) return none('', n);
    return { st: 'done', t: short(list[0].date, o.year), s: o.sub ? o.sub(list[0], list) : '', miss: 0, need: periods.length, n: n && Object.assign({}, n, { id: list[0].id || '' }) };
  }
  // 여러 칸을 하나로: 빠진 것이 있으면 급한 것부터, 없으면 가장 최근
  function join(cells) {
    const bad = cells.filter((c) => c.miss).sort((a, b) => RANK[a.st] - RANK[b.st] || (a.by || '9').localeCompare(b.by || '9')), ok = cells.filter((c) => c.st === 'done'), need = cells.reduce((a, c) => a + c.need, 0);
    if (bad.length) { const miss = bad.reduce((a, c) => a + c.miss, 0); return Object.assign({}, bad[0], { miss, need, s: miss > 1 ? `${miss}가지 빠짐` : bad[0].name || bad[0].s }); }
    return ok.length ? Object.assign({}, ok[0], { need }) : cells[0] || none();
  }

  /* ---------- 수급자 서류 ---------- */
  const CDOCS = [['rights', '인권 안내', 6], ['consult', '방문상담', 11], ['need', '욕구사정', 15], ['risk', '위험도', 16], ['plan', '계획·서명', '17·18'], ['change', '직원 변경', 19], ['case', '사례관리', 23], ['review', '결과평가', 24], ['given', '기록지 제공', 24], ['weekly', '상태변화', 24]];
  function uses(c, data, year, kind) {
    if (kind === 'equip') return (data.equip || []).some((r) => r.clientId === c.id && r.kind !== 'fix' && String(r.date).slice(0, 4) <= year && (r.kind === 'rent' ? !r.to || r.to.slice(0, 4) >= year : String(r.date).slice(0, 4) === year));
    const seen = {}; (c.routine || []).forEach((r) => { seen[r.service] = 1; });
    Object.keys(data.months || {}).forEach((m) => { if (m.slice(0, 4) === year) (data.months[m].visits || []).forEach((v) => { if (v.clientId === c.id) seen[v.service] = 1; }); });
    if (!Object.keys(seen).length) return kind === 'care';
    return kind === 'bath' ? !!seen.bath : !!(seen.care || seen.family || seen.cognitive);
  }
  function clientDocs(c, data, o) {
    const { year, today } = o, W = LTC.weekly, from = startOf(c), end = endOf(c), mine = (data.notes || []).filter((r) => r.clientId === c.id && (r.date.slice(0, 4) === year || (r.type === 'cog' && LTC.cogForm && LTC.cogForm.covers(r, [`${year}-01-01`, `${year}-12-31`])))), P = (l) => l.filter((p) => p[0] <= today && !(from && from > p[1]) && !(end && end < p[0]));
    const at = (type, kind) => ({ who: 'client', pid: c.id, type, kind: kind || '' }), of = (type, kind) => mine.filter((r) => r.type === type && (!kind || r.kind === kind)), H = P(B.halves(year)), Y = P(yearOf(year));
    // 급여개시·종료 때 안 써도 되는 기간은 뺀다
    const keep = (type, l) => l.filter((p) => !LTC.notes.freeOf(c, type, p[0], p[1])), free = (type, l, r) => (l.length && r.st === 'none' && !keep(type, l).length ? Object.assign(r, { t: LTC.notes.SKIP }) : r);
    const one = (type, periods, kind) => free(type, periods, check(of(type, kind), keep(type, periods), { today, year, n: at(type, kind) })), x = {};
    x.rights = one('guide', Y, '직원인권 보호지침'); x.consult = one('consult', P(monthsOf(year)));
    { const T = LTC.notice, V = T ? P(monthsOf(year)).map((p) => [p, p[0].slice(0, 7)]).filter(([p, m]) => p[1] < today).map(([p, m]) => [p, m, T.visitsOf(data, m)[c.id]]).filter((v) => v[2]).map(([p, m, v]) => [p, m, T.stateOf(data, c.id, v.svc, m, today)]).filter((v) => v[2].st !== 'skip') : [], bad = V.filter((v) => v[2].st === 'todo' || v[2].st === 'again'), last = V.length ? V[V.length - 1] : null;
      x.given = !V.length ? none() : bad.length ? { st: B.urgent(bad[0][2].by, today), t: '보내기', s: bad.length > 1 ? `${bad.length}달 빠짐` : bad[0][0][2], miss: bad.length, need: V.length, by: bad[0][2].by, n: Object.assign(at('notice'), { id: '', ym: bad[0][1] }) } : { st: 'done', t: last[2].recs[0] ? short(last[2].recs[0].date, year) : T.APP, s: '', miss: 0, need: V.length, n: at('notice') }; }
    x.act = check(of('consult').filter((r) => String(r.action || '').trim()), keep('act', Y), { today, year, n: at('consult') });
    x.need = one('need', Y); x.fall = one('fall', H); x.sore = one('sore', H); x.cog = one('cog', H); x.fall.name = '낙상위험도'; x.sore.name = '욕창위험도'; x.cog.name = '인지기능';
    x.risk = join([x.fall, x.sore, x.cog]); x.make = one('plan', Y);
    { const open = of('plan').filter((r) => !r.told || !r.sent).sort((a, b) => a.date.localeCompare(b.date)), r = open[0], n = r ? Object.assign(at('plan'), { id: r.id }) : null, all = of('plan').length;
      x.told = r ? { st: 'soon', t: r.told ? '통보' : LTC.agree.next(r), s: open.length > 1 ? `${open.length}건` : '', miss: open.length, need: all, n } : all ? { st: 'done', t: '받음', s: '', miss: 0, need: all, n: at('plan') } : none(); }
    x.plan = x.make.miss ? x.make : x.told.miss ? x.told : x.make;
    x.change = one('consult', [], '직원변경 상담');
    { const l = (data.meetings || []).filter((m) => m.kind === 'case' && m.clientId === c.id && m.date.slice(0, 4) === year).sort((a, b) => b.date.localeCompare(a.date)), bad = l.filter((m) => (!m.apply || !m.review)), m = bad[0] || l[0];
      x.case = !l.length ? none('', null) : bad.length ? { st: B.urgent(plus(m.date, 30), today), t: m.apply ? '평가' : '반영', s: `회의 ${short(m.date, year)}`, miss: bad.length, need: l.length, meet: m.id } : { st: 'done', t: short(m.date, year), s: '', miss: 0, need: l.length, meet: m.id }; }
    x.review = one('review', H); // 급여를 시작한 반기는 빼고 다음 반기부터(LTC.notes.freeOf)
    { const plans = (data.notes || []).filter((r) => r.clientId === c.id && r.type === 'plan'), l = of('review'), bad = l.filter((r) => !plans.some((p) => p.date >= r.date && p.date <= plus(r.date, 30)) && !(LTC.notes.calm(r) === 'ok' && plus(r.date, 30) < today)).sort((a, b) => a.date.localeCompare(b.date)), by = bad.length ? plus(bad[0].date, 30) : '', still = bad.length ? LTC.notes.calm(bad[0]) : '';
      x.again = !l.length ? none() : still ? { st: still === 'ok' ? 'soon' : B.urgent(by, today), t: '확인', s: still === 'ok' ? '변화 없음: 다시 쓰지 않아도 인정됨, 총평의 판단근거 확인' : '변화 없음: 총평에 상태가 동일하다는 판단근거를 적으면 다시 쓰지 않아도 인정됨', miss: bad.length, need: l.length, by, n: Object.assign(at('review'), { id: bad[0].id }) } : bad.length ? { st: B.urgent(by, today), t: '쓰기', s: '', miss: bad.length, need: l.length, by, n: Object.assign(at('plan'), { id: '' }) } : { st: 'done', t: '다시 씀', s: '', miss: 0, need: l.length, n: null }; }
    if (!o.weekly || !W) x.weekly = none(); else {
      const weeks = []; for (let w = W.weekOf(`${year}-01-01`); w <= today && w <= `${year}-12-31`; w = W.shift(w, 1)) if (w.slice(0, 4) === year && W.targets([c], w).length) weeks.push(w);
      const lack = weeks.filter((w) => W.statusOf(W.find(o.weekly, c.id, w)) === 'none'), last = W.history(o.weekly, c.id).find((r) => r.week.slice(0, 4) === year);
      x.weekly = !weeks.length ? none() : lack.length ? { st: B.urgent(plus(lack[0], 6), today), t: '쓰기', s: `${lack.length}주 빠짐`, miss: lack.length, need: weeks.length, page: 'weekly' } : { st: 'done', t: short(last.written || last.week, year), s: '', miss: 0, need: weeks.length, page: 'weekly' }; }
    return x;
  }

  /* ---------- 직원 서류 ---------- */
  const SDOCS = [['talk', '직원상담', 2], ['bosu', '보수교육', 4], ['fresh', '신규 교육', 5], ['rule', '운영규정·지침 교육', 5], ['cogEdu', '인지 교육', 8], ['health', '건강검진', 9], ['human', '인권교육', 14]];
  const isCarer = (s) => (s.job || 'caregiver') === 'caregiver';
  function staffDocs(s, data, o) {
    const { year, today } = o, all = (data.snotes || []).filter((r) => r.clientId === s.id), mine = all.filter((r) => r.date.slice(0, 4) === year), stage = B.staffStage(s, today), gone = stage === '퇴사', at = (type, kind) => ({ who: 'staff', pid: s.id, type, kind: kind || '' });
    const P = (l) => l.filter((p) => p[0] <= today && !(s.join && s.join > p[1]) && !(s.leave && s.leave <= p[1])), Y = P(yearOf(year)), H = P(B.halves(year)), x = {};
    const wrap = (c) => (stage === '입사 준비' && c !== x.health ? none('입사 전') : gone && c.miss ? none('퇴사') : c), run = (recs, periods, n, sub) => wrap(check(recs, periods, { today, year, n, sub })), edu = (k) => mine.filter((r) => r.type === 'edu' && r.kind === k);
    x.talk = !isCarer(s) ? none('대상 아님') : run(mine.filter((r) => r.type === 'talk'), B.quarters(year).filter((q) => B.talkDue(s, q, today)), at('talk')); if (x.talk.st === 'none' && x.talk.t === '–') x.talk.t = '다음 분기부터';
    x.act = { has: mine.some((r) => r.type === 'talk' && ((r.x || {}).apply || String(r.action || '').trim())) };
    x.bosu = !isCarer(s) ? none('대상 아님') : B.bosuDue(s, year, data) || edu('보수교육').length ? run(edu('보수교육'), Y, at('edu', '보수교육')) : none(((data.bosu || {})[year] || {})[s.id] ? '면제' : /^\d{4}/.test(s.birth || '') ? '올해 대상 아님' : '생년월일 없음');
    { const by = s.join ? plus(s.join, 6) : '', recs = all.filter((r) => r.type === 'edu' && s.join && r.date >= s.join), got = recs.filter((r) => r.kind === '신규직원 교육')[0] || (recs.some((r) => r.kind === '운영규정') && recs.find((r) => r.kind === '급여제공지침')), now = s.join && s.join.slice(0, 4) === year;
      x.fresh = got ? { st: 'done', t: short(got.date, year), s: '', miss: 0, need: now ? 1 : 0, n: Object.assign(at('edu', got.kind), { id: got.id }) } : now ? wrap({ st: B.urgent(by, today), t: '쓰기', s: `${short(by, year)}까지`, miss: 1, need: 1, by, n: Object.assign(at('edu', '신규직원 교육'), { id: '' }) }) : none('–'); }
    x.ruleEdu = run(edu('운영규정'), Y, at('edu', '운영규정')); x.guideEdu = run(edu('급여제공지침'), Y, at('edu', '급여제공지침')); x.ruleEdu.name = '운영규정'; x.guideEdu.name = '급여제공지침'; x.rule = join([x.ruleEdu, x.guideEdu]);
    x.cogEdu = run(edu('인지프로그램'), H, at('edu', '인지프로그램')); x.human = !edu('노인인권').length && !B.rightsDue(s, year) ? none('대상 아님') : run(edu('노인인권'), B.rightsDue(s, year) ? H : [], at('edu', '노인인권'));
    { const near = s.join && s.join.slice(0, 4) === year || stage === '입사 준비', recs = all.filter((r) => r.type === 'health' && (r.date.slice(0, 4) === year || (near && s.join && r.date >= plus(s.join, -365) && r.date <= s.join))), ready = stage === '입사 준비', due = ready ? [[plus(s.join, -365), s.join, '입사 전']] : Y;
      x.health = recs.length ? check(recs, [], { today, year, n: at('health') }) : gone ? none('퇴사') : check([], due, { today, year, n: at('health', ready ? '입사 전 건강검진' : '') }); if (x.health.st !== 'none') x.health.need = 1; }
    return x;
  }

  /* ---------- 기관 서류: 있는지 확인한 날을 적는다. data.office = {docs: {이름: {at, memo, from, to}}} ---------- */
  const ODOCS = [['rule', '운영규정', '1', '직원이 볼 수 있는 곳에 비치, 고친 이력'], ['guides', '급여제공지침 12가지', '5', '12개 항목을 마련해 비치'], ['ins5', '5대 보험 가입과 완납', '7', '가입 증명, 보험료 완납 증명'], ['retire', '퇴직금 제도', '7', '퇴직연금 규약이나 적립 통장'], ['grief', '고충처리 절차', '7', '접수 방법과 처리 절차, 고충처리 대장'],
    ['ratio', '인건비 지출비율', '8', '한 해 지출비율이 기준 이상'], ['survey', '경영실태조사 자료', '8', '조사에 참여하고 낸 자료'], ['info', '홈페이지에 올린 기관 정보', '13', '노인장기요양보험 홈페이지의 내용이 지금과 같은지'], ['lock', '개인정보 보관함', '14', '잠금장치가 있는 보관함'], ['life', '연명의료결정 제도 안내 자료', '26', '보호자와 수급자에게 안내할 자료'], ['liab', '배상책임보험', '–', '보험증권, 가입 기간']]
    .map(([id, name, no, what]) => ({ id, name, no, what }));
  function officeDoc(id, data, o) {
    const r = (((data.office || {}).docs || {})[id]) || {}, { year, today } = o;
    if (id === 'liab') return !r.to ? { st: 'todo', t: '기간 넣기', miss: 1, rec: r } : r.to < today ? { st: 'over', t: '기간 끝남', miss: 1, rec: r } : B.urgent(plus(r.to, -23), today) !== 'todo' ? { st: 'soon', t: '곧 끝남', miss: 1, rec: r } : { st: 'done', t: `${short(r.to, year)}까지`, miss: 0, rec: r };
    return r.at && r.at.slice(0, 4) === year ? { st: 'done', t: short(r.at, year), miss: 0, rec: r } : { st: 'todo', t: '확인하기', miss: 1, rec: r };
  }

  /* ---------- 지표별 현황 ---------- */
  // 평가기준마다 무엇으로 보는지: c:수급자 칸, s:직원 칸, o:기관 서류, x:그 밖
  const MAP = {
    care: { '1:1': 'o:rule', '2:1': 's:talk', '2:2': 'x:act', '3:1': 'x:career', '4:1': 's:bosu', '5:1': 'o:guides', '5:2': 's:ruleEdu', '5:3': 's:guideEdu', '6:2': 'c:rights', '7:1': 'o:ins5', '7:3': 'x:gift', '7:5': 'o:retire', '8:1': 'o:ratio', '8:3': 'o:survey', '8:4': 's:cogEdu', '9:1': 's:health', '11:1': 'c:consult', '11:2': 'c:act', '13:1': 'o:info', '14:1': 's:human', '14:5': 'o:lock',
      '15:1': 'c:need', '16:1': 'c:fall', '16:2': 'c:sore', '16:3': 'c:cog', '17:1': 'c:make', '17:2': 'c:told', '23:1': 'x:meet', '23:2': 'c:case', '24:1': 'c:review', '24:2': 'c:again', '24:3': 'c:given', '24:4': 'c:weekly' },
    bath: { '1:1': 'o:rule', '2:1': 's:talk', '2:2': 'x:act', '3:1': 'x:career', '4:1': 's:bosu', '5:1': 'o:guides', '5:2': 's:ruleEdu', '5:3': 's:guideEdu', '6:2': 'c:rights', '7:1': 'o:ins5', '7:3': 'x:gift', '7:5': 'o:retire', '8:2': 'x:clean', '9:1': 'o:ratio', '9:3': 'o:survey', '10:1': 's:health', '12:1': 'c:consult', '12:2': 'c:given', '14:1': 'o:info', '15:1': 's:human', '15:5': 'o:lock', '16:1': 'c:need', '17:1': 'c:fall', '17:2': 'c:sore', '17:3': 'c:cog', '18:1': 'c:make', '18:2': 'c:told' },
    equip: { '1:2': 'e:goods', '2:4': 'e:wash', '3:2': 'e:fix', '5:1': 'e:visit', '5:2': 'e:ext', '6:1': 'o:info', '7:1': 'e:set', '8:1': 'e:human' },
  };
  const LABEL = { rights: '인권 안내', consult: '방문상담', act: '상담 반영', need: '욕구사정', fall: '낙상', sore: '욕창', cog: '인지', make: '계획', told: '서명·통보', case: '반영·평가', review: '결과평가', again: '계획 다시 쓰기', given: '기록지 제공', weekly: '상태변화', talk: '상담', bosu: '보수교육', ruleEdu: '운영규정', guideEdu: '지침', cogEdu: '인지 교육', health: '검진', human: '인권교육' };
  // [평가자가 보는 것, 여는 화면]
  const LOOK = { '운영규정': ['비치한 규정과 고친 이력', 'office?v=docs'], '직원 상담관리': ['분기별 상담, 조치와 운영 반영', 'board?g=s-talk'], '경력직': ['2년 이상 근무한 직원 비율', 'board?g=s-basic'], '보수교육': ['대상자와 이수한 날', 'board?g=s-edu'], '직원교육': ['운영규정·지침 교육, 비치한 지침', 'board?g=s-edu2'], '직원인권보호': ['수급자에게 안내한 날과 방법', 'board?g=c-guide'],
    '직원권익향상': ['보험 완납, 분기별 복지, 고충처리', 'desk?v=gift'], '질향상 노력': ['인건비 비율, 참여한 사업', 'office?v=docs'], '건강검진': ['직원별 검진한 날', 'board?g=s-health'], '급여제공 안내': ['계획서 부본, 받은 안내', 'board?g=c-guide'], '방문상담 관리': ['매월 상담과 급여 반영', 'board?g=c-consult'], '수급자 상담관리': ['매월 상담', 'board?g=c-consult'], '시간준수': ['정한 시간과 온 시간', 'schedule?v=record'],
    '정보제공': ['홈페이지에 올린 정보', 'office?v=info'], '노인인권보호': ['반기별 교육, 8가지 지침 안내', 'board?g=s-edu'], '욕구사정': ['해마다 쓴 욕구사정', 'board?g=c-assess'], '위험도 평가': ['반기별 낙상·욕창·인지', 'board?g=c-assess'], '급여제공계획 수립 및 제공': ['계획서, 서명, 공단 통보', 'board?g=c-plan'], '급여제공 계획변경': ['바꾼 까닭과 다시 받은 서명', 'board?g=c-plan'], '직원변경': ['인계, 14일 안 상담', 'board?g=c-case'],
    '응급상황 대응': ['상황별 대처 방법', 'eval?ask=1'], '수급자 낙상예방': ['낙상 요인과 예방 방법', 'eval?ask=1'], '수급자 낙상 예방': ['낙상 요인과 예방, 2인 부축', 'eval?ask=1'], '수급자 인지돌봄': ['치매 증상 알기', 'eval?ask=1'], '사례관리': ['반기별 회의, 반영과 평가', 'meetings'], '급여제공 결과평가': ['반기별 평가, 계획 다시 쓰기', 'board?g=c-review'], '등급현황': ['등급이 유지·호전된 분', 'board?g=c-basic'], '제도안내': ['연명의료결정 제도 안내', 'office?v=docs'],
    '목욕장비': ['용품, 욕조 소독일지', 'desk?v=bath'], '목욕 급여제공': ['욕조 청결, 위생용품', 'eval?ask=1'], '성폭력 예방': ['유형과 예방·대응 방법', 'eval?ask=1'],
    '제품관리 및 안내': ['취급 품목 수, 제품관리대장, 전시와 안내책자', 'equip?v=book'], '소독관리': ['소독매뉴얼, 소독제, 구분 보관, 소독필증', 'equip?v=book'], '제품수리·보수관리': ['A/S 방법과 처리기한이 적힌 지침, 수리 대장', 'equip?v=fix'], '계약': ['비용·기간 설명, 사용설명서 제공', 'eval?ask=1'], '정기방문점검': ['매월 상담, 분기 방문, 연장대여 동의서', 'equip?v=check'], '설치 및 제품설명': ['설치·설명한 사람과 날, 확인한 분', 'equip?v=book'], '활용도': ['일상생활에 도움이 되는지', 'eval?ask=1'], '수급자 요구 대응': ['수리 요청에 빨리 답하는지', 'equip?v=fix'], 'equip:노인인권보호': ['해마다 한 번 노인인권교육', 'board?g=s-edu'] };
  const ELABEL = { goods: '제품관리대장 빈칸', wash: '회수 제품 소독', fix: '수리 대장 빈칸', visit: '정기점검', ext: '연장대여 동의서', set: '설치·설명 빈칸' };
  const NHIS = ['경력직', '등급현황'];
  const people = (g, data, o) => { const ids = B.build(g, data, { today: o.today, ym: `${o.year}-12`, byYear: true, named: true }).rows.map((r) => r.id), all = g === 'c-flow' ? data.clients : data.staff; return ids.map((id) => all.find((p) => p.id === id)); };
  const clientRows = (data, o) => people('c-flow', data, o).filter((c) => !['초기상담', '시작 준비'].includes(B.stageOf(c, data))).map((c) => ({ p: c, stage: B.stageOf(c, data), docs: clientDocs(c, data, o) }));
  const staffRows = (data, o) => people('s-flow', data, o).map((s) => ({ p: s, stage: B.staffStage(s, o.today), docs: staffDocs(s, data, o) }));
  function items(kind, data, o) {
    const E = LTC.evals, C = clientRows(data, o).filter((r) => uses(r.p, data, o.year, kind)), S = staffRows(data, o), marks = data.evalCheck || {};
    let gear = null; const look = (src) => { const [w, k] = src.split(':');
      if (w === 'c' || w === 's') { const l = (w === 'c' ? C : S).map((r) => ({ p: r.p, c: r.docs[k] })).filter((x) => x.c.need), miss = l.filter((x) => x.c.miss); return { who: w, k, label: LABEL[k], need: l.length, done: l.length - miss.length, miss: miss.map((x) => ({ id: x.p.id, name: x.p.name, n: x.c.n, st: x.c.st, s: k === 'again' && x.c.t === '확인' ? x.c.s : '' })) }; }
      if (w === 'o') { const d = ODOCS.find((x) => x.id === k), x = officeDoc(k, data, o); return { who: 'o', k, label: d.name, need: 1, done: x.miss ? 0 : 1, miss: x.miss ? [{ id: k, name: d.name }] : [] }; }
      if (w === 'e') {
        if (k === 'human') { const l = S.filter((r) => r.stage !== '입사 준비' && r.stage !== '퇴사' && B.rightsDue(r.p, o.year)), bad = l.filter((r) => !(data.snotes || []).some((n) => n.clientId === r.p.id && n.type === 'edu' && n.kind === '노인인권' && n.date.slice(0, 4) === o.year)); return { who: 's', k, label: '인권교육', need: l.length, done: l.length - bad.length, miss: bad.map((r) => ({ id: r.p.id, name: r.p.name })) }; }
        gear = gear || (LTC.equipBook ? LTC.equipBook.check(data, o.year, o.today) : {}); const g = gear[k] || { need: 0, done: 0, miss: [] }; return { who: 'c', unit: k === 'visit' ? '명' : '건', k, label: ELABEL[k], need: g.need, done: g.done, miss: g.miss };
      }
      if (k === 'act') { const any = S.some((r) => r.docs.act.has), need = S.some((r) => r.docs.talk.need); return { who: 'x', k, label: '상담 조치', need: need ? 1 : 0, done: any ? 1 : 0, miss: need && !any ? [{ name: '상담 결과를 반영한 조치 기록' }] : [] }; }
      if (k === 'clean') { const b = LTC.desk ? LTC.desk.bathYear(data, o.year, o.today) : { need: 0, done: 0, months: [] }; return { who: 'x', k, label: '소독일지', need: b.need, done: b.done, miss: b.months.map((m) => ({ name: `${Number(m.ym.slice(5))}월 ${m.left}번` })) }; }
      if (k === 'gift') { const Q = LTC.desk ? LTC.desk.giftYear(data, o.year, o.today).filter((q) => q.due) : [], bad = Q.filter((q) => !q.ok); return { who: 'x', k, label: '복지·포상', need: Q.length, done: Q.length - bad.length, miss: bad.map((q) => ({ name: q.name })) }; }
      if (k === 'meet') { const H = B.halves(o.year).filter((h) => h[0] <= o.today), bad = H.filter((h) => !(data.meetings || []).some((m) => m.kind === 'case' && m.date >= h[0] && m.date <= h[1])); return { who: 'x', k, label: '회의', need: H.length, done: H.length - bad.length, miss: bad.map((h) => ({ name: `${h[2]} 회의` })) }; }
      const a = E.autoOf('care:3:1', data, o.today); return { who: 'n', k, label: a.label, need: a.total, done: a.done, miss: [], ok: a.ok }; };
    return E.ITEMS[kind].map((it) => {
      const cr = it.criteria.map((c) => { const [, no, i] = c.key.split(':'), src = MAP[kind][`${no}:${i}`], a = src ? look(src) : null, m = marks[c.key] || {}, st = m.state === 'ok' || m.state === 'no' ? m.state : a && a.who !== 'n' && a.need ? (a.miss.length ? 'no' : 'ok') : a && a.ok ? 'ok' : 'none'; return { c, a, m, st, hand: m.state === 'ok' || m.state === 'no' }; });
      const lack = cr.filter((x) => x.st === 'no'), ok = cr.filter((x) => x.st === 'ok').length, main = cr.find((x) => x.a && x.a.who !== 'n' && x.a.need), look2 = LOOK[`${kind}:${it.name}`] || LOOK[it.name] || ['', ''];
      const state = lack.length ? 'lack' : ok === cr.length ? 'ok' : NHIS.includes(it.name) ? 'nhis' : 'see';
      return { it, cr, state, look: look2[0], page: look2[1], done: main ? (main.a.who === 'o' ? (main.a.miss.length ? '–' : '갖춤') : main.a.k === 'meet' ? `${main.a.done}번` : main.a.k === 'gift' ? `${main.a.done}/${main.a.need}분기` : `${main.a.done}/${main.a.need}${main.a.unit || (main.a.who === 'x' ? '' : '명')}`) : ok ? `기준 ${ok}/${cr.length}` : '–', where: Array.from(new Set(cr.map((x) => x.c.who))), score: Math.round(it.pts * ok / cr.length * 100) / 100 };
    });
  }

  /* ---------- 기관 할 일 ---------- */
  // [주기, 할 일, 어디, 찾는 말, 여는 화면]. 수급자·직원의 남은 일(workOf, staffWork)을 이 순서로 모은다
  const DUTY = [
    ['매월', '방문상담', '수급자', /월 방문상담/, 'board?g=c-consult'], ['매월', '업무수행일지', '수급자', /업무수행일지/, 'board?g=c-duty'], ['매월', '상태변화기록 (주 1회)', '수급자', /상태변화/, 'weekly'], ['매월', '방문 기록', '수급자', /기록 없는 방문/, 'schedule?v=miss'], ['매월', '본인부담금 받기', '수급자', /본인부담금/, 'copay?v=unpaid'],
    ['분기', '요양보호사 상담', '직원', /분기 직원상담/, 'board?g=s-talk'],
    ['반기', '낙상·욕창·인지 평가', '수급자', /낙상위험도|욕창위험도|인지기능/, 'board?g=c-assess'], ['반기', '급여제공 결과평가', '수급자', /결과평가/, 'board?g=c-review'], ['반기', '인지프로그램 교육', '직원', /인지프로그램/, 'board?g=s-edu2'], ['반기', '노인인권 교육', '직원', /노인인권/, 'board?g=s-edu'],
    ['해마다', '욕구사정', '수급자', /욕구사정/, 'board?g=c-assess'], ['해마다', '급여제공계획', '수급자', /급여제공계획 쓰기/, 'board?g=c-plan'], ['해마다', '건강검진', '직원', /건강검진/, 'board?g=s-health'], ['해마다', '운영규정·지침 교육', '직원', /(운영규정|급여제공지침) 교육/, 'board?g=s-edu2'], ['해마다', '보수교육', '직원', /보수교육/, 'board?g=s-edu'], ['해마다', '법정 교육', '직원', /법정 교육/, 'board?g=s-edu'],
    ['필요할 때', '계획 서명과 공단 통보', '수급자', /급여제공계획 (설명|공단)/, 'board?g=c-plan'], ['필요할 때', '인정 유효기간 갱신', '수급자', /유효기간/, 'board?g=c-basic'], ['필요할 때', '신규직원 교육 (7일 안)', '직원', /신규직원 교육/, 'board?g=s-edu2'], ['필요할 때', '고충 처리', '직원', /고충/, 'board?g=s-griev'], ['필요할 때', '급여계약', '직원', /급여계약/, 'contracts'], ['필요할 때', '퇴사 뒤 임금·퇴직금 (14일 안)', '직원', /임금·퇴직금|(임금|퇴직금) 주기/, 'board?g=s-out'],
    ['필요할 때', '수급자 계약과 서류', '수급자', /./, 'board?g=c-docs'], ['필요할 때', '직원 정보와 서류', '직원', /./, 'board?g=s-docs']];
  function duties(data, o) {
    const rows = DUTY.map(([every, name, where, re, page]) => ({ every, name, where, re, page, who: {}, u: '' })), { today } = o, year = today.slice(0, 4), ym = today.slice(0, 7);
    const put = (where, p, t) => { const r = rows.find((x) => x.where === where && x.re.test(t.text)); if (!String(p.name || '').trim()) return; r.who[p.id] = p.name; if (!r.u || RANK[t.u] < RANK[r.u]) r.u = t.u; };
    (data.clients || []).forEach((c) => B.workOf(c, data, o).all.forEach((t) => put('수급자', c, t))); (data.staff || []).forEach((s) => B.staffWork(s, data, o).all.forEach((t) => { if (!/기록 없는 방문/.test(t.text)) put('직원', s, t); }));
    const out = rows.map((r) => ({ every: r.every, name: r.name, where: r.where, page: r.page, names: Object.values(r.who).sort((a, b) => a.localeCompare(b, 'ko')), u: r.u || 'done', left: '' }));
    const add = (every, name, page, left, by) => out.push({ every, name, where: '기관', page, names: [], u: left ? B.urgent(by, today) : 'done', left });
    if (LTC.selfcheck && Object.keys(data.selfcheck || {}).length) add('매월', '모니터링 자가진단', 'monitor', ['ok', 'bad'].includes(LTC.selfcheck.statusOf(data.selfcheck[ym])) ? '' : `${Number(ym.slice(5))}월분`, lastDay(ym));
    if (LTC.notice) { const pm = LTC.notice.move(ym, -1), l = LTC.notice.todo(LTC.notice.rows(data, pm, today)); add('매월', '급여내역 안내', 'billing?v=notice', l.length ? `${Number(pm.slice(5))}월분 ${l.length}명` : '', lastDay(ym)); }
    if (LTC.desk) { const b = LTC.desk.bathYear(data, year, today), no = (data.hands || []).filter((r) => !r.ok); if (b.need) add('매월', '목욕장비 소독 기록', 'desk?v=bath', b.months.map((m) => `${Number(m.ym.slice(5))}월 ${m.left}번`).join(', '), b.months.length ? lastDay(b.months[0].ym) : ''); if ((data.hands || []).length) add('필요할 때', '업무 인계 확인', 'desk?v=hand', no.length ? `확인 전 ${no.length}건` : '', no.map((r) => r.date).sort()[0]); }
    if (LTC.desk) { const Q = LTC.desk.giftYear(data, year, today).filter((q) => q.due && !q.ok); add('분기', '직원 복지·포상', 'desk?v=gift', Q.map((q) => q.name).join(', '), Q.length ? Q[0].to : ''); }
    const h = B.halves(year).filter((x) => x[0] <= today).find((x) => !(data.meetings || []).some((m) => m.kind === 'case' && m.date >= x[0] && m.date <= x[1])); add('반기', '사례관리 회의', 'meetings', h ? h[2] : '', h ? h[1] : '');
    { const l = ODOCS.map((d) => [d, officeDoc(d.id, data, { today, year })]).filter(([d, x]) => d.id !== 'liab' && x.miss); add('해마다', '기관 서류 확인', 'office?v=docs', l.map(([d]) => d.name).join(', '), `${year}-12-31`); const b = officeDoc('liab', data, { today, year }); add('해마다', '배상책임보험', 'office?v=info', b.miss ? b.t : '', (b.rec || {}).to); }
    if (LTC.orgDue) { const O = LTC.orgDue, l = O.list(data, '', today).filter((x) => x.s.u !== 'done'), T = O.TYPES; // 신고·안전·개인정보: 끝내지 않은 것만
      Object.keys(T).forEach((k) => { const mine = l.filter((x) => x.r.type === k); if (mine.length) { add('필요할 때', T[k].name, `office?v=${T[k].tab}`, mine.map((x) => [O.title(x.r, data), x.s.t].filter(Boolean).join(' ')).join(', '), mine[0].s.by); out[out.length - 1].u = mine[0].s.u; } });
      if (!O.all(data).some((r) => r.type === 'risk' && r.date.slice(0, 4) === year)) add('해마다', '위험성평가', 'office?v=safe', `${year}년 평가하기`, `${year}-12-31`); }
    if (LTC.equip && LTC.equip.visits) { const l = (data.clients || []).filter((c) => LTC.equip.visits(data.equip, data.notes, c, year, today).lack); if ((data.equip || []).some((r) => r.kind === 'rent')) { add('매월', '복지용구 정기점검', 'equip?v=check', l.length ? '점검하기' : '', lastDay(ym)); out[out.length - 1].where = '수급자'; out[out.length - 1].names = l.map((c) => c.name).sort((a, b) => a.localeCompare(b, 'ko')); } }
    if (LTC.equipBook) { const Q = LTC.equipBook, A = data.equip || [], w = Q.washLeft(A).filter((e) => e.date <= today), x = Q.deals(A).map((r) => Q.extOf(r, today)).filter((v) => v && ['over', 'todo', 'soon'].includes(v.u)), f = Q.fixes(A).filter((r) => !r.doneAt); // 있을 때만
      if (w.length) add('필요할 때', '회수한 복지용구 소독', 'equip?v=book', `소독 전 ${w.length}건`, w[w.length - 1].date); if (x.length) { add('필요할 때', '복지용구 연장대여 동의서', 'equip?v=ext', `${x.length}건 확인`, x.map((v) => v.end).sort()[0]); } if (f.length) add('필요할 때', '복지용구 수리 처리', 'equip?v=fix', `처리 전 ${f.length}건`, f.map((r) => r.date).sort()[0]); }
    if (LTC.budget) LTC.budget.schedule(year, data.budgetSched, today).filter((r) => r.at || r.left <= 60).forEach((r) => add('해마다', r.name, 'budget?t=sched', r.at ? '' : r.text, r.due));
    const E = ['매월', '분기', '반기', '해마다', '필요할 때']; return out.map((r, i) => [r, i]).sort((a, b) => E.indexOf(a[0].every) - E.indexOf(b[0].every) || a[1] - b[1]).map(([r]) => r);
  }

  /* ---------- 사전 준비자료: 엑셀 줄 ---------- */
  function sheets(data, o) {
    const C = clientRows(data, o), S = staffRows(data, o), y = o.year, G = (id) => (LTC.GRADES.find((g) => g.id === id) || {}).label || '', J = (s) => String((LTC.JOBS.find((j) => j.id === (s.job || 'caregiver')) || {}).label || '').split(' · ')[0], T = { care: '방문요양', family: '방문요양', cognitive: '방문요양', bath: '방문목욕', nurse: '방문간호', equip: '복지용구' };
    const kinds = (c) => { const k = {}; (c.routine || []).forEach((r) => { k[r.service] = 1; }); Object.keys(data.months || {}).filter((m) => m.slice(0, 4) === y).forEach((m) => (data.months[m].visits || []).forEach((v) => { if (v.clientId === c.id) k[v.service] = 1; })); return Array.from(new Set(Object.keys(k).map((x) => T[x] || x))).join(', '); };
    const of = (s, type) => (data.snotes || []).filter((r) => r.clientId === s.id && r.type === type && r.date.slice(0, 4) === y).sort((a, b) => a.date.localeCompare(b.date)), EDU = LTC.notes.TYPES.edu.kinds;
    return [
      { id: 'clients', name: '수급자 현황', what: '이름, 등급, 급여종류, 급여 시작일, 종결일', from: '수급자', page: 'clients', n: `${C.length}명`, rows: [['연번', '수급자', '등급', '급여종류', '급여 시작일', '종결일', '상태']].concat(C.map((r, i) => [i + 1, r.p.name, G(r.p.grade), kinds(r.p), startOf(r.p), endOf(r.p), r.stage])) },
      { id: 'staff', name: '직원 현황', what: '이름, 직종, 입사일, 퇴사일', from: '직원', page: 'staff', n: `${S.length}명`, rows: [['연번', '직원', '직종', '입사일', '퇴사일', '상태']].concat(S.map((r, i) => [i + 1, r.p.name, J(r.p), r.p.join || '', r.p.leave || '', r.stage])) },
      { id: 'edu', name: '직원 교육 현황', what: '직원마다 교육별 받은 날', from: '교육', page: 'board?g=s-edu', n: `${EDU.length - 1}가지`, rows: [['연번', '직원'].concat(EDU)].concat(S.map((r, i) => [i + 1, r.p.name].concat(EDU.map((k) => of(r.p, 'edu').filter((x) => x.kind === k).map((x) => x.date).join(', '))))) },
      { id: 'health', name: '건강검진 현황', what: '직원별 검진한 날과 결과', from: '건강검진', page: 'board?g=s-health', n: `${S.length}명`, rows: [['연번', '직원', '직종', '검진한 날', '구분', '결과']].concat(S.map((r, i) => { const h = of(r.p, 'health').pop() || {}; return [i + 1, r.p.name, J(r.p), h.date || '', h.kind || '', h.result || '']; })) },
      { id: 'talk', name: '직원 상담 현황', what: '요양보호사마다 분기별 상담한 날', from: '직원상담', page: 'board?g=s-talk', n: `${S.filter((r) => isCarer(r.p)).length}명`, rows: [['연번', '요양보호사', '1분기', '2분기', '3분기', '4분기', '조치']].concat(S.filter((r) => isCarer(r.p)).map((r, i) => { const l = of(r.p, 'talk'); return [i + 1, r.p.name].concat(B.quarters(y).map((q) => l.filter((x) => x.date >= q[0] && x.date <= q[1]).map((x) => x.date).join(', ')), l.map((x) => x.action).filter(Boolean).join(' / ')); })) },
    ];
  }

  LTC.ready = { CDOCS, SDOCS, ODOCS, clientDocs, staffDocs, officeDoc, clientRows, staffRows, items, duties, sheets, uses, short };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
