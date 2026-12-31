/* 급여내역 안내: 다달이 급여제공내역과 기록지를 수급자(보호자)에게 보낸 것. 적은 것은 수급자 기록(notice)에 있다. 화면과 무관한 순수 함수만 둔다
   고시 제7조: 방문급여 기록지는 주 1회, 태그로 전송한 것은 월 1회 이상 제공. 세부사항 제2조: 가족 요양보호사가 가족에게 준 급여는 주지 않아도 된다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {}, p2 = (n) => String(n).padStart(2, '0'), APP = '공단 앱';
  const lastDay = (ym) => `${ym}-${p2(new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0)).getUTCDate())}`;
  const move = (ym, n) => { const d = new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1 + n, 1)); return `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}`; };
  const recsOf = (data, cid) => (LTC.notes ? LTC.notes.mine(data.notes, cid) : (data.notes || []).filter((r) => r.clientId === cid)).filter((r) => r.type === 'notice').sort((a, b) => b.date.localeCompare(a.date));
  /* 그달 방문한 횟수. 청구자료가 있으면 그 횟수, 없으면 일정 */
  function visitsOf(data, ym) {
    const m = (data.months || {})[ym] || {}, by = {}, got = (id) => by[id] = by[id] || { plan: 0, done: 0, claim: 0, svc: {} };
    (m.plans || []).forEach((p) => { const x = got(p.clientId); x.plan += 1; if (p.done) x.done += 1; x.svc[p.service] = 1; });
    (m.visits || []).forEach((v) => { const n = Number(v.count) || 0; if (!n) return; const x = got(v.clientId); x.claim += n; x.svc[v.service] = 1; });
    return by;
  }
  /* 한 달치 한 분. st: sent 보냄 · again 못 받음 · app 앱으로 봄 · skip 가족요양뿐 · before 급여 달이 안 끝남 · todo 보낼 것 */
  function stateOf(data, cid, svc, ym, today) {
    const all = recsOf(data, cid), recs = all.filter((r) => (r.x || {}).ym === ym), by = lastDay(move(ym, 1));
    if (recs.length) { const again = (recs[0].x || {}).got === '못 받음'; return { st: again ? 'again' : 'sent', u: again ? 'soon' : 'done', recs, by }; }
    if (all.some((r) => r.kind === APP && r.date <= lastDay(ym))) return { st: 'app', u: 'done', recs, by };
    if (Object.keys(svc).length && Object.keys(svc).every((k) => k === 'family')) return { st: 'skip', u: 'done', recs, by };
    return today <= lastDay(ym) ? { st: 'before', u: 'none', recs, by } : { st: 'todo', u: LTC.board.urgent(by, today), recs, by };
  }
  function rows(data, ym, today) {
    const by = visitsOf(data, ym);
    return (data.clients || []).filter((c) => by[c.id]).map((c) => { const v = by[c.id]; return Object.assign({ id: c.id, c, n: v.claim || v.plan, plan: v.plan, done: v.done, svc: Object.keys(v.svc) }, stateOf(data, c.id, v.svc, ym, today)); }).sort((a, b) => a.c.name.localeCompare(b.c.name, 'ko'));
  }
  const todo = (list) => list.filter((r) => r.st === 'todo' || r.st === 'again');
  /* 여러 분에게 한꺼번에 보낸 것 적기. o {ym, date, kind, staffId, what}, picks [{id, to}] → 넣은 수 */
  function addAll(data, o, picks, newId) {
    let n = 0;
    picks.forEach((p) => { const got = LTC.notes.put(data.notes || [], { type: 'notice', clientId: p.id, date: o.date, kind: o.kind, staffId: o.staffId, text: '', x: { ym: o.ym, to: p.to, what: o.what } }, newId); if (got) { data.notes = got.list; n += 1; } });
    return n;
  }
  LTC.notice = { APP, rows, todo, stateOf, visitsOf, addAll, move, lastDay };
  if (typeof module !== 'undefined') module.exports = LTC;
})(typeof window !== 'undefined' ? window : globalThis);
