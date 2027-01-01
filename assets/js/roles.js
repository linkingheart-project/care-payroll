/* 직원 권한: 메뉴마다 숨김(0)·읽기(1)·쓰기(2). 화면과 무관한 순수 함수만 둔다.
   실제로 가리고 막는 일은 서버가 한다(care_payroll_open·care_payroll_save). 아래 RULES는 서버의 care_payroll_rules와 같아야 한다.
   see: 하나라도 보기 이상이면 보인다('*'은 누구나). edit: 하나라도 고치기면 고친다. 여기에 없는 묶음은 대표 계정에만 보인다 */
(function (root) {
  const LTC = (root.LTC = root.LTC || {});
  const MENUS = [['client', '수급자'], ['staff', '직원'], ['plan', '서비스'], ['claim', '급여청구'], ['copay', '본인부담금'], ['pay', '직원 급여'], ['office', '기관 운영'], ['eval', '평가 준비']];
  const LEVELS = ['숨김', '읽기', '쓰기'];
  const r = (see, edit) => ({ see: see.split(' ').filter(Boolean), edit: edit.split(' ').filter(Boolean) });
  const RULES = {
    keys: {
      version: r('*', ''), sample: r('*', ''), rateOverrides: r('*', 'pay'), templates: r('pay', 'pay'), posts: r('*', 'office'), calendar: r('*', 'plan office'),
      notes: r('client plan claim eval', 'client claim'), intakes: r('client eval', 'client'), formDocs: r('client staff office', 'client staff office'), meetings: r('client staff office eval', 'client office'),
      snotes: r('staff pay eval', 'staff'), bosu: r('staff pay eval', 'staff'), attend: r('staff pay eval', 'staff pay'), workSet: r('staff pay eval', 'staff pay'), workDay: r('staff pay eval', 'staff pay'), holwork: r('staff pay eval', 'staff pay'), leaveSet: r('staff pay eval', 'staff pay'),
      trips: r('client plan', 'plan'), claimLog: r('claim', 'claim'), claimRejected: r('claim pay', 'claim'), equip: r('client claim', 'claim'), equipLimit: r('client claim', 'claim'), deposits: r('copay', 'copay'),
      hands: r('client staff office', 'office'), goods: r('office eval', 'office'), cleans: r('office eval claim', 'office'), budget: r('pay', 'pay'), budgetSched: r('pay', 'pay'), budgetMap: r('pay', 'pay'), budgetBasis: r('pay', 'pay'), look: r('*', 'client staff plan claim copay pay office eval'), office: r('office eval', 'office eval'),
      selfcheck: r('eval office', 'eval'), evalCheck: r('eval', 'eval'),
      aiMemos: r('client plan claim eval', 'client claim'), respites: r('client plan claim eval', 'client'), payProof: r('copay', 'copay'), upLog: r('*', 'client staff plan claim copay pay office eval'),
    },
    month: {
      visits: r('client staff plan claim copay pay eval office', 'claim'), stays: r('client staff plan claim copay pay eval office', 'claim'), plans: r('client staff plan claim copay pay eval office', 'plan client'),
      copay: r('client copay eval', 'copay'), closed: r('*', 'pay'), snapshot: r('*', 'pay'),
      claimed: r('client claim copay pay eval', 'claim copay'), claimedEtc: r('client claim copay pay eval', 'claim copay'), sw: r('client staff plan claim copay pay eval office', 'claim'), gave: r('client plan claim eval', 'client plan claim'), cv: r('client plan claim eval', 'claim'),
      retire: r('pay', 'pay'), work: r('pay', 'pay'), slips: r('pay', 'pay'), addPaid: r('pay', 'pay'), filed: r('pay', 'pay'), expenses: r('pay office', 'pay office'), income: r('pay office', 'pay office'),
    },
    // 한 사람(기관) 안에서도 칸마다 다르다. f가 없는 마지막 묶음이 나머지 칸
    parts: {
      staff: [Object.assign({ f: ['id', 'name', 'job', 'unit', 'join', 'leave', 'past'] }, r('*', 'staff claim')), Object.assign({ f: ['flow', 'birth', 'birthDay', 'address', 'slipPhone', 'tel2', 'mail', 'sex', 'lic', 'licNo', 'licDate', 'family', 'docs', 'docsSkip', 'memo', 'pauses'] }, r('staff pay plan eval claim', 'staff claim')), r('pay', 'pay')],
      clients: [Object.assign({ f: ['id', 'name', 'grade', 'copay', 'certFrom', 'certTo', 'flow', 'hist', 'history', 'certs', 'copayTerms', 'copayNh', 'copayCf'] }, r('*', 'client claim')), r('client plan claim copay eval', 'client claim')],
      // 따로 보관한 지난 달: visits는 방문 일정, wage는 옮겨 온 급여대장
      arch: [Object.assign({ f: ['visits'] }, r('client staff plan claim copay pay eval office', 'plan client')), r('pay', 'pay')],
      org: [Object.assign({ f: ['aiOk'] }, r('*', '')), Object.assign({ f: ['labor', 'laborSent', 'laborSigned'] }, r('staff pay', 'staff pay')), Object.assign({ f: ['depSkip', 'depRule'] }, r('copay', 'copay')), Object.assign({ f: ['stamp', 'ownerSeal'] }, r('client staff claim copay pay office', 'office pay')), r('*', 'office pay')],
    },
  };
  // 보관함의 파일: 이름의 둘째 칸(보관한 달은 셋째 칸까지)으로 가린다
  { const K = RULES.keys, A = RULES.parts.arch, two = ({ see, edit }) => ({ see, edit }); RULES.files = { staff: K.snotes, client: K.notes, carefor: { see: ['eval'], edit: ['eval'] }, posts: K.posts, hands: K.hands, goods: K.goods, cleans: K.cleans, 'arch/visits': two(A[0]), 'arch/wage': two(A[1]) }; }
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const can = (perm, list, level) => (level < 2 && list.includes('*')) || list.some((m) => Number((perm || {})[m] || 0) >= level);
  const partOf = (kind, f) => RULES.parts[kind].find((g) => !g.f || g.f.includes(f));
  const sees = (perm, key) => ['staff', 'clients', 'org', 'arch', 'months'].includes(key) || (has(RULES.keys, key) && can(perm, RULES.keys[key].see, 1));

  /* 직원상담과 고충처리 기록은 세부 메뉴까지 본다. 그 메뉴의 권한이 lvl보다 낮으면 가릴 종류로 돌려준다. 서버의 care_payroll_hush와 같다 */
  const HUSH = { talk: 'board?g=s-talk', grief: 'board?g=s-griev' };
  const hush = (perm, lvl) => Object.keys(HUSH).filter((k) => subLevel(perm, HUSH[k], 'staff') < lvl);

  // 그 직원에게 보이는 자료만 남긴다. 서버의 care_payroll_view와 같은 결과
  function view(data, perm) {
    const pick = (kind, o) => Object.fromEntries(Object.entries(o || {}).filter(([f]) => can(perm, partOf(kind, f).see, 1)));
    const people = (d) => Object.fromEntries(Object.entries(d).filter(([k]) => ['staff', 'clients', 'org', 'rates', 'rules'].includes(k)).map(([k, v]) => [k, k === 'org' ? pick('org', v) : Array.isArray(v) ? v.map((x) => pick(k, x)) : v]));
    const out = {};
    Object.keys(data).forEach((k) => {
      const v = data[k];
      if (k === 'org' || k === 'arch') out[k] = pick(k, v);
      else if (k === 'staff' || k === 'clients') out[k] = (v || []).map((x) => pick(k, x));
      else if (k === 'months') {
        out[k] = Object.fromEntries(Object.entries(v || {}).map(([ym, m]) => [ym, Object.fromEntries(Object.entries(m).filter(([f]) => has(RULES.month, f) && can(perm, RULES.month[f].see, 1)).map(([f, x]) => [f, f === 'snapshot' && x ? people(x) : x]))]));
      } else if (sees(perm, k)) { const h = k === 'snotes' && Array.isArray(v) ? hush(perm, 1) : []; out[k] = h.length ? v.filter((x) => !x || !h.includes(x.type)) : v; }
    });
    return out;
  }

  /* 쓰는 사람은 대표(이 기관 계정)·시설장·사회복지사 셋이다. 고른 뒤에 메뉴마다 바꿀 수 있다 */
  const all = (n) => Object.fromEntries(MENUS.map(([k]) => [k, n]));
  const SETS = [
    ['시설장(센터장)', all(2)],
    ['사회복지사', { client: 2, staff: 2, plan: 2, claim: 1, copay: 1, pay: 0, office: 2, eval: 2 }],
  ];
  /* 세부 메뉴 권한(perm.sub): 큰 메뉴보다 낮출 때만 적는다. 서버가 자료를 가리는 일은 큰 메뉴로 하고, 세부 메뉴는 화면에서 숨기고 막는다. 직원상담과 고충처리는 서버도 세부 메뉴를 보고 가린다 */
  const SUB = /^[a-z]{2,12}(\?[a-z]=[a-z0-9-]{1,14})?$/;
  const DUTY = 'board?g=c-duty', WEEK = 'weekly', VISIT = 'board?g=c-visit', OWN = [DUTY, WEEK, VISIT, 'labor', 'budget'];
  const bigOf = (perm, k) => Math.min(2, Math.max(0, Math.floor(Number((perm || {})[k]) || 0)));
  // 세부 메뉴가 가질 수 있는 가장 높은 권한. 서비스 묶음에 있어도 업무수행일지·상담과 상태변화기록은 수급자 기록이고, 급여제공기록은 수급자 권한으로도 쓴다(서버의 규칙과 같다)
  const most = (perm, id, k) => { const b = (x) => bigOf(perm, x); return id === DUTY || id === WEEK ? Math.max(b('client'), b('claim'), Math.min(1, b('plan'))) : id === VISIT ? Math.max(b('client'), b('plan'), Math.min(1, b('claim'))) : id === 'labor' ? (b('pay') ? b(k) : 0) : id === 'budget' ? Math.min(b(k), b('pay')) : b(k); };
  const subLevel = (perm, id, k) => { const m = most(perm, id, k), s = (perm || {}).sub || {}; return has(s, id) ? Math.min(m, bigOf(s, id)) : m; };
  // 기록 종류가 속한 세부 메뉴와 큰 메뉴
  const NOTE = { fall: 'board?g=c-assess', sore: 'board?g=c-assess', cog: 'board?g=c-assess', need: 'board?g=c-assess', plan: 'board?g=c-plan', review: 'board?g=c-review', consult: 'board?g=c-consult', duty: DUTY, due: 'copay?v=unpaid', guide: 'board?g=c-docs', assign: 'board?g=c-case', close: 'board?g=c-end', transfer: 'board?g=c-end', settle: 'board?g=c-end', notice: 'billing?v=notice', gear: 'equip',
    cert: 'board?g=s-docs', edu: 'board?g=s-edu', health: 'board?g=s-health', talk: 'board?g=s-talk', grief: 'board?g=s-griev', leave: 'board?g=s-leave', log: 'attend' };
  const clean = (perm) => { const out = Object.fromEntries(MENUS.map(([k]) => [k, bigOf(perm, k)])), s = (perm || {}).sub || {}, sub = Object.fromEntries(Object.keys(s).filter((id) => SUB.test(id) && bigOf(s, id) < 2).sort().map((id) => [id, bigOf(s, id)])); if (Object.keys(sub).length) out.sub = sub; return out; };
  /* 세부 메뉴마다 고른 값(want)으로 저장할 권한을 만든다. groups: [[큰 메뉴, [세부 메뉴…]]…] */
  function build(groups, want) {
    const out = {}, top = (ids) => ids.reduce((n, id) => Math.max(n, want[id] || 0), 0), sub = {};
    groups.forEach(([k, ids]) => { out[k] = top(ids.filter((id) => !OWN.includes(id))); });
    if ((want[VISIT] || 0) > most(out, VISIT, 'plan')) out.plan = want[VISIT];
    { const w = Math.max(want[DUTY] || 0, want[WEEK] || 0); if (w > most(out, DUTY, 'plan')) out.client = w; }
    groups.forEach(([k, ids]) => ids.forEach((id) => { const w = want[id] || 0, m = id === 'labor' || id === 'budget' ? out[k] : most(out, id, k); if (w < m) sub[id] = w; }));
    return clean(Object.assign(out, { sub }));
  }
  const setName = (perm) => { const p = JSON.stringify(clean(perm)); return (SETS.find(([, x]) => JSON.stringify(clean(x)) === p) || ['직접 정함'])[0]; };
  /* 직원 아이디: 영문은 소문자로 시작해 영문·숫자 4~20자, 한글은 한글로 시작해 한글·영문·숫자 3~6자.
     로그인 주소에는 영문·숫자만 쓸 수 있어, 한글 아이디는 'zq'로 시작하는 영문·숫자로 바꿔 보내고 화면에는 한글로 되돌려 보인다 */
  const HOST = '@staff.linkingheart.kr', KO = 'zq', AN = '0123456789abcdefghijklmnopqrstuvwxyz', BASE = 11172n + 37n;
  const ID_RULE = '아이디는 한글 3~6자(뒤에 영문·숫자를 섞어도 됨) 또는 영문 소문자로 시작하는 영문·숫자 4~20자입니다.';
  const tidyId = (t) => String(t || '').normalize('NFC').trim().toLowerCase();
  const koOk = (t) => /^[가-힣][가-힣a-z0-9]{2,5}$/.test(t), idOk = (t) => koOk(t || '') || (/^[a-z][a-z0-9]{3,19}$/.test(t || '') && !t.startsWith(KO));
  const pack = (t) => { let n = 0n; for (const c of t) { const a = AN.indexOf(c); n = n * BASE + BigInt(a < 0 ? c.charCodeAt(0) - 0xac00 + 37 : a + 1); } return KO + n.toString(36); };
  const unpack = (t) => { let n = 0n, out = ''; for (const c of t.slice(KO.length)) n = n * 36n + BigInt(parseInt(c, 36)); while (n) { const v = Number(n % BASE); out = (v > 36 ? String.fromCharCode(v - 37 + 0xac00) : AN[v - 1] || '') + out; n /= BASE; } return out; };
  const mailOf = (t) => { const v = String(t || '').trim(); if (v.includes('@')) return v; const id = tidyId(v); return (koOk(id) ? pack(id) : id) + HOST; };
  const idOf = (mail) => { const v = String(mail || '').replace(HOST, ''); if (!String(mail || '').endsWith(HOST) || !/^zq[a-z0-9]{3,}$/.test(v)) return v; const k = unpack(v); return koOk(k) ? k : v; };
  // 직원 비밀번호는 4자부터 된다. 맞는지와 몇 번 틀렸는지는 서버(care-payroll-member)가 본다
  const PW_MIN = 4, isStaff = (mail) => String(mail || '').endsWith(HOST);

  LTC.roles = { MENUS, LEVELS, RULES, SETS, NOTE, can, sees, view, clean, most, subLevel, build, setName, ID_RULE, PW_MIN, tidyId, idOk, mailOf, idOf, isStaff, hush };
  if (typeof module !== 'undefined') module.exports = LTC.roles;
})(typeof window !== 'undefined' ? window : globalThis);
