/* 국세청 신고 자료: 급여대장에서 원천세 신고와 지급명세서에 쓸 숫자를 뽑는다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  const sum = (list, f) => list.reduce((a, x) => a + (Number(f(x)) || 0), 0);
  const FIELDS = ['gross', 'taxable', 'nontax', 'meal', 'car', 'otherFree', 'tax', 'ltax'];

  /* 한 달 치. 지급한 급여가 있는 직원만, 이름 가나다순 */
  function taxMonth(m) {
    const ded = (p, key) => sum(p.deductions.filter((d) => d.key === key), (d) => d.amount);
    const free = (p, test) => sum(p.lines.filter(test), (l) => l.nontax);
    const rows = m.pays.filter((p) => p.gross > 0).map((p) => {
      const meal = free(p, (l) => l.key === 'meal'), car = free(p, (l) => l.key === 'car');
      const s = p.staff;
      return {
        id: s.id, name: s.name, birth: s.birth ? s.birth + (s.birthDay ? '-' + String(s.birthDay).padStart(2, '0') : '') : '',
        join: s.join || '', leave: s.leave || '', gross: p.gross, taxable: p.taxable, nontax: p.nontax,
        meal, car, otherFree: Math.max(0, p.nontax - meal - car), tax: ded(p, 'tax'), ltax: ded(p, 'ltax'),
      };
    }).sort((a, b) => a.name.localeCompare(b.name, 'ko'));
    return { ym: m.ym, rows, total: totalOf(rows) };
  }
  function totalOf(rows) {
    const t = { people: rows.length };
    FIELDS.forEach((f) => { t[f] = sum(rows, (r) => r[f]); });
    return t;
  }

  /* 그해 1월부터 고른 달까지 직원별 합계 (연말정산·반기 신고용) */
  function taxYear(data, ym, compute) {
    const year = ym.slice(0, 4), by = new Map(), months = [];
    Object.keys(data.months || {}).filter((k) => k.slice(0, 4) === year && k <= ym).sort().forEach((k) => {
      const one = taxMonth((compute || ((x) => LTC.computeMonth(data, x)))(k));
      if (!one.rows.length) return;
      months.push(k);
      one.rows.forEach((r) => {
        const x = by.get(r.id) || Object.assign({}, r, { months: 0 }, Object.fromEntries(FIELDS.map((f) => [f, 0])));
        FIELDS.forEach((f) => { x[f] += r[f]; });
        x.months += 1; x.name = r.name; x.leave = r.leave;
        by.set(r.id, x);
      });
    });
    const rows = Array.from(by.values()).sort((a, b) => a.name.localeCompare(b.name, 'ko'));
    return { year, months, rows, total: totalOf(rows) };
  }

  const HEAD = ['성명', '생년월일', '입사일', '퇴사일', '지급총액', '과세 급여', '비과세 합계', '비과세 식대', '비과세 차량유지비', '그 밖의 비과세', '소득세', '지방소득세'];
  const line = (r) => [r.name, r.birth, r.join, r.leave, r.gross, r.taxable, r.nontax, r.meal, r.car, r.otherFree, r.tax, r.ltax];
  const totalLine = (t, label) => [label, '', '', '', t.gross, t.taxable, t.nontax, t.meal, t.car, t.otherFree, t.tax, t.ltax];

  /* 엑셀에 넣을 줄 */
  function monthSheet(rep, org, label) {
    const t = rep.total;
    return [
      [`${label} 국세청 신고 자료`], [org || ''], [],
      ['원천세 신고 (원천징수이행상황신고서, 근로소득 간이세액)'],
      ['인원', t.people], ['총지급액 (과세 + 비과세)', t.gross], ['과세 급여', t.taxable], ['비과세 합계', t.nontax], ['소득세 (국세청에 납부)', t.tax], ['지방소득세 (위택스에 납부)', t.ltax], [],
      ['직원별 내역 (간이지급명세서·지급명세서)'], HEAD,
    ].concat(rep.rows.map(line), [totalLine(t, '합계')]);
  }
  function yearSheet(rep, org, label) {
    return [
      [`${rep.year}년 1월부터 ${label}까지 직원별 누계`], [org || ''], [`급여가 있는 달: ${rep.months.map((k) => Number(k.slice(5)) + '월').join(', ') || '없음'}`], [],
      HEAD.concat('급여 받은 달 수'),
    ].concat(rep.rows.map((r) => line(r).concat(r.months)), [totalLine(rep.total, '합계')]);
  }

  LTC.taxReport = { taxMonth, taxYear, monthSheet, yearSheet };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
