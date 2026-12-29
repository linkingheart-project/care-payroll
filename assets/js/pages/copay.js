/* 본인부담금: 청구액(계산된 값)에 은행 입금내역을 맞춰 수납 처리하고 현금영수증 승인번호를 적는다 */
(() => {
  const LTC = window.LTC, { store, GRADES } = LTC, C = LTC.copay;
  const { app, bar, finder, esc, won, start, render, select, toast, empty, link } = LTC.ui;
  const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const ST = { done: ['ok', '받음'], part: ['warn', '일부 받음'], none: ['err', '안 받음'], zero: ['gray', '없음'], over: ['warn', '더 받음'] };
  const grade = (id) => (GRADES.find((g) => g.id === id) || {}).label || '';
  let filt = 'all';
  const box = (ym) => { const m = store.monthOf(ym); if (!m.copay || typeof m.copay !== 'object') m.copay = {}; const b = m.copay; b.pays = b.pays || []; b.pending = b.pending || []; b.receipts = b.receipts || {}; return b; };

  function rowsOf() {
    const ym = LTC.ui.ym, m = LTC.ui.month(), b = box(ym);
    return m.bills.map((bill) => {
      const c = bill.client, pays = b.pays.filter((p) => p.clientId === c.id), paid = pays.reduce((a, p) => a + p.amount, 0);
      // 공단 청구확정내역을 올린 달은 확정된 본인부담금을 쓴다
      const fixed = b.fixed && b.fixed[c.id] !== undefined, self = fixed ? b.fixed[c.id] : bill.selfPay;
      const due = Math.max(0, self - (bill.fromPay || 0)), last = pays.slice().sort((x, y) => x.date.localeCompare(y.date)).slice(-1)[0];
      return { c, bill, pays, paid, due, fixed, self, left: Math.max(0, due - paid), last, state: C.statusOf(due, paid), receipt: (b.receipts[c.id] || {}).no || '' };
    }).filter((r) => r.self > 0 || r.paid > 0).sort((a, b2) => a.c.name.localeCompare(b2.c.name, 'ko'));
  }

  start(() => {
    const ym = LTC.ui.ym, b = box(ym), rows = rowsOf();
    const sum = (f) => rows.reduce((a, r) => a + f(r), 0);
    const due = sum((r) => r.due), paid = sum((r) => r.paid), left = sum((r) => r.left), noRc = rows.filter((r) => r.paid > 0 && !C.receiptOk(r.receipt)).length;
    const count = { all: rows.length, left: rows.filter((r) => r.left > 0).length, rc: noRc };
    const shown = rows.filter((r) => filt === 'all' || (filt === 'left' ? r.left > 0 : r.paid > 0 && !C.receiptOk(r.receipt)));
    const chips = [['all', `전체 (${count.all})`], ['left', `미납 (${count.left})`], ['rc', `현금영수증 번호 없음 (${count.rc})`]].map(([k, label]) => `<button type="button" class="btn small" data-cfilt2="${k}" aria-pressed="${filt === k}">${label}</button>`).join('');
    const opts = [['', '수급자 고르기']].concat(rows.map((r) => [r.c.id, `${r.c.name} (남은 금액 ${LTC.fmt(r.left)}원)`]));
    app.innerHTML = `${bar('본인부담금', '<button type="button" class="btn" id="cp-blank">빈 양식 받기</button><button type="button" class="btn" id="cp-filled">채운 양식 받기</button><button type="button" class="btn" id="cp-rc">승인번호 한꺼번에 올리기</button><button type="button" class="btn main" id="cp-bank">은행 입금내역 올리기</button>')}
      <input type="file" id="cp-file" accept=".xlsx,.csv,.txt,.xls,.htm,.html,.zip" multiple hidden>
      ${rows.length ? (() => { const done = [due > 0, paid > 0 || b.pending.length > 0, due > 0 && left <= 0 && !b.pending.length, paid > 0 && !noRc], now = done.indexOf(false);
        return `<ol class="cp-steps" aria-label="진행 단계">${['청구 확정', '입금 내역 올리기', '수납 처리', '현금영수증 정리'].map((t, i) => `<li class="${done[i] ? 'done' : i === now ? 'now' : 'wait'}"><b>${i + 1} ${t}</b><span>${done[i] ? '완료' : i === now ? '진행 중' : '대기'}</span></li>`).join('')}</ol>`; })() : ''}
      ${rows.length ? LTC.ui.kpis([['청구액', won(due), `${rows.length}명`], ['입금액', won(paid), due ? `수납률 ${Math.round(paid / due * 1000) / 10}%` : '', 'teal'], ['미납액', won(left), `${count.left}명`, left ? 'neg' : ''], ['현금영수증 번호 없음', `${noRc}건`, '입금된 것 가운데', noRc ? 'neg' : '']]) : ''}
      ${b.pending.length ? `<section class="dcard cp-pend"><h3>맞추지 못한 입금 ${b.pending.length}건</h3><p class="hint">입금자명이나 금액으로 수급자를 찾지 못한 입금입니다. 수급자를 골라 반영하거나, 본인부담금이 아니면 지우세요.</p>
        <div class="scroll"><table data-sort-keep><thead><tr><th scope="col">입금일</th><th scope="col">입금자명</th><th scope="col" class="r">입금액</th><th scope="col">수급자</th><th scope="col"><span class="sr">처리</span></th></tr></thead><tbody>
        ${b.pending.map((d) => `<tr><td class="nw">${esc(d.date)}</td><td>${esc(d.name)}</td><td class="r">${won(d.amount)}</td><td>${select(opts, '', { 'data-pend': d.id, 'aria-label': '수급자' })}</td><td class="r nw"><button type="button" class="btn small" data-pend-ok="${d.id}">반영</button> <button type="button" class="link del" data-pend-del="${d.id}">지우기</button></td></tr>`).join('')}</tbody></table></div></section>` : ''}
      ${rows.length ? `<div data-list><div class="head"><div class="actions"><span class="chips" role="group" aria-label="골라 보기">${chips}</span></div><div class="actions">${finder('copay', '이름 찾기')}</div></div>
        <div class="scroll"><table><thead><tr><th scope="col">수급자</th><th scope="col">등급·부담률</th><th scope="col" class="r">청구액</th><th scope="col">입금일</th><th scope="col">입금자명</th><th scope="col" class="r">입금액</th><th scope="col" class="r">미납액</th><th scope="col">수납 상태</th><th scope="col">현금영수증 승인번호</th><th scope="col"><span class="sr">입금</span></th></tr></thead>
        <tbody>${shown.map((r) => `<tr data-name="${esc(r.c.name)}"><th scope="row" class="nw">${esc(r.c.name)}</th><td class="nw">${esc(grade(r.c.grade))} · ${(LTC.COPAY[r.c.copay] || LTC.COPAY.general).home}%</td>
          <td class="r">${won(r.due)}${r.fixed ? `<span class="sub">공단 확정${r.self !== r.bill.selfPay ? ` · 계산 ${won(r.bill.selfPay)}` : ''}</span>` : ''}${r.bill.fromPay ? `<span class="sub">급여에서 공제 ${won(r.bill.fromPay)}</span>` : ''}</td><td class="nw">${r.last ? esc(r.last.date.slice(5)) : '–'}${r.pays.length > 1 ? `<span class="sub">${r.pays.length}번 입금</span>` : ''}</td><td>${r.last ? esc(r.last.name || '') : '–'}</td>
          <td class="r">${won(r.paid)}</td><td class="r${r.left ? ' neg strong' : ''}">${won(r.left)}</td><td class="nw"><span class="pill ${ST[r.state][0]}">${ST[r.state][1]}</span></td>
          <td><input type="text" inputmode="numeric" maxlength="9" class="cp-rc${r.receipt && !C.receiptOk(r.receipt) ? ' bad' : ''}" data-rc="${r.c.id}" value="${esc(r.receipt)}" placeholder="9자리" aria-label="${esc(r.c.name)} 현금영수증 승인번호"></td>
          <td class="r"><button type="button" class="link" data-pay="${r.c.id}">입금 ${r.pays.length ? '고치기' : '적기'}<span class="sr"> ${esc(r.c.name)}</span></button></td></tr>`).join('') || `<tr><td colspan="10">${'해당하는 수급자가 없습니다.'}</td></tr>`}</tbody>
        <tfoot><tr><th scope="row" colspan="2">합계 (${rows.length}명)</th><td class="r">${won(due)}</td><td colspan="2"></td><td class="r">${won(paid)}</td><td class="r">${won(left)}</td><td colspan="3"></td></tr></tfoot></table></div></div>
        <p class="hint">청구액은 <a href="${link('services')}">서비스 실적</a>으로 계산한 이달 본인부담금입니다. 가족요양처럼 급여에서 공제하는 금액은 빼고 보여 줍니다. 현금영수증은 국세청 홈택스나 발행 서비스에서 발행한 뒤 승인번호(9자리)를 여기에 적어 두세요.</p>` : empty(`이달에 청구할 본인부담금이 없습니다. <a href="${link('services')}">서비스 실적</a>을 먼저 넣으세요.`)}
      <dialog id="dlg" aria-labelledby="dlg-title"></dialog>`;
  });

  /* 은행 입금내역 올리기 */
  async function readBank(file, say = toast) {
    const ym = LTC.ui.ym, b = box(ym);
    let deps = null;
    try { const sheets = await LTC.sheet.readSheets(await file.arrayBuffer()); for (const s of sheets) { deps = C.parseDeposits(s.rows); if (deps) break; } } catch (err) { say(err.friendly ? err.message : '파일을 읽지 못했습니다.'); return; }
    if (!deps) { say('거래일, 입금액, 입금자명(적요·내용) 칸을 찾지 못했습니다. ‘빈 양식 받기’의 양식으로 올려 보세요.'); return; }
    const seen = b.pays.concat(b.pending), fresh = deps.filter((d) => !seen.some((x) => C.sameDep(x, d)));
    const rows = rowsOf(), targets = rows.map((r) => ({ id: r.c.id, names: [r.c.name, r.c.guardian], due: r.left }));
    const out = C.match(targets, fresh);
    out.matched.forEach((x) => b.pays.push({ id: store.id(), clientId: x.clientId, date: x.dep.date, amount: x.dep.amount, name: x.dep.name, src: 'bank' }));
    out.unmatched.forEach((d) => b.pending.push({ id: store.id(), date: d.date, amount: d.amount, name: d.name }));
    store.save(); render();
    say(`입금 ${deps.length}건 가운데 ${out.matched.length}건을 수급자에게 맞췄습니다.${out.unmatched.length ? ` 맞추지 못한 ${out.unmatched.length}건은 위에서 수급자를 골라 주세요.` : ''}${deps.length - fresh.length ? ` 이미 올린 ${deps.length - fresh.length}건은 건너뛰었습니다.` : ''}`);
  }

  /* 승인번호 한꺼번에 올리기: 수급자 이름과 승인번호 칸이 있는 표 */
  async function readReceipts(file, say = toast) {
    const b = box(LTC.ui.ym), rows = rowsOf();
    let n = 0, found = false;
    try {
      const sheets = await LTC.sheet.readSheets(await file.arrayBuffer());
      sheets.forEach((s) => {
        const at = s.rows.findIndex((r) => (r || []).some((x) => /수급자|성명|이름/.test(C.flat(x))) && (r || []).some((x) => /승인번호/.test(C.flat(x))));
        if (at < 0) return;
        found = true;
        const head = s.rows[at].map(C.flat), ni = head.findIndex((x) => /수급자|성명|이름/.test(x)), ri = head.findIndex((x) => /승인번호/.test(x));
        s.rows.slice(at + 1).forEach((r) => {
          const name = String(r[ni] == null ? '' : r[ni]).replace(/\s/g, ''), no = String(r[ri] == null ? '' : r[ri]).replace(/\D/g, '');
          const hit = rows.filter((x) => x.c.name.replace(/\s/g, '') === name);
          if (hit.length === 1 && C.receiptOk(no)) { b.receipts[hit[0].c.id] = { no }; n += 1; }
        });
      });
    } catch (err) { say(err.friendly ? err.message : '파일을 읽지 못했습니다.'); return; }
    if (!found) { say('수급자 이름과 승인번호 칸을 찾지 못했습니다. ‘채운 양식 받기’로 받은 파일에 번호를 적어 올리세요.'); return; }
    store.save(); render(); say(`승인번호 ${n}건을 넣었습니다. 이름이 같은 수급자가 여럿이거나 9자리가 아닌 번호는 건너뜁니다.`);
  }

  function sheetOut(filled) {
    const ym = LTC.ui.ym, rows = rowsOf();
    if (!filled) { LTC.ui.download('본인부담금_입금내역_빈양식.xlsx', LTC.sheet.writeXlsx([['거래일', '입금자명', '입금액'], ['2026-12-24', '홍길동', 150000]], '입금내역'), XLSX); return; }
    const head = ['수급자', '청구액', '입금일', '입금자명', '입금액', '미납액', '현금영수증 승인번호'];
    LTC.ui.download(`본인부담금_${ym}.xlsx`, LTC.sheet.writeXlsx([head].concat(rows.map((r) => [r.c.name, r.due, r.last ? r.last.date : '', r.last ? r.last.name || '' : '', r.paid, r.left, r.receipt])), '본인부담금'), XLSX);
  }

  function openPay(cid) {
    const ym = LTC.ui.ym, b = box(ym), r = rowsOf().find((x) => x.c.id === cid), dlg = document.getElementById('dlg');
    if (!r) return;
    const t = new Date(), today = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
    dlg.classList.remove('big');
    dlg.innerHTML = `<form method="dialog" novalidate><div class="body"><h2 id="dlg-title">${esc(r.c.name)} · 입금</h2>
      <p class="hint">청구액 ${won(r.due)}, 지금까지 입금 ${won(r.paid)}, 미납 ${won(r.left)}</p>
      ${r.pays.length ? `<table data-sort-keep><thead><tr><th scope="col">입금일</th><th scope="col">입금자명</th><th scope="col" class="r">입금액</th><th scope="col"><span class="sr">지우기</span></th></tr></thead><tbody>${r.pays.map((p) => `<tr><td class="nw">${esc(p.date)}</td><td>${esc(p.name || '')}${p.src === 'bank' ? '<span class="sub">은행 입금내역</span>' : ''}</td><td class="r">${won(p.amount)}</td><td class="r"><button type="button" class="link del" data-paydel="${p.id}">지우기</button></td></tr>`).join('')}</tbody></table>` : ''}
      <h3 style="margin-top:16px">입금 더 적기</h3>
      <div class="grid2"><label class="f">입금일<input type="date" name="date" value="${today}" max="2099-12-31"></label><label class="f">입금액<input type="text" inputmode="numeric" name="amount" value="${r.left || ''}"></label></div>
      <label class="f" style="margin-top:14px">입금자명<input type="text" name="name" value="${esc(r.c.guardian || r.c.name)}"></label></div>
      <div class="foot"><button type="button" class="btn" id="pay-cancel">닫기</button><button type="submit" class="btn main">입금 적기</button></div></form>`;
    const form = dlg.querySelector('form');
    form.addEventListener('click', (e) => {
      if (e.target.id === 'pay-cancel') dlg.close();
      const del = e.target.dataset.paydel;
      if (del) { b.pays = b.pays.filter((p) => p.id !== del); store.save(); dlg.close(); render(); toast('입금 기록을 지웠습니다.'); }
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const date = form.elements.namedItem('date').value, amount = C.money(form.elements.namedItem('amount').value);
      if (!date || amount <= 0) { toast('입금일과 입금액을 넣어 주세요.'); return; }
      b.pays.push({ id: store.id(), clientId: cid, date, amount, name: form.elements.namedItem('name').value.trim(), src: 'hand' });
      store.save(); dlg.close(); render(); toast('입금을 적었습니다.');
    });
    dlg.showModal();
  }

  let mode = 'bank';
  app.addEventListener('click', (e) => {
    const t = e.target, d = t.dataset, b = box(LTC.ui.ym);
    if (t.id === 'cp-bank' || t.id === 'cp-rc') { mode = t.id === 'cp-bank' ? 'bank' : 'rc'; const f = document.getElementById('cp-file'); f.value = ''; f.click(); return; }
    if (t.id === 'cp-blank') { sheetOut(false); return; }
    if (t.id === 'cp-filled') { sheetOut(true); return; }
    if (d.cfilt2) { filt = d.cfilt2; render(); return; }
    if (d.pay) { openPay(d.pay); return; }
    if (d.pendDel) { b.pending = b.pending.filter((x) => x.id !== d.pendDel); store.save(); render(); return; }
    if (d.pendOk) {
      const dep = b.pending.find((x) => x.id === d.pendOk), cid = (app.querySelector(`[data-pend="${d.pendOk}"]`) || {}).value;
      if (!cid) { toast('수급자를 골라 주세요.'); return; }
      b.pays.push({ id: store.id(), clientId: cid, date: dep.date, amount: dep.amount, name: dep.name, src: 'bank' });
      b.pending = b.pending.filter((x) => x.id !== d.pendOk); store.save(); render(); toast('입금을 반영했습니다.');
    }
  });
  app.addEventListener('change', (e) => {
    const t = e.target, b = box(LTC.ui.ym);
    if (t.id === 'cp-file' && t.files.length) {   // 여러 파일을 차례로 읽고 결과를 모아 알린다
      const files = Array.from(t.files), msgs = [];
      (async () => { for (const f of files) await (mode === 'bank' ? readBank : readReceipts)(f, (m) => msgs.push(files.length > 1 ? `[${f.name}] ${m}` : m)); toast(msgs.join(' ')); })();
      return; }
    if (t.dataset.rc) {
      const no = t.value.replace(/\D/g, '');
      if (no) b.receipts[t.dataset.rc] = { no }; else delete b.receipts[t.dataset.rc];
      store.save(); render(); toast(!no ? '승인번호를 지웠습니다.' : C.receiptOk(no) ? '승인번호를 저장했습니다.' : '승인번호는 숫자 9자리입니다. 다시 확인하세요.');
    }
  });
})();
