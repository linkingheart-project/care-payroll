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
      <tfoot><tr>${LTC.ui.unready(m) ? '<td>남는 돈</td><td class="r" colspan="2">급여계약을 정하면 나옵니다</td>' : `<td>${m.profit >= 0 ? '<i class="key p-profit"></i>남는 돈' : '모자라는 돈'}</td><td class="r ${cls}">${won(Math.abs(m.profit))}</td><td class="r ${cls}">${pct(m.margin)}</td>`}</tr></tfoot>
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

  function overview() {
    const m = LTC.ui.month();
    const b = bandOf(m);
    const per = (v) => fmt(Math.round(v / m.revenue.total * 1000)) + '원';
    app.innerHTML = `
      ${bar('현황', `<a class="btn" href="${link('payroll')}">급여대장 보기</a><a class="btn main" href="${link('profit')}">수익률 보기</a>`)}${notices(m)}
      <p class="headline">${sentence(m)}</p>
      ${m.hasData
        ? (LTC.ui.unready(m) ? '' : band(b, { tall: true, unit: m.revenue.total ? per : won })) + `<div class="split"><div>${summaryTable(m, b)}</div>${checks(m)}</div>`
        : `<div class="actions"><a class="btn" href="${link('claims')}">청구내역 올리기</a><a class="btn main" href="${link('services')}">서비스 실적 입력하기</a><a class="btn" href="${link('work')}">근무시간 입력하기</a></div>`}
      ${m.hasData ? '' : checks(m)}
      ${m.pays.length && m.cost.wage ? `<h2>급여</h2>
        <p>직원 ${m.pays.filter((p) => p.gross).length}명에게 지급할 금액은 ${won(m.cost.wage)}, 공제 후 실수령액은 ${won(m.net)}입니다. ${m.month.closed ? '급여를 마감했습니다.' : '아직 마감하지 않았습니다.'}</p>
` : ''}
      ${m.ratios.length && !LTC.ui.unready(m) ? ratioTable(m) : ''}`;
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
