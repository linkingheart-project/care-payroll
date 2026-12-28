/* 직원 일괄 추가: 표의 열을 직원 항목에 맞추고, 한 줄을 직원 한 명으로 바꾼다.
   읽지 못한 값은 짐작하지 않고 비운 뒤 알려 준다. 주민등록번호에서는 태어난 달만 쓴다. */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  const { fmt } = LTC;

  const FIELDS = LTC.sheet.toFields([
    ['name', '이름', ['이름', '성명', '직원', '근로자', '요양보호사', '종사자'], ['직원명', '직원이름', '직원성명', '종사자명', '종사자성명', '근로자명', '근로자성명', '요양보호사명', '요양보호사성명']],
    ['job', '직종', ['직책', '직위', '직무', '자격', '담당업무'], ['직종']],
    ['unit', '담당 급여 유형', ['담당', '서비스', '급여종류', '급여유형', '서비스종류', '사업유형'], ['담당급여유형', '담당서비스']],
    ['template', '급여계약 템플릿', ['급여계약', '계약', '템플릿'], ['계약템플릿']],
    ['payType', '급여 형태', ['급여형태', '임금형태', '급여방식', '시급월급'], ['급여형태']],
    ['hourly', '시급', ['시급', '시간급', '시간당임금', '포함시급'], ['시급']],
    ['monthly', '월 기본급', ['월급', '기본급', '월급여', '월급액', '월임금'], ['월기본급']],
    ['pay', '급여액(시급·월급 자동 구분)', ['급여', '급여액', '임금', '임금액', '계약급여'], []],
    ['juhyuIncluded', '주휴 포함', ['주휴', '주휴수당', '주휴여부'], ['주휴포함']],
    ['weekly', '주 소정근로시간', ['주근로시간', '주근무시간', '소정근로시간', '주당근로시간', '주당근무시간'], ['주소정근로시간']],
    ['join', '입사일', ['입사', '채용일', '근무시작일', '계약시작일'], ['입사일']],
    ['leave', '퇴사일', ['퇴사', '퇴직', '근무종료일'], ['퇴사일', '퇴직일']],
    ['birth', '생년월일', ['생일', '생년월', '태어난달', '주민번호'], ['생년월일', '주민등록번호']],
    ['slipPhone','명세서 수신 휴대전화',['휴대폰','휴대전화','연락처','핸드폰','휴대폰번호','휴대전화번호','전화번호','명세서수신휴대전화'],['휴대전화','휴대폰','핸드폰']],
    ['longevityFrom', '근속 기산일', [], ['근속기산일']],
    ['bank', '은행', ['은행', '은행명', '입금은행', '급여은행', '금융기관', '은행코드'], ['은행명', '입금은행']],
    ['account', '입금계좌', ['계좌', '계좌번호', '급여계좌', '통장번호', '입금계좌'], ['계좌번호', '입금계좌']],
    ['address', '주소', ['주소', '자택주소', '집주소', '거주지', '거주지주소'], ['주소']],
    ['meal', '식대', ['식비'], ['식대']],
    ['car', '차량유지비', ['차량보조금', '유류비'], ['차량유지비', '자가운전보조금', '자가운전보조']],
    ['bathPay', '방문목욕 1회 수당', ['목욕수당', '목욕단가'], ['방문목욕1회수당', '방문목욕수당']],
    ['nursePay', '방문간호 1회 수당', ['간호수당', '간호단가'], ['방문간호1회수당', '방문간호수당']],
    ['family', '공제대상가족 수', ['가족수', '부양가족', '부양가족수'], ['공제대상가족']],
    ['children', '8~20세 자녀 수', ['자녀', '자녀수'], ['세자녀수']],
    ['ins', '4대보험(한 칸에 적힌 것)', ['사대보험', '보험', '보험가입', '4대보험가입', '가입보험'], ['4대보험', '4대보험가입여부']],
    ['np', '국민연금', ['연금'], ['국민연금']],
    ['hi', '건강보험', ['건강'], ['건강보험']],
    ['ei', '고용보험', ['고용'], ['고용보험']],
    ['wc', '산재보험', ['산재'], ['산재보험']],
    ['status', '재직 상태', ['상태', '현황', '재직', '재직여부'], ['재직상태', '근무상태']],
  ]);
  const labelOf = (id) => FIELDS.find((f) => f.id === id).label;

  // 내려받는 빈 양식의 열. 'pay'와 'ins'는 다른 열과 겹쳐서 뺀다
  const TEMPLATE = FIELDS.filter((f) => !['pay', 'longevityFrom', 'status', 'ins'].includes(f.id)).map((f) => f.id === 'birth' ? '생년월일(YYYYMMDD)' : f.label);

  // 제목 줄이 없으면 값의 생김새로 이름, 급여, 날짜만 맞춘다
  function mapByValue(rows) {
    const sample = rows.slice(0, 30);
    const mapping = (rows[0] || []).map(() => '');
    const most = (i, test) => {
      const filled = sample.map((r) => r[i]).filter((c) => c !== '');
      return filled.length > 0 && filled.filter(test).length / filled.length >= 0.7;
    };
    const free = (test) => mapping.findIndex((m, i) => !m && most(i, test));
    const set = (id, test) => { const i = free(test); if (i >= 0) mapping[i] = id; };
    const year = (c) => Number((parseDate(c, 'any') || '0').slice(0, 4));
    set('job', (c) => !!parseJob(c));
    set('unit', (c) => !!parseUnit(c));
    set('name', (c) => /^[가-힣]{2,5}$/.test(c));
    set('birth', (c) => isResidentNumber(c) || (year(c) >= 1930 && year(c) <= 2008));
    set('join', (c) => year(c) > 1990);
    set('pay', (c) => { const n = parseMoney(c); return n >= 5000 && n <= 10000000; });
    return mapping;
  }

  const detect = (rows) => LTC.sheet.detect(rows, FIELDS, 'name', mapByValue);

  /* ---------- 값 읽기: 읽지 못하면 null ---------- */

  const isResidentNumber = (s) => /^\d{6}\s*-?\s*[0-9*][\d*●xX]{6}$/.test(s) || /^\d{6}\s*-\s*[0-9*●xX]/.test(s);
  // 화면에 보여 줄 예시 값. 주민등록번호 뒷자리는 가린다
  const maskSample = (s) => (isResidentNumber(s) ? s.slice(0, 6) + '-*******' : s);

  const pad = (n) => String(n).padStart(2, '0');
  function realDate(y, m, d) {
    const t = new Date(Date.UTC(y, m - 1, d));
    return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
  }

  /* kind: 'birth'면 'YYYY-MM', 그 밖에는 'YYYY-MM-DD' */
  function parseDate(text, kind, nowYear) {
    const now = nowYear || new Date().getFullYear();
    const birth = kind === 'birth';
    const century = (yy) => (birth ? (2000 + yy > now - 14 ? 1900 : 2000) : (2000 + yy > now + 1 ? 1900 : 2000)) + yy;
    let s = String(text).trim();
    let y, m, d;
    let hit;
    if (kind !== 'day' && isResidentNumber(s)) {
      const digits = s.replace(/[^0-9*xX●]/g, '');
      const code = digits[6];
      const yy = Number(digits.slice(0, 2));
      y = /[1256]/.test(code) ? 1900 + yy : /[3478]/.test(code) ? 2000 + yy : century(yy);
      m = Number(digits.slice(2, 4)); d = Number(digits.slice(4, 6));
    } else if (/^\d{5}(\.\d+)?$/.test(s) && Number(s) > 7000 && Number(s) < 73000) {
      [y, m, d] = LTC.sheet.serialDate(Number(s)).split('-').map(Number);
    } else {
      s = s.replace(/^(\d{4}[-./]\d{1,2}[-./]\d{1,2})[ T]+(\(.\)|오전|오후|\d{1,2}:).*$/, '$1')
        .replace(/\([월화수목금토일]\)/, '').replace(/[년월./]/g, '-').replace(/일$/, '').replace(/\s+/g, '').replace(/-+$/, '');
      if ((hit = /^(\d{4})(\d{2})(\d{2})$/.exec(s)) || (hit = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s))) [y, m, d] = hit.slice(1).map(Number);
      else if (birth && ((hit = /^((?:19|20)\d{2})(0[1-9]|1[0-2])$/.exec(s)) || (hit = /^(\d{4})-(\d{1,2})$/.exec(s)))) { y = Number(hit[1]); m = Number(hit[2]); d = 1; }
      else if ((hit = /^(\d{2})(\d{2})(\d{2})$/.exec(s)) || (hit = /^(\d{2})-(\d{1,2})-(\d{1,2})$/.exec(s))) { y = century(Number(hit[1])); m = Number(hit[2]); d = Number(hit[3]); }
      else return null;
    }
    if (!realDate(y, m, d)) return null;
    if (kind === 'fullBirth') return y >= 1920 && y <= now - 14 ? pad(d) : null;
    if (birth) return y >= 1920 && y <= now - 14 ? `${y}-${pad(m)}` : null;
    return y >= 1920 && y <= 2100 ? `${y}-${pad(m)}-${pad(d)}` : null;
  }

  function parseMoney(text) {
    const s = String(text).replace(/[,\s₩\\]/g, '').replace(/^(시급|시간당|월급|월)/, '').replace(/원$/, '');
    const man = /^(\d+(?:\.\d+)?)만$/.exec(s);
    if (man) return Math.round(Number(man[1]) * 10000);
    return /^\d+(\.\d+)?$/.test(s) ? Math.round(Number(s)) : null;
  }
  function parseCount(text, unit, max) {
    const m = new RegExp(`^(\\d+(?:\\.\\d+)?)(?:${unit})?$`).exec(String(text).replace(/\s/g, ''));
    return m && Number(m[1]) <= max ? Number(m[1]) : null;
  }

  function parseYes(text) {
    const s = String(text).replace(/[\s,]/g, '').toLowerCase();
    if (/^(o|ㅇ|○|◯|●|v|✓|✔|☑|y|yes|예|네|유|가입|적용|대상|포함|있음|true)$/.test(s)) return true;
    if (/^(x|×|✕|n|no|아니오|아니요|무|미가입|미적용|비대상|미포함|제외|별도|없음|상실|해지|false|-)$/.test(s)) return false;
    // 급여대장에서 가져온 금액이면 0보다 클 때 가입으로 본다
    return /^\d+(\.\d+)?원?$/.test(s) ? parseFloat(s) > 0 : null;
  }

  const firstMatch = (list) => (text) => { const hit = list.find(([, re]) => re.test(String(text).replace(/\s/g, ''))); return hit ? hit[0] : null; };
  const parseJob = firstMatch([
    ['caregiver', /요양보호|요보사/], ['social', /사회복지/], ['nurseaide', /간호조무/], ['nurse', /간호사|^간호$/], ['therapist', /물리치료|작업치료/],
    ['dental', /치과위생|치위생/], ['director', /시설장|센터장|기관장|원장|대표|관리책임/], ['office', /사무|행정|회계|경리/],
    ['cook', /조리/], ['driver', /운전|관리인/], ['cleaner', /위생원|미화|청소|세탁/],
  ]);
  const parseUnit = firstMatch([
    ['care', /방문요양|가족요양/], ['bath', /목욕/], ['nurse', /방문간호/], ['day', /주야간|주간보호/], ['short', /단기보호/],
    ['group', /공동생활|그룹홈/], ['home', /요양원|요양시설|노인요양시설/],
  ]);
  const parsePayType = firstMatch([['monthly', /^월|월급/], ['hourly', /^시|시급/]]);

  // '가입', '미가입' 또는 '고용, 산재'처럼 가입한 것만 적은 칸 → [국민, 건강, 고용, 산재]. 산재는 모두 대상이다
  function parseIns(text) {
    const named = [/국민|연금/, /건강/, /고용/, /산재/].map((re) => re.test(text));
    if (named.some(Boolean) && !/미가입|제외|안\s*함/.test(text)) return [named[0], named[1], named[2], true];
    const yes = parseYes(text);
    return yes === null ? null : [yes, yes, yes, true];
  }

  /* 템플릿 이름. 똑같지 않아도 '가족요양 60분 공제'처럼 하나로 정해지면 찾는다. 쉼표로 여러 개 */
  function parseTemplates(text, templates) {
    const flat = (t) => String(t).replace(/[\s()[\]·]/g, '');
    const one = (t) => {
      const same = templates.find((x) => flat(x.name) === flat(t));
      if (same) return same;
      const target = /가족/.test(t) ? 'family' : /일반|방문요양/.test(t) ? 'care' : null;
      const code = (/(\d+)\s*분/.exec(t) || [])[1];
      const copay = /미공제/.test(t) ? false : /공제/.test(t) ? true : null;
      const list = templates.filter((x) => target && code && x.target === target && x.code === code && (copay === null || !!x.copayDeduct === copay));
      return list.length === 1 ? list[0] : null;
    };
    const found = String(text).split(/[,;+/\n]/).map((t) => t.trim()).filter(Boolean).map(one);
    return found.length && found.every(Boolean) ? found : null;
  }

  /* ---------- 한 줄 → 직원 한 명 ---------- */

  const DEFAULTS = { job: 'caregiver', unit: 'care', payType: 'hourly', hourly: 0, juhyuIncluded: true };
  const TOTAL = /^(합계|소계|총계|총합계|계|평균|총인원|인원)$/;
  const sameName = (a, b) => a.replace(/\s/g, '') === b.replace(/\s/g, '');
  // 이름이 같고 태어난 달이 서로 다르다고 나오지 않으면 같은 사람으로 본다
  const samePerson = (a, b) => sameName(a.name, b.name) && !(a.birth && b.birth && a.birth !== b.birth);

  function toStaff(get, defaults, ym, rates, templates) {
    const problems = [], notes = [], given = new Set();
    const now = Number(ym.slice(0, 4));
    // 빈칸이면 undefined, 읽지 못하면 알리고 undefined
    const read = (id, parse) => {
      const text = get(id);
      if (text === '') return undefined;
      const value = parse(text);
      if (value === null) { problems.push(`${labelOf(id)} ‘${maskSample(text).slice(0, 20)}’ 값을 읽지 못해 비웠습니다.`); return undefined; }
      given.add(id);
      return value;
    };
    const or = (value, fallback) => (value === undefined ? fallback : value);

    const s = {
      name: get('name').replace(/\s+/g, ' '),
      job: or(read('job', parseJob), defaults.job),
      unit: or(read('unit', parseUnit), defaults.unit),
      join: or(read('join', (t) => parseDate(t, 'day', now)), ''),
      leave: or(read('leave', (t) => parseDate(t, 'day', now)), ''),
      birth: or(read('birth', (t) => parseDate(t, 'birth', now)), ''),
      longevityFrom: or(read('longevityFrom', (t) => parseDate(t, 'day', now)), ''),
      weekly: or(read('weekly', (t) => parseCount(t, '시간', 68)), 0),
      juhyuIncluded: or(read('juhyuIncluded', parseYes), defaults.juhyuIncluded),
      family: Math.max(1, or(read('family', (t) => parseCount(t, '명', 20)), 1)),
      children: or(read('children', (t) => parseCount(t, '명', 15)), 0),
      taxPct: 100, npBase: 0, hiBase: 0, severance: true, longevity: 'auto', fixed: [],
      slipPhone: or(read('slipPhone', t => {
        const digits = t.replace(/[\s()-]/g,'').replace(/^\+82/,'0').replace(/^10(\d{8})$/,'010$1');
        return /^010\d{8}$/.test(digits) ? digits : null;
      }), ''),
      bank: or(read('bank', LTC.bankCode), ''),
      account: or(read('account', LTC.accountOf), ''),
      address: or(read('address', (t) => t.trim() || null), ''),
    };
    const dob = get('birth');
    if (s.birth && !isResidentNumber(dob) && (/^\d{8}$/.test(dob) || /^\d{4}[-./년]\s*\d{1,2}[-./월]\s*\d{1,2}/.test(dob) || /^\d{5}(\.\d+)?$/.test(dob))) {
      s.birthDay=parseDate(dob,'fullBirth',now);
      if (s.birthDay) given.add('birthDay');
    }
    ['meal', 'car', 'bathPay', 'nursePay'].forEach((k) => { s[k] = or(read(k, parseMoney), 0); });

    const pay = read('pay', parseMoney) || 0;
    // 급여 형태 열이 없으면 '월 2,300,000'처럼 금액 앞에 적힌 말을 본다
    const said = ['pay', 'hourly', 'monthly'].map(get).find(Boolean);
    const type = read('payType', parsePayType) || (said && parsePayType(said)) || undefined;
    let hourly = read('hourly', parseMoney) || 0, monthly = read('monthly', parseMoney) || 0;
    if (pay && !hourly && !monthly) {
      if ((type || (pay >= 100000 ? 'monthly' : 'hourly')) === 'monthly') monthly = pay; else hourly = pay;
    }
    // 시급 열에 월급이 적혀 있거나 그 반대
    if (type === 'monthly' && !monthly && hourly) { monthly = hourly; hourly = 0; }
    if (type === 'hourly' && !hourly && monthly) { hourly = monthly; monthly = 0; }
    if (type) s.payType = type;
    else if (hourly && monthly) {
      s.payType = defaults.payType;
      problems.push('시급과 월 기본급이 모두 적혀 있습니다. 급여 형태 열을 넣거나, 위에서 한 열을 ‘사용 안 함’으로 바꾸세요.');
    } else s.payType = monthly ? 'monthly' : hourly ? 'hourly' : defaults.payType;
    s.hourly = s.payType === 'hourly' ? hourly || defaults.hourly : 0;
    s.monthly = s.payType === 'monthly' ? monthly : 0;

    const picked = read('template', (t) => parseTemplates(t, templates)) || templates.filter((t) => t.id === defaults.template);
    const amount = s.payType === 'hourly' ? s.hourly : s.monthly;
    picked.filter((t) => !t.hourly && !t.perVisit && !t.monthly).forEach((t) => notes.push(`‘${t.name}’ 템플릿에 금액이 없습니다.`));
    if (!amount && !picked.length) notes.push(`${s.payType === 'hourly' ? '시급' : '월 기본급'}이 비어 있습니다.`);
    if (s.payType === 'hourly' && s.hourly > 100000) problems.push(`시급이 ${fmt(s.hourly)}원입니다. 월급인지 확인하세요.`);
    if (s.payType === 'monthly' && s.monthly > 0 && s.monthly < 100000) problems.push(`월 기본급이 ${fmt(s.monthly)}원입니다. 시급인지 확인하세요.`);
    const working = !s.leave || s.leave.slice(0, 7) >= ym;
    if (working && s.payType === 'hourly' && s.hourly) {
      const plain = s.juhyuIncluded ? s.hourly / 1.2 : s.hourly;
      if (plain < rates.minWage - 0.005) notes.push(`${s.juhyuIncluded ? '주휴수당을 뺀 ' : ''}시급이 ${fmt(Math.floor(plain))}원으로 최저임금 ${fmt(rates.minWage)}원보다 낮습니다.`);
    }
    if (s.join && s.leave && s.leave < s.join) { s.leave = ''; given.delete('leave'); problems.push('퇴사일이 입사일보다 빨라 퇴사일을 비웠습니다.'); }
    if (!s.leave && /퇴사|퇴직|해지|종료/.test(get('status'))) problems.push(`재직 상태가 ‘${get('status').slice(0, 10)}’인데 퇴사일이 없습니다.`);

    const age = LTC.ageAt(s, ym);
    const all = read('ins', parseIns) || [];
    const np = or(read('np', parseYes), all[0]), hi = or(read('hi', parseYes), all[1]), wc = or(read('wc', parseYes), all[3]);
    let ei = read('ei', (t) => (/사업주|65/.test(t) ? 'stab' : parseYes(t) === null ? null : parseYes(t) ? 'full' : 'none'));
    if (ei === undefined && all.length) ei = all[2] ? 'full' : 'none';
    if (all.length) ['np', 'hi', 'ei', 'wc'].forEach((k) => given.add(k));
    if (np === undefined && age !== null && age >= 60) notes.push('만 60세가 지나 국민연금은 떼지 않습니다.');
    if (ei === undefined && s.join && s.birth && LTC.ageAt(s, s.join.slice(0, 7)) >= 65) {
      ei = 'stab';
      notes.push('만 65세 이후 입사로 보고 고용보험을 사업주만 내는 것으로 넣었습니다.');
    }
    // 나이와 60시간은 달마다 자동으로 따지므로, 표에 적혀 있을 때만 끈다
    s.ins = { np: or(np, true), hi: or(hi, true), ei: or(ei, 'full'), wc: or(wc, true), set: true };
    return { staff: s, templates: picked, given, problems, notes };
  }

  /* 표 전체 → [{line, staff, problems, notes, same, ok}]
     ok: 처음부터 골라 둘 줄. 읽지 못한 값이 있거나 이미 있는 사람이면 false */
  function build({ rows, header, mapping, defaults, existing, ym, rates, templates }) {
    const at = {};
    mapping.forEach((id, i) => { if (id) at[id] = i; });
    const base = Object.assign({}, DEFAULTS, defaults);
    const out = [];
    rows.forEach((r, i) => {
      if (i <= header) return;
      const get = (id) => (at[id] === undefined ? '' : String(r[at[id]] || '').trim());
      const name = get('name');
      if (!name || TOTAL.test(name.replace(/\s/g, ''))) return;
      const item = Object.assign({ line: i + 1, same: '' }, toStaff(get, base, ym, rates, templates || []));
      const matches = existing.filter((x) => samePerson(x, item.staff));
      const old = matches[0];
      if (matches.length>1 || (old?.birthDay && item.staff.birthDay && Number(old.birthDay)!==Number(item.staff.birthDay)))
        item.problems.push('동명이인이거나 생일이 다릅니다. 직원 화면에서 확인하세요.');
      const twin = out.find((x) => samePerson(x.staff, item.staff));
      if (old) { item.old = old.id; item.same = '이미 등록된 직원입니다.'; }
      else if (twin) item.same = `이 표의 ${twin.line}번째 줄과 같은 사람으로 보입니다.`;
      item.ok = !item.same && !item.problems.length;
      out.push(item);
    });
    return out;
  }

  const PAY = ['hourly', 'monthly', 'pay', 'payType'];
  const TERM_FIELDS = ['juhyuIncluded', 'weekly', 'bathPay', 'nursePay', 'meal', 'car'];

  const addTemplates = (staff, templates, newId, from, to) => templates
    .reduce((s, t) => LTC.assignContract(s, LTC.contractFrom(t, from, newId(), to)), staff);

  // 새 직원: 표의 급여 조건은 기본 계약이 되고, 템플릿은 서비스별 계약이 된다. from, to: 계약 기간
  function create(item, newId, from, to) {
    const person = Object.assign({}, item.staff, { id: newId() });
    const base = { id: newId(), target: 'base', code: '', from: from || '', to: to || '', name: '' };
    LTC.TERMS.forEach((k) => { base[k] = person[k]; delete person[k]; });
    person.contracts = [base];
    return addTemplates(person, item.templates, newId, from, to);
  }

  // 이미 있는 직원: 표에 적힌 항목만 바꾼다
  function merge(old, item, newId, ym, from, to) {
    const { staff: s, given } = item;
    let next = Object.assign({}, old);
    ['job', 'unit', 'join', 'leave', 'birth', 'longevityFrom', 'family', 'children', 'bank', 'account', 'address'].forEach((k) => { if (given.has(k)) next[k] = s[k]; });
    if (given.has('birthDay')) next.birthDay=s.birthDay;
    else if (given.has('birth') && next.birth !== old.birth) next.birthDay = '';
    if (given.has('slipPhone')) next.slipPhone=s.slipPhone;
    next.ins = LTC.insuranceOf(old);
    ['np', 'hi', 'ei', 'wc'].forEach((k) => { if (given.has(k)) { next.ins[k] = s.ins[k]; next.ins.set = true; } });
    const terms = {};
    if (PAY.some((k) => given.has(k)) && (s.hourly || s.monthly)) ['payType', 'hourly', 'monthly'].forEach((k) => { terms[k] = s[k]; });
    TERM_FIELDS.forEach((k) => { if (given.has(k)) terms[k] = s[k]; });
    if (Object.keys(terms).length) {
      const now = LTC.termsAt(old, ym).base;
      // 쓰던 기본 계약이 없거나 기간이 끝났으면 새 기간으로 만든다
      const fresh = !now || LTC.isEnded(now, ym) ? { id: newId(), from: from || '', to: to || '' } : {};
      next = LTC.withContract(next, Object.assign({ target: 'base', code: '', name: '', payType: 'hourly', juhyuIncluded: s.juhyuIncluded }, now, fresh, terms));
    }
    return addTemplates(next, item.templates, newId, from, to);
  }

  /* 지금 등록된 직원으로 채운 양식. 인적 사항만 채우고 급여·보험 칸은 비워 둔다 (비운 칸은 다시 올려도 바뀌지 않는다) */
  function filled(staff) {
    const ids = FIELDS.filter((f) => !['pay', 'longevityFrom', 'status', 'ins'].includes(f.id)).map((f) => f.id);
    const value = {
      name: (s) => s.name,
      job: (s) => ((LTC.JOBS || []).find((j) => j.id === s.job) || {}).label || '',
      unit: (s) => ((LTC.SERVICES || {})[s.unit] || {}).label || '',
      join: (s) => s.join || '', leave: (s) => s.leave || '',
      birth: (s) => (s.birth ? s.birth.replace('-', '') + (s.birthDay ? String(s.birthDay).padStart(2, '0') : '') : ''),
      slipPhone: (s) => s.slipPhone || '',
      bank: (s) => (s.bank ? LTC.bankName(s.bank) || s.bank : ''),
      account: (s) => s.account || '', address: (s) => s.address || '',
      family: (s) => (s.family ? String(s.family) : ''), children: (s) => (s.children ? String(s.children) : ''),
    };
    return [TEMPLATE].concat(staff.slice().sort((a, b) => a.name.localeCompare(b.name, 'ko')).map((s) => ids.map((id) => (value[id] ? value[id](s) : ''))));
  }

  LTC.staffImport = { filled, FIELDS, TEMPLATE, DEFAULTS, detect, build, create, merge, parseTemplates, parseDate, parseMoney, parseYes, parseJob, parseUnit, parsePayType, isResidentNumber, maskSample };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
