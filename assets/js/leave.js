/* 연차: 입사일을 기준으로 발생한 날수, 쓴 날수, 남은 날수를 센다(근로기준법 제60조).
   1년이 되기 전에는 한 달을 채울 때마다 1일(최대 11일, 입사 1년이 되는 날 없어짐), 1년이 되면 15일, 3년째부터 2년마다 1일씩 더해 최대 25일.
   주 15시간 미만(제18조 제3항)과 상시 5명 미만 기관(제11조)에는 연차 규정이 적용되지 않는다. 출근율은 모두 채운 것으로 본다(다르면 날수를 직접 고친다: data.leaveSet[직원][발생한 날]). */
(function (root) {
  const LTC = root.LTC = root.LTC || {}, WEEKS = 365 / 7 / 12, p2 = (n) => String(n).padStart(2, '0'), num = (v) => Number(v) || 0;
  const isDay = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || ''), plus = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
  // 몇 달 뒤 같은 날. 그달에 없는 날이면 그달 말일
  function months(day, n) { const [y, m, d] = day.split('-').map(Number), at = y * 12 + m - 1 + n, yy = Math.floor(at / 12), mm = at % 12 + 1; return `${yy}-${p2(mm)}-${p2(Math.min(d, new Date(Date.UTC(yy, mm, 0)).getUTCDate()))}`; }
  /* 기준일이 든 1년 → {n: 채운 햇수, from, to(없어지는 날), grant} */
  function periodOf(join, today) {
    if (!isDay(join) || join > today) return null;
    let n = 0; while (months(join, (n + 1) * 12) <= today) n += 1;
    let grant = 0; if (n) grant = Math.min(25, 15 + Math.floor((n - 1) / 2)); else while (grant < 11 && months(join, grant + 1) <= today) grant += 1;
    return { n, from: months(join, n * 12), to: months(join, (n + 1) * 12), grant };
  }
  /* 휴가 한 건 */
  const lastOf = (r) => { const to = (r.x || {}).to; return isDay(to) && to >= r.date ? to : r.date; };
  const covers = (r, day) => day >= r.date && day <= lastOf(r);
  function daysOf(r) {
    const own = parseFloat(String((r.x || {}).days || '').replace(',', '.')); if (own > 0) return own;
    let n = 0; for (let d = r.date; d <= lastOf(r); d = plus(d, 1)) if (new Date(`${d}T00:00:00Z`).getUTCDay() % 6 || lastOf(r) === r.date) n += 1; // 여러 날이면 토·일요일을 뺀다
    return r.kind === '반차' ? n / 2 : n;
  }
  const costs = (r) => (r.kind === '연차' || r.kind === '반차' ? daysOf(r) : 0);
  const recsOf = (data, id) => (data.snotes || []).filter((r) => r.type === 'leave' && (!id || r.clientId === id)).sort((a, b) => b.date.localeCompare(a.date));
  /* 한 주 근무시간: 직원 정보에 정한 시간, 월급이면 40시간, 아니면 최근 세 달 실적의 평균. 알 수 없으면 null */
  function weekly(s, data, today) {
    const ym = today.slice(0, 7), base = LTC.termsAt ? LTC.termsAt(s, ym).base || {} : {}; if (num(base.weekly)) return num(base.weekly); if (base.payType === 'monthly') return 40;
    const keys = Object.keys(data.months || {}).filter((m) => m <= ym && ((data.months[m] || {}).visits || []).length).sort().slice(-3), h = [];
    keys.forEach((m) => { const all = cache(data, m); if (all && all[s.id] !== undefined && !(s.join && s.join.slice(0, 7) >= m)) h.push(all[s.id]); }); // 입사한 달은 온전한 한 달이 아니다
    return h.length ? h.reduce((a, b) => a + b, 0) / h.length / WEEKS : null;
  }
  let box = { data: null, at: {} };
  function cache(data, ym) { if (box.data !== data || !LTC.hoursByStaff) box = { data, at: {} }; if (!(ym in box.at)) { try { box.at[ym] = LTC.hoursByStaff ? LTC.hoursByStaff(data, ym) : null; } catch (e) { box.at[ym] = null; } } return box.at[ym]; }
  /* 직원 한 명의 연차. why: ''이면 적용, 아니면 연차 규정이 적용되지 않는 까닭 */
  function of(s, data, today) {
    const recs = recsOf(data, s.id), at = s.leave && s.leave < today ? s.leave : today, p = periodOf(s.join, at), set = ((data.leaveSet || {})[s.id] || {}), out = { recs, last: recs.find((r) => r.date <= today) || recs[recs.length - 1] || null, period: p, own: false, why: '', grant: 0, used: 0, left: 0 };
    if (!p) { out.why = s.join ? '입사 전' : '입사일 없음'; return out; }
    out.used = recs.filter((r) => r.date >= p.from && r.date < p.to).reduce((a, r) => a + costs(r), 0);
    if (set[p.from] !== undefined) { out.own = true; out.grant = num(set[p.from]); }
    else { const w = weekly(s, data, at); out.why = (s.ins || {}).owner ? '대표자' : (data.org || {}).five === false ? '5인 미만' : w !== null && w < 15 ? '주 15시간 미만' : ''; out.grant = out.why ? 0 : p.grant; }
    out.left = Math.round((out.grant - out.used) * 100) / 100;
    return out;
  }
  /* 휴가 기간에 아직 이 직원 이름으로 남은 방문. 마감한 달은 뺀다 */
  const visitsOn = (data, r) => Object.values(data.months || {}).filter((m) => !m.closed).flatMap((m) => m.plans || []).filter((p) => !p.done && covers(r, p.date) && [p.staffId, p.staffId2].includes(r.clientId));
  /* 휴직: 직원 s.pauses = [{ from, to 끝나는 날(비면 복직일을 아직 모름), why, memo }]. 이 기간에는 근무일정이 '휴직'으로 나오고 새 방문을 넣지 않는다 */
  const PAUSE_WHY = ['육아휴직', '출산전후휴가', '가족돌봄휴직', '질병휴직', '산재 요양', '개인 사정', '그 밖'];
  const pausesOf = (s) => ((s || {}).pauses || []).filter((p) => isDay(p.from)).slice().sort((a, b) => a.from.localeCompare(b.from));
  const pauseOn = (s, d) => pausesOf(s).find((p) => d >= p.from && (!p.to || d <= p.to)) || null;
  // from~to를 모두 쉬었나
  const pauseAll = (s, from, to) => { let d = from; for (const p of pausesOf(s)) { if (p.from > d) return false; if (!p.to || p.to >= to) return true; if (p.to >= d) d = plus(p.to, 1); } return false; };
  /* 넣어도 되는 기간인가 → 안 되는 까닭. not: 지금 고치는 것 */
  function pauseBad(s, x, not) {
    if (!isDay(x.from)) return '휴직을 시작하는 날을 넣어 주세요.'; if (x.to && x.to < x.from) return '끝나는 날이 시작하는 날보다 빠릅니다.';
    if (s.join && x.from < s.join) return `입사일(${s.join})보다 빠릅니다.`; if (s.leave && x.from > s.leave) return `퇴사일(${s.leave})보다 늦습니다.`;
    const hit = pausesOf(s).find((p) => p !== not && x.from <= (p.to || '9999') && (x.to || '9999') >= p.from); return hit ? `이미 넣은 휴직(${hit.from} ~ ${hit.to || '복직일 미정'})과 겹칩니다.` : '';
  }
  /* 휴직 기간에 아직 이 직원 이름으로 남은 방문. 마감한 달은 뺀다 */
  const pauseVisits = (data, s, p) => Object.values(data.months || {}).filter((m) => !m.closed).flatMap((m) => m.plans || []).filter((v) => !v.done && v.date >= p.from && (!p.to || v.date <= p.to) && [v.staffId, v.staffId2].includes(s.id));
  LTC.leave = { months, PAUSE_WHY, pausesOf, pauseOn, pauseAll, pauseBad, pauseVisits, dayAfter: plus, of, periodOf, daysOf, costs, lastOf, recsOf, visitsOn, weekly };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
