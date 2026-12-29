/* 본인부담금: 청구·입금 현황 · 입금 맞추기 · 미납 관리 · 본인부담금 계산. 화면은 확인만 하고, 누르면 창에서 쓴다 */
(() => {
  const LTC = window.LTC, { store } = LTC, C = LTC.copay, L = LTC.billing, K = LTC.kit;
  const { app, bar, esc, won, start, render, select, toast, empty, link, monthLabel } = LTC.ui, { cell, click } = K;
  const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const Q = new URLSearchParams(location.search), VIEW = ['match', 'unpaid', 'calc'].includes(Q.get('v')) ? Q.get('v') : 'home';
  const f = { q: '', state: '', rate: '', who: '', todo: '', how: '', rec: '' }, F = K.filters(f), { box, find, hit, line } = F;
  const boxOf = (ym) => { const m = store.monthOf(ym); if (!m.copay || typeof m.copay !== 'object') m.copay = {}; const b = m.copay; b.pays = b.pays || []; b.pending = b.pending || []; b.receipts = b.receipts || {}; return b; };
  const thisMonth = () => K.today().slice(0, 7), late = (ym) => ym < thisMonth(), mm = (ym) => `${Number(ym.slice(5))}월분`;
  const rowsOf = (ym) => L.monthRows(store.data, ym, ym === LTC.ui.ym ? LTC.ui.month() : null);
  const RATE = [['', '전체'], ['general', '15%'], ['cut40', '9%'], ['cut60', '6%'], ['none', '0%']], kindOf = (c) => (LTC.COPAY[c.copay] ? c.copay : 'general');
  const people = (keep, rows) => [['', '전체']].concat(Array.from(new Set(rows.map((r) => keep[r.id]).filter(Boolean))).map((id) => [id, K.staffName(id)]).sort((a, b) => a[1].localeCompare(b[1], 'ko')));
  const none = `이달에 청구할 급여가 없습니다. <a href="${link('claims')}">청구자료</a>를 올리거나 <a href="${link('services')}">서비스 실적</a>을 넣으세요.`;
  const grp = (r) => (r.self <= 0 && r.paid <= 0 ? 'zero' : r.left <= 0 ? 'paid' : 'left');
  /* 입금 칸 */
  const payCell = (r) => (r.self <= 0 && r.paid <= 0 ? cell('none', '낼 돈 없음') : r.due <= 0 && r.paid <= 0 ? cell('done', '급여에서 공제', won(r.fromPay)) : r.state === 'paid' ? cell('done', K.dayText(r.pays[r.pays.length - 1].date), L.howOf(r.pays[r.pays.length - 1])) : r.state === 'over' ? cell('todo', '더 받음', won(r.paid - r.due)) : cell(late(r.ym) ? 'over' : 'todo', r.state === 'part' ? '일부 받음' : late(r.ym) ? '미납' : '입금 전', `${won(r.left)} 남음`));

  /* ---- 청구·입금 현황 ---- */
  function homeView(ym) {
    const all = rowsOf(ym), keep = K.keeperMap(), n = (k) => all.filter((r) => grp(r) === k).length; if (!all.length) return empty(none);
    const rows = all.filter((r) => hit(r.client.name) && (!f.state || (f.state === 'due' ? r.self > 0 : grp(r) === f.state)) && (!f.rate || kindOf(r.client) === f.rate) && (!f.who || keep[r.id] === f.who) && (!f.rec || (f.rec === 'no') === (r.paid > 0 && !C.receiptOk(r.receipt)))), s = (k) => won(LTC.sum(rows, (r) => r[k]));
    return `${K.stats([['due', all.filter((r) => r.self > 0).length, '낼 돈 있음', 'consult'], ['paid', n('paid'), '받음', 'record'], ['left', n('left'), late(ym) ? '미납' : '입금 전', 'case'], ['zero', n('zero'), '낼 돈 없음', 'schedule']], f.state)}
      ${line(`${find('수급자')}${box('state', '입금', [['', '전체'], ['due', '낼 돈 있음'], ['paid', '받음'], ['left', late(ym) ? '미납' : '입금 전'], ['zero', '낼 돈 없음']])}${box('rate', '본인부담률', RATE)}${box('rec', '현금영수증', [['', '전체'], ['no', '번호 없음']])}${box('who', '담당', people(keep, all))}`, `${rows.length}명`)}
      ${K.table(['수급자', '등급', '본인부담률', '급여비용', '본인부담금', '입금', '현금영수증 번호', '명세서', '담당'], rows.map((r) => `<tr><th scope="row">${K.nameLink(r.id, r.client.name, 'pay')}</th><td>${esc(K.gradeOf(r.client))}</td><td>${K.rateOf(r.client)}</td><td class="r">${won(r.total)}</td><td class="r"><b>${won(r.self)}</b><small>${r.fixed ? '공단 확정' : '계산한 금액'}${r.fromPay && r.due > 0 ? `, ${won(r.fromPay)} 급여에서 공제` : ''}</small></td>${r.self > 0 || r.paid > 0 ? click(`pay=${r.id}`, payCell(r)) : `<td>${payCell(r)}</td>`}${r.paid > 0 ? click(`pay=${r.id}`, r.receipt ? cell(C.receiptOk(r.receipt) ? 'done' : 'over', r.receipt, C.receiptOk(r.receipt) ? '' : '9자리가 아님') : cell('todo', '번호 넣기')) : '<td>–</td>'}${click(`bill=${r.id}`, cell('plain', '열기'))}<td>${esc(K.staffName(keep[r.id]) || '–')}</td></tr>`),
      { foot: `<tr><th scope="row" colspan="3">합계 ${rows.length}명</th><td class="r">${s('total')}</td><td class="r">${s('self')}</td><td colspan="4">받은 돈 ${s('paid')}, 남은 돈 ${s('left')}</td></tr>`, hint: `공단 청구확정내역을 올리면 확정 금액으로 바뀝니다. 현금영수증은 홈택스나 발행 서비스에서 발행한 뒤 승인번호를 넣어 두세요.` })}`;
  }

  /* ---- 입금 맞추기 ---- */
  function matchView(ym) {
    const b = boxOf(ym), rows = rowsOf(ym), nm = {}; store.data.clients.forEach((c) => { nm[c.id] = c.name; });
    const list = b.pending.map((d) => ({ k: `pend=${d.id}`, date: d.date, name: d.name, amount: d.amount, how: '계좌이체', open: true })).concat(b.pays.map((p) => ({ k: `pay=${p.clientId}`, date: p.date, name: p.name, amount: p.amount, how: L.howOf(p), cid: p.clientId })), rows.filter((r) => r.fromPay > 0).map((r) => ({ k: `pay=${r.id}`, date: '', name: '가족요양보호사', amount: r.fromPay, how: '급여에서 공제', cid: r.id })))
      .filter((x) => hit(x.name, nm[x.cid]) && (!f.todo || (f.todo === 'yes') === !!x.open) && (!f.how || x.how === f.how)).sort((x, y) => !!y.open - !!x.open || String(y.date).localeCompare(String(x.date)));
    const same = (a) => rows.filter((r) => r.left === a).length;
    return `${line(`${find('입금한 분, 수급자')}${box('todo', '할 일', [['', '전체'], ['yes', '맞출 것'], ['no', '맞춤']])}${box('how', '방법', [['', '전체']].concat(L.HOWS.concat('급여에서 공제').map((h) => [h, h])))}`, `${list.length}건`)}
      ${K.table(['입금일', '입금한 분', '금액', '방법', '맞춘 수급자', `${mm(ym)} 청구와 맞추기`], list.map((x) => `<tr><td>${x.date ? K.dayText(x.date) : '–'}</td><td>${esc(x.name || '–')}</td><td class="r">${won(x.amount)}</td><td>${esc(x.how || '–')}</td><th scope="row">${x.cid ? K.nameLink(x.cid, nm[x.cid], 'pay') : '<span class="mut">찾는 중</span>'}</th>${click(x.k, x.open ? cell('soon', '맞추기', same(x.amount) ? `${won(x.amount)}인 분 ${same(x.amount)}명` : '') : cell('done', '맞춤'))}</tr>`), { none: `${mm(ym)} 입금 기록이 없습니다. 은행에서 받은 입금내역을 올리거나 ‘입금 쓰기’를 누르세요.`, hint: '입금한 분 이름에 수급자나 보호자 이름이 들어 있으면 저절로 맞춥니다. 이름이 다르면 금액이 똑같은 분이 한 명일 때만 맞춥니다.' })}`;
  }

  /* ---- 미납 관리 ---- */
  function unpaidView() {
    const list = L.unpaid(store.data, thisMonth()), notes = store.data.notes || [];
    const rows = list.map((x) => ({ x, stage: LTC.board.stageOf(store.data.clients.find((c) => c.id === x.id) || x.client, store.data), note: notes.filter((r) => r.clientId === x.id && r.type === 'due').sort((a, b) => b.date.localeCompare(a.date))[0] })).filter((r) => hit(r.x.client.name) && (!f.todo || (f.todo === 'yes') === !r.note));
    return `${line(`${find('수급자')}${box('todo', '안내', [['', '전체'], ['yes', '안내 전'], ['no', '안내함']])}`, `${rows.length}명, ${won(LTC.sum(rows, (r) => r.x.left))}`)}
      ${K.table(['수급자', '상태', '못 받은 달', '못 받은 금액', '마지막 안내', '입금'], rows.map(({ x, stage, note }) => `<tr><th scope="row">${K.nameLink(x.id, x.client.name, 'pay')}</th><td>${esc(stage)}</td><td>${x.months.map((m) => `${m.ym.slice(2, 4)}년 ${Number(m.ym.slice(5))}월`).join(', ')}</td><td class="r"><b>${won(x.left)}</b></td>${click(`due=${x.id}|${note ? note.id : ''}`, note ? cell('done', K.dayText(note.date), note.kind) : cell('soon', '안내 쓰기'))}${click(`pay=${x.id}|${x.months[0].ym}`, cell('over', '입금 쓰기', `${mm(x.months[0].ym)}부터`))}</tr>`), { none: '지난달까지 못 받은 본인부담금이 없습니다.', hint: '지난달 급여분까지 셉니다. 이달 급여분은 청구·입금 현황에서 봅니다.' })}`;
  }

  /* ---- 본인부담금 계산 ---- */
  const calc = { grade: '3', copay: 'general', care: '180', careN: '20', sun: '0', bath: 'in', bathN: '0' };
  function calcView(ym) {
    const S = LTC.SERVICES, opt = (svc) => S[svc].codes.map((c) => [String(c.id), c.label]), bathHas = S.bath.codes.some((c) => String(c.id) === calc.bath), q = L.quote(store.data, ym, { grade: calc.grade, copay: calc.copay, visits: [{ service: 'care', code: calc.care, count: Number(calc.careN) || 0, sunday: Math.min(Number(calc.sun) || 0, Number(calc.careN) || 0) }, { service: 'bath', code: bathHas ? calc.bath : String(S.bath.codes[0].id), count: Number(calc.bathN) || 0 }] });
    const num = (k, l) => `<label class="f">${l}<input type="number" name="c-${k}" min="0" max="99" inputmode="numeric" data-key="c-${k}" value="${esc(calc[k])}"></label>`, sel = (k, l, list) => `<label class="f">${l}${select(list, calc[k], { name: `c-${k}`, 'data-key': `c-${k}` })}</label>`, row = (l, v, big) => `<div${big ? ' class="big"' : ''}><dt>${l}</dt><dd>${won(v)}</dd></div>`;
    return `<div class="cq"><section class="win"><h2>한 달 이용</h2><div class="grid">${sel('grade', '등급', LTC.GRADES.map((g) => [g.id, g.label]))}${sel('copay', '본인부담률', Object.entries(LTC.COPAY).map(([k, c]) => [k, `${c.home}% ${c.label}`]))}${sel('care', '방문요양', opt('care'))}${num('careN', '한 달 횟수')}${sel('bath', '방문목욕', opt('bath'))}${num('bathN', '한 달 횟수')}${num('sun', '요양 중 일요일')}</div></section>
      <section class="cq-out" aria-live="polite"><h2>${monthLabel(ym)} 수가로 계산</h2><dl>${row('급여비용', q.cost)}${row('월 한도액', q.limit)}${row('공단이 내는 돈', q.nhis)}${row('한도 안 본인부담금', q.inside)}${row('한도를 넘은 금액', q.over)}${row('수급자가 낼 돈', q.pay, true)}</dl><a class="btn main" href="${link('intake')}">초기상담 쓰러 가기</a></section></div>
      <p class="hint">한도를 넘은 금액은 전액 수급자가 냅니다. 중증 가산은 공단이 모두 내므로 넣지 않았습니다. 실제 청구 금액은 방문한 날의 가산에 따라 달라집니다.</p>`;
  }

  const FILE = '<input type="file" id="cp-file" accept=".xlsx,.csv,.txt,.xls,.htm,.html,.zip" multiple hidden>', BANK = '<button type="button" class="btn" id="cp-bank">은행 입금내역 올리기</button>';
  const TOP = { home: ['본인부담금', `<button type="button" class="btn" id="cp-paper">인쇄</button><button type="button" class="btn" id="cp-filled">엑셀로 받기</button><button type="button" class="btn" id="cp-rc">현금영수증 번호 올리기</button>${BANK}<button type="button" class="btn main" id="cp-new">입금 쓰기</button>`], match: ['입금 맞추기', `<button type="button" class="btn" id="cp-blank">빈 양식 받기</button>${BANK}<button type="button" class="btn main" id="cp-new">입금 쓰기</button>`], unpaid: ['미납 관리', '<button type="button" class="btn" id="cp-print">인쇄</button>'], calc: ['본인부담금 계산', ''] };
  let first = Q.get('pay') || '';
  start(() => {
    const ym = LTC.ui.ym;
    app.innerHTML = `${bar(...TOP[VIEW])}${FILE}${{ home: homeView, match: matchView, unpaid: unpaidView, calc: calcView }[VIEW](ym)}${K.DIALOG}`;
    if (first) { const id = first; first = ''; setTimeout(() => openPay(id), 0); }
  });

  /* 입금 쓰기: 수급자와 맞출 달을 고르고, 이미 쓴 입금도 여기서 고친다 */
  function openPay(cid, at, pid, typed) {
    const ym = at || LTC.ui.ym, b = boxOf(ym), r = rowsOf(ym).find((x) => x.id === cid), old = pid && b.pays.find((p) => p.id === pid), c = store.data.clients.find((x) => x.id === cid) || (r || {}).client, v = typed || {};
    const owed = c ? L.unpaid(store.data, '9999-12').filter((x) => x.id === cid).flatMap((x) => x.months) : [], months = Array.from(new Set([ym, LTC.ui.ym].concat(owed.map((m) => m.ym)))).sort().reverse(), val = (k, d) => esc(v[k] !== undefined ? v[k] : old ? old[k] || '' : d);
    const list = rowsOf(ym).filter((x) => x.due > 0 || x.paid > 0), pays = (r ? r.pays : b.pays.filter((p) => p.clientId === cid)).filter((p) => p.id !== pid);
    K.win(`${c ? `${c.name} ` : ''}입금 ${old ? '고치기' : '쓰기'}`, `<div class="grid"><label class="f"><span>수급자 <b class="req">*</b></span>${select([['', '수급자 고르기']].concat((c && !list.some((x) => x.id === cid) ? [{ id: cid, client: c, left: 0 }] : []).concat(list).map((x) => [x.id, `${x.client.name}${x.left ? ` (남은 돈 ${won(x.left)})` : ''}`])), cid || '', { name: 'cid', disabled: old ? '' : null })}</label><label class="f"><span>급여 월 <b class="req">*</b></span>${select(months.map((m) => [m, monthLabel(m)]), ym, { name: 'ym', disabled: old ? '' : null })}</label></div>
      ${r ? `<dl class="cp-sum"><div><dt>본인부담금</dt><dd>${won(r.self)}</dd></div>${r.fromPay ? `<div><dt>급여에서 공제</dt><dd>${won(r.fromPay)}</dd></div>` : ''}<div><dt>받은 돈</dt><dd>${won(r.paid)}</dd></div><div class="${r.left ? late(ym) ? 'over' : 'todo' : 'ok'}"><dt>남은 돈</dt><dd>${won(r.left)}</dd></div></dl>` : ''}
      ${pays.length ? `<h3>받은 기록</h3><table class="flowlog" data-sort-keep><thead><tr><th scope="col">입금일</th><th scope="col">입금한 분</th><th scope="col">금액</th><th scope="col">방법</th><th scope="col">고치기</th></tr></thead><tbody>${pays.map((p) => `<tr><td class="nw">${esc(p.date)}</td><td>${esc(p.name || '')}</td><td class="r">${won(p.amount)}</td><td>${esc(L.howOf(p) || '–')}</td><td><button type="button" class="link" data-edit="${p.id}">고치기</button></td></tr>`).join('')}</tbody></table><h3>새 입금</h3>` : old ? '' : '<h3>입금</h3>'}
      <div class="grid"><label class="f"><span>입금일 <b class="req">*</b></span><input type="date" name="date" max="2099-12-31" value="${val('date', K.today())}"></label><label class="f"><span>금액 <b class="req">*</b></span><input type="text" inputmode="numeric" name="amount" value="${val('amount', (r && r.left) || '')}"></label><label class="f"><span>입금한 분 <b class="req">*</b></span><input type="text" name="name" value="${val('name', c ? c.guardian || c.name : '')}"></label><label class="f">현금영수증 번호<input type="text" inputmode="numeric" maxlength="9" name="rc" placeholder="승인번호 9자리" value="${esc(v.rc !== undefined ? v.rc : (r || {}).receipt || '')}"></label></div>
      <h3>방법 <span class="req">*</span></h3>${K.radios('how', L.HOWS.map((h) => [h, h]), v.how || (old ? L.howOf(old) : L.HOWS[0]), '방법')}
      ${K.flow(`${K.go('billing?v=diff', '일정·청구 비교')}${K.go('claims', '청구자료 올리기')}`, `${K.go('ledger', '대장 조회')}${K.go('ledger?v=tax', '의료비공제·납부확인')}`)}`, `${old ? '<button type="button" class="btn danger" id="cp-del">지우기</button>' : ''}${K.SAVE}`, (form, g, dlg) => {
      const now = () => ({ date: g('date').value, how: g('how').value }), money = () => C.money(g('amount').value);
      form.addEventListener('change', (e) => { if (e.target.name === 'cid' || e.target.name === 'ym') openPay(g('cid').value, g('ym').value, '', now()); });
      form.addEventListener('click', async (e) => {
        if (e.target.dataset.edit) openPay(cid, ym, e.target.dataset.edit);
        if (e.target.id === 'cp-del') { dlg.close(); if (!(await LTC.ui.ask(`${c.name} ${old.date} 입금 ${won(old.amount)} 기록을 지울까요? 지운 기록은 되돌릴 수 없습니다.`))) return; b.pays = b.pays.filter((p) => p.id !== pid); store.save(); render(); toast('입금 기록을 지웠습니다.'); }
      });
      form.addEventListener('submit', () => {
        const no = g('rc').value.replace(/\D/g, ''), was = (r || {}).receipt || '', amount = money(), onlyRc = !old && !g('amount').value.trim() && no !== was;
        if (!cid) { toast('수급자를 고르세요.'); return; } if (no && !C.receiptOk(no)) { toast('현금영수증 승인번호는 숫자 9자리입니다.'); return; }
        if (!onlyRc && (!g('date').value || amount <= 0 || !g('name').value.trim())) { toast(!g('date').value ? '입금일을 넣어 주세요.' : amount <= 0 ? '금액을 넣어 주세요.' : '입금한 분을 넣어 주세요.'); return; }
        if (no) b.receipts[cid] = { no }; else delete b.receipts[cid];
        if (!onlyRc) { const x = { date: g('date').value, amount, name: g('name').value.trim(), how: g('how').value }; if (old) Object.assign(old, x); else b.pays.push(Object.assign({ id: store.id(), clientId: cid, src: 'hand' }, x)); }
        store.save(); dlg.close(); render(); toast(onlyRc ? '현금영수증 번호를 저장했습니다.' : '입금을 저장했습니다.');
      });
    });
  }

  /* 누구 돈인지 찾지 못한 입금을 수급자에게 맞춘다. 금액이 같은 분을 먼저 보여 준다 */
  function openPend(id) {
    const at = LTC.ui.ym, b = boxOf(at), d = b.pending.find((x) => x.id === id); if (!d) return;
    const owed = L.unpaid(store.data, '9999-12').flatMap((x) => x.months.map((m) => ({ id: x.id, name: x.client.name, ym: m.ym, left: m.left }))).filter((x) => x.ym <= at).sort((x, y) => (y.left === d.amount) - (x.left === d.amount) || y.ym.localeCompare(x.ym) || K.byName(x, y)), rest = store.data.clients.filter((c) => !owed.some((x) => x.id === c.id && x.ym === at)).sort(K.byName), hitN = owed.filter((x) => x.left === d.amount).length;
    K.win('입금 맞추기', `<dl class="cp-sum"><div><dt>입금일</dt><dd>${esc(d.date)}</dd></div><div><dt>입금한 분</dt><dd>${esc(d.name || '–')}</dd></div><div class="todo"><dt>금액</dt><dd>${won(d.amount)}</dd></div></dl>
      <label class="f"><span>누구 돈인가요 <b class="req">*</b></span>${select([['', '수급자와 급여 월 고르기']].concat(owed.map((x) => [`${x.id}|${x.ym}`, `${x.name}, ${monthLabel(x.ym)}분 ${won(x.left)} 남음${x.left === d.amount ? ' (금액 같음)' : ''}`]), rest.map((c) => [`${c.id}|${at}`, `${c.name}, ${monthLabel(at)}분`])), hitN === 1 ? `${owed[0].id}|${owed[0].ym}` : '', { name: 'to' })}</label>
      <p class="hint">${hitN ? `남은 돈이 ${won(d.amount)}인 청구가 ${hitN}건 있습니다.` : '금액이 똑같은 청구가 없습니다. 누구 돈인지 확인하고 고르세요.'}</p>${K.flow('<span>은행 입금내역</span>', K.go('copay', '청구·입금 현황') + K.go('ledger', '대장 조회'))}`, `<button type="button" class="btn danger" id="cp-no">본인부담금 아님</button>${K.SAVE}`, (form, g, dlg) => {
      form.addEventListener('click', async (e) => { if (e.target.id !== 'cp-no') return; dlg.close(); if (!(await LTC.ui.ask(`${d.date} ${d.name || ''} ${won(d.amount)} 입금을 이 목록에서 지울까요? 은행 기록에는 영향이 없습니다.`))) return; b.pending = b.pending.filter((x) => x.id !== id); store.save(); render(); toast('목록에서 지웠습니다.'); });
      form.addEventListener('submit', () => { const [cid, ym] = g('to').value.split('|'); if (!cid) { toast('수급자를 고르세요.'); return; } boxOf(ym).pays.push({ id: store.id(), clientId: cid, date: d.date, amount: d.amount, name: d.name, src: 'bank' }); b.pending = b.pending.filter((x) => x.id !== id); store.save(); dlg.close(); render(); toast('입금을 맞췄습니다.'); });
    });
  }

  /* 은행 입금내역 올리기 */
  async function readBank(file, say = toast) {
    const ym = LTC.ui.ym, b = boxOf(ym);
    let deps = null;
    try { const sheets = await LTC.sheet.readSheets(await file.arrayBuffer()); for (const s of sheets) { deps = C.parseDeposits(s.rows); if (deps) break; } } catch (err) { say(err.friendly ? err.message : '파일을 읽지 못했습니다.'); return; }
    if (!deps) { say('거래일, 입금액, 입금자명(적요·내용) 칸을 찾지 못했습니다. ‘빈 양식 받기’의 양식으로 올려 보세요.'); return; }
    const seen = b.pays.concat(b.pending), fresh = deps.filter((d) => !seen.some((x) => C.sameDep(x, d)));
    const targets = rowsOf(ym).filter((r) => r.self > 0 || r.paid > 0).map((r) => ({ id: r.id, names: [r.client.name, r.client.guardian], due: r.left }));
    const out = C.match(targets, fresh);
    out.matched.forEach((x) => b.pays.push({ id: store.id(), clientId: x.clientId, date: x.dep.date, amount: x.dep.amount, name: x.dep.name, src: 'bank' }));
    out.unmatched.forEach((d) => b.pending.push({ id: store.id(), date: d.date, amount: d.amount, name: d.name }));
    store.save(); render();
    say(`입금 ${deps.length}건 가운데 ${out.matched.length}건을 수급자에게 맞췄습니다.${out.unmatched.length ? ` 맞추지 못한 ${out.unmatched.length}건은 ‘입금 맞추기’에서 수급자를 골라 주세요.` : ''}${deps.length - fresh.length ? ` 이미 올린 ${deps.length - fresh.length}건은 건너뛰었습니다.` : ''}`);
  }

  /* 승인번호 한꺼번에 올리기: 수급자 이름과 승인번호 칸이 있는 표 */
  async function readReceipts(file, say = toast) {
    const b = boxOf(LTC.ui.ym), rows = rowsOf(LTC.ui.ym);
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
          const hit = rows.filter((x) => x.client.name.replace(/\s/g, '') === name);
          if (hit.length === 1 && C.receiptOk(no)) { b.receipts[hit[0].id] = { no }; n += 1; }
        });
      });
    } catch (err) { say(err.friendly ? err.message : '파일을 읽지 못했습니다.'); return; }
    if (!found) { say('수급자 이름과 승인번호 칸을 찾지 못했습니다. ‘엑셀로 받기’로 받은 파일에 번호를 적어 올리세요.'); return; }
    store.save(); render(); say(`승인번호 ${n}건을 넣었습니다. 이름이 같은 수급자가 여럿이거나 9자리가 아닌 번호는 건너뜁니다.`);
  }

  function sheetOut(filled) {
    const ym = LTC.ui.ym, rows = rowsOf(ym).filter((r) => r.self > 0 || r.paid > 0);
    if (!filled) { LTC.ui.download('본인부담금_입금내역_빈양식.xlsx', LTC.sheet.writeXlsx([['거래일', '입금자명', '입금액'], ['2026-12-24', '홍길동', 150000]], '입금내역'), XLSX); return; }
    const head = ['수급자', '청구액', '입금일', '입금자명', '입금액', '미납액', '현금영수증 승인번호'];
    LTC.ui.download(`본인부담금_${ym}.xlsx`, LTC.sheet.writeXlsx([head].concat(rows.map((r) => { const last = r.pays[r.pays.length - 1] || {}; return [r.client.name, r.due, last.date || '', last.name || '', r.paid, r.left, r.receipt]; })), '본인부담금'), XLSX);
  }

  /* 인쇄: 명세서(별지 제24호서식), 입금 영수증, 청구대장, 입금대장 */
  const PAPER = [['bill', '급여비용 명세서'], ['receipt', '입금 영수증'], ['due', '청구대장'], ['paid', '입금대장']];
  function openPaper(kind, cid) {
    const P = LTC.papers, got = L.monthsWith(store.data), months = got.slice().reverse().map((m) => [m, monthLabel(m)]), of = (v) => rowsOf(v.ym).filter((r) => r.total > 0 && (!v.who || r.id === v.who));
    LTC.print.open({ title: '본인부담금 인쇄', start: { kind, ym: got.includes(LTC.ui.ym) ? LTC.ui.ym : got[got.length - 1], who: cid || '' },
      fields: (v) => [['kind', '종류', PAPER], ['ym', '급여 월', months.length ? months : [[LTC.ui.ym, monthLabel(LTC.ui.ym)]]]].concat(v.kind === 'bill' || v.kind === 'receipt' ? [['who', '수급자', [['', '전체']].concat(rowsOf(v.ym).filter((r) => r.total > 0).map((r) => [r.id, r.client.name]))]] : []),
      jobs: (v) => { const l = of(v), all = rowsOf(v.ym).filter((r) => r.total > 0); return v.kind === 'bill' ? l.map((r) => () => P.bill(r, store.data, K.today())) : v.kind === 'receipt' ? l.flatMap((r) => r.pays.map((p) => () => P.receipt(r, p, store.data))) : v.kind === 'due' ? (all.length ? [() => P.dueBook(all, v.ym, store.data)] : []) : all.some((r) => r.paid || r.fromPay) ? [() => P.paidBook(all, v.ym, store.data)] : []; },
      none: (v) => (v.kind === 'receipt' || v.kind === 'paid' ? `${monthLabel(v.ym)}분으로 받은 돈이 없습니다. 다른 달이나 수급자를 골라 주세요.` : `${monthLabel(v.ym)}에 청구한 것이 없습니다. 다른 달을 골라 주세요.`) });
  }
  let mode = 'bank';
  const pickFile = (m) => { mode = m; const el = document.getElementById('cp-file'); el.value = ''; el.click(); };
  K.clicks({ bill: (id) => openPaper('bill', id), pay: (v) => openPay(...v.split('|')), pend: openPend, due: (v) => { const [cid, id] = v.split('|'); LTC.notesUI.open('client', cid, 'due', id); }, stat: (v) => { f.state = f.state === v ? '' : v; render(); } },
    { 'cp-bank': () => pickFile('bank'), 'cp-rc': () => pickFile('rc'), 'cp-blank': () => sheetOut(false), 'cp-filled': () => sheetOut(true), 'cp-new': () => openPay(''), 'cp-paper': () => openPaper('bill', ''), 'cp-print': () => LTC.print.table({ title: '미납 현황', left: `${K.today().replace(/-/g, '.')} 기준` }) });
  app.addEventListener('change', (e) => {
    const t = e.target;
    if (t.id === 'cp-file' && t.files.length) {   // 여러 파일을 차례로 읽고 결과를 모아 알린다
      const files = Array.from(t.files), msgs = [];
      (async () => { for (const x of files) await (mode === 'bank' ? readBank : readReceipts)(x, (m) => msgs.push(files.length > 1 ? `[${x.name}] ${m}` : m)); toast(msgs.join(' ')); })();
    }
  });
  const calcIn = (e) => { const n = e.target.name || ''; if (n.startsWith('c-') && !e.target.closest('dialog')) { calc[n.slice(2)] = e.target.value; render(); } };
  app.addEventListener('input', (e) => { if (e.target.type === 'number') calcIn(e); }); app.addEventListener('change', (e) => { if (e.target.type !== 'number') calcIn(e); });
})();
