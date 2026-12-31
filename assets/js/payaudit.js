/* 지난 급여 점검: 이미 계산했거나 마감한 급여를 그해 법령과 고시로 다시 견주어 덜 준 것(미지급)과 더 준 것(과지급)을 찾는다.
   금액은 고치지 않는다. 화면과 무관한 순수 함수만 둔다.
   찾은 것 한 건: { ym, id, n 이름, src: old 옮겨 온 급여대장 | now 이 프로그램, item, dir: under 덜 줌 | over 더 줌, sure: 계산만으로 정해지는가, paid, want, diff, why, law } */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  const n0 = (v) => Number(v) || 0, idx = (d) => Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7)) - 1, won = (v) => `${Math.round(v).toLocaleString('ko-KR')}원`, hrs = (h) => `${Math.round(h * 100) / 100}시간`;
  const WEEK15 = 65.18, TOL = 20;   // 주 15시간을 한 달로 바꾼 시간, 단수 처리로 생기는 차이
  const LAW = { min: '최저임금법 제6조', juhyu: '근로기준법 제55조', annual: '근로기준법 제60조', extra: '근로기준법 제56조', ei: '고용보험법 제10조, 보험료징수법 제16조', hi: '국민건강보험법 제76조', ltc: '노인장기요양보험법 제9조', np: '국민연금법 제88조', tax: '소득세법 제134조', ltax: '지방세법 제103조의13', free: '소득세법 시행령 제12조·제17조의2', long: '장기요양급여 제공기준 고시(장기근속 장려금)', sum: '근로기준법 제43조', severe: '장기요양급여 제공기준 고시(중증 수급자 가산)' };

  const daysOf = (s) => { const l = Array.from(s || []).sort(); let m = ''; return l.slice(0, 5).map((d) => { const a = String(Number(d.slice(5, 7))), t = `${a === m ? '' : `${a}월 `}${Number(d.slice(8))}일`; m = a; return t; }).join(', ') + (l.length > 5 ? ` 등 ${l.length}일` : ''); }, svcOf = (s) => (s && s.size ? `${Array.from(s).join('·')} ` : '');
  /* 옮겨 온 급여대장 한 줄. o: {family 공제대상가족 수, off 공휴일에 일한 시간, night 밤 10시~아침 6시에 일한 시간, kin 가족요양 시간} */
  function row(x, ym, o) {
    const r = LTC.ratesFor(ym, (o || {}).rates), q = o || {}, out = [], pay = x.pay || {}, ded = x.ded || {}, org = x.org || {}, some = (l, re) => Object.entries(l).reduce((a, [k, v]) => a + (re.test(k) ? n0(v) : 0), 0);
    const put = (item, dir, sure, paid, want, why, law) => { const diff = Math.round(Math.abs(want - paid)); out.push({ ym, id: x.id || '', n: x.n, b: x.b || '', src: 'old', item, dir, sure, paid: Math.round(paid), want: Math.round(want), diff, why, law: LAW[law] }); };
    const free = some(pay, /비과세/), tax0 = Math.max(0, n0(x.sum) - free), h = n0(x.h), month = x.k === '월급제', base = n0(pay['기본급']), other = some(pay, /^기타수당|직책/) + (ym >= '2024-01' ? some(pay, /^식대|^급식비/) : 0), c = base + other, juhyu = some(pay, /주휴/);
    const boss = /시설장|대표|센터장/.test(x.job || '') && !n0(org['산재보험']) && !n0(org['고용보험']);
    // 1) 최저임금과 주휴수당
    if (!month && h > 0 && c > 0) {
      const least = r.minWage * h, low = least - c; if (low > 100) put('최저임금', 'under', true, c, least, `${hrs(h)}에 ${won(c)}이면 한 시간에 ${won(Math.floor(c / h))}으로 그해 최저임금 ${won(r.minWage)}보다 적습니다.`, 'min');
      if (h >= WEEK15) { const need = r.minWage * 0.2 * h, have = juhyu + Math.max(0, c - least); if (need - have > 100) put('주휴수당', 'under', false, juhyu, Math.max(juhyu, need), `한 달 ${hrs(h)}이면 한 주 평균 15시간 이상이라 주휴수당이 ${won(need)} 이상이어야 합니다. 주마다 정한 근무시간을 확인하세요.`, 'juhyu'); if (!some(pay, /연차/)) put('연차수당', 'under', false, 0, 0, '주 15시간 이상인데 연차수당이 없습니다. 연차를 실제로 썼으면 맞습니다.', 'annual'); }
    }
    if (month && !boss && base > 0) { const least = r.minWage * 209, have = c + juhyu; if (least - have > 100) put('최저임금', 'under', false, have, least, `주 40시간 한 달 209시간으로 보면 최저 월급은 ${won(least)}입니다. 달 중간에 들어오거나 근무시간이 짧으면 맞을 수 있습니다.`, 'min'); }
    // 2) 휴일·야간 가산
    if (!month && h > 0) { const rate = c / h, over = some(pay, /시간외|휴일|야간|연장/);
      if (q.off > 0 && h >= WEEK15) { const want = q.off * rate * 0.5; if (want - over > 100) put('휴일 가산수당', 'under', false, over, want, `${daysOf(q.offOn) || '공휴일'}에 ${svcOf(q.svc)}${hrs(q.off)} 일했습니다${q.offOn ? '(공휴일)' : ''}. 가족요양·가족목욕은 뺀 시간입니다. 직원이 5명 이상이면 절반을 더 줍니다. 다른 날 쉬게 하기로 서면으로 정했으면 맞습니다.`, 'extra'); }
      if (q.night > 0) { const want = q.night * rate * 0.5; if (want - over > 100) put('야간 가산수당', 'under', false, over, want, `${q.nightOn ? `${daysOf(q.nightOn)} ` : ''}밤 10시부터 아침 6시 사이에 ${svcOf(q.nsvc)}${hrs(q.night)} 일했습니다. 가족요양·가족목욕은 뺀 시간입니다. 직원이 5명 이상이면 절반을 더 줍니다.`, 'extra'); } }
    // 3) 고용보험
    const ei = n0(ded['고용보험']), eiWant = Math.floor(tax0 * r.ei / 1000) * 10, old65 = x.b && x.j ? idx(x.j) - idx(x.b) >= 780 : null;
    if (ei) { if (Math.abs(ei - eiWant) > TOL) put('고용보험료', ei > eiWant ? 'under' : 'over', true, ei, eiWant, `과세 급여 ${won(tax0)}의 ${r.ei}%는 ${won(eiWant)}인데 ${won(ei)}을 뗐습니다.`, 'ei'); }
    else if (tax0 > 0 && !boss && old65 === false && (h >= 60 || month || idx(ym) - idx(x.j) >= 3)) put('고용보험료', 'over', false, 0, eiWant, `만 65세 전에 입사했고 ${h >= 60 || month ? '한 달 60시간 이상 일했는데' : '석 달 넘게 일했는데'} 직원 몫을 떼지 않았습니다. 가입하지 않았거나 센터가 대신 냈는지 확인하세요.`, 'ei');
    // 4) 건강보험과 장기요양보험, 국민연금. 신고한 보수로 떼므로 이달 급여와 달라도 틀린 것이 아니다
    const hi = n0(ded['건강보험']), ltc = n0(ded['장기요양보험']), np = n0(ded['국민연금']), age = x.b ? idx(ym) - idx(x.b) : null, join = x.j && x.j.slice(0, 7) === ym && x.j.slice(8) > '01', full = h >= 60 || month;
    if (hi) { const want = Math.floor(hi * r.ltc / 1000) * 10; if (Math.abs(ltc - want) > TOL) put('장기요양보험료', ltc > want ? 'under' : 'over', true, ltc, want, `건강보험료 ${won(hi)}의 ${r.ltc}%는 ${won(want)}인데 ${won(ltc)}을 뗐습니다.`, 'ltc'); if (!full) put('건강보험료', 'under', false, hi, 0, `한 달 ${hrs(h)}으로 60시간이 안 되는데 뗐습니다. 근로계약이 월 60시간 이상이면 맞습니다.`, 'hi'); }
    else if (ltc) put('장기요양보험료', 'under', true, ltc, 0, '건강보험료는 떼지 않고 장기요양보험료만 뗐습니다.', 'ltc');
    else if (full && tax0 > 0 && !join && !boss) put('건강보험료', 'over', false, 0, Math.floor(tax0 * r.hi / 2000) * 10, `한 달 60시간 이상 일했는데 떼지 않았습니다. 처음 60시간을 넘은 달이거나 가입하지 않았는지 확인하세요.`, 'hi');
    if (np && age !== null && age >= 720) put('국민연금', 'under', false, np, 0, '만 60세가 넘었는데 뗐습니다. 계속 내겠다고 신청했으면 맞습니다.', 'np');
    else if (np && !full) put('국민연금', 'under', false, np, 0, `한 달 ${hrs(h)}으로 60시간이 안 되는데 뗐습니다. 근로계약이 월 60시간 이상이면 맞습니다.`, 'np');
    else if (!np && full && tax0 > 0 && !join && !boss && age !== null && age < 720) put('국민연금', 'over', false, 0, Math.floor(Math.min(r.npMax || 1e12, tax0) / 1000) * 1000 * r.np / 200, '만 60세 전이고 한 달 60시간 이상 일했는데 떼지 않았습니다. 가입하지 않았는지 확인하세요.', 'np');
    // 5) 세금. 간이세액표는 공제대상가족 수에 따라 달라지고 연말정산에서 맞춰진다
    const tax = n0(ded['소득세']), ltax = n0(ded['지방소득세']), fam = Math.max(1, n0(q.family)), want = LTC.incomeTax(tax0, fam, 0, 100);
    if (tax > want + 10 && tax > LTC.incomeTax(tax0, 1, 0, 100) + 10) put('소득세', 'under', false, tax, want, `지금 간이세액표로는 ${won(want)}입니다. 연말정산에서 돌려받았으면 맞습니다.`, 'tax'); else if (!tax && want > 0) put('소득세', 'over', false, 0, want, `지금 간이세액표로는 공제대상가족 ${fam}명일 때 ${won(want)}을 뗍니다. 가족이 더 많거나 연말정산에서 냈으면 맞습니다.`, 'tax');
    if (Math.abs(ltax - Math.floor(tax / 100) * 10) > 10) { const w = Math.floor(tax / 100) * 10; put('지방소득세', ltax > w ? 'under' : 'over', true, ltax, w, `소득세 ${won(tax)}의 10%는 ${won(w)}입니다.`, 'ltax'); }
    const cap = ym >= '2023-01' ? 200000 : 100000, meal = some(pay, /^식대.*비과세/); if (meal > cap) put('식대 비과세', 'over', false, meal, cap, `비과세 식대는 그해 월 ${won(cap)}까지입니다. 넘는 금액에서 세금과 보험료를 덜 뗐는지 확인하세요.`, 'free');
    // 6) 장기근속 장려금: 가족요양을 뺀 근무시간이 월 60시간 이상(사무실 근무는 120시간)
    if (x.j && idx(ym) - idx(x.j) >= 36 && !/시설장|대표|센터장|사무/.test(x.job || '') && LTC.longevityOf && !some(pay, /장기근속/)) { const k = month ? 'facility' : 'visit', m = idx(ym) - idx(x.j), t = LTC.longevityOf(r)[k].find((l) => m >= l[0]), work = h - n0(q.kin); if (t && work >= LTC.LONGEVITY.minHours[k]) put('장기근속 장려금', 'under', false, 0, t[1], `${m}개월째 일하고 있고 ${hrs(work)} 일했습니다. 공단에서 받았으면 직원에게 모두 줍니다. 공단에 청구했는지 확인하세요.`, 'long'); }
    // 7) 합계
    const gap = n0(x.sum) - n0(x.cut) - n0(x.net); if (Math.abs(gap) > 10) put('실수령액', gap > 0 ? 'under' : 'over', true, n0(x.net), n0(x.sum) - n0(x.cut), '지급합계에서 공제합계를 뺀 금액과 실수령액이 다릅니다.', 'sum');
    return out;
  }

  /* 가족요양 방문인가를 가리는 함수. 태그로 옮겨 온 지난 일정에는 가족요양도 '요양'으로 적혀 있어 차례로 가린다
     1) 일정에 가족관계(kin)가 적혀 있거나 그달 같은 짝의 다른 일정이 가족요양 2) 그달 청구에서 그 직원과 수급자가 가족요양뿐, 일반 요양도 있으면 방문 시간으로
     3) 그달 청구에 없으면 다른 달의 같은 짝이 가족요양을 한 적이 있거나, 그 직원이 그달 가족요양만 함 */
  function kinOf(data, ym) {
    const M = data.months || {}, now = new Map(), who = new Map(), ever = new Map(), mark = new Set(), tub = new Set(), at = (p, id) => `${p.clientId}|${id}`;
    const read = (l, m, w) => (l || []).forEach((v) => { const k = v.service === 'family' ? 'f' : v.service === 'care' ? 'c' : ''; if (!k) return; const p = at(v, v.staffId), o = m.get(p) || { f: new Set(), c: new Set() }; o[k].add(String(v.code)); m.set(p, o); if (w) w.set(v.staffId, (w.get(v.staffId) || 0) | (k === 'f' ? 1 : 2)); });
    read((M[ym] || {}).visits, now, who); Object.keys(M).forEach((k) => read(M[k].visits, ever));
    ((M[ym] || {}).plans || []).forEach((p) => { if (p.service === 'family' || (p.service === 'care' && p.kin)) [p.staffId, p.staffId2].filter(Boolean).forEach((id) => mark.add(at(p, id))); if (p.service === 'bath' && p.kin) [p.staffId, p.staffId2].filter(Boolean).forEach((id) => tub.add(at(p, id))); });
    const one = (p, id) => {
      if (p.service === 'family') return true; if (p.service !== 'care') return false; if (p.kin) return true;
      const k = at(p, id), o = now.get(k), c = String(p.code); if (o) return !!o.f.size && (!o.c.size || o.f.has(c) || !o.c.has(c));
      return mark.has(k) || who.get(id) === 1 || !!(ever.get(k) || { f: new Set() }).f.size;
    };
    /* 가족목욕: 일정에 가족관계가 적혔거나, 함께 간 두 사람 가운데 그 수급자의 가족요양을 하는 직원이 있는 목욕. 그 방문은 두 사람 모두 뺀다 */
    const isKin = (p, id) => { const k = at(p, id), o = now.get(k) || ever.get(k); return tub.has(k) || mark.has(k) || !!(o && o.f.size); };
    return (p, id) => (p.service === 'bath' ? !!p.kin || [p.staffId, p.staffId2].filter(Boolean).some((x) => isKin(p, x)) : one(p, id));
  }
  /* 방문 일정에서 직원마다 공휴일·밤에 일한 시간과 가족요양 시간. 가족요양과 가족목욕은 휴일·야간 시간에 넣지 않는다 */
  function extra(plans, holi, kin) {
    // 그날 가족요양도 한 직원은 그날 일반 방문의 공휴일 시간도 세지 않는다
    const isFam = (p, id) => (kin ? kin(p, id) : p.service === 'family'), famDay = new Set(); (plans || []).forEach((p) => { if (p.done !== false && p.service !== 'bath') [p.staffId, p.staffId2].filter(Boolean).forEach((id) => { if (isFam(p, id)) famDay.add(`${id}|${p.date}`); }); });
    const out = {}; (plans || []).forEach((p) => { if (p.done === false) return; const m = p.service === 'bath' ? 60 : n0(p.code), at = /^(\d{1,2}):(\d{2})/.exec(p.from || p.time || ''); [p.staffId, p.staffId2].filter(Boolean).forEach((id) => { const o = out[id] = out[id] || { off: 0, night: 0, kin: 0 }; if (isFam(p, id)) { if (p.service !== 'bath') o.kin += m / 60; return; } if (holi && holi(p.date) && !famDay.has(`${id}|${p.date}`)) { o.off += m / 60; (o.offOn = o.offOn || new Set()).add(p.date); (o.svc = o.svc || new Set()).add(p.service === 'bath' ? '방문목욕' : '일반 방문요양'); } if (at && m) { const a = at[1] * 60 + Number(at[2]), b = a + m, lap = (s, e) => Math.max(0, Math.min(b, e) - Math.max(a, s)); { const g = (lap(0, 360) + lap(1320, 1800)) / 60; o.night += g; if (g) { (o.nightOn = o.nightOn || new Set()).add(p.date); (o.nsvc = o.nsvc || new Set()).add(p.service === 'bath' ? '방문목욕' : '일반 방문요양'); } } } }); }); return out;
  }

  /* 이 프로그램에서 계산하거나 마감한 달. 마감한 달은 지금 고시·계산 방식으로 다시 셈해 견준다 */
  const PAYKEY = ['juhyu', 'ot', 'night', 'hol', 'hol8', 'holprem', 'paidhol', 'severe', 'longevity'], DEDKEY = ['np', 'hi', 'ltc', 'ei', 'tax', 'ltax'], KEYLAW = { juhyu: 'juhyu', severe: 'severe', longevity: 'long', np: 'np', hi: 'hi', ltc: 'ltc', ei: 'ei', tax: 'tax', ltax: 'ltax' };
  function month(data, ym) {
    const m = (data.months || {})[ym]; if (!m || !((m.visits || []).length || (m.stays || []).length || Object.keys(m.work || {}).length)) return []; const out = [], got = LTC.computeMonth(data, ym), shut = m.closed && m.snapshot; let again = null;
    if (shut) { const { snapshot: s, ...open } = m; again = LTC.computeMonth(Object.assign({}, data, { staff: s.staff, clients: s.clients, org: s.org, months: Object.assign({}, data.months, { [ym]: Object.assign(open, { closed: null }) }) }), ym); }
    got.pays.forEach((p) => {
      if (!p.gross) return; const put = (item, dir, sure, paid, want, why, law) => out.push({ ym, id: p.staff.id, n: p.staff.name, b: p.staff.birth || '', src: 'now', item, dir, sure, paid: Math.round(paid), want: Math.round(want), diff: Math.round(Math.abs(want - paid)), why, law: LAW[law] || LAW.extra }), seen = new Set();
      p.warnings.forEach((w) => { const t = /한 시간에 ([\d,.]+)원.*최저임금 ([\d,.]+)원(?:에 주휴수당을 더한 ([\d,.]+)원)?보다/.exec(w.text); if (!t) return; const v = (s) => Number(String(s).replace(/,/g, '')), svc = (p.services || []).filter((s) => s.hours && s.by !== 'monthly'), hit = svc.find((s) => w.text.startsWith(s.label)) || (svc.length === 1 ? svc[0] : null), h = hit ? hit.hours : /월급이/.test(w.text) ? 209 : 0, now = hit ? hit.amount : v(t[1]) * h, want = v(t[3] || t[2]) * h; put('최저임금', 'under', !!h, now, Math.max(now, want), w.text, 'min'); });
      p.lines.concat(p.deductions.map((d) => Object.assign({ cut: true }, d))).forEach((l) => { if (l.auto === undefined || !PAYKEY.concat(DEDKEY, 'base').includes(l.key) || Math.abs(l.amount - l.auto) <= TOL) return; const less = l.cut ? l.amount > l.auto : l.amount < l.auto; seen.add(l.key); put(l.label, less ? 'under' : 'over', false, l.amount, l.auto, `급여대장에서 직접 고친 금액입니다. 계산한 금액은 ${won(l.auto)}입니다.`, KEYLAW[l.key]); });
      const q = again && again.pays.find((x) => x.staff.id === p.staff.id); if (!q) return; const sum = (l, k) => l.filter((x) => x.key === k).reduce((a, x) => a + x.amount, 0), name = (k, a, b) => (a.concat(b).find((x) => x.key === k) || {}).label;
      PAYKEY.forEach((k) => { const a = sum(p.lines, k), b = sum(q.lines, k); if (seen.has(k) || Math.abs(a - b) <= TOL || (k === 'juhyu' && p.gross >= q.gross)) return; put(name(k, p.lines, q.lines), a < b ? 'under' : 'over', true, a, b, '마감할 때 금액이 지금 확정된 기준으로 다시 계산한 금액과 다릅니다.', KEYLAW[k]); });
      DEDKEY.forEach((k) => { const a = sum(p.deductions, k), b = sum(q.deductions, k); if (seen.has(k) || Math.abs(a - b) <= TOL) return; put(name(k, p.deductions, q.deductions), a > b ? 'under' : 'over', true, a, b, '마감할 때 뗀 금액이 지금 확정된 요율로 다시 계산한 금액과 다릅니다.', KEYLAW[k]); });
    }); return out;
  }
  /* ---------- 까닭 고르기 ----------
     직원마다 payOk['연월|항목|방향'] = { c 까닭, at 고른 날, m 메모, p 그때의 금액 }. 급여 금액이 그 뒤에 바뀌면 다시 확인할 것으로 돌아온다 */
  const BAD = ['bad', '잘못된 것이 맞음'], ETC = ['etc', '그 밖의 까닭'], LATER = ['later', '뒤에 정산했음'];
  const WAYS = {
    '고용보험료|over|0': [['center', '센터가 대신 냈음'], ['nojoin', '가입하지 않았음'], ['exempt', '가입 대상이 아님'], ['month', '다른 달에 뗐음']],
    '건강보험료|over|0': [['nojoin', '가입하지 않았음'], ['center', '센터가 대신 냈음'], ['exempt', '가입 대상이 아님'], ['first', '60시간을 처음 넘은 달'], ['month', '다른 달에 뗐음']],
    '국민연금|over|0': [['nojoin', '가입하지 않았음'], ['center', '센터가 대신 냈음'], ['exempt', '가입 대상이 아님'], ['first', '60시간을 처음 넘은 달'], ['month', '다른 달에 뗐음']],
    '건강보험료|under|1': [['deal60', '월 60시간 이상으로 계약함'], ['refund', '뒤에 돌려줬음']],
    '국민연금|under|1': [['deal60', '월 60시간 이상으로 계약함'], ['keepin', '계속 내겠다고 신청함'], ['refund', '뒤에 돌려줬음']],
    소득세: [['yearend', '연말정산에서 맞춤'], ['family', '공제대상가족이 다름'], LATER],
    주휴수당: [['short', '정한 근무시간이 주 15시간 미만'], ['inpay', '다른 수당에 들어 있음'], LATER],
    연차수당: [['used', '연차를 실제로 썼음'], ['short', '정한 근무시간이 주 15시간 미만'], LATER],
    최저임금: [['part', '달 중간에 들어오거나 나감'], ['less', '근무시간이 짧은 계약'], LATER],
    '휴일 가산수당': [['swap', '다른 날 쉬게 함'], ['five', '직원이 5명 미만이었음'], ['inpay', '다른 수당에 들어 있음'], LATER],
    '야간 가산수당': [['five', '직원이 5명 미만이었음'], ['inpay', '다른 수당에 들어 있음'], LATER],
    '식대 비과세': [['taxed', '넘는 금액은 세금을 냈음'], LATER],
    '장기근속 장려금': [['noclaim', '공단에 청구하지 않음'], ['cut', '일한 기간이 이어지지 않음'], ['month', '다른 달에 줬음']],
  };
  const okKey = (x) => `${x.ym}|${x.item}|${x.dir}`, typeOf = (x) => `${x.item}|${x.dir}|${x.paid ? 1 : 0}|${x.src}|${x.first ? 1 : 0}`;
  const waysOf = (x) => (x.first ? [LATER, ['asis', '그대로 두기로 함'], ETC] : (WAYS[`${x.item}|${x.dir}|${x.paid ? 1 : 0}`] || WAYS[x.item] || (x.src === 'now' ? [['asis', '맞게 고친 금액'], LATER] : [LATER])).concat([BAD, ETC]));
  const wayName = (x) => ((waysOf(x).find((w) => w[0] === (x.ans || {}).c) || ETC)[1]);
  /* 고른 까닭을 얹는다. first: 처음 계산에서 이미 정해진 것, done: 확인이 끝나 합계와 표시에서 빠지는 것, ans: 고른 까닭 */
  function settle(l, staff) {
    const by = new Map((staff || []).map((s) => [s.id, s.payOk || {}]));
    return l.map((x) => { const y = Object.assign({}, x, { first: x.first === undefined ? x.sure : x.first }), a = (by.get(x.id) || {})[okKey(x)]; y.sure = y.first; y.done = false; delete y.ans; if (!a || Math.abs(n0(a.p) - x.paid) > TOL) return y; y.ans = a; if (a.c === 'bad') y.sure = true; else y.done = true; return y; });
  }
  /* 고른 까닭을 직원에게 적는다. c가 비면 확인 전으로 돌린다 → 적은 건수 */
  function answer(staff, l, c, memo, today) {
    const by = new Map(); l.forEach((x) => { if (x.id) (by.get(x.id) || by.set(x.id, []).get(x.id)).push(x); }); let n = 0;
    const list = staff.map((s) => { const q = by.get(s.id); if (!q) return s; const ok = Object.assign({}, s.payOk); q.forEach((x) => { n += 1; if (c) ok[okKey(x)] = Object.assign({ c, at: today, p: x.paid }, memo ? { m: memo } : {}); else delete ok[okKey(x)]; }); const t = Object.assign({}, s, { payOk: ok }); if (!Object.keys(ok).length) delete t.payOk; return t; });
    return { list, n };
  }
  /* 같은 까닭을 고를 것끼리 묶기 → [{k, item, x 대표, list, name}] */
  const CUTS = /보험|연금|소득세/;
  const nameOf = (x) => (CUTS.test(x.item) && !x.first ? `${x.item} ${x.paid ? '뗀 달' : '안 뗀 달'}` : x.item === '연차수당' || x.item === '장기근속 장려금' ? `${x.item}이 없는 달` : `${x.item} ${x.dir === 'under' ? '덜 준 달' : '더 준 달'}`);
  function kinds(l) { const m = new Map(); l.forEach((x) => { const k = typeOf(x); if (!m.has(k)) m.set(k, { k, item: x.item, x, name: nameOf(x), list: [] }); m.get(k).list.push(x); }); return [...m.values()].sort((a, b) => b.list.length - a.list.length); }
  const total = (l0) => { const l = l0.filter((x) => !x.done); const s = (dir) => l.filter((x) => x.dir === dir).reduce((a, x) => a + x.diff, 0); return { under: s('under'), over: s('over'), nu: l.filter((x) => x.dir === 'under').length, no: l.filter((x) => x.dir === 'over').length, ask: l.filter((x) => !x.sure).length, done: l0.length - l.length }; };
  /* 직원마다 묶기 → [{id, n, list, under, over, ask, from, to}] */
  function people(l) { const m = new Map(); l.forEach((x) => { const k = x.id || `${x.n}|${x.b}`; if (!m.has(k)) m.set(k, { k, id: x.id, n: x.n, list: [] }); m.get(k).list.push(x); }); return [...m.values()].map((p) => Object.assign(p, total(p.list), { from: p.list.map((x) => x.ym).sort()[0], to: p.list.map((x) => x.ym).sort().pop(), items: [...new Set(p.list.map((x) => x.item))] })); }

  LTC.payaudit = { row, extra, kinOf, month, people, total, LAW, settle, answer, kinds, waysOf, wayName, okKey, typeOf };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
