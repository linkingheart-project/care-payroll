/* 서비스 실적: 방문과 이용일수. 여기서 매출과 요양보호사 근무시간이 함께 나온다 */
(() => {
  const LTC = window.LTC, { store, SERVICES, GRADES, num } = LTC;
  const K = LTC.kit, f = { q: '', svc: '', staff: '' }, F = K.filters(f); let view = 'visits';
  const { app, bar, lazySelect, esc, won, pct, start, render, select, number, toast, empty, notices, link } = LTC.ui;
  const grade = (id) => (GRADES.find((g) => g.id === id) || {}).label || '';
  const kinds = (kind) => Object.entries(SERVICES).filter(([, s]) => s.kind === kind).map(([k, s]) => [k, s.label]);
  const codes = (service) => SERVICES[service].codes.map((c) => [c.id, c.label]);
  const total = (list) => list.reduce((a, x) => a + x.rev.total, 0);
  const FIRST_CODE = { care: '180', family: '60', bath: 'in', nurse: '30', day: '8', short: 'd', home: 'd', group: 'd' };

  const cell = (id) => (f, label) => ({ 'data-f': f, 'data-key': f + '-' + id, 'aria-label': label });

  let nameOf = {};
  const names = (ids) => ids.map((id) => nameOf[id] || '').join(' ');

  function visitRow({ v, rev }, clientOpts, staffOpts) {
    const k = cell(v.id);
    const addable = v.service === 'care' || v.service === 'nurse';
    return `<tr data-kind="visits" data-id="${v.id}" data-name="${esc(names([v.clientId, v.staffId, v.staffId2]))}">
      <td class="w0">${LTC.ui.pickBox('visits', v.id, '방문 실적')}</td><td>${lazySelect('client', clientOpts, v.clientId, k('clientId', '수급자'))}</td>
      <td class="w3">${select(kinds('visit'), v.service, k('service', '서비스'))}</td>
      <td class="w4">${select(codes(v.service), v.code, k('code', '제공시간'))}</td>
      <td class="w3">${lazySelect('staff', staffOpts, v.staffId, k('staffId', '담당 직원'))}${v.service === 'bath' ? `<div style="margin-top:4px">${lazySelect('staff', staffOpts, v.staffId2, k('staffId2', '두 번째 직원'))}</div>` : ''}</td>
      <td class="w1">${number(v.count, k('count', '방문 횟수'))}</td>
      <td class="w1">${addable ? number(v.sunday, k('sunday', '그중 일요일 횟수')) : ''}</td>
      <td class="w1">${addable ? number(v.holiday, k('holiday', '그중 유급휴일 횟수')) : ''}</td>
      <td class="w1">${addable ? number(v.night, k('night', '그중 22~06시 횟수')) : ''}</td>
      <td class="r strong">${won(rev.total)}${v.rejected ? `<small class="neg">심사불능, 매출 ${rev.total ? '포함' : '제외'}</small>` : rev.claimed ? '<small>공단 청구 금액</small>' : ''}${rev.severe + rev.nurse ? `<small>가산금 ${won(rev.severe + rev.nurse)} 포함</small>` : ''}</td>
      <td><button type="button" class="link del" data-del="visits">지우기</button></td></tr>`;
  }

  function stayRow({ s, rev }, clientOpts) {
    const k = cell(s.id);
    const day = s.service === 'day', facility = SERVICES[s.service].facility;
    return `<tr data-kind="stays" data-id="${s.id}" data-name="${esc(names([s.clientId]))}">
      <td class="w0">${LTC.ui.pickBox('stays', s.id, '이용일수')}</td><td class="w3">${lazySelect('client', clientOpts, s.clientId, k('clientId', '수급자'))}</td>
      <td class="w3">${select(kinds('stay'), s.service, k('service', '서비스'))}</td>
      <td class="w4">${day ? select(codes('day'), s.code, k('code', '이용시간')) : '1일'}</td>
      <td class="w1">${number(s.days, k('days', '이용일수'))}</td>
      <td class="w1">${day ? number(s.hol, k('hol', '그중 공휴일')) : ''}</td>
      <td class="w1">${day ? number(s.evening, k('evening', '그중 18시 이후')) : ''}</td>
      <td class="w1">${day || facility ? number(s.absent, k('absent', facility ? '외박일수' : '미이용일수')) : ''}</td>
      <td class="r strong">${won(rev.total)}</td>
      <td><button type="button" class="link del" data-del="stays">지우기</button></td></tr>`;
  }

  function billRow(b) {
    const use = b.limit ? b.home / b.limit : 0;
    return `<tr data-name="${esc(b.client.name)}"><th scope="row">${esc(b.client.name)}<span class="sub">${grade(b.client.grade)}</span></th>
      <td style="width:34%">${b.home ? `<div class="meter" role="img" aria-label="한도 ${pct(use, 0)} 사용"><i class="${b.over ? 'bad' : ''}" style="width:${Math.min(100, use * 100)}%"></i></div><span class="sub">${b.limit ? `${won(b.limit)} 중 ${pct(use, 0)}` : '<span class="neg">등급이 비어 있음</span>'}${b.bonus ? `, 주야간보호 ${b.bonus}% 추가 한도` : ''}${b.over ? `, <span class="neg">${won(b.over)} 초과</span>` : ''}</span>` : '<span class="sub">입소는 월 한도액이 없습니다</span>'}</td>
      <td class="r">${won(b.total)}</td><td class="r">${won(b.nhis)}</td><td class="r">${won(b.selfPay)}${b.fromPay ? `<span class="sub">급여에서 공제 ${won(b.fromPay)}</span>` : ''}</td></tr>`;
  }

  start(() => {
    const m = LTC.ui.month();
    const { month } = m;
    const clients = m.ctx.clients;
    const clientOpts = [['', '수급자 선택']].concat(clients.map((c) => [c.id, `${c.name || '이름 없음'} (${grade(c.grade)})`]));
    const staffOpts = [['', '직원 선택']].concat(m.pays.slice().sort((a, b) => a.staff.name.trim().localeCompare(b.staff.name.trim(), 'ko', { numeric: true })).map((p) => [p.staff.id, p.staff.name]));
    nameOf = {};
    clients.concat(m.ctx.staff).forEach((x) => { nameOf[x.id] = x.name; });
    const prev = store.data.months[store.shiftMonth(m.ym, -1)];
    const canCopy = prev && !month.closed && (prev.visits.length || prev.stays.length) && !month.visits.length && !month.stays.length;

    app.innerHTML = `
      ${bar('서비스 실적', `${canCopy ? '<button type="button" class="btn" id="copy">지난달 실적 복사</button>' : ''}<a class="btn" href="${link('claims')}">청구자료 올리기</a>${clients.length && !month.closed && view !== 'bills' ? `<button type="button" class="btn" data-add="${view}">${view === 'stays' ? '이용일수 추가' : '한 줄 추가'}</button>` : ''}`)}${notices(m)}
      ${m.hasData ? LTC.ui.kpis([['이달 매출', won(m.revenue.total)], ['공단 수가', won(m.revenue.benefit)], ['지원·가산금', won(m.revenue.grants)], ['방문 서비스', `${m.visits.length + m.stays.length}건`]]) : ''}
      ${clients.length ? body() : empty('먼저 수급자를 등록해야 실적을 넣을 수 있습니다.', `<a class="btn main" href="${link('clients')}">수급자 등록하기</a>`)}`;

    function body() {
      const seg = `<div class="vmode" role="group" aria-label="보기">${[['visits', `방문 ${m.visits.length}`], ['stays', `하루 단위 ${m.stays.length}`], ['bills', `수급자별 청구액 ${m.bills.length}`]].map(([k, l]) => `<button type="button" data-view="${k}" aria-pressed="${view === k}">${l}</button>`).join('')}</div>`;
      const HELP = `<ul><li>한 줄에 수급자 한 명, 서비스 하나, 담당 직원 한 명을 넣습니다. 방문시간은 직원 급여에 바로 반영됩니다.</li><li>청구내역에서 가져온 줄은 공단 금액을 쓰고, 횟수나 시간을 고치면 수가표로 다시 계산합니다.</li><li>‘하루 단위’에는 주야간보호, 단기보호, 입소의 이용일수를 넣습니다.</li><li>‘수급자별 청구액’에는 본인부담이 없는 중증 가산금과 장기근속 장려금을 넣지 않았습니다.</li></ul>`;
      const line = (inner, n) => F.line(`${seg}${inner}${LTC.ui.help(HELP)}`, n), dis = month.closed ? ' data-off' : '';
      if (view === 'bills') { const l = m.bills.filter((b) => F.hit(b.client.name)); return `${line(F.find('수급자'), `${l.length}명`)}<div class="scroll bd-wrap"><table class="bd v2 lk sv"><thead><tr><th scope="col">수급자</th><th scope="col">월 한도액 사용</th><th scope="col">수가 합계</th><th scope="col">공단 청구</th><th scope="col">본인부담</th></tr></thead>
        <tbody>${l.map(billRow).join('') || '<tr class="bd-none"><td colspan="5">이달 청구액이 없습니다.</td></tr>'}</tbody>${l.length && l.length === m.bills.length ? `<tfoot><tr><th scope="row">합계</th><td></td><td class="r">${won(LTC.sum(m.bills, (b) => b.total))}</td><td class="r">${won(m.revenue.nhis)}</td><td class="r">${won(m.revenue.selfPay)}</td></tr></tfoot>` : ''}</table></div>`; }
      if (view === 'stays') { const l = m.stays.filter((x) => F.hit(names([x.s.clientId]))); return `${line(`${F.find('수급자')}${m.stays.length ? LTC.ui.pickDel('stays', '줄') : ''}`, `${l.length}건`)}<div class="scroll bd-wrap"${dis}><table class="bd v2 lk sv">
        <thead><tr><th scope="col" class="w0">${LTC.ui.pickAll('stays', l.map((x) => x.s.id))}</th><th scope="col">수급자</th><th scope="col">서비스</th><th scope="col">1일 이용</th><th scope="col">이용일</th><th scope="col">공휴일</th><th scope="col">18시 이후</th><th scope="col">미이용·외박일</th><th scope="col">매출</th><th scope="col">지우기</th></tr></thead>
        <tbody>${l.map((x) => stayRow(x, clientOpts)).join('') || '<tr class="bd-none"><td colspan="10">주야간보호, 단기보호, 입소처럼 하루 단위로 청구하는 서비스가 있으면 여기에 이용일수를 넣습니다.</td></tr>'}</tbody>
        ${l.length ? `<tfoot><tr><th scope="row" colspan="8">합계</th><td class="r">${won(total(l))}</td><td></td></tr></tfoot>` : ''}</table></div>`; }
      const l = m.visits.filter(({ v }) => (!f.svc || v.service === f.svc) && (!f.staff || v.staffId === f.staff || v.staffId2 === f.staff) && F.hit(names([v.clientId, v.staffId, v.staffId2])));
      return `${line(`${F.find('수급자, 직원')}${F.box('svc', '서비스', [['', '전체']].concat(kinds('visit')))}${F.box('staff', '담당 직원', [['', '전체']].concat(staffOpts.slice(1).filter(([id]) => m.visits.some(({ v }) => v.staffId === id || v.staffId2 === id))))}${m.visits.length ? LTC.ui.pickDel('visits', '줄') : ''}`, `${l.length}건`)}<div class="scroll bd-wrap"${dis}><table class="bd v2 lk sv">
        <thead><tr><th scope="col" class="w0">${LTC.ui.pickAll('visits', l.map((x) => x.v.id))}</th><th scope="col">수급자</th><th scope="col">서비스</th><th scope="col">1회 제공</th><th scope="col">담당 직원</th><th scope="col">횟수</th><th scope="col">그중<br>일요일</th><th scope="col">그중<br>유급휴일</th><th scope="col">그중<br>22~06시</th><th scope="col">매출</th><th scope="col">지우기</th></tr></thead>
        <tbody>${l.map((x) => visitRow(x, clientOpts, staffOpts)).join('') || `<tr class="bd-none"><td colspan="11">${m.visits.length ? '조건에 맞는 실적이 없습니다.' : '아직 실적이 없습니다. 청구자료를 올리면 저절로 채워지고, 한 줄 추가로 직접 넣을 수도 있습니다.'}</td></tr>`}</tbody>
        ${l.length ? `<tfoot><tr><th scope="row" colspan="9">합계</th><td class="r">${won(total(l))}</td><td></td></tr></tfoot>` : ''}</table></div>`;
    }
    if (month.closed) app.querySelectorAll('[data-off] input, [data-off] select, [data-off] button').forEach((x) => { x.disabled = true; });
  });

  app.addEventListener('click', async (e) => {
    const seg = e.target.closest('[data-view]'); if (seg) { view = seg.dataset.view; f.q = ''; render(); return; }
    const month = store.monthOf(LTC.ui.ym);
    if (month.closed) return;
    const add = e.target.closest('[data-add]');
    if (add) {
      const kind = add.dataset.add, last = month[kind][month[kind].length - 1];
      const row = kind === 'visits'
        ? { id: store.id(), clientId: '', staffId: last ? last.staffId : '', service: 'care', code: '180', count: 0, sunday: 0, holiday: 0, night: 0 }
        : { id: store.id(), clientId: '', service: last ? last.service : 'day', code: last ? last.code : '8', days: 0, hol: 0, evening: 0, absent: 0 };
      month[kind].push(row); Object.assign(f, { q: '', svc: '', staff: '' }); store.save(); render();
      setTimeout(() => { const el = document.querySelector(`[data-key="clientId-${row.id}"]`); if (el) el.focus(); }, 30);
    }
    const kind = e.target.dataset.pickDel;
    if (kind === 'visits' || kind === 'stays') {
      const ids = LTC.ui.picked(kind);
      if (!await LTC.links.ask({ title: `${LTC.ui.monthLabel(LTC.ui.ym)} ${kind === 'visits' ? '방문 실적' : '이용일수'} ${ids.length}줄을 삭제할까요?`, sections: LTC.links.served(store.data, LTC.ui.ym, month[kind].filter((x) => ids.includes(x.id))), verb: '삭제하기' })) return;
      month[kind] = month[kind].filter((x) => !ids.includes(x.id));
      LTC.ui.clearPicks(kind); store.save(); render(); LTC.ui.toast(`${ids.length}줄을 삭제했습니다.`);
      return;
    }
    const del = e.target.closest('[data-del]');
    if (del) {
      const id = del.closest('[data-id]').dataset.id, row0 = month[del.dataset.del].find((x) => x.id === id) || {}; if (row0.clientId && !await LTC.links.ask({ title: `${(store.data.clients.find((c) => c.id === row0.clientId) || {}).name || ''} ${del.dataset.del === 'visits' ? '방문 실적' : '이용일수'} 한 줄을 지울까요?`, sections: LTC.links.served(store.data, LTC.ui.ym, [row0]) })) return;
      month[del.dataset.del] = month[del.dataset.del].filter((x) => x.id !== id);
      store.save(); render();
    }
    if (e.target.id === 'copy') {
      const prev = store.data.months[store.shiftMonth(LTC.ui.ym, -1)];
      const copy = (x) => LTC.claims.release(Object.assign({}, x, { id: store.id(), sunday: 0, holiday: 0, hol: 0, absent: 0 }));
      month.visits = prev.visits.map(copy); month.stays = prev.stays.map(copy);
      store.save(); render(); toast('지난달 실적을 복사했습니다. 휴일 횟수는 비웠으니 새로 넣으세요.');
    }
  });

  app.addEventListener('change', (e) => {
    const f = e.target.dataset.f;
    if (!f) return;
    const tr = e.target.closest('[data-id]');
    const row = store.monthOf(LTC.ui.ym)[tr.dataset.kind].find((x) => x.id === tr.dataset.id);
    row[f] = ['clientId', 'staffId', 'staffId2', 'service', 'code'].includes(f) ? e.target.value : Math.max(0, num(e.target.value));
    if (f === 'service') {
      row.code = FIRST_CODE[row.service];
      // 안 쓰는 칸에 남은 값이 계산에 섞이지 않게 비운다
      if (row.service !== 'care' && row.service !== 'nurse') { row.sunday = 0; row.holiday = 0; row.night = 0; }
      if (row.service !== 'bath') row.staffId2 = '';
      if (row.service !== 'day') { row.hol = 0; row.evening = 0; }
    }
    if (f !== 'staffId' && f !== 'staffId2' && LTC.isClaimed(row)) { LTC.claims.release(row); toast('이 줄은 이제 수가표로 계산합니다.'); }
    store.save(); render();
  });
})();
