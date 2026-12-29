/* 직원 목록과 등록 창 */
(() => {
  const LTC = window.LTC, { store, num, JOBS, SERVICES } = LTC;
  const { app, $, bar, finder, esc, start, render, select, number, payText, payNote, contractName, periodText, toast, empty, notices, oldInsNotice, link } = LTC.ui;
  const { insText } = LTC.form;
  const jobLabel = (id) => (JOBS.find((j) => j.id === id) || JOBS[0]).label;

  let todo = {}; // 직원마다 직원 정보에서 고치거나 확인할 일
  let wantEdit = new URLSearchParams(location.search).get('edit') || ''; // 다른 화면에서 넘어와 바로 고칠 직원
  let view = 'now'; // now 재직, left 퇴사, all 전체

  /* ---------- 명단과 상세: 왼쪽에서 고르면 오른쪽에 전 과정과 이달 근무·급여가 나온다 ---------- */
  const SF = LTC.staffFlow;
  let mode = 'list', sel = '', stab = 'sum';
  { const q = new URLSearchParams(location.search); if (q.get('sel')) sel = q.get('sel'); if (q.get('tab')) stab = q.get('tab'); if (q.get('mode') === 'table') mode = 'table'; if (q.get('many')) window.addEventListener('load', () => setTimeout(() => openMany(), 300)); }
  const today = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  const PILL = { err: ['err', '수정 필요'], warn: ['warn', '확인 필요'], ok: ['ok', '갖춤'], end: ['gray', '퇴사'] };
  const modeChips = () => `<span class="chips no-print" role="group" aria-label="보는 방식" style="margin:0 0 0 auto" hidden><button type="button" class="btn small" data-smode="list" aria-pressed="${mode === 'list'}">명단과 상세</button><button type="button" class="btn small" data-smode="table" aria-pressed="${mode === 'table'}">표로 보기 · 여러 명 고치기</button></span>`;
  // 급여 계산에서 나온 알림과 전 과정 할 일을 함께 본다
  const statusOf = (s, t) => { const base = SF.status(s, t), w = todo[s.id] || []; return base === 'end' ? 'end' : base === 'err' || w.some((x) => x.level === 'error') ? 'err' : base === 'warn' || w.length ? 'warn' : 'ok'; };

  function staffDetail(s, ym, at, m, t) {
    const st = SF.states(s, t), p = m.pays.find((x) => x.staff.id === s.id), age = LTC.ageAt(s, ym);
    const td = (todo[s.id] || []).map((w) => ({ level: w.level === 'error' ? 'err' : 'warn', text: w.text })).concat(SF.todos(s, t));
    const now = Object.values(LTC.termsAt(s, ym)).filter((c) => LTC.contractKey(c) !== 'base' || num(c.hourly) || num(c.monthly));
    const meta = [jobLabel(s.job), SERVICES[s.unit || 'care'].label, age === null ? '' : `만 ${age}세`, s.join ? `입사 ${esc(s.join)}` : '입사일 없음', s.join || s.longevityFrom ? `근속 ${LTC.serviceMonths(s, ym)}개월` : '', s.leave ? `${esc(s.leave)} 퇴사` : ''].filter(Boolean).join(' · ');
    return `<header class="cl-head"><div><h2>${esc(s.name)}</h2></div>
        <div class="actions no-print"><button type="button" class="btn small" data-proof="${s.id}">${s.leave ? '경력증명서' : '재직증명서'}</button><button type="button" class="btn small" data-detail="${s.id}">상세 보기</button><button type="button" class="btn small" data-edit="${s.id}">기본정보 수정</button></div></header>
      ${(() => { const kv = (k, v) => `<div><dt>${k}</dt><dd>${v || '–'}</dd></div>`;
        return `<div class="pwrap"><dl class="pinfo c6">${kv('직종', jobLabel(s.job))}${kv('담당 급여', SERVICES[s.unit || 'care'].label)}${kv('생년', s.birth ? `${esc(s.birth)}${age === null ? '' : ` <span class="hint">만 ${age}세</span>`}` : '')}${kv('연락처', esc(LTC.phone(s.slipPhone || s.phone || '')))}${kv('입사일', s.join ? `${esc(s.join)}${s.join || s.longevityFrom ? ` <span class="hint">근속 ${LTC.serviceMonths(s, ym)}개월</span>` : ''}` : '')}${kv('퇴사일', [esc(s.leave || ''), (s.past || []).length ? `<span class="hint">이전 ${s.past.map((p) => `${esc(p.join)}~${esc(p.leave)}`).join(', ')}</span>` : ''].filter(Boolean).join(' '))}<div class="s3"><dt>계좌</dt><dd>${s.account ? `${esc((LTC.BANKS.find((x) => x[0] === s.bank) || [])[1] || s.bank || '')} ${esc(s.account)}` : '–'}</dd></div><div class="s3"><dt>4대보험</dt><dd>${insText(s, at) || '–'}</dd></div><div class="wide"><dt>주소</dt><dd>${esc(s.address || '') || '–'}</dd></div>${(() => { const info = LTC.clientFlow ? LTC.clientFlow.staffInfo(s.id, store.data.months, ym) : null, nm = (id) => (store.data.clients.find((c) => c.id === id) || {}).name || '이름 없음', sv = (g) => (g.service === 'family' ? `가족요양 ${g.code}분` : g.service === 'care' ? `요양 ${g.code}분` : g.service === 'bath' ? '목욕' : (SERVICES[g.service] || {}).label || g.service);
          return `<div class="wide"><dt>담당 수급자</dt><dd>${info ? info.items.map((g) => `${esc(nm(g.clientId))} <span class="hint">(${esc(sv(g))} · ${g.count}회)</span>`).join(', ') + ` <span class="hint">— ${LTC.ui.monthLabel(info.ym)} 청구자료 기준</span>` : '– <span class="hint">청구내역을 올리면 저절로 채워집니다</span>'}</dd></div>`; })()}</dl></div>`; })()}
      <ol class="stages line" aria-label="전 과정 단계">${st.map((x, i) => `<li><button type="button" class="stage ${x.state}" data-sstage="${x.id}" title="${esc(x.date || { now: '지금 할 차례', due: '다시 할 때' }[x.state] || '기록 없음')} · ${esc(x.hint)}"><span>${i + 1}. ${x.label}</span></button></li>`).join('')}</ol>
      ${td.length ? `<ul class="cl-todo">${td.map((x) => `<li class="${x.level}">${esc(x.text)}</li>`).join('')}</ul>` : '<div class="cl-todo"></div>'}
      <div class="chips no-print" role="group" aria-label="상세 내용">${[['sum', '한눈에'], ['pay', '급여계약'], ['care', '상담·교육·검진'], ['docs', '서류']].map(([k, label]) => `<button type="button" class="btn small" data-stab="${k}" aria-pressed="${stab === k || (k === 'sum' && stab === 'info')}">${label}</button>`).join('')}</div>
      ${false ? (() => { const bank = (LTC.BANKS.find((x) => x[0] === s.bank) || [])[1] || '', dl = (rows) => `<dl class="dl2">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v || '<span class="hint">없음</span>'}</dd></div>`).join('')}</dl>`;
        return `<div class="dgrid"><section class="dcard"><h3>인적사항 · 재직 정보</h3>${dl([['성명', esc(s.name)], ['직종', jobLabel(s.job)], ['태어난 달', s.birth ? `${esc(s.birth)}${age === null ? '' : ` (만 ${age}세)`}` : ''], ['명세서 수신 휴대전화', esc(LTC.phone(s.slipPhone))], ['주소', esc(s.address || '')], ['담당 급여 유형', SERVICES[s.unit || 'care'].label], ['입사일', esc(s.join || '')], ['퇴사일', esc(s.leave || '')], ...((s.past || []).length ? [['이전 근무', s.past.map((p) => `${esc(p.join)} ~ ${esc(p.leave)}`).join('<br>')]] : [])])}</section>
          <section class="dcard"><h3>급여 지급 계좌 · 4대보험</h3>${dl([['은행', esc(bank)], ['계좌번호', esc(s.account || '')], ['4대보험', insText(s, at)]])}<p class="hint">고칠 때는 위의 ‘기본정보 수정’을 누르세요.</p></section></div>`; })()
      : stab === 'pay' ? `<div class="dgrid"><section class="dcard"><h3>급여계약</h3>
          ${now.length ? `<dl class="dl2">${now.map((c) => `<div><dt>${LTC.contractKey(c) === 'base' ? '기본 계약' : esc(contractName(c))}</dt><dd><strong>${payText(c)}</strong><br><span class="hint">${payNote(c)}</span></dd></div>`).join('')}</dl>` : '<p class="neg">급여계약이 없습니다.</p>'}
          <p class="hint">금액과 템플릿은 <a href="${link('contracts')}">급여계약</a>에서 고치고, 근로계약서 출력·발송·서명 확인도 그 화면에서 합니다.</p></section>
          <section class="dcard"><h3>${LTC.ui.monthLabel(ym)} 근무·급여</h3>
          ${p && (p.gross || p.workedHours) ? `<dl class="dl2"><div><dt>근무시간</dt><dd>${LTC.fmt(Math.round(p.workedHours * 10) / 10)}시간</dd></div><div><dt>지급총액</dt><dd>${LTC.ui.won(p.gross)}</dd></div><div><dt>공제총액</dt><dd>${LTC.ui.won(p.gross - p.net)}</dd></div><div><dt>실수령액</dt><dd><strong>${LTC.ui.won(p.net)}</strong></dd></div></dl>
            <p class="hint"><a href="${link('payslip')}?id=${encodeURIComponent(s.id)}">임금명세서 보기</a></p>` : '<p class="hint">이달에 계산된 급여가 없습니다.</p>'}</section></div>`
      : stab === 'docs' ? LTC.docsUI.card(s, 'staff') + LTC.notesUI.card(s, 'staff', ['cert'])
      : stab === 'care' ? LTC.notesUI.card(s, 'staff', ['edu', 'health', 'talk']) + `<div class="dgrid"><section class="dcard"><h3>상담·교육·검진 기록</h3>
          <table class="flowlog" data-sort-keep><thead><tr><th scope="col">단계</th><th scope="col">한 날</th><th scope="col">메모</th><th scope="col"><span class="sr">기록</span></th></tr></thead>
          <tbody>${st.map((x, i) => (['recruit', 'train', 'consult', 'health', 'change'].includes(x.id) ? `<tr><th scope="row" class="nw">${i + 1}. ${x.label}</th><td class="nw">${x.date || '<span class="hint">–</span>'}</td><td>${esc(x.memo)}</td><td class="r"><button type="button" class="link no-print" data-sstage="${x.id}">${x.date ? '고치기' : '기록'}<span class="sr"> ${x.label}</span></button></td></tr>` : '')).join('')}</tbody></table></section>
          <section class="dcard"><h3>챙길 일</h3>${td.length ? `<ul class="cl-todo plain">${td.map((x) => `<li class="${x.level}">${esc(x.text)}</li>`).join('')}</ul>` : '<p class="hint">지금 챙길 일이 없습니다.</p>'}
          <p class="hint">분기 상담은 ${SF.CONSULT_DAYS}일, 건강검진은 1년이 지나면 알려 드립니다. 가장 최근에 한 날을 적어 두세요.</p></section></div>`
      : `<div class="dgrid"><section class="dcard"><h3>${LTC.ui.monthLabel(ym)} 근무·급여</h3>
          ${p && (p.gross || p.workedHours) ? `<dl class="dl2"><div><dt>근무시간</dt><dd>${LTC.fmt(Math.round(p.workedHours * 10) / 10)}시간</dd></div><div><dt>지급총액</dt><dd>${LTC.ui.won(p.gross)}</dd></div><div><dt>공제총액</dt><dd>${LTC.ui.won(p.gross - p.net)}</dd></div><div><dt>실수령액</dt><dd><strong>${LTC.ui.won(p.net)}</strong></dd></div></dl>
            <p class="hint"><a href="${link('payslip')}?id=${encodeURIComponent(s.id)}">임금명세서 보기</a></p>` : '<p class="hint">이달에 계산된 급여가 없습니다.</p>'}
          <h3 style="margin-top:16px">급여계약 · 4대보험</h3>
          <p>${now.map((c) => `<span class="line">${LTC.contractKey(c) === 'base' ? '' : esc(contractName(c)) + ' '}<strong>${payText(c)}</strong> <span class="hint">${payNote(c)}</span></span>`).join('') || '<span class="neg">계약 없음</span>'}</p>
          <p>${insText(s, at)}</p>
          <p class="hint">계약은 <a href="${link('contracts')}">급여계약</a>에서, 보험과 계좌는 ‘기본정보 수정’에서 고칩니다.</p></section>
        <section class="dcard"><h3>전 과정 기록</h3>
          <table class="flowlog" data-sort-keep><thead><tr><th scope="col">단계</th><th scope="col">한 날</th><th scope="col">메모</th><th scope="col"><span class="sr">기록</span></th></tr></thead>
          <tbody>${st.map((x, i) => `<tr><th scope="row" class="nw">${i + 1}. ${x.label}</th><td class="nw">${x.date || '<span class="hint">–</span>'}</td><td>${x.auto ? '<span class="hint">직원 정보에서 가져옴</span>' : esc(x.memo)}</td><td class="r">${x.auto ? '' : `<button type="button" class="link no-print" data-sstage="${x.id}">${x.date ? '고치기' : '기록'}<span class="sr"> ${x.label}</span></button>`}</td></tr>`).join('')}</tbody></table>
          <p class="hint">분기 상담은 ${SF.CONSULT_DAYS}일, 건강검진은 1년이 지나면 알려 드립니다. 교육 이수와 서류 보관은 다음에 더합니다.</p></section></div>`}`;
  }


  // 명단을 서비스 종류로 골라 보기 (아무것도 안 고르면 전체)
  const svcF = new Set(), SVCF = [['care', '요양'], ['family', '요양(가족)'], ['bath', '목욕']];
  const svcBoxes = () => `<div class="cl-svc no-print" role="group" aria-label="서비스 종류로 골라 보기"><label${svcF.size ? '' : ' class="on"'}><input type="checkbox" name="svcf" value=""${svcF.size ? '' : ' checked'}>전체</label>${SVCF.map(([k, l]) => `<label${svcF.has(k) ? ' class="on"' : ''}><input type="checkbox" name="svcf" value="${k}"${svcF.has(k) ? ' checked' : ''}>${l}</label>`).join('')}</div>`;
  document.addEventListener('change', (e) => {
    if (e.target.name !== 'svcf') return;
    if (!e.target.value) svcF.clear(); else if (e.target.checked) svcF.add(e.target.value); else svcF.delete(e.target.value);
    sel = ''; render();
  });

  function staffList(list, ym, at, m) {
    const t = today();
    const tools = `<div class="cl-tools"><button type="button" class="btn main cl-add no-print" data-edit="">직원 추가</button>${finder('staff', '이름 찾기')}${svcBoxes()}</div>`;
    const svcHit = (s) => !svcF.size || svcF.has(s.unit || 'care') || ((m && m.visits) || []).some((x) => { const v = x.v || x; return svcF.has(v.service) && (v.staffId === s.id || (v.service === 'bath' && v.staffId2 === s.id)); });
    list = list.filter(svcHit);
    if (!list.length) return `<div class="cl2" data-list><section class="cl-list" aria-label="직원 명단">${tools}<ul></ul></section><section class="cl-detail" aria-label="직원 상세">${LTC.ui.empty('고른 서비스를 맡은 직원이 없습니다.')}</section></div>`;
    if (!list.some((s) => s.id === sel)) sel = list[0].id;
    const cur = list.find((s) => s.id === sel);
    return `<div class="cl2" data-list><section class="cl-list" aria-label="직원 명단">${tools}
        <ul>${list.map((s) => { const k = statusOf(s, t); return `<li data-name="${esc(s.name)}"${s.id === sel ? ' class="on"' : ''}><button type="button" class="cl-row" data-ssel="${s.id}"${s.id === sel ? ' aria-current="true"' : ''}><span class="nm">${esc(s.name)}</span><span class="gr">${jobLabel(s.job)}</span><span class="tagc">${SERVICES[s.unit || 'care'].label}</span><span class="pill ${PILL[k][0]}">${PILL[k][1]}</span></button></li>`; }).join('')}</ul></section>
      <section class="cl-detail" aria-label="직원 상세">${staffDetail(cur, ym, at[cur.id], m, t)}</section></div>`;
  }

  function openStage(sid, stage) {
    const s = store.data.staff.find((x) => x.id === sid), st = SF.STAGES.find((x) => x.id === stage);
    if (!s || !st) return;
    if (st.auto === 'join') { open(sid); return; }
    if (st.auto === 'leave') { toast('퇴사일은 ‘표로 보기’에서 직원을 고른 뒤 ‘고른 것 퇴사 처리’로 넣습니다.'); return; }
    const rec = (s.flow || {})[stage] || {}, dlg = document.getElementById('dlg');
    dlg.classList.remove('big');
    dlg.innerHTML = `<form method="dialog" novalidate><div class="body"><h2 id="dlg-title">${esc(s.name)} · ${st.label}</h2>
      <p class="hint">${st.hint}을 적습니다.</p>
      <label class="f">한 날<input type="date" name="date" value="${esc(rec.date || '')}" max="2099-12-31"></label>
      <label class="f" style="margin-top:14px">메모<textarea name="memo" rows="3">${esc(rec.memo || '')}</textarea></label></div>
      <div class="foot">${rec.date ? '<button type="button" class="btn danger" id="s-clear">기록 지우기</button>' : ''}<button type="button" class="btn" id="s-cancel">취소</button><button type="submit" class="btn main">저장</button></div></form>`;
    const form = dlg.querySelector('form');
    form.addEventListener('click', (e) => {
      if (e.target.id === 's-cancel') dlg.close();
      if (e.target.id === 's-clear') { const flow = Object.assign({}, s.flow); delete flow[stage]; s.flow = flow; store.save(); dlg.close(); render(); toast('기록을 지웠습니다.'); }
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const date = form.elements.namedItem('date').value;
      if (!date) { toast('한 날을 넣어 주세요.'); return; }
      s.flow = Object.assign({}, s.flow, { [stage]: { date, memo: form.elements.namedItem('memo').value.trim() } });
      store.save(); dlg.close(); render(); toast('저장했습니다.');
    });
    dlg.showModal();
  }
  app.addEventListener('click', (e) => {
    if (LTC.docsUI.click(e) || LTC.notesUI.click(e)) return;
    const b = e.target.closest('[data-ssel], [data-smode], [data-sstage], [data-stab]');
    if (!b) return;
    if (b.dataset.sstage) { openStage(sel, b.dataset.sstage); return; }
    if (b.dataset.stab) stab = b.dataset.stab; else if (b.dataset.ssel) sel = b.dataset.ssel; else { mode = b.dataset.smode; LTC.ui.clearPicks('staff'); }
    render();
  });

  start(() => {
    const ym = LTC.ui.ym;
    const at = {};
    const m = LTC.ui.month();
    m.pays.forEach((p) => { if (p.workedHours) at[p.staff.id] = p.insured; });
    // 직원 정보에서 고칠 일이 있는 직원을 위로 올리고 붉은 글씨로 알린다
    todo = {};
    m.warnings.filter((w) => w.staffId && LTC.ui.pageOf(w) === 'staff').forEach((w) => { (todo[w.staffId] = todo[w.staffId] || []).push(w); });
    const everyone = store.data.staff.slice().sort((a, b) => (!!todo[b.id] - !!todo[a.id]) || (!!a.leave - !!b.leave) || a.name.localeCompare(b.name, 'ko'));
    // 퇴사일을 넣은 직원은 지우지 않고 퇴사 목록으로 옮겨 둔다. 지난 급여와 실적은 그대로 남는다
    const count = { now: everyone.filter((s) => !s.leave).length, left: everyone.filter((s) => s.leave).length, all: everyone.length };
    if (view === 'left' && !count.left) view = 'now';
    const list = everyone.filter((s) => view === 'all' || (view === 'left') === !!s.leave);
    const tabs = [['now', '재직'], ['left', '퇴사'], ['all', '전체']].map(([k, label]) => `<button type="button" class="btn small" data-view="${k}" data-key="view-${k}" aria-pressed="${view === k}">${label} ${count[k]}명</button>`).join('');
    { const ul0 = app.querySelector('.cl-list ul'), top0 = ul0 ? ul0.scrollTop : 0; if (ul0) setTimeout(() => { const ul1 = app.querySelector('.cl-list ul'); if (ul1) ul1.scrollTop = top0; }, 0); } /* 다시 그려도 명단은 보던 자리에 */
    app.innerHTML = `
      ${bar(mode === 'table' ? '직원 표로 고치기' : '직원 관리', '<button type="button" class="btn" id="dates">생년월·입사일 넣기</button><button type="button" class="btn" id="many" hidden>여러 명 추가</button>' + (mode === 'list' && list.length ? '' : '<button type="button" class="btn main" data-edit="">직원 추가</button>'))}${notices(LTC.ui.month())}${oldInsNotice()}
      ${everyone.length ? LTC.ui.kpis([['전체 재직 직원', `${count.now}명`], ['요양보호사', `${everyone.filter((s) => !s.leave && jobLabel(s.job) === '요양보호사').length}명`, '', 'plum'], ['그 밖의 직종', `${everyone.filter((s) => !s.leave && jobLabel(s.job) !== '요양보호사').length}명`, '', 'teal'], ['이번 달 입사', `${everyone.filter((s) => String(s.join || '').slice(0, 7) === ym).length}명`]]) : ''}
      ${missing(list, ym)}
      ${everyone.length ? `<div class="actions" style="margin-bottom:14px">${tabs}${modeChips()}</div>` : ''}
      ${everyone.length && !list.length ? empty('재직 중인 직원이 없습니다. 퇴사한 직원은 ‘퇴사’에서 볼 수 있습니다.') : ''}
      ${mode === 'list' && list.length ? staffList(list, ym, at, m) : list.length ? `<div data-list><div class="head"><p class="lead">${view === 'left' ? `퇴사한 직원 ${list.length}명. 지난 급여와 실적은 그대로 남아 있습니다.` : `직원 ${list.length}명. 금액을 올리거나 여러 명에게 같은 조건을 줄 때는 <a href="${link('contracts')}">급여계약</a>을 쓰세요.`}</p><div class="actions">${view === 'left' ? '<button type="button" class="btn small" id="rehire">고른 것 재입사</button><button type="button" class="btn small" id="rejoin">고른 것 퇴사 취소</button>' : '<button type="button" class="btn small" id="retire">고른 것 퇴사 처리</button>'}${LTC.ui.pickEdit('staff', '명')}${LTC.ui.pickDel('staff', '명')}${list.length > 8 ? finder('staff') : ''}</div></div>
        <div class="scroll"><table>
        <thead><tr><th scope="col" class="w0">${LTC.ui.pickAll('staff', list.map((s) => s.id))}</th><th scope="col">이름</th><th scope="col">담당</th><th scope="col" style="min-width:170px">급여계약</th><th scope="col">입사일</th><th scope="col" class="r">근속</th><th scope="col">${Number(ym.slice(5))}월 4대보험</th><th scope="col"><span class="sr">고치기</span></th></tr></thead>
        <tbody>${list.map((s) => row(s, ym, at[s.id])).join('')}</tbody></table></div></div>` : everyone.length ? '' : empty('등록한 직원이 없습니다. 이름과 시급(또는 월급)만 넣어도 계산할 수 있습니다. 엑셀 명단이 있으면 ‘여러 명 추가’로 한 번에 넣으세요.')}
      <dialog id="dlg" aria-labelledby="dlg-title"></dialog>`;
    if (wantEdit) { const e = wantEdit; wantEdit = ''; if (store.data.staff.some((x) => x.id === e)) setTimeout(() => open(e), 0); }
  });

  // 태어난 달이나 입사일이 없으면 나이와 입사일로 정하는 보험을 맞출 수 없다
  function missing(list, ym) {
    const now = list.filter((s) => !s.leave || s.leave.slice(0, 7) >= ym);
    const b = now.filter((s) => !s.birth).length, j = now.filter((s) => !s.join).length;
    if (!b && !j) return '';
    return `<div class="notice"><p>${[b && `태어난 달이 없는 직원 ${b}명`, j && `입사일이 없는 직원 ${j}명`].filter(Boolean).join(', ')}. 넣어야 나이와 입사일에 맞춰 국민연금, 고용보험, 장기근속 장려금을 계산합니다.</p><div class="actions"><button type="button" class="btn small" id="dates2">한꺼번에 넣기</button></div></div>`;
  }

  // 태어난 달과 입사일로 정해지는 보험
  function byAge(birth, join, ym) {
    const age = birth ? LTC.ageAt({ birth }, ym) : null, out = [];
    if (age === null) out.push('태어난 달이 없어 나이를 모름');
    else out.push(age >= 60 ? `만 ${age}세: 국민연금 안 뗌` : `만 ${age}세: 국민연금 대상`);
    if (birth && join && LTC.ageAt({ birth }, join.slice(0, 7)) >= 65) out.push('만 65세 지나 입사: 실업급여 제외');
    if (join && join.slice(0, 7) === ym && join.slice(8, 10) > '01') out.push('입사한 달은 국민연금·건강보험 안 뗌');
    if (!join) out.push('입사일이 없어 근속을 모름');
    return out.join(', ');
  }

  /* 재입사: 지난 근무 기간(입사일~퇴사일)을 남겨 두고 새 입사일로 다시 재직으로 만든다 */
  function openRehire() {
    const ids = LTC.ui.picked('staff'), dlg = $('#dlg');
    const people = store.data.staff.filter((s) => ids.includes(s.id) && s.leave);
    if (!people.length) { toast('재입사 처리할 직원을 먼저 고르세요.'); return; }
    const pad = (n) => String(n).padStart(2, '0'), d = new Date(), today = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const names = people.map((s) => s.name).sort((a, b) => a.localeCompare(b, 'ko'));
    dlg.innerHTML = `<form method="dialog" novalidate><div class="body"><h2 id="dlg-title">${people.length}명 재입사</h2>
      <p class="hint">${esc(names.slice(0, 12).join(', '))}${names.length > 12 ? ` 외 ${names.length - 12}명` : ''}</p>
      <label class="f" style="max-width:240px">재입사일<input type="date" name="join" value="${today}" required></label>
      <ul class="plain" style="margin-top:14px"><li>지난 근무 기간(입사일~퇴사일)은 ‘이전 근무’로 남고, 그때의 급여와 실적도 그대로입니다.</li><li>재입사한 달의 4대보험 신고서에 취득 신고가 나옵니다.</li><li>장기근속 장려금(공단)은 재입사일부터 다시 셉니다.</li><li>근속수당(센터)은 이전 근무 기간까지 더해 1년을 따집니다.</li><li>급여계약은 재입사일에 맞춰 급여계약에서 다시 확인하세요.</li></ul></div>
      <div class="foot"><button type="button" class="btn" id="cancel">취소</button><button type="submit" class="btn main">재입사</button></div></form>`;
    const form = $('form', dlg);
    $('#cancel', form).addEventListener('click', () => dlg.close());
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const join = form.elements.namedItem('join').value;
      if (!join) { toast('재입사일을 넣어 주세요.'); return; }
      let done = 0, skipped = 0;
      store.data.staff = store.data.staff.map((s) => {
        if (!people.some((p) => p.id === s.id)) return s;
        if (join <= s.leave) { skipped += 1; return s; }
        done += 1;
        return Object.assign({}, s, { past: (s.past || []).concat(s.join ? [{ join: s.join, leave: s.leave }] : []), join, leave: '', longevityFrom: '' });
      });
      LTC.ui.clearPicks('staff'); store.save(); dlg.close(); render();
      toast(`${done}명을 재입사 처리했습니다.${skipped ? ` 재입사일이 퇴사일보다 빠른 ${skipped}명은 그대로 두었습니다.` : ''}`);
    });
    dlg.classList.remove('big');
    dlg.showModal();
  }

  /* 퇴사 처리: 퇴사일만 넣는다. 직원 정보, 지난 급여, 방문 실적은 지우지 않는다 */
  function openRetire() {
    const ids = LTC.ui.picked('staff'), dlg = $('#dlg'), ym = LTC.ui.ym;
    const people = store.data.staff.filter((s) => ids.includes(s.id) && !s.leave);
    if (!people.length) { toast('퇴사 처리할 직원을 먼저 고르세요.'); return; }
    const pad = (n) => String(n).padStart(2, '0'), d = new Date();
    const today = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    // 지난달을 보고 있으면 그달 마지막 날, 아니면 오늘
    const first = ym < today.slice(0, 7) ? `${ym}-${pad(new Date(Number(ym.slice(0, 4)), Number(ym.slice(5)), 0).getDate())}` : today;
    const names = people.map((s) => s.name).sort((a, b) => a.localeCompare(b, 'ko'));
    dlg.innerHTML = `<form method="dialog" novalidate><div class="body"><h2 id="dlg-title">${people.length}명 퇴사 처리</h2>
      <p class="hint">${esc(names.slice(0, 12).join(', '))}${names.length > 12 ? ` 외 ${names.length - 12}명` : ''}</p>
      <label class="f" style="max-width:240px">퇴사일 (마지막으로 일한 날)<input type="date" name="leave" value="${first}" required></label>
      <ul class="plain" style="margin-top:14px"><li>직원 정보, 지난 급여, 방문 실적은 지우지 않습니다.</li><li>퇴사한 달은 퇴사일까지 계산하고, 그다음 달부터는 급여 계산에서 빠집니다.</li><li>퇴사한 달의 4대보험 신고서에 상실 신고가 나옵니다.</li><li>‘퇴사’ 목록에서 언제든 다시 볼 수 있고, 퇴사 취소도 할 수 있습니다.</li></ul></div>
      <div class="foot"><button type="button" class="btn" id="cancel">취소</button><button type="submit" class="btn main">퇴사 처리</button></div></form>`;
    const form = $('form', dlg);
    $('#cancel', form).addEventListener('click', () => dlg.close());
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const leave = form.elements.namedItem('leave').value;
      if (!leave) { toast('퇴사일을 넣어 주세요.'); return; }
      let done = 0, skipped = 0;
      store.data.staff = store.data.staff.map((s) => {
        if (!people.some((p) => p.id === s.id)) return s;
        if (s.join && leave < s.join) { skipped += 1; return s; }
        done += 1;
        return Object.assign({}, s, { leave });
      });
      LTC.ui.clearPicks('staff'); store.save(); dlg.close(); render();
      toast(`${done}명을 퇴사 처리했습니다.${skipped ? ` 퇴사일이 입사일보다 빠른 ${skipped}명은 그대로 두었습니다.` : ''}`);
    });
    dlg.classList.remove('big');
    dlg.showModal();
  }

  /* 고른 직원을 한꺼번에 고친다. 바꿀 항목만 체크하고 나머지는 그대로 둔다 */
  function openBulk() {
    const ids = LTC.ui.picked('staff'), ym = LTC.ui.ym, dlg = $('#dlg');
    const people = store.data.staff.filter((s) => ids.includes(s.id));
    if (!people.length) return;
    const names = people.map((s) => s.name).sort((a, b) => a.localeCompare(b, 'ko'));
    const row = (key, label, control, hint) => `<tr><td class="w0"><input type="checkbox" data-use="${key}" aria-label="${label} 바꾸기"></td><th scope="row">${label}${hint ? `<span class="sub">${hint}</span>` : ''}</th><td>${control}</td></tr>`;
    const pick = (name, options) => select(options, options[0][0], { name, 'data-for-use': name });
    dlg.innerHTML = `<form method="dialog" novalidate><div class="body"><h2 id="dlg-title">고른 ${people.length}명 고치기</h2>
      <p class="hint">${esc(names.slice(0, 12).join(', '))}${names.length > 12 ? ` 외 ${names.length - 12}명` : ''}</p>
      <p>바꿀 항목만 체크하세요. 체크하지 않은 항목은 직원마다 지금 값 그대로 둡니다.</p>
      <div class="scroll"><table class="bulk"><thead><tr><th scope="col" class="w0"><span class="sr">바꾸기</span></th><th scope="col">항목</th><th scope="col">바꿀 값</th></tr></thead><tbody>
        ${row('weekly', '주 소정근로시간', `<input type="text" inputmode="decimal" name="weekly" data-for-use="weekly" placeholder="예: 15" style="max-width:140px">`, '근로계약에 정한 주당 시간. 주휴수당과 신고서의 1주 소정근로시간에 씁니다. 4대보험 60시간은 실제 근무시간으로 봅니다.')}
        ${row('ei', '고용보험 실업급여', pick('ei', [['off', '제외 (만 65세 지나 입사)'], ['on', '적용']]))}
        ${row('np', '국민연금', pick('np', [['auto', '자동 판단 (60시간, 만 60세)'], ['keep', '60시간 미만, 만 60세 이상도 적용'], ['off', '제외']]))}
        ${row('hi', '건강보험, 장기요양보험', pick('hi', [['auto', '자동 판단 (60시간)'], ['keep', '60시간 미만도 적용'], ['off', '제외']]))}
        ${row('wc', '산재보험', pick('wc', [['on', '적용'], ['off', '제외']]))}
        ${row('severance', '퇴직금 적립', pick('severance', [['on', '적립'], ['off', '적립 안 함']]))}
        ${row('longevity', '장기근속 장려금 자동 계산', pick('longevity', [['auto', '자동 계산'], ['none', '넣지 않음']]))}
        ${row('job', '직종', pick('job', JOBS.map((j) => [j.id, j.label])))}
        ${row('unit', '담당 급여 유형', pick('unit', Object.entries(SERVICES).filter(([k]) => k !== 'family').map(([k, v]) => [k, v.label])))}
        ${row('join', '입사일', '<input type="date" name="join" data-for-use="join" style="max-width:200px">')}
        ${row('leave', '퇴사일', '<input type="date" name="leave" data-for-use="leave" style="max-width:200px">', '비우고 체크하면 퇴사일을 지웁니다.')}
      </tbody></table></div>
      <p class="hint">마감하지 않은 달의 급여는 바뀐 값으로 다시 계산합니다.</p></div>
      <div class="foot"><button type="button" class="btn" id="cancel">취소</button><button type="submit" class="btn main" id="save" disabled>저장</button></div></form>`;
    const form = $('form', dlg), el = (name) => form.elements.namedItem(name);
    const uses = () => Array.from(form.querySelectorAll('[data-use]')).filter((b) => b.checked).map((b) => b.dataset.use);
    const sync = () => { const n = uses().length; $('#save', form).disabled = !n; $('#save', form).textContent = n ? `${people.length}명의 ${n}개 항목 저장` : '저장'; };
    // 값을 건드리면 그 항목을 바꾸는 것으로 본다
    form.addEventListener('input', (e) => { const k = e.target.dataset.forUse; if (k) form.querySelector(`[data-use="${k}"]`).checked = true; sync(); });
    form.addEventListener('change', sync);
    $('#cancel', form).addEventListener('click', () => dlg.close());
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const use = uses(), has = (k) => use.includes(k);
      if (has('join') && !el('join').value) { el('join').focus(); toast('입사일을 넣어 주세요.'); return; }
      const weekly = Math.max(0, num(el('weekly').value));
      if (has('weekly') && weekly > 52) { el('weekly').focus(); toast('주 소정근로시간은 52시간까지 넣을 수 있습니다.'); return; }
      let skipped = 0;
      store.data.staff = store.data.staff.map((s) => {
        if (!ids.includes(s.id)) return s;
        let next = Object.assign({}, s);
        const join = has('join') ? el('join').value : s.join, leave = has('leave') ? el('leave').value : s.leave;
        if (join && leave && leave < join) skipped += 1; // 퇴사일이 입사일보다 빨라지는 직원은 날짜를 그대로 둔다
        else { next.join = join || ''; next.leave = leave || ''; }
        ['job', 'unit'].forEach((k) => { if (has(k)) next[k] = el(k).value; });
        if (has('severance')) next.severance = el('severance').value === 'on';
        if (has('longevity')) next.longevity = el('longevity').value;
        if (['ei', 'np', 'hi', 'wc'].some(has)) {
          const ins = Object.assign({}, LTC.insuranceOf(s), { set: true });
          if (has('ei')) { const stab = LTC.eiParts(ins.ei).stab; ins.ei = el('ei').value === 'on' ? (stab ? 'full' : 'benefit') : (stab ? 'stab' : 'none'); }
          if (has('np')) { ins.np = el('np').value !== 'off'; if (el('np').value === 'keep') ins.npKeep = true; else delete ins.npKeep; }
          if (has('hi')) { ins.hi = el('hi').value !== 'off'; if (el('hi').value === 'keep') ins.hiKeep = true; else delete ins.hiKeep; }
          if (has('wc')) ins.wc = el('wc').value === 'on';
          next.ins = ins;
        }
        if (has('weekly')) {
          // 주 소정근로시간은 이달에 쓰는 기본 계약에 넣는다. 기본 계약이 없으면 금액 없이 만든다
          const base = LTC.termsAt(s, ym).base || { target: 'base', code: '', name: '', payType: 'hourly', hourly: 0, juhyuIncluded: true, annualIncluded: true, from: '' };
          next = LTC.withContract(next, Object.assign({}, base, { id: base.id || store.id(), weekly }));
        }
        return next;
      });
      LTC.ui.clearPicks('staff'); store.save(); dlg.close(); render();
      toast(`${people.length}명을 고쳤습니다.${skipped ? ` 퇴사일이 입사일보다 빨라지는 ${skipped}명은 날짜를 그대로 두었습니다.` : ''}`);
    });
    dlg.classList.remove('big');
    dlg.showModal();
  }

  /* 태어난 달과 입사일을 여러 명 한꺼번에 넣는다 */
  function openDates() {
    const ym = LTC.ui.ym, dlg = $('#dlg');
    const list = store.data.staff.filter((s) => !s.leave || s.leave.slice(0, 7) >= ym).sort((a, b) => (!!a.birth + !!a.join) - (!!b.birth + !!b.join) || a.name.localeCompare(b.name, 'ko'));
    dlg.innerHTML = `<form method="dialog" novalidate><div class="body" data-list><h2 id="dlg-title">생년월·입사일 넣기</h2>
      <p class="hint">태어난 달과 입사일에 따라 국민연금(만 60세), 고용보험(만 65세 이후 입사), 입사한 달의 보험료, 장기근속 장려금이 정해집니다. 엑셀 명단이 있으면 ‘여러 명 추가’에서 이름, 생년월일, 입사일 열을 붙여 넣고 올려도 됩니다. 이미 등록된 직원은 새 자료로 덮어씁니다. 주민등록번호는 저장하지 않고 태어난 달만 씁니다.</p>
      <div class="head"><label class="k"><input type="checkbox" id="blank-only"><span>빈 직원만 보기</span></label>${finder('dates')}</div>
      <div class="scroll tall" tabindex="0"><table><thead><tr><th scope="col">이름</th><th scope="col">태어난 달</th><th scope="col">입사일</th><th scope="col">${Number(ym.slice(5))}월 기준</th></tr></thead>
      <tbody>${list.map((s) => `<tr data-name="${esc(s.name)}" data-row="${s.id}"><th scope="row" class="nw">${esc(s.name)}<span class="sub">${jobLabel(s.job)}</span></th>
        <td class="w4"><input type="month" data-b aria-label="${esc(s.name)} 태어난 달" value="${esc(s.birth || '')}" max="${Number(ym.slice(0, 4)) - 14}-12"></td>
        <td class="w4"><input type="date" data-j aria-label="${esc(s.name)} 입사일" value="${esc(s.join || '')}"></td>
        <td class="hint" data-info>${byAge(s.birth, s.join, ym)}</td></tr>`).join('')}</tbody></table></div></div>
      <div class="foot"><button type="button" class="btn" id="cancel">취소</button><button type="submit" class="btn main">저장</button></div></form>`;
    const form = $('form', dlg);
    $('.find', form).value = '';
    const rows = Array.from(form.querySelectorAll('[data-row]'));
    const val = (tr) => ({ birth: tr.querySelector('[data-b]').value, join: tr.querySelector('[data-j]').value });
    form.addEventListener('input', (e) => {
      const tr = e.target.closest('[data-row]');
      if (tr) { const v = val(tr); tr.querySelector('[data-info]').textContent = byAge(v.birth, v.join, ym); }
    });
    form.addEventListener('change', (e) => {
      if (e.target.id !== 'blank-only') return;
      rows.forEach((tr) => { const v = val(tr); tr.classList.toggle('gone', e.target.checked && !!v.birth && !!v.join); });
    });
    $('#cancel', form).addEventListener('click', () => dlg.close());
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const next = {};
      rows.forEach((tr) => { next[tr.dataset.row] = val(tr); });
      let n = 0, ei = 0;
      store.data.staff = store.data.staff.map((s) => {
        const v = next[s.id];
        if (!v || ((s.birth || '') === v.birth && (s.join || '') === v.join)) return s;
        if (v.join && s.leave && s.leave < v.join) return s; // 퇴사일보다 늦은 입사일은 넣지 않는다
        n += 1;
        const out = Object.assign({}, s, v);
        if (v.birth !== s.birth) out.birthDay = "";
        // 만 65세가 지나 입사한 직원은 실업급여 보험료 대상이 아니다
        const ins = LTC.insuranceOf(s), parts = LTC.eiParts(ins.ei);
        if (v.birth && v.join && parts.benefit && LTC.ageAt({ birth: v.birth }, v.join.slice(0, 7)) >= 65) {
          out.ins = Object.assign({}, ins, { ei: parts.stab ? 'stab' : 'none', set: true });
          ei += 1;
        }
        return out;
      });
      store.save(); dlg.close(); render();
      toast(n ? `${n}명을 고쳤습니다.${ei ? ` 만 65세가 지나 입사한 ${ei}명은 실업급여를 제외했습니다.` : ''}` : '바뀐 내용이 없습니다.');
    });
    dlg.classList.add('big');
    dlg.showModal();
  }

  function row(s, ym, at) {
    const now = Object.values(LTC.termsAt(s, ym)).filter((c) => LTC.contractKey(c) !== 'base' || num(c.hourly) || num(c.monthly));
    return `<tr data-name="${esc(s.name)}"><td class="w0">${LTC.ui.pickBox('staff', s.id, s.name)}</td><th scope="row" class="nw"><button type="button" class="link name" data-detail="${s.id}">${esc(s.name)}</button><span class="sub">${jobLabel(s.job)}${LTC.ageAt(s, ym) === null ? '' : `, 만 ${LTC.ageAt(s, ym)}세`}</span></th><td class="nw">${SERVICES[s.unit || 'care'].label}</td>
      <td>${now.map((c) => `<span class="line">${LTC.contractKey(c) === 'base' ? '' : esc(contractName(c)) + ' '}<strong>${payText(c)}</strong> <span class="hint">${payNote(c)}</span></span>`).join('') || '<span class="neg">계약 없음</span>'}</td>
      <td class="nw">${esc(s.join || '–')}${s.leave ? `<span class="sub">${esc(s.leave)} 퇴사</span>` : ''}</td>
      <td class="r">${s.join || s.longevityFrom ? LTC.serviceMonths(s, ym) + '개월' : '–'}</td><td>${insText(s, at)}${(todo[s.id] || []).map((w) => `<span class="sub neg"><strong>${w.level === 'error' ? '수정 필요' : '확인 필요'}</strong> ${esc(w.text)}</span>`).join('')}</td>
      <td class="r"><button type="button" class="link" data-edit="${s.id}">고치기<span class="sr"> ${esc(s.name)}</span></button></td></tr>`;
  }

  const fixedRow = (f) => `<div class="row" data-fixed><input type="text" data-n placeholder="예: 직책수당" aria-label="고정 수당 이름" value="${esc(f.name || '')}">${select([['tax','과세'],['free','비과세']], (f.nontax ?? !!LTC.allowanceKind(f.name)) ? 'free':'tax', {'data-tax':true,'aria-label':'과세 구분'})}${number(f.amount, { 'data-a': true, 'aria-label': '고정 수당 금액' })}<button type="button" class="link del" data-rowdel>지우기</button></div>`;

  function open(id) {
    const person = store.data.staff.find((x) => x.id === id) || { job: 'caregiver', unit: 'care', family: 1, taxPct: 100, longevity: 'auto', contracts: [] };
    // 이달에 쓰는 기본 계약을 함께 보여 준다
    const found = LTC.termsAt(person, LTC.ui.ym).base, ended = found && LTC.isEnded(found, LTC.ui.ym);
    const base = found && !ended ? found : Object.assign({ target: 'base', code: '', name: '', payType: 'hourly', juhyuIncluded: true, annualIncluded: true }, found, { id: '' }, LTC.fiscalYear(LTC.ui.ym));
    const own = Object.values(LTC.termsAt(person, LTC.ui.ym)).filter((c) => LTC.contractKey(c) !== 'base');
    const s = Object.assign({}, person);
    LTC.TERMS.forEach((k) => { s[k] = base[k]; });
    const dlg = $('#dlg');
    const field = (name, label, type) => `<label class="f">${label}<input type="${type || 'text'}" name="${name}" value="${esc(s[name] || '')}"></label>`;
    const n = (name, label, hint) => `<label class="f">${label}${number(s[name], { name })}${hint ? `<span class="hint">${hint}</span>` : ''}</label>`;
    const chk = (name, on, label, hint) => `<label class="k"><input type="checkbox" name="${name}"${on ? ' checked' : ''}><span>${label}${hint ? `<span class="hint">${hint}</span>` : ''}</span></label>`;
    dlg.innerHTML = `<form method="dialog" novalidate>
      <div class="body"><h2 id="dlg-title">${id ? esc(s.name) + ' 고치기' : '직원 추가'}</h2>
        <div class="grid">
          ${field('name', '이름')}
          <label class="f">직종${select(JOBS.map((j) => [j.id, j.label]), s.job, { name: 'job' })}</label>
          <label class="f">담당 급여 유형${select(Object.entries(SERVICES).filter(([k]) => k !== 'family').map(([k, v]) => [k, v.label]), s.unit, { name: 'unit' })}</label>
          ${field('join', '입사일', 'date')}
          ${field('leave', '퇴사일', 'date')}
          <label class="f">태어난 달<input type="month" name="birth" value="${esc(s.birth || '')}"><span class="hint">국민연금과 고용보험 나이 확인용</span></label>
        </div>
        <h3>급여 받는 계좌</h3>
        <div class="grid">
          <label class="f">생일(일)<input type="number" min="1" max="31" name="birthDay" value="${esc(s.birthDay || '')}"><span class="hint">태어난 달과 함께 명세서 열람에 사용합니다.</span></label>
          <label class="f">명세서 수신 휴대전화<input name="slipPhone" type="tel" placeholder="010-0000-0000" value="${esc(LTC.phone(s.slipPhone))}"></label>
          <label class="f">은행${select([['', '고르기']].concat(LTC.BANKS.map((b) => [b[0], `${b[1]} (${b[0]})`])), s.bank || '', { name: 'bank' })}</label>
          <label class="f">계좌번호<input type="text" inputmode="numeric" autocomplete="off" name="account" value="${esc(s.account || '')}"><span class="hint">숫자만. 급여이체 파일에 씁니다.</span></label>
        </div>
        <label class="f" style="display:block;margin-top:14px">주소<input type="text" name="address" autocomplete="off" value="${esc(s.address || '')}" style="width:100%"><span class="hint">근로계약서의 근로자 주소에 적습니다.</span></label>
        <h3>급여 조건${id ? ' (기본 계약)' : ''}</h3>
        ${id ? `<p class="hint">${own.length ? `${own.map((c) => `${esc(contractName(c))} ${payText(c)}`).join(', ')} 계약이 따로 있습니다. 여기 금액은 그 밖의 근무에 씁니다. ` : ''}${ended ? `${periodText(found)} 계약이 끝났습니다. 저장하면 아래 기간으로 새 계약이 됩니다.` : `여기서 고치면 이 계약을 쓴 지난달 급여도 바뀝니다(마감한 달 제외). 몇 월부터 바꾸려면 <a href="${link('contracts')}">급여계약</a>에서 새 시작 달로 추가하세요.`}</p>` : ''}
        <div class="grid" style="margin-bottom:16px">${LTC.form.periodFields(base)}</div>
        <div id="terms"></div>
        <div class="grid" data-for="hourly">${n('bathPay', '방문목욕 1회 수당(원)', '비우면 1시간 시급으로 계산')}${n('nursePay', '방문간호 1회 수당(원)', '비우면 시간당 시급으로 계산')}</div>
        <h3>매월 고정 수당</h3>
        <div class="mini" id="fixed">${(s.fixed || []).map(fixedRow).join('')}</div>
        <button type="button" class="link" id="add-fixed">고정 수당 추가</button>
        <h3>공제 항목</h3>
        ${LTC.form.insuranceFields(s)}
        <h3>세금과 신고 금액</h3>
        <div class="grid">
          ${n('family', '공제대상가족 수', '본인 포함')}
          ${n('children', '그중 8~20세 자녀 수')}
          <label class="f">소득세 원천징수 비율${select([['80', '80%'], ['100', '100%'], ['120', '120%']], s.taxPct || 100, { name: 'taxPct' })}</label>
          ${n('npBase', '국민연금 신고 소득월액', '비우면 이달 과세 급여')}
          ${n('hiBase', '건강보험 신고 보수월액', '비우면 이달 과세 급여')}
        </div>
        <h3>퇴직 적립과 장기근속</h3>
        ${chk('severance', s.severance !== false, '퇴직금 적립(월 급여의 12분의 1)', '주 15시간 이상 근무한 달에만 적립합니다.')}
        ${chk('longevity', s.longevity !== 'none', '장기근속 장려금 자동 계산', '방문형 월 60시간, 시설형 월 120시간 이상 근무한 달에 근속 개월 수로 정합니다.')}
        <div class="grid" style="margin-top:8px"><label class="f">근속 기산일<input type="date" name="longevityFrom" value="${esc(s.longevityFrom || '')}"><span class="hint">휴직 등으로 입사일과 다를 때만</span></label></div>
      </div>
      <div class="foot">${id ? '<button type="button" class="btn danger" id="remove">직원 삭제</button>' : ''}<button type="button" class="btn" id="cancel">취소</button><button type="submit" class="btn main">저장</button></div>
    </form>`;

    const form = $('form', dlg);
    /* 묶음이 많은 창은 왼쪽에 묶음 이름 목록을 두고 한 묶음씩 보여 준다 */
    setTimeout(() => { const body = $('.body', dlg); if (!body || body.classList.contains('secnav')) return; const secs = Array.from(body.querySelectorAll(':scope > section.dcard'));
      if (secs.length > 3) { const nav = document.createElement('div'); nav.className = 'fk-nav sec-nav no-print'; nav.setAttribute('role', 'group'); nav.setAttribute('aria-label', '묶음');
        nav.innerHTML = secs.map((x, i) => `<button type="button" class="btn small" data-sec="${i}">${esc(((x.querySelector(':scope > h3') || {}).textContent || '기본 정보').replace(/\s*\(.*$/, ''))}</button>`).join('') + '<button type="button" class="btn small" data-sec="all">전체 보기</button>';
        body.classList.add('secnav'); secs[0].before(nav);
        const show = (i) => { secs.forEach((x, j) => { x.hidden = i !== 'all' && j !== Number(i); }); nav.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.sec === String(i)))); };
        show(0); nav.addEventListener('click', (e) => { const x = e.target.closest('[data-sec]'); if (x) show(x.dataset.sec); }); } }, 0);
    const el = (name) => form.elements.namedItem(name);
    const current = { c: Object.assign({}, base) };
    LTC.form.wire(form, current, { baseOnly: true });
    const sync = () => dlg.querySelectorAll('[data-for]').forEach((x) => { x.hidden = x.dataset.for !== el('payType').value; });
    sync();
    form.addEventListener('change', sync);
    form.addEventListener('click', (e) => {
      if (e.target.id === 'cancel') dlg.close();
      if (e.target.id === 'add-fixed') $('#fixed').insertAdjacentHTML('beforeend', fixedRow({}));
      if (e.target.matches('[data-rowdel]')) e.target.closest('.row').remove();
      if (e.target.id === 'remove') remove(s, dlg);
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = el('name').value.trim();
      if (!name) { el('name').focus(); toast('이름을 넣어 주세요.'); return; }
      if (el('leave').value && el('join').value && el('leave').value < el('join').value) { el('leave').focus(); toast('퇴사일이 입사일보다 빠릅니다.'); return; }
      const account = el('account').value.replace(/[\s-]/g, '');
      if (account && !/^\d{6,20}$/.test(account)) { el('account').focus(); toast('계좌번호는 숫자만 넣어 주세요.'); return; }
      const period = LTC.form.readPeriod(form);
      if (!period) return;
      let next = Object.assign({}, person, { id: person.id || store.id(), name });
      ['job', 'unit', 'join', 'leave', 'birth', 'longevityFrom'].forEach((k) => { next[k] = el(k).value; });
      ['children', 'npBase', 'hiBase'].forEach((k) => { next[k] = Math.max(0, num(el(k).value)); });
      next.family = Math.max(1, num(el('family').value));
      next.taxPct = num(el('taxPct').value);
      next.birthDay = el('birthDay').value;
      if(next.birthDay) {
        const iso = next.birth+'-'+next.birthDay.padStart(2,'0');
        if (!Number.isFinite(Date.parse(iso)) || new Date(iso).toISOString().slice(0,10)!==iso) return toast('태어난 달과 생일을 확인하세요.');
      }
      next.address = el('address').value.trim();
      next.slipPhone = el('slipPhone').value.replace(/[\s-]/g,'');
      if(next.slipPhone && !/^010\d{8}$/.test(next.slipPhone)) return toast('휴대전화 번호 11자리를 확인하세요.');
      next.bank = el('bank').value; next.account = account;
      next.ins = LTC.form.readInsurance(form);
      next.severance = el('severance').checked;
      next.longevity = el('longevity').checked ? 'auto' : 'none';
      const terms = Object.assign(LTC.form.read(form, current.c), period, { id: base.id || store.id() });
      ['bathPay', 'nursePay'].forEach((k) => { terms[k] = Math.max(0, num(el(k).value)); });
      terms.fixed = Array.from(form.querySelectorAll('[data-fixed]'))
        .map((x) => ({ nontax: x.querySelector('[data-tax]').value === 'free', name: x.querySelector('[data-n]').value.trim(), amount: num(x.querySelector('[data-a]').value) }))
        .filter((f) => f.amount);
      next = LTC.withContract(next, terms);
      const at = store.data.staff.findIndex((x) => x.id === next.id);
      if (at >= 0) store.data.staff[at] = next; else store.data.staff.push(next);
      store.save(); dlg.close(); render(); toast('저장했습니다.');
    });
    dlg.classList.remove('big');
    dlg.showModal();
  }

  async function remove(s, dlg) {
    const used = Object.values(store.data.months).some((m) => !m.closed && (m.work[s.id] || m.visits.some((v) => v.staffId === s.id || v.staffId2 === s.id)));
    if (!await LTC.ui.ask(`${s.name} 님을 삭제할까요?${used ? ' 마감하지 않은 달의 급여와 방문 실적에서도 빠집니다.' : ''} 퇴사한 직원이라면 삭제하지 말고 ‘퇴사 처리’를 하세요.`)) return;
    store.data.staff = store.data.staff.filter((x) => x.id !== s.id);
    store.save(); dlg.close(); render(); toast('직원을 삭제했습니다.');
  }

  /* ---------- 여러 명 추가 ---------- */

  function openMany() {
    const rules = LTC.staffImport, ym = LTC.ui.ym;
    const templates = store.data.templates;
    const units = Object.entries(SERVICES).filter(([k]) => k !== 'family').map(([k, v]) => [k, v.label]);
    LTC.openImport($('#dlg'), {
      title: '직원 여러 명 추가', who: '직원', rules,
      example: '이름\t직종\t시급\t입사일\t생년월일(YYYYMMDD)\t명세서 수신 휴대전화\n김하나\t요양보호사\t12,900\t2024-03-02\t19700511\t010-0000-0000',
      blankName: '직원 명단 양식.csv', filledName: '직원 명단 (채운 양식).xlsx', filled: () => rules.filled(store.data.staff),
      defaults: (d) => {
        const v = Object.assign({ template: '' }, LTC.fiscalYear(ym), rules.DEFAULTS, d);
        return `<div class="grid">
          <label class="f">직종${select(JOBS.map((j) => [j.id, j.label]), v.job, { name: 'd-job' })}</label>
          <label class="f">담당 급여 유형${select(units, v.unit, { name: 'd-unit' })}</label>
          <label class="f">시급에 주휴·연차수당${select([['1', '들어 있음'], ['', '따로 줌']], v.juhyuIncluded ? '1' : '', { name: 'd-juhyu' })}</label>
          <label class="f">급여계약 템플릿${select([['', '적용 안 함']].concat(templates.map((t) => [t.id, `${t.name}, ${payText(t)}`])), v.template, { name: 'd-template' })}</label>
          <label class="f">계약 시작<input type="month" name="d-from" value="${esc(v.from)}"><span class="hint">비우면 처음부터</span></label>
          <label class="f">계약 끝<input type="month" name="d-to" value="${esc(v.to)}"><span class="hint">비우면 끝나는 달 없음</span></label></div>`;
      },
      read: (form) => {
        if (!form) return Object.assign({ template: '' }, LTC.fiscalYear(ym), rules.DEFAULTS);
        const v = (k) => form.elements.namedItem('d-' + k).value;
        return Object.assign({}, rules.DEFAULTS, { job: v('job'), unit: v('unit'), juhyuIncluded: !!v('juhyu'), template: v('template'), from: v('from'), to: v('to') });
      },
      build: (info) => rules.build(Object.assign({ existing: store.data.staff, ym, rates: LTC.ratesFor(ym, store.data.rateOverrides), templates }, info)),
      columns: [
        ['이름', (x) => `${esc(x.staff.name)}<span class="sub">${jobLabel(x.staff.job)}</span>`],
        ['급여', (x) => {
          const list = (num(x.staff.hourly) || num(x.staff.monthly) ? [payText(x.staff)] : []).concat(x.templates.map((t) => `${esc(t.name)} ${payText(t)}`));
          return list.map((t) => `<span class="line">${t}</span>`).join('') || '–';
        }],
        ['입사일', (x) => `<span class="nw">${x.staff.join || '–'}</span>${x.staff.leave ? `<span class="sub">${x.staff.leave} 퇴사</span>` : ''}`],
        ['생년월일', (x) => (x.staff.birth || '–')+(x.staff.birthDay ? '-'+x.staff.birthDay:'')],
        ['명세서 휴대전화', (x) => x.staff.slipPhone ? '010-****-'+x.staff.slipPhone.slice(-4) : '–'],
        ['4대보험', (x) => insText(x.staff)],
      ],
      commit: (add, fix, d) => {
        fix.forEach((x) => { store.data.staff = store.data.staff.map((s) => (s.id === x.old ? rules.merge(s, x, store.id, ym, d.from, d.to) : s)); });
        store.data.staff = store.data.staff.concat(add.map((x) => rules.create(x, store.id, d.from, d.to)));
        store.save(); render();
        return [add.length && `직원 ${add.length}명을 추가했습니다.`, fix.length && `${fix.length}명을 고쳤습니다.`].filter(Boolean).join(' ');
      },
    });
  }

  /* 직원 상세 조회: 등록한 내용을 읽기만 한다. 고치려면 ‘정보 수정’ */
  function openDetail(sid) {
    const s = store.data.staff.find((x) => x.id === sid), ym = LTC.ui.ym;
    if (!s) return;
    const now = Object.values(LTC.termsAt(s, ym)).filter((c) => LTC.contractKey(c) !== 'base' || num(c.hourly) || num(c.monthly));
    const bank = (LTC.BANKS.find((x) => x[0] === s.bank) || [])[1] || '', age = LTC.ageAt(s, ym);
    const dl = (rows) => `<dl class="dl2">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v || '<span class="hint">없음</span>'}</dd></div>`).join('')}</dl>`;
    let dlg = document.querySelector('#detaildlg');
    if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'detaildlg'; dlg.className = 'big'; dlg.setAttribute('aria-labelledby', 'detail-title'); document.body.appendChild(dlg); }
    dlg.innerHTML = `<div class="sheet"><div class="body"><button type="button" class="link dlg-back" data-close>← 직원 관리 목록으로</button>
      <h2 id="detail-title">${esc(s.name)} 직원 상세정보 <span class="pill">${jobLabel(s.job)}</span> <span class="pill ${s.leave ? 'gray' : 'ok'}">${s.leave ? '퇴사' : '재직 중'}</span></h2>
      <div class="dgrid"><section class="dcard"><h3>인적사항 · 재직 정보</h3>${dl([['성명', esc(s.name)], ['태어난 달', s.birth ? `${esc(s.birth)}${age === null ? '' : ` (만 ${age}세)`}` : ''], ['명세서 수신 휴대전화', esc(LTC.phone(s.slipPhone))], ['주소', esc(s.address || '')], ['담당 급여 유형', SERVICES[s.unit || 'care'].label], ['입사일', esc(s.join || '')], ['퇴사일', esc(s.leave || '')], ...((s.past || []).length ? [['이전 근무', s.past.map((p) => `${esc(p.join)} ~ ${esc(p.leave)}`).join('<br>')]] : []), ['근속', s.join || s.longevityFrom ? LTC.serviceMonths(s, ym) + '개월' : '']])}</section>
      <section class="dcard"><h3>급여 지급 계좌 · 4대보험</h3>${dl([['은행', esc(bank)], ['계좌번호', esc(s.account || '')], ['4대보험', insText(s)]])}</section></div>
      <section class="dcard"><h3>급여계약</h3>${now.length ? `<div class="kpis">${now.map((c) => `<div class="kpi"><span class="k">${LTC.contractKey(c) === 'base' ? '기본 계약' : esc(contractName(c))}</span><span class="v">${payText(c)}</span><span class="s">${payNote(c)}</span></div>`).join('')}</div>` : '<p class="neg">급여계약이 없습니다.</p>'}<p class="hint"><a href="${link('contracts')}">급여계약</a>에서 템플릿을 적용하거나 금액을 바꿀 수 있습니다.</p></section></div>
      <div class="foot"><button type="button" class="btn" data-close>닫기</button><button type="button" class="btn main" data-go>정보 수정</button></div></div>`;
    dlg.onclick = (e) => {
      if (e.target === dlg || e.target.closest('[data-close]')) dlg.close();
      else if (e.target.closest('[data-go]')) { dlg.close(); open(sid); }
    };
    dlg.showModal();
  }

  // 재직(경력)증명서 한 장을 만들어 인쇄한다
  function proof(sid) {
    const s = store.data.staff.find((x) => x.id === sid); if (!s) return;
    const org = store.data.org || {}, d = new Date(), t = `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`, end = s.leave || `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const span = (a, b) => { if (!a) return ''; const m = (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7)) + (Number(b.slice(8, 10)) >= Number(a.slice(8, 10)) ? 0 : -1); return m >= 12 ? `${Math.floor(m / 12)}년 ${m % 12}개월` : `${Math.max(0, m)}개월`; };
    const row = (k, v) => `<tr><th scope="row">${k}</th><td>${v || ''}</td></tr>`, old = document.getElementById('st-paper');
    if (old) old.remove();
    app.insertAdjacentHTML('beforeend', `<section id="st-paper" class="print-only"><h1>${s.leave ? '경 력 증 명 서' : '재 직 증 명 서'}</h1>
      <table><tbody>${row('성명', esc(s.name))}${row('생년월일', esc(s.birth || ''))}${row('주소', esc(s.address || ''))}${row('소속', esc(org.name || ''))}${row('직종', esc(jobLabel(s.job)))}
        ${row(s.leave ? '근무 기간' : '재직 기간', s.join ? `${esc(s.join)} ~ ${s.leave ? esc(s.leave) : '현재'} (${span(s.join, end)})` : '')}
        ${(s.past || []).filter((p) => p && p.join && p.leave).map((p) => row('이전 근무', `${esc(p.join)} ~ ${esc(p.leave)} (${span(p.join, p.leave)})`)).join('')}${row('용도', '')}</tbody></table>
      <p class="st-say">위 사람은 ${s.leave ? '위와 같이 근무하였음을' : '현재 위와 같이 재직하고 있음을'} 증명합니다.</p><p class="st-day">${t}</p>
      <div class="st-org"><p>${esc(org.name || '')}</p>${org.address ? `<p>${esc(org.address)}</p>` : ''}<p>대표자 ${esc(org.owner || '')} <span class="st-seal">(인)${org.ownerSeal ? `<img src="${esc(org.ownerSeal)}" alt="">` : ''}</span></p></div></section>`);
    document.body.classList.add('st-printing');
    window.addEventListener('afterprint', () => document.body.classList.remove('st-printing'), { once: true });
    setTimeout(() => window.print(), 50);
  }

  app.addEventListener('click', async (e) => {
    if (e.target.dataset.proof) { proof(e.target.dataset.proof); return; }
    const b = e.target.closest('[data-edit]');
    if (b) open(b.dataset.edit);
    const d = e.target.closest('[data-detail]');
    if (d) openDetail(d.dataset.detail);
    if (e.target.id === 'many') openMany();
    if (e.target.dataset.pickEdit === 'staff') openBulk();
    if (e.target.dataset.view) { view = e.target.dataset.view; LTC.ui.clearPicks('staff'); render(); }
    if (e.target.id === 'retire') openRetire();
    if (e.target.id === 'rehire') openRehire();
    if (e.target.id === 'rejoin') {
      const ids = LTC.ui.picked('staff'), people = store.data.staff.filter((s) => ids.includes(s.id) && s.leave);
      if (!people.length) { toast('퇴사를 취소할 직원을 먼저 고르세요.'); return; }
      if (!await LTC.ui.ask(`${people.length}명의 퇴사일을 지우고 재직으로 되돌릴까요?`)) return;
      store.data.staff = store.data.staff.map((s) => (people.some((p) => p.id === s.id) ? Object.assign({}, s, { leave: '' }) : s));
      LTC.ui.clearPicks('staff'); store.save(); render(); toast(`${people.length}명을 재직으로 되돌렸습니다.`);
    }
    if (e.target.dataset.pickDel === 'staff') {
      const ids = LTC.ui.picked('staff');
      const used = ids.some((id) => Object.values(store.data.months).some((m) => !m.closed && (m.work[id] || m.visits.some((v) => v.staffId === id || v.staffId2 === id))));
      if (!await LTC.ui.ask(`직원 ${ids.length}명을 삭제할까요?${used ? ' 마감하지 않은 달의 급여와 방문 실적에서도 빠집니다.' : ''} 되돌릴 수 없습니다. 퇴사한 직원이라면 삭제하지 말고 ‘퇴사 처리’를 하세요.`)) return;
      store.data.staff = store.data.staff.filter((s) => !ids.includes(s.id));
      LTC.ui.clearPicks('staff'); store.save(); render(); toast(`직원 ${ids.length}명을 삭제했습니다.`);
    }
    if (e.target.id === 'dates' || e.target.id === 'dates2') openDates();
  });
})();
