/* 급여명세서: 성명, 지급일, 항목별 금액과 계산 방법, 공제 내역을 적는다 (근로기준법 제48조 제2항) */
(() => {
  const LTC = window.LTC, { fmt, JOBS } = LTC;
  const { app, esc, won, monthLabel, start, render, select, empty, notices, link } = LTC.ui;
  let id = new URLSearchParams(location.search).get('id') || '';

  // '다음 달 10일' 같은 문구를 실제 날짜로 바꾼다
  function payDate(ym, text) {
    const t = /^(다음 달|이번 달)\s*(\d{1,2})일$/.exec((text || '').trim());
    if (!t) return text || '미정';
    const target = t[1] === '다음 달' ? LTC.store.shiftMonth(ym, 1) : ym;
    return `${monthLabel(target)} ${Math.min(Number(t[2]), LTC.lastDay(target))}일`;
  }

  const info = (label, value) => `<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`;

  const slip = (p, m) => `<article class="slip">
    <header><h2>${monthLabel(m.ym)} 급여명세서</h2><span>${esc(m.ctx.org.name || '')}</span></header>
    <dl class="who">${info('성명', p.staff.name)}${info('직종', (JOBS.find((j) => j.id === p.staff.job) || JOBS[0]).label)}${info('지급일', payDate(m.ym, m.ctx.org.payday))}${info('근무시간', fmt(Math.round(p.workedHours * 10) / 10) + '시간')}${p.staff.join ? info('입사일', p.staff.join) : ''}</dl>
    <div class="cols">
      <table><thead><tr><th scope="col">지급 항목</th><th scope="col">계산 방법</th><th scope="col" class="r">금액</th></tr></thead>
        <tbody>${p.lines.map((l) => `<tr><td>${esc(l.label)}</td><td style="color:var(--soft)">${esc(l.calc)}</td><td class="r">${fmt(l.amount)}</td></tr>`).join('')}</tbody>
        <tfoot><tr><th scope="row" colspan="2">지급총액</th><td class="r">${fmt(p.gross)}</td></tr></tfoot></table>
      <table><thead><tr><th scope="col">공제 항목</th><th scope="col" class="r">금액</th></tr></thead>
        <tbody>${p.deductions.filter((d) => d.amount).map((d) => `<tr><td>${esc(d.label)}</td><td class="r">${fmt(d.amount)}</td></tr>`).join('') || '<tr><td>공제 없음</td><td class="r">0</td></tr>'}</tbody>
        <tfoot><tr><th scope="row">공제총액</th><td class="r">${fmt(p.deducted)}</td></tr></tfoot></table>
    </div>
    <div class="net"><span>실수령액</span><span>${won(p.net)}</span></div>
    <p class="hint" style="margin:12px 0 0">과세 대상 급여 ${won(p.taxable)}${p.nontax ? `, 비과세 ${won(p.nontax)}` : ''}. 통상시급 ${won(p.ordinary)}.</p>
  </article>`;

  start(() => {
    const m = LTC.ui.month();
    const one = m.pays.find((p) => p.staff.id === id);
    if (id && !one) id = '';
    const list = one ? [one] : m.pays.filter((p) => p.gross > 0);
    app.innerHTML = `<div class="no-print">${notices(m)}</div>
      <div class="head no-print"><div><h1>급여명세서</h1><p class="lead">${one ? esc(one.staff.name) + ' 1명' : `급여가 있는 직원 ${list.length}명`}. 인쇄하면 한 명이 한 장에 나옵니다.</p></div>
      <div class="actions"><div style="width:160px">${select([['', '모든 직원']].concat(m.pays.map((p) => [p.staff.id, p.staff.name])), id, { id: 'who', 'data-key': 'who', 'aria-label': '직원 선택' })}</div>
      <button type="button" class="btn main" id="print"${list.length ? '' : ' disabled'}>인쇄</button><a class="btn" href="${link('payroll')}">급여대장으로</a></div></div>
      ${list.length ? list.map((p) => slip(p, m)).join('') : empty('이달에 지급할 급여가 없습니다.')}`;
  });

  app.addEventListener('change', (e) => {
    if (e.target.id !== 'who') return;
    id = e.target.value;
    const u = new URL(location.href);
    if (id) u.searchParams.set('id', id); else u.searchParams.delete('id');
    try { history.replaceState(null, '', u); } catch (err) { /* file:// 에서는 주소를 바꿀 수 없음 */ }
    render();
  });
  app.addEventListener('click', (e) => { if (e.target.id === 'print') window.print(); });
})();
