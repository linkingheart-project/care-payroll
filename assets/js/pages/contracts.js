/* 급여계약: 템플릿을 만들어 여러 직원에게 적용하고, 직원이 가는 수급자와 서비스마다 다른 계약을 정한다 */
(() => {
  const LTC = window.LTC, { store, num, fmt, contractKey, contractLabel } = LTC;
  const { app, $, bar, finder, esc, monthLabel, start, render, select, payText, payNote, contractName, periodText, toast, empty, notices, link } = LTC.ui;
  const { hasPay, blank, read, wire } = LTC.form;

  let term = null;              // 새로 넣을 계약의 기간. 해가 바뀌면 그해 회계연도로 다시 채운다
  let onlyOpen = false;         // 계약이 없는 직원만 보기

  const templates = () => store.data.templates;
  const monthNo = (ym) => `${Number(ym.slice(5))}월`;
  const plus = (o, k, n) => { o[k] = (o[k] || 0) + n; };
  function termNow() {
    const year = LTC.ui.ym.slice(0, 4);
    if (!term || term.year !== year) term = Object.assign({ year }, LTC.fiscalYear(LTC.ui.ym));
    return term;
  }
  const workersOf = (v) => [v.staffId, v.service === 'bath' ? v.staffId2 : ''].filter(Boolean);

  // 이 직원이 지금까지 간 수급자. 아직 없으면 모든 수급자에서 고른다
  function clientsOf(staffId, also) {
    const ids = new Set(also ? [also] : []);
    Object.values(store.data.months).forEach((m) => m.visits.forEach((v) => { if (workersOf(v).includes(staffId)) ids.add(v.clientId); }));
    return store.data.clients.filter((c) => !ids.size || ids.has(c.id)).map((c) => [c.id, c.name]).sort((a, b) => a[1].localeCompare(b[1], 'ko'));
  }

  /* 이달 직원이 한 서비스: { 직원: { 'care-180': { key, target, code, count, clients: { 수급자: 횟수 } } } } */
  function servicesBy(m) {
    const out = {};
    m.month.visits.forEach((v) => workersOf(v).forEach((id) => {
      const mine = out[id] = out[id] || {}, code = v.service === 'bath' ? '' : v.code;
      const key = contractKey({ target: v.service, code });
      const s = mine[key] = mine[key] || { key, target: v.service, code, count: 0, clients: {} };
      s.count += num(v.count);
      plus(s.clients, v.clientId, num(v.count));
    }));
    return out;
  }

  /* ---------- 템플릿 ---------- */

  const covers = (t, c) => contractKey(t) === 'base' || contractKey(t) === contractKey(c) || (t.target === c.target && !t.code);
  // 급여공제와 미공제처럼 같은 방문에 쓰는 다른 템플릿
  const twinOf = (t) => templates().find((x) => x.id !== t.id && contractKey(x) !== 'base' && contractKey(x) === contractKey(t));

  function templateTable(m) {
    const using = {};
    m.ctx.staff.forEach((s) => new Set(Object.values(LTC.termsAt(s, m.ym)).map((c) => c.templateId).filter(Boolean)).forEach((id) => plus(using, id, 1)));
    const need = (t) => m.pays.filter((p) => p.without.some((c) => covers(t, c))).length;
    const lost = {};
    m.pays.forEach((p) => p.without.filter((c) => !templates().some((t) => covers(t, c))).forEach((c) => { const k = contractKey(c); (lost[k] = lost[k] || { c, n: 0 }).n += 1; }));
    const waiting = templates().filter((t) => need(t));
    const note = (t) => [t.name.includes(contractLabel(t)) ? '' : contractLabel(t), t.name.includes('공제') ? payNote(t).split(', ').filter((x) => x !== '본인부담금 급여공제').join(', ') : payNote(t)].filter(Boolean).join(', ');
    return `<div class="tcards">${templates().map((t) => `<article class="tcard${need(t) ? ' need' : ''}"><div class="top"><span class="pill ${using[t.id] ? '' : 'gray'}">적용 ${using[t.id] || 0}명</span>${need(t) ? `<span class="pill err">계약 없는 직원 ${need(t)}명</span>` : ''}</div>
        <h3>${esc(t.name)}</h3><p class="pay${hasPay(t) ? '' : ' neg'}">${payText(t)}</p><p class="sub">${esc(note(t))}</p>
        <div class="acts"><button type="button" class="btn small" data-template="${t.id}">수정<span class="sr"> ${esc(t.name)}</span></button><button type="button" class="btn small main" data-apply="${t.id}">직원 적용<span class="sr"> ${esc(t.name)}</span></button></div></article>`).join('')}</div>
      <div class="scroll print-ledger"><table data-sort-keep>
      <thead><tr><th scope="col" style="min-width:190px">급여 틀</th><th scope="col" class="r">금액</th><th scope="col" class="r">쓰는<br>직원</th><th scope="col" class="r">계약이<br>없는 직원</th><th scope="col"><span class="sr">직원 고르기와 고치기</span></th></tr></thead>
      <tbody>${templates().map((t) => `<tr><th scope="row">${esc(t.name)}<span class="sub">${esc(note(t))}</span></th>
        <td class="r nw${hasPay(t) ? '' : ' neg'}">${payText(t)}</td><td class="r">${using[t.id] || 0}명</td><td class="r strong">${need(t) ? `<span class="neg">${need(t)}명</span>` : '–'}</td>
        <td class="r nw"><button type="button" class="btn small" data-apply="${t.id}" tabindex="-1">직원 고르기<span class="sr"> ${esc(t.name)}</span></button> <button type="button" class="link" data-template="${t.id}" tabindex="-1">고치기<span class="sr"> ${esc(t.name)}</span></button></td></tr>`).join('')}</tbody></table></div>
      ${waiting.length ? `<p class="hint">‘계약이 없는 직원’은 ${monthNo(m.ym)}에 그 서비스를 했는데 맞는 계약이 없어 급여가 빠진 직원입니다.${waiting.some((t) => twinOf(t)) ? ' 급여공제와 미공제에는 같은 직원이 함께 세어져 있으니 둘 중 하나만 고르세요.' : ''}</p>` : ''}
      ${Object.keys(lost).length ? `<h3>급여 틀이 없는 서비스</h3><p class="hint">${monthNo(m.ym)}에 이 서비스를 한 직원은 아직 급여가 빠져 있습니다.</p>
      <ul class="lost">${Object.entries(lost).sort((a, b) => b[1].n - a[1].n).map(([k, x]) => `<li><span><strong>${contractLabel(x.c)}</strong> ${x.n}명</span><button type="button" class="btn small" data-template="" data-for="${k}">급여 틀 만들기</button></li>`).join('')}</ul>` : ''}`;
  }

  /* ---------- 직원이 가는 수급자와 서비스마다 템플릿 고르기 ---------- */

  // 그 서비스에 쓸 수 있는 템플릿. 제공시간이 다르면 시급 템플릿만 쓸 수 있다
  const fits = (s) => templates().filter((t) => t.target === s.target && hasPay(t) && (!t.code || t.code === s.code || t.payType === 'hourly'))
    .sort((a, b) => (b.code === s.code) - (a.code === s.code));
  const matchOf = (list, c) => list.find((t) => t.id === c.templateId && LTC.sameTerms(t, c)) || list.find((t) => LTC.sameTerms(t, c));

  // own: 이 줄에 정한 계약, other: 정하지 않았을 때 쓰는 계약(없으면 급여가 빠진다)
  function picker(m, staff, s, clientId, own, other) {
    const list = fits(s), same = own && matchOf(list, own);
    const first = other || (list.length ? '급여 틀 고르기' : '금액을 넣은 급여 틀이 없음');
    const options = [['', first]].concat(own && !same ? [['own', `${payText(own)} (직접 정함)`]] : [], list.map((t) => [t.id, `${t.name}, ${payText(t)}`]));
    return select(options, same ? same.id : own ? 'own' : '', {
      class: own || other ? false : 'need', disabled: !!m.month.closed || (!list.length && !own),
      'aria-label': `${staff.name} ${clientId ? `${m.ctx.names[clientId] || ''} ` : ''}${contractLabel(s)} 급여계약`,
      'data-assign': staff.id, 'data-target': s.target, 'data-code': s.code, 'data-client': clientId || '', 'data-key': `pick-${staff.id}-${s.key}-${clientId || ''}`,
    });
  }

  const ORDER = ['family', 'care', 'bath', 'nurse'];

  /* 직원 한 명의 줄. 수급자가 한 명이면 한 줄, 여러 명이면 모두에게 쓸 줄과 수급자마다 한 줄
     open: 계약이 없어 급여가 빠진 줄, c: 그 줄에 쓰는 계약 */
  function staffLines(m, staff, mine) {
    const terms = LTC.termsAt(staff, m.ym), base = terms.base && hasPay(terms.base) ? terms.base : null;
    const services = Object.assign({}, mine);
    // 이달 방문이 없어도 계약이 있으면 보여 준다
    Object.values(terms).filter((c) => contractKey(c) !== 'base').forEach((c) => {
      const key = contractKey({ target: c.target, code: c.code });
      const s = services[key] = services[key] || { key, target: c.target, code: c.code || '', count: 0, clients: {} };
      if (c.clientId && !(c.clientId in s.clients)) services[key] = Object.assign({}, s, { clients: Object.assign({ [c.clientId]: 0 }, s.clients) });
    });
    const name = (id) => m.ctx.names[id] || '지운 수급자';
    const times = (n) => (n ? `${fmt(n)}회` : '이달 방문 없음');
    const out = [];
    Object.values(services).sort((a, b) => ORDER.indexOf(a.target) - ORDER.indexOf(b.target) || num(a.code) - num(b.code)).forEach((s) => {
      const resolved = LTC.contractFor(terms, s.target, s.code, '', m.ctx);
      const common = resolved && resolved.commonCare;
      const all = terms[s.key] || terms[s.target + '-'];
      const special = (id) => terms[`${s.key}@${id}`] || terms[`${s.target}-@${id}`];
      const unit = base && num(s.target === 'bath' ? base.bathPay : s.target === 'nurse' ? base.nursePay : 0);
      const byBase = common ? `일반요양 공통 시급 ${fmt(resolved.hourly)}원` : base ? `기본 계약 (${unit ? `1회 ${fmt(unit)}원` : base.payType === 'monthly' ? '월급에 포함' : payText(base)})` : '';
      const allName = all ? `${(matchOf(fits(s), all) || { name: '직접 정함' }).name}, ${payText(all)}` : '';
      const ids = Object.keys(s.clients).sort((a, b) => s.clients[b] - s.clients[a] || name(a).localeCompare(name(b), 'ko'));
      const open = !all && !base && !common && ids.some((id) => s.clients[id] && !special(id));
      const label = `<strong>${contractLabel(s)}</strong>`;
      if (ids.length !== 1) {
        out.push({ open, c: all, label: `${label} <span class="hint">${ids.length ? `수급자 ${ids.length}명 모두, ` : ''}${times(s.count)}</span>`,
          pick: picker(m, staff, s, '', all, ids.length && ids.every(special) ? '수급자마다 따로 정함' : byBase) });
      }
      ids.forEach((id) => {
        const own = special(id), many = ids.length > 1;
        out.push({ open, sub: many, c: own || (many ? null : all), label: `${many ? '' : label + ' '}${esc(name(id))} <span class="hint">${times(s.clients[id])}</span>`,
          pick: picker(m, staff, s, id, own, all ? (many ? `위와 같음, ${payText(all)}` : allName) : byBase) });
      });
    });
    if (base) out.push({ c: base, label: `<strong>기본 계약</strong> <span class="hint">${out.length ? '그 밖의 근무' : '모든 근무'}</span>`, pick: `${payText(base)} <span class="hint">${esc(payNote(base))}</span>` });
    if (!out.length) out.push({ label: `<span class="hint">${monthNo(m.ym)} 방문 없음</span>`, pick: '<span class="hint">계약 없음</span>' });
    return out;
  }

  function staffTable(m) {
    if (!m.ctx.staff.length) return empty('등록한 직원이 없습니다.', `<a class="btn main" href="${link('staff')}">직원 등록하기</a>`);
    const by = servicesBy(m);
    const list = m.ctx.staff.filter((s) => !s.leave || s.leave.slice(0, 7) >= m.ym).slice().sort((a, b) => a.name.localeCompare(b.name, 'ko'))
      .map((s) => ({ s, lines: staffLines(m, s, by[s.id] || {}) })).filter((x) => !onlyOpen || x.lines.some((l) => l.open));
    if (!list.length) return `<p>${monthNo(m.ym)}에 방문한 직원은 모두 계약이 있습니다.</p>`;
    const period = (c) => { const end = LTC.isEnded(c, m.ym); return `<span class="${end ? 'neg' : 'hint'}">${periodText(c)}${end ? ' 끝남' : ''}</span>`; };
    return `<div class="scroll"><table class="by-staff">
      <thead><tr><th scope="col">직원</th><th scope="col">${monthNo(m.ym)}에 한 서비스와 수급자</th><th scope="col">급여계약</th><th scope="col">계약 기간</th><th scope="col"><span class="sr">고치기</span></th></tr></thead>
      ${list.map(({ s, lines }) => {
        const later = LTC.contractsOf(s).filter((c) => c.from && c.from > m.ym);
        const rows = ` rowspan="${lines.length}"`;
        return `<tbody data-name="${esc(s.name)}">${lines.map((l, i) => `<tr${l.sub ? ' class="in"' : ''}>${i ? '' : `<th scope="rowgroup" class="nw"${rows}>${esc(s.name)}${later.length ? `<span class="sub">앞으로 쓸 계약 ${later.length}건</span>` : ''}</th>`}
          <td class="what">${l.label}</td><td class="pickcol">${l.pick}</td><td class="nw">${l.c ? period(l.c) : ''}</td>${i ? '' : `<td class="r"${rows}><button type="button" class="link" data-staff="${s.id}">계약 고치기<span class="sr"> ${esc(s.name)}</span></button></td>`}</tr>`).join('')}</tbody>`;
      }).join('')}</table></div>`;
  }

  // 기간이 끝났는데 이어 쓰고 있는 계약
  const endedOf = (s, ym) => (s.leave && s.leave.slice(0, 7) < ym ? [] : Object.values(LTC.termsAt(s, ym)).filter((c) => LTC.isEnded(c, ym) && hasPay(c)));

  /* 직원마다 한 줄: 근로계약, 급여 틀, 금액, 급여계약 */
  const K = LTC.kit, f = { q: '', view: 'list', todo: '', job: '', form: '' }, { box, find, hit, line } = K.filters(f);
  let viewBox = '';
  const VIEWS = [['list', '직원별'], ['pick', '수급자마다 정하기'], ['tpl', '급여 틀']];
  function dealOf(s, ym) {
    const y = ym.slice(0, 4), o = store.data.org, done = Object.keys(o.laborSigned || {}).filter((k) => o.laborSigned[k][s.id]).sort().pop(), sent = ((o.laborSent || {})[y] || {})[s.id];
    return done ? K.cell('done', String(o.laborSigned[done][s.id].at || '').slice(0, 10).replace(/-/g, '.') || `${done}년`, '서명') : sent ? K.cell('todo', '서명 기다림') : K.cell('todo', '쓰기');
  }
  // 급여계약 목록에만 표시한다. 같은 시간이라도 수급자별 계약이 적용된 방문은 빼고 센다.
  function missingPayText(p, visits, ctx) {
    const labels = (p.without || []).map(c => {
      const count = visits.reduce((n, v) => {
        if (v.service !== c.target || (c.code && String(v.code) !== String(c.code)) ||
            !workersOf(v).includes(p.staff.id) || (v.hours != null && !num(v.hours))) return n;
        const term = LTC.contractFor(p.terms, v.service, v.code, v.clientId, ctx);
        return term && contractKey(term) !== 'base' ? n : n + num(v.count);
      }, 0);
      const name = c.target === 'care' && c.code ? `${c.code}분` : contractLabel(c);
      return `${name} 급여계약 미등록${count ? ` ${fmt(count)}회` : ''}`;
    });
    for (const part of p.services || []) {
      if (part.hours && !part.amount && part.count) labels.push(`${part.label} 계약 금액 없음 ${fmt(part.count)}회`);
    }
    return labels.length ? labels : ['근무시간에 적용할 급여 금액 없음'];
  }
  function listView(m) {
    const all = m.ctx.staff.filter((s) => (!s.leave || s.leave.slice(0, 7) >= m.ym)).map((s) => {
      const terms = Object.values(LTC.termsAt(s, m.ym)).filter(hasPay), p = m.pays.find((x) => x.staff.id === s.id), names = Array.from(new Set(terms.map((c) => (templates().find((t) => t.id === c.templateId) || { name: contractLabel(c) }).name))), pays = Array.from(new Set(terms.map(payText))), end = terms.some((c) => LTC.isEnded(c, m.ym));
      return { s, terms, names, pays, end, open: p && p.noPay ? missingPayText(p, m.month.visits, m.ctx) : null, job: LTC.payview.jobOf(s).label, form: !terms.length ? '–' : terms.some((c) => c.payType === 'monthly') ? '월급' : terms.every((c) => c.payType === 'visit') ? '1회 금액' : '시급', from: terms.map((c) => c.from || '').sort().pop() };
    }).sort((a, b) => a.s.name.localeCompare(b.s.name, 'ko'));
    if (!all.length) return empty('등록한 직원이 없습니다.', `<a class="btn main" href="${link('staff')}">직원 등록하기</a>`);
    const todo = (x) => x.open || x.end || !x.terms.length, rows = all.filter((x) => hit(x.s.name) && (!f.job || x.job === f.job) && (!f.form || x.form === f.form) && (!f.todo || (f.todo === 'yes') === todo(x))), many = (l) => (l.length ? `${esc(l[0])}${l.length > 1 ? `<small class="mut"> 외 ${l.length - 1}</small>` : ''}` : '–');
    return `${line(`${find('직원')}${viewBox}${box('todo', '할 일', [['', '전체'], ['yes', '있음'], ['no', '없음']])}${box('job', '직종', [['', '전체']].concat(Array.from(new Set(all.map((x) => x.job))).map((j) => [j, j])))}${box('form', '급여 형태', [['', '전체'], ['시급', '시급'], ['1회 금액', '1회 금액'], ['월급', '월급']])}`, `${rows.length}명`)}
      ${K.table(['직원', '직종', '근로계약', '급여 형태', '급여 틀', '시급·기본급', '급여계약'], rows.map((x) => `<tr><th scope="row">${K.staffLink(x.s.id, x.s.name)}</th><td>${esc(x.job)}</td>${K.click('go=labor', dealOf(x.s, m.ym))}<td>${x.form}</td><td title="${esc(x.names.join(', '))}">${many(x.names)}</td><td title="${esc(x.pays.join(', '))}">${many(x.pays)}</td>
        ${K.click(`deal=${x.s.id}`, x.open ? x.open.map(text => K.cell('soon', text)).join('<br>') : !x.terms.length ? K.cell('todo', '쓰기') : x.end ? K.cell('soon', '기간 끝남') : K.cell('done', x.from ? `${x.from.replace('-', '.')}부터` : '있음', x.terms.length > 1 ? `${x.terms.length}건` : ''))}</tr>`), { hint: '급여계약 칸을 누르면 그 직원의 계약을 쓰고 고치는 창이 열립니다. 여러 명에게 한꺼번에 넣으려면 보기에서 ‘급여 틀’을 고르세요.' })}`;
  }

  /* 옮겨 온 급여대장이 있는 지난 해: 그때 급여대장으로 정리한 계약을 보여 준다 */
  const DL = LTC.dealsUI({ f, line, find, box, hit }), Y = LTC.dealsYear;
  function pastView(y) {
    const st = LTC.dealsReady(); if (st === 'wait' || st === 'bad') return Y.note(st); const all = Y(y), jobIn = (x) => LTC.payview.jobOf(x.s).label, one = (l, g) => l.map((v) => `<span class="pd-l">${g(v)}</span>`).join(''), dot = (d) => d.slice(2).replace(/-/g, '.');
    if (!all.length) return empty(`${y}년 급여대장이 없습니다.`, `<a class="btn main" href="${link('upload')}">급여대장 파일 올리기</a>`);
    const formOf = (x) => (x.ds.some((d) => d.unit === 'month') ? '월급' : '시급'), rows = all.filter((x) => hit(x.s.name) && (!f.job || jobIn(x) === f.job) && (!f.form || formOf(x) === f.form) && (!f.todo || (f.todo === 'yes') === !!x.cs.length));
    return `<p class="notice">${y}년은 옮겨 온 급여대장을 바탕으로 정리한 계약입니다(서명본 아님).</p>${line(`${find('직원')}${box('todo', '확인할 달', [['', '전체'], ['yes', '있음'], ['no', '없음']])}${box('job', '직종', [['', '전체']].concat(Array.from(new Set(all.map(jobIn))).map((j) => [j, j])))}${box('form', '급여 형태', [['', '전체'], ['시급', '시급'], ['월급', '월급']])}`, `${rows.length}명`)}
      ${K.table(['직원', '직종', '근무', '계약 기간', '급여 형태', '시급·기본급', '급여계약'], rows.map((x) => `<tr><th scope="row">${K.staffLink(x.s.id, x.s.name, 'pay')}</th><td>${esc(jobIn(x))}</td><td>${one(x.ds, (d) => esc(Y.nameOf(d))) || '–'}</td><td>${one(x.ds, (d) => `${dot(d.from)} ~ ${dot(d.to)}`) || '–'}</td><td>${one(x.ds, (d) => (d.unit === 'month' ? '월급' : '시급')) || '–'}</td><td>${one(x.ds, (d) => `<b>${LTC.ui.won(d.rate)}</b>`) || '–'}</td>
        <td class="pd-act">${x.ds.map((d) => `<button type="button" class="pd-b" data-pdeal="${x.s.id}|${d.id}">${d.ok ? K.cell('done', d.hand ? '고침' : '확인함') : K.cell('done', '계약 보기')}</button>`).join('')}${x.cs.map((c) => `<button type="button" class="pd-b" data-pdeal="${x.s.id}||${c.ym}|${c.svc}">${K.cell('todo', `${Number(c.ym.slice(5))}월 확인`)}</button>`).join('')}</td></tr>`), { cls: 'pd-t', hint: '급여계약 칸을 누르면 달마다의 근거를 보고 기간과 금액을 고칩니다. 확인할 달은 받은 금액이 앞뒤 달의 계약과 맞지 않는 달입니다.' })}`;
  }
  start(() => {
    const y = LTC.ui.ym.slice(0, 4);
    if (y <= Y.UNTIL && LTC.dealsReady() !== 'none') { app.innerHTML = `${bar('급여계약', '')}${pastView(y)}<dialog id="dlg" aria-labelledby="dlg-title"></dialog>`; return; }
    const m = LTC.ui.month(), t = termNow(); viewBox = box('view', '보기', VIEWS);
    const ended = m.month.closed ? 0 : store.data.staff.filter((s) => endedOf(s, m.ym).length).length;
    app.innerHTML = `
      ${bar('급여계약', '<button type="button" class="btn" id="reset">급여계약 초기화</button><button type="button" class="btn main" data-template="">급여 틀 추가</button>')}${notices(m)}
      ${ended ? `<div class="notice"><p>계약 기간이 끝난 직원이 ${ended}명 있습니다. 새로 계약할 때까지 같은 조건으로 계산합니다.</p><div class="actions"><button type="button" class="btn small" id="renew">같은 조건으로 ${periodText(LTC.fiscalYear(m.ym))} 계약하기</button></div></div>` : ''}
      ${f.view === 'list' ? listView(m) : f.view === 'tpl' ? `${line(viewBox, `${templates().length}가지`)}<p class="hint">급여 틀에 금액을 정해 두고 ‘직원 적용’을 누르면 여러 직원에게 한 번에 넣습니다.</p>
        ${templates().length ? templateTable(m) : empty('급여 틀이 없습니다.', '<button type="button" class="btn" id="defaults">기본 급여 틀 8개 다시 넣기</button>')}`
        : `<section data-list>${line(`${viewBox}<label class="k"><input type="checkbox" id="only-open"${onlyOpen ? ' checked' : ''}><span>계약이 없는 직원만</span></label>${m.ctx.staff.length > 8 ? finder('contracts') : ''}`, '')}
        <div class="period"><label>계약 기간 <input type="month" data-term="from" data-key="term-from" aria-label="계약 시작" value="${esc(t.from)}"></label><span>~</span><input type="month" data-term="to" data-key="term-to" aria-label="계약 끝" value="${esc(t.to)}">
          <p class="hint">아래에서 급여 틀을 고르면 이 기간의 계약으로 바로 저장합니다. 처음에는 회계연도(1월~12월)로 채웁니다. 기간에 든 지난달 급여도 함께 바뀌고, 마감한 달은 그대로입니다.</p></div>
        ${staffTable(m)}</section>`}
      <dialog id="dlg" aria-labelledby="dlg-title"></dialog>`;
  });

  /* ---------- 템플릿 창: 금액과 적용할 직원 ---------- */

  /* 적용할 직원 목록. c: 창에 적힌 계약 내용, id: 템플릿
     own: 같은 서비스에 쓰는 계약, now: 지금 급여를 계산하는 계약, using: 이 템플릿을 이 기간에 그대로 쓰는 중 */
  function candidates(m, c, id, period) {
    const key = contractKey(c), by = servicesBy(m);
    const at = period.from && period.from > m.ym ? period.from : period.to && period.to < m.ym ? period.to : m.ym;
    return store.data.staff.filter((s) => !s.leave || s.leave.slice(0, 7) >= m.ym).map((s) => {
      const terms = LTC.termsAt(s, at), own = terms[key] && hasPay(terms[key]) ? terms[key] : null;
      const same = (x) => x.target === c.target && (!c.code || x.code === c.code);
      const count = key === 'base' ? 0 : Object.values(by[s.id] || {}).filter(same).reduce((a, x) => a + x.count, 0);
      const special = key !== 'base' && Object.values(terms).some((x) => x.clientId && same(x));
      const fallback = LTC.contractFor(terms, c.target, c.code, '', { ym: at, rules: m.ctx.rules });
      const now = own || (fallback && hasPay(fallback) ? fallback : null);
      const old = !!own && !!id && own.templateId === id;
      const whole = own && (own.from || '') <= period.from && (!own.to || (period.to && own.to >= period.to));
      return { s, count, now, own, special, old, open: count > 0 && !now && !special, using: old && !!whole && LTC.sameTerms(own, c) };
    }).sort((a, b) => b.open - a.open || b.count - a.count || a.s.name.localeCompare(b.s.name, 'ko'));
  }

  // only: 금액은 접어 두고 직원만 고를 때
  function openTemplate(id, kind, only) {
    const t = templates().find((x) => x.id === id), m = LTC.ui.month();
    const [target, code] = (kind || '').split('-');
    const current = { c: Object.assign(blank(), t || (kind && { target, code, payType: target === 'care' ? 'hourly' : 'visit' })) };
    const fold = only && hasPay(current.c);
    const period = Object.assign({}, termNow());
    const chosen = new Set(), dlg = $('#dlg');
    const terms = `<label class="f">급여 틀 이름<input type="text" name="name" value="${esc(current.c.name)}"><span class="hint">비우면 ‘가족요양 60분’처럼 자동으로 붙입니다.</span></label><div id="terms"></div>`;
    dlg.innerHTML = `<form method="dialog" class="win" novalidate><div class="body"><h2 id="dlg-title">${fold ? `${esc(t.name)} 적용할 직원` : t ? '급여 틀 고치기' : '급여 틀 추가'}</h2>
      ${fold ? `<details class="fold"><summary>${payText(t)}, ${esc(payNote(t))} <span class="link">금액 고치기</span></summary>${terms}</details>` : terms}
      <div data-list>${fold ? '' : '<h3>적용할 직원</h3><p class="hint">고르지 않고 저장하면 급여 틀만 저장합니다. 이미 적용한 계약의 금액은 직원을 다시 골라야 바뀝니다.</p>'}
        <div class="grid">${LTC.form.periodFields(period)}
          <label class="f" data-scope>보여 줄 직원${select([['did', `${monthNo(m.ym)}에 이 서비스를 한 직원`], ['all', '재직 중인 직원 모두']], 'did', { name: 'scope' })}</label></div>
        <div id="past"></div>
        <div class="head" style="margin-top:14px"><label class="k"><input type="checkbox" data-all><span class="strong">모두 고르기</span></label>${finder('apply')}</div>
        <ul class="people" tabindex="0" aria-label="적용할 직원"></ul><div id="tips"></div></div></div>
      <div class="foot">${t && !fold ? '<button type="button" class="btn danger" id="remove">급여 틀 삭제</button>' : ''}<button type="button" class="btn" id="cancel">닫기</button><button type="submit" class="btn main" id="save">저장</button></div></form>`;
    const form = $('form', dlg), el = (name) => form.elements.namedItem(name), people = $('.people', form), find = $('.find', form);
    find.value = '';
    wire(form, current);
    if (!candidates(m, current.c, id, period).some((x) => x.count)) el('scope').value = 'all';
    if (fold) {
      // 이 서비스를 했는데 계약이 없는 직원과, 이 템플릿을 쓰는데 금액이 달라진 직원을 골라 둔다. 급여공제와 미공제처럼 둘 중 하나여야 하면 비워 둔다
      const twin = twinOf(t);
      candidates(m, current.c, id, period).forEach((x) => { if ((x.open && !twin) || (x.old && !x.using)) chosen.add(x.s.id); });
    }

    let drawn = '', list = [];
    const picks = () => list.filter((x) => !x.using && chosen.has(x.s.id));
    const note = (x) => [x.count ? `${monthNo(m.ym)} ${fmt(x.count)}회` : '',
      x.using ? '이 급여 틀을 쓰는 중' : x.now ? `지금 ${x.own ? '' : '기본 계약 '}${payText(x.now)}${x.now.target === 'family' ? (x.now.copayDeduct ? ', 급여공제' : ', 미공제') : ''}` : x.special ? '' : '계약 없음',
      x.special ? '수급자마다 따로 정한 계약 있음' : ''].filter(Boolean).join(', ');
    function mark() {
      const n = picks().length, can = list.filter((x) => !x.using).length;
      people.querySelectorAll('[data-pick]').forEach((b) => { b.checked = b.disabled || chosen.has(b.dataset.pick); });
      $('[data-all]', form).checked = can > 0 && n === can;
      $('#save', form).textContent = n ? (fold ? `${n}명에게 적용` : `저장하고 ${n}명에게 적용`) : '저장';
      const changed = period.from < m.ym ? picks().filter((x) => x.now).length : 0;
      $('#past', form).innerHTML = changed ? `<p class="notice" style="margin:14px 0 0">지금 계약이 있는 ${changed}명은 지난달 급여도 이 금액으로 바뀝니다(마감한 달 제외). <button type="button" class="link" id="from-now">${monthNo(m.ym)}부터 바꾸기</button></p>` : '';
    }
    function draw() {
      const c = current.c, base = contractKey(c) === 'base', all = candidates(m, c, id, period);
      period.from = el('from').value; period.to = el('to').value;
      $('[data-scope]', form).hidden = base;
      list = base || el('scope').value === 'all' ? all : all.filter((x) => x.count);
      const html = list.map((x) => `<li data-name="${esc(x.s.name)}"><label class="k"><input type="checkbox" data-pick="${x.s.id}"${x.using ? ' disabled' : ''}><span>${esc(x.s.name)}<span class="hint">${note(x)}</span></span></label></li>`).join('')
        || `<li><p>${monthNo(m.ym)}에 ${contractLabel(c)} 서비스를 한 직원이 없습니다.</p></li>`;
      if (html !== drawn) { people.innerHTML = drawn = html; find.dispatchEvent(new Event('input', { bubbles: true })); }
      const twin = t && twinOf(t);
      $('#tips', form).innerHTML = (twin ? `<p class="hint">‘${esc(twin.name)}’으로 계약할 직원은 빼고 고르세요.</p>` : '')
        + (list.some((x) => x.special) ? '<p class="hint">수급자마다 따로 정한 계약은 바뀌지 않습니다. 직원별 계약에서 고치세요.</p>' : '')
        + (c.copayDeduct ? '<p class="hint">본인부담금을 급여에서 빼려면 직원의 서면 동의를 받아 두세요.</p>' : '');
      mark();
    }
    draw();

    const ours = (x) => x !== find && !people.contains(x) && !x.hasAttribute('data-all');
    form.addEventListener('input', (e) => { if (ours(e.target)) draw(); });
    form.addEventListener('change', (e) => {
      const x = e.target;
      if (ours(x)) { draw(); return; }
      if (x.dataset.pick) { if (x.checked) chosen.add(x.dataset.pick); else chosen.delete(x.dataset.pick); mark(); }
      if (x.hasAttribute('data-all')) {
        people.querySelectorAll('[data-pick]:not(:disabled)').forEach((b) => {
          if (b.closest('li').hidden) return; // 이름 찾기로 숨긴 직원은 그대로 둔다
          if (x.checked) chosen.add(b.dataset.pick); else chosen.delete(b.dataset.pick);
        });
        mark();
      }
    });
    form.addEventListener('click', async (e) => {
      if (e.target.id === 'cancel') dlg.close();
      if (e.target.id === 'from-now') { el('from').value = m.ym; el('from').dispatchEvent(new Event('change', { bubbles: true })); }
      if (e.target.id === 'remove') {
        if (!await LTC.links.ask({ title: `‘${t.name}’ 급여 틀을 삭제할까요?`, sections: LTC.links.template(store.data, t), note: '이미 넣은 계약은 그대로 남습니다.', verb: '삭제하기' })) return;
        store.data.templates = templates().filter((x) => x.id !== t.id);
        store.save(); dlg.close(); render(); toast('급여 틀을 삭제했습니다.');
      }
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const ids = new Set(picks().map((x) => x.s.id)), when = LTC.form.readPeriod(form);
      if (!when) return;
      const next = read(form, current.c);
      ['from', 'to', 'clientId'].forEach((k) => { delete next[k]; }); // 기간과 수급자는 직원에게 적용할 때 정한다
      if (ids.size && !hasPay(next)) { if (fold) $('details', form).open = true; el('amount').focus(); toast('직원에게 적용하려면 금액을 넣어 주세요.'); return; }
      next.name = el('name').value.trim();
      next.id = t ? t.id : store.id();
      if (!next.name) next.name = contractLabel(next) + (next.target === 'family' ? ` (본인부담금 ${next.copayDeduct ? '급여공제' : '미공제'})` : '');
      if (t) Object.assign(t, next); else templates().push(next);
      store.data.staff = store.data.staff.map((s) => (ids.has(s.id) ? LTC.assignContract(s, LTC.contractFrom(next, when.from, store.id(), when.to)) : s));
      store.save(); dlg.close(); render();
      toast(ids.size ? `${ids.size}명에게 적용했습니다. 계약 기간: ${periodText(when)}` : '급여 틀을 저장했습니다.');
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
      const source = LTC.contractsOf(s), snapshot = JSON.stringify(source);
      const rows = source.filter((c) => contractKey(c) !== 'base' || hasPay(c) || num(c.meal) || num(c.car) || (c.fixed || []).length)
        .sort((a, b) => contractName(a).localeCompare(contractName(b), 'ko') || (b.from || '').localeCompare(a.from || ''));
      const at = LTC.form.insuredText(LTC.ui.month().pays.find((p) => p.staff.id === id));
      const state = (c) => (now.some((x) => x.id === c.id) ? LTC.isEnded(c, LTC.ui.ym) ? '<span class="neg">기간이 끝나 이어 쓰는 중</span>' : '<strong>지금 쓰는 계약</strong>' : c.from && c.from > LTC.ui.ym ? '앞으로 쓸 계약' : '지난 계약');
      dlg.innerHTML = `<div class="sheet"><div class="body"><h2 id="dlg-title">${esc(s.name)} 급여계약</h2>
        ${rows.length ? `<div class="ct-picks"><label><input type="checkbox" data-ct-all> 전체 선택</label>
          <span aria-live="polite" data-ct-count>0건 선택</span>
          <button type="button" class="btn danger small" data-ct-remove disabled>선택 삭제</button></div>
          <div class="scroll"><table class="ct-t"><thead><tr><th scope="col">근무</th><th scope="col" class="r">금액</th><th scope="col">계약 기간</th><th scope="col">${monthLabel(LTC.ui.ym)} 기준</th><th scope="col"><span class="sr">수정</span></th></tr></thead>
        <tbody>${rows.map((c) => `<tr><th scope="row"><label class="ct-choice"><input type="checkbox" data-ct-pick="${source.indexOf(c)}" aria-label="${esc(contractName(c) + ' ' + periodText(c) + ' ' + payText(c))} 선택"><span>${esc(contractName(c))}<span class="sub">${esc(payNote(c))}</span></span></label></th><td class="r">${payText(c)}</td><td class="nw">${periodText(c)}</td><td class="nw">${state(c)}</td>
          <td class="r nw"><button type="button" class="btn small" data-c-edit="${c.id}">수정</button></td></tr>`).join('')}</tbody></table></div>` : '<p>아직 계약이 없습니다. 급여 틀을 고르거나 직접 추가하세요.</p>'}
        <p class="hint" style="margin-top:14px">금액이 바뀌면 고치지 말고 새 시작 달로 추가하세요. 고치면 그 계약을 쓴 지난달 급여도 함께 바뀝니다(마감한 달 제외).</p>
        <h3>공제 항목</h3><p>${esc(LTC.form.insText(s))}${at ? `<span class="sub">${esc(at)}</span>` : ''}</p><button type="button" class="btn small" data-ins>공제 항목 고치기</button></div>
        <div class="foot"><div class="left">${select([['', '급여 틀로 추가']].concat(templates().map((t) => [t.id, `${t.name}, ${payText(t)}`])), '', { id: 'c-template', 'aria-label': '급여 틀로 추가' })}</div>
        <button type="button" class="btn" data-c-edit="">직접 추가</button><button type="button" class="btn main" id="cancel">닫기</button></div></div>`;
      if (!rows.length) return;
      const all = dlg.querySelector('[data-ct-all]'), remove = dlg.querySelector('[data-ct-remove]');
      const picks = Array.from(dlg.querySelectorAll('[data-ct-pick]'));
      const selected = () => picks.filter(x => x.checked).map(x => Number(x.dataset.ctPick));
      const update = () => {
        const n = selected().length;
        all.checked = n === picks.length;
        all.indeterminate = n > 0 && !all.checked;
        remove.disabled = !n;
        dlg.querySelector('[data-ct-count]').textContent = `${n}건 선택`;
      };
      all.onchange = () => { picks.forEach(x => { x.checked = all.checked; }); update(); };
      picks.forEach(x => { x.onchange = update; });
      remove.onclick = async () => {
        const indexes = new Set(selected());
        if (!indexes.size) return;
        const stale = () => {
          if (!staff()) { dlg.close(); toast('삭제된 직원입니다.'); return true; }
          if (JSON.stringify(LTC.contractsOf(staff())) === snapshot) return false;
          list(); toast('계약이 변경됐습니다. 다시 선택해 주세요.'); return true;
        };
        if (stale()) return;
        const chosen = source.filter((c, i) => indexes.has(i));
        const links = LTC.links;
        const sections = links.list('삭제할 급여계약', links.GONE, chosen.map(c =>
          [contractName(c), payText(c), periodText(c)].join(' · ')));
        sections.push(...links.contract(store.data, staff(), chosen));
        const answer = await links.ask({
          title: `${s.name} 님의 급여계약 ${chosen.length}건을 삭제할까요?`,
          verb: `${chosen.length}건 삭제`, sections, expandFirst: true,
          note: '마감하지 않은 달은 남은 계약으로 다시 계산합니다. 마감한 달과 급여 틀은 그대로 유지됩니다.'
        });
        if (answer !== 'yes' || !dlg.open || !remove.isConnected || stale()) return;
        const previous = store.data.staff;
        const next = { ...staff(), contracts: source.filter((c, i) => !indexes.has(i)) };
        LTC.TERMS.forEach(k => { delete next[k]; });
        store.data.staff = previous.map(x => x.id === id ? next : x);
        if (store.save() === false) {
          store.data.staff = previous;
          toast('저장하지 못해 계약을 삭제하지 않았습니다.');
          return;
        }
        list(); render2(); toast(`급여계약 ${chosen.length}건을 삭제했습니다.`);
      };
    }

    function edit(c, isNew) {
      const current = { c: Object.assign(blank(), c) };
      dlg.innerHTML = `<form method="dialog" class="win" novalidate><div class="body"><h2 id="dlg-title">${esc(staff().name)} 계약 ${isNew ? '추가' : '수정'}</h2>
        <div class="grid" style="margin-bottom:16px">${LTC.form.periodFields(current.c)}</div>
        <div id="terms"></div>
        <h3>공제 항목<span class="sub">계약이 여러 개여도 직원 한 명에 하나만 씁니다.</span></h3>${LTC.form.insuranceFields(staff())}</div>
        <div class="foot">${isNew ? '' : `<button type="button" class="btn danger" data-c-del="${c.id}">삭제</button>`}<button type="button" class="btn" id="back">뒤로</button><button type="submit" class="btn main">저장</button></div></form>`;
      const form = $('form', dlg);
      wire(form, current, { clients: clientsOf(id, current.c.clientId) });
      $('#back', form).addEventListener('click', list);
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const when = LTC.form.readPeriod(form);
        if (!when) return;
        const next = Object.assign(read(form, current.c), when);
        if (!hasPay(next)) { form.elements.namedItem('amount').focus(); toast('금액을 넣어 주세요.'); return; }
        put(Object.assign((isNew ? LTC.assignContract : LTC.withContract)(staff(), next), { ins: LTC.form.readInsurance(form) }));
        list(); render2(); toast('계약을 저장했습니다.');
      });
    }

    function deductions() {
      dlg.innerHTML = `<form method="dialog" class="win" novalidate><div class="body"><h2 id="dlg-title">${esc(staff().name)} 공제 항목</h2>${LTC.form.insuranceFields(staff())}</div>
        <div class="foot"><button type="button" class="btn" id="back">뒤로</button><button type="submit" class="btn main">저장</button></div></form>`;
      const form = $('form', dlg);
      $('#back', form).addEventListener('click', list);
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        put(Object.assign({}, staff(), { ins: LTC.form.readInsurance(form) }));
        list(); render2(); toast('공제 항목을 저장했습니다.');
      });
    }

    // 창을 닫지 않고 뒤 화면만 다시 계산하면 창이 사라지므로, 닫을 때 한 번에 그린다
    let dirty = false;
    const render2 = () => { dirty = true; };
    dlg.onclose = () => { dlg.onclick = null; dlg.onchange = null; dlg.onclose = null; if (dirty) render(); };
    dlg.onclick = async (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.id === 'cancel') dlg.close();
      if (b.hasAttribute('data-ins')) deductions();
      if (b.dataset.cEdit !== undefined) {
        const c = LTC.contractsOf(staff()).find((x) => x.id === b.dataset.cEdit);
        edit(c || Object.assign(blank(), { id: store.id() }, { from: termNow().from, to: termNow().to }), !c);
      }
      if (b.dataset.cDel) {
        const c = LTC.contractsOf(staff()).find((x) => x.id === b.dataset.cDel);
        if (!await LTC.links.ask({ verb: '삭제', title: `${contractName(c)} ${payText(c)} 계약을 삭제할까요?`, sections: LTC.links.contract(store.data, staff(), c), note: '마감하지 않은 달은 이 계약 없이 다시 계산합니다.' })) return;
        const next = LTC.withContract(staff(), c);
        next.contracts = next.contracts.filter((x) => x.id !== c.id);
        put(next); list(); render2();
      }
    };
    dlg.onchange = (e) => {
      if (e.target.id !== 'c-template' || !e.target.value) return;
      edit(LTC.contractFrom(templates().find((t) => t.id === e.target.value), termNow().from, store.id(), termNow().to), true);
    };
    list();
    dlg.showModal();
  }

  /* ---------- 초기화 ---------- */

  function openReset() {
    const dlg = $('#dlg');
    const has = store.data.staff.filter((s) => LTC.contractsOf(s).some((c) => contractKey(c) !== 'base' || hasPay(c) || num(c.meal) || num(c.car) || (c.fixed || []).length));
    dlg.innerHTML = `<form method="dialog" novalidate><div class="body"><h2 id="dlg-title">급여계약 초기화</h2>
      <p>직원 ${has.length}명에게 넣은 급여계약을 모두 지웁니다. 기본 계약의 시급·월급, 식대, 매월 고정 수당도 함께 지워집니다. 직원 정보, 수급자, 방문 실적, 마감한 달의 급여는 그대로 남습니다.</p>
      <label class="k"><input type="checkbox" name="templates" checked><span>급여 틀도 처음 상태로 되돌리기<span class="hint">만들어 둔 급여 틀을 지우고, 금액이 빈 기본 급여 틀 8개로 바꿉니다.</span></span></label>
      <p class="notice error" style="margin-top:16px">지우면 되돌릴 수 없습니다. 나중에 다시 볼 수 있게 백업 파일을 먼저 받아 두세요.</p>
      <button type="button" class="btn" id="backup">백업 파일 받기</button></div>
      <div class="foot"><button type="button" class="btn" id="cancel">닫기</button><button type="submit" class="btn danger">초기화</button></div></form>`;
    const form = $('form', dlg);
    $('#cancel', form).addEventListener('click', () => dlg.close());
    $('#backup', form).addEventListener('click', LTC.ui.backup);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      store.data.staff = store.data.staff.map((s) => {
        const next = Object.assign({}, s, { contracts: [] });
        LTC.TERMS.forEach((k) => { delete next[k]; });
        return next;
      });
      const all = form.elements.namedItem('templates').checked;
      if (all) store.data.templates = LTC.defaultTemplates();
      store.save(); dlg.close(); render(); toast(all ? '급여계약과 급여 틀을 초기화했습니다.' : '급여계약을 초기화했습니다.');
    });
    dlg.showModal();
  }

  /* ---------- 누르기 ---------- */
  K.clicks({ pdeal: DL.open, deal: (id) => openStaff(id), go: (v) => { LTC.ui.goTo(link(v)); } });

  app.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.apply) openTemplate(b.dataset.apply, '', true);
    if (b.dataset.template !== undefined) openTemplate(b.dataset.template, b.dataset.for);
    if (b.dataset.staff) openStaff(b.dataset.staff);
    if (b.id === 'defaults') { store.data.templates = LTC.defaultTemplates(); store.save(); render(); }
    if (b.id === 'reset') openReset();
    if (b.id === 'renew') {
      const ym = LTC.ui.ym, { from, to } = LTC.fiscalYear(ym);
      let n = 0;
      store.data.staff = store.data.staff.map((s) => {
        const list = endedOf(s, ym);
        if (list.length) n += 1;
        return list.reduce((a, c) => LTC.assignContract(a, Object.assign({}, c, { id: store.id(), from, to })), s);
      });
      store.save(); render(); toast(`${n}명의 계약을 ${periodText({ from, to })}로 새로 넣었습니다.`);
    }
  });

  app.addEventListener('change', (e) => {
    const t = e.target;
    if (t.id === 'only-open') { onlyOpen = t.checked; render(); }
    if (t.dataset.term) {
      const next = Object.assign({}, termNow(), { [t.dataset.term]: t.value });
      if (next.from && next.to && next.from > next.to) toast('계약이 끝나는 달이 시작하는 달보다 빠릅니다.'); else term = next;
      render();
    }
    if (t.dataset.assign) {
      if (t.value === 'own') return;
      const { target, code, client } = t.dataset, { from, to } = termNow(), ym = LTC.ui.ym;
      const of = { target, code, clientId: client };
      store.data.staff = store.data.staff.map((s) => {
        if (s.id !== t.dataset.assign) return s;
        if (t.value) return LTC.assignContract(s, Object.assign(LTC.contractFrom(templates().find((x) => x.id === t.value), from, store.id(), to), of));
        // 맨 위 항목을 고르면 이 줄에 정한 계약을 뺀다
        const now = LTC.termsAt(s, ym), own = now[contractKey(of)] || now[contractKey(Object.assign({}, of, { code: '' }))];
        return own ? Object.assign({}, s, { contracts: LTC.contractsOf(s).filter((c) => c.id !== own.id) }) : s;
      });
      store.save(); render();
      toast(t.value ? `${periodText({ from, to })} 계약으로 저장했습니다.` : '이 계약을 뺐습니다.');
    }
  });
})();
