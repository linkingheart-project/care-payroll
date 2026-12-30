/* 운영비와 기타 수입 */
(() => {
  const LTC = window.LTC, { store, num, sum } = LTC;
  const { app, bar, esc, won, pct, start, render, number, toast, notices } = LTC.ui;
  const SUGGEST = {
    expenses: ['임차료', '공과금', '통신비·전산 사용료', '차량 유지비', '식재료비', '소모품·교육비', '배상책임보험료', '세무·노무 수수료'],
    income: ['비급여 식재료비', '상급침실료', '이·미용비', '보조금'],
  };

  function section(m, kind, title, hint) {
    const list = m.month[kind];
    const all = sum(list, (x) => num(x.amount));
    const share = (v) => (m.revenue.total ? pct(v / m.revenue.total) : '–');
    const left = SUGGEST[kind].filter((n) => !list.some((x) => x.name === n)).slice(0, 6);
    return `<h2>${title}</h2><p class="hint">${hint}</p>
      ${list.length ? `<div class="scroll"><table class="narrow"><thead><tr><th scope="col">항목</th><th scope="col" class="r">금액</th><th scope="col" class="r">매출 대비</th><th scope="col"><span class="sr">지우기</span></th></tr></thead>
        <tbody>${list.map((x) => `<tr data-kind="${kind}" data-id="${x.id}"><td class="w4"><input type="text" data-f="name" data-key="n-${x.id}" aria-label="항목 이름" value="${esc(x.name)}"></td><td class="w3">${number(x.amount, { 'data-f': 'amount', 'data-key': 'a-' + x.id, 'aria-label': (x.name || '항목') + ' 금액' })}</td><td class="r">${share(num(x.amount))}</td><td class="r"><button type="button" class="link del" data-del>지우기</button></td></tr>`).join('')}</tbody>
        <tfoot><tr><th scope="row">합계</th><td class="r">${won(all)}</td><td class="r">${share(all)}</td><td></td></tr></tfoot></table></div>` : ''}
      <div class="actions" style="margin-top:14px"><button type="button" class="btn" data-add="${kind}" data-name="">빈 항목 추가</button>${left.map((n) => `<button type="button" class="link" data-add="${kind}" data-name="${n}">${n}</button>`).join('')}</div>`;
  }

  start(() => {
    const m = LTC.ui.month();
    const prev = store.data.months[store.shiftMonth(m.ym, -1)];
    const canCopy = prev && prev.expenses.length && !m.month.expenses.length && !m.month.closed;
    app.innerHTML = `${bar('운영비', canCopy ? '<button type="button" class="btn" id="copy">지난달 운영비 복사</button>' : '')}${notices(m)}
      ${LTC.ui.kpis([['이달 운영비 합계', LTC.ui.won(m.cost.expenses), m.revenue.total ? `매출 대비 ${LTC.ui.pct(m.cost.expenses / m.revenue.total)}` : ''], ['기타 수입', LTC.ui.won(m.revenue.other || 0), '', 'teal'], ['이달 매출', LTC.ui.won(m.revenue.total)]])}
      <p class="lead">인건비는 급여대장에서 자동으로 잡히니 여기에 넣지 마세요.</p>
      <fieldset${m.month.closed ? ' disabled' : ''}>
        ${section(m, 'expenses', '나간 돈', '매달 나가는 돈과 이달에만 쓴 돈을 함께 넣습니다.')}
        ${section(m, 'income', '기타 수입', '공단 청구와 본인부담금 말고 들어온 돈입니다. 입소시설의 식재료비 같은 비급여 수입이 여기에 들어갑니다.')}
      </fieldset>`;
  });

  app.addEventListener('click', async (e) => {
    const month = store.monthOf(LTC.ui.ym);
    if (month.closed) return;
    const add = e.target.closest('[data-add]');
    if (add) {
      const x = { id: store.id(), name: add.dataset.name, amount: 0 };
      month[add.dataset.add].push(x); store.save(); render();
      setTimeout(() => { const el = document.querySelector(`[data-key="${x.name ? 'a' : 'n'}-${x.id}"]`); if (el) el.focus(); }, 30);
    }
    if (e.target.matches('[data-del]')) {
      const tr = e.target.closest('[data-id]'), x0 = month[tr.dataset.kind].find((x) => x.id === tr.dataset.id) || {}; if (x0.amount && !(await LTC.links.ask({ title: `${x0.name || '이름 없는 항목'} ${LTC.ui.won(x0.amount)}을 지울까요?`, sections: LTC.links.list('이 금액이 들어간 곳', LTC.links.REDO, [`${LTC.ui.monthLabel(LTC.ui.ym)} 수익률`, `${LTC.ui.ym.slice(0, 4)}년 결산`]) }))) return;
      month[tr.dataset.kind] = month[tr.dataset.kind].filter((x) => x.id !== tr.dataset.id);
      store.save(); render();
    }
    if (e.target.id === 'copy') {
      month.expenses = store.data.months[store.shiftMonth(LTC.ui.ym, -1)].expenses.map((x) => Object.assign({}, x, { id: store.id() }));
      store.save(); render(); toast('지난달 운영비를 복사했습니다.');
    }
  });

  app.addEventListener('change', (e) => {
    const f = e.target.dataset.f;
    if (!f) return;
    const tr = e.target.closest('[data-id]');
    const x = store.monthOf(LTC.ui.ym)[tr.dataset.kind].find((y) => y.id === tr.dataset.id);
    x[f] = f === 'amount' ? Math.max(0, num(e.target.value)) : e.target.value.trim();
    store.save(); render();
  });
})();
