/* 공단 자료 올리기: 장기요양정보시스템에서 받은 엑셀을 올리면 종류를 알아보고, 미리 본 뒤 수급자·직원 정보를 채운다 */
(() => {
  const LTC = window.LTC, { store } = LTC, N = LTC.nhis;
  const { app, bar, esc, start, render, toast, link } = LTC.ui;
  let picked = [], files = [], skipped = [], over = false, addNew = true, done = null;
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const STATE = { new: ['등록 안 됨', 'gray'], fill: ['채움', 'warn'], same: ['바뀔 것 없음', 'gray'], many: ['확인 필요', 'err'] };
  const view = () => N.preview(files, store.data, over);
  const plansOf = (ym) => ((store.data.months || {})[ym] || {}).plans || [];
  // 방문 파일 미리보기: 같이 올린 수급자·직원 파일을 먼저 넣은 것으로 치고 맞춰 본다(실제 자료는 건드리지 않는다)
  function visitView() {
    if (!files.some((f) => f.who === 'visits')) return null;
    let n = 0; const tmp = () => 'tmp' + (++n);
    const sim = { clients: store.data.clients.map((x) => Object.assign({}, x)), staff: store.data.staff.map((x) => Object.assign({}, x)) };
    N.apply(sim, N.preview(files, sim, over), { addNew }, tmp);
    return N.planVisits(files, sim, plansOf, tmp);
  }
  function visitCard(p) {
    if (!p) return '';
    const yms = Array.from(new Set(Object.keys(p.months).concat(Object.keys(p.fixed)))).sort();
    const warn = [p.noClient.length && `등록되지 않은 수급자 ${p.noClient.length}명의 방문은 넣지 않습니다 (${esc(p.noClient.slice(0, 5).join(', '))}${p.noClient.length > 5 ? ' 외' : ''}). 수급자 파일을 함께 올리세요.`,
      p.noStaff.length && `등록되지 않은 직원 ${p.noStaff.length}명은 담당 직원을 비워 둡니다 (${esc(p.noStaff.slice(0, 5).join(', '))}${p.noStaff.length > 5 ? ' 외' : ''}).`,
      p.fixedBad && `심사불능 ${p.fixedBad}건은 본인부담금에 넣지 않습니다.`].filter(Boolean);
    return `<section class="dcard cf-sec"><h3>방문 · 본인부담금</h3>
      <div class="scroll"><table><thead><tr><th scope="col">달</th><th scope="col" class="r">새 일정</th><th scope="col" class="r">기록함으로 바꿈</th><th scope="col" class="r">이미 있음</th><th scope="col" class="r">미사용 전송</th><th scope="col" class="r">상태 악화</th><th scope="col" class="r">확정 본인부담금</th></tr></thead>
      <tbody>${yms.map((ym) => { const m = p.months[ym] || { add: [], done: [], same: 0, unused: 0, worse: 0 }; return `<tr><th scope="row" class="nw">${LTC.ui.monthLabel(ym)}</th><td class="r">${LTC.fmt(m.add.length)}건</td><td class="r">${LTC.fmt(m.done.length)}건</td><td class="r">${LTC.fmt(m.same)}건</td><td class="r">${LTC.fmt(m.unused)}건</td><td class="r">${LTC.fmt(m.worse)}건</td><td class="r">${p.fixed[ym] ? `${Object.keys(p.fixed[ym]).length}명` : '–'}</td></tr>`; }).join('')}</tbody></table></div>
      ${p.visits.length ? `<p class="hint">사회복지사 방문 ${LTC.fmt(p.visits.length)}건은 수급자의 ‘방문상담’ 날짜로 넣습니다.</p>` : ''}
      ${warn.length ? `<ul class="cl-todo">${warn.map((w) => `<li class="warn">${w}</li>`).join('')}</ul>` : ''}
      <p class="hint">방문은 <a href="${link('schedule')}">일정·기록</a>에, 확정 본인부담금은 <a href="${link('copay')}">본인부담금</a>에 들어갑니다. 급여 계산에 쓰는 실적은 바뀌지 않습니다.</p></section>`;
  }

  function table(title, list, who) {
    if (!list.length) return '';
    const on = (x) => x.state === 'fill' || (x.state === 'new' && addNew);
    const count = (s) => list.filter((x) => x.state === s).length;
    const rows = list.slice().sort((a, b) => Number(on(b)) - Number(on(a)) || a.rec.name.localeCompare(b.rec.name, 'ko'));
    return `<section class="dcard cf-sec"><h3>${title} · ${list.length}명</h3>
      <p class="cf-sum">${addNew && count('new') ? `<span class="pill ok">새로 추가 ${count('new')}명</span> ` : ''}<span class="pill warn">채움 ${count('fill')}명</span> <span class="pill gray">바뀔 것 없음 ${count('same')}명</span>${!addNew && count('new') ? ` <span class="pill gray">등록 안 됨 ${count('new')}명</span>` : ''}${count('many') ? ` <span class="pill err">확인 필요 ${count('many')}명</span>` : ''}</p>
      <div class="scroll cf-scroll"><table><thead><tr><th scope="col">이름</th><th scope="col">처리</th><th scope="col">채우는 항목</th><th scope="col">확인할 점</th></tr></thead>
      <tbody>${rows.map((x) => { const st = x.state === 'new' && addNew ? ['새로 추가', 'ok'] : STATE[x.state]; return `<tr${on(x) ? '' : ' class="cf-off"'}><th scope="row" class="nw">${esc(x.rec.name)}${x.rec.no ? `<span class="sub">${esc(x.rec.no)}</span>` : ''}</th><td class="nw"><span class="pill ${st[1]}">${st[0]}</span></td><td class="l">${on(x) ? esc(x.brings.join(', ')) : ''}</td><td class="l">${esc(x.notes.join(' · '))}</td></tr>`; }).join('')}</tbody></table></div></section>`;
  }

  start(() => {
    const v = files.length ? view() : { clients: [], staff: [] };
    const n = v.clients.filter((x) => x.state === 'fill' || (x.state === 'new' && addNew)).length + v.staff.filter((x) => x.state === 'fill' || (x.state === 'new' && addNew)).length;
    const pv = visitView(), vn = pv ? Object.values(pv.months).reduce((a, m) => a + m.add.length + m.done.length, 0) + pv.visits.length + Object.values(pv.fixed).reduce((a, x) => a + Object.keys(x).length, 0) : 0;
    app.innerHTML = `${bar('공단 자료 올리기', '')}
      <section class="dcard"><h3>장기요양정보시스템에서 받은 파일을 올립니다</h3>
        <div class="scroll"><table><thead><tr><th scope="col">받는 곳</th><th scope="col">파일</th><th scope="col">채워지는 것</th></tr></thead><tbody>
          <tr><td class="l">기타 → 엑셀다운로드</td><td class="l">수급자구분변경이력</td><td class="l">수급자 인정번호, 본인부담 구분</td></tr>
          <tr><td class="l">기타 → 엑셀다운로드</td><td class="l">수급자 인정등급이력</td><td class="l">인정번호, 등급, 생년월일, 인정 유효기간, 연락처, 계약일</td></tr>
          <tr><td class="l">기타 → 엑셀다운로드</td><td class="l">요양보호사정보</td><td class="l">직원 생년월일, 입사일</td></tr>
          <tr><td class="l">급여계약통보서 → 급여제공계획서</td><td class="l">급여제공계획서 내역</td><td class="l">인정번호, 등급, 생년월일, 인정 유효기간, 계약일, 급여제공계획 작성일, 서류 대장의 급여제공계획서</td></tr>
          <tr><td class="l">급여계약통보서 → 급여계약내용 등록변경해지 → 전체목록</td><td class="l">급여계약통보서</td><td class="l">등급, 생년월일, 계약일, 서류 대장의 이용계약서</td></tr>
          <tr><td class="l">기타 → 엑셀다운로드</td><td class="l">일정계획</td><td class="l">일정·기록의 방문 일정</td></tr>
          <tr><td class="l">기타 → 엑셀다운로드</td><td class="l">RFID 전송내용</td><td class="l">실제 방문과 한 일 기록, 사회복지사 방문상담 날짜</td></tr>
          <tr><td class="l">기타 → 엑셀다운로드</td><td class="l">청구확정내역</td><td class="l">본인부담금의 확정 청구액</td></tr>
          <tr><td class="l">RFID → 단말기 통합관리</td><td class="l">요양요원 재가 단말기 목록</td><td class="l">직원 생년월일, 입사일, 휴대전화</td></tr></tbody></table></div>
        <div class="actions" style="margin-top:12px"><button type="button" class="btn main" id="nh-pick">공단 파일 고르기</button><input type="file" id="nh-file" accept=".xlsx,.xls,.zip" multiple hidden></div>
        <p class="hint">달마다 나눠 받은 파일을 모두 한꺼번에 고르거나, 파일이나 폴더를 이 화면에 끌어다 놓아도 됩니다. 일정계획과 RFID 전송내용은 한 번에 석 달까지 받습니다. 어떤 파일인지는 자동으로 알아봅니다. 파일은 이 컴퓨터에서만 읽습니다. 청구내역상세는 <a href="${link('claims')}">청구내역 올리기</a>에 올리세요.</p></section>
      ${files.length ? `<ul class="cl-todo plain">${files.map((f) => `<li>${f.names.length > 1 ? `파일 ${f.names.length}개` : esc(f.names[0])}: ${esc(f.label)} · ${LTC.fmt(f.rows)}줄${f.who === 'visits' ? '' : `, ${LTC.fmt(f.list.length)}명`}</li>`).join('')}</ul>` : ''}
      ${skipped.length ? `<ul class="cl-todo">${skipped.map((s) => `<li class="warn">${esc(s)}</li>`).join('')}</ul>` : ''}
      ${done ? `<ul class="cl-todo"><li>${esc(done)} <a href="${link('clients')}">수급자 관리</a> · <a href="${link('staff')}">직원 관리</a> · <a href="${link('schedule')}">일정·기록</a>에서 확인하세요.</li></ul>` : ''}
      ${files.length ? `<section class="dcard"><label class="check"><input type="checkbox" id="nh-over"${over ? ' checked' : ''}> 이미 적어 둔 내용도 공단 자료로 바꾸기</label><p class="hint">끄면 이미 적어 둔 내용은 그대로 두고 빈 칸만 채웁니다.</p>
        <label class="check"><input type="checkbox" id="nh-new"${addNew ? ' checked' : ''}> 등록되지 않은 수급자와 직원도 새로 추가</label><p class="hint">이용이 끝난 수급자는 종결로, 근무가 끝난 직원은 퇴사로 들어갑니다. 다시 오면 ‘다시 이용 시작’과 ‘재입사’로 이어 갑니다.</p>
        <div class="actions" style="margin-top:10px"><button type="button" class="btn main" id="nh-go"${n || vn ? '' : ' disabled'}>${[n && `${n}명`, vn && `방문·금액 ${LTC.fmt(vn)}건`].filter(Boolean).join(' · ') || '0명'} 넣기</button><button type="button" class="btn" id="nh-clear">닫기</button></div></section>` : ''}
      ${visitCard(pv)}${table('수급자', v.clients, 'clients')}${table('직원', v.staff, 'staff')}`;
  });

  async function read(list) {
    skipped = []; done = null; const lost = [];
    for (const file of list) {
      try {
        const sheets = await LTC.sheet.readSheets(await file.arrayBuffer());
        const hit = sheets.map((s) => N.read(s.rows, today())).find(Boolean);
        if (!hit && LTC.up.inside !== true) lost.push(file);
        else if (!hit) skipped.push(`${file.name}: 알아보지 못한 파일입니다.`);
        else if (hit.other) skipped.push(`${file.name}: ${hit.other}.`);
        else picked = picked.filter((f) => !(f.kind === hit.kind && f.name === file.name)).concat(Object.assign(hit, { name: file.name }));
      } catch (err) { if (LTC.up.inside !== true) { lost.push(file); continue; } skipped.push(`${file.name}: ${err.friendly ? err.message : '파일을 읽지 못했습니다.'}`); }
    }
    // 일정계획·RFID는 줄이 많아 저장 한도를 넘는다: 한 번에 석 달까지
    ['sched', 'rfid'].forEach((k) => { const l = picked.filter((f) => f.kind === k), yms = new Set(l.flatMap((f) => f.list.map((x) => x.date.slice(0, 7)))); if (yms.size > 3) { picked = picked.filter((f) => f.kind !== k); skipped.push(`${N.KINDS[k].label} ${yms.size}개월은 넣지 않았습니다. 양이 많아 한 번에 석 달까지만 받습니다. 나머지 파일은 그대로 넣을 수 있습니다.`); } });
    files = N.join(picked); render(); LTC.up.other(lost);
  }

  app.addEventListener('click', async (e) => {
    const t = e.target;
    if (t.id === 'nh-pick') { const f = document.getElementById('nh-file'); f.value = ''; f.click(); return; }
    if (t.id === 'nh-clear') { files = []; picked = []; skipped = []; render(); return; }
    if (t.id !== 'nh-go') return;
    if (store.data.sample) {
      if (!await LTC.ui.ask('지금은 예시 자료입니다. 예시 자료에 공단 자료를 채울까요?')) return;
    }
    const before = JSON.stringify(store.data);
    const r = N.apply(store.data, view(), { addNew }, store.id);
    const vr = N.applyVisits(store.data, N.planVisits(files, store.data, plansOf, store.id), (ym) => store.monthOf(ym));
    let turned = 0; try { turned = LTC.clientFlow.scanCopay(store.data, (ym) => LTC.computeMonth(store.data, ym).bills, new Date().toISOString().slice(0, 10), LTC.COPAY); } catch (err) { turned = 0; }
    if (!store.save()) { store.replaceAll(JSON.parse(before)); render(); return; }
    files = []; picked = []; done = `${turned ? `본인부담 구분이 바뀐 수급자 ${turned}명을 이력에 넣었습니다. ` : ''}넣었습니다: 수급자 ${r.add}명 추가, ${r.fix}명 채움 · 직원 ${r.staffAdd}명 추가, ${r.staff}명 채움${vr.add + vr.done + vr.fixed + vr.visits ? ` · 일정 ${LTC.fmt(vr.add)}건 추가, ${LTC.fmt(vr.done)}건 기록함, 확정 본인부담금 ${vr.fixed}명, 방문상담 ${vr.visits}명` : ''}.`; render(); toast('공단 자료를 채웠습니다.');
  });
  app.addEventListener('change', (e) => {
    const t = e.target;
    if (t.id === 'nh-file' && t.files.length) { read([...t.files]); return; }
    if (t.id === 'nh-over') { over = t.checked; render(); }
    if (t.id === 'nh-new') { addNew = t.checked; render(); }
  });
})();
