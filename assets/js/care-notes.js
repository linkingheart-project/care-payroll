/* 수급자 기록 묶음: 기초평가(낙상·욕창·인지·욕구사정), 상담일지, 안내사항 제공. 화면과 무관한 순수 함수만 둔다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  const AREAS = ['신체 상태', '질병', '인지 상태', '의사소통', '영양 상태', '가족 및 환경', '주관적 욕구', '자원 이용', '총평'];
  // every: half(반기 1회) · year(연 1회) · month(월 1회) · once(한 번)
  const TYPES = {
    fall: { label: '낙상위험도', tab: 'assess', every: 'half', score: [0, 40], judge: (s) => (s >= 11 ? '고위험' : s >= 5 ? '위험' : '낮음'), hint: '11점 이상 고위험, 5~10점 위험, 4점 이하 낮음' },
    sore: { label: '욕창위험도', tab: 'assess', every: 'half', score: [6, 23], judge: (s) => (s <= 12 ? '고위험' : s <= 18 ? '위험' : '낮음'), hint: '12점 이하 고위험, 13~18점 위험, 19점 이상 낮음' },
    cog: { label: '인지기능', tab: 'assess', every: 'half', score: [0, 30], results: ['정상', '저하의심', '치매진단'] },
    need: { label: '욕구사정', tab: 'assess', every: 'year', areas: AREAS },
    consult: { label: '상담일지', tab: 'consult', every: 'month', kinds: ['방문상담(요양)', '상담(목욕)', '직원변경 상담'], methods: ['방문', '전화'] },
    guide: { label: '안내사항 제공', tab: 'guide', every: 'once', kinds: ['수급자 안전관리 자료', '직원인권 보호지침'] },
  };
  const TABS = [['assess', '기초평가'], ['consult', '상담일지'], ['guide', '안내사항']];
  const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
  const t = (v) => String(v == null ? '' : v).trim();
  const key = (s) => t(s).replace(/\s/g, '');
  const periodOf = (type, date) => { const e = (TYPES[type] || {}).every; return e === 'half' ? `${date.slice(0, 4)}-${Number(date.slice(5, 7)) <= 6 ? 'H1' : 'H2'}` : e === 'month' ? date.slice(0, 7) : e === 'year' ? date.slice(0, 4) : ''; };

  /* 한 건을 반듯하게. 종류·수급자·날짜가 없으면 null */
  function clean(r) {
    const T = TYPES[r.type];
    if (!T || !r.clientId || !isDate(r.date)) return null;
    const out = { id: r.id || '', clientId: r.clientId, type: r.type, date: r.date, staffId: r.staffId || '', text: t(r.text) };
    if (T.score) { const n = Number(r.score); if (t(r.score) !== '' && Number.isFinite(n)) out.score = Math.round(n); out.result = T.judge && out.score !== undefined ? T.judge(out.score) : (T.results || []).includes(r.result) ? r.result : t(r.result); }
    if (T.kinds) out.kind = T.kinds.includes(r.kind) ? r.kind : T.kinds[0];
    if (T.methods) { out.method = T.methods.includes(r.method) ? r.method : T.methods[0]; out.to = t(r.to); out.action = t(r.action); }
    if (r.type === 'guide') out.to = t(r.to);
    if (T.areas) { out.areas = {}; T.areas.forEach((a) => { const v = t((r.areas || {})[a]); if (v) out.areas[a] = v; }); }
    return out;
  }
  /* 넣기·고치기 → 새 목록. 같은 id면 바꾼다 */
  function put(list, rec, newId) {
    const c = clean(rec); if (!c) return null;
    if (!c.id) c.id = newId();
    return { list: (list || []).filter((x) => x.id !== c.id).concat(c), rec: c };
  }
  const summaryOf = (r) => { const T = TYPES[r.type]; return T.score ? [r.score !== undefined ? `${r.score}점` : '', r.result].filter(Boolean).join(' ') : T.areas ? `작성 ${Object.keys(r.areas || {}).length}/${T.areas.length}` : r.type === 'consult' ? `${r.kind} · ${r.method}` : r.kind; };
  /* 기록을 넣으면 수급자 전 과정의 날짜도 맞춘다(더 최근일 때만) → 바뀌었는지 */
  function touchFlow(client, rec) {
    const id = rec.type === 'consult' ? 'visit' : TYPES[rec.type].tab === 'assess' ? 'assess' : '';
    if (!id) return false;
    const old = (client.flow || {})[id];
    if (old && old.date >= rec.date) return false;
    client.flow = Object.assign({}, client.flow, { [id]: { date: rec.date, memo: `${TYPES[rec.type].label} 기록` } });
    return true;
  }

  /* ---------- 엑셀 ---------- */
  const HEAD = ['수급자명', '장기요양인정번호', '종류', '날짜', '작성자', '구분', '방법', '대상', '점수', '결과', '내용', '조치·급여반영'].concat(AREAS.map((a) => `욕구사정: ${a}`));
  const typeOf = (v) => { const k = key(v); return Object.keys(TYPES).find((id) => key(TYPES[id].label) === k || (k && key(TYPES[id].label).startsWith(k.slice(0, 2)))) || ''; };
  const dayOf = (v) => { const s = t(v); if (/^\d{5}(\.\d+)?$/.test(s)) return new Date(Math.round((Number(s) - 25569) * 86400000)).toISOString().slice(0, 10); const m = /(\d{4})[-./]\s*(\d{1,2})[-./]\s*(\d{1,2})/.exec(s); return m ? `${m[1]}-${String(m[2]).padStart(2, '0')}-${String(m[3]).padStart(2, '0')}` : ''; };
  const template = () => [HEAD, ['강보리', 'L0000001234', '상담일지', '2026-01-15', '윤새봄', '방문상담(요양)', '방문', '보호자', '', '', '식사량이 줄어 죽으로 바꾸기로 함', '급여제공계획에 반영'], ['강보리', 'L0000001234', '낙상위험도', '2026-01-15', '윤새봄', '', '', '', '11', '', '', '']];
  function rowsOf(list, clients, staff) {
    const cn = (id) => clients.find((c) => c.id === id) || {}, sn = (id) => (staff.find((s) => s.id === id) || {}).name || '';
    return [HEAD].concat((list || []).slice().sort((a, b) => (cn(a.clientId).name || '').localeCompare(cn(b.clientId).name || '', 'ko') || a.date.localeCompare(b.date)).map((r) => [cn(r.clientId).name || '', cn(r.clientId).no || '', TYPES[r.type].label, r.date, sn(r.staffId), r.kind || '', r.method || '', r.to || '', r.score === undefined ? '' : r.score, r.result || '', r.text || '', r.action || ''].concat(AREAS.map((a) => (r.areas || {})[a] || ''))));
  }
  /* 올린 표 → 넣을 것. 같은 수급자·종류·구분·날짜가 이미 있으면 넣지 않는다 → {list, add, same, unknown: [이름], bad} */
  function merge(list, rows, clients, staff, newId) {
    const at = rows.findIndex((r) => r.some((c) => key(c) === '수급자명') && r.some((c) => key(c) === '종류'));
    const res = { list: (list || []).slice(), add: 0, same: 0, unknown: [], bad: 0 };
    if (at < 0) return Object.assign(res, { noHead: true });
    const head = rows[at].map(key), col = (name) => head.indexOf(key(name)), get = (r, name) => (col(name) < 0 ? '' : t(r[col(name)]));
    rows.slice(at + 1).forEach((r) => {
      const name = get(r, '수급자명'); if (!name) return;
      const no = get(r, '장기요양인정번호'), cs = clients.filter((c) => (no && c.no === no) || (!no && key(c.name) === key(name)) || (no && !c.no && key(c.name) === key(name)));
      if (cs.length !== 1) { if (!res.unknown.includes(name)) res.unknown.push(name); return; }
      const ss = staff.filter((s) => key(s.name) === key(get(r, '작성자')));
      const areas = {}; AREAS.forEach((a) => { areas[a] = get(r, `욕구사정: ${a}`); });
      const rec = clean({ clientId: cs[0].id, type: typeOf(get(r, '종류')), date: dayOf(get(r, '날짜')), staffId: ss.length === 1 ? ss[0].id : '', kind: get(r, '구분'), method: get(r, '방법'), to: get(r, '대상'), score: get(r, '점수'), result: get(r, '결과'), text: get(r, '내용'), action: get(r, '조치·급여반영'), areas });
      if (!rec) { res.bad += 1; return; }
      if (res.list.some((x) => x.clientId === rec.clientId && x.type === rec.type && (x.kind || '') === (rec.kind || '') && x.date === rec.date)) { res.same += 1; return; }
      rec.id = newId(); res.list.push(rec); res.add += 1; touchFlow(cs[0], rec);
    });
    return res;
  }

  LTC.notes = { TYPES, TABS, AREAS, HEAD, clean, put, periodOf, summaryOf, touchFlow, template, rowsOf, merge };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
