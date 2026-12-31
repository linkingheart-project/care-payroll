/* 출장 시스템(trip.linkingheart.kr)과 서로 맞추기: 계산만 한다. 화면과 주고받기는 pages/trip-link.js
   지난번에 맞춘 모습(link.base)을 기억해 두고, 그 뒤로 한쪽만 고친 것은 다른 쪽에 넣고, 둘 다 다르게 고친 것은 사람이 고른다.
   이름표: v|달|직원|수급자 = 방문, d|달|직원|날 = 그날 출발·도착, b|수급자|까닭|시작 = 방문 불가, p|수급자 = 방문 조건, l|주소 = 자주 쓰는 장소, c|달|직원|수급자 = 방문 약속(출장 시스템 → 여기만) */
(function (root) {
  const LTC = root.LTC = root.LTC || {}, T = LTC.trip;
  const nameKey = (n) => String(n || '').replace(/\s/g, ''), HOSP = '병원 입원', STOP = '월중 급여 종료';
  const vSig = (v) => [v.day, v.arrive, v.start, v.end, v.depart, v.driveMin == null ? '' : v.driveMin, v.confirmedAt ? 1 : 0].join(' ');
  const dSig = (d) => [d.origin, d.destination, d.depart, d.end, d.returnMin == null ? '' : d.returnMin].map((x) => x || (x === 0 ? 0 : '')).join('|');
  const NONE = '||||';
  const pSig = (p) => JSON.stringify([(p.blockedDays || []).slice().sort(), (p.windows || []).map((w) => [w.dow, w.kind, w.from, w.to].join(' ')).sort(), (p.excluded || []).slice().sort()]);
  const addr = (a) => String(a || '').replace(/\s+/g, '').toLowerCase();

  /* 출장 시스템의 아이디 → 직원. 전에 고른 것 > 아이디가 직원 이름 > 담당 출장자 이름. 정해지지 않으면 비워 둔다 */
  function users(msg, staff, link) {
    const known = (link || {}).users || {}, by = (n) => { const l = staff.filter((s) => nameKey(s.name) === nameKey(n)); return l.length === 1 ? l[0].id : ''; }, out = {};
    const names = {}; (msg.performers || []).forEach((p) => { names[p.username] = (p.names || []).slice(); });
    msg.months.forEach((m) => m.authors.forEach((a) => { names[a.username] = names[a.username] || []; }));
    Object.keys(names).forEach((u) => { const one = Array.from(new Set(names[u].map(by))).filter(Boolean); out[u] = (known[u] && staff.some((s) => s.id === known[u]) && known[u]) || by(u) || (names[u].length === 1 && one.length === 1 ? one[0] : ''); });
    return out;
  }
  /* 출장 시스템의 수급자 → 수급자. 한 번 이은 분은 이름이나 주소가 바뀌어도 그대로 잇는다 */
  function people(msg, clients, link) {
    const known = (link || {}).people || {}, have = new Set(clients.map((c) => c.id)), list = T.readOld({ recipients: msg.recipients }).people, sure = {};
    list.forEach((r) => { if (known[r.id] && have.has(known[r.id])) sure[r.id] = known[r.id]; });
    const m = T.matchOld(list.filter((r) => !sure[r.id]), clients, {});
    return { list, same: Object.assign({}, m.same, sure), ask: m.ask.filter((a) => !m.same[a.id]), none: m.none };
  }

  /* 출장 시스템의 지금 모습. o = { clients, staff, link, ended, newId, now } */
  function theirs(msg, o) {
    const who = Object.assign(users(msg, o.staff, o.link), o.who || {}), P = people(msg, o.clients, { people: Object.assign({}, (o.link || {}).people, o.pick) }), defs = {}, items = {}, months = msg.months.map(T.readOld).filter(Boolean), empty = { plans: [], blocks: [], prefs: {}, places: [] };
    const cl = P.list.map((r) => ({ id: P.same[r.id] || '', name: r.name, addr: r.address })).filter((c) => c.id);
    const old = T.previewOld(P.list.filter((r) => P.same[r.id]), months, cl, who, empty, o.newId, o.now, P.same), idOf = {};
    Object.entries(P.same).forEach(([a, b]) => { idOf[b] = a; });
    old.plans.forEach(({ plan }) => {
      defs[`${plan.month}|${plan.staffId}`] = { depart: plan.depart, end: plan.end };
      plan.visits.forEach((v) => { items[`v|${plan.month}|${plan.staffId}|${v.clientId}`] = { sig: vSig(v), val: v }; });
      plan.days.filter((d) => dSig(d) !== NONE).forEach((d) => { items[`d|${plan.month}|${plan.staffId}|${d.day}`] = { sig: dSig(d), val: d }; });
    });
    const entries = (msg.unavailable || []).flatMap((u) => (T.readOld({ entries: u.entries }) || { entries: [] }).entries), places = (T.readOld({ presets: msg.places || [] }) || { places: [] }).places;
    const r = T.previewRules(P.list, entries, places, P.same, o.ended || {}, empty, o.newId);
    r.blocks.forEach((b) => { items[`b|${b.clientId}|${b.reason}|${b.from}`] = { sig: b.to || '', val: b }; });
    Object.entries(r.prefs).forEach(([cid, p]) => { items[`p|${cid}`] = { sig: pSig(p), val: p }; });
    r.places.forEach((p) => { items[`l|${addr(p.address)}`] = { sig: '1', val: p }; });
    const at = {}; old.plans.forEach(({ plan }) => plan.visits.forEach((v) => { at[`${v.day}|${v.clientId}`] = plan.staffId; }));
    (msg.consents || []).forEach((c) => { const cid = P.same[c.recipientId], sid = at[`${c.day}|${cid}`], st = c.status === 'final' ? 'ok' : c.status === 'change' ? 'change' : ''; if (cid && sid && st) items[`c|${c.day.slice(0, 7)}|${sid}|${cid}`] = { sig: st, val: st }; });
    const busy = new Set(msg.months.flatMap((m) => m.authors.filter((a) => a.visits.length).map((a) => a.username))), names = {}; (msg.performers || []).forEach((p) => { names[p.username] = (p.names || []).join(', '); });
    return { items, who, busy, names, defs, people: P, idOf, skipped: old.skipped, unmapped: old.unmapped, missed: r.lost };
  }
  /* 우리 자료의 지금 모습 */
  function ours(trips, months) {
    const items = {}, on = new Set(months);
    trips.plans.filter((p) => on.has(p.month)).forEach((p) => {
      p.visits.forEach((v) => { const vk = `v|${p.month}|${p.staffId}|${v.clientId}`, hold = v.src === 'nhis' || !!(items[vk] || {}).hold; items[vk] = Object.assign({ sig: vSig(v), val: v }, hold ? { hold: 1 } : {}); if (v.consent) items[`c|${p.month}|${p.staffId}|${v.clientId}`] = { sig: v.consent, val: v.consent }; });
      const has = new Set(p.visits.map((v) => v.day)); p.days.filter((d) => has.has(d.day) && dSig(d) !== NONE).forEach((d) => { items[`d|${p.month}|${p.staffId}|${d.day}`] = { sig: dSig(d), val: d }; });
    });
    trips.blocks.forEach((b) => { items[`b|${b.clientId}|${b.reason}|${b.from}`] = { sig: b.to || '', val: b }; });
    Object.entries(trips.prefs).forEach(([cid, p]) => { if ((p.blockedDays || []).length || (p.windows || []).length || (p.excluded || []).length) items[`p|${cid}`] = { sig: pSig(p), val: p }; });
    trips.places.forEach((p) => { items[`l|${addr(p.address)}`] = { sig: '1', val: p }; });
    return items;
  }
  const sigs = (b) => (b === undefined ? null : Array.isArray(b) ? b : [b, b]);
  /* 출장 시스템에서 사라진 것을 '지웠다'로 볼 수 있는지. 그분이나 그 직원을 잇지 못했으면 지운 것이 아니다 */
  function reach(him) {
    const staff = new Set(Object.values(him.who).filter(Boolean)), blind = him.unmapped.length > 0;
    return (key) => { const p = key.split('|'); return 'vc'.includes(p[0]) ? !blind && staff.has(p[2]) && !!him.idOf[p[3]] : p[0] === 'd' ? !blind && staff.has(p[2]) : p[0] === 'l' || !!him.idOf[p[1]]; };
  }
  /* 무엇을 어느 쪽에 넣을지 정한다 → [{ key, kind, act: 'take'|'send'|'ask', mine, his }] */
  function compare(mine, his, base, can, wait) {
    const out = [], daysOf = (o) => { const s = new Set(); Object.keys(o).forEach((k) => { if (k[0] === 'v') { const p = k.split('|'); s.add(`${p[2]}|${o[k].val.day}`); } }); return s; }, md = daysOf(mine), hd = daysOf(his);
    Array.from(new Set(Object.keys(mine).concat(Object.keys(his)))).sort().forEach((key) => {
      if (wait && wait.has('vc'.includes(key[0]) ? key.split('|')[3] : 'bp'.includes(key[0]) ? key.split('|')[1] : '')) return; // 같은 분인지 아직 고르지 않았다
      const kind = key[0], a = mine[key], b = his[key], sa = a ? a.sig : '-', sb = b ? b.sig : '-', was = sigs((base || {})[key]); if (sa === sb) return;
      if ((a && a.hold) || ('vc'.includes(kind) && (mine['v' + key.slice(1)] || {}).hold)) return; // 공단 전송내역으로 확정한 방문은 실제로 다녀온 기록이라 어느 쪽으로도 옮기지 않는다
      let ca = was ? was[0] !== sa : !!a, cb = was ? was[1] !== sb : !!b;
      if (!b && can && !can(key)) cb = false;
      if (kind === 'd') { const at = key.split('|').slice(2).join('|'); if (!a && !md.has(at)) ca = false; if (!b && !hd.has(at)) cb = false; } // 그날 방문이 없으면 출발·도착도 볼 것이 없다
      if (!ca && !cb) return;
      const push = (act) => out.push({ key, kind, act, mine: a && a.val, his: b && b.val });
      if (kind === 'c') { if (cb && !ca) push('take'); return; } // 약속은 받은 방법을 알아야 해서 출장 시스템으로는 보내지 않는다
      if (kind === 'b' && !was && a && b && (!sa || !sb)) { push(sa ? 'send' : 'take'); return; } // 한쪽에만 끝난 날이 있으면 그 날짜를 쓴다
      if (kind === 'l') { if (!a && cb) push('take'); else if (!b && ca) push('send'); return; } // 장소는 더하기만 한다
      push(ca && cb ? 'ask' : ca ? 'send' : 'take');
    });
    return out;
  }
  /* 같은 분인지 아직 고르지 않은 수급자 */
  const waiting = (him) => { const on = new Set(Object.keys(him.idOf)); return new Set(him.people.ask.flatMap((r) => r.list.map((c) => c.id)).filter((id) => !on.has(id))); };
  /* 이름만 같은 분 가운데, 옮겨 온 일정에 이미 이어져 있는 한 분은 미리 골라 준다 */
  function guess(him, plans) {
    const got = new Set((plans || []).filter((p) => p.source === 'old').flatMap((p) => p.visits.map((v) => v.clientId))), out = {}, wait = waiting(him);
    him.people.ask.forEach((r) => { const l = r.list.filter((c) => got.has(c.id) && wait.has(c.id)); if (l.length === 1 && r.list.length === 1) out[r.id] = l[0].id; });
    return out;
  }
  /* 첫 연동: 우리 쪽은 출장 시스템에서 옮겨 온 복사본이라, 다른 것은 그 뒤에 출장 시스템에서 고친 것일 가능성이 크다.
     그래서 저절로 보내지 않고 사람이 고르게 하되 출장 시스템 쪽(pre: 'take')을 먼저 골라 둔다. 우리가 새로 만든 계획과 자주 쓰는 장소는 그대로 보낸다 */
  function first(list, link, plans) {
    if ((link || {}).base || !(plans || []).some((p) => p.source === 'old')) return list;
    const old = new Set(plans.filter((p) => p.source === 'old').map((p) => `${p.month}|${p.staffId}`)), ours = (k) => 'vd'.includes(k[0]) && !old.has(k.split('|').slice(1, 3).join('|'));
    return list.map((x) => (x.act === 'take' || x.kind === 'l' || ours(x.key) ? x : Object.assign({}, x, { act: 'ask', pre: 'take' })));
  }
  /* 맞춘 뒤의 모습을 기억한다. done 에 없는 어긋난 것은 예전 기억을 그대로 두어 다음에 다시 살핀다 */
  function remember(mine, his, base, done, months) {
    const out = {}, on = new Set(months), keep = (k) => !'vdc'.includes(k[0]) || on.has(k.slice(2, 9));
    Array.from(new Set(Object.keys(mine).concat(Object.keys(his), Object.keys(base || {})))).filter(keep).forEach((k) => {
      const sa = mine[k] ? mine[k].sig : '-', sb = his[k] ? his[k].sig : '-', was = (base || {})[k];
      if (sa === sb) { if (sa !== '-') out[k] = sa; } else if (done.has(k)) out[k] = [sa, sb]; else if (was !== undefined) out[k] = was;
    });
    return out;
  }

  /* 출장 시스템 것을 우리 자료에 넣는다. trips 는 고치지 않고 새로 만들어 준다 */
  function take(trips, list, newId, him) {
    const defs = (him || {}).defs || {}, said = (him || {}).items || {}; // 방문을 다 넣은 뒤에 약속을 적는다
    const t = Object.assign({}, trips, { plans: trips.plans.slice(), blocks: trips.blocks.slice(), prefs: Object.assign({}, trips.prefs), places: trips.places.slice() }), touched = {};
    const plan = (ym, sid) => {
      const i = t.plans.findIndex((p) => p.month === ym && p.staffId === sid), k = `${ym}|${sid}`; if (touched[k]) return touched[k];
      const p = i < 0 ? Object.assign(T.newPlan(sid, ym), defs[k], { source: 'old' }) : Object.assign({}, t.plans[i], { visits: t.plans[i].visits.slice(), days: t.plans[i].days.slice() }); if (i < 0) t.plans.push(p); else t.plans[i] = p; return (touched[k] = p);
    };
    list.slice().sort((x, y) => (x.kind === 'c') - (y.kind === 'c')).forEach(({ key, kind, his }) => {
      const [, a, b, c] = key.split('|');
      if (kind === 'v') { const p = plan(a, b), i = p.visits.findIndex((v) => v.clientId === c), o = p.visits[i]; if (!his) { if (i >= 0) p.visits.splice(i, 1); } else { const v = o ? Object.assign({}, o, { day: his.day, seq: his.seq, driveMin: his.driveMin, waitMin: o.day === his.day ? o.waitMin : null, arrive: his.arrive, start: his.start, end: his.end, depart: his.depart, confirmedAt: his.confirmedAt ? o.confirmedAt || his.confirmedAt : '' }) : Object.assign({}, his, { id: newId() }); if (!o || vSig(o) !== vSig(his)) v.consent = (said['c' + key.slice(1)] || {}).val || ''; if (i < 0) p.visits.push(v); else p.visits[i] = v; } }
      else if (kind === 'd') { const p = plan(a, b); const mine = p.days.find((d) => d.day === c) || {}; p.days = p.days.filter((d) => d.day !== c); if (his || (mine.breaks || []).length) p.days.push(Object.assign({ day: c }, his, (mine.breaks || []).length ? { breaks: mine.breaks } : {})); }
      else if (kind === 'c') { const p = plan(a, b), i = p.visits.findIndex((v) => v.clientId === c); if (i >= 0) p.visits[i] = Object.assign({}, p.visits[i], { consent: his || '' }); }
      else if (kind === 'b') { const i = t.blocks.findIndex((x) => x.clientId === a && x.reason === b && x.from === c); if (!his) { if (i >= 0) t.blocks.splice(i, 1); } else if (i < 0) t.blocks.push(Object.assign({}, his, { id: newId() })); else t.blocks[i] = Object.assign({}, t.blocks[i], { to: his.to }); }
      else if (kind === 'p') { if (his) t.prefs[a] = his; else delete t.prefs[a]; } else if (kind === 'l' && his) t.places.push(his);
    });
    Object.values(touched).forEach((p) => { const by = {}; p.visits.forEach((v, i) => { (by[v.day] = by[v.day] || []).push([v, i]); }); const seq = new Map(); Object.values(by).forEach((l) => l.sort((x, y) => x[0].seq - y[0].seq || (x[0].arrive || '99').localeCompare(y[0].arrive || '99') || x[1] - y[1]).forEach(([v], i) => seq.set(v.id, i + 1))); p.visits = p.visits.map((v) => (v.seq === seq.get(v.id) ? v : Object.assign({}, v, { seq: seq.get(v.id) }))); });
    return t;
  }

  /* 우리 방문 조건 → 출장 시스템의 조건. 거기서는 가능 시간이 하나라도 있으면 가능 시간이 없는 요일을 막으므로, 막지 않은 요일에 온종일을 적어 준다 */
  function ruleOut(p) {
    if (!p) return { allowedDays: [], blockedDays: [], excludedDates: [], weeklyWindows: [], allowedFrom: '', allowedTo: '', blockedFrom: '', blockedTo: '' };
    const w = (p.windows || []).map((x) => ({ kind: x.kind === '가능' ? 'allow' : 'block', day: x.dow, start: x.from, end: x.to })), off = new Set(p.blockedDays || []), ok = new Set(w.filter((x) => x.kind === 'allow').map((x) => x.day));
    if (ok.size) for (let d = 0; d < 7; d += 1) if (!ok.has(d) && !off.has(d)) w.push({ kind: 'allow', day: d, start: '00:00', end: '23:59' });
    return { allowedDays: [], blockedDays: Array.from(off).sort(), excludedDates: (p.excluded || []).slice(), weeklyWindows: w, allowedFrom: '', allowedTo: '', blockedFrom: '', blockedTo: '' };
  }
  const plusDay = (d) => new Date(Date.parse(d + 'T00:00:00Z') + 86400000).toISOString().slice(0, 10);
  /* 우리 것을 출장 시스템에 넣을 일로 바꾼다. no = 넣을 수 없는 것과 까닭 */
  function send(list, him, plans) {
    const ops = [], no = [], user = {}, byPlan = {}; Object.entries(him.who).forEach(([u, sid]) => { if (sid && (!user[sid] || him.busy.has(u))) user[sid] = u; });
    const planOp = (ym, u, sid) => { const k = `${ym}|${u}`; if (!byPlan[k]) { const p = plans.find((x) => x.month === ym && x.staffId === sid) || {}; byPlan[k] = { op: 'plan', month: ym, user: u, base: { origin: p.origin || '', depart: p.depart || '08:00', end: p.end || '18:00' }, keys: [], set: [], drop: [], days: [] }; ops.push(byPlan[k]); } return byPlan[k]; };
    const clock = (v) => ({ arrival: v.arrive || '', start: v.start || '', end: v.end || '', depart: v.depart || '' });
    const was = (v) => (v ? { day: v.day, driveMin: v.driveMin, confirmed: !!v.confirmedAt, times: clock(v) } : null);
    list.forEach((x) => {
      const [, a, b, c] = x.key.split('|'), fail = (why) => no.push({ key: x.key, why });
      if (x.kind === 'v' || x.kind === 'd') {
        const u = user[b]; if (!u) { fail('출장 시스템에 계정이 없는 직원'); return; }
        if (x.kind === 'd') { const o = planOp(a, u, b), d = x.mine || {}; o.keys.push(x.key); o.days.push({ key: x.key, day: c, origin: d.origin || '', destination: d.destination || '', departTime: d.depart || '', endTime: d.end || '', returnDriveMin: d.returnMin == null ? null : d.returnMin }); return; }
        const id = him.idOf[c]; if (!id) { fail('출장 시스템 명단에 없는 분'); return; }
        const o = planOp(a, u, b); o.keys.push(x.key); if (x.mine) o.set.push({ key: x.key, id, was: was(x.his), day: x.mine.day, seq: x.mine.seq, driveMin: x.mine.driveMin == null ? null : x.mine.driveMin, times: clock(x.mine), confirmed: !!x.mine.confirmedAt }); else o.drop.push({ key: x.key, id, was: was(x.his) });
        return;
      }
      if (x.kind === 'l') { ops.push({ op: 'place', keys: [x.key], name: x.mine.name, address: x.mine.address }); return; }
      const id = him.idOf[a]; if (!id) { fail('출장 시스템 명단에 없는 분'); return; }
      if (x.kind === 'p') { ops.push({ op: 'rule', keys: [x.key], id, constraints: ruleOut(x.mine) }); return; }
      if (b === HOSP) { if (!x.mine) { if (!list.some((y) => y !== x && y.mine && y.key.startsWith(`b|${a}|${HOSP}|`))) fail('출장 시스템에서는 입원 기록을 지울 수 없음'); return; } ops.push({ op: 'hospital', keys: [x.key], id, from: c, back: x.mine.to ? plusDay(x.mine.to) : '', isNew: !x.his }); return; }
      if (b === STOP) ops.push({ op: x.mine ? 'stop' : 'unstop', keys: [x.key], id, month: c.slice(0, 7), day: c });
    });
    return { ops, no };
  }
  LTC.tripLink = { vSig, dSig, pSig, users, people, theirs, ours, reach, compare, waiting, guess, first, remember, take, send, ruleOut };
}(typeof window !== 'undefined' ? window : globalThis));
