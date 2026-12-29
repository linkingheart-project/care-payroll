/* 케어포 자료 옮겨 오기: 파일을 올리면 종류를 알아보고, 미리 본 뒤 수급자·직원으로 옮긴다 */
(() => {
  const LTC = window.LTC, { store } = LTC, K = LTC.carefor;
  const { app, bar, esc, start, render, toast, link } = LTC.ui;
  const LABEL = { clients: '수급자 목록', staff: '직원목록' };
  let found = { clients: null, staff: null }, skipped = [], over = false, inactive = false, done = null;
  const ctx = () => ({ ym: LTC.ui.ym, rates: LTC.ratesFor(LTC.ui.ym, store.data.rateOverrides), templates: store.data.templates });
  const pick = (list) => list.filter((x) => inactive || x.active);
  const brings = (x, kind) => (kind === 'clients'
    ? [x.item.client.grade && '등급', x.item.client.copay && '본인부담', x.extra.birth && '생년월일', x.extra.tel && '연락처', x.extra.addr && '주소', x.extra.certFrom && '인정기간', x.extra.guardian && '보호자', x.flow.service && '급여개시일', x.flow.end && '계약해지일']
    : [x.item.staff.job && '직종', x.item.staff.join && '입사일', x.item.staff.leave && '퇴사일', x.item.staff.birth && '생년월', x.item.staff.slipPhone && '휴대전화', x.item.staff.address && '주소', x.flow.health && '건강검진일']).filter(Boolean).join(', ');

  function section(kind) {
    const list = found[kind];
    if (!list) return '';
    const use = pick(list), add = use.filter((x) => !x.old).length, fix = use.length - add, skip = list.length - use.length;
    return `<section class="dcard cf-sec"><h3>${LABEL[kind]} · ${list.length}명</h3>
      <p class="cf-sum"><span class="pill ok">새로 추가 ${add}명</span> <span class="pill warn">이미 있어 채움 ${fix}명</span>${skip ? ` <span class="pill gray">건너뜀 ${skip}명</span>` : ''}</p>
      <div class="scroll cf-scroll"><table><thead><tr><th scope="col">이름</th><th scope="col">처리</th><th scope="col">가져오는 항목</th><th scope="col">확인할 점</th></tr></thead>
      <tbody>${list.map((x) => { const on = inactive || x.active; return `<tr${on ? '' : ' class="cf-off"'}><th scope="row" class="nw">${esc(x.name)}</th><td class="nw">${!on ? `<span class="pill gray">건너뜀</span>` : x.old ? '<span class="pill warn">이미 있음</span>' : '<span class="pill ok">새로 추가</span>'}${x.active ? '' : `<span class="sub">${kind === 'clients' ? '이용 종료' : '퇴사'}</span>`}</td><td>${esc(brings(x, kind))}</td><td class="hint">${esc(x.notes.join(' '))}</td></tr>`; }).join('')}</tbody></table></div></section>`;
  }

  start(() => {
    const any = found.clients || found.staff, n = ['clients', 'staff'].reduce((a, k) => a + (found[k] ? pick(found[k]).length : 0), 0);
    app.innerHTML = `${bar('케어포 자료 옮겨 오기', '')}
      <section class="dcard"><h3>이렇게 옮깁니다</h3>
        <ol class="cf-steps"><li>케어포에서 <b>수급자 목록</b>과 <b>직원목록</b>을 엑셀(.xlsx)로 내려받습니다.</li><li>아래에서 받은 파일을 고릅니다. 두 파일을 한꺼번에 골라도 됩니다. 어떤 파일인지는 자동으로 알아봅니다.</li><li>미리보기를 확인하고 ‘옮겨 오기’를 누릅니다.</li></ol>
        <div class="actions"><button type="button" class="btn main" id="cf-pick">케어포 파일 고르기</button><input type="file" id="cf-file" accept=".xlsx,.xls,.csv" multiple hidden></div>
        <p class="hint">파일은 이 컴퓨터에서만 읽습니다. 인정번호는 끝 네 자리만, 직원 생년월일은 월까지만 저장하고 주민등록번호는 저장하지 않습니다. 급여계약·4대보험·급여 실적은 옮기지 않으니 직원 관리와 급여계약에서 확인하세요.</p></section>
      ${skipped.length ? `<ul class="cl-todo"><li class="warn">알아보지 못한 파일: ${esc(skipped.join(', '))}. 지금은 수급자 목록과 직원목록만 옮길 수 있습니다.</li></ul>` : ''}
      ${done ? `<ul class="cl-todo"><li>${esc(done)} <a href="${link('clients')}">수급자 관리</a> · <a href="${link('staff')}">직원 관리</a>에서 확인하세요.</li></ul>` : ''}
      ${any ? `<section class="dcard"><label class="check"><input type="checkbox" id="cf-over"${over ? ' checked' : ''}> 이미 등록된 사람도 케어포 자료로 덮어쓰기</label><p class="hint">끄면 이미 적어 둔 내용은 그대로 두고 빈 칸만 채웁니다.</p>
        <label class="check"><input type="checkbox" id="cf-inactive"${inactive ? ' checked' : ''}> 이용이 끝난 수급자와 퇴사한 직원도 옮겨 오기</label>
        <div class="actions" style="margin-top:10px"><button type="button" class="btn main" id="cf-go"${n ? '' : ' disabled'}>${n}명 옮겨 오기</button><button type="button" class="btn" id="cf-clear">취소</button></div></section>` : ''}
      ${section('clients')}${section('staff')}`;
  });

  async function read(files) {
    skipped = []; done = null;
    for (const file of files) {
      try {
        const sheets = await LTC.sheet.readSheets(await file.arrayBuffer());
        const hit = sheets.map((s) => [K.kindOf(s.rows), s.rows]).find(([k]) => k);
        if (!hit) { skipped.push(file.name); continue; }
        found[hit[0]] = hit[0] === 'clients' ? K.readClients(hit[1], store.data.clients) : K.readStaff(hit[1], store.data.staff, ctx());
      } catch (err) { skipped.push(file.name + (err.friendly ? ` (${err.message})` : '')); }
    }
    render();
  }

  app.addEventListener('click', (e) => {
    const t = e.target;
    if (t.id === 'cf-pick') { const f = document.getElementById('cf-file'); f.value = ''; f.click(); return; }
    if (t.id === 'cf-clear') { found = { clients: null, staff: null }; skipped = []; render(); return; }
    if (t.id !== 'cf-go') return;
    const parts = [];
    if (found.clients) { const r = K.applyClients(store.data.clients, pick(found.clients), store.id, over); store.data.clients = r.list; parts.push(`수급자 ${r.add}명 추가, ${r.fix}명 채움`); }
    if (found.staff) { const r = K.applyStaff(store.data.staff, pick(found.staff), store.id, over, LTC.ui.ym); store.data.staff = r.list; parts.push(`직원 ${r.add}명 추가, ${r.fix}명 채움`); }
    store.save();
    found = { clients: null, staff: null }; done = `옮겨 왔습니다: ${parts.join(' · ')}.`; render(); toast('케어포 자료를 옮겨 왔습니다.');
  });
  app.addEventListener('change', (e) => {
    const t = e.target;
    if (t.id === 'cf-file' && t.files.length) { read([...t.files]); return; }
    if (t.id === 'cf-over') { over = t.checked; render(); }
    if (t.id === 'cf-inactive') { inactive = t.checked; render(); }
  });
})();
