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
    workers: { label: '요양보호사정보', who: 'staff', need: ['성명', '생년월일', '보유자격증', '근무기간'] },
    devices: { label: '요양요원 재가 단말기 목록', who: 'staff', need: ['성명', '생년월일', '직종', '근무시작일자'] },
  };
  // 이 화면에서 읽지 않는 공단 파일: 어디에 쓰는지 알려 준다
  const OTHERS = [
    [['청구년월', '수급자인정번호', '공단부담금'], '청구확정내역은 아직 읽지 않습니다'],
    [['인정번호', '급여제공년월', '전송구분'], 'RFID 전송내용은 아직 읽지 않습니다'],
    [['일자', '수급자인정번호', '수가코드'], '일정계획·청구내역은 아직 읽지 않습니다. 청구내역상세는 청구내역 올리기에 올리세요'],
  ];

  // 날짜: 엑셀 날짜 번호, 2026-01-05, 2026.01.05, 20260105 → 'YYYY-MM-DD'. 알 수 없으면 ''
  function day(v) {
    const s = text(v);
    if (/^\d{5}(\.\d+)?$/.test(s)) { const n = Number(s); return n > 3000 && n < 80000 ? LTC.sheet.serialDate(n) : ''; }
    const m = /^(\d{4})\D?(\d{2})\D?(\d{2})(?!\d)/.exec(s);
    if (!m || +m[2] < 1 || +m[2] > 12 || +m[3] < 1 || +m[3] > 31 || +m[1] > 2200) return '';
    return `${m[1]}-${m[2]}-${m[3]}`;
  }
  const period = (v) => { const p = text(v).split('~'); return [day(p[0]), day(p[1] || '')]; };
  const COPAY = [[/기초/, 'none'], [/60/, 'cut60'], [/40/, 'cut40'], [/일반/, 'general']];
  const copayOf = (v) => { const hit = COPAY.find(([re]) => re.test(text(v))); return hit ? hit[1] : ''; };
  const gradeOf = (v) => LTC.clientImport.parseGrade(text(v)) || '';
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
    const { kind, header } = found, head = (rows[header] || []).map(flat), sub = (rows[header + 1] || []).map(flat);
    // 제목이 두 줄이면 아랫줄 이름도 쓴다
    const at = (name) => { const i = head.indexOf(name); return i >= 0 ? i : sub.indexOf(name); };
    const col = {}, get = (r, name) => { if (!(name in col)) col[name] = at(name); return col[name] < 0 ? '' : text(r[col[name]]); };
    const nameCol = ['수급자명', '수급자성명', '성명'].find((n) => at(n) >= 0);
    const body = rows.slice(header + 1).filter((r) => r && get(r, nameCol) && flat(get(r, nameCol)) !== nameCol);
    const by = new Map(), push = (key, rec) => { const old = by.get(key); by.set(key, old ? rec.merge(old, rec) : rec); };
    const noOf = LTC.clientImport.noOf;
    const later = (a, b) => (b.at >= a.at ? b : a);
    // 계약이 여러 줄이면 가장 이른 시작일과 가장 늦은 종료일을 남긴다. 종료일이 없는 계약이 하나라도 있으면 이용 중
    const span = (a, b) => Object.assign({}, later(a, b), { start: [a.start, b.start].filter(Boolean).sort()[0] || '', end: a.end && b.end ? (a.end > b.end ? a.end : b.end) : '' });

    body.forEach((r) => {
      const name = get(r, nameCol).split(/\n/)[0].trim();
      if (kind === 'copay') {
        const from = day(get(r, '적용일자')), to = day(get(r, '종료일자'));
        if (to && today && to < today) return; // 끝난 자격은 쓰지 않는다
        push(noOf(get(r, '인정관리번호')) || name, { name, no: noOf(get(r, '인정관리번호')), at: from, set: { copay: copayOf(get(r, '자격')) }, flow: {}, docs: [], merge: later });
      } else if (kind === 'grade') {
        const [certFrom, certTo] = period(get(r, '인정유효기간')), deal = day(get(r, '계약일자'));
        push(noOf(get(r, '인정관리번호')) || name, { name, no: noOf(get(r, '인정관리번호')), at: deal, set: { grade: gradeOf(get(r, '인정등급')), birth: day(get(r, '생년월일')), certFrom, certTo, tel: LTC.phone ? LTC.phone(get(r, '핸드폰번호')) : '' }, flow: deal ? { contract: { date: deal, memo: NOTE } } : {}, docs: [], merge: later });
      } else if (kind === 'plan') {
        const [certFrom, certTo] = period(get(r, '인정유효기간')), wrote = day(get(r, '작성일')), until = period(get(r, '적용기간'))[1], deal = day(get(r, '급여계약일'));
        const flow = {}; if (deal) flow.contract = { date: deal, memo: NOTE }; if (wrote) flow.plan = { date: wrote, memo: NOTE };
        const docs = wrote ? [{ name: '급여제공계획서', kind: 'plan', date: wrote, until, sign: /^Y/i.test(get(r, '동의여부')) ? 'done' : 'wait', memo: NOTE }] : [];
        push(noOf(get(r, '장기요양인정번호')) || name, { name, no: noOf(get(r, '장기요양인정번호')), start: day(get(r, '계약시작일자')), end: day(get(r, '계약종료일자')), at: wrote || deal, set: { grade: gradeOf(get(r, '등급')), birth: day(get(r, '생년월일')), certFrom, certTo }, flow, docs, merge: span });
      } else if (kind === 'deal') {
        const birth = day(get(r, '생년월일')), deal = day(get(r, '계약일자')), until = day(get(r, '계약종료일'));
        push(`${name}|${birth}`, { name, no: '', start: day(get(r, '계약시작일')), end: until, at: day(get(r, '계약시작일')) || deal, set: { grade: gradeOf(get(r, '등급')), birth }, flow: deal ? { contract: { date: deal, memo: NOTE } } : {}, docs: deal ? [{ name: '장기요양급여 이용계약서', kind: 'deal', date: deal, until, sign: '', memo: NOTE }] : [], merge: span });
      } else {
        const birth = day(get(r, '생년월일'));
        const [from, to] = kind === 'workers' ? period(get(r, '근무기간')) : [day(get(r, '근무시작일자')), day(get(r, '근무종료일자'))];
        // 다시 입사한 사람은 줄이 여럿이다. 근무 기간을 모두 모으고, 전화번호는 있는 쪽 것을 남긴다
        push(`${name}|${birth}`, { name, birth, job: (LTC.staffImport && LTC.staffImport.parseJob(get(r, kind === 'workers' ? '보유자격증' : '직종').replace(/^\d+\./, '').replace(/\d급$/, ''))) || '', terms: from ? [{ join: from, leave: to && (!today || to < today) ? to : '' }] : [], phone: LTC.phone ? LTC.phone(get(r, '휴대폰번호')) : '', merge: (a, b) => Object.assign({}, a, { terms: a.terms.concat(b.terms), phone: a.phone || b.phone }) });
      }
    });
    const list = [...by.values()];
    // 계약 기간: 시작일은 서비스 시작, 모든 계약이 오늘보다 앞서 끝났으면 종결
    list.forEach((x) => {
      if (x.start) x.flow.service = { date: x.start, memo: NOTE };
      if (x.end && today && x.end < today) x.flow.end = { date: x.end, memo: NOTE };
    });
    return { kind, label: KINDS[kind].label, who: KINDS[kind].who, rows: body.length, list };
  }
  const NOTE = '공단 자료에서 옮김';

  /* 여러 파일에서 읽은 수급자를 한 사람으로 모은다 (인정번호, 없으면 이름+생년월일) */
  function gather(files) {
    const out = [];
    files.filter((f) => f.who === 'clients').forEach((f) => f.list.forEach((rec) => {
      const hit = out.find((x) => (rec.no && x.no ? x.no === rec.no : same(x.name, rec.name) && !(x.set.birth && rec.set.birth && x.set.birth !== rec.set.birth)));
      if (!hit) { out.push({ name: rec.name, no: rec.no, set: Object.assign({}, rec.set), flow: Object.assign({}, rec.flow), docs: rec.docs.slice(), open: !rec.flow.end && rec.start !== undefined }); return; }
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
      Object.assign(hit, { terms: hit.terms.concat(rec.terms), phone: hit.phone || rec.phone });
    }));
    // 가장 늦게 시작한 근무가 지금 근무, 그 앞의 끝난 근무는 이전 근무
    out.forEach((x) => {
      const terms = x.terms.filter((t, i, all) => all.findIndex((o) => o.join === t.join) === i).sort((a, b) => (a.join < b.join ? -1 : 1)), last = terms[terms.length - 1] || { join: '', leave: '' };
      Object.assign(x, { join: last.join, leave: last.leave, past: terms.slice(0, -1).filter((t) => t.leave && t.leave < last.join) });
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

  const LABELS = { no: '인정번호', grade: '등급', copay: '본인부담 구분', birth: '생년월일', certFrom: '인정 유효기간', certTo: '인정 유효기간', tel: '연락처', contract: '계약일', plan: '급여제공계획 작성일', join: '입사일', leave: '퇴사일', slipPhone: '휴대전화', service: '서비스 시작일', end: '종결일' };
  const uniq = (a) => [...new Set(a)];

  /* 미리보기: 무엇이 채워지는지 → {clients: [{rec, old, state, brings, notes}], staff: [...]} */
  function preview(files, data, over) {
    const clients = gather(files).map((rec) => {
      const f = findClient(data.clients, rec), old = f.old, notes = [];
      const want = Object.assign({ no: rec.no }, rec.set);
      const keys = Object.keys(want).filter((k) => want[k] && (!old || over ? !old || old[k] !== want[k] : !old[k]));
      // 이미 이용 중으로 적힌 수급자에게 종결일은 '바꾸기'를 켰을 때만 넣는다
      const flows = Object.keys(rec.flow).filter((k) => !old || (k === 'end' && !over ? false : !(old.flow || {})[k]) || (over && (!(old.flow || {})[k] || old.flow[k].date !== rec.flow[k].date)));
      if (old && !over && rec.flow.end && !(old.flow || {}).end) notes.push(`공단 계약은 ${rec.flow.end.date}에 끝났습니다`);
      const docs = rec.docs.filter((d) => !old || over || !(old.docs || []).some((x) => x.name === d.name));
      if (old && !over) Object.keys(want).forEach((k) => { if (want[k] && old[k] && old[k] !== want[k] && k !== 'no') notes.push(`${LABELS[k]}이 다릅니다 (지금 ${k === 'copay' ? (LTC.COPAY[old[k]] || {}).label || old[k] : old[k]})`); });
      if (f.many) notes.push('같은 이름의 수급자가 여럿이라 누구인지 알 수 없습니다');
      const brings = uniq(keys.map((k) => LABELS[k]).concat(flows.map((k) => LABELS[k]), docs.map((d) => d.name)));
      return { rec, old, keys, flows, docs, brings, notes: uniq(notes), state: f.many ? 'many' : !old ? 'new' : brings.length ? 'fill' : 'same' };
    });
    const staff = gatherStaff(files).map((rec) => {
      const f = findStaff(data.staff, rec), old = f.old, notes = [];
      const want = { birth: rec.birth ? rec.birth.slice(0, 7) : '', join: rec.join, leave: rec.leave, slipPhone: rec.phone };
      const keys = old ? Object.keys(want).filter((k) => want[k] && (over ? old[k] !== want[k] : !old[k])) : [];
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
      if (x.flows.length) { c.flow = Object.assign({}, c.flow); x.flows.forEach((k) => { c.flow[k] = x.rec.flow[k]; }); }
      x.docs.forEach((d) => { const had = (c.docs || []).find((o) => o.name === d.name); LTC.docs.put(c, Object.assign({}, d, had ? { id: had.id, where: had.where } : {}), newId); });
    });
    view.staff.forEach((x) => {
      if (x.state === 'new' && opt.addNew) {
        const r = x.rec;
        data.staff.push({ id: newId(), name: r.name, job: r.job || 'caregiver', unit: 'care', join: r.join || '', leave: r.leave || '', birth: r.birth ? r.birth.slice(0, 7) : '', birthDay: r.birth ? Number(r.birth.slice(8, 10)) : '', slipPhone: r.phone || '', past: r.past.slice(),
          family: 1, children: 0, taxPct: 100, npBase: 0, hiBase: 0, ins: { np: true, hi: true, ei: 'full', wc: true, set: true }, severance: true, longevity: 'auto', longevityFrom: '', contracts: [] });
        staffAdd += 1; return;
      }
      if (x.state !== 'fill') return;
      x.keys.forEach((k) => { if (k === 'birthDay') return; x.old[k] = x.want[k]; });
      if (x.rec.birth && (x.keys.includes('birth') || x.keys.includes('birthDay'))) x.old.birthDay = Number(x.rec.birth.slice(8, 10));
      if (x.past.length) x.old.past = (x.old.past || []).concat(x.past).sort((a, b) => (a.join < b.join ? -1 : 1));
      staff += 1;
    });
    return { add, fix, staff, staffAdd };
  }

  LTC.nhis = { KINDS, kindOf, read, preview, apply, day };
})(typeof window !== 'undefined' ? window : globalThis);
