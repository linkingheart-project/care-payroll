/* 근무·수당: 방문 실적으로 잡히지 않는 시간과 이달만의 수당·공제 */
(() => {
  const LTC = window.LTC, { store, fmt, num, sum, JOBS } = LTC;
  const { app, bar, esc, won, start, render, number, empty, notices, link } = LTC.ui, K = LTC.kit;
  const f = { q: '', job: '', pay: '', extra: '' }, F = K.filters(f); let opened = '';
  const COLS = [
    ['ot', '연장'], ['night', '야간'], ['hol', '휴일<br>8시간 이내'], ['hol8', '휴일<br>8시간 초과'], ['paidHol', '유급휴일<br>(쉰 날)'], ['annual', '연차'],
  ];

  function extraList(s, e, kind) {
    const pay = kind === 'allow', l = e[kind] || [];
    return `<section><h3>${pay ? '이달 수당' : '기타 공제'}<button type="button" class="btn small" data-rowadd="${kind}">${pay ? '수당 추가' : '공제 추가'}</button></h3>
      ${l.map((a, i) => `<div class="wx-r" data-kind="${kind}" data-i="${i}">
        <input type="text" data-a="name" data-key="${kind}${i}n-${s.id}" aria-label="이름" placeholder="${pay ? '예: 명절 상여' : '예: 가불금'}" value="${esc(a.name || '')}">
        ${number(a.amount, { 'data-a': 'amount', 'data-key': `${kind}${i}a-${s.id}`, 'aria-label': '금액' })}
        ${pay ? `${LTC.ui.select([['tax', '과세'], ['free', '비과세']], a.taxMode || (a.nontax || (!a.grant && LTC.allowanceKind(a.name)) ? 'free' : 'tax'), { 'data-a': 'taxMode', 'aria-label': '과세 구분' })}<label class="check"><input type="checkbox" data-a="grant"${a.grant ? ' checked' : ''}> 공단 지원금</label>` : ''}
        <button type="button" class="link del" data-rowdel>지우기</button></div>`).join('') || `<p class="hint">${pay ? '상여, 명절 수당처럼 이달에만 주는 돈을 넣습니다.' : '가불금, 사우회비처럼 급여에서 빼는 돈을 넣습니다.'}</p>`}</section>`;
  }

  function row(p, month) {
    const s = p.staff, e = month.work[s.id] || {}, hourly = s.payType !== 'monthly', visitHours = sum(Object.values(p.serviceHours)), on = opened === s.id, na = (e.allow || []).length, nd = (e.deduct || []).length;
    const input = (k, label) => number(e[k], { 'data-f': k, 'data-key': k + '-' + s.id, 'aria-label': `${s.name} ${label}`, zero: k === 'weeks' });
    return `<tr data-id="${s.id}"${on ? ' class="pick"' : ''}><th scope="row">${esc(s.name)} <span class="mut">${(JOBS.find((j) => j.id === s.job) || JOBS[0]).label}, ${hourly ? '시급' : '월급'}</span></th>
      <td>${visitHours ? fmt(visitHours) : '–'}</td><td>${hourly ? input('hours', '방문 외 근무시간') : `<label class="wx-ab">${input('absent', '무급 시간')}무급</label>`}</td>
      ${COLS.map(([k, l]) => `<td>${input(k, l.replace('<br>', ' '))}</td>`).join('')}<td>${p.plainJuhyu ? input('weeks', '주휴 주 수') : '–'}</td>
      <td class="r"><b>${won(p.gross)}</b></td><td class="bd-click" data-open tabindex="0" role="button" aria-label="${esc(s.name)} 수당과 공제 열기">${[na && `수당 ${na}`, nd && `공제 ${nd}`].filter(Boolean).join(', ') || '넣기'}</td></tr>`;
  }

  const visited = (p) => Object.keys(p.serviceHours).length > 0; // 방문한 직원을 위로

  start(() => {
    const m = LTC.ui.month(), five = m.ctx.org.five !== false, kindOf = (p) => { const e = m.month.work[p.staff.id] || {}; return (e.allow || []).length || (e.deduct || []).length ? 'has' : 'no'; };
    const list = m.pays.slice().sort((a, b) => visited(b) - visited(a)).filter((p) => (!f.job || p.staff.job === f.job) && (!f.pay || (p.staff.payType === 'monthly' ? 'monthly' : 'hourly') === f.pay) && (!f.extra || kindOf(p) === f.extra) && F.hit(p.staff.name));
    if (!list.some((p) => p.staff.id === opened)) opened = (list.find((p) => kindOf(p) === 'has') || list[0] || { staff: {} }).staff.id || '';
    const cur = list.find((p) => p.staff.id === opened), ce = cur ? m.month.work[opened] || {} : {}, jobs = JOBS.filter((j) => m.pays.some((p) => p.staff.job === j.id));
    const HELP = `<ul><li>방문시간은 <a href="${link('services')}">서비스 실적</a>에서 가져옵니다. 여기에는 그 밖의 근무시간과 가산 대상 시간을 넣습니다.</li><li>모든 칸은 시간 단위입니다. ${five ? '연장은 1.5배, 야간(22~06시)은 0.5배 추가, 휴일은 1.5배, 8시간을 넘긴 휴일근로는 2배로 계산합니다.' : '설정에서 5인 미만 사업장으로 골라 연장·야간·휴일 가산 없이 계산합니다.'}</li><li>유급휴일(쉰 날)에는 일하지 않고 유급으로 쉰 시간만 넣습니다.</li><li>연차에는 시급제 직원의 연차 사용이나 미사용 수당으로 줄 시간을 넣습니다. 급여계약의 기본급에 연차수당을 포함했다면 비워 두세요.</li><li>일요일·공휴일 방문의 휴일 가산과 공휴일 유급휴일수당은 서비스 실적에서 자동으로 계산하므로 여기에 다시 넣지 마세요. 주 15시간 미만으로 일한 직원은 근로기준법 제18조에 따라 둘 다 넣지 않습니다.</li><li>주휴 주 수를 비우면 월평균 4.345주로 계산합니다. 결근으로 주휴가 빠진 주가 있으면 주 수를 직접 넣으세요.</li><li>선임 요양보호사 수당이나 농어촌 지원금처럼 공단에서 받아 주는 돈은 ‘공단 지원금’을 켜면 매출에도 잡힙니다.</li></ul>`;
    app.innerHTML = `
      ${bar('근무·수당')}${notices(m)}
      ${m.pays.length ? `${LTC.ui.kpis([['총 근무시간', `${fmt(Math.round(m.pays.reduce((a, p) => a + p.workedHours, 0) * 10) / 10)}시간`], ['일한 직원', `${m.pays.filter((p) => p.workedHours > 0).length}명`], ['지급 총액 (세전)', won(m.cost.wage)], ['급여계약이 없는 직원', `${m.noPay}명`, m.noPay ? `<a href="${link('contracts')}">급여계약 넣기</a>` : '', m.noPay ? 'bad' : '']])}
      ${F.line(`${F.find('직원')}${F.box('job', '직종', [['', '전체']].concat(jobs.map((j) => [j.id, j.label])))}${F.box('pay', '급여 형태', [['', '전체'], ['hourly', '시급'], ['monthly', '월급']])}${F.box('extra', '수당·공제', [['', '전체'], ['has', '있음'], ['no', '없음']])}${LTC.ui.help(HELP)}`, `${list.length}명`)}
      <fieldset class="wx-two"${m.month.closed ? ' disabled' : ''}><div class="scroll"><table class="bd v2 lk wx" data-sort-keep>
        <thead><tr><th scope="col">직원</th><th scope="col" class="wx-n">방문<br>시간</th><th scope="col">방문 외<br>시간</th>${COLS.map(([, l]) => `<th scope="col">${l}</th>`).join('')}<th scope="col" class="wx-n">주휴<br>주 수</th><th scope="col">지급총액</th><th scope="col" class="wx-n">수당·<br>공제</th></tr></thead>
        <tbody>${list.map((p) => row(p, m.month)).join('') || '<tr class="bd-none"><td colspan="12">조건에 맞는 직원이 없습니다.</td></tr>'}</tbody>
        ${list.length === m.pays.length ? `<tfoot><tr><th scope="row">합계</th><td>${fmt(sum(m.pays, (p) => sum(Object.values(p.serviceHours))))}</td><td colspan="8"></td><td class="r">${won(m.cost.wage)}</td><td></td></tr></tfoot>` : ''}</table></div>
        ${cur ? `<aside class="wx-side" data-id="${opened}"><h2>${esc(cur.staff.name)} <small>${(JOBS.find((j) => j.id === cur.staff.job) || JOBS[0]).label}, ${cur.staff.payType === 'monthly' ? '월급' : '시급'}</small></h2><div>${extraList(cur.staff, ce, 'allow')}${extraList(cur.staff, ce, 'deduct')}</div><footer>지급총액<b>${won(cur.gross)}</b></footer></aside>` : ''}</fieldset>` : empty('이달에 재직 중인 직원이 없습니다.', `<a class="btn main" href="${link('staff')}">직원 등록하기</a>`)}`;
  });

  const entry = (id) => { const w = store.monthOf(LTC.ui.ym).work; return (w[id] = w[id] || {}); };

  app.addEventListener('click', async (e) => {
    const tr = e.target.closest('[data-id]');
    if (!tr) return;
    const id = tr.dataset.id;
    if (e.target.closest('[data-open], tr[data-id] th')) {
      opened = id; render();
      if (window.innerWidth <= 1023) setTimeout(() => { const x = document.querySelector('.wx-side'); if (x) x.scrollIntoView({ block: 'start' }); }, 60);
      return;
    }
    if (e.target.matches('[data-rowadd]')) {
      const kind = e.target.dataset.rowadd, en = entry(id);
      en[kind] = (en[kind] || []).concat({ taxMode:'tax', name: '', amount: 0 });
      store.save(); render();
    }
    if (e.target.matches('[data-rowdel]')) {
      const r = e.target.closest('[data-kind]'), x0 = (entry(id)[r.dataset.kind] || [])[Number(r.dataset.i)] || {}; if (x0.amount && !(await LTC.links.ask({ title: `${x0.name || '이름 없는 항목'} ${LTC.ui.won(x0.amount)}을 지울까요?`, sections: LTC.links.list('이 금액이 들어간 곳', LTC.links.REDO, [`${(store.data.staff.find((s) => s.id === id) || {}).name || ''} ${LTC.ui.monthLabel(LTC.ui.ym)} 급여`]) }))) return;
      entry(id)[r.dataset.kind].splice(Number(r.dataset.i), 1);
      store.save(); render();
    }
  });

  app.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-open]')) { e.preventDefault(); e.target.click(); } });

  app.addEventListener('change', (e) => {
    const t = e.target, tr = t.closest('[data-id]');
    if (!tr) return;
    const en = entry(tr.dataset.id);
    if (t.dataset.f) {
      if (t.value.trim() === '') delete en[t.dataset.f]; else en[t.dataset.f] = Math.max(0, num(t.value));
    } else if (t.dataset.a) {
      const r = t.closest('[data-kind]'), item = en[r.dataset.kind][Number(r.dataset.i)];
      if(t.dataset.a==='taxMode') item.nontax=t.value==='free';
      item[t.dataset.a] = t.type === 'checkbox' ? t.checked : t.dataset.a === 'amount' ? Math.max(0, num(t.value)) : t.value.trim();
    } else return;
    store.save(); render();
  });
})();
