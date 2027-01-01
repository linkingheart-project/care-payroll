/* 서식 모음의 양식 종이. 고른 수급자·직원의 저장된 정보로 칸을 채운 html을 만든다. 화면을 직접 만지지 않는다
   칸 규칙: .fm-b 눌러서 체크, .fm-one 안에서는 하나만, .fm-e 눌러서 적기, td.fx 고칠 수 없는 글 */
(function (root) {
  const LTC = root.LTC = root.LTC || {}, esc = (s) => String(s === undefined || s === null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const dot = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(d || '') ? `${d.slice(0, 4)}. ${Number(d.slice(5, 7))}. ${Number(d.slice(8))}.` : ''), kor = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(d || '') ? `${d.slice(0, 4)}년 ${Number(d.slice(5, 7))}월 ${Number(d.slice(8))}일` : ''), now = () => new Date().toLocaleDateString('sv');
  /* 체크 칸. on에 든 이름은 처음부터 체크해 둔다 */
  const B = (list, on) => list.map((x) => `<span class="fm-b"${(on || []).includes(x) ? ' data-on' : ''}><i>□</i> ${x}</span>`).join(''), one = (list, on) => `<span class="fm-one">${B(list, on)}</span>`, AG = () => `<p class="fm-ag">${one(['동의', '동의하지 않음'])}</p>`;
  const E = (v, w) => `<u class="fm-in fm-e"${w ? ` style="min-width:${w}px"` : ''}>${esc(v || '')}</u>`, fx = (v, n) => `<td class="fx"${n ? ` colspan="${n}"` : ''}>${v}</td>`, td = (v, n, c) => `<td${n ? ` colspan="${n}"` : ''}${c ? ` class="${c}"` : ''}>${v || ''}</td>`, tr = (...c) => `<tr>${c.join('')}</tr>`, th = (v, n) => `<th scope="row"${n ? ` colspan="${n}"` : ''}>${v}</th>`;
  const table = (rows, cls) => `<table data-nosort data-nonum class="${cls || 'k2'}"><tbody>${rows.join('')}</tbody></table>`, heads = (l, rows, cls) => `<table data-nosort data-nonum class="${cls || 'kn'}"><thead><tr>${l.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
  const day = (t) => `<p class="fm-day"><span class="fm-e">${t || kor(now())}</span></p>`, sign = (l, row) => `<div class="fm-sign${row ? ' row' : ''}">${l.map((s) => `<p>${s}</p>`).join('')}</div>`, S = (k, v) => `${k} ${E(v, 110)} (서명)`;
  const doc = (title, org, right, body, law) => `<section id="fm-paper" class="fm-doc"><h1>${title}</h1><p class="fm-top"><span>${esc(org.name || '')}</span><span>${right || ''}</span></p>${body}<p class="fm-law no-print">근거: ${law}</p></section>`;
  const gradeOf = (p) => (p ? (LTC.GRADES.find((g) => g.id === p.grade) || {}).label || '' : ''), jobOf = (s) => (s ? ((LTC.JOBS.find((j) => j.id === s.job) || {}).label || '').split(' · ')[0] : ''), telOf = (s) => (s ? (LTC.phone || String)(s.slipPhone || s.phone || '') : '');
  const officer = `개인정보 보호책임자: ${E('', 90)}`;

  function agreeClient(p, org) {
    return doc('개인정보 수집·이용·제공 동의서 (수급자·보호자)', org, officer, `
      <h3>1. 수집·이용</h3>${table([tr(th('목적'), fx('급여 계약과 제공, 급여제공계획·기록, 비용 청구와 수납, 상담·사례관리, 응급 연락')), tr(th('항목'), fx('수급자: 성명, 생년월일, 성별, 주소, 연락처, 인정번호·등급·유효기간, 본인부담 구분, 급여 이력<br>보호자: 성명, 관계, 생년월일, 연락처, 주소')), tr(th('보유기간'), fx('<b class="fm-key">장기요양급여가 종료된 날부터 5년 (다른 법령이 더 길게 정하면 그 기간)</b>'))])}${AG()}
      <h3>동의 없이 처리하는 정보 (법령·계약 이행)</h3>${heads(['항목', '근거'], [['인적사항, 인정번호·등급, 급여 기록, 청구 내역', '노인장기요양보험법, 계약 이행 (개인정보 보호법 제15조)'], ['공단·지방자치단체 제출분', '법령에 따른 의무'], ['생명·신체가 급박할 때 의료기관·119 제공', '개인정보 보호법 제15조·제17조']].map((r) => tr(...r.map((v) => fx(v)))))}
      <h3>2. 민감정보(건강) 처리: 별도 동의</h3>${table([tr(th('항목'), fx('<b class="fm-key">질병·투약 이력, 신체·인지 상태와 변화</b>')), tr(th('목적 / 기간'), fx('<b class="fm-key">욕구사정, 급여제공, 안전관리 / 위 보유기간과 같음</b>'))])}<p>동의를 거부할 수 있으며, 거부하면 급여 제공이 어려울 수 있습니다.</p>${AG()}
      <h3>3. 고유식별정보(주민등록번호)</h3><p class="fm-box">주민등록번호·외국인등록번호는 동의만으로는 처리할 수 없습니다. 근거 법령을 확인하기 전에는 이 서식에서 번호를 받지 않습니다.</p>
      <h3>4. 제3자 제공: 별도 동의</h3>${heads(['받는 곳', '목적', '항목', '보유기간'], [tr(fx('<b class="fm-key">국민건강보험공단, 지방자치단체</b>'), fx('<b class="fm-key">법령 의무 밖의 연계·지원</b>'), fx('인적사항, 급여 내용(건강정보 포함)'), fx('<b class="fm-key">목적 달성까지</b>')), tr(fx('<b class="fm-key">의료기관, 119</b>'), fx('<b class="fm-key">응급처치·진료</b>'), fx('인적사항, 건강정보(민감정보)'), fx('<b class="fm-key">목적 달성까지</b>')), tr(fx(`연계 기관 (${E('', 60)})`), fx('<b class="fm-key">서비스 연계</b>'), fx('연계에 필요한 최소 정보'), td(''))])}<p>제공에 동의하지 않을 수 있으며, 거부하면 해당 연계 서비스를 받기 어려울 수 있습니다. 건강정보 제공은 민감정보 제공에 대한 동의를 포함합니다.</p>${AG()}
      <h3>5. 선택 동의</h3>${heads(['항목', '목적', '보유기간', '선택'], [tr(fx('사진·영상(얼굴, 활동 모습)'), fx('본인 확인, 활동 기록'), fx('<b class="fm-key">계약 종료까지</b>'), fx(one(['동의', '거부']))), tr(fx('휴대전화 번호(알림톡·문자)'), fx('<b class="fm-key">센터 소식·홍보 안내</b>'), fx('<b class="fm-key">동의 철회 시까지</b>'), fx(one(['동의', '거부'])))])}
      <p class="fm-box">동의를 거부할 수 있습니다. 1·2번은 급여 제공에 꼭 필요해, 거부하면 계약이나 서비스 제공이 어려울 수 있습니다. <b>5번은 거부해도 서비스에 불이익이 없습니다.</b></p>
      ${day()}${sign([S('수급자', p && p.name), `${S('보호자', p && p.guardian)} 관계 ${E(p && p.guardianRel, 60)}`])}`, '개인정보 보호법 제15·17·22·23·24·24조의2, 같은 법 시행령 제17조, 노인장기요양보험법 시행규칙 제27조');
  }
  function agreeStaff(p, org) {
    return doc('개인정보 수집·이용 동의서 (직원)', org, officer, `
      <h3>1. 수집·이용</h3>${table([tr(th('목적'), fx('근로계약, 인사·노무 관리, 급여 지급과 4대보험, 자격·교육·건강검진 관리, 인력 신고')), tr(th('항목'), fx('성명, 생년월일, 주소, 연락처, 자격증 종류·번호, 경력·교육 이력, 급여 계좌')), tr(th('보유기간'), fx('<b class="fm-key">퇴직 후 3년 (임금·4대보험 등 법령이 더 길게 정한 서류는 그 기간)</b>'))])}${AG()}
      <h3>2. 민감정보: 별도 동의</h3>${table([tr(th('항목'), fx('<b class="fm-key">건강검진 결과, 감염병 확인</b>')), tr(th('목적 / 기간'), fx('<b class="fm-key">수급자와 직원의 안전 / 퇴직 후 3년</b>'))])}<p>거부할 수 있으며, 거부하면 방문 업무 배정이 어려울 수 있습니다.</p>${AG()}
      <h3>범죄경력 조회: 별도 동의</h3><p>노인학대관련범죄, 장애인학대관련범죄·성범죄 경력을 취업제한 확인을 위해 조회합니다(노인복지법 제39조의17, 장애인복지법 제59조의3). 본인이 회신서를 직접 낼 수도 있습니다.</p>${AG()}
      <h3>3. 법령에 따라 처리하는 정보</h3><p class="fm-box">주민등록번호(세무·4대보험)와 인력 신고 등 법령에 정한 의무는 동의 없이 처리하며 그 범위를 넘어 쓰지 않습니다.</p>
      <h3>4. 제3자 제공</h3>${heads(['받는 곳', '목적', '항목', '보유기간'], [tr(fx('수급자·보호자'), fx('<b class="fm-key">담당자 안내</b>'), fx('성명, 연락처'), fx('<b class="fm-key">담당 기간 종료까지</b>'))])}${AG()}
      <p class="fm-box">제3자 제공을 거부할 수 있으며, 거부하면 담당자 안내가 어려울 수 있습니다. 다만 근로계약 이행에 필요한 항목이 없으면 해당 업무(급여 지급, 인력 신고 등)가 어려울 수 있습니다.</p>
      ${day()}${sign([S('직원', p && p.name)])}`, '개인정보 보호법 제15·17·22·23·24조의2, 노인복지법 제39조의17, 장애인복지법 제59조의3');
  }
  function locate(p, org) {
    return doc('장기요양요원 개인위치정보 수집·이용 동의서', org, `기관기호 ${E(org.careNo, 90)}`, `
      ${table([tr(th('성명'), td(esc(p && p.name)), th('생년월일'), td(dot(p && p.birth))), tr(th('휴대전화'), td(esc(telOf(p)), 3))], 'k4')}
      <h3>무엇을 동의하나요</h3><p>수급자 가정에서 서비스를 시작하고 끝낼 때 휴대전화(필요하면 리더기)로 태그를 인식하며, 그 내용이 국민건강보험공단의 재가급여 전자관리시스템으로 전송됩니다.</p>
      ${table([tr(th('수집 항목'), fx('휴대전화 번호, 기기 식별번호, 태그 인식 시각·장소, 서비스 종류와 내용')), tr(th('목적'), fx('서비스 제공 시간 확인, 급여비용 청구, 근무시간 확인')), tr(th('수집 시점'), fx('<b>태그를 인식할 때만</b> 수집합니다. 이동 경로를 계속 추적하지 않습니다.')), tr(th('받는 곳'), fx('국민건강보험공단')), tr(th('보유기간'), fx('최종 퇴사일 다음 날부터 5년 (법령이 따로 정하면 그 기간)'))])}
      <p class="fm-note">사업자: ${esc(org.name || '')} / 주소 ${E(org.address, 160)} / 전화 ${E(org.tel, 90)}<br>수집·이용·제공 사실 확인자료 보유기간: ${E('', 90)} (근거 ${E('', 120)}). 일부 항목만 동의를 유보할 수 있습니다.</p>
      <h3>나의 권리</h3><ul class="fm-lines"><li>동의를 거부할 수 있고, 언제든 철회하거나 일시 중지를 요구할 수 있습니다. 철회하면 수집한 위치정보와 확인자료를 지체 없이 파기합니다(다른 법령상 보존분 제외).</li><li>수집·이용·제공 사실의 확인과 열람, 정정을 요청할 수 있습니다.</li><li>거부하면 휴대전화를 이용한 전자관리를 쓸 수 없으며, 대신 기록하는 방법을 센터와 협의합니다.</li></ul>${AG()}
      ${day()}${sign([S('동의인', p && p.name)])}<p class="fm-org">국민건강보험공단 이사장 · ${esc(org.name || '')}장 귀하</p>`, '위치정보법 제15조·제24조, 개인정보 보호법 제15조');
  }
  const grief = (kind) => (p, org) => doc('직원·이용자 고충상담 일지', org, `접수번호 ${E('', 80)}`, `
      ${table([tr(th('접수일'), td(''), th('접수자'), td('')), tr(th('접수 방법'), fx(B(['방문', '전화', '문자', '서면', '익명']), 3))], 'k4')}
      <h3>신청</h3>${table([tr(th('신청인'), td(esc(p && p.name)), th('구분'), fx(one(['직원', '수급자', '보호자'], p ? [kind] : []))), tr(th('연락처'), td(esc(p ? (kind === '직원' ? telOf(p) : p.tel || p.guardianTel || '') : '')), th('원하는 상담'), fx(`일시 ${E('', 60)} 장소 ${E('', 50)}`)), tr(th('고충 유형'), fx(B(['근로조건', '임금·휴가', '업무 배치', '성희롱·폭언·폭행', '직장 내 괴롭힘', '수급자·가족의 폭언·폭행·상해·성희롱·성폭력', '급여 외 행위 요구', '본인부담금 대납 요구', '건강·안전', '서비스 불만', '기타']), 3)), tr(th('내용<br><small>언제·어디서·누가·무엇을</small>'), td('', 3, 'h110')), tr(th('바라는 해결'), td('', 3, 'h56'))], 'k4')}
      <h3>처리</h3>${table([tr(th('긴급 보호조치'), fx(B(['필요 없음', '분리', '근무장소 변경', '유급휴가', '업무 전환', '담당 변경', '근무 조정', '외부 기관 안내']), 3)), tr(th('피해자 의견'), td(''), th('고충 해소 요청일'), td('')), tr(th('수급자·가족 상담일'), td(''), th('업무 전환 등 조치'), td('')), tr(th('상담일시'), td(''), th('상담자'), td('')), tr(th('상담·확인 내용'), td('', 3, 'h100')), tr(th('조치와 결과'), td('', 3, 'h56')), tr(th('결과 통보일'), td(''), th('처리 구분'), fx(one(['완료', '계속', '이관']))), tr(th('사후 확인<br><small>2주~1개월 뒤</small>'), td('', 3, 'h40'))], 'k4')}
      <p class="fm-note">조사에서 알게 된 비밀은 피해자 의사에 반해 누설하지 않고, 피해자 의사에 반하는 조치를 하지 않습니다. 신고를 이유로 해고 등 불리한 처우를 하지 않습니다. 적절한 조치가 없으면 시장·군수·구청장에게 시정을 신청할 수 있습니다(노인장기요양보험법 제35조의4).</p>
      ${sign([S('신청인', p && p.name), S('상담자'), S('시설장', org.owner)], true)}`, '노인장기요양보험법 제35조의4, 근로기준법 제76조의2·제76조의3, 남녀고용평등법 제14조·제14조의2, 노인장기요양보험법 시행령 제14조의4');
  /* 연차 촉진: 발생 기간·사용 기한·남은 날수와 1차로 알릴 기간을 계산해 넣는다 */
  function leaveBox(p, data) {
    if (!p) return {}; const L = LTC.leave.of(p, data, now()), q = L.period; if (!q) return { why: L.why }; const last = LTC.leave.dayAfter(q.to, -1), a = LTC.leave.months(q.to, q.n ? -6 : -3);
    return { why: L.why, kind: q.n ? '1년 이상' : '1년 미만', term: `${dot(q.from)} ~ ${dot(last)}`, last: dot(last), grant: L.grant, used: L.used, left: L.left, call: `${dot(a)} ~ ${dot(LTC.leave.dayAfter(a, 9))}` };
  }
  function leavePush(p, org, data) {
    const L = leaveBox(p, data), head = `${esc(org.name || '')}장 <span class="fm-seal">(인)${org.stamp ? `<img src="${esc(org.stamp)}" alt="">` : ''}</span>`, n = (v) => (v === undefined ? '' : `${v}일`), cut = '<hr class="fm-cut">';
    return doc('연차유급휴가 사용 촉진 통지서', org, '근로기준법 제61조', `${L.why ? `<p class="fm-warn no-print">${esc(p.name)} 님은 연차 규정이 적용되지 않는 것으로 되어 있습니다(${esc(L.why)}).</p>` : ''}
      ${table([tr(th('성명'), td(esc(p && p.name)), th('직위'), td(esc(jobOf(p)))), tr(th('입사일'), td(dot(p && p.join)), th('통지일'), td(dot(now()))), tr(th('근속 구분'), fx(one(['1년 이상', '1년 미만'], [L.kind]), 3)), tr(th('1차 촉구 기한'), td(L.call, 3))], 'k4')}
      ${heads(['휴가 발생 기간', '사용 기한', '발생 일수', '사용', '남은 일수'], [tr(td(L.term, 0, 'c'), td(L.last, 0, 'c'), td(n(L.grant), 0, 'c'), td(n(L.used), 0, 'c'), td(n(L.left), 0, 'c'))], 'kn lv')}
      <p>위와 같이 남은 연차휴가를 알려 드립니다. 이 통지를 <b>받은 날부터 10일 이내</b>에 사용할 날짜를 정해 아래 계획서를 내 주시기 바랍니다.</p>
      <p class="fm-box">기한까지 계획을 내지 않으면, 센터는 사용 기한이 끝나기 <b>2개월 전까지</b>(1년 미만 근무자는 1개월 전까지, 1차 촉구 뒤 생긴 휴가는 10일 전까지) 사용 시기를 정해 서면으로 알립니다. 법정 절차를 모두 지킨 뒤에도 사용하지 않은 휴가는 수당으로 보상하지 않을 수 있습니다.</p>
      <p class="fm-note">센터 확인: 1차 촉구 시점은 1년 이상이면 사용 기한 6개월 전부터 10일 안, 1년 미만이면 최초 1년이 끝나기 3개월 전부터 10일 안(촉구 뒤 생긴 휴가는 1개월 전부터 5일 안).</p>
      <p class="fm-day"><span class="fm-e">${kor(now())}</span> ${head}</p><p>통지서를 받았습니다. 받은 날 ${E('', 100)} ${S('직원', p && p.name)}</p>${cut}
      <h3>연차휴가 사용 계획서</h3>${heads(['순번', '사용 예정일', '일수', '업무 대체'], [1, 2, 3, 4, 5].map((i) => tr(fx(i), td(''), td(''), td(''))), 'kn pl')}${sign([`제출일 ${E('', 100)} ${S('직원', p && p.name)}`])}${cut}
      <h3>연차휴가 사용 시기 지정 통보서 (2차)</h3><p>계획서를 내지 않아 아래와 같이 사용 시기를 정해 알립니다.</p>${table([tr(th('지정일'), td('', 0, 'h40'), th('일수'), td(''))], 'k4')}${sign([`통보일 ${E('', 100)} ${head} ${S('받은 직원', p && p.name)}`])}`, '근로기준법 제60조·제61조');
  }
  /* 업무 인계: 기본정보, 정한 요일과 시간, 최근 두 달 기록에서 확인되는 일과 위험도 */
  const DAYS = ['일', '월', '화', '수', '목', '금', '토'], add = (t, n) => { const m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); if (!m || !n) return ''; const v = (Number(m[1]) * 60 + Number(m[2]) + n) % 1440; return `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`; }, minutes = (r) => (Number(r.code) >= 30 ? Number(r.code) : 0);
  const routineText = (p) => ((p && p.routine) || []).map((r) => `${(LTC.SERVICES[r.service] || {}).label || ''} ${(r.days || []).slice().sort((a, b) => (a || 7) - (b || 7)).map((d) => DAYS[d]).join('·')} ${r.time || ''}${add(r.time, minutes(r)) ? `~${add(r.time, minutes(r))}` : ''}`).join(', ');
  function doneOf(p, data) {
    const on = []; if (!p || !LTC.careRec) return on; const t = now(), from = LTC.careRec.plus(t, -60), did = new Set(), it = new Set();
    Object.keys(data.months || {}).filter((m) => m >= from.slice(0, 7)).forEach((m) => (data.months[m].plans || []).forEach((v) => { if (v.clientId !== p.id || !v.done || v.date < from) return; if (v.service === 'bath') { it.add('b'); return; } const r = LTC.careRec.of(v); Object.keys(r.did).forEach((k) => did.add(k)); r.it.forEach((k) => it.add(k)); }));
    if (it.has(1) || it.has('b')) on.push('목욕'); [[2, '식사'], [5, '화장실'], [4, '이동'], [3, '체위변경'], [7, '외출 동행']].forEach(([k, n]) => { if (it.has(k)) on.push(n); }); [['인지자극활동', '인지자극'], ['일상생활 함께하기', '일상생활 함께하기'], ['인지행동변화 관리', '인지행동변화 관리'], ['정서지원', '말벗·격려']].forEach(([k, n]) => { if (did.has(k)) on.push(n); }); return on;
  }
  function risks(p, data) { const last = (t) => (data.notes || []).filter((r) => p && r.clientId === p.id && r.type === t && r.score !== undefined && r.score !== '').sort((a, b) => b.date.localeCompare(a.date))[0], f = last('fall'), s = last('sore'); return [f && Number(f.score) >= 5 && '낙상', s && Number(s.score) <= 18 && '욕창'].filter(Boolean); }
  function handover(p, org, data) {
    const c = p || {}, on = doneOf(p, data);
    return doc('수급자 업무 인계·인수 확인서', org, `작성일 ${E(dot(now()), 90)}`, `
      ${table([tr(th('수급자'), td(esc(c.name)), th('성별 / 생년월일'), td([esc(c.sex), dot(c.birth)].filter(Boolean).join(' / '))), tr(th('등급 / 인정번호'), td([esc(gradeOf(p)), esc(c.no)].filter(Boolean).join(' / ')), th('급여 시작일'), td(dot(((c.flow || {}).service || {}).date))), tr(th('주소'), td(esc(c.addr), 3)), tr(th('보호자(관계)'), td(c.guardian ? `${esc(c.guardian)}${c.guardianRel ? ` (${esc(c.guardianRel)})` : ''}` : ''), th('연락처'), td(esc(c.guardianTel || c.tel))), tr(th('인계 사유'), fx(one(['담당 변경', '퇴사', '휴직·휴가', '수급자 요청', '기타']), 3)), tr(th('방문 일정'), td(esc(routineText(p))), th('첫 방문 예정일'), td(''))], 'k4')}
      <h3>최근 제공한 일</h3>${table([tr(th('신체활동'), fx(B(['세면', '구강', '머리 감기', '몸단장', '옷 갈아입기', '목욕', '식사', '화장실', '이동', '체위변경', '기능 유지·증진'], on))), tr(th('인지·정서'), fx(B(['인지자극', '일상생활 함께하기', '인지행동변화 관리', '말벗·격려'], on))), tr(th('가사·일상'), fx(B(['식사 준비', '청소·정돈', '세탁', '외출 동행', '일상 업무 대행'], on)))])}
      <h3>꼭 알아야 할 것</h3>${table([tr(th('질병·복용약'), td(esc(c.sick), 0, 'h56')), tr(th('신체·인지 상태'), td('', 0, 'h56')), tr(th('위험 요인'), fx(B(['낙상', '욕창', '삼킴 곤란', '배회', '감염', '기타'], risks(p, data)))), tr(th('좋아하는 것 / 싫어하는 것'), td('', 0, 'h56')), tr(th('가정환경·출입 방법'), td('', 0, 'h56')), tr(th('진행 중인 일·당부'), td('', 0, 'h56'))])}
      <p class="fm-note">출입 비밀번호는 이 서류에 적지 말고 직접 전합니다. 인수자는 알게 된 정보를 업무에만 씁니다.</p>${sign([S('인계자'), S('인수자'), S('사회복지사')], true)}`, '직접 정한 법령 서식 없음 (개인정보 보호법 안전조치, 장기요양기관 평가 기준 참고)');
  }
  function cert(p, org) {
    const s = p || {}, out = !!s.leave;
    return `<section id="fm-paper" class="fm-doc fm-cert"><h1>${out ? '경 력 증 명 서' : '재 직 증 명 서'}</h1><p class="fm-top"><span>발급번호 ${E('', 90)}</span><span></span></p>
      <h3>인적사항</h3>${table([tr(th('성명'), td(esc(s.name)), th('생년월일'), td(dot(s.birth))), tr(th('주소'), td(esc(s.address), 3))], 'k4')}
      <h3>재직사항</h3>${table([tr(th('소속'), td(esc(org.name)), th('직위(직무)'), td(esc(jobOf(p)))), tr(th('재직기간'), td(s.join ? `${kor(s.join)} ~ ${out ? kor(s.leave) : '현재'}` : '', 3)), ...(s.past || []).filter((x) => x && x.join && x.leave).map((x) => tr(th('이전 근무'), td(`${kor(x.join)} ~ ${kor(x.leave)}`, 3))), tr(th('근무형태'), td(''), th('용도 / 제출처'), td('')), tr(th('임금(청구 시)'), td('', 3))], 'k4')}
      <p class="fm-claim">위 사람은 위 기간 우리 기관에 ${out ? '재직하였음을' : '재직하고 있음을'} 증명합니다.</p>${day()}
      <p class="fm-org">${esc(org.name || '')}장 ${esc(org.owner || '')} <span class="fm-seal">(직인)${org.stamp || org.ownerSeal ? `<img src="${esc(org.stamp || org.ownerSeal)}" alt="">` : ''}</span></p><p class="fm-foot">${esc([org.address, org.tel, org.careNo && `기관기호 ${org.careNo}`].filter(Boolean).join(' / '))}</p>
      <p class="fm-note no-print">계속 30일 이상 근무한 사람이 청구하면 바로 발급합니다(퇴직자는 퇴직 후 3년 이내). 청구한 항목만 적습니다. 주민등록번호는 적지 않습니다.</p><p class="fm-law no-print">근거: 근로기준법 제39조, 같은 법 시행령 제19조</p></section>`;
  }
  function quit(p, org, data) {
    const s = p || {}, L = p ? LTC.leave.of(p, data, now()) : {};
    return doc('퇴직 신청서(사직서)', org, '', `
      ${table([tr(th('성명'), td(esc(s.name)), th('직위'), td(esc(jobOf(p)))), tr(th('입사일'), td(dot(s.join)), th('마지막 근무일'), td(dot(s.leave))), tr(th('퇴직 예정일'), td(''), th('연락처'), td(esc(telOf(p)))), tr(th('퇴직 사유'), fx(`${B(['개인 사정', '건강', '이직', '가족 돌봄', '계약 만료', '센터 사정(권고 등)', '기타'])}<br>상세: ${E('', 420)}`, 3)), tr(th('퇴직연금(IRP) 계정'), fx(`금융기관 ${E('', 110)} 계좌 ${E('', 170)}<br><small>55세 이후 퇴직 등 법정 예외 있음</small>`, 3))], 'k4 tall3')}
      <h3>퇴직 전 확인</h3>${heads(['할 일', '확인'], ['담당 수급자 업무 인계', '급여제공기록 작성·전송 완료', '비품·태그 리더기·명찰 반납', `남은 연차 일수 확인: ${E(p && L.period && !L.why ? L.left : '', 50)} 일`].map((t) => tr(fx(t), fx(B(['확인'])))), 'kn ck')}
      <p class="fm-box">임금·퇴직금 등은 퇴직일부터 14일 이내에 지급합니다(특별한 사정이 있으면 당사자 합의로 연장할 수 있음). 업무상 알게 된 개인정보는 퇴직 뒤에도 비밀로 합니다.</p>${day()}${sign([S('신청인', s.name)])}<p class="fm-org">${esc(org.name || '')}장 귀하</p>`, '근로기준법 제36조, 근로자퇴직급여 보장법 제9조, 민법 제660조');
  }
  const PWHY = { 육아휴직: '육아휴직', 출산전후휴가: '출산전후휴가', 가족돌봄휴직: '가족돌봄휴직', 질병휴직: '질병·부상', '산재 요양': '업무상 재해', '개인 사정': '개인 사정', '그 밖': '기타' };
  function pause(p, org) {
    const s = p || {}, h = p ? LTC.leave.pausesOf(p).slice(-1)[0] : null, t = now(), back = h && h.to ? LTC.leave.dayAfter(h.to, 1) : '';
    return doc('휴직 · 복직 신청서', org, '', `<p class="fm-ag">${one(['휴직', '휴직 연장', '복직'], h ? [h.from <= t && back ? '복직' : '휴직'] : [])}</p>
      ${table([tr(th('성명'), td(esc(s.name)), th('생년월일'), td(dot(s.birth))), tr(th('직위'), td(esc(jobOf(p))), th('입사일'), td(dot(s.join))), tr(th('주소'), td(esc(s.address), 3)), tr(th('휴직 중 연락처'), td(esc(telOf(p)), 3)), tr(th('휴가·휴직 종류'), fx(one(['질병·부상', '업무상 재해', '출산전후휴가', '육아휴직', '가족돌봄휴직', '개인 사정', '기타'], h ? [PWHY[h.why]] : []), 3)), tr(th('기간'), td(h ? `${kor(h.from)} ~ ${kor(h.to)}` : '', 3)), tr(th('복직 예정일'), td(kor(back), 3)), tr(th('사유'), td(esc(h && h.memo), 3, 'h56')), tr(th('육아휴직'), fx(`자녀 성명·생년월일(임신 중이면 출산예정일) ${E('', 200)}<br>1년 6개월 추가 사유 / 단기(1~2주) 사유 ${E('', 200)}`, 3)), tr(th('가족돌봄휴직'), fx(`돌볼 가족 성명·생년월일 ${E('', 150)} 사유 ${E('', 130)}`, 3)), tr(th('첨부 서류'), fx(B(['진단서·소견서', '가족관계증명서', '기타']), 3)), tr(th('업무 인계자'), td('', 3))], 'k4')}
      <p class="fm-note">법으로 보장된 휴가·휴직은 해당 법령의 요건과 기간을 따르며, 이를 이유로 불이익을 주지 않습니다. 육아휴직·출산전후휴가 후에는 같은 업무 또는 같은 수준 임금의 직무로 복귀합니다. 육아휴직은 원칙적으로 30일 전에 신청합니다.</p>
      ${day()}${sign([S('신청인', s.name), `법정 휴가·휴직: ${B(['허용'])} 개인 휴직: ${one(['승인', '불승인'])}`, S('시설장', org.owner)])}<p class="fm-note">가족돌봄휴직을 허용하지 않으면 사유를 서면으로 알립니다.</p><p class="fm-org">${esc(org.name || '')}장 귀하</p>`, '남녀고용평등법 제19조·제22조의2, 같은 법 시행령 제11조·제16조의2, 근로기준법 제74조');
  }

  /* 표준약관 제10068호. 쪽 그림(assets/forms) 위에 당사자 정보와 그해 금액을 얹는다. 자리는 A4를 595.28×841.89로 본 값이고 y는 글자의 밑줄 자리 */
  const W = 595.28, H = 841.89, X = (v) => `${(v / W * 100).toFixed(3)}%`, Y = (v) => `${(v / H * 100).toFixed(3)}%`, Q = (v) => `${(v / W * 100).toFixed(3)}cqw`;
  const T = (x, y, w, text, o) => { const s = (o || {}).s || 12, n = (o || {}).lines || 1; return `<span class="ov fm-e${(o || {}).c ? ` ${o.c}` : ''}" style="left:${X(x)};top:${Y(y - s * 0.98)};width:${X(w)};min-height:${Q(s * 1.25 * n)};font-size:${Q(s)}">${esc(text || '')}</span>`; };
  const C = (x, y, on) => `<span class="ov ov-c fm-t"${on ? ' data-on' : ''} role="checkbox" style="left:${X(x)};top:${Y(y - 11)};width:${Q(11)};height:${Q(12)};font-size:${Q(13)}"></span>`;
  const R = (x, y, w, h, text, c) => `<span class="ov-r ${c || ''}" style="left:${X(x)};top:${Y(y)};width:${X(w)};height:${Y(h)}">${text}</span>`, seal = (src, x, y) => (src ? `<img class="ov-seal" src="${esc(src)}" alt="" style="left:${X(x - 17)};top:${Y(y - 21)};width:${X(34)}">` : '');
  const hm = (t) => { const m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); return m ? [Number(m[1]) < 12 ? '오전' : '오후', String(Number(m[1]) % 12 || 12), m[2]] : ['오전', '', '']; };
  const yearsOf = () => Object.keys(LTC.YEARS || {}).map(Number).sort();
  function standard(p0, org0, data, year, x) {
    // x: 저장한 계약 한 건(LTC.pact). 있으면 그때 적은 정보로 채우고, 없으면 지금 수급자 정보로 채운다
    const p = x ? Object.assign({}, p0, { routine: x.rt || [], certTo: x.to || '', tel: '', addr: '', guardian: '', guardianRel: '', guardianTel: '' }, x.who) : p0, org = x ? Object.assign({ stamp: org0.stamp, ownerSeal: org0.ownerSeal }, x.org) : org0, W0 = (x && x.who) || {}, X0 = x || {}, day2 = (d) => (d ? [d.slice(0, 4), String(Number(d.slice(5, 7))), String(Number(d.slice(8)))] : ['', '', '']), ink = (d, x1, y1, w1) => (/^[ML\d ]{4,9000}$/.test(d || '') ? `<svg class="ov-sg" viewBox="0 0 300 100" preserveAspectRatio="none" style="left:${X(x1)};top:${Y(y1)};width:${X(w1)};height:${Y(w1 / 3)}"><path d="${d}"/></svg>` : ''), G = LTC.signs, sgDay = X0.signed || X0.date,
      held = (who, own, x1, y1, w1) => { const h = !own && x && x.held && G && p0 ? G.by(data, who, p0.id, sgDay) : ''; return h ? `<span class="ov-sg ov-h" style="left:${X(x1)};top:${Y(y1 + 1)};width:${X(w1)}">${h}</span>` : ''; };   // 옮겨 온 계약서에는 보관한 서명
    const c = p || {}, r = LTC.ratesFor(`${year}-01`, data.rateOverrides), won = (v) => `${Number(v).toLocaleString('ko-KR')} 원`, f = c.flow || {}, start = x ? x.from || x.date || '' : (f.contract || {}).date || (f.service || {}).date || '', phone = (t) => (/^01/.test(t || '') ? ['', t] : [t || '', '']), [t1, t2] = phone(c.tel), [g1, g2] = phone(c.guardianTel);
    const care = (c.routine || []).filter((x) => x.service === 'care' || x.service === 'family'), days = [1, 2, 3, 4, 5, 6, 0], at = (d) => care.find((x) => (x.days || []).includes(d)), first = care[0], a = hm(first && first.time), b = hm(first && add(first.time, minutes(first))), who = c.copay;
    const px = (v) => v / 920 * W, py = (v) => v / 1301 * H, box = (x0, y0, x1, y1, t, k) => R(px(x0 + 1.5), py(y0 + 1.5), px(x1 - x0 - 3), py(y1 - y0 - 3), t, k), pg = (n, inner) => `<div class="std-pg"><img src="assets/forms/std-${n}.svg" alt="표준약관 ${n}쪽">${inner || ''}</div>`;
    const one1 = [T(171, 358, 106, c.name), T(404, 358, 144, [gradeOf(p), c.no && `(${c.no})`].filter(Boolean).join(' ')), T(171, 398, 145, kor(c.birth)), T(431, 389, 118, t1), T(443, 406, 106, t2), T(171, 438, 378, c.addr), ...[[171, 473, 'general'], [224, 473, 'cut40'], [336, 473, '-'], [449, 473, 'cut60'], [171, 490, 'none'], [322, 490, '-'], [171, 507, '-']].map(([x, y, k]) => C(x, y, who === k)),
      T(171, 543, 145, org.name), T(171, 582, 106, org.owner), T(403, 582, 146, org.tel), T(171, 622, 378, [org.zip && `(${org.zip})`, org.address].filter(Boolean).join(' ')), seal(org.ownerSeal, 288, 578), T(171, 662, 106, c.guardian), T(403, 662, 146, c.guardianRel), T(171, 701, 145, kor(W0.guardianBirth)), T(431, 693, 118, g1), T(443, 710, 106, g2), T(171, 741, 378, W0.guardianAddr), ink(X0.sgC, 240, 337, 72), ink(X0.sgG, 240, 640, 72), held('client', X0.sgC, 240, 337, 72), held('guard', X0.sgG, 240, 640, 72)];
    const two = [T(134, 161, 110, kor(start), { s: 13, c: 'c' }), T(275, 161, 106, kor(c.certTo), { s: 13, c: 'c' }), ...[[121, 1], [154, 2], [188, 3], [222, 4], [256, 5], [289, 6], [323, 0]].map(([x, d]) => C(x, 718, !!at(d))), T(365.5, 718, 25, a[0], { c: 'w' }), T(391, 718, 15, a[1], { c: 'r' }), T(420, 718, 15, a[2], { c: 'r' }), T(464.5, 718, 25, b[0], { c: 'w' }), T(490, 718, 15, b[1], { c: 'r' }), T(519, 718, 15, b[2], { c: 'r' })];
    const three = days.map((d, i) => { const x = at(d); return T(111.5 + 51.05 * i, 131, 49, x ? `${x.time || ''}\n~ ${add(x.time, minutes(x))}` : '', { s: 10.5, lines: 2, c: 'c' }); }), sur = r.add || {}; [[232.4, 329.4, sur.sunday, 30], [378.4, 329.4, sur.holiday, 50], [455.5, 366.8, sur.night, 30]].forEach(([x, y, v, was]) => { if (v && v !== was) three.push(R(x, y - 1, 26.7, 16, `${v}%`, 'd13')); });
    const seven = [93, 120, 143, 166, 188, 216, 243, 265].flatMap((y, i) => [C(470, y, !!(X0.said || [])[i]), C(537, y, !!x && !(X0.said || [])[i])]).concat([T(231, 394, 35, day2(X0.date)[0], { c: 'r b' }), T(284, 394, 24, day2(X0.date)[1], { c: 'r b' }), T(325, 394, 24, day2(X0.date)[2], { c: 'r b' }), ink(X0.sgC, 434, 442, 78), ink(X0.sgG, 434, 476, 78), held('client', X0.sgC, 434, 442, 78), held('guard', X0.sgG, 434, 476, 78), T(335, 428, 62, org.owner, { c: 'b' }), seal(org.ownerSeal, 408, 424), T(335, 462, 62, c.name, { c: 'b' }), T(335, 496, 62, c.guardian, { c: 'b' })]);
    const eight = [box(180, 92, 744, 130, `가정방문급여 비용 및 본인부담 기준 (${year}.01.01)`, 't')].concat([1, 2, 3, 4, 5, 6].map((g, i) => box(66 + 131.3 * i, 202, 197.3 + 131.3 * i, 236.5, won(r.limit[g]), 'r')), [[30, 150], [60, 180], [90, 210], [120, 240], [150, 240]].flatMap(([x, y], i) => [box(263, 418 + 35 * i, 460, 453 + 35 * i, won(r.care[x])), box(657, 418 + 35 * i, 854, 453 + 35 * i, won(r.care[y]))]), ['in', 'home', 'none'].map((k, i) => box(600, 668 + 35 * i, 854, 703 + 35 * i, won(r.bath[k]))), [15, 30, 60].map((k, i) => box(600, 847.5 + 35 * i, 854, 882.5 + 35 * i, won(r.nurse[k]))));
    return `<section id="fm-paper" class="fm-std">${year >= 2027 && !(LTC.YEARS[year] || {}).gosi ? `<p class="fm-warn no-print">${year}년 금액은 장기요양위원회에서 의결한 금액입니다. 확정 고시가 나오면 같은지 확인하세요.</p>` : ''}${pg(1, one1.join(''))}${pg(2, two.join(''))}${pg(3, three.join(''))}${pg(4)}${pg(5, T(333, 56, 24, X0.calcDay, { s: 13, c: 'r' }) + T(68, 75, 19, X0.billDay, { s: 13, c: 'r' }))}${pg(6)}${pg(7, seven.join(''))}${pg(8, eight.join(''))}</section>`;
  }
  /* 처음 고를 연도: 계약한 해 */
  const yearOf = (p) => { const l = yearsOf(), y = Number(((((p || {}).flow || {}).contract || {}).date || now()).slice(0, 4)); return l.includes(y) ? y : y < l[0] ? l[0] : l[l.length - 1]; };
  /* old: 이 서식이 대신하는 예전 서식. 예전 것은 저장한 종이가 있을 때만 목록에 남는다 */
  const LIST = [
    { id: 'c-standard', who: 'client', title: '표준약관 (이용계약서)', std: true, html: standard, old: [] }, { id: 'c-agree', who: 'client', title: '개인정보 동의서 (수급자·보호자)', html: agreeClient, old: ['c-privacy'] }, { id: 'c-hand', who: 'client', title: '업무 인계·인수 확인서', html: handover, old: ['c-handover'] }, { id: 'c-griev', who: 'client', title: '고충상담 일지', html: grief('수급자'), old: [] },
    { id: 's-agree', who: 'staff', title: '개인정보 동의서 (직원)', html: agreeStaff, old: ['s-privacy'] }, { id: 's-locate', who: 'staff', title: '위치정보 동의서', html: locate, old: ['s-location'] }, { id: 's-cert', who: 'staff', title: '재직·경력증명서', html: cert, left: true, old: [] }, { id: 's-push', who: 'staff', title: '연차 사용 촉진 통지서', html: leavePush, old: [] }, { id: 's-griev', who: 'staff', title: '고충상담 일지', html: grief('직원'), old: ['s-harass', 's-grief'] }, { id: 's-stop', who: 'staff', title: '휴직·복직 신청서', html: pause, old: ['s-pause'] }, { id: 's-resign', who: 'staff', title: '퇴직 신청서(사직서)', html: quit, left: true, old: ['s-quit'] },
  ].map((f) => Object.assign(f, { snap: true }));
  /* 동의서에 받은 서명과 서명한 날, 보호책임자를 종이에 얹는다 */
  function ink(el, d) {
    const a = d && d.ag; if (!a) return; const day = el.querySelector('.fm-day .fm-e'), top = el.querySelector('.fm-top .fm-e'), rows = el.querySelectorAll('.fm-sign p'); if (day) day.textContent = kor(a.signed) || '    년    월    일'; if (top) top.textContent = a.officer || '';
    [a.sgC, a.sgG].forEach((s, i) => { if (rows[i] && /^[ML\d ]{4,9000}$/.test(s || '')) rows[i].insertAdjacentHTML('beforeend', `<svg class="fm-ink" viewBox="0 0 300 100"><path d="${s}"/></svg>`); });
    const G = LTC.signs, data = (LTC.store || {}).data, on = G && data && G.old(d, data) ? G.docParts(d, data).map(([, who, id], i) => { const h = G.by(data, who, id, G.docDay(d)); if (h && rows[i]) rows[i].insertAdjacentHTML('beforeend', h); return h; }).filter(Boolean).length : 0;
    /* 이미 받아 옮겨 적은 동의서: 기관 이름과 대표자, 기관 도장·대표자 도장 */
    if (d.held && a.signed && data) { const o = data.org || {}, I = (src) => (src ? `<img src="${esc(src)}" alt="">` : ''), box = el.querySelector('.fm-sign'); if (box) box.insertAdjacentHTML('afterend', `<p class="fm-org ag-org"><span class="fm-seal">${esc(o.name || '')}${I(o.stamp)}</span> <span class="ag-own">대표자 ${esc(o.owner || '')} <b class="fm-seal">(인)${I(o.ownerSeal)}</b></span></p>`); }
    if (!on && a.paper && !a.sgC && !a.sgG && rows[0]) rows[0].insertAdjacentHTML('beforeend', ' <small>종이에 서명 받음</small>');
  }
  /* 저장한 종이를 그대로 되살린 글. 체크와 고쳐 쓴 글까지 옮긴다. 새 양식(snap)만 */
  function saved(d, data) {
    const f = LIST.find((x) => x.id === d.fid); if (!f || typeof document === 'undefined') return ''; const p = (f.who === 'client' ? data.clients : data.staff).find((x) => x.id === d.pid), box = document.createElement('template'); box.innerHTML = f.html(d.ag && p ? Object.assign({}, p, { name: d.ag.name || p.name, guardian: d.ag.guardian || '', guardianRel: d.ag.rel || '' }) : p, data.org || {}, data, d.year || yearOf(p), d.pact && LTC.signs && LTC.signs.old(d, data) ? Object.assign({ held: 1 }, d.pact) : d.pact); const el = box.content; ink(el, d);
    const flip = (m) => { m.classList.add('on'); const i = m.classList.contains('fm-b') ? m.querySelector('i') : m; if (i) i.textContent = i.classList.contains('ov-c') ? '✓' : '☑'; }, marks = Array.from(el.querySelectorAll('.fm-b, .fm-t, .fm-check span')), cells = Array.from(el.querySelectorAll('td:not(.fx), .fm-e')).filter((x) => !x.classList.contains('fm-t') && !x.querySelector('table, .fm-b'));
    if (d.on) d.on.forEach((i) => marks[i] && flip(marks[i])); else el.querySelectorAll('[data-on]').forEach(flip); Object.keys(d.text || {}).forEach((i) => { if (cells[i]) cells[i].textContent = d.text[i]; });
    return box.innerHTML;
  }
  /* 휴대폰: 종이가 화면보다 넓으면 폭에 맞춰 줄여 보이고, 단추를 누르면 원래 크기로 본다 */
  let large = false;
  function fit(box) {
    const paper = box && box.querySelector('#fm-paper.fm-std, #fm-paper.fm-doc'); if (!paper || !box.clientWidth) return; const old = box.querySelector('.fm-big'); if (!matchMedia('(max-width: 760px)').matches) { paper.style.removeProperty('zoom'); if (old) old.remove(); return; }
    const s = getComputedStyle(box), room = box.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight), b = old || document.createElement('button'), put = () => { if (large) paper.style.removeProperty('zoom'); else paper.style.setProperty('zoom', String(Math.min(1, room / 640))); b.textContent = large ? '화면에 맞추기' : '크게 보기'; };
    b.type = 'button'; b.className = 'btn small no-print fm-big'; b.onclick = () => { large = !large; put(); }; if (!old) paper.before(b); put();
  }
  LTC.formPapers = { fit, saved, ink, LIST, yearsOf, yearOf, leaveBox, routineText };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
