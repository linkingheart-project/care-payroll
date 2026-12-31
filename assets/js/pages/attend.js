/* 출퇴근·근무일지: 하루의 나온 시각·들어간 시각·근무일지를 한 표에서 보고, 칸을 누르면 적는다 */
(() => {
  const LTC = window.LTC, { store } = LTC, { app, bar, esc, start, render, link, monthLabel, toast, select } = LTC.ui, K = LTC.kit, A = LTC.attend, { cell, click } = K;
  const VIEW = new URLSearchParams(location.search).get('v') || '', f = { q: '', todo: '', job: '', who: '', year: '' }, { box, find, hit, line } = K.filters(f), DAYS = ['일', '월', '화', '수', '목', '금', '토'];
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
      if (old) form.querySelector('#at-del').addEventListener('click', async () => { if (!(await LTC.links.ask({ title: `${LTC.kit.staffName(id)} 정한 근무시간을 지울까요?`, sections: LTC.links.list('이미 적은 출퇴근', LTC.links.STAY, Object.keys(store.data.attend || {}).flatMap((k) => { const x = (store.data.attend[k] || {})[id]; return x ? [{ d: k, t: [x.in, x.out].filter(Boolean).join('~') }] : []; })) }))) return; const all = store.data.workSet = Object.assign({}, store.data.workSet); delete all[id]; done('정한 시간을 지웠습니다.'); });
    });
  }

  /* 하루의 출근·퇴근 */
  function openTime(id, d, back) {
    const s = staffOf(id), today = K.today(), x = A.day(s, store.data, d, today), had = !!((store.data.attend || {})[d] || {})[id], w = A.setOf(store.data, id), rest = had ? x.rest : w ? w.rest : 0, opts = REST.some(([k]) => k === String(rest)) ? REST : REST.concat([[String(rest), `${rest}분`]]);
    const again = () => { LTC.ui.renderNow(); if (back) openMonth(id, d.slice(0, 7)); };
    K.win(`${s.name} 근무시간`, `<dl class="cp-sum"><div><dt>근무일</dt><dd>${K.dayText(d)}</dd></div><div><dt>정한 시간</dt><dd>${x.from ? `${x.from} ~ ${x.to}` : esc(x.why || '없음')}</dd></div><div><dt>근무시간</dt><dd id="at-sum">–</dd></div></dl>
      <div class="grid2"><label class="f">출근<input type="time" name="in" value="${x.in}"></label><label class="f">퇴근<input type="time" name="out" value="${x.out}"></label><label class="f">휴게시간${select(opts, String(rest), { name: 'rest' })}</label></div>
      <div class="chips at-quick">${d === today ? '<button type="button" class="btn small" data-now="in">지금 출근</button><button type="button" class="btn small" data-now="out">지금 퇴근</button>' : ''}${x.from ? '<button type="button" class="btn small" data-now="plan">정한 시간과 같음</button>' : ''}</div>
      <label class="f">고친 까닭·비고<textarea name="memo" rows="2">${esc(x.memo)}</textarea></label>${K.flow(K.go('board?g=s-leave', '연차·휴가'), K.go('labor', '근로계약'))}`, `${had ? '<button type="button" class="btn danger" id="at-del">지우기</button>' : ''}${K.SAVE}`, (form, v, dlg) => {
      const sum = () => { const n = A.span(v('in').value, v('out').value, v('rest').value); form.querySelector('#at-sum').textContent = v('in').value && v('out').value ? A.hoursText(n) : v('in').value ? '퇴근 전' : '–'; }; sum(); form.addEventListener('input', sum); form.addEventListener('change', sum);
      form.addEventListener('click', (e) => { const b = e.target.closest('[data-now]'); if (!b) return; const n = new Date(), t = `${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}`; if (b.dataset.now === 'plan') { v('in').value = x.from; v('out').value = x.to; if (w) v('rest').value = String(w.rest); } else v(b.dataset.now).value = t; sum(); });
      form.addEventListener('submit', () => { const a = v('in').value, b = v('out').value; if (!a) { toast('출근 시각을 넣어 주세요.'); v('in').focus(); return; } if (a === b) { toast('출근과 퇴근 시각이 같습니다.'); return; } if (d > today) { toast('앞날의 출퇴근은 적을 수 없습니다.'); return; } A.put(store.data, id, d, { in: a, out: b, rest: v('rest').value, memo: v('memo').value }); store.save(); dlg.close(); toast('저장했습니다.'); again(); });
      if (had) form.querySelector('#at-del').addEventListener('click', async () => { if (!(await LTC.links.ask({ title: `${LTC.kit.staffName(id)} ${d} 출퇴근을 지울까요?`, sections: LTC.links.list('이날의 근무일지', LTC.links.STAY, (store.data.snotes || []).filter((n) => n.type === 'log' && n.clientId === id && n.date === d).map((n) => ({ d: n.date, t: n.text || '' }))) }))) return; A.put(store.data, id, d, null); store.save(); dlg.close(); toast('이날의 출퇴근을 지웠습니다.'); again(); });
    });
  }

  /* 한 달을 한 창에서 */
  const ST = { miss: ['over', '넣기'], noout: ['over', '퇴근 넣기'], now: ['todo', '넣기'], in: ['soon', '근무 중'] };
  function openMonth(id, ym) {
    const re = (e) => { if (e.detail === 'worktime') openMonth(id, ym); }; document.addEventListener('ltc-mode', re, { once: true });
    const s = staffOf(id), today = K.today(), m = A.month(s, store.data, ym, today), can = (x) => !m.visit && x.d <= today && x.st !== 'before' && x.st !== 'unset';
    const act = (x) => { const [st, t] = ST[x.st] || []; return m.visit ? x.in : x.in && x.out ? `${x.in} ~ ${x.out}` : t ? `<span class="cb ${st}"><span>${x.in && x.st === 'noout' ? `${x.in}, ` : ''}${t}</span></span>` : ''; };
    K.win(`${s.name} ${monthLabel(ym)} 근무시간`, `<dl class="cp-sum"><div><dt>근무시간</dt><dd>${A.hoursText(m.mins)}</dd></div><div><dt>근무한 날</dt><dd>${m.work}일</dd></div><div><dt>휴가</dt><dd>${m.leave}일</dd></div>${m.miss ? `<div class="todo"><dt>빠짐</dt><dd>${m.miss}일</dd></div>` : ''}${m.base === null ? '' : `<div><dt>월 기준 근무시간</dt><dd>${m.base}시간</dd></div>`}</dl>
      ${m.src === 'claim' ? '<p class="hint">이달은 방문 일정이 없어 청구자료의 서비스 시간을 보여 줍니다.</p>' : ''}
      <div class="vm-r">${LTC.ui.modeBox('worktime')}</div>${LTC.ui.mode('worktime') === 'cal' ? LTC.ui.cal(ym, (d) => { const x = m.days[Number(d.slice(8)) - 1], [st, t] = ST[x.st] || [], tag = can(x) ? `data-day="${d}"` : ''; if (x.st === 'before') return { off: true };
        const word = x.leave && x.st === 'leave' ? ['rest', esc(x.leave.kind)] : x.in ? [st || (x.short ? 'soon' : 'done'), `${x.in}~${x.out || t || ''}`] : t ? [st, t] : x.st === 'wait' || (x.from && x.st !== 'off') ? ['', `${x.from}~${x.to}`] : null;
        return { in: (word ? LTC.ui.chip(word[0], word[1], tag, K.dayText(d)) : tag ? `<button type="button" class="cv-add" ${tag} aria-label="${Number(d.slice(8))}일 출퇴근 넣기">+</button>` : '') + (x.mins ? `<span class="cv-n0">${A.hoursText(x.mins)}</span>` : '') + (x.visit && x.n ? `<span class="cv-n0">방문 ${x.n}회</span>` : '') + (x.memo ? `<span class="cv-n0">${esc(x.memo)}</span>` : '') }; }, { mini: true, label: `${s.name} ${monthLabel(ym)}` }) : `<table class="flowlog at-m" data-sort-keep><thead><tr><th scope="col">날짜</th><th scope="col">정한 시간</th>${m.visit ? '<th scope="col">첫 방문</th><th scope="col">마지막 방문</th>' : '<th scope="col">출근 ~ 퇴근</th>'}<th scope="col">근무시간</th><th scope="col">비고</th></tr></thead><tbody>${m.days.filter((x) => x.st !== 'before').map((x) => `<tr class="${x.st === 'off' ? 'off' : ''}"${can(x) ? ` data-day="${x.d}" tabindex="0" role="button"` : ''}><th scope="row" class="nw${A.dow(x.d) === 0 || A.holiday(x.d) ? ' sun' : ''}">${K.dayText(x.d)}</th><td class="nw">${x.from && x.st !== 'off' ? `${x.from} ~ ${x.to}` : ''}</td><td class="nw">${act(x)}</td>${m.visit ? `<td class="nw">${x.out}</td>` : ''}<td class="nw">${x.mins ? A.hoursText(x.mins) : ''}</td><td>${esc(x.memo || (x.leave ? x.leave.kind : x.st === 'off' ? A.holiday(x.d) : '') || (x.visit && x.n ? `방문 ${x.n}회` : ''))}${x.short ? ` <span class="hint err">${A.hoursText(x.short)} 모자람</span>` : ''}</td></tr>`).join('')}</tbody></table>`}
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

  /* ---- 근무일정: 한 달의 일하는 날과 쉬는 날 ---- */
  const ROS = { ok: 'done', in: 'none', now: 'none', wait: 'none', miss: 'soon', noout: 'soon' };
  const team = (ym) => store.data.staff.filter((s) => (!s.join || s.join.slice(0, 7) <= ym) && (!s.leave || s.leave.slice(0, 7) >= ym) && !(s.ins || {}).owner);
  function planRows(ym) { const t = K.today(); return team(ym).map((s) => ({ s, visit: A.isVisitor(s, store.data, ym), m: A.month(s, store.data, ym, t) })).filter((r) => hit(r.s.name) && (!f.job || jobOf(r.s) === f.job) && (!f.who || (f.who === 'visit') === r.visit)).sort((a, b) => a.visit - b.visit || K.byName(a.s, b.s)); }
  let one = ''; // 달력에서 고른 직원. 비면 정한 시간에 일하는 직원 모두
  function planCal(ym, rows) {
    const { cal, chip, pcal } = LTC.ui, set = rows.filter((r) => !r.visit), visit = rows.filter((r) => r.visit); if (one && !rows.some((r) => r.s.id === one)) one = ''; if (!one && !set.length && visit.length) one = visit[0].s.id;
    const st = (x, k) => (k === '휴' ? 'rest' : ROS[x.st]), hours = (x) => (x.from ? `${x.from}~${x.to}` : ''), sel = rows.find((r) => r.s.id === one), i = (d) => Number(d.slice(8)) - 1;
    const all = (d) => ({ in: set.map((r) => { const x = r.m.days[i(d)], k = A.mark(x); return k ? chip(st(x, k), `${esc(r.s.name)} ${k === '휴' ? esc(x.leave.kind) : hours(x)}${k === '반' ? ' 반차' : ''}`, `data-cell="${r.s.id}|${d}"`, `${r.s.name} ${K.dayText(d)} ${hours(x)}`) : ''; }).join('') + ((n) => (n ? `<span class="cv-n0">방문 ${n}명</span>` : ''))(visit.filter((r) => r.m.days[i(d)].n).length) });
    const mine = (d) => { const x = sel.m.days[i(d)], k = A.mark(x), at2 = `data-cell="${one}|${d}"`; if (x.st === 'before') return { off: true };
      if (sel.visit) return { in: x.n ? chip(ROS[x.st], `방문 ${x.n}회`, at2) + (x.from ? `<span class="cv-n0">${hours(x)}</span>` : '') : '' };
      return { in: k ? chip(st(x, k), k === '휴' ? esc(x.leave.kind) : hours(x) || '근무', at2) + (k === '반' ? '<span class="cv-n0">반차</span>' : '') + (x.in ? `<span class="cv-n0">출퇴근 ${x.in}~${x.out || ''}</span>` : '') : `<button type="button" class="cv-add" ${at2} aria-label="${Number(d.slice(8))}일 근무 정하기">+</button>` }; };
    return pcal((set.length ? [['', '정한 시간 직원 모두', `${set.length}명`]] : []).concat(rows.map((r) => [r.s.id, r.s.name, A.rosterDays(r.m) ? `${A.rosterDays(r.m)}일` : '–'])), one, rows.length ? cal(ym, sel ? mine : all, { label: `${sel ? sel.s.name : ''} ${monthLabel(ym)}` }) : '<p class="hint">조건에 맞는 직원이 없습니다.</p>');
  }
  function planView() {
    const ym = LTC.ui.ym, t = K.today(), rows = planRows(ym), D = A.daysIn(ym), jobs = Array.from(new Set(team(ym).map(jobOf))).map((j) => [j, j]), cls = (d) => `${A.dow(d) === 0 || A.holiday(d) ? 'sun' : A.dow(d) === 6 ? 'sat' : ''}${d === t ? ' now' : ''}`.trim(), base = A.baseHours(ym);
    const one = (r, x) => { const k = A.mark(x), hol = k && A.holiday(x.d), tip = [K.dayText(x.d), x.from && k ? `${x.from} ~ ${x.to}` : '', x.leave ? x.leave.kind : '', hol || (x.st === 'off' ? x.why : ''), x.visit && x.n ? `방문 ${x.n}회` : ''].filter(Boolean).join(', '), at2 = `data-cell="${r.s.id}|${x.d}" title="${esc(tip)}"`;
      return `<td class="dd ${cls(x.d)}">${k ? `<button type="button" class="sc-c ${k === '휴' ? 'rest' : ROS[x.st]}${hol ? ' bath' : ''}" ${at2}>${k}</button>` : x.st === 'off' && !r.visit ? `<button type="button" class="sc-add" ${at2} aria-label="${esc(r.s.name)} ${Number(x.d.slice(8))}일 근무 정하기">+</button>` : ''}</td>`; };
    app.innerHTML = `${bar('근무일정', '<button type="button" class="btn" id="at-print">인쇄</button><button type="button" class="btn" id="ro-leave">휴가 넣기</button><button type="button" class="btn main" id="ro-fill">근무일정 한꺼번에 넣기</button>')}
      ${line(`${find('직원')}${box('job', '직종', [['', '전체']].concat(jobs))}${box('who', '근무', [['', '전체'], ['desk', '정한 시간'], ['visit', '방문']])}${LTC.ui.modeBox('roster')}`, `${rows.length}명`)}
      ${LTC.ui.mode('roster') === 'cal' ? planCal(ym, rows) : `<div class="scroll bd-wrap"><table class="bd v2 sc-g ros" data-sort-keep><colgroup><col style="width:88px"><col style="width:96px"><col style="width:64px"></colgroup><thead><tr><th scope="col" class="bd-name">직원</th><th scope="col">직종</th><th scope="col">근무일</th>${D.map((d) => `<th scope="col" class="dd ${cls(d)}"${A.holiday(d) ? ` title="${esc(A.holiday(d))}"` : ''}>${Number(d.slice(8))}<small>${DAYS[A.dow(d)]}</small></th>`).join('')}</tr></thead>
      <tbody>${rows.map((r) => `<tr><th scope="row" class="bd-name">${K.staffLink(r.s.id, r.s.name, 'work')}</th><td class="nw">${esc(jobOf(r.s))}</td>${desk(r.s) ? click(`fill=${r.s.id}`, A.rosterDays(r.m) ? cell('done', `${A.rosterDays(r.m)}일`) : cell('todo', '정하기')) : `<td class="nw">${A.rosterDays(r.m) ? `${A.rosterDays(r.m)}일` : '–'}</td>`}${r.m.days.map((x) => one(r, x)).join('')}</tr>`).join('') || `<tr class="bd-none"><td colspan="${D.length + 3}">조건에 맞는 직원이 없습니다.</td></tr>`}</tbody></table></div>`}
      <p class="hint bd-legend">${LTC.ui.mode('roster') === 'cal' ? '' : '근: 근무, 휴: 휴가, 반: 반차, 밑줄: 유급휴일 근무. '}초록은 출퇴근을 적은 날, 노랑은 적지 않은 날입니다. 요양보호사는 수급자 방문 일정에서 저절로 들어옵니다.${base === null ? '' : ` 월 기준 근무시간은 ${base}시간입니다.`}</p>${K.DIALOG}`;
  }
  /* 칸 하나: 휴가는 휴가 기록, 방문은 그날 방문, 나머지는 그날 근무를 정하는 창 */
  function openCell(id, d) {
    const s = staffOf(id), x = A.day(s, store.data, d, K.today()); if (x.leave && x.leave.pause && x.st === 'leave') { LTC.ui.goTo(`${LTC.ui.link('staff')}?sel=${encodeURIComponent(id)}&tab=pause`); return; } if (x.leave && x.st === 'leave') { LTC.notesUI.open('staff', id, 'leave', x.leave.id); return; } if (x.visit) { openVisits(s, d); return; }
    const ch = A.changeOf(store.data, id, d), w = A.planFor(store.data, id, d) || A.setOf(store.data, id) || { from: '09:00', to: '18:00', rest: 60 }, on = !!A.planFor(store.data, id, d), rest = String(w.rest), opts = REST.some(([k]) => k === rest) ? REST : REST.concat([[rest, `${rest}분`]]);
    K.win(`${s.name} ${K.dayText(d)} 근무`, `<dl class="cp-sum"><div><dt>정한 시간</dt><dd>${x.from ? `${x.from} ~ ${x.to}` : esc(x.why || '없음')}</dd></div><div><dt>출퇴근</dt><dd>${x.in ? `${x.in} ~ ${x.out || ''}` : '적기 전'}</dd></div>${x.leave ? `<div><dt>휴가</dt><dd>${esc(x.leave.kind)}</dd></div>` : ''}${A.holiday(d) ? `<div><dt>유급휴일</dt><dd>${esc(A.holiday(d))}</dd></div>` : ''}</dl>
      ${K.radios('on', [['1', '일하는 날'], ['', '쉬는 날']], on || !ch ? '1' : '', '근무')}
      <div class="grid2"><label class="f">나오는 시각<input type="time" name="from" value="${w.from}"></label><label class="f">들어가는 시각<input type="time" name="to" value="${w.to}"></label><label class="f">휴게시간${select(opts, rest, { name: 'rest' })}</label><label class="f">마지막 날<input type="date" name="last" value="${d}" min="${d}"></label></div>
      <label class="f">까닭<textarea name="memo" rows="2">${esc((ch || {}).memo || '')}</textarea></label>
      <p class="hint">늘 일하는 요일과 시간은 ‘늘 일하는 시간’에서 바꿉니다. 여기서는 이날만 바뀌고, 마지막 날을 고르면 그날까지 바뀝니다. 연차는 ‘휴가 넣기’로 넣으세요.</p>${K.flow(K.go('labor', '근로계약') + `<button type="button" class="link" id="ro-set">늘 일하는 시간</button>`, (d <= K.today() ? '<button type="button" class="link" id="ro-time">출퇴근 적기</button>' : '') + K.go('attend?v=holi', '유급휴일 근무'))}`, `${ch ? '<button type="button" class="btn danger" id="ro-del">정한 요일대로 되돌리기</button>' : ''}${K.SAVE}`, (form, v, dlg) => {
      const done = (t) => { store.save(); dlg.close(); render(); toast(t); }, sync = () => { const off = !form.querySelector('[name=on][value="1"]').checked; ['from', 'to', 'rest'].forEach((n) => { v(n).disabled = off; }); }; sync(); form.addEventListener('change', sync);
      form.addEventListener('click', (e) => { const i = e.target.id; if (i === 'ro-set') { dlg.close(); openSet(id); } if (i === 'ro-time') { dlg.close(); openTime(id, d); } if (i === 'ro-del') { A.change(store.data, id, d, null); done('정한 요일대로 되돌렸습니다.'); } });
      form.addEventListener('submit', () => {
        const off = !form.querySelector('[name=on][value="1"]').checked, last = v('last').value || d, rec = { off, from: v('from').value, to: v('to').value, rest: v('rest').value, memo: v('memo').value }; if (!off && (!A.isTime(rec.from) || !A.isTime(rec.to) || rec.from === rec.to)) { toast('나오는 시각과 들어가는 시각을 확인해 주세요.'); return; }
        if (last < d || last > A.plus(d, 92)) { toast('마지막 날은 첫날부터 석 달 안에서 골라 주세요.'); return; } let n = 0; for (let x2 = d; x2 <= last; x2 = A.plus(x2, 1)) { A.change(store.data, id, x2, rec); n += 1; } done(`${n}일의 근무를 정했습니다.`);
      });
    });
  }
  function openVisits(s, d) {
    const l = A.plansOf(store.data, s.id, d.slice(0, 7)).filter((p) => p.date === d).sort((a, b) => (a.time || '99').localeCompare(b.time || '99')), name = (id) => (store.data.clients.find((c) => c.id === id) || {}).name || '';
    K.win(`${s.name} ${K.dayText(d)} 방문`, `<table class="flowlog" data-sort-keep><thead><tr><th scope="col">시간</th><th scope="col">수급자</th><th scope="col">급여</th><th scope="col">급여기록</th></tr></thead><tbody>${l.map((p) => `<tr><td class="nw">${p.time ? `${esc(p.time)} ~ ${LTC.schedule.endText(p)}` : '시간 미정'}</td><td class="nw">${K.nameLink(p.clientId, name(p.clientId))}</td><td class="nw">${esc((LTC.SERVICES[p.service] || {}).label || '')}</td><td class="nw">${p.done ? (p.from ? `${esc(p.from)} ~ ${esc(p.to || '')}` : '기록함') : d < K.today() ? '기록 없음' : '예정'}</td></tr>`).join('')}</tbody></table>${K.flow(K.go('schedule?v=staff', '요양보호사별 일정'), `<a href="${link('schedule?v=day')}&d=${d}">하루 일정에서 고치기</a>`)}`, '');
  }
  /* 한 달 근무를 달력에서 한꺼번에: 근무시간을 고르고 날짜를 체크하면 그 시간이 들어간다 */
  const desk = (s) => (s.job || 'caregiver') !== 'caregiver' || !!A.setOf(store.data, s.id);
  function openFill(id) {
    const pool = (m) => team(m).filter(desk).sort(K.byName); let ym = LTC.ui.ym, who = id || (pool(ym).find((s) => s.job === 'social') || pool(ym)[0] || {}).id; if (!who) { toast('근무시간을 정할 직원이 없습니다. 요양보호사 근무는 방문 일정에서 저절로 들어옵니다.'); return; }
    const T = A.shifts(store.data).slice(0, 6), draft = {}, was = {}, text = (w) => `${w.from} ~ ${w.to}`, part = (k) => { const [from, to, rest] = k.split('|'); return { from, to, rest: Number(rest) }; };
    const load = () => { const k = `${who}|${ym}`; if (!draft[k]) { draft[k] = {}; was[k] = {}; const s = staffOf(who); A.daysIn(ym).forEach((d) => { if (!A.here(s, d)) return; const p = A.planFor(store.data, who, d); draft[k][d] = was[k][d] = p ? { from: p.from, to: p.to, rest: p.rest } : null; }); } return draft[k]; };
    const dirty = () => Object.keys(draft).filter((k) => Object.keys(draft[k]).some((d) => !A.same(draft[k][d], was[k][d])));
    K.win('근무일정 한꺼번에 넣기', `<div class="ff-top"><label class="f">직원${select(pool(ym).map((s) => [s.id, `${s.name} (${jobOf(s)})`]), who, { name: 'who' })}</label><span class="at-day"><button type="button" data-ffm="-1" aria-label="앞달">‹</button><b id="ff-ym"></b><button type="button" data-ffm="1" aria-label="다음 달">›</button></span></div>
      <fieldset class="ff-shift"><legend>넣을 근무시간</legend><div class="chips">${T.map((k, i) => { const w = part(k); return `<label class="check"><input type="radio" name="shift" value="${k}"${i ? '' : ' checked'}> ${text(w)} <small>휴게 ${w.rest}분</small></label>`; }).join('')}<label class="check"><input type="radio" name="shift" value=""> 다른 시간</label></div>
        <div class="ff-own" hidden><label class="f">나오는 시각<input type="time" name="from" value="09:00"></label><label class="f">들어가는 시각<input type="time" name="to" value="13:00"></label><label class="f">휴게시간${select(REST, '30', { name: 'rest' })}</label></div></fieldset>
      <div class="ff-bar"><button type="button" class="btn small" data-ffa="week">평일 모두 체크</button><button type="button" class="btn small" data-ffa="none">모두 풀기</button><b id="ff-sum" role="status"></b></div>
      <div id="ff-cal"></div>
      <fieldset class="nt-checks" id="ff-also"><legend>똑같이 넣을 직원</legend><div></div></fieldset>
      <p class="hint">체크한 날에 고른 시간이 들어가고, 풀면 쉬는 날이 됩니다. 다른 시간으로 바꾸려면 시간을 고른 뒤 그날을 다시 누르세요. 이미 적은 출퇴근은 바뀌지 않습니다.</p>`, K.SAVE, (form, v, dlg) => {
      const $f = (q) => form.querySelector(q), now = () => { const k = (form.querySelector('[name=shift]:checked') || {}).value; return k ? part(k) : { from: v('from').value, to: v('to').value, rest: Number(v('rest').value) }; };
      const good = (w) => { if (A.isTime(w.from) && A.isTime(w.to) && w.from !== w.to) return true; toast('나오는 시각과 들어가는 시각을 넣어 주세요.'); return false; };
      const full = (d) => { const l = A.day(staffOf(who), store.data, d, K.today()).leave; return l && l.kind !== '반차' ? l : null; };
      function draw() {
        const m = load(), D = A.daysIn(ym), lead = (A.dow(D[0]) + 6) % 7, cells = Array.from({ length: lead }, () => '').concat(D), base = A.baseHours(ym), on = D.filter((d) => m[d] && !full(d)); while (cells.length % 7) cells.push('');
        const live = (n) => D.filter((d) => A.dow(d) === n && m[d] !== undefined && !full(d)), box1 = (d) => { const hol = A.holiday(d), w = m[d], l = full(d), c = `${A.dow(d) === 0 || hol ? 'sun' : A.dow(d) === 6 ? 'sat' : ''}`, no = `<b class="${c}">${Number(d.slice(8))}</b>${hol ? `<small class="sun">${esc(hol)}</small>` : ''}`;
          if (w === undefined || l) return `<td class="off"><span class="ff-d">${no}</span><span class="ff-t">${l ? esc(l.kind) : '근무 전·퇴사 뒤'}</span></td>`;
          return `<td class="${w ? 'on' : ''}"><label><span class="ff-d"><input type="checkbox" data-ffd="${d}"${w ? ' checked' : ''} aria-label="${K.dayText(d)}">${no}</span><span class="ff-t">${w ? text(w) : ''}</span></label></td>`; };
        $f('#ff-ym').textContent = monthLabel(ym); $f('#ff-sum').textContent = `근무 ${on.length}일, ${A.hoursText(on.reduce((a, d) => a + A.span(m[d].from, m[d].to, m[d].rest), 0))}${base === null ? '' : ` / 월 기준 ${base}시간`}`;
        $f('#ff-cal').innerHTML = `<table class="ff-cal" data-nonum><thead><tr>${[1, 2, 3, 4, 5, 6, 0].map((i) => [DAYS[i], i]).map(([n, i]) => `<th scope="col" class="${i === 0 ? 'sun' : i === 6 ? 'sat' : ''}"><label><input type="checkbox" data-ffw="${i}"${live(i).length && live(i).every((d) => m[d]) ? ' checked' : ''} aria-label="${n}요일 모두"> ${n}</label></th>`).join('')}</tr></thead><tbody>${Array.from({ length: cells.length / 7 }, (_, r) => `<tr>${cells.slice(r * 7, r * 7 + 7).map((d) => (d ? box1(d) : '<td class="no"></td>')).join('')}</tr>`).join('')}</tbody></table>`;
        const more = pool(ym).filter((s) => s.id !== who), keep = Array.from(form.querySelectorAll('[name=also]:checked')).map((b) => b.value); $f('#ff-also').hidden = !more.length; $f('#ff-also div').innerHTML = more.map((s) => `<label class="check"><input type="checkbox" name="also" value="${s.id}"${keep.includes(s.id) ? ' checked' : ''}> ${esc(s.name)}</label>`).join('');
      }
      const again = (q) => { draw(); const b = $f(q); if (b) b.focus(); };
      form.addEventListener('change', (e) => {
        const t = e.target, m = load(); if (t.name === 'who') { who = t.value; form.querySelectorAll('[name=also]').forEach((b) => { b.checked = false; }); draw(); return; } if (t.name === 'shift') { $f('.ff-own').hidden = !!t.value; return; }
        const w = now();
        if (t.dataset.ffd) { const d = t.dataset.ffd, swap = m[d] && !A.same(m[d], w); if ((!m[d] || swap) && !good(w)) { draw(); return; } m[d] = m[d] && !swap ? null : w; again(`[data-ffd="${d}"]`); return; }
        if (t.dataset.ffw) { if (t.checked && !good(w)) { draw(); return; } Object.keys(m).forEach((d) => { if (String(A.dow(d)) === t.dataset.ffw && !full(d) && !(t.checked && A.holiday(d))) m[d] = t.checked ? w : null; }); again(`[data-ffw="${t.dataset.ffw}"]`); }
      });
      form.addEventListener('click', (e) => {
        const b = e.target.closest('[data-ffm],[data-ffa]'); if (!b) return; if (b.dataset.ffm) { const x = new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1 + Number(b.dataset.ffm), 1)).toISOString().slice(0, 7); if (!pool(x).some((s) => s.id === who)) { toast('이 직원이 근무하지 않는 달입니다.'); return; } ym = x; draw(); return; }
        const m = load(), w = now(), week = b.dataset.ffa === 'week'; if (week && !good(w)) return; Object.keys(m).forEach((d) => { if (!full(d) && (!week || (A.dow(d) % 6 && !A.holiday(d)))) m[d] = week ? w : null; }); draw();
      });
      form.addEventListener('submit', () => {
        const cur = load(), also = Array.from(form.querySelectorAll('[name=also]:checked')).map((b) => b.value), keys = dirty(), names = new Set(); let n = 0;
        keys.forEach((k) => { const c = A.fill(store.data, k.split('|')[0], draft[k]); if (c) { n += c; names.add(k.split('|')[0]); } });
        also.forEach((x) => { const s = staffOf(x), want = {}; Object.keys(cur).forEach((d) => { if (A.here(s, d)) want[d] = cur[d]; }); const c = A.fill(store.data, x, want); if (c) { n += c; names.add(x); } });
        if (!n) { toast('바뀐 날이 없습니다.'); return; } store.save(); dlg.close(); render(); toast(`${names.size}명의 근무 ${n}일을 저장했습니다.`);
      });
      draw();
    });
  }
  function pickLeave() {
    const l = team(LTC.ui.ym).sort(K.byName); if (!l.length) { toast('근무 중인 직원이 없습니다.'); return; }
    K.win('휴가 넣기', `<label class="f">쉬는 직원${select([['', '고르기']].concat(l.map((s) => [s.id, s.name])), '', { name: 'who' })}</label>`, '<button type="submit" class="btn main">다음</button>', (form, v, dlg) => form.addEventListener('submit', () => { const id = v('who').value; if (!id) { toast('직원을 골라 주세요.'); return; } dlg.close(); LTC.notesUI.open('staff', id, 'leave', ''); }));
  }
  function printPlan() {
    const ym = LTC.ui.ym, months = Array.from(new Set(Object.keys(store.data.months || {}).concat(ym, K.today().slice(0, 7)))).sort().reverse(), pool = (v) => team(v.ym).filter((s) => !v.who || (v.who === 'visit') === A.isVisitor(s, store.data, v.ym)).sort((a, b) => A.isVisitor(a, store.data, v.ym) - A.isVisitor(b, store.data, v.ym) || K.byName(a, b));
    LTC.print.open({ title: '근무일정표 인쇄', start: { ym, who: f.who }, fields: () => [['ym', '달', months.map((m) => [m, monthLabel(m)])], ['who', '직원', [['', '모두'], ['desk', '정한 시간에 일하는 직원'], ['visit', '방문하는 직원']]]],
      jobs: (v) => { const h = LTC.papers.rosterGrid(store.data, v.ym, K.today(), pool(v)); return h ? [() => h] : []; }, none: () => '이달에 정해진 근무가 없습니다. 다른 달을 골라 주세요.', sign: false });
  }

  /* ---- 유급휴일 근무: 이월할 수 있는 시간과 쓸 날 ---- */
  const HST = { calc: ['none', '달이 끝나면 계산'], under: ['none', '넘은 시간 없음'], todo: ['todo', '쓸 날 정하기'], lost: ['none', '해가 지남'] };
  const year = () => f.year || K.today().slice(0, 4), holiRows = () => A.holidayRows(store.data, year(), K.today());
  function holiView() {
    const now = K.today().slice(0, 4), all = holiRows(), rows = all.filter((r) => hit(r.s.name) && (!f.todo || (f.todo === 'yes') === (r.st === 'todo'))); f.year = year();
    app.innerHTML = `${bar('유급휴일 근무', '<button type="button" class="btn" id="at-print">인쇄</button><button type="button" class="btn main" id="ho-add">직접 넣기</button>')}
      ${line(`${find('직원')}${box('year', '연도', A.years.filter((y) => y <= now).reverse().map((y) => [y, y]))}${box('todo', '할 일', [['', '전체'], ['yes', '쓸 날 정할 것'], ['no', '없음']])}`, `${rows.length}건`)}
      ${K.table(['근무일자(유급휴일)', '직원', '직종', '그날 근무', '월 기준', '실 근무시간', '이월 가능시간', '사용 예정 일자'], rows.map((r) => `<tr>${r.id ? click(`holi=${r.id}`, cell('done', K.dayText(r.date), A.holiday(r.date))) : `<td>${K.dayText(r.date)} <span class="mut">${esc(A.holiday(r.date))}</span></td>`}<th scope="row">${K.staffLink(r.s.id, r.s.name, 'work')}</th><td>${esc(jobOf(r.s))}</td><td>${r.worked ? A.hoursText(r.worked) : '–'}</td><td>${A.hoursText(r.base)}</td><td>${A.hoursText(r.real)}${r.paid ? ` <span class="mut">(연차 ${A.hoursText(r.paid)})</span>` : ''}</td><td>${r.carry && r.st !== 'calc' ? `<b>${A.hoursText(r.carry)}</b>` : '–'}</td>${r.st === 'used' ? click(`use=${r.s.id}|${r.date}`, cell('done', K.dayText(r.use.date))) : r.st === 'todo' ? click(`use=${r.s.id}|${r.date}`, cell(...HST.todo)) : `<td>${cell(...HST[r.st])}</td>`}</tr>`),
        { none: all.length ? '조건에 맞는 근무가 없습니다.' : `${year()}년 유급휴일에 일한 기록이 없습니다. 출퇴근이나 방문 기록이 있으면 저절로 나옵니다.`, hint: '유급휴일에 일해 월 기준 근무시간을 넘은 시간은, 휴일마다 8시간까지 같은 해의 다른 날 근무시간으로 넘길 수 있습니다. 나누어 쓰지 못합니다. 근로자대표와 서면으로 합의한 종이를 함께 보관하세요.' })}${K.DIALOG}`;
  }
  function openUse(id, date) {
    const s = staffOf(id), r = holiRows().find((x) => x.s.id === id && x.date === date), u = r && r.use; if (!r) return;
    K.win(`${s.name} 유급휴일 근무`, `<dl class="cp-sum"><div><dt>일한 유급휴일</dt><dd>${K.dayText(date)} ${esc(A.holiday(date))}</dd></div><div><dt>월 기준</dt><dd>${A.hoursText(r.base)}</dd></div><div><dt>실 근무시간</dt><dd>${A.hoursText(r.real)}</dd></div><div class="todo"><dt>이월 가능시간</dt><dd>${A.hoursText(r.carry)}</dd></div></dl>
      <label class="f"><span>사용 예정 일자 <b class="req">*</b></span><input type="date" name="day" value="${u ? u.date : ''}" min="${A.plus(date, 1)}" max="${date.slice(0, 4)}-12-31"></label><p class="hint">저장하면 이날이 ‘유급휴일 대체’ 휴가로 들어가 근무일정과 연차·휴가에도 나옵니다. 연차 날수는 줄지 않습니다.</p>${K.flow(K.go('attend', '출퇴근·근무일지'), K.go('attend?v=plan', '근무일정') + K.go('board?g=s-leave', '연차·휴가'))}`, `${u ? '<button type="button" class="btn danger" id="ho-off">정한 날 지우기</button>' : ''}${K.SAVE}`, (form, v, dlg) => {
      const list = () => store.data.snotes || [], done = (t) => { store.save(); dlg.close(); render(); toast(t); };
      form.addEventListener('submit', () => {
        const d = v('day').value; if (!d) { toast('쓸 날을 골라 주세요.'); return; } if (d <= date || d.slice(0, 4) !== date.slice(0, 4)) { toast('일한 날 뒤, 같은 해 안에서 골라 주세요.'); return; }
        const on = list().find((n) => n.type === 'leave' && n.clientId === id && (!u || n.id !== u.id) && d >= n.date && d <= LTC.leave.lastOf(n)); if (on && (on.kind !== '유급휴일 대체' || (on.x || {}).holi)) { toast(`이날은 이미 ${on.kind}(으)로 쉽니다.`); return; }
        const rec = LTC.notes.clean(Object.assign({ id: store.id(), type: 'leave', clientId: id, staffId: '' }, on || u || {}, { date: d, kind: '유급휴일 대체', text: (on || u || {}).text || `${K.dayText(date)} ${A.holiday(date)} 근무`, x: Object.assign({}, (on || u || {}).x, { holi: date, to: '' }) }));
        store.data.snotes = list().filter((n) => n.id !== rec.id && !(u && n.id === u.id)).concat(rec); done('쓸 날을 정했습니다.');
      });
      if (u) form.querySelector('#ho-off').addEventListener('click', async () => { if (!(await LTC.links.ask({ title: `${u.date}에 쉬기로 한 것을 지울까요?`, sections: LTC.links.note(store.data, u, 'staff') }))) return; store.data.snotes = list().filter((n) => n.id !== u.id); done('정한 날을 지웠습니다.'); });
    });
  }
  /* 출퇴근이나 방문 기록이 없는 달의 유급휴일 근무를 손으로 넣는다 */
  function openHoli(id) {
    const old = (store.data.holwork || []).find((h) => h.id === id), y = year(), days = A.holidaysIn(y).filter((d) => d <= K.today()), hr = (n) => (n ? String(Math.round(n / 6) / 10) : '');
    K.win(`유급휴일 근무 ${old ? '고치기' : '넣기'}`, `<div class="grid2"><label class="f"><span>직원 <b class="req">*</b></span>${select([['', '고르기']].concat(store.data.staff.slice().sort(K.byName).map((s) => [s.id, s.leave ? `${s.name} (퇴사)` : s.name])), old ? old.staffId : '', { name: 'who' })}</label><label class="f"><span>일한 유급휴일 <b class="req">*</b></span>${select([['', '고르기']].concat(days.map((d) => [d, `${K.dayText(d)} ${A.holiday(d)}`])), old ? old.date : '', { name: 'day' })}</label>
      <label class="f"><span>그달 실 근무시간 <b class="req">*</b></span><input type="number" name="real" min="0" max="400" step="0.5" value="${old ? hr(old.real) : ''}"></label><label class="f"><span>이월 가능시간 (8시간까지) <b class="req">*</b></span><input type="number" name="carry" min="0" max="8" step="0.5" value="${old ? hr(old.carry) : ''}"></label></div><p class="hint" id="ho-base">출퇴근이나 방문 기록이 있는 달은 저절로 계산되므로 넣지 않아도 됩니다.</p>`, `${old ? '<button type="button" class="btn danger" id="ho-del">지우기</button>' : ''}${K.SAVE}`, (form, v, dlg) => {
      const list = () => store.data.holwork || [], done = (t) => { store.save(); dlg.close(); render(); toast(t); }, base = () => (v('day').value ? A.baseHours(v('day').value.slice(0, 7)) : 0);
      form.addEventListener('input', (e) => { if (!['real', 'day'].includes(e.target.name) || !base()) return; form.querySelector('#ho-base').textContent = `이달의 월 기준 근무시간은 ${base()}시간입니다.`; if (v('real').value) v('carry').value = String(Math.max(0, Math.min(8, Number(v('real').value) - base()))); });
      form.addEventListener('submit', () => {
        const who = v('who').value, d = v('day').value, real = Number(v('real').value) * 60, carry = Number(v('carry').value) * 60; if (!who || !d) { toast(who ? '일한 유급휴일을 골라 주세요.' : '직원을 골라 주세요.'); return; } if (!(real > 0)) { toast('그달 실 근무시간을 넣어 주세요.'); return; }
        if (carry > 480 || carry > Math.max(0, real - base() * 60)) { toast(`이월 가능시간은 월 기준 ${base()}시간을 넘은 만큼, 8시간까지입니다.`); return; } if (list().some((h) => h.id !== id && h.staffId === who && h.date === d)) { toast('이 직원의 이날 기록이 이미 있습니다.'); return; }
        store.data.holwork = list().filter((h) => h.id !== id).concat({ id: old ? id : store.id(), staffId: who, date: d, real, carry }); done('저장했습니다.');
      });
      if (old) form.querySelector('#ho-del').addEventListener('click', async () => { if (!(await LTC.links.ask({ title: `${old.date} 유급휴일 근무 기록을 지울까요?`, sections: LTC.links.list('이 근무로 정한 쉬는 날', LTC.links.STAY, (store.data.snotes || []).filter((n) => n.type === 'leave' && n.clientId === old.staffId && (n.x || {}).holi === old.date).map((n) => ({ d: n.date, t: n.kind }))).concat(LTC.links.any(store.data, old)) }))) return; store.data.holwork = list().filter((h) => h.id !== id); done('지웠습니다.'); });
    });
  }
  function printHoli() {
    const now = K.today().slice(0, 4);
    LTC.print.open({ title: '유급휴일 근무 관리대장 인쇄', start: { year: year() }, fields: () => [['year', '연도', A.years.filter((y) => y <= now).reverse().map((y) => [y, y])]], jobs: (v) => [() => LTC.papers.holidayBook(store.data, v.year, A.holidayRows(store.data, v.year, K.today()))], none: () => '', sign: false });
  }

  start(VIEW === 'plan' ? planView : VIEW === 'holi' ? holiView : view);
  app.addEventListener('change', (e) => { if (e.target.id === 'at-date') move(e.target.value); });
  K.clicks({ pcal: (id) => { one = id; render(); }, fill: openFill, cell: (v) => openCell(...v.split('|')), use: (v) => openUse(...v.split('|')), holi: openHoli, set: openSet, time: (id) => openTime(id, at), month: (id) => { if (staffOf(id)) openMonth(id, at.slice(0, 7)); }, plan: () => { LTC.ui.goTo(link('schedule?v=staff')); }, log: (v) => { const [id, d] = v.split('|'), r = A.logOf(store.data, id, d); LTC.notesUI.open('staff', id, 'log', r ? r.id : '', { date: d }); } },
    { 'at-prev': () => move(A.plus(at, -1)), 'at-next': () => move(A.plus(at, 1)), 'at-today': () => move(K.today()), 'at-many': openMany, 'at-print': () => (VIEW === 'plan' ? printPlan() : VIEW === 'holi' ? printHoli() : openPrint()), 'ro-leave': pickLeave, 'ro-fill': () => openFill(''), 'ho-add': () => openHoli('') });
})();
