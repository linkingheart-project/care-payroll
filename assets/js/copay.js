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
    // 은행마다 이름이 든 칸이 다르다. '거래내용'이나 '적요'에는 이름 대신 'PC기업은행', '폰카카오'처럼 보낸 길만 든 은행이 있어 뒤에 둔다
    name: ['입금자명', '입금자', '보낸분', '의뢰인', '거래기록사항', '기재내용', '받는분보낸분', '보낸분받는분', '내통장표시내용', '내용', '적요', '거래내용', '거래메모', '메모', '비고'],
  };
  const key = (s) => String(s == null ? '' : s).replace(/\s/g, '');
  const ROUTE = /(은행|뱅크|당행|타행|콕송금|타기관|오픈뱅킹|카카오|토스|우체국|신협|농협|수협|새마을|이체|펌뱅킹|인터넷|스마트|모바일|창구|ATM|CD)/;
  const names = (list) => (list || []).map(key).filter((x) => x.length >= 2);
  /* 은행에서 받은 표에서 입금만 골라 [{date, amount, name, memo?}]. 머리줄을 찾지 못하면 null.
     이름 칸은 수급자·보호자 이름이 가장 많이 든 칸으로 고르고, 없으면 은행 이름만 되풀이되는 칸을 피한다 */
  function parseDeposits(rows, known) {
    let at = -1, col = null;
    for (let i = 0; i < Math.min(rows.length, 30) && at < 0; i++) {
      const cells = (rows[i] || []).map(flat), find = (list) => { for (const n of list) { const k = cells.indexOf(n); if (k >= 0) return k; } return -1; };
      const c = { date: find(COLS.date), amount: find(COLS.amount), names: COLS.name.map((n) => cells.indexOf(n)).filter((k) => k >= 0) };
      if (c.date >= 0 && c.amount >= 0 && c.names.length) { at = i; col = c; }
    }
    if (at < 0) return null;
    const txt = (r, k) => String(r[k] == null ? '' : r[k]).trim(), who = names(known);
    const got = rows.slice(at + 1).filter((r) => r && dateOf(r[col.date]) && money(r[col.amount]) > 0);
    const score = col.names.map((k, i) => { const v = got.map((r) => key(txt(r, k))); return { k, i, hit: v.filter((x) => x && who.some((n) => x.includes(n))).length, bad: v.length ? v.filter((x) => !x || ROUTE.test(x)).length / v.length : 1 }; });
    const best = score.slice().sort((x, y) => y.hit - x.hit || (x.bad > 0.6) - (y.bad > 0.6) || x.i - y.i)[0].k;
    return got.map((r) => {
      const all = [best].concat(col.names.filter((k) => k !== best)).map((k) => txt(r, k)).filter(Boolean), name = txt(r, best) || all[0] || '', rest = Array.from(new Set(all.filter((x) => x !== name)));
      return Object.assign({ date: dateOf(r[col.date]), amount: money(r[col.amount]), name }, rest.length ? { memo: rest.join(', ').slice(0, 80) } : {});
    });
  }

  /* 본인부담금이 아닌 입금: 공단 급여비용, 전입금, 할인, 이자, 우리 기관 이름. more는 기관이 더 적어 둔 말 */
  const SKIP = ['재가장기', '장기요양', '국민건강보험', '건강보험공단', '전입금', '할인', '예금이자', '결산이자', '이자지급'];
  const orgWord = (org) => { const w = String(org || '').replace(/주식회사|사회복지법인|의료법인|사단법인|재단법인|유한회사|\(주\)|㈜/g, ' ').trim(); return { all: key(w), first: (w.split(/\s+/)[0] || '') }; };
  function skipOf(name, org, more) {
    const n = key(name); if (!n) return '';
    const hit = SKIP.concat(Array.isArray(more) ? more.map(key).filter((x) => x.length >= 2) : []).find((w) => n.includes(w)); if (hit) return hit;
    const o = orgWord(org);
    return (o.first.length >= 3 && n.includes(o.first)) || (n.length >= 4 && o.all.includes(n)) ? '기관 이름' : '';
  }

  const before = (ym) => { const i = Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5, 7)) - 2; return `${Math.floor(i / 12)}-${p2((i % 12) + 1)}`; };
  /* 입금한 분 칸이나 메모에 적힌 급여 월('박자녀11월분'). 입금한 달까지 가운데 가장 가까운 해로 읽는다. 두 달이 적혀 있으면 정하지 않는다 */
  function monthIn(d) {
    const at = String(d.date).slice(0, 7), m = Array.from(new Set((`${d.name || ''} ${d.memo || ''}`.match(/(?<!\d)(1[0-2]|0?[1-9])\s*월/g) || []).map((x) => p2(parseInt(x, 10))))); if (m.length !== 1) return '';
    const y = Number(at.slice(0, 4)), same = `${y}-${m[0]}`; return same <= at ? same : `${y - 1}-${m[0]}`;
  }
  /* 예전에 금액만 보고 정한 것을 찾는다: 수급자를 금액으로 골랐거나, 바로 앞 달도 적힌 달도 아닌 급여 월에 붙은 은행 입금. 직접 고른 것(by)은 두고, 나눠 붙은 입금은 한 묶음으로 본다
     list [{p, ym}] → 풀어야 할 입금 번호(dep) */
  function forced(list) {
    const out = new Set(); list.forEach(({ p, ym }) => { if (p.src === 'bank' && p.dep && !p.by && (p.why === 'amount' || (ym !== before(String(p.date).slice(0, 7)) && ym !== monthIn(p)))) out.add(p.dep); });
    return out;
  }
  /* 달을 나누지 않고 입금 전체를 맞춘다. 수급자는 이름으로만 찾는다. 금액이 같다고 다른 분이나 다른 달에 붙이지 않는다.
     급여 월은 적혀 있으면 그 달, 없으면 입금한 달의 바로 앞 달부터 석 달 가운데 남은 돈이 입금액과 같은 가장 가까운 달이다. 맞는 달이 없으면 급여 월을 묻는다.
     여기서 고른 달은 화면에 미리 체크만 해 두고, 저장을 눌러야 입금으로 넣는다.
     people [{id, names}] · bills [{id, ym, left}] 청구한 달마다 남은 돈 · paid [{name, clientId}] 전에 맞춘 이름
     → 입금마다 {dep, clientId?, parts: [{id, ym, amount}], why: name|alias|'', skip, wait: month|nodata|''} */
  function matchAll(deps, people, bills, o) {
    const opt = o || {}, by = {}, months = new Set(), alias = {};
    bills.forEach((b) => { (by[b.id] = by[b.id] || []).push({ ym: b.ym, left: b.left }); months.add(b.ym); });
    Object.values(by).forEach((l) => l.sort((a, b) => b.ym.localeCompare(a.ym)));   // 가까운 달부터
    (opt.paid || []).forEach((p) => { const n = key(p.name); if (n.length < 2 || ROUTE.test(n)) return; alias[n] = alias[n] === undefined || alias[n] === p.clientId ? p.clientId : ''; });
    const list = people.map((p) => ({ id: p.id, own: names(p.names.slice(0, 1)), all: names(p.names) }));
    const take = (x, amount) => { x.left = Math.max(0, x.left - amount); };
    function assign(id, d) {
      const said = monthIn(d), ym = said || before(d.date.slice(0, 7)), far = before(before(ym)), l = (by[id] || []).filter((y) => y.left > 0);
      const x = said ? l.find((y) => y.ym === ym) : months.has(ym) ? l.find((y) => y.ym <= ym && y.ym >= far && Math.abs(y.left - d.amount) <= 10) : null;
      if (x && (Math.abs(x.left - d.amount) <= 10 || (said && d.amount < x.left))) { take(x, d.amount); return { parts: [{ id, ym: x.ym, amount: d.amount }] }; } // 10원 아래 끝수 차이는 같은 금액으로 본다
      return { parts: [], wait: months.has(ym) ? 'month' : 'nodata' };
    }
    // 두 분 몫을 더한 금액
    function pair(ids, d) {
      const prev = before(d.date.slice(0, 7)), due = ids.map((id) => ({ id, x: (by[id] || []).find((x) => x.ym === prev && x.left > 0) })).filter((y) => y.x);
      return due.length > 1 && due.reduce((a, y) => a + y.x.left, 0) === d.amount ? due.map((y) => { const amount = y.x.left; take(y.x, amount); return { id: y.id, ym: y.x.ym, amount }; }) : null;
    }
    return deps.slice().sort((a, b) => String(a.date).localeCompare(String(b.date))).map((d) => {
      const base = { dep: d, clientId: d.clientId || '', parts: [], why: '', skip: '', wait: '' };
      if (d.hold || d.out) return base;
      if (d.clientId && (d.also || []).length) { const p = pair([d.clientId].concat(d.also), d); if (p) return Object.assign(base, { why: 'name', parts: p }); }
      if (d.clientId) return Object.assign(base, { why: 'name' }, assign(d.clientId, d));
      const t = key(`${d.name || ''} ${d.memo || ''}`), at = d.date.slice(0, 7), prev = before(at);
      let hit = list.filter((p) => p.all.some((n) => t.includes(n))), why = 'name';
      if (hit.length > 1) { const own = hit.filter((p) => p.own.some((n) => t.includes(n))); if (own.length === 1) hit = own; }
      if (!hit.length && alias[key(d.name)]) { hit = list.filter((p) => p.id === alias[key(d.name)]); why = 'alias'; }
      if (!hit.length) {
        const skip = skipOf(d.name, opt.org, opt.more); return skip ? Object.assign(base, { skip }) : base;
      }
      if (hit.length === 1) return Object.assign(base, { clientId: hit[0].id, why }, assign(hit[0].id, d));
      // 한 보호자가 두 분 몫을 낼 때: 금액이 같은 한 분, 아니면 두 분 몫을 더한 금액
      const due = hit.map((p) => ({ id: p.id, x: (by[p.id] || []).find((x) => x.ym === prev && x.left > 0) })).filter((y) => y.x), eq = due.filter((y) => y.x.left === d.amount);
      if (eq.length === 1) return Object.assign(base, { clientId: eq[0].id, why }, assign(eq[0].id, d));
      const both = pair(hit.map((p) => p.id), d); return both ? Object.assign(base, { clientId: both[0].id, why, parts: both }) : base;
    });
  }

  /* 이미 올린 입금은 뺀다. 같은 날 같은 이름·금액이 두 번 들어온 것은 두 건으로 센다 */
  function fresh(deps, seen) {
    const k = (d) => `${d.date}|${d.sum || d.amount}|${key(d.name)}`, n = {}; seen.forEach((d) => { n[k(d)] = (n[k(d)] || 0) + 1; });
    return deps.filter((d) => { if (n[k(d)] > 0) { n[k(d)] -= 1; return false; } return true; });
  }

  /* 은행 파일을 다시 올렸을 때, 전에 보낸 길('폰카카오')만 읽혀 이름이 빠진 입금을 찾는다. 날짜와 금액이 같고 그 글이 새로 읽은 메모에 들어 있어야 한다
     old [{date, amount, sum?, name}] → {add: 새로 넣을 입금, fix: [{old, dep}]} */
  function repair(deps, old) {
    const rest = old.filter((x) => !key(x.name) || ROUTE.test(key(x.name))), fix = [];
    const add = deps.filter((d) => {
      if (!key(d.name) || ROUTE.test(key(d.name))) return true;
      const same = (x) => x.date === d.date && (x.sum || x.amount) === d.amount, at = rest.findIndex((x) => same(x) && (!key(x.name) || key(d.memo).includes(key(x.name))));
      if (at < 0) return true; fix.push({ old: rest.splice(at, 1)[0], dep: d }); return false;
    });
    return { add, fix };
  }

  /* 입금을 수급자에게 맞춘다. targets: [{id, names: [수급자 이름, 보호자 이름], due: 남은 금액}]
     ① 입금자명에 이름이 들어 있고 그런 수급자가 한 명뿐이면 맞춤 ② 이름으로 못 찾았는데 남은 금액과 똑같은 수급자가 한 명뿐이면 맞춤 */
  function match(targets, deposits) {
    const left = {}, matched = [], unmatched = [];
    targets.forEach((t) => { left[t.id] = t.due; });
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
  /* 입금 하나를 고른 달들에 나눈다. 오래된 달부터 남은 돈만큼 채우고, 남으면 마지막 달에 더한다. months [{ym, left}] → [{ym, amount}] */
  function split(amount, months) {
    const l = months.slice().sort((a, b) => a.ym.localeCompare(b.ym)); let rest = amount;
    const out = l.map((m, i) => { const n = i === l.length - 1 ? rest : Math.min(rest, Math.max(0, m.left)); rest -= n; return { ym: m.ym, amount: n }; });
    return out.filter((x) => x.amount > 0);
  }
  const sameDep = (a, b) => a.date === b.date && a.amount === b.amount && String(a.name || '') === String(b.name || '');
  const receiptOk = (no) => /^\d{9}$/.test(String(no || '').trim());

  LTC.copay = { split, monthIn, forced, parseDeposits, match, matchAll, skipOf, fresh, repair, SKIP, statusOf, dateOf, money, sameDep, receiptOk, flat };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
