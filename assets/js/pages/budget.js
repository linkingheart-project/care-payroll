/* 예산·결산: 사업(방문요양·방문목욕 …)마다 본예산·추경을 과목별로 짜고, 한 해 실적으로 결산서를 낸다 */
(() => {
  const LTC = window.LTC, { store } = LTC, B = LTC.budget, K = LTC.kit, W = LTC.bwrite, H = LTC.bhome;
  const { app, bar, esc, won, start, render, select, toast, link } = LTC.ui;
  const arg = (re) => (re.exec(location.search) || [])[1] || '';
  const f = { q: '', year: arg(/[?&]y=(20\d\d)\b/), biz: arg(/[?&]b=(\w+)/) || 'care', asked: !!arg(/[?&]y=(20\d\d)\b/), view: { plan: 'write' }[arg(/[?&]t=(\w+)/)] || arg(/[?&]t=(write|list|settle|rates|sched)\b/) || 'now', side: '', basis: '' }, { box, find, hit, line } = K.filters(f);
  const VIEWS = [['now', '한눈에'], ['write', '예산서 작성'], ['list', '내 예산서'], ['settle', '결산서'], ['rates', '수가·보험요율'], ['sched', '연간 일정·문서']];
  const year = () => f.year || LTC.ui.ym.slice(0, 4);
  const years = () => { const y = Number(K.today().slice(0, 4)), set = new Set([y + 1, y, y - 1].map(String).concat(Object.keys(B.adopt(store.data)).map((k) => k.slice(0, 4)), Object.keys(store.data.months).map((m) => m.slice(0, 4)))); return Array.from(set).filter((v) => /^20\d\d$/.test(v)).sort().reverse().map((v) => [v, v]); };
  const rule = () => B.ruleOf((store.data.org || {}).careNo) || 1, bookOf = () => B.book(store.data, year(), f.biz);

  // 달 계산은 무거우니 한 번 한 것을 다시 쓴다. 자료가 통째로 바뀌면(서버에서 받았을 때) 새로 한다
  const kept = new WeakMap(), part = (ym) => { let m = kept.get(store.data); if (!m) { m = {}; kept.set(store.data, m); } return (m[ym] = m[ym] || B.monthParts(LTC.computeMonth(store.data, ym))); };
  const basis = () => (store.data.budgetBasis === 'paid' ? 'paid' : 'work');
  /* 고른 사업의 한 해를 셈한다 */
  function now() {
    const d = store.data, y = year(), biz = f.biz; B.adopt(d);
    const fill = B.fillYear(d, y, { basis: basis(), map: d.budgetMap, part }), x = B.fillOne(d, y, biz, fill), b = B.read(d, y, biz), r = B.report(b, { auto: x.auto, staff: x.staff, rule: rule() }), target = LTC.ratesFor(`${y}-12`, d.rateOverrides).laborRatio[biz] || 0;
    const every = (k) => B.sum(Object.values(fill.by), (v) => v.auto[k]), has = (id) => ['care', 'bath'].includes(id) || id === biz || !!fill.by[id] || Object.keys(d.budget).some((k) => k.endsWith(`:${id}`));
    const o = { y, biz, b, r, from: x.from, info: fill.info, target, bizList: B.BIZ.filter(([id]) => has(id)), selfAll: every('i112'), nhisAll: every('i611') + every('i612') };
    o.rv = B.review(b, r, { year: y, org: d.org || {}, target }); o.rv.notes = o.rv.notes.concat(S.gaps(o)); return o;
  }
  /* 지난해 실적을 과목별로 모은다. 다음 해로 넘어갈 돈(이월금)도 넣는다. 저장은 하지 않는다 */
  function lastActual(y, biz) {
    const last = String(Number(y) - 1), d = store.data, fill = B.fillYear(d, last, { basis: basis(), map: d.budgetMap, part }), one = B.fillOne(d, last, biz, fill), p = B.report(B.read(d, last, biz), { auto: one.auto, staff: one.staff, rule: rule() }), rows = p.i.rows.concat(p.o.rows).filter((q) => q.done.total && !q.lost && !/^i91\d$/.test(q.key)), plan = {};
    if (!rows.length) return null; rows.forEach((q) => { plan[q.key] = q.done.total; }); return { months: fill.info.months, plan: Object.assign(plan, B.carryIn(d, String(y), biz)) };
  }
  const S = LTC.budgetUI({ f, year, biz: () => f.biz, now, tools: (x) => `<label class="bw-inl">사업${select(x.bizList, f.biz, { name: 'f-biz' })}</label><label class="bw-inl">연도${select(years(), year(), { name: 'f-year' })}</label><label class="bw-inl">기준${select([['work', '일한 달'], ['paid', '돈이 오간 날']], basis(), { name: 'f-basis' })}</label>` });
  const go = (v) => { f.view = v; LTC.ui.renderNow(); window.scrollTo(0, 0); };
  H.init({ go, draw: () => LTC.ui.renderNow(), part, last: lastActual, openOrg: S.openOrg, year: (y, b) => { S.start(String(y), b); } });
  // 작성 화면을 열면 적던 것, 그해 저장한 예산서, 빈 예산서 차례로 보인다
  const D = LTC.bdoc, writeYear = () => (f.asked || year() !== LTC.ui.ym.slice(0, 4) ? Number(year()) : D.budgetYear(K.today()));
  function ready() {
    W.restore(); if (W.E.d) { if (!W.E.ref && D.lateYear(W.E.d, K.today())) { const y = D.budgetYear(K.today()); W.change('year', y, null, true); delete W.E.d.yearSet; W.stash(); toast(`${y}년 예산서로 바꾸고 ${y}년 수가와 보험요율로 다시 계산했습니다.`); } return; }
    const y = writeYear(), l = H.rows().filter((r) => !r.draft && r.year === y && r.biz === f.biz), r = l[0]; if (r) W.open(H.docOf(r), { ref: { year: r.year, biz: r.biz, id: r.id }, saved: r.saved }); else { const d = H.fresh(y, Math.max(0, D.BIZ.indexOf(f.biz))); if (f.asked) d.yearSet = true; W.open(d, {}); } }

  /* ---------- 화면 ---------- */
  const nav = () => `<div class="bw-nav" role="group" aria-label="예산·결산 화면">${VIEWS.map(([k, t]) => `<button type="button" data-btab="${k}" class="${f.view === k ? 'on' : ''}" aria-pressed="${f.view === k}">${t}</button>`).join('')}</div>`;
  const page = (html, cls) => { app.innerHTML = `${bar('예산·결산', '')}${nav()}<div class="bw ${cls || ''}" id="bw">${html}</div>${K.DIALOG}`; };
  start(() => {
    if (!f.year) f.year = year(); B.adopt(store.data); W.E.screen = f.view;
    if (f.view === 'write') { ready(); page(W.view(), 'edit'); return; }
    if (f.view === 'list') { W.restore(); page(H.view()); return; }
    if (f.view === 'rates') { W.restore(); page(W.rates(W.E.d)); return; }
    if (f.view === 'settle') { page(S.view(S.editing() ? now() : null)); return; }
    const x = now(), y = year(), { b, r } = x, vs = B.versions(b), months = x.info.months, bizNow = B.bizName(f.biz);
    if (!x.bizList.some(([k]) => k === f.biz)) f.biz = 'care';
    const cur = vs[vs.length - 1], ti = B.total(cur.plan, 'i'), to = B.total(cur.plan, 'o');
    const today = K.today(), sched = B.schedule(y, store.data.budgetSched, today);
    const schedCard = `<section class="dcard bg-docs"><h3>${y}년 연간 일정 <small class="hint">장기요양기관 재무·회계 규칙 기준</small></h3><div class="scroll"><table class="bg-sched" data-nosort><thead><tr><th scope="col">할 일</th><th scope="col">기한</th><th scope="col">상태</th><th scope="col">한 날</th></tr></thead>
      <tbody>${sched.map((r) => `<tr><th scope="row">${esc(r.name)}<span class="sub">${esc(r.how)}</span></th><td class="nw">${r.due.replace(/-/g, '.')}</td><td><span class="pill ${r.state}">${esc(r.text)}</span></td><td><input type="date" data-sk="${r.key}" value="${esc(r.at)}" max="${today}" aria-label="${esc(r.name)} 한 날"></td></tr>`).join('')}</tbody></table></div>
      <p class="hint">추가경정예산은 확정한 날부터 7일 안에 제출합니다. 제출은 사회복지시설정보시스템(희망이음)으로 하며, 관할 시·군·구가 따로 안내한 날짜가 있으면 그 날짜를 따르세요. 한 날을 적으면 ‘했음’으로 바뀝니다.</p></section>`;
    const nowView = () => {
      const pick = (side) => r[side].rows.filter((q) => (q.plan.total || q.done.total) && (!f.side || f.side === side) && hit(q.name, q.gwan, q.hang)).map((q) => { const plan = q.plan.total, act = q.done.total, src = q.manual ? ['', '직접 적음'] : q.auto ? x.from[q.key] || ['', '결산에 적은 명세'] : ['', '–'], over = side === 'o' && plan > 0 && act > plan, near = side === 'o' && !over && plan > 0 && act >= plan * 0.9;
        return `<tr><td>${side === 'i' ? '세입' : '세출'}</td><th scope="row">${esc(q.name)}</th><td class="r">${plan ? won(plan) : '–'}</td><td class="r">${won(act)}</td><td>${q.pct === null ? K.cell('todo', '예산 없음') : K.cell(over ? 'over' : near ? 'soon' : 'none', `${q.pct}%`)}</td><td class="r${over ? ' neg' : ''}">${plan ? won(plan - act) : '–'}</td><td>${src[0] ? `<a href="${link(src[0])}">${src[1]}</a>` : `<span class="mut">${src[1]}</span>`}</td></tr>`; });
      const rows = pick('i').concat(pick('o')), foot = (name, plan, act) => `<tr><th scope="row" colspan="2">${name} 합계</th><td class="r">${won(plan)}</td><td class="r">${won(act)}</td><td>${plan ? `${Math.round(act / plan * 1000) / 10}%` : '–'}</td><td class="r">${plan ? won(plan - act) : '–'}</td><td></td></tr>`;
      return K.table(['구분', '항목', '올해 예산', `${months}개 달 실적`, '쓴 비율', '남은 예산', '어디서 오나'], rows, { cls: 'bgv', none: `${y}년 ${bizNow} 예산과 실적이 아직 없습니다. 위의 예산서 작성을 눌러 예산을 넣으세요.`, foot: `${f.side !== 'o' ? foot('세입', ti, r.i.done.total) : ''}${f.side !== 'i' ? foot('세출', to, r.o.done.total) : ''}`, hint: '실적은 본인부담금, 급여청구, 직원 급여, 운영비에서 저절로 들어옵니다. 빨강은 예산을 넘은 과목, 진한 노랑은 90%를 넘게 쓴 과목입니다.' });
    };
    const sums = (p) => { const i = B.total(p, 'i'), o = B.total(p, 'o'); return `<td class="r">${i ? won(i) : '–'}</td><td class="r">${o ? won(o) : '–'}</td><td class="r${i - o ? ' neg' : ''}">${i || o ? won(i - o) : '–'}</td>`; };
    const docs = H.rows().filter((q) => q.year === Number(y) && q.biz === f.biz && !q.draft);
    const body = f.view === 'now' ? nowView() : `${schedCard}<section class="dcard bg-docs"><h3>${y}년 ${bizNow} 문서</h3><div class="scroll"><table data-nosort><thead><tr><th scope="col">문서</th><th scope="col" class="r">세입 합계</th><th scope="col" class="r">세출 합계</th><th scope="col" class="r">차액</th><th scope="col"><span class="sr">처리</span></th></tr></thead>
          <tbody>${docs.slice().reverse().map((q) => `<tr><th scope="row">${esc(q.v.name)}${q.date ? `<span class="sub">확정 ${q.date.replace(/-/g, '.')}</span>` : ''}</th>${sums(q.v.plan)}<td class="r"><button type="button" class="btn small" data-a="open:${q.year}.${q.biz}.${q.id}">이어서 작성</button></td></tr>`).join('') || `<tr><th scope="row">본예산</th>${sums({})}<td class="r"><button type="button" class="btn small" data-btab="write">작성하기</button></td></tr>`}
            <tr><th scope="row">결산${b.done ? '<span class="sub">확정함</span>' : ''} (${months}개 달 실적)</th><td class="r">${won(r.i.done.total)}</td><td class="r">${won(r.o.done.total)}</td><td class="r">${won(r.carry)}</td><td class="r"><button type="button" class="btn small" data-bset>결산 보기</button></td></tr></tbody></table></div>
        <p class="bg-need"><b>결산보고서에 꼭 붙이는 서류</b>${LTC.budgetForms.need(r).map((q) => `<span class="pill ${q.ok ? 'ok' : 'warn'}">${esc(q.name)}${q.ok ? '' : ' 비어 있음'}</span>`).join('')}</p></section>`;
    const old = store.data.budget[y], memo = f.biz === 'care' && b.one ? `<p class="notice bg-one1">사업을 나누기 전에 적은 예산을 방문요양에 두었습니다. 방문목욕 몫이 들어 있으면 나눠 적으세요.<button type="button" class="link" id="bg-ok">확인했습니다</button>${B.filled((store.data.budget || {})[B.slot(y, 'bath')]) ? '' : '<button type="button" class="link" id="bg-move">방문목욕으로 옮기기</button>'}</p>` : old && B.filled(old) ? '<p class="notice bg-one1">사업을 나누기 전에 적은 예산이 따로 남아 있습니다.<button type="button" class="link" id="bg-old">방문요양 예산을 이것으로 바꾸기</button></p>' : '';
    app.innerHTML = `${bar('예산·결산', '')}${nav()}${memo}
      ${line(`${f.view === 'now' ? find('항목') : ''}${box('biz', '사업', x.bizList)}${box('year', '연도', years())}${f.view === 'now' ? box('side', '구분', [['', '전체'], ['i', '세입'], ['o', '세출']]) : ''}`, f.view === 'sched' ? '' : `${cur.name}, 세입 ${won(ti)}`)}${body}${K.DIALOG}`;
  });

  K.clicks({ btab: (t, el) => { f.asked = !!(el && el.closest && !el.closest('.bw-nav')); if (t === 'list') H.H.mode = ''; go(t); }, bset: () => S.start(year(), f.biz) }, {
    'bg-xsettle': () => S.excel(now()), 'bg-psettle': () => S.print(now()),
    'bg-ok': () => { delete bookOf().one; store.save(); render(); },
    'bg-move': async () => { if (!(await LTC.ui.ask(`${year()}년 예산과 적어 둔 결산을 방문목욕으로 옮길까요?`))) return; const all = store.data.budget, k = B.slot(year(), 'care'), b = all[k]; delete b.one; all[B.slot(year(), 'bath')] = b; delete all[k]; f.biz = 'bath'; store.save(); render(); toast('방문목욕으로 옮겼습니다.'); },
    'bg-old': async () => { if (!(await LTC.links.ask({ title: '지금 방문요양에 적은 예산과 결산을 지우고, 예전에 적은 것으로 바꿀까요?', sections: LTC.links.list('지워지는 것', LTC.links.GONE, [`${year()}년 방문요양 예산`, `${year()}년 방문요양 결산`]), verb: '지우고 바꾸기' }))) return; const all = store.data.budget; all[B.slot(year(), 'care')] = Object.assign({}, all[year()], { one: true }); delete all[year()]; f.biz = 'care'; store.save(); render(); toast('바꿨습니다.'); },
  });
  app.addEventListener('change', (e) => {
    const t = e.target;
    if (t.name === 'f-basis') { if (t.value === 'paid') store.data.budgetBasis = 'paid'; else delete store.data.budgetBasis; store.save(); if (f.view === 'settle') render(); return; }
    if (t.dataset.sk) { const s = store.data.budgetSched = store.data.budgetSched || {}; if (t.value) s[t.dataset.sk] = t.value; else delete s[t.dataset.sk]; store.save(); render(); }
  });
})();
