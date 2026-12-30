/* 연도별 기준값: 수가, 월 한도액, 최저임금, 4대보험 요율.
   - 2026년 수가: 보건복지부 고시 제2025-247호 (2026. 1. 1. 시행)
   - 2027년 수가: 2026. 10. 30. 제5차 장기요양위원회 의결 (보건복지부 보도자료 붙임 2)
   새해 값이 나오면 이 파일에 연도 하나를 추가하면 됩니다.
   화면의 '설정'에서 바꾼 값은 여기 값보다 우선합니다. */
(function (root) {
  const LTC = (root.LTC = root.LTC || {});

  const GRADES = [
    { id: '1', label: '1등급' },
    { id: '2', label: '2등급' },
    { id: '3', label: '3등급' },
    { id: '4', label: '4등급' },
    { id: '5', label: '5등급' },
    { id: '6', label: '인지지원등급' },
  ];

  // 방문요양 제공시간(분)
  const CARE_CODES = [30, 60, 90, 120, 150, 180, 210, 240];

  const SERVICES = {
    care: {
      label: '방문요양', kind: 'visit',
      codes: CARE_CODES.map((m) => ({ id: String(m), label: m + '분 이상', hours: m / 60 }))
        .concat({ id: '270', label: '270분 이상 (240분+30분)', hours: 4.5 }),
    },
    family: {
      label: '가족요양', kind: 'visit',
      codes: [
        { id: '60', label: '60분 (월 20일까지)', hours: 1 },
        { id: '90', label: '90분 (예외 인정)', hours: 1.5 },
      ],
    },
    bath: {
      label: '방문목욕', kind: 'visit',
      codes: [
        { id: 'in', label: '차량 이용 · 차량 내', hours: 1 },
        { id: 'home', label: '차량 이용 · 가정 내', hours: 1 },
        { id: 'none', label: '차량 미이용', hours: 1 },
      ],
    },
    nurse: {
      label: '방문간호', kind: 'visit',
      codes: [
        { id: '15', label: '15분 이상 30분 미만', hours: 0.5 },
        { id: '30', label: '30분 이상 60분 미만', hours: 0.5 },
        { id: '60', label: '60분 이상', hours: 1 },
      ],
    },
    day: {
      label: '주야간보호', kind: 'stay',
      codes: [
        { id: '3', label: '3~6시간' },
        { id: '6', label: '6~8시간' },
        { id: '8', label: '8~10시간' },
        { id: '10', label: '10~13시간' },
        { id: '13', label: '13시간 초과' },
      ],
    },
    short: { label: '단기보호', kind: 'stay', codes: [{ id: 'd', label: '1일' }] },
    home: { label: '노인요양시설', kind: 'stay', facility: true, codes: [{ id: 'd', label: '1일' }] },
    group: { label: '공동생활가정', kind: 'stay', facility: true, codes: [{ id: 'd', label: '1일' }] },
  };

  const YEARS = {
    2026: {
      status: '보건복지부 고시 제2025-247호',
      minWage: 10320,
      np: 9.5,          // 국민연금 총 요율(%), 노사 절반씩
      hi: 7.19,         // 건강보험 총 요율(%), 노사 절반씩
      ltc: 13.14,       // 장기요양보험: 건강보험료 대비(%)
      ei: 0.9,          // 고용보험 실업급여: 근로자·사업주 각각(%)
      eiStab: 0.25,     // 고용안정·직업능력개발: 사업주(%), 150인 미만
      wc: 0.66,         // 산재: 전문·보건·교육·여가 서비스업 0.6 + 출퇴근재해 0.06
      limit: { 1: 2512900, 2: 2331200, 3: 1528200, 4: 1409700, 5: 1208900, 6: 676320 },
      care: { 30: 17450, 60: 25320, 90: 34120, 120: 43430, 150: 50640, 180: 57020, 210: 63530, 240: 70080 },
      bath: { in: 88990, home: 80230, none: 50100 },
      nurse: { 15: 42880, 30: 53770, 60: 64690 },
      day: {
        3: { 1: 41820, 2: 38720, 3: 35740, 4: 34120, 5: 32490, 6: 32490 },
        6: { 1: 56060, 2: 51930, 3: 47940, 4: 46300, 5: 44650, 6: 44650 },
        8: { 1: 69730, 2: 64590, 3: 59640, 4: 58010, 5: 56360, 6: 56360 },
        10: { 1: 76820, 2: 71160, 3: 65750, 4: 64090, 5: 62460, 6: 56360 },
        13: { 1: 82370, 2: 76310, 3: 70500, 4: 68860, 5: 67240, 6: 56360 },
      },
      short: { d: { 1: 74060, 2: 68580, 3: 63350, 4: 61680, 5: 60000, 6: 0 } },
      home: { d: { 1: 93070, 2: 86340, 3: 81540, 4: 81540, 5: 81540, 6: 0 } },
      group: { d: { 1: 74590, 2: 69210, 3: 63800, 4: 63800, 5: 63800, 6: 0 } },
      add: { night: 30, sunday: 30, holiday: 50, nurseHoliday: 50, dayEvening: 20, dayHoliday: 30, nurseVisit: 3000 },
      laborRatio: { care: 87.0, bath: 49.7, nurse: 60.2, day: 48.6, short: 58.9, home: 62.6, group: 65.2 },
      pending: [],
    },
    2027: {
      status: '2026. 10. 30. 장기요양위원회 의결',
      minWage: 10700,
      np: 10.0,
      hi: 7.19,
      ltc: 13.9,
      ei: 1.0,           // 2026. 12. 29. 국무회의 의결(고용보험법 시행령): 실업급여 1.8% → 2.0%, 노사 절반씩
      eiStab: 0.25,
      wc: 0.66,
      limit: { 1: 2891400, 2: 2682300, 3: 1586300, 4: 1462000, 5: 1254900, 6: 700200 },
      care: { 30: 18110, 60: 26280, 90: 35420, 120: 45080, 150: 52560, 180: 59190, 210: 65940, 240: 72740 },
      bath: { in: 92140, home: 83070, none: 51870 },
      nurse: { 15: 44300, 30: 55560, 60: 66840 },
      day: {
        3: { 1: 43300, 2: 40090, 3: 37000, 4: 35320, 5: 33640, 6: 33640 },
        6: { 1: 58040, 2: 53760, 3: 49630, 4: 47930, 5: 46230, 6: 46230 },
        8: { 1: 72190, 2: 66870, 3: 61750, 4: 60060, 5: 58350, 6: 58350 },
        10: { 1: 79530, 2: 73670, 3: 68070, 4: 66350, 5: 64660, 6: 58350 },
        13: { 1: 85280, 2: 79000, 3: 72990, 4: 71290, 5: 69610, 6: 58350 },
      },
      short: { d: { 1: 76700, 2: 71030, 3: 65610, 4: 63880, 5: 62140, 6: 0 } },
      home: { d: { 1: 96380, 2: 89410, 3: 84440, 4: 84440, 5: 84440, 6: 0 } },
      group: { d: { 1: 77260, 2: 71690, 3: 66080, 4: 66080, 5: 66080, 6: 0 } },
      add: { night: 30, sunday: 30, holiday: 60, nurseHoliday: 50, dayEvening: 20, dayHoliday: 30, nurseVisit: 5000 },
      laborRatio: { care: 87.0, bath: 49.7, nurse: 60.2, day: 48.6, short: 58.9, home: 62.6, group: 65.2 },
      // 2026. 12. 20. 확인 시점에 확정 고시를 찾지 못해 2026년 값을 임시로 쓰는 항목
      pending: [
        { key: 'eiBase', text: '2027년부터 고용보험은 근무시간이 아니라 월 보수로 가입 대상을 정합니다. 기준은 월 보수 80만 원 이상으로 정해졌지만(2026. 12. 29. 국무회의 의결) 가입·해지 알림에는 아직 넣지 않았으니 월 보수로 직접 확인하세요.' },
        { key: 'form', text: '국민연금 자격취득·상실 신고서 서식은 개정안이 입법예고 중입니다. 2027년에 신고할 때는 공단 누리집에서 서식이 바뀌었는지 확인하세요.' },
        { key: 'wc', text: '2027년 산재보험료율은 2026. 12. 31. 고시 예정인 고시안대로 0.66%(업종 0.6% + 출퇴근재해 0.06%, 2026년과 같음)로 계산합니다.' },
        { key: 'laborRatio', text: '2027년 인건비 지출비율 기준은 고시 전이라 2026년 기준과 비교합니다.' },
        { key: 'tax', text: '소득세는 2026. 2. 27. 개정 간이세액표로 계산합니다. 2027년 개정 여부를 확인하세요.' },
      ],
    },
  };

  // 기준값 표에 없는 지난해의 최저임금. 기본급을 시급·주휴·연차로 나눌 때 그해 값을 쓴다
  const MIN_WAGE = { 2022: 9160, 2023: 9620, 2024: 9860, 2025: 10030 };

  // 국민연금 기준소득월액 상·하한: 매년 7월에 바뀜
  const NP_BASE = [
    { from: '2026-07', min: 410000, max: 6590000 },
    { from: '2025-07', min: 400000, max: 6370000 },
  ];

  // 장기근속 장려금 (계속근무 개월 수 하한, 월 금액). 사업주 보험료와 퇴직적립금이 포함된 금액
  const LONGEVITY = {
    facility: [[84, 180000], [60, 160000], [36, 140000], [12, 50000]],
    visit: [[84, 150000], [60, 130000], [36, 110000], [12, 50000]],
    minHours: { facility: 120, visit: 60 },
  };

  // 1·2등급 중증 수급자 가산 (본인부담 없음, 해당 요양보호사에게 지급)
  const SEVERE = {
    care: (min) => (min >= 180 ? 6000 : min >= 120 ? 4000 : min >= 60 ? 2000 : 0),
    bathPerWorker: 3000,
    dailyMax: 6000,
  };

  const COPAY = {
    general: { label: '일반', home: 15, facility: 20 },
    cut40: { label: '40% 감경', home: 9, facility: 12 },
    cut60: { label: '60% 감경 · 의료급여', home: 6, facility: 8 },
    none: { label: '면제 · 기초생활수급', home: 0, facility: 0 },
  };

  // careWorker: 인건비 지출비율에 들어가는 장기요양요원, longevity: 장기근속 장려금 대상
  const JOBS = [
    { id: 'caregiver', label: '요양보호사', careWorker: true, longevity: true },
    { id: 'social', label: '사회복지사', careWorker: true, longevity: true },
    { id: 'nurse', label: '간호사', careWorker: true, longevity: true },
    { id: 'nurseaide', label: '간호조무사', careWorker: true, longevity: true },
    { id: 'therapist', label: '물리·작업치료사', careWorker: true, longevity: true },
    { id: 'dental', label: '치과위생사', careWorker: true, longevity: true },
    { id: 'director', label: '시설장 · 센터장', careWorker: false, longevity: false },
    { id: 'office', label: '사무원', careWorker: false, longevity: false },
    { id: 'cook', label: '조리원', careWorker: false, longevity: false },
    { id: 'driver', label: '운전원 · 관리인', careWorker: false, longevity: false },
    { id: 'cleaner', label: '위생원', careWorker: false, longevity: false, longevitySince: '2026-01' }, // 2026년부터 장려금 대상
  ];

  function deepMerge(base, over) {
    const out = Array.isArray(base) ? base.slice() : Object.assign({}, base);
    Object.keys(over || {}).forEach((k) => {
      const v = over[k];
      out[k] = v && typeof v === 'object' && !Array.isArray(v) ? deepMerge(base[k] || {}, v) : v;
    });
    return out;
  }

  /* ym('2026-12')에 맞는 기준값. 표에 없는 연도는 가장 가까운 연도를 쓰고 fallback으로 알린다. */
  function ratesFor(ym, overrides) {
    const year = Number(ym.slice(0, 4));
    const known = Object.keys(YEARS).map(Number).sort((a, b) => a - b);
    let use = known[0];
    known.forEach((y) => { if (y <= year) use = y; });
    const merged = deepMerge(YEARS[use], (overrides && overrides[use]) || {});
    const np = NP_BASE.find((b) => ym >= b.from) || NP_BASE[NP_BASE.length - 1];
    merged.year = use;
    merged.fallback = use !== year;
    if (merged.fallback && MIN_WAGE[year]) merged.minWage = MIN_WAGE[year];
    merged.wageYear = MIN_WAGE[year] ? year : use; // 최저임금이 어느 해 값인지
    merged.npMin = np.min;
    merged.npMax = np.max;
    return merged;
  }

  Object.assign(LTC, {
    GRADES, CARE_CODES, SERVICES, YEARS, NP_BASE, LONGEVITY, SEVERE, COPAY, JOBS, ratesFor, deepMerge,
  });
})(typeof window !== 'undefined' ? window : globalThis);
