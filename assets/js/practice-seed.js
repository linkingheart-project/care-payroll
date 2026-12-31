/* 따라 해 보기에 넣는 가상 자료. 이름·내용은 모두 지어낸 것이고, 이 창이 닫히면 사라진다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  function build(today) {
    const ym = today.slice(0, 7), s = LTC.store.sample(ym), K = LTC.formKit, by = (n) => s.clients.find((c) => c.name === n), a = by('강보리'), b = by('나들꽃'), st = s.staff[0].id, so = s.staff.find((x) => x.job === 'social').id;
    s.sample = false; s.org.name = '연습용 방문요양센터';
    const add = (d, n) => { const x = new Date(`${d}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }, back = (n) => add(today, -n), y = Number(ym.slice(0, 4)), half = Number(ym.slice(5)) > 6 ? `${y}-07-01` : `${y}-01-02`;
    s.clients.forEach((c, i) => { c.no = `L000000000${i % 10}`; c.birth = `19${40 + i}-0${1 + i % 9}-1${i % 9}`; c.start = `${y - 1}-0${1 + i % 9}-01`; c.certFrom = `${y - 1}-0${1 + i % 9}-01`; c.certTo = add(today, 40 + i * 45); c.address = `예시시 예시구 예시로 ${10 + i}`; c.guardian = '보호자'; c.guardianRel = '자녀'; c.guardianTel = '000-0000-0000'; c.flow = { consult: { date: c.start }, contract: { date: c.start }, service: { date: c.start } }; });
    const D = K.SPECS.duty, k = (r, n) => K.rowsOf(D).find((x) => x.type !== 'h' && x.secNo === n && r.test(x.label)).key, NK = (r) => K.keyOf(K.SPECS.need, r), PK = K.keyOf(K.SPECS.plan, /^급여제공계획 내용$/);
    const base = { [k(/방문 구분/, 0)]: 0, [k(/방문장소/, 0)]: 0, [k(/보유질환/, 1)]: 1, [`${k(/보유질환/, 1)}:1`]: '고혈압', [k(/나\. 영양상태/, 1)]: 0, [k(/식사하기/, 1)]: 0, [k(/보행상태/, 1)]: 1, [k(/일어서기/, 1)]: 1, [k(/배뇨기능/, 1)]: [1], [k(/배변기능/, 1)]: [0], [k(/세수하기/, 1)]: 0, [k(/1\) 인지기능/, 1)]: [0], [k(/동거인/, 1)]: [1] };
    const duty = (t) => Object.assign({}, base, Object.fromEntries(LTC.autoDuty.ITEMS.map((it) => [K.rowsOf(D).find((x) => x.type === 'e' && it.e.test(x.label)).key, (t || {})[it.id] || 0])));
    const plan = [['방문요양', '신체활동지원', '안전하게 이동한다', '이동 도움', '실내 이동 부축', '주5회', '30', ''], ['', '', '', '몸 씻기 도움', '', '주2회', '20', ''], ['', '일상생활지원,환경관리', '끼니를 거르지 않는다', '식사 준비', '점심 식사 준비', '주5회', '30', ''], ['', '정서지원', '안정된 정서를 유지한다', '말벗', '', '주5회', '10', '']];
    const need = { [NK(/^보행상태$/)]: [2], [NK(/2\) 식사하기/)]: 1, [NK(/2\) 동거인/)]: [0], [NK(/4\) 영양상태/)]: 0 };
    // 이달 방문 일정: 오늘까지는 기록함
    const month = (m) => { const o = s.months[m] = s.months[m] || LTC.emptyMonth(); const n = new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5)), 0)).getUTCDate(); o.plans = []; for (let d = 1; d <= n; d += 1) { const x = `${m}-${String(d).padStart(2, '0')}`, w = new Date(`${x}T00:00:00Z`).getUTCDay(); if (w && w < 6) [[a, 0, '09:00'], [b, 1, '14:00'], [s.clients[2], 0, '13:00'], [s.clients[4], 2, '10:00']].forEach(([c, i, t], j) => o.plans.push({ id: `pr${j}${x}`, date: x, time: t, minutes: 180, clientId: c.id, staffId: s.staff[i].id, service: 'care', done: x < today, note: x < today ? '신체활동 60분, 정서지원 10분, 가사 및 일상생활 50분 / 신체기능 유지, 식사기능 유지, 인지기능 유지 / 특이사항: 없음.' : '' })); } };
    month(LTC.store.shiftMonth(ym, -1)); month(ym);
    const N = (id, type, c, date, o) => Object.assign({ id: `pr-${id}`, type, clientId: c.id, date, staffId: so, text: '' }, o);
    s.notes = [N('n1', 'need', a, half, { form: need, text: '이동 시 부축과 식사 준비 지원이 필요함.' }), N('n2', 'need', b, back(120), { form: need }), N('f1', 'fall', a, half, { score: 15 }), N('s1', 'sore', a, half, { score: 17 }), N('c1', 'cog', a, half, { score: 24 }),
      N('p1', 'plan', a, half, { kind: '방문요양', told: half, form: { [PK]: plan } }), N('p2', 'plan', b, back(118), { kind: '방문요양', told: back(118), form: { [PK]: plan } }),
      N('d1', 'duty', a, back(65), { kind: '방문요양', form: duty() }), N('d2', 'duty', a, back(33), { kind: '방문요양', form: duty() }), N('d3', 'duty', b, back(31), { kind: '방문요양', form: duty({ walk: 1 }) }),
      N('t1', 'consult', a, back(20), { kind: '방문상담(요양)', method: '전화', to: '보호자', text: '최근 입맛이 줄어 국을 자주 드신다고 함' }), N('t2', 'consult', b, back(40), { kind: '방문상담(요양)', method: '방문', to: '수급자', text: '계단을 내려갈 때 무릎이 아프다고 함' })];
    s.snotes = [];
    const mon = (d) => add(d, -((new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7));
    s.weekly = [[a, 14, '점심을 반 공기 정도만 드시고 반찬을 남기는 날이 늘었습니다. 지팡이를 짚고 거실을 걸으실 때 오른쪽 다리를 끄십니다. 대화는 평소처럼 잘하시고 표정도 밝습니다.'], [a, 7, '식사량이 조금 늘어 점심을 거의 다 드셨습니다. 거실에서 화장실까지 부축을 받아 이동하셨고, 정서지원 시간에 가족 이야기를 즐겁게 하셨습니다. 통증을 말씀하지는 않으셨습니다.'], [b, 7, '변화없음']].map(([c, n, text], i) => ({ id: `prw${i}`, clientId: c.id, week: mon(back(n)), written: back(n - 1), staffId: st, checked: i < 2 ? back(n - 1) : '', text }));
    s.deposits = [{ id: 'prd1', date: back(3), name: '강보리', amount: 197600, bank: '연습은행' }, { id: 'prd2', date: back(5), name: '모르는이름', amount: 50000, bank: '연습은행' }];
    s.posts = [{ id: 'prq', title: '연습용 공지입니다', kind: '공지', date: today, pin: true, text: '' }]; s.hands = [];
    s.trips = LTC.trip && LTC.trip.blank ? LTC.trip.blank() : s.trips;
    if (s.trips && LTC.trip.newPlan) { const p = LTC.trip.newPlan(so, ym); p.visits = [a, b].map((c, i) => ({ id: `prv${i}`, day: today, seq: i + 1, clientId: c.id, jobs: [], start: `${10 + i}:00`, arrive: `${10 + i}:00`, end: `${10 + i}:40`, depart: `${10 + i}:40` })); s.trips.plans = [p]; }
    if (LTC.signs) LTC.signs.demo(s);
    return LTC.store.normalize ? LTC.store.normalize(s) : s;
  }
  LTC.practice = { build };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
