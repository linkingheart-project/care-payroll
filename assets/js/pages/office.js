/* 기관 할 일, 기관정보·보험과 평가 준비의 서류 확인: 화면은 확인만 하고, 칸을 누르면 창이 열려 쓰거나 고친다 */
(() => {
  const LTC = window.LTC, { store } = LTC, K = LTC.kit, R = LTC.ready, B = LTC.board;
  const { app, bar, esc, start, render, toast, link, empty } = LTC.ui, { cell, click } = K, WS = LTC.cloud && LTC.cloud.weeklyStore;
  const VIEW = (/[?&]v=(todo|info|client|staff|docs|pre|report|safe|priv)\b/.exec(location.search) || [])[1] || 'todo';
  const f = { q: '', todo: '', every: '', where: '', year: '', stage: '', who: '', job: '' }, { box, find, hit, line } = K.filters(f);
  const TODO = [['', '전체'], ['yes', '있음'], ['no', '없음']], year = () => f.year || K.today().slice(0, 4);
  const years = () => { const s = new Set([K.today().slice(0, 4)].concat(Object.keys(store.data.months).map((m) => m.slice(0, 4)), (store.data.notes || []).concat(store.data.snotes || []).map((r) => String(r.date).slice(0, 4)))); return Array.from(s).filter((y) => /^20\d\d$/.test(y)).sort().reverse().map((y) => [y, y]); };
  /* 상태변화기록은 서버에 따로 있다. 닿지 않으면 그 칸만 비운다 */
  let weekly = null, asked = false, failed = false;
  function loadWeekly() {
    if (asked) return; asked = true;
    if (!(WS && WS.on)) { weekly = Array.isArray(store.data.weekly) ? store.data.weekly : []; return; }
    WS.load().then((r) => { weekly = r.list || []; render(); }, () => { failed = true; render(); });
  }
  const opts = () => ({ today: K.today(), year: year(), weekly }), copay = B.copayer(store.data), NOWEEK = () => (failed ? ' 서버에 닿지 않아 상태변화기록은 뺐습니다.' : '');
  const names = (l) => l.slice(0, 8).join(', ') + (l.length > 8 ? ` 외 ${l.length - 8}명` : '');
  const go = (page, text) => `<td><a href="${link(page)}">${text || '열기'}</a></td>`;

  /* ---------- 기관 할 일 ---------- */
  function todoView() {
    loadWeekly();
    const all = R.duties(store.data, { today: K.today(), ym: K.today().slice(0, 7), weekly: weekly || undefined, copay }).filter((r) => LTC.ui.canOpen(r.page)), rows = all.filter((r) => (!f.todo || (f.todo === 'yes') === (r.u !== 'done')) && (!f.every || r.every === f.every) && (!f.where || r.where === f.where));
    const pins = LTC.desk.posts(store.data, K.today()).filter((p) => LTC.desk.pinned(p, K.today())).slice(0, 3);
    return `${pins.length ? `<div class="of-pin">${pins.map((p) => `<a href="${link(`desk?open=${encodeURIComponent(p.id)}`)}"><b>${esc(p.kind)}</b> ${esc(p.title)}</a>`).join('')}</div>` : ''}${line(`${box('todo', '할 일', TODO)}${box('every', '주기', [['', '전체']].concat(['매월', '분기', '반기', '해마다', '필요할 때'].map((x) => [x, x])))}${box('where', '어디', [['', '전체'], ['수급자', '수급자'], ['직원', '직원'], ['기관', '기관']])}`, `${rows.length}가지`)}
      ${K.table(['주기', '할 일', '어디', '지금 상태', '남은 것', '열기'], rows.map((r) => `<tr data-rowgo="${esc(link(r.page))}"><td>${r.every}</td><th scope="row">${esc(r.name)}</th><td>${r.where}</td><td>${r.u === 'done' ? cell('done', '남은 것 없음') : cell(r.u, r.names.length ? `${r.names.length}명 남음` : r.u === 'over' ? '지남' : '남음')}</td><td class="l">${esc(r.names.length ? names(r.names) : r.left) || '<span class="mut">–</span>'}</td>${go(r.page)}</tr>`),
      { cls: 'od od-duty', none: '고른 조건에 맞는 할 일이 없습니다.', hint: `줄을 누르면 그 일을 하는 화면이 열립니다. 빨강은 기한이 지난 것, 진한 노랑은 7일 안에 할 것입니다.${NOWEEK()}` })}`;
  }

  /* ---------- 기관정보·보험 ---------- */
  function infoView() {
    const o = store.data.org, t = K.today(), liab = R.officeDoc('liab', store.data, { today: t, year: t.slice(0, 4) }), info = R.officeDoc('info', store.data, { today: t, year: t.slice(0, 4) }), rec = liab.rec, Y = LTC.YEARS[t.slice(0, 4)] || {};
    const row = (name, now, when, c) => `<tr><th scope="row">${name}</th><td>${now}</td><td>${when}</td>${c}</tr>`, v = (x) => esc(x || '') || '<span class="mut">비어 있음</span>', gap = ['name', 'careNo', 'owner', 'tel', 'address'].filter((k) => !String(o[k] || '').trim()).length;
    return `<div class="of-top"><div><b>기관명</b><span>${v(o.name)}</span></div><div><b>장기요양기관기호</b><span>${v(o.careNo)}</span></div><div><b>대표자</b><span>${v(o.owner)}</span></div><div><b>전화번호</b><span>${v(o.tel)}</span></div></div>
      ${K.table(['항목', '지금 값', '언제 바뀌나', '확인'], [
        row('기관 이름과 주소', v([o.name, o.address].filter(Boolean).join(', ')), '필요할 때', click('info=1', gap ? cell('todo', '고치기', `빈 칸 ${gap}곳`) : cell('done', '고치기'))),
        row('배상책임보험', rec.to ? `${rec.company ? `${esc(rec.company)}, ` : ''}${rec.from ? esc(rec.from.replace(/-/g, '.')) : ''} ~ ${esc(rec.to.replace(/-/g, '.'))}` : v(''), '해마다', click('doc=liab', cell(liab.st, liab.t))),
        row('홈페이지에 올린 정보', info.rec.at ? `${esc(info.rec.at.replace(/-/g, '.'))}에 확인` : v(''), '바뀐 날마다', click('doc=info', cell(info.st, info.t))),
        row('급여비용과 월 한도액', esc(Y.status || `${t.slice(0, 4)}년 고시`), '해마다 1월', go('settings', '기준값 보기')),
        row('급여 지급일', v(o.payday), '필요할 때', go('settings', '설정에서 고치기')),
        row('직인과 대표자 인장', `직인 ${o.stamp ? '있음' : '없음'}, 대표자 인장 ${o.ownerSeal ? '있음' : '없음'}`, '필요할 때', go('settings', o.stamp && o.ownerSeal ? '보기' : '올리기'))])}`;
  }
  function openInfo() {
    const o = store.data.org, F = [['name', '기관 이름', 1], ['careNo', '장기요양기관기호', 1], ['owner', '대표자 이름', 1], ['bizNo', '사업장관리번호'], ['tel', '전화번호', 1], ['fax', '팩스번호'], ['zip', '우편번호'], ['address', '소재지', 1]];
    K.win('기관 이름과 주소', `<div class="grid">${F.map(([k, l, need]) => `<label class="f"><span>${l}${need ? ' <b class="req">*</b>' : ''}</span><input type="text" name="${k}" value="${esc(o[k] || '')}" autocomplete="off"></label>`).join('')}</div>${K.flow('<span class="hint">처음 넣는 곳입니다</span>', `${K.go('report', '4대보험 신고서')}${K.go('labor', '근로계약서')}`)}`, K.SAVE, (form, el, dlg) => {
      form.addEventListener('submit', () => { F.forEach(([k]) => { o[k] = el(k).value.trim(); }); store.save(); dlg.close(); LTC.ui.renderRail(); render(); toast('저장했습니다.'); });
    });
  }

  /* ---------- 기관 서류 ---------- */
  const DOC = (id) => R.ODOCS.find((d) => d.id === id), PAGE = { rule: 'forms', guides: 'forms', grief: 'board?g=s-griev', ratio: 'pays?v=ratio', retire: 'pays?v=retire', ins5: 'report', liab: 'office?v=info', info: 'office?v=info', life: 'forms' };
  function docsView() {
    const o = opts(), all = R.ODOCS.map((d) => Object.assign({ x: R.officeDoc(d.id, store.data, o) }, d)), rows = all.filter((d) => hit(d.name, d.what) && (!f.todo || (f.todo === 'yes') === !!d.x.miss));
    return `${line(`${find('서류')}${box('year', '연도', years())}${box('todo', '할 일', TODO)}`, `${rows.length}가지`)}
      ${K.table(['서류', '지표', '갖출 것', '둔 곳·메모', '마지막 확인', '자료'], rows.map((d) => `<tr><th scope="row">${d.name}</th><td>${d.no}</td><td class="l">${d.what}</td><td class="l">${esc(d.x.rec.memo || '') || '<span class="mut">–</span>'}</td>${click(`doc=${d.id}`, cell(d.x.st, d.x.t))}${PAGE[d.id] ? go(PAGE[d.id]) : '<td class="mut">–</td>'}</tr>`),
      { cls: 'od', none: '고른 조건에 맞는 서류가 없습니다.', hint: '서류가 있는지 해마다 한 번 확인하고 그날을 적습니다. 지표 번호는 2027년 방문요양 평가 매뉴얼 기준입니다.' })}`;
  }
  /* 배상책임보험: 장기요양정보시스템의 등록 화면과 같은 칸. 보험회사 → 상품 → 특약·담보 순서로 목록에서 고르고, 없으면 직접 적는다 */
  function openLiab() {
    const I = LTC.liab, all = store.data.office = store.data.office || {}, book = all.docs = all.docs || {}, r = book.liab || {}, g = { company: r.company || '', product: r.product || '', rider: r.rider || '' }; let own = !I.known(r);
    const star = ' <b class="req">*</b>', field = (n, l, html) => `<label class="f${n}"><span>${l}</span>${html}</label>`, sel = (name, list, first, off) => LTC.ui.select([['', first]].concat(list), g[name], { name, disabled: off }), txt = (name) => `<input type="text" name="${name}" value="${esc(g[name])}" autocomplete="off">`;
    const pick = () => (own ? `${field(' wide', `보험회사명${star}`, txt('company'))}${field(' wide', `보험상품명${star}`, txt('product'))}${field(' wide', '특약 및 담보', txt('rider'))}`
      : `${field(' wide', `보험회사명${star}`, sel('company', I.companies().map((c) => [c, c]), '고르세요'))}${field(' wide', `보험상품명${star}`, sel('product', I.products(g.company).map((p) => [p.name, `${p.name}${p.end ? ` (${p.end.replace(/-/g, '.')} 판매 끝남)` : ''}`]), g.company ? '고르세요' : '보험회사를 먼저 고르세요', !g.company))}${field(' wide', `특약 및 담보${star}`, sel('rider', I.riders(g.company, g.product).map((x) => [x, x]), g.product ? '고르세요' : '보험상품을 먼저 고르세요', !g.product))}`);
    const date = (k, l) => field('', `${l}${star}`, `<input type="date" name="${k}" value="${esc(r[k] || '')}">`), time = (k, l) => field('', l, `<input type="text" name="${k}" value="${esc(r[k] || '00:00')}" inputmode="numeric" maxlength="5" placeholder="00:00" autocomplete="off">`);
    K.win('배상책임보험', `<p class="lb-how"><span class="hint">장기요양정보시스템에 등록한 내용과 같게 넣으세요.</span><button type="button" class="btn" id="lb-own"></button></p><div class="grid lb-pick" id="lb-pick"></div>
      <div class="grid" style="margin-top:14px">${field('', `보험증권번호${star}`, `<input type="text" name="no" value="${esc(r.no || '')}" autocomplete="off">`)}${date('apply', '청약일자')}${date('from', '시작일자')}${time('fromT', '시작시간')}${date('to', '종료일자')}${time('toT', '종료시간')}</div>
      <label class="f" style="margin-top:14px"><span>증권 둔 곳·메모</span><textarea name="memo" rows="2">${esc(r.memo || '')}</textarea></label>
      ${K.flow('<span class="hint">보험증권</span>', `${K.go('office?v=docs', '기관 서류')}${K.go('office', '기관 할 일')}`)}`, `${book.liab ? '<button type="button" class="btn danger" id="of-del">지우기</button>' : ''}${K.SAVE}`, (form, el, dlg) => {
      const done = (t) => { store.save(); dlg.close(); render(); toast(t); }, draw = () => { form.querySelector('#lb-pick').innerHTML = pick(); form.querySelector('#lb-own').textContent = own ? '목록에서 고르기' : '직접 입력'; };
      const only = () => { const p = I.products(g.company); if (g.company && !g.product && p.length === 1) g.product = p[0].name; const x = I.riders(g.company, g.product); if (g.product && !g.rider && x.length === 1) g.rider = x[0]; };
      if (!own && g.product && !g.rider) g.rider = I.NONE; draw();
      form.querySelector('#lb-pick').addEventListener('input', (e) => { if (own) g[e.target.name] = e.target.value; });
      form.querySelector('#lb-pick').addEventListener('change', (e) => { const n = e.target.name; g[n] = e.target.value; if (own) return; if (n === 'company') { g.product = ''; g.rider = ''; } if (n === 'product') g.rider = ''; only(); draw(); el(n).focus(); });
      form.querySelector('#lb-own').addEventListener('click', () => { own = !own; if (own && g.rider === I.NONE) g.rider = ''; if (!own && !I.known(g)) Object.assign(g, { company: '', product: '', rider: '' }); draw(); el('company').focus(); });
      form.addEventListener('submit', () => {
        const need = [['company', '보험회사명을'], ['product', '보험상품명을']].concat(own ? [] : [['rider', '특약 및 담보를']], [['no', '보험증권번호를'], ['apply', '청약일자를'], ['from', '시작일자를'], ['to', '종료일자를']]), lack = need.find(([k]) => !el(k).value.trim());
        if (lack) { el(lack[0]).focus(); toast(`${lack[1]} 넣어 주세요.`); return; }
        const wrong = ['fromT', 'toT'].find((k) => { const v = el(k).value.trim().replace(/^(\d{1,2}):?(\d\d)$/, (m, h, n) => `${h.padStart(2, '0')}:${n}`); el(k).value = v; return !/^([01]\d|2[0-3]):[0-5]\d$/.test(v); }); if (wrong) { el(wrong).focus(); toast('시간은 00:00 모양으로 넣어 주세요.'); return; }
        if (`${el('from').value} ${el('fromT').value}` >= `${el('to').value} ${el('toT').value}`) { el('to').focus(); toast('종료일자가 시작일자보다 빠릅니다.'); return; }
        const n = {}; ['company', 'product', 'rider', 'no', 'apply', 'from', 'fromT', 'to', 'toT', 'memo'].forEach((k) => { n[k] = el(k).value.trim(); }); if (n.rider === I.NONE) n.rider = ''; book.liab = n; done('저장했습니다.');
      });
      if (book.liab) form.querySelector('#of-del').addEventListener('click', async () => { if (!(await LTC.links.ask({ title: '배상책임보험 기록을 지울까요?', sections: LTC.links.list('이 기록을 쓰는 곳', '미작성으로 바뀜', ['기관 서류', '기관 할 일', '평가 지표별 현황']) }))) return; delete book.liab; done('지웠습니다.'); });
    });
  }
  function openDoc(id) {
    if (id === 'liab') { openLiab(); return; }
    const d = DOC(id), all = store.data.office = store.data.office || {}, book = all.docs = all.docs || {}, r = book[id] || {};
    K.win(d.name, `<p class="hint">${d.what}</p><div class="grid"><label class="f"><span>확인한 날 <b class="req">*</b></span><input type="date" name="at" max="${K.today()}" value="${esc(K.today())}"></label></div>
      <label class="f" style="margin-top:14px"><span>둔 곳·메모</span><textarea name="memo" rows="3" placeholder="예: 사무실 책장 2번 칸">${esc(r.memo || '')}</textarea></label>${r.at ? `<p class="hint">지난번에 확인한 날: ${esc(r.at)}</p>` : ''}
      ${K.flow(PAGE[id] ? K.go(PAGE[id], '자료 보기') : '<span class="hint">없음</span>', K.go('eval', '지표별 현황'))}`, `${book[id] ? '<button type="button" class="btn danger" id="of-del">지우기</button>' : ''}${K.SAVE}`, (form, el, dlg) => {
      const done = (t) => { store.save(); dlg.close(); render(); toast(t); };
      form.addEventListener('submit', () => { if (!el('at').value) { el('at').focus(); toast('확인한 날을 넣어 주세요.'); return; }
        book[id] = { memo: el('memo').value.trim(), at: el('at').value }; done('저장했습니다.'); });
      if (book[id]) form.querySelector('#of-del').addEventListener('click', async () => { if (!(await LTC.links.ask({ title: `‘${d.name}’ 기록을 지울까요?`, sections: LTC.links.list('이 기록을 쓰는 곳', '미작성으로 바뀜', ['기관 할 일', '평가 지표별 현황']) }))) return; delete book[id]; done('지웠습니다.'); });
    });
  }

  /* ---------- 수급자 서류 · 직원 서류 ---------- */
  const HUE = { '초기상담': 'consult', '시작 준비': 'assess', '이용 중': 'record', '보류': 'plan', '종결 중': 'close', '종결': 'close', '입사 준비': 'consult', '근무 중': 'record', '휴직 중': 'plan', '퇴사': 'close' }, stageCell = (s) => `<td class="nw"><i class="mdot d-${HUE[s]}"></i> ${s}</td>`;
  const docCell = (c) => { const html = cell(c.st, c.t, c.s); return c.n ? click(`note=${[c.n.who, c.n.pid, c.n.type, c.n.id || '', c.n.kind || '', c.n.ym || ''].join('|')}`, html) : c.meet ? click(`meet=${c.meet}`, html) : c.page ? click(`go=${c.page}`, html) : `<td>${html}</td>`; };
  const heads = (l) => l.map(([, name, no]) => `${name}<small>지표 ${no}</small>`), sheetRows = (l, D, first) => [[first, '상태'].concat(D.map(([, name, no]) => `${name} (지표 ${no})`))].concat(l.map((r) => [r.p.name, r.stage].concat(D.map(([k]) => [r.docs[k].t, r.docs[k].s].filter(Boolean).join(' ')))));
  let shown = [];
  function clientView() {
    loadWeekly(); const keep = K.keeperMap(), all = R.clientRows(store.data, opts()).sort((a, b) => K.byName(a.p, b.p)), lack = (r) => R.CDOCS.some(([k]) => r.docs[k].miss), who = Array.from(new Set(all.map((r) => keep[r.p.id]).filter(Boolean)));
    const rows = shown = all.filter((r) => hit(r.p.name) && (!f.todo || (f.todo === 'yes') === lack(r)) && (!f.stage || r.stage === f.stage) && (!f.who || keep[r.p.id] === f.who));
    return `${line(`${find('수급자')}${box('year', '연도', years())}${box('todo', '할 일', TODO)}${box('stage', '상태', [['', '전체'], ['이용 중', '이용 중'], ['보류', '보류'], ['종결 중', '종결 중'], ['종결', '종결']])}${who.length ? box('who', '담당', [['', '전체']].concat(who.map((id) => [id, K.staffName(id)]))) : ''}`, `${rows.length}명`)}
      ${K.table(['수급자', '상태'].concat(heads(R.CDOCS)), rows.map((r) => `<tr><th scope="row">${K.nameLink(r.p.id, r.p.name)}</th>${stageCell(r.stage)}${R.CDOCS.map(([k]) => docCell(r.docs[k])).join('')}</tr>`), { cls: 'rd', none: all.length ? '고른 조건에 맞는 분이 없습니다.' : `${year()}년에 이용한 수급자가 없습니다.`, hint: `종결한 분도 평가 대상으로 뽑힐 수 있어 함께 보입니다. 칸을 누르면 그 기록이 열립니다.${NOWEEK()}` })}`;
  }
  function staffView() {
    const all = R.staffRows(store.data, opts()).sort((a, b) => K.byName(a.p, b.p)), J = (s) => LTC.JOBS.find((j) => j.id === (s.job || 'caregiver')).label.split(' · ')[0], lack = (r) => R.SDOCS.some(([k]) => r.docs[k].miss);
    const rows = shown = all.filter((r) => hit(r.p.name) && (!f.todo || (f.todo === 'yes') === lack(r)) && (!f.stage || r.stage === f.stage) && (!f.job || J(r.p) === f.job));
    return `${line(`${find('직원')}${box('year', '연도', years())}${box('todo', '할 일', TODO)}${box('job', '직종', [['', '전체']].concat(Array.from(new Set(all.map((r) => J(r.p)))).map((j) => [j, j])))}${box('stage', '상태', [['', '전체'], ['입사 준비', '입사 준비'], ['근무 중', '근무 중'], ['휴직 중', '휴직 중'], ['퇴사', '퇴사']])}`, `${rows.length}명`)}
      ${K.table(['직원', '직종', '상태'].concat(heads(R.SDOCS)), rows.map((r) => `<tr><th scope="row">${K.staffLink(r.p.id, r.p.name)}</th><td>${esc(J(r.p))}</td>${stageCell(r.stage)}${R.SDOCS.map(([k]) => docCell(r.docs[k])).join('')}</tr>`), { cls: 'rd', none: all.length ? '고른 조건에 맞는 직원이 없습니다.' : `${year()}년에 근무한 직원이 없습니다.`, hint: '칸을 누르면 그 기록이 열립니다. 신규 교육은 입사한 날부터 7일 안에 합니다.' })}`;
  }

  /* ---------- 사전 준비자료 ---------- */
  function preView() {
    const l = R.sheets(store.data, opts());
    return `${line(box('year', '연도', years()), `${l.length}가지`)}
      ${K.table(['자료', '들어가는 것', '자료가 오는 곳', '인원', '만들기'], l.map((s) => `<tr><th scope="row">${s.name}</th><td class="l">${s.what}</td>${go(s.page, s.from)}<td>${s.n}</td><td><button type="button" class="btn small" data-make="${s.id}">엑셀로 받기</button></td></tr>`), { cls: 'od', hint: '평가 전에 내는 명단과 현황입니다. 공단이 보낸 양식이 따로 있으면 이 자료에서 옮겨 적으세요.' })}`;
  }
  const xlsx = (name, rows) => LTC.ui.download(`${year()}년_${name.replace(/\s/g, '_')}.xlsx`, LTC.sheet.writeXlsx(rows, name.slice(0, 20)));

  const PRINT = '<button type="button" class="btn" id="of-xlsx">엑셀로 받기</button><button type="button" class="btn" id="of-print">인쇄</button>', ONLY = '<button type="button" class="btn" id="of-print">인쇄</button>';
  const LACK = '<button type="button" class="btn" data-sglack>서명 없는 서류 엑셀</button>';
  const VIEWS = { todo: ['기관 할 일', todoView, ONLY], info: ['기관정보·보험', infoView, `<a class="btn" href="${link('settings')}">설정·백업</a>`], client: ['수급자 서류', clientView, LACK + PRINT], staff: ['직원 서류', staffView, LACK + PRINT], docs: ['기관 서류', docsView, ONLY], pre: ['사전 준비자료', preView, ''] };
  const U = LTC.orgDueUI; U.tabs && LTC.orgDue.TABS.forEach(([k]) => { VIEWS[k] = ['신고·안전·개인정보', () => U.view(k), `${U.tabs(k)}<button type="button" class="btn" id="od-print">인쇄</button>`]; });
  start(() => { if (!f.year) f.year = K.today().slice(0, 4); const [title, view, act] = VIEWS[VIEW]; app.innerHTML = `${bar(title, act)}${view()}${K.DIALOG}`; });
  K.clicks({ ...U.clicks, doc: openDoc, info: openInfo, note: (v) => { const [who, pid, type, id, kind, ym] = v.split('|'); LTC.notesUI.open(who, pid, type, id, { kind, ym }); }, meet: (id) => { LTC.ui.goTo(link(`meetings?open=${encodeURIComponent(id)}`)); }, go: (v) => { LTC.ui.goTo(link(v)); },
    make: (id) => { const s = R.sheets(store.data, opts()).find((x) => x.id === id); xlsx(s.name, s.rows); toast(`${s.name}을 만들었습니다.`); } },
  { 'od-print': () => U.print(), 'of-print': () => LTC.print.table({ title: (VIEWS[VIEW] || [''])[0], left: `${K.today().replace(/-/g, '.')} 기준` }), 'of-xlsx': () => (VIEW === 'client' ? xlsx('수급자 서류', sheetRows(shown, R.CDOCS, '수급자')) : xlsx('직원 서류', sheetRows(shown, R.SDOCS, '직원'))) });
  // 기관 할 일: 줄 어디를 눌러도 그 일을 하는 화면으로 간다
  document.addEventListener('click', (e) => { const tr = e.target.closest('tr[data-rowgo]'); if (tr && !e.target.closest('a, button, input, select') && !String(window.getSelection())) LTC.ui.goTo(tr.dataset.rowgo); });
})();
