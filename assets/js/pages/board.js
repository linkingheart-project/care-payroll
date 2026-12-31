/* 표 화면: 메뉴마다 전체 수급자·직원을 줄로, 챙길 것을 칸으로 본다. 화면은 확인만 하고, 칸을 누르면 창이 열려 쓰거나 고친다 */
(() => {
  const LTC = window.LTC, { store } = LTC, B = LTC.board;
  const { app, bar, esc, start, render, toast, link, select } = LTC.ui;
  const WS = LTC.cloud && LTC.cloud.weeklyStore;
  // q 찾는 말, lack 쓸 것(yes/no), grade 등급, stage 상태, look 살펴볼 분, who 요양보호사, all 그 해에 이용하지 않은 사람도
  const f = { q: '', lack: '', grade: '', stage: '', look: '', who: '', work: '', sort: 'urgent' };
  let gid = 'c-home', all = false, weekly = null, loading = false, yr = '';
  const uiYear = () => LTC.ui.ym.slice(0, 4), yearNow = () => yr || uiYear(), ymNow = () => (gid === 'c-weekly' ? LTC.ui.ym : !BYYEAR.includes(gid) || yearNow() === today().slice(0, 4) ? today().slice(0, 7) : `${yearNow()}-12`);
  const years = () => { const set = {}; set[uiYear()] = 1; set[today().slice(0, 4)] = 1; Object.keys(store.data.months || {}).forEach((m) => { set[m.slice(0, 4)] = 1; }); (store.data.notes || []).concat(store.data.snotes || []).forEach((r) => { if (r.date) set[r.date.slice(0, 4)] = 1; }); Object.keys(store.data.bosu || {}).forEach((y) => { set[y] = 1; }); store.data.staff.forEach((s) => { if (s.join) set[s.join.slice(0, 4)] = 1; }); store.data.clients.forEach((c) => Object.keys(c.flow || {}).forEach((k) => { const d = (c.flow[k] || {}).date; if (d) set[d.slice(0, 4)] = 1; }));
    const ys = Object.keys(set).filter((y) => /^20\d{2}$/.test(y)).sort(), out = []; for (let y = Number(ys[ys.length - 1]); y >= Math.max(Number(ys[0]), Number(ys[ys.length - 1]) - 9); y--) out.push(String(y)); return out; };
  // 칸을 누르면 그 사람의 화면을 떠 있는 창으로 연다: 묶음 → [쪽, 탭]
  const FRAME = { 'c-basic': ['clients', 'tab=info'], 'c-flow': ['clients', 'tab=base'], 'c-docs': ['clients', 'tab=start'], 'c-weekly': ['weekly', ''], 'c-visit': ['clients', 'tab=record'], 'c-copay': ['clients', 'tab=pay'], 's-basic': ['staff', 'tab=info'], 's-flow': ['staff', 'tab=sum'], 's-docs': ['staff', 'tab=docs'] };
  { const g = new URLSearchParams(location.search).get('g'); if (B.GROUPS.some((x) => x.id === g)) gid = g; }
  { const c = new URLSearchParams(location.search).get('c'), p = c && store.data.clients.concat(store.data.staff).find((x) => x.id === c); if (p) { f.q = p.name; all = true; } } // 다른 화면에서 한 사람을 보다가 온 때
  // 한 메뉴에서 오가는 표
  const SETS = [['c-home', 'c-flow', 'c-basic'], ['c-docs', 'c-guide'], ['s-home', 's-flow', 's-basic'], ['s-edu', 's-edu2']];
  const TAB = { 'c-home': '할 일', 'c-flow': '진행 단계', 'c-basic': '기본정보', 'c-docs': '서류', 'c-guide': '안내한 날', 's-home': '할 일', 's-flow': '진행 단계', 's-basic': '기본정보', 's-edu': '법정 교육', 's-edu2': '평가 교육' };
  // 해마다 보는 표(연도 고르기). 주마다 상태변화는 달마다(월 고르기), 나머지는 오늘 기준이다
  const BYYEAR = ['c-assess', 'c-plan', 'c-consult', 'c-duty', 'c-guide', 'c-visit', 'c-copay', 'c-review', 'c-case', 'c-end', 's-health', 's-notes', 's-edu', 's-edu2', 's-talk', 's-griev', 's-leave'];
  const STAGES = [['초기상담', 'consult'], ['시작 준비', 'assess'], ['이용 중', 'record'], ['종결 중', 'close'], ['종결', 'close']];
  const SSTAGES = [['입사 준비', 'consult'], ['근무 중', 'record'], ['휴직 중', 'plan'], ['퇴사', 'close']];
  const SHORT = { '미작성': '쓰기', '미기록': '쓰기', '미입력': '넣기', '없음': '넣기', '할 차례': '할 차례' };

  function frame(page, q) {
    const dlg = document.getElementById('bd-frame');
    dlg.querySelector('iframe').src = `${page}.html?embed=1${q ? '&' + q : ''}`;
    dlg.addEventListener('close', () => { dlg.querySelector('iframe').src = 'about:blank'; refresh(true); }, { once: true });
    dlg.showModal();
  }
  /* 진행 단계 칸: 날짜가 아니라 그 단계의 서류를 연다 */
  const REC = { consult: ['consult'], assess: ['need', 'fall', 'sore', 'cog'], plan: ['plan'], visit: ['duty'], review: ['review'] };
  function openStage(pid, id) {
    if (id === 'contract') { LTC.pactUI.open(pid); return true; } if (!REC[id]) return false;
    const l = (store.data.notes || []).filter((r) => r.clientId === pid && REC[id].includes(r.type)).sort((a, b) => b.date.localeCompare(a.date))[0]; LTC.notesUI.open('client', pid, l ? l.type : REC[id][0], l ? l.id : ''); return true;
  }
  function openCell(td) {
    const d = td.dataset;
    if (d.note) { const [who, pid, type, id, kind, a, z] = d.note.split('|'); LTC.notesUI.open(who, pid, type, id, Object.assign({ kind }, a ? { date: LTC.notesUI.dayIn(pid, type, a, z) } : {})); return; }
    if (d.act) { ({ outpay: openOutPay, push: openPush }[d.act] || openGrant)(d.go); return; }
    if (d.doc) { const C = gid[0] === 'c'; LTC.docsUI.view(personOf(d.go), C ? 'client' : 'staff', d.doc, ''); return; }   // 서류 칸: 그 서류를 바로 본다
    if (d.stage && gid === 'c-flow' && openStage(d.go, d.stage)) return;
    if (d.page) { LTC.ui.goTo(link(d.page)); return; }
    if (d.mo) { LTC.careRecUI.month(d.mo, d.go); return; }
    const [page, q] = d.week !== undefined && d.week ? ['weekly', ''] : d.tab ? [gid[0] === 'c' ? 'clients' : 'staff', `tab=${d.tab}`] : FRAME[gid] || ['clients', ''];
    frame(page, `sel=${encodeURIComponent(d.go)}${q ? '&' + q : ''}`);
  }
  app.addEventListener('keydown', (e) => { const td = e.target.closest && e.target.closest('td.bd-click'); if (td && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openCell(td); } });
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const NOTE = { 'c-visit': '칸을 누르면 그달 방문마다 기록지를 쓰고 고칩니다. 숫자는 기록한 방문 / 잡힌 일정입니다.', 'c-copay': '청구액에서 입금액을 뺀 상태입니다. 청구자료를 올린 달만 나옵니다.', 'c-docs': '서류 대장에 적어 둔 날짜입니다.', 's-docs': '서류 대장에 적어 둔 날짜입니다.', 'c-case': '직원이 바뀌면 급여를 하기 전에 인계하고, 첫 급여일부터 14일 안에 수급자와 상담합니다. 사례관리 회의는 회의록에서 씁니다.', 'c-end': '이용을 마치는 분은 위의 종결 쓰기에서 시작합니다. 표에는 고른 해에 종결한 분이 나옵니다. 다른 기관이나 다른 서비스로 옮긴 분은 연계기록지까지 씁니다.', 's-talk': '요양보호사는 분기마다 한 번 상담합니다. 새 직원은 입사한 다음 분기부터입니다.', 's-health': '모든 직원이 해마다 받습니다. 새 직원은 근무를 시작하는 날까지 결과가 있어야 합니다.', 's-griev': '고충이 들어오면 ‘접수’를 눌러 씁니다.', 's-leave': '입사일을 기준으로 세고, 연차와 반차만 뺍니다. 출근율이 80%에 못 미치는 등 날수가 다르면 발생 칸을 눌러 고칩니다. 시급 직원의 연차수당은 근무·수당의 연차 칸에 넣은 시간으로 줍니다.' };

  /* 연차 발생 날수를 직접 고친다. 고친 값은 그 1년에만 쓴다 */
  function openGrant(id) {
    const K = LTC.kit, s = store.data.staff.find((x) => x.id === id), L = LTC.leave.of(s, store.data, today()), p = L.period; if (!p) return;
    K.win(`${s.name} 연차 날수`, `<p class="nt-facts"><span>기간 <b>${p.from.replace(/-/g, '.')} ~ ${p.to.replace(/-/g, '.')} 전날</b></span><span>입사일로 센 날수 <b>${p.grant}일</b></span>${L.why ? `<span>${esc(L.why)}</span>` : ''}</p><label class="f">발생한 날수<input type="number" name="n" min="0" max="60" step="0.5" value="${L.own ? L.grant : ''}" placeholder="비우면 저절로 셉니다"></label>`, K.SAVE, (form, f) => {
      form.addEventListener('submit', () => { const v = f('n').value, all = store.data.leaveSet = Object.assign({}, store.data.leaveSet), mine = Object.assign({}, all[id]); if (v === '') delete mine[p.from]; else mine[p.from] = Math.max(0, Number(v) || 0); if (Object.keys(mine).length) all[id] = mine; else delete all[id]; store.save(); document.getElementById('dlg').close(); render(); toast('저장했습니다.'); }); });
  }
  /* 퇴사한 뒤 14일 안에 임금과 퇴직금을 준 기록 */
  function openOutPay(id) {
    const K = LTC.kit, O = LTC.orgDue, s = store.data.staff.find((x) => x.id === id), o = (s.flow || {}).out || {}, dot = (d) => (d || '').replace(/-/g, '.'), D = (l, k) => `<label class="f">${l}<input type="date" name="${k}" value="${esc(o[k] || '')}"></label>`, C = (l, k) => `<label class="check"><input type="checkbox" name="${k}"${o[k] ? ' checked' : ''}> ${l}</label>`;
    K.win(`${s.name} 임금·퇴직금 지급`, `<p class="nt-facts"><span>퇴사일 <b>${dot(s.leave)}</b></span><span>줄 기한 <b>${dot(LTC.leave.dayAfter(s.leave, 14))}</b></span><span>퇴사한 날부터 14일 안에 줍니다. 서로 합의하면 늦출 수 있습니다.</span></p>
      <div class="grid">${D('임금 준 날', 'wage')}${D('퇴직금 준 날', 'sev')}</div><div class="nt-people od-ck">${C('퇴직연금 계좌(IRP)로 보냄', 'irp')}${C('퇴직금 대상 아님 (1년 미만이거나 주 15시간 미만)', 'none')}</div>
      <h3>늦추기로 한 경우</h3><div class="grid" data-may>${D('합의한 날', 'agree')}${D('합의한 지급일', 'until')}</div><label class="f" style="margin-top:14px">메모<textarea name="memo" rows="2">${esc(o.memo || '')}</textarea></label>
      ${K.flow(K.go('payroll', '급여대장') + K.go('pays?v=retire', '퇴직적립금'), K.go('pays?v=report', '신고 자료'))}`, `${Object.keys(o).length ? '<button type="button" class="btn danger" data-del>지우기</button>' : ''}${K.SAVE}`, (form, f) => {
      const save = (out, t) => { store.data.staff = store.data.staff.map((x) => { if (x.id !== id) return x; const flow = Object.assign({}, x.flow); if (Object.keys(out).length) flow.out = out; else delete flow.out; return Object.assign({}, x, { flow }); }); store.save(); document.getElementById('dlg').close(); render(); toast(t); };
      const del = form.querySelector('[data-del]'); if (del) del.addEventListener('click', async () => { document.getElementById('dlg').close(); if (await LTC.links.ask({ title: `${s.name} 임금·퇴직금 지급 기록을 지울까요?`, sections: LTC.links.list('이 기록을 쓰는 곳', '미작성으로 바뀜', ['기관 할 일']) })) save({}, '지웠습니다.'); });
      form.addEventListener('submit', () => { const v = {}; ['wage', 'sev', 'agree', 'until', 'memo'].forEach((k) => { v[k] = f(k).value; }); ['irp', 'none'].forEach((k) => { v[k] = f(k).checked; });
        if (v.until && !v.agree) { toast('늦추기로 합의한 날을 넣어 주세요.'); f('agree').focus(); return; } if (v.until && v.until < s.leave) { toast('합의한 지급일이 퇴사일보다 빠릅니다.'); f('until').focus(); return; } if (v.sev && v.none) { toast('퇴직금 준 날을 넣었으면 ‘퇴직금 대상 아님’은 빼 주세요.'); return; }
        save(O.cleanOut(v), '저장했습니다.'); }); });
  }
  /* 연차 사용 촉진: 남은 날을 알린 날, 직원이 답한 날, 센터가 정해 알린 날을 따로 */
  function openPush(id) {
    const K = LTC.kit, s = store.data.staff.find((x) => x.id === id), P = LTC.orgDue.push(s, store.data, today()); if (!P) return; const v = P.v, dot = (d) => (d || '').replace(/-/g, '.'), key = `p:${P.p.from}`, D = (l, k) => `<label class="f">${l}<input type="date" name="${k}" value="${esc(v[k] || '')}"></label>`;
    K.win(`${s.name} 연차 사용 촉진`, `<p class="nt-facts"><span>남은 연차 <b>${LTC.fmt(P.left)}일</b></span><span>없어지는 날 <b>${dot(P.p.to)}</b></span></p><p class="hint">차례대로 서면으로 알리면 쓰지 않은 연차의 수당을 주지 않아도 됩니다. 꼭 해야 하는 일은 아닙니다. (근로기준법 제61조)</p>
      <table class="ag-t" data-nonum data-nosort><thead><tr><th scope="col">차례</th><th scope="col">언제</th><th scope="col">한 날</th></tr></thead><tbody>${[['ask', '남은 날수를 알리고 쓸 날을 정해 달라고 서면으로 요청', `${dot(P.from)} ~ ${dot(P.askBy)}`], ['got', '직원이 쓸 날을 정해 알려 옴', '요청받고 10일 안'], ['set', '답이 없으면 센터가 쓸 날을 정해 서면으로 알림', `${dot(P.setBy)}까지`]].map(([k, l, w], i) => `<tr><th scope="row" style="text-align:left">${i + 1}. ${l}</th><td>${w}</td><td><input type="date" name="${k}" value="${esc(v[k] || '')}" aria-label="${l}"></td></tr>`).join('')}</tbody></table>
      <label class="f" style="margin-top:14px">정한 휴가 날<textarea name="plan" rows="2" placeholder="예: 12월 7일, 8일">${esc(v.plan || '')}</textarea></label>${K.flow('<span class="hint">입사일과 휴가 기록에서 셌습니다</span>', K.go(`forms?f=s-push&p=${encodeURIComponent(id)}`, '사용 촉진 통지서 인쇄'))}`, `${Object.keys(v).length ? '<button type="button" class="btn danger" data-del>지우기</button>' : ''}${K.SAVE}`, (form, f) => {
      const save = (x, t) => { const all = store.data.leaveSet = Object.assign({}, store.data.leaveSet), mine = Object.assign({}, all[id]); if (Object.keys(x).length) mine[key] = x; else delete mine[key]; if (Object.keys(mine).length) all[id] = mine; else delete all[id]; store.save(); document.getElementById('dlg').close(); render(); toast(t); };
      const del = form.querySelector('[data-del]'); if (del) del.addEventListener('click', async () => { document.getElementById('dlg').close(); if (await LTC.links.ask({ title: `${s.name} 연차 사용 촉진 기록을 지울까요?`, sections: LTC.links.list('이 기록을 쓰는 곳', '함께 빠짐', ['연차·휴가']) })) save({}, '지웠습니다.'); });
      form.addEventListener('submit', () => { const x = {}; ['ask', 'got', 'set', 'plan'].forEach((k) => { const t = f(k).value.trim(); if (t) x[k] = t; }); if ((x.got || x.set) && !x.ask) { toast('남은 날수를 알린 날을 먼저 넣어 주세요.'); f('ask').focus(); return; } const bad = ['got', 'set'].find((k) => x[k] && x[k] < x.ask); if (bad) { toast('알린 날보다 빠른 날입니다.'); f(bad).focus(); return; } save(x, '저장했습니다.'); }); });
  }
  /* 종결·퇴사: 표에 아직 없는 사람을 골라 바로 시작한다 */
  function pickOut() {
    const K = LTC.kit, isC = gid === 'c-end', l = isC ? store.data.clients.filter((c) => c.name && B.stageOf(c, store.data, today()) !== '종결').sort(K.byName) : store.data.staff.filter((s) => s.name && !s.leave).sort(K.byName); if (!l.length) { toast(isC ? '이용 중인 수급자가 없습니다.' : '근무 중인 직원이 없습니다.'); return; }
    K.win(isC ? '종결 쓰기' : '휴직·퇴사 쓰기', `<label class="f">${isC ? '이용을 마치는 분' : '직원'}${select([['', '고르기']].concat(l.map((x) => [x.id, x.name])), '', { name: 'who' })}</label>${isC ? '' : K.radios('kind', [['retire', '퇴사'], ['pause', '휴직']], 'retire', '무엇을 쓸까요')}`, '<button type="submit" class="btn main">다음</button>', (form, f) => { form.addEventListener('submit', () => { const id = f('who').value; if (!id) { toast(isC ? '수급자를 골라 주세요.' : '직원을 골라 주세요.'); return; } const kind = isC ? '' : f('kind').value; document.getElementById('dlg').close(); if (isC) { const k = LTC.notes.closing(store.data.clients.find((x) => x.id === id), LTC.notesUI.recsOf('client')); LTC.notesUI.open('client', id, 'close', k.close ? k.close.id : ''); } else frame('staff', `sel=${encodeURIComponent(id)}&tab=${kind}`); }); });
  }
  function pickLeave() {
    const K = LTC.kit, l = store.data.staff.filter((s) => B.staffStage(s, today()) === '근무 중').sort(K.byName); if (!l.length) { toast('근무 중인 직원이 없습니다.'); return; }
    K.win('휴가 넣기', `<label class="f">쉬는 직원${select([['', '고르기']].concat(l.map((s) => [s.id, s.name])), '', { name: 'who' })}</label>`, '<button type="submit" class="btn main">다음</button>', (form, f) => { form.addEventListener('submit', () => { const id = f('who').value; if (!id) { toast('직원을 골라 주세요.'); return; } document.getElementById('dlg').close(); LTC.notesUI.open('staff', id, 'leave', ''); }); });
  }

  /* 창에서 고친 것을 표에 다시 그린다. 화면 전체를 새로 불러오지 않아 보던 자리가 그대로다 */
  let failed = false, copay = B.copayer(store.data);
  async function refresh(week) {
    store.load(); copay = B.copayer(store.data); Object.keys(helpers).forEach((k) => { delete helpers[k]; }); LTC.ui.renderRail(); render();
    if (!week || !weekly) return; if (!(WS && WS.on)) { weekly = Array.isArray(store.data.weekly) ? store.data.weekly : []; return; }
    try { const l = (await WS.load()).list || []; if (JSON.stringify(l) !== JSON.stringify(weekly)) { weekly = l; render(); } } catch (e) { /* 다음에 열 때 다시 읽는다 */ }
  }
  document.addEventListener('up-done', () => refresh(true));
  async function loadWeekly(quiet) {
    if (weekly || loading) return;
    if (!(WS && WS.on)) { weekly = Array.isArray(store.data.weekly) ? store.data.weekly : []; return; }
    loading = true;
    try { weekly = (await WS.load()).list || []; } catch (e) { failed = true; if (!quiet) { weekly = []; toast(e.message); } }
    loading = false; if (weekly) render();
  }
  const personOf = (id) => store.data.clients.concat(store.data.staff).find((p) => p.id === id) || {};
  const helpers = {}; // 수급자마다 맡은 요양보호사 이름
  const helperOf = (id) => { if (!(id in helpers)) { const i = LTC.clientFlow.svcInfo(id, store.data.months, ymNow()); helpers[id] = i ? Array.from(new Set(i.items.flatMap((x) => x.staffIds))).map((s) => personOf(s).name).filter(Boolean) : []; } return helpers[id]; };
  const RANK = { over: 0, soon: 1, todo: 2 };
  const stateOf = (c) => (c.k === 'na' ? '' : c.u || (c.k === 'ok' ? 'done' : c.k === 'warn' ? 'soon' : c.k === 'err' ? 'over' : B.urgent(c.by, today())));
  function view() {
    const isC = gid[0] === 'c', isH = gid === 'c-home' || gid === 's-home', out = isC ? '종결' : '퇴사', mixed = isH || /-(flow|basic|out)$/.test(gid), S = isC ? STAGES : SSTAGES, t = B.build(gid, store.data, { today: today(), ym: ymNow(), byYear: true, all: all || mixed, weekly: weekly || (gid === 'c-home' ? null : []), copay });
    t.rows.forEach((r) => { const p = personOf(r.id); r.p = p; r.stage = isC ? B.stageOf(p, store.data, today()) : B.staffStage(p, today()); r.lack = r.cells.some((c) => ['over', 'soon', 'todo'].includes(stateOf(c)) && c.k !== 'ok'); });
    const stages = {}; t.rows.forEach((r) => { stages[r.stage] = (stages[r.stage] || 0) + 1; });
    let list = t.rows.filter((r) => (!f.lack || (f.lack === 'yes') === r.lack) && (!f.grade || (isC ? r.p.grade : r.p.job) === f.grade) && (!f.look || r.cells.some((c) => c.risk === f.look)) && (!f.who || helperOf(r.id).includes(f.who)));
    if (f.stage && S.some(([x]) => x === f.stage)) list = list.filter((r) => r.stage === f.stage); else if (!all && mixed && gid !== 's-out') list = list.filter((r) => r.stage !== out);
    if (isH) { list = list.filter((r) => !f.work || !r.cells.work.by[f.work] || r.cells.work.by[f.work].list.length);
      if (f.sort === 'urgent') list.sort((a, b) => { const x = a.cells.work.all[0], y = b.cells.work.all[0]; return (x ? RANK[x.u] : 9) - (y ? RANK[y.u] : 9) || ((x && x.by) || '9').localeCompare((y && y.by) || '9') || a.name.localeCompare(b.name, 'ko'); });
      if (f.sort === 'flow') list.sort((a, b) => S.findIndex(([s]) => s === a.stage) - S.findIndex(([s]) => s === b.stage) || a.name.localeCompare(b.name, 'ko')); }
    { const last = (r) => r.stage === out || !r.name; list = list.filter((r) => !last(r)).concat(list.filter((r) => r.name && last(r)), list.filter((r) => !r.name)); } // 종결·퇴사는 이용·근무 중인 분들 뒤에, 이름이 빈 줄은 맨 끝에
    return Object.assign(t, { shown: list, stages });
  }
  // 연도를 고른 표에서는 같은 해 날짜의 연도를 빼고 보여 준다: 26.12.22 → 12.22
  const short = (t) => (BYYEAR.includes(gid) && gid !== 'c-end' ? String(t).replace(new RegExp(`^${yearNow().slice(2)}\\.(\\d\\d\\.\\d\\d)$`), '$1') : t);
  const td = (c, r) => {
    const st = stateOf(c), click = c.n || c.tab || c.page || c.act || FRAME[gid], text = c.m || (st === 'over' || st === 'soon' || st === 'todo' ? SHORT[c.t] || c.t : short(c.t)), sub = c.s2 !== undefined ? c.s2 : c.s;
    const at = !click ? '' : ` tabindex="0" role="button"${c.n ? ` data-note="${esc([c.n.who, c.n.pid, c.n.type, c.n.id, c.n.kind].concat(c.n.span || []).join('|'))}"` : c.page ? ` data-page="${c.page}"` : ` data-go="${r.id}"${c.act ? ` data-act="${c.act}"` : ''}${c.doc ? ` data-doc="${esc(c.doc)}"` : ''}${c.stage ? ` data-stage="${c.stage}"` : ''}${c.tab ? ` data-tab="${c.tab}"` : ''}${c.week ? ` data-week="${c.week}"` : ''}${c.mo ? ` data-mo="${c.mo}"` : ''}`}`;
    return `<td class="bd-${c.k}${click ? ' bd-click' : ''}"${at}><span class="cb ${st || 'none'}"><span>${esc(text)}</span>${c.b ? `<em>${esc(c.b)}</em>` : ''}${sub ? `<small>${esc(sub)}</small>` : ''}</span></td>`;
  };
  const pickBox = (name, label, list) => `<label class="fsel${f[name] ? ' on' : ''}"><span>${label}</span>${select(list, f[name], { name: `f-${name}` })}</label>`;

  start(() => {
    document.body.classList.toggle('by-month', gid === 'c-weekly');
    const isC = gid[0] === 'c', home = gid === 'c-home' || gid === 's-home', STG = isC ? STAGES : SSTAGES, out = isC ? '종결한 분' : '퇴사한 직원';
    if (gid === 'c-weekly' && !weekly) { loadWeekly(); if (!weekly) { app.innerHTML = `${bar('통합 현황', '')}<p class="hint">서버에서 주간 기록을 불러오는 중입니다.</p>`; return; } }
    if (gid === 'c-home' && !weekly && !failed) loadWeekly(true);
    const t = view(), set = SETS.find((x) => x.includes(gid)), staffNames = isC ? Array.from(new Set(t.rows.flatMap((r) => helperOf(r.id)))).sort((a, b) => a.localeCompare(b, 'ko')) : [];
    const none = `<tr class="bd-none"><td colspan="${t.cols.length + 4}">${t.rows.length ? '고른 조건에 맞는 분이 없습니다.' : gid === 'c-end' ? '이 해에 종결한 분이 없습니다.' : isC ? '등록된 수급자가 없습니다.' : '등록된 직원이 없습니다.'}</td></tr>`;
    app.innerHTML = `${bar('통합 현황', `${(gid === 'c-duty' || gid === 'c-consult') && LTC.talkUI ? LTC.talkUI.btn : ''}${LTC.up.btn(gid)}<button type="button" class="btn" id="bd-xlsx">엑셀로 받기</button><button type="button" class="btn" id="bd-print">인쇄</button>${gid === 'c-end' || gid === 's-out' ? `<button type="button" class="btn main" id="bd-out">${gid === 'c-end' ? '종결 쓰기' : '휴직·퇴사 쓰기'}</button>` : ''}${gid === 's-edu' || gid === 's-edu2' ? '<button type="button" class="btn main" id="bd-cert">수료증 올리기</button><button type="button" class="btn main" id="bd-book">일지 올리기</button><input type="file" id="bd-certfile" data-zip="own" accept=".pdf,image/*,.zip,.xlsx,.xls,.csv" multiple hidden><input type="file" id="bd-bookfile" data-zip="own" accept=".xlsx,.xls,.csv,.pdf,image/*,.zip" multiple hidden>' : gid === 's-leave' ? '<button type="button" class="btn main" id="bd-leave">휴가 넣기</button>' : !home ? '' : isC ? `<a class="btn main" href="${link('intake')}">새 초기상담</a>` : `<a class="btn main" href="${link('staff')}?add=1">직원 추가</a>`}`)}
      ${set ? `<nav class="subtabs bd-tabs" aria-label="묶음">${set.map((x) => `<a href="${link(`board?g=${x}`)}" data-g="${x}"${x === gid ? ' aria-current="page"' : ''}>${TAB[x]}</a>`).join('')}</nav>` : ''}
      ${home ? `<div class="bd-stat" role="group" aria-label="상태">${STG.map(([s, h]) => `<button type="button" data-stage="${s}" aria-pressed="${f.stage === s}"><b>${t.stages[s] || 0}</b><span>${s}</span><i class="mdot d-${h}"></i></button>`).join('')}</div>` : ''}
      <div class="bd-bar"><input type="search" class="find" id="bd-q" data-key="bd-q" placeholder="${isC ? '수급자, 요양보호사' : '직원'}" aria-label="찾기" value="${esc(f.q)}">
        ${BYYEAR.includes(gid) ? `<label class="fsel"><span>연도</span>${select(years().map((y) => [y, y]), yearNow(), { name: 'bd-year' })}</label>` : ''}
        ${pickBox('lack', '할 일', [['', '전체'], ['yes', '있음'], ['no', '없음']])}
        ${home ? pickBox('work', '할 일 종류', [['', '전체']].concat((isC ? B.WORK : B.SWORK).map((w) => [w.id, w.label]))) : ''}
        ${isC ? pickBox('grade', '등급', [['', '전체']].concat(LTC.GRADES.map((g) => [g.id, g.label]))) : pickBox('grade', '직종', [['', '전체']].concat(LTC.JOBS.map((j) => [j.id, j.label.split(' · ')[0]])))}
        ${gid === 'c-assess' ? pickBox('look', '살펴볼 분', [['', '전체'], ['고위험', '낙상·욕창 고위험'], ['위험', '낙상·욕창 위험'], ['저하의심', '인지 저하 의심'], ['치매진단', '치매 진단']]) : ''}
        ${staffNames.length ? pickBox('who', '요양보호사', [['', '전체']].concat(staffNames.map((n) => [n, n]))) : ''}
        ${home ? pickBox('sort', '차례', [['urgent', '급한 순'], ['flow', '흐름 순'], ['name', '이름순']]) : ''}
        <label class="fsel"><span>대상</span>${select([['', gid === 's-out' ? '모든 직원' : home || /-(flow|basic)$/.test(gid) ? `${out} 빼고` : isC ? '그 해 이용한 분' : '그 해 근무한 직원'], ['1', '모두']], all ? '1' : '', { name: 'bd-all' })}</label>
        <b class="bd-n" id="bd-n"></b></div>
      <div class="scroll bd-wrap"><table class="bd v2${home ? ' home' : ''}${t.cols.length > 11 ? ' many months' : ''}${gid.endsWith('-basic') || gid === 's-leave' ? ' flat' : ''}" data-sort-keep data-sort-head><thead><tr><th scope="col" class="bd-name">${isC ? '수급자' : '직원'}</th><th scope="col" class="bd-g">${isC ? '등급' : '직종'}</th><th scope="col" class="bd-st">상태</th>${t.cols.map((c) => `<th scope="col"${c.hue ? ` class="hue d-${c.hue}"` : ''}>${esc(c.label)}</th>`).join('')}${home ? '<th scope="col" class="bd-next">먼저 할 일</th>' : ''}</tr>
        ${home || gid === 's-griev' || gid === 's-out' || gid === 's-leave' ? '' : `<tr class="bd-count"><td colspan="2">쓴 사람 / 대상</td><td class="bd-g"></td>${t.count.map((c) => `<td>${c.done} / ${c.target}</td>`).join('')}</tr>`}</thead>
        <tbody>${t.shown.map((r) => { const w = r.cells.work, n1 = w && w.all[0], hue = (STG.find(([s]) => s === r.stage) || ['', 'record'])[1];
          return `<tr${r.stage === (isC ? '종결' : '퇴사') || !r.name ? ' data-gone' : ''} data-q="${esc([r.name].concat(isC ? helperOf(r.id) : []).join(' '))}"><th scope="row" class="bd-name"><a href="${link(isC ? 'clients' : 'staff')}?sel=${encodeURIComponent(r.id)}">${esc(r.name)}</a></th><td class="bd-g">${esc(isC ? String((LTC.GRADES.find((g) => g.id === r.p.grade) || {}).label || '–').replace('등급', '') : ((LTC.JOBS.find((j) => j.id === r.p.job) || {}).label || '–').split(' · ')[0])}</td><td class="bd-st"><i class="mdot d-${hue}"></i> ${r.stage}</td>${r.cells.map((c) => td(c, r)).join('')}${home ? `<td class="bd-next">${n1 ? `<span class="tagu ${n1.u}">${B.tagOf(n1, today())}</span> ${esc(n1.text)}${w.all.length > 1 ? ` 외 ${w.all.length - 1}` : ''}` : '<span class="mut">없음</span>'}</td>` : ''}</tr>`; }).join('') || none}</tbody></table></div>
      ${NOTE[gid] || (gid === 'c-home' && failed) ? `<p class="hint bd-legend">${esc(gid === 'c-home' ? '서버에 닿지 않아 상태변화기록은 할 일에서 뺐습니다.' : NOTE[gid])}</p>` : ''}
      <dialog id="dlg" aria-labelledby="dlg-title"></dialog><dialog id="bd-frame" class="big" aria-label="자세히 보기"><div class="sheet"><iframe title="자세히 보기"></iframe><div class="foot"><button type="button" class="btn main" id="bd-close" autofocus>확인</button></div></div></dialog>`;
    find();
  });
  function find() {
    const q = f.q.replace(/\s/g, ''); let n = 0;
    app.querySelectorAll('table.bd tbody tr[data-q]').forEach((tr) => { const on = tr.dataset.q.split(' ').some((x) => LTC.ui.has(x, q)) || LTC.ui.has(tr.dataset.q, q); tr.hidden = !on; if (on) n += 1; });
    const el = document.getElementById('bd-n'); if (el) el.textContent = `${n}명`;
  }

  /* 인쇄: 수급자·직원 현황, 화면의 표, 교육 기록지와 서명 목록. 화면에서 거른 사람만 나온다 */
  function openPaper() {
    const P = LTC.papers, D = store.data, isC = gid[0] === 'c', g = B.GROUPS.find((x) => x.id === gid), dot = P.dot, org = (D.org || {}).name, q = f.q.replace(/\s/g, ''), t = view(), rows = t.shown.filter((r) => !q || [r.name].concat(isC ? helperOf(r.id) : []).join('').replace(/\s/g, '').includes(q)), base = /-(home|flow|basic)$/.test(gid), left = BYYEAR.includes(gid) ? `${yearNow()}년` : `${dot(today())} 기준`, edu = gid === 's-edu' || gid === 's-edu2';
    const who = () => P.list({ title: isC ? '수급자 현황' : '직원 현황', left, org, heads: isC ? ['연번', '상태', '이름', '등급', '본인부담률', '인정기간 끝나는 날', '담당 요양보호사'] : ['연번', '상태', '이름', '생년월일', '직종', '입사일', '퇴사일', '자격증 (발급일)'],
      rows: rows.map((r, i) => (isC ? [i + 1, r.stage, r.name, P.gradeOf(r.p), P.rateOf(r.p), dot(r.p.certTo), helperOf(r.id).join(', ')] : [i + 1, r.stage, r.name, dot(r.p.birth), P.jobOf(r.p), dot(r.p.join), dot(r.p.leave), (D.snotes || []).filter((n) => n.type === 'cert' && n.clientId === r.id).map((n) => `${n.kind || ''} (${dot(n.date)})`).join(', ')])) });
    const sheet = () => P.list({ title: `${isC ? '수급자' : '직원'} ${g.label}`, left, org, heads: ['연번', isC ? '수급자' : '직원', '상태'].concat(t.cols.map((c) => c.label)), rows: rows.map((r, i) => [i + 1, r.name, r.stage].concat(r.cells.map((c) => (c.s ? `${c.t} (${c.s})` : c.t)))) });
    const list = edu ? P.sessions(D, `${yearNow()}-01-01`, `${yearNow()}-12-31`).filter((s) => rows.some((r) => s.names.includes(r.name))) : [], KIND = (gid === 's-leave' ? [['book', '연차 대장'], ['use', '휴가 사용대장']] : base ? [['who', isC ? '수급자 현황' : '직원 현황']] : []).concat([['sheet', '지금 보는 표']], edu ? [['edu', '교육 기록지'], ['sign', '교육 서명 목록']] : []);
    LTC.print.open({ title: `${isC ? '수급자' : '직원'} ${g.label} 인쇄`, start: { kind: KIND[0][0] }, fields: (v) => (KIND.length > 1 ? [['kind', '종이', KIND]] : []).concat(v.kind === 'edu' || v.kind === 'sign' ? [['key', '교육', [['', '전체']].concat(list.map((s) => [s.key, `${dot(s.date)} ${s.kind} (${s.names.length}명)`]))]] : []),
      jobs: (v) => (v.kind === 'book' || v.kind === 'use' ? (rows.length ? [() => (v.kind === 'book' ? P.leaveBook(rows.map((r) => r.p), D, yearNow() < today().slice(0, 4) ? `${yearNow()}-12-31` : today()) : P.leaveUse(rows.map((r) => r.p), D, yearNow()))] : []) : v.kind === 'edu' || v.kind === 'sign' ? list.filter((s) => !v.key || s.key === v.key).map((s) => () => P.eduSheet(s, D, v.kind === 'sign')) : rows.length ? [v.kind === 'who' ? who : sheet] : []),
      none: (v) => (v.kind === 'edu' || v.kind === 'sign' ? `${yearNow()}년에 적은 교육이 없습니다. 화면에서 다른 해를 골라 주세요.` : '화면의 표에 나온 사람이 없습니다. 찾는 말이나 조건을 바꾼 뒤 다시 누르세요.') });
  }
  app.addEventListener('input', (e) => { if (e.target.id === 'bd-q') { f.q = e.target.value; find(); } });
  app.addEventListener('click', (e) => {
    if (e.target.id === 'bd-close') { document.getElementById('bd-frame').close(); return; }
    const c = e.target.closest('td.bd-click'); if (c) { openCell(c); return; }
    const b = e.target.closest('[data-stage],#bd-print,#bd-xlsx,#bd-out,#bd-leave,#bd-cert,#bd-book');
    if (!b) return;
    if (b.dataset.stage) { f.stage = f.stage === b.dataset.stage ? '' : b.dataset.stage; render(); }
    else if (b.id === 'bd-out') pickOut(); else if (b.id === 'bd-leave') pickLeave();
    else if (b.id === 'bd-cert' || b.id === 'bd-book') document.getElementById(`${b.id}file`).click();
    else if (b.id === 'bd-print') openPaper();
    else if (b.id === 'bd-xlsx') {
      const t = view(), g = B.GROUPS.find((x) => x.id === gid), isC = g.who === 'clients';
      const rows = [['연번', isC ? '수급자' : '직원', '상태'].concat(t.cols.map((c) => c.label), gid === 'c-home' || gid === 's-home' ? ['먼저 할 일'] : [])].concat(t.shown.map((r, i) => [i + 1, r.name, r.stage].concat(r.cells.map((c) => (c.s ? `${c.t} (${c.s})` : c.t)), r.cells.work ? [r.cells.work.all.map((x) => x.text).join(', ')] : [])));
      LTC.ui.download(`${isC ? '수급자' : '직원'}_${g.label}_${today()}.xlsx`, LTC.sheet.writeXlsx(rows, g.label.slice(0, 20)));
    }
  });
  app.addEventListener('change', (e) => { const n = e.target.name || ''; if (e.target.id === 'bd-certfile' || e.target.id === 'bd-bookfile') { const files = Array.from(e.target.files || []); e.target.value = ''; if (files.length) LTC.noteUp('staff', () => {}).take(files); return; }
    if (n === 'bd-all') all = !!e.target.value; else if (n === 'bd-year') yr = e.target.value; else if (n.startsWith('f-')) f[n.slice(2)] = e.target.value; else return;
    render(); });
})();
