/* 평가 준비: 2027년 장기요양기관 재가급여 평가 매뉴얼(2026. 12.)의 방문요양 26개·방문목욕 25개 지표와 평가기준.
   기준 글은 매뉴얼의 평가지표 표를 옮긴 것이다. 화면과 무관한 순수 함수만 둔다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  // [번호, 영역, 지표명, 점수, 신설, [[확인 대상, 평가기준], ...]]
  const O = '기관', S = '직원', C = '수급자';
  const SAME = {
    rule: [[O, '운영규정을 직원이 열람 가능한 장소에 비치하고 내용이 충실하다.']],
    talk: [[O, '모든 요양보호사에 대하여 분기별 1회 이상 상담을 실시한다.'], [O, '상담결과에 따른 조치사항을 연 1회 이상 기관운영 등에 반영한다.']],
    career: [[O, '2년 이상 근무한 직원의 비율이 높다. (2년 이상/미만 운영기관에 따른 직원 비율)']],
    refresher: [[O, '요양보호사 보수교육 대상자가 보수교육에 참여한다.']],
    edu: [[O, '급여제공지침 등 12개 항목을 마련하여 비치하고 있다.'], [O, '모든 직원에게 연 1회 이상 운영규정 교육을 실시한다.'], [S, '모든 직원은 연 1회 이상 급여제공지침 교육을 받고 있으며, 각 지침별 주요내용을 알고 있다.']],
    rights: [[O, '직원의 인권보호를 위한 기관의 노력을 확인한다.'], [O, '모든 수급자(보호자)에게 연 1회 이상 폭언·폭행·성희롱 예방 및 직원과 수급자의 상호 존중을 포함하는 내용을 안내한다.'], [S, '직원은 「직원」 인권침해대응지침 내용을 알고 있다.']],
    welfare: [[O, '기관이 5대 보험에 가입되어 있으며, 보험료를 완납한다.'], [O, '직전 정기평가 결과 가산금을 직원 처우개선을 위해 사용한다.'], [O, '직원에게 분기별 1회 이상 복지(포상 등)를 제공한다.'], [S, '직원은 고충처리절차를 알고 그에 따른 적절한 조치를 받는다.'], [O, '퇴직금 제도를 운영한다.']],
    health: [[O, '모든 직원은 결핵검진을 포함한 건강검진을 매년 실시한다.']],
    time: [[C, '급여제공직원이 급여제공 시간을 준수한다.'], [C, '시간을 변경하는 경우 사전에 안내한다.']],
    info: [[O, '노인장기요양보험 홈페이지에 장기요양기관의 정보를 게시하고 있으며, 정보가 변경된 경우 수정한다.']],
    assess: [[O, '모든 수급자의 종합적인 욕구사정을 연 1회 이상 정기적으로 실시한다.']],
    risk: [[O, '모든 수급자의 낙상위험도 평가를 반기별 1회 이상 실시한다.'], [O, '모든 수급자의 욕창위험도 평가를 반기별 1회 이상 실시한다.'], [O, '모든 수급자의 인지기능 평가를 반기별 1회 이상 실시한다.']],
    change: [[S, '급여제공직원은 수급자에게 급여를 제공하기 전 인계인수를 받는다.'], [O, '급여제공직원이 바뀌는 경우 변경일(변경된 급여제공직원의 급여개시일)로부터 토요일, 공휴일 포함 14일 이내에 수급자(보호자)와 상담을 실시한다.']],
    emergency: [[S, '직원은 수급자에게 발생할 수 있는 응급상황의 종류에 대해 알고 있다.'], [S, '응급상황 대응 방법을 알고 있으며, 발생 시 각 상황에 적절하게 대처할 수 있다.']],
    dementia: [[S, '직원은 치매로 인한 증상(문제행동)에 대해 알고 있다.']],
    guide: [[S, '보호자(수급자)를 대상으로 연명의료결정 제도에 대해 안내한다.']],
    eight: '모든 수급자(보호자)는 8가지(욕창예방, 낙상예방, 탈수예방, 배변도움, 관절구축예방, 치매예방, 감염예방, 노인인권보호) 지침에 대해 설명을 듣고 자료를 제공받았다.',
  };
  const RAW = {
    care: [
      [1, '기관운영', '운영규정', 2, 0, SAME.rule], [2, '기관운영', '직원 상담관리', 4, 1, SAME.talk], [3, '기관운영', '경력직', 1, 0, SAME.career], [4, '기관운영', '보수교육', 4, 0, SAME.refresher],
      [5, '기관운영', '직원교육', 5, 0, SAME.edu], [6, '기관운영', '직원인권보호', 4, 0, SAME.rights], [7, '기관운영', '직원권익향상', 4, 0, SAME.welfare],
      [8, '기관운영', '질향상 노력', 1, 0, [[O, '기관은 연간 인건비 지출비율을 준수하고 있다.'], [O, '장기요양 제도발전 및 서비스 품질향상을 위한 다양한 사업에 참여한다.'], [O, '경영실태조사에 참여하여 관련 자료를 제출한다.'], [O, '요양보호사의 역량강화를 위한 인지프로그램 관련 교육을 기관에서 반기별 1회 이상 실시하고 있다.']]],
      [9, '수급자존중', '건강검진', 5, 0, SAME.health],
      [10, '수급자존중', '급여제공 안내', 3, 0, [[C, '급여제공계획서 부본(또는 사본)을 발급받고, 급여제공범위 및 급여외행위에 대해 안내를 받는다.'], [C, '직원의 인권보호에 대해 안내를 받는다.']]],
      [11, '수급자존중', '방문상담 관리', 4, 0, [[O, '모든 수급자(보호자)와 매월 방문상담을 실시한다.'], [O, '모든 수급자(보호자)에게 연 1회 이상 상담결과를 반영하여 급여를 제공한다.']]],
      [12, '수급자존중', '시간준수', 2, 0, SAME.time], [13, '수급자존중', '정보제공', 1, 0, SAME.info],
      [14, '수급자존중', '노인인권보호', 5, 0, [[O, '모든 직원에게 노인인권교육을 반기별 1회 이상 실시한다.'], [S, '모든 직원은 노인인권교육의 주요내용을 알고 있다.'], [C, SAME.eight], [C, '모든 수급자는 급여를 이용하는 모든 과정에서 직원으로부터 존중받는다.'], [O, '개인정보 관련 자료 보관함에 잠금장치가 되어 있다.']]],
      [15, '서비스제공', '욕구사정', 2, 0, SAME.assess], [16, '서비스제공', '위험도 평가', 6, 0, SAME.risk],
      [17, '서비스제공', '급여제공계획 수립 및 제공', 6, 0, [[O, '기관에서 실시한 욕구사정, 낙상평가, 욕창평가, 인지기능 평가 및 개별욕구 등을 반영한 수급자별 급여제공계획을 연 1회 이상 수립한다.'], [O, '모든 급여제공계획에 대해 수급자 또는 보호자에게 설명하고 확인서명을 받아 급여제공 시작일까지 공단에 통보한다.'], [O, '급여제공계획에 따라 급여를 제공하고 기록한다.'], [S, '요양보호사는 서비스 제공 전 시설장(사회복지사)으로부터 수급자의 급여제공계획에 대해 설명을 듣고 숙지한다.'], [S, '요양보호사는 수급자의 신체기능 유지·향상을 위한 급여를 제공한다.']]],
      [18, '서비스제공', '급여제공 계획변경', 7, 0, [[O, '급여제공계획의 변경이 필요한 경우 그 사유를 기록하고, 변경된 급여제공계획에 따라 급여를 제공한다.'], [O, '변경된 급여제공계획에 대해 수급자 또는 보호자에게 설명하고 확인 서명을 받아 급여제공 시작일까지 공단에 통보한다.'], [S, '요양보호사는 급여를 제공하고 있는 수급자의 급여제공계획 변경이 필요한 경우를 숙지하고 있으며, 급여제공계획 재작성을 기관에 요청한다.']]],
      [19, '서비스제공', '직원변경', 6, 0, SAME.change], [20, '서비스제공', '응급상황 대응', 5, 1, SAME.emergency],
      [21, '서비스제공', '수급자 낙상예방', 5, 1, [[S, '직원은 수급자에게 발생하는 낙상의 요인을 종류별로 상세히 알고 있다.'], [S, '직원은 낙상 예방 방법을 알고 있다.']]],
      [22, '서비스제공', '수급자 인지돌봄', 2, 1, SAME.dementia],
      [23, '서비스결과', '사례관리', 5, 0, [[O, '사례관리 회의를 반기별 1회 이상 실시한다.'], [O, '사례관리 계획에 따라 사례관리 회의 다음날부터 30일 이내에 급여 등에 반영하고, 평가를 실시한다.']]],
      [24, '서비스결과', '급여제공 결과평가', 8, 0, [[O, '수급자별 급여제공계획에 따른 급여제공결과를 반기별 1회 이상 정기적으로 평가한다.'], [O, '급여제공 결과평가를 반영한 급여제공계획을 30일 이내에 재작성한다.'], [O, '장기요양급여제공기록지를 주 1회 이상 수급자(보호자)에게 제공한다.'], [O, '급여제공직원은 수급자 상태변화를 주 1회 이상 충실하게 기록한다.']]],
      [25, '서비스결과', '등급현황', 1, 0, [[O, '기관에서 급여제공 후 수급자 등급이 유지·호전된다.']]], [26, '서비스결과', '제도안내', 2, 1, SAME.guide],
    ],
    bath: [
      [1, '기관운영', '운영규정', 2, 0, SAME.rule], [2, '기관운영', '직원 상담관리', 5, 1, SAME.talk], [3, '기관운영', '경력직', 1, 0, SAME.career], [4, '기관운영', '보수교육', 5, 0, SAME.refresher],
      [5, '기관운영', '직원교육', 6, 0, SAME.edu], [6, '기관운영', '직원인권보호', 4, 0, SAME.rights], [7, '기관운영', '직원권익향상', 6, 0, SAME.welfare],
      [8, '기관운영', '목욕장비', 4, 0, [[O, '목욕에 필요한 용품을 구비한다.'], [O, '목욕을 할 때마다 욕조의 소독을 실시하고, 소독일지를 작성한다.']]],
      [9, '기관운영', '질향상 노력', 1, 0, [[O, '기관은 연간 인건비 지출비율을 준수하고 있다.'], [O, '장기요양 제도발전 및 서비스 품질향상을 위한 다양한 사업에 참여한다.'], [O, '경영실태조사에 참여하여 관련자료를 제출한다.']]],
      [10, '서비스제공', '건강검진', 5, 0, SAME.health],
      [11, '서비스제공', '급여제공 안내', 3, 0, [[C, '급여제공범위에 대해 안내를 받는다.'], [C, '직원의 인권보호에 대해 안내를 받는다.']]],
      [12, '서비스제공', '수급자 상담관리', 5, 0, [[O, '모든 수급자(보호자)와 매월 상담을 실시한다.'], [O, '장기요양급여제공기록지를 주 1회 이상 수급자(보호자)에게 제공한다.']]],
      [13, '서비스제공', '시간준수', 2, 0, SAME.time], [14, '서비스제공', '정보제공', 1, 0, SAME.info],
      [15, '서비스제공', '노인인권보호', 6, 0, [[O, '모든 직원에게 노인인권교육을 반기별 1회 이상 실시한다.'], [S, '모든 직원은 노인인권교육의 주요내용을 알고 있다.'], [C, SAME.eight], [C, '모든 수급자는 급여를 이용하는 모든 과정에서 직원으로부터 안전하게 급여를 제공받았다.'], [O, '개인정보 관련 자료 보관함에 잠금장치가 되어 있다.']]],
      [16, '서비스제공', '욕구사정', 2, 0, SAME.assess], [17, '서비스제공', '위험도 평가', 3, 0, SAME.risk],
      [18, '서비스만족도', '급여제공계획 수립 및 제공', 5, 0, [[O, '기관에서 실시한 욕구사정, 낙상평가, 욕창평가, 인지기능 평가 및 개별욕구 등을 반영한 수급자별 급여제공계획을 연 1회 이상 수립한다.'], [O, '모든 급여제공계획에 대해 수급자 또는 보호자에게 설명하고 확인서명을 받아 급여제공 시작일까지 공단에 통보한다.'], [O, '급여제공계획에 따라 급여를 제공하고 목욕 전·후 상태에 대해 기록한다.'], [S, '요양보호사는 서비스 제공 전 시설장(사회복지사)으로부터 수급자의 신체상태 등 목욕 급여 제공 관련 유의사항에 대해 설명을 듣고 숙지한다.']]],
      [19, '서비스만족도', '직원변경', 4, 0, SAME.change],
      [20, '서비스만족도', '목욕 급여제공', 3, 1, [[C, '욕조(목욕차량, 이동용 욕조)는 청결하게 관리가 되어 있어 편안하게 입욕 서비스를 제공받는다.'], [C, '목욕 시 사용하는 위생용품(샴푸, 바디워시 등)은 기관에서 준비한 물품을 사용한다.'], [C, '직원은 목욕 서비스 중 수급자의 불편사항을 확인하고 조치한다.']]],
      [21, '서비스만족도', '응급상황 대응', 8, 1, SAME.emergency],
      [22, '서비스만족도', '수급자 낙상 예방', 5, 1, [[S, '직원은 수급자에게 발생하는 낙상의 요인을 종류별로 상세히 알고 있다.'], [S, '직원은 낙상 예방 방법을 알고 있다.'], [C, '수급자는 목욕과정 및 이동과정에서 낙상이 발생하지 않도록 요양보호사 2인의 부축을 받는다.'], [C, '입욕 시 낙상을 예방하기 위해 높낮이 조절 기능이 있는 욕조를 사용한다.']]],
      [23, '서비스만족도', '수급자 인지돌봄', 4, 1, SAME.dementia],
      [24, '서비스만족도', '성폭력 예방', 6, 1, [[S, '직원은 성폭력 유형과 예방방법에 대해 알고 있다.'], [S, '직원은 성폭력 발생 시 대응방법에 대해 알고 있다.']]],
      [25, '서비스만족도', '제도안내', 4, 1, SAME.guide],
    ],
  };
  const KINDS = { care: '방문요양', bath: '방문목욕' };
  const ITEMS = {};
  Object.keys(RAW).forEach((k) => { ITEMS[k] = RAW[k].map(([no, area, name, pts, isNew, cr]) => ({ no, area, name, pts, isNew: !!isNew, criteria: cr.map(([who, text], i) => ({ key: `${k}:${no}:${i + 1}`, who, text })) })); });

  const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
  const dayNo = (s) => { const [y, m, d] = s.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400000); };
  const flowDate = (x, id) => { const d = ((x.flow || {})[id] || {}).date; return isDate(d) ? d : ''; };
  const within = (date, today, days) => !!date && dayNo(today) - dayNo(date) <= days && date <= today;
  const quarterStart = (today) => `${today.slice(0, 4)}-${String(Math.floor((Number(today.slice(5, 7)) - 1) / 3) * 3 + 1).padStart(2, '0')}-01`;

  /* 이 프로그램에 쌓인 기록으로 지금 확인할 수 있는 기준. 지표 번호가 달라도 같은 기준은 같은 규칙을 쓴다 */
  const AUTO = {
    'care:2:1': 'talk', 'bath:2:1': 'talk', 'care:3:1': 'career', 'bath:3:1': 'career', 'care:9:1': 'health', 'bath:10:1': 'health',
    'care:11:1': 'visit', 'bath:12:1': 'visit', 'care:15:1': 'assess', 'bath:16:1': 'assess', 'care:17:1': 'plan', 'bath:18:1': 'plan', 'care:24:1': 'review',
  };
  const RULES = {
    talk: ['이번 분기에 상담한 요양보호사', 'staff', (s, t) => flowDate(s, 'consult') >= quarterStart(t) && flowDate(s, 'consult') <= t],
    health: ['올해 건강검진을 받은 직원', 'allStaff', (s, t) => flowDate(s, 'health').slice(0, 4) === t.slice(0, 4)],
    visit: ['이번 달에 방문상담을 한 수급자', 'clients', (c, t) => flowDate(c, 'visit').slice(0, 7) === t.slice(0, 7)],
    assess: ['최근 1년 안에 욕구사정을 한 수급자', 'clients', (c, t) => within(flowDate(c, 'assess'), t, 365)],
    plan: ['최근 1년 안에 급여제공계획을 세운 수급자', 'clients', (c, t) => within(flowDate(c, 'plan'), t, 365)],
    review: ['최근 6개월 안에 결과평가를 한 수급자', 'clients', (c, t) => within(flowDate(c, 'review'), t, 183)],
  };
  const monthsBetween = (from, today) => (Number(today.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(today.slice(5, 7)) - Number(from.slice(5, 7)) + 1;

  /* 자동 확인 결과: { label, ok, total, done, miss: [이름] }. 자동으로 볼 수 없는 기준은 null */
  function autoOf(key, data, today) {
    const rule = AUTO[key];
    if (!rule) return null;
    const staff = (data.staff || []).filter((s) => !isDate(s.leave)), boss = (s) => !!(s.ins && s.ins.owner);
    if (rule === 'career') {
      const pool = staff.filter((s) => isDate(s.join) && !boss(s) && monthsBetween(s.join, today) >= 6), hit = pool.filter((s) => monthsBetween(s.join, today) >= 24);
      const pct = pool.length ? Math.round(hit.length / pool.length * 100) : 0;
      return { label: `6개월 이상 근무한 직원 가운데 2년 이상 근무한 직원 ${pct}% (50% 이상이면 충족)`, ok: pool.length > 0 && pct >= 50, total: pool.length, done: hit.length, miss: [] };
    }
    const [label, who, test] = RULES[rule];
    const list = who === 'clients' ? (data.clients || []).filter((c) => !flowDate(c, 'end')) : who === 'staff' ? staff.filter((s) => (s.job || 'caregiver') === 'caregiver' && !boss(s) && (!isDate(s.join) || s.join < quarterStart(today))) : staff;
    const miss = list.filter((x) => !test(x, today)).map((x) => x.name);
    return { label, ok: list.length > 0 && !miss.length, total: list.length, done: list.length - miss.length, miss };
  }

  /* 기준 하나의 상태: 손으로 정한 값이 먼저, 없으면 자동 확인. ok · no · none(확인 전) */
  function stateOf(c, checks, data, today) {
    const m = (checks || {})[c.key];
    if (m && (m.state === 'ok' || m.state === 'no')) return m.state;
    const a = autoOf(c.key, data, today);
    return a ? (a.ok ? 'ok' : 'no') : 'none';
  }
  // 지표 하나: 모든 기준 충족 ok · 하나라도 미충족 no · 그 밖 none. 어림 점수는 기준 수로 고르게 나눈다(매뉴얼의 기준별 배점과 다를 수 있다)
  function itemOf(item, checks, data, today) {
    const st = item.criteria.map((c) => stateOf(c, checks, data, today)), ok = st.filter((x) => x === 'ok').length;
    return { states: st, state: st.includes('no') ? 'no' : ok === st.length ? 'ok' : 'none', score: Math.round(item.pts * ok / st.length * 100) / 100 };
  }
  function summary(kind, checks, data, today) {
    const rows = ITEMS[kind].map((it) => Object.assign({ item: it }, itemOf(it, checks, data, today)));
    const n = (k) => rows.filter((r) => r.state === k).length;
    return { rows, total: ITEMS[kind].reduce((a, it) => a + it.pts, 0), score: Math.round(rows.reduce((a, r) => a + r.score, 0) * 100) / 100, ok: n('ok'), no: n('no'), none: n('none') };
  }

  LTC.evals = { KINDS, ITEMS, autoOf, stateOf, itemOf, summary };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
