/* 급여명세서: 성명, 지급일, 항목별 금액과 계산 방법, 공제 내역을 적는다 (근로기준법 제48조 제2항) */
(() => {
  const LTC = window.LTC, { fmt, JOBS } = LTC;
  const { app, bar, esc, won, monthLabel, start, render, select, empty, notices, link } = LTC.ui;
  let id = new URLSearchParams(location.search).get('id') || '';

  // '다음 달 10일' 같은 문구를 실제 날짜로 바꾼다
  function payDate(ym, text) {
    const t = /^(다음 달|이번 달)\s*(\d{1,2})일$/.exec((text || '').trim());
    if (!t) return text || '미정';
    const target = t[1] === '다음 달' ? LTC.store.shiftMonth(ym, 1) : ym;
    return `${monthLabel(target)} ${Math.min(Number(t[2]), LTC.lastDay(target))}일`;
  }

  const info = (label, value) => `<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`;

  // 요양과 목욕처럼 계약이 여럿이면 서비스마다 얼마인지 따로 보여 준다
  const how = (x) => (x.by === 'monthly' ? '월급' : x.by === 'visit' ? `${fmt(x.count)}회 × ${won(x.unit)}` : `${fmt(x.hours)}시간 × ${won(x.unit)}`);
  const byService = (p) => (p.services.length < 2 ? '' : `<table class="by"><thead><tr><th scope="col">서비스별 기본급</th><th scope="col">계산 방법</th><th scope="col" class="r">금액</th></tr></thead>
    <tbody>${p.services.map((x) => `<tr><td>${esc(x.label)}</td><td style="color:var(--soft)">${how(x)}</td><td class="r">${fmt(x.amount)}</td></tr>`).join('')}</tbody></table>
    <p class="hint">서비스마다 맺은 계약 금액입니다. 위 지급 항목에는 시급, 주휴·연차수당, 기타수당으로 나눠 적었습니다.</p>`);

  const slip = (p, m) => `<article class="slip">
    <header><h2>${monthLabel(m.ym)} 임금명세서</h2><span>${esc(m.ctx.org.name || '')}${m.month.closed ? '' : ` <button type="button" class="btn small no-print" data-fix-open="${p.staff.id}">금액 고치기</button>`}</span></header>
    <dl class="who">${info('성명', p.staff.name)}${info('직종', (JOBS.find((j) => j.id === p.staff.job) || JOBS[0]).label)}${info('지급일', payDate(m.ym, m.ctx.org.payday))}${info('근무시간', fmt(Math.round(p.workedHours * 10) / 10) + '시간')}${p.staff.join ? info('입사일', p.staff.join) : ''}</dl>
    <p>연장근로 ${fmt(p.specialHours.ot)}시간　야간근로 ${fmt(p.specialHours.night)}시간　휴일근로 ${fmt(p.specialHours.holiday)}시간　(단위 원)</p>
    <div class="cols">
      <table><thead><tr><th scope="col">지급 항목</th><th scope="col">계산 방법</th><th scope="col" class="r">금액</th></tr></thead>
        <tbody>${p.lines.map((l) => `<tr><td>${esc(l.label)}</td><td style="color:var(--soft)">${esc(l.calc || '정액')}${l.nontax && l.key !== 'meal' && l.key !== 'car' ? ' · 비과세' : ''}</td><td class="r">${fmt(l.amount)}</td></tr>`).join('')}</tbody>
        <tfoot><tr><th scope="row" colspan="2">지급총액</th><td class="r">${fmt(p.gross)}</td></tr></tfoot></table>
      <table><thead><tr><th scope="col">공제 항목</th><th scope="col" class="r">금액</th></tr></thead>
        <tbody>${p.deductions.filter((d) => d.amount).map((d) => `<tr><td>${esc(d.label)}</td><td class="r">${fmt(d.amount)}</td></tr>`).join('') || '<tr><td>공제 없음</td><td class="r">0</td></tr>'}</tbody>
        <tfoot><tr><th scope="row">공제총액</th><td class="r">${fmt(p.deducted)}</td></tr></tfoot></table>
    </div>
    <div class="net"><span>실수령액</span><span>${won(p.net)}</span></div>
    <p class="hint" style="margin:12px 0 0">과세 대상 급여 ${won(p.taxable)}${p.nontax ? `, 비과세 ${won(p.nontax)}` : ''}. 통상시급 ${won(p.ordinary)}.</p>
    ${byService(p)}
    ${m.ctx.org.name ? `<p class="slip-seal"><span>${esc(m.ctx.org.name)}</span>${m.ctx.org.stamp ? `<img src="${esc(m.ctx.org.stamp)}" alt="직인">` : ''}</p>` : ''}
  </article>`;

  /* 직원이 휴대전화에서 볼 명세서 자료. 화면의 명세서와 같은 값을 항목별로 담는다. 수급자 이름은 뺀다 */
  function docOf(p, m) {
    const scrub = (t) => m.ctx.clients.reduce((out, c) => (c.name ? out.replaceAll(' (' + c.name + ')', ' (수급자)') : out), String(t || ''));
    const h = (n) => `${fmt(n)}시간`;
    return {
      v: 1, title: `${monthLabel(m.ym)} 임금명세서`, org: m.ctx.org.name || '', stamp: m.ctx.org.stamp || undefined, name: p.staff.name,
      job: (JOBS.find((j) => j.id === p.staff.job) || JOBS[0]).label, payday: payDate(m.ym, m.ctx.org.payday),
      hours: h(Math.round(p.workedHours * 10) / 10), join: p.staff.join || '',
      special: [['연장근로', h(p.specialHours.ot)], ['야간근로', h(p.specialHours.night)], ['휴일근로', h(p.specialHours.holiday)]],
      pay: p.lines.map((l) => [scrub(l.label), scrub(`${l.calc || '정액'}${l.nontax && l.key !== 'meal' && l.key !== 'car' ? ' · 비과세' : ''}`), l.amount]),
      gross: p.gross, ded: p.deductions.filter((d) => d.amount).map((d) => [scrub(d.label), d.amount]), deducted: p.deducted, net: p.net,
      services: p.services.length < 2 ? [] : p.services.map((x) => [scrub(x.label), how(x), x.amount]),
      note: `과세 대상 급여 ${won(p.taxable)}${p.nontax ? `, 비과세 ${won(p.nontax)}` : ''}. 통상시급 ${won(p.ordinary)}. 금액 단위는 원입니다.`,
    };
  }
  LTC.slipPayload = (p, m) => JSON.stringify(docOf(p, m));

  /* ---------- 알림톡 일괄 발송 ---------- */

  const logOf = (ym) => (LTC.store.data.months[ym] || {}).slips || {};
  const BOOK = () => { const ym = LTC.ui.ym; return { get: () => logOf(ym), set: (v) => { LTC.store.data.months[ym].slips = v; } }; };
  const RENDER = () => render();
  /* 접수한 건의 실제 전달 결과를 가져와 적는다. quiet: 화면을 열 때 자동으로 (아직 결과가 안 나온 건만, 실패가 있을 때만 알림) */
  const askedRes = new Set();
  const resOf = (x) => (x && x.res && x.res.g === x.group ? x.res : null); // 다시 보낸 뒤에는 예전 결과를 쓰지 않는다
  function checkResults(quiet) {
    const book = BOOK(), todo = Object.values(book.get()).filter((x) => x.group && !(resOf(x) && resOf(x).s === 'ok') && !(quiet && resOf(x) && !/^(wait|none)$/.test(resOf(x).s))); // 이미 전달된 건은 다시 묻지 않는다
    return LTC.deliveryResults(todo.map((x) => x.group)).then((got) => {
      const next = Object.assign({}, book.get());
      let n = 0, bad = 0, none = 0;
      Object.keys(next).forEach((k) => { const v = got[next[k].group]; if (v) { next[k] = Object.assign({}, next[k], { res: Object.assign(v, { g: next[k].group }) }); n += 1; if (v.s === 'fail') bad += 1; if (v.s === 'none') none += 1; } });
      if (n) { book.set(next); LTC.store.save(); }
      if (n || !quiet) RENDER();
      if (!quiet || bad) LTC.ui.toast(n ? `전달 결과 ${n}건을 가져왔습니다.${bad ? ` 전달 실패 ${bad}건이 있습니다.` : ''}${none ? ` ${none}건은 결과를 확인하지 못했습니다.` : ''}` : (todo.length ? '가져올 전달 결과가 없습니다.' : '새로 확인할 건이 없습니다. 이미 전달된 건은 다시 조회하지 않습니다.'));
    }).catch((err) => { if (quiet) askedRes.clear(); /* 로그인 전이면 다음에 화면을 그릴 때 다시 해 본다 */ else { RENDER(); LTC.ui.toast(err.message || '전달 결과를 가져오지 못했습니다.'); } });
  }

  const when = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  let slipView = 'all'; // 발송 표 골라 보기: all, todo(아직 안 보냄), bad(실패·수정 필요)
  const STATE = { ready: '발송 가능', sent: '접수함', check: '접수 확인 필요', fix: '수정 필요' };
  const editLink = (sid) => { const u = link('staff'); return `${u}${u.includes('?') ? '&' : '?'}edit=${encodeURIComponent(sid)}`; };

  function bulkBox(m, rows) {
    if (!rows.length) return '';
    const n = (k) => rows.filter((r) => r.status === k).length;
    const ready = n('ready'), fix = n('fix'), sent = n('sent'), check = n('check');
    const same = rows.filter((r) => r.status === 'ready' && r.same > 1).length;
    const can = !!m.month.closed && ready > 0;
    const picked = LTC.slipPick(rows, LTC.ui.picked('slip')).length;
    const log = logOf(m.ym);
    // 솔라피에서 가져온 실제 전달 결과
    const head = (r) => { const x = resOf(log[r.id]); return !x ? '<span class="pill gray">접수함</span>' : x.s === 'fail' ? `<strong class="pill err">${esc(LTC.resultLabel(x))}</strong>` : `<span class="pill${x.s === 'ok' ? ' ok' : ''}">접수함 · ${esc(LTC.resultLabel(x))}</span>`; };
    const resS = (r) => (r.status === 'sent' && resOf(log[r.id]) ? resOf(log[r.id]).s : '');
    const isBad = (r) => r.status === 'fix' || r.status === 'check' || resS(r) === 'fail';
    const okN = rows.filter((r) => resS(r) === 'ok').length, badN = rows.filter(isBad).length;
    if (slipView !== 'all' && !rows.some((r) => (slipView === 'bad' ? isBad(r) : r.status === 'ready'))) slipView = 'all';
    const shown = rows.filter((r) => slipView === 'all' || (slipView === 'bad' ? isBad(r) : r.status === 'ready'));
    const chip = (k, label, n) => `<button type="button" class="btn small" data-slipview="${k}" data-key="slipview-${k}" aria-pressed="${slipView === k}">${label} ${n}명</button>`;
    if (!askedRes.has(m.ym) && Object.values(log).some((x) => x.group && !(resOf(x) && !/^(wait|none)$/.test(resOf(x).s)))) { askedRes.add(m.ym); setTimeout(() => checkResults(true), 0); }
    return `<section class="no-print slipbulk" data-list>
      <h2>알림톡 일괄 발송</h2>
      ${LTC.ui.kpis([['발송 대상 직원', `${rows.length}명`], ['접수함', `${sent}명`, '', 'plum'], ['직원에게 전달됨', `${okN}명`, '', 'teal'], ['미발송 · 오류', `${badN}명`, badN ? '수정 필요, 접수 확인 필요, 전달 실패' : '', badN ? 'bad' : '']])}
      <p class="lead">급여가 있는 직원 ${rows.length}명 가운데 <strong>발송 가능 ${ready}명</strong>${fix ? `, <span class="neg">수정 필요 ${fix}명</span>` : ''}${sent ? `, 이미 접수 ${sent}명` : ''}${check ? `, <span class="neg">접수 확인 필요 ${check}명</span>` : ''}.${same ? ` 같은 번호를 쓰는 직원이 ${same}명 있습니다.` : ''}</p>
      ${m.month.closed ? '' : `<p class="notice">급여를 마감한 뒤에 보낼 수 있습니다. <a href="${link('index')}">현황</a>에서 ${monthLabel(m.ym)}을 마감하세요.</p>`}
      <div class="head"><div class="actions">
        <button type="button" class="btn main" id="send-all"${can ? '' : ' disabled'}>전체 직원 일괄 발송 (${ready}명)</button>
        <button type="button" class="btn" id="send-picked"${can && picked ? '' : ' disabled'}>선택 직원 일괄 발송 (${picked}명)</button>
        <button type="button" class="btn" id="slip-result"${sent + check ? '' : ' disabled'}>전달 결과 확인</button>
        ${rows.length > 8 ? LTC.ui.finder('slip') : ''}</div></div>
      <div class="chips">${chip('all', '전체', rows.length)}${chip('todo', '발송 가능', ready)}${chip('bad', '미발송 · 오류', badN)}</div>
      <div class="scroll tall" tabindex="0"><table>
        <thead><tr><th scope="col" class="w0">${LTC.ui.pickAll('slip', rows.filter((r) => r.status === 'ready').map((r) => r.id))}</th><th scope="col">직원명</th><th scope="col">휴대전화</th><th scope="col" class="r">지급총액</th><th scope="col" class="r">실수령액</th><th scope="col">발송 상태</th><th scope="col"><span class="sr">따로 보기</span></th></tr></thead>
        <tbody>${shown.map((r) => `<tr data-name="${esc(r.name)}"><td class="w0">${r.status === 'ready' ? LTC.ui.pickBox('slip', r.id, r.name) : ''}</td>
          <th scope="row" class="nw">${esc(r.name)}</th><td class="nw">${r.phone || '<span class="neg">미등록</span>'}${r.same > 1 ? `<span class="sub">같은 번호 ${r.same}명</span>` : ''}</td>
          <td class="r">${fmt(r.gross)}</td><td class="r">${fmt(r.net)}</td>
          <td>${r.status === 'fix' ? `<strong class="pill err">수정 필요</strong><span class="sub">${esc(r.reason)} · <a href="${editLink(r.id)}">직원 정보 고치기</a></span>`
            : r.status === 'sent' ? `${head(r)}<span class="sub">${when(r.at)}${r.again ? ` · <button type="button" class="link" data-again="${r.id}">다시 보내기<span class="sr"> ${esc(r.name)}</span></button>` : ''}</span>`
            : r.status === 'check' ? `<strong class="pill err">접수 확인 필요</strong><span class="sub">솔라피 발송 내역을 확인하세요${r.at ? ' · ' + when(r.at) : ''}${r.again ? ` · <button type="button" class="link" data-again="${r.id}">다시 보내기<span class="sr"> ${esc(r.name)}</span></button>` : ''}</span>` : `<span class="pill gray">${STATE.ready}</span>`}</td>
          <td class="r"><button type="button" class="link" data-one="${r.id}">명세서 보기<span class="sr"> ${esc(r.name)}</span></button></td></tr>`).join('')}</tbody></table></div>
      <p class="hint">직원은 받은 주소에서 이름과 생년월일 6자리를 넣어 명세서를 봅니다. 이미 접수한 직원은 ‘다시 보내기’로 한 번 더 보낼 수 있고, 그때는 전에 보낸 주소에서도 새 내용이 보입니다. ‘접수함’은 발송 회사가 접수했다는 뜻입니다. 화면을 열면 실제 전달 결과를 자동으로 가져오고, 전달하지 못한 건은 ‘전달 실패’로 바뀝니다. ‘전달 결과 확인’을 누르면 다시 가져와 실제로 전달됐는지, 알림톡으로 갔는지 문자로 갔는지, 실패했다면 까닭이 무엇인지 가져옵니다.</p>
    </section>`;
  }

  /* 직원 한 명의 명세서 글. 화면에 보이는 명세서와 따로, 그 직원의 급여 줄만으로 새로 만든다.
     만든 글의 성명이 그 직원과 다르면 보내지 않는다 */
  function textOf(p, m) {
    const box = document.createElement('div');
    box.className = 'slipmake';
    box.innerHTML = slip(p, m);
    document.body.appendChild(box);
    try {
      const art = box.querySelector('.slip'), dd = art.querySelectorAll('.who dd');
      if (!dd.length || dd[0].textContent !== p.staff.name) throw Error('명세서의 성명이 직원과 다릅니다.');
      if (!/^\d{4}년\s*\d{1,2}월\s*\d{1,2}일$|^\d{4}-\d\d-\d\d$/.test(dd[2].textContent)) throw Error('지급일을 확인하세요.');
      const text = m.ctx.clients.reduce((out, c) => (c.name ? out.replaceAll(' (' + c.name + ')', ' (수급자)') : out), art.innerText);
      if (!text.includes(p.staff.name) || !text.includes(won(p.net))) throw Error('명세서 내용이 직원과 다릅니다.');
      const doc = LTC.slipPayload(p, m), back = JSON.parse(doc);
      if (back.name !== p.staff.name || back.net !== p.net || back.gross !== p.gross) throw Error('명세서 내용이 직원과 다릅니다.');
      return doc;
    } finally { box.remove(); }
  }

  async function openBulk(ids, again) {
    const m = LTC.ui.month(), dlg = document.querySelector('#delivery'), ym = m.ym;
    const all = LTC.slipTargets(m.pays, LTC.store.data.staff, logOf(ym));
    const targets = LTC.slipPick(all, ids, again);
    if (!m.month.closed) return LTC.ui.toast('발송 전 현황에서 해당 월 급여를 마감하세요.');
    if (!targets.length) return LTC.ui.toast('보낼 수 있는 직원이 없습니다.');
    const title = `${monthLabel(ym)} 급여명세서 ${again ? '다시 보내기' : '일괄 발송'}`;
    let running = false, stop = false;
    const leave = (e) => { if (running) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', leave);
    dlg.onclose = () => { window.removeEventListener('beforeunload', leave); dlg.innerHTML = ''; render(); };
    dlg.oncancel = (e) => { if (running) e.preventDefault(); };
    const frame = (body, foot) => { dlg.innerHTML = `<div class="sheet"><div class="body"><h2>${esc(title)}</h2>${body}</div><div class="foot">${foot}</div></div>`; };
    frame('<p role="status">발송 설정을 확인하는 중입니다…</p>', '<button type="button" class="btn" data-close>닫기</button>');
    dlg.onclick = (e) => { if (e.target.dataset.close !== undefined && !running) dlg.close(); };
    dlg.showModal();

    // 1) 서버 로그인·발송 설정 확인, 2) 직원마다 명세서를 따로 만든다
    let jobs;
    try {
      const server = await LTC.cloud.delivery({ action: 'status' });
      if (again && !server.again) throw Error('서버의 발송 기능이 아직 다시 보내기를 지원하지 않습니다.');
      jobs = targets.map((r) => {
        const p = m.pays.find((x) => x.staff.id === r.id);
        return { id: r.id, name: r.name, to: r.to, birth: r.birth, same: r.same, text: textOf(p, m), state: 'wait', note: '' };
      });
    } catch (err) {
      if (dlg.open) frame(`<p class="neg" role="alert">${esc(err.message)}</p><p class="hint">설정·백업에서 서버 로그인과 동기화 상태를 확인하세요.</p>`, '<button type="button" class="btn" data-close>닫기</button>');
      return;
    }
    if (!dlg.open) return;
    const skipped = all.length - jobs.length, same = jobs.filter((j) => j.same > 1).length;
    const cost = (n) => (Math.round(n * LTC.SLIP_COST * 10) / 10).toLocaleString('ko-KR');
    frame(`<dl class="sum"><div><dt>급여가 있는 직원</dt><dd>${all.length}명</dd></div><div><dt>이번에 보낼 직원</dt><dd><strong>${jobs.length}명</strong></dd></div>
        <div><dt>보내지 않는 직원</dt><dd>${skipped}명</dd></div><div><dt>예상 발송 비용</dt><dd>${cost(jobs.length)}원</dd></div></dl>
      <p class="hint">비용은 알림톡 1건 ${LTC.SLIP_COST}원으로 계산했습니다. 문자로 대신 가면 달라집니다.</p>
      ${same ? `<p class="notice">같은 휴대전화 번호를 쓰는 직원이 ${same}명 있습니다. 한 번호로 여러 명세서 주소가 갑니다.</p>` : ''}
      <p class="hint names">${esc(jobs.slice(0, 30).map((j) => j.name).join(', '))}${jobs.length > 30 ? ` 외 ${jobs.length - 30}명` : ''}</p>
      <p>${again ? '이미 접수한 직원에게 한 번 더 보냅니다. 발송 비용이 다시 들고, 전에 보낸 주소에서도 새 내용이 보입니다.' : '이미 접수한 직원은 빼고 보냅니다.'}</p>
      <label class="k"><input type="checkbox" id="bulk-ok"><span>${jobs.length}명에게 실제로 발송하는 것을 확인했습니다.</span></label>`,
      '<button type="button" class="btn" data-close>취소</button><button type="button" class="btn main" id="bulk-go" disabled>실제로 발송</button>');
    dlg.querySelector('#bulk-ok').onchange = (e) => { dlg.querySelector('#bulk-go').disabled = !e.target.checked; };

    const record = (id, state, group) => {
      const month = LTC.store.data.months[ym];
      month.slips = Object.assign({}, month.slips, { [id]: { state, at: new Date().toISOString(), group: group || '' } });
      LTC.store.save();
    };
    const LABEL = { wait: '기다리는 중', ok: '접수 성공', dup: '이미 접수됨', check: '접수 확인 필요', fail: '실패', stop: '보내지 않음' };
    const board = (done) => {
      const c = (k) => jobs.filter((j) => j.state === k).length, fin = jobs.length - c('wait');
      const bad = jobs.filter((j) => ['fail', 'check', 'stop', 'dup'].includes(j.state));
      frame(`<p role="status"><strong>${done ? '발송을 마쳤습니다.' : `보내는 중입니다… ${fin} / ${jobs.length}`}</strong></p>
        <progress max="${jobs.length}" value="${fin}" aria-label="발송 진행">${fin}/${jobs.length}</progress>
        <dl class="sum"><div><dt>접수 성공</dt><dd>${c('ok')}명</dd></div><div><dt>실패</dt><dd>${c('fail')}명</dd></div><div><dt>접수 확인 필요</dt><dd>${c('check') + c('dup')}명</dd></div><div><dt>보내지 않음</dt><dd>${c('stop') + c('wait')}명</dd></div></dl>
        ${bad.length ? `<div class="scroll"><table data-nosort><thead><tr><th scope="col">직원명</th><th scope="col">결과</th><th scope="col">까닭</th></tr></thead><tbody>${bad.map((j) => `<tr><th scope="row" class="nw">${esc(j.name)}</th><td class="nw">${LABEL[j.state]}</td><td>${esc(j.note)}</td></tr>`).join('')}</tbody></table></div>` : ''}
        ${done ? '<p class="hint">‘접수 성공’은 발송 회사가 접수했다는 뜻입니다. 실제 전달 결과는 솔라피 발송 내역에서 확인하세요. ‘접수 확인 필요’는 두 번 보내지 않도록 다시 보내지 않습니다.</p>' : '<p class="hint">끝날 때까지 이 창을 닫거나 다른 화면으로 가지 마세요.</p>'}`,
        done ? `${c('fail') + c('stop') ? `<button type="button" class="btn" id="bulk-retry">실패한 ${c('fail') + c('stop')}명 다시 보내기</button>` : ''}<button type="button" class="btn main" data-close>닫기</button>`
          : '<button type="button" class="btn" id="bulk-stop">그만 보내기</button>');
      const s = dlg.querySelector('#bulk-stop'); if (s) s.onclick = () => { stop = true; s.disabled = true; s.textContent = '멈추는 중…'; };
      const r = dlg.querySelector('#bulk-retry'); if (r) r.onclick = () => run(jobs.filter((j) => j.state === 'fail' || j.state === 'stop'));
    };
    async function run(list) {
      running = true; stop = false;
      list.forEach((j) => { j.state = 'wait'; j.note = ''; });
      board(false);
      for (const j of list) {
        if (stop) { j.state = 'stop'; j.note = '중간에 멈췄습니다'; continue; }
        const cur = LTC.store.data.staff.find((s) => s.id === j.id), month = LTC.store.data.months[ym] || {};
        // 보내기 바로 전에 다시 확인: 같은 달, 마감 그대로, 직원 이름·번호·생년월일 그대로, 아직 접수 기록 없음
        if (LTC.ui.ym !== ym || !month.closed || !cur || cur.name !== j.name || cur.slipPhone !== j.to || LTC.birth6(cur.birth, cur.birthDay) !== j.birth || !j.text.includes(j.name)) { j.state = 'fail'; j.note = '보내는 사이에 자료가 바뀌었습니다'; board(false); continue; }
        if (!again && (month.slips || {})[j.id] && month.slips[j.id].state === 'ok') { j.state = 'dup'; j.note = '이미 접수한 직원입니다'; board(false); continue; }
        try {
          const proof = await LTC.proofOf(j.name, j.birth);
          const out = await LTC.cloud.delivery(Object.assign({ action: 'send', ym, to: j.to, ref: j.id, proof, text: j.text, name: j.name }, again ? { again: true } : {}));
          j.state = 'ok'; record(j.id, 'ok', out && out.group);
        } catch (err) {
          const st = err && err.status;
          if (st === 409) { j.state = 'dup'; j.note = '서버에 이미 접수 기록이 있습니다. 솔라피 발송 내역을 확인하세요'; record(j.id, 'check'); }
          else if (st === 502 || st === 500) { j.state = 'check'; j.note = '접수됐는지 알 수 없습니다. 솔라피 발송 내역을 확인하세요'; record(j.id, 'check'); }
          else { j.state = 'fail'; j.note = (err && err.message) || '서버에 닿지 못했습니다'; }
          // 로그인이나 발송 설정 문제면 나머지도 같으므로 멈춘다
          if (st === 401 || st === 403 || st === 503) stop = true;
        }
        board(false);
      }
      running = false;
      LTC.ui.clearPicks('slip');
      board(true);
    }
    dlg.querySelector('#bulk-go').onclick = async () => {
      if (!dlg.querySelector('#bulk-ok').checked) return;
      if (!await LTC.ui.ask(`${jobs.length}명에게 실제로 발송할까요? 발송 비용이 발생합니다.`)) return;
      run(jobs);
    };
  }

  start(() => {
    const m = LTC.ui.month();
    const ordered = m.pays.slice().sort((a, b) => a.staff.name.trim().localeCompare(b.staff.name.trim(), 'ko', { numeric: true }));
    const one = ordered.find((p) => p.staff.id === id);
    if (id && !one) id = '';
    const list = one ? [one] : ordered.filter((p) => p.gross > 0);
    const rows = one ? [] : LTC.slipTargets(m.pays, LTC.store.data.staff, logOf(m.ym));
    app.innerHTML = `${bar('임금명세서', `<div style="width:160px">${select([['', '모든 직원']].concat(ordered.map((p) => [p.staff.id, p.staff.name])), id, { id: 'who', 'data-key': 'who', 'aria-label': '직원 선택' })}</div>
      <button type="button" class="btn main" id="print"${list.length ? '' : ' disabled'}>인쇄</button><a class="btn" href="${link('payroll')}">급여대장으로</a>`)}
      <div class="no-print">${notices(m)}
      ${one && one.gross > 0 ? '<button class="btn" id="deliver">알림톡 발송 준비</button> <span class="hint">수신 불가 시 문자 대체</span>' : bulkBox(m, rows) || '<p class="hint">발송하려면 상단에서 직원 한 명을 선택하세요.</p>'}
      <dialog id="delivery"></dialog><p class="lead">${one ? esc(one.staff.name) + ' 1명' : `급여가 있는 직원 ${list.length}명`}. 인쇄하면 한 명이 한 장에 나옵니다.</p></div>
      ${list.length ? list.map((p) => slip(p, m)).join('') : empty('이달에 지급할 급여가 없습니다.')}`;
  });

  /* 명세서 보기: 화면을 옮기지 않고 창으로 띄운다. 인쇄·발송은 ‘이 직원만 보기’로 넘어가서 한다 */
  function openSlip(sid) {
    const m = LTC.ui.month(), p = m.pays.find((x) => x.staff.id === sid);
    if (!p) return;
    let dlg = document.querySelector('#slipdlg');
    if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'slipdlg'; dlg.className = 'big viewer'; dlg.setAttribute('aria-label', '임금명세서 보기'); document.body.appendChild(dlg); }
    dlg.innerHTML = `<div class="sheet"><div class="body">${slip(p, m)}</div>
      <div class="foot"><button type="button" class="btn" data-close>닫기</button><button type="button" class="btn main" data-only>이 직원만 보기 (인쇄·발송)</button></div></div>`;
    dlg.onclick = (e) => {
      if (e.target === dlg || e.target.closest('[data-close]')) dlg.close();
      else if (e.target.closest('[data-only]')) { dlg.close(); id = sid; render(); window.scrollTo(0, 0); }
      else if (e.target.dataset.fixOpen) { dlg.close(); LTC.ui.openFix(e.target.dataset.fixOpen); }
    };
    dlg.showModal();
  }

  app.addEventListener('change', (e) => {
    // 고른 사람 수를 단추에 바로 적는다
    if (e.target.dataset.pick === 'slip' || e.target.dataset.pickAll === 'slip') {
      // 고른 목록은 이 처리 뒤에 바뀌므로 잠깐 미뤘다가 센다
      setTimeout(() => {
        const m = LTC.ui.month(), b = document.querySelector('#send-picked');
        const n = LTC.slipPick(LTC.slipTargets(m.pays, LTC.store.data.staff, logOf(m.ym)), LTC.ui.picked('slip')).length;
        if (b) { b.textContent = `선택 직원 일괄 발송 (${n}명)`; b.disabled = !n || !m.month.closed; }
      }, 0);
      return;
    }
    if (e.target.id !== 'who') return;
    id = e.target.value;
    const u = new URL(location.href);
    if (id) u.searchParams.set('id', id); else u.searchParams.delete('id');
    try { history.replaceState(null, '', u); } catch (err) { /* file:// 에서는 주소를 바꿀 수 없음 */ }
    render();
  });
  app.addEventListener('click', (e) => {
    if (e.target.id === 'deliver') LTC.prepareSlip(id);
    if (e.target.id === 'send-all') openBulk(null);
    if (e.target.id === 'send-picked') openBulk(LTC.ui.picked('slip'));
    if (e.target.dataset.again) openBulk([e.target.dataset.again], true);
    if (e.target.id === 'slip-result') { e.target.disabled = true; e.target.textContent = '확인하는 중…'; checkResults(false); }
    if (e.target.dataset.slipview) { slipView = e.target.dataset.slipview; render(); }
    if (e.target.dataset.one) openSlip(e.target.dataset.one);
    if (e.target.id === 'print') window.print();
    if (e.target.dataset.fixOpen) LTC.ui.openFix(e.target.dataset.fixOpen);
  });
})();
