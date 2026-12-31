/* 장기요양급여 제공기록지(별지 제12호·제13호서식)의 칸. 태그로 들어온 글에서 분·상태·횟수를 읽고, 태그가 없는 방문은 손으로 적은 것을 쓴다.
   시간·상태·횟수·특이사항은 방문의 note 한 줄에 태그 자료와 같은 모양으로 남겨 다른 기록이 그대로 읽는다. 한 일·목욕 방법·서명은 rec에 둔다. 화면과 무관한 순수 함수만 둔다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {}, DAY = 864e5;
  const DID = ['신체활동', '인지자극활동', '일상생활 함께하기', '인지행동변화 관리', '정서지원', '가사 및 일상생활'], STATE = ['신체기능', '식사기능', '인지기능'], HOW = ['호전', '유지', '악화'];
  const ITEMS = ['개인위생', '몸 씻기 도움', '식사 도움', '체위변경', '이동 도움', '화장실 이용하기', '식사준비·청소·세탁', '개인활동지원(외출 동행)'];   // 앞 6가지는 신체활동, 뒤 2가지는 가사 및 일상생활
  const BATH = { place: ['차량내 목욕', '가정내 목욕', '가정내(이동식)욕조', '장기요양기관', '대중목욕탕'], way: ['전신 입욕', '침상', '목욕의자'], pre: ['배뇨·배변', '욕창', '얼굴색·피부색'], post: ['얼굴색·피부색', '몸단장', '주변정리'] };
  const blank = () => ({ did: {}, state: {}, wet: 0, soil: 0, memo: '', it: [], place: '', way: [], pre: [], post: [], sg: {}, by: '' });
  const clean = (d) => (/^[ML\d ]{4,9000}$/.test(d || '') ? d : '');   // 서명 획: 숫자와 M·L만
  function of(p) { const v = LTC.gather.visitOf((p || {}).note), r = (p || {}).rec || {}; const own = /특이사항:\s*([\s\S]*)$/.exec((p || {}).note || ''); return Object.assign(blank(), v, own ? { memo: own[1].trim() } : {}, r, { sg: Object.fromEntries(Object.entries(r.sg || {}).filter(([, d]) => clean(d))) }); }
  /* ---------- 체크 칸: 그날 유효한 급여제공계획대로 ----------
     어느 일이 어느 칸인지는 서식 뒤쪽 '급여제공 세부내용'을 따른다. 복약·관절운동·낙상예방처럼 서식에 칸이 없는 일은 체크하지 않는다 */
  const RULES = [[5, /이동\s*변기|화장실|배뇨|배변|배설|기저귀|요루|도뇨/], [1, /몸\s*씻기|^목욕/], [0, /세면|세수|양치|구강|틀니|머리|단장|손발톱|면도|외모|옷/], [2, /식사|식단|수분|반찬|경관영양|영양물|음식/], [3, /체위|일어나\s*앉/], [4, /부축|휠체어|보행|보조기구|^이동/]];
  function itemOf(area, need) {
    const a = String(area || ''), t = String(need || '').trim(); if (/일상생활|가사/.test(a)) return /장보기|동행|산책/.test(t) ? 7 : /취사|식사|세탁|빨래|청소|정돈|환경|설거지/.test(t) ? 6 : -1; if (/개인활동/.test(a)) return 7; if (!/신체/.test(a)) return -1;
    const r = RULES.find(([, re]) => re.test(t)); return r ? r[0] : -1;
  }
  /* 한 수급자의 계획들 → [{ bath, from, to, it, way, pre, post }]. 적용기간은 계획의 '적용기간' 칸, 없으면 작성일부터 */
  function plansOf(data, cid) {
    const iso = (s) => (String(s || '').match(/\d{4}\D{1,2}\d{1,2}\D{1,2}\d{1,2}/g) || []).map((x) => x.split(/\D+/)).map((x) => `${x[0]}-${x[1].padStart(2, '0')}-${x[2].padStart(2, '0')}`), out = [];
    ((data || {}).notes || []).forEach((r) => { if (r.type !== 'plan' || r.clientId !== cid || !r.form) return; const at = (re) => { const k = Object.keys(r.form).find((x) => re.test(x)); return Array.isArray(r.form[k]) ? r.form[k] : []; }, made = at(/급여제공계획작성$/), svc = {}; let a = [r.kind || '방문요양', ''];
      at(/급여제공계획내용$/).forEach((x) => { a = [x[0] || a[0], x[1] || (x[0] ? '' : a[1])]; const bath = /목욕/.test(a[0]), g = svc[bath] = svc[bath] || { bath, it: new Set(), t: '' }; if (bath) g.t += ` ${x[3] || ''} ${x[4] || ''}`; else { const i = itemOf(a[1], x[3]); if (i >= 0) g.it.add(i); } });
      Object.values(svc).forEach((g) => { const m = made.find((x) => /목욕/.test(x[0] || r.kind || '') === g.bath) || [], d = iso(m[3]), t = g.t; out.push({ bath: g.bath, from: d[0] || r.date, to: d[1] || '', it: [...g.it].sort(), way: [/전신/.test(t) && BATH.way[0], /침상/.test(t) && BATH.way[1], /목욕\s*의자/.test(t) && BATH.way[2]].filter(Boolean), pre: [/목욕 전.*(배뇨|배변)/.test(t) && BATH.pre[0], /목욕 전.*욕창/.test(t) && BATH.pre[1], /목욕 전.*(피부|얼굴)/.test(t) && BATH.pre[2]].filter(Boolean), post: [/(목욕 후|뒷정리).*(피부색|얼굴색)/.test(t) && BATH.post[0], /옷\s*갈아|로션|몸단장/.test(t) && BATH.post[1], /정리\s*정돈|뒷정리|주변\s*정리/.test(t) && BATH.post[2]].filter(Boolean) }); }); });
    return out.sort((x, y) => y.from.localeCompare(x.from));
  }
  const planOn = (plans, p) => (plans || []).find((x) => x.bath === (p.service === 'bath') && x.from && x.from <= p.date && (!x.to || p.date <= x.to)) || null;
  /* 기록지 칸에 계획의 체크를 더한다. 손으로 고쳐 저장한 것(rec.ck)과 이미 체크한 칸은 그대로. 기록에 시간이 있으면 시간이 있는 갈래만 체크한다 */
  function withPlan(p, plans) {
    const v = of(p), r = (p || {}).rec || {}, g = !p || p.service === 'nurse' || r.ck ? null : planOn(plans, p); if (!g) return v;
    if (g.bath) { ['way', 'pre', 'post'].forEach((k) => { if (!v[k].length && g[k].length) { v[k] = g[k].slice(); v.plan = g.from; } }); return v; }
    if ((v.it.length && !p.af) || !g.it.length) return v; const timed = sum(v) > 0, ok = (i) => !timed || Number(v.did[DID[i < 6 ? 0 : 5]]) > 0, it = g.it.filter(ok); if (it.length) { v.it = it; v.plan = g.from; } return v;
  }
  const has = (p) => { if (!p) return false; if (p.rec) return true; const v = LTC.gather.visitOf(p.note); return !!(Object.keys(v.did).length || Object.keys(v.state).length || v.memo); };
  /* 태그 자료와 같은 모양의 한 줄 */
  function noteOf(v, bath) {
    const did = bath ? [v.place, ...(v.way || [])].filter(Boolean) : DID.filter((k) => Number(v.did[k])).map((k) => `${k} ${Number(v.did[k])}분`), st = bath ? [] : STATE.filter((k) => v.state[k]).map((k) => `${k} ${v.state[k]}`).concat(Number(v.soil) ? `대변 실수 ${Number(v.soil)}회` : [], Number(v.wet) ? `소변 실수 ${Number(v.wet)}회` : []);
    return [did.join(', '), st.join(', '), v.memo && `특이사항: ${v.memo}`].filter(Boolean).join(' / ');
  }
  const kindOf = (p) => (p.service === 'bath' ? 'bath' : p.service === 'nurse' ? 'nurse' : 'care'), at = (p) => p.date + (p.from || p.time || '');
  /* 바로 앞 방문에서 가져올 것: 한 일, 시간, 상태. 실수 횟수와 특이사항, 서명은 그날 것이라 비운다 */
  function before(data, p) {
    let hit = null; Object.keys(data.months || {}).filter((ym) => ym <= p.date.slice(0, 7)).forEach((ym) => ((data.months[ym] || {}).plans || []).forEach((q) => { if (q.id !== p.id && q.clientId === p.clientId && q.done && kindOf(q) === kindOf(p) && at(q) < at(p) && has(q) && (!hit || at(q) > at(hit))) hit = q; }));
    if (!hit) return null; const v = of(hit); return { from: hit.date, v: Object.assign(v, { wet: 0, soil: 0, memo: '', sg: {}, by: '' }) };
  }
  const sum = (v) => DID.reduce((a, k) => a + (Number(v.did[k]) || 0), 0);
  const weekOf = (d) => { const t = Date.parse(`${d}T00:00:00Z`), w = (new Date(t).getUTCDay() + 6) % 7; return new Date(t - w * DAY).toISOString().slice(0, 10); }, plus = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
  /* 손으로 쓴 기록지는 한 주(월~일)에 한 번 이상 드린다(고시 제7조제2항). 끝난 주 가운데 아직 드리지 않은 것 */
  const HAND = ['직접 드림', '우편', '문자·카카오톡', '이메일', '팩스'], day = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : '');
  /* 드린 기록 한 줄. 옛 기록은 날짜 글 하나, 지금은 { on 드린 날, how, by 드린 직원, to 받은 분, sg 서명 } */
  function gaveOf(v) {
    if (!v || typeof v === 'string') return { on: day(v) }; const o = { on: day(v.on) }, s = (x) => String(x || '').trim().slice(0, 60); if (!o.on) return o;
    if (HAND.includes(v.how)) o.how = v.how; ['by', 'to'].forEach((k) => { if (s(v[k])) o[k] = s(v[k]); }); if (clean(v.sg)) o.sg = clean(v.sg); return o;
  }
  /* 수기 기록지인지: fill 청구 시각으로 채운 것, sent 전송내역에 '직접'으로 표시된 것, own 태그 없이 직접 쓴 것. 태그로 전송한 것과 내용이 없는 방문은 '' */
  const byHand = (p) => (!p || !p.done || p.service === 'nurse' ? '' : p.af ? 'fill' : p.rf ? (p.hand ? 'sent' : '') : has(p) ? 'own' : '');
  /* 가족 요양보호사가 가족인 수급자에게 제공한 것(가족요양과 그 직원이 간 목욕)은 드리지 않아도 된다. 수급자나 보호자가 달라고 하면 드린다(세부사항 제2조제2항) → 그 주가 모두 그런 방문이면 free */
  function toGive(data, ym, today) {
    const m = (data.months || {})[ym] || {}, by = {}, fam = new Set((m.plans || []).filter((p) => p.service === 'family').map((p) => `${p.clientId}|${p.staffId}`)), kin = (p) => p.service === 'family' || (p.service === 'bath' && [p.staffId, p.staffId2].some((s) => s && fam.has(`${p.clientId}|${s}`))); (m.plans || []).forEach((p) => { if (!p.done || (p.rf ? !p.hand : !p.rec)) return; const w = weekOf(p.date), k = `${p.clientId}|${w}`; (by[k] = by[k] || { key: k, clientId: p.clientId, week: w, end: plus(w, 6), ids: [], dates: [], free: true }).ids.push(p.id); if (!kin(p)) by[k].free = false; if (!by[k].dates.includes(p.date)) by[k].dates.push(p.date); });
    return Object.values(by).map((x) => Object.assign(x, { dates: x.dates.sort(), gave: gaveOf((m.gave || {})[x.key]).on, given: gaveOf((m.gave || {})[x.key]) })).filter((x) => x.gave || x.end < today).sort((a, b) => a.week.localeCompare(b.week));
  }
  /* 태그를 올린 달에 태그도 기록지도 없는 방문 */
  const noSheet = (data, ym) => { const l = ((data.months || {})[ym] || {}).plans || []; return l.some((p) => p.rf) ? l.filter((p) => p.done && !p.rf && p.service !== 'nurse' && !has(p)) : []; };
  /* 수급자 댁에 둘 빈 기록지: 그달 이용하는 분의 급여와 요양보호사마다 한 줄 → [{ id, clientId, b, who: [직원] }]
     그달 일정이 없으면 청구한 방문, 그것도 없으면 앞의 석 달에서 가장 가까운 달을 본다. 처음 오신 분은 요양보호사 이름을 비워 둔다 */
  function blanks(data, ym) {
    const first = `${ym}-01`, last = plus(`${plus(first, 31).slice(0, 7)}-01`, -1), back = [ym]; while (back.length < 4) back.push(plus(`${back[back.length - 1]}-01`, -1).slice(0, 7));
    const box = (s) => (s === 'bath' ? 'bath' : 'care'), group = (l) => { const o = {}; (l || []).forEach((x) => { if (x.service !== 'nurse') (o[x.clientId] = o[x.clientId] || []).push(x); }); return o; }, by = back.map((k) => { const m = (data.months || {})[k] || {}; return [group(m.plans), group(m.visits)]; }), staff = {}, out = [];
    (data.staff || []).forEach((s) => { staff[s.id] = s; });
    (data.clients || []).forEach((c) => {
      const w = c.flow || {}, end = (w.end || {}).date || c.leave || '', start = (w.service || {}).date || '', h = LTC.clientFlow ? LTC.clientFlow.holdOn(c, last) : null; if (!c.name || (end && end < first) || (start && start > last) || (h && h.from <= first)) return;
      const hit = by.map(([p, v]) => p[c.id] || v[c.id]).find(Boolean), rows = {}, add = (b, who) => { const id = `${c.id}|${b}|${who.join('+')}`; rows[id] = { id, clientId: c.id, b, who }; };
      if (hit) hit.forEach((x) => add(box(x.service), [x.staffId, x.staffId2].filter((s) => s && staff[s] && !(staff[s].leave && staff[s].leave < first)).sort()));
      else { const r = (c.routine || []).filter((x) => x.service && x.service !== 'nurse'); if (r.length) r.forEach((x) => add(box(x.service), [])); else if ((start || (w.contract || {}).date || '') >= `${back[1]}-01`) add('care', []); }
      const l = Object.values(rows); l.filter((r) => r.who.length || !l.some((x) => x.b === r.b && x.who.length)).forEach((r) => out.push(r));   // 이름 빈 줄은 다른 줄이 없을 때만
    });
    return out;
  }
  LTC.careRec = { blanks, itemOf, plansOf, planOn, withPlan, DID, STATE, HOW, ITEMS, BATH, HAND, gaveOf, of, has, noteOf, before, sum, clean, toGive, byHand, noSheet, weekOf, plus, blank };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
