/* 급여제공기록지가 없는 방문을 청구내역상세의 시작·끝 시각으로 채운다.
   한 일·시간 나눔·상태는 그 수급자의 지난 기록에서 가져오고, 정한 시간을 넘는 분은 모두 신체활동에 더한다. 특이사항·실수 횟수·서명은 비운다.
   채운 방문에는 af(채우기 전 모습)를 남겨 어느 것인지 보이고 되돌릴 수 있다. 화면과 무관한 순수 함수만 둔다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {}, R = LTC.careRec, P = LTC.precheck, BODY = '신체활동', COG = ['인지자극활동', '일상생활 함께하기'];
  const min = (t) => { const m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); return m ? Number(m[1]) * 60 + Number(m[2]) : null; }, len = (a, b) => { const x = min(a), y = min(b); return x === null || y === null ? 0 : (y - x + 1440) % 1440; };
  const box = (s) => (s === 'bath' ? 'bath' : s === 'nurse' ? 'nurse' : 'care'), at = (p) => p.date + (p.from || p.time || ''), key = (x) => `${x.clientId}|${x.date}|${box(x.service)}`, off = (a, b) => { const x = min(a), y = min(b); return x === null || y === null ? 0 : Math.abs(x - y); };

  /* 지난 기록의 시간 나눔을 이번 방문에 맞춘다. did: 지난 기록, code0: 지난 방문의 정한 시간, code: 이번에 정한 시간, n: 이번에 실제로 있은 분
     정한 시간이 다르면 비율대로 5분 단위로 맞추고, 넘는 시간은 모두 신체활동에 넣는다 */
  function split(did, code0, code, n) {
    const o = {}, k0 = R.DID.filter((k) => Number(did[k]) > 0), sum = k0.reduce((a, k) => a + Number(did[k]), 0); if (!sum || !n) return o;
    const b0 = code0 > 0 ? Math.min(sum, code0) : sum, b = code > 0 ? Math.min(n, code) : Math.min(n, b0), rest = k0.filter((k) => k !== BODY); let left = b;
    rest.forEach((k) => { const v = b === b0 ? Number(did[k]) : Math.round((Number(did[k]) * b) / b0 / 5) * 5; o[k] = Math.min(v, left); left -= o[k]; });
    if (!k0.includes(BODY) && rest.length && left > 0 && n <= b) { o[rest[rest.length - 1]] += left; left = 0; }   // 신체활동을 하지 않던 분은 끝수만 마지막 일에
    const body = left + (n - b); if (body > 0) o[BODY] = body; rest.forEach((k) => { if (!o[k]) delete o[k]; }); return o;
  }
  /* 그 수급자의 기록 가운데 본으로 삼을 것: 같은 급여·같은 정한 시간 → 같은 급여 → 나머지 순으로, 바로 앞의 것. 앞에 없으면 가장 가까운 뒤의 것 */
  function model(list, c) {
    const ok = list.filter((x) => box(x.service) === box(c.service) && !!x.cog === !!c.cog), rank = (x) => (x.service === c.service ? (String(x.code) === String(c.code) ? 0 : 1) : 2), me = c.date + (c.start || ''), best = (l, dir) => l.sort((a, b) => rank(a) - rank(b) || dir * at(b).localeCompare(at(a)))[0];
    return best(ok.filter((x) => at(x) < me), 1) || best(ok.filter((x) => at(x) > me), -1) || null;
  }
  /* 달의 채울 방문 → { has: 청구 시각이 있는지, list: [{ key, c 청구, p 일정(없으면 null), n 분, from 본 삼은 날, v 채울 내용, only 시각만 }], lost: 청구에도 없는 방문 수, filled: 채운 수 } */
  function list(data, ym, today) {
    const m = (data.months || {})[ym] || {}, plans = m.plans || [], out = { has: false, list: [], lost: 0, filled: plans.filter((p) => p.af).length }, cs = P.unpack(ym, m.cv).filter((c) => c.service !== 'nurse'); if (!cs.length) return out; out.has = true;
    const by = {}, used = new Set(); cs.forEach((c) => { (by[key(c)] = by[key(c)] || []).push(c); }); const take = (p) => { const l = (by[key(p)] || []).filter((c) => !used.has(c)).sort((a, b) => (a.staffId === p.staffId ? 0 : 1) - (b.staffId === p.staffId ? 0 : 1) || off(a.start, p.from || p.time) - off(b.start, p.from || p.time)); if (l[0]) used.add(l[0]); return l[0]; };
    const sheet = (p) => p.rf || R.has(p), mine = plans.filter((p) => p.service !== 'nurse').sort((a, b) => at(a).localeCompare(at(b))); mine.filter((p) => p.done && sheet(p)).forEach(take);
    const old = {}; Object.keys(data.months || {}).forEach((y) => ((data.months[y] || {}).plans || []).forEach((p) => { if (p.done && !p.af && p.service !== 'nurse' && R.has(p)) (old[p.clientId] = old[p.clientId] || []).push(p); }));
    const two = {}; (m.visits || []).filter((v) => v.service === 'bath' && v.staffId).forEach((v) => { const k = `${v.clientId}|${v.staffId}`; (two[k] = two[k] || new Set()).add(v.staffId2 || ''); });
    const add = (c, p) => {
      const n = len(c.start, c.end); if (!n) return; const cog = !!(p && p.cog), q = model(old[c.clientId] || [], Object.assign({}, c, { cog })), bath = c.service === 'bath', v = R.blank(), o = { key: `${key(c)}|${c.start}|${c.staffId}`, c, p, n, from: '', v, only: true }, w = !p && bath ? [...(two[`${c.clientId}|${c.staffId}`] || [])] : []; if (w.length === 1 && w[0]) o.with = w[0];
      if (q) { const g = R.of(q); if (bath) { ['place', 'way', 'pre', 'post'].forEach((k) => { v[k] = g[k]; }); o.only = !g.place; } else { const did = Object.assign({}, g.did); if (!cog) COG.forEach((k) => { delete did[k]; }); v.did = split(did, Number(q.code) || 0, Number(c.code) || 0, n); v.it = (g.it || []).slice(); v.state = Object.assign({}, g.state); o.only = !R.sum(v); } if (!o.only) o.from = q.date; }
      if (o.only && p && p.done && p.from === c.start && p.to === c.end) return;   // 시각은 이미 들어 있다
      out.list.push(o);
    };
    mine.filter((p) => !sheet(p) && (p.done || p.date <= today)).forEach((p) => { const c = take(p); if (c) add(c, p); else out.lost += 1; });
    cs.filter((c) => !used.has(c) && c.date <= today).forEach((c) => add(c, null)); out.list.sort((a, b) => (a.c.date + a.c.start).localeCompare(b.c.date + b.c.start)); return out;
  }
  /* 고른 것을 채운다 → 채운 수 */
  function apply(data, ym, picks, newId) {
    const m = data.months[ym]; if (!Array.isArray(m.plans)) m.plans = [];
    picks.forEach((o) => { const c = o.c, bath = c.service === 'bath'; let p = o.p; const af = p ? { done: p.done ? 1 : 0, from: p.from || '', to: p.to || '' } : { add: 1 };
      if (!p) { p = { id: newId(), date: c.date, time: c.start, clientId: c.clientId, staffId: c.staffId || '', staffId2: o.with || '', service: c.service, code: c.code, note: '' }; m.plans.push(p); }
      Object.assign(p, { done: true, from: c.start, to: c.end, af }); if (o.only) return; p.note = R.noteOf(o.v, bath); p.rec = bath ? { place: o.v.place, way: o.v.way, pre: o.v.pre, post: o.v.post } : { it: o.v.it };
    }); return picks.length;
  }
  /* 채운 것을 채우기 전으로. 서명을 받았거나 손으로 고친 것(af가 없다)은 그대로 둔다 → 되돌린 수 */
  const canUndo = (p) => !!p.af && !(p.rec && p.rec.sg && Object.keys(p.rec.sg).length);
  function undo(data, ym) {
    const m = (data.months || {})[ym] || {}, l = (m.plans || []).filter(canUndo), gone = new Set(l.filter((p) => p.af.add).map((p) => p.id));
    l.filter((p) => !p.af.add).forEach((p) => { p.done = !!p.af.done; p.from = p.af.from; p.to = p.af.to; if (p.rec) p.note = ''; delete p.rec; delete p.af; }); if (gone.size) { const keep = m.plans.filter((p) => !gone.has(p.id)); m.plans.length = 0; m.plans.push(...keep); } return l.length;
  }
  LTC.recFill = { list, apply, undo, canUndo, split, len };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
