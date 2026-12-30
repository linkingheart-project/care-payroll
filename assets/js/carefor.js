/* 케어포 자료 옮겨 오기: 케어포에서 받은 '수급자 목록'과 '직원목록' 엑셀을 읽어 수급자·직원으로 바꾼다.
   기본 항목은 일괄 추가 규칙(clientImport, staffImport)을 그대로 쓰고, 케어포에만 있는 칸(인정기간, 보호자, 급여개시일, 건강검진일 등)을 더한다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  const flat = (s) => String(s == null ? '' : s).replace(/\([^)]*\)|\[[^\]]*\]/g, '').replace(/[\s·.,*:_/~-]/g, '');
  const NOTE = '케어포에서 옮김';

  // 어떤 파일인지 제목 줄로 가린다
  function kindOf(rows) {
    for (const r of rows.slice(0, 15)) {
      const h = (r || []).map(flat);
      if (h.includes('수급자명') && h.includes('인정등급')) return 'clients';
      if (h.includes('직원성명') && h.includes('담당직종')) return 'staff';
    }
    return null;
  }
  // 케어포는 빈 칸을 '-'로 적는다
  const tidy = (rows) => rows.map((r) => (r || []).map((c) => (/^\s*-\s*$/.test(String(c == null ? '' : c)) ? '' : c)));
  const day = (text) => (text === '' || text == null ? '' : LTC.staffImport.parseDate(String(text), 'day') || '');
  // '2026-01-01 ~ 2027-12-31' → [시작, 끝]
  const periodOf = (text) => { const p = String(text || '').split(/~|부터/).map((x) => day(x.replace(/까지/, '').trim())); return [p[0] || '', p[1] || '']; };
  const cols = (head, names) => { const h = (head || []).map(flat), at = {}; Object.entries(names).forEach(([k, list]) => { at[k] = list.map((n) => h.indexOf(n)).find((i) => i >= 0); }); return (r, k) => (at[k] === undefined ? '' : String(r[at[k]] == null ? '' : r[at[k]]).trim()); };
  const only = (mapping, keep) => mapping.map((m) => (keep.includes(m) ? m : ''));

  /* 수급자 목록 → [{line, name, client(기본 항목), extra(더하는 항목), flow, active, old, notes, given}] */
  function readClients(raw, existing, staff) {
    const rows = tidy(raw), I = LTC.clientImport, d = I.detect(rows);
    if (d.header < 0) return [];
    const get = cols(rows[d.header], { status: ['수급현황'], birth: ['생년월일'], tel: ['연락처'], addr: ['주소'], cert: ['인정기간'], start: ['급여개시일'], end: ['계약해지일'], guardian: ['보호자명'], rel: ['관계'], gtel: ['휴대폰', '전화번호'], gtel2: ['전화번호'], sex: ['성별'], bday: ['생신일'], keeper: ['담당사회복지사'], kinds: ['급여구분'], sick: ['주요질환'], memo: ['수급자비고'], gmemo: ['보호자비고'], bill: ['청구서수신'], mail: ['이메일'], billTo: ['청구지주소'], zip: ['우편번호'], no: ['인정번호'], grade: ['인정등급'], rate: ['본인부담률'] }), raws = (d.header < 0 ? [] : raw), year = Number((/(20\d{2})\s*년/.exec(raws.slice(0, d.header).flat().join(' ')) || [])[1]) || 0, who = staff || (LTC.store ? LTC.store.data.staff : []) || [];
    return I.build({ rows, header: d.header, mapping: only(d.mapping, ['name', 'tail', 'grade', 'copay']), defaults: {}, existing }).map((it) => {
      const r = rows[it.line - 1], [certFrom, certTo] = periodOf(get(r, 'cert')), status = get(r, 'status'), end = day(get(r, 'end')), start = day(get(r, 'start'));
      const extra = { birth: day(get(r, 'birth')), tel: LTC.phone ? LTC.phone(get(r, 'tel')) : get(r, 'tel'), addr: get(r, 'addr'), certFrom, certTo, guardian: get(r, 'guardian'), guardianRel: (LTC.clientFlow && LTC.clientFlow.relOf(get(r, 'rel'))) || get(r, 'rel'), guardianTel: LTC.phone ? LTC.phone(get(r, 'gtel')) : get(r, 'gtel') };
      const flow = {}; if (start) flow.service = { date: start, memo: NOTE }; if (end) flow.end = { date: end, memo: NOTE };
      const tel = (v) => (LTC.phone ? LTC.phone(v) : v), bd = /^([\d.\-/ ]+)\s*[(（]?\s*([음양])?/.exec(get(r, 'bday')) || [], k0 = get(r, 'keeper').replace(/\s/g, ''), mine = who.filter((s) => k0 && String(s.name || '').replace(/\s/g, '') === k0), two = tel(get(r, 'gtel2'));
      Object.assign(extra, { sex: get(r, 'sex').slice(0, 1), bday: day((bd[1] || '').trim()), lunar: bd[2] === '음' ? '음력' : bd[2] === '양' ? '양력' : '', keeper: mine.length === 1 ? mine[0].id : '', keeperName: get(r, 'keeper'), sick: get(r, 'sick'), memo: get(r, 'memo'), guardianMemo: get(r, 'gmemo'), guardianTel2: two && two !== extra.guardianTel ? two : '', guardianMail: get(r, 'mail'), billWay: get(r, 'bill'), billTo: get(r, 'billTo'), billZip: get(r, 'zip') });
      const more = { certs: certFrom && it.client.grade ? [{ from: certFrom, to: certTo, grade: it.client.grade, no: I.noOf ? I.noOf(get(r, 'no')) : '', src: '케어포 수급자 목록' }] : [], copayCf: it.client.copay && year ? [{ year, kind: it.client.copay }] : [] };
      return { year, more, line: it.line, name: it.client.name, item: it, extra, flow, active: !end && !/종결|해지|종료|사망|중단/.test(status), old: it.old || '', notes: it.problems.concat(it.notes) };
    });
  }

  function readStaff(raw, existing, ctx) {
    const rows = tidy(raw), I = LTC.staffImport, d = I.detect(rows);
    if (d.header < 0) return [];
    const get = cols(rows[d.header], { status: ['근무현황', '현황'], health: ['건강검진일', '건강검진'], sex: ['성별'], tel2: ['전화번호'], mail: ['이메일'], term: ['계약기간'], lic: ['자격증'], memo: ['비고'], np1: ['국민연금가입'], np2: ['국민연금상실'], hi1: ['건강보험가입'], hi2: ['건강보험상실'], ei1: ['고용보험가입'], ei2: ['고용보험상실'], wc1: ['산재보험가입'], wc2: ['산재보험상실'] });
    return I.build(Object.assign({ rows, header: d.header, mapping: only(d.mapping, ['name', 'job', 'join', 'leave', 'birth', 'slipPhone', 'address']), defaults: {}, existing }, ctx)).map((it) => {
      const r = rows[it.line - 1], health = day(get(r, 'health')), status = get(r, 'status');
      const flow = {}; if (health) flow.health = { date: health, memo: NOTE };
      const lic = /^([^(（]*)[(（]([^/]*)\/([^)）]*)/.exec(String(get(r, 'lic')).replace(/\n/g, ' ')) || [], [t1, t2] = periodOf(get(r, 'term')), insAt = {}; ['np', 'hi', 'ei', 'wc'].forEach((k) => { const a = day(get(r, `${k}1`)), b = day(get(r, `${k}2`)); if (a || b) insAt[k] = [a, b]; });
      const extra = { sex: get(r, 'sex').slice(0, 1), tel2: LTC.phone ? LTC.phone(get(r, 'tel2')) : get(r, 'tel2'), mail: get(r, 'mail'), lic: (lic[1] || get(r, 'lic')).trim(), licDate: day((lic[2] || '').trim()), licNo: (lic[3] || '').trim(), memo: get(r, 'memo'), termAt: t1 ? [t1, t2] : '', insAt: Object.keys(insAt).length ? insAt : '' };
      return { line: it.line, name: it.staff.name, item: it, extra, flow, active: !it.staff.leave && !/퇴사|퇴직|종료/.test(status), old: it.old || '', notes: (it.problems || []).concat(it.notes || []).filter((t) => !/시급이 비어/.test(t)) };
    });
  }

  // 이미 있는 사람에게 더할 때: over가 아니면 비어 있는 칸만 채운다
  function fill(old, extra, flow, over) {
    const next = Object.assign({}, old);
    Object.keys(extra).forEach((k) => { if (extra[k] && (over || !next[k])) next[k] = extra[k]; });
    if (Object.keys(flow).length) { next.flow = Object.assign({}, old.flow); Object.keys(flow).forEach((k) => { if (over || !next.flow[k]) next.flow[k] = flow[k]; }); }
    return next;
  }
  // over가 아니면 이미 값이 있는 기본 항목은 건드리지 않는다
  const givenFor = (old, given, over) => (over ? given : new Set([...given].filter((k) => !old[k])));

  /* 해마다 받은 수급자 목록 여러 개를 한 사람에 한 줄로 합친다. 값은 가장 늦은 해의 것, 빈 칸은 앞 해의 것으로 채우고, 인정기간과 부담률은 해마다 모두 모은다 */
  function joinClients(lists) {
    const by = new Map(); lists.slice().sort((a, b) => (((a[0] || {}).year || 0) - ((b[0] || {}).year || 0))).forEach((l) => l.forEach((x) => {
      const k = x.item.client.no || `${x.name}|${x.extra.birth}`, o = by.get(k); if (!o) { by.set(k, x); return; }
      const extra = Object.assign({}, x.extra); Object.keys(o.extra).forEach((f) => { if (!extra[f]) extra[f] = o.extra[f]; }); const cl = Object.assign({}, x.item.client); ['grade', 'copay', 'no', 'tail'].forEach((f) => { if (!cl[f]) cl[f] = o.item.client[f]; });
      by.set(k, Object.assign({}, x, { extra, flow: Object.assign({}, x.flow, o.flow.service && x.flow.service && o.flow.service.date < x.flow.service.date ? { service: o.flow.service } : {}), item: Object.assign({}, x.item, { client: cl, given: new Set([...o.item.given, ...x.item.given]) }), more: { certs: o.more.certs.concat(x.more.certs), copayCf: o.more.copayCf.concat(x.more.copayCf) } }));
    })); return [...by.values()];
  }
  /* 인정기간·해마다의 부담률을 이력에 넣는다 */
  function keepTerms(c, more, today) {
    const T = LTC.terms; if (!T || !more) return; const one = (l) => [...new Map(l.map((x) => [JSON.stringify(x), x])).values()], have = T.list(c, 'grade'), fresh = one(more.certs || []).filter((t) => !have.some((x) => x.from === t.from && T.rank(x.src) > T.rank(t.src)));
    if (fresh.length) T.add(c, 'grade', fresh, today); if ((more.copayCf || []).length) c.copayCf = one((c.copayCf || []).concat(more.copayCf)).sort((a, b) => a.year - b.year);
  }
  function applyClients(clients, list, newId, over) {
    const I = LTC.clientImport, today = new Date().toISOString().slice(0, 10); let out = clients.slice(), add = 0, fix = 0;
    list.forEach((x) => {
      const old = out.find((c) => c.id === x.old);
      if (old) { const it = Object.assign({}, x.item, { given: givenFor(old, x.item.given, over) }); const was = LTC.terms && Array.isArray(old.certs) ? { certFrom: old.certFrom, certTo: old.certTo } : null, next = fill(I.merge(old, it), was ? Object.assign({}, x.extra, { certFrom: '', certTo: '' }) : x.extra, x.flow, over); keepTerms(next, x.more, today); out = out.map((c) => (c === old ? next : c)); fix += 1; }
      else { const next = fill(I.create(x.item, newId), x.extra, x.flow, true); keepTerms(next, x.more, today); out.push(next); add += 1; }
    });
    return { list: out, add, fix };
  }
  function applyStaff(staff, list, newId, over, ym) {
    const I = LTC.staffImport, fy = LTC.fiscalYear(ym); let out = staff.slice(), add = 0, fix = 0;
    list.forEach((x) => {
      const old = out.find((s) => s.id === x.old);
      if (old) { const it = Object.assign({}, x.item, { given: givenFor(old, x.item.given, over), templates: [] }); out = out.map((s) => (s === old ? fill(I.merge(old, it, newId, ym, fy.from, fy.to), x.extra, x.flow, over) : s)); fix += 1; }
      else { out.push(fill(I.create(x.item, newId, fy.from, fy.to), x.extra, x.flow, true)); add += 1; }
    });
    return { list: out, add, fix };
  }

  /* 담당 사회복지사 이름을 직원과 잇는다(같은 이름이 한 명일 때만) */
  function linkKeepers(d) { (d.clients || []).forEach((c) => { if (c.keeper || !c.keeperName) return; const k = c.keeperName.replace(/\s/g, ''), l = (d.staff || []).filter((s) => String(s.name || '').replace(/\s/g, '') === k); if (l.length === 1) c.keeper = l[0].id; }); }
  LTC.carefor = { linkKeepers, joinClients, kindOf, tidy, periodOf, readClients, readStaff, applyClients, applyStaff, fill, NOTE };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
