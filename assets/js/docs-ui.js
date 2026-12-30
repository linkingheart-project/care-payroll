/* 서류 대장 화면 부품: 수급자·직원 상세의 ‘서류’ 탭이 함께 쓴다 */
(() => {
  const LTC = window.LTC, { store } = LTC, D = LTC.docs;
  const { esc, render, toast, select } = LTC.ui;
  const ST = { miss: ['err', '빠짐'], over: ['err', '기한 지남'], soon: ['warn', '기한 임박'], sign: ['warn', '서명 대기'], ok: ['ok', '갖춤'] };
  // 파일을 올리면 읽어서 수급자 정보에 넣는 서류
  const UP = { 장기요양인정서: 'certi', 개인별장기요양이용계획서: 'useplan', [D.EQUIP]: 'equip' };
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
        <tbody>${shown.map((x) => { const d = x.doc; return `<tr${x.state === 'miss' || x.state === 'over' ? ' class="bad"' : ''}><th scope="row">${esc(x.name)}</th><td>${kindLabel(type, x.kind)}</td><td class="nw">${d && d.date ? d.date : '–'}</td><td class="nw">${d && d.until ? d.until : '–'}</td><td>${d ? signLabel(d.sign) : '–'}</td><td>${d ? esc(d.where) || '–' : '–'}</td><td><span class="pill ${ST[x.state][0]}">${ST[x.state][1]}</span></td>
          <td class="r nw no-print">${type === 'client' && UP[x.name] && LTC.up ? `<button type="button" class="btn small up" data-dup="${UP[x.name]}">파일 올리기<span class="sr"> ${esc(x.name)}</span></button> ` : ''}${d && d.file ? `<button type="button" class="link" data-dfile="${d.id}" title="${esc([d.file].concat(d.more || []).map((x) => x.name).join(', '))}">파일${d.more ? ` ${d.more.length + 1}` : ''}<span class="sr"> ${esc(x.name)}</span></button> ` : ''}${d && d.auto ? '<span class="pill gray">기록에서 확인</span>' : d ? `<button type="button" class="link" data-dedit="${d.id}">고치기<span class="sr"> ${esc(x.name)}</span></button>` : `<button type="button" class="link" data-dnew="${esc(x.name)}">넣기<span class="sr"> ${esc(x.name)}</span></button> <button type="button" class="link" data-dskip="${esc(x.name)}">해당 없음</button>`}</td></tr>`; }).join('')}</tbody></table></div>`
      : '<p class="hint">해당하는 서류가 없습니다.</p>'}
      ${r.skipped.length ? `<p class="hint no-print">해당 없음으로 뺀 서류: ${r.skipped.map((n) => `${esc(n)} <button type="button" class="link" data-dback="${esc(n)}">다시 넣기</button>`).join(', ')}</p>` : ''}
      <p class="hint">서류를 만든 날, 유효기간, 어디에 두었는지를 적어 두는 대장입니다. 유효기간이 ${D.SOON}일 안으로 다가오면 알려 드립니다. 인정 유효기간, 욕구사정·자격증·건강검진 기록, 서명한 근로계약서, 저장한 동의서 서식이 있으면 대장에 적지 않아도 ‘기록에서 확인’으로 갖춘 것으로 봅니다. 장기요양인정서, 개인별장기요양이용계획서, 복지용구 급여확인서는 ‘파일 올리기’로 PDF나 사진을 올리면 내용을 읽어 수급자 정보에 넣습니다.</p></section>`;
  }

  const FORM = { client: { '장기요양급여 이용계약서': 'c-standard', '개인정보 수집·이용 동의서': 'c-agree' }, staff: { '개인정보 수집·이용 동의서': 's-agree' } };   // 서식 모음에 있는 서류
  function open(person, type, doc, name) {
    const d = doc || { name: name || '', kind: (D.BASE[type].find(([n]) => n === name) || [])[1] || D.KINDS[type][0][0] }, dlg = document.getElementById('dlg');
    dlg.classList.remove('big');
    dlg.innerHTML = `<form method="dialog" novalidate><div class="body"><h2 id="dlg-title">${esc(person.name || '')} · ${doc ? '서류 고치기' : '서류 넣기'}</h2>
      ${FORM[type][d.name] ? `<p class="dc-form"><a class="btn small" href="forms.html?f=${FORM[type][d.name]}&p=${encodeURIComponent(person.id)}">서식 만들기</a><span>${esc(person.name || '')} 님의 정보를 채운 서식이 열립니다.</span></p>` : ''}
      <div class="grid"><label class="f">서류명<input type="text" name="name" value="${esc(d.name)}" maxlength="60"></label>
        <label class="f">종류${select(D.KINDS[type], d.kind, { name: 'kind' })}</label>
        <label class="f">작성일(받은 날)<input type="date" name="date" value="${esc(d.date || '')}" max="2099-12-31"></label>
        <label class="f">유효기간 끝<input type="date" name="until" value="${esc(d.until || '')}" max="2099-12-31"><span class="hint">없으면 비워 두세요</span></label>
        <label class="f">서명${select(D.SIGNS, d.sign || '', { name: 'sign' })}</label>
        <label class="f">보관 위치<input type="text" name="where" value="${esc(d.where || '')}" maxlength="60" placeholder="예: 사무실 캐비닛 2번, 수급자 파일"></label>${UP[d.name] ? `<label class="f">발행번호 (시퀀스 번호)<input type="text" name="num" value="${esc(d.num || '')}" maxlength="30" placeholder="예: 102 (002)"><span class="hint">인정번호 뒤에 적힌 번호</span></label>` : ''}</div>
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

  // 서류 탭 안의 단추. 처리했으면 true
  function click(e) {
    const b = e.target.closest('[data-dfilt], [data-dnew], [data-dedit], [data-dskip], [data-dback], [data-dfile], [data-dup]'), box = b && b.closest('.docs');
    if (!b || !box) return false;
    const type = box.dataset.dtype, person = (type === 'client' ? store.data.clients : store.data.staff).find((x) => x.id === box.dataset.downer), d = b.dataset;
    if (!person) return true;
    if (d.dup) LTC.up.pick({ who: 'client', kind: d.dup, pid: person.id, accept: '.pdf,image/*' });
    else if (d.dfilt) { filt[type] = d.dfilt; render(); }
    else if (d.dnew !== undefined) open(person, type, null, d.dnew);
    else if (d.dedit) open(person, type, (person.docs || []).find((x) => x.id === d.dedit));
    else if (d.dfile) { const x = (person.docs || []).find((y) => y.id === d.dfile); if (x && x.file) [x.file].concat(x.more || []).forEach((f, i) => setTimeout(() => LTC.notesUI.download(f), i * 400)); }
    else if (d.dskip) { D.skip(person, d.dskip, true); store.save(); render(); toast('해당 없음으로 뺐습니다.'); }
    else if (d.dback) { D.skip(person, d.dback, false); store.save(); render(); }
    return true;
  }
  LTC.docsUI = { card, click };
})();
