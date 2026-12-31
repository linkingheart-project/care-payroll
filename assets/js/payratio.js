/* 인건비 지출내역(고시 제11조의2, 제11조의3): 급여유형마다 심사결정금액과 인건비로 지출비율을 낸다.
   화면과 무관한 순수 함수만 둔다. 공단 「종사자인건비 지출내역 신고」의 칸 번호를 그대로 쓴다.
   한 달 치: { claim: {cost ②비용, add ②가산, xcost ③비용, xadd ③가산, self ④}, rows: {care 요양보호사, social 사회복지사 등: {n ⑤, wage ⑥, ins ⑦, ret ⑧, dual ⑨, dualPay ⑩, dualOrg ⑪}}, at }
   저장하는 곳은 months[연월].filed.laborPay = {care, bath, grants} */
(function (root) {
  const LTC = root.LTC = root.LTC || {}, n0 = (v) => Math.round(Number(v) || 0), sum = (l, f) => l.reduce((a, x) => a + (Number(f(x)) || 0), 0), r1 = (a, b) => (b ? Math.round(a * 1000 / b) / 10 : null);
  const KINDS = [['care', '방문요양'], ['bath', '방문목욕']], PARTS = { care: ['care', 'family'], bath: ['bath'] };
  const ROWS = { care: [['care', '요양보호사'], ['social', '사회복지사 등']], bath: [['care', '요양보호사']] };
  const ORGS = ['노인요양시설', '노인요양공동생활가정', '주야간보호', '단기보호', '방문요양', '방문목욕', '방문간호'];
  const GRANTS = [['long', '장기근속장려금'], ['edu', '보수교육지원금'], ['hard', '인력수급취약지원금']];
  const line = () => ({ n: 0, wage: 0, ins: 0, ret: 0, dual: false, dualPay: 0, dualOrg: '' });
  const blank = (kind) => ({ claim: { cost: 0, add: 0, xcost: 0, xadd: 0, self: 0 }, rows: Object.fromEntries(ROWS[kind].map(([k]) => [k, line()])) });
  const copy = (x) => JSON.parse(JSON.stringify(x));

  /* ⑫~⑮ */
  const payOf = (r) => n0(r.wage) + n0(r.ins) + n0(r.ret) + (r.dual ? n0(r.dualPay) : 0);
  function calc(x) { const c = x.claim, labor = sum(Object.values(x.rows), payOf), base = n0(c.cost) + n0(c.add) + n0(c.self); return { cost: n0(c.cost) + n0(c.xcost) + n0(c.self), add: n0(c.add) + n0(c.xadd), labor, base, pct: r1(labor, base) }; }
  /* 기준에 모자란 인건비 */
  const need = (labor, base, target) => (base && r1(labor, base) < target ? Math.max(0, Math.ceil(base * target / 100 - 1e-6) - labor) : 0);

  /* 심사결정금액: 올린 공단 실적(claimed)이 있으면 그 합계, 없으면 방문 실적으로 계산한 금액 */
  function claimOf(m, kind) {
    const has = PARTS[kind], out = { cost: 0, add: 0, xcost: 0, xadd: 0, self: 0 }, got = Object.values(m.month.claimed || {}).flatMap((o) => has.filter((k) => o && o[k]).map((k) => o[k]));
    if (got.length) { const all = sum(got, (v) => v[0]); out.self = n0(sum(got, (v) => v[1])); out.add = n0(sum(got, (v) => v[2])); out.cost = n0(all) - out.self - out.add; return { claim: out, from: 'claimed', n: got.length }; }
    const vs = (m.visits || []).filter((x) => has.includes(x.v.service)); if (!vs.length) return { claim: out, from: '', n: 0 };
    out.self = n0(sum(m.bills || [], (b) => ((b.selfBy || {})[kind] || {}).self)); out.cost = n0(sum(vs, (x) => x.rev.benefit)) - out.self; out.add = n0(sum(vs, (x) => (x.rev.severe || 0) + (x.rev.nurse || 0)) + sum(m.adds || [], (a) => sum(has, (k) => (a.split || {})[k])));
    return { claim: out, from: 'calc', n: new Set(vs.map((x) => x.v.clientId)).size };
  }

  /* 직원 한 명의 인건비를 일한 시간으로 급여유형마다 나눈다. 월급 직원의 방문 말고 남는 시간은 담당 유형으로 본다 */
  function shares(p) {
    const w = Object.assign({}, p.serviceHours), visit = sum(Object.values(w), (h) => h), rest = p.ledger ? 0 : p.staff.payType === 'monthly' ? Math.max(0, (p.hours || 0) - visit) : p.officeHours || 0, unit = p.staff.unit || 'care';
    if (rest > 0 || !visit) w[unit] = (w[unit] || 0) + (rest || 1); const all = sum(Object.values(w), (h) => h) || 1;
    return Object.fromEntries(Object.entries(w).filter(([, h]) => h > 0).map(([k, h]) => [k, h / all]));
  }
  /* ⑤~⑧ 직종마다. 방문요양은 사회복지사와 간호(조무)사를 함께 넣고, 방문목욕은 요양보호사만 넣는다 */
  function rowsOf(pays, kind) {
    const out = blank(kind).rows;
    pays.forEach((p) => {
      const job = LTC.JOBS.find((j) => j.id === p.staff.job) || LTC.JOBS[0], to = job.id === 'caregiver' ? 'care' : ['social', 'nurse', 'nurseaide'].includes(job.id) ? 'social' : ''; if (!out[to] || !(p.laborCost > 0)) return;
      const s = shares(p), part = sum(PARTS[kind], (k) => s[k]); if (!(part > 0)) return; const r = out[to]; r.n += 1; r.wage += p.gross * part; r.ins += p.employer.total * part; r.ret += p.severance * part;
    });
    Object.values(out).forEach((r) => ['wage', 'ins', 'ret'].forEach((k) => { r[k] = n0(r[k]); })); return out;
  }
  /* 저장하기 전에 채워 보여 줄 값 */
  function auto(m, kind) { const c = claimOf(m, kind), out = blank(kind); out.claim = c.claim; out.rows = rowsOf(m.pays || [], kind); return Object.assign(out, { from: c.from, clients: c.n }); }
  /* 방문요양 사회복지사 등의 인정 인원(제58조 제4항): 수급자 15명부터 1명, 30명부터는 30명마다 1명씩 더함 */
  const allowed = (clients) => (clients < 15 ? 0 : clients < 30 ? 1 : Math.floor(clients / 30) + 1);

  const saved = (data, ym, kind) => { const x = (((data.months || {})[ym] || {}).filed || {}).laborPay; return (x && x[kind]) || null; };
  const grants = (data, ym) => ((((data.months || {})[ym] || {}).filed || {}).laborPay || {}).grants || null;
  function keep(month, kind, rec, marks, at) { const f = month.filed = month.filed || {}, one = copy({ claim: rec.claim, rows: rec.rows }); one.at = at; f.laborPay = Object.assign({}, f.laborPay, { [kind]: one, grants: Object.assign({}, marks) }); return one; }
  function drop(month, kind) { const x = (month.filed || {}).laborPay; if (!x) return; const next = Object.assign({}, x); delete next[kind]; if (KINDS.some(([k]) => next[k])) month.filed.laborPay = next; else delete month.filed.laborPay; }

  /* 그달 급여대장으로 무엇을 쓸까: 명세서를 여기서 보냈거나 마감한 달은 이 프로그램의 급여대장, 아니면 파일로 올린 급여대장이 실제로 준 급여다 */
  const useFile = (month, has) => !!has && !(month || {}).closed && !Object.keys((month || {}).slips || {}).length;
  /* 한 해: 저장한 달은 저장한 값, 아니면 계산한 값. 급여계약이 덜 된 달과 아직 끝나지 않은 달(today의 달부터, 공단 자료가 없으면)은 비운다 */
  function yearOf(data, year, kind, compute, ready, now, today) {
    const cells = Array.from({ length: 12 }, (_, i) => { const ym = `${year}-${String(i + 1).padStart(2, '0')}`; if (now && now[ym]) return Object.assign({ ym, src: now.src }, calc(now[ym])); const s = saved(data, ym, kind); if (s) return Object.assign({ ym, src: 'saved' }, calc(s)); if (!(data.months || {})[ym]) return { ym, pct: null }; const m = compute(ym); if (!m.hasData || (ready && !ready(m))) return { ym, pct: null }; const a = auto(m, kind); if (today && ym >= today && a.from !== 'claimed') return { ym, pct: null }; const c = calc(a); return Object.assign({ ym, src: 'calc' }, c.base && c.labor ? c : { pct: null, labor: 0, base: 0 }); });
    const used = cells.filter((c) => c.pct !== null), labor = sum(used, (c) => c.labor), base = sum(used, (c) => c.base); return { cells, labor, base, pct: r1(labor, base), months: used.length };
  }
  LTC.payratio = { KINDS, ROWS, ORGS, GRANTS, blank, copy, payOf, calc, need, claimOf, shares, rowsOf, auto, allowed, useFile, saved, grants, keep, drop, yearOf };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
