/* 옮겨 온 급여대장이 있는 지난 달: 계산한 급여 대신 그때 급여대장의 금액을 쓴다. 저장 자료는 바꾸지 않는다.
   - 2025년까지는 언제나, 그 뒤는 급여계약이 있는 직원이 한 명도 없는 달만. 여기서 마감한 달은 마감한 금액 그대로 둔다
   - over는 화면과 무관한 순수 함수, put은 보관한 급여대장을 읽어 얹는다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {}, UNTIL = '2025-12', sum = (l, f) => l.reduce((a, x) => a + (Number(f(x)) || 0), 0), total = (o) => sum(Object.values(o || {}), (v) => v);
  const LINE = [['base', /^기본급/], ['juhyu', /주휴/], ['annual', /연차/], ['meal', /식대|식비|중식/], ['car', /차량|자가운전/], ['eisup', /고용.*지원/], ['longevity', /장기근속/], ['severe', /중증/], ['ot', /연장/], ['night', /야간/], ['hol', /휴일|공휴/]], DED = [['np', /^국민연금/], ['hi', /^건강/], ['ltc', /^장기요양/], ['ei', /^고용/], ['ltax', /^지방소득|^주민세/], ['tax', /소득세/]];
  const keyOf = (list, label, rest) => (list.find(([, re]) => re.test(label)) || [rest])[0], free = (label) => /비과세|식대|식비|중식|차량|자가운전/.test(label);
  const applies = (m) => !m.month.closed && (m.ym <= UNTIL || !m.pays.some((p) => p.gross > 0));

  /* 한 사람: 계산한 줄 p(없으면 빈 줄)에 급여대장 한 줄 x를 얹는다 */
  function person(p, x, ym, staff) {
    const lines = Object.entries(x.pay || {}).filter(([, v]) => v).map(([label, amount]) => { const key = keyOf(LINE, label, 'allow'), l = { key, label, amount, calc: '급여대장' }; if (free(label)) l.nontax = 1; if (key === 'longevity') l.grant = amount; return l; });
    const deductions = Object.entries(x.ded || {}).filter(([, v]) => v).map(([label, amount]) => ({ key: keyOf(DED, label, 'other'), label, amount })), ded = (k) => sum(deductions.filter((d) => d.key === k), (d) => d.amount), org = Object.entries(x.org || {}), boss = (k) => sum(org.filter(([l]) => !/퇴직/.test(l) && keyOf(DED, l, 'wc') === k), ([, v]) => v);
    const worker = { np: ded('np'), hi: ded('hi'), ltc: ded('ltc'), ei: ded('ei') }, employer = { np: boss('np'), hi: boss('hi'), ltc: boss('ltc'), ei: boss('ei'), wc: boss('wc') }, severance = sum(org.filter(([l]) => /퇴직/.test(l)), ([, v]) => v), nontax = sum(lines.filter((l) => l.nontax), (l) => l.amount), long = sum(lines.filter((l) => l.key === 'longevity'), (l) => l.amount), base = sum(lines.filter((l) => l.key === 'base'), (l) => l.amount), tax = ded('tax'), localTax = ded('ltax');
    worker.total = total(worker); employer.total = total(employer);
    return Object.assign({ terms: {}, ym, ratio: 1, copayBy: {}, serviceHours: {}, officeHours: 0, revenue: 0, insured: {}, specialHours: { ot: 0, night: 0, holiday: 0 } }, p || {}, {
      staff, ledger: true, noPay: false, fixes: 0, services: [], without: [], copay: 0, plainJuhyu: 0, filings: [], warnings: [], lines, deductions, gross: x.sum, deducted: x.cut, net: x.net, worker, employer, tax, localTax, others: x.cut - worker.total - tax - localTax, nontax, taxable: x.sum - nontax,
      severance, laborCost: x.sum + employer.total + severance, workedHours: x.h || 0, hours: x.h || 0, ordinary: Math.round(base / (x.k === '월급제' ? 209 : x.h || 209)), longevity: long ? { amount: long } : null, grants: long });
  }

  /* 한 달: rows 급여대장 줄(아직 안 왔으면 null), all 달 합계 {h, sum, cut, net, org}, staff 직원 명단 */
  function over(m, rows, all, staff) {
    const have = {}; m.pays.forEach((p) => { have[p.staff.id] = p; }); const T = all || {}, worked = m.pays.filter((p) => p.workedHours > 0);
    let pays = [], cost; const seen = new Set();
    if (rows) {
      pays = rows.map((x, i) => { const s = (x.id && !seen.has(x.id) && (staff || []).find((y) => y.id === x.id)) || null; if (s) seen.add(s.id); return person(s && have[s.id], x, m.ym, s || { id: `old-${i}`, name: x.n, job: ((LTC.JOBS || []).find((j) => String(x.job || '').startsWith(j.label)) || {}).id || 'caregiver', ins: {}, payType: x.k === '월급제' ? 'monthly' : 'hourly' }); });
      cost = { wage: sum(pays, (p) => p.gross), employer: sum(pays, (p) => p.employer.total), severance: sum(pays, (p) => p.severance) };
    } else cost = { wage: T.sum || 0, employer: T.org || 0, severance: 0 };
    // 방문한 시간만큼 서비스마다 인건비를 나눈다. 방문 기록이 없는 직원은 담당 유형으로 본다
    const services = {}; Object.keys(m.services || {}).forEach((k) => { services[k] = Object.assign({}, m.services[k], { labor: 0, careLabor: 0 }); }); let common = 0;
    pays.forEach((p) => { const job = (LTC.JOBS || []).find((j) => j.id === p.staff.job) || { careWorker: true }, hs = Object.entries(p.serviceHours || {}).filter(([, h]) => h > 0), n = sum(hs, ([, h]) => h); if (!job.careWorker && !n) { common += p.laborCost; return; }
      (n ? hs : [[p.staff.unit || 'care', 1]]).forEach(([k, h]) => { const s = services[k] = services[k] || { id: k, revenue: 0, added: 0, labor: 0, careLabor: 0, hours: 0, count: 0 }, v = p.laborCost * h / (n || 1); s.labor += v; if (job.careWorker) s.careLabor += v; }); });
    const ratios = (m.ratios || []).map((r) => { const labor = sum(r.id === 'care' ? ['care', 'family'] : [r.id], (k) => (services[k] || {}).careLabor); return Object.assign({}, r, { labor, pct: r.revenue ? Math.round(labor / r.revenue * 1000) / 10 : null }); });
    const long = sum(pays, (p) => (p.longevity || {}).amount), had = (m.revenueParts || {}).longevity || 0, R = m.revenue || {}, revenue = Object.assign({}, R, { grants: (R.grants || 0) - had + long, total: (R.total || 0) - had + long }); pays.forEach((p) => { p.revenue = (p.revenue || 0) + ((p.longevity || {}).amount || 0); });
    cost.labor = cost.wage + cost.employer + cost.severance; cost.expenses = (m.cost || {}).expenses || 0; cost.total = cost.labor + cost.expenses; const profit = revenue.total - cost.total, n = rows ? rows.length : 0;
    return Object.assign({}, m, { ledger: { wait: !rows, n, miss: rows ? worked.filter((p) => !seen.has(p.staff.id)).map((p) => p.staff.name) : [] }, part: rows ? worked.filter((p) => seen.has(p.staff.id)).length * 2 < n : worked.length === 0, pays, noPay: 0, services, ratios, commonLabor: common, revenue, revenueParts: Object.assign({}, m.revenueParts, { longevity: long }), cost, profit, margin: revenue.total ? profit / revenue.total : null, net: rows ? sum(pays, (p) => p.net) : T.net || 0, warnings: (m.warnings || []).filter((w) => !w.staffId && !/급여/.test(w.tag || '')), hasData: true });
  }
  /* 보관한 급여대장이 있으면 얹는다. 내용이 아직이면 합계만 쓰고, 다 오면 화면을 다시 그린다 */
  function put(m) {
    const A = LTC.arch, meta = A && A.at('wage', m.ym); if (!meta || !applies(m)) return m; const rows = A.peek('wage', m.ym), out = over(m, rows, meta.sum, LTC.store.data.staff);
    if (!rows) { out.ledger.bad = A.lost('wage', m.ym); if (!out.ledger.bad) A.get('wage', m.ym).then(() => { if (LTC.ui) LTC.ui.render(); }); } return out;
  }
  const is = (ym) => !!(LTC.arch && LTC.arch.at('wage', ym)) && ym <= UNTIL && !((LTC.store.data.months || {})[ym] || {}).closed;
  LTC.pastPay = { UNTIL, is, applies, person, over, put };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
