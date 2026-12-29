/* 통합 현황: 전체 수급자·직원의 입력된 자료를 묶음별로 한눈에 본다. 묶음마다 한 쪽씩 보여 주어 표가 옆으로 넘치지 않게 한다 */
(() => {
  const LTC = window.LTC, { store } = LTC, B = LTC.board;
  const { app, bar, esc, start, render, toast, link } = LTC.ui;
  const WS = LTC.cloud && LTC.cloud.weeklyStore;
  let gid = 'c-flow', only = false, all = false, weekly = null, loading = false, yr = '';
  const uiYear = () => LTC.ui.ym.slice(0, 4), yearNow = () => yr || uiYear(), ymNow = () => (yearNow() === uiYear() ? LTC.ui.ym : `${yearNow()}-12`);
  const years = () => { const set = {}; set[uiYear()] = 1; set[today().slice(0, 4)] = 1; Object.keys(store.data.months || {}).forEach((m) => { set[m.slice(0, 4)] = 1; }); (store.data.notes || []).concat(store.data.snotes || []).forEach((r) => { if (r.date) set[r.date.slice(0, 4)] = 1; }); Object.keys(store.data.bosu || {}).forEach((y) => { set[y] = 1; }); store.data.staff.forEach((s) => { if (s.join) set[s.join.slice(0, 4)] = 1; }); store.data.clients.forEach((c) => Object.keys(c.flow || {}).forEach((k) => { const d = (c.flow[k] || {}).date; if (d) set[d.slice(0, 4)] = 1; }));
    const ys = Object.keys(set).filter((y) => /^20\d{2}$/.test(y)).sort(), out = []; for (let y = Number(ys[ys.length - 1]); y >= Math.max(Number(ys[0]), Number(ys[ys.length - 1]) - 9); y--) out.push(String(y)); return out; };
  // 칸을 누르면 그 사람의 화면을 떠 있는 창으로 연다: 묶음 → [쪽, 탭]
  const FRAME = { 'c-basic': ['clients', 'tab=info'], 'c-flow': ['clients', 'tab=sum'], 'c-docs': ['clients', 'tab=docs'], 'c-weekly': ['weekly', ''], 'c-visit': ['clients', 'tab=sched'], 'c-copay': ['clients', 'tab=pay'], 's-basic': ['staff', 'tab=info'], 's-flow': ['staff', 'tab=sum'], 's-docs': ['staff', 'tab=docs'] };
  try { const keep = JSON.parse(sessionStorage.getItem('bd-keep') || 'null'); sessionStorage.removeItem('bd-keep'); if (keep) { if (keep.gid) gid = keep.gid; only = keep.only; all = keep.all; yr = keep.yr || ''; } } catch (e) { /* 없으면 처음부터 */ }
  { const g = new URLSearchParams(location.search).get('g'); if (B.GROUPS.some((x) => x.id === g)) gid = g; }
  // 한 메뉴에서 오가는 표
  const SETS = [['c-flow', 'c-basic'], ['c-docs', 'c-guide'], ['c-visit', 'c-weekly'], ['s-flow', 's-basic'], ['s-edu', 's-edu2']];
  const TAB = { 'c-flow': '진행 단계', 'c-basic': '기본정보', 'c-docs': '서류', 'c-guide': '안내한 날', 'c-visit': '방문 기록', 'c-weekly': '주마다 상태변화', 's-flow': '진행 단계', 's-basic': '기본정보', 's-edu': '법정 교육', 's-edu2': '평가 교육' };
  function openCell(td) {
    if (td.dataset.note) { const [who, pid, type, id, kind] = td.dataset.note.split('|'); LTC.notesUI.open(who, pid, type, id, { kind }); return; }
    const [page, q] = FRAME[gid], dlg = document.getElementById('bd-frame');
    dlg.querySelector('iframe').src = `${page}.html?embed=1&sel=${encodeURIComponent(td.dataset.go)}${q ? '&' + q : ''}`;
    dlg.addEventListener('close', () => { sessionStorage.setItem('bd-keep', JSON.stringify({ gid, only, all, yr })); location.reload(); }, { once: true });
    dlg.showModal();
  }
  app.addEventListener('keydown', (e) => { const td = e.target.closest && e.target.closest('td.bd-click'); if (td && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openCell(td); } });
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const GO = { 'c-basic': 'clients', 'c-flow': 'clients', 'c-docs': 'clients', 'c-assess': 'notes', 'c-consult': 'notes', 'c-guide': 'notes', 'c-duty': 'notes', 's-notes': 'snotes', 's-edu': 'snotes', 's-edu2': 'snotes', 'c-weekly': 'weekly', 'c-visit': 'schedule', 'c-copay': 'copay', 's-basic': 'staff', 's-flow': 'staff', 's-docs': 'staff' };
  const NOTE = { 'c-weekly': '보고 있는 달의 주마다 작성일과 작성자를 보여 줍니다.', 'c-visit': '칸의 숫자는 기록한 방문 / 잡힌 일정입니다. 지난 날짜인데 기록이 없으면 미기록으로 셉니다.', 'c-copay': '청구액에서 입금액을 뺀 상태입니다. 청구내역을 올린 달만 나옵니다.', 'c-docs': '서류 대장에 적어 둔 날짜입니다.', 's-docs': '서류 대장에 적어 둔 날짜입니다.' };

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
  async function loadWeekly() {
    if (weekly || loading) return;
    if (!(WS && WS.on)) { weekly = Array.isArray(store.data.weekly) ? store.data.weekly : []; return; }
    loading = true;
    try { weekly = (await WS.load()).list || []; } catch (e) { weekly = []; toast(e.message); }
    loading = false; render();
  }
  const view = () => { const t = B.build(gid, store.data, { today: today(), ym: ymNow(), byYear: true, all, weekly: weekly || [], copay }); return Object.assign(t, { shown: only ? t.rows.filter(B.lacking) : t.rows }); };

  start(() => {
    const g = B.GROUPS.find((x) => x.id === gid), who = g.who;
    if (gid === 'c-weekly' && !weekly) { loadWeekly(); if (!weekly) { app.innerHTML = `${bar('통합 현황', '')}<p class="hint">서버에서 주간 기록을 불러오는 중입니다.</p>`; return; } }
    const t = view(), lack = t.rows.filter(B.lacking).length, year = yearNow();
    const period = gid === 'c-weekly' ? LTC.ui.monthLabel(ymNow()) : gid === 'c-visit' || gid === 'c-copay' || gid === 'c-assess' || gid === 'c-consult' || gid === 'c-duty' || gid === 's-notes' || gid === 's-edu' || gid === 's-edu2' ? `${year}년` : `${year}년 대상 · 오늘 기준`;
    app.innerHTML = `${bar('통합 현황', '<button type="button" class="btn" id="bd-xlsx">엑셀로 받기</button><button type="button" class="btn main" id="bd-print">인쇄</button>')}
      ${((set) => (set ? `<nav class="subtabs bd-tabs" aria-label="묶음">${set.map((x) => `<a href="${link(`board?g=${x}`)}" data-g="${x}"${x === gid ? ' aria-current="page"' : ''}>${TAB[x]}</a>`).join('')}</nav>` : ''))(SETS.find((x) => x.includes(gid)))}
      <div class="bd-bar"><div class="chips" role="group" aria-label="보기">${[[false, `전체 (${t.rows.length})`], [true, `빠진 것 있는 사람 (${lack})`]].map(([k, label]) => `<button type="button" class="btn" data-only="${k ? 1 : ''}" aria-pressed="${only === k}">${label}</button>`).join('')}</div>
        <label class="f bd-year">조회 연도${LTC.ui.select(years().map((y) => [y, `${y}년`]), year, { name: 'bd-year' })}</label>
        <label class="check"><input type="checkbox" id="bd-all"${all ? ' checked' : ''}> ${who === 'clients' ? '그 해에 이용하지 않은 수급자도 보기' : '그 해에 근무하지 않은 직원도 보기'}</label></div>
      <h2 class="bd-title">${who === 'clients' ? '수급자' : '직원'} ${esc(g.label)} <small>${esc(period)} · ${t.shown.length}명</small></h2>
      ${t.rows.length ? `<div class="scroll bd-wrap"><table class="bd" data-sort-keep data-sort-head><thead><tr><th scope="col" class="bd-no">연번</th><th scope="col" class="bd-name">${who === 'clients' ? '수급자' : '직원'}</th>${t.cols.map((c) => `<th scope="col">${esc(c.label)}</th>`).join('')}</tr>
        <tr class="bd-count"><td colspan="2">한 사람 / 대상</td>${t.count.map((c) => `<td>${c.done} / ${c.target}</td>`).join('')}</tr></thead>
        <tbody>${t.shown.map((r, i) => `<tr><td class="bd-no">${i + 1}</td><th scope="row" class="bd-name">${esc(r.name)}${r.sub ? ` <span class="pill gray">${esc(r.sub)}</span>` : ''}</th>${r.cells.map((c) => `<td class="bd-${c.k}${c.n || FRAME[gid] ? ' bd-click' : ''}"${c.n ? ` tabindex="0" role="button" data-note="${esc([c.n.who, c.n.pid, c.n.type, c.n.id, c.n.kind].join('|'))}"` : FRAME[gid] ? ` tabindex="0" role="button" data-go="${r.id}"` : ''}>${esc(c.t)}${c.s ? `<small>${esc(c.s)}</small>` : ''}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="${t.cols.length + 2}">빠진 것이 있는 사람이 없습니다.</td></tr>`}</tbody></table></div>` : LTC.ui.empty(who === 'clients' ? '등록된 수급자가 없습니다.' : '등록된 직원이 없습니다.')}
      <p class="hint bd-legend"><span class="bd-key bd-ok">했음</span><span class="bd-key bd-warn">기한 임박·일부</span><span class="bd-key bd-miss">안 함</span><span class="bd-key bd-err">기한 지남</span><span class="bd-key bd-na">해당 없음</span> ${esc(NOTE[gid] || '')} ${year}년에 ${who === 'clients' ? '이용한 수급자(그 해 시작일·종결일과 방문 실적 기준)' : '근무한 직원(입사일·퇴사일과 방문 실적 기준)'}만 나옵니다. 칸을 누르면 그 자리에서 창이 열려 보고 고칩니다.</p>
      <dialog id="dlg" aria-labelledby="dlg-title"></dialog><dialog id="bd-frame" class="big" aria-label="자세히 보기"><div class="sheet"><iframe title="자세히 보기"></iframe><div class="foot"><button type="button" class="btn main" id="bd-close">닫기</button></div></div></dialog>`;
  });

  app.addEventListener('click', (e) => {
    if (e.target.id === 'bd-close') { document.getElementById('bd-frame').close(); return; }
    const td = e.target.closest('td.bd-click'); if (td) { openCell(td); return; }
    const b = e.target.closest('[data-only],#bd-print,#bd-xlsx');
    if (!b) return;
    if ('only' in b.dataset) { only = !!b.dataset.only; render(); }
    else if (b.id === 'bd-print') window.print();
    else if (b.id === 'bd-xlsx') {
      const t = view(), g = B.GROUPS.find((x) => x.id === gid);
      const rows = [['연번', g.who === 'clients' ? '수급자' : '직원'].concat(t.cols.map((c) => c.label))].concat(t.shown.map((r, i) => [i + 1, r.name].concat(r.cells.map((c) => (c.s ? `${c.t} (${c.s})` : c.t)))));
      LTC.ui.download(`통합현황_${g.who === 'clients' ? '수급자' : '직원'}_${g.label}_${today()}.xlsx`, LTC.sheet.writeXlsx(rows, g.label.slice(0, 20)));
    }
  });
  app.addEventListener('change', (e) => { if (e.target.id === 'bd-all') { all = e.target.checked; render(); } else if (e.target.name === 'bd-year') { yr = e.target.value; render(); } });
})();
