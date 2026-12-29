/* 주간 상태변화 기록: 요양보호사가 쓴 주간 기록을 수급자·주별로 받아 두고 확인한다 */
(() => {
  const LTC = window.LTC, { store } = LTC, W = LTC.weekly;
  const { app, bar, finder, esc, start, render, select, toast, empty, link } = LTC.ui;
  const today = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  const ST = { none: ['err', '미작성'], in: ['warn', '받음'], ok: ['ok', '확인함'] };
  let week = '', filt = 'all', sel = '';
  { const q = new URLSearchParams(location.search); if (q.get('sel')) sel = q.get('sel');  }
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
  const staffName = (id) => (store.data.staff.find((s) => s.id === id) || {}).name || '';

  start(() => {
    if (!week) { week = W.weekOf(today()); if (!remote && W.fillWritten(recs())) store.save(); }   // 글 머리에 적힌 작성일을 한 번 채운다
    if (!ready) { app.innerHTML = `${bar('주간 상태변화 기록', '')}<p class="hint">서버에서 주간 기록을 불러오는 중입니다.</p><dialog id="dlg"></dialog>`; return; }
    const all = recs(), clients = store.data.clients.slice().sort((a, b) => a.name.localeCompare(b.name, 'ko')), s = W.summary(clients, all, week);
    const shown = s.rows.filter((x) => filt === 'all' || x.state === filt);
    const chips = [['all', `전체 (${s.total})`], ['none', `미작성 (${s.none})`], ['in', `받음 (${s.wait})`], ['ok', `확인함 (${s.ok})`]].map(([k, label]) => `<button type="button" class="btn small" data-wfilt="${k}" aria-pressed="${filt === k}">${label}</button>`).join('');
    const c = clients.find((x) => x.id === sel), hist = c ? W.history(all, c.id) : [];
    app.innerHTML = `${bar('주간 상태변화 기록', `${LTC.cloud && LTC.cloud.state.on && !store.data.sample ? '<button type="button" class="btn" id="wk-pull">기록지에서 가져오기</button>' : ''}` + '<button type="button" class="btn" id="wk-print">기록지 인쇄</button><button type="button" class="btn main" id="wk-up">기록 파일 올리기</button>')}<input type="file" id="wk-file" accept=".csv,.xlsx,.xls,.txt,.zip" multiple hidden>
      <div class="actions wk-nav"><button type="button" class="btn" data-wshift="-1">이전 주</button><b class="wk-week">${esc(W.label(week))}${week === W.weekOf(today()) ? ' <span class="pill ok">금주</span>' : ''}</b><button type="button" class="btn" data-wshift="1">다음 주</button>${week === W.weekOf(today()) ? '' : '<button type="button" class="btn" data-wshift="0">금주로</button>'}</div>
      ${clients.length ? `${LTC.ui.kpis([['받을 수급자', `${s.total}명`], ['미작성', `${s.none}명`, '', s.none ? 'neg' : ''], ['받음 · 확인 전', `${s.wait}건`], ['확인함', `${s.ok}건`, '', 'teal']])}
      <div data-list><div class="head"><div class="actions"><span class="chips" role="group" aria-label="골라 보기">${chips}</span></div><div class="actions">${finder('weekly', '이름 찾기')}</div></div>
      <div class="scroll"><table><thead><tr><th scope="col">수급자</th><th scope="col">상태</th><th scope="col">작성자</th><th scope="col">작성일</th><th scope="col">최종 기록</th><th scope="col" class="r">글자 수</th><th scope="col"><span class="sr">처리</span></th></tr></thead>
      <tbody>${shown.map((x) => { const r = x.record, n = r ? W.count(r.text) : 0; return `<tr data-name="${esc(x.client.name)}"><th scope="row" class="nw"><button type="button" class="link" data-wsel="${x.client.id}">${esc(x.client.name)}</button></th><td class="nw"><span class="pill ${ST[x.state][0]}">${ST[x.state][1]}</span>${r && r.checked ? `<span class="sub">${esc(r.checked)}</span>` : ''}</td><td class="nw">${r ? esc(staffName(r.staffId)) || '–' : '–'}</td><td class="nw">${r && r.written ? esc(r.written) : '–'}</td><td class="wk-text">${r ? esc(r.text) : '<span class="hint">아직 받은 기록이 없습니다.</span>'}</td><td class="r${n && (n < W.MIN || n > W.MAX) ? ' neg' : ''}">${n || '–'}</td>
        <td class="r nw"><button type="button" class="link" data-wedit="${x.client.id}">${r ? '고치기' : '기록 넣기'}<span class="sr"> ${esc(x.client.name)}</span></button>${x.state === 'in' ? ` <button type="button" class="btn small" data-wok="${r.id}">확인함</button>` : x.state === 'ok' ? ` <button type="button" class="link" data-wundo="${r.id}">확인 취소</button>` : ''}</td></tr>`; }).join('') || '<tr><td colspan="7">해당하는 수급자가 없습니다.</td></tr>'}</tbody></table></div></div>
      <p class="hint">${remote ? '주간 기록은 서버에만 저장합니다. 이 컴퓨터에는 빨리 열려고 받아 둔 사본만 있습니다. ' : '로그인하지 않아 주간 기록을 이 브라우저에만 저장합니다. 설정에서 로그인하면 서버에 저장합니다. '}로그인해 두면 이 화면을 열 때 기록지 시스템에서 이번 주와 지난주 기록을 알아서 가져옵니다. ‘기록지에서 가져오기’는 보고 있는 주까지 함께 가져옵니다. 파일로 올릴 때는 상태변화 기록지 시스템의 관리자 화면에서 그 주 기록을 파일(CSV)로 내보낸 뒤 ‘기록 파일 올리기’로 올리면 한꺼번에 들어옵니다. ‘기록지 인쇄’는 보고 있는 주가 든 달의 기록을 케어포 상태변화 기록지 양식으로 수급자마다 한 장씩 인쇄합니다(아래에서 이름을 눌러 둔 수급자가 있으면 그 사람만). 파일은 여러 개를 한꺼번에 골라 올릴 수 있습니다. 케어포에서 받은 ‘상태변화 기록지’ 엑셀(.xls)도 같은 단추로 올리면 수급자·주별로 들어오고, 이미 다른 내용의 기록이 있는 주는 기존 기록과 새 자료를 나란히 보여 주니 건마다 고르면 됩니다. 한 건씩 넣을 때는 ‘복사하기’로 복사한 글을 ‘기록 넣기’에 붙여 넣으세요. 최종 기록은 ${W.MIN}~${W.MAX}자가 알맞습니다. 이용이 끝난 수급자는 목록에서 빠집니다.</p>
      ${c ? `<section class="dcard wk-hist"><h3>${esc(c.name)} · 주차별 기록 ${hist.length}건</h3>${hist.length ? `<ol class="flowlog">${hist.map((r) => `<li><b>${esc(W.label(r.week))}</b> <span class="pill ${ST[W.statusOf(r)][0]}">${ST[W.statusOf(r)][1]}</span> <span class="hint">${esc(staffName(r.staffId))}${r.written ? ` · 작성일 ${esc(r.written)}` : ''}</span><p>${esc(r.text)}</p>${r.raw ? `<p class="hint">요양보호사 입력 원문: ${esc(r.raw)}</p>` : ''}</li>`).join('')}</ol>` : '<p class="hint">받은 기록이 없습니다.</p>'}</section>` : ''}` : empty(`먼저 <a href="${link('clients')}">수급자</a>를 등록하세요.`)}
      <div class="print-only" id="wk-paper"></div>
      <dialog id="dlg" aria-labelledby="dlg-title"></dialog>`;
  });

  function open(cid) {
    const all = recs(), c = store.data.clients.find((x) => x.id === cid), old = W.find(all, cid, week), dlg = document.getElementById('dlg');
    if (!c) return;
    const staff = [['', '작성자 고르기']].concat(store.data.staff.filter((s) => !s.leave || s.leave >= week).sort((a, b) => a.name.localeCompare(b.name, 'ko')).map((s) => [s.id, s.name]));
    dlg.classList.remove('big');
    dlg.innerHTML = `<form method="dialog" novalidate><div class="body"><h2 id="dlg-title">${esc(c.name)} · ${esc(W.label(week))}</h2>
      <label class="f">작성자(요양보호사)${select(staff, old ? old.staffId || '' : '', { name: 'staffId' })}</label>
      <label class="f" style="margin-top:14px">작성일<input type="date" name="written" value="${esc(old ? old.written || '' : today())}"></label>
      <label class="f" style="margin-top:14px">최종 기록 <span class="hint" id="wk-n"></span><textarea name="text" rows="6" placeholder="복사한 글을 여기에 붙여 넣으세요">${esc(old ? old.text : '')}</textarea></label>
      <label class="f" style="margin-top:14px">요양보호사 입력 원문 (있으면)<textarea name="raw" rows="3">${esc(old ? old.raw || '' : '')}</textarea></label>
      <p class="hint">‘입력 원문’과 ‘최종 기록’ 제목이 함께 든 글을 붙여 넣으면 두 칸으로 나눠 넣습니다.</p></div>
      <div class="foot">${old ? '<button type="button" class="btn danger" id="wk-del">지우기</button>' : ''}<button type="button" class="btn" id="wk-cancel">취소</button><button type="submit" class="btn main">저장</button></div></form>`;
    const form = dlg.querySelector('form'), f = (n) => form.elements.namedItem(n);
    const cnt = () => { const n = W.count(f('text').value); form.querySelector('#wk-n').textContent = `${n}자${n && (n < W.MIN || n > W.MAX) ? ` (${W.MIN}~${W.MAX}자가 알맞습니다)` : ''}`; };
    f('text').addEventListener('input', cnt);
    f('text').addEventListener('paste', () => setTimeout(() => { const p = W.split(f('text').value); if (p.raw) { f('text').value = p.text; if (!f('raw').value) f('raw').value = p.raw; } cnt(); }));
    form.addEventListener('click', (e) => {
      if (e.target.id === 'wk-cancel') dlg.close();
      if (e.target.id === 'wk-del') { setRecs(all.filter((r) => r !== old)); commit(); dlg.close(); render(); toast('기록을 지웠습니다.'); }
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = f('text').value.trim();
      if (!text) { toast('최종 기록을 넣어 주세요.'); return; }
      const next = { staffId: f('staffId').value, written: f('written').value, text, raw: f('raw').value.trim() };
      if (old) { if (old.text !== text) old.checked = ''; Object.assign(old, next); } else all.push(Object.assign({ id: store.id(), clientId: cid, week, at: today(), checked: '' }, next));
      commit(); dlg.close(); render(); toast('기록을 저장했습니다.');
    });
    cnt(); dlg.showModal();
  }

  /* 케어포 ‘상태변화 기록지’ 양식으로 한 달치를 인쇄한다. 수급자를 골라 두었으면 그 사람만 */
  function paper() {
    const ym = week.slice(0, 7), dot = (d) => String(d || '').replace(/-/g, '.'), all = recs();
    const grade = (c) => ((LTC.GRADES || []).find((g) => g.id === c.grade) || {}).label || '', cp = (c) => { const v = (LTC.COPAY || {})[c.copay]; return v ? `${v.label} ${v.home}%` : ''; };
    const list = store.data.clients.filter((c) => (sel ? c.id === sel : true)).sort((a, b) => a.name.localeCompare(b.name, 'ko')).map((c) => [c, W.monthRows(all, c.id, ym)]).filter((x) => x[1].length);
    if (!list.length) { toast(`${Number(ym.slice(5))}월에 받은 기록이 없습니다.`); return; }
    document.getElementById('wk-paper').innerHTML = list.map(([c, rows]) => `<section class="wk-form"><h2>상태변화 기록지</h2><p class="wk-date">${dot(today())}</p><p class="wk-org">${esc(store.data.org.name || '')}</p>
      <table class="wk-info"><tbody><tr><th>수급자</th><td>${esc(c.name)}</td><th>생년월일</th><td>${esc(dot(c.birth))}</td><th>본인부담률</th><td>${esc(cp(c))}</td></tr>
      <tr><th>인정번호</th><td>${c.no ? esc(c.no) : c.tail ? `끝 ${esc(c.tail)}` : ''}</td><th>급여개시일</th><td>${esc(dot((c.flow || {}).service))}</td><th>등급</th><td>${esc(grade(c))}</td></tr></tbody></table>
      <h3>수급자 상태변화 기록</h3>
      <table class="wk-rec"><thead><tr><th>기간</th><th>상태변화기록 내용</th><th>작성일</th><th>작성자</th></tr></thead><tbody>${rows.map((x) => `<tr><td>${dot(x.from)}<br>~<br>${dot(x.to)}</td><td>${esc(x.record.text)}</td><td>${dot(x.record.written)}</td><td>${esc(staffName(x.record.staffId))}</td></tr>`).join('')}</tbody></table>
      <p class="wk-foot">▶주1회 이상 반드시 작성하도록 하며 상태변화를 주로 기술하되 문제점, 사고내용, 앞으로 수발계획 등.<br>급여제공의 변화가 예상되는 모든 부분을 기록하며 사회복지사 또는 지정된 직원이 작성 시설장에게 보고</p></section>`).join('');
    document.body.classList.add('wk-printing');
    window.addEventListener('afterprint', () => document.body.classList.remove('wk-printing'), { once: true });
    setTimeout(() => window.print(), 50);
  }
  async function upload(files) {
    let items = [], bad = [];
    for (const file of files) {
      let got = null;
      try { const buf = await file.arrayBuffer(), sheets = LTC.xlsRead.isXls(buf) ? LTC.xlsRead.read(buf) : await LTC.sheet.readSheets(buf);
        got = W.parseCarefor(sheets);
        if (!got) for (const s of sheets) { got = W.parseExport(s.rows, week); if (got) break; }
      } catch (err) { got = null; }
      if (got) items = items.concat(got); else bad.push(file.name);
    }
    const failed = bad.length ? ` 읽지 못한 파일 ${bad.length}개: ${bad.join(', ')}.` : '';
    if (!items.length) { toast(bad.length ? `수급자 이름과 기록 칸을 찾지 못했습니다. 케어포 상태변화 기록지나 기록지 시스템에서 내보낸 파일인지 확인하세요.${files.length > 1 ? failed : ''}` : '파일에 기록이 없습니다.'); return; }
    const r = W.merge(recs(), items, store.data.clients, store.data.staff, store.id, today());
    setRecs(r.list); commit(true);
    const msg = `${files.length > 1 ? `파일 ${files.length - bad.length}개에서 ` : ''}새로 ${r.add}건을 넣었습니다. 같은 내용 ${r.same}건${r.dated ? `(작성일 ${r.dated}건 채움)` : ''}.${r.unknown.length ? ` 수급자 명단에서 찾지 못한 이름 ${r.unknown.length}명은 넣지 않았습니다.` : ''}${failed}`;
    if (r.conflicts.length) compare(r.conflicts, msg); else { render(); toast(msg); }   // 창을 띄울 때는 닫은 뒤에 화면을 다시 그린다
  }
  /* 기록지 시스템에서 바로 가져오기. quiet: 화면을 열 때 알아서 하는 경우(새 기록만 넣고 창은 띄우지 않는다) */
  let pulling = false;
  async function pull(quiet) {
    if (pulling || !ready || readOnly || !LTC.cloud || !LTC.cloud.state.on || store.data.sample) return;
    pulling = true;
    const now = W.weekOf(today()), weeks = Array.from(new Set([now, W.shift(now, -1)].concat(quiet ? [] : [week])));
    try {
      if (quiet && !(await LTC.cloud.weekly({ action: 'status' })).ready) return;
      const got = await LTC.cloud.weekly({ action: 'pull', weeks });
      const items = (got.items || []).map((x) => ({ name: x.recipient, staff: x.caregiver, week: x.week, raw: x.raw, text: x.text, written: x.week }));   // 작성일은 작성 주차
      const r = W.merge(recs(), items, store.data.clients, store.data.staff, store.id, today());
      if (r.add || r.dated) { setRecs(r.list); commit(true); }
      const msg = `기록지 시스템에서 ${items.length}건을 읽어 새로 ${r.add}건을 넣었습니다.${r.unknown.length ? ` 수급자 명단에서 찾지 못한 이름 ${r.unknown.length}명은 넣지 않았습니다.` : ''}`;
      if (quiet) { if (r.add) { render(); toast(`${msg}${r.conflicts.length ? ` 내용이 다른 ${r.conflicts.length}건은 ‘기록지에서 가져오기’를 누르면 견줘 볼 수 있습니다.` : ''}`); } }
      else if (r.conflicts.length) compare(r.conflicts, msg); else { render(); toast(msg); }
    } catch (err) { if (!quiet) toast(err.message || '기록지 시스템에서 가져오지 못했습니다.'); } finally { pulling = false; }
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
