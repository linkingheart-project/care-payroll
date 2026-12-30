/* 본인부담금: 청구·입금 현황 · 입금 맞추기 · 미납 관리 · 본인부담금 계산. 화면은 확인만 하고, 누르면 창에서 쓴다 */
(() => {
  const LTC = window.LTC, { store } = LTC, C = LTC.copay, L = LTC.billing, K = LTC.kit;
  const { app, bar, esc, won, start, render, select, toast, empty, link, monthLabel } = LTC.ui, { cell, click } = K;
  const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const Q = new URLSearchParams(location.search), VIEW = ['match', 'unpaid', 'calc'].includes(Q.get('v')) ? Q.get('v') : 'home';
  const f = { q: '', state: '', rate: '', who: '', todo: '', how: '', rec: '', year: '' }, F = K.filters(f), { box, find, hit, line } = F;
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

  /* ---- 입금 맞추기: 달을 나누지 않고 올린 입금 전체를 본다 ----
     아직 맞추지 못한 입금은 data.deposits에, 맞춘 입금은 급여 월의 pays에 있다 */
  const deposits = () => store.data.deposits || [];
  function adopt() {   // 예전에 달 안에 넣어 둔 입금을 한 목록으로 모은다
    const d = store.data; d.deposits = d.deposits || [];
    Object.values(d.months).forEach((m) => { if (m.copay && (m.copay.pending || []).length) { d.deposits.push(...m.copay.pending); m.copay.pending = []; } });
    return d.deposits;
  }
  const waiting = () => deposits().concat(Object.values(store.data.months).flatMap((m) => (m.copay || {}).pending || []));
  const paidAll = () => Object.keys(store.data.months).flatMap((ym) => ((store.data.months[ym].copay || {}).pays || []).map((p) => ({ p, ym })));
  const checked = new Set(); let shown = [];
  function matchView() {
    unforce();
    const nm = {}; store.data.clients.forEach((c) => { nm[c.id] = c.name; });
    const wait = waiting().map((d) => ({ k: `pend=${d.id}`, key: `d|${d.id}`, date: d.date, name: d.name, memo: d.memo, amount: d.amount, how: '계좌이체', cid: d.clientId || '', st: d.out ? 'out' : d.clientId ? (d.wait === 'nodata' ? 'old' : 'month') : 'open', why: d.out }));
    const done = paidAll().map(({ p, ym }) => ({ k: `pay=${p.clientId}|${ym}|${p.id}`, key: `p|${ym}|${p.id}`, date: p.date, name: p.name, amount: p.amount, how: L.howOf(p), cid: p.clientId, ym, st: 'done', why: p.why }));
    const all = wait.concat(done), ys = Array.from(new Set(all.map((x) => String(x.date).slice(0, 4)).filter(Boolean))).sort().reverse(), rank = { open: 0, month: 1, done: 2, old: 3, out: 4 };
    const list = all.filter((x) => hit(x.name, nm[x.cid], x.memo) && (f.todo ? (f.todo === 'yes' ? x.st === 'open' || x.st === 'month' : x.st === f.todo) : x.st !== 'out') && (!f.how || x.how === f.how) && (!f.year || String(x.date).startsWith(f.year))).sort((x, y) => rank[x.st] - rank[y.st] || String(y.date).localeCompare(String(x.date)));
    shown = list.map((x) => x.key); Array.from(checked).forEach((k) => { if (!shown.includes(k)) checked.delete(k); });
    const n = (k) => all.filter((x) => x.st === k).length, state = (x) => (x.st === 'open' ? cell('soon', '맞추기') : x.st === 'month' ? cell('todo', '급여 월 고르기') : x.st === 'old' ? cell('plain', '청구자료 없는 달') : x.st === 'out' ? cell('plain', '제외', /요양|재가장기|건강보험/.test(x.why) ? '공단 급여비용' : x.why) : cell('done', `${Number(x.ym.slice(0, 4))}년 ${mm(x.ym)}`));
    return `${line(`${find('입금한 분, 수급자')}${box('todo', '할 일', [['', '전체'], ['yes', `맞출 것 ${n('open') + n('month')}`], ['done', `맞춤 ${n('done')}`], ['old', `청구자료 없는 달 ${n('old')}`], ['out', `제외 ${n('out')}`]])}${box('how', '방법', [['', '전체']].concat(L.HOWS.map((h) => [h, h])))}${box('year', '입금 연도', [['', '전체']].concat(ys.map((y) => [y, y])))}<button type="button" class="btn danger" id="cp-kill"${checked.size ? '' : ' disabled'}>선택 삭제${checked.size ? ` ${checked.size}건` : ''}</button>`, `${list.length}건, ${won(LTC.sum(list, (x) => x.amount))}`)}
      ${K.table([`<input type="checkbox" id="cp-all" aria-label="보이는 입금 모두 고르기"${list.length && checked.size === list.length ? ' checked' : ''}>`, '입금일', '입금한 분', '금액', '방법', '맞춘 수급자', '급여 월'], list.map((x) => `<tr><td><input type="checkbox" data-ck="${esc(x.key)}" aria-label="${esc(`${x.date} ${x.name || ''} 고르기`)}"${checked.has(x.key) ? ' checked' : ''}></td><td>${x.date ? `${x.date.slice(0, 7).replace('-', '.')}.${K.dayText(x.date).split('.')[1]}` : '–'}</td><td${x.memo ? ` title="${esc(x.memo)}"` : ''}>${esc(x.name || '–')}</td><td class="r">${won(x.amount)}</td><td>${esc(x.how || '–')}</td><th scope="row">${x.cid ? K.nameLink(x.cid, nm[x.cid], 'pay') : x.st === 'out' ? '–' : '<span class="mut">맞추기 전</span>'}</th>${click(x.k, state(x))}</tr>`), { cls: 'cp-dep', none: all.length ? '고른 조건에 맞는 입금이 없습니다.' : '올린 입금내역이 없습니다. 은행에서 받은 입금내역을 올리거나 ‘입금 쓰기’를 누르세요.', hint: '입금한 분 이름이 수급자나 보호자, 전에 맞춘 분과 같으면 저절로 맞춥니다. 급여 월은 입금한 달의 바로 앞 달이고, 금액이 다르면 직접 고르게 남겨 둡니다. 공단 급여비용·전입금·할인·이자·기관 이름 입금은 저절로 뺍니다.' })}`;
  }
  /* 예전 방식으로 금액만 보고 붙은 입금을 한 번 풀어 이름으로 다시 맞춘다 */
  function unforce() {
    const D = store.data; if (D.sample || D.org.depRule === 2) return; const bad = C.forced(paidAll()); if (!bad.size && !paidAll().some((x) => x.p.src === 'bank')) return;
    D.org.depRule = 2; const back = {}, list = adopt();
    Object.values(D.months).forEach((m) => { if (!m.copay || !m.copay.pays) return; m.copay.pays = m.copay.pays.filter((p) => { if (!bad.has(p.dep)) return true; back[p.dep] = back[p.dep] || Object.assign({ id: p.dep, date: p.date, amount: p.sum || p.amount, name: p.name }, p.why === 'amount' || p.sum ? {} : { clientId: p.clientId }, p.memo ? { memo: p.memo } : {}); return false; }); });
    list.push(...Object.values(back)); if (bad.size) runMatch(); store.save();
    if (bad.size) setTimeout(() => toast(`금액만 같아 맞춰졌던 입금 ${bad.size}건을 풀었습니다. 이름으로 찾은 것만 다시 맞췄습니다.`), 300);
  }
  /* 아직 맞추지 못한 입금 모두를 수급자와 급여 월에 맞춘다. 결과 건수를 돌려준다 */
  function runMatch() {
    const D = store.data, list = adopt(), bills = L.monthsWith(D).flatMap((ym) => rowsOf(ym).filter((r) => r.self > 0 || r.paid > 0).map((r) => ({ id: r.id, ym, left: r.left })));
    const out = C.matchAll(list, D.clients.map((c) => ({ id: c.id, names: [c.name, c.guardian] })), bills, { org: D.org.name, more: D.org.depSkip, paid: paidAll().filter((x) => x.p.why !== 'amount').map((x) => x.p).concat(list.filter((d) => d.clientId)) });
    const gone = new Set(), n = { done: 0, month: 0, old: 0, out: 0, open: 0 };
    out.forEach((x) => {
      const d = x.dep;
      if (x.parts.length) { x.parts.forEach((p) => boxOf(p.ym).pays.push(Object.assign({ id: store.id(), clientId: p.id, date: d.date, amount: p.amount, name: d.name, src: 'bank', dep: d.id }, x.parts.length > 1 ? { sum: d.amount } : {}, d.memo ? { memo: d.memo } : {}))); gone.add(d.id); n.done += 1; return; }
      if (x.skip) { d.out = x.skip; n.out += 1; } else if (d.out) n.out += 1;
      else if (x.clientId && !d.hold) { d.clientId = x.clientId; d.wait = x.wait; n[x.wait === 'nodata' ? 'old' : 'month'] += 1; } else n.open += 1;
    });
    D.deposits = list.filter((d) => !gone.has(d.id)); return n;
  }
  const seenDeps = () => { const by = {}; return waiting().concat(paidAll().map((x) => x.p).filter((p) => !p.dep || (!by[p.dep] && (by[p.dep] = 1)))); };
  const told = (n) => [`수급자에게 맞춘 것 ${n.done}건`, n.month ? `급여 월을 골라야 할 것 ${n.month}건` : '', n.old ? `청구자료가 없는 달 ${n.old}건` : '', n.open ? `직접 맞출 것 ${n.open}건` : '', n.out ? `제외 ${n.out}건` : ''].filter(Boolean).join(', ');
  async function killChecked() {
    const keys = Array.from(checked), paid = keys.filter((k) => k[0] === 'p').length; if (!keys.length) return;
    if (!(await LTC.ui.ask(`고른 입금 ${keys.length}건을 지울까요?${paid ? ` 이 가운데 ${paid}건은 수급자에게 맞춘 입금이라, 지우면 그 급여 월이 다시 미납이 됩니다.` : ''} 지운 입금은 되돌릴 수 없습니다. 은행 기록에는 영향이 없습니다.`))) return;
    const kill = new Set(keys); store.data.deposits = adopt().filter((d) => !kill.has(`d|${d.id}`));
    Object.keys(store.data.months).forEach((ym) => { const b = store.data.months[ym].copay; if (b && b.pays) b.pays = b.pays.filter((p) => !kill.has(`p|${ym}|${p.id}`)); });
    checked.clear(); store.save(); render(); toast(`입금 ${keys.length}건을 지웠습니다.`);
  }
  function openSkip() {
    const more = store.data.org.depSkip || [];
    K.win('제외할 입금', `<p>입금한 분 이름에 아래 말이 들어 있으면 저절로 뺍니다.</p><p class="hint">늘 빼는 것: ${C.SKIP.join(', ')}, 우리 기관 이름${store.data.org.name ? '' : ' (기관 운영 › 설정에 기관 이름을 넣으면 됩니다)'}</p><label class="f">더 뺄 말 (쉼표로 나누어 적기)<textarea name="more" rows="4">${esc(more.join(', '))}</textarea></label>`, K.SAVE, (form, g, dlg) => form.addEventListener('submit', () => {
      const next = Array.from(new Set(g('more').value.split(/[,\n]/).map((x) => x.trim()).filter((x) => x.replace(/\s/g, '').length >= 2))), base = new Set(C.SKIP.concat('기관 이름')); store.data.org.depSkip = next;
      adopt().forEach((d) => { if (d.out && d.out !== '직접 뺌' && !base.has(d.out) && !next.some((x) => x.replace(/\s/g, '') === d.out)) delete d.out; });
      const n = runMatch(); store.save(); dlg.close(); render(); toast(`저장했습니다. ${told(n)}.`);
    }));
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
  const TOP = { home: ['본인부담금', `<button type="button" class="btn" id="cp-paper">인쇄</button><button type="button" class="btn" id="cp-filled">엑셀로 받기</button><button type="button" class="btn" id="cp-rc">현금영수증 번호 올리기</button>${BANK}<button type="button" class="btn main" id="cp-new">입금 쓰기</button>`], match: ['입금 맞추기', `<button type="button" class="btn" id="cp-blank">빈 양식 받기</button><button type="button" class="btn" id="cp-skip">제외할 입금</button><button type="button" class="btn" id="cp-auto">저절로 맞추기</button>${BANK}<button type="button" class="btn main" id="cp-new">입금 쓰기</button>`], unpaid: ['미납 관리', '<button type="button" class="btn" id="cp-print">인쇄</button>'], calc: ['본인부담금 계산', ''] };
  let first = Q.get('pay') || '';
  start(() => {
    const ym = LTC.ui.ym;
    app.innerHTML = `${bar(...TOP[VIEW])}${FILE}${{ home: homeView, match: () => matchView(), unpaid: unpaidView, calc: calcView }[VIEW](ym)}${K.DIALOG}`;
    if (first) { const id = first; first = ''; setTimeout(() => openPay(id), 0); }
  });

  /* 입금 쓰기: 수급자와 맞출 달을 고르고, 이미 쓴 입금도 여기서 고친다 */
  function openPay(cid, at, pid, typed) {
    const ym = at || LTC.ui.ym, b = boxOf(ym), r = rowsOf(ym).find((x) => x.id === cid), old = pid && b.pays.find((p) => p.id === pid), c = store.data.clients.find((x) => x.id === cid) || (r || {}).client, v = typed || {};
    const owed = c ? L.unpaid(store.data, '9999-12').filter((x) => x.id === cid).flatMap((x) => x.months) : [], months = Array.from(new Set([ym, LTC.ui.ym].concat(owed.map((m) => m.ym)))).sort().reverse(), val = (k, d) => esc(v[k] !== undefined ? v[k] : old ? old[k] || '' : d);
    const list = rowsOf(ym).filter((x) => x.due > 0 || x.paid > 0), pays = (r ? r.pays : b.pays.filter((p) => p.clientId === cid)).filter((p) => p.id !== pid);
    K.win(`${c ? `${c.name} ` : ''}입금 ${old ? '고치기' : '쓰기'}`, `<div class="grid"><label class="f"><span>수급자 <b class="req">*</b></span>${select([['', '수급자 고르기']].concat((c && !list.some((x) => x.id === cid) ? [{ id: cid, client: c, left: 0 }] : []).concat(list).map((x) => [x.id, `${x.client.name}${x.left ? ` (남은 돈 ${won(x.left)})` : ''}`])), cid || '', { name: 'cid', disabled: old ? '' : null })}</label><label class="f"><span>급여 월 <b class="req">*</b></span>${select(months.map((m) => [m, monthLabel(m)]), ym, { name: 'ym', disabled: old ? '' : null })}</label></div>
      ${r ? `<dl class="cp-sum"><div><dt>본인부담금</dt><dd>${won(r.self)}</dd></div>${r.fromPay ? `<div><dt>급여에서 공제</dt><dd>${won(r.fromPay)}</dd></div>` : ''}<div><dt>받은 돈</dt><dd>${won(r.paid)}</dd></div><div class="${r.left ? late(ym) ? 'over' : 'todo' : 'ok'}"><dt>남은 돈</dt><dd>${won(r.left)}</dd></div></dl>` : ''}
      ${!old && owed.some((m) => m.ym !== ym) ? `<h3>못 받은 달 ${owed.length}달, ${won(LTC.sum(owed, (m) => m.left))}</h3><div class="chips cp-owe">${owed.map((m) => `<button type="button" class="btn" data-owe="${m.ym}" aria-pressed="${m.ym === ym}">${m.ym.slice(2, 4)}년 ${Number(m.ym.slice(5))}월 <small>${won(m.left)}</small></button>`).join('')}</div>` : ''}
      ${pays.length ? `<h3>받은 기록</h3><table class="flowlog" data-sort-keep><thead><tr><th scope="col">입금일</th><th scope="col">입금한 분</th><th scope="col">금액</th><th scope="col">방법</th><th scope="col">고치기</th></tr></thead><tbody>${pays.map((p) => `<tr><td class="nw">${esc(p.date)}</td><td>${esc(p.name || '')}</td><td class="r">${won(p.amount)}</td><td>${esc(L.howOf(p) || '–')}</td><td><button type="button" class="link" data-edit="${p.id}">고치기</button></td></tr>`).join('')}</tbody></table><h3>새 입금</h3>` : old ? '' : '<h3>입금</h3>'}
      <div class="grid"><label class="f"><span>입금일 <b class="req">*</b></span><input type="date" name="date" max="2099-12-31" value="${val('date', K.today())}"></label><label class="f"><span>금액 <b class="req">*</b></span><input type="text" inputmode="numeric" name="amount" value="${val('amount', (r && r.left) || '')}"></label><label class="f"><span>입금한 분 <b class="req">*</b></span><input type="text" name="name" value="${val('name', c ? c.guardian || c.name : '')}"></label><label class="f">현금영수증 번호<input type="text" inputmode="numeric" maxlength="9" name="rc" placeholder="승인번호 9자리" value="${esc(v.rc !== undefined ? v.rc : (r || {}).receipt || '')}"></label></div>
      <h3>방법 <span class="req">*</span></h3>${K.radios('how', L.HOWS.map((h) => [h, h]), v.how || (old ? L.howOf(old) : L.HOWS[0]), '방법')}
      ${K.flow(`${K.go('billing?v=diff', '일정·청구 비교')}${K.go('claims', '청구자료 올리기')}`, `${K.go('ledger', '대장 조회')}${K.go('ledger?v=tax', '의료비공제·납부확인')}`)}`, `${old ? `<button type="button" class="btn danger" id="cp-del">지우기</button>${old.src === 'bank' ? '<button type="button" class="btn" id="cp-undo">맞춤 풀기</button>' : ''}` : ''}${K.SAVE}`, (form, g, dlg) => {
      const now = () => ({ date: g('date').value, how: g('how').value }), money = () => C.money(g('amount').value);
      form.addEventListener('change', (e) => { if (e.target.name === 'cid' || e.target.name === 'ym') openPay(g('cid').value, g('ym').value, '', now()); });
      form.addEventListener('click', async (e) => {
        if (e.target.dataset.edit) openPay(cid, ym, e.target.dataset.edit); const w = e.target.closest('[data-owe]'); if (w && w.dataset.owe !== ym) openPay(cid, w.dataset.owe, '', now());
        if (e.target.id === 'cp-undo') {   // 잘못 맞춘 은행 입금을 ‘맞출 것’으로 되돌린다. 여러 달로 나눈 입금은 한 건으로 다시 모은다
          const same = (p) => p.id === old.id || (old.dep && old.sum && p.dep === old.dep), back = { id: old.dep || old.id, date: old.date, amount: old.sum || old.amount, name: old.name, hold: true }; if (old.memo) back.memo = old.memo;
          Object.values(store.data.months).forEach((m) => { if (m.copay && m.copay.pays) m.copay.pays = m.copay.pays.filter((p) => !same(p)); }); adopt().push(back); store.save(); dlg.close(); render(); toast('맞춤을 풀었습니다. ‘입금 맞추기’에서 다시 고르세요.');
        }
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

  /* 입금 하나를 수급자와 급여 월에 맞춘다. 금액이 같은 분은 참고로만 보여 주고 미리 고르지 않는다 */
  function openPend(id) {
    const d = waiting().find((x) => x.id === id); if (!d) return;
    const book = L.monthsWith(store.data).map((ym) => [ym, rowsOf(ym)]), rowAt = (cid, ym) => ((book.find((b) => b[0] === ym) || [])[1] || []).find((x) => x.id === cid), at = d.date.slice(0, 7), owed = book.flatMap(([ym, l]) => l.filter((r) => r.left > 0).map((r) => ({ id: r.id, name: r.client.name, ym, left: r.left }))).filter((x) => x.ym <= at || x.id === d.clientId).sort((x, y) => (y.id === d.clientId) - (x.id === d.clientId) || (y.left === d.amount) - (x.left === d.amount) || y.ym.localeCompare(x.ym) || K.byName(x, y)), eq = owed.filter((x) => x.left === d.amount), twin = waiting().filter((x) => x.id !== id && !x.clientId && x.name === d.name && x.name), months = book.map((b) => b[0]).reverse();
    const prev = months.find((m) => m < at) || '', prevOf = (cid) => { const m = C.monthIn(d) || prev; return !cid || rowAt(cid, m) ? m : ''; }, pick = d.clientId ? { id: d.clientId, ym: prevOf(d.clientId) } : null; // 그달에 청구한 것이 없으면 비워 두고 아래에서 고르게 한다
    K.win('입금 맞추기', `<dl class="cp-sum"><div><dt>입금일</dt><dd>${esc(d.date)}</dd></div><div><dt>입금한 분</dt><dd>${esc(d.name || '–')}</dd></div><div class="todo"><dt>금액</dt><dd>${won(d.amount)}</dd></div></dl>${d.memo ? `<p class="hint">은행에 적힌 것: ${esc(d.memo)}</p>` : ''}
      ${eq.length ? `<h3>남은 돈이 ${won(d.amount)}인 분</h3><div class="chips">${eq.slice(0, 12).map((x) => `<button type="button" class="btn" data-pick="${x.id}|${x.ym}">${esc(x.name)}, ${x.ym.slice(2, 4)}년 ${mm(x.ym)}</button>`).join('')}</div>` : ''}
      <div class="grid"><label class="f"><span>수급자 <b class="req">*</b></span>${select([['', '수급자 고르기']].concat(store.data.clients.slice().sort(K.byName).map((c) => [c.id, `${c.name}${c.guardian ? ` (보호자 ${c.guardian})` : ''}`])), pick ? pick.id : '', { name: 'cid' })}</label><label class="f"><span>급여 월</span>${select([['', '청구자료 없는 달']].concat(months.map((m) => [m, monthLabel(m)])), pick ? pick.ym : prev, { name: 'ym' })}</label></div><p class="hint" id="cp-left"></p><div id="cp-months"></div>
      ${twin.length ? `<label class="check"><input type="checkbox" name="twin" checked> ‘${esc(d.name)}’ 이름으로 들어온 다른 입금 ${twin.length}건도 이 수급자에게 맞추기</label>` : ''}
      ${K.flow('<span>은행 입금내역</span>', K.go('copay', '청구·입금 현황') + K.go('ledger', '대장 조회'))}`, `<button type="button" class="btn danger" id="cp-kill1">지우기</button><button type="button" class="btn" id="cp-no">${d.out ? '제외 풀기' : '본인부담금 아님'}</button>${K.SAVE}`, (form, g, dlg) => {
      let picks = g('ym').value ? [g('ym').value] : [], auto = true, paidToo = false;
      const nm = (m) => `${m.slice(2, 4)}년 ${Number(m.slice(5))}월`, plan = () => C.split(d.amount, picks.map((m) => ({ ym: m, left: (rowAt(g('cid').value, m) || {}).left || 0 })));
      /* 그분의 달마다 청구한 돈과 받은 돈. 처음에는 못 받은 달만 보이고, 줄을 누르면 그 달로 정한다 */
      const table = () => {
        const cid = g('cid').value, out = form.querySelector('#cp-months'); if (!cid) { out.innerHTML = ''; return; }
        const rs = book.map(([ym]) => rowAt(cid, ym)).filter((r) => r && (r.due > 0 || r.paid > 0)), un = rs.filter((r) => r.left > 0), list = paidToo ? rs : un, was = (out.querySelector('.scroll') || {}).scrollTop;
        out.innerHTML = `<h3>${un.length ? `못 받은 달 ${un.length}달, ${won(LTC.sum(un, (r) => r.left))}` : rs.length ? '못 받은 달이 없습니다' : '이분의 청구자료가 없습니다'}${rs.length > un.length ? ` <button type="button" class="btn small" id="cp-all-m">${paidToo ? '못 받은 달만 보기' : `다 받은 ${rs.length - un.length}달도 보기`}</button>` : ''}</h3>
          ${list.length ? `<div class="scroll cp-ms"><table data-sort-keep><thead><tr><th scope="col">고르기</th><th scope="col">급여 월</th><th scope="col" class="pc">본인부담금</th><th scope="col" class="pc">받은 돈</th><th scope="col">남은 돈</th><th scope="col">상태</th></tr></thead><tbody>${list.map((r) => `<tr data-m="${r.ym}"${picks.includes(r.ym) ? ' class="on"' : ''}><td><input type="checkbox" data-mck aria-label="${nm(r.ym)}"${picks.includes(r.ym) ? ' checked' : ''}></td><th scope="row" class="nw">${nm(r.ym)}</th><td class="r pc">${won(r.due)}</td><td class="r pc">${r.paid ? won(r.paid) : '–'}</td><td class="r"><b>${r.left ? won(r.left) : '–'}</b></td><td class="nw">${r.left > 0 ? `<span class="cp-st ${late(r.ym) ? 'late' : 'wait'}">${r.paid ? '일부 받음' : late(r.ym) ? '미납' : '입금 전'}</span>${r.left === d.amount ? ' <span class="cp-st eq">금액 같음</span>' : ''}` : `<span class="cp-st fin">${r.paid > r.due ? '더 받음' : '다 받음'}</span>`}</td></tr>`).join('')}</tbody></table></div>` : rs.length ? '' : `<p class="hint"><a href="${link('claims')}">청구자료 올리기</a>에서 그 기간의 청구자료를 올리면 달마다 나옵니다.</p>`}`;
        const sc = out.querySelector('.scroll'), on = out.querySelector('tr.on'); if (sc) sc.scrollTop = was !== undefined ? was : on ? Math.max(0, on.offsetTop - 70) : sc.scrollHeight;
      };
      const tell = () => { if (picks.length > 1) { const l = plan(), need = LTC.sum(picks, (m) => (rowAt(g('cid').value, m) || {}).left || 0); form.querySelector('#cp-left').textContent = `${picks.length}달에 나눠 넣습니다. ${l.map((x) => `${nm(x.ym)} ${won(x.amount)}`).join(', ')}${need > d.amount ? `. 고른 달에서 ${won(need - d.amount)}이 남습니다.` : need < d.amount ? `. 고른 달보다 ${won(d.amount - need)} 더 받았습니다.` : ''}`; table(); return; }
        const r = g('cid').value && g('ym').value && rowAt(g('cid').value, g('ym').value); table(); form.querySelector('#cp-left').textContent = !g('cid').value ? '' : r ? `${mm(g('ym').value)} 본인부담금 ${won(r.self)}, 남은 돈 ${won(r.left)}` : g('ym').value ? `${mm(g('ym').value)}에 청구한 급여가 없습니다.` : '아래에서 급여 월을 누르세요. 고르지 않고 저장하면 수급자만 맞춰 둡니다. 청구자료를 올린 뒤 ‘저절로 맞추기’를 누르면 급여 월까지 맞춥니다.'; };
      const one = (m) => { picks = m ? [m] : []; g('ym').value = m; };
      const toggle = (m) => { if (auto) { auto = false; if (picks.includes(m)) { tell(); return; } picks = []; } picks = picks.includes(m) ? picks.filter((x) => x !== m) : picks.concat(m); picks.sort(); g('ym').value = picks[0] || ''; tell(); };
      tell(); form.addEventListener('change', (e) => { if (e.target.name === 'cid') { auto = true; one(prevOf(g('cid').value)); } else if (e.target.name === 'ym') { auto = true; one(g('ym').value); } else return; tell(); });
      form.addEventListener('click', async (e) => {
        if (e.target.dataset.pick) { const [c, m] = e.target.dataset.pick.split('|'); g('cid').value = c; auto = false; one(m); tell(); }
        const tr = e.target.closest('tr[data-m]'); if (tr) toggle(tr.dataset.m); if (e.target.id === 'cp-all-m') { paidToo = !paidToo; table(); }
        if (e.target.id === 'cp-kill1') { dlg.close(); if (!(await LTC.ui.ask(`${d.date} ${d.name || ''} ${won(d.amount)} 입금을 지울까요? 지운 입금은 되돌릴 수 없습니다. 은행 기록에는 영향이 없습니다.`))) return; store.data.deposits = adopt().filter((x) => x.id !== id); store.save(); render(); toast('입금을 지웠습니다.'); }
        if (e.target.id === 'cp-no') { adopt(); if (d.out) { delete d.out; d.hold = true; } else { d.out = '직접 뺌'; delete d.clientId; delete d.wait; } store.save(); dlg.close(); render(); toast(d.out ? '제외했습니다. ‘할 일’에서 ‘제외’를 고르면 다시 볼 수 있습니다.' : '제외를 풀었습니다.'); }
      });
      form.addEventListener('submit', () => {
        const cid = g('cid').value, ym = g('ym').value; if (!cid) { toast('수급자를 고르세요.'); return; }
        adopt(); delete d.out; delete d.hold;
        if (ym) { const parts = picks.length > 1 ? plan() : [{ ym, amount: d.amount }]; parts.forEach((x) => boxOf(x.ym).pays.push(Object.assign({ id: store.id(), clientId: cid, date: d.date, amount: x.amount, name: d.name, src: 'bank', dep: d.id, by: 'hand' }, parts.length > 1 ? { sum: d.amount } : {}, d.memo ? { memo: d.memo } : {}))); store.data.deposits = store.data.deposits.filter((x) => x.id !== id); } else { d.clientId = cid; d.wait = 'nodata'; }
        let n = null; if (g('twin') && g('twin').checked) { twin.forEach((x) => { x.clientId = cid; delete x.out; delete x.hold; }); n = runMatch(); }
        store.save(); dlg.close(); render(); toast(n ? `입금을 맞췄습니다. 같은 이름 ${twin.length}건도 이 수급자로 정했습니다.` : '입금을 맞췄습니다.');
      });
    });
  }

  /* 은행 입금내역 올리기: 달을 가리지 않고 모두 읽어 맞춘다 */
  async function readBank(file, say = toast) {
    let deps = null; const known = store.data.clients.flatMap((c) => [c.name, c.guardian]).filter(Boolean);
    try { const sheets = await LTC.sheet.readSheets(await file.arrayBuffer()); for (const s of sheets) { deps = C.parseDeposits(s.rows, known); if (deps) break; } } catch (err) { say(err.friendly ? err.message : '파일을 읽지 못했습니다.'); return; }
    if (!deps && LTC.up.other([file], 'client')) return;
    if (!deps) { say('거래일, 입금액, 입금자명(적요·내용) 칸을 찾지 못했습니다. ‘빈 양식 받기’의 양식으로 올려 보세요.'); return; }
    const { add, fix } = C.repair(C.fresh(deps, seenDeps()), seenDeps()), pend = adopt();
    fix.forEach(({ old, dep }) => { // 이름이 빠졌던 입금: 이름을 넣고 다시 맞춘다. 금액만 보고 맞춘 것은 풀고 새로 맞춘다
      const p = pend.find((x) => x === old); if (p) { p.name = dep.name; p.memo = dep.memo; if (p.out !== '직접 뺌') delete p.out; return; }
      const mine = (x) => x === old || (old.dep && x.dep === old.dep);
      if (old.why !== 'amount') { paidAll().forEach((x) => { if (mine(x.p)) { x.p.name = dep.name; x.p.memo = dep.memo; } }); return; }
      Object.values(store.data.months).forEach((m) => { if (m.copay && m.copay.pays) m.copay.pays = m.copay.pays.filter((x) => !mine(x)); });
      pend.push(Object.assign({ id: store.id() }, dep));
    });
    pend.push(...add.map((d) => Object.assign({ id: store.id() }, d)));
    const n = runMatch(); store.save(); render();
    say(`입금 ${deps.length}건을 읽었습니다. ${told(n)}.${fix.length ? ` 이름이 빠져 있던 ${fix.length}건은 이름을 채웠습니다.` : ''}${deps.length - add.length - fix.length ? ` 이미 올린 ${deps.length - add.length - fix.length}건은 건너뛰었습니다.` : ''}`);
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
    if (!found && LTC.up.other([file], 'client')) return;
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
  let mode = Q.get('up') === 'rc' ? 'rc' : 'bank';
  const pickFile = (m) => { mode = m; const el = document.getElementById('cp-file'); el.value = ''; el.click(); };
  K.clicks({ bill: (id) => openPaper('bill', id), pay: (v) => openPay(...v.split('|')), pend: openPend, due: (v) => { const [cid, id] = v.split('|'); LTC.notesUI.open('client', cid, 'due', id); }, stat: (v) => { f.state = f.state === v ? '' : v; render(); } },
    { 'cp-bank': () => pickFile('bank'), 'cp-rc': () => pickFile('rc'), 'cp-blank': () => sheetOut(false), 'cp-skip': openSkip, 'cp-kill': killChecked, 'cp-auto': () => { const n = runMatch(); store.save(); render(); toast(`${told(n)}.`); }, 'cp-filled': () => sheetOut(true), 'cp-new': () => openPay(''), 'cp-paper': () => openPaper('bill', ''), 'cp-print': () => LTC.print.table({ title: '미납 현황', left: `${K.today().replace(/-/g, '.')} 기준` }) });
  app.addEventListener('change', (e) => {
    const t = e.target;
    if (t.id === 'cp-all' || t.dataset.ck) {   // 줄마다, 또는 보이는 것 모두 고르기
      if (t.id === 'cp-all') { checked.clear(); if (t.checked) shown.forEach((k) => checked.add(k)); app.querySelectorAll('[data-ck]').forEach((x) => { x.checked = t.checked; }); } else if (t.checked) checked.add(t.dataset.ck); else checked.delete(t.dataset.ck);
      const all = document.getElementById('cp-all'), b = document.getElementById('cp-kill'); all.checked = !!shown.length && checked.size === shown.length; all.indeterminate = checked.size > 0 && checked.size < shown.length;
      b.disabled = !checked.size; b.textContent = `선택 삭제${checked.size ? ` ${checked.size}건` : ''}`;
    }
    if (t.id === 'cp-file' && t.files.length) {   // 여러 파일을 차례로 읽고 결과를 모아 알린다
      const files = Array.from(t.files), msgs = [];
      (async () => { for (const x of files) await (mode === 'bank' ? readBank : readReceipts)(x, (m) => msgs.push(files.length > 1 ? `[${x.name}] ${m}` : m)); toast(msgs.join(' ')); })();
    }
  });
  const calcIn = (e) => { const n = e.target.name || ''; if (n.startsWith('c-') && !e.target.closest('dialog')) { calc[n.slice(2)] = e.target.value; render(); } };
  app.addEventListener('input', (e) => { if (e.target.type === 'number') calcIn(e); }); app.addEventListener('change', (e) => { if (e.target.type !== 'number') calcIn(e); });
})();
