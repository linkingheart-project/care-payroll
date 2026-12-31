/* 본인부담률 변경 이력(copayTerms)과 인정등급·유효기간 이력(certs). 화면과 무관한 순수 함수만 둔다.
   이 이력이 바탕이고, 계산에 쓰는 history(등급·본인부담이 바뀐 날)와 지금 값(grade, copay, certFrom, certTo)은 여기에서 만들어 둔다.
   앞의 것은 다음 것이 시작하기 전날에 끝난다. 이력을 넣은 적이 없는 수급자는 적어 둔 history와 지금 값에서 만들어 보여 준다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  const KEY = { copay: 'copayTerms', grade: 'certs' }, VAL = { copay: 'kind', grade: 'grade' }, LABEL = { copay: '본인부담 구분', grade: '등급' };
  const ok = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || ''), move = (d, n) => { const [y, m, x] = d.split('-').map(Number); return new Date(Date.UTC(y, m - 1, x + n)).toISOString().slice(0, 10); };
  const RATE = { general: 15, cut40: 9, cut60: 6, none: 0 }, KIND = { 15: 'general', 9: 'cut40', 6: 'cut60', 0: 'none' };
  // 근거의 세기: 직접 적은 것 > 서류 > 공단 > 케어포. 같은 날 시작한 것이 둘이면 센 것을 쓴다
  const rank = (src) => { const s = String(src || ''); return /직접/.test(s) ? 5 : /인정서|이용계획서|확인서/.test(s) ? 4 : /청구/.test(s) ? 3 : /공단/.test(s) ? 2 : s ? 1 : 0; };

  /* 차례를 세우고, 다음 것이 시작하면 앞의 것을 끊는다. 원래 끝난 날은 full에 남긴다 */
  function tidy(list, k) {
    const by = new Map(); (list || []).forEach((t) => { if (!t || (t.from && !ok(t.from))) return; const old = by.get(t.from || ''); if (!old || rank(t.src) >= rank(old.src)) by.set(t.from || '', Object.assign({}, k === 'grade' && old ? { no: old.no, seq: old.seq, svc: old.svc } : {}, t, { from: t.from || '', to: ok(t.full) ? t.full : ok(t.to) ? t.to : '' })); });
    const l = [...by.values()].sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0)), out = [];
    l.forEach((t) => { delete t.full; const prev = out[out.length - 1];
      if (k === 'copay' && prev && prev.kind === t.kind && (prev.note || '') === (t.note || '') && (!prev.to || move(prev.to, 1) >= t.from)) { prev.to = t.to; if (rank(t.src) > rank(prev.src)) prev.src = t.src; return; }   // 같은 부담률이 이어지면 한 줄로
      out.push(t); });
    out.forEach((t, i) => { const next = out[i + 1]; if (!next) return; const end = move(next.from, -1); if (!t.to || t.to > end) { if (t.to && k === 'grade') t.full = t.to; t.to = end; } });
    if (k === 'copay' && out.length) out[out.length - 1].to = '';   // 마지막 부담률은 다음에 바뀔 때까지 이어진다
    // 칸의 차례를 늘 같게 적어, 같은 자료를 다시 넣었을 때 바뀐 것으로 보지 않게 한다
    return out.map((t) => { const o = { from: t.from, to: t.to || '' }; ['full', 'kind', 'grade', 'no', 'seq', 'note', 'svc', 'src'].concat(Object.keys(t)).forEach((x) => { if (!(x in o) && t[x] !== undefined && t[x] !== '') o[x] = t[x]; }); return o; });
  }
  /* 이력을 넣은 적이 없으면 적어 둔 history와 지금 값에서 만든다 */
  function derive(c, k) {
    const h = (c.history || []).filter((x) => x.field === k && ok(x.at)).sort((a, b) => (a.at < b.at ? -1 : 1)), v = VAL[k], l = [];
    if (h.length && h[0].from) l.push({ from: '', to: '', [v]: h[0].from });
    h.forEach((x) => l.push({ from: x.at, to: '', [v]: x.to, src: x.src || '' }));
    if (k === 'copay') { if (!l.length && c.copay) l.push({ from: '', to: '', kind: c.copay }); return tidy(l, k); }
    if (ok(c.certFrom)) { const had = l.find((x) => x.from === c.certFrom), now = { to: ok(c.certTo) ? c.certTo : '', no: c.no || '', seq: c.issueNo || '', sn: c.seqNo || '' }; if (had) Object.assign(had, now); else l.push(Object.assign({ from: c.certFrom, grade: c.grade || '', src: '' }, now)); }
    else if (!l.length && c.grade) l.push({ from: '', to: ok(c.certTo) ? c.certTo : '', grade: c.grade, no: c.no || '', seq: c.issueNo || '', sn: c.seqNo || '' });
    return tidy(l, k);
  }
  const has = (c, k) => Array.isArray(c[KEY[k]]), list = (c, k) => (has(c, k) ? c[KEY[k]] : derive(c, k));
  const nowOf = (l, today) => l.filter((t) => t.from <= today).pop() || l[0] || null;

  /* 이력에서 history와 지금 값을 다시 만든다 */
  function sync(c, k, today) {
    const l = c[KEY[k]] || [], v = VAL[k], rest = (c.history || []).filter((x) => !(x.field === k && ok(x.at))), out = []; let was = '';
    l.forEach((t) => { if (!t[v]) return; if (t[v] !== was && t.from) out.push({ at: t.from, field: k, label: LABEL[k], from: was, to: t[v], src: t.src || '' }); was = t[v]; });
    c.history = rest.concat(out).sort((a, b) => String(a.at).localeCompare(String(b.at)));
    const now = nowOf(l, today); if (!now) return;
    if (now[v]) c[k] = now[v];
    if (k === 'grade' && now.from) { c.certFrom = now.from; if (now.full || now.to) c.certTo = now.to; if (now.seq) c.issueNo = now.seq; if (now.sn) c.seqNo = now.sn; const no = now.no || (l.find((t) => t.no) || {}).no; if (no && !c.no) { c.no = no; if (LTC.clientImport && LTC.clientImport.tailOf) c.tail = LTC.clientImport.tailOf(no); } }
  }
  /* 여러 줄을 한 번에 넣는다 → 달라졌나 */
  function add(c, k, items, today) {
    const before = JSON.stringify(list(c, k)), l = list(c, k).map((t) => Object.assign({}, t));
    (items || []).forEach((t) => { if (!t[VAL[k]] || !ok(t.from)) return; const open = l.find((x) => !x.from); l.push(Object.assign({}, t)); if (open && (open[VAL[k]] === t[VAL[k]] || !open.src) && l.length === 2) l.splice(l.indexOf(open), 1); });
    c[KEY[k]] = tidy(l, k); sync(c, k, today); return JSON.stringify(c[KEY[k]]) !== before;
  }
  /* 한 줄을 고치거나 지운다. i는 list(c, k)의 자리, t가 없으면 지운다 */
  function edit(c, k, i, t, today) { const l = list(c, k).map((x) => Object.assign({}, x)); if (i >= 0) l.splice(i, 1); if (t) l.push(t); c[KEY[k]] = tidy(l, k); if (!c[KEY[k]].length) delete c[KEY[k]]; else sync(c, k, today); return list(c, k); }
  /* 다른 곳(기본정보 고치기, 서류 올리기)에서 지금 값을 바꾼 뒤에 부른다: 이력을 쓰는 수급자면 지금 인정기간을 이력에도 적는다 */
  function touch(c, src, today) { if (!has(c, 'grade') || !ok(c.certFrom) || !c.grade) return; const at = c.certs.find((t) => t.from === c.certFrom); if (at && at.grade === c.grade && (at.full || at.to) === (c.certTo || '') && (at.seq || '') === (c.issueNo || '') && (!at.sn || at.sn === (c.seqNo || ''))) return;
    if (at && at.grade !== c.grade && c.history.some((h) => h.field === 'grade' && h.at > c.certFrom && h.to === c.grade)) { return; }
    edit(c, 'grade', at ? c.certs.indexOf(at) : -1, { from: c.certFrom, to: c.certTo || '', grade: c.grade, no: c.no || '', seq: c.issueNo || '', sn: c.seqNo || '', src }, today); }
  // 갱신한 인정서까지 보았을 때 인정이 끝나는 날
  const until = (c) => (Array.isArray(c.certs) ? c.certs : []).reduce((a, t) => ((t.full || t.to || '') > a && t.from <= (a ? move(a, 1) : t.from) ? t.full || t.to : a), c.certTo || '');

  /* 청구한 달마다의 본인부담금 → 부담률. months {ym: [본인부담금, 가산금을 뺀 급여비용]} · nh 공단 구분변경이력 [[from, to, kind, note]] · cf 케어포 목록 [{year, kind}]
     청구한 금액이 먼저다. 바뀐 날은 공단 이력에 그 부담률이 그 무렵 시작한 것이 있으면 그날, 없으면 그달 1일로 본다 */
  const rateOf = (self, base) => { if (!(base > 0)) return null; const p = self / base * 100, hit = [0, 6, 9, 15].find((r) => Math.abs(r - p) <= 0.3); if (hit !== undefined) return hit; const near = [6, 9, 15].find((r) => p < r && r - p <= 1.5); return near === undefined ? null : near; };
  function copayFrom(months, nh, cf) {
    const out = [], N = (nh || []).filter((x) => ok(x[0]) && x[2]).slice().sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)), last = (ym) => move(`${Number(ym.slice(5)) === 12 ? Number(ym.slice(0, 4)) + 1 : ym.slice(0, 4)}-${String(Number(ym.slice(5)) % 12 + 1).padStart(2, '0')}-01`, -1);
    const yms = Object.keys(months || {}).sort().map((ym) => [ym, rateOf(months[ym][0], months[ym][1])]).filter((x) => x[1] !== null); let was = null, seen = '';
    const noteOf = (kind, a, b) => (N.find((x) => x[2] === kind && x[3] && x[0] <= b && (!x[1] || x[1] >= a)) || [])[3] || '';
    yms.forEach(([ym, r]) => { const kind = KIND[r]; if (was !== kind) { const lo = seen ? move(last(seen), 1) : '', hit = N.filter((x) => x[2] === kind && x[0] <= last(ym) && x[0] >= lo && (seen || !x[1] || x[1] >= `${ym}-01`)); const at = hit.length ? hit[seen ? 0 : hit.length - 1][0] : `${ym}-01`; out.push({ from: at, to: '', kind, note: noteOf(kind, `${ym}-01`, last(ym)), src: hit.length ? '공단 청구·구분변경이력' : '공단 청구확정내역' }); was = kind; } seen = ym; });
    // 청구가 없는 때: 공단 이력을 쓴다. 같은 날 시작한 것이 서로 다르면 알 수 없으므로 쓰지 않는다
    const lone = N.filter((x) => !N.some((y) => y !== x && y[0] === x[0] && y[2] !== x[2])); let doubt = N.length > 0 && !lone.length && !yms.length;
    const edge = yms.length ? last(yms[yms.length - 1][0]) : ''; lone.filter((x) => x[0] > edge).forEach((x) => { if (was !== x[2]) { out.push({ from: x[0], to: '', kind: x[2], note: x[3] || '', src: '공단 구분변경이력' }); was = x[2]; } });
    if (!out.length) (cf || []).slice().sort((a, b) => a.year - b.year).forEach((x) => { if (was !== x.kind) { out.push({ from: `${x.year}-01-01`, to: '', kind: x.kind, src: '케어포 목록' }); was = x.kind; doubt = false; } });
    return { terms: tidy(out, 'copay'), doubt };
  }
  /* 넣어 둔 청구 기록(months[ym].claimed)과 공단·케어포 근거(copayNh, copayCf)로 부담률 이력을 다시 만든다. 직접 적은 것과 서류에서 읽은 것은 그대로 둔다 → { changed, doubt: [수급자] } */
  function rebuild(data, today, ids) {
    const by = {}, r = { changed: 0, doubt: [] }; Object.keys(data.months || {}).forEach((ym) => { const box = (data.months[ym] || {}).claimed; if (box) Object.keys(box).forEach((id) => { const s = [0, 0]; Object.values(box[id]).forEach((x) => { s[0] += x[1]; s[1] += x[0] - (x[2] || 0); }); (by[id] = by[id] || {})[ym] = s; }); });
    (data.clients || []).forEach((c) => { if ((ids && !ids.has(c.id)) || (!by[c.id] && !(c.copayNh || []).length && !(c.copayCf || []).length)) return;
      const got = copayFrom(by[c.id], c.copayNh, c.copayCf); if (got.doubt) r.doubt.push(c); const mine = (Array.isArray(c.copayTerms) ? c.copayTerms : derive(c, 'copay')).filter((t) => rank(t.src) >= 4 && t.from); if (!got.terms.length && !mine.length) return;
      const next = tidy(got.terms.concat(mine), 'copay'), was = JSON.stringify(c.copayTerms || []); if (JSON.stringify(next) === was) return; c.copayTerms = next; sync(c, 'copay', today); r.changed += 1; });
    return r;
  }
  LTC.terms = { KEY, RATE, KIND, rank, list, add, edit, sync, touch, tidy, derive, until, has, rateOf, copayFrom, rebuild, nowOf, move };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
