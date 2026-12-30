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
      gifts: () => {
        const get = (name, list, kind) => Object.assign(table([5, 12, 14, 12, 14, 22, 14, 14], ['순번', '받은 날', kind ? '물품' : '후원금 종류', '후원자 구분', '후원자', '내역', kind ? '상당 금액' : '금액', '비고'], list, (x, i) => [String(i + 1), dot(x.date), kind ? x.thing || '' : (B.accountOf(x.key) || {}).name || '', x.who || '', x.from || '', l(x.detail), sum([x], (y) => y.amount), l(x.note)], tail(6, list, 1)), { name, title: name });
        const use = (name, list, kind) => Object.assign(table([5, 12, 30, 15, 24, 14], ['순번', '쓴 날', '사용내역', kind ? '상당 금액' : '금액', '산출기초', '비고'], list, (x, i) => [String(i + 1), dot(x.date), l(x.detail), sum([x], (y) => y.amount), l(x.basis), l(x.note)], tail(3, list, 2)), { name, title: name });
        if (!L('gifts').length && !L('giftOuts').length) return [{ widths: [5, 14, 16, 16, 18, 16, 15], head: [['순번', '받은 날', '후원금 종류', '후원자', '내역', '금액', '비고']], body: NONE(7) }];
        const acc = bank.no ? `후원금 전용계좌: ${[bank.bank, bank.no, bank.holder].filter(Boolean).join(' ')}` : '';
        return [Object.assign(get('후원금(금전) 수입명세서', cash('gifts')), { note: acc }), use('후원금(금전) 사용명세서', cash('giftOuts'))].concat(goods('gifts').length || goods('giftOuts').length ? [get('후원품(물품) 수입명세서', goods('gifts'), 1), use('후원품(물품) 사용명세서', goods('giftOuts'), 1)] : []);
      },
      work: () => [costs(work, F.word)],
      cost: () => { const kinds = Array.from(new Set(other.map((x) => x.gwan))); return (kinds.length ? kinds : ['기타']).map((k) => Object.assign(costs(other.filter((x) => x.gwan === k), F.word), { name: `${k} ${F.cost[1]}`, title: `(${k}) ${F.cost[1]}` })); },
      funds: () => [Object.assign(L('funds').length ? { widths: [16, 22, 24, 16, 18, 14], head: [['구분', '금융기관', '계좌번호', '예금주', '금액', '비고']], body: L('funds').map((x) => [[x.kind || '', x.bank || '', x.no || '', x.holder || '', sum([x], (y) => y.amount), l(x.note)]]).concat([[tail(4, L('funds'), 1)]]) } : { widths: [16, 22, 24, 16, 18, 14], head: [['구분', '금융기관', '계좌번호', '예금주', '금액', '비고']], body: NONE(6) }, { left: `${left} · ${end} 기준` })],
    };
    return [Object.assign(totals(r), { law: '', left })].concat(F.order.flatMap((k) => make[k]().map((f, i) => Object.assign({ id: i ? `${k}${i}` : k, tab: k, title: F[k][1], name: F[k][1], law: F[k][0] ? `■ ${law} [별지 ${F[k][0]}서식]` : '', left }, f))));
  }

  /* 예산서: 세입과 세출 한 장씩. v 이번 예산, prev 견주는 예산(추경은 기정예산, 본예산은 지난해 예산), o {org, year, biz, rule} */
  function planForms(v, prev, o) {
    const F = FORMS[o.rule || 1], again = !!v.round, left = [`${String(o.org.name || '').trim()}${o.org.careNo ? ` (${o.org.careNo})` : ''}`, B.projectOf(o.biz), `${o.year}년 ${v.name}`, v.date ? `확정일 ${dot(v.date)}` : ''].filter(Boolean).join(' · '), val = (p, k) => sum([k], () => ((p || {}).plan || {})[k]);
    return [['i', '세입'], ['o', '세출']].map(([side, name]) => {
      // 없앤 과목도 기정예산에 금액이 있으면 남겨 전액 줄어든 것으로 보인다
      const rows = B.ALL.filter((a) => a.side === side && (val(v, a.key) || val(prev, a.key))).map((a) => Object.assign(B.accountOf(a.key, o.rule), { was: val(prev, a.key), now: val(v, a.key), why: (v.whys || {})[a.key] || '' })), group = (list, k) => Array.from(new Set(list.map((r) => r[k])));
      const end = (label, cs, list) => { const w = sum(list, (r) => r.was), n = sum(list, (r) => r.now); return [b(label, { cs }), b(w), b(n), b(n - w), b('')]; };
      const body = group(rows, 'gwan').flatMap((g) => { const list = rows.filter((r) => r.gwan === g), hs = group(list, 'hang'); return hs.flatMap((h) => { const hl = list.filter((r) => r.hang === h); return hl.map((r) => [[r.gwan, r.hang, l(`${r.code} ${r.name}`), r.was, r.now, r.now - r.was, l(r.why)]]).concat(hs.length > 1 ? [[[b(g)].concat(end(`${h} 소계`, 2, hl))]] : []); }).concat([[end(`${g} 합계`, 3, list)]]); });
      return { id: side, name: `${name}${again ? '추경' : ''}예산서`, title: `${o.year}년 ${name}${again ? ` ${v.name}서` : '예산서'}`, law: `■ ${B.RULES[o.rule || 1].name} [별지 ${F.plan[0]}서식] ${F.plan[1]}`, left, land: true, widths: [15, 15, 22, 15, 15, 15, 30], head: [['관', '항', '목', again ? '기정예산액\n(가)' : '지난해 예산액\n(가)', again ? '경정예산액\n(나)' : '예산액\n(나)', '증감\n(나−가)', again ? '추경 사유' : '산출근거']], body: rows.length ? body.concat([[end(`${name} 총계`, 3, rows)]]) : NONE(7), note: again && v.why ? `추경 사유: ${v.why}` : '' };
    });
  }

  /* 종이 한 장의 글. 증감이 0보다 작으면 ▲ */
  function html(f) {
    const size = f.widths.reduce((a, v) => a + v, 0), nl = (v) => esc(v).replace(/\n/g, '<br>');
    const td = (c, tag) => { const o = c && typeof c === 'object' ? c : { v: c }, num = typeof o.v === 'number', a = o.a || (num ? 'r' : 'c'), cls = [a, o.b ? 'b' : ''].filter(Boolean).join(' '); return `<${tag}${o.cs > 1 ? ` colspan="${o.cs}"` : ''}${o.rs > 1 ? ` rowspan="${o.rs}"` : ''}${tag === 'th' ? '' : ` class="${cls}"`}>${num ? signed(o.v) : nl(o.v === undefined || o.v === null ? '' : o.v)}</${tag}>`; };
    const rows = (list, tag) => list.map((r) => `<tr>${r.map((c) => td(c, tag)).join('')}</tr>`).join('');
    return LTC.papers.sheet({ law: true, land: f.land, cls: 'bgp', body: `${f.law ? `<p class="lw">${esc(f.law)}</p>` : ''}<h1>${esc(f.title)}</h1><p class="bgp-l"><span>${esc(f.left || '')}</span><span>(단위: 원)</span></p><table><colgroup>${f.widths.map((v) => `<col style="width:${(v / size * 100).toFixed(2)}%">`).join('')}</colgroup><thead>${rows(f.head, 'th')}</thead>${f.body.map((k) => `<tbody>${rows(k, 'td')}</tbody>`).join('')}</table>${f.note ? `<p class="pp-note">${esc(f.note)}</p>` : ''}` });
  }
  LTC.budgetForms = { FORMS, settleForms, planForms, html };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
