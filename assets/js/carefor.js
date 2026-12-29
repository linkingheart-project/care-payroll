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
  function readClients(raw, existing) {
    const rows = tidy(raw), I = LTC.clientImport, d = I.detect(rows);
    if (d.header < 0) return [];
    const get = cols(rows[d.header], { status: ['수급현황'], birth: ['생년월일'], tel: ['연락처'], addr: ['주소'], cert: ['인정기간'], start: ['급여개시일'], end: ['계약해지일'], guardian: ['보호자명'], rel: ['관계'], gtel: ['휴대폰', '전화번호'] });
    return I.build({ rows, header: d.header, mapping: only(d.mapping, ['name', 'tail', 'grade', 'copay']), defaults: {}, existing }).map((it) => {
      const r = rows[it.line - 1], [certFrom, certTo] = periodOf(get(r, 'cert')), status = get(r, 'status'), end = day(get(r, 'end')), start = day(get(r, 'start'));
      const extra = { birth: day(get(r, 'birth')), tel: LTC.phone ? LTC.phone(get(r, 'tel')) : get(r, 'tel'), addr: get(r, 'addr'), certFrom, certTo, guardian: get(r, 'guardian'), guardianRel: (LTC.clientFlow && LTC.clientFlow.relOf(get(r, 'rel'))) || get(r, 'rel'), guardianTel: LTC.phone ? LTC.phone(get(r, 'gtel')) : get(r, 'gtel') };
      const flow = {}; if (start) flow.service = { date: start, memo: NOTE }; if (end) flow.end = { date: end, memo: NOTE };
      return { line: it.line, name: it.client.name, item: it, extra, flow, active: !end && !/종결|해지|종료|사망|중단/.test(status), old: it.old || '', notes: it.problems.concat(it.notes) };
    });
  }

  function readStaff(raw, existing, ctx) {
    const rows = tidy(raw), I = LTC.staffImport, d = I.detect(rows);
    if (d.header < 0) return [];
    const get = cols(rows[d.header], { status: ['근무현황', '현황'], health: ['건강검진일', '건강검진'] });
    return I.build(Object.assign({ rows, header: d.header, mapping: only(d.mapping, ['name', 'job', 'join', 'leave', 'birth', 'slipPhone', 'address']), defaults: {}, existing }, ctx)).map((it) => {
      const r = rows[it.line - 1], health = day(get(r, 'health')), status = get(r, 'status');
      const flow = {}; if (health) flow.health = { date: health, memo: NOTE };
      return { line: it.line, name: it.staff.name, item: it, extra: {}, flow, active: !it.staff.leave && !/퇴사|퇴직|종료/.test(status), old: it.old || '', notes: (it.problems || []).concat(it.notes || []).filter((t) => !/시급이 비어/.test(t)) };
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

  function applyClients(clients, list, newId, over) {
    const I = LTC.clientImport; let out = clients.slice(), add = 0, fix = 0;
    list.forEach((x) => {
      const old = out.find((c) => c.id === x.old);
      if (old) { const it = Object.assign({}, x.item, { given: givenFor(old, x.item.given, over) }); out = out.map((c) => (c === old ? fill(I.merge(old, it), x.extra, x.flow, over) : c)); fix += 1; }
      else { out.push(fill(I.create(x.item, newId), x.extra, x.flow, true)); add += 1; }
    });
    return { list: out, add, fix };
  }
  function applyStaff(staff, list, newId, over, ym) {
    const I = LTC.staffImport, fy = LTC.fiscalYear(ym); let out = staff.slice(), add = 0, fix = 0;
    list.forEach((x) => {
      const old = out.find((s) => s.id === x.old);
      if (old) { const it = Object.assign({}, x.item, { given: givenFor(old, x.item.given, over), templates: [] }); out = out.map((s) => (s === old ? fill(I.merge(old, it, newId, ym, fy.from, fy.to), {}, x.flow, over) : s)); fix += 1; }
      else { out.push(fill(I.create(x.item, newId, fy.from, fy.to), {}, x.flow, true)); add += 1; }
    });
    return { list: out, add, fix };
  }

  LTC.carefor = { kindOf, tidy, periodOf, readClients, readStaff, applyClients, applyStaff, fill, NOTE };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
