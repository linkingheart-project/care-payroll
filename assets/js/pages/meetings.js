/* 회의록: 사례관리 회의, 직원 회의, 운영위원회. 쓰고, 한 건씩 인쇄하고, 엑셀로 받는다 */
(() => {
  const LTC = window.LTC, { store } = LTC, M = LTC.meet;
  const { app, bar, esc, start, render, toast, select, empty, kpis } = LTC.ui;
  let kind = 'all';
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const list = () => { if (!Array.isArray(store.data.meetings)) store.data.meetings = []; return store.data.meetings; };
  const sn = (id) => (store.data.staff.find((s) => s.id === id) || {}).name || '', cn = (id) => (store.data.clients.find((c) => c.id === id) || {}).name || '';
  const year = () => LTC.ui.ym.slice(0, 4);

  start(() => {
    const y = year(), mine = list().filter((m) => m.date.slice(0, 4) === y && (kind === 'all' || m.kind === kind)).sort((a, b) => b.date.localeCompare(a.date)), sum = M.summary(list(), y);
    app.innerHTML = `${bar('회의록', '<button type="button" class="btn" id="mt-xlsx">엑셀로 받기</button>' + M.KINDS.map(([k, label]) => `<button type="button" class="btn${k === 'case' ? ' main' : ''}" data-new="${k}">${label} 쓰기</button>`).join(''))}
      ${kpis([['사례관리 회의', `상반기 ${sum.case[0]}건 · 하반기 ${sum.case[1]}건`, '반기마다 한 번 이상'], ['직원 회의', `${sum.staff}건`, `${y}년`], ['운영위원회', `${sum.board}건`, '분기마다 한 번 이상']])}
      <div class="chips" role="group" aria-label="회의 종류">${[['all', '전체']].concat(M.KINDS).map(([k, label]) => `<button type="button" class="btn" data-kind="${k}" aria-pressed="${kind === k}">${label}</button>`).join('')}</div>
      ${mine.length ? `<div class="scroll"><table><thead><tr><th scope="col">날짜</th><th scope="col">종류</th><th scope="col">대상 수급자</th><th scope="col" class="l">안건</th><th scope="col">참석</th><th scope="col">작성자</th><th scope="col"></th></tr></thead>
        <tbody>${mine.map((m) => `<tr><td class="nw">${esc(m.date)}</td><td class="nw">${esc(M.label(m.kind))}</td><td>${esc(cn(m.clientId)) || '–'}</td><td class="l">${esc(m.topic || '').slice(0, 60)}</td><td class="nw">${m.staffIds.length + (m.others ? m.others.split(',').filter((x) => x.trim()).length : 0)}명</td><td class="nw">${esc(sn(m.by)) || '–'}</td><td class="nw"><button type="button" class="link" data-edit="${m.id}">고치기</button> · <button type="button" class="link" data-print="${m.id}">인쇄</button></td></tr>`).join('')}</tbody></table></div>`
      : empty(`${y}년에 적은 회의록이 없습니다. 위 단추로 새로 쓰세요.`)}
      <p class="hint">위쪽 달 고르기의 연도에 맞춰 보여 줍니다. 사례관리 회의는 대상 수급자를 골라 적습니다.</p>
      <dialog id="dlg" class="big" aria-labelledby="dlg-title"></dialog>`;
  });

  function open(k, id) {
    const old = list().find((m) => m.id === id), m = old || { kind: k, date: today(), staffIds: [], by: '' }, isCase = m.kind === 'case', dlg = document.getElementById('dlg');
    const staff = store.data.staff.filter((s) => !s.leave || m.staffIds.includes(s.id)).sort((a, b) => a.name.localeCompare(b.name, 'ko'));
    const clients = [['', '고르기']].concat(store.data.clients.slice().sort((a, b) => a.name.localeCompare(b.name, 'ko')).map((c) => [c.id, c.name]));
    const ta = (name, label, rows) => `<label class="f" style="margin-top:14px">${label}<textarea name="${name}" rows="${rows || 3}">${esc(m[name] || '')}</textarea></label>`;
    dlg.innerHTML = `<form method="dialog" novalidate><div class="body"><h2 id="dlg-title">${esc(M.label(m.kind))} ${old ? '고치기' : '쓰기'}</h2>
      <div class="grid2"><label class="f">회의한 날<input type="date" name="date" value="${esc(m.date)}"></label><label class="f">시각·장소<input type="text" name="place" value="${esc(m.place || '')}" placeholder="예: 14:00 사무실"></label>
        ${isCase ? `<label class="f">대상 수급자${select(clients, m.clientId || '', { name: 'clientId' })}</label>` : ''}<label class="f">작성자${select([['', '고르기']].concat(staff.map((s) => [s.id, s.name])), m.by || '', { name: 'by' })}</label></div>
      <fieldset class="rt-row"><legend>참석한 직원</legend><div class="nt-people">${staff.map((s) => `<label class="check"><input type="checkbox" name="who" value="${s.id}"${m.staffIds.includes(s.id) ? ' checked' : ''}> ${esc(s.name)}</label>`).join('')}</div>
        <label class="f" style="margin-top:10px">그 밖의 참석자 (쉼표로 나눔)<input type="text" name="others" value="${esc(m.others || '')}" placeholder="예: 보호자 대표, 지역 위원"></label></fieldset>
      ${ta('topic', isCase ? '선정 사유 (문제점)' : '안건', 2)}${ta('text', '회의 내용', 5)}${ta('plan', isCase ? '사례관리 계획' : '결정한 것', 3)}${isCase ? ta('apply', '급여제공 반영', 2) + ta('review', '회의 평가', 2) : ''}</div>
      <div class="foot">${old ? '<button type="button" class="btn danger" id="mt-del">회의록 지우기</button>' : ''}<button type="button" class="btn" id="mt-cancel">취소</button><button type="submit" class="btn main">저장</button></div></form>`;
    const form = dlg.querySelector('form'), f = (n) => form.elements.namedItem(n);
    form.addEventListener('click', async (e) => {
      if (e.target.id === 'mt-cancel') dlg.close();
      if (e.target.id === 'mt-del') { dlg.close(); if (!(await LTC.ui.ask(`${old.date} ${M.label(old.kind)} 회의록을 지울까요? 되돌릴 수 없습니다.`))) return; store.data.meetings = list().filter((x) => x.id !== old.id); store.save(); render(); toast('회의록을 지웠습니다.'); }
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const rec = M.clean({ id: old ? old.id : store.id(), kind: m.kind, date: f('date').value, place: f('place').value, clientId: f('clientId') ? f('clientId').value : '', by: f('by').value, staffIds: Array.from(form.querySelectorAll('[name=who]:checked')).map((x) => x.value), others: f('others').value, topic: f('topic').value, text: f('text').value, plan: f('plan').value, apply: f('apply') ? f('apply').value : '', review: f('review') ? f('review').value : '' });
      if (!rec) { toast('회의한 날을 넣어 주세요.'); return; }
      if (isCase && !rec.clientId) { toast('대상 수급자를 골라 주세요.'); return; }
      store.data.meetings = list().filter((x) => x.id !== rec.id).concat(rec); store.save(); dlg.close(); render(); toast('저장했습니다.');
    });
    LTC.notes.star(dlg.querySelector('form'), LTC.notes.REQ[isCase ? 'caseMeet' : 'meet']);
    dlg.showModal();
  }

  function print(id) {
    const m = list().find((x) => x.id === id); if (!m) return;
    const org = (store.data.org || {}).name || '', row = (k, v) => (v ? `<tr><th scope="row">${k}</th><td>${esc(v)}</td></tr>` : ''), isCase = m.kind === 'case';
    const people = m.staffIds.map(sn).filter(Boolean).concat((m.others || '').split(',').map((x) => x.trim()).filter(Boolean)), old = document.getElementById('mt-paper');
    if (old) old.remove();
    app.insertAdjacentHTML('beforeend', `<section id="mt-paper" class="print-only"><h1>${esc(M.label(m.kind))} 회의록</h1><p>${esc(org)}</p>
      <table><tbody>${row('회의한 날', [m.date, m.place].filter(Boolean).join(' · '))}${row('대상 수급자', cn(m.clientId))}${row('작성자', sn(m.by))}${row(isCase ? '선정 사유 (문제점)' : '안건', m.topic)}${row('회의 내용', m.text)}${row(isCase ? '사례관리 계획' : '결정한 것', m.plan)}${row('급여제공 반영', m.apply)}${row('회의 평가', m.review)}</tbody></table>
      <h2>참석자 확인</h2><table class="mt-sign"><thead><tr><th scope="col">이름</th><th scope="col">서명</th><th scope="col">이름</th><th scope="col">서명</th></tr></thead><tbody>${Array.from({ length: Math.max(1, Math.ceil(people.length / 2)) }, (_, i) => `<tr><td>${esc(people[i * 2] || '')}</td><td></td><td>${esc(people[i * 2 + 1] || '')}</td><td></td></tr>`).join('')}</tbody></table></section>`);
    document.body.classList.add('mt-printing');
    window.addEventListener('afterprint', () => document.body.classList.remove('mt-printing'), { once: true });
    setTimeout(() => window.print(), 50);
  }

  app.addEventListener('click', (e) => {
    const b = e.target.closest('[data-new],[data-kind],[data-edit],[data-print],#mt-xlsx');
    if (!b) return;
    if (b.dataset.new) open(b.dataset.new);
    else if (b.dataset.kind) { kind = b.dataset.kind; render(); }
    else if (b.dataset.edit) open('', b.dataset.edit);
    else if (b.dataset.print) print(b.dataset.print);
    else LTC.ui.download(`회의록_${year()}.xlsx`, LTC.sheet.writeXlsx(M.rowsOf(list().filter((m) => m.date.slice(0, 4) === year()), store.data.clients, store.data.staff), '회의록'));
  });
})();
