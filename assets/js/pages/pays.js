/* 직원 급여의 따로 챙기는 돈과 기준: 퇴직적립금, 장기근속장려금, 보수교육비, 인건비 비율, 신고 자료, 수당·공제 기준 */
(() => {
  const LTC = window.LTC, { store, fmt, num, sum } = LTC, K = LTC.kit, V = LTC.payview;
  const { app, bar, esc, won, start, render, renderRail, empty, link, monthLabel, toast, select } = LTC.ui, { cell, click } = K;
  const VIEW = (/[?&]v=(retire|long|edu|ratio|report|rule|old|deal|audit)\b/.exec(location.search) || [])[1] || 'report';
  const f = { q: '', job: '', form: '', todo: '', year: '', kind: '' }, { box, find, hit, line } = K.filters(f);
  const year = () => f.year || LTC.ui.ym.slice(0, 4), years = () => Array.from(new Set(Object.keys(store.data.months).map((m) => m.slice(0, 4)).concat(LTC.ui.ym.slice(0, 4)))).sort().reverse().map((y) => [y, y]);
  const memo = {}, compute = (ym) => (memo[ym] = memo[ym] || LTC.computeMonth(store.data, ym)), fresh = () => Object.keys(memo).forEach((k) => delete memo[k]);
  const TODO = [['', '전체'], ['yes', '있음'], ['no', '없음']], hm = (l) => ['직원'].concat(l, Array.from({ length: 12 }, (_, i) => `${i + 1}월`)), jobs = (rows) => [['', '전체']].concat(Array.from(new Set(rows.map((r) => r.job))).map((j) => [j, j]));
  const day = (d) => (d ? K.dayText(d) : ''), noData = () => empty('이달 실적이 없습니다.', `<a class="btn main" href="${link('claims')}">청구자료 올리기</a>`);

  /* 퇴직적립금 */
  function retireView() {
    const all = V.payRows(compute(LTC.ui.ym)); if (!all.length) return noData();
    const rows = all.filter((r) => hit(r.name) && (!f.job || r.job === f.job) && (!f.form || r.form === f.form));
    return `${line(`${find('직원')}${box('job', '직종', jobs(all))}${box('form', '급여 형태', [['', '전체'], ['시급', '시급'], ['월급', '월급']])}`, `${rows.length}명`)}
      ${K.table(['직원', '직종', '입사일', '그달 임금', '적립 금액', '이체'], rows.map((r) => `<tr><th scope="row">${K.staffLink(r.id, r.name)}</th><td>${esc(r.job)}</td><td>${esc((r.p.staff.join || '–').replace(/-/g, '.'))}</td><td class="r">${won(r.gross)}</td><td class="r">${r.save ? won(r.save) : '–'}</td>
        ${r.retireState === 'na' ? `<td>${cell('none', '적립 대상 아님')}</td>` : click(`mark=${r.id}`, r.retireState === 'done' ? cell('done', day(r.retire.date), r.retire.how) : r.retireState === 'diff' ? cell('soon', '금액 바뀜', `${won(num(r.retire.amount))} 넣음`) : cell('todo', '넣기 전'))}</tr>`),
      { foot: `<tr><th scope="row" colspan="3">합계</th><td class="r">${won(sum(rows, (r) => r.gross))}</td><td class="r">${won(sum(rows, (r) => r.save))}</td><td></td></tr>`, hint: '적립 금액은 그달 임금의 12분의 1입니다. 주 15시간 미만인 직원은 적립 대상이 아닙니다. 이체 칸을 누르면 넣은 날을 적습니다.' })}`;
  }
  const HOW = [['퇴직연금', '퇴직연금'], ['적립 통장', '적립 통장']];
  function openMark(id) {
    const ym = LTC.ui.ym, all = V.payRows(compute(ym)).filter((r) => r.retireState !== 'na'), one = id && all.find((r) => r.id === id), todo = one ? [one] : all.filter((r) => r.retireState !== 'done'), old = one && one.retire;
    if (!todo.length) { toast('넣을 직원이 없습니다. 모두 적었습니다.'); return; }
    K.win(`${one ? `${one.name} ` : ''}${monthLabel(ym)} 퇴직적립금`, `<dl class="cp-sum"><div><dt>직원</dt><dd>${todo.length}명</dd></div><div class="todo"><dt>적립 금액</dt><dd>${won(sum(todo, (r) => r.save))}</dd></div></dl>
      <div class="grid"><label class="f"><span>넣은 날 <b class="req">*</b></span><input type="date" name="date" value="${esc((old || {}).date || K.today())}"></label></div><h3>방법</h3>${K.radios('how', HOW, (old || {}).how || '퇴직연금', '방법')}
      ${K.flow(K.go('payroll', '급여대장'), K.go('profit', '수익률'))}`, `${old ? '<button type="button" class="btn danger" id="pv-del">지우기</button>' : ''}${K.SAVE}`, (form, el, dlg) => {
      const book = store.monthOf(ym).retire = store.monthOf(ym).retire || {}, done = (t) => { store.save(); dlg.close(); fresh(); render(); toast(t); };
      form.addEventListener('submit', () => { if (!el('date').value) { el('date').focus(); toast('넣은 날을 적어 주세요.'); return; } todo.forEach((r) => { book[r.id] = { date: el('date').value, amount: r.save, how: el('how').value }; }); done(`${todo.length}명을 저장했습니다.`); });
      if (old) form.querySelector('#pv-del').addEventListener('click', async () => { if (!(await LTC.links.ask({ title: `${LTC.kit.staffName(id)} 퇴직금 기록을 지울까요?`, sections: LTC.links.list('이 금액이 들어간 곳', LTC.links.REDO, [`${monthLabel(ym)} 퇴직금`, `${ym.slice(0, 4)}년 결산`]) }))) return; delete book[id]; done('넣은 기록을 지웠습니다.'); });
    });
  }

  /* 장기근속장려금 */
  function longView() {
    const all = V.longRows(store.data, year(), compute), rows = all.filter((r) => hit(r.name));
    return `${line(`${find('요양보호사')}${box('year', '연도', years())}`, `${rows.length}명, 받은 장려금 ${won(sum(rows, (r) => r.total))}`)}
      ${K.table(hm(['입사일']).concat('계속 근무'), rows.map((r) => `<tr><th scope="row">${K.staffLink(r.id, r.name)}</th><td>${esc(r.join.replace(/-/g, '.')) || '–'}</td>${r.cells.map((c) => (!c || c.state === 'none' ? '<td class="mut">–</td>' : `<td title="${c.amount ? `장려금 ${won(c.amount)}` : c.state === 'short' ? `${fmt(c.need)}시간이 안 됨` : '근속 12개월이 안 됨'}">${c.state === 'wait' ? fmt(c.hours) : cell(c.state === 'done' ? 'done' : 'todo', fmt(c.hours))}</td>`)).join('')}<td>${r.months}개월</td></tr>`),
      { cls: 'pv12', none: `${year()}년에 넣은 실적이 없습니다.`, hint: '숫자는 가족요양을 뺀 그달 근무시간입니다. 초록은 장려금이 나온 달, 노랑은 시간이 모자란 달(방문 60시간, 월급제 120시간), 색이 없는 것은 근속 12개월이 안 된 달입니다.' })}`;
  }

  /* 보수교육비 */
  function eduView() {
    const y = year(), all = V.eduRows(store.data, y, (s) => (!s.leave || s.leave.slice(0, 4) >= y) && LTC.board.bosuDue(s, y, store.data)), rows = all.filter((r) => hit(r.name) && (!f.todo || (f.todo === 'yes') === (r.state !== 'done')));
    return `${line(`${find('직원')}${box('year', '연도', years())}${box('todo', '할 일', TODO)}`, `${rows.length}명`)}
      ${K.table(['직원', '이수한 날', '교육 시간', '급여 반영'], rows.map((r) => `<tr><th scope="row">${K.staffLink(r.id, r.name, 'edu')}</th>${click(`edurec=${r.id}`, r.rec ? cell('done', day(r.rec.date)) : cell('todo', '이수 전'))}<td>${r.rec ? '8시간' : '–'}</td>
        ${!r.rec && !r.pay ? `<td>${cell('none', '이수한 뒤에')}</td>` : click(`edupay=${r.id}`, r.pay ? cell('done', `${Number(r.pay.ym.slice(5))}월 급여`, won(r.pay.amount)) : cell('todo', '급여에 넣기'))}</tr>`),
      { none: `${y}년 보수교육 대상이나 이수한 직원이 없습니다.`, hint: '보수교육은 2년에 한 번 8시간입니다. 홀수 해에는 홀수년생, 짝수 해에는 짝수년생 요양보호사가 대상입니다. 급여에 넣으면 그달 급여대장의 보수교육비로 더해집니다.' })}`;
  }
  function openEduPay(id) {
    const y = year(), r = V.eduRows(store.data, y, () => true).find((x) => x.id === id); if (!r) return;
    const list = Array.from(new Set([LTC.ui.ym].concat(Object.keys(store.data.months), r.pay ? r.pay.ym : []))).filter((m) => m >= (r.rec ? r.rec.date.slice(0, 7) : `${y}-01`) && !(store.data.months[m] || {}).closed).sort().reverse(), locked = r.pay && store.data.months[r.pay.ym].closed;
    if (locked) { toast(`${monthLabel(r.pay.ym)} 급여를 마감해 고칠 수 없습니다. 급여대장에서 마감을 푸세요.`); return; }
    if (!list.length) { toast('이수한 달 뒤로 마감하지 않은 급여 월이 없습니다.'); return; }
    const p = compute(list[0]).pays.find((x) => x.staff.id === id), wage = p ? Math.round(p.ordinary) : 0;
    K.win(`${r.name} 보수교육비`, `<dl class="cp-sum"><div><dt>이수한 날</dt><dd>${r.rec ? esc(r.rec.date) : '–'}</dd></div><div><dt>교육 시간</dt><dd>8시간</dd></div></dl>
      <div class="grid"><label class="f"><span>급여 월 <b class="req">*</b></span>${select(list.map((m) => [m, monthLabel(m)]), r.pay ? r.pay.ym : list[0], { name: 'ym' })}</label><label class="f"><span>금액 <b class="req">*</b></span><input type="text" inputmode="numeric" name="amount" value="${r.pay ? fmt(r.pay.amount) : ''}"></label></div>
      ${wage ? `<p class="hint">이 직원의 통상시급 ${won(wage)}으로 8시간이면 ${won(wage * 8)}입니다. <button type="button" class="link" id="pv-fill">이 금액 넣기</button></p>` : ''}
      ${K.flow(K.go('board?g=s-edu', '교육 기록'), K.go('payroll', '급여대장'))}`, `${r.pay ? '<button type="button" class="btn danger" id="pv-del">급여에서 빼기</button>' : ''}${K.SAVE}`, (form, el, dlg) => {
      const put = (ym, amount) => { if (r.pay) V.setEdu(store.monthOf(r.pay.ym), id, 0); if (ym) V.setEdu(store.monthOf(ym), id, amount); store.save(); dlg.close(); fresh(); renderRail(); render(); toast(ym ? `${monthLabel(ym)} 급여에 ${won(amount)}을 넣었습니다.` : '급여에서 뺐습니다.'); };
      const fill = form.querySelector('#pv-fill'); if (fill) fill.addEventListener('click', () => { el('amount').value = fmt(wage * 8); });
      form.addEventListener('submit', () => { const n = Math.max(0, num(el('amount').value)); if (!n) { el('amount').focus(); toast('금액을 넣어 주세요.'); return; } put(el('ym').value, n); });
      if (r.pay) form.querySelector('#pv-del').addEventListener('click', async () => { if (await LTC.links.ask({ title: `${LTC.kit.staffName(id)} 보수교육 급여를 뺄까요?`, sections: LTC.links.list('이 금액이 들어간 급여', LTC.links.REDO, [{ d: r.pay.ym, t: won(r.pay.amount) }]).concat(LTC.links.list('보수교육 기록', LTC.links.STAY, r.rec ? [{ d: r.rec.date, t: r.rec.text || '' }] : [])), verb: '빼기' })) put('', 0); });
    });
  }

  /* 인건비 비율 */
  function ratioView() {
    const rows = V.ratioRows(store.data, year(), compute, (m) => !LTC.ui.unready(m)), c = (r, v) => (v === null || v === undefined ? '<td class="mut">–</td>' : `<td>${cell(v < r.target ? 'todo' : 'done', v.toFixed(1))}</td>`);
    return `${line(box('year', '연도', years()), `${rows.length}가지`)}
      ${K.table(['급여', '그해 기준'].concat(hm([]).slice(1), '한 해'), rows.map((r) => `<tr><th scope="row">${esc(r.label)}</th><td>${r.target}%</td>${r.cells.map((v) => c(r, v)).join('')}${c(r, r.pct)}</tr>`), { cls: 'pv12', none: `${year()}년에 비율을 낼 실적이 없습니다.`,
        hint: '급여비용 가운데 요양보호사 등 장기요양요원의 인건비로 쓴 비율(%)입니다. 초록은 기준을 넘긴 달, 노랑은 모자란 달입니다. 공단은 한 해 합계로 봅니다. 급여계약이 덜 된 달은 비워 둡니다.' })}`;
  }

  /* 신고 자료 */
  function reportView() {
    const ym = LTC.ui.ym, m = compute(ym), next = store.shiftMonth(ym, 1), due = `${Number(next.slice(5))}월 10일까지`, filing = m.warnings.filter((w) => w.tag === '신고').length, pays = m.pays.filter((p) => p.gross), net = pays.filter((p) => p.net > 0), t = (k) => sum(pays, (p) => p[k]), H = Number(ym.slice(5)) <= 6;
    if (!pays.length) return noData();
    const row = (name, where, when, what, page, text, st) => `<tr><th scope="row">${name}</th><td>${where}</td><td>${when}</td><td class="l">${what}</td>${click(`go=${page}`, cell(st || 'plain', text))}</tr>`, noAcc = net.filter((p) => !(p.staff.bank && p.staff.account)).length;
    return `${line('', '5가지')}${K.table(['자료', '어디에', '언제', '내용', '받기'], [
      row('원천세 신고 자료', '홈택스', due, `${pays.length}명, 소득세 ${won(t('tax'))}`, 'tax', '열기'),
      row('지방소득세', '위택스', due, `지방소득세 ${won(t('localTax'))}`, 'tax', '열기'),
      row('간이지급명세서', '홈택스', H ? '7월 말까지' : '다음 해 1월 말까지', `${H ? '1~6월' : '7~12월'} 직원별 지급액`, 'tax', '열기'),
      row('4대보험 신고서', '4대보험 정보연계센터', '입사, 퇴사, 근무시간이 바뀐 때', filing ? `신고할 일 ${filing}건` : '이달 신고할 일 없음', 'report', filing ? `${filing}건 확인` : '열기', filing ? 'todo' : ''),
      row('급여이체 파일', '은행', esc(m.ctx.org.payday || '급여일'), `${net.length}명, ${won(sum(net, (p) => p.net))}${noAcc ? `, 계좌 없음 ${noAcc}명` : ''}`, 'payroll?bank=1', noAcc ? '계좌 확인' : '열기', noAcc ? 'todo' : '')],
    { hint: '여기서 받은 자료를 확인한 뒤 홈택스와 은행에는 직접 올립니다.' })}`;
  }

  /* 수당·공제 기준. 금액은 그달에 쓰는 요율에서 가져온다 */
  const OWN = { '근속수당': 'tenure', '연장·야간·휴일수당': 'five' }, DEAL = ['기본급', '주휴수당', '연차수당', '식대·차량유지비', '고용보험료 지원', '가족요양 본인부담금'];
  /* 센터가 정하는 기준은 표에서 바로 고친다. 마감한 달의 급여는 바뀌지 않는다 */
  function openRule(k) {
    const org = store.data.org, ten = k === 'tenure';
    K.win(ten ? '근속수당 고치기' : '연장·야간·휴일수당 고치기', ten ? `<label class="f">일반요양 1시간에 주는 금액<input type="number" name="v" min="0" step="10" inputmode="numeric" value="${num(org.tenurePay === undefined ? 500 : org.tenurePay)}"></label><p class="hint">입사한 지 1년이 지난 직원에게 줍니다. 0을 넣으면 주지 않습니다. 마감한 달은 바뀌지 않습니다.</p>` : `${K.radios('v', [['1', '5인 이상 사업장 (가산해서 줌)'], ['', '5인 미만 사업장 (가산 없음)']], org.five === false ? '' : '1', '사업장 크기')}<p class="hint">상시근로자 5인 이상이면 연장·야간·휴일근로에 가산수당을 줘야 합니다. 마감한 달은 바뀌지 않습니다.</p>`, K.SAVE, (form, f) => {
      form.addEventListener('submit', () => { if (ten) store.data.org.tenurePay = Math.max(0, Math.round(Number(f('v').value) || 0)); else store.data.org.five = f('v').value === '1'; store.save(); document.getElementById('dlg').close(); render(); toast('저장했습니다.'); }); });
  }
  function ruleView() {
    const r = LTC.ratesFor(LTC.ui.ym, store.data.rateOverrides), org = store.data.org, pc = (n) => `${Math.round(n * 10000) / 10000}%`, ten = num(org.tenurePay === undefined ? 500 : org.tenurePay);
    const all = [
      ['지급', '기본급', '시급 × 근무시간, 1회 금액 × 방문 횟수, 또는 월급', '과세', '모두'], ['지급', '주휴수당', '주 15시간 이상이면 하루치. 급여계약에 따라 기본급에 들어 있거나 따로 더함', '과세', '주 15시간 이상'],
      ['지급', '연차수당', '급여계약에서 기본급에 넣었거나, 근무·수당에 넣은 시간', '과세', '대상 직원'], ['지급', '연장·야간·휴일수당', org.five === false ? '5인 미만으로 정해 가산하지 않음' : '연장 1.5배, 야간 0.5배 추가, 휴일 1.5배(8시간 넘으면 2배)', '과세', '그 시간에 일한 직원'],
      ['지급', '식대·차량유지비', '급여계약에 정한 금액', '각각 월 20만원까지 비과세', '정한 직원'], ['지급', '근속수당', ten ? `일반요양 1시간에 ${won(ten)}` : '주지 않음', '과세', '1년 넘게 일한 직원'],
      ['지급', '중증수당', '1·2등급 수급자 방문 가산금 그대로', '과세', '방문한 직원 (가족요양 제외)'], ['지급', '장기근속장려금', '공단 지급액 전액', '과세, 4대보험은 안 뗌', '12개월 이상, 월 60시간 이상'],
      ['지급', '고용보험료 지원', '직원이 낼 고용보험료만큼', '과세', '가족요양·방문목욕을 한 직원'], ['지급', '보수교육비', '교육받은 시간의 급여', '과세', '보수교육을 이수한 직원'],
      ['공제', '국민연금', `${pc(r.np / 2)}`, '–', '월 60시간 이상, 만 60세 미만'], ['공제', '건강보험', `${pc(r.hi / 2)}`, '–', '월 60시간 이상'], ['공제', '장기요양보험', `건강보험료의 ${pc(r.ltc)}`, '–', '건강보험에 든 직원'], ['공제', '고용보험', pc(r.ei), '–', '가입 직원 (대표자 제외)'],
      ['공제', '소득세·지방소득세', '간이세액표, 지방소득세는 소득세의 10%', '–', '세금이 나오는 직원'], ['공제', '가족요양 본인부담금', '급여계약에서 급여공제로 정한 금액', '–', '급여공제에 동의한 가족요양 직원']];
    const rows = all.filter((x) => !f.kind || x[0] === f.kind);
    return `${line(box('kind', '구분', [['', '전체'], ['지급', '지급'], ['공제', '공제']]), `${rows.length}가지`)}
      ${K.table(['구분', '항목', '계산하는 방법', '과세', '누구에게', '바꾸는 곳'], rows.map((x) => `<tr><td>${x[0]}</td><th scope="row">${x[1]}</th><td class="l">${esc(x[2])}</td><td>${x[3]}</td><td>${x[4]}</td>${OWN[x[1]] ? K.click(`rule=${OWN[x[1]]}`, K.cell('plain', '고치기')) : DEAL.includes(x[1]) ? `<td><a href="${link('contracts')}">급여계약</a></td>` : '<td class="mut">법령·고시</td>'}</tr>`), { hint: `${monthLabel(LTC.ui.ym)}에 쓰는 기준입니다. 자세한 계산과 근거 법령은 <a href="${link('guide')}">계산 기준 전체</a>에서 봅니다.` })}`;
  }

  /* 지난 급여대장: 예전 시스템에서 옮겨 온 급여대장. 달마다 또는 직원마다 본다. 여기 금액은 고치지 않고 그대로 둔다 */
  const o = { ym: (/[?&]ym=(\d{4}-\d{2})\b/.exec(location.search) || [])[1] || '', who: new URLSearchParams(location.search).get('id') || '', busy: false, all: null };
  const WG = [['pay', '지급'], ['ded', '공제'], ['org', '기관부담금'], ['svc', '서비스별 급여']], n0 = (v) => (v ? fmt(v) : '–'), hrs = (v) => (v ? String(Math.round(v * 100) / 100) : '–'), labelText = (s) => s.replace('(비과세)', ' (비과세)');
  const oldMonths = () => Object.keys((store.data.arch || {}).wage || {}).sort();
  /* 표에 쓸 칸: 그 자료에 한 번이라도 금액이 있는 항목만 */
  const wageCols = (rows) => WG.map(([k, l]) => [k, l, [...new Set(rows.flatMap((r) => Object.keys(r[k] || {})))]]).filter((x) => x[2].length && (f.part === 'all' || x[0] === 'pay' || x[0] === 'ded'));
  function wageTable(rows, first, lead) {   // first: 첫 칸 제목, lead: 첫 칸 내용
    const G = wageCols(rows), S = { pay: ['소득합계', 'sum'], ded: ['공제합계', 'cut'] }, t = (fn) => sum(rows, fn), head = [first, '직책', '구분', '시간', '일수'];
    return `<div class="scroll bd-wrap"><table class="bd v2 lk wg-t" data-sort-keep><thead><tr>${head.map((h) => `<th scope="col" rowspan="2">${h}</th>`).join('')}${G.map(([k, l, c]) => `<th scope="colgroup" colspan="${c.length + (S[k] ? 1 : 0)}">${l}</th>`).join('')}<th scope="col" rowspan="2">실수령액</th></tr><tr>${G.map(([k, , c]) => c.map((x) => `<th scope="col">${esc(labelText(x))}</th>`).join('') + (S[k] ? `<th scope="col">${S[k][0]}</th>` : '')).join('')}</tr></thead>
      <tbody>${rows.map((r) => `<tr><th scope="row">${lead(r)}</th><td>${esc(r.job.replace(/\(.*\)/, ''))}</td><td>${esc(r.k)}</td><td class="r">${hrs(r.h)}</td><td class="r">${r.d || '–'}</td>${G.map(([k, , c]) => c.map((x) => `<td class="r">${n0((r[k] || {})[x])}</td>`).join('') + (S[k] ? `<td class="r"><b>${n0(r[S[k][1]])}</b></td>` : '')).join('')}<td class="r"><b>${n0(r.net)}</b></td></tr>`).join('')}</tbody>
      <tfoot><tr><th scope="row" colspan="3">합계</th><td class="r">${hrs(t((r) => r.h))}</td><td></td>${G.map(([k, , c]) => c.map((x) => `<td class="r">${n0(t((r) => (r[k] || {})[x] || 0))}</td>`).join('') + (S[k] ? `<td class="r">${n0(t((r) => r[S[k][1]]))}</td>` : '')).join('')}<td class="r">${n0(t((r) => r.net))}</td></tr></tfoot></table></div>`;
  }
  let shown = null; // 지금 보이는 표 {title, rows, person}
  function oldView() {
    const ms = oldMonths(); shown = null; if (!ms.length) return empty('옮겨 온 급여대장이 없습니다.', `<a class="btn main" href="${link('upload')}">급여대장 파일 올리기</a>`);
    if (!f.by) f.by = o.who ? 'staff' : 'month'; const by = box('by', '보기', [['month', '달마다'], ['staff', '직원마다'], ['year', '연도 합계']]), part = box('part', '항목', [['', '지급·공제'], ['all', '기관부담금까지']]), A = LTC.arch;
    if (f.by === 'year') { const y = f.year && ms.some((m) => m.startsWith(f.year)) ? f.year : ms[ms.length - 1].slice(0, 4), l = ms.filter((m) => m.startsWith(y)).map((m) => [m, A.at('wage', m)]), t = (k) => sum(l, ([, r]) => (r.sum || {})[k] || 0);
      return `${line(`${by}${box('year', '연도', [...new Set(ms.map((m) => m.slice(0, 4)))].reverse().map((x) => [x, `${x}년`]))}`, `${l.length}개월, 실수령액 ${won(t('net'))}`)}${K.table(['급여 월', '직원 수', '근로시간', '소득합계', '공제합계', '실수령액', '기관부담금'], l.map(([m, r]) => `<tr><th scope="row"><button type="button" class="link" data-wmonth="${m}">${monthLabel(m)}</button></th><td class="r">${r.n}</td>${['h', 'sum', 'cut', 'net', 'org'].map((k) => `<td class="r">${n0((r.sum || {})[k])}</td>`).join('')}</tr>`), { foot: `<tr><th scope="row" colspan="2">합계</th>${['h', 'sum', 'cut', 'net', 'org'].map((k) => `<td class="r">${n0(Math.round(t(k) * 10) / 10)}</td>`).join('')}</tr>`, hint: '기관부담금에는 4대보험 회사 몫과 퇴직적립금이 들어 있습니다. 급여 월을 누르면 직원마다의 금액이 열립니다.' })}`; }
    if (f.by === 'staff') {
      if (!o.all) { if (!o.busy) { o.busy = true; Promise.all(ms.map((m) => A.get('wage', m).then((v) => [m, v]))).then((l) => { o.all = l.filter((x) => x[1]); o.miss = l.length - o.all.length; o.busy = false; render(); }); } return `${line(by, '')}<p class="hint" role="status">급여대장 ${ms.length}개월을 불러오는 중입니다…</p>`; }
      const P = new Map(); o.all.forEach(([m, l]) => l.forEach((r) => { const k = r.id || `${r.n}|${r.b}`, p = P.get(k) || { k, n: r.n, b: r.b, rows: [] }; p.rows.push(Object.assign({ m }, r)); P.set(k, p); })); const list = [...P.values()].sort((a, b) => a.n.localeCompare(b.n, 'ko')), cur = P.get(o.who);
      if (cur) { const rows = cur.rows.sort((a, b) => a.m.localeCompare(b.m)); shown = { title: `${cur.n} 지난 급여대장`, rows, person: true }; return `${line(`${by}<button type="button" class="btn small" id="wg-back">‹ 직원 목록</button><b>${/\|/.test(cur.k) ? esc(cur.n) : K.staffLink(cur.k, cur.n, 'pay')}</b>${part}`, `${rows.length}개월, 실수령액 ${won(sum(rows, (r) => r.net))}`)}${wageTable(rows, '급여 월', (r) => `<button type="button" class="link nw" data-wmonth="${r.m}">${monthLabel(r.m)}</button>${audit.mark(r, r.m)}`)}`; }
      const l = list.filter((p) => hit(p.n)), s = (p, k) => sum(p.rows, (r) => r[k]);
      return `${o.miss ? `<p class="hint err">${o.miss}개월은 불러오지 못했습니다. 로그인했는지 확인하세요.</p>` : ''}${line(`${by}${find('직원')}`, `${l.length}명`)}${K.table(['직원', '생년월일', '입사일', '처음 받은 달', '마지막 받은 달', '달 수', '소득합계', '실수령액'], l.map((p) => { const ms2 = p.rows.map((r) => r.m).sort(); return `<tr><th scope="row"><button type="button" class="link" data-wwho="${esc(p.k)}">${esc(p.n)}</button></th><td>${esc(p.b)}</td><td>${esc(p.rows[p.rows.length - 1].j)}</td><td>${ms2[0]}</td><td>${ms2[ms2.length - 1]}</td><td class="r">${p.rows.length}</td><td class="r">${n0(s(p, 'sum'))}</td><td class="r">${n0(s(p, 'net'))}</td></tr>`; }), { hint: '이름을 누르면 그 직원이 달마다 받은 급여가 항목별로 열립니다.' })}`;
    }
    const m = ms.includes(o.ym) ? o.ym : (o.ym = ms.includes(LTC.ui.ym) ? LTC.ui.ym : ms[ms.length - 1]), pickM = `<label class="fsel on"><span>급여 월</span>${select(ms.slice().reverse().map((x) => [x, monthLabel(x)]), m, { name: 'wg-ym' })}</label>`;
    if (!o.rows || o.rows[0] !== m) { A.get('wage', m).then((v) => { o.rows = [m, v]; render(); }); return `${line(`${by}${pickM}`, '')}<p class="hint" role="status">${monthLabel(m)} 급여대장을 불러오는 중입니다…</p>`; }
    if (!o.rows[1]) return `${line(`${by}${pickM}`, '')}<p class="hint err">이 달 급여대장을 불러오지 못했습니다. 로그인했는지 확인한 뒤 다시 열어 주세요. <button type="button" class="link" id="wg-again">다시 불러오기</button></p>`;
    const rows = o.rows[1].filter((r) => hit(r.n)); shown = { title: `${monthLabel(m)} 지난 급여대장`, rows };
    return `${line(`${by}${pickM}${find('직원')}${part}`, `${rows.length}명, 실수령액 ${won(sum(rows, (r) => r.net))}`)}${wageTable(rows, '직원', (r) => `<button type="button" class="link nw" data-wwho="${esc(r.id || `${r.n}|${r.b}`)}">${esc(r.n)}</button>${audit.mark(r, m)}`)}<p class="hint">예전 시스템에서 옮겨 온 급여대장을 그대로 둔 것입니다. 이름을 누르면 그 직원이 달마다 받은 급여가 열립니다.</p>`;
  }
  function oldXlsx() { if (!shown) { toast('달이나 직원을 고른 뒤 받아 주세요.'); return; } const G = WG.map(([k, , ]) => [k, [...new Set(shown.rows.flatMap((r) => Object.keys(r[k] || {})))]]), T = { ded: '공제 ', org: '기관부담 ', svc: '서비스별 ', pay: '' };
    const h = [shown.person ? '급여 월' : '직원', '생년월일', '입사일', '직책', '급여구분', '근로시간', '근로일수'].concat(G.flatMap(([k, c]) => c.map((x) => T[k] + x).concat(k === 'pay' ? '소득합계' : k === 'ded' ? '공제합계' : [])), '실수령액');
    LTC.ui.download(`${shown.title.replace(/\s/g, '_')}.xlsx`, LTC.sheet.writeXlsx([h].concat(shown.rows.map((r) => [shown.person ? r.m : r.n, r.b, r.j, r.job, r.k, r.h, r.d].concat(G.flatMap(([k, c]) => c.map((x) => (r[k] || {})[x] || 0).concat(k === 'pay' ? r.sum : k === 'ded' ? r.cut : [])), r.net))), '지난 급여대장')); }

  const deals = LTC.dealsUI({ f, line, find, box, hit }), audit = LTC.auditUI({ f, line, find, box, hit });
  const VIEWS = { audit: ['급여 점검', () => audit.view(), '<button type="button" class="btn" id="pa-xlsx">엑셀로 받기</button>'], deal: ['지난 근로계약', () => deals.view(), '<button type="button" class="btn" id="dl-print">인쇄</button><button type="button" class="btn" id="dl-make">급여대장으로 다시 정리</button>'], old: ['지난 급여대장', oldView, '<button type="button" class="btn" id="wg-xlsx">엑셀로 받기</button><button type="button" class="btn" id="wg-print">인쇄</button>'], retire: ['퇴직적립금', retireView, '<button type="button" class="btn" id="pv-print">인쇄</button><button type="button" class="btn main" id="pv-all">한꺼번에 적기</button>'], long: ['장기근속장려금', longView], edu: ['보수교육비', eduView], ratio: ['인건비 비율', ratioView], report: ['신고 자료', reportView], rule: ['수당·공제 기준', ruleView, `<a class="btn" href="${link('guide')}">계산 기준 전체</a>`] };
  start(() => { fresh(); const [title, view, act] = VIEWS[VIEW]; app.innerHTML = `${bar(title, act || '')}${view()}${K.DIALOG}`; });
  const openRec = (id) => { const y = year(), r = V.eduRows(store.data, y, () => true).find((x) => x.id === id); LTC.notesUI.open('staff', id, 'edu', r && r.rec ? r.rec.id : '', { kind: '보수교육' }); };
  app.addEventListener('change', (e) => { if (e.target.name === 'wg-ym') { o.ym = e.target.value; render(); } });
  K.clicks({ deal: deals.open, stat: (v) => { f.kind = v; render(); }, wmonth: (m) => { f.by = 'month'; o.ym = m; f.q = ''; render(); }, wwho: (k) => { f.by = 'staff'; o.who = k; f.q = ''; render(); } }, { 'dl-make': deals.make, 'dl-print': deals.print, 'wg-back': () => { o.who = ''; render(); }, 'wg-again': () => { o.rows = null; render(); }, 'wg-xlsx': oldXlsx, 'wg-print': () => LTC.print.table({ title: shown ? shown.title : '지난 급여대장', left: '' }) });
  K.clicks({ paopen: audit.open, pa: audit.quick, paone: audit.one }, { 'pa-xlsx': audit.xlsx, 'pa-again': audit.again, 'pa-many': audit.many });
  K.clicks({ mark: openMark, edupay: openEduPay, edurec: openRec, go: (v) => { LTC.ui.goTo(link(v)); } }, { 'pv-all': () => openMark(''), 'pv-print': () => { const ym = LTC.ui.ym, rows = V.payRows(compute(ym)).filter((r) => r.save && hit(r.name) && (!f.job || r.job === f.job) && (!f.form || r.form === f.form)).map((r) => Object.assign({ join: r.p.staff.join }, r)); LTC.print.open({ title: '퇴직적립금 인쇄', jobs: () => (rows.length ? [() => LTC.papers.retireBook(rows, ym, store.data)] : []), none: () => `${monthLabel(ym)}에 적립할 금액이 없습니다.` }); } });
})();
