/* 서식 모음: 수급자·직원을 고르면 저장된 정보로 채운 서식을 보여 주고 인쇄(PDF 저장)한다 */
(() => {
  const LTC = window.LTC, { store } = LTC;
  const { app, bar, esc, start, render, select, empty } = LTC.ui;
  const FORMS = [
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
    { id: 'l-edu', who: 'list', title: '교육시간 관리 대장' },
    { id: 'l-grief', who: 'list', title: '고충 접수 및 처리대장' },
  ];
  let who = 'client', pid = '', fid = 'c-privacy';
  const today = () => { const d = new Date(); return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`; };
  const row = (k, v) => `<tr><th scope="row">${k}</th><td>${v || ''}</td></tr>`;

  function paper(f, p) {
    const org = store.data.org || {}, grade = p && who === 'client' ? (LTC.GRADES.find((g) => g.id === p.grade) || {}).label || '' : '';
    const job = p ? (LTC.JOBS.find((j) => j.id === p.job) || {}).label || '' : '', OWN = p ? { 부서: '', 소속: esc(org.name || ''), 직위: esc(job), 성명: esc(p.name), 주소: esc(p.address || ''), 전화: esc(p.slipPhone || p.phone || ''), 입사년월일: esc(p.join || ''), 근속기간: '' } : {};
    const info = f.own ? f.own.map((k) => row(k, OWN[k] || '')).join('') : !p ? '' : who === 'client'
      ? row('성명', esc(p.name)) + row('생년월일', esc(p.birth || '')) + row('장기요양인정번호 · 등급', [esc(p.no || ''), esc(grade)].filter(Boolean).join(' · ')) + row('주소', esc(p.addr || '')) + row('연락처', esc(p.tel || '')) + row('보호자 (관계) · 연락처', [esc(p.guardian || ''), p.guardianRel && `(${esc(p.guardianRel)})`, esc(p.guardianTel || '')].filter(Boolean).join(' '))
      : row('성명', esc(p.name)) + row('생년월일', esc(p.birth || '')) + row('직종', esc((LTC.JOBS.find((j) => j.id === p.job) || {}).label || '')) + row('입사일', esc(p.join || '')) + row('주소', esc(p.address || '')) + row('연락처', esc(p.slipPhone || p.phone || ''));
    return `<section id="fm-paper"><h1>${esc(f.title)}</h1><table><tbody>${info}</tbody></table>
      ${(f.lines || []).length ? `<ul class="fm-lines">${f.lines.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      ${(f.blank || []).length ? `<table class="fm-blank"><tbody>${f.blank.map((k, i) => `<tr${(f.tall || []).includes(i) ? ' class="fm-tall"' : ''}><th scope="row">${esc(k)}</th><td></td></tr>`).join('')}</tbody></table>` : ''}
      ${f.say ? `<p class="fm-say">${esc(f.say)}</p>` : ''}
      ${(f.check || []).length ? `<ul class="fm-check">${f.check.map((x) => `<li><span></span>${esc(x)}</li>`).join('')}</ul>` : ''}
      <p class="fm-day">${today()}</p>
      <div class="fm-sign">${f.sign.map((s) => `<p>${esc(s)}: ${s === '기관장' ? esc(org.owner || '') : ''} <i></i> (서명 또는 인)</p>`).join('')}</div>
      <p class="fm-org">${esc(org.name || '')} ${esc(f.to || '귀중')}</p></section>`;
  }
  /* 대장: 직원 기록에 적은 교육·고충을 서식 모음집의 대장 모양으로 보여 준다 */
  function listPaper(f) {
    const y = LTC.ui.ym.slice(0, 4), staff = store.data.staff, sOf = (id) => staff.find((s) => s.id === id) || {}, org = store.data.org || {};
    const recs = (store.data.snotes || []).filter((r) => r.type === (f.id === 'l-edu' ? 'edu' : 'grief') && r.date.slice(0, 4) === y).sort((a, b) => a.date.localeCompare(b.date) || (sOf(a.clientId).name || '').localeCompare(sOf(b.clientId).name || '', 'ko'));
    const head = f.id === 'l-edu' ? ['연번', '교육일자', '교육명', '교육시간 · 주관처', '주요내용', '종사자 성명', '종사자 직종', '근거'] : ['접수번호', '접수일자', '신청인 성명', '고충내용', '처리결과', '회신일자', '확인'];
    const body = recs.map((r, i) => { const s = sOf(r.clientId), job = (LTC.JOBS.find((j) => j.id === s.job) || {}).label || '';
      return f.id === 'l-edu' ? [i + 1, r.date, r.kind, r.to || '', r.text || '', s.name || '', job, r.file ? '수료증' : ''] : [i + 1, r.date, s.name || '', r.text || '', r.action || '', '', '']; });
    return `<section id="fm-paper" class="fm-list"><h1>${esc(f.title)}</h1><p class="fm-sub">${esc(org.name || '')} · ${y}년 · ${recs.length}건</p>
      <table data-nosort><thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${body.length ? body.map((r) => `<tr>${r.map((v) => `<td>${esc(String(v))}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${head.length}">${y}년에 적은 기록이 없습니다.</td></tr>`}</tbody></table>
      ${f.id === 'l-edu' ? '<p class="fm-note">‘근거’ 칸은 외부기관의 교육참여요청 문서번호 등을 적거나 이수증 등을 갖춥니다.</p>' : ''}</section>`;
  }

  start(() => {
    const people = who === 'list' ? [] : (who === 'client' ? store.data.clients : store.data.staff.filter((s) => !s.leave)).slice().sort((a, b) => a.name.localeCompare(b.name, 'ko'));
    const forms = FORMS.filter((f) => f.who === who);
    if (!forms.some((f) => f.id === fid)) fid = forms[0].id;
    if (!people.some((p) => p.id === pid)) pid = '';
    const f = forms.find((x) => x.id === fid), p = people.find((x) => x.id === pid);
    app.innerHTML = `${bar('서식 모음', '<button type="button" class="btn main" id="fm-print">인쇄 · PDF 저장</button>')}
      <div class="chips no-print" role="group" aria-label="대상"><button type="button" class="btn" data-fwho="client" aria-pressed="${who === 'client'}">수급자 서식</button><button type="button" class="btn" data-fwho="staff" aria-pressed="${who === 'staff'}">직원 서식</button><button type="button" class="btn" data-fwho="list" aria-pressed="${who === 'list'}">대장</button>
        <label class="f fm-pick"${who === 'list' ? ' hidden' : ''}>${who === 'client' ? '수급자' : '직원'}${select([['', '고르지 않음 (빈 양식)']].concat(people.map((x) => [x.id, x.name])), pid, { name: 'fm-pid' })}</label></div>
      <div class="chips no-print" role="group" aria-label="서식">${forms.map((x) => `<button type="button" class="btn small" data-fid="${x.id}" aria-pressed="${fid === x.id}">${esc(x.title)}</button>`).join('')}</div>
      ${who === 'list' ? listPaper(f) : paper(f, p)}
      <p class="hint no-print">사람을 고르면 저장된 정보로 채워집니다. 직원 신청서와 대장은 공단 ‘장기요양기관 운영 관련 서식 모음집’의 칸 구성을 따랐습니다. 대장은 직원 기록에 적은 내용으로 채워지고, 위쪽 달 고르기의 연도를 따릅니다.</p>`;
  });
  app.addEventListener('click', (e) => {
    const b = e.target.closest('[data-fwho],[data-fid],#fm-print'); if (!b) return;
    if (b.dataset.fwho) { who = b.dataset.fwho; pid = ''; render(); } else if (b.dataset.fid) { fid = b.dataset.fid; render(); } else window.print();
  });
  app.addEventListener('change', (e) => { if (e.target.name === 'fm-pid') { pid = e.target.value; render(); } });
})();
