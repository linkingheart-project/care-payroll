/* 수급자 전 과정: 상담부터 종결까지 열 단계와 할 일. 화면과 무관한 순수 함수만 둔다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  const STAGES = [
    ['consult', '상담·접수', '이용 상담을 하고 접수한 날'],
    ['contract', '계약', '장기요양급여 이용 계약을 맺은 날'],
    ['assess', '욕구사정·위험도', '욕구사정과 낙상·욕창 위험도를 평가한 날'],
    ['plan', '급여제공계획', '급여제공계획서를 세우고 설명한 날'],
    ['service', '서비스', '첫 서비스를 시작한 날'],
    ['visit', '방문상담', '가장 최근에 방문(전화) 상담을 한 날'],
    ['claim', '청구·수납', '가장 최근에 청구하고 본인부담금을 받은 날'],
    ['review', '재사정·결과평가', '가장 최근에 재사정과 급여제공 결과평가를 한 날'],
    ['renew', '인정 갱신', '인정 유효기간을 갱신한 날'],
    ['end', '종결', '이용을 마친 날'],
  ].map(([id, label, hint]) => ({ id, label, hint }));
  const RENEW_DAYS = 90; // 인정 유효기간이 이만큼 남으면 알린다

  const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
  const dayNo = (s) => { const [y, m, d] = s.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400000); };
  // today부터 date까지 남은 날. 지났으면 음수, 날짜가 없으면 null
  const daysTo = (date, today) => (isDate(date) && isDate(today) ? dayNo(date) - dayNo(today) : null);
  const doneAt = (c, id) => { const r = (c.flow || {})[id]; return r && isDate(r.date) ? r.date : ''; };
  const ended = (c) => !!doneAt(c, 'end');

  /* 단계마다 done(기록함) · now(지금 할 차례) · due(기한이 다가옴) · todo(아직) */
  function states(c, today) {
    const left = daysTo(c.certTo, today), over = ended(c);
    let found = false;
    return STAGES.map((s) => {
      const date = doneAt(c, s.id);
      let state = date ? 'done' : 'todo';
      if (s.id === 'renew') {
        // 갱신한 뒤에 넣은 새 유효기간이 넉넉하면 끝난 것으로 본다
        if (!over && left !== null && left <= RENEW_DAYS) state = 'due';
      } else if (s.id !== 'end' && !date && !found && !over) { state = 'now'; found = true; }
      return { id: s.id, label: s.label, hint: s.hint, date, memo: ((c.flow || {})[s.id] || {}).memo || '', state };
    });
  }

  /* 이 수급자에게 지금 해야 할 일. level: err(바로 고칠 것) · warn(기한이 다가옴) · info(다음 단계 안내) */
  function todos(c, today) {
    if (ended(c)) return [];
    const out = [], left = daysTo(c.certTo, today);
    if (!c.grade) out.push({ level: 'err', text: '등급이 비어 있습니다' });
    if (!c.copay) out.push({ level: 'err', text: '본인부담 구분이 비어 있습니다' });
    if (left !== null && left < 0) out.push({ level: 'err', text: `인정 유효기간이 ${-left}일 지났습니다 (${c.certTo})` });
    else if (left !== null && left <= RENEW_DAYS) out.push({ level: 'warn', text: `인정 유효기간이 ${left}일 남았습니다 (${c.certTo})` });
    const now = states(c, today).find((s) => s.state === 'now');
    if (now) out.push({ level: 'info', text: `다음 단계: ${now.label}` });
    return out;
  }

  // end(종결) · err · warn · ok
  function status(c, today) {
    if (ended(c)) return 'end';
    const t = todos(c, today);
    return t.some((x) => x.level === 'err') ? 'err' : t.some((x) => x.level === 'warn') ? 'warn' : 'ok';
  }

  /* 다시 이용 시작(재입소): 지난 이용 기간과 그때의 단계 기록을 past에 남기고, 새 계약일부터 단계를 다시 밟는다 */
  function reopen(c, date) {
    const flow = c.flow || {}, from = doneAt(c, 'service') || doneAt(c, 'contract') || doneAt(c, 'consult');
    const past = (Array.isArray(c.past) ? c.past : []).concat({ from, to: doneAt(c, 'end'), flow });
    return Object.assign({}, c, { past, flow: isDate(date) ? { contract: { date, memo: '다시 이용 시작' } } : {} });
  }

  /* 등급·본인부담 구분·인정 유효기간이 바뀌면 이력에 남긴다(처음 넣는 것은 남기지 않는다) → 남긴 건수 */
  const TRACK = [['grade', '등급'], ['copay', '본인부담 구분'], ['certTo', '인정 유효기간 끝']];
  function track(c, next, today) {
    let n = 0;
    TRACK.forEach(([k, label]) => { const from = c[k] || '', to = next[k] || ''; if (from && to && from !== to) { c.history = (c.history || []).concat({ at: today, field: k, label, from, to }); n += 1; } });
    return n;
  }
  /* 청구자료(달마다 넣은 방문)에서 그 수급자의 급여 종류와 담당 직원을 찾는다. 고른 달에 없으면 그 앞의 가장 가까운 달, 그것도 없으면 가장 최근 달.
     → { ym, items: [{ service, code, staffIds, count }] } 또는 null. code는 그달에 가장 많이 한 시간 */
  function svcInfo(clientId, months, ym) {
    const has = (k) => ((months[k] || {}).visits || []).some((v) => v.clientId === clientId);
    const keys = Object.keys(months || {}).filter(has).sort(), at = keys.filter((k) => k <= ym).pop() || keys[keys.length - 1];
    if (!at) return null;
    const by = {};
    months[at].visits.filter((v) => v.clientId === clientId).forEach((v) => { const g = by[v.service] = by[v.service] || { service: v.service, codes: {}, staffIds: [], count: 0 }, n = Number(v.count) || 0;
      g.codes[v.code] = (g.codes[v.code] || 0) + n; g.count += n; if (v.staffId && !g.staffIds.includes(v.staffId)) g.staffIds.push(v.staffId); });
    const ORDER = ['care', 'family', 'bath', 'nurse'];
    return { ym: at, items: Object.values(by).sort((a, b) => ORDER.indexOf(a.service) - ORDER.indexOf(b.service)).map((g) => ({ service: g.service, code: Object.keys(g.codes).sort((a, b) => g.codes[b] - g.codes[a])[0] || '', staffIds: g.staffIds, count: g.count })) };
  }
  /* 가족요양 90분을 산정할 수 있는 사유 (고시 제23조제6항) 와 가족요양 공통 확인 사항 (제23조제2항·제3항) */
  const FAM_WHY = [['spouse65', '65세 이상인 요양보호사가 그 배우자에게 제공'], ['behavior', '수급자에게 폭력성향·피해망상·부적절한 성적 행동 같은 문제행동이 있음 (인정조사표 행동변화영역)']];
  const FAM_CHECK = [['told', '수급자와 요양보호사의 가족관계를 공단에 통보함'], ['job', '요양보호사가 다른 직장에서 월 160시간 이상 일하지 않음을 확인함']];
  const FAM_REL = ['배우자', '자녀', '며느리·사위', '부모', '형제·자매', '손자녀', '그 밖의 친족'];
  LTC.clientFlow = { svcInfo, FAM_WHY, FAM_CHECK, FAM_REL, STAGES, RENEW_DAYS, daysTo, states, todos, status, ended, reopen, track, TRACK };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
