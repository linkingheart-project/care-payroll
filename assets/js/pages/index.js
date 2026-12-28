/* 현황: 매출 1,000원이 어디로 갔는지 한 문장과 띠로 보여 준다 */
(() => {
  const LTC = window.LTC, { store, fmt, num } = LTC;
  const { app, bar, won, pct, monthLabel, link, start, render, renderRail, band, legend, PARTS, warningsHtml, notices, bandOf, toast } = LTC.ui;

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
      <p class="hint" style="margin-top:16px">입력한 자료는 이 브라우저에 저장됩니다. <a href="settings.html#cloud">설정·백업</a>에서 로그인하면 서버에도 저장해 다른 기기에서 이어 쓸 수 있습니다.</p>`;
  }

  function sentence(m) {
    const name = Number(m.ym.slice(5)) + '월';
    if (!m.hasData) return `${name}에 입력한 실적이 아직 없습니다.`;
    if (!m.revenue.total) return `${name} 매출이 아직 없습니다. 인건비와 운영비만 잡혀 있습니다.`;
    if (LTC.ui.unready(m)) return `${name} 매출은 ${won(m.revenue.total)}입니다. 급여계약을 정하면 얼마가 남는지 나옵니다.`;
    if (m.profit >= 0) return `${name}은 매출 1,000원에서 ${fmt(Math.round(m.margin * 1000))}원이 남았습니다.`;
    return `${name}은 1,000원을 벌어 ${fmt(Math.round((1 - m.margin) * 1000))}원을 썼습니다.`;
  }

  function summaryTable(m, b) {
    const cls = m.profit < 0 ? 'neg' : '';
    return `<div class="scroll"><table data-sort-keep>
      <thead><tr><th scope="col">항목</th><th scope="col" class="r">금액</th><th scope="col" class="r">매출 대비</th></tr></thead>
      <tbody>
        <tr><th scope="row">매출<span class="sub">수가 ${won(m.revenue.benefit)}, 지원·가산금 ${won(m.revenue.grants)}${m.revenue.other ? `, 기타 ${won(m.revenue.other)}` : ''}</span></th><td class="r strong">${won(m.revenue.total)}</td><td class="r">${m.revenue.total ? '100%' : '–'}</td></tr>
        ${PARTS.slice(0, 4).map(([k, l]) => `<tr><td><i class="key p-${k}"></i>${l}</td><td class="r">${won(b[k])}</td><td class="r">${m.revenue.total ? pct(b[k] / m.revenue.total) : '–'}</td></tr>`).join('')}
      </tbody>
      <tfoot><tr${!LTC.ui.unready(m) && m.profit >= 0 ? ' class="left-row"' : ''}>${LTC.ui.unready(m) ? '<td>남는 돈</td><td class="r" colspan="2">급여계약을 정하면 나옵니다</td>' : `<td>${m.profit >= 0 ? '<i class="key p-profit"></i>남는 돈' : '모자라는 돈'}</td><td class="r ${cls}">${won(Math.abs(m.profit))}</td><td class="r ${cls}">${pct(m.margin)}</td>`}</tr></tfoot>
    </table></div>`;
  }

  function ratioTable(m) {
    return `<h2>인건비 지출비율</h2>
      <p class="hint">장기요양급여비용 중 장기요양요원 인건비로 써야 하는 비율입니다. 공단은 1년 합계로 판단하므로 한 달 수치는 참고용입니다.</p>
      <div class="scroll"><table class="narrow">
        <thead><tr><th scope="col">급여 유형</th><th scope="col"><span class="sr">기준과 비교</span></th><th scope="col" class="r">이달</th><th scope="col" class="r">기준</th></tr></thead>
        <tbody>${m.ratios.map((x) => `<tr><th scope="row">${x.label}</th><td style="width:45%"><div class="meter" role="img" aria-label="${x.pct}%, 기준 ${x.target}%"><i class="${x.pct < x.target ? 'bad' : ''}" style="width:${Math.min(100, x.pct / 1.2)}%"></i><b style="left:${x.target / 1.2}%"></b></div></td><td class="r strong ${x.pct < x.target ? 'neg' : ''}">${x.pct.toFixed(1)}%${x.pct < x.target ? '<span class="sub neg">기준 미달</span>' : ''}</td><td class="r">${x.target.toFixed(1)}%</td></tr>`).join('')}</tbody>
      </table></div>`;
  }

  function checks(m) {
    const list = LTC.ui.groupWarnings(m.warnings);
    if (!list.length) return m.hasData ? '<section class="panel"><h2>확인할 일</h2><p>고치거나 확인할 일이 없습니다.</p></section>' : '';
    return `<section class="panel"><h2>확인할 일 ${list.length}건</h2>${warningsHtml(m.warnings)}</section>`;
  }

  const QUICK = [
    ['claims', 'upload', '청구내역 올리기', '공단 엑셀을 올려 실적 넣기'], ['payroll', 'table', '급여대장 확인', '지급·공제·엑셀 저장'], ['payslip', 'send', '임금명세서 발급·발송', '직원용 열람 화면 연동'],
    ['report', 'shield', '4대보험 · 국세청 신고', '취득·상실 및 원천징수 자료'], ['contracts', 'edit', '급여계약 · 근로계약서', '시급·월급 조건 및 계약서 출력'], ['simulator', 'calc', '시급 시뮬레이션', '시급·수당별 예상 수익률 계산'],
  ];

  function overview() {
    const m = LTC.ui.month();
    const b = bandOf(m), un = LTC.ui.unready(m), icon = LTC.ui.icon;
    const per = (v) => fmt(Math.round(v / m.revenue.total * 1000)) + '원';
    const list = LTC.ui.groupWarnings(m.warnings), bad = list.filter((w) => w.level === 'error').length;
    const paid = m.pays.filter((p) => p.gross).length;
    const left = un ? `<div class="kpi"><span class="k">이번 달 남는 돈</span><span class="v">–</span><span class="s">급여계약을 정하면 나옵니다</span></div>`
      : m.profit >= 0 ? `<div class="kpi surplus"><span class="k">이번 달 남는 돈${m.margin === null ? '' : `<span class="chip">수익률 ${pct(m.margin)}</span>`}</span><span class="v">${won(m.profit)}</span><span class="s">보험료·적립금·운영비를 뺀 금액</span></div>`
        : `<div class="kpi bad"><span class="k">이번 달 모자라는 돈${m.margin === null ? '' : `<span class="chip">수익률 ${pct(m.margin)}</span>`}</span><span class="v">${won(-m.profit)}</span><span class="s">매출보다 지출이 많습니다</span></div>`;
    app.innerHTML = `
      ${bar('현황', `<a class="btn" href="${link('payroll')}">급여대장 보기</a><a class="btn main" href="${link('profit')}">수익률 보기</a>`)}${notices(m)}
      ${m.hasData ? `<div class="kpis big">
        <div class="kpi"><span class="k">이달 총매출</span><span class="v">${won(m.revenue.total)}</span><span class="s">수가 ${won(m.revenue.benefit)}, 지원·가산금 ${won(m.revenue.grants)}</span></div>
        <div class="kpi"><span class="k">직원 급여 지급 총액</span><span class="v">${won(m.cost.wage)}</span><span class="s teal">${paid}명 실수령액 ${won(m.net)}${m.revenue.total && !un ? ` · 인건비 비율 ${pct(m.cost.labor / m.revenue.total)}` : ''}</span></div>
        ${left}</div>` : ''}
      <p class="headline">${sentence(m)}</p>
      ${m.hasData
        ? `<div class="bento"><section class="card"><div class="card-head"><h2>매출 대비 지출 상세</h2>${m.revenue.total && !un ? `<span class="pill ok">인건비 지출 비율 ${pct(m.cost.labor / m.revenue.total)}</span>` : ''}</div>${un ? '' : band(b, { tall: true, unit: m.revenue.total ? per : won })}<div style="margin-top:16px">${summaryTable(m, b)}</div></section>
          <section class="card"><div class="card-head"><h2>오늘 확인·수정할 업무</h2><span>${bad ? `<span class="pill err">수정 필요 ${bad}건</span> ` : ''}${list.length - bad ? `<span class="pill ok">확인 필요 ${list.length - bad}건</span>` : ''}</span></div>${list.length ? warningsHtml(m.warnings) : '<p class="hint">고치거나 확인할 일이 없습니다.</p>'}</section></div>`
        : `<div class="actions" style="margin-bottom:24px"><a class="btn" href="${link('claims')}">청구내역 올리기</a><a class="btn main" href="${link('services')}">서비스 실적 입력하기</a><a class="btn" href="${link('work')}">근무시간 입력하기</a></div>${checks(m)}`}
      <section class="card no-print" style="margin-bottom:24px"><div class="card-head"><h2>자주 가는 업무 바로가기</h2></div><div class="quick">${QUICK.map(([id, ic, t, d]) => `<a href="${link(id)}"><span class="qi">${icon(ic)}</span><span><strong>${t}</strong><small>${d}</small></span>${icon('next', 'go')}</a>`).join('')}</div></section>
      ${m.pays.length && m.cost.wage ? `<p class="hint">직원 ${paid}명에게 지급할 금액은 ${won(m.cost.wage)}, 공제 후 실수령액은 ${won(m.net)}입니다. ${m.month.closed ? '급여를 마감했습니다.' : '아직 마감하지 않았습니다.'}</p>` : ''}
      ${m.ratios.length && !un ? `<section class="card">${ratioTable(m).replace('<h2>', '<h2 style="margin-top:0">')}</section>` : ''}`;
  }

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
