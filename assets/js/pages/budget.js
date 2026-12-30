/* 예산·결산: 사업(방문요양·방문목욕 …)마다 본예산·추경을 과목별로 짜고, 한 해 실적으로 결산서를 낸다 */
(() => {
  const LTC = window.LTC, { store } = LTC, B = LTC.budget, F = LTC.budgetForms, K = LTC.kit;
  const { app, bar, esc, won, start, render, select, toast, link } = LTC.ui;
  const fmt = (v) => Math.round(Number(v) || 0).toLocaleString('ko-KR'), arg = (re) => (re.exec(location.search) || [])[1] || '';
  const f = { q: '', year: arg(/[?&]y=(20\d\d)\b/), biz: arg(/[?&]b=(\w+)/) || 'care', view: arg(/[?&]t=(plan|settle|sched)\b/) || 'now', side: '', basis: '' }, { box, find, hit, line } = K.filters(f);
  let ver = '', only = false; const asked = new Set(); // only: 추경에서 바뀐 과목만 보기, asked: 고쳐도 되는지 물어본 추경
  const VIEWS = [['now', '한눈에'], ['plan', '예산 편성'], ['settle', '결산'], ['sched', '연간 일정·문서']];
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
  const S = LTC.budgetUI({ f, year, biz: () => f.biz, now });
  const lastPlan = () => { const l = B.read(store.data, String(Number(year()) - 1), f.biz), c = B.current(l); return B.total(c.plan, 'i') || B.total(c.plan, 'o') ? Object.assign({}, c, { last: true }) : null; };

  /* ---------- 예산 편성 ---------- */
  const CORE = ['i112', 'i611', 'i612', 'i911', 'i1012', 'o111', 'o112', 'o115', 'o116', 'o131', 'o132', 'o133', 'o136', 'o137', 'o811'];
  const gap = (v) => (v ? `<span${v < 0 ? ' class="neg"' : ''}>${B.signed(v)}</span>` : '–');
  function planTable(side, v, prev) {
    const val = (p, k) => Math.round(Number(((p || {}).plan || {})[k]) || 0), name = side === 'i' ? '세입' : '세출', rows = B.ALL.filter((a) => a.side === side && (val(v, a.key) || val(prev, a.key) || (CORE.includes(a.key) && B.allowed(a.key, rule())))).filter((a) => !(only && v.round) || val(v, a.key) !== val(prev, a.key)).map((a) => B.accountOf(a.key, rule()));
    const was = prev ? B.total(prev.plan, side) : 0, all = B.total(v.plan, side);
    return `<section class="bg-side"><h3 class="bg-h">${name}<button type="button" class="btn small" data-planall="${side}">한꺼번에 적기</button></h3><div class="scroll"><table class="bg-t" data-nosort><thead><tr><th scope="col">과목</th>${prev ? `<th scope="col" class="r">${prev.last ? '지난해 예산' : '기정예산'}</th>` : ''}<th scope="col" class="r">${v.round ? '경정예산' : '예산액'}</th>${prev ? '<th scope="col" class="r">증감</th>' : ''}<th scope="col">${v.round ? '사유' : '산출근거'}</th></tr></thead>
      <tbody>${rows.map((a) => { const n = val(v, a.key), w = val(prev, a.key); return `<tr class="bg-row" data-plan="${a.key}" tabindex="0"><th scope="row">${a.code} ${esc(a.name)}<small>${esc(a.gwan === a.hang ? a.gwan : `${a.gwan} › ${a.hang}`)}</small></th>${prev ? `<td class="r">${fmt(w)}</td>` : ''}<td class="r"><b>${n ? fmt(n) : '–'}</b></td>${prev ? `<td class="r">${gap(n - w)}</td>` : ''}<td class="l">${esc(B.whyShort(v, a.key))}</td></tr>`; }).join('') || `<tr class="bg-nil"><td colspan="5">바뀐 ${name} 과목이 없습니다.</td></tr>`}</tbody>
      <tfoot><tr><th scope="row">${name} 합계</th>${prev ? `<td class="r">${fmt(was)}</td>` : ''}<td class="r">${fmt(all)}</td>${prev ? `<td class="r">${gap(all - was)}</td>` : ''}<td></td></tr></tfoot></table></div></section>`;
  }
  /* 고르고 있는 예산. holder는 고칠 것(본예산이면 책 자체, 추경이면 그 추경) */
  const verAt = () => { const vs = B.versions(B.read(store.data, year(), f.biz)), i = Math.max(0, vs.findIndex((x) => x.id === ver)); return { vs, i, v: vs[i], prev: i ? vs[i - 1] : lastPlan() }; };
  const holder = () => { const b = bookOf(), e = b.extras.find((x) => x.id === ver); if (!e) return b; e.plan = e.plan || {}; return e; };
  /* 확정한 추경은 고치기 전에 한 번 묻는다 */
  const allow = async () => { const { v } = verAt(), k = `${year()}:${f.biz}:${v.id}:${v.date}`; if (!v.round || !v.date || asked.has(k)) return true; if (!(await LTC.ui.ask(`${v.date.replace(/-/g, '.')}에 확정한 ${v.name}입니다. 그래도 고칠까요? 고치면 낸 예산서와 달라집니다. 예산을 또 바꿔야 하면 추경을 새로 만드세요.`))) return false; asked.add(k); return true; };
  /* 지난해 실적을 새해 본예산에 넣을 모양. 저장은 하지 않는다 */
  function lastActual() {
    const last = String(Number(year()) - 1), d = store.data, fill = B.fillYear(d, last, { basis: basis(), map: d.budgetMap, part }), one = B.fillOne(d, last, f.biz, fill), p = B.report(B.read(d, last, f.biz), { auto: one.auto, staff: one.staff, rule: rule() }), rows = p.i.rows.concat(p.o.rows).filter((q) => q.done.total && !q.lost && !/^i91\d$/.test(q.key)), plan = {};
    if (!rows.length) return null; rows.forEach((q) => { plan[q.key] = q.done.total; }); return { months: fill.info.months, h: { plan: Object.assign(plan, B.carryIn(d, year(), f.biz)), whys: {} } };
  }
  const printPlan = (id) => { const p = planPaper(); LTC.print.open({ title: `${year()}년 ${B.bizName(f.biz)} ${p.v.name}`, sign: false, start: { form: id || '' }, fields: () => [['form', '서식', [['', '전체']].concat(p.forms.map((q) => [q.id, q.name]))]], jobs: (v) => p.forms.filter((q) => !v.form || q.id === v.form).map((q) => () => F.html(q)) }); };
  function openExcel() {
    const p = planPaper();
    K.win('예산서 엑셀 받기', `<dl class="cp-sum"><div><dt>예산</dt><dd>${year()}년 ${esc(B.bizName(f.biz))} ${esc(p.v.name)}</dd></div></dl><div class="grid">${S.field('서식', select([['', `전체 (${p.forms.length}개)`]].concat(p.forms.map((q) => [q.id, q.name])), '', { name: 'form' }), { full: 1 })}</div>`, '<button type="submit" class="btn main">받기</button>', (form, el, dlg) => {
      form.addEventListener('submit', () => { const id = el('form').value, one = p.forms.find((q) => q.id === id); LTC.ui.download(`${year()}년_${B.bizName(f.biz)}_${p.v.round ? `${p.v.round}차추경` : ''}${one && !one.name.includes('예산서') ? `예산서_${one.name}` : one ? one.name : '예산서'}.xlsx`, LTC.sheet.writeBook(one ? [one] : p.forms), S.XLSX); dlg.close(); });
    });
  }
  const P = LTC.budgetPlanUI({ S, allow, lastActual, print: printPlan, book: bookOf, showChanged: () => { only = true; }, year, biz: () => f.biz, rule, part, holder, current: () => verAt().v, prev: () => verAt().prev, isLast: () => { const q = verAt(); return q.i === q.vs.length - 1; }, paper: () => planPaper(), openInfo: () => openExtra(ver) });
  async function openPlanAll(side) {
    if (!(await allow())) return;
    const { v, prev } = verAt(), list = B.accounts(side, rule()).concat(B.ALL.filter((a) => a.side === side && !B.allowed(a.key, rule()) && Number(v.plan[a.key]))), name = side === 'i' ? '세입' : '세출';
    K.win(`${v.name} ${name} 한꺼번에 적기`, `<p class="bg-sum">${name} 합계 <b id="bg-tot">${won(B.total(v.plan, side))}</b></p><div class="scroll bg-wide"><table data-nosort><thead><tr><th scope="col">과목</th>${prev ? `<th scope="col" class="r">${prev.last ? '지난해 예산' : '기정예산'}</th>` : ''}<th scope="col">${v.round ? '경정예산' : '예산액'}</th><th scope="col">${v.round ? '사유' : '산출근거'}</th></tr></thead><tbody>${list.map((a) => `<tr><th scope="row">${a.code} ${esc(a.name)}</th>${prev ? `<td class="r">${fmt(prev.plan[a.key])}</td>` : ''}<td>${S.moneyIn(`a-${a.key}`, Number(v.plan[a.key]) || 0, { label: `${a.name} 금액` })}${B.linesOf(v, a.key).length ? '<small>산출 줄의 합</small>' : ''}</td><td><input type="text" name="w-${a.key}" value="${esc(v.whys[a.key] || '')}" maxlength="300" aria-label="${esc(a.name)} ${v.round ? '사유' : '산출근거'}" autocomplete="off"></td></tr>`).join('')}</tbody></table></div>`, K.SAVE, (form, el, dlg) => {
      list.forEach((a) => { if (B.linesOf(v, a.key).length) el(`a-${a.key}`).readOnly = true; }); // 산출 줄이 있는 과목은 과목 창에서 고친다
      form.addEventListener('input', (e) => { if (e.target.dataset.won !== undefined) form.querySelector('#bg-tot').textContent = won(B.sum(list, (a) => S.money(el(`a-${a.key}`)))); });
      form.addEventListener('submit', () => { const h = holder(); list.forEach((a) => B.setAccount(h, a.key, { amount: S.money(el(`a-${a.key}`)), lines: B.linesOf(h, a.key), why: el(`w-${a.key}`).value.trim() })); S.done(dlg, '저장했습니다.'); });
    });
  }
  /* 추경: 만들 때와 고칠 때 같은 창 */
  async function openExtra(id) {
    if (id && !(await allow())) return;
    const b = B.read(store.data, year(), f.biz), at = b.extras.findIndex((e) => e.id === id), e = b.extras[at] || {}, no = at < 0 ? b.extras.length + 1 : at + 1, y = year();
    K.win(`${no}차 추가경정예산`, `<div class="grid">${S.field('확정한 날', `<input type="date" name="date" value="${esc(e.date || '')}" min="${y}-01-01" max="${y}-12-31">`, { full: 1, hint: '운영위원회 보고를 마친 날입니다. 이날부터 7일 안에 제출합니다. 아직이면 비워 두세요.' })}${S.field('추경 사유', `<textarea name="why" rows="3" maxlength="300">${esc(e.why || '')}</textarea>`, { full: 1, need: 1 })}</div>${at < 0 ? '<p class="hint">바로 앞 예산을 그대로 가져옵니다. 저장한 뒤 바뀌는 과목만 고치세요.</p>' : ''}`, K.SAVE, (form, el, dlg) => {
      form.addEventListener('submit', () => {
        const o = { date: el('date').value, why: el('why').value.trim() }; if (!o.why) { el('why').focus(); toast('추경 사유를 적어 주세요.'); return; } if (o.date && !o.date.startsWith(`${y}-`)) { el('date').focus(); toast(`${y}년 날짜를 적어 주세요.`); return; }
        const k = bookOf(); if (at < 0) { ver = store.id(); k.extras.push(Object.assign(B.copyPlan(B.current(k)), { id: ver }, o)); } else Object.assign(k.extras[at], o); S.done(dlg, at < 0 ? `${no}차 추가경정예산을 만들었습니다.` : '저장했습니다.');
      });
    });
  }
  function planPaper() { const { vs, i: at } = verAt(), i = f.view === 'plan' ? at : vs.length - 1; return { v: vs[i], forms: F.planBook(vs[i], i ? vs[i - 1] : lastPlan(), { org: store.data.org || {}, year: year(), biz: f.biz, rule: rule() }) }; }

  /* ---------- 화면 ---------- */
  start(() => {
    if (!f.year) f.year = year();
    const x = now(), y = year(), { b, r } = x, vs = B.versions(b), months = x.info.months, bizNow = B.bizName(f.biz);
    if (!x.bizList.some(([k]) => k === f.biz)) f.biz = 'care'; f.basis = basis();
    if (!vs.some((v) => v.id === ver)) ver = vs[vs.length - 1].id;
    const vi = vs.findIndex((v) => v.id === ver), v = vs[vi], prev = vi > 0 ? vs[vi - 1] : lastPlan(), cur = vs[vs.length - 1], ti = B.total(cur.plan, 'i'), to = B.total(cur.plan, 'o');
    const today = K.today(), sched = B.schedule(y, store.data.budgetSched, today);
    const schedCard = `<section class="dcard bg-docs"><h3>${y}년 연간 일정 <small class="hint">장기요양기관 재무·회계 규칙 기준</small></h3><div class="scroll"><table class="bg-sched" data-nosort><thead><tr><th scope="col">할 일</th><th scope="col">기한</th><th scope="col">상태</th><th scope="col">한 날</th></tr></thead>
      <tbody>${sched.map((r) => `<tr><th scope="row">${esc(r.name)}<span class="sub">${esc(r.how)}</span></th><td class="nw">${r.due.replace(/-/g, '.')}</td><td><span class="pill ${r.state}">${esc(r.text)}</span></td><td><input type="date" data-sk="${r.key}" value="${esc(r.at)}" max="${today}" aria-label="${esc(r.name)} 한 날"></td></tr>`).join('')}</tbody></table></div>
      <p class="hint">추가경정예산은 확정한 날부터 7일 안에 제출합니다. 제출은 사회복지시설정보시스템(희망이음)으로 하며, 관할 시·군·구가 따로 안내한 날짜가 있으면 그 날짜를 따르세요. 한 날을 적으면 ‘했음’으로 바뀝니다.</p></section>`;
    const nowView = () => {
      const pick = (side) => r[side].rows.filter((q) => (q.plan.total || q.done.total) && (!f.side || f.side === side) && hit(q.name, q.gwan, q.hang)).map((q) => { const plan = q.plan.total, act = q.done.total, src = q.manual ? ['', '직접 적음'] : q.auto ? x.from[q.key] || ['', '결산에 적은 명세'] : ['', '–'], over = side === 'o' && plan > 0 && act > plan, near = side === 'o' && !over && plan > 0 && act >= plan * 0.9;
        return `<tr><td>${side === 'i' ? '세입' : '세출'}</td><th scope="row">${esc(q.name)}</th><td class="r">${plan ? won(plan) : '–'}</td><td class="r">${won(act)}</td><td>${q.pct === null ? K.cell('todo', '예산 없음') : K.cell(over ? 'over' : near ? 'soon' : 'none', `${q.pct}%`)}</td><td class="r${over ? ' neg' : ''}">${plan ? won(plan - act) : '–'}</td><td>${src[0] ? `<a href="${link(src[0])}">${src[1]}</a>` : `<span class="mut">${src[1]}</span>`}</td></tr>`; });
      const rows = pick('i').concat(pick('o')), foot = (name, plan, act) => `<tr><th scope="row" colspan="2">${name} 합계</th><td class="r">${won(plan)}</td><td class="r">${won(act)}</td><td>${plan ? `${Math.round(act / plan * 1000) / 10}%` : '–'}</td><td class="r">${plan ? won(plan - act) : '–'}</td><td></td></tr>`;
      return K.table(['구분', '항목', '올해 예산', `${months}개 달 실적`, '쓴 비율', '남은 예산', '어디서 오나'], rows, { cls: 'bgv', none: `${y}년 ${bizNow} 예산과 실적이 아직 없습니다. 보기에서 예산 편성을 골라 예산을 넣으세요.`, foot: `${f.side !== 'o' ? foot('세입', ti, r.i.done.total) : ''}${f.side !== 'i' ? foot('세출', to, r.o.done.total) : ''}`, hint: '실적은 본인부담금, 급여청구, 직원 급여, 운영비에서 저절로 들어옵니다. 빨강은 예산을 넘은 과목, 진한 노랑은 90%를 넘게 쓴 과목입니다.' });
    };
    const sums = (p) => { const i = B.total(p, 'i'), o = B.total(p, 'o'); return `<td class="r">${i ? won(i) : '–'}</td><td class="r">${o ? won(o) : '–'}</td><td class="r${i - o ? ' neg' : ''}">${i || o ? won(i - o) : '–'}</td>`; };
    const off = B.total(v.plan, 'i') - B.total(v.plan, 'o'), any = B.total(v.plan, 'i') || B.total(v.plan, 'o');
    const body = f.view === 'now' ? nowView()
      : f.view === 'sched' ? `${schedCard}<section class="dcard bg-docs"><h3>${y}년 ${bizNow} 문서</h3><div class="scroll"><table data-nosort><thead><tr><th scope="col">문서</th><th scope="col" class="r">세입 합계</th><th scope="col" class="r">세출 합계</th><th scope="col" class="r">차액</th><th scope="col"><span class="sr">처리</span></th></tr></thead>
          <tbody>${vs.map((q) => `<tr><th scope="row">${esc(q.name)}${q.date ? `<span class="sub">확정 ${q.date.replace(/-/g, '.')}</span>` : ''}</th>${sums(q.plan)}<td class="r"><button type="button" class="btn small" data-bgo="${q.id}">이어서 작성</button></td></tr>`).join('')}
            <tr><th scope="row">결산${b.done ? '<span class="sub">확정함</span>' : ''} (${months}개 달 실적)</th><td class="r">${won(r.i.done.total)}</td><td class="r">${won(r.o.done.total)}</td><td class="r">${won(r.carry)}</td><td class="r"><button type="button" class="btn small" data-btab="settle">결산 보기</button></td></tr></tbody></table></div></section>`
      : f.view === 'plan'
      ? `<div class="actions bg-bar"><label class="f bg-ver">예산 구분${select(vs.map((q) => [q.id, q.name]), ver, { id: 'bg-ver' })}</label>
          ${v.round ? `<button type="button" class="btn" id="bg-xinfo">확정일과 사유</button>${vi === vs.length - 1 ? '<button type="button" class="btn danger" id="bg-del">이 추경 지우기</button>' : ''}` : ''}${vi === vs.length - 1 && any ? '<button type="button" class="btn" id="bg-extra">추경 만들기</button>' : ''}${v.round ? '' : '<button type="button" class="btn" id="bg-fill">지난해 자료 가져오기</button>'}
          <span class="bg-say${off ? ' bad' : ''}">${!any ? '급여수입과 인건비를 먼저 채우고, 나머지 과목을 적으세요.' : off ? `세입과 세출이 ${won(Math.abs(off))} 다릅니다. 같아야 합니다.` : '세입과 세출이 같습니다.'}</span></div>
          ${v.round ? `<p class="hint bg-why">${v.date ? `${v.date.replace(/-/g, '.')} 확정` : '아직 확정하지 않음'} · ${esc(v.why || '추경 사유를 적지 않았습니다.')}</p>` : ''}
          ${P.view(v, () => `${v.round ? `<div class="actions bg-bar"><button type="button" class="btn" id="bg-only" aria-pressed="${only}">${only ? '모든 과목 보기' : '바뀐 과목만 보기'}</button><span class="bp-say">바뀐 과목 ${B.changed(v, prev).length}개</span></div>` : ''}<div class="bg-two">${planTable('i', v, prev)}${planTable('o', v, prev)}</div>
          <p class="hint">단위: 원. 「${B.RULES[rule()].name}」의 과목입니다. 줄을 누르면 고칩니다.${vi < vs.length - 1 ? ' 뒤에 추경이 있는 예산이라 여기서 고쳐도 뒤 추경의 금액은 바뀌지 않습니다.' : ''}</p>`)}`
      : S.view(x);
    const old = store.data.budget[y], memo = f.biz === 'care' && b.one ? `<p class="notice bg-one1">사업을 나누기 전에 적은 예산을 방문요양에 두었습니다. 방문목욕 몫이 들어 있으면 나눠 적으세요.<button type="button" class="link" id="bg-ok">확인했습니다</button>${B.filled((store.data.budget || {})[B.slot(y, 'bath')]) ? '' : '<button type="button" class="link" id="bg-move">방문목욕으로 옮기기</button>'}</p>` : old && B.filled(old) ? '<p class="notice bg-one1">사업을 나누기 전에 적은 예산이 따로 남아 있습니다.<button type="button" class="link" id="bg-old">방문요양 예산을 이것으로 바꾸기</button></p>' : '';
    const top = f.view === 'settle' ? '<button type="button" class="btn" id="bg-psettle">결산서 인쇄</button><button type="button" class="btn main" id="bg-xsettle">결산서 엑셀 받기</button>' : f.view === 'plan' ? '<button type="button" class="btn" id="bg-pplan">예산서 인쇄</button><button type="button" class="btn main" id="bg-xplan">예산서 엑셀 받기</button>' : '<button type="button" class="btn" id="bg-xplan">예산서 엑셀 받기</button><button type="button" class="btn" id="bg-xsettle">결산서 엑셀 받기</button>';
    app.innerHTML = `${bar('예산·결산', top)}${memo}
      ${line(`${f.view === 'now' ? find('항목') : ''}${box('view', '보기', VIEWS)}${box('biz', '사업', x.bizList)}${box('year', '연도', years())}${f.view === 'now' ? box('side', '구분', [['', '전체'], ['i', '세입'], ['o', '세출']]) : ''}${f.view === 'settle' ? box('basis', '기준', [['work', '일한 달'], ['paid', '돈이 오간 날']]) + S.tools() : ''}`, f.view === 'settle' ? S.said(x) : f.view === 'sched' ? '' : `${v.name && f.view === 'plan' ? v.name : cur.name}, 세입 ${won(f.view === 'plan' ? B.total(v.plan, 'i') : ti)}`)}${body}${K.DIALOG}`;
  });

  K.clicks({ btab: (t) => { f.view = t; render(); }, bgo: (id) => { ver = id; f.view = 'plan'; render(); }, plan: P.openAccount, planall: openPlanAll }, {
    'bg-xplan': openExcel, 'bg-pplan': () => printPlan(''), 'bg-only': () => { only = !only; render(); },
    'bg-xsettle': () => S.excel(now()), 'bg-psettle': () => S.print(now()),
    'bg-extra': () => openExtra(''), 'bg-xinfo': () => openExtra(ver),
    'bg-del': async () => { const x0 = (bookOf().extras || []).slice(-1)[0] || {}; if (!(await LTC.links.ask({ title: `${x0.name || '이 추경'}을 지울까요?`, sections: LTC.links.list('이 추경에 적은 것', LTC.links.GONE, Object.keys(x0.plan || {}).map((k) => { const A = (LTC.budget.ALL || []).find((a) => a.key === k); return { d: x0.date || '', t: A ? A.name : k }; })).concat(LTC.links.list('이 추경 금액을 쓰는 곳', LTC.links.REDO, bookOf().done ? ['결산'] : [])) }))) return; bookOf().extras.pop(); ver = ''; store.save(); render(); toast('추경을 지웠습니다.'); },
    'bg-fill': () => P.openNext(),
    'bg-ok': () => { delete bookOf().one; store.save(); render(); },
    'bg-move': async () => { if (!(await LTC.ui.ask(`${year()}년 예산과 적어 둔 결산을 방문목욕으로 옮길까요?`))) return; const all = store.data.budget, k = B.slot(year(), 'care'), b = all[k]; delete b.one; all[B.slot(year(), 'bath')] = b; delete all[k]; f.biz = 'bath'; ver = ''; store.save(); render(); toast('방문목욕으로 옮겼습니다.'); },
    'bg-old': async () => { if (!(await LTC.links.ask({ title: '지금 방문요양에 적은 예산과 결산을 지우고, 예전에 적은 것으로 바꿀까요?', sections: LTC.links.list('지워지는 것', LTC.links.GONE, [`${year()}년 방문요양 예산`, `${year()}년 방문요양 결산`]), verb: '지우고 바꾸기' }))) return; const all = store.data.budget; all[B.slot(year(), 'care')] = Object.assign({}, all[year()], { one: true }); delete all[year()]; f.biz = 'care'; ver = ''; store.save(); render(); toast('바꿨습니다.'); },
  });
  app.addEventListener('keydown', (e) => { if (e.target.matches && e.target.matches('tr.bg-row') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.target.click(); } });
  app.addEventListener('change', (e) => {
    const t = e.target;
    if (t.id === 'bg-ver') { ver = t.value; render(); return; }
    if (t.name === 'f-basis') { if (t.value === 'paid') store.data.budgetBasis = 'paid'; else delete store.data.budgetBasis; store.save(); return; }
    if (t.dataset.sk) { const s = store.data.budgetSched = store.data.budgetSched || {}; if (t.value) s[t.dataset.sk] = t.value; else delete s[t.dataset.sk]; store.save(); render(); }
  });
})();
