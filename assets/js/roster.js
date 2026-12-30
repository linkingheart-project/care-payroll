/* 수급자 명단·통계: 생일, 급여 시작, 종결, 달마다 통계, 인정 만료, 등급 유지·호전율, 장기요양 가족휴가제(data.respites). 화면과 무관한 순수 함수만 둔다
   data.respites = [{id, clientId, kind: 'day' 종일 방문요양 | 'short' 단기보호, date, time, days 단기보호 일수, staffId, dementia, memo}] */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || ''), p2 = (n) => String(n).padStart(2, '0');
  const plusMonths = (d, n) => { const [y, m, x] = d.split('-').map(Number), t = new Date(Date.UTC(y, m - 1 + n, 1)), last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate(); return `${t.getUTCFullYear()}-${p2(t.getUTCMonth() + 1)}-${p2(Math.min(x, last))}`; };
  const gap = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
  const ageOn = (b, d) => (isDate(b) ? Number(d.slice(0, 4)) - Number(b.slice(0, 4)) - (d.slice(5) < b.slice(5) ? 1 : 0) : null);
  const named = (data) => (data.clients || []).filter((c) => String(c.name || '').trim());
  const at = (c, k) => ((c.flow || {})[k] || {}).date || '';
  /* 방문 실적이 있는 첫 달(급여 시작일을 적지 않은 분에게 쓴다) */
  function firstMonths(data) { const o = {}; Object.keys(data.months || {}).sort().forEach((ym) => (data.months[ym].visits || []).forEach((v) => { if (v.clientId && !o[v.clientId]) o[v.clientId] = ym; })); return o; }
  const startOf = (c, first) => at(c, 'service') || at(c, 'contract') || (first && first[c.id] ? `${first[c.id]}-01` : '');

  /* 그달이 생일인 분. 이용이 끝난 분도 함께 */
  const births = (data, ym) => named(data).filter((c) => isDate(c.birth) && c.birth.slice(5, 7) === ym.slice(5)).sort((a, b) => a.birth.slice(5).localeCompare(b.birth.slice(5)) || a.name.localeCompare(b.name, 'ko')).map((c) => ({ c, day: c.birth.slice(5), age: Number(ym.slice(0, 4)) - Number(c.birth.slice(0, 4)) }));
  /* 한 해에 급여를 시작한 분. 지난 이용 기간(past)과 다시 시작한 것도 센다 */
  function starts(data, year) {
    const out = []; named(data).forEach((c) => { const l = (c.past || []).map((p) => [p.from, false]).concat([[at(c, 'service') || at(c, 'contract'), (c.past || []).length > 0]]); l.forEach(([d, again]) => { if (isDate(d) && d.slice(0, 4) === String(year)) out.push({ c, date: d, again }); }); });
    return out.sort((a, b) => a.date.localeCompare(b.date) || a.c.name.localeCompare(b.c.name, 'ko'));
  }
  function ends(data, year) {
    const out = []; named(data).forEach((c) => { const l = (c.past || []).map((p) => [p.to, ((p.flow || {}).end || {}).memo || '', p.from]).concat([[at(c, 'end'), ((c.flow || {}).end || {}).memo || '', startOf(c)]]); l.forEach(([d, why, from]) => { if (isDate(d) && d.slice(0, 4) === String(year)) out.push({ c, date: d, why, from: isDate(from) ? from : '' }); }); });
    return out.sort((a, b) => a.date.localeCompare(b.date) || a.c.name.localeCompare(b.c.name, 'ko'));
  }
  /* 그달에 이용한 분: 그달에 방문 실적·일정이 있거나, 시작한 뒤이고 종결하기 전 */
  function using(data, ym) {
    const m = (data.months || {})[ym] || {}, seen = new Set([].concat(m.visits || [], m.plans || [], m.stays || []).map((v) => v.clientId)), a = `${ym}-01`, b = `${ym}-31`, first = firstMonths(data);
    return named(data).filter((c) => { if (seen.has(c.id)) return true; const s = startOf(c, first), e = at(c, 'end'); return !!s && s <= b && !(e && e < a); });
  }
  /* 달마다 통계. people로 숫자마다 명단을 준다 */
  function monthly(data, ym, today) {
    const m = (data.months || {})[ym] || {}, list = using(data, ym), ref = `${ym}-31` < today ? `${ym}-28` : today, G = (LTC.GRADES || []).map((g) => [g.id, g.label]).concat([['', '등급 없음']]), R = Object.keys(LTC.COPAY || {}).map((k) => [k, `${LTC.COPAY[k].home}%`]).concat([['', '미입력']]);
    const gid = (c) => (G.some(([k]) => k === c.grade) ? c.grade : ''), rid = (c) => ((LTC.COPAY || {})[c.copay] ? c.copay : '');
    const grid = G.map(([g, label]) => ({ g, label, cells: R.map(([r]) => list.filter((c) => gid(c) === g && rid(c) === r)), all: list.filter((c) => gid(c) === g) }));
    const done = new Set((m.visits || []).map((v) => v.clientId)), plan = new Set((m.plans || []).map((v) => v.clientId)), age = (c) => ageOn(c.birth, ref), svc = (k) => { const s = new Set((m.visits || []).concat(m.plans || []).filter((v) => v.service === k).map((v) => v.clientId)); return list.filter((c) => s.has(c.id)); };
    const pick = (l) => l.filter((x) => x.date.slice(0, 7) === ym).map((x) => x.c), y = ym.slice(0, 4);
    return { list, grid, rates: R, use: [['이용한 분', list], ['이달 급여 시작', pick(starts(data, y))], ['이달 종결', pick(ends(data, y))]],
      ages: [['69세 이하', list.filter((c) => age(c) !== null && age(c) < 70)], ['70~79세', list.filter((c) => age(c) >= 70 && age(c) < 80 && age(c) !== null)], ['80~89세', list.filter((c) => age(c) >= 80 && age(c) < 90)], ['90세 이상', list.filter((c) => age(c) >= 90)], ['생년월일 없음', list.filter((c) => age(c) === null)]].filter((x, i) => i < 4 || x[1].length),
      svcs: [['방문요양', svc('care')], ['가족요양', svc('family')], ['방문목욕', svc('bath')], ['방문간호', svc('nurse')]].filter((x, i) => i < 3 || x[1].length),
      work: [['일정 넣음', list.filter((c) => plan.has(c.id))], ['일정 없음', list.filter((c) => !plan.has(c.id))], ['청구내역 있음', list.filter((c) => done.has(c.id))], ['청구내역 없음', list.filter((c) => !done.has(c.id))]] };
  }
  /* 인정 유효기간이 끝났거나 석 달 안에 끝나는 이용 중인 분 */
  const expiring = (data, today) => named(data).filter((c) => { const e = at(c, 'end'); return isDate(c.certTo) && !(e && e <= today) && c.certTo <= plusMonths(today, 3); }).map((c) => ({ c, left: gap(today, c.certTo) })).sort((a, b) => a.left - b.left || a.c.name.localeCompare(b.c.name, 'ko'));
  /* 등급 유지·호전율(평가 25번): 6개월 이상 이어서 이용한 뒤 기간 안에 갱신 판정을 받은 분. 갱신일은 지금 인정 유효기간의 첫날로 본다.
     갱신 앞뒤 석 달 안에 등급이 바뀐 이력이 있으면 그 앞 등급과 견주고, 없으면 같은 등급으로 본다 */
  function grades(data, from, to) {
    const first = firstMonths(data), no = (g) => Number(g) || 0, rows = [];
    named(data).forEach((c) => {
      const d = c.certFrom, s = startOf(c, first), e = at(c, 'end'); if (!isDate(d) || d < from || d > to || !c.grade || !s || plusMonths(s, 6) > d || (e && e < d)) return;
      const h = (c.history || []).filter((x) => x.field === 'grade' && x.from && isDate(x.at) && Math.abs(gap(d, x.at)) <= 92).sort((a, b) => Math.abs(gap(d, a.at)) - Math.abs(gap(d, b.at)))[0], was = h ? h.from : c.grade, now = h ? h.to : c.grade;
      rows.push({ c, was, now, date: d, log: !!h, st: no(now) > no(was) ? 'up' : no(now) < no(was) ? 'down' : 'same' });
    });
    rows.sort((a, b) => b.date.localeCompare(a.date) || a.c.name.localeCompare(b.c.name, 'ko'));
    const good = rows.filter((r) => r.st !== 'down').length, pct = rows.length ? Math.round(good / rows.length * 100) : null;
    return { rows, good, pct, score: pct === null ? null : pct >= 75 ? 1 : pct >= 50 ? 0.75 : 0 };
  }
  /* ---- 장기요양 가족휴가제(고시 제36조의2 ①): 1·2등급 또는 치매가 있는 분, 한 해 12일. 종일 방문요양은 1회 12시간, 2회에 1일 ---- */
  const REST_DAYS = 12, dayOf = (r) => (r.kind === 'short' ? Math.max(0, Number(r.days) || 0) : 0.5);
  function restRows(data, year) {
    const by = {}; (data.respites || []).filter((r) => isDate(r.date) && r.date.slice(0, 4) === String(year)).sort((a, b) => a.date.localeCompare(b.date) || String(a.time || '').localeCompare(b.time || '')).forEach((r) => { (by[r.clientId] = by[r.clientId] || []).push(r); });
    return Object.keys(by).map((id) => { let used = 0; const c = (data.clients || []).find((x) => x.id === id) || { id, name: '' }; return { c, list: by[id].map((r) => { used += dayOf(r); return { r, days: dayOf(r), used, left: REST_DAYS - used }; }), used }; }).sort((a, b) => a.c.name.localeCompare(b.c.name, 'ko'));
  }
  const restLeft = (data, clientId, year, not) => REST_DAYS - (data.respites || []).filter((r) => r.clientId === clientId && r.id !== not && String(r.date || '').slice(0, 4) === String(year)).reduce((a, r) => a + dayOf(r), 0);
  const restOk = (c, r) => c.grade === '1' || c.grade === '2' || !!(r || {}).dementia;
  LTC.roster = { births, starts, ends, using, monthly, expiring, grades, restRows, restLeft, restOk, dayOf, REST_DAYS, ageOn, plusMonths, startOf, firstMonths };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window !== 'undefined' ? window : globalThis);
