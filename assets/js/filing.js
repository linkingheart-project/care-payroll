/* 4대보험 자격취득·상실 신고서에 적을 값을 만든다. 화면과 무관한 순수 함수만 둔다.
   서식: 국민건강보험법 시행규칙 별지 제6호(2025. 12. 1. 개정), 제8호(2022. 10. 26. 개정) */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  const { num, WEEKS, monthIndex, employedRatio } = LTC;
  const PER_PAGE = 4; // 서식 한 장에 적는 사람 수

  // 한국고용직업분류(KECO 2025) 소분류 부호. 취득 신고서 4쪽 별지
  const JOB_CODE = {
    caregiver: '550', social: '231', nurse: '304', nurseaide: '307', therapist: '306', dental: '306', director: '013',
    office: '026', cook: '531', driver: '622', cleaner: '561',
  };
  const dots = (date) => (date ? date.replace(/-/g, '.') : '');
  const comma = (n) => (n ? Math.round(n).toLocaleString('ko-KR') : '');
  const monthOf = (i) => `${Math.floor(i / 12)}-${String(i % 12 + 1).padStart(2, '0')}`;

  /* 그해 1월(그해 입사했으면 입사한 달)부터 to까지 받은 과세 급여. 빠진 달이 있으면 신고서에 적을 수 없으니 null */
  function yearPay(data, staff, to, compute) {
    const year = to.slice(0, 4);
    if (!staff.join && !data.months[year + '-01']) return null;
    let first = monthIndex(year + '-01');
    if (staff.join && staff.join.slice(0, 4) === year) first = monthIndex(staff.join);
    let sum = 0, months = 0;
    for (let i = first; i <= monthIndex(to); i++) {
      const ym = monthOf(i);
      if (!data.months[ym] || !(employedRatio(staff, ym) > 0)) return null;
      const p = compute(ym).pays.find((x) => x.staff.id === staff.id);
      if (!p || !p.gross) return null;
      sum += p.taxable; months += 1;
    }
    return months ? { sum, months } : null;
  }

  /* 근로계약대로 한 달을 일했을 때의 급여와 근무시간. 취득 신고서의 월 소득액과 1주 소정근로시간에 쓴다.
     가족요양 60분은 월 20회(20시간), 90분은 월 30회(45시간), 일반요양은 월 20회(180분 60시간, 120분 40시간)로 본다.
     그 밖의 서비스는 그달 실적 그대로 둔다. 가족요양·일반요양을 하지 않은 직원은 null */
  const STANDARD = { family: { 60: 20, 90: 30 }, care: 20 };
  const standardCount = (service, code) => (service === 'family' ? STANDARD.family[code] || 20 : service === 'care' ? STANDARD.care : 0);
  function contractMonth(data, staff, ym) {
    const month = data.months[ym];
    if (!month) return null;
    const mine = (v) => v.staffId === staff.id && !v.rejected && (v.service === 'family' || v.service === 'care');
    // 수급자와 서비스마다 그달에 가장 많이 한 시간(분)을 계약으로 본다
    const groups = {};
    (month.visits || []).filter(mine).forEach((v) => {
      const g = groups[`${v.clientId}|${v.service}`] = groups[`${v.clientId}|${v.service}`] || {};
      g[v.code] = g[v.code] || { v, count: 0 };
      g[v.code].count += num(v.count);
    });
    const keys = Object.keys(groups);
    let standard = keys.map((k) => {
      const best = Object.values(groups[k]).sort((a, b) => b.count - a.count)[0].v;
      const { hours, rejected, ...rest } = best;
      return Object.assign(rest, { id: `std-${k}`, count: standardCount(best.service, String(best.code)), sunday: 0, holiday: 0, night: 0 });
    });
    // 급여계약에 있는데 그달에 일한 기록이 없는 서비스도 계약대로 한 달을 일한 것으로 넣는다
    const any = data.clients.find((c) => !['1', '2'].includes(String(c.grade))) || data.clients[0];
    const done = (c) => standard.some((v) => v.service === c.target && String(v.code) === String(c.code) && (!c.clientId || v.clientId === c.clientId));
    standard = standard.concat(Object.values(LTC.termsAt(staff, ym)).filter((c) => (c.target === 'family' || c.target === 'care') && c.code && !done(c))
      .map((c, i) => ({ id: `std-c${i}`, staffId: staff.id, clientId: c.clientId || (any && any.id), service: c.target, code: c.code, count: standardCount(c.target, String(c.code)), sunday: 0, holiday: 0, night: 0 }))
      .filter((v) => v.clientId && data.clients.some((c) => c.id === v.clientId)));
    if (!standard.length) return null;
    const work = Object.assign({}, month.work); delete work[staff.id];
    const { snapshot, ...open } = month;
    // 입사한 달도 한 달을 다 일한 것으로 본다
    const whole = staff.join && staff.join.slice(0, 7) === ym ? Object.assign({}, staff, { join: `${ym}-01` }) : staff;
    const copy = Object.assign({}, data, {
      staff: data.staff.map((s) => (s.id === staff.id ? whole : s)),
      months: Object.assign({}, data.months, { [ym]: Object.assign(open, { closed: null, work, visits: (month.visits || []).filter((v) => !mine(v)).concat(standard) }) }),
    });
    const p = LTC.computeMonth(copy, ym).pays.find((x) => x.staff.id === staff.id);
    return p ? { taxable: p.taxable, hours: p.insured.hours } : null;
  }

  /* 한 사람의 신고 한 줄. why가 여럿이면(국민연금 가입, 고용보험 가입) 한 줄로 합친다.
     need: 프로그램이 알 수 없어 직접 적어야 하는 칸 */
  function rowOf(type, p, filings, data, compute) {
    const kinds = new Set(filings.flatMap((f) => f.kinds));
    const f = filings[0], s = p.staff, has = (k) => kinds.has(k);
    const row = { type, id: s.id, key: `${type}:${s.id}`, name: s.name, np: has('np'), hi: has('hi'), ei: has('ei'), wc: has('wc'), rrn: '', date: dots(f.date), need: ['rrn'] };
    const code = Object.assign({}, ...filings.map((x) => x.code));
    if (type === 'join') {
      const owner = !!LTC.insuranceOf(s).owner, director = s.job === 'director' || owner, work = has('ei') || has('wc');
      // 근로계약 기준 금액이 있으면 그것을, 없으면 그달 급여를 한 달 치로 고쳐 쓴다. 10원 미만은 버린다
      const deal = contractMonth(data, s, p.ym);
      const monthly = deal ? deal.taxable : p.ratio < 1 ? p.taxable / p.ratio : p.taxable;
      const hours = deal ? deal.hours : p.insured.hours;
      Object.assign(row, {
        nation: '', visa: '', ceoYes: owner, ceoNo: !director, income: comma(Math.floor(monthly / 10 + 1e-9) * 10),
        npCode: has('np') ? code.np || '01' : '', npWant: false, hiCode: '', hiCut: '', dependent: false,
        contractYes: false, contractNo: false, jobCode: work ? JOB_CODE[s.job] || '' : '',
        weekly: work ? String(Math.round((num(s.weekly) || hours / WEEKS) * 10) / 10) : '', end: '',
        // 고용보험 없이 산재만 신고하는 월 60시간 미만 근로자
        charge: has('wc') && !has('ei') && p.insured.hours < 60 ? '51' : '', chargeWhy: has('wc') && !has('ei') && p.insured.hours < 60 ? '10' : '',
      });
      row.need.push('income', 'date');
      if (has('hi')) row.need.push('hiCode');
      if (work) row.need.push('jobCode', 'weekly', 'contract');
      if (director) row.need.push('ceo');
      return row;
    }
    // 달의 첫날 상실이면 그 전달까지, 퇴사면 퇴사한 달까지 받은 급여를 적는다
    const last = f.why === 'quit' ? p.ym : monthOf(monthIndex(p.ym) - 1);
    const pay = last.slice(0, 4) === p.ym.slice(0, 4) ? yearPay(data, s, last, compute) : null;
    const total = pay ? comma(pay.sum) : '';
    const work = has('ei') || has('wc');
    Object.assign(row, {
      tel: '', npCode: has('np') ? code.np || '' : '', npWant: false, hiCode: has('hi') ? code.hi || '' : '',
      pay: has('hi') ? total : '', months: has('hi') && pay ? String(pay.months) : '', prevPay: '', prevMonths: '',
      reason: work ? f.reason || '' : '', why: has('ei') ? code.ei || '' : '', eiPay: has('ei') ? total : '', wcPay: has('wc') ? total : '', eiPrev: '', wcPrev: '',
    });
    row.need.push('date', 'tel');
    if (has('hi')) row.need.push('pay', 'months');
    if (work) row.need.push('reason', 'why');
    if (has('ei')) row.need.push('eiPay');
    if (has('wc')) row.need.push('wcPay');
    return row;
  }

  const kindKey = (r) => ['np', 'hi', 'ei', 'wc'].filter((k) => r[k]).join('+');
  // 서식 맨 위의 [√]는 한 장에 하나씩이라, 신고할 보험이 같은 사람끼리 네 명씩 묶는다
  function pagesOf(rows) {
    const groups = {};
    rows.forEach((r) => { (groups[kindKey(r)] = groups[kindKey(r)] || []).push(r); });
    return Object.values(groups).sort((a, b) => b.length - a.length)
      .flatMap((list) => Array.from({ length: Math.ceil(list.length / PER_PAGE) }, (_, i) => list.slice(i * PER_PAGE, (i + 1) * PER_PAGE)));
  }

  LTC.filing = { rowOf, pagesOf, yearPay, contractMonth, JOB_CODE, PER_PAGE };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
