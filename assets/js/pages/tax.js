/* 국세청 신고 자료: 이달 원천세 신고와 지급명세서에 쓸 숫자를 보여 주고 엑셀로 내려받는다 */
(() => {
  const LTC = window.LTC, { store } = LTC;
  const { app, bar, esc, won, monthLabel, start, toast, empty, notices, link } = LTC.ui;
  const { taxMonth, taxYear, monthSheet, yearSheet, taxHalf, halfSheet } = LTC.taxReport;
  const n = (v) => (v ? LTC.fmt(v) : '–');
  const WIDTHS = [3600, 3200, 3200, 3200, 3600, 3600, 3600, 3600, 4400, 4000, 3200, 3600, 3600];

  start(() => {
    const m = LTC.ui.month(), rep = taxMonth(m), t = rep.total;
    const tile = (k, v, note) => `<div><dt>${k}</dt><dd>${v}</dd>${note ? `<p>${note}</p>` : ''}</div>`;
    app.innerHTML = `${bar('국세청 신고 자료', rep.rows.length ? `
        <button type="button" class="btn primary" id="tax-month">이달 자료 받기 (엑셀)</button>
        <button type="button" class="btn" id="tax-year">올해 누계 받기 (엑셀)</button>
        <button type="button" class="btn" id="tax-half">간이지급명세서 홈택스용 받기</button>` : '')}${notices(m)}
      <p class="lead">${monthLabel(m.ym)}에 일한 몫의 급여로 뽑은 숫자입니다. 홈택스에 넣을 때 이 화면이나 내려받은 엑셀을 보고 옮겨 적으세요.${m.month.closed ? '' : ` 아직 마감하지 않은 달이라 <a href="${link('payroll')}">급여대장</a>을 고치면 숫자가 바뀝니다.`}</p>
      ${rep.rows.length ? `
      <h2>원천세 신고에 쓸 숫자</h2>
      <dl class="taxsum">
        ${tile('인원', `${t.people}명`)}${tile('총지급액', won(t.gross), '과세 + 비과세')}${tile('과세 급여', won(t.taxable))}${tile('비과세', won(t.nontax), `식대 ${n(t.meal)} · 차량 ${n(t.car)} · 그 밖 ${n(t.otherFree)}`)}
        ${tile('소득세', won(t.tax), '국세청(홈택스)에 납부')}${tile('지방소득세', won(t.ltax), '위택스에 납부')}
      </dl>
      <h2>직원별 내역</h2>
      <div class="scroll"><table>
        <thead><tr><th scope="col">성명</th><th scope="col">생년월일</th><th scope="col">입사일</th><th scope="col">퇴사일</th><th scope="col" class="r">지급총액</th><th scope="col" class="r">과세 급여</th><th scope="col" class="r">비과세</th><th scope="col" class="r">소득세</th><th scope="col" class="r">지방소득세</th></tr></thead>
        <tbody>${rep.rows.map((r) => `<tr><th scope="row" class="nw">${esc(r.name)}</th><td class="nw">${esc(r.birth) || '<span class="need-fix">없음</span>'}</td><td class="nw">${esc(r.join) || '–'}</td><td class="nw">${esc(r.leave) || '–'}</td>
          <td class="r">${n(r.gross)}</td><td class="r">${n(r.taxable)}</td><td class="r">${n(r.nontax)}</td><td class="r">${n(r.tax)}</td><td class="r">${n(r.ltax)}</td></tr>`).join('')}</tbody>
        <tfoot><tr><th scope="row" colspan="4">합계 ${t.people}명</th><td class="r">${n(t.gross)}</td><td class="r">${n(t.taxable)}</td><td class="r">${n(t.nontax)}</td><td class="r">${n(t.tax)}</td><td class="r">${n(t.ltax)}</td></tr></tfoot>
      </table></div>
      <h2>어디에 쓰나요</h2>
      <ul class="taxhelp">
        <li><strong>원천세 신고</strong> 매월 10일까지(반기 납부는 7월·1월 10일). 위 인원, 총지급액, 소득세를 적습니다.</li>
        <li><strong>지방소득세</strong> 매월 10일까지 위택스에 따로 신고·납부합니다.</li>
        <li><strong>간이지급명세서(근로소득)</strong> ‘간이지급명세서 홈택스용 받기’로 이 달이 든 반기(1~6월 또는 7~12월)의 파일을 받습니다. 주민등록번호 칸(B열)만 채워서 홈택스 직접작성 제출의 ‘엑셀서식작성’에 올리세요. 금액은 일한 달 기준 과세 급여입니다.</li>
        <li><strong>연말정산·지급명세서</strong> ‘올해 누계 받기’로 1월부터 고른 달까지 직원별 합계를 받습니다.</li>
      </ul>
      <p class="hint">총지급액에 넣는 비과세 범위와 신고 기한은 홈택스 안내나 세무사에게 확인하세요. 대표자 본인 급여, 일용직·프리랜서(3.3%) 지급분은 따로 챙겨야 합니다.</p>` : empty('이달에 지급할 급여가 없습니다.')}`;
  });

  app.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || !/^tax-(month|year|half)$/.test(b.id)) return;
    const m = LTC.ui.month(), org = m.ctx.org.name || '', label = monthLabel(m.ym);
    if (b.id === 'tax-half') {
      const rep = taxHalf(store.data, m.ym);
      LTC.ui.download(`간이지급명세서_근로소득_${rep.year}년${rep.half}반기.xls`, LTC.xls(halfSheet(rep), [2400, 4200, 3200, 2400, 2400, 2400, 3600, 3600].concat(Array(12).fill(3400)), '자료작성'), 'application/vnd.ms-excel');
      toast(`${rep.year}년 ${rep.half}반기 ${rep.rows.length}명 파일을 받았습니다. 주민등록번호를 채워 올리세요.`);
      return;
    }
    const rows = b.id === 'tax-month' ? monthSheet(taxMonth(m), org, label) : yearSheet(taxYear(store.data, m.ym), org, label);
    LTC.ui.download(b.id === 'tax-month' ? `국세청신고자료_${m.ym}.xls` : `국세청신고자료_${m.ym.slice(0, 4)}년누계_${m.ym.slice(5)}월까지.xls`, LTC.xls(rows, WIDTHS), 'application/vnd.ms-excel');
    toast('엑셀 파일을 받았습니다.');
  });
})();
