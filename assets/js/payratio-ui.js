/* 직원 급여 > 인건비 비율: 공단 「종사자인건비 지출내역 신고」와 같은 순서로 쓰는 화면. 방문요양과 방문목욕을 한 화면에서 바꿔 가며 쓴다.
   칸을 고칠 때는 화면을 다시 그리지 않고 합계와 비율만 바꾼다 */
(() => {
  const LTC = window.LTC;
  LTC.ratioUI = (o) => {
    const { store, fmt } = LTC, K = LTC.kit, R = LTC.payratio, { app, esc, won, monthLabel, toast, select } = LTC.ui, st = { kind: 'care', edit: {} }, drafts = {}, marks = {};
    const at = () => LTC.ui.ym, key = (k) => `${at()}|${k || st.kind}`, ready = (m) => !LTC.ui.unready(m), name = (k) => R.KINDS.find((x) => x[0] === k)[1], target = (k, ym) => LTC.ratesFor(ym || at(), store.data.rateOverrides).laborRatio[k], pc = (v) => (v === null || v === undefined ? '–' : `${v.toFixed(1)}%`);
    /* 그달 자료: 파일로 올린 급여대장을 쓸 달이면 그 금액을 얹는다. 내용이 아직이면 불러온 뒤 그 칸만 다시 그린다 */
    const over = {}, file = (ym) => (LTC.arch && LTC.arch.at('wage', ym)) || null, asked = new Set(); let waits = 0;
    const lay = (ym, rows) => LTC.pastPay.over(o.compute(ym), rows, file(ym).sum, store.data.staff);
    function compute(ym) {
      const m = o.compute(ym); if (!m.month || m.pays.some((p) => p.ledger) || !R.useFile(m.month, file(ym))) return m; if (over[ym] && over[ym].on === m) return over[ym].m;
      const rows = LTC.arch.peek('wage', ym); if (rows) { over[ym] = { on: m, m: lay(ym, rows) }; return over[ym].m; }
      if (!asked.has(ym)) { asked.add(ym); waits += 1; LTC.arch.get('wage', ym).then(() => { waits -= 1; if (waits) return; Object.keys(autos).forEach((k) => delete autos[k]); if (drafts[key()]) rates(); else draw(); }); } return m;
    }
    const autos = {}, auto = () => (autos[key()] = autos[key()] || R.auto(compute(at()), st.kind)), kept = () => R.saved(store.data, at(), st.kind), editing = () => !kept() || !!st.edit[key()];
    /* 쓰는 중인 값. 저장한 것이 있으면 그것을, 없으면 불러온 값을 고친다 */
    const now = () => { const d = drafts[key()]; if (d) return d.v; const s = kept(); return s || auto(); };
    const touch = () => { const k = key(); if (!drafts[k]) drafts[k] = { v: R.copy({ claim: now().claim, rows: now().rows }) }; return drafts[k].v; };
    /* 지원금을 어느 급여유형에 넣었는지는 두 유형이 함께 쓴다 */
    const paid = () => { const m = compute(at()), t = (f) => m.pays.reduce((a, p) => a + p.lines.filter(f).reduce((b, l) => b + l.amount, 0), 0); return { long: t((l) => l.key === 'longevity'), edu: t((l) => /보수교육/.test(l.label)), hard: 0 }; };
    const grant = () => marks[at()] || R.grants(store.data, at()) || Object.fromEntries(R.GRANTS.map(([k]) => [k, paid()[k] ? 'care' : '']));
    const get = (v, p) => p.split('.').reduce((o, k) => (o || {})[k], v), put = (v, p, x) => { const l = p.split('.'), k = l.pop(); l.reduce((o, i) => o[i], v)[k] = x; };
    const off = (p) => Math.round(Number(get(now(), p)) || 0) !== Math.round(Number(get(auto(), p)) || 0);

    const cell = (p, label, o) => { const v = Math.round(Number(get(now(), p)) || 0); return editing() ? `<td class="lr-i${off(p) ? ' off' : ''}"><input type="text" inputmode="numeric" autocomplete="off" data-lr="${p}" data-key="lr-${p}" aria-label="${label}" value="${fmt(v)}"${o && o.off ? ' disabled' : ''}></td>` : `<td class="r">${fmt(v)}</td>`; };
    function claimTable() {
      const c = R.calc(now());
      return `<div class="scroll"><table class="lr-t" data-nosort data-nonum><thead><tr><th scope="colgroup" colspan="2">① 장기요양급여비용 (②+③+④)</th><th scope="colgroup" colspan="2">② 공단부담금 중 비율에 넣는 금액</th><th scope="colgroup" colspan="2">③ 공단부담금 중 비율에서 빼는 금액</th><th scope="col">④ 본인부담금</th></tr><tr>${['비용', '가산', '비용', '가산', '비용', '가산', '비용'].map((x) => `<th scope="col">${x}</th>`).join('')}</tr></thead>
        <tbody><tr><td class="r" data-out="cost">${fmt(c.cost)}</td><td class="r" data-out="add">${fmt(c.add)}</td>${cell('claim.cost', '② 비용')}${cell('claim.add', '② 가산')}${cell('claim.xcost', '③ 비용')}${cell('claim.xadd', '③ 가산')}${cell('claim.self', '④ 본인부담금')}</tr></tbody></table></div>`;
    }
    function payTable() {
      const v = now(), ed = editing();
      return `<div class="scroll"><table class="lr-t" data-nosort data-nonum><thead><tr><th scope="col">종사자 구분</th><th scope="col">⑤ 실 배치인원</th><th scope="col">⑥ 임금 총액</th><th scope="col">⑦ 사회보험 기관부담금</th><th scope="col">⑧ 퇴직적립금</th><th scope="col">⑨ 겸직</th><th scope="col">⑩ 겸직 종사자 인건비</th><th scope="col">⑪ 겸직 종사자 기관유형</th><th scope="col">인건비 (⑥+⑦+⑧+⑩)</th></tr></thead>
        <tbody>${R.ROWS[st.kind].map(([k, l]) => { const r = v.rows[k], p = `rows.${k}`; return `<tr><th scope="row">${l}</th>${cell(`${p}.n`, `${l} 실 배치인원`)}${cell(`${p}.wage`, `${l} 임금 총액`)}${cell(`${p}.ins`, `${l} 사회보험 기관부담금`)}${cell(`${p}.ret`, `${l} 퇴직적립금`)}<td class="c">${ed ? `<input type="checkbox" data-lrd="${k}" aria-label="${l} 겸직"${r.dual ? ' checked' : ''}>` : r.dual ? '예' : '–'}</td>${cell(`${p}.dualPay`, `${l} 겸직 종사자 인건비`, { off: !r.dual })}<td class="c">${ed ? select([['', '고르기']].concat(R.ORGS.map((x) => [x, x])), r.dualOrg, { 'data-lro': k, 'aria-label': `${l} 겸직 종사자 기관유형`, ...(r.dual ? {} : { disabled: 'disabled' }) }) : esc(r.dual ? r.dualOrg || '–' : '–')}</td><td class="r"><b data-sum="${k}">${fmt(R.payOf(r))}</b></td></tr>`; }).join('')}</tbody>
        <tfoot><tr><th scope="row" colspan="8">⑫ 인건비 합계</th><td class="r"><b data-out="labor">${fmt(R.calc(v).labor)}</b></td></tr></tfoot></table></div>`;
    }
    const live = (kind) => { const k = key(kind), d = drafts[k]; return d ? { [at()]: d.v, src: 'edit' } : null; };
    const yearOf = (kind) => R.yearOf(store.data, at().slice(0, 4), kind, compute, ready, live(kind), LTC.kit.today().slice(0, 7));
    function rateTable() {
      const c = R.calc(now()), y = yearOf(st.kind), T = target(st.kind), lack = R.need(c.labor, c.base, T), box = (v) => K.cell(v === null ? 'none' : v < T ? 'todo' : 'done', pc(v));
      return `<table class="lr-t lr-r" data-nosort data-nonum><tbody><tr><th scope="row">⑬ 인건비 합계</th><td class="r">${won(c.labor)}</td><th scope="row">⑮ 월 인건비 지출비율</th><td class="c">${box(c.labor ? c.pct : null)}</td><th scope="row">그해 기준</th><td class="c"><b>${pc(T)}</b></td></tr>
        <tr><th scope="row">⑭ 급여비용 합계 (②+④)</th><td class="r">${won(c.base)}</td><th scope="row">⑯ ${at().slice(0, 4)}년 비율</th><td class="c">${box(y.pct)}</td><th scope="row">기준까지</th><td class="c">${!c.base || !c.labor ? '–' : lack ? `${won(lack)} 모자람` : '채움'}</td></tr></tbody></table>`;
    }
    function yearTable() {
      const Y = at().slice(0, 4), SRC = { saved: '저장', calc: '계산', edit: '쓰는 중' }, rows = R.KINDS.map(([k, l]) => [k, l, yearOf(k)]).filter(([k, , y]) => k === 'care' || y.months), more = LTC.payview.ratioRows(store.data, Y, compute, ready).filter((r) => !R.KINDS.some(([k]) => k === r.id));
      const td = (T, v, sub) => `<td>${v === null || v === undefined ? '–' : K.cell(v < T ? 'todo' : 'done', v.toFixed(1), sub)}</td>`;
      return `<div class="scroll bd-wrap"><table class="bd v2 lk pv12" data-sort-keep data-nosort data-nonum><thead><tr><th scope="col">급여</th><th scope="col">그해 기준</th>${Array.from({ length: 12 }, (_, i) => `<th scope="col">${i + 1}월</th>`).join('')}<th scope="col">한 해</th></tr></thead><tbody>${rows.map(([k, l, y]) => { const T = target(k, `${Y}-12`); return `<tr><th scope="row">${l}</th><td>${pc(T)}</td>${y.cells.map((c) => (c.pct === null ? K.click(`lrgo=${k}|${c.ym}`, '–') : K.click(`lrgo=${k}|${c.ym}`, K.cell(c.pct < T ? 'todo' : 'done', c.pct.toFixed(1), SRC[c.src]), c.ym === at() && k === st.kind ? 'on' : ''))).join('')}${td(T, y.pct)}</tr>`; }).join('')}${more.map((r) => `<tr><th scope="row">${esc(r.label)}</th><td>${pc(r.target)}</td>${r.cells.map((v) => td(r.target, v, v === null ? '' : '계산')).join('')}${td(r.target, r.pct)}</tr>`).join('')}</tbody></table></div>`;
    }
    const FROM = { claimed: '4-2에 올린 공단 자료', calc: '방문 실적으로 계산한 금액', '': '자료 없음' };
    function notes() {
      const a = auto(), v = now(), m = compute(at()), l = []; const pp = LTC.addPaidOf(m.month)[st.kind], c = R.calc(a), sent = pp && pp.count ? Math.round(pp.total + pp.amount) : 0;
      if (a.from === 'claimed' && sent && Math.abs(sent - c.cost - c.add) > 10) l.push([1, `청구명세서 합계는 ${won(sent)}, 공단 자료 합계는 ${won(c.cost + c.add)}입니다. 심사결정금액을 공단 화면과 견주어 보세요.`]);
      if (LTC.ui.unready(m)) l.push([1, '급여계약이 덜 된 달이라 인건비가 다 들어 있지 않습니다.']);
      if (st.kind === 'care') { const n = R.allowed(a.clients), have = Math.round(Number(v.rows.social.n) || 0); if (have > n) l.push([1, `사회복지사 등은 ${n}명까지 인정됩니다. 넘는 사람의 인건비는 빼고 넣으세요. (고시 제11조의2 제5항, 제58조 제4항)`]); l.push([0, `사회복지사 등: 사회복지사, 가산을 받는 간호(조무)사와 팀장급 요양보호사. 이달 ${n}명까지 인정`]); } else l.push([0, '방문목욕은 요양보호사 인건비만 넣습니다.']);
      l.push([0, '방문요양과 방문목욕을 함께 한 직원의 인건비는 일한 시간으로 나누었습니다.'], [0, '공단에 내는 일은 장기요양정보시스템에서 직접 합니다.']);
      return `<ul class="lr-n">${l.map(([w, t]) => `<li${w ? ' class="w"' : ''}>${esc(t)}</li>`).join('')}</ul>`;
    }
    function html() {
      const s = kept(), ed = editing(), a = auto(), g = grant(), P = paid();
      const sel = (k, l) => `<label class="lr-g"><span>${l}</span>${ed ? select([['', '반영 안 함']].concat(R.KINDS), g[k] || '', { 'data-lrg': k }) : `<b>${g[k] ? name(g[k]) : '반영 안 함'}</b>`}${P[k] ? `<small>${won(P[k])}</small>` : ''}</label>`;
      return `<div class="lr-top"><div class="au-seg" role="group" aria-label="급여유형">${R.KINDS.map(([k, l]) => `<button type="button" data-lrk="${k}" aria-pressed="${st.kind === k}">${l}</button>`).join('')}</div><span class="lr-s">${K.cell(drafts[key()] ? 'soon' : s ? 'done' : 'todo', drafts[key()] ? '저장하지 않음' : s ? `${s.at.slice(5, 10).replace('-', '.')} 저장` : '저장 전')}</span>${R.GRANTS.map(([k, l]) => sel(k, l)).join('')}
          <span class="lr-b">${ed ? `${s ? '<button type="button" class="btn danger" id="lr-del">지우기</button><button type="button" class="btn" id="lr-no">취소</button>' : ''}<button type="button" class="btn main" id="lr-save">저장</button>` : '<button type="button" class="btn main" id="lr-edit">수정</button>'}</span></div>
        <section class="lr-x"><h2>심사결정금액 <small>${FROM[a.from]}</small></h2>${claimTable()}</section>
        <section class="lr-x"><h2>인건비 지급내역 <small>${compute(at()).pays.some((p) => p.ledger) ? '파일로 올린 급여대장' : '6 직원 급여의 급여대장'}</small>${ed ? '<span class="lr-b"><button type="button" class="btn small" id="lr-zero">초기화</button><button type="button" class="btn small" id="lr-load">불러오기</button></span>' : ''}</h2>${payTable()}</section>
        <section class="lr-x"><h2>인건비 지급비율</h2><div id="lr-rate">${rateTable()}</div><div id="lr-year">${yearTable()}</div></section>${notes()}`;
    }
    function rates() { const a = document.getElementById('lr-rate'), b = document.getElementById('lr-year'); if (a) a.innerHTML = rateTable(); if (b) b.innerHTML = yearTable(); }
    const draw = () => { const b = document.getElementById('lr'); if (b) b.innerHTML = html(); };
    /* 숫자 하나를 고쳤을 때: 그 줄의 합계와 비율만 바꾼다 */
    let soon = 0; function sums() { const v = now(), c = R.calc(v), t = (q, x) => { const e = document.querySelector(`#lr ${q}`); if (e) e.textContent = x; }; t('[data-out="cost"]', fmt(c.cost)); t('[data-out="add"]', fmt(c.add)); t('[data-out="labor"]', fmt(c.labor)); Object.keys(v.rows).forEach((k) => t(`[data-sum="${k}"]`, fmt(R.payOf(v.rows[k])))); document.querySelector('#lr .lr-s').innerHTML = K.cell('soon', '저장하지 않음'); clearTimeout(soon); soon = setTimeout(rates, 120); }
    function view() { Object.keys(autos).forEach((k) => delete autos[k]); return `<div id="lr">${html()}</div>`; }

    app.addEventListener('input', (e) => { const el = e.target, p = el.dataset && el.dataset.lr; if (!p) return; const right = el.value.slice(el.selectionStart || 0).replace(/\D/g, '').length, d = el.value.replace(/\D/g, '').slice(0, 12); put(touch(), p, Number(d) || 0); el.value = d ? fmt(Number(d)) : ''; let i = el.value.length; for (let n = 0; i > 0 && n < right; i -= 1) if (/\d/.test(el.value[i - 1])) n += 1; el.setSelectionRange(i, i); el.closest('td').classList.toggle('off', off(p)); sums(); });
    app.addEventListener('focusin', (e) => { if (e.target.dataset && e.target.dataset.lr) e.target.select(); });
    app.addEventListener('focusout', (e) => { if (e.target.dataset && e.target.dataset.lr && !e.target.value) e.target.value = '0'; });
    app.addEventListener('change', (e) => { const d = e.target.dataset || {}; if (d.lrd) { const r = touch().rows[d.lrd]; r.dual = e.target.checked; if (!r.dual) { r.dualPay = 0; r.dualOrg = ''; } draw(); const c = document.querySelector(`#lr [data-lrd="${d.lrd}"]`); if (c) c.focus(); } else if (d.lro) { touch().rows[d.lro].dualOrg = e.target.value; sums(); } else if (d.lrg) { marks[at()] = Object.assign({}, grant(), { [d.lrg]: e.target.value }); touch(); sums(); } });
    window.addEventListener('beforeunload', (e) => { if (Object.keys(drafts).length) { e.preventDefault(); e.returnValue = ''; } });

    async function load() {
      const m = o.compute(at()), meta = file(at()), usual = compute(at()).pays.some((p) => p.ledger), fill = (pays) => { const v = touch(), r = R.rowsOf(pays, st.kind); Object.keys(r).forEach((k) => { v.rows[k] = Object.assign(r[k], { dual: v.rows[k].dual, dualPay: v.rows[k].dualPay, dualOrg: v.rows[k].dualOrg }); }); v.claim = R.copy(auto().claim); draw(); toast('불러왔습니다. 확인한 뒤 저장하세요.'); };
      const rows = meta && m.pays.some((p) => p.gross > 0 && !p.ledger) ? await LTC.arch.get('wage', at()) : null; if (!rows) { fill(m.pays); return; }
      const old = lay(at(), rows).pays, base = R.calc(now()).base, say = (pays) => { const t = Object.values(R.rowsOf(pays, st.kind)).reduce((a, r) => a + R.payOf(r), 0); return `${won(t)}${base ? ` (${(Math.round(t * 1000 / base) / 10).toFixed(1)}%)` : ''}`; };
      K.win('인건비 불러오기', `<p>이달 급여대장이 두 가지 있습니다. 가져올 것을 고르세요.</p>${K.radios('from', [['now', `이 프로그램에서 계산한 급여대장 ${say(m.pays)}`], ['old', `파일로 올린 급여대장 ${say(old)}`]], usual ? 'old' : 'now', '가져올 급여대장')}`, '<button type="submit" class="btn main">불러오기</button>', (form, f, dlg) => { form.addEventListener('submit', () => { const old1 = f('from').value === 'old'; dlg.close(); fill(old1 ? old : m.pays); }); });
    }
    function save() {
      const v = now(), bad = Object.keys(v.rows).find((k) => v.rows[k].dual && (!v.rows[k].dualOrg || !v.rows[k].dualPay)); if (bad) { toast('겸직에 체크한 줄은 ⑩ 겸직 종사자 인건비와 ⑪ 기관유형을 넣어 주세요.'); return; }
      const c = R.calc(v); if (!c.labor && !c.base) { toast('금액을 넣은 뒤 저장해 주세요.'); return; }
      R.keep(store.monthOf(at()), st.kind, v, grant(), LTC.kit.today()); const ok = store.save(); if (ok === false) return; delete drafts[key()]; delete marks[at()]; delete st.edit[key()]; draw(); toast(`${monthLabel(at())} ${name(st.kind)} 인건비 지출내역을 저장했습니다.`);
    }
    async function del() { if (!await LTC.ui.ask(`${monthLabel(at())} ${name(st.kind)} 인건비 지출내역을 지울까요? 급여대장과 공단 자료는 그대로 있고, 이 화면에는 다시 계산한 값이 나옵니다.`)) return; R.drop(store.monthOf(at()), st.kind); store.save(); delete drafts[key()]; delete st.edit[key()]; draw(); toast('지웠습니다.'); }
    K.clicks({ lrk: (k) => { st.kind = k; draw(); }, lrgo: (v) => { const [k, ym] = v.split('|'); st.kind = k; if (ym === at()) { draw(); return; } const b = document.getElementById('month-input'); b.value = ym; b.dispatchEvent(new Event('change', { bubbles: true })); } }, {
      'lr-save': save, 'lr-del': del, 'lr-load': load, 'lr-edit': () => { st.edit[key()] = true; draw(); }, 'lr-no': () => { delete drafts[key()]; delete marks[at()]; delete st.edit[key()]; draw(); },
      'lr-zero': () => { const v = touch(); v.rows = R.blank(st.kind).rows; draw(); } });
    return { view, st };
  };
})();
