/* 서비스: 오늘 방문 · 일정 짜기(월 달력, 수급자별, 요양보호사별) · 급여제공기록(빠진 기록, 일정과 다른 기록, 청구 전 점검, 기록지 드리기). 화면은 확인만 하고, 누르면 창에서 일정을 넣거나 다녀온 기록을 쓴다 */
(() => {
  const LTC = window.LTC, { store, SERVICES } = LTC, S = LTC.schedule;
  const { app, bar, esc, start, render, select, toast, empty, link } = LTC.ui;
  const VISIT = Object.entries(SERVICES).filter(([, s]) => s.kind === 'visit').map(([k, s]) => [k, s.label]);
  const codes = (svc) => SERVICES[svc].codes.map((c) => [String(c.id), c.label]);
  const codeLabel = (p) => ((SERVICES[p.service] || { codes: [] }).codes.find((c) => String(c.id) === String(p.code)) || {}).label || '';
  const DAYS = ['일', '월', '화', '수', '목', '금', '토'];
  const today = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  const P = LTC.precheck, PU = LTC.planUI, Q = new URLSearchParams(location.search), VIEW = ['day', 'client', 'staff', 'record', 'miss', 'give', 'check', 'hand'].includes(Q.get('v')) ? Q.get('v') : 'month';
  const f = { q: '', svc: '', who: '', state: '', grade: '', range: Q.get('state') ? 'month' : '' };
  if (Q.get('state')) f.state = Q.get('state');
  const FROM = (store.data.clients.concat(store.data.staff).find((x) => x.id === Q.get('c')) || {}).name || ''; // 한 사람을 보다가 온 때
  if (['check', 'record', 'miss', 'give', 'hand'].includes(VIEW) || (['client', 'staff'].includes(VIEW) && LTC.ui.mode(`by${VIEW}`) === 'list')) f.q = FROM;
  if (VIEW === 'check') f.lv = ''; if (VIEW === 'record') f.res = FROM ? '' : 'todo'; if (VIEW === 'give') f.res = '';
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
  const flags = (x) => { const miss = x.all.filter((p) => S.statusOf(p, x.t) === 'miss').length, c = x.clash.size; return `${miss ? `<a class="tagu soon" href="${link('schedule?v=miss')}">기록 없음 ${miss}</a>` : ''}${c ? `<a class="tagu over" href="${link('schedule?v=day')}&state=clash">시간 겹침 ${c}</a>` : ''}`; };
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
    if (!rows.length) return '<p class="hint">조건에 맞는 사람이 없습니다.</p>'; if (!one && rows.some((r) => r.id === Q.get('c'))) one = Q.get('c'); if (!rows.some((r) => r.id === one)) one = (rows.find((r) => mine(r).length) || rows[0]).id; const sel = rows.find((r) => r.id === one), l = mine(sel);
    const wrap = (html, line) => (line ? html.replace('</nav>', `</nav><div class="pc-r">${line}`).replace(/<\/div>$/, '</div></div>') : html);
    return wrap(pcal(rows.map((r) => { const m = mine(r); return [r.id, r.name, `${m.length}회`, m.filter((p) => x.clash.has(p.id) || S.statusOf(p, x.t) === 'miss').length]; }), one, cal(ym, (d) => ({ day: `data-goday="${d}"`, in: l.filter((p) => p.date === d).map((p) => chip(stateOf(p, x.t, x.clash), `${esc(p.time || '미정')} ${esc(name(p))}`, `data-plan="${p.id}"`, whoTip(p, x))).join('') + (add ? `<button type="button" class="cv-add" data-new="${one}|${d}" aria-label="${Number(d.slice(8))}일 일정 넣기">+</button>` : '') }), { label: `${sel.name} ${LTC.ui.monthLabel(ym)}` })), add ? PU.limitLine(sel.id, ym) : '');
  }

  /* 하루 일정: 시간 차례. '이달 전체'로 바꾸면 기록 없는 방문을 한꺼번에 볼 수 있다 */
  function dayView(ym, x) {
    const whole = f.range === 'month', list = x.plans.filter((p) => whole || p.date === day), T = (LTC.notes || {}).TYPES || {};
    const docs = (p) => (store.data.notes || []).filter((r) => r.clientId === p.clientId && r.date === p.date).map((r) => (T[r.type] || {}).label).filter(Boolean);
    const rec = (p) => (p.done ? `<span class="cb done"><span>${p.from ? `${esc(p.from)} ~ ${esc(p.to || '')}` : '기록함'}</span><small>${p.diff ? '다르게 제공' : '계획대로'}</small></span>` : p.date < x.t ? '<span class="cb soon"><span>쓰기</span></span>' : p.date === x.t ? '<span class="cb todo"><span>쓰기</span></span>' : '<span class="cb none"><span>예정</span></span>');
    const sheet = (p) => `data-vrec="${p.date.slice(0, 7)}|${p.id}"`; // 다녀온 방문과 오늘 방문은 기록지, 앞으로 갈 방문은 일정이 열린다
    return `<div class="bd-bar"><span class="sc-nav"><button type="button" class="btn small" data-step="-1" aria-label="앞날"${whole ? ' disabled' : ''}>‹</button><input type="date" name="sc-day" value="${day}" aria-label="날짜"${whole ? ' disabled' : ''}><button type="button" class="btn small" data-step="1" aria-label="다음 날"${whole ? ' disabled' : ''}>›</button></span>
        ${box('range', '기간', [['', '하루'], ['month', '이달 전체']])}${find('수급자, 요양보호사')}${box('state', '할 일', STATES)}${svcBox()}${whoBox(x)}${whole ? modeBox('allday') : ''}<b class="bd-n">${list.length}건</b></div>
      ${whole && mode('allday') === 'cal' ? manyCal(ym, list.map((p) => ({ p })), ({ p }) => chip(stateOf(p, x.t, x.clash), `${esc(p.time || '미정')} ${esc((x.cl[p.clientId] || {}).name || '')}`, sheet(p), whoTip(p, x))) : `<div class="scroll bd-wrap"><table class="bd v2 sc-t" data-sort-keep><thead><tr>${whole ? '<th scope="col">날짜</th>' : ''}<th scope="col">시간</th><th scope="col">수급자</th><th scope="col">등급</th><th scope="col">급여</th><th scope="col">요양보호사</th><th scope="col">급여기록</th><th scope="col">특이사항</th><th scope="col">그날 본인 서류</th></tr></thead>
        <tbody>${list.map((p) => { const c = x.cl[p.clientId] || {}, d = docs(p); return `<tr>${whole ? `<td class="nw">${dayText(p.date)}</td>` : ''}<td class="nw bd-click" tabindex="0" role="button" data-plan="${p.id}" title="일정 고치기">${p.time ? `${esc(p.time)} ~ ${S.endText(p)}` : '시간 미정'}${x.clash.has(p.id) ? ' <span class="tagu over">겹침</span>' : ''}</td><th scope="row" class="nw"><a href="${link('clients')}?sel=${encodeURIComponent(p.clientId)}">${esc(c.name || '')}</a></th><td>${esc(gradeOf(c))}</td><td class="nw">${esc((SERVICES[p.service] || {}).label || '')} ${esc(codeLabel(p))}</td><td class="nw">${esc(x.names(p).join(', ') || '직원 미정')}</td><td class="bd-click" tabindex="0" role="button" ${sheet(p)}>${rec(p)}</td><td class="l">${esc(p.diff && p.why ? p.why + (p.note ? ' / ' : '') : '')}${esc(p.note || '')}</td><td>${d.length ? esc(d.join(', ')) : '–'}</td></tr>`; }).join('') || `<tr class="bd-none"><td colspan="9">${whole ? '조건에 맞는 일정이 없습니다.' : '이날 일정이 없습니다. 위의 일정 넣기로 넣거나 일정 짜기에서 한 달을 채우세요.'}</td></tr>`}</tbody></table></div>`}
      <p class="hint bd-legend">급여기록 칸을 누르면 기록지를 쓰고, 시간을 누르면 일정을 고칩니다.</p>`;
  }

  const heads = (ym, t) => Array.from({ length: S.lastDay(ym) }, (_, i) => { const d = `${ym}-${String(i + 1).padStart(2, '0')}`, hol = (LTC.attend || { holiday: () => '' }).holiday(d), w = hol ? 0 : S.weekday(d); return { d, cls: `${w === 0 ? 'sun' : w === 6 ? 'sat' : ''}${d === t ? ' now' : ''}`.trim(), th: `<th scope="col" class="${`dd ${w === 0 ? 'sun' : w === 6 ? 'sat' : ''}${d === t ? ' now' : ''}`.trim()}"${hol ? ` title="${esc(hol)}"` : ''}>${i + 1}<small>${DAYS[S.weekday(d)]}</small></th>` }; });
  const COLS = '<colgroup><col style="width:108px"><col style="width:56px"><col style="width:52px"></colgroup>'; // 날짜 칸은 남은 폭을 똑같이 나눈다
  const hour = (p) => (p.time ? String(Number(p.time.slice(0, 2))) : '?');

  /* 수급자별: 한 줄에 한 분, 칸마다 방문 시각 */
  const leftCell = (z) => (!z ? '–' : z.over ? `<b class="lim-x">${LTC.fmt(z.over)} 초과</b>` : `<b class="lim-o">${LTC.fmt(z.left)}</b>`);
  function clientView(ym, x) {
    const lim = PU.limits(ym), H = heads(ym, x.t), hits = x.all.filter(x.hit), has = new Set(x.all.map((p) => p.clientId)), on = LTC.clientFlow.usedIn(store.data, ym, { today: x.t });
    const rows = store.data.clients.filter((c) => has.has(c.id) || on(c)).filter((c) => (!f.grade || c.grade === f.grade) && (!x.q || LTC.ui.has(c.name, x.q)) && (!(f.svc || f.state) || hits.some((p) => p.clientId === c.id))).sort(byName);
    return `<div class="bd-bar">${find('수급자')}${box('grade', '등급', [['', '전체']].concat(LTC.GRADES.map((g) => [g.id, g.label])))}${svcBox()}${box('state', '할 일', STATES)}${flags(x)}${modeBox('byclient')}<b class="bd-n">${rows.length}명</b></div>
      ${mode('byclient') === 'cal' ? personCal(ym, x, rows, (c) => hits.filter((p) => p.clientId === c.id), (p) => x.names(p).join(', ') || '직원 미정', true) : `<div class="scroll bd-wrap"><table class="bd v2 sc-g" data-sort-keep>${COLS.replace('</colgroup>', '<col style="width:104px"></colgroup>')}<thead><tr><th scope="col" class="bd-name">수급자</th><th scope="col">등급</th><th scope="col">횟수</th><th scope="col">한도 잔액</th>${H.map((h) => h.th).join('')}</tr></thead>
        <tbody>${rows.map((c) => { const mine = hits.filter((p) => p.clientId === c.id); return `<tr><th scope="row" class="bd-name"><a href="${link('clients')}?sel=${encodeURIComponent(c.id)}&tab=staff">${esc(c.name)}</a></th><td>${esc(gradeOf(c))}</td><td class="nw">${mine.length}회</td><td class="r nw"${lim[c.id] ? ` title="월 한도액 ${LTC.fmt(lim[c.id].limit)}원, ${lim[c.id].from === 'claim' ? '청구한 금액' : '짜 둔 일정'} ${LTC.fmt(lim[c.id].used)}원"` : ''}>${leftCell(lim[c.id])}</td>${H.map((h) => { const l = mine.filter((p) => p.date === h.d); return `<td class="dd ${h.cls}">${l.map((p) => `<button type="button" class="sc-c ${stateOf(p, x.t, x.clash)}${p.service === 'bath' ? ' bath' : ''}" data-plan="${p.id}" title="${esc(`${p.time || '시간 미정'} ${(SERVICES[p.service] || {}).label} ${x.names(p).join(', ')}`)}">${hour(p)}</button>`).join('') || `<button type="button" class="sc-add" data-new="${c.id}|${h.d}" aria-label="${esc(c.name)} ${Number(h.d.slice(8))}일 일정 넣기">+</button>`}</td>`; }).join('')}</tr>`; }).join('') || `<tr class="bd-none"><td colspan="${H.length + 4}">조건에 맞는 분이 없습니다.</td></tr>`}</tbody></table></div>`}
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
    if (x.clash.has(p.id)) return ['over', '시간 겹침', '']; if (!p.done) return ['soon', '기록 없음', '']; if (p.diff && !p.why) return ['todo', '다르게 제공', '사유 없음'];
    const b0 = (x.bad || {})[p.id]; if (!b0 && p.af && !p.diff) return [LTC.careRec.has(p) ? 'done' : 'todo', LTC.careRec.has(p) ? '기록 있음' : '한 일 없음', '청구 시각']; if (b0) return [b0.lv === 'over' ? 'over' : 'todo', P.RULES[b0.rule][0], b0.why ? P.WHY[b0.why][0] : '']; if (p.diff) return ['done', '다르게 제공', p.why];
    const a = mins(p.from), b = mins(p.to), s = mins(p.time), len = Number(p.code) || 0; if (a === null || b === null || s === null) return ['done', '기록 있음', ''];
    const real = (b - a + 1440) % 1440, short = len - real, off = Math.abs(a - s); return short > 0 ? ['todo', `${short}분 짧음`, ''] : off > 30 ? ['todo', `${off}분 ${a > s ? '늦게' : '일찍'} 시작`, ''] : ['done', '기록 있음', ''];
  }
  function recordView(ym, x, miss) {
    const cv = P.pairs(store.data, ym), sayCv = (p) => { const z = cv.of.get(p.id); return !z ? '–' : !z.c ? '<span class="neg">청구 없음</span>' : `<span${z.state === 'same' ? '' : ' class="neg"'}>${esc(z.c.start)} ~ ${esc(z.c.end)}</span>${z.c.bad ? '<small class="neg">심사불능</small>' : ''}`; }, whoOf = (p) => `${esc(x.names(p).join(', ') || '직원 미정')}${p.sid0 ? `<small class="hint">정한 직원 ${esc((x.st[p.sid0] || {}).name || '')}</small>` : ''}${p.ex ? '<small class="hint">계획에 없던 방문</small>' : ''}`; x.bad = {}; P.all(store.data, ym, x.t).forEach((o) => o.ids.forEach((id) => { if (!x.bad[id]) x.bad[id] = o; }));
    const past = x.plans.filter((p) => p.date <= x.t && (p.date < x.t || p.done)).map((p) => ({ p, r: checkOf(p, x) })).filter(({ p, r }) => (miss ? !p.done : p.done || r[0] === 'over')), left = miss ? 0 : x.plans.filter((p) => S.statusOf(p, x.t) === 'miss').length, open = (p) => (miss ? `data-vrec="${ym}|${p.id}"` : `data-plan="${p.id}"`), n = past.filter((o) => o.r[0] !== 'done').length, list = past.filter((o) => miss || !f.res || (f.res === 'todo') === (o.r[0] !== 'done'));
    return `<div class="bd-bar">${find('수급자, 요양보호사')}${miss ? '' : box('res', '결과', [['', '전체'], ['todo', '확인할 것'], ['ok', '기록 있음']])}${svcBox()}${whoBox(x)}${LTC.recFillUI ? LTC.recFillUI.btn(ym, '', true) : ''}${n && !miss ? `<span class="tagu soon">확인할 것 ${n}</span>` : ''}${left ? `<a class="tagu soon" href="${link('schedule?v=miss')}">빠진 기록 ${left}</a>` : ''}${modeBox('record')}<b class="bd-n">${list.length}건</b></div>
      ${mode('record') === 'cal' ? manyCal(ym, list, ({ p, r }) => chip(r[0], `${miss ? esc(p.time || '미정') + ' ' : ''}${esc((x.cl[p.clientId] || {}).name || '')}${miss ? '' : ` ${esc(r[1])}`}`, open(p), `${p.time || ''} ${whoTip(p, x)}`), (d) => { const k = past.filter((o) => o.p.date === d && o.r[0] === 'done').length; return k && f.res !== 'ok' ? `<span class="cv-n0">기록 있음 ${k}</span>` : ''; }) : `<div class="scroll bd-wrap"><table class="bd v2 sc-t" data-sort-keep><thead><tr><th scope="col">날짜</th><th scope="col">수급자</th><th scope="col">급여</th><th scope="col">요양보호사</th><th scope="col">정한 시간</th><th scope="col">급여기록</th>${cv.has ? '<th scope="col">청구한 시각</th>' : ''}<th scope="col">결과</th></tr></thead>
        <tbody>${list.map(({ p, r }) => `<tr><td class="nw">${dayText(p.date)}</td><th scope="row" class="nw"><a href="${link('clients')}?sel=${encodeURIComponent(p.clientId)}">${esc((x.cl[p.clientId] || {}).name || '')}</a></th><td class="nw">${esc((SERVICES[p.service] || {}).label || '')} ${esc(codeLabel(p))}</td><td class="nw">${whoOf(p)}</td><td class="nw">${p.time ? `${esc(p.time)} ~ ${S.endText(p)}` : '시간 미정'}</td><td class="nw">${p.done ? (p.from ? `${esc(p.from)} ~ ${esc(p.to || '')}` : '시각 없음') : '–'}</td>${cv.has ? `<td class="nw">${sayCv(p)}</td>` : ''}<td class="bd-click" tabindex="0" role="button" ${open(p)}><span class="cb ${r[0]}"><span>${miss ? '쓰기' : esc(r[1])}</span>${r[2] ? `<small>${esc(r[2])}</small>` : ''}</span></td></tr>`).join('') || `<tr class="bd-none"><td colspan="${cv.has ? 8 : 7}">${past.length ? '확인할 기록이 없습니다. 모두 맞습니다.' : miss ? '빠진 기록이 없습니다. 다녀온 방문을 모두 적었습니다.' : '이달에 기록한 방문이 없습니다.'}</td></tr>`}</tbody></table></div>`}
      <p class="hint bd-legend">${miss ? `날짜가 지났는데 급여기록이 없는 방문입니다. 누르면 기록지를 씁니다.${cv.has ? '' : ` <a href="${link('claims')}">청구내역상세를 올리면</a> 그 시각으로 한꺼번에 채울 수 있습니다.`}` : '정한 시간보다 짧거나, 30분 넘게 다르게 시작했거나, 고시 규칙에 어긋난 방문을 확인할 것으로 봅니다. 결과를 누르면 기록 창이 열립니다.'}</p>`;
  }

  /* 기록지 드리기: 손으로 쓴 기록지를 주마다 드린 날과 받은 분 서명 */
  function giveView(ym, x) {
    const R = LTC.careRec, all = R.toGive(store.data, ym, x.t), weeks = [...new Set(all.map((o) => o.week))].sort(), md = (d) => `${Number(d.slice(5, 7))}.${d.slice(8)}`, by = {}; all.forEach((o) => { (by[o.clientId] = by[o.clientId] || {})[o.week] = o; });
    const rows = store.data.clients.filter((c) => by[c.id]).map((c) => ({ c, l: Object.values(by[c.id]), left: Object.values(by[c.id]).filter((o) => !o.gave && !o.free).length })).filter((r) => (!x.q || LTC.ui.has(r.c.name, x.q)) && (!f.grade || r.c.grade === f.grade) && (!f.res || (f.res === 'todo') === r.left > 0)).sort((a, b) => byName(a.c, b.c)), left = all.filter((o) => !o.gave && !o.free).length;
    if (!all.length) return empty(`이달에 손으로 쓴 기록지 가운데 드릴 것이 아직 없습니다. 한 주(월~일)가 끝나면 여기에 나옵니다. <a href="${link('board?g=c-visit')}">기록지 쓰기</a>`);
    const one = (o, id) => (!o ? '<td class="mut">–</td>' : `<td class="bd-click" tabindex="0" role="button" data-give="${id}"><span class="cb ${o.gave ? 'done' : o.free ? 'none' : 'soon'}"><span>${o.gave ? md(o.gave) : o.free ? '안 드려도 됨' : '드리기'}</span>${o.gave && o.given.how ? `<small>${esc(o.given.how)}${o.given.how === R.HAND[0] ? (o.given.sg ? ', 서명 받음' : ', 서명 없음') : ''}</small>` : ''}</span></td>`);
    return `<div class="bd-bar">${find('수급자')}${box('res', '할 일', [['', '전체'], ['todo', '드릴 것 있음'], ['ok', '모두 드림']])}${box('grade', '등급', [['', '전체']].concat(LTC.GRADES.map((g) => [g.id, g.label])))}${left ? `<span class="tagu soon">드릴 것 ${left}</span>` : ''}<b class="bd-n">${rows.length}명</b></div>
      <div class="scroll bd-wrap"><table class="bd v2 sc-t" data-sort-keep><thead><tr><th scope="col">수급자</th><th scope="col">등급</th>${weeks.map((w) => `<th scope="col">${md(w)} ~ ${md(R.plus(w, 6))}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr><th scope="row" class="nw"><a href="${link('clients')}?sel=${encodeURIComponent(r.c.id)}&tab=record">${esc(r.c.name)}</a></th><td>${esc(gradeOf(r.c))}</td>${weeks.map((w) => one(by[r.c.id][w], r.c.id)).join('')}</tr>`).join('') || `<tr class="bd-none"><td colspan="${weeks.length + 2}">조건에 맞는 분이 없습니다.</td></tr>`}</tbody></table></div>
      <p class="hint bd-legend">손으로 쓴 기록지는 한 주에 한 번 이상 수급자나 보호자에게 드립니다. 가족요양은 안 드려도 되고, 달라고 하시면 드립니다. 칸을 누르면 그분의 이달 기록지를 인쇄하고, 드린 날과 받은 분 서명을 남깁니다. 태그로 전송한 방문은 나오지 않고, 전송내역에 직접으로 표시된 방문은 나옵니다.</p>`;
  }

  /* 수기 기록지 인쇄: 태그 없이 쓴 기록지만 모아 수급자와 요양보호사마다 한 줄, 한 달 치를 한 장에(넘치면 다음 장). 둘이 함께 간 방문은 두 사람을 한 묶음으로 본다. 처음에는 모두 골라 두고 뺄 것만 뺀다 */
  const HANDS = [['own', '직접 쓴 것'], ['sent', '전송내역 직접'], ['fill', '청구 시각으로 채움']], outs = new Set(); let hands = [], blank = false;
  const handMode = () => `<span class="vmode" role="group" aria-label="무엇을 인쇄할지">${[['', '쓴 기록지'], ['1', '빈 양식']].map(([k, l]) => `<button type="button" data-hmode="${k}" data-key="hm-${k}" aria-pressed="${blank === !!k}">${l}</button>`).join('')}</span>`;
  const handPages = (r) => Math.ceil(r.ids.length / (r.b === 'bath' ? 3 : 7)) || 1;
  const handOff = (k) => outs.has(`${LTC.ui.ym}|${k}`);
  /* 빈 양식: 수급자 댁에 두고 태그를 못 찍은 날 손으로 적는 종이. 이름·등급·인정번호·요양보호사만 채운다 */
  function blankView(ym, x) {
    const all = LTC.careRec.blanks(store.data, ym).map((r) => ({ id: `b|${r.id}`, c: x.cl[r.clientId] || {}, b: r.b, who: r.who, w: r.who.map((s) => (x.st[s] || {}).name || '').join(', '), ids: [] }));
    hands = all.filter((r) => (!x.q || LTC.ui.has(r.c.name, x.q) || LTC.ui.has(r.w, x.q)) && (!f.svc || f.svc === r.b)).sort((a, b) => byName(a.c, b.c) || (a.c.id === b.c.id ? 0 : a.c.id < b.c.id ? -1 : 1) || (a.b === b.b ? a.w.localeCompare(b.w, 'ko') : a.b === 'care' ? -1 : 1)); const on = hands.filter((r) => !handOff(r.id));
    return `<div class="bd-bar">${handMode()}${find('수급자, 요양보호사')}${box('svc', '급여', [['', '전체'], ['care', '방문요양'], ['bath', '방문목욕']])}<label class="check"><input type="checkbox" id="hd-all"${on.length === hands.length && hands.length ? ' checked' : ''}> 모두 고르기</label><button type="button" class="btn main" id="hd-go"${on.length ? '' : ' disabled'}>빈 양식 인쇄 <span id="hd-n">${on.length}</span>장</button><b class="bd-n">수급자 ${new Set(hands.map((r) => r.c.id)).size}명, ${hands.length}장</b></div>
      <div class="scroll bd-wrap"><table class="bd v2 sc-t hd-t" data-sort-keep><thead><tr><th scope="col" class="hd-c"><span class="sr">고르기</span></th><th scope="col">수급자</th><th scope="col">등급</th><th scope="col">급여</th><th scope="col">요양보호사</th></tr></thead><tbody>${hands.map((r, i) => `<tr><td class="hd-c"><input type="checkbox" data-hand="${i}" aria-label="${esc(r.c.name)} 고르기"${handOff(r.id) ? '' : ' checked'}></td><th scope="row" class="nw">${esc(r.c.name)}</th><td>${esc(gradeOf(r.c))}</td><td class="nw">${r.b === 'bath' ? '방문목욕' : '방문요양'}</td><td class="nw">${r.w ? esc(r.w) : '<span class="mut">이름 비움</span>'}</td></tr>`).join('') || `<tr class="bd-none"><td colspan="6">${all.length ? '조건에 맞는 분이 없습니다.' : '이달 이용하는 수급자가 없습니다.'}</td></tr>`}</tbody></table></div>
      <p class="hint bd-legend">수급자 댁에 두고, 태그를 못 찍은 날 손으로 적는 종이입니다. 수급자 정보와 요양보호사 이름만 채우고 날짜, 시간, 체크, 서명은 비워 둡니다. 한 장에 방문요양은 7번, 방문목욕은 3번 적습니다. 요양보호사가 다르면 종이도 따로 나옵니다. 이달 일정이 없는 분은 앞의 석 달에 다녀온 요양보호사로 채웁니다. 인쇄하지 않을 줄은 체크를 빼세요.</p>`;
  }
  function handView(ym, x) {
    if (blank) return blankView(ym, x);
    const R = LTC.careRec, all = x.all.map((p) => ({ p, k: R.byHand(p) })).filter((o) => o.k), by = {}, days = (l) => l.map((p) => `<button type="button" class="hd-d" data-vrec="${ym}|${p.id}" title="${Number(p.date.slice(5, 7))}월 ${Number(p.date.slice(8))}일 기록지 열기">${Number(p.date.slice(8))}</button>`).join('') || '<span class="mut">–</span>';
    if (!all.length) return `<div class="bd-bar">${handMode()}</div>` + empty(`${LTC.ui.monthLabel(ym)}에는 수기 기록지가 없습니다. 태그 없이 쓴 기록지와 전송내역에 직접으로 표시된 방문이 여기에 모입니다. 수급자 댁에 둘 종이는 위의 '빈 양식'을 누르세요. <a href="${link('board?g=c-visit')}">기록지 쓰기</a>`);
    all.forEach(({ p, k }) => { if (f.kind && (f.kind === 'nofill' ? k === 'fill' : k !== f.kind)) return; const b = p.service === 'bath' ? 'bath' : 'care', who = [p.staffId, p.staffId2].filter(Boolean).sort(), id = `${p.clientId}|${b}|${who.join('+')}`; (by[id] = by[id] || { id, c: x.cl[p.clientId] || {}, b, w: who.map((s) => (store.data.staff.find((y) => y.id === s) || {}).name || '').filter(Boolean).join(', '), own: [], sent: [], fill: [], ids: [] })[k].push(p); by[id].ids.push(p.id); });
    hands = Object.values(by).filter((r) => (!x.q || LTC.ui.has(r.c.name || '', x.q) || LTC.ui.has(r.w, x.q)) && (!f.svc || f.svc === r.b)).sort((a, b) => byName(a.c, b.c) || (a.c.id === b.c.id ? 0 : a.c.id < b.c.id ? -1 : 1) || (a.b === b.b ? a.w.localeCompare(b.w, 'ko') : a.b === 'care' ? -1 : 1)); hands.forEach((r) => HANDS.forEach(([k]) => r[k].sort((a, b) => (a.date + (a.from || a.time || '')).localeCompare(b.date + (b.from || b.time || ''))))); const on = hands.filter((r) => !handOff(r.id));
    return `<div class="bd-bar">${handMode()}${find('수급자, 요양보호사')}${box('kind', '종류', [['', '전체'], ['nofill', '청구 시각으로 채운 것 빼기'], ['own', '직접 쓴 것만'], ['sent', '전송내역 직접만'], ['fill', '청구 시각으로 채운 것만']])}${box('svc', '급여', [['', '전체'], ['care', '방문요양'], ['bath', '방문목욕']])}<label class="check"><input type="checkbox" id="hd-all"${on.length === hands.length && hands.length ? ' checked' : ''}> 모두 고르기</label><button type="button" class="btn main" id="hd-go"${on.length ? '' : ' disabled'}>고른 기록지 인쇄 <span id="hd-n">${on.reduce((a, r) => a + handPages(r), 0)}</span>장</button><b class="bd-n">방문 ${hands.reduce((a, r) => a + r.ids.length, 0)}건, ${hands.reduce((a, r) => a + handPages(r), 0)}장</b></div>
      <div class="scroll bd-wrap"><table class="bd v2 sc-t hd-t" data-sort-keep><thead><tr><th scope="col" class="hd-c"><span class="sr">고르기</span></th><th scope="col">수급자</th><th scope="col">급여</th><th scope="col">요양보호사</th><th scope="col">방문</th><th scope="col">종이</th>${HANDS.map(([, l]) => `<th scope="col">${l}</th>`).join('')}</tr></thead><tbody>${hands.map((r, i) => `<tr><td class="hd-c"><input type="checkbox" data-hand="${i}" aria-label="${esc(r.c.name || '')} 고르기"${handOff(r.id) ? '' : ' checked'}></td><th scope="row" class="nw">${esc(r.c.name || '지워진 수급자')}</th><td class="nw">${r.b === 'bath' ? '방문목욕' : '방문요양'}</td><td class="nw">${esc(r.w || '직원 미정')}</td><td class="nw">${r.ids.length}건</td><td class="nw">${handPages(r)}장</td>${HANDS.map(([k]) => `<td class="l">${days(r[k])}</td>`).join('')}</tr>`).join('') || '<tr class="bd-none"><td colspan="9">조건에 맞는 기록지가 없습니다.</td></tr>'}</tbody></table></div>
      <p class="hint bd-legend">태그를 못 찍은 날만 한 달 치를 한 장에 모아 인쇄합니다. 체크 칸은 그날 유효한 급여제공계획대로 채웁니다. 요양보호사가 다르면 종이도 따로 나옵니다. 방문요양은 7번, 방문목욕은 3번이 넘으면 다음 장으로 이어집니다. 숫자는 다녀온 날이고, 누르면 그날 기록지가 열립니다. 인쇄하지 않을 줄은 체크를 빼세요.</p>`;
  }
  const handCount = () => { const on = hands.filter((r) => !handOff(r.id)), a = document.getElementById('hd-all'), go = document.getElementById('hd-go'); document.getElementById('hd-n').textContent = on.reduce((s, r) => s + handPages(r), 0); go.disabled = !on.length; a.checked = on.length === hands.length && !!on.length; a.indeterminate = !!on.length && on.length < hands.length; };
  function printHand() {
    const P = LTC.papers, ym = LTC.ui.ym, D = store.data; if (blank) { const on = hands.filter((r) => !handOff(r.id)); LTC.print.open({ title: `${LTC.ui.monthLabel(ym)} 빈 기록지 인쇄`, sign: false, back: () => true, jobs: (v) => on.map((r) => () => (r.b === 'bath' ? P.bathBlank : P.careBlank)(r.c, ym, D, r.who) + (v.back ? P.back(r.b) : '')) }); return; }
    const l = hands.filter((r) => !handOff(r.id)).map((r) => { const s = new Set(r.ids); return { r, cut: { ...D, months: { [ym]: { ...D.months[ym], plans: D.months[ym].plans.filter((p) => s.has(p.id)) } } } }; });
    LTC.print.open({ title: `${LTC.ui.monthLabel(ym)} 수기 기록지 인쇄`, back: () => true, jobs: (v) => l.map(({ r, cut }) => () => { const b = v.back ? P.back(r.b) : ''; return (r.b === 'bath' ? P.bathSheets : P.careSheets)(r.c, ym, cut, true).join(b) + b; }) });
  }
  app.addEventListener('change', (e) => { const t = e.target; if (t.id !== 'hd-all' && t.dataset.hand === undefined) return; const set = (r, on) => { const k = `${LTC.ui.ym}|${r.id}`; if (on) outs.delete(k); else outs.add(k); }; if (t.id === 'hd-all') { hands.forEach((r) => set(r, t.checked)); app.querySelectorAll('[data-hand]').forEach((c) => { c.checked = t.checked; }); } else set(hands[Number(t.dataset.hand)], t.checked); handCount(); });
  app.addEventListener('click', (e) => { if (e.target.closest('#hd-go')) printHand(); const m = e.target.closest('[data-hmode]'); if (m) { blank = !!m.dataset.hmode; LTC.ui.render(); } });

  /* 청구 전 점검: 고시 규칙에 어긋나 청구가 막히거나 깎일 것, 기록지에 사유가 빠진 것을 한 분씩 모아 보인다 */
  let checks = []; const LV = { over: ['over', '고치기'], soon: ['soon', '확인하기'], todo: ['todo', '사유 적기'] };
  function checkView(ym, x) {
    const all = P.all(store.data, ym, x.t, LTC.ui.month()), n = (k) => all.filter((o) => o.lv === k).length; if (!x.all.length) return empty(`이달 일정이 없습니다. <a href="${link('schedule')}">일정</a>을 넣거나 <a href="${link('nhis')}">공단 자료</a>를 올리면 점검합니다.`);
    checks = all.filter((o) => (!f.lv || o.lv === f.lv) && (!f.rule || (o.why ? `why:${o.why}` : o.rule) === f.rule) && (!f.grade || (x.cl[o.clientId] || {}).grade === f.grade) && (!x.q || LTC.ui.has((x.cl[o.clientId] || {}).name || '', x.q)));
    const kinds = [...new Map(all.map((o) => [o.why ? `why:${o.why}` : o.rule, o.why ? P.WHY[o.why][0] : P.RULES[o.rule][0]])).entries()], day = (o) => (o.dates.length ? `${o.dates.slice(0, 10).map((d) => Number(d.slice(8))).join(', ')}일${o.dates.length > 10 ? ` 외 ${o.dates.length - 10}일` : ''}` : '이달 전체');
    return `<div class="bd-stat">${[['', all.length, '모두', 'schedule'], ['over', n('over'), '청구 막힘', 'case'], ['soon', n('soon'), '확인할 것', 'payroll'], ['todo', n('todo'), '사유 적을 것', 'plan']].map(([k, c, l, h]) => `<button type="button" data-lv="${k}" aria-pressed="${(f.lv || '') === k}"><b>${c}</b><span>${l}</span><i class="mdot d-${h}"></i></button>`).join('')}</div>
      <div class="bd-bar">${find('수급자')}${box('rule', '점검 내용', [['', '전체']].concat(kinds))}${box('grade', '등급', [['', '전체']].concat(LTC.GRADES.map((g) => [g.id, g.label])))}<b class="bd-n">${checks.length}건</b></div>
      <div class="scroll bd-wrap"><table class="bd v2 sc-t ck-t" data-sort-keep><thead><tr><th scope="col">수급자</th><th scope="col" class="ck-h">등급</th><th scope="col">점검 내용</th><th scope="col">날짜</th><th scope="col" class="ck-h">설명</th><th scope="col" class="ck-h">고시</th><th scope="col">할 일</th></tr></thead>
        <tbody>${checks.map((o, i) => { const c = x.cl[o.clientId] || {}, r = P.RULES[o.rule]; return `<tr><th scope="row" class="nw"><a href="${link('clients')}?sel=${encodeURIComponent(o.clientId)}&tab=staff">${esc(c.name || '')}</a></th><td class="ck-h">${esc(gradeOf(c))}</td><td class="nw">${o.why ? P.WHY[o.why][0] : r[0]}</td><td class="ck-d">${day(o)}</td><td class="l ck-h">${esc(o.text)}</td><td class="nw ck-h">${o.why ? P.WHY[o.why][2] : r[2] || '–'}</td><td class="bd-click" tabindex="0" role="button" data-check="${i}"><span class="cb ${LV[o.lv][0]}"><span>${LV[o.lv][1]}</span></span></td></tr>`; }).join('') || `<tr class="bd-none"><td colspan="7">${all.length ? '조건에 맞는 것이 없습니다.' : '고칠 것이 없습니다. 이대로 청구해도 됩니다.'}</td></tr>`}</tbody></table></div>
      <p class="hint bd-legend">짜 둔 일정과 급여기록을 고시와 견준 것입니다. 할 일을 누르면 그 방문이 열리고, 고쳐서 저장하면 목록에서 빠집니다.</p>`;
  }

  start(() => {
    const ym = LTC.ui.ym, t = today(); if (!day || day.slice(0, 7) !== ym) day = t.slice(0, 7) === ym ? t : `${ym}-01`;
    const x = pick(ym), ready = store.data.clients.length && store.data.staff.length;
    app.innerHTML = `${bar('일정', VIEW === 'check' ? '' : VIEW === 'hand' ? '' : VIEW === 'give' ? '<button type="button" class="btn" id="sc-book">제공대장 인쇄</button>' : VIEW === 'record' || VIEW === 'miss' ? '<button type="button" class="btn" id="sc-print">인쇄</button>' : VIEW === 'day' ? '<button type="button" class="btn" id="sc-print">인쇄</button><button type="button" class="btn main" id="add-plan">일정 넣기</button>' : '<button type="button" class="btn" id="sc-print">인쇄</button><button type="button" class="btn" id="copy-prev">지난달 일정 복사</button><button type="button" class="btn" id="fill-all">기본 일정으로 채우기</button><button type="button" class="btn main" id="add-plan">일정 넣기</button>')}
      ${!ready ? empty(`일정을 넣으려면 먼저 <a href="${link('clients')}">수급자</a>와 <a href="${link('staff')}">직원</a>을 등록하세요.`) : VIEW === 'day' ? dayView(ym, x) : VIEW === 'record' || VIEW === 'miss' ? recordView(ym, x, VIEW === 'miss') : VIEW === 'give' ? giveView(ym, x) : VIEW === 'hand' ? handView(ym, x) : VIEW === 'check' ? checkView(ym, x) : VIEW === 'client' ? clientView(ym, x) : VIEW === 'staff' ? staffView(ym, x) : monthView(ym, x)}
      <dialog id="dlg" aria-labelledby="dlg-title"></dialog>`;
    if (Q.get('fill') && LTC.recFillUI) { Q.delete('fill'); setTimeout(() => LTC.recFillUI.open(LTC.ui.ym, ''), 0); }   // 청구자료를 올리고 온 때
  });

  /* 그날 한 직원의 방문 목록 */
  function openList(sid, d) {
    const x = pick(LTC.ui.ym), list = x.all.filter((p) => p.date === d && (p.staffId === sid || p.staffId2 === sid)), dlg = document.getElementById('dlg');
    if (list.length === 1) { open(list[0].id); return; }
    dlg.classList.remove('big');
    dlg.innerHTML = `<form method="dialog" class="win"><div class="body"><h2 id="dlg-title">${esc((x.st[sid] || {}).name || '')} ${dayText(d)} 방문</h2><table class="flowlog" data-sort-keep><thead><tr><th scope="col">시간</th><th scope="col">수급자</th><th scope="col">급여</th><th scope="col">급여기록</th></tr></thead><tbody>${list.map((p) => `<tr><td class="nw">${p.time ? `${esc(p.time)} ~ ${S.endText(p)}` : '시간 미정'}${x.clash.has(p.id) ? ' <span class="tagu over">겹침</span>' : ''}</td><th scope="row">${esc((x.cl[p.clientId] || {}).name || '')}</th><td>${esc((SERVICES[p.service] || {}).label || '')}</td><td><button type="button" class="link" data-plan="${p.id}">${p.done ? '기록 보기' : p.date < x.t ? '기록 쓰기' : '일정 고치기'}</button></td></tr>`).join('')}</tbody></table></div><div class="foot"><button type="submit" class="btn">닫기</button></div></form>`;
    dlg.showModal();
  }

  const open = (id, date, cid) => LTC.planUI.open(LTC.ui.ym, id, date || (id ? '' : VIEW === 'day' ? day : ''), cid);

  async function copyPrev() {
    const ym = LTC.ui.ym, prev = S.prevMonth(ym), src = (store.data.months[prev] || {}).plans || [], plans = plansOf(ym);
    if (!src.length) { toast(`${LTC.ui.monthLabel(prev)}에 넣어 둔 일정이 없습니다.`); return; }
    if (plans.length && !(await LTC.ui.ask(`${LTC.ui.monthLabel(ym)}에 이미 일정 ${plans.length}건이 있습니다. 지난달 일정을 더 넣을까요? 있던 일정은 그대로 둡니다.`))) return;
    const alive = new Map(store.data.clients.map((c) => [c.id, endOf(c)])), gone = new Set(store.data.staff.filter((s) => s.leave && s.leave < `${ym}-01`).map((s) => s.id));
    const next = S.copyMonth(src.filter((p) => alive.has(p.clientId)), ym, store.id).filter((p) => (!alive.get(p.clientId) || p.date <= alive.get(p.clientId)) && !LTC.clientFlow.holdOn(store.data.clients.find((c) => c.id === p.clientId), p.date));
    next.forEach((p) => { if (gone.has(p.staffId)) p.staffId = ''; if (gone.has(p.staffId2)) p.staffId2 = ''; }); const n = freeRest(next); next.forEach((p) => plans.push(p));
    store.save(); render(); toast(`지난달 일정 ${next.length}건을 같은 주·같은 요일로 넣었습니다.${n ? ` 휴직 중인 직원의 ${n}건은 담당을 비웠습니다.` : ''}`);
  }
  const freeRest = (list) => { let n = 0; list.forEach((p) => { let hit = false; ['staffId', 'staffId2'].forEach((k) => { const s = p[k] && store.data.staff.find((x) => x.id === p[k]); if (s && LTC.leave.pauseOn(s, p.date)) { p[k] = ''; hit = true; } }); if (hit) n += 1; }); return n; };
  /* 모든 수급자의 기본 이용 일정으로 그달을 채운다. 이미 있는 일정은 그대로 둔다 */
  async function fillAll() {
    const ym = LTC.ui.ym, plans = plansOf(ym), have = store.data.clients.filter((c) => (c.routine || []).length); let add = [];
    if (!have.length) { toast('기본 이용 일정을 정한 수급자가 없습니다. 수급자 정보의 ‘배정·일정’에서 먼저 정하세요.'); return; }
    have.forEach((c) => { const end = endOf(c), from = (((c.flow || {}).service || {}).date) || ''; add = add.concat(S.fromRoutine(c.routine, c.id, ym, plans, store.id).filter((p) => (!end || p.date <= end) && (!from || p.date >= from) && !LTC.clientFlow.holdOn(c, p.date))); });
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
    const P = LTC.papers, D = store.data, months = Object.keys(D.months || {}).filter((m) => ((D.months[m] || {}).plans || []).length || LTC.arch.at('visits', m)).sort().reverse(), kind = { client: 'grid', staff: 'grids', record: 'care', miss: 'care' }[VIEW] || 'cal';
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
    const b = e.target.closest('[data-pcal], [data-lv], [data-check], [data-goday], [data-plan], [data-new], [data-list], [data-step], [data-give], #sc-book, #add-plan, #copy-prev, #fill-all, #sc-print');
    if (!b) return;
    const d = b.dataset;
    if (d.pcal !== undefined) { one = d.pcal; render(); return; } if (d.lv !== undefined) { f.lv = d.lv; render(); return; } if (d.check !== undefined) { PU.openCheck(LTC.ui.ym, checks[Number(d.check)]); return; }
    if (d.give) { LTC.careRecUI.give(LTC.ui.ym, d.give); return; } if (b.id === 'sc-book') LTC.careRecUI.book(LTC.ui.ym); else if (b.id === 'add-plan') open('', ''); else if (b.id === 'copy-prev') copyPrev(); else if (b.id === 'fill-all') fillAll(); else if (b.id === 'sc-print') openPaper();
    else if (d.plan) open(d.plan); else if (d.new) { const [c, at] = d.new.split('|'); open('', at, c); } else if (d.list) openList(...d.list.split('|')); else if (d.step) step(Number(d.step)); else if (d.goday) location.href = `${link('schedule?v=day')}&d=${d.goday}`;
  });
  app.addEventListener('keydown', (e) => { const td = e.target.closest && e.target.closest('td[data-plan], td[data-check], td[data-vrec], td[data-give]'); if (td && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); td.click(); } });
  app.addEventListener('input', (e) => { if (e.target.id === 'sc-q') { f.q = e.target.value; if (!e.isComposing) render(); } });
  app.addEventListener('compositionend', (e) => { if (e.target.id === 'sc-q') { f.q = e.target.value; render(); } });
  app.addEventListener('change', (e) => { const n = e.target.name || ''; if (n === 'sc-day') { const v = e.target.value; if (v) goDay(v); } else if (n.startsWith('f-')) { f[n.slice(2)] = e.target.value; render(); } });
})();
