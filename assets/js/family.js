/* 보호자 열람에 보낼 내용을 모은다: 앞뒤 네 주의 방문과, 고른 달부터의 본인부담금. 화면과 무관한 순수 함수만 둔다.
   수급자 c.fam = { id 주소 번호, at 만든 날, cost 비용도 보여 주는지, from 비용을 보여 줄 첫 달 }
   내용 { v, name, org: {name, tel}, visits: [[날짜, 시작, 끝, 급여, 요양보호사, 상태]], cost, months: [{ym, total, nhis, self, due, paid, left, st, pays: [[날짜, 금액, 방법]]}] }. 만든 시각은 넣지 않는다(바뀌었는지 글로 견주려고) */
(function (root) {
  const LTC = root.LTC = root.LTC || {}, DAY = 86400000, plus = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10), monday = (d) => plus(d, -((new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7));
  const SVC = { care: '방문요양', family: '방문요양', bath: '방문목욕', nurse: '방문간호' }, WEEKS = 4, prev = (ym, n) => { const i = Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5, 7)) - 1 - n; return `${Math.floor(i / 12)}-${String(i % 12 + 1).padStart(2, '0')}`; };
  const span = (today) => [plus(monday(today), -7 * WEEKS), plus(monday(today), 7 * (WEEKS + 1) - 1)];
  /* 방문을 읽어야 하는 달: 보관한 지난 달이면 먼저 불러온다 */
  const monthsOf = (today) => { const [a, b] = span(today), l = []; for (let d = a.slice(0, 7); d <= b.slice(0, 7); d = prev(d, -1)) l.push(d); return l; };
  function visits(data, id, today) {
    const [a, b] = span(today), who = (x) => ((data.staff || []).find((s) => s.id === x) || {}).name || '', S = LTC.schedule;
    return monthsOf(today).flatMap((ym) => ((data.months || {})[ym] || {}).plans || []).filter((p) => p.clientId === id && p.date >= a && p.date <= b && SVC[p.service]).map((p) => {
      const real = !!p.done && !!p.from, end = real ? p.to || '' : (S && p.time && p.code !== 'none' ? S.endText(p) || '' : '');
      return [p.date, real ? p.from : p.time || '', /^\d{1,2}:\d{2}$/.test(end) ? end : '', SVC[p.service], [who(p.staffId), who(p.staffId2)].filter(Boolean).join(', '), p.done ? 'done' : p.date < today ? 'ask' : 'plan'];
    }).sort((x, y) => (x[0] + x[1]).localeCompare(y[0] + y[1]));
  }
  /* 지난달까지의 본인부담금. 청구 금액만 있고 받은 기록이 하나도 없는 달은 못 냈다고 하지 않고 '확인 중'으로 둔다 */
  function months(data, id, from, today) {
    const B = LTC.billing, now = today.slice(0, 7); if (!B) return [];
    return B.monthsWith(data).filter((ym) => ym >= from && ym < now).map((ym) => {
      const r = B.monthRows(data, ym).find((x) => x.id === id); if (!r) return null; const st = B.blankMonth(data, ym) ? 'ask' : r.state === 'zero' ? (r.ded > 0 ? 'ded' : 'zero') : r.state;
      return { ym, total: r.total, nhis: r.nhis, self: r.self, due: r.due, paid: r.paid, left: st === 'ask' ? 0 : r.left, st, pays: r.pays.map((p) => [p.date || '', p.amount, B.howOf(p)]).concat(r.backs.map((b) => [b.date || '', -b.amount, B.backText(b)])) };
    }).filter(Boolean).reverse();
  }
  const birthOf = (c) => (/^\d{4}-\d{2}-\d{2}$/.test((c || {}).birth || '') ? c.birth.slice(2).replace(/-/g, '') : '');
  function pack(data, c, o, today) { const org = data.org || {}, cost = o.cost !== false; return { v: 1, name: c.name || '', org: { name: org.name || '', tel: org.tel || '' }, visits: visits(data, c.id, today), cost, months: cost ? months(data, c.id, o.from || prev(today.slice(0, 7), 1), today) : [] }; }
  /* 만들기 전에 막을 것 → 글. 없으면 빈 글 */
  const lack = (data, c) => (!birthOf(c) ? '수급자 생년월일을 먼저 넣어 주세요.' : !(data.org || {}).name ? '기관 이름을 먼저 넣어 주세요.' : '');
  async function hash(p, birth) { const b = await root.crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(p) + birth)); return Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join(''); }
  /* 새로 맞출 주소: 서버에 있는 글과 지금 글이 다른 것 */
  async function stale(data, rows, today) { const out = []; for (const r of rows) { if (!['wait', 'seen', 'lock', 'late'].includes(r.state)) continue; const c = (data.clients || []).find((x) => (x.fam || {}).id === r.id); if (!c || lack(data, c)) continue; const p = pack(data, c, c.fam, today); if (r.state === 'late' || await hash(p, birthOf(c)) !== r.hash) out.push({ c, pack: p, birth: birthOf(c) }); } return out; }

  LTC.family = { SVC, span, monthsOf, visits, months, pack, birthOf, lack, hash, stale, prev, monday, plus };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
