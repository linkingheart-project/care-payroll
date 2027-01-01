/* 급여·매출·수익률 계산 엔진. 화면과 무관한 순수 함수만 둡니다.
   (tests/engine.test.js 에서 Node로 검증) */
(function (root) {
  const LTC = (root.LTC = root.LTC || {});

  const WEEKS = 365 / 7 / 12; // 월평균 4.345주
  const NONTAX_CAP = 200000;  // 식대·차량유지비(자가운전보조금) 각각 월 20만 원까지 비과세
  const NONTAX_NAME = { meal: '식대', car: '차량유지비' };
  // 은행 코드(금융결제원)와 이름. 엑셀에 적힌 이름이나 코드에서 찾을 때 쓰는 말도 함께 둔다
  const BANKS = [
    ['004', 'KB국민은행', '은행'], ['088', '신한은행', '은행'], ['020', '우리은행', '은행'], ['081', '하나은행', '은행'], ['011', 'NH농협은행', '은행'], ['012', '지역 농·축협', '은행'], ['003', 'IBK기업은행', '은행'],
    ['002', 'KDB산업은행', '은행'], ['007', '수협은행', '은행'], ['030', '수협중앙회', '은행'], ['023', 'SC제일은행', '은행'], ['027', '한국씨티은행', '은행'], ['031', 'iM뱅크(대구은행)', '은행'], ['032', '부산은행', '은행'],
    ['034', '광주은행', '은행'], ['035', '제주은행', '은행'], ['037', '전북은행', '은행'], ['039', '경남은행', '은행'], ['045', '새마을금고', '은행'], ['048', '신협', '은행'], ['071', '우체국', '은행'], ['050', '저축은행', '은행'],
    ['064', '산림조합', '은행'], ['090', '카카오뱅크', '은행'], ['089', '케이뱅크', '은행'], ['092', '토스뱅크', '은행'], ['001', '한국은행', '은행'], ['008', '수출입은행', '은행'], ['052', '모간스탠리은행', '은행'],
    ['054', 'HSBC은행', '은행'], ['055', '도이치은행', '은행'], ['057', 'JP모간체이스은행', '은행'], ['058', '미즈호은행', '은행'], ['059', '엠유에프지은행', '은행'], ['060', 'BOA은행', '은행'], ['061', 'BNP파리바은행', '은행'],
    ['062', '중국공상은행', '은행'], ['063', '중국은행', '은행'], ['065', '대화은행', '은행'], ['066', '교통은행', '은행'], ['067', '중국건설은행', '은행'], ['152', '인도네시아느가라은행', '은행'], ['153', '소시에테제네랄은행', '은행'],
    ['209', '유안타증권', '증권'], ['211', '삼성선물', '증권'], ['212', '유진투자선물', '증권'], ['218', 'KB증권', '증권'], ['221', '상상인증권', '증권'], ['222', '한양증권', '증권'], ['223', '리딩투자증권', '증권'],
    ['224', 'BNK투자증권', '증권'], ['225', 'IBK투자증권', '증권'], ['227', '다올투자증권', '증권'], ['238', '미래에셋증권', '증권'], ['240', '삼성증권', '증권'], ['243', '한국투자증권', '증권'], ['247', 'NH투자증권', '증권'],
    ['261', '교보증권', '증권'], ['262', 'iM증권(하이투자증권)', '증권'], ['263', '현대차증권', '증권'], ['264', '키움증권', '증권'], ['265', 'LS증권', '증권'], ['266', 'SK증권', '증권'], ['267', '대신증권', '증권'],
    ['269', '한화투자증권', '증권'], ['270', '하나증권', '증권'], ['271', '토스증권', '증권'], ['272', 'NH선물', '증권'], ['273', '코리아에셋투자증권', '증권'], ['274', 'DS투자증권', '증권'], ['275', '흥국증권', '증권'],
    ['276', '유화증권', '증권'], ['277', '넥스트증권', '증권'], ['278', '신한투자증권', '증권'], ['279', 'DB증권', '증권'], ['280', '유진투자증권', '증권'], ['287', '메리츠증권', '증권'], ['288', '카카오페이증권', '증권'],
    ['290', '부국증권', '증권'], ['291', '신영증권', '증권'], ['292', '케이프투자증권', '증권'], ['293', '한국증권금융', '증권'], ['294', '우리투자증권', '증권'], ['076', '신용보증기금', '그 밖'], ['077', '기술보증기금', '그 밖'],
    ['094', '서울보증보험', '그 밖'], ['101', '한국신용정보원', '그 밖'], ['213', '에셋플러스자산운용', '그 밖'], ['214', '케이씨지아이자산운용', '그 밖'], ['215', '한화자산운용', '그 밖'], ['303', '롯데캐피탈', '그 밖'], ['314', '현대커머셜', '그 밖'],
    ['315', '메리츠캐피탈', '그 밖'], ['316', '엠지캐피탈', '그 밖'], ['401', '하나생명보험', '그 밖'], ['402', '동양생명', '그 밖'], ['403', '흥국화재', '그 밖'], ['404', 'BNP파리바카디프생명', '그 밖'], ['405', 'AIG손해보험', '그 밖'],
    ['406', '하나손해보험', '그 밖'], ['407', 'IBK연금보험', '그 밖'], ['408', '메트라이프생명보험', '그 밖'], ['431', '미래에셋생명', '그 밖'], ['432', '한화생명', '그 밖'], ['433', '교보라이프플래닛생명', '그 밖'], ['434', '푸본현대생명', '그 밖'],
    ['435', '라이나생명', '그 밖'], ['436', '교보생명', '그 밖'], ['437', '에이비엘생명', '그 밖'], ['438', '신한라이프생명보험', '그 밖'], ['440', '농협생명', '그 밖'], ['441', '삼성화재', '그 밖'], ['442', '현대해상', '그 밖'],
    ['443', 'DB손해보험', '그 밖'], ['444', 'KB손해보험', '그 밖'], ['445', '롯데손해보험', '그 밖'], ['447', '악사손해보험', '그 밖'], ['448', '메리츠화재', '그 밖'], ['449', '농협손해보험', '그 밖'], ['450', 'KB라이프생명', '그 밖'],
    ['452', '삼성생명', '그 밖'], ['453', '흥국생명', '그 밖'], ['454', '한화손해보험', '그 밖'], ['455', 'AIA생명보험', '그 밖'], ['456', '아이엠라이프생명보험', '그 밖'], ['457', 'DB생명보험', '그 밖'], ['458', 'KDB생명보험', '그 밖'],
    ['459', '에이스손해보험', '그 밖'], ['460', '처브라이프생명보험', '그 밖'], ['474', '쿠팡파이낸셜', '그 밖'], ['492', '중소기업진흥공단', '그 밖'], ['494', '한국자산관리공사', '그 밖'],
  ];
  // 이름으로 찾는 차례. 증권·보험·저축은행을 은행보다 먼저 본다('신한투자증권'은 신한은행이 아니다). 바뀌기 전 이름도 알아본다
  const BANK_OLD = [[/하이투자증권|^im증권/, '262'], [/이베스트|이트레이드|^ls증권|엘에스증권/, '265'], [/하나금융투자|하나대투/, '270'], [/신한금융투자|신한금투/, '278'], [/db금융투자|동부증권/, '279'], [/미래에셋대우|대우증권|^미래에셋$/, '238'], [/ktb투자/, '227'], [/골든브릿지/, '221'],
    [/포스증권|펀드온라인/, '294'], [/바로투자/, '288'], [/hmc투자/, '263'], [/현대증권|케이비증권/, '218'], [/동양증권/, '209'], [/엔에이치투자|농협투자/, '247'], [/한투증권/, '243'], [/나무증권/, '247'],
    [/저축은행|저축$/, '050'], [/카카오페이/, '288'], [/카카오/, '090'], [/토스증권/, '271'], [/토스/, '092'], [/케이뱅크|k뱅크|kbank/, '089'], [/새마을|^mg/, '045'], [/신협|신용협동/, '048'], [/우체국/, '071'], [/산림조합/, '064'],
    [/농협은행|^농협$|^nh$|^nh농협$|농협중앙회/, '011'], [/농협|축협|농축협|지역농|단위농|원예농/, '012'], [/수협은행|^sh수협|^수협$/, '007'], [/수협/, '030']];
  const BANK_KEY = [[/중국공상|^icbc/, '062'], [/중국건설/, '067'], [/^중국은행/, '063'], [/^교통은행/, '066'], [/수출입/, '008'], [/^한국은행$/, '001'], [/산업|^kdb/, '002'], [/기업|^ibk/, '003'], [/국민|^kb/, '004'], [/외환|하나/, '081'], [/신한/, '088'], [/우리/, '020'],
    [/제일|^sc/, '023'], [/씨티|시티|citi/, '027'], [/대구|아이엠|^im/, '031'], [/부산/, '032'], [/광주/, '034'], [/제주/, '035'], [/전북/, '037'], [/경남/, '039'], [/hsbc|홍콩상하이/, '054'], [/도이치/, '055'], [/모간체이스|^jp/, '057'], [/모간스탠리/, '052'], [/미즈호/, '058'], [/엠유에프지|mufg/, '059'], [/^boa|b\.o\.a|아메리카/, '060'], [/파리바/, '061'], [/느가라/, '152'], [/소시에테/, '153'], [/대화은행|^uob/, '065']];
  const flatBank = (v) => String(v === undefined || v === null ? '' : v).normalize('NFKC').replace(/[\s·.,ㆍ・-]|주식회사|\(주\)/g, '').toLowerCase();
  // '국민', 'KB국민은행', '004', '4' → '004'. 모르는 곳이면 null
  function bankCode(text) {
    const raw = String(text === undefined || text === null ? '' : text).normalize('NFKC').replace(/\s/g, ''), known = (c) => BANKS.some((b) => b[0] === c);
    if (!raw) return null;
    if (/^\d{1,3}$/.test(raw)) { const c = raw.padStart(3, '0'); return known(c) ? c : null; }
    const mark = /^\(?(\d{3})\D/.exec(raw) || /[([](\d{3})[)\]]$/.exec(raw); if (mark && known(mark[1])) return mark[1];
    const t = flatBank(raw), bare = t.replace(/\(.*?\)/g, ''), same = BANKS.find((b) => [t, bare].includes(flatBank(b[1])) || flatBank(b[1]).replace(/\(.*?\)/g, '') === bare); if (same) return same[0];
    const old = BANK_OLD.find(([re]) => re.test(t)); if (old) return old[1];
    if (/증권|투자|선물|운용|생명|화재|손해|보험|해상|캐피탈|커머셜|카드/.test(t)) { const hit = BANKS.filter((b) => b[2] !== '은행').find((b) => { const n = flatBank(b[1]).replace(/\(.*?\)/g, ''), k = n.replace(/보험$/, ''), s = n.replace(/투자증권$/, '증권'); return t.includes(k) || t.replace(/투자증권/, '증권') === s; }); return hit ? hit[0] : null; }
    const hit = BANK_KEY.find(([re]) => re.test(t)); return hit ? hit[1] : null;
  }
  const bankName = (code) => (BANKS.find((b) => b[0] === code) || ['', ''])[1];
  const accountOf = (text) => { const d = String(text === undefined || text === null ? '' : text).replace(/[\s-]/g, ''); return /^\d{6,20}$/.test(d) ? d : null; };

  // 급여 고치기 창에 늘 보이는 지급 항목. 계산된 금액이 없어도 직접 넣을 수 있다. [key, 이름, 비과세, 공단 지원금]
  const PAY_ITEMS = [
    ['juhyu', '주휴수당'], ['annual-in', '연차수당'], ['tenure', '근속수당'], ['severe', '중증 수급자 가산금', false, true],
    ['ot', '연장근로수당'], ['night', '야간근로수당'], ['hol', '휴일근로수당'], ['paidhol', '유급휴일수당'],
    ['meal', '식대', true], ['car', '차량유지비', true], ['eisup', '고용보험료 지원'], ['longevity', '장기근속 장려금', false, true],
  ];
  // 이름만 미리 적어 두는 이달 수당과 기타 공제. [이름, 비과세]
  const ALLOW_ITEMS = [['원거리교통비'], ['간호가산'], ['추가근무수당'], ['비급여수당', true], ['보수교육비'], ['직책보조비', true], ['업무추진비', true], ['기타수당']];
  const DEDUCT_ITEMS = ['기타공제1', '기타공제2'];
  const OTHER_PAY = '기타수당';
  const EXTRA_NAMES = [OTHER_PAY, '식대', '차량유지비', '비급여수당', '보수교육비', '직책보조비', '업무추진비'];
  // 연차 15일을 1년 260.4일(주 5일 × 4.34주 × 12달)로 나눈 비율. 케어포의 연차수당(6%로 표시)과 같다
  const ANNUAL_RATE = 15 / 260.4;
  const RULES = 6;            // 계산 방식 번호. 마감할 때 함께 저장한다

  const num = (v) => {
    const n = typeof v === 'string' ? Number(v.replace(/,/g, '')) : Number(v);
    return Number.isFinite(n) ? n : 0;
  };
  const floor10 = (x) => Math.floor(x / 10 + 1e-7) * 10;
  const round10 = (x) => Math.round(x / 10 + 1e-7) * 10; // 가산으로 나온 금액의 10원 미만은 반올림한다(고시 제52조제2항)
  const round = (x) => Math.round(x);
  const sum = (list, f) => list.reduce((a, x) => a + (f ? f(x) : x), 0);

  const lastDay = (ym) => new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0).getDate();
  const monthIndex = (ym) => Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5, 7)) - 1;
  const monthAt = (i) => `${Math.floor(i / 12)}-${String(i % 12 + 1).padStart(2, '0')}`;
  // 장기요양기관의 회계연도는 1월 1일부터 12월 31일까지(장기요양기관 재무·회계 규칙 제12조)
  const fiscalYear = (ym) => ({ from: ym.slice(0, 4) + '-01', to: ym.slice(0, 4) + '-12' });

  /* ---------- 소득세 ---------- */

  // 간이세액표에서 월 세액을 찾는다. taxable: 비과세를 뺀 월급여(원)
  function tableTax(taxable, family) {
    const T = LTC.TAX_TABLE;
    const k = taxable / 1000;
    const i = Math.min(Math.max(family, 1), 11) - 1;
    if (k < T.rows[0][0]) return 0;
    if (k < T.end) {
      let lo = 0, hi = T.rows.length - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (T.rows[mid][0] <= k) lo = mid; else hi = mid - 1;
      }
      return T.rows[lo][i + 1] || 0;
    }
    const top = T.top[i];
    if (k <= 10000) return top;
    const over = (from) => taxable - from * 1000;
    let extra;
    if (k <= 14000) extra = over(10000) * 0.98 * 0.35 + 25000;
    else if (k <= 28000) extra = 1397000 + over(14000) * 0.98 * 0.38;
    else if (k <= 30000) extra = 6610600 + over(28000) * 0.98 * 0.4;
    else if (k <= 45000) extra = 7394600 + over(30000) * 0.4;
    else if (k <= 87000) extra = 13394600 + over(45000) * 0.42;
    else extra = 31034600 + over(87000) * 0.45;
    return floor10(top + extra);
  }

  function incomeTax(taxable, family, children, pct) {
    const T = LTC.TAX_TABLE;
    const c = Math.max(0, Math.floor(num(children)));
    const credit = c > 2 ? T.child[2] + (c - 2) * T.childExtra : T.child[c];
    const base = Math.max(0, tableTax(taxable, Math.floor(num(family)) || 1) - credit);
    const tax = floor10(base * (num(pct) || 100) / 100);
    return tax < 1000 ? 0 : tax; // 소액부징수: 1천 원 미만은 떼지 않음
  }

  /* ---------- 4대보험 ---------- */

  /* ins: np·hi·wc 적용 여부, ei(full 가입, stab 실업급여 제외, benefit 고용안정 제외, none 모두 제외),
     npKeep·hiKeep 60시간 미만이어도 적용, duru 두루누리, hiCut·ltcCut 감경(%), hiFix·ltcFix·eiFix·wcFix 고정 금액 */
  function insuranceOf(staff) {
    const i = staff.ins || {};
    // 대표자는 근로자가 아니라서 고용보험과 산재보험 대상이 아니다
    if (i.owner) return Object.assign({}, i, { np: i.np !== false, hi: i.hi !== false, ei: 'none', wc: false });
    return Object.assign({}, i, { np: i.np !== false, hi: i.hi !== false, ei: i.ei || 'full', wc: i.wc !== false });
  }
  const eiParts = (ei) => ({ benefit: ei === 'full' || ei === 'benefit', stab: ei === 'full' || ei === 'stab' });
  const isFixed = (v) => v !== undefined && v !== null && v !== '';
  const cut = (pct) => 1 - Math.min(100, num(pct)) / 100;
  const support = (ins) => (ins.duru ? 0.2 : 1); // 두루누리는 국민연금과 고용보험료의 80%를 지원한다

  // 사업주가 임금 1원당 더 내는 보험료 비율. 금액을 고정한 보험은 임금에 따라 늘지 않는다
  function employerRate(ins, r) {
    const ei = eiParts(ins.ei);
    const ltc = isFixed(ins.ltcFix) ? 0 : r.ltc / 100 * cut(ins.ltcCut);
    return ((ins.np ? r.np / 2 * support(ins) : 0)
      + (ins.hi && !isFixed(ins.hiFix) ? (r.hi / 2) * cut(ins.hiCut) * (1 + ltc) : 0)
      + ((ei.benefit && !isFixed(ins.eiFix) ? r.ei : 0) + (ei.stab ? r.eiStab : 0)) * support(ins)
      + (ins.wc && !isFixed(ins.wcFix) ? r.wc : 0)) / 100;
  }

  // on: 이달에 국민연금과 건강보험을 적용하는지. 없으면 직원 설정 그대로
  function insurance(staff, taxable, r, on) {
    const ins = Object.assign(insuranceOf(staff), on);
    const pay = taxable > 0, ei = eiParts(ins.ei);
    let npBase = num(staff.npBase) || taxable;
    npBase = Math.floor(Math.min(r.npMax, Math.max(r.npMin, npBase)) / 1000) * 1000;
    const hiBase = num(staff.hiBase) || taxable;
    const fixedOr = (v, calc) => (isFixed(v) ? num(v) : calc());
    const np = ins.np && pay ? floor10(npBase * r.np / 200 * support(ins)) : 0;
    const hi = ins.hi && pay ? fixedOr(ins.hiFix, () => floor10(hiBase * r.hi / 200 * cut(ins.hiCut))) : 0;
    const ltc = ins.hi && pay ? fixedOr(ins.ltcFix, () => floor10(hi * r.ltc / 100 * cut(ins.ltcCut))) : 0;
    const benefit = ei.benefit && pay ? fixedOr(ins.eiFix, () => floor10(taxable * r.ei / 100 * support(ins))) : 0;
    const stab = ei.stab ? floor10(taxable * r.eiStab / 100 * support(ins)) : 0;
    const wc = ins.wc && pay ? fixedOr(ins.wcFix, () => floor10(taxable * r.wc / 100)) : 0;
    return {
      worker: { np, hi, ltc, ei: benefit, total: np + hi + ltc + benefit },
      employer: { np, hi, ltc, ei: benefit + stab, wc, total: np + hi + ltc + benefit + stab + wc },
    };
  }

  /* ---------- 방문 실적 ---------- */

  const codeOf = (service, code) => LTC.SERVICES[service].codes.find((c) => c.id === String(code));
  // 방문 한 줄의 근무시간. 공단 자료에 실제 시간이 있으면 그 시간을 쓴다
  function hoursOfVisit(v) {
    if (v.hours !== undefined && v.hours !== null) return num(v.hours);
    const code = codeOf(v.service, v.code);
    return code ? code.hours * num(v.count) : 0;
  }

  function visitPrice(service, code, r) {
    if (service === 'family') return r.care[code] || 0;
    // 고시 제19조제5항: 270분 이상 이어서 하면 처음 270분은 240분 금액, 나머지는 그 시간의 금액. 480분 이상은 240분 금액을 두 번
    if (service === 'care' && Number(code) >= 270) return r.care['240'] + (Number(code) >= 480 ? r.care['240'] : r.care[String(Number(code) - 270)] || 0);
    return (r[service] && r[service][code]) || 0;
  }

  // 방문 한 줄의 수가, 가산, 지원금
  function visitRevenue(v, client, staffById, r) {
    const price = visitPrice(v.service, v.code, r);
    const count = num(v.count);
    const workers = [v.staffId, v.service === 'bath' ? v.staffId2 : null].filter(Boolean);
    let add = 0, severe = 0, nurse = 0;
    if (v.service === 'care' || v.service === 'nurse') {
      const hol = v.service === 'care' ? r.add.holiday : r.add.nurseHoliday;
      add = round10(price * r.add.sunday / 100) * num(v.sunday)
        + round10(price * hol / 100) * num(v.holiday)
        + round10(price * r.add.night / 100) * num(v.night);
    }
    const heavy = client && (client.grade === '1' || client.grade === '2');
    if (heavy && v.service === 'care') severe = LTC.severeOf(r).care(Number(v.code)) * count;
    if (heavy && v.service === 'bath') {
      const sv = LTC.severeOf(r); severe = Math.min(sv.dailyMax, sv.bathPerWorker * workers.length) * count;
    }
    const who = staffById[v.staffId];
    if (v.service === 'nurse' && who && who.job === 'nurse') nurse = r.add.nurseVisit * count;
    let benefit = price * count + add;
    // 공단 청구내역에서 가져온 줄은 계산값 대신 공단 금액을 쓴다
    const claimed = isClaimed(v);
    if (claimed) { benefit = num(v.amount); add = 0; severe = num(v.severe); nurse = 0; }
    return { price, count, base: price * count, add, benefit, severe, nurse, workers, claimed, total: benefit + severe + nurse };
  }

  const isClaimed = (v) => v.amount !== undefined && v.amount !== null;

  /* ---------- 급여계약 ---------- */

  // 기본 계약에 담는 급여 조건. 직종, 보험, 세금은 계약이 아니라 직원에게 붙는다
  const TERMS = ['payType', 'hourly', 'monthly', 'juhyuIncluded', 'annualIncluded', 'extraName', 'weekly', 'bathPay', 'nursePay', 'meal', 'car', 'fixed'];
  const TARGETS = { base: '기본 계약', family: '가족요양', care: '일반요양', bath: '방문목욕', nurse: '방문간호' };

  /* 계약: { id, from, to, target, code, clientId, name, ... }
     from, to: 계약 기간('YYYY-MM'). from이 빈칸이면 처음부터, to가 빈칸이면 끝나는 달이 없다
     target: base(모든 근무) 또는 family·care·bath·nurse(그 방문에만). code가 빈칸이면 시간과 상관없이 쓴다
     clientId: 이 수급자에게 간 방문에만 쓴다. 빈칸이면 모든 수급자 */
  const contractKey = (c) => (c.target && c.target !== 'base' ? `${c.target}-${c.code || ''}${c.clientId ? '@' + c.clientId : ''}` : 'base');
  const contractLabel = (c) => (contractKey(c) === 'base' ? TARGETS.base : `${TARGETS[c.target]}${c.code ? ` ${c.code}분` : ''}`);

  // 계약을 따로 넣기 전 자료는 직원 정보의 급여 조건을 처음부터 쓰는 기본 계약으로 본다
  function contractsOf(staff) {
    if (staff.contracts) return staff.contracts;
    const c = { id: 'first', target: 'base', code: '', from: '', name: '' };
    TERMS.forEach((k) => { if (staff[k] !== undefined) c[k] = staff[k]; });
    return [c];
  }

  const isEnded = (c, ym) => !!c.to && c.to < ym;

  /* 그달에 쓰는 계약: 대상마다 시작 달이 지난 것 중 가장 늦은 것
     그 계약의 기간이 끝났으면 기간이 남은 다른 계약을 쓰고, 그것도 없으면 새 계약을 넣을 때까지 끝난 계약을 이어 쓴다 */
  function termsAt(staff, ym) {
    const now = {};
    contractsOf(staff).filter((c) => !c.from || c.from <= ym)
      .sort((a, b) => ((a.from || '') > (b.from || '')) - ((a.from || '') < (b.from || '')))
      .forEach((c) => { const k = contractKey(c); (now[k] = now[k] || []).push(c); });
    Object.keys(now).forEach((k) => {
      const last = now[k][now[k].length - 1];
      now[k] = isEnded(last, ym) ? now[k].filter((c) => !isEnded(c, ym)).pop() || last : last;
    });
    return now;
  }
  // 일반요양 시간별 계약의 시급이 같을 때만 빈 시간 유형에 적용한다.
  // 실제 계약을 추가하지 않고, 특정 시간에만 정한 별도 수당도 복사하지 않는다.
  function commonCare(now, code, ctx = {}) {
    if (!code || (ctx.rules != null && ctx.rules < 6)) return;
    const list = Object.values(now).filter(c => c.target === 'care' && c.code && !c.clientId && !isEnded(c, ctx.ym));
    const first = list[0];
    if (!first || !(num(first.hourly) > 0) || !list.every(c => c.payType === 'hourly' &&
        num(c.hourly) === num(first.hourly) && !!c.juhyuIncluded === !!first.juhyuIncluded &&
        annualOn(c) === annualOn(first) && extraNameOf(c) === extraNameOf(first))) return;
    return { target: 'care', code, payType: 'hourly', hourly: num(first.hourly), commonCare: true,
      juhyuIncluded: !!first.juhyuIncluded, annualIncluded: annualOn(first), extraName: first.extraName };
  }

  function contractFor(now, service, code, clientId, ctx) {
    const direct = (clientId && (now[`${service}-${code}@${clientId}`] || now[`${service}-@${clientId}`]))
      || now[`${service}-${code}`] || now[service + '-'];
    if (direct) return direct;
    const base = now.base;
    if (service !== 'care' || (base && (base.payType === 'monthly' || num(base.hourly)))) return base;
    return commonCare(now, code, ctx) || base;
  }

  // 계약 하나를 넣은 새 직원 정보. 대상과 시작 달이 같은 계약은 새것으로 바꾼다
  function withContract(staff, contract) {
    const next = Object.assign({}, staff);
    next.contracts = contractsOf(staff)
      .filter((c) => c.id !== contract.id && !(contractKey(c) === contractKey(contract) && (c.from || '') === (contract.from || '')))
      .concat(contract);
    TERMS.forEach((k) => { delete next[k]; });
    return next;
  }

  // 계약 기간 안에서는 이 계약만 쓴다: 같은 대상의 계약 가운데 이 기간에 시작한 것은 빼고, 더 나중까지 쓰기로 한 것은 그다음 달부터로 미룬다
  function assignContract(staff, contract) {
    const next = withContract(staff, contract), key = contractKey(contract), from = contract.from || '', to = contract.to || '';
    next.contracts = next.contracts.map((c) => {
      const inside = c !== contract && contractKey(c) === key && (c.from || '') >= from && (!to || c.from <= to);
      if (!inside) return c;
      return to && c.to && c.to > to ? Object.assign({}, c, { from: monthAt(monthIndex(to) + 1) }) : null;
    }).filter(Boolean);
    return next;
  }

  // 템플릿을 복사해 계약을 만든다. 나중에 템플릿을 고쳐도 이미 적용한 계약은 바뀌지 않는다
  function contractFrom(template, from, id, to) {
    const { id: templateId, ...terms } = template;
    return Object.assign({}, terms, { id, templateId, from: from || '', to: to || '' });
  }

  // 시작 달과 이름이 달라도 급여 조건이 같은 계약인지
  function sameTerms(a, b) {
    const n = (k) => num(a[k]) === num(b[k]);
    return a.payType === b.payType && n({ monthly: 'monthly', visit: 'perVisit' }[a.payType] || 'hourly')
      && ['weekly', 'meal', 'car', 'bathPay', 'nursePay'].every(n) && !!a.copayDeduct === !!b.copayDeduct
      && (a.payType === 'monthly' || !!a.juhyuIncluded === !!b.juhyuIncluded) && annualOn(a) === annualOn(b) && extraNameOf(a) === extraNameOf(b)
      && JSON.stringify(a.fixed || []) === JSON.stringify(b.fixed || []) && JSON.stringify(a.adds || []) === JSON.stringify(b.adds || []);
  }

  const defaultTemplates = () => [
    ['family', '60', true], ['family', '60', false], ['family', '90', true], ['family', '90', false],
    ['care', '120'], ['care', '180'], ['care', '240'], ['bath', ''],
  ].map(([target, code, copay]) => ({
    id: `t-${target}${code && '-' + code}${copay ? '-copay' : ''}`, target, code,
    name: `${TARGETS[target]}${code && ` ${code}분`}${copay === undefined ? '' : copay ? ' (본인부담금 급여공제)' : ' (본인부담금 미공제)'}`,
    payType: target === 'care' ? 'hourly' : 'visit', hourly: 0, perVisit: 0, juhyuIncluded: true, annualIncluded: true, extraName: OTHER_PAY, copayDeduct: !!copay,
  }));

  /* ---------- 직원 급여 ---------- */

  function employedRatio(staff, ym) {
    const days = lastDay(ym);
    const first = ym + '-01', last = ym + '-' + String(days).padStart(2, '0');
    if (staff.join && staff.join > last) return 0;
    if (staff.leave && staff.leave < first) return 0;
    const a = staff.join && staff.join > first ? Number(staff.join.slice(8, 10)) : 1;
    const b = staff.leave && staff.leave < last ? Number(staff.leave.slice(8, 10)) : days;
    return Math.max(0, b - a + 1) / days;
  }

  // 입사월부터 이번 달까지 채운 개월 수
  function serviceMonths(staff, ym) {
    const from = staff.longevityFrom || staff.join;
    if (!from) return 0;
    const full = from.slice(8, 10) && from.slice(8, 10) !== '01' ? 1 : 0;
    return Math.max(0, monthIndex(ym) - monthIndex(from) + 1 - full);
  }

  /* 퇴사 후 재입사: 지난 근무 기간은 staff.past [{join, leave}]에, 지금 근무는 join·leave에 둔다 */
  const pastOf = (staff) => (Array.isArray(staff.past) ? staff.past.filter((p) => p && p.join && p.leave && p.leave >= p.join) : []);
  // 지난 근무 기간에 채운 개월 수의 합. 센터 근속수당은 이것까지 더해 1년을 따진다
  function pastMonths(staff) {
    return pastOf(staff).reduce((n, p) => n + Math.max(0, monthIndex(p.leave) - monthIndex(p.join) + 1 - (p.join.slice(8, 10) !== '01' ? 1 : 0)), 0);
  }
  // 그달이 지난 근무 기간에 들면 그때의 입사일·퇴사일로 본다. 그보다 뒤의 근무 기간은 아직 없는 것으로 친다
  function asOf(staff, ym) {
    const past = pastOf(staff);
    if (!past.length || (staff.join && staff.join.slice(0, 7) <= ym)) return staff;
    const first = ym + '-01', last = ym + '-' + String(lastDay(ym)).padStart(2, '0');
    const hit = past.filter((p) => p.join <= last && p.leave >= first).sort((a, b) => (a.join < b.join ? 1 : -1))[0];
    const then = hit || past.filter((p) => p.leave < first).sort((a, b) => (a.join < b.join ? 1 : -1))[0];
    if (!then) return staff;
    return Object.assign({}, staff, { join: then.join, leave: then.leave, longevityFrom: '', past: past.filter((p) => p.join < then.join) });
  }

  function ageAt(staff, ym) {
    if (!staff.birth) return null;
    return Math.floor((monthIndex(ym) - monthIndex(staff.birth) - 1) / 12);
  }

  function monthlyPaidHours(weekly) {
    const juhyu = weekly >= 15 ? Math.min(weekly, 40) / 5 : 0;
    return Math.round((weekly + juhyu) * WEEKS);
  }

  // 시간마다 시급이 다르면 시간으로 가중평균한다. 모두 같으면 그 값을 그대로 쓴다
  function blend(list) {
    const on = list.filter((x) => x.hours > 0);
    if (!on.length) return 0;
    if (on.every((x) => x.rate === on[0].rate)) return on[0].rate;
    return sum(on, (x) => x.hours * x.rate) / sum(on, (x) => x.hours);
  }

  /* ---------- 기본급 나누기 ---------- */

  const annualOn = (c) => (c.annualIncluded === undefined ? c.payType !== 'monthly' && !!c.juhyuIncluded : !!c.annualIncluded);
  const extraNameOf = (c) => (c.extraName || '').trim() || OTHER_PAY;
  // 이름으로 비과세 수당을 알아본다. 식대와 차량유지비만 월 20만 원까지 비과세다
  function allowanceKind(name) {
    const s = String(name || '').replace(/\s/g, '');
    return /^(식대|식비|중식대|식사대)/.test(s) ? 'meal' : /^(차량유지비|차량보조금|자가운전보조)/.test(s) ? 'car' : '';
  }
  // 최저시급으로 계산한 1시간분
  const hourUnits = (minWage) => ({ wage: minWage, juhyu: round(minWage * 0.2), annual: round(minWage * ANNUAL_RATE) });

  // ②시급 ③주휴수당 ④연차수당: 최저시급으로 h시간을 일했을 때 있어야 하는 금액
  function payNeed(c, h, minWage) {
    const u = hourUnits(minWage);
    if (c.payType === 'monthly') {
      const weekly = num(c.weekly) || 40;
      const rest = weekly >= 15 ? Math.round(Math.min(weekly, 40) / 5 * WEEKS) : 0;
      const work = monthlyPaidHours(weekly) - rest;
      return { hours: work, rest, wage: round(u.wage * work), juhyu: round(u.wage * rest), annual: annualOn(c) ? round(u.annual * work) : 0 };
    }
    return { hours: h, rest: 0, wage: round(u.wage * h), juhyu: c.juhyuIncluded ? round(u.juhyu * h) : 0, annual: annualOn(c) ? round(u.annual * h) : 0 };
  }

  /* ①기본급을 ②시급, ③주휴수당, ④연차수당 순서로 채우고 남는 돈이 ⑤기타수당이다.
     모자라면 뒤쪽 항목이 덜 채워진다 */
  function splitPay(c, amount, h, minWage) {
    const need = payNeed(c, h, minWage);
    let left = round(amount);
    const take = (want) => { const a = Math.min(left, want); left -= a; return a; };
    const wage = take(need.wage), juhyu = take(need.juhyu), annual = take(need.annual);
    return { need, wage, juhyu, annual, extra: left, short: Math.max(0, need.wage + need.juhyu + need.annual - round(amount)) };
  }

  /* ---------- 4대보험 적용과 신고 알림 ---------- */

  // 60시간을 따질 근무시간: 월급제는 주 소정근로시간, 시급·건당은 이달 실제 근무시간(actual).
  // 예전 방식(마감한 달)은 시급·건당도 주 소정근로시간을 정했으면 그 시간을 썼다.
  // 달 중간에 입사하거나 퇴사했으면 재직한 날의 비율로 한 달치를 구한다
  function standardHours(terms, worked, ratio, actual) {
    const weekly = terms.payType === 'monthly' ? num(terms.weekly) || 40 : actual ? 0 : num(terms.weekly);
    return Math.round((weekly ? weekly * WEEKS : worked / (ratio || 1)) * 100) / 100;
  }

  // 이달에 국민연금과 건강보험을 떼는지와 안 떼는 까닭
  function insuredAt(staff, ym, hours) {
    const i = insuranceOf(staff), age = ageAt(staff, ym);
    const late = !!staff.join && staff.join.slice(0, 7) === ym && staff.join.slice(8, 10) > '01';
    const short = hours < 60;
    const npWhy = !i.np ? '제외로 설정' : age !== null && age >= 60 && !i.npKeep ? '만 60세 이상' : short && !i.npKeep ? '월 60시간 미만' : late ? '입사한 달(1일 입사가 아님)' : '';
    const hiWhy = !i.hi ? '제외로 설정' : short && !i.hiKeep ? '월 60시간 미만' : late ? '입사한 달(1일 입사가 아님)' : '';
    return { np: !npWhy, hi: !hiWhy, npWhy, hiWhy, age, hours };
  }

  const nextDay = (date) => new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)) + 1)).toISOString().slice(0, 10);
  const INS_NAME = { np: '국민연금', hi: '건강보험', ei: '고용보험', wc: '산재보험' };
  const insNames = (kinds) => kinds.map((k) => INS_NAME[k]).join('·');

  /* 공단에 신고할 일. type: join 가입(자격취득), leave 해지(자격상실), check 설정 확인
     date: 취득일 또는 상실일, code: 신고서에 적는 부호 */
  function filingsFor(staff, ym, at, prev, months) {
    const i = insuranceOf(staff), out = [];
    const { hours, age } = at, full = hours >= 60, first = ym + '-01';
    const add = (why, type, kinds, text, group, o) => { if (kinds.length) out.push(Object.assign({ why, type, kinds, text, group, date: first, code: {} }, o)); };
    const young = age === null || age < 60;
    const of = (list) => list.filter(([, on]) => on).map(([k]) => k);
    const h = (n) => `${fmt(n)}시간`;
    const hired = !!staff.join && staff.join.slice(0, 7) === ym;
    const left = !!staff.leave && staff.leave.slice(0, 7) === ym;
    const before = prev === undefined ? null : prev; // 지난달 근무시간. 모르면 null

    if (hired) {
      const kinds = of([['np', full && young && i.np], ['hi', full && i.hi], ['ei', i.ei !== 'none'], ['wc', i.wc]]);
      add('hire', 'join', kinds, `${staff.join} 입사. ${insNames(kinds)} 가입(자격취득) 신고가 필요합니다.${full ? '' : ' 월 60시간 미만이라 국민연금과 건강보험은 대상이 아닙니다.'}`,
        '이달에 입사해 가입(자격취득) 신고가 필요합니다.', { date: staff.join, code: { np: '01' } });
    }
    if (left) {
      const was = full || (before !== null && before >= 60);
      const kinds = of([['np', was && young && i.np], ['hi', was && i.hi], ['ei', i.ei !== 'none'], ['wc', i.wc]]);
      add('quit', 'leave', kinds, `${staff.leave} 퇴사. ${insNames(kinds)} 해지(자격상실) 신고가 필요합니다.`, '이달에 퇴사해 해지(자격상실) 신고가 필요합니다.',
        { date: nextDay(staff.leave), code: { np: '3', hi: '01' }, reason: '퇴사' });
    }
    const up = !hired && !left && before !== null && full && before < 60;
    const down = !hired && !left && before !== null && !full && before >= 60;
    const income = ym >= '2027-01'; // 고용보험은 2027년부터 근무시간이 아니라 월 보수로 본다
    if (up) {
      const kinds = of([['np', young && !i.npKeep], ['hi', !i.hiKeep], ['ei', i.ei === 'none' && !income]]);
      add('hours', 'join', kinds, `지난달 ${h(before)}에서 이달 ${h(hours)}으로 60시간 이상이 됐습니다. ${insNames(kinds)} 가입(자격취득) 신고가 필요합니다.${i.ei === 'none' ? '' : ' 고용보험도 아직 신고하지 않았다면 함께 가입하세요.'}${(young && !i.np) || !i.hi ? ' 신고한 뒤 공제 항목의 제외를 풀어야 보험료를 뗍니다.' : ''}`,
        '지난달과 달리 이달 60시간 이상이 되어 국민연금·건강보험 가입(자격취득) 신고가 필요합니다. 고용보험 가입 여부도 확인하세요.', { code: { np: '01' } });
    }
    if (down) {
      const fresh = !!staff.join && months < 3 && i.ei !== 'none' && !income;
      const kinds = of([['np', young && i.np && !i.npKeep], ['hi', i.hi && !i.hiKeep], ['ei', fresh]]);
      add('hours', 'leave', kinds, `지난달 ${h(before)}에서 이달 ${h(hours)}으로 60시간 미만이 됐습니다. ${insNames(kinds)} 해지(자격상실) 신고가 필요합니다.${fresh || i.ei === 'none' ? '' : income ? ' 고용보험은 월 보수로 판단합니다.' : ' 고용보험은 3개월 이상 계속 일하는 직원이면 그대로 둡니다.'}${hours ? '' : ' 퇴사했다면 직원 정보에 퇴사일을 넣으세요.'}`,
        '지난달과 달리 이달 60시간 미만이 되어 국민연금·건강보험 해지(자격상실) 신고가 필요합니다. 고용보험은 3개월 이상 계속 일하는 직원이면 그대로 둡니다.',
        { code: { np: '22', hi: '13', ei: '41' }, reason: '월 60시간 미만 근로' });
    }
    // 만 60세가 된 달까지 국민연금을 내고 다음 달부터 빠진다. 태어난 날은 저장하지 않아 상실일은 비워 둔다
    if (staff.birth && i.np && !i.npKeep && !left && full) {
      const gone = monthIndex(ym) - monthIndex(staff.birth) - 720; // 0이면 이달, 1이면 지난달에 만 60세
      const month = `${Number(staff.birth.slice(0, 4)) + 60}-${staff.birth.slice(5, 7)}`;
      if (gone === 0 || gone === 1) {
        add('age', 'leave', ['np'], `${gone ? '지난달' : '이달'} 만 60세가 ${gone ? '됐습니다' : '됩니다'}. 국민연금 해지(자격상실) 신고가 필요하고, ${gone ? '이달' : '다음 달'}부터 떼지 않습니다. 계속 내고 싶은 직원은 임의계속가입을 신청하세요.`,
          '만 60세가 되어 국민연금 해지(자격상실) 신고가 필요합니다.', { date: '', month, code: { np: '5' }, reason: '60세 도달' });
      }
    }
    // 가입 대상인데 설정에서 빼 둔 경우
    if (full && !hired && !left && !up) {
      const kinds = of([['np', !i.np && young], ['hi', !i.hi || (isFixed(i.hiFix) && !num(i.hiFix))]]);
      add('setting', 'join', kinds, `월 60시간 이상 일하는데 ${insNames(kinds)}이 빠져 있습니다. 가입(자격취득) 신고를 했는지 확인하고 공제 항목을 고치세요.${kinds.includes('np') && age === null ? ' 만 60세 이상이면 국민연금은 그대로 두세요.' : ''}`,
        '월 60시간 이상 일하는데 국민연금이나 건강보험이 빠져 있습니다. 가입(자격취득) 신고를 했는지 확인하세요.', { code: { np: '01' } });
    }
    if (staff.job !== 'director' && !i.owner && !hired && !left && i.ei === 'none' && !up && (full || months >= 3) && hours > 0 && !income) {
      add('ei', 'join', ['ei'], `고용보험이 빠져 있습니다. 월 60시간 이상이거나 3개월 이상 계속 일하는 직원은 가입 대상입니다.`, '고용보험이 빠져 있습니다. 월 60시간 이상이거나 3개월 이상 계속 일하는 직원은 가입 대상입니다.');
    }
    const benefit = eiParts(i.ei).benefit;
    if (staff.join && staff.birth && benefit && ageAt(staff, staff.join.slice(0, 7)) >= 65) {
      add('age65', 'check', ['ei'], '만 65세가 지나 입사해 실업급여 보험료 대상이 아닙니다. 공제 항목에서 실업급여 제외를 켜세요. 65세 전부터 끊기지 않고 고용보험에 가입해 온 직원이면 그대로 두세요.', '만 65세가 지나 입사한 직원입니다. 공제 항목에서 실업급여 제외를 켜야 하는지 확인하세요.');
    }
    if (!i.wc && hours > 0 && staff.job !== 'director' && !i.owner) add('wc', 'check', ['wc'], '산재보험이 빠져 있습니다. 산재보험은 근무시간과 나이에 상관없이 모든 직원이 대상입니다.', '산재보험이 빠져 있습니다. 산재보험은 근무시간과 나이에 상관없이 모든 직원이 대상입니다.');
    return out;
  }

  /* person: 직원, entry: 이달 근무 입력, visits: 이 직원이 간 방문(계산된 수가 포함)
     ctx.rules가 1이면 계산 방식을 바꾸기 전에 마감한 달이라 그때 방식으로 계산한다 */
  function payroll(person, entry, visits, ctx) {
    const { ym, rates: r, org } = ctx;
    const old = ctx.rules === 1;
    const terms = termsAt(person, ym);
    const staff = Object.assign({}, person);
    TERMS.forEach((k) => { staff[k] = terms.base ? terms.base[k] : undefined; });
    const byMonth = staff.payType === 'monthly';
    const e = entry || {};
    const five = org.five !== false;
    const ratio = employedRatio(staff, ym);
    const lines = [];
    const add = (key, label, amount, opt) => {
      const a = round(amount);
      if (!a) return;
      lines.push(Object.assign({ key, label, amount: a, nontax: 0, calc: '' }, opt));
    };
    const hourly = num(staff.hourly);

    // 1) 방문 실적을 근무시간과 건당 수당으로 바꾼다. 방문별 계약이 있으면 계약마다 따로 묶는다
    const serviceHours = {}, own = {}, copayBy = {}, kinSay = { cut: [], drop: [], wait: [] };
    // 가족요양 본인부담금을 공제하는가: 통장 입금으로 정한 것이 있으면 그것, 없으면 급여계약대로
    const takeCopay = (id, deal) => { const st = ctx.kinPay && ctx.kinPay.by[id], on = st === 'paid' ? false : st === 'none' ? true : deal, say = st === 'wait' ? 'wait' : on === deal ? '' : on ? 'cut' : 'drop'; if (say && !kinSay[say].includes(id)) kinSay[say].push(id); return on; };
    const newPart = (contract, o) => Object.assign({ contract, hours: 0, count: 0, amount: 0, sunday: 0, holiday: 0, night: 0 }, o);
    const baseLabel = old ? '기본급' : '기본급(시급)';
    const basic = newPart(Object.assign({}, terms.base, { payType: 'hourly' }), { label: baseLabel });
    const without = {}; // 맞는 계약이 없는 방문 종류
    let visitHours = 0, perVisit = [], perVisitHours = 0, severe = 0, mixedBath = 0;
    let eiPay = 0, eiOther = false; // 가족요양·방문목욕으로 번 돈과, 다른 서비스도 했는지
    // 가족인 요양보호사에게는 중증 가산금이 없다. 가족요양을 하는 수급자에게 간 목욕도 같다
    const kin = new Set(ctx.rules >= 3 ? visits.filter(({ v }) => v.service === 'family').map(({ v }) => v.clientId) : []);
    // 그날 가족요양도 한 날의 일요일·공휴일 방문은 휴일 가산수당 대상이 아니다. 청구자료에서 센 수(holFam)가 없으면 방문 일정의 날짜로 센다
    const plans = (ctx.month && ctx.month.plans) || [], mine = (p) => p.staffId === person.id || p.staffId2 === person.id, famDays = new Set(ctx.rules < 5 ? [] : plans.filter((p) => p.done !== false && mine(p) && (p.service === 'family' || (p.service === 'care' && p.kin))).map((p) => p.date));
    const famHoliday = (v, sun) => { if (ctx.rules < 5) return 0; const second = v.staffId2 === person.id, n = num(sun ? (second ? v.sunFam2 : v.sunFam) : second ? v.holFam2 : v.holFam); return n || !famDays.size || !num(sun ? v.sunday : v.holiday) ? n : plans.filter((p) => p.done !== false && mine(p) && p.clientId === v.clientId && p.service === v.service && (v.service === 'bath' || String(p.code) === String(v.code)) && famDays.has(p.date) && (sun ? !(LTC.HOLIDAYS || {})[p.date] && new Date(`${p.date}T00:00:00Z`).getUTCDay() === 0 : (LTC.HOLIDAYS || {})[p.date])).length; };
    visits.forEach(({ v, rev, self }) => {
      const count = num(v.count);
      const h = hoursOfVisit(v);
      const code = codeOf(v.service, v.code);
      const each = count ? h / count : code ? code.hours : 0;
      serviceHours[v.service] = (serviceHours[v.service] || 0) + h;
      if (!kin.has(v.clientId)) severe += rev.workers.length ? rev.severe / rev.workers.length : 0;
      const contract = contractFor(terms, v.service, v.code, v.clientId, ctx);
      let part = basic;
      if (v.service === 'family' || v.service === 'bath') {
        const own = contract && contractKey(contract) !== 'base';
        eiPay += own ? (contract.payType === 'visit' ? count * num(contract.perVisit) : h * num(contract.hourly))
          : v.service === 'bath' && num(staff.bathPay) ? count * num(staff.bathPay) : h * hourly;
      } else if (h) eiOther = true;
      if (contract && contractKey(contract) !== 'base') {
        const key = contractKey(contract);
        part = own[key] = own[key] || newPart(contract, { key, label: contractLabel(contract) + (contract.clientId ? ` (${(ctx.names || {})[contract.clientId] || '지운 수급자'})` : '') });
        part.hours += h;
        part.count += count;
        part.amount += contract.payType === 'visit' ? count * num(contract.perVisit) : h * num(contract.hourly);
        if (v.service === 'family' && takeCopay(v.clientId, !!contract.copayDeduct)) copayBy[v.clientId] = (copayBy[v.clientId] || 0) + num(self);
      } else {
        if (v.service === 'family' && takeCopay(v.clientId, false)) copayBy[v.clientId] = (copayBy[v.clientId] || 0) + num(self);
        if (v.service === 'bath' && h && !num(staff.bathPay)) mixedBath += h;
        const unitPay = v.service === 'bath' ? num(staff.bathPay) : v.service === 'nurse' ? num(staff.nursePay) : 0;
        if (unitPay) { perVisit.push({ service: v.service, count, pay: unitPay }); perVisitHours += h; }
        else {
          visitHours += h;
          if (h) { const c = { target: v.service, code: v.service === 'bath' ? '' : v.code }; without[contractKey(c)] = c; }
        }
      }
      // 가족요양과 가족요양을 하는 직원이 간 그 수급자의 목욕(가족목욕)은 휴일·야간 가산수당 대상이 아니다
      const off = v.service === 'family' || (v.service === 'bath' && visits.some((x) => x.v.service === 'family' && x.v.clientId === v.clientId)) ? 0 : each;
      part.sunday += off * (org.sundayPremium !== false ? Math.max(0, num(v.sunday) - famHoliday(v, true)) : 0);
      part.holiday += off * Math.max(0, num(v.holiday) - famHoliday(v));
      part.night += off * num(v.night);
    });
    const ownParts = Object.values(own);

    const officeHours = num(e.hours);
    let regular, weekly, ordinary, juhyuHours = 0, plainJuhyu = false, monthSplit = null;
    // 시간이나 횟수로 주는 몫. 월급제는 방문별 계약이 있는 방문만 월급과 따로 준다
    const parts = byMonth ? ownParts : [basic].concat(ownParts);
    // 통상시급에 들어가지 않는 실비 성격의 차량유지비
    const carOf = (c, extra) => (allowanceKind(extraNameOf(c)) === 'car' ? Math.min(extra, NONTAX_CAP) : 0);
    const settle = (eligible) => parts.forEach((p) => {
      const c = p.contract;
      p.inclusive = !!c.juhyuIncluded && (!old || eligible);
      if (old) {
        const base = p.inclusive ? round(p.amount / 1.2) : p.amount;
        p.split = { need: {}, wage: base, juhyu: p.amount - base, annual: 0, extra: 0, short: 0 };
        const rate = p === basic ? hourly : p.hours ? p.amount / p.hours : 0;
        p.rate = p.inclusive ? rate / 1.2 : rate;
      } else {
        p.split = splitPay(c, p.amount, p.hours, r.minWage);
        // 통상시급: 주휴·연차수당을 뺀 시급과 기타수당. 근무가 없으면 1시간분으로 구한다
        const s = p.hours ? p.split : splitPay(c, p === basic ? hourly : 0, 1, r.minWage);
        p.rate = (s.wage + s.extra - carOf(c, s.extra)) / (p.hours || 1);
      }
    });
    const partLine = (key, p) => {
      const a = p.split.wage, exact = old ? p.amount / (p.inclusive ? 1.2 : 1) : a; // 반올림하기 전 금액으로 단가를 적는다
      const per = p.hours ? exact / p.hours : p.rate;
      add(key, p.label, a, { calc: p.contract.payType === 'visit' && p.count ? `${fmt(p.count)}회 × ${fmt(exact / p.count)}원` : `${fmt(p.hours)}시간 × ${fmt(per)}원` });
    };
    const ownLines = () => ownParts.forEach((p) => partLine('base-' + p.key, p));
    // 기본급 안에서 나눈 주휴·연차수당은 계약이 여럿이어도 한 줄로 적는다
    const insideLines = () => {
      const u = hourUnits(r.minWage);
      const one = (key, label, k) => {
        const list = parts.filter((p) => p.split[k]), a = sum(list, (p) => p.split[k]), h = sum(list, (p) => p.hours);
        const whole = !old && list.every((p) => p.split[k] === p.split.need[k]);
        add(key, label, a, { calc: old ? `시급에 포함 (${fmt(h / 5)}시간분)` : whole ? `${fmt(h)}시간 × ${fmt(u[k])}원` : `기본급에 포함 (${fmt(h)}시간분)` });
      };
      one('juhyu', '주휴수당', 'juhyu');
      one('annual-in', '연차수당', 'annual');
    };

    if (byMonth) {
      weekly = num(staff.weekly) || 40;
      regular = weekly * WEEKS * ratio + sum(ownParts, (p) => p.hours);
      settle(false);
      const monthly = num(staff.monthly);
      monthSplit = old ? { wage: monthly, juhyu: 0, annual: 0, extra: 0 } : splitPay(staff, monthly, 0, r.minWage);
      const fixedSum = sum((staff.fixed || []).filter((x) => old || allowanceKind(x.name) !== 'car'), (x) => num(x.amount));
      const paidHours = monthlyPaidHours(weekly);
      ordinary = paidHours ? (monthly - monthSplit.annual - carOf(staff, monthSplit.extra) + fixedSum + num(staff.meal)) / paidHours : 0;
      const days = ratio < 1 ? ` × 재직 ${Math.round(ratio * lastDay(ym))}/${lastDay(ym)}일` : '';
      const total = round(monthly * ratio);
      const part = { juhyu: round(monthSplit.juhyu * ratio), annual: round(monthSplit.annual * ratio), extra: round(monthSplit.extra * ratio) };
      const need = monthSplit.need || {};
      add('base', baseLabel, total - part.juhyu - part.annual - part.extra, { calc: old ? (days ? `월 ${fmt(monthly)}원${days}` : `월 소정 ${paidHours}시간(주휴 포함)`) : `${fmt(need.hours)}시간 × ${fmt(monthSplit.wage / need.hours)}원${days}` });
      add('juhyu', '주휴수당', part.juhyu, { calc: need.rest ? `${fmt(need.rest)}시간 × ${fmt(monthSplit.juhyu / need.rest)}원${days}` : '' });
      add('annual-in', '연차수당', part.annual, { calc: `${fmt(need.hours)}시간 × ${fmt(monthSplit.annual / need.hours)}원${days}` });
      monthSplit.paid = part.extra;
      add('absent', '무급 시간 공제', -num(e.absent) * ordinary, { calc: `${fmt(num(e.absent))}시간 × ${fmt(ordinary)}원` });
      ownLines();
      insideLines();
    } else {
      basic.hours = visitHours + officeHours;
      basic.amount = basic.hours * hourly;
      regular = basic.hours + perVisitHours + sum(ownParts, (p) => p.hours);
      weekly = num(staff.weekly) || regular / WEEKS;
      const eligible = weekly >= 15;
      settle(eligible);
      ordinary = blend(parts) || basic.rate;
      partLine('base', basic);
      ownLines();
      // 수급자가 여럿이어도 명세서에는 서비스별 한 줄로 적는다
      ['bath', 'nurse'].forEach((service) => {
        const list = perVisit.filter((p) => p.service === service);
        const count = sum(list, (p) => p.count);
        if (count) add('visit-' + service, LTC.SERVICES[service].label + ' 수당', sum(list, (p) => p.count * p.pay), { calc: `${count}회 × ${fmt(list[0].pay)}원` });
      });
      insideLines();
      // 주휴를 따로 주는 시간의 몫
      const plain = parts.filter((p) => !p.inclusive);
      const allHours = sum(parts, (p) => p.hours);
      const share = allHours ? sum(plain, (p) => p.hours) / allHours : staff.juhyuIncluded ? 0 : 1;
      if (eligible && share) {
        plainJuhyu = true;
        const rate = blend(plain) || (old ? hourly : basic.rate);
        const weeks = e.weeks === undefined || e.weeks === '' || e.weeks === null ? WEEKS * ratio : num(e.weeks);
        juhyuHours = num(staff.weekly)
          ? (Math.min(weekly, 40) / 5) * weeks
          : Math.min(regular / 5, 8 * WEEKS) * (e.weeks === undefined || e.weeks === '' || e.weeks === null ? 1 : num(e.weeks) / WEEKS);
        juhyuHours *= share;
        add('juhyu', '주휴수당', juhyuHours * rate, { calc: `${fmt(juhyuHours)}시간 × ${fmt(rate)}원` });
      }
    }

    // ⑤기타수당, 고정 수당, 식대·차량유지비를 이름별로 모은다. 식대와 차량유지비는 월 20만 원까지만 그 이름으로 주고 넘는 금액은 기타수당으로 옮긴다
    const extras = Object.create(null), pool = { meal: round(num(staff.meal) * ratio), car: round(num(staff.car) * ratio) };
    const collect = (name, amount, key, calc) => {
      const a = round(amount), kind = old ? '' : allowanceKind(name);
      if (!a) return;
      if (kind) { pool[kind] += a; return; }
      const x = extras[name] = extras[name] || { key, amount: 0, calc };
      x.amount += a;
    };
    parts.forEach((p) => collect(extraNameOf(p.contract), p.split.extra, 'extra', '기본급에서 시급·주휴·연차를 뺀 금액'));
    if (monthSplit) collect(extraNameOf(staff), monthSplit.paid, 'extra', '기본급에서 시급·주휴·연차를 뺀 금액');
    const put = (a, name, amount, key, calc) => {
      if (a.nontax === undefined || (a.nontax && allowanceKind(name))) return collect(name, amount, key, calc);
      const label = name + (a.nontax ? ' (비과세)' : allowanceKind(name) ? ' (과세)' : '');
      const k = a.nontax || allowanceKind(name) ? JSON.stringify([name, !!a.nontax, key]) : name;
      const x = extras[k] = extras[k] || {label, key, amount: 0, calc: '', free: a.nontax};
      if (amount) x.calc = [x.calc, calc].filter(Boolean).join(' + ');
      x.amount += round(amount);
    };
    // 계약에 넣은 추가 수당: 1회마다, 1시간마다, 매월(그달에 그 근무를 했을 때)
    if (ctx.rules >= 3) {
      [basic].concat(ownParts).forEach((p) => (p.contract.adds || []).forEach((a) => {
        const unit = num(a.amount), did = p === basic ? regular > 0 || byMonth : p.hours > 0 || p.count > 0;
        if (a.per === 'visit') put(a, a.name || '수당', p.count * unit, 'fixed', `${fmt(p.count)}회 × ${fmt(unit)}원`);
        else if (a.per === 'hour') put(a, a.name || '수당', p.hours * unit, 'fixed', `${fmt(p.hours)}시간 × ${fmt(unit)}원`);
        else if (did) put(a, a.name || '수당', unit * (p === basic ? ratio : 1), 'fixed', '매월 고정');
      }));
    }
    (staff.fixed || []).forEach((f) => put(f, f.name || '고정수당', num(f.amount) * ratio, 'fixed', '매월 고정'));
    const allow = (e.allow || []).filter((a) => old || a.grant || a.taxMode === "tax" || !allowanceKind(a.name));
    if (!old) (e.allow || []).filter((a) => !allow.includes(a)).forEach((a) => collect(a.name, num(a.amount)));
    const moved = []; // 한도를 넘어 기타수당으로 옮긴 금액
    if (!old) {
      Object.keys(pool).forEach((k) => {
        const over = pool[k] - NONTAX_CAP;
        if (over <= 0) return;
        pool[k] = NONTAX_CAP;
        moved.push({ kind: k, amount: over });
        const x = extras[OTHER_PAY] = extras[OTHER_PAY] || { key: 'extra', amount: 0, calc: '' };
        x.amount += over;
        x.calc = [x.calc, `${NONTAX_NAME[k]} 한도 20만 원을 넘은 ${fmt(over)}원`].filter(Boolean).join(', ');
      });
    }
    const extraLines = (key) => Object.entries(extras).filter(([, x]) => x.key === key).forEach(([name, x]) => add(key, x.label || name, x.amount, { calc: x.calc, nontax: x.free ? x.amount : 0 }));
    extraLines('extra');

    // 2) 법정 가산수당(근로기준법 제56조)과 유급휴일수당(제55조 제2항)
    const x = five ? { ot: 1.5, night: 0.5, hol: 1.5, hol8: 2, prem: 0.5 } : { ot: 1, night: 0, hol: 1, hol8: 1, prem: 0 };
    const ratedLine = (key, label, list, m, note) => {
      const h = sum(list, (x) => x.hours), rate = blend(list);
      add(key, label, h * rate * m, { calc: `${fmt(h)}시간 × ${fmt(rate)}원${m === 1 ? '' : ` × ${m}`}${note ? `, ${note}` : ''}` });
    };
    const hoursLine = (key, label, h, m) => ratedLine(key, label, [{ hours: h, rate: ordinary }], m);
    hoursLine('ot', '연장근로수당', num(e.ot), x.ot);
    ratedLine('night', '야간근로수당', [{ hours: num(e.night), rate: ordinary }].concat(parts.map((p) => ({ hours: p.night, rate: p.rate }))), x.night);
    hoursLine('hol', '휴일근로수당', num(e.hol), x.hol);
    hoursLine('hol8', '휴일근로수당(8시간 초과)', num(e.hol8), x.hol8);
    // 주 15시간 미만이면 주휴일과 유급휴일 규정이 적용되지 않는다(근로기준법 제18조 제3항)
    const holidays = old || weekly >= 15;
    const holidayHours = sum(parts, (p) => p.sunday + p.holiday);
    if (holidays) ratedLine('holprem', '휴일 방문 가산수당', parts.map((p) => ({ hours: p.sunday + p.holiday, rate: p.rate })), x.prem);
    // 시급제가 공휴일에 일하면 일한 몫과 별도로 그날 유급휴일분을 준다. 월급에는 이미 들어 있다
    const paidToo = !old && !byMonth && five && holidays && org.holidayPay !== false ? parts.map((p) => ({ hours: p.holiday, rate: p.rate })) : [];
    const paidWorked = sum(paidToo, (p) => p.hours);
    ratedLine('paidhol', '유급휴일수당', [{ hours: num(e.paidHol), rate: ordinary }].concat(paidToo), 1, paidWorked ? `일한 공휴일 ${fmt(paidWorked)}시간분 포함` : '');
    hoursLine('annual', '연차수당', num(e.annual), 1);

    // 3) 고정 수당과 비과세
    extraLines('fixed');
    Object.keys(pool).forEach((k) => {
      const a = pool[k];
      add(k, old && k === 'car' ? '자가운전보조금' : NONTAX_NAME[k], a, { nontax: Math.min(a, NONTAX_CAP), calc: moved.some((m) => m.kind === k) || a > NONTAX_CAP ? '월 20만 원까지 비과세' : '비과세' });
    });

    // 4) 공단에서 받아 직원에게 주는 돈
    add('severe', '중증 수급자 가산금', severe, { grant: round(severe), calc: '1·2등급 방문 가산 전액' });

    const workedHours = regular + num(e.ot) + num(e.hol) + num(e.hol8);
    const insured = insuredAt(staff, ym, standardHours(staff, workedHours, ratio, ctx.rules >= 4));
    const ins = insuranceOf(staff);
    const on = old ? { np: ins.np, hi: ins.hi } : { np: insured.np, hi: insured.hi };
    const er = employerRate(Object.assign({}, ins, on), r);
    const severanceOn = staff.severance !== false && weekly >= 15;
    let longevity = null;
    const job = LTC.JOBS.find((j) => j.id === staff.job) || LTC.JOBS[0];
    const months = serviceMonths(staff, ym);
    const v3 = ctx.rules >= 3;
    // 근속수당: 1년 넘게 일한 직원이 일반요양을 한 시간마다 센터가 더 준다
    const tenureRate = v3 ? num(org.tenurePay === undefined ? 500 : org.tenurePay) : 0;
    const careHours = serviceHours.care || 0;
    if (tenureRate && months + pastMonths(staff) >= 12 && careHours) add('tenure', '근속수당', careHours * tenureRate, { calc: `일반요양 ${fmt(careHours)}시간 × ${fmt(tenureRate)}원` });
    // 장기근속 장려금은 가족요양 시간을 빼고 월 근무시간을 따진다
    const longHours = workedHours - (v3 ? serviceHours.family || 0 : 0);
    const longJob = job.longevity || (v3 && !!job.longevitySince && ym >= job.longevitySince);
    if (staff.longevity !== 'none' && longJob && ratio > 0) {
      const kind = LTC.SERVICES[staff.unit || 'care'].kind === 'visit' && staff.payType !== 'monthly' ? 'visit' : 'facility';
      const tier = LTC.longevityOf(r)[kind].find((t) => months >= t[0]);
      if (tier && longHours >= LTC.LONGEVITY.minHours[kind]) {
        const amount = tier[1];
        // 장려금은 기관부담분을 떼지 않고 전액 준다. 계산 방식을 바꾸기 전에 마감한 달만 설정대로 뗀다
        const pay = v3 || org.longevityNet === false ? amount : floor10(amount / (1 + er + (severanceOn ? 1 / 12 : 0)));
        longevity = { amount, pay, months, kind };
        add('longevity', '장기근속 장려금', pay, {
          grant: amount,
          calc: pay === amount ? `${months}개월 근속` : `${months}개월 근속 ${fmt(amount)}원에서 기관부담분 제외`,
        });
      }
    }
    allow.forEach((a) => add('allow', a.name || '기타 수당', num(a.amount), {
      nontax: a.nontax ? num(a.amount) : 0, grant: a.grant ? num(a.amount) : 0, calc: a.grant ? '공단 지원금' : '',
    }));

    // 급여대장과 명세서에서 직접 고친 금액. 고친 줄은 계산한 금액 대신 그 금액을 쓰고, 세금과 보험료는 바뀐 급여로 다시 계산한다
    const fixPay = (e.fix && e.fix.pay) || {}, fixDed = (e.fix && e.fix.ded) || {};
    const fixed = (v) => Math.max(0, round(num(v)));
    lines.forEach((l) => {
      const v = fixPay[`${l.key}|${l.label}`];
      if (v === undefined || l.key === 'allow') return;
      const a = fixed(v), cap = l.key === 'meal' || l.key === 'car' ? NONTAX_CAP : Infinity;
      l.nontax = l.nontax ? Math.min(a, cap) : 0;
      l.auto = l.amount; l.amount = a; l.calc = '직접 넣은 금액';
    });
    // 계산된 금액이 없는 기본 항목에 직접 넣은 금액
    PAY_ITEMS.forEach(([key, label, nontax, grant]) => {
      const v = fixPay[`${key}|${label}`], a = v === undefined ? 0 : fixed(v);
      if (!a || key === 'eisup' || lines.some((l) => l.key === key && l.label === label)) return;
      lines.push({ key, label, amount: a, nontax: nontax ? Math.min(a, NONTAX_CAP) : 0, grant: grant ? a : 0, calc: '직접 넣은 금액', auto: 0 });
    });

    // 5) 공제
    let gross = sum(lines, (l) => l.amount);
    const nontaxSum = sum(lines, (l) => l.nontax);
    let taxable = Math.max(0, gross - nontaxSum);
    // 가족요양과 방문목욕은 직원이 낼 고용보험료를 센터가 수당으로 준다. 다른 일도 했으면 그 서비스로 번 몫만큼만 준다.
    // 이 수당도 과세 급여라 보험료가 조금 늘어나므로, 늘어난 보험료와 수당이 같아질 때까지 맞춘다
    let support = 0, supportCalc = '';
    if (ctx.rules >= 3 && org.eiSupport !== false && eiPay > 0 && taxable > 0) {
      const whole = !eiOther && !byMonth && !officeHours, share = whole ? 1 : Math.min(1, eiPay / taxable);
      let ei = 0;
      for (let i = 0; i < 6; i += 1) {
        ei = insurance(staff, taxable + support, r, on).worker.ei;
        const next = whole ? ei : floor10(ei * share);
        if (next === support) break;
        support = next;
      }
      supportCalc = whole ? '가족요양·방문목욕 고용보험료를 센터가 부담' : `고용보험료 ${fmt(ei)}원 중 가족요양·방문목욕 몫`;
    }
    const supportFix = fixPay['eisup|고용보험료 지원'];
    if (supportFix !== undefined) {
      lines.push({ key: 'eisup', label: '고용보험료 지원', amount: fixed(supportFix), nontax: 0, calc: '직접 넣은 금액', auto: support });
      support = fixed(supportFix);
    } else if (support) add('eisup', '고용보험료 지원', support, { calc: supportCalc });
    gross += support; taxable += support;
    const premium = insurance(staff, taxable, r, on);
    let tax = incomeTax(taxable, staff.family, staff.children, staff.taxPct);
    let localTax = floor10(tax * 0.1);
    const autoDed = { np: premium.worker.np, hi: premium.worker.hi, ltc: premium.worker.ltc, ei: premium.worker.ei, tax, ltax: localTax };
    if (Object.keys(fixDed).length) {
      const w = premium.worker, pick = (k, v) => (fixDed[k] === undefined ? v : fixed(fixDed[k]));
      ['np', 'hi', 'ltc', 'ei'].forEach((k) => { w[k] = pick(k, w[k]); });
      w.total = w.np + w.hi + w.ltc + w.ei;
      tax = pick('tax', tax); localTax = pick('ltax', localTax);
    }
    Object.keys(copayBy).forEach((k) => { copayBy[k] = round(copayBy[k] + ((ctx.bathSelf || {})[k] || 0)); });
    const copayAuto = sum(Object.values(copayBy));
    // 본인부담금 공제를 직접 고치면 수급자별 금액도 같은 비율로 맞춘다
    const copay = fixDed.copay === undefined ? copayAuto : fixed(fixDed.copay);
    if (copay !== copayAuto) Object.keys(copayBy).forEach((k) => { copayBy[k] = copayAuto ? round(copayBy[k] * copay / copayAuto) : 0; });
    const others = (copay || fixDed.copay !== undefined ? [Object.assign({ key: 'copay', label: '수급자 본인부담금', amount: copay }, fixDed.copay === undefined ? {} : { auto: copayAuto })] : [])
      .concat((e.deduct || []).filter((d) => num(d.amount)).map((d) => ({ key: 'other', label: d.name || '기타 공제', amount: num(d.amount) })));
    const deductions = [
      { key: 'np', label: '국민연금', amount: premium.worker.np },
      { key: 'hi', label: '건강보험', amount: premium.worker.hi },
      { key: 'ltc', label: '장기요양보험', amount: premium.worker.ltc },
      { key: 'ei', label: '고용보험', amount: premium.worker.ei },
      { key: 'tax', label: '소득세', amount: tax },
      { key: 'ltax', label: '지방소득세', amount: localTax },
    ].map((d) => (fixDed[d.key] === undefined ? d : Object.assign(d, { auto: autoDed[d.key] }))).concat(others);
    const deducted = sum(deductions, (d) => d.amount);
    const severance = severanceOn ? round(gross / 12) : 0;

    // 6) 점검
    const warnings = [];
    // group: 여러 명에게 같은 일이 있을 때 한 줄로 묶어 보여 줄 문장
    const warn = (level, text, group) => warnings.push({ level, text, group: group || text, staffId: staff.id });
    const worked = gross > 0;
    if (byMonth && worked && ordinary && ordinary < r.minWage - 0.005) {
      warn('error', `월급이 한 시간에 ${fmt(Math.floor(ordinary))}원으로 최저임금 ${fmt(r.minWage)}원보다 적습니다.`, `월급이 최저임금 ${fmt(r.minWage)}원보다 적습니다.`);
    }
    parts.filter((p) => worked && p.hours > 0 && p.amount > 0).forEach((p) => {
      const juhyu = p.contract.juhyuIncluded && weekly >= 15;
      const floor = old ? r.minWage * (juhyu ? 1.2 : 1) : (p.split.need.wage + (juhyu ? p.split.need.juhyu : 0)) / p.hours;
      if (p.amount / p.hours >= floor - 0.005) return;
      warn('error', `${p === basic ? '' : p.label + ' '}기본급이 한 시간에 ${fmt(Math.floor(p.amount / p.hours))}원이라 최저임금 ${fmt(r.minWage)}원${juhyu ? `에 주휴수당을 더한 ${fmt(Math.ceil(floor))}원` : ''}보다 적습니다.`, `기본급이 최저임금${juhyu ? '과 주휴수당을 더한 금액' : ''}보다 적습니다.`);
    });
    let noPay = false; // 일했는데 금액이 정해지지 않은 시간이 있다
    ownParts.filter((p) => p.hours > 0 && !p.amount).forEach((p) => { noPay = true; warn('error', `${p.label} 계약에 금액이 없습니다.`); });
    if (!byMonth && basic.hours > 0 && !hourly) {
      noPay = true;
      const names = Object.values(without).map(contractLabel).concat(officeHours ? '방문 외 근무' : []);
      warn('error', ownParts.length ? `${names.join(', ')}에 맞는 급여계약이 없어 그 시간의 급여가 빠졌습니다.` : '일한 시간이 있는데 급여계약에 금액이 없어 급여가 빠졌습니다.');
    }
    // 기간이 끝난 계약도 급여가 빠지지 않게 이어 쓰고, 새로 계약하라고 알린다
    const used = ownParts.map((p) => p.contract).concat(terms.base && (byMonth || basic.hours || perVisit.length) ? terms.base : []);
    const ended = old || !worked ? [] : used.filter((c) => isEnded(c, ym));
    if (ended.length) {
      const last = ended.map((c) => c.to).sort().pop();
      warn('info', `급여계약 기간이 ${Number(last.slice(0, 4))}년 ${Number(last.slice(5))}월에 끝났습니다. 같은 조건으로 계산했으니 급여계약에서 새 기간을 정하세요.`, '급여계약 기간이 끝났습니다. 같은 조건으로 계산했으니 급여계약에서 새 기간을 정하세요.');
    }
    if (!old && !byMonth && hourly && mixedBath && mixedBath < regular) warn('info', '방문목욕 계약이 없어 기본 계약 시급으로 계산했습니다. 목욕 금액이 다르면 급여계약에서 목욕 템플릿을 고르세요.');
    // 급여계약과 다르게 공제한 가족요양 본인부담금
    if (ctx.kinPay && fixDed.copay === undefined) {
      const nm = (l) => l.map((id) => (ctx.names || {})[id] || '').filter(Boolean).join(', '), day = `${Number(ctx.kinPay.to.slice(5, 7))}월 ${Number(ctx.kinPay.to.slice(8, 10))}일`, cut = kinSay.cut.filter((id) => copayBy[id] > 0);
      if (cut.length) warn('info', `${nm(cut)} 님 본인부담금 입금이 통장(${day}까지)에 없어 급여에서 공제했습니다. 계약은 미공제이니 직원의 서면 동의를 받아 두세요.`, `본인부담금 입금이 통장(${day}까지)에 없어 급여에서 공제했습니다. 계약은 미공제이니 직원의 서면 동의를 받아 두세요.`);
      if (kinSay.drop.length) warn('info', `${nm(kinSay.drop)} 님 본인부담금이 입금되어 급여 공제를 뺐습니다.`, '본인부담금이 입금되어 급여 공제를 뺐습니다.');
      if (kinSay.wait.length) warn('error', `${nm(kinSay.wait)} 님 입금이 아직 저장되지 않아 본인부담금을 급여계약대로 계산했습니다. 입금 맞추기에서 확인하고 저장하세요.`, '입금이 아직 저장되지 않아 본인부담금을 급여계약대로 계산했습니다. 입금 맞추기에서 확인하고 저장하세요.');
    }
    if (deducted > gross && deducted > 0) warn('error', `공제할 금액이 급여보다 ${fmt(deducted - gross)}원 많습니다.`);
    if (num(e.annual) && lines.some((l) => l.key === 'annual-in')) warn('info', '급여계약에 연차수당이 들어 있는데 근무·수당에도 연차를 넣었습니다. 두 번 주는지 확인하세요.');
    if (!old && five && !holidays && holidayHours > 0) {
      warn('info', `주 15시간 미만이라 휴일 방문 ${fmt(holidayHours)}시간에 휴일수당을 넣지 않았습니다. 근로계약으로 주기로 했다면 이달 수당에 넣으세요.`, '주 15시간 미만이라 휴일 방문에 휴일수당을 넣지 않았습니다. 근로계약으로 주기로 했다면 이달 수당에 넣으세요.');
    }
    const filings = old ? [] : filingsFor(staff, ym, insured, ctx.prevHours ? ctx.prevHours[staff.id] : undefined, months).filter((f) => ctx.known !== false && !(ctx.partial && f.why === 'hours'));
    const filed = ctx.filed || {}, before = ctx.filedBefore || {};
    filings.forEach((f) => {
      f.key = `${staff.id}:${f.why}:${f.type}`;
      // 입사, 퇴사, 근무시간 변동은 달마다 새로 생기는 일이고, 나머지는 한 번 처리하면 다시 묻지 않는다
      f.done = filed[f.key] || (['hire', 'quit', 'hours'].includes(f.why) ? '' : before[f.key] || '');
      if (!f.done) warnings.push({ level: 'info', tag: f.type === 'check' ? '' : '신고', text: f.text, group: f.group, staffId: staff.id, filing: f.key });
    });
    // 주 15시간 계약(3시간 × 5일)도 방문이 20회면 실제 시간으로는 15시간에 못 미친다
    if (worked && staff.payType !== 'monthly' && !num(staff.weekly) && weekly >= 13 && weekly < 15) {
      warn('info', `실제 근무시간이 주 ${fmt(Math.round(weekly * 10) / 10)}시간이라 ${plainName(parts)}퇴직 적립을 넣지 않았습니다. 근로계약이 주 15시간 이상이면 직원 정보에 주 소정근로시간을 넣으세요.`, '실제 근무시간이 주 15시간보다 조금 모자라 주 15시간 미만으로 계산했습니다. 근로계약이 주 15시간 이상이면 직원 정보에 주 소정근로시간을 넣으세요.');
    }
    if (weekly > 52) warn('error', `주 ${fmt(weekly)}시간으로 주 52시간을 넘습니다.`);

    // 서비스마다 어떤 계약으로 얼마를 계산했는지
    const unitOf = (c) => num(c.payType === 'visit' ? c.perVisit : c.hourly);
    const services = old ? [] : ownParts.map((p) => ({ label: p.label, by: p.contract.payType, count: p.count, hours: p.hours, unit: unitOf(p.contract), amount: round(p.amount) }))
      .concat(['bath', 'nurse'].map((k) => { const list = perVisit.filter((p) => p.service === k), n = sum(list, (p) => p.count); return { label: LTC.SERVICES[k].label, by: 'visit', count: n, hours: 0, unit: n ? list[0].pay : 0, amount: sum(list, (p) => p.count * p.pay) }; }))
      .concat(!byMonth && basic.hours ? { label: ownParts.length || perVisit.length ? '그 밖의 근무' : '모든 근무', by: 'hourly', count: 0, hours: basic.hours, unit: hourly, amount: round(basic.amount) } : [])
      .concat(byMonth ? { label: '월급', by: 'monthly', count: 0, hours: 0, unit: num(staff.monthly), amount: round(num(staff.monthly) * ratio) } : [])
      .filter((x) => x.amount);

    return {
      staff, terms, ym, ratio, lines, gross, noPay, fixes: lines.filter((l) => l.auto !== undefined).length + Object.keys(fixDed).length, services, without: !byMonth && !hourly ? Object.values(without) : [], copay, copayBy, plainJuhyu, nontax: nontaxSum, taxable, deductions, deducted,
      net: gross - deducted, worker: premium.worker, employer: premium.employer, tax, localTax, insured: Object.assign(insured, { prev: ctx.prevHours ? ctx.prevHours[staff.id] : undefined }), filings, moved,
      others: sum(others, (d) => d.amount), severance, laborCost: gross + premium.employer.total + severance,
      specialHours: { ot: num(e.ot), night: num(e.night) + sum([basic].concat(ownParts), p => p.night), holiday: num(e.hol) + num(e.hol8) + sum([basic].concat(ownParts), p => p.sunday + p.holiday) },
      hours: regular, workedHours, weekly, ordinary, juhyuHours, serviceHours, officeHours, longevity, grants: sum(lines, (l) => l.grant || 0), warnings,
    };
  }
  const plainName = (parts) => (parts.some((p) => p.hours && !p.contract.juhyuIncluded) ? '주휴수당과 ' : '');

  /* 한 달 동안 직원마다 일한 시간. 지난달과 견주어 60시간이 바뀌었는지 볼 때 쓴다. 입력한 실적이 없는 달이면 null */
  function hoursByStaff(data, ym) {
    if (!data.months[ym]) return null;
    const ctx = contextOf(data, ym), { visits, stays, work } = ctx.month;
    if (!visits.length && !stays.length && !Object.keys(work).some((id) => Object.keys(work[id] || {}).length)) return null;
    const out = {}, spent = {};
    visits.forEach((v) => [v.staffId, v.service === 'bath' ? v.staffId2 : ''].filter(Boolean).forEach((id) => { spent[id] = (spent[id] || 0) + hoursOfVisit(v); }));
    ctx.staff.filter((s) => employedRatio(s, ym) > 0).forEach((s) => {
      const e = work[s.id] || {};
      out[s.id] = standardHours(termsAt(s, ym).base || {}, (spent[s.id] || 0) + num(e.hours) + num(e.ot) + num(e.hol) + num(e.hol8), employedRatio(s, ym), ctx.rules >= 4);
    });
    return out;
  }

  /* ---------- 수급자 매출 ---------- */

  function stayRevenue(s, client, r) {
    const grade = client ? client.grade : '3';
    const price = (r[s.service] && r[s.service][s.code] && r[s.service][s.code][grade]) || 0;
    const days = num(s.days);
    let add = 0, absent = 0;
    if (s.service === 'day') {
      add = round10(price * r.add.dayHoliday / 100) * num(s.hol) + round10(price * r.add.dayEvening / 100) * num(s.evening);
      absent = floor10(Math.min(price, r.day[8][grade]) * 0.5) * Math.min(num(s.absent), 5);
    } else if (LTC.SERVICES[s.service].facility) {
      absent = floor10(price * 0.5) * Math.min(num(s.absent), 15);
    }
    const benefit = price * days + add + absent;
    return { price, days, add, absent, benefit, total: benefit };
  }

  const billType = (service) => (service === 'family' ? 'care' : service);

  /* 급여비용 가산 (장기요양급여 제공기준 및 급여비용 산정방법 등에 관한 고시 제53조~제62조)
     가산금액 = 해당 월 가산 기준금액 × (가산점수의 합 ÷ 수급자 수) × 서비스유형점수, 10원 미만 반올림(제52조, 제56조)
     기준금액은 재가 85%, 시설 80%. 서비스유형점수는 가정방문 1.8, 주·야간보호 1.5, 단기보호 2, 시설 1 */
  const ADD_TYPES = {
    care: { visit: true, pct: 85, score: 1.8 }, bath: { visit: true, pct: 85, score: 1.8 }, nurse: { visit: true, pct: 85, score: 1.8 },
    day: { pct: 85, score: 1.5 }, short: { pct: 85, score: 2, night: true }, home: { pct: 80, score: 1, night: true, big: true }, group: { pct: 80, score: 1, night: true },
  };
  // 인력추가배치 가산점수 인정범위(제56조 제2항)
  const ADD_RANGE = {
    big: [[90, 7.8], [70, 6.6], [50, 5.2], [30, 4.0], [10, 2.6], [0, 1.4]],
    small: [[120, 14.8], [90, 13.6], [80, 11.2], [70, 10.0], [50, 8.8], [30, 6.4], [10, 4.0], [5, 2.6], [0, 1.4]],
  };
  // 한 급여유형의 가산점수. o: 설정에 넣은 값, n: 그 급여의 수급자 수, total: 가정방문급여 수급자 수
  function addPoints(type, o, n, total) {
    const t = ADD_TYPES[type], x = o || {};
    if (!t || !n) return { points: 0, parts: [] };
    const parts = [];
    if (t.visit) {
      // 방문요양 사회복지사 등 배치 가산(제57조, 제58조): 수급자 15명 이상, 인정 인원은 30명 단위로 1명씩
      if (total < 15) return { points: 0, parts, note: '가정방문급여 수급자가 15명보다 적습니다.' };
      let room = n < 30 ? 1 : Math.floor(n / 30) + 1, people = 0, p = 0;
      [['sw1', 1.8], ['sw2', 1.2], ['lead', 1]].forEach(([k, each]) => { const c = Math.min(room, Math.max(0, Math.floor(num(x[k])))); room -= c; people += c; p += c * each; });
      if (people >= 2) p += 0.2;
      const rate = x.rate === undefined || x.rate === '' ? 100 : num(x.rate);
      if (p) parts.push({ label: '방문요양 사회복지사 등 배치', points: Math.round(p * rate) / 100 });
    } else {
      const limit = (ADD_RANGE[t.big ? 'big' : 'small'].find(([from]) => n >= from) || [0, 0])[1];
      if (num(x.extra)) parts.push({ label: '인력추가배치', points: Math.min(limit, Math.max(0, num(x.extra))) });
      if (num(x.rn)) parts.push({ label: '간호사배치', points: Math.max(0, num(x.rn)) });
      if (t.night && num(x.night)) parts.push({ label: '야간직원배치', points: Math.max(0, num(x.night)) });
      if (num(x.program)) parts.push({ label: '맞춤형서비스제공', points: Math.max(0, num(x.program)) });
    }
    return { points: Math.round(sum(parts, (q) => q.points) * 100) / 100, parts };
  }
  // 청구명세서에서 읽어 둔 그달 가산금: { care: { amount, base, total, count, points, clients }, ... }
  function addPaidOf(month) {
    const out = {};
    Object.keys((month && month.addPaid) || {}).forEach((kind) => {
      const slot = month.addPaid[kind], g = out[kind] = { amount: 0, base: 0, total: 0, count: 0, points: num(slot.points), clients: num(slot.clients), at: slot.at || '', file: slot.file || '' };
      Object.keys(slot.items || {}).forEach((k) => { const it = slot.items[k]; g.amount += num(it[0]); g.base += num(it[1]); g.total += num(it[2]); g.count += 1; });
    });
    return out;
  }
  function staffingAdds(org, visits, stays, billOf) {
    const by = {}, all = new Set();
    const put = (type, clientId, benefit) => {
      const b = billOf[clientId], keep = b && b.home && !LTC.SERVICES[type].facility ? (b.home - b.over) / b.home : 1; // 월 한도액 안의 비용만
      const group = type === 'bath' ? 'care' : type; // 사회복지사 등 배치 가산은 방문요양과 방문목욕을 합쳐 계산한다
      const x = by[group] = by[group] || { type: group, clients: new Set(), benefit: 0, parts: {} };
      x.clients.add(clientId); x.benefit += benefit * keep; x.parts[type] = (x.parts[type] || 0) + benefit * keep;
    };
    visits.forEach((x) => { put(billType(x.v.service), x.v.clientId, x.rev.benefit); all.add(x.v.clientId); });
    stays.forEach((x) => put(x.s.service, x.s.clientId, x.rev.benefit));
    return Object.keys(ADD_TYPES).filter((k) => by[k]).map((k) => {
      const t = ADD_TYPES[k], n = by[k].clients.size, base = Math.floor(by[k].benefit * t.pct / 100);
      const got = addPoints(k, (org.adds || {})[k], n, all.size);
      const amount = n ? Math.round(base * got.points / n * t.score / 10) * 10 : 0;
      // 서비스별 표에는 급여비용 비율대로 나눠 싣는다
      const kinds = Object.keys(by[k].parts), split = {};
      kinds.forEach((kind, i) => { split[kind] = i < kinds.length - 1 ? Math.round(amount * by[k].parts[kind] / (by[k].benefit || 1)) : amount - sum(Object.keys(split), (q) => split[q]); });
      return Object.assign({ type: k, split, label: kinds.length > 1 ? kinds.map((q) => LTC.SERVICES[q].label).join('·') : LTC.SERVICES[kinds[0]].label, visit: !!t.visit, night: !!t.night, clients: n, base, score: t.score, amount }, got);
    });
  }
  function clientBill(client, visitRows, stayRows, r, byType) {
    const visitSum = sum(visitRows, (x) => x.rev.benefit);
    const homeStay = stayRows.filter((x) => !LTC.SERVICES[x.s.service].facility);
    const facStay = stayRows.filter((x) => LTC.SERVICES[x.s.service].facility);
    const home = visitSum + sum(homeStay, (x) => x.rev.benefit);
    const fac = sum(facStay, (x) => x.rev.benefit);
    const longDays = sum(homeStay.filter((x) => x.s.service === 'day' && Number(x.s.code) >= 8), (x) => num(x.s.days));
    const family = visitRows.some((x) => x.v.service === 'family');
    const known = !!r.limit[client.grade];
    let limit = r.limit[client.grade] || 0;
    let bonus = 0;
    if (longDays >= 15 && !family && client.grade !== '6') bonus = client.grade === '1' || client.grade === '2' ? 10 : 20;
    limit = Math.floor(limit * (100 + bonus) / 100);
    const over = known ? Math.max(0, home - limit) : 0; // 등급을 모르면 한도를 따지지 않는다
    const c = LTC.COPAY[client.copay] || LTC.COPAY.general;
    let homeCopay = floor10((home - over) * c.home / 100);
    // 방문요양, 방문목욕 등은 따로 청구하고 청구명세서마다 10원 미만을 버린다(청구 및 심사·지급업무 처리기준 제10조, 제14조).
    // 그래서 본인부담금도 급여 종류마다 계산해 더한다. 가족요양은 방문요양에 든다
    const selfBy = {};
    if (byType && home) {
      const sums = {};
      visitRows.forEach((x) => { const k = billType(x.v.service); sums[k] = (sums[k] || 0) + x.rev.benefit; });
      homeStay.forEach((x) => { sums[x.s.service] = (sums[x.s.service] || 0) + x.rev.benefit; });
      homeCopay = 0;
      Object.keys(sums).forEach((k) => {
        const part = floor10(sums[k] * (home - over) / home * c.home / 100);
        homeCopay += part;
        selfBy[k] = { total: sums[k], self: part + over * sums[k] / home };
      });
    }
    const copay = homeCopay + floor10(fac * c.facility / 100);
    const total = home + fac;
    return { client, home, facility: fac, total, limit, bonus, over, copay, selfBy, homeSelf: homeCopay + over, selfPay: copay + over, nhis: total - copay - over };
  }

  /* ---------- 한 달 전체 ---------- */

  const emptyMonth = () => ({ work: {}, visits: [], stays: [], expenses: [], income: [], filed: {}, closed: null });

  /* 수급자의 등급·본인부담 구분은 수시로 바뀐다. 바뀐 이력(history: {at 적용일, field, from, to})에서 그날 적용되던 값을 찾는다 */
  function clientValueAt(c, field, day) {
    const h = (c.history || []).filter((x) => x.field === field && x.at).sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
    if (!h.length) return c[field];
    const past = h.filter((x) => x.at <= day);
    return past.length ? past[past.length - 1].to : h[0].from || h[0].to;
  }
  /* 그달 말일에 적용되던 등급·본인부담 구분으로 본 수급자 */
  function clientAsOf(c, ym) {
    if (!(c.history || []).length) return c;
    const day = ym + '-31', grade = clientValueAt(c, 'grade', day), copay = clientValueAt(c, 'copay', day);
    return grade === c.grade && copay === c.copay ? c : Object.assign({}, c, { grade, copay });
  }

  /* 2027년 1월 급여부터: 가족요양 본인부담금을 급여에서 공제할지 통장 입금으로 정한다(급여계약은 그대로 두고 그달 급여에만).
     그 급여 월의 다음 달 뒤로 들어온 통장 입금이 올라와 있어야 정한다. 급여 공제로 적은 입금은 받은 돈으로 세지 않는다
     → null(계약대로) 또는 { to: 통장을 확인한 마지막 날, by: {수급자: 'paid' 입금 있음 · 'none' 입금 없음 · 'wait' 올렸지만 아직 저장하지 않은 입금 있음} } */
  const KIN_FROM = '2027-01';
  function kinCopay(data, ym) {
    if (ym < KIN_FROM) return null; const months = data.months || {}, ids = new Set(((months[ym] || {}).visits || []).filter((v) => v.service === 'family').map((v) => v.clientId)); if (!ids.size) return null;
    const i = monthIndex(ym) + 1, next = `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`, deps = (data.deposits || []).concat(...Object.values(months).map((m) => (m.copay || {}).pending || []));
    let to = ''; const see = (d) => { if (d && d > to) to = d; }; deps.forEach((d) => see(d.date)); Object.values(months).forEach((m) => ((m.copay || {}).pays || []).forEach((p) => { if (p.src === 'bank') see(p.date); }));
    if (to < `${next}-01`) return null;
    const by = {}, pays = ((months[ym] || {}).copay || {}).pays || []; ids.forEach((id) => {
      const got = sum(pays.filter((p) => p.clientId === id && p.how !== '급여 공제'), (p) => num(p.amount));
      by[id] = got > 0 ? 'paid' : deps.some((d) => !d.out && (d.clientId === id || (d.also || []).includes(id)) && String(d.date) >= `${ym}-01` && String(d.date) <= `${next}-31`) ? 'wait' : 'none'; });
    return { to, by };
  }

  function contextOf(data, ym) {
    const month = Object.assign(emptyMonth(), data.months[ym]);
    const snap = month.closed && month.snapshot;
    return {
      ym, month,
      staff: snap ? snap.staff : data.staff.map((s) => asOf(s, ym)),
      clients: snap ? snap.clients : data.clients.map((c) => clientAsOf(c, ym)),
      org: snap ? snap.org : data.org,
      rates: snap ? snap.rates : LTC.ratesFor(ym, data.rateOverrides),
      rules: snap ? snap.rules || 1 : RULES,
      kinPay: snap ? snap.kinPay || null : kinCopay(data, ym),
      filed: month.filed || {},
    };
  }

  function computeMonth(data, ym) {
    const ctx = contextOf(data, ym);
    const { month, rates: r } = ctx;
    const before = monthIndex(ym) - 1;
    ctx.prevHours = hoursByStaff(data, monthAt(before));
    ctx.names = {};
    ctx.clients.forEach((c) => { ctx.names[c.id] = c.name; });
    const nowHours = hoursByStaff(data, ym);
    ctx.known = !!nowHours;
    // 일한 직원이 다른 달의 절반도 안 되면 실적을 다 넣지 않은 달로 보고, 60시간이 바뀌었다는 알림을 미룬다
    const busy = (hours) => Object.values(hours || {}).filter((h) => h > 0).length;
    const few = (a, b) => busy(b) >= 5 && busy(a) * 2 < busy(b);
    ctx.partial = !ctx.prevHours || !nowHours ? '' : few(nowHours, ctx.prevHours) ? 'now' : few(ctx.prevHours, nowHours) ? 'prev' : '';
    ctx.filedBefore = Object.assign({}, ...Object.keys(data.months).filter((k) => k < ym).sort().map((k) => data.months[k].filed || {}));
    const staffById = {}, clientById = {};
    ctx.staff.forEach((s) => { staffById[s.id] = s; });
    ctx.clients.forEach((c) => { clientById[c.id] = c; });

    const visits = month.visits.map((v) => ({ v, rev: visitRevenue(v, clientById[v.clientId], staffById, r) }));
    const stays = month.stays.map((s) => ({ s, rev: stayRevenue(s, clientById[s.clientId], r) }));

    const bills = ctx.clients.map((c) => clientBill(c,
      visits.filter((x) => x.v.clientId === c.id), stays.filter((x) => x.s.clientId === c.id), r, ctx.rules >= 3)).filter((b) => b.total > 0);
    // 방문마다 수급자가 낼 본인부담금. 급여에서 공제하는 계약에 쓴다
    const billOf = {};
    bills.forEach((b) => { billOf[b.client.id] = b; });
    visits.forEach((x) => {
      const b = billOf[x.v.clientId], t = b && b.selfBy[billType(x.v.service)];
      x.self = t ? (t.total ? t.self * x.rev.benefit / t.total : 0) : b && b.home ? b.homeSelf * x.rev.benefit / b.home : 0;
    });
    // 가족요양 본인부담금을 급여에서 빼는 직원은 그 수급자의 방문목욕 본인부담금도 함께 뺀다. 가족이 여럿이면 나눈다
    if (ctx.rules >= 3) {
      const kin = {}, bath = {};
      visits.forEach((x) => {
        if (x.v.service === 'family') (kin[x.v.clientId] = kin[x.v.clientId] || new Set()).add(x.v.staffId);
        if (x.v.service === 'bath') bath[x.v.clientId] = (bath[x.v.clientId] || 0) + x.self;
      });
      ctx.bathSelf = {};
      Object.keys(bath).forEach((k) => { if (kin[k]) ctx.bathSelf[k] = bath[k] / kin[k].size; });
    }

    const pays = ctx.staff
      .filter((s) => employedRatio(s, ym) > 0)
      .map((s) => payroll(s, month.work[s.id], visits.filter((x) => x.v.staffId === s.id || (x.v.service === 'bath' && x.v.staffId2 === s.id)), ctx));
    bills.forEach((b) => { b.fromPay = sum(pays, (p) => p.copayBy[b.client.id] || 0); });

    // 유형별 매출과 인건비
    const services = {};
    const svc = (id) => (services[id] = services[id] || { id, revenue: 0, added: 0, labor: 0, careLabor: 0, hours: 0, count: 0 });
    visits.forEach(({ v, rev }) => { const s = svc(v.service); s.revenue += rev.total; s.added += rev.severe + rev.nurse; s.count += rev.count; });
    // 급여비용 가산은 넣은 설정이 있을 때만 매출에 더한다
    const adds = ctx.rules >= 3 ? staffingAdds(ctx.org, visits, stays, billOf) : [];
    // 청구명세서를 올린 급여는 계산한 금액 대신 명세서의 가산금액을 쓴다
    const paid = addPaidOf(month);
    adds.forEach((a) => {
      a.calc = a.amount; a.calcSplit = Object.assign({}, a.split); a.paid = {};
      Object.keys(a.split).forEach((kind) => { if (paid[kind] && paid[kind].count) { a.paid[kind] = paid[kind]; a.split[kind] = paid[kind].amount; } });
      a.amount = sum(Object.keys(a.split), (kind) => a.split[kind]);
    });
    const addTotal = sum(adds, (a) => a.amount);
    if (addTotal) adds.forEach((a) => Object.keys(a.split).forEach((kind) => { if (a.split[kind]) { const s = svc(kind); s.revenue += a.split[kind]; s.added += a.split[kind]; } }));
    stays.forEach(({ s: st, rev }) => { const s = svc(st.service); s.revenue += rev.total; s.count += rev.days; });

    const byStaff = {};
    visits.forEach(({ rev }) => rev.workers.forEach((id) => { byStaff[id] = (byStaff[id] || 0) + rev.total / rev.workers.length; }));

    let commonLabor = 0;
    pays.forEach((p) => {
      const job = LTC.JOBS.find((j) => j.id === p.staff.job) || LTC.JOBS[0];
      const unit = p.staff.unit || 'care';
      const longevity = p.longevity ? p.longevity.amount : 0;
      const manualGrant = sum(p.lines.filter((l) => l.key === 'allow'), (l) => l.grant || 0);
      const visitH = sum(Object.values(p.serviceHours));
      p.revenue = (byStaff[p.staff.id] || 0) + (visitH ? longevity + manualGrant : 0);
      const weights = Object.assign({}, p.serviceHours);
      // 월급제 직원이 방문도 하면 나머지 시간은 담당 유형에 배분
      const rest = p.staff.payType === 'monthly' ? Math.max(0, p.hours - visitH) : p.officeHours;
      if (rest > 0 || !visitH) weights[unit] = (weights[unit] || 0) + (rest || 1);
      const all = sum(Object.values(weights)) || 1;
      if (!job.careWorker && !visitH) commonLabor += p.laborCost;
      Object.keys(weights).forEach((id) => {
        const share = weights[id] / all;
        const direct = job.careWorker || visitH > 0;
        if (direct) {
          const s = svc(id);
          s.labor += p.laborCost * share;
          if (job.careWorker) s.careLabor += p.laborCost * share;
          s.hours += visitH || rest ? weights[id] : p.hours;
          s.revenue += (longevity + manualGrant) * share;
        }
      });
    });

    const ratios = ['care', 'bath', 'nurse', 'day', 'short', 'home', 'group'].map((id) => {
      const parts = id === 'care' ? ['care', 'family'] : [id];
      const revenue = sum(parts, (k) => (services[k] ? services[k].revenue : 0));
      const labor = sum(parts, (k) => (services[k] ? services[k].careLabor : 0));
      return { id, label: LTC.SERVICES[id].label, revenue, labor, pct: revenue ? Math.round(labor / revenue * 1000) / 10 : null, target: r.laborRatio[id] };
    }).filter((x) => x.revenue > 0);

    const benefit = sum(visits, (x) => x.rev.benefit) + sum(stays, (x) => x.rev.benefit);
    const grants = sum(visits, (x) => x.rev.severe + x.rev.nurse)
      + sum(pays, (p) => sum(p.lines.filter((l) => l.key !== 'severe'), (l) => l.grant || 0)) + addTotal;
    const other = sum(month.income, (x) => num(x.amount));
    const revenue = benefit + grants + other;
    const wage = sum(pays, (p) => p.gross);
    const employer = sum(pays, (p) => p.employer.total);
    const severance = sum(pays, (p) => p.severance);
    const expenses = sum(month.expenses, (x) => num(x.amount));
    const labor = wage + employer + severance;
    const profit = revenue - labor - expenses;

    const warnings = [];
    pays.forEach((p) => p.warnings.forEach((w) => warnings.push(Object.assign({ who: p.staff.name }, w))));
    bills.filter((b) => b.over > 0).forEach((b) => warnings.push({
      level: 'error', who: b.client.name, clientId: b.client.id,
      text: `재가급여가 월 한도액을 ${fmt(b.over)}원 넘었습니다. 넘은 금액은 전액 본인부담입니다.`,
      group: '재가급여가 월 한도액을 넘었습니다. 넘은 금액은 전액 본인부담입니다.',
    }));
    const missing = (text, test) => {
      const n = bills.filter((b) => test(b.client)).length;
      if (n) warnings.push({ level: 'error', text: `수급자 ${n}명의 ${text}` });
    };
    missing('등급이 비어 있어 월 한도액을 확인하지 못했습니다.', (c) => !r.limit[c.grade]);
    missing('본인부담 구분이 비어 있어 일반(15%)으로 계산했습니다.', (c) => !LTC.COPAY[c.copay]);
    month.visits.forEach((v) => {
      const name = clientById[v.clientId] ? clientById[v.clientId].name : '수급자';
      if (num(v.sunday) + num(v.holiday) + num(v.night) > num(v.count)) warnings.push({ level: 'error', who: name, text: '가산 횟수의 합이 방문 횟수보다 많습니다.' });
      if (v.service === 'family' && v.code === '60' && num(v.count) > 20 && !isClaimed(v)) warnings.push({ level: 'error', who: name, text: '가족요양 60분은 월 20일까지만 산정됩니다.' });
      if (v.service === 'bath' && !v.staffId2) warnings.push({ level: 'info', who: name, text: '방문목욕은 2인 이상 제공이 원칙입니다. 두 번째 요양보호사를 선택하세요.' });
      if (num(v.count) && !staffById[v.staffId]) warnings.push({ level: 'error', who: name, text: '방문 실적에 담당 직원이 없습니다. 이 줄은 급여에 반영되지 않습니다.' });
    });

    return {
      ctx, ym, month, rates: r, pays, noPay: pays.filter((p) => p.noPay).length, bills, visits, stays, services, ratios, commonLabor, warnings,
      adds,
      revenueParts: {
        staffing: addTotal,
        severe: sum(visits, (x) => x.rev.severe), nurseAdd: sum(visits, (x) => x.rev.nurse),
        longevity: sum(pays, (p) => sum(p.lines.filter((l) => l.key === 'longevity'), (l) => l.grant || 0)),
        support: sum(pays, (p) => sum(p.lines.filter((l) => l.key !== 'severe' && l.key !== 'longevity'), (l) => l.grant || 0)),
      },
      revenue: { benefit, grants, other, total: revenue, nhis: sum(bills, (b) => b.nhis), selfPay: sum(bills, (b) => b.selfPay) },
      cost: { wage, employer, severance, labor, expenses, total: labor + expenses },
      net: sum(pays, (p) => p.net), profit, margin: revenue ? profit / revenue : null,
      // 월급제 직원만 있고 이달에 아무것도 넣지 않았다면 수익률을 말할 자료가 없는 것으로 본다
      hasData: !!month.closed || visits.length > 0 || stays.length > 0 || other > 0 || expenses > 0
        || Object.values(month.work).some((w) => w && Object.keys(w).length > 0),
    };
  }

  /* ---------- 시급 시뮬레이션: 방문 1회 ---------- */

  function simulateVisit(o) {
    const r = o.rates;
    const c = codeOf(o.service, o.code);
    const base = visitPrice(o.service, o.code, r);
    const pct = o.dayType === 'sunday' ? r.add.sunday : o.dayType === 'holiday' ? r.add.holiday : o.dayType === 'night' ? r.add.night : 0;
    const severe = o.heavy && o.service === 'care' ? LTC.severeOf(r).care(Number(o.code)) : 0;
    const addable = o.service === 'care' ? floor10(base * pct / 100) : 0;
    const price = base + addable + severe;
    const ins = insuranceOf({ ins: o.ins });
    const load = 1 + employerRate(ins, r) + (o.severance ? 1 / 12 : 0);
    const juhyu = o.juhyu === 'extra' ? 1.2 : 1;
    const ordinary = o.juhyu === 'included' ? num(o.hourly) / 1.2 : num(o.hourly);
    // 주 15시간 미만(주휴 없음)이면 휴일 규정이 적용되지 않는다. 공휴일에 일한 시급제는 유급휴일분 100%를 더 받는다
    const full = o.juhyu !== 'none';
    const premium = o.five === false || o.service === 'family' ? 0 : { night: 0.5, sunday: full ? 0.5 : 0, holiday: full ? (o.holidayPay === false ? 0.5 : 1.5) : 0 }[o.dayType] || 0;
    const wageAt = (w) => c.hours * (w * juhyu + (o.juhyu === 'included' ? w / 1.2 : w) * premium);
    const wage = wageAt(num(o.hourly)) + severe;
    const insuranceCost = wage * employerRate(ins, r);
    const severance = o.severance ? wage / 12 : 0;
    const overhead = price * num(o.overhead) / 100;
    const profit = price - wage - insuranceCost - severance - overhead;
    const room = price * (1 - (num(o.overhead) + num(o.target)) / 100) / load - severe;
    const maxHourly = Math.max(0, Math.floor(room / wageAt(1) / 10) * 10);
    return {
      code: o.code, label: c.label, hours: c.hours, price, addable, severe, wage, insurance: insuranceCost, severance, expenses: overhead, profit,
      margin: price ? profit / price : 0, maxHourly, ordinary, belowMin: ordinary < r.minWage - 0.005,
    };
  }

  const fmt = (n) => (Math.round(num(n) * 100) / 100).toLocaleString('ko-KR');

  Object.assign(LTC, {
    num, fmt, floor10, sum, WEEKS, lastDay, monthIndex, tableTax, incomeTax, insurance, insuranceOf, employerRate,
    employedRatio, serviceMonths, pastMonths, asOf, clientAsOf, clientValueAt, ageAt, monthlyPaidHours, visitPrice, visitRevenue, stayRevenue, payroll, clientBill, contextOf, emptyMonth,
    computeMonth, kinCopay, KIN_FROM, simulateVisit, isClaimed, RULES, ADD_TYPES, addPoints, addPaidOf, BANKS, bankCode, bankName, accountOf, PAY_ITEMS, ALLOW_ITEMS, DEDUCT_ITEMS, EXTRA_NAMES, OTHER_PAY, NONTAX_CAP, ANNUAL_RATE, annualOn, extraNameOf, allowanceKind, hourUnits, payNeed, splitPay, isFixed, eiParts, insuredAt, filingsFor, hoursByStaff, TERMS, TARGETS, contractKey, contractLabel, contractsOf, termsAt, contractFor, withContract, assignContract, contractFrom, sameTerms, isEnded, fiscalYear, defaultTemplates,
  });
})(typeof window !== 'undefined' ? window : globalThis);
