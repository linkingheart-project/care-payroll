/* 지우기 전 연동 자료 확인: 지울 자료의 고유번호를 저장된 자료 전체에서 훑어 연결된 것을 찾고, 종류별 건수와 내용을 보여 준 뒤 묻는다.
   찾기(person·note·…)는 화면과 무관한 순수 함수, ask는 창. 묶음: { label, fate, rows: [{ d 날짜, t 내용, who }] } */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  const GONE = '함께 지움', STAY = '그대로 남음', REDO = '다시 계산', CUT = '연결이 끊김';
  const isDay = (s) => /^\d{4}-\d{2}(-\d{2})?$/.test(s || ''), won = (n) => `${Number(n || 0).toLocaleString('ko-KR')}원`, cut = (s, n) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > (n || 60) ? t.slice(0, n || 60) + '…' : t; };
  const TYPE = { fall: '낙상위험도', sore: '욕창위험도', cog: '인지기능', need: '욕구사정', plan: '급여제공계획', review: '결과평가', consult: '상담일지', duty: '업무수행일지', due: '미납 관리', guide: '안내사항 제공', assign: '직원 배정·인계', close: '종결 신청·안내', transfer: '연계기록지', settle: '정산·서류 확인', notice: '급여내역 안내', cert: '자격증', edu: '교육', health: '건강검진', talk: '직원 상담', grief: '고충처리', leave: '휴가', log: '근무일지' };
  const JOB = { duty: 'duty', consult: 'consult', need: 'need', review: 'review' };
  const typeName = (t) => ((LTC.notes && LTC.notes.TYPES[t]) || {}).label || TYPE[t] || '기록';
  const nameIn = (data) => { const o = {}; (data.clients || []).concat(data.staff || []).forEach((p) => { o[p.id] = p.name || '이름 없음'; }); return (id) => o[id] || ''; };
  const svc = (s, code) => { const S = (LTC.SERVICES || {})[s] || {}, c = (S.codes || []).find((x) => x.id === String(code)); return [S.label || s || '', c ? c.label.replace(/ 이상.*/, '') : ''].filter(Boolean).join(' '); };
  const filesOf = (r) => [r.file].concat(r.more || [], r.files || []).filter((x) => x && (x.path || x.name));
  /* 묶음 모으기: 넣은 차례를 지키고, 날짜가 새로운 것부터 */
  function box() {
    const m = new Map();
    return { add(label, fate, row) { const k = `${label}|${fate}`; if (!m.has(k)) m.set(k, { label, fate, rows: [] }); m.get(k).rows.push(row); },
      out() { const l = Array.from(m.values()); l.forEach((s) => s.rows.sort((a, b) => String(b.d || '').localeCompare(String(a.d || '')))); const at = (s) => (s.fate === GONE ? 0 : s.fate === STAY ? 2 : 1); return l.sort((a, b) => at(a) - at(b)); } };
  }
  /* 저장된 자료 전체에서 ids가 들어 있는 자리 → [{ path, keys, rec, id, by }]. skip(path)이 참이면 그 아래는 보지 않는다 */
  function walk(data, ids, skip) {
    const out = [];
    (function go(v, path, keys, depth) {
      if (!v || typeof v !== 'object' || depth > 12) return;
      if (Array.isArray(v)) { v.forEach((x, i) => { if (x && typeof x === 'object') go(x, `${path}/#`, keys.concat(i), depth + 1); }); return; }
      if (skip && skip(path, v)) return;
      const seen = new Set();
      Object.keys(v).forEach((k) => {
        const x = v[k], kid = ids.has(k) ? k : ids.has(k.split(/[|:>]/)[0]) ? k.split(/[|:>]/)[0] : '';
        if (kid) { out.push({ path: `${path}/@`, keys: keys.concat(k), rec: x, id: kid, by: '@' }); return; }
        if (typeof x === 'string') { if (k !== 'id' && ids.has(x) && !seen.has(x)) { seen.add(x); out.push({ path, keys, rec: v, id: x, by: k }); } return; }
        if (Array.isArray(x)) x.forEach((y) => { if (typeof y === 'string' && ids.has(y) && !seen.has(y)) { seen.add(y); out.push({ path, keys, rec: v, id: y, by: k }); } });
        go(x, `${path}/${k}`, keys.concat(k), depth + 1);
      });
    })(data, '', [], 0);
    return out;
  }
  /* 자리마다 읽는 말. [길, (찾은 것, 도움) → [묶음 이름, 날짜, 내용, 지우면]] */
  const RULE = [
    [/^\/months\/[^/]+\/visits\/#$/, (h, c) => ['방문 실적', h.ym, `${svc(h.rec.service, h.rec.code)} ${h.rec.count || 0}회 · ${c.other(h)}`, c.who === 'client' && !c.closed(h.ym) ? GONE : c.closed(h.ym) ? `${STAY} (마감)` : '담당 이름이 빠짐']],
    [/^\/months\/[^/]+\/stays\/#$/, (h, c) => ['이용일수', h.ym, `${svc(h.rec.service, h.rec.code)} ${h.rec.days || 0}일`, c.closed(h.ym) ? `${STAY} (마감)` : GONE]],
    [/^\/months\/[^/]+\/plans\/#$/, (h, c) => ['방문 일정·방문 기록', h.rec.date, `${h.rec.time || ''} ${svc(h.rec.service, h.rec.code)} · ${c.other(h)}${h.rec.done || h.rec.rf ? ' · 기록 있음' : ''}`, STAY]],
    [/^\/months\/[^/]+\/copay\/fixed\/@$/, (h) => ['확정 본인부담금', h.ym, won(h.rec), STAY]],
    [/^\/months\/[^/]+\/copay\/receipts\/@$/, (h) => ['현금영수증 번호', h.ym, '번호를 적어 둠', STAY]],
    [/^\/months\/[^/]+\/copay\/pays\/#$/, (h) => ['받은 본인부담금', h.rec.date || h.ym, `${won(h.rec.amount)}${h.rec.name ? ` · 입금 ${h.rec.name}` : ''} · ${Number(h.ym.slice(5))}월분`, STAY]],
    [/^\/deposits\/#$|\/copay\/pending\/#$/, (h) => ['이름을 찾아 둔 은행 입금', h.rec.date, `${won(h.rec.amount)}${h.rec.name ? ` · ${h.rec.name}` : ''}`, STAY]],
    [/^\/months\/[^/]+\/work\/@$/, (h) => ['근무시간·수당', h.ym, '이달에 적은 수당과 공제', STAY]],
    [/^\/months\/[^/]+\/slips\/@$/, (h) => ['급여명세서 보낸 기록', h.ym, String((h.rec || {}).at || '').slice(0, 10), STAY]],
    [/^\/months\/[^/]+\/filed\/@$/, (h) => ['4대보험 신고 표시', h.ym, `${h.rec || ''} 신고함`, STAY]],
    [/^\/months\/[^/]+\/retire\/@$/, (h) => ['퇴직금 기록', h.ym, h.rec && h.rec.amount ? won(h.rec.amount) : '', STAY]],
    [/^\/months\/[^/]+\/payout\/@$/, (h) => ['급여 이체 기록', (h.rec || {}).date || h.ym, h.rec && h.rec.amount ? won(h.rec.amount) : '', STAY]],
    [/^\/notes\/#$/, (h, c) => [c.who === 'staff' ? `${h.by === 'staffId' ? '작성한 ' : ''}수급자 기록 · ${typeName(h.rec.type)}` : typeName(h.rec.type), h.rec.date, c.note(h), STAY]],
    [/^\/snotes\/#$/, (h, c) => [h.by === 'clientId' ? typeName(h.rec.type) : `다른 직원 기록에 적힌 것 · ${typeName(h.rec.type)}`, h.rec.date, c.note(h), STAY]],
    [/^\/(s?notes)\/#\/x$/, (h, c) => ['다른 기록에 적힌 것', '', '직원 배정·휴가 기록 등에서 고른 직원', STAY]],
    [/^\/trips\/plans\/#\/visits\/#$/, (h) => ['출장 방문', h.rec.day, `${h.rec.start || '시각 전'} · ${(h.rec.jobs || []).map((j) => ({ duty: '급여관리', consult: '방문상담', need: '욕구사정', review: '결과평가' }[j] || j)).join(', ')}${h.rec.confirmedAt ? ' · 확정' : ''}`, STAY]],
    [/^\/trips\/plans\/#$/, (h) => ['출장 계획', h.rec.month, `방문 ${(h.rec.visits || []).length}곳`, STAY]],
    [/^\/trips\/blocks\/#$/, (h) => ['출장 방문 불가', h.rec.from, `${h.rec.reason || ''}${h.rec.to ? ` · ${h.rec.to}까지` : ''}`, STAY]],
    [/^\/trips\/prefs\/@$/, () => ['출장 방문 조건', '', '방문하지 않는 요일·시간', STAY]],
    [/^\/trips\/duty/, () => ['출장 담당', '', '담당 출장자로 정함', STAY]],
    [/^\/trips\/asks\/#$/, (h) => ['출장 일정 수정요청', h.rec.day || String(h.rec.at || '').slice(0, 10), cut([h.rec.why, h.rec.want, h.rec.memo].filter(Boolean).join(' · ')), STAY]],
    [/^\/intakes\/#$/, (h) => ['입소 상담', h.rec.date, h.rec.name || '', STAY]],
    [/^\/meetings\/#$/, (h) => [h.by === 'staffIds' || h.by === 'by' ? '참석·작성한 회의' : '사례관리 회의', h.rec.date, cut(h.rec.topic || h.rec.text), STAY]],
    [/^\/equip\/#$/, (h) => h.rec.kind === 'fix' ? ['복지용구 수리', h.rec.date, cut(h.rec.what), STAY] : ['복지용구', h.rec.date, `${h.rec.product || ''} ${h.rec.kind === 'rent' ? '대여' : '구입'} ${won(h.rec.amount)}`, STAY]],
    [/^\/respites\/#$/, (h, c) => ['가족휴가', h.rec.date, `${h.rec.kind === 'short' ? `단기보호 ${h.rec.days || 0}일` : '종일 방문요양'}${c.who === 'staff' ? ` · ${c.nm(h.rec.clientId)}` : ''}`, STAY]],
    [/^\/hands\/#$/, (h) => ['업무 인계', h.rec.date, cut(h.rec.text || h.rec.why), STAY]],
    [/^\/posts\/#$/, (h) => ['공지·자료실 글', h.rec.date, cut(h.rec.title), STAY]],
    [/^\/welfares\/#$/, (h) => ['직원 복지·포상', h.rec.date, cut(h.rec.item), STAY]],
    [/^\/cleans\/#$/, (h) => ['목욕장비 소독 기록', h.rec.date, cut(h.rec.product || ''), STAY]],
    [/^\/holwork\/#$/, (h) => ['유급휴일 근무 기록', h.rec.date, '', STAY]],
    [/^\/workDay\//, (h) => ['그날만 다르게 정한 근무', h.keys.find(isDay) || '', (h.rec || {}).off ? '쉬는 날' : (h.rec || {}).from ? `${h.rec.from}~${h.rec.to}` : '', STAY]],
    [/^\/workSet\//, (h) => ['정한 근무시간', (h.rec || {}).start || '', (h.rec || {}).from ? `${h.rec.from}~${h.rec.to}` : '', STAY]],
    [/^\/attend\//, (h) => ['출퇴근 기록', h.keys.find(isDay) || '', [(h.rec || {}).in, (h.rec || {}).out].filter(Boolean).join('~'), STAY]],
    [/^\/leaveSet\//, () => ['고쳐 둔 연차 날수', '', '', STAY]],
    [/^\/bosu\//, (h) => ['보수교육 대상에서 뺀 해', h.keys.find((k) => /^\d{4}$/.test(k)) || '', '', STAY]],
    [/^\/org\/laborSent\//, (h) => ['근로계약서 보낸 기록', h.keys.find((k) => /^\d{4}$/.test(k)) || '', '', STAY]],
    [/^\/org\/laborSigned\//, (h) => ['서명한 근로계약서', h.keys.find((k) => /^\d{4}$/.test(k)) || '', String((h.rec || {}).at || '').slice(0, 10), STAY]],
    [/^\/formDocs\/#$/, (h) => ['저장한 서식', String(h.rec.at || '').slice(0, 10), h.rec.title || h.rec.name || '', STAY]],
    [/^\/budget\//, (h) => ['예산서의 직원 인건비', h.keys.find((k) => /^\d{4}/.test(k)) || '', '', STAY]],
    [/^\/clients\/#\/routine/, (h, c) => ['수급자 기본 이용 일정', '', `${c.nm(((c.data.clients || [])[h.keys[1]] || {}).id)}의 담당`, STAY]],
    [/^\/clients\/#\/asks\//, (h, c) => { const a = (((c.data.clients || [])[h.keys[1]] || {}).asks || [])[h.keys[3]] || {}; return ['보호자 질문지', a.made || '', '받은 답은 지워지지 않습니다. 다시 넣을 수 있습니다', STAY]; }],
    [/^\/clients\/#/, (h, c) => ['다른 수급자 정보', '', c.nm(((c.data.clients || [])[h.keys[1]] || {}).id), STAY]],
    [/^\/staff\/#/, (h, c) => ['다른 직원 정보', '', c.nm(((c.data.staff || [])[h.keys[1]] || {}).id), STAY]],
    [/^\/weekly\/#$/, (h) => ['상태변화기록', h.rec.week, cut(h.rec.text), STAY]],
  ];
  /* 찾은 자리들을 묶음으로 */
  function read(hits, data, who, many) {
    const nm = nameIn(data), b = box(), c = { data, who, nm, closed: (ym) => !!((data.months || {})[ym] || {}).closed,
      other: (h) => [h.rec.clientId, h.rec.staffId, h.rec.staffId2].filter((x) => x && x !== h.id).map((x) => nm(x) || '지워진 이름').join(', ') || '담당 없음',
      note: (h) => { const r = h.rec, more = h.by === 'staffId' ? nm(r.clientId) : ''; return cut([more, r.kind, r.score !== undefined && r.score !== '' ? `${r.score}점` : '', r.result, r.text, filesOf(r).length ? `파일 ${filesOf(r).length}개` : ''].filter(Boolean).join(' · ')); } };
    hits.forEach((h) => {
      const m = /^\/months\/([^/]+)/.exec(h.path); h.ym = m ? m[1] : ''; const rule = RULE.find(([re]) => re.test(h.path)), [label, d, t, fate] = rule ? rule[1](h, c) : ['그 밖의 자료', '', h.keys.filter((k) => typeof k === 'string').join(' '), STAY];
      b.add(label, fate, { d: d || '', t: t || '', who: many ? nm(h.id) : '', id: h.id });
    });
    return b;
  }
  /* 수급자·직원을 지울 때. 돌려주는 것: { sections, free: 연결된 자료가 없는 사람들, twins: 이름이 같은 다른 줄 } */
  function person(data, who, idList, weekly) {
    const ids = new Set(idList), many = idList.length > 1, key = who === 'staff' ? 'staff' : 'clients', all = data[key] || [], mine = all.filter((p) => ids.has(p.id)), D = weekly && weekly.length ? Object.assign({}, data, { weekly }) : data;
    const hits = walk(D, ids, (path, v) => (/^\/(clients|staff)\/#$/.test(path) && ids.has(v.id)) || /\/snapshot$/.test(path)), b = read(hits, D, who, many), linked = new Set(hits.map((h) => h.id));
    Object.keys(D.months || {}).forEach((ym) => { const s = (D.months[ym] || {}).snapshot, l = s && s[key]; if (Array.isArray(l)) l.forEach((x) => { if (x && ids.has(x.id) && who === 'staff') { linked.add(x.id); b.add('마감한 달의 급여', `${STAY} (마감)`, { d: ym, t: '', who: many ? x.name : '', id: x.id }); } }); });
    mine.forEach((p) => {
      const put = (label, d, t) => { linked.add(p.id); b.add(label, GONE, { d: d || '', t: t || '', who: many ? p.name : '', id: p.id }); };
      (p.docs || []).forEach((x) => put('서류 대장', x.date, `${x.name}${filesOf(x).length ? ` · 파일 ${filesOf(x).length}개` : ''}`));
      if (p.photo) put('사진', p.photo.at, '직원 사진'); { const g = p.sgn || {}, n = ['c', 'g', 's'].filter((k) => g[k]).length + (g.old || []).reduce((a, x) => a + ['c', 'g'].filter((k) => x[k]).length, 0); if (n) put('보관한 서명', '', `${n}개`); }
      if (who === 'staff') (p.contracts || []).forEach((x) => put('급여 계약', x.from, `${x.name || ''}${x.to ? ` · ${x.to}까지` : ''}`));
      const ST = ((who === 'staff' ? LTC.staffFlow : LTC.clientFlow) || {}).STAGES || []; Object.keys(p.flow || {}).forEach((k) => { const x = p.flow[k]; if (x && x.date) put('진행 단계 날짜', x.date, (ST.find((s) => s.id === k) || {}).label || k); });
      (p.history || []).forEach((x) => put('등급·부담률 변경 이력', x.at, `${x.label || x.field} ${x.from || ''} → ${x.to || ''}`)); (p.routine || []).forEach((x) => put('기본 이용 일정', '', `${x.time || ''} ${svc(x.service, x.code)}`)); (p.pauses || []).forEach((x) => put('휴직 기록', x.from, `${x.to || '복직일 미정'}까지 ${x.why || ''}`)); (p.past || []).forEach((x) => put('지난 근무 기간', x.join, `${x.leave || ''}까지`));
    });
    const flat = (s) => String(s || '').replace(/\s/g, ''), twins = mine.filter((p) => flat(p.name)).map((p) => ({ name: p.name, n: all.filter((x) => !ids.has(x.id) && flat(x.name) === flat(p.name)).length })).filter((x) => x.n);
    return { sections: b.out(), free: mine.filter((p) => !linked.has(p.id)).map((p) => p.id), twins };
  }
  /* 고유번호로 이어진 것(지울 것 자신은 빼고) */
  function byId(data, recs, b0, skip) { const ids = new Set(recs.map((r) => r && r.id).filter(Boolean)), b = b0 || box(); if (!ids.size) return b; const own = new Set(recs), hits = walk(data, ids, (path, v) => own.has(v) || (v.id && (ids.has(v.id) || (skip && skip.has(v.id)))) || /\/snapshot$/.test(path)); read(hits, data, '', false).out().forEach((s) => s.rows.forEach((r) => b.add(s.label, s.fate === GONE ? STAY : s.fate, r))); return b; }
  const addFiles = (b, r, shared) => filesOf(r).forEach((x) => b.add('붙인 파일', shared && shared(x) ? `${STAY} (다른 기록도 씀)` : GONE, { d: '', t: x.name || '파일' }));
  /* 이 기록을 보고 쓴 다음 서류 */
  const NEXT = { fall: ['plan'], sore: ['plan'], cog: ['plan'], need: ['plan'], plan: ['duty', 'review'], consult: ['need', 'plan'], duty: ['review'], review: ['need', 'plan'], close: ['transfer', 'settle'], transfer: ['settle'], assign: ['consult'] };
  function note(data, r, who) {
    const list = (who === 'staff' ? data.snotes : data.notes) || [], nm = nameIn(data), b = box(), shown = new Set([r.id]), line = (x, more) => ({ d: x.date, t: cut([more, x.kind, x.score !== undefined && x.score !== '' ? `${x.score}점` : '', x.result, x.text, nm(x.staffId)].filter(Boolean).join(' · ')) }), put = (label, fate, x, more) => { if (shown.has(x.id)) return; shown.add(x.id); b.add(label, fate, line(x, more)); };
    addFiles(b, r, (f) => f.path && list.some((x) => x.id !== r.id && filesOf(x).some((y) => y.path === f.path)));
    list.filter((x) => x.id !== r.id && (x.link === r.id || (r.link && x.id === r.link))).forEach((x) => put(`함께 쓴 ${typeName(x.type)}`, `${STAY} (연동만 끊김)`, x));
    if (who !== 'staff') {
      const mine = list.filter((x) => x.clientId === r.clientId && x.id !== r.id && x.date), c = (data.clients || []).find((x) => x.id === r.clientId), N = LTC.notes;
      if (N && c && N.ROUND.includes(r.type)) { const g = N.roundsOf(c, list, r.date.slice(0, 4)).find((x) => x.recs.includes(r)); if (g) g.recs.filter((x) => x !== r).forEach((x) => put(`같은 회차에 쓴 것 · ${typeName(x.type)}`, STAY, x)); }
      const after = mine.filter((x) => x.type === r.type && (x.kind || '') === (r.kind || '') && x.date > r.date).map((x) => x.date).sort()[0] || '9999';
      (NEXT[r.type] || []).forEach((t) => mine.filter((x) => x.type === t && x.date >= r.date && x.date < after && (r.type !== 'assign' || x.kind === '직원변경 상담')).forEach((x) => put(`이 기록 뒤에 쓴 ${typeName(t)}`, STAY, x)));
      if (JOB[r.type]) ((data.trips || {}).plans || []).forEach((p) => (p.visits || []).forEach((v) => { if (v.clientId === r.clientId && v.day === r.date) b.add('이날의 출장 방문', STAY, { d: v.day, t: `${v.start || ''} ${nm(p.staffId)}` }); }));
      if (r.type === 'close' && c && ((c.flow || {}).end || {}).rec === r.id) b.add('수급자의 종결 표시', '이용 중으로 바뀜', { d: c.flow.end.date, t: c.name });
    } else {
      if (r.type === 'edu') list.filter((x) => x.type === 'edu' && x.date === r.date && x.kind === r.kind && x.clientId !== r.clientId).forEach((x) => put('같은 날 같은 교육을 받은 직원', STAY, x, nm(x.clientId)));
      if (r.type === 'leave') { const to = (r.x || {}).to || r.date; Object.keys(data.months || {}).filter((ym) => ym >= r.date.slice(0, 7) && ym <= to.slice(0, 7)).forEach((ym) => (data.months[ym].plans || []).forEach((p) => { const cv = (r.x || {}).cover; if (p.date >= r.date && p.date <= to && ([p.staffId, p.staffId2].includes(r.clientId) || (cv && p.staffId === cv))) b.add('쉬는 동안 잡힌 방문', STAY, { d: p.date, t: `${p.time || ''} ${nm(p.clientId)} · ${nm(p.staffId)}` }); })); if ((r.x || {}).holi) b.add('일한 유급휴일', '쉴 날을 다시 정해야 함', { d: r.x.holi, t: '' }); }
    }
    return byId(data, [r], b, shown).out();
  }
  /* 입금(은행 입금 묶음 또는 받은 기록). 지우면 그 급여 월이 다시 미납이 된다 */
  function pays(data, recs) {
    const b = box(), nm = nameIn(data), ids = new Set(recs.flatMap((r) => [r.id, r.dep].filter(Boolean)));
    Object.keys(data.months || {}).forEach((ym) => { const o = data.months[ym].copay || {}; (o.pays || []).forEach((p) => { if (!ids.has(p.id) && !ids.has(p.dep)) return; b.add('납부로 맞춘 급여 월', '다시 미납', { d: ym, t: `${nm(p.clientId) || '지워진 수급자'} · ${won(p.amount)}` }); if ((o.receipts || {})[p.clientId]) b.add('현금영수증 번호', STAY, { d: ym, t: nm(p.clientId) }); }); });
    return b.out();
  }
  /* 급여 계약: 이 계약으로 일한 달 */
  function contract(data, s, c) {
    const b = box(), periods = [].concat(c).map(x => [x.from || '0000', x.to || '9999']);
    const overlaps = (from, to) => periods.some(([lo, hi]) => to >= lo && from <= hi);
    Object.keys(data.months || {}).filter((ym) => overlaps(ym, ym)).forEach((ym) => { const m = data.months[ym], n = (m.visits || []).filter((v) => v.staffId === s.id || v.staffId2 === s.id).reduce((a, v) => a + (Number(v.count) || 0), 0), w = (m.work || {})[s.id]; if (n || w) b.add('이 기간에 일한 달의 급여', m.closed ? `${STAY} (마감)` : REDO, { d: ym, t: n ? `방문 ${n}회` : '근무시간' }); });
    [['laborSent', '근로계약서 보낸 기록'], ['laborSigned', '서명한 근로계약서']].forEach(([k, l]) => Object.keys((data.org || {})[k] || {}).forEach((y) => { if (data.org[k][y][s.id] && overlaps(`${y}-01`, `${y}-12`)) b.add(l, STAY, { d: y, t: '' }); }));
    return b.out();
  }
  function template(data, t) { const b = box(); (data.staff || []).forEach((s) => (s.contracts || []).forEach((c) => { if (c.templateId === t.id) b.add('이 틀로 넣은 직원 계약', STAY, { d: c.from, t: s.name }); })); return b.out(); }
  function intake(data, r) { const b = box(), c = (data.clients || []).find((x) => x.id === r.clientId); addFiles(b, r); if (c) b.add('이 상담으로 등록한 수급자', STAY, { d: (((c.flow || {}).service || (c.flow || {}).contract) || {}).date, t: c.name }); return byId(data, [r], b).out(); }
  function meeting(data, r) { const b = box(), nm = nameIn(data); addFiles(b, r); if (r.clientId) b.add('대상 수급자', STAY, { d: '', t: nm(r.clientId) }); (r.staffIds || []).forEach((x) => b.add('참석한 직원', STAY, { d: '', t: nm(x) })); if (r.clientId) (data.notes || []).filter((x) => x.clientId === r.clientId && x.type === 'plan' && x.date >= r.date).sort((x, y) => x.date.localeCompare(y.date)).slice(0, 1).forEach((x) => b.add('회의 뒤에 쓴 급여제공계획', STAY, { d: x.date, t: cut(x.text) })); return byId(data, [r], b).out(); }
  /* 달의 방문 실적·이용일수 줄 */
  function served(data, ym, rows) {
    const b = box(), nm = nameIn(data), m = (data.months || {})[ym] || {}, cs = new Set(rows.map((r) => r.clientId).filter(Boolean)), ss = new Set(rows.flatMap((r) => [r.staffId, r.staffId2]).filter(Boolean));
    (m.plans || []).filter((p) => cs.has(p.clientId) && (!ss.size || ss.has(p.staffId))).forEach((p) => b.add('같은 달 방문 일정·기록', STAY, { d: p.date, t: `${nm(p.clientId)} · ${nm(p.staffId)}` }));
    cs.forEach((id) => { b.add('수급자의 급여비용·본인부담금', REDO, { d: ym, t: nm(id) }); }); ss.forEach((id) => { b.add('직원의 급여', REDO, { d: ym, t: nm(id) }); });
    const c = m.copay || {}; (c.pays || []).filter((p) => cs.has(p.clientId)).forEach((p) => b.add('받은 본인부담금', STAY, { d: p.date || ym, t: `${nm(p.clientId)} · ${won(p.amount)}` })); (c.backs || []).filter((p) => cs.has(p.clientId) && p.amount > 0).forEach((p) => b.add('돌려주거나 넘긴 돈, 비급여', STAY, { d: p.date || ym, t: `${nm(p.clientId)} · ${won(p.amount)}` })); cs.forEach((id) => { if ((c.fixed || {})[id] !== undefined) b.add('확정 본인부담금', STAY, { d: ym, t: `${nm(id)} · ${won(c.fixed[id])}` }); });
    return b.out();
  }
  function plan(data, ym, p) {
    const b = box(), nm = nameIn(data), m = (data.months || {})[ym] || {}; if (p.done || p.rf || p.note) b.add('이 방문의 급여기록', GONE, { d: p.date, t: cut(typeof p.note === 'string' && p.note ? p.note : '방문을 마친 기록') });
    (data.notes || []).filter((x) => x.clientId === p.clientId && x.date === p.date && (x.type === 'consult' || x.type === 'duty')).forEach((x) => b.add(`이날 쓴 ${typeName(x.type)}`, STAY, { d: x.date, t: nm(x.staffId) }));
    (m.visits || []).filter((v) => v.clientId === p.clientId && v.staffId === p.staffId && v.service === p.service).forEach((v) => b.add('같은 달 방문 실적', STAY, { d: ym, t: `${svc(v.service, v.code)} ${v.count || 0}회 · ${nm(v.staffId)}` })); return byId(data, [p], b).out();
  }
  function block(data, x) { const b = box(); ((data.trips || {}).plans || []).forEach((p) => (p.visits || []).forEach((v) => { if (v.clientId === x.clientId && v.day >= x.from && (!x.to || v.day <= x.to)) b.add('이 기간에 들어 있는 출장 방문', STAY, { d: v.day, t: nameIn(data)(p.staffId) }); })); return b.out(); }
  function tripVisit(data, v, staffId) { const b = box(), nm = nameIn(data); (data.notes || []).filter((x) => x.clientId === v.clientId && x.date === v.day && JOB[x.type]).forEach((x) => b.add(`이날 쓴 ${typeName(x.type)}`, STAY, { d: x.date, t: nm(x.staffId) })); if (v.confirmedAt) b.add('확정한 약속', GONE, { d: v.day, t: v.start || '' }); return byId(data, [v], b).out(); }
  /* 변경 이력·서류처럼 사람 안에 든 것 */
  function months(data, ids, from, label) { const b = box(), set = new Set([].concat(ids)); Object.keys(data.months || {}).filter((ym) => ym >= String(from || '').slice(0, 7)).forEach((ym) => { const m = data.months[ym]; if ((m.visits || []).some((v) => set.has(v.clientId) || set.has(v.staffId) || set.has(v.staffId2)) || (m.stays || []).some((v) => set.has(v.clientId))) b.add(label || '이 뒤의 달', m.closed ? `${STAY} (마감)` : REDO, { d: ym, t: '' }); }); return b.out(); }
  const any = (data, recs) => { const l = [].concat(recs).filter(Boolean), b = box(); l.forEach((r) => addFiles(b, r)); return byId(data, l, b).out(); };
  const list = (label, fate, rows) => (rows.length ? [{ label, fate, rows: rows.map((r) => (typeof r === 'string' ? { d: '', t: r } : r)) }] : []);
  /* 저장된 자료 전체(모든 자료 지우기) */
  const whole = (data) => [['직원', (data.staff || []).length], ['수급자', (data.clients || []).length], ['수급자 기록', (data.notes || []).length], ['직원 기록', (data.snotes || []).length], ['은행 입금', (data.deposits || []).length], ['회의록', (data.meetings || []).length], ['복지용구', (data.equip || []).length]].filter((x) => x[1]).map(([label, n]) => ({ label, fate: GONE, n, rows: [] })).concat(Object.keys(data.months || {}).length ? [{ label: '달마다의 실적·일정·급여', fate: GONE, rows: Object.keys(data.months).sort().reverse().map((ym) => { const m = data.months[ym]; return { d: ym, t: `방문 실적 ${(m.visits || []).length}줄 · 일정 ${(m.plans || []).length}건${m.closed ? ' · 마감' : ''}` }; }) }] : []);
  const count = (S) => S.reduce((a, s) => a + (s.n || s.rows.length), 0);
  LTC.links = { GONE, STAY, REDO, CUT, walk, person, note, pays, contract, template, intake, meeting, served, plan, block, tripVisit, months, any, list, whole, count };

  /* ---------- 창 ---------- */
  if (typeof window === 'undefined' || !window.document) { if (typeof module === 'object') module.exports = LTC; return; }
  const plainConfirm = window.confirm, day = (d) => String(d || '').replace(/-/g, '.'), MAX = 300;
  /* o: { title 묻는 말, sections, note 덧붙일 말, verb 단추 글, free 연결 없는 사람 수, alt: 다른 처리 단추 글 } → 'yes' | 'free' | 'alt' | '' */
  LTC.links.ask = function (o) {
    const esc = LTC.ui.esc, S = o.sections || [], n = count(S), cnt = (f) => S.filter((s) => (f === GONE) === (s.fate === GONE)).reduce((a, s) => a + (s.n || s.rows.length), 0), gone = cnt(GONE);
    if (window.confirm !== plainConfirm) return Promise.resolve(window.confirm(`${o.title}${n ? ` 연결된 자료 ${n}건` : ''}`) ? 'yes' : ''); // 점검 도구가 바꿔 끼운 경우
    const span = (s) => { const l = s.rows.map((r) => r.d).filter(Boolean).sort(); return l.length ? (l[0] === l[l.length - 1] ? day(l[0]) : `${day(l[0])} ~ ${day(l[l.length - 1])}`) : ''; };
    const d = document.createElement('dialog'); d.id = 'lk-ask'; d.className = n ? 'ask has' : 'ask'; d.setAttribute('aria-labelledby', 'lka-t');
    d.innerHTML = `<form method="dialog"><div class="body"><h2 id="lka-t">${esc(o.title)}</h2>${n ? `<p>연결된 자료가 <b>${n.toLocaleString('ko-KR')}건</b> 있습니다.${gone ? ` 이 가운데 <b class="neg">${gone.toLocaleString('ko-KR')}건은 함께 지워집니다.</b>` : ''} 줄을 누르면 내용이 펼쳐집니다.</p>` : '<p>연결된 자료가 없습니다.</p>'}${o.note ? `<p>${esc(o.note)}</p>` : ''}
      ${n ? `<div class="lka-l">${S.map((s, i) => `<details${(S.length === 1 || (i === 0 && o.expandFirst)) && s.rows.length <= 12 ? ' open' : ''} data-i="${i}"><summary><b>${esc(s.label)}</b><span class="lka-n">${(s.n || s.rows.length).toLocaleString('ko-KR')}건</span><span class="lka-d">${span(s)}</span><span class="lka-f${s.fate === GONE ? ' gone' : s.fate.startsWith(STAY) ? '' : ' warn'}">${esc(s.fate)}</span></summary><div></div></details>`).join('')}</div>` : ''}<p class="hint">되돌릴 수 없습니다.</p></div>
      <div class="foot"><button type="submit" class="btn danger solid" value="yes">${esc(o.verb || '지우기')}</button>${o.free ? `<button type="submit" class="btn" value="free">연결된 자료 없는 ${o.free}명만 ${esc(o.verb || '지우기')}</button>` : ''}${o.alt && n ? `<button type="submit" class="btn main" value="alt">${esc(o.alt)}</button>` : ''}<button type="submit" class="btn" value="">닫기</button></div></form>`;
    const fill = (e) => { const s = S[Number(e.dataset.i)], at = e.querySelector('div'); if (at.innerHTML || !e.open) return; const who = s.rows.some((r) => r.who); at.innerHTML = s.rows.length ? `<table data-nosort data-nonum><tbody>${s.rows.slice(0, MAX).map((r, i) => `<tr><td class="lka-i">${i + 1}</td>${who ? `<td>${esc(r.who)}</td>` : ''}<td>${day(r.d) || '–'}</td><td class="l">${esc(r.t || '–')}</td></tr>`).join('')}</tbody></table>${s.rows.length > MAX ? `<p class="hint">나머지 ${s.rows.length - MAX}건이 더 있습니다.</p>` : ''}` : '<p class="hint">건수만 보여 줍니다.</p>'; };
    d.addEventListener('toggle', (e) => { if (e.target.matches('details')) fill(e.target); }, true); document.body.appendChild(d); d.querySelectorAll('details[open]').forEach(fill);
    return new Promise((done) => { d.addEventListener('close', () => { const v = d.returnValue; d.remove(); done(v === 'yes' || v === 'free' || v === 'alt' ? v : ''); }); d.showModal(); d.querySelector('button[value=""]').focus(); });
  };
  /* 수급자·직원 여럿을 지울 때: 서버에 따로 둔 상태변화기록까지 찾는다 → { how, ids } */
  LTC.links.askPerson = async function (who, ids, note) {
    const data = LTC.store.data, unit = who === 'staff' ? '직원' : '수급자', one = ids.length === 1 ? (who === 'staff' ? data.staff : data.clients).find((p) => p.id === ids[0]) : null; let weekly = [], miss = '';
    if (who === 'client' && !Array.isArray(data.weekly)) { const W = LTC.cloud && LTC.cloud.weeklyStore; if (W && W.on) { LTC.ui.toast('연결된 자료를 찾는 중입니다.'); try { weekly = (await W.load()).list || []; } catch (e) { miss = '서버에 닿지 않아 상태변화기록은 찾지 못했습니다.'; } } }
    const r = person(data, who, ids, weekly), tw = r.twins.length ? (one ? `이름이 같은 다른 줄이 ${r.twins[0].n}개 있습니다. 지울 줄이 맞는지 확인하세요.` : `이름이 같은 다른 줄이 있는 분이 ${r.twins.length}명 있습니다.`) : '';
    const how = await LTC.links.ask({ title: one ? `${one.name || `이름 없는 ${unit}`}${one.name ? ' 님' : ''}을 삭제할까요?` : `${unit} ${ids.length}명을 삭제할까요?`, sections: r.sections, note: [tw, miss, who === 'client' && r.sections.length ? '계약서, 급여제공기록지, 청구 자료는 급여가 끝난 날부터 5년 동안 보존해야 하는 서류입니다.' : '', note].filter(Boolean).join(' '), verb: '삭제하기', free: !one && r.free.length && r.free.length < ids.length ? r.free.length : 0, alt: who === 'staff' ? (data.staff.some((s) => ids.includes(s.id) && !s.leave) ? '퇴사 처리로 바꾸기' : '') : one && !((one.flow || {}).end || {}).date ? '종결 처리로 바꾸기' : '' });
    return { how, ids: how === 'free' ? r.free : ids };
  };
})(typeof window !== 'undefined' ? window : globalThis);
