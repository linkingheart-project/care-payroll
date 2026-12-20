/* 급여·매출·수익률 계산 엔진. 화면과 무관한 순수 함수만 둡니다.
   (tests/engine.test.js 에서 Node로 검증) */
(function (root) {
  const LTC = (root.LTC = root.LTC || {});

  const WEEKS = 365 / 7 / 12; // 월평균 4.345주
  const NONTAX_CAP = 200000;  // 식대·자가운전보조금 각각 월 20만 원까지 비과세

  const num = (v) => {
    const n = typeof v === 'string' ? Number(v.replace(/,/g, '')) : Number(v);
    return Number.isFinite(n) ? n : 0;
  };
  const floor10 = (x) => Math.floor(x / 10 + 1e-7) * 10;
  const round = (x) => Math.round(x);
  const sum = (list, f) => list.reduce((a, x) => a + (f ? f(x) : x), 0);

  const lastDay = (ym) => new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0).getDate();
  const monthIndex = (ym) => Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5, 7)) - 1;

  /* ---------- 소득세 ---------- */

  // 간이세액표에서 월 세액을 찾는다. taxable: 비과세를 뺀 월급여(원)
  function tableTax(taxable, family) {
    const T = LTC.TAX_TABLE;
    const k = taxable / 1000;
    const i = Math.min(Math.max(family, 1), 11) - 1;
    if (k < T.rows[0][0]) return 0;
    if (k < T.end) {
      let lo = 0, hi = T.rows.length - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (T.rows[mid][0] <= k) lo = mid; else hi = mid - 1;
      }
      return T.rows[lo][i + 1] || 0;
    }
    const top = T.top[i];
    if (k <= 10000) return top;
    const over = (from) => taxable - from * 1000;
    let extra;
    if (k <= 14000) extra = over(10000) * 0.98 * 0.35 + 25000;
    else if (k <= 28000) extra = 1397000 + over(14000) * 0.98 * 0.38;
    else if (k <= 30000) extra = 6610600 + over(28000) * 0.98 * 0.4;
    else if (k <= 45000) extra = 7394600 + over(30000) * 0.4;
    else if (k <= 87000) extra = 13394600 + over(45000) * 0.42;
    else extra = 31034600 + over(87000) * 0.45;
    return floor10(top + extra);
  }

  function incomeTax(taxable, family, children, pct) {
    const T = LTC.TAX_TABLE;
    const c = Math.max(0, Math.floor(num(children)));
    const credit = c > 2 ? T.child[2] + (c - 2) * T.childExtra : T.child[c];
    const base = Math.max(0, tableTax(taxable, Math.floor(num(family)) || 1) - credit);
    const tax = floor10(base * (num(pct) || 100) / 100);
    return tax < 1000 ? 0 : tax; // 소액부징수: 1천 원 미만은 떼지 않음
  }

  /* ---------- 4대보험 ---------- */

  function insuranceOf(staff) {
    const i = staff.ins || {};
    return { np: i.np !== false, hi: i.hi !== false, ei: i.ei || 'full', wc: i.wc !== false };
  }

  // 사업주가 임금 1원당 더 내는 보험료 비율
  function employerRate(ins, r) {
    return ((ins.np ? r.np / 2 : 0)
      + (ins.hi ? (r.hi / 2) * (1 + r.ltc / 100) : 0)
      + (ins.ei === 'full' ? r.ei + r.eiStab : ins.ei === 'stab' ? r.eiStab : 0)
      + (ins.wc ? r.wc : 0)) / 100;
  }

  function insurance(staff, taxable, r) {
    const ins = insuranceOf(staff);
    const pay = taxable > 0;
    let npBase = num(staff.npBase) || taxable;
    npBase = Math.floor(Math.min(r.npMax, Math.max(r.npMin, npBase)) / 1000) * 1000;
    const hiBase = num(staff.hiBase) || taxable;
    const np = ins.np && pay ? floor10(npBase * r.np / 200) : 0;
    const hi = ins.hi && pay ? floor10(hiBase * r.hi / 200) : 0;
    const ltc = floor10(hi * r.ltc / 100);
    const ei = ins.ei === 'full' ? floor10(taxable * r.ei / 100) : 0;
    const stab = ins.ei === 'none' ? 0 : floor10(taxable * r.eiStab / 100);
    const wc = ins.wc ? floor10(taxable * r.wc / 100) : 0;
    return {
      worker: { np, hi, ltc, ei, total: np + hi + ltc + ei },
      employer: { np, hi, ltc, ei: ei + stab, wc, total: np + hi + ltc + ei + stab + wc },
    };
  }

  /* ---------- 방문 실적 ---------- */

  const codeOf = (service, code) => LTC.SERVICES[service].codes.find((c) => c.id === String(code));

  function visitPrice(service, code, r) {
    if (service === 'family') return r.care[code] || 0;
    return (r[service] && r[service][code]) || 0;
  }

  // 방문 한 줄의 수가, 가산, 지원금
  function visitRevenue(v, client, staffById, r) {
    const price = visitPrice(v.service, v.code, r);
    const count = num(v.count);
    const workers = [v.staffId, v.service === 'bath' ? v.staffId2 : null].filter(Boolean);
    let add = 0, severe = 0, nurse = 0;
    if (v.service === 'care' || v.service === 'nurse') {
      const hol = v.service === 'care' ? r.add.holiday : r.add.nurseHoliday;
      add = floor10(price * r.add.sunday / 100) * num(v.sunday)
        + floor10(price * hol / 100) * num(v.holiday)
        + floor10(price * r.add.night / 100) * num(v.night);
    }
    const heavy = client && (client.grade === '1' || client.grade === '2');
    if (heavy && v.service === 'care') severe = LTC.SEVERE.care(Number(v.code)) * count;
    if (heavy && v.service === 'bath') {
      severe = Math.min(LTC.SEVERE.dailyMax, LTC.SEVERE.bathPerWorker * workers.length) * count;
    }
    const who = staffById[v.staffId];
    if (v.service === 'nurse' && who && who.job === 'nurse') nurse = r.add.nurseVisit * count;
    const benefit = price * count + add;
    return { price, count, base: price * count, add, benefit, severe, nurse, workers, total: benefit + severe + nurse };
  }

  /* ---------- 직원 급여 ---------- */

  function employedRatio(staff, ym) {
    const days = lastDay(ym);
    const first = ym + '-01', last = ym + '-' + String(days).padStart(2, '0');
    if (staff.join && staff.join > last) return 0;
    if (staff.leave && staff.leave < first) return 0;
    const a = staff.join && staff.join > first ? Number(staff.join.slice(8, 10)) : 1;
    const b = staff.leave && staff.leave < last ? Number(staff.leave.slice(8, 10)) : days;
    return Math.max(0, b - a + 1) / days;
  }

  // 입사월부터 이번 달까지 채운 개월 수
  function serviceMonths(staff, ym) {
    const from = staff.longevityFrom || staff.join;
    if (!from) return 0;
    const full = from.slice(8, 10) && from.slice(8, 10) !== '01' ? 1 : 0;
    return Math.max(0, monthIndex(ym) - monthIndex(from) + 1 - full);
  }

  function ageAt(staff, ym) {
    if (!staff.birth) return null;
    return Math.floor((monthIndex(ym) - monthIndex(staff.birth) - 1) / 12);
  }

  function monthlyPaidHours(weekly) {
    const juhyu = weekly >= 15 ? Math.min(weekly, 40) / 5 : 0;
    return Math.round((weekly + juhyu) * WEEKS);
  }

  /* staff: 직원, entry: 이달 근무 입력, visits: 이 직원이 간 방문(계산된 수가 포함) */
  function payroll(staff, entry, visits, ctx) {
    const { ym, rates: r, org } = ctx;
    const e = entry || {};
    const five = org.five !== false;
    const ratio = employedRatio(staff, ym);
    const lines = [];
    const add = (key, label, amount, opt) => {
      const a = round(amount);
      if (!a) return;
      lines.push(Object.assign({ key, label, amount: a, nontax: 0, calc: '' }, opt));
    };
    const hourly = num(staff.hourly);

    // 1) 방문 실적을 근무시간과 건당 수당으로 바꾼다
    const serviceHours = {};
    let visitHours = 0, perVisit = [], perVisitHours = 0, premiumHours = 0, visitNight = 0, severe = 0;
    visits.forEach(({ v, rev }) => {
      const c = codeOf(v.service, v.code);
      const h = c ? c.hours * num(v.count) : 0;
      const each = c ? c.hours : 0;
      serviceHours[v.service] = (serviceHours[v.service] || 0) + h;
      const unitPay = v.service === 'bath' ? num(staff.bathPay) : v.service === 'nurse' ? num(staff.nursePay) : 0;
      if (unitPay) { perVisit.push({ service: v.service, count: num(v.count), pay: unitPay }); perVisitHours += h; }
      else visitHours += h;
      premiumHours += each * ((org.sundayPremium !== false ? num(v.sunday) : 0) + num(v.holiday));
      visitNight += each * num(v.night);
      severe += rev.workers.length ? rev.severe / rev.workers.length : 0;
    });

    const officeHours = num(e.hours);
    let regular, weekly, ordinary, juhyuHours = 0;

    if (staff.payType === 'monthly') {
      weekly = num(staff.weekly) || 40;
      regular = weekly * WEEKS * ratio;
      const fixedSum = sum(staff.fixed || [], (x) => num(x.amount));
      const paidHours = monthlyPaidHours(weekly);
      ordinary = paidHours ? (num(staff.monthly) + fixedSum + num(staff.meal)) / paidHours : 0;
      add('base', '기본급', num(staff.monthly) * ratio, {
        calc: ratio < 1 ? `월 ${fmt(num(staff.monthly))}원 × 재직 ${Math.round(ratio * lastDay(ym))}/${lastDay(ym)}일` : `월 소정 ${paidHours}시간(주휴 포함)`,
      });
      add('absent', '무급 시간 공제', -num(e.absent) * ordinary, { calc: `${fmt(num(e.absent))}시간 × ${fmt(ordinary)}원` });
    } else {
      const h = visitHours + officeHours;
      regular = h + perVisitHours;
      weekly = num(staff.weekly) || regular / WEEKS;
      const eligible = weekly >= 15;
      const inclusive = !!staff.juhyuIncluded && eligible;
      ordinary = inclusive ? hourly / 1.2 : hourly;
      const total = h * hourly;
      const base = inclusive ? round(total / 1.2) : total;
      add('base', '기본급', base, { calc: `${fmt(h)}시간 × ${fmt(ordinary)}원` });
      // 수급자가 여럿이어도 명세서에는 서비스별 한 줄로 적는다
      ['bath', 'nurse'].forEach((service) => {
        const list = perVisit.filter((p) => p.service === service);
        const count = sum(list, (p) => p.count);
        if (count) add('visit-' + service, LTC.SERVICES[service].label + ' 수당', sum(list, (p) => p.count * p.pay), { calc: `${count}회 × ${fmt(list[0].pay)}원` });
      });
      if (inclusive) {
        add('juhyu', '주휴수당', total - base, { calc: `시급에 포함 (${fmt(h / 5)}시간분)` });
      } else if (eligible) {
        const weeks = e.weeks === undefined || e.weeks === '' || e.weeks === null ? WEEKS * ratio : num(e.weeks);
        juhyuHours = num(staff.weekly)
          ? (Math.min(weekly, 40) / 5) * weeks
          : Math.min(regular / 5, 8 * WEEKS) * (e.weeks === undefined || e.weeks === '' || e.weeks === null ? 1 : num(e.weeks) / WEEKS);
        add('juhyu', '주휴수당', juhyuHours * hourly, { calc: `${fmt(juhyuHours)}시간 × ${fmt(hourly)}원` });
      }
    }

    // 2) 법정 가산수당
    const x = five ? { ot: 1.5, night: 0.5, hol: 1.5, hol8: 2, prem: 0.5 } : { ot: 1, night: 0, hol: 1, hol8: 1, prem: 0 };
    const hoursLine = (key, label, h, m) => add(key, label, h * ordinary * m, { calc: `${fmt(h)}시간 × ${fmt(ordinary)}원 × ${m}` });
    hoursLine('ot', '연장근로수당', num(e.ot), x.ot);
    hoursLine('night', '야간근로수당', num(e.night) + (staff.payType === 'monthly' ? 0 : visitNight), x.night);
    hoursLine('hol', '휴일근로수당', num(e.hol), x.hol);
    hoursLine('hol8', '휴일근로수당(8시간 초과)', num(e.hol8), x.hol8);
    if (staff.payType !== 'monthly') hoursLine('holprem', '휴일 방문 가산수당', premiumHours, x.prem);
    hoursLine('paidhol', '유급휴일수당', num(e.paidHol), 1);
    hoursLine('annual', '연차수당', num(e.annual), 1);

    // 3) 고정 수당과 비과세
    (staff.fixed || []).forEach((f) => add('fixed', f.name || '고정수당', num(f.amount) * ratio, { calc: '매월 고정' }));
    const nontax = (key, label, amount) => {
      const a = round(amount * ratio);
      add(key, label, a, { nontax: Math.min(a, NONTAX_CAP), calc: a > NONTAX_CAP ? '월 20만 원까지 비과세' : '비과세' });
    };
    nontax('meal', '식대', num(staff.meal));
    nontax('car', '자가운전보조금', num(staff.car));

    // 4) 공단에서 받아 직원에게 주는 돈
    add('severe', '중증 수급자 가산금', severe, { grant: round(severe), calc: '1·2등급 방문 가산 전액' });

    const workedHours = regular + num(e.ot) + num(e.hol) + num(e.hol8);
    const ins = insuranceOf(staff);
    const er = employerRate(ins, r);
    const severanceOn = staff.severance !== false && weekly >= 15;
    let longevity = null;
    const job = LTC.JOBS.find((j) => j.id === staff.job) || LTC.JOBS[0];
    if (staff.longevity !== 'none' && job.longevity && ratio > 0) {
      const kind = LTC.SERVICES[staff.unit || 'care'].kind === 'visit' && staff.payType !== 'monthly' ? 'visit' : 'facility';
      const months = serviceMonths(staff, ym);
      const tier = LTC.LONGEVITY[kind].find((t) => months >= t[0]);
      if (tier && workedHours >= LTC.LONGEVITY.minHours[kind]) {
        const amount = tier[1];
        const pay = org.longevityNet === false ? amount : floor10(amount / (1 + er + (severanceOn ? 1 / 12 : 0)));
        longevity = { amount, pay, months, kind };
        add('longevity', '장기근속 장려금', pay, {
          grant: amount,
          calc: pay === amount ? `${months}개월 근속` : `${months}개월 근속 ${fmt(amount)}원에서 기관부담분 제외`,
        });
      }
    }
    (e.allow || []).forEach((a) => add('allow', a.name || '기타 수당', num(a.amount), {
      nontax: a.nontax ? num(a.amount) : 0, grant: a.grant ? num(a.amount) : 0, calc: a.grant ? '공단 지원금' : '',
    }));

    // 5) 공제
    const gross = sum(lines, (l) => l.amount);
    const nontaxSum = sum(lines, (l) => l.nontax);
    const taxable = Math.max(0, gross - nontaxSum);
    const insured = insurance(staff, taxable, r);
    const tax = incomeTax(taxable, staff.family, staff.children, staff.taxPct);
    const localTax = floor10(tax * 0.1);
    const others = (e.deduct || []).filter((d) => num(d.amount)).map((d) => ({ key: 'other', label: d.name || '기타 공제', amount: num(d.amount) }));
    const deductions = [
      { key: 'np', label: '국민연금', amount: insured.worker.np },
      { key: 'hi', label: '건강보험', amount: insured.worker.hi },
      { key: 'ltc', label: '장기요양보험', amount: insured.worker.ltc },
      { key: 'ei', label: '고용보험', amount: insured.worker.ei },
      { key: 'tax', label: '소득세', amount: tax },
      { key: 'ltax', label: '지방소득세', amount: localTax },
    ].concat(others);
    const deducted = sum(deductions, (d) => d.amount);
    const severance = severanceOn ? round(gross / 12) : 0;

    // 6) 점검
    const warnings = [];
    const warn = (level, text) => warnings.push({ level, text, staffId: staff.id });
    const worked = gross > 0;
    if (worked && ordinary && ordinary < r.minWage - 0.005) {
      warn('error', `주휴수당을 뺀 시급이 ${fmt(Math.floor(ordinary))}원으로 최저임금 ${fmt(r.minWage)}원보다 낮습니다.`);
    }
    if (staff.payType !== 'monthly' && (visitHours + officeHours) > 0 && !hourly) warn('error', '근무시간이 있는데 시급이 비어 있습니다.');
    const age = ageAt(staff, ym);
    if (worked && age !== null && age >= 60 && ins.np) warn('info', '만 60세가 지났습니다. 임의계속가입이 아니라면 국민연금을 끄세요.');
    if (worked && workedHours < 60 && staff.payType !== 'monthly' && (ins.np || ins.hi)) warn('info', `이달 근무가 ${fmt(workedHours)}시간입니다. 월 60시간 미만이면 국민연금·건강보험 가입 대상이 아닐 수 있습니다.`);
    if (worked && workedHours >= 60 && !ins.hi) warn('info', '월 60시간 이상 근무인데 건강보험이 꺼져 있습니다.');
    // 주 15시간 계약(3시간 × 5일)도 방문이 20회면 실제 시간으로는 15시간에 못 미친다
    if (worked && staff.payType !== 'monthly' && !num(staff.weekly) && weekly >= 10 && weekly < 15) {
      warn('info', `실제 근무시간이 주 ${fmt(Math.round(weekly * 10) / 10)}시간이라 주휴수당과 퇴직 적립을 넣지 않았습니다. 근로계약이 주 15시간 이상이면 직원 정보에 주 소정근로시간을 넣으세요.`);
    }
    if (weekly > 52) warn('error', `주 ${fmt(weekly)}시간으로 주 52시간을 넘습니다.`);

    return {
      staff, ym, ratio, lines, gross, nontax: nontaxSum, taxable, deductions, deducted,
      net: gross - deducted, worker: insured.worker, employer: insured.employer, tax, localTax,
      others: sum(others, (d) => d.amount), severance, laborCost: gross + insured.employer.total + severance,
      hours: regular, workedHours, weekly, ordinary, juhyuHours, serviceHours, officeHours, longevity, grants: sum(lines, (l) => l.grant || 0), warnings,
    };
  }

  /* ---------- 수급자 매출 ---------- */

  function stayRevenue(s, client, r) {
    const grade = client ? client.grade : '3';
    const price = (r[s.service] && r[s.service][s.code] && r[s.service][s.code][grade]) || 0;
    const days = num(s.days);
    let add = 0, absent = 0;
    if (s.service === 'day') {
      add = floor10(price * r.add.dayHoliday / 100) * num(s.hol) + floor10(price * r.add.dayEvening / 100) * num(s.evening);
      absent = floor10(Math.min(price, r.day[8][grade]) * 0.5) * Math.min(num(s.absent), 5);
    } else if (LTC.SERVICES[s.service].facility) {
      absent = floor10(price * 0.5) * Math.min(num(s.absent), 15);
    }
    const benefit = price * days + add + absent;
    return { price, days, add, absent, benefit, total: benefit };
  }

  function clientBill(client, visitRows, stayRows, r) {
    const visitSum = sum(visitRows, (x) => x.rev.benefit);
    const homeStay = stayRows.filter((x) => !LTC.SERVICES[x.s.service].facility);
    const facStay = stayRows.filter((x) => LTC.SERVICES[x.s.service].facility);
    const home = visitSum + sum(homeStay, (x) => x.rev.benefit);
    const fac = sum(facStay, (x) => x.rev.benefit);
    const longDays = sum(homeStay.filter((x) => x.s.service === 'day' && Number(x.s.code) >= 8), (x) => num(x.s.days));
    const family = visitRows.some((x) => x.v.service === 'family');
    let limit = r.limit[client.grade] || 0;
    let bonus = 0;
    if (longDays >= 15 && !family && client.grade !== '6') bonus = client.grade === '1' || client.grade === '2' ? 10 : 20;
    limit = Math.floor(limit * (100 + bonus) / 100);
    const over = Math.max(0, home - limit);
    const c = LTC.COPAY[client.copay] || LTC.COPAY.general;
    const copay = floor10((home - over) * c.home / 100) + floor10(fac * c.facility / 100);
    const total = home + fac;
    return { client, home, facility: fac, total, limit, bonus, over, copay, selfPay: copay + over, nhis: total - copay - over };
  }

  /* ---------- 한 달 전체 ---------- */

  const emptyMonth = () => ({ work: {}, visits: [], stays: [], expenses: [], income: [], closed: null });

  function contextOf(data, ym) {
    const month = Object.assign(emptyMonth(), data.months[ym]);
    const snap = month.closed && month.snapshot;
    return {
      ym, month,
      staff: snap ? snap.staff : data.staff,
      clients: snap ? snap.clients : data.clients,
      org: snap ? snap.org : data.org,
      rates: snap ? snap.rates : LTC.ratesFor(ym, data.rateOverrides),
    };
  }

  function computeMonth(data, ym) {
    const ctx = contextOf(data, ym);
    const { month, rates: r } = ctx;
    const staffById = {}, clientById = {};
    ctx.staff.forEach((s) => { staffById[s.id] = s; });
    ctx.clients.forEach((c) => { clientById[c.id] = c; });

    const visits = month.visits.map((v) => ({ v, rev: visitRevenue(v, clientById[v.clientId], staffById, r) }));
    const stays = month.stays.map((s) => ({ s, rev: stayRevenue(s, clientById[s.clientId], r) }));

    const pays = ctx.staff
      .filter((s) => employedRatio(s, ym) > 0)
      .map((s) => payroll(s, month.work[s.id], visits.filter((x) => x.v.staffId === s.id || (x.v.service === 'bath' && x.v.staffId2 === s.id)), ctx));

    const bills = ctx.clients.map((c) => clientBill(c,
      visits.filter((x) => x.v.clientId === c.id), stays.filter((x) => x.s.clientId === c.id), r)).filter((b) => b.total > 0);

    // 유형별 매출과 인건비
    const services = {};
    const svc = (id) => (services[id] = services[id] || { id, revenue: 0, labor: 0, careLabor: 0, hours: 0, count: 0 });
    visits.forEach(({ v, rev }) => { const s = svc(v.service); s.revenue += rev.total; s.count += rev.count; });
    stays.forEach(({ s: st, rev }) => { const s = svc(st.service); s.revenue += rev.total; s.count += rev.days; });

    const byStaff = {};
    visits.forEach(({ rev }) => rev.workers.forEach((id) => { byStaff[id] = (byStaff[id] || 0) + rev.total / rev.workers.length; }));

    let commonLabor = 0;
    pays.forEach((p) => {
      const job = LTC.JOBS.find((j) => j.id === p.staff.job) || LTC.JOBS[0];
      const unit = p.staff.unit || 'care';
      const longevity = p.longevity ? p.longevity.amount : 0;
      const manualGrant = sum(p.lines.filter((l) => l.key === 'allow'), (l) => l.grant || 0);
      const visitH = sum(Object.values(p.serviceHours));
      p.revenue = (byStaff[p.staff.id] || 0) + (visitH ? longevity + manualGrant : 0);
      const weights = Object.assign({}, p.serviceHours);
      // 월급제 직원이 방문도 하면 나머지 시간은 담당 유형에 배분
      const rest = p.staff.payType === 'monthly' ? Math.max(0, p.hours - visitH) : p.officeHours;
      if (rest > 0 || !visitH) weights[unit] = (weights[unit] || 0) + (rest || 1);
      const all = sum(Object.values(weights)) || 1;
      if (!job.careWorker && !visitH) commonLabor += p.laborCost;
      Object.keys(weights).forEach((id) => {
        const share = weights[id] / all;
        const direct = job.careWorker || visitH > 0;
        if (direct) {
          const s = svc(id);
          s.labor += p.laborCost * share;
          if (job.careWorker) s.careLabor += p.laborCost * share;
          s.hours += visitH || rest ? weights[id] : p.hours;
          s.revenue += (longevity + manualGrant) * share;
        }
      });
    });

    const ratios = ['care', 'bath', 'nurse', 'day', 'short', 'home', 'group'].map((id) => {
      const parts = id === 'care' ? ['care', 'family'] : [id];
      const revenue = sum(parts, (k) => (services[k] ? services[k].revenue : 0));
      const labor = sum(parts, (k) => (services[k] ? services[k].careLabor : 0));
      return { id, label: LTC.SERVICES[id].label, revenue, labor, pct: revenue ? Math.round(labor / revenue * 1000) / 10 : null, target: r.laborRatio[id] };
    }).filter((x) => x.revenue > 0);

    const benefit = sum(visits, (x) => x.rev.benefit) + sum(stays, (x) => x.rev.benefit);
    const grants = sum(visits, (x) => x.rev.severe + x.rev.nurse)
      + sum(pays, (p) => sum(p.lines.filter((l) => l.key !== 'severe'), (l) => l.grant || 0));
    const other = sum(month.income, (x) => num(x.amount));
    const revenue = benefit + grants + other;
    const wage = sum(pays, (p) => p.gross);
    const employer = sum(pays, (p) => p.employer.total);
    const severance = sum(pays, (p) => p.severance);
    const expenses = sum(month.expenses, (x) => num(x.amount));
    const labor = wage + employer + severance;
    const profit = revenue - labor - expenses;

    const warnings = [];
    pays.forEach((p) => p.warnings.forEach((w) => warnings.push(Object.assign({ who: p.staff.name }, w))));
    bills.filter((b) => b.over > 0).forEach((b) => warnings.push({
      level: 'error', who: b.client.name, clientId: b.client.id,
      text: `재가급여가 월 한도액을 ${fmt(b.over)}원 넘었습니다. 넘은 금액은 전액 본인부담입니다.`,
    }));
    month.visits.forEach((v) => {
      const name = clientById[v.clientId] ? clientById[v.clientId].name : '수급자';
      if (num(v.sunday) + num(v.holiday) + num(v.night) > num(v.count)) warnings.push({ level: 'error', who: name, text: '가산 횟수의 합이 방문 횟수보다 많습니다.' });
      if (v.service === 'family' && v.code === '60' && num(v.count) > 20) warnings.push({ level: 'error', who: name, text: '가족요양 60분은 월 20일까지만 산정됩니다.' });
      if (v.service === 'bath' && !v.staffId2) warnings.push({ level: 'info', who: name, text: '방문목욕은 2인 이상 제공이 원칙입니다. 두 번째 요양보호사를 선택하세요.' });
      if (num(v.count) && !staffById[v.staffId]) warnings.push({ level: 'error', who: name, text: '방문 실적에 담당 직원이 없습니다. 이 줄은 급여에 반영되지 않습니다.' });
    });

    return {
      ctx, ym, month, rates: r, pays, bills, visits, stays, services, ratios, commonLabor, warnings,
      revenue: { benefit, grants, other, total: revenue, nhis: sum(bills, (b) => b.nhis), selfPay: sum(bills, (b) => b.selfPay) },
      cost: { wage, employer, severance, labor, expenses, total: labor + expenses },
      net: sum(pays, (p) => p.net), profit, margin: revenue ? profit / revenue : null,
      // 월급제 직원만 있고 이달에 아무것도 넣지 않았다면 수익률을 말할 자료가 없는 것으로 본다
      hasData: !!month.closed || visits.length > 0 || stays.length > 0 || other > 0 || expenses > 0
        || Object.values(month.work).some((w) => w && Object.keys(w).length > 0),
    };
  }

  /* ---------- 시급 시뮬레이션: 방문 1회 ---------- */

  function simulateVisit(o) {
    const r = o.rates;
    const c = codeOf(o.service, o.code);
    const base = visitPrice(o.service, o.code, r);
    const pct = o.dayType === 'sunday' ? r.add.sunday : o.dayType === 'holiday' ? r.add.holiday : o.dayType === 'night' ? r.add.night : 0;
    const severe = o.heavy && o.service === 'care' ? LTC.SEVERE.care(Number(o.code)) : 0;
    const addable = o.service === 'care' ? floor10(base * pct / 100) : 0;
    const price = base + addable + severe;
    const ins = insuranceOf({ ins: o.ins });
    const load = 1 + employerRate(ins, r) + (o.severance ? 1 / 12 : 0);
    const juhyu = o.juhyu === 'extra' ? 1.2 : 1;
    const ordinary = o.juhyu === 'included' ? num(o.hourly) / 1.2 : num(o.hourly);
    const premium = o.dayType !== 'normal' && o.five !== false ? 0.5 : 0;
    const wageAt = (w) => c.hours * (w * juhyu + (o.juhyu === 'included' ? w / 1.2 : w) * premium);
    const wage = wageAt(num(o.hourly)) + severe;
    const insuranceCost = wage * employerRate(ins, r);
    const severance = o.severance ? wage / 12 : 0;
    const overhead = price * num(o.overhead) / 100;
    const profit = price - wage - insuranceCost - severance - overhead;
    const room = price * (1 - (num(o.overhead) + num(o.target)) / 100) / load - severe;
    const maxHourly = Math.max(0, Math.floor(room / wageAt(1) / 10) * 10);
    return {
      code: o.code, label: c.label, hours: c.hours, price, addable, severe, wage, insurance: insuranceCost, severance, expenses: overhead, profit,
      margin: price ? profit / price : 0, maxHourly, ordinary, belowMin: ordinary < r.minWage - 0.005,
    };
  }

  const fmt = (n) => (Math.round(num(n) * 100) / 100).toLocaleString('ko-KR');

  Object.assign(LTC, {
    num, fmt, floor10, sum, WEEKS, lastDay, monthIndex, tableTax, incomeTax, insurance, insuranceOf, employerRate,
    employedRatio, serviceMonths, ageAt, monthlyPaidHours, visitPrice, visitRevenue, stayRevenue, payroll, clientBill, contextOf, emptyMonth,
    computeMonth, simulateVisit,
  });
})(typeof window !== 'undefined' ? window : globalThis);
