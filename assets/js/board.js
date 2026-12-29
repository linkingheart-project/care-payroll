/* 통합 현황: 전체 수급자·직원을 줄로, 챙길 것을 칸으로 놓고 했는지 안 했는지를 한눈에 본다. 화면과 무관한 순수 함수만 둔다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  const GROUPS = [
    ['c-basic', 'clients', '기본·인정'], ['c-flow', 'clients', '진행 단계'], ['c-docs', 'clients', '서류'], ['c-assess', 'clients', '기초평가'], ['c-consult', 'clients', '상담일지'], ['c-duty', 'clients', '업무수행일지'], ['c-guide', 'clients', '안내사항'], ['c-weekly', 'clients', '주간 기록'], ['c-visit', 'clients', '일정·기록'], ['c-copay', 'clients', '본인부담금'],
    ['s-basic', 'staff', '기본·근무'], ['s-flow', 'staff', '진행 단계'], ['s-docs', 'staff', '서류'], ['s-edu', 'staff', '법정 교육'], ['s-edu2', 'staff', '평가 교육'], ['s-notes', 'staff', '자격·검진·상담'],
  ].map(([id, who, label]) => ({ id, who, label }));
  const p2 = (n) => String(n).padStart(2, '0');
  const md = (d) => (d ? `${d.slice(2, 4)}.${d.slice(5, 7)}.${d.slice(8, 10)}` : '');
  // k: ok(했음) · miss(안 함) · warn(기한 임박·일부) · err(기한 지남) · na(해당 없음). d: 한 것으로 셀지
  const cell = (t, k, s) => ({ t: String(t), k, s: s || '', d: k === 'ok' || k === 'warn' });
  const has = (v, show) => (v ? cell(show || v, 'ok') : cell('미입력', 'miss'));
  const NA = (t) => cell(t || '–', 'na');

  function flowCells(states, endId) {
    return states.map((s) => (s.date ? cell(md(s.date), s.state === 'due' ? 'warn' : 'ok', s.state === 'due' ? '다시 할 때' : '')
      : s.id === endId ? NA() : s.state === 'due' ? cell('할 때 됨', 'warn') : cell(s.state === 'now' ? '할 차례' : '미기록', 'miss')));
  }
  function docCells(person, type, today, data) {
    const D = LTC.docs, r = D.rows(person, type, today, D.link(person, type, data)), base = D.BASE[type].map(([name]) => name);
    const cells = base.map((name) => {
      if (r.skipped.includes(name)) return NA('해당 없음');
      const x = r.list.find((d) => d.name === name);
      if (!x || x.state === 'miss') return cell('없음', 'miss');
      const when = md(x.doc.date) || '갖춤';
      return x.state === 'over' ? cell('기한 지남', 'err', x.doc.until) : x.state === 'soon' ? cell(when, 'warn', `기한 ${x.doc.until}`) : x.state === 'sign' ? cell(when, 'warn', '서명 대기') : cell(when, 'ok');
    });
    const extra = r.list.filter((d) => d.doc && !base.includes(d.name)).length;
    return cells.concat(extra ? cell(`${extra}건`, 'ok') : NA());
  }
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
    const people = (who === 'clients' ? data.clients : data.staff).filter((p) => opts.all || (opts.byYear ? inYear(p) : !(who === 'clients' ? F.ended(p) : p.leave))).slice().sort((a, b) => a.name.localeCompare(b.name, 'ko'));
    let cols = [], cellsOf = () => [];
    if (id === 'c-basic') {
      cols = ['인정번호', '등급', '본인부담', '생년월일', '인정 만료', '이용 시작', '연락처', '보호자', '기본 일정'];
      cellsOf = (c) => {
        const left = F.daysTo(c.certTo, today), f = c.flow || {}, from = (f.service || {}).date || (f.contract || {}).date || '';
        return [c.no ? cell(c.no, 'ok') : c.tail ? cell(`끝 ${c.tail}`, 'warn', '전체 번호 없음') : cell('미입력', 'miss'),
          has(c.grade, c.grade && ((LTC.GRADES.find((g) => g.id === c.grade) || {}).label || c.grade)), has(c.copay, c.copay && ((LTC.COPAY[c.copay] || {}).label || c.copay).split(' · ')[0]), has(c.birth),
          left === null ? cell('미입력', 'miss') : left < 0 ? cell(md(c.certTo), 'err', `${-left}일 지남`) : left <= F.RENEW_DAYS ? cell(md(c.certTo), 'warn', `${left}일 남음`) : cell(md(c.certTo), 'ok'),
          has(from, md(from)), has(c.tel), c.guardian ? cell(c.guardian, c.guardianTel ? 'ok' : 'warn', c.guardianTel ? c.guardianRel || '' : '연락처 없음') : cell('미입력', 'miss'), (c.routine || []).length ? cell(`${c.routine.length}건`, 'ok') : cell('미입력', 'miss')];
      };
    } else if (id === 'c-flow') { cols = F.STAGES.map((s) => s.label); cellsOf = (c) => flowCells(F.states(c, today), 'end'); }
    else if (id === 's-flow') { cols = SF.STAGES.map((s) => s.label); cellsOf = (s) => flowCells(SF.states(s, today), 'leave'); }
    else if (id === 'c-docs' || id === 's-docs') { const type = id === 'c-docs' ? 'client' : 'staff'; cols = LTC.docs.BASE[type].map(([name]) => name).concat('그 밖'); cellsOf = (p) => docCells(p, type, today, data); }
    else if (id === 'c-weekly') {
      const W = LTC.weekly, first = `${ym}-01`, last = `${ym}-31`, weeks = [];
      for (let w = W.weekOf(first); w <= last; w = W.shift(w, 1)) weeks.push(w);
      cols = weeks.map((w) => W.label(w).replace(/월 /g, '.').replace(/일/g, '').replace(' ~ ', '~'));
      cellsOf = (c) => weeks.map((w) => {
        if (!W.targets([c], w).length) return NA('대상 아님');
        const r = W.find(opts.weekly || [], c.id, w), st = W.statusOf(r);
        return st === 'none' ? cell('미작성', 'miss') : cell(md(r.written || r.at) || '작성', 'ok', [staffName(r.staffId), st === 'in' ? '확인 전' : ''].filter(Boolean).join(' · '));
      });
    } else if (id === 'c-visit') {
      cols = monthsOf(year).map((m) => `${Number(m.slice(5))}월`);
      cellsOf = (c) => monthsOf(year).map((m) => {
        const list = (((data.months || {})[m] || {}).plans || []).filter((p) => p.clientId === c.id), done = list.filter((p) => p.done).length, past = list.filter((p) => p.date < today).length;
        if (!list.length) return NA();
        return done >= past ? cell(`${done}/${list.length}`, 'ok', done < list.length ? '예정 남음' : '') : cell(`${done}/${list.length}`, 'miss', `${past - done}건 미기록`);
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
      const pick = (c, type, from, to, kind) => { const l = notes.filter((r) => r.clientId === c.id && r.type === type && r.date >= from && r.date <= to && (!kind || r.kind === kind)).sort((a, b) => b.date.localeCompare(a.date)); l.n = { who: 'client', pid: c.id, type, kind: kind || '' }; return l; };
      const tag = (x, list) => (x.k === 'na' ? x : Object.assign(x, { n: Object.assign({ id: list.length ? list[0].id : '' }, list.n) }));
      const show = (c, list, from, to) => tag(list.length ? cell(md(list[0].date), 'ok', [list[0].type === 'consult' || list[0].type === 'guide' || list[0].type === 'duty' ? '' : N.summaryOf(list[0]), list.length > 1 ? `외 ${list.length - 1}건` : ''].filter(Boolean).join(' · ')) : due(c, from, to) ? cell('미작성', 'miss') : NA(), list);
      if (id === 'c-assess') {
        const H = [[`${year}-01-01`, `${year}-06-30`, '상반기'], [`${year}-07-01`, `${year}-12-31`, '하반기']];
        cols = ['fall', 'sore', 'cog'].flatMap((t) => H.map((h) => `${N.TYPES[t].label} ${h[2]}`)).concat('욕구사정 (연 1회)');
        cellsOf = (c) => ['fall', 'sore', 'cog'].flatMap((t) => H.map(([from, to]) => show(c, pick(c, t, from, to), from, to))).concat(show(c, pick(c, 'need', `${year}-01-01`, `${year}-12-31`), `${year}-01-01`, `${year}-12-31`));
      } else if (id === 'c-duty') {
        cols = monthsOf(year).map((m) => `${Number(m.slice(5))}월`);
        cellsOf = (c) => monthsOf(year).map((m) => show(c, pick(c, 'duty', `${m}-01`, `${m}-31`), `${m}-01`, `${m}-31`));
      } else if (id === 'c-consult') {
        cols = monthsOf(year).map((m) => `${Number(m.slice(5))}월`).concat('급여반영');
        cellsOf = (c) => monthsOf(year).map((m) => show(c, pick(c, 'consult', `${m}-01`, `${m}-31`), `${m}-01`, `${m}-31`)).concat((() => { const l = pick(c, 'consult', `${year}-01-01`, `${year}-12-31`).filter((r) => r.action); return l.length ? cell(`${l.length}건`, 'ok') : due(c, `${year}-01-01`, `${year}-12-31`) ? cell('미반영', 'miss') : NA(); })());
      } else {
        cols = ['수급자 안전관리 자료', `직원인권 보호지침 (${year}년)`];
        cellsOf = (c) => [show(c, pick(c, 'guide', '0000', '9999', N.TYPES.guide.kinds[0]), '0000', '9999'), show(c, pick(c, 'guide', `${year}-01-01`, `${year}-12-31`, N.TYPES.guide.kinds[1]), `${year}-01-01`, `${year}-12-31`)];
      }
    } else if (id === 's-notes' || id === 's-edu' || id === 's-edu2') {
      const N = LTC.notes, notes = data.snotes || [], Y1 = `${year}-01-01`, Y2 = `${year}-12-31`;
      const due = (s) => Y1 <= today && !(s.join && s.join > Y2) && !(s.leave && s.leave < Y1);
      const pick = (s, type, kind, anytime) => { const l = notes.filter((r) => r.clientId === s.id && r.type === type && (!kind || r.kind === kind) && (anytime || (r.date >= Y1 && r.date <= Y2))).sort((a, b) => b.date.localeCompare(a.date)); l.n = { who: 'staff', pid: s.id, type, kind: kind || '' }; return l; };
      const tag = (x, l) => (x.k === 'na' ? x : Object.assign(x, { n: Object.assign({ id: l.length ? l[0].id : '' }, l.n) }));
      const show = (s, l, sub) => tag(l.length ? cell(md(l[0].date), l[0].result === '유소견' || l[0].result === '재검' ? 'warn' : 'ok', sub ? sub(l[0]) : '') : due(s) ? cell('미작성', 'miss') : NA(), l);
      const EDU = id === 's-edu2' ? N.EVAL_EDU : N.LAW_EDU;
      const gone = (s) => id === 's-edu' && s.leave && s.leave <= Y2;   // 법정 의무교육은 그 해 말일에 근무 중인 직원만 대상
      cols = id !== 's-notes' ? EDU : ['자격증', `건강검진 (${year}년)`, '직원 상담'];
      const exempt = (data.bosu || {})[year] || {};
      cellsOf = id !== 's-notes' ? (s) => EDU.map((k) => { if (gone(s)) return cell('해당 없음', 'na', `(퇴사: ${s.leave.slice(2).replace(/-/g, '.')})`); const l = pick(s, 'edu', k); if (k === '보수교육' && !l.length && /^\d{4}/.test(s.birth || '') && Number(s.birth.slice(0, 4)) % 2 !== Number(year) % 2) return cell('대상 아님', 'na', Number(year) % 2 ? '짝수년생' : '홀수년생');   // 보수교육: 홀수년에는 홀수년생, 짝수년에는 짝수년생만
        return k === '보수교육' && !l.length && exempt[s.id] && due(s) ? tag(cell('면제 가능', 'ok'), l) : show(s, l); }) : (s) => [((l) => tag(l.length ? cell(l[0].kind, 'ok', l.length > 1 ? `외 ${l.length - 1}건` : '') : cell('미입력', 'miss'), l))(pick(s, 'cert', '', true)), show(s, pick(s, 'health'), (r) => r.result)]
        .concat(show(s, pick(s, 'talk')));
    } else if (id === 's-basic') {
      cols = ['직종', '생년', '입사일', '근속', '휴대폰', '계좌', '퇴사일'];
      cellsOf = (s) => { const mon = s.join ? LTC.serviceMonths(s, ym) : 0;
        return [has(s.job, s.job && ((LTC.JOBS.find((j) => j.id === s.job) || {}).label || s.job).split(' · ')[0]), has(s.birth), has(s.join, md(s.join)), s.join ? cell(mon >= 12 ? `${Math.floor(mon / 12)}년 ${mon % 12}개월` : `${Math.max(0, mon)}개월`, 'ok') : NA(),
          has(s.slipPhone || s.phone), has(s.account, s.account && '있음'), s.leave ? cell(md(s.leave), 'ok') : NA()]; };
    }
    const rows = people.map((p) => ({ id: p.id, name: p.name, sub: who === 'clients' ? (F.ended(p) ? '종결' : '') : (p.leave ? '퇴사' : ''), cells: cellsOf(p) }));
    const count = cols.map((_, i) => ({ done: rows.filter((r) => r.cells[i].d).length, target: rows.filter((r) => r.cells[i].k !== 'na').length }));
    return { cols: cols.map((label) => ({ label })), rows, count };
  }
  // 빠진 것(안 함·기한 지남)이 있는 줄만
  const lacking = (row) => row.cells.some((c) => c.k === 'miss' || c.k === 'err');

  LTC.board = { GROUPS, build, lacking };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
