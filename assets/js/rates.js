/* 연도별 기준값: 수가, 월 한도액, 최저임금, 4대보험 요율.
   - 2026년 수가: 보건복지부 고시 제2025-247호 (2026. 1. 1. 시행)
   - 2027년 수가: 2026. 10. 30. 제5차 장기요양위원회 의결 (보건복지부 보도자료 붙임 2)
   - 2022~2025년 수가: 보건복지부 고시 제2021-324호, 제2022-219호, 제2022-301호, 제2023-289호, 제2024-295호 (시행 당시 원문)
   해가 바뀌지 않고 중간에 바뀐 값은 changes에 적용 시작월(from)과 함께 적습니다.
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
        .concat([270, 300, 330, 360, 390, 420, 450, 480].map((m) => ({ id: String(m), label: m + '분 이상', hours: m / 60 }))),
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

  // 2025년까지의 중증 수급자 가산(방문요양 180분 이상 하루 3,000원)과 장기근속 장려금(3·5·7년)
  const SEVERE_OLD = { care: [[180, 3000]], bathPerWorker: 0, dailyMax: 3000 };
  const LONGEVITY_OLD = { facility: [[84, 100000], [60, 80000], [36, 60000]], visit: [[84, 100000], [60, 80000], [36, 60000]] };
  const PAST_TAX = { key: 'tax', text: '지난해의 소득세도 2026. 2. 27. 개정 간이세액표로 계산하므로 그때 뗀 세금과 다를 수 있습니다. 그때 급여대장의 세금을 기준으로 보세요.' };

  const YEARS = {
    2022: {
      status: '보건복지부 고시 제2021-324호 (2022. 1. 1.) / 제2022-219호 (2022. 10. 1.)',
      minWage: 9160, np: 9.0, hi: 6.99, ltc: 12.27, ei: 0.8, eiStab: 0.25, wc: 0.7,
      limit: { 1: 1672700, 2: 1486800, 3: 1350800, 4: 1244900, 5: 1068500, 6: 597600 },
      care: { 30: 15430, 60: 22380, 90: 30170, 120: 38390, 150: 44770, 180: 50400, 210: 56170, 240: 61950 },
      bath: { in: 78580, home: 70850, none: 44240 },
      nurse: { 15: 37840, 30: 47450, 60: 57090 },
      day: {
        3: { 1: 36950, 2: 34210, 3: 31580, 4: 30140, 5: 28700, 6: 28700 },
        6: { 1: 49530, 2: 45880, 3: 42350, 4: 40910, 5: 39450, 6: 39450 },
        8: { 1: 61600, 2: 57070, 3: 52690, 4: 51250, 5: 49790, 6: 49790 },
        10: { 1: 67870, 2: 62870, 3: 58080, 4: 56620, 5: 55180, 6: 49790 },
        13: { 1: 72780, 2: 67420, 3: 62280, 4: 60840, 5: 59400, 6: 49790 },
      },
      short: { d: { 1: 60490, 2: 56020, 3: 51750, 4: 50380, 5: 49010, 6: 0 } },
      home: { d: { 1: 74850, 2: 69450, 3: 64040, 4: 64040, 5: 64040, 6: 0 } },
      group: { d: { 1: 65750, 2: 61010, 3: 56240, 4: 56240, 5: 56240, 6: 0 } },
      add: { night: 30, sunday: 30, holiday: 50, nurseHoliday: 50, dayEvening: 20, dayHoliday: 30, nurseVisit: 3000 },
      laborRatio: { care: 86.6, bath: 49.8, nurse: 60.4, day: 48.7, short: 59.0, home: 61.1, group: 65.5 },
      severe: SEVERE_OLD, longevity: LONGEVITY_OLD,
      changes: [{ from: '2022-07', ei: 0.9 }, { from: '2022-10', home: { d: { 1: 78200, 2: 72550, 3: 68510, 4: 68510, 5: 68510, 6: 0 } } }],
      pending: [PAST_TAX],
    },
    2023: {
      status: '보건복지부 고시 제2022-301호 (2023. 1. 1.)',
      minWage: 9620, np: 9.0, hi: 7.09, ltc: 12.81, ei: 0.9, eiStab: 0.25, wc: 0.7,
      limit: { 1: 1885000, 2: 1690000, 3: 1417200, 4: 1306200, 5: 1121100, 6: 624600 },
      care: { 30: 16190, 60: 23480, 90: 31650, 120: 40280, 150: 46970, 180: 52880, 210: 58930, 240: 65000 },
      bath: { in: 82160, home: 74070, none: 46250 },
      nurse: { 15: 39440, 30: 49460, 60: 59500 },
      day: {
        3: { 1: 38630, 2: 35760, 3: 33010, 4: 31510, 5: 30000, 6: 30000 },
        6: { 1: 51780, 2: 47960, 3: 44270, 4: 42770, 5: 41240, 6: 41240 },
        8: { 1: 64400, 2: 59660, 3: 55080, 4: 53580, 5: 52050, 6: 52050 },
        10: { 1: 70950, 2: 65720, 3: 60720, 4: 59190, 5: 57690, 6: 52050 },
        13: { 1: 76080, 2: 70480, 3: 65110, 4: 63600, 5: 62100, 6: 52050 },
      },
      short: { d: { 1: 63250, 2: 58570, 3: 54110, 4: 52680, 5: 51240, 6: 0 } },
      home: { d: { 1: 81750, 2: 75840, 3: 71620, 4: 71620, 5: 71620, 6: 0 } },
      group: { d: { 1: 68780, 2: 63820, 3: 58830, 4: 58830, 5: 58830, 6: 0 } },
      add: { night: 30, sunday: 30, holiday: 50, nurseHoliday: 50, dayEvening: 20, dayHoliday: 30, nurseVisit: 3000 },
      laborRatio: { care: 86.6, bath: 50.1, nurse: 60.9, day: 49.0, short: 59.3, home: 61.4, group: 65.8 },
      severe: SEVERE_OLD, longevity: LONGEVITY_OLD,
      pending: [PAST_TAX],
    },
    2024: {
      status: '보건복지부 고시 제2023-289호 (2024. 1. 1.) / 제2024-123호 (2024. 7. 1., 수가 변화 없음)',
      minWage: 9860, np: 9.0, hi: 7.09, ltc: 12.95, ei: 0.9, eiStab: 0.25, wc: 0.66,
      limit: { 1: 2069900, 2: 1869600, 3: 1455800, 4: 1341800, 5: 1151600, 6: 643700 },
      care: { 30: 16630, 60: 24120, 90: 32510, 120: 41380, 150: 48250, 180: 54320, 210: 60530, 240: 66770 },
      bath: { in: 84670, home: 76340, none: 47670 },
      nurse: { 15: 40760, 30: 51110, 60: 61490 },
      day: {
        3: { 1: 39810, 2: 36850, 3: 34020, 4: 32470, 5: 30920, 6: 30920 },
        6: { 1: 53360, 2: 49420, 3: 45620, 4: 44070, 5: 42500, 6: 42500 },
        8: { 1: 66360, 2: 61480, 3: 56760, 4: 55210, 5: 53640, 6: 53640 },
        10: { 1: 73110, 2: 67720, 3: 62570, 4: 61000, 5: 59450, 6: 53640 },
        13: { 1: 78400, 2: 72630, 3: 67100, 4: 65540, 5: 63990, 6: 53640 },
      },
      short: { d: { 1: 70500, 2: 65280, 3: 60310, 4: 58720, 5: 57110, 6: 0 } },
      home: { d: { 1: 84240, 2: 78150, 3: 73800, 4: 73800, 5: 73800, 6: 0 } },
      group: { d: { 1: 71010, 2: 65890, 3: 60740, 4: 60740, 5: 60740, 6: 0 } },
      add: { night: 30, sunday: 30, holiday: 50, nurseHoliday: 50, dayEvening: 20, dayHoliday: 30, nurseVisit: 3000 },
      laborRatio: { care: 86.6, bath: 49.8, nurse: 60.4, day: 48.7, short: 59.0, home: 61.1, group: 65.4 },
      severe: SEVERE_OLD, longevity: LONGEVITY_OLD,
      pending: [PAST_TAX],
    },
    2025: {
      status: '보건복지부 고시 제2024-295호 (2025. 1. 1.) / 제2025-27호 (2025. 2. 11.) / 제2025-115호 (2025. 7. 1.)',
      minWage: 10030, np: 9.0, hi: 7.09, ltc: 12.95, ei: 0.9, eiStab: 0.25, wc: 0.66,
      limit: { 1: 2306400, 2: 2083400, 3: 1485700, 4: 1370600, 5: 1177000, 6: 657400 },
      care: { 30: 16940, 60: 24580, 90: 33120, 120: 42160, 150: 49160, 180: 55350, 210: 61670, 240: 68030 },
      bath: { in: 86480, home: 77970, none: 48690 },
      nurse: { 15: 41710, 30: 52310, 60: 62930 },
      day: {
        3: { 1: 40650, 2: 37630, 3: 34740, 4: 33160, 5: 31580, 6: 31580 },
        6: { 1: 54490, 2: 50470, 3: 46590, 4: 45000, 5: 43400, 6: 43400 },
        8: { 1: 67770, 2: 62780, 3: 57960, 4: 56380, 5: 54780, 6: 54780 },
        10: { 1: 74660, 2: 69160, 3: 63900, 4: 62290, 5: 60710, 6: 54780 },
        13: { 1: 80060, 2: 74170, 3: 68520, 4: 66930, 5: 65350, 6: 54780 },
      },
      short: { d: { 1: 71970, 2: 66640, 3: 61560, 4: 59940, 5: 58300, 6: 0 } },
      home: { d: { 1: 90450, 2: 83910, 3: 79240, 4: 79240, 5: 79240, 6: 0 } },
      group: { d: { 1: 72480, 2: 67250, 3: 62000, 4: 62000, 5: 62000, 6: 0 } },
      add: { night: 30, sunday: 30, holiday: 50, nurseHoliday: 50, dayEvening: 20, dayHoliday: 30, nurseVisit: 3000 },
      laborRatio: { care: 86.6, bath: 49.6, nurse: 60.1, day: 48.5, short: 58.8, home: 62.5, group: 65.1 },
      severe: SEVERE_OLD, longevity: LONGEVITY_OLD,
      pending: [PAST_TAX],
    },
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

  // 국민연금 기준소득월액 상·하한: 매년 7월에 바뀜
  const NP_BASE = [
    { from: '2026-07', min: 410000, max: 6590000 },
    { from: '2025-07', min: 400000, max: 6370000 },
    { from: '2024-07', min: 390000, max: 6170000 },
    { from: '2023-07', min: 370000, max: 5900000 },
    { from: '2022-07', min: 350000, max: 5530000 },
    { from: '2021-07', min: 330000, max: 5240000 },
  ];

  // 장기근속 장려금 (계속근무 개월 수 하한, 월 금액). 사업주 보험료와 퇴직적립금이 포함된 금액
  const LONGEVITY = {
    facility: [[84, 180000], [60, 160000], [36, 140000], [12, 50000]],
    visit: [[84, 150000], [60, 130000], [36, 110000], [12, 50000]],
    minHours: { facility: 120, visit: 60 },
  };

  // 1·2등급 중증 수급자 가산 (본인부담 없음, 해당 요양보호사에게 지급)
  const SEVERE = {
    care: [[180, 6000], [120, 4000], [60, 2000]],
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
    const { changes, ...own } = YEARS[use]; let base = own;
    (changes || []).forEach((c) => { const { from, ...v } = c; if (ym >= from) base = deepMerge(base, v); });
    const merged = deepMerge(base, (overrides && overrides[use]) || {});
    const np = NP_BASE.find((b) => ym >= b.from) || NP_BASE[NP_BASE.length - 1];
    merged.year = use;
    merged.fallback = use !== year;
    merged.wageYear = use; // 최저임금이 어느 해 값인지
    merged.npMin = np.min;
    merged.npMax = np.max;
    return merged;
  }

  // 그 달 기준값에 맞는 중증 가산. 기준값에 따로 없으면(2026년부터, 예전에 마감한 달) 지금 기준
  const severeOf = (r) => { const s = (r && r.severe) || SEVERE; return { care: (min) => (s.care.find((t) => min >= t[0]) || [0, 0])[1], bathPerWorker: s.bathPerWorker, dailyMax: s.dailyMax }; };
  const longevityOf = (r) => (r && r.longevity) || LONGEVITY;

  Object.assign(LTC, {
    severeOf, longevityOf, GRADES, CARE_CODES, SERVICES, YEARS, NP_BASE, LONGEVITY, SEVERE, COPAY, JOBS, ratesFor, deepMerge,
  });
})(typeof window !== 'undefined' ? window : globalThis);
