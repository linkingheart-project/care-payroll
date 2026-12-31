/* 공단 자료 올리기: 장기요양정보시스템에서 받은 엑셀을 올리면 종류를 알아보고, 미리 본 뒤 수급자·직원 정보를 채운다 */
(() => {
  const LTC = window.LTC, { store } = LTC, N = LTC.nhis;
  const { app, bar, esc, start, render, toast, link } = LTC.ui;
  let picked = [], files = [], skipped = [], over = false, addNew = true, done = null, busy = '', cache = null, stop = '', off = new Set(); const A = LTC.arch, T = LTC.trip;
  const say = (t) => { busy = t; const el = document.getElementById('nh-busy'); if (el) el.textContent = t; else LTC.ui.renderNow(); return new Promise((r) => setTimeout(r, 0)); };
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const STATE = { new: ['등록 안 됨', 'gray'], fill: ['채움', 'warn'], same: ['바뀔 것 없음', 'gray'], many: ['확인 필요', 'err'] };
  const view = () => N.preview(files, store.data, over);
  /* 미리보기는 파일이나 고르는 것이 바뀔 때만 다시 만든다 */
  const look = () => { if (!cache) cache = { v: files.length ? view() : { clients: [], staff: [] }, pv: files.length ? visitView() : null }; return cache; };
  const monthsIn = () => [...new Set(files.filter((f) => f.kind === 'sched' || f.kind === 'rfid').flatMap((f) => f.list.map((x) => x.date.slice(0, 7))))].sort();
  /* 넣을 달 가운데 따로 보관한 달을 먼저 불러온다. 불러오지 못하면 두 번 들어갈 수 있으므로 넣지 않는다 */
  async function ready() { cache = null; stop = ''; const l = monthsIn().filter((ym) => A.waiting('visits', ym)); A.again(); for (let i = 0; i < l.length; i += 1) { await say(`보관한 지난 달 기록을 불러오는 중입니다 (${i + 1}/${l.length})`); await A.get('visits', l[i]); } const no = l.filter((ym) => A.waiting('visits', ym)); if (no.length) stop = `이미 보관한 ${no.map((x) => LTC.ui.monthLabel(x)).join(', ')} 기록을 서버에서 불러오지 못했습니다. 인터넷과 서버 로그인을 확인한 뒤 파일을 다시 올려 주세요.`; if (files.length) await say('넣을 내용을 견주는 중입니다'); cache = null; look(); busy = ''; }
  // 이미 들어 있는 것과 다른 것만 센다
  const newMoney = (pv, ym) => { const m = (store.data.months || {})[ym] || {}, was = (m.copay || {}).fixed || {}; return Object.keys(pv.fixed[ym]).filter((id) => was[id] !== pv.fixed[ym][id] || !(m.claimed || {})[id]).length; };
  const newVisits = (pv) => { const at = new Map(store.data.clients.map((c) => [c.id, ((c.flow || {}).visit || {}).date || ''])), last = new Map(); pv.visits.forEach((v) => { if (v.date > (last.get(v.cid) || at.get(v.cid) || '')) last.set(v.cid, v.date); }); return last.size; };
  const plansOf = (ym) => ((store.data.months || {})[ym] || {}).plans || [];
  // 방문 파일 미리보기: 같이 올린 수급자·직원 파일을 먼저 넣은 것으로 치고 맞춰 본다(실제 자료는 건드리지 않는다)
  function visitView() {
    if (!files.some((f) => f.who === 'visits')) return null;
    let n = 0; const tmp = () => 'tmp' + (++n);
    const sim = { clients: store.data.clients.map((x) => Object.assign({}, x)), staff: store.data.staff.map((x) => Object.assign({}, x)) };
    N.apply(sim, N.preview(files, sim, over), { addNew }, tmp);
    const pv = N.planVisits(files, sim, plansOf, tmp); pv.trip = real(pv, tmp); return pv;
  }
  /* 서비스관리자 전송내역 → 사회복지사 방문일정(가정방문 짜기)의 확정 방문 */
  const real = (pv, newId) => T.confirmReal(store.data.trips || T.blank(), pv.sent, { off, newId, now: new Date(Date.now() + 324e5).toISOString().slice(0, 16).replace('T', ' '), origin: (store.data.org || {}).address || '' });
  const tripCount = (t) => Object.values(t.by).reduce((a, x) => a + x.add + x.fix + x.move + x.swap, 0);
  function tripCard(pv) {
    if (!files.some((f) => f.kind === 'sent' || f.kind === 'ratio')) return '';
    const t = pv.trip, yms = Object.keys(t.by).sort().reverse(), nm = (id) => (store.data.clients.find((c) => c.id === id) || {}).name || '새 수급자', sn = (id) => (store.data.staff.find((s) => s.id === id) || {}).name || '새 직원', md = (d) => `${Number(d.slice(5, 7))}.${d.slice(8)}`, n = (v) => (v ? `${LTC.fmt(v)}건` : '–'), lost = Object.entries(pv.sentWho);
    return `<section class="dcard cf-sec"><h3>사회복지사 방문일정 확정</h3>
      ${t.moves.length ? `<h4 class="nh-mv">짜 둔 일정과 실제 방문이 다른 ${LTC.fmt(t.moves.length)}건</h4><p class="hint">체크한 것은 짜 둔 방문을 실제로 간 날로 옮깁니다. 체크를 빼면 짜 둔 방문은 그대로 두고 실제 방문을 따로 넣습니다.</p><div class="scroll cf-scroll"><table data-sort-keep><thead><tr><th scope="col">옮기기</th><th scope="col">수급자</th><th scope="col">짜 둔 일정</th><th scope="col">실제 방문(공단)</th></tr></thead><tbody>${t.moves.map((m) => `<tr><td><input type="checkbox" data-mv="${esc(m.key)}" aria-label="${esc(nm(m.cid))} 옮기기"${off.has(m.key) ? '' : ' checked'}></td><th scope="row" class="nw">${esc(nm(m.cid))}</th><td class="nw">${m.from.slice(0, 4)}.${md(m.from)} ${esc(sn(m.fromSid))}${m.sure ? ' <span class="pill warn">확정됨</span>' : ''}</td><td class="nw">${m.day.slice(0, 4)}.${md(m.day)} ${m.start} ${esc(sn(m.sid))}</td></tr>`).join('')}</tbody></table></div>` : ''}
      <div class="scroll cf-scroll"><table data-sort-keep><thead><tr><th scope="col">달</th><th scope="col" class="r">새로 확정</th><th scope="col" class="r">짜 둔 방문에 실제 시각</th><th scope="col" class="r">실제로 간 날로 옮김</th><th scope="col" class="r">실제로 간 직원에게 옮김</th><th scope="col" class="r">이미 확정됨</th></tr></thead>
      <tbody>${yms.map((ym) => { const x = t.by[ym]; return `<tr><th scope="row" class="nw">${LTC.ui.monthLabel(ym)}</th><td class="r">${n(x.add)}</td><td class="r">${n(x.fix)}</td><td class="r">${n(x.move)}</td><td class="r">${n(x.swap)}</td><td class="r">${n(x.same)}</td></tr>`; }).join('') || '<tr><td colspan="6">확정할 방문이 없습니다.</td></tr>'}</tbody></table></div>
      ${pv.sentOff || lost.length ? `<ul class="cl-todo">${pv.sentOff ? `<li>공단 화면에서 ‘미사용’인 전송 ${LTC.fmt(pv.sentOff)}건은 넣지 않습니다.</li>` : ''}${lost.map(([w, c]) => `<li class="warn">직원 명단에서 ‘${esc(w)}’ 한 사람을 정하지 못해 ${LTC.fmt(c)}건을 넣지 않습니다. 직원을 먼저 등록하세요.</li>`).join('')}</ul>` : ''}
      <p class="hint"><a href="${link('trip')}">가정방문 짜기</a>와 <a href="${link('trip')}?v=log">확정 일정표</a>에 들어갑니다. 같은 파일을 다시 올려도 두 번 들어가지 않습니다. 끝난 시각 없이 전송된 방문은 시작 시각에서 20분 뒤를 끝난 시각으로 적습니다.</p></section>`;
  }
  function visitCard(p) {
    if (!p || files.every((f) => f.who !== 'visits' || f.kind === 'sent' || f.kind === 'ratio')) return p && p.noClient.length ? `<ul class="cl-todo"><li class="warn">등록되지 않은 수급자 ${p.noClient.length}명의 방문은 넣지 않습니다 (${esc(p.noClient.slice(0, 5).join(', '))}${p.noClient.length > 5 ? ' 외' : ''}).</li></ul>` : '';
    const yms = Array.from(new Set(Object.keys(p.months).concat(Object.keys(p.fixed)))).sort();
    const warn = [p.noClient.length && `등록되지 않은 수급자 ${p.noClient.length}명의 방문은 넣지 않습니다 (${esc(p.noClient.slice(0, 5).join(', '))}${p.noClient.length > 5 ? ' 외' : ''}). 수급자 파일을 함께 올리세요.`,
      p.noStaff.length && `등록되지 않은 직원 ${p.noStaff.length}명은 담당 직원을 비워 둡니다 (${esc(p.noStaff.slice(0, 5).join(', '))}${p.noStaff.length > 5 ? ' 외' : ''}).`,
      p.fixedBad && `심사불능 ${p.fixedBad}건은 본인부담금에 넣지 않습니다.`].filter(Boolean);
    return `<section class="dcard cf-sec"><h3>방문 · 본인부담금</h3>
      <div class="scroll"><table><thead><tr><th scope="col">달</th><th scope="col" class="r">새 일정</th><th scope="col" class="r">기록함으로 바꿈</th><th scope="col" class="r">이미 있음</th><th scope="col" class="r">미사용 전송</th><th scope="col" class="r">상태 악화</th><th scope="col" class="r">확정 본인부담금</th></tr></thead>
      <tbody>${yms.map((ym) => { const m = p.months[ym] || { add: [], done: [], same: 0, unused: 0, worse: 0 }; return `<tr><th scope="row" class="nw">${LTC.ui.monthLabel(ym)}</th><td class="r">${LTC.fmt(m.add.length)}건</td><td class="r">${LTC.fmt(m.done.length)}건</td><td class="r">${LTC.fmt(m.same)}건</td><td class="r">${LTC.fmt(m.unused)}건</td><td class="r">${LTC.fmt(m.worse)}건</td><td class="r">${p.fixed[ym] ? `${Object.keys(p.fixed[ym]).length}명` : '–'}</td></tr>`; }).join('')}</tbody></table></div>
      ${p.visits.length ? `<p class="hint">사회복지사·시설장 방문 ${LTC.fmt(p.visits.length)}건은 달마다 방문 기록으로 남기고, 가장 늦은 날은 수급자의 ‘방문상담’ 날짜로 넣습니다.</p>` : ''}
      ${warn.length ? `<ul class="cl-todo">${warn.map((w) => `<li class="warn">${w}</li>`).join('')}</ul>` : ''}
      <p class="hint">방문은 <a href="${link('schedule')}">일정·기록</a>에, 확정 본인부담금은 <a href="${link('copay')}">본인부담금</a>에 들어갑니다. 급여 계산에 쓰는 실적은 바뀌지 않습니다.</p></section>`;
  }

  function table(title, list, who) {
    if (!list.length) return '';
    const on = (x) => x.state === 'fill' || (x.state === 'new' && addNew);
    const count = (s) => list.filter((x) => x.state === s).length;
    const rows = list.slice().sort((a, b) => Number(on(b)) - Number(on(a)) || a.rec.name.localeCompare(b.rec.name, 'ko'));
    return `<section class="dcard cf-sec"><h3>${title} · ${list.length}명</h3>
      <p class="cf-sum">${addNew && count('new') ? `<span class="pill ok">새로 추가 ${count('new')}명</span> ` : ''}<span class="pill warn">채움 ${count('fill')}명</span> <span class="pill gray">바뀔 것 없음 ${count('same')}명</span>${!addNew && count('new') ? ` <span class="pill gray">등록 안 됨 ${count('new')}명</span>` : ''}${count('many') ? ` <span class="pill err">확인 필요 ${count('many')}명</span>` : ''}</p>
      <div class="scroll cf-scroll"><table><thead><tr><th scope="col">이름</th><th scope="col">처리</th><th scope="col">채우는 항목</th><th scope="col">확인할 점</th></tr></thead>
      <tbody>${rows.map((x) => { const st = x.state === 'new' && addNew ? ['새로 추가', 'ok'] : STATE[x.state]; return `<tr${on(x) ? '' : ' class="cf-off"'}><th scope="row" class="nw">${esc(x.rec.name)}${x.rec.no ? `<span class="sub">${esc(x.rec.no)}</span>` : ''}</th><td class="nw"><span class="pill ${st[1]}">${st[0]}</span></td><td class="l">${on(x) ? esc(x.brings.join(', ')) : ''}</td><td class="l">${esc(x.notes.join(' · '))}</td></tr>`; }).join('')}</tbody></table></div></section>`;
  }

  start(() => {
    if (busy) { app.innerHTML = `${bar('공단 자료 올리기', '')}<section class="dcard"><p class="notice" id="nh-busy" role="status">${esc(busy)}</p><p class="hint">끝날 때까지 이 화면을 닫지 마세요.</p></section>`; return; }
    const { v, pv } = look();
    const n = v.clients.filter((x) => x.state === 'fill' || (x.state === 'new' && addNew)).length + v.staff.filter((x) => x.state === 'fill' || (x.state === 'new' && addNew)).length;
    const vn = pv ? Object.values(pv.months).reduce((a, m) => a + m.add.length + m.done.length, 0) + (pv.sent.length ? 0 : newVisits(pv)) + Object.keys(pv.fixed).reduce((a, ym) => a + newMoney(pv, ym), 0) + tripCount(pv.trip) : 0;
    const G = [['급여계약통보서', '급여계약통보서 → 급여계약내용 등록변경해지 → 전체목록', '등급, 생년월일, 계약일, 서류 대장의 이용계약서'], ['급여제공계획서 내역', '급여계약통보서 → 급여제공계획서', '인정번호, 등급, 생년월일, 인정 유효기간, 계약일, 계획 작성일, 서류 대장의 급여제공계획서'], ['수급자구분변경이력', '기타 → 엑셀다운로드', '인정번호, 본인부담 구분'], ['수급자 인정등급이력', '기타 → 엑셀다운로드', '인정번호, 등급, 생년월일, 인정 유효기간, 연락처, 계약일'], ['요양보호사정보', '기타 → 엑셀다운로드', '직원 생년월일, 입사일'], ['일정계획', '기타 → 엑셀다운로드', '일정·기록의 방문 일정'], ['RFID 전송내용', '기타 → 엑셀다운로드', '실제 방문과 한 일 기록, 사회복지사 방문상담 날짜'], ['서비스관리자 전송내역', 'RFID → 서비스관리자 전송내역', '사회복지사 방문일정의 확정 방문, 방문상담 날짜'], ['방문비율관리(제출)', '사회복지사 방문비율관리 화면의 출력', '전송내역과 같습니다. 직접 입력한 방문도 들어 있습니다'], ['청구확정내역', '기타 → 엑셀다운로드', '본인부담금의 확정 청구액'], ['요양요원 재가 단말기 목록', 'RFID → 단말기 통합관리', '직원 생년월일, 입사일, 휴대전화']];
    const guide = `<table class="bd v2 lk" data-sort-keep><thead><tr><th scope="col">파일</th><th scope="col">받는 곳</th><th scope="col">채워지는 것</th></tr></thead><tbody>${G.map((x) => `<tr><th scope="row">${x[0]}</th><td class="l">${x[1]}</td><td class="l">${x[2]}</td></tr>`).join('')}</tbody></table>`;
    const HELP = '<ul><li>달마다 나눠 받은 파일을 모두 한꺼번에 고르거나, 파일이나 폴더를 이 화면에 끌어다 놓아도 됩니다. 몇 년 치를 한 번에 올려도 됩니다.</li><li>지난 달 일정과 기록은 달마다 따로 보관하고, 그달을 열면 불러옵니다.</li><li>‘이미 적어 둔 내용도 바꾸기’를 끄면 빈 칸만 채웁니다.</li><li>이용이 끝난 수급자는 종결로, 근무가 끝난 직원은 퇴사로 들어갑니다. 다시 오면 ‘다시 이용 시작’과 ‘재입사’로 이어 갑니다.</li></ul>';
    app.innerHTML = `${bar('공단 자료 올리기', `<a class="btn" href="${link('claims')}">청구자료 올리기</a>`)}
      <div class="drop big line1"><p class="strong">장기요양정보시스템에서 받은 파일이나 폴더를 <span class="w-pc">여기에 끌어다 놓으세요</span><span class="w-ph">골라 올리세요</span></p><p class="hint">여러 파일, 여러 달을 한꺼번에 올려도 됩니다. 어떤 파일인지는 자동으로 알아봅니다. 파일은 이 컴퓨터에서만 읽습니다.</p><button type="button" class="btn main" id="nh-pick">파일 고르기</button><input type="file" id="nh-file" accept=".xlsx,.xls,.zip" multiple hidden></div>
      <div class="up-opt"><label class="check"><input type="checkbox" id="nh-over"${over ? ' checked' : ''}> 이미 적어 둔 내용도 공단 자료로 바꾸기</label><label class="check"><input type="checkbox" id="nh-new"${addNew ? ' checked' : ''}> 등록되지 않은 수급자와 직원도 새로 추가</label>${LTC.ui.help(HELP)}</div>
      ${files.length ? `<ul class="cl-todo plain">${files.map((f) => `<li>${f.names.length > 1 ? `파일 ${f.names.length}개` : esc(f.names[0])}: ${esc(f.label)} · ${LTC.fmt(f.rows)}줄${f.who === 'visits' ? '' : `, ${LTC.fmt(f.list.length)}명`}</li>`).join('')}</ul>` : ''}
      ${skipped.length ? `<ul class="cl-todo">${skipped.map((s) => `<li class="warn">${esc(s)}</li>`).join('')}</ul>` : ''}
      ${done ? `<ul class="cl-todo"><li>${esc(done)} <a href="${link('clients')}">수급자 관리</a> · <a href="${link('staff')}">직원 관리</a> · <a href="${link('schedule')}">일정·기록</a>에서 확인하세요.</li></ul>` : ''}
      ${files.length ? `<section class="dcard">${stop ? `<p class="notice error">${esc(stop)}</p>` : ''}<div class="actions"><button type="button" class="btn main" id="nh-go"${(n || vn) && !stop ? '' : ' disabled'}>${[n && `${n}명`, vn && `${pv.sent.length && vn === tripCount(pv.trip) ? '방문일정' : '방문·금액'} ${LTC.fmt(vn)}건`].filter(Boolean).join(' · ') || '새로'} 넣${n || vn ? '기' : '을 것 없음'}</button><button type="button" class="btn" id="nh-clear">닫기</button></div></section>` : LTC.ui.upLog.html('nhis', guide)}
      ${pv ? tripCard(pv) : ''}${visitCard(pv)}${table('수급자', v.clients, 'clients')}${table('직원', v.staff, 'staff')}`;
  });

  async function read(list) {
    if (busy) { toast('앞의 파일을 읽고 있습니다. 끝난 뒤 올려 주세요.'); return; }
    skipped = []; done = null; const lost = []; let i = 0;
    for (const file of list) {
      if (list.length > 3) await say(`파일을 읽는 중입니다 (${i += 1}/${list.length})`);
      try {
        const sheets = await LTC.sheet.readSheets(await file.arrayBuffer());
        const hit = sheets.map((s) => N.read(s.rows, today())).find(Boolean);
        if (!hit && LTC.up.inside !== true) lost.push(file);
        else if (!hit) skipped.push(`${file.name}: 알아보지 못한 파일입니다.`);
        else if (hit.other) skipped.push(`${file.name}: ${hit.other}.`);
        else picked = picked.filter((f) => !(f.kind === hit.kind && f.name === file.name)).concat(Object.assign(hit, { name: file.name }));
      } catch (err) { if (LTC.up.inside !== true) { lost.push(file); continue; } skipped.push(`${file.name}: ${err.friendly ? err.message : '파일을 읽지 못했습니다.'}`); }
    }
    files = N.join(picked); await ready(); render(); LTC.up.other(lost);
  }

  app.addEventListener('click', async (e) => {
    const t = e.target;
    if (t.id === 'nh-pick') { const f = document.getElementById('nh-file'); f.value = ''; f.click(); return; }
    if (t.id === 'nh-clear') { off.clear(); files = []; picked = []; skipped = []; cache = null; A.rest([LTC.ui.ym]); render(); return; }
    if (t.id !== 'nh-go') return;
    if (store.data.sample) {
      if (!await LTC.ui.ask('지금은 예시 자료입니다. 예시 자료에 공단 자료를 채울까요?')) return;
    }
    if (stop || busy) return; const old = monthsIn().filter((ym) => ym < A.edge() || A.at('visits', ym)), jobs = []; await say('넣는 중입니다');
    const before = JSON.stringify(store.data), r = N.apply(store.data, N.preview(files, store.data, over), { addNew }, store.id);
    const pl = N.planVisits(files, store.data, plansOf, store.id), tr = real(pl, store.id), trN = tripCount(tr);
    if (trN) { const t = store.data.trips = store.data.trips || T.blank(); t.plans = tr.plans; t.log = (t.log || []).concat(tr.log).slice(-3000); }
    const vr = N.applyVisits(store.data, pl, (ym) => store.monthOf(ym), (ym, m) => { if (old.includes(ym)) { const rows = m.plans; jobs.push(A.keepVisits(ym, rows)); } });
    let turned = 0; try { turned = LTC.clientFlow.scanCopay(store.data, (ym) => LTC.computeMonth(store.data, ym).bills, today(), LTC.COPAY); } catch (err) { turned = 0; }
    { const w = Object.keys(vr).length ? vr : {}; LTC.ui.upLog.add('nhis', Array.from(new Set(files.map((f) => f.label))).join(', '), files.reduce((a, f) => a + f.rows, 0), [r.add && `수급자 ${r.add}명 추가`, r.fix && `수급자 ${r.fix}명 채움`, r.staffAdd && `직원 ${r.staffAdd}명 추가`, r.staff && `직원 ${r.staff}명 채움`, w.add && `일정 ${LTC.fmt(w.add)}건`, w.done && `기록 ${LTC.fmt(w.done)}건`, w.fixed && `확정 본인부담금 ${w.fixed}명`, w.visits && `방문상담 ${w.visits}명`, trN && `방문일정 확정 ${LTC.fmt(trN)}건`].filter(Boolean).join(', ') || '새로 채운 것 없음'); }
    if (!store.save()) { await Promise.all(jobs); store.replaceAll(JSON.parse(before)); cache = null; busy = ''; render(); return; }
    let k = 0; if (jobs.length) { await say(`지난 달 기록을 보관하는 중입니다 (0/${jobs.length})`); await Promise.all(jobs.map((j) => j.then(() => { k += 1; say(`지난 달 기록을 보관하는 중입니다 (${k}/${jobs.length})`); }))); await A.flush(); store.save(); }
    const wait = A.left().length, sw = Object.keys(vr).length ? vr : {}; files = []; picked = []; cache = null; busy = ''; A.rest([LTC.ui.ym]);
    done = `넣었습니다: 수급자 ${r.add}명 추가, ${r.fix}명 채움 · 직원 ${r.staffAdd}명 추가, ${r.staff}명 채움${sw.add + sw.done + sw.fixed + sw.visits ? ` · 일정 ${LTC.fmt(sw.add)}건 추가, ${LTC.fmt(sw.done)}건 기록함, 확정 본인부담금 ${sw.fixed}명, 방문상담 ${sw.visits}명` : ''}${trN ? ` · 사회복지사 방문일정 확정 ${LTC.fmt(trN)}건` : ''}${turned + (sw.bent || 0) ? ` · 본인부담률 이력 ${turned + (sw.bent || 0)}명` : ''}.${wait ? ` 지난 달 기록 ${wait}개월은 아직 이 컴퓨터에만 있습니다. 서버에 로그인하면 저절로 올라갑니다.` : ''}`; render(); toast('공단 자료를 채웠습니다.');
  });
  app.addEventListener('change', (e) => {
    const t = e.target;
    if (t.id === 'nh-file' && t.files.length) { read([...t.files]); return; }
    if (t.dataset.mv) { if (t.checked) off.delete(t.dataset.mv); else off.add(t.dataset.mv); cache = null; render(); return; }
    if (t.id === 'nh-over') { over = t.checked; cache = null; render(); }
    if (t.id === 'nh-new') { addNew = t.checked; cache = null; render(); }
  });
})();
