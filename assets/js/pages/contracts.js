/* 급여계약: 템플릿을 만들고 여러 직원에게 한 번에 적용한다. 계약은 시작 달부터 다음 계약 전까지 쓰인다 */
(() => {
  const LTC = window.LTC, { store, num, fmt, SERVICES, TARGETS, contractKey, contractLabel } = LTC;
  const { app, $, bar, finder, esc, won, monthLabel, start, render, select, number, payText, payNote, toast, empty, notices, link } = LTC.ui;

  let picked = null;            // 적용할 템플릿
  let scope = 'did';            // did: 이달 그 방문을 한 직원, all: 재직 직원 모두
  let from = '';                // 적용 시작 달. 빈칸이면 처음부터
  let chosen = new Set();       // 고른 직원

  const templates = () => store.data.templates;
  const hasPay = (c) => num(c.payType === 'monthly' ? c.monthly : c.payType === 'visit' ? c.perVisit : c.hourly) > 0;
  const sameTerms = (a, b) => payText(a) === payText(b) && payNote(a) === payNote(b);
  const fromLabel = (c) => (c.from ? monthLabel(c.from) + '부터' : '처음부터');

  // 이달 직원마다 이 템플릿에 맞는 방문을 몇 번 했는지
  function visitCounts(m, t) {
    const out = {};
    if (contractKey(t) === 'base') return out;
    m.month.visits.filter((v) => v.service === t.target && (!t.code || v.code === t.code)).forEach((v) => {
      [v.staffId, v.service === 'bath' ? v.staffId2 : ''].filter(Boolean).forEach((id) => { out[id] = (out[id] || 0) + num(v.count); });
    });
    return out;
  }

  /* 적용할 직원 목록. 처음에는 그 방문을 했는데 계약이 없거나, 같은 템플릿인데 금액이 달라진 직원을 골라 둔다 */
  function candidates(m, t) {
    const counts = visitCounts(m, t);
    const month = from || m.ym;
    return store.data.staff.filter((s) => !s.leave || s.leave.slice(0, 7) >= month).map((s) => {
      const terms = LTC.termsAt(s, month), now = terms[contractKey(t)];
      const count = counts[s.id] || 0;
      const own = now && contractKey(now) === contractKey(t) ? now : null;
      const set = own && (contractKey(t) !== 'base' || hasPay(own));
      // 맞는 계약이 없어도 기본 계약에 금액이 있으면 지금은 그 금액으로 계산하고 있다
      return { s, count, now: own || (terms.base && hasPay(terms.base) ? terms.base : null), need: set ? own.templateId === t.id && !sameTerms(own, t) : count > 0 };
    }).sort((a, b) => b.count - a.count || a.s.name.localeCompare(b.s.name, 'ko'));
  }

  function choose(t) {
    picked = t ? t.id : null;
    if (!t) return;
    const m = LTC.ui.month();
    // 지금까지 급여가 없던 직원이면 처음부터, 쓰던 금액이 있으면 지난달 급여가 바뀌지 않게 보고 있는 달부터
    from = m.ym;
    const list = candidates(m, t);
    if (!list.some((x) => x.need && x.now)) from = '';
    scope = list.some((x) => x.count) ? 'did' : 'all';
    chosen = new Set(list.filter((x) => x.need).map((x) => x.s.id));
  }

  /* ---------- 화면 ---------- */

  function templateTable(m) {
    const using = {};
    m.ctx.staff.forEach((s) => Object.values(LTC.termsAt(s, m.ym)).forEach((c) => { if (c.templateId) using[c.templateId] = (using[c.templateId] || 0) + 1; }));
    // 이달 방문을 했는데 맞는 계약이 없는 직원
    const covers = (t, c) => contractKey(t) === 'base' || contractKey(t) === contractKey(c) || (t.target === c.target && !t.code);
    const need = (t) => m.pays.filter((p) => p.without.some((c) => covers(t, c))).length;
    const lost = {};
    m.pays.forEach((p) => p.without.filter((c) => !templates().some((t) => covers(t, c))).forEach((c) => { const k = contractKey(c); (lost[k] = lost[k] || { c, n: 0 }).n += 1; }));
    return `<div class="scroll"><table>
      <thead><tr><th scope="col" style="min-width:190px">템플릿</th><th scope="col" class="r">금액</th><th scope="col" class="r">쓰는<br>직원</th><th scope="col" class="r">계약이<br>없는 직원</th><th scope="col"><span class="sr">적용과 고치기</span></th></tr></thead>
      <tbody>${templates().map((t) => `<tr${t.id === picked ? ' class="pick"' : ''}><th scope="row">${esc(t.name)}<span class="sub">${esc([t.name.includes(contractLabel(t)) ? '' : contractLabel(t), t.name.includes('공제') ? payNote(t).split(',')[0] : payNote(t)].filter(Boolean).join(', '))}</span></th>
        <td class="r nw${hasPay(t) ? '' : ' neg'}">${payText(t)}</td><td class="r">${using[t.id] || 0}명</td><td class="r strong">${need(t) ? `<span class="neg">${need(t)}명</span>` : '–'}</td>
        <td class="r nw"><button type="button" class="btn small" data-apply="${t.id}"${t.id === picked ? ' aria-pressed="true"' : ''}>직원에게 적용</button> <button type="button" class="link" data-template="${t.id}">고치기<span class="sr"> ${esc(t.name)}</span></button></td></tr>`).join('')}</tbody></table></div>
      ${Object.keys(lost).length ? `<h3>템플릿이 없는 방문</h3><p class="hint">${Number(m.ym.slice(5))}월에 이 방문을 한 직원은 아직 급여가 빠져 있습니다.</p>
      <ul class="lost">${Object.entries(lost).sort((a, b) => b[1].n - a[1].n).map(([k, x]) => `<li><span><strong>${contractLabel(x.c)}</strong> ${x.n}명</span><button type="button" class="btn small" data-template="" data-for="${k}">템플릿 만들기</button></li>`).join('')}</ul>` : ''}`;
  }

  function applyPanel(m) {
    const t = templates().find((x) => x.id === picked);
    if (!t) return '<section class="panel"><h2>여러 명에게 한 번에 적용</h2><p>왼쪽 목록에서 템플릿의 ‘직원에게 적용’을 누르면 여기에 직원이 나옵니다.</p></section>';
    if (!hasPay(t)) {
      return `<section class="panel"><h2>${esc(t.name)}</h2><p>금액이 비어 있어 적용할 수 없습니다. 먼저 금액을 넣으세요.</p><button type="button" class="btn main" data-template="${t.id}">금액 넣기</button></section>`;
    }
    const all = candidates(m, t);
    const did = all.filter((x) => x.count);
    const list = scope === 'did' ? did : all;
    const n = list.filter((x) => chosen.has(x.s.id)).length;
    const where = contractLabel(t);
    return `<section class="panel" data-list><h2>${esc(t.name)}</h2>
      <p class="strong">${payText(t)}<span class="sub">${esc(payNote(t))}</span></p>
      <label class="f">언제부터 쓰나요${select([['', '처음부터 (지난달 실적에도 씀)'], ['month', '몇 월부터']], from ? 'month' : '', { 'data-set': 'when', 'data-key': 'apply-when' })}
      ${from ? `<input type="month" data-set="from" data-key="apply-from" aria-label="적용 시작 달" value="${esc(from)}">` : ''}<span class="hint">마감한 달은 바뀌지 않습니다.</span></label>
      ${contractKey(t) === 'base' ? '' : `<label class="f">보여 줄 직원${select([['did', `${Number(m.ym.slice(5))}월에 ${where} 방문을 한 직원 (${did.length}명)`], ['all', `재직 중인 직원 모두 (${all.length}명)`]], scope, { 'data-set': 'scope', 'data-key': 'apply-scope' })}</label>`}
      ${list.length ? `${list.length > 8 ? finder('apply') : ''}
      <label class="k"><input type="checkbox" data-all${n === list.length ? ' checked' : ''}><span class="strong">모두 고르기</span></label>
      <ul class="people" tabindex="0" aria-label="적용할 직원">${list.map((x) => `<li data-name="${esc(x.s.name)}"><label class="k"><input type="checkbox" data-pick="${x.s.id}"${chosen.has(x.s.id) ? ' checked' : ''}><span>${esc(x.s.name)}<span class="hint">${[x.count ? `${x.count}회` : '', x.now ? `지금 ${contractKey(x.now) === contractKey(t) ? '' : '기본 계약 '}${payText(x.now)}${x.now.copayDeduct ? ', 급여공제' : ''}` : '계약 없음'].filter(Boolean).join(', ')}</span></span></label></li>`).join('')}</ul>
      <button type="button" class="btn main full" id="apply"${n ? '' : ' disabled'}>${n}명에게 적용</button>` : `<p>${Number(m.ym.slice(5))}월에 ${where} 방문을 한 직원이 없습니다.</p>`}
      ${t.copayDeduct ? '<p class="hint">본인부담금을 급여에서 빼려면 직원의 서면 동의를 받아 두세요.</p>' : ''}</section>`;
  }

  function staffTable(m) {
    const list = m.ctx.staff.filter((s) => !s.leave || s.leave.slice(0, 7) >= m.ym).slice().sort((a, b) => a.name.localeCompare(b.name, 'ko'));
    if (!list.length) return empty('등록한 직원이 없습니다.', `<a class="btn main" href="${link('staff')}">직원 등록하기</a>`);
    return `<div class="scroll"><table>
      <thead><tr><th scope="col">직원</th><th scope="col">${Number(m.ym.slice(5))}월에 쓰는 계약</th><th scope="col">앞으로 바뀔 계약</th><th scope="col"><span class="sr">고치기</span></th></tr></thead>
      <tbody>${list.map((s) => {
        const now = Object.values(LTC.termsAt(s, m.ym)).filter((c) => contractKey(c) !== 'base' || hasPay(c));
        const later = LTC.contractsOf(s).filter((c) => c.from && c.from > m.ym);
        const text = (c) => `<span class="line">${contractLabel(c)} <strong>${payText(c)}</strong> <span class="hint">${esc(payNote(c))}</span></span>`;
        return `<tr data-name="${esc(s.name)}"><th scope="row" class="nw">${esc(s.name)}</th><td>${now.map(text).join('') || '<span class="neg">계약 없음</span>'}</td>
          <td>${later.map((c) => `<span class="line">${monthLabel(c.from)} ${contractLabel(c)} <strong>${payText(c)}</strong></span>`).join('') || '–'}</td>
          <td class="r"><button type="button" class="link" data-staff="${s.id}">계약 고치기<span class="sr"> ${esc(s.name)}</span></button></td></tr>`;
      }).join('')}</tbody></table></div>`;
  }

  start(() => {
    const m = LTC.ui.month();
    app.innerHTML = `
      ${bar('급여계약', '<button type="button" class="btn main" data-template="">템플릿 추가</button>')}${notices(m)}
      <p class="lead">템플릿에 금액을 정해 두고 여러 직원에게 한 번에 적용합니다. 시급이 바뀌면 새 시작 달로 다시 적용하세요. 지난달 급여는 그대로 남습니다.</p>
      <div class="split wide-left"><section><h2>급여계약 템플릿</h2>
        ${templates().length ? templateTable(m) : empty('템플릿이 없습니다.', '<button type="button" class="btn" id="defaults">기본 템플릿 7개 다시 넣기</button>')}</section>
      ${applyPanel(m)}</div>
      <section data-list><div class="head"><h2>직원별 계약</h2>${m.ctx.staff.length > 8 ? finder('contracts') : ''}</div>${staffTable(m)}</section>
      <dialog id="dlg" aria-labelledby="dlg-title"></dialog>`;
  });

  /* ---------- 계약 입력칸: 템플릿과 직원 계약이 같이 쓴다 ---------- */

  const codesOf = (target) => [['', '제공시간과 상관없이']].concat(target === 'base' || target === 'bath' ? [] : SERVICES[target].codes.map((c) => [c.id, c.label]));
  const typesOf = (target) => (target === 'base' ? [['hourly', '시급'], ['monthly', '월급']] : [['visit', '1회 금액'], ['hourly', '시급']]);

  function fields(c) {
    const base = contractKey(c) === 'base';
    const n = (name, label, hint) => `<label class="f">${label}${number(c[name], { name })}${hint ? `<span class="hint">${hint}</span>` : ''}</label>`;
    return `<div class="grid">
      <label class="f">어떤 근무에 쓰나요${select([['base', '모든 근무 (기본 계약)'], ['family', '가족요양'], ['care', '일반요양 (방문요양)'], ['bath', '방문목욕'], ['nurse', '방문간호']], c.target, { name: 'target' })}</label>
      ${codesOf(c.target).length > 1 ? `<label class="f">1회 제공시간${select(codesOf(c.target), c.code, { name: 'code' })}</label>` : ''}
      <label class="f">금액 방식${select(typesOf(c.target), c.payType, { name: 'payType' })}</label>
      <label class="f">금액(원)${number(c.payType === 'monthly' ? c.monthly : c.payType === 'visit' ? c.perVisit : c.hourly, { name: 'amount' })}<span class="hint" id="check" aria-live="polite"></span></label>
      ${base ? `${n('weekly', '주 소정근로시간', '비우면 시급제는 실제 근무시간, 월급제는 40시간')}${n('meal', '식대(월, 원)', '20만 원까지 비과세')}${n('car', '자가운전보조금(월, 원)', '20만 원까지 비과세')}` : ''}
    </div>
    ${c.payType === 'monthly' ? '' : `<label class="k"><input type="checkbox" name="juhyuIncluded"${c.juhyuIncluded ? ' checked' : ''}><span>금액에 주휴수당이 들어 있음<span class="hint">주 15시간 이상 일한 달에는 명세서에 기본급과 주휴수당을 나눠 적습니다.</span></span></label>`}
    ${c.target === 'family' ? `<label class="k"><input type="checkbox" name="copayDeduct"${c.copayDeduct ? ' checked' : ''}><span>수급자 본인부담금을 급여에서 공제<span class="hint">이 직원이 한 가족요양의 본인부담금을 세금과 보험료를 뗀 급여에서 뺍니다. 직원의 서면 동의를 받아 두세요.</span></span></label>` : ''}`;
  }

  // 화면에 적힌 값으로 계약을 만든다
  function read(form, c) {
    const el = (name) => form.elements.namedItem(name);
    const next = Object.assign({}, c, { target: el('target').value });
    const types = typesOf(next.target).map(([id]) => id);
    next.payType = types.includes(el('payType').value) ? el('payType').value : types[0];
    next.code = el('code') && codesOf(next.target).some(([id]) => id === el('code').value) ? el('code').value : '';
    const amount = Math.max(0, num(el('amount').value));
    next.hourly = next.payType === 'hourly' ? amount : 0;
    next.perVisit = next.payType === 'visit' ? amount : 0;
    next.monthly = next.payType === 'monthly' ? amount : 0;
    if (el('juhyuIncluded')) next.juhyuIncluded = el('juhyuIncluded').checked;
    next.copayDeduct = next.target === 'family' && !!(el('copayDeduct') && el('copayDeduct').checked);
    ['weekly', 'meal', 'car'].forEach((k) => { if (el(k)) next[k] = Math.max(0, num(el(k).value)); });
    if (el('name')) next.name = el('name').value.trim();
    if (el('from')) next.from = el('from').value;
    return next;
  }

  // 최저임금과 비교한 시간당 금액
  function check(c) {
    const r = LTC.ratesFor(c.from || LTC.ui.ym, store.data.rateOverrides);
    if (!hasPay(c)) return [`${r.year}년 최저임금 ${won(r.minWage)}${c.payType === 'monthly' ? '' : `, 주휴 포함이면 ${won(Math.ceil(r.minWage * 1.2))}`}`, false];
    const code = c.target === 'base' ? null : SERVICES[c.target].codes.find((x) => x.id === c.code) || (c.target === 'bath' ? { hours: 1 } : null);
    if (c.payType === 'visit' && !code) return ['제공시간마다 시간당 금액이 달라집니다.', false];
    const hourly = c.payType === 'monthly' ? c.monthly / LTC.monthlyPaidHours(num(c.weekly) || 40) : (c.payType === 'visit' ? c.perVisit / code.hours : c.hourly) / (c.juhyuIncluded ? 1.2 : 1);
    const low = hourly < r.minWage - 0.005;
    return [`${c.payType !== 'monthly' && c.juhyuIncluded ? '주휴를 빼면 ' : ''}시간당 ${fmt(Math.floor(hourly))}원, ${r.year}년 최저임금 ${won(r.minWage)}${low ? '보다 낮음' : ' 이상'}`, low];
  }

  // 대상이나 금액 방식을 바꾸면 칸을 다시 그린다
  function wire(form, current) {
    const box = $('#terms', form);
    const draw = () => { box.innerHTML = fields(current.c); note(); };
    const note = () => { const [text, low] = check(current.c); const el = $('#check', form); el.textContent = text; el.classList.toggle('neg', low); };
    draw();
    form.addEventListener('input', () => { current.c = read(form, current.c); note(); });
    form.addEventListener('change', (e) => {
      current.c = read(form, current.c);
      if (!['target', 'payType'].includes(e.target.name)) return;
      draw();
      form.elements.namedItem(e.target.name).focus();
    });
  }

  const blank = () => ({ target: 'family', code: '60', payType: 'visit', hourly: 0, perVisit: 0, monthly: 0, juhyuIncluded: true, copayDeduct: false, name: '' });

  function openTemplate(id, kind) {
    const t = templates().find((x) => x.id === id);
    const [target, code] = (kind || '').split('-');
    const current = { c: Object.assign(blank(), t || (kind && { target, code, payType: target === 'care' ? 'hourly' : 'visit' })) };
    const dlg = $('#dlg');
    dlg.innerHTML = `<form method="dialog" novalidate><div class="body"><h2 id="dlg-title">${t ? '템플릿 고치기' : '템플릿 추가'}</h2>
      <label class="f" style="max-width:420px;margin-bottom:16px">템플릿 이름<input type="text" name="name" value="${esc(current.c.name)}"><span class="hint">비우면 ‘가족요양 60분’처럼 자동으로 붙입니다.</span></label>
      <div id="terms"></div>${t ? '<p class="hint" style="margin-top:16px">이미 적용한 계약의 금액은 바뀌지 않습니다. 저장한 뒤 ‘직원에게 적용’을 누르면 이 템플릿을 쓰던 직원이 골라져 있습니다.</p>' : ''}</div>
      <div class="foot">${t ? '<button type="button" class="btn danger" id="remove">템플릿 삭제</button>' : ''}<button type="button" class="btn" id="cancel">취소</button><button type="submit" class="btn main">저장</button></div></form>`;
    const form = $('form', dlg);
    wire(form, current);
    $('#cancel', form).addEventListener('click', () => dlg.close());
    if (t) {
      $('#remove', form).addEventListener('click', () => {
        if (!confirm(`‘${t.name}’ 템플릿을 삭제할까요? 이미 적용한 계약은 그대로 남습니다.`)) return;
        store.data.templates = templates().filter((x) => x.id !== t.id);
        if (picked === t.id) picked = null;
        store.save(); dlg.close(); render(); toast('템플릿을 삭제했습니다.');
      });
    }
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const next = read(form, current.c);
      next.id = t ? t.id : store.id();
      if (!next.name) next.name = contractLabel(next) + (next.target === 'family' ? ` (본인부담금 ${next.copayDeduct ? '급여공제' : '미공제'})` : '');
      if (t) Object.assign(t, next); else templates().push(next);
      if (picked === next.id) choose(next);
      store.save(); dlg.close(); render(); toast('템플릿을 저장했습니다.');
    });
    dlg.showModal();
  }

  /* ---------- 직원 한 명의 계약 ---------- */

  function openStaff(id) {
    const dlg = $('#dlg');
    const staff = () => store.data.staff.find((x) => x.id === id);
    const put = (next) => { store.data.staff = store.data.staff.map((x) => (x.id === id ? next : x)); store.save(); };
    if (!staff()) { toast('삭제된 직원이라 고칠 수 없습니다.'); return; }

    function list() {
      const s = staff();
      const now = Object.values(LTC.termsAt(s, LTC.ui.ym));
      const rows = LTC.contractsOf(s).filter((c) => contractKey(c) !== 'base' || hasPay(c) || num(c.meal) || num(c.car) || (c.fixed || []).length)
        .sort((a, b) => contractKey(a).localeCompare(contractKey(b)) || (b.from || '').localeCompare(a.from || ''));
      const state = (c) => (now.includes(c) ? '<strong>지금 쓰는 계약</strong>' : c.from && c.from > LTC.ui.ym ? '앞으로 쓸 계약' : '지난 계약');
      dlg.innerHTML = `<div class="sheet"><div class="body"><h2 id="dlg-title">${esc(s.name)} 급여계약</h2>
        ${rows.length ? `<div class="scroll"><table><thead><tr><th scope="col">근무</th><th scope="col" class="r">금액</th><th scope="col">시작</th><th scope="col">${monthLabel(LTC.ui.ym)} 기준</th><th scope="col"><span class="sr">고치기와 지우기</span></th></tr></thead>
        <tbody>${rows.map((c) => `<tr><th scope="row">${contractLabel(c)}<span class="sub">${esc(payNote(c))}</span></th><td class="r">${payText(c)}</td><td class="nw">${fromLabel(c)}</td><td class="nw">${state(c)}</td>
          <td class="r nw"><button type="button" class="link" data-c-edit="${c.id}">고치기</button> <button type="button" class="link del" data-c-del="${c.id}">지우기</button></td></tr>`).join('')}</tbody></table></div>` : '<p>아직 계약이 없습니다. 템플릿을 고르거나 직접 추가하세요.</p>'}
        <p class="hint" style="margin-top:14px">금액이 바뀌면 고치지 말고 새 시작 달로 추가하세요. 고치면 그 계약을 쓴 지난달 급여도 함께 바뀝니다(마감한 달 제외).</p></div>
        <div class="foot"><div class="left">${select([['', '템플릿으로 추가']].concat(templates().map((t) => [t.id, `${t.name}, ${payText(t)}`])), '', { id: 'c-template', 'aria-label': '템플릿으로 추가' })}</div>
        <button type="button" class="btn" data-c-edit="">직접 추가</button><button type="button" class="btn main" id="cancel">닫기</button></div></div>`;
    }

    function edit(c, isNew) {
      const current = { c: Object.assign(blank(), c) };
      dlg.innerHTML = `<form method="dialog" novalidate><div class="body"><h2 id="dlg-title">${esc(staff().name)} 계약 ${isNew ? '추가' : '고치기'}</h2>
        <label class="f" style="max-width:240px;margin-bottom:16px">적용 시작 달<input type="month" name="from" value="${esc(current.c.from || '')}"><span class="hint">비우면 처음부터 씁니다.</span></label>
        <div id="terms"></div></div>
        <div class="foot"><button type="button" class="btn" id="back">취소</button><button type="submit" class="btn main">저장</button></div></form>`;
      const form = $('form', dlg);
      wire(form, current);
      $('#back', form).addEventListener('click', list);
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const next = read(form, current.c);
        if (!hasPay(next)) { form.elements.namedItem('amount').focus(); toast('금액을 넣어 주세요.'); return; }
        put(LTC.withContract(staff(), next));
        list(); render2(); toast('계약을 저장했습니다.');
      });
    }

    // 창을 닫지 않고 뒤 화면만 다시 계산하면 창이 사라지므로, 닫을 때 한 번에 그린다
    let dirty = false;
    const render2 = () => { dirty = true; };
    dlg.onclose = () => { dlg.onclick = null; dlg.onchange = null; dlg.onclose = null; if (dirty) render(); };
    dlg.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.id === 'cancel') dlg.close();
      if (b.dataset.cEdit !== undefined) {
        const c = LTC.contractsOf(staff()).find((x) => x.id === b.dataset.cEdit);
        edit(c || Object.assign(blank(), { id: store.id(), from: LTC.ui.ym }), !c);
      }
      if (b.dataset.cDel) {
        const c = LTC.contractsOf(staff()).find((x) => x.id === b.dataset.cDel);
        if (!confirm(`${contractLabel(c)} ${payText(c)} 계약을 지울까요? 마감하지 않은 달은 이 계약 없이 다시 계산합니다.`)) return;
        const next = LTC.withContract(staff(), c);
        next.contracts = next.contracts.filter((x) => x.id !== c.id);
        put(next); list(); render2();
      }
    };
    dlg.onchange = (e) => {
      if (e.target.id !== 'c-template' || !e.target.value) return;
      edit(LTC.contractFrom(templates().find((t) => t.id === e.target.value), LTC.ui.ym, store.id()), true);
    };
    list();
    dlg.showModal();
  }

  /* ---------- 누르기 ---------- */

  function count() {
    const boxes = Array.from(app.querySelectorAll('[data-pick]'));
    const n = boxes.filter((x) => x.checked).length;
    const b = $('#apply');
    b.textContent = n + '명에게 적용'; b.disabled = !n;
    $('[data-all]', app).checked = n === boxes.length;
  }

  app.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.apply) {
      choose(templates().find((t) => t.id === b.dataset.apply)); render();
      setTimeout(() => { const p = $('.panel', app); if (p && p.getBoundingClientRect().top > window.innerHeight * 0.7) p.scrollIntoView({ block: 'start' }); }, 30);
    }
    if (b.dataset.template !== undefined) openTemplate(b.dataset.template, b.dataset.for);
    if (b.dataset.staff) openStaff(b.dataset.staff);
    if (b.id === 'defaults') { store.data.templates = LTC.defaultTemplates(); store.save(); render(); }
    if (b.id === 'apply') {
      const t = templates().find((x) => x.id === picked);
      const ids = new Set(Array.from(app.querySelectorAll('[data-pick]')).filter((x) => x.checked).map((x) => x.dataset.pick));
      store.data.staff = store.data.staff.map((s) => (ids.has(s.id) ? LTC.withContract(s, LTC.contractFrom(t, from, store.id())) : s));
      chosen = new Set();
      store.save(); render(); toast(`${ids.size}명에게 ${from ? monthLabel(from) + '부터' : '처음부터'} 적용했습니다.`);
    }
  });

  app.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.set === 'when') { from = t.value ? LTC.ui.ym : ''; render(); }
    if (t.dataset.set === 'from' && /^\d{4}-\d{2}$/.test(t.value)) { from = t.value; render(); }
    if (t.dataset.set === 'scope') { scope = t.value; render(); }
    if (t.dataset.pick) { if (t.checked) chosen.add(t.dataset.pick); else chosen.delete(t.dataset.pick); count(); }
    if (t.hasAttribute('data-all')) {
      app.querySelectorAll('[data-pick]').forEach((x) => {
        if (x.closest('li').hidden) return; // 이름 찾기로 숨긴 직원은 그대로 둔다
        x.checked = t.checked;
        if (t.checked) chosen.add(x.dataset.pick); else chosen.delete(x.dataset.pick);
      });
      count();
    }
  });
})();
