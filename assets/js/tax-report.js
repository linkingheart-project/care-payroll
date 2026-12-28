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

  /* 간이지급명세서(근로소득): 고른 달이 든 반기의 직원별 월별 과세 급여 */
  function taxHalf(data, ym, compute) {
    const year = ym.slice(0, 4), first = Number(ym.slice(5)) <= 6 ? 1 : 7;
    const keys = [0, 1, 2, 3, 4, 5].map((i) => `${year}-${String(first + i).padStart(2, '0')}`);
    const from = `${keys[0]}-01`, to = first === 1 ? `${year}-06-30` : `${year}-12-31`;
    const by = new Map();
    keys.forEach((k, i) => {
      if (!(data.months || {})[k]) return;
      taxMonth((compute || ((x) => LTC.computeMonth(data, x)))(k)).rows.forEach((r) => {
        const x = by.get(r.id) || { id: r.id, name: r.name, join: r.join, leave: r.leave, pay: [0, 0, 0, 0, 0, 0] };
        x.pay[i] += r.taxable; x.name = r.name; x.leave = r.leave;
        by.set(r.id, x);
      });
    });
    const day = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(d || '') ? d : '');
    const rows = Array.from(by.values()).sort((a, b) => a.name.localeCompare(b.name, 'ko')).map((x) => {
      const j = day(x.join), l = day(x.leave);
      return Object.assign(x, { start: j && j > from && j <= to ? j : from, end: l && l >= from && l < to ? l : to, total: sum(x.pay, (v) => v) });
    });
    return { year, half: first === 1 ? '상' : '하', keys, rows, total: sum(rows, (r) => r.total) };
  }
  /* 홈택스 '엑셀서식작성'에 올리는 서식 그대로 (시트 이름 '자료작성', 2행부터 자료). 주민등록번호는 비워 둔다 */
  function halfSheet(rep) {
    const a = rep.half === '상' ? 1 : 7, pair = [0, 1, 2, 3, 4, 5].flatMap((i) => [`급여 등\n( ${i + 1}월/${i + 7}월 )`, `인정상여\n( ${i + 1}월/${i + 7}월 )`]);
    const ymd = (d) => d.replace(/-/g, '');
    return [['일련번호\n1부터 순차로 기재', '주민등록번호', '성명', "내·외국인\n  - 내국인 : '1' \n  - 외국인 : '9'  기재", "거주자구분\n- 내국인 : '1' \n- 비거주자 : '2' 기재", '거주지국코드',
      '근무기간시작일자\n시작년월일 기재\n예) 20210701', '근무기간종료일자\n종료년월일 기재\n예) 20211231'].concat(pair)]
      .concat(rep.rows.map((r, i) => [i + 1, '', r.name, '1', '1', '', ymd(r.start), ymd(r.end)].concat(r.pay.flatMap((v) => [v, 0]))));
  }

  LTC.taxReport = { taxMonth, taxYear, monthSheet, yearSheet, taxHalf, halfSheet };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
