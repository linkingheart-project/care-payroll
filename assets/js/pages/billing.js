/* 급여청구: 청구 전체 현황 · 일정·청구 비교. 왼쪽에서 오른쪽으로 일정 → 기록 → 청구 → 본인부담금 순서로 보고, 누르면 그 자료로 간다 */
(() => {
  const LTC = window.LTC, { store, SERVICES } = LTC, L = LTC.billing, K = LTC.kit;
  const { app, bar, esc, won, start, render, empty, link, monthLabel, toast, select } = LTC.ui, { cell, click } = K;
  const VIEW = (/[?&]v=(diff|notice)\b/.exec(location.search) || [])[1] || 'home', T = LTC.notice, esq = encodeURIComponent;
  const f = { q: '', todo: '', grade: '', svc: '', who: '' }, { box, find, hit, line } = K.filters(f);
  const KINDS = Object.entries(SERVICES).filter(([, s]) => s.kind === 'visit').map(([k, s]) => [k, s.label]), label = (k) => (SERVICES[k] || {}).label || k;
  const load = (ym) => { const m = LTC.ui.month(), cl = {}; store.data.clients.forEach((c) => { cl[c.id] = c; }); const chk = {}; LTC.precheck.all(store.data, ym, K.today(), m).forEach((o) => { (chk[o.clientId] = chk[o.clientId] || []).push(o); }); return { chk, cmp: L.compare(store.data, ym, K.today(), m), pay: L.monthRows(store.data, ym, m), cl, late: ym < K.today().slice(0, 7) }; };
  const none = `이달 일정이나 청구자료가 없습니다. <a href="${link('schedule')}">일정</a>을 넣거나 <a href="${link('claims')}">청구자료</a>를 올리세요.`;
  const carers = (list) => [['', '전체']].concat(Array.from(new Set(list.flatMap((x) => Object.keys(x.staff)).filter(Boolean))).map((id) => [id, K.staffName(id)]).filter((x) => x[1]).sort((a, b) => a[1].localeCompare(b[1], 'ko')));
  const gapText = (x) => (x.state === 'same' ? '맞음' : x.state === 'noplan' ? '일정 없음' : x.state === 'noclaim' ? '청구 없음' : `${Math.abs(x.gap)}회 ${x.gap > 0 ? '많음' : '적음'}`);
  // 일정을 넣지 않은 달이나 아직 청구하지 않은 이달은 틀린 것이 아니라 비어 있는 것이다
  const gapCell = (x, late) => (x.state === 'same' ? cell('done', '맞음') : x.state === 'diff' ? cell('soon', `청구가 ${gapText(x)}`) : x.state === 'noclaim' ? cell(late ? 'soon' : 'none', late ? '청구 없음' : '청구 전') : cell('none', '일정 없음'));

  function homeView(ym) {
    const { cmp, pay, cl, late, chk } = load(ym), keep = K.keeperMap(), ids = Array.from(new Set(cmp.map((x) => x.clientId).concat(pay.map((r) => r.id))));
    const sent = {}; T.rows(store.data, ym, K.today()).forEach((r) => { sent[r.id] = r; });
    const rows = ids.map((id) => { const l = cmp.filter((x) => x.clientId === id), s = (k) => LTC.sum(l, (x) => x[k]); return { id, c: cl[id] || { name: '' }, l, plan: s('plan'), done: s('done'), miss: s('miss'), claim: s('claim'), diff: l.filter((x) => x.state === 'diff' || (late && x.state === 'noclaim')), pay: pay.find((r) => r.id === id) }; }).map((r) => Object.assign(r, { chk: chk[r.id] || [], todo: r.miss > 0 || !!(chk[r.id] || []).length || (r.plan > 0 && r.diff.length > 0) || !!(r.pay && r.pay.left > 0 && late) }))
      .filter((r) => hit(r.c.name, r.l.flatMap((x) => Object.keys(x.staff)).map(K.staffName).join(' ')) && (!f.grade || r.c.grade === f.grade) && (!f.svc || r.l.some((x) => x.service === f.svc)) && (!f.who || keep[r.id] === f.who) && (!f.todo || (f.todo === 'yes') === r.todo)).sort((a, b) => K.byName(a.c, b.c));
    if (!ids.length) return empty(none);
    const wk = Array.from(new Set(ids.map((id) => keep[id]).filter(Boolean))).map((id) => [id, K.staffName(id)]), src = cmp.some((x) => x.src), money = (p) => (!p || (p.self <= 0 && p.paid <= 0) ? cell('none', '낼 돈 없음') : p.due <= 0 && p.paid <= 0 ? cell('done', won(p.self), '급여에서 공제') : p.left <= 0 ? cell('done', won(p.due), '받음') : cell(late ? 'over' : 'todo', won(p.left), p.paid ? '덜 받음' : late ? '미납' : '입금 전'));
    return `${line(`${find('수급자, 요양보호사')}${box('todo', '할 일', [['', '전체'], ['yes', '있음'], ['no', '없음']])}${box('grade', '등급', K.GRADE())}${box('svc', '급여', [['', '전체']].concat(KINDS))}${wk.length ? box('who', '담당', [['', '전체']].concat(wk)) : ''}`, `${rows.length}명`)}
      ${K.table(['수급자', '등급', '급여', '일정', '급여기록', '청구 전 점검', '급여내역 안내', src ? '청구자료' : '서비스 실적', '본인부담금', '담당'], rows.map((r) => `<tr><th scope="row">${K.nameLink(r.id, r.c.name)}</th><td>${esc(K.gradeOf(r.c))}</td><td>${r.l.map((x) => esc(label(x.service))).join(', ')}</td>
        ${click(`go=schedule?v=client&c=${r.id}`, r.plan ? cell('done', `${r.plan}회`) : cell(late ? 'none' : 'todo', '일정 없음'))}${click(`go=schedule?v=${r.miss ? 'miss' : 'record'}&c=${r.id}`, !r.plan ? cell('none', '–') : r.miss ? cell('soon', `기록 없음 ${r.miss}회`, `${r.done}/${r.plan}회 씀`) : cell(r.done ? 'done' : 'none', r.done === r.plan ? '모두 있음' : r.done ? `${r.done}/${r.plan}회 씀` : '예정', r.done && r.done < r.plan ? '나머지는 예정' : ''))}
        ${click(`go=schedule?v=check&c=${r.id}`, !r.plan ? cell('none', '–') : r.chk.length ? cell(r.chk.some((o) => o.lv === 'over') ? 'over' : 'soon', `${r.chk.length}건`, LTC.precheck.RULES[r.chk[0].rule][0]) : cell('done', '이상 없음'))}${click('go=billing?v=notice', sentCell(sent[r.id]))}${click(`diff=${r.id}`, !r.claim ? cell(late ? 'soon' : 'none', late ? '청구 없음' : '청구 전') : !r.plan ? cell('none', `${r.claim}회`, '견줄 일정 없음') : r.diff.length ? cell('soon', `차이 ${r.diff.length}건`, r.diff.length === 1 ? gapText(r.diff[0]) : '') : cell('done', '맞음', `${r.claim}회`))}${click(`go=copay?pay=${r.id}`, money(r.pay))}<td>${esc(K.staffName(keep[r.id]) || '–')}</td></tr>`),
      { hint: '왼쪽부터 일정, 기록, 점검, 안내, 청구, 본인부담금 순서입니다. 앞 칸이 맞아야 다음 칸으로 넘어갑니다. 칸을 누르면 그 자료가 열립니다.' })}`;
  }

  function diffView(ym) {
    const { cmp, cl, late } = load(ym); if (!cmp.length) return empty(none);
    const rows = cmp.filter((x) => hit((cl[x.clientId] || {}).name, Object.keys(x.staff).map(K.staffName).join(' ')) && (!f.grade || (cl[x.clientId] || {}).grade === f.grade) && (!f.svc || x.service === f.svc) && (!f.who || x.staff[f.who]) && (!f.todo || (f.todo === 'yes') === (x.state !== 'same'))).sort((a, b) => K.byName(cl[a.clientId] || { name: '' }, cl[b.clientId] || { name: '' }) || a.service.localeCompare(b.service)), s = (k) => LTC.sum(rows, (x) => x[k]);
    return `${line(`${find('수급자, 요양보호사')}${box('todo', '차이', [['', '전체'], ['yes', '다름'], ['no', '맞음']])}${box('grade', '등급', K.GRADE())}${box('svc', '급여', [['', '전체']].concat(KINDS))}${box('who', '요양보호사', carers(cmp))}`, `${rows.length}줄`)}
      ${K.table(['수급자', '등급', '급여', '일정 횟수', '기록 횟수', '청구 횟수', '급여비용', '본인부담률', '차이'], rows.map((x) => { const c = cl[x.clientId] || {}; return `<tr><th scope="row">${K.nameLink(x.clientId, c.name)}</th><td>${esc(K.gradeOf(c))}</td><td>${esc(label(x.service))}</td><td>${x.plan}회</td><td>${x.done}회${x.miss ? `<small class="neg">기록 없음 ${x.miss}회</small>` : ''}</td><td>${x.claim}회</td><td class="r">${won(x.amount)}</td><td>${K.rateOf(c)}</td>${click(`diff=${x.clientId}`, gapCell(x, late))}</tr>`; }),
      { foot: `<tr><th scope="row" colspan="3">합계</th><td>${s('plan')}회</td><td>${s('done')}회</td><td>${s('claim')}회</td><td class="r">${won(s('amount'))}</td><td colspan="2"></td></tr>`, hint: '청구 횟수와 급여비용은 올린 청구자료에서 옵니다. 청구자료를 올리지 않은 달은 직접 넣은 서비스 실적으로 셉니다. 급여비용에는 중증 가산을 넣지 않았습니다.' })}`;
  }

  /* 급여내역 안내: 그달 급여를 받은 분마다 언제 무엇으로 보냈는지 */
  const day = (d) => `${d.slice(5, 7)}.${d.slice(8)}`, short = (d) => `${Number(d.slice(5, 7))}.${d.slice(8)}`;
  const sentCell = (r) => (!r ? cell('none', '–') : r.st === 'sent' ? cell('done', day(r.recs[0].date), r.recs.length > 1 ? `${r.recs.length}번 보냄` : '') : r.st === 'again' ? cell('soon', '다시 보내기', '못 받음') : r.st === 'app' ? cell('done', T.APP, '따로 안 보내도 됨') : r.st === 'skip' ? cell('none', '가족요양', '안 보내도 됨') : r.st === 'before' ? cell('none', '보내기 전') : cell(r.u, '보내기', `${short(r.by)}까지`));
  const TODO = [['', '전체'], ['over', '기한 지남'], ['soon', '7일 안'], ['yes', '있음'], ['no', '없음']];
  const noticeRows = (ym) => { const keep = K.keeperMap(); return T.rows(store.data, ym, K.today()).filter((r) => { const need = r.st === 'todo' || r.st === 'again'; return hit(r.c.name, r.c.guardian) && (!f.todo || (f.todo === 'yes' ? need : f.todo === 'no' ? !need : r.u === f.todo)) && (!f.grade || r.c.grade === f.grade) && (!f.svc || r.svc.includes(f.svc)) && (!f.who || keep[r.id] === f.who); }); };
  const nextTo = (c) => LTC.notes.prefill('notice', c, store.data, K.today()).x.to;
  function noticeView(ym) {
    const all = T.rows(store.data, ym, K.today()), rows = noticeRows(ym), keep = K.keeperMap(); if (!all.length) return empty(none);
    const wk = Array.from(new Set(all.map((r) => keep[r.id]).filter(Boolean))).map((id) => [id, K.staffName(id)]);
    return `${line(`${find('수급자, 보호자')}${box('todo', '할 일', TODO)}${box('grade', '등급', K.GRADE())}${box('svc', '급여', [['', '전체']].concat(KINDS))}${wk.length ? box('who', '담당', [['', '전체']].concat(wk)) : ''}`, `${rows.length}명`)}
      ${K.table(['수급자', '등급', '받는 분', '방문 횟수', '보낸 날', '방법', '확인'], rows.map((r) => { const x = r.recs[0]; return `<tr><th scope="row">${K.nameLink(r.id, r.c.name, 'pay')}</th><td>${esc(K.gradeOf(r.c))}</td><td>${esc(x ? (x.x || {}).to || '–' : nextTo(r.c))}</td><td>${r.n}회</td>${click(`sent=${r.id}`, sentCell(r))}<td>${x ? esc(x.kind) : '–'}</td>${x ? click(`sent=${r.id}`, (x.x || {}).got === '받음' ? cell('done', '받음') : (x.x || {}).got ? cell('soon', '못 받음') : cell('none', '확인 전')) : '<td>–</td>'}</tr>`; }),
      { hint: '보낸 것을 적는 화면입니다. 여기서 알림톡이나 문자가 나가지는 않습니다. 기록지는 주마다 한 번, 태그로 전송한 급여는 달마다 한 번 드립니다.' })}`;
  }
  /* 한 분에게 그달 보낸 것. 보낸 것이 없으면 바로 쓰는 창이 열린다 */
  function openSent(cid) {
    const ym = LTC.ui.ym, r = T.rows(store.data, ym, K.today()).find((x) => x.id === cid); if (!r) return;
    const write = (id) => LTC.notesUI.open('client', cid, 'notice', id || '', { ym }); if (!r.recs.length) { write(); return; }
    K.win(`${r.c.name} ${monthLabel(ym)} 급여내역 안내`, `<table class="flowlog" data-sort-keep><thead><tr><th scope="col">보낸 날</th><th scope="col">방법</th><th scope="col">받는 분</th><th scope="col">보낸 내용</th><th scope="col">확인</th></tr></thead><tbody>${r.recs.map((x) => `<tr><td><button type="button" class="link" data-rec="${x.id}">${day(x.date)}</button></td><td>${esc(x.kind)}</td><td>${esc((x.x || {}).to || '')}</td><td>${esc(((x.x || {}).what || []).join(', '))}</td><td>${esc((x.x || {}).got || '확인 전')}</td></tr>`).join('')}</tbody></table><p class="hint">보낸 날을 누르면 고칠 수 있습니다.</p>`
      + K.flow(`${K.go(`schedule?v=record&c=${esq(cid)}`, '급여제공기록')}`, `${K.go(`copay?pay=${esq(cid)}`, '본인부담금')}${K.go('eval', '평가 준비')}`), '<button type="button" class="btn main" data-rec="">한 번 더 보낸 것 적기</button>',
    (form) => form.addEventListener('click', (e) => { const b = e.target.closest('[data-rec]'); if (b) { document.getElementById('dlg').close(); write(b.dataset.rec); } }));
  }
  /* 여러 분에게 같은 날 같은 방법으로 보낸 것을 한꺼번에 적는다 */
  function openMany() {
    const ym = LTC.ui.ym, list = noticeRows(ym).filter((r) => ['todo', 'again', 'before'].includes(r.st)), P = LTC.notes.TYPES.notice, what = P.fields.find((x) => x[0] === 'what')[3];
    if (!list.length) { toast('보낼 분이 없습니다.'); return; }
    const last = (store.data.notes || []).filter((r) => r.type === 'notice' && r.kind !== T.APP).sort((a, b) => b.date.localeCompare(a.date))[0], on = ((last || {}).x || {}).what || what.slice(0, 2), staff = store.data.staff.filter((s) => !s.leave).sort(K.byName).map((s) => [s.id, s.name]);
    K.win(`${monthLabel(ym)} 급여내역 안내 한꺼번에 적기`, `<div class="grid2"><label class="f">보낸 날<input type="date" name="date" value="${K.today()}" max="${K.today()}"></label><label class="f">방법${select(P.kinds.filter((k) => k !== T.APP).map((k) => [k, k]), last ? last.kind : '알림톡', { name: 'kind' })}</label><label class="f">보낸 직원${select([['', '고르기']].concat(staff), (last || {}).staffId || '', { name: 'staffId' })}</label></div>
      <fieldset class="nt-checks"><legend>보낸 내용</legend>${what.map((o) => `<label class="check"><input type="checkbox" name="what" value="${esc(o)}"${on.includes(o) ? ' checked' : ''}> ${esc(o)}</label>`).join('')}</fieldset>
      <table class="flowlog nm" data-sort-keep><thead><tr><th scope="col"><label class="check"><input type="checkbox" id="nm-all" checked aria-label="모두 고르기"></label></th><th scope="col">수급자</th><th scope="col">받는 분</th><th scope="col">방문</th></tr></thead><tbody>${list.map((r) => `<tr><td><label class="check"><input type="checkbox" name="pick" value="${r.id}" checked aria-label="${esc(r.c.name)}"></label></td><td>${esc(r.c.name)}</td><td><input type="text" name="to-${r.id}" value="${esc(nextTo(r.c))}" aria-label="${esc(r.c.name)} 받는 분"></td><td>${r.n}회</td></tr>`).join('')}</tbody></table>`, K.SAVE, (form, v, dlg) => {
      form.addEventListener('change', (e) => { if (e.target.id === 'nm-all') form.querySelectorAll('[name=pick]').forEach((b) => { b.checked = e.target.checked; }); else if (e.target.name === 'pick') form.querySelector('#nm-all').checked = !form.querySelector('[name=pick]:not(:checked)'); });
      form.addEventListener('submit', () => {
        const picks = Array.from(form.querySelectorAll('[name=pick]:checked')).map((b) => ({ id: b.value, to: v(`to-${b.value}`).value })), w = Array.from(form.querySelectorAll('[name=what]:checked')).map((b) => b.value);
        if (!v('date').value) { toast('보낸 날을 넣어 주세요.'); return; } if (!w.length) { toast('보낸 내용을 골라 주세요.'); return; } if (!picks.length) { toast('수급자를 골라 주세요.'); return; }
        const n = T.addAll(store.data, { ym, date: v('date').value, kind: v('kind').value, staffId: v('staffId').value, what: w }, picks, store.id); store.save(); dlg.close(); render(); toast(`${n}명을 적었습니다.`);
      });
    });
  }

  /* 한 분의 차이를 요양보호사마다 나눠 본다 */
  function openDiff(cid) {
    const ym = LTC.ui.ym, { cmp, cl, late } = load(ym), list = cmp.filter((x) => x.clientId === cid); if (!list.length) return;
    K.win(`${(cl[cid] || {}).name || ''} ${monthLabel(ym)} 일정과 청구`, list.map((x) => `<h3>${esc(label(x.service))}</h3><div class="df">${gapCell(x, late)}<table class="flowlog" data-sort-keep><thead><tr><th scope="col">요양보호사</th><th scope="col">일정</th><th scope="col">기록</th><th scope="col">청구</th></tr></thead><tbody>${Object.entries(x.staff).sort((a, b) => b[1].claim - a[1].claim).map(([sid, s]) => `<tr${s.plan !== s.claim && x.plan && x.claim ? ' class="off"' : ''}><td>${sid ? K.staffLink(sid, K.staffName(sid)) : '직원 미정'}</td><td>${s.plan}회</td><td>${s.done}회</td><td>${s.claim}회</td></tr>`).join('')}</tbody></table></div>`).join('')
      + K.flow(`${K.go(`schedule?v=client&c=${encodeURIComponent(cid)}`, '일정')}${K.go(`schedule?v=record&c=${encodeURIComponent(cid)}`, '급여제공기록')}`, `${K.go('services', '서비스 실적 고치기')}${K.go(`copay?pay=${encodeURIComponent(cid)}`, '본인부담금')}`));
  }

  start(() => {
    const ym = LTC.ui.ym;
    app.innerHTML = `${bar(VIEW === 'diff' ? '일정·청구 비교' : VIEW === 'notice' ? '급여내역 안내' : '청구 전체 현황', `<button type="button" class="btn" id="bl-print">인쇄</button>${VIEW === 'notice' ? '<button type="button" class="btn main" id="bl-many">한꺼번에 적기</button>' : ''}`)}${VIEW === 'diff' ? diffView(ym) : VIEW === 'notice' ? noticeView(ym) : homeView(ym)}${K.DIALOG}`;
  });
  K.clicks({ go: (v) => { LTC.ui.goTo(link(v)); }, diff: openDiff, sent: openSent }, { 'bl-many': openMany, 'bl-print': () => VIEW === 'notice' ? LTC.print.open({ title: '급여내역 안내 인쇄', start: { ym: LTC.ui.ym }, fields: () => [['ym', '급여 월', Array.from(new Set(L.monthsWith(store.data).concat(LTC.ui.ym))).sort().reverse().map((m) => [m, monthLabel(m)])]], jobs: (v) => { const l = T.rows(store.data, v.ym, K.today()).filter((r) => r.recs.length); return l.length ? [() => LTC.papers.noticeBook(l, v.ym, store.data)] : []; }, none: (v) => `${monthLabel(v.ym)}분으로 보낸 것이 없습니다. 다른 달을 골라 주세요.` }) : LTC.print.table({ title: VIEW === 'diff' ? '일정·청구 비교' : '급여 청구 현황', left: LTC.papers.ymText(LTC.ui.ym) }) });
})();
