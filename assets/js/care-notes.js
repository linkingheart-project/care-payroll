/* 수급자 기록 묶음: 기초평가(낙상·욕창·인지·욕구사정), 상담일지, 안내사항 제공. 화면과 무관한 순수 함수만 둔다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  if (typeof module !== 'undefined' && module.exports && !LTC.agree) require('./agree.js');
  const AREAS = ['신체 상태', '질병', '인지 상태', '의사소통', '영양 상태', '가족 및 환경', '주관적 욕구', '자원 이용', '총평'];
  // every: half(반기 1회) · year(연 1회) · month(월 1회) · once(한 번)
  /* 직원 고충: 앞의 네 가지는 일을 바꿔 주고 그 수급자나 가족과 상담해야 한다(노인장기요양보험법 제35조의4, 시행령 제14조의4) */
  const GRIEF = ['폭언·폭행·상해', '성희롱·성폭력', '급여 외 행위 요구', '근무·임금', '동료·상사', '그 밖'], griefLaw = (r) => GRIEF.slice(0, 3).includes(((r || {}).x || {}).kind);
  const griefLeft = (r) => { const x = (r || {}).x || {}; return griefLaw(r) ? [!x.move && !x.done && '맡은 일 바꾸기', !x.meet && '수급자·가족 상담'].filter(Boolean) : []; };
  /* 교육 시간(분). '2시간', '1시간 30분', '09:00 ~ 11:00'처럼 적은 것을 읽는다. 모르면 0 */
  const eduMin = (r) => { const v = String((r || {}).to || ''), a = /(\d{1,2}):(\d{2})\s*[~\-–]\s*(\d{1,2}):(\d{2})/.exec(v); if (a) return Math.max(0, (a[3] * 60 + +a[4]) - (a[1] * 60 + +a[2])); const h = /(\d+(?:\.\d+)?)\s*시간/.exec(v), m = /(\d+)\s*분/.exec(v); return Math.round((h ? h[1] * 60 : 0) + (m ? +m[1] : 0)); };
  /* 노인인권교육은 해마다 4시간(노인장기요양보험법 시행규칙 제27조의2제2항) → { min, known: 시간이 모두 적혔는지, left } */
  const RIGHTS_MIN = 240, rightsTime = (list, id, year) => { const l = (list || []).filter((r) => r.clientId === id && r.type === 'edu' && r.kind === '노인인권' && r.date.slice(0, 4) === String(year)), min = l.reduce((a, r) => a + eduMin(r), 0); return { n: l.length, min, known: l.length > 0 && l.every((r) => eduMin(r) > 0), left: Math.max(0, RIGHTS_MIN - min) }; };
  const timeText = (m) => [m >= 60 ? `${Math.floor(m / 60)}시간` : '', m % 60 ? `${m % 60}분` : ''].filter(Boolean).join(' ') || '0분';
  const TYPES = {
    fall: { label: '낙상위험도', tab: 'assess', every: 'half', score: [0, 40], judge: (s) => (s >= 11 ? '고위험' : s >= 5 ? '위험' : '낮음'), hint: '11점 이상 고위험, 5~10점 위험, 4점 이하 낮음' },
    sore: { label: '욕창위험도', tab: 'assess', every: 'half', score: [6, 23], judge: (s) => (s <= 12 ? '고위험' : s <= 18 ? '위험' : '낮음'), hint: '12점 이하 고위험(9점 이하는 매우 높음), 13~18점 위험, 19점 이상 낮음' },
    cog: { label: '인지기능', tab: 'assess', every: 'half', score: [0, 30], results: ['정상', '저하의심', '치매진단'] },
    need: { label: '욕구사정', tab: 'assess', every: 'year', areas: AREAS },
    plan: { label: '급여제공계획', tab: 'assess', every: 'year', kinds: ['방문요양', '방문목욕'], to: '적용기간', action: '종합의견', actionHint: '요양보호사와 가족이 함께 알아야 할 것. 이용계획서의 필요내용과 다르게 제공하면 그 까닭도 적습니다.', dateLabel: '작성일', textLabel: '계획 내용 (목표, 세부 제공내용)' },
    review: { label: '결과평가', tab: 'assess', every: 'half', kinds: ['방문요양', '방문목욕'], dateLabel: '작성일', textLabel: '총평 (종합소견)' },
    consult: { label: '상담일지', tab: 'consult', every: 'month', kinds: ['방문상담(요양)', '상담(목욕)', '직원변경 상담'], methods: ['방문', '전화'], to: '상담 대상', action: '조치·급여반영' },
    duty: { label: '업무수행일지', tab: 'duty', every: 'month', kinds: ['방문요양', '방문목욕'], to: '방문 시각 · 급여 제공 직원', action: '조치한 것', dateLabel: '방문한 날', textLabel: '확인한 내용 (급여 제공, 수급자 상태)' },
    due: { label: '미납 관리', tab: 'due', every: 'once', kinds: ['전화', '문자', '방문', '우편', '조정 처리'], to: '상대 (보호자 등)', action: '약속·결과', dateLabel: '관리한 날', textLabel: '내용' },
    guide: { label: '안내사항 제공', tab: 'guide', every: 'once', kinds: ['수급자 안전관리 자료', '직원인권 보호지침', '급여제공범위 안내'], to: '받은 사람' },
    /* 칸이 여럿인 서류. fields: [이름, 보이는 말, 꼴(staff·select·date·text·area·checks), 고를 것]. 적은 값은 기록.x에 넣는다 */
    assign: { label: '직원 배정·인계', tab: 'assign', every: 'once', kinds: ['처음 배정', '직원 변경'], dateLabel: '인계한 날', byLabel: '배정한 사람', textLabel: '특이사항 (주의할 점)', fields: [
      ['svc', '급여', 'select', ['방문요양', '방문요양 (가족요양)', '방문목욕']], ['why', '바뀐 까닭', 'select', ['교체', '퇴직', '휴직', '인사발령', '휴가·병가', '기타']], ['from', '전 요양보호사', 'staff'], ['to', '맡을 요양보호사', 'staff'], ['start', '첫 급여일', 'date'],
      ['fam', '가족요양', 'select', ['아님', '60분', '90분']], ['famWhy', '가족관계·사유', 'text'], ['body', '신체 상태', 'area'], ['ill', '질병 상태', 'area'], ['home', '가정 및 생활환경', 'area']] },
    close: { label: '종결 신청·안내', tab: 'close', every: 'once', kinds: ['이용자 신청', '기관 안내'], dateLabel: '종결한 날', textLabel: '종결 전 상담 내용', fields: [
      ['why', '종결 사유', 'select', ['타기관 이용', '타서비스 이용', '등급변동', '장기입원', '사망', '계약기간 종료', '기타']], ['asked', '신청·안내한 날', 'date'], ['who', '신청인 (관계)', 'text'], ['where', '옮겨 가는 곳', 'text'], ['signed', '서명 받은 날', 'date']] },
    transfer: { label: '연계기록지', tab: 'close', every: 'once', action: '종합 소견', dateLabel: '작성일', textLabel: '특이사항 (주의할 점)', fields: [
      ['org', '받는 기관', 'text'], ['how', '전달 방법', 'select', ['우편', '팩스', '직접 전달']], ['gave', '제공한 급여', 'area'], ['state', '현재 심신기능 상태', 'area'], ['next', '종결 후 이용계획 (희망급여)', 'area']] },
    settle: { label: '정산·서류 확인', tab: 'close', every: 'once', dateLabel: '확인일', byLabel: '확인한 직원', textLabel: '비고', fields: [
      ['pay', '본인부담금', 'select', ['정산 완료', '미납 있음']], ['done', '확인한 것', 'checks', ['남은 일정 정리', '공단 계약 종료 확인', '요양보호사에게 알림', '기록지 모두 회수', '서류 보관']]] },
    notice: { label: '급여내역 안내', tab: 'notice', every: 'once', kinds: ['알림톡', '문자', '이메일', '우편', '직접 드림', '공단 앱'], kindLabel: '방법', dateLabel: '보낸 날', byLabel: '보낸 직원', textLabel: '비고', fields: [
      ['ym', '급여 월', 'month'], ['to', '받는 분', 'text'], ['got', '받은 것 확인', 'select', ['받음', '못 받음']], ['what', '보낸 내용', 'checks', ['급여제공내역', '급여제공기록지', '본인부담금 청구서', '납부확인서']]] },
    gear: { label: '복지용구 정기점검', tab: 'gear', every: 'once', methods: ['방문', '유선'], to: '상담한 분 (관계)', action: '조치한 것 (해당 시)', dateLabel: '확인한 날', byLabel: '담당자', textLabel: '사용하며 불편한 점, 특이사항', fields: [
      ['goods', '점검한 제품', 'text'], ['work', '기능·안전', 'select', ['이상 없음', '손볼 것 있음']], ['clean', '위생 상태', 'select', ['깨끗함', '닦거나 바꿔야 함']], ['stay', '수급자가 계신 곳', 'select', ['댁', '병원 입원', '시설 입소']], ['done', '조치한 날 (해당 시)', 'date'], ['noGo', '방문하지 못한 까닭 (해당 시)', 'select', ['입원', '섬·벽지', '천재지변', '그 밖']]] },
    // 직원 기록. 기록의 clientId 칸에 그 직원의 id를 넣는다(작성자는 staffId)
    cert: { who: 'staff', label: '자격증', tab: 'cert', every: 'once', kinds: ['요양보호사', '사회복지사', '간호사', '간호조무사', '물리치료사', '그 밖'], to: '자격증 번호', dateLabel: '발급일', textLabel: '발급기관' },
    edu: { who: 'staff', label: '교육', tab: 'edu', every: 'year', kinds: ['개인정보', '긴급지원', '노인인권', '노인학대', '보수교육', '아동학대', '자살예방', '장애인인식', '장애인학대', '직장 내 괴롭힘', '직장 내 성희롱', '퇴직연금', '운영규정', '급여제공지침', '신규직원 교육', '인지프로그램', '산업안전보건(채용 시)', '산업안전보건(정기)', '그 밖'], to: '교육 시간·기관', dateLabel: '교육한 날', textLabel: '교육 내용' },
    health: { who: 'staff', label: '건강검진', tab: 'health', every: 'year', kinds: ['일반 건강검진', '입사 전 건강검진', '결핵 검진'], results: ['정상', '유소견', '재검'], dateLabel: '검진한 날', textLabel: '메모' },
    talk: { who: 'staff', label: '직원 상담', tab: 'talk', every: 'year', methods: ['대면', '전화'], action: '조치한 내용', dateLabel: '상담한 날', textLabel: '상담 내용', tail: '조치와 기관운영 반영', fields: [['need', '조치 필요 여부', 'select', ['필요 없음', '필요함', '30일 안에 어려움']], ['done', '조치한 날', 'date'], ['apply', '기관운영에 반영한 것', 'text'], ['on', '반영한 날', 'date']] },
    grief: { who: 'staff', label: '고충처리', tab: 'talk', every: 'once', action: '처리 결과', dateLabel: '접수한 날', textLabel: '고충 내용', tail: '조치와 결과 알림', fields: [['kind', '고충 종류', 'select', GRIEF], ['how', '접수 방법', 'select', ['대면', '전화', '고충처리함', '온라인']], ['move', '맡은 일을 바꾼 날 (해당 시)', 'date'], ['meet', '수급자·가족과 상담한 날 (해당 시)', 'date'], ['done', '조치한 날', 'date'], ['tell', '결과를 알린 날', 'date'], ['tellHow', '알린 방법', 'select', ['대면', '전화', '문서', '문자·카카오톡']]] },
    leave: { who: 'staff', label: '휴가', tab: 'leave', every: 'once', kinds: ['연차', '반차', '유급휴일 대체', '병가'], dateLabel: '쉬는 날', byLabel: '확인한 직원', textLabel: '사유', ahead: true, fields: [
      ['to', '마지막 날', 'date'], ['days', '쓰는 날수', 'text'], ['cover', '대신 갈 직원', 'staff'], ['holi', '일한 유급휴일 (유급휴일 대체만)', 'date']] },
    log: { who: 'staff', label: '근무일지', tab: 'log', every: 'once', dateLabel: '작성일', byLabel: '작성자', textLabel: '특이사항', fields: [['did', '오늘 한 일', 'area'], ['next', '내일 할 일', 'area']] },
  };
  const STAFF_TABS = [['cert', '자격증'], ['edu', '교육'], ['health', '건강검진'], ['talk', '상담·고충'], ['leave', '휴가'], ['log', '근무일지']];
  const LAW_EDU = TYPES.edu.kinds.slice(0, 12), EVAL_EDU = TYPES.edu.kinds.slice(12, 16); // 법정·기관 교육 12과목, 평가 매뉴얼의 교육 4가지
  const REQUIRED_EDU = LAW_EDU;
  const OLD_EDU = { '노인인권·학대예방': '노인인권', '직장 내 성희롱 예방': '직장 내 성희롱', '개인정보 보호': '개인정보', '장애인 인식개선': '장애인인식', '직장 내 괴롭힘 예방': '직장 내 괴롭힘' };
  const whoOf = (type) => (TYPES[type] || {}).who || 'client';
  const TABS = [['assess', '기초평가'], ['consult', '상담일지'], ['duty', '업무수행일지'], ['guide', '안내사항'], ['notice', '급여내역 안내'], ['due', '미납 관리'], ['assign', '배정·인계'], ['close', '종결 서류'], ['gear', '복지용구 점검']];
  /* ---------- 기초평가 회차 ----------
     날짜가 달라도 같은 회차면 한 줄이다. 회차를 정하지 않은 기록은 날짜로 묶어 보여 주기만 하고, 회차를 고르거나 만들 때 비로소 적어 둔다.
     수급자.rounds = [{id, y: 연도, h: 1|2, why: 이유, at: 만든 날}], 기록.round = 회차 id */
  const ROUND = ['fall', 'sore', 'cog', 'need', 'plan', 'review'], WHY = ['정기', '신규', '낙상·사고', '퇴원', '상태 변화', '상담 반영', '사례관리', '결과평가 반영', '등급 변경', '기타'];
  const slotOf = (r) => (r.type === 'plan' || r.type === 'review' ? `${r.type}|${r.kind || ''}` : r.type), dnum = (s) => Math.round(Date.parse(`${s}T00:00:00Z`) / 86400000);
  const NEAR = 45; // 정해 둔 회차에는 이 날수 안의 기록만 저절로 붙는다
  /* 그 해의 회차 → [{key, id, y, h, no, why, at, recs, from, to}] 반기·날짜 순 */
  function roundsOf(client, notes, year) {
    const y = String(year), all = (client.rounds || []).filter((r) => r && r.id && (r.h === 1 || r.h === 2)).map((r) => ({ key: r.id, id: r.id, y: String(r.y), h: r.h, why: r.why || '', at: r.at || '', recs: [] })), loose = [];
    (notes || []).forEach((r) => { if (r.clientId !== client.id || !ROUND.includes(r.type)) return; const g = r.round && all.find((x) => x.id === r.round); if (g) g.recs.push(r); else if (r.date.slice(0, 4) === y) loose.push(r); });
    const list = all.filter((g) => g.y === y), fixed = new Map(list.map((g) => [g, g.recs.slice()]));
    let n = 0;
    loose.sort((a, b) => a.date.localeCompare(b.date) || ROUND.indexOf(a.type) - ROUND.indexOf(b.type)).forEach((r) => {
      const h = r.date.slice(5, 7) <= '06' ? 1 : 2; let best = null, gap = Infinity;
      list.forEach((g) => { if (g.h !== h || !g.recs.length || g.recs.some((x) => slotOf(x) === slotOf(r))) return; const d = Math.min(...g.recs.map((x) => Math.abs(dnum(x.date) - dnum(r.date)))); if (d < gap && (!fixed.has(g) || d <= NEAR)) { best = g; gap = d; } });
      if (!best) { n += 1; best = { key: `auto-${n}`, id: '', y, h, why: '', at: '', recs: [] }; list.push(best); }
      best.recs.push(r);
    });
    list.forEach((g) => { g.recs.sort((a, b) => a.date.localeCompare(b.date)); g.from = g.recs.length ? g.recs[0].date : g.at; g.to = g.recs.length ? g.recs[g.recs.length - 1].date : ''; });
    list.sort((a, b) => a.h - b.h || String(a.from).localeCompare(String(b.from)));
    [1, 2].forEach((h) => list.filter((g) => g.h === h).forEach((g, i) => { g.no = i + 1; if (!g.why) g.why = i ? '추가' : '정기'; }));
    return list;
  }
  /* 날짜로 묶어 보여 주던 회차를 적어 둔다(기록 내용은 그대로) → {옛 key: 회차 id} */
  function fixRounds(client, notes, year, newId) {
    const map = {};
    roundsOf(client, notes, year).forEach((g) => { if (!g.id) { g.id = newId(); client.rounds = (client.rounds || []).concat({ id: g.id, y: g.y, h: g.h, why: g.why === '추가' ? '' : g.why, at: g.from }); } g.recs.forEach((r) => { r.round = g.id; }); map[g.key] = g.id; });
    return map;
  }
  /* 새 회차. 이미 있던 줄이 섞이지 않게 먼저 적어 둔다 → 회차 id */
  function addRound(client, notes, o, newId) {
    fixRounds(client, notes, o.y, newId);
    const y = String(o.y), h = Number(o.h) === 2 ? 2 : 1, a = `${y}-${h === 1 ? '01-01' : '07-01'}`, z = `${y}-${h === 1 ? '06-30' : '12-31'}`, id = newId();
    client.rounds = (client.rounds || []).concat({ id, y, h, why: WHY.includes(o.why) ? o.why : '', at: o.at >= a && o.at <= z ? o.at : z });
    return id;
  }
  const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
  const t = (v) => String(v == null ? '' : v).trim();
  const key = (s) => t(s).replace(/\s/g, '');
  const periodOf = (type, date) => { const e = (TYPES[type] || {}).every; return e === 'half' ? `${date.slice(0, 4)}-${Number(date.slice(5, 7)) <= 6 ? 'H1' : 'H2'}` : e === 'month' ? date.slice(0, 7) : e === 'year' ? date.slice(0, 4) : ''; };

  /* 한 건을 반듯하게. 종류·수급자·날짜가 없으면 null */
  function clean(r) {
    const T = TYPES[r.type];
    if (!T || !r.clientId || !isDate(r.date)) return null;
    const out = { id: r.id || '', clientId: r.clientId, type: r.type, date: r.date, staffId: r.staffId || '', text: t(r.text) };
    if (T.score) { const n = Number(r.score); if (t(r.score) !== '' && Number.isFinite(n)) out.score = Math.round(n); }
    if (T.score || T.results) out.result = T.judge && out.score !== undefined ? T.judge(out.score) : (T.results || []).includes(r.result) ? r.result : T.score ? t(r.result) : T.results[0];
    if (r.type === 'edu' && OLD_EDU[r.kind]) r = Object.assign({}, r, { kind: OLD_EDU[r.kind] });
    if (T.kinds) out.kind = T.kinds.includes(r.kind) ? r.kind : T.kinds[r.type === 'cert' || r.type === 'edu' ? T.kinds.length - 1 : 0];
    if (T.methods) out.method = T.methods.includes(r.method) ? r.method : T.methods[0];
    if (T.to) out.to = t(r.to);
    if (T.action) out.action = t(r.action);
    if (r.file && r.file.path) out.file = { path: String(r.file.path), name: t(r.file.name), size: Number(r.file.size) || 0 };
    { const more = (Array.isArray(r.more) ? r.more : []).filter((x) => x && x.path).map((x) => ({ path: String(x.path), name: t(x.name), size: Number(x.size) || 0 })); if (more.length) { if (!out.file) out.file = more.shift(); if (more.length) out.more = more; } } // 더 붙인 파일
    if (r.form && typeof r.form === 'object' && Object.keys(r.form).length) { try { const s = JSON.stringify(r.form); if (s.length < 60000) out.form = JSON.parse(s); } catch (err) { /* 못 쓰는 값은 버린다 */ } } // 공단 서식에 체크하고 적은 값
    if (r.auto && r.auto.at && Array.isArray(r.auto.why)) out.auto = { at: String(r.auto.at).slice(0, 10), why: r.auto.why.slice(0, 20).map((w) => [t(w[0]).slice(0, 40), t(w[1]).slice(0, 600)]) }; // 자동작성한 날과 칸마다 쓴 근거
    if (r.ag && LTC.agree) { const a = LTC.agree.clean(r.ag, out); if (a) out.ag = a; } // 설명한 것·설명한 날·서명한 날을 따로
    if (r.type === 'plan') ['told', 'sent'].forEach((k) => { const v = k === 'told' && out.ag ? LTC.agree.doneOn(out.ag) : k === 'told' && r.ag ? '' : r[k]; if (isDate(v)) out[k] = v; }); // 설명하고 서명 받은 날, 공단에 통보한 날
    if ((r.type === 'duty' || r.type === 'consult') && r.link) out.link = String(r.link); // 서로 이어진 업무수행일지와 상담일지
    if (r.round && ROUND.includes(r.type)) out.round = String(r.round); // 기초평가 회차
    if (T.fields) { const x = {}, from = r.x || {}; T.fields.forEach(([k, , how, list]) => { const v = from[k];
      if (how === 'checks') { const l = list.filter((o) => (Array.isArray(v) ? v : []).includes(o)); if (l.length) x[k] = l; } else if (how === 'date' ? isDate(v) : how === 'month' ? /^\d{4}-(0[1-9]|1[0-2])$/.test(v) : how === 'select' ? list.includes(v) : t(v)) x[k] = t(v); }); out.x = x; }
    if (T.areas) { out.areas = {}; T.areas.forEach((a) => { const v = t((r.areas || {})[a]); if (v) out.areas[a] = v; }); }
    return out;
  }
  /* 넣기·고치기 → 새 목록. 같은 id면 바꾼다 */
  function put(list, rec, newId) {
    const c = clean(rec); if (!c) return null;
    if (!c.id) c.id = newId();
    return { list: (list || []).filter((x) => x.id !== c.id).concat(c), rec: c };
  }
  /* 업무수행일지 → 상담일지 연동. talk: 넘길 내용 { text, action }, was: 앞서 넘긴 내용.
     이어진 상담일지(없으면 같은 날 같은 급여의 상담일지)를 맞추고, 없으면 새로 만든다. 상담일지에서 따로 고친 글은 바꾸지 않는다 → { list, duty, consult, act } */
  function linkConsult(list, duty, talk, was, newId) {
    const kind = duty.kind === '방문목욕' ? '상담(목욕)' : '방문상담(요양)', all = list || [];
    const old = all.find((x) => x.type === 'consult' && (x.id === duty.link || x.link === duty.id)) || all.find((x) => x.type === 'consult' && x.clientId === duty.clientId && x.date === duty.date && x.kind === kind && !x.link), mine = old && old.link === duty.id;
    const keep = (k) => { const v = t(old && old[k]); return v && !(mine && v === t((was || {})[k])) ? v : t(talk[k]); };
    const got = put(all, Object.assign({ method: '방문', to: '수급자(보호자)' }, old, { clientId: duty.clientId, type: 'consult', date: duty.date, staffId: duty.staffId || (old || {}).staffId || '', kind, text: keep('text'), action: keep('action'), link: duty.id }), newId);
    const two = put(got.list, Object.assign({}, duty, { link: got.rec.id }), newId);
    return { list: two.list, duty: two.rec, consult: got.rec, act: !old ? 'new' : mine ? 'sync' : 'join' };
  }
  /* 평가에서 위험이 나왔는데 급여제공계획에 한마디도 없는 것 → [{type, level, date, id}] */
  function planGaps(notes, plan) {
    const from = `${Number(String(plan.date || '').slice(0, 4)) - 1}${String(plan.date || '').slice(4)}`, said = JSON.stringify([plan.form || {}, plan.text || '', plan.action || '', plan.areas || {}]);
    return [['fall', /낙상|넘어|미끄/, (l) => l === '위험' || l === '고위험'], ['sore', /욕창|피부|체위|자세/, (l) => l === '위험' || l === '고위험'], ['cog', /인지|치매|기억|회상/, (l) => /저하|치매/.test(l)]].map(([type, word, bad]) => {
      const r = (notes || []).filter((x) => x.clientId === plan.clientId && x.type === type && x.date <= plan.date && x.date >= from).sort((a, b) => b.date.localeCompare(a.date))[0]; if (!r) return null;
      const T = TYPES[type], level = r.result || (T.judge && r.score !== undefined && r.score !== '' ? T.judge(Number(r.score)) : ''); return bad(level) && !word.test(said) ? { type, level, date: r.date, id: r.id } : null; }).filter(Boolean);
  }
  /* 산업안전보건교육: 채용할 때 받은 시간과 반기마다 받은 시간(분) */
  function safeEdu(list, id, year) {
    const l = (list || []).filter((r) => r.clientId === id && r.type === 'edu'), sum = (k, a, b) => { const g = l.filter((r) => r.kind === k && r.date >= a && r.date <= b); return { n: g.length, min: g.reduce((x, r) => x + eduMin(r), 0), rec: g.sort((x, y) => y.date.localeCompare(x.date))[0] }; };
    return { hire: sum('산업안전보건(채용 시)', '0', '9'), half: [sum('산업안전보건(정기)', `${year}-01-01`, `${year}-06-30`), sum('산업안전보건(정기)', `${year}-07-01`, `${year}-12-31`)] };
  }
  /* 상담 대상 '이름(가족(자녀))' → 이름과 관계. 마지막 닫는 괄호까지 읽는다 */
  const nameRel = (s) => { const t = String(s || '').trim(), i = t.indexOf('('), j = t.lastIndexOf(')'); return i > 0 ? [t.slice(0, i).trim(), t.slice(i + 1, j > i ? j : undefined).trim()] : [t, '']; };
  /* 상담일지를 보여 줄 모양으로 다듬는다. 저장된 자료는 그대로 두고, 예전에 옮겨 온 기록의 끊긴 관계·겹친 시간만 바로잡는다 */
  function consultView(r) {
    if (!r || r.type !== 'consult') return r; const K = LTC.formKit, SP = K && K.SPECS.consult; if (!SP) return r;
    const kr = K.keyOf(SP, /^관계$/), kt = K.keyOf(SP, /^상담시간$/), form = Object.assign({}, r.form), out = Object.assign({}, r, { form }), [who, rel] = nameRel(r.to), had = String(form[kr] || '').trim();
    if (who && rel && !/^(수급자|보호자)$/.test(who) && (!had || rel === had || rel.startsWith(had))) { out.to = who; form[kr] = rel; }
    const L = String(r.text || '').split('\n'), m = /^(?:상담(?:구분|종류)\s*:\s*([^·\n]*?))?\s*(?:·\s*)?(\d{1,2}:\d{2}\s*~\s*\d{1,2}:\d{2})?$/.exec(L[0].trim());
    if (L[0].trim() && m && (m[1] || m[2])) { const t = (m[2] || '').replace(/\s/g, ''), flat = (s) => String(s || '').replace(/[\s()]/g, ''), sort = flat(m[1]), kind = flat(r.kind); if (t && !form[kt]) form[kt] = t;
      L.shift(); if (sort && !kind.includes(sort) && !/^(방문|정기|방문요양|방문목욕|방문상담|수급자상담)$/.test(sort)) L.unshift(`상담구분: ${m[1].trim()}`); out.text = L.join('\n').replace(/^\n+/, ''); }
    return out;
  }
  const summaryOf = (r) => { const T = TYPES[r.type]; return r.type === 'notice' ? `${(r.x || {}).ym ? `${Number(r.x.ym.slice(5))}월분 ` : ''}${r.kind}` : r.type === 'close' ? `${r.kind}${(r.x || {}).why ? ` · ${r.x.why}` : ''}` : r.type === 'transfer' ? (r.x || {}).org || '작성' : r.type === 'settle' ? (r.x || {}).pay || '확인' : r.type === 'duty' || r.type === 'due' ? r.kind : r.type === 'health' ? `${r.kind} · ${r.result}` : r.type === 'talk' ? r.method : r.type === 'grief' ? (r.action ? '처리함' : '처리 전') : T.score ? [r.score !== undefined ? `${r.score}점` : '', r.result].filter(Boolean).join(' ') : T.areas ? `작성 ${Object.keys(r.areas || {}).length}/${T.areas.length}` : r.type === 'consult' ? `${r.kind} · ${r.method}` : r.kind; };
  /* 기록을 넣으면 수급자 전 과정의 날짜도 맞춘다(더 최근일 때만) → 바뀌었는지 */
  function touchFlow(client, rec) {
    if (rec.type === 'close') { client.flow = Object.assign({}, client.flow, { end: { date: rec.date, memo: [(rec.x || {}).why, (rec.x || {}).where].filter(Boolean).join(' · ') || rec.kind, rec: rec.id } }); return true; } // 종결 서류를 쓰면 종결한 날이 된다
    if (rec.type === 'assign') { const d = (rec.x || {}).start; if (!d || ((client.flow || {}).service || {}).date) return false; client.flow = Object.assign({}, client.flow, { service: { date: d, memo: '배정·인계의 첫 급여일' } }); return true; }
    if (rec.type === 'transfer' || rec.type === 'settle') return false;
    const id = { plan: 'plan', review: 'review', consult: 'visit', duty: 'visit', edu: 'train', health: 'health', talk: 'consult' }[rec.type] || (TYPES[rec.type].tab === 'assess' ? 'assess' : '');
    if (!id) return false;
    const old = (client.flow || {})[id];
    if (old && old.date >= rec.date) return false;
    client.flow = Object.assign({}, client.flow, { [id]: { date: rec.date, memo: `${TYPES[rec.type].label} 기록` } });
    return true;
  }

  /* 칸이 여럿인 서류의 적은 값 → [[보이는 말, 글]] */
  const fieldRows = (r, staff) => ((TYPES[r.type] || {}).fields || []).map(([k, label, how]) => { const v = (r.x || {})[k]; return [label, how === 'staff' ? ((staff || []).find((s) => s.id === v) || {}).name || '' : how === 'date' ? t(v).replace(/-/g, '.') : Array.isArray(v) ? v.join(', ') : t(v), how]; }).filter((x) => x[1]);
  /* ---------- 배정·인계와 종결 ---------- */
  const plus = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
  /* 한 수급자의 기록만. 화면을 그리는 동안(quick)에는 한 번 나눠 둔 것을 쓴다: 그리는 동안에는 기록을 고치지 않는다 */
  let now = null;
  const mine = (notes, cid) => { if (!now || now.l !== notes || now.n !== notes.length) return (notes || []).filter((r) => r.clientId === cid); if (!now.by) { now.by = new Map(); notes.forEach((r) => { const g = now.by.get(r.clientId); if (g) g.push(r); else now.by.set(r.clientId, [r]); }); } return (now.by.get(cid) || []).slice(); };
  const quick = (notes, fn) => { if (now || !Array.isArray(notes)) return fn(); now = { l: notes, n: notes.length }; try { return fn(); } finally { now = null; } };
  const newest = (l) => l.slice().sort((a, b) => b.date.localeCompare(a.date))[0] || null;
  /* 이번 이용 기간의 종결 서류. need: 연계기록지가 필요한가(yes 써야 함 · may 필요하면 · no 해당 없음), left: 남은 서류 종류 */
  function closing(c, notes) {
    const end = ((c.flow || {}).end || {}).date || '', from = (Array.isArray(c.past) ? c.past : []).map((x) => x.to || '').sort().pop() || '', own = mine(notes, c.id), of = (k) => newest(own.filter((r) => r.type === k && r.date > from)), close = of('close'), transfer = of('transfer'), settle = of('settle'), why = close ? (close.x || {}).why || '' : '';
    const need = /^타/.test(why) ? 'yes' : why === '사망' || why === '계약기간 종료' ? 'no' : 'may';
    return { end, close, transfer, settle, why, need, left: !end || !close ? [] : (need === 'yes' && !transfer ? ['transfer'] : []).concat(settle ? [] : ['settle']) };
  }
  /* 담당이 바뀌었는지: 올린 청구자료의 마지막 달에 처음 나와 그 급여의 절반 이상을 맡은 직원. 인계를 적었으면 뺀다. 60일이 지난 달은 보지 않는다 → [{svc, from, to, ym, start}] */
  const SVC = { care: '방문요양', family: '방문요양 (가족요양)', bath: '방문목욕' };
  function moved(c, data, today) {
    const months = data.months || {}, of = (ym) => ((months[ym] || {}).visits || []).filter((v) => v.clientId === c.id && SVC[v.service]), keys = Object.keys(months).filter((k) => of(k).length).sort(), last = keys[keys.length - 1];
    if (!last || last < plus(today, -62).slice(0, 7)) return [];
    const count = (l) => { const o = {}; l.forEach((v) => [v.staffId, v.staffId2].filter(Boolean).forEach((s) => { o[s] = (o[s] || 0) + (Number(v.count) || 0); })); return o; }, out = [];
    Object.keys(SVC).forEach((k) => { const now = of(last).filter((v) => v.service === k), before = keys.slice(0, -1).slice(-3).flatMap(of).filter((v) => v.service === k); if (!now.length || !before.length) return;
      const n = count(now), b = count(before), sum = now.reduce((a, v) => a + (Number(v.count) || 0), 0), was = Object.keys(b).filter((s) => !n[s]).sort((x, y) => b[y] - b[x])[0] || '';
      Object.keys(n).filter((s) => !b[s] && n[s] * 2 >= sum && !(data.notes || []).some((r) => r.type === 'assign' && r.clientId === c.id && (r.x || {}).to === s && r.date >= plus(`${last}-01`, -62))).forEach((s) => out.push({ svc: SVC[k], from: was, to: s, ym: last })); });
    return out;
  }
  /* 직원이 바뀐 뒤 14일 안에 할 상담: 가장 최근에 바뀐 것만 본다(14일 안에 다시 바뀌면 앞의 것은 하지 않아도 된다) → {rec, start, by} 또는 null */
  function talkAfter(c, notes, today) {
    const r = mine(notes, c.id).filter((x) => x.type === 'assign' && x.kind === '직원 변경').map((x) => [x, (x.x || {}).start || x.date]).filter(([, d]) => d <= today).sort((a, b) => b[1].localeCompare(a[1]))[0];
    if (!r) return null;
    return mine(notes, c.id).some((x) => x.type === 'consult' && x.kind === '직원변경 상담' && x.date >= r[1]) ? null : { rec: r[0], start: r[1], by: plus(r[1], 13) };
  }
  /* 가장 최근 달에 그 급여를 가장 많이 맡은 직원 */
  const mainOf = (c, data, svc) => { const m = data.months || {}, n = {}, last = Object.keys(m).sort().reverse().find((ym) => (m[ym].visits || []).some((v) => v.clientId === c.id && v.service === svc)); if (last) m[last].visits.filter((v) => v.clientId === c.id && v.service === svc && v.staffId).forEach((v) => { n[v.staffId] = (n[v.staffId] || 0) + (Number(v.count) || 0); }); return Object.keys(n).sort((a, b) => n[b] - n[a])[0] || ''; };
  /* 새로 쓸 때 앞의 서류에서 미리 채우는 값 → {kind?, x} */
  function prefill(type, c, data, today, kind) {
    const notes = data.notes || [], mine = (k) => newest(notes.filter((r) => r.clientId === c.id && r.type === k)), need = mine('need'), area = (a) => ((need || {}).areas || {})[a] || '', x = {}, f = c.flow || {};
    if (type === 'notice') { const last = mine('notice'), y = Number(today.slice(0, 4)), m = Number(today.slice(5, 7)); // 받는 분과 방법은 지난번대로, 급여 월은 지난달
      return { kind: last && last.kind !== '공단 앱' ? last.kind : '알림톡', x: { ym: m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`, to: ((last || {}).x || {}).to || (c.guardian ? c.guardian + (c.guardianRel ? ` (${c.guardianRel})` : '') : `${c.name || ''} (본인)`), what: ((last || {}).x || {}).what || ['급여제공내역', '급여제공기록지'] } }; }
    if (type === 'assign') { const last = mine('assign'), mv = moved(c, data, today)[0], fam = (c.fam || {}).type, going = !!(f.service || {}).date && f.service.date < today;
      if (mv) Object.assign(x, { svc: mv.svc, from: mv.from, to: mv.to }); else if (last) x.from = (last.x || {}).to || ''; else if (going) x.from = mainOf(c, data, fam ? 'family' : 'care');
      x.fam = fam ? `${fam}분` : '아님'; if (fam) x.famWhy = (c.fam || {}).rel || ''; if (!x.svc) x.svc = fam ? SVC.family : SVC.care;
      x.body = area('신체 상태') || (last ? (last.x || {}).body : '') || ''; x.ill = area('질병') || (last ? (last.x || {}).ill : '') || ''; x.home = area('가족 및 환경') || (last ? (last.x || {}).home : '') || '';
      return { kind: kind || (mv || last || going ? '직원 변경' : '처음 배정'), text: last ? last.text : '', x }; }
    if (type === 'close') { if (c.guardian) x.who = c.guardian + (c.guardianRel ? ` (${c.guardianRel})` : ''); return { date: (f.end || {}).date || '', text: (f.end || {}).memo || '', x }; }
    if (type === 'transfer') { const cl = closing(c, notes), rv = mine('review'), plan = mine('plan'); x.org = ((cl.close || {}).x || {}).where || '';
      x.gave = [[...new Set(Object.values(data.months || {}).flatMap((m) => (m.visits || []).filter((v) => v.clientId === c.id).map((v) => SVC[v.service])).filter(Boolean))].join(', '), [(f.service || {}).date, cl.end].filter(Boolean).map((d) => d.replace(/-/g, '.')).join(' ~ ')].filter(Boolean).join(' / ');
      x.state = ['신체 상태', '질병', '인지 상태', '영양 상태'].map((a) => (area(a) ? `[${a}] ${area(a)}` : '')).filter(Boolean).join('\n') || (rv ? rv.text : ''); x.next = plan ? plan.action || '' : ''; return { x }; }
    if (type === 'gear') { const Q = LTC.equip, last = mine('gear'); x.goods = Q ? [...new Set((data.equip || []).filter((r) => r.clientId === c.id && Q.active(r, today)).map((r) => [Q.itemOf(r.itemId).name, r.code && `(${r.code})`].filter(Boolean).join(' ')))].join(', ') : ''; Object.assign(x, { work: '이상 없음', clean: '깨끗함', stay: '댁' }); return { x, to: (last || {}).to || (c.guardian ? `${c.guardian}${c.guardianRel ? ` (${c.guardianRel})` : ''}` : `${c.name || ''} (본인)`) }; }
    return { x };
  }

  /* ---------- 엑셀 ---------- */
  const HEAD = ['수급자명', '장기요양인정번호', '종류', '날짜', '작성자', '구분', '방법', '대상', '점수', '결과', '내용', '조치·급여반영'].concat(AREAS.map((a) => `욕구사정: ${a}`), ['서류 칸']);
  const SHEAD = ['직원명', '생년월일', '종류', '날짜', '작성자', '구분', '방법', '대상·번호', '결과', '내용', '조치', '서류 칸'];
  const typeOf = (v, who) => { const k = key(v), ids = Object.keys(TYPES).filter((id) => whoOf(id) === (who || 'client')); return ids.find((id) => key(TYPES[id].label) === k) || (k && ids.find((id) => key(TYPES[id].label).startsWith(k.slice(0, 2)))) || ''; };
  const dayOf = (v) => { const s = t(v); if (/^\d{5}(\.\d+)?$/.test(s)) return new Date(Math.round((Number(s) - 25569) * 86400000)).toISOString().slice(0, 10); const m = /(\d{4})[-./]\s*(\d{1,2})[-./]\s*(\d{1,2})/.exec(s); return m ? `${m[1]}-${String(m[2]).padStart(2, '0')}-${String(m[3]).padStart(2, '0')}` : ''; };
  const template = (who) => (who === 'staff' ? [SHEAD, ['나들꽃', '1970-03-01', '교육', '2026-03-10', '윤새봄', '노인인권', '', '2시간', '', '노인학대 유형과 신고 의무', ''], ['나들꽃', '1970-03-01', '건강검진', '2026-05-02', '', '일반 건강검진', '', '', '정상', '', ''], ['나들꽃', '1970-03-01', '자격증', '2020-01-15', '', '요양보호사', '', '2020-0000000', '', '시·도지사', '']] : [HEAD, ['강보리', 'L0000001234', '상담일지', '2026-01-15', '윤새봄', '방문상담(요양)', '방문', '보호자', '', '', '식사량이 줄어 죽으로 바꾸기로 함', '급여제공계획에 반영'], ['강보리', 'L0000001234', '낙상위험도', '2026-01-15', '윤새봄', '', '', '', '11', '', '', '']]);
  function rowsOf(list, clients, staff, who) {
    if (who === 'staff') { const pn = (id) => staff.find((s) => s.id === id) || {}; return [SHEAD].concat((list || []).slice().sort((a, b) => (pn(a.clientId).name || '').localeCompare(pn(b.clientId).name || '', 'ko') || a.date.localeCompare(b.date)).map((r) => [pn(r.clientId).name || '', pn(r.clientId).birth || '', TYPES[r.type].label, r.date, pn(r.staffId).name || '', r.kind || '', r.method || '', r.to || '', r.result || '', r.text || '', r.action || '', fieldRows(r, staff).map(([k, v]) => `${k}: ${v}`).join('\n')])); }
    const cn = (id) => clients.find((c) => c.id === id) || {}, sn = (id) => (staff.find((s) => s.id === id) || {}).name || '';
    return [HEAD].concat((list || []).slice().sort((a, b) => (cn(a.clientId).name || '').localeCompare(cn(b.clientId).name || '', 'ko') || a.date.localeCompare(b.date)).map((r) => [cn(r.clientId).name || '', cn(r.clientId).no || '', TYPES[r.type].label, r.date, sn(r.staffId), r.kind || '', r.method || '', r.to || '', r.score === undefined ? '' : r.score, r.result || '', r.text || '', r.action || ''].concat(AREAS.map((a) => (r.areas || {})[a] || ''), [fieldRows(r, staff).map(([k, v]) => `${k}: ${v}`).join('\n')])));
  }
  /* 올린 표 → 넣을 것. 같은 수급자·종류·구분·날짜가 이미 있으면 넣지 않는다 → {list, add, same, unknown: [이름], bad} */
  /* 엑셀의 '서류 칸' 글 → 기록.x. fieldRows가 적은 '보이는 말: 값' 줄을 되읽는다 */
  function readFields(type, text, staff) {
    const F = (TYPES[type] || {}).fields || [], x = {}; let at = null;
    String(text || '').split(/\r?\n/).forEach((line) => { const f = F.find(([, label]) => line.startsWith(`${label}: `)); if (f) { at = f; x[f[0]] = line.slice(f[1].length + 2); } else if (at) x[at[0]] += `\n${line}`; });
    F.forEach(([k, , how]) => { if (x[k] === undefined) return; if (how === 'staff') { const l = staff.filter((s) => s.name === x[k].trim()); x[k] = l.length === 1 ? l[0].id : ''; } else if (how === 'date') x[k] = x[k].trim().replace(/\./g, '-'); else if (how === 'checks') x[k] = x[k].split(', '); });
    return x;
  }
  function merge(list, rows, clients, staff, newId, who) {
    const nameCol = who === 'staff' ? '직원명' : '수급자명';
    const at = rows.findIndex((r) => r.some((c) => key(c) === nameCol) && r.some((c) => key(c) === '종류'));
    const res = { list: (list || []).slice(), add: 0, same: 0, unknown: [], bad: 0, dups: [] };
    if (at < 0) return Object.assign(res, { noHead: true });
    const head = rows[at].map(key), col = (name) => head.indexOf(key(name)), get = (r, name) => (col(name) < 0 ? '' : t(r[col(name)]));
    rows.slice(at + 1).forEach((r) => {
      const name = get(r, nameCol); if (!name) return;
      const birth = dayOf(get(r, '생년월일')), no = get(r, '장기요양인정번호'), cs = who === 'staff' ? ((l) => (l.length > 1 && birth ? l.filter((s) => String(s.birth || '').slice(0, 7) === birth.slice(0, 7)) : l))(staff.filter((s) => key(s.name) === key(name))) : clients.filter((c) => (no && c.no === no) || (!no && key(c.name) === key(name)) || (no && !c.no && key(c.name) === key(name)));
      if (cs.length !== 1) { if (!res.unknown.includes(name)) res.unknown.push(name); return; }
      const ss = staff.filter((s) => key(s.name) === key(get(r, '작성자')));
      const areas = {}; AREAS.forEach((a) => { areas[a] = get(r, `욕구사정: ${a}`); });
      const rec = clean({ clientId: cs[0].id, x: readFields(typeOf(get(r, '종류'), who), get(r, '서류 칸'), staff), type: typeOf(get(r, '종류'), who), date: dayOf(get(r, '날짜')), staffId: ss.length === 1 ? ss[0].id : '', kind: get(r, '구분'), method: get(r, '방법'), to: get(r, '대상') || get(r, '대상·번호'), score: get(r, '점수'), result: get(r, '결과'), text: get(r, '내용'), action: get(r, '조치·급여반영'), areas });
      if (!rec) { res.bad += 1; return; }
      const old = res.list.find((x) => x.clientId === rec.clientId && x.type === rec.type && (x.kind || '') === (rec.kind || '') && x.date === rec.date && ((x.x || {}).ym || '') === ((rec.x || {}).ym || ''));
      if (old) { // 내용까지 같으면 넘기고, 다르면 견주어 고르게 모아 둔다
        const sig = (x) => JSON.stringify([x.to || '', x.score === undefined ? '' : x.score, x.result || '', x.text || '', x.action || '', x.areas || {}, fieldRows(x, staff).map((f) => f[1])]);
        if (sig(old) === sig(rec)) res.same += 1; else res.dups.push({ old, rec });
        return; }
      rec.id = newId(); res.list.push(rec); res.add += 1; touchFlow(cs[0], rec);
    });
    return res;
  }

  /* 공단 '요양보호사 보수교육 대상자 명단'(엑셀): 이수한 사람은 보수교육 기록으로 넣는다 */
  function bosu(sheets, staff, list, newId) {
    const flat = (v) => String(v == null ? '' : v).replace(/\s/g, ''); let seen = false;
    const out = { list: (list || []).slice(), add: 0, same: 0, undone: 0, exempt: 0, unknown: [], years: [], exempts: [], dones: [] }; const once = {};
    (sheets || []).forEach((sh) => { const rows = sh.rows || [];
      if (rows.slice(0, 6).some((r) => r.some((c) => flat(c).includes('보수교육대상자명단')))) seen = true;
      const hi = rows.findIndex((r) => r.some((c) => flat(c) === '이수여부') && r.some((c) => flat(c) === '성명')); if (hi < 0) return; seen = true;
      const H = rows[hi].map(flat), col = (k) => H.indexOf(k), cy = col('교육연도'), cd = col('이수여부'), ct = col('이수일'), cx = col('면제가능여부'), cn = col('성명'), cb = col('생년월일');
      rows.slice(hi + 1).forEach((r) => { const name = flat(r[cn]), year = flat(r[cy]); if (!name || !/^20\d{2}$/.test(year)) return;
        if (!out.years.includes(year)) out.years.push(year);
        const done = flat(r[cd]).toUpperCase() === 'Y', date = flat(r[ct]).slice(0, 10), birth = flat(r[cb]).slice(0, 10);
        const key = [year, name, birth, done ? date : ''].join('|'); if (once[key]) return; once[key] = 1;
        const hit = staff.filter((s) => flat(s.name) === name), sameBirth = (s) => !!s.birth && !!birth && birth.startsWith(String(s.birth).slice(0, 10)), who = hit.length === 1 && (!hit[0].birth || !birth || sameBirth(hit[0])) ? hit[0] : hit.find(sameBirth);
        if (!done || !isDate(date)) { if (flat(r[cx]).toUpperCase() === 'Y') { out.exempt += 1; if (who) out.exempts.push([year, who.id]); } else { out.undone += 1; if (who) out.dones.push([year, who.id]); } return; }
        if (!who) { if (!out.unknown.includes(name)) out.unknown.push(name); return; }
        if (out.list.some((x) => x.clientId === who.id && x.type === 'edu' && x.kind === '보수교육' && x.date.slice(0, 4) === date.slice(0, 4))) { out.same += 1; return; }
        const got = put(out.list, { clientId: who.id, type: 'edu', kind: '보수교육', date, to: '공단 보수교육 대상자 명단', text: `${year}년 요양보호사 보수교육 이수` }, newId);
        if (got) { out.list = got.list; out.add += 1; } }); });
    return seen ? out : null;
  }
  /* 그 해 같은 교육에 올려 둔 수료증이 있으면 그 일지에 교육 내용만 더하고(날짜·수료증 그대로), 없으면 교육일지를 새로 만든다.
     교육일지 묶음(시트마다 교육명·교육일시·작성자·참석자명·강사명·교육방법·교육내용)을 참석한 직원마다 교육 기록으로 나눈다 */
  function eduBook(sheets, staff, list, newId) {
    const flat = (v) => String(v == null ? '' : v).replace(/[\s\u200e\u200f]/g, ''), line = (v) => String(v == null ? '' : v).replace(/[\u200e\u200f]/g, '').trim();
    const out = { list: (list || []).slice(), add: 0, fill: 0, cert: 0, same: 0, books: 0, unknown: [], twin: [], odd: [] }; let seen = false;
    const find = (name, date) => { const all = (staff || []).filter((s) => flat(s.name) === name); if (all.length < 2) return all; const on = all.filter((s) => (!s.join || s.join <= date) && (!s.leave || s.leave >= date)); return on.length ? on : all; };
    (sheets || []).forEach((sh) => { const v = {}; (sh.rows || []).forEach((r) => (r || []).forEach((c, i) => { const k = flat(c); if (/^(교육명|교육일시|교육일자|작성자|참석자명?|강사명|교육방법|교육내용)$/.test(k) && !(k in v)) v[k] = line(r.slice(i + 1).find((x) => flat(x))); }));
      const who = v['참석자명'] || v['참석자'], when = v['교육일시'] || v['교육일자']; if (!v['교육명'] || who === undefined || !when) return; seen = true; out.books += 1;
      const d = /(20\d{2})\D+(\d{1,2})\D+(\d{1,2})/.exec(when), date = d ? `${d[1]}-${d[2].padStart(2, '0')}-${d[3].padStart(2, '0')}` : '', hours = (/(\d{1,2}:\d{2})\s*~\s*(\d{1,2}:\d{2})/.exec(when) || []).slice(1).join('~');
      const title = v['교육명'], kinds = EDU_WORDS.filter(([re]) => re.test(title)).map((w) => TYPES.edu.kinds[w[1]]).filter((k, i, a) => a.indexOf(k) === i); if (/인권/.test(title) && /학대/.test(title) && !/아동|장애/.test(title) && !kinds.includes('노인학대')) kinds.push('노인학대');
      if (!isDate(date) || !kinds.length) { out.odd.push(`${sh.name || ''} ${title}`.trim()); return; }
      const by = find(flat(v['작성자']), date), to = [hours, v['강사명'] && `강사 ${v['강사명']}`, v['교육방법']].filter(Boolean).join(' · '), text = [title, v['교육내용']].filter(Boolean).join('\n');
      const names = who.replace(/직원\s*:/g, '').split(/[,，、\n]/).map((n) => flat(n).replace(/\(.*?\)$/, '')).filter(Boolean).filter((n, i, a) => a.indexOf(n) === i);
      names.forEach((name) => { const hit = find(name, date); if (hit.length !== 1) { const box = hit.length ? out.twin : out.unknown; if (!box.includes(name)) box.push(name); return; }
        kinds.forEach((kind) => { const day = (x) => Math.abs(new Date(x.date) - new Date(date)), paper = out.list.filter((x) => x.clientId === hit[0].id && x.type === 'edu' && x.kind === kind && (x.file || /^수료증 파일:/.test(x.text || '')) && x.date.slice(0, 4) === date.slice(0, 4)).sort((a, b) => day(a) - day(b))[0];
          if (paper) { const body = v['교육내용'] || title; if (flat(paper.text).includes(flat(body))) { out.same += 1; return; }
            const got = put(out.list, Object.assign({}, paper, { text: [paper.text, body].filter(Boolean).join('\n') }), newId); out.list = got.list; out.cert += 1; return; }
          const old = out.list.find((x) => x.clientId === hit[0].id && x.type === 'edu' && x.kind === kind && x.date === date), rec = { clientId: hit[0].id, type: 'edu', kind, date, staffId: by.length === 1 ? by[0].id : '', to, text };
          if (old && old.staffId && old.to && old.text) { out.same += 1; return; }
          const got = put(out.list, old ? Object.assign({}, old, { staffId: old.staffId || rec.staffId, to: old.to || to, text: old.text || text }) : rec, newId); if (!got) return;
          if (old && JSON.stringify(got.rec) === JSON.stringify(clean(old))) { out.same += 1; return; } // 채울 것이 없다
          out.list = got.list; if (old) out.fill += 1; else out.add += 1; }); }); });
    return seen ? out : null;
  }
  /* PDF·사진에서 읽은 교육일지 글 → 줄. 교육일지가 아니면 빈 목록 */
  function eduText(text) {
    const s = String(text || '').replace(/[\u200e\u200f]/g, ''), re = /(교\s*육\s*명|교\s*육\s*일\s*[시자]|작\s*성\s*자|참\s*석\s*자\s*명?|강\s*사\s*명|교\s*육\s*방\s*법|교\s*육\s*내\s*용)(?=[\s:：|])\s*[:：|]?/g, rows = []; let m, last = null, at = 0;
    while ((m = re.exec(s))) { if (last) rows.push([last, s.slice(at, m.index).trim()]); last = m[1].replace(/\s/g, ''); at = re.lastIndex; if (last === '교육내용' && rows.length > 2) break; } // 교육 내용 안에 같은 말이 또 나와도 자르지 않는다
    if (last) rows.push([last, s.slice(at).trim()]);
    const has = (k) => rows.some((r) => r[0].startsWith(k) && r[1]); return has('교육명') && has('교육일') && has('참석자') ? rows : [];
  }
  /* 필수항목 표시: 적색 = 평가 매뉴얼 필수사항, 청색 = 모니터링 점검항목(평가 매뉴얼과 겹치면 적색) */
  const A = ['date', 'staffId'];
  const REQ = { consult: { red: ['date', 'method', 'staffId', 'to', 'text'] }, fall: { red: A }, sore: { red: A }, cog: { red: A.concat('result') }, need: { red: A },
    duty: { blue: ['date', 'staffId', 'kind', 'to', 'text'] }, edu: { red: ['date', 'to', 'text'] }, assign: { red: ['date', 'x-to', 'x-body', 'x-ill', 'x-home', 'text'] }, talk: { red: ['date', 'method', 'text', 'x-need'] }, grief: { red: ['date', 'text', 'action'] }, log: { red: ['date', 'x-did'] },
    gear: { red: ['date', 'method', 'staffId', 'to', 'x-goods', 'x-work', 'x-clean', 'x-stay'] }, caseMeet: { red: ['date', 'clientId', 'topic', 'text', 'plan', 'who'] }, meet: { red: ['date', 'place', 'text', 'plan', 'who'] } };
  function star(form, req) {
    if (!form || !req) return; let any = false;
    [['red', req.red || []], ['blue', (req.blue || []).filter((n) => !(req.red || []).includes(n))]].forEach(([color, names]) => names.forEach((n) => {
      const els = n === 'areas' ? Array.from(form.querySelectorAll('textarea[name^="area"]')) : [form.querySelector(`[name="${n}"]`)];
      els.forEach((el) => { const box = el && (el.closest('label.f') || el.closest('fieldset')); if (!box || box.querySelector('.req')) return;
        const b = form.ownerDocument.createElement('b'); b.className = 'req' + (color === 'blue' ? ' blue' : ''); b.textContent = '*'; b.title = color === 'blue' ? '모니터링 점검항목' : '평가 매뉴얼 필수사항';
        const at = box.tagName === 'FIELDSET' ? box.querySelector('legend') : null; if (at) at.appendChild(b); else if (form.classList.contains('lk-win') && box.firstChild.nodeType === 3) { const sp = form.ownerDocument.createElement('span'); sp.textContent = box.firstChild.textContent.trim() + ' '; box.replaceChild(sp, box.firstChild); sp.appendChild(b); } else box.insertBefore(b, box.firstChild.nextSibling); any = true; }); }));
    const body = form.querySelector('.body'); if (any && body) body.insertAdjacentHTML('beforeend', '<p class="hint req-note"><b class="req">*</b> 평가 매뉴얼 필수사항 · <b class="req blue">*</b> 모니터링 점검항목</p>');
  }
  /* 결과평가에서 변화가 없다고 본 것 → '' 해당 없음 · 'ok' 총평에 판단근거가 있음 · 'no' 판단근거가 없음
     방문요양은 상태변화가 없으면 총평에 상태가 동일하다는 판단근거를 쓰고 계획을 다시 쓰지 않아도 인정된다(2027년 평가 매뉴얼 방문요양 97쪽). 방문목욕 매뉴얼에는 이 문구가 없다 */
  function calm(r) {
    const K = LTC.formKit, SP = K && K.SPECS && K.SPECS.review, v = r.form; if (!SP || !v || r.kind === '방문목욕') return '';
    const pick = (re) => [].concat(v[K.keyOf(SP, re)] === undefined ? [] : v[K.keyOf(SP, re)]).map(Number), want = pick(/^수급자 욕구 확인$/), next = pick(/^향후계획$/), moved = K.rowsOf(SP).some((x) => x.type === 'e' && Number(v[x.key]) > 0);
    if (moved || want.includes(0) || want.includes(1) || next.includes(1) || !(want.includes(2) || next.includes(0))) return '';
    return /유지|동일|변화\s*(가|는)?\s*없/.test(`${v[K.keyOf(SP, /기타 및 종합의견/)] || ''} ${v[`${K.keyOf(SP, /^향후계획$/)}:0`] || ''} ${r.text || ''}`) ? 'ok' : 'no';
  }
  /* ---------- 급여개시·종료 때 쓰지 않아도 되는 기록 ----------
     근거: 평가 QnA 5번(퇴소일·퇴사일이 속한 분기·반기·연의 기록은 확인하지 않는다), 방문요양 평가매뉴얼 2번(새 직원 상담은 다음 분기부터)·
     24번(결과평가는 급여개시 반기 예외)·QnA 79번(2025년까지는 12월 개시만 예외)·38번(12월 개시는 상담 결과 반영 예외)·22번(11월 이후 입사는 보수교육 예외).
     급여를 시작하면서 하는 욕구사정·위험도·계획은 시작한 기간 안에 끝나도 쓴 것이 있어야 하므로 빼지 않는다. */
  const startOf = (c) => ((c.flow || {}).service || {}).date || ((c.flow || {}).contract || {}).date || '', endOf = (c) => ((c.flow || {}).end || {}).date || '', inP = (d, a, z) => !!d && d >= a && d <= z;
  const span = (a, z) => { const n = (Number(z.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(z.slice(5, 7)) - Number(a.slice(5, 7)); return n < 1 ? '달' : n < 3 ? '분기' : n < 6 ? '반기' : '해'; };
  const outOf = (c, a, z) => { const s = startOf(c), e = endOf(c); if ((Array.isArray(c.past) ? c.past : []).some((p) => p.from && p.from <= z && !(p.to && p.to < a))) return ''; return s && s > z ? '급여개시 전' : e && e < a ? '종결 후' : ''; };
  const FIRST = ['fall', 'sore', 'cog', 'need', 'plan'], AFTER = ['consult', 'review', 'act', 'guide'];
  /* data를 주면 계약 중이어도 그달에 이용한 서비스가 없던 분의 업무수행일지·상담일지를 뺀다 */
  function freeOf(c, type, a, z, data) {
    const s = startOf(c), e = endOf(c), first = FIRST.includes(type);
    if (data && (type === 'duty' || type === 'consult') && a.slice(0, 7) === z.slice(0, 7) && LTC.clientFlow && LTC.clientFlow.noService && LTC.clientFlow.noService(data, c, a, z)) return '서비스 없음';
    if (LTC.clientFlow && LTC.clientFlow.holdAll && (first || type === 'duty' || AFTER.includes(type)) && !(inP(e, a, z) && type === 'duty') && LTC.clientFlow.holdAll(c, a, z)) return '보류 중';
    if (!first && !AFTER.includes(type)) return '';
    if (inP(e, a, z) && !(first && inP(s, a, z))) return `종료한 ${span(a, z)}`;
    if (type === 'review' && inP(s, a, z) && (a >= '2026' || a.slice(5, 7) === '01' || s.slice(5, 7) === '12')) return '급여개시한 반기';
    if (type === 'act' && inP(s, a, z) && s.slice(5, 7) === '12') return '12월 급여개시';
    return '';
  }
  // 업무수행일지: 달 중간에 끝나 방문하지 못했으면 방문불가 사유를 적은 일지로 갈음한다(고시 제57조제3항, 별지 제24호 작성요령)
  const lastDuty = (c, a, z) => inP(endOf(c), a, z) || !!(LTC.clientFlow && LTC.clientFlow.holdPart && LTC.clientFlow.holdPart(c, a, z));
  // 급여개시한 반기나 그다음 반기에 끝난 분은 결과평가를 할 반기가 없다
  const noReview = (c) => { const s = startOf(c), e = endOf(c), h = (d) => Number(d.slice(0, 4)) * 2 + (d.slice(5, 7) > '06' ? 1 : 0); return !!s && !!e && e >= '2026' && h(e) - h(s) <= 1; };
  const outStaff = (s, a, z) => (s.join && s.join > z ? '입사 전' : s.leave && s.leave < a ? '퇴사 후' : '');
  const annualBosu = s => s.job === 'director' || s.job === 'social';
  function freeStaff(s, kind, a, z) {
    const sameYear = (s.past || []).some((p) => String(p.leave || '').slice(0, 4) === a.slice(0, 4));
    if (inP(s.leave, a, z) && !(kind === 'health' && inP(s.join, a, z))) return `퇴사한 ${span(a, z)}`;
    if (kind === 'talk' && inP(s.join, a, z)) return `입사한 ${span(a, z)}`;
    if (kind === '보수교육' && !annualBosu(s) && s.join && s.join >= `${a.slice(0, 4)}-11-01` && inP(s.join, a, z) && !sameYear) return '11월 이후 입사';
    return '';
  }
  /* 쓸 수 없는 달: 급여개시한 달의 앞, 해지한 달의 뒤. 안 써도 되는 달은 쓸 수 있다.
     욕구사정·위험도·계획은 급여개시 전에 하는 일이라 상담하거나 계약한 달부터 쓸 수 있다. 다시 이용한 분은 지난 이용 기간도 본다 */
  const lastOf = (ym) => `${ym}-${String(new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0)).getUTCDate()).padStart(2, '0')}`;
  function writeIn(c, type) {   // {from, to}: 이 날부터 이 날까지 쓸 수 있다('' 이면 막지 않음)
    const first = FIRST.includes(type), f = c.flow || {}, sv = (f.service || {}).date || '', e = endOf(c);
    if (!first && !['consult', 'duty', 'review'].includes(type)) return { from: '', to: '' };
    const s = !sv ? '' : first ? [(f.consult || {}).date, (f.contract || {}).date, sv].filter(Boolean).sort()[0] : sv;
    return { from: s ? `${s.slice(0, 7)}-01` : '', to: e ? lastOf(e.slice(0, 7)) : '' };
  }
  function blockOf(c, type, date) {
    if (!c || !date) return '';
    const w = writeIn(c, type), m = date.slice(0, 7), mon = (d) => `${d.slice(0, 4)}년 ${Number(d.slice(5, 7))}월`;
    if ((Array.isArray(c.past) ? c.past : []).some((p) => p.from && String(p.from).slice(0, 7) <= m && (!p.to || String(p.to).slice(0, 7) >= m))) return '';
    if (w.from && date < w.from) return `급여개시 전인 달에는 쓸 수 없습니다. ${mon(w.from)}부터 쓸 수 있습니다.`;
    if (w.to && date > w.to) return `해지한 다음 달부터는 쓸 수 없습니다. ${mon(w.to)}까지 쓸 수 있습니다.`;
    return '';
  }
  const SKIP = '안 써도 됨';
  LTC.notes = { mine, quick, SKIP, writeIn, blockOf, outOf, freeOf, lastDuty, noReview, outStaff, annualBosu, freeStaff, GRIEF, griefLeft, eduMin, rightsTime, timeText, calm, fieldRows, closing, moved, talkAfter, prefill, ROUND, WHY, slotOf, roundsOf, fixRounds, addRound, REQ, star, bosu, eduBook, eduText, certOf, STAFF_TABS, REQUIRED_EDU, LAW_EDU, EVAL_EDU, OLD_EDU, whoOf, SHEAD, TYPES, TABS, AREAS, HEAD, clean, put, nameRel, consultView, planGaps, safeEdu, linkConsult, periodOf, summaryOf, touchFlow, template, rowsOf, merge };
  /* ---------- 수료증 ---------- */
  const EDU_WORDS = [[/보수\s*교육/, 4], [/개인\s*정보/, 0], [/긴급\s*(복지)?\s*지원/, 1], [/노인\s*학대/, 3], [/노인\s*인권|인권\s*교육/, 2], [/보수\s*교육/, 4], [/아동\s*학대/, 5], [/자살/, 6], [/장애인\s*학대/, 8], [/장애인/, 7], [/괴롭힘/, 9], [/성희롱/, 10], [/퇴직\s*연금/, 11], [/운영\s*규정/, 12], [/급여\s*제공\s*지침/, 13], [/신규\s*(직원)?\s*교육/, 14], [/인지|치매/, 15], [/안전\s*보건.*채용|채용.*안전\s*보건/, 16], [/산업\s*안전|안전\s*보건/, 17]];
  /* 수료증 글과 파일 이름에서 직원·과목·날짜를 찾는다 → {staffId, kind, date, by: 'text'|'name'|''} */
  function certOf(text, fileName, staff, today) {
    const flat = (v) => String(v || '').replace(/\s/g, ''), body = flat(text), name = flat(fileName);
    const who = (src) => { const hit = staff.filter((s) => s.name && flat(s.name).length >= 2 && src.includes(flat(s.name))).sort((a, b) => (a.leave ? 1 : 0) - (b.leave ? 1 : 0) || flat(b.name).length - flat(a.name).length); return hit.length ? hit[0] : null; };
    const kindIn = (src) => { const w = EDU_WORDS.find(([re]) => re.test(src)); return w ? TYPES.edu.kinds[w[1]] : ''; };
    const dates = []; (body + ' ' + name).replace(/(20\d{2})[년.\-\/](\d{1,2})[월.\-\/](\d{1,2})/g, (_, y, m, d) => { const v = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; if (isDate(v) && Number(m) <= 12 && Number(d) <= 31 && (!today || v <= today)) dates.push(v); return _; });
    const a = who(body), b = a || who(name);
    const near = /(?:수료일자?|이수일자?|발급일자?|교부일자?|수료연월일|발행일자?)[:：]?(20\d{2})[년.\-\/](\d{1,2})[월.\-\/](\d{1,2})/.exec(body), nearDate = near ? `${near[1]}-${String(near[2]).padStart(2, '0')}-${String(near[3]).padStart(2, '0')}` : '';
    // 수료증 맨 아래에 따로 적힌 'yyyy년 m월 d일'(기간 표시가 아닌 것)이 수료일이다
    const alone = []; body.replace(/(20\d{2})년(\d{1,2})월(\d{1,2})일(.{0,3})/g, (all, y, m, d, tail, at) => { const v = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, before = body.slice(Math.max(0, at - 2), at);
      if (isDate(v) && Number(m) <= 12 && Number(d) <= 31 && (!today || v <= today) && !/^[~∼\-–―]|^부터|^에실/.test(tail) && !/[~∼\-–―]$|부터$/.test(before)) alone.push(v); return all; });
    return { staffId: b ? b.id : '', kind: kindIn(body) || kindIn(name) || '', date: (isDate(nearDate) && nearDate) || alone.pop() || dates.sort().pop() || '', by: a ? 'text' : b ? 'name' : '' };
  }

  /* ---------- 회의록 ---------- */
  const KINDS = [['case', '사례관리 회의'], ['staff', '직원 회의'], ['board', '운영위원회']];
  const meet = {
    KINDS, label: (k) => (KINDS.find(([id]) => id === k) || ['', k])[1],
    clean(m) { if (!KINDS.some(([k]) => k === m.kind) || !isDate(m.date)) return null;
      const out = { id: m.id || '', kind: m.kind, date: m.date, place: t(m.place), by: m.by || '', staffIds: Array.isArray(m.staffIds) ? m.staffIds.filter(Boolean) : [], others: t(m.others), topic: t(m.topic), text: t(m.text), plan: t(m.plan) };
      if (m.kind === 'case') { out.clientId = m.clientId || ''; out.apply = t(m.apply); out.review = t(m.review); ['applyOn', 'reviewOn'].forEach((k) => { if (isDate(m[k])) out[k] = m[k]; }); ['reviewBy', 'more'].forEach((k) => { if (t(m[k])) out[k] = t(m[k]); }); if (['해결됨', '해결 안 됨'].includes(m.solved)) out.solved = m.solved; // 반영한 날, 평가한 날·사람, 해결 여부, 더 할 일
        const say = (Array.isArray(m.say) ? m.say : []).filter((x) => x && out.staffIds.includes(x.staffId)).map((x) => { const o = { staffId: x.staffId }; if (t(x.t)) o.t = t(x.t); if (/^[ML\d ]{4,9000}$/.test(x.sg || '')) o.sg = x.sg; return o; }).filter((x) => x.t || x.sg); if (say.length) out.say = say; }
      return out; },
    /* 인정되는 회의인지(평가매뉴얼 방문요양 23번): 3명 이상, 시설장과 급여를 준 요양보호사가 함께. 되면 빈 글 */
    short(m, staff) { const l = (m.staffIds || []).map((id) => (staff || []).find((s) => s.id === id)).filter(Boolean), n = l.length + String(m.others || '').split(',').filter((x) => x.trim()).length, has = (j) => l.some((s) => (s.job || 'caregiver') === j); return [n < 3 && `참석 ${n}명(3명 이상)`, !has('director') && '시설장', !has('caregiver') && '요양보호사'].filter(Boolean).join(', '); },
    summary(list, year) { const y = (list || []).filter((m) => m.date.slice(0, 4) === String(year)), n = (k) => y.filter((m) => m.kind === k);
      return { case: [n('case').filter((m) => m.date.slice(5, 7) <= '06').length, n('case').filter((m) => m.date.slice(5, 7) > '06').length], staff: n('staff').length, board: n('board').length }; },
    rowsOf(list, clients, staff) { const cn = (id) => (clients.find((c) => c.id === id) || {}).name || '', sn = (id) => (staff.find((s) => s.id === id) || {}).name || '';
      return [['날짜', '종류', '시각·장소', '대상 수급자', '작성자', '참석자', '안건·선정 사유', '회의 내용', '결정·계획', '급여제공 반영', '회의 평가']].concat((list || []).slice().sort((a, b) => a.date.localeCompare(b.date)).map((m) => [m.date, meet.label(m.kind), m.place, cn(m.clientId), sn(m.by), m.staffIds.map(sn).concat(m.others ? [m.others] : []).join(', '), m.topic, m.text, m.plan, m.apply || '', m.review || ''])); },
  };
  LTC.meet = meet;
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
