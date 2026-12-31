/* 이용계약서 창: 표준약관이 그대로 열리고, 수정을 누르면 계약 정보와 서명을 적는다. 저장하면 계약서가 자료로 남고 서류 대장과 단계 날짜가 따라온다 */
(() => {
  const LTC = window.LTC, { store } = LTC, P = LTC.pact, S = LTC.signPad, { esc, toast, render, select, link } = LTC.ui;
  const today = () => new Date().toLocaleDateString('sv'), stamp = () => new Date().toLocaleString('sv').slice(0, 16), dot = (d) => (d ? d.replace(/-/g, '.') : ''), GRADES = () => LTC.GRADES.map((g) => [g.id, g.label]), COPAY = () => Object.entries(LTC.COPAY).map(([k, x]) => [k, x.label]);
  const F = (label, inner, cls) => `<label class="f${cls ? ` ${cls}` : ''}">${label}${inner}</label>`, text = (n, v, o) => `<input type="${(o || {}).type || 'text'}" name="${n}" value="${esc(v || '')}"${(o || {}).type === 'date' ? ' max="2099-12-31"' : ' maxlength="200"'}>`, date = (n, v) => text(n, v, { type: 'date' });
  const filesOf = (c) => (c.docs || []).filter((d) => d.name === P.NAME && d.file).flatMap((d) => [d.file].concat(d.more || []));

  function open(cid, id, fresh) { return LTC.ui.gate('board?g=c-docs', () => openIn(cid, id, fresh)); }
  function openIn(cid, id, fresh) {
    const c = store.data.clients.find((x) => x.id === cid), dlg = document.getElementById('dlg'); if (!c || !dlg) return; if (dlg.open) dlg.close(); dlg.classList.remove('big');
    const all = P.list(store.data, cid), doc = fresh ? null : all.find((d) => d.id === id) || P.now(store.data, cid, today()), x = doc ? P.fresh(doc.pact, c) : P.draft(c, store.data, today()), org = x.org || {}, w = x.who || {}, files = filesOf(c), staff = store.data.staff.filter((s) => s.id === x.toldBy || (!s.leave && ['social', 'director'].includes(s.job))).map((s) => [s.id, s.name]);
    const from0 = !doc && !fresh ? ((c.deals || []).length ? '공단 자료의 계약 기간' : ((c.flow || {}).contract || {}).date ? '적어 둔 계약일' : '') : '';
    const box = (n, on, l, v) => `<label class="ck"><input type="checkbox" name="${n}"${v !== undefined ? ` value="${v}"` : ''}${on ? ' checked' : ''}> ${l}</label>`;
    dlg.innerHTML = `<form method="dialog" class="win pc-win" novalidate><div class="body"><h2 id="dlg-title">${esc(c.name || '수급자')} 이용계약서${doc ? '' : ' 쓰기'}</h2>
      ${all.length > 1 || (all.length && !doc) ? `<div class="pc-list" role="group" aria-label="계약 이력">${all.map((d) => `<button type="button" class="btn small" data-pc="${d.id}" aria-pressed="${!!doc && d.id === doc.id}">${dot(d.pact.from || d.pact.date)} ~ ${dot(d.pact.to)}</button>`).join('')}</div>` : ''}
      ${from0 ? `<p class="hint pc-from">${from0}과 수급자 정보로 채워 두었습니다. 맞는지 보고 저장하면 계약서로 남습니다.</p>` : ''}
      <h3>계약</h3><div class="grid"><div class="f full"><span>급여 종류 <b class="req">*</b></span><span class="chips">${P.SVC.map(([k, l]) => box('svc', x.svc.includes(k), l, k)).join('')}</span></div>
        ${F('<span>계약일 <b class="req">*</b></span>', date('date', x.date))}<div class="f"><span>인정기간</span><span class="pc-term">${c.certFrom || c.certTo ? `${dot(c.certFrom) || '?'} ~ ${dot(c.certTo) || '?'} <button type="button" class="btn small" data-pcterm title="인정기간을 계약 시작과 끝에 넣습니다">넣기</button>` : '적어 둔 인정기간이 없습니다'}</span></div>
        ${F('<span>계약 시작 <b class="req">*</b></span>', date('from', x.from))}${F('<span>계약 끝 <b class="req">*</b></span>', date('to', x.to))}
        ${F('이용료 정산일', `<span class="pc-day"><small>매월</small> <input type="number" aria-label="이용료 정산일" name="calcDay" min="1" max="31" value="${x.calcDay || ''}"> <small>일</small></span>`)}${F('명세서 드리는 날', `<span class="pc-day"><small>매월</small> <input type="number" aria-label="명세서 드리는 날" name="billDay" min="1" max="31" value="${x.billDay || ''}"> <small>일까지</small></span>`)}</div>
      <h3>이용자</h3><div class="grid">${F('이름', text('w-name', w.name))}${F('생년월일', date('w-birth', w.birth))}${F('인정번호', text('w-no', w.no))}${F('등급', select([['', '고르기']].concat(GRADES()), w.grade || '', { name: 'w-grade' }))}${F('연락처', text('w-tel', w.tel, { type: 'tel' }))}${F('본인부담', select([['', '고르기']].concat(COPAY()), w.copay || '', { name: 'w-copay' }))}${F('주소', text('w-addr', w.addr), 'full')}</div>
      <h3>대리인 또는 보호자</h3><div class="grid">${F('이름', text('w-guardian', w.guardian))}${F('관계', text('w-guardianRel', w.guardianRel))}${F('생년월일', date('w-guardianBirth', w.guardianBirth))}${F('연락처', text('w-guardianTel', w.guardianTel, { type: 'tel' }))}${F('주소', text('w-guardianAddr', w.guardianAddr), 'full')}</div>
      <h3>제공자</h3><dl class="blk-t"><div><dt>기관</dt><dd>${esc(org.name) || '안 씀'}</dd></div><div><dt>대표자</dt><dd>${esc(org.owner) || '안 씀'}</dd></div><div><dt>전화</dt><dd>${esc(org.tel) || '안 씀'}</dd></div><div class="full"><dt>주소</dt><dd>${esc([org.zip && `(${org.zip})`, org.address].filter(Boolean).join(' ')) || '안 씀'}</dd></div></dl>${org.name && org.owner && org.address ? '' : `<p class="hint">기관 정보는 <a href="${link('office')}">기관정보</a>에서 넣습니다.</p>`}
      <h3>설명</h3><div class="grid">${F('설명한 날', date('told', x.told))}${F('설명한 사람', select([['', '고르기']].concat(staff), x.toldBy || '', { name: 'toldBy' }))}${F('방법', select(P.HOW.map((h) => [h, h]), x.how || '대면', { name: 'how' }))}${F('들은 분', text('heardBy', x.heardBy))}<div class="f full"><span>설명하고 드린 것</span><span class="pc-said">${P.SAID.map((l, i) => box('said', x.said[i], l, i)).join('')}</span></div></div>
      <h3>서명</h3>${box('heard', x.heard !== false || !x.told, '<b>설명을 들었습니다.</b>')}<div class="sg-row">${S.pad('c', '이용자', x.sgC)}${S.pad('g', '대리인 또는 보호자', x.sgG)}</div><div class="grid">${F('서명한 날', date('signed', x.signed))}${S.way(x)}</div>
      <h3>드린 것</h3><div class="grid">${F('계약서 1부 드린 날', date('copy', x.copy))}${F('계약통보서 보낸 날', date('sent', x.sent))}${F('비고', text('memo', x.memo), 'full')}</div></div>
      <div class="foot">${doc ? '<button type="button" class="btn danger" id="pc-del">지우기</button>' : ''}<button type="submit" class="btn main">저장</button>${files.length ? `<button type="button" class="btn" id="pc-file">붙인 파일 ${files.length}개 보기</button>` : ''}${doc ? '<button type="button" class="btn" id="pc-print">인쇄</button><button type="button" class="btn" data-pnew id="pc-new">새 계약</button>' : ''}<button type="button" class="btn" id="pc-x">닫기</button></div></form>`;
    if (doc && LTC.steps) dlg.querySelector('form').steps = LTC.steps(all, all.indexOf(doc), (d) => (d.pact.date || '').replace(/-/g, '.') || '날짜 없음', (d) => openIn(cid, d.id));
    const form = dlg.querySelector('form'), g = (n) => form.elements.namedItem(n), val = (n) => { const e = g(n); return e ? String(e.value || '').trim() : ''; }, many = (n) => Array.from(form.querySelectorAll(`[name=${n}]:checked`)).map((e) => e.value);
    form.dataset.paperName = '계약서'; form.paper = () => LTC.formPapers.saved(doc || { fid: P.FID, pid: c.id, year: yearOf(x), pact: x }, store.data);
    const heard = () => { const on = g('heard').checked; form.querySelectorAll('.sg-pad').forEach((e) => e.classList.toggle('off', !on)); }; heard(); g('heard').addEventListener('change', heard);
    S.pads(form, () => { if (!val('signed')) g('signed').value = today(); if (!val('told')) g('told').value = val('signed'); if (!val('copy') && many('said').includes('2')) g('copy').value = val('signed'); });
    form.addEventListener('click', async (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.pc) open(cid, b.dataset.pc); else if (b.id === 'pc-new') open(cid, '', true); else if (b.id === 'pc-x') dlg.close(); else if (b.id === 'pc-file') LTC.docView.files(files, `${c.name} 이용계약서 파일`);
      else if (b.id === 'pc-print') LTC.print.open({ title: `${c.name} 이용계약서 인쇄`, sign: false, jobs: () => [() => form.paper()] });
      else if (b.dataset.sgx) { const o = form.querySelector(`[data-sg="${b.dataset.sgx}"]`); o.querySelector('path').setAttribute('d', ''); o.querySelector('.sg-hint').hidden = false; }
      else if (b.dataset.pcterm !== undefined) { if (c.certFrom) g('from').value = c.certFrom; if (c.certTo) g('to').value = c.certTo; }
      else if (b.id === 'pc-del') { if (!(await LTC.links.ask({ title: `${dot(x.from || x.date)}부터의 이용계약서를 지울까요?`, sections: LTC.links.any(store.data, doc), note: '서명까지 함께 지워집니다. 공단 자료의 계약 이력과 붙인 파일은 그대로 남습니다.' }))) return; store.data.formDocs = store.data.formDocs.filter((d) => d.id !== doc.id); store.save(); dlg.close(); render(); toast('계약서를 지웠습니다.'); }
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault(); if (form.classList.contains('rd') && !form.classList.contains('rd-part')) return;
      const said = many('said').map(Number), who = {}; ['name', 'birth', 'no', 'grade', 'copay', 'tel', 'addr', 'guardian', 'guardianRel', 'guardianTel', 'guardianBirth', 'guardianAddr'].forEach((k) => { who[k] = /Tel$|^tel$/.test(k) ? LTC.phone(val(`w-${k}`)) : val(`w-${k}`); });
      const n = P.clean({ svc: many('svc'), date: val('date'), from: val('from'), to: val('to'), calcDay: val('calcDay'), billDay: val('billDay'), who, org: x.org, rt: x.rt, said: P.SAID.map((_, i) => (said.includes(i) ? 1 : 0)), told: val('told'), toldBy: val('toldBy'), how: val('how'), heardBy: val('heardBy'), heard: g('heard').checked, signed: val('signed'), paper: S.wayOf(form) === 'paper', app: S.wayOf(form) === 'app', sgC: S.signOf(form, 'c'), sgG: S.signOf(form, 'g'), copy: val('copy'), sent: val('sent'), memo: val('memo') });
      const bad = !n.svc.length ? '급여 종류를 골라 주세요.' : !n.date ? '계약일을 넣어 주세요.' : !n.from || !n.to ? '계약 기간을 넣어 주세요.' : n.to < n.from ? '계약 끝이 시작보다 빠릅니다.' : (n.sgC || n.sgG || n.signed) && !g('heard').checked ? "'설명을 들었습니다.'에 체크한 뒤 서명을 받아 주세요." : n.signed && !n.told ? '설명한 날을 넣어 주세요.' : n.signed && n.told > n.signed ? '설명한 날이 서명한 날보다 늦습니다.' : n.signed && !n.sgC && !n.sgG && !n.paper && !n.app ? '화면에 서명을 받거나, 서명방법을 골라 주세요.' : (n.sgC || n.sgG) && !n.signed ? '서명한 날을 넣어 주세요.' : '';
      if (bad) { toast(bad); return; }
      ['tel', 'addr', 'guardian', 'guardianRel', 'guardianTel'].forEach((k) => { const v = (n.who || {})[k] || ''; if (v && v !== (w[k] || '') && v !== (c[k] || '')) c[k] = v; });
      const list = store.data.formDocs = store.data.formDocs || [], old = doc && list.find((d) => d.id === doc.id), nid = old ? old.id : store.id();
      if (old) { delete old.on; delete old.text; Object.assign(old, { at: stamp(), year: yearOf(n), pact: n }); } else list.push({ id: nid, fid: P.FID, pid: c.id, at: stamp(), year: yearOf(n), pact: n });
      const f0 = ((c.flow || {}).contract || {}).date || ''; if (!f0 || (P.list(store.data, c.id).length === 1 && (!doc || f0 === doc.pact.date))) c.flow = Object.assign({}, c.flow, { contract: { date: n.date, memo: '이용계약서' } });
      store.save(); dlg.close(); render(); const l = P.lack(n); toast(l.length ? `계약서를 저장했습니다. 아직 안 쓴 것: ${l.join(', ')}` : '계약서를 저장했습니다.');
    });
    dlg.showModal();
  }
  const yearOf = (x) => { const l = LTC.formPapers.yearsOf(), y = Number((x.from || x.date || today()).slice(0, 4)); return l.includes(y) ? y : y < l[0] ? l[0] : l[l.length - 1]; };
  LTC.pactUI = { open, filesOf };
})();
