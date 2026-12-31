/* 예산서·결산서 서식: 법정 별지를 칸의 목록으로 만든다. 인쇄(html)와 엑셀(sheet.writeBook)이 같은 칸을 쓰므로 두 결과가 늘 같다.
   화면과 무관한 순수 함수만 둔다. 칸은 글·숫자 또는 {v, cs, rs, b 굵게, a 'l'|'c'|'r'}, 묶음(rowspan이 걸리는 줄)마다 배열 하나 */
(function (root) {
  const LTC = root.LTC = root.LTC || {}, B = LTC.budget, { sum, signed } = B;
  // 규칙마다 다른 별지 번호와 이름. order는 결산보고서에 붙이는 차례
  const FORMS = {
    1: { plan: ['제1호', '세입·세출명세서'], staff: ['제2호', '임직원 보수 일람표'], moves: ['제3호', '과목 전용조서'], i: ['제4호', '세입결산서'], o: ['제5호', '세출결산서'], reserve: ['제6호', '예비비 사용조서'], grants: ['제7호', '정부보조금 명세서'], gifts: ['제8호', '후원금 수입 및 사용 결과 보고서'], work: ['제9호', '사업비 명세서'], cost: ['제10호', '비용 명세서'], funds: ['', '현금·예금 명세서'],
      order: ['staff', 'moves', 'i', 'o', 'reserve', 'grants', 'gifts', 'work', 'cost', 'funds'], aid: '보조금', on: '사용일', word: '명세' },
    2: { plan: ['제1호', '세입·세출명세서'], staff: ['제4호의2', '임직원 보수 일람표(인건비명세서)'], moves: ['제6호', '과목전용조서'], i: ['제5호의3', '세입결산서(시설용)'], o: ['제5호의4', '세출결산서(시설용)'], reserve: ['제7호', '예비비사용조서'], grants: ['제18호', '정부보조금명세서'], gifts: ['제19호', '후원금수입 및 사용결과보고서'], work: ['제21호', '사업비명세서'], cost: ['제22호', '비용명세서'], funds: ['제8호', '현금 및 예금명세서'],
      order: ['i', 'o', 'moves', 'reserve', 'funds', 'grants', 'gifts', 'staff', 'work', 'cost'], aid: '정부보조금', on: '사용일자', word: '내역' },
  };
  const b = (v, o) => Object.assign({ v, b: 1 }, o), l = (v, o) => Object.assign({ v, a: 'l' }, o), esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])), dot = (d) => String(d || '').replace(/-/g, '.');
  const NONE = (w) => [[[{ v: '해당 없음', cs: w }]]];
  const has = (x) => x.plan.total || x.done.total;

  // 결산총괄표: 왼쪽 세입, 오른쪽 세출, 관·항마다 한 줄
  function totals(r) {
    const lines = ['i', 'o'].map((s) => r[s].gwan.flatMap((g) => g.hang.filter(has).map((h) => [l(g.name), l(h.name), h.plan.total, h.done.total, h.gap.total]))), len = Math.max(lines[0].length, lines[1].length), end = (name, x) => [b(name, { cs: 2 }), b(x.plan.total), b(x.done.total), b(x.gap.total)];
    return { id: 'total', name: '결산총괄표', title: '결산총괄표', land: true, widths: [4, 14, 14, 12, 12, 12, 13, 13, 12, 12, 12], head: [[{ v: '번호', rs: 2 }, { v: '세입', cs: 5 }, { v: '세출', cs: 5 }], ['관', '항', '예산액', '결산액', '증감액', '관', '항', '예산액', '결산액', '증감액']],
      body: Array.from({ length: len }, (_, i) => [[String(i + 1)].concat(lines[0][i] || Array(5).fill(''), lines[1][i] || Array(5).fill(''))]).concat([[[b('')].concat(end('세입 합계', r.i), end('세출 합계', r.o))]]) };
  }
  // 세입·세출 결산서: 과목마다 예산·결산·증감 세 줄, 재원마다 한 칸
  function statement(side, aid) {
    const three = (labels, x, bold) => [['예산', 'plan'], ['결산', 'done'], ['증감', 'gap']].map(([name, k], i) => (i ? [] : labels.map((c) => Object.assign({ rs: 3 }, bold ? { b: 1 } : {}, c))).concat([bold ? b(name) : name], ['aid', 'own', 'gift', 'total'].map((s) => (bold ? b(x[k][s]) : x[k][s]))));
    const body = side.gwan.flatMap((g) => g.hang.flatMap((h) => h.rows.filter(has).map((r) => three([{ v: g.name }, { v: h.name }, { v: r.name }], r)).concat(has(h) ? [three([{ v: g.name }, { v: h.name }, { v: '합계' }], h, 1)] : [])).concat(has(g) ? [three([{ v: g.name }, { v: '합계', cs: 2 }], g, 1)] : []));
    return { widths: [13, 13, 13, 7, 13, 14, 13, 14], head: [[{ v: '과목', cs: 3 }, { v: '구분', rs: 2 }, { v: aid, rs: 2 }, { v: '시설부담금', rs: 2 }, { v: '후원금', rs: 2 }, { v: '계', rs: 2 }], ['관', '항', '목']], body: body.concat([three([{ v: '총계', cs: 3 }], side, 1)]) };
  }
  const HEAD = ['순번', '직종', '인건비\n구분', '성명', '급여', '각종 수당', '일용잡급', '퇴직금 및\n퇴직적립금', '사회보험\n부담금', '계'], paid = (r) => r.staff.filter((p) => sum(p.pay, (v) => v));
  const five = (rows) => { const t = B.PAY.map((_, i) => sum(rows, (p) => p.pay[i])); return t.concat(sum(t, (v) => v)); }, bold = (list) => list.map((v) => b(v));
  const person = (p, i) => [[String(i + 1), l(p.role), p.direct ? '직접비' : '간접비', p.name || ''].concat(five([p]))];
  // 임직원 보수 일람표: 직접·간접 인건비로 나눠 더한다
  const payroll = (r) => { const list = paid(r); return { land: true, widths: [5, 16, 9, 12, 13, 13, 11, 13, 13, 14], head: [HEAD], body: list.map(person).concat([[[b('소계', { rs: 3 }), b('직접 인건비 계', { cs: 3 })].concat(bold(five(list.filter((p) => p.direct)))), [b('간접 인건비 계', { cs: 3 })].concat(bold(five(list.filter((p) => !p.direct)))), [b('총 인건비 계', { cs: 3 })].concat(bold(five(list)))]]) }; };
  // 인건비 명세서: 요양보호사·사회복지사·기타로 묶어 더한다
  const payKinds = (r) => { const list = paid(r); return { id: 'kinds', name: '인건비 명세서', title: '직종별 인건비 명세서', law: '', land: true, widths: [5, 16, 9, 12, 13, 13, 11, 13, 13, 14], head: [HEAD], body: !list.length ? NONE(10) : B.KINDS.flatMap(([k, name]) => { const g = list.filter((p) => p.kind === k); return g.length ? g.map(person).concat([[[b(`${name} 계 (${g.length}명)`, { cs: 4 })].concat(bold(five(g)))]]) : []; }).concat([[[b(`합계 (${list.length}명)`, { cs: 4 })].concat(bold(five(list)))]]) }; };
  // 사업비 명세서와 비용 명세서. 금액이 없어도 붙이는 서류라 '해당 없음'으로 남긴다
  function costs(rows, word) {
    const hangs = Array.from(new Set(rows.map((r) => r.hang))), end = (name, list) => [[b(name, { cs: 2 }), b(sum(list, (r) => r.done.total)), b(''), b('')]];
    return { widths: [15, 23, 16, 32, 14], head: [['구분', word, '금액', `산출${word}`, '비고']], body: !rows.length ? NONE(5) : hangs.flatMap((h) => { const list = rows.filter((r) => r.hang === h); return list.map((r) => [[r.hang, l([r.name, r.detail].filter(Boolean).join('\n')), r.done.total, l(r.basis), l(r.note)]]).concat(hangs.length > 1 ? [end(`${h} 소계`, list)] : []); }).concat([end('합계', rows)]) };
  }
  /* 후원금 수입 및 사용 결과 보고서. 표 다섯 개가 한 장에 들어가는 서식이라, 원문의 칸 너비를 17칸으로 나누어 한 표로 만든다 */
  const GW = [46, 114, 82, 66, 70, 30, 34, 64, 68, 30, 42, 38, 22, 78, 84, 95, 56], yn = (v) => (v ? 'Y' : 'N');
  function giftForm(cash, goods, bank, o) {
    const h = (v, cs, rs) => ({ v, cs, rs, h: 1 }), cap = (v) => [[{ v, cs: 17, cap: 1 }]], c = (v, cs, a) => ({ v: v === undefined || v === null ? '' : v, cs, a }), money = (x) => sum([x], (y) => y.amount);
    const donor = (x) => [x.who || '', x.who === '비영리법인' ? x.npo || '' : '', x.who === '비영리법인' && x.npo === '기타' ? x.etc || '' : '', B.GIFT_ASK[0].includes(x.who) ? yn(x.raiser) : '', B.GIFT_ASK[1].includes(x.who) ? yn(x.taxed) : ''];
    const rows = (list, row) => (list.length ? byDate(list).map((x, i) => [row(x, String(i + 1))]) : [[[{ v: '해당 없음', cs: 17 }]]]);
    const get1 = [[h('순번', 1, 2), h('발생일', 1, 2), h('후원금\n종류', 1, 2), h('후원자\n구분', 1, 2), h('', 9), h('후원자', 1, 2), h('명세', 1, 2), h('금액', 1, 2), h('비고', 1, 2)], [h('비영리법인\n구분', 2), h('기타\n내용', 2), h('모금자 기관\n여부', 2), h('기부금단체\n여부', 3)]];
    const get2 = [[h('순번', 1, 2), h('발생일', 1, 2), h('후원품\n종류', 1, 2), h('후원자\n구분', 1, 2), h('', 5), h('후원자', 2, 2), h('명세', 2, 2), h('품명', 1, 2), h('수량/\n단위', 1, 2), h('상당\n금액', 1, 2), h('비고', 1, 2)], [h('비영리\n법인\n구분', 1), h('기타\n내용', 2), h('모금자\n기관\n여부', 1), h('기부금\n단체\n여부', 1)]];
    const use1 = [[h('순번', 1), h('사용일', 2), h('사용명세', 4), h('금액', 2), h('결연후원\n금품 여부', 3), h('산출기준', 3), h('비고', 2)]], use2 = [[h('순번', 1), h('사용일', 2), h('사용명세', 4), h('사용처', 2), h('결연후원\n금품 여부', 3), h('수량/\n단위', 2), h('상당\n금액', 1), h('비고', 2)]];
    const body = [cap('1. 후원금 수입명세서'), get1].concat(rows(cash('gifts'), (x, i) => { const d = donor(x); return [c(i, 1), c(dot(x.date), 1), c(x.kind, 1), c(d[0], 1), c(d[1], 2), c(d[2], 2), c(d[3], 2), c(d[4], 3), c(x.from, 1), c(x.detail, 1, 'l'), c(money(x), 1), c(x.note, 1, 'l')]; }),
      [cap('2. 후원품 수입명세서'), get2], rows(goods('gifts'), (x, i) => { const d = donor(x); return [c(i, 1), c(dot(x.date), 1), c(x.kind, 1), c(d[0], 1), c(d[1], 1), c(d[2], 2), c(d[3], 1), c(d[4], 1), c(x.from, 2), c(x.detail, 2, 'l'), c(x.thing, 1), c(x.qty, 1), c(money(x), 1), c(x.note, 1, 'l')]; }),
      [cap('3. 후원금 사용명세서'), use1], rows(cash('giftOuts'), (x, i) => [c(i, 1), c(dot(x.date), 2), c(x.detail, 4, 'l'), c(money(x), 2), c(yn(x.bond), 3), c(x.basis, 3, 'l'), c(x.note, 2, 'l')]),
      [cap('4. 후원품 사용명세서'), use2], rows(goods('giftOuts'), (x, i) => [c(i, 1), c(dot(x.date), 2), c(x.detail, 4, 'l'), c(x.place, 2), c(yn(x.bond), 3), c(x.qty, 2), c(money(x), 1), c(x.note, 2, 'l')]),
      [cap('5. 후원금 전용계좌'), [[h('금융기관 등의 명칭', 5), h('계좌번호', 7), h('계좌명의', 5)]], [[c(bank.bank || (bank.no ? '' : '해당 없음'), 5), c(bank.no, 7), c(bank.holder, 5)]]]);
    return { cls: 'gift', widths: GW, head: [], body, left: `${String(o.org.name || '').trim()} · 기간: ${o.year}년 1월 1일부터 ${o.year}년 12월 31일까지` };
  }
  const byDate = (list) => list.slice().sort((p, q) => String(p.date).localeCompare(String(q.date)));
  const table = (widths, head, list, row, tail) => ({ widths, head: [head], body: list.length ? byDate(list).map((x, i) => [row(x, i)]).concat(tail ? [[tail]] : []) : NONE(widths.length) });

  /* 결산서 한 벌. book: 저장된 결산, r: B.report 결과, o: {org, year, biz}. all: 해당 없는 조서도 넣는다 */
  function settleForms(book, r, o) {
    const F = FORMS[r.rule] || FORMS[1], law = B.RULES[r.rule || 1].name, L = (k) => B.listOf(book, k), spent = r.o.rows.filter((x) => x.done.total && !x.pay), work = spent.filter((x) => x.gwan === '사업비'), other = spent.filter((x) => x.gwan !== '사업비'), end = `${o.year}.12.31.`;
    const left = [`${String(o.org.name || '').trim()}${o.org.careNo ? ` (${o.org.careNo})` : ''}`, B.projectOf(o.biz), `${o.year}년`].join(' · ');
    const cash = (k) => L(k).filter((x) => !x.goods), goods = (k) => L(k).filter((x) => x.goods), bank = book.giftBank || {}, tail = (n, list, m) => [b('합계', { cs: n }), b(sum(list, (x) => x.amount))].concat(Array(m).fill(b('')));
    const make = {
      staff: () => [payroll(r), payKinds(r)],
      moves: () => (r.moves.length ? [{ widths: [9, 9, 12, 14, 13, 12, 13, 13, 12, 15], head: [[{ v: '과목', cs: 3 }].concat(['전용\n연월일', '예산액\n(1)', '전용액\n(2)', '예산현액\n(1+2=3)', '지출액\n(4)', '불용액\n(3-4)', '전용사유'].map((v) => ({ v, rs: 2 }))), ['관', '항', '목']], body: r.moves.map((t) => [[t.gwan, t.hang, t.name, t.dates.map(dot).join('\n'), t.plan, t.amount, t.ready, t.spent, t.ready - t.spent, l(t.whys.join('\n'))]]) }] : []),
      i: () => [statement(r.i, F.aid)], o: () => [statement(r.o, '보조금')],
      reserve: () => (L('reserve').length ? [table([14, 17, 28, 26, 15], [F.on, '금액', '사유', `사용${F.word}`, '비고'], L('reserve'), (x) => [dot(x.date), sum([x], (y) => y.amount), l(x.why), l(x.detail), l(x.note)])] : []),
      grants: () => (L('grants').length ? [table([13, 15, 20, 16, 16, 20], ['수령일', '보조구분', `보조${F.word}`, '금액', '보조기관', '산출기초'], L('grants'), (x) => [dot(x.date), x.kind || (B.accountOf(x.key) || {}).name || '', l(x.detail), sum([x], (y) => y.amount), x.agency, l(x.basis)])] : []),
      gifts: () => [giftForm(cash, goods, bank, o)],
      work: () => [costs(work, F.word)],
      cost: () => { const kinds = Array.from(new Set(other.map((x) => x.gwan))); return (kinds.length ? kinds : ['기타']).map((k) => Object.assign(costs(other.filter((x) => x.gwan === k), F.word), { name: `${k} ${F.cost[1]}`, title: `(${k}) ${F.cost[1]}` })); },
      funds: () => [Object.assign(L('funds').length ? { widths: [16, 22, 24, 16, 18, 14], head: [['구분', '금융기관', '계좌번호', '예금주', '금액', '비고']], body: L('funds').map((x) => [[x.kind || '', x.bank || '', x.no || '', x.holder || '', sum([x], (y) => y.amount), l(x.note)]]).concat([[tail(4, L('funds'), 1)]]) } : { widths: [16, 22, 24, 16, 18, 14], head: [['구분', '금융기관', '계좌번호', '예금주', '금액', '비고']], body: NONE(6) }, { left: `${left} · ${end} 기준` })],
    };
    return [Object.assign(totals(r), { law: '', left })].concat(F.order.flatMap((k) => make[k]().map((f, i) => Object.assign({ id: i ? `${k}${i}` : k, tab: k, title: F[k][1], name: F[k][1], law: F[k][0] ? `■ ${law} [별지 ${F[k][0]}서식]` : '', left }, f))));
  }

  /* 예산서: 세입·세출명세서(별지 제1호서식)를 세입과 세출 한 장씩, 직원별 인건비가 있으면 임직원 보수 일람표(별지 제2호서식)도 붙인다(규칙 제5조).
     별지 제1호·제2호서식의 칸은 국가법령정보센터에 있는 서식(보건복지부령 제832호)에서 확인했다. 추경은 같은 칸에 기정예산과 경정예산을 적는다
     v 이번 예산, prev 견주는 예산(추경은 기정예산, 본예산은 지난해 예산), o {org, year, biz, rule} */
  function planForms(v, prev, o) {
    const F = FORMS[o.rule || 1], again = !!v.round, law = (k) => `■ ${B.RULES[o.rule || 1].name} [별지 ${F[k][0]}서식]`, left = [`${String(o.org.name || '').trim()}${o.org.careNo ? ` (${o.org.careNo})` : ''}`, B.projectOf(o.biz), `${o.year}년 ${v.name}`, v.date ? `확정일 ${dot(v.date)}` : ''].filter(Boolean).join(' · '), val = (p, k) => sum([k], () => ((p || {}).plan || {})[k]);
    const staff = B.staffOf(v), pays = staff.length ? [Object.assign({ id: 'staff', name: '임직원 보수 일람표', title: F.staff[1], law: law('staff'), left }, payroll({ staff }))] : [];
    return [['i', '세입'], ['o', '세출']].map(([side, name]) => {
      // 없앤 과목도 기정예산에 금액이 있으면 남겨 전액 줄어든 것으로 보인다
      const rows = B.ALL.filter((a) => a.side === side && (val(v, a.key) || val(prev, a.key))).map((a) => Object.assign(B.accountOf(a.key, o.rule), { was: val(prev, a.key), now: val(v, a.key), why: B.whyOf(v, a.key) })), group = (list, k) => Array.from(new Set(list.map((r) => r[k])));
      const end = (label, cs, list) => { const w = sum(list, (r) => r.was), n = sum(list, (r) => r.now); return [b(label, { cs }), b(w), b(n), b(n - w), b('')]; };
      const body = group(rows, 'gwan').flatMap((g) => { const list = rows.filter((r) => r.gwan === g), hs = group(list, 'hang'); return hs.flatMap((h) => { const hl = list.filter((r) => r.hang === h); return hl.map((r) => [[r.gwan, r.hang, l(`${r.code} ${r.name}`), r.was, r.now, r.now - r.was, l(r.why)]]).concat(hs.length > 1 ? [[[b(g)].concat(end(`${h} 소계`, 2, hl))]] : []); }).concat([[end(`${g} 합계`, 3, list)]]); });
      return { id: side, name: `${name}${again ? '추경' : ''}예산서`, title: `${F.plan[1]}(${name})`, law: law('plan'), left, widths: [12, 12, 14, 15, 15, 15, 31], head: [[{ v: '과목', cs: 3 }, { v: again ? '기정\n예산액' : '전년도\n예산액', rs: 2 }, { v: again ? '경정\n예산액' : '당해 연도\n예산액', rs: 2 }, { v: '증감', rs: 2 }, { v: again ? '산출근거\n(추경 사유)' : '산출근거', rs: 2 }], ['관', '항', '목']], body: rows.length ? body.concat([[end(`${name} 총계`, 3, rows)]]) : NONE(7), note: again && v.why ? `추경 사유: ${v.why}` : '' };
    }).concat(pays);
  }

  /* 예산서 묶음: 표지 · 예산총칙 · 세입·세출명세서 · 임직원 보수 일람표. basis는 예산에 붙이라고 정한 조문
     (장기요양기관 규칙 제5조, 사회복지시설 규칙 제11조 제1항. 국가법령정보센터의 보건복지부령 제832호·제928호에서 확인) */
  const BASIS = { 1: { i: '제5조 제1호', o: '제5조 제1호', staff: '제5조 제2호' }, 2: { rules: '제11조 제1항 제1호', i: '제11조 제1항 제2호', o: '제11조 제1항 제2호', staff: '제11조 제1항 제5호' } };
  function planBook(v, prev, o) {
    const rule = o.rule || 1, org = o.org || {}, h = (t) => ({ v: t, h: 1 }), ti = B.total(v.plan, 'i'), to = B.total(v.plan, 'o'), name = `${o.year}년 ${v.name}`, forms = planForms(v, prev, o), row = (t, x) => [[h(t), Object.assign({ v: x === undefined || x === null ? '' : x, a: 'l' })]];
    const cover = { id: 'cover', name: '표지', title: `${name}서`, law: '', left: '', unit: '', cls: 'cover', widths: [28, 72], head: [], body: [row('기관 이름', String(org.name || '').trim()), row('장기요양기관기호', org.careNo || ''), row('사업', B.projectOf(o.biz)), row('회계연도', `${o.year}. 1. 1. ~ ${o.year}. 12. 31.`), row('세입예산 총액', B.won(ti)), row('세출예산 총액', B.won(to))].concat(v.round ? [row('추경 사유', v.why || ''), row('확정한 날', dot(v.date))] : [], [row('기관장', org.owner || ''), row('소재지', org.address || ''), row('전화', org.tel || '')]) };
    const rules = { id: 'rules', name: '예산총칙', title: '예산총칙', law: '', left: [String(org.name || '').trim(), B.projectOf(o.biz), name].filter(Boolean).join(' · '), unit: '', cls: 'rules', widths: [100], head: [], body: B.rulesOf(v, prev, o).map((t) => [[{ v: t, cap: 1, a: 'l' }]]) };
    return [cover, rules].concat(forms).map((f) => Object.assign(f, { basis: BASIS[rule][f.id] || '' }));
  }

  /* 종이 한 장의 글. 증감이 0보다 작으면 ▲ */
  function html(f) {
    const size = f.widths.reduce((a, v) => a + v, 0), nl = (v) => esc(v).replace(/\n/g, '<br>');
    const td = (c, tag) => { const o = c && typeof c === 'object' ? c : { v: c }, num = typeof o.v === 'number', a = o.a || (num ? 'r' : 'c'), cls = [a, o.b ? 'b' : '', o.h ? 'h' : '', o.cap ? 'cap' : ''].filter(Boolean).join(' '); return `<${tag}${o.cs > 1 ? ` colspan="${o.cs}"` : ''}${o.rs > 1 ? ` rowspan="${o.rs}"` : ''}${tag === 'th' ? '' : ` class="${cls}"`}>${num ? signed(o.v) : nl(o.v === undefined || o.v === null ? '' : o.v)}</${tag}>`; };
    const rows = (list, tag) => list.map((r) => `<tr>${r.map((c) => td(c, tag)).join('')}</tr>`).join('');
    return LTC.papers.sheet({ law: true, land: f.land, cls: `bgp${f.cls ? ` ${f.cls}` : ''}`, body: `${f.law ? `<p class="lw">${esc(f.law)}</p>` : ''}<h1>${esc(f.title)}</h1><p class="bgp-l"><span>${esc(f.left || '')}</span><span>${f.unit === '' ? '' : '(단위: 원)'}</span></p><table${f.head.length ? '' : ' data-nonum data-sort-keep'}><colgroup>${f.widths.map((v) => `<col style="width:${(v / size * 100).toFixed(2)}%">`).join('')}</colgroup>${f.head.length ? `<thead>${rows(f.head, 'th')}</thead>` : ''}${f.body.map((k) => `<tbody>${rows(k, 'td')}</tbody>`).join('')}</table>${f.note ? `<p class="pp-note">${esc(f.note)}</p>` : ''}` });
  }
  /* 결산보고서에 꼭 붙이는 서류 가운데 금액이 없어 빈 채로 나올 것 */
  function need(r) {
    const F = FORMS[r.rule] || FORMS[1], spent = r.o.rows.filter((x) => x.done.total && !x.pay), ok = { staff: paid(r).length > 0, i: r.i.done.total > 0, o: r.o.done.total > 0, work: spent.some((x) => x.gwan === '사업비'), cost: spent.some((x) => x.gwan !== '사업비') };
    return ['staff', 'i', 'o', 'work', 'cost'].map((k) => ({ id: k, name: F[k][1], ok: ok[k] }));
  }
  LTC.budgetForms = { need, FORMS, settleForms, planForms, planBook, html };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
