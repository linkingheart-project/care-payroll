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

  /* 한 사람의 신고 한 줄. why가 여럿이면(국민연금 가입, 고용보험 가입) 한 줄로 합친다.
     need: 프로그램이 알 수 없어 직접 적어야 하는 칸 */
  function rowOf(type, p, filings, data, compute) {
    const kinds = new Set(filings.flatMap((f) => f.kinds));
    const f = filings[0], s = p.staff, has = (k) => kinds.has(k);
    const row = { type, id: s.id, key: `${type}:${s.id}`, name: s.name, np: has('np'), hi: has('hi'), ei: has('ei'), wc: has('wc'), rrn: '', date: dots(f.date), need: ['rrn'] };
    const code = Object.assign({}, ...filings.map((x) => x.code));
    if (type === 'join') {
      const owner = !!LTC.insuranceOf(s).owner, director = s.job === 'director' || owner, work = has('ei') || has('wc');
      Object.assign(row, {
        nation: '', visa: '', ceoYes: owner, ceoNo: !director, income: comma(p.ratio < 1 ? Math.round(p.taxable / p.ratio / 10) * 10 : p.taxable),
        npCode: has('np') ? code.np || '01' : '', npWant: false, hiCode: '', hiCut: '', dependent: false,
        contractYes: false, contractNo: false, jobCode: work ? JOB_CODE[s.job] || '' : '',
        weekly: work ? String(Math.round((num(s.weekly) || p.insured.hours / WEEKS) * 10) / 10) : '', end: '',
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

  LTC.filing = { rowOf, pagesOf, yearPay, JOB_CODE, PER_PAGE };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
