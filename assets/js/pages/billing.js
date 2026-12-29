/* 급여청구: 청구 전체 현황 · 일정·청구 비교. 왼쪽에서 오른쪽으로 일정 → 기록 → 청구 → 본인부담금 순서로 보고, 누르면 그 자료로 간다 */
(() => {
  const LTC = window.LTC, { store, SERVICES } = LTC, L = LTC.billing, K = LTC.kit;
  const { app, bar, esc, won, start, render, empty, link, monthLabel } = LTC.ui, { cell, click } = K;
  const VIEW = /[?&]v=diff\b/.test(location.search) ? 'diff' : 'home';
  const f = { q: '', todo: '', grade: '', svc: '', who: '' }, { box, find, hit, line } = K.filters(f);
  const KINDS = Object.entries(SERVICES).filter(([, s]) => s.kind === 'visit').map(([k, s]) => [k, s.label]), label = (k) => (SERVICES[k] || {}).label || k;
  const load = (ym) => { const m = LTC.ui.month(), cl = {}; store.data.clients.forEach((c) => { cl[c.id] = c; }); return { cmp: L.compare(store.data, ym, K.today(), m), pay: L.monthRows(store.data, ym, m), cl, late: ym < K.today().slice(0, 7) }; };
  const none = `이달 일정이나 청구자료가 없습니다. <a href="${link('schedule')}">일정</a>을 넣거나 <a href="${link('claims')}">청구자료</a>를 올리세요.`;
  const carers = (list) => [['', '전체']].concat(Array.from(new Set(list.flatMap((x) => Object.keys(x.staff)).filter(Boolean))).map((id) => [id, K.staffName(id)]).filter((x) => x[1]).sort((a, b) => a[1].localeCompare(b[1], 'ko')));
  const gapText = (x) => (x.state === 'same' ? '맞음' : x.state === 'noplan' ? '일정 없음' : x.state === 'noclaim' ? '청구 없음' : `${Math.abs(x.gap)}회 ${x.gap > 0 ? '많음' : '적음'}`);
  // 일정을 넣지 않은 달이나 아직 청구하지 않은 이달은 틀린 것이 아니라 비어 있는 것이다
  const gapCell = (x, late) => (x.state === 'same' ? cell('done', '맞음') : x.state === 'diff' ? cell('soon', `청구가 ${gapText(x)}`) : x.state === 'noclaim' ? cell(late ? 'soon' : 'none', late ? '청구 없음' : '청구 전') : cell('none', '일정 없음'));

  function homeView(ym) {
    const { cmp, pay, cl, late } = load(ym), keep = K.keeperMap(), ids = Array.from(new Set(cmp.map((x) => x.clientId).concat(pay.map((r) => r.id))));
    const rows = ids.map((id) => { const l = cmp.filter((x) => x.clientId === id), s = (k) => LTC.sum(l, (x) => x[k]); return { id, c: cl[id] || { name: '' }, l, plan: s('plan'), done: s('done'), miss: s('miss'), claim: s('claim'), diff: l.filter((x) => x.state === 'diff' || (late && x.state === 'noclaim')), pay: pay.find((r) => r.id === id) }; }).map((r) => Object.assign(r, { todo: r.miss > 0 || (r.plan > 0 && r.diff.length > 0) || !!(r.pay && r.pay.left > 0 && late) }))
      .filter((r) => hit(r.c.name, r.l.flatMap((x) => Object.keys(x.staff)).map(K.staffName).join(' ')) && (!f.grade || r.c.grade === f.grade) && (!f.svc || r.l.some((x) => x.service === f.svc)) && (!f.who || keep[r.id] === f.who) && (!f.todo || (f.todo === 'yes') === r.todo)).sort((a, b) => K.byName(a.c, b.c));
    if (!ids.length) return empty(none);
    const wk = Array.from(new Set(ids.map((id) => keep[id]).filter(Boolean))).map((id) => [id, K.staffName(id)]), src = cmp.some((x) => x.src), money = (p) => (!p || (p.self <= 0 && p.paid <= 0) ? cell('none', '낼 돈 없음') : p.due <= 0 && p.paid <= 0 ? cell('done', won(p.self), '급여에서 공제') : p.left <= 0 ? cell('done', won(p.due), '받음') : cell(late ? 'over' : 'todo', won(p.left), p.paid ? '덜 받음' : late ? '미납' : '입금 전'));
    return `${line(`${find('수급자, 요양보호사')}${box('todo', '할 일', [['', '전체'], ['yes', '있음'], ['no', '없음']])}${box('grade', '등급', K.GRADE())}${box('svc', '급여', [['', '전체']].concat(KINDS))}${wk.length ? box('who', '담당', [['', '전체']].concat(wk)) : ''}`, `${rows.length}명`)}
      ${K.table(['수급자', '등급', '급여', '일정', '급여기록', src ? '청구자료' : '서비스 실적', '본인부담금', '담당'], rows.map((r) => `<tr><th scope="row">${K.nameLink(r.id, r.c.name)}</th><td>${esc(K.gradeOf(r.c))}</td><td>${r.l.map((x) => esc(label(x.service))).join(', ')}</td>
        ${click(`go=schedule?v=client`, r.plan ? cell('done', `${r.plan}회`) : cell(late ? 'none' : 'todo', '일정 없음'))}${click(`go=schedule?v=record&c=${r.id}`, !r.plan ? cell('none', '–') : r.miss ? cell('soon', `기록 없음 ${r.miss}회`, `${r.done}/${r.plan}회 씀`) : cell(r.done ? 'done' : 'none', r.done === r.plan ? '모두 있음' : r.done ? `${r.done}/${r.plan}회 씀` : '예정', r.done && r.done < r.plan ? '나머지는 예정' : ''))}
        ${click(`diff=${r.id}`, !r.claim ? cell(late ? 'soon' : 'none', late ? '청구 없음' : '청구 전') : !r.plan ? cell('none', `${r.claim}회`, '견줄 일정 없음') : r.diff.length ? cell('soon', `차이 ${r.diff.length}건`, r.diff.length === 1 ? gapText(r.diff[0]) : '') : cell('done', '맞음', `${r.claim}회`))}${click(`go=copay?pay=${r.id}`, money(r.pay))}<td>${esc(K.staffName(keep[r.id]) || '–')}</td></tr>`),
      { hint: '왼쪽부터 일정, 기록, 청구, 본인부담금 순서입니다. 앞 칸이 맞아야 다음 칸으로 넘어갑니다. 칸을 누르면 그 자료가 열립니다.' })}`;
  }

  function diffView(ym) {
    const { cmp, cl, late } = load(ym); if (!cmp.length) return empty(none);
    const rows = cmp.filter((x) => hit((cl[x.clientId] || {}).name, Object.keys(x.staff).map(K.staffName).join(' ')) && (!f.grade || (cl[x.clientId] || {}).grade === f.grade) && (!f.svc || x.service === f.svc) && (!f.who || x.staff[f.who]) && (!f.todo || (f.todo === 'yes') === (x.state !== 'same'))).sort((a, b) => K.byName(cl[a.clientId] || { name: '' }, cl[b.clientId] || { name: '' }) || a.service.localeCompare(b.service)), s = (k) => LTC.sum(rows, (x) => x[k]);
    return `${line(`${find('수급자, 요양보호사')}${box('todo', '차이', [['', '전체'], ['yes', '다름'], ['no', '맞음']])}${box('grade', '등급', K.GRADE())}${box('svc', '급여', [['', '전체']].concat(KINDS))}${box('who', '요양보호사', carers(cmp))}`, `${rows.length}줄`)}
      ${K.table(['수급자', '등급', '급여', '일정 횟수', '기록 횟수', '청구 횟수', '급여비용', '본인부담률', '차이'], rows.map((x) => { const c = cl[x.clientId] || {}; return `<tr><th scope="row">${K.nameLink(x.clientId, c.name)}</th><td>${esc(K.gradeOf(c))}</td><td>${esc(label(x.service))}</td><td>${x.plan}회</td><td>${x.done}회${x.miss ? `<small class="neg">기록 없음 ${x.miss}회</small>` : ''}</td><td>${x.claim}회</td><td class="r">${won(x.amount)}</td><td>${K.rateOf(c)}</td>${click(`diff=${x.clientId}`, gapCell(x, late))}</tr>`; }),
      { foot: `<tr><th scope="row" colspan="3">합계</th><td>${s('plan')}회</td><td>${s('done')}회</td><td>${s('claim')}회</td><td class="r">${won(s('amount'))}</td><td colspan="2"></td></tr>`, hint: '청구 횟수와 급여비용은 올린 청구자료에서 옵니다. 청구자료를 올리지 않은 달은 직접 넣은 서비스 실적으로 셉니다. 급여비용에는 중증 가산을 넣지 않았습니다.' })}`;
  }

  /* 한 분의 차이를 요양보호사마다 나눠 본다 */
  function openDiff(cid) {
    const ym = LTC.ui.ym, { cmp, cl, late } = load(ym), list = cmp.filter((x) => x.clientId === cid); if (!list.length) return;
    K.win(`${(cl[cid] || {}).name || ''} ${monthLabel(ym)} 일정과 청구`, list.map((x) => `<h3>${esc(label(x.service))}</h3><div class="df">${gapCell(x, late)}<table class="flowlog" data-sort-keep><thead><tr><th scope="col">요양보호사</th><th scope="col">일정</th><th scope="col">기록</th><th scope="col">청구</th></tr></thead><tbody>${Object.entries(x.staff).sort((a, b) => b[1].claim - a[1].claim).map(([sid, s]) => `<tr${s.plan !== s.claim && x.plan && x.claim ? ' class="off"' : ''}><td>${sid ? K.staffLink(sid, K.staffName(sid)) : '직원 미정'}</td><td>${s.plan}회</td><td>${s.done}회</td><td>${s.claim}회</td></tr>`).join('')}</tbody></table></div>`).join('')
      + K.flow(`${K.go('schedule?v=client', '수급자별 일정')}${K.go(`schedule?v=record&c=${encodeURIComponent(cid)}`, '급여기록 확인')}`, `${K.go('services', '서비스 실적 고치기')}${K.go(`copay?pay=${encodeURIComponent(cid)}`, '본인부담금')}`));
  }

  start(() => {
    const ym = LTC.ui.ym;
    app.innerHTML = `${bar(VIEW === 'diff' ? '일정·청구 비교' : '청구 전체 현황', `<button type="button" class="btn" id="bl-print">인쇄</button><a class="btn main" href="${link('claims')}">청구자료 올리기</a>`)}${VIEW === 'diff' ? diffView(ym) : homeView(ym)}${K.DIALOG}`;
  });
  K.clicks({ go: (v) => { location.href = link(v); }, diff: openDiff }, { 'bl-print': () => LTC.print.table({ title: VIEW === 'diff' ? '일정·청구 비교' : '급여 청구 현황', left: LTC.papers.ymText(LTC.ui.ym) }) });
})();
