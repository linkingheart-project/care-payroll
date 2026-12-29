/* 일정·기록: 달력에 방문 일정을 넣고, 다녀온 뒤 한 일을 기록한다 */
(() => {
  const LTC = window.LTC, { store, SERVICES } = LTC, S = LTC.schedule;
  const { app, bar, finder, esc, start, render, select, toast, empty, link } = LTC.ui;
  const VISIT = Object.entries(SERVICES).filter(([, s]) => s.kind === 'visit').map(([k, s]) => [k, s.label]);
  const codes = (svc) => SERVICES[svc].codes.map((c) => [c.id, c.label]);
  const codeLabel = (p) => ((SERVICES[p.service] || { codes: [] }).codes.find((c) => String(c.id) === String(p.code)) || {}).label || '';
  const DAYS = ['일', '월', '화', '수', '목', '금', '토'];
  const today = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  const ST = { done: ['ok', '기록함'], miss: ['err', '기록 없음'], plan: ['gray', '예정'] };

  let by = 'client', sel = '', tab = 'cal', filt = 'all';
  const plansOf = (ym) => { const m = store.monthOf(ym); if (!Array.isArray(m.plans)) m.plans = []; return m.plans; };
  const nameIn = (list) => { const o = {}; list.forEach((x) => { o[x.id] = x.name; }); return o; };
  const mine = (p, id) => (by === 'client' ? p.clientId === id : p.staffId === id || p.staffId2 === id);

  start(() => {
    const ym = LTC.ui.ym, t = today(), plans = plansOf(ym).slice().sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
    const clients = store.data.clients.slice().sort((a, b) => a.name.localeCompare(b.name, 'ko'));
    const staff = store.data.staff.filter((s) => !s.leave || s.leave.slice(0, 7) >= ym).sort((a, b) => a.name.localeCompare(b.name, 'ko'));
    const cn = nameIn(store.data.clients), sn = nameIn(store.data.staff), clash = S.clashes(plans);
    const count = { all: plans.length, done: plans.filter((p) => p.done).length, miss: plans.filter((p) => S.statusOf(p, t) === 'miss').length, clash: clash.size };
    const chips = (name, list, cur) => `<span class="chips no-print" role="group" aria-label="보는 방식">${list.map(([k, label]) => `<button type="button" class="btn small" data-${name}="${k}" aria-pressed="${cur === k}">${label}</button>`).join('')}</span>`;
    const entry = (p, who) => { const k = S.statusOf(p, t); return `<button type="button" class="ev ${k}${clash.has(p.id) ? ' clash' : ''}" data-plan="${p.id}"><b>${esc(p.time || '시간 미정')}</b> ${esc(who(p))}<small>${SERVICES[p.service].label} ${esc(codeLabel(p))}${clash.has(p.id) ? ' · 시간 겹침' : ''}</small></button>`; };

    let body = '';
    if (!clients.length || !staff.length) body = empty(`일정을 넣으려면 먼저 <a href="${link('clients')}">수급자</a>와 <a href="${link('staff')}">직원</a>을 등록하세요.`);
    else if (tab === 'cal') {
      const people = by === 'client' ? clients : staff;
      if (!people.some((x) => x.id === sel)) sel = people[0].id;
      const own = plans.filter((p) => mine(p, sel)), who = (p) => (by === 'client' ? [sn[p.staffId], sn[p.staffId2]].filter(Boolean).join('·') || '직원 미정' : cn[p.clientId] || '');
      const cur = people.find((x) => x.id === sel);
      const actual = by === 'client' ? (store.monthOf(ym).visits || []).filter((v) => v.clientId === sel).reduce((a, v) => a + (Number(v.count) || 0), 0) : null;
      body = `<div class="cl2" data-list><section class="cl-list" aria-label="${by === 'client' ? '수급자' : '직원'} 명단"><div class="cl-tools">${finder('sched', '이름 찾기')}</div>
          <ul>${people.map((x) => { const n = plans.filter((p) => mine(p, x.id)).length; return `<li data-name="${esc(x.name)}"${x.id === sel ? ' class="on"' : ''}><button type="button" class="cl-row" data-psel="${x.id}"${x.id === sel ? ' aria-current="true"' : ''}><span class="nm">${esc(x.name)}</span><span class="pill ${n ? 'ok' : 'gray'}">${n}회</span></button></li>`; }).join('')}</ul></section>
        <section class="cl-detail"><header class="cl-head"><div><h2>${esc(cur.name)}</h2><p class="sub">${LTC.ui.monthLabel(ym)} 일정 ${own.length}회 · 기록함 ${own.filter((p) => p.done).length}회${actual === null ? '' : ` · 서비스 실적 ${actual}회`}</p></div></header>
          ${actual !== null && own.length && actual && actual !== own.length ? `<ul class="cl-todo"><li class="warn">일정(${own.length}회)과 서비스 실적(${actual}회)의 횟수가 다릅니다.</li></ul>` : ''}
          <div class="cal" role="grid" aria-label="${LTC.ui.monthLabel(ym)} 달력"><div class="cal-h" role="row">${DAYS.map((d, i) => `<span role="columnheader"${i === 0 ? ' class="sun"' : ''}>${d}</span>`).join('')}</div>
          ${S.weeks(ym).map((w) => `<div class="cal-w" role="row">${w.map((d, i) => (d ? `<div class="cal-d${d === t ? ' today' : ''}" role="gridcell"><button type="button" class="cal-n${i === 0 ? ' sun' : ''}" data-day="${d}" aria-label="${Number(d.slice(8))}일에 일정 넣기">${Number(d.slice(8))}${d === t ? '<i>오늘</i>' : ''}</button>${own.filter((p) => p.date === d).map((p) => entry(p, who)).join('')}</div>` : '<div class="cal-d off" role="gridcell"></div>')).join('')}</div>`).join('')}</div>
          <p class="hint">날짜를 누르면 일정을 넣고, 일정을 누르면 고치거나 한 일을 기록합니다. 일정은 급여 계산에 쓰는 <a href="${link('services')}">서비스 실적</a>과 따로 저장됩니다.</p></section></div>`;
    } else {
      const shown = plans.filter((p) => filt === 'all' || (filt === 'miss' ? S.statusOf(p, t) === 'miss' : filt === 'clash' ? clash.has(p.id) : p.done));
      body = `<div class="actions" style="margin:12px 0">${chips('pfilt', [['all', `전체 (${count.all})`], ['miss', `기록 없음 (${count.miss})`], ['done', `기록함 (${count.done})`], ['clash', `시간 겹침 (${count.clash})`]], filt)}</div>
        ${shown.length ? `<div data-list><div class="head"><p class="lead">${shown.length}건</p><div class="actions">${finder('schedlog', '이름 찾기')}</div></div><div class="scroll"><table>
          <thead><tr><th scope="col">날짜</th><th scope="col">시간</th><th scope="col">수급자</th><th scope="col">직원</th><th scope="col">서비스</th><th scope="col">상태</th><th scope="col">기록</th><th scope="col"><span class="sr">고치기</span></th></tr></thead>
          <tbody>${shown.map((p) => { const k = S.statusOf(p, t); return `<tr data-name="${esc([cn[p.clientId], sn[p.staffId], sn[p.staffId2]].filter(Boolean).join(' '))}"><td class="nw">${Number(p.date.slice(5, 7))}.${p.date.slice(8)} (${DAYS[S.weekday(p.date)]})</td><td class="nw">${p.time ? `${esc(p.time)}~${S.endText(p)}` : '–'}</td><th scope="row" class="nw">${esc(cn[p.clientId] || '')}</th><td class="nw">${esc([sn[p.staffId], sn[p.staffId2]].filter(Boolean).join(', ') || '–')}</td><td class="nw">${SERVICES[p.service].label} ${esc(codeLabel(p))}</td><td class="nw"><span class="pill ${ST[k][0]}">${ST[k][1]}</span>${clash.has(p.id) ? ' <span class="pill warn">시간 겹침</span>' : ''}</td><td>${esc(p.note || '')}</td><td class="r"><button type="button" class="link" data-plan="${p.id}">${p.done ? '고치기' : '기록'}</button></td></tr>`; }).join('')}</tbody></table></div></div>` : empty('해당하는 일정이 없습니다.')}`;
    }
    app.innerHTML = `${bar('일정·기록', '<button type="button" class="btn" id="copy-prev">지난달 일정 복사</button><button type="button" class="btn main" id="add-plan">일정 넣기</button>')}
      ${LTC.ui.kpis([['이달 일정', `${count.all}건`], ['기록함', `${count.done}건`, '', 'teal'], ['기록 없음 (지난 날)', `${count.miss}건`, '', count.miss ? 'neg' : ''], ['시간 겹침', `${count.clash}건`, '', count.clash ? 'neg' : '']])}
      <div class="actions" style="margin-bottom:4px">${chips('ptab', [['cal', '달력'], ['log', '기록 목록']], tab)}${tab === 'cal' ? chips('pby', [['client', '수급자별'], ['staff', '직원별']], by) : ''}</div>
      ${body}<dialog id="dlg" aria-labelledby="dlg-title"></dialog>`;
  });

  function open(id, date) {
    const ym = LTC.ui.ym, plans = plansOf(ym), old = plans.find((p) => p.id === id), dlg = document.getElementById('dlg');
    const clients = store.data.clients.slice().sort((a, b) => a.name.localeCompare(b.name, 'ko')), staff = store.data.staff.filter((s) => !s.leave).sort((a, b) => a.name.localeCompare(b.name, 'ko'));
    if (!clients.length || !staff.length) { toast('먼저 수급자와 직원을 등록하세요.'); return; }
    const last = plans.filter((p) => by === 'client' && p.clientId === sel).slice(-1)[0];
    const p = old || { date: date || (ym === today().slice(0, 7) ? today() : ym + '-01'), time: last ? last.time : '09:00', clientId: by === 'client' && sel ? sel : clients[0].id, staffId: by === 'staff' && sel ? sel : last ? last.staffId : '', staffId2: '', service: last ? last.service : 'care', code: last ? last.code : '180', done: false, note: '' };
    const people = [['', '직원 고르기']].concat(staff.map((s) => [s.id, s.name]));
    dlg.classList.remove('big');
    const draw = (svc, code) => `<label class="f">서비스${select(VISIT, svc, { name: 'service' })}</label><label class="f">제공시간${select(codes(svc), code, { name: 'code' })}</label>`;
    dlg.innerHTML = `<form method="dialog" novalidate><div class="body"><h2 id="dlg-title">${old ? '일정 고치기 · 기록' : '일정 넣기'}</h2>
      <div class="grid2"><label class="f">수급자${select(clients.map((c) => [c.id, c.name]), p.clientId, { name: 'clientId' })}</label><label class="f">직원${select(people, p.staffId, { name: 'staffId' })}</label></div>
      <div class="grid2" id="svc-box" style="margin-top:14px">${draw(p.service, p.code)}</div>
      <label class="f" id="s2-box" style="margin-top:14px"${p.service === 'bath' ? '' : ' hidden'}>두 번째 직원 (방문목욕)${select(people, p.staffId2, { name: 'staffId2' })}</label>
      <div class="grid2" style="margin-top:14px"><label class="f">날짜<input type="date" name="date" value="${esc(p.date)}" min="${ym}-01" max="${ym}-${S.lastDay(ym)}"></label><label class="f">시작 시각<input type="time" name="time" value="${esc(p.time || '')}"></label></div>
      ${old ? `<label class="check" style="margin-top:16px"><input type="checkbox" name="done"${p.done ? ' checked' : ''}> 서비스를 마쳤습니다</label>
        <label class="f" style="margin-top:14px">한 일·특이사항<textarea name="note" rows="4">${esc(p.note || '')}</textarea></label>`
      : `<fieldset style="margin-top:16px"><legend>이달 말까지 같은 요일마다 넣기</legend><p class="hint">요일을 고르지 않으면 위 날짜 하루만 넣습니다.</p><div class="chips">${DAYS.map((d, i) => `<label class="check"><input type="checkbox" name="wd" value="${i}"> ${d}</label>`).join('')}</div></fieldset>`}</div>
      <div class="foot">${old ? '<button type="button" class="btn danger" id="p-del">일정 지우기</button>' : ''}<button type="button" class="btn" id="p-cancel">취소</button><button type="submit" class="btn main">저장</button></div></form>`;
    const form = dlg.querySelector('form'), f = (n) => form.elements.namedItem(n);
    form.addEventListener('change', (e) => {
      if (e.target.name !== 'service') return;
      const svc = e.target.value;
      form.querySelector('#svc-box').innerHTML = draw(svc, codes(svc)[0][0]);
      form.querySelector('#s2-box').hidden = svc !== 'bath';
    });
    form.addEventListener('click', (e) => {
      if (e.target.id === 'p-cancel') dlg.close();
      if (e.target.id === 'p-del') { store.monthOf(ym).plans = plans.filter((x) => x.id !== id); store.save(); dlg.close(); render(); toast('일정을 지웠습니다.'); }
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const date = f('date').value;
      if (!date || date.slice(0, 7) !== ym) { toast(`${LTC.ui.monthLabel(ym)} 안의 날짜를 넣어 주세요.`); return; }
      const base = { time: f('time').value, clientId: f('clientId').value, staffId: f('staffId').value, staffId2: f('service').value === 'bath' ? f('staffId2').value : '', service: f('service').value, code: f('code').value };
      if (old) Object.assign(old, base, { date, done: f('done').checked, note: f('note').value.trim() });
      else {
        const days = Array.from(form.querySelectorAll('[name=wd]:checked')).map((x) => x.value), dates = S.repeatDates(date, days);
        if (!dates.length) { toast('고른 요일이 이달 남은 날에 없습니다.'); return; }
        dates.forEach((d) => plans.push(Object.assign({ id: store.id(), date: d, done: false, note: '' }, base)));
        if (by === 'client') sel = base.clientId; else if (base.staffId) sel = base.staffId;
      }
      store.save(); dlg.close(); render(); toast(old ? '저장했습니다.' : '일정을 넣었습니다.');
    });
    dlg.showModal();
  }

  async function copyPrev() {
    const ym = LTC.ui.ym, prev = S.prevMonth(ym), src = (store.data.months[prev] || {}).plans || [], plans = plansOf(ym);
    if (!src.length) { toast(`${LTC.ui.monthLabel(prev)}에 넣어 둔 일정이 없습니다.`); return; }
    if (plans.length && !(await LTC.ui.ask(`${LTC.ui.monthLabel(ym)}에 이미 일정 ${plans.length}건이 있습니다. 지난달 일정을 더 넣을까요? 있던 일정은 그대로 둡니다.`))) return;
    const alive = new Set(store.data.clients.map((c) => c.id)), next = S.copyMonth(src.filter((p) => alive.has(p.clientId)), ym, store.id);
    next.forEach((p) => plans.push(p));
    store.save(); render(); toast(`지난달 일정 ${next.length}건을 같은 주·같은 요일로 넣었습니다.`);
  }

  app.addEventListener('click', (e) => {
    const b = e.target.closest('[data-psel], [data-ptab], [data-pby], [data-pfilt], [data-plan], [data-day], #add-plan, #copy-prev');
    if (!b) return;
    const d = b.dataset;
    if (b.id === 'add-plan') { open('', ''); return; }
    if (b.id === 'copy-prev') { copyPrev(); return; }
    if (d.plan) { open(d.plan); return; }
    if (d.day) { open('', d.day); return; }
    if (d.psel) sel = d.psel; else if (d.ptab) tab = d.ptab; else if (d.pby) { by = d.pby; sel = ''; } else if (d.pfilt) filt = d.pfilt;
    render();
  });
})();
