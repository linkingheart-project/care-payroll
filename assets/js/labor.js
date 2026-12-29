/* 근로계약서에 적을 값을 만든다. 화면과 무관한 순수 함수만 둔다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  const { num } = LTC;
  const ymd = (d) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || ''); return m ? `${m[1]}년 ${m[2]}월 ${m[3]}일` : ''; };
  const PAY_FORM = { hourly: '시급제', visit: '시급제', monthly: '월급제' };

  /* 급여적용기간에 걸친 급여계약. 하나도 없으면 가진 계약을 모두 쓴다 */
  function dealsIn(staff, from, to) {
    const all = (staff.contracts || []).filter((c) => num(c.payType === 'monthly' ? c.monthly : c.payType === 'visit' ? c.perVisit : c.hourly));
    const a = (from || '').slice(0, 7), b = (to || '').slice(0, 7);
    const hit = all.filter((c) => (!c.from || !b || c.from <= b) && (!c.to || !a || c.to >= a));
    return hit.length ? hit : all;
  }

  /* 계약 하나의 급여 항목: 기본시급·주휴·연차를 최저시급으로 채우고 남는 돈은 계약에 정한 이름(식대 등)으로 */
  function wageOf(c, minWage) {
    const monthly = c.payType === 'monthly', visit = c.payType === 'visit';
    const minutes = num(c.code), h = monthly ? 0 : visit ? (minutes ? minutes / 60 : 1) : 1;
    const amount = num(monthly ? c.monthly : visit ? c.perVisit : c.hourly);
    const s = LTC.splitPay(c, amount, h, minWage);
    const unit = monthly ? '월' : visit ? `1회${minutes ? ` (${minutes}분)` : ''}` : '1시간';
    const rows = [[monthly ? '기본급' : '기본시급', s.wage], ['주휴수당', s.juhyu], ['연차수당', s.annual], [LTC.extraNameOf(c), s.extra]].filter((r) => r[1] > 0);
    (c.adds || []).filter((a) => num(a.amount)).forEach((a) => rows.push([`${a.name || '수당'} (${{ visit: '1회', hour: '1시간', month: '월' }[a.per] || '월'}${a.nontax ? ', 비과세' : ''})`, num(a.amount)]));
    // 표와 같은 단위로 주는 추가 수당은 합계에 더한다 (월급 표의 월 수당, 회당 표의 회당 수당, 시급 표의 시간당 수당)
    const same = monthly ? 'month' : visit ? 'visit' : 'hour';
    const plus = (c.adds || []).filter((a) => (a.per || 'month') === same).reduce((t, a) => t + num(a.amount), 0);
    return { label: LTC.contractLabel(c), unit, amount: amount + plus, rows, form: PAY_FORM[c.payType] || '시급제' };
  }

  /* 직원 한 명의 근로계약서. o: {signed, from, to, workdays, retire}, insured: {np, hi} (이달 급여에서 뗐는지) */
  function laborDoc(staff, org, o, minWage, insured) {
    const i = LTC.insuranceOf(staff), job = (LTC.JOBS.find((j) => j.id === staff.job) || LTC.JOBS[0]).label;
    const wages = dealsIn(staff, o.from, o.to).map((c) => wageOf(c, minWage));
    // 기본급과 따로 매월 주는 식대·차량유지비(비과세). 직원 정보나 급여계약 어디에 적었든 가져온다
    const monthlyOf = (k) => num(staff[k]) || Math.max(0, ...(staff.contracts || []).map((x) => num(x[k])));
    const fixed = [['식대', monthlyOf('meal')], ['차량유지비', monthlyOf('car')]].filter((r) => r[1] > 0);
    // 월급 계약이면 급여 표의 항목으로 넣고 월 합계에 더한다. 시급·회당 계약은 단위가 달라 합계 아래에 월 금액으로 적는다
    const mon = wages.find((w) => w.unit === '월');
    if (mon && fixed.length) { fixed.forEach(([k, v]) => mon.rows.push([`${k} (비과세)`, v])); mon.amount += fixed.reduce((t, r) => t + r[1], 0); }
    else if (wages.length && fixed.length) wages[0].after = fixed.map(([k, v]) => [`${k} (월, 비과세)`, v]);
    // 비과세 항목은 표 아래쪽에 모은다
    const free = (k) => /비과세/.test(k) || /^(식대|식비|중식대|식사대|차량유지비|차량보조금|자가운전보조)/.test(String(k).replace(/\s/g, ''));
    wages.forEach((w) => { w.rows = w.rows.filter((r) => !free(r[0])).concat(w.rows.filter((r) => free(r[0]))); });
    const birth = staff.birth ? `${staff.birth.replace('-', '.')}.${staff.birthDay ? String(staff.birthDay).padStart(2, '0') + '.' : ''}` : '';
    const missing = [!wages.length && '급여계약', !staff.birth && '생년월일', !(staff.bank && staff.account) && '계좌', !org.owner && '대표자 이름', !org.address && '기관 주소'].filter(Boolean);
    const tel = (v) => (LTC.phone ? LTC.phone(v) : v || '');
    return {
      id: staff.id, name: staff.name, job, org: org.name || '', owner: org.owner || '', address: org.address || '', tel: tel(org.tel),
      start: ymd(staff.join) || ymd(o.from), from: ymd(o.from), to: ymd(o.to), signed: ymd(o.signed),
      form: wages.length ? Array.from(new Set(wages.map((w) => w.form))).join('·') : '시급제', wages, fixed,
      payday: String(org.payday || '').replace('다음 달', '익월') || '익월 10일',
      bank: ((LTC.BANKS || []).find((b) => b[0] === staff.bank) || [])[1] || staff.bank || '', account: staff.account || '', birth, phone: tel(staff.slipPhone || staff.phone), home: staff.address || '',
      ins: { ei: i.ei !== 'none', wc: !!i.wc, np: insured ? !!insured.np : i.np, hi: insured ? !!insured.hi : i.hi },
      workdays: o.workdays || '', retire: o.retire || '', caregiver: staff.job === 'caregiver' || !staff.job, missing,
    };
  }

  LTC.labor = { laborDoc, dealsIn, wageOf, ymd };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
