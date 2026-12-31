/* 해마다 달라진 것. 요율·수가는 rates.js의 두 해를 견주어 저절로 나오고, 여기에는 숫자로 견줄 수 없는 규칙만 적는다.
   한 줄: { from 시행일, area 분야, what 달라진 것, todo 할 일, law 근거, go [화면 주소, 이름] }. 고시·법령에서 확인한 것만 넣는다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  const G = '급여비용 고시 제2026-310호';
  const RULES = {
    2027: [
      { from: '2027-01-01', area: '청구', what: '중증 수급자 가산금(방문요양, 방문목욕)은 월 한도액에서 뺍니다.', todo: '월 한도액 사용률에서 저절로 뺍니다.', law: `${G} 제13조`, go: ['billing', '청구 전체 현황'] },
      { from: '2027-01-01', area: '청구', what: '원거리교통비가 5km 이상 4,420원부터 35km 이상 17,680원까지 일곱 단계입니다.', todo: '프로그램이 계산하지 않으니 받는 기관은 기타 수입에 넣습니다.', law: `${G} 제21조`, go: ['expenses', '운영비'] },
      { from: '2027-01-01', area: '가족요양', what: '90분, 월 20일을 넘겨 인정하는 경우에 수급자가 섬 지역에 주소를 두고 실제로 사는 경우가 더해졌습니다.', todo: '해당하는 분이 있으면 주소를 확인합니다.', law: `${G} 제23조제6항제3호`, go: ['clients', '수급자 정보'] },
      { from: '2027-01-01', area: '방문간호', what: '방문간호 첫 3회 본인부담금은 받지 않습니다. 받지 않을 수 있다에서 받지 않는다로 바뀌었습니다.', todo: '방문간호를 하는 기관만 확인합니다.', law: `${G} 제28조제8항`, go: ['copay', '청구·입금 현황'] },
      { from: '2027-01-01', area: '직원 급여', what: '장기근속 장려금은 한 사람에게 한 달에 한 번만 줍니다. 두 기관에서 함께 받을 수 없습니다.', todo: '다른 기관에서도 일하는 직원을 확인합니다.', law: `${G} 제11조의4`, go: ['pays?v=long', '장기근속 장려금'] },
      { from: '2027-01-01', area: '직원 급여', what: '장기근속 기간을 셀 때 같은 대표자의 기관에서 다른 직종으로 일한 달이 6개월 이내면 이어진 것으로 보되 그 기간은 빼고 셉니다. 육아휴직은 1년, 추가로 쓴 육아휴직은 6개월까지 넣습니다.', todo: '휴직이나 직종 변경이 있던 직원의 기산일을 확인합니다.', law: `${G} 제11조의4제3항, 제4항`, go: ['pays?v=long', '장기근속 장려금'] },
      { from: '2027-01-01', area: '직원 급여', what: '종사자 임금은 처우개선을 고려한 적정 임금으로 정합니다.', todo: '새해 급여계약의 시급과 수당을 확인합니다.', law: `${G} 제11조제1항`, go: ['contracts', '급여계약'] },
      { from: '2027-01-01', area: '배치 가산', what: '출산전후휴가나 유산·사산휴가를 30일 넘게 쓰는 직원, 육아기 단축 시간이 하루 평균 2시간을 넘는 직원은 가산 근무인원에서 뺍니다.', todo: '휴가 중인 직원이 있으면 배치 인원을 다시 셉니다.', law: `${G} 제54조제5항`, go: ['attend', '출퇴근·근무일지'] },
      { from: '2027-07-01', area: '업무수행일지', what: '방문요양 급여관리 업무를 하면 그 내역을 전자문서로 공단에 내야 급여비용과 배치 가산을 받습니다.', todo: '7월부터 달마다 공단에 낸 것을 확인합니다.', law: `${G} 제57조제1항, 제69조의2제1항, 부칙 제1조`, go: ['board?g=c-duty', '업무수행일지'] },
      { from: '2027-06-10', area: '근로계약', what: '직원이 연차를 시간 단위로 나누어 쓰겠다고 할 수 있습니다.', todo: '연차 신청을 받을 때 시간 단위도 받습니다.', law: '근로기준법 제60조 (법률 제21784호)', go: ['board?g=s-leave', '연차·휴가'] },
    ],
    2026: [
      { from: '2026-12-10', area: '근로계약', what: '하루 4시간 일하는 직원이 휴게시간을 쓰지 않겠다고 분명히 요청하면 휴게를 주지 않아도 됩니다.', todo: '요청을 글로 받아 근로계약서와 함께 보관합니다.', law: '근로기준법 제54조제1항 (법률 제21784호)', go: ['labor', '근로계약서'] },
    ],
  };
  const won = (n) => `${Number(n).toLocaleString('ko-KR')}원`, pct = (n) => `${Math.round(n * 1000) / 1000}%`;
  /* 두 해의 값을 줄로: [묶음, 항목, 지난해, 올해, 같은지] */
  function compare(y) {
    const A = LTC.YEARS[y - 1], B = LTC.YEARS[y]; if (!A || !B) return []; const out = [], add = (g, t, a, b, f) => { if (a === undefined && b === undefined) return; out.push({ g, t, a: a === undefined ? '' : f(a), b: b === undefined ? '' : f(b), same: a === b, up: a && b ? Math.round((b / a - 1) * 1000) / 10 : 0, d: Math.round((b - a) * 1000) / 1000, pct: f === pct }); };
    add('임금·보험', '최저시급', A.minWage, B.minWage, won); add('임금·보험', '국민연금 (노사 합계)', A.np, B.np, pct); add('임금·보험', '건강보험 (노사 합계)', A.hi, B.hi, pct); add('임금·보험', '장기요양 (건보료의)', A.ltc, B.ltc, pct); add('임금·보험', '실업급여 (노사 각각)', A.ei, B.ei, pct); add('임금·보험', '산재보험', A.wc, B.wc, pct);
    Object.keys(B.care).forEach((m) => add('방문요양 수가', `${m}분`, A.care[m], B.care[m], won)); [['in', '차량 안에서'], ['home', '차량 이용, 집에서'], ['none', '차량 없이']].forEach(([k, l]) => add('방문목욕 수가', l, A.bath[k], B.bath[k], won)); [['15', '15분 이상'], ['30', '30분 이상'], ['60', '60분 이상']].forEach(([k, l]) => add('방문간호 수가', l, A.nurse[k], B.nurse[k], won));
    [1, 2, 3, 4, 5, 6].forEach((g) => add('월 한도액', g === 6 ? '인지지원등급' : `${g}등급`, A.limit[g], B.limit[g], won));
    [['night', '야간 (22~06시)'], ['sunday', '일요일'], ['holiday', '유급휴일 방문요양'], ['nurseHoliday', '유급휴일 방문간호']].forEach(([k, l]) => add('가산', l, A.add[k], B.add[k], pct)); add('가산', '방문간호 간호사', A.add.nurseVisit, B.add.nurseVisit, won);
    [['care', '방문요양'], ['bath', '방문목욕'], ['nurse', '방문간호']].forEach(([k, l]) => add('인건비 지출비율', l, A.laborRatio[k], B.laborRatio[k], pct));
    return out;
  }
  const years = () => Object.keys(LTC.YEARS).map(Number).filter((y) => LTC.YEARS[y - 1]).sort((a, b) => b - a);
  LTC.ruleNews = { RULES, compare, years, of: (y) => (RULES[y] || []).slice().sort((a, b) => a.from.localeCompare(b.from)) };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
