/* 수급자 명단·통계: 달마다 통계(인정 만료 함께), 급여 시작, 종결, 생일, 등급 유지·호전율, 가족휴가제 */
(() => {
  const LTC = window.LTC, { store } = LTC, K = LTC.kit, R = LTC.roster, F = LTC.clientFlow;
  const { app, bar, esc, start, render, link, monthLabel, toast, select } = LTC.ui, { cell, click } = K;
  const TABS = [['stat', '달마다 통계'], ['begin', '급여 시작'], ['end', '종결'], ['birth', '생일'], ['grade', '등급 유지·호전'], ['rest', '가족휴가제']];
  const v0 = new URLSearchParams(location.search).get('v'), VIEW = TABS.some(([k]) => k === v0) ? v0 : 'stat';
  const f = { q: '', year: '', span: '3', gr: '', st: '' }, { box, find, hit, line } = K.filters(f), dot = (d) => (d ? d.replace(/-/g, '.') : '–');
  const year = () => f.year || K.today().slice(0, 4), years = () => { const s = new Set([K.today().slice(0, 4)]); store.data.clients.forEach((c) => [((c.flow || {}).service || {}).date, ((c.flow || {}).contract || {}).date, ((c.flow || {}).end || {}).date].concat((c.past || []).flatMap((p) => [p.from, p.to])).forEach((d) => { if (/^20\d\d-/.test(d || '')) s.add(d.slice(0, 4)); })); (store.data.respites || []).forEach((r) => s.add(r.date.slice(0, 4))); return Array.from(s).sort().reverse().map((y) => [y, `${y}년`]); };
  const guard = (c) => [c.guardian ? esc(c.guardian) + (c.guardianRel ? ` (${esc(c.guardianRel)})` : '') : '–', esc(c.guardianTel || '') || '–'], fit = (c) => hit(c.name, c.guardian || '') && (!f.gr || c.grade === f.gr);
  const gone = (c) => { const d = ((c.flow || {}).end || {}).date; return !!d && d <= K.today(); }, TOOLS = '<button type="button" class="btn" id="rs-print">인쇄</button><button type="button" class="btn" id="rs-xlsx">엑셀 받기</button>';
  const who = (c, tab) => `<th scope="row">${K.nameLink(c.id, c.name, tab)}</th>`; let sets = [];

  /* 달마다 통계 */
  const num = (list, label, st) => { if (!list.length) return '<td class="mut">–</td>'; sets.push([label, list]); return click(`list=${sets.length - 1}`, st ? cell(st, `${list.length}`) : `<b>${list.length}</b>`, 'rs-n'); };
  function statView() {
    const ym = LTC.ui.ym, t = K.today(), s = R.monthly(store.data, ym, t), exp = R.expiring(store.data, t), M = monthLabel(ym); sets = [];
    const one = (title, list) => `<section class="rs-one"><h3>${title}</h3><table class="bd v2 lk" data-nosort data-nonum><thead><tr>${list.map(([l]) => `<th scope="col">${l}</th>`).join('')}</tr></thead><tbody><tr>${list.map(([l, p]) => num(p, `${M} ${l}`, /없음$/.test(l) && p.length ? 'todo' : '')).join('')}</tr></tbody></table></section>`;
    return `<div class="rs-two"><div>
      <section class="rs-one"><h3>등급과 본인부담률</h3><table class="bd v2 lk" id="rs-main" data-nosort data-nonum><thead><tr><th scope="col">등급</th>${s.rates.map(([, l]) => `<th scope="col">${l}</th>`).join('')}<th scope="col">합계</th></tr></thead><tbody>${s.grid.filter((g) => g.g || g.all.length).map((g) => `<tr><th scope="row">${g.label}</th>${g.cells.map((p, i) => num(p, `${g.label} ${s.rates[i][1]}`)).join('')}${num(g.all, g.label)}</tr>`).join('')}</tbody>
        <tfoot><tr><th scope="row">합계</th>${s.rates.map(([, l], i) => num(s.grid.flatMap((g) => g.cells[i]), `본인부담 ${l}`)).join('')}${num(s.list, '모두')}</tr></tfoot></table></section>
      <div class="rs-pair">${one('이용', s.use)}${one('급여 종류', s.svcs)}${one('나이', s.ages)}${one('일정과 청구', s.work)}</div>
      <p class="hint">${M}에 이용한 분입니다. 등급과 본인부담률은 지금 값이고, 숫자를 누르면 명단이 열립니다.</p></div>
      <div><section class="rs-one"><h3>인정 유효기간 만료 <small>지났거나 석 달 안, ${exp.length}명</small></h3>${K.table(['이름', '등급', '만료일', '남은 날'], exp.map((x) => `<tr>${who(x.c)}<td>${K.gradeOf(x.c)}</td><td>${dot(x.c.certTo)}</td>${click(`info=${x.c.id}`, cell(x.left < 0 ? 'over' : x.left <= 30 ? 'soon' : 'todo', x.left < 0 ? `${-x.left}일 지남` : `${x.left}일`))}</tr>`), { cls: 'rs-exp', none: '석 달 안에 끝나는 분이 없습니다.' })}</section></div></div>`;
  }
  function openList(i) {
    const [title, list] = sets[Number(i)] || ['', []];
    K.win(`${title} ${list.length}명`, `<div class="scroll"><table class="bd v2 lk"><thead><tr><th scope="col">이름</th><th scope="col">생년월일</th><th scope="col">등급</th><th scope="col">부담률</th><th scope="col">인정 만료</th></tr></thead><tbody>${list.slice().sort(K.byName).map((c) => `<tr>${who(c)}<td>${dot(c.birth)}</td><td>${K.gradeOf(c)}</td><td>${c.copay ? K.rateOf(c) : '–'}</td><td>${dot(c.certTo)}</td></tr>`).join('')}</tbody></table></div>`, '');
  }

  /* 급여 시작 · 종결 */
  function beginView() {
    const rows = R.starts(store.data, year()).filter((x) => fit(x.c));
    return `${line(`${box('year', '연도', years())}${box('gr', '등급', K.GRADE())}${find('수급자, 보호자')}`, `${rows.length}명`)}${K.table(['이름', '급여 시작', '생년월일', '등급', '부담률', '인정 유효기간', '보호자', '보호자 연락처', '지금'], rows.map((x) => { const g = guard(x.c); return `<tr>${who(x.c)}<td>${dot(x.date)}${x.again ? ' <small>다시 시작</small>' : ''}</td><td>${dot(x.c.birth)}</td><td>${K.gradeOf(x.c)}</td><td>${x.c.copay ? K.rateOf(x.c) : '–'}</td><td>${x.c.certTo ? `${dot(x.c.certFrom)} ~ ${dot(x.c.certTo)}` : '–'}</td><td>${g[0]}</td><td>${g[1]}</td><td>${gone(x.c) ? '종결' : '이용 중'}</td></tr>`; }), { none: `${year()}년에 급여를 시작한 분이 없습니다.` })}`;
  }
  function endView() {
    const rows = R.ends(store.data, year()).filter((x) => fit(x.c));
    return `${line(`${box('year', '연도', years())}${box('gr', '등급', K.GRADE())}${find('수급자, 보호자')}`, `${rows.length}명`)}${K.table(['이름', '종결한 날', '급여 시작', '까닭', '생년월일', '등급', '보호자', '보호자 연락처'], rows.map((x) => { const g = guard(x.c); return `<tr>${who(x.c, 'end')}<td>${dot(x.date)}</td><td>${dot(x.from)}</td><td class="l">${esc(x.why) || '–'}</td><td>${dot(x.c.birth)}</td><td>${K.gradeOf(x.c)}</td><td>${g[0]}</td><td>${g[1]}</td></tr>`; }), { none: `${year()}년에 종결한 분이 없습니다.` })}`;
  }
  /* 생일 */
  function birthView() {
    const all = R.births(store.data, LTC.ui.ym), rows = all.filter((x) => fit(x.c) && (!f.st || (f.st === 'on') === !gone(x.c))), t = K.today(), miss = store.data.clients.filter((c) => c.name && !c.birth && !gone(c)).length;
    return `${line(`${box('st', '이용', [['', '전체'], ['on', '이용 중'], ['off', '종결']])}${find('수급자')}`, `${rows.length}명`)}${K.table(['이름', '생일', '나이', '생년월일', '등급', '연락처', '보호자', '보호자 연락처', '지금'], rows.map((x) => { const g = guard(x.c), d = `${LTC.ui.ym.slice(0, 4)}-${x.day}`; return `<tr>${who(x.c)}<td>${d === t ? cell('soon', '오늘') : `${Number(x.day.slice(0, 2))}.${x.day.slice(3)}`}</td><td>${x.age}세</td><td>${dot(x.c.birth)}</td><td>${K.gradeOf(x.c)}</td><td>${esc(x.c.tel || '') || '–'}</td><td>${g[0]}</td><td>${g[1]}</td><td>${gone(x.c) ? '종결' : '이용 중'}</td></tr>`; }), { none: '이달이 생일인 분이 없습니다.', hint: miss ? `생년월일이 없어 빠진 이용 중인 분이 ${miss}명 있습니다. 수급자 정보에 넣으면 나옵니다.` : '' })}`;
  }
  /* 등급 유지·호전율 */
  const ST = { up: ['done', '호전'], same: ['done', '유지'], down: ['over', '악화'] }, gradeText = (g) => ((LTC.GRADES.find((x) => x.id === g) || {}).label || '–');
  function gradeView() {
    const t = K.today(), y = Number(t.slice(0, 4)), n = Number(f.span) || 3, from = f.span === 'eval' ? `${y - 3}-01-01` : R.plusMonths(t, -12 * n), to = f.span === 'eval' ? `${y - 1}-12-31` : t, g = R.grades(store.data, from, to), rows = g.rows.filter((x) => fit(x.c) && (!f.st || x.st === f.st));
    return `${line(`${box('span', '기간', [['3', '지난 3년'], ['1', '지난 1년'], ['eval', `${y}년 평가 (${y - 3}~${y - 1}년)`]])}${box('st', '결과', [['', '전체'], ['up', '호전'], ['same', '유지'], ['down', '악화']])}${find('수급자')}`, g.pct === null ? '갱신한 분 없음' : `유지·호전율 ${g.pct}% (${g.rows.length}명 가운데 ${g.good}명), 평가 ${g.score}점`)}${K.table(['이름', '갱신한 날', '앞 등급', '갱신 등급', '결과', '급여 시작'], rows.map((x) => `<tr>${who(x.c)}<td>${dot(x.date)}</td><td>${gradeText(x.was)}</td><td>${gradeText(x.now)}</td>${click(`info=${x.c.id}`, cell(ST[x.st][0], ST[x.st][1], x.log ? '' : '바뀐 이력 없음'))}<td>${dot(R.startOf(x.c, first()))}</td></tr>`), { none: '6개월 넘게 이용한 뒤 이 기간에 인정을 갱신한 분이 없습니다.', hint: '평가 25번 기준으로 셉니다. 6개월 이상 이어서 이용한 뒤 갱신 판정을 받은 분이 대상이고, 75% 이상이면 1점, 50% 이상이면 0.75점입니다. 갱신한 날은 지금 인정 유효기간의 첫날입니다. 등급이 바뀐 이력이 없으면 유지로 셉니다.' })}`;
  }
  let fm = null; const first = () => fm || (fm = R.firstMonths(store.data));

  /* 가족휴가제 */
  const KIND = { day: '종일 방문요양', short: '단기보호' }, half = (n) => `${n}일`, till = (t) => { const [h, m] = String(t || '09:00').split(':').map(Number); return `${h + 12 >= 24 ? '다음 날 ' : ''}${String((h + 12) % 24).padStart(2, '0')}:${String(m).padStart(2, '0')}`; };
  function restView() {
    const all = R.restRows(store.data, year()), rows = all.filter((x) => fit(x.c));
    return `${line(`${box('year', '연도', years())}${find('수급자')}`, `${rows.length}명, ${half(rows.reduce((a, x) => a + x.used, 0))} 씀`)}${K.table(['이름', '등급', '쓴 날', '구분', '시간', '인정 일수', '쓴 일수', '남은 일수', '요양보호사'], rows.flatMap((x) => x.list.map((l) => `<tr>${who(x.c)}<td>${K.gradeOf(x.c)}</td>${click(`rest=${l.r.id}`, dot(l.r.date))}<td>${KIND[l.r.kind] || KIND.day}</td><td>${l.r.kind === 'short' ? '–' : `${esc(l.r.time || '09:00')} ~ ${till(l.r.time)}`}</td><td>${half(l.days)}</td><td>${half(l.used)}</td><td>${l.left <= 0 ? cell('over', '다 씀') : half(l.left)}</td><td>${esc(K.staffName(l.r.staffId)) || '–'}</td></tr>`)), { none: `${year()}년에 넣은 가족휴가가 없습니다.`, hint: '1·2등급이나 치매가 있는 분은 한 해 12일까지 월 한도액과 관계없이 쓸 수 있습니다. 종일 방문요양은 1회 12시간이고, 2회를 1일로 셉니다. (고시 제36조의2)' })}`;
  }
  function openRest(id) {
    const all = store.data.respites = store.data.respites || [], old = all.find((r) => r.id === id), r = old || { kind: 'day', date: K.today(), time: '09:00', days: 1 }, people = store.data.clients.filter((c) => c.name && (!gone(c) || c.id === r.clientId)).sort(K.byName), staff = store.data.staff.filter((s) => (!s.leave || s.leave >= r.date || s.id === r.staffId) && s.name).sort(K.byName);
    K.win(old ? '가족휴가 고치기' : '가족휴가 넣기', `<div class="grid"><label class="f"><span>수급자 <b class="req">*</b></span>${select([['', '고르기']].concat(people.map((c) => [c.id, `${c.name} (${K.gradeOf(c)}${c.grade ? '등급' : ''})`])), r.clientId || '', { name: 'who' })}</label><label class="f"><span>쓴 날 <b class="req">*</b></span><input type="date" name="date" value="${esc(r.date)}"></label></div>
      <h3>구분</h3>${K.radios('kind', Object.entries(KIND), r.kind, '구분')}
      <div class="grid"><label class="f" id="rs-time">시작 시각<input type="time" name="time" value="${esc(r.time || '09:00')}"></label><label class="f" id="rs-days">쓴 일수<input type="number" name="days" min="1" max="12" value="${Number(r.days) || 1}"></label><label class="f">${'요양보호사'}${select([['', '고르기']].concat(staff.map((s) => [s.id, s.name])), r.staffId || '', { name: 'staff' })}</label></div>
      <label class="check" id="rs-dem"><input type="checkbox" name="dem"${r.dementia ? ' checked' : ''}> 치매가 있는 수급자입니다</label><p class="hint" id="rs-say" role="status"></p>
      <label class="f">메모<textarea name="memo" rows="2">${esc(r.memo || '')}</textarea></label>${K.flow(K.go('clients', '수급자 정보'), K.go('schedule', '일정 짜기'))}`, `${old ? '<button type="button" class="btn danger" id="rs-del">지우기</button>' : ''}${K.SAVE}`, (form, el, dlg) => {
      const val = () => ({ kind: el('kind').value, days: Number(el('days').value) || 0, dementia: el('dem').checked }), c = () => people.find((x) => x.id === el('who').value), need = () => R.dayOf(val()), left = () => R.restLeft(store.data, el('who').value, el('date').value.slice(0, 4), old && old.id);
      const say = () => { const p = c(), k = el('kind').value; form.querySelector('#rs-time').hidden = k !== 'day'; form.querySelector('#rs-days').hidden = k === 'day'; form.querySelector('#rs-dem').hidden = !p || p.grade === '1' || p.grade === '2';
        form.querySelector('#rs-say').textContent = `${k === 'day' ? `${el('time').value || '09:00'}부터 ${till(el('time').value)}까지 12시간입니다. ` : ''}${p && el('date').value ? `이 분은 ${el('date').value.slice(0, 4)}년에 ${left()}일이 남아 있고, 이번에 ${need()}일을 씁니다.` : ''}`; };
      form.addEventListener('input', say); form.addEventListener('change', say); say();
      form.addEventListener('submit', () => { const x = val(), p = c(), miss = !p ? ['who', '수급자를 골라 주세요.'] : !el('date').value ? ['date', '쓴 날을 넣어 주세요.'] : !R.restOk(p, x) ? ['dem', '1·2등급이 아니면 치매가 있는 분만 쓸 수 있습니다.'] : need() <= 0 ? ['days', '쓴 일수를 넣어 주세요.'] : need() > left() ? ['date', `한 해 12일을 넘습니다. 남은 일수는 ${left()}일입니다.`] : null; if (miss) { el(miss[0]).focus(); toast(miss[1]); return; }
        const n = { id: old ? old.id : store.id(), clientId: p.id, kind: x.kind, date: el('date').value, staffId: el('staff').value, memo: el('memo').value.trim() }; if (x.kind === 'day') n.time = el('time').value || '09:00'; else n.days = x.days; if (x.dementia && !form.querySelector('#rs-dem').hidden) n.dementia = true;
        store.data.respites = all.filter((q) => q.id !== n.id).concat(n); f.year = n.date.slice(0, 4); store.save(); dlg.close(); render(); toast('저장했습니다.'); });
      if (old) form.querySelector('#rs-del').addEventListener('click', async () => { if (!(await LTC.links.ask({ title: `${old.date} 가족휴가 기록을 지울까요?`, sections: LTC.links.any(store.data, old), note: '지운 일수만큼 남은 일수가 늘어납니다.' }))) return; store.data.respites = all.filter((q) => q.id !== old.id); store.save(); dlg.close(); render(); toast('지웠습니다.'); });
    });
  }

  /* 달마다 통계는 작은 표가 여럿이라 한 장에 모은다 */
  function statPaper() {
    const text = LTC.print.text, cut = (t) => t.replace(/^–$/, ''), box = document.createElement('div');
    tables().forEach(([el, title]) => { const rows = (l) => Array.from(l).filter((tr) => !tr.classList.contains('bd-none')).map((tr) => Array.from(tr.cells).map((c) => cut(text(c)))), one = document.createElement('div');
      one.innerHTML = LTC.papers.list({ title: `수급자 ${left()} 통계`, left: `${dot(K.today())} 만듦`, org: (store.data.org || {}).name, heads: rows(el.tHead.rows)[0], rows: rows(Array.from(el.tBodies).flatMap((b) => Array.from(b.rows))), foot: el.tFoot ? rows(el.tFoot.rows) : [] });
      const sec = one.firstElementChild, t = sec.querySelector('table'); if (!t.tBodies[0].rows.length) return; const h = document.createElement('h2'); h.className = 'rs-h'; h.textContent = title;
      if (!box.firstElementChild) { box.append(sec); t.before(h); } else box.firstElementChild.append(h, t); });
    return box.innerHTML;
  }

  const DRAW = { stat: statView, begin: beginView, end: endView, birth: birthView, grade: gradeView, rest: restView }, label = () => TABS.find(([k]) => k === VIEW)[1], left = () => (VIEW === 'stat' || VIEW === 'birth' ? monthLabel(LTC.ui.ym) : VIEW === 'grade' ? `${dot(K.today())} 기준` : `${year()}년`);
  start(() => { fm = null; app.innerHTML = `${bar('명단·통계', `${VIEW === 'rest' ? '<button type="button" class="btn main" id="rs-add">가족휴가 넣기</button>' : ''}${TOOLS}`)}<nav class="subtabs bd-tabs" aria-label="명단 고르기">${TABS.map(([k, l]) => `<a href="${link(`roster${k === 'stat' ? '' : `?v=${k}`}`)}"${k === VIEW ? ' aria-current="page"' : ''}>${l}</a>`).join('')}</nav>${DRAW[VIEW]()}${K.DIALOG}`; });
  const tables = () => Array.from(app.querySelectorAll('table.bd')).filter((el) => !el.closest('dialog')).map((el) => { const s = el.closest('.rs-one'); return [el, s ? s.querySelector('h3').firstChild.textContent.trim() : `수급자 ${label()} 명단`]; });
  K.clicks({ list: openList, info: (id) => LTC.ui.goTo(`${link('clients')}?sel=${encodeURIComponent(id)}&tab=info`), rest: openRest }, { 'rs-add': () => openRest(''),
    'rs-print': () => { if (VIEW === 'stat') { LTC.print.open({ title: `${label()} 인쇄`, jobs: () => [statPaper], none: () => '' }); return; } const l = tables().map(([el, title]) => LTC.print.tableSheet(el, { title, left: left() })).filter(Boolean); LTC.print.open({ title: `${label()} 인쇄`, jobs: () => l.map((h) => () => h), none: () => '표에 나온 것이 없습니다.' }); },
    'rs-xlsx': () => { const text = LTC.print.text, rows = tables().flatMap(([el, title], i) => (i ? [['']] : []).concat([[title]], Array.from(el.rows).filter((tr) => !tr.classList.contains('bd-none')).map((tr) => Array.from(tr.cells).map(text)))); LTC.ui.download(`수급자_${label()}_${left().replace(/[^0-9가-힣]/g, '')}.xlsx`, LTC.sheet.writeXlsx(rows, label())); } });
})();
