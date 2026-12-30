/* 상담·접수: 이용 문의가 들어온 때부터 적어 두고, 계약이 되면 그대로 수급자로 등록한다 */
(() => {
  const LTC = window.LTC, { store } = LTC;
  const { app, bar, esc, start, render, toast, select, empty, kpis } = LTC.ui;
  const STATES = [['talk', '상담 중', 'warn'], ['plan', '계약 예정', 'warn'], ['in', '이용 시작', 'ok'], ['out', '이용 안 함', 'gray']];
  const WANTS = ['방문요양', '방문목욕', '방문요양 + 방문목욕', '복지용구', '아직 모름'], ROUTES = ['', '지인 소개', '공단 안내', '병원·주민센터', '인터넷 검색', '현수막·전단', '그 밖'];
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const list = () => { if (!Array.isArray(store.data.intakes)) store.data.intakes = []; return store.data.intakes; };
  const sn = (id) => (store.data.staff.find((s) => s.id === id) || {}).name || '', st = (k) => STATES.find((s) => s[0] === k) || STATES[0];
  const tel = (v) => { const d = String(v || '').replace(/\D/g, ''); return d.length === 11 ? `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}` : d.length === 10 ? `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}` : String(v || '').trim(); };
  let only = 'open';
  start(() => {
    const y = LTC.ui.ym.slice(0, 4), all = list(), mine = all.filter((r) => (only === 'all' ? r.date.slice(0, 4) === y : only === 'open' ? r.state === 'talk' || r.state === 'plan' : r.state === only && r.date.slice(0, 4) === y)).sort((a, b) => b.date.localeCompare(a.date));
    const yr = all.filter((r) => r.date.slice(0, 4) === y), n = (k) => yr.filter((r) => r.state === k).length;
    app.innerHTML = `${bar('상담·접수', '<button type="button" class="btn main" id="in-new">상담 쓰기</button>')}
      ${kpis([['진행 중', `${all.filter((r) => r.state === 'talk' || r.state === 'plan').length}건`, '상담 중 · 계약 예정', ''], [`${y}년 상담`, `${yr.length}건`, '', ''], ['이용 시작', `${n('in')}건`, yr.length ? `${Math.round(n('in') / yr.length * 100)}%` : '', 'teal'], ['이용 안 함', `${n('out')}건`, '', '']])}
      <div class="chips" role="group" aria-label="골라 보기">${[['open', '진행 중'], ['all', `${y}년 전체`]].concat(STATES.map(([k, l]) => [k, l])).map(([k, l]) => `<button type="button" class="btn small" data-only="${k}" aria-pressed="${only === k}">${l}</button>`).join('')}</div>
      ${mine.length ? `<div class="scroll"><table data-sort-keep><thead><tr><th scope="col">상담한 날</th><th scope="col">어르신</th><th scope="col">등급</th><th scope="col">원하는 급여</th><th scope="col">상담 대상 (관계)</th><th scope="col">연락처</th><th scope="col">상담자</th><th scope="col">상태</th><th scope="col"><span class="sr">처리</span></th></tr></thead>
        <tbody>${mine.map((r) => `<tr><td class="nw">${r.date}</td><th scope="row">${esc(r.name)}</th><td>${esc((LTC.GRADES.find((g) => g.id === r.grade) || {}).label || '–')}</td><td>${esc(r.want || '–')}</td><td>${esc(r.guardian || '–')}${r.guardianRel ? ` (${esc(r.guardianRel)})` : ''}</td><td class="nw">${esc(r.guardianTel || '–')}</td><td>${esc(sn(r.staffId) || '–')}</td><td><span class="pill ${st(r.state)[2]}">${st(r.state)[1]}</span></td>
          <td class="r nw"><button type="button" class="link" data-edit="${r.id}">보기·고치기</button>${r.clientId ? '' : ` <button type="button" class="link" data-reg="${r.id}">수급자로 등록</button>`}</td></tr>`).join('')}</tbody></table></div>`
        : empty(only === 'open' ? '진행 중인 상담이 없습니다.' : '해당하는 상담이 없습니다.', '이용 문의가 오면 ‘상담 쓰기’로 적어 두세요. 계약이 되면 ‘수급자로 등록’을 눌러 그대로 수급자 관리로 넘깁니다.')}
      <p class="hint">수급자로 등록하면 이름·등급·보호자 정보와 상담한 날이 수급자 관리에 들어가고, 상태가 ‘이용 시작’으로 바뀝니다.</p>
      <dialog id="dlg" aria-labelledby="dlg-title"></dialog>`;
  });
  function open(id) {
    const old = list().find((r) => r.id === id), r = old || { date: today(), state: 'talk', want: WANTS[0] }, dlg = document.getElementById('dlg');
    const people = [['', '고르기']].concat(store.data.staff.filter((s) => !s.leave || s.id === r.staffId).sort((a, b) => a.name.localeCompare(b.name, 'ko')).map((s) => [s.id, s.name]));
    const inp = (name, label, ph) => `<label class="f">${label}<input type="text" name="${name}" value="${esc(r[name] || '')}"${ph ? ` placeholder="${ph}"` : ''}></label>`;
    dlg.innerHTML = `<form method="dialog" novalidate><div class="body"><h2 id="dlg-title">상담 ${old ? '고치기' : '쓰기'}</h2>
      <div class="grid2"><label class="f">상담한 날<input type="date" name="date" value="${esc(r.date)}" max="${today()}"></label><label class="f">상담자${select(people, r.staffId || '', { name: 'staffId' })}</label>
        ${inp('name', '어르신 성명')}<label class="f">등급${select([['', '아직 모름 · 신청 중']].concat(LTC.GRADES.map((g) => [g.id, g.label])), r.grade || '', { name: 'grade' })}</label>
        ${inp('guardian', '상담 대상 (보호자 등)')}<label class="f">어르신과의 관계<select name="guardianRel"><option value="">고르기</option>${LTC.clientFlow.GUARD_REL.concat(r.guardianRel && !LTC.clientFlow.GUARD_REL.includes(r.guardianRel) ? [r.guardianRel] : []).map((x) => `<option${x === (LTC.clientFlow.relOf(r.guardianRel) || r.guardianRel) ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
        ${inp('guardianTel', '연락처', '000-0000-0000')}<label class="f">원하는 급여${select(WANTS.map((w) => [w, w]), r.want || WANTS[0], { name: 'want' })}</label>
        <label class="f">알게 된 경로${select(ROUTES.map((w) => [w, w || '고르기']), r.route || '', { name: 'route' })}</label><label class="f">상태${select(STATES.map(([k, l]) => [k, l]), r.state, { name: 'state' })}</label></div>
      <label class="f" style="margin-top:14px">상담 내용<textarea name="text" rows="5">${esc(r.text || '')}</textarea></label>
      <label class="f" style="margin-top:14px">다음에 할 일<textarea name="action" rows="2">${esc(r.action || '')}</textarea></label></div>
      <div class="foot">${old ? '<button type="button" class="btn danger" id="in-del">지우기</button>' : ''}<button type="submit" class="btn main">저장</button><button type="button" class="btn" id="in-cancel">닫기</button></div></form>`;
    const form = dlg.querySelector('form'), v = (n) => form.elements.namedItem(n).value.trim();
    form.addEventListener('click', async (e) => {
      if (e.target.id === 'in-cancel') dlg.close();
      if (e.target.id === 'in-del') { dlg.close(); if (!(await LTC.links.ask({ title: `${old.date} ${old.name} 상담을 지울까요?`, sections: LTC.links.intake(store.data, old) }))) return; store.data.intakes = list().filter((x) => x.id !== old.id); store.save(); render(); toast('상담을 지웠습니다.'); }
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!v('date') || !v('name')) { toast('상담한 날과 어르신 성명을 넣어 주세요.'); return; }
      const rec = Object.assign({}, old, { id: old ? old.id : store.id(), date: v('date'), staffId: v('staffId'), name: v('name'), grade: v('grade'), guardian: v('guardian'), guardianRel: v('guardianRel'), guardianTel: tel(v('guardianTel')), want: v('want'), route: v('route'), state: v('state'), text: v('text'), action: v('action') });
      store.data.intakes = list().filter((x) => x.id !== rec.id).concat(rec); store.save(); dlg.close(); render(); toast('저장했습니다.');
    });
    LTC.notes.star(form, { red: ['date', 'staffId', 'name', 'guardian', 'text'] });
    dlg.showModal();
  }
  async function register(id) {
    const r = list().find((x) => x.id === id); if (!r) return;
    const same = store.data.clients.find((c) => c.name === r.name);
    if (!(await LTC.ui.ask(same ? `같은 이름의 수급자 ${r.name} 님이 이미 있습니다. 그래도 새 수급자로 등록할까요?` : `${r.name} 님을 수급자로 등록할까요?`))) return;
    const c = { id: store.id(), name: r.name, grade: r.grade || '', copay: '', guardian: r.guardian || '', guardianRel: r.guardianRel || '', guardianTel: r.guardianTel || '', flow: { consult: { date: r.date } } };
    store.data.clients.push(c); r.clientId = c.id; r.state = 'in'; store.save(); LTC.ui.renderRail(); render(); toast('수급자로 등록했습니다. 수급자 관리에서 나머지 정보를 넣어 주세요.');
  }
  app.addEventListener('click', (e) => {
    const b = e.target.closest('#in-new,[data-edit],[data-reg],[data-only]'); if (!b) return;
    if (b.id === 'in-new') open(''); else if (b.dataset.edit) open(b.dataset.edit); else if (b.dataset.reg) register(b.dataset.reg); else { only = b.dataset.only; render(); }
  });
})();
