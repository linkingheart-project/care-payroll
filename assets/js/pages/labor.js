/* 근로계약서: 직원 정보와 급여계약으로 표준근로계약서(재가용)를 채워 한 명씩 또는 여러 명을 한 번에 인쇄한다 */
(() => {
  const LTC = window.LTC, { store } = LTC;
  const { app, bar, esc, start, render, toast, empty, notices, link } = LTC.ui;
  const { laborDoc } = LTC.labor;
  const picked = new Set(), K = LTC.kit, f = { q: '', job: '', sign: '', lack: '' }, F = K.filters(f), from1 = (LTC.store.data.staff || []).find((s) => s.id === new URLSearchParams(location.search).get('p')); if (from1) f.q = from1.name;   // 직원 서류 대장에서 넘어오면 그 직원만
  let openOpt = false;
  let showing = []; // 아래에 펼쳐 보이는(인쇄할) 직원 id

  /* 계약서 공통 값. 연도는 화면에서 고르고, 나머지는 기관 설정에 함께 저장한다 */
  let year = 0;
  const yearNow = () => { const d = new Date(); return d.getFullYear() + (d.getMonth() >= 10 ? 1 : 0); }; // 11~12월에는 다음 해 계약을 먼저 보여 준다
  function opts() {
    if (!year) year = yearNow();
    const o = store.data.org.labor = store.data.org.labor || {};
    return { year, signed: (o.signedOf || {})[year] || '', workdays: o.workdays || '주 7일(수급자 요청이 있을 경우 주당 근로일은 변경될 수 있다.)', retire: o.retire || '퇴직연금 DC형' };
  }
  const years = () => {
    const first = Math.min(yearNow() - 1, ...store.data.staff.map((s) => Number((s.join || '').slice(0, 4)) || 9999));
    const list = []; for (let y = yearNow() + 1; y >= Math.max(first, yearNow() - 10); y -= 1) list.push(y);
    return list;
  };
  /* 그 회계연도(1.1.~12.31.)에 일한 직원의 계약서. 그 해에 입사한 직원은 입사일부터 12월 말일까지로 적는다 */
  /* 옮겨 온 급여대장이 있는 지난 해: 그때 급여를 받은 직원의 계약서를 정리한 계약으로 채운다 */
  if (LTC.ui.ym.slice(0, 4) <= LTC.dealsYear.UNTIL) year = Number(LTC.ui.ym.slice(0, 4));   // 지난 해를 보다가 넘어오면 그 해의 계약서
  const Y = LTC.dealsYear, old = (o) => String(o.year) <= Y.UNTIL && LTC.dealsReady() !== 'none';
  const oldDocs = (o) => { const a = `${o.year}-01-01`, b = `${o.year}-12-31`; return Y(String(o.year)).filter((x) => x.ds.length).map(({ s, ds }) => {
    const first = ds.map((d) => d.from).sort()[0], from = first > a ? first : a, d = laborDoc(Object.assign({}, s, { contracts: [], meal: 0, car: 0, join: s.join && s.join <= from ? s.join : from }), store.data.org, { signed: o.signed || from, from, to: b, workdays: o.workdays, retire: o.retire }, 0, null);
    d.wages = ds.map((x) => ({ label: `${Y.nameOf(x)}${ds.filter((z) => z.svc === x.svc).length > 1 ? ` (${x.from.slice(5).replace('-', '.')}부터)` : ''}`, unit: x.unit === 'month' ? '월' : '1시간', amount: x.rate, rows: Y.partOf(x).length ? Y.partOf(x).map(([k, v]) => [({ 주휴: '주휴수당', 연차: '연차수당', '그 밖': '기타수당' })[k] || k, v]) : [[x.unit === 'month' ? '기본급' : '시간당 급여 (주휴·연차 포함)', x.rate]], form: x.unit === 'month' ? '월급제' : '시급제' }));
    d.form = Array.from(new Set(d.wages.map((w) => w.form))).join('·'); d.span = [from, b]; d.missing = d.missing.filter((k) => !['급여계약', '계좌'].includes(k)); d.old = true; d.join = s.join;
    d.copy = (s.docs || []).find((x) => /근로계약/.test(x.name || '') && x.file && [x].concat(x.more || []).some((z) => String((z || {}).date || (z.file || {}).date || '').startsWith(String(o.year)))) || null; return d; }); };
  const docs = (m, o) => {
    if (old(o)) return oldDocs(o);
    const a = `${o.year}-01-01`, b = `${o.year}-12-31`;
    const min = LTC.ratesFor(a.slice(0, 7), store.data.rateOverrides).minWage;
    return store.data.staff.filter((s) => (!s.leave || s.leave >= a) && (!s.join || s.join <= b)).sort((x, y) => x.name.localeCompare(y.name, 'ko')).map((s) => {
      const p = m.pays.find((x) => x.staff.id === s.id);
      const took = (k) => p.deductions.some((d) => d.key === k && d.amount > 0);
      const from = s.join && s.join > a ? s.join : a;
      const d = laborDoc(s, store.data.org, { signed: o.signed || from, from, to: b, workdays: o.workdays, retire: o.retire }, min, p && p.gross > 0 ? { np: took('np'), hi: took('hi') } : null);
      d.span = [from, b];
      /* 퇴직 시 지급일 조항은 2026년 계약부터. 이미 보냈거나 서명받은 계약서는 그때 글 그대로 둔다 */
      const sent = sentOf(o)[s.id], old = signedBook(o)[s.id]; d.quit = Number(o.year) >= 2026 && !(old && !old.doc) && !(sent && !(sent.doc || {}).quit);
      return d;
    });
  };

  /* ---------- 알림톡 발송 ---------- */
  const sentOf = (o) => ((store.data.org.laborSent || {})[o.year] || {}); // 연도별 발송 기록 {직원 id: {state, at, group}}
  const signedBook = (o) => ((store.data.org.laborSigned || {})[o.year] || {}); // 연도별 서명 {직원 id: {at, sig}}
  const dayOf = (at) => { const d = new Date(Number(at) + 9 * 3600000); return `${d.getUTCFullYear()}년 ${String(d.getUTCMonth() + 1).padStart(2, '0')}월 ${String(d.getUTCDate()).padStart(2, '0')}일`; };
  const asked = new Set(); // 화면을 연 뒤 서명을 한 번 확인한 연도
  const BOOK = () => { const o = opts(); return { get: () => sentOf(o), set: (v) => { (store.data.org.laborSent = store.data.org.laborSent || {})[o.year] = v; } }; };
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

  /* 보낸 계약서 가운데 아직 서명이 없는 직원의 서명을 서버에서 가져온다 */
  async function checkSigned(quiet) {
    const m = LTC.ui.month(), o = opts(), log = sentOf(o), have = signedBook(o);
    const list = docs(m, o).filter((d) => log[d.id] && !have[d.id]).map((d) => ({ d, t: targetOf(d, log) })).filter((x) => x.t.birth);
    if (!list.length) { if (!quiet) toast('서명을 기다리는 계약서가 없습니다.'); return; }
    try {
      const server = await LTC.cloud.delivery({ action: 'status' });
      if (!server.sign) throw Error('서버의 발송 기능이 아직 서명 받기를 지원하지 않습니다.');
      const items = await Promise.all(list.map(async (x) => ({ ym: x.d.span[0].slice(0, 7), ref: x.d.id, proof: await LTC.proofOf(x.d.name, x.t.birth) })));
      const out = await LTC.cloud.delivery({ action: 'signed', items });
      const got = (out.signed || []).filter((s) => s && s.sig && s.at);
      if (got.length) {
        const book = store.data.org.laborSigned = store.data.org.laborSigned || {};
        book[o.year] = Object.assign({}, book[o.year]);
        // 서명 당시의 계약서 내용을 함께 굳힌다. 보낸 내용을 적어 두지 않은 예전 발송분은 지금 내용으로 굳힌다
        got.forEach((s) => { const x = list.find((y) => y.d.id === s.ref); book[o.year][s.ref] = { at: s.at, sig: s.sig, doc: (log[s.ref] && log[s.ref].doc) || (x ? bodyOf(x.d) : undefined) }; });
        store.save(); render();
      }
      if (!quiet || got.length) toast(got.length ? `새로 서명한 직원 ${got.length}명을 확인했습니다.` : '새로 들어온 서명이 없습니다.');
    } catch (err) { if (!quiet) toast(err.message || '서명을 확인하지 못했습니다.'); }
  }
  const when = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  function targetOf(d, log) {
    const s = store.data.staff.find((x) => x.id === d.id) || {}, to = s.slipPhone || '', birth = LTC.birth6(s.birth, s.birthDay), done = log[d.id];
    const reason = !/^010\d{8}$/.test(to) ? '휴대전화 미등록' : !birth ? '생년월일(일까지) 미등록' : !d.wages.length ? '급여계약 없음'
      : !d.signed || !d.from || !d.to ? '계약일·급여적용기간 없음' : !d.org || !d.owner ? '기관 이름·대표자 없음' : '';
    return { to, birth, reason, state: done ? done.state : '', at: done ? done.at || '' : '' };
  }
  const bodyOf = (d) => { const { id, missing, span, ...body } = d; return body; }; // 계약서에 적히는 내용만
  const payloadOf = (d) => {
    const body = bodyOf(d);
    return JSON.stringify({ v: 1, kind: 'contract', title: '근로계약서', name: d.name, d: body, seal: store.data.org.ownerSeal || undefined });
  };
  async function openSend(ids, again) {
    const m = LTC.ui.month(), o = opts(), log = sentOf(o), dlg = document.querySelector('#delivery');
    const all = docs(m, o).filter((d) => ids.includes(d.id)).map((d) => ({ d: again ? Object.assign(d, { quit: Number(o.year) >= 2026 }) : d, t: targetOf(d, log) })); // 다시 보내면 새 계약서이므로 지금 글로
    const jobs = all.filter((j) => !j.t.reason && (again ? j.t.state : !j.t.state)).map((j) => ({ id: j.d.id, name: j.d.name, ym: j.d.span[0].slice(0, 7), period: `${j.d.span[0].replaceAll('-', '.')}~${j.d.span[1].replaceAll('-', '.')}`, to: j.t.to, birth: j.t.birth, text: payloadOf(j.d), state: 'wait', note: '' }));
    if (!jobs.length) { toast(again ? '다시 보낼 직원이 없습니다.' : '보낼 수 있는 직원이 없습니다. 이미 보냈거나 빠진 정보가 있습니다.'); return; }
    const title = `${o.year}년 근로계약서 ${again ? '다시 보내기' : '알림톡 발송'}`;
    let running = false, stop = false;
    const leave = (e) => { if (running) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', leave);
    dlg.onclose = () => { window.removeEventListener('beforeunload', leave); dlg.innerHTML = ''; render(); };
    dlg.oncancel = (e) => { if (running) e.preventDefault(); };
    const frame = (body, foot) => { dlg.innerHTML = `<div class="sheet"><div class="body"><h2>${title}</h2>${body}</div><div class="foot">${foot}</div></div>`; };
    const closeBtn = '<button type="button" class="btn" data-close>닫기</button>';
    frame('<p role="status">발송 설정을 확인하는 중입니다…</p>', closeBtn);
    dlg.onclick = (e) => { if (e.target.dataset.close !== undefined && !running) dlg.close(); };
    dlg.showModal();
    try {
      const server = await LTC.cloud.delivery({ action: 'status' });
      if (!server.contract || (again && !server.again)) throw Error('서버의 발송 기능이 아직 근로계약서 발송을 지원하지 않습니다.');
      if (jobs.some((j) => new TextEncoder().encode(j.text).length > 48000)) throw Error('계약서 내용이 너무 큽니다. 대표자 인장 그림을 다시 올려 보세요.');
    } catch (err) {
      if (dlg.open) frame(`<p class="neg" role="alert">${esc(err.message)}</p><p class="hint">설정·백업에서 서버 로그인과 동기화 상태를 확인하세요.</p>`, closeBtn);
      return;
    }
    if (!dlg.open) return;
    const cost = (Math.round(jobs.length * LTC.SLIP_COST * 10) / 10).toLocaleString('ko-KR');
    frame(`<dl class="sum"><div><dt>고른 직원</dt><dd>${all.length}명</dd></div><div><dt>이번에 보낼 직원</dt><dd><strong>${jobs.length}명</strong></dd></div>
        <div><dt>보내지 않는 직원</dt><dd>${all.length - jobs.length}명</dd></div><div><dt>예상 발송 비용</dt><dd>${cost}원</dd></div></dl>
      <p class="hint names">${esc(jobs.slice(0, 30).map((j) => j.name).join(', '))}${jobs.length > 30 ? ` 외 ${jobs.length - 30}명` : ''}</p>
      <p>${o.year}년 근로계약서를 알림톡으로 보냅니다. 직원은 받은 단추를 눌러 이름과 생년월일 6자리를 넣고 봅니다. 열람 기한은 90일입니다.</p>
      <p class="hint">${again ? '이미 보낸 직원에게 한 번 더 보냅니다. 전에 보낸 주소에서도 새 내용이 보이고, 전에 받은 서명은 지워져 다시 서명해야 합니다.' : '이미 보낸 직원과 정보가 빠진 직원은 빼고 보냅니다.'} 알림톡을 받지 못하면 열람 주소가 든 문자로 대신 가고, 그때는 비용이 더 듭니다.</p>
      <label class="k"><input type="checkbox" id="lc-ok"><span>${jobs.length}명에게 실제로 발송하는 것을 확인했습니다.</span></label>`,
      '<button type="button" class="btn" data-close>취소</button><button type="button" class="btn main" id="lc-go" disabled>실제로 발송</button>');
    dlg.querySelector('#lc-ok').onchange = (e) => { dlg.querySelector('#lc-go').disabled = !e.target.checked; };
    const record = (id, state, group, doc) => {
      const book = store.data.org.laborSent = store.data.org.laborSent || {};
      const old = (book[o.year] || {})[id] || {};
      // doc: 보낸 계약서 내용. 서명이 들어오면 이 내용으로 굳힌다
      book[o.year] = Object.assign({}, book[o.year], { [id]: { state, at: new Date().toISOString(), group: group || '', doc: doc || old.doc } });
      store.save();
    };
    const LABEL = { wait: '기다리는 중', ok: '접수 성공', check: '접수 확인 필요', fail: '실패', stop: '보내지 않음' };
    const board = (done) => {
      const c = (k) => jobs.filter((j) => j.state === k).length, fin = jobs.length - c('wait'), bad = jobs.filter((j) => ['fail', 'check', 'stop'].includes(j.state));
      frame(`<p role="status"><strong>${done ? '발송을 마쳤습니다.' : `보내는 중입니다… ${fin} / ${jobs.length}`}</strong></p>
        <progress max="${jobs.length}" value="${fin}" aria-label="발송 진행">${fin}/${jobs.length}</progress>
        <dl class="sum"><div><dt>접수 성공</dt><dd>${c('ok')}명</dd></div><div><dt>실패</dt><dd>${c('fail')}명</dd></div><div><dt>접수 확인 필요</dt><dd>${c('check')}명</dd></div><div><dt>보내지 않음</dt><dd>${c('stop') + c('wait')}명</dd></div></dl>
        ${bad.length ? `<div class="scroll"><table data-sort-keep><thead><tr><th scope="col">직원명</th><th scope="col">결과</th><th scope="col">까닭</th></tr></thead><tbody>${bad.map((j) => `<tr><th scope="row" class="nw">${esc(j.name)}</th><td class="nw">${LABEL[j.state]}</td><td>${esc(j.note)}</td></tr>`).join('')}</tbody></table></div>` : ''}
        <p class="hint">${done ? '‘접수 성공’은 발송 회사가 접수했다는 뜻입니다. 실제 전달 결과는 솔라피 발송 내역에서 확인하세요.' : '끝날 때까지 이 창을 닫거나 다른 화면으로 가지 마세요.'}</p>`,
        done ? '<button type="button" class="btn main" data-close>닫기</button>' : '<button type="button" class="btn" id="lc-stop">그만 보내기</button>');
      const s = dlg.querySelector('#lc-stop'); if (s) s.onclick = () => { stop = true; s.disabled = true; s.textContent = '멈추는 중…'; };
    };
    dlg.querySelector('#lc-go').onclick = async () => {
      if (!dlg.querySelector('#lc-ok').checked || !await LTC.ui.ask(`${jobs.length}명에게 실제로 발송할까요? 발송 비용이 발생합니다.`)) return;
      running = true; board(false);
      for (const j of jobs) {
        if (stop) { j.state = 'stop'; j.note = '중간에 멈췄습니다'; continue; }
        const cur = store.data.staff.find((s) => s.id === j.id);
        if (!cur || cur.name !== j.name || cur.slipPhone !== j.to || LTC.birth6(cur.birth, cur.birthDay) !== j.birth) { j.state = 'fail'; j.note = '보내는 사이에 자료가 바뀌었습니다'; board(false); continue; }
        try {
          const proof = await LTC.proofOf(j.name, j.birth);
          const out = await LTC.cloud.delivery(Object.assign({ action: 'send', kind: 'contract', ym: j.ym, period: j.period, to: j.to, ref: j.id, proof, text: j.text, name: j.name }, again ? { again: true } : {}));
          j.state = 'ok'; record(j.id, 'ok', out && out.group, JSON.parse(j.text).d);
          // 다시 보내면 계약서가 새 것으로 바뀌므로 전에 받은 서명은 지운다
          if (again && signedBook(o)[j.id]) { delete store.data.org.laborSigned[o.year][j.id]; store.save(); }
        } catch (err) {
          const st = err && err.status;
          if (st === 409) { j.state = 'check'; j.note = '서버에 이미 보낸 기록이 있습니다. 다시 보내려면 ‘다시 발송’을 누르세요'; record(j.id, 'check'); }
          else if (st === 502 || st === 500) { j.state = 'check'; j.note = '접수됐는지 알 수 없습니다. 솔라피 발송 내역을 확인하세요'; record(j.id, 'check'); }
          else { j.state = 'fail'; j.note = (err && err.message) || '서버에 닿지 못했습니다'; }
          if (st === 401 || st === 403 || st === 503) stop = true;
        }
        board(false);
      }
      running = false; board(true);
    };
  }

  const won = (n) => LTC.fmt(n) + '원';
  const box = (on) => `<span class="lc-box">${on ? '☑' : '☐'}</span>`;
  const blank = (v, w) => (v ? esc(v) : `<span class="lc-blank" style="min-width:${w || 9}em"></span>`);
  const ol = (items) => `<ol>${items.filter(Boolean).map((x) => `<li>${x}</li>`).join('')}</ol>`;
  const row = (no, title, body) => `<section class="lc-row"><h3><span>제${no}조</span>${title}</h3><div class="lc-body">${body}</div></section>`;
  const kv = (list, cls) => `<dl${cls ? ` class="${cls}"` : ''}>${list.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
  const paper = (now) => {
    const sg = signedBook(opts())[now.id];
    const d = sg && sg.doc ? Object.assign({}, sg.doc, { id: now.id }) : now; // 서명한 계약서는 서명 당시 내용 그대로
    return `<article class="paper lc" data-doc="${esc(d.id)}">
    <header class="lc-head"><h2>표준근로계약서</h2><p>재가장기요양기관용</p></header>
    <div class="lc-parties">
      <div><span>사업주</span><strong>${blank(d.org)}</strong></div>
      <div><span>근로자</span><strong>${esc(d.name)}</strong></div>
    </div>
    <p class="lc-intro">위 사업주(사업주의 위임을 받은 사용자 포함)와 근로자는 다음과 같이 근로계약을 체결한다.</p>
    ${row(1, '근로개시일', `<p>${blank(d.start)}부터 <small>(기한이 없는 근로계약)</small></p>`)}
    ${row(2, '근무장소', `<p>${esc(d.org)} 내, 수급자 자택 및 기타 협의된 장소</p><p class="lc-note">사업주가 지정하는 장소. 업무상 필요한 경우 사업주가 근로자와 협의하여 근무장소를 변경할 수 있다.</p>`)}
    ${row(3, '근무직종 및<br>업무 내용', ol([`직종 : <strong>${esc(d.job)}</strong>`, `업무내용 : 노인복지법 및 노인장기요양보험법 등에서 정한 ${d.caregiver ? '장기요양요원의 업무 중 요양보호사 업무' : esc(d.job) + ' 업무'} 및 대표자가 지정한 업무`]))}
    ${row(4, '근로시간 및<br>휴게시간', ol([
      `근무형태, 근무시간, 휴게시간은 다음과 같다.${kv([['근무형태', `정규직(${esc(d.form)})`], ['근무시간', d.caregiver ? '수급자 계약 시간에 따른 근무' : '근무 일정표에 따른 근무'], ['휴게시간', '4시간 근무 시 30분, 8시간 근무 시 1시간을 원칙으로 한다.']])}`,
      '방문 요양보호사의 경우 근무 일정표에 따른다.',
      '1주간의 근로시간은 휴게시간을 제외하고 40시간을 초과할 수 없다. 단, 당사자 간의 합의에 따라 1주 12시간을 한도로 근무시간을 연장할 수 있다.']))}
    ${row(5, '근무일 및<br>휴일', ol([`근무일 : ${esc(d.workdays)}`,
      `휴일 : 매주 1회의 유급휴가를 부여한다.${kv([['①', '주휴일(매주 일요일)'], ['②', '근로자의 날(5.1.)'], ['③', '근로기준법 시행령 제30조 제2항에서 정하고 있는 공휴일 및 대체공휴일']], 'n')}`])
      + '<p class="lc-note">위 휴일에는 근무하지 않음을 원칙으로 하나, 불가피한 사유로 수급자(보호자) 요청이 있을 시 근무할 수 있다.</p>')}
    ${row(6, '임금', ol([
      `급여적용기간 : <strong>${blank(d.from)}</strong>부터 <strong>${blank(d.to)}</strong>까지`,
      `급여항목 : ${esc(d.form)}${d.wages.length ? d.wages.map((w) => `<table class="lc-pay" data-nosort><caption>${esc(w.label)}</caption>
        <thead><tr><th scope="col">항목</th><th scope="col">금액</th></tr></thead>
        <tbody>${w.rows.map(([k, v]) => `<tr><th scope="row">${esc(k)}${/^(식대|식비|중식대|식사대|차량유지비|차량보조금|자가운전보조)/.test(String(k).replace(/\s/g, '')) && !/비과세/.test(k) ? ' (비과세)' : ''}</th><td>${won(v)}</td></tr>`).join('')}</tbody>
        <tfoot><tr><th scope="row">${esc(w.unit)} 합계</th><td>${won(w.amount)}</td></tr>${(w.after || []).map(([k, v]) => `<tr class="after"><th scope="row">${esc(k)}</th><td>${won(v)}</td></tr>`).join('')}</tfoot></table>`).join('') : '<p class="need-fix">급여계약이 없습니다. 급여계약에서 먼저 정해 주세요.</p>'}
        <p class="lc-note">식대가 법정 비과세 범위(20만원)를 넘으면 넘는 금액은 기타수당으로 지급한다.</p>`,
      '연장, 야간, 휴일근로를 한 경우에는 해당 시간에 대해 근로기준법 제56조에 따라 가산수당을 지급한다.',
      `임금지급일 : 급여는 매월 1일부터 말일까지 정산하여 <strong>${esc(d.payday)}</strong>에 지급한다. (휴일의 경우는 전일 또는 익일 지급)`,
      `임금지급방법 : 계좌이체(등록된 본인의 예금계좌로 입금)로 지급한다.${kv([['은행', blank(d.bank, 6)], ['계좌번호', blank(d.account, 11)], ['예금주', esc(d.name)]])}`,
      d.quit ? `퇴직 시 지급일 : 근로자가 퇴직하면 퇴직한 달의 급여와 퇴직금(지급 대상자에 한함)은 그달 급여의 임금지급일(<strong>${esc(d.payday)}</strong>)에 지급한다. 이날이 퇴직일부터 14일을 넘으면 근로기준법 제36조 단서와 근로자퇴직급여보장법 제9조제1항 단서에 따라 지급기일을 이날까지 연장하기로 당사자가 합의한다.` : '']))}
    ${row(7, '연차유급휴가', ol([
      '1년간 80퍼센트 이상 출근한 경우 15일의 유급휴가를 부여한다. 계속하여 근로한 기간이 1년 미만인 경우 또는 1년간 80퍼센트 미만 출근한 경우에는 1개월 개근 시 1일의 유급휴가를 부여한다.',
      '사용자는 근로자가 청구한 시기에 휴가를 주어야 한다. 다만, 청구한 시기에 휴가를 주는 것이 시설 운영에 막대한 지장이 있는 경우에는 그 시기를 변경할 수 있다.',
      '기타 사항은 근로기준법 및 취업규칙 등에서 정하는 바에 따른다.']))}
    ${row(8, '사회보험 적용<br>및 신고', `<p>사업주는 근로자에 대하여 관계법령에 따라 사회보험을 신고한다.</p>
      <ul class="lc-ins">${[['고용보험', d.ins.ei], ['산재보험', d.ins.wc], ['국민연금', d.ins.np], ['건강보험', d.ins.hi]].map(([k, on]) => `<li${on ? ' class="on"' : ''}>${box(on)} ${k}</li>`).join('')}</ul>`)}
    ${row(9, '퇴직급여', ol([`퇴직급여제도의 종류 : <strong>${esc(d.retire)}</strong>`,
      '사업주는 계속근로기간이 1년 이상, 1주간 평균 15시간 이상 근무한 자가 퇴직하는 경우 그 지급 사유가 발생한 날로부터 14일 이내에 퇴직급여를 지급하여야 한다.' + (d.quit ? ' 다만, 지급일을 제6조에서 합의한 경우에는 그에 따른다.' : ''),
      '근로자가 퇴직금을 받을 권리는 3년간 보장된다.', '퇴직금과 관련한 그 외 구체적인 사항은 근로자퇴직급여보장법이 정한 바에 따른다.']))}
    ${row(10, '근로계약 해지 및<br>해고의 제한', '<p>수급자의 사망, 시설입소 등의 사유 또는 보호자의 근무자 교체 요청 시 근로계약은 종료된 것으로 본다. 단체협약, 취업규칙, 근로기준법 등 노동관계법령에 따른다.</p>')}
    ${row(11, '근로계약서 교부', '<p>근로계약서 1부를 각각 작성하여 보관하도록 한다.</p>')}
    ${row(12, '기타', '<p>이 계약서에 명시되지 않은 사항은 단체협약, 취업규칙, 근로기준법 등 노동관계법령에 따르며, 사업주는 근로자의 권리와 의무를 명확히 설명해야 한다.</p>')}
    <div class="lc-end">
      <p class="lc-date">근로계약일&emsp;${blank(d.signed)}</p>
      <div class="lc-sign">
        <div><h4>사업주</h4>${kv([['기관명', blank(d.org)], ['주소', blank(d.address, 14)], ['연락처', blank(d.tel)], ['대표자', `${blank(d.owner, 6)}<span class="lc-seal">(서명 또는 인)${store.data.org.ownerSeal ? `<img src="${esc(store.data.org.ownerSeal)}" alt="대표자 인장">` : ''}</span>`]])}</div>
        <div><h4>근로자</h4>${kv([['생년월일', blank(d.birth)], ['주소', blank(d.home, 14)], ['연락처', blank(d.phone)], ['성명', `${esc(d.name)}<span class="lc-seal">(서명 또는 인)${sg ? `<img class="lc-sig" src="${esc(sg.sig)}" alt="근로자 서명">` : ''}</span>`]])}${sg ? `<p class="lc-when">서명일&ensp;${esc(d.signed)}</p>` : ''}</div>
      </div>
    </div></article>`; };

  start(() => {
    const m = LTC.ui.month(), o = opts(), past = old(o), st = past ? LTC.dealsReady() : '', list = docs(m, o), log = sentOf(o), sgs = signedBook(o);
    if (!askedRes.has(o.year) && Object.values(log).some((x) => x.group && !(resOf(x) && !/^(wait|none)$/.test(resOf(x).s)))) { askedRes.add(o.year); setTimeout(() => checkResults(true), 0); }
    if (!asked.has(o.year) && list.some((d) => log[d.id] && !sgs[d.id])) { asked.add(o.year); setTimeout(() => checkSigned(true), 0); }
    const ids = new Set(list.map((d) => d.id));
    showing = showing.filter((id) => ids.has(id));
    const field = (k, label, type) => `<label>${label}<input type="${type || 'text'}" data-opt="${k}" data-key="lc-${k}" value="${esc(o[k])}"></label>`;
    const bad = (d) => !!(log[d.id] && !sgs[d.id] && resOf(log[d.id]) && resOf(log[d.id]).s === 'fail'), waitS = (d) => !!(log[d.id] && !sgs[d.id]), signOf = (d) => (sgs[d.id] ? 'ok' : bad(d) ? 'fail' : waitS(d) ? 'wait' : 'none');
    const shown = list.filter((d) => (!f.job || d.job === f.job) && (!f.sign || signOf(d) === f.sign) && (!f.lack || (d.missing.length ? 'y' : 'n') === f.lack) && F.hit(d.name)), md = (x) => esc(x.slice(5).replace('-', '.'));
    const HELP = `<ul><li>직원 정보와 <a href="${link('contracts')}">급여계약</a>으로 표준근로계약서(재가용)를 채웁니다. 기관 이름·주소·대표자·대표자 인장은 <a href="${link('settings')}">설정</a>에서, 계좌와 생년월일은 <a href="${link('staff')}">직원</a>에서 고칩니다.</li><li>계약기간은 회계연도(1월 1일~12월 31일) 기준입니다. ${o.year}년에 입사한 직원은 입사일부터 12월 31일까지로 적습니다.</li><li>출력을 누르면 인쇄 창이 열립니다. ‘PDF로 저장’을 고르면 파일로 보관할 수 있습니다. 빈칸으로 나오는 곳은 손으로 적을 수 있습니다.</li><li>발송을 누르면 직원 휴대전화로 알림톡이 가고, 직원은 이름과 생년월일 6자리를 넣어 계약서를 보고 서명합니다. 서명이 들어간 계약서를 출력할 수 있습니다.</li><li>근로계약일과 서명 아래의 서명일은 모두 근로 시작일로 적고, 실제로 서명한 날짜는 이 표에만 보입니다.</li><li>서명한 계약서는 서명 당시 내용으로 굳혀 보관하므로, 나중에 급여계약이나 직원 정보를 고쳐도 바뀌지 않습니다.</li></ul>`;
    app.innerHTML = `${bar(`${o.year}년 근로계약서`, list.length ? `
        ${past ? '' : '<button type="button" class="btn" id="lc-signed">서명 확인</button><button type="button" class="btn" id="lc-result">전달 결과 확인</button>'}
        <button type="button" class="btn" id="lc-all">전체 직원 출력</button>
        <button type="button" class="btn" id="lc-picked"${picked.size ? '' : ' disabled'}>선택한 직원 출력</button>
        ${past ? '' : `<button type="button" class="btn main" id="lc-send"${picked.size ? '' : ' disabled'}>선택한 직원 알림톡 발송${picked.size ? ` (${picked.size}명)` : ''}</button>`}` : '')}${notices(m)}
      ${past ? st ? Y.note(st) : `<p class="notice">${o.year}년은 옮겨 온 급여대장을 바탕으로 정리한 계약서입니다(서명본 아님). 서명한 계약서 사본은 7-12 첨부서류로 넣으면 직원 서류에서 봅니다.</p>` : list.length ? LTC.ui.kpis([['계약 대상 직원', `${list.length}명`], ['전자서명 완료', `${list.filter((d) => sgs[d.id]).length}명`, '', 'teal'], ['서명 대기 중', `${list.filter(waitS).length}명`], ((n) => ['전달 실패 · 빠진 정보', `${n}명`, '', n ? 'bad' : ''])(list.filter((d) => d.missing.length || bad(d)).length)]) : ''}
      <details class="lc-opts no-print"${openOpt ? ' open' : ''}><summary><b>계약서에 공통으로 적을 내용</b><span>${o.year}년 · 근로계약일은 ${o.signed || '근로 시작일'} · ${esc(o.retire)}</span></summary>
        <div><label>계약 연도${LTC.ui.select(years().map((y) => [y, `${y}년`]), o.year, { 'data-opt': 'year', 'data-key': 'lc-year' })}</label>${field('signed', '근로계약일 (비우면 근로 시작일)', 'date')}${field('retire', '퇴직급여제도의 종류')}${field('workdays', '근무일')}</div></details>
      ${list.length ? `${F.line(`${F.find('직원')}${F.box('job', '직종', [['', '전체']].concat(Array.from(new Set(list.map((d) => d.job))).map((j) => [j, j])))}${past ? '' : F.box('sign', '서명', [['', '전체'], ['ok', '서명 완료'], ['wait', '서명 대기'], ['fail', '전달 실패'], ['none', '보내기 전']])}${F.box('lack', '빠진 정보', [['', '전체'], ['y', '있음'], ['n', '없음']])}${LTC.ui.help(HELP)}`, `${shown.length}명`)}<div class="scroll bd-wrap"><table class="bd v2 lk lcl">
        <thead><tr><th scope="col" class="w0"><input type="checkbox" id="lc-every" aria-label="모두 고르기"${shown.length && shown.every((d) => picked.has(d.id)) ? ' checked' : ''}></th><th scope="col">직원</th><th scope="col">직종</th><th scope="col">계약기간</th><th scope="col">급여 항목</th><th scope="col">빠진 정보</th>${past ? '' : '<th scope="col">알림톡</th><th scope="col">서명</th>'}<th scope="col">처리</th></tr></thead>
        <tbody>${shown.map((d) => { const t = targetOf(d, log), r = resOf(log[d.id]); return `<tr>
          <td class="w0"><input type="checkbox" data-pick="${esc(d.id)}" aria-label="${esc(d.name)} 고르기"${picked.has(d.id) ? ' checked' : ''}></td>
          <th scope="row">${esc(d.name)}</th><td class="nw">${esc(d.job)}</td><td class="nw">${md(d.span[0])}~${md(d.span[1])}${d.span[0].slice(5) !== '01-01' ? `<small>${d.old && !String(d.join || '').startsWith(String(o.year)) ? '급여대장부터' : '연중 입사'}</small>` : ''}</td>
          <td>${d.wages.map((w) => `${esc(w.label)} ${esc(w.unit)} ${won(w.amount)}`).join(', ') || '–'}</td>
          <td>${d.missing.length ? `<span class="tagu over">${esc(d.missing.join(', '))}</span>` : '없음'}</td>
          ${past ? '' : `<td>${t.reason ? `<span class="tagu over">${esc(t.reason)}</span>` : t.state === 'check' ? '<span class="tagu over">접수 확인 필요</span>' : t.state || log[d.id] ? `${r && r.s === 'fail' ? `<span class="tagu over">${esc(LTC.resultLabel(r))}</span>` : `<span class="tagu${r && r.s === 'ok' ? ' ok' : ''}">${r ? esc(LTC.resultLabel(r)) : '보냄'}</span>`}<small>${when(t.at || log[d.id].at)}</small>` : '<span class="mut">보내기 전</span>'}</td>
          <td>${sgs[d.id] ? `<span class="tagu ok">서명 완료</span><small>${dayOf(sgs[d.id].at)}</small>` : waitS(d) && !bad(d) ? '<span class="tagu soon">서명 대기</span>' : '–'}</td>`}
          <td class="nw"><button type="button" class="link" data-show="${esc(d.id)}">보기</button> <button type="button" class="link" data-print="${esc(d.id)}">출력</button>${d.copy ? ` ${K.staffLink(d.id, '서명본', 'docs')}` : ''}${past || t.reason || sgs[d.id] && !t.state ? '' : ` <button type="button" class="link" data-send="${esc(d.id)}"${t.state ? ' data-again' : ''}>${t.state ? '다시 발송' : '발송'}</button>`}</td></tr>`; }).join('') || '<tr class="bd-none"><td colspan="${past ? 7 : 9}">조건에 맞는 직원이 없습니다.</td></tr>'}</tbody></table></div>` : st ? '' : empty(past ? `${o.year}년 급여대장이 없습니다.` : '직원이 없습니다. 직원 화면에서 먼저 등록하세요.')}
      <dialog id="delivery"></dialog>
      <div class="papers lc-papers">${list.filter((d) => showing.includes(d.id)).map(paper).join('')}</div>`;
  });

  const printOf = (ids) => {
    if (!ids.length) { toast('출력할 직원을 먼저 고르세요.'); return; }
    showing = ids; render();
    setTimeout(() => window.print(), 50);
  };
  app.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.show) {
      // 보기: 계약서를 창으로 띄운다. 출력은 표의 ‘출력’과 같은 일을 한다
      const sid = b.dataset.show, d = docs(LTC.ui.month(), opts()).find((x) => x.id === sid);
      if (!d) return;
      let dlg = document.querySelector('#lcdlg');
      if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'lcdlg'; dlg.className = 'big viewer'; dlg.setAttribute('aria-label', '근로계약서 보기'); document.body.appendChild(dlg); }
      dlg.innerHTML = `<div class="sheet"><div class="body">${paper(d)}</div><div class="foot"><button type="button" class="btn" data-close>닫기</button><button type="button" class="btn main" data-out>출력</button></div></div>`;
      dlg.onclick = (ev) => {
        if (ev.target === dlg || ev.target.closest('[data-close]')) dlg.close();
        else if (ev.target.closest('[data-out]')) { dlg.close(); const out = Array.from(app.querySelectorAll('[data-print]')).find((x) => x.dataset.print === sid); if (out) out.click(); }
      };
      dlg.showModal(); return;
    }
    if (b.dataset.print) printOf([b.dataset.print]);
    if (b.id === 'lc-picked') printOf(Array.from(picked));
    if (b.dataset.send) openSend([b.dataset.send], b.dataset.again !== undefined);
    if (b.id === 'lc-signed') checkSigned(false);
    if (b.id === 'lc-result') { b.disabled = true; b.textContent = '확인하는 중…'; checkResults(false); }
    if (b.id === 'lc-send') { if (picked.size) openSend(Array.from(picked), false); else toast('보낼 직원을 먼저 고르세요.'); }
    if (b.id === 'lc-all') printOf(Array.from(app.querySelectorAll('[data-pick]')).map((x) => x.dataset.pick));
  });
  app.addEventListener('toggle', (e) => { if (e.target.matches && e.target.matches('.lc-opts')) openOpt = e.target.open; }, true);
  app.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.pick) { if (t.checked) picked.add(t.dataset.pick); else picked.delete(t.dataset.pick); render(); }
    if (t.id === 'lc-every') { app.querySelectorAll('[data-pick]').forEach((x) => { if (t.checked) picked.add(x.dataset.pick); else picked.delete(x.dataset.pick); }); render(); }
    if (t.dataset.opt === 'year') { year = Number(t.value); showing = []; render(); return; }
    if (t.dataset.opt) {
      const o = store.data.org.labor = store.data.org.labor || {};
      if (t.dataset.opt === 'signed') o.signedOf = Object.assign({}, o.signedOf, { [year]: t.value }); else o[t.dataset.opt] = t.value;
      store.save(); render();
    }
  });
})();
