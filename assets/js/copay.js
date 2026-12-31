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
  const SKIP = ['재가장기', '장기요양', '국민건강보험', '건강보험공단', '전입금', '할인', '예금이자', '결산이자', '이자지급', '건강보험', '건보공단', '공단부담금', '대표전입', '대표전출', '전출금', '오입금'];
  const NEVER = /대표전[입출]|오입금/;   // 이름이 함께 적혀 있어도 본인부담금이 아닌 것
  const orgWord = (org) => { const w = String(org || '').replace(/주식회사|사회복지법인|의료법인|사단법인|재단법인|유한회사|\(주\)|㈜/g, ' ').trim(); return { all: key(w), first: (w.split(/\s+/)[0] || '') }; };
  function skipOf(name, org, more) {
    const n = key(name); if (!n) return '';
    const hit = SKIP.concat(Array.isArray(more) ? more.map(key).filter((x) => x.length >= 2) : []).find((w) => n.includes(w)); if (hit) return hit;
    const o = orgWord(org);
    return (o.first.length >= 3 && n.includes(o.first)) || (n.length >= 4 && o.all.includes(n)) ? '기관 이름' : '';
  }

  const before = (ym) => { const i = Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5, 7)) - 2; return `${Math.floor(i / 12)}-${p2((i % 12) + 1)}`; };
  /* 입금한 분 칸이나 메모에 적힌 달들('박자녀11월분', '6,7월', '강보리2607박자녀'). 입금한 달까지 가운데 가장 가까운 해로 읽는다 */
  function monthsIn(d) {
    const at = String(d.date).slice(0, 7), y = Number(at.slice(0, 4)), s = `${d.name || ''} ${d.memo || ''}`, out = [], put = (m, yy) => { const same = `${yy || y}-${p2(m)}`; out.push(yy ? same : same <= at ? same : `${y - 1}-${p2(m)}`); };
    for (const m of s.matchAll(/(?:(?<!\d)(20\d\d|\d\d)\s*년\s*)?(?<!\d)((?:(?:1[0-2]|0?[1-9])\s*[,.~/&-]\s*)*(?:1[0-2]|0?[1-9]))\s*월/g)) m[2].split(/[^\d]+/).filter(Boolean).forEach((x) => put(Number(x), m[1] ? 2000 + Number(m[1]) % 100 : 0));
    if (!out.length) for (const m of String(d.name || '').matchAll(/(?<!\d)(2\d)(0[1-9]|1[0-2])(?!\d)/g)) if (`20${m[1]}-${m[2]}` <= at) out.push(`20${m[1]}-${m[2]}`);
    return Array.from(new Set(out)).filter((x) => x <= at).sort();
  }
  const monthIn = (d) => { const l = monthsIn(d); return l.length === 1 ? l[0] : ''; };
  // 어느 달을 낸 것인지 먼저 볼 달: 적힌 달. 적힌 달이 돈을 보낸 달이거나 적힌 것이 없으면 입금한 달의 바로 앞 달
  const payMonth = (d) => { const at = String(d.date).slice(0, 7), m = monthIn(d); return m && m < at ? m : before(at); };
  /* 예전에 금액만 보고 정한 것을 찾는다: 수급자를 금액으로 골랐거나, 바로 앞 달도 적힌 달도 아닌 급여 월에 붙은 은행 입금. 직접 고른 것(by)은 두고, 나눠 붙은 입금은 한 묶음으로 본다
     list [{p, ym}] → 풀어야 할 입금 번호(dep) */
  function forced(list) {
    const out = new Set(); list.forEach(({ p, ym }) => { if (p.src === 'bank' && p.dep && !p.by && (p.why === 'amount' || (ym !== before(String(p.date).slice(0, 7)) && ym !== monthIn(p)))) out.add(p.dep); });
    return out;
  }
  /* 달을 나누지 않고 입금 전체를 맞춘다. 수급자는 이름으로만 찾는다. 금액이 같다고 다른 분이나 다른 달에 붙이지 않는다.
     수급자: 입금한 분 칸과 메모에 수급자 이름과 보호자 이름이 함께 있으면 그분, 다음은 수급자 이름, 다음은 보호자 이름. 그 무렵 청구가 없는 분은 뒤로 미룬다. 여럿이면 금액이 같은 한 분이나 두 분 몫을 더한 금액으로 정하고, 아니면 후보(also)를 함께 남긴다.
     급여 월: 적힌 달과 그 앞 달(낸 달을 적는 분이 있다), 적힌 것이 없으면 입금한 달의 바로 앞 달부터 석 달. 남은 돈이 입금액과 똑같은 달만 고르고, 없으면 묻는다.
     여기서 고른 달은 화면에 미리 체크만 해 두고, 저장을 눌러야 입금으로 넣는다.
     people [{id, names: [수급자, 보호자, …]}] · bills [{id, ym, left}] 청구한 달마다 남은 돈 · paid [{name, clientId}] 전에 맞춘 이름
     → 입금마다 {dep, clientId?, also?: 다른 후보, parts: [{id, ym, amount}], why: name|alias|'', skip, wait: month|nodata|''} */
  function matchAll(deps, people, bills, o) {
    const opt = o || {}, by = {}, months = new Set(), alias = {};
    bills.forEach((b) => { (by[b.id] = by[b.id] || []).push({ ym: b.ym, left: b.left }); months.add(b.ym); });
    Object.values(by).forEach((l) => l.sort((a, b) => b.ym.localeCompare(a.ym)));   // 가까운 달부터
    (opt.paid || []).forEach((p) => { const n = key(p.name); if (n.length < 2 || ROUTE.test(n)) return; alias[n] = alias[n] === undefined || alias[n] === p.clientId ? p.clientId : ''; });
    const list = people.map((p) => ({ id: p.id, own: names(p.names.slice(0, 1)), kin: names(p.names.slice(1)) }));
    const take = (parts) => { parts.forEach((p) => { const x = by[p.id].find((y) => y.ym === p.ym); x.left = Math.max(0, x.left - p.amount); }); return parts; };
    // 이 분의 어느 달인가: 남은 돈이 입금액과 똑같은 달만
    function monthsOf(id, d) {
      const prev = before(d.date.slice(0, 7)), said = monthsIn(d), l = (by[id] || []).filter((y) => y.left > 0), one = (m) => l.find((y) => y.ym === m);
      if (said.length > 1) { const xs = said.map(one); return xs.every(Boolean) && xs.reduce((a, x) => a + x.left, 0) === d.amount ? xs.map((x) => ({ id, ym: x.ym, amount: x.left })) : null; }
      const look = said.length ? [said[0], before(said[0])].sort((a, b) => (b === prev) - (a === prev)) : months.has(prev) ? [prev, before(prev), before(before(prev))] : [];
      const x = look.map(one).find((y) => y && y.left === d.amount); if (x) return [{ id, ym: x.ym, amount: d.amount }];
      // 두 시스템의 기록으로 누구의 돈인지 확실한 입금(sure): 이어진 두 달에서 넉 달 치를 한 번에 낸 금액이면 그 달들
      if (d.sure && !said.length) { const o = l.filter((y) => y.ym < d.date.slice(0, 7)).slice(0, 7); for (let i = 0; i < 3; i += 1) for (let n = 2; n <= 4; n += 1) { const w = o.slice(i, i + n); if (w.length === n && w.reduce((a, y) => a + y.left, 0) === d.amount) return w.map((y) => ({ id, ym: y.ym, amount: y.left })).reverse(); } }
      return null;
    }
    const waitOf = (d) => (months.has(payMonth(d)) ? 'month' : 'nodata');
    // 후보 여럿: 금액이 맞는 분이 한 분뿐이면 그분, 아니면 앞 달의 몫을 더한 금액
    function among(ids, d) {
      const eq = ids.map((id) => monthsOf(id, d)).filter(Boolean); if (eq.length === 1) return take(eq[0]); if (eq.length || ids.length < 2) return null;
      const m = payMonth(d), due = ids.map((id) => ({ id, x: (by[id] || []).find((x) => x.ym === m && x.left > 0) })).filter((y) => y.x);
      return due.length > 1 && due.reduce((a, y) => a + y.x.left, 0) === d.amount ? take(due.map((y) => ({ id: y.id, ym: m, amount: y.x.left }))) : null;
    }
    const near = (id, d) => { const at = d.date.slice(0, 7), far = before(before(before(before(at)))), said = monthsIn(d); return (by[id] || []).some((y) => (y.ym <= at && y.ym >= far) || said.includes(y.ym)); };
    function who(d) {
      const s = `${d.name || ''} ${d.memo || ''}`, t = key(s), word = t.replace(/\d+월?분?|월분?/g, ' ').split(/[^가-힣A-Za-z]+/).concat(s.split(/[^가-힣A-Za-z]+/)), has = (n) => (n.length > 2 ? t.includes(n) : word.includes(n));   // 두 글자 이름은 낱말이 똑같을 때만
      const l = list.map((p) => ({ id: p.id, own: p.own.some(has), kin: p.kin.some(has) })).filter((p) => p.own || p.kin), tier = [l.filter((p) => p.own && p.kin), l.filter((p) => p.own), l.filter((p) => p.kin)].filter((x) => x.length);
      if (!tier.length) return []; if (tier[0].every((p) => p.own && p.kin)) tier.length = 1;
      return (tier.map((x) => x.filter((p) => near(p.id, d))).find((x) => x.length) || tier[0]).map((p) => p.id);
    }
    return deps.slice().sort((a, b) => String(a.date).localeCompare(String(b.date))).map((d) => {
      const base = { dep: d, clientId: d.clientId || '', parts: [], why: '', skip: '', wait: '' };
      if (d.hold || d.out) return base;
      if (!d.clientId && NEVER.test(key(d.name))) return Object.assign(base, { skip: skipOf(d.name, '', []) });
      let ids = d.clientId ? [d.clientId].concat(d.also || []) : who(d), why = 'name';
      if (!ids.length && alias[key(d.name)]) { ids = [alias[key(d.name)]]; why = 'alias'; }
      if (!ids.length) { const skip = skipOf(d.name, opt.org, opt.more); return skip ? Object.assign(base, { skip }) : base; }
      const parts = among(ids, d) || [], first = parts.length ? parts[0].id : ids[0], also = parts.length ? Array.from(new Set(parts.map((p) => p.id))).filter((id) => id !== first) : ids.filter((id) => id !== first);
      return Object.assign(base, { clientId: first, why, parts, wait: parts.length ? '' : waitOf(d) }, also.length ? { also } : {});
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
  /* 이름이 같은 분을 가려 보는 이름표 '수급자-보호자'. 그래도 같으면 태어난 해나 인정번호 뒤 네 자리를 붙인다
     → {label: 모든 분의 이름표, name: 같은 이름이 있을 때만 이름표이고 아니면 이름, same(id): 이름이 같은 분들(자기 포함), any(이름): 수급자나 보호자가 그 이름인 분들} */
  function tags(clients) {
    const by = {}, label = {}, name = {}, n = {}, of = {}, any = {}; (clients || []).forEach((c) => { const k = key(c.name); of[c.id] = k; (by[k] = by[k] || []).push(c); new Set([c.name, c.guardian].concat((c.contacts || []).map((x) => x && x.name)).map(key)).forEach((x) => { if (x.length > 1) (any[x] = any[x] || []).push(c.id); }); const g = c.guardian || ((c.contacts || []).find((x) => x && x.name) || {}).name || ''; label[c.id] = `${c.name}-${g || '보호자 없음'}`; n[label[c.id]] = (n[label[c.id]] || 0) + 1; });
    (clients || []).forEach((c) => { if (n[label[c.id]] > 1) { const same = by[of[c.id]].filter((x) => x !== c), y = String(c.birth || '').slice(0, 4), t = String(c.no || '').replace(/\D/g, '').slice(0, 10).slice(-4); label[c.id] += y && !same.some((x) => String(x.birth || '').slice(0, 4) === y) ? ` (${y.slice(2)}년생)` : t ? ` (인정번호 끝 ${t})` : y ? ` (${y.slice(2)}년생)` : ''; } name[c.id] = by[of[c.id]].length > 1 ? label[c.id] : c.name; });
    return { label, name, same: (id) => (by[of[id]] || []).map((c) => c.id), find: (t) => (by[key(t)] || []).map((c) => c.id), any: (t) => any[key(t)] || [] };
  }
  const sameDep = (a, b) => a.date === b.date && a.amount === b.amount && String(a.name || '') === String(b.name || '');
  const receiptOk = (no) => /^\d{9}$/.test(String(no || '').trim());

  LTC.copay = { tags, split, monthIn, monthsIn, payMonth, forced, parseDeposits, match, matchAll, skipOf, fresh, repair, SKIP, statusOf, dateOf, money, sameDep, receiptOk, flat };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
