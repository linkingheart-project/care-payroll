/* 서명 보관함. 수급자·보호자·직원의 서명 그림을 서버의 비공개 보관함에 두고, 서명받은 서류를 펼칠 때 그 자리에 불러온다.
   자료에는 파일 자리만 남긴다. 수급자 c.sgn = { c: {f, h, at}, g: {f, h, at, name}, old: [{ d: 계약일, c, g }] }, 직원 s.sgn = { s: {f, h, at} }
   옮겨 온 서류에만 붙인다. 이 프로그램에서 새로 쓰는 서류, 서명을 기다리는 서류, 청구 시각으로 채운 기록지에는 붙이지 않는다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {}, esc = (s) => String(s === undefined || s === null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const isDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || ''), dot = (d) => (isDay(d) ? `${d.slice(0, 4)}. ${Number(d.slice(5, 7))}. ${Number(d.slice(8))}.` : ''), squash = (s) => String(s || '').normalize('NFC').replace(/\s/g, ''), one = (l, id) => (l || []).find((x) => x.id === id);
  const FILE = /^(data:image\/|(client|staff)\/)/, ok = (x) => (x && FILE.test(x.f || '') ? x : null);

  /* ---------- 파일 이름 → 누구의 서명인가 ---------- */
  function parse(path) {
    const n = squash(String(path).split('/').pop()); let m = /^수급자([^_]+?)_?(\d{4})?(?:_보호자([^_]*))?(?:_이전계약(\d{8}))?(?:_([^_\d]+))?\.png$/i.exec(n);
    if (m) return { who: 'client', name: m[1], key: m[2] || '', side: m[3] === undefined ? 'c' : 'g', guard: m[3] === '이름없음' ? '' : m[3] || '', old: m[4] ? `${m[4].slice(0, 4)}-${m[4].slice(4, 6)}-${m[4].slice(6)}` : '', state: m[5] || '' };
    m = /^직원_([^_]+)_(\d{6})?_?([^_\d]*)\.png$/i.exec(n) || /^직원([^_]+?)_?(\d{6})?_([^_\d]+)\.png$/i.exec(n);
    return m ? { who: 'staff', name: m[1], key: m[2] || '', side: 's', guard: '', old: '', state: m[3] || '' } : null;
  }
  const isSign = (name) => !!parse(name);
  /* 이름이 같은 분이 여럿이면 인정번호 끝자리나 생년월로 가른다. 그래도 여럿이면 고르게 남긴다. 같은 사람이 두 번 있으면(재입사) 모두에게 넣는다 */
  function find(p, data) {
    const l = (p.who === 'client' ? data.clients : data.staff) || [], same = l.filter((x) => squash(x.name) === p.name); if (!same.length) return { why: 'none', ids: [] };
    const keyOf = (x) => (p.who === 'client' ? String(x.no || '').replace(/\D/g, '').slice(-4) : String(x.birth || '').replace(/\D/g, '').slice(2, 6)), want = p.who === 'client' ? p.key : p.key.slice(0, 4), id = (x) => x.id;
    if (want) { const hit = same.filter((x) => keyOf(x) === want); if (hit.length) return { ids: hit.map(id) }; const blank = same.filter((x) => !keyOf(x)); if (same.length === 1 && blank.length === 1) return { ids: [same[0].id] }; return { why: 'key', ids: same.map(id) }; }
    if (same.length === 1 || (keyOf(same[0]) && same.every((x) => keyOf(x) === keyOf(same[0])))) return { ids: same.map(id) }; return { why: 'twin', ids: same.map(id) };
  }
  /* 파일들 → { list: [{ p, file, ids, why }], same: 이름만 다르게 두 번 든 것 } */
  function match(files, data) {
    const seen = new Set(), list = []; let same = 0;
    files.forEach((file) => { const p = parse(file.name); if (!p) return; const r = find(p, data), k = r.why ? [p.who, p.name, p.key, p.side, p.old].join('|') : [r.ids.join(), p.side, p.old].join('|'); if (seen.has(k)) { same += 1; return; } seen.add(k); list.push(Object.assign({ p, file }, r)); });
    return { list, same };
  }
  /* 올린 파일 자리를 자료에 적는다 */
  function put(data, p, id, got) {
    const x = one(p.who === 'client' ? data.clients : data.staff, id); if (!x) return null; const g = x.sgn = x.sgn || {}, v = Object.assign({}, got, p.side === 'g' && p.guard ? { name: p.guard } : {}); let was = null;
    if (p.old) { g.old = g.old || []; let o = g.old.find((y) => y.d === p.old); if (!o) { o = { d: p.old }; g.old.push(o); g.old.sort((a, b) => a.d.localeCompare(b.d)); } was = o[p.side]; o[p.side] = v; } else { was = g[p.side]; g[p.side] = v; }
    if (!data.org) data.org = {}; if (!data.org.sgAt) data.org.sgAt = Date.now(); return was || null;
  }
  const kept = (data, p, id) => { const x = one(p.who === 'client' ? data.clients : data.staff, id), g = (x || {}).sgn || {}; return p.old ? ((g.old || []).find((y) => y.d === p.old) || {})[p.side] : g[p.side]; };

  /* ---------- 어느 날의 어느 서명인가 ---------- */
  /* 이전 계약의 서명은 그 계약일부터 다음 계약일 전까지의 서류에, 나머지는 지금 서명을 쓴다 */
  function ofClient(c, side, date) {
    const g = (c || {}).sgn || {}, now = ok(g[side]), old = (g.old || []).filter((x) => ok(x[side])), deal = ((c.flow || {}).contract || {}).date || ''; if (!old.length || !isDay(date)) return now || (old.length ? old[old.length - 1][side] : null);
    const yes = (d) => { const [y, r] = [Number(d.slice(0, 4)) + 1, d.slice(4)]; return y + r; };
    const i = old.reduce((n, x, j) => (x.d <= date ? j : n), -1); if (i < 0) return old[0][side];
    const next = old[i + 1] ? old[i + 1].d : deal > old[i].d ? deal : yes(old[i].d); return date < next || !now ? old[i][side] : now;
  }
  const ofStaff = (s) => ok(((s || {}).sgn || {}).s);
  /* who: staff·client·guard·near(보호자, 없으면 본인) → { ink, side } */
  function pick(data, who, id, date) {
    if (who === 'staff') return ofStaff(one(data.staff, id)); const c = one(data.clients, id); if (!c) return null;
    return who === 'client' ? ofClient(c, 'c', date) : who === 'guard' ? ofClient(c, 'g', date) : ofClient(c, 'g', date) || ofClient(c, 'c', date);
  }
  const img = (x) => (x ? `<img class="sgi" alt="서명" ${/^data:/.test(x.f) ? `src="${esc(x.f)}"` : `data-sgf="${esc(x.f)}"`}>` : '');
  /* 서명 그림과 그 아래 작은 날짜 */
  const tag = (x, date, plain) => (x ? `<span class="sgf">${img(x)}${plain || !dot(date) ? '' : `<small>${dot(date)}</small>`}</span>` : '');
  const by = (data, who, id, date, plain) => tag(pick(data, who, id, date), date, plain);

  /* ---------- 옮겨 온 서류인가 ---------- */
  const NOTE = '케어포에서 옮김', born = (id) => { const n = parseInt(String(id || '').slice(0, 8), 36); return n > 1.5e12 && n < 4e12 ? n : 0; }, moved = (r) => [r.file].concat(r.more || []).some((f) => f && /^carefor\//.test(f.path || '')) || String(r.text || '').startsWith(NOTE);
  const FORM = /^(c-standard|c-agree|s-agree|s-locate)$/;
  const sgAt = (data) => Number((data.org || {}).sgAt) || 0;   // 보관함에 서명을 처음 넣은 시각. 그 전에 올라온 서류를 옮겨 온 것으로 본다
  function old(r, data) {
    if (!r || !r.id || !sgAt(data)) return false; const a = r.ag; if (a && !a.signed && !a.paper) return false; if (r.pact && !r.pact.signed) return false; if (r.fid && !FORM.test(r.fid)) return false; return !!r.held || moved(r) || (born(r.id) > 0 && born(r.id) <= sgAt(data));
  }
  /* 방문: 한 일을 적은 기록지만. 보관함을 만든 뒤에 새로 쓴 것(rec.nw)과 청구 시각으로 채운 것(af)은 뺀다 */
  const visit = (p, data) => !!(p && p.done && p.rec && !p.rec.nw && !p.af && sgAt(data) && Date.parse(`${p.date}T00:00:00+09:00`) <= sgAt(data));
  const week = (rec, data) => !!(rec && rec.staffId && sgAt(data) && Date.parse(`${rec.written || '2999-01-01'}T00:00:00+09:00`) <= sgAt(data));

  /* ---------- 기록마다 서명할 사람 ---------- */
  /* [자리 이름, who, 사람 id] */
  function parts(r, data) {
    const T = ((LTC.notes || {}).TYPES || {})[r.type] || {}, x = r.x || {}, me = r.clientId, w = r.staffId ? [[T.byLabel || '작성자', 'staff', r.staffId]] : [];
    const near = (k) => [k, /본인|^수급자$/.test((r.ag || {}).rel || '') ? 'client' : 'near', me];
    switch (r.type) {
      case 'health': case 'cert': case 'log': case 'due': case 'settle': case 'transfer': return w;
      case 'plan': return [near('동의자')]; case 'guide': case 'notice': return w.concat([near('받은 분')]); case 'review': case 'gear': return w.concat(r.method === '유선' ? [] : [near('설명 들은 분')]); case 'close': return [near(r.kind === '이용자 신청' ? '신청인' : '확인한 분')];
      case 'edu': return w.concat([['교육받은 분', 'staff', me]]); case 'talk': case 'grief': return w.concat([['직원', 'staff', me]]); case 'leave': return [['직원', 'staff', me]];
      case 'assign': return w.concat([x.from && ['인계자', 'staff', x.from], x.to && ['인수자', 'staff', x.to]].filter(Boolean)); default: return w; }
  }
  /* 기록지 아래 서명 줄: [자리, 이름, 서명 글] */
  function line(r, data) {
    const A = LTC.agree; return parts(r, data).map(([k, who, id]) => { const near = who === 'near' || who === 'client', c = near ? one(data.clients, id) || {} : null, x = pick(data, who, id, r.date), guard = near && who === 'near' && (ok((c.sgn || {}).g) || (c.sgn || {}).old || c.guardian) && x !== ofClient(c, 'c', r.date), a = r.ag || {};
      const own = a.sg && (near || k === '교육받은 분') && A ? A.ink(a) : ''; return [k, near ? a.to || (r.x || {}).who || (guard ? c.guardian : c.name) || '' : (one(data.staff, id) || {}).name || '', own || tag(x, near ? a.signed || r.date : r.date)]; });
  }
  /* 기록 r의 자리(이름)에 붙일 서명 글. 옮겨 온 기록이 아니면 빈 글 */
  function mark(r, data, name, date) { if (!old(r, data)) return ''; const p = parts(r, data).find(([k]) => k === name); return p ? by(data, p[1], p[2], date || r.date) : ''; }

  /* ---------- 서명이 없어 넣지 못한 서류 ---------- */
  /* → [{ who: 수급자·보호자·직원, name, doc, date, lack: 빠진 서명, of: 대상 }] */
  function lacks(data) {
    const out = [], N = LTC.notes || { TYPES: {} }, nm = (l, id) => (one(l, id) || {}).name || '', want = (doc, date, of, [k, who, id]) => {
      if (pick(data, who, id, date)) return; const c = who === 'staff' ? null : one(data.clients, id), guard = who === 'guard' || (who === 'near' && c && c.guardian), name = who === 'staff' ? nm(data.staff, id) : guard ? c.guardian : (c || {}).name; if (!name) return;
      out.push({ who: who === 'staff' ? '직원' : guard ? '보호자' : '수급자', id, name, doc, date, lack: k, of }); };
    (data.notes || []).concat(data.snotes || []).forEach((r) => { if (!old(r, data)) return; const T = N.TYPES[r.type] || {}, of = nm(T.who === 'staff' ? data.staff : data.clients, r.clientId); if (r.ag && r.ag.sg) { parts(r, data).filter((p) => p[1] === 'staff').forEach((p) => want(T.label || r.type, r.date, of, p)); return; } parts(r, data).forEach((p) => want(T.label || r.type, r.date, of, p)); });
    (data.meetings || []).forEach((m) => { if (!old(m, data)) return; (m.staffIds || []).forEach((id) => { if (!((m.say || []).find((x) => x.staffId === id) || {}).sg) want('회의록 서명 목록', m.date, m.topic || '', ['참석자', 'staff', id]); }); });
    (data.formDocs || []).forEach((d) => { if (!d.held && !old(d, data)) return; docParts(d, data).forEach((p) => want(d.title || (d.fid === 'c-standard' ? '표준약관(이용계약서)' : '동의서'), docDay(d), nm(p[1] === 'staff' ? data.staff : data.clients, d.pid), p)); });
    Object.keys(data.months || {}).sort().forEach((ym) => (data.months[ym].plans || []).forEach((p) => { if (!visit(p, data)) return; const sg = (p.rec || {}).sg || {}, doc = `급여제공기록지(${p.service === 'bath' ? '방문목욕' : '방문요양'})`, of = nm(data.clients, p.clientId); if (!sg.w) want(doc, p.date, of, ['장기요양요원', 'staff', p.staffId]); if (p.staffId2 && !sg.w2) want(doc, p.date, of, ['장기요양요원', 'staff', p.staffId2]); if (!sg.c) want(doc, p.date, of, ['수급자 또는 보호자', 'near', p.clientId]); }));
    return out;
  }
  const docDay = (d) => ((d.ag || {}).signed) || ((d.pact || {}).signed) || ((d.pact || {}).date) || (d.at || '').slice(0, 10);
  const docParts = (d, data) => { const a = d.ag || d.pact || {}, staff = String(d.fid || '').startsWith('s-') || !one(data.clients, d.pid); if (staff) return a.sgC ? [] : [['직원', 'staff', d.pid]]; const c = one(data.clients, d.pid) || {}; return (a.sgC ? [] : [['수급자', 'client', d.pid]]).concat(a.sgG || !(a.guardian || c.guardian) ? [] : [['보호자', 'guard', d.pid]]); };
  /* 엑셀 줄: 같은 사람·서류·자리는 한 줄로 모으고 날짜와 건수를 적는다 */
  function lackBook(data) {
    const by2 = new Map(), l = lacks(data), sum = new Map(); l.forEach((x) => { const k = [x.who, x.id, x.name, x.doc, x.lack].join('|'), g = by2.get(k) || by2.set(k, Object.assign({}, x, { days: [], ofs: new Set() })).get(k); g.days.push(x.date); if (x.of) g.ofs.add(x.of); });
    const W = ['수급자', '보호자', '직원'], rows = Array.from(by2.values()).sort((a, b) => W.indexOf(a.who) - W.indexOf(b.who) || a.name.localeCompare(b.name, 'ko') || a.doc.localeCompare(b.doc, 'ko'));
    rows.forEach((g) => { const k = `${g.who}|${g.id}|${g.name}`, s = sum.get(k) || sum.set(k, { who: g.who, name: g.name, of: g.who === '보호자' ? (one(data.clients, g.id) || {}).name || '' : '', docs: [], n: 0 }).get(k); s.docs.push(`${g.doc} ${g.days.length}건`); s.n += g.days.length; });
    const each = l.slice().sort((a, b) => W.indexOf(a.who) - W.indexOf(b.who) || a.name.localeCompare(b.name, 'ko') || a.doc.localeCompare(b.doc, 'ko') || String(a.date).localeCompare(String(b.date)));
    return { n: l.length, people: Array.from(sum.values()), each, rows };
  }
  /* 연습·체험용 가상 인물에 붙이는 가상 서명 */
  function demo(data) {
    const pen = (n) => ({ f: `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="240" height="90" viewBox="0 0 240 90"><text x="120" y="62" text-anchor="middle" font-family="Gungsuh, Batang, serif" font-style="italic" font-size="54" fill="#111">${n}</text></svg>`)}`, at: '2026-12-31' });
    (data.clients || []).slice(0, -1).forEach((c) => { if (c.name) c.sgn = Object.assign({ c: pen(c.name) }, c.guardian ? { g: pen(c.guardian) } : {}); }); (data.staff || []).slice(0, -1).forEach((s) => { if (s.name) s.sgn = { s: pen(s.name) }; }); if (!data.org) data.org = {}; data.org.sgAt = Date.now(); return data;
  }
  LTC.signs = { demo, parse, isSign, find, match, put, kept, ofClient, ofStaff, pick, img, tag, by, old, visit, week, parts, line, mark, lacks, lackBook, docDay, docParts, dot };
  if (typeof module === 'object') module.exports = LTC;
  if (typeof document === 'undefined' || !root.MutationObserver) return;

  /* ---------- 화면: 서명 그림 자리를 찾아 채운다 ---------- */
  const got = new Map(), KEEP = 'ltc-sg:'; let lane = 0; const wait = [];
  const turn = async (f) => { if (lane >= 6) await new Promise((r) => wait.push(r)); lane += 1; try { return await f(); } finally { lane -= 1; const n = wait.shift(); if (n) n(); } };
  const toUrl = (b) => new Promise((r) => { const x = new FileReader(); x.onload = () => r(String(x.result)); x.onerror = () => r(''); x.readAsDataURL(b); });
  function load(path) {
    if (got.has(path)) return got.get(path); const job = (async () => { try { const k = sessionStorage.getItem(KEEP + path); if (k) return k; } catch (e) { /* 새로 받는다 */ }
      const F = LTC.cloud && LTC.cloud.files; if (!F || !F.on) return ''; const b = await turn(() => F.get(path)); if (!b) return ''; const u = await toUrl(b.type && /^image\//.test(b.type) ? b : new Blob([b], { type: /\.jpe?g$/i.test(path) ? 'image/jpeg' : 'image/png' })); if (u.length < 30000) { try { sessionStorage.setItem(KEEP + path, u); } catch (e) { /* 자리가 없으면 다음에 또 받는다 */ } } return u; })();
    got.set(path, job); job.then((u) => { if (!u) got.delete(path); }, () => got.delete(path)); return job;
  }
  const put1 = (el) => { const path = el.dataset.sgf; el.removeAttribute('data-sgf'); el.dataset.sgOn = path; return load(path).then((u) => { if (u) el.src = u; else { el.dataset.sgLost = '1'; el.alt = '서명을 불러오지 못했습니다'; } }, () => { el.dataset.sgLost = '1'; }); };
  const ready = (box) => { const l = Array.from(box.querySelectorAll('img[data-sgf]')).map(put1), on = Array.from(box.querySelectorAll('img[data-sg-on]:not([src]):not([data-sg-lost])')).map((el) => load(el.dataset.sgOn).then((u) => { if (u && !el.src) el.src = u; }, () => 0)); return Promise.all(l.concat(on)); };
  new MutationObserver((l) => { for (const m of l) for (const n of m.addedNodes) { if (n.nodeType !== 1) continue; if (n.matches('img[data-sgf]')) put1(n); else if (n.firstElementChild) n.querySelectorAll('img[data-sgf]').forEach(put1); } }).observe(document.documentElement, { childList: true, subtree: true });
  Object.assign(LTC.signs, { load, ready, forget: (path) => { got.delete(path); try { sessionStorage.removeItem(KEEP + path); } catch (e) { /* 없으면 그만 */ } } });
})(typeof window === 'undefined' ? globalThis : window);
