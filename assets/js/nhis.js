/* 공단(장기요양정보시스템) 자료 올리기: 공단에서 받은 엑셀을 알아보고 수급자·직원 정보로 바꾼다.
   화면과 무관한 순수 함수만 둔다. 읽는 파일:
   - 수급자구분변경이력, 수급자인정등급이력, 요양보호사정보 (기타 > 엑셀다운로드)
   - 급여계약통보서 전체목록, 급여제공계획서 내역 (급여계약통보서)
   - 요양요원 재가 단말기 목록 (RFID > 단말기 통합관리) */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  const flat = (s) => String(s == null ? '' : s).replace(/\([^)]*\)/g, '').replace(/[\s·.,*:_/~-]/g, '');
  const text = (v) => String(v == null ? '' : v).trim();
  const pad = (n) => String(n).padStart(2, '0');
  const KINDS = {
    copay: { label: '수급자구분변경이력', who: 'clients', need: ['수급자명', '인정관리번호', '자격', '적용일자'] },
    grade: { label: '수급자 인정등급이력', who: 'clients', need: ['수급자성명', '인정관리번호', '인정등급', '인정유효기간'] },
    plan: { label: '급여제공계획서 내역', who: 'clients', need: ['장기요양인정번호', '성명', '작성일', '적용기간'] },
    deal: { label: '급여계약통보서 전체목록', who: 'clients', need: ['성명', '등급', '생년월일', '계약시작일', '년월', '횟수'] },
    roster: { label: '계약자 명부', who: 'clients', need: ['성명', '등급', '생년월일', '급여종류', '계약일자', '계약시작일', '계약종료일'] },
    workers: { label: '요양보호사정보', who: 'staff', need: ['성명', '생년월일', '보유자격증', '근무기간'] },
    devices: { label: '요양요원 재가 단말기 목록', who: 'staff', need: ['성명', '생년월일', '직종', '근무시작일자'] },
  };
  Object.assign(KINDS, {
    rfid: { label: 'RFID 전송내용', who: 'visits', need: ['인정번호', '급여제공년월', '시작일시', '전송구분'] },
    tags: { label: 'RFID 전송내역', who: 'visits', need: ['수급자성명', '인정관리번호', '요양요원', '급여종류', '서비스제공', '사용여부'] },
    fixed: { label: '청구확정내역', who: 'visits', need: ['청구년월', '수급자인정번호', '수급자부담금'] },
    sent: { label: '서비스관리자 전송내역', who: 'visits', need: ['서비스관리자명', '수급자명', '인정번호', '서비스제공', '사용여부'] },
    ratio: { label: '방문비율관리(제출)', who: 'visits', need: ['수급자', '생년월일', '방문자', '방문시작시간', '비율포함'] },
    sched: { label: '일정계획', who: 'visits', need: ['일자', '시작시간', '수급자인정번호', '요양보호사명', '수가코드'] },
  });
  // 이 화면에서 읽지 않는 공단 파일: 어디에 쓰는지 알려 준다
  const OTHERS = [
    [['일자', '수급자인정번호', '근무시작시간'], '청구내역은 읽지 않습니다. 금액까지 든 청구내역상세를 청구내역 올리기에 올리세요'],
    [['수급자', '등급', '월한도액', '금월본인부담금'], '급여사용액과 본인부담금 납부표는 넣지 않습니다. 본인부담금은 청구내역상세와 입금내역을 올리면 채워집니다'],
  ];
  const CARE = [30, 60, 90, 120, 150, 180, 210, 240];
  const careCode = (mins) => String(CARE.filter((m) => m <= mins).pop() || 30);
  const svcOf = (v) => (/목욕/.test(v) ? 'bath' : /요양/.test(v) ? 'care' : '');
  const hm = (v) => { const m = /(\d{1,2}):(\d{2})/.exec(text(v)); return m ? `${pad(Number(m[1]))}:${m[2]}` : ''; };
  const minsOf = (a, b) => { const x = hm(a), y = hm(b); if (!x || !y) return 0; const d = (Number(y.slice(0, 2)) * 60 + Number(y.slice(3))) - (Number(x.slice(0, 2)) * 60 + Number(x.slice(3))); return d < 0 ? d + 1440 : d; };
  const num = (v) => { const n = Number(text(v).replace(/[^\d.-]/g, '')); return Number.isFinite(n) ? Math.round(n) : 0; };
  // RFID 전송내용의 한 일 칸 → 기록 글
  const DID = ['신체활동', '인지자극활동', '일상생활함께하기', '인지행동변화관리', '정서지원', '가사및일상생활'], STATE = ['신체기능', '식사기능', '인지기능'];
  const DID_LABEL = { 일상생활함께하기: '일상생활 함께하기', 인지행동변화관리: '인지행동변화 관리', 가사및일상생활: '가사 및 일상생활' };

  // 날짜: 엑셀 날짜 번호, 2026-01-05, 2026.01.05, 20260105 → 'YYYY-MM-DD'. 알 수 없으면 ''
  function day(v) {
    const s = text(v);
    if (/^\d{5}(\.\d+)?$/.test(s)) { const n = Number(s); return n > 3000 && n < 80000 ? LTC.sheet.serialDate(n) : ''; }
    const m = /^(\d{4})\D?(\d{2})\D?(\d{2})(?!\d)/.exec(s);
    if (!m || +m[2] < 1 || +m[2] > 12 || +m[3] < 1 || +m[3] > 31 || +m[1] > 2200) return '';
    return `${m[1]}-${m[2]}-${m[3]}`;
  }
  const period = (v) => { const p = text(v).split('~'); return [day(p[0]), day(p[1] || '')]; };
  const COPAY = [[/기초/, 'none'], [/60|의료/, 'cut60'], [/40/, 'cut40'], [/일반/, 'general']];
  const copayOf = (v) => { const hit = COPAY.find(([re]) => re.test(text(v))); return hit ? hit[1] : ''; };
  const gradeOf = (v) => LTC.clientImport.parseGrade(text(v)) || '';
  /* 이력·계약·계획 통보처럼 여러 줄인 것은 겹치지 않게 모은다 */
  const PILE = ['nh', 'certs', 'deals', 'nplans'], pile = (...l) => [...new Map(l.flatMap((x) => x || []).map((x) => [JSON.stringify(x), x])).values()];
  const piled = (o, a, b) => { PILE.forEach((k) => { if ((a[k] || []).length || (b[k] || []).length) o[k] = pile(a[k], b[k]); }); return o; };
  const same = (a, b) => text(a).replace(/\s/g, '') === text(b).replace(/\s/g, '');

  /* 어떤 파일인지: 앞쪽 줄에서 제목 줄을 찾는다 → {kind, header} 또는 {other: 안내} 또는 null */
  function kindOf(rows) {
    for (let i = 0; i < Math.min(rows.length, 12); i++) {
      const h = (rows[i] || []).map(flat);
      const kind = Object.keys(KINDS).find((k) => KINDS[k].need.every((n) => h.includes(n)));
      if (kind) return { kind, header: i };
      const other = OTHERS.find(([need]) => need.every((n) => h.includes(n)));
      if (other) return { other: other[1] };
    }
    return null;
  }

  /* 한 파일 읽기 → {kind, label, who, rows: 줄 수, list: [사람마다 한 건]} */
  function read(rows, today) {
    const found = kindOf(rows);
    if (!found || !found.kind) return found;
    const kind = found.kind === 'roster' ? 'deal' : found.kind, { header } = found, label = KINDS[found.kind].label, head = (rows[header] || []).map(flat), sub = (rows[header + 1] || []).map(flat);
    // 제목이 두 줄이면 아랫줄 이름도 쓴다
    const at = (name) => { const i = head.indexOf(name); return i >= 0 ? i : sub.indexOf(name); };
    const col = {}, get = (r, name) => { if (!(name in col)) col[name] = at(name); return col[name] < 0 ? '' : text(r[col[name]]); };
    const nameCol = ['수급자명', '수급자성명', '성명', '수급자'].find((n) => at(n) >= 0);
    const body = rows.slice(header + 1).filter((r) => r && (get(r, nameCol) || (kind === 'fixed' && get(r, '청구년월'))) && flat(get(r, nameCol)) !== nameCol);
    const by = new Map(), push = (key, rec) => { const old = by.get(key); by.set(key, old ? rec.merge(old, rec) : rec); };
    const noOf = LTC.clientImport.noOf;
    const later = (a, b) => Object.assign({}, b.at >= a.at ? b : a, { log: (a.log || []).concat(b.log || []) }, piled({}, a, b));
    // 계약이 여러 줄이면 가장 이른 시작일과 가장 늦은 종료일을 남긴다. 종료일이 없는 계약이 하나라도 있으면 이용 중
    const span = (a, b) => Object.assign({}, later(a, b), { start: [a.start, b.start].filter(Boolean).sort()[0] || '', end: a.end && b.end ? (a.end > b.end ? a.end : b.end) : '' });

    if (KINDS[kind].who === 'visits') {
      const blank = (v) => (v === '-' ? '' : v);
      const list = body.map((r) => {
        const client = get(r, nameCol).split(/\n/)[0].trim();
        if (kind === 'ratio') { // 쪽마다 칸 자리가 한 칸씩 달라 날짜 칸을 찾아 그 뒤의 시각 두 개를 읽는다. 방문하지 않은 분은 날짜가 없다
          const c = Array.from(r).map(text), i = c.findIndex((v, j) => j > 4 && !!day(v)), t = i < 0 ? [] : c.slice(i + 1).filter((v) => /^\d{1,2}:\d{2}/.test(v)).map(hm); return { date: i < 0 ? '' : day(c[i]), time: t[0] || '', end: t[1] && t[1] > t[0] ? t[1] : '', mins: t[1] ? minsOf(t[0], t[1]) : t[0] ? 20 : 0, no: '', client, cbirth: day(get(r, '생년월일')), staff: get(r, '방문자'), social: true, service: svcOf(get(r, '급여유형')), used: true };
        }
        if (kind === 'sent') { const at = head.indexOf('서비스제공'), a = text(r[at]), b = text(r[at + 1]); return { date: day(a), time: hm(a), end: day(b) === day(a) ? hm(b) : '', mins: minsOf(a, b) || (hm(a) ? 20 : 0), no: noOf(get(r, '인정번호')), client, staff: get(r, '서비스관리자명'), social: true, service: svcOf(get(r, '급여종류')), used: get(r, '사용여부') === '사용' }; }
        if (kind === 'tags') { // 줄마다 시작과 끝 시각이 다 있다. 이름 뒤 (Y)는 서명 여부
          const i = head.indexOf('서비스제공'), a = text(r[i]), b = text(r[i + 1]), bare = (v) => v.replace(/\s*\([YN]\)\s*$/i, ''), how = get(r, '구분'); return { date: day(a), time: hm(a), mins: hm(b) ? minsOf(a, b) : 0, no: noOf(get(r, '인정관리번호')), client: bare(client), staff: bare(get(r, '요양요원')), social: false, hand: /직접/.test(how), half: /시작전송|종료미전송/.test(how) || !hm(b), service: svcOf(get(r, '급여종류')), used: !/미사용|^N/i.test(get(r, '사용여부')), worse: false, note: '' };
        }
        if (kind === 'sched') return { date: day(get(r, '일자')), time: hm(get(r, '시작시간')), mins: minsOf(get(r, '시작시간'), get(r, '종료시간')), no: noOf(get(r, '수급자인정번호')), client, staff: get(r, '요양보호사명'), birth: day(get(r, '생년월일')), social: /사회복지사|시설장/.test(get(r, '종사자구분')), service: /^Y/i.test(get(r, '가족여부')) && svcOf(get(r, '서비스구분')) === 'care' ? 'family' : svcOf(get(r, '서비스구분')), cog: /인지/.test(get(r, '수가명')), kin: get(r, '가족관계'), won: num(get(r, '수가')), kc: get(r, '수가코드'), bath: /아니/.test(get(r, '수가명')) ? 'none' : /가정/.test(get(r, '수가명')) ? 'home' : 'in' };
        if (kind === 'fixed') { const ym = get(r, '청구년월'); return { ym: /^\d{6}$/.test(ym) ? `${ym.slice(0, 4)}-${ym.slice(4)}` : '', no: noOf(get(r, '수급자인정번호')), client, service: /^방문/.test(get(r, '서비스구분')) ? svcOf(get(r, '서비스구분')) : '', kind: get(r, '서비스구분'), total: num(get(r, '총액')), self: num(get(r, '수급자부담금')), add: num(get(r, '가산금')), state: get(r, '처리상태') }; }
        const did = DID.map((k) => [DID_LABEL[k] || k, blank(get(r, k))]).filter(([, v]) => v).map(([k, v]) => `${k} ${v.replace(/\s/g, '')}`);
        const state = STATE.map((k) => [k, blank(get(r, k))]).filter(([, v]) => v), toilet = [['대변 실수', blank(get(r, '대변실수횟수'))], ['소변 실수', blank(get(r, '소변실수횟수'))]].filter(([, v]) => v).map(([k, v]) => `${k} ${v}회`);
        const memo = blank(get(r, '특이사항')).replace(/\s+/g, ' ');
        const note = [did.join(', '), state.map(([k, v]) => `${k} ${v}`).concat(toilet).join(', '), memo && `특이사항: ${memo}`].filter(Boolean).join(' / ');
        return { date: day(get(r, '시작일시')), time: hm(get(r, '시작일시')), mins: num(get(r, '총시간')), no: noOf(get(r, '인정번호')), client, staff: get(r, '요양보호사명'), social: /사회복지사|시설장/.test(get(r, '구분')), hand: /직접/.test(get(r, '전송구분')), half: /시작전송/.test(get(r, '전송구분')), service: svcOf(get(r, '급여종류')), used: !/^N/i.test(get(r, '사용여부')), worse: state.some(([, v]) => /악화/.test(v)), note };
      }).filter((x) => (kind === 'fixed' ? x.ym : x.date));
      return { kind: kind === 'tags' ? 'rfid' : kind, label, who: 'visits', rows: body.length, list };
    }

    body.forEach((r) => {
      const name = get(r, nameCol).split(/\n/)[0].trim();
      if (kind === 'copay') {
        const from = day(get(r, '적용일자')), to = day(get(r, '종료일자')).replace(/^(9999|22|23).*/, '');
        const ended = to && today && to < today, kind2 = copayOf(get(r, '자격')); // 끝난 자격은 지금 값으로 쓰지 않고 이력에만 남긴다
        push(noOf(get(r, '인정관리번호')) || name, { name, no: noOf(get(r, '인정관리번호')), at: ended ? '' : from, set: ended ? {} : { copay: kind2 }, flow: {}, docs: [], log: from && kind2 ? [{ field: 'copay', at: from, to: kind2 }] : [], nh: from && kind2 ? [[from, to, kind2, /의료/.test(get(r, '자격')) ? '의료급여' : '']] : [], merge: later });
      } else if (kind === 'grade') {
        const [certFrom, certTo] = period(get(r, '인정유효기간')), deal = day(get(r, '계약일자'));
        const term = period(get(r, '계약기간')), G = gradeOf(get(r, '인정등급'));
        push(noOf(get(r, '인정관리번호')) || name, { name, no: noOf(get(r, '인정관리번호')), at: deal, sex: get(r, '성별'), certs: certFrom && G ? [{ from: certFrom, to: certTo, grade: G, no: noOf(get(r, '인정관리번호')), src: '공단 인정등급이력' }] : [], deals: term[0] ? [{ svc: svcOf(get(r, '급여종류')), sign: deal, from: term[0], to: term[1], by: get(r, '계약자명') }] : [], set: { grade: gradeOf(get(r, '인정등급')), birth: day(get(r, '생년월일')), certFrom, certTo, tel: LTC.phone ? LTC.phone(get(r, '핸드폰번호')) : '' }, flow: deal ? { contract: { date: deal, memo: NOTE } } : {}, docs: [], log: certFrom && gradeOf(get(r, '인정등급')) ? [{ field: 'grade', at: certFrom, to: gradeOf(get(r, '인정등급')) }] : [], merge: later });
      } else if (kind === 'plan') {
        const [certFrom, certTo] = period(get(r, '인정유효기간')), wrote = day(get(r, '작성일')), until = period(get(r, '적용기간'))[1], deal = day(get(r, '급여계약일'));
        const flow = {}; if (deal) flow.contract = { date: deal, memo: NOTE }; if (wrote) flow.plan = { date: wrote, memo: NOTE };
        const docs = wrote ? [{ name: '급여제공계획서', kind: 'plan', date: wrote, until, sign: /^Y/i.test(get(r, '동의여부')) ? 'done' : 'wait', memo: NOTE }] : [];
        const G = gradeOf(get(r, '등급')), no = noOf(get(r, '장기요양인정번호')), S = svcOf(get(r, '급여종류')), P = get(r, '급여제공계획서번호').replace(/^L\d{10}/, ''), seq = (/^\d{1,3}$/.exec(get(r, 'SEQ')) || [''])[0].padStart(3, '0').replace('000', ''), span2 = period(get(r, '적용기간')), D0 = day(get(r, '계약시작일자'));
        const certs = certFrom && G ? [{ from: certFrom, to: certTo, grade: G, no, seq, src: '공단 급여제공계획서 내역' }] : [], deals = D0 ? [{ svc: S, sign: deal, from: D0, to: day(get(r, '계약종료일자')) }] : [];
        const nplans = wrote ? [{ n: P, svc: S, at: wrote, sent: day(get(r, '제공계획통보일')), from: span2[0], to: until, yes: /^Y/i.test(get(r, '동의여부')) ? 1 : 0, how: get(r, '동의방법'), on: day(get(r, '동의일자')), by: get(r, '동의자명'), rel: get(r, '관계') }] : [];
        push(noOf(get(r, '장기요양인정번호')) || name, { certs, deals, nplans, name, no: noOf(get(r, '장기요양인정번호')), start: day(get(r, '계약시작일자')), end: day(get(r, '계약종료일자')), at: wrote || deal, set: { grade: gradeOf(get(r, '등급')), birth: day(get(r, '생년월일')), certFrom, certTo }, flow, docs, merge: span });
      } else if (kind === 'deal') {
        const birth = day(get(r, '생년월일')), deal = day(get(r, '계약일자')), until = day(get(r, '계약종료일'));
        const ym = get(r, '년월'), D0 = day(get(r, '계약시작일')), deals = D0 ? [{ svc: svcOf(get(r, '급여종류')), sign: deal, from: D0, to: until, last: day(get(r, '최종급여제공일자')), m: /^\d{4}-\d{2}$/.test(ym) ? { [ym]: [num(get(r, '횟수')), num(get(r, '총금액'))] } : found.kind === 'roster' ? undefined : {} }] : [];
        push(`${name}|${birth}`, { name, no: '', deals, start: day(get(r, '계약시작일')), end: until, at: day(get(r, '계약시작일')) || deal, set: { grade: gradeOf(get(r, '등급')), birth }, flow: deal ? { contract: { date: deal, memo: NOTE } } : {}, docs: deal ? [{ name: '장기요양급여 이용계약서', kind: 'deal', date: deal, until, sign: '', memo: NOTE }] : [], merge: span });
      } else {
        const birth = day(get(r, '생년월일'));
        const [from, to] = kind === 'workers' ? period(get(r, '근무기간')) : [day(get(r, '근무시작일자')), day(get(r, '근무종료일자'))];
        // 다시 입사한 사람은 줄이 여럿이다. 근무 기간을 모두 모으고, 전화번호는 있는 쪽 것을 남긴다
        push(`${name}|${birth}`, { name, birth, job: (LTC.staffImport && LTC.staffImport.parseJob(get(r, kind === 'workers' ? '보유자격증' : '직종').replace(/^\d+\./, '').replace(/\d급$/, ''))) || '', terms: from ? [{ join: from, leave: to && (!today || to < today) ? to : '' }] : [], phone: ((v) => (/^010\d{8}$/.test(v.replace(/\D/g, '')) ? v.replace(/\D/g, '') : LTC.phone ? LTC.phone(v) : v))(String(get(r, '휴대폰번호') || '')), sex: get(r, '성별'), lic: kind === 'workers' ? get(r, '보유자격증').replace(/^\d+\./, '') : '', merge: (a, b) => Object.assign({}, a, { sex: a.sex || b.sex, lic: b.lic || a.lic, terms: a.terms.concat(b.terms), phone: a.phone || b.phone }) });
      }
    });
    const list = [...by.values()];
    // 계약 기간: 시작일은 서비스 시작, 모든 계약이 오늘보다 앞서 끝났으면 종결
    list.forEach((x) => {
      if (x.start) x.flow.service = { date: x.start, memo: NOTE };
      if (x.end && today && x.end < today) x.flow.end = { date: x.end, memo: NOTE };
    });
    return { kind, label, who: KINDS[kind].who, rows: body.length, list };
  }
  const NOTE = '공단 자료에서 옮김';

  /* 달마다 나눠 받은 같은 종류 파일을 하나로 잇는다. files [{name, kind, …read 결과}] → 종류마다 한 건(names: 파일 이름들).
     같은 사람은 뒤 달 파일의 값이 이긴다. 청구확정내역은 같은 달 파일이 둘이면 뒤의 것만 쓴다(더하지 않는다) */
  /* 한 파일에 같은 입사일이 '근무 중'과 '퇴사'로 함께 있으면(공단에 같은 사람이 두 번 신고된 때) 한 줄로 모으고 open을 남긴다 */
  function oneTerm(terms) {
    const out = []; (terms || []).forEach((t) => { const h = out.find((o) => o.join === t.join); if (!h) { out.push(Object.assign({}, t)); return; } if (!h.leave !== !t.leave || h.open || t.open) h.open = 1; h.leave = [h.leave, t.leave].filter(Boolean).sort().pop() || ''; });
    return out;
  }
  function join(files) {
    const when = (f) => (/(20\d{2})[-_.]?(0[1-9]|1[0-2])/.exec(f.name || '') || []).slice(1).join(''), sorted = files.map((f, i) => [f, i]).sort((a, b) => when(a[0]).localeCompare(when(b[0])) || a[1] - b[1]).map((x) => x[0]), out = [];
    sorted.forEach((f) => { const g = out.find((x) => x.kind === f.kind); if (g) g.all.push(f); else out.push({ kind: f.kind, all: [f] }); });
    return out.map(({ kind, all }) => {
      let list;
      if (all.length === 1) list = all[0].list;
      else if (kind === 'fixed') { const last = {}; all.forEach((f, i) => f.list.forEach((x) => { last[x.ym] = i; })); list = all.flatMap((f, i) => f.list.filter((x) => last[x.ym] === i)); }
      else if (KINDS[kind].who === 'visits') list = all.flatMap((f) => f.list);
      else {
        const by = new Map(), key = (x) => (x.no !== undefined && kind !== 'deal' ? x.no || x.name : `${x.name}|${x.birth || (x.set || {}).birth || ''}`);
        all.forEach((f) => f.list.forEach((x0) => { const x = x0.terms ? Object.assign({}, x0, { terms: oneTerm(x0.terms) }) : x0, k = key(x), old = by.get(k); by.set(k, old ? x.merge(old, x) : x); }));
        list = [...by.values()].map((x) => {
          const y = Object.assign({}, x);
          if (y.log) y.log = [...new Map(y.log.map((l) => [`${l.field}|${l.at}|${l.to}`, l])).values()];
          if (y.terms) y.terms = [...new Map(y.terms.map((t) => [t.join, t])).values()];   // 같은 입사일은 뒤 달 파일의 퇴사일
          return y;
        });
      }
      return Object.assign({}, all[0], { names: all.map((f) => f.name), rows: all.reduce((a, f) => a + f.rows, 0), list });
    });
  }

  /* 여러 파일에서 읽은 수급자를 한 사람으로 모은다 (인정번호, 없으면 이름+생년월일) */
  function gather(files) {
    const out = [];
    files.filter((f) => f.who === 'clients').forEach((f) => f.list.forEach((rec) => {
      const hit = out.find((x) => (rec.no && x.no ? x.no === rec.no : same(x.name, rec.name) && !(x.set.birth && rec.set.birth && x.set.birth !== rec.set.birth)));
      if (!hit) { out.push({ name: rec.name, no: rec.no, set: Object.assign({}, rec.set), flow: Object.assign({}, rec.flow), docs: rec.docs.slice(), log: (rec.log || []).slice(), sex: rec.sex || '', nh: rec.nh || [], certs: rec.certs || [], deals: rec.deals || [], nplans: rec.nplans || [], open: !rec.flow.end && rec.start !== undefined }); return; }
      hit.log = hit.log.concat(rec.log || []); piled(hit, hit, rec); hit.sex = hit.sex || rec.sex || '';
      if (!hit.no) hit.no = rec.no;
      Object.keys(rec.set).forEach((k) => { if (rec.set[k] && !hit.set[k]) hit.set[k] = rec.set[k]; });
      Object.keys(rec.flow).forEach((k) => { if (!hit.flow[k] || (k === 'service' ? rec.flow[k].date < hit.flow[k].date : rec.flow[k].date > hit.flow[k].date)) hit.flow[k] = rec.flow[k]; });
      hit.open = hit.open || !rec.flow.end && (rec.start !== undefined);
      rec.docs.forEach((d) => { if (!hit.docs.some((x) => x.name === d.name)) hit.docs.push(d); });
    }));
    // 어느 한 파일에서라도 계약이 살아 있으면 종결로 보지 않는다
    out.forEach((x) => { if (x.open) delete x.flow.end; });
    return out;
  }
  function gatherStaff(files) {
    const out = [];
    files.filter((f) => f.who === 'staff').forEach((f) => f.list.forEach((rec) => {
      const hit = out.find((x) => same(x.name, rec.name) && x.birth === rec.birth);
      if (!hit) { out.push(Object.assign({}, rec, { terms: rec.terms.slice() })); return; }
      Object.assign(hit, { terms: hit.terms.concat(rec.terms), phone: hit.phone || rec.phone, sex: hit.sex || rec.sex, lic: hit.lic || rec.lic });
    }));
    // 가장 늦게 시작한 근무가 지금 근무, 그 앞의 끝난 근무는 이전 근무
    out.forEach((x) => {
      const terms = oneTerm(x.terms).sort((a, b) => (a.join < b.join ? -1 : 1)), last = terms[terms.length - 1] || { join: '', leave: '' };
      Object.assign(x, { join: last.join, leave: last.leave, open: last.open ? 1 : 0, past: terms.slice(0, -1).filter((t) => t.leave && t.leave < last.join) });
    });
    return out;
  }

  /* 등록된 수급자 찾기 → {old} | {many: true} | {} */
  function findClient(clients, rec) {
    if (rec.no) { const hit = clients.find((c) => c.no === rec.no); if (hit) return { old: hit }; }
    const tail = rec.no ? LTC.clientImport.tailOf(rec.no) : '';
    const list = clients.filter((c) => same(c.name, rec.name) && !(c.no && rec.no) && !(c.tail && tail && c.tail !== tail) && !(c.birth && rec.set.birth && c.birth !== rec.set.birth));
    return list.length === 1 ? { old: list[0] } : list.length ? { many: true } : {};
  }
  function findStaff(staff, rec) {
    let list = staff.filter((s) => same(s.name, rec.name));
    if (list.length > 1) list = list.filter((s) => !s.birth || !rec.birth || rec.birth.startsWith(s.birth));
    return list.length === 1 ? { old: list[0] } : list.length ? { many: true } : {};
  }

  const LABELS = { no: '인정번호', grade: '등급', copay: '본인부담 구분', birth: '생년월일', certFrom: '인정 유효기간', certTo: '인정 유효기간', tel: '연락처', contract: '계약일', plan: '급여제공계획 작성일', join: '입사일', leave: '퇴사일', sex: '성별', lic: '자격증', slipPhone: '휴대전화', service: '서비스 시작일', end: '종결일' };
  const uniq = (a) => [...new Set(a)];
  /* 수급자에게 여러 줄짜리 자료를 넣는다: 인정 이력, 구분변경이력(부담률을 다시 만드는 근거), 급여 계약, 공단에 통보한 급여제공계획 → {certs, nh, deals, nplans} 늘어난 줄 수 */
  function keepMore(c, rec, today) {
    const T = LTC.terms, r = { certs: 0, nh: 0, deals: 0, nplans: 0 }; if (rec.sex && !c.sex) c.sex = rec.sex; if (!T) return r;
    if ((rec.certs || []).length) { const n = T.list(c, 'grade').length, hit = T.add(c, 'grade', rec.certs, today); r.certs = Math.max(hit ? 1 : 0, c.certs.length - n); }
    if ((rec.nh || []).length) { const n = (c.copayNh || []).length; c.copayNh = pile(c.copayNh, rec.nh).sort((a, b) => (a[0] < b[0] ? -1 : 1)); r.nh = c.copayNh.length - n; }
    if ((rec.deals || []).length) { const by = new Map(), k = (d) => `${d.svc}|${d.from}`, n = (c.deals || []).length, was = JSON.stringify(c.deals || []);
      (c.deals || []).concat(rec.deals).forEach((d) => { const o = by.get(k(d)); by.set(k(d), o ? Object.assign({}, o, { sign: o.sign || d.sign, to: !!d.m === !!o.m ? [o.to, d.to].filter(Boolean).sort().pop() || '' : (d.m ? d.to || o.to : o.to || d.to), by: o.by || d.by, last: [o.last, d.last].filter(Boolean).sort().pop(), m: Object.assign({}, o.m, d.m) }) : Object.assign({}, d)); });
      const l = [...by.values()].sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : a.svc < b.svc ? -1 : 1)); const neat = (d) => { const o = {}; ['svc', 'from', 'to', 'sign', 'by', 'rel', 'last'].forEach((x) => { if (d[x]) o[x] = d[x]; }); if (d.m && Object.keys(d.m).length) o.m = Object.fromEntries(Object.entries(d.m).sort()); return o; };
      c.deals = l.map(neat); r.deals = Math.max(l.length - n, JSON.stringify(c.deals) !== was ? 1 : 0); }
    if ((rec.nplans || []).length) { const by = new Map(); (c.nplans || []).concat(rec.nplans).forEach((p) => { const x = Object.assign({}, p); Object.keys(x).forEach((k) => { if (!x[k]) delete x[k]; }); by.set(`${p.n || ''}|${p.svc}|${p.at}`, x); }); const n = (c.nplans || []).length; c.nplans = [...by.values()].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0)); r.nplans = c.nplans.length - n; }
    return r;
  }
  const SAY = { certs: '인정등급 이력', nh: '본인부담 구분 이력', deals: '급여 계약', nplans: '계획 통보 내역' };

  /* 미리보기: 무엇이 채워지는지 → {clients: [{rec, old, state, brings, notes}], staff: [...]} */
  const logTerms0 = (c, k, log) => LTC.clientFlow.logTerms(c, k, log, new Date().toISOString().slice(0, 10), '공단 자료', true);
  function preview(files, data, over) {
    const clients = gather(files).map((rec) => {
      const f = findClient(data.clients, rec), old = f.old, notes = [];
      const want = Object.assign({ no: rec.no }, rec.set);
      const mine = LTC.terms ? ['grade', 'certFrom', 'certTo'].filter(() => (rec.certs || []).length).concat((rec.nh || []).length ? ['copay'] : []) : [];   // 이력 표에서 정하는 칸
      const keys = Object.keys(want).filter((k) => want[k] && !(old && mine.includes(k)) && (!old || over ? !old || old[k] !== want[k] : !old[k]));
      // 이미 이용 중으로 적힌 수급자에게 종결일은 '바꾸기'를 켰을 때만 넣는다
      const flows = Object.keys(rec.flow).filter((k) => !old || (k === 'end' && !over ? false : !(old.flow || {})[k]) || (over && (!(old.flow || {})[k] || old.flow[k].date !== rec.flow[k].date)));
      if (old && !over && rec.flow.end && !(old.flow || {}).end) notes.push(`공단 계약은 ${rec.flow.end.date}에 끝났습니다`);
      const docs = rec.docs.filter((d) => !old || over || !(old.docs || []).some((x) => x.name === d.name));
      if (old && !over) Object.keys(want).forEach((k) => { if (want[k] && old[k] && old[k] !== want[k] && k !== 'no' && !mine.includes(k)) notes.push(`${LABELS[k]}이 다릅니다 (지금 ${k === 'copay' ? (LTC.COPAY[old[k]] || {}).label || old[k] : old[k]})`); });
      if (f.many) notes.push('같은 이름의 수급자가 여럿이라 누구인지 알 수 없습니다');
      const brings = uniq(keys.map((k) => LABELS[k]).concat(flows.map((k) => LABELS[k]), docs.map((d) => d.name)));
      { const sim = JSON.parse(JSON.stringify(old || { history: [] })), m = keepMore(sim, rec, new Date().toISOString().slice(0, 10)); Object.keys(SAY).forEach((k) => { if (m[k]) brings.push(`${SAY[k]} ${m[k]}건`); }); if (old && rec.sex && !old.sex) brings.push('성별'); }
      let logN = 0; if (!LTC.terms && LTC.clientFlow && (rec.log || []).length) { const sim = Object.assign({}, old || {}, { history: ((old || {}).history || []).map((h) => Object.assign({}, h)) }); ['copay', 'grade'].forEach((k) => { const log = rec.log.filter((e) => e.field === k); if (log.length) { logTerms0(sim, k, log); } }); logN = sim.history.filter((h) => h.from && h.to).length - ((old || {}).history || []).filter((h) => h.from && h.to).length; } if (logN > 0) brings.push(`변경 이력 ${logN}건`);
      return { rec, old, keys, flows, docs, brings, notes: uniq(notes), state: f.many ? 'many' : !old ? 'new' : brings.length ? 'fill' : 'same' };
    });
    const staff = gatherStaff(files).map((rec) => {
      const f = findStaff(data.staff, rec), old = f.old, notes = [];
      // 퇴사일 뒤에도 다녀온 실적이 있으면 그 퇴사일은 쓰지 않는다. 공단에 두 줄로 남아 있으면 알려 준다
      if (rec.leave) { const w = old && LTC.clientFlow && LTC.clientFlow.workAfter ? LTC.clientFlow.workAfter(data, old, rec.leave) : '', was = rec.leave; if (w) { rec = Object.assign({}, rec, { leave: '' }); notes.push(`공단에는 ${was} 퇴사로 있지만 ${w}까지 방문이 있어 퇴사일을 넣지 않습니다`); } else if (rec.open) { rec = Object.assign({}, rec, { leave: '' }); notes.push(`공단에 근무 중과 ${was} 퇴사가 함께 있어 퇴사일을 넣지 않습니다. 확인해 주세요`); } }
      const want = { birth: rec.birth ? rec.birth.slice(0, 7) : '', join: rec.join, leave: rec.leave, slipPhone: rec.phone };
      const keys = old ? Object.keys(want).filter((k) => want[k] && (over ? old[k] !== want[k] : !old[k])) : [];
      if (old) ['sex', 'lic'].forEach((k) => { want[k] = rec[k] || ''; if (rec[k] && !old[k]) keys.push(k); });
      if (old && rec.birth && !old.birthDay && !keys.includes('birth') && old.birth === want.birth) keys.push('birthDay');
      if (old && !over && old.join && rec.join && old.join !== rec.join) notes.push(`입사일이 다릅니다 (지금 ${old.join}, 공단 ${rec.join})`);
      // 지금 입사일이 공단의 마지막 근무보다 늦으면 퇴사일은 넣지 않는다
      if (old && keys.includes('leave') && old.join && old.join > rec.leave) keys.splice(keys.indexOf('leave'), 1);
      const start = old ? (keys.includes('join') ? rec.join : old.join) : '';
      const past = old ? rec.past.filter((p) => start && p.leave < start && !(old.past || []).some((o) => o.join === p.join)) : [];
      if (f.many) notes.push('같은 이름의 직원이 여럿이라 누구인지 알 수 없습니다');
      const brings = old ? uniq(keys.map((k) => (k === 'birthDay' ? '생년월일' : k === 'birth' ? '생년월일' : LABELS[k])).concat(past.length ? [`이전 근무 ${past.length}건`] : [])) : uniq(['생년월일', rec.join && '입사일', rec.leave && '퇴사일', rec.phone && '휴대전화', rec.past.length && `이전 근무 ${rec.past.length}건`].filter(Boolean));
      if (!old && !f.many && !rec.leave) notes.push('급여계약을 넣어야 급여가 계산됩니다');
      return { rec, old, want, keys, past, brings, notes, state: f.many ? 'many' : !old ? 'new' : brings.length ? 'fill' : 'same' };
    });
    return { clients, staff };
  }

  /* 넣기. addNew가 아니면 등록되지 않은 수급자는 건너뛴다. → {add, fix, staff, staffAdd} */
  function apply(data, view, opt, newId) {
    let add = 0, fix = 0, staff = 0, staffAdd = 0;
    view.clients.forEach((x) => {
      if (x.state === 'many' || x.state === 'same' || (x.state === 'new' && !opt.addNew)) return;
      let c = x.old;
      if (!c) { c = { id: newId(), name: x.rec.name, grade: '', copay: '', tail: '', no: '' }; data.clients.push(c); add += 1; } else fix += 1;
      x.keys.forEach((k) => { c[k] = k === 'no' ? x.rec.no : x.rec.set[k]; });
      if (c.no) c.tail = LTC.clientImport.tailOf(c.no);
      keepMore(c, x.rec, opt.today || new Date().toISOString().slice(0, 10));
      if (LTC.clientFlow && !LTC.terms) ['copay', 'grade'].forEach((k) => { const log = (x.rec.log || []).filter((e) => e.field === k); if (log.length) LTC.clientFlow.logTerms(c, k, log, opt.today || new Date().toISOString().slice(0, 10), '공단 자료', true); });
      if (x.flows.length) { c.flow = Object.assign({}, c.flow); x.flows.forEach((k) => { c.flow[k] = x.rec.flow[k]; }); }
      x.docs.forEach((d) => { const had = (c.docs || []).find((o) => o.name === d.name); LTC.docs.put(c, Object.assign({}, d, had ? { id: had.id, where: had.where } : {}), newId); });
    });
    view.staff.forEach((x) => {
      if (x.state === 'new' && opt.addNew) {
        const r = x.rec;
        data.staff.push({ id: newId(), name: r.name, job: r.job || 'caregiver', unit: 'care', join: r.join || '', leave: r.leave || '', birth: r.birth ? r.birth.slice(0, 7) : '', birthDay: r.birth ? Number(r.birth.slice(8, 10)) : '', slipPhone: r.phone || '', past: r.past.slice(), sex: r.sex || '', lic: r.lic || '',
          family: 1, children: 0, taxPct: 100, npBase: 0, hiBase: 0, ins: { np: true, hi: true, ei: 'full', wc: true, set: true }, severance: true, longevity: 'auto', longevityFrom: '', contracts: [] });
        staffAdd += 1; return;
      }
      if (x.state !== 'fill') return;
      const tel0 = x.old.slipPhone; x.keys.forEach((k) => { if (k === 'birthDay') return; x.old[k] = x.want[k]; });
      if (LTC.clientFlow && LTC.clientFlow.telMove) LTC.clientFlow.telMove(data, x.old, tel0);
      if (x.rec.birth && (x.keys.includes('birth') || x.keys.includes('birthDay'))) x.old.birthDay = Number(x.rec.birth.slice(8, 10));
      if (x.past.length) x.old.past = (x.old.past || []).concat(x.past).sort((a, b) => (a.join < b.join ? -1 : 1));
      staff += 1;
    });
    if (LTC.terms) LTC.terms.rebuild(data, opt.today || new Date().toISOString().slice(0, 10));
    return { add, fix, staff, staffAdd };
  }

  /* ---------- 방문(일정계획, RFID 전송내용)과 청구확정내역 ---------- */
  const clientOf = (data, x) => (x.no && data.clients.find((c) => c.no === x.no)) || (() => { let l = data.clients.filter((c) => same(c.name, x.client) && !(c.no && x.no)); if (l.length > 1 && x.cbirth) { const b = l.filter((c) => String(c.birth || '').slice(0, 10) === x.cbirth); if (b.length) l = b; } return l.length === 1 ? l[0] : null; })();
  function staffOf(data, x) {
    let l = data.staff.filter((s) => same(s.name, x.staff));
    if (l.length > 1 && x.birth) { const b = l.filter((s) => s.birth && x.birth.startsWith(s.birth)); if (b.length) l = b; }
    if (l.length > 1) { const on = l.filter((s) => !s.leave); if (on.length) l = on; }
    return l.length === 1 ? l[0] : null;
  }
  const near = (a, b) => { const m = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3)); return a && b ? Math.abs(m(a) - m(b)) : 9999; };

  /* 방문 파일을 달마다 무엇을 넣을지로 바꾼다. plansOf(ym)는 그달에 이미 있는 일정을 준다
     → {months: {ym: {add: [새 일정], done: [{plan, patch}], same, unused, worse}}, visits: [{client, date}], sw: {ym: [[수급자, 직원, 날, 시각, 분, 태그]]},
        fixed: {ym: {clientId: 금액}}, claimed: {ym: {clientId: {급여: [총액, 본인부담금, 가산금, 상태]}}}, noClient: [이름], noStaff: [이름], fixedBad} */
  const kindOfSvc = (s) => (s === 'bath' ? 'bath' : 'care');   // 태그에는 가족요양·인지활동이 따로 없고 모두 '요양'으로 온다
  const codeFor = (g) => { if (g.service === 'bath') return g.bath || 'none'; const l = LTC.SERVICES && LTC.SERVICES[g.service] ? LTC.SERVICES[g.service].codes.map((c) => Number(c.id)).filter(Number.isFinite).sort((a, b) => a - b) : CARE; return String(l.filter((m) => m <= g.mins).pop() || l[0]); };
  function planVisits(files, data, plansOf, newId) {
    const out = { months: {}, visits: [], sw: {}, fixed: {}, claimed: {}, other: {}, noClient: new Set(), noStaff: new Set(), fixedBad: 0, sent: [], sentOff: 0, sentWho: {} }, maps = {}, taken = new Set(), swSeen = new Set();
    const mo = (ym) => (out.months[ym] = out.months[ym] || { add: [], done: [], same: 0, unused: 0, worse: 0 });
    // 그달에 있는 일정과 이번에 넣을 일정을 '날·수급자·급여'로 찾는다
    const at = (p) => `${p.date}|${p.clientId}|${kindOfSvc(p.service)}`, mapOf = (ym) => { if (!maps[ym]) { maps[ym] = new Map(); plansOf(ym).forEach((p) => hold(ym, p)); } return maps[ym]; }, hold = (ym, p) => { const m = maps[ym], k = at(p); if (m.has(k)) m.get(k).push(p); else m.set(k, [p]); };
    const listOf = (g) => mapOf(g.date.slice(0, 7)).get(`${g.date}|${g.cid}|${kindOfSvc(g.service)}`) || [], put = (ym, p) => { mapOf(ym); mo(ym).add.push(p); hold(ym, p); };
    // 같은 방문인가: 같은 날, 같은 수급자, 같은 급여에 시각이 같다(목욕은 하루 한 번으로 본다)
    const sameVisit = (p, g) => g.service === 'bath' || p.time === g.time, tagged = (p, g) => p.rf && (g.service === 'bath' || (p.from || p.time) === g.time);   // tagged: 이 태그로 이미 넣은 방문
    const after = (time, n) => { const v = (Number(time.slice(0, 2)) * 60 + Number(time.slice(3)) + n) % 1440; return `${pad(Math.floor(v / 60))}:${pad(v % 60)}`; };
    // 같은 방문(목욕은 두 사람)을 한 건으로 묶는다
    const group = (list) => { const by = new Map(); list.forEach((x) => { const k = `${x.date}|${x.service === 'bath' ? '' : x.time}|${x.cid}|${kindOfSvc(x.service)}`; const g = by.get(k); if (g) { if (x.sid && !g.sids.includes(x.sid)) g.sids.push(x.sid); if (x.time < g.time) g.time = x.time; } else by.set(k, Object.assign({}, x, { key: k, sids: x.sid ? [x.sid] : [] })); }); return [...by.values()]; };
    const cs = new Map(), ss = new Map(), cOf = (x) => { const k = `${x.no}|${x.client}|${x.cbirth || ''}`; if (!cs.has(k)) cs.set(k, clientOf(data, x)); return cs.get(k); }, sOf = (x) => { const k = `${x.staff}|${x.birth || ''}`; if (!ss.has(k)) ss.set(k, staffOf(data, x)); return ss.get(k); };
    const resolve = (f) => f.list.map((x) => {
      const c = cOf(x); if (!c) { out.noClient.add(x.client); return null; }
      const s = x.staff ? sOf(x) : null; if (x.staff && !s) out.noStaff.add(x.staff);
      return Object.assign({}, x, { cid: c.id, sid: s ? s.id : '' });
    }).filter(Boolean);
    // 사회복지사·시설장 방문: 태그가 있으면 태그 시각, 없으면 계획한 시각
    const social = (x, tag) => { const ym = x.date.slice(0, 7), l = out.sw[ym] = out.sw[ym] || [], had = l.find((v) => v[0] === x.cid && v[1] === x.sid && v[2] === x.date.slice(8) && near(v[3], x.time) <= 120); if (had) { if (tag && !had[5]) { had[3] = x.time; had[4] = x.mins || had[4]; had[5] = 1; } return; } l.push([x.cid, x.sid, x.date.slice(8), x.time, x.mins || 0, tag ? 1 : 0]); };

    const okay = new Set(), cov = {};   // 일정계획과 짝이 맞은 방문, 일정계획에 나온 수급자
    files.filter((f) => f.kind === 'sched').forEach((f) => { const rows = resolve(f); rows.filter((x) => x.social && x.time).forEach((x) => social(x, false));
      group(rows.filter((x) => !x.social && x.service && x.time)).forEach((g) => {
      const ym = g.date.slice(0, 7), list = listOf(g), more = {}; if (g.kin) more.kin = g.kin; if (g.cog) more.cog = 1; if (g.won) more.won = g.won; if (g.kc) more.kc = g.kc;
      const hit = list.find((p) => sameVisit(p, g)) || list.find((p) => p.rf && near(p.time, g.time) <= 120);
      (cov[ym] = cov[ym] || new Set()).add(g.cid); if (hit) okay.add(hit);
      if (hit) {
        const fresh = mo(ym).add.includes(hit), late = hit.rf && hit.from && hit.from === hit.time && hit.time !== g.time, fix = Object.assign(late ? { time: g.time } : {}, late || (hit.service === 'care' && g.service !== 'care') ? { service: g.service, code: codeFor(g) } : {}, more, hit.ex ? { ex: 0 } : {}, hit.rf && g.service !== 'bath' && g.sids[0] && hit.staffId && hit.staffId !== g.sids[0] ? { sid0: g.sids[0] } : {});   // 태그를 먼저 올린 방문에는 정한 시각과 급여를 채운다
        if (Object.keys(fix).every((k) => hit[k] === fix[k])) mo(ym).same += 1; else if (fresh) { Object.assign(hit, fix); } else mo(ym).done.push({ plan: hit, patch: fix }); return;
      }
      put(ym, Object.assign({ id: newId(), date: g.date, time: g.time, clientId: g.cid, staffId: g.sids[0] || '', staffId2: g.service === 'bath' ? g.sids[1] || '' : '', service: g.service, code: codeFor(g), done: false, note: '' }, more));
    }); });
    // 태그를 먼저 올렸으면 이제 짝을 맞춰 보고, 짝이 없는 방문을 계획에 없던 방문으로 표시한다
    Object.keys(cov).forEach((ym) => plansOf(ym).forEach((p) => { if (p.rf && p.ex === undefined && cov[ym].has(p.clientId) && !okay.has(p)) mo(ym).done.push({ plan: p, patch: { ex: 1 } }); }));
    // 일정을 짜 둔 달에 짝이 없는 태그는 계획에 없던 방문으로 표시한다. 원래 정한 요양보호사(sid0)와 정한 시각(time)은 남긴다
    const had0 = {}, planned = (ym) => (had0[ym] === undefined ? (had0[ym] = plansOf(ym).concat(mo(ym).add).some((p) => !p.rf)) : had0[ym]);
    files.filter((f) => f.kind === 'rfid').forEach((f) => {
      const rows = resolve(f);
      rows.filter((x) => x.social && x.used).forEach((x) => { out.visits.push({ cid: x.cid, date: x.date }); social(x, true); });
      rows.filter((x) => !x.social && !x.used).forEach((x) => { mo(x.date.slice(0, 7)).unused += 1; });
      group(rows.filter((x) => !x.social && x.used && x.service && x.time)).forEach((g) => {
        const ym = g.date.slice(0, 7), m = mo(ym), list = listOf(g);
        if (g.worse) m.worse += 1;
        const patch = { done: true, from: g.time, staffId: g.sids[0] || '', staffId2: g.service === 'bath' ? g.sids[1] || '' : '', note: g.note, rf: 1 };
        if (g.hand) patch.hand = 1; if (g.half) patch.half = 1;   // 직접 넣은 기록, 끝 태그가 없는 기록
        if (g.mins) patch.to = after(g.time, g.mins);   // 정한 시각과 시간은 그대로 두고 태그 시각은 실제 시작·끝에 넣는다
        const had = list.find((p) => tagged(p, g));
        if (had) { if (had.done && (!g.note || had.note === g.note || had.rec)) m.same += 1; else m.done.push({ plan: had, patch: { done: true, note: g.note } }); return; }
        const near0 = list.filter((p) => !p.rf && !taken.has(p) && near(p.time, g.time) <= 120).sort((a, b) => near(a.time, g.time) - near(b.time, g.time))[0];
        if (near0) { taken.add(near0); if (!patch.staffId) { delete patch.staffId; delete patch.staffId2; } if (near0.note) delete patch.note; if (g.service !== 'bath' && near0.staffId && patch.staffId && near0.staffId !== patch.staffId) patch.sid0 = near0.staffId; m.done.push({ plan: near0, patch }); }
        else put(ym, Object.assign(planned(ym) ? { ex: 1 } : {}, { id: newId(), date: g.date, clientId: g.cid, service: g.service, time: g.time, code: g.service === 'bath' ? 'none' : g.mins ? careCode(g.mins) : '60' }, patch));
      });
    });
    // 서비스관리자 전송내역: 실제로 다녀온 방문이므로 방문 기록으로 남기고, 출장 일정에는 확정으로 넣는다(trip.js confirmReal)
    files.filter((f) => f.kind === 'sent' || f.kind === 'ratio').forEach((f) => { const on = f.list.filter((x) => x.used && x.time); out.sentOff += f.list.length - on.length;
      on.forEach((x) => { const c = cOf(x); if (!c) { out.noClient.add(x.client); return; } const s = sOf(x); if (!s) { out.sentWho[x.staff || '이름 없음'] = (out.sentWho[x.staff || '이름 없음'] || 0) + 1; return; } out.visits.push({ cid: c.id, date: x.date }); social(Object.assign({}, x, { cid: c.id, sid: s.id }), true); out.sent.push({ cid: c.id, sid: s.id, date: x.date, start: x.time, end: x.end }); }); });
    files.filter((f) => f.kind === 'fixed').forEach((f) => f.list.forEach((x) => {
      if (!x.service) { const o = out.other[x.ym] = out.other[x.ym] || {}, k = (x.kind || '기타'); o[k] = (o[k] || 0) + x.total; return; }   // 장기근속 장려금, 보수교육 급여비용
      const c = cOf(x); if (!c) { out.noClient.add(x.client); return; }
      if (/불능/.test(x.state)) { out.fixedBad += 1; return; }
      const box = out.fixed[x.ym] = out.fixed[x.ym] || {};
      box[c.id] = (box[c.id] || 0) + x.self;
      const all = out.claimed[x.ym] = out.claimed[x.ym] || {}, mine = all[c.id] = all[c.id] || {}, was = mine[x.service] || [0, 0, 0]; mine[x.service] = [was[0] + x.total, was[1] + x.self, was[2] + x.add].concat(/조정/.test(x.state) || was[3] ? [1] : []);
    }));
    out.noClient = [...out.noClient]; out.noStaff = [...out.noStaff];
    return out;
  }
  /* 넣기: monthOf(ym)는 그달 자료(없으면 만들어서)를 준다. keep(ym, 일정들)을 주면 그달 일정은 저장 자료가 아니라 거기에 보관한다 → {add, done, visits, fixed} */
  function applyVisits(data, plan, monthOf, keep) {
    let add = 0, done = 0, visits = 0, fixed = 0; const seen = new Set();
    Object.keys(plan.months).forEach((ym) => {
      const m = monthOf(ym), x = plan.months[ym];
      if (!Array.isArray(m.plans)) m.plans = [];
      x.done.forEach(({ plan: p, patch }) => { Object.assign(p, patch); done += 1; });
      x.add.forEach((p) => { m.plans.push(p); add += 1; });
      if (keep) keep(ym, m);
    });
    Object.keys(plan.sw || {}).forEach((ym) => { const m = monthOf(ym), key = (v) => v.slice(0, 4).join('|'), l = (m.sw || []).slice(), at = new Map(l.map((v, i) => [key(v), i])); plan.sw[ym].forEach((v) => { if (at.has(key(v))) { l[at.get(key(v))] = v; return; } const i = l.findIndex((o) => o[0] === v[0] && o[1] === v[1] && o[2] === v[2] && near(o[3], v[3]) <= 120); if (i >= 0) { if (v[5] && !l[i][5]) l[i] = v; } else l.push(v); }); m.sw = l.sort((a, b) => (a[2] + a[3] < b[2] + b[3] ? -1 : 1)); });
    plan.visits.forEach((v) => {
      const c = data.clients.find((x) => x.id === v.cid), old = c && c.flow && c.flow.visit;
      if (c && (!old || old.date < v.date)) { c.flow = Object.assign({}, c.flow, { visit: { date: v.date, memo: NOTE } }); if (!seen.has(c.id)) { seen.add(c.id); visits += 1; } }
    });
    Object.keys(plan.fixed).forEach((ym) => {
      const m = monthOf(ym); if (!m.copay || typeof m.copay !== 'object') m.copay = {};
      m.copay.fixed = Object.assign({}, m.copay.fixed, plan.fixed[ym]); fixed += Object.keys(plan.fixed[ym]).length;
      m.claimed = Object.assign({}, m.claimed, plan.claimed[ym]);
    });
    Object.keys(plan.other || {}).forEach((ym) => { monthOf(ym).claimedEtc = plan.other[ym]; });
    const bent = LTC.terms && Object.keys(plan.fixed).length ? LTC.terms.rebuild(data, new Date().toISOString().slice(0, 10)).changed : 0;
    return Object.assign({ add, done, visits, fixed }, bent ? { bent } : {});
  }

  LTC.nhis = { KINDS, kindOf, read, join, preview, apply, planVisits, applyVisits, day };
})(typeof window !== 'undefined' ? window : globalThis);
