/* 직원 권한: 메뉴마다 안 보임(0)·보기(1)·고치기(2). 화면과 무관한 순수 함수만 둔다.
   실제로 가리고 막는 일은 서버가 한다(care_payroll_open·care_payroll_save). 아래 RULES는 서버의 care_payroll_rules와 같아야 한다.
   see: 하나라도 보기 이상이면 보인다('*'은 누구나). edit: 하나라도 고치기면 고친다. 여기에 없는 묶음은 대표 계정에만 보인다 */
(function (root) {
  const LTC = (root.LTC = root.LTC || {});
  const MENUS = [['client', '수급자'], ['staff', '직원'], ['plan', '일정'], ['claim', '급여청구'], ['copay', '본인부담금'], ['pay', '직원 급여'], ['office', '기관 운영'], ['eval', '평가 준비']];
  const LEVELS = ['안 보임', '보기', '고치기'];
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
      } else if (sees(perm, k)) out[k] = v;
    });
    return out;
  }

  /* 쓰는 사람은 대표(이 기관 계정)·시설장·사회복지사 셋이다. 고른 뒤에 메뉴마다 바꿀 수 있다 */
  const all = (n) => Object.fromEntries(MENUS.map(([k]) => [k, n]));
  const SETS = [
    ['시설장(센터장)', all(2)],
    ['사회복지사', { client: 2, staff: 2, plan: 2, claim: 1, copay: 1, pay: 0, office: 2, eval: 2 }],
  ];
  const clean = (perm) => Object.fromEntries(MENUS.map(([k]) => [k, Math.min(2, Math.max(0, Math.floor(Number((perm || {})[k]) || 0)))]));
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
  // 직원 비밀번호는 4자부터 된다. 로그인 서버는 짧은 것을 받지 않아 8자보다 짧으면 정해진 글자를 뒤에 붙여 보낸다. 대표 계정은 그대로 보낸다
  const PW_MIN = 4, pwOf = (mail, pw) => (String(mail || '').endsWith(HOST) && pw.length >= PW_MIN && pw.length < 8 ? `${pw}-${mail.slice(0, -HOST.length)}Mie1!` : pw);

  LTC.roles = { MENUS, LEVELS, RULES, SETS, can, sees, view, clean, setName, ID_RULE, PW_MIN, tidyId, idOk, mailOf, idOf, pwOf };
  if (typeof module !== 'undefined') module.exports = LTC.roles;
})(typeof window !== 'undefined' ? window : globalThis);
