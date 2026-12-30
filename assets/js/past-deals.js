/* 지난 급여대장을 거꾸로 셈해 근무자마다 근로계약의 조건과 기간을 정리한다. 서명한 계약서가 아니라 급여대장을 바탕으로 정리한 것이다.
   - 시급제: 서비스별 직원급여 ÷ 그 서비스의 근로시간 = 시간당 금액(기본시급·주휴·연차를 더한 것). 기본시급은 기본급 ÷ 근로시간
   - 조건이 바뀌면 계약 기간을 나눈다. 앞뒤 달과 맞지 않는 달은 계약으로 만들지 않고 확인할 달로 남긴다. 화면과 무관한 순수 함수만 둔다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  const SVC = { care: '일반요양', family: '가족요양', bath: '방문목욕', month: '월급' }, WORK = '방문요양', BATH = '방문목욕', DED = '가족요양본인부담금';
  const idx = (ym) => Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5, 7)) - 1, last = (ym) => `${ym}-${String(new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0)).getUTCDate()).padStart(2, '0')}`;

  /* 방문 일정 → {직원: {care 일반요양 시간, family 가족요양 시간, bath 목욕 횟수}} */
  function hoursOf(plans) {
    const out = {}; (plans || []).forEach((p) => [p.staffId, p.staffId2].filter(Boolean).forEach((id) => { const o = out[id] = out[id] || { care: 0, family: 0, bath: 0 }; if (p.service === 'bath') o.bath += 1; else if (p.service === 'family' || (p.kin && p.service === 'care')) o.family += (Number(p.code) || 0) / 60; else if (p.service === 'care') o.care += (Number(p.code) || 0) / 60; })); return out;
  }
  const span = (won, h) => ({ lo: (won - 4) / h, hi: (won + 4) / h, r: won / h }), near = (s, rate) => rate >= s.lo - 0.5 && rate <= s.hi + 0.5;

  /* 한 사람의 달마다 근거 → [{ym, svc, won, h, lo, hi, r, row}] 와 서비스가 섞여 정하지 못한 달 */
  function points(list) {
    const out = [], mix = [];
    list.forEach(({ ym, x, v }) => {
      if (x.k === '월급제') { if (x.pay['기본급']) out.push({ ym, svc: 'month', won: x.pay['기본급'], h: 1, lo: x.pay['기본급'], hi: x.pay['기본급'], r: x.pay['기본급'], x }); return; }
      const y = x.svc[WORK] || 0, b = x.svc[BATH] || 0, w = v || { care: 0, family: 0, bath: 0 }; if (!x.h || !(y || b)) return;
      const bh = b ? (y ? Math.min(w.bath, x.h) : x.h) : 0, ch = x.h - bh, put = (svc, won, h) => out.push(Object.assign({ ym, svc, won, h, x }, span(won, h)));
      if (b && bh) put('bath', b, bh); else if (b) mix.push({ ym, x, v: w, why: '목욕 횟수를 알 수 없음' });
      if (!y) return; if (ch <= 0) { mix.push({ ym, x, v: w, why: '근로시간이 맞지 않음' }); return; }
      if (w.care && w.family) mix.push({ ym, x, v: w, y, ch, why: '일반요양과 가족요양이 섞임' }); else put(w.family && !w.care ? 'family' : 'care', y, ch);
    });
    return { out, mix };
  }

  /* o {wage: {연월: 급여대장 줄(id 있음)}, hours: {연월: hoursOf 결과}, from, until, leave: {직원: 퇴사일}} → {직원: {deals, checks}}
     deals [{svc, from, to, unit: hour|month, rate 시간당(월급은 한 달) 금액, base 기본시급, juhyu, annual, items {수당: [가장 적은, 가장 많은]}, hours: [적은, 많은], n 달 수, gap 급여가 없던 달 수, job, copay}]. base·juhyu·annual은 셈이 맞을 때만 있다
     checks [{ym, svc, rate, won, h, why}] */
  function build(o) {
    const by = {}; Object.keys(o.wage).filter((ym) => (!o.from || ym >= o.from) && (!o.until || ym <= o.until)).sort().forEach((ym) => (o.wage[ym] || []).forEach((x) => { if (x.id) (by[x.id] = by[x.id] || []).push({ ym, x, v: ((o.hours || {})[ym] || {})[x.id] }); }));
    const all = {}, common = {}; Object.entries(by).forEach(([id, l]) => { all[id] = points(l); all[id].out.forEach((p) => { if (p.svc === 'month') return; const k = `${p.ym.slice(0, 4)}|${Math.round(p.r)}`; common[k] = (common[k] || 0) + 1; }); });
    const known = (p) => (common[`${p.ym.slice(0, 4)}|${Math.round(p.r)}`] || 0) >= 5, out = {};
    Object.entries(all).forEach(([id, { out: pts, mix }]) => {
      const deals = [], checks = [], rateAt = (svc, ym) => { const l = pts.filter((p) => p.svc === svc).sort((a, b) => Math.abs(idx(a.ym) - idx(ym)) - Math.abs(idx(b.ym) - idx(ym)) || (b.ym === ym) - (a.ym === ym)); return l.length && Math.abs(idx(l[0].ym) - idx(ym)) <= 6 ? l[0].r : 0; };
      // 요양과 목욕을 함께 한 달: 따로 나누면 맞지 않고 합쳐서 나누면 여럿이 쓰는 금액이 되면, 시간 나눔만 어긋난 것이니 그 금액으로 본다
      const total = (x) => Object.assign({ ym: x.ym }, span((x.x.svc[WORK] || 0) + (x.x.svc[BATH] || 0), x.x.h));
      pts.filter((p) => p.svc === 'bath').forEach((p) => { const q = pts.find((w) => w.ym === p.ym && (w.svc === 'care' || w.svc === 'family')), m = !q && mix.find((w) => w.ym === p.ym && w.y); if ((!q && !m) || (known(p) && (!q || known(q)))) return; const t = total(p); if (!known(t)) return;
        [p].concat(q || []).forEach((w) => Object.assign(w, { lo: t.lo, hi: t.hi, r: t.r })); if (m) { mix.splice(mix.indexOf(m), 1); ['care', 'family'].forEach((svc) => pts.push({ ym: p.ym, svc, won: Math.round(t.r * m.v[svc]), h: m.v[svc], lo: t.lo, hi: t.hi, r: t.r, x: p.x })); } });
      // 두 요양이 섞인 달: 시간당 금액이 같거나, 가까운 달의 금액으로 셈이 맞으면 두 계약의 근거로 쓴다
      mix.forEach((m) => {
        if (!m.y) { checks.push({ ym: m.ym, svc: '', why: m.why, won: m.x.pay['기본급'] || 0, h: m.x.h }); return; } const one = Object.assign({ ym: m.ym, x: m.x }, span(m.y, m.ch)), c = rateAt('care', m.ym), f = rateAt('family', m.ym), fit = (r1, r2) => Math.abs(Math.round(r1) * m.v.care + Math.round(r2) * m.v.family - m.y) <= m.ch;
        if (known(one) || (c && near(one, Math.round(c)))) { pts.push(Object.assign({}, one, { svc: 'care', won: m.y, h: m.ch }), Object.assign({}, one, { svc: 'family', won: m.y, h: m.ch })); return; }
        const same = Math.abs(m.v.care + m.v.family - m.ch) < 0.01; if (same && c && f && fit(c, f)) { [['care', c], ['family', f]].forEach(([svc, r]) => pts.push({ ym: m.ym, svc, won: Math.round(r * m.v[svc]), h: m.v[svc], lo: r - 1, hi: r + 1, r, x: m.x })); return; }
        const g = same && f ? (m.y - f * m.v.family) / m.v.care : 0, q = same && c ? (m.y - c * m.v.care) / m.v.family : 0, sure = (r) => r > 0 && (common[`${m.ym.slice(0, 4)}|${Math.round(r)}`] || 0) >= 5;
        if (sure(g) || sure(q)) { const rc = sure(g) ? g : c, rf = sure(g) ? f : q; [['care', rc], ['family', rf]].forEach(([svc, r]) => pts.push({ ym: m.ym, svc, won: Math.round(r * m.v[svc]), h: m.v[svc], lo: r - 1, hi: r + 1, r, x: m.x })); return; }
        checks.push({ ym: m.ym, svc: '', why: m.why, won: m.y, h: m.ch, rate: Math.round(one.r) });
      });
      Object.keys(SVC).forEach((svc) => {
        const l = pts.filter((p) => p.svc === svc).sort((a, b) => a.ym.localeCompare(b.ym)), segs = []; let c = null;
        l.forEach((p) => { if (c && Math.max(c.lo, p.lo) <= Math.min(c.hi, p.hi) + 0.01) { c.lo = Math.max(c.lo, p.lo); c.hi = Math.min(c.hi, p.hi); c.l.push(p); } else { c = { lo: p.lo, hi: p.hi, l: [p] }; segs.push(c); } });
        // 한 달만 다르고 여럿이 쓰는 금액도 아니면 확인할 달. 그 앞뒤가 같은 금액이면 이어진 한 계약으로 본다
        // 한 가지 일만 한 달이 100원 단위로 똑떨어지면 한 달짜리 계약으로 둔다
        const meet = (a, b) => Math.max(a.lo, b.lo) <= Math.min(a.hi, b.hi) + 0.01, keep = []; segs.forEach((s, at) => { if (s.l.length < 2 && ![segs[at - 2], segs[at + 2]].some((o) => o && meet(o, s)) && svc !== 'month' && !known(s.l[0]) && !(s.l[0].won === Math.round(s.l[0].r / 100) * 100 * s.l[0].h && Object.values(s.l[0].x.svc).filter(Boolean).length === 1)) { const p = s.l[0]; checks.push({ ym: p.ym, svc, why: '시간당 금액이 앞뒤 달과 다름', won: p.won, h: p.h, rate: Math.round(p.r) }); return; } const b = keep[keep.length - 1]; if (b && meet(b, s)) { b.lo = Math.max(b.lo, s.lo); b.hi = Math.min(b.hi, s.hi); b.l = b.l.concat(s.l); } else keep.push(s); });
        keep.forEach((s, i) => {
          // 월급제의 첫 달·마지막 달이 뚜렷이 적으면 한 달을 다 채우지 않은 것으로 보고 확인할 달로 남긴다
          const by2 = [keep[i - 1], keep[i + 1]].filter(Boolean); if (svc === 'month' && s.l.length === 1 && by2.some((b) => s.l[0].won < b.l[0].won * 0.9)) { const p = s.l[0]; checks.push({ ym: p.ym, svc, why: '한 달을 다 채우지 않은 급여로 보임', won: p.won, h: p.x.h, rate: p.won }); return; }
          const n = s.l.length, a = s.l[0], z = s.l[n - 1], mid = (s.lo + s.hi) / 2, ints = Math.ceil(s.lo - 1e-6) <= Math.floor(s.hi + 1e-6), five = Math.round(mid / 10) * 10, rate = five >= s.lo && five <= s.hi ? five : ints ? Math.round(Math.min(Math.max(mid, Math.ceil(s.lo - 1e-6)), Math.floor(s.hi + 1e-6))) : Math.round(mid), xs = s.l.map((p) => p.x);
          const whole = xs.filter((x) => x.h && x.pay['기본급']), only = whole.filter((x) => Object.values(x.svc).filter(Boolean).length === 1), src = only.length ? only : whole, big = src.slice().sort((p, q) => q.h - p.h)[0], items = {};
          xs.forEach((x) => Object.entries(x.pay).forEach(([k, v]) => { if (['기본급', '주휴수당', '연차수당'].includes(k) || !v) return; const t = items[k] = items[k] || [v, v, 0]; t[0] = Math.min(t[0], v); t[1] = Math.max(t[1], v); t[2] += 1; }));
          const hs = s.l.map((p) => (svc === 'month' ? p.x.h : p.h)), per = (k) => (big ? Math.round((big.pay[k] || 0) / big.h) : 0), join = a.x.j && a.x.j.slice(0, 7) === a.ym ? a.x.j : `${a.ym}-01`;
          const pay = svc === 'month' ? null : { base: per('기본급'), juhyu: per('주휴수당'), annual: per('연차수당') }, sound = pay && pay.base > 0 && pay.base + pay.juhyu + pay.annual <= rate + 3, bye = (o.leave || {})[id], to = bye && bye.slice(0, 7) === z.ym && bye >= join ? bye : last(z.ym), gap = idx(z.ym) - idx(a.ym) + 1 - n;
          deals.push(Object.assign({ svc, from: join, to, unit: svc === 'month' ? 'month' : 'hour', rate, n, hours: [Math.min(...hs), Math.max(...hs)], job: z.x.job, items }, sound ? pay : {}, gap > 0 ? { gap } : {}, xs.some((x) => x.ded[DED]) && svc === 'family' ? { copay: true } : {}));
        });
      });
      out[id] = { deals: deals.sort((a, b) => a.from.localeCompare(b.from) || Object.keys(SVC).indexOf(a.svc) - Object.keys(SVC).indexOf(b.svc)), checks: checks.sort((a, b) => a.ym.localeCompare(b.ym)) };
    });
    return out;
  }
  /* 새로 정리한 것을 직원에게 넣는다. 사람이 확인했거나 고친 계약(ok)과 그 기간에 겹치는 것은 건드리지 않는다. 지금 급여를 셈하는 급여계약(contracts)에는 넣지 않는다 */
  function apply(staff, made, newId) {
    let n = 0, c = 0, kept = 0; const list = (staff || []).map((s) => { const m = made[s.id]; if (!m) return s; const ok = (s.pastDeals || []).filter((d) => d.ok), seen = new Set((s.pastChecks || []).filter((x) => x.ok).map((x) => `${x.ym}|${x.svc}|${x.why}`)), old = s.pastDeals || [];
      const add = m.deals.filter((d) => !ok.some((k) => k.svc === d.svc && k.from <= d.to && k.to >= d.from)).map((d) => Object.assign({ id: (old.find((k) => !k.ok && k.svc === d.svc && k.from === d.from) || {}).id || newId() }, d)); n += add.length; kept += ok.length;
      const checks = m.checks.map((x) => (seen.has(`${x.ym}|${x.svc}|${x.why}`) ? Object.assign({}, x, { ok: true }) : x)); c += checks.filter((x) => !x.ok).length;
      const next = Object.assign({}, s, { pastDeals: ok.concat(add).sort((a, b) => a.from.localeCompare(b.from)) }); if (checks.length) next.pastChecks = checks; else delete next.pastChecks; return next; });
    return { list, n, checks: c, kept };
  }
  LTC.pastDeals = { apply, SVC, hoursOf, points, build };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
