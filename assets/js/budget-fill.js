/* 결산에 저절로 채우는 금액: 입금 기록, 급여청구, 급여대장, 퇴직적립금, 운영비를 사업(방문요양, 방문목욕 …)마다 과목별로 모은다.
   화면과 무관한 순수 함수만 둔다. 급여와 청구 계산은 engine.js의 computeMonth가 하고 여기서는 나누고 더하기만 한다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {}, B = LTC.budget, { PAY } = B;
  const n = (v) => { const x = Math.round(Number(v)); return Number.isFinite(x) ? x : 0; }, add = (o, k, v) => { if (v) o[k] = (o[k] || 0) + v; };
  const p2 = (v) => String(v).padStart(2, '0'), bizOf = (service) => (service === 'family' ? 'care' : service);

  // 운영비·기타 수입 이름으로 과목을 어림한다. 기관이 정해 둔 것(budgetMap)이 먼저다
  const OUT = [[/임차|월세|임대/, 'o136'], [/차량|주유|유류|보험료\(차/, 'o135'], [/통신|전화|인터넷|전기|수도|가스|공과금|세금|공공요금/, 'o133'], [/소모품|사무용품|수수료|전산|인쇄|교육|도서/, 'o132'],
    [/회의/, 'o123'], [/여비|출장|교통/, 'o131'], [/프로그램/, 'o331'], [/수선|수리|유지/, 'o213']];
  const IN = [[/이자/, 'i1012'], [/보조금/, 'i414'], [/후원/, 'i512'], [/차입|대출/, 'i711'], [/전입/, 'i813'], [/직원.*식/, 'i1013'], [/식재료|식대|식비/, 'i113'], [/침실/, 'i114'], [/이.?미용/, 'i115'], [/불용품|매각/, 'i1011']];
  const guess = (list, other) => (name) => { const g = list.find(([re]) => re.test(String(name || ''))); return g ? g[1] : other; };
  const guessOut = guess(OUT, 'o137'), guessIn = guess(IN, 'i1014');
  const slotOf = (map, side, name) => { const m = (map || {})[`${side}|${name}`] || {}; return { key: m.key || (side === 'o' ? guessOut : guessIn)(name), biz: m.biz || (/목욕/.test(name) ? 'bath' : ''), set: !!m.key }; };

  /* 정수 금액을 무게대로 나눈다. 더하면 늘 처음 금액이다. 무게가 없으면 other에 모두 */
  function share(amount, w, other) {
    const all = n(amount), keys = Object.keys(w).filter((k) => w[k] > 0).sort((a, b) => w[a] - w[b]), t = keys.reduce((a, k) => a + w[k], 0), out = {};
    if (!all) return out; if (!t) { out[other || 'care'] = all; return out; }
    let left = all; keys.forEach((k, i) => { const v = i === keys.length - 1 ? left : Math.round(all * w[k] / t); if (v) out[k] = v; left -= v; });
    return out;
  }
  // 일한 시간으로 본 사업별 몫. 방문하지 않은 시간은 담당 유형에 넣는다(수익률 화면과 같은 방법)
  function weights(p) {
    const w = {}; Object.keys(p.serviceHours || {}).forEach((k) => add(w, bizOf(k), p.serviceHours[k]));
    const visit = Object.values(p.serviceHours || {}).reduce((a, v) => a + v, 0), rest = p.staff.payType === 'monthly' ? Math.max(0, p.hours - visit) : p.officeHours;
    if (rest > 0 || !visit) add(w, bizOf(p.staff.unit || 'care'), rest || 1);
    return w;
  }
  const BASE = (k) => k.startsWith('base') || k.startsWith('visit-') || ['absent', 'juhyu', 'annual-in'].includes(k);
  const kindOf = (job) => (!job || job === 'caregiver' ? 'care' : job === 'social' ? 'social' : 'etc');

  /* 직접 인건비에 들어가는 장기요양요원은 급여유형마다 다르다: 「장기요양급여 제공기준 및 급여비용 산정방법 등에 관한 고시」 제11조의2 제1항의 표(보건복지부고시 제2026-189호에서 확인).
     방문요양의 간호(조무)사와 사회복지사는 제5항 제2호에 따라 가산인정 인원수만큼만 든다 */
  const STAY = ['caregiver', 'social', 'nurse', 'nurseaide', 'therapist'], DIRECT = { care: ['caregiver', 'social', 'nurse', 'nurseaide'], bath: ['caregiver'], nurse: ['nurse', 'nurseaide', 'dental'], day: STAY, short: STAY, home: STAY, group: STAY };
  const directOf = (biz, job) => (DIRECT[biz] || DIRECT.care).includes(job || 'caregiver');

  /* 한 달을 사업별로 나눈다. m: computeMonth 결과 */
  function monthParts(m) {
    const out = { ym: m.ym, benefit: {}, self: {}, grants: {}, clients: {}, staff: {}, grades: {}, adds: {} }, top = {}, kindAdd = (k, what, v) => { if (v) add(out.adds[k] = out.adds[k] || {}, what, v); }, fixed = ((m.month.copay || {}).fixed) || {};
    m.bills.forEach((b) => { top[b.client.id] = b.client.grade === '1' || b.client.grade === '2'; });
    m.visits.forEach(({ v, rev }) => { const k = bizOf(v.service); kindAdd(k, 'severe', rev.severe); kindAdd(k, 'nurse', rev.nurse); if (v.service !== 'family' && top[v.clientId]) kindAdd(k, 'heavy', rev.benefit); });   // heavy: 중증 가산이 붙는 1~2등급의 급여비용
    m.visits.forEach(({ v, rev }) => { add(out.benefit, bizOf(v.service), rev.benefit); add(out.grants, bizOf(v.service), rev.severe + rev.nurse); });
    m.stays.forEach(({ s, rev }) => add(out.benefit, s.service, rev.benefit));
    m.bills.forEach((b) => {
      // 본인부담금: 급여 종류마다 따로 계산한 몫대로. 공단이 확정한 금액을 올렸으면 그 금액을 나눈다
      const w = {}, by = {}; m.visits.forEach(({ v, rev }) => { if (v.clientId === b.client.id) add(by, bizOf(v.service), rev.benefit); }); m.stays.forEach(({ s, rev }) => { if (s.clientId === b.client.id) add(by, s.service, rev.benefit); });
      Object.keys(b.selfBy || {}).forEach((k) => add(w, k, b.selfBy[k].self));
      m.stays.forEach(({ s, rev }) => { if (s.clientId === b.client.id && LTC.SERVICES[s.service].facility) add(w, s.service, rev.benefit * ((LTC.COPAY[b.client.copay] || LTC.COPAY.general).facility / 100)); });
      const part = Object.values(w).some((v) => v > 0) ? w : by, self = fixed[b.client.id] === undefined ? b.selfPay : fixed[b.client.id];
      const mine = share(self, part), pay = share(b.fromPay || 0, part);
      Object.keys(mine).forEach((k) => add(out.self, k, mine[k]));
      out.clients[b.client.id] = { w: part, pay };
      // 예산의 급여수입을 어림할 때 쓰는 등급별 인원과 금액
      Object.keys(by).forEach((k) => { const g = out.grades[k] = out.grades[k] || {}, x = g[b.client.grade || ''] = g[b.client.grade || ''] || { people: 0, benefit: 0, self: 0 }; x.people += 1; x.benefit += n(by[k]); x.self += mine[k] || 0; });
    });
    (m.adds || []).forEach((a) => Object.keys(a.split).forEach((k) => { add(out.grants, bizOf(k), n(a.split[k])); kindAdd(bizOf(k), 'place', n(a.split[k])); }));
    m.pays.forEach((p) => {
      const w = weights(p), first = n(p.lines.filter((l) => BASE(l.key)).reduce((a, l) => a + l.amount, 0)), job = LTC.JOBS.find((j) => j.id === p.staff.job) || LTC.JOBS[0];
      const amounts = [first, n(p.gross) - first, 0, n(p.severance), n(p.employer.total)].map((v) => share(v, w)), grant = share(p.lines.filter((l) => l.key !== 'severe').reduce((a, l) => a + (l.grant || 0), 0), w);
      Object.keys(grant).forEach((k) => add(out.grants, k, grant[k])); [['longevity', 'long'], ['', 'other']].forEach(([key, what]) => { const g = share(p.lines.filter((l) => (key ? l.key === key : l.key !== 'severe' && l.key !== 'longevity')).reduce((a, l) => a + (l.grant || 0), 0), w); Object.keys(g).forEach((k) => kindAdd(k, what, g[k])); });
      out.staff[p.staff.id] = { id: p.staff.id, name: p.staff.name, role: String(job.label).split(' · ')[0], kind: kindOf(p.staff.job), job: p.staff.job || 'caregiver', ins: p.employer, w, amounts };
    });
    return out;
  }

  /* 한 해. o: {basis, map, part(ym) → monthParts}
     basis: 'work'  일한 달(급여 월) 기준. 1월에 들어온 12월분 본인부담금도 지난해 것으로 본다
            'paid'  돈이 오간 날 기준. 공단 부담금·급여는 다음 달에 오가는 것으로 보고, 입금과 퇴직적립금은 적어 둔 날짜로 본다
     결과 by[biz] = {auto, from {과목: [화면, 말]}, staff}, info 는 점검에 쓰는 것들 */
  function year(data, y, o) {
    const opt = o || {}, paid = opt.basis === 'paid', part = opt.part || ((ym) => monthParts(LTC.computeMonth(data, ym))), months = data.months || {}, all = Object.keys(months).sort(), memo = {};
    const at = (ym) => (memo[ym] = memo[ym] || (months[ym] ? part(ym) : null)), own = all.filter((k) => k.slice(0, 4) === String(y));
    const work = paid ? Array.from({ length: 12 }, (_, i) => (i ? `${y}-${p2(i)}` : `${Number(y) - 1}-12`)).filter((k) => months[k]) : own;
    const by = {}, biz = (k) => (by[k] = by[k] || { auto: {}, from: {}, people: {} }), lay = (o2, key, from) => Object.keys(o2).forEach((k) => { if (!o2[k]) return; const b = biz(k); add(b.auto, key, o2[k]); if (from && !b.from[key]) b.from[key] = from; });
    const used = (ym) => { const p = at(ym); return p && (Object.keys(p.benefit).length > 0 || Object.keys(months[ym].work || {}).length > 0 || (months[ym].expenses || []).length > 0 || !!months[ym].closed); };
    const live = work.filter(used), info = { months: own.filter(used).length, live, noClaim: [], pays: 0, noRetire: 0, left: 0 };

    /* 본인부담금: 입금 기록이 있으면 실제로 받은 돈, 하나도 없으면 청구한 금액 */
    const got = []; all.forEach((ym) => (((months[ym].copay || {}).pays) || []).concat(((months[ym].copay || {}).backs || []).map((b) => Object.assign({}, b, { amount: -b.amount, back: true }))).forEach((p) => { const d = String(p.date || ''), when = paid && d ? d.slice(0, 4) : ym.slice(0, 4); if (when === String(y)) got.push({ ym, p }); }));
    info.pays = got.filter((x) => !x.p.back).length;
    got.forEach(({ ym, p }) => { const x = ((at(ym) || {}).clients || {})[p.clientId]; lay(share(p.amount, x ? x.w : {}), 'i112', ['copay?v=match', '입금 기록']); if (p.how === '비급여') lay(share(-p.amount, x ? x.w : {}), 'i116', ['copay?v=unpaid', '비급여 이용']); });
    live.forEach((ym) => {
      const p = at(ym), nhis = {}; Object.keys(p.benefit).forEach((k) => { nhis[k] = n(p.benefit[k]) - (p.self[k] || 0); });
      if (got.length) Object.values(p.clients).forEach((c) => lay(c.pay, 'i112', ['copay?v=match', '입금 기록'])); else lay(p.self, 'i112', ['copay', '청구한 금액']);
      lay(nhis, 'i611', ['billing', '급여청구']); lay(p.grants, 'i612', ['profit', '가산금']);
      if (!(data.claimLog || []).some((c) => c.ym === ym) && Object.keys(p.benefit).length) info.noClaim.push(ym);
    });
    info.selfDue = live.reduce((a, ym) => a + Object.values(at(ym).self).reduce((x, v) => x + v, 0), 0);

    /* 인건비: 급여대장. 퇴직적립금은 넣은 기록이 있으면 그 금액, 하나도 없으면 계산한 적립액 */
    const book = all.flatMap((ym) => Object.keys(months[ym].retire || {}).map((id) => Object.assign({ ym, id }, months[ym].retire[id]))).filter((r) => (paid ? String(r.date || r.ym).slice(0, 4) : r.ym.slice(0, 4)) === String(y));
    const person = (k, s) => { const l = biz(k).people; return (l[s.id] = l[s.id] || { id: s.id, name: s.name, role: s.role, kind: s.kind, direct: directOf(k, s.job), pay: [0, 0, 0, 0, 0] }); };
    const give = (s, i, o2) => Object.keys(o2).forEach((k) => { const r = person(k, s); r.pay[i] += o2[k]; r.name = s.name; r.role = s.role; r.kind = s.kind; r.direct = directOf(k, s.job); });
    live.forEach((ym) => Object.values(at(ym).staff).forEach((s) => s.amounts.forEach((o2, i) => { if (i === 3 && book.length) { if (Object.keys(o2).length && !(months[ym].retire || {})[s.id]) info.noRetire += 1; return; } give(s, i, o2); })));
    book.forEach((r) => { const s = ((at(r.ym) || {}).staff || {})[r.id]; if (s) give(s, 3, share(r.amount, s.w)); });
    info.retire = book.length > 0;
    Object.values(by).forEach((b) => {
      b.staff = Object.values(b.people).filter((r) => r.pay.some(Boolean)); delete b.people;
      PAY.forEach((k, i) => { const v = b.staff.reduce((a, r) => a + r.pay[i], 0); if (v) { b.auto[k] = v; b.from[k] = i === 3 ? ['pays?v=retire', book.length ? '퇴직적립금 기록' : '계산한 적립액'] : ['payroll', '급여대장']; } });
    });

    /* 운영비와 기타 수입은 넣은 달 그대로. 어느 사업 것인지 정하지 않은 돈은 그달 급여비용 비율로 나눈다 */
    const names = {};
    own.forEach((ym) => [['o', 'expenses', ['expenses', '운영비']], ['i', 'income', ['expenses', '기타 수입']]].forEach(([side, k, from]) => (months[ym][k] || []).forEach((e) => {
      const v = n(e.amount), name = String(e.name || '').trim() || '이름 없음'; if (!v) return;
      const s = slotOf(opt.map, side, name), x = names[`${side}|${name}`] = names[`${side}|${name}`] || Object.assign({ side, name, amount: 0, count: 0 }, s); x.amount += v; x.count += 1;
      lay(s.biz ? { [s.biz]: v } : share(v, (at(ym) || {}).benefit || {}), s.key, from);
    })));
    info.names = Object.values(names).sort((a, b) => (a.side < b.side ? 1 : a.side > b.side ? -1 : b.amount - a.amount));
    // 은행 입금내역에서 본 공단 입금. 결산액과 견주어 보라고 보여 준다
    info.bank = (data.deposits || []).filter((d) => d.out && /요양|재가장기|건강보험|건보공단|공단부담금/.test(d.out) && String(d.date || '').startsWith(String(y))).reduce((a, d) => a + n(d.amount), 0);
    return { by, info };
  }
  const empty = () => ({ auto: {}, from: {}, staff: [] });

  /* 지난해 결산을 확정했으면 남은 돈을 전년도이월금으로 이어받는다 */
  function carryIn(data, y, biz) {
    const last = B.read(data, String(Number(y) - 1), biz).done; if (!last) return {};
    const all = Math.max(0, n(last.carry)), gift = Math.min(all, n(last.gift)), out = {}; add(out, 'i911', all - gift); add(out, 'i912', gift); return out;
  }
  /* 한 사업의 한 해: 자동 금액에 이월금까지. fill: year()의 결과 */
  function one(data, y, biz, fill) {
    const x = Object.assign(empty(), fill.by[biz]), c = carryIn(data, y, biz), from = Object.assign({}, x.from);
    Object.keys(c).forEach((k) => { from[k] = ['', `${Number(y) - 1}년 결산`]; });
    return { auto: Object.assign({}, x.auto, c), from, staff: x.staff };
  }
  Object.assign(B, { directOf, guessOut, guessIn, slotOf, share, monthParts, fillYear: year, fillOne: one, carryIn });
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
