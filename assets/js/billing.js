/* 급여청구와 본인부담금을 한 줄로 모으는 계산. 금액은 engine의 달 계산과 공단 확정 금액에서만 온다. 화면과 무관한 순수 함수만 둔다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  const sum = (l, f) => l.reduce((a, x) => a + (Number(f(x)) || 0), 0);
  const p2 = (n) => String(n).padStart(2, '0');
  const boxOf = (data, ym) => ((data.months || {})[ym] || {}).copay || {};
  const hasWork = (data, ym) => { const m = (data.months || {})[ym]; return !!m && !!((m.visits || []).length || (m.stays || []).length); };
  /* 서비스 실적은 없고 공단 청구확정 금액만 있는 지난 달 */
  const onlyClaim = (data, ym) => { const m = (data.months || {})[ym]; return !!m && !hasWork(data, ym) && Object.keys(m.claimed || {}).length > 0 && Object.keys((m.copay || {}).fixed || {}).length > 0; };
  const monthsWith = (data) => Object.keys(data.months || {}).filter((ym) => hasWork(data, ym) || onlyClaim(data, ym)).sort();
  // 청구확정 금액만으로 만든 그달의 줄. 급여에서 공제한 돈은 입금 기록('급여 공제')으로만 센다
  function claimRows(data, ym) {
    const m = data.months[ym], fixed = m.copay.fixed, by = {}; (data.clients || []).forEach((c) => { by[c.id] = c; });
    return Object.keys(m.claimed).filter((id) => by[id]).map((id) => { const l = Object.values(m.claimed[id]), total = sum(l, (x) => x[0]), self = fixed[id] !== undefined ? fixed[id] : sum(l, (x) => x[1]); return { client: LTC.clientAsOf ? LTC.clientAsOf(by[id], ym) : by[id], selfPay: self, total, nhis: total - self, fromPay: 0 }; });
  }
  // 입금을 하나도 넣지 않은 지난 달은 미납으로 세지 않는다
  const blankMonth = (data, ym) => onlyClaim(data, ym) && !(boxOf(data, ym).pays || []).length;

  /* 그달 수급자마다 급여비용·본인부담금·입금. 공단 청구확정내역을 올린 달은 확정된 본인부담금을 쓴다
     ded: 급여계약대로 가족요양보호사 급여에서 공제하기로 한 돈. 그달에 통장으로 받은 돈이 있으면 그만큼은 공제하지 않은 것으로 본다(fromPay)
     can: 이달에 더 받을 수 있는 돈. 급여에서 공제한 것으로 본 달은 본인부담금 전액(실제로는 입금했을 수 있다)
     backs: 더 받은 돈을 돌려주거나 다른 달로 넘긴 기록(copay.backs). 넘겨받은 달에는 음수로 적혀 있어 paid = 입금 − backs
     state: paid 다 받음 · part 일부 · none 안 받음 · over 더 받음 · zero 낼 돈 없음 */
  function monthRows(data, ym, computed) {
    const m = computed || (hasWork(data, ym) ? LTC.computeMonth(data, ym) : null), box = boxOf(data, ym);
    return ((m && m.bills && m.bills.length ? m.bills : null) || (onlyClaim(data, ym) ? claimRows(data, ym) : [])).map((b) => {
      const id = b.client.id, pays = (box.pays || []).filter((p) => p.clientId === id).sort((x, y) => String(x.date).localeCompare(String(y.date))), backs = (box.backs || []).filter((p) => p.clientId === id), back = sum(backs, (p) => p.amount), paid = sum(pays, (p) => p.amount) - back;
      const fixed = !!box.fixed && box.fixed[id] !== undefined, self = fixed ? box.fixed[id] : b.selfPay, ded = b.fromPay || 0, fromPay = paid > 0 ? Math.min(ded, Math.max(0, self - paid)) : ded, due = Math.max(0, self - fromPay), left = Math.max(0, due - paid);
      return { id, client: b.client, ym, total: b.total || 0, nhis: b.nhis || 0, fixed, calc: b.selfPay, self, ded, fromPay, due, pays, backs, back, paid, left, can: left || (ded > 0 ? Math.max(0, self - paid) : 0), receipt: ((box.receipts || {})[id] || {}).no || '',
        state: due <= 0 && paid <= 0 ? 'zero' : paid > due ? 'over' : paid === due ? 'paid' : paid > 0 ? 'part' : 'none' };
    }).sort((a, b) => a.client.name.localeCompare(b.client.name, 'ko'));
  }

  const payId = (pays) => { const p = pays[pays.length - 1]; return p ? p.dep || p.id : ''; };
  // 모자라거나 더 받은 까닭으로 적어 둔 글
  const sayOf = (pays) => pays.map((p) => p.gap).filter(Boolean).join(', ');
  /* before 달보다 앞선 달에서 아직 못 받은 돈. 오래된 달부터 */
  function unpaid(data, before, rows) {
    const by = {};
    monthsWith(data).filter((ym) => ym < before && !blankMonth(data, ym)).forEach((ym) => (rows ? rows(ym) : monthRows(data, ym)).filter((r) => r.left > 0).forEach((r) => {
      const x = by[r.id] = by[r.id] || { id: r.id, client: r.client, months: [], left: 0 }; x.client = r.client; x.months.push({ ym, left: r.left, due: r.due, paid: r.paid, say: sayOf(r.pays), pay: payId(r.pays) }); x.left += r.left;
    }));
    return Object.values(by).sort((a, b) => a.months[0].ym.localeCompare(b.months[0].ym) || b.left - a.left);
  }

  /* 더 받은 돈: 청구한 것보다 많이 받은 달. 돌려주거나 넘긴 기록도 함께 낸다. 새 달부터 */
  function overs(data, rows) {
    return monthsWith(data).flatMap((ym) => (rows ? rows(ym) : monthRows(data, ym)).flatMap((r) => (r.state === 'over' ? [{ id: r.id, client: r.client, ym, self: r.self, due: r.due, got: r.paid + r.back, paid: r.paid, over: r.paid - r.due, pays: r.pays, done: null }] : []).concat(r.backs.filter((b) => b.amount > 0).map((b) => ({ id: r.id, client: r.client, ym, self: r.self, due: r.due, got: r.paid + r.back, paid: r.paid, over: b.amount, pays: r.pays, done: b }))))).sort((a, b) => !!a.done - !!b.done || b.ym.localeCompare(a.ym) || a.client.name.localeCompare(b.client.name, 'ko'));
  }
  /* 더 받은 돈이 비급여 이용(non)이면 본인부담금에서 빼고 비급여로 받은 돈으로 적는다. pay: 그 입금의 번호(입금을 지우면 함께 지운다)
     돌려주거나(to 없음) 다른 달로 넘긴다(to). 받은 입금 기록은 그대로 두고 따로 적는다. 넘기면 두 달에 짝으로 적는다. box(ym)는 그달의 copay 칸 */
  function putBack(box, o) {
    const put = (ym, x) => { const b = box(ym); b.backs = (b.backs || []).concat(x); }, one = { id: o.id, clientId: o.cid, date: o.date, amount: o.amount, how: o.non ? '비급여' : o.to ? '넘김' : '환불' }; if (o.memo) one.memo = o.memo;
    if (o.non) { put(o.ym, Object.assign(one, o.pay ? { pay: o.pay } : {})); return; }
    put(o.ym, Object.assign({}, one, o.to ? { to: o.to } : { way: o.way || '', name: o.name || '' })); if (o.to) put(o.to, Object.assign({}, one, { amount: -o.amount, from: o.ym }));
  }
  // 입금을 지우거나 다른 달로 옮긴 뒤 남은 비급여 기록을 치운다
  const tidy = (data) => Object.values(data.months || {}).forEach((m) => { const b = m.copay; if (!b || !b.backs) return; b.backs = b.backs.filter((x) => x.how !== '비급여' || !x.pay || (b.pays || []).some((p) => (p.dep || p.id) === x.pay && p.clientId === x.clientId)); if (!b.backs.length) delete b.backs; });
  const dropBack = (data, id) => Object.values(data.months || {}).forEach((m) => { const b = m.copay; if (b && b.backs) { b.backs = b.backs.filter((x) => x.id !== id); if (!b.backs.length) delete b.backs; } });
  const backText = (b) => (b.how === '비급여' ? '비급여 이용' : b.how === '환불' ? '돌려줌' : b.amount > 0 ? '다른 달로 넘김' : '다른 달에서 넘어옴');

  /* 한 해: 수급자마다 달별 청구·입금·미납 */
  function yearRows(data, year) {
    const rows = {}, blank = (v) => Array(12).fill(v);
    for (let i = 0; i < 12; i++) monthRows(data, `${year}-${p2(i + 1)}`).forEach((x) => {
      const r = rows[x.id] = rows[x.id] || { id: x.id, name: x.client.name, copay: x.client.copay, due: blank(0), paid: blank(0), left: blank(0), total: blank(0), nhis: blank(0), day: blank(''), receipt: blank(''), card: blank(0), non: blank(0), pays: [] };
      r.copay = x.client.copay; r.due[i] = x.due; r.paid[i] = x.paid; r.left[i] = blankMonth(data, x.ym) ? 0 : x.left; r.total[i] = x.total; r.nhis[i] = x.nhis; r.receipt[i] = x.receipt;
      x.pays.forEach((p) => { if (howOf(p) === '카드') r.card[i] += p.amount; r.pays.push({ date: p.date || '', amount: p.amount, month: i + 1, how: howOf(p), id: p.dep || p.id }); if ((p.date || '') > r.day[i]) r.day[i] = p.date || ''; }); x.backs.forEach((b) => { if (b.how === '비급여') { r.non[i] += b.amount; const l = r.pays.filter((p) => p.month === i + 1 && !p.back), p = l.find((y) => y.id === b.pay) || l.find((y) => y.amount - (y.non || 0) >= b.amount); if (p) { p.non = (p.non || 0) + b.amount; p.item = b.memo || ''; if (p.how === '카드') r.card[i] -= b.amount; return; } } r.pays.push({ date: b.date || '', amount: -b.amount, month: i + 1, how: backText(b), back: true }); });
    });
    return Object.values(rows).sort((a, b) => a.name.localeCompare(b.name, 'ko'));
  }
  /* 한 해를 달마다 한 줄로: 급여비용·부담금·입금과 직원 급여 */
  function yearSum(data, year) {
    return Array.from({ length: 12 }, (_, i) => {
      const ym = `${year}-${p2(i + 1)}`, m = hasWork(data, ym) ? LTC.computeMonth(data, ym) : null, rows = m ? monthRows(data, ym, m) : onlyClaim(data, ym) ? monthRows(data, ym) : [], s = (k) => sum(rows, (r) => r[k]), pays = ((m && m.pays) || []).filter((p) => p.gross > 0), t = (f) => sum(pays, f);
      return { ym, clients: rows.filter((r) => r.total > 0).length, total: s('total'), nhis: s('nhis'), self: s('self'), n: sum(rows, (r) => r.pays.length), paid: s('paid'), fromPay: s('fromPay'), left: blankMonth(data, ym) ? 0 : s('left'), staff: pays.length, gross: t((p) => p.gross), net: t((p) => p.net), cut: t((p) => p.gross - p.net) };
    });
  }
  const HOWS = ['계좌이체', '자동이체', '카드', '현금', '급여 공제'];
  /* 통장에도 급여대장에도 없는 입금의 사유. 받은 방법이 드러나는 사유는 방법도 함께 바꾼다 */
  const BASIS = ['급여공제 미기록', '현금으로 받음', '카드로 받음', '다른 통장으로 받음', '통장내역을 아직 안 올림', '케어포에 잘못 적음', '입금 확인 안 됨'], BASIS_HOW = { '급여공제 미기록': '급여 공제', '현금으로 받음': '현금', '카드로 받음': '카드' };
  const howOf = (p) => (HOWS.includes(p.how) ? p.how : p.src === 'bank' ? '계좌이체' : '');

  /* 일정 · 급여기록 · 청구 횟수를 수급자와 급여 종류마다 견준다. today까지 지난 일정만 기록이 있어야 한다
     state: same 같음 · diff 다름 · noplan 일정 없음 · noclaim 청구자료 없음 */
  function compare(data, ym, today, computed) {
    const m = (data.months || {})[ym] || {}, by = {}, got = (cid, svc) => { const k = `${cid}|${svc}`; return by[k] = by[k] || { clientId: cid, service: svc, plan: 0, done: 0, miss: 0, claim: 0, amount: 0, src: false, staff: {} }; };
    const who = (x, sid, k, n) => { const s = x.staff[sid || ''] = x.staff[sid || ''] || { plan: 0, done: 0, claim: 0 }; s[k] += n; };
    (m.plans || []).forEach((p) => { const x = got(p.clientId, p.service); x.plan += 1; who(x, p.staffId, 'plan', 1); if (p.done) { x.done += 1; who(x, p.staffId, 'done', 1); } else if (p.date < today) x.miss += 1; });
    const comp = computed || (hasWork(data, ym) ? LTC.computeMonth(data, ym) : null);
    ((comp && comp.visits) || []).forEach(({ v, rev }) => { const x = got(v.clientId, v.service), n = Number(v.count) || 0; x.claim += n; x.amount += rev.benefit || 0; if (v.src === 'claim') x.src = true; who(x, v.staffId, 'claim', n); });
    return Object.values(by).map((x) => Object.assign(x, { gap: x.claim - x.plan, state: !x.claim ? 'noclaim' : !x.plan ? 'noplan' : x.claim === x.plan ? 'same' : 'diff' }));
  }

  /* 상담할 때 쓰는 계산: 가상 수급자 한 명의 한 달을 달 계산에 그대로 넣는다 */
  function quote(data, ym, o) {
    const visits = (o.visits || []).filter((v) => Number(v.count) > 0).map((v, i) => Object.assign({ id: `q${i}`, clientId: 'q', staffId: '', sunday: 0, holiday: 0, night: 0 }, v));
    const tmp = { version: 2, org: {}, staff: [], rateOverrides: data.rateOverrides || {}, clients: [{ id: 'q', name: '', grade: o.grade, copay: o.copay }], months: { [ym]: Object.assign(LTC.emptyMonth(), { visits }) } };
    const b = visits.length ? LTC.computeMonth(tmp, ym).bills[0] : null, limit = LTC.ratesFor(ym, data.rateOverrides).limit[o.grade] || 0;
    return { limit, cost: b ? b.total : 0, inside: b ? b.copay : 0, over: b ? b.over : 0, pay: b ? b.selfPay : 0, nhis: b ? b.nhis : 0 };
  }

  LTC.billing = { onlyClaim, blankMonth, monthRows, unpaid, yearRows, yearSum, compare, quote, monthsWith, HOWS, howOf, overs, putBack, dropBack, tidy, backText, payId, BASIS, BASIS_HOW };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
