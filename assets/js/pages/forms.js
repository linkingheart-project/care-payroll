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
    { id: 's-leave', who: 'staff', title: '휴가 신청서', blank: ['휴가 종류 (연차·경조·병가·그 밖)', '휴가 기간', '사유', '업무 대신할 사람'], sign: ['신청인', '기관장'] },
    { id: 's-pause', who: 'staff', title: '휴직·복직 신청서', blank: ['구분 (휴직·복직)', '기간 또는 복직일', '사유'], sign: ['신청인', '기관장'] },
    { id: 's-quit', who: 'staff', title: '퇴직 신청서', lines: ['아래와 같이 퇴직하고자 하오니 허락하여 주시기 바랍니다.'], blank: ['퇴직 희망일', '사유', '인계할 업무'], sign: ['신청인', '기관장'] },
    { id: 's-grief', who: 'staff', title: '고충 상담 신청서', blank: ['고충 내용', '바라는 조치', '상담을 바라는 날'], sign: ['신청인', '접수자'] },
  ];
  let who = 'client', pid = '', fid = 'c-privacy';
  const today = () => { const d = new Date(); return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`; };
  const row = (k, v) => `<tr><th scope="row">${k}</th><td>${v || ''}</td></tr>`;

  function paper(f, p) {
    const org = store.data.org || {}, grade = p && who === 'client' ? (LTC.GRADES.find((g) => g.id === p.grade) || {}).label || '' : '';
    const info = !p ? '' : who === 'client'
      ? row('성명', esc(p.name)) + row('생년월일', esc(p.birth || '')) + row('장기요양인정번호 · 등급', [esc(p.no || ''), esc(grade)].filter(Boolean).join(' · ')) + row('주소', esc(p.addr || '')) + row('연락처', esc(p.tel || '')) + row('보호자 (관계) · 연락처', [esc(p.guardian || ''), p.guardianRel && `(${esc(p.guardianRel)})`, esc(p.guardianTel || '')].filter(Boolean).join(' '))
      : row('성명', esc(p.name)) + row('생년월일', esc(p.birth || '')) + row('직종', esc((LTC.JOBS.find((j) => j.id === p.job) || {}).label || '')) + row('입사일', esc(p.join || '')) + row('주소', esc(p.address || '')) + row('연락처', esc(p.slipPhone || p.phone || ''));
    return `<section id="fm-paper"><h1>${esc(f.title)}</h1><table><tbody>${info}</tbody></table>
      ${(f.lines || []).length ? `<ul class="fm-lines">${f.lines.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      ${(f.blank || []).length ? `<table class="fm-blank"><tbody>${f.blank.map((k) => row(esc(k), '')).join('')}</tbody></table>` : ''}
      ${(f.check || []).length ? `<ul class="fm-check">${f.check.map((x) => `<li><span></span>${esc(x)}</li>`).join('')}</ul>` : ''}
      <p class="fm-day">${today()}</p>
      <div class="fm-sign">${f.sign.map((s) => `<p>${esc(s)}: ${s === '기관장' ? esc(org.owner || '') : ''} <i></i> (서명 또는 인)</p>`).join('')}</div>
      <p class="fm-org">${esc(org.name || '')} 귀중</p></section>`;
  }

  start(() => {
    const people = (who === 'client' ? store.data.clients : store.data.staff.filter((s) => !s.leave)).slice().sort((a, b) => a.name.localeCompare(b.name, 'ko'));
    const forms = FORMS.filter((f) => f.who === who);
    if (!forms.some((f) => f.id === fid)) fid = forms[0].id;
    if (!people.some((p) => p.id === pid)) pid = '';
    const f = forms.find((x) => x.id === fid), p = people.find((x) => x.id === pid);
    app.innerHTML = `${bar('서식 모음', '<button type="button" class="btn main" id="fm-print">인쇄 · PDF 저장</button>')}
      <div class="chips no-print" role="group" aria-label="대상"><button type="button" class="btn" data-fwho="client" aria-pressed="${who === 'client'}">수급자 서식</button><button type="button" class="btn" data-fwho="staff" aria-pressed="${who === 'staff'}">직원 서식</button>
        <label class="f fm-pick">${who === 'client' ? '수급자' : '직원'}${select([['', '고르지 않음 (빈 양식)']].concat(people.map((x) => [x.id, x.name])), pid, { name: 'fm-pid' })}</label></div>
      <div class="chips no-print" role="group" aria-label="서식">${forms.map((x) => `<button type="button" class="btn small" data-fid="${x.id}" aria-pressed="${fid === x.id}">${esc(x.title)}</button>`).join('')}</div>
      ${people.length || true ? paper(f, p) : empty('')}
      <p class="hint no-print">사람을 고르면 저장된 정보로 채워집니다. 문구는 기본 예시이니, 기관에서 쓰는 문구와 다르면 알려 주세요.</p>`;
  });
  app.addEventListener('click', (e) => {
    const b = e.target.closest('[data-fwho],[data-fid],#fm-print'); if (!b) return;
    if (b.dataset.fwho) { who = b.dataset.fwho; pid = ''; render(); } else if (b.dataset.fid) { fid = b.dataset.fid; render(); } else window.print();
  });
  app.addEventListener('change', (e) => { if (e.target.name === 'fm-pid') { pid = e.target.value; render(); } });
})();
