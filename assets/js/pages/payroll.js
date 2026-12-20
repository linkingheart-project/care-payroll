/* 급여대장 */
(() => {
  const LTC = window.LTC, { store, fmt, sum, JOBS } = LTC;
  const { app, bar, finder, esc, monthLabel, start, render, renderRail, csv, toast, empty, notices, warningsHtml, link } = LTC.ui;

  // 지급 항목을 대장의 여섯 칸으로 묶는다
  const groupOf = (l) => {
    if (l.grant) return 'grant';
    if (l.key.startsWith('base') || l.key === 'absent' || l.key.startsWith('visit-')) return 'base';
    if (l.key === 'juhyu') return 'juhyu';
    if (l.key === 'annual-in' || l.key === 'annual') return 'annual';
    if (l.key === 'meal' || l.key === 'car') return 'nontax';
    return 'extra';
  };
  const pick = (g) => (p) => sum(p.lines.filter((l) => groupOf(l) === g), (l) => l.amount);
  const COLS = [
    ['기본급(시급)', pick('base')],
    ['주휴수당', pick('juhyu')],
    ['연차수당', pick('annual')],
    ['가산·기타 수당', pick('extra')],
    ['식대·차량', pick('nontax')],
    ['공단 가산·장려금', pick('grant')],
    ['지급총액', (p) => p.gross, 'sumcol'],
    ['국민연금', (p) => p.worker.np, 'edge'],
    ['건강보험', (p) => p.worker.hi],
    ['장기요양', (p) => p.worker.ltc],
    ['고용보험', (p) => p.worker.ei],
    ['소득세', (p) => p.tax],
    ['지방소득세', (p) => p.localTax],
    ['기타 공제', (p) => p.others],
    ['실수령액', (p) => p.net, 'sumcol'],
    ['사업주 보험료', (p) => p.employer.total, 'edge'],
    ['퇴직 적립', (p) => p.severance],
    ['총인건비', (p) => p.laborCost, 'sumcol'],
  ];
  const job = (s) => (JOBS.find((j) => j.id === s.job) || JOBS[0]).label;
  const inLedger = (p) => p.gross || p.deducted || p.workedHours > 0;
  const hours = (n, d) => Math.round(n * d) / d;

  start(() => {
    const m = LTC.ui.month();
    const title = monthLabel(m.ym) + ' 급여대장';
    const cell = (v, cls) => `<td class="r ${cls || ''}">${v ? fmt(v) : '<span style="color:var(--soft)">0</span>'}</td>`;
    // 이달 일하지 않은 직원은 표에서 뺀다. 아직 아무도 없으면 모두 보여 준다
    const paid = m.pays.filter(inLedger);
    const list = paid.length ? paid : m.pays;
    const checks = m.warnings.filter((x) => x.staffId);
    app.innerHTML = `
      ${bar('급여대장', m.pays.length ? `
        <button type="button" class="btn" id="csv">엑셀용 파일 받기</button><button type="button" class="btn" id="print">인쇄</button>
        <a class="btn" href="${link('payslip')}">명세서 모두 보기</a>
        ${m.month.closed ? '<button type="button" class="btn" id="open">마감 풀기</button>' : '<button type="button" class="btn main" id="close">급여 마감</button>'}` : '')}${notices(m)}
      <div data-list><div class="head"><p class="lead"><strong class="only-print">${title}. </strong>${m.ctx.org.name ? esc(m.ctx.org.name) + ', ' : ''}지급일 ${esc(m.ctx.org.payday || '미정')}, 단위 원</p>${list.length > 8 ? finder('payroll') : ''}</div>
      ${m.pays.length ? `<div class="scroll wide" tabindex="0" role="region" aria-label="${title}"><table class="ledger">
        <thead><tr class="grp"><td class="stick"></td><td></td><th colspan="7" scope="colgroup">지급</th><th colspan="8" scope="colgroup" class="edge">공제와 실수령</th><th colspan="3" scope="colgroup" class="edge">기관 부담</th></tr>
        <tr><th scope="col" class="stick">직원</th><th scope="col" class="r">근무시간</th>${COLS.map(([l, , c]) => `<th scope="col" class="r ${c || ''}">${l}</th>`).join('')}</tr></thead>
        <tbody>${list.map((p) => `<tr data-name="${esc(p.staff.name)}"><th scope="row" class="stick"><a href="${link('payslip')}?id=${encodeURIComponent(p.staff.id)}">${esc(p.staff.name)}</a><span class="sub${p.noPay ? ' neg' : ''}">${p.noPay ? '급여계약 없음' : job(p.staff)}</span></th><td class="r">${fmt(hours(p.workedHours, 10))}</td>${COLS.map(([, f, c]) => cell(f(p), c)).join('')}</tr>`).join('')}</tbody>
        <tfoot><tr><th scope="row" class="stick">합계 ${list.length}명</th><td class="r">${fmt(hours(sum(m.pays, (p) => p.workedHours), 10))}</td>${COLS.map(([, f, c]) => `<td class="r ${c || ''}">${fmt(sum(m.pays, f))}</td>`).join('')}</tr></tfoot>
      </table></div>
      <p class="hint no-print" style="margin-top:12px">이름을 누르면 계산 방법이 적힌 급여명세서가 열립니다. 마감하면 그 시점의 시급과 요율로 고정되어, 나중에 직원 정보를 바꿔도 이 달 급여는 변하지 않습니다.${list.length < m.pays.length ? ` 이달 일하지 않은 직원 ${m.pays.length - list.length}명은 표에서 뺐습니다.` : ''}</p>
      ${checks.length ? `<div class="no-print"><h2>지급 전에 확인할 일</h2>${warningsHtml(checks)}</div>` : ''}` : empty('이달에 재직 중인 직원이 없습니다.', `<a class="btn main" href="${link('staff')}">직원 등록하기</a>`)}</div>`;
  });

  app.addEventListener('click', (e) => {
    const m = LTC.ui.month();
    if (e.target.id === 'print') window.print();
    if (e.target.id === 'csv') {
      const rows = [['이름', '직종', '근무시간'].concat(COLS.map((c) => c[0]))];
      m.pays.filter(inLedger).forEach((p) => rows.push([p.staff.name, job(p.staff), hours(p.workedHours, 100)].concat(COLS.map((c) => c[1](p)))));
      rows.push(['합계', '', hours(sum(m.pays, (p) => p.workedHours), 100)].concat(COLS.map((c) => sum(m.pays, c[1]))));
      csv(`급여대장_${m.ym}.csv`, rows);
    }
    if (e.target.id === 'close') {
      const bad = m.warnings.filter((x) => x.level === 'error').length;
      if (!confirm(`${monthLabel(m.ym)} 급여를 마감할까요?${bad ? ` 고쳐야 할 항목이 ${bad}건 남아 있습니다.` : ''} 마감하면 실적과 근무시간을 고칠 수 없고, 필요하면 다시 풀 수 있습니다.`)) return;
      store.closeMonth(m.ym); renderRail(); render(); toast('급여를 마감했습니다.');
    }
    if (e.target.id === 'open') {
      if (!confirm('마감을 풀까요? 지금의 직원 정보와 요율로 다시 계산하므로 금액이 달라질 수 있습니다.')) return;
      store.reopenMonth(m.ym); renderRail(); render(); toast('마감을 풀었습니다.');
    }
  });
})();
