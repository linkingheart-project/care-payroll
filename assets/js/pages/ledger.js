/* 본인부담금 대장: 한 해의 청구·입금·미납을 수급자 × 달로 본다. 인쇄와 엑셀 */
(() => {
  const LTC = window.LTC, { store } = LTC;
  const { app, bar, esc, start, render, empty, won } = LTC.ui;
  const K = LTC.kit, L = LTC.billing, Q = new URLSearchParams(location.search), TAX = Q.get('v') === 'tax', YEAR = Q.get('v') === 'year';
  const VIEWS = [['due', '청구대장'], ['paid', '입금대장'], ['left', '미납 현황'], ['book', '수납대장']], COPAY = { general: '일반', cut40: '40% 감경', cut60: '60% 감경', none: '기초수급' };
  const f = { q: '', view: VIEWS.some(([k]) => k === Q.get('view')) ? Q.get('view') : 'due', year: '', mon: '' }, { box, find, hit, line } = K.filters(f);
  let pick = ''; // 납부확인서를 볼 수급자
  const year = () => f.year || LTC.ui.ym.slice(0, 4), years = () => Array.from(new Set(L.monthsWith(store.data).map((m) => m.slice(0, 4)).concat(year()))).sort().reverse().map((y) => [y, y]);
  const table = () => L.yearRows(store.data, year());
  const num = (v) => (v ? LTC.fmt(v) : '');
  /* 본인부담금수납대장 (시행규칙 별지 제34호서식의 칸) */
  function book(rows, y) {
    const list = []; rows.forEach((r) => r.pays.forEach((p) => list.push({ name: r.name, copay: COPAY[r.copay] || '', date: p.date, amount: p.amount, non: p.non || 0, item: p.item || '' }))); list.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name, 'ko'));
    const total = list.reduce((a, p) => a + p.amount, 0), non = list.reduce((a, p) => a + p.non, 0);
    return `<section id="lg-paper"><h2 class="lg-h">본인부담금수납대장</h2><p class="fm-sub">${y}년 · ${list.length}건</p><table data-sort-keep><thead><tr><th scope="col" rowspan="2">연번</th><th scope="col" rowspan="2">월일</th><th scope="col" rowspan="2">성명</th><th scope="col" rowspan="2">대상자 구분</th><th scope="col" colspan="4">수납금액(원)</th></tr><tr><th scope="col">계</th><th scope="col">급여 본인부담금</th><th scope="col">비급여 금액</th><th scope="col">비급여 항목</th></tr></thead>
      <tbody>${list.length ? list.map((p, i) => `<tr><td>${i + 1}</td><td>${esc(p.date.slice(5).replace('-', '. '))}</td><td>${esc(p.name)}</td><td>${esc(p.copay)}</td><td class="r">${num(p.amount)}</td><td class="r">${num(p.amount - p.non)}</td><td class="r">${num(p.non)}</td><td>${esc(p.item)}</td></tr>`).join('') : '<tr><td colspan="8">넣은 입금 기록이 없습니다.</td></tr>'}
      <tr><th scope="row" colspan="4">총계</th><td class="r">${num(total)}</td><td class="r">${num(total - non)}</td><td class="r">${num(non)}</td><td></td></tr></tbody></table></section>`;
  }
  /* 장기요양급여비 납부확인서 (시행규칙 별지 제25호서식의 칸) — 수급자 한 사람의 한 해 */
  function proof(rows, y) {
    const org = store.data.org || {}, r = rows.find((x) => x.id === pick) || rows[0];
    if (!r) return empty(`${y}년에 넣은 서비스 실적이 없습니다.`);
    const paidTo = r.paid.map((p, i) => Math.min(p, r.due[i])), s = (a) => a.reduce((x, v) => x + v, 0), t = new Date(), card = paidTo.map((v, i) => Math.min(v, r.card[i])), slip = paidTo.map((v, i) => (r.receipt[i] ? v - card[i] : 0)), cash = paidTo.map((v, i) => v - card[i] - slip[i]);
    return `<section id="lg-paper"><p class="fm-no">발급번호: <span></span></p><h2 class="lg-h">장기요양급여비 납부확인서</h2>
      <table data-nosort><tbody><tr><th scope="row">수급자 성명</th><td>${esc(r.name)}</td><th scope="row">주민등록번호</th><td></td></tr><tr><th scope="row">장기요양기관명</th><td>${esc(org.name || '')}</td><th scope="row">고유번호 (사업자등록번호)</th><td></td></tr><tr><th scope="row">장기요양기관 주소 (전화번호)</th><td>${esc(org.address || '')}</td><th scope="row">대표자 성명</th><td>${esc(org.owner || '')}</td></tr></tbody></table>
      <p class="fm-sub">${y}년 장기요양급여비 납부내역</p>
      <table data-nosort><thead><tr><th scope="col" rowspan="2">구분</th><th scope="col" rowspan="2">① 총액 (②+③+④)</th><th scope="col" rowspan="2">② 공단 부담액</th><th scope="col" colspan="4">③ 수급자 부담액</th><th scope="col" rowspan="2">④ 비급여 수급자 부담액</th><th scope="col" rowspan="2">⑤ 수급자 부담총액 (③+④)</th><th scope="col" rowspan="2">⑥ 납부일</th></tr><tr><th scope="col">총계</th><th scope="col">카드</th><th scope="col">현금영수증</th><th scope="col">현금</th></tr></thead>
      <tbody>${r.due.map((d, i) => `<tr><th scope="row">${i + 1}월</th><td class="r">${num((paidTo[i] ? r.nhis[i] + paidTo[i] : 0) + r.non[i])}</td><td class="r">${num(paidTo[i] ? r.nhis[i] : 0)}</td><td class="r">${num(paidTo[i])}</td><td class="r">${num(card[i])}</td><td class="r">${num(slip[i])}</td><td class="r">${num(cash[i])}</td><td class="r">${num(r.non[i])}</td><td class="r">${num(paidTo[i] + r.non[i])}</td><td>${esc(r.day[i].slice(5).replace('-', '. '))}</td></tr>`).join('')}
      <tr><th scope="row">계</th><td class="r">${num(s(paidTo) + s(r.non) + s(r.nhis.map((v, i) => (paidTo[i] ? v : 0))))}</td><td class="r">${num(s(r.nhis.map((v, i) => (paidTo[i] ? v : 0))))}</td><td class="r">${num(s(paidTo))}</td><td class="r">${num(s(card))}</td><td class="r">${num(s(slip))}</td><td class="r">${num(s(cash))}</td><td class="r">${num(s(r.non))}</td><td class="r">${num(s(paidTo) + s(r.non))}</td><td></td></tr>
      <tr><th scope="row" colspan="3">⑦ 소득공제 대상액 총계 (=③)</th><td class="r" colspan="7">${num(s(paidTo))}</td></tr></tbody></table>
      <p class="fm-day">${t.getFullYear()}년 ${t.getMonth() + 1}월 ${t.getDate()}일</p><p class="fm-org">${esc(org.name || '')} 장 <span class="fm-seal">(인)${org.stamp ? `<img src="${esc(org.stamp)}" alt="">` : ''}</span></p>
      <p class="fm-note">※ 이 납부확인서는 「소득세법」에 따른 의료비 공제신청에 사용할 수 있습니다. 실제로 입금된 달만 적었습니다. 카드는 입금 방법이 ‘카드’인 것, 현금영수증은 번호를 적어 둔 달, 현금은 그 밖의 입금(계좌이체 포함)입니다. 주민등록번호와 발급번호는 인쇄해서 적으세요.</p></section>`;
  }
  /* 달을 고르지 않으면 한 해를 달마다, 고르면 그달을 한 분씩 */
  function gridView(rows, y) {
    const v = f.view, sum = (k) => LTC.sum(rows, (r) => LTC.sum(r[k], (x) => x)), n = (x) => (x ? LTC.fmt(x) : '–'), M = Array.from({ length: 12 }, (_, i) => i);
    if (f.mon) { const i = Number(f.mon) - 1, list = rows.filter((r) => r.total[i] || r.due[i] || r.paid[i]), s = (k) => n(LTC.sum(list, (r) => r[k][i]));
      return K.table(['수급자', '구분', '급여비용', '공단부담금', '본인부담금', '받은 돈', '남은 돈', '마지막 입금일'], list.map((r) => `<tr><th scope="row">${K.nameLink(r.id, r.name, 'pay')}</th><td>${esc(COPAY[r.copay] || '')}</td><td class="r">${n(r.total[i])}</td><td class="r">${n(r.nhis[i])}</td><td class="r">${n(r.due[i])}</td><td class="r">${n(r.paid[i])}</td><td class="r">${r.left[i] ? `<b class="neg">${n(r.left[i])}</b>` : '–'}</td><td>${r.day[i] ? K.dayText(r.day[i]) : '–'}</td></tr>`), { foot: `<tr><th scope="row" colspan="2">합계 ${list.length}명</th><td class="r">${s('total')}</td><td class="r">${s('nhis')}</td><td class="r">${s('due')}</td><td class="r">${s('paid')}</td><td class="r">${s('left')}</td><td></td></tr>`, none: `${y}년 ${f.mon}월에 청구한 것이 없습니다.` }); }
    return K.table(['수급자'].concat(M.map((i) => `${i + 1}월`), '합계'), rows.map((r) => `<tr><th scope="row">${K.nameLink(r.id, r.name, 'pay')}</th>${r[v].map((x) => `<td class="r${v === 'left' && x ? ' neg' : ''}">${n(x)}</td>`).join('')}<td class="r"><b>${n(LTC.sum(r[v], (x) => x))}</b></td></tr>`), { cls: 'lg12', foot: `<tr><th scope="row">합계 ${rows.length}명</th>${M.map((i) => `<td class="r">${n(LTC.sum(rows, (r) => r[v][i]))}</td>`).join('')}<td class="r">${n(sum(v))}</td></tr>`, none: `${y}년에 맞는 자료가 없습니다.` });
  }
  /* 연간 현황: 급여비용·본인부담금·직원 급여를 달마다. 위는 막대, 아래는 표 */
  const sumHead = ['월', '이용한 분', '급여비용', '공단부담금', '본인부담금', '입금 건수', '입금액', '급여에서 공제', '남은 돈', '급여 받은 직원', '지급액', '공제액', '실수령액'], sumKeys = ['clients', 'total', 'nhis', 'self', 'n', 'paid', 'fromPay', 'left', 'staff', 'gross', 'cut', 'net'], COUNT = ['clients', 'n', 'staff'];
  const man = (v) => (v >= 1e8 ? `${(v / 1e8).toFixed(1)}억` : `${LTC.fmt(Math.round(v / 1e4))}만`);
  function chart(title, rows, a, b) {   // a, b: [이름, 값, 색 이름]. 두 값을 쌓는다
    const top = Math.max(1, ...rows.map((r) => a[1](r) + b[1](r))), all = LTC.sum(rows, (r) => a[1](r) + b[1](r)), h = (v) => `calc((100% - 20px) * ${(v / top).toFixed(4)})`;
    return `<section class="hm-card yr-c"><h2>${title}<small>${all ? won(all) : ''}</small></h2><p class="yr-k"><span><i class="${a[2]}"></i>${a[0]}</span><span><i class="${b[2]}"></i>${b[0]}</span></p><ol class="hm-bars">${rows.map((r) => { const x = a[1](r), y = b[1](r), m = Number(r.ym.slice(5)), t = `${m}월 ${a[0]} ${won(x)}, ${b[0]} ${won(y)}`; return `<li tabindex="0" title="${t}" aria-label="${t}"><em>${x + y === top ? man(x + y) : ''}</em>${y ? `<i class="${b[2]} up" style="height:${h(y)}"></i>` : ''}${x ? `<i class="${a[2]}${y ? '' : ' up'}" style="height:${h(x)}"></i>` : ''}<span>${m}월</span></li>`; }).join('')}</ol></section>`;
  }
  function sumView(y) {
    const rows = L.yearSum(store.data, y), v = (r, k) => (r[k] ? LTC.fmt(r[k]) : '–'), used = rows.filter((r) => r.total || r.gross), foot = (k) => (k === 'clients' || k === 'staff' ? '' : v({ [k]: LTC.sum(rows, (r) => r[k]) }, k));
    if (!used.length) return `${line(box('year', '연도', years()), '')}${empty(`${y}년에 넣은 서비스 실적이 없습니다.`)}`;
    return `${line(box('year', '연도', years()), `자료 있는 달 ${used.length}개`)}
      <div class="yr-cs">${chart('급여비용', rows, ['공단부담금', (r) => r.nhis, 'c1'], ['본인부담금', (r) => r.total - r.nhis, 'c2'])}${chart('본인부담금', rows, ['받은 돈', (r) => r.paid + r.fromPay, 'c1'], ['남은 돈', (r) => r.left, 'c3'])}${chart('직원 급여', rows, ['실수령액', (r) => r.net, 'c1'], ['공제액', (r) => r.cut, 'c2'])}</div>
      ${K.table(sumHead, rows.map((r) => `<tr><th scope="row"><a href="${LTC.ui.link('copay')}" data-ym="${r.ym}">${Number(r.ym.slice(5))}월</a></th>${sumKeys.map((k) => `<td class="r${k === 'left' && r[k] ? ' neg' : ''}">${v(r, k)}</td>`).join('')}</tr>`), { cls: 'yr-t', foot: `<tr><th scope="row">합계</th>${sumKeys.map((k) => `<td class="r">${foot(k)}</td>`).join('')}</tr>`, hint: '입금은 돈이 들어온 날이 아니라 어느 달 급여의 본인부담금인지로 셉니다. 아직 마감하지 않은 달은 지금 계산한 금액입니다.' })}`;
  }
  /* 의료비공제·납부확인: 실제로 입금된 달만 센다 */
  function taxView(all, y) {
    if (pick && all.some((r) => r.id === pick)) return `<div class="bd-bar no-print"><button type="button" class="btn small" id="lg-back">‹ 목록</button><label class="fsel on"><span>수급자</span>${LTC.ui.select(all.map((r) => [r.id, r.name]), pick, { name: 'lg-pick' })}</label>${box('year', '연도', years())}</div>${proof(all, y)}`;
    const rows = all.filter((r) => hit(r.name)).map((r) => { const on = r.paid.map((p, i) => (p > 0 ? i : -1)).filter((i) => i >= 0); return { r, on, amount: LTC.sum(on, (i) => Math.min(r.paid[i], r.due[i])), rc: on.filter((i) => r.receipt[i]).length, zero: r.copay === 'none' }; });
    return `${line(`${find('수급자')}${box('year', '연도', years())}`, `${rows.length}명`)}${K.table(['수급자', '본인부담률', '낸 달 수', '낸 금액', '현금영수증 번호', '납부확인서'], rows.map(({ r, on, amount, rc, zero }) => `<tr><th scope="row">${K.nameLink(r.id, r.name, 'pay')}</th><td>${K.rateOf(r)}</td><td>${on.length ? `${on.length}달` : '–'}</td><td class="r">${amount ? won(amount) : '–'}</td><td>${!on.length ? '–' : rc === on.length ? '모두 있음' : `${on.length - rc}달 없음`}</td>${on.length ? K.click(`proof=${r.id}`, K.cell('todo', '열기')) : `<td>${K.cell('none', zero ? '부담금 없음' : '낸 돈 없음')}</td>`}</tr>`), { none: `${y}년에 맞는 자료가 없습니다.`, foot: `<tr><th scope="row" colspan="3">합계</th><td class="r">${won(LTC.sum(rows, (x) => x.amount))}</td><td colspan="2"></td></tr>`, hint: '실제로 입금된 달만 셉니다. 급여에서 공제한 본인부담금은 들어가지 않습니다. 납부확인서를 열면 인쇄할 수 있습니다.' })}`;
  }
  start(() => {
    const y = year(), all = YEAR ? [] : table(), rows = all.filter((r) => hit(r.name)), v = f.view, sum = (k) => LTC.sum(rows, (r) => LTC.sum(f.mon ? [r[k][Number(f.mon) - 1]] : r[k], (x) => x)), PRINT = '<button type="button" class="btn" id="lg-print">인쇄</button>';
    if (YEAR) { app.innerHTML = `${bar('연간 현황', `<button type="button" class="btn" id="lg-xlsx">엑셀로 받기</button>${PRINT}`)}${sumView(y)}`; return; }
    if (TAX) { app.innerHTML = `${bar('의료비공제·납부확인', pick || all.length ? PRINT : '')}${all.length ? taxView(all, y) : empty(`${y}년에 넣은 서비스 실적이 없습니다.`)}`; return; }
    app.innerHTML = `${bar('본인부담금 대장', `<button type="button" class="btn" id="lg-xlsx">엑셀로 받기</button>${PRINT}`)}
      ${line(`${box('view', '대장', VIEWS)}${box('year', '연도', years())}${v === 'book' ? '' : box('mon', '급여 월', [['', '한 해']].concat(Array.from({ length: 12 }, (_, i) => [String(i + 1), `${i + 1}월`])))}${find('수급자')}`, `청구 ${won(sum('due'))}, 입금 ${won(sum('paid'))}, 미납 ${won(sum('left'))}`)}
      ${v === 'book' ? book(rows, y) : gridView(rows, y)}`;
  });
  K.clicks({ proof: (id) => { pick = id; render(); } }, { 'lg-back': () => { pick = ''; render(); }, 'lg-print': () => (document.getElementById('lg-paper') ? window.print() : LTC.print.table({ title: YEAR ? '연간 현황' : TAX ? '의료비공제·납부확인 현황' : (VIEWS.find(([k]) => k === f.view) || ['', ''])[1], left: `${year()}년${f.mon && !TAX && !YEAR ? ` ${f.mon}월` : ''}`, skip: TAX ? [5] : [] })), 'lg-xlsx': () => { if (YEAR) { const rows = L.yearSum(store.data, year()); LTC.ui.download(`연간현황_${year()}.xlsx`, LTC.sheet.writeXlsx([sumHead].concat(rows.map((r) => [`${Number(r.ym.slice(5))}월`].concat(sumKeys.map((k) => r[k]))), [['합계'].concat(sumKeys.map((k) => (k === 'clients' || k === 'staff' ? '' : LTC.sum(rows, (r) => r[k]))))]), '연간 현황')); return; } const rows = table(), head = ['수급자'].concat(Array.from({ length: 12 }, (_, i) => `${i + 1}월`), '합계'), sheet = (k) => [head].concat(rows.map((r) => [r.name].concat(r[k], r[k].reduce((a, v) => a + v, 0))));
    LTC.ui.download(`본인부담금대장_${year()}.xlsx`, LTC.sheet.writeXlsx([['[청구대장]']].concat(sheet('due'), [[''], ['[입금대장]']], sheet('paid'), [[''], ['[미납 현황]']], sheet('left')), '본인부담금 대장')); } });
  if (YEAR) app.addEventListener('click', (e) => { const a = e.target.closest('a[data-ym]'); if (a) store.setMonth(a.dataset.ym); }); // 달을 누르면 그달의 청구·입금 현황으로
  app.addEventListener('change', (e) => { if (e.target.name === 'lg-pick') { pick = e.target.value; render(); } });
})();
