/* 결산 화면: 세입 · 인건비 · 세출 · 전용·예비비·보조금 · 검토·출력. 표는 확인용이고 누르면 창에서 고친다.
   계산은 budget.js, 저절로 채우기는 budget-fill.js, 서식은 budget-forms.js */
(() => {
  const LTC = window.LTC, { store } = LTC, B = LTC.budget, F = LTC.budgetForms, K = LTC.kit;
  const { esc, won, render, select, toast, link } = LTC.ui, { cell, click } = K, fmt = (v) => Math.round(Number(v) || 0).toLocaleString('ko-KR');
  const sum = B.sum, gap = (v) => (v ? `<span${v < 0 ? ' class="neg"' : ''}>${B.signed(v)}원</span>` : '–'), day = (d) => esc(String(d || '').replace(/-/g, '.')) || '–';
  const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const money = (el) => { const s = String((el && el.value) || ''), v = Number(s.replace(/[^\d]/g, '')) || 0; return /^\s*[-−▲]/.test(s) ? -v : v; };
  const moneyIn = (name, v, o) => { const x = o || {}; return `<input type="text" inputmode="numeric" class="r" name="${name}" data-won value="${v || (v === 0 && x.zero) ? B.signed(v) : ''}"${x.ph ? ` placeholder="${esc(x.ph)}"` : ''}${x.label ? ` aria-label="${esc(x.label)}"` : ''} autocomplete="off">`; };
  const field = (label, html, o) => { const x = o || {}; return `<label class="f${x.full ? ' full' : ''}"><span>${label}${x.need ? ' <b class="req">*</b>' : ''}</span>${html}${x.hint ? `<small class="hint">${x.hint}</small>` : ''}</label>`; };
  const text = (name, v, o) => `<input type="text" name="${name}" value="${esc(v || '')}"${(o || {}).ph ? ` placeholder="${esc(o.ph)}"` : ''} maxlength="${(o || {}).max || 60}" autocomplete="off">`;
  // 금액 칸은 적는 대로 천 단위 쉼표를 붙인다
  document.addEventListener('change', (e) => { if (e.target.dataset && e.target.dataset.won !== undefined && e.target.value.trim()) e.target.value = B.signed(money(e.target)); });

  LTC.budgetUI = (ctx) => {
    const { f, year, biz } = ctx, bookOf = () => B.book(store.data, year(), biz()), s = { tab: 'i', kind: '' };
    const rule = () => B.ruleOf((store.data.org || {}).careNo) || 1, W = () => F.FORMS[rule()], formNo = (k) => (W()[k][0] ? `별지 ${W()[k][0]}서식` : '');
    const done = (dlg, t) => { store.save(); dlg.close(); render(); if (t) toast(t); };
    const TABS = [['i', '세입'], ['staff', '인건비'], ['o', '세출'], ['extra', '전용·예비비·보조금'], ['review', '검토·출력']];
    // 결산 첫 화면에 늘 보이는 과목. 나머지는 금액이 있을 때만 보이고 '과목 추가'로 넣는다
    const CORE = ['i112', 'i611', 'i612', 'i911', 'i1012', 'o111', 'o112', 'o113', 'o115', 'o116', 'o132', 'o133'];
    const own = { i411: 'grants', i412: 'grants', i413: 'grants', i414: 'grants', i511: 'gifts', i512: 'gifts', o811: 'reserve' };
    const source = (x, r) => { if (r.manual) return '<span class="mut">직접 적음</span>'; const a = x.from[r.key]; if (own[r.key] && B.listOf(x.b, own[r.key]).length) return '<button type="button" class="link" data-stab="extra">명세 합계</button>'; return a && r.auto ? (a[0] ? `<a href="${link(a[0])}">${a[1]}</a>` : esc(a[1])) : '<span class="mut">–</span>'; };

    function accountsView(x, side) {
      const all = x.r[side], rows = all.rows.filter((r) => CORE.includes(r.key) || r.plan.total || r.done.total || r.manual), up = side === 'i' ? '받은 비율' : '쓴 비율';
      return K.table(['관', '항', '과목', '예산액', '결산액', '증감', up, '어디서 오나'], rows.map((r) => `<tr><td>${esc(r.gwan)}</td><td>${esc(r.hang)}</td><th scope="row">${r.code} ${esc(r.name)}</th><td class="r">${r.plan.total ? won(r.plan.total) : '–'}</td>${click(`acc=${r.key}`, cell('plain', won(r.done.total)))}<td class="r">${gap(r.gap.total)}</td><td>${r.pct === null ? '–' : side === 'o' && r.pct > 100 ? cell('over', `${r.pct}%`) : `${r.pct}%`}</td><td>${source(x, r)}</td></tr>`),
        { cls: 'bgv bgv-a', foot: `<tr><th scope="row" colspan="3">${side === 'i' ? '세입' : '세출'} 합계</th><td class="r">${won(all.plan.total)}</td><td class="r">${won(all.done.total)}</td><td class="r">${gap(all.gap.total)}</td><td>${all.plan.total ? `${Math.round(all.done.total / all.plan.total * 1000) / 10}%` : '–'}</td><td></td></tr>`, hint: '증감은 예산액에서 결산액을 뺀 금액입니다. 예산보다 많으면 ▲로 적습니다. 결산액을 누르면 고칩니다.' });
    }
    function staffView(x) {
      const r = x.r, rows = r.staff.filter((p) => !s.kind || p.kind === s.kind), kind = (k) => (B.KINDS.find(([i]) => i === k) || [])[1] || '기타', foot = (name, list) => { const t = B.PAY.map((_, i) => sum(list, (p) => p.pay[i])); return `<tr><th scope="row" colspan="4">${name}</th>${t.map((v) => `<td class="r">${won(v)}</td>`).join('')}<td class="r">${won(sum(t, (v) => v))}</td></tr>`; }, loose = r.loose.some(Boolean), off = Object.values(x.b.pays || {}).filter((p) => p.off).length;
      return K.table(['직원', '직종', '구분', '직접·간접', ...B.PAY_NAME.map((n) => n.replace('퇴직금 및 퇴직적립금', '퇴직금·적립금')), '계'], rows.map((p) => `<tr><th scope="row">${p.own ? esc(p.name || '이름 없음') : K.staffLink(p.id, p.name)}</th><td>${esc(p.role) || '–'}</td><td>${kind(p.kind)}</td><td>${p.direct ? '직접' : '간접'}</td>${p.pay.map((v) => `<td class="r">${v ? won(v) : '–'}</td>`).join('')}${click(`staff=${p.id}`, cell('plain', won(sum(p.pay, (v) => v)), p.manual ? '고침' : ''))}</tr>`),
        { cls: 'bgv bgv-s', none: '이 사업에 급여 자료가 없습니다. 급여대장을 먼저 채우거나 인력 추가를 누르세요.', foot: `${foot('직접 인건비', rows.filter((p) => p.direct))}${foot('간접 인건비', rows.filter((p) => !p.direct))}${loose && !s.kind ? `<tr><th scope="row" colspan="4">직원별로 나누지 않은 돈</th>${r.loose.map((v) => `<td class="r">${v ? gap(v) : '–'}</td>`).join('')}<td class="r">${gap(sum(r.loose, (v) => v))}</td></tr>` : ''}${s.kind ? '' : `<tr><th scope="row" colspan="4">인건비 결산액</th>${B.PAY.map((k) => `<td class="r">${won(r.o.rows.find((q) => q.key === k).done.total)}</td>`).join('')}<td class="r">${won(r.labor)}</td></tr>`}`,
          hint: `<a href="${link('payroll')}">급여대장</a>과 <a href="${link('pays?v=retire')}">퇴직적립금</a>에서 저절로 들어옵니다. 두 사업을 함께 하는 직원은 일한 시간 비율로 나눕니다.${off ? ` 이 사업에서 뺀 직원 ${off}명 <button type="button" class="link" id="bg-back">다시 넣기</button>` : ''}` });
    }

    /* 전용·예비비·보조금·후원금·현금예금: 줄을 적는 명세 */
    const acc = (keys) => () => [['', '고르기']].concat((keys ? keys.map((k) => B.accountOf(k, rule())) : B.accounts('o', rule())).map((a) => [a.key, `${a.code} ${a.name}`]));
    const opts = (l) => () => [['', '고르기']].concat(l.map((v) => [v, v])), YN = () => [['', '아니오 (N)'], ['1', '예 (Y)']];
    const LIST = {
      moves: { name: '과목 전용', add: '전용 적기', no: 'moves', hint: '예산을 다른 과목으로 옮겨 쓴 것', cols: [['전용한 날', (x) => day(x.date)], ['줄인 과목 → 늘린 과목', (x) => `${esc((B.accountOf(x.from, rule()) || {}).name || '–')} → ${esc((B.accountOf(x.to, rule()) || {}).name || '–')}`], ['금액', (x) => won(x.amount)]],
        fields: [['date', '전용한 날', 'date', 1], ['amount', '금액', 'won', 1], ['from', '줄인 과목', acc(), 1], ['to', '늘린 과목', acc(), 1], ['why', '사유', 'text', 1]] },
      reserve: { name: '예비비 사용', add: '예비비 적기', no: 'reserve', hint: '합계가 예비비 결산액이 됩니다', cols: [['사용한 날', (x) => day(x.date)], ['사유', (x) => esc(x.why)], ['금액', (x) => won(x.amount)]],
        fields: [['date', '사용한 날', 'date', 1], ['amount', '금액', 'won', 1], ['why', '사유', 'text', 1], ['detail', '사용 명세', 'text'], ['note', '비고', 'text']] },
      grants: { name: '정부보조금', add: '보조금 적기', no: 'grants', hint: '합계가 보조금 결산액이 됩니다', cols: [['받은 날', (x) => day(x.date)], ['보조기관', (x) => esc(x.agency)], ['금액', (x) => won(x.amount)]],
        fields: [['date', '받은 날', 'date', 1], ['amount', '금액', 'won', 1], ['key', '과목', acc(['i411', 'i412', 'i413', 'i414']), 1], ['agency', '보조기관', 'text', 1], ['kind', '보조구분', 'text'], ['detail', '보조 명세', 'text'], ['basis', '산출기초', 'text']] },
      gifts: { name: '후원금 받은 것', add: '받은 것 적기', no: 'gifts', hint: '현금은 후원금 결산액이 됩니다', cols: [['받은 날', (x) => day(x.date)], ['후원자', (x) => `${esc(x.from || '–')}${x.goods ? ' (물품)' : ''}`], ['금액', (x) => won(x.amount)]],
        fields: [['goods', '현금·물품', () => [['', '현금'], ['1', '물품']]], ['date', '받은 날', 'date', 1], ['amount', '금액', 'won', 1], ['key', '과목', acc(['i511', 'i512']), 1], ['kind', '종류', opts(B.GIFT_KINDS), 1], ['from', '후원자', 'text', 1], ['who', '후원자 구분', opts(B.GIFT_WHO), 1], ['npo', '비영리법인 구분', opts(B.GIFT_NPO)], ['etc', '기타 내용', 'text'], ['raiser', '기부금품 모집등록', YN], ['taxed', '기부금단체', YN], ['thing', '품명', 'text'], ['qty', '수량·단위', 'text'], ['detail', '후원 용도·취지', 'text', 1], ['note', '비고', 'text']],
        show: { key: (v) => !v('goods'), thing: (v) => v('goods'), qty: (v) => v('goods'), npo: (v) => v('who') === '비영리법인', etc: (v) => v('who') === '비영리법인' && v('npo') === '기타', raiser: (v) => B.GIFT_ASK[0].includes(v('who')), taxed: (v) => B.GIFT_ASK[1].includes(v('who')) } },
      giftOuts: { name: '후원금 쓴 것', add: '쓴 것 적기', no: 'gifts', hint: '세출 과목의 재원에도 후원금을 적으세요', cols: [['쓴 날', (x) => day(x.date)], ['내용', (x) => `${esc(x.detail || '–')}${x.goods ? ' (물품)' : ''}`], ['금액', (x) => won(x.amount)]],
        fields: [['date', '쓴 날', 'date', 1], ['amount', '금액', 'won', 1], ['detail', '사용 내용', 'text', 1], ['goods', '현금·물품', () => [['', '현금'], ['1', '물품']]], ['bond', '결연후원금품', YN], ['basis', '산출기준', 'text'], ['place', '사용처', 'text'], ['qty', '수량·단위', 'text'], ['note', '비고', 'text']],
        show: { basis: (v) => !v('goods'), place: (v) => v('goods'), qty: (v) => v('goods') } },
      funds: { name: '12월 31일 현금·예금', add: '통장 적기', no: 'funds', hint: '세입에서 세출을 뺀 돈과 맞는지 봅니다', cols: [['구분', (x) => esc(x.kind)], ['금융기관', (x) => esc(x.bank || '–')], ['금액', (x) => won(x.amount)]],
        fields: [['kind', '구분', () => ['보통예금', '정기예금', '적금', '현금', '기타'].map((v) => [v, v]), 1], ['amount', '금액', 'won', 1], ['bank', '금융기관', 'text'], ['no', '계좌번호', 'text'], ['holder', '예금주', 'text'], ['note', '비고', 'text']] },
    };
    function extraView(x) {
      const card = (k) => { const L = LIST[k], rows = B.listOf(x.b, k).slice().sort((a, b) => String(a.date || '').localeCompare(String(b.date || ''))); return `<section class="dcard bgx"><h3><span>${L.name}</span><small>${[formNo(L.no), L.hint].filter(Boolean).join(' · ')}</small>${k === 'gifts' ? '<button type="button" class="btn small" id="bg-bank">전용계좌</button>' : ''}<button type="button" class="btn small" data-row="${k}|">${L.add}</button></h3>
        ${rows.length ? `<div class="scroll"><table data-nosort><thead><tr>${L.cols.map(([n], i) => `<th scope="col"${i === 2 ? ' class="r"' : ''}>${n}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr class="bgx-r" data-row="${k}|${r.id}" tabindex="0">${L.cols.map(([, t], i) => `<td${i === 2 ? ' class="r"' : ''}>${t(r) || '–'}</td>`).join('')}</tr>`).join('')}</tbody><tfoot><tr><th scope="row" colspan="2">합계</th><td class="r">${won(sum(rows, (r) => r.amount))}</td></tr></tfoot></table></div>` : '<p class="bgx-0">해당 없음</p>'}</section>`; };
      return `<div class="bgx-g">${Object.keys(LIST).map(card).join('')}</div><p class="hint bgx-h">해당하는 것만 적습니다. 적지 않은 조서는 결산서에 넣지 않고, 후원금과 현금·예금은 ‘해당 없음’으로 넣습니다. 줄을 누르면 고칩니다.</p>`;
    }

    const GO = { org: '기관 정보 넣기', plan: '예산 보기', i: '세입 보기', o: '세출 보기', staff: '인건비 보기', extra: '명세 보기' };
    function reviewView(x) {
      const { errors, notes } = x.rv, li = (e, bad) => `<li class="${bad ? 'error' : 'warn'}"><b>${bad ? '고칠 것' : '확인'}</b><span>${esc(e.text)}</span><button type="button" class="link" data-fix="${e.tab}">${GO[e.tab]}</button></li>`, forms = formsOf(x), at = x.b.done;
      const big = (side, name) => `<table data-nosort data-nonum><thead><tr><th scope="col">${name}</th><th scope="col" class="r">예산액</th><th scope="col" class="r">결산액</th><th scope="col" class="r">증감</th></tr></thead><tbody>${x.r[side].gwan.filter((g) => g.plan.total || g.done.total).map((g) => `<tr><th scope="row">${esc(g.name)}</th><td class="r">${fmt(g.plan.total)}</td><td class="r">${fmt(g.done.total)}</td><td class="r">${B.signed(g.gap.total)}</td></tr>`).join('')}</tbody><tfoot><tr><th scope="row">합계</th><td class="r">${fmt(x.r[side].plan.total)}</td><td class="r">${fmt(x.r[side].done.total)}</td><td class="r">${B.signed(x.r[side].gap.total)}</td></tr></tfoot></table>`;
      return `<div class="bgr"><div><section class="dcard"><h3>내기 전에 볼 것</h3>${errors.length || notes.length ? `<ul class="checks">${errors.map((e) => li(e, 1)).join('')}${notes.map((e) => li(e)).join('')}</ul>` : '<p class="bgr-ok">빠진 것이 없고 합계가 맞습니다.</p>'}</section>
          <section class="dcard"><h3>결산 확정</h3>${at ? `<p>${day(at.at)}에 확정했습니다. ${at.carry > 0 ? `남은 돈 <b>${won(at.carry)}</b>이 ${Number(year()) + 1}년 전년도이월금으로 들어갑니다.` : '다음 해로 넘어갈 남은 돈은 없습니다.'}</p>${at.carry !== x.r.carry ? `<p class="neg">확정한 뒤 금액이 바뀌었습니다. 지금 남은 돈은 ${won(x.r.carry)}입니다. 다시 확정하세요.</p>` : ''}<div class="actions"><button type="button" class="btn" id="bg-close">다시 확정</button><button type="button" class="btn danger" id="bg-open">확정 풀기</button></div>` : `<p>${x.r.carry > 0 ? `확정하면 남은 돈 <b>${won(x.r.carry)}</b>이 ${Number(year()) + 1}년 전년도이월금으로 들어갑니다.` : '남은 돈이 없어 다음 해 전년도이월금은 0원입니다.'} 확정한 뒤에도 고칠 수 있습니다.</p><div class="actions"><button type="button" class="btn main" id="bg-close"${errors.length ? ' disabled' : ''}>결산 확정</button>${errors.length ? '<span class="hint">고칠 것을 먼저 고치세요.</span>' : ''}</div>`}</section></div>
        <div><section class="dcard"><h3>관별 합계 <small>단위: 원</small></h3><div class="scroll">${big('i', '세입')}</div><div class="scroll">${big('o', '세출')}</div></section>
          <section class="dcard"><h3>결산서에 들어가는 서식</h3><div class="scroll"><table data-nosort><thead><tr><th scope="col">서식</th><th scope="col">근거</th><th scope="col"><span class="sr">보기</span></th></tr></thead><tbody>${forms.map((q) => `<tr><th scope="row">${esc(q.name)}</th><td>${(/별지 [^\]]+/.exec(q.law) || ['별지 없음'])[0]}</td><td><button type="button" class="link" data-form="${q.id}">보기</button></td></tr>`).join('')}</tbody></table></div><p class="hint">「${B.RULES[rule()].name}」 서식입니다(${B.RULES[rule()].code}하는 기관).</p></section></div></div>`;
    }

    const formsOf = (x) => F.settleForms(x.b, x.r, { org: store.data.org || {}, year: year(), biz: biz() });
    const blocked = (x) => { if (!x.rv.errors.length) return false; s.tab = 'review'; f.view = 'settle'; render(); toast(`고칠 것 ${x.rv.errors.length}건을 먼저 고치세요.`); return true; };
    function print(x, id) {
      const forms = formsOf(x), draft = x.rv.errors.length > 0;
      if (!id && blocked(x)) return;
      LTC.print.open({ title: `${year()}년 ${B.bizName(biz())} 결산서`, sign: false, start: { form: id || '' }, fields: () => [['form', '서식', (draft ? [] : [['', '전체']]).concat(forms.map((q) => [q.id, q.name]))]], jobs: (v) => forms.filter((q) => !v.form || q.id === v.form).map((q) => () => F.html(q)) });
    }
    function excel(x) { if (blocked(x)) return; LTC.ui.download(`${year()}년_${B.bizName(biz())}_결산서.xlsx`, LTC.sheet.writeBook(formsOf(x)), XLSX); }

    /* ---------- 창 ---------- */
    function openAccount(key) {
      const x = ctx.now(), side = key[0], r = x.r[side].rows.find((q) => q.key === key), i = (x.b.info || {})[key] || {}, cost = side === 'o', from = x.from[key], b0 = x.b.actual[key], word = W().word;
      const src = r.pay ? '직원별 인건비의 합입니다. 비워 두면 그 합을 씁니다.' : r.auto ? `비워 두면 저절로 채운 ${won(r.auto)}을 씁니다${from ? ` (${from[1]})` : ''}.` : '저절로 채울 자료가 없습니다. 장부의 금액을 적으세요.';
      K.win(`${r.code} ${r.name}`, `<dl class="cp-sum"><div><dt>예산액</dt><dd>${won(r.plan.total)}</dd></div><div><dt>결산액</dt><dd>${won(r.done.total)}</dd></div><div><dt>증감</dt><dd>${B.signed(r.gap.total)}원</dd></div></dl>
        <div class="grid">${field('결산액', moneyIn('amount', b0 === undefined || b0 === '' || b0 === null ? 0 : Number(b0), { ph: fmt(r.auto), zero: b0 !== undefined && b0 !== '' && b0 !== null }), { full: 1, hint: src })}</div>
        ${cost ? `<h3>이 가운데 보조금·후원금으로 쓴 돈</h3><div class="grid">${[['planAid', '예산 중 보조금'], ['doneAid', '결산 중 보조금'], ['planGift', '예산 중 후원금'], ['doneGift', '결산 중 후원금']].map(([k, l]) => field(l, moneyIn(k, i[k] || 0))).join('')}</div>${r.pay ? '' : `<h3>명세서에 적는 글</h3><div class="grid">${field(word, text('detail', i.detail, { ph: '과목 이름 아래에 덧붙일 글' }), { full: 1 })}${field(`산출${word}`, `<textarea name="basis" rows="2" maxlength="300" placeholder="예: 월 임차료 600,000원 × 12개월">${esc(i.basis || '')}</textarea>`, { full: 1 })}${field('비고', text('note', i.note), { full: 1 })}</div>`}` : ''}
        ${K.flow(from && from[0] ? K.go(from[0], from[1]) : '<span class="hint">직접 적는 과목입니다</span>', '<span>결산서</span>')}`, `${b0 !== undefined ? '<button type="button" class="btn danger" id="bg-auto">적은 금액 지우기</button>' : ''}${K.SAVE}`, (form, el, dlg) => {
        form.addEventListener('submit', () => {
          const b = bookOf(); if (el('amount').value.trim() === '') delete b.actual[key]; else b.actual[key] = money(el('amount'));
          if (cost) { const o = {}; ['planAid', 'doneAid', 'planGift', 'doneGift'].forEach((k) => { if (money(el(k))) o[k] = money(el(k)); }); ['detail', 'basis', 'note'].forEach((k) => { if (el(k) && el(k).value.trim()) o[k] = el(k).value.trim(); }); b.info = b.info || {}; if (Object.keys(o).length) b.info[key] = o; else delete b.info[key]; }
          done(dlg, '저장했습니다.');
        });
        const back = form.querySelector('#bg-auto'); if (back) back.addEventListener('click', () => { delete bookOf().actual[key]; done(dlg, '저절로 채운 금액으로 되돌렸습니다.'); });
      });
    }
    function openAdd(side) {
      const x = ctx.now(), shown = x.r[side].rows.filter((r) => CORE.includes(r.key) || r.plan.total || r.done.total || r.manual).map((r) => r.key), list = B.accounts(side, rule()).filter((a) => !shown.includes(a.key));
      K.win(`${side === 'i' ? '세입' : '세출'} 과목 추가`, `<div class="grid">${field('과목', select(list.map((a) => [a.key, `${a.gwan} › ${a.code} ${a.name}`]), (list[0] || {}).key, { name: 'key' }), { full: 1, need: 1 })}${field('결산액', moneyIn('amount', 0), { full: 1, need: 1 })}</div>`, K.SAVE, (form, el, dlg) => {
        form.addEventListener('submit', () => { if (!money(el('amount'))) { el('amount').focus(); toast('결산액을 적어 주세요.'); return; } bookOf().actual[el('key').value] = money(el('amount')); done(dlg, '과목을 넣었습니다.'); });
      });
    }
    function openStaff(id) {
      const x = ctx.now(), p = x.r.staff.find((q) => q.id === id) || { id: '', name: '', role: '', kind: 'care', direct: true, pay: [0, 0, 0, 0, 0], own: true }, was = p.was || (p.own ? null : p.pay);
      K.win(p.id ? `${p.name || '이름 없음'} 인건비` : '인력 추가', `<div class="grid">${field('이름', text('name', p.name))}${field('직종', text('role', p.role, { ph: '예: 요양보호사' }), { need: 1 })}${field('구분', select(B.KINDS, p.kind, { name: 'kind' }))}${field('직접·간접', select([['1', '직접 인건비'], ['', '간접 인건비']], p.direct ? '1' : '', { name: 'direct' }))}</div>
        <h3>${year()}년에 준 돈</h3><div class="grid">${B.PAY_NAME.map((n, i) => field(n, moneyIn(`p${i}`, p.pay[i]), was && was[i] !== p.pay[i] ? { hint: `급여 자료 ${won(was[i])}` } : {})).join('')}</div>
        ${K.flow(p.own ? '<span class="hint">직접 넣는 사람입니다</span>' : `${K.go('payroll', '급여대장')}${K.go('pays?v=retire', '퇴직적립금')}`, '<span>임직원 보수 일람표</span><span>세출 인건비</span>')}`,
      `${p.id ? `<button type="button" class="btn danger" id="bg-off">${p.own ? '지우기' : '이 사업에서 빼기'}</button>` : ''}${p.manual && !p.own ? '<button type="button" class="btn" id="bg-auto">급여 자료로 되돌리기</button>' : ''}${K.SAVE}`, (form, el, dlg) => {
        const pays = () => { const b = bookOf(); return (b.pays = b.pays || {}); };
        form.addEventListener('submit', () => { if (!el('role').value.trim()) { el('role').focus(); toast('직종을 적어 주세요.'); return; } const v = { name: el('name').value.trim(), role: el('role').value.trim(), kind: el('kind').value, direct: !!el('direct').value, pay: B.PAY.map((_, i) => money(el(`p${i}`))) };
          // 바꾼 것이 없으면 급여 자료를 그대로 따라가게 둔다
          if (p.id && !p.manual && !p.own && ['name', 'role', 'kind'].every((k) => v[k] === (p[k] || '')) && v.direct === !!p.direct && v.pay.every((n, i) => n === p.pay[i])) { dlg.close(); return; }
          pays()[p.id || store.id()] = v; done(dlg, '저장했습니다.'); });
        const on = (q, fn) => { const n = form.querySelector(q); if (n) n.addEventListener('click', fn); };
        on('#bg-auto', () => { delete pays()[p.id]; done(dlg, '급여 자료로 되돌렸습니다.'); }); on('#bg-off', async () => { if (!(await LTC.links.ask({ title: `${p.name || '이 사람'}을(를) ${p.own ? '지울까요' : '이 사업에서 뺄까요'}?`, sections: LTC.links.list('인건비를 쓰는 곳', LTC.links.REDO, ['결산 세출 인건비', '인건비 명세서']), verb: p.own ? '지우기' : '빼기' }))) return; if (p.own) delete pays()[p.id]; else pays()[p.id] = { off: true }; done(dlg, p.own ? '지웠습니다.' : '이 사업에서 뺐습니다.'); });
      });
    }
    function openRow(k, id) {
      const L = LIST[k], x = B.listOf(ctx.now().b, k).find((r) => r.id === id) || {}, y = year();
      K.win(`${L.name} ${id ? '고치기' : '적기'}`, `<div class="grid">${L.fields.map(([n, label, type, need]) => { const wide = type === 'text' && ['why', 'detail', 'basis'].includes(n); return field(label, typeof type === 'function' ? select(type(), String(x[n] || (type()[0] || [''])[0]), { name: n }) : type === 'won' ? moneyIn(n, x[n] || 0) : type === 'date' ? `<input type="date" name="${n}" value="${esc(x[n] || '')}" min="${y}-01-01" max="${y}-12-31">` : text(n, x[n], { max: wide ? 120 : 60 }), { need, full: wide }); }).join('')}</div>`,
        `${id ? '<button type="button" class="btn danger" id="bg-kill">지우기</button>' : ''}${K.SAVE}`, (form, el, dlg) => {
          const list = () => { const b = bookOf(); return (b[k] = b[k] || []); }, seen = (n) => !L.show || !L.show[n] || !!L.show[n]((q) => el(q).value), veil = () => Object.keys(L.show || {}).forEach((n) => { el(n).closest('label').hidden = !seen(n); });
          veil(); form.addEventListener('change', veil);
          form.addEventListener('submit', () => {
            const r = { id: id || store.id() }, miss = L.fields.find(([n, , type, need]) => need && seen(n) && !(type === 'won' ? money(el(n)) : el(n).value.trim()));
            if (miss) { el(miss[0]).focus(); toast(`${miss[1]} 칸을 채워 주세요.`); return; }
            if (el('date') && !el('date').value.startsWith(`${y}-`)) { el('date').focus(); toast(`${y}년 날짜를 적어 주세요.`); return; }
            L.fields.forEach(([n, , type]) => { if (!seen(n)) return; const v = type === 'won' ? money(el(n)) : el(n).value.trim(); if (v) r[n] = v; });
            if (r.from && r.from === r.to) { el('to').focus(); toast('줄인 과목과 늘린 과목이 같습니다.'); return; }
            const l = list(), at = l.findIndex((q) => q.id === id); if (at < 0) l.push(r); else l[at] = r; done(dlg, '저장했습니다.');
          });
          const kill = form.querySelector('#bg-kill'); if (kill) kill.addEventListener('click', async () => { if (!(await LTC.links.ask({ title: '이 줄을 지울까요?', sections: LTC.links.list('이 줄을 쓰는 곳', LTC.links.REDO, ['결산 부속 서류']) }))) return; bookOf()[k] = list().filter((q) => q.id !== id); done(dlg, '지웠습니다.'); });
        });
    }
    function openBank() {
      const g = ctx.now().b.giftBank || {}, L = [['bank', '금융기관'], ['no', '계좌번호'], ['holder', '예금주']];
      K.win('후원금 전용계좌', `<div class="grid">${L.map(([k, l]) => field(l, text(k, g[k]), { full: 1 })).join('')}</div><p class="hint">물품이 아닌 후원금은 이 계좌로만 받고 씁니다. 결산서에는 이 계좌의 입출금 명세를 따로 붙입니다.</p>`, K.SAVE, (form, el, dlg) => { form.addEventListener('submit', () => { const o = {}; L.forEach(([k]) => { o[k] = el(k).value.trim(); }); bookOf().giftBank = o; done(dlg, '저장했습니다.'); }); });
    }
    function openOrg() {
      const o = store.data.org;
      K.win('기관 이름과 기관기호', `<div class="grid">${field('기관 이름', text('name', o.name), { full: 1, need: 1 })}${field('장기요양기관기호', text('careNo', o.careNo, { max: 13, ph: '숫자 11자리' }), { full: 1, need: 1, hint: '3으로 시작하면 장기요양기관 규칙, 아니면 사회복지시설 규칙의 과목과 서식을 씁니다.' })}</div>${K.flow('<span class="hint">처음 넣는 곳입니다</span>', K.go('office?v=info', '기관정보'))}`, K.SAVE, (form, el, dlg) => {
        form.addEventListener('submit', () => { const c = el('careNo').value.replace(/[\s-]/g, ''); if (!el('name').value.trim()) { el('name').focus(); toast('기관 이름을 적어 주세요.'); return; } if (!/^\d{11}$/.test(c)) { el('careNo').focus(); toast('장기요양기관기호는 숫자 11자리입니다.'); return; } o.name = el('name').value.trim(); o.careNo = c; LTC.ui.renderRail(); done(dlg, '저장했습니다.'); });
      });
    }
    /* 운영비 이름마다 어느 과목, 어느 사업인지 정한다. 해가 바뀌어도 같은 이름에 그대로 쓴다 */
    function openMap() {
      const x = ctx.now(), names = x.info.names, all = [['', '비율로 나눔']].concat(x.bizList), opts = { o: B.accounts('o', rule()).filter((a) => !B.PAY.includes(a.key)), i: B.accounts('i', rule()).filter((a) => !['i112', 'i611', 'i612'].includes(a.key)) };
      K.win('운영비 과목 정하기', `<p class="hint">운영비 화면에 적은 이름마다 과목과 사업을 정합니다. ‘비율로 나눔’은 그달 급여비용의 비율로 사업마다 나눕니다.</p>${names.length ? `<div class="scroll bg-wide"><table data-nosort><thead><tr><th scope="col">이름</th><th scope="col">구분</th><th scope="col" class="r">${year()}년 금액</th><th scope="col">과목</th><th scope="col">사업</th></tr></thead><tbody>${names.map((n, i) => `<tr><th scope="row">${esc(n.name)}</th><td>${n.side === 'o' ? '나간 돈' : '기타 수입'}</td><td class="r">${won(n.amount)}</td><td>${select(opts[n.side].map((a) => [a.key, `${a.code} ${a.name}`]), n.key, { name: `k${i}`, 'aria-label': `${n.name} 과목` })}</td><td>${select(all, n.biz, { name: `b${i}`, 'aria-label': `${n.name} 사업` })}</td></tr>`).join('')}</tbody></table></div>` : `<p>${year()}년에 적은 운영비가 없습니다.</p>`}${K.flow(K.go('expenses', '운영비'), '<span>세출 결산</span>')}`, names.length ? K.SAVE : '', (form, el, dlg) => {
        form.addEventListener('submit', () => { const m = store.data.budgetMap = store.data.budgetMap || {}; names.forEach((n, i) => { const v = { key: el(`k${i}`).value, biz: el(`b${i}`).value }; if (v.key !== n.key || v.biz !== n.biz || n.set) m[`${n.side}|${n.name}`] = v; }); done(dlg, '저장했습니다.'); });
      });
    }
    async function close(x) {
      if (blocked(x)) return; bookOf().done = { at: K.today(), carry: x.r.carry, gift: x.r.carryGift }; store.save(); render(); toast(`${year()}년 ${B.bizName(biz())} 결산을 확정했습니다.`);
    }
    async function open() { if (!(await LTC.ui.ask('결산 확정을 풀까요? 다음 해 전년도이월금에 저절로 들어간 금액도 빠집니다.'))) return; delete bookOf().done; store.save(); render(); toast('확정을 풀었습니다.'); }

    // 자료가 덜 들어온 것을 점검에 더한다
    function gaps(x) {
      const i = x.info, out = [], y = Number(year()), last = String(y - 1), B0 = B.read(store.data, last, biz()), m = (l) => l.map((k) => `${Number(k.slice(5))}월`).join(', ');
      if (i.pays && i.selfDue > x.selfAll + 10) out.push({ tab: 'i', text: `본인부담금은 입금 기록 ${i.pays}건으로 채웠습니다. 모든 사업의 청구한 금액보다 ${won(i.selfDue - x.selfAll)} 적으니 빠진 입금이 있는지 보세요.` });
      if (!i.pays && i.selfDue) out.push({ tab: 'i', text: '입금 기록이 없어 본인부담금을 청구한 금액으로 채웠습니다. 받은 돈과 다르면 입금 맞추기를 먼저 하세요.' });
      if (i.noClaim.length) out.push({ tab: 'i', text: `공단 청구내역을 올리지 않은 달: ${m(i.noClaim)}. 방문 실적으로 계산한 금액입니다.` });
      if (i.bank) out.push({ tab: 'i', text: `은행 입금내역의 공단 입금은 모두 ${won(i.bank)}입니다. 모든 사업의 장기요양급여수입과 가산금수입 ${won(x.nhisAll)}과 견주어 보세요.` });
      if (i.noRetire) out.push({ tab: 'staff', text: `퇴직적립금을 넣은 기록이 없는 급여가 ${i.noRetire}건 있습니다. 그 금액은 결산에 들어가지 않았습니다.` });
      if (x.r.i.done.total && x.r.i.rows.every((r) => r.key !== 'i911' || !r.done.total) && !B0.done && Object.keys(store.data.months).some((k) => k.startsWith(last))) out.push({ tab: 'i', text: `전년도이월금이 없습니다. ${last}년 결산을 확정하면 남은 돈이 저절로 들어옵니다.` });
      return out;
    }
    function view(x) {
      const { r, rv } = x, extra = Object.keys(LIST).reduce((a, k) => a + B.listOf(x.b, k).length, 0);
      const stat = K.stats([['i', won(r.i.done.total), '세입', 'plan'], ['staff', won(r.labor), '인건비', 'payroll'], ['o', won(r.o.done.total), '세출', 'close'], ['extra', `${extra}건`, '전용·보조금 등', 'case'], ['review', rv.errors.length ? `고칠 것 ${rv.errors.length}` : rv.notes.length ? `확인 ${rv.notes.length}` : '맞음', '검토·출력', 'record']], s.tab);
      return `${stat}${s.tab === 'staff' ? staffView(x) : s.tab === 'extra' ? extraView(x) : s.tab === 'review' ? reviewView(x) : accountsView(x, s.tab)}`;
    }
    const tools = () => (s.tab === 'i' ? '<button type="button" class="btn" data-addacc="i">과목 추가</button>' : s.tab === 'o' ? '<button type="button" class="btn" data-addacc="o">과목 추가</button><button type="button" class="btn" id="bg-map">운영비 과목 정하기</button>' : s.tab === 'staff' ? `<label class="fsel${s.kind ? ' on' : ''}"><span>구분</span>${select([['', '전체']].concat(B.KINDS), s.kind, { id: 'bg-kind' })}</label><button type="button" class="btn" id="bg-man">인력 추가</button>` : '');
    const said = (x) => `남은 돈 ${B.signed(x.r.carry)}원${x.r.direct && x.target ? `, 직접인건비 ${x.r.ratio}% (기준 ${x.target}%)` : ''}`;
    const go = (tab) => { if (tab === 'org') { openOrg(); return; } if (tab === 'plan') f.view = 'plan'; else s.tab = tab; render(); };
    K.clicks({ stat: (t) => { s.tab = t; render(); }, stab: (t) => { s.tab = t; render(); }, fix: go, acc: openAccount, staff: openStaff, addacc: openAdd, form: (id) => print(ctx.now(), id), row: (v) => { const [k, id] = v.split('|'); openRow(k, id); } },
      { 'bg-bank': openBank, 'bg-map': openMap, 'bg-man': () => openStaff(''), 'bg-close': () => close(ctx.now()), 'bg-open': open, 'bg-back': () => { const b = bookOf(); Object.keys(b.pays || {}).forEach((k) => { if (b.pays[k].off) delete b.pays[k]; }); store.save(); render(); } });
    LTC.ui.app.addEventListener('change', (e) => { if (e.target.id === 'bg-kind') { s.kind = e.target.value; render(); } });
    LTC.ui.app.addEventListener('keydown', (e) => { if (e.target.matches && e.target.matches('tr.bgx-r') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.target.click(); } });
    return { view, tools, said, gaps, excel, print: (x) => print(x), openOrg, money, moneyIn, field, text, done, XLSX };
  };
})();
