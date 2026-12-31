/* 수급자 목록: 표에서 바로 고친다 */
(() => {
  const LTC = window.LTC, { store, GRADES, COPAY } = LTC;
  const { app, bar, finder, esc, won, start, render, select, toast, empty, notices } = LTC.ui;
  const copays = Object.entries(COPAY).map(([k, v]) => [k, `${v.label} (재가 ${v.home}%, 시설 ${v.facility}%)`]);

  const gradeList = [['', '등급 확인 필요']].concat(GRADES.map((g) => [g.id, g.label]));
  const copayList = [['', '구분 확인 필요']].concat(copays);

  const row = (c, m) => `<tr data-id="${c.id}" data-name="${esc(c.name)}"><td class="w0">${LTC.ui.pickBox('clients', c.id, c.name)}</td>
    <td class="w4"><input type="text" data-f="name" data-key="n-${c.id}" aria-label="이름" value="${esc(c.name)}">${noText(c) ? `<span class="sub">${noText(c)}</span>` : ''}</td>
    <td class="w3">${select(gradeList, c.grade, { class: c.grade ? null : 'need', 'data-f': 'grade', 'data-key': 'g-' + c.id, 'aria-label': c.name + ' 등급' })}</td>
    <td class="w4">${select(copayList, c.copay, { class: c.copay ? null : 'need', 'data-f': 'copay', 'data-key': 'c-' + c.id, 'aria-label': c.name + ' 본인부담 구분' })}</td>
    <td class="r">${m.rates.limit[c.grade] ? won(m.rates.limit[c.grade]) : '–'}</td>
    <td class="r"><button type="button" class="link no-print" data-detail="${c.id}">상세<span class="sr"> ${esc(c.name)}</span></button> <button type="button" class="link del" data-del="${c.id}">삭제<span class="sr"> ${esc(c.name)}</span></button></td></tr>`;

  /* ---------- 명단과 상세: 왼쪽에서 고르면 오른쪽에 전 과정과 정보가 나온다 ---------- */
  const F = LTC.clientFlow;
  const B = LTC.board, copay = B.copayer(store.data);
  // 탭마다 이어진 세부 메뉴. 모두 숨긴 계정에는 그 탭도 보이지 않는다
  const SHOW = { start: ['intake', 'board?g=c-docs'], assess: ['board?g=c-assess', 'board?g=c-plan'], staff: ['board?g=c-case', 'schedule?v=client'], record: ['board?g=c-visit', 'weekly'], case: ['board?g=c-consult', 'board?g=c-case', 'board?g=c-review'], pay: ['copay', 'board?g=c-copay', 'billing?v=notice'], end: ['board?g=c-end'] };
  const TABS = [['base', '기본정보', ''], ['start', '초기상담·계약', 'consult'], ['assess', '기초평가·계획', 'assess'], ['staff', '배정·일정', 'schedule'], ['record', '급여제공기록', 'record'], ['case', '상담·사례관리', 'case'], ['pay', '본인부담금', 'copay'], ['end', '상태변동', 'close']].filter(([k]) => !SHOW[k] || SHOW[k].some((id) => LTC.ui.canOpen(id)));
  const STEPS = ['초기상담', '시작 준비', '이용 중', '종결'], OLD = { sum: 'base', info: 'base', deal: 'start', docs: 'start', plan: 'assess', sched: 'record' }; // OLD: 전에 쓰던 탭 이름
  const tabOf = (k) => OLD[k] || (TABS.some(([x]) => x === k) ? k : 'base');
  let view = 'list', sel = '', filt = 'on', tab = 'base', picking = false, fresh = '', draft = null; // picking: 여러 명 골라 지우기, fresh: 방금 더한 빈 줄, draft: 아직 저장하지 않은 새 수급자 { c, from: 초기상담 번호 }
  let work = {}; // 수급자마다 남은 일(board.js workOf)
  { const q = new URLSearchParams(location.search); if (q.get('sel')) sel = q.get('sel'); if (q.get('tab')) tab = tabOf(q.get('tab')); if (sel) filt = 'all'; if (q.get('tab') === 'info') LTC.whenReady(() => openInfo()); if (q.get('view') === 'table') view = 'table'; if (q.get('write')) LTC.whenReady(() => setTimeout(() => { let c = {}; try { c = JSON.parse(sessionStorage.getItem('ltc-carry') || '{}'); sessionStorage.removeItem('ltc-carry'); } catch (e) { c = {}; } const ty = q.get('write'); if (sel && ['consult', 'fall', 'sore', 'cog'].includes(ty)) LTC.notesUI.open('client', sel, ty, '', c.sel === sel && c.type === ty && c.text ? { from: { type: ty, clientId: sel, text: c.text } } : {}); history.replaceState(null, '', location.pathname + location.search.replace(/&write=[a-z]+/, '')); }, 200)); if (q.get('new')) LTC.whenReady(() => setTimeout(() => fromIntake(q.get('new')), 0)); if (q.get('many')) LTC.whenReady(() => setTimeout(() => openMany(), 300)); }
  const today = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  const labelOf = (list, v) => (list.find(([k]) => k === v) || ['', ''])[1];
  const PILL = { err: ['err', '수정 필요'], warn: ['warn', '기한 임박'], ok: ['ok', '갖춤'], end: ['gray', '종결'] };
  const viewChips = () => `<div class="chips no-print" role="group" aria-label="보는 방식" hidden><button type="button" class="btn small" data-cview="list" aria-pressed="${view === 'list'}">명단과 상세</button><button type="button" class="btn small" data-cview="table" aria-pressed="${view === 'table'}">표로 한꺼번에 고치기</button></div>`;

  function useOf(cid, m) {
    const c = store.data.clients.find((x) => x.id === cid) || {};
    const visits = m.visits.filter((x) => x.v.clientId === cid), stays = m.stays.filter((x) => x.s.clientId === cid);
    const by = {};
    visits.forEach((x) => { const k = `${x.v.service}|${x.v.staffId || ''}`; const g = by[k] = by[k] || { service: x.v.service, staffId: x.v.staffId, count: 0, total: 0 }; g.count += x.rev.count; g.total += x.rev.total; });
    return { used: Object.values(by), stays, total: LTC.sum(visits, (x) => x.rev.total) + LTC.sum(stays, (x) => x.rev.total), cap: LTC.sum(visits, (x) => x.rev.benefit) + LTC.sum(stays.filter((x) => !LTC.SERVICES[x.s.service].facility), (x) => x.rev.benefit), limit: m.rates.limit[c.grade] || 0 };
  }
  const nameOfStaff = (id) => (store.data.staff.find((s) => s.id === id) || {}).name || '담당 없음';
  const svcLabel = (k) => (LTC.SERVICES[k] || {}).label || k;
  /* 급여 종류·담당: 청구자료에서 저절로. 가족요양 시간은 수급자 정보에 정해 둔 것이 먼저다 */
  const svcOfClient = (c) => F.svcInfo(c.id, store.data.months, LTC.ui.ym);
  const famOf = (c, info) => { const g = info && info.items.find((x) => x.service === 'family'), f = c.fam || {}; return f.type || g ? { type: f.type || g.code, auto: !f.type, claim: g ? g.code : '', rel: f.rel || '', why: f.why || [], check: f.check || [] } : null; };
  const svcText = (c, info) => { const fam = famOf(c, info), out = (info ? info.items : []).map((g) => (g.service === 'care' ? '방문요양 (일반)' : g.service === 'family' ? `방문요양 (가족요양 ${fam.type}분)` : g.service === 'bath' ? '방문목욕' : svcLabel(g.service)));
    if (fam && !(info && info.items.some((g) => g.service === 'family'))) out.unshift(`방문요양 (가족요양 ${fam.type}분)`); return out; };
  const staffText = (info) => (info ? info.items.map((g) => g.staffIds.map((id) => `${esc(nameOfStaff(id))} <span class="hint">(${g.service === 'bath' ? '목욕' : g.service === 'family' ? '가족요양' : g.service === 'care' ? '요양' : esc(svcLabel(g.service))})</span>`).join(', ')).filter(Boolean).join(', ') : '');
  const famWarn = (c, info) => { const fam = famOf(c, info); if (!fam) return ''; const out = [];
    if (fam.claim && c.fam && c.fam.type && fam.claim !== c.fam.type) out.push(`청구자료는 ${fam.claim}분입니다`);
    if (fam.type === '90' && !fam.why.length) out.push('90분 사유를 체크해 주세요');
    if (F.FAM_CHECK.some(([k]) => !fam.check.includes(k))) out.push('가족요양 확인 사항을 체크해 주세요'); else if (F.FAM_CHECK.some(([k]) => !((c.fam || {}).at || {})[k])) out.push('가족요양을 확인한 날을 넣어 주세요'); return out.join(' · '); };

  // 전 과정 기록 가운데 고른 단계만 표로
  /* 단계마다 실제로 쓰는 기록 서식. 이 단계들은 '한 날·메모'가 아니라 그 서식 창이 열리고, 한 날은 가장 최근 기록의 날짜다 */
  const STAGE_REC = { consult: ['consult'], assess: ['need', 'fall', 'sore', 'cog'], plan: ['plan'], visit: ['duty'], review: ['review'] };
  const stageRecs = (cid, id) => (STAGE_REC[id] ? LTC.notesUI.recsOf('client').filter((r) => r.clientId === cid && STAGE_REC[id].includes(r.type)).sort((a, b) => b.date.localeCompare(a.date)) : []);
  const withRecs = (c, st) => st.map((x) => { const rs = stageRecs(c.id, x.id), pact = x.id === 'contract' ? LTC.pact.now(store.data, c.id, today()) : null, term = x.id === 'renew' ? T.nowOf(T.list(c, 'grade'), today()) : null;
    if (pact) return Object.assign({}, x, { date: pact.pact.date, memo: `이용계약서 ${pact.pact.signed ? '서명 완료' : '서명 전'}, ${pact.pact.from} ~ ${pact.pact.to}`, state: x.state === 'now' || x.state === 'todo' ? 'done' : x.state }); if (term && term.from) return Object.assign({}, x, { date: term.from, memo: `${LTC.GRADES.find((g) => g.id === term.grade) ? LTC.GRADES.find((g) => g.id === term.grade).label : ''}${term.to ? `, ${term.to}까지` : ''}` });
    if (!rs.length) return x; const names = Array.from(new Set(rs.map((r) => LTC.notes.TYPES[r.type].label)));
    return Object.assign({}, x, { date: rs[0].date > (x.date || '') ? rs[0].date : x.date, memo: `${names.join('·')} 기록 ${rs.length}건`, state: x.state === 'now' || x.state === 'todo' ? 'done' : x.state }); });
  const stageCard = (title, st, ids) => `<section class="dcard"><h3>${title}</h3>
    <table class="flowlog" data-sort-keep><thead><tr><th scope="col">단계</th><th scope="col">한 날</th><th scope="col">메모</th><th scope="col"><span class="sr">기록</span></th></tr></thead>
    <tbody>${st.map((x, i) => (ids.includes(x.id) ? `<tr><th scope="row" class="nw">${x.label}</th><td class="nw">${x.date || '<span class="hint">–</span>'}</td><td>${esc(x.memo)}</td><td class="r"><button type="button" class="link no-print" data-stage="${x.id}">${x.date ? '보기' : '쓰기'}<span class="sr"> ${x.label}</span></button></td></tr>` : '')).join('')}</tbody></table></section>`;
  document.addEventListener('change', (e) => { if (e.target.name !== 'famType') return; const b = e.target.form && e.target.form.querySelector('[data-fam90]'); if (b) b.hidden = (e.target.value || b.dataset.fam90) !== '90'; });
  // 이달 일정과 기록 여부
  const DAYS = ['일', '월', '화', '수', '목', '금', '토'], VISIT = Object.entries(LTC.SERVICES).filter(([, s]) => s.kind === 'visit').map(([k, s]) => [k, s.label]);
  const codesOf = (svc) => LTC.SERVICES[svc].codes.map((x) => [String(x.id), x.label]);
  const routineText = (r) => `${esc(svcLabel(r.service))} · ${r.days.map((d) => DAYS[d]).join('')} · ${esc(r.time || '시간 미정')} · ${esc((codesOf(r.service).find(([k]) => k === String(r.code)) || ['', ''])[1])} · ${[r.staffId, r.staffId2].filter(Boolean).map((id) => esc(nameOfStaff(id))).join(', ') || '직원 미정'}`;
  function routineCard(c, m, bare) {
    const list = c.routine || [], W = [1, 2, 3, 4, 5, 6, 0];
    return `<section class="dcard"><h3>기본 이용 일정</h3>
      ${list.length ? `<table class="flowlog rt-t" data-sort-keep><thead><tr><th scope="col">급여</th>${W.map((d) => `<th scope="col">${DAYS[d]}</th>`).join('')}<th scope="col">시간</th><th scope="col">요양보호사</th></tr></thead><tbody>${list.map((r) => `<tr><th scope="row">${esc(svcLabel(r.service))}</th>${W.map((d) => `<td>${r.days.includes(d) ? '<b class="rt-on">●</b><span class="sr">방문</span>' : ''}</td>`).join('')}<td class="nw">${esc(r.time || '시간 미정')} · ${esc((codesOf(r.service).find(([k]) => k === String(r.code)) || ['', ''])[1])}</td><td>${[r.staffId, r.staffId2].filter(Boolean).map((id) => esc(nameOfStaff(id))).join(', ') || '직원 미정'}</td></tr>`).join('')}</tbody></table>` : '<p class="hint">요일·시각·담당 직원을 정해 두면 달마다 일정을 한 번에 넣을 수 있습니다.</p>'}
      ${bare ? '' : `<div class="actions no-print" style="margin-top:10px"><button type="button" class="btn small" data-routine="${c.id}">기본 일정 ${list.length ? '고치기' : '정하기'}</button>${list.length ? `<button type="button" class="btn small main" data-fill="${c.id}">${LTC.ui.monthLabel(m.ym)} 일정에 넣기</button>` : ''}</div>`}</section>`;
  }
  function openRoutine(cid) {
    const c = store.data.clients.find((x) => x.id === cid), dlg = document.getElementById('dlg'); if (!c) return;
    const staff = [['', '직원 고르기']].concat(store.data.staff.filter((s) => !s.leave).sort((a, b) => a.name.localeCompare(b.name, 'ko')).map((s) => [s.id, s.name]));
    const rows = (c.routine || []).concat([{}, {}, {}]).slice(0, Math.max(3, (c.routine || []).length + 1));
    dlg.classList.add('big');
    dlg.innerHTML = `<form method="dialog" class="win" novalidate><div class="body"><h2 id="dlg-title">${esc(c.name)} 기본 이용 일정</h2><p class="hint">요일을 하나도 고르지 않은 줄은 저장하지 않습니다. 방문목욕은 직원 두 명을 고릅니다.</p>
      ${rows.map((r, i) => { const svc = r.service || VISIT[0][0]; return `<fieldset class="rt-row" data-i="${i}"><legend>일정 ${i + 1}</legend>
        <div class="chips">${DAYS.map((d, k) => `<label class="check"><input type="checkbox" name="d${i}" value="${k}"${(r.days || []).includes(k) ? ' checked' : ''}> ${d}</label>`).join('')}</div>
        <div class="grid">${`<label class="f">서비스${select(VISIT, svc, { name: `s${i}` })}</label><label class="f">시작 시각<input type="time" name="t${i}" value="${esc(r.time || '')}"></label><label class="f">제공시간${select(codesOf(svc), String(r.code || codesOf(svc)[0][0]), { name: `c${i}` })}</label><label class="f">직원${select(staff, r.staffId || '', { name: `a${i}` })}</label><label class="f">두 번째 직원${select(staff, r.staffId2 || '', { name: `b${i}` })}</label>`}</div></fieldset>`; }).join('')}</div>
      <div class="foot"><button type="submit" class="btn main">저장</button><button type="button" class="btn" id="rt-cancel">닫기</button></div></form>`;
    const form = dlg.querySelector('form'), f = (n) => form.elements.namedItem(n);
    form.addEventListener('change', (e) => { const m2 = /^s(\d+)$/.exec(e.target.name || ''); if (m2) { const box = f(`c${m2[1]}`); box.innerHTML = codesOf(e.target.value).map(([k, label]) => `<option value="${k}">${esc(label)}</option>`).join(''); } });
    form.addEventListener('click', (e) => { if (e.target.id === 'rt-cancel') dlg.close(); });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      c.routine = rows.map((_, i) => ({ days: Array.from(form.querySelectorAll(`[name=d${i}]:checked`)).map((x) => Number(x.value)), service: f(`s${i}`).value, time: f(`t${i}`).value, code: f(`c${i}`).value, staffId: f(`a${i}`).value, staffId2: f(`s${i}`).value === 'bath' ? f(`b${i}`).value : '' })).filter((r) => r.days.length);
      store.save(); dlg.close(); render(); toast('기본 이용 일정을 저장했습니다.');
    });
    dlg.showModal();
  }
  async function fillRoutine(cid) {
    const c = store.data.clients.find((x) => x.id === cid), ym = LTC.ui.ym, m = store.monthOf(ym);
    if (!Array.isArray(m.plans)) m.plans = [];
    const add = LTC.schedule.fromRoutine(c.routine, c.id, ym, m.plans, store.id);
    if (!add.length) { toast('넣을 일정이 없습니다. 이미 모두 들어 있습니다.'); return; }
    if (!(await LTC.ui.ask(`${LTC.ui.monthLabel(ym)}에 ${c.name} 일정 ${add.length}건을 넣을까요? 이미 있는 일정은 그대로 둡니다.`))) return;
    add.forEach((p) => m.plans.push(p)); store.save(); render(); toast(`일정 ${add.length}건을 넣었습니다.`);
  }
  // 수급자 정보 출력용 한 장
  function sheet(c, t) {
    const st = F.states(c, t), row = (k, v) => `<tr><th scope="row">${k}</th><td>${v || '–'}</td></tr>`, org = (store.data.org || {}).name || '';
    return `<section id="cl-paper" class="print-only"><h1>수급자 정보</h1><p>${esc(org)} · 출력일 ${t}</p>
      <h2>기본·인정</h2><table><tbody>${row('수급자명', esc(c.name))}${row('장기요양인정번호', esc(c.no || (c.tail ? `끝 ${c.tail}` : '')))}${row('등급', esc(labelOf(gradeList, c.grade)))}${row('본인부담 구분', COPAY[c.copay] ? esc(COPAY[c.copay].label) : '')}${row('생년월일', esc(c.birth))}${row('연락처', esc(c.tel))}${row('주소', esc(c.addr))}${row('인정 유효기간', c.certFrom || c.certTo ? `${esc(c.certFrom || '')} ~ ${esc(c.certTo || '')}` : '')}</tbody></table>
      <h2>보호자</h2><table><tbody>${row('이름 (관계)', [esc(c.guardian), c.guardianRel && `(${esc(c.guardianRel)})`].filter(Boolean).join(' '))}${row('연락처', esc(c.guardianTel))}${(c.contacts || []).map((x) => row(esc([x.name, x.rel && `(${x.rel})`].filter(Boolean).join(' ')), esc(x.tel))).join('')}</tbody></table>
      <h2>기본 이용 일정</h2><table><tbody>${(c.routine || []).map((r, i) => row(`일정 ${i + 1}`, routineText(r))).join('') || row('일정', '')}</tbody></table>
      <h2>전 과정</h2><table><tbody>${st.map((x, i) => row(`${i + 1}. ${x.label}`, [x.date, esc(x.memo)].filter(Boolean).join(' · '))).join('')}</tbody></table>
      ${(c.history || []).length ? `<h2>바뀐 이력</h2><table><tbody>${c.history.map((h) => row(esc(h.at), `${esc(h.label)}: ${esc(h.from)} → ${esc(h.to)}`)).join('')}</tbody></table>` : ''}
      ${c.memo ? `<h2>메모</h2><p>${esc(c.memo)}</p>` : ''}</section>`;
  }
  function schedCard(c, m, t) {
    const wait = LTC.arch ? LTC.arch.need(m.ym) : '', nav = `<div class="month" role="group" aria-label="급여 월"><button type="button" data-month="-1" data-key="sc-prev" aria-label="이전 달">‹</button><b>${LTC.ui.monthLabel(m.ym)}</b><button type="button" data-month="1" data-key="sc-next" aria-label="다음 달">›</button></div>`;
    if (wait) return `<section class="dcard"><h3>급여제공기록</h3><div class="vm-r">${nav}</div><p class="hint${wait === 'bad' ? ' err' : ''}" role="status">${wait === 'bad' ? '이 달 방문을 불러오지 못했습니다. 로그인했는지 확인하세요.' : '이 달 방문을 불러오는 중입니다…'}</p></section>`;
    const plans = ((store.data.months[m.ym] || {}).plans || []).filter((p) => p.clientId === c.id).sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
    const ST = { done: ['ok', '기록함'], miss: ['err', '기록 없음'], plan: ['gray', '예정'] }, stOf = (p) => (p.done ? 'done' : p.date < t ? 'miss' : 'plan');
    const n = { done: plans.filter((p) => stOf(p) === 'done').length, miss: plans.filter((p) => stOf(p) === 'miss').length };
    return `<section class="dcard"><h3>급여제공기록</h3><div class="vm-r">${nav}${plans.length ? LTC.ui.modeBox('clientday') : ''}<span class="vm-go">${n.miss ? `<button type="button" class="btn main small" data-vmonth="${c.id}">기록할 것 ${n.miss}건 쓰기</button>` : ''}<button type="button" class="btn small" data-pnew="${c.id}|">일정 넣기</button></span></div>
      ${plans.length ? `<p>일정 ${plans.length}회 · 기록함 ${n.done}회${n.miss ? ` · <span class="neg">기록 없음 ${n.miss}회</span>` : ''}</p>
        ${LTC.ui.mode('clientday') === 'cal' ? LTC.ui.cal(m.ym, (d) => ({ in: plans.filter((p) => p.date === d).map((p) => LTC.ui.chip({ done: 'done', miss: 'soon', plan: '' }[stOf(p)], `${esc(p.time || '미정')} ${esc(svcLabel(p.service))}`, `data-vrec="${m.ym}|${p.id}"`, `${[p.staffId, p.staffId2].filter(Boolean).map(nameOfStaff).join(', ') || '직원 미정'}, ${ST[stOf(p)][1]}`) + `<span class="cv-n0">${[p.staffId, p.staffId2].filter(Boolean).map((id) => esc(nameOfStaff(id))).join(', ') || '직원 미정'}</span>`).join('') }), { mini: true }) : `<div class="scroll"><table class="flowlog" data-sort-keep><thead><tr><th scope="col">날짜</th><th scope="col">시각</th><th scope="col">담당 직원</th><th scope="col">서비스</th><th scope="col">기록 상태</th></tr></thead>
        <tbody>${plans.map((p) => `<tr><th scope="row" class="nw">${p.date.slice(5).replace('-', '.')}</th><td class="nw">${esc(p.time || '시간 미정')}</td><td>${[p.staffId, p.staffId2].filter(Boolean).map((id) => esc(nameOfStaff(id))).join(', ') || '직원 미정'}</td><td>${esc(svcLabel(p.service))}</td><td><button type="button" class="btn small${stOf(p) === 'miss' ? ' main' : ''}" data-vrec="${m.ym}|${p.id}">${{ done: '보기', miss: '기록지 쓰기', plan: '예정' }[stOf(p)]}</button></td></tr>`).join('')}</tbody></table></div>`}`
      : '<p class="hint">이 달에 넣은 일정이 없습니다. 일정을 넣으면 방문마다 기록지를 쓸 수 있습니다.</p>'}
      <p class="hint">방문을 누르면 기록지를 쓰거나 고칩니다. 아직 오지 않은 방문은 일정을 고칩니다.</p></section>`;
  }
  app.addEventListener('click', (e) => { const b = e.target.closest('[data-vmonth]'); if (b) LTC.careRecUI.month(LTC.ui.ym, b.dataset.vmonth); });
  // 이달 본인부담금: 청구·입금·미납·현금영수증
  function payCard(c, m) {
    const bill = (m.bills || []).find((b) => b.client.id === c.id), box = (store.data.months[m.ym] || {}).copay || {};
    const pays = (box.pays || []).filter((p) => p.clientId === c.id).sort((a, b) => a.date.localeCompare(b.date)), backs = (box.backs || []).filter((p) => p.clientId === c.id), paid = pays.reduce((a, p) => a + p.amount, 0) - backs.reduce((a, p) => a + p.amount, 0);
    const fixed = (box.fixed || {})[c.id], self = bill ? (fixed !== undefined ? fixed : bill.selfPay) : 0, cut = bill ? (paid > 0 ? Math.min(bill.fromPay || 0, Math.max(0, self - paid)) : bill.fromPay || 0) : 0;   // 통장으로 받은 돈만큼은 급여에서 공제하지 않은 것으로 본다
    const due = bill ? Math.max(0, self - cut) : 0, left = Math.max(0, due - paid), rc = ((box.receipts || {})[c.id] || {}).no || '';
    return `<div class="dgrid"><section class="dcard"><h3>${LTC.ui.monthLabel(m.ym)} 본인부담금</h3>
      ${due || paid ? `<dl class="dl2"><div><dt>청구액</dt><dd>${won(due)}</dd></div>${cut ? `<div><dt>급여에서 공제</dt><dd>${won(cut)}</dd></div>` : ''}<div><dt>입금액</dt><dd>${won(paid)}</dd></div>
        <div><dt>미납액</dt><dd${left ? ' class="neg"' : ''}>${won(left)}</dd></div><div><dt>현금영수증 승인번호</dt><dd>${esc(rc) || (paid ? '<span class="neg">없음</span>' : '–')}</dd></div></dl>` : '<p class="hint">이달에 청구할 본인부담금이 없습니다.</p>'}
      <p class="hint">입금과 승인번호는 <a href="${LTC.ui.link('copay')}">본인부담금</a>에서 넣고 고칩니다.</p></section>
      <section class="dcard"><h3>입금 내역</h3>${pays.length || backs.length ? `<table class="flowlog" data-sort-keep><thead><tr><th scope="col">입금일</th><th scope="col">입금자명</th><th scope="col" class="r">입금액</th></tr></thead>
        <tbody>${pays.map((p) => `<tr><th scope="row" class="nw">${esc(p.date)}</th><td>${esc(p.name || '')}</td><td class="r">${won(p.amount)}</td></tr>`).concat(backs.map((b) => `<tr><th scope="row" class="nw">${esc(b.date)}</th><td>${b.how === '비급여' ? '비급여 이용' : b.how === '환불' ? '돌려줌' : b.amount > 0 ? '다른 달로 넘김' : '다른 달에서 넘어옴'}</td><td class="r">${won(-b.amount)}</td></tr>`)).join('')}</tbody></table>` : '<p class="hint">이달 입금 내역이 없습니다.</p>'}</section></div>`;
  }
  // 인정번호: 전체가 있으면 전체, 없으면 끝 네 자리
  const noText = (c) => (c.no ? `인정번호 ${esc(c.no)}` : c.tail ? `인정번호 끝 ${esc(c.tail)}` : '');
  // 넣은 인정번호를 살펴 저장한다. 모양이 틀리거나 다른 수급자와 겹치면 false
  const noBoxes = (c, cls) => LTC.ui.certNo({ no: c.no, issueNo: c.issueNo, seqNo: c.seqNo }, { cls, hint: !c.no && c.tail ? `지금은 끝 네 자리(${esc(c.tail)})만 있습니다` : '' });
  function setNo(c, raw, form) {
    const I = LTC.clientImport, no = I.noOf(raw), P = I.partsOf(raw), box = (k) => String(form.elements.namedItem(k).value).trim(), seq = box('issueNo') || P.issueNo, plan = box('seqNo') || P.seqNo;
    if ((seq && !I.three(seq)) || (plan && !I.three(plan))) { toast('발행번호와 시퀀스 번호는 숫자 세 자리로 넣어 주세요.'); return false; }
    if (String(raw).trim() && !no) { toast('인정번호는 L과 숫자 10자리로 넣어 주세요.'); return false; }
    if (no && store.data.clients.some((x) => x !== c && x.no === no)) { toast('같은 인정번호의 수급자가 이미 있습니다.'); return false; }
    [['issueNo', seq], ['seqNo', plan]].forEach(([k, x]) => { const v = I.three(x); if (v) c[k] = v; else delete c[k]; });
    c.no = no; if (no) c.tail = LTC.clientImport.tailOf(no);
    return true;
  }
  const ageOf = (b, t) => (/^\d{4}-\d{2}-\d{2}$/.test(b || '') ? Number(t.slice(0, 4)) - Number(b.slice(0, 4)) - (t.slice(5) < b.slice(5) ? 1 : 0) : '');
  const termText = (h, k) => esc(h.field === 'grade' ? labelOf(gradeList, h[k]) : h.field === 'copay' ? (COPAY[h[k]] || {}).label || h[k] : h[k]);
  /* 남은 일 줄: 누르면 그 일을 하는 창이나 탭이 열린다 */
  const todoLine = (list, all, max) => (list.length ? `<div class="pv-todo no-print" role="group" aria-label="할 일"><b>할 일</b>${list.slice(0, max).map((x) => `<button type="button" class="tdb ${x.u}" data-todo="${all.indexOf(x)}">${esc(x.text)}<small>${B.tagOf(x, today())}</small></button>`).join('')}${list.length > max ? `<span class="mut">외 ${list.length - max}</span>` : ''}</div>` : '');
  function doTodo(x) {
    if (!x) return;
    if (x.n) LTC.notesUI.open(x.n.who, x.n.pid, x.n.type, x.n.id, x.n.kind ? { kind: x.n.kind } : null);
    else if (x.stage === 'contract') LTC.pactUI.open(sel);
    else if (x.stage) openStage(sel, x.stage);
    else if (x.tab === 'info') openInfo();
    else { tab = tabOf(x.tab); render(); }
  }
  function meetCard(c) {
    const list = (store.data.meetings || []).filter((x) => x.kind === 'case' && x.clientId === c.id).sort((a, b) => b.date.localeCompare(a.date));
    return `<section class="dcard"><h3>사례관리 회의</h3>${list.length ? `<table class="flowlog" data-sort-keep><thead><tr><th scope="col">날짜</th><th scope="col">작성자</th><th scope="col">문제점</th><th scope="col">급여제공 반영</th><th scope="col">회의 평가</th></tr></thead><tbody>${list.map((x) => `<tr><th scope="row" class="nw">${esc(x.date)}</th><td class="nw">${x.by ? esc(nameOfStaff(x.by)) : '–'}</td><td>${esc(x.topic || '')}</td><td>${esc(x.apply || '') || '<span class="tagu todo">쓸 차례</span>'}</td><td>${esc(x.review || '') || '<span class="tagu todo">쓸 차례</span>'}</td></tr>`).join('')}</tbody></table>` : '<p class="hint">이 수급자의 사례관리 회의가 없습니다.</p>'}
      <p class="hint">사례관리 회의는 <a href="${LTC.ui.link('meetings')}">회의록</a>에서 씁니다.</p></section>`;
  }
  function endCard(c) {
    const e = (c.flow || {}).end || {}, on = F.ended(c), owe = Object.keys(store.data.months || {}).reduce((a, ym) => { const x = (copay(ym) || {})[c.id]; return a + (x && x.due > x.paid ? x.due - x.paid : 0); }, 0);
    const rv = LTC.notesUI.recsOf('client').filter((r) => r.clientId === c.id && r.type === 'review').sort((a, b) => b.date.localeCompare(a.date))[0];
    const K = LTC.notes.closing(c, LTC.notesUI.recsOf('client'));
    return `<section class="dcard"><h3>종결</h3><dl class="dl2"><div><dt>종결한 날</dt><dd>${esc(e.date || '') || '–'}</dd></div><div><dt>종결 사유</dt><dd>${esc(K.why || e.memo || '') || '–'}</dd></div><div><dt>남은 본인부담금</dt><dd${owe ? ' class="neg"' : ''}>${owe ? won(owe) : '없음'}</dd></div><div><dt>마지막 결과평가</dt><dd>${rv ? esc(rv.date) : '–'}</dd></div>${F.keepTo(c) ? `<div><dt>서류 보존</dt><dd>${esc(F.keepTo(c))}까지${F.keepTo(c) < today() ? ` <a href="${LTC.ui.link('office?v=priv')}">파기 기록하기</a>` : ' <span class="hint">급여가 끝난 날부터 5년</span>'}</dd></div>` : ''}</dl>
      <div class="actions no-print" style="margin-top:12px"><button type="button" class="btn small${on ? '' : ' main'}" data-stage="${on || K.close ? 'end' : 'state'}">${K.close ? '종결 내용 고치기' : on ? '종결 신청·안내 쓰기' : '상태변동'}</button>${on && !K.close ? '<button type="button" class="btn small" data-stage="endday">종결한 날 고치기</button>' : ''}${on ? `<button type="button" class="btn small${K.left.length ? '' : ' main'}" data-reopen="${c.id}">다시 이용 시작</button>` : ''}</div></section>
      ${LTC.stateUI.card(c)}${on || K.close ? LTC.notesUI.card(c, 'client', ['close']) : ''}
      ${(c.past || []).length ? `<section class="dcard"><h3>이전 이용</h3><table class="flowlog" data-sort-keep><thead><tr><th scope="col">시작</th><th scope="col">종결</th></tr></thead><tbody>${c.past.map((p) => `<tr><td>${esc(p.from || '–')}</td><td>${esc(p.to || '–')}</td></tr>`).join('')}</tbody></table></section>` : ''}`;
  }
  function baseCards(c, m, st) {
    const u = useOf(c.id, m);
    return `${termCard(c, 'copay')}${termCard(c, 'grade')}${dealCard(c)}<div class="dgrid"><div>${routineCard(c, m, true)}
        <section class="dcard"><h3>${LTC.ui.monthLabel(m.ym)} 이용</h3>
          ${u.used.length || u.stays.length ? `<dl class="dl2">${u.used.map((g) => `<div><dt>${esc(svcLabel(g.service))} · ${esc(nameOfStaff(g.staffId))}</dt><dd>${LTC.fmt(g.count)}회, ${won(g.total)}</dd></div>`).join('')}${u.stays.length ? `<div><dt>입소·주야간 이용</dt><dd>${won(LTC.sum(u.stays, (x) => x.rev.total))}</dd></div>` : ''}
            <div><dt>이달 급여비용 합계</dt><dd>${won(u.total)}</dd></div>${u.limit ? `<div><dt>월 한도액 ${won(u.limit)} 대비</dt><dd${u.cap > u.limit ? ' class="neg"' : ''}>${LTC.ui.pct(u.cap / u.limit)}${u.cap > u.limit ? ' (한도 초과)' : ''}</dd></div>` : ''}</dl>` : '<p class="hint">이달에 넣은 서비스 실적이 없습니다.</p>'}
          <p class="hint">실적은 <a href="${LTC.ui.link('services')}">서비스 실적</a>에서 넣고 고칩니다.</p></section></div>
      ${stageCard('진행 단계', st, st.map((x) => x.id))}</div>`;
  }
  /* 본인부담률 변경 이력 · 인정등급 변경·갱신 이력. 새것이 위에 오고, 지금 적용되는 줄에 '지금'을 붙인다 */
  const T = LTC.terms, kindText = (k) => (COPAY[k] ? `${LTC.terms.RATE[k] === undefined ? '' : `${LTC.terms.RATE[k]}% `}` : ''), gradeText = (g) => esc(labelOf(gradeList, g)), srcText = (s) => `<td class="l">${s ? esc(s) : '<span class="hint">적어 둔 값</span>'}</td>`;
  /* 이력 표: 화면과 등록 창이 같은 표를 쓴다. on: 창에서 지금 고치는 줄 */
  function termTable(c, k, on) {
    const l = T.list(c, k), now = T.nowOf(l, today()), rows = l.map((t, i) => [t, i]).reverse(), tag = (t) => (t === now ? ' <span class="pill ok">지금</span>' : t.from > today() ? ' <span class="pill warn">예정</span>' : ''), act = (i) => `<td class="nw no-print"><button type="button" class="btn small" data-term="${k}|${i}">수정</button></td>`;
    const head = (a) => `<thead><tr>${a.map((x) => `<th scope="col">${x}</th>`).join('')}<th scope="col" class="no-print"><span class="sr">수정</span></th></tr></thead>`;
    return `${!l.length ? '<p class="hint">등록된 이력이 없습니다. 인정서나 공단 자료를 올리면 저절로 채워집니다.</p>' : k === 'copay'
      ? `<div class="scroll"><table class="flowlog" data-sort-keep>${head(['적용 시작일', '끝난 날', '부담률', '자격 구분', '근거'])}<tbody>${rows.map(([t, i]) => `<tr${i === on ? ' class="on"' : ''}><th scope="row" class="nw">${esc(t.from || '처음부터')}</th><td class="nw">${t.to ? esc(t.to) : '계속'}</td><td class="nw"><b>${kindText(t.kind)}</b>${tag(t)}</td><td>${esc(t.note || (COPAY[t.kind] || {}).label || '')}</td>${srcText(t.src)}${act(i)}</tr>`).join('')}</tbody></table></div>`
      : `<div class="scroll"><table class="flowlog" data-sort-keep>${head(['유효기간', '등급', '인정번호', '근거'])}<tbody>${rows.map(([t, i]) => `<tr${i === on ? ' class="on"' : ''}><th scope="row" class="nw">${esc(t.from || '?')} ~ ${esc(t.to || '')}${t.full && t.full !== t.to ? `<br><span class="hint">원래 ${esc(t.full)}까지</span>` : ''}</th><td class="nw"><b>${gradeText(t.grade)}</b>${tag(t)}</td><td class="nw">${esc(LTC.ui.certText(t.no || c.no, t.seq, snOf(c, t)))}</td>${srcText(t.src)}${act(i)}</tr>`).join('')}</tbody></table></div>`}`;
  }
  /* 그 인정서의 시퀀스 번호. 따로 적어 두지 않았으면 지금 번호와 발행번호가 같은 줄만 지금 것을 보인다 */
  const snOf = (c, t) => t.sn || (t.seq && t.seq === c.issueNo ? c.seqNo : '') || '';
  const termTitle = (k) => (k === 'copay' ? '본인부담률 변경 이력' : '인정등급 변경·갱신 이력');
  const termCard = (c, k) => `<section class="dcard"><h3>${termTitle(k)} <button type="button" class="btn small no-print" data-term="${k}|-1">새로 등록</button></h3>${termTable(c, k)}</section>`;
  /* 급여 계약과 공단에 통보한 급여제공계획: 공단 자료에서 온 것을 보기만 한다 */
  function dealCard(c) {
    const d = (c.deals || []).slice().reverse(), p = (c.nplans || []).slice().reverse(), th = (a) => `<thead><tr>${a.map((x) => `<th scope="col">${x}</th>`).join('')}</tr></thead>`, used = (x) => { const v = Object.values(x.m || {}); return v.length ? `${LTC.fmt(LTC.sum(v, (o) => o[0]))}회 · ${won(LTC.sum(v, (o) => o[1]))}` : '–'; };
    return `${d.length ? `<section class="dcard"><h3>급여 계약 이력</h3><div class="scroll"><table class="flowlog" data-sort-keep>${th(['계약 기간', '급여', '계약일', '이용 합계'])}<tbody>${d.map((x) => `<tr><th scope="row" class="nw">${esc(x.from)} ~ ${esc(x.to || '')}</th><td class="nw">${esc(svcLabel(x.svc))}</td><td class="nw">${esc(x.sign || '–')}</td><td class="nw r">${used(x)}</td></tr>`).join('')}</tbody></table></div></section>` : ''}
      ${p.length ? `<section class="dcard"><h3>공단에 통보한 급여제공계획</h3><div class="scroll"><table class="flowlog" data-sort-keep>${th(['작성일', '급여', '적용 기간', '통보일', '동의'])}<tbody>${p.map((x) => `<tr><th scope="row" class="nw">${esc(x.at)}</th><td class="nw">${esc(svcLabel(x.svc))}</td><td class="nw">${esc(x.from || '?')} ~ ${esc(x.to || '')}</td><td class="nw">${esc(x.sent || '–')}</td><td>${x.yes ? `${esc(x.on || '동의')}${x.how ? ` <span class="hint">${esc(x.how)}${x.rel ? `, ${esc(x.rel)}` : ''}</span>` : ''}` : '<span class="neg">동의 없음</span>'}</td></tr>`).join('')}</tbody></table></div></section>` : ''}`;
  }
  /* 이력 한 줄 넣기·고치기 */
  function openTerm(c, k, i, back) {
    const was = T.nowOf(T.list(c, k), today()), t = i >= 0 ? T.list(c, k)[i] : {}, dlg = document.getElementById('dlg'); if (!t) return; if (dlg.open) dlg.close(); dlg.classList.remove('big');
    const at = (n, l, v) => `<label class="f">${l}<input type="date" name="${n}" value="${esc(v || '')}" max="2099-12-31"></label>`;
    dlg.innerHTML = `<form method="dialog" class="win" novalidate><div class="body"><h2 id="dlg-title">${esc(c.name || '수급자')} · ${k === 'copay' ? '본인부담률 변경' : '인정등급 변경·갱신'}${i < 0 ? ' 등록' : ' 이력'}</h2>${i < 0 && was ? `<p class="tm-now"><span>지금</span> <b>${k === 'copay' ? `${kindText(was.kind)} ${esc(was.note || (COPAY[was.kind] || {}).label || '')}` : gradeText(was.grade)}</b> <span>${esc(was.from || '처음')}부터${k === 'grade' && was.to ? ` ${esc(was.to)}까지` : ''}</span></p>` : ''}
      <div class="grid">${k === 'copay' ? `${at('from', '적용 시작일', t.from)}<label class="f">부담률${select([['', '고르세요']].concat(['general', 'cut40', 'cut60', 'none'].filter((x) => COPAY[x]).map((x) => [x, COPAY[x].label])), t.kind || '', { name: 'kind' })}</label><label class="f">자격 구분<input type="text" name="note" value="${esc(t.note || '')}" placeholder="예: 의료급여"></label>`
      : `${at('from', '유효기간 시작', t.from)}${at('to', '유효기간 끝', t.full || t.to)}<label class="f">등급${select(gradeList, t.grade || '', { name: 'grade' })}</label>${LTC.ui.certNo({ no: t.no || c.no, issueNo: t.seq, seqNo: snOf(c, t) }, { cls: 'full' })}`}</div>
      <p class="hint" style="margin-top:12px">${k === 'copay' ? '끝난 날은 다음에 바뀐 날의 전날로 저절로 정해집니다. 바뀐 날부터 본인부담금이 새 부담률로 계산됩니다.' : '갱신한 인정서는 미리 등록해 두세요. 시작하는 날부터 저절로 새 등급과 유효기간으로 바뀝니다.'}</p>
      <section class="tm-list"><h3>${termTitle(k)}${i >= 0 ? ` <button type="button" class="btn small" data-term="${k}|-1">새로 등록</button>` : ''}</h3>${termTable(c, k, i)}</section></div>
      <div class="foot">${i >= 0 ? `<button type="button" class="btn danger" data-tdel="${k}|${i}">삭제</button>` : ''}<button type="submit" class="btn main">저장</button><button type="button" class="btn" id="tm-x">닫기</button></div></form>`;
    const form = dlg.querySelector('form'), v = (n) => form.elements.namedItem(n).value.trim(), I = LTC.clientImport; form.querySelector('#tm-x').onclick = () => dlg.close();
    form.addEventListener('submit', (e) => { e.preventDefault(); const need = k === 'copay' ? (!v('kind') && '부담률') : (!v('grade') && '등급'); if (!v('from') && !(i >= 0 && !t.from)) { toast('시작하는 날을 넣어 주세요.'); return; } if (need) { toast(`${need}을 골라 주세요.`); return; }
      if (k === 'grade' && v('no') && !I.noOf(v('no'))) { toast('인정번호는 L과 숫자 10자리로 넣어 주세요.'); return; } if (k === 'grade' && ['issueNo', 'seqNo'].some((n) => v(n) && !I.three(v(n)))) { toast('발행번호와 시퀀스 번호는 숫자 세 자리로 넣어 주세요.'); return; }
      if (k === 'grade' && v('to') && v('to') < v('from')) { toast('유효기간의 끝이 시작보다 빠릅니다.'); return; } if (T.list(c, k).some((x, j) => j !== i && x.from === v('from'))) { toast('같은 날 시작하는 이력이 이미 있습니다. 그 줄의 ‘수정’을 눌러 고쳐 주세요.'); return; }
      const next = k === 'copay' ? { from: v('from'), to: '', kind: v('kind'), note: v('note') } : { from: v('from'), to: v('to'), grade: v('grade'), no: I.noOf(v('no')), seq: I.three(v('issueNo')), sn: I.three(v('seqNo')) }; T.edit(c, k, i, Object.assign(next, { src: '직접 등록' }), today()); store.save(); dlg.close(); render(); toast('이력을 저장했습니다.'); });
    if (back) form.dataset.noread = '1'; dlg.showModal();
  }
  /* 성별, 생신, 담당 사회복지사, 청구서 받는 곳처럼 있을 때만 한 줄로 보이는 것 */
  const keeperText = (c) => (c.keeper && (store.data.staff.find((s) => s.id === c.keeper) || {}).name) || c.keeperName || '';
  const moreText = (c) => [[c.bday && '생신', c.bday && `${c.bday.slice(5).replace('-', '월 ')}일${c.lunar ? ` (${c.lunar})` : ''}`], [keeperText(c) && '담당 사회복지사', keeperText(c)], [c.billWay && '청구서', c.billWay], [c.billTo && c.billTo !== c.addr && '청구지', `${c.billZip ? `(${c.billZip}) ` : ''}${c.billTo}`], [c.guardianTel2 && '보호자 전화', c.guardianTel2], [c.guardianMail && '이메일', c.guardianMail], [c.guardianMemo && '보호자 메모', c.guardianMemo]].filter((x) => x[0]).map(([k, v]) => `<span class="pv-more"><span class="hint">${k}</span> ${esc(v)}</span>`).join(' ');
  const MOREF = ['sex', 'bday', 'lunar', 'keeper', 'sick', 'billWay', 'billZip', 'billTo', 'guardianTel2', 'guardianMail', 'guardianMemo'];
  function detail(c, m, t) {
    const st = withRecs(c, F.states(c, t)), info = svcOfClient(c), fam = famOf(c, info), fw = famWarn(c, info), w = work[c.id], flow = c.flow || {};
    const kv = (k, v, cls) => `<div${cls ? ` class="${cls}"` : ''}><dt>${k}</dt><dd>${v || '–'}</dd></div>`, chg = (k) => ` <button type="button" class="btn small no-print" data-term="${k}|-1">변경</button>`, need = (s) => `<span class="neg">${s}</span>`;
    const first = w.all[0], age = ageOf(c.birth, t), cert = c.certFrom || c.certTo ? `<span class="hint">(${esc(c.certFrom || '?')} ~ ${esc(c.certTo || '?')})</span>` : '';
    const out = F.ended(c) ? ['해지일', flow.end.date] : flow.hold ? ['보류일', flow.hold.date] : null;   // 급여 시작일 바로 밑에 나온다
    const body = tab === 'start' ? stageCard('상담·계약', st, ['consult', 'contract', 'renew']) + LTC.docsUI.card(c, 'client') + LTC.notesUI.card(c, 'client', ['guide'])
      : tab === 'assess' ? LTC.notesUI.card(c, 'client', ['assess'])
      : tab === 'staff' ? LTC.planUI.card(c, m.ym) + routineCard(c, m) + `<section class="dcard"><h3>담당 요양보호사</h3>${info ? `<table class="flowlog" data-sort-keep><thead><tr><th scope="col">급여</th><th scope="col">요양보호사</th></tr></thead><tbody>${info.items.map((g) => `<tr><th scope="row">${esc(svcLabel(g.service))}</th><td>${g.staffIds.map((id) => esc(nameOfStaff(id))).join(', ')}</td></tr>`).join('')}</tbody></table>` : ''}<p class="hint">담당은 올린 청구내역에서 저절로 채워집니다.</p></section>` + LTC.notesUI.card(c, 'client', ['assign'])
      : tab === 'record' ? schedCard(c, m, t) + LTC.notesUI.card(c, 'client', ['duty'])
      : tab === 'case' ? LTC.notesUI.card(c, 'client', ['consult']) + meetCard(c)
      : tab === 'pay' ? payCard(c, m) + LTC.notesUI.card(c, 'client', ['notice']) + LTC.notesUI.card(c, 'client', ['due'])
      : tab === 'end' ? endCard(c) : baseCards(c, m, st);
    return `<section class="pv-id" aria-label="${esc(c.name || '')} 기본정보"><div class="pv-who st">${LTC.signsUI ? LTC.signsUI.clientTop(c) : ''}<div class="nm"><h2>${esc(c.name || '이름 없는 수급자')}</h2><p>${esc(c.grade ? labelOf(gradeList, c.grade) : '') || '등급 없음'} ${COPAY[c.copay] ? `<span title="본인부담률">${COPAY[c.copay].home}%</span>` : '부담률 없음'}</p></div><dl class="dt"><div><dt>입소일</dt><dd>${esc((flow.service || {}).date || (flow.contract || {}).date || '-')}</dd></div><div><dt>퇴소일</dt><dd>${esc((flow.end || {}).date || '-')}</dd></div></dl>${LTC.signsUI ? LTC.signsUI.clientEnd(c) : ''}</div>
        <header class="pv-bar">
        <ol class="pv-steps" aria-label="진행 상태">${(w.stage === '보류' ? STEPS.slice(0, 3).concat('보류', STEPS[3]) : STEPS).map((x) => (x === '종결' && w.stage === '종결 중' ? w.stage : x)).map((s) => `<li${s === w.stage ? ' class="on" aria-current="step"' : ''}>${s}</li>`).join('')}</ol>
        ${first ? `<button type="button" class="pv-chip ${first.u} no-print" data-todo="0">${B.tagOf(first, t)} · ${esc(first.text)}</button>` : ''}
        <div class="actions no-print"><button type="button" class="btn small" data-ctab="info">기본정보 고치기</button><button type="button" class="btn small" data-sheet="${c.id}">인쇄</button>${LTC.ui.tut()}${F.ended(c) ? `<button type="button" class="btn small" data-reopen="${c.id}">다시 이용 시작</button>` : '<button type="button" class="btn small" data-stage="state">상태변동</button>'}</div></header>
      <dl class="pinfo pv-info">${kv('생년월일', c.birth ? `${esc(c.birth)}${age !== '' ? ` (${[`${age}세`, c.sex].filter(Boolean).map(esc).join(', ')})` : c.sex ? ` (${esc(c.sex)})` : ''}` : esc(c.sex || ''))}${kv('인정등급', `${esc(c.grade ? labelOf(gradeList, c.grade) : '') || need('넣어 주세요')} ${cert}${chg('grade')}`, 'w2')}
        ${kv('인정번호', esc(c.no || (c.tail ? `끝 ${c.tail}` : '')))}${kv('본인부담', `${COPAY[c.copay] ? kindText(c.copay) + esc(COPAY[c.copay].label) : need('넣어 주세요')}${chg('copay')}`)}${kv('급여 시작일', esc((flow.service || {}).date || (flow.contract || {}).date || ''))}
        ${kv('연락처', esc(c.tel || ''))}${kv('보호자', c.guardian || c.guardianTel ? [esc(c.guardian || ''), c.guardianRel ? `(${esc(c.guardianRel)})` : '', c.guardianTel ? `<span class="nw">${esc(c.guardianTel)}</span>` : '', c.guardianBy ? '<span class="hint">가족요양 요양보호사</span>' : ''].filter(Boolean).join(' ') + (c.contacts || []).map((x) => `<br>${esc([x.name, x.rel && `(${x.rel})`, x.tel].filter(Boolean).join(' '))}`).join('') : '', out ? '' : 'w2')}${out ? kv(out[0], esc(out[1]), 'out') : ''}
        ${kv('급여 종류', svcText(c, info).map(esc).join(', ') || '<span class="hint">청구내역을 올리면 채워집니다</span>')}${kv('요양보호사', `${staffText(info) || '–'}${fam && fam.rel ? ` · ${esc(fam.rel)}` : ''}${fw ? ` <button type="button" class="link err" data-ctab="info">${esc(fw)}</button>` : ''}`, 'w2')}
        ${kv('주소', esc(c.addr || ''), 'wide')}${c.sick ? kv('주요 질환', esc(c.sick), 'wide') : ''}${moreText(c) ? kv('그 밖의 정보', moreText(c), 'wide') : ''}${c.memo ? kv('메모', esc(c.memo), 'wide') : ''}${LTC.ui.goList('서비스', [['schedule?v=client', '이달 일정'], ['board?g=c-visit', '급여제공기록'], ['weekly', '상태변화기록'], ['board?g=c-duty', '업무수행일지'], ['board?g=c-consult', '방문상담'], ['schedule?v=give', '기록지 드리기']], c.id)}</dl></section>
      <nav class="wtabs no-print" aria-label="업무">${TABS.map(([k, label, hue]) => { const l = (w.by[k] || { list: [] }).list; return `<button type="button" class="wtab${hue ? ` d-${hue}` : ''}" data-ctab="${k}" aria-pressed="${tab === k}">${label}${l.length ? `<span class="tcnt ${l[0].u}">${l.length}</span>` : ''}</button>`; }).join('')}</nav>
      <div class="pv-body">${todoLine(tab === 'base' ? w.all : w.by[tab].list, w.all, tab === 'base' ? 4 : 8)}${body}</div>${sheet(c, t)}`;
  }
  /* 초기상담에서 넘어온 새 수급자: 상담 내용이 채워진 기본정보 창을 연다. 저장해야 등록되고, 그냥 닫으면 초기상담으로 돌아간다 */
  function fromIntake(id) {
    const r = (store.data.intakes || []).find((x) => x.id === id), was = r && r.clientId && store.data.clients.find((c) => c.id === r.clientId); filt = 'all'; svcF = ''; tab = 'base';
    if (was) sel = was.id; else if (r) { const c = F.fromIntake(r, store.id(), store.data.staff); store.data.clients.unshift(c); sel = c.id; fresh = c.id; draft = { c, from: r.id }; }
    if (r) { view = 'list'; LTC.ui.renderNow(); openInfo(); } history.replaceState(null, '', location.pathname);
  }
  /* 기본정보 고치기 창 */
  function openInfo() {
    const c = store.data.clients.find((x) => x.id === sel), dlg = document.getElementById('dlg'); if (!c) return;
    const info = svcOfClient(c), fam = famOf(c, info), fw = famWarn(c, info);
    const text = (name, label, type, hint) => `<label class="f">${label}<input type="${type || 'text'}" name="${name}" value="${esc(c[name] || '')}"${type === 'date' ? ' max="2099-12-31"' : ''}>${hint ? `<span class="hint">${hint}</span>` : ''}</label>`;
    const moreRow = (x) => `<div class="cl-ct"><input type="text" name="ctn" maxlength="80" aria-label="이름" placeholder="이름" value="${esc(x.name || '')}">${select([['', '관계']].concat(F.GUARD_REL.map((r) => [r, r]), x.rel && !F.GUARD_REL.includes(x.rel) ? [[x.rel, x.rel]] : []), x.rel || '', { name: 'ctr', 'aria-label': '관계' })}<input type="tel" name="ctt" aria-label="연락처" placeholder="000-0000-0000" value="${esc(x.tel || '')}"><label class="ck"><input type="checkbox" name="ctc"${x.call ? ' checked' : ''}> 연락할 분</label><button type="button" class="btn small" data-ctdel>빼기</button></div>`;
    dlg.classList.remove('big');
    dlg.innerHTML = `<form id="cinfo" class="win" novalidate><div class="body"><h2 id="dlg-title">${esc(c.name || '새 수급자')} 기본정보</h2>
          <h3>수급자</h3><div class="grid g3"><label class="f">수급자명<input type="text" name="name" value="${esc(c.name)}"></label>${text('birth', '생년월일', 'date')}<label class="f">성별${select([['', '고르기'], ['여', '여'], ['남', '남']], c.sex || '', { name: 'sex' })}</label>
            ${noBoxes(c, 'two')}${text('tel', '연락처', 'tel')}
            <div class="f"><span>생신</span><div class="cl-bd"><input type="date" name="bday" value="${esc(c.bday || '')}" max="2099-12-31" aria-label="생신일">${select([['', '음·양력'], ['양력', '양력'], ['음력', '음력']], c.lunar || '', { name: 'lunar', 'aria-label': '음력·양력' })}</div></div><label class="f two">주요 질환<input type="text" name="sick" value="${esc(c.sick || '')}"></label>
            <label class="f full">주소<input type="text" name="addr" value="${esc(c.addr || '')}"></label></div>
          <h3>인정·본인부담</h3><div class="grid g3"><label class="f">등급${select(gradeList, c.grade, { name: 'grade', class: c.grade ? null : 'need' })}</label>${text('certFrom', '유효기간 시작', 'date')}${text('certTo', '유효기간 끝', 'date')}
            <label class="f">본인부담${select(copayList, c.copay, { name: 'copay', class: c.copay ? null : 'need' })}</label><label class="f" title="바뀐 등급·본인부담이 적용되는 날">변경 적용일<input type="date" name="termAt" value="${today()}" max="2099-12-31"></label>
            <label class="f">사회복지사${select([['', c.keeperName && !c.keeper ? `${c.keeperName} (직원 명단에 없음)` : '고르기']].concat(store.data.staff.filter((s) => s.id === c.keeper || (!s.leave && ['social', 'director'].includes(s.job))).map((s) => [s.id, s.name])), c.keeper || '', { name: 'keeper' })}</label></div>
          <h3>보호자${c.guardianBy ? ' <small class="hint">가족요양 요양보호사로 넣었습니다</small>' : ''}</h3><div class="grid g3">${text('guardian', '이름')}<label class="f">관계${select([['', '고르기']].concat(F.GUARD_REL.map((r) => [r, r]), c.guardianRel && !F.GUARD_REL.includes(c.guardianRel) ? [[c.guardianRel, `${c.guardianRel} (적어 둔 글자)`]] : []), c.guardianRel || '', { name: 'guardianRel' })}</label>${text('guardianTel', '연락처', 'tel')}
            ${text('guardianTel2', '다른 전화', 'tel')}${text('guardianMail', '이메일')}<div class="f"><span>방문 약속</span><span class="chips"><label class="ck"><input type="checkbox" name="guardianCall"${c.guardianCall ? ' checked' : ''}> 보호자</label><label class="ck"><input type="checkbox" name="telCall"${c.telCall ? ' checked' : ''}> 수급자 본인</label></span></div>
            <label class="f full">보호자 메모<input type="text" name="guardianMemo" value="${esc(c.guardianMemo || '')}"></label></div>
            <div id="ct-rows">${(c.contacts || []).map(moreRow).join('')}</div><button type="button" class="btn small" id="ct-add">연락처 더하기</button>
          <h3>가족요양 <span class="hint">가족인 요양보호사가 돌보는 경우</span></h3>
            <div class="grid"><label class="f">구분${select([['', fam && fam.claim ? `청구자료대로 (${fam.claim}분)` : '가족요양 아님'], ['60', '60분 (월 20일까지)'], ['90', '90분 (월 20일 넘게 산정 가능)']], (c.fam || {}).type || '', { name: 'famType' })}</label>
            <label class="f">수급자와 관계${select([['', '고르기']].concat(F.FAM_REL.map((r) => [r, r])), (c.fam || {}).rel || '', { name: 'famRel' })}</label>
            <div class="f full" data-fam90="${esc((fam && fam.claim) || '')}"${((c.fam || {}).type || (fam && fam.claim)) === '90' ? '' : ' hidden'}><span>90분 사유</span><span class="cl-two" title="고시 제23조제6항">${F.FAM_WHY.map(([k, l]) => `<label class="ck"><input type="checkbox" name="famWhy" value="${k}"${((c.fam || {}).why || []).includes(k) ? ' checked' : ''}> ${esc(l)}</label>`).join('')}${(c.fam || {}).whyBy && (c.fam.why || []).includes('behavior') ? '<small class="hint">한꺼번에 체크한 사유입니다. 인정조사표의 행동변화영역과 맞는지 확인하고 저장하세요.</small>' : ''}</span></div>
            <div class="f full"><span>공통 확인</span><span class="cl-two" title="고시 제23조제2항·제3항">${F.FAM_CHECK.map(([k, l]) => `<div><label class="ck"><input type="checkbox" name="famCheck" value="${k}"${((c.fam || {}).check || []).includes(k) ? ' checked' : ''}> ${esc(l)}</label><label class="cl-day">${k === 'told' ? '통보한 날' : '확인한 날'} <input type="date" name="famAt-${k}" value="${esc((((c.fam || {}).at || {})[k]) || '')}" max="2099-12-31"></label></div>`).join('')}</span></div></div>
            ${fw ? `<p class="hint err">${esc(fw)}</p>` : ''}
          <h3>청구서와 메모</h3><div class="grid"><label class="f">받는 방법<input type="text" name="billWay" value="${esc(c.billWay || '')}"></label>${text('billZip', '우편번호')}<label class="f full">받는 주소<input type="text" name="billTo" value="${esc(c.billTo || '')}"></label><label class="f full">메모<textarea name="memo" rows="2">${esc(c.memo || '')}</textarea></label></div>
          <p class="hint">주민등록번호는 넣지 마세요. 이 프로그램은 주민등록번호를 저장하지 않습니다.</p></div>
        <div class="foot">${fresh === c.id ? '' : `<button type="button" class="btn danger" data-del="${c.id}">수급자 삭제</button>`}<button type="submit" class="btn main">저장</button><button type="button" class="btn" id="ci-close">닫기</button></div></form>`;
    { const box = dlg.querySelector('#ct-rows'), add = dlg.querySelector('#ct-add'), full = () => { add.disabled = box.children.length >= 4; }; full();
      add.addEventListener('click', () => { box.insertAdjacentHTML('beforeend', moreRow({})); full(); box.lastElementChild.querySelector('input').focus(); }); box.addEventListener('click', (e) => { const b = e.target.closest('[data-ctdel]'); if (b) { b.parentElement.remove(); full(); } }); }
    dlg.querySelector('#ci-close').addEventListener('click', () => dlg.close());
    dlg.addEventListener('close', () => { if (fresh !== c.id) return; const from = draft && draft.from; fresh = ''; draft = null; if (c.name && !from) return; store.data.clients = store.data.clients.filter((x) => x.id !== c.id); sel = ''; if (from) { LTC.ui.goTo(LTC.ui.link('intake')); return; } render(); }, { once: true }); // 이름도 넣지 않고 닫으면 방금 더한 빈 줄을 뺀다
    dlg.showModal();
  }


  // 명단을 서비스 종류로 골라 보기 (아무것도 안 고르면 전체)
  const SVCF = [['', '급여 전체'], ['care', '요양'], ['family', '요양(가족)'], ['bath', '목욕']];
  let svcF = '';
  /* 명단의 서비스 표시: 방문요양 요, 가족요양 가, 방문목욕 목, 방문간호 간, 복지용구 용. 여러 가지를 쓰면 모두 보인다 */
  const MARK = [['care', '요', '방문요양'], ['family', '가', '가족요양'], ['bath', '목', '방문목욕'], ['nurse', '간', '방문간호'], ['equip', '용', '복지용구']];
  const kindsOf = (c) => { const i = svcOfClient(c), on = new Set((i ? i.items : []).map((g) => (g.service === 'cognitive' ? 'care' : g.service))); if ((c.fam || {}).type) on.add('family'); return MARK.filter(([k]) => on.has(k)); };
  const ord = { k: 'name', d: 1 }; // 명단 차례: 맨 윗줄을 누르면 바뀐다
  LTC.ui.onSort('pv-lh', ord);
  function listView(m, list) {
    const t = today(), opts = { today: t, copay };
    work = {}; list.forEach((c) => { work[c.id] = B.workOf(c, store.data, opts); });
    const FILT = [['on', '이용·준비 중', (c) => work[c.id].stage !== '종결'], ['todo', '할 일 있음', (c) => work[c.id].all.length > 0], ['초기상담', '초기상담'], ['시작 준비', '시작 준비'], ['이용 중', '이용 중'], ['보류', '보류'], ['종결 중', '종결 중'], ['end', '종결', (c) => work[c.id].stage === '종결'], ['all', '전체', () => true]].map(([k, l, fn]) => [k, l, fn || ((c) => work[c.id].stage === k)]);
    const n = {}; FILT.forEach(([k, , fn]) => { n[k] = list.filter(fn).length; });
    if (filt !== 'all' && !n[filt]) filt = n.on ? 'on' : 'all';
    const svcHit = (c) => { const i = svcF ? svcOfClient(c) : null; return !svcF || (i ? i.items : []).some((g) => g.service === svcF) || (svcF === 'family' && !!(c.fam || {}).type); };
    const shown = list.filter(svcHit).filter(FILT.find(([k]) => k === filt)[2]).sort((a, b) => a.name.localeCompare(b.name, 'ko')), keyBy = {};
    if (ord.k !== 'name') shown.forEach((c) => { const s = kindsOf(c).map(([k]) => MARK.findIndex((x) => x[0] === k)); keyBy[c.id] = ord.k === 'rate' ? (COPAY[c.copay] ? String(COPAY[c.copay].home).padStart(2, '0') : '힣') : ord.k === 'grade' ? String(labelOf(gradeList, c.grade)).replace('등급 확인 필요', '') || '힣' : ord.k === 'svc' ? s.join('') || '9' : String(['초기상담', '시작 준비', '이용 중', '보류', '종결 중', '종결'].indexOf(work[c.id].stage)); });
    const gone = (c) => (work[c.id].stage === '종결' ? 1 : 0); // 종결한 분은 늘 뒤에
    shown.sort((a, b) => (a.name ? 1 : 0) - (b.name ? 1 : 0) || gone(a) - gone(b) || ord.d * (ord.k === 'name' ? a.name.localeCompare(b.name, 'ko') : keyBy[a.id].localeCompare(keyBy[b.id], 'ko', { numeric: false })));
    if (!shown.some((c) => c.id === sel)) sel = shown.length ? shown[0].id : '';
    const cur = shown.find((c) => c.id === sel);
    return `<div class="cl2 pv" data-list style="${LTC.ui.listWidth([Math.min(5, LTC.ui.longest(shown.map((c) => c.name || '이름 없음'), 3)) * 14 + 8, 46, 58, shown.reduce((a, c) => Math.max(a, kindsOf(c).length * 27 + 2), 58), shown.some((c) => work[c.id].stage.length > 4) ? 62 : shown.some((c) => work[c.id].stage.length > 3) ? 56 : 50], picking ? 28 : 0)}"><section class="cl-list${picking ? ' picking' : ''}" aria-label="수급자 명단">
        <div class="cl-tools"><div class="pv-two">${select(FILT.map(([k, l]) => [k, `${l} (${n[k]})`]), filt, { name: 'cfilt', 'aria-label': '상태로 골라 보기' })}${select(SVCF, svcF, { name: 'svcf', 'aria-label': '급여로 골라 보기' })}</div>${finder('clients', '이름 찾기')}
          ${picking ? `<div class="cl-bulk"><label>${LTC.ui.pickAll('clients', shown.map((c) => c.id))} 모두</label>${LTC.ui.pickDel('clients', '명')}</div>` : ''}</div>
        ${LTC.ui.sortHead('pv-lh', [['name', '이름'], ['grade', '등급'], ['rate', '부담률'], ['svc', '서비스'], ['stage', '상태']], ord)}
        <ul>${shown.map((c) => { const w = work[c.id]; return `<li data-name="${esc(c.name)}"${c.id === sel ? ' class="on"' : ''}>${picking ? LTC.ui.pickBox('clients', c.id, c.name) : ''}<button type="button" class="cl-row pv-row" data-sel="${c.id}"${c.id === sel ? ' aria-current="true"' : ''}><span class="nm">${esc(c.name || '이름 없음')}</span><span class="gr">${esc(String(labelOf(gradeList, c.grade)).replace('등급 확인 필요', '–').replace('등급', '')) || '–'}</span><span class="gr"${COPAY[c.copay] ? ` title="${esc(COPAY[c.copay].label)}">${COPAY[c.copay].home}%` : '>–'}</span><span class="sv">${kindsOf(c).map(([k, t, l]) => `<i class="sv-${k}" title="${l}" role="img" aria-label="${l}">${t}</i>`).join('') || '–'}</span><span class="sg${w.stage === '이용 중' ? '' : ' hi'}">${w.stage}</span></button></li>`; }).join('')}</ul>
        <div class="pv-foot no-print"><b>${shown.length}명</b><button type="button" class="btn small" id="pv-pick" aria-pressed="${picking}">${picking ? '고르기 끝' : '여러 명 삭제'}</button><button type="button" class="btn main small" id="add">수급자 추가</button><span class="more">${LTC.up.btn('clients')}</span></div></section>
      <section class="cl-detail" aria-label="수급자 상세">${cur ? detail(cur, m, t) : empty('왼쪽 명단에서 수급자를 고르세요.')}</section></div>`;
  }

  /* 다시 이용 시작(재입소): 종결한 수급자를 새 계약일로 다시 이용 중으로 만든다 */
  function openReopen(cid) {
    const c = store.data.clients.find((x) => x.id === cid), dlg = document.getElementById('dlg');
    if (!c || !F.ended(c)) return;
    const end = c.flow.end.date;
    dlg.classList.remove('big');
    dlg.innerHTML = `<form method="dialog" class="win" novalidate><div class="body"><h2 id="dlg-title">${esc(c.name || '수급자')} · 다시 이용 시작</h2>
      <label class="f">새 계약일<input type="date" name="date" value="${today()}" max="2099-12-31" required></label>
      <ul class="plain" style="margin-top:14px"><li>지난 이용 기간(${esc(end)} 종결)은 ‘이전 이용’으로 남고, 그때의 실적과 서류는 그대로입니다.</li><li>상담부터 급여제공계획까지 단계를 새 계약일부터 다시 챙깁니다.</li><li>등급과 인정 유효기간이 바뀌었으면 ‘기본정보 고치기’에서 고치세요.</li></ul></div>
      <div class="foot"><button type="submit" class="btn main">다시 이용 시작</button><button type="button" class="btn" id="r-cancel">닫기</button></div></form>`;
    const form = dlg.querySelector('form');
    form.querySelector('#r-cancel').addEventListener('click', () => dlg.close());
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const date = form.elements.namedItem('date').value;
      if (!date) { toast('새 계약일을 넣어 주세요.'); return; }
      if (date <= end) { toast('새 계약일은 종결한 날보다 뒤여야 합니다.'); return; }
      store.data.clients = store.data.clients.map((x) => (x === c ? F.reopen(c, date) : x));
      store.save(); dlg.close(); render(); toast('다시 이용 중으로 바꿨습니다.');
    });
    dlg.showModal();
  }

  /* 단계 하나를 한 날과 메모를 적는다 */
  function openStage(cid, sid) {
    const c = store.data.clients.find((x) => x.id === cid), s = F.STAGES.find((x) => x.id === sid);
    if (!c || !s) return;
    const rec = (c.flow || {})[sid] || {}, dlg = document.getElementById('dlg');
    dlg.classList.remove('big');
    dlg.innerHTML = `<form method="dialog" class="win" novalidate><div class="body"><h2 id="dlg-title">${esc(c.name || '수급자')} · ${s.label}</h2>
      <p class="hint">${s.hint}을 적습니다.${sid === 'renew' ? ' 새 인정 유효기간은 ‘기본정보 고치기’에서 고치세요.' : ''}${sid === 'end' ? ' 종결한 수급자는 명단의 ‘종결’로 옮겨지고, 지난 실적은 그대로 남습니다.' : ''}</p>
      <label class="f">한 날<input type="date" name="date" value="${esc(rec.date || '')}" max="2099-12-31"></label>
      <label class="f" style="margin-top:14px">메모<textarea name="memo" rows="3">${esc(rec.memo || '')}</textarea></label></div>
      <div class="foot">${rec.date ? '<button type="button" class="btn danger" id="s-clear">기록 지우기</button>' : ''}<button type="submit" class="btn main">저장</button><button type="button" class="btn" id="s-cancel">닫기</button></div></form>`;
    const form = dlg.querySelector('form');
    form.addEventListener('click', async (e) => {
      if (e.target.id === 's-cancel') dlg.close();
      if (e.target.id === 's-clear') { const b4 = (c.flow || {})[sid] || {}; if (!(await LTC.links.ask({ title: `${b4.date || ''} 단계 날짜를 지울까요?`, sections: LTC.links.any(store.data, []) }))) return; const flow = Object.assign({}, c.flow); delete flow[sid]; c.flow = flow; store.save(); dlg.close(); render(); toast('기록을 지웠습니다.'); }
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const date = form.elements.namedItem('date').value;
      if (!date) { toast('한 날을 넣어 주세요.'); return; }
      c.flow = Object.assign({}, c.flow, { [sid]: { date, memo: form.elements.namedItem('memo').value.trim() } });
      store.save(); dlg.close(); render(); toast('저장했습니다.');
    });
    dlg.showModal();
  }

  app.addEventListener('click', async (e) => {
    const o = e.target.closest('[data-term]'), b = e.target.closest('[data-tdel]'), c = store.data.clients.find((x) => x.id === sel); if (!c || !(o || b)) return;
    const inWin = !!e.target.closest('dialog'), [k, i0] = (o ? o.dataset.term : b.dataset.tdel).split('|'), i = Number(i0); if (o) { openTerm(c, k, i); return; } const t = T.list(c, k)[i]; if (!t) return;
    if (!(await LTC.links.ask({ verb: '삭제', title: `${t.from || '처음'}부터의 ${k === 'copay' ? '본인부담률' : '인정등급'} 이력을 삭제할까요?`, sections: LTC.links.months(store.data, c.id, t.from, '남은 이력으로 다시 계산하는 달') }))) return;
    const j = T.list(c, k).findIndex((x) => x.from === t.from); if (j < 0) return; T.edit(c, k, j, null, today()); store.save(); LTC.ui.renderNow(); toast('이력을 삭제했습니다.'); if (inWin) openTerm(c, k, -1, true); // 창 안의 표에서 지웠으면 그 창으로 돌아간다
  });
  app.addEventListener('submit', (e) => {
    if (e.target.id !== 'cinfo') return;
    e.preventDefault();
    const mine = draft && draft.c.id === sel ? draft : null, c = store.data.clients.find((x) => x.id === sel) || (mine && mine.c), v = (k) => e.target.elements.namedItem(k).value.trim();
    if (!c) return;
    if (!v('name')) { toast('수급자명을 넣어 주세요.'); return; }
    if (v('certFrom') && v('certTo') && v('certFrom') > v('certTo')) { toast('인정 유효기간의 끝이 시작보다 빠릅니다.'); return; }
    if (!setNo(c, v('no'), e.target)) return;
    F.track(c, { certTo: v('certTo') }, today()); const cert0 = [c.certFrom || '', c.certTo || ''];
    const logged = ['grade', 'copay'].filter((k) => c[k] && v(k) && c[k] !== v(k));
    if (logged.length && !v('termAt')) { toast('변경 적용일을 넣어 주세요.'); return; }
    logged.forEach((k) => F.logTerms(c, k, [{ at: v('termAt'), to: v(k) }], today(), '직접 고침'));
    ['name', 'grade', 'copay'].filter((k) => !logged.includes(k)).concat([ 'birth', 'tel', 'addr', 'certFrom', 'certTo', 'guardian', 'guardianRel', 'guardianTel', 'memo']).forEach((k) => { if (logged.includes('grade') && /^cert/.test(k) && v('certFrom') === cert0[0] && v('certTo') === cert0[1]) return; c[k] = /[tT]el$/.test(k) ? LTC.phone(v(k)) : v(k); }); T.touch(c, '직접 고침', today());
    MOREF.forEach((k) => { const x = /[tT]el2$/.test(k) ? LTC.phone(v(k)) : v(k); if (x || c[k]) c[k] = x; });
    c.contacts = Array.from(e.target.querySelectorAll('.cl-ct')).map((d) => { const q = (n) => d.querySelector(`[name=${n}]`); return { name: q('ctn').value.trim(), rel: q('ctr').value, tel: LTC.phone(q('ctt').value.trim()), call: q('ctc').checked }; }).filter((x) => x.name || x.tel); ['telCall', 'guardianCall'].forEach((k) => { c[k] = e.target.elements.namedItem(k).checked; });
    { const all = (n) => Array.from(e.target.querySelectorAll(`[name=${n}]:checked`)).map((x) => x.value), fam = { type: v('famType'), rel: v('famRel'), why: all('famWhy'), check: all('famCheck'), at: {} }; F.FAM_CHECK.forEach(([k]) => { if (fam.check.includes(k) && v(`famAt-${k}`)) fam.at[k] = v(`famAt-${k}`); });
      fam.relFrom = (c.fam || {}).relFrom || '';
      if (F.FAM_REL.includes(c.guardianRel) && (fam.relFrom !== c.guardianRel || !fam.rel)) { fam.rel = c.guardianRel; fam.relFrom = c.guardianRel; } // 보호자 관계를 넣거나 바꾸면 요양보호사와의 관계도 따라간다
      fam.seeded = true; c.fam = fam; }
    { const by = store.data.staff.find((s) => s.id === c.guardianBy); if (c.guardianBy && (!by || by.name !== c.guardian)) delete c.guardianBy; F.guardFill(store.data); } // 직접 고친 보호자는 그대로 두고, 비우면 가족요양 요양보호사를 넣는다
    if (mine && !store.data.clients.includes(c)) store.data.clients.unshift(c);   // 쓰는 사이 서버 자료로 바뀌어도 새 수급자를 잃지 않는다
    const talk = mine && mine.from ? (store.data.intakes || []).find((x) => x.id === mine.from) : null; if (talk) { talk.clientId = c.id; talk.state = 'in'; }
    fresh = ''; draft = null; store.save(); if (talk) LTC.ui.renderRail(); render(); toast(talk ? '수급자로 등록했습니다. 다음은 계약과 동의서입니다.' : '저장했습니다.');
  });
  app.addEventListener('click', (e) => {
    if (LTC.docsUI.click(e) || LTC.notesUI.click(e)) return;
    const b = e.target.closest('[data-sel], [data-cfilt], [data-ctab], [data-cview], [data-stage], [data-todo], [data-hold], #pv-pick');
    if (!b) return;
    if (b.dataset.todo) { doTodo((work[sel] || { all: [] }).all[Number(b.dataset.todo)]); return; }
    if (picking && b.dataset.sel && b.closest('.cl-list')) { const x = b.closest('li').querySelector('input[data-pick]'); if (x) x.click(); return; } // 고르는 중에는 줄을 누르면 체크된다
    if (b.dataset.hold !== undefined) { LTC.stateUI.edit(sel, Number(b.dataset.hold)); return; }
    if (b.id === 'pv-pick') { picking = !picking; if (!picking) LTC.ui.clearPicks('clients'); }
    else if (b.dataset.sel) sel = b.dataset.sel;
    else if (b.dataset.cfilt) filt = b.dataset.cfilt;
    else if (b.dataset.ctab === 'info') { openInfo(); return; }
    else if (b.dataset.ctab) tab = tabOf(b.dataset.ctab);
    else if (b.dataset.cview) view = b.dataset.cview;
    else if (b.dataset.stage === 'end') { const c = store.data.clients.find((x) => x.id === sel), K = LTC.notes.closing(c, LTC.notesUI.recsOf('client')); LTC.notesUI.open('client', sel, 'close', K.close ? K.close.id : ''); return; }
    else if (b.dataset.stage === 'state') { LTC.stateUI.open(sel); return; }
    else if (b.dataset.stage === 'endday') { openStage(sel, 'end'); return; }
    else { const sid = b.dataset.stage, rs = stageRecs(sel, sid);
      if (STAGE_REC[sid]) LTC.notesUI.open('client', sel, rs.length ? '' : STAGE_REC[sid][0], rs.length ? rs[0].id : ''); else if (sid === 'contract') LTC.pactUI.open(sel); else if (sid === 'renew') { const c = store.data.clients.find((x) => x.id === sel), l = T.list(c, 'grade'), i = l.indexOf(T.nowOf(l, today())); openTerm(c, 'grade', i); } else openStage(sel, sid);
      return; }
    render();
  });

  /* 이미 서비스를 시작했거나 종결한 수급자인데 상담·접수 날짜가 비어 있으면 계약 시작일(없으면 서비스 시작일)로 채운다 */
  const canFill = LTC.ui.level(0) > 1;   // 고칠 권한이 있는 계정에서만 저절로 채운다
  (function fillConsult() {
    if (!canFill) return; let n = 0;
    store.data.clients.forEach((c) => {
      const f = c.flow || {};
      if ((f.consult || {}).date || !(f.service || f.end)) return;
      const d = (f.contract || {}).date || (f.service || {}).date;
      if (!d) return;
      c.flow = Object.assign({}, f, { consult: { date: d, memo: '계약 시작일로 넣음' } }); n += 1;
    });
    if (n) store.save();
  })();
  try { if (canFill && F.famFill(store.data.clients)) store.save(); } catch (err) { /* 못 채워도 화면은 연다 */ }
  try { const n = canFill && F.scanCopay(store.data, (ym) => LTC.computeMonth(store.data, ym).bills, today(), LTC.COPAY); if (n) { store.save(); setTimeout(() => toast(`청구자료에서 본인부담 구분이 바뀐 수급자 ${n}명을 찾아 이력에 넣었습니다.`), 300); } } catch (err) { /* 훑지 못해도 화면은 연다 */ }
  start(() => {
    const m = LTC.ui.month();
    const todo = (c) => !c.grade || !c.copay;
    const list = store.data.clients.slice().sort((a, b) => todo(b) - todo(a)); // 채울 것이 있는 사람을 위로
    const left = list.filter(todo).length;
    { const ul0 = app.querySelector('.cl-list ul'), top0 = ul0 ? ul0.scrollTop : 0; if (ul0) setTimeout(() => { const ul1 = app.querySelector('.cl-list ul'); if (ul1) ul1.scrollTop = top0; }, 0); } /* 다시 그려도 명단은 보던 자리에 */
    app.innerHTML = `
      ${bar(view === 'table' ? '수급자 표로 고치기' : '수급자 관리', `<button type="button" class="btn" id="many" hidden>여러 명 추가</button>${view === 'list' && list.length ? '' : '<button type="button" class="btn main" id="add">수급자 추가</button>'}`)}${notices(m)}${list.length ? viewChips() : ''}
      ${view === 'list' && list.length ? listView(m, list) : `<div data-list><div class="head"><p class="lead">등급은 월 한도액에, 본인부담 구분은 청구액과 급여공제에 쓰입니다.${left ? ` <strong class="neg">${left}명의 등급이나 본인부담 구분이 비어 있습니다.</strong> ‘여러 명 추가’에 명단을 붙여 넣으면 한 번에 채울 수 있습니다.` : ''}</p><div class="actions">${list.length ? LTC.ui.pickDel('clients', '명') : ''}${list.length > 8 ? finder('clients') : ''}</div></div>
      ${list.length ? `<div class="scroll"><table>
        <thead><tr><th scope="col" class="w0">${LTC.ui.pickAll('clients', list.map((c) => c.id))}</th><th scope="col">이름</th><th scope="col">등급</th><th scope="col">본인부담 구분</th><th scope="col" class="r">${m.rates.year}년 월 한도액</th><th scope="col"><span class="sr">삭제</span></th></tr></thead>
        <tbody>${list.map((c) => row(c, m)).join('')}</tbody></table></div>
        <p class="hint" style="margin-top:14px">이름 대신 관리번호나 별칭을 써도 계산에는 차이가 없습니다.</p>` : empty('등록한 수급자가 없습니다. 이름이나 관리번호, 등급을 넣으세요. 엑셀 명단이 있으면 ‘여러 명 추가’로 한 번에 넣을 수 있습니다.')}</div>`}
      <dialog id="dlg" aria-labelledby="dlg-title"></dialog>`;
  });

  function openMany() {
    const rules = LTC.clientImport;
    const label = (list, v) => (list.find(([k]) => k === v) || ['', ''])[1];
    LTC.openImport(document.getElementById('dlg'), {
      title: '수급자 여러 명 추가', who: '수급자', rules,
      example: '이름\t등급\t본인부담 구분\n강보리\t3등급\t일반',
      blankName: '수급자 명단 양식.csv', filledName: '수급자 명단 (채운 양식).xlsx', filled: () => rules.filled(LTC.store.data.clients),
      defaults: (d) => `<div class="grid"><label class="f">본인부담 구분${select([['', '비워 두기']].concat(copays), d ? d.copay : '', { name: 'd-copay' })}</label></div>`,
      read: (form) => ({ copay: form ? form.elements.namedItem('d-copay').value : '' }),
      build: (info) => rules.build(Object.assign({ existing: store.data.clients }, info)),
      columns: [
        ['이름', (x) => `${esc(x.client.name)}${noText(x.client) ? `<span class="sub">${noText(x.client)}</span>` : ''}`],
        ['등급', (x) => label(GRADES.map((g) => [g.id, g.label]), x.client.grade) || '–'],
        ['본인부담 구분', (x) => label(copays, x.client.copay) || '–'],
      ],
      commit: (add, fix) => {
        fix.forEach((x) => { store.data.clients = store.data.clients.map((c) => (c.id === x.old ? rules.merge(c, x) : c)); });
        store.data.clients = store.data.clients.concat(add.map((x) => rules.create(x, store.id)));
        store.save(); render();
        return [add.length && `수급자 ${add.length}명을 추가했습니다.`, fix.length && `${fix.length}명을 고쳤습니다.`].filter(Boolean).join(' ');
      },
    });
  }

  /* 수급자 상세정보. 고친 내용은 ‘저장’을 눌러야 들어간다 */
  function openDetail(cid) {
    const c = store.data.clients.find((x) => x.id === cid), m = LTC.ui.month();
    if (!c) return;
    const visits = m.visits.filter((x) => x.v.clientId === cid), stays = m.stays.filter((x) => x.s.clientId === cid);
    const total = LTC.sum(visits, (x) => x.rev.total) + LTC.sum(stays, (x) => x.rev.total), limit = m.rates.limit[c.grade] || 0;
    const by = {};
    visits.forEach((x) => { const k = `${x.v.service}|${x.v.staffId || ''}`; const g = by[k] = by[k] || { service: x.v.service, staffId: x.v.staffId, count: 0, total: 0 }; g.count += x.rev.count; g.total += x.rev.total; });
    const nameOf = (id) => (store.data.staff.find((s) => s.id === id) || {}).name || '담당 없음';
    const used = Object.values(by);
    const dlg = document.getElementById('dlg');
    dlg.classList.add('big');
    dlg.innerHTML = `<form method="dialog" class="win" novalidate><div class="body"><h2 id="dlg-title">${esc(c.name || '이름 없는 수급자')} 수급자 상세정보</h2>
      <div class="dgrid"><section class="dcard"><h3>기본정보 · 인정 정보</h3>
        <div class="grid"><label class="f">수급자명<input type="text" name="name" value="${esc(c.name)}"></label>
          ${noBoxes(c)}
          <label class="f">장기요양등급${select(gradeList, c.grade, { name: 'grade' })}</label>
          <label class="f">본인부담 구분${select(copayList, c.copay, { name: 'copay' })}</label></div>
        <dl class="dl2" style="margin-top:14px"><div><dt>${m.rates.year}년 월 한도액</dt><dd>${limit ? won(limit) : '<span class="hint">등급을 고르면 나옵니다</span>'}</dd></div></dl></section>
      <section class="dcard"><h3>${LTC.ui.monthLabel(m.ym)} 이용 서비스 · 담당 직원</h3>
        ${used.length || stays.length ? `<dl class="dl2">${used.map((g) => `<div><dt>${esc((LTC.SERVICES[g.service] || {}).label || g.service)} · ${esc(nameOf(g.staffId))}</dt><dd>${LTC.fmt(g.count)}회, ${won(g.total)}</dd></div>`).join('')}${stays.length ? `<div><dt>입소·주야간 이용</dt><dd>${won(LTC.sum(stays, (x) => x.rev.total))}</dd></div>` : ''}
          <div><dt>이달 급여비용 합계</dt><dd>${won(total)}</dd></div>${limit ? `<div><dt>월 한도액 대비</dt><dd${total > limit ? ' class="neg"' : ''}>${LTC.ui.pct(total / limit)}${total > limit ? ' (한도 초과)' : ''}</dd></div>` : ''}</dl>` : '<p class="hint">이달에 넣은 서비스 실적이 없습니다.</p>'}
        <p class="hint">실적은 <a href="${LTC.ui.link('services')}">서비스 실적</a>에서 넣고 고칩니다.</p></section></div></div>
      <div class="foot"><button type="button" class="btn danger" id="d-del">수급자 삭제</button><button type="button" class="btn" id="d-cancel">닫기</button><button type="submit" class="btn main">저장</button></div></form>`;
    const form = dlg.querySelector('form');
    form.addEventListener('click', (e) => {
      if (e.target.id === 'd-cancel') dlg.close();
      if (e.target.id === 'd-del') { dlg.close(); const b = app.querySelector(`[data-del="${cid}"]`); if (b) b.click(); }
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = form.elements.namedItem('name').value.trim();
      if (!name) { toast('수급자명을 넣어 주세요.'); return; }
      if (!setNo(c, form.elements.namedItem('no').value, form)) return;
      c.name = name; c.grade = form.elements.namedItem('grade').value; c.copay = form.elements.namedItem('copay').value;
      store.save(); dlg.close(); render(); toast('저장했습니다.');
    });
    dlg.showModal();
  }

  app.addEventListener('click', async (e) => {
    if (e.target.id === 'many') openMany();
    if (e.target.dataset.reopen) { openReopen(e.target.dataset.reopen); return; }
    if (e.target.dataset.routine) { openRoutine(e.target.dataset.routine); return; }
    if (e.target.dataset.fill) { fillRoutine(e.target.dataset.fill); return; }
    if (e.target.dataset.sheet) { document.body.classList.add('cl-printing'); window.addEventListener('afterprint', () => document.body.classList.remove('cl-printing'), { once: true }); setTimeout(() => window.print(), 50); return; }
    const det = e.target.closest('[data-detail]');
    if (det) { openDetail(det.dataset.detail); return; }
    if (e.target.id === 'add') {
      const c = { id: store.id(), name: '', grade: '', copay: '' };
      store.data.clients.unshift(c); sel = c.id; // 이름을 넣고 저장할 때 서버에 올린다. 빈 줄이 남지 않게 여기서는 저장하지 않는다
      filt = 'all'; svcF = ''; tab = 'base'; fresh = c.id; draft = { c }; LTC.ui.renderNow(); if (view === 'list') openInfo();
      setTimeout(() => { const el = document.querySelector(`[data-key="n-${c.id}"], #cinfo [name=name]`); if (el) el.focus(); }, 30);
    }
    if (e.target.dataset.pickDel === 'clients') {
      const got = await LTC.links.askPerson('client', LTC.ui.picked('clients')), ids = got.ids; if (!got.how) return; if (got.how === 'alt') { LTC.ui.clearPicks('clients'); openStage(ids[0], 'end'); return; }
      const has = (m) => m.visits.some((v) => ids.includes(v.clientId)) || m.stays.some((s) => ids.includes(s.clientId));
      const open = Object.values(store.data.months).filter((m) => !m.closed && has(m));
      open.forEach((m) => { m.visits = m.visits.filter((v) => !ids.includes(v.clientId)); m.stays = m.stays.filter((s) => !ids.includes(s.clientId)); });
      store.data.clients = store.data.clients.filter((c) => !ids.includes(c.id));
      LTC.ui.clearPicks('clients'); store.save(); render(); toast(`수급자 ${ids.length}명을 삭제했습니다.`);
      return;
    }
    const del = e.target.closest('[data-del]');
    if (!del) return;
    const id = del.dataset.del;
    const got = await LTC.links.askPerson('client', [id]); if (!got.how) return; if (got.how === 'alt') { openStage(id, 'end'); return; }
    const open = Object.values(store.data.months).filter((m) => !m.closed && (m.visits.some((v) => v.clientId === id) || m.stays.some((s) => s.clientId === id)));
    open.forEach((m) => { m.visits = m.visits.filter((v) => v.clientId !== id); m.stays = m.stays.filter((s) => s.clientId !== id); });
    store.data.clients = store.data.clients.filter((x) => x.id !== id);
    store.save(); render(); toast('수급자를 삭제했습니다.');
  });

  app.addEventListener('change', (e) => {
    if (e.target.name === 'cfilt') { filt = e.target.value; sel = ''; render(); return; }
    if (e.target.name === 'svcf') { svcF = e.target.value; sel = ''; render(); return; }
    const f = e.target.dataset.f;
    if (!f) return;
    const c = store.data.clients.find((x) => x.id === e.target.closest('[data-id]').dataset.id);
    c[f] = f === 'name' ? e.target.value.trim() : e.target.value;
    store.save(); render();
  });
})();
