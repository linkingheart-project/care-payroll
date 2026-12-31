/* 저장소: 자료는 이 브라우저에 있습니다(상담·평가·일지 기록은 big.js의 큰 저장소, 나머지는 localStorage). 설정에서 로그인한 때에만 cloud.js가 서버에도 저장합니다. */
(function (root) {
  const LTC = root.LTC, { num } = LTC;
  const BIG = LTC.big, KEY = BIG ? BIG.KEY : 'ltc-pay.v2';
  const MONTH_KEY = 'ltc-pay.month';

  const blank = () => ({
    version: 2,
    org: { name: '', payday: '다음 달 10일', five: true, sundayPremium: true, holidayPay: true, longevityNet: true, eiSupport: true, tenurePay: 500, target: 5, bizNo: '', owner: '', zip: '', address: '', tel: '', fax: '' },
    staff: [], clients: [], months: {}, rateOverrides: {}, templates: LTC.defaultTemplates(), claimLog: [], sample: false,
  });

  function normalize(raw) {
    const d = Object.assign(blank(), raw);
    d.org = Object.assign(blank().org, raw && raw.org);
    // 2: 방문목욕 템플릿이 생기기 전 자료에는 금액이 빈 템플릿을 한 번 넣어 준다
    if (raw && raw.templates && num(raw.version) < 2 && !d.templates.some((t) => t.target === 'bath')) {
      d.templates = d.templates.concat(LTC.defaultTemplates().filter((t) => t.target === 'bath'));
    }
    // 설정의 대표자 이름과 같은 직원은 대표자로 표시한다(직원 창에서 풀 수 있다)
    const boss = String(d.org.owner || '').replace(/\s/g, '');
    if (boss) d.staff.forEach((s) => { if (s && String(s.name || '').replace(/\s/g, '') === boss && !(s.ins && typeof s.ins.owner === 'boolean')) s.ins = Object.assign({}, s.ins, { owner: true }); });
    // 휴대전화는 숫자만 담는다(보일 때만 줄표). 공단 자료에서 줄표째 들어온 번호가 명세서·계약서 발송에서 '미등록'으로 나왔다
    d.staff.forEach((s) => { if (!s) return; const v = String(s.slipPhone || s.phone || ''), n = v.replace(/\D/g, '').replace(/^82(?=10)/, '0'); if (/^010\d{8}$/.test(n)) { if (s.slipPhone !== n) s.slipPhone = n; if (s.phone) delete s.phone; } });
    d.version = 2;
    const OLD = '표준장기요양이용계획서', NEW = '개인별장기요양이용계획서'; // 서류 이름이 바뀌었다: 적어 둔 서류와 '해당 없음' 표시를 함께 옮긴다
    d.clients.forEach((c) => { if (!c) return; if (Array.isArray(c.docs)) c.docs.forEach((x) => { if (x && x.name === OLD) x.name = NEW; }); if (Array.isArray(c.docsSkip) && c.docsSkip.includes(OLD)) c.docsSkip = c.docsSkip.filter((x) => x !== OLD && x !== NEW).concat(NEW); });
    Object.keys(d.months).forEach((ym) => { d.months[ym] = Object.assign(LTC.emptyMonth(), d.months[ym]); });
    return d;
  }

  let data, seen = null;   // seen: 이 창이 마지막으로 읽거나 쓴 글. 저장할 때 이것과 다르면 그사이 다른 창이 저장한 것이다
  function load() {
    try {
      seen = localStorage.getItem(KEY);
      const raw = LTC.pack.dec(seen);   // 줄여 담은 자료를 푼다(옛 자료는 그대로)
      data = normalize(BIG ? BIG.attach(raw ? JSON.parse(raw) : {}) : raw ? JSON.parse(raw) : {}); if (BIG) BIG.foreign();
    } catch (e) {
      data = blank();
      data.loadError = true;
    }
    if (LTC.arch) LTC.arch.attach(data);
    return data;
  }

  /* 다른 창이 먼저 저장했으면 그 자료에 이 창에서 고친 것만 얹는다. 열린 창이 쥐고 있는 묶음은 그대로 두고 속만 바꾼다 */
  const isMap = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  function graft(a, b) {
    const one = (x, y) => ((Array.isArray(x) && Array.isArray(y)) || (isMap(x) && isMap(y)) ? graft(x, y) : y);
    if (Array.isArray(b)) { const old = new Map(a.filter((x) => isMap(x) && x.id).map((x) => [x.id, x])), next = b.map((y) => (isMap(y) && old.has(y.id) ? graft(old.get(y.id), y) : y)); a.length = 0; next.forEach((x) => a.push(x)); return a; }
    Object.keys(a).forEach((k) => { if (!(k in b)) delete a[k]; }); Object.keys(b).forEach((k) => { a[k] = one(a[k], b[k]); }); return a;
  }
  function catchUp() {
    try {
      if (BIG) BIG.foreign(); const now = localStorage.getItem(KEY); if (!now || !seen || now === seen || !LTC.sync || data.loadError) return;
      const read = (t) => normalize(JSON.parse(LTC.pack.dec(t))), theirs = read(now), big = {}, here = Object.assign({}, data); if (BIG && BIG.on) BIG.BOX.forEach((b) => { if (Array.isArray(here[b]) && Array.isArray(theirs[b]) && !theirs[b].length) { big[b] = here[b]; here[b] = []; } }); // 기록은 big.js가 이미 맞췄다
      const mine = LTC.sync.diff(LTC.sync.digest(read(seen)), here), next = mine ? LTC.sync.merge(theirs, mine) : theirs; Object.keys(big).forEach((b) => { delete data[b]; delete next[b]; });
      graft(data, next); Object.assign(data, big); seen = now; if (LTC.arch) LTC.arch.attach(data);
    } catch (e) { /* 읽지 못하면 이 창의 자료를 그대로 저장한다 */ }
  }
  function save() { catchUp(); if (LTC.arch) LTC.arch.check(); return write(); }
  function write(all) {
    const { loadError, ...plain } = data;
    try {
      if (BIG && !BIG.commit(plain, all)) throw Error('big');
      const text = LTC.pack.enc(JSON.stringify(plain));
      localStorage.setItem(KEY, text); seen = text;   // 저장 공간을 아끼려고 줄여 담는다
      return true;
    } catch (e) {
      alert('저장하지 못했습니다. 브라우저 저장 공간이 가득 찼거나 시크릿 창일 수 있습니다. 설정에서 백업 파일을 내려받아 두세요.');
      return false;
    }
  }

  const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  function thisMonth() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  }
  function currentMonth() {
    const q = new URLSearchParams(location.search).get('m');
    if (/^\d{4}-(0[1-9]|1[0-2])$/.test(q || '')) return q;
    let m = null;
    try { m = localStorage.getItem(MONTH_KEY); } catch (e) { /* 저장소를 못 쓰면 이번 달 */ }
    return /^\d{4}-(0[1-9]|1[0-2])$/.test(m || '') ? m : thisMonth();
  }
  function setMonth(ym) { try { localStorage.setItem(MONTH_KEY, ym); } catch (e) { /* 무시 */ } }
  function shiftMonth(ym, by) {
    const i = LTC.monthIndex(ym) + by;
    return Math.floor(i / 12) + '-' + String((i % 12) + 1).padStart(2, '0');
  }

  // 입력용으로 한 달 자료를 꺼낸다(없으면 만든다)
  function monthOf(ym) {
    if (!data.months[ym]) data.months[ym] = LTC.emptyMonth();
    return data.months[ym];
  }

  function closeMonth(ym) {
    catchUp();
    const m = monthOf(ym);
    m.closed = new Date().toISOString();
    m.snapshot = JSON.parse(JSON.stringify({
      staff: data.staff, clients: data.clients, org: data.org, rates: LTC.ratesFor(ym, data.rateOverrides), rules: LTC.RULES, kinPay: LTC.kinCopay(data, ym),
    }));
    return save();
  }
  function reopenMonth(ym) {
    catchUp();
    const m = monthOf(ym);
    m.closed = null;
    delete m.snapshot;
    return save();
  }

  function replaceAll(next) { if (BIG) BIG.foreign(); data = normalize(next); if (LTC.arch) LTC.arch.attach(data); const ok = write(true); if (ok && BIG) BIG.found(); return ok; }
  function reset() { return replaceAll({}); }

  /* 예시 자료. 모두 지어낸 이름과 숫자입니다. */
  function sample(ym) {
    const s = (o) => Object.assign({
      id: id(), unit: 'care', payType: 'hourly', family: 1, children: 0, taxPct: 100,
      ins: { np: true, hi: true, ei: 'full', wc: true, set: true }, severance: true, longevity: 'auto', fixed: [], meal: 0, car: 0,
    }, o);
    const templates = LTC.defaultTemplates().map((t) => Object.assign(t, t.target === 'family' ? { perVisit: t.code === '60' ? 15000 : 21000 } : t.target === 'bath' ? { perVisit: 30000 } : { hourly: 12900 }));
    // 예시는 지난 두 달 실적도 있으므로 그 두 달이 든 회계연도부터 이달이 든 회계연도까지 계약한 것으로 둔다
    const deal = (code) => LTC.contractFrom(templates.find((t) => t.id === code), LTC.fiscalYear(shiftMonth(ym, -2)).from, id(), LTC.fiscalYear(ym).to);
    const staff = [
      s({ name: '김하나', job: 'caregiver', contracts: [deal('t-care-180'), deal('t-bath')], join: '2022-03-02', birth: '1970-05', family: 2 }),
      s({ name: '이두리', job: 'caregiver', hourly: 12700, juhyuIncluded: true, bathPay: 30000, join: '2024-09-01', birth: '1974-11' }),
      s({ name: '박세은', job: 'caregiver', hourly: 12800, juhyuIncluded: true, join: '2019-06-01', birth: '1962-02' }),
      s({ name: '최네온', job: 'caregiver', hourly: 12500, juhyuIncluded: true, join: '2025-11-03', birth: '1978-08' }),
      s({ name: '정다섬', job: 'nurse', unit: 'nurse', hourly: 22000, nursePay: 28000, join: '2025-02-01', birth: '1985-04' }),
      s({ name: '송가온', job: 'caregiver', join: '2025-06-02', birth: '1966-09', contracts: [deal('t-family-60-copay')] }),
      s({ name: '한여름', job: 'social', payType: 'monthly', monthly: 1150000, weekly: 20, meal: 100000, join: '2023-01-02', birth: '1991-07' }),
      s({ name: '윤새봄', job: 'caregiver', hourly: 13200, juhyuIncluded: true, extraName: '차량유지비', join: '2025-03-04', birth: '1982-01' }),
    ];
    const c = (name, grade, copay) => ({ id: id(), name, grade, copay });
    const clients = [
      c('강보리', '1', 'general'), c('나들꽃', '2', 'cut40'), c('도라지', '3', 'general'), c('마루한', '3', 'general'),
      c('바다솔', '4', 'cut60'), c('사과향', '4', 'general'), c('오름별', '5', 'general'), c('자작숲', '3', 'cut40'),
      c('차오름', '2', 'general'), c('하늘빛', '4', 'general'), c('송나래', '4', 'cut40'), c('파란샘', '3', 'general'),
    ];
    const v = (ci, si, service, code, count, o) => Object.assign({
      id: id(), clientId: clients[ci].id, staffId: staff[si].id, service, code, count, sunday: 0, holiday: 0, night: 0,
    }, o);
    const visits = [
      v(0, 0, 'care', '180', 24, { holiday: 1 }), v(2, 0, 'care', '180', 20),
      v(1, 1, 'care', '240', 22, { sunday: 2 }), v(3, 1, 'care', '120', 20),
      v(4, 2, 'care', '180', 22), v(5, 2, 'care', '180', 20, { sunday: 1 }),
      v(6, 3, 'care', '120', 22), v(7, 3, 'care', '180', 22), v(9, 3, 'care', '120', 20), v(8, 2, 'care', '180', 24),
      v(0, 0, 'bath', 'home', 4, { staffId2: staff[1].id }), v(8, 0, 'bath', 'in', 4, { staffId2: staff[1].id }),
      v(10, 5, 'family', '60', 20), v(0, 4, 'nurse', '30', 4), v(1, 4, 'nurse', '30', 4), v(8, 4, 'nurse', '60', 4), v(4, 4, 'nurse', '30', 4),
      v(11, 7, 'care', '180', 21),
    ];
    const months = {};
    const expenses = (extra) => [
      { id: id(), name: '임차료', amount: 700000 }, { id: id(), name: '통신비·전산 사용료', amount: 160000 },
      { id: id(), name: '차량 유지비', amount: 210000 + extra }, { id: id(), name: '소모품·교육비', amount: 90000 },
    ];
    [2, 1, 0].forEach((back, i) => {
      const k = shiftMonth(ym, -back);
      const list = visits.map((x) => Object.assign({}, x, { id: id(), count: Math.max(1, x.count - (x.service === 'care' ? back * 2 : 0)) }));
      months[k] = Object.assign(LTC.emptyMonth(), {
        visits: list, expenses: expenses(i * 15000),
        work: { [staff[6].id]: { ot: 4 + i } },
      });
    });
    return { version: 2, org: { name: '예시방문요양센터', payday: '다음 달 10일', five: true, sundayPremium: true, holidayPay: true, longevityNet: true, target: 5, bizNo: '000-00-00000-0', owner: '예시대표', zip: '00000', address: '예시시 예시구 예시로 1', tel: '000-000-0000', fax: '000-000-0001' }, staff, clients, months, rateOverrides: {}, templates, claimLog: [], sample: true };
  }

  LTC.store = {
    load, save, normalize, id, thisMonth, currentMonth, setMonth, shiftMonth, monthOf, closeMonth, reopenMonth, replaceAll, reset, sample,
    get data() { return data; },
    get lost() { return !!(BIG && BIG.lost); },   // 큰 저장소의 기록을 다 읽지 못했다: 서버에서 다시 받기 전에는 올리지 않는다
  };
})(typeof window !== 'undefined' ? window : globalThis);
