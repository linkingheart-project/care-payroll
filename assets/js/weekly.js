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
  function targets(clients, week, data) {
    const end = shift(week, 1);
    const last = new Date(Date.parse(`${week}T00:00:00Z`) + 6 * 86400000).toISOString().slice(0, 10), F = LTC.clientFlow;
    return clients.filter((c) => { const f = c.flow || {}; if (F && F.holdAll && F.holdAll(c, week, last)) return false; if (data && F && F.noService && F.noService(data, c, week, last)) return false; return !(f.end && f.end.date && f.end.date < week) && !(f.service && f.service.date && f.service.date >= end); });
  }
  function summary(clients, records, week, data) {
    const rows = targets(clients, week, data).map((c) => { const r = find(records, c.id, week); return { client: c, record: r || null, state: statusOf(r) }; });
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
  /* 기록지 시스템에서 내보낸 표(CSV) → [{name, staff, week, raw, text}]. 제목 줄을 찾지 못하면 null.
     week: 표에 주차 칸이 없을 때 쓸 주 */
  const flat = (s) => String(s == null ? '' : s).replace(/\([^)]*\)/g, '').replace(/[\s·.,*:_/~-]/g, '').toLowerCase();
  const COLS = { name: ['수급자', '수급자명', '수급자이름', '어르신', 'recipient', 'recipientname', 'client'], staff: ['요양보호사', '요양보호사명', '작성자', '담당요양보호사', 'caregiver', 'caregivername'],
    kind: ['구분'], written: ['작성일', '작성일자', '작성일시', '기록일', '저장일', 'written', 'updated', 'savedat'], week: ['주차시작', '주차', '주', '작성주차', '주시작일', '시작일', 'week', 'weekstart'], raw: ['입력원문', '요양보호사입력원문', '원문', '입력', 'raw', 'source', 'input'], text: ['최종기록', '기록', '정리결과', 'ai정리결과', '내용', 'final', 'finaltext', 'result', 'text'] };
  const dayOf = (s) => { const d = /(\d{4})[-./](\d{1,2})[-./](\d{1,2})/.exec(String(s || '')); return d ? `${d[1]}-${p2(d[2])}-${p2(d[3])}` : ''; };
  function parseExport(rows, week) {
    let at = -1, col = null;
    for (let i = 0; i < Math.min(rows.length, 10) && at < 0; i += 1) {
      const h = (rows[i] || []).map(flat), c = {};
      Object.keys(COLS).forEach((k) => { c[k] = COLS[k].map((n) => h.indexOf(n)).find((x) => x >= 0); });
      if (c.name !== undefined && c.text !== undefined) { at = i; col = c; }
    }
    if (at < 0) return null;
    const cell = (r, k) => (col[k] === undefined ? '' : String(r[col[k]] == null ? '' : r[col[k]]).trim());
    return rows.slice(at + 1).map((r) => { const d = /(\d{4})[-./](\d{1,2})[-./](\d{1,2})/.exec(cell(r, 'week')); return { name: cell(r, 'name'), staff: cell(r, 'staff'), week: d ? weekOf(`${d[1]}-${p2(d[2])}-${p2(d[3])}`) : week, raw: cell(r, 'raw'), text: cell(r, 'text'), kind: cell(r, 'kind'), written: dayOf(cell(r, 'written')) }; })
      .filter((x) => x.name && count(x.text))
      // '구분' 칸이 원문이면 같은 수급자·주의 최종 기록에 원문으로 붙인다
      .reduce((out, x) => {
        const isRaw = /원문|입력/.test(x.kind), same = out.find((o) => o.name === x.name && o.week === x.week && o.staff === x.staff);
        const item = same || { name: x.name, staff: x.staff, week: x.week, raw: x.raw, text: '' };
        item.written = x.written || item.written || x.week || '';   // 작성일 칸이 없으면 작성 주차(주 시작일)를 작성일로
        if (isRaw) item.raw = x.text; else item.text = x.text;
        if (!same) out.push(item);
        return out;
      }, []).filter((x) => count(x.text));
  }
  /* 케어포 기록은 글 머리에 ‘05일(금) :’처럼 작성한 날이 적혀 있다. 그 주 월요일부터 2주 안에서 그 날짜를 찾는다 */
  function writtenFrom(text, week) {
    const m = /^\s*(\d{1,2})\s*일\s*\(\s*([월화수목금토일])/.exec(String(text || ''));
    if (!m || !week) return '';
    const hits = [];
    for (let i = 0; i < 14; i += 1) { const d = utc(week); d.setUTCDate(d.getUTCDate() + i); if (d.getUTCDate() === Number(m[1])) hits.push(d); }
    const best = hits.find((d) => '일월화수목금토'[d.getUTCDay()] === m[2]) || hits[0];
    return best ? iso(best) : '';
  }
  /* 글 머리의 ‘05일(금) :’을 뗀 글 */
  const stripLead = (text) => String(text || '').replace(/^\s*\d{1,2}\s*일\s*\(\s*[월화수목금토일][^)]*\)\s*[:：]?\s*/, '');
  /* 작성일이 빈 기록 가운데 글 머리에 날짜가 있는 것을 채우고 그 머리글은 뗀다. 바뀐 건수를 돌려준다 */
  function fillWritten(records) { let n = 0; records.forEach((r) => { if (!r.written) { const w = writtenFrom(r.text, r.week); if (w) { r.written = w; r.text = stripLead(r.text); n += 1; } } }); return n; }
  /* 케어포 ‘상태변화 기록지’(수급자마다 시트 하나) → [{name, staff, week, raw, text}]. 그런 시트가 하나도 없으면 null */
  function parseCarefor(sheets) {
    const out = []; let hit = false;
    sheets.forEach((sh) => {
      const rows = sh.rows || [], t = (v) => String(v == null ? '' : v).trim();
      let name = '', head = -1, cText = 1, cStaff = -1;
      rows.forEach((r, i) => { if (head >= 0) return; const a = flat(r[0]);
        if (a === '수급자' && !name) name = t(r.slice(1).find((v) => t(v)));
        if (a === '기간') { head = i; r.forEach((v, j) => { if (flat(v) === '상태변화기록내용') cText = j; if (flat(v) === '작성자') cStaff = j; }); } });
      if (!name || head < 0) return;
      hit = true;
      rows.slice(head + 1).forEach((r) => { const d = /(\d{4})[-./](\d{1,2})[-./](\d{1,2})/.exec(t(r[0])), text = t(r[cText]); if (d && count(text)) { const week = weekOf(`${d[1]}-${p2(d[2])}-${p2(d[3])}`); out.push({ name, staff: cStaff >= 0 ? t(r[cStaff]) : '', week, raw: '', text: stripLead(text), written: writtenFrom(text, week) }); } });
    });
    return hit ? out : null;
  }
  /* 내보낸 기록을 넣는다. 이름이 꼭 한 명과 맞을 때만 넣고, 이미 확인한 기록은 건드리지 않는다 */
  function merge(records, items, clients, staff, newId, today) {
    const key = (s) => String(s || '').replace(/\s/g, ''), out = records.slice(), res = { add: 0, same: 0, unknown: [], conflicts: [] };
    // 같은 수급자·같은 주가 여러 번 들어 있으면: 같은 작성자 것은 글자 수가 많은 하나만 남기고, 작성자가 다를 때만 이어 붙인다
    const groups = new Map();
    items.forEach((x) => { const k = `${key(x.name)}|${x.week}`; if (!groups.has(k)) groups.set(k, new Map()); const by = groups.get(k), sk = key(x.staff), old = by.get(sk); if (!old || count(x.text) > count(old.text)) by.set(sk, Object.assign({}, x, { written: x.written || (old && old.written) || '' })); else if (!old.written && x.written) old.written = x.written; });
    const joined = [];
    groups.forEach((by) => { const list = Array.from(by.values()); if (list.length === 1) { joined.push(list[0]); return; }
      joined.push(Object.assign({}, list[0], { staff: '', both: true, text: list.map((x) => `${x.staff ? `[${x.staff}] ` : ''}${x.text}`).join('\n'), raw: list.map((x) => x.raw).filter(Boolean).join('\n'), written: list.map((x) => x.written).filter(Boolean).sort().pop() || '' })); });
    joined.forEach((it) => {
      const cs = clients.filter((c) => key(c.name) === key(it.name));
      if (cs.length !== 1) { if (!res.unknown.includes(it.name)) res.unknown.push(it.name); return; }
      const ss = staff.filter((s) => key(s.name) === key(it.staff)), staffId = ss.length === 1 ? ss[0].id : '';
      const i = out.findIndex((r) => r.clientId === cs[0].id && r.week === it.week), old = out[i];
      if (!old) { out.push({ id: newId(), clientId: cs[0].id, week: it.week, at: today, checked: '', staffId, text: it.text, raw: it.raw, written: it.written || '', src: 'file' }); res.add += 1; }
      else if (old.text === it.text) { res.same += 1; if (it.written && !old.written) { out[i] = Object.assign({}, old, { written: it.written }); res.dated = (res.dated || 0) + 1; } }
      // 내용이 다른 기록이 이미 있으면 바꾸지 않고, 화면에서 견줘 보고 고르게 넘긴다
      else res.conflicts.push({ id: old.id, name: cs[0].name, week: it.week, old: { written: old.written || '', text: old.text, staffId: old.staffId || '', checked: old.checked || '' }, next: { written: it.written || '', text: it.text, raw: it.raw || old.raw || '', staffId: staffId || old.staffId || '', staff: it.staff || '' } });
    });
    return Object.assign(res, { list: out });
  }
  /* 견줘 본 뒤 새 자료로 바꾸기로 고른 것만 바꾼다. ids: 바꿀 기록의 id */
  function resolve(records, conflicts, ids) {
    return records.map((r) => { const k = conflicts.find((x) => x.id === r.id && ids.includes(x.id)); return k ? Object.assign({}, r, { text: k.next.text, raw: k.next.raw, staffId: k.next.staffId, written: k.next.written || r.written || '', checked: '', src: 'file' }) : r; });
  }
  /* 케어포 양식처럼 한 달치 기록을 주별로: [{from, to, record}] (주가 달에 걸치면 그 달 안의 날짜만) */
  function monthRows(records, clientId, ym) {
    const first = `${ym}-01`, e = utc(first); e.setUTCMonth(e.getUTCMonth() + 1); e.setUTCDate(0); const last = e.toISOString().slice(0, 10);
    return records.filter((r) => r.clientId === clientId && r.week <= last && shift(r.week, 1) > first && count(r.text)).sort((a, b) => a.week.localeCompare(b.week))
      .map((r) => { const s = utc(r.week); s.setUTCDate(s.getUTCDate() + 6); const sun = s.toISOString().slice(0, 10); return { from: r.week < first ? first : r.week, to: sun > last ? last : sun, record: r }; });
  }
  LTC.weekly = { stripLead, writtenFrom, fillWritten, resolve, monthRows, parseCarefor, parseExport, merge, weekOf, shift, label, count, statusOf, find, targets, summary, history, split, MIN, MAX };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
