/* 계산 기준: 무엇을 어떻게 계산했고, 무엇을 넣지 않았는지 */
(() => {
  const LTC = window.LTC, { fmt } = LTC;
  const { app, esc, start, link, monthLabel } = LTC.ui;

  const SOURCES = [
    ['2026년 수가, 월 한도액, 인건비 지출비율, 장기근속 장려금', '보건복지부 고시 제2025-247호 (2026. 1. 1. 시행)', 'https://www.law.go.kr/LSW/admRulInfoP.do?admRulSeq=2100000271110'],
    ['2027년 수가, 월 한도액, 장기요양보험료율', '보건복지부 보도자료 (2026. 10. 30. 제5차 장기요양위원회)', 'https://mohw.go.kr/board.es?act=view&bid=0027&list_no=1492396&mid=a10503010100&nPage=1'],
    ['야간·휴일 가산, 월 한도액 제외 항목, 외박·미이용일', '국민건강보험공단 법령정보의 급여비용 고시 전문', 'https://www.nhis.or.kr/lm/lmxsrv/law/lawFullContent.do?SEQ=1637'],
    ['소득세', '소득세법 시행령 별표 2 근로소득 간이세액표 (2026. 2. 27. 개정)', 'https://www.law.go.kr/LSW/flDownload.do?flSeq=164357181&bylClsCd=110201'],
    ['산재보험료율', '고용노동부 사업종류별 산재보험요율 (공공데이터포털, 2026년)', 'https://www.data.go.kr/data/15068737/fileData.do'],
  ];

  start(() => {
    const ym = LTC.ui.ym;
    const r = LTC.ratesFor(ym, LTC.store.data.rateOverrides);
    const tr = (a, b, c) => `<tr><th scope="row">${a}</th><td class="r">${b}</td><td class="r">${c}</td></tr>`;
    // fmt는 소수 둘째 자리까지만 보여 주므로 요율은 따로 적는다 (건강보험 3.595%)
    const rate = (n) => String(Math.round(n * 10000) / 10000) + '%';
    const half = (n) => rate(n / 2);
    app.innerHTML = `<div class="prose">
      <h1>계산 기준</h1>
      <p class="lead">${monthLabel(ym)}에 적용하는 값입니다. 왼쪽 위에서 달을 바꾸면 그달 기준으로 바뀝니다.</p>

      <h2>4대보험</h2>
      <div class="scroll"><table class="narrow"><thead><tr><th scope="col">보험</th><th scope="col" class="r">직원</th><th scope="col" class="r">기관</th></tr></thead><tbody>
        ${tr('국민연금', half(r.np), half(r.np))}
        ${tr('건강보험', half(r.hi), half(r.hi))}
        ${tr('장기요양보험', `건강보험료의 ${rate(r.ltc)}`, `건강보험료의 ${rate(r.ltc)}`)}
        ${tr('고용보험', rate(r.ei), rate(r.ei + r.eiStab))}
        ${tr('산재보험', '없음', rate(r.wc))}
      </tbody></table></div>
      <p class="hint" style="margin-top:10px">비과세를 뺀 급여에 곱하고 10원 미만은 버립니다. 국민연금 기준소득월액은 ${fmt(r.npMin)}원에서 ${fmt(r.npMax)}원 사이로 맞춥니다. 고용안정·직업능력개발은 150인 미만, 산재는 ‘전문·보건·교육·여가 관련 서비스업’ 요율에 출퇴근재해 요율을 더했습니다. 공단이 고지한 금액과 다르면 직원 정보에 신고 소득월액을 넣으세요.</p>
      ${r.pending.length ? `<ul>${r.pending.map((p) => `<li>${esc(p.text)}</li>`).join('')}</ul>` : ''}

      <h2>급여</h2>
      <ul>
        <li><strong>시급제</strong>는 방문 실적의 제공시간과 ‘방문 외 근무시간’을 더해 계산합니다. 방문요양 180분은 3시간, 방문목욕은 1시간으로 봅니다.</li>
        <li><strong>주휴수당</strong>은 주 15시간 이상일 때 하루치(주 근로시간의 5분의 1, 최대 8시간)를 줍니다. 주휴 포함 시급이면 시급을 1.2로 나눠 기본급과 주휴수당으로 가릅니다.</li>
        <li><strong>월급제</strong>는 주 40시간이면 월 209시간으로 통상시급을 구합니다. 중간에 입사하거나 퇴사하면 재직 일수로 나눕니다.</li>
        <li><strong>최저임금</strong>은 주휴수당을 뺀 시급이 ${fmt(r.minWage)}원보다 낮으면 알려 줍니다.</li>
        <li><strong>식대와 자가운전보조금</strong>은 각각 월 20만 원까지 비과세로 처리합니다.</li>
        <li><strong>소득세</strong>는 근로소득 간이세액표 값을 그대로 씁니다. 8~20세 자녀 공제와 80·100·120% 선택을 반영하고, 1,000원 미만이면 떼지 않습니다. 지방소득세는 소득세의 10%입니다.</li>
        <li><strong>퇴직 적립</strong>은 주 15시간 이상 근무한 달에 지급총액의 12분의 1을 비용으로 잡습니다.</li>
      </ul>

      <h2>매출</h2>
      <ul>
        <li>방문요양과 방문간호는 일요일 ${r.add.sunday}%, 22~06시 ${r.add.night}%를 가산하고, 유급휴일은 방문요양 ${r.add.holiday}%, 방문간호 ${r.add.nurseHoliday}%를 가산합니다. 겹쳐서 가산하지 않습니다.</li>
        <li>주야간보호는 18~22시 ${r.add.dayEvening}%, 공휴일 ${r.add.dayHoliday}%를 가산하고, 미이용일은 월 5일까지 50%로 계산합니다. 8시간 이상 이용이 월 15일을 넘으면 월 한도액을 1·2등급 10%, 3~5등급 20% 늘려 봅니다.</li>
        <li>입소시설 외박은 월 15일까지 50%로 계산합니다.</li>
        <li>1·2등급 중증 가산금은 매출에 더하고 같은 금액을 요양보호사 급여에 넣습니다.</li>
        <li>장기근속 장려금은 근속 1년 5만 원부터 시작합니다. 방문형은 3년 11만, 5년 13만, 7년 15만 원이고 시설형은 14만, 16만, 18만 원입니다.</li>
      </ul>

      <h2>수익률</h2>
      <p>매출(수가, 지원·가산금, 기타 수입)에서 총인건비(지급총액, 사업주 보험료, 퇴직 적립)와 운영비를 뺀 금액을 매출로 나눈 값입니다. 법인세나 대표자 소득세는 빼지 않았습니다.</p>

      <h2>자동으로 계산하지 않는 것</h2>
      <ul>
        <li>인력 추가배치 가산, 사회복지사 가산, 인력기준 미달 감산. 해당 금액은 <a href="${link('expenses')}">운영비</a>의 기타 수입에 직접 넣으세요.</li>
        <li>치매전담실 수가, 종일 방문요양, 원거리 교통비, 주야간 이동서비스 비용, 요양보호사 수 2.1명당 1명 미만 시설의 수가. 설정에서 수가를 고치거나 기타 수입에 넣으세요.</li>
        <li>하루에 두 번 이상 방문한 중증 수급자의 1일 6,000원 상한, 방문목욕 60분 미만 감액, 방문간호 첫 3회 본인부담 면제.</li>
        <li>두루누리 보험료 지원, 일용직 세금, 연말정산, 4대보험 정산 보험료.</li>
      </ul>
      <p>급여 지급과 신고 전에는 공단 고지액과 노무·세무 담당자 확인을 거치세요.</p>

      <h2>근거 자료</h2>
      <ul>${SOURCES.map(([a, b, u]) => `<li>${a}: <a href="${u}" target="_blank" rel="noopener noreferrer">${b}</a></li>`).join('')}</ul>
      <p class="hint">2026년 12월 20일에 확인한 내용입니다.</p>
    </div>`;
  });
})();
