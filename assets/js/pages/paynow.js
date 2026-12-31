/* 이달 급여 현황. 자료가 없을 때는 시작하기 */
(() => {
  const LTC = window.LTC, { store, fmt, num } = LTC;
  const { app, bar, won, monthLabel, link, start, render, renderRail, band, legend, warningsHtml, notices, toast } = LTC.ui, K = LTC.kit, V = LTC.payview;

  let demoWage = 13000;

  function demo() {
    const r = LTC.ratesFor(LTC.ui.ym, store.data.rateOverrides);
    const s = LTC.simulateVisit({ rates: r, service: 'care', code: '180', hourly: demoWage, juhyu: 'included', dayType: 'normal', ins: {}, severance: true, overhead: 0, target: 0 });
    return `<output for="demo-wage">시급 ${won(demoWage)}</output>
      ${band(s, { tall: true, unit: (v) => won(v) })}
      <p class="hint" style="margin-top:10px">3시간 방문요양 수가 ${won(s.price)}에서 ${s.profit >= 0 ? `<strong>${won(s.profit)}</strong>이 남습니다. 임차료 같은 운영비는 빼지 않은 금액입니다.` : `<strong class="neg">${won(-s.profit)}</strong>이 모자랍니다.`}${s.belowMin ? ' <span class="neg">주휴를 뺀 시급이 최저임금보다 낮습니다.</span>' : ''}</p>`;
  }

  function welcome() {
    app.innerHTML = `
      ${bar('시작하기')}${notices(LTC.ui.month())}
      <p class="headline">직원 급여를 계산하고, 매출에서 얼마가 남는지 봅니다.</p>
      <div class="try">
        <label class="f" for="demo-wage">주휴 포함 시급을 움직여 보세요
          <input type="range" id="demo-wage" min="11000" max="18000" step="100" value="${demoWage}"></label>
        <div id="demo">${demo()}</div>
      </div>
      ${legend()}
      <h2>이 순서로 쓰면 됩니다</h2>
      <ol class="steps">
        <li><a href="${link('claims')}">청구내역 올리기</a><p>공단 청구내역상세 엑셀을 올리면 직원, 수급자, 방문 실적이 한 번에 들어갑니다. 파일이 없으면 <a href="${link('staff')}">직원</a>과 <a href="${link('clients')}">수급자</a>를 직접 등록하세요.</p></li>
        <li><a href="${link('contracts')}">급여계약</a> 정하기<p>가족요양 60분, 일반요양 180분 같은 템플릿에 금액을 넣고 여러 직원에게 한 번에 적용합니다.</p></li>
        <li><a href="${link('payroll')}">급여대장</a>과 <a href="${link('profit')}">수익률</a> 확인<p>명세서를 인쇄하고, 직원별·서비스별로 얼마가 남는지 봅니다.</p></li>
      </ol>
      <div class="actions"><a class="btn main" href="${link('claims')}">청구내역 올리기</a><a class="btn" href="${link('staff')}">직원 등록하기</a><button type="button" class="btn" id="sample">예시 자료로 둘러보기</button></div>
      <p class="hint" style="margin-top:16px">먼저 <a href="settings.html#cloud">설정·백업</a>에서 로그인하세요. 로그인하면 고칠 때마다 서버에 저장되고, 다른 컴퓨터에서도 같은 자료가 보입니다.</p>`;
  }

  /* 이달 급여 현황: 직원마다 지급, 공제, 실수령액, 명세서와 이체까지 한 줄로 */
  const f = { q: '', todo: '', job: '', form: '' }, { box, find, hit, line } = K.filters(f), { cell, click } = K;
  const slipOf = (r) => { if (r.p.ledger) return cell('none', '–'); const x = r.slip, res = x && x.res && x.res.g === x.group ? x.res.s : ''; return !x || !x.group ? (x && x.state === 'sent' ? cell('done', '보냄') : cell('todo', '안 보냄')) : res === 'fail' ? cell('soon', '전달 실패') : cell('done', res === 'ok' ? '전달됨' : '보냄'); };
  const outOf = (r) => (r.net <= 0 || r.p.ledger ? cell('none', '–') : r.outState === 'done' ? cell('done', K.dayText(r.out.date)) : r.outState === 'diff' ? cell('soon', '금액 바뀜', `${won(num(r.out.amount))} 보냄`) : !(LTC.ui.payTo(r.p.staff).bank && LTC.ui.payTo(r.p.staff).account) ? cell('soon', '계좌 없음') : cell('todo', '이체 전'));
  const busy = (r) => !r.p.ledger && (r.noPay || (r.net > 0 && r.outState !== 'done') || !r.slip);
  function overview() {
    const m = LTC.ui.month(), all = V.payRows(m), n = LTC.ui.groupWarnings(m.warnings).length, bad = m.warnings.some((w) => w.level === 'error'), paid = all.filter((r) => r.gross);
    const rows = all.filter((r) => hit(r.name) && (!f.job || r.job === f.job) && (!f.form || r.form === f.form) && (!f.todo || (f.todo === 'yes') === !!busy(r))), t = (k) => won(LTC.sum(rows, (r) => r[k]));
    const card = (v, l, hue) => `<div><b>${v}</b><span>${l}</span><i class="mdot d-${hue}"></i></div>`;
    app.innerHTML = `${bar('이달 급여 현황', all.length ? `${n ? `<button type="button" class="btn${bad ? ' warn' : ''}" id="pv-todo">확인할 일 ${n}건</button>` : ''}${m.ledger ? '' : '<button type="button" class="btn" id="pv-out">이체한 날 적기</button>'}` : n ? `<button type="button" class="btn" id="pv-todo">확인할 일 ${n}건</button>` : '')}${notices(m)}
      ${!all.length ? LTC.ui.empty(`${monthLabel(m.ym)}에 넣은 실적이 없습니다.`, `<a class="btn main" href="${link('claims')}">청구자료 올리기</a><a class="btn" href="${link('services')}">서비스 실적 넣기</a>`) : `<div class="bd-stat three">${card(`${paid.length}명`, '급여 준 직원', 'consult')}${card(won(LTC.sum(all, (r) => r.gross)), '지급 합계', 'record')}${card(won(LTC.sum(all, (r) => r.deducted)), '공제 합계', 'close')}</div>
      ${line(`${find('직원')}${box('todo', '할 일', [['', '전체'], ['yes', '있음'], ['no', '없음']])}${box('job', '직종', [['', '전체']].concat(Array.from(new Set(all.map((r) => r.job))).map((j) => [j, j])))}${box('form', '급여 형태', [['', '전체'], ['시급', '시급'], ['월급', '월급']])}`, `${rows.length}명`)}
      ${K.table(['직원', '직종', '급여 형태', '근무시간', '지급 합계', '공제 합계', '실수령액', '명세서', '이체'], rows.map((r) => `<tr><th scope="row">${K.staffLink(r.id, r.name)}</th><td>${LTC.ui.esc(r.job)}</td><td>${r.form}</td><td>${fmt(r.hours)}시간</td>${r.noPay ? click(`deal=${r.id}`, cell('soon', '급여계약 없음')) : `<td class="r">${won(r.gross)}</td>`}<td class="r">${won(r.deducted)}</td><td class="r"><b>${won(r.net)}</b></td>
        ${click(`slip=${r.id}`, slipOf(r))}${r.net > 0 && !r.p.ledger ? click(`out=${r.id}`, outOf(r)) : `<td>${outOf(r)}</td>`}</tr>`), { foot: `<tr><th scope="row" colspan="4">합계 ${rows.length}명</th><td class="r">${t('gross')}</td><td class="r">${t('deducted')}</td><td class="r">${t('net')}</td><td colspan="2"></td></tr>`, hint: '명세서 칸을 누르면 임금명세서가, 이체 칸을 누르면 보낸 날을 적는 창이 열립니다.' })}`}${K.DIALOG}`;
  }
  /* 이체는 은행에서 하고, 여기에는 보낸 날과 금액만 적어 둔다 */
  function openOut(id) {
    const ym = LTC.ui.ym, all = V.payRows(LTC.ui.month()).filter((r) => r.net > 0), one = id && all.find((r) => r.id === id), todo = one ? [one] : all.filter((r) => r.outState !== 'done'), old = one && one.out;
    if (!todo.length) { toast('모두 적었습니다.'); return; }
    const none = todo.filter((r) => !(LTC.ui.payTo(r.p.staff).bank && LTC.ui.payTo(r.p.staff).account)).length;
    K.win(`${one ? `${one.name} ` : ''}${monthLabel(ym)} 급여 이체`, `<dl class="cp-sum"><div><dt>직원</dt><dd>${todo.length}명</dd></div><div class="todo"><dt>실수령액</dt><dd>${won(LTC.sum(todo, (r) => r.net))}</dd></div></dl>
      <div class="grid"><label class="f"><span>보낸 날 <b class="req">*</b></span><input type="date" name="date" value="${LTC.ui.esc((old || {}).date || K.today())}"></label></div>
      ${none ? `<p class="hint">은행이나 계좌번호가 없는 직원이 ${none}명 있습니다. 직원 정보에서 넣어야 이체 파일에 들어갑니다.</p>` : ''}<p class="hint">실제 이체는 은행에서 합니다. 여기에는 보낸 날만 적습니다.</p>
      ${K.flow(K.go('payroll', '급여대장'), K.go('payroll?bank=1', '이체 파일 받기'))}`, `${old ? '<button type="button" class="btn danger" id="pv-del">지우기</button>' : ''}${K.SAVE}`, (form, el, dlg) => {
      const book = store.monthOf(ym).payout = store.monthOf(ym).payout || {}, done = (t) => { store.save(); dlg.close(); render(); toast(t); };
      form.addEventListener('submit', () => { if (!el('date').value) { el('date').focus(); toast('보낸 날을 적어 주세요.'); return; } todo.forEach((r) => { book[r.id] = { date: el('date').value, amount: r.net }; }); done(`${todo.length}명을 저장했습니다.`); });
      if (old) form.querySelector('#pv-del').addEventListener('click', async () => { if (!(await LTC.links.ask({ title: `${LTC.kit.staffName(id)} 이체 기록을 지울까요?`, sections: LTC.links.list('이 급여', '이체 전으로 바뀜', [{ d: ym, t: old.amount ? LTC.ui.won(old.amount) : '' }]) }))) return; delete book[id]; done('이체 기록을 지웠습니다.'); });
    });
  }
  const openTodo = () => { const m = LTC.ui.month(); K.win(`${monthLabel(m.ym)} 확인할 일`, warningsHtml(m.warnings)); };
  K.clicks({ slip: (id) => LTC.openSlip(id), out: openOut, deal: () => { LTC.ui.goTo(link('contracts')); } }, { 'pv-todo': openTodo, 'pv-out': () => openOut('') });

  start(() => (store.data.staff.length || store.data.clients.length ? overview() : welcome()));

  app.addEventListener('input', (e) => {
    if (e.target.id !== 'demo-wage') return;
    demoWage = num(e.target.value);
    document.getElementById('demo').innerHTML = demo();
  });
  app.addEventListener('click', (e) => {
    if (e.target.id !== 'sample') return;
    store.replaceAll(store.sample(LTC.ui.ym < '2026-03' ? '2026-03' : LTC.ui.ym));
    renderRail(); render(); window.scrollTo(0, 0);
    toast('예시 자료를 넣었습니다.');
  });
})();
