/* 서식 모음: 수급자·직원을 고르면 저장된 정보로 채운 서식을 보여 주고 인쇄(PDF 저장)한다 */
(() => {
  const LTC = window.LTC, { store } = LTC;
  const { app, bar, esc, start, render, select, empty } = LTC.ui;
  const RQ = '<b class="req" title="평가 매뉴얼 필수사항">*</b>', BQ = '<b class="req blue" title="모니터링 점검항목">*</b>';
  const B = (...xs) => xs.map((x) => `<span class="fm-b"><i>□</i> ${x.replace(/\(\s+\)/g, '(<u class="fm-in"></u>)').replace(/\[ \]/g, '<em class="fm-t">□</em>')}</span>`).join(''), TR = (k, v, n) => `<tr><th scope="row"${n ? ` rowspan="${n}"` : ''}>${k}</th>${v}</tr>`, TD = (v, n) => `<td${n ? ` colspan="${n}"` : ''}>${v}</td>`;
  const gradeOf = (p) => (p ? (LTC.GRADES.find((g) => g.id === p.grade) || {}).label || '' : '');
  /* 가정방문급여 급여관리 업무수행 일지 (세부사항 별지 제24호서식의 칸) */
  function dutySheet(p, org) {
    const lv = '⓪ ① ② ③', ybo = '<td class="c fm-t">□</td><td class="c fm-t">□</td><td class="c fm-t">□</td><td></td>', give = (k) => `<td>${B('제공', '미제공')}</td><td data-k="ok-${k}"></td><td></td>`;
    return `<section id="fm-paper" class="fm-wide"><p class="fm-law">[별지 제24호서식]</p><h1>가정방문급여(통합재가서비스 포함) 급여관리 업무수행 일지</h1><p class="fm-sub">(공통) 방문요양 인지활동형 프로그램관리자 업무수행 일지 · (        )년 (    )월</p>
      <h3>1. 기본정보</h3><table><tbody>
        <tr><th scope="row">수급자 성명</th><td>${esc(p ? p.name : '')}</td><th scope="row">장기요양인정번호</th><td>${esc(p ? p.no || '' : '')}</td><th scope="row">장기요양등급</th><td>${esc(gradeOf(p))}</td></tr>
        <tr><th scope="row">방문일시${BQ}</th><td colspan="2" data-k="when">      년    월    일 (   :   )</td><td colspan="3">${B('급여제공 중 방문', '급여제공 외 시간 방문')}</td></tr>
        <tr><th scope="row">방문장소</th><td colspan="5">${B('수급자 자택', '기타장소(                    )')}</td></tr>
        <tr><th scope="row">방문불가 사유</th><td colspan="5">${B('사망', '입원', '월 중 급여제공 종료', '기타(            )')}<br>내용: <u class="fm-in fm-long"></u></td></tr>
        <tr><th scope="row">방문(확인)자 성명${BQ}</th><td colspan="2" class="r" data-k="by">(서명)</td><th scope="row">시설장(관리책임자) 성명${BQ}</th><td colspan="2" class="r fx">${esc(org.owner || '')} <span class="fm-seal">(서명)${org.ownerSeal ? `<img src="${esc(org.ownerSeal)}" alt="">` : ''}</span></td></tr></tbody></table>
      <h3>2. 욕구조사${BQ}</h3><table><tbody>
        ${TR('가. 보유질환', TD(B('없음', '있음(                              )')))}
        ${TR('나. 영양상태', TD(B('양호', '불량 [ ]식욕부진 [ ]체중감소 [ ]체중과다 [ ]기타(        )')))}
        ${TR('다. 신체상태 1) 보행상태', TD(B('자립보행 가능', '보장구를 사용하여 자립보행 가능', '부축해주면 보행 가능', '보장구를 사용하여 부축을 받아 보행 가능', '보행 불가')))}
        ${TR('2) 신체기능', TD('바닥에 앉은 상태에서 일어서기: ' + B('혼자수행', '지시(준비)도움', '직접(부축)도움', '전혀 수행할 수 없음') + '<br>누운 상태에서 몸 일으켜 앉기: ' + B('혼자수행', '지시(준비)도움', '직접(부축)도움', '전혀 수행할 수 없음')))}
        ${TR('3) 배뇨기능', TD(B('양호', '요실금', '배뇨곤란(배뇨 시 통증, 배뇨지연 등)', '요의 느끼지 못함', '기타(        )')))}
        ${TR('4) 배변기능', TD(B('양호', '변실금', '잦은 설사', '변비', '변의 느끼지 못함', '기타(        )')))}
        ${TR('라. 일상생활기능', TD(`※ ⓪ 혼자 할 수 있음, ① 지시(준비)도움, ② 직접(부축)도움, ③ 전혀 수행할 수 없음<br>1) 식사하기 ${lv}   2) 세수하기 ${lv}   3) 양치질하기(틀니관리) ${lv}   4) 화장실(이동변기) 사용하기 ${lv}`))}
        ${TR('마. 인지 및 행동증상 1) 인지기능', TD(B('양호', '기억력 저하([ ]단기, [ ]장기)', '지남력 저하([ ]시간, [ ]장소, [ ]사람)', '판단력 저하', '이해력 저하', '주의력 저하')))}
        ${TR('2) 행동증상', TD(B('없음', '있음(                              )')))}
        ${TR('바. 동거인', TD(B('독거', '배우자', '자녀', '며느리·사위', '형제·자매', '손자녀', '부모', '친척', '기타(      )')))}</tbody></table>
      <h3>3. 수급자의 심신상태 및 환경변화 <small>※ 직전 방문상태와 비교하여 작성</small></h3><table><thead><tr><th scope="col">심신상태 구분</th><th scope="col">유지</th><th scope="col">악화</th><th scope="col">호전</th><th scope="col">판단근거 (구체적 변화 내용)</th></tr></thead><tbody>
        ${['가. 식사 및 영양상태', '나. 신체상태 — 가) 보행', '나) 신체기능', '다) 배뇨·배변기능', '다. 일상생활 기능 — 가) 위생관리', '나) 일상생활수행', '라. 인지기능', '마. 행동증상', '바. 가족 및 생활환경'].map((k) => `<tr><th scope="row">${k}</th>${ybo}</tr>`).join('')}
        <tr class="fm-h2"><th scope="row">사. 기타 및 종합의견</th><td colspan="4"></td></tr></tbody></table>
      <h3>4. 급여제공 계획 및 내용 확인${BQ} <small>※ 가산이 적용되는 급여관리 업무 수행 시 필수 작성</small></h3><table><thead><tr><th scope="col">급여종류</th><th scope="col">필요영역</th><th scope="col">필요내용</th><th scope="col">필요내용 제공여부</th><th scope="col">제공 확인내용</th><th scope="col">미제공 사유</th></tr></thead><tbody>
        ${['방문요양', '방문목욕', '방문간호'].map((k) => `<tr class="fm-h2"><th scope="row">${k}</th><td></td><td></td>${give(k)}</tr>`).join('')}</tbody></table>
      <h3>5. 인지활동형 프로그램 제공 계획 및 내용 확인 <small>※ 인지활동형 프로그램관리자 필수 작성</small></h3><table><thead><tr><th scope="col">인지활동형 프로그램</th><th scope="col">제공계획</th><th scope="col">필요내용 제공여부</th><th scope="col">제공 확인내용</th><th scope="col">미제공 사유</th><th scope="col">향후 제공계획</th></tr></thead><tbody>
        ${['인지자극활동', '일상생활 함께하기'].map((k) => `<tr class="fm-h2"><th scope="row">${k}</th><td></td>${give(k)}<td></td></tr>`).join('')}</tbody></table>
      <h3>6. 수급자(보호자) 상담${BQ} <small>※ 월 중 1회 통합상담인 경우, 각 급여종류별 상담내용 모두 기재</small></h3><table><tbody><tr class="fm-h3"><td></td></tr></tbody></table>
      <h3>7. 향후계획 및 기타사항</h3><table><tbody>
        ${TR('수급자 욕구 확인', TD(B('서비스 욕구 변화 있음', '변화 없음', '수급자 심신상태 등 변화 있음')))}
        ${TR('급여제공계획 재작성 여부', TD(B('급여제공계획 유지', '욕구조사 재실시 및 급여제공계획서 재작성')))}
        <tr class="fm-h2"><th scope="row">급여제공 관련 유의사항 및 세부계획</th><td data-k="note"></td></tr></tbody></table>
      <div class="fm-sign2"><p>수급자(보호자) 성명:                       (서명)</p><p>급여제공자 성명:                       (서명)</p></div><p class="fm-note no-print">${BQ} 모니터링 점검항목(방문요양 사회복지사 등 배치 가산): 작성항목별(욕구사정, 급여제공계획, 상담) 작성, 급여종류별 작성, 급여제공시간 중 방문, 방문자·시설장 서명</p></section>`;
  }
  const N = LTC.formPapers, FORMS = N.LIST.concat([
    { id: 'c-duty', who: 'client', title: '급여관리 업무수행 일지 (법정 서식)', html: dutySheet },
    { id: 's-phone', who: 'staff', title: '전송단말기 미사용 신청서', own: ['기관명', '신청자', '생년월일'], blank: ['기관기호', '해지요청 전화번호', '신청 사유'], say: '해당기관의 폐업 및 연락두절 등의 사유로 스마트폰 해지 처리가 불가하여 위와 같이 스마트폰 해지를 신청하오니 처리하여 주시기 바랍니다.', sign: ['신청자', '연락처'], foot: '국민건강보험공단 이사장 귀하' },
    { id: 'l-holiday', who: 'list', title: '유급휴일 근무 관리대장' },
    { id: 'c-privacy', who: 'client', title: '개인정보 수집·이용 동의서', lines: ['수집·이용 목적: 장기요양급여 제공, 급여비용 청구, 본인부담금 수납, 상담과 사례관리', '수집 항목: 성명, 생년월일, 주소, 연락처, 장기요양인정번호·등급, 건강 상태, 보호자 성명·연락처', '보유 기간: 급여 제공이 끝난 날부터 5년', '동의를 거부할 수 있으며, 거부하면 급여 제공이 어려울 수 있습니다.'], check: ['개인정보 수집·이용에 동의합니다', '민감정보(건강 상태) 수집·이용에 동의합니다', '공단·지자체 등 법령에 따른 제공에 동의합니다'], sign: ['수급자', '보호자(대리인)'] },
    { id: 'c-safety', who: 'client', title: '수급자 안전관리 안내 확인서', lines: ['아래 내용을 자료와 함께 설명 들었음을 확인합니다.'], check: ['낙상 예방', '욕창 예방', '탈수 예방', '배변 도움', '관절 구축 예방', '치매 예방', '감염 예방', '노인 인권 보호(학대 예방)'], sign: ['설명한 직원', '수급자 또는 보호자'] },
    { id: 'c-visit', who: 'client', title: '가정방문 이용 확인서', lines: ['위 수급자가 본 기관의 재가급여를 아래와 같이 이용하고 있음을 확인합니다.'], blank: ['이용 급여', '이용 기간', '이용 요일·시간', '제출처·용도'], sign: ['기관장'] },
    { id: 'c-handover', who: 'client', title: '업무 인계인수 확인서', lines: ['담당 직원이 바뀌어 수급자에 관한 업무를 아래와 같이 인계·인수합니다.'], blank: ['인계 사유', '급여 구분', '인계인수일', '수급자 상태·특이사항', '급여 제공 시 유의할 점'], sign: ['인계자', '인수자', '확인자'] },
    { id: 's-privacy', who: 'staff', title: '개인정보 수집·이용 동의서 (직원용)', lines: ['수집·이용 목적: 인사·급여 관리, 4대보험·세무 신고, 장기요양기관 인력 신고', '수집 항목: 성명, 생년월일, 주소, 연락처, 계좌, 자격증, 건강검진 결과', '보유 기간: 퇴직한 날부터 3년(법령에서 더 길게 정한 것은 그 기간)', '동의를 거부할 수 있으며, 거부하면 근로계약 체결·유지가 어려울 수 있습니다.'], check: ['개인정보 수집·이용에 동의합니다', '민감정보(건강검진 결과) 수집·이용에 동의합니다', '공단·세무서 등 법령에 따른 제공에 동의합니다'], sign: ['직원'] },
    { id: 's-location', who: 'staff', title: '위치정보 수집·이용 동의서', lines: ['수집·이용 목적: 방문 서비스 시작·종료 확인(전자 태그 전송)', '수집 항목: 서비스 시작·종료 시점의 위치', '보유 기간: 급여비용 청구 관련 서류 보존 기간(5년)'], check: ['위치정보 수집·이용에 동의합니다'], sign: ['직원'] },
    { id: 's-leave', who: 'staff', title: '휴가 신청서', own: ['부서', '직위', '성명'], blank: ['휴가 구분', '휴가 기간 (    일간)', '휴가 사유', '비상연락처', '업무 대행자'], say: '위와 같이 휴가를 신청합니다.', sign: ['신청자'], to: '시설장 귀하' },
    { id: 's-pause', who: 'staff', title: '(휴직, 복직) 신청서', own: ['소속', '직위', '성명', '주소', '전화', '입사년월일', '근속기간'], blank: ['기간 (    년    개월)', '사유'], say: '내부규정에 의거 (휴직, 복직)을 신청하오니 허가하여 주시기 바랍니다.', lines: ['첨부: 사유를 입증할 수 있는 관련 서류'], sign: ['신청인'], to: '시설장 귀하' },
    { id: 's-quit', who: 'staff', title: '사 직 원', own: ['소속', '직위', '성명'], say: '본인은                    사정으로         년     월     일부로 사직하고자 하니 조치하여 주시기 바랍니다.', sign: ['위 원 인'], to: '시설장 귀하' },
    { id: 's-trip', who: 'staff', title: '출장 명령서', own: ['부서', '직위', '성명'], blank: ['출장 지역', '출장 목적', '기간', '비용', '비고'], sign: ['신청자', '기관장'] },
    { id: 's-harass', who: 'staff', title: '성희롱 고충 신청서', own: ['소속', '성명'], blank: ['접수일 · 담당자', '대리인 (소속 · 성별) ※ 대리인이 신청하는 경우', '행위자 (소속 · 성별)', '상담(신청) 내용 ※ 6하 원칙에 따라 문제가 되는 행위, 지속성 여부, 목격자·증인 유무 등', '요구사항 (성희롱의 중지 · 공개사과 · 징계 등 인사조치 · 기타)', '처리 결과'], tall: [3], lines: ['※ 관련 자료 첨부'], sign: ['신청인'] },
    { id: 's-grief', who: 'staff', title: '고충 상담 신청서', own: ['소속', '성명'], blank: ['고충 내용', '바라는 조치', '상담을 바라는 날'], tall: [0], sign: ['신청인', '접수자'] },
    { id: 'l-staff', who: 'list', title: '종사자 관리 대장' },
    { id: 'l-edu', who: 'list', title: '교육시간 관리 대장' },
    { id: 'l-grief', who: 'list', title: '고충 접수 및 처리대장' },
  ]), OLD = Object.fromEntries(N.LIST.flatMap((f) => f.old.map((id) => [id, f.id])));
  // 새 양식으로 바뀐 예전 서식은 저장해 둔 종이가 있을 때만 목록에 둔다
  const shown = () => FORMS.filter((f) => !OLD[f.id] || (store.data.formDocs || []).some((d) => d.fid === f.id)), nameOf = (f) => (OLD[f.id] ? `${f.title} (예전 양식)` : f.title);
  const Q0 = new URLSearchParams(location.search); let who = 'client', pid = Q0.get('p') || '', fid = Q0.get('f') || 'c-duty', doc = '', from = null, year = 0, keep = null;
  const today = () => { const d = new Date(); return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`; };
  const row = (k, v) => `<tr><th scope="row">${k}</th><td>${v || ''}</td></tr>`;

  function paper(f, p) {
    const org = store.data.org || {}, grade = p && who === 'client' ? (LTC.GRADES.find((g) => g.id === p.grade) || {}).label || '' : '';
    const job = p ? (LTC.JOBS.find((j) => j.id === p.job) || {}).label || '' : '', OWN = p ? { 수급자명: esc(p.name), 성별: '', 등급: esc(gradeOf(p)), 생년월일: esc(p.birth || ''), 기관명: esc(org.name || ''), 신청자: esc(p.name), 부서: '', 소속: esc(org.name || ''), 직위: esc(job), 성명: esc(p.name), 주소: esc(p.address || ''), 전화: esc(LTC.phone(p.slipPhone || p.phone || '')), 입사년월일: esc(p.join || ''), 근속기간: '' } : {};
    if (f.html) return f.html(p, org, store.data, year, (docs().find((d) => d.id === doc) || {}).pact);
    const info = f.own ? f.own.map((k) => row(k, OWN[k] || '')).join('') : !p ? '' : who === 'client'
      ? row('성명', esc(p.name)) + row('생년월일', esc(p.birth || '')) + row('장기요양인정번호 · 등급', [esc(p.no || ''), esc(grade)].filter(Boolean).join(' · ')) + row('주소', esc(p.addr || '')) + row('연락처', esc(p.tel || '')) + row('보호자 (관계) · 연락처', [esc(p.guardian || ''), p.guardianRel && `(${esc(p.guardianRel)})`, esc(p.guardianTel || '')].filter(Boolean).join(' '))
      : row('성명', esc(p.name)) + row('생년월일', esc(p.birth || '')) + row('직종', esc((LTC.JOBS.find((j) => j.id === p.job) || {}).label || '')) + row('입사일', esc(p.join || '')) + row('주소', esc(p.address || '')) + row('연락처', esc(LTC.phone(p.slipPhone || p.phone || '')));
    return `<section id="fm-paper"><h1>${esc(f.title)}</h1><table><tbody>${info}</tbody></table>
      ${(f.lines || []).length ? `<ul class="fm-lines">${f.lines.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      ${(f.blank || []).length ? `<table class="fm-blank"><tbody>${f.blank.map((k, i) => `<tr${(f.tall || []).includes(i) ? ' class="fm-tall"' : ''}><th scope="row">${esc(k)}</th><td></td></tr>`).join('')}</tbody></table>` : ''}
      ${f.say ? `<p class="fm-say">${esc(f.say)}</p>` : ''}
      ${(f.check || []).length ? `<ul class="fm-check">${f.check.map((x) => `<li><span></span>${esc(x)}</li>`).join('')}</ul>` : ''}
      <p class="fm-day">${today()}</p>
      <div class="fm-sign">${f.sign.map((s) => `<p>${esc(s)}: ${s === '기관장' ? esc(org.owner || '') : ''} <i></i> <span class="fm-seal">(서명 또는 인)${s === '기관장' && org.ownerSeal ? `<img src="${esc(org.ownerSeal)}" alt="">` : ''}</span></p>`).join('')}</div>
      <p class="fm-org">${f.foot ? esc(f.foot) : `${esc(org.name || '')} ${esc(f.to || '귀중')}`}</p></section>`;
  }
  /* 대장: 직원 기록에 적은 교육·고충을 서식 모음집의 대장 모양으로 보여 준다 */
  function listPaper(f) {
    if (f.id === 'l-holiday') { const yy = LTC.ui.ym.slice(0, 4), o = store.data.org || {};
      return `<section id="fm-paper" class="fm-list"><p class="fm-law">「장기요양급여 제공기준 및 급여비용 산정방법 등에 관한 세부사항」 [별지 제27호서식]</p><h1>유급휴일 근무 관리대장</h1><p class="fm-sub">( ${yy} )년</p>
        <table data-nosort><tbody><tr><th scope="row">장기요양기관명</th><td>${esc(o.name || '')}</td><th scope="row">장기요양기관기호</th><td>${esc(o.careNo || '')}</td></tr></tbody></table>
        <table data-nosort><thead><tr><th scope="col" rowspan="2">연번</th><th scope="col" colspan="2">해당 일자</th><th scope="col" rowspan="2">종사자 (직종)</th><th scope="col" rowspan="2">성명</th><th scope="col" colspan="3">해당 월(유급휴일)</th><th scope="col" colspan="2">서명</th></tr><tr><th scope="col">근무일자 (유급휴일)</th><th scope="col">사용 예정 일자</th><th scope="col">월 기준 근무시간</th><th scope="col">실 근무시간</th><th scope="col">이월 가능시간</th><th scope="col">종사자</th><th scope="col">시설장</th></tr></thead>
        <tbody>${(() => { const A = LTC.attend, l = A ? A.holidayRows(store.data, yy, new Date().toLocaleDateString('sv')).filter((r) => r.carry > 0 && r.st !== 'calc') : []; return Array.from({ length: Math.max(15, l.length) }, (_, i) => { const r = l[i]; return `<tr><td>${i + 1}</td>${r ? [r.date, r.use ? r.use.date : '', LTC.papers.jobOf(r.s), r.s.name, A.hoursText(r.base), A.hoursText(r.real), A.hoursText(r.carry), '', ''].map((t) => `<td>${esc(t)}</td>`).join('') : '<td></td>'.repeat(9)}</tr>`; }).join(''); })()}</tbody></table>
        <p class="fm-note">작성 요령 — 1. 본 서식은 참고용 서식이나 서식에서 제시하고 있는 내용을 포함하여야 합니다. 2. 고시 제20조제1항제4호에 따른 유급휴일에 근무한 종사자 중 해당 월에 월 기준 근무시간을 초과한 근무자에 한하여 작성합니다. 3. 이월 가능 시간은 최대 8시간 범위 내에서 작성합니다. 4. 「근로기준법」 제55조제2항에 따라 근로자대표와 서면 합의한 증빙자료는 본 관리대장과 함께 별도 보관하여야 합니다.</p></section>`; }
    const y = LTC.ui.ym.slice(0, 4), staff = store.data.staff, sOf = (id) => staff.find((s) => s.id === id) || {}, org = store.data.org || {};
    if (f.id === 'l-staff') {   // 그 해에 근무한 직원 전원 (입사일·퇴사일 기준)
      const sn = store.data.snotes || [], list = staff.filter((s) => !(s.join && s.join > `${y}-12-31`) && !(s.leave && s.leave < `${y}-01-01`)).sort((a, b) => (a.join || '9').localeCompare(b.join || '9') || a.name.localeCompare(b.name, 'ko'));
      const head = ['연번', '성명', '생년', '직종', '자격증', '입사일', '퇴사일', '연락처', `건강검진 (${y}년)`, '비고'];
      const rows = list.map((s, i) => { const mine = sn.filter((r) => r.clientId === s.id), cert = mine.filter((r) => r.type === 'cert').map((r) => r.kind).join(', '), hl = mine.filter((r) => r.type === 'health' && r.date.slice(0, 4) === y).map((r) => r.date).sort().pop() || '';
        return [i + 1, s.name, s.birth || '', ((LTC.JOBS.find((j) => j.id === s.job) || {}).label || '').split(' · ')[0], cert, s.join || '', s.leave || '', LTC.phone(s.slipPhone || s.phone || ''), hl, s.leave ? '퇴사' : '']; });
      return `<section id="fm-paper" class="fm-list"><h1>${esc(f.title)}</h1><p class="fm-sub">${esc(org.name || '')} · ${y}년 · ${rows.length}명</p>
        <table data-sort-keep><thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.length ? rows.map((r) => `<tr>${r.map((v) => `<td>${esc(String(v))}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${head.length}">${y}년에 근무한 직원이 없습니다.</td></tr>`}</tbody></table>
        <p class="fm-note">${y}년에 근무한 직원을 입사일 순서로 적었습니다. 자격증과 건강검진은 직원 기록에 적은 내용입니다.</p></section>`;
    }
    const recs = (store.data.snotes || []).filter((r) => r.type === (f.id === 'l-edu' ? 'edu' : 'grief') && r.date.slice(0, 4) === y).sort((a, b) => a.date.localeCompare(b.date) || (sOf(a.clientId).name || '').localeCompare(sOf(b.clientId).name || '', 'ko'));
    const head = f.id === 'l-edu' ? ['연번', '교육일자' + RQ, '교육명' + RQ, '교육시간 · 주관처' + RQ, '주요내용' + RQ, '종사자 성명' + RQ, '종사자 직종', '근거'] : ['접수번호', '접수일자', '신청인 성명', '고충내용', '처리결과', '회신일자', '확인'];
    const body = recs.map((r, i) => { const s = sOf(r.clientId), job = (LTC.JOBS.find((j) => j.id === s.job) || {}).label || '';
      return f.id === 'l-edu' ? [i + 1, r.date, r.kind, r.to || '', r.text || '', s.name || '', job, r.file ? '수료증' : ''] : [i + 1, r.date, s.name || '', r.text || '', r.action || '', '', '']; });
    return `<section id="fm-paper" class="fm-list"><h1>${esc(f.title)}</h1><p class="fm-sub">${esc(org.name || '')} · ${y}년 · ${recs.length}건</p>
      <table data-sort-keep><thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${body.length ? body.map((r) => `<tr>${r.map((v) => `<td>${esc(String(v))}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${head.length}">${y}년에 적은 기록이 없습니다.</td></tr>`}</tbody></table>
      ${f.id === 'l-edu' ? '<p class="fm-note">‘근거’ 칸은 외부기관의 교육참여요청 문서번호 등을 적거나 이수증 등을 갖춥니다.</p>' : ''}</section>`;
  }

  /* 화면에서 바로 쓰기: 네모 체크, 빈칸 입력, 저장·다시 열기 */
  const docs = () => (store.data.formDocs || []).filter((d) => d.fid === fid && d.pid === pid).sort((a, b) => b.at.localeCompare(a.at));
  const duties = () => (store.data.notes || []).filter((r) => r.type === 'duty' && r.clientId === pid).sort((a, b) => b.date.localeCompare(a.date));
  const fromId = () => (from !== null ? from : ((duties().find((r) => r.date.slice(0, 7) === LTC.ui.ym) || {}).id || ''));
  const isOn = (t) => t.classList.contains('on');
  const flip = (t, on) => { t.classList.toggle('on', on); const i = t.classList.contains('fm-b') ? t.querySelector('i') : t.classList.contains('fm-t') ? t : null; if (i) i.textContent = i.classList.contains('ov-c') ? (on ? '✓' : '') : on ? '☑' : '□'; };
  const marks = () => Array.from(document.querySelectorAll('#fm-paper .fm-b, #fm-paper .fm-t, #fm-paper .fm-check span'));
  const cells = () => Array.from(document.querySelectorAll('#fm-paper [contenteditable]'));
  const grab = (all) => { const on = [], text = {}; marks().forEach((t, i) => { if (isOn(t)) on.push(i); }); cells().forEach((el, i) => { const v = el.innerText.replace(/\u00a0/g, ' '); if (all ? v.trim() || el.dataset.init.trim() : v !== el.dataset.init) text[i] = v; }); return { on, text }; };
  /* 휴대폰: 종이가 화면보다 넓으면 폭에 맞춰 줄여 보이고, 단추를 누르면 원래 크기로 본다 */
  let large = false;
  function fit(paper) {
    const box = paper.closest('.fm-sheet'); if (!box || !matchMedia('(max-width: 760px)').matches || !paper.matches('.fm-std, .fm-doc')) return;
    const s = getComputedStyle(box), b = document.createElement('button'), put = () => { paper.style.setProperty('zoom', large ? '' : String(Math.min(1, room / 640))); b.textContent = large ? '화면에 맞추기' : '크게 보기'; }, room = box.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight);
    b.type = 'button'; b.className = 'btn small no-print fm-big'; b.onclick = () => { large = !large; put(); }; paper.before(b); put();
  }
  function enhance() {
    const paper = document.getElementById('fm-paper'); if (paper) fit(paper); if (!paper || who === 'list') return;
    const snap = (FORMS.find((x) => x.id === fid) || {}).snap; paper.querySelectorAll(snap ? 'td:not(.fx), .fm-e' : 'td, .fm-in, .fm-say, .fm-sign p, .fm-sign2 p').forEach((el) => { if (el.classList.contains('fm-t') || el.querySelector('table, .fm-b')) return; el.setAttribute('contenteditable', 'plaintext-only'); if (el.contentEditable !== 'plaintext-only') el.setAttribute('contenteditable', 'true'); });
    cells().forEach((el) => { el.dataset.init = el.innerText.replace(/\u00a0/g, ' '); });
    const saved = keep || (store.data.formDocs || []).find((d) => d.id === doc); keep = null;
    if (!saved || (saved.pact && !saved.on)) paper.querySelectorAll('[data-on]').forEach((t) => flip(t, true));
    if (saved && saved.ag) LTC.formPapers.ink(paper, saved);
    if (saved) { const m = marks(), c = cells(); (saved.on || []).forEach((i) => m[i] && flip(m[i], true)); Object.keys(saved.text || {}).forEach((i) => { if (c[i]) c[i].innerText = saved.text[i]; }); return; }
    const r = fid === 'c-duty' && pid ? duties().find((x) => x.id === fromId()) : null;   // 수급자 기록의 업무수행일지를 법정 서식 칸으로 옮긴다
    if (r) { const put = (k, v) => { const el = paper.querySelector(`[data-k="${k}"]`); if (el && v) el.innerText = v; }, [y, m, d] = r.date.split('-'), by = (store.data.staff.find((s) => s.id === r.staffId) || {}).name || '';
      put('when', `${y}년 ${Number(m)}월 ${Number(d)}일 ${r.to ? `(${r.to})` : ''}`); put('by', by ? `${by} (서명)` : ''); if (LTC.signs) { const el = paper.querySelector('[data-k="by"]'), h = LTC.signs.mark(r, store.data, '작성자'); if (el && h) el.insertAdjacentHTML('beforeend', h); } put(`ok-${r.kind || '방문요양'}`, r.text); put('note', r.action);
      const row = paper.querySelector(`[data-k="ok-${r.kind || '방문요양'}"]`); if (row && r.text) { const g = row.parentNode.querySelector('.fm-b'); if (g) flip(g, true); } }
  }
  const WHO = [['client', '수급자'], ['staff', '직원'], ['list', '대장']], KIND = { client: '수급자 서식', staff: '직원 서식', list: '대장' }; let only = '';
  start(() => {
    who = (FORMS.find((x) => x.id === fid) || {}).who || who;
    const people = who === 'list' ? [] : (who === 'client' ? store.data.clients : store.data.staff.filter((s) => !s.leave || (FORMS.find((x) => x.id === fid) || {}).left || s.id === pid)).slice().sort((a, b) => a.name.localeCompare(b.name, 'ko'));
    if (!FORMS.some((f) => f.id === fid)) fid = FORMS.find((f) => f.who === who).id; if (OLD[fid] && !shown().some((f) => f.id === fid)) fid = OLD[fid];
    if (!people.some((p) => p.id === pid)) pid = '';
    const f = FORMS.find((x) => x.id === fid), p = people.find((x) => x.id === pid), saved = docs().find((d) => d.id === doc), Y = f.std ? N.yearsOf() : [], box = (l, o, cur, name) => `<label class="fsel${cur ? ' on' : ''}"><span>${l}</span>${select(o, cur, { name })}</label>`;
    if (f.std && !Y.includes(year)) year = (saved || {}).year || N.yearOf(p);
    app.innerHTML = `${bar('서식 모음', `${who === 'list' ? '' : `${doc ? '<button type="button" class="btn danger" id="fm-del">지우기</button>' : ''}<button type="button" class="btn" id="fm-save">저장</button>`}<button type="button" class="btn main" id="fm-print">인쇄 · PDF 저장</button>`)}
      <div class="fm-two"><aside class="fm-side no-print" data-list><div>${LTC.ui.finder('forms', '서식 이름')}<div class="vmode" role="group" aria-label="대상">${[['', '전체']].concat(WHO).map(([k, l]) => `<button type="button" data-fwho="${k}" aria-pressed="${only === k}">${l}</button>`).join('')}</div></div>
        <nav class="fm-l" aria-label="서식">${WHO.filter(([k]) => !only || only === k).map(([k]) => `<h3>${KIND[k]}</h3>${shown().filter((x) => x.who === k).map((x) => `<button type="button" data-fid="${x.id}" data-name="${esc(nameOf(x))}" aria-pressed="${fid === x.id}">${esc(nameOf(x))}</button>`).join('')}`).join('')}</nav></aside>
        <section class="fm-view"><div class="bd-bar no-print">${who === 'list' ? `<span class="hint">직원 기록에 적은 내용으로 ${LTC.ui.ym.slice(0, 4)}년 대장이 채워집니다.</span>` : `${box(who === 'client' ? '수급자' : '직원', [['', '고르지 않음 (빈 양식)']].concat(people.map((x) => [x.id, x.leave ? `${x.name} (퇴사)` : x.name])), pid, 'fm-pid')}${f.std ? box('금액 기준', Y.map((y) => [y, `${y}년`]), year, 'fm-year') : ''}${box('저장한 서식', [['', '새로 쓰기']].concat(docs().map((d) => [d.id, d.at])), doc, 'fm-doc')}${fid === 'c-duty' && pid ? box('기록에서 채우기', [['', '채우지 않음']].concat(duties().map((r) => [r.id, `${r.date} ${r.kind || ''}`])), fromId(), 'fm-from') : ''}`}${LTC.ui.help('<ul><li>네모 칸은 눌러서 체크하고, 빈칸은 눌러서 바로 적습니다.</li><li>사람을 고르면 저장된 정보로 채워집니다.</li><li>공단 ‘장기요양기관 운영 관련 서식 모음집’ 가운데 방문요양·방문목욕·복지용구에 해당하는 서식만 넣었습니다.</li></ul>')}</div>
          <div class="fm-sheet">${who === 'list' ? listPaper(f) : paper(f, p)}</div></section></div>`;
    enhance(); document.querySelectorAll('.fm-side [data-find]').forEach((x) => { if (x.value) x.dispatchEvent(new Event('input', { bubbles: true })); });
  });
  app.addEventListener('click', async (e) => {
    const t = e.target.closest('.fm-b,.fm-t,.fm-check span'); if (t && t.closest('#fm-paper')) { const g = t.closest('.fm-one'), on = !isOn(t); if (g && on) g.querySelectorAll('.fm-b').forEach((x) => flip(x, false)); flip(t, on); return; }
    const b = e.target.closest('[data-fwho],[data-fid],#fm-print,#fm-save,#fm-del'); if (!b) return;
    if (b.dataset.fwho !== undefined) { only = b.dataset.fwho; render(); } else if (b.dataset.fid) { const w0 = who; fid = b.dataset.fid; who = FORMS.find((x) => x.id === fid).who; if (who !== w0) pid = ''; doc = ''; year = 0; from = null; render(); }
    else if (b.id === 'fm-save') { const list = store.data.formDocs = store.data.formDocs || [], now = new Date(), at = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`, f0 = FORMS.find((x) => x.id === fid) || {}, st = Object.assign(grab(f0.snap), f0.std ? { year } : {});
      const old = list.find((d) => d.id === doc); if (old) Object.assign(old, st, { at }); else { doc = store.id(); list.push(Object.assign({ id: doc, fid, pid, at }, st)); }
      store.save(); render(); LTC.ui.toast('서식을 저장했습니다.'); }
    else if (b.id === 'fm-del') { const d0 = (store.data.formDocs || []).find((d) => d.id === doc) || {}; if (!(await LTC.links.ask({ title: '저장한 이 서식을 지울까요?', sections: (d0.pid ? LTC.links.list('이 서식을 쓴 사람', LTC.links.STAY, [{ d: String(d0.at || '').slice(0, 10), t: (store.data.clients.concat(store.data.staff).find((p) => p.id === d0.pid) || {}).name || '' }]) : []).concat(LTC.links.any(store.data, d0)) }))) return; store.data.formDocs = (store.data.formDocs || []).filter((d) => d.id !== doc); doc = ''; store.save(); render(); LTC.ui.toast('저장한 서식을 지웠습니다.'); }
    else window.print();
  });
  app.addEventListener('change', (e) => { const n = e.target.name;
    if (n === 'fm-pid') { pid = e.target.value; doc = ''; from = null; year = 0; render(); } else if (n === 'fm-year') { keep = grab(true); year = Number(e.target.value); render(); } else if (n === 'fm-doc') { doc = e.target.value; year = 0; render(); } else if (n === 'fm-from') { from = e.target.value; render(); } });
})();
