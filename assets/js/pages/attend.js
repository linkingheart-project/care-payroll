/* 출퇴근·근무일지: 하루의 나온 시각·들어간 시각·근무일지를 한 표에서 보고, 칸을 누르면 적는다 */
(() => {
  const LTC = window.LTC, { store } = LTC, { app, bar, esc, start, render, link, monthLabel, toast, select } = LTC.ui, K = LTC.kit, A = LTC.attend, { cell, click } = K;
  const f = { q: '', todo: '', job: '', who: '' }, { box, find, hit, line } = K.filters(f), DAYS = ['일', '월', '화', '수', '목', '금', '토'];
  const asked = (/[?&]d=(\d{4}-\d{2}-\d{2})\b/.exec(location.search) || [])[1]; let at = asked || K.today();
  const staffOf = (id) => store.data.staff.find((s) => s.id === id), jobOf = (s) => LTC.papers.jobOf(s), people = () => store.data.staff.filter((s) => A.here(s, at) && !(s.ins || {}).owner).sort(K.byName);
  const md = (d) => `${Number(d.slice(5, 7))}.${d.slice(8)}`, REST = [['0', '없음'], ['30', '30분'], ['60', '1시간'], ['90', '1시간 30분'], ['120', '2시간']];
  const daysText = (l) => (l.join() === '1,2,3,4,5' ? '' : l.length === 7 ? '매일' : [1, 2, 3, 4, 5, 6, 0].filter((n) => l.includes(n)).map((n) => DAYS[n]).join(''));

  function rowsOf() {
    const today = K.today();
    return people().map((s) => {
      const visit = A.isVisitor(s, store.data, at.slice(0, 7)), x = A.day(s, store.data, at, today), m = A.month(s, store.data, at.slice(0, 7), today), work = ['ok', 'in', 'noout', 'miss', 'now'].includes(x.st), last = visit ? '' : A.before(s, store.data, at, today);
      const log = visit ? null : A.logOf(store.data, s.id, at), lastLog = last ? A.logOf(store.data, s.id, last) : null, todo = !visit && (x.st === 'unset' || ['now', 'in', 'miss', 'noout'].includes(x.st) || (work && !log) || (last && !lastLog) || m.miss > 0);
      return { s, x, m, visit, work, log, last, lastLog, todo };
    });
  }
  const shown = () => rowsOf().filter((r) => hit(r.s.name) && (!f.job || jobOf(r.s) === f.job) && (!f.who || (f.who === 'visit') === r.visit) && (!f.todo || (f.todo === 'yes') === !!r.todo)).sort((a, b) => a.visit - b.visit);
  const OFF = (x) => cell('none', x.leave ? x.leave.kind : x.why || '쉬는 날');

  /* 표의 칸 */
  function planCell(r) {
    const { s, x } = r, w = A.setOf(store.data, s.id);
    if (r.visit) return `<td>${x.n ? cell('none', x.from ? `${x.from} ~ ${x.to}` : '시각 없음', `방문 ${x.n}회`) : cell('none', '–')}</td>`;
    return click(`set=${s.id}`, w ? cell('none', `${w.from} ~ ${w.to}`, daysText(w.days)) : cell('todo', '정하기'));
  }
  function inOut(r) {
    const { s, x } = r, t = (html) => click(`time=${s.id}`, html);
    if (r.visit) return !x.n ? `<td>${cell('none', x.leave ? x.leave.kind : '–')}</td><td>${cell('none', '–')}</td>` : ['in', 'out'].map((k) => click(`plan=${s.id}`, x[k] ? cell('done', x[k]) : cell(x.st === 'miss' ? 'soon' : 'none', x.st === 'miss' ? '기록 없음' : '방문 전'))).join('');
    if (x.st === 'unset') return `<td>${cell('none', '–')}</td><td>${cell('none', '–')}</td>`;
    if (x.st === 'off' || x.st === 'leave') return t(OFF(x)) + t(cell('none', '–'));
    if (x.st === 'wait') return `<td>${cell('none', '–')}</td><td>${cell('none', '–')}</td>`;
    const late = x.st === 'miss' || x.st === 'noout' ? 'over' : 'todo';
    return t(x.in ? cell('done', x.in) : cell(late, '넣기')) + t(x.out ? cell(x.short ? 'soon' : 'done', x.out, x.short ? `${A.hoursText(x.short)} 모자람` : '') : x.st === 'in' ? cell('soon', '근무 중') : x.st === 'noout' ? cell('over', '넣기') : cell('none', '–'));
  }
  const logCell = (r, d, rec, past) => (r.visit ? `<td>${cell('none', '급여기록지')}</td>` : !d ? `<td>${cell('none', '–')}</td>` : click(`log=${r.s.id}|${d}`, rec ? cell('done', md(d)) : cell(past ? 'over' : 'todo', '쓰기', past ? md(d) : '')));
  const sumCell = (r) => click(`month=${r.s.id}`, cell(r.m.miss ? 'soon' : 'none', r.m.mins ? A.hoursText(r.m.mins) : '–', r.m.miss ? `빠짐 ${r.m.miss}일` : r.m.src === 'claim' ? '청구자료' : ''));

  function view() {
    const all = people(), rows = shown(), today = K.today(), jobs = Array.from(new Set(all.map(jobOf))).map((j) => [j, j]), hol = A.holiday(at), base = A.baseHours(at.slice(0, 7));
    const nav = `<span class="at-day"><button type="button" id="at-prev" aria-label="앞날">‹</button><label><span class="sr">날짜</span><input type="date" id="at-date" value="${at}"></label><button type="button" id="at-next" aria-label="다음 날">›</button></span>${at === today ? '' : '<button type="button" class="btn" id="at-today">오늘</button>'}<b class="at-w${A.dow(at) === 0 || hol ? ' sun' : ''}">${DAYS[A.dow(at)]}요일${hol ? `, ${esc(hol)}` : ''}</b>`;
    app.innerHTML = `${bar('출퇴근·근무일지', '<button type="button" class="btn" id="at-print">인쇄</button><button type="button" class="btn main" id="at-many">한꺼번에 적기</button>')}
      ${line(`${nav}${find('직원')}${box('todo', '할 일', [['', '전체'], ['yes', '있음'], ['no', '없음']])}${box('job', '직종', [['', '전체']].concat(jobs))}${box('who', '근무', [['', '전체'], ['desk', '정한 시간'], ['visit', '방문']])}`, `${rows.length}명`)}
      ${K.table(['직원', '직종', '정한 시간', '출근', '퇴근', `${at === today ? '오늘' : md(at)} 근무일지`, '앞 근무일 근무일지', `${Number(at.slice(5, 7))}월 근무시간`], rows.map((r) => `<tr><th scope="row">${K.staffLink(r.s.id, r.s.name, 'work')}</th><td>${esc(jobOf(r.s))}</td>${planCell(r)}${inOut(r)}${r.visit || r.work || r.log ? logCell(r, at, r.log, at < today) : `<td>${cell('none', '–')}</td>`}${logCell(r, r.last, r.lastLog, true)}${sumCell(r)}</tr>`),
        { none: all.length ? '조건에 맞는 직원이 없습니다.' : '이날 근무 중인 직원이 없습니다.', hint: `요양보호사는 방문 일정과 급여기록 시각이 저절로 들어옵니다. 여기 적은 시간은 급여 계산을 바꾸지 않습니다.${base === null ? '' : ` ${monthLabel(at.slice(0, 7))}의 월 기준 근무시간은 ${base}시간입니다.`}` })}${K.DIALOG}`;
  }
  const move = (d) => { if (A.isTime('00:00') && /^\d{4}-\d{2}-\d{2}$/.test(d)) { at = d; render(); } };

  /* 정한 시간. 같은 시간을 쓰는 직원에게 함께 넣는다 */
  function openSet(id) {
    const s = staffOf(id), old = A.setOf(store.data, id), w = old || { from: '09:00', to: '18:00', rest: 60, days: [1, 2, 3, 4, 5], start: at < K.today() ? at : K.today() }, more = people().filter((x) => x.id !== id && !A.isVisitor(x, store.data, at.slice(0, 7)) && !A.setOf(store.data, x.id));
    K.win(`${s.name} 정한 시간`, `<div class="grid2"><label class="f">나오는 시각<input type="time" name="from" value="${w.from}"></label><label class="f">들어가는 시각<input type="time" name="to" value="${w.to}"></label><label class="f">휴게시간${select(REST, String(w.rest), { name: 'rest' })}</label><label class="f">적기 시작하는 날<input type="date" name="start" value="${esc(w.start)}"></label></div>
      <fieldset class="nt-checks"><legend>일하는 요일</legend>${[1, 2, 3, 4, 5, 6, 0].map((n) => `<label class="check"><input type="checkbox" name="day" value="${n}"${w.days.includes(n) ? ' checked' : ''}> ${DAYS[n]}</label>`).join('')}</fieldset>
      ${more.length ? `<fieldset class="nt-checks"><legend>같은 시간으로 정할 직원</legend>${more.map((x) => `<label class="check"><input type="checkbox" name="also" value="${x.id}"> ${esc(x.name)}</label>`).join('')}</fieldset>` : ''}
      <p class="hint">근로계약서의 근무시간과 맞춰 주세요. 공휴일은 저절로 쉬는 날이 되고, 적기 시작하는 날보다 앞은 빠진 것으로 세지 않습니다. 이미 적은 날의 정한 시간은 바뀌지 않습니다.</p>${K.flow(K.go('labor', '근로계약'), K.go('board?g=s-leave', '연차·휴가'))}`, `${old ? '<button type="button" class="btn danger" id="at-del">지우기</button>' : ''}${K.SAVE}`, (form, v, dlg) => {
      const pick = (n) => Array.from(form.querySelectorAll(`[name=${n}]:checked`)).map((b) => b.value), done = (t) => { store.save(); dlg.close(); render(); toast(t); };
      form.addEventListener('submit', () => {
        const days = pick('day').map(Number).sort(), rec = { from: v('from').value, to: v('to').value, rest: Number(v('rest').value), days, start: v('start').value }; if (!A.isTime(rec.from) || !A.isTime(rec.to)) { toast('나오는 시각과 들어가는 시각을 넣어 주세요.'); return; } if (rec.from === rec.to) { toast('나오는 시각과 들어가는 시각이 같습니다.'); return; } if (!days.length) { toast('일하는 요일을 골라 주세요.'); return; }
        const all = store.data.workSet = Object.assign({}, store.data.workSet), ids = [id].concat(pick('also')); ids.forEach((x) => { all[x] = Object.assign({}, rec, { days: days.slice() }); }); done(`${ids.length}명의 시간을 정했습니다.`);
      });
      if (old) form.querySelector('#at-del').addEventListener('click', () => { const all = store.data.workSet = Object.assign({}, store.data.workSet); delete all[id]; done('정한 시간을 지웠습니다.'); });
    });
  }

  /* 하루의 출근·퇴근 */
  function openTime(id, d, back) {
    const s = staffOf(id), today = K.today(), x = A.day(s, store.data, d, today), had = !!((store.data.attend || {})[d] || {})[id], w = A.setOf(store.data, id), rest = had ? x.rest : w ? w.rest : 0, opts = REST.some(([k]) => k === String(rest)) ? REST : REST.concat([[String(rest), `${rest}분`]]);
    const again = () => { render(); if (back) openMonth(id, d.slice(0, 7)); };
    K.win(`${s.name} 근무시간`, `<dl class="cp-sum"><div><dt>근무일</dt><dd>${K.dayText(d)}</dd></div><div><dt>정한 시간</dt><dd>${x.from ? `${x.from} ~ ${x.to}` : esc(x.why || '없음')}</dd></div><div><dt>근무시간</dt><dd id="at-sum">–</dd></div></dl>
      <div class="grid2"><label class="f">출근<input type="time" name="in" value="${x.in}"></label><label class="f">퇴근<input type="time" name="out" value="${x.out}"></label><label class="f">휴게시간${select(opts, String(rest), { name: 'rest' })}</label></div>
      <div class="chips at-quick">${d === today ? '<button type="button" class="btn small" data-now="in">지금 출근</button><button type="button" class="btn small" data-now="out">지금 퇴근</button>' : ''}${x.from ? '<button type="button" class="btn small" data-now="plan">정한 시간과 같음</button>' : ''}</div>
      <label class="f">고친 까닭·비고<textarea name="memo" rows="2">${esc(x.memo)}</textarea></label>${K.flow(K.go('board?g=s-leave', '연차·휴가'), K.go('labor', '근로계약'))}`, `${had ? '<button type="button" class="btn danger" id="at-del">지우기</button>' : ''}${K.SAVE}`, (form, v, dlg) => {
      const sum = () => { const n = A.span(v('in').value, v('out').value, v('rest').value); form.querySelector('#at-sum').textContent = v('in').value && v('out').value ? A.hoursText(n) : v('in').value ? '퇴근 전' : '–'; }; sum(); form.addEventListener('input', sum); form.addEventListener('change', sum);
      form.addEventListener('click', (e) => { const b = e.target.closest('[data-now]'); if (!b) return; const n = new Date(), t = `${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}`; if (b.dataset.now === 'plan') { v('in').value = x.from; v('out').value = x.to; if (w) v('rest').value = String(w.rest); } else v(b.dataset.now).value = t; sum(); });
      form.addEventListener('submit', () => { const a = v('in').value, b = v('out').value; if (!a) { toast('출근 시각을 넣어 주세요.'); v('in').focus(); return; } if (a === b) { toast('출근과 퇴근 시각이 같습니다.'); return; } if (d > today) { toast('앞날의 출퇴근은 적을 수 없습니다.'); return; } A.put(store.data, id, d, { in: a, out: b, rest: v('rest').value, memo: v('memo').value }); store.save(); dlg.close(); toast('저장했습니다.'); again(); });
      if (had) form.querySelector('#at-del').addEventListener('click', () => { A.put(store.data, id, d, null); store.save(); dlg.close(); toast('이날의 출퇴근을 지웠습니다.'); again(); });
    });
  }

  /* 한 달을 한 창에서 */
  const ST = { miss: ['over', '넣기'], noout: ['over', '퇴근 넣기'], now: ['todo', '넣기'], in: ['soon', '근무 중'] };
  function openMonth(id, ym) {
    const s = staffOf(id), today = K.today(), m = A.month(s, store.data, ym, today), can = (x) => !m.visit && x.d <= today && x.st !== 'before' && x.st !== 'unset';
    const act = (x) => { const [st, t] = ST[x.st] || []; return m.visit ? x.in : x.in && x.out ? `${x.in} ~ ${x.out}` : t ? `<span class="cb ${st}"><span>${x.in && x.st === 'noout' ? `${x.in}, ` : ''}${t}</span></span>` : ''; };
    K.win(`${s.name} ${monthLabel(ym)} 근무시간`, `<dl class="cp-sum"><div><dt>근무시간</dt><dd>${A.hoursText(m.mins)}</dd></div><div><dt>근무한 날</dt><dd>${m.work}일</dd></div><div><dt>휴가</dt><dd>${m.leave}일</dd></div>${m.miss ? `<div class="todo"><dt>빠짐</dt><dd>${m.miss}일</dd></div>` : ''}${m.base === null ? '' : `<div><dt>월 기준 근무시간</dt><dd>${m.base}시간</dd></div>`}</dl>
      ${m.src === 'claim' ? '<p class="hint">이달은 방문 일정이 없어 청구자료의 서비스 시간을 보여 줍니다.</p>' : ''}
      <table class="flowlog at-m" data-sort-keep><thead><tr><th scope="col">날짜</th><th scope="col">정한 시간</th>${m.visit ? '<th scope="col">첫 방문</th><th scope="col">마지막 방문</th>' : '<th scope="col">출근 ~ 퇴근</th>'}<th scope="col">근무시간</th><th scope="col">비고</th></tr></thead><tbody>${m.days.filter((x) => x.st !== 'before').map((x) => `<tr class="${x.st === 'off' ? 'off' : ''}"${can(x) ? ` data-day="${x.d}" tabindex="0" role="button"` : ''}><th scope="row" class="nw${A.dow(x.d) === 0 || A.holiday(x.d) ? ' sun' : ''}">${K.dayText(x.d)}</th><td class="nw">${x.from && x.st !== 'off' ? `${x.from} ~ ${x.to}` : ''}</td><td class="nw">${act(x)}</td>${m.visit ? `<td class="nw">${x.out}</td>` : ''}<td class="nw">${x.mins ? A.hoursText(x.mins) : ''}</td><td>${esc(x.memo || (x.leave ? x.leave.kind : x.st === 'off' ? A.holiday(x.d) : '') || (x.visit && x.n ? `방문 ${x.n}회` : ''))}${x.short ? ` <span class="hint err">${A.hoursText(x.short)} 모자람</span>` : ''}</td></tr>`).join('')}</tbody></table>
      ${K.flow(K.go(m.visit ? 'schedule?v=staff' : 'labor', m.visit ? '요양보호사별 일정' : '근로계약') + K.go('board?g=s-leave', '연차·휴가'), K.go('payroll', '급여대장'))}`, '<button type="button" class="btn" id="at-one">인쇄</button>', (form, v, dlg) => {
      const go = (e) => { const tr = e.target.closest('[data-day]'); if (tr) { dlg.close(); openTime(id, tr.dataset.day, true); } }; form.addEventListener('click', go); form.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('[data-day]')) { e.preventDefault(); go(e); } });
      form.querySelector('#at-one').addEventListener('click', () => { dlg.close(); openPrint(id, ym); });
    });
  }

  /* 정한 시간대로 나온 직원을 한 번에 적는다 */
  function openMany() {
    const today = K.today(); if (at > today) { toast('앞날의 출퇴근은 적을 수 없습니다.'); return; }
    const list = shown().filter((r) => !r.visit && ['now', 'miss', 'in', 'noout'].includes(r.x.st) && r.x.from); if (!list.length) { toast(rowsOf().some((r) => r.x.st === 'unset') ? '먼저 직원의 정한 시간을 정해 주세요.' : '이날 적을 직원이 없습니다.'); return; }
    const out = (r) => (at < today || r.x.st === 'in' ? r.x.to : '');
    K.win(`${K.dayText(at)} 출퇴근 한꺼번에 적기`, `<p class="hint">정한 시간을 채워 두었습니다. 다르게 나온 직원만 고치세요.${at === today ? ' 퇴근 전이면 퇴근을 비워 두세요.' : ''}</p><table class="flowlog nm" data-sort-keep><thead><tr><th scope="col"><label class="check"><input type="checkbox" id="nm-all" checked aria-label="모두 고르기"></label></th><th scope="col">직원</th><th scope="col">출근</th><th scope="col">퇴근</th><th scope="col">비고</th></tr></thead><tbody>${list.map(({ s, x }, i) => `<tr><td><label class="check"><input type="checkbox" name="pick" value="${s.id}" checked aria-label="${esc(s.name)}"></label></td><td class="nw">${esc(s.name)}</td><td><input type="time" name="in-${s.id}" value="${x.in || x.from}" aria-label="${esc(s.name)} 출근"></td><td><input type="time" name="out-${s.id}" value="${out(list[i])}" aria-label="${esc(s.name)} 퇴근"></td><td><input type="text" name="memo-${s.id}" value="${esc(x.memo)}" aria-label="${esc(s.name)} 비고"></td></tr>`).join('')}</tbody></table>`, K.SAVE, (form, v, dlg) => {
      form.addEventListener('change', (e) => { if (e.target.id === 'nm-all') form.querySelectorAll('[name=pick]').forEach((b) => { b.checked = e.target.checked; }); else if (e.target.name === 'pick') form.querySelector('#nm-all').checked = !form.querySelector('[name=pick]:not(:checked)'); });
      form.addEventListener('submit', () => {
        const ids = Array.from(form.querySelectorAll('[name=pick]:checked')).map((b) => b.value); if (!ids.length) { toast('직원을 골라 주세요.'); return; } const bad = ids.find((id) => !v(`in-${id}`).value || v(`in-${id}`).value === v(`out-${id}`).value); if (bad) { toast(`${staffOf(bad).name}의 시각을 확인해 주세요.`); v(`in-${bad}`).focus(); return; }
        ids.forEach((id) => { const r = list.find((y) => y.s.id === id); A.put(store.data, id, at, { in: v(`in-${id}`).value, out: v(`out-${id}`).value, rest: r.x.rest !== undefined ? r.x.rest : A.setOf(store.data, id).rest, memo: v(`memo-${id}`).value }); }); store.save(); dlg.close(); render(); toast(`${ids.length}명을 적었습니다.`);
      });
    });
  }

  function openPrint(id, ym) {
    const months = Array.from(new Set(Object.keys(store.data.months || {}).concat(Object.keys(store.data.attend || {}).map((d) => d.slice(0, 7)), K.today().slice(0, 7), ym || at.slice(0, 7)))).sort().reverse(), P = LTC.papers;
    const pool = (v) => store.data.staff.filter((s) => (!s.join || s.join.slice(0, 7) <= v.ym) && (!s.leave || s.leave.slice(0, 7) >= v.ym) && !(s.ins || {}).owner).sort(K.byName), has = (s, v) => (v.kind === 'log' ? !!P.logBook(s, store.data, v.ym) : A.month(s, store.data, v.ym, K.today()).days.some((x) => x.in));
    LTC.print.open({ title: '출퇴근·근무일지 인쇄', start: { kind: 'time', ym: ym || at.slice(0, 7), who: id || '' }, fields: (v) => [['kind', '종이', [['time', '출퇴근 근무표'], ['log', '근무일지']]], ['ym', '달', months.map((m) => [m, monthLabel(m)])], ['who', '직원', [['', '적은 직원 모두']].concat(pool(v).map((s) => [s.id, s.name]))]],
      jobs: (v) => pool(v).filter((s) => (v.who ? s.id === v.who : has(s, v))).filter((s) => v.kind === 'time' || P.logBook(s, store.data, v.ym)).map((s) => () => (v.kind === 'log' ? P.logBook(s, store.data, v.ym) : P.attendSheet(s, store.data, v.ym, K.today()))),
      none: (v) => (v.kind === 'log' ? '이달에 쓴 근무일지가 없습니다. 다른 달을 골라 주세요.' : '이달에 적은 출퇴근이 없습니다. 다른 달을 골라 주세요.'), sign: false });
  }

  start(view);
  app.addEventListener('change', (e) => { if (e.target.id === 'at-date') move(e.target.value); });
  K.clicks({ set: openSet, time: (id) => openTime(id, at), month: (id) => openMonth(id, at.slice(0, 7)), plan: () => { location.href = link('schedule?v=staff'); }, log: (v) => { const [id, d] = v.split('|'), r = A.logOf(store.data, id, d); LTC.notesUI.open('staff', id, 'log', r ? r.id : '', { date: d }); } },
    { 'at-prev': () => move(A.plus(at, -1)), 'at-next': () => move(A.plus(at, 1)), 'at-today': () => move(K.today()), 'at-many': openMany, 'at-print': () => openPrint() });
})();
