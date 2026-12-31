/* 서류 대장 화면 부품: 수급자·직원 상세의 ‘서류’ 탭이 함께 쓴다 */
(() => {
  const LTC = window.LTC, { store } = LTC, D = LTC.docs;
  const { esc, render, toast, select, link } = LTC.ui;
  const ST = { miss: ['err', '빠짐'], over: ['err', '기한 지남'], soon: ['warn', '기한 임박'], sign: ['warn', '서명 대기'], ok: ['ok', '갖춤'] };
  // 파일을 올리면 읽어서 수급자 정보에 넣는 서류
  const UP = { client: { 장기요양인정서: 'certi', 개인별장기요양이용계획서: 'useplan', [D.EQUIP]: 'equip', '장기요양급여 이용계약서': 'deal', '개인정보 수집·이용 동의서': 'privacy', '욕구사정 평가서': 'need', 급여제공계획서: 'plan' }, staff: { 근로계약서: 'labor', '자격증 사본': 'cert', '범죄경력 조회 회신서': 'crime', '건강검진 결과서': 'health', '개인정보 수집·이용 동의서': 'privacy' } }, NUM = ['장기요양인정서', '개인별장기요양이용계획서', D.EQUIP];
  const filt = { client: 'all', staff: 'all' };
  const kindLabel = (type, k) => (D.KINDS[type].find(([id]) => id === k) || ['', '기타'])[1];
  const signLabel = (v) => (D.SIGNS.find(([id]) => id === v) || D.SIGNS[0])[1];
  const today = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };

  function card(person, type) {
    const t = today(), auto = D.link(person, type, store.data), r = D.rows(person, type, t, auto), s = D.summary(person, type, t, auto), f = filt[type];
    const shown = r.list.filter((x) => f === 'all' || (f === 'todo' ? x.state !== 'ok' : x.kind === f));
    const chip = (k, label) => `<button type="button" class="btn small" data-dfilt="${k}" data-dtype="${type}" aria-pressed="${f === k}">${label}</button>`;
    const count = (k) => r.list.filter((x) => x.kind === k).length;
    return `<section class="dcard docs" data-downer="${person.id}" data-dtype="${type}"><h3>서류 대장</h3>
      <div class="actions docs-bar"><span class="chips" role="group" aria-label="골라 보기">${chip('all', `전체 (${r.list.length})`)}${chip('todo', `챙길 것 (${r.list.length - r.list.filter((x) => x.state === 'ok').length})`)}${D.KINDS[type].map(([k, label]) => chip(k, `${label} (${count(k)})`)).join('')}</span>
        <button type="button" class="btn main small no-print" data-dnew="">서류 넣기</button></div>
      ${s.miss || s.over || s.soon || s.sign ? `<p class="docs-sum">${[s.miss && `<span class="neg">빠진 서류 ${s.miss}건</span>`, s.over && `<span class="neg">기한 지남 ${s.over}건</span>`, s.soon && `기한 임박 ${s.soon}건`, s.sign && `서명 대기 ${s.sign}건`].filter(Boolean).join(' · ')}</p>` : ''}
      ${shown.length ? `<div class="scroll"><table data-sort-keep class="docs-t"><thead><tr><th scope="col">서류명</th><th scope="col">종류</th><th scope="col">작성일</th><th scope="col">유효기간</th><th scope="col">서명</th><th scope="col">보관 위치</th><th scope="col">상태</th><th scope="col"><span class="sr">처리</span></th></tr></thead>
        <tbody>${shown.map((x) => { const d = x.doc; return `<tr${x.state === 'miss' || x.state === 'over' ? ' class="bad"' : ''}><th scope="row"><button type="button" class="link" data-dview="${esc(x.name)}" data-did="${d && d.id ? d.id : ''}">${esc(x.name)}</button></th><td>${kindLabel(type, x.kind)}</td><td class="nw">${d && d.date ? d.date : '–'}</td><td class="nw">${d && d.until ? d.until : '–'}</td><td>${d ? signLabel(d.sign) : '–'}</td><td>${d ? [d.file && `<span class="tagu">파일 ${1 + (d.more || []).length}개</span>`, esc(d.where)].filter(Boolean).join(' ') || '–' : '–'}</td><td><span class="pill ${ST[x.state][0]}">${ST[x.state][1]}</span></td>
          <td class="r nw no-print">${d ? `<button type="button" class="btn small" data-dview="${esc(x.name)}" data-did="${d.id || ''}">보기<span class="sr"> ${esc(x.name)}</span></button>` : `${x.name === '장기요양급여 이용계약서' && type === 'client' ? `<button type="button" class="btn small" data-dview="${esc(x.name)}">쓰기<span class="sr"> ${esc(x.name)}</span></button>` : LTC.up ? `<button type="button" class="btn small up" data-dup="${UP[type][x.name] || ''}">파일 올리기<span class="sr"> ${esc(x.name)}</span></button>` : ''} <button type="button" class="link" data-dskip="${esc(x.name)}">해당 없음</button>`}</td></tr>`; }).join('')}</tbody></table></div>`
      : '<p class="hint">해당하는 서류가 없습니다.</p>'}
      ${r.skipped.length ? `<p class="hint no-print">해당 없음으로 뺀 서류: ${r.skipped.map((n) => `${esc(n)} <button type="button" class="link" data-dback="${esc(n)}">다시 넣기</button>`).join(', ')}</p>` : ''}
      <p class="hint">서류 이름을 누르면 적힌 내용과 붙인 파일이 바로 보입니다. 유효기간이 ${D.SOON}일 안으로 다가오면 알려 드립니다.</p></section>`;
  }

  const FORM = { client: { '장기요양급여 이용계약서': 'c-standard', '개인정보 수집·이용 동의서': 'c-agree' }, staff: { '개인정보 수집·이용 동의서': 's-agree' } };   // 서식 모음에 있는 서류
  function open(person, type, doc, name) {
    const d = doc || { name: name || '', kind: (D.BASE[type].find(([n]) => n === name) || [])[1] || D.KINDS[type][0][0] }, dlg = document.getElementById('dlg');
    dlg.classList.remove('big');
    dlg.innerHTML = `<form method="dialog" class="win" novalidate><div class="body"><h2 id="dlg-title">${esc(person.name || '')} · ${doc ? '서류 고치기' : '서류 넣기'}</h2>
      ${FORM[type][d.name] ? `<p class="dc-form"><a class="btn small" href="forms.html?f=${FORM[type][d.name]}&p=${encodeURIComponent(person.id)}">서식 만들기</a><span>${esc(person.name || '')} 님의 정보를 채운 서식이 열립니다.</span></p>` : ''}
      <div class="grid"><label class="f">서류명<input type="text" name="name" value="${esc(d.name)}" maxlength="60"></label>
        <label class="f">종류${select(D.KINDS[type], d.kind, { name: 'kind' })}</label>
        <label class="f">작성일(받은 날)<input type="date" name="date" value="${esc(d.date || '')}" max="2099-12-31"></label>
        <label class="f">유효기간 끝<input type="date" name="until" value="${esc(d.until || '')}" max="2099-12-31"><span class="hint">없으면 비워 두세요</span></label>
        <label class="f">서명${select(D.SIGNS, d.sign || '', { name: 'sign' })}</label>
        <label class="f">보관 위치<input type="text" name="where" value="${esc(d.where || '')}" maxlength="60" placeholder="예: 사무실 캐비닛 2번, 수급자 파일"></label>${type === 'client' && NUM.includes(d.name) ? `<label class="f">발행번호 (시퀀스 번호)<input type="text" name="num" value="${esc(d.num || '')}" maxlength="30" placeholder="예: 102 (002)"><span class="hint">인정번호 뒤에 적힌 번호</span></label>` : ''}</div>
      <label class="f" style="margin-top:14px">메모<textarea name="memo" rows="2">${esc(d.memo || '')}</textarea></label>
      <p class="hint">주민등록번호는 적지 마세요.</p></div>
      <div class="foot">${doc ? '<button type="button" class="btn danger" id="d-del">이 서류 지우기</button>' : ''}<button type="button" class="btn" id="d-cancel">닫기</button><button type="submit" class="btn main">저장</button></div></form>`;
    const form = dlg.querySelector('form'), v = (k) => form.elements.namedItem(k).value;
    form.addEventListener('click', async (e) => {
      if (e.target.id === 'd-cancel') dlg.close();
      if (e.target.id === 'd-del') { if (!(await LTC.links.ask({ title: `${person.name || ''} ${doc.name}을(를) 서류 대장에서 지울까요?`, sections: LTC.links.any(store.data, doc) }))) return; D.remove(person, doc.id); store.save(); dlg.close(); render(); toast('서류를 지웠습니다.'); }
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!v('name').trim()) { toast('서류명을 넣어 주세요.'); return; }
      if (v('date') && v('until') && v('date') > v('until')) { toast('유효기간 끝이 작성일보다 빠릅니다.'); return; }
      D.put(person, { id: doc && doc.id, name: v('name'), kind: v('kind'), date: v('date'), until: v('until'), sign: v('sign'), where: v('where'), memo: v('memo'), num: form.elements.namedItem('num') ? v('num') : undefined }, store.id);
      store.save(); dlg.close(); render(); toast('저장했습니다.');
    });
    dlg.showModal();
  }

  /* 서류 한 줄을 눌렀을 때: 그 서류에 적힌 내용과 붙인 파일을 바로 보여 준다 */
  const dot = (d) => (d ? String(d).replace(/-/g, '.') : ''), won = (n) => (n || n === 0 ? `${LTC.fmt(n)}원` : ''), labelOf = (l, id) => ((l || []).find((x) => x.id === id) || {}).label || '';
  function view(person, type, name, did) {
    const S = store.data, C = type === 'client', d = (person.docs || []).find((x) => x.id === did) || (person.docs || []).filter((x) => x.name === name).sort((a, b) => String(b.date).localeCompare(String(a.date)))[0] || null, auto = D.link(person, type, S).find((x) => x.name === name) || null;
    const files = [], addF = (r) => { if (r && r.file) [r.file].concat(r.more || []).forEach((f) => { if (f.path && !files.some((x) => x.path === f.path)) files.push(f); }); }; addF(d);
    const notes = (ty) => ((C ? S.notes : S.snotes) || []).filter((r) => r.clientId === person.id && r.type === ty).sort((a, b) => b.date.localeCompare(a.date)), forms = (...f) => (S.formDocs || []).filter((x) => f.includes(x.fid) && x.pid === person.id).sort((a, b) => String(b.at).localeCompare(String(a.at)))[0];
    const acts = [], facts = []; let paper = '', say = ''; const saved = (x) => { if (!x) return; paper = (LTC.formPapers && LTC.formPapers.saved(x, S)) || ''; if (!paper) acts.push(['서식 모음에서 보기', () => LTC.ui.goTo(link(`forms?f=${x.fid}&p=${encodeURIComponent(person.id)}`))]); };
    const note = (ty) => { const l = notes(ty), r = l[0]; if (!r) return; const each = ty === 'plan' ? LTC.notes.TYPES.plan.kinds.map((k) => l.find((x) => x.kind === k)).filter(Boolean) : [r]; each.forEach(addF); if (LTC.papers) paper = each.map((x) => (ty === 'plan' && x.form ? LTC.papers.planSheet(x, S) : LTC.papers.note(x, S))).join(''); acts.push([`${LTC.notes.TYPES[ty].label} 열기`, () => LTC.notesUI.open(type, person.id, ty, r.id)]); };
    if (C && name === '장기요양급여 이용계약서') { const has = LTC.pact.list(S, person.id).length; if (has || !files.length) { LTC.pactUI.open(person.id); return; } acts.push(['계약서 쓰기', () => LTC.pactUI.open(person.id), 'main']); saved(forms('c-standard')); }
    else if (C && name === '장기요양인정서') facts.push(['수급자', person.name], ['생년월일', dot(person.birth)], ['인정번호', person.no ? `${person.no}${person.issueNo ? `-${person.issueNo}` : ''}` : ''], ['등급', labelOf(LTC.GRADES, person.grade)], ['유효기간', person.certFrom || person.certTo ? `${dot(person.certFrom) || '?'} ~ ${dot(person.certTo) || '?'}` : ''], ['본인부담', (LTC.COPAY[person.copay] || {}).label || '']);
    else if (C && name === '개인별장기요양이용계획서') { const p = (person.nplans || []).slice(-1)[0]; facts.push(['수급자', person.name], ['인정번호', person.no || ''], ['발행번호', (d && d.num) || [person.issueNo, person.seqNo && `(${person.seqNo})`].filter(Boolean).join(' ')], ['등급', labelOf(LTC.GRADES, person.grade)], ['유효기간', person.certTo ? `${dot(person.certFrom) || '?'} ~ ${dot(person.certTo)}` : ''], ['본인부담', (LTC.COPAY[person.copay] || {}).label || '']); if (p) facts.push(['공단에 통보한 계획', `${dot(p.at)} 작성${p.sent ? `, ${dot(p.sent)} 통보` : ''}`, 1]); }
    else if (C && name === D.EQUIP) { const e = person.equipCert; facts.push(['발행일', e ? dot(e.date) : ''], ['적용 기간', e ? `${dot(e.from) || '?'} ~ ${dot(e.until)}` : '']); (e && e.limits || []).forEach((x) => facts.push(['연 한도액', `${dot(x.from)} ~ ${dot(x.to || x.until)}${x.amount || x.limit ? ` ${won(x.amount || x.limit)}` : ''}`])); acts.push(['품목 보기', () => LTC.ui.goTo(link(`equip?sel=${encodeURIComponent(person.id)}`))]); }
    else if (name === '개인정보 수집·이용 동의서') { saved(C ? forms('c-agree', 'c-privacy') : forms('s-agree', 's-privacy')); if (!paper) acts.push(['서식 만들기', () => LTC.ui.goTo(link(`forms?f=${C ? 'c-agree' : 's-agree'}&p=${encodeURIComponent(person.id)}`))]); }
    else if (C && name === '욕구사정 평가서') note('need'); else if (C && name === '급여제공계획서') note('plan');
    else if (!C && name === '자격증 사본') note('cert'); else if (!C && name === '건강검진 결과서') note('health');
    else if (!C && name === '근로계약서') { const b = ((S.org || {}).laborSigned) || {}, y = Object.keys(b).filter((k) => b[k] && b[k][person.id]).sort().pop(); if (y) facts.push(['계약 연도', `${y}년`], ['서명한 날', dot(String(b[y][person.id].at || '').slice(0, 10))]); acts.push(['근로계약서 보기', () => LTC.ui.goTo(link('labor'))]); }
    if (d) facts.push(['작성일(받은 날)', dot(d.date)], ...(d.until ? [['유효기간 끝', dot(d.until)]] : []), ...(d.sign ? [['서명', signLabel(d.sign)]] : []), ...(d.num && name !== '개인별장기요양이용계획서' ? [['발행번호', d.num]] : []), ...(d.where ? [['보관 위치', d.where]] : []), ...(d.memo ? [['메모', d.memo, 1]] : []));
    else if (auto && !facts.length && !paper) facts.push(['날짜', dot(auto.date)], ['확인한 곳', auto.where]);
    if (!files.length) say = paper ? '' : '붙인 파일이 없습니다. 파일 올리기로 PDF나 사진을 넣으면 여기서 바로 보입니다.';
    if (LTC.up) acts.push(['파일 올리기', () => LTC.up.pick({ who: type, kind: UP[type][name] || '', pid: person.id, accept: '.pdf,image/*' })]);
    if (d) acts.push(['대장 고치기', () => open(person, type, d)]);
    LTC.docView.open({ title: `${person.name || ''} ${name}`, facts, paper, files, say, acts });
  }

  // 서류 탭 안의 단추. 처리했으면 true
  function click(e) {
    const b = e.target.closest('[data-dfilt], [data-dnew], [data-dedit], [data-dskip], [data-dback], [data-dview], [data-dup]'), box = b && b.closest('.docs');
    if (!b || !box) return false;
    const type = box.dataset.dtype, person = (type === 'client' ? store.data.clients : store.data.staff).find((x) => x.id === box.dataset.downer), d = b.dataset;
    if (!person) return true;
    if (d.dup !== undefined) LTC.up.pick({ who: type, kind: d.dup, pid: person.id, accept: '.pdf,image/*' });
    else if (d.dfilt) { filt[type] = d.dfilt; render(); }
    else if (d.dnew !== undefined) open(person, type, null, d.dnew);
    else if (d.dedit) open(person, type, (person.docs || []).find((x) => x.id === d.dedit));
    else if (d.dview) view(person, type, d.dview, d.did);
    else if (d.dskip) { D.skip(person, d.dskip, true); store.save(); render(); toast('해당 없음으로 뺐습니다.'); }
    else if (d.dback) { D.skip(person, d.dback, false); store.save(); render(); }
    return true;
  }
  LTC.docsUI = { card, click, view };
})();
