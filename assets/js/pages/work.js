/* 근무·수당: 방문 실적으로 잡히지 않는 시간과 이달만의 수당·공제 */
(() => {
  const LTC = window.LTC, { store, fmt, num, sum, JOBS } = LTC;
  const { app, bar, finder, esc, won, start, render, number, empty, notices, link } = LTC.ui;
  const opened = new Set();
  const COLS = [
    ['ot', '연장'], ['night', '야간'], ['hol', '휴일<br>8시간 이내'], ['hol8', '휴일<br>8시간 초과'], ['paidHol', '유급휴일<br>(쉰 날)'], ['annual', '연차'],
  ];

  function extraList(s, e, kind) {
    const pay = kind === 'allow';
    return `<div><h3>${pay ? '이달 수당' : '기타 공제'}</h3>
      <p class="hint">${pay ? '상여, 명절 수당 등 이달에만 주는 돈입니다. 선임 요양보호사 수당이나 농어촌 지원금처럼 공단에서 받아 주는 돈은 ‘공단 지원금’을 켜면 매출에도 잡힙니다.' : '가불금, 사우회비처럼 급여에서 빼는 돈입니다.'}</p>
      <div class="mini">${(e[kind] || []).map((a, i) => `<div class="row" data-kind="${kind}" data-i="${i}">
        <input type="text" data-a="name" data-key="${kind}${i}n-${s.id}" aria-label="이름" placeholder="${pay ? '예: 명절 상여' : '예: 가불금'}" value="${esc(a.name || '')}">
        ${number(a.amount, { 'data-a': 'amount', 'data-key': `${kind}${i}a-${s.id}`, 'aria-label': '금액' })}
        ${pay ? `<span style="display:flex;flex-wrap:wrap;gap:6px">${LTC.ui.select([['tax','과세'],['free','비과세']], a.taxMode || (a.nontax || (!a.grant && LTC.allowanceKind(a.name)) ? 'free':'tax'), {'data-a':'taxMode','aria-label':'과세 구분'})}<label><input type="checkbox" data-a="grant"${a.grant ? ' checked' : ''}>공단 지원금</label></span>` : '<span></span>'}
        <button type="button" class="link del" data-rowdel>지우기</button></div>`).join('')}</div>
      <button type="button" class="link" data-rowadd="${kind}">${pay ? '수당 추가' : '공제 추가'}</button></div>`;
  }

  function row(p, month) {
    const s = p.staff, e = month.work[s.id] || {};
    const hourly = s.payType !== 'monthly';
    const visitHours = sum(Object.values(p.serviceHours));
    const input = (f, label) => number(e[f], { 'data-f': f, 'data-key': f + '-' + s.id, 'aria-label': `${s.name} ${label}`, zero: f === 'weeks' });
    const isOpen = opened.has(s.id);
    const extras = (e.allow || []).length + (e.deduct || []).length;
    return `<tr data-id="${s.id}" data-name="${esc(s.name)}"><th scope="row" class="nw">${esc(s.name)}<span class="sub">${(JOBS.find((j) => j.id === s.job) || JOBS[0]).label}, ${hourly ? '시급제' : '월급제'}</span></th>
      <td class="r">${visitHours ? fmt(visitHours) : '–'}</td>
      <td class="w2">${hourly ? input('hours', '방문 외 근무시간') : `${input('absent', '무급 시간')}<span class="sub">무급 시간</span>`}</td>
      ${COLS.map(([f, l]) => `<td class="w1">${input(f, l.replace('<br>', ' '))}</td>`).join('')}
      <td class="w1">${p.plainJuhyu ? input('weeks', '주휴 주 수') : '<span class="sub c">–</span>'}</td>
      <td class="r strong">${won(p.gross)}</td>
      <td class="r"><button type="button" class="link" data-open aria-expanded="${isOpen}">수당·공제${extras ? ` ${extras}` : ''}</button></td></tr>
      ${isOpen ? `<tr data-id="${s.id}" data-name="${esc(s.name)}" class="pick"><td colspan="12" style="padding:4px 16px 18px">${extraList(s, e, 'allow')}${extraList(s, e, 'deduct')}</td></tr>` : ''}`;
  }

  const visited = (p) => Object.keys(p.serviceHours).length > 0; // 방문한 직원을 위로

  start(() => {
    const m = LTC.ui.month();
    const five = m.ctx.org.five !== false;
    app.innerHTML = `
      ${bar('근무·수당')}${notices(m)}
      ${m.pays.length ? LTC.ui.kpis([['총 근무시간', `${LTC.fmt(Math.round(m.pays.reduce((a, p) => a + p.workedHours, 0) * 10) / 10)}시간`, `일한 직원 ${m.pays.filter((p) => p.workedHours > 0).length}명`], ['지급 총액 (세전)', LTC.ui.won(m.cost.wage)], m.noPay ? ['급여계약이 없는 직원', `${m.noPay}명`, '급여계약에서 금액을 정하세요', 'bad'] : ['급여계약이 없는 직원', '0명']]) : ''}
      <p class="lead">방문시간은 <a href="${link('services')}">서비스 실적</a>에서 가져옵니다. 여기에는 그 밖의 근무시간과 가산 대상 시간을 넣으세요.</p>
      ${m.pays.length ? `<fieldset data-list${m.month.closed ? ' disabled' : ''}>${m.pays.length > 8 ? `<div class="head">${finder('work')}</div>` : ''}<div class="scroll"><table>
        <thead><tr><th scope="col">직원</th><th scope="col" class="r">방문<br>시간</th><th scope="col" class="r">방문 외<br>근무시간</th>${COLS.map(([, l]) => `<th scope="col" class="r">${l}</th>`).join('')}<th scope="col" class="r">주휴<br>주 수</th><th scope="col" class="r">지급총액</th><th scope="col"><span class="sr">수당과 공제</span></th></tr></thead>
        <tbody>${m.pays.slice().sort((a, b) => visited(b) - visited(a)).map((p) => row(p, m.month)).join('')}</tbody>
        <tfoot><tr><th scope="row">합계</th><td class="r">${fmt(sum(m.pays, (p) => sum(Object.values(p.serviceHours))))}</td><td colspan="8"></td><td class="r">${won(m.cost.wage)}</td><td></td></tr></tfoot>
      </table></div></fieldset>
      <h2>입력 방법</h2>
      <ul class="prose">
        <li>모든 칸은 시간 단위입니다. ${five ? '연장은 1.5배, 야간(22~06시)은 0.5배 추가, 휴일은 1.5배, 8시간을 넘긴 휴일근로는 2배로 계산합니다.' : '설정에서 5인 미만 사업장으로 골라 연장·야간·휴일 가산 없이 계산합니다.'}</li>
        <li>유급휴일(쉰 날)에는 일하지 않고 유급으로 쉰 시간만 넣습니다.</li>
        <li>연차에는 시급제 직원의 연차 사용이나 미사용 수당으로 줄 시간을 넣습니다. 급여계약의 기본급에 연차수당을 포함했다면 비워 두세요.</li>
        <li>일요일·공휴일 방문의 휴일 가산과 공휴일 유급휴일수당은 서비스 실적에서 자동으로 계산하므로 여기에 다시 넣지 마세요. 주 15시간 미만으로 일한 직원은 근로기준법 제18조에 따라 둘 다 넣지 않습니다.</li>
        <li>주휴 주 수를 비우면 월평균 4.345주로 계산합니다. 결근으로 주휴가 빠진 주가 있으면 주 수를 직접 넣으세요.</li>
      </ul>` : empty('이달에 재직 중인 직원이 없습니다.', `<a class="btn main" href="${link('staff')}">직원 등록하기</a>`)}`;
  });

  const entry = (id) => { const w = store.monthOf(LTC.ui.ym).work; return (w[id] = w[id] || {}); };

  app.addEventListener('click', async (e) => {
    const tr = e.target.closest('[data-id]');
    if (!tr) return;
    const id = tr.dataset.id;
    if (e.target.matches('[data-open]')) {
      if (opened.has(id)) opened.delete(id); else opened.add(id);
      render();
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
