/* 개인정보 동의서 창: 동의서가 그대로 열리고, 수정을 누르면 항목마다 동의를 고르고 서명을 받는다. formDocs에 { fid, on, ag: {…} }로 남는다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {}, isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || ''), t = (v, n) => String(v === undefined || v === null ? '' : v).trim().slice(0, n || 60), sig = (d) => (/^[ML\d ]{4,9000}$/.test(d || '') ? d : '');
  const NAME = '개인정보 수집·이용 동의서', HOW = ['대면', '전화', '우편', '문자·이메일'];
  /* 종이에 나오는 차례대로: [이름, 꼭 필요한지] */
  const ASK = { client: [['개인정보 수집·이용', 1], ['민감정보(건강) 처리', 1], ['제3자 제공', 0], ['사진·영상', 0], ['소식 알림톡·문자', 0]], staff: [['개인정보 수집·이용', 1], ['민감정보(검진·감염병)', 1], ['범죄경력 조회', 1], ['제3자 제공(담당 안내)', 0]] };
  const FID = { client: 'c-agree', staff: 's-agree' };
  const list = (data, type, pid) => ((data || {}).formDocs || []).filter((d) => d.fid === FID[type] && d.pid === pid).sort((a, b) => String(b.at).localeCompare(String(a.at)));
  /* 종이의 체크 칸은 항목마다 [동의, 동의하지 않음] 두 개씩 차례로 있다 */
  const toOn = (type, pick) => ASK[type].flatMap((_, i) => (pick[i] === 'y' ? [i * 2] : pick[i] === 'n' ? [i * 2 + 1] : []));
  const toPick = (type, on) => ASK[type].map((_, i) => ((on || []).includes(i * 2) ? 'y' : (on || []).includes(i * 2 + 1) ? 'n' : ''));
  function clean(x) {
    const p = x || {}, out = {}; ['told', 'signed', 'copy'].forEach((k) => { if (isDate(p[k])) out[k] = p[k]; }); ['name', 'guardian', 'rel', 'heardBy', 'officer', 'toldBy'].forEach((k) => { if (t(p[k])) out[k] = t(p[k]); }); if (t(p.memo)) out.memo = t(p.memo, 500);
    if (HOW.includes(p.how)) out.how = p.how; out.heard = !!(out.told && p.heard !== false); ['sgC', 'sgG'].forEach((k) => { if (sig(p[k])) out[k] = sig(p[k]); }); if (p.paper && out.signed) out.paper = true; else if (p.app && out.signed && !out.sgC && !out.sgG) out.app = true; return out;
  }
  /* 저장해도 되는지. 되면 빈 글 */
  const bad = (type, pick, a) => (pick.some((v) => !v) ? `'${ASK[type][pick.findIndex((v) => !v)][0]}'의 동의 여부를 골라 주세요.` : (a.sgC || a.sgG || a.signed) && !a.told ? '설명한 날을 넣어 주세요.' : (a.sgC || a.sgG || a.signed) && !a.heard ? "'설명을 들었습니다.'에 체크한 뒤 서명을 받아 주세요." : (a.sgC || a.sgG) && !a.signed ? '서명한 날을 넣어 주세요.' : a.signed && a.told > a.signed ? '설명한 날이 서명한 날보다 늦습니다.' : a.signed && !a.sgC && !a.sgG && !a.paper && !a.app ? '화면에 서명을 받거나, 서명방법을 골라 주세요.' : '');
  LTC.consent = { NAME, ASK, FID, HOW, list, toOn, toPick, clean, bad };
  if (typeof module !== 'undefined' && module.exports) { module.exports = LTC; return; }

  const { store } = LTC, S = () => LTC.signPad, today = () => new Date().toLocaleDateString('sv'), stamp = () => new Date().toLocaleString('sv').slice(0, 16), dot = (d) => (d ? d.replace(/-/g, '.') : '');
  LTC.consent.open = (type, pid, id, fresh) => LTC.ui.gate(type === 'client' ? 'board?g=c-docs' : 'board?g=s-docs', () => openIn(type, pid, id, fresh));
  const openIn = (type, pid, id, fresh) => {
    const { esc, toast, render, select } = LTC.ui, C = type === 'client', c = store.data[C ? 'clients' : 'staff'].find((x) => x.id === pid), dlg = document.getElementById('dlg'); if (!c || !dlg) return; if (dlg.open) dlg.close(); dlg.classList.remove('big');
    const all = list(store.data, type, pid), doc = fresh ? null : all.find((d) => d.id === id) || all[0] || null, a = doc ? doc.ag || { heard: true } : { name: c.name, guardian: C ? c.guardian : '', rel: C ? c.guardianRel : '', how: '대면', heardBy: C ? c.guardian || c.name : c.name, officer: (store.data.org || {}).owner }, pick = toPick(type, doc ? doc.on : []), files = (c.docs || []).filter((d) => d.name === NAME && d.file).flatMap((d) => [d.file].concat(d.more || []));
    const by = store.data.staff.filter((s) => s.id === a.toldBy || (!s.leave && ['social', 'director'].includes(s.job))).map((s) => [s.id, s.name]);
    const F = (label, inner, cls) => `<label class="f${cls ? ` ${cls}` : ''}">${label}${inner}</label>`, text = (n, v) => `<input type="text" name="${n}" value="${esc(v || '')}" maxlength="60">`, date = (n, v) => `<input type="date" name="${n}" value="${esc(v || '')}" max="2099-12-31">`, box = (n, on, l) => `<label class="ck"><input type="checkbox" name="${n}"${on ? ' checked' : ''}> ${l}</label>`;
    const kept = (who, own) => (!own && doc && doc.held && LTC.signs && LTC.signs.old(doc, store.data) ? LTC.signs.by(store.data, who, pid, a.signed, true) : '');
    dlg.innerHTML = `<form method="dialog" class="win pc-win" novalidate><div class="body"><h2 id="dlg-title">${esc(c.name || '')} 개인정보 동의서${doc ? '' : ' 쓰기'}</h2>
      ${all.length > 1 || (all.length && !doc) ? `<div class="pc-list" role="group" aria-label="지난 동의서">${all.map((d) => `<button type="button" class="btn small" data-pc="${d.id}" aria-pressed="${!!doc && d.id === doc.id}">${dot((d.ag || {}).signed || String(d.at).slice(0, 10))}</button>`).join('')}</div>` : ''}
      ${doc && doc.held && a.fill ? `<p class="hint ag-fill">서명받은 동의서를 옮겨 적은 것입니다. ${C ? '계약일' : '입사일'}로 채웠습니다. 고르는 항목과 1부 드린 날은 받은 동의서를 보고 적으세요.</p>` : ''}<h3>설명</h3><div class="grid">${F('설명한 날', date('told', a.told))}${F('설명한 사람', select([['', '고르기']].concat(by), a.toldBy || '', { name: 'toldBy' }))}${F('방법', select(HOW.map((h) => [h, h]), a.how || '대면', { name: 'how' }))}${F('들은 분', text('heardBy', a.heardBy))}</div>
      <h3>항목마다 동의</h3><p class="cs-all"><button type="button" class="btn small" data-csall>꼭 필요한 항목 모두 동의</button> <span class="hint">나머지는 하나씩 여쭙고 고릅니다. 동의하지 않아도 서비스에 불이익이 없습니다.</span></p>
      <div class="cs-t">${ASK[type].map(([l, must], i) => `<div role="radiogroup" aria-label="${l}"><b>${l}</b><small>${must ? '꼭 필요' : '선택'}</small>${[['y', '동의'], ['n', '동의하지 않음']].map(([v, x]) => `<label class="ck"><input type="radio" name="ask${i}" value="${v}"${pick[i] === v ? ' checked' : ''}> ${x}</label>`).join('')}</div>`).join('')}</div>
      <h3>서명</h3>${box('heard', a.heard !== false || !a.told, '<b>설명을 들었습니다.</b>')}<div class="sg-row">${S().pad('c', C ? '수급자' : '직원', a.sgC, kept(C ? 'client' : 'staff', a.sgC))}${C ? S().pad('g', '보호자', a.sgG, kept('guard', a.sgG)) : ''}</div>
      <div class="grid">${F(C ? '수급자 이름' : '직원 이름', text('name', a.name || c.name))}${F('서명한 날', date('signed', a.signed))}${C ? F('보호자 이름', text('guardian', a.guardian)) + F('보호자 관계', text('rel', a.rel)) : ''}${F('1부 드린 날', date('copy', a.copy))}${S().way(a)}${F('개인정보 보호책임자', text('officer', a.officer))}${F('비고', text('memo', a.memo))}</div></div>
      <div class="foot">${doc ? '<button type="button" class="btn danger" id="pc-del">지우기</button>' : ''}<button type="submit" class="btn main">저장</button>${files.length ? `<button type="button" class="btn" id="pc-file">붙인 파일 ${files.length}개 보기</button>` : ''}${doc ? '<button type="button" class="btn" id="pc-print">인쇄</button><button type="button" class="btn" id="pc-new">새로 받기</button>' : ''}<button type="button" class="btn" id="pc-x">닫기</button></div></form>`;
    if (doc && LTC.steps) dlg.querySelector('form').steps = LTC.steps(all, all.indexOf(doc), (d) => dot((d.ag || {}).signed || String(d.at).slice(0, 10)), (d) => openIn(type, pid, d.id));
    const form = dlg.querySelector('form'), g = (n) => form.elements.namedItem(n), val = (n) => { const e = g(n); return e ? String(e.value || '').trim() : ''; };
    form.dataset.paperName = '동의서'; form.paper = () => LTC.formPapers.saved(doc || { fid: FID[type], pid, on: toOn(type, pick), ag: clean(a) }, store.data);
    const heard = () => form.querySelectorAll('.sg-pad').forEach((e) => e.classList.toggle('off', !g('heard').checked)); heard(); g('heard').addEventListener('change', heard);
    S().pads(form, () => { if (!val('signed')) g('signed').value = today(); if (!val('told')) g('told').value = val('signed'); });
    form.addEventListener('click', async (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.pc) LTC.consent.open(type, pid, b.dataset.pc); else if (b.id === 'pc-new') LTC.consent.open(type, pid, '', true); else if (b.id === 'pc-x') dlg.close(); else if (b.id === 'pc-file') LTC.docView.files(files, `${c.name} 동의서 파일`);
      else if (b.dataset.csall !== undefined) ASK[type].forEach(([, must], i) => { if (must) form.querySelector(`[name=ask${i}][value=y]`).checked = true; });
      else if (b.id === 'pc-print') LTC.print.open({ title: `${c.name} 개인정보 동의서 인쇄`, sign: false, jobs: () => [() => form.paper()] });
      else if (b.dataset.sgx) { const o = form.querySelector(`[data-sg="${b.dataset.sgx}"]`); o.querySelector('path').setAttribute('d', ''); o.querySelector('.sg-hint').hidden = false; }
      else if (b.id === 'pc-del') { if (!(await LTC.links.ask({ title: `${c.name} 개인정보 동의서를 지울까요?`, sections: LTC.links.any(store.data, doc), note: '서명까지 함께 지워집니다. 붙인 파일은 그대로 남습니다.' }))) return; store.data.formDocs = store.data.formDocs.filter((d) => d.id !== doc.id); store.save(); dlg.close(); render(); toast('동의서를 지웠습니다.'); }
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault(); if (form.classList.contains('rd') && !form.classList.contains('rd-part')) return;
      const got = ASK[type].map((_, i) => (form.querySelector(`[name=ask${i}]:checked`) || {}).value || ''), n = clean({ told: val('told'), toldBy: val('toldBy'), how: val('how'), heardBy: val('heardBy'), heard: g('heard').checked, name: val('name'), guardian: val('guardian'), rel: val('rel'), signed: val('signed'), sgC: S().signOf(form, 'c'), sgG: C ? S().signOf(form, 'g') : '', copy: val('copy'), paper: S().wayOf(form) === 'paper', app: S().wayOf(form) === 'app', officer: val('officer'), memo: val('memo') }), no = bad(type, got, n); if (no) { toast(no); return; }
      const l = store.data.formDocs = store.data.formDocs || [], old = doc && l.find((d) => d.id === doc.id), put = { at: stamp(), on: toOn(type, got), ag: n };
      if (old) { delete old.text; Object.assign(old, put); } else l.push(Object.assign({ id: store.id(), fid: FID[type], pid }, put));
      store.save(); dlg.close(); render(); toast(n.signed ? '동의서를 저장했습니다.' : '동의서를 저장했습니다. 서명은 아직 받지 않았습니다.');
    });
    dlg.showModal();
  };
})(typeof window !== 'undefined' ? window : globalThis);
