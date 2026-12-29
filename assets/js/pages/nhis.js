/* 공단 자료 올리기: 장기요양정보시스템에서 받은 엑셀을 올리면 종류를 알아보고, 미리 본 뒤 수급자·직원 정보를 채운다 */
(() => {
  const LTC = window.LTC, { store } = LTC, N = LTC.nhis;
  const { app, bar, esc, start, render, toast, link } = LTC.ui;
  let files = [], skipped = [], over = false, addNew = true, done = null;
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const STATE = { new: ['등록 안 됨', 'gray'], fill: ['채움', 'warn'], same: ['바뀔 것 없음', 'gray'], many: ['확인 필요', 'err'] };
  const view = () => N.preview(files, store.data, over);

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
    app.innerHTML = `${bar('공단 자료 올리기', '')}
      <section class="dcard"><h3>장기요양정보시스템에서 받은 파일을 올립니다</h3>
        <div class="scroll"><table><thead><tr><th scope="col">받는 곳</th><th scope="col">파일</th><th scope="col">채워지는 것</th></tr></thead><tbody>
          <tr><td class="l">기타 → 엑셀다운로드</td><td class="l">수급자구분변경이력</td><td class="l">수급자 인정번호, 본인부담 구분</td></tr>
          <tr><td class="l">기타 → 엑셀다운로드</td><td class="l">수급자 인정등급이력</td><td class="l">인정번호, 등급, 생년월일, 인정 유효기간, 연락처, 계약일</td></tr>
          <tr><td class="l">기타 → 엑셀다운로드</td><td class="l">요양보호사정보</td><td class="l">직원 생년월일, 입사일</td></tr>
          <tr><td class="l">급여계약통보서 → 급여제공계획서</td><td class="l">급여제공계획서 내역</td><td class="l">인정번호, 등급, 생년월일, 인정 유효기간, 계약일, 급여제공계획 작성일, 서류 대장의 급여제공계획서</td></tr>
          <tr><td class="l">급여계약통보서 → 급여계약내용 등록변경해지 → 전체목록</td><td class="l">급여계약통보서</td><td class="l">등급, 생년월일, 계약일, 서류 대장의 이용계약서</td></tr>
          <tr><td class="l">RFID → 단말기 통합관리</td><td class="l">요양요원 재가 단말기 목록</td><td class="l">직원 생년월일, 입사일, 휴대전화</td></tr></tbody></table></div>
        <div class="actions" style="margin-top:12px"><button type="button" class="btn main" id="nh-pick">공단 파일 고르기</button><input type="file" id="nh-file" accept=".xlsx" multiple hidden></div>
        <p class="hint">여러 파일을 한꺼번에 골라도 됩니다. 어떤 파일인지는 자동으로 알아봅니다. 파일은 이 컴퓨터에서만 읽습니다. 청구내역상세는 <a href="${link('claims')}">청구내역 올리기</a>에 올리세요.</p></section>
      ${files.length ? `<ul class="cl-todo plain">${files.map((f) => `<li>${esc(f.name)}: ${esc(f.label)} · ${LTC.fmt(f.rows)}줄, ${LTC.fmt(f.list.length)}명</li>`).join('')}</ul>` : ''}
      ${skipped.length ? `<ul class="cl-todo">${skipped.map((s) => `<li class="warn">${esc(s)}</li>`).join('')}</ul>` : ''}
      ${done ? `<ul class="cl-todo"><li>${esc(done)} <a href="${link('clients')}">수급자 관리</a> · <a href="${link('staff')}">직원 관리</a>에서 확인하세요.</li></ul>` : ''}
      ${files.length ? `<section class="dcard"><label class="check"><input type="checkbox" id="nh-over"${over ? ' checked' : ''}> 이미 적어 둔 내용도 공단 자료로 바꾸기</label><p class="hint">끄면 이미 적어 둔 내용은 그대로 두고 빈 칸만 채웁니다.</p>
        <label class="check"><input type="checkbox" id="nh-new"${addNew ? ' checked' : ''}> 등록되지 않은 수급자와 직원도 새로 추가</label><p class="hint">이용이 끝난 수급자는 종결로, 근무가 끝난 직원은 퇴사로 들어갑니다. 다시 오면 ‘다시 이용 시작’과 ‘재입사’로 이어 갑니다.</p>
        <div class="actions" style="margin-top:10px"><button type="button" class="btn main" id="nh-go"${n ? '' : ' disabled'}>${n}명 넣기</button><button type="button" class="btn" id="nh-clear">취소</button></div></section>` : ''}
      ${table('수급자', v.clients, 'clients')}${table('직원', v.staff, 'staff')}`;
  });

  async function read(list) {
    skipped = []; done = null;
    for (const file of list) {
      try {
        const sheets = await LTC.sheet.readSheets(await file.arrayBuffer());
        const hit = sheets.map((s) => N.read(s.rows, today())).find(Boolean);
        if (!hit) skipped.push(`${file.name}: 알아보지 못한 파일입니다.`);
        else if (hit.other) skipped.push(`${file.name}: ${hit.other}.`);
        else files = files.filter((f) => f.kind !== hit.kind).concat(Object.assign(hit, { name: file.name }));
      } catch (err) { skipped.push(`${file.name}: ${err.friendly ? err.message : '파일을 읽지 못했습니다.'}`); }
    }
    render();
  }

  app.addEventListener('click', async (e) => {
    const t = e.target;
    if (t.id === 'nh-pick') { const f = document.getElementById('nh-file'); f.value = ''; f.click(); return; }
    if (t.id === 'nh-clear') { files = []; skipped = []; render(); return; }
    if (t.id !== 'nh-go') return;
    if (store.data.sample) {
      if (!await LTC.ui.ask('지금은 예시 자료입니다. 예시 자료에 공단 자료를 채울까요?')) return;
    }
    const before = JSON.stringify(store.data);
    const r = N.apply(store.data, view(), { addNew }, store.id);
    if (!store.save()) { store.replaceAll(JSON.parse(before)); render(); return; }
    files = []; done = `넣었습니다: 수급자 ${r.add}명 추가, ${r.fix}명 채움 · 직원 ${r.staffAdd}명 추가, ${r.staff}명 채움.`; render(); toast('공단 자료를 채웠습니다.');
  });
  app.addEventListener('change', (e) => {
    const t = e.target;
    if (t.id === 'nh-file' && t.files.length) { read([...t.files]); return; }
    if (t.id === 'nh-over') { over = t.checked; render(); }
    if (t.id === 'nh-new') { addNew = t.checked; render(); }
  });
})();
