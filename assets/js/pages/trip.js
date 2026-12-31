/* 방문 출장: 복지사 가정방문 · 출장 짜기 · 출장 달력 · 방문 불가 · 확정 일정표. 화면은 확인만 하고, 누르면 창에서 고친다 */
(() => {
  const LTC = window.LTC, { store } = LTC, T = LTC.trip, S = LTC.schedule, B = LTC.board;
  const { app, bar, esc, start, render, select, toast, empty, link } = LTC.ui;
  const DAYS = ['일', '월', '화', '수', '목', '금', '토'], REASONS = ['병원 입원', '월중 급여 종료'], CONSENT = [['', '약속 전'], ['ok', '약속함'], ['change', '바꿔 달라고 함']], JOB = { duty: '급여관리', consult: '방문상담', need: '욕구사정', review: '결과평가' };
  const p2 = (n) => String(n).padStart(2, '0'), today = () => { const d = new Date(); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
  const Q = new URLSearchParams(location.search), VIEW = ['home', 'month', 'block', 'log', 'ask'].includes(Q.get('v')) ? Q.get('v') : 'plan';
  const f = { q: '', who: '', region: '', show: '', reason: '', past: '', rec: '', todo: '', grade: '', mine: '', say: '', fix: '', state: '', span: '' };
  let day = /^\d{4}-\d{2}-\d{2}$/.test(Q.get('d') || '') ? Q.get('d') : '', me = Q.get('w') || sessionStorage.getItem('trip-who') || '';

  const byName = (a, b) => a.name.localeCompare(b.name, 'ko'), squash = (s) => String(s || '').replace(/\s/g, '');
  const endOf = (c) => (((c.flow || {}).end || {}).date) || '';
  const nextDay = (d) => new Date(Date.parse(d + 'T00:00:00Z') + 86400000).toISOString().slice(0, 10);
  const dayText = (d) => `${Number(d.slice(5, 7))}.${d.slice(8)} (${DAYS[T.dow(d)]})`, short = (d) => d.slice(2).replace(/-/g, '.');
  const gradeOf = (c) => String((LTC.GRADES.find((g) => g.id === (c || {}).grade) || {}).label || '–').replace('등급', '');
  const own = () => { if (!store.data.trips) store.data.trips = T.blank(); const t = store.data.trips; t.plans = t.plans || []; t.blocks = t.blocks || []; t.prefs = t.prefs || {}; t.places = t.places || []; t.duty = t.duty || {}; if (!t.legs) { t.legs = {}; const C = clientMap(); t.plans.slice().sort((a, b) => a.month.localeCompare(b.month)).forEach((p) => { t.legs = T.learn(t.legs, p, C); }); } return t; };
  /* 계산에 쓰는 자료. 종결한 수급자는 종결 다음 날부터 저절로 방문 불가가 된다 */
  const all = () => { const t = own(); return { plans: t.plans, prefs: t.prefs, legs: t.legs, blocks: t.blocks.concat(store.data.clients.filter(endOf).map((c) => ({ id: '', auto: true, clientId: c.id, reason: '급여 종료', from: nextDay(endOf(c)), to: '' })), store.data.clients.flatMap((c) => LTC.clientFlow.holdsOf(c).map((h) => ({ id: '', auto: true, clientId: c.id, reason: h.why === '장기입원' ? REASONS[0] : '이용 보류', from: h.from, to: h.to ? new Date(Date.parse(h.to + 'T00:00:00Z') - 86400000).toISOString().slice(0, 10) : '' })))) }; };
  const clientMap = () => { const o = {}; store.data.clients.forEach((c) => { o[c.id] = { name: c.name, addr: c.addr || '' }; }); return o; };
  const staffName = (id) => (store.data.staff.find((s) => s.id === id) || {}).name || '';
  /* 그달에 이용한 분과 그달 출장에 이미 넣은 분. 이 화면의 인원은 모두 여기서 센다. ahead: 아직 시작 전이지만 미리 찾아갈 분까지(출장 짜기의 목록) */
  const poolOf = (ym, ahead) => { const F = LTC.clientFlow, on = F.usedIn(store.data, ym, { today: today(), ahead }), put = new Set(own().plans.filter((p) => p.month === ym).flatMap((p) => p.visits.map((v) => v.clientId))); return store.data.clients.filter((c) => put.has(c.id) || on(c)).sort(byName); };
  /* 출장자: 요양보호사가 아닌 직원과 이미 계획이 있는 직원 */
  function travelers(ym) {
    const has = new Set(own().plans.filter((p) => p.month === ym && p.visits.length).map((p) => p.staffId)), on = (s) => LTC.clientFlow.workedIn(s, ym);
    const list = store.data.staff.filter((s) => has.has(s.id) || ((s.job || 'caregiver') !== 'caregiver' && on(s)));
    return (list.length ? list : store.data.staff.filter(on)).sort((a, b) => (b.job === 'social') - (a.job === 'social') || byName(a, b));
  }
  const planOf = (sid, ym) => own().plans.find((p) => p.staffId === sid && p.month === ym) || Object.assign(T.newPlan(sid, ym), { origin: (store.data.org || {}).address || '' });
  /* 저장할 때마다 무엇이 바뀌었는지 함께 남긴다 */
  let before = ''; const snap = () => { const t = own(); before = JSON.stringify({ plans: t.plans, blocks: t.blocks }); };
  const keep = () => { const t = own(); T.settleAsks(t, today(), store.id); if (before) T.addLog(t, JSON.parse(before), new Date(Date.now() + 324e5).toISOString().slice(0, 16).replace('T', ' ')); store.save(); snap(); };
  function savePlan(plan, text) {
    const t = own(), was = t.plans.find((p) => p.staffId === plan.staffId && p.month === plan.month), C = clientMap(); if (was) t.legs = T.learn(t.legs, was, C); t.legs = T.learn(t.legs, plan, C); t.plans = t.plans.filter((p) => p !== was).concat(plan); keep(); render(); if (text) toast(text);
  }
  const jobsFor = (cid, ym) => { const l = T.jobsDue(cid, ym, store.data.notes); return l.length ? l : ['consult']; };
  /* 방문 약속 상태. 약속한 뒤 날짜나 시작 시각이 바뀌면 'old'(다시 받아야 함) */
  const sayOf = (v) => (v.consent === 'ok' && v.consentFor && v.consentFor !== `${v.day} ${v.start || ''}` ? 'old' : v.consent || '');
  const jobText = (l) => (l && l.length ? l : ['duty', 'consult']).map((k) => JOB[k]).join(', ');
  const service = (cid, d) => ((store.data.months[d.slice(0, 7)] || {}).plans || []).filter((p) => p.clientId === cid && p.date === d).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  const serviceText = (cid, d) => service(cid, d).map((p) => `${(LTC.SERVICES[p.service] || {}).label || ''} ${p.time ? `${p.time} ~ ${S.endText(p)}` : '시간 미정'}`).join(', ');
  /* 담당 요양보호사: 그날 일정, 없으면 청구자료에서 이어진 사람 */
  const carers = (cid, d) => { const l = service(cid, d).flatMap((p) => [p.staffId, p.staffId2]).filter(Boolean); const from = l.length ? l : ((LTC.clientFlow.svcInfo(cid, store.data.months, d.slice(0, 7)) || {}).items || []).flatMap((g) => g.staffIds); return Array.from(new Set(from)).map(staffName).filter(Boolean); };
  const visitsOf = (ym) => own().plans.filter((p) => !ym || p.month === ym).flatMap((p) => p.visits.map((v) => Object.assign({ staffId: p.staffId }, v)));
  const box = (name, label, list) => `<label class="fsel${f[name] ? ' on' : ''}"><span>${label}</span>${select(list, f[name], { name: `f-${name}` })}</label>`;
  const find = (ph) => `<input type="search" class="find" id="tr-q" data-key="tr-q" placeholder="${ph}" aria-label="찾기" value="${esc(f.q)}">`;
  const hit = (...words) => !f.q || LTC.ui.has(words.join(' '), f.q);
  const whoBox = (ym, l) => box('who', l || '출장자', [['', '전체']].concat(travelers(ym).map((s) => [s.id, s.name])));
  const cell = (st, text, sub) => `<span class="cb ${st}"><span>${esc(text)}</span>${sub ? `<small>${esc(sub)}</small>` : ''}</span>`;
  const nameLink = (id, name) => `<a href="${link('clients')}?sel=${encodeURIComponent(id)}">${esc(name || '지워진 수급자')}</a>`;
  const none = (n, text) => `<tr class="bd-none"><td colspan="${n}">${text}</td></tr>`;

  /* ---- 출장 짜기 ---- */
  /* 담당: 정해 둔 직원, 없으면 가장 최근에 다녀온(갈) 직원 */
  function dutyMap() { const o = {}, at = {}; own().plans.forEach((p) => p.visits.forEach((v) => { if (!at[v.clientId] || v.day > at[v.clientId]) { at[v.clientId] = v.day; o[v.clientId] = p.staffId; } })); return Object.assign(o, own().duty); }
  const HOLI = (d) => T.dow(d) % 6 === 0 || !!(LTC.attend && LTC.attend.holiday && LTC.attend.holiday(d));
  let sel = [];
  const spotPick = (plan, line, which) => {
    const C = clientMap(), d = line.day, prev = T.dayVisits(plan, new Date(Date.parse(d + 'T00:00:00Z') - 86400000).toISOString().slice(0, 10)), next = T.dayVisits(plan, nextDay(d)), at = (v) => (v && C[v.clientId] ? C[v.clientId].addr : ''), here = line.stops.map((x) => x.visit), org = (store.data.org || {}).address || '';
    const l = which === 'origin' ? [['전날 마지막 방문지', at(prev[prev.length - 1])], ['전날 도착지', prev.length ? T.destinationOf(plan, prev[0].day) : ''], ['첫 방문지', at(here[0])]] : [['출발지로 돌아옴', line.origin], ['마지막 방문지', at(here[here.length - 1])], ['다음 날 첫 방문지', at(next[0])]];
    return `<select name="p-${which}" class="tr-pick" aria-label="${which === 'origin' ? '출발지' : '도착지'} 고르기"><option value="">고르기</option>${l.concat([['기관', org]], own().places.map((p) => [p.name, p.address])).filter((x) => x[1]).map(([n, a]) => `<option value="${esc(a)}">${esc(n)} · ${esc(a)}</option>`).join('')}<option value="+">자주 쓰는 장소 고치기</option></select>`;
  };
  function planView(ym) {
    const list = travelers(ym); if (!list.length) return empty(`출장 갈 직원이 없습니다. 먼저 <a href="${link('staff')}">직원</a>을 등록하세요.`);
    if (!list.some((s) => s.id === me)) me = list[0].id;
    const plan = planOf(me, ym), C = clientMap(), trips = all(), t = today(), dates = T.monthDates(ym);
    if (!day || day.slice(0, 7) !== ym) day = (dates.find((d) => d >= t && T.dayVisits(plan, d).length) || (t.slice(0, 7) === ym ? t : dates.find((d) => T.dayVisits(plan, d).length) || dates.find((d) => ![0, 6].includes(T.dow(d)))));
    const line = T.dayLine(plan, day, C, trips), set = T.daySetting(plan, day) || {}, lock = line.stops.some((s) => s.visit.confirmedAt), free = line.stops.some((s) => !s.visit.confirmedAt);
    const pool = poolOf(ym, true), used = new Set(poolOf(ym).map((c) => c.id)), placed = {}, duty = dutyMap(); visitsOf(ym).forEach((v) => { if (!placed[v.clientId] || v.confirmedAt) placed[v.clientId] = v; });
    const stateOf = (c) => { const v = placed[c.id]; return v ? (v.confirmedAt ? 'done' : 'todo') : T.blockOn(trips.blocks, c.id, day) ? 'no' : ''; }, SHOW = { '': (x) => !x || x === 'no', all: () => true, todo: (x) => x === 'todo', done: (x) => x === 'done', no: (x) => x === 'no' };
    const regions = Array.from(new Set(pool.map((c) => T.regionOf(c.addr)))).sort((a, b) => a.localeCompare(b, 'ko')), rest = pool.filter((c) => SHOW[f.show](stateOf(c)) && (!f.region || T.regionOf(c.addr) === f.region) && (!f.mine || !duty[c.id] || duty[c.id] === me) && hit(c.name, c.addr));
    sel = sel.filter((id) => !placed[id] && pool.some((c) => c.id === id));
    const days = dates.map((d) => { const v = T.dayVisits(plan, d), ok = v.filter((x) => x.confirmedAt).length, said = v.filter((x) => x.consent === 'ok').length, w = T.dow(d); return `<button type="button" data-day="${d}"${d === day ? ' aria-current="date"' : ''} class="${v.length ? 'has' : ''}${w === 0 || HOLI(d) && w !== 6 ? ' sun' : ''}"${v.length ? ` title="${v.length}곳, 확정 ${ok}, 방문 약속 ${said}"` : ''}><span>${Number(d.slice(8))} ${DAYS[w]}</span>${v.length ? `<i class="tagu ${ok === v.length ? 'fin' : 'todo'}">${ok === v.length ? `확정 ${ok}` : ok ? `확정 ${ok}/${v.length}` : `${v.length}곳`}</i>` : ''}</button>`; }).join('');
    const tm = (n) => (n === null ? '–' : T.fromMin(n)), num = (n) => (n == null ? '' : n), sum = (k) => line.stops.reduce((a, s) => a + (s[k] || 0), 0), dis = lock ? ' disabled' : '';
    const state = (s) => (s.visit.confirmedAt ? cell(s.notes.length ? 'over' : 'done', '확정', s.notes[0]) : s.state === 'ok' ? cell('todo', '확정 전', s.agreed ? '협의한 날' : '') : s.state === 'unknown' ? cell('todo', '시간 넣기') : cell('over', '갈 수 없음', s.notes[0]));
    const brk = (id, from) => (set.breaks || []).map((b, i) => [b, i]).filter(([b]) => b.after === id).map(([b, i]) => { const at = from; if (from !== null) from += b.min; return `<tr class="tr-brk"><td colspan="9">${esc(b.kind)} ${b.min}분${at === null ? '' : ` · ${tm(at)} ~ ${tm(at + b.min)}`}<button type="button" class="link" data-brk="${i}">빼기</button></td></tr>`; }).join('');
    const count = pool.filter((c) => used.has(c.id)).reduce((a, c) => { a[stateOf(c) || 'rest'] = (a[stateOf(c) || 'rest'] || 0) + 1; return a; }, {});
    return `<div class="bd-stat tr-stat">${[['이달 수급자', used.size, 'consult'], ['아직 안 넣은 분', (count.rest || 0) + (count.no || 0), 'assess'], ['넣음, 확정 전', count.todo || 0, 'plan'], ['확정', count.done || 0, 'record']].map(([l, n, h]) => `<div><b>${n}</b><span>${l}</span><i class="mdot d-${h}"></i></div>`).join('')}</div>
      <div class="tr-plan"><aside class="tr-rest" aria-label="수급자 목록"><h2>수급자 목록 <b>${rest.length}명</b></h2><div class="tr-find">${find('이름, 주소')}${box('show', '보기', [['', '아직 안 넣은 분'], ['all', '전체'], ['todo', '확정 전'], ['done', '확정'], ['no', '갈 수 없는 분']])}${box('region', '지역', [['', '전체']].concat(regions.map((r) => [r, r])))}${box('mine', '담당', [['', '전체'], ['1', `${staffName(me)} 담당`]])}
          <div class="tr-sel"><label class="check"><input type="checkbox" name="selall"${rest.length && rest.every((c) => placed[c.id] || sel.includes(c.id)) && sel.length ? ' checked' : ''}> 모두</label><button type="button" class="btn small" id="tr-putsel"${sel.length ? '' : ' disabled'}>고른 ${sel.length}명 넣기</button></div></div>
          <div class="tr-people">${rest.map((c) => { const v = placed[c.id], why = v ? '' : T.placement(trips, plan, c.id, day, C), sv = serviceText(c.id, day), i = sel.indexOf(c.id); return `<div class="tr-p${why ? ' no' : ''}"${v ? '' : ` draggable="true" data-drag="c|${c.id}"`}>${v ? '<i></i>' : `<label class="tr-ck"><input type="checkbox" name="sel" value="${c.id}"${i >= 0 ? ' checked' : ''} aria-label="${esc(c.name)} 고르기"></label>`}<button type="button" data-put="${c.id}"${v ? ` data-at="${v.day}|${v.staffId}"` : ''}><b>${esc(c.name)}</b><span>${esc(T.regionOf(c.addr))}</span><small>${v ? `${dayText(v.day)} ${esc(staffName(v.staffId))} ${v.confirmedAt ? '확정' : '확정 전'}` : why ? esc(why) : `${used.has(c.id) ? '' : `${short(LTC.clientFlow.startsAfter(c, ym))} 시작 예정, `}${esc(jobText(jobsFor(c.id, ym)))}`}</small>${!v && sv ? `<small class="sv">${esc(sv)}</small>` : ''}</button></div>`; }).join('') || '<p class="hint">해당하는 분이 없습니다.</p>'}</div></aside>
        <div class="tr-right"><nav class="tr-days" aria-label="날짜">${days}</nav>
        <section class="tr-main" aria-label="${dayText(day)} 방문 일정"><div class="tr-line"><b>${dayText(day)}</b>
          <div class="wide"><label for="tr-o">출발지</label><input type="text" id="tr-o" name="d-origin" value="${esc(line.origin)}"${dis}>${lock ? '' : spotPick(plan, line, 'origin')}</div><label>출발<input type="time" name="d-depart" value="${T.fromMin(line.depart)}"${dis}></label><label>기본 이동<input type="number" name="d-drive" min="0" max="600" inputmode="numeric" value="${num(plan.drive)}"><span>분</span></label>
          <div class="wide"><label for="tr-e">도착지</label><input type="text" id="tr-e" name="d-destination" value="${esc(line.destination)}"${dis}>${lock ? '' : spotPick(plan, line, 'destination')}</div><label>끝낼 시각<input type="time" name="d-end" value="${T.fromMin(line.endGoal)}"${dis}></label><label>돌아오는 길<input type="number" name="d-returnMin" min="0" max="600" inputmode="numeric" placeholder="${num(plan.drive)}" value="${num(set.returnMin)}"><span>분</span></label>
          <span class="tr-back${line.over ? ' over' : ''}">돌아오는 시각 <b>${line.stops.length ? tm(line.back) : '–'}</b></span></div>
          <div class="tr-acts"><b>방문 ${line.stops.length}곳</b><span>이동 ${sum('drive')}분 · 상담 ${sum('consult')}분${sum('waited') ? ` · 기다림 ${sum('waited')}분` : ''}</span><i></i>${line.stops.length > 1 && !lock ? '<button type="button" class="btn small" id="tr-best">순서 추천</button><button type="button" class="btn small" id="tr-tidy">지역끼리 모으기</button>' : ''}${line.stops.length ? `${free ? '<button type="button" class="btn small" id="tr-brk">식사·휴식 넣기</button><button type="button" class="btn small" id="tr-clear">시각 비우기</button>' : ''}<button type="button" class="btn small" id="tr-swap">날짜 옮기기</button>${lock ? '<button type="button" class="btn small" id="tr-unfix">이날 확정 취소</button>' : ''}` : ''}</div>
          <div class="scroll" data-drop="end"><table class="bd v2 tr-t" data-sort-keep data-sort-head><thead><tr><th scope="col">순서</th><th scope="col">수급자</th><th scope="col">주소</th><th scope="col">이동</th><th scope="col">도착</th><th scope="col">상담</th><th scope="col">다음 출발</th><th scope="col">할 일</th><th scope="col">상태</th></tr></thead>
          <tbody>${line.stops.length ? brk('', line.depart) : ''}${line.stops.map((s, i) => { const v = s.visit, sv = serviceText(v.clientId, day), up = i > 0 && !v.confirmedAt && !line.stops[i - 1].visit.confirmedAt, dn = i < line.stops.length - 1 && !v.confirmedAt && !line.stops[i + 1].visit.confirmedAt, nm = (s.client || {}).name || '지워진 수급자';
            return `<tr data-drop="${i}"${v.confirmedAt ? '' : ` draggable="true" data-drag="v|${v.id}"`}><td class="tr-ord"><b>${i + 1}</b><button type="button" data-mv="${v.id}|${i - 1}" aria-label="${esc(nm)} 앞으로"${up ? '' : ' disabled'}>▲</button><button type="button" data-mv="${v.id}|${i + 1}" aria-label="${esc(nm)} 뒤로"${dn ? '' : ' disabled'}>▼</button></td><th scope="row"><button type="button" class="link" data-cond="${v.clientId}" title="방문 조건">${esc(nm)}</button></th><td class="l">${esc((s.client || {}).addr || '주소 없음')}</td><td>${s.drive === null ? '–' : `${s.drive}분`}${s.known ? '<small>지난번 길</small>' : ''}</td><td>${tm(s.arrive)}</td><td class="nw">${s.start === null ? '–' : `${tm(s.start)} ~ ${tm(s.end)}`}${sv ? `<small>${esc(sv)}</small>` : ''}</td><td>${tm(s.depart)}</td><td>${esc(jobText(v.jobs))}</td><td class="bd-click" tabindex="0" role="button" data-stop="${v.id}">${state(s)}</td></tr>${brk(v.id, s.depart)}`; }).join('') || none(9, '이날 갈 분이 없습니다. 왼쪽 목록에서 이름을 누르거나 끌어다 놓으면 들어갑니다.')}</tbody></table></div></section></div></div>`;
  }

  /* ---- 출장 달력 ---- */
  function monthView(ym) {
    const trips = all(), pick = Object.assign({}, trips, { plans: trips.plans.filter((p) => !f.who || p.staffId === f.who) }), st = T.stats(pick, ym, poolOf(ym).map((c) => c.id)), t = today(), C = clientMap(), W = [1, 2, 3, 4, 5, 6, 0];
    const found = f.q ? new Set(pick.plans.filter((p) => p.month === ym).flatMap((p) => p.visits.filter((v) => hit((C[v.clientId] || {}).name)).map((v) => v.day))) : null, shown = Object.keys(st.byDay).filter((d) => !found || found.has(d));
    const one = (d) => { if (!d) return '<div class="cal-d off" role="gridcell"></div>'; const l = (!found || found.has(d) ? st.byDay[d] : null) || [], w0 = l.length ? l[0].staffId : '';
      return `<div class="cal-d${d === t ? ' today' : ''}" role="gridcell"><button type="button" class="sc-day" data-goplan="${d}|${w0}"><b${T.dow(d) === 0 ? ' class="sun"' : ''}>${Number(d.slice(8))}${d === t ? '<i>오늘</i>' : ''}<span class="sr">일 출장 짜기</span></b><span class="sc-in">${l.map((x) => `<span class="sc-one ${x.confirmed === x.count ? 'done' : 'todo'}">${esc(staffName(x.staffId))} 확정 ${x.confirmed}/${x.count}</span>`).join('')}</span></button></div>`; };
    const all1 = pick.plans.filter((p) => p.month === ym).flatMap((p) => p.visits.map((v) => Object.assign({ staffId: p.staffId }, v))), rows = shown.sort().flatMap((d) => st.byDay[d].map((x) => ({ d, who: x.staffId, n: x.count, ok: x.confirmed, l: all1.filter((v) => v.day === d && v.staffId === x.staffId).sort((a, b) => a.seq - b.seq) })));
    const list = `<div class="scroll bd-wrap"><table class="bd v2 tr-l tr-ml" data-sort-keep><thead><tr><th scope="col">날짜</th><th scope="col">출장자</th><th scope="col">방문할 분</th><th scope="col">방문</th><th scope="col">확정</th><th scope="col">방문 약속</th></tr></thead><tbody>${rows.map((x) => { const said = x.l.filter((v) => sayOf(v) === 'ok').length; return `<tr><td class="nw"><a href="${link('trip')}?d=${x.d}&w=${encodeURIComponent(x.who)}">${dayText(x.d)}</a></td><th scope="row">${esc(staffName(x.who))}</th><td class="l">${x.l.map((v) => esc((C[v.clientId] || {}).name || '지워진 수급자')).join(', ')}</td><td>${x.n}곳</td><td class="bd-click" tabindex="0" role="button" data-goplan="${x.d}|${x.who}">${cell(x.ok === x.n ? 'done' : 'todo', `${x.ok}/${x.n}`)}</td><td>${said}/${x.n}</td></tr>`; }).join('') || none(6, `이달에 넣은 출장이 없습니다. <a href="${link('trip')}">출장 짜기</a>에서 넣으세요.`)}</tbody></table></div>`;
    return `<div class="bd-stat tr-stat">${[['갈 분', st.eligible, 'consult'], ['넣은 분', st.assigned, 'plan'], ['확정', st.confirmed, 'record'], ['출장 날수', st.days, 'case']].map(([l, n, h]) => `<div><b>${n}</b><span>${l}</span><i class="mdot d-${h}"></i></div>`).join('')}</div>
      <div class="bd-bar">${find('수급자')}${whoBox(ym)}${LTC.ui.modeBox('tripmonth')}<b class="bd-n">${shown.length}일</b></div>
      <div class="tr-month">${LTC.ui.mode('tripmonth') === 'list' ? list : `<div class="cal sc" role="grid" aria-label="${LTC.ui.monthLabel(ym)} 출장 달력"><div class="cal-h" role="row">${W.map((i) => `<span role="columnheader"${i === 0 ? ' class="sun"' : ''}>${DAYS[i]}</span>`).join('')}</div>${S.weeks(ym, true).map((w) => `<div class="cal-w" role="row">${w.map(one).join('')}</div>`).join('')}</div>`}${sideView(ym, pick, all1, t)}</div>`;
  }
  /* 달력 오른쪽: 출장자마다 남은 방문, 지역마다 넣은 분 */
  function sideView(ym, pick, vis, t) {
    const pool = poolOf(ym), C = clientMap(), ids = Array.from(new Set(vis.map((v) => v.staffId))).sort((a, b) => staffName(a).localeCompare(staffName(b), 'ko')), hue = (id) => `h${ids.indexOf(id) % 4}`, first = {}; vis.slice().sort((a, b) => a.day.localeCompare(b.day)).forEach((v) => { if (!first[v.clientId]) first[v.clientId] = v.staffId; });
    const reg = {}; pool.forEach((c) => { if (!first[c.id] && T.monthDates(ym).every((d) => T.blockOn(pick.blocks, c.id, d))) return; const k = T.regionOf(c.addr), x = reg[k] = reg[k] || { n: 0, by: {} }; x.n += 1; if (first[c.id]) x.by[first[c.id]] = (x.by[first[c.id]] || 0) + 1; });
    const left = pool.filter((c) => !first[c.id] && !T.monthDates(ym).every((d) => T.blockOn(pick.blocks, c.id, d)));
    return `<aside class="tr-side"><section><h2>출장자마다 남은 방문 <small>오늘부터 / 이달</small></h2>${ids.map((id) => { const l = vis.filter((v) => v.staffId === id), rest = l.filter((v) => v.day >= t); return `<details><summary><i class="tr-hue ${hue(id)}"></i>${esc(staffName(id))}<b>${rest.length}/${l.length}곳</b></summary><p>${rest.length ? rest.sort((a, b) => a.day.localeCompare(b.day) || a.seq - b.seq).map((v) => `${Number(v.day.slice(8))}일 ${esc((C[v.clientId] || {}).name || '')}`).join(', ') : '남은 방문이 없습니다.'}</p></details>`; }).join('') || '<p class="hint">넣은 출장이 없습니다.</p>'}</section>
      <section><h2>지역마다 넣은 분</h2>${Object.keys(reg).sort((a, b) => a.localeCompare(b, 'ko')).map((k) => { const x = reg[k], n = Object.values(x.by).reduce((a, b) => a + b, 0); return `<div class="tr-reg"><span>${esc(k)}</span><b>${n}/${x.n}명</b><div class="tr-bar" role="img" aria-label="${esc(k)} ${x.n}명 가운데 ${n}명">${ids.filter((id) => x.by[id]).map((id) => `<i class="${hue(id)}" style="width:${x.by[id] / x.n * 100}%" title="${esc(staffName(id))} ${x.by[id]}명"></i>`).join('')}</div></div>`; }).join('')}</section>
      <section><h2>아직 안 넣은 분 <b>${left.length}명</b></h2><p>${left.map((c) => esc(c.name)).join(', ') || '모두 넣었습니다.'}</p></section></aside>`;
  }

  /* ---- 방문 불가 ---- */
  function blockView() {
    const t = today(), C = clientMap(), vis = visitsOf(), rows = all().blocks.filter((b) => (f.past ? b.to && b.to < t : !b.to || b.to >= t) && (!b.auto || b.from.slice(0, 7) >= t.slice(0, 7) || vis.some((v) => v.clientId === b.clientId && v.day >= b.from)) && (!f.reason || b.reason.includes(f.reason)) && hit((C[b.clientId] || {}).name)).sort((a, b) => b.from.localeCompare(a.from));
    return `<div class="bd-bar">${find('수급자')}${box('reason', '까닭', [['', '전체'], ['입원', '병원 입원'], ['이용 보류', '이용 보류'], ['급여 종료', '급여 종료']])}${box('past', '상태', [['', '지금'], ['1', '지난 것']])}<b class="bd-n">${rows.length}명</b></div>
      <div class="scroll bd-wrap"><table class="bd v2 tr-l" data-sort-keep><thead><tr><th scope="col">수급자</th><th scope="col">까닭</th><th scope="col">시작</th><th scope="col">끝</th><th scope="col">겹치는 방문</th><th scope="col">고치기</th></tr></thead><tbody>${rows.map((b) => { const hits = vis.filter((v) => v.clientId === b.clientId && b.from <= v.day && (!b.to || v.day <= b.to)).sort((x, y) => x.day.localeCompare(y.day)), h = hits[0];
        return `<tr><th scope="row">${nameLink(b.clientId, (C[b.clientId] || {}).name)}</th><td>${esc(b.reason)}</td><td>${short(b.from)}</td><td>${b.to ? short(b.to) : b.reason === '병원 입원' ? '입원 중' : '–'}</td>${h ? `<td class="bd-click" tabindex="0" role="button" data-goplan="${h.day}|${h.staffId}">${cell('over', `겹침 ${hits.length}건`, dayText(h.day))}</td>` : '<td>없음</td>'}<td>${b.auto ? `<a class="link" href="${link('clients')}?sel=${encodeURIComponent(b.clientId)}">${b.reason === '급여 종료' ? '종결' : '보류'} 보기</a>` : `<button type="button" class="link" data-block="${b.id}">고치기</button>`}</td></tr>`; }).join('') || none(6, f.past ? '지난 방문 불가가 없습니다.' : '지금 방문할 수 없는 분이 없습니다.')}</tbody></table></div>
      <p class="hint bd-legend">방문 불가를 넣어도 이미 넣은 방문은 지워지지 않고 겹침으로 알려 드립니다. 종결하거나 보류한 분은 저절로 나옵니다.</p>`;
  }

  /* ---- 일정 수정 요청 ---- */
  const ASK = { open: ['처리 전', 'soon'], moved: ['옮김', 'todo'], done: ['처리함', 'done'] };
  const when = (x) => (x && x.day ? `${dayText(x.day)}${x.start ? ` ${x.start}` : ''}` : '–');
  function askRows(ym) {
    const C = clientMap(), W = { open: 0, moved: 1, done: 2 };
    return own().asks.filter((a) => (f.span || (a.at || a.day).slice(0, 7) === ym || a.day.slice(0, 7) === ym || (a.state !== 'done' && (a.at || a.day).slice(0, 7) <= ym)) && (!f.who || a.staffId === f.who) && (!f.state || a.state === f.state) && hit((C[a.clientId] || {}).name, a.why, a.want, a.memo, a.note || '')).sort((x, y) => W[x.state] - W[y.state] || (y.at || y.day).localeCompare(x.at || x.day));
  }
  function askView(ym) {
    const rows = askRows(ym), C = clientMap(), ids = Array.from(new Set(own().asks.map((a) => a.staffId)));
    return `<div class="bd-bar">${find('수급자, 까닭')}${box('who', '출장자', [['', '전체']].concat(ids.map((i) => [i, staffName(i)])))}${box('state', '처리', [['', '전체'], ['open', '처리 전'], ['moved', '옮김, 약속 전'], ['done', '처리함']])}${box('span', '기간', [['', '이달'], ['all', '전체 기간']])}<b class="bd-n">${rows.length}건</b></div>
      <div class="scroll bd-wrap"><table class="bd v2 tr-l tr-ask" data-sort-keep><thead><tr><th scope="col">요청한 날</th><th scope="col">수급자</th><th scope="col">출장자</th><th scope="col">원래 일정</th><th scope="col">바꿔 달라고 한 까닭</th><th scope="col">가능하다고 한 날과 시간</th><th scope="col">처리</th><th scope="col">바뀐 일정</th><th scope="col">처리한 날</th></tr></thead><tbody>${rows.map((a) => `<tr><td class="nw">${a.at ? short(a.at) : '–'}</td><th scope="row">${nameLink(a.clientId, (C[a.clientId] || {}).name)}</th><td>${esc(staffName(a.staffId))}</td><td class="nw">${when(a)}</td><td class="l">${esc(a.why) || '–'}</td><td class="l">${esc(a.want) || '–'}</td><td class="bd-click" tabindex="0" role="button" data-ask="${a.id}">${cell(ASK[a.state][1], ASK[a.state][0], a.state === 'done' ? a.result : a.state === 'moved' ? '약속 전' : '')}</td><td class="nw">${a.to ? when(a.to) : '–'}</td><td class="nw">${a.doneAt ? short(a.doneAt) : '–'}</td></tr>`).join('') || none(9, f.q || f.who || f.state ? '고른 조건에 맞는 요청이 없습니다.' : '일정을 바꿔 달라는 요청이 없습니다. ‘요청 적기’로 넣거나, 방문 약속에서 ‘바꿔 달라고 함’을 고르면 여기에 쌓입니다.')}</tbody></table></div>
      <p class="hint bd-legend">방문 날짜나 시각을 옮기면 ‘옮김’, 약속을 받으면 ‘처리함’으로 저절로 바뀝니다. 처리한 요청도 지워지지 않고 남습니다.</p>`;
  }
  function openAsk(id) {
    const a = own().asks.find((x) => x.id === id); if (!a) return; const v = visitsOf().find((x) => x.id === a.visitId), hist = own().asks.filter((x) => x.clientId === a.clientId && x.id !== a.id).sort((x, y) => (y.at || y.day).localeCompare(x.at || x.day));
    win(`${(clientMap()[a.clientId] || {}).name || ''} 일정 수정 요청`, `<dl class="tr-askd"><div><dt>원래 일정</dt><dd>${when(a)} ${esc(staffName(a.staffId))}</dd></div><div><dt>지금 일정</dt><dd>${v ? `${when(v)} ${esc(staffName(v.staffId))}` : '방문을 뺐습니다'}</dd></div></dl>
      <label class="f">요청한 날<input type="date" name="at" max="2099-12-31" value="${esc(a.at)}"></label><label class="f">받은 방법${select([['', '고르기'], ['전화', '전화'], ['대면', '대면'], ['기타', '기타']], a.how || '', { name: 'how' })}</label><label class="f">까닭<input type="text" name="why" maxlength="300" value="${esc(a.why)}"></label><label class="f">가능하다고 한 날과 시간<input type="text" name="want" maxlength="200" value="${esc(a.want)}"></label>
      <h3>처리</h3><label class="f">결과${a.state === 'done' ? `<input type="text" value="${esc(a.result)}" readonly>` : select([['', a.state === 'moved' ? '옮김, 약속 전' : '처리 전'], ['바꾸지 않기로 함', '바꾸지 않기로 함'], ['방문하지 않기로 함', '방문하지 않기로 함'], ['다른 방법으로 처리함', '다른 방법으로 처리함']], '', { name: 'result' })}</label><label class="f tr-memo">처리 메모<textarea name="note" rows="3">${esc(a.note || '')}</textarea></label>
      ${hist.length ? `<h3>이분의 다른 요청 ${hist.length}건</h3><ul class="tr-call">${hist.slice(0, 10).map((x) => `<li><b>${x.at ? short(x.at) : '–'}</b><span>${esc(x.why || x.want || '–')}</span><span>${esc(x.state === 'done' ? x.result : ASK[x.state][0])}</span></li>`).join('')}</ul>` : ''}`, `${v && a.state !== 'done' ? '<button type="button" class="btn" id="ask-go">일정 고치기</button><button type="button" class="btn" id="ask-ok">방문 약속</button>' : ''}${SAVE}`, (form, g, dlg) => {
      form.addEventListener('click', (e) => { if (e.target.id === 'ask-go') { dlg.close(); goPlan(v.day, v.staffId); } else if (e.target.id === 'ask-ok') { dlg.close(); openOk(v.id); } });
      form.addEventListener('submit', () => {
        const why = g('why').value.trim(), want = g('want').value.trim(), src = own().plans.flatMap((p) => p.visits).find((x) => x.id === a.visitId); if (src && src.consent === 'change' && a.state === 'open') { src.consentWhy = why; src.consentWant = want; }
        Object.assign(a, { at: g('at').value, how: g('how').value, why, want, note: g('note').value.trim() }); const r = g('result') && g('result').value; if (r) { Object.assign(a, { state: 'done', result: r, doneAt: today() }); if (src && src.consent === 'change') src.consent = ''; } keep(); dlg.close(); render(); toast('저장했습니다.');
      });
    });
  }
  /* 어느 방문을 바꿔 달라고 했는지 고르면 방문 약속 창이 ‘바꿔 달라고 함’으로 열린다 */
  function newAsk() {
    const C = clientMap(), t = today(), l = visitsOf().filter((v) => v.day >= t || v.day.slice(0, 7) === LTC.ui.ym).map((v) => Object.assign({ name: (C[v.clientId] || {}).name || '' }, v)).filter((v) => v.name).sort((a, b) => a.name.localeCompare(b.name, 'ko') || a.day.localeCompare(b.day));
    if (!l.length) { toast('이달과 앞으로 넣은 방문이 없습니다. 출장 짜기에서 방문을 먼저 넣으세요.'); return; }
    win('일정 수정 요청 적기', `<label class="f">방문 <span class="req">*</span>${select([['', '고르기']].concat(l.map((v) => [v.id, `${v.name} · ${when(v)} · ${staffName(v.staffId)}`])), '', { name: 'vid' })}</label>`, '<button type="submit" class="btn main">다음</button>', (form, g, dlg) => {
      form.addEventListener('submit', () => { const id = g('vid').value; if (!id) { toast('방문을 고르세요.'); return; } dlg.close(); openOk(id, 'change'); });
    });
  }
  function askXlsx() {
    const C = clientMap(), rows = askRows(LTC.ui.ym); LTC.ui.download(`일정수정요청_${f.span ? '전체' : LTC.ui.ym}.xlsx`, LTC.sheet.writeXlsx([['요청한 날', '수급자', '출장자', '원래 방문일', '원래 시각', '받은 방법', '까닭', '가능하다고 한 날과 시간', '처리', '결과', '바뀐 방문일', '바뀐 시각', '처리한 날', '메모']].concat(rows.map((a) => [a.at, (C[a.clientId] || {}).name || '', staffName(a.staffId), a.day, a.start, a.how, a.why, a.want, ASK[a.state][0], a.result, (a.to || {}).day || '', (a.to || {}).start || '', a.doneAt, a.note || a.memo || ''])), '일정 수정 요청'));
  }

  /* ---- 확정 일정표 ---- */
  /* 방문에서 할 일마다 그날 쓴 기록. 하나라도 비면 처음 빈 것 */
  const wrote = (v) => { const need = v.jobs && v.jobs.length ? v.jobs : ['duty', 'consult'], got = need.map((k) => (store.data.notes || []).find((r) => r.clientId === v.clientId && r.type === k && r.date === v.day)); return { left: need.filter((_, i) => !got[i]), got: got.filter(Boolean) }; };
  function logRows(ym) {
    const C = clientMap(), t = today(), last = `${ym}-${p2(S.lastDay(ym))}`;
    return visitsOf(ym).filter((v) => (v.confirmedAt || f.fix) && (!f.who || v.staffId === f.who)).map((v) => { const w = wrote(v); return Object.assign({ c: C[v.clientId] || { name: '', addr: '' }, w, u: !w.left.length ? 'done' : v.day > t ? 'none' : B.urgent(last, t) }, v); })
      .filter((v) => hit(v.c.name, v.c.addr, staffName(v.staffId), v.consentMemo) && (!f.region || T.regionOf(v.c.addr) === f.region) && (!f.say || (f.say === 'none' ? !sayOf(v) : sayOf(v) === f.say)) && (!f.rec || (f.rec === 'yes') === !v.w.left.length)).sort((a, b) => a.day.localeCompare(b.day) || staffName(a.staffId).localeCompare(staffName(b.staffId), 'ko') || a.seq - b.seq);
  }
  function logView(ym) {
    const rows = logRows(ym), regs = Array.from(new Set(visitsOf(ym).map((v) => T.regionOf((clientMap()[v.clientId] || {}).addr)))).sort((a, b) => a.localeCompare(b, 'ko'));
    return `<div class="bd-bar">${find('수급자, 주소')}${whoBox(ym)}${box('region', '지역', [['', '전체']].concat(regs.map((x) => [x, x])))}${box('fix', '보기', [['', '확정한 방문'], ['all', '확정 전까지']])}${box('say', '방문 약속', [['', '전체'], ['none', '약속 전'], ['ok', '약속함'], ['change', '바꿔 달라고 함'], ['old', '다시 약속']])}${box('rec', '다녀온 기록', [['', '전체'], ['yes', '쓴 것'], ['no', '안 쓴 것']])}${LTC.ui.modeBox('triplog')}<b class="bd-n">${rows.length}건</b></div>
      ${LTC.ui.mode('triplog') === 'cal' ? LTC.ui.cal(ym, (d) => { const l = rows.filter((v) => v.day === d); return { day: l.length ? `data-goplan="${d}|${l[0].staffId}"` : '', in: l.map((v) => LTC.ui.chip(v.u === 'none' ? '' : v.u, `${esc(v.start || v.arrive || '미정')} ${esc(v.c.name || '지워진 수급자')}`, `data-rec="${v.id}"`, `${staffName(v.staffId)}, ${v.u === 'done' ? '기록 모두 씀' : v.u === 'none' ? '가기 전' : '기록 쓰기'}`)).join('') }; }, { label: `${LTC.ui.monthLabel(ym)} 확정 일정` }) : `<div class="scroll bd-wrap"><table class="bd v2 tr-l" data-sort-keep><thead><tr><th scope="col">방문일</th><th scope="col">출장자</th><th scope="col">순서</th><th scope="col">수급자</th><th scope="col">지역</th><th scope="col">도착</th><th scope="col">상담 시간</th><th scope="col">할 일</th><th scope="col">방문 약속</th><th scope="col">다녀온 기록</th></tr></thead><tbody>${rows.map((v) => `<tr><td class="nw"><a href="${link('trip')}?d=${v.day}&w=${encodeURIComponent(v.staffId)}">${dayText(v.day)}</a></td><td class="nw">${esc(staffName(v.staffId))}</td><td>${v.seq}</td><th scope="row">${nameLink(v.clientId, v.c.name)}</th><td>${esc(T.regionOf(v.c.addr))}</td><td>${esc(v.arrive)}</td><td class="nw">${v.start || v.end ? `${esc(v.start)} ~ ${esc(v.end)}` : '–'}${v.confirmedAt ? '' : '<small>확정 전</small>'}</td><td>${esc(jobText(v.jobs))}</td><td class="bd-click" tabindex="0" role="button" data-ok="${v.id}">${sayOf(v) === 'ok' ? cell('done', '약속함', v.consentHow) : sayOf(v) === 'old' ? cell('soon', '다시 약속', '시각 바뀜') : v.consent === 'change' ? cell('soon', '바꿔 달라고 함', v.consentWant) : cell('todo', '약속 전')}</td><td class="bd-click" tabindex="0" role="button" data-rec="${v.id}">${v.u === 'done' ? cell('done', dayText(v.day), '모두 씀') : v.u === 'none' ? cell('none', '가기 전') : cell(v.u, `${LTC.notes.TYPES[v.w.left[0]].label} 쓰기`, v.w.left.length > 1 ? `외 ${v.w.left.length - 1}` : '')}</td></tr>`).join('') || none(10, `확정한 방문이 없습니다. <a href="${link('trip')}">출장 짜기</a>에서 확정하면 나옵니다.`)}</tbody></table></div>`}
      <p class="hint bd-legend"><a href="${LTC.ui.link('trip')}">출장 짜기</a>에서 '이날 확정'을 누른 방문과 공단 전송내역을 올린 방문이 여기에 모입니다. 업무수행일지와 방문상담을 써야 다녀온 것으로 셉니다.</p>`;
  }
  function openRec(id) {
    const v = visitsOf().find((x) => x.id === id), w = v && wrote(v); if (!v) return;
    if (v.day > today()) { toast('아직 가기 전입니다. 다녀온 날부터 쓸 수 있습니다.'); return; }
    if (!w.left.length) { LTC.notesUI.open('client', v.clientId, '', w.got[0].id); return; }
    const type = w.left[0], sv = service(v.clientId, v.day), names = Array.from(new Set(sv.flatMap((p) => [staffName(p.staffId), staffName(p.staffId2)]).filter(Boolean))), bath = sv.length && sv.every((p) => p.service === 'bath');
    LTC.notesUI.open('client', v.clientId, type, '', { date: v.day, staffId: v.staffId, method: '방문', kind: bath ? { duty: '방문목욕', consult: '상담(목욕)', review: '방문목욕' }[type] : '', to: type === 'duty' ? [`${v.start} ~ ${v.end}`].concat(names.join(', ') || []).join(' · ') : '' });
  }

  /* ---- 복지사 가정방문 ---- */
  function homeView(ym) {
    const t = today(), last = `${ym}-${p2(S.lastDay(ym))}`, notes = store.data.notes || [], vis = visitsOf().filter((v) => v.day >= t).sort((a, b) => a.day.localeCompare(b.day)), mon = visitsOf(ym);
    const rows = poolOf(ym).map((c) => { const mine = notes.filter((r) => r.clientId === c.id && (r.type === 'duty' || r.type === 'consult')).sort((a, b) => b.date.localeCompare(a.date)), of = (k) => mine.find((r) => r.type === k && r.date.slice(0, 7) === ym);
      const time = (c.routine || []).filter((r) => (r.days || []).length).map((r) => `${r.days.map((d) => DAYS[d]).join('')} ${r.time ? `${r.time} ~ ${S.endText(r)}` : ''}`), w = (mon.find((v) => v.clientId === c.id) || {}).staffId || (mine.find((r) => r.staffId) || {}).staffId || '';
      return { c, w, time, duty: of('duty'), consult: of('consult'), next: vis.find((v) => v.clientId === c.id) }; })
      .filter((r) => hit(r.c.name, r.c.addr) && (!f.who || r.w === f.who) && (!f.grade || r.c.grade === f.grade) && (!f.todo || (f.todo === 'yes') === !(r.duty && r.consult)));
    const u = B.urgent(last, t), note = (r, k) => `<td class="bd-click" tabindex="0" role="button" data-note="${r.c.id}|${k}|${(r[k] || {}).id || ''}">${r[k] ? cell('done', dayText(r[k].date), staffName(r[k].staffId)) : cell(u, '쓰기')}</td>`;
    return `<div class="bd-bar">${find('수급자, 주소')}${box('todo', '할 일', [['', '전체'], ['yes', '있음'], ['no', '없음']])}${box('grade', '등급', [['', '전체']].concat(LTC.GRADES.map((g) => [g.id, g.label])))}${whoBox(ym, '담당')}<b class="bd-n">${rows.length}명</b></div>
      <div class="scroll bd-wrap"><table class="bd v2 tr-l" data-sort-keep><thead><tr><th scope="col">수급자</th><th scope="col">등급</th><th scope="col">담당</th><th scope="col">급여시간</th><th scope="col">이달 업무수행일지</th><th scope="col">이달 방문상담</th><th scope="col">다음 방문</th></tr></thead><tbody>${rows.map((r) => `<tr><th scope="row">${nameLink(r.c.id, r.c.name)}</th><td>${esc(gradeOf(r.c))}</td><td class="nw">${esc(staffName(r.w) || '–')}</td><td>${esc(r.time.join(', ')) || '–'}</td>${note(r, 'duty')}${note(r, 'consult')}<td class="bd-click" tabindex="0" role="button" data-goplan="${r.next ? `${r.next.day}|${r.next.staffId}` : '|'}">${r.next ? cell(r.next.confirmedAt ? 'done' : 'todo', dayText(r.next.day), r.next.confirmedAt ? '확정' : '확정 전') : cell('none', '넣기')}</td></tr>`).join('') || none(7, '조건에 맞는 수급자가 없습니다.')}</tbody></table></div>`;
  }

  const TOP = { plan: ['출장 짜기', '<button type="button" class="btn" id="tr-copy">지난달 불러오기</button><button type="button" class="btn" id="tr-auto">한꺼번에 넣기</button><button type="button" class="btn main" id="tr-fix">이날 확정</button>'], month: ['출장 달력', '<button type="button" class="btn" id="tr-print">인쇄</button>'], block: ['방문 불가', '<button type="button" class="btn main" data-block="">넣기</button>'],
    ask: ['일정 수정 요청', '<button type="button" class="btn main" id="tr-asknew">요청 적기</button><button type="button" class="btn" id="tr-askx">엑셀</button><button type="button" class="btn" id="tr-print">인쇄</button>'],
    log: ['확정 일정표', '<button type="button" class="btn" id="tr-old">옛 출장 자료 넣기</button><button type="button" class="btn" id="tr-hist">바뀐 이력</button><button type="button" class="btn" id="tr-xlsx">엑셀</button><button type="button" class="btn" id="tr-paper-go">인쇄</button>'], home: ['복지사 가정방문', '<button type="button" class="btn" id="tr-print">인쇄</button>'] };
  start(() => {
    const ym = LTC.ui.ym; T.settleAsks(own(), '', store.id); snap();
    const who = VIEW === 'plan' && travelers(ym).length ? `<label class="fsel tr-me"><span>출장자</span>${select(travelers(ym).map((s) => [s.id, s.name]), me || travelers(ym)[0].id, { name: 'tr-me' })}</label>` : '';
    app.innerHTML = `${bar(TOP[VIEW][0], who + TOP[VIEW][1])}${!store.data.clients.length ? empty(`먼저 <a href="${link('clients')}">수급자</a>를 등록하세요.`) : { plan: planView, month: monthView, block: blockView, log: logView, ask: askView, home: homeView }[VIEW](ym)}<dialog id="dlg" aria-labelledby="dlg-title"></dialog>`;
    const nav = app.querySelector('.tr-days'), cur = nav && nav.querySelector('[aria-current]'); if (cur) { nav.scrollLeft = cur.offsetLeft - nav.offsetLeft - nav.clientWidth / 2 + 60; } // 고른 날짜가 보이게
  });

  /* ---- 창 ---- */
  function win(title, body, foot, after) {
    const dlg = document.getElementById('dlg'); if (dlg.open) dlg.close(); dlg.classList.remove('big');
    dlg.innerHTML = `<form method="dialog" class="win tr-win" novalidate><div class="body"><h2 id="dlg-title">${esc(title)}</h2>${body}</div><div class="foot">${foot}<button type="button" class="btn" data-close>닫기</button></div></form>`;
    const form = dlg.querySelector('form'); form.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) dlg.close(); }); form.addEventListener('submit', (e) => e.preventDefault());
    after(form, (n) => form.elements.namedItem(n), dlg); dlg.showModal();
  }
  const SAVE = '<button type="submit" class="btn main">저장</button>';

  /* 방문 시간 고치기. 시각은 이동 시간에서 저절로 나오고, 직접 고친 칸만 그 시각을 쓴다 */
  function openStop(id) {
    const ym = LTC.ui.ym, plan = planOf(me, ym), v = plan.visits.find((x) => x.id === id), C = clientMap(), trips = all(); if (!v) return;
    const s0 = T.dayLine(plan, v.day, C, trips).stops.find((s) => s.visit.id === id), name = (C[v.clientId] || {}).name || '', fix = !!v.confirmedAt, TIMES = ['arrive', 'start', 'end', 'depart'], man = {}, hm = (n) => (n === null ? '' : T.fromMin(n)), dis = fix ? ' disabled' : ''; TIMES.forEach((k) => { man[k] = v[k] || ''; });
    const sv = serviceText(v.clientId, v.day), num = (n) => (n == null ? '' : n), time = (k, l) => `<label class="f">${l}<input type="time" name="${k}" value="${hm(s0[k])}"${dis}></label>`;
    win(`${name} 방문 시간 ${fix ? '보기' : '고치기'}`, `<div class="grid"><label class="f">방문하는 날<input type="date" name="day" value="${v.day}" min="${ym}-01" max="${ym}-${S.lastDay(ym)}"${dis}></label><div class="tr-say" id="tr-say" role="status"></div></div>
      <div class="grid"><label class="f">이동(분)<input type="number" name="driveMin" min="0" max="600" inputmode="numeric" value="${s0.same ? 0 : num(v.driveMin)}" placeholder="${num(s0.known ? s0.drive : plan.drive)}"${fix || s0.same ? ' disabled' : ''}></label><label class="f">기다림(분)<input type="number" name="waitMin" min="0" max="600" inputmode="numeric" value="${num(v.waitMin)}" placeholder="0"${dis}></label>${time('arrive', '도착')}${time('start', '상담 시작')}${time('end', '상담 끝')}${time('depart', '다음 출발')}</div>
      ${fix ? '' : '<p class="hint">시각은 이동 시간에서 저절로 나옵니다. 직접 고친 칸은 그 시각을 쓰고, 비우면 다시 저절로 나옵니다.</p>'}
      ${fix || !(s0.agreed || T.dayRule(own().prefs[v.clientId], v.day) || (s0.start !== null && s0.end !== null && T.timeRule(own().prefs[v.clientId], v.day, s0.start, s0.end))) ? '' : `<label class="check"><input type="checkbox" name="agree"${s0.agreed ? ' checked' : ''}> 방문 조건과 다르지만 협의했음</label>`}
      <h3>할 일 <span class="req">*</span></h3><div class="chips">${T.JOBS.map(([k, l]) => `<label class="check"><input type="checkbox" name="job" value="${k}"${(v.jobs || []).includes(k) ? ' checked' : ''}${dis}> ${l}</label>`).join('')}</div>
      <div class="nt-flow"><div><b>앞에서 온 자료</b><span>이날 급여: ${esc(sv) || '없음'}</span><button type="button" class="link" id="tr-cond">방문 조건</button></div><div><b>이어지는 곳</b><a href="${link('trip?v=log')}">확정 일정표</a><a href="${link('board?g=c-duty')}">업무수행일지</a><a href="${link('board?g=c-consult')}">방문상담</a></div></div>`,
    fix ? '<button type="button" class="btn danger" id="tr-undo">확정 풀기</button>' : `<button type="button" class="btn danger" id="tr-del">이날에서 빼기</button>${SAVE}`, (form, g, dlg) => {
      const n0 = (k) => (g(k).value === '' ? null : Math.max(0, Math.min(600, Math.round(Number(g(k).value) || 0)))), patch = () => Object.assign(g('agree') ? { except: g('agree').checked ? T.ruleKey(own().prefs[v.clientId], v.day) : '' } : {}, { waitMin: n0('waitMin'), driveMin: s0.same ? v.driveMin : n0('driveMin') }, man);
      const say = (s) => { const el = form.querySelector('#tr-say'); el.textContent = fix ? '확정한 방문입니다' : s.state === 'ok' ? '확정할 수 있습니다' : s.notes[0] || ''; el.className = `tr-say ${fix || s.state === 'ok' ? 'ok' : s.state === 'unknown' ? 'todo' : 'over'}`; };
      const draw = (skip) => { const s = T.dayLine(T.editVisit(plan, id, patch()), v.day, C, trips).stops.find((x) => x.visit.id === id); TIMES.forEach((k) => { if (k !== skip) g(k).value = hm(s[k]); }); say(s); };
      say(s0);
      form.addEventListener('input', (e) => { const k = e.target.name; if (TIMES.includes(k)) { man[k] = e.target.value; draw(k); } else if (k === 'driveMin' || k === 'waitMin' || k === 'agree') draw(); });
      form.addEventListener('click', async (e) => {
        if (e.target.id === 'tr-cond') openCond(v.clientId);
        if (e.target.id === 'tr-del') { if (!(await LTC.links.ask({ title: `${name} ${dayText(v.day)} 방문을 뺄까요?`, sections: LTC.links.tripVisit(store.data, v, me), verb: '빼기' }))) return; dlg.close(); savePlan(T.removeVisit(plan, id), `${name} 방문을 뺐습니다. 뒤 순서의 시각을 다시 확인하세요.`); }
        if (e.target.id === 'tr-undo') { dlg.close(); if (await LTC.ui.ask(`${name} ${dayText(v.day)} 확정을 풀까요? 순서와 시각은 그대로 남습니다.`)) savePlan(T.unconfirm(plan, id), '확정을 풀었습니다.'); }
      });
      form.addEventListener('submit', () => {
        const jobs = Array.from(form.querySelectorAll('[name=job]:checked')).map((x) => x.value), to = g('day').value; if (!jobs.length) { toast('할 일을 하나 이상 고르세요.'); return; }
        let next = T.editVisit(plan, id, Object.assign(patch(), { jobs }));
        if (to !== v.day) { const why = !to ? '날짜를 넣어 주세요.' : T.placement(trips, Object.assign({}, plan, { visits: plan.visits.filter((x) => x.id !== id) }), v.clientId, to, C); if (why) { toast(why); return; } next = T.moveVisit(next, id, to, 99); }
        dlg.close(); if (to !== v.day) day = to; savePlan(next, to !== v.day ? `${dayText(to)}로 옮겼습니다.` : '저장했습니다.');
      });
    });
  }

  function openBlock(id, cid) {
    const old = own().blocks.find((b) => b.id === id), b = old || { clientId: cid || '', reason: REASONS[0], from: today(), to: '' }, C = clientMap();
    win(old ? `${(C[b.clientId] || {}).name || ''} 방문 불가 고치기` : '방문 불가 넣기', `<div class="grid"><label class="f">수급자 <span class="req">*</span>${select([['', '수급자 고르기']].concat(store.data.clients.slice().sort(byName).map((c) => [c.id, c.name])), b.clientId, { name: 'clientId' })}</label><label class="f">까닭 <span class="req">*</span>${select(REASONS.map((r) => [r, r]), b.reason, { name: 'reason' })}</label><label class="f">시작일 <span class="req">*</span><input type="date" name="from" value="${b.from}"></label><label class="f">끝일<input type="date" name="to" value="${b.to || ''}"></label></div><p class="hint">아직 입원 중이면 끝일을 비웁니다. 끝일은 방문할 수 없는 마지막 날입니다.</p>
      <div class="nt-flow"><div><b>앞에서 온 자료</b><a href="${link('board?g=c-end')}">종결 관리</a></div><div><b>이어지는 곳</b><a href="${link('trip')}">출장 짜기</a></div></div>`, `${old ? '<button type="button" class="btn danger" id="tr-del">지우기</button>' : ''}${SAVE}`, (form, g, dlg) => {
      form.addEventListener('click', async (e) => { if (e.target.id !== 'tr-del') return; dlg.close(); if (!(await LTC.links.ask({ title: '이 방문 불가를 지울까요?', sections: LTC.links.block(store.data, own().blocks.find((x) => x.id === id) || {}), note: '이 기간에 다시 방문을 넣을 수 있게 됩니다.' }))) return; const t = own(); t.blocks = t.blocks.filter((x) => x.id !== id); keep(); render(); toast('지웠습니다.'); });
      form.addEventListener('submit', () => {
        const x = { id: old ? old.id : store.id(), clientId: g('clientId').value, reason: g('reason').value, from: g('from').value, to: g('to').value }; if (!x.clientId || !x.from) { toast(x.clientId ? '시작일을 넣어 주세요.' : '수급자를 고르세요.'); return; } if (x.to && x.to < x.from) { toast('끝일이 시작일보다 앞섭니다.'); return; }
        const t = own(), n = visitsOf().filter((v) => v.clientId === x.clientId && x.from <= v.day && (!x.to || v.day <= x.to)).length; t.blocks = t.blocks.filter((y) => y.id !== x.id).concat(x); keep(); dlg.close(); render(); toast(n ? `저장했습니다. 이미 넣은 방문 ${n}건과 겹칩니다.` : '저장했습니다.');
      });
    });
  }

  function openCond(cid) {
    const p = own().prefs[cid] || {}, W = [1, 2, 3, 4, 5, 6, 0]; let dates = (p.excluded || []).slice().sort();
    const row = (w) => `<tr><td>${select([['', '–']].concat(W.map((i) => [String(i), DAYS[i]])), w ? String(w.dow) : '', { name: 'w-dow', 'aria-label': '요일' })}</td><td>${select([['가능', '가능'], ['불가', '불가']], w ? w.kind : '가능', { name: 'w-kind', 'aria-label': '가능 또는 불가' })}</td><td><input type="time" name="w-from" aria-label="시작" value="${w ? w.from : ''}"></td><td><input type="time" name="w-to" aria-label="끝" value="${w ? w.to : ''}"></td></tr>`;
    win(`${(clientMap()[cid] || {}).name || ''} 방문 조건`, `<div class="grid"><label class="f">담당 출장자${select([['', '정하지 않음(최근에 다녀온 직원)']].concat(travelers(LTC.ui.ym).map((s) => [s.id, s.name])), own().duty[cid] || '', { name: 'duty' })}</label></div><h3>방문하지 않는 요일</h3><div class="chips">${W.map((i) => `<label class="check"><input type="checkbox" name="off" value="${i}"${(p.blockedDays || []).includes(i) ? ' checked' : ''}> ${DAYS[i]}</label>`).join('')}</div>
      <h3>요일마다 방문할 수 있는 시간</h3><table class="flowlog tr-w" data-sort-keep><thead><tr><th scope="col">요일</th><th scope="col">가능·불가</th><th scope="col">시작</th><th scope="col">끝</th></tr></thead><tbody>${(p.windows || []).concat([null, null]).map(row).join('')}</tbody></table><button type="button" class="btn small" id="tr-more">줄 더하기</button>
      <h3>방문하지 않는 날짜</h3><div class="tr-x"><input type="date" name="xday" aria-label="방문하지 않는 날짜"><button type="button" class="btn small" id="tr-xadd">더하기</button><span id="tr-xs"></span></div>
      <div class="nt-flow"><div><b>이어지는 곳</b><a href="${link('trip')}">출장 짜기</a></div></div>`, SAVE, (form, g, dlg) => {
      const draw = () => { form.querySelector('#tr-xs').innerHTML = dates.map((d) => `<button type="button" class="tagu todo" data-xd="${d}" aria-label="${short(d)} 빼기">${short(d)} ×</button>`).join(''); }; draw();
      form.addEventListener('click', (e) => { const x = e.target.closest('[data-xd]'); if (x) { dates = dates.filter((d) => d !== x.dataset.xd); draw(); } if (e.target.id === 'tr-more') form.querySelector('.tr-w tbody').insertAdjacentHTML('beforeend', row(null)); if (e.target.id === 'tr-xadd') { const d = g('xday').value; if (!d) { toast('방문하지 않는 날짜를 먼저 고르세요.'); g('xday').focus(); return; } if (d && !dates.includes(d)) dates = dates.concat(d).sort(); g('xday').value = ''; draw(); } });
      form.addEventListener('submit', () => {
        const rows = Array.from(form.querySelectorAll('.tr-w tbody tr')).map((tr) => { const q = (n) => tr.querySelector(`[name=${n}]`).value; return { dow: q('w-dow'), kind: q('w-kind'), from: q('w-from'), to: q('w-to') }; }).filter((w) => w.dow !== '' || w.from || w.to);
        if (rows.some((w) => w.dow === '' || !w.from || !w.to || w.from >= w.to)) { toast('요일과 시작, 끝을 모두 넣고, 끝이 시작보다 늦게 해 주세요.'); return; }
        const x = { blockedDays: Array.from(form.querySelectorAll('[name=off]:checked')).map((y) => Number(y.value)), windows: rows.map((w) => Object.assign(w, { dow: Number(w.dow) })), excluded: g('xday').value && !dates.includes(g('xday').value) ? dates.concat(g('xday').value).sort() : dates }, t = own();
        if (x.blockedDays.length || x.windows.length || x.excluded.length) t.prefs[cid] = x; else delete t.prefs[cid]; if (g('duty').value) t.duty[cid] = g('duty').value; else delete t.duty[cid]; keep(); dlg.close(); render(); toast('저장했습니다.');
      });
    });
  }

  /* 방문 약속을 받을 때 전화할 곳: 연락할 분으로 고른 사람, 없으면 적어 둔 번호 모두. 담당 요양보호사도 보인다 */
  function callList(v) {
    const c = store.data.clients.find((x) => x.id === v.clientId) || {}, all1 = LTC.clientFlow.contactsOf(c), l = all1.some((x) => x.call) ? all1.filter((x) => x.call) : all1;
    const care = carers(v.clientId, v.day).map((n) => { const s = store.data.staff.find((x) => x.name === n) || {}; return { name: n, rel: '담당 요양보호사', tel: LTC.phone(s.slipPhone || '') }; }), rows = l.concat(care);
    return `<h3>연락처</h3><ul class="tr-call">${rows.map((x) => `<li><b>${esc(x.name)}</b><span>${esc(x.rel)}</span>${x.tel ? `<a href="tel:${esc(x.tel.replace(/[^\d+]/g, ''))}">${esc(x.tel)}</a>` : '<span>번호 없음</span>'}</li>`).join('') || '<li><span>적어 둔 연락처가 없습니다.</span></li>'}</ul><p class="hint"><a href="${link('clients')}?sel=${encodeURIComponent(v.clientId)}">수급자 기본정보</a>에서 연락처를 고칩니다.</p>`;
  }
  /* 바뀐 이력 */
  const SAY = { none: '약속 전으로', ok: '약속함', change: '바꿔 달라고 함' };
  function openHist() {
    const C = clientMap(), log = (own().log || []).slice().reverse(), acts = Array.from(new Set(log.map((x) => x.act))), ids = Array.from(new Set(log.map((x) => x.staffId).filter(Boolean))), months = Array.from(new Set(log.map((x) => x.at.slice(0, 7))));
    const more = (x) => (x.act === '날짜 옮김' ? `${dayText(x.more)}에서` : x.act === '방문 약속' ? SAY[x.more] || '' : /불가/.test(x.act) ? x.more.split('|').map((y, i) => (i && y ? `${dayText(y)}까지` : y)).filter(Boolean).join(', ') : '');
    win('출장 바뀐 이력', `<div class="tr-popt"><label class="fsel"><span>한 달</span>${select([['', '전체']].concat(months.map((m) => [m, LTC.ui.monthLabel(m)])), '', { name: 'hm' })}</label><label class="fsel"><span>출장자</span>${select([['', '전체']].concat(ids.map((i) => [i, staffName(i)])), '', { name: 'hw' })}</label><label class="fsel"><span>한 일</span>${select([['', '전체']].concat(acts.map((a) => [a, a])), '', { name: 'ha' })}</label><b id="tr-hn"></b></div><div class="scroll tr-hist"></div>`, '', (form, g) => {
      const draw = () => { const l = log.filter((x) => (!g('hm').value || x.at.startsWith(g('hm').value)) && (!g('hw').value || x.staffId === g('hw').value) && (!g('ha').value || x.act === g('ha').value)); form.querySelector('#tr-hn').textContent = `${l.length}건`;
        form.querySelector('.tr-hist').innerHTML = `<table class="bd v2" data-sort-keep><thead><tr><th scope="col">바꾼 때</th><th scope="col">한 일</th><th scope="col">방문일</th><th scope="col">출장자</th><th scope="col">수급자</th><th scope="col">내용</th></tr></thead><tbody>${l.slice(0, 500).map((x) => { const w = x.who.map((i) => (C[i] || {}).name || '지워진 수급자'); return `<tr><td class="nw">${esc(x.at)}</td><td class="nw">${esc(x.act)}</td><td class="nw">${x.day ? dayText(x.day) : ''}</td><td class="nw">${esc(staffName(x.staffId))}</td><td class="l" title="${esc(w.join(', '))}">${esc(w.slice(0, 6).join(', '))}${w.length > 6 ? ` 밖 ${w.length - 6}명` : ''}</td><td>${esc(more(x))}</td></tr>`; }).join('') || none(6, '아직 바꾼 것이 없습니다. 방문을 넣거나 확정하면 여기에 남습니다.')}</tbody></table>`; };
      draw(); form.addEventListener('change', draw);
    });
  }
  function openOk(id, pre) {
    const plan = own().plans.find((p) => p.visits.some((v) => v.id === id)), v = plan && plan.visits.find((x) => x.id === id); if (!v) return;
    win(`${(clientMap()[v.clientId] || {}).name || ''} ${dayText(v.day)} 방문 약속`, `${callList(v)}<h3>약속 <span class="req">*</span></h3><div class="chips" role="radiogroup" aria-label="약속">${sayOf(v) === 'old' ? '<p class="tr-say over">약속한 뒤 날짜나 시각이 바뀌었습니다. 다시 확인하고 저장하세요.</p>' : ''}${CONSENT.map(([k, l]) => `<label class="check"><input type="radio" name="consent" value="${k}"${(pre || v.consent || '') === k ? ' checked' : ''}> ${l}</label>`).join('')}</div>
      <h3>방법</h3><div class="chips" role="radiogroup" aria-label="방법">${['전화', '대면', '기타'].map((l) => `<label class="check"><input type="radio" name="how" value="${l}"${v.consentHow === l ? ' checked' : ''}> ${l}</label>`).join('')}</div><div class="tr-want"${(pre || v.consent) === 'change' ? '' : ' hidden'}><h3>바꿔 달라고 한 내용</h3><label class="f">요청한 날<input type="date" name="askat" max="2099-12-31" value="${(v.consent === 'change' && (own().asks.find((a) => a.visitId === v.id && a.state === 'open') || {}).at) || today()}"></label><label class="f">까닭<input type="text" name="why" maxlength="300" value="${esc(v.consentWhy || '')}"></label><label class="f">가능하다고 한 날과 시간<input type="text" name="want" maxlength="200" value="${esc(v.consentWant || '')}"></label></div><label class="f tr-memo">메모<textarea name="memo" rows="4">${esc(v.consentMemo || '')}</textarea></label>`, SAVE, (form, g, dlg) => {
      form.addEventListener('change', (e) => { if (e.target.name === 'consent') form.querySelector('.tr-want').hidden = e.target.value !== 'change'; });
      form.addEventListener('submit', () => { v.consent = g('consent').value; v.consentFor = v.consent === 'ok' ? `${v.day} ${v.start || ''}` : ''; v.consentWhy = v.consent === 'change' ? g('why').value.trim() : ''; v.consentWant = v.consent === 'change' ? g('want').value.trim() : ''; v.consentHow = g('how').value; v.consentMemo = g('memo').value.trim(); if (v.consent === 'change') { v.consentAt = g('askat').value || today(); const a = own().asks.find((x) => x.visitId === v.id && x.state === 'open' && x.day === v.day); if (a) Object.assign(a, { at: v.consentAt, how: v.consentHow, memo: v.consentMemo }); } keep(); dlg.close(); render(); toast('저장했습니다.'); });
    });
  }

  /* 옛 출장 프로그램에서 받은 파일. 이 브라우저에서만 읽고, 미리 본 뒤 누른 때에만 넣는다 */
  function openOld() {
    let people = [], months = [], entries = [], places = [], seen = null, more = null; const bad = [], staffOf = {}, pick = {};
    win('옛 출장 자료 넣기', `<ol class="tr-how"><li>옛 출장 프로그램에서 받은 파일(수급자, 달 계획, 방문 불가, 장소)을 모두 함께 고릅니다.</li><li>옛 아이디마다 누구인지 직원을 고릅니다.</li><li>아래 숫자를 확인하고 넣습니다.</li></ol><label class="f">파일<input type="file" name="files" accept=".json,.txt" multiple></label><div id="tr-pre" role="status"></div>`, '<button type="submit" class="btn main" disabled>넣기</button>', (form, g, dlg) => {
      const clients = store.data.clients.map((c) => ({ id: c.id, name: c.name, addr: c.addr || '' })), staff = [['', '넣지 않음']].concat(store.data.staff.slice().sort(byName).map((s) => [s.id, s.name]));
      const something = () => !!seen && !!(seen.plans.length || Object.keys(more.prefs).length || more.blocks.length || more.places.length);
      const draw = () => {
        const ids = Array.from(new Set(months.flatMap((m) => m.authors.filter((a) => a.visits.length).map((a) => a.username)))).sort(); seen = T.previewOld(people, months, clients, staffOf, own(), store.id, new Date().toISOString(), pick);
        more = T.previewRules(people, entries, places, seen.match.same, Object.fromEntries(store.data.clients.filter(endOf).map((c) => [c.id, endOf(c)])), own(), store.id);
        const m = seen.match, whys = {}; seen.skipped.forEach((x) => { whys[x.why] = (whys[x.why] || 0) + 1; });
        form.querySelector('#tr-pre').innerHTML = `${bad.length ? `<p class="tr-say over">읽지 못한 파일: ${esc(bad.join(', '))}</p>` : ''}${ids.length ? `<h3>옛 아이디</h3><div class="grid">${ids.map((u) => `<label class="f">${esc(u)}${select(staff, staffOf[u] || '', { name: 'u', 'data-u': u })}</label>`).join('')}</div>` : ''}
          ${people.length ? `<h3>수급자</h3><p>넣을 분 <b>${Object.keys(m.same).length}명</b>, 골라야 하는 분 ${m.unsure.length}명, 우리 명단에 없는 분 ${m.none.length}명</p>${m.none.length ? `<p class="hint">우리 명단에 없어 넣지 않는 분: ${esc(m.none.join(', '))}</p>` : ''}${m.ask.length ? `<h3>이름만 같은 분</h3><p class="hint">주소를 견주어 같은 분이면 표시하세요. 표시하지 않은 분은 넣지 않습니다.</p><table class="flowlog tr-ask" data-sort-keep><thead><tr><th scope="col">이름</th><th scope="col">옛 주소</th><th scope="col">우리 수급자</th></tr></thead><tbody>${m.ask.map((r) => `<tr><th scope="row">${esc(r.name)}</th><td class="l">${esc(r.address)}</td><td class="l">${r.list.length === 1 ? `<label class="check"><input type="checkbox" name="p" data-p="${esc(r.id)}" value="${esc(r.list[0].id)}"${pick[r.id] ? ' checked' : ''} aria-label="${esc(r.name)} 같은 분"> ${esc(r.list[0].addr || '주소 없음')}</label>` : select([['', '넣지 않음']].concat(r.list.map((c) => [c.id, c.addr || '주소 없음'])), pick[r.id] || '', { name: 'p', 'data-p': r.id, 'aria-label': r.name })}</td></tr>`).join('')}</tbody></table>` : ''}` : months.length ? '<p class="hint">수급자 백업 파일도 함께 골라 주세요.</p>' : ''}
          ${seen.plans.length ? `<h3>넣을 계획</h3><table class="flowlog" data-sort-keep><thead><tr><th scope="col">달</th><th scope="col">출장자</th><th scope="col">방문</th><th scope="col">확정</th></tr></thead><tbody>${seen.plans.map((p) => `<tr><td>${p.plan.month}</td><td>${esc(staffName(p.plan.staffId))}</td><td>${p.plan.visits.length}건</td><td>${p.confirmed}건</td></tr>`).join('')}</tbody></table>` : ''}
          ${people.length && (entries.length || Object.keys(more.prefs).length || more.blocks.length || places.length || more.lost) ? `<h3>넣을 방문 조건</h3><ul class="tr-how"><li>방문 조건 ${Object.keys(more.prefs).length}명${more.kept.prefs ? ` (이미 있어 그대로 두는 분 ${more.kept.prefs}명)` : ''}</li><li>방문 불가 ${more.blocks.length}건${more.kept.blocks ? ` (이미 있는 것 ${more.kept.blocks}건)` : ''}</li><li>자주 쓰는 장소 ${more.places.length}곳${more.kept.places ? ` (이미 있는 곳 ${more.kept.places}곳)` : ''}</li>${more.lost ? `<li>수급자를 잇지 못해 넣지 않는 조건·방문 불가 ${more.lost}건</li>` : ''}</ul>` : ''}
          ${Object.keys(whys).length ? `<h3>넣지 않거나 바뀌는 것</h3><ul class="tr-how">${Object.entries(whys).map(([w, n]) => `<li>${esc(w)} ${n}건</li>`).join('')}</ul>` : ''}`;
        form.querySelector('[type=submit]').disabled = !something();
      };
      form.addEventListener('change', async (e) => {
        if (e.target.name === 'u') { staffOf[e.target.dataset.u] = e.target.value; draw(); return; } if (e.target.name === 'p') { pick[e.target.dataset.p] = e.target.type === 'checkbox' && !e.target.checked ? '' : e.target.value; const id = e.target.dataset.p; draw(); form.querySelector(`[data-p="${CSS.escape(id)}"]`).focus(); return; } if (e.target.name !== 'files') return;
        bad.length = 0; for (const file of Array.from(e.target.files)) { let x = null; try { x = T.readOld(JSON.parse(await file.text())); } catch (err) { x = null; } if (!x) bad.push(file.name); else if (x.people) people = x.people; else if (x.entries) entries = entries.concat(x.entries); else if (x.places) places = x.places; else months = months.filter((m) => m.month !== x.month).concat(x); } draw();
      });
      form.addEventListener('submit', () => { if (!something()) return; const t = own(), keys = new Set(seen.plans.map((p) => `${p.plan.month}|${p.plan.staffId}`)); t.plans = t.plans.filter((p) => !keys.has(`${p.month}|${p.staffId}`)).concat(seen.plans.map((p) => p.plan)); Object.assign(t.prefs, more.prefs); t.blocks = t.blocks.concat(more.blocks); t.places = t.places.concat(more.places); keep(); dlg.close(); render(); toast(`출장 계획 ${seen.plans.length}개, 방문 ${seen.plans.reduce((a, p) => a + p.plan.visits.length, 0)}건, 방문 조건 ${Object.keys(more.prefs).length}명, 방문 불가 ${more.blocks.length}건, 장소 ${more.places.length}곳을 넣었습니다.`); });
    });
  }

  /* ---- 단추 ---- */
  async function copyPrev() {
    const ym = LTC.ui.ym, prev = own().plans.find((p) => p.staffId === me && p.month === S.prevMonth(ym)); if (!prev || !prev.visits.length) { toast(`${staffName(me)}의 ${LTC.ui.monthLabel(S.prevMonth(ym))} 출장 계획이 없습니다.`); return; }
    const plan = planOf(me, ym), r = T.copyFromPrev(prev, plan, all(), clientMap(), store.id, (cid) => jobsFor(cid, ym)); if (!r.copied) { toast('새로 넣을 방문이 없습니다.'); return; }
    if (!(await LTC.ui.ask(`지난달 방문 ${r.copied}곳을 같은 날짜와 순서로 넣을까요? 시각은 비어 있습니다.${r.skipped.length ? ` ${r.skipped.length}곳은 ${r.skipped[0].why} 등으로 뺍니다.` : ''}`))) return;
    savePlan(r.plan, `${r.copied}곳을 넣었습니다.`);
  }
  function confirmDay() {
    const plan = planOf(me, LTC.ui.ym), n = T.dayVisits(plan, day); if (!n.length) { toast('이날 갈 분이 없습니다.'); return; } if (n.every((v) => v.confirmedAt)) { toast('이미 모두 확정했습니다.'); return; }
    const r = T.confirmDay(all(), plan, day, clientMap(), new Date().toISOString()), left = r.left.length ? ` 남은 ${r.left.length}곳: ${r.left[0]}` : ''; if (r.done) savePlan(r.plan, `${r.done}곳을 확정했습니다.${left}`); else toast(`확정하지 못했습니다.${left}`);
  }
  function tidy() { const ym = LTC.ui.ym, plan = planOf(me, ym); if (T.dayVisits(plan, day).some((v) => v.confirmedAt)) { toast('확정한 방문이 있는 날은 순서를 바꿀 수 없습니다.'); return; } const next = T.tidyDay(plan, day, clientMap(), own().prefs); if (next === plan) toast('이미 정리되어 있습니다.'); else savePlan(next, '같은 주소와 지역끼리 모았습니다. 시각을 확인하세요.'); }
  /* 넣기: 이름을 누르거나 끌어 놓거나 여러 명을 골라 넣는다. 조건과 다른 날은 협의했는지 묻고, 입원 중이면 퇴원일을 묻는다 */
  async function putMany(ids, to, at) {
    const ym = LTC.ui.ym, C = clientMap(), soft = [], left = []; let plan = planOf(me, ym), n = 0, i = at;
    if (ids.length === 1) { const b = own().blocks.find((x) => T.blockOn([x], ids[0], to)); if (b && b.reason === REASONS[0] && !b.to) { openHome(b, to, at); return; } }
    ids.forEach((cid) => { const why = T.placement(all(), plan, cid, to, C), hard = why && T.placement(all(), plan, cid, to, C, true); if (hard) left.push(`${(C[cid] || {}).name || ''}: ${hard}`); else if (why) soft.push([cid, why]); else { plan = T.insertVisit(plan, to, cid, store.id(), jobsFor(cid, ym), C, i); if (i != null) i += 1; n += 1; } });
    if (soft.length && await LTC.ui.ask(`${soft.length === 1 ? `${C[soft[0][0]].name}: ${soft[0][1]}입니다.` : `방문 조건과 다른 분이 ${soft.length}명 있습니다.`} 협의한 날이면 그대로 넣을까요?`)) soft.forEach(([cid]) => { if (T.placement(all(), plan, cid, to, C, true)) return; plan = T.insertVisit(plan, to, cid, store.id(), jobsFor(cid, ym), C, i, T.ruleKey(own().prefs[cid], to)); if (i != null) i += 1; n += 1; });
    if (n) { sel = sel.filter((id) => !ids.includes(id)); savePlan(plan, ids.length > 1 || left.length ? `${dayText(to)}에 ${n}명을 넣었습니다.${left.length ? ` 못 넣은 ${left.length}명: ${left[0]}` : ''}` : ''); } else if (left.length) toast(left[0]);
  }
  function openHome(b, to, at) {
    const name = (clientMap()[b.clientId] || {}).name || '';
    win(`${name} 퇴원 확인`, `<p>${short(b.from)}부터 입원 중으로 적혀 있습니다. 퇴원했으면 퇴원일을 넣으세요. 퇴원일부터 방문할 수 있습니다.</p><div class="grid"><label class="f">퇴원일 <span class="req">*</span><input type="date" name="out" min="${b.from}" max="${to}"></label></div>`, '<button type="submit" class="btn main">퇴원으로 바꾸고 넣기</button>', (form, g, dlg) => form.addEventListener('submit', () => {
      const d = g('out').value; if (!d || d < b.from || d > to) { toast(`퇴원일은 ${short(b.from)}부터 ${short(to)} 사이로 넣어 주세요.`); return; }
      const t = own(), last = new Date(Date.parse(d + 'T00:00:00Z') - 86400000).toISOString().slice(0, 10); if (last < b.from) t.blocks = t.blocks.filter((x) => x !== b); else b.to = last; keep(); dlg.close(); putMany([b.clientId], to, at);
    }));
  }
  function openAuto() {
    const ym = LTC.ui.ym, plan = planOf(me, ym), C = clientMap(), trips = all(), t = today(), on = new Set(visitsOf(ym).map((v) => v.clientId)), duty = dutyMap(), last = `${ym}-${p2(S.lastDay(ym))}`;
    const wait = poolOf(ym, true).filter((c) => !on.has(c.id) && (!f.region || T.regionOf(c.addr) === f.region)), mine = wait.filter((c) => !duty[c.id] || duty[c.id] === me), W = { sel: sel.slice(), mine: mine.map((c) => c.id), all: wait.map((c) => c.id) }, first = sel.length ? 'sel' : 'mine';
    win('한꺼번에 넣기', `<div class="chips" role="radiogroup" aria-label="넣을 분">${[['sel', '고른 분'], ['mine', `${staffName(me)} 담당 가운데 안 넣은 분`], ['all', '안 넣은 분 모두']].filter(([k]) => k !== 'sel' || sel.length).map(([k, l]) => `<label class="check"><input type="radio" name="who" value="${k}"${k === first ? ' checked' : ''}> ${esc(l)} ${W[k].length}명</label>`).join('')}</div>
      <div class="grid"><label class="f">첫날<input type="date" name="from" min="${ym}-01" max="${last}" value="${t > `${ym}-01` && t <= last ? t : `${ym}-01`}"></label><label class="f">마지막 날<input type="date" name="to" min="${ym}-01" max="${last}" value="${last}"></label><label class="f">하루에 많아도<input type="number" name="max" min="1" max="20" inputmode="numeric" value="${plan.max || 20}"></label><label class="f">기본 이동(분)<input type="number" name="drive" min="0" max="600" inputmode="numeric" value="${plan.drive == null ? '' : plan.drive}"></label></div>
      <label class="check"><input type="checkbox" name="rest" checked> 주말과 공휴일은 빼기</label><p class="hint">같은 지역은 되도록 같은 날에 모읍니다. 끝낼 시각을 넘기거나 방문 조건에 맞지 않는 날에는 넣지 않습니다. 확정한 날은 그대로 둡니다.</p>`, '<button type="submit" class="btn main">넣기</button>', (form, g, dlg) => form.addEventListener('submit', () => {
      const n = (k) => (g(k).value === '' ? null : Math.round(Number(g(k).value))), who = W[g('who').value], dates = T.monthDates(ym).filter((d) => d >= g('from').value && d <= g('to').value && !(g('rest').checked && HOLI(d))); if (!who.length) { toast('넣을 분이 없습니다.'); return; } if (!dates.length) { toast('넣을 수 있는 날이 없습니다. 날짜를 확인하세요.'); return; }
      const r = T.autoAssign(trips, Object.assign({}, plan, { max: Math.max(1, Math.min(20, n('max') || 20)), drive: n('drive') == null ? null : Math.max(0, Math.min(600, n('drive'))) }), who, C, { dates, newId: store.id, jobsOf: (cid) => jobsFor(cid, ym) });
      dlg.close(); if (!r.done) { toast(`넣지 못했습니다. ${(C[r.left[0].clientId] || {}).name}: ${r.left[0].why}`); return; } sel = []; day = (r.plan.visits.find((v) => !plan.visits.some((x) => x.id === v.id)) || {}).day || day; savePlan(r.plan, `${r.done}명을 넣었습니다. 순서와 시각을 확인하세요.`);
      if (r.left.length) win(`넣지 못한 ${r.left.length}명`, `<table class="flowlog tr-ctr" data-sort-keep><thead><tr><th scope="col">수급자</th><th scope="col">까닭</th></tr></thead><tbody>${r.left.map((x) => `<tr><th scope="row">${esc((C[x.clientId] || {}).name || '')}</th><td>${esc(x.why)}</td></tr>`).join('')}</tbody></table>`, '', () => {});
    }));
  }
  function openBest() {
    const plan = planOf(me, LTC.ui.ym), C = clientMap(), trips = all(), r = T.recommend(trips, plan, day, C), why = { need: '이동 시간을 모르는 길이 있습니다. 위의 ‘기본 이동’에 분을 넣으면 추천할 수 있습니다.', none: '방문 조건의 시간을 모두 지키는 순서를 찾지 못했습니다.', same: '지금 순서가 가장 덜 돕니다.' }[r.status]; if (why) { toast(why); return; } if (!r.plan) return;
    const a = T.dayLine(plan, day, C, trips), b = T.dayLine(r.plan, day, C, trips), sum = (l, k) => l.stops.reduce((n, s) => n + (s[k] || 0), 0), tm = (n) => (n === null ? '–' : T.fromMin(n));
    win(`${dayText(day)} 순서 추천`, `<table class="flowlog tr-ctr" data-sort-keep><thead><tr><th scope="col"></th><th scope="col">방문지 사이 이동</th><th scope="col">기다림</th><th scope="col">돌아오는 시각</th></tr></thead><tbody>${[['지금', a], ['추천', b]].map(([l, x]) => `<tr><th scope="row">${l}</th><td>${sum(x, 'drive')}분</td><td>${sum(x, 'waited')}분</td><td>${tm(x.back)}</td></tr>`).join('')}</tbody></table>
      <h3>추천 순서</h3><table class="flowlog tr-ctr" data-sort-keep><thead><tr><th scope="col">순서</th><th scope="col">수급자</th><th scope="col">지역</th><th scope="col">이동</th><th scope="col">상담</th></tr></thead><tbody>${b.stops.map((s, i) => `<tr><td>${i + 1}</td><th scope="row">${esc((s.client || {}).name || '')}</th><td>${esc(T.regionOf((s.client || {}).addr))}</td><td>${s.drive === null ? '–' : `${s.drive}분`}</td><td>${tm(s.start)} ~ ${tm(s.end)}</td></tr>`).join('')}</tbody></table>
      <p class="hint">지난번에 넣은 이동 시간으로 셌습니다.${r.after.guess ? ` 처음 가는 길 ${r.after.guess}곳은 기본 이동 ${Math.max(10, plan.drive)}분으로 봤으니 실제와 다를 수 있습니다.` : ''} 바꾸면 직접 고친 시각은 비워집니다.</p>`, '<button type="submit" class="btn main">이 순서로 바꾸기</button>', (form, g, dlg) => form.addEventListener('submit', () => { dlg.close(); savePlan(r.plan, '추천 순서로 바꿨습니다.'); }));
  }
  function openBreak() {
    const plan = planOf(me, LTC.ui.ym), C = clientMap(), set = T.daySetting(plan, day) || {}, l = T.dayVisits(plan, day), mid = l[Math.max(0, Math.ceil(l.length / 2) - 1)];
    if ((set.breaks || []).length >= 6) { toast('하루에 여섯 번까지 넣을 수 있습니다.'); return; }
    win('식사·휴식 넣기', `<div class="chips" role="radiogroup" aria-label="구분">${['식사', '휴식'].map((k, i) => `<label class="check"><input type="radio" name="kind" value="${k}"${i ? '' : ' checked'}> ${k}</label>`).join('')}</div><div class="grid"><label class="f">언제${select([['', '출발하기 전']].concat(l.map((v, i) => [v.id, `${i + 1}. ${(C[v.clientId] || {}).name || ''} 방문 뒤`])), (mid || {}).id || '', { name: 'after' })}</label><label class="f">시간(분) <span class="req">*</span><input type="number" name="min" min="5" max="240" inputmode="numeric" value="40"></label></div><p class="hint">다음 방문의 도착 시각이 그만큼 늦어집니다. 확정한 방문의 시각은 바뀌지 않습니다.</p>`, SAVE, (form, g, dlg) => form.addEventListener('submit', () => {
      const min = Math.round(Number(g('min').value)); if (!(min >= 5 && min <= 240)) { toast('5분부터 240분까지 넣을 수 있습니다.'); return; } dlg.close(); savePlan(T.setDay(plan, day, { breaks: (set.breaks || []).concat({ after: g('after').value, kind: g('kind').value, min }) }), '넣었습니다.');
    }));
  }
  function openSwap() {
    const ym = LTC.ui.ym, plan = planOf(me, ym), C = clientMap(), from = day, days = T.monthDates(ym).filter((d) => d !== from).map((d) => [d, `${dayText(d)}${T.dayVisits(plan, d).length ? ` · ${T.dayVisits(plan, d).length}곳` : ''}`]);
    win(`${dayText(from)} 방문 날짜 옮기기`, `<div class="chips" role="radiogroup" aria-label="방법">${[['merge', '다른 날과 합치기'], ['swap', '다른 날과 맞바꾸기']].map(([k, l], i) => `<label class="check"><input type="radio" name="how" value="${k}"${i ? '' : ' checked'}> ${l}</label>`).join('')}</div><div class="grid"><label class="f">옮길 날 <span class="req">*</span>${select([['', '날짜 고르기']].concat(days), '', { name: 'to' })}</label></div><p class="hint">합치기는 이날 방문을 모두 그날로 옮깁니다. 확정한 방문이 있으면 먼저 확정을 취소해야 합니다. 맞바꾸면 두 날의 확정과 약속이 풀리고 시각이 비워집니다.</p>`, '<button type="submit" class="btn main">옮기기</button>', (form, g, dlg) => form.addEventListener('submit', async () => {
      const to = g('to').value, how = g('how').value; if (!to) { toast('옮길 날을 고르세요.'); return; } const r = how === 'swap' ? T.swapDays(all(), plan, from, to, C) : T.mergeDays(all(), plan, from, to, C); if (r.why) { toast(r.why); return; } dlg.close();
      const fixed = how === 'swap' ? plan.visits.filter((v) => (v.day === from || v.day === to) && v.confirmedAt).length : 0; if (fixed && !(await LTC.ui.ask(`두 날의 확정 ${fixed}건과 약속이 풀립니다. 맞바꿀까요?`))) return; day = to; savePlan(r.plan, `${dayText(to)}로 옮겼습니다. 순서와 시각을 확인하세요.`);
    }));
  }
  function openPlaces() {
    const row = (p) => `<tr><td><input type="text" name="pn" maxlength="60" aria-label="이름" value="${esc(p.name)}"></td><td><input type="text" name="pa" maxlength="320" aria-label="주소" value="${esc(p.address)}"></td></tr>`;
    win('자주 쓰는 장소', `<table class="flowlog tr-places" data-sort-keep><thead><tr><th scope="col">이름</th><th scope="col">주소</th></tr></thead><tbody>${own().places.concat([{ name: '', address: '' }, { name: '', address: '' }]).map(row).join('')}</tbody></table><button type="button" class="btn small" id="tr-more">줄 더하기</button><p class="hint">이름과 주소를 모두 비우면 목록에서 빠집니다.</p>`, SAVE, (form, g, dlg) => {
      form.addEventListener('click', (e) => { if (e.target.id === 'tr-more') form.querySelector('tbody').insertAdjacentHTML('beforeend', row({ name: '', address: '' })); });
      form.addEventListener('submit', () => { const l = Array.from(form.querySelectorAll('tbody tr')).map((tr) => ({ name: tr.querySelector('[name=pn]').value.trim(), address: tr.querySelector('[name=pa]').value.trim() })).filter((p) => p.name || p.address); if (l.some((p) => !p.name || !p.address)) { toast('이름과 주소를 모두 넣어 주세요.'); return; } own().places = l; keep(); dlg.close(); render(); toast('저장했습니다.'); });
    });
  }
  async function unfixDay() { const plan = planOf(me, LTC.ui.ym), n = T.dayVisits(plan, day).filter((v) => v.confirmedAt).length; if (await LTC.ui.ask(`${dayText(day)} 확정 ${n}건을 취소할까요? 순서와 시각은 그대로 남습니다.`)) savePlan(T.unconfirmDay(plan, day), '확정을 취소했습니다.'); }
  async function clearDay() { if (await LTC.ui.ask(`${dayText(day)} 확정하지 않은 방문의 시각을 비울까요? 이동 시간에서 다시 셉니다.`)) savePlan(T.clearTimes(planOf(me, LTC.ui.ym), day), '시각을 비웠습니다.'); }
  /* 끌어 놓기 */
  let drag = null; const dropAt = (e) => { const d = e.target.closest && e.target.closest('[data-day]'), r = e.target.closest && e.target.closest('[data-drop]'); if (d && d.closest('.tr-days')) return { el: d, day: d.dataset.day, at: null }; if (!r) return null; if (r.dataset.drop === 'end') return { el: r, day, at: null }; const b = r.getBoundingClientRect(), after = e.clientY > b.top + b.height / 2; return { el: r, day, at: Number(r.dataset.drop) + (after ? 1 : 0), after }; };
  const unmark = () => app.querySelectorAll('.drop,.drop-a,.drop-b').forEach((x) => x.classList.remove('drop', 'drop-a', 'drop-b'));
  app.addEventListener('dragstart', (e) => { const x = e.target.closest && e.target.closest('[data-drag]'); if (!x || VIEW !== 'plan') return; const [kind, id] = x.dataset.drag.split('|'); drag = { kind, ids: kind === 'c' && sel.includes(id) ? sel.slice() : [id] }; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', ''); });
  app.addEventListener('dragover', (e) => { if (!drag) return; const p = dropAt(e); unmark(); if (!p) return; e.preventDefault(); p.el.classList.add(p.at === null ? 'drop' : p.after ? 'drop-a' : 'drop-b'); });
  app.addEventListener('dragend', () => { drag = null; unmark(); });
  app.addEventListener('drop', (e) => {
    const p = drag && dropAt(e), x = drag; drag = null; unmark(); if (!p) return; e.preventDefault(); if (x.kind === 'c') { putMany(x.ids, p.day, p.at); return; }
    const ym = LTC.ui.ym, plan = planOf(me, ym), v = plan.visits.find((y) => y.id === x.ids[0]); if (!v) return;
    if (p.day !== v.day) { const why = T.placement(all(), Object.assign({}, plan, { visits: plan.visits.filter((y) => y !== v) }), v.clientId, p.day, clientMap()); if (why) { toast(`${(clientMap()[v.clientId] || {}).name || ''}: ${why}`); return; } savePlan(T.moveVisit(plan, v.id, p.day, 99), `${dayText(p.day)}로 옮겼습니다.`); return; }
    const l = T.dayVisits(plan, day), from = l.findIndex((y) => y.id === v.id), to = p.at === null ? l.length - 1 : p.at > from ? p.at - 1 : p.at; if (l.slice(Math.min(from, to), Math.max(from, to) + 1).some((y) => y.confirmedAt)) { toast('확정한 방문을 넘어 옮길 수 없습니다.'); return; } savePlan(T.moveVisit(plan, v.id, day, to));
  });
  /* 상태 칸: 까닭에 맞는 창을 연다 */
  function openState(id) {
    const plan = planOf(me, LTC.ui.ym), v = plan.visits.find((x) => x.id === id), s = v && T.dayLine(plan, v.day, clientMap(), all()).stops.find((x) => x.visit.id === id), b = v && T.blockOn(own().blocks, v.clientId, v.day); if (!s) return;
    if (!v.confirmedAt && b && s.notes[0] === b.reason) openBlock(b.id); else if (!v.confirmedAt && /요일|날짜/.test(s.notes[0] || '')) openCond(v.clientId); else openStop(id);
  }
  function xlsx() {
    const rows = logRows(LTC.ui.ym); LTC.ui.download(`출장_확정일정표_${LTC.ui.ym}.xlsx`, LTC.sheet.writeXlsx([['방문일', '출장자', '순서', '수급자', '지역', '방문 주소', '이동(분)', '도착', '상담 시작', '상담 끝', '다음 출발', '할 일', '담당 요양보호사', '확정', '방문 약속', '다녀온 기록']].concat(rows.map((v) => [v.day, staffName(v.staffId), v.seq, v.c.name, T.regionOf(v.c.addr), v.c.addr, v.driveMin == null ? '' : v.driveMin, v.arrive, v.start, v.end, v.depart, jobText(v.jobs), carers(v.clientId, v.day).join(', '), v.confirmedAt ? '확정' : '확정 전', sayOf(v) === 'old' ? '다시 약속' : (CONSENT.find(([k]) => k === (v.consent || '')) || ['', ''])[1], v.w.left.length ? '' : '씀'])), '확정 일정표'));
  }
  /* 출장 확정 일정표 (A4). 날짜와 용지를 골라 미리 보고 인쇄한다. 결재란과 합계 줄은 없다 */
  function paperHtml(rows, ym) {
    const by = {}; rows.forEach((v) => { const k = `${v.day}|${v.staffId}`; (by[k] = by[k] || []).push(v); }); const days = Array.from(new Set(rows.map((v) => v.day))), names = Array.from(new Set(rows.map((v) => staffName(v.staffId))));
    return `<h1>출장 확정 일정표</h1><p><span>날짜: ${short(days[0])}${days.length > 1 ? ` ~ ${short(days[days.length - 1])}` : ''} · 출장자: ${esc(names.join(', '))} · 방문 ${rows.length}곳</span><span>기관명: ${esc((store.data.org || {}).name || '')}</span></p>
      ${Object.keys(by).map((k) => { const l = by[k], who = staffName(l[0].staffId), dep = T.fromMin(T.dayLine(planOf(l[0].staffId, ym), l[0].day, {}, own()).depart); return `<div class="tr-pd"><h2>${dayText(l[0].day)} ${esc(who)} · 확정 ${l.length}명 · 출발 ${dep}</h2><table data-sort-keep data-nonum><thead><tr><th>순서</th><th>수급자(담당 요양보호사)</th><th>방문 주소</th><th>이동</th><th>도착</th><th>상담시간</th><th>출발</th></tr></thead><tbody>${l.map((v) => { const c = carers(v.clientId, v.day); return `<tr><td>${v.seq}</td><td>${esc(v.c.name)}${c.length ? `(${esc(c.join(', '))})` : ''}</td><td class="l">${esc(v.c.addr)}</td><td>${v.driveMin == null ? '' : `${v.driveMin}분`}</td><td>${esc(v.arrive)}</td><td>${esc(v.start)} ~ ${esc(v.end)}</td><td>${esc(v.depart)}</td></tr>`; }).join('')}</tbody></table></div>`; }).join('')}`;
  }
  function paper() {
    const ym = LTC.ui.ym, rows = logRows(ym).filter((v) => v.confirmedAt); if (!rows.length) { toast('인쇄할 확정 방문이 없습니다.'); return; }
    const keys = Array.from(new Set(rows.map((v) => `${v.day}|${v.staffId}`))), n = (k) => rows.filter((v) => `${v.day}|${v.staffId}` === k).length, near = keys.filter((k) => k.slice(0, 10) >= today());
    win('출장 확정 일정표 인쇄', `<div class="tr-popt"><label class="fsel"><span>용지</span>${select([['', 'A4 세로'], ['land', 'A4 가로']], '', { name: 'size' })}</label><button type="button" class="btn small" data-pick="all">모두 고르기</button><button type="button" class="btn small" data-pick="none">모두 빼기</button><b id="tr-pn"></b></div>
      <div class="tr-pdays">${keys.map((k) => { const [d, w] = k.split('|'); return `<label class="check"><input type="checkbox" name="pday" value="${k}"${!near.length || near.includes(k) ? ' checked' : ''}> ${dayText(d)} ${esc(staffName(w))} <small>${n(k)}명</small></label>`; }).join('')}</div><div class="tr-sheet"><div class="tr-page"></div></div>`, '<button type="submit" class="btn main">인쇄</button>', (form, g, dlg) => {
      const chosen = () => { const on = new Set(Array.from(form.querySelectorAll('[name=pday]:checked')).map((x) => x.value)); return rows.filter((v) => on.has(`${v.day}|${v.staffId}`)); };
      const draw = () => { const l = chosen(); form.querySelector('.tr-page').innerHTML = l.length ? paperHtml(l, ym) : '<p class="hint">인쇄할 날짜를 고르세요.</p>'; form.querySelector('.tr-page').classList.toggle('land', !!g('size').value); form.querySelector('#tr-pn').textContent = `방문 ${l.length}곳`; form.querySelector('[type=submit]').disabled = !l.length; }; draw();
      form.addEventListener('change', draw); form.addEventListener('click', (e) => { const b = e.target.closest('[data-pick]'); if (!b) return; form.querySelectorAll('[name=pday]').forEach((x) => { x.checked = b.dataset.pick === 'all'; }); draw(); });
      form.addEventListener('submit', () => {
        const l = chosen(), land = !!g('size').value, old = document.getElementById('tr-paper'); if (!l.length) return; if (old) old.remove(); dlg.close();
        app.insertAdjacentHTML('beforeend', `<section id="tr-paper" class="print-only${land ? ' land' : ''}">${paperHtml(l, ym)}</section>`); document.body.classList.add('tr-printing'); window.addEventListener('afterprint', () => document.body.classList.remove('tr-printing'), { once: true }); window.print();
      });
    });
  }
  const goPlan = (d, w) => { LTC.ui.goTo(`${link('trip')}${d ? `?d=${d}${w ? `&w=${encodeURIComponent(w)}` : ''}` : ''}`); };

  app.addEventListener('click', (e) => {
    const b = e.target.closest('[data-day],[data-put],[data-mv],[data-cond],[data-stop],[data-goplan],[data-block],[data-ok],[data-ask],[data-rec],[data-note],[data-brk],#tr-copy,#tr-tidy,#tr-fix,#tr-auto,#tr-best,#tr-brk,#tr-swap,#tr-unfix,#tr-clear,#tr-putsel,#tr-print,#tr-paper-go,#tr-xlsx,#tr-hist,#tr-asknew,#tr-askx,#tr-old'); if (!b || b.closest('dialog')) return; const d = b.dataset;
    if (d.ask) openAsk(d.ask); else if (d.day) { day = d.day; render(); } else if (d.at) goPlan(...d.at.split('|')); else if (d.put) putMany([d.put], day, null); else if (d.brk) { const plan = planOf(me, LTC.ui.ym), l = ((T.daySetting(plan, day) || {}).breaks || []).filter((_, i) => i !== Number(d.brk)); savePlan(T.setDay(plan, day, { breaks: l }), '뺐습니다.'); } else if (d.mv) { const [id, i] = d.mv.split('|'); savePlan(T.moveVisit(planOf(me, LTC.ui.ym), id, day, Number(i))); } else if (d.cond) openCond(d.cond); else if (d.stop) openState(d.stop); else if (d.goplan) goPlan(...d.goplan.split('|')); else if (d.block !== undefined) openBlock(d.block); else if (d.ok) openOk(d.ok); else if (d.rec) openRec(d.rec);
    else if (d.note) { const [cid, type, id] = d.note.split('|'); LTC.notesUI.open('client', cid, type, id); } else ({ 'tr-auto': openAuto, 'tr-best': openBest, 'tr-brk': openBreak, 'tr-swap': openSwap, 'tr-unfix': unfixDay, 'tr-clear': clearDay, 'tr-putsel': () => putMany(sel.slice(), day, null), 'tr-copy': copyPrev, 'tr-tidy': tidy, 'tr-fix': confirmDay, 'tr-print': () => window.print(), 'tr-paper-go': paper, 'tr-xlsx': xlsx, 'tr-hist': openHist, 'tr-asknew': newAsk, 'tr-askx': askXlsx, 'tr-old': openOld })[b.id]();
  });
  app.addEventListener('keydown', (e) => { const td = e.target.matches && e.target.matches('td.bd-click') ? e.target : null; if (td && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); td.click(); } });
  app.addEventListener('input', (e) => { if (e.target.id === 'tr-q') { f.q = e.target.value; if (!e.isComposing) render(); } });
  app.addEventListener('compositionend', (e) => { if (e.target.id === 'tr-q') { f.q = e.target.value; render(); } });
  app.addEventListener('change', (e) => {
    const n = e.target.name || '', v = e.target.value; if (e.target.closest('dialog')) return;
    if (n === 'tr-me') { me = v; sessionStorage.setItem('trip-who', me); day = ''; sel = []; render(); }
    else if (n === 'sel') { sel = e.target.checked ? sel.concat(v) : sel.filter((x) => x !== v); const b = app.querySelector('#tr-putsel'); b.disabled = !sel.length; b.textContent = `고른 ${sel.length}명 넣기`; }
    else if (n === 'selall') { const l = Array.from(app.querySelectorAll('[name=sel]')).map((x) => x.value); sel = e.target.checked ? sel.concat(l.filter((x) => !sel.includes(x))) : sel.filter((x) => !l.includes(x)); render(); }
    else if (n === 'p-origin' || n === 'p-destination') { if (v === '+') { e.target.value = ''; openPlaces(); } else if (v) savePlan(T.setDay(planOf(me, LTC.ui.ym), day, { [n.slice(2)]: v })); } else if (n.startsWith('f-')) { f[n.slice(2)] = v; render(); }
    else if (n.startsWith('d-')) { const k = n.slice(2), plan = planOf(me, LTC.ui.ym), min = v === '' ? null : Math.max(0, Math.min(600, Math.round(Number(v) || 0)));
      if (k === 'drive') savePlan(Object.assign({}, plan, { drive: min })); else if (k === 'origin' && !plan.origin) savePlan(Object.assign({}, plan, { origin: v.trim() })); else savePlan(T.setDay(plan, day, { [k]: k === 'returnMin' ? min : v.trim() })); }
  });
})();
