/* 서비스 실적: 방문과 이용일수. 여기서 매출과 요양보호사 근무시간이 함께 나온다 */
(() => {
  const LTC = window.LTC, { store, SERVICES, GRADES, num } = LTC;
  const { app, bar, finder, lazySelect, esc, won, pct, start, render, select, number, toast, empty, notices, link } = LTC.ui;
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
      <td class="w0">${LTC.ui.pickBox('visits', v.id, '방문 실적')}</td><td class="w3">${lazySelect('client', clientOpts, v.clientId, k('clientId', '수급자'))}</td>
      <td class="w3">${select(kinds('visit'), v.service, k('service', '서비스'))}</td>
      <td class="w4">${select(codes(v.service), v.code, k('code', '제공시간'))}</td>
      <td class="w3">${lazySelect('staff', staffOpts, v.staffId, k('staffId', '담당 직원'))}${v.service === 'bath' ? `<div style="margin-top:4px">${lazySelect('staff', staffOpts, v.staffId2, k('staffId2', '두 번째 직원'))}</div>` : ''}</td>
      <td class="w1">${number(v.count, k('count', '방문 횟수'))}</td>
      <td class="w1">${addable ? number(v.sunday, k('sunday', '그중 일요일 횟수')) : ''}</td>
      <td class="w1">${addable ? number(v.holiday, k('holiday', '그중 유급휴일 횟수')) : ''}</td>
      <td class="w1">${addable ? number(v.night, k('night', '그중 22~06시 횟수')) : ''}</td>
      <td class="r strong">${won(rev.total)}${v.rejected ? `<span class="sub neg">심사불능, 매출 ${rev.total ? '포함' : '제외'}</span>` : rev.claimed ? '<span class="sub">공단 청구 금액</span>' : ''}${rev.severe + rev.nurse ? `<span class="sub">가산금 ${won(rev.severe + rev.nurse)} 포함</span>` : ''}</td>
      <td class="r"><button type="button" class="link del" data-del="visits">지우기</button></td></tr>`;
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
      <td class="r"><button type="button" class="link del" data-del="stays">지우기</button></td></tr>`;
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
      ${bar('서비스 실적', `${canCopy ? '<button type="button" class="btn" id="copy">지난달 실적 복사</button>' : ''}<a class="btn" href="${link('claims')}">청구내역 올리기</a>`)}${notices(m)}
      ${m.hasData ? LTC.ui.kpis([['이달 매출', LTC.ui.won(m.revenue.total)], ['공단 수가', LTC.ui.won(m.revenue.benefit)], ['지원·가산금', LTC.ui.won(m.revenue.grants)], ['방문 서비스', `${m.visits.length + m.stays.length}건`, '', 'plum']]) : ''}
      <p class="lead">한 줄에 수급자 한 명, 서비스 하나, 담당 직원 한 명을 넣습니다. 방문시간은 직원 급여에 바로 반영됩니다.${m.visits.some((x) => x.rev.claimed) ? ' 청구내역에서 가져온 줄은 공단 금액을 쓰고, 횟수나 시간을 고치면 수가표로 다시 계산합니다.' : ''}</p>
      ${clients.length ? '' : empty('먼저 수급자를 등록해야 실적을 넣을 수 있습니다.', `<a class="btn main" href="${link('clients')}">수급자 등록하기</a>`)}
      ${clients.length ? `<fieldset data-list${month.closed ? ' disabled' : ''}>
      <div class="head"><h2>방문 서비스</h2>${m.visits.length + m.stays.length > 8 ? finder('services', '수급자·직원 이름 찾기') : ''}</div>
      ${m.visits.length ? `<div class="scroll"><table>
        <thead><tr><th scope="col" class="w0">${LTC.ui.pickAll('visits', m.visits.map((x) => x.v.id))}</th><th scope="col">수급자</th><th scope="col">서비스</th><th scope="col">1회 제공</th><th scope="col">담당 직원</th><th scope="col" class="r">횟수</th><th scope="col" class="r">그중<br>일요일</th><th scope="col" class="r">그중<br>유급휴일</th><th scope="col" class="r">그중<br>22~06시</th><th scope="col" class="r">매출</th><th scope="col"><span class="sr">지우기</span></th></tr></thead>
        <tbody>${m.visits.map((x) => visitRow(x, clientOpts, staffOpts)).join('')}</tbody>
        <tfoot><tr><th scope="row" colspan="9">방문 서비스 합계</th><td class="r">${won(total(m.visits))}</td><td></td></tr></tfoot></table></div>` : '<p class="hint">방문요양, 가족요양, 방문목욕, 방문간호 실적을 넣습니다.</p>'}
      <div class="actions" style="margin-top:14px"><button type="button" class="btn" data-add="visits">방문 실적 추가</button>${m.visits.length ? LTC.ui.pickDel('visits', '줄') : ''}</div>
      <h2>주야간보호, 단기보호, 입소</h2>
      ${m.stays.length ? `<div class="scroll"><table>
        <thead><tr><th scope="col" class="w0">${LTC.ui.pickAll('stays', m.stays.map((x) => x.s.id))}</th><th scope="col">수급자</th><th scope="col">서비스</th><th scope="col">1일 이용</th><th scope="col" class="r">이용일</th><th scope="col" class="r">그중<br>공휴일</th><th scope="col" class="r">그중<br>18시 이후</th><th scope="col" class="r">미이용·<br>외박일</th><th scope="col" class="r">매출</th><th scope="col"><span class="sr">지우기</span></th></tr></thead>
        <tbody>${m.stays.map((x) => stayRow(x, clientOpts)).join('')}</tbody>
        <tfoot><tr><th scope="row" colspan="8">이용일수 합계</th><td class="r">${won(total(m.stays))}</td><td></td></tr></tfoot></table></div>` : '<p class="hint">하루 단위로 청구하는 서비스의 이용일수를 넣습니다.</p>'}
      <div class="actions" style="margin-top:14px"><button type="button" class="btn" data-add="stays">이용일수 추가</button>${m.stays.length ? LTC.ui.pickDel('stays', '줄') : ''}</div>
      </fieldset>` : ''}
      ${m.bills.length ? `<h2>수급자별 청구액</h2>
      <div class="scroll"><table><thead><tr><th scope="col">수급자</th><th scope="col">월 한도액 사용</th><th scope="col" class="r">수가 합계</th><th scope="col" class="r">공단 청구</th><th scope="col" class="r">본인부담</th></tr></thead>
        <tbody>${m.bills.map(billRow).join('')}</tbody>
        <tfoot><tr><th scope="row" colspan="2">합계</th><td class="r">${won(LTC.sum(m.bills, (b) => b.total))}</td><td class="r">${won(m.revenue.nhis)}</td><td class="r">${won(m.revenue.selfPay)}</td></tr></tfoot></table></div>
      <p class="hint" style="margin-top:10px">본인부담이 없는 중증 가산금과 장기근속 장려금은 이 표에서 뺐습니다.</p>` : ''}`;
  });

  app.addEventListener('click', async (e) => {
    const month = store.monthOf(LTC.ui.ym);
    if (month.closed) return;
    const add = e.target.closest('[data-add]');
    if (add) {
      const kind = add.dataset.add, last = month[kind][month[kind].length - 1];
      const row = kind === 'visits'
        ? { id: store.id(), clientId: '', staffId: last ? last.staffId : '', service: 'care', code: '180', count: 0, sunday: 0, holiday: 0, night: 0 }
        : { id: store.id(), clientId: '', service: last ? last.service : 'day', code: last ? last.code : '8', days: 0, hol: 0, evening: 0, absent: 0 };
      month[kind].push(row); store.save(); render();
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
