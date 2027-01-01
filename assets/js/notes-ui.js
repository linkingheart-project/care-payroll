/* 수급자·직원 기록을 쓰는 공용 부품: 여러 화면(수급자 관리, 직원 관리, 기록 화면)에서 같은 카드와 쓰기 창을 쓴다 */
(() => {
  const LTC = window.LTC, { store } = LTC, N = LTC.notes;
  const { esc, render, toast, select } = LTC.ui;
  const KEYS = { client: 'notes', staff: 'snotes' };
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const recsOf = (who) => { const k = KEYS[who]; if (!Array.isArray(store.data[k])) store.data[k] = []; return store.data[k]; };
  const sn = (id) => (store.data.staff.find((s) => s.id === id) || {}).name || '';
  const tabsOf = (who) => (who === 'staff' ? N.STAFF_TABS : N.TABS);
  /* 그 수급자를 맡은 요양보호사: 되풀이 일정과 이달·지난달 일정에서 */
  const crewOf = (id) => { const c = (store.data.clients || []).find((x) => x.id === id) || {}, on = {}, M = store.data.months || {}; (c.routine || []).forEach((r) => [r.staffId, r.staffId2].forEach((s) => { if (s) on[s] = 1; })); Object.keys(M).sort().slice(-2).forEach((m) => (M[m].plans || []).concat(M[m].visits || []).forEach((p) => { if (p.clientId === id) [p.staffId, p.staffId2].forEach((s) => { if (s) on[s] = 1; }); })); return Object.keys(on).filter((s) => store.data.staff.some((x) => x.id === s && !x.leave)); };
  /* 한 사람의 기록 카드. keys: 보여 줄 묶음(assess, consult, duty, guide / cert, edu, health, talk). bare: 카드 테두리 없이 */
  let yearOn = ''; // 기록 표에서 고른 조회 연도 ('' 이면 올해)
  document.addEventListener('change', (e) => { const s = e.target.closest && e.target.closest('[data-nyear]'); if (!s) return; yearOn = s.value; document.querySelectorAll('[data-nyear]').forEach((x) => { x.value = yearOn; }); document.querySelectorAll('tr.nt-row').forEach((tr) => { tr.hidden = yearOn !== 'all' && tr.dataset.y !== yearOn; }); document.querySelectorAll('.nt-grid').forEach((g) => { g.hidden = g.dataset.y !== (yearOn === 'all' ? String(new Date().getFullYear()) : yearOn); }); });
  /* 이용을 시작하기 전이거나 종결한 뒤의 기간은 쓸 것이 아니다 → 칸에 적을 말 */
  /* 지난 달·분기 칸을 눌러 새로 쓸 때의 날짜: 그 기간의 실제 방문일(공단에 전송한 사회복지사 방문), 없으면 비워 두고 고르게 한다 */
  function dayIn(pid, type, a, z) { const now = today(); if (a <= now && now <= z) return now; if (type !== 'duty' && type !== 'consult') return ''; const m = (store.data.months || {})[a.slice(0, 7)] || {}, v = (m.sw || []).filter((x) => x[0] === pid).map((x) => `${a.slice(0, 7)}-${String(x[2]).padStart(2, '0')}`).sort()[0]; return v || ''; }
  const outOf = N.outOf, freeCell = (why, attrs) => `<button type="button" class="nt-cell add free" ${attrs} title="평가에서 확인하지 않습니다. 쓰려면 누르세요"><b>${N.SKIP}</b><small>${why}</small></button>`;
  /* 기초평가·계획: 회차 하나가 한 줄. 반기마다 1회차는 꼭 할 것, 그 밖의 칸은 필요한 것만 쓴다 */
  function roundGrid(p, list, y, at, now, done) {
    const F = p.flow || {}, start = (F.service || {}).date || (F.contract || {}).date || '', end = (F.end || {}).date || '', md = (d) => `${Number(d.slice(5, 7))}.${d.slice(8)}`;
    const due = (a, z) => a <= now && !(start && start > z) && !(end && end < a), H = [[1, '상반기', `${y}-01-01`, `${y}-06-30`], [2, '하반기', `${y}-07-01`, `${y}-12-31`]], groups = N.roundsOf(p, list, y);
    const hasIn = (t, a, z) => list.some((r) => r.type === t && r.date >= a && r.date <= z), firstDue = (H.find(([, , a, z]) => due(a, z)) || [0])[0];
    const line = ([h, , a, z], g) => {
      const of = (t) => g.recs.filter((r) => r.type === t), open = due(a, z), attrs = (t) => `data-nnew="${t}" data-nkey="${g.key}" data-ny="${y}" ${at}`;
      const cell = (t) => { const yr = t === 'need' || t === 'plan', why = N.freeOf(p, t, yr ? `${y}-01-01` : a, yr ? `${y}-12-31` : z); if (hid(t)) return '<td><span class="nt-cell na">숨김</span></td>'; const l = of(t), year = t === 'need' || t === 'plan', must = g.no === 1 && (year ? h === firstDue && !hasIn(t, `${y}-01-01`, `${y}-12-31`) && !groups.some((x) => x.recs.some((r) => r.type === t)) : open && !hasIn(t, a, z)), by = year ? `${y}-12-31` : z;
        return `<td>${l.length ? l.map(done).join('') : must && why ? freeCell(why, attrs(t)) : must ? `<button type="button" class="nt-cell no ${LTC.board ? LTC.board.urgent(by, now) : ''}" ${attrs(t)}>쓰기</button>` : open ? `<button type="button" class="nt-cell add" ${attrs(t)} aria-label="${esc(N.TYPES[t].label)} 쓰기" title="이 회차에 쓰기">–</button>` : `<span class="nt-cell na">${outOf(p, a, z) || '–'}</span>`}</td>`; };
      const sign = hid('plan') ? '<td><span class="nt-cell na">숨김</span></td>' : `<td>${of('plan').map((r) => (r.told && r.sent ? `<button type="button" class="nt-cell ok" data-nedit="${r.id}" ${at}><b>서명 ${md(r.told)}</b><small>통보 ${md(r.sent)}</small></button>` : `<button type="button" class="nt-cell no" data-nedit="${r.id}" ${at}>${r.told ? '통보일 넣기' : '서명 받기'}</button>`)).join('') || '<span class="nt-cell na">–</span>'}</td>`;
      const span = g.recs.length ? (g.from === g.to ? md(g.from) : `${md(g.from)} ~ ${md(g.to)}`) : '';
      return `<th scope="row" class="nt-rn">${g.ph ? `<span class="nt-cell">1회차<small>정기</small></span>` : `<button type="button" class="nt-cell" data-nround="${g.key}" data-ny="${y}" ${at} title="회차의 반기와 이유 고치기"><b>${g.no}회차 ${esc(g.why)}</b><small>${span || '아직 쓴 것 없음'}</small></button>`}</th>${['fall', 'sore', 'cog', 'need', 'plan'].map(cell).join('')}${sign}${cell('review')}`;
    };
    return `<table class="nt-g nt-r"><colgroup><col style="width:62px"><col style="width:150px"><col><col><col><col><col><col><col></colgroup><thead><tr><th scope="col" rowspan="2">반기</th><th scope="col" rowspan="2">회차</th><th scope="colgroup" colspan="4">기초평가</th><th scope="colgroup" colspan="2">급여제공계획</th><th scope="col" rowspan="2">결과평가<small>반기 1회</small></th></tr>
      <tr><th scope="col">낙상위험도<small>반기 1회</small></th><th scope="col">욕창위험도<small>반기 1회</small></th><th scope="col">인지기능<small>반기 1회</small></th><th scope="col">욕구사정<small>연 1회</small></th><th scope="col">계획서<small>연 1회, 바뀔 때</small></th><th scope="col">설명·서명<small>공단 통보</small></th></tr></thead>
      ${H.map((x) => { const l = groups.filter((g) => g.h === x[0]), rows = l.length ? l : [{ key: `ph-${x[0]}`, ph: true, no: 1, recs: [] }]; return `<tbody>${rows.map((g, i) => `<tr>${i ? '' : `<th scope="rowgroup" rowspan="${rows.length}">${x[1]}</th>`}${line(x, g)}</tr>`).join('')}</tbody>`; }).join('')}</table><p class="hint">날짜가 달라도 같은 회차면 한 줄에 나옵니다. 회차를 누르면 이유를 고칩니다.</p>`;
  }
  const HALF = [['1', '상반기'], ['2', '하반기']];
  /* 새 회차 시작, 회차 고치기 */
  function openRound(pid, y, key) {
    const c = store.data.clients.find((x) => x.id === pid), dlg = document.getElementById('dlg'), all = () => recsOf('client'), g = key ? N.roundsOf(c, all(), y).find((x) => x.key === key) : null, now = today(), yNow = Number(now.slice(0, 4));
    if (key && !g) return;
    const why = g ? (N.WHY.includes(g.why) ? g.why : '기타') : '상태 변화';
    dlg.classList.remove('big');
    dlg.innerHTML = `<form method="dialog" class="nt-form nt-round" novalidate><div class="body"><h2 id="dlg-title">${esc(c.name)} ${g ? `${g.h === 1 ? '상반기' : '하반기'} ${g.no}회차 고치기` : '새 회차 시작'}</h2>
      <div class="nt-head">${g ? '' : `<label class="f">연도${select([yNow, yNow - 1, yNow - 2].map((v) => [String(v), `${v}년`]), String(y || yNow), { name: 'y' })}</label>`}<label class="f">반기${select(HALF, String(g ? g.h : now.slice(5, 7) <= '06' ? 1 : 2), { name: 'h' })}</label><label class="f">하게 된 이유${select(N.WHY.map((v) => [v, v]), why, { name: 'why' })}</label></div>
      <p class="hint">${g ? (g.recs.length ? `이 회차에 쓴 것: ${esc(g.recs.map((r) => `${N.TYPES[r.type].label} ${r.date.slice(5).replace('-', '.')}`).join(', '))}` : '아직 쓴 것이 없는 회차입니다.') : '회차를 만들면 표에 한 줄이 생깁니다. 필요한 평가만 골라 쓰면 됩니다.'}</p></div>
      <div class="foot nt-side"><button type="submit" class="btn main">저장</button><button type="button" class="btn" data-rx="close">닫기</button>${g && g.id && !g.recs.length ? '<button type="button" class="btn danger" data-rx="del">빈 회차 지우기</button>' : ''}</div></form>`;
    const form = dlg.querySelector('form'), v = (n) => form.elements.namedItem(n).value;
    form.addEventListener('click', async (e) => { const x = e.target.dataset.rx; if (!x) return; if (x === 'del' && !(await LTC.links.ask({ title: '이 회차를 지울까요?', sections: LTC.links.any(store.data, g) }))) return; dlg.close(); if (x === 'del') { c.rounds = c.rounds.filter((r) => r.id !== g.id); store.save(); render(); toast('빈 회차를 지웠습니다.'); } });
    form.addEventListener('submit', (e) => { e.preventDefault();
      if (g) { const id = N.fixRounds(c, all(), y, store.id)[g.key], r = c.rounds.find((x) => x.id === id); r.h = Number(v('h')); r.why = v('why'); } else { yearOn = v('y'); N.addRound(c, all(), { y: v('y'), h: v('h'), why: v('why'), at: now }, store.id); }
      store.save(); dlg.close(); render(); toast(g ? '저장했습니다.' : '새 회차를 만들었습니다. 표에서 쓸 평가를 누르세요.'); });
    dlg.showModal();
  }
  const hid = (t) => !!LTC.roles && !!LTC.roles.NOTE[t] && !LTC.ui.lvl(LTC.roles.NOTE[t]); // 숨긴 메뉴의 기록은 다른 화면의 표에도 내지 않는다
  function card(p, who, keys, bare) {
    return keys.map((key) => {
      const types = Object.keys(N.TYPES).filter((k) => N.whoOf(k) === who && N.TYPES[k].tab === key && !hid(k)), label = (tabsOf(who).find(([k]) => k === key) || ['', key])[1];
      if (!types.length) return '';
      const list = recsOf(who).filter((r) => r.clientId === p.id && types.includes(r.type)).sort((a, b) => b.date.localeCompare(a.date));
      const yNow = String(new Date().getFullYear()), years = Array.from(new Set(list.map((r) => r.date.slice(0, 4)).concat(yNow, /^\d{4}$/.test(yearOn) ? yearOn : []))).sort().reverse(), yOn = years.includes(yearOn) || yearOn === 'all' ? yearOn : yNow;
      /* 케어포식 현황표: 주기마다 썼는지 한눈에. 칸을 누르면 그 기록이 열리고, 미작성 칸을 누르면 새로 쓴다 */
      const EV = { half: ['반기 1회', 2], year: ['연 1회', 1], month: ['월 1회', 12] }, at = `data-nwho="${who}" data-npid="${p.id}"`, now = today();
      const gridOf = (y) => {
        const inY = list.filter((r) => r.date.slice(0, 4) === y).sort((a, b) => a.date.localeCompare(b.date)), past = y < now.slice(0, 4), cur = y === now.slice(0, 4);
        const done = (r) => `<button type="button" class="nt-cell ok" data-nedit="${r.id}" ${at}><b>${esc((key === 'assess' ? (r.type === 'need' ? '작성 완료' : r.type === 'cog' ? r.result : '') : '') || N.summaryOf(r) || '작성')}</b><small>${esc(sn(r.staffId))} ${r.date.slice(5).replace('-', '.')}</small></button>`;
        const todo = (k, by, sub, span) => `<button type="button" class="nt-cell no ${LTC.board ? LTC.board.urgent(by, now) : ''}" data-nnew="${k}"${span ? ` data-nspan="${span}"` : ''} ${at}>쓰기${sub ? `<small>${sub}</small>` : ''}</button>`; // by: 이날까지 써야 한다
        if (key === 'assess') return roundGrid(p, list, y, at, now, done);
        const cols = types.filter((k) => EV[N.TYPES[k].every] && N.TYPES[k].every !== 'month'), mons = types.filter((k) => N.TYPES[k].every === 'month');
        let h = '';
        if (cols.length) { const of = (k) => inY.filter((r) => r.type === k), rows = Math.max(...cols.map((k) => Math.max(EV[N.TYPES[k].every][1], of(k).length)));
          h += `<table class="nt-g"><thead><tr><th scope="col">회차</th>${cols.map((k) => `<th scope="col">${esc(N.TYPES[k].label)}<small>${EV[N.TYPES[k].every][0]}</small></th>`).join('')}</tr></thead><tbody>${Array.from({ length: rows }, (_, i) => `<tr><th scope="row">${i + 1}</th>${cols.map((k) => { const r = of(k)[i], need = EV[N.TYPES[k].every][1], due = past || (cur && (need === 1 || i === 0 || now.slice(5, 7) >= '07')), out = !r && i < need && who === 'client' && (need === 2 ? outOf(p, i ? `${y}-07-01` : `${y}-01-01`, i ? `${y}-12-31` : `${y}-06-30`) : outOf(p, `${y}-01-01`, `${y}-12-31`)); return `<td>${r ? done(r) : out ? `<span class="nt-cell na">${out}</span>` : i < need && due ? todo(k, need === 2 && i === 0 ? `${y}-06-30` : `${y}-12-31`) : '<span class="nt-cell na">–</span>'}</td>`; }).join('')}</tr>`).join('')}</tbody></table>`; }
        if (mons.length) h += `<table class="nt-g nt-gm"><thead><tr><th scope="col">구분</th>${Array.from({ length: 12 }, (_, m) => `<th scope="col">${m + 1}월</th>`).join('')}</tr></thead><tbody>${mons.map((k) => `<tr><th scope="row">${esc(N.TYPES[k].label)}</th>${Array.from({ length: 12 }, (_, m) => { const mm = String(m + 1).padStart(2, '0'), rs = inY.filter((r) => r.type === k && r.date.slice(5, 7) === mm), due = past || (cur && mm <= now.slice(5, 7)), out = !rs.length && who === 'client' && outOf(p, `${y}-${mm}-01`, `${y}-${mm}-31`), why = !rs.length && who === 'client' && due ? N.freeOf(p, k, `${y}-${mm}-01`, `${y}-${mm}-31`, store.data) : '', cut = k === 'duty' && who === 'client' && N.lastDuty(p, `${y}-${mm}-01`, `${y}-${mm}-31`); return `<td>${rs.length ? `<button type="button" class="nt-cell ok" data-nedit="${rs[rs.length - 1].id}" ${at}><b>${rs[rs.length - 1].date.slice(5).replace('-', '.')}</b><small>${esc(sn(rs[rs.length - 1].staffId))}${rs.length > 1 ? ` 외 ${rs.length - 1}` : ''}</small></button>` : out ? `<span class="nt-cell na">${out}</span>` : why ? freeCell(why, `data-nnew="${k}" data-nspan="${y}-${mm}-01|${y}-${mm}-31" ${at}`) : due ? todo(k, `${y}-${mm}-${String(new Date(Date.UTC(Number(y), m + 1, 0)).getUTCDate()).padStart(2, '0')}`, cut ? '못 갔으면 사유만' : '', `${y}-${mm}-01|${y}-${mm}-31`) : '<span class="nt-cell na">–</span>'}</td>`; }).join('')}</tr>`).join('')}</tbody></table>`;
        return h;
      };
      const yShow = yOn === 'all' ? yNow : yOn, grids = who !== 'staff' ? years.map((y) => { const g = gridOf(y); return g ? `<div class="nt-grid scroll" data-y="${y}"${y === yShow ? '' : ' hidden'}>${g}</div>` : ''; }).join('') : '';
      const inner = `<div class="actions nt-new no-print"><label class="nt-year">조회 연도 <select data-nyear aria-label="조회 연도">${years.map((y) => `<option value="${y}"${y === yOn ? ' selected' : ''}>${y}년 (${list.filter((r) => r.date.slice(0, 4) === y).length}건)</option>`).join('')}<option value="all"${yOn === 'all' ? ' selected' : ''}>전체 (${list.length}건)</option></select></label>${key === 'assess' ? `<button type="button" class="btn small main" data-nround="" ${at}>새 회차 시작</button><span class="nt-now">바로 쓰기</span>` : ''}${types.filter((k) => key !== 'close' || !N.closing(p, recsOf(who))[k]).map((k) => `<button type="button" class="btn small" data-nnew="${k}" data-nwho="${who}" data-npid="${p.id}">${esc(N.TYPES[k].label)}${key === 'assess' ? '' : ' 새로 쓰기'}</button>`).join('')}</div>
        ${grids}${list.length ? `${grids ? `<details class="nt-all"><summary>전체 목록 (${list.length}건)</summary>` : ''}<div class="scroll"><table class="nt-t"><thead><tr><th scope="col">날짜</th><th scope="col">종류</th><th scope="col">결과·구분</th><th scope="col">작성자</th><th scope="col" class="l">내용</th><th scope="col"></th></tr></thead>
          <tbody>${list.map((r) => `<tr class="nt-row" data-y="${r.date.slice(0, 4)}"${yOn !== 'all' && r.date.slice(0, 4) !== yOn ? ' hidden' : ''} data-nedit="${r.id}" data-nwho="${who}" data-npid="${p.id}" title="누르면 열어서 보고 고칩니다"><td class="nw">${esc(r.date)}</td><td class="nw">${esc(N.TYPES[r.type].label)}</td><td>${esc(N.summaryOf(r))}${r.result === '고위험' || r.result === '치매진단' || r.result === '유소견' || r.result === '재검' || (r.type === 'grief' && !r.action) ? ' <span class="pill err">확인</span>' : ''}</td><td class="nw">${esc(sn(r.staffId)) || '–'}</td><td class="l nt-text">${esc(([r.type === 'cert' || r.type === 'edu' ? r.to : '', r.text].filter(Boolean).join(' · ') || Object.values(r.areas || {}).join(' / ') || '').slice(0, 90))}</td><td class="nw">${r.file ? `<button type="button" class="link no-print" data-nfile="${r.id}" data-nwho="${who}" title="${esc([r.file].concat(r.more || []).map((x) => x.name).join(', '))}">파일${r.more ? ' ' + (r.more.length + 1) : ''}</button> · ` : ''}<button type="button" class="link no-print" data-nedit="${r.id}" data-nwho="${who}" data-npid="${p.id}">고치기</button></td></tr>`).join('')}</tbody></table></div>${grids ? '</details>' : ''}`
        : grids ? '' : `<p class="hint">아직 적은 ${esc(label)} 기록이 없습니다.</p>`}`;
      return bare ? inner : `<section class="dcard"><h3>${esc(label)}</h3>${inner}</section>`;
    }).join('');
  }
  const FS = () => (LTC.cloud && LTC.cloud.files) || { on: false };
  /* 상담일지로 넘길 내용: 6. 상담 내용이 먼저이고, 비어 있으면 종합의견·확인한 내용 */
  const talkOf = (x) => { const K = LTC.formKit, SP = K && K.SPECS.duty, fm = x.form || {}, v = (re) => (SP ? String(fm[K.keyOf(SP, re)] || '').trim() : ''); return { text: v(/^상담 내용$/) || v(/기타 및 종합의견/) || x.text || '', action: [x.action, v(/^급여제공 관련 유의사항/)].filter(Boolean).join('\n') }; };
  /* 창을 열지 않고 다 된 업무수행일지를 넣고 상담일지와 잇는다. 저장은 부르는 쪽에서 한 번에 한다. o {clientId, date, staffId, kind, to, values, auto} → 넣은 기록 또는 null */
  function putDuty(o) {
    const K = LTC.formKit, SP = K.SPECS.duty, box = document.createElement('form'); box.innerHTML = K.render(SP, {}); K.fill(SP, box, o.values);
    const got = N.put(store.data.notes || [], { clientId: o.clientId, type: 'duty', date: o.date, staffId: o.staffId || '', kind: o.kind, method: '', to: o.to || '', text: '', action: '', areas: {}, form: K.collect(SP, box), auto: o.auto, x: {} }, store.id); if (!got) return null;
    const k = N.linkConsult(got.list, got.rec, talkOf(got.rec), null, store.id); store.data.notes = k.list; N.touchFlow(store.data.clients.find((c) => c.id === o.clientId), k.duty); return k.duty;
  }
  const TYPE = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', txt: 'text/plain' };
  /* 기록 한 건에 파일을 붙여 서버에 올린다 → 붙였는지. data: Blob 또는 ArrayBuffer */
  async function attach(who, rec, name, data) {
    if (!FS().on) return false;
    const extra = !!(rec.file && rec.file.path) && attach.add; // 이미 파일이 있으면 더 붙인다(창에서 붙일 때만)
    const ext = (/\.([A-Za-z0-9]{1,5})$/.exec(name) || ['', 'bin'])[1].toLowerCase(), path = `${who}/${rec.clientId}/${rec.id}${extra ? '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5) : ''}.${ext}`;
    const blob = data instanceof Blob ? data : new Blob([data]);
    if (blob.size > 20 * 1024 * 1024) return false;
    const r = await FS().put(path, blob, TYPE[ext]);
    if (!r.ok) return false;
    if (extra) rec.more = (rec.more || []).concat({ path, name, size: blob.size }); else rec.file = { path, name, size: blob.size };
    if (who === 'staff' && rec.type === 'cert' && LTC.signsUI) await LTC.signsUI.fromCert(rec.clientId, blob, name);   // 자격증을 올리면 사진이 없는 직원의 증명사진을 함께 넣는다
    return true;
  }
  const download = (file) => LTC.docView.download(file), look = (r, title) => LTC.docView.files([r.file].concat(r.more || []), title);   // 붙인 파일은 내려받지 않고 그 자리에서 보인다
  function click(e) {
    const fb = e.target.closest('[data-nfile]');
    if (fb) { const r = recsOf(fb.dataset.nwho).find((x) => x.id === fb.dataset.nfile); if (r && r.file) look(r, `${N.TYPES[r.type].label} ${r.date.replace(/-/g, '.')} 붙인 파일`); return true; }
    const rb = e.target.closest('[data-nround]'); if (rb) { openRound(rb.dataset.npid, rb.dataset.ny || (yearOn === 'all' ? '' : yearOn), rb.dataset.nround); return true; }
    const b = e.target.closest('[data-nnew],[data-nedit]');
    if (!b) return false;
    open(b.dataset.nwho, b.dataset.npid, b.dataset.nnew || '', b.dataset.nedit || '', b.dataset.nkey ? Object.assign({ round: b.dataset.nkey, ry: b.dataset.ny }, b.dataset.ny === today().slice(0, 4) ? {} : { date: '' }) : b.dataset.nspan ? { date: dayIn(b.dataset.npid, b.dataset.nnew, ...b.dataset.nspan.split('|')) } : undefined);
    return true;
  }
  /* 서류가 이어지는 순서: [앞에서 온 자료, 이어지는 곳]. 누르면 그 기록이 열린다 */
  const FLOW = { fall: [['consult'], ['plan']], sore: [['consult'], ['plan']], cog: [['consult'], ['plan']], need: [['consult', 'fall', 'sore', 'cog', 'review'], ['plan']], plan: [['fall', 'sore', 'cog', 'need'], ['duty', 'review']], duty: [['plan'], ['review']], consult: [['plan'], ['need', 'plan']], review: [['plan', 'duty'], ['need', 'plan']],
    assign: [['need', 'plan'], ['consult|직원변경 상담']], close: [['consult', 'review'], ['transfer', 'settle']], transfer: [['close', 'need', 'review'], ['settle']], settle: [['close', 'transfer'], []] };
  function flowBox(who, pid, ty, date, link) {
    if (who !== 'client' || !FLOW[ty]) return '';
    const mine = recsOf('client').filter((x) => x.clientId === pid), btn = (x) => `<button type="button" class="link" data-nlink="${x.id}">${esc(N.TYPES[x.type].label)} ${x.date.slice(2).replace(/-/g, '.')}</button>`;
    const prev = FLOW[ty][0].map((k) => mine.filter((x) => x.type === k && x.date <= date).sort((a, b) => b.date.localeCompare(a.date))[0]).filter(Boolean), pair = mine.find((x) => x.id === link); if (pair && ty === 'consult') prev.unshift(pair);
    const next = FLOW[ty][1].map((v) => v.split('|')).map(([k, kind]) => [k, mine.filter((x) => x.type === k && x.date >= date && (!kind || x.kind === kind)).sort((a, b) => a.date.localeCompare(b.date))[0], kind || '']);
    return `<div class="nt-flow no-print"><div><b>앞에서 온 자료</b>${prev.map(btn).join('') || '<span class="hint">없음</span>'}</div><div><b>이어지는 곳</b>${pair && ty === 'duty' ? btn(pair) : ''}${next.map(([k, x, kind]) => (x ? btn(x) : `<button type="button" class="link" data-nlink="" data-ntype="${k}" data-nkind="${esc(kind)}">${esc(kind || N.TYPES[k].label)} 쓰기</button>`)).join('') || '<span class="hint">없음</span>'}</div></div>`;
  }
  /* 평가에서 나온 위험 가운데 계획에 없는 것 */
  function gapBox(plan) {
    const l = N.planGaps(recsOf('client'), plan); return l.length ? `<div class="nt-gap no-print"><b>계획에 담을 위험</b>${l.map((g) => `<button type="button" class="link" data-nlink="${g.id}">${esc(N.TYPES[g.type].label)} ${esc(g.level)}</button>`).join('')}<span class="hint">평가에서 나왔는데 계획 내용에 없습니다</span></div>` : '';
  }
  /* 배정·종결 창 위의 한 줄: 다른 화면에 있는 자료에서 지금 확인할 것 */
  function factLine(ty, pid, old) {
    if (ty === 'gear') return '<p class="hint">빌려 쓰는 분은 매월 한 번 이상 방문하거나 전화해 점검하고, 석 달에 한 번은 꼭 방문합니다. 전화로 확인하면 서명은 받지 않아도 됩니다.</p>';
    if (ty === 'assign') return '<p class="hint">급여를 하기 전에 인계합니다. 직원이 바뀌면 첫 급여일부터 14일 안에 수급자(보호자)와 상담하고 의견을 적습니다.</p>';
    if (ty === 'transfer') return '<p class="hint">다른 기관이나 시설로 옮길 때 지금 상태와 제공한 급여를 넘겨줍니다. 앞의 서류에서 가져온 글은 고쳐 쓰세요.</p>';
    if (ty === 'close') return `<p class="hint">저장하면 수급자가 종결로 바뀝니다. 지난 실적과 기록은 그대로 남습니다.${old ? ' 이 기록을 지우면 다시 이용 중이 됩니다.' : ''}</p>`;
    if (ty === 'leave') return leaveLine(pid, old);
    if (ty === 'log') return '<p class="hint">그날 이 직원이 쓴 상담·평가 기록이 있으면 오늘 한 일에 먼저 채워 둡니다. 고쳐서 저장하세요.</p>';
    if (ty === 'notice') return `<p class="hint">기록지는 주마다 한 번, 태그로 전송한 급여는 달마다 한 번 드립니다. 보호자가 공단 앱을 쓰면 방법에서 공단 앱을 고르고 앱을 설치한 날을 적습니다. <a href="${LTC.ui.link(`schedule?v=give&c=${encodeURIComponent(pid)}`)}">기록지 드리기</a></p>`;
    const left = remains(pid);
    return `<p class="nt-facts"><span${left.owe ? ' class="neg"' : ''}>남은 본인부담금 <b>${left.owe ? LTC.fmt(left.owe) + '원' : '없음'}</b></span><span${left.after ? ' class="neg"' : ''}>종결한 뒤로 잡힌 일정 <b>${left.after}건</b></span><span${left.blank ? ' class="neg"' : ''}>기록 없는 방문 <b>${left.blank}건</b></span></p>`;
  }
  function leaveLine(pid, old) {
    const s = store.data.staff.find((x) => x.id === pid), L = LTC.leave.of(s || {}, store.data, today()), left = old ? LTC.leave.visitsOn(store.data, old).length : 0;
    return `<p class="nt-facts">${L.why && !L.own ? `<span>연차 <b>${esc(L.why === '주 15시간 미만' || L.why === '5인 미만' ? `해당 없음 (${L.why})` : L.why)}</b></span>` : `<span>발생 <b>${LTC.fmt(L.grant)}일</b></span><span>쓴 날 <b>${LTC.fmt(L.used)}일</b></span><span${L.left < 0 ? ' class="neg"' : ''}>남은 날 <b>${LTC.fmt(L.left)}일</b></span>`}${left ? `<span class="neg">담당이 그대로인 방문 <b>${left}건</b></span>` : ''}</p><p class="hint">하루만 쉬면 마지막 날은 비워 둡니다. 쓰는 날수를 비우면 토·일요일을 빼고 저절로 셉니다. 연차와 반차만 남은 날에서 뺍니다.</p>`;
  }
  /* 휴가를 저장한 뒤: 그날 잡힌 방문을 대신 갈 직원에게 넘길지 묻는다 */
  async function coverVisits(rec) {
    const list = LTC.leave.visitsOn(store.data, rec), to = (rec.x || {}).cover; if (!list.length) return;
    if (!to || to === rec.clientId) { toast(`그날 방문 ${list.length}건이 남아 있습니다. 대신 갈 직원을 골라 주세요.`); return; }
    const free = list.filter((p) => ![p.staffId, p.staffId2].includes(to)); if (!free.length) return;
    if (!(await LTC.ui.ask(`쉬는 동안 잡힌 방문 ${free.length}건의 담당을 바꿀까요? ${sn(rec.clientId)} → ${sn(to)}`))) return;
    free.forEach((p) => { if (p.staffId === rec.clientId) p.staffId = to; if (p.staffId2 === rec.clientId) p.staffId2 = to; }); store.save(); render(); toast('방문 담당을 바꿨습니다.');
  }
  function remains(pid) {
    const D = store.data, c = D.clients.find((x) => x.id === pid) || {}, end = ((c.flow || {}).end || {}).date || today(), plans = Object.values(D.months || {}).flatMap((m) => m.plans || []).filter((p) => p.clientId === pid && !p.done), pay = LTC.board && LTC.board.copayer(D); let owe = 0;
    if (pay) Object.keys(D.months || {}).forEach((ym) => { const x = (pay(ym) || {})[pid]; if (x && x.due > x.paid) owe += x.due - x.paid; });
    return { owe, after: plans.filter((p) => p.date > end).length, blank: plans.filter((p) => p.date <= end && p.date < today()).length };
  }
  /* 직원 변경을 저장한 뒤: 기본 일정과 앞으로 잡힌 일정의 담당도 바꿀지 묻는다 */
  async function moveStaff(c, rec) {
    const { from, to, start, svc } = rec.x || {}; if (rec.kind !== '직원 변경' || !from || !to || from === to) return;
    const day = start || rec.date, bath = svc === '방문목욕', fit = (s) => (bath ? s === 'bath' : s !== 'bath'), has = (p) => fit(p.service) && [p.staffId, p.staffId2].includes(from) && ![p.staffId, p.staffId2].includes(to);
    const base = (c.routine || []).filter(has), plans = Object.entries(store.data.months || {}).filter(([, m]) => !m.closed).flatMap(([, m]) => m.plans || []).filter((p) => p.clientId === c.id && !p.done && p.date >= day && has(p));
    if (!base.length && !plans.length) return;
    if (!(await LTC.ui.ask(`일정의 담당도 ${sn(from)}에서 ${sn(to)}(으)로 바꿀까요? ${[base.length ? `기본 이용 일정 ${base.length}줄` : '', plans.length ? `${day.slice(5).replace('-', '.')}부터 잡힌 일정 ${plans.length}건` : ''].filter(Boolean).join(', ')}`))) return;
    base.concat(plans).forEach((p) => { if (p.staffId === from) p.staffId = to; if (p.staffId2 === from) p.staffId2 = to; }); store.save(); render(); toast('일정의 담당을 바꿨습니다.');
  }
  /* 저장된 기록 한 건을 인쇄한다. 급여제공계획은 법정 서식(별지 제11호의3)으로 뽑는다. 교육은 같은 날 같이 받은 사람을 한 장에 모은다 */
  function paper(r) {
    const P = LTC.papers, D = store.data, name = ((N.whoOf(r.type) === 'staff' ? D.staff : D.clients).find((p) => p.id === r.clientId) || {}).name || '', same = r.type === 'edu' ? P.sessions(D, r.date, r.date).find((s) => s.kind === r.kind) : null;
    const KIND = r.type === 'plan' ? [['law', '급여제공계획서'], ['one', '기록지']] : same ? [['edu', '교육 기록지'], ['sign', '서명 목록'], ['one', '이 직원 기록만']] : null;
    LTC.print.open({ title: `${name} ${N.TYPES[r.type].label} 인쇄`, start: { kind: KIND ? KIND[0][0] : 'one' }, fields: () => (KIND ? [['kind', '종이', KIND]] : []), sign: (v) => v.kind === 'one', back: (v) => v.kind === 'law',
      jobs: (v) => [() => (v.kind === 'law' ? P.planSheet(r, D) + (v.back ? P.back('plan') : '') : v.kind === 'edu' || v.kind === 'sign' ? P.eduSheet(same, D, v.kind === 'sign') : P.note(r, D, { sign: v.sign }))] });
  }
  /* ---------- 이전에 쓴 자료 불러오기 ---------- */
  const dotDay = (d) => String(d || '').replace(/-/g, '.'), BASIC = ['fall', 'sore', 'cog', 'need'], AUTO = { duty: 'duty', review: 'review', need: 'need', fall: 'risk', sore: 'risk', cog: 'risk', plan: 'plan' };
  // 그 사람이 쓴 같은 종류의 자료. 최근 것부터
  const olderOf = (who, pid, ty, not) => recsOf(who).filter((x) => x.clientId === pid && x.type === ty && x.id && x.id !== not && x.date).sort((a, b) => b.date.localeCompare(a.date));
  // 직전: 쓰는 날보다 앞선 것 가운데 가장 가까운 것. 구분(방문요양·방문목욕)이 있으면 같은 구분에서 찾는다
  const lastOf = (list, date, kind) => { const l = kind && list.some((x) => x.kind === kind) ? list.filter((x) => x.kind === kind) : list; return l.find((x) => !date || x.date <= date) || l[0] || null; };
  function gist(x) {
    const T = N.TYPES[x.type], out = []; if (x.kind && T.kinds) out.push(x.kind); if (x.score !== undefined && x.score !== '') out.push(`${x.score}점`); if (x.result && T.results) out.push(x.result); else if (T.judge && x.score !== undefined && x.score !== '') out.push(T.judge(Number(x.score))); return out.join(' · ');
  }
  function roundName(p, x) { if (!N.ROUND.includes(x.type) || !p) return ''; const g = N.roundsOf(p, recsOf('client'), x.date.slice(0, 4)).find((q) => q.recs.includes(x)); return g ? `${g.h === 1 ? '상반기' : '하반기'} ${g.no}회차 ${g.why || ''}`.trim() : ''; }
  // 적어 둔 내용을 읽는 글로
  function lookAt(x) {
    const T = N.TYPES[x.type], K = LTC.formKit, SP = K && K.SPECS[x.type], row = (a, b) => (b === undefined || b === null || String(b).trim() === '' ? '' : `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`); let h = '';
    if (SP && x.form) { let sec = ''; K.rowsOf(SP).forEach((r) => { const t = r.type === 'h' ? '' : K.say(r, x.form); if (!t) return; if (r.sec !== sec) { sec = r.sec; h += `<h4>${esc(sec)}</h4>`; } h += row(r.sub && r.type === 's' ? `${r.sub.replace(/^[가-힣\d][.)]\s*/, '')} ${r.label}` : r.label, t); }); }
    if (!h && x.areas) h += Object.keys(x.areas).map((k) => row(k, x.areas[k])).join('');
    (T.fields || []).forEach(([k, l, how]) => { const v = (x.x || {})[k]; h += row(l, how === 'staff' ? sn(v) : Array.isArray(v) ? v.join(', ') : v); });
    h += row(T.to || '대상', x.to) + row(T.textLabel || '특이사항', x.type === 'plan' && x.form ? '' : x.text) + row(T.action || '조치', x.action);
    return h ? `<dl>${h}</dl>` : '<p class="hint">점수와 결과만 있고 적어 둔 내용은 없는 자료입니다.</p>';
  }
  /* 목록 불러오기: 위에서 고르면 아래에 내용이 나온다. 쓰던 창은 뒤에 그대로 있다 */
  function pickOlder(who, pid, ty, list, use) {
    const T = N.TYPES[ty], p = (who === 'staff' ? store.data.staff : store.data.clients).find((x) => x.id === pid) || {}, rounds = list.map((x) => roundName(p, x)), hasR = rounds.some(Boolean), gists = list.map(gist), hasG = gists.some(Boolean); let on = 0;
    const d = document.createElement('dialog'); d.id = 'nt-pick'; d.setAttribute('aria-labelledby', 'ntp-t');
    d.innerHTML = `<form method="dialog" novalidate><h2 id="ntp-t">${esc(p.name || '')} ${esc(T.label)} 목록에서 불러오기 <small>${list.length}건</small></h2><div class="scroll ntp-l"><table class="bd v2 lk" data-sort-keep data-nosort><thead><tr><th scope="col">${esc(T.dateLabel || '평가한 날')}</th>${hasR ? '<th scope="col">회차</th>' : ''}${hasG ? '<th scope="col">결과</th>' : ''}<th scope="col">작성자</th></tr></thead><tbody>${list.map((x, i) => `<tr data-i="${i}" tabindex="0"><td><label><input type="radio" name="ntp" value="${i}"${i ? '' : ' checked'}> ${dotDay(x.date)}</label></td>${hasR ? `<td>${esc(rounds[i] || '–')}</td>` : ''}${hasG ? `<td>${esc(gists[i] || '–')}</td>` : ''}<td>${esc(sn(x.staffId) || '–')}</td></tr>`).join('')}</tbody></table></div><div class="ntp-v" tabindex="0" aria-live="polite"></div><div class="foot"><button type="submit" class="btn main">불러오기</button><button type="button" class="btn" data-x>닫기</button></div></form>`;
    const view = d.querySelector('.ntp-v'), show = (i) => { on = i; view.innerHTML = `<h3>${dotDay(list[i].date)}에 쓴 내용</h3>${lookAt(list[i])}`; view.scrollTop = 0; d.querySelectorAll('tbody tr').forEach((tr) => { const y = Number(tr.dataset.i) === i; tr.classList.toggle('on', y); tr.querySelector('input').checked = y; }); }, done = () => { d.close(); use(list[on]); };
    d.addEventListener('click', (e) => { if (e.target.closest('[data-x]')) { d.close(); return; } const tr = e.target.closest('tbody tr'); if (tr && Number(tr.dataset.i) !== on) show(Number(tr.dataset.i)); });
    d.addEventListener('change', (e) => { e.stopPropagation(); if (e.target.name === 'ntp') show(Number(e.target.value)); });
    d.addEventListener('dblclick', (e) => { if (e.target.closest('tbody tr')) done(); }); d.addEventListener('submit', (e) => { e.preventDefault(); done(); });
    d.addEventListener('close', () => d.remove()); document.body.appendChild(d); show(0); d.showModal(); d.querySelector('input').focus();
  }
  // 기록이 속한 메뉴의 권한을 먼저 본다
  function open(who, sel, type, id, preset) { const r = id && recsOf(who).find((x) => x.id === id); return LTC.ui.gate(LTC.roles && LTC.roles.NOTE[r ? r.type : type], () => openIn(who, sel, type, id, preset)); }
  function openIn(who, sel, type, id, preset) {
    const KEY = KEYS[who], recs = () => recsOf(who), pool = () => (who === 'staff' ? store.data.staff : store.data.clients);
    const old = recs().find((r) => r.id === id), T = N.TYPES[old ? old.type : type], ty = old ? old.type : type, dlg = document.getElementById('dlg');
    const older = olderOf(who, sel, ty, old && old.id), src = preset && preset.from, keep0 = (preset && preset.keep) || {}; // 불러오기: 내용만 가져오고 날짜·작성자·회차·붙인 파일은 쓰던 것을 둔다
    let r = (old && src ? Object.assign({}, old, { form: src.form, areas: src.areas, score: src.score, result: src.result, text: src.text, action: src.action, x: src.x, method: src.method || old.method, kind: keep0.kind || old.kind, to: keep0.to || old.to || src.to }, keep0.date ? { date: keep0.date, staffId: keep0.staffId } : {}) : old) || (src ? Object.assign({}, src, { id: '', date: today(), file: null, more: null, round: '', link: '' }, keep0.date !== undefined ? { date: keep0.date, staffId: keep0.staffId } : {}) : null) || { date: preset && preset.date !== undefined ? preset.date : today(), staffId: (preset && preset.staffId) || '', to: (preset && preset.to) || '', kind: (preset && preset.kind) || (T.kinds || [])[0], method: (preset && preset.method) || (T.methods || [])[0] };
    if (T.fields && !old && !(preset && preset.from)) { const p = N.prefill(ty, pool().find((x) => x.id === sel) || {}, store.data, today(), preset && preset.kind); r.x = p.x; if (ty === 'notice' && preset && preset.ym) r.x.ym = preset.ym; if (ty === 'log') { r.staffId = r.staffId || sel; if (LTC.attend) r.x.did = LTC.attend.doneOn(store.data, { id: sel }, r.date); } if (ty === 'settle') r.x.pay = remains(sel).owe ? '미납 있음' : '정산 완료'; if (p.to) r.to = p.to; if (p.kind) r.kind = p.kind; if (p.date) r.date = p.date; if (p.text) r.text = p.text; }
    if (ty === 'notice' && preset && preset.from) r.x = Object.assign({}, r.x, { ym: preset.ym || N.prefill(ty, {}, { notes: [] }, today()).x.ym, got: '' }); // 지난달 것을 불러와도 급여 월은 그대로
    if (ty === 'consult') Object.assign(r === old ? (r = Object.assign({}, r)) : r, N.consultView(r));
    if (ty === 'close' && !old && preset && preset.why) { r.date = preset.date; r.x = Object.assign({}, r.x, { why: preset.why }); }   // 상태변동 창에서 고른 해지일과 사유
    const xs = r.x || {}, xOpts = (id) => [['', '고르기']].concat(store.data.staff.filter((s) => !s.leave || s.id === id || ty === 'assign').sort((a, b) => a.name.localeCompare(b.name, 'ko')).map((s) => [s.id, s.leave ? `${s.name} (퇴사)` : s.name]));
    const xBox = ([k, label, how, list]) => (how === 'checks' ? `<fieldset class="nt-checks"><legend>${esc(label)}</legend>${list.map((o) => `<label class="check"><input type="checkbox" name="x-${k}" value="${esc(o)}"${(xs[k] || []).includes(o) ? ' checked' : ''}> ${esc(o)}</label>`).join('')}</fieldset>`
      : `<label class="f">${esc(label)}${how === 'staff' ? select(xOpts(xs[k]), xs[k] || '', { name: `x-${k}` }) : how === 'select' ? select([['', '고르기']].concat(list.filter((o) => !(ty === 'close' && o === '장기입원' && xs[k] !== o)).map((o) => [o, o])), xs[k] || '', { name: `x-${k}` }) : how === 'area' ? `<textarea name="x-${k}" rows="${ty === 'transfer' || ty === 'log' ? 4 : 2}">${esc(xs[k] || '')}</textarea>` : `<input type="${how === 'date' || how === 'month' ? how : 'text'}" name="x-${k}" value="${esc(xs[k] || '')}">`}</label>`);
    const xShort = (T.fields || []).filter((x) => x[2] !== 'area' && x[2] !== 'checks'), xLong = (T.fields || []).filter((x) => x[2] === 'area' || x[2] === 'checks');
    const people = [['', '고르기']].concat(store.data.staff.filter((s) => !s.leave || s.id === r.staffId).sort((a, b) => a.name.localeCompare(b.name, 'ko')).map((s) => [s.id, s.name]));
    const K = LTC.formKit, SP = K && K.SPECS[ty];
    // 서식 값이 없는 옛 기록은 영역별로 적어 둔 글을 그 구역의 '의견 및 판단근거'에 옮겨 보여 준다
    const form0 = r.form || (SP && ty === 'need' && r.areas ? (() => { const o = {}; K.rowsOf(SP).forEach((x) => { if ((x.type === 'T') && x.area && r.areas[x.area] && !Object.values(o).includes(r.areas[x.area])) o[x.key] = r.areas[x.area]; }); return o; })() : {});
    if (ty === 'cog' && LTC.cogForm && !old && !src) { const g = LTC.cogForm.KEY; form0[g.how] = 0; form0[g.tool] = 0; form0[g.meet] = 0; }
    if ((ty === 'fall' || ty === 'sore') && !old && !src) form0[K.keyOf(SP, /^평가 방법$/)] = 0;
    const planText = (fm) => { const g = K.keyOf(SP, /^급여제공계획 내용$/), goals = [[K.keyOf(SP, /^목표 \(방문요양\)/), '방문요양'], [K.keyOf(SP, /^목표 \(방문목욕\)/), '방문목욕']].filter(([k]) => fm[k]).map(([k, n]) => `목표(${n}): ${fm[k]}`);
      let area = '', aim = ''; const lines = []; (fm[g] || []).forEach((row) => { if (row[1] && row[1] !== area) { area = row[1]; lines.push(`[${area}]`); } if (row[2] && row[2] !== aim) { aim = row[2]; lines.push(`· 세부목표: ${aim}`); } if (row[3] || row[4]) lines.push(`  - ${[row[3], row[4]].filter(Boolean).join(': ')}${row[5] || row[6] ? ` (${[row[5], row[6] ? row[6] + '분' : ''].filter(Boolean).join(', ')})` : ''}`); });
      return goals.concat(lines).join('\n'); };
    const duty = who === 'client' && ty === 'duty';
    /* 급여제공계획과 결과평가는 급여 종류마다 따로 쓴다: 위 단추로 다른 종류의 것으로 옮긴다 */
    const each = who === 'client' && (ty === 'plan' || ty === 'review') && !src, mixed = ty === 'plan' && old && LTC.papers && LTC.papers.planKinds(r).length > 1;
    if (ty === 'plan' && !old && !src && SP) { const c = pool().find((x) => x.id === sel) || {}, p = LTC.pact && LTC.pact.now(store.data, sel, today()), dt = (d) => (d || '').replace(/-/g, '.'), set = (re, v) => { const k = K.keyOf(SP, re); if (k && v) form0[k] = v; };
      set(/^급여제공계획 작성$/, [[r.kind, dt(p ? p.pact.date : ((c.flow || {}).contract || {}).date), p ? `${dt(p.pact.from)}~${dt(p.pact.to)}` : '', '', '', '']]); set(/^성명$/, c.guardian); set(/^수급자와의 관계/, c.guardian ? c.guardianRel : ''); set(/^전화번호/, c.guardian ? c.guardianTel : ''); if (c.no && c.issueNo) set(/이용계획서 번호/, `${c.no}-${c.issueNo}${c.seqNo ? ` (${c.seqNo})` : ''}`); }
    dlg.classList.toggle('big', !!T.areas || !!SP);
    const fileIn = FS().on, fileBox = `<label class="f nt-file">붙일 파일 <span class="hint">PDF·사진, 20MB까지</span><input type="file" name="nfile" accept=".pdf,image/*,.zip" multiple>${r.file ? `<span class="nt-files">${[r.file].concat(r.more || []).map((x, i) => `<span class="nt-f1"><button type="button" class="link" data-ndl="${i}" title="보기">${esc(x.name)}</button><button type="button" class="link nt-rm" data-nrm="${i}" title="저장하면 이 파일을 뺍니다">빼기</button></span>`).join('')}</span>` : ''}</label>`;
    const me = who === 'client' ? pool().find((x) => x.id === sel) : null, lim = me && !(me.past || []).length ? N.writeIn(me, ty) : { from: '', to: '' }; if (me && !old && r.date && N.blockOf(me, ty, r.date)) r.date = '';   // 급여개시 앞 달과 해지 뒤 달은 고르지 못한다
    const headN = 2 + (T.kinds ? 1 : 0) + (T.methods ? 1 : 0) + (T.to ? 1 : 0) + (T.results && !T.score ? 1 : 0) + (T.score ? 2 : 0) + (SP && SP.inline ? K.rowsOf(SP).length : 0) + (T.tail ? 0 : xShort.length);
    const AG = LTC.agree && LTC.agree.CONF[ty] && LTC.signPad ? LTC.agree : null, agR = Object.assign({}, r, { type: ty }, old ? {} : { ag: null, told: '' }), agUp = ['guide', 'edu'].includes(ty), agBox = (x) => AG.html(x, { c: pool().find((y) => y.id === sel) || {}, crew: crewOf(sel), staff: people, ink: inkOf(x) }), inkOf = (x) => { const S = LTC.signs; if (!S || !old || src || (x.ag && x.ag.sg) || !S.old(old, store.data)) return ''; const p = S.parts(old, store.data).find(([k]) => /^(동의자|받은 분|설명 들은 분|교육받은 분)$/.test(k)); return p ? S.by(store.data, p[1], p[2], (old.ag || {}).signed || old.date, true) : ''; };   // 새로 쓸 때는 앞 기록의 서명을 가져오지 않는다
    dlg.innerHTML = `<form method="dialog" class="nt-form nt-${ty}" novalidate><div class="body"><h2 id="dlg-title">${esc((pool().find((x) => x.id === sel) || {}).name || '')} ${esc(T.label)} ${old ? '고치기' : '쓰기'}</h2>
      ${each ? `<div class="vmode pl-kinds no-print" role="group" aria-label="급여 종류">${T.kinds.map((k) => `<button type="button" data-nkind="${esc(k)}" aria-pressed="${k === r.kind}">${esc(k)}</button>`).join('')}</div>` : ''}
      ${ty === 'plan' ? gapBox(Object.assign({}, r, { clientId: sel }, old ? {} : { form: {}, text: '', action: '' })) : ''}<div class="nt-head"><div class="grid2"><label class="f">${T.dateLabel || (ty === 'guide' ? '제공한 날' : ty === 'consult' ? '상담한 날' : '평가한 날')}<input type="date" name="date" value="${esc(r.date)}"${lim.from ? ` min="${lim.from}"` : ''}${lim.to && lim.to < today() ? ` max="${lim.to}"` : T.ahead ? '' : ` max="${today()}"`}></label><label class="f">${T.byLabel || (ty === 'guide' ? '제공한 직원' : '작성자')}${select(people, r.staffId || '', { name: 'staffId' })}</label></div>
      ${T.kinds || T.methods || T.to ? `<div class="grid2" style="margin-top:14px">${T.kinds ? `<label class="f">${T.kindLabel || '구분'}${select(T.kinds.map((k) => [k, k]), r.kind, { name: 'kind' })}</label>` : ''}${T.methods ? `<label class="f">방법${select(T.methods.map((k) => [k, k]), r.method, { name: 'method' })}</label>` : ''}${T.to ? `<label class="f">${esc(T.to)}<input type="text" name="to" value="${esc(r.to || '')}"></label>` : ''}${T.results && !T.score ? `<label class="f">결과${select(T.results.map((k) => [k, k]), r.result || T.results[0], { name: 'result' })}</label>` : ''}</div>` : ''}
      ${ty === 'plan' ? `<div class="grid2" style="margin-top:14px"><label class="f">공단에 통보한 날<input type="date" name="sent" value="${esc(old ? r.sent || '' : '')}"></label></div>` : ''}${T.score ? `<div class="grid2" style="margin-top:14px"><label class="f">점수 (${T.score[0]}~${T.score[1]}점)<input type="number" name="score" min="${T.score[0]}" max="${T.score[1]}" value="${r.score === undefined ? '' : r.score}"></label>${T.results ? `<label class="f">판정${select([['', '고르기']].concat(T.results.map((k) => [k, k])), r.result || '', { name: 'result' })}</label>` : `<p class="f">판정<output id="nt-judge" class="nt-judge">${r.score === undefined ? '점수를 넣으면 나옵니다' : esc(T.judge(r.score))}</output><span class="hint">${esc(T.hint)}</span></p>`}</div>` : ''}${SP && SP.inline ? K.rowsOf(SP).map((x) => `<label class="f">${esc(x.label)}<input type="text" name="${esc(x.key)}" value="${esc(form0[x.key] || '')}"></label>`).join('') : ''}${T.tail ? '' : xShort.map(xBox).join('')}${fileIn && headN % 4 ? fileBox : ''}${SP && !SP.inline ? `<p class="fk-title">${esc(SP.title)}${SP.note ? ` <span class="hint">${esc(SP.note)}</span>` : ''}</p>` : ''}</div>
      ${who === 'client' && N.ROUND.includes(ty) ? `<div class="nt-rbar"><label class="fsel"><span>회차</span><select name="round"></select></label><span class="nt-rnew" hidden><label class="fsel"><span>반기</span>${select(HALF, '1', { name: 'rh' })}</label><label class="fsel"><span>이유</span>${select(N.WHY.map((v) => [v, v]), '상태 변화', { name: 'rwhy' })}</label></span></div>` : ''}
      ${duty ? `<label class="check nt-link"><input type="checkbox" name="link"${!old || old.link ? ' checked' : ''}> <span><b>상담일지 연동</b> <span class="hint">방문한 날·작성자·급여 종류와 상담 내용, 조치·향후계획이 방문상담에도 들어갑니다</span></span></label>` : ''}
      ${T.fields && !T.tail ? factLine(ty, sel, old) : ''}${xLong.length ? `<div class="nt-xs">${xLong.map(xBox).join('')}</div>` : ''}
      ${SP && !SP.inline ? K.render(SP, form0) : ''}
      ${T.areas && !SP ? `<div class="nt-areas">${T.areas.map((a, i) => `<label class="f">${i + 1}. ${esc(a)}<textarea name="area${i}" rows="2">${esc((r.areas || {})[a] || '')}</textarea></label>`).join('')}</div>` : ''}
      ${AG && agUp ? agBox(agR) : ''}<div class="nt-texts"><label class="f"${SP && ty === 'plan' ? ' hidden' : ''}>${T.textLabel || (T.areas ? '그 밖에 적을 것' : ty === 'guide' ? '메모' : ty === 'consult' ? '상담 내용' : '특이사항')}<textarea name="text" rows="${ty === 'consult' || ty === 'talk' || ty === 'grief' ? 5 : 2}">${esc(r.text || '')}</textarea></label>
      ${T.action ? `<label class="f">${esc(T.action)}${T.actionHint ? ` <span class="hint">${T.actionHint}</span>` : ''}<textarea name="action" rows="2">${esc(r.action || '')}</textarea></label>` : ''}</div>${T.tail ? `<section class="nt-tail ag"><h3>${T.tail}</h3><div class="grid2">${xShort.map(xBox).join('')}</div></section>` : ''}
      ${AG && !agUp ? agBox(agR) : ''}${fileIn ? (headN % 4 ? '' : fileBox) : '<p class="hint">파일을 붙이려면 설정에서 서버 저장에 로그인하세요.</p>'}${flowBox(who, sel, ty, r.date, old && old.link)}</div>
      <div class="foot nt-side">${LTC.autoUI && ty === 'duty' ? '<button type="button" class="btn up" id="nt-auto">메모 넣기</button>' : ''}${who === 'client' && LTC.talkUI && (ty === 'duty' || ty === 'consult') ? `<button type="button" class="btn up" id="nt-talk">${ty === 'duty' ? '파일 업로드' : '상담녹음'}</button>` : ''}${LTC.autoUI && AUTO[ty] ? `${ty === 'duty' ? '' : '<button type="button" class="btn up" id="nt-auto">자동작성</button>'}${who === 'client' && LTC.askUI && !(preset && preset.saved) ? LTC.askUI.inForm(sel, ty) : ''}${old && old.auto ? `<button type="button" class="link" id="nt-why">${ty === 'duty' ? '작성' : '자동작성'} 근거</button>` : ''}` : ''}${older.length || BASIC.includes(ty) ? '<div class="nt-load"><button type="button" class="btn" id="nt-load" aria-haspopup="menu" aria-expanded="false">불러오기</button><div class="nt-menu" role="menu" hidden></div></div>' : ''}<button type="submit" class="btn main">저장</button><button type="button" class="btn" id="nt-cancel">닫기</button>${old && LTC.print ? '<button type="button" class="btn" id="nt-paper">인쇄</button>' : ''}${old ? '<button type="button" class="btn danger" id="nt-del">기록 지우기</button>' : ''}</div></form>`;
    const form = dlg.querySelector('form'), f = (n) => form.elements.namedItem(n); if (!old || (preset && preset.write)) form.dataset.noread = '1';   // 새로 쓰는 것은 읽을 것이 없으니 바로 작성 창으로
    if (ty === 'plan' && SP) { const e = f(K.keyOf(SP, /이용계획서 번호/)); if (e) e.closest('.fk-row').hidden = true; }   // 화면에서는 쓰지 않는 칸
    if (old && !src && LTC.steps) { const l = recs().filter((x) => x.clientId === sel && x.type === ty && (!each || x.kind === old.kind)).sort((a, b) => b.date.localeCompare(a.date) || String(b.id).localeCompare(String(a.id))); form.steps = LTC.steps(l, l.indexOf(old), (x) => dotDay(x.date), (x) => openIn(who, sel, ty, x.id)); }
    form.paper = () => { const P = LTC.papers, v = Object.assign({}, r, { clientId: sel, type: ty, form: r.form || form0 }); return !P ? '' : ty === 'plan' ? P.planSheet(v, store.data) : P.note(v, store.data, { sign: true }); };   // 읽기 화면에 보일 서식
    if (ty === 'plan' && SP) { const lone = () => { const k = f('kind').value; [['방문요양', /^목표 \(방문요양\)/], ['방문목욕', /^목표 \(방문목욕\)/]].forEach(([n, re]) => { const e = f(K.keyOf(SP, re)); if (e) e.closest('.fk-row').hidden = n !== k && !e.value.trim(); }); }; form.classList.toggle('pl-one', !mixed); lone(); f('kind').addEventListener('change', lone); }
    if (each) { let typed = false; form.addEventListener('input', (e) => { if (e.isTrusted) typed = true; }); form.addEventListener('click', async (e) => { const b = e.target.closest('[data-nkind]'); if (!b || b.dataset.nkind === r.kind) return; if (typed && !(await LTC.ui.ask('저장하지 않고 옮길까요? 지금 적은 내용은 남지 않습니다.'))) return; const k = b.dataset.nkind, l = recs().filter((x) => x.clientId === sel && x.type === ty && x.kind === k).sort((a, z) => z.date.localeCompare(a.date)), hit = l.find((x) => x.date.slice(0, 4) === String(r.date || today()).slice(0, 4)); dlg.close(); open(who, sel, ty, hit ? hit.id : '', hit ? undefined : { kind: k }); }); }
    /* 구역이 많은 서식은 구역 이름 탭으로 나눠 한 화면에 한 구역씩 보여 준다 */
    { const secs = Array.from(form.querySelectorAll('.fk-sec'));
      if (secs.length > 3) { const nav = document.createElement('div'); nav.className = 'fk-nav no-print'; nav.setAttribute('role', 'group'); nav.setAttribute('aria-label', '구역');
        nav.innerHTML = secs.map((s, i) => `<button type="button" class="btn small" data-fksec="${i}">${esc(s.querySelector('h3').firstChild.textContent.trim())}</button>`).join('') + '<button type="button" class="btn small" data-fksec="all">전체 보기</button>';
        secs[0].before(nav);
        const show = (i) => { form.classList.toggle('fk-part', i !== 'all' && Number(i) !== secs.length - 1); secs.forEach((s, j) => { s.hidden = i !== 'all' && j !== Number(i); }); nav.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.fksec === String(i)))); };
        show(0); nav.addEventListener('click', (e) => { const x = e.target.closest('[data-fksec]'); if (x) show(x.dataset.fksec); }); } }
    /* 회차: 쓰던 회차가 먼저 골라져 있고, 날짜의 해가 바뀌면 그 해의 회차로 바뀐다 */
    const who1 = pool().find((x) => x.id === sel), rb = f('round'); let rFirst = '', rTouched = !!(preset && preset.round), rYear = '';
    const fillRound = () => { const d = f('date').value, y = d ? d.slice(0, 4) : (preset && preset.ry) || today().slice(0, 4), h = (d || today()).slice(5, 7) <= '06' ? 1 : 2, gs = N.roundsOf(who1, recs(), y), mine = old && (gs.find((g) => g.recs.includes(old)) || null);
      if (rYear && rYear !== y) rTouched = false; rYear = y;
      const opts = [1, 2].flatMap((n) => { const l = gs.filter((g) => g.h === n); return (l.length ? l : [{ key: `ph-${n}`, no: 1, why: '정기', recs: [] }]).map((g) => [g.key, `${y}년 ${n === 1 ? '상반기' : '하반기'} ${g.no}회차 ${g.why}`]); }).concat([['new', '새 회차']]);
      const slot = N.slotOf({ type: ty, kind: f('kind') ? f('kind').value : '' }), free = gs.filter((g) => g.h === h && !g.recs.some((x) => N.slotOf(x) === slot)).pop();
      const want = rTouched ? rb.value || (preset && preset.round) : mine ? mine.key : free ? free.key : gs.some((g) => g.h === h) ? 'new' : `ph-${h}`;
      rb.innerHTML = opts.map(([k, l]) => `<option value="${esc(k)}">${esc(l)}</option>`).join(''); rb.value = opts.some(([k]) => k === want) ? want : 'new'; f('rh').value = String(h);
      rFirst = mine ? mine.key : ''; form.querySelector('.nt-rnew').hidden = rb.value !== 'new'; };
    if (rb) { fillRound(); rb.addEventListener('change', () => { rTouched = true; form.querySelector('.nt-rnew').hidden = rb.value !== 'new'; }); f('date').addEventListener('change', fillRound); if (f('kind')) f('kind').addEventListener('change', fillRound); }
    const roundId = () => { if (!rb) return ''; const v = rb.value; if (old && v === rFirst) return old.round || '';
      if (v === 'new') return N.addRound(who1, recs(), { y: rYear, h: f('rh').value, why: f('rwhy').value, at: f('date').value }, store.id);
      if (v.startsWith('ph-')) return N.addRound(who1, recs(), { y: rYear, h: v.slice(3), why: '정기', at: f('date').value }, store.id);
      return N.fixRounds(who1, recs(), rYear, store.id)[v] || ''; };
    if (SP && K.bind) K.bind(SP, form);
    if (ty === 'need' && who === 'client' && LTC.medUI) LTC.medUI.attach(form, { client: pool().find((x) => x.id === sel) || {}, date: () => f('date').value || today(), fresh: !old && !src, touched: () => { dirty = true; } });
    if (SP && old && (ty === 'fall' || ty === 'sore')) [/^평가 방법$/, /^함께 살핀 위험$/].forEach((re) => { const k = K.keyOf(SP, re), e = k && form.querySelector(`[name="${k}"]`); if (e && (r.form || {})[k] === undefined) e.closest('.fk-row').dataset.may = '1'; });   // 이 칸이 생기기 전에 쓴 기록은 빨갛게 보이지 않는다
    if (SP && SP.scored) form.addEventListener('change', (e) => { if (!e.target.hasAttribute('data-fkpt')) return; const t = K.total(SP, K.collect(SP, form)); if (t !== null && f('score')) { f('score').value = t; f('score').dispatchEvent(new Event('input', { bubbles: true })); } });
    form.addEventListener('click', (e) => { if (e.target.id !== 'nt-paper') return; if (dirty) { toast('바꾼 것을 먼저 저장해 주세요.'); return; } paper(old); });
    form.addEventListener('input', (e) => { const j = form.querySelector('#nt-judge'); if (e.target.name === 'score' && j) j.textContent = e.target.value === '' ? '점수를 넣으면 나옵니다' : T.judge(Number(e.target.value)); });
    let dirty = !!src, wrote = false; form.addEventListener('input', (e) => { dirty = true; if (!['date', 'staffId', 'kind', 'round', 'rh', 'rwhy', 'nfile', 'link'].includes(e.target.name)) wrote = true; });
    /* 자동작성: 확정한 글을 이 창에 넣고 넣은 곳을 보여 준다. 저장은 [저장]을 눌러야 된다 */
    let auto = (old && old.auto) || (preset && preset.auto) || null;
    const goKey = (k, s) => { const b = form.querySelector(`[data-fksec="${s}"]`), all = form.querySelector('[data-fksec="all"][aria-pressed="true"]'); if (b && !all) b.click(); const q = k.replace(/"/g, '\\"'), e = form.querySelector(`[name="${q}"]:checked`) || form.querySelector(`[name="${q}:why"]`) || form.querySelector(`[name="${q}"]`) || form.querySelector(`[data-fkg="${q}"] textarea`); if (e) { const r = e.closest('.fk-row') || e; r.scrollIntoView({ block: 'center' }); r.classList.add('au-hit'); setTimeout(() => r.classList.remove('au-hit'), 2500); e.focus({ preventScroll: true }); } };
    { const ab = form.querySelector('#nt-auto'), wb = form.querySelector('#nt-why'); if (wb) wb.addEventListener('click', () => LTC.autoUI.why(old.auto));
      const auto1 = (more) => { if (!f('date').value) { toast(`${duty ? '방문한' : '평가한'} 날을 먼저 골라 주세요.`); f('date').focus(); return; }
        LTC.autoUI[AUTO[ty]](Object.assign({ type: ty, client: pool().find((x) => x.id === sel) || {}, date: f('date').value, kind: f('kind') ? f('kind').value : '', not: old ? old.id : '', link: old ? old.link : '', staffId: f('staffId').value, form: Object.assign(K.collect(SP, form), ty === 'plan' && f('action').value.trim() ? { action: f('action').value.trim() } : {}, ['fall', 'sore', 'cog'].includes(ty) && f('text').value.trim() ? { text: f('text').value.trim() } : {}) }, more), (got) => { if (got.talk) bring(got.talk); K.fill(SP, form, got.values); if (got.values.text !== undefined && form.querySelector('[name="text"]')) { form.querySelector('[name="text"]').value = got.values.text; } if (got.values.action !== undefined && f('action')) f('action').value = got.values.action; if (ty === 'plan') { const gb = form.querySelector('.nt-gap'), h = gb && gapBox({ clientId: sel, date: f('date').value, form: K.collect(SP, form), text: '', action: f('action').value }); if (gb) { if (h) gb.outerHTML = h; else gb.remove(); } goKey(got.fields[0].key, got.fields[0].sec); } auto = got.auto; dirty = true; wrote = true; const now = K.collect(SP, form), left = K.rowsOf(SP).filter((r) => r.type !== 'h' && (!duty || r.secNo !== 4) && !/방문불가/.test(r.label) && !(ty === 'plan' && (/이용계획서 번호/.test(r.label) || r.label === `목표 (${/목욕/.test(f('kind').value) ? '방문요양' : '방문목욕'})`)) && !K.say(r, now) && (ty !== 'need' || LTC.autoNeed.blank(now, r.secNo).includes(r.key))).map((r) => ({ key: r.key, sec: r.secNo, name: r.label.replace(/^[가-힣\d][.)]\s*/, '') })); LTC.autoUI.placed(SP, got.fields, left, goKey); }); }; if (ab) ab.addEventListener('click', () => auto1(ty === 'duty' ? { way: 'memo' } : undefined));
      /* 녹음에서 온 것: 방문 시각과 녹음 글 파일 */
      const bring = (t) => { if (f('to') && !f('to').value.trim()) f('to').value = ty === 'duty' ? t.time : t.to; if (t.file && f('nfile')) { const dt = new DataTransfer(); Array.from(f('nfile').files).concat(t.file).forEach((x) => dt.items.add(x)); f('nfile').files = dt.files; } };
      /* 상담녹음에서 나눈 말을 넣는다: 업무수행일지는 작성 창으로, 상담일지는 바로 칸에 */
      const heardIn = (t) => { const add = (n, v) => { const e = f(n); if (e && v) { e.value = [e.value.trim(), v].filter(Boolean).join('\n'); e.dispatchEvent(new Event('input', { bubbles: true })); } }; if (ty === 'duty') { auto1({ way: 'file', talk: t }); return; } bring(t); dirty = true; wrote = true; add('text', t.text); add('action', t.action); toast('상담 내용에 넣었습니다. 확인하고 저장해 주세요.'); };
      const tb = form.querySelector('#nt-talk'); if (tb) tb.addEventListener('click', () => (ty === 'duty' && LTC.autoUI) ? auto1({ way: 'file' }) : LTC.talkUI.one({ clientId: sel, date: f('date').value, done: heardIn })); if (preset && preset.talk) { form.dataset.noread = '1'; setTimeout(() => { if (form.isConnected) heardIn(preset.talk); }, 0); } }
    /* 불러오기: 직전 것 하나, 또는 목록에서 골라서 */
    const lb = form.querySelector('#nt-load'), menu = form.querySelector('.nt-menu'), shut = () => { if (menu && !menu.hidden) { menu.hidden = true; lb.setAttribute('aria-expanded', 'false'); return true; } return false; };
    const take = async (from) => {
      if (wrote && !(await LTC.ui.ask(`지금 창에 적은 내용이 ${dotDay(from.date)}에 쓴 내용으로 바뀝니다. 불러올까요?`))) return;
      const files = f('nfile') ? f('nfile').files : null, rk = rb && rTouched ? { round: rb.value, rh: f('rh').value, rwhy: f('rwhy').value } : null, told = f('sent') ? f('sent').value : null, ag = AG ? AG.read(form, { type: ty, kind: f('kind') ? f('kind').value : '' }) : null, lk = f('link') ? f('link').checked : null;
      dlg.close(); open(who, sel, type, id, Object.assign({}, preset, { from, keep: { date: f('date').value, staffId: f('staffId').value, kind: f('kind') ? f('kind').value : '', to: f('to') ? f('to').value : '' } }));
      const nf = dlg.querySelector('form'), g = (n) => nf.elements.namedItem(n), hit = (el) => el.dispatchEvent(new Event('change', { bubbles: true })); if (files && files.length && g('nfile')) g('nfile').files = files; if (told !== null) g('sent').value = told; if (ag) nf.agPut(ag); if (lk !== null) g('link').checked = lk;
      if (rk && Array.from(g('round').options).some((o) => o.value === rk.round)) { g('round').value = rk.round; hit(g('round')); g('rh').value = rk.rh; g('rwhy').value = rk.rwhy; }
      toast(`${dotDay(from.date)}에 쓴 내용을 불러왔습니다. 달라진 것을 고치고 저장하세요.`);
    };
    if (lb) {
      const near = () => lastOf(older, f('date').value, f('kind') ? f('kind').value : '');
      lb.addEventListener('click', () => { if (shut()) return; const p = near();
        menu.innerHTML = `<button type="button" role="menuitem" data-load="last"${p ? '' : ' disabled'}><b>직전 불러오기</b><small>${p ? esc([dotDay(p.date), gist(p)].filter(Boolean).join(' · ')) : `이전에 쓴 ${esc(T.label)} 자료가 없습니다`}</small></button><button type="button" role="menuitem" data-load="list"${p ? '' : ' disabled'}><b>목록 불러오기</b><small>${p ? `${older.length}건을 보고 고릅니다` : '고를 자료가 없습니다'}</small></button>`; menu.hidden = false; lb.setAttribute('aria-expanded', 'true'); const b = menu.querySelector('button:not([disabled])'); if (b) b.focus(); });
      menu.addEventListener('click', (e) => { const b = e.target.closest('[data-load]'); if (!b) return; shut(); if (b.dataset.load === 'last') take(near()); else pickOlder(who, sel, ty, older, take); });
      menu.addEventListener('keydown', (e) => { const l = Array.from(menu.querySelectorAll('button:not([disabled])')), i = l.indexOf(document.activeElement); if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); l[(i + (e.key === 'ArrowDown' ? 1 : l.length - 1)) % l.length].focus(); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); shut(); lb.focus(); } });
      form.addEventListener('click', (e) => { if (!e.target.closest('.nt-load')) shut(); });
    }
    form.addEventListener('click', async (e) => {
      const go = e.target.closest('[data-nlink]');
      if (go) { if (dirty) { toast('쓰던 내용을 먼저 저장해 주세요.'); return; } dlg.close(); open(who, sel, go.dataset.ntype || '', go.dataset.nlink, go.dataset.nkind ? { kind: go.dataset.nkind } : undefined); return; }
      if (SP && K.click(e)) return;
      if (e.target.dataset.ndl) { const x = [old.file].concat(old.more || [])[Number(e.target.dataset.ndl)]; if (x) LTC.docView.files([x]); return; }
      if (e.target.dataset.nrm) { const on = e.target.parentNode.classList.toggle('rm'); e.target.textContent = on ? '되돌리기' : '빼기'; return; }
      if (e.target.id === 'nt-cancel') dlg.close();
      if (e.target.id === 'nt-del') { dlg.close(); if (!(await LTC.links.ask({ title: `${old.date} ${T.label} 기록을 지울까요?`, sections: LTC.links.note(store.data, old, who) }))) return; store.data[KEY] = recs().filter((x) => x.id !== old.id); if (ty === 'close') { const c0 = pool().find((x) => x.id === sel); if (c0 && ((c0.flow || {}).end || {}).rec === old.id) { c0.flow = Object.assign({}, c0.flow); delete c0.flow.end; } } store.save(); [old.file].concat(old.more || []).filter(Boolean).forEach((x) => { if (!recs().some((y) => [y.file].concat(y.more || []).some((z) => z && z.path === x.path))) FS().remove(x.path); }); /* 여러 기록이 함께 쓰는 원본 파일은 남긴다 */ render(); toast('기록을 지웠습니다.'); }
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const date = f('date').value;
      if (!date) { toast('날짜를 넣어 주세요.'); return; }
      if (who === 'client' && !(old && old.date === date)) { const no = N.blockOf(pool().find((x) => x.id === sel), ty, date); if (no) { toast(no); f('date').focus(); return; } }
      if (T.score && !T.results && f('score').value === '') { toast('점수를 넣어 주세요.'); return; }
      if (ty === 'assign' && !f('x-to').value) { toast('맡을 요양보호사를 골라 주세요.'); f('x-to').focus(); return; }
      if (ty === 'close' && !f('x-why').value) { toast('종결 사유를 골라 주세요.'); f('x-why').focus(); return; }
      if (ty === 'notice' && !f('x-ym').value) { toast('급여 월을 골라 주세요.'); f('x-ym').focus(); return; }
      if (ty === 'leave' && f('x-to').value && f('x-to').value < date) { toast('마지막 날이 쉬는 날보다 빠릅니다.'); f('x-to').focus(); return; }
      if (ty === 'talk' && f('x-done').value && f('x-done').value < date) { toast('조치한 날이 상담한 날보다 빠릅니다.'); f('x-done').focus(); return; }
      if (ty === 'grief' && f('x-tell').value && f('x-tell').value < (f('x-done').value || date)) { toast('결과를 알린 날이 조치한 날보다 빠릅니다.'); f('x-tell').focus(); return; }
      if (ty === 'log' && !f('x-did').value.trim()) { toast('오늘 한 일을 적어 주세요.'); f('x-did').focus(); return; }
      if (ty === 'cog' && LTC.cogForm) { const b = LTC.cogForm.over(LTC.cogForm.tidy(K.collect(SP, form))); if (b) { toast(`${b.label}은 ${b.max}점까지입니다.`); goKey(b.key, b.secNo); return; } if (Number(f('score').value) > T.score[1]) { toast(`총점은 ${T.score[1]}점까지입니다.`); f('score').focus(); return; } }
      const xv = {}; (T.fields || []).forEach(([k, , how]) => { xv[k] = how === 'checks' ? Array.from(form.querySelectorAll(`[name="x-${k}"]:checked`)).map((b) => b.value) : f(`x-${k}`).value; });
      const fm = !SP ? null : ty === 'cog' && LTC.cogForm ? LTC.cogForm.tidy(K.collect(SP, form)) : K.collect(SP, form), areas = SP && T.areas ? K.areasOf(SP, fm) : {}; if (!SP) (T.areas || []).forEach((a, i) => { areas[a] = f(`area${i}`).value; });
      if (SP && ty === 'plan') { const k = f('kind').value, gk = K.keyOf(SP, /^급여제공계획 내용$/), mk = K.keyOf(SP, /^급여제공계획 작성$/), dt = (d) => (d || '').replace(/-/g, '.');   // 종류 하나만 쓰는 계획: 급여종류 칸과 비워 둔 작성일·통보일을 채운다
        if (!mixed && fm[gk]) fm[gk] = fm[gk].map((x, i) => [i ? '' : k].concat(x.slice(1))); if (!mixed) { const m = (fm[mk] || [])[0] || []; fm[mk] = [[k, m[1] || '', m[2] || '', m[3] || f('to').value || '', m[4] || dt(date), m[5] || dt(f('sent').value)]].concat((fm[mk] || []).slice(1)); }
        f('text').value = planText(fm); }
      const had = old ? [old.file].concat(old.more || []).filter(Boolean) : [], rmIdx = Array.from(form.querySelectorAll('.nt-f1.rm [data-nrm]')).map((b) => Number(b.dataset.nrm)), keep = had.filter((x, k) => !rmIdx.includes(k)), gone = had.filter((x, k) => rmIdx.includes(k));
      const agNow = AG ? AG.read(form, { type: ty, kind: f('kind') ? f('kind').value : '' }) : null, agNo = agNow ? AG.bad(agNow, { type: ty, kind: f('kind') ? f('kind').value : '' }) : ''; if (agNo) { toast(agNo); return; }
      const round = roundId();
      const got = N.put(recs(), { round, link: old && !(duty && !f('link').checked) ? old.link : '', id: old ? old.id : '', clientId: sel, type: ty, date, file: keep[0] || null, more: keep.slice(1), staffId: f('staffId').value, kind: f('kind') ? f('kind').value : '', method: f('method') ? f('method').value : '', to: f('to') ? f('to').value.trim() || (ty === 'guide' && agNow ? agNow.to : '') : '', score: f('score') ? f('score').value : '', result: f('result') ? f('result').value : '', text: f('text').value, action: f('action') ? f('action').value : '', areas, form: fm, auto, x: xv, ag: agNow, told: '', sent: f('sent') ? f('sent').value : '' }, store.id);
      if (!got) { toast('저장하지 못했습니다. 날짜를 확인해 주세요.'); return; }
      let linked = '';
      if (duty && f('link').checked) { const was = old ? talkOf(old) : null, k = N.linkConsult(got.list, got.rec, talkOf(got.rec), was, store.id); got.list = k.list; got.rec = k.duty; linked = k.act === 'new' ? ' 상담일지도 만들었습니다.' : ' 상담일지에도 넣었습니다.'; }
      else if (duty && old && old.link) got.list = got.list.map((x) => (x.id === old.link && x.link === old.id ? Object.assign({}, x, { link: undefined }) : x)); // 연동을 풀어도 만들어 둔 상담일지는 남긴다
      store.data[KEY] = got.list; N.touchFlow(pool().find((c) => c.id === sel), got.rec);
      const picks = f('nfile') ? Array.from(f('nfile').files) : []; let note = '';
      if (picks.length) { toast('파일을 올리는 중입니다.'); let okN = 0; attach.add = true; try { for (const pf of picks) if (await attach(who, got.rec, pf.name, pf)) okN += 1; } finally { attach.add = false; } note = okN === picks.length ? ` 파일 ${okN}개도 올렸습니다.` : ` 파일 ${picks.length}개 중 ${okN}개만 올렸습니다(20MB까지, 로그인 필요).`; }
      gone.forEach((x) => { if (!recs().some((y) => [y.file].concat(y.more || []).some((z) => z && z.path === x.path))) FS().remove(x.path); });
      store.save(); dlg.close(); render(); toast('저장했습니다.' + linked + note); if (!old && preset && preset.saved) preset.saved(got.rec);
      if (ty === 'assign') moveStaff(pool().find((c) => c.id === sel), got.rec);
      if (ty === 'leave') coverVisits(got.rec);
    });
    if (AG) { AG.bind(form, agR); form.agPut = (a) => { const box = form.querySelector('.ag'), d = document.createElement('div'); d.innerHTML = agBox(Object.assign({}, agR, { kind: f('kind') ? f('kind').value : '', ag: a })); box.replaceWith(d.firstElementChild); AG.bind(form, agR); }; }
    if (ty === 'cog' && LTC.cogForm && SP) { const c = pool().find((x) => x.id === sel) || {}, fl = c.flow || {}, l = recs().filter((x) => x.clientId === sel && x.type === 'cog' && x !== old && x.date < (r.date || today())).sort((a, b) => b.date.localeCompare(a.date)); LTC.cogForm.bind(form, { start: (fl.service || {}).date || (fl.contract || {}).date || '', prev: l[0], old }); }
    N.star(form, N.REQ[ty]);
    if (ty === 'talk') { const n = f('x-need'), show = () => { const off = n.value === '필요 없음'; ['x-done', 'x-apply', 'x-on'].forEach((k) => { f(k).closest('.f').hidden = off && !f(k).value; }); }; if (!old && !n.value) n.value = ''; n.addEventListener('change', show); show(); }
    if (ty === 'log') { form.querySelectorAll('.req-note').forEach((x) => x.remove()); form.querySelectorAll('b.req').forEach((x) => { x.title = '꼭 적는 칸'; }); } // 근무일지는 평가 매뉴얼의 필수 서류가 아니다
    dlg.showModal();
  }

  { const old = N.OLD_EDU, list = store.data.snotes; if (LTC.ui.level(1) > 1 && Array.isArray(list) && list.some((r) => r.type === 'edu' && (old[r.kind] || !N.TYPES.edu.kinds.includes(r.kind)))) { list.forEach((r) => { if (r.type !== 'edu') return; if (old[r.kind]) r.kind = old[r.kind]; else if (!N.TYPES.edu.kinds.includes(r.kind)) { r.text = [r.kind, r.text].filter(Boolean).join(' · '); r.kind = '그 밖'; } }); store.save(); } }
  LTC.notesUI = { dayIn, paper, card, click, open, recsOf, attach, putDuty, download, year: (y) => { yearOn = y; } };
})();
