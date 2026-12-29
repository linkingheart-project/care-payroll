/* 예산·결산: 「장기요양기관 재무·회계 규칙」 별표 1(세입)·별표 2(세출) 과목으로 본예산·추경을 짜고, 급여 프로그램의 실적으로 결산액을 어림한다.
   화면과 무관한 순수 함수만 둔다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  // [관, 항, [[목 번호, 목 이름], ...]]
  const IN = [
    ['입소자(이용자)부담금수입', '입소(이용)비용수입', [[111, '입소(이용)비용수입'], [112, '본인부담금수입'], [113, '식재료비수입'], [114, '상급침실이용료'], [115, '이미용비'], [116, '기타비급여수입']]],
    ['사업수입', '사업수입', [[211, '사업수입']]], ['과년도수입', '과년도수입', [[311, '과년도수입']]],
    ['보조금수입', '보조금수입', [[411, '국고보조금'], [412, '시·도보조금'], [413, '시·군·구보조금'], [414, '기타보조금']]],
    ['후원금수입', '후원금수입', [[511, '지정후원금'], [512, '비지정후원금']]],
    ['요양급여수입', '요양급여수입', [[611, '장기요양급여수입'], [612, '가산금수입']]],
    ['차입금', '차입금', [[711, '금융기관차입금'], [712, '기타차입금']]],
    ['전입금', '전입금', [[811, '법인전입금'], [812, '법인전입금(후원금)'], [813, '기타전입금'], [814, '기타전입금(후원금)']]],
    ['이월금', '이월금', [[911, '전년도이월금'], [912, '전년도이월금(후원금)'], [913, '전년도이월금(식재료비)']]],
    ['잡수입', '잡수입', [[1011, '불용품매각대'], [1012, '기타예금이자수입'], [1013, '직원식재료비수입'], [1014, '기타잡수입']]],
  ];
  const OUT = [
    ['사무비', '인건비', [[111, '급여'], [112, '각종수당'], [113, '일용잡급'], [115, '퇴직금 및 퇴직적립금'], [116, '사회보험부담금']]],
    ['사무비', '업무추진비', [[121, '기관운영비'], [122, '직책보조비'], [123, '회의비']]],
    ['사무비', '운영비', [[131, '여비'], [132, '수용비 및 수수료'], [133, '공공요금 및 제세공과금'], [135, '차량비'], [136, '임차료'], [137, '기타운영비']]],
    ['재산조성비', '시설비', [[211, '시설비'], [212, '자산취득비'], [213, '시설장비유지비']]],
    ['사업비', '운영비', [[311, '생계비'], [312, '수용기관경비'], [313, '의류비'], [314, '의료비'], [315, '장례비'], [316, '직업재활비'], [317, '자활사업비'], [318, '특별급식비'], [319, '연료비']]],
    ['사업비', '프로그램사업비', [[331, '프로그램 사업비']]], ['사업비', '복지용구취득비', [[341, '대여용구취득비'], [342, '판매용구취득비']]],
    ['전출금', '전출금', [[412, '기타전출금']]], ['과년도지출', '과년도지출', [[511, '과년도지출']]],
    ['상환금', '부채상환금', [[611, '원금상환금'], [612, '이자지급금']]], ['잡지출', '잡지출', [[711, '잡지출']]],
    ['예비비 및 기타', '예비비 및 기타', [[811, '예비비'], [812, '반환금']]],
    ['적립금 및 준비금', '운영충당적립금 및 환경개선준비금', [[911, '운영충당적립금'], [912, '시설환경개선준비금']]],
  ];
  const flatten = (list, side) => list.reduce((a, [gwan, hang, moks]) => a.concat(moks.map(([code, name]) => ({ key: side + code, side, code, gwan, hang, name }))), []);
  const ACCOUNTS = flatten(IN, 'i').concat(flatten(OUT, 'o'));
  const accounts = (side) => ACCOUNTS.filter((a) => a.side === side);
  const n = (v) => { const x = Math.round(Number(v)); return Number.isFinite(x) ? x : 0; };
  const total = (plan, side) => accounts(side).reduce((a, x) => a + n((plan || {})[x.key]), 0);

  // 운영비 이름으로 세출 목을 어림한다. 못 찾으면 기타운영비
  const GUESS = [[/임차|월세|임대/, 'o136'], [/차량|주유|유류|보험료\(차/, 'o135'], [/통신|전화|인터넷|전기|수도|가스|공과금|세금|공공요금/, 'o133'], [/소모품|사무용품|수수료|전산|인쇄|교육|도서/, 'o132'],
    [/회의/, 'o123'], [/여비|출장|교통/, 'o131'], [/프로그램/, 'o331'], [/수선|수리|유지/, 'o213']];
  const guessOut = (name) => { const g = GUESS.find(([re]) => re.test(String(name || ''))); return g ? g[1] : 'o137'; };

  /* 한 해 실적을 과목별로 모은다. months: computeMonth 결과의 배열(자료가 있는 달만) */
  function autoActual(months) {
    const out = {}, add = (k, v) => { if (n(v)) out[k] = (out[k] || 0) + n(v); };
    months.forEach((m) => {
      add('i112', m.revenue.selfPay); add('i611', m.revenue.benefit - m.revenue.selfPay); add('i612', m.revenue.grants); add('i1014', m.revenue.other);
      add('o111', m.cost.wage); add('o115', m.cost.severance); add('o116', m.cost.employer);
      (m.month.expenses || []).forEach((e) => add(guessOut(e.name), e.amount));
    });
    return out;
  }

  const blank = () => ({ main: {}, extras: [], actual: {} });
  // 지금 쓰는 예산(마지막 추경, 없으면 본예산)과 그 바로 앞 예산
  function versions(b) { return [{ id: 'main', name: '본예산', plan: b.main }].concat((b.extras || []).map((e, i) => ({ id: e.id, name: `${i + 1}차 추가경정예산`, plan: e.plan, date: e.date }))); }
  const current = (b) => versions(b).slice(-1)[0];

  /* 결산 줄: 예산액, 결산액(손으로 적은 값이 있으면 그 값, 없으면 자동), 증감, 집행률 */
  function settle(b, auto, side) {
    const plan = current(b).plan || {};
    const rows = accounts(side).map((a) => {
      const hand = (b.actual || {})[a.key], manual = hand !== undefined && hand !== '' && hand !== null;
      const budget = n(plan[a.key]), actual = manual ? n(hand) : n(auto[a.key]);
      return Object.assign({ budget, actual, auto: n(auto[a.key]), manual, diff: actual - budget, pct: budget ? Math.round(actual / budget * 1000) / 10 : null }, a);
    });
    return { rows, budget: rows.reduce((s, r) => s + r.budget, 0), actual: rows.reduce((s, r) => s + r.actual, 0) };
  }

  function checks(b, auto) {
    const out = [], cur = current(b), ti = total(cur.plan, 'i'), to = total(cur.plan, 'o');
    if (!ti && !to) return out;
    if (ti !== to) out.push({ level: 'err', text: `${cur.name}의 세입 합계와 세출 합계가 ${Math.abs(ti - to).toLocaleString('ko-KR')}원 다릅니다. 예산은 세입과 세출이 같아야 합니다.` });
    settle(b, auto, 'o').rows.filter((r) => r.actual > r.budget && r.actual > 0).forEach((r) => out.push({ level: 'warn', text: `${r.code} ${r.name}: 결산액이 예산액을 ${(r.actual - r.budget).toLocaleString('ko-KR')}원 넘었습니다. 추경이나 전용이 필요한지 확인하세요.` }));
    return out;
  }

  /* 연간 일정(장기요양기관 재무·회계 규칙): 예산서는 회계연도 개시 5일 전까지, 결산보고서는 다음 해 3월 31일까지 제출하고, 각각 제출 뒤 20일 안에 공고한다.
     done: { '연도:종류': 한 날 } */
  function schedule(year, done, today) {
    const y = Number(year), d = done || {}, plus = (date, n) => { const t = new Date(`${date}T00:00:00`); t.setDate(t.getDate() + n); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };
    const days = (a, b) => Math.round((new Date(`${b}T00:00:00`) - new Date(`${a}T00:00:00`)) / 86400000);
    const list = [
      { key: `${y}:plan`, name: `${y}년 예산서 제출`, due: `${y - 1}-12-27`, how: '운영위원회 보고 뒤 관할 시·군·구에 제출 (회계연도 개시 5일 전까지)' },
      { key: `${y}:planPost`, name: `${y}년 예산 공고`, due: d[`${y}:plan`] ? plus(d[`${y}:plan`], 20) : `${y}-01-16`, how: '제출한 뒤 20일 안에 게시판·홈페이지에 20일 이상 공고' },
      { key: `${y - 1}:settle`, name: `${y - 1}년 결산보고서 제출`, due: `${y}-03-31`, how: '운영위원회 보고 뒤 관할 시·군·구에 제출 (다음 해 3월 31일까지)' },
      { key: `${y - 1}:settlePost`, name: `${y - 1}년 결산 공고`, due: d[`${y - 1}:settle`] ? plus(d[`${y - 1}:settle`], 20) : `${y}-04-20`, how: '제출한 뒤 20일 안에 게시판·홈페이지에 20일 이상 공고' },
      { key: `${y + 1}:plan`, name: `${y + 1}년 예산서 제출`, due: `${y}-12-27`, how: '운영위원회 보고 뒤 관할 시·군·구에 제출 (회계연도 개시 5일 전까지)' },
    ];
    return list.map((r) => { const at = d[r.key] || '', left = days(today, r.due); return Object.assign(r, { at, left, state: at ? 'ok' : left < 0 ? 'err' : left <= 30 ? 'warn' : 'gray', text: at ? '했음' : left < 0 ? `기한 ${-left}일 지남` : left === 0 ? '오늘까지' : `${left}일 남음` }); });
  }
  LTC.budget = { ACCOUNTS, accounts, total, autoActual, guessOut, blank, versions, current, settle, checks, schedule };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
