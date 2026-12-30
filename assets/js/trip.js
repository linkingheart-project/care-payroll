/* 방문 출장: 복지사가 수급자 댁을 도는 하루 순서와 시각을 계산한다. 화면과 무관한 순수 함수만 둔다.
   자료: data.trips = { plans: [출장자 한 사람의 한 달], blocks: [방문 불가], prefs: { 수급자: 방문 조건 }, places: [자주 쓰는 출발지·도착지 {name, address}] } */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  const p2 = (n) => String(n).padStart(2, '0');
  const CONSULT = 40, CONSULT_SAME = 20, MAX = 20;
  const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const fromMin = (n) => `${p2(Math.floor(n / 60) % 24)}:${p2(n % 60)}`;
  const dow = (d) => new Date(d + 'T00:00:00Z').getUTCDay();
  const lastDay = (ym) => new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0)).getUTCDate();
  const monthDates = (ym) => Array.from({ length: lastDay(ym) }, (_, i) => `${ym}-${p2(i + 1)}`);
  const dayBefore = (d) => new Date(Date.parse(d + 'T00:00:00Z') - 86400000).toISOString().slice(0, 10);
  const JOBS = [['duty', '급여관리(업무수행일지)'], ['consult', '방문상담'], ['need', '욕구사정'], ['review', '결과평가']];

  const blank = () => ({ plans: [], blocks: [], prefs: {}, places: [] });
  const newPlan = (staffId, month) => ({ staffId, month, origin: '', depart: '08:00', end: '18:00', max: MAX, drive: null, days: [], visits: [] });

  // 주소
  const addrKey = (a) => String(a || '').replace(/\s+/g, '').toLowerCase();
  const sameAddr = (a, b) => !!addrKey(a) && addrKey(a) === addrKey(b);
  /* 주소에서 지역(시·군·구, 없으면 읍·면·동)을 뽑는다 */
  function regionOf(address) {
    const parts = String(address || '').trim().split(/\s+/);
    return parts.find((p, i) => i > 0 && /[가-힣](구|군)$/.test(p)) || parts.find((p) => /[가-힣]시$/.test(p) && !/(특별|광역)시$/.test(p)) || parts.find((p) => /[가-힣](읍|면|동)$/.test(p)) || '지역 없음';
  }

  // 방문 불가와 방문 조건
  const blockOn = (blocks, cid, day) => (blocks || []).find((b) => b.clientId === cid && b.from <= day && (!b.to || day <= b.to));
  const blockedAllMonth = (blocks, cid, ym) => monthDates(ym).every((d) => blockOn(blocks, cid, d));
  function dayRule(pref, day) {
    if (!pref) return '';
    if ((pref.excluded || []).includes(day)) return '방문하지 않는 날짜';
    return (pref.blockedDays || []).includes(dow(day)) ? '방문하지 않는 요일' : '';
  }
  const windowsOn = (pref, day, kind) => ((pref || {}).windows || []).filter((w) => w.dow === dow(day) && w.kind === kind).sort((a, b) => a.from.localeCompare(b.from));
  /* 가능 시간은 상담 시작만 그 안이면 되고, 불가 시간은 상담 시간과 겹치면 안 된다 */
  function timeRule(pref, day, start, end) {
    const allow = windowsOn(pref, day, '가능');
    if (allow.length && !allow.some((w) => toMin(w.from) <= start && start <= toMin(w.to))) return '가능 시간 밖';
    return windowsOn(pref, day, '불가').some((w) => start < toMin(w.to) && toMin(w.from) < end) ? '방문 불가 시간과 겹침' : '';
  }

  const dayVisits = (plan, day) => plan.visits.filter((v) => v.day === day).sort((a, b) => a.seq - b.seq);
  const daySetting = (plan, day) => plan.days.find((d) => d.day === day);
  /* 그날 출발지: 날짜별 지정 > 전날 도착지 > 달 기본 */
  const originOf = (plan, day) => (daySetting(plan, day) || {}).origin || (daySetting(plan, dayBefore(day)) || {}).destination || plan.origin;
  const destinationOf = (plan, day) => (daySetting(plan, day) || {}).destination || originOf(plan, day);

  /* 하루 시간표. clients: { id: { name, addr } }. 도착 = 앞 출발 + 기다림 + 이동 */
  function dayLine(plan, day, clients, trips) {
    const set = daySetting(plan, day) || {}, depart = toMin(set.depart || plan.depart), endGoal = toMin(set.end || plan.end), visits = dayVisits(plan, day);
    const origin = originOf(plan, day), destination = destinationOf(plan, day), prefs = trips.prefs || {}, hm = (t) => (t ? toMin(t) : null);
    const per = {}; visits.forEach((v) => { const k = addrKey((clients[v.clientId] || {}).addr); if (k) per[k] = (per[k] || 0) + 1; });
    const stops = [], seen = new Set(); let prevDepart = depart, prevAddr = origin;
    visits.forEach((v) => {
      const c = clients[v.clientId], addr = (c || {}).addr || '', key = addrKey(addr), notes = [], same = sameAddr(prevAddr, addr), pref = prefs[v.clientId]; let state = 'ok';
      const drive = same ? 0 : v.driveMin != null ? v.driveMin : plan.drive != null ? plan.drive : null, consult = key && per[key] >= 2 ? CONSULT_SAME : CONSULT;
      let arrive = hm(v.arrive); if (arrive === null && prevDepart !== null && drive !== null) arrive = prevDepart + (v.waitMin || 0) + drive;
      let start = v.start ? hm(v.start) : arrive, waited = 0;
      if (start !== null && !v.start && !v.confirmedAt) { // 가능 시간보다 일찍 도착하면 그때까지 기다린다
        const from = start, next = windowsOn(pref, day, '가능').find((w) => toMin(w.to) >= from);
        if (next && toMin(next.from) > start) { waited = toMin(next.from) - start; start = toMin(next.from); }
      }
      const end = v.end ? hm(v.end) : start === null ? null : start + consult, leave = v.depart ? hm(v.depart) : end;
      const stop = (why) => { state = 'blocked'; notes.push(why); };
      if (!c) stop('수급자 자료 없음');
      if (key && seen.has(key) && !same) stop('같은 주소는 붙여서 방문');
      const block = blockOn(trips.blocks, v.clientId, day);
      if (!v.confirmedAt) { const rule = dayRule(pref, day); if (rule) stop(rule); if (block) stop(block.reason); } else if (block) notes.push(`${block.reason}과 겹침`);
      if (arrive === null || start === null || end === null || leave === null) { if (state === 'ok') state = 'unknown'; notes.push(drive === null ? '이동 시간 없음' : '시각 없음'); }
      else {
        if ((prevDepart !== null && arrive < prevDepart) || start < arrive || end <= start || leave < end) stop('시각의 앞뒤가 맞지 않음');
        const tr = v.confirmedAt ? '' : timeRule(pref, day, start, end); if (tr) stop(tr);
      }
      stops.push({ visit: v, client: c, drive, same, consult, arrive, start, end, depart: leave, waited, state, notes });
      prevDepart = leave; prevAddr = addr; if (key) seen.add(key);
    });
    const last = stops[stops.length - 1]; let back = null;
    if (last && last.depart !== null) { const ret = sameAddr(prevAddr, destination) ? 0 : set.returnMin != null ? set.returnMin : plan.drive; back = ret == null ? null : last.depart + ret; }
    const at = back !== null ? back : last && last.depart !== null ? last.depart : depart;
    return { day, origin, destination, depart, endGoal, stops, back, over: at > endGoal, ready: stops.length > 0 && stops.every((s) => s.state === 'ok') };
  }

  /* 그날에 넣을 수 없는 까닭. 넣을 수 있으면 '' */
  function placement(trips, plan, cid, day, clients) {
    if (day.slice(0, 7) !== plan.month) return '이 달 밖의 날짜';
    const block = blockOn(trips.blocks, cid, day); if (block) return `방문 불가 기간 (${block.reason})`;
    const rule = dayRule((trips.prefs || {})[cid], day); if (rule) return rule;
    const already = plan.visits.find((v) => v.clientId === cid); if (already) return already.day === day ? '이미 이날에 있음' : '이달 다른 날에 이미 넣음';
    if (dayVisits(plan, day).length >= (plan.max || MAX)) return `하루 ${plan.max || MAX}곳을 넘음`;
    if (trips.plans.some((p) => p.month === plan.month && p.staffId !== plan.staffId && p.visits.some((v) => v.day === day && v.clientId === cid && v.confirmedAt))) return '다른 직원이 이미 확정함';
    return clients[cid] ? '' : '수급자 자료 없음';
  }

  // 넣기, 옮기기, 빼기. 옮긴 자리부터 그날 끝까지 손으로 넣은 시각을 비운다(확정한 방문은 그대로)
  const bare = (v) => Object.assign({}, v, { driveMin: null, waitMin: null, arrive: '', start: '', end: '', depart: '' });
  const resetFrom = (list, at) => list.map((v, i) => (i >= at && !v.confirmedAt ? bare(v) : v));
  const withDay = (plan, day, list) => Object.assign({}, plan, { visits: plan.visits.filter((v) => v.day !== day).concat(list.map((v, i) => Object.assign({}, v, { day, seq: i + 1 }))) });
  const addVisit = (plan, day, cid, id, jobs) => withDay(plan, day, dayVisits(plan, day).concat({ id, day, clientId: cid, jobs: jobs || [], consent: '' }));
  function removeVisit(plan, id) {
    const v = plan.visits.find((x) => x.id === id); if (!v || v.confirmedAt) return plan;
    const list = dayVisits(plan, v.day), at = list.findIndex((x) => x.id === id);
    return withDay(plan, v.day, resetFrom(list.filter((x) => x.id !== id), at));
  }
  function moveVisit(plan, id, toDay, toIndex) {
    const v = plan.visits.find((x) => x.id === id); if (!v || v.confirmedAt) return plan;
    const from = dayVisits(plan, v.day), at = from.findIndex((x) => x.id === id), rest = from.filter((x) => x.id !== id), fit = (n) => Math.max(0, Math.min(toIndex, n));
    if (v.day === toDay) { const i = fit(rest.length); if (i === at) return plan; rest.splice(i, 0, v); return withDay(plan, toDay, resetFrom(rest, Math.min(at, i))); }
    const left = withDay(plan, v.day, resetFrom(rest, at)), target = dayVisits(left, toDay), i = fit(target.length);
    target.splice(i, 0, v); return withDay(left, toDay, resetFrom(target, i));
  }
  const editVisit = (plan, id, patch) => Object.assign({}, plan, { visits: plan.visits.map((v) => (v.id === id && !v.confirmedAt ? Object.assign({}, v, patch) : v)) });
  function setDay(plan, day, patch) {
    const next = Object.assign({ day }, daySetting(plan, day), patch), empty = !next.origin && !next.destination && !next.depart && !next.end && next.returnMin == null;
    return Object.assign({}, plan, { days: plan.days.filter((d) => d.day !== day).concat(empty ? [] : [next]) });
  }
  /* 같은 주소를 붙이고, 가능 시간이 이른 곳과 같은 지역끼리 모은다. 길찾기 순서는 아니다 */
  function tidyDay(plan, day, clients, prefs) {
    const list = dayVisits(plan, day); if (list.some((v) => v.confirmedAt)) return plan;
    const addr = (v) => (clients[v.clientId] || {}).addr, win = {};
    list.forEach((v) => { const k = addrKey(addr(v)), w = (windowsOn((prefs || {})[v.clientId], day, '가능')[0] || {}).from || '99:99'; if (!win[k] || w < win[k]) win[k] = w; });
    const sorted = list.slice().sort((a, b) => win[addrKey(addr(a))].localeCompare(win[addrKey(addr(b))]) || regionOf(addr(a)).localeCompare(regionOf(addr(b))) || addrKey(addr(a)).localeCompare(addrKey(addr(b))) || a.seq - b.seq);
    return sorted.every((v, i) => v.id === list[i].id) ? plan : withDay(plan, day, resetFrom(sorted, 0));
  }

  /* 이날 확정: 네 시각이 모두 있고 문제가 없는 방문만 그때의 시각으로 굳힌다 → { plan, done, left:[까닭] } */
  function confirmDay(trips, plan, day, clients, now) {
    const left = [], fix = {};
    dayLine(plan, day, clients, trips).stops.forEach((s) => {
      const v = s.visit, name = (s.client || {}).name || ''; if (v.confirmedAt) return;
      if (s.state !== 'ok') { left.push(`${name}: ${s.notes[0]}`); return; }
      if (trips.plans.some((p) => p.staffId !== plan.staffId && p.visits.some((x) => x.day === day && x.clientId === v.clientId && x.confirmedAt))) { left.push(`${name}: 다른 직원이 이미 확정함`); return; }
      fix[v.id] = { confirmedAt: now, driveMin: s.same ? 0 : s.drive, arrive: fromMin(s.arrive), start: fromMin(s.start), end: fromMin(s.end), depart: fromMin(s.depart) };
    });
    return { plan: Object.assign({}, plan, { visits: plan.visits.map((v) => (fix[v.id] ? Object.assign({}, v, fix[v.id]) : v)) }), done: Object.keys(fix).length, left };
  }
  /* 확정 풀기: 순서와 시각은 남는다 */
  const unconfirm = (plan, id) => Object.assign({}, plan, { visits: plan.visits.map((v) => (v.id === id ? Object.assign({}, v, { confirmedAt: '' }) : v)) });

  /* 지난달 불러오기: 갈 분, 날짜(같은 '일'), 순서만 옮긴다 */
  function copyFromPrev(prev, target, trips, clients, newId, jobsOf) {
    let plan = Object.assign({}, target, { origin: target.origin || prev.origin, depart: prev.depart, end: prev.end, max: prev.max, drive: target.drive != null ? target.drive : prev.drive }), copied = 0; const skipped = [];
    prev.visits.slice().sort((a, b) => a.day.localeCompare(b.day) || a.seq - b.seq).forEach((v) => {
      const dd = Number(v.day.slice(8)), day = `${target.month}-${p2(dd)}`, why = dd > lastDay(target.month) ? '이 달에 없는 날짜' : placement(trips, plan, v.clientId, day, clients);
      if (why) { skipped.push({ clientId: v.clientId, why }); return; }
      plan = addVisit(plan, day, v.clientId, newId(), jobsOf ? jobsOf(v.clientId) : v.jobs); copied += 1;
    });
    return { plan, copied, skipped };
  }

  /* 한 달 숫자: 갈 분, 넣은 분, 확정, 출장 날수, 날짜마다 출장자별 확정/방문 */
  function stats(trips, ym, ids) {
    const plans = trips.plans.filter((p) => p.month === ym), all = plans.flatMap((p) => p.visits.map((v) => Object.assign({ staffId: p.staffId }, v))), set = new Set(ids), live = all.filter((v) => set.has(v.clientId)), on = new Set(live.map((v) => v.clientId)), byDay = {};
    all.forEach((v) => { const row = byDay[v.day] = byDay[v.day] || []; let x = row.find((y) => y.staffId === v.staffId); if (!x) row.push(x = { staffId: v.staffId, count: 0, confirmed: 0 }); x.count += 1; if (v.confirmedAt) x.confirmed += 1; });
    return { eligible: ids.filter((id) => on.has(id) || !blockedAllMonth(trips.blocks, id, ym)).length, assigned: on.size, confirmed: new Set(live.filter((v) => v.confirmedAt).map((v) => v.clientId)).size, days: Object.keys(byDay).length, byDay };
  }

  /* 이달 댁에 가서 할 일: 아직 쓰지 않은 업무수행일지·방문상담(달마다), 욕구사정(지난 것에서 1년), 결과평가(반기 끝 두 달) */
  function jobsDue(cid, ym, notes) {
    const mine = (notes || []).filter((r) => r.clientId === cid), y = Number(ym.slice(0, 4)), m = Number(ym.slice(5)), half = m <= 6 ? `${y}-01` : `${y}-07`, has = (type, from) => mine.some((r) => r.type === type && r.date.slice(0, 7) >= from && r.date.slice(0, 7) <= ym);
    return [!has('duty', ym) && 'duty', !has('consult', ym) && 'consult', !has('need', m === 12 ? `${y}-01` : `${y - 1}-${p2(m + 1)}`) && 'need', [5, 6, 11, 12].includes(m) && !has('review', half) && 'review'].filter(Boolean);
  }

  /* ---- 옛 출장 프로그램 파일 읽기 ---- */
  const looseAddr = (a) => String(a || '').replace(/\([^)]*\)/g, '').replace(/[\s,.\-·]/g, ''), nameKey = (n) => String(n || '').replace(/\s/g, '');
  const hhmm = (t) => (typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t) ? t : ''), mins = (n) => (Number.isInteger(n) && n >= 0 && n <= 999 ? n : null);
  /* 파일이 수급자 백업이면 { people }, 달 계획이면 { month, authors }, 방문 불가면 { entries }, 자주 쓰는 장소면 { places }, 아니면 null */
  const isDay = (d) => typeof d === 'string' && /^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(d), plusDay = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
  function readOld(json) {
    if (json && Array.isArray(json.recipients)) { const ok = json.recipients.every((r) => r && typeof r.id === 'string' && typeof r.name === 'string'); return ok ? { people: json.recipients.map((r) => ({ id: r.id, name: r.name, address: String(r.address || ''), rule: r.constraints || {} })) } : null; }
    if (json && /^\d{4}-(0[1-9]|1[0-2])$/.test(json.month || '') && Array.isArray(json.authors) && json.authors.every((a) => a && typeof a.username === 'string' && Array.isArray(a.visits))) return { month: json.month, authors: json.authors };
    if (json && Array.isArray(json.entries)) return json.entries.every((e) => e && typeof e.recipient_id === 'string' && isDay(e.effective_date) && ['hospitalized', 'benefit_end'].includes(e.reason)) ? { entries: json.entries } : null;
    if (json && Array.isArray(json.presets)) return { places: json.presets.filter((p) => p && p.name && p.address).map((p) => ({ name: String(p.name).slice(0, 60), address: String(p.address).slice(0, 320) })) };
    return null;
  }
  /* 이름과 주소가 모두 같은 사람이 꼭 하나일 때만 같은 분으로 본다. 이름만 같으면 ask 에 후보를 담아 사람이 고르게 하고, 고른 것은 pick: { 옛 수급자: 수급자 id } 로 받는다 */
  function matchOld(people, clients, pick) {
    const same = {}, unsure = [], none = [], ask = [];
    people.forEach((r) => { const by = clients.filter((c) => nameKey(c.name) === nameKey(r.name)), ex = by.filter((c) => looseAddr(c.addr) && looseAddr(c.addr) === looseAddr(r.address)); if (ex.length === 1) same[r.id] = ex[0].id; else if (by.length) { ask.push({ id: r.id, name: r.name, address: r.address, list: by.map((c) => ({ id: c.id, addr: c.addr })) }); const to = (pick || {})[r.id]; if (to && by.some((c) => c.id === to)) same[r.id] = to; else unsure.push(r.name); } else none.push(r.name); });
    return { same, unsure, none, ask };
  }
  /* 미리 보기. 아무것도 저장하지 않는다. staffOf: { 옛 아이디: 직원 id }. 이미 그 달 계획이 있는 직원은 건너뛴다 */
  function previewOld(people, months, clients, staffOf, trips, newId, now, pick) {
    const match = matchOld(people, clients, pick), plans = [], skipped = [], unmapped = new Set(), taken = new Set(trips.plans.filter((p) => p.visits.length).map((p) => `${p.month}|${p.staffId}`));
    months.slice().sort((a, b) => a.month.localeCompare(b.month)).forEach((m) => m.authors.forEach((a) => {
      const use = a.visits.filter((v) => v && typeof v.day === 'string' && /^\d{4}-\d\d-\d\d$/.test(v.day) && v.day.startsWith(m.month)), sid = staffOf[a.username], skip = (day, why) => skipped.push({ month: m.month, who: a.username, day, why });
      if (!use.length) return; if (!sid) { unmapped.add(a.username); return; }
      if (taken.has(`${m.month}|${sid}`)) { skip('', '이미 이 달 계획이 있는 직원'); return; }
      const visits = [], seen = new Set(), per = {}; let confirmed = 0;
      use.map((v, i) => [v, i]).sort((x, y) => x[0].day.localeCompare(y[0].day) || x[1] - y[1]).forEach(([v]) => {
        const cid = match.same[v.recipientId]; if (!cid) { skip(v.day, '이름과 주소가 같은 수급자를 찾지 못함'); return; }
        if (seen.has(cid)) { skip(v.day, '한 달에 두 번째 방문'); return; } if ((per[v.day] || 0) >= MAX) { skip(v.day, `하루 ${MAX}곳을 넘음`); return; }
        seen.add(cid); per[v.day] = (per[v.day] || 0) + 1;
        const t = v.manualTimes || {}, x = { arrive: hhmm(t.arrival), start: hhmm(t.start), end: hhmm(t.end), depart: hhmm(t.depart) }, whole = x.arrive && x.start && x.end && x.depart && x.arrive <= x.start && x.start < x.end && x.end <= x.depart;
        if (v.confirmed && whole) confirmed += 1; else if (v.confirmed) skip(v.day, '확정이었지만 시각이 덜 적혀 확정 전으로 옮김');
        visits.push(Object.assign({ id: newId(), day: v.day, seq: per[v.day], clientId: cid, driveMin: mins(v.driveMin), waitMin: null, jobs: [], consent: '', confirmedAt: v.confirmed && whole ? now : '' }, x));
      });
      if (!visits.length) return; taken.add(`${m.month}|${sid}`);
      const days = Object.entries(a.daySettings || {}).filter(([d, s]) => s && per[d]).map(([day, s]) => ({ day, origin: String(s.origin || '').slice(0, 320), destination: String(s.destination || '').slice(0, 320), depart: hhmm(s.departTime), end: hhmm(s.endTime), returnMin: mins(s.returnDriveMin) }));
      plans.push({ who: a.username, confirmed, plan: Object.assign(newPlan(sid, m.month), { depart: hhmm(a.defaultDepartTime) || '08:00', end: hhmm(a.defaultEndTime) || '18:00', source: 'old', days, visits }) });
    }));
    return { match, plans, skipped, unmapped: Array.from(unmapped).sort() };
  }

  /* 옛 방문 조건 → { blockedDays, windows, excluded }. 가능한 요일만 적힌 것은 나머지 요일을 '방문하지 않는 요일'로, 날마다 같은 시간은 갈 수 있는 요일마다 한 줄로 바꾼다 */
  function oldRule(rule) {
    const c = rule || {}, num = (l) => (Array.isArray(l) ? l.map(Number).filter((n) => n >= 0 && n <= 6) : []), off = new Set(num(c.blockedDays)), only = num(c.allowedDays), week = (Array.isArray(c.weeklyWindows) ? c.weeklyWindows : []).map((w) => ({ dow: Number((w || {}).day), kind: (w || {}).kind === 'allow' ? '가능' : (w || {}).kind === 'block' ? '불가' : '', from: hhmm((w || {}).start), to: hhmm((w || {}).end) })).filter((w) => w.kind && w.dow >= 0 && w.dow <= 6 && w.from && w.to && w.from < w.to);
    const okDays = week.filter((w) => w.kind === '가능').map((w) => w.dow), span = (a, b) => (hhmm(a) && hhmm(b) && a < b ? [a, b] : null), every = span(c.allowedFrom, c.allowedTo), never = span(c.blockedFrom, c.blockedTo), windows = [];
    for (let d = 0; d < 7; d += 1) {
      if ((only.length && !only.includes(d)) || (okDays.length && !okDays.includes(d))) off.add(d); if (off.has(d)) continue;
      let ok = week.filter((w) => w.dow === d && w.kind === '가능'); if (every) ok = (ok.length ? ok : [{ dow: d, kind: '가능', from: every[0], to: every[1] }]).map((w) => Object.assign({}, w, { from: w.from > every[0] ? w.from : every[0], to: w.to < every[1] ? w.to : every[1] })).filter((w) => w.from < w.to);
      if (!ok.length && every) { off.add(d); continue; } windows.push(...ok, ...week.filter((w) => w.dow === d && w.kind === '불가')); if (never) windows.push({ dow: d, kind: '불가', from: never[0], to: never[1] });
    }
    return { blockedDays: Array.from(off).sort(), windows, excluded: Array.from(new Set((Array.isArray(c.excludedDates) ? c.excludedDates : []).filter(isDay))).sort() };
  }
  /* 방문 조건·방문 불가·장소 미리 보기. 우리 자료에 이미 있는 것은 그대로 두고 센다. ended: { 수급자 id: 종결일 } */
  function previewRules(people, entries, places, same, ended, trips, newId) {
    const prefs = {}, blocks = [], kept = { prefs: 0, blocks: 0, places: 0 }, stop = Object.assign({}, ended), had = new Set((trips.blocks || []).map((b) => `${b.clientId}|${b.reason}|${b.from}`)); let lost = 0;
    const add = (clientId, reason, from, to) => { const k = `${clientId}|${reason}|${from}`; if (to && to < from) return; if (had.has(k)) { kept.blocks += 1; return; } had.add(k); blocks.push({ id: newId(), clientId, from, to, reason }); };
    people.forEach((r) => {
      const cid = same[r.id], p = oldRule(r.rule), any = p.blockedDays.length || p.windows.length || p.excluded.length, end = isDay((r.rule || {}).serviceEndDate) ? r.rule.serviceEndDate : ''; if (!cid) { if (any || end) lost += 1; return; }
      if (any) { if ((trips.prefs || {})[cid]) kept.prefs += 1; else prefs[cid] = p; }
      if (end && !stop[cid]) { stop[cid] = end; add(cid, '월중 급여 종료', plusDay(end, 1), ''); }
    });
    const seen = new Set();
    entries.forEach((e) => {
      const k = `${e.recipient_id}|${e.reason}|${e.effective_date}`, cid = same[e.recipient_id]; if (seen.has(k) || e.source === 'service_end') return; seen.add(k); if (!cid) { lost += 1; return; }
      if (e.reason === 'hospitalized') add(cid, '병원 입원', e.effective_date, isDay(e.discharge_date) ? plusDay(e.discharge_date, -1) : '');
      else if (!stop[cid] || e.effective_date <= stop[cid]) { const all = monthDates(e.effective_date.slice(0, 7)); add(cid, '월중 급여 종료', e.effective_date, all[all.length - 1]); }
    });
    const mine = new Set((trips.places || []).map((p) => addrKey(p.address))), fresh = places.filter((p) => { const k = addrKey(p.address); if (mine.has(k)) { kept.places += 1; return false; } mine.add(k); return true; });
    return { prefs, blocks, places: fresh, kept, lost };
  }

  LTC.trip = { JOBS, blank, newPlan, toMin, fromMin, monthDates, dow, regionOf, blockOn, dayRule, timeRule, dayVisits, daySetting, originOf, destinationOf, dayLine, placement, addVisit, removeVisit, moveVisit, editVisit, setDay, tidyDay, confirmDay, unconfirm, copyFromPrev, stats, jobsDue, readOld, matchOld, previewOld, oldRule, previewRules };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
