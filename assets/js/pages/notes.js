/* 수급자 기록: 기초평가·상담일지·안내사항을 수급자별로 쓰고, 엑셀로 여러 건 올리고, 인쇄한다 */
(() => {
  const LTC = window.LTC, { store } = LTC, N = LTC.notes, F = LTC.clientFlow;
  const { app, bar, esc, start, render, toast, link, select, finder, empty } = LTC.ui;
  let sel = '', tab = 'assess', all = false;
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const recs = () => { if (!Array.isArray(store.data.notes)) store.data.notes = []; return store.data.notes; };
  const sn = (id) => (store.data.staff.find((s) => s.id === id) || {}).name || '';
  const mine = (cid) => recs().filter((r) => r.clientId === cid && N.TYPES[r.type].tab === tab).sort((a, b) => b.date.localeCompare(a.date));
  const full = (r) => { const T = N.TYPES[r.type]; return T.areas ? T.areas.map((a) => [a, (r.areas || {})[a] || '']).concat([['그 밖', r.text || '']]) : [['내용', r.text || '']].concat(r.type === 'consult' ? [['조치·급여반영', r.action || '']] : []); };

  start(() => {
    const clients = store.data.clients.filter((c) => all || !F.ended(c)).sort((a, b) => a.name.localeCompare(b.name, 'ko'));
    const head = bar('수급자 기록', '<button type="button" class="btn" id="nt-blank">빈 양식 받기</button><button type="button" class="btn" id="nt-filled">채운 양식 받기</button><button type="button" class="btn main" id="nt-up">기록 파일 올리기</button><input type="file" id="nt-file" accept=".xlsx,.xls,.csv" multiple hidden>');
    if (!clients.length) { app.innerHTML = `${head}${empty(`먼저 <a href="${link('clients')}">수급자</a>를 등록하세요.`)}<dialog id="dlg" aria-labelledby="dlg-title"></dialog>`; return; }
    if (!clients.some((c) => c.id === sel)) sel = clients[0].id;
    const cur = clients.find((c) => c.id === sel), list = mine(sel), types = Object.keys(N.TYPES).filter((k) => N.TYPES[k].tab === tab);
    app.innerHTML = `${head}
      <div class="cl2" data-list><section class="cl-list" aria-label="수급자 명단"><div class="cl-tools">${finder('notes', '이름 찾기')}<label class="check"><input type="checkbox" id="nt-all"${all ? ' checked' : ''}> 이용이 끝난 수급자 포함</label></div>
        <ul>${clients.map((c) => { const n = recs().filter((r) => r.clientId === c.id).length; return `<li data-name="${esc(c.name)}"${c.id === sel ? ' class="on"' : ''}><button type="button" class="cl-row" data-csel="${c.id}"${c.id === sel ? ' aria-current="true"' : ''}><span class="nm">${esc(c.name)}</span><span class="pill ${n ? 'ok' : 'gray'}">${n}건</span></button></li>`; }).join('')}</ul></section>
      <section class="cl-detail"><header class="cl-head"><div><h2>${esc(cur.name)}</h2><p class="sub">${[cur.grade && `${esc(cur.grade)}등급`, cur.no && esc(cur.no), F.ended(cur) && '이용 종결'].filter(Boolean).join(' · ') || '기본 정보 없음'}</p></div>
          <div class="actions"><button type="button" class="btn" id="nt-print"${list.length ? '' : ' disabled'}>이 기록 인쇄</button></div></header>
        <div class="chips" role="group" aria-label="기록 종류">${N.TABS.map(([k, label]) => `<button type="button" class="btn" data-tab="${k}" aria-pressed="${tab === k}">${label} (${recs().filter((r) => r.clientId === sel && N.TYPES[r.type].tab === k).length})</button>`).join('')}</div>
        <div class="actions nt-new">${types.map((k) => `<button type="button" class="btn" data-new="${k}">${esc(N.TYPES[k].label)} 새로 쓰기</button>`).join('')}</div>
        ${list.length ? `<div class="scroll"><table class="nt-t"><thead><tr><th scope="col">날짜</th><th scope="col">종류</th><th scope="col">결과·구분</th><th scope="col">작성자</th><th scope="col" class="l">내용</th><th scope="col"></th></tr></thead>
          <tbody>${list.map((r) => `<tr><td class="nw">${esc(r.date)}</td><td class="nw">${esc(N.TYPES[r.type].label)}</td><td>${esc(N.summaryOf(r))}${r.result === '고위험' || r.result === '치매진단' ? ' <span class="pill err">확인</span>' : ''}</td><td class="nw">${esc(sn(r.staffId)) || '–'}</td><td class="l nt-text">${esc((r.text || Object.values(r.areas || {}).join(' / ') || '').slice(0, 90))}</td><td class="nw"><button type="button" class="link" data-edit="${r.id}">고치기</button></td></tr>`).join('')}</tbody></table></div>`
        : empty('아직 적은 기록이 없습니다. 위 단추로 새로 쓰거나, 엑셀 파일로 여러 건을 한꺼번에 올리세요.')}
        <p class="hint">${tab === 'assess' ? '낙상위험도·욕창위험도·인지기능은 반기에 한 번, 욕구사정은 한 해에 한 번 적습니다.' : tab === 'consult' ? '상담일지는 수급자마다 한 달에 한 번 이상 적습니다. 적으면 수급자 전 과정의 방문상담 날짜도 함께 맞춥니다.' : '안전관리 자료는 이용을 시작할 때, 직원인권 보호지침은 한 해에 한 번 안내합니다.'} 전체 수급자를 한눈에 보려면 <a href="${link('board')}">통합 현황</a>을 여세요.</p>
      </section></div>
      <section class="print-only nt-print"><h1>${esc(cur.name)} ${esc(N.TABS.find(([k]) => k === tab)[1])}</h1><p>${[cur.no, cur.grade && `${cur.grade}등급`].filter(Boolean).map(esc).join(' · ')}</p>
        ${list.slice().reverse().map((r) => `<article><h2>${esc(r.date)} ${esc(N.TYPES[r.type].label)} <small>${esc(N.summaryOf(r))} · 작성 ${esc(sn(r.staffId)) || '–'}${r.to ? ` · 대상 ${esc(r.to)}` : ''}</small></h2><table><tbody>${full(r).filter(([, v]) => v).map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table></article>`).join('')}</section>
      <dialog id="dlg" aria-labelledby="dlg-title"></dialog>`;
  });

  function open(type, id) {
    const old = recs().find((r) => r.id === id), T = N.TYPES[old ? old.type : type], ty = old ? old.type : type, dlg = document.getElementById('dlg');
    const r = old || { date: today(), staffId: '', kind: (T.kinds || [])[0], method: (T.methods || [])[0] };
    const people = [['', '고르기']].concat(store.data.staff.filter((s) => !s.leave || s.id === r.staffId).sort((a, b) => a.name.localeCompare(b.name, 'ko')).map((s) => [s.id, s.name]));
    dlg.classList.toggle('big', !!T.areas);
    dlg.innerHTML = `<form method="dialog" novalidate><div class="body"><h2 id="dlg-title">${esc(T.label)} ${old ? '고치기' : '새로 쓰기'}</h2>
      <div class="grid2"><label class="f">${ty === 'guide' ? '제공한 날' : ty === 'consult' ? '상담한 날' : '평가한 날'}<input type="date" name="date" value="${esc(r.date)}" max="${today()}"></label><label class="f">${ty === 'guide' ? '제공한 직원' : '작성자'}${select(people, r.staffId || '', { name: 'staffId' })}</label></div>
      ${T.kinds ? `<div class="grid2" style="margin-top:14px"><label class="f">구분${select(T.kinds.map((k) => [k, k]), r.kind, { name: 'kind' })}</label>${T.methods ? `<label class="f">방법${select(T.methods.map((k) => [k, k]), r.method, { name: 'method' })}</label>` : `<label class="f">받은 사람<input type="text" name="to" value="${esc(r.to || '')}" placeholder="예: 보호자(자녀)"></label>`}</div>` : ''}
      ${T.methods ? `<label class="f" style="margin-top:14px">상담 대상<input type="text" name="to" value="${esc(r.to || '')}" placeholder="예: 수급자, 보호자(자녀)"></label>` : ''}
      ${T.score ? `<div class="grid2" style="margin-top:14px"><label class="f">점수 (${T.score[0]}~${T.score[1]}점)<input type="number" name="score" min="${T.score[0]}" max="${T.score[1]}" value="${r.score === undefined ? '' : r.score}"></label>${T.results ? `<label class="f">결과${select(T.results.map((k) => [k, k]), r.result || T.results[0], { name: 'result' })}</label>` : `<p class="f">판정<output id="nt-judge" class="nt-judge">${r.score === undefined ? '점수를 넣으면 나옵니다' : esc(T.judge(r.score))}</output><span class="hint">${esc(T.hint)}</span></p>`}</div>` : ''}
      ${T.areas ? `<div class="nt-areas">${T.areas.map((a, i) => `<label class="f">${i + 1}. ${esc(a)}<textarea name="area${i}" rows="2">${esc((r.areas || {})[a] || '')}</textarea></label>`).join('')}</div>` : ''}
      <label class="f" style="margin-top:14px">${T.areas ? '그 밖에 적을 것' : ty === 'guide' ? '메모' : ty === 'consult' ? '상담 내용' : '특이사항'}<textarea name="text" rows="${ty === 'consult' ? 5 : 2}">${esc(r.text || '')}</textarea></label>
      ${T.methods ? `<label class="f" style="margin-top:14px">조치·급여반영<textarea name="action" rows="2" placeholder="급여제공계획 변경 등 반영한 내용">${esc(r.action || '')}</textarea></label>` : ''}</div>
      <div class="foot">${old ? '<button type="button" class="btn danger" id="nt-del">기록 지우기</button>' : ''}<button type="button" class="btn" id="nt-cancel">취소</button><button type="submit" class="btn main">저장</button></div></form>`;
    const form = dlg.querySelector('form'), f = (n) => form.elements.namedItem(n);
    form.addEventListener('input', (e) => { const j = form.querySelector('#nt-judge'); if (e.target.name === 'score' && j) j.textContent = e.target.value === '' ? '점수를 넣으면 나옵니다' : T.judge(Number(e.target.value)); });
    form.addEventListener('click', async (e) => {
      if (e.target.id === 'nt-cancel') dlg.close();
      if (e.target.id === 'nt-del') { dlg.close(); if (!(await LTC.ui.ask(`${old.date} ${T.label} 기록을 지울까요? 되돌릴 수 없습니다.`))) return; store.data.notes = recs().filter((x) => x.id !== old.id); store.save(); render(); toast('기록을 지웠습니다.'); }
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const date = f('date').value;
      if (!date) { toast('날짜를 넣어 주세요.'); return; }
      if (T.score && !T.results && f('score').value === '') { toast('점수를 넣어 주세요.'); return; }
      const areas = {}; (T.areas || []).forEach((a, i) => { areas[a] = f(`area${i}`).value; });
      const got = N.put(recs(), { id: old ? old.id : '', clientId: sel, type: ty, date, staffId: f('staffId').value, kind: f('kind') ? f('kind').value : '', method: f('method') ? f('method').value : '', to: f('to') ? f('to').value : '', score: f('score') ? f('score').value : '', result: f('result') ? f('result').value : '', text: f('text').value, action: f('action') ? f('action').value : '', areas }, store.id);
      if (!got) { toast('저장하지 못했습니다. 날짜를 확인해 주세요.'); return; }
      store.data.notes = got.list; N.touchFlow(store.data.clients.find((c) => c.id === sel), got.rec);
      store.save(); dlg.close(); render(); toast('저장했습니다.');
    });
    dlg.showModal();
  }

  async function upload(files) {
    let add = 0, same = 0, bad = 0; const unknown = [], fail = [];
    const before = JSON.stringify(store.data);
    for (const file of files) {
      try {
        const sheets = await LTC.sheet.readSheets(await file.arrayBuffer());
        const r = N.merge(recs(), (sheets[0] || { rows: [] }).rows, store.data.clients, store.data.staff, store.id);
        if (r.noHead) { fail.push(file.name); continue; }
        store.data.notes = r.list; add += r.add; same += r.same; bad += r.bad; r.unknown.forEach((n) => { if (!unknown.includes(n)) unknown.push(n); });
      } catch (e) { fail.push(file.name); }
    }
    if (add && store.save() === false) { store.replaceAll(JSON.parse(before)); toast('저장하지 못했습니다.'); render(); return; }
    render();
    toast([`${add}건을 넣었습니다`, same && `이미 있는 ${same}건은 넣지 않았습니다`, bad && `종류나 날짜를 알 수 없는 ${bad}줄은 건너뛰었습니다`, unknown.length && `찾지 못한 수급자 ${unknown.length}명 (${unknown.slice(0, 3).join(', ')}${unknown.length > 3 ? ' 외' : ''})`, fail.length && `읽지 못한 파일 ${fail.length}개 (첫 줄에 '수급자명'과 '종류'가 있어야 합니다)`].filter(Boolean).join(' · ') + '.');
  }

  app.addEventListener('click', (e) => {
    const b = e.target.closest('[data-csel],[data-tab],[data-new],[data-edit],#nt-blank,#nt-filled,#nt-up,#nt-print');
    if (!b) return;
    if (b.dataset.csel) { sel = b.dataset.csel; render(); }
    else if (b.dataset.tab) { tab = b.dataset.tab; render(); }
    else if (b.dataset.new) open(b.dataset.new);
    else if (b.dataset.edit) open('', b.dataset.edit);
    else if (b.id === 'nt-blank') LTC.ui.download('수급자기록_빈양식.xlsx', LTC.sheet.writeXlsx(N.template(), '수급자 기록'));
    else if (b.id === 'nt-filled') LTC.ui.download(`수급자기록_${today()}.xlsx`, LTC.sheet.writeXlsx(N.rowsOf(recs(), store.data.clients, store.data.staff), '수급자 기록'));
    else if (b.id === 'nt-up') document.getElementById('nt-file').click();
    else if (b.id === 'nt-print') window.print();
  });
  app.addEventListener('change', (e) => {
    if (e.target.id === 'nt-all') { all = e.target.checked; render(); }
    if (e.target.id === 'nt-file') { const files = Array.from(e.target.files || []); e.target.value = ''; if (files.length) upload(files); }
  });
})();
