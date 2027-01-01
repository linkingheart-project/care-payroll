/* 계산 기준: 무엇을 어떻게 계산했고, 무엇을 넣지 않았는지 */
(() => {
  const LTC = window.LTC, { fmt } = LTC;
  const { app, bar, esc, start, link, monthLabel } = LTC.ui;

  const SOURCES = [
    ['2022~2025년 수가, 월 한도액, 인건비 지출비율, 장기근속 장려금', '보건복지부 고시 제2021-324호, 제2022-219호, 제2022-301호, 제2023-289호, 제2024-295호', 'https://www.law.go.kr/admRulHstListR.do?admRulSeq=2100000261096&admRulId=36934'],
    ['2026년 수가, 월 한도액, 인건비 지출비율, 장기근속 장려금', '보건복지부 고시 제2025-247호 (2026. 1. 1. 시행)', 'https://www.law.go.kr/LSW/admRulInfoP.do?admRulSeq=2100000271110'],
    ['2027년 수가, 월 한도액, 인건비 지출비율, 가산', '보건복지부 고시 제2026-310호 (2027. 1. 1. 시행)', 'https://www.mohw.go.kr/board.es?mid=a10409020000&bid=0026&act=view&list_no=1493449'],
    ['2027년 장기요양보험료율', '보건복지부 보도자료 (2026. 10. 30. 제5차 장기요양위원회)', 'https://mohw.go.kr/board.es?act=view&bid=0027&list_no=1492396&mid=a10503010100&nPage=1'],
    ['야간·휴일 가산, 월 한도액 제외 항목, 외박·미이용일', '국민건강보험공단 법령정보의 급여비용 고시 전문', 'https://www.nhis.or.kr/lm/lmxsrv/law/lawFullContent.do?SEQ=1637'],
    ['소득세', '소득세법 시행령 별표 2 근로소득 간이세액표 (2026. 2. 27. 개정)', 'https://www.law.go.kr/LSW/flDownload.do?flSeq=164357181&bylClsCd=110201'],
    ['국민연금 60시간·60세 기준, 자격취득일과 상실일', '국민연금공단 2026년 사업장 실무안내', 'https://m.nps.or.kr/fileDown.do?atchFileId=FL26000090&atchFileSn=1'],
    ['4대보험 자격취득 신고서', '4대사회보험 정보연계센터 서식 (2025. 12. 1. 개정)', 'https://www.4insure.or.kr/pbiz/rece/selectTmpltRcsmDetail.do?bbsId=B0007&pstSn=2056532'],
    ['연장·야간·휴일근로수당, 주휴일, 공휴일, 주 15시간 미만', '근로기준법 제18조, 제55조, 제56조', 'https://www.law.go.kr/법령/근로기준법'],
    ['산재보험료율', '고용노동부 사업종류별 산재보험요율 (공공데이터포털, 2026년)', 'https://www.data.go.kr/data/15068737/fileData.do'],
  ];

  /* 해마다 달라진 것: 두 해의 값을 견준 표와, 숫자로 견줄 수 없는 규칙 */
  const NEWS = /[?&]v=news\b/.test(location.search), f = { year: '', kind: 'diff' };
  function newsView() {
    const R = LTC.ruleNews, K = LTC.kit, ys = R.years(), t = new Date().toLocaleDateString('sv'), y = Number(f.year) || ys[0], all = R.compare(y), list = all.filter((x) => f.kind !== 'diff' || !x.same), rules = R.of(y), D = (d) => d.replace(/-/g, '.'), box = (n, l, o) => `<label class="fsel${f[n] && f[n] !== 'diff' ? ' on' : ''}"><span>${l}</span>${LTC.ui.select(o, String(f[n] || y), { name: `gn-${n}` })}</label>`; let g = '';
    app.innerHTML = `${bar('해마다 달라진 것')}<div class="bd-bar">${box('year', '연도', ys.map((v) => [String(v), `${v}년`]))}${box('kind', '숫자', [['diff', '달라진 것만'], ['all', '모두 보기']])}<b class="bd-n">숫자 ${all.filter((x) => !x.same).length}가지, 규칙 ${rules.length}가지</b></div>
      <div class="gn-two"><section><h2>달라진 규칙</h2>${rules.length ? K.table(['시행일', '분야', '달라진 것', '할 일', '여는 곳'], rules.map((r) => `<tr><td class="nw">${r.from > t ? `<span class="tagu soon">${D(r.from)}</span>` : D(r.from)}</td><td class="nw">${esc(r.area)}</td><td class="l">${esc(r.what)}<small class="hint">${esc(r.law)}</small></td><td class="l">${esc(r.todo)}</td><td class="nw">${LTC.ui.canOpen(r.go[0]) ? `<a href="${link(r.go[0])}">${esc(r.go[1])}</a>` : esc(r.go[1])}</td></tr>`), { cls: 'gn-r' }) : `<p class="hint">${y}년에 달라진 규칙은 아직 정리하지 않았습니다. 옆의 숫자는 두 해의 고시 값을 견준 것입니다.</p>`}</section>
      <section><h2>달라진 숫자</h2>${K.table(['구분', '항목', `${y - 1}년`, `${y}년`, '차이'], list.map((x) => { const h = x.g !== g; g = x.g; return `<tr${x.same ? '' : ' class="gn-on"'}><td class="nw gn-c">${h ? esc(x.g) : `<span class="sr">${esc(x.g)}</span>`}</td><th scope="row" class="l">${h ? `<small class="gn-g">${esc(x.g)}</small>` : ''}${esc(x.t)}</th><td class="r">${x.a || '–'}</td><td class="r"><b>${x.b || '–'}</b></td><td class="r">${x.same || !x.a || !x.b ? '–' : x.pct ? `${x.d > 0 ? '+' : ''}${x.d}%p` : `${x.up > 0 ? '+' : ''}${x.up}%`}</td></tr>`; }), { cls: 'gn-n', none: `${y}년에 달라진 숫자가 없습니다.` })}</section></div>
      <p class="hint bd-legend">숫자는 급여 계산에 쓰는 값 그대로입니다. 규칙은 고시와 법령에서 확인한 것만 적었습니다. 방문요양·방문목욕·방문간호에 해당하는 것만 나옵니다.</p>`;
  }
  app.addEventListener('change', (e) => { const n = e.target.name || ''; if (!n.startsWith('gn-')) return; f[n.slice(3)] = e.target.value; LTC.ui.render(); });

  start(() => {
    if (NEWS) { newsView(); return; }
    const ym = LTC.ui.ym;
    const r = LTC.ratesFor(ym, LTC.store.data.rateOverrides);
    const sev = r.severe || LTC.SEVERE;
    const tr = (a, b, c) => `<tr><th scope="row">${a}</th><td class="r">${b}</td><td class="r">${c}</td></tr>`;
    // fmt는 소수 둘째 자리까지만 보여 주므로 요율은 따로 적는다 (건강보험 3.595%)
    const rate = (n) => String(Math.round(n * 10000) / 10000) + '%';
    const half = (n) => rate(n / 2);
    app.innerHTML = `${bar('계산 기준')}<div class="prose">
      <p class="lead">${monthLabel(ym)}에 적용하는 값입니다. 왼쪽 위에서 달을 바꾸면 그달 기준으로 바뀝니다.</p>
      <div class="chips no-print" role="group" aria-label="연도 골라 보기">${Object.keys(LTC.YEARS).sort().map((y) => `<button type="button" class="btn small" data-year="${y}" data-key="year-${y}" aria-pressed="${ym.slice(0, 4) === y}">${y}년${ym.slice(0, 4) === y ? ' (보는 중)' : ''}</button>`).join('')}</div>
      <p class="hint no-print">요율과 수가는 법령·고시 값이라 여기서는 보기만 합니다. 기관마다 다른 값은 <a href="${link('settings')}">설정</a>의 연도별 기준값에서 고칩니다.</p>

      <h2>4대보험</h2>
      <div class="scroll"><table class="narrow"><thead><tr><th scope="col">보험</th><th scope="col" class="r">직원</th><th scope="col" class="r">기관</th></tr></thead><tbody>
        ${tr('국민연금', half(r.np), half(r.np))}
        ${tr('건강보험', half(r.hi), half(r.hi))}
        ${tr('장기요양보험', `건강보험료의 ${rate(r.ltc)}`, `건강보험료의 ${rate(r.ltc)}`)}
        ${tr('고용보험', rate(r.ei), rate(r.ei + r.eiStab))}
        ${tr('산재보험', '없음', rate(r.wc))}
      </tbody></table></div>
      <p class="hint" style="margin-top:10px">비과세를 뺀 급여에 곱하고 10원 미만은 버립니다. 국민연금 기준소득월액은 ${fmt(r.npMin)}원에서 ${fmt(r.npMax)}원 사이로 맞춥니다. 고용안정·직업능력개발은 150인 미만, 산재는 ‘전문·보건·교육·여가 관련 서비스업’ 요율에 출퇴근재해 요율을 더했습니다. 공단이 고지한 금액과 다르면 직원 정보에 신고 소득월액을 넣으세요.</p>
      <p>달마다 근무시간과 나이를 보고 보험료를 뗄지 정합니다. 이와 다르게 하려면 직원이나 급여계약 화면의 공제 항목에서 고르세요.</p>
      <ul>
        <li><strong>국민연금</strong>은 월 60시간 미만이거나 만 60세가 된 달의 다음 달부터 떼지 않습니다.</li>
        <li><strong>건강보험과 장기요양보험</strong>은 월 60시간 미만이면 떼지 않습니다. 나이 제한은 없습니다.</li>
        <li><strong>고용보험</strong>은 월 60시간 미만이어도 3개월 이상 계속 일하면 대상이라 자동으로 빼지 않습니다. 만 65세가 지나 입사한 직원은 실업급여 몫을 떼지 않으니 공제 항목에서 ‘실업급여 제외’를 고르세요.</li>
        <li><strong>산재보험</strong>은 근무시간과 나이에 상관없이 기관이 냅니다.</li>
        <li><strong>취득 신고서의 월 소득액과 1주 소정근로시간</strong>은 그달에 실제로 일한 시간과 상관없이 항상 근로계약대로 한 달을 일한 것으로 계산합니다. 가족요양 60분은 월 20시간, 90분은 월 45시간, 일반요양은 월 20회(180분 60시간, 120분 40시간)입니다. 월 소득액은 10원 미만을 버리고, 1주 소정근로시간은 소수 첫째 자리에서 반올림해 정수로 적습니다.</li>
        <li><strong>퇴사 처리</strong>: 직원 화면에서 직원을 고르고 ‘퇴사 처리’를 누르면 퇴사일만 넣습니다. 직원 정보와 지난 급여, 실적은 지우지 않고 ‘퇴사’ 목록에 남습니다.</li>
        <li><strong>대표자</strong>는 고용보험과 산재보험을 계산하지 않습니다. 설정의 대표자 이름과 같은 직원은 자동으로 대표자로 표시하고, 직원의 공제 항목에서 켜고 끌 수 있습니다.</li>
        <li>1일이 아닌 날 입사한 달에는 국민연금과 건강보험을 떼지 않고 다음 달부터 뗍니다.</li>
        <li>60시간은 이달 실제 근무시간으로 봅니다(월급제는 주 소정근로시간). 지난달과 달리 60시간을 넘거나 밑돌면 <a href="${link('report')}">4대보험 신고서</a>에서 신고할 일로 알려 줍니다.</li>
        <li>60시간 미만이어도 월 소득이 220만 원 이상이거나 다른 직장과 합쳐 60시간이 넘으면 국민연금에 가입할 수 있습니다. 이런 직원은 공제 항목에서 ‘60시간 미만도 적용’을 고르세요.</li>
      </ul>
      ${r.pending.length ? `<ul>${r.pending.map((p) => `<li>${esc(p.text)}</li>`).join('')}</ul>` : ''}

      <h2>급여</h2>
      <ul>
        <li><strong>기본급 나누기</strong>: 계약에 적은 ① 기본급에서 ② 시급, ③ 주휴수당, ④ 연차수당을 그해 최저시급으로 계산해 차례로 채우고, 남는 돈을 ⑤ 기타수당으로 적습니다. 1시간분은 시급 ${fmt(r.minWage)}원, 주휴수당은 그 20%인 ${fmt(LTC.hourUnits(r.minWage).juhyu)}원, 연차수당은 ${fmt(LTC.hourUnits(r.minWage).annual)}원입니다. 연차수당은 1년에 15일을 1년 근무일 260.4일로 나눈 비율(약 5.76%)입니다.</li>
        <li><strong>시급제</strong>는 방문 실적의 제공시간과 ‘방문 외 근무시간’을 더해 계산합니다. 방문요양 180분은 3시간, 방문목욕은 1시간으로 봅니다.</li>
        <li><strong>주휴수당</strong>은 주 15시간 이상일 때 하루치(주 근로시간의 5분의 1, 최대 8시간)를 줍니다. 계약에서 ③ 주휴수당을 켜면 기본급 안에 든 것으로 보고, 끄면 주 15시간 이상인 달에 따로 더합니다.</li>
        <li><strong>급여계약</strong>은 서비스마다 따로 계산합니다. 요양 계약은 요양 방문에만, 목욕 계약은 목욕 방문에만 쓰고, 수급자를 정한 계약은 그 수급자에게 간 방문에만 씁니다. 맞는 계약이 없는 방문은 기본 계약으로 계산합니다. 기본 급여가 없는 일반요양은 해당 월에 유효한 시간별 계약의 시급과 주휴·연차 포함 조건, 잔여 수당 항목이 같으면 다른 시간에도 공통 시급을 적용합니다. 수급자별 계약과 별도 추가 수당은 다른 방문으로 확대하지 않습니다. 적용할 금액이 없으면 급여가 빠졌다고 알립니다.</li>
        <li><strong>고용보험료 지원</strong>: 가족요양과 방문목욕을 한 직원은 직원이 낼 고용보험료만큼을 센터가 수당으로 줍니다. 과세 급여라 세금과 4대보험을 매기고, 그만큼 늘어난 고용보험료까지 맞춰서 넣습니다. 설정에서 끌 수 있습니다.</li>
        <li><strong>급여비용 가산</strong>: 수익률 화면에서 사회복지사 등 배치 인원이나 가산점수를 넣으면 고시 제53조~제62조의 식(가산 기준금액 × 가산점수 ÷ 수급자 수 × 서비스유형점수)으로 가산금액을 계산해 매출에 더합니다.</li>
        <li><strong>청구명세서 가산금</strong>: 청구내역 올리기에 공단 청구명세서(.xls)를 올리면 수급자별 명세서의 가산금액을 모아 그달 가산금으로 씁니다. 올리지 않은 달은 계산한 금액을 씁니다.</li>
        <li><strong>본인부담금</strong>: 방문요양(가족요양 포함), 방문목욕처럼 급여 종류마다 따로 계산해 10원 미만을 버린 뒤 더합니다. 가족요양 본인부담금을 급여에서 빼는 직원은 그 수급자의 방문목욕 본인부담금도 함께 뺍니다.</li>
        <li><strong>이체 파일</strong>: 급여대장의 ‘이체 파일 받기’는 은행 대량이체 양식(.xls)으로 실수령액을 50명씩 나눠 만듭니다. 은행과 계좌번호는 직원 화면이나 ‘여러 명 추가’에서 넣습니다.</li>
        <li><strong>금액 직접 고치기</strong>: 급여대장의 ‘고치기’나 명세서의 ‘금액 고치기’에서 이달 지급·공제 금액을 바꿀 수 있습니다. 고친 줄은 자동 계산 대신 그 금액을 쓰고, 세금과 보험료는 바뀐 급여로 다시 계산합니다.</li>
        <li><strong>추가 수당</strong>: 급여계약과 템플릿에 기본급과 따로 주는 수당을 넣을 수 있습니다. 1회마다, 1시간마다, 매월 가운데 고르고, 그 계약으로 계산한 방문에만 붙습니다.</li>
        <li><strong>계약 기간</strong>은 회계연도(1월 1일~12월 31일, 장기요양기관 재무·회계 규칙 제12조)로 채우고 고칠 수 있습니다. 기간이 끝나도 새 계약을 넣을 때까지 같은 조건으로 계산하고 알려 줍니다.</li>
        <li><strong>본인부담금 급여공제</strong>는 그 직원이 한 가족요양에서 수급자가 낼 본인부담금을 세금과 보험료를 뗀 뒤 급여에서 뺍니다. 매출은 그대로입니다.</li>
        <li><strong>월급제</strong>는 주 40시간이면 월 209시간으로 통상시급을 구합니다. 중간에 입사하거나 퇴사하면 재직 일수로 나눕니다.</li>
        <li><strong>최저임금</strong>은 기본급이 한 시간에 ${fmt(r.minWage)}원(주휴수당이 들어 있으면 ${fmt(r.minWage + LTC.hourUnits(r.minWage).juhyu)}원)보다 적으면 알려 줍니다.</li>
        <li><strong>식대와 차량유지비</strong>는 각각 월 20만 원까지 비과세로 처리하고, 넘는 금액은 기타수당으로 옮겨 세금과 보험료를 계산합니다. 식대는 식사를 따로 주지 않을 때, 차량유지비는 직원이 자기 차를 업무에 쓰고 그 비용을 따로 받지 않을 때만 비과세입니다.</li>
        <li><strong>연장·야간·휴일근로수당</strong>은 근로기준법 제56조에 따라 연장 1.5배, 야간(22~06시) 0.5배 추가, 휴일 8시간까지 1.5배, 8시간을 넘으면 2배입니다. 가족요양과 가족목욕에는 붙이지 않습니다. 통상시급은 시급에 기타수당을 더한 값이고 주휴수당, 연차수당, 차량유지비는 뺍니다.</li>
        <li><strong>공휴일에 일한 시급제 직원</strong>은 일한 몫 1.5배에 유급휴일수당 1배를 더해 2.5배를 받습니다(제55조 제2항). 월급제는 월급에 이미 들어 있어 더하지 않습니다.</li>
        <li><strong>주 15시간 미만</strong>이면 주휴일, 공휴일, 연차 규정이 적용되지 않아(제18조 제3항) 휴일 가산과 유급휴일수당을 넣지 않습니다.</li>
        <li><strong>5인 미만 사업장</strong>으로 설정하면 연장·야간·휴일 가산과 유급휴일수당을 넣지 않습니다.</li>
        <li><strong>소득세</strong>는 근로소득 간이세액표 값을 그대로 씁니다. 8~20세 자녀 공제와 80·100·120% 선택을 반영하고, 1,000원 미만이면 떼지 않습니다. 지방소득세는 소득세의 10%입니다.</li>
        <li><strong>퇴직 적립</strong>은 주 15시간 이상 근무한 달에 지급총액의 12분의 1을 비용으로 잡습니다.</li>
      </ul>

      <h2>매출</h2>
      <ul>
        <li>방문요양과 방문간호는 일요일 ${r.add.sunday}%, 22~06시 ${r.add.night}%를 가산하고, 유급휴일은 방문요양 ${r.add.holiday}%, 방문간호 ${r.add.nurseHoliday}%를 가산합니다. 겹쳐서 가산하지 않습니다.</li>
        <li>주야간보호는 18~22시 ${r.add.dayEvening}%, 공휴일 ${r.add.dayHoliday}%를 가산하고, 미이용일은 월 5일까지 50%로 계산합니다. 8시간 이상 이용이 월 15일을 넘으면 월 한도액을 1·2등급 10%, 3~5등급 20% 늘려 봅니다.</li>
        <li>입소시설 외박은 월 15일까지 50%로 계산합니다.</li>
        <li>1·2등급 중증 가산금은 매출에 더하고 같은 금액을 요양보호사 급여에 넣습니다. ${Number(ym.slice(0, 4))}년은 방문요양 ${sev.care.slice().reverse().map((t) => `${t[0]}분 이상 ${fmt(t[1])}원`).join(', ')}${sev.bathPerWorker ? `, 방문목욕 한 사람에 ${fmt(sev.bathPerWorker)}원` : ''}입니다.</li>
        <li>장기근속 장려금은 ${Number(ym.slice(0, 4))}년에 ${['visit', 'facility'].map((k) => `${k === 'visit' ? '방문형' : '시설형'} ${LTC.longevityOf(r)[k].slice().reverse().map((t) => `${t[0] / 12}년 ${fmt(t[1])}원`).join(', ')}`).join(' / ')}입니다.</li>
        <li>근속수당: 입사한 지 1년이 지난 직원이 일반요양을 한 시간마다 500원(설정에서 바꿀 수 있음)을 센터가 더 줍니다.</li>
        <li>장기근속 장려금(공단)과 근속수당(센터)은 따로 계산해 따로 적습니다. 장려금은 기관부담분을 떼지 않고 전액 주고, 과세 급여로 계산합니다.</li>
        <li>중증 수급자 가산금은 가족요양에는 없습니다. 가족요양을 하는 수급자에게 간 방문목욕에도 넣지 않습니다.</li>
        <li>장기근속 장려금은 입사일을 넣은 요양보호사, 사회복지사, 간호사, 간호조무사, 물리·작업치료사, 치과위생사, 위생원(2026년부터)에게 자동으로 넣고, 가족요양 시간은 월 근무시간에서 뺍니다.</li>
      </ul>

      <h2>공단 청구내역</h2>
      <ul>
        <li>청구내역상세 엑셀의 수가를 그대로 매출로 씁니다. 방문목욕은 직원 두 명의 줄을 한 번의 방문으로 묶고, 심사불능 뒤 다시 청구한 방문은 한 번만 셉니다.</li>
        <li>심사불능으로만 남은 방문은 파일을 올릴 때 달마다 고릅니다. ‘모두 넣기’는 급여와 매출에, ‘근무시간만 넣기’는 급여에만 넣고, ‘모두 빼기’는 어디에도 넣지 않습니다. 처음에는 ‘근무시간만 넣기’로 되어 있습니다.</li>
        <li>‘월한도초과’ 줄은 한도 안에서 공단에 청구한 금액만 적혀 있습니다. 한도를 넘어 전액 본인부담으로 받은 돈은 운영비의 기타 수입에 넣으세요.</li>
        <li>직원은 이름으로 구분합니다. 이름이 같은 직원이 두 명이면 한 사람으로 합쳐지니, 서비스 실적에서 담당 직원을 나눠 주세요.</li>
        <li>270분 이상 방문은 시작·종료 시각을 30분 단위로 내려 근무시간을 계산합니다.</li>
      </ul>

      <h2>수익률</h2>
      <p>매출(수가, 지원·가산금, 기타 수입)에서 총인건비(지급총액, 사업주 보험료, 퇴직 적립)와 운영비를 뺀 금액을 매출로 나눈 값입니다. 법인세나 대표자 소득세는 빼지 않았습니다.</p>

      <h2>자동으로 계산하지 않는 것</h2>
      <ul>
        <li>인력 추가배치 가산, 사회복지사 가산, 인력기준 미달 감산. 해당 금액은 <a href="${link('expenses')}">운영비</a>의 기타 수입에 직접 넣으세요.</li>
        <li>치매전담실 수가, 종일 방문요양, 원거리 교통비, 주야간 이동서비스 비용, 요양보호사 수 2.1명당 1명 미만 시설의 수가. 설정에서 수가를 고치거나 기타 수입에 넣으세요.</li>
        <li>하루에 두 번 이상 방문한 중증 수급자의 1일 상한, 방문목욕 60분 미만 감액, 방문간호 첫 3회 본인부담 면제.</li>
        <li>60시간 미만 직원의 고용보험이 3개월이 됐는지, 둘 이상 직장의 근무시간 합계, 일용직 세금, 연말정산, 4대보험 정산 보험료.</li>
      </ul>
      <p>급여 지급과 신고 전에는 공단 고지액과 노무·세무 담당자 확인을 거치세요.</p>

      <h2>근거 자료</h2>
      <ul>${SOURCES.map(([a, b, u]) => `<li>${a}: <a href="${u}" target="_blank" rel="noopener noreferrer">${b}</a></li>`).join('')}</ul>
      <p class="hint">2026년 12월 20일에 확인한 내용입니다.</p>
    </div>`;
  });

  // 연도 단추: 같은 달의 그 연도로 옮겨 그해 기준을 보여 준다
  app.addEventListener('click', (e) => { const y = e.target.dataset.year; if (y) LTC.ui.goMonth(`${y}-${LTC.ui.ym.slice(5)}`); });
})();
