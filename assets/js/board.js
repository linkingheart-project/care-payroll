/* 통합 현황: 전체 수급자·직원을 줄로, 챙길 것을 칸으로 놓고 했는지 안 했는지를 한눈에 본다. 화면과 무관한 순수 함수만 둔다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  const GROUPS = [
    ['c-basic', 'clients', '기본·인정'], ['c-flow', 'clients', '진행 단계'], ['c-docs', 'clients', '서류'], ['c-assess', 'clients', '기초평가'], ['c-consult', 'clients', '상담일지'], ['c-duty', 'clients', '업무수행일지'], ['c-guide', 'clients', '안내사항'], ['c-weekly', 'clients', '주간 기록'], ['c-visit', 'clients', '일정·기록'], ['c-copay', 'clients', '본인부담금'],
    ['c-home', 'clients', '전체 현황'], ['c-plan', 'clients', '급여제공계획'], ['c-case', 'clients', '직원변경·사례관리'], ['c-review', 'clients', '결과평가'], ['c-end', 'clients', '종결 관리'],
    ['s-basic', 'staff', '기본·근무'], ['s-flow', 'staff', '진행 단계'], ['s-docs', 'staff', '서류'], ['s-edu', 'staff', '법정 교육'], ['s-edu2', 'staff', '평가 교육'], ['s-notes', 'staff', '자격·검진·상담'],
    ['s-home', 'staff', '전체 현황'], ['s-health', 'staff', '건강검진'], ['s-talk', 'staff', '직원상담'], ['s-griev', 'staff', '고충처리'], ['s-leave', 'staff', '연차·휴가'], ['s-out', 'staff', '휴직·퇴사 관리'],
  ].map(([id, who, label]) => ({ id, who, label }));
  const p2 = (n) => String(n).padStart(2, '0');
  const md = (d) => (d ? `${d.slice(2, 4)}.${d.slice(5, 7)}.${d.slice(8, 10)}` : '');
  // k: ok(했음) · miss(안 함) · warn(기한 임박·일부) · err(기한 지남) · na(해당 없음). d: 한 것으로 셀지
  const cell = (t, k, s) => ({ t: String(t), k, s: s || '', d: k === 'ok' || k === 'warn' });
  const has = (v, show) => (v ? cell(show || v, 'ok') : cell('미입력', 'miss'));
  const NA = (t) => cell(t || '–', 'na');
  /* 이용을 시작하기 전이거나 종결한 뒤의 기간 */
  const outOf = (p, a, z) => (z.length === 10 && a.length === 10 ? LTC.notes.outOf(p, a, z) : ''), freeOf = (p, t, a, z, data) => (z.length === 10 && a.length === 10 ? LTC.notes.freeOf(p, t, a, z, data) : '');
  /* 쓰지 않아도 되는 칸: 까닭을 작게 적고, 그래도 쓰려면 누를 수 있게 n을 단다 */
  const skip = (why, n) => Object.assign(cell(LTC.notes.SKIP, 'na', why), n ? { n } : {});

  function flowCells(states, endId) {
    return states.map((s) => Object.assign(s.date ? cell(md(s.date), s.state === 'due' ? 'warn' : 'ok', s.state === 'due' ? '다시 할 때' : '')
      : s.id === endId ? NA() : s.state === 'due' ? cell('할 때 됨', 'warn') : cell(s.state === 'now' ? '할 차례' : '미기록', 'miss'), { stage: s.id }));
  }
  function docCells(person, type, today, data) {
    const D = LTC.docs, r = D.rows(person, type, today, D.link(person, type, data)), base = D.BASE[type].map(([name]) => name);
    const cells = base.map((name) => Object.assign(cellOf(name), { doc: name })), extra = r.list.filter((d) => d.doc && !base.includes(d.name)).length;
    function cellOf(name) {
      if (r.skipped.includes(name)) return NA('해당 없음');
      const x = r.list.find((d) => d.name === name);
      if (!x || x.state === 'miss') return cell('없음', 'miss');
      const when = md(x.doc.date) || '갖춤';
      return x.state === 'over' ? cell('기한 지남', 'err', x.doc.until) : x.state === 'soon' ? cell(when, 'warn', `기한 ${x.doc.until}`) : x.state === 'sign' ? cell(when, 'warn', '서명 대기') : cell(when, 'ok');
    }
    return cells.concat(extra ? cell(`${extra}건`, 'ok') : NA());
  }
  /* 급한 정도: over(지남) · soon(7일 안) · todo(그 뒤). by = 그때까지 해야 하는 날 */
  const dayNo = (s) => { const [y, m, d] = s.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400000); };
  const urgent = (by, today) => (!by ? 'todo' : by < today ? 'over' : dayNo(by) - dayNo(today) <= 7 ? 'soon' : 'todo');
  const lastDay = (ym) => `${ym}-${p2(new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0)).getUTCDate())}`;
  const halves = (year) => [[`${year}-01-01`, `${year}-06-30`, '상반기'], [`${year}-07-01`, `${year}-12-31`, '하반기']];

  /* 지금 어디까지 왔나: 초기상담 · 시작 준비 · 이용 중 · 종결. 단계 날짜가 하나도 없는 사람은 이미 이용 중으로 본다 */
  function stageOf(c, data, today) {
    const f = c.flow || {}, at = (k) => (f[k] || {}).date || '';
    if (at('end')) return LTC.notes && LTC.notes.closing(c, (data || {}).notes).left.length ? '종결 중' : '종결'; // 종결 서류를 쓰기 시작했고 아직 남은 서류가 있으면 종결 중
    if (LTC.clientFlow && LTC.clientFlow.holdOn && LTC.clientFlow.holdOn(c, today || new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10))) return '보류';
    if ((at('service') && !(today && at('service') > today)) || Object.keys((data && data.months) || {}).some((m) => ((data.months[m] || {}).visits || []).some((v) => v.clientId === c.id))) return '이용 중';
    return at('contract') ? '시작 준비' : at('consult') ? '초기상담' : '이용 중';
  }
  /* 업무 일곱 묶음마다 마지막에 한 날과 남은 일. 일 = {v: 칸에 쓰는 말, text, by, u, n: 기록 창 | tab: 수급자 정보의 탭} */
  const may = (k) => !LTC.ui || !LTC.ui.mayMonth || LTC.ui.mayMonth(k); // 직원 계정에 안 보이는 자료는 '남은 일'로 세지 않는다
  const WORK = [['start', '초기상담·계약', 'consult'], ['assess', '기초평가·계획', 'assess'], ['staff', '배정·일정', 'schedule'], ['record', '급여제공기록', 'record'], ['case', '상담·사례관리', 'case'], ['pay', '본인부담금', 'copay'], ['end', '종결', 'close']].map(([id, label, hue]) => ({ id, label, hue }));
  // 숨긴 메뉴의 할 일은 그 직원 계정에 알리지 않는다
  const hid = (m) => { const id = m && m.n && LTC.roles && LTC.ui && LTC.ui.lvl && LTC.roles.NOTE[m.n.type]; return !!id && !LTC.ui.lvl(id); };
  // 결과평가는 급여를 시작한 반기에는 하지 않아도 되고 다음 반기부터 본다(2027년 평가매뉴얼 방문요양 24번)
  function workOf(c, data, opts) {
    const F = LTC.clientFlow, N = LTC.notes, D = LTC.docs, today = opts.today, year = today.slice(0, 4), ym = today.slice(0, 7), f = c.flow || {}, at = (k) => (f[k] || {}).date || '';
    const stage = stageOf(c, data, today), out = {}, notes = LTC.notes.mine(data.notes, c.id), start = at('service') || at('contract');
    WORK.forEach((w) => { out[w.id] = { last: '', list: [] }; });
    const add = (g, v, text, by, more) => !hid(more) && out[g].list.push(Object.assign({ v, text, by: by || '', u: urgent(by, today) }, more));
    const lastOf = (types, to) => notes.filter((r) => types.includes(r.type) && (!to || r.date <= to)).map((r) => r.date).sort().pop() || '';
    const has = (type, from, to) => notes.some((r) => r.type === type && (LTC.cogForm ? LTC.cogForm.inside(r, from, to) : r.date >= from && r.date <= to)), rec = (type, kind) => ({ n: { who: 'client', pid: c.id, type, kind: kind || '', id: '' } });
    out.start.last = [at('consult'), at('contract')].sort().pop(); out.assess.last = lastOf(['fall', 'sore', 'cog', 'need', 'plan', 'review']); out.staff.last = [at('service'), lastOf(['assign'])].sort().pop(); out.record.last = lastOf(['duty']); out.case.last = lastOf(['consult']); out.end.last = at('end');
    if (stage === '종결 중') N.closing(c, notes).left.forEach((k) => add('end', '쓰기', k === 'transfer' ? '연계기록지 쓰기' : '정산·서류 확인 쓰기', '', Object.assign(rec(k), { u: 'soon' })));
    if (stage !== '종결' && stage !== '종결 중') {
      if (stage === '초기상담') add('start', '계약', '이용 계약하기', '', { tab: 'start', stage: 'contract' });
      if (!c.grade) add('start', '넣기', '등급 넣기', '', { tab: 'info', u: 'soon' });
      if (!c.copay) add('start', '넣기', '본인부담 구분 넣기', '', { tab: 'info', u: 'soon' });
      const left = F.daysTo(F.endOfCert(c), today); if (left !== null && left <= F.RENEW_DAYS) add('start', '갱신', left < 0 ? '인정 유효기간 갱신' : '인정 유효기간 갱신 신청', c.certTo, { tab: 'info' });
      const names = D.BASE.client.slice(0, 4).map(([n]) => n); D.rows(c, 'client', today, D.link(c, 'client', data)).list.filter((x) => names.includes(x.name) && x.state !== 'ok').forEach((x) => { if (x.name === names[0] && c.certTo) return; const short = x.name.replace('장기요양급여 ', '').replace('표준장기요양', '');
        if (x.state === 'miss') add('start', '넣기', `${short} 넣기`, '', { tab: 'start' }); else if (x.state === 'sign') add('start', '서명', `${short} 서명 받기`, '', { tab: 'start', u: 'soon' }); else add('start', '갱신', `${short} 새로 받기`, x.doc.until, { tab: 'start' }); });
      const held = stage === '보류'; // 보류한 동안에는 그 기간을 뺀 남은 일만
      if (stage === '이용 중' || held || stage === '시작 준비') {
        const using = stage === '이용 중' || held, H = halves(year).filter((h) => h[0] <= today && !(start && start > h[1]));
        [['fall', '낙상위험도'], ['sore', '욕창위험도'], ['cog', '인지기능']].concat(using ? [['review', '결과평가']] : []).forEach(([t, label]) => H.forEach((h) => { if (N.freeOf(c, t, h[0], h[1])) return; if (!has(t, h[0], h[1])) add('assess', '쓰기', `${h[2]} ${label} 쓰기`, using ? h[1] : '', rec(t)); }));
        if (!has('need', `${year}-01-01`, `${year}-12-31`) && !N.freeOf(c, 'need', `${year}-01-01`, `${year}-12-31`)) add('assess', '쓰기', '욕구사정 쓰기', using ? `${year}-12-31` : '', rec('need'));
        // 계획은 급여 종류마다 한 장: 방문목욕은 정한 요일이 있거나 전에 계획을 쓴 분만
        const plans = notes.filter((r) => r.type === 'plan').sort((a, b) => b.date.localeCompare(a.date)), RT = c.routine || [], bathOnly = RT.length > 0 && RT.every((r) => r.service === 'bath'), needs = [['방문요양', !bathOnly], ['방문목욕', RT.some((r) => r.service === 'bath') || plans.some((r) => r.kind === '방문목욕')]].filter(([, on]) => on).map(([k]) => k);
        needs.forEach((k) => { const of = plans.filter((r) => (r.kind || '방문요양') === k), nm = needs.length > 1 ? `급여제공계획(${k})` : '급여제공계획', p = of[0];
          if (!of.some((r) => r.date >= `${year}-01-01` && r.date <= `${year}-12-31`)) { if (!N.freeOf(c, 'plan', `${year}-01-01`, `${year}-12-31`)) add('assess', '쓰기', `${nm} 쓰기`, using ? `${year}-12-31` : '', rec('plan', k)); return; } if (!p.told) add('assess', LTC.agree.next(p), `${nm} ${{ 설명: '설명하고 서명 받기', 서명: '서명 받기' }[LTC.agree.next(p)] || LTC.agree.next(p)}`, '', { n: Object.assign(rec('plan').n, { id: p.id }) }); else if (!p.sent) add('assess', '통보', `${nm} 공단에 통보하기`, '', { n: Object.assign(rec('plan').n, { id: p.id }) }); });
      }
      if (stage === '시작 준비') { if (!notes.some((r) => r.type === 'assign' && r.date >= at('contract'))) add('staff', '정하기', '담당 요양보호사 배정하고 인계하기', '', rec('assign', '처음 배정')); else if (!at('service')) add('staff', '정하기', '첫 방문일 정하기', '', { tab: 'staff', stage: 'service' }); }
      if (stage === '이용 중' || held) {
        N.moved(c, data, today).forEach((m) => { const s = (data.staff || []).find((x) => x.id === m.to); if (s) add('staff', '인계', `${s.name}에게 인계한 기록 쓰기`, '', Object.assign(rec('assign', '직원 변경'), { u: 'soon' })); });
        const talk = N.talkAfter(c, notes, today); if (talk) add('case', '상담', '직원변경 상담 쓰기', talk.by, rec('consult', '직원변경 상담'));
        const plans = (((data.months || {})[ym] || {}).plans || []).filter((p) => p.clientId === c.id), late = plans.filter((p) => !p.done && p.date < today && !F.holdOn(c, p.date));
        if (late.length) add('record', '쓰기', `기록 없는 방문 ${late.length}건 쓰기`, late.map((p) => p.date).sort()[0], { tab: 'record' });
        if (!has('duty', `${ym}-01`, lastDay(ym)) && !N.freeOf(c, 'duty', `${ym}-01`, lastDay(ym), data)) add('record', '쓰기', `${Number(ym.slice(5))}월 업무수행일지 쓰기`, lastDay(ym), rec('duty'));
        if (opts.weekly && LTC.weekly) { const W = LTC.weekly;
          for (let w = W.weekOf(`${ym}-01`); w <= today; w = W.shift(w, 1)) { if (!W.targets([c], w, data).length) continue; const r = W.find(opts.weekly, c.id, w), sun = new Date(Date.parse(w + 'T00:00:00Z') + 6 * 86400000).toISOString().slice(0, 10); if (W.statusOf(r) === 'none') add('record', '쓰기', `${W.label(w)} 상태변화 쓰기`, sun, { week: w }); else if ((r.written || '') > out.record.last) out.record.last = r.written; } }
        const did = plans.filter((p) => p.done).map((p) => p.date).sort().pop() || ''; if (did > out.record.last) out.record.last = did;
        if (!has('consult', `${ym}-01`, lastDay(ym)) && !N.freeOf(c, 'consult', `${ym}-01`, lastDay(ym), data)) add('case', '쓰기', `${Number(ym.slice(5))}월 방문상담 쓰기`, lastDay(ym), rec('consult'));
      }
    }
    if (opts.copay && may('copay')) monthsOf(year).filter((m) => m <= ym).forEach((m) => { const b = opts.copay(m), x = b && b[c.id]; if (!x || (x.due <= 0 && x.paid <= 0)) return; if (x.paid >= x.due) out.pay.done = `${Number(m.slice(5))}월분`; else if (m < ym) out.pay.list.push({ v: '미납', text: `${Number(m.slice(5))}월분 본인부담금 ${LTC.fmt(x.due - x.paid)}원 받기`, by: lastDay(m), u: 'over', tab: 'pay' }); });
    const RANK = { over: 0, soon: 1, todo: 2 }, sort = (l) => l.sort((a, b) => RANK[a.u] - RANK[b.u] || (a.by || '9').localeCompare(b.by || '9'));
    WORK.forEach((w) => sort(out[w.id].list));
    return { stage, by: out, all: sort(WORK.flatMap((w) => out[w.id].list.map((x) => Object.assign(x, { g: w.id })))) };
  }
  /* 직원: 입사 준비 · 근무 중 · 휴직 중 · 퇴사, 그리고 묶음마다 마지막에 한 날과 남은 일. 모양은 workOf와 같다 */
  const staffStage = (s, today) => (s.leave && s.leave <= today ? '퇴사' : s.join && s.join > today ? '입사 준비' : LTC.leave && LTC.leave.pauseOn(s, today) ? '휴직 중' : '근무 중');
  const SWORK = [['docs', '입사 서류', 'consult'], ['edu', '교육', 'assess'], ['health', '건강검진', 'plan'], ['talk', '직원상담', 'case'], ['work', '근무 일정', 'record'], ['pay', '급여', 'copay']].map(([id, label, hue]) => ({ id, label, hue }));
  const isCarer = (s) => (s.job || 'caregiver') === 'caregiver', dayOn = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
  const quarters = (year) => [1, 2, 3, 4].map((q) => [`${year}-${p2(q * 3 - 2)}-01`, lastDay(`${year}-${p2(q * 3)}`), `${q}분기`]);
  // 분기 상담 대상: 요양보호사. 새 직원은 입사한 다음 분기부터, 퇴사한 분기는 확인하지 않는다
  const talkDue = (s, qt, today) => isCarer(s) && qt[0] <= today && !(s.join && s.join >= qt[0]) && !(s.leave && s.leave <= qt[1]) && !(LTC.leave && LTC.leave.pauseAll(s, qt[0], today < qt[1] ? today : qt[1])); // 분기 내내 휴직이면 뺀다
  // 시설장·사회복지사는 매년, 요양보호사는 출생연도에 따라 격년으로 확인한다.
  const bosuDue = (s, year, data) => (LTC.notes.annualBosu(s) || (isCarer(s) && /^\d{4}/.test(s.birth || '') && Number(s.birth.slice(0, 4)) % 2 === Number(year) % 2)) && !((data.bosu || {})[year] || {})[s.id] && !LTC.notes.freeStaff(s, '보수교육', `${year}-01-01`, `${year}-12-31`);
  // 노인인권교육 대상: 그해 12월에 입사한 직원은 그해 대상이 아니다. 다음 해부터 대상
  const rightsDue = (s, year) => String(s.join || '').slice(0, 7) !== `${year}-12`;
  function staffWork(s, data, opts) {
    const N = LTC.notes, D = LTC.docs, today = opts.today, year = today.slice(0, 4), ym = today.slice(0, 7), stage = staffStage(s, today), out = {}, ready = stage === '입사 준비', notes = (data.snotes || []).filter((r) => r.clientId === s.id);
    SWORK.forEach((w) => { out[w.id] = { last: '', list: [] }; });
    const add = (g, v, text, by, more) => !hid(more) && out[g].list.push(Object.assign({ v, text, by: by || '', u: urgent(by, today) }, more));
    const got = (type, from, to, kind) => notes.some((r) => r.type === type && r.date >= from && r.date <= to && (!kind || r.kind === kind)), lastOf = (type) => notes.filter((r) => r.type === type).map((r) => r.date).sort().pop() || '';
    const rec = (type, kind, id) => ({ n: { who: 'staff', pid: s.id, type, kind: kind || '', id: id || '' } }), Y = [`${year}-01-01`, `${year}-12-31`];
    const sheet = D.rows(s, 'staff', today, D.link(s, 'staff', data)).list;
    out.docs.last = sheet.filter((x) => x.doc).map((x) => x.doc.date || '').sort().pop() || ''; out.edu.last = lastOf('edu'); out.health.last = lastOf('health'); out.talk.last = lastOf('talk');
    if (stage !== '퇴사') {
      if (!s.join) add('docs', '넣기', '입사일 넣기', '', { tab: 'info', u: 'soon' });
      if (!s.birth) add('docs', '넣기', '태어난 달 넣기', '', { tab: 'info', u: 'soon' });
      sheet.filter((x) => x.state !== 'ok' && x.name !== '건강검진 결과서').forEach((x) => { const t = x.name.replace('개인정보 수집·이용 ', '개인정보 ');
        if (x.state === 'miss') add('docs', '넣기', `${t} 넣기`, ready ? s.join : '', { tab: 'docs' }); else if (x.state === 'sign') add('docs', '서명', `${t} 서명 받기`, '', { tab: 'docs', u: 'soon' }); else add('docs', '갱신', `${t} 새로 받기`, x.doc.until, { tab: 'docs' }); });
      sheet.forEach((x) => { const l = x.doc && !x.doc.memo && s.join > dayOn(today, -365) ? D.lateOf(s, x.doc) : ''; if (l) add('docs', '확인', `범죄경력 ${l}`, '', { tab: 'docs', u: 'soon' }); });
      // 건강검진: 해마다. 새로 온 직원은 근무 시작일까지 1년 안에 받은 결과가 있어야 한다
      const fresh = s.join && s.join.slice(0, 4) === year, seen = got('health', Y[0], Y[1]) || ((ready || fresh) && got('health', dayOn(s.join, -365), s.join));
      if (!seen) add('health', '쓰기', ready ? '건강검진 결과 넣기' : `${year}년 건강검진 쓰기`, ready ? s.join : Y[1], rec('health', ready ? '입사 전 건강검진' : ''));
      if (!ready) {
        if (fresh && !got('edu', s.join, Y[1], '신규직원 교육') && !(got('edu', s.join, Y[1], '운영규정') && got('edu', s.join, Y[1], '급여제공지침'))) add('edu', '쓰기', '신규직원 교육 쓰기', dayOn(s.join, 6), rec('edu', '신규직원 교육'));
        const H = halves(year).filter((h) => h[0] <= today && !(s.join && s.join > h[1]) && !N.freeStaff(s, 'edu', h[0], h[1]));
        ['노인인권', '인지프로그램'].forEach((k) => H.forEach((h) => { if (!got('edu', h[0], h[1], k) && (k !== '노인인권' || rightsDue(s, year))) add('edu', '쓰기', `${h[2]} ${k} 교육 쓰기`, h[1], rec('edu', k)); }));
        { const t = N.rightsTime(data.snotes, s.id, year); if (t.known && t.left && rightsDue(s, year) && H.every((h) => got('edu', h[0], h[1], '노인인권'))) add('edu', '쓰기', `노인인권교육 ${N.timeText(t.left)} 더 받기 (해마다 4시간)`, Y[1], rec('edu', '노인인권')); }
        ['운영규정', '급여제공지침'].forEach((k) => { if (!got('edu', Y[0], Y[1], k)) add('edu', '쓰기', `${k} 교육 쓰기`, Y[1], rec('edu', k)); });
        if (bosuDue(s, year, data) && !got('edu', Y[0], Y[1], '보수교육')) add('edu', '쓰기', '보수교육 이수 쓰기', Y[1], rec('edu', '보수교육'));
        const law = N.LAW_EDU.filter((k) => k !== '노인인권' && k !== '보수교육' && !got('edu', Y[0], Y[1], k)); if (law.length) add('edu', '쓰기', `법정 교육 ${law.length}과목 쓰기`, Y[1], { tab: 'edu' });
        quarters(year).forEach((q) => { if (talkDue(s, q, today) && !got('talk', q[0], q[1])) add('talk', '쓰기', `${q[2]} 직원상담 쓰기`, q[1], rec('talk')); });
        const plans = (((data.months || {})[ym] || {}).plans || []).filter((p) => p.staffId === s.id || p.staffId2 === s.id), late = plans.filter((p) => !p.done && p.date < today);
        if (LTC.leave) LTC.leave.recsOf(data, s.id).filter((r) => LTC.leave.lastOf(r) >= today).forEach((r) => { const l = LTC.leave.visitsOn(data, r); if (l.length) add('work', '정하기', `휴가 동안 방문 ${l.length}건 대신 갈 직원 정하기`, l.map((p) => p.date).sort()[0], rec('leave', '', r.id)); });
        if (LTC.leave) LTC.leave.pausesOf(s).filter((p) => !p.to || p.to >= today).forEach((p) => { const l = LTC.leave.pauseVisits(data, s, p); if (l.length) add('work', '정하기', `휴직 동안 방문 ${l.length}건 대신 갈 직원 정하기`, l.map((v) => v.date).sort()[0], { tab: 'work' });
          if (p.to && p.from <= today && LTC.leave.dayAfter(today, 14) >= p.to) add('work', '챙기기', '복직할 날의 근무일정 정하기', LTC.leave.dayAfter(p.to, 1), { tab: 'work' }); });
        if (late.length) add('work', '쓰기', `기록 없는 방문 ${late.length}건 쓰기`, late.map((p) => p.date).sort()[0], { tab: 'work' });
        out.work.last = plans.filter((p) => p.done).map((p) => p.date).sort().pop() || '';
      }
      const terms = Object.values(LTC.termsAt(s, ym)).filter((c) => Number(c.payType === 'visit' ? c.perVisit : c.payType === 'monthly' ? c.monthly : c.payType === 'hourly' ? c.hourly : c.hourly || c.monthly) > 0 && !LTC.isEnded(c, ym));
      if (!may('work')) out.pay.done = ''; else if (!terms.length) add('pay', '정하기', '급여계약 정하기', ready ? s.join : '', Object.assign({ tab: 'pay' }, ready ? {} : { u: 'soon' })); else out.pay.done = '정함';
      if (may('work') && stage === '휴직 중' && terms.some((c) => c.payType === 'monthly' && Number(c.monthly))) add('pay', '확인', '휴직 중인데 월급이 그대로인지 확인하기', '', { tab: 'pay', u: 'soon' });
    }
    if (LTC.orgDue && s.leave && s.leave <= today) { const p = LTC.orgDue.outPay(s, today); if (['over', 'soon', 'todo'].includes(p.u)) add('pay', '주기', p.t, p.by, { tab: 'base' }); }
    notes.filter((r) => r.type === 'talk' && r.clientId === s.id && (r.x || {}).need === '필요함' && !(r.x || {}).done).forEach((r) => add('talk', '조치', '직원상담 조치하기', dayOn(r.date, 30), rec('talk', '', r.id)));
    notes.filter((r) => r.type === 'grief' && String(r.action || '').trim() && (r.x || {}).done && !(r.x || {}).tell).forEach((r) => add('talk', '알림', '고충 처리 결과 알리기', '', Object.assign(rec('grief', '', r.id), { u: 'soon' })));
    notes.filter((r) => r.type === 'grief' && !String(r.action || '').trim()).forEach((r) => add('talk', '처리', '고충 처리 결과 쓰기', '', Object.assign(rec('grief', '', r.id), { u: 'soon' })));
    const RANK = { over: 0, soon: 1, todo: 2 }, sort = (l) => l.sort((a, b) => RANK[a.u] - RANK[b.u] || (a.by || '9').localeCompare(b.by || '9'));
    SWORK.forEach((w) => sort(out[w.id].list));
    return { stage, by: out, all: sort(SWORK.flatMap((w) => out[w.id].list.map((x) => Object.assign(x, { g: w.id })))) };
  }
  const tagOf = (t, today) => (t.tag ? t.tag : t.u === 'over' ? '기한 지남' : t.by ? ((n) => (n === 0 ? '오늘까지' : `${n}일 남음`))(dayNo(t.by) - dayNo(today)) : t.u === 'soon' ? '바로' : '다음 순서');

  const monthsOf = (year) => Array.from({ length: 12 }, (_, i) => `${year}-${p2(i + 1)}`);

  /* 한 묶음의 표: {cols: [{label}], rows: [{id, name, sub, cells}], count: [{done, target}]}
     opts: today, ym(보는 달), all(종결·퇴사 포함), weekly(주간 기록 목록), copay(ym → {수급자 id: {due, paid}} 또는 null) */
  function build(id, data, opts) {
    const today = opts.today, ym = opts.ym, year = ym.slice(0, 4), F = LTC.clientFlow, SF = LTC.staffFlow;
    const staffName = (sid) => ((data.staff || []).find((s) => s.id === sid) || {}).name || '';
    const who = GROUPS.find((g) => g.id === id).who;
    // 조회 연도 기준: 그 해에 이용한 수급자·근무한 직원만 (그 해 방문 실적이 있으면 날짜가 비어 있어도 넣는다)
    const Ya = `${year}-01-01`, Yb = `${year}-12-31`, seen = {}, flowDate = (c, k) => { const r = (c.flow || {})[k]; return r && r.date ? r.date : ''; }, nowYear = year >= String(today).slice(0, 4);
    if (opts.byYear) monthsOf(year).forEach((m) => (((data.months || {})[m] || {}).visits || []).forEach((v) => { seen[v.clientId] = 1; seen[v.staffId] = 1; if (v.staffId2) seen[v.staffId2] = 1; }));
    const inYear = who === 'clients'
      ? (c) => { const s = flowDate(c, 'service') || flowDate(c, 'contract'), e = flowDate(c, 'end'); return !!seen[c.id] || (!(e && e < Ya) && (s ? s <= Yb : nowYear)); }
      : (s) => !!seen[s.id] || (!(s.leave && s.leave < Ya) && (s.join ? s.join <= Yb : nowYear));
    const people = (who === 'clients' ? data.clients : data.staff).filter((p) => (!opts.named || String(p.name || '').trim()) && (opts.all || (opts.byYear ? inYear(p) : !(who === 'clients' ? F.ended(p) : p.leave)))).slice().sort((a, b) => a.name.localeCompare(b.name, 'ko'));
    let cols = [], cellsOf = () => [];
    if (id === 'c-basic') {
      cols = ['인정번호', '등급', '본인부담', '생년월일', '인정 만료', '이용 시작', '연락처', '보호자', '기본 일정'];
      cellsOf = (c) => {
        const left = F.daysTo(F.endOfCert(c), today), f = c.flow || {}, from = (f.service || {}).date || (f.contract || {}).date || '';
        return [c.no ? cell(c.no, 'ok') : c.tail ? cell(`끝 ${c.tail}`, 'warn', '전체 번호 없음') : cell('미입력', 'miss'),
          has(c.grade, c.grade && ((LTC.GRADES.find((g) => g.id === c.grade) || {}).label || c.grade)), has(c.copay, c.copay && ((LTC.COPAY[c.copay] || {}).label || c.copay).split(' · ')[0]), has(c.birth),
          left === null ? cell('미입력', 'miss') : left < 0 ? cell(md(c.certTo), 'err', `${-left}일 지남`) : left <= F.RENEW_DAYS ? cell(md(c.certTo), 'warn', `${left}일 남음`) : cell(md(c.certTo), 'ok'),
          has(from, md(from)), has(c.tel), c.guardian ? cell(c.guardian, c.guardianTel ? 'ok' : 'warn', c.guardianTel ? c.guardianRel || '' : '연락처 없음') : cell('미입력', 'miss'), (c.routine || []).length ? cell(`${c.routine.length}건`, 'ok') : cell('미입력', 'miss')];
      };
    } else if (id === 'c-flow') { cols = F.STAGES.map((s) => s.label); cellsOf = (c) => flowCells(F.states(c, today), 'end'); }
    else if (id === 's-flow') { cols = SF.STAGES.map((s) => s.label); cellsOf = (s) => flowCells(SF.states(s, today), 'leave'); }
    else if (id === 'c-docs' || id === 's-docs') { const type = id === 'c-docs' ? 'client' : 'staff'; cols = LTC.docs.BASE[type].map(([name]) => name).concat('그 밖'); cellsOf = (p) => docCells(p, type, today, data);
      if (type === 'staff') { cols.splice(-1, 0, '신규직원 교육'); cellsOf = (p) => { const cells = docCells(p, type, today, data), l = (data.snotes || []).filter((r) => r.clientId === p.id && r.type === 'edu' && r.kind === '신규직원 교육').sort((a, b) => b.date.localeCompare(a.date)), by = p.join ? dayOn(p.join, 6) : '', now = p.join && p.join.slice(0, 4) === today.slice(0, 4) && p.join <= today;
        cells.splice(-1, 0, Object.assign(l.length ? cell(md(l[0].date), 'ok') : now ? Object.assign(cell('미작성', 'miss'), { by }) : NA(), l.length || now ? { n: { who: 'staff', pid: p.id, type: 'edu', kind: '신규직원 교육', id: l.length ? l[0].id : '' } } : {})); return cells; }; } }
    else if (id === 'c-weekly') {
      const W = LTC.weekly, first = `${ym}-01`, last = `${ym}-31`, weeks = [];
      for (let w = W.weekOf(first); w <= last; w = W.shift(w, 1)) weeks.push(w);
      cols = weeks.map((w) => W.label(w).replace(/월 /g, '.').replace(/일/g, '').replace(' ~ ', '~'));
      cellsOf = (c) => weeks.map((w) => {
        if (!W.targets([c], w, data).length) return NA('대상 아님');
        const r = W.find(opts.weekly || [], c.id, w), st = W.statusOf(r);
        return st === 'none' ? cell('미작성', 'miss') : cell(md(r.written || r.at) || '작성', 'ok', [staffName(r.staffId), st === 'in' ? '확인 전' : ''].filter(Boolean).join(' · '));
      });
    } else if (id === 'c-visit') {
      cols = monthsOf(year).map((m) => `${Number(m.slice(5))}월`);
      cellsOf = (c) => monthsOf(year).map((m) => {
        const list = (((data.months || {})[m] || {}).plans || []).filter((p) => p.clientId === c.id), done = list.filter((p) => p.done).length, past = list.filter((p) => p.date < today).length;
        const mo = (x) => Object.assign(x, { mo: m });
        if (!list.length) { const s0 = ((((data.arch || {}).visits || {})[m] || {}).sum || {})[c.id]; return mo(s0 ? cell(`${s0[1]}/${s0[0]}`, s0[1] >= s0[0] ? 'ok' : 'miss', s0[1] < s0[0] ? `${s0[0] - s0[1]}건 미기록` : '') : NA()); }
        return mo(done >= past ? cell(`${done}/${list.length}`, 'ok', done < list.length ? '예정 남음' : '') : cell(`${done}/${list.length}`, 'miss', `${past - done}건 미기록`));
      });
    } else if (id === 'c-copay') {
      cols = monthsOf(year).map((m) => `${Number(m.slice(5))}월`);
      const boxes = monthsOf(year).map((m) => opts.copay(m));
      cellsOf = (c) => boxes.map((b) => {
        const x = b && b[c.id];
        if (!x || (x.due <= 0 && x.paid <= 0)) return NA();
        return x.paid >= x.due ? cell('완납', 'ok') : x.paid > 0 ? cell('일부', 'warn', `미납 ${LTC.fmt(x.due - x.paid)}`) : cell('미납', 'miss', LTC.fmt(x.due));
      });
    } else if (id === 'c-assess' || id === 'c-consult' || id === 'c-guide' || id === 'c-duty') {
      const N = LTC.notes, notes = data.notes || [], startOf = (c) => { const f = c.flow || {}; return (f.service || {}).date || (f.contract || {}).date || ''; }, endOf = (c) => ((c.flow || {}).end || {}).date || '';
      // 그 기간(from~to)에 이용 중이었고 이미 시작된 기간인가
      const due = (c, from, to) => from <= today && !(startOf(c) && startOf(c) > to) && !(endOf(c) && endOf(c) < from);
      const pick = (c, type, from, to, kind) => { const l = N.mine(notes, c.id).filter((r) => r.type === type && (LTC.cogForm ? LTC.cogForm.inside(r, from, to) : r.date >= from && r.date <= to) && (!kind || r.kind === kind)).sort((a, b) => b.date.localeCompare(a.date)); l.n = { who: 'client', pid: c.id, type, kind: kind || '' }; return l; };
      const tag = (x, list) => (x.k === 'na' ? x : Object.assign(x, { n: Object.assign({ id: list.length ? list[0].id : '' }, list.n) })), on = (x, from, to) => { if (x.n && !x.n.id && from.length === 10 && from.slice(0, 7) === to.slice(0, 7)) x.n.span = [from, to]; return x; };
      const show = (c, list, from, to) => on(tag(list.length ? cell(md(list[0].date), 'ok', [list[0].type === 'consult' || list[0].type === 'guide' || list[0].type === 'duty' ? '' : N.summaryOf(list[0]), list.length > 1 ? `외 ${list.length - 1}건` : ''].filter(Boolean).join(' · ')) : due(c, from, to) && freeOf(c, list.n.type, from, to, data) ? skip(freeOf(c, list.n.type, from, to, data), Object.assign({ id: '' }, list.n)) : due(c, from, to) ? Object.assign(cell('미작성', 'miss', list.n.type === 'duty' && N.lastDuty(c, from, to) ? '못 갔으면 사유만' : ''), { by: to.length === 10 ? (to.slice(5) > '12-31' || Number(to.slice(8)) > 28 ? lastDay(to.slice(0, 7)) : to) : '' }) : NA(outOf(c, from, to)), list), from, to);
      // 점수 서식은 점수를 크게, 쓴 사람과 날짜를 작게
      const seen = {}, turn = (r) => { const c = data.clients.find((x) => x.id === r.clientId), l = seen[r.clientId] || (seen[r.clientId] = N.roundsOf(c, notes, year)), g = l.find((x) => x.recs.includes(r)); return g && g.no > 1 ? ` · ${g.no}회차` : ''; };
      const big = (x, list) => { const r = list[0]; return r && x.k !== 'na' ? Object.assign(x, { m: r.score !== undefined ? `${r.score}점` : r.type === 'cog' && r.result ? r.result : '작성 완료', b: r.result === '고위험' || r.result === '치매진단' ? r.result : '', s2: `${staffName(r.staffId)} ${Number(r.date.slice(5, 7))}.${r.date.slice(8)}${turn(r)}`.trim(), risk: r.result || '' }) : x; };
      if (id === 'c-assess') {
        const H = [[`${year}-01-01`, `${year}-06-30`, '상반기'], [`${year}-07-01`, `${year}-12-31`, '하반기']];
        cols = ['fall', 'sore', 'cog'].flatMap((t) => H.map((h) => `${N.TYPES[t].label} ${h[2]}`)).concat('욕구사정 (연 1회)');
        const one = (c, t, from, to) => { const l = pick(c, t, from, to); return big(show(c, l, from, to), l); };
        cellsOf = (c) => ['fall', 'sore', 'cog'].flatMap((t) => H.map(([from, to]) => one(c, t, from, to))).concat(one(c, 'need', `${year}-01-01`, `${year}-12-31`));
      } else if (id === 'c-duty') {
        cols = monthsOf(year).map((m) => `${Number(m.slice(5))}월`);
        cellsOf = (c) => monthsOf(year).map((m) => show(c, pick(c, 'duty', `${m}-01`, `${m}-31`), `${m}-01`, `${m}-31`));
      } else if (id === 'c-consult') {
        cols = monthsOf(year).map((m) => `${Number(m.slice(5))}월`).concat('급여반영');
        cellsOf = (c) => monthsOf(year).map((m) => show(c, pick(c, 'consult', `${m}-01`, `${m}-31`), `${m}-01`, `${m}-31`)).concat((() => { const l = pick(c, 'consult', `${year}-01-01`, `${year}-12-31`).filter((r) => r.action); return l.length ? cell(`${l.length}건`, 'ok') : due(c, `${year}-01-01`, `${year}-12-31`) ? (freeOf(c, 'act', `${year}-01-01`, `${year}-12-31`) ? skip(freeOf(c, 'act', `${year}-01-01`, `${year}-12-31`)) : cell('미반영', 'miss')) : NA(); })());
      } else {
        cols = ['수급자 안전관리 자료 (8가지)', `직원인권 보호지침 (${year}년)`, '급여제공범위 안내'];
        cellsOf = (c) => [show(c, pick(c, 'guide', '0000', '9999', N.TYPES.guide.kinds[0]), '0000', '9999'), show(c, pick(c, 'guide', `${year}-01-01`, `${year}-12-31`, N.TYPES.guide.kinds[1]), `${year}-01-01`, `${year}-12-31`), ((l) => (l.length ? show(c, l, '0000', '9999') : due(c, '0000', today) ? Object.assign(cell('안내 전', 'soon'), { n: { who: 'client', pid: c.id, type: 'guide', kind: N.TYPES.guide.kinds[2], id: '' } }) : NA()))(pick(c, 'guide', '0000', '9999', N.TYPES.guide.kinds[2]))];
      }
    } else if (id === 'c-home') {
      cols = WORK.map((w) => w.label);
      cellsOf = (c) => { const w = workOf(c, data, opts), cells = WORK.map((g) => { const x = w.by[g.id], t = x.list[0];
        const go = (o) => (o.n ? { n: o.n } : { tab: o.tab || '', week: o.week || '' });
        if (t) return Object.assign(cell(t.v, t.u === 'over' ? 'err' : t.u === 'soon' ? 'warn' : 'miss', x.list.length > 1 ? `${x.list.length}가지` : ''), { d: false, u: t.u }, go(t));
        return x.done ? Object.assign(cell(x.done, 'ok'), { tab: 'pay' }) : x.last ? Object.assign(cell(md(x.last), 'ok'), { tab: g.id }) : NA(); });
        cells.work = w; return cells; };
    } else if (id === 'c-plan' || id === 'c-review' || id === 'c-case' || id === 'c-end') {
      const Y = [`${year}-01-01`, `${year}-12-31`], startOf = (c) => ((c.flow || {}).service || {}).date || ((c.flow || {}).contract || {}).date || '', notes = data.notes || [], N0 = LTC.notes;
      const pick = (c, type, from, to, kind) => N0.mine(notes, c.id).filter((r) => r.type === type && r.date >= from && r.date <= to && (!kind || r.kind === kind)).sort((a, b) => b.date.localeCompare(a.date));
      const to = (x, c, type, r, kind) => Object.assign(x, { n: { who: 'client', pid: c.id, type, kind: kind || '', id: r ? r.id : '' } }), miss = (t, by) => Object.assign(cell(t, 'miss'), { by: by || '' });
      const live = (c, from, till) => from <= today && !(startOf(c) && startOf(c) > till) && !(F.ended(c) && c.flow.end.date < from), who2 = (r) => `${staffName(r.staffId)} ${Number(r.date.slice(5, 7))}.${r.date.slice(8)}`.trim();
      if (id === 'c-plan') {
        const kinds = LTC.notes.TYPES.plan.kinds, uses = (c, k) => k !== '방문목욕' || pick(c, 'plan', '0000', '9999', k).length || (c.routine || []).some((r) => r.service === 'bath') || Object.values(data.months || {}).some((m) => (m.visits || []).some((v) => v.clientId === c.id && v.service === 'bath'));
        cols = kinds.map((k) => `계획서 (${k})`).concat('적용기간', '설명', '서명', '요양보호사 숙지', '공단 통보');
        cellsOf = (c) => { const l = pick(c, 'plan', Y[0], Y[1]), r = l[0], on = live(c, Y[0], Y[1]), each = kinds.map((k) => l.find((p) => p.kind === k)).filter(Boolean), A = LTC.agree, said = (x) => { const a = A.get(x); return a ? a.told || a.call || '' : ''; }, nq = each.find((x) => !said(x)), crew = (x) => ((x.ag || {}).crew || []).filter((w) => w.know), ns = each.find((x) => !x.told), nt = each.find((x) => !x.sent), tag = (x) => (each.length > 1 ? ` (${x.kind.replace('방문', '')})` : '');
          return kinds.map((k) => { const x = l.find((p) => p.kind === k); return x ? to(cell(md(x.date), 'ok', staffName(x.staffId)), c, 'plan', x) : on && uses(c, k) && freeOf(c, 'plan', Y[0], Y[1]) ? to(skip(freeOf(c, 'plan', Y[0], Y[1])), c, 'plan', null, k) : on && uses(c, k) ? to(miss('미작성', Y[1]), c, 'plan', null, k) : NA(); })
            .concat(r && r.to ? to(cell(r.to, 'ok'), c, 'plan', r) : NA(), !r ? NA() : nq ? to(miss(`설명${tag(nq)}`), c, 'plan', nq) : to(cell(md(said(r)), 'ok', (A.get(r) || {}).how === '비대면' ? '전화' : ''), c, 'plan', r), !r ? NA() : ns ? (said(ns) ? to(miss(`${A.next(ns)}${tag(ns)}`), c, 'plan', ns) : NA('설명 뒤')) : to(cell(md(r.told), 'ok'), c, 'plan', r), !r ? NA() : crew(r).length ? to(cell(md(crew(r).map((w) => w.know).sort().pop()), 'ok', `${crew(r).length}명`), c, 'plan', r) : to(cell('확인 전', 'soon'), c, 'plan', r), !r ? NA() : !nt ? to(cell(md(r.sent), 'ok'), c, 'plan', r) : nt.told ? to(miss(`통보${tag(nt)}`), c, 'plan', nt) : NA('서명 뒤')); };
      } else if (id === 'c-review') {
        cols = halves(year).map((h) => `결과평가 ${h[2]}`).concat('계획 다시 쓰기', '인정 유효기간');
        // 결과평가 뒤 30일 안에 계획을 다시 쓴다. 방문요양에서 변화가 없으면 총평의 판단근거를 확인하게 한다
        const again = (c) => { const L = pick(c, 'review', Y[0], Y[1]).sort((a, b) => a.date.localeCompare(b.date)), due = (r) => new Date(Date.parse(r.date + 'T00:00:00Z') + 30 * 86400000).toISOString().slice(0, 10), after = (r) => notes.find((x) => x.clientId === c.id && x.type === 'plan' && x.date >= r.date && x.date <= due(r)); if (!L.length) return NA();
          const bad = L.find((r) => !after(r) && !(N0.calm(r) === 'ok' && due(r) < today)), r = bad || L[L.length - 1], still = N0.calm(r); if (!bad) { const x = after(r); return x ? to(cell(md(x.date), 'ok', '다시 씀'), c, 'plan', x) : to(cell('유지', 'ok', '판단근거 있음'), c, 'review', r); }
          return still === 'ok' ? to(Object.assign(cell('판단근거 확인', 'miss', '다시 쓰지 않아도 인정됨'), { u: 'soon' }), c, 'review', r) : still ? to(Object.assign(cell('판단근거 적기', 'miss', '변화 없음: 총평에 적으면 인정됨'), { by: due(r) }), c, 'review', r) : to(Object.assign(miss('다시 쓰기', due(r))), c, 'plan'); };
        cellsOf = (c) => { const left = F.daysTo(F.endOfCert(c), today);
          return halves(year).map((h) => { const l = pick(c, 'review', h[0], h[1]), r = l[0]; return r ? to(Object.assign(cell(md(r.date), 'ok', staffName(r.staffId)), { m: '작성 완료', s2: who2(r) }), c, 'review', r) : live(c, h[0], h[1]) ? (freeOf(c, 'review', h[0], h[1]) ? to(skip(freeOf(c, 'review', h[0], h[1])), c, 'review') : to(miss('미작성', h[1]), c, 'review')) : NA(outOf(c, h[0], h[1])); })
            .concat(again(c), Object.assign(left === null ? cell('미입력', 'miss') : left < 0 ? cell(md(c.certTo), 'err', `${-left}일 지남`) : left <= F.RENEW_DAYS ? cell(md(c.certTo), 'warn', `${left}일 남음`) : cell(md(c.certTo), 'ok'), { tab: 'info' })); };
      } else if (id === 'c-case') {
        const meets = (data.meetings || []).filter((m) => m.kind === 'case' && m.date >= Y[0] && m.date <= Y[1]);
        cols = ['담당 요양보호사', '직원 배정·인계', '직원변경 상담', '사례관리 회의', '급여제공 반영', '회의 평가'];
        cellsOf = (c) => { const info = F.svcInfo(c.id, data.months, ym), ids = info ? Array.from(new Set(info.items.flatMap((x) => x.staffIds))) : [], l = pick(c, 'consult', Y[0], Y[1], '직원변경 상담'), m = meets.filter((x) => x.clientId === c.id).sort((a, b) => b.date.localeCompare(a.date))[0], meet = (x) => Object.assign(x, { page: 'meetings' });
          return [ids.length ? Object.assign(cell(ids.map(staffName).filter(Boolean).join(', '), 'ok'), { tab: 'staff' }) : NA(),
            ((a, mv) => (mv.length && !F.ended(c) ? to(Object.assign(cell('인계 쓰기', 'miss', staffName(mv[0].to)), { u: 'soon' }), c, 'assign', null, '직원 변경') : a ? to(cell(a.date.slice(0, 4) === year ? md(a.date) : md(a.date), 'ok', staffName((a.x || {}).to)), c, 'assign', a) : to(NA('–'), c, 'assign')))(pick(c, 'assign', '0000', Y[1])[0], year === today.slice(0, 4) ? N0.moved(c, data, today) : []),
            ((t) => (t && !l.some((r) => r.date >= t.start) && !F.ended(c) ? to(miss('미작성', t.by), c, 'consult', null, '직원변경 상담') : null))(year === today.slice(0, 4) ? N0.talkAfter(c, notes, today) : null) || (l.length ? to(cell(md(l[0].date), 'ok', l.length > 1 ? `${l.length}건` : staffName(l[0].staffId)), c, 'consult', l[0]) : to(NA('–'), c, 'consult', null, '직원변경 상담')),
            m ? meet(cell(md(m.date), 'ok', staffName(m.by))) : meet(NA()), m ? meet(m.apply ? cell(m.applyOn ? md(m.applyOn) : '반영함', 'ok') : miss('미작성')) : NA(), m ? meet(m.review ? cell(m.reviewOn ? md(m.reviewOn) : '평가함', 'ok', m.solved || '') : miss('미작성')) : NA()]; };
      } else {
        cols = ['이용한 기간', '종결 사유', '종결 신청·안내', '연계기록지', '정산·서류 확인', '남은 본인부담금', '마지막 결과평가'];
        cellsOf = (c) => { const e = (c.flow || {}).end || {}, from = startOf(c), r = pick(c, 'review', '0000', '9999')[0]; let owe = 0; if (opts.copay && may('copay')) monthsOf(year).concat(monthsOf(String(Number(year) - 1))).forEach((m) => { const x = (opts.copay(m) || {})[c.id]; if (x && x.due > x.paid) owe += x.due - x.paid; });
          const info = (x, tab) => Object.assign(x, { tab }); const K = N0.closing(c, notes), doc = (r, k, show) => (r ? to(cell(md(r.date), 'ok', show || staffName(r.staffId)), c, k, r) : to(Object.assign(miss('미작성'), K.close ? { u: 'soon' } : {}), c, k)); return [info(from ? cell(`${md(from)} ~ ${md(e.date)}`, 'ok') : miss('미입력'), 'end'), K.close ? to(cell(K.why || K.close.kind, 'ok'), c, 'close', K.close) : e.memo ? info(cell(e.memo, 'ok'), 'end') : to(miss('미입력'), c, 'close'),
            doc(K.close, 'close', K.close ? K.close.kind : ''), K.transfer || K.need === 'yes' ? doc(K.transfer, 'transfer', K.transfer ? (K.transfer.x || {}).org : '') : to(NA(K.need === 'no' ? '해당 없음' : '–'), c, 'transfer'), doc(K.settle, 'settle', K.settle ? (K.settle.x || {}).pay : ''), info(owe ? cell(`${LTC.fmt(owe)}원`, 'err') : cell('없음', 'ok'), 'pay'), r ? to(cell(md(r.date), 'ok'), c, 'review', r) : N0.noReview(c) ? to(skip('급여기간이 짧음'), c, 'review') : to(miss('미작성'), c, 'review')]; };
      }
    } else if (id === 's-notes' || id === 's-edu' || id === 's-edu2') {
      const N = LTC.notes, notes = data.snotes || [], Y1 = `${year}-01-01`, Y2 = `${year}-12-31`;
      const due = (s) => Y1 <= today && !(s.join && s.join > Y2) && !(s.leave && s.leave < Y1);
      const pick = (s, type, kind, anytime) => { const l = notes.filter((r) => r.clientId === s.id && r.type === type && (!kind || r.kind === kind) && (anytime || (r.date >= Y1 && r.date <= Y2))).sort((a, b) => b.date.localeCompare(a.date)); l.n = { who: 'staff', pid: s.id, type, kind: kind || '' }; return l; };
      const tag = (x, l) => (x.k === 'na' ? x : Object.assign(x, { n: Object.assign({ id: l.length ? l[0].id : '' }, l.n) }));
      const show = (s, l, sub) => tag(l.length ? cell(md(l[0].date), l[0].result === '유소견' || l[0].result === '재검' ? 'warn' : 'ok', sub ? sub(l[0]) : '') : due(s) && N.freeStaff(s, l.n.kind || l.n.type, Y1, Y2) ? skip(N.freeStaff(s, l.n.kind || l.n.type, Y1, Y2), Object.assign({ id: '' }, l.n)) : due(s) ? Object.assign(cell('미작성', 'miss'), { by: Y2 }) : NA(N.outStaff(s, Y1, Y2)), l);
      const EDU = id === 's-edu2' ? N.EVAL_EDU : N.LAW_EDU;
      const gone = (s) => id === 's-edu' && s.leave && s.leave <= Y2;   // 법정 의무교육은 그 해 말일에 근무 중인 직원만 대상
      cols = id !== 's-notes' ? EDU : ['자격증', `건강검진 (${year}년)`, '직원 상담'];
      const exempt = (data.bosu || {})[year] || {};
      cellsOf = id !== 's-notes' ? (s) => EDU.map((k) => { if (gone(s)) return cell('해당 없음', 'na', `(퇴사: ${s.leave.slice(2).replace(/-/g, '.')})`); const l = pick(s, 'edu', k); if (k === '보수교육' && !LTC.notes.annualBosu(s) && !l.length && /^\d{4}/.test(s.birth || '') && Number(s.birth.slice(0, 4)) % 2 !== Number(year) % 2) return cell('대상 아님', 'na', Number(year) % 2 ? '짝수년생' : '홀수년생');   // 시설장·사회복지사는 출생연도와 관계없음
        if (k === '노인인권' && !l.length && !rightsDue(s, year)) return cell('대상 아님', 'na', '12월 입사');
        return k === '보수교육' && !l.length && exempt[s.id] && due(s) ? tag(cell('면제 가능', 'ok'), l) : k === '노인인권' && l.length ? ((t) => tag(cell(md(l[0].date), t.known && t.left ? 'warn' : 'ok', t.known ? `${N.timeText(t.min)}${t.left ? ' / 4시간' : ''}` : '시간 적기'), l))(N.rightsTime(notes, s.id, year)) : show(s, l); }) : (s) => [((l) => tag(l.length ? cell(l[0].kind, 'ok', l.length > 1 ? `외 ${l.length - 1}건` : '') : cell('미입력', 'miss'), l))(pick(s, 'cert', '', true)), show(s, pick(s, 'health'), (r) => r.result)]
        .concat(show(s, pick(s, 'talk')));
    } else if (id === 's-home') {
      const G = SWORK.filter((g) => g.id !== 'pay');
      cols = ['입사일'].concat(G.map((w) => (w.id === 'work' ? `${Number(today.slice(5, 7))}월 근무` : w.label)), '급여계약');
      cellsOf = (s) => { const w = staffWork(s, data, opts), tab = (g) => (g === 'health' ? 'edu' : g), mon = today.slice(0, 7), plans = (((data.months || {})[mon] || {}).plans || []).filter((p) => p.staffId === s.id || p.staffId2 === s.id), info = F.staffInfo(s.id, data.months, mon);
        const one = (g) => { const x = w.by[g], t = x.list[0];
          if (t) return Object.assign(cell(t.v, t.u === 'over' ? 'err' : t.u === 'soon' ? 'warn' : 'miss', x.list.length > 1 ? `${x.list.length}가지` : ''), { d: false, u: t.u }, t.n && x.list.length === 1 ? { n: t.n } : { tab: t.tab || tab(g) });
          if (g === 'work') return plans.length ? Object.assign(cell(`${plans.length}회`, 'ok'), { tab: g }) : info && info.ym === mon ? Object.assign(cell(`${LTC.fmt(info.items.reduce((a, i) => a + i.count, 0))}회`, 'ok'), { tab: g }) : Object.assign(NA(), { tab: g });
          if (g === 'talk' && !x.last && w.stage !== '퇴사') return isCarer(s) ? NA('다음 분기부터') : NA('대상 아님');
          return x.done ? Object.assign(cell(x.done, 'ok'), { tab: tab(g) }) : x.last ? Object.assign(cell(md(x.last), 'ok'), { tab: tab(g) }) : NA(); };
        const cells = [Object.assign(s.join ? cell(md(s.join), 'ok') : Object.assign(cell('미입력', 'miss'), { u: 'soon' }), { tab: 'info' })].concat(G.map((g) => one(g.id)), one('pay')); cells.work = w; return cells; };
    } else if (id === 's-health' || id === 's-talk' || id === 's-griev' || id === 's-out') {
      const notes = data.snotes || [], pick = (s, type, from, to) => notes.filter((r) => r.clientId === s.id && r.type === type && r.date >= from && r.date <= to).sort((a, b) => b.date.localeCompare(a.date));
      const to = (x, s, type, r, kind) => Object.assign(x, { n: { who: 'staff', pid: s.id, type, kind: kind || '', id: r ? r.id : '' } }), miss = (by) => Object.assign(cell('미작성', 'miss'), { by }), Y = [`${year}-01-01`, `${year}-12-31`];
      if (id === 's-health') { const ys = [0, 1, 2].map((n) => String(Number(year) - n));
        cols = ys.map((y) => `${y}년`);
        cellsOf = (s) => ys.map((y) => { const a = `${y}-01-01`, b = `${y}-12-31`, r = pick(s, 'health', a, b)[0], pre = !r && s.join && s.join.slice(0, 4) === y ? pick(s, 'health', dayOn(s.join, -365), s.join)[0] : null;
          if (r || pre) { const x = r || pre; return to(cell(md(x.date), x.result === '유소견' || x.result === '재검' ? 'warn' : 'ok', [x.kind === '일반 건강검진' ? '' : x.kind, x.result === '정상' ? '' : x.result].filter(Boolean).join(' · ')), s, 'health', x); }
          return a <= today && !(s.join && s.join > b && s.join > today) && !(s.join && s.join.slice(0, 4) > y) && !(s.leave && s.leave < a) ? (LTC.notes.freeStaff(s, 'health', a, b) ? to(skip(LTC.notes.freeStaff(s, 'health', a, b)), s, 'health') : to(miss(s.join && s.join > today ? s.join : b), s, 'health')) : NA(LTC.notes.outStaff(s, a, b)); });
      } else if (id === 's-talk') { const Q = quarters(year), span = (x, q) => { x.n.span = [q[0], q[1]]; return x; };
        cols = Q.map((q) => q[2]).concat('조치', '기관운영 반영');
        cellsOf = (s) => Q.map((q) => { const l = pick(s, 'talk', q[0], q[1]); return l.length ? to(cell(md(l[0].date), 'ok', [l[0].method, l.length > 1 ? `${l.length}회` : ''].filter(Boolean).join(' · ')), s, 'talk', l[0]) : talkDue(s, q, today) ? span(to(miss(q[1]), s, 'talk'), q) : !isCarer(s) ? NA('대상 아님') : q[0] <= today && LTC.notes.freeStaff(s, 'talk', q[0], q[1]) ? span(to(skip(LTC.notes.freeStaff(s, 'talk', q[0], q[1])), s, 'talk'), q) : NA(LTC.notes.outStaff(s, q[0], q[1])); })
          .concat((() => { const l = pick(s, 'talk', Y[0], Y[1]), x = (r) => r.x || {}, a = l.filter((r) => String(r.action || '').trim() || x(r).done), w = l.filter((r) => x(r).need === '필요함' && !x(r).done).pop(), p = l.find((r) => x(r).apply || x(r).on), d = a.find((r) => x(r).done); return [w ? to(Object.assign(cell('조치하기', 'miss'), { by: dayOn(w.date, 30) }), s, 'talk', w) : a.length ? to(d ? cell(md(x(d).done), 'ok', a.length > 1 ? `${a.length}건` : '') : cell(`${a.length}건`, 'ok'), s, 'talk', d || a[0]) : NA(), p ? to(cell(x(p).on ? md(x(p).on) : '반영함', 'ok'), s, 'talk', p) : d ? to(cell('반영 쓰기', 'soon'), s, 'talk', d) : NA()]; })());
      } else if (id === 's-griev') { cols = ['최근 접수', '고충 내용', '조치', '결과 알림', `${year}년 접수`];
        cellsOf = (s) => { const l = pick(s, 'grief', Y[0], Y[1]), r = l[0]; if (!r) return [to(NA('접수'), s, 'grief'), NA(), NA(), NA(), NA()];
          return [to(cell(md(r.date), 'ok'), s, 'grief', r), to(cell(String(r.text || '').slice(0, 24) || '–', 'ok'), s, 'grief', r), LTC.notes.griefLeft(r).length ? to(Object.assign(cell(LTC.notes.griefLeft(r)[0], 'miss'), { u: 'soon' }), s, 'grief', r) : String(r.action || '').trim() ? to(cell((r.x || {}).done ? md(r.x.done) : '처리함', 'ok'), s, 'grief', r) : to(Object.assign(cell('미작성', 'miss'), { u: 'soon' }), s, 'grief', r), (r.x || {}).tell ? to(cell(md(r.x.tell), 'ok', r.x.tellHow || ''), s, 'grief', r) : String(r.action || '').trim() ? to(cell('알린 날 쓰기', 'soon'), s, 'grief', r) : NA('조치 뒤'), cell(`${l.length}건`, 'ok')]; };
      } else { cols = ['입사일', '근속', '맡은 수급자', '이전 근무', '휴직', '퇴사 처리', '임금·퇴직금'];
        cellsOf = (s) => { const info = F.staffInfo(s.id, data.months, ym), n = info ? Array.from(new Set(info.items.map((i) => i.clientId))).length : 0, mon = s.join ? LTC.serviceMonths(s, s.leave ? s.leave.slice(0, 7) : ym) : 0, go = (x, tab) => Object.assign(x, { tab });
          return [go(has(s.join, md(s.join)), 'info'), s.join ? cell(mon >= 12 ? `${Math.floor(mon / 12)}년 ${mon % 12}개월` : `${Math.max(0, mon)}개월`, 'ok') : NA(), go(n && !s.leave ? cell(`${n}명`, 'ok') : NA(), 'base'), (s.past || []).length ? go(cell(`${s.past.length}번`, 'ok'), 'base') : NA(), (() => { const l = LTC.leave ? LTC.leave.pausesOf(s) : [], p = l.find((x) => !x.to || x.to >= today) || l[l.length - 1]; return go(p ? cell(`${md(p.from)} ~ ${p.to ? md(p.to) : ''}`, 'ok', p.why) : NA('휴직 처리'), 'pause'); })(), go(s.leave ? cell(md(s.leave), 'ok', '퇴사') : NA('퇴사 처리'), 'retire'),
            (() => { const p = LTC.orgDue ? LTC.orgDue.outPay(s, today) : { u: 'none' }, act = (x) => Object.assign(x, { act: 'outpay' }); return p.u === 'none' ? NA() : p.u === 'old' ? act(NA('지급일 적기')) : p.u === 'done' ? act(cell(md(p.t), 'ok', '지급')) : act(Object.assign(cell(p.t, 'miss', `${md(p.by)}까지`), { u: p.u })); })()]; }; }
    } else if (id === 's-leave') {
      const V = LTC.leave, at = year < today.slice(0, 4) ? `${year}-12-31` : today, days = (n) => `${LTC.fmt(n)}일`;
      cols = ['입사일', '발생', '사용', '남은 날', '없어지는 날', '사용 촉진', '최근 휴가'];
      cellsOf = (s) => { const L = V.of(s, data, at), r = L.last, off = L.why && !L.own, act = (x) => Object.assign(x, { act: 'grant' }), gone = !!s.leave && s.leave <= at, to = (x, rec) => Object.assign(x, { n: { who: 'staff', pid: s.id, type: 'leave', kind: '', id: rec ? rec.id : '' } });
        const n = r ? V.visitsOn(data, r).filter((p) => p.date >= today).length : 0, soon = !gone && !off && L.left > 0 && L.period && dayNo(L.period.to) - dayNo(at) <= 60;
        return [s.join ? cell(md(s.join), 'ok') : Object.assign(cell('미입력', 'miss'), { tab: 'info', u: 'soon' }), !L.period ? NA() : off ? act(cell('해당 없음', 'na', L.why)) : act(cell(days(L.grant), 'ok', L.own ? '직접 고침' : L.period.n ? `${L.period.n + 1}년째` : '1년 전')),
          off ? (L.used ? cell(days(L.used), 'ok') : NA()) : cell(days(L.used), 'ok'), off ? NA() : cell(days(L.left), L.left < 0 ? 'err' : 'ok'), off || !L.period ? NA() : cell(md(L.period.to), soon ? 'warn' : 'ok', soon ? `${days(L.left)} 남음` : ''),
          (() => { const P = LTC.orgDue ? LTC.orgDue.push(s, data, at) : null, go = (x) => Object.assign(x, { act: 'push' }); if (gone || !P) return NA(); return go(P.done ? cell(md(P.v.set || P.v.got), 'ok', P.v.set ? '날 정해 알림' : '쓸 날 받음') : P.u === 'late' ? NA('때 지남') : Object.assign(cell(P.step[0], P.step[0] === '답 기다리는 중' ? 'warn' : 'miss', `${md(P.step[1])}까지`), { u: P.u })); })(),
          r ? to(Object.assign(cell(md(r.date), n ? 'warn' : 'ok', n ? `방문 ${n}건 남음` : `${r.kind}${V.daysOf(r) > 1 ? ` ${days(V.daysOf(r))}` : ''}`), n ? { u: 'soon' } : {}), r) : gone ? NA() : to(NA('휴가 넣기'))]; };
    } else if (id === 's-basic') {
      cols = ['직종', '생년', '입사일', '근속', '휴대폰', '계좌', '사진', '서명', '퇴사일'];
      cellsOf = (s) => { const mon = s.join ? LTC.serviceMonths(s, ym) : 0;
        return [has(s.job, s.job && ((LTC.JOBS.find((j) => j.id === s.job) || {}).label || s.job).split(' · ')[0]), has(s.birth), has(s.join, md(s.join)), s.join ? cell(mon >= 12 ? `${Math.floor(mon / 12)}년 ${mon % 12}개월` : `${Math.max(0, mon)}개월`, 'ok') : NA(),
          has(s.slipPhone || s.phone), has(s.account, s.account && '있음'), s.photo ? cell('있음', 'ok') : NA('없음'), ((s.sgn || {}).s || {}).f ? cell('있음', 'ok') : s.leave ? NA('없음') : cell('없음', 'miss'), s.leave ? cell(md(s.leave), 'ok') : NA()]; };
    }
    const rows = (id === 'c-end' ? data.clients.filter((c) => F.ended(c) && (opts.all || c.flow.end.date.slice(0, 4) === year)).sort((a, b) => b.flow.end.date.localeCompare(a.flow.end.date)) : people).map((p) => ({ id: p.id, name: p.name, sub: who === 'clients' ? (F.ended(p) ? '종결' : '') : (p.leave ? '퇴사' : ''), cells: cellsOf(p) }));
    const HUE = { 'c-home': WORK.map((w) => w.hue), 'c-assess': Array(7).fill('assess'), 'c-plan': Array(7).fill('plan'), 'c-review': ['schedule', 'schedule', 'plan', 'consult'], 'c-case': ['schedule', 'schedule', 'case', 'case', 'case', 'case'], 'c-end': Array(7).fill('close'), 'c-docs': Array(7).fill('consult'), 'c-guide': Array(3).fill('consult'), 'c-consult': Array(13).fill('case'), 'c-visit': Array(12).fill('record'), 'c-weekly': Array(6).fill('record'), 'c-duty': Array(12).fill('record'), 'c-copay': Array(12).fill('copay'), 's-home': [''].concat(SWORK.map((w) => w.hue)), 's-docs': Array(7).fill('consult'), 's-edu': Array(12).fill('assess'), 's-edu2': Array(4).fill('assess'), 's-health': Array(3).fill('plan'), 's-talk': Array(6).fill('case'), 's-griev': Array(5).fill('case'), 's-leave': Array(7).fill('record'), 's-out': Array(7).fill('close') }[id] || [];
    const count = cols.map((_, i) => ({ done: rows.filter((r) => r.cells[i].d).length, target: rows.filter((r) => r.cells[i].k !== 'na').length }));
    return { cols: cols.map((label, i) => Object.assign({ label }, HUE[i] ? { hue: HUE[i] } : {})), rows, count };
  }
  // 빠진 것(안 함·기한 지남)이 있는 줄만
  const lacking = (row) => row.cells.some((c) => c.k === 'miss' || c.k === 'err');

  /* 달마다 수급자별 청구액과 입금액. 청구내역이 없는 달은 null. 한 번 센 달은 다시 세지 않는다 */
  function copayer(data) {
    const seen = {};
    return (ym) => {
      if (ym in seen) return seen[ym];
      const m = (data.months || {})[ym]; let out = null;
      if (m && ((m.visits || []).length || (m.stays || []).length)) {
        try {
          const box = m.copay || {}, pays = box.pays || [], fixed = box.fixed || {};
          out = {};
          LTC.computeMonth(data, ym).bills.forEach((b) => { const id = b.client.id, self = fixed[id] !== undefined ? fixed[id] : b.selfPay; out[id] = { due: Math.max(0, self - (b.fromPay || 0)), paid: pays.filter((p) => p.clientId === id).reduce((x, p) => x + p.amount, 0) - (box.backs || []).filter((p) => p.clientId === id).reduce((x, p) => x + p.amount, 0) }; });
        } catch (e) { out = null; }
      }
      return (seen[ym] = out);
    };
  }

  LTC.board = { GROUPS, WORK, SWORK, staffStage, staffWork, talkDue, bosuDue, rightsDue, quarters, halves, copayer, build, lacking, urgent, tagOf, stageOf, workOf };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
