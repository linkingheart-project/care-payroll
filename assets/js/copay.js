/* 본인부담금 수납: 은행 입금내역을 읽어 수급자에게 맞추고, 수납 상태를 낸다. 화면과 무관한 순수 함수만 둔다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  const flat = (s) => String(s == null ? '' : s).replace(/\([^)]*\)|\[[^\]]*\]/g, '').replace(/[\s·.,*:_/~-]/g, '');
  const p2 = (n) => String(n).padStart(2, '0');
  const money = (v) => { const n = Number(String(v == null ? '' : v).replace(/[^\d.-]/g, '')); return Number.isFinite(n) ? Math.round(n) : 0; };

  /* 셀 값 → YYYY-MM-DD. 2026-12-27, 2026.12.27 10:22, 20261227, 엑셀 날짜 숫자를 읽는다 */
  function dateOf(v) {
    if (typeof v === 'number' && v > 30000 && v < 80000) { const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 86400000); return `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}`; }
    const s = String(v == null ? '' : v).trim();
    let m = /^(\d{4})[-./년\s]+(\d{1,2})[-./월\s]+(\d{1,2})/.exec(s) || /^(\d{4})(\d{2})(\d{2})(?!\d{3})/.exec(s);
    if (!m && /^\d{5}(\.\d+)?$/.test(s)) return dateOf(Number(s));
    if (!m) return '';
    const mo = Number(m[2]), d = Number(m[3]);
    return mo >= 1 && mo <= 12 && d >= 1 && d <= 31 ? `${m[1]}-${p2(mo)}-${p2(d)}` : '';
  }

  const COLS = {
    date: ['거래일시', '거래일자', '거래일', '거래시간', '일자', '날짜', '입금일'],
    amount: ['입금액', '입금금액', '맡기신금액', '입금', '받은금액'],
    name: ['입금자명', '입금자', '보낸분', '의뢰인', '기재내용', '적요', '거래내용', '내용', '받는분보낸분', '보낸분받는분', '거래기록사항'],
  };
  /* 은행에서 받은 표에서 입금만 골라 [{date, amount, name}]. 머리줄을 찾지 못하면 null */
  function parseDeposits(rows) {
    let at = -1, col = null;
    for (let i = 0; i < Math.min(rows.length, 30) && at < 0; i++) {
      const cells = (rows[i] || []).map(flat), find = (names) => { for (const n of names) { const k = cells.indexOf(n); if (k >= 0) return k; } return -1; };
      const c = { date: find(COLS.date), amount: find(COLS.amount), name: find(COLS.name) };
      if (c.date >= 0 && c.amount >= 0 && c.name >= 0) { at = i; col = c; }
    }
    if (at < 0) return null;
    return rows.slice(at + 1).map((r) => ({ date: dateOf(r[col.date]), amount: money(r[col.amount]), name: String(r[col.name] == null ? '' : r[col.name]).trim() })).filter((d) => d.date && d.amount > 0);
  }

  /* 입금을 수급자에게 맞춘다. targets: [{id, names: [수급자 이름, 보호자 이름], due: 남은 금액}]
     ① 입금자명에 이름이 들어 있고 그런 수급자가 한 명뿐이면 맞춤 ② 이름으로 못 찾았는데 남은 금액과 똑같은 수급자가 한 명뿐이면 맞춤 */
  function match(targets, deposits) {
    const left = {}, matched = [], unmatched = [];
    targets.forEach((t) => { left[t.id] = t.due; });
    const key = (s) => String(s || '').replace(/\s/g, '');
    deposits.forEach((d) => {
      const n = key(d.name);
      let hit = targets.filter((t) => t.names.some((x) => key(x).length >= 2 && n.includes(key(x))));
      let why = 'name';
      if (hit.length !== 1) { const same = (hit.length ? hit : targets).filter((t) => left[t.id] > 0 && left[t.id] === d.amount); hit = same.length === 1 ? same : []; why = 'amount'; }
      if (hit.length === 1) { matched.push({ clientId: hit[0].id, dep: d, why }); left[hit[0].id] -= d.amount; } else unmatched.push(d);
    });
    return { matched, unmatched };
  }

  // done 다 받음 · part 일부 받음 · none 안 받음 · zero 받을 돈 없음 · over 더 받음
  const statusOf = (due, paid) => (due <= 0 && paid <= 0 ? 'zero' : paid > due ? 'over' : paid === due ? 'done' : paid > 0 ? 'part' : 'none');
  const sameDep = (a, b) => a.date === b.date && a.amount === b.amount && String(a.name || '') === String(b.name || '');
  const receiptOk = (no) => /^\d{9}$/.test(String(no || '').trim());

  LTC.copay = { parseDeposits, match, statusOf, dateOf, money, sameDep, receiptOk, flat };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
