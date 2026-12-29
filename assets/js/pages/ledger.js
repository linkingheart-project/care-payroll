/* 본인부담금 대장: 한 해의 청구·입금·미납을 수급자 × 달로 본다. 인쇄와 엑셀 */
(() => {
  const LTC = window.LTC, { store } = LTC;
  const { app, bar, esc, start, render, empty, kpis, won } = LTC.ui;
  let view = 'due';
  const VIEWS = [['due', '청구대장'], ['paid', '입금대장'], ['left', '미납 현황']];
  const year = () => LTC.ui.ym.slice(0, 4);
  function table() {
    const y = year(), months = Array.from({ length: 12 }, (_, i) => `${y}-${String(i + 1).padStart(2, '0')}`), rows = {};
    months.forEach((ym, mi) => { const m = (store.data.months || {})[ym]; if (!m || !((m.visits || []).length || (m.stays || []).length)) return;
      try { const box = m.copay || {}, pays = box.pays || [], fixed = box.fixed || {};
        LTC.computeMonth(store.data, ym).bills.forEach((b) => { const id = b.client.id, self = fixed[id] !== undefined ? fixed[id] : b.selfPay, due = Math.max(0, self - (b.fromPay || 0)), paid = pays.filter((p) => p.clientId === id).reduce((a, p) => a + p.amount, 0);
          const r = rows[id] = rows[id] || { name: b.client.name, due: Array(12).fill(0), paid: Array(12).fill(0) }; r.due[mi] = due; r.paid[mi] = paid; });
      } catch (e) { /* 그 달은 건너뛴다 */ } });
    return Object.values(rows).sort((a, b) => a.name.localeCompare(b.name, 'ko')).map((r) => Object.assign(r, { left: r.due.map((d, i) => Math.max(0, d - r.paid[i])) }));
  }
  start(() => {
    const y = year(), rows = table(), sum = (k) => rows.reduce((a, r) => a + r[k].reduce((x, v) => x + v, 0), 0), col = (k, i) => rows.reduce((a, r) => a + r[k][i], 0), n = (v) => (v ? LTC.fmt(v) : '–');
    app.innerHTML = `${bar('본인부담금 대장', '<button type="button" class="btn" id="lg-xlsx">엑셀로 받기</button><button type="button" class="btn" id="lg-print">인쇄</button>')}
      ${kpis([[`${y}년 청구액`, won(sum('due')), '공단 확정 금액이 있으면 그 금액'], ['입금액', won(sum('paid')), ''], ['미납액', won(sum('left')), `${rows.filter((r) => r.left.some((v) => v)).length}명`]])}
      <div class="chips no-print" role="group" aria-label="대장 종류">${VIEWS.map(([k, label]) => `<button type="button" class="btn" data-lv="${k}" aria-pressed="${view === k}">${label}</button>`).join('')}</div>
      <h2 class="bd-title">${y}년 ${VIEWS.find(([k]) => k === view)[1]} <small>${rows.length}명 · 단위 원</small></h2>
      ${rows.length ? `<div class="scroll bd-wrap"><table class="bd lg" data-nosort><thead><tr><th scope="col" class="bd-no">연번</th><th scope="col" class="bd-name">수급자</th>${Array.from({ length: 12 }, (_, i) => `<th scope="col">${i + 1}월</th>`).join('')}<th scope="col">합계</th></tr></thead>
        <tbody>${rows.map((r, i) => `<tr><td class="bd-no">${i + 1}</td><th scope="row" class="bd-name">${esc(r.name)}</th>${r[view].map((v) => `<td class="r${view === 'left' && v ? ' bd-miss' : ''}">${n(v)}</td>`).join('')}<td class="r"><b>${n(r[view].reduce((a, v) => a + v, 0))}</b></td></tr>`).join('')}
        <tr class="bd-count"><td colspan="2">합계</td>${Array.from({ length: 12 }, (_, i) => `<td class="r">${n(col(view, i))}</td>`).join('')}<td class="r">${n(sum(view))}</td></tr></tbody></table></div>`
      : empty(`${y}년에 넣은 서비스 실적이 없습니다.`)}
      <p class="hint">위쪽 달 고르기의 연도에 맞춰 보여 줍니다. 입금은 본인부담금 화면에서 넣고, 미납 관리 기록은 수급자 관리의 본인부담금 탭에서 적습니다.</p>`;
  });
  app.addEventListener('click', (e) => {
    const b = e.target.closest('[data-lv],#lg-xlsx,#lg-print'); if (!b) return;
    if (b.dataset.lv) { view = b.dataset.lv; render(); }
    else if (b.id === 'lg-print') window.print();
    else { const rows = table(), head = ['수급자'].concat(Array.from({ length: 12 }, (_, i) => `${i + 1}월`), '합계'), sheet = (k) => [head].concat(rows.map((r) => [r.name].concat(r[k], r[k].reduce((a, v) => a + v, 0))));
      LTC.ui.download(`본인부담금대장_${year()}.xlsx`, LTC.sheet.writeXlsx([['[청구대장]']].concat(sheet('due'), [[''], ['[입금대장]']], sheet('paid'), [[''], ['[미납 현황]']], sheet('left')), '본인부담금 대장')); }
  });
})();
