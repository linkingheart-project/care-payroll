/* 홈: 왼쪽 위 이름을 누르면 오는 첫 화면. 오늘 일정과 먼저 할 일을 모아 보여 주고, 누르면 그 화면으로 간다 */
(() => {
  const LTC = window.LTC, { store } = LTC, K = LTC.kit, R = LTC.ready, B = LTC.board, T = LTC.trip, WS = LTC.cloud && LTC.cloud.weeklyStore;
  const { app, bar, esc, start, render, link } = LTC.ui, { cell } = K, copay = B.copayer(store.data);
  let weekly = null, asked = false, failed = false;
  function loadWeekly() {
    if (asked) return; asked = true;
    if (!(WS && WS.on)) { weekly = Array.isArray(store.data.weekly) ? store.data.weekly : []; return; }
    WS.load().then((r) => { weekly = r.list || []; render(); }, () => { failed = true; render(); });
  }
  const cn = (id) => (store.data.clients.find((c) => c.id === id) || {}).name || '', sn = (id) => (store.data.staff.find((s) => s.id === id) || {}).name || '';
  const RANK = { over: 0, soon: 1, todo: 2 }, SAY = { over: '기한 지남', soon: '7일 안', todo: '할 일' };
  const names = (l) => l.slice(0, 4).join(', ') + (l.length > 4 ? ` 외 ${l.length - 4}명` : '');
  const day = (d) => { const x = new Date(d + 'T00:00:00Z'); return `${x.getUTCFullYear()}년 ${x.getUTCMonth() + 1}월 ${x.getUTCDate()}일 ${['일', '월', '화', '수', '목', '금', '토'][x.getUTCDay()]}요일`; };

  /* 그래프: 값마다 이름과 숫자를 글자로 함께 적고, 자세한 값은 마우스를 올리면 보인다 */
  const pct = (a, b) => (b ? Math.round(a / b * 100) : 0), card = (page, title, more, body, cls) => `<section class="hm-card ${cls || ''}"><h2><a href="${link(page)}">${title}</a><small>${more}</small></h2>${body}</section>`;
  const gauge = (n, list, none) => (none ? `<p class="mut">${none}</p>` : `<div class="hm-ga"><svg viewBox="0 0 120 120" role="img" aria-label="${n}%"><circle cx="60" cy="60" r="50" pathLength="100"/>${n ? `<circle class="on" cx="60" cy="60" r="50" pathLength="100" stroke-dasharray="${Math.min(100, n)} 100" transform="rotate(-90 60 60)"/>` : ''}<text x="60" y="68" text-anchor="middle">${n}%</text></svg><dl>${list.map(([k, v, c]) => `<div${c ? ` class="${c}"` : ''}><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></div>`);
  function cols(D, ym) {
    const months = Array.from({ length: 12 }, (_, i) => { let y = Number(ym.slice(0, 4)), m = Number(ym.slice(5)) - 11 + i; if (m < 1) { m += 12; y -= 1; } return `${y}-${String(m).padStart(2, '0')}`; });
    const rows = months.map((m) => [m, (((D.months || {})[m] || {}).visits || []).reduce((a, v) => a + (Number(v.count) || 0), 0)]), top = Math.max(1, ...rows.map((r) => r[1])), last = rows.filter((r) => r[1]).pop();
    if (!last) return ['', '<p class="mut">청구자료를 올리면 달마다 방문 횟수가 나옵니다.</p>'];
    return [`${Number(last[0].slice(5))}월 ${LTC.fmt(last[1])}회`, `<ol class="hm-bars">${rows.map(([m, n]) => `<li tabindex="0" title="${Number(m.slice(0, 4))}년 ${Number(m.slice(5))}월 ${LTC.fmt(n)}회" aria-label="${Number(m.slice(5))}월 ${n}회"><em>${n === top || m === last[0] ? LTC.fmt(n) : ''}</em><i style="height:calc((100% - 20px) * ${n ? Math.max(.02, n / top).toFixed(3) : 0})"></i><span>${Number(m.slice(5))}월</span></li>`).join('')}</ol>`];
  }
  function care(D, t, ym) {
    const o = { today: t, ym, byYear: true, all: false, named: true, weekly: weekly || [], copay }, sum = (id, re) => { const b = B.build(id, D, o); return b.cols.reduce((a, c, i) => (re.test(c.label) ? [a[0] + b.count[i].done, a[1] + b.count[i].target] : a), [0, 0]); };
    return [['낙상위험도', 'c-assess', /낙상/], ['욕창위험도', 'c-assess', /욕창/], ['인지기능', 'c-assess', /인지/], ['욕구사정', 'c-assess', /욕구사정/], ['급여제공계획', 'c-plan', /^계획서/], ['결과평가', 'c-review', /^결과평가/], ['건강검진', 's-health', new RegExp(`^${t.slice(0, 4)}년`)], ['직원상담', 's-talk', /분기/]].map(([n, id, re]) => [n, `board?g=${id}`, ...sum(id, re)]).filter((r) => r[3] && LTC.ui.canOpen(r[1]));
  }

  function first() {
    app.innerHTML = `${bar('홈').replace('</h1>', `</h1><a class="btn hm-flow" href="${link('flow')}">업무흐름도</a>${LTC.app ? LTC.app.btn() : ''}`)}<div class="empty"><p>아직 이 화면에 보여 드릴 자료가 없습니다. 이미 쓰던 자료가 있으면 로그인하세요. 서버에서 불러옵니다.</p><div class="actions"><a class="btn main" href="${link('settings')}">로그인하기</a><a class="btn" href="${link('paynow')}">처음 시작하기</a></div></div>`;
  }
  function home() {
    loadWeekly(); const D = store.data, t = K.today(), ym = t.slice(0, 7);
    const F = LTC.clientFlow, using = D.clients.filter((c) => String(c.name || '').trim() && !['초기상담', '보류'].includes(B.stageOf(c, D)) && !F.ended(c)).length, working = D.staff.filter((s) => !s.leave || s.leave >= t).length;
    const plans = (((D.months || {})[ym] || {}).plans || []).filter((p) => p.date === t).sort((a, b) => (a.time || '99').localeCompare(b.time || '99')), done = plans.filter((p) => p.done).length;
    const trips = ((D.trips || {}).plans || []).filter((p) => p.month === ym).map((p) => ({ p, l: T.dayVisits(p, t) })).filter((x) => x.l.length), nTrip = trips.reduce((a, x) => a + x.l.length, 0);
    const give = [...new Set([LTC.careRec.plus(`${ym}-01`, -1).slice(0, 7), ym].flatMap((m) => LTC.careRec.toGive(D, m, t).filter((x) => !x.gave && !x.free).map((x) => `${x.clientId}|${m}`)))], giveJob = give.length ? [{ page: 'schedule?v=give', u: 'soon', name: '손으로 쓴 제공기록지 전달', left: '', names: [...new Set(give.map((x) => (D.clients.find((c) => c.id === x.split('|')[0]) || {}).name || ''))] }] : [];
    const wrong = D.staff.filter((s) => s.leave && F.workAfter(D, s)), wrongJob = wrong.length ? [{ page: wrong.length === 1 ? `staff?edit=${encodeURIComponent(wrong[0].id)}` : 'staff', u: 'soon', name: '퇴사일 뒤에 방문이 있는 직원', left: '', names: wrong.map((s) => s.name) }] : [];
    const jobs = R.duties(D, { today: t, ym, weekly: weekly || undefined, copay }).concat(giveJob, wrongJob).filter((r) => r.u !== 'done' && LTC.ui.canOpen(r.page)).sort((a, b) => RANK[a.u] - RANK[b.u]), late = jobs.filter((r) => r.u === 'over').length;
    const posts = LTC.desk.board(D, t, true).slice(0, 4), hands = (D.hands || []).filter((r) => !r.ok).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);
    const months = D.months || {}, recMonth = (months[ym] || {}).plans || [], due = recMonth.filter((p) => p.date <= t), rec = due.filter((p) => p.done).length, [vn, vb] = cols(D, ym), docs = care(D, t, ym);
    let pm = ym, bill = null; Object.keys(months).filter((m) => m <= ym).sort().reverse().some((m) => { const c = copay(m); if (c && Object.values(c).some((x) => x.due > 0)) { pm = m; bill = Object.values(c); return true; } return false; });
    const want = bill ? bill.reduce((a, x) => a + x.due, 0) : 0, got = bill ? bill.reduce((a, x) => a + Math.min(x.due, x.paid), 0) : 0, owe = bill ? bill.filter((x) => x.paid < x.due).length : 0;
    const box = (page, n, l, s, st) => `<a class="hm-box${st ? ` ${st}` : ''}" href="${link(page)}"><span>${l}</span><b>${n}</b><small>${s}</small></a>`;
    const side = (page, title, more, list, none) => `<section class="hm-side"><h2><a href="${link(page)}">${title}</a><small>${more}</small></h2>${list.length ? `<ul>${list.join('')}</ul>` : `<p class="mut">${none}</p>`}</section>`;
    app.innerHTML = `${bar(`홈 <small class="hm-day">${day(t)}</small>`).replace('</h1>', `</h1><a class="btn hm-flow" href="${link('flow')}">업무흐름도</a>${LTC.app ? LTC.app.btn() : ''}`)}
      <div class="hm-top">${box('board?g=c-home', `${using}명`, '이용 수급자', '전체 현황')}${box('board?g=s-home', `${working}명`, '근무 직원', '전체 현황')}${box('schedule?v=day', `${plans.length}건`, '오늘 방문', plans.length ? `기록한 것 ${done}건` : '일정이 없음')}${box('trip', `${nTrip}곳`, '오늘 출장', trips.length ? esc(trips.map((x) => `${sn(x.p.staffId)} ${x.l.length}곳`).join(', ')) : '출장이 없음')}${box('office', `${late}가지`, '지난 할 일', `남은 할 일 ${jobs.length}가지`, late ? 'over' : '')}</div>
      <div class="hm-charts">${card('claims', '달마다 방문 횟수', vn, vb)}
        ${card('schedule?v=miss', '이달 방문 기록', '오늘까지', gauge(pct(rec, due.length), [['기록함', `${rec}건`], ['남음', `${due.length - rec}건`, due.length - rec ? 'bad' : '']], due.length ? '' : '이달 방문 일정이 없습니다.'))}
        ${card('copay', '본인부담금 받은 비율', bill ? `${Number(pm.slice(5))}월분` : '', gauge(pct(got, want), [['받음', `${LTC.fmt(got)}원`], ['남음', `${LTC.fmt(want - got)}원`], ['미납', `${owe}명`, owe ? 'bad' : '']], bill ? '' : '청구한 본인부담금이 없습니다.'))}
        ${card(['board?g=c-assess', 'board?g=c-plan', 'board?g=c-home'].find(LTC.ui.canOpen) || 'settings', '서류·평가 진행', `${t.slice(0, 4)}년`, docs.length ? `<ul class="hm-prog">${docs.map(([n, page, d, a]) => `<li><a href="${link(page)}" title="${n} ${a}건 중 ${d}건"><span>${n}</span><i><b style="width:${pct(d, a)}%"></b></i><em>${d}/${a}</em></a></li>`).join('')}</ul>` : '<p class="mut">아직 쓸 서류가 없습니다.</p>')}</div>
      <div class="hm-main"><section class="hm-jobs"><h2><a href="${link('office')}">먼저 할 일</a><small>기한이 급한 것부터${failed ? '. 서버에 닿지 않아 상태변화기록은 뺐습니다' : ''}</small></h2>
        <ul>${jobs.map((r) => `<li><a href="${link(r.page)}">${cell(r.u, SAY[r.u])}<b>${esc(r.name)}</b><span>${esc(r.names.length ? names(r.names) : r.left)}</span><em>${r.names.length ? `${r.names.length}명` : ''}</em></a></li>`).join('') || '<li class="mut">남은 할 일이 없습니다.</li>'}</ul></section>
        <div class="hm-right">${side('schedule?v=day', '오늘 방문', plans.length ? `${plans.length}건` : '', plans.slice(0, 8).map((p) => `<li><b>${esc(p.time || '시각 없음')}</b><span>${esc(cn(p.clientId))}</span><em>${esc(sn(p.staffId))}</em></li>`).concat(plans.length > 8 ? [`<li class="mut">그 밖에 ${plans.length - 8}건</li>`] : []), '오늘은 방문 일정이 없습니다.')}
          ${side('trip', '오늘 출장', nTrip ? `${nTrip}곳` : '', trips.flatMap((x) => x.l.map((v) => `<li><b>${esc(v.start || v.arrive || '시각 없음')}</b><span>${esc(cn(v.clientId))}</span><em>${esc(sn(x.p.staffId))}</em></li>`)).slice(0, 6), '오늘은 출장이 없습니다.')}
          ${side('desk', '공지·자료실', '', posts.map((p) => `<li><a href="${link(`desk?open=${encodeURIComponent(p.id)}`)}"><span>${esc(p.title)}</span><em>${esc(K.dayText(p.date))}</em></a></li>`), '올린 글이 없습니다.')}
          ${hands.length && LTC.ui.canOpen('desk?v=hand') ? side('desk?v=hand', '확인할 업무 인계', `${hands.length}건`, hands.map((r) => `<li><b>${esc(K.dayText(r.date))}</b><span>${esc(sn(r.from))} → ${esc(sn(r.to))}</span></li>`), '') : ''}</div></div>`;
  }
  start(() => (store.data.staff.length || store.data.clients.length ? home() : first()));
})();
