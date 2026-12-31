/* 모니터링 자가진단: 달마다 점검항목을 Y/N으로 적고, 공단 포털에 등록한 날을 남긴다 */
(() => {
  const LTC = window.LTC, { store } = LTC, S = LTC.selfcheck;
  const { app, bar, esc, start, render, select, toast } = LTC.ui;
  const recs = () => (store.data.selfcheck = store.data.selfcheck || {});
  const LABEL = { none: ['안 함', 'gray'], draft: ['작성 중', 'warn'], ready: ['등록 전', 'warn'], ok: ['등록 · 적정', 'ok'], bad: ['등록 · 부적정', 'err'] };
  const name = (id) => (store.data.clients.find((c) => c.id === id) || {}).name || '';
  let part = 'ans';
  start(() => {
    const ym = LTC.ui.ym, year = ym.slice(0, 4), add = S.addMonth(ym), r = recs()[ym] || { ans: {} }, j = S.judge(r.ans), h = S.hint(store.data, add), six = S.streak(recs(), ym);
    const tip = { 6: h.clients ? `${LTC.ui.monthLabel(add)} 업무수행일지 ${h.records}건` : '', 7: h.kinds.length ? `일지를 쓴 급여종류: ${h.kinds.join(', ')}` : '', 8: h.clients ? `${LTC.ui.monthLabel(add)} 이용 수급자 ${h.clients}명 중 업무수행일지 ${h.visited}명${h.missing.length ? ` · 없는 사람: ${h.missing.map(name).filter(Boolean).slice(0, 8).join(', ')}${h.missing.length > 8 ? ' 외' : ''}` : ''}` : `${LTC.ui.monthLabel(add)} 방문 실적이 없습니다`, 15: `직전 6개월 가운데 ${six}개월 등록` };
    app.innerHTML = `${bar('모니터링 자가진단', '<button type="button" class="btn main" id="mo-print">인쇄 · PDF 저장</button>')}
      <div class="chips no-print" role="group" aria-label="${year}년 달별 현황">${Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`).map((m) => { const st = LABEL[S.statusOf(recs()[m])]; return `<button type="button" class="btn small mo-m" data-m="${m}" aria-pressed="${m === ym}">${Number(m.slice(5))}월 <span class="pill ${st[1]}">${st[0]}</span></button>`; }).join('')}</div>
      <div class="bd-bar"><span class="vmode" role="group" aria-label="보기">${[['ans', `점검항목${j.open.length ? ` (남은 ${j.open.length})` : ''}`], ['reg', '등록 정보']].map(([k, l]) => `<button type="button" data-mo="${k}" aria-pressed="${part === k}">${l}</button>`).join('')}</span><b class="bd-n">${!j.done ? `${j.open.length}개 남음` : `${j.ok ? '적정' : '부적정'} (Y ${j.ratio}%)`}</b></div>
      ${part === 'reg' ? `<section class="card mo-head"><h2>${esc(LTC.ui.monthLabel(ym))} 자가진단 <small>가산적용 월 ${esc(LTC.ui.monthLabel(add))} (전전월) 기준 · 방문요양 사회복지사 등 배치 가산</small></h2>
        <div class="grid2"><label class="f">등록하는 직원 직종${select([['', '고르기']].concat(S.JOBS.map((x) => [x, x])), r.job || '', { name: 'mo-job' })}</label><label class="f">작성자 성명<input type="text" name="mo-by" value="${esc(r.by || '')}"></label>
          <label class="f">공단 포털에 등록한 날<input type="date" name="mo-reg" value="${esc(r.reg || '')}"></label>
          <p class="f">자가진단 결과<output class="nt-judge">${!j.done ? `아직 ${j.open.length}개 항목이 비어 있습니다` : `${j.ok ? '적정' : '부적정'} (Y ${j.ratio}%)${j.failed.length ? ` · ${j.failed.join(', ')}번이 N` : ''}`}</output></p></div></section>` : ''}
      <div class="scroll bd-wrap${part === 'reg' ? ' only-print' : ''}"><table class="bd mo" data-nosort><thead><tr><th scope="col">연번</th><th scope="col">점검항목</th><th scope="col">점검결과</th><th scope="col">N이면 부적정</th></tr></thead><tbody>
        ${S.ITEMS.map((it) => { const on = S.active(it, r.ans), v = r.ans[it.n] || ''; return `<tr${on ? (v ? '' : ' class="mo-un"') : ' class="mo-off"'}><td class="c">${it.n}${it.upper ? '*' : ''}</td><th scope="row" class="mo-t">${it.needs ? `${it.needs}-Y. ` : ''}${esc(it.t)}${tip[it.n] ? `<small>${esc(tip[it.n])}</small>` : ''}</th>
          <td class="c">${on ? ['Y', 'N'].map((k) => `<button type="button" class="btn small mo-a" data-n="${it.n}" data-a="${k}" aria-pressed="${v === k}">${k}</button>`).join('') : '해당 없음'}</td><td class="c">${it.must ? 'V' : ''}</td></tr>`; }).join('')}</tbody></table></div>
      ${part === 'reg' ? '' : `<p class="hint bd-legend">* 4번은 대상 여부만 보는 상위항목이라 결과점수에 넣지 않습니다. 점검항목 가운데 Y가 60% 이상이면 적정이고, ‘N이면 부적정’ 항목이 하나라도 N이면 부적정입니다. 항목 아래 작은 글씨는 이 프로그램의 기록으로 센 참고 숫자입니다.</p>`}
      ${part === 'reg' ? `<p class="hint">등록하는 곳: 노인장기요양보험 홈페이지 → 기관 로그인 → 업무포털 → 서비스모니터링 → 자가진단 등록. 전전월 최종 수가 결정이 ‘가산’인 기관이 대상이며, 달마다 등록합니다. 포털에서 결과완료 Y를 확인하고 최종점검에 체크한 뒤 저장해야 등록이 끝납니다. 여기에 적은 내용은 포털로 보내지지 않으니, 포털에 등록한 뒤 등록한 날을 적어 두세요.</p>` : ''}`;
  });
  const cur = () => (recs()[LTC.ui.ym] = recs()[LTC.ui.ym] || { ans: {} });
  app.addEventListener('click', (e) => {
    const b = e.target.closest('.mo-a,.mo-m,#mo-print,[data-mo]'); if (!b) return; if (b.dataset.mo) { part = b.dataset.mo; render(); return; }
    if (b.id === 'mo-print') { window.print(); return; }
    if (b.dataset.m) { LTC.ui.setMonth ? LTC.ui.setMonth(b.dataset.m) : (document.getElementById('month-input').value = b.dataset.m, document.getElementById('month-input').dispatchEvent(new Event('change', { bubbles: true }))); return; }
    const r = cur(), n = b.dataset.n; if (r.ans[n] === b.dataset.a) delete r.ans[n]; else r.ans[n] = b.dataset.a;
    S.ITEMS.forEach((it) => { if (!S.active(it, r.ans)) delete r.ans[it.n]; });
    store.save(); render();
  });
  app.addEventListener('change', (e) => { const n = e.target.name; if (!/^mo-(job|by|reg)$/.test(n || '')) return; const r = cur(); r[n.slice(3)] = e.target.value; store.save(); render(); if (n === 'mo-reg' && e.target.value) toast('등록한 날을 적었습니다.'); });
})();
