/* 예산서 한 부의 내용과 계산: 이용 그룹(급여수입), 인력(인건비), 세입·세출 항목, 추경·전년도 이월, 단계별 확인.
   화면과 무관한 순수 함수만 둔다. 화면은 budget-write-ui.js, 인쇄물은 budget-doc-forms.js.
   예산서 모양(필드 이름)은 케어예산의 이전용 파일과 같아서 그 파일을 그대로 가져올 수 있다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {}, B = LTC.budget;
  const D = LTC.bdoc = { overrides: () => null };
  const sum = (l, f) => l.reduce((a, x) => a + (f ? f(x) : x), 0), won = (v) => `${Math.round(v || 0).toLocaleString('ko-KR')}원`, won2 = (v) => `${(v || 0).toLocaleString('ko-KR', { maximumFractionDigits: 2 })}원`;
  const clone = (v) => JSON.parse(JSON.stringify(v)), two = (v) => Math.round(v * 100 + 1e-7) / 100;
  let seq = 0; const uid = () => `b${Date.now().toString(36)}${(seq += 1).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

  /* ---------- 원 단위 셈 ----------
     소수가 있는 수량·요율을 곱할 때 0.1원씩 어긋나지 않게 분수로 셈한다. how: 0 버림, 1 올림, 2 반올림 */
  function parts(v) { const [m, e] = String(Number(v) || 0).split('e'), dot = (m.split('.')[1] || '').length - Number(e || 0); return [BigInt(m.replace('.', '')) * 10n ** BigInt(Math.max(0, -dot)), 10n ** BigInt(Math.max(0, dot))]; }
  function exact(how, step, list, by) { const [bn, bd] = parts(by === undefined ? 1 : by); let up = bd, low = bn * BigInt(step); list.forEach((v) => { const [a, b] = parts(v); up *= a; low *= b; }); if (!low) return 0; return Number((up + (how === 1 ? low - 1n : how === 2 ? low / 2n : 0n)) / low) * step; }
  const ceil1 = (...l) => exact(1, 1, l), round1 = (...l) => exact(2, 1, l), cut10 = (...l) => exact(0, 10, l), round10 = (...l) => exact(2, 10, l);
  const yearly = (month, months, count) => ceil1(ceil1(month, months), count === undefined ? 1 : count);

  /* ---------- 유형·등급·수가 ---------- */
  const TYPES = ['방문요양', '방문목욕', '주야간보호', '방문간호', '단기보호', '노인요양시설', '공동생활가정', '복지용구'], BIZ = ['care', 'bath', 'day', 'nurse', 'short', 'home', 'group', 'equip'];
  const GRADES = ['1등급', '2등급', '3등급', '4등급', '5등급', '인지지원등급'], KINDS = ['본예산', '추가경정예산'];
  /* 방문요양·방문목욕·방문간호는 등급이 달라도 수가가 같아 1~2등급, 3~4등급, 5등급으로 묶는다. 다른 유형은 등급마다 수가가 달라 그대로 둔다 */
  const joined = (t) => t === 0 || t === 1 || t === 3, BANDS = [[0, '1~2등급'], [2, '3~4등급'], [4, '5등급']], band = (t, g) => (joined(t) ? (g >= 4 ? 4 : g >= 2 ? 2 : 0) : g);
  const gradeName = (t, g) => (joined(t) ? BANDS.find((b) => b[0] === band(t, g))[1] : GRADES[g]), limitGrade = (t, g) => (joined(t) ? { 0: 1, 2: 3, 4: 4 }[band(t, g)] : g);   // 묶은 등급은 낮은 쪽 한도로 살핀다
  const stays = (t) => [2, 4, 5, 6].includes(t), lives = (t) => t === 5 || t === 6, visits = (t) => [0, 1, 3].includes(t), coRates = (t) => (lives(t) ? [20, 12, 8, 0] : [15, 9, 6, 0]);
  // 우리 기준값 표에 없는 지난해. 보건복지부 고시 제2024-295호(2025), 제2023-289호(2024), 제2022-301호(2023)
  const PAST = {
    2025: { min: 10030, pension: 4.5, health: 3.545, care: 0.9182, accident: 0.66, bounds: [[390000, 6170000], [400000, 6370000]], ratio: [86.6, 49.6, 48.5, 60.1, 58.8, 62.5, 65.1], limits: [2306400, 2083400, 1485700, 1370600, 1177000, 657400], home: [16940, 24580, 33120, 42160, 49160, 55350, 61670, 68030], bath: [86480, 77970, 48690], nurse: [41710, 52310, 62930], day: [[40650, 37630, 34740, 33160, 31580, 31580], [54490, 50470, 46590, 45000, 43400, 43400], [67770, 62780, 57960, 56380, 54780, 54780], [74660, 69160, 63900, 62290, 60710, 54780], [80060, 74170, 68520, 66930, 65350, 54780]], short: [71970, 66640, 61560, 59940, 58300], facility: [[90450, 83910, 79240], [86030, 79810, 75360]], group: [72480, 67250, 62000] },
    2024: { min: 9860, pension: 4.5, health: 3.545, care: 0.9182, accident: 0.66, bounds: [[370000, 5900000], [390000, 6170000]], ratio: [86.6, 49.8, 48.7, 60.4, 59, 61.1, 65.4], limits: [2069900, 1869600, 1455800, 1341800, 1151600, 643700], home: [16630, 24120, 32510, 41380, 48250, 54320, 60530, 66770], bath: [84670, 76340, 47670], nurse: [40760, 51110, 61490], day: [[39810, 36850, 34020, 32470, 30920, 30920], [53360, 49420, 45620, 44070, 42500, 42500], [66360, 61480, 56760, 55210, 53640, 53640], [73110, 67720, 62570, 61000, 59450, 53640], [78400, 72630, 67100, 65540, 63990, 53640]], short: [70500, 65280, 60310, 58720, 57110], facility: [[84240, 78150, 73800], [80630, 74810, 68990]], group: [71010, 65890, 60740] },
    2023: { min: 9620, pension: 4.5, health: 3.545, care: 0.9082, accident: 0.7, bounds: [[350000, 5530000], [370000, 5900000]], ratio: [86.6, 50.1, 49, 60.9, 59.3, 61.4, 65.8], limits: [1885000, 1690000, 1417200, 1306200, 1121100, 624600], home: [16190, 23480, 31650, 40280, 46970, 52880, 58930, 65000], bath: [82160, 74070, 46250], nurse: [39440, 49460, 59500], day: [[38630, 35760, 33010, 31510, 30000, 30000], [51780, 47960, 44270, 42770, 41240, 41240], [64400, 59660, 55080, 53580, 52050, 52050], [70950, 65720, 60720, 59190, 57690, 52050], [76080, 70480, 65110, 63600, 62100, 52050]], short: [63250, 58570, 54110, 52680, 51240], facility: [[81750, 75840, 71620], [78250, 72600, 66950]], group: [68780, 63820, 58830] },
  };
  // 장기요양보험료율(보수월액 기준). 건강보험료에 이 값 ÷ 건강보험료율을 곱한다
  const CARE_RATE = { 2026: 0.9448, 2027: 0.9994 }, FACILITY2 = { 2026: [88520, 82120, 77540] };
  const YEARS = () => Object.keys(LTC.YEARS).map(Number).filter((y) => y > 2022).sort((a, b) => b - a), yearDays = (y) => (y % 4 === 0 ? 366 : 365);
  // 그해 기준값. 설정에서 고친 값(rateOverrides)이 있으면 그 값을 쓴다
  function rates(d) {
    const y = d.year; if (PAST[y]) return PAST[y];
    const r = LTC.ratesFor(`${y}-01`, D.overrides()), r2 = LTC.ratesFor(`${y}-07`, D.overrides()), own = LTC.YEARS[y] || {}, six = (o) => [1, 2, 3, 4, 5, 6].map((g) => o[g]), five = (o) => six(o).slice(0, 5), three = (o) => six(o).slice(0, 3);
    return { min: r.minWage, pension: two(r.np / 2), health: Number((r.hi / 2).toFixed(4)), care: CARE_RATE[y] && own.ltc === r.ltc && own.hi === r.hi ? CARE_RATE[y] : Number((r.hi * r.ltc / 100).toFixed(4)), accident: r.wc, employment: two(r.ei + r.eiStab), bounds: [[r.npMin, r.npMax], [r2.npMin, r2.npMax]], ratio: BIZ.map((b) => r.laborRatio[b] || 0), limits: six(r.limit),
      home: LTC.CARE_CODES.map((c) => r.care[c]), bath: ['in', 'home', 'none'].map((c) => r.bath[c]), nurse: ['15', '30', '60'].map((c) => r.nurse[c]), day: ['3', '6', '8', '10', '13'].map((c) => six(r.day[c])), short: five(r.short.d), facility: [three(r.home.d)].concat(FACILITY2[y] ? [FACILITY2[y]] : []), group: three(r.group.d) };
  }
  /* 예산을 짤 해: 10월부터는 다음 해 예산을 짜는 때로 본다. 그해 수가가 아직 없으면 있는 가장 늦은 해 */
  const budgetYear = (today) => Math.min(Number(today.slice(0, 4)) + (Number(today.slice(5, 7)) >= 10 ? 1 : 0), Math.max(...YEARS()));
  /* 연도를 고르지 않은 채 올해로 시작했던 새 본예산을 예산을 짤 해로 옮긴다 */
  const lateYear = (d, today) => !d.kind && !d.yearSet && d.year < budgetYear(today) && (!!d.auto || empty(d)) && !d.priorYear;
  // 하반기 국민연금 상·하한은 아직 정해지지 않은 해에는 예산서에서 직접 고칠 수 있다
  const openYear = (y) => !PAST[y] && y > 2026, ratioOpen = (y) => openYear(y) && !(LTC.YEARS[y] || {}).gosi; // 인건비 지출비율까지 고시되지 않은 해
  const pensionBounds = (d) => { const [a, b] = rates(d).bounds; return openYear(d.year) ? [a, [d.pensionMin == null ? b[0] : d.pensionMin, d.pensionMax == null ? b[1] : d.pensionMax]] : [a, b]; };
  const INS = ['국민연금', '건강보험', '장기요양보험', '고용보험', '산재보험'];
  const insurance = (d) => { const a = rates(d); return [a.pension, a.health, Number((a.care / (a.health * 2) * 100).toFixed(2)), d.employment == null ? a.employment || 1.15 : d.employment, d.accident == null ? a.accident : d.accident]; };
  const threshold = (d) => (d.type === 7 ? 0 : ratioOpen(d.year) && d.ratioOverride != null ? d.ratioOverride : rates(d).ratio[d.type] || 0);
  function options(y, t) {
    const n = y < 2025 ? '2.3' : '2.1';
    return [[30, 60, 90, 120, 150, 180, 210, 240].map((m) => `${m}분 이상`).concat('가족요양 60분', '가족요양 90분'), ['차량 이용 · 차량 내 목욕', '차량 이용 · 가정 내 목욕', '차량 미이용'], ['3시간 이상 6시간 미만', '6시간 이상 8시간 미만', '8시간 이상 10시간 미만', '10시간 이상 13시간 이하', '13시간 초과'], ['15분 이상 30분 미만', '30분 이상 60분 미만', '60분 이상'], ['단기보호 1일'], y >= 2027 ? ['노인요양시설 1일 기본수가'] : [`입소자 ${n}명당 1명 이상`, `입소자 ${n}명당 1명 미만`], ['공동생활가정 1일'], ['구입', '월 대여']][t];
  }
  function price(d, g) { const a = rates(d), i = g.tier, k = g.grade, three = Math.min(k, 2); return Number([() => a.home[i === 8 ? 1 : i === 9 ? 2 : i], () => a.bath[i], () => (a.day[i] || [])[k], () => a.nurse[i], () => a.short[k], () => (a.facility[i] || [])[three], () => a.group[three], () => g.unit][d.type]()) || 0; }

  /* ---------- 과목 ----------
     이름과 번호는 budget.js의 과목표(재무·회계 규칙 별표)를 쓴다. 인건비 다섯 과목은 직접비·간접비로 나눠 적는다 */
  const PAYS = ['급여', '각종수당', '일용잡급', '퇴직금 및 퇴직적립금', '사회보험부담금'], OLD = { 직원식대: '직원식재료비수입', 기타후생경비: '기타운영비', 공공요금: '공공요금 및 제세공과금', 제세공과금: '공공요금 및 제세공과금' }, TWIN = { 장의비: 'o315', 이자지불금: 'o612' }, NORATE = '가산금수입(비율 제외)', SELF = '본인부담금수입', FUND = '장기요양급여수입';
  const nameOf = (cat) => (OLD[cat] || cat).replace(/\((직접비|간접비|비율 제외)\)$/, '');
  function account(side, cat) { const n = nameOf(cat), s = side === 'income' ? 'i' : 'o'; if (s === 'o' && TWIN[n]) return B.accountOf(TWIN[n]); return B.ALL.find((a) => a.side === s && a.name === n) || null; }
  const regimeOf = (d) => (d.code ? B.ruleOf(d.code) : d.regime || 0);
  const permitted = (rule, side, cat) => { const n = nameOf(cat), a = account(side, cat); if (!a) return false; if (n === '장례비' || n === '이자지급금') return rule !== 2; if (TWIN[n]) return rule !== 1; return !rule || B.allowed(a.key, rule); };
  function label(side, cat, rule) { const a = account(side, cat); if (!a) return cat; const n = OLD[cat] || cat; return `${a.code} ${a.code === 133 && side !== 'income' && rule === 2 ? '공공요금 및 각종 세금공과금' : n.replace(/\((직접비|간접비)\)$/, '')}`; }
  const catsOf = (side) => (side === 'income' ? B.ALL.filter((a) => a.side === 'i' && !['i112', 'i611'].includes(a.key)).flatMap((a) => (a.key === 'i612' ? [a.name, NORATE] : [a.name])) : B.ALL.filter((a) => a.side === 'o' && !B.PAY.includes(a.key)).flatMap((a) => (a.key === 'o315' ? ['장례비', '장의비'] : a.key === 'o612' ? ['이자지급금', '이자지불금'] : [a.name])));
  const choices = (d, side) => catsOf(side).filter((c) => permitted(regimeOf(d), side, c));

  /* ---------- 빈 예산서와 줄 ---------- */
  const FAMILY = { 8: { freq: 20, hours: 1 }, 9: { freq: 30.4, hours: 1.5 } }, familyOf = (t, tier) => (t === 0 ? FAMILY[tier] : null);
  const newGroup = (t) => { const y = lives(t) || t === 7; return { tier: [5, 2, 2, 1, 0, 0, 0, 0][t], grade: 2, count: 0, co: coRates(t)[0], freq: [20, 4, 20, 4, 6, 365, 365, 1][t], period: y ? '연' : '월', span: y ? 1 : 12, item: '', unit: 0 }; };
  const COMMON = ['요양보호사', '사회복지사', '시설장', '간호사', '간호조무사', '조리원', '운전원', '물리치료사', '작업치료사'], HOUSE = COMMON.concat('사무국장', '사무원', '영양사', '위생원', '관리인', '계약의사');
  const MAIN = [['요양보호사', '사회복지사', '시설장', '센터장', '사무원'], ['요양보호사', '시설장', '사회복지사', '운전원', '센터장'], COMMON, ['간호사', '간호조무사', '치과위생사', '시설장', '센터장'], COMMON, HOUSE, HOUSE, ['관리직', '관리책임자', '사무원', '판매원', '배송원', '시설장']];
  const ROLES = Array.from(new Set(MAIN.flat().concat('의사', '한의사', '보조원', '조리사', '프로그램관리자', '재활치료사', '사무보조원', '선임 요양보호사', '팀장급 요양보호사')));
  // 직접 인건비에 드는 직종: 「장기요양급여 제공기준 및 급여비용 산정방법 등에 관한 고시」 제11조의2
  const DIRECT = [['사회복지사'], [], 0, ['간호사', '간호조무사', '치과위생사'], ['간호사', '간호조무사', '사회복지사'], 0, 0, []], WIDE = ['사회복지사', '간호사', '간호조무사', '물리치료사', '작업치료사'];
  const roleOf = (t, role) => { const care = role === '요양보호사' || role === '선임 요양보호사'; return { direct: t !== 7 && ((t !== 3 && care) || (DIRECT[t] || WIDE).includes(role)), basis: care ? '시급' : '월급' }; };
  const UNITS = ['시간당', '일당', '월정액'], FIXED = ['주휴수당', '연차수당'], EXTRA = ['식대', '교통비', '직책수당', '자격수당', '근속수당', '장기근속장려금', '목욕수당', '연장근로수당', '야간근로수당', '휴일근로수당', '차량유지비', '통신비', '처우개선비', '명절수당', '위험수당'], unitOf = (basis) => ({ 시급: '시간당', 일급: '일당' }[basis] || '월정액');
  // 수당 줄. 앞 두 줄은 늘 주휴·연차수당이다. 예전 모양(allowance 한 금액)이면 줄로 바꿔 읽는다
  function extras(p) {
    if (p.allowances && (!p.allowance || p.allowances.some((r) => r.amount))) return p.allowances.map((r) => (r.unit === '월 정액' ? Object.assign({}, r, { unit: '월정액' }) : r));
    const unit = unitOf(p.basis); return FIXED.map((name) => ({ name, unit, amount: 0 })).concat(p.allowance ? { name: '기존 월 수당', unit: '월정액', amount: p.allowance } : { name: '기타수당 1', unit, amount: 0 });
  }
  const extraName = (r, i) => FIXED[i] || String(r.name || '').trim() || `기타수당 ${i - 1}`;
  const newPerson = (t) => { const role = MAIN[t][0], def = roleOf(t, role); return Object.assign({ role }, def, visits(t) ? { allowances: extras(def).map((r, i) => (i < 2 ? Object.assign(r, { auto: true }) : r)) } : {}, { nickname: '', count: 1, wage: 0, hours: 120, days: 0, allowance: 0, daily: 0, start: 1, months: 12, cover: [true, true, true, true, true, true] }); };
  const newLine = (cat, amount, times, qty) => ({ uid: uid(), cat, price: amount || 0, times: times === undefined ? 1 : times, qty: qty === undefined ? 1 : qty, memo: '', cycles: 1, byPoint: false, points: 0, factor: 1 });
  const blank = (year, type) => ({ year, type, regime: 0, reason: '', kind: 0, name: '', code: '', capacity: 0, round: 1, groups: [newGroup(type)], staff: [newPerson(type)], income: [], cost: [], accident: null, employment: null, previous: {} });

  /* ---------- 급여비용(이용 그룹) ----------
     청구 방식대로 1인 한 주기 금액과 본인부담금에서 10원 미만을 버리고, 공단부담금은 나머지로 한다.
     fix가 있는 그룹은 예전에 금액만 적어 둔 급여수입이다 */
  const familyHours = (t, g) => { const f = familyOf(t, g.tier); return f ? Math.round(g.freq * 100 * f.hours + 1e-7) / 100 : null; };
  function groupCost(d, g) {
    if (g.fix) { const self = Math.round(g.fix.self || 0), fund = Math.round(g.fix.fund || 0); return Object.assign({}, g, { unit: 0, sessions: 0, self, fund, total: self + fund, label: '전에 적은 급여수입', familyHours: null }); }
    const unit = price(d, g), one = d.type === 7 && g.tier === 1 ? round10(unit, g.freq) : cut10(unit, g.freq), mine = cut10(one, g.co, 0.01), total = cut10(one, g.count, g.span), self = cut10(mine, g.count, g.span);
    return Object.assign({}, g, { unit, sessions: Number((g.count * g.freq * g.span).toFixed(6)), total, self, fund: total - self, label: `${d.type === 7 ? g.item : gradeName(d.type, g.grade)} · ${options(d.year, d.type)[g.tier] || ''}`, familyHours: familyHours(d.type, g) });
  }
  // 제공 시간이나 주기를 바꾸면 가족요양 횟수처럼 정해진 값이 함께 바뀐다
  function pickTier(t, g, tier) { const f = familyOf(t, tier); if (f) return { tier, period: '월', freq: f.freq, span: g.period === '월' ? g.span : 12 }; return familyOf(t, g.tier) && g.period === '월' ? { tier, freq: newGroup(t).freq } : { tier }; }
  const pickPeriod = (t, g, period) => ({ period, span: { 월: 12, 주: 52, 연: 1 }[period], freq: (period === '월' && (familyOf(t, g.tier) || {}).freq) || 1 });
  // 아직 급여를 적지 않은 요양보호사 한 줄뿐이면, 한 그룹의 가족요양 시간을 그대로 근무시간으로 넣어 준다
  function sameHours(d, g, o) {
    const p = d.staff[0]; if (d.type !== 0 || d.groups.length !== 1 || d.staff.length !== 1 || p.role !== '요양보호사' || p.basis !== '시급' || p.wage || p.count !== 1) return null;
    const plan = (x) => { const h = familyHours(0, x); return h != null && x.period === '월' && x.freq <= 31 ? { hours: h, days: x.freq, dayHours: FAMILY[x.tier].hours } : { hours: 120, days: 0, dayHours: 0 }; }, was = plan(g), now = plan(Object.assign({}, g, o));
    if (p.hours !== was.hours || p.days !== was.days || (p.dayHours || 0) !== was.dayHours || (!now.days && !was.days)) return null; return [Object.assign({}, p, now)];
  }

  /* ---------- 인건비 ----------
     주휴 = 기본 × 8 ÷ 40, 연차 = 기본 × 8 × 15 ÷ (174 × 12). 총시급(총일급)을 적으면 기본을 거꾸로 셈하고, 1원 차이는 마지막 자동 수당에 넣는다 */
  const wageParts = (base) => { const holiday = Math.round(base * 8 / 40), leave = Math.round(base * 8 * 15 / (174 * 12)); return { base, holiday, leave, total: base + holiday + leave }; };
  const perDay = (r, hours) => (r.unit === '일당' ? r.amount : r.unit === '시간당' ? ceil1(r.amount, hours) : 0);
  function splitWage(all, rows, dayHours) {
    const a0 = !!(rows[0] || {}).auto, a1 = !!(rows[1] || {}).auto, fixed = sum(rows.map((r, i) => ((i === 0 && a0) || (i === 1 && a1) ? 0 : ceil1(dayHours == null ? (r.unit === '시간당' ? r.amount : 0) : perDay(r, dayHours))))), room = Math.max(0, ceil1(all) - fixed);
    const near = Math.round(room / (1 + (a0 ? 8 / 40 : 0) + (a1 ? 8 * 15 / (174 * 12) : 0))), fits = (b) => { const x = wageParts(b); return b >= 0 && b + (a0 ? x.holiday : 0) + (a1 ? x.leave : 0) === room; }, hit = [near, near - 1, near + 1].find(fits), base = hit === undefined ? near : hit;
    const holiday = a0 ? (a1 ? wageParts(base).holiday : room - base) : 0, leave = a1 ? room - base - holiday : 0; return { base, holiday, leave, fixed, valid: base > 0 && leave >= 0 && holiday >= 0 };
  }
  const needsHours = (p) => p.basis === '시급' || (p.items || extras(p)).some((r) => r.unit === '시간당' && r.amount > 0), needsDays = (p) => p.basis === '일급' || extras(p).some((r) => r.unit === '일당' && r.amount);
  // 케어예산의 옛 파일에서 온 일급 줄을 지금 모양으로 바꾼다
  function modern(p) {
    if (!p.family90 && (p.basis !== '일급' || p.dayHours !== undefined || p.targetDaily !== undefined)) return p;
    const n = Object.assign({}, p), was = n.family90; delete n.family90;
    if (was) { const day = p.basis === '일급', goal = day ? p.wage : (p.basisWages || {}).일급; n.dayHours = 1.5; if (goal != null) { n.targetDaily = goal; const b = splitWage(goal, extras(p), 1.5).base; if (day) n.wage = b; else n.basisWages = Object.assign({}, n.basisWages, { 일급: b }); } } else { n.targetDaily = null; n.allowances = extras(p).map((r, i) => (i < 2 ? Object.assign({}, r, { auto: false }) : r)); if (!needsHours(p)) n.dayHours = 0; }
    return n;
  }
  const locked = (t, p) => (p.basis === '일급' && p.targetDaily != null ? splitWage(p.targetDaily, extras(p), p.dayHours == null ? 0 : p.dayHours) : visits(t) && p.basis === '시급' && p.targetHourly != null ? splitWage(p.targetHourly, extras(p)) : null);
  /* 인력 한 줄을 고칠 때 함께 바뀌는 값. 급여 방식을 바꾸면 방식마다 적어 둔 금액을 기억한다 */
  function personEdit(t, p, o) {
    const out = Object.assign({}, o), basis = o.basis || p.basis, moved = basis !== p.basis;
    if (moved) { out.basisWages = Object.assign({}, p.basisWages, { [p.basis]: p.wage }); out.wage = out.basisWages[basis] == null ? (!p.basisWages && basis !== '일급' ? p.alternateWage : 0) || 0 : out.basisWages[basis]; if (basis === '일급') { out.days = p.days || 0; out.dayHours = p.dayHours || 0; } }
    const own = basis === '일급' || (visits(t) && basis === '시급'), goal = basis === '일급' ? 'targetDaily' : 'targetHourly', begin = own && (moved || o.wage !== undefined || o[goal] !== undefined);
    if (o.wage !== undefined && basis !== '월급') out[goal] = null;
    if (moved || begin) { out.allowances = extras(p).map((r, i) => { if (r.amount || r.auto === false) return r; if (i < 2 && p.allowance) return Object.assign({}, r, { auto: false }); if (begin && i < 2) return Object.assign({}, r, { unit: unitOf(basis), auto: true }); return moved ? Object.assign({}, r, { unit: unitOf(basis) }) : r; }); out.allowance = 0; }
    const s = locked(t, Object.assign({}, p, out)); if (s) out.wage = s.base; return out;
  }
  /* 사업주 부담 보험료. 매달 10원 미만을 버리고, 국민연금은 상·하반기 상·하한을 따로 쓴다 */
  function fees(p, month, d) {
    const a = rates(d), r = insurance(d), first = Math.max(0, Math.min(p.months, 7 - p.start)), spans = [first, two(p.months - first)], prem = (base, rate) => exact(0, 10, [base, rate], 100);
    const base = pensionBounds(d).map(([lo, hi]) => (month ? Math.max(lo, Math.min(hi, Math.floor(month / 1000) * 1000)) : 0)), health = prem(month, r[1]);
    const each = [sum(base.map((b, i) => prem(b, r[0]) * Math.round(spans[i] * 100))) / 100, health, exact(0, 10, [health, a.care], a.health * 2), prem(month, 0.9) + prem(month, two(r[3] - 0.9)), prem(month, r[4])];
    return each.map((v, i) => (!p.cover[i] || (i === 2 && !p.cover[1]) ? 0 : cut10(cut10(v, i ? p.months : 1), p.count)));
  }
  function wageWarning(year, p, min) {
    if (!p.wage) return ''; const day = p.basis === '일급', month = p.basis === '월급', hours = day ? p.dayHours : month ? 209 : 1; if (!hours) return '';
    const low = Math.ceil(min * hours - 1e-7); if (p.wage >= low) return ''; const less = low - p.wage < 1 ? '1원 미만' : won(Math.ceil(low - p.wage));
    return month ? `기본 월급 ${won2(p.wage)}이 ${year}년 최저시급 ${won(min)}의 월 환산액 ${won(low)}(주 40시간, 월 209시간)보다 ${less} 낮습니다.` : day ? `기본일급 ${won2(p.wage)}이 ${year}년 최저시급 ${won(min)}의 하루 ${hours}시간 환산액 ${won(low)}보다 ${less} 낮습니다.` : `기본시급 ${won2(p.wage)}이 ${year}년 최저시급 ${won(min)}보다 ${less} 낮습니다.`;
  }
  function pay(d, raw) {
    if (raw.fix) { const values = PAYS.map((_, i) => Math.round(Number(raw.fix[i]) || 0)), all = sum(values); return Object.assign({}, raw, { wageWarning: '', split: null, baseRate: 0, totalDaily: null, totalHourly: null, monthlyRatePay: 0, baseHourly: null, base: Math.round(values[0] / Math.max(1, raw.count * raw.months)), items: [], allowance: Math.round(values[1] / Math.max(1, raw.count * raw.months)), monthly: Math.round((values[0] + values[1] + values[2]) / Math.max(1, raw.count * raw.months)), fees: [0, 0, 0, 0, values[4]], values, total: all }); }
    let p = modern(raw); const a = rates(d), day = p.basis === '일급', hour = p.basis === '시급', timed = day && p.dayHours != null, split = locked(d.type, p);
    if (split) p = Object.assign({}, p, { wage: split.base }); if (timed) p = Object.assign({}, p, { hours: Math.round((p.days || 0) * p.dayHours * 100) / 100 });
    const rate = p.wage, units = hour ? p.hours : day ? p.days || 0 : 1, base = ceil1(rate, units), auto = split || (day || (visits(d.type) && hour) ? wageParts(rate) : null);
    // 시급·일급에 든 수당은 더한 단가로 한 달을 셈한 뒤 차례로 뺀다. 따로 올림해서 1~2원 늘어나는 일을 막는다
    let rolling = rate, allowance = 0;
    const items = extras(p).map((row, i) => {
      const own = !!(auto && i < 2 && row.auto), r = own ? Object.assign({}, row, { unit: day ? '일당' : '시간당', amount: i ? auto.leave : auto.holiday }) : row, inside = day ? r.unit === '일당' || (timed && r.unit === '시간당') : hour && r.unit === '시간당';
      const dayRaw = perDay(r, timed ? p.dayHours : 0), dailyAmount = split && inside ? ceil1(dayRaw) : dayRaw, add = day ? dailyAmount : split && inside ? ceil1(r.amount) : r.amount; let month;
      if (inside) { const was = rolling; rolling = two(rolling + add); month = ceil1(rolling, units) - ceil1(was, units); } else month = ceil1(r.amount, r.unit === '일당' ? p.days || 0 : r.unit === '시간당' ? p.hours : 1);
      const was = allowance; allowance += month; return Object.assign({}, r, { auto: own, included: inside, dailyAmount, name: extraName(r, i), monthlyAmount: month, annual: yearly(allowance, p.months, p.count) - yearly(was, p.months, p.count) });
    });
    const daily = ceil1(p.daily), monthly = base + allowance + daily, five = fees(p, monthly, d), year = [base, allowance, daily].map((v) => yearly(v, p.months)), gross = sum(year);
    const values = year.map((v) => ceil1(v, p.count)).concat(p.cover[5] ? ceil1(Math.ceil(gross / 12), p.count) : 0, sum(five));
    return Object.assign({}, p, { wageWarning: wageWarning(d.year, p, a.min), split, baseRate: rate, totalDaily: day ? ceil1(rolling) : null, totalHourly: hour ? ceil1(rolling) : null, monthlyRatePay: ceil1(rolling, units), gross, baseHourly: day && p.dayHours ? Math.round(rate / p.dayHours) : hour ? p.wage : null, base, items, allowance, monthly, fees: five, values, total: sum(values) });
  }
  // 이용 그룹의 한 해 서비스 시간. 목욕 1회는 두 사람 × 1시간으로 본다
  const planned = (c, t) => (t !== 0 && t !== 1 ? null : c.groups.map((g) => g.sessions * (t === 1 ? 2 : (FAMILY[g.tier] || {}).hours || (g.tier + 1) / 2)));

  /* ---------- 전체 셈 ---------- */
  const detailAmount = (p) => round1(p.price, p.qty, p.times);
  const details = (r) => (r.details || []).filter((p) => p.price > 0).map((p) => { const amount = detailAmount(p), name = String(p.name || '').trim() || '항목 이름 없음', memo = String(r.memo || '').trim(), title = memo ? `${name} · ${memo}` : name; return Object.assign({}, p, { title, amount, why: `${title} ${won2(p.price)}${p.qty !== 1 ? ` × ${p.qty}` : ''} × ${p.times}회 = ${won(amount)}` }); });
  function calculate(d) {
    const groups = d.groups.map((g) => groupCost(d, g)), staff = d.staff.map((p) => pay(d, p)), self = sum(groups, (g) => g.self), fund = sum(groups, (g) => g.fund), labor = sum(staff, (p) => p.total), direct = sum(staff.filter((p) => p.direct), (p) => p.total); let points = 0;
    // 점수로 어림하는 가산금(청구 처리기준 제14조): 점수마다 1원 미만은 버리고 더한 뒤 10원 단위로 반올림한다
    const lines = (side) => d[side].map((r, i) => {
      const a = account(side, r.cat) || {}, base = { side, major: a.gwan || '', sub: a.hang || '', cat: r.cat, src: i, uid: r.uid };
      if (r.detailed) { const list = details(r); return Object.assign(base, { amount: sum(list, (p) => p.amount), why: list.map((p) => p.why).join('\n'), parts: list }); }
      const byPoint = r.cat === '가산금수입' && r.byPoint; let amount; if (byPoint) { const was = points; points += exact(0, 1, [fund, r.points, r.factor], r.qty || 1); amount = round10(points) - round10(was); } else amount = round1(r.price, r.qty, r.times, r.cycles);
      return Object.assign(base, { amount, points: byPoint, why: `${r.memo ? `${r.memo} · ` : ''}${byPoint ? `공단부담금 × ${r.points}점 ÷ ${r.qty}명 × ${r.factor}` : `${won2(r.price)} × ${r.qty} × ${r.times}회${r.cycles !== 1 ? ` × ${r.cycles}주기` : ''}`}` });
    });
    const incoming = [{ side: 'income', major: '입소자(이용자)부담금수입', sub: '입소(이용)비용수입', cat: SELF, amount: self, why: '이용 그룹의 본인부담금 합계' }, { side: 'income', major: '요양급여수입', sub: '요양급여수입', cat: FUND, amount: fund, why: '급여비용에서 본인부담금을 뺀 금액' }].concat(lines('income'));
    const outgoing = [true, false].flatMap((dir) => PAYS.map((name, i) => ({ side: 'cost', major: '사무비', sub: '인건비', cat: `${name}(${dir ? '직접비' : '간접비'})`, amount: sum(staff.filter((p) => p.direct === dir), (p) => p.values[i]), why: `임직원 보수 일람표 · ${name}`, dir, index: i }))).concat(lines('cost'));
    const base = d.revision || d.priorYear;
    [['income', incoming], ['cost', outgoing]].forEach(([side, rows]) => {
      const n = {}; rows.forEach((r) => { n[r.cat] = (n[r.cat] || 0) + 1; r.key = `${side}-${r.cat}-${r.uid || n[r.cat]}`; r.prev = round1((d.previous || {})[r.key] || 0); }); const have = new Set(rows.map((r) => r.key));
      ((base || {}).lines || []).filter((x) => x.key.startsWith(`${side}-`) && !have.has(x.key) && d.previous[x.key]).forEach((x) => rows.push(Object.assign({}, x, { side, amount: 0, prev: round1(d.previous[x.key]), removed: true, why: d.kind ? '기정예산에서 전액 감액' : '전년도 편성, 올해 편성 안 함' })));
    });
    const income = sum(incoming, (r) => r.amount), expense = sum(outgoing, (r) => r.amount), balance = income - expense, denom = self + fund + sum(incoming.filter((r) => r.cat === '가산금수입'), (r) => r.amount), goal = threshold(d);
    // 고시 제11조의2 제4항: 백분율의 소수 둘째 자리에서 반올림해 견준다
    const ratio = denom ? Number((BigInt(direct) * 2000n + BigInt(denom)) / (BigInt(denom) * 2n)) / 10 : 0, c = { groups, staff, incoming, outgoing, income, expense, balance, direct, labor, ratio, denom, threshold: goal };
    c.wageWarnings = staff.flatMap((p, i) => (p.wageWarning ? [`인력 ${i + 1} · ${p.role}  ${p.wageWarning}`] : [])); c.warnings = warnings(d, c); return c;
  }
  const monthUse = (g) => g.freq * (g.period === '주' ? 52 / 12 : g.period === '월' ? 1 : 1 / 12) * g.unit;
  function warnings(d, c) {
    const t = d.type, out = [], limits = rates(d).limits, say = (on, s) => { if (on) out.push(s); }, S = c.staff;
    say(S.some((p) => p.items.some((r) => r.auto)), '주휴·연차수당 자동 계산은 주 40시간, 쓰지 않은 연차 15일로 어림한 금액입니다. 실제로 줄 대상인지, 두 번 넣지 않았는지 확인하세요.');
    say(S.some((p) => p.basis === '일급' && !p.fix && p.days * p.months > yearDays(d.year)), '일급 직원의 한 해 근무일수가 그해 날수를 넘습니다. 근무일수와 근무 기간을 확인하세요.');
    say(S.some((p) => p.count > 1 || !String(p.nickname || '').trim()), '임직원 보수 일람표는 이름을 적지 않은 줄을 인원수로 묶어 표시합니다. 직원마다 성명을 적어 내야 하는지 관할 시·군·구에 확인하세요.');
    say(t === 0 && S.some((p) => ['사회복지사', '간호사', '간호조무사', '팀장급 요양보호사'].includes(p.role)), '방문요양의 사회복지사 등은 고시 제11조의2 제5항의 가산 인정 요건과 인원 한도를 확인하고, 넘는 인원은 간접비로 나누세요.');
    say(t === 6 && S.some((p) => p.role === '사회복지사' && p.direct), '공동생활가정의 사회복지사는 시설장이나 사무국장이 배치되어 있는지 확인하세요.');
    say(t !== 7 && S.some((p) => ROLES.includes(p.role) && roleOf(t, p.role).direct !== p.direct), '직종의 기본 구분과 다르게 적은 인력이 있습니다. 실제 업무와 그해 고시의 직접 인건비 대상을 확인하세요.');
    say(d.cost.some((r) => ['법인회계전출금', '기타전출금', '운영충당적립금', '시설환경개선준비금'].includes(r.cat)), '전출금과 적립금·준비금은 허용 요건과 특별회계 구분을 확인하세요.');
    say(d.cost.some((r) => r.cat === '예비비'), '예비비가 미리 알 수 없는 지출이나 예산을 넘는 지출에 대비하는 금액인지 확인하세요.');
    c.groups.forEach((g, i) => { if (g.fix) return; const lg = limitGrade(t, g.grade); say(t < 5 && monthUse(g) > limits[lg], `${i + 1}번 그룹의 1인 월평균 이용액이 ${joined(t) ? `${GRADES[lg]} ` : ''}기본 한도 ${won(limits[lg])}을 넘습니다. 추가 한도와 비급여인지 확인하세요.`); say(t === 0 && g.tier === 9, '가족요양 90분은 고시 제23조의 예외 요건을 확인하세요.'); say(t === 0 && [6, 7].includes(g.tier) && g.grade >= 2, '3~5등급의 장시간 방문요양은 고시 제19조의 산정 조건을 확인하세요.'); });
    out.push(...c.wageWarnings);
    say(c.threshold && c.ratio < c.threshold, `예상 직접 인건비 비율이 ${ratioOpen(d.year) ? '참고 기준' : '고시 기준'} ${c.threshold}%보다 낮습니다. 직접비 대상 직종과 가산금을 확인하세요.`);
    say(c.balance, `${c.balance > 0 ? '세입이 세출보다' : '세출이 세입보다'} ${won(Math.abs(c.balance))} 많습니다. 내기 전에 예산을 맞추세요.`); return Array.from(new Set(out));
  }

  /* ---------- 단계마다 빠진 것 ---------- path는 화면의 칸을 찾아가는 이름 */
  function issues(d, step) {
    const out = [], add = (path, section, title, text) => out.push({ path, section, title, text });
    if (step === 0) { if (!String(d.name).trim()) add('name', '', '기관명', '기관명을 입력해 주세요.'); if (d.code && !/^\d{11}$/.test(d.code)) add('code', '', '장기요양기관기호', '기관기호는 숫자 11자리로 입력해 주세요.'); if (d.kind && !d.round) add('round', '예산 구분', '추경 차수', '추경 차수를 입력해 주세요.'); }
    if (step === 1) {
      const day = stays(d.type), full = yearDays(d.year), word = day ? '1인당 이용일수' : '1인당 이용 횟수'; if (!d.groups.length) add('groups', '', '이용 그룹', '이용 그룹을 추가해 주세요.');
      d.groups.forEach((g, i) => {
        if (g.fix) return; const say = (k, title, text) => add(`groups.${i}.${k}`, `이용 그룹 ${i + 1}`, title, text), most = { 월: 31, 주: 7, 연: full }[g.period];
        if (d.type === 7 && !String(g.item || '').trim()) say('item', '품목', '제품명을 입력해 주세요.'); if (!g.count) say('count', '이용 인원', '이용 인원을 입력해 주세요.');
        if (!g.freq) say('freq', word, `${word}를 입력해 주세요.`); else if (day && g.freq > most) say('freq', word, `${g.period} 이용일수는 ${most}일 이내로 입력해 주세요.`); else if (day && g.freq * g.span > full) say('freq', word, `한 해 이용일수가 ${full}일을 넘습니다. 이용일수와 기간을 확인해 주세요.`); else if (d.type === 0 && g.tier === 8 && ((g.period === '월' && g.freq > 20) || g.freq * g.span > 240)) say('freq', word, '가족요양 60분은 월 20일, 한 해 240일 이내로 입력해 주세요.');
        if (!g.span) say('span', '산정 기간', '산정 기간을 입력해 주세요.'); else if (g.span > { 월: 12, 주: 53, 연: 1 }[g.period]) say('span', '산정 기간', '산정 기간이 1년을 넘습니다.'); if (d.type === 7 && !g.unit) say('unit', '제품별 급여 단가', '급여 단가를 입력해 주세요.');
      });
    }
    if (step === 2) {
      const set = '사업장 보험요율 및 지출비율 설정', [lo, hi] = pensionBounds(d)[1]; if (!lo) add('pensionMin', set, '하반기 국민연금 하한액', '국민연금 하한액을 입력해 주세요.'); if (!hi || hi <= lo) add('pensionMax', set, '하반기 국민연금 상한액', hi ? '국민연금 상한액은 하한액보다 커야 합니다.' : '국민연금 상한액을 입력해 주세요.'); if (openYear(d.year) && d.type !== 7 && d.ratioOverride === 0) add('ratioOverride', set, '인건비 지출비율 참고 기준', '인건비 지출비율 기준을 입력해 주세요.');
      if (!d.staff.length) add('staff', '', '인력', '인력을 추가해 주세요.');
      d.staff.forEach((raw, i) => {
        const p = modern(raw), day = p.basis === '일급', hour = p.basis === '시급', vh = hour && visits(d.type), byBase = (day && p.targetDaily === null) || (vh && p.targetHourly === null), wage = day ? (byBase ? '기본일급' : '총일급') : hour ? (vh && !byBase ? '총시급' : '기본시급') : '기본 월급', role = String(p.role || '').trim(), say = (k, title, text) => add(`staff.${i}.${k}`, `인력 ${i + 1}${role ? ` · ${role}` : ''}`, title, text);
        if (!role) say('role', '직종 직접 입력', '직종을 입력해 주세요.'); if (!p.count) say('count', '인원', '인원을 입력해 주세요.'); if (p.fix) return;
        if (needsDays(p) && !(p.days > 0 && p.days <= 31)) say('days', '월 근무일수', p.days ? '월 근무일수는 31일 이내로 입력해 주세요.' : '월 근무일수를 입력해 주세요.');
        if (needsHours(p)) { if (day && p.dayHours != null) { if (!p.dayHours) say('dayHours', '1일 근무시간', '시간당 수당을 계산하려면 1일 근무시간을 입력해 주세요.'); } else if (!p.hours) say('hours', '월 근무시간', '월 근무시간을 입력해 주세요.'); }
        const s = locked(d.type, p); if (s && !s.valid && s.fixed > 0) say('wage', wage, day ? '총일급은 직접 입력한 하루 수당의 합계보다 커야 합니다.' : '총시급은 직접 입력한 시간당 수당의 합계보다 커야 합니다.'); else if (!p.wage || (s && !s.valid)) say(byBase ? 'baseRate' : 'wage', wage, `${wage}을 입력해 주세요.`);
        if (!p.start) say('start', '근무 시작월', '근무 시작월을 선택해 주세요.'); if (!p.months) say('months', '근무 기간', '근무 기간을 입력해 주세요.'); else if (p.start + p.months > 13) say('months', '근무 기간', `근무 기간이 회계연도를 넘습니다. ${13 - p.start}개월 이내로 입력해 주세요.`);
      });
    }
    if (step === 1 || step === 3) {
      const side = step === 1 ? 'income' : 'cost', rule = regimeOf(d), most = 9999999999999;
      d[side].forEach((x, i) => {
        const say = (k, title, text) => add(`${side}.${i}.${k}`, `${step === 1 ? '추가 세입' : '세출'} ${i + 1} · ${x.cat}`, title, text); if (!permitted(rule, side, x.cat)) say('cat', '계정과목', `${x.cat} 과목은 이 기관에 적용되는 재무·회계 규칙에 없습니다. 계정과목을 바꿔 주세요.`);
        if (x.detailed) {
          let all = 0, used = 0; (x.details || []).forEach((p, j) => {
            const name = String(p.name || '').trim(); if (!p.price && !(p.custom && name)) return; used += 1; const title = name || `직접 입력 ${j + 1}`, tell = (k, text) => say(`details.${j}.${k}`, title, text);
            if (!name) tell('name', '세부 항목 이름을 입력해 주세요.'); if (!p.price) tell('price', `${title} 금액을 입력해 주세요.`); if (!p.qty) tell('qty', `${title} 수량 또는 인원을 입력해 주세요.`); if (!p.times) tell('times', `${title} 횟수를 입력해 주세요.`);
            const v = detailAmount(p); if (p.price && p.qty && p.times && !v) tell('price', '원 단위로 반올림하면 0원입니다. 금액을 확인해 주세요.'); if (all <= most && all + v > most) tell('price', '세부 합계가 너무 큽니다. 금액과 수량, 횟수를 확인해 주세요.'); all += v;
          }); if (!used) say('details.0.price', '세부입력', '해당하는 세부 항목에 금액을 하나 이상 입력해 주세요.');
        } else if (x.byPoint) { if (!x.points) say('points', '가산점수', '가산점수를 입력해 주세요.'); if (!x.qty) say('qty', '기준 인원', '기준 인원을 입력해 주세요.'); if (!x.factor) say('factor', '적용 계수', '적용 계수를 입력해 주세요.'); } else {
          if (!x.price) say('price', '단가', '단가를 입력해 주세요.'); else if (x.price * x.qty * x.times * x.cycles > most) say('price', '단가', '산출 금액이 너무 큽니다. 단가와 수량, 횟수, 주기 수를 확인해 주세요.');
          if (!x.qty) say('qty', '수량 / 인원', '수량 또는 인원을 입력해 주세요.'); if (!x.times) say('times', '횟수 / 일수', '횟수 또는 일수를 입력해 주세요.'); if (!x.cycles) say('cycles', '주기 수', '주기 수를 입력해 주세요.');
        }
      });
    }
    return out;
  }

  /* ---------- 최종 점검 ----------
     직접 인건비가 얼마 더 필요한가. 기준은 소수 첫째 자리로 반올림해 견주므로 그 금액(minimum)과, 반올림 없이 채우는 금액(target)을 함께 낸다 */
  function laborGap(c) {
    if (!(c.denom > 0 && c.threshold > 0)) return null; const base = BigInt(c.denom), pct = BigInt(Math.round(c.threshold * 100)), target = Number((base * pct + 9999n) / 10000n), minimum = Number((base * (2n * ((pct + 9n) / 10n) - 1n) + 1999n) / 2000n);
    return { minimum, target, shortage: Math.max(0, minimum - c.direct), targetGap: Math.max(0, target - c.direct) };
  }
  const prevSum = (rows) => sum(rows, (r) => r.prev);
  function audit(d, c) {
    const out = [], push = (name, state, text, step, path) => out.push({ name, state, text, step, path }), rule = regimeOf(d), okCode = /^\d{11}$/.test(d.code), b = c.balance;
    push('기관기호와 적용 규칙', okCode ? 'ok' : 'check', okCode ? B.RULES[rule || 1].name : '출력하기 전에 기관기호 11자리를 입력해 주세요.', 0, 'code');
    push('세입·세출 균형', b ? 'warn' : 'ok', b ? `${b > 0 ? '세입이' : '세출이'} ${won(Math.abs(b))} 많습니다. ${b > 0 ? '빠진 지출이나 많이 잡은 수입을 확인하세요.' : '빠진 수입과 두 번 넣은 지출을 확인하세요.'}` : '차액 0원', b < 0 ? 1 : 3);
    const gap = laborGap(c); if (d.type !== 7) push('인건비 지출비율', !gap ? 'check' : gap.shortage ? 'warn' : 'ok', gap ? `현재 ${c.ratio.toFixed(1)}% · ${ratioOpen(d.year) ? '참고' : '기준'} ${c.threshold}%${gap.shortage ? ` · 직접 인건비 ${won(gap.shortage)} 부족` : ' 충족'}` : '셈할 급여비용이 없습니다.', 2);
    const low = c.staff.findIndex((p) => p.wageWarning), dim = c.staff.findIndex((p) => p.basis === '일급' && !p.dayHours && !p.fix);
    push('최저임금 검토', low >= 0 ? 'warn' : dim >= 0 ? 'check' : 'ok', low >= 0 ? `인력 ${low + 1} · 최저임금보다 낮을 수 있는 것 ${c.wageWarnings.length}건` : dim >= 0 ? '일급을 시간으로 바꾸려면 1일 근무시간을 확인하세요.' : '입력한 근무조건으로는 낮은 것이 없습니다.', 2, low >= 0 ? `staff.${low}.wage` : dim >= 0 ? `staff.${dim}.dayHours` : null);
    const over = c.groups.findIndex((g) => !g.fix && monthUse(g) > rates(d).limits[limitGrade(d.type, g.grade)]); if (d.type < 5) push('등급별 월 한도', over < 0 ? 'ok' : 'check', over < 0 ? '그룹마다 기본 한도 이내 · 여러 급여를 함께 쓰면 따로 확인' : `이용 그룹 ${over + 1} · 추가 한도와 비급여 확인`, 1, over < 0 ? null : `groups.${over}.freq`);
    const out5 = c.staff.filter((p) => !p.fix && p.cover.slice(0, 5).some((v) => !v)).length; push('보험 가입과 적용 요율', 'check', out5 ? `보험을 뺀 인력 ${out5}줄 · 뺄 수 있는지 확인` : '사업장 고지 요율과 사람마다 가입 요건을 확인하세요.', 2, 'insurance');
    const odd = d.staff.findIndex((p) => !ROLES.includes(p.role) || p.direct !== roleOf(d.type, p.role).direct); if (odd >= 0) push('직접비 구분', 'check', `인력 ${odd + 1} · 실제 업무와 인정 직종을 확인하세요.`, 2, `staff.${odd}.count`);
    const bad = ['income', 'cost'].flatMap((s) => d[s].map((x, i) => ({ s, x, i }))).find((q) => !permitted(rule, q.s, q.x.cat)); push('회계 과목 구분', bad ? 'warn' : rule ? 'ok' : 'check', bad ? `${bad.x.cat} 과목을 바꾸세요.` : rule ? '입력한 과목과 적용 규칙이 맞습니다.' : '기관기호를 입력하면 확인할 수 있습니다.', !rule ? 0 : bad && bad.s === 'income' ? 1 : 3, bad ? `${bad.s}.${bad.i}.cat` : null);
    d.cost.forEach((x, i) => {
      if (!(c.outgoing.find((r) => r.src === i) || {}).amount) return; const path = `cost.${i}.cat`;
      if (['운영충당적립금', '시설환경개선준비금'].includes(x.cat)) push(`${x.cat} 편성 요건`, 'check', '보건복지부장관이 정한 경우에만 적립할 수 있습니다. 적립한 뒤 쓰는 돈은 특별회계로 나누세요.', 3, path);
      if (['법인회계전출금', '기타전출금'].includes(x.cat)) push(`${x.cat} 편성 요건`, 'check', rule === 2 && x.cat === '기타전출금' ? '사회복지법인이 아닌 설치·운영자에게 보내는 금액인지 확인하세요.' : '보건복지부장관이 정한 경우에만 전출할 수 있습니다. 보낼 곳과 근거를 확인하세요.', 3, path);
      if (d.type !== 7 && ['판매용구취득비', '대여용구취득비'].includes(x.cat)) push('복지용구 취득비 구분', 'check', '수급자에게 팔거나 빌려줄 복지용구인지 확인하세요. 기관에서 쓰는 비품은 다른 과목입니다.', 3, path);
    });
    ['income', 'cost'].forEach((side) => { const seen = new Map(); let done = false; d[side].forEach((x, i) => { if (done) return; const same = JSON.stringify(x.detailed ? [x.cat, x.memo, (x.details || []).filter((p) => p.price).map((p) => [p.name, p.price, p.qty, p.times])] : [x.cat, x.memo, x.price, x.qty, x.times, x.cycles, !!x.byPoint, x.points, x.factor]); if (seen.has(same)) { done = true; push('두 번 넣은 항목 확인', 'check', `${side === 'income' ? '추가 세입' : '세출'} ${seen.get(same)}번과 ${i + 1}번의 ${x.cat} 내용이 같습니다.`, side === 'income' ? 1 : 3, `${side}.${i}.${x.detailed ? 'cat' : x.byPoint ? 'points' : 'price'}`); } seen.set(same, i + 1); }); });
    if (d.kind) {
      const a = prevSum(c.incoming), z = prevSum(c.outgoing), ext = (d.revision || {}).external, ok = ext ? ext.income === a && ext.cost === z : a > 0 && z > 0;
      push(ext ? '희망이음 기정액 대조' : '기정예산 합계', !ok ? 'warn' : a === z ? 'ok' : 'check', `${ok && ext ? '원본 합계와 같음 · ' : ''}세입 ${won(a)} · 세출 ${won(z)}${a === z ? '' : ` · 기정 차액 ${won(a - z)}`}`, 3);
      const why = String(d.reason || '').trim(); push('추경 사유와 기정액', why && a > 0 ? 'ok' : 'check', why ? '기정액을 바로 앞에 확정한 예산과 견주어 보세요.' : '추경 사유를 확인하세요.', why ? 3 : 0, why ? null : 'reason');
    }
    if (openYear(d.year)) push('적용 기준 확인', 'check', `${d.year}년 기준표 · 고시와 사업장 적용값을 확인하세요.`, 0); return out;
  }

  /* ---------- 예산 조정 ---------- */
  const SOFT = ['수용비 및 수수료', '차량비', '공공요금 및 제세공과금', '기타운영비', '시설장비유지비', '프로그램 사업비', '자산취득비', '예비비', '여비'], MISS = { income: ['전년도이월금', '기타예금이자수입', '기타잡수입'], cost: ['수용비 및 수수료', '프로그램 사업비', '시설장비유지비', '차량비', '예비비'] };
  // 단가만 고쳐 차액을 딱 없앨 수 있는 세출 줄
  function fixes(d, c) { return d.cost.flatMap((x, i) => { if (!SOFT.includes(x.cat) || x.byPoint || x.detailed) return []; const now = (c.outgoing.find((r) => r.src === i) || {}).amount || 0, to = now + c.balance; if (!(now > 0) || !x.qty || !x.times || !x.cycles || to <= 0 || to > 9999999999999) return []; const unit = Math.round(100 * to / (x.qty * x.times * x.cycles)) / 100; return unit <= 0 || unit > 99999999999 || round1(unit, x.qty, x.times, x.cycles) !== to ? [] : [{ key: `cost${i}`, name: `${x.cat} · ${x.memo || `세출 ${i + 1}`}`, now, to, unit, i }]; }); }
  function balancePlan(d, c, key, memo) {
    if (!c.balance) return null; const pick = fixes(d, c).find((x) => x.key === key), side = c.balance < 0 ? 'income' : 'cost', text = String(memo || '').trim(); let patch;
    if (pick) patch = { cost: d.cost.map((x, i) => (i === pick.i ? Object.assign({}, x, { price: pick.unit }) : x)) }; else { if (!MISS[side].includes(key) || !text || Math.abs(c.balance) > 99999999999) return null; patch = { [side]: d[side].concat(Object.assign(newLine(key, Math.abs(c.balance)), { memo: text })) }; }
    const next = Object.assign({}, d, patch), after = calculate(next); return after.balance || issues(next, patch.income ? 1 : 3).length ? null : { patch, after, pick };
  }
  const withBonus = (p, amount, name) => Object.assign({}, p, { allowance: 0, allowances: extras(p).concat({ unit: '월정액', amount, name, customName: true }) });
  // 기준을 채우려면 한 사람에게 달마다 얼마를 더 주면 되나
  function bonusHint(d, c, i) { const p = d.staff[i], gap = laborGap(c); if (!p || !p.direct || p.fix || !gap || !gap.targetGap || !p.count || !p.months) return 0; const goal = c.staff[i].total + gap.targetGap, at = (v) => pay(d, withBonus(p, v, '직무수당')).total; let a = 1, b = 99999999; if (at(b) < goal) return null; while (a < b) { const m = Math.floor((a + b) / 2); if (at(m) >= goal) b = m; else a = m + 1; } return a; }
  function bonusPlan(d, i, amount, name) { const p = d.staff[i], text = String(name || '').trim(); if (!p || !p.direct || p.fix || !text || !(amount > 0) || amount > 99999999 || Math.round(amount * 100) / 100 !== amount) return null; const patch = { staff: d.staff.map((x, j) => (i === j ? withBonus(x, amount, text) : x)) }, next = Object.assign({}, d, patch); return issues(next, 2).length ? null : { patch, after: calculate(next) }; }

  /* ---------- 추경과 새해 예산 ---------- */
  const titleOf = (d) => `${d.year}년 ${String(d.name || '').trim()} ${TYPES[d.type]} ${d.kind ? `제${d.round}차 추경` : '본예산'}`;
  // 바로 앞 예산을 기정예산으로 굳히고 다음 차수를 만든다
  function revise(d) {
    const c = calculate(d), n = clone(d), rows = c.incoming.concat(c.outgoing); delete n.priorYear; delete n.revision; n.previous = {}; rows.filter((r) => r.amount).forEach((r) => { n.previous[r.key] = r.amount; });
    n.revision = { title: titleOf(d), lines: rows.filter((r) => r.src != null && r.amount).map((r) => ({ key: r.key, major: r.major, sub: r.sub, cat: r.cat })) }; n.kind = 1; n.round = d.kind ? d.round + 1 : 1; n.reason = ''; return n;
  }
  // 전년도 예산으로 새해 본예산. 전년도 금액은 비교 칸에 굳힌다
  function nextYear(d) {
    const n = revise(d), was = n.revision; delete n.revision; Object.assign(n, { year: d.year + 1, priorYear: Object.assign({}, was, { year: d.year }), reason: '', kind: 0, round: 1, ratioOverride: null, accident: null, pensionMax: null, pensionMin: null });
    if (n.type === 5 && n.year >= 2027) n.groups.forEach((g) => { g.tier = 0; }); n.groups.forEach((g) => { if (stays(n.type) && g.period === '연' && g.freq === yearDays(d.year)) g.freq = yearDays(n.year); }); return n;
  }

  /* ---------- 예시 ---------- 한 번에 5단계까지 볼 수 있게 채운 가상의 예산 */
  function demo(d) {
    const t = d.type, x = Object.assign(blank(d.year, t), { name: d.name || `마음이음 ${TYPES[t]}센터`, code: d.code, capacity: d.capacity || 0, kind: d.kind, round: d.round, regime: d.regime, reason: d.reason || '' }), g = x.groups[0], role = (r, wage) => { x.staff.push(Object.assign(newPerson(t), { role: r, direct: roleOf(t, r).direct, basis: '월급', allowances: extras({ basis: '월급' }), wage, nickname: `${r} 예시` })); };
    Object.assign(g, { count: [24, 60, 23, 50, 16, 30, 9, 85][t] }); if (t === 4) g.freq = 15; if (t === 7) Object.assign(g, { unit: 150000, item: '보행기 예시', period: '월', span: 12 });
    if (t === 0) [8, 9].forEach((k) => x.groups.push(Object.assign(newGroup(0), pickTier(0, g, k), { count: 5, co: 9 })));
    if (stays(t)) x.income.push(newLine('식재료비수입', t === 2 ? 4500 : 10500, g.freq * g.span, g.count)); x.income.push(newLine('기타예금이자수입', 15000, 4));
    const base = Object.assign(newPerson(t), { count: [20, 2, 5, 2, 3, 16, 4, 1][t], wage: [d.year >= 2027 ? 13500 : 13000, 21000, 2300000, 2870000, 2450000, 2450000, 2700000, 2250000][t], basis: t <= 1 ? '시급' : '월급', hours: t === 0 ? 72 : t === 1 ? 150 : 144 });
    if (t <= 1) { const w = wageParts(rates(d).min); base.allowances = [{ name: '주휴수당', unit: '시간당', amount: 0, auto: true }, { name: '연차수당', unit: '시간당', amount: 0, auto: true }, { name: t ? '목욕수당' : '기타수당 1', unit: '시간당', amount: Math.max(0, base.wage - w.total) }]; base.wage = w.base; } x.staff = [base];
    if (t !== 7) { role('시설장', 2500000); x.staff[1].nickname = ''; x.staff[1].direct = false; }
    if (t === 0) x.groups.slice(1).forEach((q) => x.staff.push(Object.assign(newPerson(0), { basis: '시급', nickname: options(d.year, 0)[q.tier], count: q.count, wage: d.year >= 2027 ? 26000 : d.year === 2026 ? 24900 : 22500, hours: familyHours(0, q), allowances: extras({ basis: '시급' }).map((r, i) => (i < 2 ? Object.assign(r, { auto: false }) : r)), cover: [false, false, false, true, true, false] })));
    if (t === 4 || t === 2 || t === 5) role('간호조무사', 2400000); if (t === 2 || t === 5) { role('사회복지사', 2500000); role('조리원', 2300000); } if (t === 5) { role('물리치료사', 2600000); role('위생원', 2300000); }
    const cost = (cat, v, times, qty, memo) => x.cost.push(Object.assign(newLine(cat, v, times, qty), { memo: memo || '' })); cost('임차료', 650000, 12); cost('수용비 및 수수료', 180000, 12); cost('공공요금 및 제세공과금', 125000, 12);
    if (stays(t)) cost('생계비', t === 2 ? 3700 : 8500, g.freq * g.span, g.count, '식사 재료비 예시'); if (t === 5) cost('시설장비유지비', 4000000, 12, 1, '시설 정기 유지보수 예시'); if (t === 7) cost('판매용구취득비', 104000, 12, g.count, '보행기 매입 예시');
    const { balance } = calculate(x); if (balance < 0) x.income.push(Object.assign(newLine('전년도이월금', -balance), { memo: '예시 · 전년도 이월액' })); if (balance > 0) cost([2, 4, 5].includes(t) ? '프로그램 사업비' : t === 6 ? '시설장비유지비' : '차량비', balance, 1, 1, '예시 · 한 해 편성액'); return x;
  }

  /* ---------- 우리 자료와 잇기 ----------
     예산서를 저장하면 과목별 금액(plan)과 산출근거(whys)도 함께 적는다. 결산과 '한눈에'는 이 금액을 쓴다 */
  function planOf(d, c0) {
    const c = c0 || calculate(d), plan = {}, whys = {}; c.incoming.concat(c.outgoing).forEach((r) => { if (r.removed || !r.amount) return; const a = account(r.side, r.cat); if (!a) return; plan[a.key] = (plan[a.key] || 0) + r.amount; const say = r.index != null ? '' : r.src == null ? '이용 그룹 계산' : r.parts ? r.parts.map((p) => p.title).join(', ') : r.why; if (say) whys[a.key] = (whys[a.key] ? `${whys[a.key]}, ` : '') + say; });
    B.PAY.forEach((k) => { if (plan[k]) whys[k] = '임직원 보수 일람표'; }); Object.keys(whys).forEach((k) => { whys[k] = whys[k].slice(0, 300); }); return { plan, whys };
  }
  // 저장할 자리(본예산이면 책, 추경이면 그 추경)에 넣는다
  function put(h, d, main, now) { const { plan, whys } = planOf(d); h.doc = d; h.saved = now || new Date().toISOString(); if (main) h.main = plan; else { h.plan = plan; h.why = d.reason || ''; h.round = d.round; } h.whys = whys; ['lines', 'staff', 'income'].forEach((k) => { delete h[k]; }); return h; }
  /* 예전 화면(과목 표)에서 적은 예산을 예산서로 바꾼다. 급여수입과 인건비는 금액 그대로 옮기고(fix), 나머지는 산출 줄이나 금액으로 옮긴다. 합계는 같다 */
  function fromPlan(v, o) {
    const d = blank(Number(o.year), Math.max(0, BIZ.indexOf(o.biz))), n = (k) => Math.round(Number((v.plan || {})[k]) || 0), rule = B.ruleOf(o.code); Object.assign(d, { name: o.name || '', code: String(o.code || '').replace(/\D/g, ''), kind: v.round ? 1 : 0, round: v.round || 1, reason: v.why || '', groups: [], staff: [] });
    if (n('i112') || n('i611')) d.groups = [Object.assign(newGroup(d.type), { fix: { self: n('i112'), fund: n('i611') } })];
    const list = v.staff && B.staffOf ? B.staffOf(v) : [], left = B.PAY.map((k, i) => n(k) - sum(list, (p) => p.pay[i])); if (left.every((x) => x >= 0)) list.forEach((p) => d.staff.push(Object.assign(newPerson(d.type), { role: p.role || '', direct: !!p.direct, basis: '월급', nickname: p.name || '', allowances: extras({ basis: '월급' }), months: Math.max(1, Math.min(12, p.months || 12)), fix: p.pay.slice() }))); else left.forEach((_, i) => { left[i] = n(B.PAY[i]); });
    if (left.some(Boolean)) d.staff.push(Object.assign(newPerson(d.type), { role: '직원별로 나누지 않은 인건비', customRole: true, direct: false, basis: '월급', allowances: extras({ basis: '월급' }), fix: left }));
    B.ALL.forEach((a) => {
      if (!n(a.key) || ['i112', 'i611'].includes(a.key) || B.PAY.includes(a.key)) return; const side = a.side === 'i' ? 'income' : 'cost', cat = rule === 2 && a.key === 'o315' ? '장의비' : rule === 2 && a.key === 'o612' ? '이자지불금' : a.name, lines = (v.lines || {})[a.key] || [], memo = String((v.whys || {})[a.key] || '').replace(/\s+/g, ' ').slice(0, 48);
      const made = lines.map((l) => Object.assign(newLine(cat, Number(l.price) || 0, Number(l.months) || 1, Number(l.qty) || 1), { memo: String(l.name || '').slice(0, 48) })); if (made.length && sum(made, (x) => round1(x.price, x.qty, x.times, x.cycles)) === n(a.key)) d[side].push(...made); else d[side].push(Object.assign(newLine(cat, n(a.key)), { memo }));
    });
    if (!d.groups.length) d.groups = [newGroup(d.type)]; if (!d.staff.length) d.staff = [newPerson(d.type)]; return d;
  }
  // 서버에 다녀오면 칸 순서가 바뀌므로 순서와 상관없이 견준다
  const flat = (v) => (Array.isArray(v) ? `[${v.map(flat).join()}]` : v && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => `${k}:${flat(v[k])}`).join()}}` : JSON.stringify(v));
  const sameAs = (text, v) => { const now = JSON.stringify(v); if (text === now) return true; try { return flat(JSON.parse(text)) === flat(JSON.parse(now)); } catch (e) { return false; } };
  const isAuto = (d) => !!d.auto && sameAs(d.auto.text, d.groups);   // 저절로 채운 뒤 아직 손대지 않은 이용 그룹
  const isAutoAdd = (d, r) => !!d.autoAdd && !!d.autoAdd.uid && r.uid === d.autoAdd.uid && d.autoAdd.text === addText(r);
  const empty = (d, all) => ((!all && isAuto(d)) || !d.groups.some((g) => g.fix || g.count)) && ((!all && isAutoStaff(d)) || !d.staff.some((p) => p.fix || p.wage)) && !d.income.some((r) => all || !isAutoAdd(d, r)) && !d.cost.length;
  /* 추경인데 기정예산이 없으면(예전 화면에서 만든 추경) 앞 예산의 과목별 금액을 기정예산으로 놓는다 */
  function basePlan(d, prevPlan, title) {
    const c = calculate(d), rows = c.incoming.concat(c.outgoing), before = {}, lines = [], left = Object.assign({}, prevPlan); rows.forEach((r) => { const a = account(r.side, r.cat); if (!a || !left[a.key]) return; if (r.index != null) { const twin = rows.find((q) => q.index === r.index && q.dir !== r.dir), all = r.amount + twin.amount, mine = !all ? (r.dir ? 0 : left[a.key]) : r.dir ? Math.round(left[a.key] * r.amount / all) : left[a.key]; before[r.key] = mine; left[a.key] -= mine; } else { before[r.key] = left[a.key]; left[a.key] = 0; } });
    Object.keys(left).forEach((k) => { if (!left[k]) return; const a = B.accountOf(k); if (!a) return; const side = a.side === 'i' ? 'income' : 'cost', key = `${side}-${a.name}-old`; before[key] = left[k]; lines.push({ key, major: a.gwan, sub: a.hang, cat: a.name }); }); d.previous = before; d.revision = { title, lines }; return d;
  }

  /* 청구 자료로 이용 그룹을 만든다. 제공 시간·등급·본인부담률이 같은 수급자를 한 그룹으로 묶고 월평균 인원과 횟수를 넣는다 */
  const CODES = [['30', '60', '90', '120', '150', '180', '210', '240'], ['in', 'home', 'none'], ['3', '6', '8', '10', '13'], ['15', '30', '60']];
  function groupsFrom(data, yms, t) {
    const by = {}, biz = BIZ[t], m = yms.length; if (!m || t === 7) return []; const stay = stays(t);
    yms.forEach((ym) => { const mon = data.months[ym] || {}, seen = {}; (stay ? mon.stays || [] : mon.visits || []).forEach((v) => {
      if (v.service !== biz && !(t === 0 && v.service === 'family')) return; const who = seen[v.clientId] = seen[v.clientId] || LTC.clientAsOf((data.clients || []).find((q) => q.id === v.clientId) || {}, ym); if (!who || !who.id) return;
      const tier = v.service === 'family' ? (String(v.code) === '90' ? 9 : 8) : stay && t !== 2 ? 0 : Math.max(0, CODES[t].indexOf(t === 0 && Number(v.code) >= 270 ? '240' : String(v.code))), grade = band(t, Math.max(0, Math.min(5, Number(who.grade || 3) - 1))), co = (LTC.COPAY[who.copay] || LTC.COPAY.general)[lives(t) ? 'facility' : 'home'], k = [tier, grade, co].join('|'), g = by[k] = by[k] || { tier, grade, co, heads: new Set(), n: 0 };
      g.heads.add(`${ym}|${v.clientId}`); g.n += stay ? Number(v.days) || 0 : Number(v.count) || 1;
    }); });
    return Object.values(by).filter((g) => g.n).map((g) => Object.assign(newGroup(t), { tier: g.tier, grade: g.grade, co: g.co, count: two(g.heads.size / m), period: '월', freq: Math.min(two(g.n / g.heads.size), g.tier === 8 && t === 0 ? 20 : 999), span: 12 })).filter((g) => g.count && g.freq).sort((a, b) => a.tier - b.tier || a.grade - b.grade || b.co - a.co);
  }
  /* 지금 이용 중인 수급자로 이용 그룹을 만든다. 등급과 본인부담률은 지금 값, 횟수는 한 분마다 최근 석 달 안의 마지막 달 것. 청구 자료가 없으면 이달 일정으로 센다 */
  function groupsNow(data, today, t) {
    const ym = today.slice(0, 7), back = [0, 1, 2, 3].map((n) => { const m = Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5)) - 1 - n; return `${Math.floor(m / 12)}-${String(m % 12 + 1).padStart(2, '0')}`; }), stay = stays(t), key = stay ? 'stays' : 'visits', biz = BIZ[t];
    const here = (data.clients || []).filter((c) => { const e = ((c.flow || {}).end || {}).date; return c.name && !(e && e <= today); }), mine = (v) => v.service === biz || (t === 0 && v.service === 'family'), rows = [], none = [], months = new Set();
    const codeOf = (p) => { if (p.code) return String(p.code); const n = Number(p.minutes) || 0; if (p.service === 'family') return n >= 90 ? '90' : '60'; if (p.service !== 'care' && p.service !== 'nurse') return ''; return CODES[p.service === 'care' ? 0 : 3].filter((c) => Number(c) <= Math.max(n, 30)).pop(); };
    const at = back.map((m) => { const mon = (data.months || {})[m] || {}, by = {}; (mon[key] || []).forEach((v) => { (by[v.clientId] = by[v.clientId] || []).push(v); }); const plan = {}; if (!stay) (mon.plans || []).forEach((p) => { if (codeOf(p)) (plan[p.clientId] = plan[p.clientId] || []).push({ service: p.service, clientId: p.clientId, code: codeOf(p), count: 1 }); }); return { m, by, plan }; });
    here.forEach((c) => {
      const a = at.find((x) => (x.by[c.id] || []).some(mine)), b = a ? null : at.slice(0, 2).find((x) => (x.plan[c.id] || []).some(mine)), got = a ? a.by[c.id] : b ? b.plan[c.id] : null;
      if (got) { rows.push(...got.filter(mine)); months.add((a || b).m); } else if (!at.some((x) => x.by[c.id] || x.plan[c.id])) none.push(c.name);
    });
    const groups = groupsFrom({ clients: here, months: { [ym]: { [key]: rows } } }, [ym], t); return { groups, people: new Set(rows.map((v) => v.clientId)).size, none, months: Array.from(months).sort() };
  }
  /* 이용 그룹이 비어 있으면 지금 수급자로 채운다. force면 적어 둔 것도 바꾼다 */
  function autoGroups(d, data, today, force) {
    const old = isAuto(d) && joined(d.type) && d.groups.some((g) => g.grade !== band(d.type, g.grade));   // 등급을 묶기 전에 저절로 채운 것은 새 묶음으로 다시 채운다
    if (d.type === 7 || (!force && !old && (d.groups.length !== 1 || d.groups[0].fix || d.groups[0].count || (d.auto && d.auto.type === d.type)))) return false;
    const r = groupsNow(data, today, d.type); if (!r.groups.length) return false;
    d.groups = r.groups; d.auto = { type: d.type, text: JSON.stringify(r.groups), people: r.people, none: r.none.length, months: r.months }; return true;
  }
  /* 가산금수입을 저절로 셈한다. 이용 그룹의 급여비용(공단부담금 + 본인부담금)에 최근 달의 가산 비율을 곱한다.
     비율은 최근 달 가산금 ÷ 그 달 급여비용이고, 중증 가산만 1~2등급 급여비용으로 셈한다 */
  const addMonths = (data, today, t) => { const key = stays(t) ? 'stays' : 'visits', all = Object.keys(data.months || {}).filter((m) => m <= today.slice(0, 7) && ((data.months[m] || {})[key] || []).some((v) => v.service === BIZ[t] || (t === 0 && v.service === 'family'))).sort(), done = all.filter((m) => m < today.slice(0, 7)); return (done.length ? done : all).slice(-3); };
  function addBase(parts, t) {
    const biz = BIZ[t], m = parts.length, o = { months: parts.map((p) => p.ym), benefit: 0, people: 0 }; if (!m) return null; const put = (k, v) => { o[k] = (o[k] || 0) + (v || 0) / m; };
    parts.forEach((p) => { const a = (p.adds || {})[biz] || {}; ['severe', 'nurse', 'heavy', 'place', 'long', 'other'].forEach((k) => put(k, a[k])); put('benefit', p.benefit[biz]); put('people', sum(Object.values(p.grades[biz] || {}), (g) => g.people)); }); return o;
  }
  /* 줄마다 [이름, 기준 급여비용(월), 비율]. 급여비용은 공단부담금과 본인부담금을 더한 금액이다 */
  function addRates(d) {
    const b = (d.autoAdd || {}).base; if (!b) return []; const t = d.type, g = d.groups.map((x) => ({ heavy: !x.fix && band(0, x.grade) === 0 && !(t === 0 && FAMILY[x.tier]), total: groupCost(d, x).total })), total = sum(g, (x) => x.total) / 12, heavy = sum(g.filter((x) => x.heavy), (x) => x.total) / 12, per = (v, base) => (base ? (v || 0) / base : 0);
    return [{ name: '중증 수급자 가산', base: heavy, rate: per(b.severe, b.heavy), heavy: true }, { name: '방문간호 간호사 가산', base: total, rate: per(b.nurse, b.benefit) }, { name: t === 0 || t === 1 || t === 3 ? '사회복지사 등 배치 가산' : '인력 배치 등 가산', base: total, rate: per(b.place, b.benefit) }, { name: '장기근속 장려금', base: total, rate: per(b.long, b.benefit) }, { name: '그 밖의 공단 지원금', base: total, rate: per(b.other, b.benefit) }].filter((x) => round10(x.base * x.rate) > 0);
  }
  const addItems = (d) => addRates(d).map((x) => ({ name: x.name, price: round10(x.base * x.rate), qty: 1, times: 12 }));
  const addText = (r) => JSON.stringify([r.cat, r.memo || '', !!r.detailed, (r.details || []).map((x) => [x.name, x.price, x.qty, x.times])]);
  /* 저절로 넣은 줄은 고치지 않은 동안만 이용 그룹을 따라간다. force면 새로 넣는다. partsOf(달들)은 달마다 monthParts 결과 */
  function autoAdds(d, data, today, partsOf, force) {
    if (d.type === 7) return false; const cat = '가산금수입';
    const blankAdd = (r) => r.cat === cat && !String(r.memo || '').trim() && !(r.byPoint && r.points) && !Number(r.price) && !(r.details || []).some((x) => Number(x.price)), hole = d.income.find((r) => blankAdd(r) && !(d.autoAdd && d.autoAdd.uid === r.uid));   // 금액을 적지 않은 가산금 줄
    if (force || (!d.autoAdd && (hole || (d.auto && isAuto(d) && !d.income.some((r) => nameOf(r.cat) === cat))))) {
      const was = d.autoAdd, base = addBase(partsOf(addMonths(data, today, d.type)), d.type); d.autoAdd = { uid: (hole && hole.uid) || uid(), base, text: '' }; const list = addItems(d); if (!list.length) { if (was) d.autoAdd = was; else delete d.autoAdd; return false; }
      const row = Object.assign(hole || newLine(cat, 0, 1), { uid: d.autoAdd.uid, detailed: true, byPoint: false, details: list }); if (!hole) d.income.push(row); d.autoAdd.text = addText(row); return true;
    }
    const row = d.autoAdd && d.autoAdd.text && d.income.find((r) => isAutoAdd(d, r)); if (row) { const list = addItems(d); row.details = list.length ? list : [{ name: '', price: 0, qty: 1, times: 12 }]; d.autoAdd.text = addText(row); } return false;
  }
  /* 급여 자료로 인력을 만든다. 시급 직원은 월평균 시간과 총시급, 월급 직원은 기본급과 수당. raise는 급여 인상률(%) */
  function staffFrom(data, yms, parts, t, raise) {
    const biz = BIZ[t], all = {}, up = 1 + (Number(raise) || 0) / 100; parts.forEach((p) => Object.values(p.staff).forEach((s) => { const v = s.amounts.map((x) => x[biz] || 0); if (!v.some(Boolean)) return; const a = all[s.id] = all[s.id] || { n: 0, hours: 0, v: [0, 0, 0, 0, 0], due: [0, 0, 0, 0, 0, 0] }; a.n += 1; a.s = s; ['np', 'hi', 'ltc', 'ei', 'wc'].forEach((k, i) => { a.due[i] += (s.ins || {})[k] > 0 ? 1 : 0; }); a.due[5] += v[3] > 0 ? 1 : 0; a.hours += (s.w || {})[biz] || 0; v.forEach((x, i) => { a.v[i] += x; }); }));
    const last = yms[yms.length - 1] || '', gone = [], rows = [], ids = new Map();
    Object.keys(all).forEach((id) => {
      const a = all[id], who = (data.staff || []).find((q) => q.id === id) || {}, avg = a.v.map((x) => Math.round(x * up / a.n)), hours = two(a.hours / a.n), hour = who.payType !== 'monthly' && a.s.job === 'caregiver' && hours > 0; if (LTC.employedRatio && who.id && !(LTC.employedRatio(who, last) > 0)) { gone.push(a.s.name); return; }
      const p = Object.assign(newPerson(t), { role: ROLES.includes(a.s.role) ? a.s.role : a.s.role === '시설장 · 센터장' ? '시설장' : a.s.role, customRole: !ROLES.includes(a.s.role), direct: roleOf(t, a.s.role).direct, nickname: a.s.name || '', cover: a.due.map((k) => k * 2 >= a.n) });   // 4대보험과 퇴직적립금은 급여대장에서 절반 넘는 달에 낸 사람만. 주 15시간 미만이면 퇴직금이, 월 60시간 미만이면 국민연금·건강보험이 없다
      if (hour) { const gross = Math.ceil((avg[0] + avg[1]) / hours); Object.assign(p, { basis: '시급', hours, targetHourly: gross, allowances: extras({ basis: '시급' }).map((r, i) => (i < 2 ? Object.assign(r, { auto: true }) : r)) }); p.wage = splitWage(gross, p.allowances).base; } else Object.assign(p, { basis: '월급', wage: avg[0], allowances: extras({ basis: '월급' }).slice(0, 2).concat({ name: '각종수당', unit: '월정액', amount: avg[1], customName: true }) });
      rows.push(p); ids.set(p, id);
    });
    rows.sort((a, b) => ROLES.indexOf(a.role) - ROLES.indexOf(b.role) || a.nickname.localeCompare(b.nickname, 'ko')); return { rows, gone, ids: rows.map((p) => ids.get(p)), deals: rows.map((p) => dealOf(data, yms, biz, (data.staff || []).find((q) => q.id === ids.get(p)), last)) };
  }
  // 그 직원이 이 사업에서 쓴 급여계약의 금액. 계약 하나로만 일했으면 그 금액, 여럿이면 빈칸(총시급으로 견준다)
  const MONEY = ['payType', 'hourly', 'perVisit', 'juhyuIncluded', 'annualIncluded', 'extraName', 'meal', 'car', 'fixed', 'adds'];
  function dealOf(data, yms, biz, who, last) {
    if (!who || who.payType === 'monthly') return ''; const now = LTC.termsAt(who, last), used = new Set();
    yms.forEach((m) => (((data.months || {})[m] || {}).visits || []).forEach((v) => { if (v.staffId !== who.id || (v.service === 'family' ? 'care' : v.service) !== biz) return; const c = LTC.contractFor(now, v.service, v.code, v.clientId, { ym: last }); used.add(c ? JSON.stringify([c.payType === 'visit' ? v.code : ''].concat(MONEY.map((k) => c[k] || 0))) : ''); }));
    return used.size === 1 ? Array.from(used)[0] : '';
  }
  /* 급여 조건이 같은 사람을 한 줄로 묶고 이름을 뺀다. 직종·구분·보험·퇴직적립·근무 기간이 같고 계약 금액(없으면 총시급, 월급은 월급과 수당)이 같은 사람끼리다.
     근무시간은 묶은 사람의 평균, 총시급은 시간으로 무게를 둔 평균이라 합계가 달라지지 않는다 */
  function bundle(rows, deals) {
    const by = new Map(); rows.forEach((p, i) => { const hour = p.basis === '시급', deal = (deals || [])[i], k = JSON.stringify([p.role, p.basis, p.direct, p.cover, p.start, p.months, hour ? [deal || p.targetHourly, p.allowances.map((r) => [r.name, r.unit, !!r.auto])] : [p.wage, p.hours, p.allowances]]); by.set(k, (by.get(k) || []).concat(p)); });
    return Array.from(by.values()).map((l) => {
      const p = Object.assign({}, l[0], { nickname: '', count: l.length }); if (p.basis !== '시급' || l.length < 2) return p;
      const all = sum(l, (x) => x.hours); p.hours = two(all / l.length); if (all) { p.targetHourly = Math.round(sum(l, (x) => x.targetHourly * x.hours) / (p.hours * l.length)); p.wage = splitWage(p.targetHourly, p.allowances).base; } return p;
    }).sort((a, b) => ROLES.indexOf(a.role) - ROLES.indexOf(b.role) || b.count - a.count || (b.targetHourly || b.wage) - (a.targetHourly || a.wage));
  }
  /* 지금 급여계약으로 인력을 만든다. 예산 연도 1월에 쓰는 계약(새 계약이 없으면 지금 계약)의 금액에 최근 달 근무시간을 곱하고, 최저임금과 보험요율은 예산 연도 것을 쓴다.
     그달에만 준 수당과 급여대장에서 직접 고친 금액, 끝난 계약의 금액은 넣지 않는다. 결과: {rows, months, low 최저임금보다 낮은 직원, none 근무시간이나 계약 금액이 없어 넣지 못한 직원} */
  function staffNow(data, today, t, year) {
    const got = addMonths(data, today, t), yms = got.length ? got : [today.slice(0, 7)], jan = `${year}-01`, day = (v) => /^\d{4}-\d\d-\d\d$/.test(v || ''), rate = LTC.ratesFor(jan, data.rateOverrides), min = rate.minWage, first = `${yms[0]}-01`;
    const here = (data.staff || []).filter((s) => s.name && !(day(s.leave) && (s.leave <= today || s.leave < `${jan}-01`)) && !(day(s.join) && s.join > `${year}-12-31`));
    const staff = here.map((s) => { let now = Object.values(LTC.termsAt(s, jan)); if (!now.length) now = Object.values(LTC.termsAt(s, `${year}-12`)); return Object.assign({}, s, { contracts: now.map((c) => Object.assign({}, c, { from: '', to: '' })), join: day(s.join) && s.join > first ? first : s.join, leave: '' }); });
    const months = Object.assign({}, data.months), rateOverrides = Object.assign({}, data.rateOverrides);
    yms.forEach((m) => {
      const mon = months[m] || {}, work = {}, y = m.slice(0, 4); Object.keys(mon.work || {}).forEach((id) => { const e = Object.assign({}, mon.work[id], { allow: (mon.work[id].allow || []).filter((a) => a.grant) }); delete e.fix; delete e.absent; work[id] = e; });
      months[m] = Object.assign({}, mon, { closed: null, snapshot: undefined, work }); rateOverrides[y] = Object.assign({}, rateOverrides[y], ...['minWage', 'np', 'hi', 'ltc', 'ei', 'eiStab'].map((k) => ({ [k]: rate[k] })));
    });
    const next = Object.assign({}, data, { staff, months, rateOverrides }), low = new Set(), all = new Set(), parts = yms.map((m) => { const r = LTC.computeMonth(next, m); r.pays.forEach((p) => { if (p.gross > 0) all.add(p.staff.id); if ((p.warnings || []).some((w) => /최저임금/.test(w.text))) low.add(p.staff.id); }); return B.monthParts(r); });
    const f = staffFrom(next, yms, parts, t, 0);
    f.rows.forEach((p, i) => {
      const s = here.find((x) => x.id === f.ids[i]), base = staff.find((x) => x.id === f.ids[i]).contracts, begin = day(s.join) && s.join.slice(0, 4) === String(year) ? Number(s.join.slice(5, 7)) : 1, end = day(s.leave) && s.leave.slice(0, 4) === String(year) ? Number(s.leave.slice(5, 7)) : 12; p.start = begin; p.months = Math.max(1, end - begin + 1);
      if (p.basis === '시급' && p.hours < 60 && !base.some((c) => c.juhyuIncluded || LTC.annualOn(c))) { p.allowances = p.allowances.map((r, j) => (j < 2 ? Object.assign({}, r, { auto: false, amount: 0 }) : r)); p.wage = splitWage(p.targetHourly, p.allowances).base; }   // 주휴·연차가 없는 짧은 근무
    });
    return { rows: bundle(f.rows, f.deals), each: f.rows, months: yms, low: here.filter((s) => low.has(s.id) && f.ids.includes(s.id)).map((s) => s.name), none: here.filter((s) => !all.has(s.id)).map((s) => s.name), min };
  }
  const isAutoStaff = (d) => !!d.autoStaff && sameAs(d.autoStaff.text, d.staff);   // 저절로 채운 뒤 아직 손대지 않은 인력
  /* 인력을 아직 적지 않은 예산서에 지금 급여계약을 넣는다. 고치지 않은 동안 연도를 바꾸면 그 연도 기준으로 다시 넣는다 */
  function autoStaff(d, data, today, force) {
    const fresh = isAutoStaff(d) && (d.autoStaff.year !== d.year || d.autoStaff.v !== 3),   // v: 채우는 셈을 고치면 올려서, 손대지 않은 인력은 새 셈으로 다시 채운다
      p = d.staff[0] || {}, bare = d.staff.length === 1 && !p.fix && !p.wage && !String(p.nickname || '').trim();
    if (d.type === 7 || (!force && !fresh && (!bare || (d.autoStaff && d.autoStaff.type === d.type)))) return false;
    const r = staffNow(data, today, d.type, d.year); if (!r.rows.length) return false;
    d.staff = r.rows; d.autoStaff = { v: 3, type: d.type, year: d.year, text: JSON.stringify(r.rows), months: r.months, low: r.low, none: r.none, min: r.min }; return true;
  }

  Object.assign(D, { groupsNow, autoGroups, isAuto, addMonths, addBase, budgetYear, lateYear, autoAdds, isAutoAdd, addRates, ratioOpen, joined, BANDS, band, gradeName, TYPES, BIZ, GRADES, KINDS, INS, PAYS, UNITS, EXTRA, MAIN, ROLES, MISS, SELF, FUND, YEARS, clone, sum, won, won2, two, uid, stays, lives, visits, openYear, coRates, options, price, rates, insurance, pensionBounds, threshold, account, regimeOf, permitted, label, choices, nameOf, newGroup, newPerson, newLine, blank, familyHours, pickTier, pickPeriod, sameHours, wageParts, splitWage, extras, extraName, needsHours, needsDays, modern, personEdit, roleOf, pay, planned, detailAmount, calculate, issues, laborGap, audit, prevSum, fixes, balancePlan, bonusHint, bonusPlan, titleOf, revise, nextYear, demo, planOf, put, fromPlan, basePlan, empty, groupsFrom, staffFrom, bundle, staffNow, autoStaff, isAutoStaff });
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
