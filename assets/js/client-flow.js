/* 수급자 전 과정: 상담부터 종결까지 열 단계와 할 일. 화면과 무관한 순수 함수만 둔다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  const STAGES = [
    ['consult', '상담·접수', '이용 상담을 하고 접수한 날'],
    ['contract', '계약', '장기요양급여 이용 계약을 맺은 날'],
    ['assess', '욕구사정·위험도', '욕구사정과 낙상·욕창 위험도를 평가한 날'],
    ['plan', '급여제공계획', '급여제공계획서를 세우고 설명한 날'],
    ['service', '서비스', '첫 서비스를 시작한 날'],
    ['visit', '방문상담', '가장 최근에 방문(전화) 상담을 한 날'],
    ['claim', '청구·수납', '가장 최근에 청구하고 본인부담금을 받은 날'],
    ['review', '재사정·결과평가', '가장 최근에 재사정과 급여제공 결과평가를 한 날'],
    ['renew', '인정 갱신', '인정 유효기간을 갱신한 날'],
    ['end', '종결', '이용을 마친 날'],
  ].map(([id, label, hint]) => ({ id, label, hint }));
  const RENEW_DAYS = 90; // 인정 유효기간이 이만큼 남으면 알린다

  const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
  const dayNo = (s) => { const [y, m, d] = s.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400000); };
  // today부터 date까지 남은 날. 지났으면 음수, 날짜가 없으면 null
  const daysTo = (date, today) => (isDate(date) && isDate(today) ? dayNo(date) - dayNo(today) : null);
  const doneAt = (c, id) => { const r = (c.flow || {})[id]; return r && isDate(r.date) ? r.date : ''; };
  const ended = (c) => !!doneAt(c, 'end');
  const endOfCert = (c) => (LTC.terms ? LTC.terms.until(c) : c.certTo);   // 갱신한 인정서를 미리 넣었으면 그 끝까지

  /* 단계마다 done(기록함) · now(지금 할 차례) · due(기한이 다가옴) · todo(아직) */
  function states(c, today) {
    const left = daysTo(endOfCert(c), today), over = ended(c);
    let found = false;
    return STAGES.map((s) => {
      const date = doneAt(c, s.id);
      let state = date ? 'done' : 'todo';
      if (s.id === 'renew') {
        // 갱신한 뒤에 넣은 새 유효기간이 넉넉하면 끝난 것으로 본다
        if (!over && left !== null && left <= RENEW_DAYS) state = 'due';
      } else if (s.id !== 'end' && !date && !found && !over) { state = 'now'; found = true; }
      return { id: s.id, label: s.label, hint: s.hint, date, memo: ((c.flow || {})[s.id] || {}).memo || '', state };
    });
  }

  /* 이 수급자에게 지금 해야 할 일. level: err(바로 고칠 것) · warn(기한이 다가옴) · info(다음 단계 안내) */
  function todos(c, today) {
    if (ended(c)) return [];
    const out = [], left = daysTo(endOfCert(c), today);
    if (!c.grade) out.push({ level: 'err', text: '등급이 비어 있습니다' });
    if (!c.copay) out.push({ level: 'err', text: '본인부담 구분이 비어 있습니다' });
    if (left !== null && left < 0) out.push({ level: 'err', text: `인정 유효기간이 ${-left}일 지났습니다 (${c.certTo})` });
    else if (left !== null && left <= RENEW_DAYS) out.push({ level: 'warn', text: `인정 유효기간이 ${left}일 남았습니다 (${c.certTo})` });
    const now = states(c, today).find((s) => s.state === 'now');
    if (now) out.push({ level: 'info', text: `다음 단계: ${now.label}` });
    return out;
  }

  // end(종결) · err · warn · ok
  function status(c, today) {
    if (ended(c)) return 'end';
    const t = todos(c, today);
    return t.some((x) => x.level === 'err') ? 'err' : t.some((x) => x.level === 'warn') ? 'warn' : 'ok';
  }

  /* 보류: 장기입원이나 수급자(보호자) 요청으로 급여를 잠시 멈춘 동안. flow.hold {date 보류일, why, memo}는 지금, flow.holds [{from, to 재개일, why, memo}]는 지난 것. 재개일부터는 보류가 아니다 */
  const HOLD_WHY = ['장기입원', '수급자(보호자) 요청'];
  const holdsOf = (c) => { const f = (c || {}).flow || {}; return (Array.isArray(f.holds) ? f.holds : []).concat(f.hold && isDate(f.hold.date) ? [{ from: f.hold.date, to: '', why: f.hold.why || '', memo: f.hold.memo || '' }] : []); };
  const holdOn = (c, day) => holdsOf(c).find((h) => h.from <= day && !(h.to && h.to <= day)) || null;
  const holdAll = (c, a, z) => holdsOf(c).some((h) => h.from <= a && !(h.to && h.to <= z));   // 기간 내내 보류
  const holdPart = (c, a, z) => holdsOf(c).some((h) => h.from <= z && !(h.to && h.to <= a));   // 기간에 보류한 날이 있음
  const resume = (flow, date) => { const f = Object.assign({}, flow), h = f.hold; delete f.hold; f.holds = (f.holds || []).concat({ from: h.date, to: date, why: h.why, memo: h.memo || '' }); return f; };
  /* 넣으려는 보류가 맞는가 → 안내 글 또는 ''. i: 고치는 지난 보류의 차례, 지금 보류면 -1 */
  function holdBad(c, i, x) {
    const f = c.flow || {}, s = doneAt(c, 'service') || doneAt(c, 'contract'), rest = (f.holds || []).filter((h, k) => k !== i).concat(i >= 0 && f.hold ? [{ from: f.hold.date, to: '' }] : []);
    if (s && x.from < s) return '보류일이 급여 시작일보다 빠릅니다.';
    if (x.to && x.to <= x.from) return '재개일은 보류일보다 뒤여야 합니다.';
    if (rest.some((h) => (!x.to || h.from < x.to) && (!h.to || h.to > x.from))) return '다른 보류 기간과 겹칩니다.';
    return '';
  }

  /* 다시 이용 시작(재입소): 지난 이용 기간과 그때의 단계 기록을 past에 남기고, 새 계약일부터 단계를 다시 밟는다 */
  function reopen(c, date) {
    const flow = c.flow || {}, from = doneAt(c, 'service') || doneAt(c, 'contract') || doneAt(c, 'consult');
    const past = (Array.isArray(c.past) ? c.past : []).concat({ from, to: doneAt(c, 'end'), flow });
    return Object.assign({}, c, { past, flow: isDate(date) ? { contract: { date, memo: '다시 이용 시작' } } : {} });
  }

  /* 등급·본인부담 구분·인정 유효기간이 바뀌면 이력에 남긴다(처음 넣는 것은 남기지 않는다) → 남긴 건수 */
  const TRACK = [['grade', '등급'], ['copay', '본인부담 구분'], ['certTo', '인정 유효기간 끝']];
  function track(c, next, today) {
    let n = 0;
    TRACK.forEach(([k, label]) => { const from = c[k] || '', to = next[k] || ''; if (from && to && from !== to) { c.history = (c.history || []).concat({ at: today, field: k, label, from, to }); n += 1; } });
    return n;
  }
  /* 등급·본인부담 구분이 바뀐 것을 적용일과 함께 이력에 넣는다. entries: [{at, to}] 같은 적용일이 있으면 바꾼다.
     full이면 이 목록이 처음부터의 이력이라고 보고, 아니면 이력이 없던 수급자의 지금 값을 '바뀌기 전 값'으로 둔다. → 새로 생긴 변경 건수 */
  const TERM = { grade: '등급', copay: '본인부담 구분' };
  function logTerms(c, field, entries, today, src, full) {
    if (LTC.terms && LTC.terms.has(c, field)) {   // 이력 표를 쓰는 수급자: 표에 넣고 거기에서 history를 다시 만든다
      const T = LTC.terms, n0 = (c.history || []).filter((x) => x.field === field).length, l = (entries || []).filter((e) => isDate(e.at) && e.to);
      if (l.length) T.add(c, field, l.map((e) => (field === 'copay' ? { from: e.at, to: '', kind: e.to, src: src || '' } : (() => { const at = c.certs.filter((t) => t.from <= e.at).pop() || {}; return { from: e.at, to: at.full || at.to || '', grade: e.to, no: at.no || c.no || '', seq: at.seq || '', src: src || '' }; })())), today); else T.sync(c, field, today);
      return Math.max(0, (c.history || []).filter((x) => x.field === field).length - n0);
    }
    const all = Array.isArray(c.history) ? c.history : [], mine = all.filter((x) => x.field === field && isDate(x.at)), rest = all.filter((x) => !(x.field === field && isDate(x.at)));
    const before = mine.length, was = mine.length ? '' : (full ? '' : c[field] || '');
    (entries || []).filter((e) => isDate(e.at) && e.to).forEach((e) => { const old = mine.find((x) => x.at === e.at); if (old) old.to = e.to; else mine.push({ at: e.at, field, label: TERM[field], from: '', to: e.to, src: src || '' }); });
    mine.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
    const out = []; mine.forEach((x) => { const prev = out[out.length - 1]; if (prev ? prev.to === x.to : was && was === x.to) return; out.push(Object.assign({}, x, { from: prev ? prev.to : was || x.from || '' })); });
    c.history = rest.concat(out).sort((a, b) => String(a.at).localeCompare(String(b.at)));
    const now = out.filter((x) => x.at <= today).pop() || (out[0] && !c[field] ? out[0] : null); if (now) c[field] = now.to;
    return Math.max(0, out.length - before);
  }
  /* 공단이 확정한 본인부담금 ÷ 한도 안 급여비용 → 그달의 본인부담 구분 (15·9·6·0%). 섞인 달은 '' */
  function copayKindOf(self, base, COPAY) {
    if (!(base > 0)) return '';
    const pct = self / base * 100, hit = Object.keys(COPAY).map((k) => [k, Math.abs(COPAY[k].home - pct)]).sort((a, b) => a[1] - b[1])[0];
    return hit && hit[1] <= 0.6 ? hit[0] : '';
  }
  /* 이미 넣은 청구자료(달마다 공단 확정 본인부담금)를 훑어 본인부담 구분이 달라진 달을 이력에 넣는다. billOf(ym) → 그달 수급자별 계산서 목록. → 바뀐 수급자 수 */
  function scanCopay(data, billsOf, today, COPAY) {
    const seen = {}; let n = 0;
    Object.keys(data.months || {}).sort().forEach((ym) => { const box = (data.months[ym] || {}).copay, fixed = box && box.fixed; if (!fixed || !Object.keys(fixed).length || data.months[ym].claimed || box.scanned === Object.keys(fixed).length) return;
      (billsOf(ym) || []).forEach((b) => { const k = fixed[b.client.id] === undefined ? '' : copayKindOf(fixed[b.client.id], b.home - b.over, COPAY); if (k) (seen[b.client.id] = seen[b.client.id] || []).push({ at: ym + '-01', to: k }); });
      box.scanned = Object.keys(fixed).length; });
    Object.keys(seen).forEach((id) => { const c = data.clients.find((x) => x.id === id); if (c && logTerms(c, 'copay', seen[id], today, '청구자료')) n += 1; });
    return n;
  }
  /* 청구자료(달마다 넣은 방문)에서 그 수급자의 급여 종류와 담당 직원을 찾는다. 고른 달에 없으면 그 앞의 가장 가까운 달, 그것도 없으면 가장 최근 달.
     → { ym, items: [{ service, code, staffIds, count }] } 또는 null. code는 그달에 가장 많이 한 시간 */
  function svcInfo(clientId, months, ym) {
    const has = (k) => ((months[k] || {}).visits || []).some((v) => v.clientId === clientId);
    const keys = Object.keys(months || {}).filter(has).sort(), at = keys.filter((k) => k <= ym).pop() || keys[keys.length - 1];
    if (!at) return null;
    const by = {};
    months[at].visits.filter((v) => v.clientId === clientId).forEach((v) => { const g = by[v.service] = by[v.service] || { service: v.service, codes: {}, staffIds: [], count: 0 }, n = Number(v.count) || 0;
      g.codes[v.code] = (g.codes[v.code] || 0) + n; g.count += n; if (v.staffId && !g.staffIds.includes(v.staffId)) g.staffIds.push(v.staffId); });
    const ORDER = ['care', 'family', 'bath', 'nurse'];
    return { ym: at, items: Object.values(by).sort((a, b) => ORDER.indexOf(a.service) - ORDER.indexOf(b.service)).map((g) => ({ service: g.service, code: Object.keys(g.codes).sort((a, b) => g.codes[b] - g.codes[a])[0] || '', staffIds: g.staffIds, count: g.count })) };
  }
  /* 청구자료에서 그 직원이 맡은 수급자와 서비스를 찾는다(목욕 2인 가운데 두 번째 직원도 포함). 달 고르는 법은 svcInfo와 같다
     → { ym, items: [{ clientId, service, code, count }] } 또는 null */
  function staffInfo(staffId, months, ym) {
    const mine = (v) => v.staffId === staffId || v.staffId2 === staffId, has = (k) => ((months[k] || {}).visits || []).some(mine);
    const keys = Object.keys(months || {}).filter(has).sort(), at = keys.filter((k) => k <= ym).pop() || keys[keys.length - 1];
    if (!at) return null;
    const by = {};
    months[at].visits.filter(mine).forEach((v) => { const k = `${v.clientId}|${v.service}`, g = by[k] = by[k] || { clientId: v.clientId, service: v.service, codes: {}, count: 0 }, n = Number(v.count) || 0; g.codes[v.code] = (g.codes[v.code] || 0) + n; g.count += n; });
    return { ym: at, items: Object.values(by).map((g) => ({ clientId: g.clientId, service: g.service, code: Object.keys(g.codes).sort((a, b) => g.codes[b] - g.codes[a])[0] || '', count: g.count })) };
  }
  /* 가족요양 90분을 산정할 수 있는 사유 (고시 제23조제6항) 와 가족요양 공통 확인 사항 (제23조제2항·제3항) */
  const FAM_WHY = [['spouse65', '65세 이상인 요양보호사가 그 배우자에게 제공'], ['behavior', '수급자에게 폭력성향·피해망상·부적절한 성적 행동 같은 문제행동이 있음 (인정조사표 행동변화영역)']];
  const FAM_CHECK = [['told', '수급자와 요양보호사의 가족관계를 공단에 통보함'], ['job', '요양보호사가 다른 직장에서 월 160시간 이상 일하지 않음을 확인함']];
  const FAM_REL = ['배우자', '자녀', '며느리·사위', '부모', '형제·자매', '손자녀', '그 밖의 친족'];
  const GUARD_REL = FAM_REL.concat(['친구·이웃', '기타']);
  /* 손으로 적은 관계 글자(가족(자녀), 딸, 큰아들, 처 …)를 목록의 항목으로 맞춘다. 못 맞추면 '' */
  function relOf(text) {
    const t = String(text || '').replace(/\s/g, ''); if (!t) return '';
    const hit = GUARD_REL.find((r) => r === t || r.replace(/·/g, '') === t.replace(/[·,\/]/g, '')); if (hit) return hit;
    if (/며느리|사위|자부/.test(t)) return '며느리·사위';
    if (/손자|손녀|손주|외손/.test(t)) return '손자녀';
    if (/배우자|남편|아내|부인|처$|^처|부부/.test(t)) return '배우자';
    if (/형제|자매|남매|누나|언니|오빠|동생|^형$|형님/.test(t)) return '형제·자매';
    if (/자녀|아들|딸|장남|차남|장녀|차녀|삼남|삼녀|막내|^자$|^녀$|\(자\)|\(녀\)/.test(t)) return '자녀';
    if (/부모|아버지|어머니|부친|모친|^부$|^모$/.test(t)) return '부모';
    if (/친구|이웃|지인/.test(t)) return '친구·이웃';
    if (/친척|친족|조카|삼촌|이모|고모|숙부|숙모|시누이|올케|동서|처남|처제|매형|제수|형수/.test(t)) return '그 밖의 친족';
    if (/기타|본인|후견|시설|센터/.test(t)) return '기타';
    return '';
  }
  /* 등록된 수급자 전부: 보호자 관계를 목록 항목으로 맞추고, 가족요양 공통 확인 2개를 체크해 두고(한 번만), 요양보호사와의 관계가 비어 있으면 보호자 관계로 채운다 → 바뀐 수 */
  function famFill(clients) {
    let n = 0;
    (clients || []).forEach((c) => { let hit = false; const r = relOf(c.guardianRel);
      if (r && r !== c.guardianRel) { c.guardianRel = r; hit = true; }
      const f = c.fam || {};
      if (!f.seeded) { c.fam = Object.assign({ type: '', rel: '', why: [] }, f, { check: FAM_CHECK.map((x) => x[0]), seeded: true }); hit = true; }
      if (FAM_REL.includes(r) && c.fam.relFrom !== r) { c.fam.rel = r; c.fam.relFrom = r; hit = true; } // 보호자 관계가 새로 들어오거나 바뀌면 따라간다
      if (hit) n += 1; });
    return n;
  }
  /* 가족요양을 한 적이 있는 분: 통보한 날·확인한 날이 비어 있으면 계약일로, 90분 사유가 비어 있으면 체크해 둔다 → 바뀐 수
     만 65세 이상 요양보호사가 배우자이면 배우자 사유, 그 밖에는 문제행동 사유(whyBy 'rule'). 배우자·관계 없음인데 생년월이 없어 가릴 수 없으면 비워 둔다 */
  function famDays(data) {
    const last = {}, l90 = {}, months = data.months || {}, by = {}; (data.staff || []).forEach((s) => { by[s.id] = s; }); let n = 0;
    Object.keys(months).sort().forEach((ym) => (months[ym].visits || []).forEach((v) => { if (v.service !== 'family') return; last[v.clientId] = ym; if (String(v.code) === '90') { const x = l90[v.clientId]; if (!x || x.ym !== ym) l90[v.clientId] = { ym, ids: [v.staffId] }; else x.ids.push(v.staffId); } }));
    const old65 = (s, ym) => { const m = /^(\d{4})-(\d{2})/.exec((s || {}).birth || ''); return m ? (Number(ym.slice(0, 4)) - m[1]) * 12 + Number(ym.slice(5, 7)) - m[2] >= 780 : null; };
    (data.clients || []).forEach((c) => { const f = c.fam; if (!f || !(f.type || last[c.id])) return; let hit = false; const day = ((c.flow || {}).contract || {}).date || ((c.flow || {}).service || {}).date || '';
      if (day) FAM_CHECK.forEach(([k]) => { if ((f.check || []).includes(k) && !(f.at || {})[k]) { f.at = Object.assign({}, f.at, { [k]: day }); hit = true; } });
      const x = l90[c.id]; if (x && !(f.why || []).length) { const o = x.ids.map((id) => old65(by[id], x.ym)), mate = f.rel === '배우자', why = mate && o.includes(true) ? 'spouse65' : (!mate && f.rel) || !o.some((v) => v !== false) ? 'behavior' : ''; if (why) { f.why = [why]; f.whyBy = 'rule'; hit = true; } }
      if (hit) n += 1; });
    return n;
  }
  /* 보호자 칸이 비어 있고 가족요양을 받는 분은 그 가족요양 요양보호사가 보호자다. 마지막으로 이용한 달에서 가족요양을 가장 많이 한 직원을 넣고 guardianBy에 적어 둔다.
     직접 적은 보호자는 바꾸지 않는다. 저절로 넣은 분은 담당이나 연락처가 바뀌면 따라간다 → 바뀐 수 */
  function guardFill(data) {
    const open = (data.clients || []).filter((c) => String(c.name || '').trim() && (!String(c.guardian || '').trim() || c.guardianBy)); if (!open.length) return 0;
    const need = new Set(open.map((c) => c.id)), last = {}, months = data.months || {}, by = {}; (data.staff || []).forEach((s) => { by[s.id] = s; });
    Object.keys(months).sort().reverse().forEach((ym) => { if (!need.size) return; const m = months[ym], seen = new Set();
      const read = (list, n) => (list || []).forEach((v) => { if (!need.has(v.clientId)) return; seen.add(v.clientId); const x = last[v.clientId] = last[v.clientId] || {}; if (v.service === 'family' && v.staffId && by[v.staffId]) x[v.staffId] = (x[v.staffId] || 0) + n(v); });
      read(m.visits, (v) => Number(v.count) || 0.1); seen.forEach((id) => need.delete(id)); read(m.plans, () => 1); seen.forEach((id) => need.delete(id)); });
    let n = 0;
    open.forEach((c) => { const x = last[c.id] || {}, id = Object.keys(x).sort((a, b) => x[b] - x[a] || (a === c.guardianBy ? -1 : b === c.guardianBy ? 1 : 0))[0], s = by[id]; if (!s || !String(s.name || '').trim()) return;
      const dg = (v) => String(v || '').replace(/\D/g, ''), was = by[c.guardianBy], old = was && c.guardianTel && dg(c.guardianTel) === dg(was.slipPhone || was.phone), raw = s.slipPhone || s.phone || '', tel = LTC.phone ? LTC.phone(raw) : raw, set = {};
      if (c.guardianBy !== id && c.guardianBy && old) c.guardianTel = '';
      if (c.guardian !== s.name) set.guardian = s.name; if (c.guardianBy !== id) set.guardianBy = id; if (tel && !c.guardianTel) set.guardianTel = tel; if (!c.guardianRel && FAM_REL.includes((c.fam || {}).rel)) set.guardianRel = c.fam.rel;
      if (Object.keys(set).length) { Object.assign(c, set); n += 1; } });
    return n;
  }
  /* 직원의 전화번호가 바뀌면, 그 직원이 보호자인 수급자의 보호자 연락처도 함께 바꾼다. 전에 같은 번호였던 것만 → 바뀐 수 */
  function telMove(data, s, was) {
    const d = (v) => String(v || '').replace(/\D/g, ''), a = d(was), b = d(s.slipPhone); let n = 0; if (!a || !b || a === b) return 0;
    const put = (o, k) => { if (d(o[k]) !== a) return; o[k] = LTC.phone ? LTC.phone(b) : b; n += 1; };
    (data.clients || []).forEach((c) => { if (c.guardianBy === s.id || (c.guardian && c.guardian === s.name)) put(c, 'guardianTel'); (c.contacts || []).forEach((x) => { if (x.name && x.name === s.name) put(x, 'tel'); }); });
    return n;
  }
  /* 연락처: 본인, 보호자, 더 적어 둔 분(contacts). call은 방문 약속 때 연락할 분 */
  const contactsOf = (c) => [{ name: c.name, rel: '본인', tel: c.tel || '', call: !!c.telCall }, { name: c.guardian || '보호자', rel: c.guardianRel || '보호자', tel: c.guardianTel || '', call: !!c.guardianCall }].concat((c.contacts || []).map((x) => ({ name: x.name || '', rel: x.rel || '', tel: x.tel || '', call: !!x.call }))).filter((x) => x.tel);
  /* 초기상담 한 건 → 새 수급자의 기본정보. 어르신이 직접 문의했으면 보호자 대신 본인 연락처로 넣는다 */
  function fromIntake(r, id, staff) {
    const own = String(r.guardian || '').trim() === String(r.name || '').trim() || r.guardianRel === '본인', by = (staff || []).find((s) => s.id === r.staffId);
    const c = { id, name: r.name || '', grade: r.grade || '', copay: '', tel: own ? r.guardianTel || '' : '', guardian: own ? '' : r.guardian || '', guardianRel: own ? '' : relOf(r.guardianRel) || r.guardianRel || '', guardianTel: own ? '' : r.guardianTel || '', flow: { consult: { date: r.date } } };
    if (by && ['social', 'director'].includes(by.job)) c.keeper = by.id; return c;
  }
  /* 급여 서류를 보존해야 하는 끝 날: 급여가 끝난 날부터 5년(노인장기요양보험법 시행규칙 제27조제4항) */
  const keepTo = (c) => { const d = (((c || {}).flow || {}).end || {}).date || ''; return /^\d{4}-\d{2}-\d{2}$/.test(d) ? `${Number(d.slice(0, 4)) + 5}${d.slice(4)}` : ''; };
  /* 그달에 이용한 분인가: 그달에 방문이 있거나, 시작한 뒤이고 종결하기 전. 다시 이용하기 전의 지난 기간(past)도 본다.
     today를 주면 날짜가 하나도 없는 분을 이번 달부터 이용 중으로 보고, ahead면 이번 달 이후에는 곧 시작할 분도 넣는다. '앞으로 시작'은 startsAfter로 안다 */
  const beginOf = (c) => doneAt(c, 'service') || doneAt(c, 'contract');
  function usedIn(data, ym, o) {
    const { today, ahead } = o || {}, months = (data || {}).months || {}, m = months[ym] || {}, seen = new Set([].concat(m.visits || [], m.plans || [], m.stays || []).map((v) => v.clientId)), a = `${ym}-01`, b = `${ym}-31`, now = !!today && ym >= today.slice(0, 7);
    let first = null; const firstOf = (id) => { if (!first) { first = {}; Object.keys(months).sort().forEach((k) => (months[k].visits || []).forEach((v) => { if (v.clientId && !first[v.clientId]) first[v.clientId] = `${k}-01`; })); } return first[id] || ''; };
    // 인정번호가 같은 등록이 둘이면, 이용 내용이 하나도 없는 쪽은 세지 않는다
    const real = new Set(((data || {}).clients || []).filter((x) => x.no && x.flow && Object.keys(x.flow).length).map((x) => x.no));
    return (c) => {
      if (!c) return false; if (seen.has(c.id)) return true; if (c.no && !(c.flow && Object.keys(c.flow).length) && real.has(c.no)) return false;
      if ((Array.isArray(c.past) ? c.past : []).some((p) => isDate(p.from) && p.from <= b && !(isDate(p.to) && p.to < a))) return true;
      const e = doneAt(c, 'end'); if (e && e < a) return false; if (holdAll(c, a, b)) return false;
      const s = beginOf(c) || firstOf(c.id); if (s) return s <= b || (now && !!ahead);
      return now && !doneAt(c, 'consult');   // 상담만 한 분은 아직 이용 전이다
    };
  }
  /* 계약 중이어도 그 기간에 이용한 서비스가 하나도 없었나. 업무수행일지·상담일지·상태변화 기록의 대상을 정할 때 본다.
     지난 달만 본다. 실적이 없거나 이용한 분의 절반도 안 들어온 달은 아직 덜 올린 것으로 보고 '없음'이라고 하지 않는다 */
  let served = null;
  function servedOf(data, ym) {
    if (!served) { served = new Map(); Promise.resolve().then(() => { served = null; }); }   // 화면을 한 번 그리는 동안만 기억한다
    if (!served.has(data)) served.set(data, {}); const box = served.get(data); if (ym in box) return box[ym];
    const m = ((data || {}).months || {})[ym] || {}, did = (m.visits || []).filter((v) => v.count === undefined || Number(v.count) > 0), ids = new Set(did.concat(m.stays || []).map((v) => v.clientId));
    (m.plans || []).forEach((p) => { if (p.done || !did.length) ids.add(p.clientId); }); const a = `${ym}-01`, b = `${ym}-31`;
    const on = (data.clients || []).filter((c) => { const s = beginOf(c), e = doneAt(c, 'end'); return s && s <= b && !(e && e < a) && !holdAll(c, a, b); }).length;
    return (box[ym] = ids.size && ids.size * 2 >= on ? ids : null);
  }
  function noService(data, c, from, to) {
    if (!data || !c || !from || !to) return false; const d = new Date(), now = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    for (let ym = from.slice(0, 7); ym <= to.slice(0, 7); ym = ym.slice(5) === '12' ? `${Number(ym.slice(0, 4)) + 1}-01` : `${ym.slice(0, 5)}${String(Number(ym.slice(5)) + 1).padStart(2, '0')}`) { if (ym >= now) return false; const ids = servedOf(data, ym); if (!ids || ids.has(c.id)) return false; }
    return true;
  }
  const startsAfter = (c, ym) => { const s = beginOf(c); return s && s > `${ym}-31` ? s : ''; };
  /* 그달에 일한 직원인가 */
  const workedIn = (s, ym) => (!s.leave || s.leave.slice(0, 7) >= ym) && (!s.join || s.join.slice(0, 7) <= ym);
  /* 퇴사일 뒤의 달에도 방문한 실적이 있으면 그 마지막 달. 퇴사일이 잘못 들어간 것을 찾는 데 쓴다 */
  function workAfter(data, s, leave) {
    const end = String(leave || (s || {}).leave || '').slice(0, 7); if (!end || !s) return ''; const M = (data || {}).months || {};
    return Object.keys(M).filter((ym) => ym > end && ((M[ym] || {}).visits || []).some((v) => (v.staffId === s.id || v.staffId2 === s.id) && Number(v.count) > 0)).sort().pop() || '';
  }
  LTC.clientFlow = { workAfter, HOLD_WHY, holdsOf, holdOn, holdAll, holdPart, resume, holdBad, usedIn, noService, startsAfter, workedIn, keepTo, fromIntake, endOfCert, contactsOf, relOf, famFill, guardFill, telMove, famDays, GUARD_REL, staffInfo, logTerms, copayKindOf, scanCopay, TERM, svcInfo, FAM_WHY, FAM_CHECK, FAM_REL, STAGES, RENEW_DAYS, daysTo, states, todos, status, ended, reopen, track, TRACK };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
