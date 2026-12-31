/* 수급자 기록: 기초평가·상담일지·안내사항을 수급자별로 쓰고, 엑셀로 여러 건 올리고, 인쇄한다 */
(() => {
  const LTC = window.LTC, { store } = LTC, N = LTC.notes, F = LTC.clientFlow;
  const { app, bar, esc, start, render, toast, link, select, finder, empty } = LTC.ui;
  const STAFF = document.body.dataset.page === 'snotes', WHO = STAFF ? 'staff' : 'client', KEY = STAFF ? 'snotes' : 'notes', TABS = STAFF ? N.STAFF_TABS : N.TABS, NOUN = STAFF ? '직원' : '수급자';
  const gone = (p) => (STAFF ? !!p.leave : F.ended(p)), pool = () => (STAFF ? store.data.staff : store.data.clients);
  let sel = '', tab = TABS[0][0], all = false;
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const recs = () => { if (!Array.isArray(store.data[KEY])) store.data[KEY] = []; return store.data[KEY]; };
  const sn = (id) => (store.data.staff.find((s) => s.id === id) || {}).name || '';
  const mine = (cid) => recs().filter((r) => r.clientId === cid && N.TYPES[r.type].tab === tab).sort((a, b) => b.date.localeCompare(a.date));
  const full = (r) => { const T = N.TYPES[r.type]; return T.areas ? T.areas.map((a) => [a, (r.areas || {})[a] || '']).concat([['그 밖', r.text || '']]) : (T.to ? [[T.to, r.to || '']] : []).concat(N.fieldRows(r, store.data.staff).map((x) => x.slice(0, 2)), [[T.textLabel || '내용', r.text || '']], T.action ? [[T.action, r.action || '']] : []); };

  start(() => {
    const clients = pool().filter((c) => all || !gone(c)).sort((a, b) => a.name.localeCompare(b.name, 'ko'));
    const head = bar(`${NOUN} 기록`, (STAFF ? '<button type="button" class="btn" id="nt-cert">수료증·이수증 올리기</button><input type="file" id="nt-certfile" data-zip="own" accept=".pdf,.zip,image/*,.xlsx,.xls,.csv" multiple hidden><button type="button" class="btn" id="nt-many">교육 일괄 작성</button>' : '') + '<button type="button" class="btn" id="nt-blank">빈 양식 받기</button><button type="button" class="btn" id="nt-filled">채운 양식 받기</button><button type="button" class="btn main" id="nt-up">기록 파일 올리기</button><input type="file" id="nt-file" accept=".xlsx,.xls,.csv,.zip" multiple hidden>');
    if (!clients.length) { app.innerHTML = `${head}${empty(`먼저 <a href="${link(STAFF ? 'staff' : 'clients')}">${NOUN}</a>을 등록하세요.`)}<dialog id="dlg" aria-labelledby="dlg-title"></dialog>`; return; }
    if (!clients.some((c) => c.id === sel)) sel = clients[0].id;
    const cur = clients.find((c) => c.id === sel), list = mine(sel), types = Object.keys(N.TYPES).filter((k) => N.TYPES[k].tab === tab);
    app.innerHTML = `${head}
      <div class="cl2" data-list><section class="cl-list" aria-label="${NOUN} 명단"><div class="cl-tools">${finder(KEY, '이름 찾기')}<label class="check"><input type="checkbox" id="nt-all"${all ? ' checked' : ''}> ${STAFF ? '퇴사한 직원 포함' : '이용이 끝난 수급자 포함'}</label></div>
        <ul>${clients.map((c) => { const n = recs().filter((r) => r.clientId === c.id).length; return `<li data-name="${esc(c.name)}"${c.id === sel ? ' class="on"' : ''}><button type="button" class="cl-row" data-csel="${c.id}"${c.id === sel ? ' aria-current="true"' : ''}><span class="nm">${esc(c.name)}</span><span class="pill ${n ? 'ok' : 'gray'}">${n}건</span></button></li>`; }).join('')}</ul></section>
      <section class="cl-detail"><header class="cl-head"><div><h2>${esc(cur.name)}</h2><p class="sub">${(STAFF ? [esc((LTC.JOBS.find((j) => j.id === cur.job) || {}).label || ''), cur.join && `입사 ${esc(cur.join)}`, cur.leave && `${esc(cur.leave)} 퇴사`] : [cur.grade && `${esc(cur.grade)}등급`, cur.no && esc(cur.no), F.ended(cur) && '이용 종결']).filter(Boolean).join(' · ') || '기본 정보 없음'}</p></div>
          <div class="actions"><button type="button" class="btn" id="nt-print"${list.length ? '' : ' disabled'}>이 기록 인쇄</button></div></header>
        <div class="chips" role="group" aria-label="기록 종류">${TABS.map(([k, label]) => `<button type="button" class="btn" data-tab="${k}" aria-pressed="${tab === k}">${label} (${recs().filter((r) => r.clientId === sel && N.TYPES[r.type].tab === k).length})</button>`).join('')}</div>
        ${LTC.notesUI.card(cur, WHO, [tab], true)}
        <p class="hint">${STAFF ? { cert: '자격증 이름, 번호, 발급일을 적어 둡니다.', edu: '법정 교육 12과목과 평가 매뉴얼의 교육(운영규정, 급여제공지침, 신규직원 교육, 인지프로그램)을 적습니다. 수료증과 보수교육 이수증은 ‘수료증·이수증 올리기’로 한꺼번에 넣고, 공단의 ‘요양보호사 보수교육 대상자 명단’ 엑셀은 ‘기록 파일 올리기’에 넣으면 이수한 사람이 보수교육으로 들어갑니다. 여러 직원이 함께 받았으면 ‘교육 일괄 작성’을 쓰세요.', health: '건강검진은 한 해에 한 번, 입사 전 건강검진은 입사할 때 적습니다.', talk: '직원 상담은 한 해에 한 번 이상, 고충은 접수한 날과 처리 결과를 적습니다.' }[tab] : tab === 'assess' ? '낙상위험도·욕창위험도·인지기능은 반기에 한 번, 욕구사정은 한 해에 한 번 적습니다.' : tab === 'consult' ? '상담일지는 수급자마다 한 달에 한 번 이상 적습니다. 적으면 수급자 전 과정의 방문상담 날짜도 함께 맞춥니다.' : tab === 'due' ? '본인부담금이 밀린 수급자에게 연락하거나 조정한 날과 내용을 적습니다.' : tab === 'duty' ? '사회복지사가 수급자 가정을 방문해 급여 제공을 확인한 날마다 적습니다.' : '안전관리 자료는 이용을 시작할 때, 직원인권 보호지침은 한 해에 한 번 안내합니다.'} 전체 수급자를 한눈에 보려면 <a href="${link('board')}">통합 현황</a>을 여세요.</p>
      </section></div>
      <section class="print-only nt-print"><h1>${esc(cur.name)} ${esc(TABS.find(([k]) => k === tab)[1])}</h1><p>${(STAFF ? [(LTC.JOBS.find((j) => j.id === cur.job) || {}).label, cur.join && `입사 ${cur.join}`] : [cur.no, cur.grade && `${cur.grade}등급`]).filter(Boolean).map(esc).join(' · ')}</p>
        ${list.slice().reverse().map((r) => `<article><h2>${esc(r.date)} ${esc(N.TYPES[r.type].label)} <small>${esc(N.summaryOf(r))} · 작성 ${esc(sn(r.staffId)) || '–'}</small></h2><table><tbody>${full(r).filter(([, v]) => v).map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table></article>`).join('')}</section>
      <dialog id="dlg" aria-labelledby="dlg-title"></dialog>`;
  });

  // 여러 직원이 함께 받은 교육을 한 번에 적는다
  function openMany() {
    const T = N.TYPES.edu, dlg = document.getElementById('dlg'), list = store.data.staff.filter((s) => !s.leave).sort((a, b) => a.name.localeCompare(b.name, 'ko'));
    dlg.classList.add('big');
    dlg.innerHTML = `<form method="dialog" class="win" novalidate><div class="body"><h2 id="dlg-title">교육 일괄 작성</h2>
      <div class="grid2"><label class="f">교육한 날<input type="date" name="date" value="${today()}" max="${today()}"></label><label class="f">구분${select(T.kinds.map((k) => [k, k]), T.kinds[0], { name: 'kind' })}</label><label class="f">교육 시간·기관<input type="text" name="to" placeholder="예: 2시간, 자체 교육"></label><label class="f">작성자${select([['', '고르기']].concat(list.map((s) => [s.id, s.name])), '', { name: 'staffId' })}</label></div>
      <label class="f" style="margin-top:14px">교육 내용<textarea name="text" rows="3"></textarea></label>
      <fieldset class="rt-row"><legend>받은 직원</legend><label class="check"><input type="checkbox" id="nt-every"> 모두 고르기</label><div class="nt-people">${list.map((s) => `<label class="check"><input type="checkbox" name="who" value="${s.id}"> ${esc(s.name)}</label>`).join('')}</div></fieldset></div>
      <div class="foot"><button type="button" class="btn" id="nt-cancel">닫기</button><button type="submit" class="btn main">저장</button></div></form>`;
    const form = dlg.querySelector('form'), f = (n) => form.elements.namedItem(n);
    form.addEventListener('click', (e) => { if (e.target.id === 'nt-cancel') dlg.close(); });
    form.addEventListener('change', (e) => { if (e.target.id === 'nt-every') form.querySelectorAll('[name=who]').forEach((x) => { x.checked = e.target.checked; }); });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const ids = Array.from(form.querySelectorAll('[name=who]:checked')).map((x) => x.value), date = f('date').value, kind = f('kind').value;
      if (!date || !ids.length) { toast('날짜와 받은 직원을 골라 주세요.'); return; }
      let n = 0;
      ids.forEach((id) => { if (recs().some((r) => r.clientId === id && r.type === 'edu' && r.kind === kind && r.date === date)) return;
        const got = N.put(recs(), { clientId: id, type: 'edu', date, kind, to: f('to').value, text: f('text').value, staffId: f('staffId').value }, store.id);
        if (got) { store.data[KEY] = got.list; N.touchFlow(store.data.staff.find((s) => s.id === id), got.rec); n += 1; } });
      store.save(); dlg.close(); tab = 'edu'; render(); toast(`${n}명의 교육 기록을 넣었습니다.${ids.length - n ? ` 이미 있는 ${ids.length - n}명은 넣지 않았습니다.` : ''}`);
    });
    dlg.showModal();
  }
  // 수료증·교육일지·기록 파일 올리기는 교육 화면과 같이 쓴다 (note-up.js)
  const { upload, take } = LTC.noteUp(WHO, () => { tab = 'edu'; });

  app.addEventListener('click', (e) => {
    if (LTC.notesUI.click(e)) return;
    const b = e.target.closest('[data-csel],[data-tab],#nt-cert,#nt-many,#nt-blank,#nt-filled,#nt-up,#nt-print');
    if (!b) return;
    if (b.dataset.csel) { sel = b.dataset.csel; render(); }
    else if (b.dataset.tab) { tab = b.dataset.tab; render(); }
    else if (b.id === 'nt-blank') LTC.ui.download(`${NOUN}기록_빈양식.xlsx`, LTC.sheet.writeXlsx(N.template(WHO), `${NOUN} 기록`));
    else if (b.id === 'nt-filled') LTC.ui.download(`${NOUN}기록_${today()}.xlsx`, LTC.sheet.writeXlsx(N.rowsOf(recs(), store.data.clients, store.data.staff, WHO), `${NOUN} 기록`));
    else if (b.id === 'nt-many') openMany();
    else if (b.id === 'nt-cert') document.getElementById('nt-certfile').click();
    else if (b.id === 'nt-up') document.getElementById('nt-file').click();
    else if (b.id === 'nt-print') window.print();
  });
  app.addEventListener('change', (e) => {
    if (e.target.id === 'nt-all') { all = e.target.checked; render(); }
    if (e.target.id === 'nt-certfile') { const files = Array.from(e.target.files || []); e.target.value = ''; if (files.length) take(files); }
    if (e.target.id === 'nt-file') { const files = Array.from(e.target.files || []); e.target.value = ''; if (files.length) upload(files); }
  });
})();
