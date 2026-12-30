/* 예산 편성의 급여수입 · 인건비 · 점검 화면과 창. 셈은 budget-plan.js에 있고 여기서는 보이고 고치는 일만 한다.
   표는 확인용이고, 고치는 일은 모두 창에서 한다. 저장을 누르기 전에는 예산이 바뀌지 않는다 */
(() => {
  const LTC = window.LTC, { store } = LTC, B = LTC.budget, K = LTC.kit, { esc, won, render, select, toast, link } = LTC.ui, { cell, click } = K, { num, dec, sum, PAY, PAY_NAME, CARE_IN } = B;
  const fmt = (v) => Math.round(Number(v) || 0).toLocaleString('ko-KR'), ymText = (ym) => `${ym.slice(0, 4)}.${ym.slice(5)}`;
  // 소수도 적을 수 있는 칸(인원, 비율, 단가)
  const decIn = (name, v, label, o) => `<input type="text" inputmode="decimal" class="r" name="${name}" data-dec value="${v || v === 0 ? dec(v) : ''}" aria-label="${esc(label)}"${(o || {}).ro ? ' readonly' : ''} autocomplete="off">`;
  document.addEventListener('change', (e) => { const t = e.target; if (t.dataset && t.dataset.dec !== undefined && t.value.trim()) t.value = dec(num(t.value)); });

  LTC.budgetPlanUI = (ctx) => {
    const { S, year, biz, rule, part, holder } = ctx, s = { tab: 'table' };
    const label = (g) => (LTC.GRADES.find((q) => q.id === g) || { label: '등급 없음' }).label, nameOf = (k) => { const a = B.accountOf(k, rule()); return `${a.code} ${a.name}`; };
    const target = () => LTC.ratesFor(`${year()}-12`, store.data.rateOverrides).laborRatio[biz()] || 0;
    // 기준이 아직 고시 전인 해에는 그 사실을 알린다
    const pending = () => { const r = LTC.ratesFor(`${year()}-12`, store.data.rateOverrides), p = (r.pending || []).find((q) => q.key === 'laborRatio'); return r.fallback ? `${year()}년 기준이 아직 없어 ${r.year || '가장 최근'}년 기준과 비교합니다.` : p ? p.text : ''; };
    const reviewOf = (v) => B.planReview(v, { year: year(), biz: biz(), rule: rule(), org: store.data.org, target: target(), pending: pending(), prev: v.round ? ctx.prev() : null });
    const later = () => (ctx.isLast() ? '' : '<p class="hint">뒤에 추경이 있는 예산입니다. 여기서 고쳐도 뒤 추경의 금액은 바뀌지 않습니다.</p>');

    /* 실적으로 삼을 달: 예산 연도보다 앞선 달 가운데 최근 12개 달. 없거나 추경이면 올해 달 */
    function span(v) { const all = B.liveMonths(store.data).filter((k) => k <= LTC.ui.ym || k < `${year()}-01`), old = all.filter((k) => k < `${year()}-01`).slice(-12), same = all.filter((k) => k.startsWith(year())); return v.round && same.length ? same : old.length ? old : same; }
    const spanBox = (yms, from, to) => { const list = yms.map((k) => [k, ymText(k)]); return `${S.field('실적 첫 달', select(list, from, { name: 'from' }))}${S.field('실적 끝 달', select(list, to, { name: 'to' }))}`; };
    const picked = (el) => { const a = el('from').value, b = el('to').value; return B.range(store.data, a < b ? a : b, a < b ? b : a); };
    const diff = (v) => (v ? `<span${v < 0 ? ' class="neg"' : ''}>${B.signed(v)}</span>` : '–');
    // 저장하면 바뀔 금액을 먼저 보이는 표
    const before = (rows, name) => `<table class="bp-diff" data-nosort data-nonum><thead><tr><th scope="col">저장하면 바뀌는 과목</th><th scope="col" class="r">지금</th><th scope="col" class="r">바뀐 뒤</th><th scope="col" class="r">증감</th></tr></thead><tbody>${rows.map(([n, a, b]) => `<tr><th scope="row">${esc(n)}</th><td class="r">${fmt(a)}</td><td class="r"><b>${fmt(b)}</b></td><td class="r">${diff(b - a)}</td></tr>`).join('')}</tbody><tfoot><tr><th scope="row">${name}</th><td class="r">${fmt(sum(rows, (r) => r[1]))}</td><td class="r">${fmt(sum(rows, (r) => r[2]))}</td><td class="r">${diff(sum(rows, (r) => r[2] - r[1]))}</td></tr></tfoot></table>`;

    /* ---------- 급여수입 ---------- */
    function incomeView(v) {
      const c = v.income, all = sum(CARE_IN, (k) => v.plan[k]), r = c ? B.incomeOf(c) : null, off = r ? CARE_IN.filter((k) => (k !== 'i612' || c.add) && r.amounts[k] !== Math.round(num(v.plan[k]))) : [];
      const bar = `<div class="actions bg-bar"><button type="button" class="btn main" id="bp-income">${c ? '고치기' : '지난 실적으로 어림하기'}</button><span class="bp-say">${c ? `실적 ${ymText(c.from)}~${ymText(c.to)} · ${c.who === 'last' ? '마지막 달 인원' : '월평균 인원'} · 수가 인상률 ${dec(c.raise)}% · ${c.months}개월` : all ? `과목에 직접 적은 급여수입 ${won(all)}` : '아직 넣지 않았습니다.'}</span></div>`;
      if (!c) return `${bar}<p class="hint">지난 실적의 등급별 인원과 한 사람의 월 급여비용에 수가 인상률을 더해 한 해 수입을 어림합니다. 저장하기 전에 바뀔 금액을 먼저 보여 줍니다.</p>${later()}`;
      const t = (k) => sum(r.rows, (q) => q[k]);
      return `${bar}${off.length ? `<p class="notice bg-one1">예산액을 따로 고친 과목이 있습니다: ${off.map((k) => `${esc(nameOf(k))} ${won(v.plan[k])}`).join(', ')}. 아래 표는 어림한 값입니다.</p>` : ''}${K.table(['등급', '인원', '1인 월 급여비용', '본인부담률', '월 급여비용', '연 공단부담금', '연 본인부담금', '연 급여비용'], r.rows.map((q, i) => `<tr><th scope="row">${q.label}</th><td class="r">${dec(q.people)}명</td><td class="r">${won(q.each)}</td><td class="r">${dec(c.rows[i].self)}%</td><td class="r">${won(q.each * q.people)}</td><td class="r">${won(q.nhisYear)}</td><td class="r">${won(q.selfYear)}</td><td class="r">${won(q.year)}</td></tr>`),
        { cls: 'bgv', foot: `<tr><th scope="row">급여비용</th><td class="r">${dec(sum(r.rows, (q) => q.people))}명</td><td></td><td></td><td class="r">${won(sum(r.rows, (q) => q.each * q.people))}</td><td class="r">${won(t('nhisYear'))}</td><td class="r">${won(t('selfYear'))}</td><td class="r">${won(t('year'))}</td></tr><tr><th scope="row">가산금</th><td></td><td></td><td></td><td class="r">${won(c.add)}</td><td class="r">${won(r.amounts.i612)}</td><td class="r">–</td><td class="r">${won(r.amounts.i612)}</td></tr><tr><th scope="row">급여수입 합계</th><td></td><td></td><td></td><td></td><td class="r">${won(r.amounts.i611 + r.amounts.i612)}</td><td class="r">${won(r.amounts.i112)}</td><td class="r">${won(r.total)}</td></tr>`,
          hint: `1인 월 급여비용은 <a href="${link('billing')}">급여청구</a> 실적의 평균에 수가 인상률을 더한 금액입니다. 공단부담금은 ${esc(nameOf('i611'))}, 본인부담금은 ${esc(nameOf('i112'))}, 가산금은 ${esc(nameOf('i612'))}으로 들어갑니다.` })}${later()}`;
    }
    function openIncome() {
      const v = ctx.current(), old = v.income, yms = Array.from(new Set(span(v).concat(old ? [old.from, old.to] : []))).sort();
      if (!yms.length) { toast('급여 실적이 있는 달이 없습니다. 방문일정을 먼저 넣으세요.'); return; }
      const st = { from: old ? old.from : yms[0], to: old ? old.to : yms[yms.length - 1], who: old ? old.who : 'avg' };
      const base = (from, to) => { const l = B.range(store.data, from, to); return { l, b: B.incomeBase(l.map(part), biz()), up: B.raiseOf(store.data, l, biz(), year()) }; };
      let cur = base(st.from, st.to); const grades = () => Array.from(new Set(LTC.GRADES.map((g) => g.id).concat(cur.b.rows.map((r) => r.grade), old ? old.rows.map((r) => r.grade) : []))).sort((a, b) => (a || '9').localeCompare(b || '9'));
      const rowsOf = (rows, who) => grades().map((g) => { const r = rows.find((q) => q.grade === g); return { grade: g, people: r ? (who === 'last' ? r.last : r.people) : 0, each: r ? r.each : 0, self: r ? r.self : 0 }; });
      const body = (rows) => rows.map((r) => `<tr data-g="${esc(r.grade)}"><th scope="row">${label(r.grade)}</th><td>${decIn('people', r.people || '', `${label(r.grade)} 인원`)}</td><td>${decIn('each', r.each || '', `${label(r.grade)} 1인 월 급여비용`)}</td><td>${decIn('self', r.each ? r.self : '', `${label(r.grade)} 본인부담률`)}</td><td class="r" data-year></td></tr>`).join('');
      const upText = () => (cur.up === null ? `${year()}년 수가표가 아직 없습니다. 인상률을 직접 적으세요.` : `같은 방문을 ${year()}년 수가로 다시 셈하면 ${dec(cur.up)}%입니다.`);
      K.win(`${year()}년 급여수입 어림하기`, `<div class="grid">${spanBox(yms, st.from, st.to)}${S.field('인원 기준', select([['avg', '월평균 인원'], ['last', '마지막 달 인원']], st.who, { name: 'who' }))}${S.field('예산 개월 수', decIn('months', old ? old.months : 12, '예산 개월 수'), { need: 1 })}${S.field('수가 인상률(%)', decIn('raise', old ? old.raise : cur.up === null ? '' : cur.up, '수가 인상률'), { hint: `<span id="bp-up">${upText()}</span>` })}${S.field('월평균 가산금', S.moneyIn('add', old ? old.add : cur.b.add), { hint: '인상률을 더하지 않은 실적 평균입니다.' })}</div>
        <p class="hint" id="bp-from"></p><div class="scroll bg-wide bp-in"><table data-nosort data-nonum><thead><tr><th scope="col">등급</th><th scope="col">인원(명)</th><th scope="col">1인 월 급여비용(실적)</th><th scope="col">본인부담률(%)</th><th scope="col" class="r">인상 뒤 한 해</th></tr></thead><tbody id="bp-rows">${body(old ? rowsOf(old.rows, 'avg') : rowsOf(cur.b.rows, st.who))}</tbody></table></div><div class="scroll" id="bp-diff"></div>
        ${K.flow(`${K.go('billing', '급여청구')}${K.go('clients', '수급자 등급')}`, `<span>${esc(v.name)} 세입</span><span>직접 인건비 비율</span>`)}`, K.SAVE, (form, el, dlg) => {
        const read = () => ({ from: picked(el)[0], to: picked(el).slice(-1)[0], who: el('who').value, raise: num(el('raise').value), months: num(el('months').value) || 0, add: S.money(el('add')), rows: Array.from(form.querySelectorAll('#bp-rows tr'), (tr) => ({ grade: tr.dataset.g, people: num(tr.querySelector('[name=people]').value), each: num(tr.querySelector('[name=each]').value), self: num(tr.querySelector('[name=self]').value) })) });
        const draw = () => { const x = read(), r = B.incomeOf(x), h = holder(); form.querySelectorAll('#bp-rows tr').forEach((tr) => { const q = r.rows.find((k) => k.grade === tr.dataset.g); tr.querySelector('[data-year]').textContent = q ? won(q.year) : '–'; });
          form.querySelector('#bp-from').textContent = `실적 ${cur.b.months}개 달: 급여비용 ${won(cur.b.benefit)}, 그 가운데 본인부담금 ${won(cur.b.selfPay)}, 가산금 월평균 ${won(cur.b.add)}.${cur.b.months < 12 ? ' 12개 달이 안 되니 계절에 따라 다를 수 있습니다.' : ''}`;
          form.querySelector('#bp-diff').innerHTML = before(B.incomeKeys(h, r).map((k) => [nameOf(k), num(v.plan[k]), r.amounts[k]]), '급여수입 합계'); };
        // 실적 달이나 인원 기준을 바꾸면 표를 실적으로 다시 채운다
        const again = () => { const l = picked(el); if (!l.length) return; cur = base(l[0], l[l.length - 1]); form.querySelector('#bp-rows').innerHTML = body(rowsOf(cur.b.rows, el('who').value)); el('add').value = cur.b.add ? B.signed(cur.b.add) : ''; el('raise').value = cur.up === null ? '' : dec(cur.up); form.querySelector('#bp-up').textContent = upText(); draw(); };
        form.addEventListener('input', draw); form.addEventListener('change', (e) => { if (['from', 'to', 'who'].includes(e.target.name)) again(); else draw(); }); draw();
        form.addEventListener('submit', () => {
          const x = read(); if (!Number.isInteger(x.months) || x.months < 1 || x.months > 12) { el('months').focus(); toast('예산 개월 수는 1에서 12까지 적어 주세요.'); return; }
          if (x.rows.some((r) => r.self < 0 || r.self > 100)) { toast('본인부담률은 0에서 100까지 적어 주세요.'); return; } if (!B.incomeOf(x).rows.length) { toast('인원과 1인 월 급여비용을 적어 주세요.'); return; }
          B.setIncome(holder(), x); S.done(dlg, '급여수입을 예산에 넣었습니다.');
        });
      });
    }

    /* ---------- 인건비 ---------- */
    function staffView(v) {
      const x = B.laborOf(v, target()), rows = x.rows, off = Object.values(v.staff || {}).filter((p) => p.off).length, kind = (k) => (B.KINDS.find(([i]) => i === k) || [])[1] || '기타', total = (p) => sum(p.pay, (n) => n);
      const foot = (name, list) => { const t = PAY.map((_, i) => sum(list, (p) => p.pay[i])); return `<tr><th scope="row" colspan="5">${name}</th>${t.map((n) => `<td class="r">${won(n)}</td>`).join('')}<td class="r">${won(sum(t, (n) => n))}</td></tr>`; };
      return `<div class="actions bg-bar"><button type="button" class="btn main" id="bp-staff">급여 자료로 채우기</button><button type="button" class="btn" id="bp-man">인력 추가</button><span class="bp-say">${rows.length ? `${rows.length}명 · 한 해 ${won(x.listed)}${x.base ? ` · 직접 인건비 ${x.ratio}%${x.target ? ` (기준 ${x.target}%)` : ''}` : ''}` : x.all ? `과목에 직접 적은 인건비 ${won(x.all)}` : '아직 넣지 않았습니다.'}</span></div>
        ${rows.length && x.loose ? `<p class="notice bg-one1">인건비 과목의 합이 직원별 금액과 ${won(Math.abs(x.loose))} 다릅니다. 과목에 따로 적은 금액이 있는지 보세요.</p>` : ''}
        ${rows.length || off ? K.table(['직원', '직종', '구분', '직접·간접', '개월', ...PAY_NAME.map((n) => n.replace('퇴직금 및 퇴직적립금', '퇴직금·적립금')), '한 해 계'], rows.map((p) => `<tr><th scope="row">${p.own || !store.data.staff.some((q) => q.id === p.id) ? esc(p.name || '이름 없음') : K.staffLink(p.id, p.name)}</th><td>${esc(p.role) || '–'}</td><td>${kind(p.kind)}</td><td>${p.direct ? '직접' : '간접'}</td><td>${p.months}</td>${p.pay.map((n) => `<td class="r">${n ? won(n) : '–'}</td>`).join('')}${click(`pst=${p.id}`, cell('plain', won(total(p)), p.own ? '추가함' : p.hand ? '고침' : ''))}</tr>`),
          { cls: 'bgv bgv-s', none: '직원이 없습니다.', foot: `${foot('직접 인건비', rows.filter((p) => p.direct))}${foot('간접 인건비', rows.filter((p) => !p.direct))}${foot('인건비 합계', rows)}`, hint: `<a href="${link('payroll')}">급여대장</a>의 월평균으로 채운 한 해 금액입니다. 한 해 계를 누르면 고칩니다.${off ? ` 이 예산에서 뺀 직원 ${off}명 <button type="button" class="link" id="bp-back">다시 넣기</button>` : ''}` }) : '<p class="hint">급여대장의 직원별 급여, 수당, 퇴직적립금, 사회보험 기관부담금 월평균으로 채웁니다. 두 사업을 함께 하는 직원은 일한 시간 비율로 나눕니다.</p>'}${later()}`;
    }
    function openStaffFill() {
      const v = ctx.current(), yms = span(v);
      if (!yms.length) { toast('급여 자료가 있는 달이 없습니다. 방문일정과 급여대장을 먼저 채우세요.'); return; }
      const last = yms[yms.length - 1], up = last.slice(0, 4) === year() ? 0 : B.wageRaise(store.data, last, year());
      K.win(`${year()}년 인건비 채우기`, `<div class="grid">${spanBox(yms, yms[0], last)}${S.field('급여 인상률(%)', decIn('raise', up, '급여 인상률'), { full: 1, hint: up ? `최저임금이 오른 비율 ${dec(up)}%를 먼저 넣었습니다. 올려 줄 비율로 고치세요.` : '올려 줄 비율을 적으세요. 그대로면 0입니다.' })}</div>
        <p class="hint">사회보험 기관부담금은 급여대장의 금액에 ${year()}년 요율과 인상률을 넣어 다시 셈합니다. 직접 고치거나 추가한 직원과 뺀 직원은 그대로 둡니다.</p><div class="scroll bg-wide bp-in" id="bp-people"></div><div class="scroll" id="bp-diff"></div>${K.flow(`${K.go('payroll', '급여대장')}${K.go('staff', '직원')}`, `<span>${esc(v.name)} 세출 인건비</span><span>임직원 보수 일람표</span>`)}`, K.SAVE, (form, el, dlg) => {
        let next = {};
        const draw = () => {
          const l = picked(el), r = B.staffBase(store.data, { yms: l, parts: l.map(part), year: year(), biz: biz(), raise: num(el('raise').value) }); next = B.mergeStaff(v.staff, r.rows);
          const h = { plan: Object.assign({}, v.plan), lines: Object.assign({}, v.lines) }; B.setStaff(h, next); const rows = B.staffOf(h);
          form.querySelector('#bp-people').innerHTML = `<table data-nosort data-nonum><thead><tr><th scope="col">직원</th><th scope="col">직종</th><th scope="col" class="r">실적 월평균</th><th scope="col" class="r">예산 월</th><th scope="col">개월</th><th scope="col" class="r">한 해</th></tr></thead><tbody>${rows.map((p) => `<tr><th scope="row">${esc(p.name || '이름 없음')}${p.own ? ' <small>추가함</small>' : p.hand ? ' <small>고침</small>' : ''}</th><td>${esc(p.role)}</td><td class="r">${p.was ? fmt(p.was) : '–'}</td><td class="r">${fmt(sum(p.month, (n) => n))}</td><td>${p.months}</td><td class="r">${fmt(sum(p.pay, (n) => n))}</td></tr>`).join('') || '<tr><td colspan="6">이 사업에 급여 자료가 없습니다.</td></tr>'}</tbody></table>${r.gone.length ? `<p class="hint">퇴사해서 넣지 않은 직원: ${esc(r.gone.join(', '))}</p>` : ''}`;
          form.querySelector('#bp-diff').innerHTML = before(PAY.map((k) => [nameOf(k), num(v.plan[k]), num(h.plan[k])]), '인건비 합계');
        };
        form.addEventListener('input', draw); form.addEventListener('change', draw); draw();
        form.addEventListener('submit', () => { if (!Object.values(next).some((p) => !p.off)) { toast('넣을 급여 자료가 없습니다.'); return; } B.setStaff(holder(), next); S.done(dlg, '인건비를 예산에 넣었습니다.'); });
      });
    }
    function openPerson(id) {
      const v = ctx.current(), old = B.staffOf(v).find((p) => p.id === id), p = old || { name: '', role: '', kind: 'care', direct: true, month: [0, 0, 0, 0, 0], months: 12, own: true }, who = store.data.staff.find((q) => q.id === id);
      K.win(old ? `${p.name || '이름 없음'} 인건비` : '인력 추가', `<div class="grid">${S.field('이름', S.text('name', p.name, { ph: '정해지지 않았으면 비워 두세요' }))}${S.field('직종', S.text('role', p.role, { ph: '예: 요양보호사' }), { need: 1 })}${S.field('구분', select(B.KINDS, p.kind, { name: 'kind' }))}${S.field('직접·간접', select([['1', '직접 인건비'], ['', '간접 인건비']], p.direct ? '1' : '', { name: 'direct' }))}${S.field('개월 수', decIn('months', p.months, '개월 수'), { need: 1, full: 1 })}</div>
        <h3>한 달 금액</h3><div class="grid">${PAY_NAME.map((n, i) => S.field(n, S.moneyIn(`p${i}`, p.month[i]))).join('')}</div><div class="actions bp-calc"><button type="button" class="btn small" id="bp-calc">퇴직적립금·보험료 다시 셈하기</button><span class="hint">급여와 수당을 고친 뒤 누르세요. 퇴직적립금은 12분의 1, 보험료는 ${year()}년 요율입니다.</span></div>
        <p class="bg-sum">한 해 합계 <b id="bg-tot"></b></p>${K.flow(who ? `${K.go('payroll', '급여대장')}${K.staffLink(id, who.name)}` : '<span class="hint">직접 넣는 사람입니다</span>', '<span>세출 인건비</span><span>임직원 보수 일람표</span>')}`, `${old ? `<button type="button" class="btn danger" id="bp-off">${p.own ? '지우기' : '이 예산에서 빼기'}</button>` : ''}${K.SAVE}`, (form, el, dlg) => {
        const month = () => PAY.map((_, i) => S.money(el(`p${i}`))), draw = () => { form.querySelector('#bg-tot').textContent = won(sum(month(), (n) => n) * num(el('months').value)); }, save = (x, text) => { const h = holder(), l = Object.assign({}, h.staff), k = id || store.id(); if (x) l[k] = x; else delete l[k]; B.setStaff(h, l); S.done(dlg, text); };
        form.addEventListener('input', draw); draw();
        form.querySelector('#bp-calc').addEventListener('click', () => { const m = month(), c = B.costOf(m[0] + m[1] + m[2], who, year(), store.data); el('p3').value = c.retire ? B.signed(c.retire) : ''; el('p4').value = c.ins ? B.signed(c.ins) : ''; draw(); });
        form.addEventListener('submit', () => {
          const n = num(el('months').value); if (!el('role').value.trim()) { el('role').focus(); toast('직종을 적어 주세요.'); return; } if (!Number.isInteger(n) || n < 1 || n > 12) { el('months').focus(); toast('개월 수는 1에서 12까지 적어 주세요.'); return; } if (!month().some(Boolean)) { el('p0').focus(); toast('한 달 금액을 적어 주세요.'); return; }
          const x = { name: el('name').value.trim(), role: el('role').value.trim(), kind: el('kind').value, direct: !!el('direct').value, month: month(), months: n };
          if (old && ['name', 'role', 'kind', 'months'].every((k) => x[k] === p[k]) && x.direct === !!p.direct && x.month.every((m, i) => m === p.month[i])) { dlg.close(); return; }
          save(Object.assign(x, p.own ? { own: true } : { hand: true, was: p.was }), '저장했습니다.');
        });
        const kill = form.querySelector('#bp-off'); if (kill) kill.addEventListener('click', async () => (await LTC.links.ask({ title: `${p.name || '이 사람'}을(를) ${p.own ? '지울까요' : '이 예산에서 뺄까요'}?`, sections: LTC.links.list('인건비를 쓰는 곳', LTC.links.REDO, ['세출 인건비', '임직원 보수 일람표']), verb: p.own ? '지우기' : '빼기' })) && save(p.own ? null : Object.assign({}, holder().staff[id], { off: true }), p.own ? '지웠습니다.' : '이 예산에서 뺐습니다.'));
      });
    }

    /* ---------- 점검 ---------- */
    const GO = { org: '기관 정보 넣기', income: '급여수입 보기', staff: '인건비 보기', table: '과목 보기', fix: '차액 맞추기', extra: '확정일과 사유 적기', changed: '바뀐 과목 보기' };
    function checkView(v) {
      const r = reviewOf(v), x = r.labor, li = (e, bad) => `<li class="${bad ? 'error' : 'warn'}"><b>${bad ? '고칠 것' : '확인'}</b><span>${esc(e.text)}</span><button type="button" class="link" data-pgo="${e.go}">${GO[e.go]}</button></li>`, line = (n, val, cls) => `<tr><th scope="row">${n}</th><td class="r${cls ? ` ${cls}` : ''}">${val}</td></tr>`;
      const forms = ctx.paper().forms, two = rule() === 2, from = (q) => [q.basis, (/별지 [^\]]+/.exec(q.law) || [])[0]].filter(Boolean).join(' · ') || '규칙에 없어 덧붙임', see = (q) => `<button type="button" class="link" data-pform="${q.id}">보기</button>${q.id === 'rules' ? ' <button type="button" class="link" id="bp-rules">고치기</button>' : ''}`;
      return `<div class="bgr"><div><section class="dcard"><h3>내기 전에 볼 것</h3>${r.errors.length || r.notes.length ? `<ul class="checks">${r.errors.map((e) => li(e, 1)).join('')}${r.notes.map((e) => li(e)).join('')}</ul>` : '<p class="bgr-ok">빠진 것이 없고 세입과 세출이 같습니다.</p>'}</section>
          <section class="dcard"><h3>예산서에 들어가는 서식</h3><div class="scroll"><table data-nosort><thead><tr><th scope="col">서식</th><th scope="col">붙이는 근거</th><th scope="col"><span class="sr">보기</span></th></tr></thead><tbody>${forms.map((q) => `<tr><th scope="row">${esc(q.name)}</th><td>${from(q)}</td><td>${see(q)}</td></tr>`).join('')}${two ? `<tr><th scope="row">운영위원회(이사회) 회의록 사본</th><td>제11조 제1항 제6호</td><td>${K.go('meetings', '회의록')}</td></tr>` : ''}</tbody></table></div><p class="hint">「${B.RULES[rule()].name}」 기준입니다. ${two ? '단식부기로 회계를 하는 시설이 붙이는 서류입니다. 국가·지방자치단체·법인이 아닌 곳이 운영하고 이용자가 20명 이하이면 예산총칙은 빼도 됩니다. 복식부기이면 추정재무상태표와 추정수지계산서를 따로 만들어 붙이세요.' : '규칙이 붙이라고 정한 서류는 세입·세출명세서와 임직원 보수 일람표입니다. 표지와 예산총칙은 필요할 때 함께 내세요.'}</p></section></div>
        <div><section class="dcard"><h3>세입과 세출</h3><table class="bp-kv" data-nosort data-nonum><tbody>${line('세입 합계', won(r.ti))}${line('세출 합계', won(r.to))}${line('차액', r.gap ? `${r.gap > 0 ? '세입이' : '세출이'} ${won(Math.abs(r.gap))} 많음` : '없음', r.gap ? 'neg' : '')}</tbody></table>${r.gap ? '<div class="actions"><button type="button" class="btn main" data-pgo="fix">차액 맞추기</button></div>' : ''}</section>
          <section class="dcard"><h3>직접 인건비 비율</h3><table class="bp-kv" data-nosort data-nonum><tbody>${line('직접 인건비', won(x.direct))}${line('급여수입(공단·본인부담금·가산금)', won(x.base))}${line('비율', x.base && x.rows.length ? `${x.ratio}%` : '–', x.base && x.rows.length && x.target && !x.ok ? 'neg' : '')}${line(`기준 (${B.bizName(biz())})`, x.target ? `${x.target}%` : '없음')}${x.need && x.rows.length ? line('더 있어야 할 직접 인건비', won(x.need), 'neg') : ''}</tbody></table>
            <p class="hint">「장기요양급여 제공기준 및 급여비용 산정방법 등에 관한 고시」 제11조의2에 따라 한 해 장기요양요원 인건비를 급여수입으로 나누고 소수점 둘째 자리에서 반올림한 값입니다.</p></section></div></div>${later()}`;
    }
    /* 차액 맞추기: 과목을 고르고 바뀔 금액을 본 뒤 저장할 때만 고친다 */
    function openFix() {
      const v = ctx.current(), d = B.gapOf(v), list = B.fixChoices(v, rule()); if (!d) { toast('세입과 세출이 이미 같습니다.'); return; }
      const more = d > 0 ? '세출' : '세입', less = d > 0 ? '세입' : '세출', group = (up) => list.filter((c) => (c.to > c.was) === up), row = (c) => `<tr><td><input type="radio" name="pick" value="${c.id}" id="fx-${c.id}"></td><th scope="row"><label for="fx-${c.id}">${esc(c.name)}${c.kind === 'price' ? `<small>${esc(c.line || '산출 줄')} 단가 ${dec(c.from)}원 → ${dec(c.price)}원</small>` : c.kind === 'add' ? '<small>산출 줄을 하나 더합니다</small>' : ''}</label></th><td class="r">${fmt(c.was)}</td><td class="r"><b>${fmt(c.to)}</b></td></tr>`;
      const part2 = (name, l) => (l.length ? `<tr class="bp-gr"><th scope="colgroup" colspan="4">${name}</th></tr>${l.map(row).join('')}` : '');
      K.win('차액 맞추기', `<dl class="cp-sum"><div><dt>세입</dt><dd>${won(B.total(v.plan, 'i'))}</dd></div><div><dt>세출</dt><dd>${won(B.total(v.plan, 'o'))}</dd></div><div><dt>차액</dt><dd>${won(Math.abs(d))}</dd></div></dl>
        <p class="hint">실제로 더 들거나 덜 들 과목을 고르세요. 급여수입과 인건비는 근거가 따로 있어 여기서 바꾸지 않습니다.</p><div class="scroll bp-pick"><table data-nosort data-nonum><thead><tr><th scope="col"><span class="sr">고르기</span></th><th scope="col">과목</th><th scope="col" class="r">지금</th><th scope="col" class="r">맞춘 뒤</th></tr></thead><tbody>${part2(`${more} 늘리기`, group(true))}${part2(`${less} 줄이기`, group(false))}</tbody></table></div>
        <div class="grid">${S.field('까닭', `<textarea name="memo" rows="2" maxlength="120" placeholder="예: 비품 바꿀 돈을 더 잡음"></textarea>`, { full: 1, need: 1 })}</div><p class="bg-sum" id="fx-say">과목을 고르면 바뀔 금액을 보여 줍니다.</p>`, K.SAVE, (form, el, dlg) => {
        const chosen = () => list.find((c) => c.id === (form.querySelector('[name=pick]:checked') || {}).value);
        form.addEventListener('change', () => { const c = chosen(); if (c) form.querySelector('#fx-say').innerHTML = `${esc(c.name)} <b>${won(c.was)} → ${won(c.to)}</b>, 세입과 세출이 같아집니다.`; });
        form.addEventListener('submit', () => { const c = chosen(); if (!c) { toast('과목을 골라 주세요.'); return; } const memo = el('memo').value.trim(); if (!memo) { el('memo').focus(); toast('까닭을 적어 주세요. 예산서 산출근거에 들어갑니다.'); return; } B.applyFix(holder(), c, memo); S.done(dlg, '차액을 맞췄습니다.'); });
      });
    }

    /* ---------- 과목 창: 산출 줄 ---------- */
    const lineRow = (l, ro) => { const x = l || {}, v = (k) => (x[k] === undefined || x[k] === null || x[k] === '' ? '' : x[k]); return `<tr><td>${`<input type="text" name="l-name" value="${esc(x.name || '')}" maxlength="60" aria-label="내용"${ro ? ' readonly' : ''} autocomplete="off">`}</td><td>${decIn('l-price', v('price'), '단가', { ro })}</td><td>${decIn('l-qty', v('qty'), '수량', { ro })}</td><td><input type="text" name="l-unit" value="${esc(x.unit || '')}" maxlength="6" aria-label="단위"${ro ? ' readonly' : ''} autocomplete="off"></td><td>${decIn('l-months', v('months'), '개월', { ro })}</td><td class="r" data-sum></td>${ro ? '' : '<td><button type="button" class="btn small" data-kill aria-label="이 줄 지우기">지우기</button></td>'}</tr>`; };
    /* 예산총칙: 제1조는 예산에서 셈하고, 제2조부터 고친다 */
    function openRules() {
      const v = ctx.current(), o = { year: year(), biz: biz(), rule: rule() }, all = B.rulesOf(v, ctx.prev(), o), gap = (t) => t.split('\n').join('\n\n');
      K.win('예산총칙', `<div class="grid">${S.field('저절로 적는 조문', `<p class="bp-first">${esc(all[0])}</p>`, { full: 1 })}${S.field('고쳐 쓰는 조문', `<textarea name="rules" rows="17" maxlength="4000">${esc(all.slice(1).join('\n\n'))}</textarea>`, { full: 1, hint: `기본 문구는 「${B.RULES[rule()].name}」 ${B.RULE_FROM[rule()]}에 맞춰 썼습니다. 조문마다 줄을 바꿔 적으세요.` })}</div>${K.flow('<span>세입·세출 총액</span>', '<span>예산서의 예산총칙</span>')}`, `<button type="button" class="btn" id="bp-base">기본 문구로 되돌리기</button>${K.SAVE}`, (form, el, dlg) => {
        form.querySelector('#bp-base').addEventListener('click', () => { el('rules').value = gap(B.baseRules(rule())); });
        form.addEventListener('submit', () => { B.setRules(holder(), el('rules').value, rule()); S.done(dlg, '저장했습니다.'); });
      });
    }

    /* 새해 본예산에 지난해 자료 넣기: 마지막 예산이나 실적 가운데 하나를 고르고, 바뀔 금액을 본 뒤 저장한다 */
    function openNext() {
      const y = year(), last = String(Number(y) - 1), now = B.versions(B.read(store.data, y, biz()))[0], plan = B.nextPlan(store.data, y, biz()), act = ctx.lastActual(), have = B.total(now.plan, 'i') || B.total(now.plan, 'o');
      const ways = [plan && ['plan', `${last}년 ${plan.from} 가져오기`], act && ['act', `${last}년 실적으로 채우기 (${act.months}개 달)`]].filter(Boolean); if (!ways.length) { toast(`${last}년 ${B.bizName(biz())} 예산과 실적이 없습니다.`); return; }
      K.win(`${y}년 본예산에 지난해 자료 가져오기`, `${K.radios('how', ways, ways[0][0], '가져올 자료')}<ul class="bp-notes" id="nx-notes"></ul><div class="scroll bp-pick" id="nx-diff"></div>${K.flow(`<span>${last}년 ${plan ? '예산' : ''}${plan && act ? '·' : ''}${act ? '실적' : ''}</span>`, `<span>${y}년 본예산</span>`)}`, K.SAVE, (form, el, dlg) => {
        const way = () => form.querySelector('[name=how]:checked').value, next = () => (way() === 'plan' ? plan : act).h;
        const draw = () => {
          const h = next(), keys = B.changed({ plan: h.plan }, now), side = (s) => [s === 'i' ? '세입 합계' : '세출 합계', B.total(now.plan, s), B.total(h.plan, s)], tr = ([n, a, b]) => `<tr><th scope="row">${esc(n)}</th><td class="r">${fmt(a)}</td><td class="r"><b>${fmt(b)}</b></td><td class="r">${diff(b - a)}</td></tr>`;
          const notes = way() === 'plan' ? ['산출 줄, 직원별 인건비, 급여수입 어림, 예산총칙을 함께 가져옵니다. 추경 사유는 가져오지 않습니다.', '금액은 지난해 그대로입니다. 저장한 뒤 급여수입과 인건비를 새해 수가와 요율로 다시 채우세요.', plan.gone.length ? `새해에 일하지 않아 뺀 직원: ${plan.gone.join(', ')}` : '', plan.part.length ? `개월 수가 12가 아닌 직원이 있습니다. 새해에 맞게 고치세요: ${plan.part.join(', ')}` : ''] : [`${last}년 결산액을 과목마다 그대로 넣습니다. 산출 줄과 직원별 인건비는 들어가지 않습니다.`, act.months < 12 ? `실적이 ${act.months}개 달뿐이라 한 해 금액보다 적습니다.` : ''];
          notes.push(Object.keys(B.carryIn(store.data, y, biz())).length ? `전년도이월금은 ${last}년 결산을 확정한 금액입니다.` : `${last}년 결산을 확정하지 않아 전년도이월금은 비워 둡니다.`);
          form.querySelector('#nx-notes').innerHTML = notes.filter(Boolean).map((t) => `<li>${esc(t)}</li>`).join('');
          form.querySelector('#nx-diff').innerHTML = `<table data-nosort data-nonum><thead><tr><th scope="col">바뀌는 과목 ${keys.length}개</th><th scope="col" class="r">지금</th><th scope="col" class="r">바뀐 뒤</th><th scope="col" class="r">증감</th></tr></thead><tbody>${['i', 'o'].map((s) => `<tr class="bp-gr"><th scope="colgroup" colspan="4">${s === 'i' ? '세입' : '세출'}</th></tr>${keys.filter((k) => k[0] === s).map((k) => tr([nameOf(k), num(now.plan[k]), num(h.plan[k])])).join('') || '<tr><td colspan="4">바뀌는 과목 없음</td></tr>'}${tr(side(s))}`).join('')}</tbody></table>`;
        };
        form.addEventListener('change', draw); draw();
        form.addEventListener('submit', async () => { if (have && !(await LTC.ui.ask(`이미 적은 ${y}년 본예산을 바꿀까요? 과목 금액, 산출 줄, 직원별 인건비가 모두 가져온 것으로 바뀝니다. 추경과 결산에 적은 것은 그대로입니다.`))) return; B.putMain(ctx.book(), next()); S.done(dlg, `${last}년 ${way() === 'plan' ? plan.from : '실적'}을 본예산에 넣었습니다. 새해에 맞게 고치세요.`); });
      });
    }

    function openAccount(key) {
      const v = ctx.current(), prev = ctx.prev(), a = B.accountOf(key, rule()), was = num(((prev || {}).plan || {})[key]), list = B.linesOf(v, key), ro = B.fromStaff(v, key), again = !!v.round;
      K.win(`${a.code} ${a.name}`, `<dl class="cp-sum"><div><dt>관 › 항</dt><dd>${esc(a.gwan === a.hang ? a.gwan : `${a.gwan} › ${a.hang}`)}</dd></div>${prev ? `<div><dt>${prev.last ? '지난해 예산' : '기정예산'}</dt><dd>${won(was)}</dd></div>` : ''}</dl>
        <div class="grid">${S.field(again ? '경정예산' : '예산액', S.moneyIn('amount', num(v.plan[key])), { full: 1, need: 1, hint: '<span id="bp-how"></span>' })}</div>
        <h3 class="bp-h">산출 줄${ro ? '<button type="button" class="btn small" id="bp-go">인건비에서 고치기</button>' : '<button type="button" class="btn small" id="bp-add">줄 추가</button>'}</h3><div class="scroll bp-in bp-lines"><table data-nosort data-nonum><thead><tr><th scope="col">내용</th><th scope="col">단가(원)</th><th scope="col">수량</th><th scope="col">단위</th><th scope="col">개월</th><th scope="col" class="r">금액</th>${ro ? '' : '<th scope="col"><span class="sr">지우기</span></th>'}</tr></thead><tbody id="bp-l">${list.map((l) => lineRow(l, ro)).join('')}</tbody></table></div>
        <div class="grid">${S.field(again ? '추경 사유·덧붙일 글' : '덧붙일 글', `<textarea name="why" rows="2" maxlength="300" placeholder="${again ? '예: 이용자가 늘어 급여를 더 준비함' : '예: 관리비 포함'}">${esc(v.whys[key] || '')}</textarea>`, { full: 1 })}</div>${K.flow(ro ? '<span>직원별 인건비</span>' : `<span>${esc(v.name)}</span>`, '<span>예산서 산출근거</span><span>결산서의 예산액</span>')}`, K.SAVE, (form, el, dlg) => {
        const rows = () => Array.from(form.querySelectorAll('#bp-l tr')), val = (tr, k) => tr.querySelector(`[name="l-${k}"]`).value.trim(), read = (tr) => ({ name: val(tr, 'name'), price: num(val(tr, 'price')), qty: val(tr, 'qty') === '' ? 1 : num(val(tr, 'qty')), unit: val(tr, 'unit'), months: val(tr, 'months') === '' ? 1 : num(val(tr, 'months')) });
        const draw = () => { const l = rows(), on = l.some((tr) => read(tr).price); l.forEach((tr) => { const x = read(tr); tr.querySelector('[data-sum]').textContent = x.price ? fmt(B.lineSum(x)) : '–'; }); el('amount').readOnly = on || ro; if (on && !ro) el('amount').value = B.signed(B.linesSum(l.map(read))); const box = form.querySelector('.bp-lines'); box.hidden = !l.length; box.classList.toggle('bg-wide', !!l.length); form.querySelector('#bp-how').textContent = ro ? '직원별 인건비의 합입니다.' : on ? '산출 줄의 합입니다.' : '금액만 적어도 되고, 산출 줄을 넣으면 그 합이 들어갑니다.'; };
        const push = () => { form.querySelector('#bp-l').insertAdjacentHTML('beforeend', lineRow({ months: 12 })); draw(); rows().slice(-1)[0].querySelector('input').focus(); };
        form.addEventListener('input', draw); form.addEventListener('click', (e) => { const b = e.target.closest('[data-kill]'); if (b) { b.closest('tr').remove(); draw(); } }); draw();
        const add = form.querySelector('#bp-add'), go = form.querySelector('#bp-go'); if (add) add.addEventListener('click', push); if (go) go.addEventListener('click', () => { dlg.close(); s.tab = 'staff'; render(); });
        form.addEventListener('submit', () => {
          const h = holder(), why = el('why').value.trim(); if (ro) { B.setAccount(h, key, { lines: B.linesOf(h, key), why }); S.done(dlg, '저장했습니다.'); return; }
          const got = rows().map(read), bad = got.findIndex((l) => !l.price && (l.name || l.unit)); if (bad >= 0) { rows()[bad].querySelector('[name="l-price"]').focus(); toast('단가를 적거나 줄을 지워 주세요.'); return; }
          // 급여수입에서 온 줄을 그대로 두었으면 온 곳 표시도 남긴다
          const keep = got.map((l) => { const o = list.find((q) => q.by && ['name', 'price', 'qty', 'months'].every((k) => q[k] === l[k]) && (q.unit || '') === l.unit); return o ? Object.assign({}, l, { by: o.by }) : l; });
          B.setAccount(h, key, { amount: S.money(el('amount')), lines: keep, why }); S.done(dlg, '저장했습니다.');
        });
      });
    }

    const go = (t) => { if (t === 'org') { S.openOrg(); return; } if (t === 'fix') { ask(openFix)(); return; } if (t === 'extra') { ctx.openInfo(); return; } if (t === 'changed') { ctx.showChanged(); s.tab = 'table'; render(); return; } s.tab = t; render(); };
    // 확정한 추경이면 먼저 묻고 연다
    const ask = (fn) => async (...a) => { if (await ctx.allow()) fn(...a); };
    function view(v, table) {
      const r = reviewOf(v), list = [['income', won(sum(CARE_IN, (k) => v.plan[k])), '급여수입', 'plan'], ['staff', won(sum(PAY, (k) => v.plan[k])), '인건비', 'payroll'], ['table', r.gap ? `차액 ${won(Math.abs(r.gap))}` : won(r.ti), '세입·세출', 'close'], ['check', r.errors.length ? `고칠 것 ${r.errors.length}` : r.notes.length ? `확인 ${r.notes.length}` : '맞음', '점검', 'record']];
      return `${K.stats(list, s.tab).replace(/data-stat=/g, 'data-ptab=')}${s.tab === 'income' ? incomeView(v) : s.tab === 'staff' ? staffView(v) : s.tab === 'check' ? checkView(v) : table()}`;
    }
    K.clicks({ ptab: go, pgo: go, pst: ask(openPerson), pform: ctx.print }, { 'bp-income': ask(() => openIncome()), 'bp-staff': ask(() => openStaffFill()), 'bp-man': ask(() => openPerson('')), 'bp-rules': ask(() => openRules()), 'bp-back': ask(() => { const h = holder(), l = {}; Object.keys(h.staff || {}).forEach((k) => { l[k] = Object.assign({}, h.staff[k]); delete l[k].off; }); B.setStaff(h, l); store.save(); render(); toast('뺀 직원을 다시 넣었습니다.'); }) });
    return { view, openAccount: ask(openAccount), openNext };
  };
})();
