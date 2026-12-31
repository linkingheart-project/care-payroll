/* 서류 대장 화면 부품: 수급자·직원 상세의 ‘서류’ 탭이 함께 쓴다 */
(() => {
  const LTC = window.LTC, { store } = LTC, D = LTC.docs;
  const { esc, render, toast, select, link } = LTC.ui;
  const ST = { miss: ['err', '빠짐'], over: ['err', '기한 지남'], soon: ['warn', '기한 임박'], sign: ['warn', '서명 대기'], ok: ['ok', '갖춤'] };
  // 파일을 올리면 읽어서 수급자 정보에 넣는 서류
  const numOf = (t) => { const m = /^\s*(\d{1,3})?\s*(?:\(\s*(\d{1,3})\s*\))?\s*$/.exec(t || '') || []; return { issueNo: m[1] || '', seqNo: m[2] || '' }; };   // 서류에 적어 둔 '102 (002)'
  const UP = { client: { 장기요양인정서: 'certi', 개인별장기요양이용계획서: 'useplan', [D.EQUIP]: 'equip', '장기요양급여 이용계약서': 'deal', '개인정보 수집·이용 동의서': 'privacy', '욕구사정 평가서': 'need', 급여제공계획서: 'plan' }, staff: { 근로계약서: 'labor', '자격증 사본': 'cert', '범죄경력 조회 회신서': 'crime', '건강검진 결과서': 'health', '개인정보 수집·이용 동의서': 'privacy' } }, NUM = ['장기요양인정서', '개인별장기요양이용계획서', D.EQUIP];
  const filt = { client: 'all', staff: 'all' };
  /* 여기서 바로 쓰는 서류: [단추 글, 하는 일(사람 id)]. 나머지는 받은 서류라 파일만 올린다 */
  const N1 = (type, ty) => (pid) => LTC.notesUI.open(type, pid, ty, ''), AGREE = '개인정보 수집·이용 동의서';
  const WRITE = { client: { '장기요양급여 이용계약서': ['작성·서명', (pid) => LTC.pactUI.open(pid)], [AGREE]: ['작성·서명', (pid) => LTC.consent.open('client', pid)], '욕구사정 평가서': ['작성', N1('client', 'need')], 급여제공계획서: ['작성·서명', N1('client', 'plan')] },
    staff: { 근로계약서: ['작성·서명', (pid) => LTC.ui.goTo(link(`labor?p=${encodeURIComponent(pid)}`))], [AGREE]: ['작성·서명', (pid) => LTC.consent.open('staff', pid)], '자격증 사본': ['번호 적기', N1('staff', 'cert')], '건강검진 결과서': ['결과 적기', N1('staff', 'health')] } };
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
      ${shown.length ? `<div class="scroll"><table data-sort-keep class="docs-t"><thead><tr><th scope="col">서류명</th><th scope="col">종류</th><th scope="col">작성일</th><th scope="col">유효기간</th><th scope="col">서명</th><th scope="col">있는 곳</th><th scope="col">상태</th><th scope="col"><span class="sr">처리</span></th></tr></thead>
        <tbody>${shown.map((x) => { const d = x.doc; return `<tr${x.state === 'miss' || x.state === 'over' ? ' class="bad"' : ''}><th scope="row"><button type="button" class="link" data-dview="${esc(x.name)}" data-did="${d && d.id ? d.id : ''}">${esc(x.name)}</button></th><td>${kindLabel(type, x.kind)}</td><td class="nw">${d && d.date ? d.date : '–'}</td><td class="nw">${d && d.until ? d.until : '–'}</td><td>${d ? signLabel(d.sign) : '–'}</td><td>${d ? [d.file && `<span class="tagu">파일 ${1 + (d.more || []).length}개</span>`, esc(d.where)].filter(Boolean).join(' ') || '–' : '–'}</td><td><span class="pill ${ST[x.state][0]}">${ST[x.state][1]}</span>${type === 'staff' && D.lateOf(person, d) ? ` <span class="pill err" title="범죄경력은 채용하기 전에 확인합니다. 늦었으면 까닭을 메모에 적어 두세요">${D.lateOf(person, d)}</span>` : ''}</td>
          <td class="r nw no-print">${d ? `<button type="button" class="btn small" data-dview="${esc(x.name)}" data-did="${d.id || ''}">보기<span class="sr"> ${esc(x.name)}</span></button>` : `${WRITE[type][x.name] ? `<button type="button" class="btn small main" data-dwrite="${esc(x.name)}">${WRITE[type][x.name][0]}<span class="sr"> ${esc(x.name)}</span></button> ` : ''}${LTC.up ? `<button type="button" class="btn small up" data-dup="${UP[type][x.name] || ''}">파일 올리기<span class="sr"> ${esc(x.name)}</span></button>` : ''} <button type="button" class="link" data-dskip="${esc(x.name)}">해당 없음</button>`}</td></tr>`; }).join('')}</tbody></table></div>`
      : '<p class="hint">해당하는 서류가 없습니다.</p>'}
      ${r.skipped.length ? `<p class="hint no-print">해당 없음으로 뺀 서류: ${r.skipped.map((n) => `${esc(n)} <button type="button" class="link" data-dback="${esc(n)}">다시 넣기</button>`).join(', ')}</p>` : ''}
      <p class="hint">'작성'은 여기서 쓰고, '파일 올리기'는 받은 PDF나 사진을 붙입니다. 다른 메뉴에 이미 있는 자료는 저절로 불러와 '갖춤'으로 나오고, 이름을 누르면 내용이 보입니다. 유효기간이 ${D.SOON}일 안으로 다가오면 알려 드립니다.</p></section>`;
  }

  function open(person, type, doc, name) { return LTC.ui.gate(type === 'client' ? 'board?g=c-docs' : 'board?g=s-docs', () => openIn(person, type, doc, name)); }
  function openIn(person, type, doc, name) {
    const d = doc || { name: name || '', kind: (D.BASE[type].find(([n]) => n === name) || [])[1] || D.KINDS[type][0][0] }, dlg = document.getElementById('dlg');
    dlg.classList.remove('big');
    dlg.innerHTML = `<form method="dialog" class="win" novalidate><div class="body"><h2 id="dlg-title">${esc(person.name || '')} · ${doc ? '서류 고치기' : '서류 넣기'}</h2>
      <div class="grid"><label class="f">서류명<input type="text" name="name" value="${esc(d.name)}" maxlength="60"></label>
        <label class="f">종류${select(D.KINDS[type], d.kind, { name: 'kind' })}</label>
        <label class="f">작성일(받은 날)<input type="date" name="date" value="${esc(d.date || '')}" max="2099-12-31"></label>
        <label class="f">유효기간 끝<input type="date" name="until" value="${esc(d.until || '')}" max="2099-12-31"><span class="hint">없으면 비워 두세요</span></label>
        <label class="f">서명${select(D.SIGNS, d.sign || '', { name: 'sign' })}</label>
        <label class="f">보관 위치<input type="text" name="where" value="${esc(d.where || '')}" maxlength="60" placeholder="예: 사무실 캐비닛 2번, 수급자 파일"></label>${type === 'client' && NUM.includes(d.name) ? `${LTC.ui.certNo(Object.assign({ no: person.no }, numOf(d.num)), { cls: 'full', fixed: true })}` : ''}</div>
      ${LTC.cloud && LTC.cloud.files && LTC.cloud.files.on ? `<label class="f">붙일 파일<span><input type="file" name="dfile" accept=".pdf,image/*" multiple>${d.file ? `<small class="hint">지금 ${1 + (d.more || []).length}개가 붙어 있습니다. 고르면 더 붙습니다.</small>` : '<small class="hint">PDF·사진, 하나에 20MB까지</small>'}</span></label>` : ''}<label class="f">메모<textarea name="memo" rows="2">${esc(d.memo || '')}</textarea></label>
      <p class="hint">주민등록번호는 적지 마세요.${type === 'staff' && d.name === '범죄경력 조회 회신서' ? ' 노인학대 관련 범죄경력은 채용하기 전에 본인 동의를 받아 확인합니다. 회신 받은 날이 입사일보다 늦으면 그 까닭을 메모에 적어 두세요.' : ''}</p></div>
      <div class="foot">${doc ? '<button type="button" class="btn danger" id="d-del">이 서류 지우기</button>' : ''}<button type="button" class="btn" id="d-cancel">닫기</button><button type="submit" class="btn main">저장</button></div></form>`;
    const form = dlg.querySelector('form'), v = (k) => form.elements.namedItem(k).value;
    form.addEventListener('click', async (e) => {
      if (e.target.id === 'd-cancel') dlg.close();
      if (e.target.id === 'd-del') { if (!(await LTC.links.ask({ title: `${person.name || ''} ${doc.name}을(를) 서류 대장에서 지울까요?`, sections: LTC.links.any(store.data, doc) }))) return; D.remove(person, doc.id); store.save(); dlg.close(); render(); toast('서류를 지웠습니다.'); }
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!v('name').trim()) { toast('서류명을 넣어 주세요.'); return; }
      if (v('date') && v('until') && v('date') > v('until')) { toast('유효기간 끝이 작성일보다 빠릅니다.'); return; }
      const rec = D.put(person, { id: doc && doc.id, name: v('name'), kind: v('kind'), date: v('date'), until: v('until'), sign: v('sign'), where: v('where'), memo: v('memo'), num: form.elements.namedItem('issueNo') ? [v('issueNo').trim(), v('seqNo').trim() && `(${v('seqNo').trim()})`].filter(Boolean).join(' ') || (numOf(d.num).issueNo ? '' : d.num || '') : undefined }, store.id), box = form.elements.namedItem('dfile'), picks = box ? Array.from(box.files) : []; let ok = 0;
      if (picks.length) { toast('파일을 올리는 중입니다.'); const at = { clientId: person.id, id: rec.id, file: rec.file, more: rec.more }; LTC.notesUI.attach.add = true; try { for (const f of picks) if (await LTC.notesUI.attach(type, at, f.name, f)) { ok += 1; if (type === 'staff' && /자격증|면허증/.test(rec.name || '') && LTC.signsUI) await LTC.signsUI.fromCert(person.id, f, f.name); } } finally { LTC.notesUI.attach.add = false; } if (at.file) rec.file = at.file; if (at.more && at.more.length) rec.more = at.more; }
      store.save(); dlg.close(); render(); toast(!picks.length ? '저장했습니다.' : ok === picks.length ? `저장하고 파일 ${ok}개를 붙였습니다.` : `저장했습니다. 파일 ${picks.length}개 중 ${ok}개만 붙었습니다.`);
    });
    dlg.showModal();
  }

  const NOTED = { '욕구사정 평가서': 1, '급여제공계획서': 1, '자격증 사본': 1, '건강검진 결과서': 1, '근로계약서': 1 };   // 다른 메뉴의 기록에서 불러오는 서류
  /* 서류 한 줄을 눌렀을 때: 그 서류에 적힌 내용과 붙인 파일을 바로 보여 준다 */
  const dot = (d) => (d ? String(d).replace(/-/g, '.') : ''), won = (n) => (n || n === 0 ? `${LTC.fmt(n)}원` : ''), labelOf = (l, id) => ((l || []).find((x) => x.id === id) || {}).label || '';
  function view(person, type, name, did, no) {
    const S = store.data, C = type === 'client', same = (person.docs || []).filter((x) => x.name === name).sort((a, b) => String(b.date).localeCompare(String(a.date))); let steps = null, back = no || 0;
    const step = (list, label) => { back = Math.min(back, Math.max(0, list.length - 1)); steps = LTC.steps ? LTC.steps(list, list.length ? back : -1, label, (x, i) => view(person, type, name, '', i)) : null; return list[back]; };   // 이전·다음: 최근 것이 0
    const own = same.length > 1 && !NOTED[name] && name !== '장기요양인정서'; if (own && no === undefined) back = Math.max(0, same.findIndex((x) => x.id === did));
    const d = own ? step(same, (x) => dot(x.date) || '날짜 없음') : back && no !== undefined ? null : same.find((x) => x.id === did) || same[0] || null, auto = D.link(person, type, S).find((x) => x.name === name) || null;
    const files = [], addF = (r) => { if (r && r.file) [r.file].concat(r.more || []).forEach((f) => { if (f.path && !files.some((x) => x.path === f.path)) files.push(f); }); }; addF(d);
    const notes = (ty) => ((C ? S.notes : S.snotes) || []).filter((r) => r.clientId === person.id && r.type === ty).sort((a, b) => b.date.localeCompare(a.date)), forms = (...f) => (S.formDocs || []).filter((x) => f.includes(x.fid) && x.pid === person.id).sort((a, b) => String(b.at).localeCompare(String(a.at)))[0];
    const acts = [], facts = []; let paper = '', say = ''; const saved = (x) => { if (!x) return; paper = (LTC.formPapers && LTC.formPapers.saved(x, S)) || ''; if (!paper) acts.push(['서식 모음에서 보기', () => LTC.ui.goTo(link(`forms?f=${x.fid}&p=${encodeURIComponent(person.id)}`))]); };
    const note = (ty) => { const all = notes(ty), days = [...new Set(all.map((x) => x.date))], day = step(ty === 'plan' ? days : all, (x) => dot(x.date || x)), l = ty === 'plan' ? all.filter((x) => x.date <= day) : [], r = ty === 'plan' ? l[0] : day; if (!r) return; const each = ty === 'plan' ? LTC.notes.TYPES.plan.kinds.map((k) => l.find((x) => x.kind === k)).filter(Boolean) : [r]; each.forEach(addF); if (LTC.papers) paper = each.map((x) => (ty === 'plan' && x.form ? LTC.papers.planSheet(x, S) : LTC.papers.note(x, S))).join(''); acts.push([`${LTC.notes.TYPES[ty].label} 열기`, () => LTC.notesUI.open(type, person.id, ty, r.id)]); };
    if (C && name === '장기요양급여 이용계약서') { const has = LTC.pact.list(S, person.id).length; if (has || !files.length) { LTC.pactUI.open(person.id); return; } acts.push(['계약서 쓰기', () => LTC.pactUI.open(person.id), 'main']); saved(forms('c-standard')); }
    else if (C && name === '장기요양인정서') { const l = LTC.terms ? LTC.terms.list(person, 'grade').slice().reverse() : [], q = step(l, (x) => (x.from ? `${dot(x.from)}부터` : '처음 것')), t = back ? q : null;
      facts.push(['수급자', person.name], ['생년월일', dot(person.birth)], ['인정번호', t ? LTC.ui.certText(t.no || person.no, t.seq, t.sn) : LTC.ui.certText(person.no, numOf(d && d.num).issueNo || person.issueNo, numOf(d && d.num).seqNo)], ['등급', labelOf(LTC.GRADES, t ? t.grade : person.grade)], ['유효기간', t ? `${dot(t.from) || '?'} ~ ${dot(t.full || t.to) || '?'}` : person.certFrom || person.certTo ? `${dot(person.certFrom) || '?'} ~ ${dot(person.certTo) || '?'}` : '']); if (!t) facts.push(['본인부담', (LTC.COPAY[person.copay] || {}).label || '']); if (t) { if (t.full && t.full !== t.to) facts.push(['실제 쓴 기간', `${dot(t.from) || '?'} ~ ${dot(t.to)}`]); if (t.src) facts.push(['근거', t.src]); same.filter((x) => (x.until && x.until === (t.full || t.to)) || (x.date && t.from && x.date <= t.from && x.date > LTC.terms.move(t.from, -90))).forEach(addF); } }
    else if (C && name === '개인별장기요양이용계획서') { const p = (person.nplans || []).slice(-1)[0]; facts.push(['수급자', person.name], ['인정번호', numOf(d && d.num).issueNo ? LTC.ui.certText(person.no, numOf(d.num).issueNo, numOf(d.num).seqNo) : LTC.ui.certText(person.no, person.issueNo, person.seqNo)], ['등급', labelOf(LTC.GRADES, person.grade)], ['유효기간', person.certTo ? `${dot(person.certFrom) || '?'} ~ ${dot(person.certTo)}` : ''], ['본인부담', (LTC.COPAY[person.copay] || {}).label || '']); if (p) facts.push(['공단에 통보한 계획', `${dot(p.at)} 작성${p.sent ? `, ${dot(p.sent)} 통보` : ''}`, 1]); }
    else if (C && name === D.EQUIP) { const e = person.equipCert; facts.push(['발행일', e ? dot(e.date) : ''], ['적용 기간', e ? `${dot(e.from) || '?'} ~ ${dot(e.until)}` : '']); (e && e.limits || []).forEach((x) => facts.push(['연 한도액', `${dot(x.from)} ~ ${dot(x.to || x.until)}${x.amount || x.limit ? ` ${won(x.amount || x.limit)}` : ''}`])); acts.push(['품목 보기', () => LTC.ui.goTo(link(`equip?sel=${encodeURIComponent(person.id)}`))]); }
    else if (name === AGREE && LTC.consent && (LTC.consent.list(S, type, person.id).length || (!files.length && !forms(C ? 'c-privacy' : 's-privacy')))) { LTC.consent.open(type, person.id); return; }
    else if (name === AGREE) { saved(C ? forms('c-agree', 'c-privacy') : forms('s-agree', 's-privacy')); acts.push(['동의서 새로 받기', () => LTC.consent.open(type, person.id, '', true)]); }
    else if (C && name === '욕구사정 평가서') note('need'); else if (C && name === '급여제공계획서') note('plan');
    else if (!C && name === '자격증 사본') note('cert'); else if (!C && name === '건강검진 결과서') note('health');
    else if (!C && name === '근로계약서') { const b = ((S.org || {}).laborSigned) || {}, y = step(Object.keys(b).filter((k) => b[k] && b[k][person.id]).sort().reverse(), (k) => `${k}년`); if (y) facts.push(['계약 연도', `${y}년`], ['서명한 날', dot(String(b[y][person.id].at || '').slice(0, 10))]); acts.push(['근로계약서 보기', () => LTC.ui.goTo(link(`labor?p=${encodeURIComponent(person.id)}`))]); }
    if (d) facts.push(['작성일(받은 날)', dot(d.date)], ...(d.until ? [['유효기간 끝', dot(d.until)]] : []), ...(d.sign ? [['서명', signLabel(d.sign)]] : []), ...(d.num && !numOf(d.num).issueNo ? [['발행번호', d.num]] : []), ...(d.where ? [['보관 위치', d.where]] : []), ...(d.memo ? [['메모', d.memo, 1]] : []));
    else if (auto && !facts.length && !paper) facts.push(['날짜', dot(auto.date)], ['확인한 곳', auto.where]);
    if (WRITE[type][name] && !paper && !acts.length) acts.push([WRITE[type][name][0], () => WRITE[type][name][1](person.id), 'main']);
    if (!files.length) say = paper ? '' : '붙인 파일이 없습니다. 파일 올리기로 PDF나 사진을 넣으면 여기서 바로 보입니다.';
    if (LTC.up) acts.push(['파일 올리기', () => LTC.up.pick({ who: type, kind: UP[type][name] || '', pid: person.id, accept: '.pdf,image/*' })]);
    if (d) acts.push(['대장 고치기', () => open(person, type, d)]);
    LTC.docView.open({ title: `${person.name || ''} ${name}`, facts, paper, files, say, acts, steps });
  }

  // 서류 탭 안의 단추. 처리했으면 true
  function click(e) {
    const b = e.target.closest('[data-dfilt], [data-dnew], [data-dedit], [data-dskip], [data-dback], [data-dview], [data-dup], [data-dwrite]'), box = b && b.closest('.docs');
    if (!b || !box) return false;
    const type = box.dataset.dtype, person = (type === 'client' ? store.data.clients : store.data.staff).find((x) => x.id === box.dataset.downer), d = b.dataset;
    if (!person) return true;
    if (d.dwrite) WRITE[type][d.dwrite][1](person.id);
    else if (d.dup !== undefined) LTC.up.pick({ who: type, kind: d.dup, pid: person.id, accept: '.pdf,image/*' });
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
