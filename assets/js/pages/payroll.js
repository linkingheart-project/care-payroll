/* 급여대장 */
(() => {
  const LTC = window.LTC, { store, fmt, sum, JOBS } = LTC;
  const { app, bar, select, esc, monthLabel, start, render, renderRail, csv, toast, empty, notices, warningsHtml, link } = LTC.ui;

  // 지급 항목을 대장의 아홉 칸으로 묶는다
  const PREMIUM = ['ot', 'night', 'hol', 'hol8', 'holprem', 'paidhol'];
  const groupOf = (l) => {
    if (l.key.startsWith('base') || l.key === 'absent' || l.key.startsWith('visit-')) return 'base';
    if (l.key === 'juhyu') return 'juhyu';
    if (l.key === 'annual-in' || l.key === 'annual') return 'annual';
    if (l.key === 'meal' || l.key === 'car') return 'nontax';
    if (l.key === 'eisup') return 'eisup';
    if (PREMIUM.includes(l.key)) return 'premium';
    if (l.key === 'longevity') return 'longevity';
    if (l.key === 'severe') return 'severe';
    return 'extra';
  };
  const pick = (g) => (p) => sum(p.lines.filter((l) => groupOf(l) === g), (l) => l.amount);
  const COLS = [
    ['기본급(시급)', pick('base')],
    ['주휴수당', pick('juhyu')],
    ['연차수당', pick('annual')],
    ['식대·차량', pick('nontax')],
    ['기타수당', pick('extra')],
    ['고용지원금', pick('eisup')],
    ['가산', pick('premium')],
    ['장기근속', pick('longevity')],
    ['중증', pick('severe')],
    ['지급총액', (p) => p.gross, 'sumcol'],
    ['국민연금', (p) => p.worker.np, 'edge'],
    ['건강보험', (p) => p.worker.hi],
    ['장기요양', (p) => p.worker.ltc],
    ['고용보험', (p) => p.worker.ei],
    ['소득세', (p) => p.tax],
    ['지방소득세', (p) => p.localTax],
    ['기타 공제', (p) => p.others],
    ['실수령액', (p) => p.net, 'sumcol'],
    ['사업주 보험료', (p) => p.employer.total, 'edge'],
    ['퇴직 적립', (p) => p.severance],
    ['총인건비', (p) => p.laborCost, 'sumcol'],
  ];
  const job = (s) => (JOBS.find((j) => j.id === s.job) || JOBS[0]).label;
  const inLedger = (p) => p.gross || p.deducted || p.workedHours > 0;
  const hours = (n, d) => Math.round(n * d) / d;

  // 항목을 누르면 그 항목으로 줄을 세운다. 처음에는 직원 이름 가나다순
  let sort = { by: 'name', dir: 1 }, svc = '';
  // 이달에 한 서비스. 방문이 없는 직원은 담당 급여 유형으로 본다
  const SVC = Object.keys(LTC.SERVICES);
  const servicesOf = (p) => { const did = SVC.filter((k) => (p.serviceHours || {})[k] > 0); return did.length ? did : [p.staff.unit].filter((k) => LTC.SERVICES[k]); };
  const serviceText = (p) => servicesOf(p).map((k) => LTC.SERVICES[k].label).join(', ');
  const serviceRank = (p) => servicesOf(p).map((k) => String.fromCharCode(97 + SVC.indexOf(k))).join('') || 'zz';
  const valueOf = (by) => (by === 'name' ? (p) => p.staff.name : by === 'hours' ? (p) => p.workedHours : by === 'svc' ? serviceRank : COLS[Number(by)][1]);
  const sorted = (list) => {
    const f = valueOf(sort.by), name = (a, b) => a.staff.name.localeCompare(b.staff.name, 'ko');
    if (sort.by === 'svc') return list.slice().sort((a, b) => serviceRank(a).localeCompare(serviceRank(b)) * sort.dir || name(a, b));
    return list.slice().sort((a, b) => (sort.by === 'name' ? name(a, b) : f(a) - f(b)) * sort.dir || name(a, b));
  };
  const head = (by, label, cls) => {
    const on = sort.by === String(by);
    return `<th scope="col" class="${cls}"${on ? ` aria-sort="${sort.dir > 0 ? 'ascending' : 'descending'}"` : ''}><button type="button" class="sort" data-sort="${by}" data-key="sort-${by}" title="${label} 순서로 정렬">${label}<span aria-hidden="true">${on ? (sort.dir > 0 ? '▲' : '▼') : ''}</span></button></th>`;
  };

  /* 화면용 급여대장. 옆으로 밀지 않도록 한 직원을 두 줄로 나눈다: 윗줄 지급, 아랫줄 공제와 기관 부담 */
  const PAYN = 10;
  const c2 = (v, cls, wide) => `<td class="r${cls ? ' ' + cls : ''}${v ? '' : ' zero'}"${wide ? ' colspan="2"' : ''}>${fmt(v)}</td>`;
  function ledger2(m, list, title) {
    const span = (th) => th.replace('<th ', '<th rowspan="2" '), wide = (th) => th.replace('<th ', '<th colspan="2" ');
    const top = COLS.slice(0, PAYN), low = COLS.slice(PAYN);
    return `<div class="scroll no-print" tabindex="0" role="region" aria-label="${title}"><table class="ledger2" data-nosort>
      <thead><tr class="a">${span(head('name', '직원', 'who'))}${span(head('svc', '서비스', ''))}${span(head('hours', '근무<br>시간', ''))}${top.map(([l, , c], i) => (i === PAYN - 1 ? wide(head(i, l, c || '')) : head(i, l, c || ''))).join('')}</tr>
        <tr class="b">${low.map(([l, , c], i) => head(PAYN + i, l, c || '')).join('')}</tr></thead>
      ${list.map((p) => `<tbody><tr class="a" data-name="${esc(p.staff.name)}"><th scope="row" rowspan="2" class="who"><a href="${link('payslip')}?id=${encodeURIComponent(p.staff.id)}" data-slip="${p.staff.id}">${esc(p.staff.name)}</a><span class="sub${p.noPay ? ' neg' : ''}">${p.noPay ? '급여계약 없음' : job(p.staff)}${p.fixes ? ', 직접 고침' : ''}</span>${paMark(p.staff.id, m.ym)}${shut(m) ? '' : `<button type="button" class="link" data-fix-open="${p.staff.id}" aria-label="${esc(p.staff.name)} 급여 수정">수정</button>`}</th><td rowspan="2" class="c svc">${esc(serviceText(p)) || '–'}</td><td rowspan="2" class="r">${fmt(hours(p.workedHours, 10))}</td>${top.map(([, f, c], i) => c2(f(p), c, i === PAYN - 1)).join('')}</tr>
        <tr class="b" data-name="${esc(p.staff.name)}">${low.map(([, f, c]) => c2(f(p), c)).join('')}</tr></tbody>`).join('')}
      <tfoot><tr class="a"><th scope="row" rowspan="2" class="who">합계 ${list.length}명</th><td rowspan="2"></td><td rowspan="2" class="r">${fmt(hours(sum(list, (p) => p.workedHours), 10))}</td>${top.map(([, f, c], i) => c2(sum(list, f), c, i === PAYN - 1)).join('')}</tr>
        <tr class="b">${low.map(([, f, c]) => c2(sum(list, f), c)).join('')}</tr></tfoot></table></div>
      <p class="hint no-print legend2"><span class="la"></span>윗줄은 지급 항목 <span class="lb"></span>아랫줄은 공제와 기관 부담</p>`;
  }

  /* 한눈에 보기: 묶은 항목으로 한 직원 한 줄. 항목별 보기는 위의 두 줄 표 그대로 */
  const K = LTC.kit, f = { q: '', view: 'sum', job: '', form: '' }, { box, find, hit, line } = K.filters(f);
  let openBank = /[?&]bank=1\b/.test(location.search);
  const VIEWS = [['sum', '한눈에'], ['item', '항목별']];
  /* 지난 급여 점검에서 계산으로 정해진 것을 이름 옆에 표시한다. 마감했거나 지난 달만 */
  let pa = {};
  const paRead = (m) => { pa = {}; if (LTC.payaudit && (m.month.closed || m.ym < K.today().slice(0, 7))) LTC.payaudit.settle(LTC.payaudit.month(store.data, m.ym), store.data.staff).filter((x) => x.sure && !x.done).forEach((x) => { const o = pa[x.id] = pa[x.id] || {}; o[x.dir] = (o[x.dir] || 0) + x.diff; }); };
  const paMark = (id, ym) => [['under', '미지급'], ['over', '과지급']].filter(([d]) => (pa[id] || {})[d]).map(([d, l]) => ` <a class="pa-w ${d} no-print" href="${link(`pays?v=audit&id=${encodeURIComponent(id)}&ym=${ym}`)}">${l} ${LTC.ui.won(pa[id][d])}</a>`).join('');

  const shut = (m) => m.month.closed || m.ledger;
  function sumView(m, list) {
    const rows = LTC.payview.payRows(Object.assign({}, m, { pays: list })), n = (v) => (v ? fmt(v) : '0'), t = (k) => fmt(sum(rows, (r) => r[k])), KEYS = ['base', 'rest', 'extra', 'gross', 'ins', 'tax', 'others', 'deducted', 'net'];
    return K.table(['직원', '직종', '근무시간', '기본급', '주휴·연차', '기타 수당', '지급 합계', '4대보험', '세금', '기타 공제', '공제 합계', '실수령액'].concat(shut(m) ? [] : ['금액']), rows.map((r) => `<tr><th scope="row"><a href="${link('payslip')}?id=${encodeURIComponent(r.id)}" data-slip="${r.id}">${esc(r.name)}</a>${paMark(r.id, m.ym)}</th><td>${r.noPay ? '<span class="neg">급여계약 없음</span>' : esc(r.job)}</td><td>${fmt(r.hours)}</td>${KEYS.map((k) => `<td class="r">${k === 'gross' || k === 'net' ? `<b>${n(r[k])}</b>` : n(r[k])}</td>`).join('')}${shut(m) ? '' : `<td><button type="button" class="link" data-fix-open="${r.id}">수정</button>${r.p.fixes ? '<small class="mut"> 고침</small>' : ''}</td>`}</tr>`),
      { cls: 'pvl', foot: `<tr><th scope="row" colspan="2">합계 ${rows.length}명</th><td>${t('hours')}</td>${KEYS.map((k) => `<td class="r">${t(k)}</td>`).join('')}${shut(m) ? '' : '<td></td>'}</tr>`, hint: `이름을 누르면 임금명세서가 열립니다. 기타 공제는 가족요양 본인부담금과 가불금 등입니다.${shut(m) ? '' : ' 마감하면 그때의 시급과 요율로 고정됩니다.'}` });
  }

  start(() => {
    const m = LTC.ui.month(); paRead(m);
    const title = monthLabel(m.ym) + ' 급여대장';
    const cell = (v, cls) => `<td class="r ${cls || ''}">${v ? fmt(v) : '<span style="color:var(--soft)">0</span>'}</td>`;
    // 이달 일하지 않은 직원은 표에서 뺀다. 아직 아무도 없으면 모두 보여 준다
    const paid = m.pays.filter(inLedger);
    const all = paid.length ? paid : m.pays;
    const kinds = SVC.filter((k) => all.some((p) => servicesOf(p).includes(k)));
    if (svc && !kinds.includes(svc)) svc = '';
    const inJob = (p) => (!f.job || job(p.staff) === f.job) && (!f.form || LTC.payview.formOf(p.staff) === f.form) && hit(p.staff.name), list = sorted((svc ? all.filter((p) => servicesOf(p).includes(svc)) : all).filter(inJob));
    const checks = m.warnings.filter((x) => x.staffId);
    app.innerHTML = `
      ${bar('급여대장', m.pays.length ? `
        <button type="button" class="btn" id="csv">엑셀용 파일 받기</button>${m.ledger ? '' : '<button type="button" class="btn" id="bank">이체 파일 받기</button>'}<button type="button" class="btn" id="print">인쇄</button>
        <a class="btn" href="${link('payslip')}">명세서 모두 보기</a>
        ${m.ledger ? '' : m.month.closed ? '<button type="button" class="btn" id="open">마감 풀기</button>' : '<button type="button" class="btn main" id="close">급여 마감</button>'}` : '')}${notices(m)}${!m.ledger && LTC.arch && LTC.arch.at('wage', m.ym) ? `<p class="notice no-print">${monthLabel(m.ym)}은 예전 시스템에서 옮겨 온 급여대장이 있습니다. <a class="btn small" href="${link('pays?v=old')}">그때 급여대장 보기</a></p>` : ''}
      <p class="lead only-print"><strong>${title}. </strong>${m.ctx.org.name ? esc(m.ctx.org.name) + ', ' : ''}지급일 ${esc(m.ctx.org.payday || '미정')}, 단위 원</p>
      ${m.pays.length ? line(`${find('직원')}${box('view', '보기', VIEWS)}${box('job', '직종', [['', '전체']].concat(Array.from(new Set(all.map((p) => job(p.staff)))).map((j) => [j, j])))}${box('form', '급여 형태', [['', '전체'], ['시급', '시급'], ['월급', '월급']])}${kinds.length > 1 ? `<label class="fsel${svc ? ' on' : ''}"><span>서비스</span>${select([['', '전체']].concat(kinds.map((k) => [k, LTC.SERVICES[k].label])), svc, { id: 'svc', name: 'svc' })}</label>` : ''}${checks.length ? `<button type="button" class="btn small${checks.some((x) => x.level === 'error') ? ' warn' : ''}" id="led-todo">마감 전 확인할 것 ${LTC.ui.groupWarnings(checks).length}건</button>` : ''}`, `${list.length}명, 단위 원`) : ''}
      ${m.pays.length ? `${f.view === 'sum' ? sumView(m, list) : ledger2(m, list, title)}<div class="scroll wide print-ledger"><table class="ledger">
        <thead><tr class="grp"><td class="stick"></td><td></td><td></td><th colspan="10" scope="colgroup">지급</th><th colspan="8" scope="colgroup" class="edge">공제와 실수령</th><th colspan="3" scope="colgroup" class="edge">기관 부담</th></tr>
        <tr>${head('name', '직원', 'stick')}${head('svc', '서비스', '')}${head('hours', '근무시간', '')}${COLS.map(([l, , c], i) => head(i, l, c || '')).join('')}</tr></thead>
        <tbody>${list.map((p) => `<tr data-name="${esc(p.staff.name)}"><th scope="row" class="stick"><a href="${link('payslip')}?id=${encodeURIComponent(p.staff.id)}">${esc(p.staff.name)}</a><span class="sub${p.noPay ? ' neg' : ''}">${p.noPay ? '급여계약 없음' : job(p.staff)}${p.fixes ? ', 직접 고침' : ''}</span>${shut(m) ? '' : `<button type="button" class="link no-print" data-fix-open="${p.staff.id}" aria-label="${esc(p.staff.name)} 급여 수정">수정</button>`}</th><td class="c nw">${esc(serviceText(p)) || '–'}</td><td class="r">${fmt(hours(p.workedHours, 10))}</td>${COLS.map(([, f, c]) => cell(f(p), c)).join('')}</tr>`).join('')}</tbody>
        <tfoot><tr><th scope="row" class="stick">합계 ${list.length}명</th><td></td><td class="r">${fmt(hours(sum(list, (p) => p.workedHours), 10))}</td>${COLS.map(([, f, c]) => `<td class="r ${c || ''}">${fmt(sum(list, f))}</td>`).join('')}</tr></tfoot>
      </table></div>
      ` : m.ledger ? '' : empty('이달에 재직 중인 직원이 없습니다.', `<a class="btn main" href="${link('staff')}">직원 등록하기</a>`)}${K.DIALOG}`;
    if (openBank && m.pays.length) { openBank = false; setTimeout(() => app.querySelector('#bank').click(), 0); }
  });

  app.addEventListener('change', (e) => { if (e.target.id === 'svc') { svc = e.target.value; render(); } });
  app.addEventListener('click', (e) => { const b = e.target.closest('[data-svc]'); if (b) { svc = b.dataset.svc; render(); } });
  app.addEventListener('click', async (e) => {
    const m = LTC.ui.month();
    const sorter = e.target.closest('[data-sort]');
    const fixer = e.target.closest('[data-fix-open]');
    if (fixer) { LTC.ui.openFix(fixer.dataset.fixOpen); return; }
    if (sorter) {
      // 같은 항목을 다시 누르면 거꾸로. 금액은 큰 것부터, 이름은 가나다순부터
      const by = sorter.dataset.sort;
      sort = sort.by !== by ? { by, dir: 1 } : sort.dir > 0 ? { by, dir: -1 } : { by: 'name', dir: 1 }; // 오름차순 → 내림차순 → 처음 순서
      render();
      return;
    }
    if (e.target.id === 'led-todo') { K.win(`${monthLabel(m.ym)} 마감 전 확인할 것`, warningsHtml(m.warnings.filter((x) => x.staffId))); return; }
    if (e.target.id === 'print') window.print();
    if (e.target.id === 'csv') {
      const rows = [['이름', '직종', '서비스', '근무시간'].concat(COLS.map((c) => c[0]))];
      const out = sorted(m.pays.filter(inLedger).filter((p) => !svc || servicesOf(p).includes(svc)));
      out.forEach((p) => rows.push([p.staff.name, job(p.staff), serviceText(p), hours(p.workedHours, 100)].concat(COLS.map((c) => c[1](p)))));
      rows.push(['합계', '', '', hours(sum(out, (p) => p.workedHours), 100)].concat(COLS.map((c) => sum(out, c[1]))));
      csv(`급여대장_${m.ym}.csv`, rows);
    }
    const slipLink = e.target.closest('[data-slip]');
    if (slipLink && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); LTC.openSlip(slipLink.dataset.slip); return; }
    if (e.target.closest('#bankdlg [data-close]')) { app.querySelector('#bankdlg').close(); return; }
    if (e.target.id === 'bank') {
      // 이체 현황: 누구에게 얼마를 보내는지, 계좌가 빠진 직원이 있는지 먼저 보여 준다
      const paid = sorted(m.pays.filter((p) => p.net > 0).filter((p) => !svc || servicesOf(p).includes(svc)));
      const ok = (p) => LTC.ui.payTo(p.staff).bank && LTC.ui.payTo(p.staff).account, ready = paid.filter(ok), missing = paid.length - ready.length;
      const bankName = (c) => (LTC.BANKS.find((x) => x[0] === c) || [])[1] || '';
      const edit = (sid) => { const u = link('staff'); return `${u}${u.includes('?') ? '&' : '?'}edit=${encodeURIComponent(sid)}`; };
      let dlg = app.querySelector('#bankdlg');
      if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'bankdlg'; dlg.className = 'big'; dlg.setAttribute('aria-labelledby', 'bank-title'); app.appendChild(dlg); }
      dlg.innerHTML = `<div class="sheet"><div class="body"><button type="button" class="link dlg-back" data-close>← 급여대장으로 돌아가기</button>
        <h2 id="bank-title">${monthLabel(m.ym)} 급여 이체파일</h2>
        <p class="hint">은행 대량이체 양식으로 만듭니다. 50명마다 파일 하나로 나누고, 실제 이체는 은행 사이트에서 하세요.${svc ? ` 지금 고른 서비스(${LTC.SERVICES[svc].label}) 직원만 들어갑니다.` : ''}</p>
        ${LTC.ui.kpis([['이체 대상 직원', `${ready.length}명`, `실수령액이 있는 직원 ${paid.length}명`], ['총 이체 예정액', LTC.ui.won(sum(ready, (p) => p.net)), '', 'plum'], ['계좌 확인 필요', `${missing}명`, missing ? '은행이나 계좌번호가 없어 파일에서 빠집니다' : '', missing ? 'bad' : '']])}
        ${paid.length ? `<div class="scroll"><table data-sort-keep><thead><tr><th scope="col">성명</th><th scope="col">직종</th><th scope="col">은행</th><th scope="col">계좌번호</th><th scope="col" class="r">이체 금액</th><th scope="col">상태</th></tr></thead>
          <tbody>${paid.map((p) => `<tr${ok(p) ? '' : ' class="bad"'}><th scope="row" class="nw">${esc(p.staff.name)}</th><td class="c nw">${job(p.staff)}</td><td class="c nw">${esc(bankName(LTC.ui.payTo(p.staff).bank)) || '<span class="neg">미입력</span>'}</td><td class="c nw">${esc(LTC.ui.payTo(p.staff).account || '') || '<span class="neg">미입력</span>'}</td><td class="r">${fmt(p.net)}</td>
            <td class="c nw">${ok(p) ? '<span class="pill ok">이체 준비</span>' : `<a class="pill err" href="${edit(p.staff.id)}">계좌 입력</a>`}</td></tr>`).join('')}</tbody></table></div>` : '<p class="hint">이달에 지급할 급여가 없습니다.</p>'}</div>
        <div class="foot"><button type="button" class="btn" data-close>닫기</button><button type="button" class="btn main" id="bank-go"${ready.length ? '' : ' disabled'}>이체파일 내려받기 (${ready.length}명)</button></div></div>`;
      dlg.showModal(); return;
    }
    if (e.target.id === 'bank-go') {
      app.querySelector('#bankdlg').close();
      // 은행 대량이체 양식. 실수령액이 있는 직원을 50명씩 한 파일로 만든다
      const paid = sorted(m.pays.filter((p) => p.net > 0).filter((p) => !svc || servicesOf(p).includes(svc)));
      const ready = paid.filter((p) => LTC.ui.payTo(p.staff).bank && LTC.ui.payTo(p.staff).account), missing = paid.length - ready.length;
      if (!ready.length) { toast(paid.length ? '은행과 계좌번호가 등록된 직원이 없습니다. 직원 화면에서 넣어 주세요.' : '이달에 지급할 급여가 없습니다.'); return; }
      const yymm = m.ym.slice(2, 4) + m.ym.slice(5, 7), org = m.ctx.org.name || '';
      const files = Math.ceil(ready.length / 50);
      for (let i = 0; i < files; i += 1) {
        const rows = [['은행코드/은행명', '입금계좌번호', '이체금액', '입금통장표시내용', '출금통장표시내용', '이체메모']]
          .concat(ready.slice(i * 50, i * 50 + 50).map((p) => [LTC.ui.payTo(p.staff).bank, LTC.ui.payTo(p.staff).account, p.net, org, yymm + p.staff.name.replace(/\s/g, ''), '']));
        const bytes = LTC.xls(rows, [4551, 4266, 3015, 5034, 4380, 3015]);
        setTimeout(() => LTC.ui.download(`급여이체_${yymm}${files > 1 ? `_${i + 1}` : ''}.xls`, bytes, 'application/vnd.ms-excel'), i * 400);
      }
      toast(`${ready.length}명, 파일 ${files}개를 받았습니다.${missing ? ` 은행이나 계좌번호가 없는 ${missing}명은 빠졌습니다.` : ''}`);
    }
    if (e.target.id === 'close') {
      const bad = m.warnings.filter((x) => x.level === 'error').length;
      if (!await LTC.ui.ask(`${monthLabel(m.ym)} 급여를 마감할까요?${bad ? ` 고쳐야 할 항목이 ${bad}건 남아 있습니다.` : ''} 마감하면 실적과 근무시간을 고칠 수 없고, 필요하면 다시 풀 수 있습니다.`)) return;
      store.closeMonth(m.ym); renderRail(); render(); toast('급여를 마감했습니다.');
    }
    if (e.target.id === 'open') {
      if (!await LTC.ui.ask('마감을 풀까요? 지금의 직원 정보와 요율로 다시 계산하므로 금액이 달라질 수 있습니다.')) return;
      store.reopenMonth(m.ym); renderRail(); render(); toast('마감을 풀었습니다.');
    }
  });
})();
