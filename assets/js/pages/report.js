/* 4대보험 신고서: 이달 가입·해지할 직원을 모아 공단 서식 그대로 인쇄한다.
   신고서에 직접 적은 값(주민등록번호, 전화번호 등)은 이 화면에만 있고 저장하지 않는다 */
(() => {
  const LTC = window.LTC, { store, fmt } = LTC;
  const { rowOf, pagesOf } = LTC.filing;
  const { app, bar, esc, monthLabel, start, render, select, toast, empty, notices, oldInsNotice, link } = LTC.ui;

  const off = new Set();   // 신고서에서 뺀 일
  const extra = [];        // 직접 넣은 직원 {id, type}
  const edits = {};        // 신고서에 고쳐 적은 값
  const TYPE = { join: '취득', leave: '상실' };

  /* ---------- 신고할 일 ---------- */

  const hour = (n) => fmt(Math.round(n * 10) / 10);
  function todoTable(m, list) {
    return `<div class="scroll"><table>
      <thead><tr><th scope="col" class="w0"><span class="sr">신고서에 넣기</span></th><th scope="col">직원</th><th scope="col" class="r">근무시간<br>지난달 → 이달</th><th scope="col">할 일</th><th scope="col">신고서</th><th scope="col">처리</th></tr></thead>
      <tbody>${list.map(({ p, f }) => `<tr${f.done ? ' class="dim"' : ''}>
        <td class="w0">${f.type === 'check' ? '' : `<input type="checkbox" data-use="${esc(f.key)}" aria-label="${esc(p.staff.name)} 신고서에 넣기"${used(f) ? ' checked' : ''}>`}</td>
        <th scope="row" class="nw">${esc(p.staff.name)}<span class="sub">${p.insured.age === null ? '나이 모름' : `만 ${p.insured.age}세`}</span></th>
        <td class="r">${p.insured.prev === undefined ? '–' : hour(p.insured.prev)} → <strong>${hour(p.insured.hours)}</strong></td>
        <td class="todo">${esc(f.text)}</td><td class="nw">${f.type === 'check' ? '없음' : TYPE[f.type] + ' 신고서'}</td>
        <td class="nw"><label class="k"><input type="checkbox" data-done="${esc(f.key)}"${f.done ? ' checked' : ''}><span>${f.type === 'check' ? '확인함' : '신고함'}</span></label></td></tr>`).join('')}</tbody></table></div>`;
  }
  const used = (f) => f.type !== 'check' && (f.done ? off.has('in:' + f.key) : !off.has(f.key));

  function rowsFor(type, m, list) {
    const cache = { [m.ym]: m };
    const compute = (ym) => (cache[ym] = cache[ym] || LTC.computeMonth(store.data, ym));
    const by = new Map(), manual = new Set();
    list.filter(({ f }) => f.type === type && used(f)).forEach(({ p, f }) => by.set(p, (by.get(p) || []).concat(f)));
    extra.filter((x) => x.type === type).forEach((x) => {
      const p = m.pays.find((y) => y.staff.id === x.id);
      if (!p || by.has(p)) return;
      const i = LTC.insuranceOf(p.staff);
      manual.add(p);
      by.set(p, [{ why: type === 'leave' && p.staff.leave ? 'quit' : 'manual', date: '', code: type === 'join' ? { np: '01' } : {}, kinds: ['np', 'hi', 'ei', 'wc'].filter((k) => (k === 'ei' ? i.ei !== 'none' : k === 'wc' ? i.wc : p.insured[k])) }]);
    });
    return Array.from(by).map(([p, fs]) => {
      const row = Object.assign(rowOf(type, p, fs, store.data, compute), edits[`${type}:${p.staff.id}`]);
      row.manual = manual.has(p);
      return row;
    });
  }

  /* ---------- 서식의 칸 ---------- */

  const box = (r, f, label, cls) => (r ? `<input type="text" class="pi ${cls || ''}${r.need.includes(f) ? ' need' : ''}" data-row="${esc(r.key)}" data-f="${f}" value="${esc(r[f])}" placeholder=" " autocomplete="off" aria-label="${esc(r.name)} ${label}">` : '');
  const mark = (on, text, o) => `<label class="mk"><input type="checkbox"${on ? ' checked' : ''}${o || ' disabled'}><span>${text}</span></label>`;
  const rowMark = (r, f, text) => mark(r && r[f], text, r ? ` data-row="${esc(r.key)}" data-f="${f}"` : '');
  const org = (f, label, cls) => `<input type="text" class="pi ${cls || ''}${['bizNo', 'name', 'address', 'tel', 'owner'].includes(f) ? ' need' : ''}" data-org="${f}" data-key="org-${f}" value="${esc(store.data.org[f] || '')}" placeholder=" " autocomplete="off" aria-label="${label}">`;
  const cols = (list) => `<colgroup>${list.map((w) => `<col style="width:${(w / list.reduce((a, b) => a + b, 0) * 100).toFixed(3)}%">`).join('')}</colgroup>`;
  const four = (page) => Array.from({ length: 4 }, (_, i) => page[i] || null);
  const today = new Date();
  const sign = (who) => `<p class="p-date">${today.getFullYear()}년&emsp;${today.getMonth() + 1}월&emsp;${today.getDate()}일</p>
    <p class="p-sign"><span>${who}</span>${org('owner', '대표자 이름', 'owner')}<span class="faint fm-seal">(서명 또는 인)${store.data.org.ownerSeal ? `<img src="${esc(store.data.org.ownerSeal)}" alt="">` : ''}</span><span>/ ${mark(false, '보험사무대행기관')}</span><span class="faint">(서명 또는 인)</span></p>
    <p class="p-to"><strong>국민연금공단 이사장/국민건강보험공단 이사장/근로복지공단 ○○지역본부(지사)장</strong> 귀하</p>
    <p class="p-size">297mm×210mm[백상지(80g/㎡) 또는 중질지(80g/㎡)]</p>`;
  const title = (page, word) => {
    const any = (k) => page.some((r) => r[k]);
    const t = (name, k, who) => `<span>${name} ${mark(any(k), `${who} 자격${word} 신고서`)}</span>`;
    return `<h3 class="p-title">${t('국민연금', 'np', '사업장가입자')}${t('건강보험', 'hi', '직장가입자')}${t('고용보험', 'ei', '근로자 피보험')}${t('산재보험', 'wc', '근로자')}</h3>`;
  };

  function joinPaper(page) {
    return `<article class="paper">
      <p class="p-no">■ 국민건강보험법 시행규칙 [별지 제6호서식] &lt;개정 2025. 12. 1.&gt;</p>${title(page, '취득')}
      <p class="p-tip">※ 유의사항 및 작성방법은 2쪽을 참고해 주시기 바라며, 색상이 어두운 란은 신고인이 적지 않습니다.<br>※ [&nbsp;&nbsp;]에는 해당되는 곳에 "√" 표시를 합니다.<span>(5쪽 중 1쪽)</span><br>※ 같은 사람의 4대 사회보험의 자격취득일 또는 월 소득액(소득월액, 보수월액, 월평균보수액)이 서로 다른 경우 줄을 달리하여 적습니다.</p>
      <table class="p-gray">${cols([275, 560, 295])}<tr><td>접수번호</td><td>접수일시</td><td>처리기간: 3일(고용·산재보험은 5일)</td></tr></table>
      <table class="p-org">${cols([95, 100, 220, 243, 220, 252])}
        <tr><th rowspan="3">사업장</th><td colspan="2"><i>사업장관리번호</i>${org('bizNo', '사업장관리번호')}</td><td><i>명칭</i>${org('name', '기관 이름')}</td><td><i>단위사업장 명칭</i></td><td><i>영업소 명칭</i></td></tr>
        <tr><td colspan="5"><i>소재지</i><span class="p-addr">${org('address', '소재지')}<span class="nw">우편번호(${org('zip', '우편번호', 'zip')})</span></span></td></tr>
        <tr class="one"><td><i>전화번호</i></td><td colspan="2">${org('tel', '전화번호')}</td><td colspan="2"><span class="p-in"><i>팩스번호</i>${org('fax', '팩스번호')}</span></td></tr></table>
      <table class="p-org one">${cols([95, 320, 243, 472])}<tr><th>보험사무<br>대행기관</th><td><i>번호</i></td><td><i>명칭</i></td><td><i>하수급인 관리번호(건설공사 등의 미승인 하수급인만 해당합니다)</i></td></tr></table>
      <table class="p-list">${cols([22, 131, 41, 73, 148, 77, 47, 51, 43, 64, 60, 53, 58, 56, 40, 70, 59, 37])}
        <thead>
          <tr><th rowspan="4">구<br>분</th><th>성명</th><th>국적</th><th rowspan="4">대표자<br>여부</th><th rowspan="4">월 소득액<br><small>(소득월액·보수월액·<br>월 평균보수액)<br>(원)</small></th><th rowspan="4">자격<br>취득일<br><small>(YYYY.<br>MM.DD)</small></th><th colspan="3">국민연금</th><th colspan="4">건강보험</th><th colspan="5">고용보험ㆍ산재보험</th></tr>
          <tr><th rowspan="3">주민등록번호<br><small>(외국인등록번호ㆍ<br>국내거소신고번호)</small></th><th rowspan="3">체류<br>자격</th><th rowspan="3">자격<br>취득<br>부호</th><th rowspan="3">특수<br>직종<br>부호</th><th rowspan="3">직역<br>연금<br>부호</th><th rowspan="3">자격<br>취득<br>부호</th><th rowspan="3">보험료<br>감면<br>부호</th><th colspan="2"><small>공무원ㆍ교직원</small></th><th rowspan="3">직종</th><th rowspan="3">1주<br>소정<br>근로<br>시간</th><th rowspan="3">계약<br>종료<br>연월<br><small>(계약직만 작성)</small></th><th colspan="2" rowspan="2"><small>보험료 부과구분<br>(해당자만 작성)</small></th></tr>
          <tr><th rowspan="2"><small>회계명<br>/부호</small></th><th rowspan="2"><small>직종명<br>/부호</small></th></tr>
          <tr><th>부호</th><th>사유</th></tr>
        </thead>
        <tbody>${four(page).map((r, i) => `
          <tr class="a"><td rowspan="3">${i + 1}</td><td>${box(r, 'name', '성명', 'c')}</td><td>${box(r, 'nation', '국적', 'c')}</td>
            <td rowspan="3" class="l${r && r.need.includes('ceo') && !r.ceoYes && !r.ceoNo ? ' ask' : ''}">${rowMark(r, 'ceoYes', '예')}<br>${rowMark(r, 'ceoNo', '아니오')}</td>
            <td rowspan="3">${box(r, 'income', '월 소득액', 'c')}</td><td rowspan="3">${box(r, 'date', '자격취득일', 'c')}</td>
            <td rowspan="2" colspan="3">${rowMark(r, 'np', '국민연금')}<br><small>(${rowMark(r, 'npWant', '취득 월 납부 희망')})</small></td>
            <td rowspan="2" colspan="4" class="l">${rowMark(r, 'hi', '건강보험')} <small>(${rowMark(r, 'dependent', '피부양자 신청')})</small></td>
            <td rowspan="2" colspan="5" class="l${r && r.need.includes('contract') && !r.contractYes && !r.contractNo ? ' ask' : ''}">${rowMark(r, 'ei', '고용보험')}<small>(계약직 여부: ${rowMark(r, 'contractYes', '예')}, ${rowMark(r, 'contractNo', '아니오')})</small><br>${rowMark(r, 'wc', '산재보험')}</td></tr>
          <tr class="b"><td rowspan="2">${box(r, 'rrn', '주민등록번호', 'c')}</td><td rowspan="2">${box(r, 'visa', '체류자격', 'c')}</td></tr>
          <tr class="d"><td>${box(r, 'npCode', '국민연금 자격취득 부호', 'c')}</td><td></td><td></td><td>${box(r, 'hiCode', '건강보험 자격취득 부호', 'c')}</td><td>${box(r, 'hiCut', '보험료 감면 부호', 'c')}</td><td></td><td></td><td>${box(r, 'jobCode', '직종 부호', 'c')}</td><td>${box(r, 'weekly', '1주 소정근로시간', 'c')}</td><td>${box(r, 'end', '계약종료 연월', 'c')}</td><td>${box(r, 'charge', '부과구분 부호', 'c')}</td><td>${box(r, 'chargeWhy', '부과구분 사유', 'c')}</td></tr>`).join('')}</tbody></table>
      <p class="p-say">위와 같이 자격취득을 신고합니다.</p>${sign('신고인(사용자ㆍ대표자)')}</article>`;
  }

  function leavePaper(page) {
    const any = (k) => page.some((r) => r[k]);
    return `<article class="paper">
      <p class="p-no">■ 국민건강보험법 시행규칙 [별지 제8호서식] &lt;개정 2022. 10. 26.&gt;</p>${title(page, '상실')}
      <p class="p-tip">※ 유의사항 및 작성방법은 뒤쪽을 참고하시기 바라며, 바탕색이 어두운 난은 신고인이 적지 않습니다.<span>(앞쪽)</span><br>※ 같은 사람의 4대 사회보험의 상실일자가 다른 경우 줄을 달리하여 적습니다.</p>
      <table class="p-gray">${cols([376, 375, 378])}<tr><td>접수번호</td><td>접수일자</td><td>처리기간&emsp;&emsp;3일(고용·산재보험은 7일)</td></tr></table>
      <table class="p-org">${cols([126, 251, 251, 250, 251])}
        <tr><th rowspan="2">사업장</th><td><i>사업장관리번호</i>${org('bizNo', '사업장관리번호')}</td><td><i>명칭</i>${org('name', '기관 이름')}</td><td><i>전화번호</i>${org('tel', '전화번호')}</td><td><i>FAX번호</i>${org('fax', '팩스번호')}</td></tr>
        <tr><td colspan="4"><i>소재지</i><span class="p-addr">${org('address', '소재지')}<span class="nw">우편번호(${org('zip', '우편번호', 'zip')})</span></span></td></tr></table>
      <table class="p-org one">${cols([126, 251, 251, 501])}<tr><th>보험사무대행기관</th><td><i>명칭</i></td><td><i>번호</i></td><td><i>하수급인관리번호(건설공사등의 미승인 하수급인에 한함)</i></td></tr></table>
      <table class="p-list leave">${cols([33, 57, 134, 103, 93, 50, 63, 48, 84, 48, 83, 48, 104, 42, 68, 70])}
        <thead>
          <tr><th rowspan="5">일련<br>번호</th><th rowspan="5">성명</th><th rowspan="5">주민등록번호<br><small>(외국인등록번호<br>ㆍ국내거소신고번호)</small></th><th rowspan="5">전화번호<br><small>(휴대전화번호)</small></th><th rowspan="5">상실<br>연월일<br><small>(YYYY.MM.DD)</small></th><th colspan="2">국민연금</th><th colspan="5">건강보험</th><th colspan="4">${mark(any('ei'), '고용보험')} ${mark(any('wc'), '산재보험')}</th></tr>
          <tr><th rowspan="4">상실<br>부호</th><th rowspan="4"><small>초일<br>취득ㆍ<br>당월<br>상실자<br>납부여부</small></th><th rowspan="4">상실<br>부호</th><th colspan="4">연간 보수 총액</th><th colspan="2">상 실 사 유</th><th><small>해당 연도<br>보수 총액</small></th><th><small>전년도<br>보수 총액</small></th></tr>
          <tr><th colspan="2">해당 연도</th><th colspan="2">전년도</th><th rowspan="3">구체적 사유</th><th rowspan="3">구분<br>코드</th><th rowspan="2">고용보험</th><th rowspan="2">고용보험</th></tr>
          <tr><th rowspan="2">보수 총액</th><th rowspan="2"><small>근무<br>개월수</small></th><th rowspan="2">보수 총액</th><th rowspan="2"><small>근무<br>개월수</small></th></tr>
          <tr><th>산재보험</th><th>산재보험</th></tr>
        </thead>
        <tbody>${four(page).map((r, i) => `
          <tr class="e"><td rowspan="2">${r ? i + 1 : ''}</td><td rowspan="2">${box(r, 'name', '성명', 'c')}</td><td rowspan="2">${box(r, 'rrn', '주민등록번호', 'c')}</td><td rowspan="2">${box(r, 'tel', '전화번호', 'c')}</td><td rowspan="2">${box(r, 'date', '상실 연월일', 'c')}</td>
            <td rowspan="2">${box(r, 'npCode', '국민연금 상실부호', 'c')}</td><td rowspan="2"><small>희망<br>${rowMark(r, 'npWant', '<span class="sr">초일취득·당월상실자 납부 희망</span>')}</small></td><td rowspan="2">${box(r, 'hiCode', '건강보험 상실부호', 'c')}</td>
            <td rowspan="2">${box(r, 'pay', '해당 연도 보수 총액', 'c')}</td><td rowspan="2">${box(r, 'months', '해당 연도 근무개월수', 'c')}</td><td rowspan="2">${box(r, 'prevPay', '전년도 보수 총액', 'c')}</td><td rowspan="2">${box(r, 'prevMonths', '전년도 근무개월수', 'c')}</td>
            <td rowspan="2">${r ? `<textarea class="pi c${r.need.includes('reason') ? ' need' : ''}" data-row="${esc(r.key)}" data-f="reason" rows="2" placeholder=" " aria-label="${esc(r.name)} 구체적 상실 사유">${esc(r.reason)}</textarea>` : ''}</td><td rowspan="2">${box(r, 'why', '상실 사유 구분코드', 'c')}</td><td>${box(r, 'eiPay', '고용보험 해당 연도 보수 총액', 'c')}</td><td>${box(r, 'eiPrev', '고용보험 전년도 보수 총액', 'c')}</td></tr>
          <tr class="e"><td>${box(r, 'wcPay', '산재보험 해당 연도 보수 총액', 'c')}</td><td>${box(r, 'wcPrev', '산재보험 전년도 보수 총액', 'c')}</td></tr>`).join('')}</tbody></table>
      <p class="p-say">위와 같이 자격상실(고용종료) 사항을 신고합니다.</p>${sign('신고인ㆍ확인인(사용자ㆍ대표자)')}</article>`;
  }

  const HELP = {
    join: [
      '월 소득액은 근로계약상 과세금액으로 채웠습니다(10원 미만 절사). 1주 소정근로시간은 소수점 첫째 자리에서 반올림해 정수로 표시합니다.',
      '가족요양 60분은 월 20회(20시간), 주 5시간입니다. 90분은 월 30회(45시간), 주 10시간입니다.',
      '일반요양 180분은 월 20회(60시간), 주 14시간입니다. 120분은 월 20회(40시간), 주 9시간입니다.',
      '계약에 방문 시간이 없으면 방문 기록을 참고합니다. 빈칸이나 계약과 다른 값은 직접 입력하세요.',
      '건강보험 자격취득 부호: 00 처음 가입, 05 다른 직장에서 옮김, 06 직장 피부양자였음, 07 지역가입자였음, 13 기타',
      '국민연금 자격취득 부호: 01 18세 이상, 12 월 60시간 미만인데 본인이 원해 가입',
      '계약직이면 ‘예’를 고르고 계약종료 연월을 적으세요.',
    ],
    leave: [
      '보수 총액은 올해 1월(또는 입사한 달)부터의 급여가 모두 들어 있을 때만 자동으로 채웁니다. 비어 있으면 직접 적으세요. 전년도 칸은 전년도 연말정산이나 보수총액 신고를 하지 않았을 때만 적습니다.',
      '국민연금 상실부호: 3 퇴사, 5 만 60세, 22 월 60시간 미만. 만 60세는 생일 다음 날을 상실일로 적습니다.',
      '건강보험 상실부호: 01 퇴직, 02 사망, 13 그 밖의 사유(월 60시간 미만 등)',
      '고용·산재 구분코드: 11 개인 사정으로 퇴사, 12 근로조건 변동 등으로 퇴사, 23 경영상 필요로 퇴사, 26 근로자 잘못으로 해고·권고사직, 31 정년, 32 계약기간 만료, 41 고용보험 비적용',
    ],
  };

  function forms(type, rows, paper) {
    if (!rows.length) return '';
    const pages = pagesOf(rows);
    return `<section><div class="no-print"><h2>자격${TYPE[type]} 신고서 ${rows.length}명, ${pages.length}장</h2>
      ${rows.some((r) => r.manual) ? `<p class="hint">직접 넣은 직원: ${rows.filter((r) => r.manual).map((r) => `${esc(r.name)} <button type="button" class="link del" data-drop="${esc(r.key)}">빼기</button>`).join(', ')}</p>` : ''}</div>
      <div class="scroll papers" tabindex="0" role="region" aria-label="자격${TYPE[type]} 신고서">${pages.map(paper).join('')}</div>
      <ul class="hint no-print">${HELP[type].map((t) => `<li>${t}</li>`).join('')}</ul></section>`;
  }

  /* ---------- 화면 ---------- */

  start(() => {
    const m = LTC.ui.month();
    const list = m.pays.flatMap((p) => p.filings.map((f) => ({ p, f }))).sort((a, b) => !!a.f.done - !!b.f.done || (a.f.type === 'check') - (b.f.type === 'check'));
    const joins = rowsFor('join', m, list), leaves = rowsFor('leave', m, list);
    const left = list.filter((x) => !x.f.done).length;
    const n = joins.length + leaves.length;
    app.innerHTML = `${bar('4대보험 신고서', `<button type="button" class="btn main" id="print"${n ? '' : ' disabled'}>신고서 인쇄</button>`)}
      <div class="no-print">${notices(m)}${oldInsNotice()}
        ${LTC.ui.kpis([['이달 신고·확인할 일', `${list.length}건`], ['아직 처리하지 않은 일', `${left}건`, '', left ? 'bad' : ''], ['취득 신고서 대상', `${joins.length}명`, '', 'plum'], ['상실 신고서 대상', `${leaves.length}명`, '', 'teal']])}
        ${m.ctx.rules === 1 ? '<p class="notice">이 달은 자동 판단 기능이 생기기 전에 마감해 알림이 없습니다. 아래에서 직원을 직접 골라 신고서를 만들 수 있습니다.</p>' : ''}
        ${m.ctx.partial ? `<p class="notice error">${m.ctx.partial === 'now' ? '이달 실적이 있는 직원이 지난달의 절반도 안 됩니다. 이달' : '지난달 실적이 있는 직원이 이달의 절반도 안 됩니다. 지난달'} 실적을 모두 넣어야 60시간 기준이 바뀐 직원을 알 수 있습니다.</p>` : ''}
        <h2 style="margin-top:0">${monthLabel(m.ym)} 신고할 일${left ? ` ${left}건` : ''}</h2>
        ${list.length ? todoTable(m, list) : empty(m.ctx.known ? '이달에는 가입하거나 해지할 직원이 없습니다.' : '이달 근무 실적이 아직 없어 판단할 수 없습니다.')}
        <p class="hint" style="margin-top:10px">이달 실적을 모두 넣은 뒤에 확인하세요. 근무시간이 60시간을 넘나들었는지는 지난달 실적이 있을 때만 알 수 있습니다. 60시간은 실제 근무시간으로 따지고(월급제는 주 소정근로시간), 달 중간에 입사하거나 퇴사한 직원은 한 달로 환산한 시간으로 봅니다. 건강보험은 바뀐 날부터 14일 안에, 나머지는 다음 달 15일까지 신고합니다.</p>
        <div class="actions" style="margin:16px 0 0"><span class="strong">직접 넣기</span><div style="width:180px">${select([['', '직원 고르기']].concat(m.pays.slice().sort((a, b) => a.staff.name.localeCompare(b.staff.name, 'ko')).map((p) => [p.staff.id, p.staff.name])), '', { id: 'add-who', 'aria-label': '신고서에 넣을 직원' })}</div>
          <button type="button" class="btn small" data-add="join">취득 신고서에 넣기</button><button type="button" class="btn small" data-add="leave">상실 신고서에 넣기</button></div>
        ${n ? `<p class="notice" style="margin-top:24px">색이 있는 칸은 눌러서 바로 고칠 수 있고, <span class="ask-key">붉은 칸</span>은 직접 적어야 합니다. 주민등록번호와 전화번호는 저장하지 않으니 여기서 적고 바로 인쇄하거나, 인쇄한 종이에 쓰세요. 기관 정보는 한 번 적으면 다음에도 나옵니다.<br>인쇄해서 서명한 뒤 관할 지사에 팩스로 보내세요. 지사 팩스 번호는 국민연금 1355, 건강보험 1577-1000, 근로복지공단 1588-0075에서 알려 줍니다.</p>` : ''}</div>
      ${forms('join', joins, joinPaper)}${forms('leave', leaves, leavePaper)}`;
  });

  app.addEventListener('change', (e) => {
    const t = e.target, d = t.dataset;
    if (d.row) {
      const row = (edits[d.row] = edits[d.row] || {});
      if (d.f === 'weekly' && t.value.trim() && Number.isFinite(Number(t.value))) t.value = String(Math.round(Number(t.value)));
      row[d.f] = t.type === 'checkbox' ? t.checked : t.value.trim();
      // 예와 아니오는 하나만 고른다
      const other = { ceoYes: 'ceoNo', ceoNo: 'ceoYes', contractYes: 'contractNo', contractNo: 'contractYes' }[d.f];
      if (other && t.checked) row[other] = false;
      if (t.type === 'checkbox') render();
    }
    if (d.org) { store.data.org[d.org] = t.value.trim(); store.save(); LTC.ui.renderRail(); render(); }
    if (d.use) {
      const f = LTC.ui.month().pays.flatMap((p) => p.filings).find((x) => x.key === d.use);
      const key = f.done ? 'in:' + d.use : d.use;
      if (t.checked === !!f.done) off.add(key); else off.delete(key);
      render();
    }
    if (d.done) {
      const filed = store.monthOf(LTC.ui.ym);
      filed.filed = filed.filed || {};
      if (t.checked) filed.filed[d.done] = new Date().toISOString().slice(0, 10);
      else Object.values(store.data.months).forEach((x) => { if (x.filed) delete x.filed[d.done]; });
      store.save(); render();
    }
  });

  app.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.id === 'print') window.print();
    if (b.dataset.add) {
      const id = document.getElementById('add-who').value, type = b.dataset.add;
      if (!id) { toast('직원을 먼저 고르세요.'); return; }
      if (document.querySelector(`.paper [data-row="${CSS.escape(`${type}:${id}`)}"]`)) { toast(`이미 ${TYPE[type]} 신고서에 있습니다.`); return; }
      extra.push({ id, type });
      render(); toast(`${TYPE[type]} 신고서에 넣었습니다.`);
    }
    if (b.dataset.drop) {
      const i = extra.findIndex((x) => `${x.type}:${x.id}` === b.dataset.drop);
      if (i >= 0) extra.splice(i, 1);
      render();
    }
  });
})();
