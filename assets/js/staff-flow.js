/* 종사자 전 과정: 채용 준비부터 퇴사까지 아홉 단계와 할 일. 화면과 무관한 순수 함수만 둔다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  // auto: 직원 정보에 이미 있는 날짜를 그대로 쓴다(여기서 따로 적지 않는다)
  const STAGES = [
    ['recruit', '채용 준비', '자격증과 범죄경력 등 채용 서류를 확인한 날'],
    ['join', '입사', '입사일. 직원 정보의 입사일을 씁니다', 'join'],
    ['train', '신규 교육', '신규 직원 교육을 한 날'],
    ['work', '근무', '첫 근무를 시작한 날'],
    ['consult', '분기 상담', '가장 최근에 직원 상담을 한 날'],
    ['health', '교육·검진', '가장 최근에 건강검진을 받은 날'],
    ['pay', '급여', '가장 최근에 급여를 지급하고 명세서를 준 날'],
    ['change', '변동', '가장 최근에 계약이나 4대보험 변동을 신고한 날'],
    ['leave', '퇴사', '퇴사일. 직원 관리의 퇴사 처리로 넣습니다', 'leave'],
  ].map(([id, label, hint, auto]) => ({ id, label, hint, auto: auto || '' }));
  const CONSULT_DAYS = 92, HEALTH_DAYS = 365, SOON = 30; // 분기 상담, 연 1회 건강검진, 미리 알리는 날 수

  const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
  const dayNo = (s) => { const [y, m, d] = s.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400000); };
  const since = (date, today) => (isDate(date) && isDate(today) ? dayNo(today) - dayNo(date) : null);
  const dateOf = (s, st) => { const d = st.auto ? s[st.auto] : ((s.flow || {})[st.id] || {}).date; return isDate(d) ? d : ''; };
  const left = (s) => isDate(s.leave);

  /* 단계마다 done(기록함) · now(지금 할 차례) · due(다시 할 때가 됨) · todo(아직) */
  function states(s, today) {
    let found = false;
    return STAGES.map((st) => {
      const date = dateOf(s, st), ago = since(date, today);
      let state = date ? 'done' : 'todo';
      if (!left(s)) {
        if (st.id === 'consult' && ago !== null && ago > CONSULT_DAYS) state = 'due';
        else if (st.id === 'health' && ago !== null && ago > HEALTH_DAYS - SOON) state = 'due';
        else if (!date && !found && st.id !== 'leave') { state = 'now'; found = true; }
      }
      return { id: st.id, label: st.label, hint: st.hint, auto: st.auto, date, memo: st.auto ? '' : ((s.flow || {})[st.id] || {}).memo || '', state };
    });
  }

  /* 지금 해야 할 일. level: err · warn · info */
  function todos(s, today) {
    if (left(s)) return [];
    const out = [], flow = s.flow || {};
    if (!s.join) out.push({ level: 'err', text: '입사일이 비어 있습니다' });
    if (!s.birth) out.push({ level: 'err', text: '태어난 달이 비어 있습니다' });
    const h = since((flow.health || {}).date, today), c = since((flow.consult || {}).date, today);
    if (h !== null && h > HEALTH_DAYS) out.push({ level: 'err', text: `건강검진을 받은 지 1년이 지났습니다 (${flow.health.date})` });
    else if (h !== null && h > HEALTH_DAYS - SOON) out.push({ level: 'warn', text: `건강검진 1년까지 ${HEALTH_DAYS - h}일 남았습니다 (${flow.health.date})` });
    if (c !== null && c > CONSULT_DAYS) out.push({ level: 'warn', text: `직원 상담을 한 지 ${c}일 지났습니다 (${flow.consult.date})` });
    const now = states(s, today).find((x) => x.state === 'now');
    if (now) out.push({ level: 'info', text: `다음 단계: ${now.label}` });
    return out;
  }

  // end(퇴사) · err · warn · ok
  function status(s, today) {
    if (left(s)) return 'end';
    const t = todos(s, today);
    return t.some((x) => x.level === 'err') ? 'err' : t.some((x) => x.level === 'warn') ? 'warn' : 'ok';
  }

  LTC.staffFlow = { STAGES, CONSULT_DAYS, HEALTH_DAYS, states, todos, status };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
