/* 시스템 옮겨 오기: 파일을 올리면 종류를 알아보고, 미리 본 뒤 수급자·직원으로 옮긴다 */
(() => {
  const LTC = window.LTC, { store } = LTC, K = LTC.carefor, M = LTC.careforMore;
  const MORE = { consult: '방문요양 상담일지 현황', duty: '사회복지사 업무수행일지 현황', assess: '수급자 기초평가 현황', talk: '요양보호사 상담일지 현황', pays: '본인부담금 입금내역', ledger: '급여대장' };
  let more = []; // [{kind, rows}] 사람을 먼저 옮긴 뒤에 이름을 맞춰야 해서 표 그대로 들고 있는다
  let proof = 0, wageIn = 0;   // 확인을 기다리는 케어포 입금, 방금 보관한 급여대장 달 수
  const names = (list) => { const u = [...new Set(list)]; return u.length ? ` 등록되지 않은 이름 ${u.length}명(${esc(u.slice(0, 8).join(', '))}${u.length > 8 ? ' 등' : ''})은 넣지 않습니다. 수급자 목록·직원목록을 함께 올리면 먼저 등록한 뒤 넣습니다.` : ''; };
  let forms = []; // 내용이 든 실제 기록 서식에서 읽은 것 [{kind, name, no, writer, rec}]
  const F = LTC.careforForms;
  let choice = {}; // 저절로 못 맞춘 사람을 직접 고른 것 {'종류|인정번호|이름': id}
  const side = (x) => (x.kind === 'talk' ? 'staff' : 'client'), whoKey = (x) => `${side(x)}|${x.no || ''}|${x.name}`;
  /* 함께 올린 명단에서 곧 등록될 사람도 넣어 견준다. off: 명단에는 있지만 이용이 끝나거나 퇴사해 건너뛰는 사람 */
  const coming = (who, off) => ((found[who === 'staff' ? 'staff' : 'clients'] || []).filter((x) => !x.old && (off ? !(inactive || x.active) : inactive || x.active)).map((x) => ({ id: `new:${x.line}`, name: x.name, no: (x.item.client || {}).no || '' })));
  const withNew = (who) => (who === 'staff' ? store.data.staff : store.data.clients).concat(coming(who));
  /* 기록을 사람별로 묶는다. 저절로 맞지 않은 사람만 확인 목록에 남긴다 */
  function groups() {
    const P = { client: withNew('client'), staff: withNew('staff') };
    const m = new Map(); forms.forEach((x) => { const k = whoKey(x); if (!m.has(k)) m.set(k, { key: k, side: side(x), name: x.name, no: x.no, n: 0, id: F.match(Object.assign({}, x, { pick: '' }), P[side(x)], []).clientId }); m.get(k).n += 1; });
    const list = [...m.values()]; list.forEach((g) => { g.ask = !g.id; g.to = g.id || choice[g.key] || ''; }); return list;
  }
  const settle = () => { const by = new Map(groups().map((g) => [g.key, g])); forms.forEach((x) => { const g = by.get(whoKey(x)); x.pick = g && g.ask ? g.to : ''; }); };
  function askTable(l) {
    const flat = (v) => String(v || '').replace(/\s/g, ''), P = { client: store.data.clients, staff: store.data.staff }, off = { client: coming('client', true), staff: coming('staff', true) }, soon = { client: coming('client'), staff: coming('staff') }, say = (p) => [p.name, p.no ? `인정번호 ${p.no}` : p.join ? `입사 ${p.join}` : '', p.grade && `${p.grade}등급`].filter(Boolean).join(' · ');
    const all = { client: P.client, staff: P.staff }; Object.keys(all).forEach((k) => { all[k] = all[k].filter((p) => p.name).slice().sort((a, b) => a.name.localeCompare(b.name, 'ko')); });
    return `<div class="cf-ask"><h4>누구의 기록인지 확인할 사람 ${l.length}명</h4><p class="hint">같은 이름이 여럿이거나 등록되지 않은 사람입니다. 고르지 않으면 그 사람의 기록은 넣지 않습니다. 나머지는 저절로 맞췄습니다.${!inactive && l.some((g) => off[g.side].some((p) => flat(p.name) === flat(g.name))) ? ' 이용이 끝난 수급자와 퇴사한 직원의 기록도 넣으려면 위의 ‘이용이 끝난 수급자와 퇴사한 직원도 옮겨 오기’를 켜세요.' : ''}</p><div class="scroll cf-scroll"><table data-sort-keep><thead><tr><th scope="col">파일 속 이름</th><th scope="col">기록</th><th scope="col">까닭</th><th scope="col">누구의 기록인가요</th></tr></thead><tbody>${l.map((g) => {
      const is = (p) => flat(p.name) === flat(g.name), same = P[g.side].filter(is), twin = same.length + soon[g.side].filter(is).length, rest = all[g.side].filter((p) => !same.includes(p));
      return `<tr><th scope="row" class="nw">${esc(g.name)}${g.no ? `<span class="sub">${esc(g.no)}</span>` : ''}</th><td class="nw">${g.n}건</td><td>${twin > 1 ? `같은 이름이 ${twin}명` : twin ? '인정번호가 다름' : off[g.side].some(is) ? (g.side === 'staff' ? '퇴사해 건너뛴 직원' : '이용이 끝나 건너뛴 수급자') : '등록되지 않은 이름'}</td><td>${LTC.ui.select([['', '넣지 않음']].concat(same.concat(rest).map((p) => [p.id, say(p)])), g.to, { name: 'cf-who', 'data-who': g.key })}</td></tr>`; }).join('')}</tbody></table></div></div>`;
  }
  function formSection() {
    if (!forms.length) return '';
    const real = forms.filter((x) => !x.list), kinds = [...new Set(real.map((x) => x.kind))], gs = groups(), ask = gs.filter((g) => g.ask), ok = gs.filter((g) => g.to), lists = forms.length - real.length;
    return `<section class="dcard cf-sec"><h3>기록 ${forms.length}건을 ${ok.length}명으로 나눠 넣습니다</h3><p class="cf-sum">${kinds.map((k) => `${F.LABEL[k]} ${real.filter((x) => x.kind === k).length}건`).join(', ')}${real.length ? '을 내용까지 넣습니다. 한 파일에 여러 사람이 있으면 사람별로 나눕니다.' : ''}${lists ? ` 내용 없이 날짜만 있는 방문상담 목록 ${lists}건은 그날 상담일지가 없을 때만 날짜를 넣습니다.` : ''} 올린 파일은 그 기록에 붙여 서버에 보관합니다. 같은 날짜에 날짜만 옮겨 둔 기록이 있으면 내용을 채우고, 이미 있는 기록과 내용이 같으면 건너뛰고, 다르면 나란히 보여 드려 고르게 합니다(위의 '덮어쓰기'를 켜면 묻지 않고 바꿉니다).</p>${ask.length ? askTable(ask) : ''}</section>`;
  }
  /* 이미 내용이 있는 기록과 케어포 기록이 다를 때 나란히 보여 주고 고르게 한다. pairs: [{old, rec, key}] → 새것으로 바꾼 건수 */
  function compare(pairs) {
    return new Promise((done) => {
      let dlg = document.getElementById('dlg'); if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'dlg'; dlg.setAttribute('aria-labelledby', 'dlg-title'); document.body.appendChild(dlg); }
      const N = LTC.notes, nm = (p) => ((p.key === 'snotes' ? store.data.staff : store.data.clients).find((y) => y.id === p.old.clientId) || {}).name || '';
      const show = (r) => { const T = N.TYPES[r.type], rows = [[r.score !== undefined ? '점수' : '', r.score !== undefined ? `${r.score}점 ${r.result || ''}` : r.result || ''], ['구분', [r.kind, r.method].filter(Boolean).join(' · ')], [T.to || '', r.to || '']].concat(T.areas ? T.areas.map((a) => [a, (r.areas || {})[a] || '']) : [], [[T.textLabel || '내용', r.text || ''], [T.action || '', r.action || '']]).filter(([k, v]) => k && v);
        return `<div class="cf-cmp">${rows.map(([k, v]) => `<p><b>${esc(k)}</b>${esc(v)}</p>`).join('') || '<p class="hint">내용 없음</p>'}</div>`; };
      dlg.className = 'big';
      dlg.innerHTML = `<form method="dialog" novalidate><div class="body"><h2 id="dlg-title">내용이 다른 기록 ${pairs.length}건 확인</h2>
        <p class="hint">이미 적어 둔 기록과 케어포 기록의 내용이 다릅니다. 견주어 보고 줄마다 고르세요. 내용이 더 많은 쪽을 먼저 골라 두었습니다. 어느 쪽을 고르든 원본 파일은 붙습니다.</p>
        <div class="scroll"><table data-sort-keep class="cf-cmptable"><thead><tr><th scope="col">이름 · 종류 · 날짜</th><th scope="col" class="l">이미 있는 기록</th><th scope="col" class="l">케어포 기록</th><th scope="col">고르기</th></tr></thead>
        <tbody>${pairs.map((p, i) => `<tr><td class="nw">${esc(nm(p))}<br>${esc(N.TYPES[p.old.type].label)}<br>${esc(p.old.date)}</td><td class="l">${show(p.old)}</td><td class="l">${show(p.rec)}</td><td>${LTC.ui.select([['old', '기존 것 두기'], ['new', '케어포 것으로 바꾸기']], F.sizeOf(p.rec) > F.sizeOf(p.old) ? 'new' : 'old', { name: `c${i}` })}</td></tr>`).join('')}</tbody></table></div></div>
        <div class="foot"><button type="button" class="btn" id="nt-cancel">모두 기존 것 두기</button><button type="submit" class="btn main">고른 대로 넣기</button></div></form>`;
      const form = dlg.querySelector('form'), end = (pick) => { let n = 0; pairs.forEach((p, i) => { const v = pick(i); if (v === 'new') n += 1; const got = F.choose(store.data[p.key], p, v); store.data[p.key] = got.list; if (v === 'new' && p.key === 'notes') { const c = store.data.clients.find((y) => y.id === got.rec.clientId); if (c) N.touchFlow(c, got.rec); } }); dlg.close(); done(n); };
      form.addEventListener('click', (e) => { if (e.target.id === 'nt-cancel') end(() => 'old'); });
      form.addEventListener('submit', (e) => { e.preventDefault(); end((i) => form.elements.namedItem(`c${i}`).value); });
      dlg.addEventListener('cancel', (e) => e.preventDefault(), { once: true });
      dlg.showModal();
    });
  }
  /* 같은 달 급여대장을 여러 번 받았으면 나중 것 하나만, 달 차례로 */
  const ledgers = () => { const by = new Map(); more.filter((x) => x.kind === 'ledger').forEach((x) => by.set((M.readWages(x.rows.slice(0, 6)) || {}).ym || x.name, x)); return [...by].sort((a, b) => a[0].localeCompare(b[0])).map((x) => x[1]); };
  const monthText = (ym) => `${ym.slice(0, 4)}년 ${Number(ym.slice(5))}월`;
  function moreSection(x) {
    let body = '';
    if (x.kind === 'pays') { const p = LTC.payproof.read(x.rows); body = `입금 ${LTC.fmt(p.length)}건(${LTC.ui.won(p.reduce((a, y) => a + y.amount, 0))})을 읽었습니다. 바로 넣지 않고 ‘케어포 입금 확인’에 올려 둡니다. 거기서 통장내역·급여대장과 견주어 본 뒤, 확인하고 저장한 것만 입금으로 들어갑니다.`; }
    else if (x.kind === 'ledger') { if (x !== ledgers().slice(-1)[0]) return ''; const ws = ledgers().map((y) => M.readWages(y.rows)).filter(Boolean), it = M.readLedger(x.rows, withNew('staff')), ok = it.filter((y) => y.id); body = `${ws.length ? `<b>${monthText(ws[0].ym)}${ws.length > 1 ? `부터 ${monthText(ws[ws.length - 1].ym)}까지 ${ws.length}개월` : ''} 급여대장 ${ws.reduce((a, w) => a + w.rows.length, 0).toLocaleString()}줄</b>을 지급·공제·기관부담금 항목까지 모두 보관합니다. ${ws.some((w) => w.off.length) ? `파일의 합계 줄과 다른 달이 있습니다: ${ws.filter((w) => w.off.length).map((w) => monthText(w.ym)).join(', ')}. ` : '달마다 파일의 합계 줄과 같은지 확인했습니다. '}‘지난 급여대장’에서 달마다, 직원마다 볼 수 있습니다. 2025년까지의 지난 근로계약도 이어서 정리합니다.<br>` : ''}가장 최근 달에서 직원 ${ok.length}명의 4대보험 가입 여부(국민연금 ${ok.filter((y) => y.ins.np).length}명, 건강보험 ${ok.filter((y) => y.ins.hi).length}명, 고용보험 ${ok.filter((y) => y.ins.ei).length}명, 산재보험 ${ok.filter((y) => y.ins.wc).length}명)와 급여 계좌 ${ok.filter((y) => y.account).length}건을 넣습니다. 그 달 급여에서 뗀 보험료가 있으면 가입으로 봅니다.${names(it.filter((y) => !y.id).map((y) => y.name))}`; }
    else { const it = M.readNotes(x.kind, x.rows, withNew('client'), withNew('staff')), ok = it.filter((y) => y.id); body = `${ok.length}명의 기록 ${ok.reduce((a, y) => a + y.recs.length, 0)}건을 넣습니다. 케어포 현황 파일에는 작성한 날짜${x.kind === 'assess' ? '와 점수' : ''}만 있어 내용은 비워 둡니다. 같은 날짜의 기록이 이미 있으면 건너뜁니다.${names(it.filter((y) => !y.id).map((y) => y.name))}`; }
    return `<section class="dcard cf-sec"><h3>${MORE[x.kind]}</h3><p class="cf-sum">${body}</p></section>`;
  }
  const { app, bar, esc, start, render, toast, link } = LTC.ui;
  const LABEL = { clients: '수급자 목록', staff: '직원목록' };
  let found = { clients: null, staff: null }, skipped = [], over = false, inactive = true, lists = [], done = null;
  const ctx = () => ({ ym: LTC.ui.ym, rates: LTC.ratesFor(LTC.ui.ym, store.data.rateOverrides), templates: store.data.templates });
  const pick = (list) => list.filter((x) => inactive || x.active);
  const brings = (x, kind) => (kind === 'clients'
    ? [x.item.client.grade && '등급', x.item.client.copay && '본인부담', x.extra.birth && '생년월일', x.extra.tel && '연락처', x.extra.addr && '주소', x.extra.certFrom && `인정기간${x.more.certs.length > 1 ? ` ${new Set(x.more.certs.map((t) => t.from)).size}건` : ''}`, x.extra.guardian && '보호자', x.extra.sex && '성별', x.extra.keeperName && '담당 사회복지사', x.extra.sick && '주요 질환', x.extra.billTo && '청구지', (x.extra.memo || x.extra.guardianMemo) && '비고', x.flow.service && '급여개시일', x.flow.end && '계약해지일']
    : [x.item.staff.job && '직종', x.item.staff.join && '입사일', x.item.staff.leave && '퇴사일', x.item.staff.birth && '생년월', x.item.staff.slipPhone && '휴대전화', x.item.staff.address && '주소', x.flow.health && '건강검진일', x.extra.sex && '성별', x.extra.licNo && '자격증', x.extra.insAt && '4대보험 취득·상실일', x.extra.memo && '비고']).filter(Boolean).join(', ');

  /* 올린 수급자 목록에 없는 이용 중 수급자. 저절로 종결하지 않고 보여 주기만 한다 */
  function gone() {
    if (!found.clients) return ''; const F = LTC.clientFlow, ids = new Set(found.clients.map((x) => x.old && (x.old.id || x.old)).filter(Boolean)), names = new Set(found.clients.map((x) => x.name)), l = store.data.clients.filter((c) => c.name && !F.ended(c) && !ids.has(c.id) && !names.has(c.name));
    return l.length ? `<section class="dcard cf-sec"><h3>파일에 없는 이용 중 수급자 ${l.length}명</h3><p class="cf-sum">급여가 끝난 분이면 이름을 눌러 종결로 바꾸세요. 여기에서 저절로 지우거나 종결하지 않습니다.</p><p>${l.map((c) => `<a href="${link('clients')}?sel=${encodeURIComponent(c.id)}">${esc(c.name)}</a>`).join(', ')}</p></section>` : '';
  }
  function section(kind) {
    const list = found[kind];
    if (!list) return '';
    const use = pick(list), add = use.filter((x) => !x.old).length, fix = use.length - add, skip = list.length - use.length;
    return `<section class="dcard cf-sec"><h3>${LABEL[kind]} · ${list.length}명</h3>
      <p class="cf-sum"><span class="pill ok">새로 추가 ${add}명</span> <span class="pill warn">이미 있어 채움 ${fix}명</span>${skip ? ` <span class="pill gray">건너뜀 ${skip}명</span>` : ''}</p>
      <div class="scroll cf-scroll"><table><thead><tr><th scope="col">이름</th><th scope="col">처리</th><th scope="col">가져오는 항목</th><th scope="col">확인할 점</th></tr></thead>
      <tbody>${list.map((x) => { const on = inactive || x.active; return `<tr${on ? '' : ' class="cf-off"'}><th scope="row" class="nw">${esc(x.name)}</th><td class="nw">${!on ? `<span class="pill gray">건너뜀</span>` : x.old ? '<span class="pill warn">이미 있음</span>' : '<span class="pill ok">새로 추가</span>'}${x.active ? '' : `<span class="sub">${kind === 'clients' ? '이용 종료' : '퇴사'}</span>`}</td><td>${esc(brings(x, kind))}</td><td class="hint">${esc(x.notes.join(' '))}</td></tr>`; }).join('')}</tbody></table></div></section>`;
  }

  start(() => {
    const any = found.clients || found.staff || more.length || forms.length, n = ['clients', 'staff'].reduce((a, k) => a + (found[k] ? pick(found[k]).length : 0), 0);
    const LISTS = [['수급자 목록', '이름, 등급, 생년월일, 보호자, 급여개시일'], ['직원목록', '직종, 입사일, 자격증, 건강검진일'], ['급여대장', '달마다 지급·공제 합계'], ['본인부담금 입금내역', '통장내역과 견줄 입금 자료']], PAPERS = [['낙상위험도, 욕창위험도, 인지기능평가', '점수와 결과'], ['욕구사정 평가지', '기초평가 내용'], ['급여제공계획', '계획 내용과 작성일, 인정 유효기간'], ['급여제공 결과평가', '평가 내용'], ['방문상담일지, 직원변경 상담일지', '상담 내용'], ['업무수행일지', '업무수행일지 내용'], ['요양보호사 상담일지', '직원상담 내용']];
    const guide = `<table class="bd v2 lk" data-sort-keep><thead><tr><th scope="col">파일</th><th scope="col">받는 방법</th><th scope="col">채워지는 것</th></tr></thead><tbody>${LISTS.map((x) => [x[0], '목록 화면에서 엑셀 내려받기', x[1]]).concat(PAPERS.map((x) => [x[0], '인쇄 단추에서 엑셀', x[1]])).map((x) => `<tr><th scope="row">${x[0]}</th><td>${x[1]}</td><td class="l">${x[2]}</td></tr>`).join('')}</tbody></table>`;
    const HELP = `<ul><li>케어포에서 엑셀로 받은 파일을 그대로 올립니다. 미리보기를 확인하고 ‘옮겨 오기’를 누르면 저장됩니다.</li><li>인정번호는 전체를, 직원 생년월일은 월까지만 저장하고 주민등록번호는 저장하지 않습니다.</li><li>방문 일정과 청구 실적은 케어포 파일에 없으니 <a href="${link('nhis')}">공단 자료 올리기</a>에서 넣으세요.</li><li>본인부담금 입금내역은 통장내역과 견주어 확인한 뒤에만 저장합니다.</li><li>‘덮어쓰기’를 끄면 이미 적어 둔 내용은 그대로 두고 빈 칸만 채웁니다.</li></ul>`;
    app.innerHTML = `${bar('시스템 옮겨 오기', `<a class="btn" href="${link('nhis')}">공단 자료 올리기</a>`)}
      <div class="drop big line1"><p class="strong">예전 프로그램에서 받은 엑셀 파일을 <span class="w-pc">여기에 끌어다 놓으세요</span><span class="w-ph">골라 올리세요</span></p><p class="hint">여러 파일이나 압축파일을 한꺼번에 올려도 됩니다. 어떤 파일인지는 자동으로 알아봅니다. 파일은 이 컴퓨터에서만 읽습니다.</p><button type="button" class="btn main" id="cf-pick">파일 고르기</button><input type="file" id="cf-file" data-zip="own" accept=".xlsx,.xls,.csv,.zip,.pdf,.jpg,.jpeg,.png" multiple hidden></div>
      <section class="dcard pk-in"><div><h3>첨부서류 한꺼번에 넣기</h3><p class="hint">인정서, 이용계획서, 급여확인서, 범죄경력, 건강검진, 근로계약서, 자격증 파일이 든 폴더나 압축파일을 고르세요. 파일 이름의 이름, 서류, 날짜를 읽어 사람마다 붙입니다.</p></div><span class="actions"><button type="button" class="btn main w-pc" id="pk-dir">폴더 고르기</button><button type="button" class="btn" id="pk-zip">압축파일 고르기</button></span><input type="file" id="pk-d" webkitdirectory multiple hidden><input type="file" id="pk-z" data-zip="own" accept=".zip,.pdf,.jpg,.jpeg,.png" multiple hidden></section>
      <div class="up-opt"><label class="check"><input type="checkbox" id="cf-over"${over ? ' checked' : ''}> 이미 등록된 사람도 이 자료로 덮어쓰기</label><label class="check"><input type="checkbox" id="cf-inactive"${inactive ? ' checked' : ''}> 이용이 끝난 수급자와 퇴사한 직원도 옮겨 오기</label>${LTC.ui.help(HELP)}</div>
      ${skipped.length ? `<ul class="cl-todo"><li class="warn">알아보지 못한 파일: ${esc(skipped.join(', '))}. 위 안내에 적힌 파일만 옮길 수 있습니다.</li></ul>` : ''}
      ${done ? `<ul class="cl-todo"><li>${esc(done)} <a href="${link('clients')}">수급자 관리</a> · <a href="${link('staff')}">직원 관리</a>에서 확인하세요.${proof ? ` <a class="btn" href="${link('copay?v=proof')}">케어포 입금 확인 ${LTC.fmt(proof)}건</a>` : ''}${wageIn ? ` <a class="btn" href="${link('pays?v=deal')}">지난 근로계약 정리</a>` : ''}</li></ul>` : ''}
      ${any ? `<section class="dcard"><div class="actions"><button type="button" class="btn main" id="cf-go"${n || more.length || forms.length ? '' : ' disabled'}>${n ? `${n}명 ` : ''}옮겨 오기</button><button type="button" class="btn" id="cf-clear">닫기</button></div></section>` : LTC.ui.upLog.html('carefor', guide)}
      ${section('clients')}${gone()}${section('staff')}${more.map(moreSection).join('')}${formSection()}`;
  });

  async function read(files) {
    if (LTC.signsUI) { const s = await LTC.signsUI.split(files); if (s.signs.length) { LTC.signsUI.open(s.signs); files = s.rest; if (!files.length) return; } }
    { const s = await LTC.attachUI.split(files); if (s.pack.length) { LTC.attachUI.open(s.pack, s.odd, () => render()); files = s.rest; if (!files.length) return; } }   // 이름_서류_날짜로 된 첨부서류는 사람마다 나눠 넣는 창으로
    skipped = []; done = null; const lost = []; let bare = 0;   // bare: 날짜만 있는 현황·내역 목록. 읽지도 보여 주지도 않는다
    /* 압축파일은 안의 엑셀 파일을 모두 꺼내 함께 읽는다 */
    { const all = []; for (const file of files) { if (/\.zip$/i.test(file.name) && LTC.pdfText) { try { const list = (await LTC.pdfText.zipList(file)).filter((z) => /\.(xlsx?|csv)$/i.test(z.name) && !/^서명없는/.test(z.name)); for (const z of list) all.push(new File([await z.bytes()], z.name)); if (!list.length) skipped.push(file.name + ' (엑셀 파일 없음)'); } catch (err) { skipped.push(file.name + ' (압축파일을 열지 못함)'); } } else all.push(file); } files = all; }
    for (const file of files) {
      if (!/\.(xlsx?|csv)$/i.test(file.name)) { if (LTC.up.inside) skipped.push(file.name); else lost.push(file); continue; }   // 서류 파일은 글자를 읽는 자료 올리기 창으로
      try {
        const buf = await file.arrayBuffer(), sheets = LTC.xlsRead && LTC.xlsRead.isXls(buf) ? LTC.xlsRead.read(buf) : await LTC.sheet.readSheets(buf);
        const U = LTC.careforDuty, got = [], bad = sheets.filter((s) => { if (U.kindOf(s.rows) === 'list') return false; const r = F.readSheet(s.rows); if (r) got.push(r); return !r && (U.kindOf(s.rows) || F.kindOf(s.rows)); }).length;
        if (bad && got.length) skipped.push(`${file.name} (이름이나 날짜가 없는 ${bad}장)`);
        if (got.length) { got.forEach((x) => { x.src = file; }); const keyOf = (x) => [x.kind, x.no || x.name, x.rec.date, x.rec.kind || '', x.rec.to || '', x.kind === 'plan' || x.kind === 'review' ? x.rec.text || '' : ''].join('|'), have = new Set(forms.map(keyOf)); forms = forms.concat(got.filter((x) => !have.has(keyOf(x)))); continue; }
        const extra = sheets.map((s) => [M.kindOf(s.rows), s.rows]).find(([k]) => k);
        if (!extra && sheets.some((s) => U.kindOf(s.rows) === 'list') || extra && ['consult', 'duty', 'assess', 'talk'].includes(extra[0])) { bare += 1; continue; }
        if (extra) { more = more.filter((x) => !(x.kind === extra[0] && x.name === file.name)).concat({ kind: extra[0], rows: extra[1], name: file.name }); continue; }
        const hit = sheets.map((s) => [K.kindOf(s.rows), s.rows]).find(([k]) => k);
        if (!hit) { if (LTC.up.inside) skipped.push(file.name); else lost.push(file); continue; }
        if (hit[0] === 'clients') { lists = lists.filter((x) => x.name !== file.name).concat({ name: file.name, list: K.readClients(hit[1], store.data.clients) }); found.clients = K.joinClients(lists.map((x) => x.list)); } else found.staff = K.readStaff(hit[1], store.data.staff, ctx());
      } catch (err) { skipped.push(file.name + (err.friendly ? ` (${err.message})` : '')); }
    }
    render(); LTC.up.other(lost); if (bare && bare === files.length) toast('날짜만 있는 현황·내역 목록이라 넣을 내용이 없습니다. 상담일지나 평가지를 내용까지 받은 파일을 올려 주세요.');
  }

  app.addEventListener('click', async (e) => {
    const t = e.target;
    if (t.id === 'pk-dir' || t.id === 'pk-zip') { const f = document.getElementById(t.id === 'pk-dir' ? 'pk-d' : 'pk-z'); f.value = ''; f.click(); return; }
    if (t.id === 'cf-pick') { const f = document.getElementById('cf-file'); f.value = ''; f.click(); return; }
    if (t.id === 'cf-clear') { found = { clients: null, staff: null }; lists = []; more = []; forms = []; choice = {}; skipped = []; render(); return; }
    if (t.id !== 'cf-go') return;
    const parts = [];
    if (found.clients) { const r = K.applyClients(store.data.clients, pick(found.clients), store.id, over); store.data.clients = r.list; parts.push(`수급자 ${r.add}명 추가, ${r.fix}명 채움`); }
    if (LTC.terms) LTC.terms.rebuild(store.data, new Date().toISOString().slice(0, 10));
    if (found.staff) { const r = K.applyStaff(store.data.staff, pick(found.staff), store.id, over, LTC.ui.ym); store.data.staff = r.list; parts.push(`직원 ${r.add}명 추가, ${r.fix}명 채움`); }
    if (found.clients || found.staff) K.linkKeepers(store.data);
    const wages = ledgers(), saves = []; let wn = 0;
    if (wages.length && LTC.arch) { const who = M.wageWho(store.data.staff); wages.forEach((x) => { const w = M.readWages(x.rows); if (!w || !w.rows.length) return; w.rows.forEach((r) => { r.id = who(r); r.b = r.b.slice(0, 7); }); saves.push(LTC.arch.put('wage', w.ym, w.rows, M.wageSum(w.rows))); wn += 1; }); wageIn = wn; if (wn) parts.push(`급여대장 ${wn}개월 보관`); }
    more.filter((x) => x.kind !== 'ledger' || x === wages[wages.length - 1]).forEach((x) => {
      if (x.kind === 'pays') { const box = store.data.payProof = store.data.payProof || { rows: [] }, had = new Set(box.rows.map((r) => r.key)); Object.values(store.data.months).forEach((m) => ((m.copay || {}).pays || []).forEach((p) => { if (p.cf) had.add(p.cf); })); const all = LTC.payproof.read(x.rows), add = all.filter((r) => !had.has(r.key)); box.rows = box.rows.concat(add); proof = box.rows.length; parts.push(`입금 확인할 것 ${LTC.fmt(add.length)}건${all.length > add.length ? `, ${LTC.fmt(all.length - add.length)}건은 이미 있음` : ''}`); }
      else if (x.kind === 'ledger') { const r = M.applyLedger(store.data.staff, M.readLedger(x.rows, store.data.staff), over); store.data.staff = r.list; parts.push(`4대보험·계좌 ${r.fix}명`); }
      else { const key = x.kind === 'talk' ? 'snotes' : 'notes'; const r = M.applyNotes(Array.isArray(store.data[key]) ? store.data[key] : [], M.readNotes(x.kind, x.rows, store.data.clients, store.data.staff), store.id); store.data[key] = r.list; parts.push(`${MORE[x.kind].replace(' 현황', '')} ${r.add}건 추가${r.dup ? `, ${r.dup}건은 이미 있음` : ''}`); }
    });
    const was = { notes: store.data.notes, snotes: store.data.snotes }; let full = false;
    if (forms.length) {
      settle();
      const FS = LTC.cloud && LTC.cloud.files, srcs = [...new Set(forms.map((x) => x.src).filter(Boolean))]; let kept = 0, lost = 0;
      if (FS && FS.on) {
        t.disabled = true; toast(`원본 파일 ${srcs.length}개를 서버에 올리는 중입니다…`);
        const one = async (f) => {
          try {
            const buf = await f.arrayBuffer(); if (buf.byteLength > 20 * 1024 * 1024) { lost += 1; return; }
            const hex = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-1', buf))).map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 24);
            const ext = (/\.([A-Za-z0-9]{1,5})$/.exec(f.name) || ['', 'xls'])[1].toLowerCase(), path = `carefor/${hex}.${ext}`; // 같은 파일을 다시 올리면 같은 자리에 덮인다
            const r = await FS.put(path, new Blob([buf]), 'application/vnd.ms-excel');
            if (r.ok) { kept += 1; forms.forEach((x) => { if (x.src === f) x.rec.file = { path, name: f.name, size: buf.byteLength }; }); } else lost += 1;
          } catch (err) { lost += 1; }
        };
        // 여섯 개씩 나란히 올리고, 얼마나 올렸는지 알린다
        const line = srcs.slice(), say2 = () => { t.textContent = `원본 파일 올리는 중 ${srcs.length - line.length}/${srcs.length}`; }; await Promise.all(Array.from({ length: 6 }, async () => { while (line.length) { const f = line.shift(); say2(); await one(f); } }));
      }
      const fileSay = FS && FS.on ? (lost ? `(엑셀 원본 보관: ${kept}개 됨, ${lost}개 안 됨. 기록 내용에는 영향 없음)` : `(엑셀 원본 ${kept}개도 서버에 보관)`) : '';
      const say = (r) => `${r.add}건 추가${r.fill ? `, ${r.fill}건 내용 채움` : ''}${r.named ? `, ${r.named}건 작성자 채움` : ''}${r.dup ? `, ${r.dup}건은 이미 있음` : ''}${r.filed ? `(그중 ${r.filed}건에 원본 파일 붙임)` : ''}`;
      const cl = forms.filter((x) => x.kind !== 'talk'), st = forms.filter((x) => x.kind === 'talk');
      const pairs = [];
      /* 급여제공계획 머리글의 인정유효기간·등급·발행번호를 인정 이력에 더한다 */
      { const T2 = LTC.terms, day0 = new Date().toISOString().slice(0, 10), by = new Map(); if (T2) cl.filter((x) => x.cert).forEach((x) => { const id = F.match(x, store.data.clients, []).clientId; if (id) by.set(id, (by.get(id) || new Map()).set(JSON.stringify(x.cert), x.cert)); });
        by.forEach((m, id) => { const c = store.data.clients.find((y) => y.id === id), have = T2.list(c, 'grade'), l = [...m.values()].filter((t) => { const h = have.find((y) => y.from === t.from); return !h || T2.rank(h.src) <= 1 || (t.seq && !h.seq && h.grade === t.grade); }).map((t) => { const h = have.find((y) => y.from === t.from); return h && T2.rank(h.src) > 1 ? Object.assign({}, h, { seq: t.seq }) : Object.assign({}, t, { src: '케어포 급여제공계획' }); }); if (l.length) T2.add(c, 'grade', l, day0); }); }
      if (cl.length) { const r = F.apply(Array.isArray(store.data.notes) ? store.data.notes : [], cl, store.data.clients, store.data.staff, store.id, over, true); r.pairs.forEach((p) => pairs.push(Object.assign(p, { key: 'notes' }))); store.data.notes = r.list; r.touched.forEach((rec) => { const c = store.data.clients.find((y) => y.id === rec.clientId); if (c) LTC.notes.touchFlow(c, rec); }); parts.push(`수급자 기록 ${say(r)}`); }
      if (st.length) { const r = F.apply(Array.isArray(store.data.snotes) ? store.data.snotes : [], st, store.data.staff, store.data.staff, store.id, over, true); r.pairs.forEach((p) => pairs.push(Object.assign(p, { key: 'snotes' }))); store.data.snotes = r.list; parts.push(`직원 상담 ${say(r)}`); }
      if (pairs.length) { const n = await compare(pairs); parts.push(`내용이 다른 ${pairs.length}건 가운데 ${n}건을 케어포 것으로 바꿈`); }
      if (fileSay) parts.push(fileSay);
    }
    if (saves.length) { t.disabled = true; toast('급여대장을 보관하는 중입니다…'); await Promise.all(saves); if (LTC.dealsMake) { const last = document.getElementById('cf-go'); if (last) last.textContent = '지난 근로계약 정리하는 중'; const r = await LTC.dealsMake(); parts.push(r.miss ? '지난 근로계약은 아직 정리하지 못함(급여대장 > 지난 근로계약을 열면 다시 합니다)' : LTC.dealsMake.text(r).replace(/\.$/, '')); } }
    LTC.ui.upLog.add('carefor', [found.clients && '수급자 목록', found.staff && '직원목록', more.length && '급여·입금 자료', forms.some((x) => x.kind !== 'talk') && '수급자 기록', forms.some((x) => x.kind === 'talk') && '직원 상담'].filter(Boolean).join(', '), (found.clients || []).length + (found.staff || []).length + forms.length, parts.join(' · ') || '새로 채운 것 없음');
    if (!store.save() && forms.length) { full = true; store.data.notes = was.notes; store.data.snotes = was.snotes; store.save(); } // 브라우저에 다 담지 못하면 기록은 넣기 전으로 되돌린다
    if (full) { t.disabled = false; toast('저장 공간이 모자라 기록은 넣지 않았습니다. 설정에서 저장 공간을 확인하세요.'); render(); return; }
    more = []; choice = {}; forms = []; found = { clients: null, staff: null }; lists = []; done = `옮겨 왔습니다: ${parts.join(' · ')}.`; render(); toast(proof ? '옮겨 왔습니다. 입금내역은 ‘케어포 입금 확인’에서 확인하고 저장하세요.' : '케어포 자료를 옮겨 왔습니다.');
  });
  app.addEventListener('change', (e) => {
    const t = e.target;
    if (t.name === 'cf-who') { choice[t.dataset.who] = t.value; render(); return; }
    if ((t.id === 'pk-d' || t.id === 'pk-z') && t.files.length) { const fs = [...t.files]; toast('파일 이름을 읽는 중입니다…'); LTC.attachUI.split(fs).then((s) => { if (s.pack.length) LTC.attachUI.open(s.pack, s.odd.concat(s.rest.map((f) => f.name)), () => render()); else toast('이름_서류_날짜로 된 파일을 찾지 못했습니다. 서류를 읽어 넣으려면 자료 올리기를 쓰세요.'); }); return; }
    if (t.id === 'cf-file' && t.files.length) { read([...t.files]); return; }
    if (t.id === 'cf-over') { over = t.checked; render(); }
    if (t.id === 'cf-inactive') { inactive = t.checked; render(); }
  });
})();
