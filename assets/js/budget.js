/* 예산·결산: 「장기요양기관 재무·회계 규칙」 별표 1(세입)·별표 2(세출) 과목으로 본예산·추경을 짜고, 실적으로 결산을 낸다. 실적 모으기는 budget-fill.js, 서식은 budget-forms.js.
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
  /* 과목표는 기관기호 첫 자리로 갈린다. 3으로 시작하면 1(장기요양기관 규칙), 아니면 2(사회복지시설 규칙), 없으면 0.
     두 규칙의 과목은 거의 같고, 아래 과목만 한쪽에만 있거나 이름이 다르다 */
  const ONLY = { i111: 1, o313: 1, o316: 1, o317: 1, o318: 1, o319: 1, i914: 2, o411: 2 };
  const NAME2 = { o133: '공공요금 및 각종 세금공과금', o315: '장의비', o612: '이자지불금' };
  const RULES = {
    1: { name: '장기요양기관 재무·회계 규칙', code: '기관기호가 3으로 시작' },
    2: { name: '사회복지법인 및 사회복지시설 재무·회계 규칙', code: '기관기호가 3이 아닌 숫자로 시작' },
  };
  const ruleOf = (careNo) => { const c = String(careNo || '').replace(/[\s-]/g, ''); return !/^\d{1,11}$/.test(c) ? 0 : c[0] === '3' ? 1 : 2; };

  const flatten = (list, side) => list.reduce((a, [gwan, hang, moks]) => a.concat(moks.map(([code, name]) => ({ key: side + code, side, code, gwan, hang, name }))), []);
  const ALL = flatten(IN, 'i').concat(flatten(OUT, 'o'));
  // 사회복지시설 규칙에만 있는 과목을 번호 차례에 끼워 넣는다
  const put = (after, a) => ALL.splice(ALL.findIndex((x) => x.key === after) + 1, 0, a);
  put('i913', { key: 'i914', side: 'i', code: 914, gwan: '이월금', hang: '이월금', name: '이월사업비' });
  ALL.splice(ALL.findIndex((x) => x.key === 'o412'), 0, { key: 'o411', side: 'o', code: 411, gwan: '전출금', hang: '전출금', name: '법인회계전출금' });
  const allowed = (key, rule) => !ONLY[key] || ONLY[key] === (rule || 1);
  const nameOf = (a, rule) => (rule === 2 && NAME2[a.key]) || a.name;
  const accounts = (side, rule) => ALL.filter((a) => a.side === side && allowed(a.key, rule)).map((a) => Object.assign({}, a, { name: nameOf(a, rule) }));
  const ACCOUNTS = ALL.filter((a) => allowed(a.key, 1));
  const accountOf = (key, rule) => { const a = ALL.find((x) => x.key === key); return a && Object.assign({}, a, { name: nameOf(a, rule) }); };
  const n = (v) => { const x = Math.round(Number(v)); return Number.isFinite(x) ? x : 0; };
  const sum = (l, f) => l.reduce((a, x) => a + n(f(x)), 0);
  const total = (plan, side) => sum(ALL.filter((a) => a.side === side), (x) => (plan || {})[x.key]);
  const won = (v) => `${n(v).toLocaleString('ko-KR')}원`;
  // 증감이 0보다 작으면 ▲로 적는다
  const signed = (v) => (n(v) < 0 ? '▲' : '') + Math.abs(n(v)).toLocaleString('ko-KR');

  const PAY = ['o111', 'o112', 'o113', 'o115', 'o116'], PAY_NAME = ['급여', '각종 수당', '일용잡급', '퇴직금 및 퇴직적립금', '사회보험 부담금'];
  const AID = ['i411', 'i412', 'i413', 'i414'], GIFT = ['i511', 'i512', 'i812', 'i814', 'i912'];
  // 세입 과목은 과목 자체가 돈의 출처를 말한다: aid 보조금, gift 후원금, own 시설부담금
  const sourceOf = (key) => (AID.includes(key) ? 'aid' : GIFT.includes(key) ? 'gift' : 'own');
  const KINDS = [['care', '요양보호사'], ['social', '사회복지사'], ['etc', '기타']];

  /* ---------- 사업마다 따로 짜는 예산 ---------- */
  const BIZ = [['care', '방문요양'], ['bath', '방문목욕'], ['nurse', '방문간호'], ['day', '주·야간보호'], ['short', '단기보호'], ['home', '노인요양시설'], ['group', '노인요양공동생활가정'], ['equip', '복지용구']];
  const bizName = (id) => (BIZ.find(([k]) => k === id) || [])[1] || id;
  const projectOf = (id) => (['home', 'group'].includes(id) ? bizName(id) : `재가노인복지시설 ${bizName(id)}`);
  const blank = () => ({ main: {}, extras: [], actual: {} });
  const filled = (b) => !!b && (['main', 'actual'].some((k) => Object.keys(b[k] || {}).length) || !!b.doc || (b.extras || []).length > 0);
  const slot = (year, biz) => `${year}:${biz}`;

  /* 사업을 나누기 전에는 budget['2026'] 하나였다. 어느 사업인지 알 수 없어 방문요양에 두고 one 표시를 남긴다.
     방문요양에 이미 적은 것이 있으면 건드리지 않고 그대로 둔다(화면에서 알린다) */
  function adopt(data) {
    if (!data.budget || typeof data.budget !== 'object' || Array.isArray(data.budget)) data.budget = {};
    const all = data.budget;
    Object.keys(all).filter((k) => /^\d{4}$/.test(k)).forEach((y) => {
      if (!filled(all[y])) { delete all[y]; return; }
      if (filled(all[slot(y, 'care')])) return;
      all[slot(y, 'care')] = Object.assign({}, all[slot(y, 'care')], all[y], { one: true }); delete all[y];
    });
    return all;
  }
  // 저장된 것을 읽는다. 없으면 빈 것(저장하지 않음)
  function read(data, year, biz) { const b = (data.budget || {})[slot(year, biz)]; return Object.assign(blank(), b); }
  // 고칠 것을 꺼낸다. 없으면 만든다
  function book(data, year, biz) {
    const all = adopt(data), k = slot(year, biz), b = all[k] = all[k] || blank();
    b.main = b.main || {}; b.extras = b.extras || []; b.actual = b.actual || {}; return b;
  }
  /* 별지 제8호서식 뒤쪽 작성 요령의 구분. GIFT_ASK는 모집자·기부금단체 여부를 적는 후원자 */
  const GIFT_KINDS = ['민간단체 보조금품', '외원단체 보조금품', '결연후원금품', '법인임원 후원금품', '지역사회 후원금품', '후원회 지원금품', '자선모금품', '기타 후원금품'], GIFT_WHO = ['개인', '영리법인', '비영리법인', '민간단체', '국가기관', '공공기관', '소관법인'], GIFT_NPO = ['종교법인', '학교법인', '의료법인', '사회복지법인', '기타'], GIFT_ASK = [['개인', '영리법인', '비영리법인', '민간단체'], ['비영리법인', '민간단체']];
  const LISTS = ['moves', 'reserve', 'grants', 'gifts', 'giftOuts', 'funds'];
  const listOf = (b, k) => (Array.isArray((b || {})[k]) ? b[k] : []);

  // 지금 쓰는 예산(마지막 추경, 없으면 본예산)과 그 앞 예산들
  function versions(b) {
    const more = (x) => ({ lines: x.lines || {}, staff: x.staff || null, income: x.income || null, rules: x.rules || '', doc: x.doc || null });
    return [Object.assign({ id: 'main', name: b.baseName || '본예산', plan: b.main || {}, whys: b.whys || {} }, more(b))]
      .concat((b.extras || []).map((e, i) => Object.assign({ id: e.id, round: e.round || i + 1, name: `${e.round || i + 1}차 추가경정예산`, plan: e.plan || {}, whys: e.whys || {}, why: e.why || '', date: e.date || '' }, more(e))));
  }
  const current = (b) => versions(b).slice(-1)[0];

  /* ---------- 결산 ---------- */
  const split = (all, aid, gift) => ({ aid, own: all - aid - gift, gift, total: all });
  const minus = (a, b) => ({ aid: a.aid - b.aid, own: a.own - b.own, gift: a.gift - b.gift, total: a.total - b.total });
  const add = (rows, k) => { const t = { aid: 0, own: 0, gift: 0, total: 0 }; rows.forEach((r) => Object.keys(t).forEach((x) => { t[x] += r[k][x]; })); return t; };
  const sums = (rows) => { const plan = add(rows, 'plan'), done = add(rows, 'done'); return { plan, done, gap: minus(plan, done) }; };
  const groupBy = (rows, k) => { const m = new Map(); rows.forEach((r) => m.set(r[k], (m.get(r[k]) || []).concat(r))); return Array.from(m, ([name, list]) => Object.assign({ name, rows: list }, sums(list))); };
  const rate = (a, b) => (b ? Math.round(a / b * 1000) / 10 : null);

  /* 직원별 인건비: 급여 자료에서 온 줄에 직접 고친 것(b.pays)을 덮고, 직접 넣은 사람을 더한다 */
  function staffRows(b, auto) {
    const hand = (b || {}).pays || {}, five = (p) => PAY.map((_, i) => n((p || [])[i])), from = (auto || []).map((r) => r.id);
    return (auto || []).filter((r) => !(hand[r.id] || {}).off).map((r) => (hand[r.id] ? Object.assign({}, r, hand[r.id], { id: r.id, pay: five(hand[r.id].pay), was: r.pay, manual: true }) : Object.assign({}, r, { pay: five(r.pay) })))
      .concat(Object.keys(hand).filter((id) => !from.includes(id) && !hand[id].off).map((id) => Object.assign({ name: '', role: '', kind: 'etc', direct: false }, hand[id], { id, pay: five(hand[id].pay), manual: true, own: true })))
      .sort((a, c) => KINDS.findIndex(([k]) => k === a.kind) - KINDS.findIndex(([k]) => k === c.kind) || String(a.name).localeCompare(String(c.name), 'ko'));
  }
  // 과목에 저절로 들어가는 금액: 자료에서 온 것 + 이 결산에 적은 명세(보조금·후원금·예비비)의 합
  function autoOf(b, auto) {
    const out = Object.assign({}, auto);
    const lay = (list, keys, key) => keys.forEach((k) => { const l = list.filter((x) => key(x) === k); if (l.length) out[k] = sum(l, (x) => x.amount); });
    lay(listOf(b, 'grants'), AID, (x) => x.key); lay(listOf(b, 'gifts').filter((x) => !x.goods), ['i511', 'i512'], (x) => x.key);
    if (listOf(b, 'reserve').length) out.o811 = sum(b.reserve, (x) => x.amount);
    return out;
  }

  /* 한 해 결산 전체. o: {auto 과목별 금액, staff 직원별 인건비, rule 규칙 번호}
     증감은 서식대로 예산액 − 결산액이다. 예산보다 많으면 0보다 작고 ▲로 적는다 */
  function report(b, o) {
    const opt = o || {}, rule = opt.rule || 1, plan = current(b).plan || {}, info = b.info || {}, hand = b.actual || {};
    const staff = staffRows(b, opt.staff), auto = autoOf(b, opt.auto);
    if (opt.staff) PAY.forEach((k, i) => { auto[k] = sum(staff, (p) => p.pay[i]) + n((b.loose || {})[k]); }); // loose: 직원별로 나누지 않은 인건비
    const line = (a) => {
      const x = info[a.key] || {}, src = sourceOf(a.key), cost = a.side === 'o', was = hand[a.key], manual = was !== undefined && was !== '' && was !== null;
      const of = (all, aid, gift) => (cost ? split(all, n(aid), n(gift)) : split(all, src === 'aid' ? all : 0, src === 'gift' ? all : 0));
      const p = of(n(plan[a.key]), x.planAid, x.planGift), d = of(manual ? n(was) : n(auto[a.key]), x.doneAid, x.doneGift);
      return Object.assign({}, a, { plan: p, done: d, gap: minus(p, d), auto: n(auto[a.key]), manual, pay: PAY.includes(a.key), pct: rate(d.total, p.total), detail: x.detail || '', basis: x.basis || '', note: x.note || '', lost: !allowed(a.key, rule) });
    };
    const side = (s) => {
      // 다른 규칙의 과목이라도 적어 둔 금액이 있으면 숨기지 않고 보여 준다
      const rows = ALL.filter((a) => a.side === s && (allowed(a.key, rule) || n(plan[a.key]) || n(hand[a.key]) || n(auto[a.key]))).map((a) => line(Object.assign({}, a, { name: nameOf(a, rule) })));
      return Object.assign({ rows, gwan: groupBy(rows, 'gwan').map((g) => Object.assign(g, { hang: groupBy(g.rows, 'hang') })) }, sums(rows));
    };
    const i = side('i'), out = side('o'), at = (k) => (i.rows.concat(out.rows).find((r) => r.key === k) || { plan: split(0, 0, 0), done: split(0, 0, 0) });
    // 과목 전용: 같은 과목에 여러 번이면 더해서 한 줄
    const moved = {};
    listOf(b, 'moves').forEach((t) => [[t.from, -n(t.amount)], [t.to, n(t.amount)]].forEach(([key, amount]) => {
      if (!accountOf(key)) return;
      const m = moved[key] = moved[key] || { key, amount: 0, dates: [], whys: [] }, why = String(t.why || '').trim();
      m.amount += amount; if (t.date && !m.dates.includes(t.date)) m.dates.push(t.date); if (why && !m.whys.includes(why)) m.whys.push(why);
    }));
    const moves = Object.values(moved).map((m) => { const p = at(m.key).plan.total; return Object.assign({}, accountOf(m.key, rule), m, { dates: m.dates.sort(), plan: p, ready: p + m.amount, spent: at(m.key).done.total }); }).sort((a, c) => a.code - c.code);
    const base = at('i112').done.total + at('i611').done.total + at('i612').done.total, direct = sum(staff.filter((p) => p.direct), (p) => sum(p.pay, (v) => v)), listed = sum(staff, (p) => sum(p.pay, (v) => v)), labor = sum(PAY, (k) => at(k).done.total);
    const carry = i.done.total - out.done.total, carryGift = Math.max(0, i.done.gift - out.done.gift);
    return { rule, i, o: out, staff, listed, labor, loose: PAY.map((k, x) => at(k).done.total - sum(staff, (p) => p.pay[x])), direct, base, ratio: base ? Math.round(direct * 1000 / base) / 10 : 0, moves, carry, carryGift,
      reserve: sum(listOf(b, 'reserve'), (x) => x.amount), grants: sum(listOf(b, 'grants'), (x) => x.amount), gifts: sum(listOf(b, 'gifts').filter((x) => !x.goods), (x) => x.amount), giftOuts: sum(listOf(b, 'giftOuts').filter((x) => !x.goods), (x) => x.amount), funds: sum(listOf(b, 'funds'), (x) => x.amount) };
  }

  /* 결산서를 내기 전 점검. errors가 있으면 결산서를 만들지 않고, notes는 확인만 한다. tab은 고치는 곳
     o: {year, org 기관, target 직접인건비 기준(%)} */
  function review(b, r, o) {
    const errors = [], notes = [], y = String(o.year), err = (tab, text) => errors.push({ tab, text }), note = (tab, text) => notes.push({ tab, text });
    const inYear = (d) => String(d || '').startsWith(`${y}-`), org = o.org || {};
    if (!String(org.name || '').trim() || !/^\d{11}$/.test(String(org.careNo || '').replace(/[\s-]/g, ''))) err('org', '기관 이름과 장기요양기관기호 11자리를 넣으세요.');
    [['i', '세입'], ['o', '세출']].forEach(([s, name]) => {
      r[s].rows.filter((x) => x.lost && (x.plan.total || x.done.total)).forEach((x) => err(s, `${x.code} ${x.name}: 「${RULES[r.rule].name}」에 없는 과목입니다. 다른 과목으로 옮기세요.`));
      if (!r[s].done.total) err(s, `${name} 결산액이 없습니다.`);
    });
    r.o.rows.filter((x) => x.plan.own < 0 || x.done.own < 0).forEach((x) => err('o', `${x.code} ${x.name}: 보조금과 후원금을 더한 돈이 과목 금액보다 많습니다.`));
    r.staff.filter((p) => sum(p.pay, (v) => v) && !String(p.role || '').trim()).forEach((p) => err('staff', `${p.name || '이름 없는 직원'}의 직종을 적으세요.`));
    r.loose.forEach((v, i) => { if (v < 0) err('staff', `${PAY_NAME[i]}: 직원별로 적은 돈이 결산액보다 ${won(-v)} 많습니다.`); });
    listOf(b, 'moves').forEach((t, i) => {
      const w = `전용 ${i + 1}번: `;
      if (!t.from || !t.to || t.from === t.to || !n(t.amount)) err('extra', `${w}서로 다른 두 과목과 금액을 적으세요.`); else if (!String(t.why || '').trim()) err('extra', `${w}사유를 적으세요.`);
      if (!inYear(t.date)) err('extra', `${w}날짜가 ${y}년이 아닙니다.`);
    });
    r.moves.filter((t) => t.ready < 0).forEach((t) => err('extra', `${t.code} ${t.name}: 예산보다 많은 돈을 다른 과목으로 옮겼습니다.`));
    const each = (k, name, bad, text) => listOf(b, k).forEach((x, i) => { if (bad(x)) err('extra', `${name} ${i + 1}번: ${text}`); if (!inYear(x.date)) err('extra', `${name} ${i + 1}번: 날짜가 ${y}년이 아닙니다.`); });
    const no = (v) => !String(v || '').trim();
    each('reserve', '예비비', (x) => !n(x.amount) || no(x.why), '금액과 사유를 적으세요.');
    each('grants', '보조금', (x) => !n(x.amount) || no(x.agency), '금액과 보조기관을 적으세요.');
    each('gifts', '후원금 받은 것', (x) => !n(x.amount) || no(x.kind) || no(x.who) || no(x.detail), '금액, 종류, 후원자 구분, 명세를 적으세요.');
    each('giftOuts', '후원금 쓴 것', (x) => !n(x.amount) || no(x.detail), '금액과 쓴 내용을 적으세요.');
    const done = (k) => (r.i.rows.concat(r.o.rows).find((x) => x.key === k) || { done: { total: 0 } }).done.total;
    if (done('o811') !== r.reserve) err('extra', `예비비 결산액 ${won(done('o811'))}과 사용 명세의 합 ${won(r.reserve)}이 다릅니다.`);
    if (r.i.done.aid !== r.grants) err('extra', `보조금 결산액 ${won(r.i.done.aid)}과 보조금 명세의 합 ${won(r.grants)}이 다릅니다.`);
    if (done('i511') + done('i512') !== r.gifts) err('extra', `후원금 결산액 ${won(done('i511') + done('i512'))}과 받은 명세의 합 ${won(r.gifts)}이 다릅니다.`);

    if (r.i.plan.total !== r.o.plan.total) note('plan', `예산의 세입과 세출이 ${won(Math.abs(r.i.plan.total - r.o.plan.total))} 다릅니다.`);
    if (r.carry < 0) note('o', `나간 돈이 들어온 돈보다 ${won(-r.carry)} 많습니다. 이월금, 차입금, 빠진 세입이 있는지 보세요.`);
    const loose = sum(r.loose, (v) => Math.max(0, v));
    if (loose) note('staff', `직원별로 나누지 않은 인건비 ${won(loose)}은 임직원 보수 일람표와 직접인건비 비율에 들어가지 않습니다.`);
    const over = r.o.rows.map((x) => ({ name: `${x.code} ${x.name}`, by: x.done.total - x.plan.total - (r.moves.find((t) => t.key === x.key) || { amount: 0 }).amount, done: x.done.total })).filter((x) => x.done && x.by > 0);
    if (over.length) note('o', `예산보다 더 쓴 과목 ${over.length}개: ${over.map((x) => `${x.name} ${won(x.by)}`).join(', ')}. 추경이나 과목 전용이 있었는지 보세요.`);
    [['aid', '보조금'], ['gift', '후원금']].forEach(([k, name]) => { if (r.o.done[k] > r.i.done[k]) note('o', `${name}으로 쓴 돈이 받은 돈보다 많습니다. 지난해에서 넘어온 돈과 재원 칸을 보세요.`); });
    if (r.i.done.gift && !(b.giftBank || {}).no) note('extra', '후원금 전용계좌를 적고, 그 계좌의 입출금 명세를 따로 준비하세요.');
    if (r.i.done.gift && r.giftOuts !== r.o.done.gift) note('extra', `후원금 쓴 명세의 합 ${won(r.giftOuts)}과 세출의 후원금 ${won(r.o.done.gift)}이 다릅니다.`);
    if (o.target && r.direct && r.ratio < o.target) note('staff', `직접인건비 비율 ${r.ratio}%가 ${y}년 기준 ${o.target}%보다 낮습니다.`);
    if (listOf(b, 'funds').length && r.funds !== r.carry) note('extra', `12월 31일 현금·예금 ${won(r.funds)}과 세입에서 세출을 뺀 돈 ${won(r.carry)}이 다릅니다.`);
    return { errors, notes };
  }

  /* 예산에서 확인할 것 */
  function checks(b) {
    const cur = current(b), ti = total(cur.plan, 'i'), to = total(cur.plan, 'o'), out = [];
    if ((ti || to) && ti !== to) out.push({ level: 'err', tab: 'plan', text: `${cur.name}의 세입 합계와 세출 합계가 ${won(Math.abs(ti - to))} 다릅니다. 예산은 세입과 세출이 같아야 합니다.` });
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
    { const late = [[`${y}:plan`, list[0].due, '예산서'], [`${y - 1}:settle`, list[2].due, '결산보고서']].filter(([k, due]) => !d[k] && today > due).map((x) => x[2]); if (late.length) list.push({ key: `${y}:book`, name: `${y}년 1~6월 장부 제출`, due: `${y}-08-15`, how: `${late.join('와 ')}를 기한 안에 내지 않은 기관만 해당합니다. 냈으면 위에 제출한 날을 적으세요` }); }
    return list.map((r) => { const at = d[r.key] || '', left = days(today, r.due); return Object.assign(r, { at, left, state: at ? 'ok' : left < 0 ? 'err' : left <= 30 ? 'warn' : 'gray', text: at ? '했음' : left < 0 ? `기한 ${-left}일 지남` : left === 0 ? '오늘까지' : `${left}일 남음` }); });
  }
  LTC.budget = { GIFT_KINDS, GIFT_WHO, GIFT_NPO, GIFT_ASK, ACCOUNTS, ALL, RULES, BIZ, KINDS, PAY, PAY_NAME, LISTS, ruleOf, allowed, accounts, accountOf, sourceOf, bizName, projectOf, total, sum, won, signed, blank, filled, slot, adopt, read, book, listOf, versions, current, staffRows, autoOf, report, review, checks, schedule };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
