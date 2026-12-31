/* 방문 출장: 복지사가 수급자 댁을 도는 하루 순서와 시각을 계산한다. 화면과 무관한 순수 함수만 둔다.
   자료: data.trips = { plans: [출장자 한 사람의 한 달], blocks: [방문 불가], prefs: { 수급자: 방문 조건 }, places: [자주 쓰는 출발지·도착지 {name, address}], legs: { '주소>주소': 다녀온 이동 분 }, duty: { 수급자: 담당 직원 } } */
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

  const blank = () => ({ plans: [], blocks: [], prefs: {}, places: [], legs: {}, duty: {}, log: [], asks: [] });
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

  /* 조건을 지키며 상담을 시작할 수 있는 가장 이른 시각. 없으면 null */
  function fitStart(pref, day, from, consult) {
    const off = windowsOn(pref, day, '불가'), allow = windowsOn(pref, day, '가능');
    const go = (at, last) => { let s = at, w; for (let i = 0; i <= off.length && (w = off.find((x) => s < toMin(x.to) && toMin(x.from) < s + consult)); i += 1) s = toMin(w.to); return s <= last && s + consult <= 1440 ? s : null; };
    if (!allow.length) return go(from, 1440);
    for (const w of allow) { const s = go(Math.max(from, toMin(w.from)), toMin(w.to)); if (s !== null) return s; }
    return null;
  }
  /* 조건과 다른 날·시간이지만 협의한 방문. 날짜나 조건이 바뀌면 다시 막힌다 */
  const ruleKey = (pref, day) => `${day}|${JSON.stringify(pref || {})}`;

  /* 다녀온 길의 이동 분. 한 번 넣은 길은 다음에도 쓴다(반대 방향도 같은 길로 본다) */
  const legKey = (a, b) => `${addrKey(a)}>${addrKey(b)}`;
  const legOf = (legs, a, b) => { if (!legs || !addrKey(a) || !addrKey(b)) return null; const n = legs[legKey(a, b)], m = legs[legKey(b, a)]; return n != null ? n : m != null ? m : null; };
  function learn(legs, plan, clients) {
    const out = Object.assign({}, legs), put = (a, b, n) => { if (n > 0 && addrKey(a) && addrKey(b) && !sameAddr(a, b)) out[legKey(a, b)] = n; };
    Array.from(new Set(plan.visits.map((v) => v.day))).forEach((day) => {
      let at = originOf(plan, day); dayVisits(plan, day).forEach((v) => { const a = (clients[v.clientId] || {}).addr || ''; put(at, a, v.driveMin); at = a; });
      put(at, destinationOf(plan, day), (daySetting(plan, day) || {}).returnMin);
    });
    return out;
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
    const rest = (id) => (set.breaks || []).filter((b) => b.after === id).reduce((a, b) => a + b.min, 0);
    const per = {}; visits.forEach((v) => { const k = addrKey((clients[v.clientId] || {}).addr); if (k) per[k] = (per[k] || 0) + 1; });
    const stops = [], seen = new Set(); let prevDepart = depart, prevAddr = origin, prevId = '';
    visits.forEach((v) => {
      if (prevDepart !== null && !v.confirmedAt) prevDepart += rest(prevId); // 식사·휴식만큼 늦게 나선다
      const c = clients[v.clientId], addr = (c || {}).addr || '', key = addrKey(addr), notes = [], same = sameAddr(prevAddr, addr), pref = prefs[v.clientId]; let state = 'ok';
      const known = same ? null : legOf(trips.legs, prevAddr, addr), drive = same ? 0 : v.driveMin != null ? v.driveMin : known !== null ? known : plan.drive != null ? plan.drive : null, agreed = !!v.except && v.except === ruleKey(pref, day), consult = key && per[key] >= 2 ? CONSULT_SAME : CONSULT;
      let arrive = hm(v.arrive); if (arrive === null && prevDepart !== null && drive !== null) arrive = prevDepart + (v.waitMin || 0) + drive;
      let start = v.start ? hm(v.start) : arrive, waited = 0;
      if (start !== null && !v.start && !v.confirmedAt && !agreed) { const fit = fitStart(pref, day, start, consult); if (fit !== null) { waited = fit - start; start = fit; } } // 가능 시간까지 기다린다
      const end = v.end ? hm(v.end) : start === null ? null : start + consult, leave = v.depart ? hm(v.depart) : end;
      const stop = (why) => { state = 'blocked'; notes.push(why); };
      if (!c) stop('수급자 자료 없음');
      const real = v.src === 'nhis' && !!v.confirmedAt; // 공단 전송내역으로 확정한 실제 방문은 순서와 시각을 따지지 않는다
      if (key && seen.has(key) && !same && !real) stop('같은 주소는 붙여서 방문');
      const block = blockOn(trips.blocks, v.clientId, day);
      if (!v.confirmedAt) { const rule = agreed ? '' : dayRule(pref, day); if (rule) stop(rule); if (block) stop(block.reason); } else if (block) notes.push(`${block.reason}과 겹침`);
      if (arrive === null || start === null || end === null || leave === null) { if (state === 'ok') state = 'unknown'; notes.push(drive === null ? '이동 시간 없음' : '시각 없음'); }
      else {
        if (!real && ((prevDepart !== null && arrive < prevDepart) || start < arrive || end <= start || leave < end)) stop('시각의 앞뒤가 맞지 않음');
        const tr = v.confirmedAt || agreed ? '' : timeRule(pref, day, start, end); if (tr) stop(tr);
      }
      stops.push({ visit: v, client: c, drive, known: v.driveMin == null && known !== null, agreed, same, consult, arrive, start, end, depart: leave, waited, state, notes });
      prevDepart = leave; prevAddr = addr; prevId = v.id; if (key) seen.add(key);
    });
    const last = stops[stops.length - 1]; let back = null;
    if (last && last.depart !== null) { const ret = sameAddr(prevAddr, destination) ? 0 : set.returnMin != null ? set.returnMin : legOf(trips.legs, prevAddr, destination) !== null ? legOf(trips.legs, prevAddr, destination) : plan.drive; back = ret == null ? null : last.depart + rest(prevId) + ret; }
    const at = back !== null ? back : last && last.depart !== null ? last.depart : depart;
    return { day, origin, destination, depart, endGoal, stops, back, over: at > endGoal, ready: stops.length > 0 && stops.every((s) => s.state === 'ok') };
  }

  /* 그날에 넣을 수 없는 까닭. 넣을 수 있으면 ''. agreed면 방문 조건(요일·날짜)은 협의한 것으로 본다 */
  function placement(trips, plan, cid, day, clients, agreed) {
    if (day.slice(0, 7) !== plan.month) return '이 달 밖의 날짜';
    const block = blockOn(trips.blocks, cid, day); if (block) return `방문 불가 기간 (${block.reason})`;
    const rule = agreed ? '' : dayRule((trips.prefs || {})[cid], day); if (rule) return rule;
    const already = plan.visits.find((v) => v.clientId === cid); if (already) return already.day === day ? '이미 이날에 있음' : '이달 다른 날에 이미 넣음';
    if (dayVisits(plan, day).length >= (plan.max || MAX)) return `하루 ${plan.max || MAX}곳을 넘음`;
    if (trips.plans.some((p) => p.month === plan.month && p.staffId !== plan.staffId && p.visits.some((v) => v.day === day && v.clientId === cid && v.confirmedAt))) return '다른 직원이 이미 확정함';
    return clients[cid] ? '' : '수급자 자료 없음';
  }

  // 넣기, 옮기기, 빼기. 옮긴 자리부터 그날 끝까지 손으로 넣은 시각을 비운다(확정한 방문은 그대로)
  const bare = (v) => Object.assign({}, v, { driveMin: null, waitMin: null, arrive: '', start: '', end: '', depart: '' });
  const resetFrom = (list, at) => list.map((v, i) => (i >= at && !v.confirmedAt ? bare(v) : v));
  /* 앞 방문이 없어진 식사·휴식은 그 앞 방문 뒤로 붙인다 */
  function keepBreaks(plan, day, list) {
    const set = daySetting(plan, day); if (!set || !(set.breaks || []).length) return plan.days;
    const old = dayVisits(plan, day), has = (id) => list.some((v) => v.id === id), back = (id) => { let i = old.findIndex((v) => v.id === id); while (i >= 0 && !has(old[i].id)) i -= 1; return i < 0 ? '' : old[i].id; };
    return plan.days.map((d) => (d === set ? Object.assign({}, d, { breaks: list.length ? d.breaks.map((b) => (b.after === '' || has(b.after) ? b : Object.assign({}, b, { after: back(b.after) }))) : [] }) : d));
  }
  const withDay = (plan, day, list) => Object.assign({}, plan, { days: keepBreaks(plan, day, list), visits: plan.visits.filter((v) => v.day !== day).concat(list.map((v, i) => Object.assign({}, v, { day, seq: i + 1 }))) });
  const addVisit = (plan, day, cid, id, jobs) => withDay(plan, day, dayVisits(plan, day).concat({ id, day, clientId: cid, jobs: jobs || [], consent: '' }));
  /* 같은 주소가 있으면 그 뒤에 붙이고, 없으면 at 자리(비우면 맨 뒤)에 넣는다 */
  function insertVisit(plan, day, cid, id, jobs, clients, at, except) {
    const list = dayVisits(plan, day), addr = (x) => (clients[x] || {}).addr, twin = list.reduce((n, v, i) => (sameAddr(addr(v.clientId), addr(cid)) ? i + 1 : n), 0); let i = twin || (at == null ? list.length : Math.max(0, Math.min(at, list.length)));
    if (list.slice(i).some((v) => v.confirmedAt)) i = list.length;
    const v = { id, day, clientId: cid, jobs: jobs || [], consent: '' }; if (except) v.except = except; list.splice(i, 0, v); return withDay(plan, day, resetFrom(list, i));
  }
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
    target.splice(i, 0, v.consent ? Object.assign({}, v, { consent: '' }) : v); return withDay(left, toDay, resetFrom(target, i));
  }
  const editVisit = (plan, id, patch) => Object.assign({}, plan, { visits: plan.visits.map((v) => (v.id === id && !v.confirmedAt ? Object.assign({}, v, patch) : v)) });
  function setDay(plan, day, patch) {
    const next = Object.assign({ day }, daySetting(plan, day), patch), empty = !next.origin && !next.destination && !next.depart && !next.end && next.returnMin == null && !(next.breaks || []).length;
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

  /* 두 날을 한 날로. 확정한 방문이 있거나 갈 수 없는 분이 있으면 까닭을 준다 → { plan, why } */
  function mergeDays(trips, plan, from, to, clients) {
    const a = dayVisits(plan, from), b = dayVisits(plan, to), no = (why) => ({ plan, why }); if (from === to || !a.length) return no('옮길 방문이 없습니다.');
    if (a.concat(b).some((v) => v.confirmedAt)) return no('확정한 방문이 있습니다. 먼저 확정을 취소하세요.'); if (a.length + b.length > (plan.max || MAX)) return no(`하루 ${plan.max || MAX}곳을 넘습니다.`);
    const bad = a.find((v) => blockOn(trips.blocks, v.clientId, to)); if (bad) return no(`${(clients[bad.clientId] || {}).name || ''}: 방문 불가 기간입니다.`);
    let next = withDay(plan, to, resetFrom(b, 0)); a.forEach((v) => { next = moveVisit(next, v.id, to, dayVisits(next, to).reduce((n, x, i) => (sameAddr((clients[x.clientId] || {}).addr, (clients[v.clientId] || {}).addr) ? i + 1 : n), 0) || 99); });
    return { plan: Object.assign({}, next, { days: next.days.filter((d) => d.day !== from) }), why: '' };
  }
  /* 두 날을 맞바꾼다. 확정과 약속은 풀리고 시각은 비워진다 */
  function swapDays(trips, plan, a, b, clients) {
    const to = (d) => (d === a ? b : d === b ? a : d), bad = plan.visits.find((v) => to(v.day) !== v.day && blockOn(trips.blocks, v.clientId, to(v.day))); if (bad) return { plan, why: `${(clients[bad.clientId] || {}).name || ''}: 방문 불가 기간입니다.` };
    return { plan: Object.assign({}, plan, { visits: plan.visits.map((v) => (to(v.day) === v.day ? v : Object.assign(bare(v), { day: to(v.day), confirmedAt: '', consent: '' }))), days: plan.days.map((d) => (to(d.day) === d.day ? d : Object.assign({}, d, { day: to(d.day) }))) }), why: '' };
  }
  /* 한꺼번에 넣기: 지역과 주소를 모아, 같은 지역이 있는 날 → 빈 날 → 들어갈 수 있는 첫날 차례로 찾는다. ids 차례를 지키려면 keep */
  function autoAssign(trips, plan, ids, clients, o) {
    const addr = (id) => (clients[id] || {}).addr || '', list = o.keep ? ids.slice() : ids.slice().sort((x, y) => regionOf(addr(x)).localeCompare(regionOf(addr(y)), 'ko') || addrKey(addr(x)).localeCompare(addrKey(addr(y)))), left = []; let next = plan, done = 0;
    list.forEach((cid) => {
      let why = '넣을 날이 없음'; const ok = [];
      o.dates.forEach((d) => {
        const no = placement(trips, next, cid, d, clients); if (no) { why = no; return; }
        const have = dayVisits(next, d); if (have.some((v) => v.confirmedAt)) { why = '확정한 날뿐임'; return; }
        const line = dayLine(insertVisit(next, d, cid, 'try', [], clients), d, clients, trips), s = line.stops.find((x) => x.visit.id === 'try'); if (line.over || s.state === 'blocked') { why = line.over ? '끝낼 시각을 넘음' : s.notes[0]; return; }
        ok.push([have.some((v) => sameAddr(addr(v.clientId), addr(cid))) ? 0 : have.some((v) => regionOf(addr(v.clientId)) === regionOf(addr(cid))) ? 1 : have.length ? 3 : 2, d]);
      });
      ok.sort((x, y) => x[0] - y[0] || x[1].localeCompare(y[1])); if (!ok.length) { left.push({ clientId: cid, why }); return; }
      next = insertVisit(next, ok[0][1], cid, o.newId(), o.jobsOf(cid), clients); done += 1;
    });
    return { plan: next, done, left };
  }
  /* 가는 순서 추천: 넣어 둔 이동 분으로 덜 돌고 덜 기다리는 차례를 찾는다. 모르는 길은 기본 이동 분으로 센다. 지도로 찾은 길은 아니다 */
  function recommend(trips, plan, day, clients) {
    const list = dayVisits(plan, day), set = daySetting(plan, day) || {}; if (list.length < 2) return { status: 'few' }; if (list.some((v) => v.confirmedAt)) return { status: 'fixed' };
    const start = toMin(set.depart || plan.depart), addr = (v) => (clients[v.clientId] || {}).addr || '', groups = []; list.forEach((v) => { const g = addrKey(addr(v)) && groups.find((x) => sameAddr(addr(x[0]), addr(v))); if (g) g.push(v); else groups.push([v]); });
    const now = learn(trips.legs, plan, clients), base = plan.drive == null ? null : Math.max(10, plan.drive), spots = groups.map((g) => addr(g[0])).concat(originOf(plan, day), destinationOf(plan, day)), n = groups.length;
    const D = spots.map((a) => spots.map((b) => (sameAddr(a, b) ? 0 : legOf(now, a, b)))); if (base === null && D.some((r, i) => i !== n + 1 && r.some((x, j) => i !== j && j !== n && x === null))) return { status: 'need' };
    const far = spots.map((a) => spots.map((b) => (regionOf(a) === regionOf(b) ? 0 : 1)));
    const run = (o) => {
      let t = start, at = n, drive = 0, wait = 0, guess = 0, skew = 0; const go = (j) => { const x = D[at][j]; if (x === null) { guess += 1; skew += far[at][j]; } drive += x === null ? base : x; t += x === null ? base : x; at = j; };
      for (const i of o) { go(i); const c = groups[i].length > 1 ? CONSULT_SAME : CONSULT; for (const v of groups[i]) { const pref = (trips.prefs || {})[v.clientId], s = v.except && v.except === ruleKey(pref, day) ? t : fitStart(pref, day, t, c); if (s === null) return { cost: Infinity }; wait += s - t; t = s + c; } }
      const ends = t; go(n + 1); return { cost: drive * 3 + (ends - start) + wait * 2 + skew * 0.5, drive, wait, guess, back: t };
    };
    const first = groups.map((_, i) => i), early = (i) => Math.min(...groups[i].map((v) => { const w = windowsOn((trips.prefs || {})[v.clientId], day, '가능')[0]; return w ? toMin(w.from) : 1440; })), seeds = [first, first.slice().reverse(), first.slice().sort((a, b) => regionOf(spots[a]).localeCompare(regionOf(spots[b])) || spots[a].localeCompare(spots[b])), first.slice().sort((a, b) => early(a) - early(b))];
    first.forEach((f) => { const o = [f], rest = new Set(first); rest.delete(f); while (rest.size) { const at = o[o.length - 1], next = Array.from(rest).sort((a, b) => (D[at][a] === null ? base + far[at][a] : D[at][a]) - (D[at][b] === null ? base + far[at][b] : D[at][b]) || a - b)[0]; o.push(next); rest.delete(next); } seeds.push(o); });
    let best = first, val = run(first); const before = val;
    seeds.forEach((s) => { let cur = s, c = run(s); for (let pass = 0; pass < 3; pass += 1) { let hit = false; for (let i = 0; i < n - 1; i += 1) for (let j = i + 1; j < n; j += 1) { const sw = cur.slice(); [sw[i], sw[j]] = [sw[j], sw[i]]; [cur.slice(0, i).concat(cur.slice(i, j + 1).reverse(), cur.slice(j + 1)), sw].forEach((x) => { const r = run(x); if (r.cost < c.cost - 0.001) { cur = x; c = r; hit = true; } }); } if (!hit) break; } if (c.cost < val.cost - 0.001) { best = cur; val = c; } });
    if (val.cost === Infinity) return { status: 'none' };
    const order = best.flatMap((i) => groups[i]), same = order.every((v, i) => v.id === list[i].id);
    return { status: same ? 'same' : 'better', before, after: val, order, plan: same ? plan : withDay(plan, day, resetFrom(order, 0)) };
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
  /* 공단의 '서비스관리자 전송내역'(실제로 다녀온 방문)을 확정 방문으로 바꾼다. 아무것도 저장하지 않는다.
     rows: [{cid, sid, date, start, end}]. 같은 날 같은 분을 여러 번 전송한 것은 한 번의 방문으로 묶는다
     짜 둔 방문이 같은 날에 있으면 시각만 채우고, 다른 날에 있으면 실제로 간 날로 옮기고(move), 다른 출장자에게 확정 전으로 있으면 실제로 간 사람에게 옮긴다(swap)
     off: 옮기지 않을 것의 이름표. 그러면 짜 둔 방문은 두고 실제 방문만 새로 넣는다
     → { plans: 새 계획 전체, by: {달: {add, fix, move, swap, same}}, moves: [{key, kind, cid, sid, from, day, start, fromSid, sure}], log } */
  const NO_END = 20;   // 끝난 시각 없이 전송된 방문은 시작 시각에서 20분 뒤를 끝난 시각으로 적는다
  function confirmReal(trips, rows, o) {
    const off = o.off || new Set(), by = {}, moves = [], log = [], groups = new Map(), plans = (trips.plans || []).slice(), got = new Set();
    rows.slice().sort((a, b) => (a.date + a.start < b.date + b.start ? -1 : 1)).forEach((r) => { const k = `${r.date.slice(0, 7)}|${r.sid}`, g = groups.get(k) || groups.set(k, new Map()).get(k), v = `${r.cid}|${r.date}`, had = g.get(v); got.add(`${r.date.slice(0, 7)}|${r.sid}|${r.cid}`); if (had) { if (r.end && r.end > had.end) had.end = r.end; } else g.set(v, { cid: r.cid, day: r.date, start: r.start, end: r.end > r.start ? r.end : '' }); });
    const put = (p) => { const i = plans.findIndex((x) => x.month === p.month && x.staffId === p.staffId); if (i < 0) plans.push(p); else plans[i] = p; };
    [...groups.keys()].sort().forEach((k) => {
      const [ym, sid] = k.split('|'), n = by[ym] = by[ym] || { add: 0, fix: 0, move: 0, swap: 0, same: 0 }; let plan = plans.find((p) => p.month === ym && p.staffId === sid) || Object.assign(newPlan(sid, ym), { origin: o.origin || '' });
      const all = [...groups.get(k).values()], days = new Set(), used = new Set(), who = [], left = []; let list = plan.visits.slice();
      const real = (v, g) => Object.assign({}, v, { day: g.day, start: g.start, end: g.end || (v.src === 'nhis' && v.start === g.start && v.end) || fromMin(Math.min(1439, toMin(g.start) + NO_END)), src: 'nhis', confirmedAt: v.confirmedAt || o.now });
      const whole = (v) => Object.assign(v, { arrive: v.arrive && v.arrive <= v.start ? v.arrive : v.start, depart: v.depart && v.depart >= v.end ? v.depart : v.end }, v.consent === 'ok' ? { consentFor: `${v.day} ${v.start}` } : {});
      const swapIn = (old, v) => { days.add(old.day); days.add(v.day); list = list.map((x) => (x.id === old.id ? v : x)); used.add(v.id); who.push(v.clientId); };
      all.forEach((g) => { const v = list.find((x) => x.clientId === g.cid && x.day === g.day && !used.has(x.id)); if (!v) { left.push(g); return; }
        if (v.src === 'nhis' && v.confirmedAt && v.start === g.start && (g.end ? v.end === g.end : !!v.end)) { used.add(v.id); n.same += 1; return; } swapIn(v, whole(real(v, g))); n.fix += 1; });
      left.forEach((g) => {
        const key = `${sid}|${g.cid}|${g.day}`, mine = list.find((x) => x.clientId === g.cid && !used.has(x.id) && x.src !== 'nhis');
        if (mine) { moves.push({ key, kind: 'move', cid: g.cid, sid, from: mine.day, day: g.day, start: g.start, fromSid: sid, sure: !!mine.confirmedAt }); if (!off.has(key)) { swapIn(mine, whole(real(Object.assign({}, mine, { driveMin: null, waitMin: null, arrive: '', start: '', end: '', depart: '' }), g))); n.move += 1; return; } }
        else { const p = plans.find((x) => x.month === ym && x.staffId !== sid && !got.has(`${ym}|${x.staffId}|${g.cid}`) && x.visits.some((y) => y.clientId === g.cid && !y.confirmedAt)), v = p && p.visits.find((y) => y.clientId === g.cid && !y.confirmedAt);
          if (v) { moves.push({ key, kind: 'swap', cid: g.cid, sid, from: v.day, day: g.day, start: g.start, fromSid: p.staffId, sure: false }); if (!off.has(key)) { put(withDay(p, v.day, dayVisits(p, v.day).filter((y) => y.id !== v.id))); const x = whole(real(Object.assign({}, v, { driveMin: null, waitMin: null, arrive: '', start: '', end: '', depart: '' }), g)); list.push(x); used.add(x.id); days.add(g.day); who.push(g.cid); n.swap += 1; return; } } }
        const x = whole(real({ id: o.newId(), day: g.day, seq: 99, clientId: g.cid }, g)); list.push(x); used.add(x.id); days.add(g.day); who.push(g.cid); n.add += 1;
      });
      if (!who.length) return;
      const next = Object.assign({}, plan, { visits: list }); plan = next; days.forEach((d) => { const l = list.filter((v) => v.day === d).sort((a, b) => a.seq - b.seq), timed = l.filter((v) => v.confirmedAt && v.start).sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0)); plan = withDay(plan, d, timed.concat(l.filter((v) => !timed.includes(v)))); });
      put(plan); log.push({ at: o.now, act: '공단 전송내역으로 확정', staffId: sid, day: '', more: ym, who: Array.from(new Set(who)) });
    });
    return { plans, by, moves, log };
  }
  /* 확정 풀기: 순서와 시각은 남는다 */
  const unconfirmDay = (plan, day) => Object.assign({}, plan, { visits: plan.visits.map((v) => (v.day === day && v.confirmedAt ? Object.assign({}, v, { confirmedAt: '' }) : v)) });
  const clearTimes = (plan, day) => withDay(plan, day, resetFrom(dayVisits(plan, day), 0));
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

  /* 바뀐 이력: 저장하기 전(was)과 뒤(now)를 견주어 무엇을 했는지 모은다. 이름은 적지 않고 아이디만 남긴다 */
  const LOG_MAX = 3000;
  function diffLog(was, now, at) {
    const flat = (t) => { const o = {}; ((t || {}).plans || []).forEach((p) => (p.visits || []).forEach((v) => { o[v.id] = Object.assign({ staffId: p.staffId }, v); })); return o; }, a = flat(was), b = flat(now), by = {};
    const add = (act, v, more) => { const k = [act, v.staffId || '', v.day || '', more || ''].join('|'); (by[k] = by[k] || { at, act, staffId: v.staffId || '', day: v.day || '', more: more || '', who: [] }).who.push(v.clientId); };
    Object.keys(b).forEach((id) => { const x = a[id], y = b[id]; if (!x) { add('넣음', y); if (y.confirmedAt) add('확정', y); return; }
      if (x.staffId !== y.staffId) add('출장자 바꿈', y); if (x.day !== y.day) add('날짜 옮김', y, x.day);
      if (!!x.confirmedAt !== !!y.confirmedAt) add(y.confirmedAt ? '확정' : '확정 취소', y); else if (x.day === y.day && y.confirmedAt && (x.start !== y.start || x.end !== y.end)) add('시각 바꿈', y);
      if ((x.consent || '') !== (y.consent || '')) add('방문 약속', y, y.consent || 'none'); });
    Object.keys(a).forEach((id) => { if (!b[id]) add('뺌', a[id]); });
    const blk = (t) => { const o = {}; ((t || {}).blocks || []).forEach((x) => { o[x.id] = x; }); return o; }, p = blk(was), q = blk(now), one = (x) => ({ clientId: x.clientId, day: x.from }), span = (x) => `${x.reason || ''}|${x.to || ''}`;
    Object.keys(q).forEach((id) => { if (!p[id]) add('방문 불가 넣음', one(q[id]), span(q[id])); else if (p[id].from !== q[id].from || span(p[id]) !== span(q[id])) add('방문 불가 고침', one(q[id]), span(q[id])); });
    Object.keys(p).forEach((id) => { if (!q[id]) add('방문 불가 지움', one(p[id]), span(p[id])); });
    return Object.values(by);
  }
  const addLog = (t, was, at) => { const l = diffLog(was, t, at); if (l.length) t.log = (t.log || []).concat(l).slice(-LOG_MAX); return l.length; };

  /* 일정 수정 요청. ‘바꿔 달라고 함’을 하나씩 쌓고, 방문이 옮겨지거나 약속되면 처리로 바꾼다. 쌓인 것은 지우지 않는다
     state: open(처리 전) · moved(옮겼고 약속 전) · done(처리함) */
  function settleAsks(t, at, newId) {
    const vis = {}, asks = t.asks = t.asks || []; let n = 0; (t.plans || []).forEach((p) => (p.visits || []).forEach((v) => { vis[v.id] = Object.assign({ staffId: p.staffId }, v); }));
    const end = (a, result, v) => { Object.assign(a, { state: 'done', result, doneAt: at, to: v ? { day: v.day, start: v.start || '' } : null }); n += 1; };
    Object.values(vis).filter((v) => v.consent === 'change').forEach((v) => {
      const why = v.consentWhy || '', want = v.consentWant || '', mine = asks.filter((a) => a.visitId === v.id), same = mine.find((a) => a.day === v.day && a.why === why && a.want === want && (a.state === 'open' || (a.state === 'done' && a.at === (v.consentAt || a.at))));
      if (same) return; const live = mine.find((a) => a.state === 'open' && a.day === v.day);
      if (live) { Object.assign(live, { why, want, how: v.consentHow || '', memo: v.consentMemo || '' }); n += 1; return; }
      mine.filter((a) => a.state !== 'done').forEach((a) => end(a, '다시 요청함', v));
      asks.push({ id: newId(), visitId: v.id, clientId: v.clientId, staffId: v.staffId, at: v.consentAt || at, how: v.consentHow || '', day: v.day, start: v.start || '', why, want, memo: v.consentMemo || '', state: 'open', result: '', doneAt: '', to: null }); n += 1;
    });
    asks.filter((a) => a.state !== 'done').forEach((a) => {
      const v = vis[a.visitId], moved = v && (v.day !== a.day || (a.start && v.start && v.start !== a.start && v.consent !== 'change')); // 시각만 달라지고 아직 ‘바꿔 달라고 함’이면 처리 전 그대로
      if (!v) end(a, '방문을 뺌', null); else if (v.consent === 'ok') end(a, moved ? '바꿔서 약속함' : '그대로 약속함', v);
      else if (moved && (a.state !== 'moved' || a.to.day !== v.day || a.to.start !== (v.start || ''))) { Object.assign(a, { state: 'moved', to: { day: v.day, start: v.start || '' } }); n += 1; } else if (!moved && a.state === 'moved') { Object.assign(a, { state: 'open', to: null }); n += 1; }
    });
    return n;
  }

  LTC.trip = { settleAsks, diffLog, addLog, JOBS, blank, newPlan, toMin, fromMin, monthDates, dow, regionOf, blockOn, dayRule, timeRule, dayVisits, daySetting, originOf, destinationOf, dayLine, placement, addVisit, removeVisit, moveVisit, editVisit, setDay, tidyDay, confirmDay, confirmReal, unconfirm, unconfirmDay, clearTimes, insertVisit, mergeDays, swapDays, autoAssign, recommend, learn, legOf, ruleKey, sameAddr, copyFromPrev, stats, jobsDue, readOld, matchOld, previewOld, oldRule, previewRules };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
