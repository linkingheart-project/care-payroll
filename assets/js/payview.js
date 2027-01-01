/* 직원 급여 화면에 쓰는 모으기. 급여 계산은 engine.js가 하고 여기서는 결과를 나누고 묶기만 한다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {}, { num, sum } = LTC;
  const byName = (a, b) => a.name.localeCompare(b.name, 'ko');
  const jobOf = (s) => (LTC.JOBS.find((j) => j.id === s.job) || LTC.JOBS[0]);
  const formOf = (s) => (s.payType === 'monthly' ? '월급' : '시급');
  const monthsOf = (year) => Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`);
  const group = (l) => (l.key.startsWith('base') || l.key === 'absent' || l.key.startsWith('visit-') ? 'base' : ['juhyu', 'annual-in', 'annual'].includes(l.key) ? 'rest' : 'extra');

  /* 이달 급여 한 줄. 지급은 base+rest+extra, 공제는 ins+tax+others로 딱 맞는다 */
  function payRows(m) {
    const book = m.month.payout || {}, slips = m.month.slips || {}, retire = m.month.retire || {};
    const state = (x, now) => (!x ? 'none' : num(x.amount) !== now ? 'diff' : 'done');
    return m.pays.filter((p) => p.gross || p.deducted || p.workedHours > 0).map((p) => {
      const pay = (g) => sum(p.lines.filter((l) => group(l) === g), (l) => l.amount), ded = (...k) => sum(p.deductions.filter((d) => k.includes(d.key)), (d) => d.amount);
      const ins = ded('np', 'hi', 'ltc', 'ei'), tax = ded('tax', 'ltax'), id = p.staff.id;
      return { id, p, name: p.staff.name, job: jobOf(p.staff).label, form: formOf(p.staff), hours: Math.round(p.workedHours * 10) / 10, base: pay('base'), rest: pay('rest'), extra: pay('extra'), gross: p.gross, ins, tax, others: p.deducted - ins - tax, deducted: p.deducted, net: p.net,
        noPay: p.noPay, slip: slips[id], out: book[id], outState: state(book[id], p.net), save: p.severance, retire: retire[id], retireState: p.severance ? state(retire[id], p.severance) : 'na' };
    }).sort(byName);
  }

  /* 방문 한 줄에 든 기본급만큼의 무게. 계약 금액이 없으면 시간만 본다 */
  function weightOf(p, v, ctx) {
    const code = ((LTC.SERVICES[v.service] || {}).codes || []).find((x) => x.id === String(v.code)), count = num(v.count), hours = num(v.hours) || (code ? code.hours : 1) * count;
    const c = LTC.contractFor(p.terms || {}, v.service, v.code, v.clientId, ctx), own = c && LTC.contractKey(c) !== 'base';
    const once = own ? (c.payType === 'visit' ? num(c.perVisit) : 0) : num(v.service === 'bath' ? p.staff.bathPay : v.service === 'nurse' ? p.staff.nursePay : 0);
    return once ? count * once : hours * (num(own ? c.hourly : p.staff.hourly) || 1);
  }

  /* 수급자별·직원별로 남는 돈.
     직원 급여와 기관 부담은 그 직원이 방문한 몫만큼 수급자에게 나눈다. 나누지 못한 것은 rest에 따로 둔다 */
  function profitRows(m) {
    const by = {}, staff = {}, rest = { revenue: 0, labor: 0 };
    const at = (o, id, name) => (o[id] = o[id] || { id, name, benefit: 0, added: 0, wage: 0, employer: 0 });
    m.visits.forEach(({ v, rev }) => {
      const c = at(by, v.clientId, m.ctx.names[v.clientId] || '지워진 수급자'), n = rev.workers.length;
      c.benefit += rev.benefit; c.added += rev.severe + rev.nurse;
      if (n) rev.workers.forEach((id) => { const p = m.pays.find((x) => x.staff.id === id); if (!p) return; const s = at(staff, id, p.staff.name); s.benefit += rev.benefit / n; s.added += (rev.severe + rev.nurse) / n; });
    });
    m.stays.forEach(({ s, rev }) => { const c = at(by, s.clientId, m.ctx.names[s.clientId] || '지워진 수급자'); c.benefit += rev.total; });
    m.pays.forEach((p) => {
      const id = p.staff.id, own = m.visits.filter((x) => x.rev.workers.includes(id)), visitH = sum(Object.values(p.serviceHours)), extra = p.employer.total + p.severance;
      const grant = sum(p.lines.filter((l) => l.key === 'longevity' || l.key === 'allow'), (l) => l.grant || 0), other = p.staff.payType === 'monthly' ? Math.max(0, p.hours - visitH) : p.officeHours || 0;
      if (p.laborCost || staff[id]) { const s = at(staff, id, p.staff.name); s.wage += p.gross; s.employer += extra; s.added += grant; }
      const w = own.map((x) => weightOf(p, x.v, m.ctx)), all = sum(w, (x) => x), share = all && visitH ? visitH / (visitH + other) : 0;
      if (!share) { rest.labor += p.laborCost; rest.revenue += grant; return; }
      own.forEach((x, i) => { const c = by[x.v.clientId], k = w[i] / all * share; c.wage += p.gross * k; c.employer += extra * k; c.added += grant * k; });
      rest.labor += p.laborCost * (1 - share); rest.revenue += grant * (1 - share);
    });
    rest.revenue += (m.revenueParts || {}).staffing || 0; rest.other = m.revenue.other; rest.expenses = m.cost.expenses;
    const done = (o) => Object.values(o).filter((x) => x.benefit || x.added || x.wage || x.employer).map((x) => { ['benefit', 'added', 'wage', 'employer'].forEach((k) => { x[k] = Math.round(x[k]); }); x.left = x.benefit + x.added - x.wage - x.employer; x.rate = x.benefit + x.added ? x.left / (x.benefit + x.added) : null; return x; }).sort((a, b) => (a.rate === null) - (b.rate === null) || a.rate - b.rate || byName(a, b));
    return { clients: done(by), staff: done(staff), rest };
  }

  /* 장기근속 장려금: 가족요양을 뺀 달마다의 근무시간과 받은 금액 */
  function longRows(data, year, compute) {
    const out = {}, list = monthsOf(year);
    list.forEach((ym, i) => {
      if (!data.months[ym]) return;
      const m = compute(ym); if (!m.hasData) return;
      m.pays.forEach((p) => {
        const s = p.staff, job = jobOf(s), kind = LTC.SERVICES[s.unit || 'care'].kind === 'visit' && s.payType !== 'monthly' ? 'visit' : 'facility';
        if (s.longevity === 'none' || !(job.longevity || (job.longevitySince && ym >= job.longevitySince))) return;
        const hours = Math.round((p.workedHours - (p.serviceHours.family || 0)) * 10) / 10, need = LTC.LONGEVITY.minHours[kind], months = LTC.serviceMonths(s, ym);
        const r = out[s.id] = out[s.id] || { id: s.id, name: s.name, join: s.longevityFrom || s.join || '', cells: Array(12).fill(null), months: 0, total: 0 };
        const amount = sum(p.lines.filter((l) => l.key === 'longevity'), (l) => l.amount);
        r.cells[i] = { hours, need, amount, months, state: amount ? 'done' : !hours ? 'none' : hours < need ? 'short' : 'wait' }; r.months = months; r.total += amount;
      });
    });
    return Object.values(out).sort(byName);
  }

  /* 인건비 비율: 급여 종류마다 열두 달과 한 해 합계. ready가 아니라고 한 달은 급여계약이 덜 된 달이라 뺀다 */
  function ratioRows(data, year, compute, ready) {
    const out = {};
    monthsOf(year).forEach((ym, i) => {
      if (!data.months[ym]) return;
      const m = compute(ym); if (!m.hasData || (ready && !ready(m))) return;
      m.ratios.forEach((x) => { const r = out[x.id] = out[x.id] || { id: x.id, label: x.label, target: x.target, cells: Array(12).fill(null), revenue: 0, labor: 0 }; r.target = x.target; r.cells[i] = x.pct; r.revenue += x.revenue; r.labor += x.labor; });
    });
    return Object.values(out).map((r) => Object.assign(r, { pct: r.revenue ? Math.round(r.labor / r.revenue * 1000) / 10 : null }));
  }

  /* 보수교육비: 이수 기록과 그해 급여에 넣은 보수교육비 */
  const EDU = '보수교육비';
  function eduRows(data, year, dueOf) {
    const paid = {};
    Object.keys(data.months).filter((ym) => ym >= `${year}-01`).sort().forEach((ym) => { const work = data.months[ym].work || {}; Object.keys(work).forEach((id) => (work[id].allow || []).forEach((a) => { if (a.name === EDU && num(a.amount) && (!paid[id] || ym < `${Number(year) + 1}-01`)) paid[id] = { ym, amount: num(a.amount) }; })); });
    return data.staff.map((s) => {
      const rec = (data.snotes || []).filter((r) => r.clientId === s.id && r.type === 'edu' && r.kind === '보수교육' && String(r.date).slice(0, 4) === String(year)).sort((a, b) => (a.date < b.date ? 1 : -1))[0], due = !!dueOf(s), pay = rec || due ? paid[s.id] : null;
      return rec || due ? { id: s.id, name: s.name, rec, pay, state: !rec ? 'todo' : pay ? 'done' : 'pay' } : null;
    }).filter(Boolean).sort(byName);
  }
  // 그달 이 직원의 보수교육비를 이 금액으로 맞춘다. 0이면 지운다. 다른 수당은 그대로 둔다
  function setEdu(month, staffId, amount) {
    const e = month.work[staffId] = month.work[staffId] || {}, rest = (e.allow || []).filter((a) => a.name !== EDU);
    e.allow = amount ? rest.concat({ name: EDU, amount, taxMode: 'tax' }) : rest;
  }

  LTC.payview = { payRows, profitRows, longRows, ratioRows, eduRows, setEdu, jobOf, formOf, monthsOf };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
