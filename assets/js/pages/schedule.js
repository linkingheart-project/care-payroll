/* 일정: 월 달력 · 하루 일정 · 수급자별 · 요양보호사별. 화면은 확인만 하고, 누르면 창에서 일정을 넣거나 다녀온 기록을 쓴다 */
(() => {
  const LTC = window.LTC, { store, SERVICES } = LTC, S = LTC.schedule;
  const { app, bar, esc, start, render, select, toast, empty, link } = LTC.ui;
  const VISIT = Object.entries(SERVICES).filter(([, s]) => s.kind === 'visit').map(([k, s]) => [k, s.label]);
  const codes = (svc) => SERVICES[svc].codes.map((c) => [String(c.id), c.label]);
  const codeLabel = (p) => ((SERVICES[p.service] || { codes: [] }).codes.find((c) => String(c.id) === String(p.code)) || {}).label || '';
  const DAYS = ['일', '월', '화', '수', '목', '금', '토'];
  const today = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  const Q = new URLSearchParams(location.search), VIEW = ['day', 'client', 'staff', 'record'].includes(Q.get('v')) ? Q.get('v') : 'month';
  const f = { q: '', svc: '', who: '', state: '', grade: '', range: Q.get('state') ? 'month' : '' };
  if (Q.get('state')) f.state = Q.get('state');
  if (VIEW === 'record') { f.res = Q.get('c') ? '' : 'todo'; f.q = (store.data.clients.find((c) => c.id === Q.get('c')) || {}).name || ''; }
  let day = /^\d{4}-\d{2}-\d{2}$/.test(Q.get('d') || '') ? Q.get('d') : '';

  const plansOf = (ym) => { const m = store.monthOf(ym); if (!Array.isArray(m.plans)) m.plans = []; return m.plans; };
  const hol = (d) => (LTC.attend ? LTC.attend.holiday(d) : '');
  const endOf = (c) => (((c.flow || {}).end || {}).date) || '', isGone = (p) => { const d = endOf(p) || p.leave; return d && d <= today() ? 1 : 0; };
  const byName = (a, b) => isGone(a) - isGone(b) || a.name.localeCompare(b.name, 'ko'); // 종결·퇴사는 뒤에
  const gradeOf = (c) => String((LTC.GRADES.find((g) => g.id === (c || {}).grade) || {}).label || '–').replace('등급', '');
  const shortSvc = (k) => (k === 'bath' ? '목욕' : k === 'family' ? '가족' : k === 'care' ? '요양' : k === 'nurse' ? '간호' : (SERVICES[k] || {}).label || k);
  const dayText = (d) => `${Number(d.slice(5, 7))}.${d.slice(8)} (${DAYS[S.weekday(d)]})`;
  const stateOf = (p, t, clash) => (clash.has(p.id) ? 'over' : p.done ? 'done' : p.date < t ? 'soon' : 'none');
  const box = (name, label, list) => `<label class="fsel${f[name] ? ' on' : ''}"><span>${label}</span>${select(list, f[name], { name: `f-${name}` })}</label>`;
  const STATES = [['', '전체'], ['miss', '기록 없음'], ['clash', '시간 겹침'], ['plan', '예정'], ['done', '기록함']];

  function pick(ym) {
    const t = today(), all = plansOf(ym).slice().sort((a, b) => (a.date + (a.time || '99')).localeCompare(b.date + (b.time || '99'))), clash = S.clashes(all), cl = {}, st = {};
    store.data.clients.forEach((c) => { cl[c.id] = c; }); store.data.staff.forEach((s) => { st[s.id] = s; });
    const names = (p) => [p.staffId, p.staffId2].map((id) => (st[id] || {}).name).filter(Boolean), q = f.q.replace(/\s/g, '');
    const hit = (p) => (!f.svc || p.service === f.svc) && (!f.who || p.staffId === f.who || p.staffId2 === f.who) && (!f.grade || (cl[p.clientId] || {}).grade === f.grade)
      && (!f.state || (f.state === 'clash' ? clash.has(p.id) : S.statusOf(p, t) === f.state));
    const word = (p) => !q || [(cl[p.clientId] || {}).name].concat(names(p)).some((n) => LTC.ui.has(n, q));
    return { t, all, clash, cl, st, names, plans: all.filter((p) => hit(p) && word(p)), hit, q };
  }
  const flags = (x) => { const miss = x.all.filter((p) => S.statusOf(p, x.t) === 'miss').length, c = x.clash.size; return `${miss ? `<a class="tagu soon" href="${link('schedule?v=day')}&state=miss">기록 없음 ${miss}</a>` : ''}${c ? `<a class="tagu over" href="${link('schedule?v=day')}&state=clash">시간 겹침 ${c}</a>` : ''}`; };
  const find = (ph) => `<input type="search" class="find" id="sc-q" data-key="sc-q" placeholder="${ph}" aria-label="찾기" value="${esc(f.q)}">`;
  const whoBox = (x) => box('who', '요양보호사', [['', '전체']].concat(Array.from(new Set(x.all.flatMap((p) => [p.staffId, p.staffId2]).filter((id) => x.st[id]))).map((id) => [id, x.st[id].name]).sort((a, b) => a[1].localeCompare(b[1], 'ko'))));
  const svcBox = () => box('svc', '급여', [['', '전체']].concat(VISIT));

  /* 월 달력: 날마다 급여별 건수. 이름이나 요양보호사로 좁히면 방문을 한 건씩 보여 준다 */
  function monthView(ym, x) {
    const detail = !!(x.q || f.who), W = [1, 2, 3, 4, 5, 6, 0], per = {}; x.plans.forEach((p) => { (per[p.date] = per[p.date] || []).push(p); });
    const cell = (d) => { if (!d) return '<div class="cal-d off" role="gridcell"></div>';
      const list = per[d] || [], kinds = VISIT.map(([k]) => [k, list.filter((p) => p.service === k).length]).filter(([, n]) => n), miss = list.filter((p) => S.statusOf(p, x.t) === 'miss').length, over = list.filter((p) => x.clash.has(p.id)).length;
      const inner = detail ? `${list.slice(0, 4).map((p) => `<span class="sc-one ${stateOf(p, x.t, x.clash)}">${esc(p.time || '미정')} ${esc((x.cl[p.clientId] || {}).name || '')}</span>`).join('')}${list.length > 4 ? `<span class="mut">외 ${list.length - 4}건</span>` : ''}`
        : `${kinds.map(([k, n]) => `<span class="sc-k k-${k}">${shortSvc(k)} ${n}</span>`).join('')}${over ? `<span class="tagu over">겹침 ${over}</span>` : ''}${miss ? `<span class="tagu soon">확인 ${miss}</span>` : ''}`;
      return `<div class="cal-d${d === x.t ? ' today' : ''}" role="gridcell"><button type="button" class="sc-day" data-goday="${d}"><b${S.weekday(d) === 0 || hol(d) ? ' class="sun"' : ''}>${Number(d.slice(8))}${hol(d) ? `<small class="sc-h">${esc(hol(d))}</small>` : ''}${d === x.t ? '<i>오늘</i>' : ''}<span class="sr">일 일정 보기</span></b><span class="sc-in">${inner}</span></button></div>`; };
    return `<div class="bd-bar">${find('수급자, 요양보호사')}${whoBox(x)}${svcBox()}${flags(x)}<b class="bd-n">${x.plans.length}건</b></div>
      <div class="cal sc" role="grid" aria-label="${LTC.ui.monthLabel(ym)} 달력"><div class="cal-h" role="row">${W.map((i) => `<span role="columnheader"${i === 0 ? ' class="sun"' : ''}>${DAYS[i]}</span>`).join('')}</div>${S.weeks(ym, true).map((w) => `<div class="cal-w" role="row">${w.map(cell).join('')}</div>`).join('')}</div>`;
  }

  /* 방문을 하나씩 넣은 월 달력. 한 칸에 다 못 넣으면 '외 n건'을 눌러 그날로 간다 */
  const { cal, chip, pcal, mode, modeBox } = LTC.ui; let one = '';
  const whoTip = (p, x) => `${(x.cl[p.clientId] || {}).name || ''}, ${(SERVICES[p.service] || {}).label || ''}, ${x.names(p).join(', ') || '직원 미정'}`;
  function manyCal(ym, items, word, more) {
    const per = {}; items.forEach((o) => { (per[o.p.date] = per[o.p.date] || []).push(o); });
    return cal(ym, (d) => { const l = per[d] || []; return { day: `data-goday="${d}"`, in: l.slice(0, l.length > 4 ? 3 : 4).map(word).join('') + (l.length > 4 ? `<button type="button" class="cv-more" data-goday="${d}">외 ${l.length - 3}건</button>` : '') + (more ? more(d) : '') }; });
  }
  /* 사람을 고르면 그 사람의 한 달. 빈 날을 누르면 일정을 넣는다 */
  function personCal(ym, x, rows, mine, name, add) {
    if (!rows.length) return '<p class="hint">조건에 맞는 사람이 없습니다.</p>'; if (!rows.some((r) => r.id === one)) one = (rows.find((r) => mine(r).length) || rows[0]).id; const sel = rows.find((r) => r.id === one), l = mine(sel);
    return pcal(rows.map((r) => { const m = mine(r); return [r.id, r.name, `${m.length}회`, m.filter((p) => x.clash.has(p.id) || S.statusOf(p, x.t) === 'miss').length]; }), one, cal(ym, (d) => ({ day: `data-goday="${d}"`, in: l.filter((p) => p.date === d).map((p) => chip(stateOf(p, x.t, x.clash), `${esc(p.time || '미정')} ${esc(name(p))}`, `data-plan="${p.id}"`, whoTip(p, x))).join('') + (add ? `<button type="button" class="cv-add" data-new="${one}|${d}" aria-label="${Number(d.slice(8))}일 일정 넣기">+</button>` : '') }), { label: `${sel.name} ${LTC.ui.monthLabel(ym)}` }));
  }

  /* 하루 일정: 시간 차례. '이달 전체'로 바꾸면 기록 없는 방문을 한꺼번에 볼 수 있다 */
  function dayView(ym, x) {
    const whole = f.range === 'month', list = x.plans.filter((p) => whole || p.date === day), T = (LTC.notes || {}).TYPES || {};
    const docs = (p) => (store.data.notes || []).filter((r) => r.clientId === p.clientId && r.date === p.date).map((r) => (T[r.type] || {}).label).filter(Boolean);
    const rec = (p) => (p.done ? `<span class="cb done"><span>${p.from ? `${esc(p.from)} ~ ${esc(p.to || '')}` : '기록함'}</span><small>${p.diff ? '다르게 제공' : '계획대로'}</small></span>` : p.date < x.t ? '<span class="cb soon"><span>쓰기</span></span>' : '<span class="cb none"><span>예정</span></span>');
    return `<div class="bd-bar"><span class="sc-nav"><button type="button" class="btn small" data-step="-1" aria-label="앞날"${whole ? ' disabled' : ''}>‹</button><input type="date" name="sc-day" value="${day}" aria-label="날짜"${whole ? ' disabled' : ''}><button type="button" class="btn small" data-step="1" aria-label="다음 날"${whole ? ' disabled' : ''}>›</button></span>
        ${box('range', '기간', [['', '하루'], ['month', '이달 전체']])}${find('수급자, 요양보호사')}${box('state', '할 일', STATES)}${svcBox()}${whoBox(x)}${whole ? modeBox('allday') : ''}<b class="bd-n">${list.length}건</b></div>
      ${whole && mode('allday') === 'cal' ? manyCal(ym, list.map((p) => ({ p })), ({ p }) => chip(stateOf(p, x.t, x.clash), `${esc(p.time || '미정')} ${esc((x.cl[p.clientId] || {}).name || '')}`, `data-plan="${p.id}"`, whoTip(p, x))) : `<div class="scroll bd-wrap"><table class="bd v2 sc-t" data-sort-keep><thead><tr>${whole ? '<th scope="col">날짜</th>' : ''}<th scope="col">시간</th><th scope="col">수급자</th><th scope="col">등급</th><th scope="col">급여</th><th scope="col">요양보호사</th><th scope="col">급여기록</th><th scope="col">특이사항</th><th scope="col">그날 본인 서류</th></tr></thead>
        <tbody>${list.map((p) => { const c = x.cl[p.clientId] || {}, d = docs(p); return `<tr>${whole ? `<td class="nw">${dayText(p.date)}</td>` : ''}<td class="nw">${p.time ? `${esc(p.time)} ~ ${S.endText(p)}` : '시간 미정'}${x.clash.has(p.id) ? ' <span class="tagu over">겹침</span>' : ''}</td><th scope="row" class="nw"><a href="${link('clients')}?sel=${encodeURIComponent(p.clientId)}">${esc(c.name || '')}</a></th><td>${esc(gradeOf(c))}</td><td class="nw">${esc((SERVICES[p.service] || {}).label || '')} ${esc(codeLabel(p))}</td><td class="nw">${esc(x.names(p).join(', ') || '직원 미정')}</td><td class="bd-click" tabindex="0" role="button" data-plan="${p.id}">${rec(p)}</td><td class="l">${esc(p.diff && p.why ? p.why + (p.note ? ' / ' : '') : '')}${esc(p.note || '')}</td><td>${d.length ? esc(d.join(', ')) : '–'}</td></tr>`; }).join('') || `<tr class="bd-none"><td colspan="9">${whole ? '조건에 맞는 일정이 없습니다.' : '이날 일정이 없습니다.'}</td></tr>`}</tbody></table></div>`}`;
  }

  const heads = (ym, t) => Array.from({ length: S.lastDay(ym) }, (_, i) => { const d = `${ym}-${String(i + 1).padStart(2, '0')}`, hol = (LTC.attend || { holiday: () => '' }).holiday(d), w = hol ? 0 : S.weekday(d); return { d, cls: `${w === 0 ? 'sun' : w === 6 ? 'sat' : ''}${d === t ? ' now' : ''}`.trim(), th: `<th scope="col" class="${`dd ${w === 0 ? 'sun' : w === 6 ? 'sat' : ''}${d === t ? ' now' : ''}`.trim()}"${hol ? ` title="${esc(hol)}"` : ''}>${i + 1}<small>${DAYS[S.weekday(d)]}</small></th>` }; });
  const COLS = '<colgroup><col style="width:108px"><col style="width:56px"><col style="width:52px"></colgroup>'; // 날짜 칸은 남은 폭을 똑같이 나눈다
  const hour = (p) => (p.time ? String(Number(p.time.slice(0, 2))) : '?');

  /* 수급자별: 한 줄에 한 분, 칸마다 방문 시각 */
  function clientView(ym, x) {
    const H = heads(ym, x.t), hits = x.all.filter(x.hit), has = new Set(x.all.map((p) => p.clientId));
    const rows = store.data.clients.filter((c) => has.has(c.id) || !endOf(c) || endOf(c).slice(0, 7) >= ym).filter((c) => (!f.grade || c.grade === f.grade) && (!x.q || LTC.ui.has(c.name, x.q)) && (!(f.svc || f.state) || hits.some((p) => p.clientId === c.id))).sort(byName);
    return `<div class="bd-bar">${find('수급자')}${box('grade', '등급', [['', '전체']].concat(LTC.GRADES.map((g) => [g.id, g.label])))}${svcBox()}${box('state', '할 일', STATES)}${flags(x)}${modeBox('byclient')}<b class="bd-n">${rows.length}명</b></div>
      ${mode('byclient') === 'cal' ? personCal(ym, x, rows, (c) => hits.filter((p) => p.clientId === c.id), (p) => x.names(p).join(', ') || '직원 미정', true) : `<div class="scroll bd-wrap"><table class="bd v2 sc-g" data-sort-keep>${COLS}<thead><tr><th scope="col" class="bd-name">수급자</th><th scope="col">등급</th><th scope="col">횟수</th>${H.map((h) => h.th).join('')}</tr></thead>
        <tbody>${rows.map((c) => { const mine = hits.filter((p) => p.clientId === c.id); return `<tr><th scope="row" class="bd-name"><a href="${link('clients')}?sel=${encodeURIComponent(c.id)}&tab=staff">${esc(c.name)}</a></th><td>${esc(gradeOf(c))}</td><td class="nw">${mine.length}회</td>${H.map((h) => { const l = mine.filter((p) => p.date === h.d); return `<td class="dd ${h.cls}">${l.map((p) => `<button type="button" class="sc-c ${stateOf(p, x.t, x.clash)}${p.service === 'bath' ? ' bath' : ''}" data-plan="${p.id}" title="${esc(`${p.time || '시간 미정'} ${(SERVICES[p.service] || {}).label} ${x.names(p).join(', ')}`)}">${hour(p)}</button>`).join('') || `<button type="button" class="sc-add" data-new="${c.id}|${h.d}" aria-label="${esc(c.name)} ${Number(h.d.slice(8))}일 일정 넣기">+</button>`}</td>`; }).join('')}</tr>`; }).join('') || `<tr class="bd-none"><td colspan="${H.length + 3}">조건에 맞는 분이 없습니다.</td></tr>`}</tbody></table></div>`}
      <p class="hint bd-legend">${mode('byclient') === 'cal' ? '' : '숫자는 방문을 시작하는 시각입니다. '}초록은 급여기록 있음, 노랑은 기록 없음, 빨강은 시간 겹침, 흰색은 예정입니다.${mode('byclient') === 'cal' ? ' 날짜 칸의 +를' : ' 밑줄은 방문목욕입니다. 빈칸을'} 누르면 일정을 넣습니다.</p>`;
  }

  /* 요양보호사별: 칸마다 그날 찾아가는 수급자 수 */
  function staffView(ym, x) {
    const H = heads(ym, x.t), has = new Set(x.all.flatMap((p) => [p.staffId, p.staffId2]));
    const rows = store.data.staff.filter((s) => has.has(s.id) || ((s.job || 'caregiver') === 'caregiver' && (!s.leave || s.leave.slice(0, 7) >= ym) && (!s.join || s.join.slice(0, 7) <= ym))).filter((s) => !x.q || LTC.ui.has(s.name, x.q)).sort(byName);
    const lost = x.all.filter((p) => !x.st[p.staffId]).length;
    return `<div class="bd-bar">${find('요양보호사')}${flags(x)}${lost ? `<span class="tagu soon">직원 미정 ${lost}</span>` : ''}${modeBox('bystaff')}<b class="bd-n">${rows.length}명</b></div>
      ${mode('bystaff') === 'cal' ? personCal(ym, x, rows, (s) => x.all.filter((p) => p.staffId === s.id || p.staffId2 === s.id), (p) => (x.cl[p.clientId] || {}).name || '', false) : `<div class="scroll bd-wrap"><table class="bd v2 sc-g" data-sort-keep>${COLS}<thead><tr><th scope="col" class="bd-name">요양보호사</th><th scope="col">맡은 분</th><th scope="col">방문</th>${H.map((h) => h.th).join('')}</tr></thead>
        <tbody>${rows.map((s) => { const mine = x.all.filter((p) => p.staffId === s.id || p.staffId2 === s.id); return `<tr><th scope="row" class="bd-name"><a href="${link('staff')}?sel=${encodeURIComponent(s.id)}&tab=work">${esc(s.name)}</a></th><td class="nw">${new Set(mine.map((p) => p.clientId)).size}명</td><td class="nw">${mine.length}회</td>${H.map((h) => { const l = mine.filter((p) => p.date === h.d), k = l.some((p) => x.clash.has(p.id)) ? 'over' : l.some((p) => S.statusOf(p, x.t) === 'miss') ? 'soon' : l.length && l.every((p) => p.done) ? 'done' : 'none'; return `<td class="dd ${h.cls}">${l.length ? `<button type="button" class="sc-c ${k}" data-list="${s.id}|${h.d}" title="${esc(l.map((p) => `${p.time || '시간 미정'} ${(x.cl[p.clientId] || {}).name || ''}`).join(', '))}">${new Set(l.map((p) => p.clientId)).size}</button>` : ''}</td>`; }).join('')}</tr>`; }).join('') || `<tr class="bd-none"><td colspan="${H.length + 3}">조건에 맞는 직원이 없습니다.</td></tr>`}</tbody></table></div>`}
      <p class="hint bd-legend">${mode('bystaff') === 'cal' ? '' : '숫자는 그날 찾아가는 수급자 수입니다. 누르면 그날 방문이 열립니다. '}초록은 모두 기록함, 노랑은 기록 없는 방문 있음, 빨강은 시간 겹침입니다.</p>`;
  }

  /* 급여기록 확인: 청구하기 전에 다녀온 방문의 기록을 정한 시간과 견준다 */
  const mins = (h) => { const m = /^(\d{1,2}):(\d{2})$/.exec(h || ''); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
  function checkOf(p, x) {
    if (x.clash.has(p.id)) return ['over', '시간 겹침', '']; if (!p.done) return ['soon', '기록 없음', '']; if (p.diff) return p.why ? ['done', '다르게 제공', p.why] : ['todo', '다르게 제공', '까닭 없음'];
    const a = mins(p.from), b = mins(p.to), s = mins(p.time), len = Number(p.code) || 0; if (a === null || b === null || s === null) return ['done', '기록 있음', ''];
    const real = (b - a + 1440) % 1440, short = len - real, off = Math.abs(a - s); return short > 0 ? ['todo', `${short}분 짧음`, ''] : off > 30 ? ['todo', `${off}분 ${a > s ? '늦게' : '일찍'} 시작`, ''] : ['done', '기록 있음', ''];
  }
  function recordView(ym, x) {
    const past = x.plans.filter((p) => p.date <= x.t && (p.date < x.t || p.done)).map((p) => ({ p, r: checkOf(p, x) })), n = past.filter((o) => o.r[0] !== 'done').length, list = past.filter((o) => !f.res || (f.res === 'todo') === (o.r[0] !== 'done'));
    return `<div class="bd-bar">${find('수급자, 요양보호사')}${box('res', '결과', [['', '전체'], ['todo', '확인할 것'], ['ok', '기록 있음']])}${svcBox()}${whoBox(x)}${n ? `<span class="tagu soon">확인할 것 ${n}</span>` : ''}${modeBox('record')}<b class="bd-n">${list.length}건</b></div>
      ${mode('record') === 'cal' ? manyCal(ym, list, ({ p, r }) => chip(r[0], `${esc((x.cl[p.clientId] || {}).name || '')} ${esc(r[1])}`, `data-plan="${p.id}"`, `${p.time || ''} ${whoTip(p, x)}`), (d) => { const k = past.filter((o) => o.p.date === d && o.r[0] === 'done').length; return k && f.res !== 'ok' ? `<span class="cv-n0">기록 있음 ${k}</span>` : ''; }) : `<div class="scroll bd-wrap"><table class="bd v2 sc-t" data-sort-keep><thead><tr><th scope="col">날짜</th><th scope="col">수급자</th><th scope="col">급여</th><th scope="col">요양보호사</th><th scope="col">정한 시간</th><th scope="col">급여기록</th><th scope="col">결과</th></tr></thead>
        <tbody>${list.map(({ p, r }) => `<tr><td class="nw">${dayText(p.date)}</td><th scope="row" class="nw"><a href="${link('clients')}?sel=${encodeURIComponent(p.clientId)}">${esc((x.cl[p.clientId] || {}).name || '')}</a></th><td class="nw">${esc((SERVICES[p.service] || {}).label || '')} ${esc(codeLabel(p))}</td><td class="nw">${esc(x.names(p).join(', ') || '직원 미정')}</td><td class="nw">${p.time ? `${esc(p.time)} ~ ${S.endText(p)}` : '시간 미정'}</td><td class="nw">${p.done ? (p.from ? `${esc(p.from)} ~ ${esc(p.to || '')}` : '시각 없음') : '–'}</td><td class="bd-click" tabindex="0" role="button" data-plan="${p.id}"><span class="cb ${r[0]}"><span>${esc(r[1])}</span>${r[2] ? `<small>${esc(r[2])}</small>` : ''}</span></td></tr>`).join('') || `<tr class="bd-none"><td colspan="7">${past.length ? '확인할 기록이 없습니다. 모두 맞습니다.' : '이달에 다녀온 방문이 없습니다.'}</td></tr>`}</tbody></table></div>`}
      <p class="hint bd-legend">기록이 없거나, 정한 시간보다 짧거나, 30분 넘게 다르게 시작한 방문을 확인할 것으로 봅니다. 결과를 누르면 기록 창이 열립니다.</p>`;
  }

  start(() => {
    const ym = LTC.ui.ym, t = today(); if (!day || day.slice(0, 7) !== ym) day = t.slice(0, 7) === ym ? t : `${ym}-01`;
    const x = pick(ym), ready = store.data.clients.length && store.data.staff.length;
    app.innerHTML = `${bar('일정', VIEW === 'record' ? '<button type="button" class="btn" id="sc-print">인쇄</button>' : '<button type="button" class="btn" id="sc-print">인쇄</button><button type="button" class="btn" id="copy-prev">지난달 일정 복사</button><button type="button" class="btn" id="fill-all">기본 일정으로 채우기</button><button type="button" class="btn main" id="add-plan">일정 넣기</button>')}
      ${!ready ? empty(`일정을 넣으려면 먼저 <a href="${link('clients')}">수급자</a>와 <a href="${link('staff')}">직원</a>을 등록하세요.`) : VIEW === 'day' ? dayView(ym, x) : VIEW === 'record' ? recordView(ym, x) : VIEW === 'client' ? clientView(ym, x) : VIEW === 'staff' ? staffView(ym, x) : monthView(ym, x)}
      <dialog id="dlg" aria-labelledby="dlg-title"></dialog>`;
  });

  /* 그날 한 직원의 방문 목록 */
  function openList(sid, d) {
    const x = pick(LTC.ui.ym), list = x.all.filter((p) => p.date === d && (p.staffId === sid || p.staffId2 === sid)), dlg = document.getElementById('dlg');
    if (list.length === 1) { open(list[0].id); return; }
    dlg.classList.remove('big');
    dlg.innerHTML = `<form method="dialog" class="win"><div class="body"><h2 id="dlg-title">${esc((x.st[sid] || {}).name || '')} ${dayText(d)} 방문</h2><table class="flowlog" data-sort-keep><thead><tr><th scope="col">시간</th><th scope="col">수급자</th><th scope="col">급여</th><th scope="col">급여기록</th></tr></thead><tbody>${list.map((p) => `<tr><td class="nw">${p.time ? `${esc(p.time)} ~ ${S.endText(p)}` : '시간 미정'}${x.clash.has(p.id) ? ' <span class="tagu over">겹침</span>' : ''}</td><th scope="row">${esc((x.cl[p.clientId] || {}).name || '')}</th><td>${esc((SERVICES[p.service] || {}).label || '')}</td><td><button type="button" class="link" data-plan="${p.id}">${p.done ? '기록 보기' : p.date < x.t ? '기록 쓰기' : '일정 고치기'}</button></td></tr>`).join('')}</tbody></table></div><div class="foot"><button type="submit" class="btn">닫기</button></div></form>`;
    dlg.showModal();
  }

  function open(id, date, cid) {
    const ym = LTC.ui.ym, plans = plansOf(ym), old = plans.find((p) => p.id === id), dlg = document.getElementById('dlg');
    if (dlg.open) dlg.close();
    const clients = store.data.clients.filter((c) => !endOf(c) || endOf(c).slice(0, 7) >= ym || (old && c.id === old.clientId)).sort(byName), staff = store.data.staff.filter((s) => !s.leave || s.leave.slice(0, 7) >= ym || (old && [old.staffId, old.staffId2].includes(s.id))).sort(byName);
    if (!clients.length || !staff.length) { toast('먼저 수급자와 직원을 등록하세요.'); return; }
    // 새 일정은 그분의 마지막 방문이나 기본 이용 일정에서 급여·시각·직원을 가져온다
    const guess = (c) => { const l = plans.filter((p) => p.clientId === c).slice(-1)[0], r = l || ((store.data.clients.find((y) => y.id === c) || {}).routine || [])[0] || {}; return { time: r.time || '09:00', staffId: r.staffId || '', staffId2: r.staffId2 || '', service: r.service || 'care', code: r.code || '180' }; };
    const first = cid || clients[0].id, p = old || Object.assign({ date: date || (VIEW === 'day' ? day : ym === today().slice(0, 7) ? today() : ym + '-01'), clientId: first }, guess(first));
    const people = [['', '직원 고르기']].concat(staff.map((s) => [s.id, s.name])), name = (clients.find((c) => c.id === p.clientId) || {}).name || '';
    dlg.classList.remove('big');
    const draw = (svc, code) => `<label class="f">급여${select(VISIT, svc, { name: 'service' })}</label><label class="f">제공시간${select(codes(svc), String(code), { name: 'code' })}</label>`;
    dlg.innerHTML = `<form method="dialog" class="win" novalidate><div class="body"><h2 id="dlg-title">${old ? `${esc(name)} ${dayText(p.date)} 급여기록` : '일정 넣기'}</h2>
      <div class="grid"><label class="f">수급자${select(clients.map((c) => [c.id, c.name]), p.clientId, { name: 'clientId' })}</label><label class="f">요양보호사${select(people, p.staffId, { name: 'staffId' })}</label></div>
      <div class="grid" id="svc-box">${draw(p.service, p.code)}</div>
      <div class="grid" id="s2-box"${p.service === 'bath' ? '' : ' hidden'}><label class="f">두 번째 직원${select(people, p.staffId2, { name: 'staffId2' })}</label></div>
      <div class="grid"><label class="f">날짜<input type="date" name="date" value="${esc(p.date)}" min="${ym}-01" max="${ym}-${S.lastDay(ym)}"></label><label class="f">시작 시각<input type="time" name="time" value="${esc(p.time || '')}"></label></div>
      ${old ? `<section class="sc-rec"><h3>다녀온 기록</h3><label class="check"><input type="checkbox" name="done"${p.done ? ' checked' : ''}> 급여를 제공했습니다</label>
        <div class="grid"><label class="f">실제 시작<input type="time" name="from" value="${esc(p.from || '')}"></label><label class="f">실제 끝<input type="time" name="to" value="${esc(p.to || '')}"></label></div>
        <div class="chips" role="radiogroup" aria-label="계획대로 했나">${[['', '계획대로'], ['1', '다르게 제공']].map(([v, l]) => `<label class="check"><input type="radio" name="diff" value="${v}"${(p.diff ? '1' : '') === v ? ' checked' : ''}> ${l}</label>`).join('')}</div>
        <label class="f" id="why-box"${p.diff ? '' : ' hidden'}>다르게 한 사유<textarea name="why" rows="2">${esc(p.why || '')}</textarea></label>
        <label class="f">특이사항<textarea name="note" rows="3">${esc(p.note || '')}</textarea></label></section>
        <div class="nt-flow"><div><b>앞에서 온 자료</b><a href="${link('clients')}?sel=${encodeURIComponent(p.clientId)}&tab=staff">기본 이용 일정</a></div><div><b>이어지는 곳</b><a href="${link('board?g=c-visit')}">급여제공기록</a><a href="${link('services')}">서비스 실적</a></div></div>`
      : `<fieldset class="sc-rep"><legend>이달 말까지 같은 요일마다 넣기</legend><div class="chips">${[1, 2, 3, 4, 5, 6, 0].map((i) => `<label class="check"><input type="checkbox" name="wd" value="${i}"> ${DAYS[i]}</label>`).join('')}</div><p class="hint">고르지 않으면 위 날짜 하루만 넣습니다.</p></fieldset>`}</div>
      <div class="foot">${old ? '<button type="button" class="btn danger" id="p-del">일정 지우기</button>' : ''}<button type="submit" class="btn main">저장</button><button type="button" class="btn" id="p-cancel">닫기</button></div></form>`;
    const form = dlg.querySelector('form'), g = (n) => form.elements.namedItem(n);
    const svcSet = (svc, code) => { form.querySelector('#svc-box').innerHTML = draw(svc, code); form.querySelector('#s2-box').hidden = svc !== 'bath'; };
    form.addEventListener('change', (e) => { const n = e.target.name;
      if (n === 'service') svcSet(e.target.value, codes(e.target.value)[0][0]);
      if (n === 'clientId' && !old) { const y = guess(e.target.value); svcSet(y.service, y.code); g('time').value = y.time; g('staffId').value = y.staffId; g('staffId2').value = y.staffId2; }
      if (n === 'done' && e.target.checked && !g('from').value && g('time').value) { g('from').value = g('time').value; g('to').value = S.endText({ time: g('time').value, code: g('code').value }); }
      if (n === 'diff') form.querySelector('#why-box').hidden = g('diff').value !== '1';
    });
    form.addEventListener('click', async (e) => {
      if (e.target.id === 'p-cancel') dlg.close();
      if (e.target.id === 'p-del') { if (!(await LTC.links.ask({ title: `${(store.data.clients.find((c) => c.id === old.clientId) || {}).name || ''} ${old.date} ${old.time || ''} 일정을 지울까요?`, sections: LTC.links.plan(store.data, ym, old) }))) return; store.monthOf(ym).plans = plans.filter((y) => y.id !== id); store.save(); dlg.close(); render(); toast('일정을 지웠습니다.'); }
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const d = g('date').value, base = { time: g('time').value, clientId: g('clientId').value, staffId: g('staffId').value, staffId2: g('service').value === 'bath' ? g('staffId2').value : '', service: g('service').value, code: g('code').value };
      if (!d || d.slice(0, 7) !== ym) { toast(`${LTC.ui.monthLabel(ym)} 안의 날짜를 넣어 주세요.`); return; }
      const dates = old ? [d] : S.repeatDates(d, Array.from(form.querySelectorAll('[name=wd]:checked')).map((y) => y.value)), rest = old && g('done').checked ? null : resting([base.staffId, base.staffId2], dates); if (rest) { toast(rest); return; }
      if (old) {
        const diff = g('diff').value === '1', why = g('why').value.trim();
        if (g('done').checked && diff && !why) { toast('다르게 제공한 사유를 적어 주세요.'); g('why').focus(); return; }
        Object.assign(old, base, { date: d, done: g('done').checked, from: g('from').value, to: g('to').value, diff, why: diff ? why : '', note: g('note').value.trim() });
      } else {
        if (!dates.length) { toast('고른 요일이 이달 남은 날에 없습니다.'); return; }
        dates.forEach((y) => plans.push(Object.assign({ id: store.id(), date: y, done: false, note: '' }, base)));
      }
      store.save(); dlg.close(); render(); toast(old ? '저장했습니다.' : '일정을 넣었습니다.');
    });
    dlg.showModal();
  }

  async function copyPrev() {
    const ym = LTC.ui.ym, prev = S.prevMonth(ym), src = (store.data.months[prev] || {}).plans || [], plans = plansOf(ym);
    if (!src.length) { toast(`${LTC.ui.monthLabel(prev)}에 넣어 둔 일정이 없습니다.`); return; }
    if (plans.length && !(await LTC.ui.ask(`${LTC.ui.monthLabel(ym)}에 이미 일정 ${plans.length}건이 있습니다. 지난달 일정을 더 넣을까요? 있던 일정은 그대로 둡니다.`))) return;
    const alive = new Map(store.data.clients.map((c) => [c.id, endOf(c)])), gone = new Set(store.data.staff.filter((s) => s.leave && s.leave < `${ym}-01`).map((s) => s.id));
    const next = S.copyMonth(src.filter((p) => alive.has(p.clientId)), ym, store.id).filter((p) => !alive.get(p.clientId) || p.date <= alive.get(p.clientId));
    next.forEach((p) => { if (gone.has(p.staffId)) p.staffId = ''; if (gone.has(p.staffId2)) p.staffId2 = ''; }); const n = freeRest(next); next.forEach((p) => plans.push(p));
    store.save(); render(); toast(`지난달 일정 ${next.length}건을 같은 주·같은 요일로 넣었습니다.${n ? ` 휴직 중인 직원의 ${n}건은 담당을 비웠습니다.` : ''}`);
  }
  /* 그날 휴직 중인 직원에게는 방문을 넣지 않는다 */
  const resting = (ids, dates) => { for (const id of ids.filter(Boolean)) { const s = store.data.staff.find((x) => x.id === id), d = s && dates.find((y) => LTC.leave.pauseOn(s, y)); if (d) return `${s.name} 님은 ${Number(d.slice(5, 7))}월 ${Number(d.slice(8))}일에 휴직 중입니다. 다른 직원을 골라 주세요.`; } return ''; };
  const freeRest = (list) => { let n = 0; list.forEach((p) => { let hit = false; ['staffId', 'staffId2'].forEach((k) => { const s = p[k] && store.data.staff.find((x) => x.id === p[k]); if (s && LTC.leave.pauseOn(s, p.date)) { p[k] = ''; hit = true; } }); if (hit) n += 1; }); return n; };
  /* 모든 수급자의 기본 이용 일정으로 그달을 채운다. 이미 있는 일정은 그대로 둔다 */
  async function fillAll() {
    const ym = LTC.ui.ym, plans = plansOf(ym), have = store.data.clients.filter((c) => (c.routine || []).length); let add = [];
    if (!have.length) { toast('기본 이용 일정을 정한 수급자가 없습니다. 수급자 정보의 ‘배정·일정’에서 먼저 정하세요.'); return; }
    have.forEach((c) => { const end = endOf(c), from = (((c.flow || {}).service || {}).date) || ''; add = add.concat(S.fromRoutine(c.routine, c.id, ym, plans, store.id).filter((p) => (!end || p.date <= end) && (!from || p.date >= from))); });
    if (!add.length) { toast('넣을 일정이 없습니다. 이미 모두 들어 있습니다.'); return; }
    if (!(await LTC.ui.ask(`${LTC.ui.monthLabel(ym)}에 수급자 ${new Set(add.map((p) => p.clientId)).size}명의 일정 ${add.length}건을 넣을까요? 이미 있는 일정은 그대로 둡니다.`))) return;
    const n = freeRest(add); add.forEach((p) => plans.push(p)); store.save(); render(); toast(`일정 ${add.length}건을 넣었습니다.${n ? ` 휴직 중인 직원의 ${n}건은 담당을 비웠습니다.` : ''}`);
  }
  function step(n) {
    const d = new Date(day + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); goDay(d.toISOString().slice(0, 10));
  }
  /* 인쇄: 월 일정표, 1~31일 표, 급여제공기록지(별지 제12호·제13호서식) */
  const PAPER = [['cal', '월 일정표 (기관 전체)'], ['calc', '월 일정표 (수급자)'], ['cals', '월 일정표 (요양보호사)'], ['grid', '수급자별 1~31일'], ['grids', '요양보호사별 1~31일'], ['care', '방문요양 제공기록지'], ['bath', '방문목욕 제공기록지']];
  function openPaper() {
    const P = LTC.papers, D = store.data, months = Object.keys(D.months || {}).filter((m) => ((D.months[m] || {}).plans || []).length || LTC.arch.at('visits', m)).sort().reverse(), kind = { client: 'grid', staff: 'grids', record: 'care' }[VIEW] || 'cal';
    const plans = (v) => ((D.months[v.ym] || {}).plans || []), isS = (v) => v.kind === 'cals', fit = (v) => plans(v).filter((p) => (v.kind === 'bath' ? p.service === 'bath' : v.kind === 'care' ? p.service !== 'bath' : true));
    const people = (v) => { const ids = new Set(fit(v).flatMap((p) => (isS(v) ? [p.staffId, p.staffId2] : [p.clientId]))); return (isS(v) ? D.staff : D.clients).filter((x) => ids.has(x.id)).sort(byName); };
    LTC.print.open({ title: '일정 인쇄', back: (v) => v.kind === 'care' || v.kind === 'bath', start: { kind, ym: months.includes(LTC.ui.ym) ? LTC.ui.ym : months[0], who: '' },
      fields: (v) => [['kind', '종류', PAPER], ['ym', '달', (months.length ? months : [LTC.ui.ym]).map((m) => [m, LTC.ui.monthLabel(m)])]].concat(['calc', 'cals', 'care', 'bath'].includes(v.kind) ? [['who', isS(v) ? '요양보호사' : '수급자', [['', '전체']].concat(people(v).map((p) => [p.id, p.name]))]] : []),
      jobs: (v) => { if (!fit(v).length) return []; const l = people(v).filter((p) => !v.who || p.id === v.who); return v.kind === 'cal' ? [() => P.monthCal(D, v.ym, 'c', '')] : v.kind === 'grid' || v.kind === 'grids' ? [() => P.dayGrid(D, v.ym, v.kind === 'grid' ? 'c' : 's')] : v.kind === 'care' ? l.map((c) => () => P.careSheets(c, v.ym, D).join(v.back ? P.back('care') : '') + (v.back ? P.back('care') : '')) : v.kind === 'bath' ? l.map((c) => () => P.bathSheets(c, v.ym, D).join(v.back ? P.back('bath') : '') + (v.back ? P.back('bath') : '')) : l.map((p) => () => P.monthCal(D, v.ym, isS(v) ? 's' : 'c', p.id)); },
      wait: (v) => (LTC.arch.waiting('visits', v.ym) && !LTC.arch.failed('visits', v.ym) ? LTC.arch.get('visits', v.ym) : null),
      none: (v) => LTC.arch.failed('visits', v.ym) ? `${LTC.ui.monthLabel(v.ym)} 기록을 서버에서 불러오지 못했습니다. 인터넷과 로그인을 확인해 주세요.` : `${LTC.ui.monthLabel(v.ym)}에 ${v.kind === 'bath' ? '방문목욕 ' : ''}일정이 없습니다. 다른 달을 골라 주세요.` });
  }
  function goDay(d) { const was = LTC.ui.ym; day = d; if (d.slice(0, 7) === was) { render(); return; } LTC.ui.goMonth(d.slice(0, 7)); }

  app.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pcal], [data-goday], [data-plan], [data-new], [data-list], [data-step], #add-plan, #copy-prev, #fill-all, #sc-print');
    if (!b) return;
    const d = b.dataset;
    if (d.pcal !== undefined) { one = d.pcal; render(); return; }
    if (b.id === 'add-plan') open('', ''); else if (b.id === 'copy-prev') copyPrev(); else if (b.id === 'fill-all') fillAll(); else if (b.id === 'sc-print') openPaper();
    else if (d.plan) open(d.plan); else if (d.new) { const [c, at] = d.new.split('|'); open('', at, c); } else if (d.list) openList(...d.list.split('|')); else if (d.step) step(Number(d.step)); else if (d.goday) location.href = `${link('schedule?v=day')}&d=${d.goday}`;
  });
  app.addEventListener('keydown', (e) => { const td = e.target.closest && e.target.closest('td[data-plan]'); if (td && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); open(td.dataset.plan); } });
  app.addEventListener('input', (e) => { if (e.target.id === 'sc-q') { f.q = e.target.value; if (!e.isComposing) render(); } });
  app.addEventListener('compositionend', (e) => { if (e.target.id === 'sc-q') { f.q = e.target.value; render(); } });
  app.addEventListener('change', (e) => { const n = e.target.name || ''; if (n === 'sc-day') { const v = e.target.value; if (v) goDay(v); } else if (n.startsWith('f-')) { f[n.slice(2)] = e.target.value; render(); } });
})();
