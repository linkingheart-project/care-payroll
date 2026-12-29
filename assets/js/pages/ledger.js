/* 본인부담금 대장: 한 해의 청구·입금·미납을 수급자 × 달로 본다. 인쇄와 엑셀 */
(() => {
  const LTC = window.LTC, { store } = LTC;
  const { app, bar, esc, start, render, empty, kpis, won } = LTC.ui;
  let view = 'due';
  const VIEWS = [['due', '청구대장'], ['paid', '입금대장'], ['left', '미납 현황'], ['book', '수납대장'], ['proof', '납부확인서']];
  const COPAY = { general: '일반', cut40: '40% 감경', cut60: '60% 감경', none: '기초수급' };
  let pick = '';
  const year = () => LTC.ui.ym.slice(0, 4);
  function table() {
    const y = year(), months = Array.from({ length: 12 }, (_, i) => `${y}-${String(i + 1).padStart(2, '0')}`), rows = {};
    months.forEach((ym, mi) => { const m = (store.data.months || {})[ym]; if (!m || !((m.visits || []).length || (m.stays || []).length)) return;
      try { const box = m.copay || {}, pays = box.pays || [], fixed = box.fixed || {};
        LTC.computeMonth(store.data, ym).bills.forEach((b) => { const id = b.client.id, self = fixed[id] !== undefined ? fixed[id] : b.selfPay, due = Math.max(0, self - (b.fromPay || 0)), paid = pays.filter((p) => p.clientId === id).reduce((a, p) => a + p.amount, 0);
          const r = rows[id] = rows[id] || { id, name: b.client.name, copay: b.client.copay, due: Array(12).fill(0), paid: Array(12).fill(0), total: Array(12).fill(0), nhis: Array(12).fill(0), day: Array(12).fill(''), pays: [] }; r.due[mi] = due; r.paid[mi] = paid; r.total[mi] = b.total || 0; r.nhis[mi] = b.nhis || 0;
          pays.filter((p) => p.clientId === id).forEach((p) => { r.pays.push({ date: p.date || '', amount: p.amount, month: mi + 1 }); if ((p.date || '') > r.day[mi]) r.day[mi] = p.date || ''; }); });
      } catch (e) { /* 그 달은 건너뛴다 */ } });
    return Object.values(rows).sort((a, b) => a.name.localeCompare(b.name, 'ko')).map((r) => Object.assign(r, { left: r.due.map((d, i) => Math.max(0, d - r.paid[i])) }));
  }
  const num = (v) => (v ? LTC.fmt(v) : '');
  /* 본인부담금수납대장 (시행규칙 별지 제34호서식의 칸) */
  function book(rows, y) {
    const list = []; rows.forEach((r) => r.pays.forEach((p) => list.push({ name: r.name, copay: COPAY[r.copay] || '', date: p.date, amount: p.amount }))); list.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name, 'ko'));
    const total = list.reduce((a, p) => a + p.amount, 0);
    return `<section id="lg-paper"><h2 class="lg-h">본인부담금수납대장</h2><p class="fm-sub">${y}년 · ${list.length}건</p><table data-sort-keep><thead><tr><th scope="col" rowspan="2">연번</th><th scope="col" rowspan="2">월일</th><th scope="col" rowspan="2">성명</th><th scope="col" rowspan="2">대상자 구분</th><th scope="col" colspan="4">수납금액(원)</th></tr><tr><th scope="col">계</th><th scope="col">급여 본인부담금</th><th scope="col">비급여 금액</th><th scope="col">비급여 항목</th></tr></thead>
      <tbody>${list.length ? list.map((p, i) => `<tr><td>${i + 1}</td><td>${esc(p.date.slice(5).replace('-', '. '))}</td><td>${esc(p.name)}</td><td>${esc(p.copay)}</td><td class="r">${num(p.amount)}</td><td class="r">${num(p.amount)}</td><td></td><td></td></tr>`).join('') : '<tr><td colspan="8">넣은 입금 기록이 없습니다.</td></tr>'}
      <tr><th scope="row" colspan="4">총계</th><td class="r">${num(total)}</td><td class="r">${num(total)}</td><td></td><td></td></tr></tbody></table></section>`;
  }
  /* 장기요양급여비 납부확인서 (시행규칙 별지 제25호서식의 칸) — 수급자 한 사람의 한 해 */
  function proof(rows, y) {
    const org = store.data.org || {}, r = rows.find((x) => x.id === pick) || rows[0];
    if (!r) return empty(`${y}년에 넣은 서비스 실적이 없습니다.`);
    const paidTo = r.paid.map((p, i) => Math.min(p, r.due[i])), s = (a) => a.reduce((x, v) => x + v, 0), t = new Date();
    return `<label class="f fm-pick no-print">수급자${LTC.ui.select(rows.map((x) => [x.id, x.name]), r.id, { name: 'lg-pick' })}</label>
      <section id="lg-paper"><h2 class="lg-h">장기요양급여비 납부확인서</h2>
      <table data-nosort><tbody><tr><th scope="row">수급자 성명</th><td>${esc(r.name)}</td><th scope="row">주민등록번호</th><td></td></tr><tr><th scope="row">장기요양기관명</th><td>${esc(org.name || '')}</td><th scope="row">고유번호 (사업자등록번호)</th><td></td></tr><tr><th scope="row">장기요양기관 주소 (전화번호)</th><td>${esc(org.address || '')}</td><th scope="row">대표자 성명</th><td>${esc(org.owner || '')}</td></tr></tbody></table>
      <p class="fm-sub">${y}년 장기요양급여비 납부내역</p>
      <table data-nosort><thead><tr><th scope="col" rowspan="2">구분</th><th scope="col" rowspan="2">① 총액 (②+③+④)</th><th scope="col" rowspan="2">② 공단 부담액</th><th scope="col" colspan="4">③ 수급자 부담액</th><th scope="col" rowspan="2">④ 비급여 수급자 부담액</th><th scope="col" rowspan="2">⑤ 수급자 부담총액 (③+④)</th><th scope="col" rowspan="2">⑥ 납부일</th></tr><tr><th scope="col">총계</th><th scope="col">카드</th><th scope="col">현금영수증</th><th scope="col">현금</th></tr></thead>
      <tbody>${r.due.map((d, i) => `<tr><th scope="row">${i + 1}월</th><td class="r">${num(paidTo[i] ? r.nhis[i] + paidTo[i] : 0)}</td><td class="r">${num(paidTo[i] ? r.nhis[i] : 0)}</td><td class="r">${num(paidTo[i])}</td><td></td><td></td><td></td><td></td><td class="r">${num(paidTo[i])}</td><td>${esc(r.day[i].slice(5).replace('-', '. '))}</td></tr>`).join('')}
      <tr><th scope="row">계</th><td class="r">${num(s(paidTo) + s(r.nhis.map((v, i) => (paidTo[i] ? v : 0))))}</td><td class="r">${num(s(r.nhis.map((v, i) => (paidTo[i] ? v : 0))))}</td><td class="r">${num(s(paidTo))}</td><td></td><td></td><td></td><td></td><td class="r">${num(s(paidTo))}</td><td></td></tr>
      <tr><th scope="row" colspan="3">⑦ 소득공제 대상액 총계 (=③)</th><td class="r" colspan="7">${num(s(paidTo))}</td></tr></tbody></table>
      <p class="fm-day">${t.getFullYear()}년 ${t.getMonth() + 1}월 ${t.getDate()}일</p><p class="fm-org">${esc(org.name || '')} 장 (인)</p>
      <p class="fm-note">※ 이 납부확인서는 「소득세법」에 따른 의료비 공제신청에 사용할 수 있습니다. 실제로 입금된 달만 적었고, 주민등록번호와 카드·현금영수증·현금 구분은 프로그램에 없어 비워 둡니다.</p></section>`;
  }
  start(() => {
    const y = year(), rows = table(), sum = (k) => rows.reduce((a, r) => a + r[k].reduce((x, v) => x + v, 0), 0), col = (k, i) => rows.reduce((a, r) => a + r[k][i], 0), n = (v) => (v ? LTC.fmt(v) : '–');
    app.innerHTML = `${bar('본인부담금 대장', '<button type="button" class="btn" id="lg-xlsx">엑셀로 받기</button><button type="button" class="btn" id="lg-print">인쇄</button>')}
      ${kpis([[`${y}년 청구액`, won(sum('due')), '공단 확정 금액이 있으면 그 금액'], ['입금액', won(sum('paid')), ''], ['미납액', won(sum('left')), `${rows.filter((r) => r.left.some((v) => v)).length}명`]])}
      <div class="chips no-print" role="group" aria-label="대장 종류">${VIEWS.map(([k, label]) => `<button type="button" class="btn" data-lv="${k}" aria-pressed="${view === k}">${label}</button>`).join('')}</div>
      ${view === 'book' ? book(rows, y) : view === 'proof' ? proof(rows, y) : `<h2 class="bd-title">${y}년 ${VIEWS.find(([k]) => k === view)[1]} <small>${rows.length}명 · 단위 원</small></h2>
      ${rows.length ? `<div class="scroll bd-wrap"><table class="bd lg" data-sort-keep><thead><tr><th scope="col" class="bd-no">연번</th><th scope="col" class="bd-name">수급자</th>${Array.from({ length: 12 }, (_, i) => `<th scope="col">${i + 1}월</th>`).join('')}<th scope="col">합계</th></tr></thead>
        <tbody>${rows.map((r, i) => `<tr><td class="bd-no">${i + 1}</td><th scope="row" class="bd-name">${esc(r.name)}</th>${r[view].map((v) => `<td class="r${view === 'left' && v ? ' bd-miss' : ''}">${n(v)}</td>`).join('')}<td class="r"><b>${n(r[view].reduce((a, v) => a + v, 0))}</b></td></tr>`).join('')}
        <tr class="bd-count"><td colspan="2">합계</td>${Array.from({ length: 12 }, (_, i) => `<td class="r">${n(col(view, i))}</td>`).join('')}<td class="r">${n(sum(view))}</td></tr></tbody></table></div>`
      : empty(`${y}년에 넣은 서비스 실적이 없습니다.`)}`}
      <p class="hint">위쪽 달 고르기의 연도에 맞춰 보여 줍니다. 입금은 본인부담금 화면에서 넣고, 미납 관리 기록은 수급자 관리의 본인부담금 탭에서 적습니다.</p>`;
  });
  app.addEventListener('change', (e) => { if (e.target.name === 'lg-pick') { pick = e.target.value; render(); } });
  app.addEventListener('click', (e) => {
    const b = e.target.closest('[data-lv],#lg-xlsx,#lg-print'); if (!b) return;
    if (b.dataset.lv) { view = b.dataset.lv; render(); }
    else if (b.id === 'lg-print') window.print();
    else { const rows = table(), head = ['수급자'].concat(Array.from({ length: 12 }, (_, i) => `${i + 1}월`), '합계'), sheet = (k) => [head].concat(rows.map((r) => [r.name].concat(r[k], r[k].reduce((a, v) => a + v, 0))));
      LTC.ui.download(`본인부담금대장_${year()}.xlsx`, LTC.sheet.writeXlsx([['[청구대장]']].concat(sheet('due'), [[''], ['[입금대장]']], sheet('paid'), [[''], ['[미납 현황]']], sheet('left')), '본인부담금 대장')); }
  });
})();
