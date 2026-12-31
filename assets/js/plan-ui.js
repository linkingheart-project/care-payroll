/* 방문 일정과 급여기록 창. 일정 화면과 수급자 정보가 함께 쓴다. 월 한도 줄, 한 분의 달력, 청구 전 점검 창도 여기에 둔다 */
(() => {
  const LTC = window.LTC, { store, SERVICES } = LTC, S = LTC.schedule, P = LTC.precheck;
  const { app, esc, select, render, toast, link, won, cal, chip } = LTC.ui;
  const VISIT = Object.entries(SERVICES).filter(([, s]) => s.kind === 'visit').map(([k, s]) => [k, s.label]), codes = (svc) => SERVICES[svc].codes.map((c) => [String(c.id), c.label]);
  const DAYS = ['일', '월', '화', '수', '목', '금', '토'], dayText = (d) => `${Number(d.slice(5, 7))}.${d.slice(8)} (${DAYS[S.weekday(d)]})`;
  const today = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  const endOf = (c) => (((c.flow || {}).end || {}).date) || '', isGone = (p) => { const d = endOf(p) || p.leave; return d && d <= today() ? 1 : 0; }, byName = (a, b) => isGone(a) - isGone(b) || a.name.localeCompare(b.name, 'ko');
  const plansOf = (ym) => { const m = store.monthOf(ym); if (!Array.isArray(m.plans)) m.plans = []; return m.plans; }, staffName = (id) => (store.data.staff.find((s) => s.id === id) || {}).name || '';
  const clientOf = (id, ym) => { const c = store.data.clients.find((x) => x.id === id) || {}; return LTC.clientAsOf && c.id ? LTC.clientAsOf(c, ym) : c; };
  /* 그날 휴직 중인 직원에게는 방문을 넣지 않는다 */
  const resting = (ids, dates) => { for (const id of ids.filter(Boolean)) { const s = store.data.staff.find((x) => x.id === id), d = s && dates.find((y) => LTC.leave.pauseOn(s, y)); if (d) return `${s.name} 님은 ${Number(d.slice(5, 7))}월 ${Number(d.slice(8))}일에 휴직 중입니다. 다른 직원을 골라 주세요.`; } return ''; };

  /* 월 한도액 · 쓴 금액 · 남은 금액(파랑)이나 넘은 금액(빨강) */
  const limits = (ym) => P.limits(store.data, ym, LTC.ui.ym === ym && LTC.ui.month ? LTC.ui.month() : null);
  const leftText = (x) => (x.over ? `<b class="lim-x">${won(x.over)} 초과</b>` : `<b class="lim-o">${won(x.left)} 남음</b>`);
  function limitLine(cid, ym, all) {
    const x = (all || limits(ym))[cid], c = store.data.clients.find((q) => q.id === cid) || {}, f = P.family(store.data, ym, c, today()), kin = f && plansOf(ym).some((p) => p.clientId === cid && p.service === 'family') ? `<span class="lim-f${f.short ? ' lack' : ''}">${f.code}분 가족요양 ${f.got}/${f.need}일${f.short ? `, ${f.short}일 모자람${f.miss.length < 12 ? ` (${P.dayList(f.miss)}일)` : ''}` : ''}</span>` : '';
    if (!x) return kin ? `<p class="lim">${kin}</p>` : ''; return `<p class="lim"><span>월 한도액 <b>${won(x.limit)}</b></span><span>${x.from === 'claim' ? '청구한 금액' : '짜 둔 일정'} <b>${won(x.used)}</b></span>${leftText(x)}${kin}</p>`;
  }
  /* 한 분의 한 달 달력. 방문을 누르면 급여기록 창, +를 누르면 일정 넣기 */
  function card(c, ym) {
    const nav = LTC.ui.monthNav('pc'), wait = LTC.ui.monthWait(ym); if (wait) return `<section class="dcard"><h3>방문 일정</h3><div class="vm-r">${nav}</div>${wait}</section>`;
    const l = ((store.data.months[ym] || {}).plans || []).filter((p) => p.clientId === c.id).sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || ''))), t = today(), bad = {}; P.run({ ...store.data, clients: [store.data.clients.find((x) => x.id === c.id)] }, ym, t).forEach((x) => x.ids.forEach((id) => { if (!bad[id]) bad[id] = x; }));
    const st = (p) => (bad[p.id] && bad[p.id].lv === 'over' ? 'over' : !p.done && p.date < t ? 'soon' : bad[p.id] ? 'todo' : p.done ? 'done' : ''), tip = (p) => [[p.staffId, p.staffId2].map(staffName).filter(Boolean).join(', ') || '직원 미정', p.done ? '기록함' : p.date < t ? '기록 없음' : '예정', bad[p.id] ? P.RULES[bad[p.id].rule][0] : ''].filter(Boolean).join(', ');
    return `<section class="dcard"><h3>방문 일정</h3><div class="vm-r">${nav}${limitLine(c.id, ym)}</div>${cal(ym, (d) => ({ in: l.filter((p) => p.date === d).map((p) => chip(st(p), `${esc(p.from || p.time || '미정')} ${esc([p.staffId, p.staffId2].map(staffName).filter(Boolean).join(', ') || '직원 미정')}`, `data-pplan="${p.id}"`, tip(p))).join('') + `<button type="button" class="cv-add" data-pnew="${c.id}|${d}" aria-label="${Number(d.slice(8))}일 일정 넣기">+</button>` }), { mini: true })}
      <p class="hint">초록은 기록함, 진한 노랑은 기록 없음, 빨강은 청구가 막히는 방문, 연한 노랑은 확인할 방문입니다. 누르면 급여기록이 열립니다.</p></section>`;
  }

  /* 같은 분이 같은 까닭으로 전에 적은 사유 */
  function lastWhy(p, k) { let hit = null; Object.keys(store.data.months).forEach((ym) => ((store.data.months[ym] || {}).plans || []).forEach((q) => { if (q.id !== p.id && q.clientId === p.clientId && P.said(q, k) && (!hit || q.date > hit.date)) hit = q; })); return hit ? P.said(hit, k) : ''; }
  const whyBox = (k, text, prev) => `<div class="rs-one"><label class="f">${P.WHY[k][0]}<textarea name="rs-${k}" rows="2" placeholder="${P.WHY[k][1]}">${esc(text)}</textarea></label><p class="hint">고시 ${P.WHY[k][2]}${prev ? ` <button type="button" class="link" data-prev="${k}">지난번 사유 불러오기</button>` : ''}</p></div>`;

  function open(ym, id, date, cid) {
    const plans = plansOf(ym), old = plans.find((p) => p.id === id), dlg = document.getElementById('dlg');
    if (dlg.open) dlg.close();
    const on = LTC.clientFlow.usedIn(store.data, ym, { today: today(), ahead: true }), clients = store.data.clients.filter((c) => on(c) || (old && c.id === old.clientId)).sort(byName), staff = store.data.staff.filter((s) => LTC.clientFlow.workedIn(s, ym) || (old && [old.staffId, old.staffId2].includes(s.id))).sort(byName);
    if (!clients.length || !staff.length) { toast('먼저 수급자와 직원을 등록하세요.'); return; }
    // 새 일정은 그분의 마지막 방문이나 기본 이용 일정에서 급여·시각·직원을 가져온다
    const guess = (c) => { const l = plans.filter((p) => p.clientId === c).slice(-1)[0], r = l || ((store.data.clients.find((y) => y.id === c) || {}).routine || [])[0] || {}; return { time: r.time || '09:00', staffId: r.staffId || '', staffId2: r.staffId2 || '', service: r.service || 'care', code: r.code || '180', cog: r.cog }; };
    const first = cid || clients[0].id, p = old || Object.assign({ date: date || (ym === today().slice(0, 7) ? today() : ym + '-01'), clientId: first }, guess(first));
    const people = [['', '직원 고르기']].concat(staff.map((s) => [s.id, s.name])), name = (clients.find((c) => c.id === p.clientId) || {}).name || '';
    const bad = old ? P.run(store.data, ym, today()).filter((x) => x.rule !== 'why' && x.ids.includes(old.id)) : [], pair = old ? P.pairs(store.data, ym).of.get(old.id) : null;
    const info = old ? [old.ex ? '<span class="tagu todo">계획에 없던 방문</span>' : '', old.sid0 ? `<span>정한 요양보호사 <b>${esc(staffName(old.sid0) || '지워진 직원')}</b></span>` : '', old.hand ? '<span>태그 없이 직접 넣은 기록</span>' : '', old.half ? '<span class="neg">끝 태그 없음</span>' : '', pair && pair.c ? `<span${pair.state === 'time' ? ' class="neg"' : ''}>청구한 시각 <b>${esc(pair.c.start)} ~ ${esc(pair.c.end)}</b></span>` : pair ? '<span class="neg">청구자료에 없음</span>' : ''].filter(Boolean).join('') : '';
    dlg.classList.remove('big');
    const draw = (svc, code) => `<label class="f">급여${select(VISIT, svc, { name: 'service' })}</label><label class="f">제공시간${select(codes(svc), String(code), { name: 'code' })}</label>`;
    dlg.innerHTML = `<form method="dialog" class="win" novalidate><div class="body"><h2 id="dlg-title">${old ? `${esc(name)} ${dayText(p.date)} 급여기록` : '일정 넣기'}</h2>
      ${bad.length ? `<ul class="pl-bad">${bad.map((x) => `<li class="${x.lv}"><b>${P.RULES[x.rule][0]}</b> ${esc(x.text)}</li>`).join('')}</ul>` : ''}${info ? `<p class="pl-info">${info}</p>` : ''}
      <div class="grid"><label class="f">수급자${select(clients.map((c) => [c.id, c.name]), p.clientId, { name: 'clientId' })}</label><label class="f">요양보호사${select(people, p.staffId, { name: 'staffId' })}</label></div>
      <div class="grid" id="svc-box">${draw(p.service, p.code)}</div>
      <div class="grid" id="s2-box"${p.service === 'bath' ? '' : ' hidden'}><label class="f">두 번째 직원${select(people, p.staffId2, { name: 'staffId2' })}</label></div>
      <div class="grid"><label class="f">날짜<input type="date" name="date" value="${esc(p.date)}" min="${ym}-01" max="${ym}-${S.lastDay(ym)}"></label><label class="f">시작 시각<input type="time" name="time" value="${esc(p.time || '')}"></label></div>
      <label class="check" id="cog-box"${p.service === 'bath' || p.service === 'nurse' ? ' hidden' : ''}><input type="checkbox" name="cog"${p.cog ? ' checked' : ''}> 인지활동형 방문요양</label>
      ${old ? `<section class="sc-rec"><h3>다녀온 기록${LTC.careRecUI && p.service !== 'nurse' ? `<button type="button" class="btn small" id="p-rec">${LTC.careRec.has(p) ? '제공기록지 보기' : '제공기록지 쓰기'}</button>` : ''}</h3><label class="check"><input type="checkbox" name="done"${p.done ? ' checked' : ''}> 급여를 제공했습니다</label>
        <div class="grid"><label class="f">실제 시작<input type="time" name="from" value="${esc(p.from || '')}"></label><label class="f">실제 끝<input type="time" name="to" value="${esc(p.to || '')}"></label></div>
        <div class="chips" role="radiogroup" aria-label="계획대로 했나">${[['', '계획대로'], ['1', '다르게 제공']].map(([v, l]) => `<label class="check"><input type="radio" name="diff" value="${v}"${(p.diff ? '1' : '') === v ? ' checked' : ''}> ${l}</label>`).join('')}</div>
        <label class="f" id="why-box"${p.diff ? '' : ' hidden'}>다르게 한 사유<textarea name="why" rows="2">${esc(p.why || '')}</textarea></label>
        <label class="f">특이사항<textarea name="note" rows="3">${esc(p.note || '')}</textarea></label></section>
        <section class="sc-rec" id="rs-box"></section>
        <div class="nt-flow"><div><b>앞에서 온 자료</b><a href="${link('clients')}?sel=${encodeURIComponent(p.clientId)}&tab=staff">기본 이용 일정</a></div><div><b>이어지는 곳</b><a href="${link('board?g=c-visit')}&c=${encodeURIComponent(p.clientId)}">급여제공기록</a><a href="${link('schedule?v=check')}&c=${encodeURIComponent(p.clientId)}">청구 전 점검</a><a href="${link('services')}">서비스 실적</a></div></div>`
      : `<fieldset class="sc-rep"><legend>이달 말까지 같은 요일마다 넣기</legend><div class="chips">${[1, 2, 3, 4, 5, 6, 0].map((i) => `<label class="check"><input type="checkbox" name="wd" value="${i}"> ${DAYS[i]}</label>`).join('')}</div><p class="hint">고르지 않으면 위 날짜 하루만 넣습니다.</p></fieldset>`}</div>
      <div class="foot">${old ? '<button type="button" class="btn danger" id="p-del">일정 지우기</button>' : ''}<button type="submit" class="btn main">저장</button><button type="button" class="btn" id="p-cancel">닫기</button></div></form>`;
    const form = dlg.querySelector('form'), g = (n) => form.elements.namedItem(n), rs = Object.assign({}, (old || {}).rs);
    const svcSet = (svc, code) => { form.querySelector('#svc-box').innerHTML = draw(svc, code); form.querySelector('#s2-box').hidden = svc !== 'bath'; form.querySelector('#cog-box').hidden = svc === 'bath' || svc === 'nurse'; };
    const base = () => Object.assign({ time: g('time').value, clientId: g('clientId').value, staffId: g('staffId').value, staffId2: g('service').value === 'bath' ? g('staffId2').value : '', service: g('service').value, code: g('code').value }, g('cog').checked && !['bath', 'nurse'].includes(g('service').value) ? { cog: 1 } : { cog: 0 });
    /* 지금 적은 시각과 급여로 보아 기록지에 적어야 할 사유만 칸을 낸다 */
    const keepRs = () => form.querySelectorAll('[name^="rs-"]').forEach((e) => { rs[e.name.slice(3)] = e.value.trim(); });
    const drawRs = () => { const box = form.querySelector('#rs-box'); if (!box) return; keepRs(); const now = Object.assign({}, old, base(), { date: g('date').value || old.date, done: g('done').checked, from: g('from').value, to: g('to').value }), l = plans.map((x) => (x.id === old.id ? now : x)), ks = P.whysOf(now, l, clientOf(now.clientId, ym)), key = ks.join(); if (box.dataset.k === key) return; box.dataset.k = key;
      box.hidden = !ks.length; box.innerHTML = ks.length ? `<h3>기록지에 적을 사유</h3>${ks.map((k) => whyBox(k, rs[k] || '', lastWhy(now, k))).join('')}` : ''; };
    drawRs();
    form.addEventListener('change', (e) => { const n = e.target.name;
      if (n === 'service') svcSet(e.target.value, codes(e.target.value)[0][0]);
      if (n === 'clientId' && !old) { const y = guess(e.target.value); svcSet(y.service, y.code); g('time').value = y.time; g('staffId').value = y.staffId; g('staffId2').value = y.staffId2; }
      if (n === 'done' && e.target.checked && !g('from').value && g('time').value) { g('from').value = g('time').value; g('to').value = S.endText({ time: g('time').value, code: g('code').value }); }
      if (n === 'diff') form.querySelector('#why-box').hidden = g('diff').value !== '1';
      if (old && !/^rs-|note|why/.test(n)) drawRs();
    });
    form.addEventListener('click', async (e) => {
      if (e.target.id === 'p-cancel') dlg.close(); if (e.target.id === 'p-rec' && form.classList.contains('rd')) { dlg.close(); LTC.careRecUI.open(ym, old.id); return; } if (e.target.id === 'p-rec') { form.dataset.next = 'rec'; form.requestSubmit(); if (dlg.open) delete form.dataset.next; return; } if (e.target.dataset.prev) { g(`rs-${e.target.dataset.prev}`).value = lastWhy(Object.assign({}, old, { clientId: g('clientId').value }), e.target.dataset.prev); }
      if (e.target.id === 'p-del') { if (!(await LTC.links.ask({ title: `${(store.data.clients.find((c) => c.id === old.clientId) || {}).name || ''} ${old.date} ${old.time || ''} 일정을 지울까요?`, sections: LTC.links.plan(store.data, ym, old) }))) return; store.monthOf(ym).plans = plans.filter((y) => y.id !== id); store.save(); dlg.close(); render(); toast('일정을 지웠습니다.'); }
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const d = g('date').value, b = base(); if (!b.cog && !(old && old.cog)) delete b.cog;
      if (!d || d.slice(0, 7) !== ym) { toast(`${LTC.ui.monthLabel(ym)} 안의 날짜를 넣어 주세요.`); return; }
      const dates = old ? [d] : S.repeatDates(d, Array.from(form.querySelectorAll('[name=wd]:checked')).map((y) => y.value)), rest = old && g('done').checked ? null : resting([b.staffId, b.staffId2], dates); if (rest) { toast(rest); return; }
      if (old) {
        const diff = g('diff').value === '1', why = g('why').value.trim();
        if (g('done').checked && diff && !why) { toast('다르게 제공한 사유를 적어 주세요.'); g('why').focus(); return; }
        if (old.won && (old.date !== d || ['clientId', 'service', 'code', 'time'].some((k) => String(old[k]) !== String(b[k])))) { delete old.won; delete old.kc; } // 공단이 준 금액은 그때 일정의 것이다
        keepRs(); Object.keys(rs).forEach((k) => { if (!rs[k]) delete rs[k]; });
        Object.assign(old, b, { date: d, done: g('done').checked, from: g('from').value, to: g('to').value, diff, why: diff ? why : '', note: g('note').value.trim() }); if (Object.keys(rs).length) old.rs = rs; else delete old.rs;
      } else {
        if (!dates.length) { toast('고른 요일이 이달 남은 날에 없습니다.'); return; }
        dates.forEach((y) => plans.push(Object.assign({ id: store.id(), date: y, done: false, note: '' }, b)));
      }
      store.save(); dlg.close(); if (form.dataset.next === 'rec') LTC.ui.renderNow(); else render(); if (form.dataset.next === 'rec') { LTC.careRecUI.open(ym, old.id); return; } toast(old ? '저장했습니다.' : '일정을 넣었습니다.');
    });
    dlg.showModal();
  }

  /* 점검 한 줄을 누르면: 방문이 하나면 그 방문, 여럿이면 목록. 사유가 없는 것은 한 번에 적을 수 있다 */
  function openCheck(ym, x) {
    const dlg = document.getElementById('dlg'), all = plansOf(ym), l = x.ids.map((id) => all.find((p) => p.id === id)).filter(Boolean).sort((a, b) => a.date.localeCompare(b.date)), c = store.data.clients.find((q) => q.id === x.clientId) || {}; if (dlg.open) dlg.close();
    if (x.rule === 'give') { LTC.careRecUI.give(ym, x.clientId); return; } if (x.rule === 'norec' && l.length === 1) { LTC.careRecUI.open(ym, l[0].id); return; }
    if (!l.length) { const go = { limit: `schedule?v=client&c=${c.id}`, famless: `schedule?v=client&c=${c.id}`, conly: `billing?v=diff` }[x.rule]; location.href = go ? link(go) : `${link('clients')}?sel=${encodeURIComponent(c.id)}`; return; }
    if (l.length === 1 && !x.why) { open(ym, l[0].id); return; }
    dlg.classList.remove('big');
    dlg.innerHTML = `<form method="dialog" class="win" novalidate><div class="body"><h2 id="dlg-title">${esc(c.name || '')} ${x.why ? P.WHY[x.why][0] : P.RULES[x.rule][0]}</h2><p>${esc(x.text)}</p>
      ${x.why ? `${whyBox(x.why, '', lastWhy(l[0], x.why))}<p class="hint">고른 방문에 같은 사유를 적습니다. 날마다 다르면 방문을 하나씩 열어 적으세요.</p>` : ''}
      <table class="flowlog" data-sort-keep><thead><tr>${x.why ? '<th scope="col"><input type="checkbox" id="ck-all" checked aria-label="모두 고르기"></th>' : ''}<th scope="col">날짜</th><th scope="col">시간</th><th scope="col">급여</th><th scope="col">요양보호사</th><th scope="col">열기</th></tr></thead><tbody>${l.map((p) => `<tr>${x.why ? `<td><input type="checkbox" name="ck" value="${p.id}" checked aria-label="${dayText(p.date)} 고르기"></td>` : ''}<th scope="row" class="nw">${dayText(p.date)}</th><td class="nw">${esc(p.from || p.time || '시간 미정')} ~ ${esc(p.from ? p.to || '' : S.endText(p))}</td><td>${esc((SERVICES[p.service] || {}).label || '')}</td><td>${esc([p.staffId, p.staffId2].map(staffName).filter(Boolean).join(', ') || '직원 미정')}</td><td><button type="button" class="link" ${x.rule === 'norec' ? `data-rec="${p.id}">기록지 쓰기` : `data-pplan="${p.id}">기록 보기`}</button></td></tr>`).join('')}</tbody></table></div>
      <div class="foot">${x.why ? '<button type="submit" class="btn main">저장</button>' : ''}<button type="button" class="btn" data-close>닫기</button></div></form>`;
    const form = dlg.querySelector('form');
    form.addEventListener('change', (e) => { if (e.target.id === 'ck-all') form.querySelectorAll('[name=ck]').forEach((b) => { b.checked = e.target.checked; }); });
    form.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) dlg.close(); const b = e.target.closest('[data-pplan]'); if (b) open(ym, b.dataset.pplan); const rc = e.target.closest('[data-rec]'); if (rc) LTC.careRecUI.open(ym, rc.dataset.rec); if (e.target.dataset.prev) form.elements.namedItem(`rs-${x.why}`).value = lastWhy(l[0], x.why); });
    form.addEventListener('submit', (e) => { e.preventDefault(); if (!x.why) return; const t = form.elements.namedItem(`rs-${x.why}`).value.trim(), on = Array.from(form.querySelectorAll('[name=ck]:checked')).map((b) => b.value); if (!t) { toast('사유를 적어 주세요.'); form.elements.namedItem(`rs-${x.why}`).focus(); return; } if (!on.length) { toast('방문을 하나 이상 고르세요.'); return; }
      l.filter((p) => on.includes(p.id)).forEach((p) => { p.rs = Object.assign({}, p.rs, { [x.why]: t }); }); store.save(); dlg.close(); render(); toast(`방문 ${on.length}건에 사유를 적었습니다.`); });
    dlg.showModal();
  }

  app.addEventListener('click', (e) => { const b = e.target.closest('[data-pplan], [data-pnew]'); if (!b || b.closest('dialog')) return; if (b.dataset.pplan) open(LTC.ui.ym, b.dataset.pplan); else { const [c, d] = b.dataset.pnew.split('|'); open(LTC.ui.ym, '', d, c); } });
  LTC.planUI = { open, openCheck, card, limitLine, limits, leftText, resting, dayText };
})();
