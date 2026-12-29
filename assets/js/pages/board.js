/* 표 화면: 메뉴마다 전체 수급자·직원을 줄로, 챙길 것을 칸으로 본다. 화면은 확인만 하고, 칸을 누르면 창이 열려 쓰거나 고친다 */
(() => {
  const LTC = window.LTC, { store } = LTC, B = LTC.board;
  const { app, bar, esc, start, render, toast, link, select } = LTC.ui;
  const WS = LTC.cloud && LTC.cloud.weeklyStore;
  // q 찾는 말, lack 쓸 것(yes/no), grade 등급, stage 상태, look 살펴볼 분, who 요양보호사, all 그 해에 이용하지 않은 사람도
  const f = { q: '', lack: '', grade: '', stage: '', look: '', who: '', work: '', sort: 'urgent' };
  let gid = 'c-home', all = false, weekly = null, loading = false, yr = '';
  const uiYear = () => LTC.ui.ym.slice(0, 4), yearNow = () => yr || uiYear(), ymNow = () => (yearNow() === uiYear() ? LTC.ui.ym : `${yearNow()}-12`);
  const years = () => { const set = {}; set[uiYear()] = 1; set[today().slice(0, 4)] = 1; Object.keys(store.data.months || {}).forEach((m) => { set[m.slice(0, 4)] = 1; }); (store.data.notes || []).concat(store.data.snotes || []).forEach((r) => { if (r.date) set[r.date.slice(0, 4)] = 1; }); Object.keys(store.data.bosu || {}).forEach((y) => { set[y] = 1; }); store.data.staff.forEach((s) => { if (s.join) set[s.join.slice(0, 4)] = 1; }); store.data.clients.forEach((c) => Object.keys(c.flow || {}).forEach((k) => { const d = (c.flow[k] || {}).date; if (d) set[d.slice(0, 4)] = 1; }));
    const ys = Object.keys(set).filter((y) => /^20\d{2}$/.test(y)).sort(), out = []; for (let y = Number(ys[ys.length - 1]); y >= Math.max(Number(ys[0]), Number(ys[ys.length - 1]) - 9); y--) out.push(String(y)); return out; };
  // 칸을 누르면 그 사람의 화면을 떠 있는 창으로 연다: 묶음 → [쪽, 탭]
  const FRAME = { 'c-basic': ['clients', 'tab=info'], 'c-flow': ['clients', 'tab=sum'], 'c-docs': ['clients', 'tab=docs'], 'c-weekly': ['weekly', ''], 'c-visit': ['clients', 'tab=sched'], 'c-copay': ['clients', 'tab=pay'], 's-basic': ['staff', 'tab=info'], 's-flow': ['staff', 'tab=sum'], 's-docs': ['staff', 'tab=docs'] };
  const KEEP = () => sessionStorage.setItem('bd-keep', JSON.stringify({ gid, f, all, yr }));
  try { const keep = JSON.parse(sessionStorage.getItem('bd-keep') || 'null'); sessionStorage.removeItem('bd-keep'); if (keep) { if (keep.gid) gid = keep.gid; Object.assign(f, keep.f || {}); all = keep.all; yr = keep.yr || ''; } } catch (e) { /* 없으면 처음부터 */ }
  { const g = new URLSearchParams(location.search).get('g'); if (B.GROUPS.some((x) => x.id === g)) gid = g; }
  // 한 메뉴에서 오가는 표
  const SETS = [['c-home', 'c-flow', 'c-basic'], ['c-docs', 'c-guide'], ['c-visit', 'c-weekly'], ['s-flow', 's-basic'], ['s-edu', 's-edu2']];
  const TAB = { 'c-home': '할 일', 'c-flow': '진행 단계', 'c-basic': '기본정보', 'c-docs': '서류', 'c-guide': '안내한 날', 'c-visit': '방문 기록', 'c-weekly': '주마다 상태변화', 's-flow': '진행 단계', 's-basic': '기본정보', 's-edu': '법정 교육', 's-edu2': '평가 교육' };
  // 연도를 고르는 표. 나머지는 오늘 기준이다
  const BYYEAR = ['c-assess', 'c-plan', 'c-consult', 'c-duty', 'c-guide', 'c-visit', 'c-copay', 'c-review', 'c-case', 'c-end', 's-notes', 's-edu', 's-edu2'];
  const STAGES = [['초기상담', 'consult'], ['시작 준비', 'assess'], ['이용 중', 'record'], ['종결', 'close']];
  const SHORT = { '미작성': '쓰기', '미기록': '쓰기', '미입력': '넣기', '없음': '넣기', '할 차례': '할 차례' };

  function frame(page, q) {
    const dlg = document.getElementById('bd-frame');
    dlg.querySelector('iframe').src = `${page}.html?embed=1${q ? '&' + q : ''}`;
    dlg.addEventListener('close', () => { KEEP(); location.reload(); }, { once: true });
    dlg.showModal();
  }
  function openCell(td) {
    const d = td.dataset;
    if (d.note) { const [who, pid, type, id, kind] = d.note.split('|'); LTC.notesUI.open(who, pid, type, id, { kind }); return; }
    if (d.page) { location.href = link(d.page); return; }
    const [page, q] = d.week !== undefined && d.week ? ['weekly', ''] : d.tab ? ['clients', `tab=${d.tab}`] : FRAME[gid] || ['clients', ''];
    frame(page, `sel=${encodeURIComponent(d.go)}${q ? '&' + q : ''}`);
  }
  app.addEventListener('keydown', (e) => { const td = e.target.closest && e.target.closest('td.bd-click'); if (td && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openCell(td); } });
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const NOTE = { 'c-visit': '칸의 숫자는 기록한 방문 / 잡힌 일정입니다.', 'c-copay': '청구액에서 입금액을 뺀 상태입니다. 청구자료를 올린 달만 나옵니다.', 'c-docs': '서류 대장에 적어 둔 날짜입니다.', 's-docs': '서류 대장에 적어 둔 날짜입니다.', 'c-case': '사례관리 회의는 회의록에서 씁니다.', 'c-end': '고른 해에 종결한 분입니다.' };

  // 달마다 수급자별 청구액과 입금액. 청구내역이 없는 달은 null
  const copayCache = {};
  function copay(ym) {
    if (ym in copayCache) return copayCache[ym];
    const m = (store.data.months || {})[ym];
    let out = null;
    if (m && ((m.visits || []).length || (m.stays || []).length)) {
      try {
        const box = m.copay || {}, pays = box.pays || [], fixed = box.fixed || {};
        out = {};
        LTC.computeMonth(store.data, ym).bills.forEach((b) => { const id = b.client.id, self = fixed[id] !== undefined ? fixed[id] : b.selfPay; out[id] = { due: Math.max(0, self - (b.fromPay || 0)), paid: pays.filter((p) => p.clientId === id).reduce((a, p) => a + p.amount, 0) }; });
      } catch (e) { out = null; }
    }
    return (copayCache[ym] = out);
  }
  let failed = false;
  async function loadWeekly(quiet) {
    if (weekly || loading) return;
    if (!(WS && WS.on)) { weekly = Array.isArray(store.data.weekly) ? store.data.weekly : []; return; }
    loading = true;
    try { weekly = (await WS.load()).list || []; } catch (e) { failed = true; if (!quiet) { weekly = []; toast(e.message); } }
    loading = false; if (weekly) render();
  }
  const personOf = (id) => store.data.clients.concat(store.data.staff).find((p) => p.id === id) || {};
  const helpers = {}; // 수급자마다 맡은 요양보호사 이름
  const helperOf = (id) => { if (!(id in helpers)) { const i = LTC.clientFlow.svcInfo(id, store.data.months, LTC.ui.ym); helpers[id] = i ? Array.from(new Set(i.items.flatMap((x) => x.staffIds))).map((s) => personOf(s).name).filter(Boolean) : []; } return helpers[id]; };
  const RANK = { over: 0, soon: 1, todo: 2 };
  const stateOf = (c) => (c.k === 'na' ? '' : c.u || (c.k === 'ok' ? 'done' : c.k === 'warn' ? 'soon' : c.k === 'err' ? 'over' : B.urgent(c.by, today())));
  function view() {
    const isC = gid[0] === 'c', t = B.build(gid, store.data, { today: today(), ym: ymNow(), byYear: true, all: all || gid === 'c-home' || gid === 'c-flow' || gid === 'c-basic', weekly: weekly || (gid === 'c-home' ? null : []), copay });
    t.rows.forEach((r) => { const p = personOf(r.id); r.p = p; r.stage = isC ? B.stageOf(p, store.data) : p.leave && p.leave <= today() ? '퇴사' : '근무 중'; r.lack = r.cells.some((c) => ['over', 'soon', 'todo'].includes(stateOf(c)) && c.k !== 'ok'); });
    const stages = {}; t.rows.forEach((r) => { stages[r.stage] = (stages[r.stage] || 0) + 1; });
    let list = t.rows.filter((r) => (!f.lack || (f.lack === 'yes') === r.lack) && (!f.grade || (isC ? r.p.grade : r.p.job) === f.grade) && (!f.look || r.cells.some((c) => c.risk === f.look)) && (!f.who || helperOf(r.id).includes(f.who)));
    if (gid === 'c-home') list = list.filter((r) => (f.stage ? r.stage === f.stage : all || r.stage !== '종결')); else if (f.stage) list = list.filter((r) => r.stage === f.stage); else if (!all && (gid === 'c-flow' || gid === 'c-basic')) list = list.filter((r) => r.stage !== '종결');
    if (gid === 'c-home') { list = list.filter((r) => !f.work || r.cells.work.by[f.work].list.length);
      if (f.sort === 'urgent') list.sort((a, b) => { const x = a.cells.work.all[0], y = b.cells.work.all[0]; return (x ? RANK[x.u] : 9) - (y ? RANK[y.u] : 9) || ((x && x.by) || '9').localeCompare((y && y.by) || '9') || a.name.localeCompare(b.name, 'ko'); });
      if (f.sort === 'flow') list.sort((a, b) => STAGES.findIndex(([s]) => s === a.stage) - STAGES.findIndex(([s]) => s === b.stage) || a.name.localeCompare(b.name, 'ko')); }
    return Object.assign(t, { shown: list, stages });
  }
  // 연도를 고른 표에서는 같은 해 날짜의 연도를 빼고 보여 준다: 26.12.22 → 12.22
  const short = (t) => (BYYEAR.includes(gid) && gid !== 'c-end' ? String(t).replace(new RegExp(`^${yearNow().slice(2)}\\.(\\d\\d\\.\\d\\d)$`), '$1') : t);
  const td = (c, r) => {
    const st = stateOf(c), click = c.n || c.tab || c.page || FRAME[gid], text = c.m || (st === 'over' || st === 'soon' || st === 'todo' ? SHORT[c.t] || c.t : short(c.t)), sub = c.s2 !== undefined ? c.s2 : c.s;
    const at = !click ? '' : ` tabindex="0" role="button"${c.n ? ` data-note="${esc([c.n.who, c.n.pid, c.n.type, c.n.id, c.n.kind].join('|'))}"` : c.page ? ` data-page="${c.page}"` : ` data-go="${r.id}"${c.tab ? ` data-tab="${c.tab}"` : ''}${c.week ? ` data-week="${c.week}"` : ''}`}`;
    return `<td class="bd-${c.k}${click ? ' bd-click' : ''}"${at}><span class="cb ${st || 'none'}"><span>${esc(text)}</span>${c.b ? `<em>${esc(c.b)}</em>` : ''}${sub ? `<small>${esc(sub)}</small>` : ''}</span></td>`;
  };
  const pickBox = (name, label, list) => `<label class="fsel${f[name] ? ' on' : ''}"><span>${label}</span>${select(list, f[name], { name: `f-${name}` })}</label>`;

  start(() => {
    const isC = gid[0] === 'c', home = gid === 'c-home';
    if (gid === 'c-weekly' && !weekly) { loadWeekly(); if (!weekly) { app.innerHTML = `${bar('통합 현황', '')}<p class="hint">서버에서 주간 기록을 불러오는 중입니다.</p>`; return; } }
    if (home && !weekly && !failed) loadWeekly(true);
    const t = view(), set = SETS.find((x) => x.includes(gid)), staffNames = isC ? Array.from(new Set(t.rows.flatMap((r) => helperOf(r.id)))).sort((a, b) => a.localeCompare(b, 'ko')) : [];
    const none = `<tr class="bd-none"><td colspan="${t.cols.length + 4}">${t.rows.length ? '고른 조건에 맞는 분이 없습니다.' : gid === 'c-end' ? '이 해에 종결한 분이 없습니다.' : isC ? '등록된 수급자가 없습니다.' : '등록된 직원이 없습니다.'}</td></tr>`;
    app.innerHTML = `${bar('통합 현황', `<button type="button" class="btn" id="bd-xlsx">엑셀로 받기</button><button type="button" class="btn" id="bd-print">인쇄</button>${home ? `<a class="btn main" href="${link('intake')}">새 초기상담</a>` : ''}`)}
      ${set ? `<nav class="subtabs bd-tabs" aria-label="묶음">${set.map((x) => `<a href="${link(`board?g=${x}`)}" data-g="${x}"${x === gid ? ' aria-current="page"' : ''}>${TAB[x]}</a>`).join('')}</nav>` : ''}
      ${home ? `<div class="bd-stat" role="group" aria-label="상태">${STAGES.map(([s, h]) => `<button type="button" data-stage="${s}" aria-pressed="${f.stage === s}"><b>${t.stages[s] || 0}</b><span>${s}</span><i class="mdot d-${h}"></i></button>`).join('')}</div>` : ''}
      <div class="bd-bar"><input type="search" class="find" id="bd-q" data-key="bd-q" placeholder="${isC ? '수급자, 요양보호사' : '직원'}" aria-label="찾기" value="${esc(f.q)}">
        ${BYYEAR.includes(gid) ? `<label class="fsel"><span>연도</span>${select(years().map((y) => [y, y]), yearNow(), { name: 'bd-year' })}</label>` : ''}
        ${pickBox('lack', '할 일', [['', '전체'], ['yes', '있음'], ['no', '없음']])}
        ${home ? pickBox('work', '할 일 종류', [['', '전체']].concat(B.WORK.filter((w) => w.id !== 'end').map((w) => [w.id, w.label]))) : ''}
        ${isC ? pickBox('grade', '등급', [['', '전체']].concat(LTC.GRADES.map((g) => [g.id, g.label]))) : pickBox('grade', '직종', [['', '전체']].concat(LTC.JOBS.map((j) => [j.id, j.label.split(' · ')[0]])))}
        ${gid === 'c-assess' ? pickBox('look', '살펴볼 분', [['', '전체'], ['고위험', '낙상·욕창 고위험'], ['위험', '낙상·욕창 위험'], ['저하의심', '인지 저하 의심'], ['치매진단', '치매 진단']]) : ''}
        ${staffNames.length ? pickBox('who', '요양보호사', [['', '전체']].concat(staffNames.map((n) => [n, n]))) : ''}
        ${home ? pickBox('sort', '차례', [['urgent', '급한 순'], ['flow', '흐름 순'], ['name', '이름순']]) : ''}
        <label class="fsel"><span>대상</span>${select([['', home || gid === 'c-flow' || gid === 'c-basic' ? '종결한 분 빼고' : isC ? '그 해 이용한 분' : '그 해 근무한 직원'], ['1', '모두']], all ? '1' : '', { name: 'bd-all' })}</label>
        <b class="bd-n" id="bd-n"></b></div>
      <div class="scroll bd-wrap"><table class="bd v2${home ? ' home' : ''}${t.cols.length > 11 ? ' many months' : ''}${gid.endsWith('-basic') ? ' plain' : ''}" data-sort-keep data-sort-head><thead><tr><th scope="col" class="bd-name">${isC ? '수급자' : '직원'}</th><th scope="col" class="bd-g">${isC ? '등급' : '직종'}</th><th scope="col" class="bd-st">상태</th>${t.cols.map((c) => `<th scope="col"${c.hue ? ` class="hue d-${c.hue}"` : ''}>${esc(c.label)}</th>`).join('')}${home ? '<th scope="col" class="bd-next">먼저 할 일</th>' : ''}</tr>
        ${home ? '' : `<tr class="bd-count"><td colspan="2">쓴 사람 / 대상</td><td class="bd-g"></td>${t.count.map((c) => `<td>${c.done} / ${c.target}</td>`).join('')}</tr>`}</thead>
        <tbody>${t.shown.map((r) => { const w = r.cells.work, n1 = w && w.all[0], hue = (STAGES.find(([s]) => s === r.stage) || ['', r.stage === '퇴사' ? 'close' : 'record'])[1];
          return `<tr data-q="${esc([r.name].concat(isC ? helperOf(r.id) : []).join(' '))}"><th scope="row" class="bd-name"><a href="${link(isC ? 'clients' : 'staff')}?sel=${encodeURIComponent(r.id)}">${esc(r.name)}</a></th><td class="bd-g">${esc(isC ? String((LTC.GRADES.find((g) => g.id === r.p.grade) || {}).label || '–').replace('등급', '') : ((LTC.JOBS.find((j) => j.id === r.p.job) || {}).label || '–').split(' · ')[0])}</td><td class="bd-st"><i class="mdot d-${hue}"></i> ${r.stage}</td>${r.cells.map((c) => td(c, r)).join('')}${home ? `<td class="bd-next">${n1 ? `<span class="tagu ${n1.u}">${B.tagOf(n1, today())}</span> ${esc(n1.text)}${w.all.length > 1 ? ` 외 ${w.all.length - 1}` : ''}` : '<span class="mut">없음</span>'}</td>` : ''}</tr>`; }).join('') || none}</tbody></table></div>
      ${NOTE[gid] || (home && failed) ? `<p class="hint bd-legend">${esc(home ? '서버에 닿지 않아 상태변화기록은 할 일에서 뺐습니다.' : NOTE[gid])}</p>` : ''}
      <dialog id="dlg" aria-labelledby="dlg-title"></dialog><dialog id="bd-frame" class="big" aria-label="자세히 보기"><div class="sheet"><iframe title="자세히 보기"></iframe><div class="foot"><button type="button" class="btn main" id="bd-close">확인</button></div></div></dialog>`;
    find();
  });
  function find() {
    const q = f.q.replace(/\s/g, ''); let n = 0;
    app.querySelectorAll('table.bd tbody tr[data-q]').forEach((tr) => { const on = !q || tr.dataset.q.replace(/\s/g, '').includes(q); tr.hidden = !on; if (on) n += 1; });
    const el = document.getElementById('bd-n'); if (el) el.textContent = `${n}명`;
  }

  app.addEventListener('input', (e) => { if (e.target.id === 'bd-q') { f.q = e.target.value; find(); } });
  app.addEventListener('click', (e) => {
    if (e.target.id === 'bd-close') { document.getElementById('bd-frame').close(); return; }
    const c = e.target.closest('td.bd-click'); if (c) { openCell(c); return; }
    const b = e.target.closest('[data-stage],#bd-print,#bd-xlsx');
    if (!b) return;
    if (b.dataset.stage) { f.stage = f.stage === b.dataset.stage ? '' : b.dataset.stage; render(); }
    else if (b.id === 'bd-print') window.print();
    else if (b.id === 'bd-xlsx') {
      const t = view(), g = B.GROUPS.find((x) => x.id === gid), isC = g.who === 'clients';
      const rows = [['연번', isC ? '수급자' : '직원', '상태'].concat(t.cols.map((c) => c.label), gid === 'c-home' ? ['먼저 할 일'] : [])].concat(t.shown.map((r, i) => [i + 1, r.name, r.stage].concat(r.cells.map((c) => (c.s ? `${c.t} (${c.s})` : c.t)), r.cells.work ? [r.cells.work.all.map((x) => x.text).join(', ')] : [])));
      LTC.ui.download(`${isC ? '수급자' : '직원'}_${g.label}_${today()}.xlsx`, LTC.sheet.writeXlsx(rows, g.label.slice(0, 20)));
    }
  });
  app.addEventListener('change', (e) => { const n = e.target.name || '';
    if (n === 'bd-all') all = !!e.target.value; else if (n === 'bd-year') yr = e.target.value; else if (n.startsWith('f-')) f[n.slice(2)] = e.target.value; else return;
    render(); });
})();
