/* 모니터링 자가진단: 방문요양 사회복지사 등 배치 가산 점검항목(2026년 장기요양 서비스 모니터링 매뉴얼). 화면과 무관한 순수 함수만 둔다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  // must: 점검결과가 N이면 최종결과가 부적정이 되는 항목, upper: 대상 여부만 보는 상위항목(결과점수에 넣지 않음), needs: 그 상위항목이 Y일 때만 점검
  const ITEMS = [
    { n: 1, t: '신고된 직종별 종사자는 직종에 맞는 업무를 수행하는가?', must: 1 },
    { n: 2, t: '직종별 종사자의 전산에 등록한 근무인원과 실제 근무인원이 일치하는가?', must: 1 },
    { n: 3, t: '직종별 종사자의 전산에 등록한 근무시간과 실제 근무시간이 일치하는가?', must: 1 },
    { n: 4, t: '팀장급 요양보호사 가산을 받고 있는가?', upper: 1 },
    { n: 5, t: '팀장급 요양보호사는 자격기준(실무경력 5년: 월 60시간 이상 근무한 기간이 60개월)을 충족하는가?', must: 1, needs: 4 },
    { n: 6, t: '사회복지사 등은 각 작성항목별(욕구사정, 급여제공계획, 상담 등)로 업무수행일지를 작성하는가?' },
    { n: 7, t: '사회복지사 등은 가산을 받은 각 급여종류별로 업무수행일지를 작성하는가?', must: 1 },
    { n: 8, t: '사회복지사 등은 모든 수급자의 가정을 월 1회 이상 급여제공시간 중 방문하여 상담 업무를 수행하는가?' },
    { n: 9, t: '사회복지사 등은 매월 방문상담에서 누락된 수급자 가정을 최소 3개월 이내에 1회 이상 방문하여 급여관리업무를 수행하는가?', must: 1 },
    { n: 10, t: '사회복지사 등의 실제 방문비율은 청구한 방문비율에 일치하는가?', must: 1 },
    { n: 11, t: '사회복지사 등은 20분 이상 방문상담(급여관리업무)을 수행하는가?' },
    { n: 12, t: '요양보호사의 서비스 수준에 만족하는가?' },
    { n: 13, t: '사회복지사 등은 매월 방문하여 업무수행을 하는가?' },
    { n: 14, t: '사회복지사 등의 방문업무 상담에 만족하는가?' },
    { n: 15, t: '기관은 모니터링 실시 월의 직전 6개월 동안 매월 자가진단을 실시하는가? (신규기관은 가산을 적용받은 월부터 지속적으로)' },
  ];
  const JOBS = ['시설장', '사무국장', '사회복지사', '대표자', '간호사', '기타'];
  const shift = (ym, by) => { const d = new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1 + by, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
  const addMonth = (ym) => shift(ym, -2);   // 자가진단 월의 전전월이 가산적용 월
  const active = (it, ans) => !it.needs || ans[it.needs] === 'Y';
  /* 결과: 점검항목 Y 비중 60% 이상이면 적정. must 항목이 N이면 비중과 무관하게 부적정 */
  function judge(ans) {
    ans = ans || {};
    const scored = ITEMS.filter((it) => !it.upper && active(it, ans)), open = ITEMS.filter((it) => active(it, ans) && !ans[it.n]).map((it) => it.n);
    const y = scored.filter((it) => ans[it.n] === 'Y').length, ratio = scored.length ? Math.round((y / scored.length) * 100) : 0, failed = scored.filter((it) => it.must && ans[it.n] === 'N').map((it) => it.n);
    return { done: !open.length, open, ratio, failed, ok: !open.length && ratio >= 60 && !failed.length };
  }
  const statusOf = (rec) => { if (!rec) return 'none'; const j = judge(rec.ans); return !j.done ? 'draft' : rec.reg ? (j.ok ? 'ok' : 'bad') : 'ready'; };
  /* 우리 기록으로 보는 참고 숫자: 가산적용 월에 급여를 이용한 수급자 가운데 업무수행일지가 있는 사람 */
  function hint(data, ym) {
    const visits = (((data.months || {})[ym] || {}).visits || []), ids = {}; visits.forEach((v) => { ids[v.clientId] = 1; });
    const all = Object.keys(ids), duty = (data.notes || []).filter((r) => r.type === 'duty' && String(r.date).slice(0, 7) === ym);
    const seen = {}; duty.forEach((r) => { seen[r.clientId] = 1; });
    return { clients: all.length, visited: all.filter((id) => seen[id]).length, missing: all.filter((id) => !seen[id]), records: duty.length, kinds: Array.from(new Set(duty.map((r) => r.kind || '방문요양'))) };
  }
  /* 15번: 직전 6개월 자가진단 등록 수 */
  const streak = (recs, ym) => [1, 2, 3, 4, 5, 6].filter((i) => { const r = (recs || {})[shift(ym, -i)]; return r && r.reg; }).length;
  LTC.selfcheck = { ITEMS, JOBS, shift, addMonth, active, judge, statusOf, hint, streak };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
