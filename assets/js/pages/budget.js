/* 예산·결산: 본예산·추경을 과목별로 짜고, 한 해 실적으로 결산을 본다 */
(() => {
  const LTC = window.LTC, { store } = LTC, B = LTC.budget;
  const { app, bar, esc, won, start, render, select, toast, link } = LTC.ui;
  const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const fmt = (v) => Math.round(Number(v) || 0).toLocaleString('ko-KR');
  const K = LTC.kit, f = { q: '', year: '', view: (/[?&]t=(plan|settle|sched)\b/.exec(location.search) || [])[1] || 'now', side: '' }, { box, find, hit, line } = K.filters(f);
  let ver = '', warnList = [];
  const VIEWS = [['now', '한눈에'], ['plan', '예산 편성'], ['settle', '결산'], ['sched', '연간 일정·문서']];
  const year = () => f.year || LTC.ui.ym.slice(0, 4), years = () => { const y = Number(K.today().slice(0, 4)), set = new Set([y + 1, y].map(String).concat(Object.keys(store.data.budget || {}), Object.keys(store.data.months).map((m) => m.slice(0, 4)))); return Array.from(set).filter((x) => /^20\d\d$/.test(x)).sort().reverse().map((x) => [x, x]); };
  // 그 과목의 실적이 어디서 오나
  const FROM = { i112: ['copay', '본인부담금'], i611: ['billing', '급여청구'], i612: ['profit', '가산금'], i1014: ['profit', '기타 수입'], o111: ['payroll', '급여대장'], o115: ['pays?v=retire', '퇴직적립금'], o116: ['payroll', '급여대장'] };
  const book = () => { if (!store.data.budget || typeof store.data.budget !== 'object') store.data.budget = {}; const y = year(); if (!store.data.budget[y]) store.data.budget[y] = B.blank(); const b = store.data.budget[y]; b.main = b.main || {}; b.extras = b.extras || []; b.actual = b.actual || {}; return b; };
  const autoOf = (y) => { const ms = Object.keys(store.data.months).filter((k) => k.slice(0, 4) === y).sort().map((k) => LTC.computeMonth(store.data, k)).filter((m) => m.hasData); return { auto: B.autoActual(ms), months: ms.length }; };
  // 관·항이 바뀌는 줄에만 이름을 적는다
  const head = (list, i, f) => (i === 0 || list[i - 1][f] !== list[i][f] || (f === 'hang' && list[i - 1].gwan !== list[i].gwan) ? esc(list[i][f]) : '');

  function planTable(side, v, prev) {
    const list = B.accounts(side), plan = v.plan || {};
    return `<h3 class="bg-h">${side === 'i' ? '세입' : '세출'}</h3><div class="scroll"><table data-nosort class="bg-t"><thead><tr><th scope="col">관</th><th scope="col">항</th><th scope="col">목</th>${prev ? '<th scope="col" class="r">기정예산</th>' : ''}<th scope="col" class="r">${prev ? '경정예산' : '예산액'}</th>${prev ? '<th scope="col" class="r">증감</th>' : ''}</tr></thead>
      <tbody>${list.map((a, i) => { const now = Number(plan[a.key]) || 0, was = prev ? Number(prev.plan[a.key]) || 0 : 0; return `<tr><td>${head(list, i, 'gwan')}</td><td>${head(list, i, 'hang')}</td><th scope="row">${a.code} ${esc(a.name)}</th>${prev ? `<td class="r">${fmt(was)}</td>` : ''}<td class="r"><input type="text" inputmode="numeric" class="bg-in" data-bk="${a.key}" value="${now ? fmt(now) : ''}" aria-label="${esc(a.name)} 예산액"></td>${prev ? `<td class="r${now - was < 0 ? ' neg' : ''}">${now - was ? fmt(now - was) : '–'}</td>` : ''}</tr>`; }).join('')}</tbody>
      <tfoot><tr><th scope="row" colspan="3">${side === 'i' ? '세입' : '세출'} 합계</th>${prev ? `<td class="r">${fmt(B.total(prev.plan, side))}</td>` : ''}<td class="r">${fmt(B.total(plan, side))}</td>${prev ? `<td class="r">${fmt(B.total(plan, side) - B.total(prev.plan, side))}</td>` : ''}</tr></tfoot></table></div>`;
  }
  function settleTable(side, s) {
    return `<h3 class="bg-h">${side === 'i' ? '세입' : '세출'}</h3><div class="scroll"><table data-nosort class="bg-t"><thead><tr><th scope="col">관</th><th scope="col">항</th><th scope="col">목</th><th scope="col" class="r">예산액</th><th scope="col" class="r">결산액</th><th scope="col" class="r">증감</th><th scope="col" class="r">${side === 'i' ? '수납률' : '집행률'}</th></tr></thead>
      <tbody>${s.rows.map((r, i) => `<tr><td>${head(s.rows, i, 'gwan')}</td><td>${head(s.rows, i, 'hang')}</td><th scope="row">${r.code} ${esc(r.name)}</th><td class="r">${fmt(r.budget)}</td>
        <td class="r"><input type="text" inputmode="numeric" class="bg-in" data-ak="${r.key}" value="${r.manual ? fmt(r.actual) : ''}" placeholder="${r.auto ? fmt(r.auto) : ''}" aria-label="${esc(r.name)} 결산액">${r.auto ? `<span class="sub">${r.manual ? `자동 ${fmt(r.auto)}` : '자동'}</span>` : ''}</td>
        <td class="r${r.diff < 0 ? ' neg' : ''}">${r.diff ? fmt(r.diff) : '–'}</td><td class="r">${r.pct === null ? '–' : r.pct + '%'}</td></tr>`).join('')}</tbody>
      <tfoot><tr><th scope="row" colspan="3">${side === 'i' ? '세입' : '세출'} 합계</th><td class="r">${fmt(s.budget)}</td><td class="r">${fmt(s.actual)}</td><td class="r">${fmt(s.actual - s.budget)}</td><td class="r">${s.budget ? Math.round(s.actual / s.budget * 1000) / 10 + '%' : '–'}</td></tr></tfoot></table></div>`;
  }

  start(() => {
    if (!f.year) f.year = year();
    const y = year(), b = book(), vs = B.versions(b), { auto, months } = autoOf(y);
    if (!vs.some((v) => v.id === ver)) ver = vs[vs.length - 1].id;
    const vi = vs.findIndex((v) => v.id === ver), v = vs[vi], prev = vi > 0 ? vs[vi - 1] : null, cur = vs[vs.length - 1];
    const ti = B.total(cur.plan, 'i'), to = B.total(cur.plan, 'o'), si = B.settle(b, auto, 'i'), so = B.settle(b, auto, 'o'), warns = B.checks(b, auto);
    const used = (s) => s.rows.filter((r) => r.budget || r.actual);
    const d2 = new Date(), today = `${d2.getFullYear()}-${String(d2.getMonth() + 1).padStart(2, '0')}-${String(d2.getDate()).padStart(2, '0')}`, sched = B.schedule(y, store.data.budgetSched, today);
    const schedCard = `<section class="dcard bg-docs"><h3>${y}년 연간 일정 <small class="hint">장기요양기관 재무·회계 규칙 기준</small></h3><div class="scroll"><table class="bg-sched" data-nosort><thead><tr><th scope="col">할 일</th><th scope="col">기한</th><th scope="col">상태</th><th scope="col">한 날</th></tr></thead>
      <tbody>${sched.map((r) => `<tr><th scope="row">${esc(r.name)}<span class="sub">${esc(r.how)}</span></th><td class="nw">${r.due.replace(/-/g, '.')}</td><td><span class="pill ${r.state}">${esc(r.text)}</span></td><td><input type="date" data-sk="${r.key}" value="${esc(r.at)}" max="${today}" aria-label="${esc(r.name)} 한 날"></td></tr>`).join('')}</tbody></table></div>
      <p class="hint">추가경정예산은 확정한 날부터 7일 안에 제출합니다. 제출은 사회복지시설정보시스템(희망이음)으로 하며, 관할 시·군·구가 따로 안내한 날짜가 있으면 그 날짜를 따르세요. 한 날을 적으면 ‘했음’으로 바뀝니다.</p></section>`;
    const nowView = () => {
      const pickS = (side, d) => used(d).filter((r) => (!f.side || f.side === side) && hit(r.name, r.gwan, r.hang)).map((r) => { const src = r.manual ? ['', '직접 적음'] : r.auto ? FROM[r.key] || ['expenses', '운영비'] : ['', '–'], over = side === 'o' && r.budget > 0 && r.actual > r.budget, near = side === 'o' && !over && r.budget > 0 && r.actual >= r.budget * 0.9;
        return `<tr><td>${side === 'i' ? '세입' : '세출'}</td><th scope="row">${esc(r.name)}</th><td class="r">${r.budget ? won(r.budget) : '–'}</td><td class="r">${won(r.actual)}</td><td>${r.pct === null ? K.cell('todo', '예산 없음') : K.cell(over ? 'over' : near ? 'soon' : 'none', `${r.pct}%`)}</td><td class="r${over ? ' neg' : ''}">${r.budget ? won(r.budget - r.actual) : '–'}</td><td>${src[0] ? `<a href="${link(src[0])}">${src[1]}</a>` : `<span class="mut">${src[1]}</span>`}</td></tr>`; });
      const rows = pickS('i', si).concat(pickS('o', so)), foot = (name, plan, act) => `<tr><th scope="row" colspan="2">${name} 합계</th><td class="r">${won(plan)}</td><td class="r">${won(act)}</td><td>${plan ? `${Math.round(act / plan * 1000) / 10}%` : '–'}</td><td class="r">${plan ? won(plan - act) : '–'}</td><td></td></tr>`;
      return K.table(['구분', '항목', '올해 예산', `${months}개 달 실적`, '쓴 비율', '남은 예산', '어디서 오나'], rows, { none: '예산과 실적이 아직 없습니다. 보기에서 예산 편성을 골라 예산을 넣으세요.', foot: `${f.side !== 'o' ? foot('세입', ti, si.actual) : ''}${f.side !== 'i' ? foot('세출', to, so.actual) : ''}`, hint: '실적은 급여청구, 직원 급여, 운영비에서 저절로 들어옵니다. 빨강은 예산을 넘은 과목, 진한 노랑은 90%를 넘게 쓴 과목입니다.' });
    };
    const body = f.view === 'now' ? nowView()
      : f.view === 'sched' ? `${schedCard}<section class="dcard bg-docs"><h3>${y}년 문서</h3><div class="scroll"><table data-nosort><thead><tr><th scope="col">문서</th><th scope="col" class="r">세입 합계</th><th scope="col" class="r">세출 합계</th><th scope="col" class="r">차액</th><th scope="col"><span class="sr">처리</span></th></tr></thead>
          <tbody>${vs.map((x) => { const i = B.total(x.plan, 'i'), o = B.total(x.plan, 'o'); return `<tr><th scope="row">${esc(x.name)}</th><td class="r">${i ? fmt(i) + '원' : '–'}</td><td class="r">${o ? fmt(o) + '원' : '–'}</td><td class="r${i - o ? ' neg' : ''}">${i || o ? fmt(i - o) + '원' : '–'}</td><td class="r"><button type="button" class="btn small" data-bgo="${x.id}">이어서 작성</button></td></tr>`; }).join('')}
            <tr><th scope="row">결산 (${months}개 달 실적)</th><td class="r">${fmt(si.actual)}원</td><td class="r">${fmt(so.actual)}원</td><td class="r">${fmt(si.actual - so.actual)}원</td><td class="r"><button type="button" class="btn small" data-btab="settle">결산 보기</button></td></tr></tbody></table></div></section>`
      : f.view === 'plan'
      ? `<div class="actions bg-bar"><label class="f bg-ver">예산 구분${select(vs.map((x) => [x.id, x.name]), ver, { id: 'bg-ver' })}</label>
          <button type="button" class="btn" id="bg-extra">추경 만들기</button>${prev && vi === vs.length - 1 ? '<button type="button" class="btn danger" id="bg-del">이 추경 지우기</button>' : ''}${!prev && !B.total(b.main, 'i') && !B.total(b.main, 'o') ? '<button type="button" class="btn" id="bg-fill">지난해 실적으로 채우기</button>' : ''}</div>
          ${vi < vs.length - 1 ? '<p class="hint">뒤에 추경이 있는 예산입니다. 여기서 고쳐도 뒤 추경의 금액은 바뀌지 않습니다.</p>' : ''}
          <div class="bg-two"><div>${planTable('i', v, prev)}</div><div>${planTable('o', v, prev)}</div></div>
          <p class="hint">「장기요양기관 재무·회계 규칙」 별표 1·2의 과목입니다. 금액은 원 단위로 적으세요. 추경을 만들면 바로 앞 예산을 그대로 가져와 고칠 수 있습니다.</p>`
      : `<p class="hint">결산액은 ${y}년 ${months}개 달의 실적(서비스 실적, 급여, 운영비)으로 자동으로 채웁니다. 자동 금액이 실제 장부와 다르면 칸에 직접 적으세요. 적은 금액이 자동 금액보다 먼저입니다.</p>
          <div class="bg-one">${settleTable('i', si)}${settleTable('o', so)}</div>
          <p class="hint">자동으로 채우는 과목: 본인부담금수입, 장기요양급여수입, 가산금수입, 기타잡수입, 급여(수당 포함), 퇴직금 및 퇴직적립금, 사회보험부담금, 운영비(이름으로 과목을 어림). 다른 과목은 직접 적어야 합니다.</p>`;
    const bad = warns.some((w) => w.level === 'err');
    app.innerHTML = `${bar('예산·결산', `${warns.length ? `<button type="button" class="btn${bad ? ' warn' : ''}" id="bg-warn">확인할 것 ${warns.length}건</button>` : ''}<button type="button" class="btn" id="bg-xplan">예산서 엑셀 받기</button><button type="button" class="btn" id="bg-xsettle">결산서 엑셀 받기</button>`)}
      ${line(`${f.view === 'now' ? find('항목') : ''}${box('view', '보기', VIEWS)}${box('year', '연도', years())}${f.view === 'now' ? box('side', '구분', [['', '전체'], ['i', '세입'], ['o', '세출']]) : ''}`, f.view === 'now' ? `${cur.name}, 세입 ${won(ti)}` : '')}${body}${K.DIALOG}`;
    warnList = warns;
  });

  function xlsx(kind) {
    const y = year(), b = book(), cur = B.current(b), { auto } = autoOf(y), rows = [];
    ['i', 'o'].forEach((side) => {
      const name = side === 'i' ? '세입' : '세출';
      if (kind === 'plan') {
        rows.push([name, '관', '항', '목', '예산액']);
        B.accounts(side).forEach((a) => rows.push(['', a.gwan, a.hang, `${a.code} ${a.name}`, Number(cur.plan[a.key]) || 0]));
        rows.push([`${name} 합계`, '', '', '', B.total(cur.plan, side)], []);
      } else {
        const s = B.settle(b, auto, side);
        rows.push([name, '관', '항', '목', '예산액', '결산액', '증감']);
        s.rows.forEach((r) => rows.push(['', r.gwan, r.hang, `${r.code} ${r.name}`, r.budget, r.actual, r.diff]));
        rows.push([`${name} 합계`, '', '', '', s.budget, s.actual, s.actual - s.budget], []);
      }
    });
    LTC.ui.download(`${y}년_${kind === 'plan' ? `세입세출예산서_${cur.name}` : '세입세출결산서'}.xlsx`, LTC.sheet.writeXlsx(rows, kind === 'plan' ? '예산서' : '결산서'), XLSX);
  }

  app.addEventListener('click', async (e) => {
    const t = e.target, b = book();
    if (t.dataset.btab) { f.view = t.dataset.btab; render(); return; }
    if (t.dataset.bgo) { ver = t.dataset.bgo; f.view = 'plan'; render(); return; }
    if (t.id === 'bg-warn') { K.win('예산에서 확인할 것', `<ul class="checks">${warnList.map((w) => `<li class="${w.level === 'err' ? 'error' : 'warn'}"><b>${w.level === 'err' ? '수정' : '확인'}</b><span>${esc(w.text)}</span></li>`).join('')}</ul>`); return; }
    if (t.id === 'bg-xplan') { xlsx('plan'); return; }
    if (t.id === 'bg-xsettle') { xlsx('settle'); return; }
    if (t.id === 'bg-extra') {
      const cur = B.current(b), id = store.id();
      b.extras.push({ id, date: '', plan: Object.assign({}, cur.plan) }); ver = id; store.save(); render(); toast(`${b.extras.length}차 추가경정예산을 만들었습니다. 바뀌는 과목만 고치세요.`); return;
    }
    if (t.id === 'bg-del') {
      if (!(await LTC.ui.ask('이 추경을 지울까요? 적어 둔 경정예산 금액이 사라집니다.'))) return;
      b.extras.pop(); ver = ''; store.save(); render(); toast('추경을 지웠습니다.'); return;
    }
    if (t.id === 'bg-fill') {
      const last = String(Number(year()) - 1), { auto, months } = autoOf(last), old = (store.data.budget[last] || {}).actual || {};
      const src = Object.assign({}, auto); Object.keys(old).forEach((k) => { if (old[k] !== '' && old[k] != null) src[k] = Number(old[k]) || 0; });
      if (!months && !Object.keys(src).length) { toast(`${last}년 실적이 없습니다.`); return; }
      b.main = src; store.save(); render(); toast(`${last}년 실적(${months}개 달)을 본예산에 넣었습니다. 올해에 맞게 고치세요.`);
    }
  });
  app.addEventListener('change', (e) => {
    const t = e.target, b = book();
    if (t.id === 'bg-ver') { ver = t.value; render(); return; }
    if (t.dataset.sk) { const s = store.data.budgetSched = store.data.budgetSched || {}; if (t.value) s[t.dataset.sk] = t.value; else delete s[t.dataset.sk]; store.save(); render(); return; }
    const bk = t.dataset.bk, ak = t.dataset.ak;
    if (!bk && !ak) return;
    const raw = t.value.replace(/[^\d-]/g, ''), val = raw === '' || raw === '-' ? null : Number(raw);
    if (bk) { const v = B.versions(b).find((x) => x.id === ver); if (val) v.plan[bk] = val; else delete v.plan[bk]; } else if (val === null) delete b.actual[ak]; else b.actual[ak] = val;
    store.save();
    const next = document.activeElement && document.activeElement !== t ? document.activeElement.dataset : {};
    render();
    const again = next.bk ? app.querySelector(`[data-bk="${next.bk}"]`) : next.ak ? app.querySelector(`[data-ak="${next.ak}"]`) : null;
    if (again) { again.focus(); again.select(); }
  });
})();
