/* 케어포에서 옮긴 입금내역을 확인한다: 통장에 실제로 들어온 돈과 견주고, 통장에 없는 것은 급여대장의 '가족요양 본인부담금' 공제와 견준다.
   여기서는 맞는지 견주기만 하고 저장하지 않는다. 사람은 이름으로만 맞추고, 금액이 같다는 것만으로 사람을 정하지 않는다. 화면과 무관한 순수 함수만 둔다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  const flat = (s) => String(s == null ? '' : s).replace(/\s/g, ''), money = (v) => { const n = Number(String(v == null ? '' : v).replace(/[^\d.-]/g, '')); return Number.isFinite(n) ? Math.round(n) : 0; };
  const back = (ym, n) => { const i = Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5, 7)) - 1 - n; return `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`; };
  const DED = '가족요양본인부담금';

  /* 입금내역 표의 모든 줄. 수급자 이름은 첫 줄에만 있어서 아래 줄로 이어 쓴다
     → [{key, name, date, payer, how, note, why 조정사유, by 처리자, amount 입금액, adj 조정액, use 청구조정액, pre 선납적용액}] */
  function read(rows) {
    const at = rows.findIndex((r) => { const h = (r || []).map(flat); return h.includes('수급자명') && h.includes('입금일자') && h.some((c) => c.startsWith('입금액')); }); if (at < 0) return [];
    const h = rows[at].map(flat), col = (w) => h.findIndex((c) => c === w || c.startsWith(w)), c = { name: col('수급자명'), date: col('입금일자'), payer: col('입금자명'), how: col('입금방법'), note: col('입금비고'), why: col('조정사유'), by: col('처리자'), amount: col('입금액'), adj: h.indexOf('조정액'), use: col('청구조정액'), pre: col('선납적용액') };
    const n = {}; let name = '';
    return rows.slice(at + 1).map((r) => {
      const t = (k) => (c[k] < 0 ? '' : String((r || [])[c[k]] == null ? '' : r[c[k]]).trim()), d = /^(\d{4})[.-](\d{1,2})[.-](\d{1,2})/.exec(t('date')); if (t('name') && !/합계|총계/.test(t('name'))) name = t('name'); if (!d || !name) return null;
      const date = `${d[1]}-${d[2].padStart(2, '0')}-${d[3].padStart(2, '0')}`, amount = money(t('amount')), k = `${date}|${flat(name)}|${flat(t('payer'))}|${amount}`; n[k] = (n[k] || 0) + 1;
      const o = { key: n[k] > 1 ? `${k}|${n[k]}` : k, name, date, payer: t('payer'), how: t('how'), note: t('note'), why: t('why'), by: t('by'), amount }; ['adj', 'use', 'pre'].forEach((x) => { const v = money(t(x)); if (v) o[x] = v; }); ['note', 'why', 'by'].forEach((x) => { if (!o[x]) delete o[x]; }); return o;
    }).filter((x) => x && x.amount);
  }

  /* 이름으로 수급자를 찾는다. 이름이 같은 분이 여럿이면 입금한 분이 보호자인 분, 다음은 그 무렵 청구한 분이 한 명일 때만 그분으로 본다. active(id, ym): 그달에 청구했는가 → Map(줄 → 수급자) */
  function people(rows, clients, active) {
    const by = new Map(), out = new Map(); (clients || []).forEach((x) => { const k = flat(x.name); if (k) by.set(k, (by.get(k) || []).concat(x)); });
    rows.forEach((r) => { const same = by.get(flat(r.name)) || [], payer = flat(r.payer), kin = same.length > 1 && payer.length > 1 ? same.filter((x) => [x.guardian].concat((x.contacts || []).map((y) => y && y.name)).some((y) => flat(y) === payer)) : [], on = kin.length === 1 ? kin : same.length > 1 ? same.filter((x) => [1, 0, 2].some((i) => active(x.id, back(r.date.slice(0, 7), i)))) : same; if (on.length === 1) out.set(r, on[0].id); }); return out;
  }
  /* 이미 저장한 입금은 뺀다: 여기서 저장한 것(cf), 또는 같은 분·같은 금액·입금일이 사흘 안. pays [{clientId, date, amount, cf}] · who Map(줄 → 수급자) */
  function fresh(rows, pays, who) {
    const cf = new Set(pays.map((p) => p.cf).filter(Boolean)), by = {}; pays.forEach((p) => { if (!p.cf) { const k = `${p.clientId}|${p.amount}`; (by[k] = by[k] || []).push(Date.parse(p.date)); } });
    return rows.filter((r) => { if (cf.has(r.key)) return false; const l = by[`${who.get(r)}|${r.amount}`], i = l ? l.findIndex((t) => Math.abs(t - Date.parse(r.date)) <= 3 * 864e5) : -1; if (i < 0) return true; l.splice(i, 1); return false; });
  }

  /* 통장 입금 하나에 케어포 줄을 붙인다: 같은 날(없으면 앞뒤 사흘) 입금한 분 이름이 같고 금액이 같은 것, 또는 그날 같은 이름으로 나눠 적은 여러 줄의 합이 같은 것
     deps [{id, date, amount, name, memo}] → { of: Map(입금 번호 → [케어포 줄]), rest: 통장에 없는 케어포 줄 } */
  function link(deps, cf) {
    const by = new Map(), used = new Set(), of = new Map(), day = (d, i) => new Date(Date.parse(d) + i * 864e5).toISOString().slice(0, 10); cf.forEach((x) => { const l = by.get(x.date); if (l) l.push(x); else by.set(x.date, [x]); });
    const same = (x, d) => { const p = flat(x.payer), n = flat(d.name), all = n + flat(d.memo); return p.length > 1 && (n === p || all.includes(p) || (n.length > 1 && p.includes(n))); };
    [[0], [1, -1, 2, -2, 3, -3]].forEach((days) => deps.slice().sort((a, b) => String(a.date).localeCompare(String(b.date))).forEach((d) => { if (of.has(d.id) || !d.date) return;
      for (const i of days) { const l = (by.get(i ? day(d.date, i) : d.date) || []).filter((x) => !used.has(x) && same(x, d)); if (!l.length) continue; const one = l.find((x) => x.amount === d.amount), hit = one ? [one] : l.length > 1 && l.reduce((a, x) => a + x.amount, 0) === d.amount ? l : null; if (hit) { hit.forEach((x) => used.add(x)); of.set(d.id, hit); return; } } }));
    return { of, rest: cf.filter((x) => !used.has(x)) };
  }

  /* 통장에 없는 줄: 그분을 가족요양으로 돌보는 직원의 급여에서 같은 돈을 뗐으면 '급여에서 공제'로 본다. 한 직원이 두 분을 돌보면 두 분 몫의 합과 견준다
     wage {연월: 급여대장 줄} · kin Map(수급자 → 가족인 직원들) → Map(줄 → {sid, ym, ded: 뗀 돈, ok}) */
  function wages(rest, wage, kin, who, pays) {
    const out = new Map(), ded = {}; Object.entries(wage || {}).forEach(([ym, l]) => l.forEach((x) => { const v = (x.ded || {})[DED]; if (x.id && v) ded[`${x.id}|${ym}`] = v; }));
    (pays || []).forEach((p) => { if (p.sid && p.wym) delete ded[`${p.sid}|${p.wym}`]; });   // 이미 저장한 입금의 근거로 쓴 공제는 다시 쓰지 않는다
    const g = new Map(); rest.forEach((x) => { const cid = who.get(x); if (!cid) return; (kin.get(cid) || []).forEach((sid) => { const k = `${sid}|${x.date.slice(0, 7)}`; g.set(k, (g.get(k) || []).concat(x)); }); });
    [1, 0, 2].forEach((n) => g.forEach((l, k) => { const [sid, at] = k.split('|'), ym = back(at, n), v = ded[`${sid}|${ym}`]; if (!v) return; const open = l.filter((x) => !(out.get(x) || {}).ok); if (!open.length) return;
      const one = open.find((x) => x.amount === v), hit = one ? [one] : open.reduce((a, x) => a + x.amount, 0) === v ? open : null; if (hit) { hit.forEach((x) => out.set(x, { sid, ym, ded: v, ok: true })); delete ded[`${sid}|${ym}`]; } else if (n === 1) open.forEach((x) => { if (!out.has(x)) out.set(x, { sid, ym, ded: v, ok: false }); }); }));
    return out;
  }
  /* 가족요양으로 방문한 짝: 방문 일정에 '가족'으로 적힌 것 → Map(수급자 → 직원들) */
  function kinOf(lists) { const m = new Map(); lists.forEach((l) => (l || []).forEach((p) => { if (!p.kin && p.service !== 'family') return; const s = m.get(p.clientId) || new Set(); [p.staffId, p.staffId2].filter(Boolean).forEach((x) => s.add(x)); m.set(p.clientId, s); })); return m; }

  /* 한꺼번에 견준다. o {rows, deps, wage, kin, clients, bills [{id, ym, left}], active, pays}
     → [{id, r, cid, src: bank 통장과 같음 · wage 급여에서 공제 · none 근거 없음, dep, w, picks: [{ym, amount}]}]. 달은 남은 돈이 입금액과 똑같을 때만 미리 정한다 */
  function build(o) {
    const who = people(o.rows, o.clients, o.active), rows = fresh(o.rows, o.pays || [], who), { of, rest } = link(o.deps, rows), w = wages(rest, o.wage, o.kin, who, o.pays), dep = new Map(), deps = new Map(o.deps.map((d) => [d.id, d])); of.forEach((l, id) => l.forEach((x) => dep.set(x, deps.get(id))));
    const left = {}, bills = o.bills.map((b) => (left[`${b.id}|${b.ym}`] = Object.assign({}, b)));
    const out = rows.map((r) => { const x = { id: r.key, r, cid: who.get(r) || '', src: dep.has(r) ? 'bank' : (w.get(r) || {}).ok ? 'wage' : 'none', dep: dep.get(r) || null, w: w.get(r) || null, picks: [] }; if (x.src === 'wage') { const b = left[`${x.cid}|${x.w.ym}`]; if (b && b.left === r.amount) { b.left = 0; x.picks = [{ ym: x.w.ym, amount: r.amount }]; } } return x; });
    const at = new Map(out.map((x) => [x.id, x])), ask = out.filter((x) => x.cid && x.src !== 'none' && !x.picks.length).map((x) => ({ id: x.id, date: x.r.date, amount: x.r.amount, name: x.r.payer, memo: (x.dep || {}).memo, clientId: x.cid, sure: true }));
    LTC.copay.matchAll(ask, [], bills).forEach((m) => { at.get(m.dep.id).picks = m.parts.map((p) => ({ ym: p.ym, amount: p.amount })); });
    return out;
  }

  LTC.payproof = { read, people, fresh, link, wages, kinOf, build, back, DED };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
