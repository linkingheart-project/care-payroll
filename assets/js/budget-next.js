/* 기존 예산서로 다음 해 예산서 만들기. 항목과 산출내역은 그대로 두고 수가·인건비·보험료율을 새 연도 것으로 다시 계산한다. 기존 예산서는 건드리지 않는다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {}, D = LTC.bdoc, ADD = '가산금수입', clone = (v) => JSON.parse(JSON.stringify(v)), times = (v, pct) => Math.round((Number(v) || 0) * (1 + (Number(pct) || 0) / 100));
  const isAdd = (r) => D.nameOf(r.cat) === ADD, isCarry = (r) => /이월/.test(r.cat);
  /* 수가가 오른 비율(%): 그 예산서의 이용 그룹에 두 해 수가를 넣어 견준다. 금액만 적은 예산서는 유형의 수가표 전체로 견준다 */
  function priceUp(d) {
    const next = { type: d.type, year: d.year + 1 }, own = d.groups.filter((g) => !g.fix && g.count && g.freq), n = D.options(d.year, d.type).length, all = own.length ? own : Array.from({ length: n }, (_, i) => Object.assign(D.newGroup(d.type), { tier: i, count: 1, freq: 1 }));
    if (d.type === 7) return 0; const cost = (o) => all.reduce((a, g) => a + D.price(o, d.type === 5 && o.year >= 2027 ? Object.assign({}, g, { tier: 0 }) : g) * (g.count || 0) * (g.freq || 0) * (g.span || 1), 0), was = cost(d), now = cost(next); return was ? Math.round((now / was - 1) * 1000) / 10 : 0;
  }
  function raiseStaff(p, pct) {
    if (!pct) return p; if (p.fix) return Object.assign({}, p, { fix: p.fix.map((v) => times(v, pct)) });
    if (p.basis === '시급' && p.targetHourly) { const goal = times(p.targetHourly, pct), rows = D.extras(p); return Object.assign({}, p, { targetHourly: goal, allowances: rows, wage: D.splitWage(goal, rows).base }); }
    return Object.assign({}, p, { wage: times(p.wage, pct) }, p.daily ? { daily: times(p.daily, pct) } : {});
  }
  const raiseLine = (r, pct) => (!pct ? r : Object.assign({}, r, { price: times(r.price, pct) }, r.details ? { details: r.details.map((x) => Object.assign({}, x, { price: times(x.price, pct) })) } : {}));
  /* o: { groups: 'keep' 그대로 · 'now' 지금 수급자, staff: 'deal' 새해 근로계약 · 'keep' 그대로, raise 급여 인상률, cost 운영비 인상률, adds 가산금 다시 계산 }
     결과 { d 새 예산서, notes [안내] }. partsOf(달들)은 달마다 급여·청구를 모은 것 */
  function carry(from, data, today, partsOf, o) {
    const d = D.nextYear(from), notes = [], up = priceUp(from), done = { groups: 'keep', staff: 'keep', raise: 0, cost: Number(o.cost) || 0, adds: false };
    if (o.groups === 'now') { if (D.autoGroups(d, data, today, true)) done.groups = 'now'; else notes.push('지금 이용 중인 수급자의 최근 기록이 없어 기존 이용 그룹을 그대로 두었습니다.'); }
    if (done.groups === 'keep' && d.groups.some((g) => g.fix)) { d.groups = d.groups.map((g) => (g.fix ? Object.assign({}, g, { fix: { self: times(g.fix.self, up), fund: times(g.fix.fund, up) } }) : g)); notes.push(`기존 예산서의 급여수입은 금액만 있어 수가가 바뀐 비율 ${up}%를 곱했습니다. '지금 이용 중인 수급자로'를 고르면 수가표로 계산합니다.`); }
    if (o.staff !== 'keep') { if (D.autoStaff(d, data, today, true)) { done.staff = 'deal'; const a = d.autoStaff; if (a.low.length) notes.push(`${d.year}년 최저임금(${a.min.toLocaleString('ko-KR')}원)보다 낮은 급여계약: ${a.low.join(', ')}`); } else notes.push('이 기관 유형에서 일한 직원의 급여계약이 없어 기존 인력을 그대로 두었습니다.'); }
    if (done.staff === 'keep') { done.raise = Number(o.raise) || 0; delete d.autoStaff; d.staff = d.staff.map((p) => raiseStaff(p, done.raise)); if (d.staff.some((p) => p.fix)) notes.push(`금액만 적은 인건비는 보험료율을 따로 계산하지 못합니다. ${d.year}년 근로계약으로 다시 계산하는 것이 정확합니다.`); }
    d.cost = d.cost.map((r) => raiseLine(r, done.cost)); d.income = d.income.map((r) => (isAdd(r) || isCarry(r) ? r : raiseLine(r, done.cost)));
    const old = d.income.filter(isAdd); if (o.adds !== false && old.length && !old.some((r) => r.byPoint)) {
      const keep = [d.income, d.autoAdd]; d.income = d.income.filter((r) => !isAdd(r)); delete d.autoAdd;
      if (D.autoAdds(d, data, today, partsOf, true)) { const row = d.income.find((r) => r.uid === d.autoAdd.uid); row.uid = old[0].uid; d.autoAdd.uid = old[0].uid; done.adds = true; } else { [d.income, d.autoAdd] = keep; if (!d.autoAdd) delete d.autoAdd; notes.push('최근 달의 가산금 기록이 없어 가산금은 기존 금액 그대로입니다.'); }
    }
    if (d.income.some((r) => isCarry(r) && (Number(r.price) || (r.details || []).some((x) => Number(x.price))))) notes.push('이월금은 기존 금액 그대로입니다. 결산이 끝나면 고치세요.');
    d.carried = done; return { d, notes };
  }
  /* 두 예산서의 큰 항목을 나란히: [이름, 기존, 새것] */
  function compare(a, b) {
    const x = D.calculate(a), y = D.calculate(b), add = (c) => c.incoming.filter((r) => isAdd(r)).reduce((s, r) => s + r.amount, 0), benefit = (c) => c.groups.reduce((s, g) => s + g.self + g.fund, 0), row = (n, f) => [n, f(x), f(y)];
    return { rows: [row('급여수입(공단·본인부담금)', benefit), row('가산금', add), row('그 밖의 세입', (c) => c.income - benefit(c) - add(c)), row('총세입', (c) => c.income), row('인건비', (c) => c.labor), row('운영비 등', (c) => c.expense - c.labor), row('총세출', (c) => c.expense), row('차액', (c) => c.balance)], ratio: [x.ratio, y.ratio], goal: y.threshold, short: y.wageWarnings.length };
  }
  Object.assign(D, { carry, compare, priceUp }); if (typeof module === 'object') { module.exports = LTC; return; }

  /* ---------- 창 ---------- */
  const { store } = LTC, { esc } = LTC.ui, K = LTC.kit, W = LTC.bwrite, H = LTC.bhome, B = LTC.budget, { won } = D, n1 = (v) => Number(v).toLocaleString('ko-KR', { maximumFractionDigits: 4 });
  const can = (year) => D.YEARS().includes(Number(year) + 1);
  const pick = (name, list, on) => `<div class="bn-pick">${list.map(([v, t, s]) => `<label><input type="radio" name="${name}" value="${v}"${v === on ? ' checked' : ''}><span><b>${t}</b><small>${s}</small></span></label>`).join('')}</div>`;
  const pct = (name, label, hint) => `<label class="bn-pct"><span>${label}</span><input type="text" inputmode="decimal" name="${name}" value="0" autocomplete="off"><small class="hint">${hint}</small></label>`;
  function open(from, title) {
    const y = from.year, to = y + 1, a = { type: from.type, year: y }, b = { type: from.type, year: to }, ra = D.rates(a), rb = D.rates(b), ia = D.insurance(Object.assign({}, from)), ib = D.insurance(b), taken = H.rows().some((r) => r.year === to && r.type === from.type && !r.draft && !r.kind), min = Math.round((rb.min / ra.min - 1) * 1000) / 10, only = from.groups.some((g) => g.fix);
    const names = ['국민연금', '건강보험', '장기요양보험', '고용보험', '산재보험'], rates = [['급여 수가', '', `${D.priceUp(from) >= 0 ? '+' : ''}${D.priceUp(from)}%`], ['최저임금', `${n1(ra.min)}원`, `${n1(rb.min)}원`]].concat(names.map((n, i) => [n, `${n1(ia[i])}%`, `${n1(ib[i])}%`]));
    K.win(`${to}년 예산서 만들기`, `<p class="bn-base">기준: <b>${esc(title)}</b><small>항목과 산출내역을 그대로 가져옵니다. 기존 예산서는 바뀌지 않습니다.</small></p>
      <div class="scroll bn-rate"><table data-nosort data-nonum><thead><tr><th></th>${rates.map((r) => `<th scope="col">${r[0]}</th>`).join('')}</tr></thead><tbody><tr><th scope="row">${y}년</th>${rates.map((r) => `<td>${r[1] || '–'}</td>`).join('')}</tr><tr><th scope="row">${to}년</th>${rates.map((r) => `<td><b>${r[2]}</b></td>`).join('')}</tr></tbody></table></div>
      <div class="bn-two"><div><h3>수급자(급여수입)</h3>${pick('groups', [['keep', '기존 예산서 그대로', only ? `적힌 금액에 ${to}년 수가가 바뀐 비율을 곱합니다.` : `인원과 횟수는 그대로, 수가만 ${to}년 것으로`], ['now', '지금 이용 중인 수급자로', `지금 등급·본인부담률과 최근 횟수에 ${to}년 수가`]], only ? 'now' : 'keep')}
      <h3>인건비</h3>${pick('staff', [['deal', `${to}년 근로계약으로 다시 계산`, `${to}년 계약이 없는 직원은 지금 계약. 보험료는 ${to}년 요율`], ['keep', '기존 예산서 인력 그대로', `인원과 근무시간은 그대로, 보험료는 ${to}년 요율`]], 'deal')}
      <div class="bn-ups">${pct('raise', '기존 인력 급여 인상률(%)', `최저임금은 ${min}% 바뀝니다.`)}${pct('cost', '운영비 인상률(%)', '세출 줄과 그 밖의 세입에 곱합니다.')}</div></div>
      <div id="bn-view"></div></div>${taken ? `<p class="bn-note">${to}년 본예산이 이미 있습니다. 새로 만든 것은 사본으로 저장되고, 내 예산서에서 '본예산으로 쓰기'를 누르면 바꿀 수 있습니다.</p>` : ''}`, `<button type="submit" class="btn main">${to}년 예산서 만들기</button>`, (form, el, dlg) => {
      let got = null; const rate = (k) => { const v = Number(String(el(k).value).replace(/[^\d.-]/g, '')); return Number.isFinite(v) ? Math.max(-50, Math.min(100, v)) : 0; }, box = (k) => form.querySelector(`[name=${k}]:checked`).value;
      const draw = () => {
        const o = { groups: box('groups'), staff: box('staff'), raise: rate('raise'), cost: rate('cost') }; el('raise').disabled = o.staff !== 'keep'; got = D.carry(from, store.data, K.today(), H.partsOf, o); const c = D.compare(from, got.d), dif = (r) => r[2] - r[1], low = c.goal && c.ratio[1] < c.goal;
        form.querySelector('#bn-view').innerHTML = `<div class="scroll"><table class="bn-sum" data-nosort data-nonum><thead><tr><th scope="col">항목</th><th scope="col" class="r">${y}년</th><th scope="col" class="r">${to}년</th><th scope="col" class="r">늘고 준 금액</th></tr></thead><tbody>${c.rows.map((r) => `<tr${/^총|차액/.test(r[0]) ? ' class="sum"' : ''}><th scope="row">${r[0]}</th><td class="r">${won(r[1])}</td><td class="r${r[2] < 0 ? ' neg' : ''}">${won(r[2])}</td><td class="r">${r[0] === '차액' ? '' : `${dif(r) > 0 ? '+' : ''}${won(dif(r))}`}</td></tr>`).join('')}<tr><th scope="row">인건비 비율</th><td class="r">${c.ratio[0]}%</td><td class="r${low ? ' neg' : ''}">${c.ratio[1]}%</td><td class="r">${c.goal ? `기준 ${c.goal}%` : ''}</td></tr></tbody></table></div>
          ${((l) => (l.length ? `<ul class="bn-note">${l.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''))((o.groups === 'keep' && got.d.carried.staff === 'deal' ? ['수급자는 기존 예산서의 인원, 인건비는 최근 근무시간 기준입니다. 이용 인원이 달라졌으면 \'지금 이용 중인 수급자로\'를 고르세요.'] : []).concat(got.notes, c.short && got.d.carried.staff === 'keep' ? [`${to}년 최저임금을 확인할 인력이 ${c.short}줄 있습니다. 만든 뒤 3단계에서 확인하세요.`] : []))}`;
      };
      form.addEventListener('change', draw); draw(); form.addEventListener('submit', async () => { const d = got.d; dlg.close(); if (await H.load(d, { dirty: true })) { LTC.ui.toast(`${to}년 예산서를 만들었습니다. 저장을 눌러야 남습니다.`); } });
    });
  }
  LTC.bnext = { open, can };
})(typeof window === 'undefined' ? globalThis : window);
