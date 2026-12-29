/* 주간 상태변화 기록: 수급자 한 명에 한 주(월요일 시작) 한 건. 화면과 무관한 순수 함수만 둔다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  const p2 = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}`;
  const utc = (s) => new Date(Date.UTC(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10))));
  // 그 날짜가 든 주의 월요일
  const weekOf = (date) => { const d = utc(date), back = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - back); return iso(d); };
  const shift = (week, n) => { const d = utc(week); d.setUTCDate(d.getUTCDate() + n * 7); return iso(d); };
  const label = (week) => { const e = utc(week); e.setUTCDate(e.getUTCDate() + 6); return `${Number(week.slice(5, 7))}월 ${Number(week.slice(8, 10))}일 ~ ${e.getUTCMonth() + 1}월 ${e.getUTCDate()}일`; };
  const MIN = 100, MAX = 200;
  const count = (text) => String(text || '').replace(/\s+/g, ' ').trim().length;
  // none 미작성 · in 받음 · ok 확인함
  const statusOf = (r) => (!r || !count(r.text) ? 'none' : r.checked ? 'ok' : 'in');
  const find = (records, clientId, week) => (records || []).find((r) => r.clientId === clientId && r.week === week);
  // 그 주에 기록을 받아야 하는 수급자: 이용이 끝났거나 아직 시작 전이면 뺀다
  function targets(clients, week) {
    const end = shift(week, 1);
    return clients.filter((c) => { const f = c.flow || {}; return !(f.end && f.end.date && f.end.date < week) && !(f.service && f.service.date && f.service.date >= end); });
  }
  function summary(clients, records, week) {
    const rows = targets(clients, week).map((c) => { const r = find(records, c.id, week); return { client: c, record: r || null, state: statusOf(r) }; });
    const n = (s) => rows.filter((x) => x.state === s).length;
    return { rows, total: rows.length, none: n('none'), wait: n('in'), ok: n('ok') };
  }
  const history = (records, clientId) => (records || []).filter((r) => r.clientId === clientId && count(r.text)).sort((a, b) => b.week.localeCompare(a.week));
  /* 붙여 넣은 글에서 '요양보호사 입력 원문'과 '최종 기록'을 가른다. 제목이 없으면 통째로 최종 기록 */
  function split(text) {
    const s = String(text || '').replace(/\r/g, ''), a = s.search(/(요양보호사\s*)?입력\s*원문/), b = s.search(/최종\s*기록|AI\s*정리\s*결과/);
    if (b < 0) return { raw: '', text: s.trim() };
    const cut = (t) => t.replace(/^[^\n:：]*[:：]?\s*/, '').trim();
    return a >= 0 && a < b ? { raw: cut(s.slice(a, b)), text: cut(s.slice(b)) } : { raw: a > b ? cut(s.slice(a)) : '', text: cut(a > b ? s.slice(b, a) : s.slice(b)) };
  }
  LTC.weekly = { weekOf, shift, label, count, statusOf, find, targets, summary, history, split, MIN, MAX };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
