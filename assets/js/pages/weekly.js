/* 주간 상태변화 기록: 요양보호사가 쓴 주간 기록을 수급자·주별로 받아 두고 확인한다 */
(() => {
  const LTC = window.LTC, { store } = LTC, W = LTC.weekly, X = LTC.autoWeek;
  const { app, bar, finder, esc, start, render, select, toast, empty, link } = LTC.ui;
  const today = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  const ST = { none: ['err', '미작성'], in: ['warn', '받음'], ok: ['ok', '확인함'] };
  let week = '', filt = 'all', sel = '';
  { const q = new URLSearchParams(location.search); if (q.get('sel')) sel = q.get('sel'); if (q.get('filt') === 'fix') filt = 'fix'; }
  /* 기록을 두는 곳: 로그인했으면 서버(이 컴퓨터에는 받아 둔 사본만), 아니면 이 브라우저 */
  const WS = LTC.cloud && LTC.cloud.weeklyStore, remote = !!(WS && WS.on);
  let mem = null, at = '', ready = !remote, readOnly = false, timer = 0, saving = Promise.resolve(), waiting = false;
  const recs = () => { if (remote) return mem || []; if (!Array.isArray(store.data.weekly)) store.data.weekly = []; return store.data.weekly; };
  const setRecs = (list) => { if (remote) mem = list; else store.data.weekly = list; };
  // 이 컴퓨터에 받아 두는 사본(다시 내려받지 않으려고). 못 써도 동작에는 지장이 없다
  const idb = (mode, fn) => new Promise((done) => { try { const o = indexedDB.open('ltc-pay-weekly', 1); o.onupgradeneeded = () => o.result.createObjectStore('kv'); o.onerror = () => done(null);
    o.onsuccess = () => { try { const tx = o.result.transaction('kv', mode), q = fn(tx.objectStore('kv')); tx.oncomplete = () => done(q && q.result); tx.onerror = () => done(null); } catch (e) { done(null); } }; } catch (e) { done(null); } });
  const cacheKey = () => `weekly:${LTC.cloud.state.email}`;
  async function flush() {
    waiting = false;
    if (readOnly) { toast('서버에 이어지지 않아 저장하지 못했습니다. 인터넷을 확인하고 화면을 새로 고쳐 주세요.'); return false; }
    let r = await WS.save(mem, at);
    if (r.fail || r.conflict) { const st = await WS.stamp(); if (st.none) { await LTC.cloud.saveNow(); r = await WS.save(mem, ''); } }
    if (r.conflict) { toast('다른 기기에서 기록이 바뀌어 저장하지 못했습니다. 최신 기록을 다시 불러왔으니 방금 한 일을 다시 해 주세요.'); setTimeout(boot, 0); return false; }
    if (r.fail) { toast('서버에 저장하지 못했습니다. 인터넷을 확인하고 다시 해 보세요. 화면을 닫으면 방금 바꾼 내용이 사라집니다.'); waiting = true; return false; }
    at = r.at; idb('readwrite', (s) => s.put({ at, list: mem }, cacheKey()));
    return true;
  }
  // 저장: 서버에 둘 때는 잠깐 모았다가 올린다(now면 바로)
  function commit(now) {
    if (!remote) return store.save();
    waiting = true; clearTimeout(timer);
    const go = () => { saving = saving.then(flush); return saving; };
    if (now) return go();
    timer = setTimeout(go, 1200);
    return true;
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && remote && waiting && !readOnly) { clearTimeout(timer); saving = saving.then(flush); } });
  window.addEventListener('beforeunload', (e) => { if (remote && waiting) { e.preventDefault(); e.returnValue = ''; } });
  // 서버에서 기록을 불러온다. 바뀐 것이 없으면 이 컴퓨터에 받아 둔 사본을 쓴다
  async function boot() {
    const cached = await idb('readonly', (s) => s.get(cacheKey())), st = await WS.stamp();
    readOnly = false;
    if (st.fail) { mem = cached ? cached.list : []; at = cached ? cached.at : ''; readOnly = true; toast(cached ? '서버에 이어지지 않아 이 컴퓨터에 받아 둔 기록을 보여 줍니다. 지금은 고칠 수 없습니다.' : '서버에서 주간 기록을 불러오지 못했습니다. 인터넷을 확인하고 새로 고쳐 주세요.'); }
    else if (cached && cached.at === st.at && st.at) { mem = cached.list; at = cached.at; }
    else { try { const got = await WS.load(); mem = got.list; at = got.at; idb('readwrite', (s) => s.put({ at, list: mem }, cacheKey())); } catch (e) { mem = cached ? cached.list : []; at = cached ? cached.at : ''; readOnly = true; toast(e.message); } }
    // 예전에 급여 자료 안에 함께 두던 기록은 서버 칸으로 옮기고 그 자리에서는 지운다
    const old = Array.isArray(store.data.weekly) ? store.data.weekly : [];
    let moved = 0; const changed = !readOnly && W.fillWritten(mem) > 0;
    if (old.length && !readOnly) { const ids = new Set(mem.map((r) => r.id)), keys = new Set(mem.map((r) => `${r.clientId}|${r.week}`)); old.forEach((r) => { if (r && r.id && !ids.has(r.id) && !keys.has(`${r.clientId}|${r.week}`)) { mem.push(r); moved += 1; } }); }
    if ((moved || changed) && !(await commit(true))) { ready = true; render(); return; }
    if (old.length && !readOnly) { delete store.data.weekly; store.save(); if (moved) toast(`주간 기록 ${moved}건을 서버 보관 자리로 옮겼습니다.`); }
    ready = true; render();
  }
  const lastOf = (id, w) => W.history(recs(), id).find((r) => r.week < w) || null, fixOf = (r) => (r && W.count(r.text) ? X.check(r, lastOf(r.clientId, r.week)) : []);
  let shownIds = []; const order = () => shownIds;
  const staffName = (id) => (store.data.staff.find((s) => s.id === id) || {}).name || '';

  start(() => {
    if (!week) { week = W.weekOf(today()); if (!remote && W.fillWritten(recs())) store.save(); }   // 글 머리에 적힌 작성일을 한 번 채운다
    if (!ready) { app.innerHTML = `${bar('주간 상태변화 기록', '')}<p class="hint">서버에서 주간 기록을 불러오는 중입니다.</p><dialog id="dlg"></dialog>`; return; }
    const all = recs(), clients = store.data.clients.slice().sort((a, b) => a.name.localeCompare(b.name, 'ko')), s = W.summary(clients, all, week, store.data);
    const fixes = new Map(s.rows.map((x) => [x.client.id, fixOf(x.record)])), fixN = s.rows.filter((x) => fixes.get(x.client.id).length).length, shown = s.rows.filter((x) => filt === 'all' || (filt === 'fix' ? fixes.get(x.client.id).length : x.state === filt)); { const rk = (x) => (x.client.id === sel ? 0 : x.state === 'none' ? 1 : 2); shown.sort((a, b) => rk(a) - rk(b)); } // 보던 분, 안 쓴 분 먼저 shownIds = shown.map((x) => x.client.id);
    const chips = [['all', `전체 (${s.total})`], ['none', `미작성 (${s.none})`], ['in', `받음 (${s.wait})`], ['ok', `확인함 (${s.ok})`], ['fix', `보완 필요 (${fixN})`]].map(([k, label]) => `<button type="button" class="btn small" data-wfilt="${k}" aria-pressed="${filt === k}">${label}</button>`).join('');
    const c = clients.find((x) => x.id === sel), hist = c ? W.history(all, c.id) : [];
    app.innerHTML = `${bar('주간 상태변화 기록', `${LTC.cloud && LTC.cloud.state.on && !store.data.sample ? '<button type="button" class="btn" id="wk-pull">기록지에서 가져오기</button>' : ''}` + '<button type="button" class="btn" id="wk-print">기록지 인쇄</button><button type="button" class="btn main" id="wk-up">기록 파일 올리기</button>')}<input type="file" id="wk-file" accept=".csv,.xlsx,.xls,.txt,.zip" multiple hidden>
      <div class="actions wk-nav"><button type="button" class="btn" data-wshift="-1">이전 주</button><b class="wk-week">${esc(W.label(week))}${week === W.weekOf(today()) ? ' <span class="pill ok">금주</span>' : ''}</b><button type="button" class="btn" data-wshift="1">다음 주</button>${week === W.weekOf(today()) ? '' : '<button type="button" class="btn" data-wshift="0">금주로</button>'}</div>
      ${clients.length ? `
      <div data-list class="wk-bar"><div class="head"><div class="actions"><span class="chips" role="group" aria-label="골라 보기">${chips}</span></div><div class="actions">${finder('weekly', '이름 찾기')}</div></div>
      <div class="scroll bd-wrap wk-tab"><table><thead><tr><th scope="col">수급자</th><th scope="col">상태</th><th scope="col">작성자</th><th scope="col">작성일</th><th scope="col">최종 기록</th><th scope="col" class="r">글자 수</th><th scope="col"><span class="sr">처리</span></th></tr></thead>
      <tbody>${shown.map((x) => { const r = x.record, n = r ? W.count(r.text) : 0; return `<tr data-name="${esc(x.client.name)}"><th scope="row" class="nw"><button type="button" class="link" data-wsel="${x.client.id}">${esc(x.client.name)}</button></th><td class="nw"><span class="pill ${ST[x.state][0]}">${ST[x.state][1]}</span>${r && r.checked ? `<span class="sub">${esc(r.checked)}</span>` : ''}</td><td class="nw">${r ? esc(staffName(r.staffId)) || '–' : '–'}</td><td class="nw">${r && r.written ? esc(r.written) : '–'}</td><td class="wk-text">${r ? `${esc(r.text)}${fixes.get(x.client.id).length ? `<span class="wk-why">${fixes.get(x.client.id).map((q) => `<i>${esc(q.t)}</i>`).join('')}</span>` : ''}` : '<span class="hint">아직 받은 기록이 없습니다.</span>'}</td><td class="r${n && (n < W.MIN || n > W.MAX) ? ' neg' : ''}">${n || '–'}</td>
        <td class="r nw"><button type="button" class="link" data-wedit="${x.client.id}">${r ? '보기' : '기록 넣기'}<span class="sr"> ${esc(x.client.name)}</span></button>${x.state === 'in' ? ` <button type="button" class="btn small" data-wok="${r.id}">확인함</button>` : x.state === 'ok' ? ` <button type="button" class="link" data-wundo="${r.id}">확인 취소</button>` : ''}</td></tr>`; }).join('') || '<tr><td colspan="7">해당하는 수급자가 없습니다.</td></tr>'}</tbody></table></div></div>
      <details class="wk-how"><summary>기록을 받는 방법</summary><ul><li>${remote ? '주간 기록은 서버에만 저장합니다. 이 컴퓨터에는 빨리 열려고 받아 둔 사본만 있습니다.' : '로그인하지 않아 주간 기록을 이 브라우저에만 저장합니다. 설정에서 로그인하면 서버에 저장합니다.'}</li><li>로그인해 두면 이 화면을 열 때 기록지 시스템에서 이번 주와 지난주 기록을 알아서 가져옵니다. ‘기록지에서 가져오기’는 보고 있는 주까지 함께 가져옵니다.</li><li>‘기록 파일 올리기’에는 기록지 시스템에서 내보낸 파일(CSV)과 케어포 ‘상태변화 기록지’ 엑셀(.xls)을 여러 개 함께 올릴 수 있습니다. 이미 다른 내용이 있는 주는 나란히 보여 주니 건마다 고르면 됩니다.</li><li>‘기록지 인쇄’는 보고 있는 주가 든 달의 기록을 수급자마다 한 장씩 인쇄합니다. 이름을 눌러 둔 수급자가 있으면 그 사람만 인쇄합니다.</li><li>최종 기록은 ${W.MIN}~${W.MAX}자가 알맞습니다. 이용이 끝난 수급자는 목록에서 빠집니다.</li></ul></details>
      ${c ? `<section class="dcard wk-hist"><h3>${esc(c.name)} · 주차별 기록 ${hist.length}건</h3>${hist.length ? `<ol class="flowlog">${hist.map((r) => `<li><b>${esc(W.label(r.week))}</b> <span class="pill ${ST[W.statusOf(r)][0]}">${ST[W.statusOf(r)][1]}</span> <span class="hint">${esc(staffName(r.staffId))}${r.written ? ` · 작성일 ${esc(r.written)}` : ''}</span><p>${esc(r.text)}</p>${r.raw ? `<p class="hint">요양보호사 입력 원문: ${esc(r.raw)}</p>` : ''}</li>`).join('')}</ol>` : '<p class="hint">받은 기록이 없습니다.</p>'}</section>` : ''}` : empty(`먼저 <a href="${link('clients')}">수급자</a>를 등록하세요.`)}
      <dialog id="dlg" aria-labelledby="dlg-title"></dialog>`;
  });

  /* 기록 한 건: 왼쪽 원문, 오른쪽 최종 기록, 아래에 보완할 것과 이어 쓸 기록. ids는 이전 분·다음 분으로 넘길 차례 */
  function open(cid, ids) {
    const all = recs(), c = store.data.clients.find((x) => x.id === cid), old = W.find(all, cid, week), dlg = document.getElementById('dlg'), list = ids || order(), at0 = list.indexOf(cid), last = lastOf(cid, week);
    if (!c) return;
    const staff = [['', '작성자 고르기']].concat(store.data.staff.filter((s) => !s.leave || s.leave >= week).sort((a, b) => a.name.localeCompare(b.name, 'ko')).map((s) => [s.id, s.name]));
    dlg.classList.remove('big');
    dlg.innerHTML = `<form method="dialog" class="wk-one" novalidate><div class="body"><h2 id="dlg-title">${esc(c.name)} 상태변화기록 <small>${esc(W.label(week))}</small></h2>
      <div class="wk-top"><label>작성일 <input type="date" name="written" value="${esc(old ? old.written || '' : today())}"></label><label>작성자 ${select(staff, old ? old.staffId || '' : '', { name: 'staffId' })}</label>${at0 >= 0 && list.length > 1 ? `<span class="wk-go"><span>${at0 + 1} / ${list.length}명</span><button type="button" class="btn small" data-wgo="-1"${at0 ? '' : ' disabled'}>이전 분</button><button type="button" class="btn small" data-wgo="1"${at0 < list.length - 1 ? '' : ' disabled'}>다음 분</button></span>` : ''}</div>
      <div class="wk-two"><section><h3>요양보호사 원문<button type="button" class="link" id="wk-rawed"${old && old.raw ? '' : ' hidden'}>고치기</button></h3><div class="wk-raw" id="wk-rawv"${old && old.raw ? '' : ' hidden'}></div><textarea name="raw" rows="8" aria-label="요양보호사 원문" placeholder="원문이 있으면 여기에 붙여 넣으세요"${old && old.raw ? ' hidden' : ''}>${esc(old ? old.raw || '' : '')}</textarea></section>
        <section><h3>최종 기록<button type="button" class="btn small" id="wk-make">원문으로 글 만들기</button></h3><textarea name="text" rows="8" aria-label="최종 기록" placeholder="복사한 글을 여기에 붙여 넣으세요">${esc(old ? old.text : '')}</textarea><p class="wk-cnt"><span id="wk-n"></span></p></section></div>
      <div id="wk-fix"></div>${last ? `<details class="wk-last"><summary>지난 기록 (${esc(W.label(last.week))})</summary><p>${esc(last.text)}</p></details>` : ''}
      <label class="check wk-okc"><input type="checkbox" name="ok"${old && old.checked ? ' checked' : ''}> <span>읽어 보고 확인했습니다 <span class="hint">저장하면 '확인함'으로 바뀝니다</span></span></label></div>
      <div class="foot">${old ? '<button type="button" class="btn danger" id="wk-del">지우기</button>' : ''}<button type="submit" class="btn main">저장</button>${at0 >= 0 && at0 < list.length - 1 ? '<button type="submit" class="btn" data-wnext>저장하고 다음 분</button>' : ''}<button type="button" class="btn" id="wk-cancel">닫기</button></div></form>`;
    dlg.querySelector('form').paper = () => (old && LTC.papers ? LTC.papers.weeklySheet(c, W.monthRows([old], cid, week.slice(0, 7)), store.data) : '');
    if (old && LTC.steps) { const l = W.history(all, cid); dlg.querySelector('form').steps = LTC.steps(l, l.indexOf(old), (x) => W.label(x.week), (x) => { week = x.week; LTC.ui.renderNow(); open(cid, list); }); }
    const form = dlg.querySelector('form'), f = (n) => form.elements.namedItem(n), $ = (q) => form.querySelector(q); let dirty = false;
    const now = () => ({ text: f('text').value.trim(), raw: f('raw').value.trim() });
    const look = () => { const r = now(), n = W.count(r.text), l = X.check(r, last), pads = r.text || r.raw ? X.padsFor(r.text) : [], nx = X.nexts(r);
      $('#wk-n').textContent = `${n}자 / ${W.MIN}자`; $('#wk-n').className = n >= W.MIN && n <= W.MAX ? 'ok' : n ? 'no' : ''; $('#wk-rawv').innerHTML = X.marks(r.raw).map(([t, on]) => (on ? `<mark>${esc(t)}</mark>` : esc(t))).join(''); $('#wk-make').hidden = !r.raw;
      $('#wk-fix').innerHTML = `${l.length ? `<section><h3>보완할 것</h3><ul class="wk-l">${l.map((x) => `<li>${esc(x.d)}</li>`).join('')}</ul></section>` : ''}${pads.length && (n < W.MIN || l.length) ? `<section><h3>이번 주에 본 것 더하기 <small>누르면 최종 기록 끝에 한 문장이 붙습니다</small></h3><div class="wk-pads">${pads.map((p) => `<div><b>${p.name}</b><span>${p.opts.map((o, i) => `<button type="button" class="btn small" data-wpad="${p.id}" data-i="${i}">${esc(o[0])}</button>`).join('')}</span></div>`).join('')}</div></section>` : ''}${nx.length ? `<section><h3>이어 쓰기 <small>필요할 때만 쓰세요</small></h3><div class="wk-nx">${nx.map((k) => `<button type="button" class="btn small" data-wnx="${k}">${X.NEXT[k]}</button>`).join('')}</div></section>` : ''}`; };
    const leave = async () => !dirty || LTC.ui.ask('저장하지 않은 내용이 있습니다. 저장하지 않고 넘어갈까요?');
    const save = () => { const r = now(); if (!r.text) { toast('최종 기록을 넣어 주세요.'); f('text').focus(); return false; } const next = { staffId: f('staffId').value, written: f('written').value, text: r.text, raw: r.raw, checked: f('ok').checked ? (old && old.checked) || today() : '' }; if (old) Object.assign(old, next); else all.push(Object.assign({ id: store.id(), clientId: cid, week, at: today() }, next)); commit(); dirty = false; return true; };
    form.addEventListener('input', (e) => { dirty = true; if (e.target.name === 'text' || e.target.name === 'raw') look(); });
    f('text').addEventListener('paste', () => setTimeout(() => { const p = W.split(f('text').value); if (p.raw) { f('text').value = p.text; if (!f('raw').value) f('raw').value = p.raw; } look(); }));
    form.addEventListener('click', async (e) => {
      const t = e.target, d = t.dataset;
      if (t.id === 'wk-cancel') { dlg.close(); return; }
      if (t.id === 'wk-rawed') { t.hidden = true; $('#wk-rawv').hidden = true; f('raw').hidden = false; f('raw').focus(); return; }
      if (t.id === 'wk-make') { const made = X.make(f('raw').value); if (!made) { toast('원문이 없습니다.'); return; } if (f('text').value.trim() && f('text').value.trim() !== made && !(await LTC.ui.ask('지금 최종 기록이 원문으로 만든 글로 바뀝니다. 바꿀까요?'))) return; f('text').value = made; dirty = true; look(); return; }
      if (d.wpad) { f('text').value = X.add(f('text').value, d.wpad, Number(d.i)); dirty = true; look(); return; }
      if (d.wgo) { if (await leave()) open(list[at0 + Number(d.wgo)], list); return; }
      if (d.wnx) { if (dirty && !save()) return; if (remote && !(await commit(true))) return; try { sessionStorage.setItem('ltc-carry', JSON.stringify({ sel: cid, type: d.wnx, text: d.wnx === 'consult' ? now().text : '' })); } catch (err) { /* 못 넘기면 빈 창이 열린다 */ } location.href = link(`clients?sel=${encodeURIComponent(cid)}&tab=${d.wnx === 'consult' ? 'case' : 'assess'}&write=${d.wnx}`); return; }
      if (t.id === 'wk-del') { if (!(await LTC.links.ask({ title: `${(store.data.clients.find((c) => c.id === old.clientId) || {}).name || ''} ${old.week} 주 기록을 지울까요?`, sections: LTC.links.any(store.data, old) }))) return; setRecs(all.filter((r) => r !== old)); commit(); dlg.close(); render(); toast('기록을 지웠습니다.'); }
    });
    form.addEventListener('submit', (e) => { e.preventDefault(); if (!save()) return; toast('기록을 저장했습니다.'); render(); if (e.submitter && e.submitter.hasAttribute('data-wnext')) { setTimeout(() => open(list[at0 + 1], list), 60); return; } dlg.close(); });
    look(); if (!dlg.open) dlg.showModal();
  }

  /* 상태변화 기록지를 수급자마다 한 장씩 인쇄한다. 수급자를 골라 두었으면 그 사람부터 */
  function paper() {
    const all = recs(), had = new Set(all.flatMap((r) => [r.week.slice(0, 7), W.shift(r.week, 1).slice(0, 7)])), months = Array.from(had).filter((m) => store.data.clients.some((c) => W.monthRows(all, c.id, m).length)).sort().reverse(), at = week.slice(0, 7), name = (m) => LTC.ui.monthLabel(m);
    LTC.print.open({ title: '상태변화 기록지 인쇄', start: { ym: months.includes(at) ? at : months[0], who: sel || '' },
      fields: (v) => { const l = store.data.clients.filter((c) => W.monthRows(all, c.id, v.ym || at).length).sort((a, b) => a.name.localeCompare(b.name, 'ko')); return [['ym', '달', (months.length ? months : [at]).map((m) => [m, name(m)])], ['who', '수급자', [['', '전체']].concat(l.map((c) => [c.id, c.name]))]]; },
      jobs: (v) => store.data.clients.filter((c) => !v.who || c.id === v.who).sort((a, b) => a.name.localeCompare(b.name, 'ko')).map((c) => [c, W.monthRows(all, c.id, v.ym)]).filter((x) => x[1].length).map(([c, rows]) => () => LTC.papers.weeklySheet(c, rows, store.data)),
      none: (v) => `${name(v.ym)}에 쓴 기록이 없습니다. 다른 달을 골라 주세요.` });
  }
  async function upload(files) {
    let items = [], bad = []; const lost = [];
    for (const file of files) {
      let got = null;
      try { const buf = await file.arrayBuffer(), sheets = LTC.xlsRead.isXls(buf) ? LTC.xlsRead.read(buf) : await LTC.sheet.readSheets(buf);
        got = W.parseCarefor(sheets);
        if (!got) for (const s of sheets) { got = W.parseExport(s.rows, week); if (got) break; }
      } catch (err) { got = null; }
      if (got) items = items.concat(got); else { bad.push(file.name); lost.push(file); }
    }
    if (LTC.up.other(lost)) { bad = []; if (!items.length) return; }
    const failed = bad.length ? ` 읽지 못한 파일 ${bad.length}개: ${bad.join(', ')}.` : '';
    if (!items.length) { toast(bad.length ? `수급자 이름과 기록 칸을 찾지 못했습니다. 케어포 상태변화 기록지나 기록지 시스템에서 내보낸 파일인지 확인하세요.${files.length > 1 ? failed : ''}` : '파일에 기록이 없습니다.'); return; }
    const r = W.merge(recs(), items, store.data.clients, store.data.staff, store.id, today());
    setRecs(r.list); commit(true);
    const msg = `${files.length > 1 ? `파일 ${files.length - bad.length}개에서 ` : ''}새로 ${r.add}건을 넣었습니다. 같은 내용 ${r.same}건${r.dated ? `(작성일 ${r.dated}건 채움)` : ''}.${r.unknown.length ? ` 수급자 명단에서 찾지 못한 이름 ${r.unknown.length}명은 넣지 않았습니다.` : ''}${failed}`;
    if (r.conflicts.length) compare(r.conflicts, msg); else { render(); toast(msg); }   // 창을 띄울 때는 닫은 뒤에 화면을 다시 그린다
  }
  /* 기록지 시스템에서 바로 가져오기. quiet: 화면을 열 때 알아서 하는 경우(새 기록만 넣고 창은 띄우지 않는다) */
  let pulling = false;
  const HOLD = 'ltc-weekly-hold', held = () => Date.now() < Number(localStorage.getItem(HOLD) || 0);   // 로그인이 거절되면 여섯 시간은 알아서 다시 하지 않는다. 틀린 비밀번호로 되풀이하면 기록지 시스템이 잠근다
  async function pull(quiet) {
    if (pulling || !ready || readOnly || !LTC.cloud || !LTC.cloud.state.on || store.data.sample) return;
    if (quiet && held()) return;
    pulling = true;
    const now = W.weekOf(today()), weeks = Array.from(new Set([now, W.shift(now, -1)].concat(quiet ? [] : [week])));
    try {
      if (quiet && !(await LTC.cloud.weekly({ action: 'status' })).ready) return;
      const got = await LTC.cloud.weekly({ action: 'pull', weeks }); localStorage.removeItem(HOLD);
      const items = (got.items || []).map((x) => ({ name: x.recipient, staff: x.caregiver, week: x.week, raw: x.raw, text: x.text, written: x.week }));   // 작성일은 작성 주차
      const r = W.merge(recs(), items, store.data.clients, store.data.staff, store.id, today());
      if (r.add || r.dated) { setRecs(r.list); commit(true); }
      const msg = `기록지 시스템에서 ${items.length}건을 읽어 새로 ${r.add}건을 넣었습니다.${r.unknown.length ? ` 수급자 명단에서 찾지 못한 이름 ${r.unknown.length}명은 넣지 않았습니다.` : ''}`;
      if (quiet) { if (r.add) { render(); toast(`${msg}${r.conflicts.length ? ` 내용이 다른 ${r.conflicts.length}건은 ‘기록지에서 가져오기’를 누르면 견줘 볼 수 있습니다.` : ''}`); } }
      else if (r.conflicts.length) compare(r.conflicts, msg); else { render(); toast(msg); }
    } catch (err) { const m = err.message || ''; if (/\((401|429)\)/.test(m)) localStorage.setItem(HOLD, String(Date.now() + 6 * 3600000)); if (!quiet) toast(/\(401\)/.test(m) ? '서버에 등록한 기록지 관리자 비밀번호가 맞지 않아 가져오지 못했습니다. 비밀번호를 다시 등록해 주세요.' : /\(429\)/.test(m) ? '비밀번호가 여러 번 맞지 않아 기록지 시스템이 잠시 막았습니다. 15분 뒤에 다시 눌러 주세요.' : m || '기록지 시스템에서 가져오지 못했습니다.'); } finally { pulling = false; }
  }
  if (remote) boot().then(() => pull(true)); else setTimeout(() => pull(true), 1500);   // 화면을 열면 이번 주와 지난주 기록을 알아서 가져온다
  /* 이미 있는 기록과 내용이 다를 때: 나란히 보여 주고 어느 쪽을 둘지 고르게 한다 */
  function compare(list, msg) {
    const dlg = document.getElementById('dlg');
    dlg.classList.add('big');
    dlg.innerHTML = `<form method="dialog" novalidate><div class="body"><h2 id="dlg-title">이미 있는 기록과 다른 ${list.length}건</h2>
      <p class="hint">${esc(msg)} 아래 기록은 같은 수급자·같은 주에 이미 다른 내용이 있습니다. 글자 수가 많은 쪽을 미리 골라 두었습니다(글자 수가 같으면 기존 기록). 건마다 살펴보고 바꿀 것만 바꾸세요.</p>
      <div class="actions"><button type="button" class="btn small" data-all="old">모두 기존 기록 유지</button><button type="button" class="btn small" data-all="new">모두 새 자료로 바꾸기</button></div>
      <div class="wk-cmp">${list.map((k, i) => { const nw = W.count(k.next.text) > W.count(k.old.text); return `<fieldset><legend>${esc(k.name)} · ${esc(W.label(k.week))}</legend>
        <label><input type="radio" name="p${i}" value="old"${nw ? '' : ' checked'}> <b>기존 기록</b> <span class="hint">${esc(staffName(k.old.staffId))}${k.old.checked ? ' · 확인함' : ''}${k.old.written ? ` · 작성일 ${esc(k.old.written)}` : ''} · ${W.count(k.old.text)}자</span><p>${esc(k.old.text)}</p></label>
        <label><input type="radio" name="p${i}" value="new"${nw ? ' checked' : ''}> <b>새 자료</b> <span class="hint">${esc(staffName(k.next.staffId) || k.next.staff)}${k.next.written ? ` · 작성일 ${esc(k.next.written)}` : ''} · ${W.count(k.next.text)}자</span><p>${esc(k.next.text)}</p></label></fieldset>`; }).join('')}</div></div>
      <div class="foot"><button type="button" class="btn" id="wk-cancel">모두 그대로 두고 닫기</button><button type="submit" class="btn main">고른 대로 저장</button></div></form>`;
    const form = dlg.querySelector('form');
    form.addEventListener('click', (e) => {
      if (e.target.id === 'wk-cancel') { dlg.close(); render(); }
      const a = e.target.dataset.all; if (a) form.querySelectorAll(`input[value="${a}"]`).forEach((x) => { x.checked = true; });
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const ids = list.filter((k, i) => form.elements.namedItem(`p${i}`).value === 'new').map((k) => k.id);
      setRecs(W.resolve(recs(), list, ids)); commit(true); dlg.close(); render();
      toast(`${ids.length}건을 새 자료로 바꾸고 ${list.length - ids.length}건은 기존 기록을 두었습니다.`);
    });
    dlg.addEventListener('cancel', () => setTimeout(render), { once: true });
    dlg.showModal();
  }
  app.addEventListener('change', (e) => { if (e.target.id === 'wk-file' && e.target.files.length) upload(Array.from(e.target.files)); });
  app.addEventListener('click', (e) => {
    if (e.target.id === 'wk-print') { paper(); return; }
    if (e.target.id === 'wk-pull') { toast('기록지 시스템에서 가져오는 중입니다.'); pull(false); return; }
    if (e.target.id === 'wk-up') { const f = document.getElementById('wk-file'); f.value = ''; f.click(); return; }
    const b = e.target.closest('[data-wshift], [data-wfilt], [data-wsel], [data-wedit], [data-wok], [data-wundo]');
    if (!b) return;
    const d = b.dataset, all = recs();
    if (d.wedit) { open(d.wedit); return; }
    if (d.wshift !== undefined) week = d.wshift === '0' ? W.weekOf(today()) : W.shift(week, Number(d.wshift));
    else if (d.wfilt) filt = d.wfilt;
    else if (d.wsel) sel = sel === d.wsel ? '' : d.wsel;
    else { const r = all.find((x) => x.id === (d.wok || d.wundo)); if (r) { r.checked = d.wok ? today() : ''; commit(); toast(d.wok ? '확인함으로 표시했습니다.' : '확인을 취소했습니다.'); } }
    render();
  });
})();
