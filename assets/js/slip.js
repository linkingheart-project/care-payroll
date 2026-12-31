/* 임금명세서 한 장의 모양과, 명세서를 창으로 띄우는 일. 급여대장과 임금명세서 화면이 같이 쓴다 */
(() => {
  const LTC = window.LTC, { fmt, JOBS } = LTC;
  const { esc, won, monthLabel, link } = LTC.ui;

  // '다음 달 10일' 같은 문구를 실제 날짜로 바꾼다
  function payDate(ym, text) {
    const t = /^(다음 달|이번 달)\s*(\d{1,2})일$/.exec((text || '').trim());
    if (!t) return text || '미정';
    const target = t[1] === '다음 달' ? LTC.store.shiftMonth(ym, 1) : ym;
    return `${monthLabel(target)} ${Math.min(Number(t[2]), LTC.lastDay(target))}일`;
  }

  const info = (label, value) => `<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`;

  // 요양과 목욕처럼 계약이 여럿이면 서비스마다 얼마인지 따로 보여 준다
  const how = (x) => (x.by === 'monthly' ? '월급' : x.by === 'visit' ? `${fmt(x.count)}회 × ${won(x.unit)}` : `${fmt(x.hours)}시간 × ${won(x.unit)}`);
  const byService = (p) => (p.services.length < 2 ? '' : `<table class="by"><thead><tr><th scope="col">서비스별 기본급</th><th scope="col">계산 방법</th><th scope="col" class="r">금액</th></tr></thead>
    <tbody>${p.services.map((x) => `<tr><td>${esc(x.label)}</td><td style="color:var(--soft)">${how(x)}</td><td class="r">${fmt(x.amount)}</td></tr>`).join('')}</tbody></table>
    <p class="hint">서비스마다 맺은 계약 금액입니다. 위 지급 항목에는 시급, 주휴·연차수당, 기타수당으로 나눠 적었습니다.</p>`);

  const slip = (p, m) => `<article class="slip">
    <header><h2>${monthLabel(m.ym)} 임금명세서</h2><span>${esc(m.ctx.org.name || '')}${m.month.closed || m.ledger ? '' : ` <button type="button" class="btn small no-print" data-fix-open="${p.staff.id}">금액 고치기</button>`}</span></header>
    <dl class="who">${info('성명', p.staff.name)}${info('직종', (JOBS.find((j) => j.id === p.staff.job) || JOBS[0]).label)}${info('지급일', payDate(m.ym, m.ctx.org.payday))}${info('근무시간', fmt(Math.round(p.workedHours * 10) / 10) + '시간')}${p.staff.join ? info('입사일', p.staff.join) : ''}</dl>
    <p>연장근로 ${fmt(p.specialHours.ot)}시간　야간근로 ${fmt(p.specialHours.night)}시간　휴일근로 ${fmt(p.specialHours.holiday)}시간　(단위 원)</p>
    <div class="cols">
      <table><thead><tr><th scope="col">지급 항목</th><th scope="col">계산 방법</th><th scope="col" class="r">금액</th></tr></thead>
        <tbody>${p.lines.map((l) => `<tr><td>${esc(l.label)}</td><td style="color:var(--soft)">${esc(l.calc || '정액')}${l.nontax && l.key !== 'meal' && l.key !== 'car' ? ' · 비과세' : ''}</td><td class="r">${fmt(l.amount)}</td></tr>`).join('')}</tbody>
        <tfoot><tr><th scope="row" colspan="2">지급총액</th><td class="r">${fmt(p.gross)}</td></tr></tfoot></table>
      <table><thead><tr><th scope="col">공제 항목</th><th scope="col" class="r">금액</th></tr></thead>
        <tbody>${p.deductions.filter((d) => d.amount).map((d) => `<tr><td>${esc(d.label)}</td><td class="r">${fmt(d.amount)}</td></tr>`).join('') || '<tr><td>공제 없음</td><td class="r">0</td></tr>'}</tbody>
        <tfoot><tr><th scope="row">공제총액</th><td class="r">${fmt(p.deducted)}</td></tr></tfoot></table>
    </div>
    <div class="net"><span>실수령액</span><span>${won(p.net)}</span></div>
    <p class="hint" style="margin:12px 0 0">과세 대상 급여 ${won(p.taxable)}${p.nontax ? `, 비과세 ${won(p.nontax)}` : ''}. 통상시급 ${won(p.ordinary)}.</p>
    ${byService(p)}
    ${m.ctx.org.name ? `<p class="slip-seal"><span>${esc(m.ctx.org.name)}</span>${m.ctx.org.stamp ? `<img src="${esc(m.ctx.org.stamp)}" alt="직인">` : ''}</p>` : ''}
  </article>`;

  /* 명세서 보기: 화면을 옮기지 않고 창으로 띄운다. only: ‘이 직원만 보기’를 눌렀을 때 할 일(없으면 임금명세서 화면으로 간다) */
  function openSlip(sid, only) {
    const m = LTC.ui.month(), p = m.pays.find((x) => x.staff.id === sid);
    if (!p) return;
    let dlg = document.querySelector('#slipdlg');
    if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'slipdlg'; dlg.className = 'big viewer'; dlg.setAttribute('aria-label', '임금명세서 보기'); document.body.appendChild(dlg); }
    dlg.innerHTML = `<div class="sheet"><div class="body">${slip(p, m)}</div>
      <div class="foot"><button type="button" class="btn" data-close>닫기</button><button type="button" class="btn main" data-only>이 직원만 보기 (인쇄·발송)</button></div></div>`;
    dlg.onclick = (e) => {
      if (e.target === dlg || e.target.closest('[data-close]')) dlg.close();
      else if (e.target.closest('[data-only]')) { dlg.close(); if (only) only(sid); else { const u = link('payslip'); LTC.ui.goTo(`${u}${u.includes('?') ? '&' : '?'}id=${encodeURIComponent(sid)}`); } }
      else if (e.target.dataset.fixOpen) { dlg.close(); LTC.ui.openFix(e.target.dataset.fixOpen); }
    };
    dlg.showModal();
  }

  LTC.slipHtml = slip; LTC.slipParts = { payDate, how }; LTC.openSlip = openSlip;
})();
