/* 케어포 자료 옮겨 오기 2: 기록 현황(상담일지·업무수행일지·기초평가·직원 상담), 본인부담금 입금내역, 급여대장(4대보험 가입·급여 계좌).
   화면과 무관한 순수 함수만 둔다. 현황 파일에는 한 날짜만 있어서 기록 내용은 비워 둔다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  const NOTE = '케어포에서 옮김 (내용은 케어포 원본)';
  const flat = (s) => String(s == null ? '' : s).replace(/\s/g, '');
  const p2 = (n) => String(n).padStart(2, '0');
  const okDay = (y, m, d) => (m >= 1 && m <= 12 && d >= 1 && d <= 31 ? `${y}-${p2(m)}-${p2(d)}` : '');
  const datesAll = (v) => { const out = []; String(v == null ? '' : v).replace(/(\d{4})[.-](\d{1,2})[.-](\d{1,2})/g, (_, y, m, d) => { const x = okDay(y, Number(m), Number(d)); if (x) out.push(x); return ''; }); return out; };
  const datesIn = datesAll;
  const money = (v) => { const n = Number(String(v == null ? '' : v).replace(/[^\d.-]/g, '')); return Number.isFinite(n) ? Math.round(n) : 0; };
  const titleOf = (rows) => rows.slice(0, 4).map((r) => flat((r || []).join(''))).join('|');
  const headAt = (rows, must) => rows.slice(0, 15).findIndex((r) => { const h = (r || []).map(flat); return must.every((m) => h.some((c) => c.startsWith(m))); });
  const isRow = (r) => /^\d+$/.test(flat((r || [])[0])) || /^\d+$/.test(flat((r || [])[1]));
  // 이름이 같은 사람이 한 명일 때만 맞춘다
  const finder = (people) => (name) => { const k = flat(name); const hit = (people || []).filter((p) => flat(p.name) === k); return k && hit.length === 1 ? hit[0].id : ''; };

  function kindOf(rows) {
    const t = titleOf(rows);
    if (/요양보호사상담일지현황/.test(t) && headAt(rows, ['상담대상자명']) >= 0) return 'talk';
    if (/상담일지현황/.test(t) && headAt(rows, ['수급자명', '복지사']) >= 0) return 'consult';
    if (/업무수행일지현황/.test(t) && headAt(rows, ['수급자명', '복지사']) >= 0) return 'duty';
    if (/기초평가현황/.test(t) && headAt(rows, ['수급자명', '기초평가']) >= 0) return 'assess';
    if (/본인부담금입금내역|본인부담금수납내역/.test(t) && headAt(rows, ['수급자명', '입금일자', '입금액']) >= 0) return 'pays';
    if (/급여대장/.test(t) && headAt(rows, ['직원명', '급여구분']) >= 0) return 'ledger';
    return null;
  }

  /* 기록 현황 → [{name, id(찾은 사람), recs: [{type, date, ...}]}] */
  function readNotes(kind, rows, clients, staff) {
    const findC = finder(clients), findS = finder(staff), out = [];
    const push = (name, id, recs) => { if (recs.length) out.push({ name: String(name).trim(), id, recs }); };
    if (kind === 'consult' || kind === 'duty') {
      const at = headAt(rows, ['수급자명', '복지사']), h = rows[at].map(flat), cn = h.indexOf('수급자명'), cw = h.indexOf('복지사');
      const months = h.map((c, i) => (/^\d{1,2}월$/.test(c) ? i : -1)).filter((i) => i >= 0);
      const year = (/(\d{4})년/.exec(titleOf(rows)) || [])[1] || '', datesIn = (v) => datesAll(v).filter((d) => !year || d.startsWith(year)); // 칸에 섞인 다른 해 날짜는 뺀다
      rows.slice(at + 1).filter(isRow).forEach((r) => {
        const name = r[cn], writer = findS(r[cw]), seen = new Set(), recs = [];
        months.forEach((i) => datesIn(r[i]).forEach((date) => { if (seen.has(date)) return; seen.add(date);
          recs.push(kind === 'consult' ? { type: 'consult', date, staffId: writer, kind: '방문상담(요양)', method: '방문', text: NOTE } : { type: 'duty', date, staffId: writer, kind: '방문요양', text: NOTE }); }));
        push(name, findC(name), recs);
      });
    } else if (kind === 'talk') {
      const at = headAt(rows, ['상담대상자명']), h = rows[at].map(flat), cn = h.indexOf('상담대상자명');
      const qs = h.map((c, i) => (/^\d분기$/.test(c) ? i : -1)).filter((i) => i >= 0);
      rows.slice(at + 1).filter(isRow).forEach((r) => {
        const seen = new Set(), recs = [];
        qs.forEach((i) => datesIn(r[i]).forEach((date) => { if (!seen.has(date)) { seen.add(date); recs.push({ type: 'talk', date, method: '대면', text: NOTE }); } }));
        push(r[cn], findS(r[cn]), recs);
      });
    } else if (kind === 'assess') {
      const at = headAt(rows, ['수급자명', '기초평가']), h = rows[at].map(flat), cn = h.findIndex((c) => c.startsWith('수급자명'));
      const year = (/(\d{4})년/.exec(titleOf(rows)) || [])[1] || '';
      const sub = (rows[at + 1] || []).map(flat), col = (word) => sub.findIndex((c) => c.startsWith(word));
      const next = (i) => { const rest = [col('낙상위험도'), col('욕창위험도'), col('인지기능'), col('욕구사정'), h.findIndex((c) => c.startsWith('급여제공계획'))].filter((x) => x > i); return rest.length ? Math.min(...rest) : i + 1; };
      const span = (word) => { const i = col(word); if (i < 0) return []; const out2 = []; for (let k = i; k < next(i); k += 1) out2.push(k); return out2; };
      const COLS = [['fall', span('낙상위험도')], ['sore', span('욕창위험도')], ['cog', span('인지기능')], ['need', span('욕구사정')]];
      const dayOf = (cell) => { const s = String(cell == null ? '' : cell); let m = /\((\d{2})\.(\d{1,2})\.(\d{1,2})\)/.exec(s); if (m) return okDay('20' + m[1], Number(m[2]), Number(m[3])); m = /\((\d{1,2})\.(\d{1,2})\)/.exec(s); return m && year ? okDay(year, Number(m[1]), Number(m[2])) : (datesIn(s)[0] || ''); };
      rows.slice(at + 2).filter(isRow).forEach((r) => {
        const raw = String(r[cn] == null ? '' : r[cn]), name = raw.replace(/\(.*$/, '').trim(), writer = findS((/\(([^)]*)\)/.exec(raw) || [])[1] || ''), recs = [];
        COLS.forEach(([type, cols]) => cols.forEach((i) => {
          const cell = String(r[i] == null ? '' : r[i]), date = dayOf(cell); if (!date) return;
          const rec = { type, date, staffId: writer, text: NOTE }, sc = /(\d+)\s*점/.exec(cell);
          if (sc && type !== 'need') rec.score = Number(sc[1]);
          if (type === 'cog') rec.result = ['치매진단', '저하의심', '정상'].find((x) => flat(cell).includes(x)) || '정상';
          if (!recs.some((x) => x.type === type && x.date === date)) recs.push(rec);
        }));
        push(name, findC(name), recs);
      });
    }
    return out;
  }
  /* 기록 넣기. 같은 사람·종류·날짜가 이미 있으면 건너뛴다 → {list, add, dup, miss(이름을 못 찾은 사람)} */
  function applyNotes(list, items, newId) {
    let out = (list || []).slice(), add = 0, dup = 0; const miss = [];
    items.forEach((it) => {
      if (!it.id) { miss.push(it.name); return; }
      it.recs.forEach((r) => {
        if (out.some((x) => x.clientId === it.id && x.type === r.type && x.date === r.date)) { dup += 1; return; }
        const got = LTC.notes.put(out, Object.assign({ clientId: it.id }, r), newId);
        if (got) { out = got.list; add += 1; }
      });
    });
    return { list: out, add, dup, miss };
  }

  /* 급여대장 → [{name, id, ins: {np, hi, ei, wc}, bank, account}] 급여가 없는 줄은 뺀다 */
  function readLedger(rows, staff) {
    const at = headAt(rows, ['직원명', '급여구분']), h = rows[at].map(flat), s1 = (rows[at + 1] || []).map(flat), find = finder(staff);
    const who = wageWho(staff), cbd = h.indexOf('생년월일'), cn = h.indexOf('직원명'), ded = h.indexOf('공제'), org = h.indexOf('기관부담금'), cb = h.indexOf('은행명'), ca = h.indexOf('계좌번호'), total = s1.indexOf('소득합계');
    const after = (from, word) => (from < 0 ? -1 : s1.findIndex((c, i) => i >= from && c === word));
    const np = after(ded, '국민연금'), hi = after(ded, '건강보험'), ei = after(ded, '고용보험'), wc = after(org, '산재보험');
    if (cn < 0 || np < 0 || hi < 0 || ei < 0) return [];
    return rows.slice(at + 2).filter(isRow).filter((r) => total < 0 || money(r[total]) > 0).map((r) => { const name = String(r[cn] == null ? '' : r[cn]).trim();
      return { name, id: (cbd >= 0 && who({ n: name, b: datesAll(r[cbd])[0] || '' })) || find(name), ins: { np: money(r[np]) > 0, hi: money(r[hi]) > 0, ei: money(r[ei]) > 0, wc: wc < 0 ? true : money(r[wc]) > 0 },
        bank: cb >= 0 && LTC.bankCode ? LTC.bankCode(r[cb]) || '' : '', account: ca >= 0 && LTC.accountOf ? LTC.accountOf(r[ca]) || '' : '' }; }).filter((x) => x.name);
  }
  /* 직원에게 4대보험 가입 여부와 계좌를 넣는다. 계좌는 over가 아니면 빈 칸만 */
  function applyLedger(staff, items, over) {
    let fix = 0; const miss = [];
    const list = (staff || []).map((s) => {
      const it = items.find((x) => x.id === s.id); if (!it) return s;
      const old = s.ins || {}, next = Object.assign({}, s);
      next.ins = Object.assign({}, old, { np: it.ins.np, hi: it.ins.hi, ei: it.ins.ei ? (old.ei && old.ei !== 'none' ? old.ei : 'full') : 'none', wc: it.ins.wc, set: true });
      if (it.bank && (over || !s.bank)) next.bank = it.bank;
      if (it.account && (over || !s.account)) next.account = it.account;
      fix += 1; return next;
    });
    items.forEach((x) => { if (!x.id && !miss.includes(x.name)) miss.push(x.name); });
    return { list, fix, miss };
  }

  /* 급여대장의 모든 칸을 읽는다(달마다 칸이 다르다). 제목이 세 줄이라 맨 아래 있는 이름을 쓰고, 묶음(급여·공제·기관부담금·서비스별)으로 나눈다
     → { ym, rows: [{ n 이름, b 생년월일, j 입사일, job, k 급여구분, h 근로시간, d 근로일수, pay {항목: 금액}, ded, org, svc, sum 소득합계, cut 공제합계, net 실수령액, bank, account }], off: 합계 줄과 다른 칸 } */
  function readWages(rows) {
    const at = headAt(rows, ['직원명', '급여구분']); if (at < 0) return null; const t = titleOf(rows), m = /(20\d{2})년(\d{1,2})월/.exec(t); if (!m) return null; const ym = `${m[1]}-${p2(m[2])}`;
    const h = [0, 1, 2].map((i) => (isRow(rows[at + i]) ? [] : (rows[at + i] || []).map(flat))), w = Math.max(...h.map((x) => x.length)); let g = ''; const cols = [];
    for (let i = 0; i < w; i += 1) { if (h[0][i]) g = h[0][i]; cols.push([g, h[2][i] || h[1][i] || h[0][i] || '']); }
    const col = (n) => h[0].findIndex((c) => c === n || c.startsWith(n)), GR = { 급여: 'pay', 공제: 'ded', 기관부담금: 'org', 서비스별직원급여: 'svc' }, SUM = { 소득합계: 'sum', 공제합계: 'cut' }, last = rows.slice(at + 1).reverse().find((r) => (r || []).some((c) => flat(c) === '합계' || flat(c) === '총계')) || null;
    const day = (v) => datesAll(String(v == null ? '' : v))[0] || '', txt = (r, n) => (col(n) < 0 ? '' : String(r[col(n)] == null ? '' : r[col(n)]).trim()), num = (v) => { const x = Number(String(v == null ? '' : v).replace(/[^\d.-]/g, '')); return Number.isFinite(x) ? x : 0; };
    const list = rows.slice(at + 1).filter(isRow).map((r) => { const o = { n: txt(r, '직원명'), b: day(txt(r, '생년월일')), j: day(txt(r, '입사일')), job: txt(r, '직책'), k: txt(r, '급여구분'), h: num(txt(r, '근로시간')), d: num(txt(r, '근로일수')), pay: {}, ded: {}, org: {}, svc: {}, sum: 0, cut: 0, net: money(r[col('실수령액')]) };
      cols.forEach(([grp, label], i) => { const k = GR[grp]; if (!k || !label) return; const v = money(r[i]); if (SUM[label]) { o[SUM[label]] = v; return; } if (v) o[k][label] = (o[k][label] || 0) + v; });
      if (col('은행명') >= 0 && LTC.bankCode) o.bank = LTC.bankCode(r[col('은행명')]) || ''; if (col('계좌번호') >= 0 && LTC.accountOf) o.account = LTC.accountOf(r[col('계좌번호')]) || ''; return o; }).filter((x) => x.n);
    const tot = (f) => list.reduce((a, x) => a + f(x), 0), off = []; if (last) cols.forEach(([grp, label], i) => { const k = GR[grp]; if (!k && label !== '실수령액') return; const want = money(last[i]), got = label === '실수령액' ? tot((x) => x.net) : SUM[label] ? tot((x) => x[SUM[label]]) : tot((x) => x[k][label] || 0); if (want !== got) off.push([label, want, got]); });
    return { ym, rows: list, off, checked: !!last };
  }

  /* 급여대장의 사람을 직원과 맞춘다: 이름과 생년월(일)이 같은 한 명, 생일이 적혀 있지 않은 직원이면 이름이 같은 한 명 */
  function wageWho(staff) {
    const by = new Map(); (staff || []).forEach((s) => { const k = flat(s.name); if (k) by.set(k, (by.get(k) || []).concat(s)); });
    return (x) => { const l = by.get(flat(x.n)) || [], b = l.filter((s) => s.birth && x.b && s.birth === x.b.slice(0, 7) && (!s.birthDay || Number(s.birthDay) === Number(x.b.slice(8)))), y = b.length ? b : l.filter((s) => !s.birth || !x.b); return y.length === 1 ? y[0].id : ''; };
  }
  /* 달마다의 합계(표 위에 바로 보일 것) */
  const wageSum = (rows) => ({ sum: rows.reduce((a, x) => a + x.sum, 0), cut: rows.reduce((a, x) => a + x.cut, 0), net: rows.reduce((a, x) => a + x.net, 0), h: Math.round(rows.reduce((a, x) => a + x.h, 0) * 10) / 10, org: rows.reduce((a, x) => a + Object.values(x.org).reduce((b, v) => b + v, 0), 0) });

  LTC.careforMore = { wageWho, wageSum, readWages, kindOf, readNotes, applyNotes, readLedger, applyLedger, NOTE };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
