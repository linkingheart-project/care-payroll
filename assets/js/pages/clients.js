/* 수급자 목록: 표에서 바로 고친다 */
(() => {
  const LTC = window.LTC, { store, GRADES, COPAY } = LTC;
  const { app, esc, won, start, render, select, toast, empty, notices } = LTC.ui;
  const copays = Object.entries(COPAY).map(([k, v]) => [k, `${v.label} (재가 ${v.home}%, 시설 ${v.facility}%)`]);

  const row = (c, m) => `<tr data-id="${c.id}">
    <td class="w4" style="padding-left:0"><input type="text" data-f="name" data-key="n-${c.id}" aria-label="이름" value="${esc(c.name)}"></td>
    <td class="w3">${select(GRADES.map((g) => [g.id, g.label]), c.grade, { 'data-f': 'grade', 'data-key': 'g-' + c.id, 'aria-label': c.name + ' 등급' })}</td>
    <td class="w4">${select(copays, c.copay, { 'data-f': 'copay', 'data-key': 'c-' + c.id, 'aria-label': c.name + ' 본인부담 구분' })}</td>
    <td class="r">${won(m.rates.limit[c.grade])}</td>
    <td class="r"><button type="button" class="link del" data-del="${c.id}">삭제<span class="sr"> ${esc(c.name)}</span></button></td></tr>`;

  start(() => {
    const m = LTC.ui.month();
    const list = store.data.clients;
    app.innerHTML = `
      ${notices(m)}
      <div class="head"><div><h1>수급자</h1><p class="lead">등급은 수가와 월 한도액에, 본인부담 구분은 청구액에 쓰입니다.</p></div>
      <div class="actions"><button type="button" class="btn main" id="add">수급자 추가</button></div></div>
      ${list.length ? `<div class="scroll"><table>
        <thead><tr><th scope="col">이름</th><th scope="col">등급</th><th scope="col">본인부담 구분</th><th scope="col" class="r">${m.rates.year}년 월 한도액</th><th scope="col"><span class="sr">삭제</span></th></tr></thead>
        <tbody>${list.map((c) => row(c, m)).join('')}</tbody></table></div>
        <p class="hint" style="margin-top:14px">이름 대신 관리번호나 별칭을 써도 계산에는 차이가 없습니다.</p>` : empty('등록한 수급자가 없습니다. 이름이나 관리번호, 등급을 넣으세요.')}`;
  });

  app.addEventListener('click', (e) => {
    if (e.target.id === 'add') {
      const c = { id: store.id(), name: '', grade: '3', copay: 'general' };
      store.data.clients.push(c); store.save(); render();
      setTimeout(() => { const el = document.querySelector(`[data-key="n-${c.id}"]`); if (el) el.focus(); }, 30);
    }
    const del = e.target.closest('[data-del]');
    if (!del) return;
    const id = del.dataset.del;
    const c = store.data.clients.find((x) => x.id === id);
    const open = Object.values(store.data.months).filter((m) => !m.closed && (m.visits.some((v) => v.clientId === id) || m.stays.some((s) => s.clientId === id)));
    if (!confirm(`${c.name || '이 수급자'}를 삭제할까요?${open.length ? ` 마감하지 않은 ${open.length}개월의 실적도 함께 지웁니다.` : ''}`)) return;
    open.forEach((m) => { m.visits = m.visits.filter((v) => v.clientId !== id); m.stays = m.stays.filter((s) => s.clientId !== id); });
    store.data.clients = store.data.clients.filter((x) => x.id !== id);
    store.save(); render(); toast('수급자를 삭제했습니다.');
  });

  app.addEventListener('change', (e) => {
    const f = e.target.dataset.f;
    if (!f) return;
    const c = store.data.clients.find((x) => x.id === e.target.closest('[data-id]').dataset.id);
    c[f] = f === 'name' ? e.target.value.trim() : e.target.value;
    store.save(); render();
  });
})();
