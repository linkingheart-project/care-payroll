/* 급여제공기록지 쓰기 창. 태그가 없는 방문은 여기서 적고 화면에 서명을 받는다. 저장하면 그 방문의 급여기록이 된다 */
(() => {
  const LTC = window.LTC, { store } = LTC, R = LTC.careRec, S = LTC.schedule, { esc, toast, render, select } = LTC.ui;
  const DAYS = ['일', '월', '화', '수', '목', '금', '토'], dayText = (d) => `${Number(d.slice(5, 7))}.${d.slice(8)} (${DAYS[S.weekday(d)]})`, nameOf = (id) => (store.data.staff.find((s) => s.id === id) || {}).name || '';
  const min = (t) => { const m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); return m ? Number(m[1]) * 60 + Number(m[2]) : null; }, len = (a, b) => { const x = min(a), y = min(b); return x === null || y === null ? 0 : (y - x + 1440) % 1440; };
  const WHO = ['본인', '배우자', '자녀', '며느리·사위', '손자녀', '형제·자매', '그 밖의 보호자'];
  const { pad, pads, signOf } = LTC.signPad;
  const checks = (name, list, on, idx) => `<div class="chips">${list.map((t, i) => `<label class="check"><input type="checkbox" name="${name}" value="${idx ? i + idx - 1 : t}"${on.includes(idx ? i + idx - 1 : t) ? ' checked' : ''}> ${t}</label>`).join('')}</div>`;
  const mins = (k, v) => `<label class="rcm">${k === '신체활동' || k === '가사 및 일상생활' ? '제공시간' : k}<input type="number" min="0" max="1440" step="5" inputmode="numeric" name="m-${R.DID.indexOf(k)}" value="${v.did[k] || ''}"><span>분</span></label>`;

  function open(ym, id, seat) {
    if (!seat) home = null;
    const p = ((store.data.months[ym] || {}).plans || []).find((x) => x.id === id), dlg = document.getElementById('dlg'); if (!p) return; const c = store.data.clients.find((x) => x.id === p.clientId) || {}, bath = p.service === 'bath', B = R.BATH, prev = R.before(store.data, p);
    if (dlg.open) dlg.close(); dlg.classList.remove('big');
    const place0 = { in: '차량내 목욕', home: '가정내 목욕' }[p.code] || '';
    const body = (v) => (bath ? `<section class="sc-rec"><h3>목욕한 곳과 방법</h3><div class="chips" role="radiogroup" aria-label="목욕한 곳">${B.place.map((t) => `<label class="check"><input type="radio" name="place" value="${t}"${(v.place || place0) === t ? ' checked' : ''}> ${t}</label>`).join('')}</div>${checks('way', B.way, v.way)}</section>
      <section class="sc-rec"><h3>상태 확인</h3><div class="rc-l"><b>목욕 전</b>${checks('pre', B.pre, v.pre)}</div><div class="rc-l"><b>목욕 후</b>${checks('post', B.post, v.post)}</div></section>`
      : `<section class="sc-rec"><h3>신체활동 지원</h3>${checks('it', R.ITEMS.slice(0, 6), v.it, 1)}${mins(R.DID[0], v)}</section>
      <section class="sc-rec"><h3>인지·정서 지원</h3><div class="rc-g">${R.DID.slice(1, 5).map((k) => mins(k, v)).join('')}</div></section>
      <section class="sc-rec"><h3>가사 및 일상생활 지원</h3>${checks('it', R.ITEMS.slice(6), v.it, 7)}${mins(R.DID[5], v)}<p class="rc-sum" aria-live="polite"></p></section>
      <section class="sc-rec"><h3>변화 상태</h3>${R.STATE.map((k, i) => `<div class="rc-l" role="radiogroup" aria-label="${k}"><b>${k}</b><div class="chips">${R.HOW.map((h) => `<label class="check"><input type="radio" name="st-${i}" value="${h}"${v.state[k] === h ? ' checked' : ''}> ${h}</label>`).join('')}</div></div>`).join('')}
        <div class="rc-g"><label class="rcm">대변 실수<input type="number" min="0" max="50" inputmode="numeric" name="soil" value="${v.soil || ''}"><span>회</span></label><label class="rcm">소변 실수<input type="number" min="0" max="50" inputmode="numeric" name="wet" value="${v.wet || ''}"><span>회</span></label></div></section>`);
    const next = home ? nextOf(p) : null, v0 = R.withPlan(p, R.plansOf(store.data, p.clientId)), a = p.from || p.time || '', b = p.to || (p.service !== 'bath' ? S.endText(p) : '');
    dlg.innerHTML = `<form method="dialog" class="win rc-win" novalidate><div class="body"><h2 id="dlg-title">${esc(c.name || '')} ${dayText(p.date)} 제공기록지</h2>
      <p class="pl-info"><span>${esc((LTC.SERVICES[p.service] || {}).label || '')}</span><span>${esc([p.staffId, p.staffId2].map(nameOf).filter(Boolean).join(', ') || '직원 미정')}</span>${p.rf ? (p.hand ? '<span class="tagu todo">전송내역에 직접으로 표시된 수기 기록</span>' : '<span class="tagu ok">태그로 들어온 기록</span>') : ''}${p.af ? '<span class="tagu todo">청구 시각으로 채운 기록</span>' : ''}${prev ? `<button type="button" class="btn small" id="rc-prev">직전 방문 불러오기 (${Number(prev.from.slice(5, 7))}.${prev.from.slice(8)})</button>` : ''}</p>
      <div class="grid"><label class="f">실제 시작<input type="time" name="from" value="${esc(a)}"></label><label class="f">실제 끝<input type="time" name="to" value="${esc(b)}"></label></div>
      ${v0.plan ? `<p class="hint rc-plan">체크 칸은 ${v0.plan.replace(/-/g, '.')}부터 적용하는 급여제공계획대로 채웠습니다. 다르게 하신 날은 고쳐서 저장하세요.</p>` : ''}<div id="rc-body">${body(v0)}</div>
      <section class="sc-rec"><h3>특이사항</h3><textarea name="memo" rows="3" aria-label="특이사항" placeholder="그날 본 것만 적습니다. 직전 기록에서 가져오지 않습니다.">${esc(v0.memo)}</textarea></section>
      <section class="sc-rec"><h3>서명</h3><div class="sg-row">${pad('w', `요양보호사 ${esc(nameOf(p.staffId))}`, v0.sg.w)}${bath && p.staffId2 ? pad('w2', `요양보호사 ${esc(nameOf(p.staffId2))}`, v0.sg.w2) : ''}${pad('c', '수급자 또는 보호자', v0.sg.c)}</div>
        <label class="f">서명한 사람${select([['', '고르기']].concat(WHO.map((w) => [w, w])), v0.by || '', { name: 'by' })}</label></section></div>
      <div class="foot">${p.done || R.has(p) ? '<button type="button" class="btn danger" id="rc-del">기록 지우기</button>' : ''}<button type="button" class="btn" id="rc-print">인쇄</button><button type="submit" class="btn main">저장</button>${next ? '<button type="submit" class="btn" data-next>저장하고 다음 방문</button>' : ''}<button type="button" class="btn" id="rc-close">닫기</button></div></form>`;
    const mates = Object.keys(store.data.months).flatMap((m) => ((store.data.months[m] || {}).plans || []).filter((q) => q.clientId === p.clientId && (q.service === 'bath') === bath && q.service !== 'nurse' && (q.done || q.date <= now())).map((q) => ({ m, q }))).sort((a, b) => (b.q.date + (b.q.from || b.q.time || '')).localeCompare(a.q.date + (a.q.from || a.q.time || '')));
    if (LTC.steps) dlg.querySelector('form').steps = LTC.steps(mates, mates.findIndex((x) => x.q === p), (x) => dayText(x.q.date), (x) => open(x.m, x.q.id, seat));
    const form = dlg.querySelector('form'), g = (n) => form.elements.namedItem(n), on = (n) => Array.from(form.querySelectorAll(`[name="${n}"]:checked`)).map((x) => x.value);
    const read = () => { const v = R.blank(); if (bath) { v.place = on('place')[0] || ''; ['way', 'pre', 'post'].forEach((k) => { v[k] = on(k); }); } else { v.it = on('it').map(Number); R.DID.forEach((k, i) => { const n = Math.max(0, Math.round(Number(g(`m-${i}`).value) || 0)); if (n) v.did[k] = n; }); R.STATE.forEach((k, i) => { const h = on(`st-${i}`)[0]; if (h) v.state[k] = h; }); v.soil = Math.max(0, Number(g('soil').value) || 0); v.wet = Math.max(0, Number(g('wet').value) || 0); }
      v.memo = g('memo').value.trim().replace(/\s+/g, ' '); v.by = g('by').value; ['w', 'w2', 'c'].forEach((k) => { const d = signOf(form, k); if (d) v.sg[k] = d; }); return v; };
    const tell = () => { const el = form.querySelector('.rc-sum'); if (!el) return; const n = len(g('from').value, g('to').value), s = R.sum(read()); el.textContent = !s ? (n ? `방문 ${n}분입니다. 한 일마다 분을 적으면 여기서 합계를 견줍니다.` : '') : n ? `적은 시간 ${s}분, 방문 ${n}분${s > n ? `. ${s - n}분 많습니다` : n - s >= 10 ? `. ${n - s}분이 비었습니다` : ''}` : `적은 시간 ${s}분`; el.classList.toggle('neg', !!n && s > n); };
    form.paper = () => { const w = R.weekOf(p.date), cut = { ...store.data, months: { [ym]: { ...store.data.months[ym], plans: store.data.months[ym].plans.filter((q) => q.clientId === p.clientId && (q.service === 'bath') === bath && q.date >= w && q.date <= R.plus(w, 6)) } } }; return LTC.papers && p.done ? (bath ? LTC.papers.bathSheets(c, ym, cut) : LTC.papers.careSheets(c, ym, cut)).join('') : ''; };
    pads(form); tell();
    form.addEventListener('input', tell);
    form.addEventListener('click', (e) => { const x = e.target.closest('button'); if (!x) return; if (x.id === 'rc-close') dlg.close(); if (x.id === 'rc-del') wipe();
      if (x.id === 'rc-prev') { form.querySelector('#rc-body').innerHTML = body(prev.v); tell(); toast('실수 횟수, 특이사항, 서명은 비워 두고 직전 방문 내용을 불러왔습니다.'); }
      if (x.dataset.sgx) { const el = form.querySelector(`[data-sg="${x.dataset.sgx}"]`); el.querySelector('path').setAttribute('d', ''); el.querySelector('.sg-hint').hidden = false; }
      if (x.id === 'rc-print') { if (form.classList.contains('rd') || keep()) { home = null; dlg.close(); LTC.ui.renderNow(); printWeek(ym, p.clientId, p); } } });
    /* 저장: 다녀온 방문으로 표시하고, 한 줄 글은 태그 자료와 같은 모양으로 남긴다 */
    function keep() {
      const from = g('from').value, to = g('to').value, v = read(), n = len(from, to); if (!from || !to) { toast('시작과 끝 시각을 넣어 주세요.'); g(from ? 'to' : 'from').focus(); return false; }
      if (!bath && R.sum(v) > n) { toast(`한 일의 시간이 방문한 ${n}분보다 많습니다.`); return false; } if (v.sg.c && !v.by) { toast('서명한 사람을 골라 주세요.'); g('by').focus(); return false; }
      p.done = true; p.from = from; p.to = to; p.note = R.noteOf(v, bath); const nw = (store.data.org || {}).sgAt && !(p.rec && !p.rec.nw && !p.af); p.rec = bath ? { place: v.place, way: v.way, pre: v.pre, post: v.post } : { it: v.it }; p.rec.ck = 1; if (nw) p.rec.nw = 1; if (Object.keys(v.sg).length) p.rec.sg = v.sg; if (v.by) p.rec.by = v.by; delete p.af; store.save(); return true;
    }
    form.addEventListener('submit', (e) => { e.preventDefault(); if (!keep()) return; const go = e.submitter && e.submitter.hasAttribute('data-next') && next; dlg.close(); LTC.ui.renderNow(); toast('기록지를 저장했습니다.'); if (go) visit(ym, go); });
    /* 기록만 지운다. 일정은 남아 다시 쓸 수 있다 */
    async function wipe() {
      if ((store.data.months[ym] || {}).closed) { toast('급여를 마감한 달의 기록은 지울 수 없습니다. 고칠 것이 있으면 내용을 고쳐 저장하세요.'); return; }
      if (!(await LTC.links.ask({ title: `${c.name || ''} ${dayText(p.date)} 급여제공기록을 지울까요?`, sections: LTC.links.plan(store.data, ym, p), note: '적은 내용과 서명만 지웁니다. 방문 일정은 남습니다.' }))) return;
      p.done = false; p.from = ''; p.to = ''; p.note = ''; ['rec', 'diff', 'why', 'rs', 'rf', 'half', 'hand', 'af'].forEach((k) => { delete p[k]; }); store.save(); dlg.close(); LTC.ui.renderNow(); toast('기록을 지웠습니다. 일정은 그대로 있습니다.');
    }
    dlg.showModal();
  }
  /* 한 사람의 한 달 기록 창: 기록할 것을 먼저 보이고, 방문마다 쓰고 고치고 지운다. 다른 창을 다녀와도 이 창으로 돌아온다 */
  let home = null; const now = () => new Date().toLocaleDateString('sv'), late = (p) => !p.done && p.date <= now(), when = (p) => p.date + (p.from || p.time || '');
  const mine = (h) => ((store.data.months[h.ym] || {}).plans || []).filter((p) => (h.sid ? p.staffId === h.sid || p.staffId2 === h.sid : p.clientId === h.cid)).sort((a, b) => when(a).localeCompare(when(b)));
  const nextOf = (p) => { const l = mine(home).filter((q) => q.id !== p.id && late(q) && q.service !== 'nurse'); return l.find((q) => when(q) > when(p)) || l[0] || null; };
  function away(fn) { const h = home, dlg = document.getElementById('dlg'); fn(); home = h; dlg.addEventListener('close', function back() { setTimeout(() => { if (dlg.open) return; dlg.removeEventListener('close', back); if (home !== h || document.querySelector('dialog[open]')) return; LTC.ui.renderNow(); month(h); }, 0); }); }
  const visit = (ym, p) => away(() => (p.service === 'nurse' && LTC.planUI ? LTC.planUI.open(ym, p.id) : open(ym, p.id, true)));
  function month(o) {
    const h = home = Object.assign({ view: '' }, o), dlg = document.getElementById('dlg'), who = (h.sid ? store.data.staff : store.data.clients).find((x) => x.id === (h.sid || h.cid)) || {}, A = LTC.arch, wait = A && A.waiting('visits', h.ym), bad = wait && A.failed('visits', h.ym);
    const all = wait ? [] : mine(h), t = now(), G = { todo: all.filter(late), done: all.filter((p) => p.done), plan: all.filter((p) => !p.done && p.date > t), all }, v = h.view || (G.todo.length ? 'todo' : 'all'), l = G[v], person = (id, list) => (list.find((x) => x.id === id) || {}).name || '';
    if (dlg.open) dlg.close(); dlg.classList.remove('big');
    dlg.innerHTML = `<form method="dialog" class="win rm-win" novalidate><div class="body"><h2 id="dlg-title">${esc(who.name || '')} 급여제공기록</h2>
      <div class="rm-top"><div class="month" role="group" aria-label="급여 월"><button type="button" data-rm="-1" aria-label="이전 달">‹</button><b>${LTC.ui.monthLabel(h.ym)}</b><button type="button" data-rm="1" aria-label="다음 달">›</button></div>
        ${wait ? '' : `<span class="vmode" role="group" aria-label="골라 보기">${[['todo', '기록할 것'], ['done', '기록함'], ['plan', '예정'], ['all', '전체']].map(([k, n]) => `<button type="button" data-rv="${k}" aria-pressed="${k === v}">${n} ${G[k].length}</button>`).join('')}</span>`}</div>
      ${wait ? `<p class="hint${bad ? ' err' : ''}" role="status">${bad ? '이 달 방문을 불러오지 못했습니다. 로그인했는지 확인한 뒤 다시 눌러 주세요. <button type="button" class="link" id="rm-again">다시 불러오기</button>' : '이 달 방문을 불러오는 중입니다…'}</p>` : l.length ? `<div class="rm-list"><table class="flowlog" data-sort-keep><thead><tr><th scope="col">날짜</th><th scope="col">시간</th><th scope="col">급여</th><th scope="col">${h.sid ? '수급자' : '요양보호사'}</th><th scope="col">기록지</th><th scope="col">일정</th></tr></thead><tbody>${l.map((p) => { const w = late(p), name = h.sid ? person(p.clientId, store.data.clients) : [p.staffId, p.staffId2].map((x) => person(x, store.data.staff)).filter(Boolean).join(', ') || '직원 미정', say = p.done ? (R.has(p) || p.service === 'nurse' ? '보기' : '기록지 쓰기') : w ? '기록지 쓰기' : '예정';
        return `<tr><th scope="row" class="nw">${dayText(p.date)}</th><td class="nw">${esc(p.from || p.time || '시간 미정')}${p.from ? ` ~ ${esc(p.to || '')}` : p.time ? ` ~ ${esc(S.endText(p))}` : ''}</td><td class="nw">${esc((LTC.SERVICES[p.service] || {}).label || '')}</td><td>${esc(name)}</td><td>${p.done || w ? `<button type="button" class="btn small${w ? ' main' : ''}" data-rr="${esc(p.id)}">${say}</button>` : '<span class="mut">예정</span>'}</td><td>${LTC.planUI ? `<button type="button" class="link" data-rp="${esc(p.id)}">고치기</button>` : ''}</td></tr>`; }).join('')}</tbody></table></div>`
        : `<p class="rm-none">${all.length ? { todo: '기록할 것이 없습니다. 모두 적었습니다.', done: '아직 기록한 방문이 없습니다.', plan: '남은 예정이 없습니다.' }[v] : '이 달에 넣은 방문 일정이 없습니다. 먼저 일정을 넣으면 방문마다 기록지를 쓸 수 있습니다.'}</p>`}</div>
      <div class="foot">${!wait && LTC.recFillUI && h.cid && LTC.recFillUI.get(h.ym, h.cid).list.length ? `<button type="button" class="btn main" id="rm-fill">청구 시각으로 채우기 ${LTC.recFillUI.get(h.ym, h.cid).list.length}</button>` : ''}${!wait && LTC.planUI && h.cid ? '<button type="button" class="btn" id="rm-new">일정 넣기</button>' : ''}${G.done.length && h.cid && LTC.papers && LTC.print ? '<button type="button" class="btn" id="rm-print">이 달 기록지 인쇄</button>' : ''}<button type="button" class="btn" data-close>닫기</button></div></form>`;
    const form = dlg.querySelector('form'), again = () => A.get('visits', h.ym).then(() => { if (home === h && dlg.open && dlg.contains(form)) month(h); });
    form.addEventListener('submit', (e) => e.preventDefault());
    form.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset, of = (id) => all.find((p) => p.id === id);
      if ('close' in d) { home = null; dlg.close(); } else if (d.rm) month(Object.assign({}, h, { ym: store.shiftMonth(h.ym, Number(d.rm)), view: '' })); else if (d.rv) month(Object.assign({}, h, { view: d.rv }));
      else if (d.rr) visit(h.ym, of(d.rr)); else if (d.rp) away(() => LTC.planUI.open(h.ym, d.rp)); else if (b.id === 'rm-fill') LTC.recFillUI.open(h.ym, h.cid, () => month(h)); else if (b.id === 'rm-new') away(() => LTC.planUI.open(h.ym, '', '', h.cid)); else if (b.id === 'rm-again') { A.again(); month(h); }
      else if (b.id === 'rm-print') { home = null; dlg.close(); const c = store.data.clients.find((x) => x.id === h.cid), P = LTC.papers, cut = { ...store.data, months: { [h.ym]: { ...store.data.months[h.ym], plans: all } } }; LTC.print.open({ title: `${c.name} ${LTC.ui.monthLabel(h.ym)} 제공기록지 인쇄`, back: () => true, jobs: (q) => [...(all.some((p) => p.service !== 'bath') ? ['care'] : []), ...(all.some((p) => p.service === 'bath') ? ['bath'] : [])].map((k) => () => (k === 'bath' ? P.bathSheets(c, h.ym, cut) : P.careSheets(c, h.ym, cut)).join('') + (q.back ? P.back(k) : '')) }); } });
    dlg.showModal(); if (wait && !bad) again();
  }
  /* 다른 화면의 달력·목록에서 방문을 누르면: 아직 오지 않은 날은 일정 창, 지난 방문은 기록지 창 */
  LTC.ui.app.addEventListener('click', (e) => { const b = e.target.closest('[data-vrec]'); if (!b || b.closest('dialog')) return; const [ym, id] = b.dataset.vrec.split('|'), p = ((store.data.months[ym] || {}).plans || []).find((x) => x.id === id); if (!p) return; if (LTC.planUI && (p.service === 'nurse' || (!p.done && p.date > now()))) LTC.planUI.open(ym, id); else open(ym, id); });
  /* 그 주 기록지 인쇄 */
  function printWeek(ym, cid, p) {
    const c = store.data.clients.find((x) => x.id === cid) || {}, w = R.weekOf(p.date), end = R.plus(w, 6), bath = p.service === 'bath', only = (l) => (q) => q.date >= w && q.date <= end && l(q), cut = { ...store.data, months: { [ym]: { ...store.data.months[ym], plans: store.data.months[ym].plans.filter(only((q) => q.clientId === cid)) } } };
    LTC.print.open({ title: `${c.name || ''} 제공기록지 인쇄`, back: () => true, jobs: (v) => [() => (bath ? LTC.papers.bathSheets(c, ym, cut) : LTC.papers.careSheets(c, ym, cut)).join('') + (v.back ? LTC.papers.back(bath ? 'bath' : 'care') : '')] });
  }
  /* 손으로 쓴 기록지를 드렸는지: 끝난 주마다 드린 날·방법·드린 사람·받은 분·서명을 남긴다. 이것이 제공대장이 된다 */
  function give(ym, cid) {
    const dlg = document.getElementById('dlg'), c = store.data.clients.find((x) => x.id === cid) || {}, today = new Date().toLocaleDateString('sv'), l = R.toGive(store.data, ym, today).filter((x) => x.clientId === cid), sel = LTC.ui.select; if (dlg.open) dlg.close(); dlg.classList.remove('big');
    const staff = [['', '고르기']].concat(store.data.staff.filter((s) => !s.leave || l.some((x) => x.given.by === s.id)).map((s) => [s.id, s.name]).sort((a, b) => a[1].localeCompare(b[1], 'ko'))), mine = (x) => { const p = store.data.months[ym].plans.find((q) => q.id === x.ids[0]) || {}; return p.staffId || ''; }, fresh = l.some((x) => !x.gave);
    dlg.innerHTML = `<form method="dialog" class="win gv-win" novalidate><div class="body"><h2 id="dlg-title">${esc(c.name || '')} 기록지 드리기</h2><p>손으로 쓴 기록지는 한 주(월~일)에 한 번 이상 수급자나 보호자에게 드립니다. 가족요양은 안 드려도 되고, 달라고 하시면 드립니다. 직접 드리면 받은 분의 서명을, 우편이나 문자로 보내면 보낸 날을 남깁니다.</p>
      <div class="scroll"><table class="flowlog gv-t" data-nosort><thead><tr><th scope="col">주</th><th scope="col">방문한 날</th><th scope="col">기록지</th><th scope="col">드린 날</th><th scope="col">방법</th><th scope="col">드린 사람</th><th scope="col">받은 분</th><th scope="col">서명</th></tr></thead><tbody>${l.map((x, i) => { const g = x.given; return `<tr><th scope="row" class="nw">${Number(x.week.slice(5, 7))}.${x.week.slice(8)} ~ ${Number(x.end.slice(5, 7))}.${x.end.slice(8)}</th><td data-l="방문한 날">${x.dates.map((d) => `${Number(d.slice(8))}일`).join(', ')}</td><td data-l="기록지"><button type="button" class="link" data-gp="${x.ids[0]}">인쇄</button></td><td data-l="드린 날"><input type="date" name="gv-${i}" value="${x.gave || today}" min="${x.week}" aria-label="드린 날"></td><td data-l="방법">${sel(R.HAND.map((h) => [h, h]), g.how || R.HAND[0], { name: `gh-${i}` })}</td><td data-l="드린 사람">${sel(staff, x.gave ? g.by || '' : mine(x), { name: `gb-${i}` })}</td><td data-l="받은 분"><input type="text" name="gt-${i}" value="${esc(x.gave ? g.to || '' : c.guardian || c.name || '')}" maxlength="60" aria-label="받은 분"></td><td data-l="서명" class="nw">${g.sg ? '받음' : '–'}</td></tr>`; }).join('')}</tbody></table></div>
      ${LTC.signPad ? `<h3>받은 분 서명</h3><div class="ag-sign">${LTC.signPad.pad('gv', '받은 분')}<p class="hint">여기에 서명을 받으면 위에서 ‘직접 드림’이고 아직 서명이 없는 줄에 모두 들어갑니다.</p></div>` : ''}</div>
      <div class="foot"><button type="submit" class="btn main">저장</button><button type="button" class="btn" id="gv-book"${fresh && !l.some((x) => x.gave) ? ' disabled' : ''}>제공대장 인쇄</button><button type="button" class="btn" data-close>닫기</button></div></form>`;
    const form = dlg.querySelector('form'), v = (n) => form.elements.namedItem(n).value; form.dataset.noread = '1'; if (LTC.signPad) LTC.signPad.pads(form);
    form.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) dlg.close(); const b = e.target.closest('[data-gp]'); if (b) printWeek(ym, cid, store.data.months[ym].plans.find((p) => p.id === b.dataset.gp)); if (e.target.closest('[data-sgx]')) { const o = form.querySelector('.sg-pad'); o.querySelector('path').setAttribute('d', ''); o.querySelector('.sg-hint').hidden = false; } if (e.target.id === 'gv-book') book(ym, cid); });
    form.addEventListener('submit', (e) => { e.preventDefault(); const m = store.monthOf(ym), o = m.gave = m.gave || {}, sg = LTC.signPad ? LTC.signPad.signOf(form, 'gv') : ''; l.forEach((x, i) => { const how = v(`gh-${i}`), g = R.gaveOf({ on: v(`gv-${i}`), how, by: v(`gb-${i}`), to: v(`gt-${i}`), sg: how === R.HAND[0] ? x.given.sg || sg : '' }); if (g.on) o[x.key] = g; else delete o[x.key]; }); if (store.save() === false) return; dlg.close(); render(); toast('기록지를 드린 것을 적었습니다.'); });
    dlg.showModal();
  }
  /* 급여제공기록지 제공대장 */
  function book(ym, cid) {
    LTC.print.open({ title: '급여제공기록지 제공대장 인쇄', start: { who: cid ? 'one' : 'all' }, fields: () => [['who', '누구', (cid ? [['one', (store.data.clients.find((c) => c.id === cid) || {}).name || '']] : []).concat([['all', '모든 수급자']])]], jobs: (v) => { const l = R.toGive(store.data, ym, new Date().toLocaleDateString('sv')).filter((x) => x.gave && (v.who === 'all' || x.clientId === cid)); return l.length ? [() => LTC.papers.giveBook(l, ym, store.data)] : []; } });
  }
  LTC.careRecUI = { open, give, book, printWeek, month: (ym, cid, sid) => month({ ym, cid: cid || '', sid: sid || '' }) };
})();
