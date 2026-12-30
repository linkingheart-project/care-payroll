/* 한 수급자의 기록을 날짜 기준으로 모은다. 자동작성(업무수행일지·결과평가·기초평가·상태변화기록)이 함께 쓴다. 화면과 무관한 순수 함수만 둔다
   - 쓰는 날보다 뒤의 기록은 빼고, 방문요양과 방문목욕을 섞지 않는다
   - 날짜만 옮긴 기록처럼 내용이 없는 것은 '내용 없음'으로 두고 근거로 쓰지 않는다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  const DID = ['신체활동', '인지자극활동', '일상생활 함께하기', '인지행동변화 관리', '정서지원', '가사 및 일상생활'], STATE = ['신체기능', '식사기능', '인지기능'];
  const DAY = 86400000, plus = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10), NONE = /^(없음|특이\s*사항\s*없음|이상\s*없음|ㆍ|·|-)?[.\s]*$/;

  /* 급여제공기록 한 줄 → {did: {갈래: 분}, state: {기능: 유지·호전·악화}, wet 소변 실수, soil 대변 실수, memo 특이사항} */
  function visitOf(note) {
    const o = { did: {}, state: {}, wet: 0, soil: 0, memo: '' }; let t = String(note || ''); const m = /특이사항:\s*([\s\S]*)$/.exec(t); if (m) { o.memo = NONE.test(m[1].trim()) ? '' : m[1].trim(); t = t.slice(0, m.index); }
    DID.forEach((k) => { const x = new RegExp(`(?:^|[,/]\\s*)${k}\\s*(\\d+)분`).exec(t); if (x && Number(x[1])) o.did[k] = Number(x[1]); });
    STATE.forEach((k) => { const x = new RegExp(`${k}\\s*(유지|호전|악화)`).exec(t); if (x) o.state[k] = x[1]; }); const w = /소변 실수\s*(\d+)/.exec(t), s = /대변 실수\s*(\d+)/.exec(t); if (w) o.wet = Number(w[1]); if (s) o.soil = Number(s[1]); return o;
  }
  const isBath = (kind) => /목욕/.test(kind || ''), months = (from, to) => { const l = []; let y = Number(from.slice(0, 4)), m = Number(from.slice(5, 7)); while (`${y}-${String(m).padStart(2, '0')}` <= to.slice(0, 7)) { l.push(`${y}-${String(m).padStart(2, '0')}`); m += 1; if (m > 12) { m = 1; y += 1; } } return l; };
  /* 그 기간에 다녀온 방문을 모은 것 → {n, from, to, did: {갈래: 횟수}, state: {기능: {유지, 호전, 악화}}, wet·soil 실수 횟수, memos: [{date, text}]} */
  function visits(data, o) {
    const out = { n: 0, noted: 0, from: o.from, to: o.date, did: {}, state: {}, wet: 0, soil: 0, memos: [], days: [] };
    months(o.from, o.date).forEach((ym) => (((data.months || {})[ym] || {}).plans || []).forEach((p) => {
      if (p.clientId !== o.clientId || !p.done || p.date < o.from || p.date > o.date || (p.service === 'bath') !== isBath(o.kind)) return; out.n += 1; out.days.push(p.date); if (!p.note) return; out.noted += 1; const v = visitOf(p.note);
      Object.keys(v.did).forEach((k) => { out.did[k] = (out.did[k] || 0) + 1; }); Object.entries(v.state).forEach(([k, s]) => { const t = out.state[k] = out.state[k] || { 유지: 0, 호전: 0, 악화: 0 }; t[s] += 1; }); out.wet += v.wet; out.soil += v.soil; if (v.memo) out.memos.push({ date: p.date, text: v.memo });
    }));
    out.memos.sort((a, b) => b.date.localeCompare(a.date)); return out;
  }
  const hollow = (r) => { const t = String(r.text || '').trim(), fm = r.form || {}, has = Object.keys(fm).length || Object.values(r.areas || {}).some(Boolean) || r.score !== undefined; return !has && (!t || /^케어포에서 옮김/.test(t)); };
  /* o {clientId, date 쓰는 날, kind 방문요양·방문목욕, not 지금 고치는 기록, weekly 주간 상태변화기록 목록}
     → {last 직전 업무수행일지, need 욕구사정, plan 급여제공계획, reviews, talks 방문상담, weekly, visits, from 모으기 시작한 날} */
  function gather(data, o) {
    const mine = (data.notes || []).filter((r) => r.clientId === o.clientId && r.id !== o.not && r.date <= o.date).sort((a, b) => b.date.localeCompare(a.date)), bath = isBath(o.kind), same = (r) => !r.kind || isBath(r.kind) === bath, of = (type) => mine.filter((r) => r.type === type && (type === 'need' || same(r)));
    const full = (l) => l.find((r) => !hollow(r)) || null, last = full(of('duty').filter((r) => r.date < o.date)), from = last && last.date >= plus(o.date, -62) ? plus(last.date, 1) : plus(o.date, -30), since = (l) => l.filter((r) => r.date >= from && r.id !== (o.link || ''));
    // 확정한 방문 출장: 그날 이 수급자를 방문한 시각
    const trip = ((data.trips || {}).plans || []).filter((p) => p.month === o.date.slice(0, 7)).reduce((a, p) => a.concat((p.visits || []).filter((v) => v.clientId === o.clientId && Number(String(v.day).slice(-2)) === Number(o.date.slice(8)) && v.confirmedAt).map((v) => ({ staffId: p.staffId, start: v.start || '' }))), [])[0] || null;
    return { date: o.date, trip, last, from, need: full(of('need')), plan: full(of('plan')), review: full(of('review')), talks: since(of('consult')).map((r) => ({ r, blank: hollow(r) })), weekly: (o.weekly || []).filter((r) => r.clientId === o.clientId && r.text && r.week <= o.date && plus(r.week, 6) >= from).sort((a, b) => b.week.localeCompare(a.week)), visits: visits(data, { clientId: o.clientId, kind: o.kind, from, date: o.date }) };
  }
  LTC.gather = { DID, STATE, visitOf, visits, gather, hollow, months, isBath, plus };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
