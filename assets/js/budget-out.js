/* 예산서 출력물: 희망이음 공문 첨부서류 네 가지, 통합 예산서(엑셀·인쇄), 세부 산출표.
   모두 budget-forms.js의 칸 모양({widths, head, body})으로 만들어 인쇄와 엑셀이 같다. 화면과 무관한 순수 함수만 둔다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {}, D = LTC.bdoc, B = LTC.budget, { sum, won, won2 } = D;
  const TITLES = ['예산서목록', '예산서내역', '예산총괄표', '임직원보수일람표'];
  const b = (v, o) => Object.assign({ v, b: 1 }, o), l = (v, o) => Object.assign({ v, a: 'l' }, o), h = (v, o) => Object.assign({ v, h: 1 }, o);
  const project = (d) => (d.report && String(d.report.project || '').trim()) || (D.lives(d.type) ? D.TYPES[d.type] : `재가노인복지시설 ${D.TYPES[d.type]}`);
  const groupBy = (rows, f) => { const m = new Map(); rows.forEach((r) => { const k = f(r); m.set(k, (m.get(k) || []).concat(r)); }); return Array.from(m.values()); };
  const total = (rows) => { const p = sum(rows, (r) => r.prev), a = sum(rows, (r) => r.amount); return [p, a, a - p]; };
  const SPAN = { 월: '개월', 주: '주', 연: '년' };
  // 산출근거 글. 과목 금액이 어떻게 나왔는지 줄마다 적는다
  function why(r, c) {
    if (r.removed) return [r.why]; if (r.parts) return r.parts.map((p) => p.why);
    if (r.index != null) return c.staff.filter((p) => p.direct === r.dir && p.values[r.index]).map((p) => `${p.role} (${p.direct ? '직접비' : '간접비'}) ${r.index < 3 && !p.fix ? `${won([p.base, p.allowance, Math.ceil(p.daily)][r.index])} × ${p.count}명 × ${p.months}개월 = ` : `${p.count}명 연간 `}${won(p.values[r.index])}`);
    if (r.src == null) { const self = r.cat === D.SELF; return c.groups.map((g) => (g.fix ? `전에 적은 급여수입 = ${won(self ? g.self : g.fund)}` : `${g.label} ${won2(g.unit)} × ${g.count}명 × ${g.freq}${D.stays(c.type) ? '일' : '회'} × ${g.span}${SPAN[g.period]} × ${self ? g.co : Number((100 - g.co).toFixed(2))}% = ${won(self ? g.self : g.fund)}`)); }
    return [`${r.why} = ${won(r.amount)}`];
  }
  // 과목마다 한 줄로 모은 표
  function accounts(d, c0, side) {
    const c = Object.assign({ type: d.type }, c0), rule = D.regimeOf(d), rows = (side === 'income' ? c.incoming : c.outgoing).filter((r) => r.amount || r.prev).map((r) => { const a = D.account(side, r.cat) || {}, text = D.label(side, r.cat, rule).replace(/\((직접비|간접비|비율 제외)\)$/, ''); return Object.assign({}, r, { text, code: a.code || 9999, major: a.gwan || r.major, sub: a.hang || r.sub, title: text.replace(/^\d+\s+/, '') }); }).sort((x, y) => x.code - y.code);
    return groupBy(rows, (r) => r.text).map((list) => { const [prev, amount, diff] = total(list); return { text: list[0].text, code: list[0].code, major: list[0].major, sub: list[0].sub, title: list[0].title, prev, amount, diff, why: list.flatMap((r) => why(r, c)).map((t, i) => `${i + 1}. ${t}`).join('\n') }; });
  }
  const both = (d, c) => [accounts(d, c, 'income'), accounts(d, c, 'cost')];

  // 공문 첨부서류 아래에 적는 줄. 날짜는 부르는 쪽에서 준다
  const lay = (d, o) => { const r = d.report || {}, at = (o || {}).now || ''; return { left: [String(r.number || '').trim() ? `공문제출번호 ${r.number}` : '', `출력일자 ${at.slice(0, 10)}`, `사업명 ${project(d)}`].filter(Boolean).join('　'), note: [String(r.author || '').trim() ? `출력자 ${r.author}` : '', `소속기관 ${d.name}`, `출력일시 ${at}`].filter(Boolean).join('　'), law: '', tag: 'hope' }; };
  function overview(d, c, o) {
    const s = both(d, c).map((rows) => groupBy(rows, (r) => `${r.major}/${r.sub}`)), len = Math.max(s[0].length, s[1].length), cell = (g) => (g ? [l(g[0].major), l(g[0].sub)].concat(total(g)) : ['', '', '', '', '']);
    const end = both(d, c).map((rows) => total(rows).map((v) => b(v))), was = d.kind ? '기정예산액' : '전년도예산액', now = d.kind ? '경정예산액' : '당해년도예산액';
    return Object.assign({ id: 'h2', name: TITLES[2], title: '예산총괄표', land: true, widths: [4, 14, 14, 12, 12, 12, 14, 14, 12, 12, 12], head: [[{ v: 'No.', rs: 2 }, { v: '세입', cs: 5 }, { v: '세출', cs: 5 }], ['관', '항', was, now, '증감액', '관', '항', was, now, '증감액']], body: Array.from({ length: len }, (_, i) => [[String(i + 1)].concat(cell(s[0][i]), cell(s[1][i]))]).concat([[[b('세입 합계', { cs: 3 })].concat(end[0], [b('세출 합계', { cs: 2 })], end[1])]]) }, lay(d, o));
  }
  const pct = (r) => (r.prev ? `${r.diff < 0 ? '▲' : ''}${Math.abs(r.diff * 100 / r.prev).toFixed(2)}` : '');
  function breakdown(d, c, o) {
    const body = both(d, c).flatMap((rows, i) => { const side = i ? '세출' : '세입', end = (name, cs, list, lead) => [(lead || []).concat([b(name, { cs })], total(list).map((v) => b(v)), [b(''), b('')])]; return groupBy(rows, (r) => r.major).flatMap((m) => groupBy(m, (r) => r.sub).flatMap((s) => s.map((r) => [[side, l(r.major), l(r.sub), l(r.title), r.prev, r.amount, r.diff, { v: pct(r), a: 'r' }, l(r.why)]]).concat([end(`${s[0].sub} 소계`, 2, s, [side, l(s[0].major)])])).concat([end(`${m[0].major} 소계`, 3, m, [side])])).concat([end(`${side} 소계`, 4, rows)]); });
    return Object.assign({ id: 'h1', name: TITLES[1], title: '예산서내역', land: true, widths: [5, 12, 12, 13, 12, 12, 12, 8, 40], head: [['구분', '관', '항', '목', d.kind ? '기정예산액' : '전년도예산액', d.kind ? '경정예산액' : '당해년도예산액', '증감액', '증감비율\n(%)', '산출내역']], body }, lay(d, o));
  }
  // 이름을 적은 줄이 여러 명이면 한 사람씩 나누고, 이름이 없으면 인원수로 묶어 둔다. 500명이 넘거나 인원이 소수면 묶은 채로 둔다
  function people(c) {
    const many = sum(c.staff, (p) => p.count) > 500; return c.staff.flatMap((p) => { if (many || !p.nickname || !Number.isInteger(p.count) || p.count <= 1) return [Object.assign({ who: `${p.nickname || ''}${p.count !== 1 ? (p.nickname ? ` (${p.count}명)` : `${p.count}명`) : ''}` }, p)]; return Array.from({ length: p.count }, (_, i) => Object.assign({}, p, { who: p.nickname ? `${p.nickname} ${i + 1}` : '', values: p.values.map((v) => Math.floor(v / p.count) + (i < v % p.count ? 1 : 0)) })); });
  }
  const five = (list) => { const t = [0, 1, 2, 3, 4].map((k) => sum(list, (p) => p.values[k])); return t.concat(sum(t)); };
  function payroll(d, c, o) {
    const list = people(c), end = (name, rows) => [b(name, { cs: 4 })].concat(five(rows).map((v) => b(v)));
    return Object.assign({ id: 'h3', name: TITLES[3], title: '임직원 보수 일람표', land: true, widths: [5, 16, 10, 14, 13, 13, 11, 13, 13, 14], head: [['NO.', '직종', '인건비\n구분', '성명', '급여', '각종수당', '일용잡금', '퇴직금 및\n퇴직적립금', '사회보험\n부담비용', '계']], body: list.map((p, i) => [[String(i + 1), l(p.role), p.direct ? '직접비' : '간접비', p.who].concat(five([p]))]).concat([[end('직접 인건비 계', list.filter((p) => p.direct)), end('간접 인건비 계', list.filter((p) => !p.direct)), end('총 인건비 계', list)]]) }, lay(d, o));
  }
  function ledger(d, c, o) {
    const body = both(d, c).flatMap((rows, i) => { const side = i ? '세출' : '세입'; return rows.map((r) => [[side, l(r.major), l(r.sub), l(r.title), '', r.prev, r.amount, r.diff, l(r.why)]]).concat([[[b(`[${side} 합계]`, { cs: 5 })].concat(total(rows).map((v) => b(v)), [b('')])]]); });
    return Object.assign({ id: 'h0', name: TITLES[0], title: '예산서목록', land: true, widths: [6, 14, 14, 15, 7, 12, 12, 12, 40], head: [['구분', '관', '항', '목', '세목', `${d.kind ? '기정예산' : '전년도예산'}(A)`, `${d.kind ? '경정예산' : '당해예산'}(B)`, '금액(B-A)', '산출근거']], body }, lay(d, o));
  }
  const official = (d, c, i, o) => [ledger, breakdown, overview, payroll][i](d, c, o);

  /* ---------- 통합 예산서 ---------- */
  function info(d, c) {
    const row = (t, v) => [[h(t), l(v === undefined || v === null ? '' : v)]], r = D.insurance(d);
    return { id: 'info', name: '기본정보', title: D.titleOf(d), unit: '', cls: 'cover', widths: [28, 72], head: [], law: '', left: '', body: [row('회계연도', `${d.year}. 1. 1. ~ ${d.year}. 12. 31.`), row('예산 구분', d.kind ? `추가경정예산 제${d.round}차` : '본예산'), row('기관명', d.name), row('장기요양기관기호', d.code), row('기관 유형', D.TYPES[d.type]), row('사업명', project(d))].concat(d.capacity ? [row('정원', `${d.capacity}명`)] : [], d.kind ? [row('기정예산', (d.revision || {}).title || '직접 입력'), row('추경 편성 사유', d.reason || '')] : [], [row('세입예산 총액', won(c.income)), row('세출예산 총액', won(c.expense)), row('적용 규칙', (B.RULES[D.regimeOf(d)] || { name: '기관기호 확인 필요' }).name), row('사업주 보험료율', D.INS.map((n, i) => `${n} ${i === 2 ? '약 ' : ''}${r[i]}%`).join(' · ')), row('인건비 지출비율', c.threshold ? `${c.denom ? `${c.ratio.toFixed(1)}%` : '셈할 급여비용 없음'} (${D.openYear(d.year) ? '참고 기준' : '고시 기준'} ${c.threshold}% 이상)` : '해당 없음')]) };
  }
  function prices(d) {
    if (d.type === 7) return null; const by = [2, 4, 5, 6].includes(d.type), gs = by ? D.GRADES.slice(0, d.type === 2 ? 6 : 5) : ['1회당 수가'];
    return { id: 'price', name: '수가표', title: `${d.year}년 ${D.TYPES[d.type]} 기본수가`, law: '', left: '가산·감액을 적용하기 전 금액', widths: [24].concat(gs.map(() => 14)), head: [[d.type === 5 ? '인력 배치' : '구분'].concat(gs)], body: D.options(d.year, d.type).map((n, i) => [[l(n)].concat(gs.map((_, g) => D.price(d, { tier: i, grade: g })))]) };
  }
  function subjects(d) {
    const rule = D.regimeOf(d), side = (s) => B.ALL.filter((a) => a.side === s && (!rule || B.allowed(a.key, rule))).map((a) => { const x = B.accountOf(a.key, rule || 1), g = LTC.bguide ? LTC.bguide.of(a.name) : { text: '' }; return [[s === 'i' ? '세입' : '세출', l(x.gwan), l(x.hang), l(`${x.code} ${x.name}`), l(g.text)]]; });
    return { id: 'codes', name: '예산과목', title: '예산과목', unit: '', law: '', left: (B.RULES[rule] || { name: '' }).name, widths: [8, 17, 17, 24, 50], head: [['구분', '관', '항', '목', '적는 것']], body: side('i').concat(side('o')) };
  }
  const rulesForm = (d, texts) => ({ id: 'rules', name: '예산총칙', title: '예산총칙', law: '', left: [d.name, project(d), `${d.year}년 ${d.kind ? `제${d.round}차 추가경정예산` : '본예산'}`].join(' · '), unit: '', cls: 'rules', widths: [100], head: [], body: texts.map((t) => [[{ v: t, cap: 1, a: 'l' }]]) });
  /* 예산총괄표 · 예산서 내역 · 임직원 보수 일람표 · 예산총칙. 법정 서식의 번호가 붙는 표는 budget-forms.js의 planBook이 만든다 */
  function calcs(d, c) {
    const day = D.stays(d.type);
    const g = { id: 'c1', name: '급여 산출표', title: '급여 산출표', law: '', left: D.titleOf(d), land: true, widths: [5, 26, 12, 10, 10, 10, 12, 14, 14, 15], head: [['번호', '이용 그룹', '단가', '인원', day ? '1인 일수' : '1인 횟수', '기간', '연간 횟수', '본인부담', '공단부담', '급여비용']], body: c.groups.map((x, i) => [[String(i + 1), l(`${x.label}${x.fix ? '' : ` · ${x.co}%`}`), x.unit, x.fix ? '' : `${x.count}명`, x.fix ? '' : `${x.period} ${x.freq}`, x.fix ? '' : `${x.span}${SPAN[x.period]}`, x.sessions, x.self, x.fund, x.total]]).concat([[[b('합계', { cs: 7 }), b(sum(c.groups, (x) => x.self)), b(sum(c.groups, (x) => x.fund)), b(sum(c.groups, (x) => x.total))]]]) };
    const s = { id: 'c2', name: '1인 급여·수당', title: '1인 급여 및 수당 산출 내역', law: '', left: D.titleOf(d), land: true, widths: [20, 18, 14, 26, 14, 16], head: [['직종 · 인원', '항목', '단가', '근무량', '월 금액', '연간 합계(전원)']], body: c.staff.filter((p) => !p.fix).flatMap((p, i) => [[`기본${p.basis}`, p.baseRate, p.basis === '시급' ? `× ${p.hours}시간` : p.basis === '일급' ? `× ${p.days || 0}일` : '달마다', p.base, p.values[0]]].concat(p.items.filter((r) => r.amount > 0).map((r) => [r.name + (r.auto ? ' (자동)' : ''), r.amount, r.unit === '일당' ? `× ${p.days || 0}일` : r.unit === '시간당' ? (p.basis === '일급' && p.dayHours != null ? `× ${p.dayHours}시간 × ${p.days || 0}일` : `× ${p.hours}시간`) : '달마다', r.monthlyAmount, r.annual])).map((v, k, all) => { const line = [l(v[0]), v[1], v[2], v[3], v[4]]; return k ? line : [l(`${i + 1}. ${p.role}${p.nickname ? ` ${p.nickname}` : ''}\n${p.count}명 × ${p.months}개월`, { rs: all.length })].concat(line); }).reduce((a, r) => { a[0].push(r); return a; }, [[]])) };
    const ins = { id: 'c3', name: '보험·퇴직적립금', title: '사업주 보험 부담금과 퇴직적립금', law: '', left: D.titleOf(d), land: true, widths: [20, 9, 13, 13, 13, 13, 13, 14, 15], head: [['직종', '인원', ...D.INS, '퇴직적립금', '계']], body: c.staff.map((p, i) => [[l(`${i + 1}. ${p.role}${p.nickname ? ` ${p.nickname}` : ''}`), `${p.count}명`, ...p.fees, p.values[3], sum(p.fees) + p.values[3]]]).concat([[[b('합계', { cs: 2 }), ...D.INS.map((_, k) => b(sum(c.staff, (p) => p.fees[k]))), b(sum(c.staff, (p) => p.values[3])), b(sum(c.staff, (p) => sum(p.fees) + p.values[3]))]]]) };
    return [g, s, ins].filter((f) => f.body.length);
  }
  const wide = (f) => Object.assign(f, { law: '', left: f.left.replace(/출력일자[^　]*　?/, '') });
  function book(d, c, extra, o) { return [info(d, c), wide(overview(d, c, o)), wide(breakdown(d, c, o)), wide(payroll(d, c, o)), rulesForm(d, extra.rules)].concat(extra.legal || []); }
  LTC.bout = { TITLES, project, accounts, official, info, prices, subjects, rulesForm, calcs, book, people };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
