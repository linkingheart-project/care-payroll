/* 수급자 목록: 표에서 바로 고친다 */
(() => {
  const LTC = window.LTC, { store, GRADES, COPAY } = LTC;
  const { app, bar, finder, esc, won, start, render, select, toast, empty, notices } = LTC.ui;
  const copays = Object.entries(COPAY).map(([k, v]) => [k, `${v.label} (재가 ${v.home}%, 시설 ${v.facility}%)`]);

  const gradeList = [['', '등급 확인 필요']].concat(GRADES.map((g) => [g.id, g.label]));
  const copayList = [['', '구분 확인 필요']].concat(copays);

  const row = (c, m) => `<tr data-id="${c.id}" data-name="${esc(c.name)}"><td class="w0">${LTC.ui.pickBox('clients', c.id, c.name)}</td>
    <td class="w4"><input type="text" data-f="name" data-key="n-${c.id}" aria-label="이름" value="${esc(c.name)}">${c.tail ? `<span class="sub">인정번호 끝 ${esc(c.tail)}</span>` : ''}</td>
    <td class="w3">${select(gradeList, c.grade, { class: c.grade ? null : 'need', 'data-f': 'grade', 'data-key': 'g-' + c.id, 'aria-label': c.name + ' 등급' })}</td>
    <td class="w4">${select(copayList, c.copay, { class: c.copay ? null : 'need', 'data-f': 'copay', 'data-key': 'c-' + c.id, 'aria-label': c.name + ' 본인부담 구분' })}</td>
    <td class="r">${m.rates.limit[c.grade] ? won(m.rates.limit[c.grade]) : '–'}</td>
    <td class="r"><button type="button" class="link del" data-del="${c.id}">삭제<span class="sr"> ${esc(c.name)}</span></button></td></tr>`;

  start(() => {
    const m = LTC.ui.month();
    const todo = (c) => !c.grade || !c.copay;
    const list = store.data.clients.slice().sort((a, b) => todo(b) - todo(a)); // 채울 것이 있는 사람을 위로
    const left = list.filter(todo).length;
    app.innerHTML = `
      ${bar('수급자 관리', '<button type="button" class="btn" id="many">여러 명 추가</button><button type="button" class="btn main" id="add">수급자 추가</button>')}${notices(m)}
      <div data-list><div class="head"><p class="lead">등급은 월 한도액에, 본인부담 구분은 청구액과 급여공제에 쓰입니다.${left ? ` <strong class="neg">${left}명의 등급이나 본인부담 구분이 비어 있습니다.</strong> ‘여러 명 추가’에 명단을 붙여 넣으면 한 번에 채울 수 있습니다.` : ''}</p><div class="actions">${list.length ? LTC.ui.pickDel('clients', '명') : ''}${list.length > 8 ? finder('clients') : ''}</div></div>
      ${list.length ? `<div class="scroll"><table>
        <thead><tr><th scope="col" class="w0">${LTC.ui.pickAll('clients', list.map((c) => c.id))}</th><th scope="col">이름</th><th scope="col">등급</th><th scope="col">본인부담 구분</th><th scope="col" class="r">${m.rates.year}년 월 한도액</th><th scope="col"><span class="sr">삭제</span></th></tr></thead>
        <tbody>${list.map((c) => row(c, m)).join('')}</tbody></table></div>
        <p class="hint" style="margin-top:14px">이름 대신 관리번호나 별칭을 써도 계산에는 차이가 없습니다.</p>` : empty('등록한 수급자가 없습니다. 이름이나 관리번호, 등급을 넣으세요. 엑셀 명단이 있으면 ‘여러 명 추가’로 한 번에 넣을 수 있습니다.')}</div>
      <dialog id="dlg" aria-labelledby="dlg-title"></dialog>`;
  });

  function openMany() {
    const rules = LTC.clientImport;
    const label = (list, v) => (list.find(([k]) => k === v) || ['', ''])[1];
    LTC.openImport(document.getElementById('dlg'), {
      title: '수급자 여러 명 추가', who: '수급자', rules,
      example: '이름\t등급\t본인부담 구분\n강보리\t3등급\t일반',
      blankName: '수급자 명단 양식.csv', filledName: '수급자 명단 (채운 양식).xlsx', filled: () => rules.filled(LTC.store.data.clients),
      defaults: (d) => `<div class="grid"><label class="f">본인부담 구분${select([['', '비워 두기']].concat(copays), d ? d.copay : '', { name: 'd-copay' })}</label></div>`,
      read: (form) => ({ copay: form ? form.elements.namedItem('d-copay').value : '' }),
      build: (info) => rules.build(Object.assign({ existing: store.data.clients }, info)),
      columns: [
        ['이름', (x) => `${esc(x.client.name)}${x.client.tail ? `<span class="sub">인정번호 끝 ${x.client.tail}</span>` : ''}`],
        ['등급', (x) => label(GRADES.map((g) => [g.id, g.label]), x.client.grade) || '–'],
        ['본인부담 구분', (x) => label(copays, x.client.copay) || '–'],
      ],
      commit: (add, fix) => {
        fix.forEach((x) => { store.data.clients = store.data.clients.map((c) => (c.id === x.old ? rules.merge(c, x) : c)); });
        store.data.clients = store.data.clients.concat(add.map((x) => rules.create(x, store.id)));
        store.save(); render();
        return [add.length && `수급자 ${add.length}명을 추가했습니다.`, fix.length && `${fix.length}명을 고쳤습니다.`].filter(Boolean).join(' ');
      },
    });
  }

  app.addEventListener('click', async (e) => {
    if (e.target.id === 'many') openMany();
    if (e.target.id === 'add') {
      const c = { id: store.id(), name: '', grade: '', copay: '' };
      store.data.clients.unshift(c); store.save(); render();
      setTimeout(() => { const el = document.querySelector(`[data-key="n-${c.id}"]`); if (el) el.focus(); }, 30);
    }
    if (e.target.dataset.pickDel === 'clients') {
      const ids = LTC.ui.picked('clients');
      const has = (m) => m.visits.some((v) => ids.includes(v.clientId)) || m.stays.some((s) => ids.includes(s.clientId));
      const open = Object.values(store.data.months).filter((m) => !m.closed && has(m));
      if (!await LTC.ui.ask(`수급자 ${ids.length}명을 삭제할까요?${open.length ? ` 마감하지 않은 ${open.length}개월의 실적도 함께 지웁니다.` : ''} 되돌릴 수 없습니다.`)) return;
      open.forEach((m) => { m.visits = m.visits.filter((v) => !ids.includes(v.clientId)); m.stays = m.stays.filter((s) => !ids.includes(s.clientId)); });
      store.data.clients = store.data.clients.filter((c) => !ids.includes(c.id));
      LTC.ui.clearPicks('clients'); store.save(); render(); toast(`수급자 ${ids.length}명을 삭제했습니다.`);
      return;
    }
    const del = e.target.closest('[data-del]');
    if (!del) return;
    const id = del.dataset.del;
    const c = store.data.clients.find((x) => x.id === id);
    const open = Object.values(store.data.months).filter((m) => !m.closed && (m.visits.some((v) => v.clientId === id) || m.stays.some((s) => s.clientId === id)));
    if (!await LTC.ui.ask(`${c.name || '이 수급자'}를 삭제할까요?${open.length ? ` 마감하지 않은 ${open.length}개월의 실적도 함께 지웁니다.` : ''}`)) return;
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
