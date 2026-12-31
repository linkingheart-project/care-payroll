/* 수익률: 기관 전체, 유형별, 직원별, 월별 */
(() => {
  const LTC = window.LTC, { store, SERVICES, fmt, num, sum } = LTC;
  const { app, bar, finder, esc, won, pct, monthLabel, start, render, number, band, legend, empty, notices, bandOf, link } = LTC.ui;
  const neg = (v) => (v < 0 ? 'neg' : '');
  const onlyLabor = (labor, left) => ({ wage: labor, insurance: 0, severance: 0, expenses: 0, profit: left });

  function goal(m) {
    const target = num(m.ctx.org.target);
    const gap = m.cost.total / (1 - target / 100) - m.revenue.total;
    const cut = m.cost.total - m.revenue.total * (1 - target / 100);
    return `<h2>목표 수익률까지</h2>
      <p style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><label for="target">목표</label> <span style="width:76px">${number(target, { id: 'target', 'data-key': 'target', zero: true })}</span>%
      ${gap > 0
        ? `<span>비용이 그대로라면 매출이 <strong>${won(gap)}</strong> 더 필요하고, 매출이 그대로라면 비용을 <strong>${won(cut)}</strong> 줄여야 합니다.</span>`
        : `<span>목표를 넘었습니다. 비용을 <strong>${won(-cut)}</strong> 더 써도 목표 수익률을 지킵니다.</span>`}</p>`;
  }

  // 매출이 어디서 나왔는지. 수가 말고 공단에서 따로 받는 가산금과 지원금도 매출이다
  function income(m) {
    const r = Object.assign({}, m.revenue, m.revenueParts);
    const rows = [['수가 (급여비용)', r.benefit, '공단 청구액과 본인부담금'], ['중증 수급자 가산금', r.severe, '1·2등급 방문 가산'], ['방문간호 가산금', r.nurseAdd, ''], ['급여비용 가산', r.staffing, '사회복지사 등 배치, 인력추가배치 등 (고시 제53조~제62조)'],
      ['장기근속 장려금', r.longevity, '공단이 주는 장려금'], ['그 밖의 공단 지원금', r.support, '근무·수당에서 공단 지원금으로 넣은 수당'], ['기타 수입', r.other, '운영비 화면에 넣은 수입']]
      .filter(([, v], i) => i < 2 || v);
    return `<h2>매출 내역</h2>
      <div class="scroll"><table class="narrow" data-sort-keep><thead><tr><th scope="col">항목</th><th scope="col" class="r">금액</th><th scope="col" class="r">비율</th></tr></thead>
        <tbody>${rows.map(([label, v, hint]) => `<tr><th scope="row">${label}${hint ? `<span class="sub">${hint}</span>` : ''}</th><td class="r">${won(v)}</td><td class="r">${r.total ? pct(v / r.total) : '–'}</td></tr>`).join('')}</tbody>
        <tfoot><tr><th scope="row">매출 합계</th><td class="r">${won(r.total)}</td><td class="r">${r.total ? pct(1) : '–'}</td></tr></tfoot></table></div>`;
  }

  /* 급여비용 가산(고시 제53조~제62조): 배치한 인원이나 가산점수를 넣으면 가산금액을 계산해 매출에 더한다 */
  function addsBox(m) {
    if (!m.adds || !m.adds.length) return '';
    const o = m.ctx.org.adds || {}, off = m.month.closed ? ' disabled' : '';
    const n = (type, k, label, hint) => `<label class="unitline" title="${hint}"><span>${label}</span>${number((o[type] || {})[k], { 'data-add': type, 'data-k': k, 'data-key': `add-${type}-${k}`, 'aria-label': `${SERVICES[type].label} ${label}` }).replace('<input ', `<input${off} `)}</label>`;
    const rate = (type) => `<label class="unitline"><span>가정 방문 수행</span><select data-add="${type}" data-k="rate" data-key="add-${type}-rate" aria-label="${SERVICES[type].label} 가정 방문 수행"${off}>${[[100, '모든 수급자 (100%)'], [80, '90% 이상 (80%)'], [50, '80% 이상 (50%)'], [0, '80% 미만 (없음)']].map(([v, t]) => `<option value="${v}"${num((o[type] || {}).rate === undefined ? 100 : o[type].rate) === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`;
    return `<h2>급여비용 가산</h2>
      <p class="hint">장기요양급여 제공기준 및 급여비용 산정방법 등에 관한 고시 제53조~제62조의 가산입니다. 배치한 인원이나 가산점수를 넣으면 <strong>가산 기준금액 × (가산점수 ÷ 수급자 수) × 서비스유형점수</strong>로 계산해 매출에 더합니다. 넣은 값은 다음 달에도 그대로 씁니다. <a href="${link('claims')}">청구내역 올리기</a>에 공단 청구명세서를 올린 달은 계산한 금액 대신 명세서의 가산금액을 씁니다.</p>
      <div class="scroll"><table data-sort-keep class="addtable"><thead><tr><th scope="col">급여 유형</th><th scope="col" class="r">수급자</th><th scope="col" class="r">가산 기준금액</th><th scope="col">배치 인원 또는 가산점수</th><th scope="col" class="r">가산점수</th><th scope="col" class="r">계산한 금액</th><th scope="col" class="r">청구명세서 금액</th><th scope="col" class="r">가산금액</th></tr></thead>
        <tbody>${m.adds.map((a) => `<tr><th scope="row">${a.label}<span class="sub">서비스유형점수 ${a.score}</span></th><td class="r">${fmt(a.clients)}명</td><td class="r">${won(a.base)}</td>
          <td><div class="addin">${a.visit
            ? n(a.type, 'sw1', '의무배치 사회복지사(명)', '수급자 15명 이상 방문요양기관이 의무로 두는 사회복지사. 1명에 1.8점') + n(a.type, 'sw2', '추가 사회복지사(명)', '1명에 1.2점') + n(a.type, 'lead', '팀장급 요양보호사·간호(조무)사(명)', '1명에 1점') + rate(a.type)
            : n(a.type, 'extra', '인력추가배치(점)', '요양보호사·간호(조무)사 1명에 1.2점, 사회복지사·물리(작업)치료사 1명에 1.4점, 조리원 1~1.2점') + n(a.type, 'rn', '간호사배치(점)', '간호사 1명에 0.6점') + (a.night ? n(a.type, 'night', '야간직원배치(점)', '기관 또는 야간직원 1명에 0.9점') : '') + n(a.type, 'program', '맞춤형서비스(점)', '주 4회 또는 월 16회 이상 0.5점, 주 2~3회 또는 월 8회 이상 0.25점')}</div>${a.note ? `<span class="sub">${a.note}</span>` : ''}</td>
          <td class="r">${a.points ? fmt(a.points) : '–'}</td>
          <td class="r">${won(a.calc)}${Object.keys(a.calcSplit).length > 1 ? Object.keys(a.calcSplit).map((k) => `<span class="sub">${SERVICES[k].label} ${won(a.calcSplit[k])}</span>`).join('') : ''}</td>
          <td class="r">${Object.keys(a.paid).length ? `${won(sum(Object.keys(a.paid), (k) => a.paid[k].amount))}${Object.keys(a.split).map((k) => `<span class="sub">${SERVICES[k].label} ${a.paid[k] ? `${won(a.paid[k].amount)} (${fmt(a.paid[k].count)}건)` : '올리지 않음'}</span>`).join('')}` : '–'}</td>
          <td class="r strong">${won(a.amount)}</td></tr>`).join('')}</tbody>
        <tfoot><tr><th scope="row" colspan="7">가산 합계</th><td class="r">${won(sum(m.adds, (a) => a.amount))}</td></tr></tfoot></table></div>
      <p class="hint">가산 기준금액은 월 한도액 안의 급여비용 합에 재가 85%, 시설 80%를 곱한 금액입니다. 사회복지사 등 배치 가산은 방문요양과 방문목욕을 합쳐 계산합니다(수급자 수와 급여비용 모두 합침, 두 급여를 다 받는 수급자는 1명). 가정방문급여 수급자가 15명 이상일 때만 나오고, 인정 인원은 수급자 30명 단위로 1명씩 늘며 2명 이상이면 0.2점을 더합니다. 실제 지급액은 공단 심사 결과에 따릅니다.</p>`;
  }

  function byService(m) {
    const list = Object.values(m.services).filter((s) => s.revenue > 0 || s.labor > 0).sort((a, b) => b.revenue - a.revenue);
    return `<h2>서비스 유형별</h2>
      <p class="hint">직접 인건비는 그 서비스에 쓴 시간만큼 나눈 총인건비(사업주 보험료와 퇴직 적립 포함)입니다. 시설장·사무원 인건비${m.commonLabor ? ` ${won(m.commonLabor)}` : ''}와 운영비는 빼기 전입니다. 매출에는 중증 수급자 가산금 같은 가산금이 들어 있고, 장기근속 장려금은 서비스로 나눌 수 없어 위 매출 내역에만 있습니다.</p>
      <div class="scroll"><table><thead><tr><th scope="col">서비스</th><th scope="col" class="r">매출</th><th scope="col" class="r">그중 가산금</th><th scope="col" class="r">직접 인건비</th><th scope="col" class="r">차액</th><th scope="col" class="r">차액 비율</th><th scope="col" style="width:30%"><span class="sr">비율 그림</span></th></tr></thead>
        <tbody>${list.map((s) => {
          const left = s.revenue - s.labor;
          return `<tr><th scope="row">${SERVICES[s.id].label}</th><td class="r">${won(s.revenue)}</td><td class="r">${won(s.added)}</td><td class="r">${won(s.labor)}</td><td class="r ${neg(left)}">${won(left)}</td><td class="r strong ${neg(left)}">${s.revenue ? pct(left / s.revenue) : '–'}</td><td>${band(onlyLabor(s.labor, left))}</td></tr>`;
        }).join('')}</tbody></table></div>`;
  }

  function byStaff(m) {
    const list = m.pays.filter((p) => p.revenue > 0).map((p) => ({ p, left: p.revenue - p.laborCost })).sort((a, b) => b.left / b.p.revenue - a.left / a.p.revenue);
    const others = m.pays.filter((p) => !(p.revenue > 0) && p.laborCost > 0);
    if (!list.length) return '';
    return `<div data-list><div class="head"><h2>방문 직원별</h2>${list.length > 8 ? finder('profit') : ''}</div>
      <p class="hint">직원이 만든 매출에서 그 직원에게 든 총인건비를 뺀 금액입니다. 방문목욕 매출은 두 사람에게 반씩 나눴습니다.</p>
      <div class="scroll"><table><thead><tr><th scope="col">직원</th><th scope="col" class="r">방문시간</th><th scope="col" class="r">매출</th><th scope="col" class="r">총인건비</th><th scope="col" class="r">차액</th><th scope="col" class="r">차액 비율</th><th scope="col" style="width:26%"><span class="sr">비율 그림</span></th></tr></thead>
        <tbody>${list.map(({ p, left }) => `<tr data-name="${esc(p.staff.name)}"><th scope="row"><a href="${link('payslip')}?id=${encodeURIComponent(p.staff.id)}">${esc(p.staff.name)}</a></th><td class="r">${fmt(sum(Object.values(p.serviceHours)))}</td><td class="r">${won(p.revenue)}</td><td class="r">${won(p.laborCost)}</td><td class="r ${neg(left)}">${won(left)}</td><td class="r strong ${neg(left)}">${pct(left / p.revenue)}</td><td>${band({ wage: p.gross, insurance: p.employer.total, severance: p.severance, expenses: 0, profit: left })}</td></tr>`).join('')}</tbody></table></div>
      ${others.length ? `<p class="hint" style="margin-top:10px">방문 매출이 없는 직원 ${others.length}명의 인건비 ${won(sum(others, (p) => p.laborCost))}은 위 차액에서 감당해야 합니다.</p>` : ''}</div>`;
  }

  function byMonth(m) {
    const months = Object.keys(store.data.months).filter((k) => k <= m.ym).sort().slice(-12)
      .map((k) => { if (k === m.ym) return m; const x = LTC.computeMonth(store.data, k); return LTC.pastPay ? LTC.pastPay.put(x) : x; }).filter((x) => x.hasData);
    if (months.length < 2) return '';
    const t = (f) => sum(months, f);
    const r = t((x) => x.revenue.total), p = t((x) => x.profit);
    return `<h2>월별 추이</h2>
      <div class="scroll"><table><thead><tr><th scope="col">월</th><th scope="col" class="r">매출</th><th scope="col" class="r">인건비</th><th scope="col" class="r">운영비</th><th scope="col" class="r">남는 돈</th><th scope="col" class="r">수익률</th><th scope="col" style="width:30%"><span class="sr">비율 그림</span></th></tr></thead>
        <tbody>${months.map((x) => `<tr${x.ym === m.ym ? ' class="pick"' : ''}><th scope="row" class="nw">${monthLabel(x.ym)}</th><td class="r">${won(x.revenue.total)}</td><td class="r">${won(x.cost.labor)}</td><td class="r">${won(x.cost.expenses)}</td><td class="r ${neg(x.profit)}">${won(x.profit)}</td><td class="r strong ${neg(x.profit)}">${pct(x.margin)}</td><td>${band(bandOf(x))}</td></tr>`).join('')}</tbody>
        <tfoot><tr><th scope="row">${months.length}개월 합계</th><td class="r">${won(r)}</td><td class="r">${won(t((x) => x.cost.labor))}</td><td class="r">${won(t((x) => x.cost.expenses))}</td><td class="r ${neg(p)}">${won(p)}</td><td class="r ${neg(p)}">${r ? pct(p / r) : '–'}</td><td></td></tr></tfoot></table></div>`;
  }

  /* 수급자별·직원별 한 줄 */
  const K = LTC.kit, f = { q: '', view: 'client' }, { box, find, hit, line } = K.filters(f), VIEWS = [['client', '수급자별'], ['staff', '직원별'], ['all', '센터 전체']];
  function rowsView(m) {
    const x = LTC.payview.profitRows(m), who = f.view === 'client', rows = (who ? x.clients : x.staff).filter((r) => hit(r.name)), t = (k) => sum(rows, (r) => r[k]), rv = t('benefit') + t('added'), left = t('left');
    const part = (n, label) => (Math.round(n || 0) ? ` ${n < 0 ? '−' : '+'} ${label} ${won(Math.abs(n))}` : ''), cut = who ? x.rest.revenue - x.rest.labor : (m.revenueParts || {}).staffing || 0;
    return `${line(`${find('이름')}${box('view', '보기', VIEWS)}`, `${rows.length}명`)}
      ${K.table([who ? '수급자' : '직원', '급여비용', '가산금', '직원 급여', '기관 부담 (보험료·퇴직 적립)', '남는 돈', '수익률'], rows.map((r) => `<tr><th scope="row">${who ? K.nameLink(r.id, r.name) : K.staffLink(r.id, r.name)}</th><td class="r">${won(r.benefit)}</td><td class="r">${won(r.added)}</td><td class="r">${won(r.wage)}</td><td class="r">${won(r.employer)}</td><td class="r ${neg(r.left)}"><b>${won(r.left)}</b></td><td class="r ${neg(r.left)}">${pct(r.rate)}</td></tr>`),
      { none: '맞는 자료가 없습니다.', foot: `<tr><th scope="row">합계 ${rows.length}명</th><td class="r">${won(t('benefit'))}</td><td class="r">${won(t('added'))}</td><td class="r">${won(t('wage'))}</td><td class="r">${won(t('employer'))}</td><td class="r ${neg(left)}">${won(left)}</td><td class="r">${rv ? pct(left / rv) : '–'}</td></tr>`,
        hint: `${who ? '직원 급여는 그 수급자에게 방문한 몫만큼 나눴습니다. ' : ''}센터 남는 돈 ${won(m.profit)} = 모두 합쳐 ${won(sum(who ? x.clients : x.staff, (r) => r.left))}${part(cut, who ? '방문으로 나눌 수 없는 가산금과 인건비' : '사회복지사 등 배치 가산금')}${part(m.revenue.other, '기타 수입')}${part(-m.cost.expenses, '운영비')}` })}`;
  }

  start(() => {
    const m = LTC.ui.month();
    if (!m.hasData) {
      app.innerHTML = `${bar('수익률')}${notices(m)}${empty('이달 실적이 없어 수익률을 계산할 수 없습니다.', `<a class="btn main" href="${link('services')}">서비스 실적 입력하기</a>`)}`;
      return;
    }
    const headline = LTC.ui.unready(m) ? `매출은 ${won(m.revenue.total)}입니다. ${m.part ? '그달 방문 실적(청구자료)을 올리면' : '급여계약을 정하면'} 수익률이 나옵니다.` : m.revenue.total
      ? `수익률 ${pct(m.margin)}. ${won(m.revenue.total)}을 벌어 ${won(Math.abs(m.profit))}이 ${m.profit >= 0 ? '남았습니다' : '모자랐습니다'}.`
      : '매출이 아직 없습니다.';
    const ACT = `<a class="btn" href="${link('simulator')}">시급 시뮬레이션</a><button type="button" class="btn" id="pf-print">인쇄</button>`;
    if (f.view !== 'all' && !LTC.ui.unready(m)) { app.innerHTML = `${bar('수익률', ACT)}${notices(m)}${rowsView(m)}`; return; }
    app.innerHTML = `${bar('수익률', ACT)}${notices(m)}${LTC.ui.unready(m) ? '' : line(box('view', '보기', VIEWS), '')}
      ${LTC.ui.kpis([['이달 총매출', won(m.revenue.total)], ['총 지출 (인건비 + 운영비)', won(m.cost.labor + m.cost.expenses), m.revenue.total && !LTC.ui.unready(m) ? `인건비 비율 ${pct(m.cost.labor / m.revenue.total)}` : '', 'plum'], LTC.ui.unready(m) ? ['이번 달 남는 돈', '–', m.part ? '방문 실적을 올리면 나옵니다' : '급여계약을 정하면 나옵니다'] : m.profit >= 0 ? [`이번 달 남는 돈<span class="chip">수익률 ${pct(m.margin)}</span>`, won(m.profit), '', 'surplus'] : [`이번 달 모자라는 돈<span class="chip">수익률 ${pct(m.margin)}</span>`, won(-m.profit), '', 'bad']], true)}
      <p class="headline">${headline}</p>
      ${m.part ? '' : band(bandOf(m), { tall: true }) + legend()}
      ${m.revenue.total && !m.part ? goal(m) : ''}
      ${income(m)}${addsBox(m)}${byService(m)}${byStaff(m)}${byMonth(m)}`;
  });

  app.addEventListener('click', (e) => { if (e.target.id === 'pf-print') window.print(); });
  app.addEventListener('change', (e) => {
    if (e.target.dataset.add) {
      const org = store.data.org, type = e.target.dataset.add;
      org.adds = org.adds || {};
      org.adds[type] = Object.assign({}, org.adds[type], { [e.target.dataset.k]: Math.max(0, num(e.target.value)) });
      store.save(); render();
      return;
    }
    if (e.target.id !== 'target') return;
    const v = Math.min(90, Math.max(0, num(e.target.value)));
    store.data.org.target = v;
    const month = store.data.months[LTC.ui.ym];
    // 목표는 급여 금액과 무관하므로 마감한 달에도 바꿀 수 있다
    if (month && month.snapshot) month.snapshot.org.target = v;
    store.save(); render();
  });
})();
