/* 예산 편성의 셈: 산출 줄(단가 × 수량 × 개월), 실적으로 어림하는 급여수입, 직원별 인건비, 차액과 직접 인건비 비율 점검.
   화면과 무관한 순수 함수만 둔다. 예산 하나(본예산이나 추경)를 holder라 한다:
   holder = {plan 또는 main: {과목: 금액}, whys: {과목: 글}, lines: {과목: [{name, price, qty, unit, months, by}]}, staff: {id: 직원 줄}, income: 급여수입을 어림한 값}
   lines·staff·income은 없어도 된다. 산출 줄이 있는 과목의 예산액은 늘 줄의 합이다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {}, B = LTC.budget, { PAY, sum, won } = B;
  const num = (v) => { const x = Number(String(v === undefined || v === null ? '' : v).replace(/[,\s원%]/g, '')); return Number.isFinite(x) ? x : 0; }, r2 = (v) => Math.round((num(v) + Number.EPSILON) * 100) / 100;
  const show = (v) => num(v).toLocaleString('ko-KR', { maximumFractionDigits: 2 });

  /* ---------- 산출 줄 ---------- */
  const one = (v) => (v === undefined || v === null || v === '' ? 1 : num(v)); // 수량과 개월은 비워 두면 1
  const lineSum = (l) => Math.round(Number((num(l.price) * one(l.qty) * one(l.months)).toPrecision(15)));
  const linesOf = (v, key) => (((v || {}).lines || {})[key]) || [];
  const linesSum = (list) => sum(list, lineSum);
  function lineText(l, brief) {
    const q = one(l.qty), m = one(l.months), parts = [`${show(l.price)}원`]; if (q !== 1 || l.unit) parts.push(`${show(q)}${l.unit || ''}`); if (m !== 1) parts.push(`${show(m)}개월`);
    return `${l.name ? `${l.name} ` : ''}${parts.join(' × ')}${parts.length > 1 && !brief ? ` = ${won(lineSum(l))}` : ''}`;
  }
  // 예산서 산출근거 칸의 글: 산출 줄을 차례로, 그 아래 적어 둔 글
  const whyOf = (v, key) => linesOf(v, key).map((l) => lineText(l)).concat(((v || {}).whys || {})[key] || []).join('\n');
  // 화면 표에 보이는 짧은 글. 줄이 여럿이면 첫 줄과 나머지 줄 수만
  const whyShort = (v, key) => { const l = linesOf(v, key); return (l.length ? [`${lineText(l[0], true)}${l.length > 1 ? ` 외 ${l.length - 1}줄` : ''}`] : []).concat(((v || {}).whys || {})[key] || []).join('\n'); };
  const planOf = (h) => h.plan || (h.main = h.main || {});
  /* 과목 하나를 고친다. o: {amount, why, lines}. 산출 줄이 있으면 줄의 합이 예산액이다. why를 주지 않으면 글은 그대로 둔다 */
  function setAccount(h, key, o) {
    const p = planOf(h), list = (o.lines || []).filter((l) => num(l.price)).map((l) => { const x = { name: String(l.name || '').trim(), price: r2(l.price), qty: r2(one(l.qty)), months: r2(one(l.months)) }; if (l.unit) x.unit = l.unit; if (l.by) x.by = l.by; return x; });
    h.lines = h.lines || {}; if (list.length) h.lines[key] = list; else delete h.lines[key];
    const amount = list.length ? linesSum(list) : Math.round(num(o.amount)); if (amount) p[key] = amount; else delete p[key];
    if (o.why !== undefined) { h.whys = h.whys || {}; if (o.why) h.whys[key] = o.why; else delete h.whys[key]; }
    if (!Object.keys(h.lines).length) delete h.lines;
  }
  // 추경을 만들 때 앞 예산을 그대로 옮긴다. 사유는 새로 적으므로 비운다
  const copyPlan = (v) => { const o = { plan: Object.assign({}, v.plan), whys: {} }; ['lines', 'staff', 'income'].forEach((k) => { if (v[k] && Object.keys(v[k]).length) o[k] = JSON.parse(JSON.stringify(v[k])); }); if (v.rules) o.rules = v.rules; return o; };
  // 직원별 인건비에서 온 과목은 과목 창에서 고치지 않는다
  const fromStaff = (v, key) => linesOf(v, key).some((l) => l.by === 'staff');

  /* ---------- 급여수입 어림 ----------
     지난 실적의 등급별 월평균 인원과 1인 월 급여비용에 수가 인상률을 더해 한 해를 셈한다 */
  const CARE_IN = ['i112', 'i611', 'i612'];
  // 실적이 있는 달. 방문이나 입소 실적이 있는 달만 센다
  const liveMonths = (data) => Object.keys(data.months || {}).filter((k) => ((data.months[k].visits || []).length || (data.months[k].stays || []).length)).sort();
  const range = (data, from, to) => liveMonths(data).filter((k) => k >= from && k <= to);
  /* parts: 달마다 monthParts 결과(차례대로) → {months, rows: [{grade, people 월평균, last 마지막 달 인원, each 1인 월 급여비용, self 본인부담 %}], add 월평균 가산금, benefit, selfPay} */
  function incomeBase(parts, biz) {
    const m = parts.length, by = {}, end = m ? parts[m - 1].grades[biz] || {} : {};
    parts.forEach((p) => Object.keys(p.grades[biz] || {}).forEach((g) => { const a = by[g] = by[g] || { people: 0, benefit: 0, self: 0 }, x = p.grades[biz][g]; a.people += x.people; a.benefit += x.benefit; a.self += x.self; }));
    const rows = Object.keys(by).sort().map((g) => ({ grade: g, people: Math.round(by[g].people / m * 10) / 10, last: (end[g] || {}).people || 0, each: Math.round(by[g].benefit / by[g].people), self: by[g].benefit ? r2(by[g].self / by[g].benefit * 100) : 0 }));
    return { months: m, rows, add: m ? Math.round(sum(parts, (p) => p.grants[biz] || 0) / m) : 0, benefit: sum(Object.values(by), (x) => x.benefit), selfPay: sum(Object.values(by), (x) => x.self) };
  }
  /* 같은 방문을 예산 연도의 수가로 다시 셈하면 몇 % 늘어나는가. 수가표가 없는 해면 null */
  function raiseOf(data, yms, biz, year) {
    const next = LTC.ratesFor(`${year}-01`, data.rateOverrides), services = biz === 'care' ? ['care', 'family'] : [biz]; let was = 0, now = 0;
    if (next.fallback) return null;
    for (const ym of yms) {
      const old = LTC.ratesFor(ym, data.rateOverrides), who = {}; if (old.fallback) return null;
      (data.clients || []).forEach((c) => { who[c.id] = LTC.clientAsOf(c, ym); });
      (data.months[ym].visits || []).filter((v) => services.includes(v.service)).forEach((v) => { const x = Object.assign({}, v, { amount: null }); was += LTC.visitRevenue(x, who[v.clientId], {}, old).benefit; now += LTC.visitRevenue(x, who[v.clientId], {}, next).benefit; });
      (data.months[ym].stays || []).filter((s) => s.service === biz).forEach((s) => { was += LTC.stayRevenue(s, who[s.clientId], old).benefit; now += LTC.stayRevenue(s, who[s.clientId], next).benefit; });
    }
    return was ? Math.round((now / was - 1) * 1000) / 10 : null;
  }
  /* 어림한 값 → 등급마다 한 달·한 해 금액과 과목별 산출 줄. x: {rows: [{grade, people, each, self}], raise, months, add} */
  function incomeOf(x) {
    const months = one(x.months), label = (g) => (LTC.GRADES.find((q) => q.id === g) || { label: '등급 없음' }).label;
    const rows = (x.rows || []).filter((r) => num(r.people) && num(r.each)).map((r) => {
      const each = Math.round(Number((num(r.each) * (100 + num(x.raise)) / 100).toPrecision(15))), mine = Math.round(each * Math.min(100, Math.max(0, num(r.self))) / 100), line = (name, price) => ({ name: `${label(r.grade)} ${name}`, price, qty: num(r.people), unit: '명', months, by: 'income' });
      const a = line('본인부담금', mine), c = line('공단부담금', each - mine); return { grade: r.grade, label: label(r.grade), people: num(r.people), each, a, c, selfYear: lineSum(a), nhisYear: lineSum(c), year: lineSum(a) + lineSum(c) };
    });
    const add = num(x.add) ? [{ name: '가산금 월평균', price: Math.round(num(x.add)), qty: 1, months, by: 'income' }] : [];
    const lines = { i112: rows.map((r) => r.a).filter((l) => l.price), i611: rows.map((r) => r.c).filter((l) => l.price), i612: add }, amounts = {}; CARE_IN.forEach((k) => { amounts[k] = linesSum(lines[k]); });
    return { rows, lines, amounts, total: sum(CARE_IN, (k) => amounts[k]) };
  }
  // 어림한 값이 바꾸는 과목. 가산금을 비우면 직접 적어 둔 가산금수입은 그대로 둔다
  const incomeKeys = (h, r) => CARE_IN.filter((k) => k !== 'i612' || r.lines[k].length || linesOf(h, k).some((l) => l.by === 'income'));
  function setIncome(h, x) { const r = incomeOf(x); h.income = { from: x.from, to: x.to, who: x.who, raise: num(x.raise), months: one(x.months), add: num(x.add), rows: x.rows.filter((q) => num(q.people) && num(q.each)).map((q) => ({ grade: q.grade, people: num(q.people), each: num(q.each), self: num(q.self) })) }; incomeKeys(h, r).forEach((k) => setAccount(h, k, { lines: r.lines[k] })); return r; }

  /* ---------- 직원별 인건비 ----------
     직원 줄: {name, role, kind, direct, month: [급여, 수당, 일용잡급, 퇴직적립금, 사회보험] 한 달 금액, months, hand 직접 고침, own 직접 넣음, off 뺌} */
  // 예산서(doc)가 있으면 그 인력을, 없으면 예전 화면에서 넣은 직원별 금액을 쓴다
  const kindOf = (role) => (/요양보호사/.test(role) ? 'care' : /사회복지사/.test(role) ? 'social' : 'etc');
  const staffOf = (v) => (v && v.doc && LTC.bdoc ? LTC.bdoc.calculate(v.doc).staff.filter((p) => p.total).map((p, i) => ({ id: `d${i}`, name: `${p.nickname || ''}${p.count === 1 ? '' : `${p.nickname ? ' ' : ''}(${show(p.count)}명)`}`, role: p.role, kind: kindOf(p.role), direct: p.direct, months: p.months, month: p.values.map((x) => Math.round(x / (p.months || 1))), pay: p.values.slice() })) : oldStaff(v));
  const oldStaff = (v) => Object.keys((v || {}).staff || {}).filter((id) => !v.staff[id].off).map((id) => { const p = v.staff[id], month = PAY.map((_, i) => Math.round(num((p.month || [])[i]))), months = one(p.months); return Object.assign({}, p, { id, month, months, pay: month.map((m) => Math.round(m * months)) }); })
    .sort((a, b) => B.KINDS.findIndex(([k]) => k === a.kind) - B.KINDS.findIndex(([k]) => k === b.kind) || String(a.name).localeCompare(String(b.name), 'ko'));
  // 예산 과목의 산출 줄: 직종과 개월이 같은 직원을 한 줄로 묶는다(이름은 적지 않는다)
  function staffLines(rows, i) {
    const by = new Map(); rows.forEach((p) => { if (!p.month[i]) return; const k = `${p.role}|${p.months}`, x = by.get(k) || { role: p.role, months: p.months, price: 0, count: 0 }; x.price += p.month[i]; x.count += 1; by.set(k, x); });
    return Array.from(by.values(), (x) => ({ name: `${x.role || '직종 없음'} ${x.count}명 월 합계`, price: x.price, qty: 1, months: x.months, by: 'staff' }));
  }
  /* 직원 줄을 넣고 인건비 과목 다섯 개를 다시 셈한다. 직원 줄에 금액이 없는 과목(일용잡급 등)에 직접 적은 금액은 그대로 둔다 */
  function setStaff(h, staff) {
    h.staff = staff; if (!Object.keys(staff).length) delete h.staff; const rows = staffOf(h);
    PAY.forEach((k, i) => { const l = staffLines(rows, i); if (l.length || linesOf(h, k).some((x) => x.by === 'staff')) setAccount(h, k, { lines: l }); });
  }
  // 최저임금이 오른 비율(%)을 소수 첫째 자리로 올린 값. 급여 인상률의 첫 값으로 쓴다
  function wageRaise(data, ym, year) { const a = LTC.ratesFor(ym, data.rateOverrides), b = LTC.ratesFor(`${year}-01`, data.rateOverrides); return b.fallback || !(b.minWage > a.minWage) ? 0 : Math.ceil((b.minWage / a.minWage - 1) * 1000 - 1e-9) / 10; }
  const INS = [['np', (r) => r.np], ['hi', (r) => r.hi], ['ltc', (r) => r.hi * r.ltc], ['ei', (r) => r.ei + r.eiStab], ['wc', (r) => r.wc]];
  /* 급여 자료의 월평균으로 예산 연도의 직원 줄을 만든다. o: {yms, parts, year, biz, raise}
     사회보험은 급여대장의 기관부담금에 예산 연도 요율이 바뀐 만큼과 급여 인상률을 곱한다. 예산 연도 1월에 일하지 않는 직원은 뺀다 */
  function staffBase(data, o) {
    const rows = {}, gone = [], up = 1 + num(o.raise) / 100, all = {}, last = o.yms[o.yms.length - 1] || '', same = last.slice(0, 4) === String(o.year);
    o.parts.forEach((p, at) => Object.values(p.staff).forEach((s) => {
      const mine = s.amounts.map((x) => x[o.biz] || 0); if (!mine.some(Boolean)) return;
      const a = all[s.id] = all[s.id] || { first: at, last: at, sum: [0, 0, 0, 0, 0], ins: 0, next: 0 }, old = LTC.ratesFor(o.yms[at], data.rateOverrides), now = LTC.ratesFor(`${o.year}-12`, data.rateOverrides);
      a.last = at; a.s = s; mine.forEach((v, i) => { a.sum[i] += v; });
      INS.forEach(([k, rate]) => { const was = num((s.ins || {})[k]); a.ins += was; let v = was * up * (rate(old) ? rate(now) / rate(old) : 1); if (k === 'np') v = Math.min(v, now.npMax * now.np / 200); a.next += v; });
    }));
    Object.keys(all).forEach((id) => {
      const a = all[id], who = (data.staff || []).find((s) => s.id === id), on = !!who && LTC.employedRatio(who, same ? last : `${o.year}-01`) > 0;
      if (!on && !same) { gone.push(a.s.name); return; }
      const count = (on ? o.parts.length - 1 : a.last) - a.first + 1, avg = a.sum.map((v) => v / count), month = [avg[0] * up, avg[1] * up, avg[2] * up, avg[3] * up, a.ins ? avg[4] * a.next / a.ins : avg[4]].map(Math.round);
      const begin = same ? Number(o.yms[a.first].slice(5)) : 1, joined = same && a.first > 0;
      rows[id] = { name: a.s.name, role: a.s.role, kind: a.s.kind, direct: B.directOf(o.biz, a.s.job), month, months: !on ? count : joined ? 13 - begin : 12, was: Math.round(sum(avg, (v) => v)) };
    });
    return { rows, gone };
  }
  // 새로 채울 때: 직접 넣거나 고친 직원과 뺀 직원은 그대로 둔다
  const mergeStaff = (old, rows) => { const keep = {}; Object.keys(old || {}).forEach((id) => { const p = old[id]; if (p.off || p.hand || p.own) keep[id] = p; }); return Object.assign({}, rows, keep); };
  /* 급여와 수당을 고친 뒤 퇴직적립금(12분의 1)과 사회보험 기관부담금을 다시 셈한다. 보험 설정은 직원 정보의 것을 쓴다 */
  function costOf(pay, who, year, data) { const all = Math.round(num(pay)); return { retire: who && who.severance === false ? 0 : Math.round(all / 12), ins: LTC.insurance({ ins: (who || {}).ins }, all, LTC.ratesFor(`${year}-12`, (data || {}).rateOverrides)).employer.total }; }

  /* ---------- 점검 ----------
     직접 인건비 비율(고시 제11조의2): 장기요양요원 인건비 ÷ (공단부담금 + 본인부담금 + 가산금), 소수점 둘째 자리에서 반올림(제4항) */
  function laborOf(v, target) {
    const rows = staffOf(v), direct = sum(rows.filter((p) => p.direct), (p) => sum(p.pay, (x) => x)), listed = sum(rows, (p) => sum(p.pay, (x) => x)), all = sum(PAY, (k) => v.plan[k]), base = sum(CARE_IN, (k) => v.plan[k]);
    const ratio = base ? Math.round(direct * 1000 / base) / 10 : 0; let need = target && base ? Math.max(0, Math.ceil(base * target / 100 - 1e-6) - direct) : 0; if (target && ratio >= target) need = 0;
    return { rows, direct, listed, loose: all - listed, all, base, ratio, target: target || 0, need, ok: !!base && !!rows.length && ratio >= (target || 0) };
  }
  const gapOf = (v) => B.total(v.plan, 'i') - B.total(v.plan, 'o');
  /* 차액을 받을 수 있는 과목. 급여수입과 인건비는 근거가 따로 있어 뺀다.
     예산액만 적은 과목은 그대로 늘리거나 줄이고, 산출 줄이 있는 과목은 늘릴 때는 줄을 더하고 줄일 때는 단가를 고쳐 딱 맞는 줄만 고를 수 있다 */
  function fixChoices(v, rule) {
    const d = gapOf(v), out = []; if (!d) return out; const more = d > 0 ? 'o' : 'i', less = d > 0 ? 'i' : 'o', by = Math.abs(d);
    [[more, by], [less, -by]].forEach(([side, delta]) => B.accounts(side, rule).filter((a) => !PAY.includes(a.key) && !CARE_IN.includes(a.key)).forEach((a) => {
      const was = Math.round(num(v.plan[a.key])), to = was + delta, list = linesOf(v, a.key), base = { key: a.key, side, was, to, name: `${a.code} ${a.name}` };
      if (to < 0) return;
      if (!list.length) out.push(Object.assign({ id: a.key, kind: 'amount' }, base)); else if (delta > 0) out.push(Object.assign({ id: a.key, kind: 'add', add: delta }, base));
      else list.forEach((l, i) => { const goal = lineSum(l) + delta, price = r2(goal / (one(l.qty) * one(l.months))); if (goal > 0 && lineSum(Object.assign({}, l, { price })) === goal) out.push(Object.assign({ id: `${a.key}.${i}`, kind: 'price', at: i, line: l.name, price, from: num(l.price) }, base)); });
    }));
    return out.sort((a, b) => (b.was ? 1 : 0) - (a.was ? 1 : 0));
  }
  function applyFix(h, c, memo) {
    const list = linesOf(h, c.key).slice(), text = String(memo || '').trim(), why = text ? [((h.whys || {})[c.key]) || '', text].filter(Boolean).join('\n') : undefined;
    if (c.kind === 'amount') { setAccount(h, c.key, { amount: c.to, why }); return; }
    if (c.kind === 'add') list.push({ name: text, price: c.add, qty: 1, months: 1 }); else list[c.at] = Object.assign({}, list[c.at], { price: c.price });
    setAccount(h, c.key, { lines: list, why: c.kind === 'price' ? why : undefined });
  }
  /* 예산서를 내기 전에 볼 것. o: {year, biz, rule, org, target, pending}. go는 고치는 곳 */
  function planReview(v, o) {
    const errors = [], notes = [], err = (go, text) => errors.push({ go, text }), note = (go, text) => notes.push({ go, text }), ti = B.total(v.plan, 'i'), to = B.total(v.plan, 'o'), d = ti - to, x = laborOf(v, o.target), org = o.org || {};
    if (!ti && !to) { err('table', '예산이 비어 있습니다. 급여수입과 인건비부터 넣으세요.'); return { errors, notes, labor: x, gap: d, ti, to }; }
    if (!String(org.name || '').trim() || !/^\d{11}$/.test(String(org.careNo || '').replace(/[\s-]/g, ''))) err('org', '기관 이름과 장기요양기관기호 11자리를 넣으세요.');
    if (d) err('fix', `${d > 0 ? '세입' : '세출'}이 ${won(Math.abs(d))} 많습니다. 세입과 세출은 같아야 합니다.`);
    B.ALL.filter((a) => !B.allowed(a.key, o.rule) && num(v.plan[a.key])).forEach((a) => err('table', `${a.code} ${a.name}: 「${B.RULES[o.rule].name}」에 없는 과목입니다. 다른 과목으로 옮기세요.`));
    B.ALL.filter((a) => linesOf(v, a.key).length && linesSum(linesOf(v, a.key)) !== Math.round(num(v.plan[a.key]))).forEach((a) => err('table', `${a.code} ${a.name}: 산출 줄의 합 ${won(linesSum(linesOf(v, a.key)))}과 예산액 ${won(v.plan[a.key])}이 다릅니다. 과목을 열어 다시 저장하세요.`));
    if (!x.rows.length) note('staff', '직원별 인건비가 없어 직접 인건비 비율을 셈하지 못합니다. 예산서에는 임직원 보수 일람표도 붙여야 합니다.');
    else if (!x.base) note('income', '급여수입이 없어 직접 인건비 비율을 셈하지 못합니다.');
    else if (x.target && !x.ok) err('staff', `직접 인건비 비율이 ${x.ratio}%로 기준 ${x.target}%보다 낮습니다. 직접 인건비가 ${won(x.need)} 더 있어야 합니다.`);
    if (x.rows.length && x.loose) note('table', `인건비 과목의 합이 직원별로 적은 금액과 ${won(Math.abs(x.loose))} 다릅니다. 다른 금액은 직접 인건비 비율에 들어가지 않습니다.`);
    x.rows.filter((p) => !String(p.role || '').trim()).forEach((p) => err('staff', `${p.name || '이름 없는 직원'}의 직종을 적으세요.`));
    if (o.biz === 'care' && x.rows.some((p) => p.direct && !/요양보호사/.test(p.role))) note('staff', '방문요양의 사회복지사, 간호(조무)사는 고시가 정한 가산인정 인원수만큼만 직접 인건비입니다. 넘는 사람은 간접으로 바꾸세요. (고시 제11조의2 제5항 제2호, 제58조 제4항: 수급자 15명 이상 30명 미만은 1명, 30명부터는 30명 이하 단위로 1명씩 더함)');
    if (x.rows.length && x.target && o.pending) note('staff', o.pending);
    if (v.round && o.prev) { const quiet = changed(v, o.prev).filter((k) => !String((v.whys || {})[k] || '').trim()); if (quiet.length) note('changed', `바뀐 과목 ${quiet.length}개에 바꾼 사유가 없습니다(산출 줄만 있는 과목 포함): ${quiet.slice(0, 5).map((k) => { const a = B.accountOf(k, o.rule); return `${a.code} ${a.name}`; }).join(', ')}${quiet.length > 5 ? ` 외 ${quiet.length - 5}개` : ''}. 과목을 눌러 적으세요.`); }
    if (v.round && !String(v.why || '').trim()) note('extra', '추경 사유를 적으세요.');
    if (v.round && !v.date) note('extra', '추경을 확정한 날을 적으세요. 확정한 날부터 7일 안에 제출합니다.');
    return { errors, notes, labor: x, gap: d, ti, to };
  }
  // 견주는 예산과 금액이 다른 과목
  const changed = (v, prev) => B.ALL.map((a) => a.key).filter((k) => Math.round(num(((v || {}).plan || {})[k])) !== Math.round(num(((prev || {}).plan || {})[k])));

  /* ---------- 예산총칙 ----------
     사회복지시설 규칙은 예산에 예산총칙을 붙이라고 정하고(제11조 제1항 제1호), 장기요양기관 규칙의 붙임 서류(제5조)에는 없다.
     정해진 서식이 없어 두 규칙의 조문에 맞춰 글을 새로 썼다. 제1조(총액)는 예산에서 셈해 늘 맞게 두고, 제2조부터 고쳐 쓸 수 있다 */
  const RULE_FROM = { 1: '제3조~제8조', 2: '제10조, 제11조, 제13조~제16조' };
  function firstRule(v, prev, o) {
    const ti = B.total(v.plan, 'i'), to = B.total(v.plan, 'o'), wi = prev ? B.total(prev.plan, 'i') : 0, wo = prev ? B.total(prev.plan, 'o') : 0, sums = ti === to ? `세입예산과 세출예산의 총액은 각각 ${won(ti)}으로 한다.` : `세입예산의 총액은 ${won(ti)}, 세출예산의 총액은 ${won(to)}으로 한다.`;
    const move = (n, now, was, each) => (now === was ? ` ${n}의 총액은 기정예산과 같다.` : ` ${n}의 총액은 기정예산 ${won(was)}보다${each} ${won(Math.abs(now - was))} ${now > was ? '늘었다' : '줄었다'}.`);
    return `제1조(예산의 총액) ${o.year}년 ${B.bizName(o.biz)} ${v.round ? `${v.name}의 ` : ''}${sums}${v.round && prev ? ti === to && wi === wo ? move('세입예산과 세출예산', ti, wi, ' 각각') : move('세입예산', ti, wi, '') + move('세출예산', to, wo, '') : ''}`;
  }
  function baseRules(rule) {
    const two = Number(rule) === 2;
    return [
      ['예산의 내용', '과목별 예산액과 산출근거는 세입·세출명세서에 적고, 임직원의 보수는 임직원 보수 일람표에 적는다.'],
      ['예산의 목적 외 사용 금지', '모든 수입과 지출은 예산에 넣으며, 예산은 세출예산에서 정한 목적 외에는 쓸 수 없다.'],
      ['인건비 편성', '장기요양급여비용 가운데 보건복지부장관이 고시하는 비율 이상을 장기요양요원의 인건비로 편성한다. 추가경정예산을 편성하거나 예산을 전용할 때에도 같다.'],
      ['예비비', '예측할 수 없는 예산 외의 지출이나 예산을 넘는 지출에 충당하기 위하여 예비비를 세출예산에 넣을 수 있다.'],
      ['예산의 전용', two ? '시설장은 관·항·목 사이의 예산을 전용할 수 있다. 관 사이 또는 같은 관 안의 항 사이의 전용은 시설운영위원회에 보고한 뒤에 하고, 법인이 설치·운영하는 시설은 그 뒤 법인 이사회의 의결을 거친다. 관·항 사이의 예산을 전용한 때에는 결산보고서에 과목 전용조서를 붙인다.' : '기관의 장은 관·항·목 사이의 예산을 전용할 수 있다. 관·항 사이의 예산을 전용한 때에는 결산보고서에 과목 전용조서를 붙인다.'],
      ['추가경정예산', `예산이 성립된 뒤에 생긴 사유로 예산을 바꿀 필요가 있으면 추가경정예산을 편성하고, ${two ? '확정된' : '편성한'} 날부터 7일 이내에 관할 ${two ? '시장·군수·구청장' : '특별자치시장·특별자치도지사·시장·군수·구청장'}에게 제출한다.`],
      ['준용', `이 총칙에서 정하지 않은 사항은 「${B.RULES[two ? 2 : 1].name}」에 따른다.`],
    ].map(([t, x], i) => `제${i + 2}조(${t}) ${x}`).join('\n');
  }
  const rulesOf = (v, prev, o) => [firstRule(v, prev, o)].concat(String((v || {}).rules || baseRules(o.rule)).split('\n').map((t) => t.trim()).filter(Boolean));
  // 기본 문구와 같으면 저장하지 않는다. 그래야 기관기호가 바뀌어 규칙이 달라져도 맞는 글이 나온다
  function setRules(h, text, rule) { const t = String(text || '').split('\n').map((x) => x.trim()).filter(Boolean).join('\n'); if (t && t !== baseRules(rule)) h.rules = t; else delete h.rules; }

  /* ---------- 새해로 넘기기 ----------
     지난해 마지막 예산(추경이 있으면 마지막 추경)을 새해 본예산으로 옮길 모양을 만든다. 저장은 하지 않는다.
     이월금은 지난해 결산을 확정한 금액만 넣고, 새해 1월에 일하지 않는 직원은 뺀다. 추경 사유는 옮기지 않는다 */
  function nextPlan(data, y, biz) {
    const b = B.read(data, String(Number(y) - 1), biz), vs = B.versions(b), v = vs[vs.length - 1]; if (!B.total(v.plan, 'i') && !B.total(v.plan, 'o')) return null;
    const h = copyPlan(v), gone = []; Object.keys(h.plan).filter((k) => /^i91\d$/.test(k)).forEach((k) => { delete h.plan[k]; if (h.lines) delete h.lines[k]; }); Object.assign(h.plan, B.carryIn(data, y, biz));
    Object.keys(b.whys || {}).forEach((k) => { if (h.plan[k] && !/^i91\d$/.test(k) && num(h.plan[k]) === num((b.main || {})[k])) h.whys[k] = b.whys[k]; });
    if (h.staff) { const keep = {}; Object.keys(h.staff).forEach((id) => { const p = h.staff[id], who = (data.staff || []).find((s) => s.id === id); if (!p.own && !(who && LTC.employedRatio(who, `${y}-01`) > 0)) { if (!p.off) gone.push(p.name || '이름 없음'); } else keep[id] = p; }); if (gone.length) setStaff(h, keep); }
    return { from: v.name, h, gone, part: staffOf(h).filter((p) => p.months !== 12).map((p) => p.name || p.role) };
  }
  // 옮길 모양을 본예산에 넣는다. 결산에 적은 것과 추경은 건드리지 않는다
  function putMain(b, h) { b.main = Object.assign({}, h.plan); ['whys', 'lines', 'staff', 'income', 'rules'].forEach((k) => { if (h[k] && Object.keys(h[k]).length) b[k] = h[k]; else if (k !== 'rules') delete b[k]; }); }
  Object.assign(B, { changed, RULE_FROM, firstRule, baseRules, rulesOf, setRules, nextPlan, putMain, num, dec: show, lineSum, linesOf, linesSum, lineText, whyOf, whyShort, setAccount, copyPlan, fromStaff, CARE_IN, liveMonths, range, incomeBase, raiseOf, incomeOf, incomeKeys, setIncome, staffOf, setStaff, wageRaise, staffBase, mergeStaff, costOf, laborOf, gapOf, fixChoices, applyFix, planReview });
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
