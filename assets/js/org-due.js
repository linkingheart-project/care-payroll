/* 기한이 있는 기관 일: 신고·통보, 안전(위험성평가·산업재해), 개인정보. data.office.dues에 한 건씩 둔다.
   근거: 노인장기요양보험법·시행규칙, 산업안전보건법·시행규칙, 개인정보 보호법·시행령. 화면과 무관한 순수 함수만 둔다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  const isDay = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || ''), t = (v) => String(v === null || v === undefined ? '' : v).trim();
  const plus = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
  // 한 달 뒤 같은 날. 그달에 없는 날이면 말일
  const month = (d) => { const y = Number(d.slice(0, 4)), m = Number(d.slice(5, 7)), last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(), at = new Date(Date.UTC(y, m, Math.min(last, Number(d.slice(8))))); return at.toISOString().slice(0, 10); };
  const TABS = [['report', '신고·통보'], ['safe', '안전'], ['priv', '개인정보']];
  /* 칸: [이름, 보이는 말, 꼴(date·text·area·staff·people·select·checks·rows), 고를 것]. steps: 차례로 해야 하는 날짜 칸(마지막까지 적으면 끝), by: 기한 */
  const TYPES = {
    change: { tab: 'report', name: '기관 변경신고', when: '시설·인력·급여 종류가 아닌 것(대표자, 이름 등)이 바뀌었을 때', limit: '바뀐 날부터 14일', base: '바뀐 날', law: '노인장기요양보험법 제33조, 시행규칙 제25조', by: (r) => plus(r.date, 14),
      fields: [['what', '바뀐 내용', 'text'], ['where', '낸 곳', 'text'], ['sent', '신고서 낸 날', 'date'], ['who', '낸 사람', 'staff'], ['paper', '붙인 확인 서류', 'text'], ['back', '지정서를 다시 받은 날 (해당 시)', 'date']], steps: [['sent', '신고하기']] },
    permit: { tab: 'report', name: '변경지정 신청', when: '시설, 인력, 급여의 종류나 형태를 바꾸려고 할 때', limit: '바꾸기 전', base: '바꾸려는 날', law: '노인장기요양보험법 제33조, 시행규칙 제25조', by: (r) => r.date,
      fields: [['what', '바꾸려는 내용', 'text'], ['where', '낸 곳', 'text'], ['sent', '신청서 낸 날', 'date'], ['who', '낸 사람', 'staff'], ['got', '지정받은 날', 'date']], steps: [['sent', '신청하기'], ['got', '지정받기']] },
    account: { tab: 'report', name: '계좌·사업자번호 변경 통보', when: '공단에서 돈을 받는 계좌나 사업자등록번호가 바뀌었을 때', limit: '바뀐 날부터 15일', base: '바뀐 날', law: '노인장기요양보험법 시행규칙 제30조제3항', by: (r) => plus(r.date, 15),
      fields: [['what', '바뀐 것', 'select', ['수령계좌', '사업자등록번호', '둘 다']], ['sent', '변경사항통보서 낸 날', 'date'], ['who', '낸 사람', 'staff'], ['paper', '붙인 서류', 'checks', ['인감증명서', '본인서명사실확인서']]], steps: [['sent', '통보하기']] },
    web: { tab: 'report', name: '공단 홈페이지 고치기', when: '홈페이지에 올린 기관 정보나 인력현황이 바뀌었을 때', limit: '바뀌면 바로', base: '바뀐 날', law: '노인장기요양보험법 제34조, 시행규칙 제26조', by: () => '', soft: true,
      fields: [['what', '바뀐 항목', 'text'], ['done', '고쳐 올린 날', 'date'], ['who', '고친 사람', 'staff']], steps: [['done', '고치기']] },
    abuse: { tab: 'report', name: '노인학대 신고', when: '일하다가 노인학대를 알게 되었을 때', limit: '알게 되면 바로', base: '알게 된 날', law: '노인복지법 제39조의6', by: (r) => r.date,
      fields: [['what', '수급자', 'text'], ['who', '알게 된 직원', 'staff'], ['kind', '학대 종류', 'checks', ['신체적', '정서적', '성적', '경제적', '방임', '유기']], ['seen', '보거나 들은 것', 'area'], ['sent', '신고한 날', 'date'], ['at', '신고한 시각', 'time'], ['where', '신고한 곳', 'select', ['노인보호전문기관 1577-1389', '경찰 112', '그 밖']], ['by', '신고한 사람', 'staff'], ['care', '수급자를 지킨 조치', 'area'], ['back', '결과를 들은 날 (해당 시)', 'date']], steps: [['sent', '신고하기']] },
    result: { tab: 'report', name: '신고의무자 교육 결과 제출', when: '노인학대·긴급복지 신고의무자 교육을 마쳤을 때', limit: '법에 날짜는 없음', base: '교육한 날', law: '노인복지법 제39조의6, 긴급복지지원법 제7조', by: () => '',
      fields: [['what', '교육', 'select', ['노인학대 신고의무자', '긴급복지 신고의무자']], ['sent', '결과 낸 날', 'date'], ['where', '낸 곳', 'text'], ['who', '낸 사람', 'staff']], steps: [['sent', '결과 내기']] },
    close: { tab: 'report', name: '폐업·휴업 신고', when: '기관 문을 닫거나 쉬려고 할 때', limit: '예정일 30일 전까지', base: '폐업·휴업 예정일', law: '노인장기요양보험법 제36조, 시행규칙 제28조', by: (r) => plus(r.date, -30),
      fields: [['what', '구분', 'select', ['폐업', '휴업']], ['sent', '신고서 낸 날', 'date'], ['plan', '수급자 옮김 계획을 세운 날', 'date'], ['moved', '모두 옮겨 드린 날', 'date'], ['paid', '정산을 마친 날', 'date'], ['files', '급여 자료를 공단에 넘긴 날', 'date']],
      steps: [['sent', '신고하기'], ['plan', '옮김 계획'], ['moved', '옮겨 드리기'], ['paid', '정산하기'], ['files', '자료 넘기기']] },
    board: { tab: 'report', name: '운영위원회 위원', when: '사회복지시설로 신고한 기관이 위원을 새로 정했을 때', limit: '임기 끝나기 전', base: '위촉한 날', law: '사회복지사업법 제36조', by: () => '',
      fields: [['rows', '위원', 'rows', [['이름', 'text'], ['자격', 'text'], ['임기 끝나는 날', 'date']]], ['told', '예산·결산을 보고한 날', 'date'], ['issue', '심의한 것', 'area']], steps: [] },
    risk: { tab: 'safe', name: '위험성평가', when: '처음 한 번, 그 다음 해부터 해마다, 새 위험이나 산업재해가 생겼을 때. 하지 않으면 과태료: 직원 50명 이상은 2027년 1월, 50명 미만은 2028년 1월부터', limit: '해마다 1번 이상', base: '평가한 날', law: '산업안전보건법 제36조, 시행규칙 제37조~제37조의4', keep: 3, by: () => '',
      fields: [['kind', '종류', 'select', ['최초평가', '정기평가', '수시평가']], ['who', '담당자', 'staff'], ['pre', '하기 전에 일정을 알린 날', 'date'], ['how', '직원이 참여한 방법', 'checks', ['현장을 함께 점검', '설문조사', '면담']], ['people', '참여한 직원', 'people'], ['boss', '근로자대표', 'text'],
        ['rows', '찾은 위험과 대책', 'rows', [['일하는 곳·일', 'text'], ['위험 요인', 'text'], ['위험 크기', 'select', ['괜찮음', '줄여야 함']], ['줄이는 방법', 'text'], ['맡은 사람', 'text'], ['끝낸 날', 'date']]], ['told', '결과를 직원에게 알린 날', 'date'], ['toldHow', '알린 방법', 'select', ['회의·교육', '게시', '서면', '문자·카카오톡']]], steps: [['fix', '대책 끝내기'], ['told', '결과 알리기']] },
    harm: { tab: 'safe', name: '산업재해 기록', when: '직원이 일하다 다치거나 병이 났을 때', limit: '사망하거나 3일 이상 쉬면 1개월 안에 조사표 제출', base: '일어난 날', law: '산업안전보건법 제57조, 시행규칙 제73조', keep: 3, by: (r) => (must(r) ? month(r.date) : ''),
      fields: [['staff', '다친 직원', 'staff'], ['time', '시각', 'time'], ['place', '일어난 곳', 'text'], ['rest', '쉰 날수', 'number'], ['dead', '사망', 'select', ['아님', '사망']], ['part', '다친 곳과 정도', 'text'], ['what', '어떻게 일어났나', 'area'], ['why', '원인', 'area'], ['plan', '다시 일어나지 않게 할 일', 'area'], ['sent', '산업재해조사표 낸 날 (해당 시)', 'date'], ['okBy', '확인한 사람', 'select', ['근로자대표', '다친 직원 본인']], ['ok', '확인받은 날', 'date'], ['other', '다른 의견 (해당 시)', 'text']], steps: [['ok', '확인받기'], ['sent', '조사표 내기']] },
    leak: { tab: 'priv', name: '개인정보 유출', when: '개인정보가 새어 나간 것을 알았을 때', limit: '안 때부터 72시간', base: '알게 된 날', law: '개인정보 보호법 제34조, 시행령 제39조·제40조', by: (r) => plus(r.date, 3),
      fields: [['time', '알게 된 시각', 'time'], ['what', '새어 나간 항목', 'text'], ['size', '몇 명분', 'text'], ['told', '당사자에게 알린 날', 'date'], ['toldAt', '알린 시각', 'time'], ['how', '알린 방법', 'text'], ['need', '신고 대상 (하나라도 맞으면 신고)', 'checks', ['1천 명 이상', '건강 등 민감정보나 주민등록번호', '밖에서 몰래 들어옴(해킹)']], ['sent', '신고한 날 (해당 시)', 'date'], ['sentAt', '신고한 시각 (해당 시)', 'time'], ['where', '신고한 곳 (해당 시)', 'text'], ['fix', '피해를 줄이려고 한 일', 'area']], steps: [['told', '알리기'], ['sent', '신고하기']] },
    view: { tab: 'priv', name: '열람 요구', when: '본인이 자기 개인정보를 보여 달라고 했을 때', limit: '요구받은 날부터 10일', base: '요구받은 날', law: '개인정보 보호법 제35조, 시행령 제41조', by: (r) => plus(r.date, 10),
      fields: [['what', '요구한 분', 'text'], ['item', '보려는 것', 'text'], ['done', '보여 드린 날', 'date'], ['late', '미룬다고 알린 날 (해당 시)', 'date'], ['why', '미루는 까닭 (해당 시)', 'text']], steps: [['done', '보여 드리기']] },
    burn: { tab: 'priv', name: '개인정보 파기', when: '보관 기간이 끝나 필요 없어졌을 때', limit: '끝나면 바로', base: '보관 기간이 끝난 날', law: '개인정보 보호법 제21조', by: () => '', soft: true,
      fields: [['what', '파기할 것', 'text'], ['done', '파기한 날', 'date'], ['who', '파기한 사람', 'staff'], ['how', '방법', 'select', ['파쇄', '소각', '되살릴 수 없게 삭제']], ['keep', '따로 보관한 것과 까닭 (해당 시)', 'text'], ['until', '보관 끝나는 날 (해당 시)', 'date']], steps: [['done', '파기하기']] },
    trust: { tab: 'priv', name: '개인정보 맡긴 곳', when: '문자 발송, 급여 계산처럼 개인정보를 다루는 일을 밖에 맡길 때', limit: '맡길 때 문서로', base: '계약한 날', law: '개인정보 보호법 제26조', by: () => '',
      fields: [['what', '맡긴 곳', 'text'], ['work', '맡긴 일', 'text'], ['open', '맡긴 일과 곳을 공개한 날', 'date'], ['where', '공개한 곳', 'text'], ['edu', '맡은 곳을 교육한 날', 'date'], ['check', '점검한 날', 'date'], ['res', '점검 결과', 'text'], ['end', '계약 끝난 날 (해당 시)', 'date']], steps: [['open', '공개하기'], ['check', '점검하기']] },
    policy: { tab: 'priv', name: '처리방침·책임자·관리계획', when: '처음 정하거나 바꾸었을 때', limit: '정하면 공개', base: '정한 날', law: '개인정보 보호법 제29조~제31조', by: () => '',
      fields: [['what', '무엇', 'select', ['개인정보 처리방침', '개인정보 보호책임자', '내부 관리계획']], ['name', '책임자 이름', 'staff'], ['open', '공개한 날', 'date'], ['where', '공개한 곳', 'text']], steps: [['open', '공개하기']] },
  };
  /* 방문요양·방문목욕에서 흔한 위험. 불러와서 우리 기관에 맞게 고친다 */
  const COMMON = [
    ['수급자 댁, 일으키고 옮기기', '허리·어깨를 다침', '줄여야 함', '두 사람이 하거나 이동 보조 용품을 쓰고, 드는 자세를 교육함'],
    ['수급자 댁, 욕실', '젖은 바닥에서 미끄러짐', '줄여야 함', '미끄럼 방지 신발과 매트를 씀'],
    ['방문하러 가는 길', '교통사고, 빙판에서 넘어짐', '줄여야 함', '이동 시간을 넉넉히 잡고 눈·비 오는 날 미리 알림'],
    ['수급자 댁, 부엌', '뜨거운 물과 불에 뎀, 칼에 베임', '줄여야 함', '조리 순서를 정하고 구급약품을 갖춤'],
    ['돌봄 모두', '감염병에 옮음', '줄여야 함', '장갑과 마스크를 드리고 손 씻기를 교육함'],
    ['돌봄 모두', '폭언, 폭행, 성희롱', '줄여야 함', '인권보호 지침을 안내하고, 생기면 두 사람이 가거나 담당을 바꿈'],
    ['수급자 댁', '반려동물에게 물림', '줄여야 함', '방문 전에 묶거나 따로 두도록 부탁함'],
    ['목욕차량', '감전, 뜨거운 물에 뎀', '줄여야 함', '쓰기 전에 설비와 물 온도를 확인함'],
  ];
  const must = (r) => (r.x || {}).dead === '사망' || Number((r.x || {}).rest) >= 3;
  const all = (data) => (Array.isArray((data.office || {}).dues) ? data.office.dues : []).filter((r) => r && TYPES[r.type]);

  function clean(r) {
    const T = TYPES[(r || {}).type]; if (!T || !isDay(r.date)) return null;
    const x = {}, from = r.x || {};
    T.fields.forEach(([k, , how, list]) => { const v = from[k];
      if (how === 'checks') { const l = list.filter((o) => (Array.isArray(v) ? v : []).includes(o)); if (l.length) x[k] = l; }
      else if (how === 'people') { const l = (Array.isArray(v) ? v : []).map(String).filter(Boolean); if (l.length) x[k] = l; }
      else if (how === 'rows') { const l = (Array.isArray(v) ? v : []).map((row) => list.map(([, h, o], i) => { const c = t((row || [])[i]).slice(0, 300); return h === 'date' ? (isDay(c) ? c : '') : h === 'select' ? (o.includes(c) ? c : '') : c; })).filter((row) => row.some(Boolean)); if (l.length) x[k] = l; }
      else if (how === 'date' ? isDay(v) : how === 'select' ? list.includes(v) : how === 'time' ? /^\d{2}:\d{2}$/.test(v || '') : how === 'number' ? t(v) !== '' && Number(v) >= 0 : t(v)) x[k] = t(v).slice(0, 2000); });
    const out = { id: r.id || '', type: r.type, date: r.date, x }; if (t(r.memo)) out.memo = t(r.memo);
    if (Array.isArray(r.files) && r.files.length) out.files = r.files.filter((f) => f && f.path).map((f) => ({ path: String(f.path), name: t(f.name), size: Number(f.size) || 0 }));
    return out;
  }
  // 아직 끝내지 않은 대책(위험성평가)
  const openFix = (r) => ((r.x || {}).rows || []).filter((row) => row[2] === '줄여야 함' && !row[5]);
  /* 남은 차례 → [['칸', '할 일'], …] */
  function left(r) {
    const x = r.x || {}; return TYPES[r.type].steps.filter(([k]) => {
      if (k === 'fix') return openFix(r).length > 0;
      if (r.type === 'leak' && k === 'sent') return !!(x.need || []).length && !x.sent;
      if (r.type === 'view' && x.late) return false; // 미룬다고 알렸으면 기한은 지킨 것
      if (r.type === 'harm') return must(r) && !x[k];
      if (r.type === 'trust' && x.end) return false;
      return !x[k];
    });
  }
  /* 상태 → {u: done·todo·soon·over, t: 할 일, by: 기한} */
  function state(r, today) {
    const l = left(r), by = TYPES[r.type].by(r); if (!l.length) return { u: 'done', t: '끝', by: '' };
    if (!by) return { u: TYPES[r.type].soft ? 'soon' : 'todo', t: l[0][1], by: '' };
    const n = Math.round((Date.parse(by) - Date.parse(today)) / 86400000); return { u: n < 0 ? 'over' : n <= 7 ? 'soon' : 'todo', t: l[0][1], by };
  }
  // 보존이 끝나는 날(3년)
  const keepTo = (r) => (TYPES[r.type].keep ? `${Number(r.date.slice(0, 4)) + TYPES[r.type].keep}${r.date.slice(4)}` : '');
  const list = (data, tab, today) => all(data).filter((r) => !tab || TYPES[r.type].tab === tab).map((r) => ({ r, s: state(r, today) })).sort((a, b) => (a.s.u === 'done') - (b.s.u === 'done') || (a.s.u !== 'done' ? String(a.s.by || '9').localeCompare(b.s.by || '9') : 0) || b.r.date.localeCompare(a.r.date));
  // 한 줄로 부르는 이름
  const title = (r, data) => { const x = r.x || {}, n = (id) => (((data || {}).staff || []).find((s) => s.id === id) || {}).name || ''; return r.type === 'harm' ? n(x.staff) || x.place || '' : r.type === 'risk' ? x.kind || '' : r.type === 'board' ? (x.rows || []).map((w) => w[0]).filter(Boolean).join(', ') : x.what || ''; };
  /* 표와 인쇄에 쓰는 칸 → [보이는 말, 글, 꼴, 원래 값, 열] */
  const rowsOf = (r, data) => TYPES[r.type].fields.map(([k, label, how, list0]) => { const v = (r.x || {})[k], n = (id) => (((data || {}).staff || []).find((s) => s.id === id) || {}).name || ''; return [label, how === 'date' ? t(v).replace(/-/g, '.') : how === 'staff' ? n(v) : how === 'people' ? (v || []).map(n).filter(Boolean).join(', ') : how === 'checks' ? (v || []).join(', ') : how === 'rows' ? '' : t(v), how, v, list0]; });
  function put(data, r) { const rec = clean(r); if (!rec) return null; const o = data.office = data.office || {}; o.dues = all(data).filter((x) => x.id !== rec.id).concat(rec); return rec; }
  const drop = (data, id) => { if (data.office) data.office.dues = all(data).filter((x) => x.id !== id); };

  /* 퇴사한 직원의 임금·퇴직금: 14일 안에 준다(근로기준법 제36조, 퇴직급여보장법 제9조). 직원.flow.out = {wage, sev, irp, none, agree, until} */
  const OUT_FROM = '2026-12-01'; // 이 칸이 생기기 전에 퇴사한 사람을 새로 빨갛게 만들지 않는다
  function cleanOut(o) { const out = {}; ['wage', 'sev', 'agree', 'until'].forEach((k) => { if (isDay((o || {})[k])) out[k] = o[k]; }); ['irp', 'none'].forEach((k) => { if ((o || {})[k]) out[k] = true; }); if (t((o || {}).memo)) out.memo = t(o.memo); return out; }
  function outPay(s, today) {
    const o = (s.flow || {}).out || {}, by = isDay(o.until) && o.agree ? o.until : s.leave ? plus(s.leave, 14) : ''; if (!s.leave || s.leave > today) return { u: 'none', t: '', by: '' };
    const need = [!o.wage && '임금', !o.sev && !o.none && '퇴직금'].filter(Boolean); if (!need.length) return { u: 'done', t: [o.wage, o.sev].filter(Boolean).sort().pop(), by: '' };
    if (s.leave < OUT_FROM && !Object.keys(o).length) return { u: 'old', t: '', by: '' };
    const n = Math.round((Date.parse(by) - Date.parse(today)) / 86400000); return { u: n < 0 ? 'over' : n <= 7 ? 'soon' : 'todo', t: `${need.join('·')} 주기`, by };
  }

  /* 연차 사용 촉진(근로기준법 제61조). 1년 이상 일한 직원: 끝나기 6개월 전부터 10일 안에 남은 날수를 알리고 쓸 날을 정해 달라고 서면으로 요청 → 직원이 10일 안에 답 → 답이 없으면 2개월 전까지 날을 정해 서면으로 알림.
     1년이 안 된 직원: 3개월 전부터 10일 안에 요청, 답이 없으면 1개월 전까지(먼저 생긴 9일). 이 화면은 1년 이상만 센다. data.leaveSet[직원]['p:' + 시작일] = {ask, got, set, plan} */
  const back = (d, n) => LTC.leave.months(d, -n);
  function push(s, data, today) {
    const L = LTC.leave.of(s, data, today), p = L.period; if (!p || !p.n || (L.why && !L.own) || L.left <= 0 || (s.leave && s.leave <= today)) return null;
    const v = ((data.leaveSet || {})[s.id] || {})[`p:${p.from}`] || {}, from = back(p.to, 6), askBy = plus(from, 9), setBy = back(p.to, 2); if (today < from && !v.ask) return null;
    const step = !v.ask ? ['남은 날 알리기', askBy] : !v.got && !v.set ? (today > plus(v.ask, 10) ? ['쓸 날 정해 알리기', setBy] : ['답 기다리는 중', plus(v.ask, 10)]) : null;
    return { v, p, left: L.left, from, askBy, setBy, step, done: !step, u: !step ? 'done' : step[1] < today ? 'late' : Date.parse(step[1]) - Date.parse(today) <= 7 * 86400000 ? 'soon' : 'todo' };
  }

  LTC.orgDue = { TABS, TYPES, COMMON, all, clean, left, state, keepTo, list, title, rowsOf, put, drop, must, cleanOut, outPay, push };
  if (typeof module !== 'undefined' && module.exports) module.exports = LTC.orgDue;
})(typeof window === 'undefined' ? globalThis : window);
