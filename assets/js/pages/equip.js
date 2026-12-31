/* 복지용구: 수급자별 구입·대여 계약, 연 한도액, 품목별 급여 한도 확인 */
(() => {
  const LTC = window.LTC, { store, GRADES } = LTC, Q = LTC.equip, BK = LTC.equipBook, BU = LTC.equipBookUI;
  const { app, bar, finder, esc, won, start, render, select, toast, empty, link } = LTC.ui;
  const today = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  const grade = (id) => (GRADES.find((g) => g.id === id) || {}).label || '';
  const rate = (c) => (LTC.COPAY[c.copay] || LTC.COPAY.general).home;
  let sel = new URLSearchParams(location.search).get('sel') || '', tab = (/[?&]v=(book|check|ext|fix|items)\b/.exec(location.search) || [0, 'list'])[1], cy = '', cq = '';
  const recs = () => { if (!Array.isArray(store.data.equip)) store.data.equip = []; return store.data.equip; };
  const limit = () => Number(store.data.equipLimit) || Q.YEAR_LIMIT;

  const dot = (d) => (d || '').replace(/-/g, '.');
  /* 공단 급여확인서: 쓸 수 있는 품목과 적용구간, 이미 받은 품목 */
  function paper(c, s, t) {
    const p = c.equipCert; if (!p) return '<section class="dcard eq-cert"><h3>복지용구 급여확인서</h3><p class="hint">급여확인서를 올리면 쓸 수 있는 품목과 연 한도액 적용구간을 읽어 여기에 넣습니다.</p></section>';
    const live = Q.certOf(c, t), names = (ids, kind) => ids.map(Q.formOf).filter((f) => f && f.kind === kind).map((f) => esc(f.name)).join(', ') || '–', blank = Q.FORM.filter((f) => !f.extra && !p.can.includes(f.id) && !p.no.includes(f.id));
    const has = (g) => g.id && s.list.some((r) => r.itemId === g.id), own = Q.windowOf(c.certFrom, t), diff = live && s.win.paper && !own.guess && own.from !== s.win.from;
    return `<section class="dcard eq-cert"><h3>복지용구 급여확인서</h3><p class="eq-line">발행 ${dot(p.date)} · 유효기간 ${dot(p.from) || '?'} ~ ${dot(p.until)} ${live ? '<span class="pill ok">사용 중</span>' : '<span class="pill err">유효기간 지남</span>'} <a href="${link(`clients?sel=${encodeURIComponent(c.id)}&tab=start`)}">서류 보기</a></p>
      <table data-nosort data-nonum class="eq-can"><thead><tr><th scope="col">구분</th><th scope="col">구입</th><th scope="col">대여</th></tr></thead><tbody><tr><th scope="row">가능</th><td>${names(p.can, 'buy')}</td><td>${names(p.can, 'rent')}</td></tr><tr class="no"><th scope="row">불필요</th><td>${names(p.no, 'buy')}</td><td>${names(p.no, 'rent')}</td></tr></tbody></table>
      ${blank.length ? `<p class="hint">확인서에서 읽지 못해 비워 둔 품목: ${blank.map((f) => esc(f.name)).join(', ')}</p>` : ''}
      ${diff ? `<p class="hint">연 한도액은 급여확인서의 적용구간(${dot(s.win.from)} ~ ${dot(s.win.to)})으로 셉니다. 인정 유효기간 시작일로 세면 ${dot(own.from)} ~ ${dot(own.to)}입니다.</p>` : ''}
      ${p.got.length ? `<h4>발행일에 이미 받은 품목</h4><ul class="eq-got">${p.got.map((g) => `<li>${esc((Q.itemOf(g.id) || g).name)} <span class="hint">${esc(g.code)}</span> ${has(g) ? '<span class="pill ok">계약 기록 있음</span>' : '<span class="pill warn">계약 기록 없음</span>'}</li>`).join('')}</ul>` : ''}</section>`;
  }
  /* 대여 정기점검: 달마다 한 칸. 누르면 그달 점검 기록을 쓰거나 본다 */
  function checkView(clients, all, t) {
    const K = LTC.kit, y = cy || t.slice(0, 4), ys = Array.from(new Set([t.slice(0, 4), y].concat(all.map((r) => String(r.date).slice(0, 4))))).filter((x) => /^20\d\d$/.test(x)).sort().reverse(), rows = clients.map((c) => ({ c, v: Q.visits(all, store.data.notes, c, y, t) })).filter((r) => r.v.months.some((m) => m.need || m.recs.length) || (y === t.slice(0, 4) && r.v.rents.some((x) => Q.active(x, t)))), names = (r) => Array.from(new Set(r.v.rents.filter((x) => x.date.slice(0, 4) <= y && (!x.to || x.to.slice(0, 4) >= y)).map((x) => Q.itemOf(x.itemId).name)));
    const cellOf = (r, m) => { const l = m.recs, last = l[l.length - 1]; if (last) return K.click(`chk=${r.c.id}|${last.id}|`, K.cell('done', `${Number(last.date.slice(8))}일`, l.length > 1 ? `${last.method} 외 ${l.length - 1}` : last.method)); return m.need ? K.click(`chk=${r.c.id}||${m.ym}`, K.cell(m.u, m.u === 'over' ? '빠짐' : '쓰기')) : `<td>${K.cell('none', '–')}</td>`; };
    return `<div class="eq-f"><label class="fsel"><span>연도</span>${select(ys.map((x) => [x, x]), y, { id: 'q-year' })}</label><label class="fsel"><span>분기 방문</span>${select([['', '전체'], ['lack', '남음']], cq, { id: 'q-q' })}</label></div>
      ${K.table(['수급자', '빌린 품목', '분기 방문'].concat(r12.map((m) => `${m}월`)), rows.filter((r) => !cq || r.v.quarters.some((q) => q.need && !q.ok)).map((r) => { const n = r.v.quarters.filter((q) => q.need), no = n.filter((q) => !q.ok); return `<tr><th scope="row">${K.nameLink(r.c.id, r.c.name)}</th><td class="l">${names(r).map(esc).join(', ')}</td><td>${!n.length ? K.cell('none', '다음 달부터') : no.length ? K.cell(no.some((q) => q.u === 'over') ? 'over' : 'todo', `${no.map((q) => q.q).join('·')}분기 남음`) : K.cell('done', '다 함')}</td>${r.v.months.map((m) => cellOf(r, m)).join('')}</tr>`; }), { cls: 'rd eq-chk', none: '복지용구를 빌려 쓰는 분이 없습니다. ‘수급자별 계약’에서 대여 계약을 넣으면 여기에 나옵니다.', hint: '빌린 다음 달부터 매월 한 번 이상 방문하거나 전화해 점검하고, 분기마다 한 번은 방문합니다. 칸을 누르면 그달 점검 기록이 열립니다.' })}`;
  }
  const setCell = (r) => { const K = LTC.kit, e = BK.events([r]).find((x) => x.ev === 'start'), n = e.goods.length + e.set.length; return K.click(`ev=${e.key}`, e.bad ? K.cell('over', '방문 설명', '필요') : n ? K.cell('todo', '적기', r.set ? `${n}칸 빔` : '') : K.cell('done', '다 적음')); };
  const r12 = Array.from({ length: 12 }, (_, i) => i + 1);

  start(() => {
    const t = today(), all = recs(), clients = store.data.clients.slice().sort((a, b) => a.name.localeCompare(b.name, 'ko'));
    const sums = {}; clients.forEach((c) => { sums[c.id] = Q.summary(all, c, t, limit()); });
    const using = clients.filter((c) => sums[c.id].list.length), warn = clients.filter((c) => sums[c.id].warns.some((w) => w.level === 'err')).length;
    const chips = [['list', '수급자별 계약'], ['book', '제품관리대장'], ['check', '정기점검'], ['ext', '연장대여'], ['fix', '수리·보수'], ['items', '품목 기준']].map(([k, label]) => `<button type="button" data-qtab="${k}" aria-pressed="${tab === k}">${label}</button>`).join('');
    let body;
    if (tab === 'check') body = checkView(clients, all, t); else if (BU[tab]) body = BU[tab](); else if (tab === 'items') {
      body = `<div class="scroll" ><table class="bd v2 lk"><thead><tr><th scope="col">품목</th><th scope="col">급여방식</th><th scope="col" class="r">사용 가능 햇수</th><th scope="col" class="r">급여 한도</th></tr></thead>
        <tbody>${Q.ITEMS.map((it) => `<tr><th scope="row">${esc(it.name)}</th><td>${Q.MODE[it.mode]}</td><td class="r">${it.years ? it.years + '년' : '–'}</td><td class="r">${it.max}개</td></tr>`).join('')}</tbody></table></div>
        <p class="hint">「복지용구 급여범위 및 급여기준 등에 관한 고시」 별표 2의 기준입니다. 사용 가능 햇수가 없는 품목은 연 한도액 적용기간 안의 개수로 봅니다. 전동침대와 수동침대는 같은 품목으로 봅니다.</p>
        <section class="dcard"><h3>연 한도액</h3><div class="actions"><label class="f" style="max-width:220px">수급자 1명 연 한도액(원)<input type="text" inputmode="numeric" id="q-limit" value="${limit()}"></label></div><p class="hint">기본값은 1,600,000원입니다. 고시가 바뀌면 여기서 고치세요. 적용기간은 인정 유효기간 시작일부터 1년 단위로 셉니다.</p></section>`;
    } else if (!clients.length) body = empty(`먼저 <a href="${link('clients')}">수급자</a>를 등록하세요.`);
    else {
      if (!clients.some((c) => c.id === sel)) sel = (using[0] || clients[0]).id;
      const c = clients.find((x) => x.id === sel), s = sums[c.id];
      body = `<div class="cl2" data-list><section class="cl-list" aria-label="수급자 명단"><div class="cl-tools">${finder('equip', '이름 찾기')}</div>
          <ul>${clients.map((x) => { const y = sums[x.id], bad = y.warns.some((w) => w.level === 'err'); return `<li data-name="${esc(x.name)}"${x.id === sel ? ' class="on"' : ''}><button type="button" class="cl-row" data-qsel="${x.id}"${x.id === sel ? ' aria-current="true"' : ''}><span class="nm">${esc(x.name)}</span><span class="gr">${esc(grade(x.grade))}</span>${y.list.length ? `<span class="pill ${bad ? 'err' : 'ok'}">${bad ? '확인 필요' : `잔액 ${LTC.fmt(y.left)}`}</span>` : '<span class="pill gray">없음</span>'}</button></li>`; }).join('')}</ul></section>
        <section class="cl-detail"><header class="cl-head"><div><h2>${esc(c.name)}</h2><p class="sub">${esc(grade(c.grade))} · 본인부담 ${rate(c)}% · 대여 중 ${s.renting}건</p></div><div class="actions no-print"><button type="button" class="btn up" data-qup="1">급여확인서 올리기</button><button type="button" class="btn main" data-qadd="1">계약 넣기</button></div></header>
          <div class="q-two"><section class="q-lim"><h3>연 한도액<small>적용기간 ${s.win.from.replace(/-/g, '.')} ~ ${s.win.to.replace(/-/g, '.')}</small></h3><div class="meter" role="img" aria-label="한도 ${Math.round(s.used / (s.limit || 1) * 100)}% 사용"><i class="${s.used > s.limit ? 'bad' : ''}" style="width:${Math.min(100, s.used / (s.limit || 1) * 100)}%"></i></div><p><span>연 한도액 <b>${won(s.limit)}</b></span><span>쓴 금액 <b>${won(s.used)}</b></span><span class="${s.left < 0 ? 'neg' : 'pos'}">${s.left < 0 ? '넘은 금액' : '남은 금액'} <b>${won(Math.abs(s.left))}</b></span></p>${s.win.guess ? `<p class="hint">인정 유효기간 시작일이 없어 올해로 봤습니다. <a href="${link('clients')}">수급자 관리</a>에서 넣으면 맞춰 셉니다.</p>` : ''}${s.warns.length ? `<ul class="cl-todo">${s.warns.map((w) => `<li class="${w.level}">${esc(w.text)}</li>`).join('')}</ul>` : ''}</section>${paper(c, s, t)}</div>
          ${s.list.length ? `<div class="scroll q-t"><table class="bd v2 lk"><thead><tr><th scope="col">품목</th><th scope="col">제품명, 제품코드</th><th scope="col">계약 기간</th><th scope="col" class="r">금액</th><th scope="col" class="r">급여비용<small>한도 적용기간</small></th><th scope="col" class="r">본인부담금</th><th scope="col">설치·설명</th><th scope="col">처리</th></tr></thead>
            <tbody>${s.list.slice().sort((a, b) => b.date.localeCompare(a.date)).map((r) => { const cost = Q.costIn(r, s.win); return `<tr><th scope="row" class="nw">${esc(Q.itemOf(r.itemId).name)}<small class="eb-s">${r.kind === 'rent' ? (Q.active(r, t) ? '대여 중' : '대여 끝남') : '구입'}</small></th><td class="l">${esc(r.product || '')}${r.code ? `<small>${esc(r.code)}</small>` : ''}</td><td class="nw">${dot(r.date)}${r.kind === 'rent' ? `<small class="eb-s">~ ${dot(r.to) || '정하지 않음'}</small>` : ''}</td><td class="r nw">${won(r.amount)}${r.kind === 'rent' ? '<small>한 달</small>' : Number(r.qty) > 1 ? `<small>${r.qty}개</small>` : ''}</td><td class="r">${won(cost)}</td><td class="r">${won(Math.floor(cost * rate(c) / 100 / 10) * 10)}</td>${setCell(r)}<td class="nw">${r.kind === 'rent' && !r.back ? `<button type="button" class="btn small" data-qrenew="${r.id}">갱신</button> <button type="button" class="btn small" data-qback="${r.id}">회수</button> ` : r.back ? `<button type="button" class="btn small" data-qback="${r.id}">회수 기록</button> ` : ''}<button type="button" class="btn small" data-qedit="${r.id}">수정</button></td></tr>`; }).join('')}</tbody></table></div>` : `<p class="hint" style="padding:16px 20px">넣어 둔 복지용구 계약이 없습니다. ‘계약 넣기’로 구입·대여 내용을 적으세요.</p>`}
          <p class="hint">대여는 걸친 달 수에 월 대여료를 곱한 어림값입니다(일할 계산 없음). 복지용구 금액은 아직 급여대장·수익률·본인부담금 화면에 들어가지 않습니다.</p></section></div>`;
    }
    app.innerHTML = `${bar('복지용구', `${tab === 'fix' ? '<button type="button" class="btn main" data-fixnew="1">수리 접수 쓰기</button>' : ''}${BU[tab] ? '<button type="button" class="btn" data-qprint="1">인쇄</button>' : ''}<div class="vmode" role="group" aria-label="보기">${chips}</div>`)}
      ${LTC.ui.kpis([['이용 수급자', `${using.length}명`], ['대여 중', `${clients.reduce((a, c) => a + sums[c.id].renting, 0)}건`, '', 'teal'], ['계약 기록', `${BK.deals(all).length}건`], ['확인 필요', `${warn}명`, '', warn ? 'neg' : '']])}
      ${body}<dialog id="dlg" aria-labelledby="dlg-title"></dialog>`;
  });

  function open(id) {
    const all = recs(), old = all.find((r) => r.id === id), dlg = document.getElementById('dlg'), c = store.data.clients.find((x) => x.id === (old ? old.clientId : sel));
    if (!c) return;
    const r = old || { itemId: 'ebed', kind: 'rent', date: today(), to: '', amount: '', qty: 1, product: '', code: '', memo: '' };
    const kinds = (itemId) => { const m = Q.itemOf(itemId).mode; return m === 'both' ? [['buy', '구입'], ['rent', '대여']] : [[m, Q.MODE[m]]]; };
    dlg.classList.remove('big');
    const kindBox = (itemId, kind) => `<label class="f">구분${select(kinds(itemId), kind, { name: 'kind' })}</label>`;
    dlg.innerHTML = `<form method="dialog" class="win" novalidate><div class="body"><h2 id="dlg-title">${esc(c.name)} · 복지용구 ${old ? '계약 수정' : '계약 넣기'}</h2>
      <div class="grid2"><label class="f">품목${select(Q.ITEMS.map((it) => [it.id, it.name]), r.itemId, { name: 'itemId' })}</label><span id="kind-box">${kindBox(r.itemId, r.kind)}</span></div>
      <p class="hint" id="item-note"></p><p class="notice error" id="item-no" role="alert" hidden></p>
      <div class="grid2"><label class="f">제품명<input type="text" name="product" value="${esc(r.product || '')}"></label><label class="f">제품코드(바코드)<input type="text" name="code" value="${esc(r.code || '')}"></label></div>
      <div class="grid2" style="margin-top:14px"><label class="f"><span id="date-l">계약일</span><input type="date" name="date" value="${esc(r.date)}" max="2099-12-31"></label><label class="f" id="to-box">대여 끝나는 날<input type="date" name="to" value="${esc(r.to || '')}" max="2099-12-31"></label></div>
      <div class="grid2" style="margin-top:14px"><label class="f"><span id="amt-l">금액</span><input type="text" inputmode="numeric" name="amount" value="${esc(String(r.amount || ''))}"></label><label class="f" id="qty-box">개수<input type="text" inputmode="numeric" name="qty" value="${esc(String(r.qty || 1))}"></label></div>
      <label class="f" style="margin-top:14px">메모<textarea name="memo" rows="2">${esc(r.memo || '')}</textarea></label></div>
      <div class="foot">${old ? '<button type="button" class="btn danger" id="q-del">삭제</button>' : ''}<button type="button" class="btn" id="q-cancel">닫기</button><button type="submit" class="btn main">저장</button></div></form>`;
    const form = dlg.querySelector('form'), f = (n) => form.elements.namedItem(n);
    const sync = () => {
      const it = Q.itemOf(f('itemId').value), rent = f('kind').value === 'rent';
      form.querySelector('#to-box').hidden = !rent; form.querySelector('#qty-box').hidden = rent;
      form.querySelector('#amt-l').textContent = rent ? '한 달 대여료(급여비용, 원)' : '구입 금액(급여비용, 1개, 원)';
      form.querySelector('#date-l').textContent = rent ? '대여 시작일' : '구입일';
      form.querySelector('#item-note').textContent = `${it.name}: ${Q.MODE[it.mode]}, 사용 가능 햇수 ${it.years ? it.years + '년' : '없음'}, 급여 한도 ${it.max}개`;
      const no = Q.allowed(c, it.id, f('kind').value, today()) === 'no', el = form.querySelector('#item-no'); el.hidden = !no; el.textContent = no ? `급여확인서에 ${it.name} ${rent ? '대여' : '구입'}은 사용이 불필요한 품목으로 적혀 있습니다. 공단에 추가급여신청을 한 뒤 넣으세요.` : '';
    };
    form.addEventListener('change', (e) => { if (e.target.name === 'itemId') form.querySelector('#kind-box').innerHTML = kindBox(e.target.value, f('kind').value); sync(); });
    form.addEventListener('click', async (e) => {
      if (e.target.id === 'q-cancel') dlg.close();
      if (e.target.id === 'q-del') { if (!(await LTC.links.ask({ verb: '삭제', title: `${old.date} ${old.product || '복지용구'} 기록을 삭제할까요?`, sections: LTC.links.any(store.data, old) }))) return; store.data.equip = all.filter((x) => x.id !== id); store.save(); dlg.close(); render(); toast('삭제했습니다.'); }
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const amount = LTC.copay ? LTC.copay.money(f('amount').value) : Number(String(f('amount').value).replace(/\D/g, '')), rent = f('kind').value === 'rent';
      if (!f('date').value || amount <= 0) { toast('날짜와 금액을 넣어 주세요.'); return; }
      if (rent && f('to').value && f('to').value < f('date').value) { toast('대여 끝나는 날이 시작일보다 앞섭니다.'); return; }
      if (!old && Q.allowed(c, f('itemId').value, f('kind').value, today()) === 'no' && !(await LTC.ui.ask(`급여확인서에 사용이 불필요하다고 적힌 품목입니다. 그래도 넣을까요? 공단에서 급여비용을 인정하지 않을 수 있습니다.`))) return;
      const next = { itemId: f('itemId').value, kind: f('kind').value, product: f('product').value.trim(), code: f('code').value.trim(), date: f('date').value, to: rent ? f('to').value : '', amount, qty: rent ? 1 : Math.max(1, Number(String(f('qty').value).replace(/\D/g, '')) || 1), memo: f('memo').value.trim() };
      if (old) Object.assign(old, next); else all.push(Object.assign({ id: store.id(), clientId: c.id }, next));
      store.save(); dlg.close(); render(); toast('저장했습니다.');
    });
    sync(); dlg.showModal();
  }

  app.addEventListener('click', (e) => {
    const b = e.target.closest('[data-qsel], [data-qtab], [data-qadd], [data-qedit], [data-qup], [data-qrenew], [data-qback], [data-qprint]');
    if (!b) return;
    const d = b.dataset;
    if (d.qup) { LTC.up.pick({ who: 'client', kind: 'equip', pid: sel, accept: '.pdf,image/*' }); return; }
    if (d.qadd) { open(''); return; }
    if (d.qrenew) { BU.openRenew(d.qrenew); return; }
    if (d.qback) { BU.openBack(d.qback); return; }
    if (d.qprint) { BU.print(tab); return; }
    if (d.qedit) { open(d.qedit); return; }
    if (d.qsel) sel = d.qsel; else tab = d.qtab;
    render();
  });
  LTC.kit.clicks({ ...BU.clicks, chk: (v) => { const [pid, id, ym] = v.split('|'); LTC.notesUI.open('client', pid, 'gear', id, { date: !ym || ym === today().slice(0, 7) ? today() : '' }); } });
  app.addEventListener('change', (e) => {
    if (e.target.id === 'q-year') { cy = e.target.value; render(); return; } if (e.target.id === 'q-q') { cq = e.target.value; render(); return; }
    if (e.target.id !== 'q-limit') return;
    const n = Number(String(e.target.value).replace(/\D/g, ''));
    if (n > 0) { store.data.equipLimit = n; store.save(); render(); toast('연 한도액을 저장했습니다.'); } else toast('금액을 숫자로 넣어 주세요.');
  });
})();
