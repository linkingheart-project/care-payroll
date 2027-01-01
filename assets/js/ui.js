/* 모든 페이지가 함께 쓰는 화면 부품: 왼쪽 메뉴, 위쪽 줄(월 선택·제목·버튼), 아래 요약 줄, 띠 그래프, 입력 처리 */
(function () {
  if (/[?&]ver=/.test(location.search)) { const u = new URL(location.href); u.searchParams.delete('ver'); history.replaceState(history.state, '', u.pathname + u.search.replace(/%3A/g, ':') + u.hash); }
  const LTC = window.LTC;
  const store = LTC.store;
  const { fmt, num } = LTC;

  store.load();

  /* 왼쪽 메뉴: 업무가 흐르는 차례대로 여덟 묶음. 묶음을 누르면 제자리에서 펼쳐진다.
     items: [화면, 이름, 점 색(없으면 ''), 같은 메뉴에 묶인 다른 화면들] 또는 작은 제목 글자. 만들지 않은 화면은 넣지 않는다 */
  const PAGES = [
    { group: '수급자', items: [['board?g=c-home', '전체 현황', '', ['board?g=c-flow', 'board?g=c-basic']], ['clients', '수급자 정보', '', ['notes']],
      '이용 시작 전', ['intake', '초기상담', 'consult'], ['board?g=c-docs', '계약·동의서', 'consult', ['board?g=c-guide']], ['board?g=c-assess', '기초평가', 'assess'], ['board?g=c-plan', '급여제공계획', 'plan'],
      '이용 중', ['board?g=c-case', '직원변경·사례관리', 'case'], ['board?g=c-review', '결과평가', 'schedule'],
      '종결', ['board?g=c-end', '종결 관리', 'close'],
      '모아 보기', ['roster', '명단·통계', '']] },
    { group: '직원', items: [['board?g=s-home', '전체 현황', '', ['board?g=s-flow', 'board?g=s-basic']], ['staff', '직원 정보', '', ['snotes']],
      '입사', ['board?g=s-docs', '입사 서류', 'consult'], ['labor', '근로계약', 'consult'],
      '근무 중', ['board?g=s-edu', '교육', 'assess', ['board?g=s-edu2']], ['board?g=s-health', '건강검진', 'plan', ['board?g=s-notes']], ['board?g=s-talk', '직원상담', 'case'], ['board?g=s-griev', '고충처리', 'case'], ['attend?v=plan', '근무일정', 'schedule'], ['attend', '출퇴근·근무일지', 'record'], ['board?g=s-leave', '연차·휴가', 'record'], ['attend?v=holi', '유급휴일 근무', 'record'], ['desk?v=gift', '복지·포상', 'case'],
      '퇴사', ['board?g=s-out', '휴직·퇴사 관리', 'close']] },
    { group: '서비스', items: [['schedule?v=day', '오늘 방문', ''],
      '짜기', ['schedule', '일정 짜기', 'schedule', ['schedule?v=client', 'schedule?v=staff']],
      '기록', ['board?g=c-visit', '급여제공기록', 'record', ['schedule?v=miss', 'schedule?v=record', 'schedule?v=check', 'schedule?v=give', 'schedule?v=hand']], ['weekly', '상태변화기록', 'record', ['board?g=c-weekly']],
      '사회복지사 방문', ['trip?v=home', '가정방문 짜기', 'schedule', ['trip', 'trip?v=month', 'trip?v=log', 'trip?v=block']], ['board?g=c-duty', '업무수행일지·상담', 'case', ['board?g=c-consult']], ['trip?v=ask', '일정 수정 요청', 'schedule']] },
    { group: '급여청구', items: [['billing', '청구 전체 현황', ''],
      '청구와 확인', ['claims', '청구자료 올리기', ''], ['nhis', '공단 자료 올리기', ''], ['billing?v=diff', '일정·청구 비교', ''], ['billing?v=notice', '급여내역 안내', ''], ['services', '서비스 실적', ''],
      '따로 쓰는 급여', ['equip', '복지용구', '']] },
    { group: '본인부담금', items: [['copay', '청구·입금 현황', ''], '청구와 입금', ['copay?v=match', '입금 맞추기', '', ['copay?v=proof']], ['copay?v=unpaid', '미납 관리', ''], ['board?g=c-copay', '수급자별 납부', ''],
      '장부·증명', ['ledger', '대장 조회', ''], ['ledger?v=tax', '의료비공제·납부확인', ''], ['copay?v=calc', '본인부담금 계산', ''], ['ledger?v=year', '연간 현황', '']] },
    { group: '직원 급여', items: [['paynow', '이달 급여 현황', ''],
      '급여 정하기', ['contracts', '급여계약', '', ['pays?v=deal']], ['pays?v=rule', '수당·공제 기준', '', ['guide', 'guide?v=news']], ['work', '근무·수당', ''],
      '지급과 신고', ['payroll', '급여대장', '', ['pays?v=old', 'pays?v=audit']], ['payslip', '임금명세서', ''], ['pays?v=report', '신고 자료', '', ['report', 'tax']],
      '따로 챙기는 돈', ['pays?v=retire', '퇴직적립금', ''], ['pays?v=long', '장기근속장려금', ''], ['pays?v=edu', '보수교육비', ''],
      '센터 살림', ['pays?v=ratio', '인건비 지출내역', ''], ['profit', '수익률', '', ['simulator']], ['expenses', '운영비', '']] },
    { group: '기관 운영', items: [['office', '기관 할 일', '', ['calendar']],
      '기관 자료', ['office?v=info', '기관정보·보험', ''], ['office?v=report', '신고·안전·개인정보', '', ['office?v=safe', 'office?v=priv']], ['desk', '공지·자료실', ''], ['forms', '서식 모음', ''], ['desk?v=goods', '비품', ''], ['desk?v=bath', '목욕장비 소독', ''],
      '회의·인계·예산', ['meetings', '회의록', ''], ['desk?v=hand', '업무 인계', ''], ['budget', '예산·결산', ''],
      '자료 넣기와 보관', ['entry', '자료 입력', ''], ['carefor', '시스템 옮겨 오기', ''], ['access', '직원 계정·권한', ''], ['settings', '설정·백업', ''], ['desk?v=sent', '발송 내역', '']] },
    { group: '평가 준비', items: [['eval', '지표별 현황', ''],
      '서류 확인', ['office?v=client', '수급자 서류', ''], ['office?v=staff', '직원 서류', ''], ['office?v=docs', '기관 서류', ''],
      '자료', ['office?v=pre', '사전 준비자료', ''], ['monitor', '모니터링 자가진단', '']] },
  ];
  /* 메뉴와 단추에 쓰는 선 그림 (24칸 기준) */
  const ICONS = {
    home: '<path d="M4 10.5 12 4l8 6.5V20h-5v-6H9v6H4z"/>',
    note: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M8 11h8M8 15h5"/>',
    people: '<circle cx="9" cy="9" r="3"/><path d="M3.5 19c.6-3 2.8-4.5 5.5-4.5s4.9 1.5 5.5 4.5"/><circle cx="17" cy="8" r="2.3"/><path d="M16 13.6c2.400 0 4 1.3 4.6 3.9"/>',
    person: '<circle cx="11" cy="5.5" r="2.3"/><path d="M11 9v6l-3 5M11 15l3 5M11 11l4 2.5M17 12v8"/>',
    upload: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M12 17v-6M9.5 13.5 12 11l2.5 2.5"/>',
    pay: '<rect x="3" y="6" width="18" height="11" rx="2"/><circle cx="12" cy="11.5" r="2.5"/><path d="M6 20h12"/>',
    table: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 9.5h16M10 9.5V20"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 7 8.5 6 8.5-6M14.5 16l2 2 3.5-3.5"/>',
    shield: '<path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6z"/><path d="m9 12 2.2 2.2L15 10.5"/>',
    doc: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
    wallet: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M15 12.5h6M17 12.5h.01"/>',
    pie: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5V12h8.5"/>',
    edit: '<path d="M14 3H6v18h7"/><path d="M14 3l4 4v3M14 3v4h4"/><path d="m13.5 19.5 1-3 5-5 2 2-5 5z"/>',
    rule: '<path d="M3 7h8M3 12h8M3 17h8"/><path d="m14 7 2 2 4-4M15 14l5 5M20 14l-5 5"/>',
    tune: '<path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="17" r="2"/>',
    upload: '<path d="M12 15V4M7.5 8.500 12 4l4.5 4.500M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/>',
    lock: '<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7.5a4 4 0 0 1 8 0V10"/><circle cx="12" cy="15" r="1.3"/>',
    trend: '<path d="m4 16 5-5 4 3 7-7"/><path d="M15 7h5v5"/>',
    send: '<path d="m4 4 17 8-17 8 3-8z"/><path d="M7 12h8"/>',
    calc: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01"/>',
    next: '<path d="m9 6 6 6-6 6"/>',
  };
  const icon = (name, cls) => `<svg class="ic${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONS[name] || ''}</svg>`;

  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (s) => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, (c) => ESC[c]);
  const won = (n) => fmt(Math.round(n)) + '원';
  const pct = (n, d) => (n === null || !Number.isFinite(n) ? '–' : (n * 100).toFixed(d === undefined ? 1 : d) + '%');
  const today = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  const monthLabel = (ym) => Number(ym.slice(0, 4)) + '년 ' + Number(ym.slice(5, 7)) + '월';
  const href = (page) => (page === 'index' ? './' : page.includes('?') ? page.replace('?', '.html?') : page + '.html');
  const here = document.body.dataset.page;
  const hereQ = here + ((/[?&](view=table|mode=table|many=1)/.exec(location.search) || [])[1] ? '?' + /[?&](view=table|mode=table|many=1)/.exec(location.search)[1] : ''); // 같은 화면을 다른 모습으로 여는 메뉴
  const VQ = /[?&](v=(?:plan|holi|hand|goods|bath|gift|sent|day|client|staff|home|month|block|log|ask|record|miss|give|check|diff|notice|match|proof|unpaid|calc|tax|year|retire|long|edu|ratio|report|safe|priv|rule|old|deal|audit|info|docs|pre|news))\b/.exec(location.search); // 한 쪽에 여러 화면이 있는 것
  const hereG = here === 'board' ? `board?g=${(/[?&]g=([cs]-[a-z0-9]+)/.exec(location.search) || [])[1] || 'c-home'}` : here + (['schedule', 'trip', 'billing', 'copay', 'ledger', 'pays', 'office', 'attend', 'desk', 'guide'].includes(here) && VQ ? '?' + VQ[1] : '');
  // 지금 보는 화면이 이 메뉴인가. 여러 명을 표로 넣는 화면은 '자료 입력'에 속한다
  const isHere = ([id, , , also]) => (hereQ !== here ? id === 'entry' : id === hereG || (also || []).includes(hereG));
  /* 직원 계정: 메뉴마다 안 보임(0)·보기(1)·고치기(2). 대표 계정은 모두 2. 실제로 가리고 막는 일은 서버가 한다(roles.js) */
  const MENU = ['client', 'staff', 'plan', 'claim', 'copay', 'pay', 'office', 'eval'], OWNER = ['entry', 'carefor', 'access', 'settings']; // OWNER: 대표 계정에만 있는 화면(설정은 '내 계정'으로 따로 연다)
  const NEEDPAY = ['labor', 'budget']; // 직원마다의 급여가 들어 있어 '직원 급여'를 볼 수 있을 때만 여는 화면
  const me = () => (LTC.cloud && LTC.cloud.state.member) || null, level = (i) => { const m = me(); return m ? Number((m.perm || {})[MENU[i]] || 0) : 2; };
  // 세부 메뉴의 권한. 같은 메뉴에 묶인 다른 화면(also)은 그 메뉴를 따른다
  const lvl = (id) => { const m = me(); if (!m) return 2; const i = PAGES.findIndex((g) => g.items.some((x) => Array.isArray(x) && (x[0] === id || (x[3] || []).includes(id)))); if (i < 0) return 2; const it = PAGES[i].items.find((x) => Array.isArray(x) && (x[0] === id || (x[3] || []).includes(id))); return OWNER.includes(it[0]) ? 0 : LTC.roles.subLevel(m.perm, it[0], MENU[i]); };
  const itemsOf = (g) => (!me() ? g.items : g.items.filter((x) => !Array.isArray(x) || lvl(x[0]) > 0)).filter((x, n, l) => Array.isArray(x) || Array.isArray(l[n + 1]));
  // 이 화면으로 갈 수 있는지, 달 안의 이 자료가 보이는지. 안 보이는 자료로 '빠졌다'고 알리지 않게 쓴다
  const canOpen = (id) => { if (me() && !level(5) && NEEDPAY.includes(id.split('?')[0])) return false; const i = PAGES.findIndex((g) => g.items.some((x) => Array.isArray(x) && (x[0] === id || (x[3] || []).includes(id)))); return !me() || i < 0 || itemsOf(PAGES[i], i).some((x) => Array.isArray(x) && (x[0] === id || (x[3] || []).includes(id))); };
  const mayMonth = (k) => !me() || LTC.roles.can(me().perm, LTC.roles.RULES.month[k].see, 1);
  const hereItem = PAGES.reduce((a, g) => a || g.items.find((x) => Array.isArray(x) && isHere(x)), null);
  const filePage = location.protocol === 'file:';
  if (/[?&]embed=1/.test(location.search)) document.body.classList.add('embed'); // 다른 화면 안에 떠 있는 창으로 열릴 때
  /* 떠 있는 창 안을 누르고 있으면 Esc가 바깥 창에 닿지 않는다: 안에 열린 창이 없을 때 바깥 창의 닫기를 대신 누른다 */
  if (document.body.classList.contains('embed') && window.parent !== window) document.addEventListener('keydown', (e) => { if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing || document.querySelector('dialog[open], details.helpd[open]')) return; try { const d = Array.from(window.parent.document.querySelectorAll('dialog[open]')).pop(), b = d && d.querySelector('#bd-close, [data-upclose]'); if (b) b.click(); } catch (err) { /* 다른 주소의 화면 */ } });
  const RELEASE = '0.55.4'; // 출시노트의 맨 위 번호(releases.js)와 같게
  const verOf = () => (/ui\.js\?v=(\w+)/.exec((document.querySelector('script[src*="ui.js?v="]') || {}).src || '') || [])[1] || '';
  const newest = () => { let kept = ''; try { kept = localStorage.getItem('ltc-ver') || ''; } catch (e) { /* 저장 못 하는 브라우저 */ } const n = [verOf(), LTC.NEWEST || '', kept].sort((a, b) => Number(a || 0) - Number(b || 0)).pop(); if (n && n !== kept) try { localStorage.setItem('ltc-ver', n); } catch (e) { /* 위와 같음 */ } return n; };
  const link = (page) => (page === 'index' && filePage ? 'index.html' : href(page));

  const $ = (sel, el) => (el || document).querySelector(sel);
  const $$ = (sel, el) => Array.from((el || document).querySelectorAll(sel));

  const FIRST_MONTH = '2022-01';
  let ym = store.currentMonth();
  let renderPage = () => {};

  /* 확인할 일을 어느 화면에서 고치는지. 문구로 가른다 */
  const FIX = [
    ['copay?v=match', /입금 맞추기에서 확인/],
    ['staff', /실업급여 제외|보험이 빠져|빠져 있습니다|주 소정근로시간|퇴사일을 넣/],
    ['contracts', /급여계약|계약에 금액|최저임금|급여가 빠졌/],
    ['clients', /등급이 비어|본인부담 구분이 비어/],
    ['services', /월 한도액을|방문 실적|가산 횟수|가족요양 60분은|방문목욕은 2인/],
    ['work', /공제할 금액|연차를 넣|휴일수당을 넣지/],
  ];
  const FIX_LABEL = { 'copay?v=match': '입금 맞추기에서 확인하기', staff: '직원에서 고치기', contracts: '급여계약에서 고치기', clients: '수급자에서 고치기', services: '서비스 실적에서 고치기', work: '근무·수당에서 고치기', report: '신고서 만들기' };
  const pageOf = (w) => (w.tag === '신고' ? 'report' : (FIX.find(([, re]) => re.test(w.text)) || [''])[0]);
  // 메뉴마다 남은 일: error가 있으면 '수정 필요', 확인할 것만 있으면 '확인 필요'
  function todoByPage() {
    const out = {};
    try {
      monthNow().warnings.forEach((w) => {
        const p = pageOf(w);
        if (!p || (!level(5) && ['staff', 'contracts', 'work', 'report'].includes(p))) return; // 급여를 볼 수 없는 계정에는 급여 자료가 비어 와서, 빠졌다는 알림이 맞지 않는다
        const x = out[p] = out[p] || { n: 0, error: false };
        x.n += 1; x.error = x.error || w.level === 'error';
      });
    } catch (err) { /* 메뉴는 표시 없이 그린다 */ }
    return out;
  }

  /* ---------- 왼쪽 메뉴, 위쪽 줄, 아래 요약 줄 ---------- */
  /* 달라진 곳만 고친다. 통째로 다시 그리면 메뉴가 깜박인다 */
  function paintRail(html) {
    const t = document.createElement('template'); t.innerHTML = html; const keep = (n) => n.nodeType === 1 || n.textContent.trim();
    const same = (a, b) => {
      if (a.isEqualNode(b)) return; if (a.id === 'railsave') return;
      const x = Array.from(a.childNodes).filter(keep), y = Array.from(b.childNodes).filter(keep); if (a.nodeName !== b.nodeName || a.nodeType === 3 || x.length !== y.length || (a.className !== undefined && a.classList && b.classList && a.classList[0] !== b.classList[0])) { if (a.nodeType === 11 || a.id === 'rail') a.replaceChildren(...Array.from(b.childNodes)); else a.replaceWith(b); return; }
      if (a.nodeType === 1 && a.id !== 'rail') { Array.from(a.attributes).forEach((k) => { if (!b.hasAttribute(k.name)) a.removeAttribute(k.name); }); Array.from(b.attributes).forEach((k) => { if (a.getAttribute(k.name) !== k.value) a.setAttribute(k.name, k.value); }); }
      x.forEach((n, i) => same(n, y[i]));
    };
    const rail = $('#rail'), x = Array.from(rail.childNodes).filter(keep), y = Array.from(t.content.childNodes).filter(keep); if (x.length !== y.length) rail.replaceChildren(t.content); else x.forEach((n, i) => same(n, y[i]));
  }
  /* 접은 메뉴: 아이콘만 남기고, 아이콘에 마우스를 올리면 세부 메뉴가 옆에 뜬다. 접었는지는 이 컴퓨터에 남긴다 */
  const wide = window.matchMedia('(min-width: 1024px)'), mini = () => wide.matches && document.documentElement.classList.contains('rail-mini');
  const RSVG = [   // 큰 메뉴 차례대로
    '<circle cx="9.5" cy="7" r="3"/><path d="M4.5 20v-2.5a4.5 4.5 0 0 1 9 0V20"/><path d="M19.5 11.5a2 2 0 0 0-4 0V20"/>',
    '<circle cx="9" cy="7.5" r="3"/><path d="M3.5 20v-2a4.5 4.5 0 0 1 9 0v2"/><circle cx="16.5" cy="8.5" r="2.25"/><path d="M15 13.75a3.75 3.75 0 0 1 5.5 3.3V20"/>',
    '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><line x1="8" y1="3" x2="8" y2="7"/><line x1="16" y1="3" x2="16" y2="7"/><line x1="3.5" y1="10" x2="20.5" y2="10"/><path d="m9 15 2 2 4-4"/>',
    '<path d="M13 20H6.5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2H14l4 4v3.5"/><path d="M14 4v4h4"/><line x1="8" y1="12" x2="13.5" y2="12"/><line x1="8" y1="15.5" x2="11.5" y2="15.5"/><path d="M14.5 18.5 20 13"/><path d="M16 13h4v4"/>',
    '<rect x="3.5" y="6.5" width="17" height="13" rx="2.5"/><path d="M16 11h4.5v4H16a2 2 0 0 1 0-4Z"/><path d="M6.5 6.5l10-2.5a1.5 1.5 0 0 1 1.8 1.5v1"/>',
    '<ellipse cx="12" cy="7" rx="6.5" ry="2.75"/><path d="M5.5 7v4.5c0 1.52 2.91 2.75 6.5 2.75s6.5-1.23 6.5-2.75V7"/><path d="M5.5 11.5V16c0 1.52 2.91 2.75 6.5 2.75s6.5-1.23 6.5-2.75v-4.5"/>',
    '<path d="M4.5 20.5h15"/><path d="M6 20.5V5.5a1.5 1.5 0 0 1 1.5-1.5h9A1.5 1.5 0 0 1 18 5.5v15"/><line x1="9.5" y1="8.5" x2="10.5" y2="8.5"/><line x1="13.5" y1="8.5" x2="14.5" y2="8.5"/><line x1="9.5" y1="12.5" x2="10.5" y2="12.5"/><line x1="13.5" y1="12.5" x2="14.5" y2="12.5"/><path d="M10 20.5v-4h4v4"/>',
    '<rect x="8.5" y="3" width="7" height="3.5" rx="1"/><path d="M8.5 5H6.5a2 2 0 0 0-2 2v11.5a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><path d="m8.5 11.5 1.5 1.5 3-3"/><line x1="14.5" y1="11.5" x2="16" y2="11.5"/><path d="m8.5 16 1.5 1.5 3-3"/><line x1="14.5" y1="16" x2="16" y2="16"/>',
  ];
  let pop = -1, popT = 0;
  function popPlace() {
    const b = pop >= 0 && $(`#rail .rbtn[data-rail="${pop}"]`), f = b && $('#' + b.getAttribute('aria-controls')); if (!f || f.hidden) return;
    const z = zoomOf(b), top = b.getBoundingClientRect().top, h = f.getBoundingClientRect().height;
    f.style.left = `${($('#rail').getBoundingClientRect().right + 6) / z}px`; f.style.top = `${Math.max(8, Math.min(top - 4, window.innerHeight - h - 8)) / z}px`;
  }
  function popSet(i) {
    clearTimeout(popT); pop = i;
    $$('#rail .rbtn').forEach((b) => { const on = Number(b.dataset.rail) === i; b.setAttribute('aria-expanded', String(on)); $('#' + b.getAttribute('aria-controls')).hidden = !on; }); popPlace();
  }
  function railBind() {
    const rail = $('#rail'), later = (i, ms) => { clearTimeout(popT); popT = setTimeout(() => popSet(i), ms); };
    rail.addEventListener('pointerover', (e) => { if (!mini() || e.pointerType === 'touch') return; const g = e.target.closest('.rgroup'), i = g ? Number(g.querySelector('.rbtn').dataset.rail) : -1; if (i === pop) { clearTimeout(popT); return; } later(i, pop >= 0 ? 140 : 80); });
    rail.addEventListener('pointerleave', (e) => { if (mini() && e.pointerType !== 'touch') later(-1, 260); });
    rail.addEventListener('focusout', (e) => { if (mini() && pop >= 0 && e.relatedTarget && !rail.contains(e.relatedTarget)) popSet(-1); });
    document.addEventListener('pointerdown', (e) => { if (mini() && pop >= 0 && !rail.contains(e.target)) popSet(-1); }, true);
    document.addEventListener('keydown', (e) => { if (e.key !== 'Escape' || !mini() || pop < 0) return; const b = $(`#rail .rbtn[data-rail="${pop}"]`), back = rail.contains(document.activeElement); popSet(-1); if (back && b) b.focus(); });
    document.addEventListener('click', (e) => {
      if (!(e.target.closest && e.target.closest('#railmini'))) return; const on = !mini(); clearTimeout(popT); pop = -1;
      document.documentElement.classList.toggle('rail-mini', on); try { localStorage.setItem('ltc-rail', on ? 'mini' : ''); } catch (err) { /* 저장 못 하는 브라우저 */ }
      renderRail(); window.dispatchEvent(new Event('resize'));
    });
    wide.addEventListener('change', () => { pop = -1; renderRail(); });
  }
  /* 스크롤 막대 색: 설정의 '화면 모양'에서 고른 색. 서버에 저장한 값을 모든 화면에 쓴다 */
  const BAR = '#dc8384', barColor = () => { const c = ((store.data.look || {}).bar || {}).color; return /^#[0-9a-f]{6}$/.test(c || '') ? c : BAR; };
  /* 디자인 설정: 대표 색·바탕·모서리·줄 높이·스크롤은 모든 화면에, 크기와 여백은 모니터마다(화면 크기별로) 서버에 저장한다.
     밝은 색을 고르면 그 위의 글자는 진한 색으로 바뀌고, 글자·선은 읽히는 진하기로 맞춘다. 인쇄물과 상태 색(할 것·지남·미납)은 바꾸지 않는다. 색 이름표는 tint.py가 적는다 */
  const TINTS = '14395b 154d7f 154e9e 17304e 174a8c 1c4f9c 1c62a0 1c62c4 1d4ed8 1f5480 4f86d0 6f9fe3 7ea7e2 8aa9e0 8bb0e6 8fa8cb 8fb2e2 8fc3ec 9dbcec 9dbdeb a9c2e6 a9c3e8 a9c5ee b9c7f0 b9cfee bcd2f0 c3d3ea c3d5ee c9d5e6 c9d6e8 c9d6ea c9dbf5 d0daea d5e2f4 d5e2f5 dbe4f0 dbe7f6 dbe7f8 dbe7f9 dbe9f6 dce5f3 dce8f8 dfe6f0 e2eefa e3e9f2 e3ebf6 e3ecf6 e3ecfb e4ebf5 e5ecf6 e6eef6 e6f0fb e7eef8 e7f0f9 e8eef7 e8eef8 e8f0fb e9eff8 e9f0f8 e9f0f9 eaf0f8 eaf1fb edf2f9 edf4fd eef2f8 eef2fd eef3fa eef4fc eff5ff f0f4fa f0f5fd f0f6fd f1f5f9 f1f5fa f1f5fb f1f6fd f2f5fa f2f6fc f2f7fd f3f7fd f4f8fd f4f8fe f5f8fd f5f8ff f7faff';
  const EDGES = '17304e 1c62c4 3d9be0';
  const FILLS = '17304e 174f9f 1c5cba 1c62c4 223e76 2c72d2 4a8ae0 6f9bd8';
  const MAIN = '#1c62c4', GROUND = '#f1f4f8', isHex = (c) => /^#[0-9a-f]{6}$/.test(c || '');
  const lch = (h) => { const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }), l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b), x = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, y = .0259040371 * l + .7827717662 * m - .808675766 * s; return [.2104542553 * l + .793617785 * m - .0040720468 * s, Math.hypot(x, y), Math.atan2(y, x) * 180 / Math.PI]; };
  const rgbOf = (L, C, H) => { const a = C * Math.cos(H * Math.PI / 180), b = C * Math.sin(H * Math.PI / 180), l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3; return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s]; };
  const unlch = (L, C, H) => { let v = rgbOf(L, C, H); for (let i = 0; i < 40 && v.some((x) => x < -.0005 || x > 1.0005); i += 1) { C *= .94; v = rgbOf(L, C, H); } return `#${v.map((x) => { const q = Math.min(1, Math.max(0, x)); return Math.round(255 * (q <= .0031308 ? 12.92 * q : 1.055 * q ** (1 / 2.4) - .055)).toString(16).padStart(2, '0'); }).join('')}`; };
  const contrast = (a, b) => { const l = (h) => [1, 3, 5].reduce((n, i, j) => { const x = parseInt(h.slice(i, i + 2), 16) / 255; return n + [.2126, .7152, .0722][j] * (x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); }, 0), x = l(a), y = l(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const onOf = (c) => (contrast('#ffffff', c) >= 4.2 ? '#ffffff' : '#111827');   // 그 색 위에 얹을 글자색
  const screenKey = () => `${window.screen.width}x${window.screen.height}`;
  const lookNow = () => { const s = look('skin'), z = look('size')[screenKey()] || {}; return { main: isHex(s.main) ? s.main : MAIN, bg: isHex(s.bg) ? s.bg : GROUND, bar: barColor(), round: s.round || '', row: s.row || '', thick: s.thick || '', rest: s.rest || '', zoom: Number(z.zoom) || 0, edge: z.edge || '' }; };
  function lookCss(k) {
    const v = [`--sb1:${k.bar}`];
    if (k.main !== MAIN) {
      const [bL, bC, bH] = lch(MAIN), [L, C, H] = lch(k.main), r = C < .025 ? C / bC : Math.min(1.15, Math.max(.7, C / bC)), hue = (tH) => H + (tH - bH) * .5, pale = C < .025 ? r : 1.5, on = onOf(k.main), deep = (n) => { let l = L; while (contrast('#ffffff', unlch(l, bC * r, H)) < n) l -= .01; return l; }, ink = deep(5.2), rim = deep(2.6);   // 글자와 선은 흰 바탕에서 읽히는 진하기까지만 밝게
      TINTS.split(' ').forEach((t) => { const [tL, tC, tH] = lch(`#${t}`); v.push(`--t${t}:${unlch(tL > .72 ? tL : Math.max(.2, tL + (ink - bL) * (tL > .4 ? 1 : .4)), tC * (tL > .72 ? pale : r), hue(tH))}`); });
      EDGES.split(' ').forEach((t) => { const [tL, tC, tH] = lch(`#${t}`); v.push(`--e${t}:${unlch(Math.max(.2, rim + (tL - bL) * .7), tC * r, hue(tH))}`); });
      FILLS.split(' ').forEach((t) => { const [tL, , tH] = lch(`#${t}`); v.push(`--f${t}:${`#${t}` === MAIN ? k.main : unlch(Math.min(.95, Math.max(.2, L + (on === '#ffffff' ? tL - bL : Math.abs(tL - bL)) * .7)), C, hue(tH))}`); });
      v.push(`--fm:${k.main}`, `--on:${on}`);
    }
    if (k.bg !== GROUND) v.push(`--bg0:${k.bg}`);
    if (k.round) v.push(`--rf:${k.round === 'sharp' ? .3 : 1.6}`);
    if (k.thick) v.push(`--sbb:${k.thick === 'thin' ? 4.5 : 2.5}px`);
    let css = `:root{${v.join(';')}}`; const B = 'body:not(.embed):not(.solo)';
    if (k.rest === 'hide') css += ':root,.sb-demo{--sb0:transparent}';
    if (k.row === 'wide') css += '@media (min-width:761px){#app .scroll>table:not(.form)>tbody>tr,#app table.bd>tbody>tr{height:44px}#app .pv .pv-row{min-height:44px}}';
    if (k.edge === 'narrow') css += `@media (min-width:1024px){${B}{--gap:12px;--side:12px;padding:var(--gap) var(--side)}}`;
    if (k.edge === 'wide') css += `@media (min-width:1700px){${B}{--side:120px}}`;
    if (k.zoom) css += `@media (min-width:${Math.max(1024, Math.ceil(1240 * k.zoom))}px){${B}{--zm:${k.zoom};--page:calc((100vh - var(--gap) - var(--gap)) / var(--zm));grid-template-columns:calc(222px * var(--zm)) minmax(0,1fr)}${B}>#rail,${B}>main{zoom:var(--zm)}${B}>#rail{top:calc(var(--gap) / var(--zm))}${B}>main dialog,${B}>main .fl-memo{zoom:calc(1 / var(--zm))}}`;
    return `@media screen{${css}}`;
  }
  // 저장한 모양을 화면에 쓰고, 다음 화면이 처음부터 그 모양으로 나오게 이 브라우저에도 적어 둔다(rail0.js가 읽는다)
  function putLook(k) { const css = lookCss(k || lookNow()); let s = document.getElementById('ltc-look'); if (!s) { s = document.createElement('style'); s.id = 'ltc-look'; document.head.appendChild(s); } if (s.textContent !== css) s.textContent = css; if (!k) try { if (localStorage.getItem('ltc-look') !== css) localStorage.setItem('ltc-look', css); } catch (e) { /* 저장 못 하는 브라우저 */ } }
  function saveLook(k) {
    const all = Object.assign({}, store.data.look), skin = {}, size = Object.assign({}, all.size), z = {};
    if (k.main !== MAIN) skin.main = k.main; if (k.bg !== GROUND) skin.bg = k.bg; ['round', 'row', 'thick', 'rest'].forEach((f) => { if (k[f]) skin[f] = k[f]; }); if (k.zoom) z.zoom = k.zoom; if (k.edge) z.edge = k.edge;
    if (Object.keys(z).length) size[screenKey()] = z; else delete size[screenKey()];
    all.skin = skin; all.size = size; all.bar = Object.assign({}, all.bar, { color: k.bar }); store.data.look = all; store.save(); putLook();
  }
  function renderRail() {
    putLook();
    document.body.classList.toggle('member', !!me()); // 직원과 수급자를 지우는 단추는 대표 계정에만 보인다
    const todo = todoByPage();
    const flag = (id) => (todo[id] ? `<span class="fix ${todo[id].error ? 'err' : 'ok'}">${todo[id].error ? '수정' : '확인'}<span class="sr"> 필요</span> ${todo[id].n}</span>` : '');
    paintRail(`
      <a class="brand" href="${link('index')}" title="홈으로"${here === 'index' ? ' aria-current="page"' : ''}><img src="assets/logo.png" alt="" width="33" height="32"><span><strong>마음이음</strong><small>${esc(store.data.org.name || '장기요양기관 통합관리')}</small></span></a>
      <button type="button" id="railmini" aria-pressed="${mini()}" title="${mini() ? '메뉴 펼치기' : '메뉴 접기'}" aria-label="${mini() ? '메뉴 펼치기' : '메뉴 접기'}"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="3"/><line x1="8.5" y1="7.5" x2="8.5" y2="16.5"/></svg></button>
      <nav aria-label="주 메뉴">
        ${PAGES.map((g, i) => {
          const items = itemsOf(g, i); if (!items.length) return '';
          const ids = items.filter(Array.isArray).reduce((a, [id, , , also]) => a.concat(id, also || []), []);
          const see = !!me() && items.every((x) => !Array.isArray(x) || lvl(x[0]) < 2), n = see ? 0 : ids.reduce((s, id) => s + (todo[id] ? todo[id].n : 0), 0), err = ids.some((id) => todo[id] && todo[id].error), on = items.some((x) => Array.isArray(x) && isHere(x));
          // 번호는 메뉴가 가려져도 바뀌지 않게 전체 메뉴에서의 차례로 매긴다
          const nos = g.items.filter(Array.isArray);
          return `<div class="rgroup${on ? ' on' : ''}"><button type="button" class="rbtn" data-rail="${i}" aria-expanded="${mini() ? pop === i : on}" aria-controls="fly${i}"${on ? ' aria-current="true"' : ''}><i class="ric" aria-hidden="true"><svg viewBox="0 0 24 24">${RSVG[i]}</svg></i><span><i class="rno">${i + 1}.</i>${g.group}</span>${see ? '<i class="rsee">읽기만</i>' : ''}${n ? `<b class="rn${err ? ' err' : ''}">${n}<span class="sr">건 남음</span></b>` : ''}<i class="rgo" aria-hidden="true"></i></button>
          <div class="tabs fly" id="fly${i}" data-name="${i + 1}. ${g.group}"${(mini() ? pop === i : on) ? '' : ' hidden'}>${items.map((x) => {
            if (!Array.isArray(x)) return `<p>${x}</p>`;
            const [id, label, dot, also] = x, no = nos.indexOf(x) + 1;
            return `<a href="${link(id)}"${isHere(x) ? ' aria-current="page"' : ''}>${dot ? `<i class="mdot d-${dot}"></i>` : ''}<span><i class="rno">${i + 1}-${no}</i>${label}</span>${me() && !see && lvl(id) === 1 ? '<i class="rsee">읽기만</i>' : ''}${flag(id)}${(also || []).map(flag).join('')}</a>`;
          }).join('')}</div></div>`;
        }).join('')}
      </nav>
      <div class="railfoot">${me() ? `<a class="railme" href="settings.html"${here === 'settings' ? ' aria-current="page"' : ''}>${esc(me().name || '직원')} · 내 계정</a>` : ''}<div class="railbot"><small id="railsave"></small>${level(6) ? `<a class="railver" href="${link(`desk?open=rel:${RELEASE}`)}" title="출시노트 보기">v${RELEASE}</a>` : `<span class="railver">v${RELEASE}</span>`}</div></div>`);
    railSave(); showHere(); if (mini()) popPlace();
  }
  if ($('#rail')) railBind();
  // 왼쪽 메뉴 아래에 서버에 저장한 때를 적는다
  /* 낮은 화면에서 지금 보는 메뉴가 가려져 있으면 보이는 데까지 메뉴를 올린다 */
  const zoomOf = (e) => (e && e.currentCSSZoom) || 1;   // 화면을 95%로 줄여 보일 때, 잰 길이(화면 px)를 적을 길이로 바꾸는 값
  function showHere() {
    const a = $('#rail .fly a[aria-current="page"]'); if (!a || !a.offsetParent) return;
    for (let p = a.parentElement; p && p.id !== 'rail'; p = p.parentElement) { const over = a.getBoundingClientRect().bottom + 6 - p.getBoundingClientRect().bottom; if (p.scrollHeight > p.clientHeight + 1 && over > 0 && /auto|scroll/.test(getComputedStyle(p).overflowY)) { p.scrollTop += over / zoomOf(p); return; } }
  }
  function railSave() {
    const el = $('#railsave'), foot = el && el.closest('.railfoot'), row = el && el.parentElement, c = LTC.cloud;
    if (!el) return;
    const add = foot.querySelector('#railnew'), old = !!(LTC.NEWEST && verOf() && LTC.NEWEST !== verOf()); if (old && !add) row.insertAdjacentHTML('afterend', '<button type="button" id="railnew" title="새 화면이 나왔습니다. 눌러서 바꾸기">새 화면이 나왔습니다<span>눌러서 바꾸기</span></button>'); else if (!old && add) add.remove();
    const gap = foot.querySelector('#raillost'), lost = !!(LTC.big && LTC.big.lost && !(LTC.cloud && LTC.cloud.state.on)); if (lost && !gap) row.insertAdjacentHTML('afterend', `<a id="raillost" title="기록 일부를 읽지 못했습니다" href="${link('settings')}">기록 일부를 읽지 못했습니다<span>로그인하면 서버에서 다시 받습니다</span></a>`); else if (!lost && gap) gap.remove();
    const s = c ? c.state : null, d = s && s.at ? new Date(s.at) : null;
    const two = (v) => String(v).padStart(2, '0');
    // 서버에 다 올라갔을 때만 '서버 저장'이라고 적는다. 못 올렸으면 빨갛게 알리고, 누르면 다시 올린다
    const bad = !s || store.data.sample || window.LTC_PRACTICE_ON ? '' : s.expired ? '서버 로그인이 끝났습니다' : !s.on ? '서버에 저장하지 않는 중' : s.pending ? '서버 자료와 다릅니다' : s.full ? '서버 저장 한도를 넘었습니다' : s.error ? '서버에 올리지 못했습니다' : '';
    foot.classList.toggle('bad', !!bad);
    if (bad) { el.innerHTML = `<button type="button" id="railfix" title="${bad}"><b>${bad}</b><span>${s.on && !s.pending ? (s.busy ? '다시 올리는 중' : s.full ? '이 컴퓨터에만 저장됨' : '눌러서 다시 올리기') : s.on ? '눌러서 고르기' : '눌러서 로그인'}</span></button>`; return; }
    el.textContent = window.LTC_PRACTICE_ON ? '연습용 자료' : store.data.sample ? '예시 자료' : s && (s.dirty || s.busy) ? '서버에 올리는 중' : !d || Number.isNaN(d.getTime()) ? '서버 저장 준비 중'
      : '서버 저장 ' + (d.toDateString() === new Date().toDateString() ? '' : (d.getMonth() + 1) + '/' + d.getDate() + ' ') + two(d.getHours()) + ':' + two(d.getMinutes());
  }
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('#railnew')) { const u = new URL(location.href); u.searchParams.set('ver', `${LTC.NEWEST}-${Date.now()}`); location.href = u.href; } });
  document.addEventListener('ltc-saving', () => { railSave(); saveCard(); });
  /* 저장하는 동안 오른쪽 아래에 어디까지 올렸는지 보여 준다. 다 올리면 잠깐 알리고 사라지고, 못 올리면 까닭과 '다시 저장'을 남긴다 */
  const SC = { since: 0, idle: 0, hide: 0, tick: 0, shut: '', key: '' };
  const quietFull = (set) => { try { if (set) sessionStorage.setItem('ltc-full', String(Date.now())); return Date.now() - Number(sessionStorage.getItem('ltc-full') || 0) < 1800000; } catch (e) { return false; } };   // 한도 알림을 닫으면 30분 동안은 화면을 옮겨도 다시 띄우지 않는다(왼쪽 아래 표시는 남는다)
  function saveCard() {
    const c = LTC.cloud, s = c && !store.data.sample ? c.state : null, now = Date.now(); let el = $('#savecard'); const off = () => { clearInterval(SC.tick); SC.tick = 0; SC.key = ''; if (el) { if (el.hidePopover && el.matches(':popover-open')) el.hidePopover(); el.hidden = true; } };
    if (!s || !s.on || s.pending || s.expired) { SC.since = 0; off(); return; }
    const work = s.busy || (s.dirty && !s.error), bad = !work && s.dirty && !!s.error; let kind = '', head = '', sub = '', bar = null;
    if (work) {
      if (!SC.since) SC.since = now; if (s.busy) SC.idle = 0; else if (!SC.idle) SC.idle = now; clearTimeout(SC.hide); SC.hide = 0; if (!SC.tick) SC.tick = setInterval(saveCard, 500);
      if (SC.shut && s.error) return; if (now - SC.since < 250) return;   // 닫아 둔 알림은 저절로 다시 해 보는 동안 다시 띄우지 않는다
      const sec = Math.floor((now - SC.since) / 1000), late = !s.busy && SC.idle && now - SC.idle > 5000, p = s.step; kind = 'on'; head = late ? '저장을 기다리는 중' : '서버에 저장하는 중';
      sub = late ? '고치던 창을 닫으면 1분 안에 이어서 올립니다.' : p && p.of > 1 ? `${p.of}묶음 중 ${p.n}번째 올리는 중` : '고친 내용 올리는 중'; if (!late && sec >= 3) sub += ` · ${sec}초째`; if (!late && sec >= 6) sub += '<br>이 컴퓨터에는 이미 저장했습니다.'; bar = p && p.of > 1 ? Math.round((p.n - 1) / p.of * 100) : -1;
    } else if (bad) { SC.since = 0; clearInterval(SC.tick); SC.tick = 0; if (SC.shut === s.error || (s.full && quietFull())) { off(); return; } kind = 'bad'; head = s.full ? '서버 저장 한도를 넘었습니다' : '서버에 저장하지 못했습니다'; sub = s.full ? esc(s.error) : `${esc(s.error)}<br>이 컴퓨터에는 저장했습니다.`; } else {
      const was = SC.since; SC.since = 0; SC.shut = ''; clearInterval(SC.tick); SC.tick = 0; if (SC.hide) return; if (!was && !(el && !el.hidden)) return; kind = 'ok'; head = '서버에 저장했습니다'; const d = new Date(s.at); sub = Number.isNaN(d.getTime()) ? '' : `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; SC.hide = setTimeout(() => { SC.hide = 0; el = $('#savecard'); off(); }, 2000);
    }
    if (!el) { el = document.createElement('div'); el.id = 'savecard'; el.setAttribute('role', 'status'); el.setAttribute('popover', 'manual'); document.body.appendChild(el); }
    const top = $$('dialog[open]').length, key = kind + top, html = `<i class="sc-i" aria-hidden="true"></i><div><b>${head}</b>${sub ? `<span>${sub}</span>` : ''}${bar === null ? '' : `<div class="sc-bar${bar < 0 ? ' run' : ''}"><i style="width:${bar < 0 ? 35 : Math.max(6, bar)}%"></i></div>`}${kind === 'bad' ? `<p>${s.full ? '<button type="button" class="btn main" data-save="copy">백업 받기</button>' : ''}<button type="button" class="btn${s.full ? '' : ' main'}" data-save="again">다시 저장</button><button type="button" class="btn" data-save="shut">닫기</button></p>` : ''}</div>`;
    el.className = kind; if (el.dataset.h !== html) { if (kind === 'on' && SC.key === key && el.querySelector('.sc-bar') && el.querySelector('span')) { el.querySelector('b').textContent = head; el.querySelector('span').innerHTML = sub; const b = el.querySelector('.sc-bar'); b.className = `sc-bar${bar < 0 ? ' run' : ''}`; b.firstChild.style.width = `${bar < 0 ? 35 : Math.max(6, bar)}%`; } else el.innerHTML = html; el.dataset.h = html; }
    if (el.hidden || SC.key !== key) { el.hidden = false; if (el.showPopover) { try { if (el.matches(':popover-open')) el.hidePopover(); el.showPopover(); } catch (e) { /* 띄우기를 모르는 브라우저에서는 그냥 붙여 둔다 */ } } } SC.key = key;   // 창이 새로 열리면 그 위로 다시 올린다
  }
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-save]'); if (!b) return; if (b.dataset.save === 'shut') { SC.shut = LTC.cloud.state.error; if (LTC.cloud.state.full) quietFull(true); saveCard(); } else if (b.dataset.save === 'copy') { SC.shut = LTC.cloud.state.error; quietFull(true); saveCard(); goTo('settings.html#backup'); } else { SC.shut = ''; LTC.cloud.saveNow(); } });
  document.addEventListener('click', (e) => {
    if (!(e.target.closest && e.target.closest('#railfix'))) return;
    const c = LTC.cloud, s = c.state;
    if (!s.on || s.pending) { goTo('settings.html#cloud'); return; }
    c.syncNow().then((ok) => toast(ok ? '서버에 저장했습니다.' : c.state.error || '아직 올리지 못했습니다.'));
  });
  // 묶음을 누르면 제자리에서 펼치고, 펼쳐 있던 묶음은 접는다
  document.addEventListener('click', (e) => {
    const btn = e.target.closest ? e.target.closest('#rail .rbtn') : null;
    if (!btn) return;
    if (mini()) { const i = Number(btn.dataset.rail); popSet(e.pointerType !== 'mouse' && pop === i ? -1 : i); if (e.detail === 0 && pop === i) { const a = $(`#fly${i} a`); if (a) a.focus(); } return; }   // 접은 메뉴: 누르면 떠 있고, 자판으로 열면 첫 메뉴로 간다
    const was = btn.getAttribute('aria-expanded') === 'true';
    $$('#rail .rbtn').forEach((b) => { const on = b === btn && !was; b.setAttribute('aria-expanded', String(on)); $('#' + b.getAttribute('aria-controls')).hidden = !on; });
  });

  // 해마다 보는 화면의 연도 고르기. 올해를 고르면 이달, 다른 해를 고르면 그해 12월을 기준으로 본다
  function yearBox() {
    const set = new Set([ym.slice(0, 4), today().slice(0, 4)]); Object.keys(store.data.months).forEach((m) => set.add(m.slice(0, 4))); (store.data.intakes || []).forEach((r) => { if (/^20\d\d/.test(r.date || '')) set.add(r.date.slice(0, 4)); });
    if (here === 'contracts') set.add(String(Number(today().slice(0, 4)) + 1)); // 다음 해 계약을 미리 쓴다
    return `<label class="fsel"><span>연도</span>${select(Array.from(set).sort().reverse().map((y) => [y, y]), ym.slice(0, 4), { name: 'ui-year' })}</label>`;
  }

  // 페이지마다 맨 위에 놓는 줄
  const TWINS = [
    [['schedule', '월 달력', '날마다 몇 건인지 한 달로 보고 일정을 넣음'], ['schedule?v=client', '수급자별', '한 분의 한 달 방문'], ['schedule?v=staff', '요양보호사별', '한 직원의 한 달 방문']],
    [['board?g=c-visit', '기록지 쓰기', '수급자마다 달마다 기록한 방문과 잡힌 일정'], ['schedule?v=miss', '빠진 기록', '다녀왔는데 기록이 없는 방문'], ['schedule?v=record', '일정과 다른 기록', '방문 한 건씩 정한 시간, 기록, 청구한 시각을 견줌'], ['schedule?v=check', '청구 전 점검', '고시 규칙에 어긋난 것과 사유가 빠진 것을 한 분씩 모음'], ['schedule?v=give', '기록지 드리기', '주마다 기록지를 드린 날과 받은 분 서명'], ['schedule?v=hand', '수기 기록지', '태그 없이 쓴 기록지만 모아 인쇄']],
    [['weekly', '기록 쓰기', '한 주의 상태변화를 쓰고 확인함'], ['board?g=c-weekly', '주마다 보기', '한 달 동안 빠진 주를 한눈에 봄']],
    [['trip?v=home', '이달 현황', '이달 방문한 집과 남은 집'], ['trip', '출장 짜기', '하루에 갈 집의 차례와 시각'], ['trip?v=month', '출장 달력', '출장자의 한 달 방문'], ['trip?v=log', '확정 일정표', '확정한 방문을 표로 뽑음'], ['trip?v=block', '방문 불가', '방문을 받을 수 없는 날']],
    [['board?g=c-duty', '업무수행일지', '사회복지사가 급여 중에 방문해 쓰는 일지'], ['board?g=c-consult', '방문상담', '달마다 한 상담']],
    [['office', '할 일', '기관이 해야 할 일과 기한'], ['calendar', '연간 일정', '기한이 있는 일과 메모를 달력으로 봄']],
    [['payroll', '이달 급여대장', '지금 급여계약으로 계산한 급여대장'], ['pays?v=old', '지난 급여대장', '예전 시스템에서 옮겨 온 급여대장'], ['pays?v=audit', '급여 점검', '이미 준 급여에서 덜 준 돈과 더 준 돈을 찾아 봄']],
    [['pays?v=rule', '수당·공제 기준', '수당과 공제를 계산하는 방법'], ['guide', '적용하는 값', '요율·수가와 계산 방법, 근거'], ['guide?v=news', '해마다 달라진 것', '지난해와 달라진 수가·요율과 규칙']],
    [['contracts', '급여계약', '급여 계산에 쓰는 시급·수당·공제'], ['labor', '근로계약서', '직원과 서명하는 문서'], ['pays?v=deal', '지난 근로계약', '지난 급여대장으로 정리한 계약 조건']],
  ];
  /* 메뉴마다 위에 두는 튜토리얼 단추: 업무흐름도의 따라 해 보기를 이 화면 위에 바로 연다. 필요한 파일은 처음 누를 때 받는다 */
  const tut = () => (!hereItem || hereQ !== here || window.LTC_PRACTICE_ON || document.body.classList.contains('embed') ? '' : `<button type="button" class="btn small tut" data-tut="${hereG}" data-tutof="${hereItem[0]}" title="이 메뉴에서 하는 일을 연습용 자료로 따라 해 봅니다">튜토리얼</button>`);
  let tutBusy = false;
  document.addEventListener('click', async (e) => {
    const b = e.target.closest && e.target.closest('[data-tut]'); if (!b || tutBusy) return; tutBusy = true;
    const had = (n) => Array.from(document.scripts).some((s) => (s.getAttribute('src') || '').startsWith(`assets/js/${n}.js`)), v = LTC.VERSION || (/\?v=(\d+)/.exec((document.querySelector('script[src*="boot.js"]') || {}).src || '') || [])[1] || '';
    const add = (n) => (had(n) ? null : new Promise((ok, no) => { const s = document.createElement('script'); s.src = `assets/js/${n}.js?v=${v}`; s.async = false; s.onload = ok; s.onerror = () => { s.remove(); no(new Error(n)); }; document.body.appendChild(s); }));
    try { await Promise.all(['care-notes', 'form-kit', 'form-specs', 'gather', 'auto-duty', 'trip', 'eval', 'selfcheck', 'flowmap', 'practice-seed', 'tour'].map(add)); LTC.tour.open(LTC.flowmap.node(b.dataset.tut) ? b.dataset.tut : b.dataset.tutof, () => { const x = document.querySelector('[data-tut]'); if (x) x.focus({ preventScroll: true }); }); } catch (err) { toast('튜토리얼을 불러오지 못했습니다. 인터넷을 확인하고 다시 눌러 주세요.'); } finally { tutBusy = false; }
  });
  function bar(given, actions) {
    const title = !hereItem || (me() && here === 'settings') || hereQ !== here || given === '시작하기' || hereG === 'copay?v=proof' || ['guide', 'report', 'tax', 'simulator'].includes(here) && hereG !== 'guide?v=news' ? given : hereItem[1] === '전체 현황' ? (hereG[8] === 'c' ? '수급자 ' : '직원 ') + hereItem[1] : hereItem[1];
    const closed = store.data.months[ym] && store.data.months[ym].closed;
    /* 달마다 보는 자료에는 월 고르기, 해마다 보는 자료에는 연도 고르기, 오늘을 기준으로 보거나 전체를 보는 화면에는 아무것도 두지 않는다.
       통합 현황 표는 해마다 보는 표에 저마다 연도 고르기가 있고, 주마다 상태변화만 달마다 본다 */
    // 급여 띠(마감 상태·청구내역 올리기·급여 마감)는 급여와 정산 화면에만 둔다. 달을 쓰지 않는 화면에는 달 고르기도 두지 않는다
    const PAY = ['paynow', 'work', 'payroll', 'payslip', 'contracts', 'labor', 'report', 'tax', 'expenses', 'profit', 'simulator', 'services'], NOMONTH = ['access', 'trial-log', 'sign-try', 'family-try', 'index', 'flow', 'claims', 'labor', 'simulator', 'weekly', 'notes', 'snotes', 'equip', 'forms', 'entry', 'clients', 'staff', 'settings', 'guide', 'nhis', 'carefor', 'ledger', 'office', 'eval', 'meetings', 'budget', 'attend', 'desk'];
    const YEARLY = ['intake', 'contracts'], pay = PAY.includes(here), v = new URLSearchParams(location.search).get('v') || '', byYear = YEARLY.includes(here);
    const none = (NOMONTH.includes(here) && !(here === 'attend' && v === 'plan') && !(here === 'desk' && v === 'bath')) || ['copay?v=match', 'copay?v=proof', 'copay?v=unpaid', 'pays?v=long', 'pays?v=edu', 'pays?v=old', 'pays?v=audit', 'pays?v=deal', 'schedule?v=day', 'trip?v=block', 'roster?v=begin', 'roster?v=end', 'roster?v=grade', 'roster?v=rest'].includes(`${here}?v=${v}`) || (here === 'board' && !document.body.classList.contains('by-month'));
    document.body.classList.toggle('no-pay', !pay);
    const picker = none ? '' : byYear ? yearBox() : `<div class="month" role="group" aria-label="작업 월">
        <button type="button" data-month="-1" data-key="month-prev" aria-label="이전 달">‹</button>
        <label><span class="sr">작업 월 선택</span><input type="month" id="month-input" data-key="month" value="${ym}" min="${FIRST_MONTH}" max="2099-12"><span aria-hidden="true">${monthLabel(ym)}</span></label>
        <button type="button" data-month="1" data-key="month-next" aria-label="다음 달">›</button>
      </div>`;
    // 같은 자료의 다른 모습은 메뉴를 늘리지 않고 화면 위에서 오간다
    const who = new URLSearchParams(location.search).get(here === 'weekly' ? 'sel' : 'c') || '', carry = (id) => (!who ? '' : id === 'weekly' ? `?sel=${encodeURIComponent(who)}` : /^(schedule|board)\?/.test(id) ? `&c=${encodeURIComponent(who)}` : ''); // 보던 사람은 다른 모습으로 바꿔도 그대로
    const twin = TWINS.find((l) => l.some(([id]) => id === hereG)), open = twin ? twin.filter(([id]) => canOpen(id)) : [], tabs = open.length > 1 ? `<nav class="vmode twin" aria-label="함께 보는 화면">${open.map(([id, l, t]) => `<a href="${link(id)}${carry(id)}" title="${t}"${id === hereG ? ' aria-current="page"' : ''}>${l}</a>`).join('')}</nav>` : '';
    if (LTC.up) actions = LTC.up.btn(here === 'index' ? 'home' : here) + (actions || '');
    if (!pay) return `<div class="pagehead slim"><h1>${title}</h1>${tut()}${tabs}${picker}${actions ? `<div class="actions">${actions}</div>` : ''}</div>`;
    return `<div class="pagehead slim pay"><h1>${title}</h1>${tut()}${tabs}${picker}
      ${none || byYear ? '' : closed ? `<span class="closed-tag">${icon('lock')}급여 마감됨</span>` : LTC.pastPay && LTC.pastPay.is(ym) ? '<span class="closed-tag">지난 급여대장</span>' : '<span class="open-tag">급여 마감 전</span>'}
      <div class="actions">${actions || ''}<span class="bar-go">${/^(claims|labor|contracts|payslip|expenses|profit|services|payroll|work)$/.test(here) || !canOpen('claims') ? '' : `<a class="btn" href="${link('claims')}">청구자료 올리기</a>`}${/^(payroll|payslip|labor|contracts)$/.test(here) || !level(5) ? '' : `<a class="btn main" href="${link('payroll')}">${Number(ym.slice(5))}월 ${closed || (LTC.pastPay && LTC.pastPay.is(ym)) ? '급여대장' : '급여 마감'}</a>`}</span></div></div>`;
  }

  // 일한 직원 절반 넘게 급여가 정해지지 않았으면 남는 돈을 말하지 않는다
  const monthNow = () => { const m = LTC.computeMonth(store.data, ym); if (ym >= LTC.KIN_FROM && !mayMonth('copay') && !m.closed) m.warnings.push({ level: 'error', text: '본인부담금 메뉴를 볼 수 없는 계정이라 통장 입금을 확인하지 못했습니다. 가족요양 본인부담금은 급여계약대로 계산했으니 대표 계정에서 마감하세요.' }); return LTC.pastPay ? LTC.pastPay.put(m) : m; };   // 지난 달은 옮겨 온 급여대장의 금액으로
  const unready = (m) => m.part || m.noPay > 0 && m.noPay * 2 >= m.pays.filter((p) => p.workedHours > 0).length;

  function renderStatus() {
    let el = $('#status');
    if (!el) { el = document.createElement('footer'); el.id = 'status'; $('main').appendChild(el); }
    const m = monthNow();
    const working = m.pays.filter((p) => p.workedHours > 0).length;
    el.hidden = (!store.data.staff.length && !store.data.clients.length) || !level(5); // 매출·인건비는 급여를 볼 수 있을 때만
    el.innerHTML = `<span>${monthLabel(ym)}</span><span>${working ? `일한 직원 ${working}명` : `직원 ${m.pays.length}명`}</span>${m.hasData
      ? `<span>매출 ${won(m.revenue.total)}</span><span>인건비 ${won(m.cost.labor)}</span>${m.noPay ? `<a class="strong neg" href="${link('contracts')}">급여가 빠진 직원 ${m.noPay}명</a>` : ''}${unready(m) ? '' : `<span class="strong${m.profit < 0 ? ' neg' : ''}">${m.profit < 0 ? '모자라는 돈' : '남는 돈'} ${won(Math.abs(m.profit))}${m.margin === null ? '' : ` (${pct(m.margin)})`}</span>`}`
      : '<span>입력한 실적 없음</span>'}`;
  }

  /* 화면 안에 두는 달 고르기: ‹ › 로 넘기거나, 가운데를 누르면 달력이 열린다. key: 다시 그려도 누르던 자리를 잃지 않게 붙이는 이름 */
  const monthNav = (key) => `<div class="month" role="group" aria-label="조회할 달"><button type="button" data-month="-1" data-key="${key}-prev" aria-label="이전 달"${ym <= FIRST_MONTH ? ' disabled' : ''}>‹</button><label title="누르면 달력에서 고릅니다"><span class="sr">조회할 달 고르기</span><input type="month" data-ympick data-key="${key}-ym" value="${ym}" min="${FIRST_MONTH}" max="2099-12" required><span aria-hidden="true">${monthLabel(ym)}</span></label><button type="button" data-month="1" data-key="${key}-next" aria-label="다음 달">›</button></div>`;
  /* 지난달 방문을 아직 불러오지 않았을 때 보일 말 → 준비됐으면 '' */
  const monthWait = (m) => { const w = LTC.arch ? LTC.arch.need(m) : ''; return w ? `<p class="hint${w === 'bad' ? ' err' : ''}" role="status">${w === 'bad' ? '이 달 방문을 불러오지 못했습니다. 로그인했는지 확인하세요.' : '이 달 방문을 불러오는 중입니다…'}</p>` : ''; };
  function changeMonth(next) {
    if (!/^\d{4}-\d{2}$/.test(next) || next < FIRST_MONTH) return;
    ym = next; if (LTC.notesUI && LTC.notesUI.year) LTC.notesUI.year(ym.slice(0, 4)); // 함께 보이는 기록 표도 그해로
    store.setMonth(ym);
    if (location.search.includes('m=')) {
      const u = new URL(location.href);
      u.searchParams.delete('m');
      history.replaceState(null, '', u);
    }
    renderRail();
    render();
  }

  /* ---------- 다시 그리기: 입력 중이던 칸의 초점을 지킨다 ---------- */
  let pointerDown = false, pending = false;
  document.addEventListener('pointerdown', () => { pointerDown = true; }, true);
  const release = () => { pointerDown = false; if (pending) setTimeout(flush, 0); };
  document.addEventListener('pointerup', release, true);
  document.addEventListener('pointercancel', release, true);

  /* 다시 그려도 보던 자리에: 화면 안에서 따로 움직이는 상자(표·명단·창)의 위치를 기억했다가 되돌린다.
     목록상자·찾기·탭·명단에서 다른 것을 골라 내용이 바뀐 때만 그 바깥 상자를 처음부터 보여 준다 */
  const moved = new Set(), sign = (x) => (x.id ? `#${CSS.escape(x.id)}` : x.tagName.toLowerCase() + (x.classList.length ? '.' + CSS.escape(x.classList[0]) : '')), under = (x) => x.closest('dialog') || $('#app');
  document.addEventListener('scroll', (e) => { if (e.target.nodeType === 1) moved.add(e.target); }, true);
  let cause = null; const NAV = '.bd-bar select, .bd-bar input, .fsel, .find, nav, .subtabs, .bd-stat, .cl-list li, .tabs, .month';
  ['pointerdown', 'keydown', 'input', 'change'].forEach((k) => document.addEventListener(k, (e) => { const el = e.target; if (el && el.closest) cause = { el, nav: !!el.closest(NAV), at: Date.now() }; }, true));
  // 화면 밖 줄의 높이는 나중에 재므로 숫자만으로는 자리가 밀린다. 맨 위에 보이던 줄을 기억한다. x가 없으면 쪽 전체
  const rowsOf = (x) => (x || $('#app')).querySelectorAll('tbody tr, li'), topOf = (x) => (x ? x.getBoundingClientRect().top : 0);
  const tagOf = (r) => r.dataset.id || Array.from(r.children).slice(0, 5).map((c) => { const k = c.querySelector('[data-ck]'); return k ? k.dataset.ck : /^순번$/.test(c.dataset.no || '') || c.classList.contains('no') ? '' : c.textContent; }).join('|');
  // 저장해서 줄이 빠지거나 늘었으면 그 아래 남아 있는 줄을 기준으로 삼는다
  function same(x, e) { const r = rowsOf(x); if (r.length === e.len) return { r: r[e.n], off: e.off }; const at = new Map(); Array.from(r).forEach((y) => { const t = tagOf(y); at.set(t, at.has(t) ? null : y); }); const hit = e.near.find((q) => at.get(q.t)); return hit ? { r: at.get(hit.t), off: hit.off } : null; }
  function eye(x) {
    const rs = rowsOf(x), y = topOf(x) + 60; let a = 0, z = rs.length - 1; if (z < 0) return null;
    while (a < z) { const m = (a + z) >> 1; if (rs[m].getBoundingClientRect().bottom > y) z = m; else a = m + 1; }
    return { n: a, len: rs.length, off: rs[a].getBoundingClientRect().top - topOf(x), near: Array.from(rs).slice(a, a + 15).map((r) => ({ t: tagOf(r), off: r.getBoundingClientRect().top - topOf(x) })) };
  }
  function hold(x, top, e, times) {
    const set = (v) => { if (x) x.scrollTop = v; else window.scrollTo(window.scrollX, v); }, get = () => (x ? x.scrollTop : window.scrollY); if (Math.abs(get() - top) > 1) set(top);
    const fix = (left) => { const s = e && (!x || x.isConnected) && same(x, e); if (!s) return; const d = (s.r.getBoundingClientRect().top - topOf(x) - s.off) / zoomOf(x); if (Math.abs(d) > 1) set(get() + d); if (left) requestAnimationFrame(() => { if (touched === mark) fix(left - 1); }); }, mark = touched; fix(times);
  }
  let touched = 0; ['wheel', 'touchmove', 'keydown', 'pointerdown'].forEach((k) => document.addEventListener(k, () => { touched += 1; }, { capture: true, passive: true }));
  function spots(box) {
    const out = []; if (!box) return out;
    Array.from(moved).forEach((x) => { if (!x.isConnected) { moved.delete(x); return; } if (!box.contains(x) || under(x) !== box || (!x.scrollTop && !x.scrollLeft)) return; const s = sign(x); out.push({ x, s, i: Array.from(box.querySelectorAll(s)).indexOf(x), top: x.scrollTop, left: x.scrollLeft, eye: eye(x), fresh: !!(cause && cause.nav && Date.now() - cause.at < 4000 && cause.el.isConnected && !x.contains(cause.el)) }); });
    return out;
  }
  const back = (box, list) => list.forEach((p) => { const y = p.x.isConnected ? p.x : box.querySelectorAll(p.s)[p.i]; if (!y) return; y.scrollLeft = p.left; if (p.fresh) { if (y !== p.x) y.scrollTop = 0; } else hold(y, p.top, p.eye, 3); moved.add(y); });
  // 창 안에서 누르거나 고쳐 내용을 새로 그릴 때도 같다. 상자가 새것으로 바뀐 때만 되돌린다
  ['click', 'change'].forEach((k) => document.addEventListener(k, (e) => {
    const d = e.target.closest && e.target.closest('dialog[open]'); if (!d) return; const name = () => ($('h2', d) || {}).textContent, was = name(), list = spots(d).filter((p) => !p.fresh); if (!list.length) return;
    setTimeout(() => { if (d.open && name() === was) back(d, list.filter((p) => !p.x.isConnected)); }, 0);
  }, true));

  function flush() {
    if (pointerDown) return;
    pending = false;
    const a = document.activeElement;
    const key = a && a.dataset ? a.dataset.key : null;
    const page = $('#app'), list = spots(page), y0 = window.scrollY, e0 = y0 ? eye(null) : null;
    draw();
    back(page, list); if (y0) hold(null, y0, e0, 3);
    if (key && !(document.activeElement === a && a.isConnected)) {
      const el = document.querySelector(`[data-key="${CSS.escape(key)}"]`);
      if (el) { el.focus({ preventScroll: true }); if (el.select && el.tagName === 'INPUT' && el.type === 'text') el.select(); }
    }
  }
  /* 한글을 치는 동안 화면을 다시 그려도 치던 칸은 그대로 둔다: 그 칸이 든 줄기만 남기고 앞뒤를 새것으로 바꾼다. 칸을 갈아 끼우면 조합하던 글자가 끊긴다 */
  { const box = $('#app'), raw = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
    if (box) Object.defineProperty(box, 'innerHTML', { configurable: true, get() { return raw.get.call(box); }, set(html) {
      const el = document.activeElement, key = el && el.dataset ? el.dataset.key : ''; if (!key || !box.contains(el) || !el.matches('input[type=search], input[type=text]') || el.closest('dialog, table')) { raw.set.call(box, html); return; }
      const t = document.createElement('template'); raw.set.call(t, html); const next = t.content.querySelector(`[data-key="${CSS.escape(key)}"]`), way = (n, top) => { const o = []; for (let x = n; x && x !== top; x = x.parentNode) o.unshift(x); return o; };
      const a = way(el, box), b = next ? way(next, t.content) : []; if (!next || a.length !== b.length || a.some((x, i) => x.tagName !== b[i].tagName)) { raw.set.call(box, html); return; }
      a.forEach((x, i) => { const y = b[i]; while (x.previousSibling) x.previousSibling.remove(); while (x.nextSibling) x.nextSibling.remove(); x.before(...Array.from(y.parentNode.childNodes).slice(0, Array.from(y.parentNode.childNodes).indexOf(y))); let after = y.nextSibling, at = x; while (after) { const n = after.nextSibling; at.after(after); at = after; after = n; }
        if (x !== el) { Array.from(x.attributes).forEach((q) => { if (!y.hasAttribute(q.name)) x.removeAttribute(q.name); }); Array.from(y.attributes).forEach((q) => { if (x.getAttribute(q.name) !== q.value) x.setAttribute(q.name, q.value); }); } });
    } }); }
  /* 글자를 다 맞추기 전이라도 잠깐 멈추면 그때까지 친 것으로 찾는다 */
  let typed = 0; document.addEventListener('input', (e) => { const el = e.target; if (!e.isComposing || !el.matches || !el.matches('input[type=search]')) return; clearTimeout(typed); typed = setTimeout(() => { if (el.isConnected) el.dispatchEvent(new Event('input', { bubbles: true })); }, 180); });
  /* 이름 찾기: 마지막 글자는 받침이 없거나 첫소리만 쳐도 맞는 것으로 본다 (심ㅇ, 시 → 심영) */
  const FIRST = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
  function has(text, q) {
    const t = String(text || '').replace(/\s/g, ''), s = String(q || '').replace(/\s/g, ''); if (!s || t.includes(s)) return true;
    const head = s.slice(0, -1), last = s.slice(-1), n = last.charCodeAt(0) - 0xac00, f = FIRST.indexOf(last), fit = (c) => { const k = c ? c.charCodeAt(0) - 0xac00 : -1; return k >= 0 && k < 11172 && (f >= 0 ? Math.floor(k / 588) === f : n >= 0 && n < 11172 && n % 28 === 0 && Math.floor(k / 28) === n / 28); };
    for (let i = t.indexOf(head); i >= 0 && i < t.length; i = t.indexOf(head, i + 1)) if (fit(t[i + head.length])) return true;
    return false;
  }

  /* 급여를 보낼 계좌: 지금 직원 정보의 것, 없으면 마감할 때 적혀 있던 것 */
  const payTo = (s) => { const now = store.data.staff.find((x) => x.id === s.id); return now && now.bank && now.account ? now : s; };
  /* 보호자 칸이 빈 가족요양 수급자는 자료가 새로 들어올 때마다 가족요양 요양보호사로 채운다 */
  let filled = null;
  function fillGuard() { const d = store.data, F = LTC.clientFlow; if (!F || !F.guardFill || filled === d || d.sample || level(0) < 2) return; filled = d; try { const n = F.guardFill(d) + F.famDays(d) + (LTC.agreeFill ? LTC.agreeFill(d) : 0); if (n) store.save(); } catch (err) { /* 못 채워도 화면은 연다 */ } }
  /* 따로 보관한 지난 달: 불러오는 동안은 누르지 못하게 하고, 다 오면 다시 그린다 */
  function archState() { const A = LTC.arch, page = $('#app'); if (!A) return; const st = A.need(ym); A.need(store.shiftMonth(ym, -1)); page.inert = st === 'wait';
    if (st) page.insertAdjacentHTML('afterbegin', st === 'wait' ? `<p class="notice" role="status">${monthLabel(ym)} 방문 기록을 불러오는 중입니다.</p>` : `<p class="notice error">${monthLabel(ym)} 방문 기록을 불러오지 못해 방문 일정과 기록이 비어 보입니다. 인터넷과 <a href="${link('settings')}">서버 로그인</a>을 확인한 뒤 다시 불러오세요. <button type="button" class="btn small" id="arch-again">다시 불러오기</button></p>`); }
  document.addEventListener('click', (e) => { if (e.target.id === 'arch-again') { LTC.arch.again(); render(); } });
  const hereMenu = hereQ !== here && ['clients', 'staff'].includes(here) ? ['clients', 'staff'].indexOf(here) : PAGES.findIndex((g) => g.items.includes(hereItem));
  // 볼 수 없는 화면이면 볼 수 있는 첫 화면으로 안내한다. 자료는 서버가 이미 가려서 준다
  const hereLevel = () => (!me() || here === 'settings' || hereMenu < 0 ? 2 : hereItem && hereQ === here ? lvl(hereItem[0]) : level(hereMenu));
  const shut = () => !!me() && here !== 'settings' && (OWNER.includes(here) || (NEEDPAY.concat('pays').includes(here) && !level(5)) || !hereLevel());
  /* 다른 메뉴의 기록을 여는 창은 그 기록이 속한 메뉴의 권한을 따른다. 숨긴 메뉴의 것은 열리지 않는다 */
  const topDialog = () => $$('dialog[open]').pop() || null;
  const nowLevel = () => { const l = $$('dialog[data-menu]').map((d) => lvl(d.dataset.menu)); return l.length ? Math.min(...l) : hereLevel(); }; // 창을 닫으면서 저장하는 것까지 막으려고, 닫힘 신호가 올 때까지는 그 창의 권한을 본다
  function gate(id, job) {
    if (!me() || !id) return job(); if (!lvl(id)) { toast('이 계정에서는 볼 수 없는 기록입니다.'); return undefined; }
    const out = job(), d = topDialog(); if (d) { const mark = {}; d.menuMark = mark; d.dataset.menu = id; d.addEventListener('close', () => { if (d.menuMark === mark) delete d.dataset.menu; }, { once: true }); } return out;
  }
  /* 읽기만 되는 화면에서 고친 것은 저장하지 않는다. 사람이 누른 것이면 알리고 화면을 처음 자료로 되돌린다 */
  { let hand = 0; ['pointerdown', 'keydown', 'change', 'drop'].forEach((n) => document.addEventListener(n, () => { hand = Date.now(); }, true));
    const keep = store.save; let back = false; store.save = (...a) => { if (!me() || nowLevel() > 1) return keep(...a); if (Date.now() - hand < 5000 && !back) { back = true; toast('읽기만 할 수 있는 메뉴입니다. 저장하지 않았습니다.'); setTimeout(() => location.reload(), 1600); } return false; }; }
  function shutPage() {
    const i = PAGES.findIndex((g, n) => itemsOf(g, n).length), first = i < 0 ? 'settings' : itemsOf(PAGES[i], i).find(Array.isArray)[0];
    if (here === 'index') { location.replace(link(first)); return; }
    $('#app').innerHTML = `<div class="pagehead slim"><h1>볼 수 없는 화면</h1></div>${empty(`이 계정에서는 볼 수 없는 화면입니다. 필요하면 기관 대표에게 권한을 부탁하세요. <a href="${link(first)}">${i < 0 ? '내 계정' : PAGES[i].group}으로 가기</a>`)}`;
  }
  function draw() { if (shut()) { shutPage(); return; } fillGuard(); if (LTC.notes && LTC.notes.quick) LTC.notes.quick(store.data.notes, renderPage); else renderPage(); archState(); renderStatus(); sortTables(); $$('[data-find]').forEach(applyFind); }
  // 보기만 할 수 있는 메뉴에서는 저장 단추를 눌러도 저장하지 않는다
  document.addEventListener('submit', (e) => {
    if (!me() || nowLevel() > 1 || !e.target.closest('dialog')) return;
    e.preventDefault(); e.stopImmediatePropagation(); toast('읽기만 할 수 있는 메뉴입니다. 저장하지 않았습니다.');
  }, true);

  /* 표 정렬: 머리글을 누르면 그 항목으로 줄을 세운다. 처음에는 맨 앞 항목의 오름차순.
     명세서처럼 순서에 뜻이 있는 표와 창 안의 표는 빼고, 급여대장은 따로 정렬한다 */
  const sorts = {}, collator = new Intl.Collator('ko', { numeric: true });
  const SKIP = '.ledger, .paysplit, .bulk, .by, #fm-paper *, [data-nosort]';
  const cellValue = (td) => {
    if (!td) return '';
    const field = td.querySelector('select, input:not([type=checkbox]):not([type=hidden])');
    if (field) return (field.tagName === 'SELECT' ? (field.selectedOptions[0] || {}).textContent || '' : field.value).trim();
    const t = td.textContent.replace(/\s+/g, ' ').trim();
    return t === '–' || t === '-' ? '' : t;
  };
  const numberOf = (t) => { const s = t.replace(/[,\s원%명회건개월일분주시간]/g, ''); return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : null; };
  function sortableTables() {
    return $$('table', app).filter((t) => !t.matches(SKIP) && !t.closest('dialog, .slip, .static') && t.tHead && (t.tHead.rows.length === 1 || t.hasAttribute('data-sort-head'))
      && !t.tHead.rows[0].querySelector('[colspan], [rowspan]') && (t.tBodies.length > 1 || (t.tBodies[0] && t.tBodies[0].rows.length > 1)));
  }
  function applySort(table, state) {
    // 여러 줄이 한 묶음인 표는 묶음째 옮긴다: tbody가 여럿이면 tbody마다, 아니면 칸을 합친 줄은 윗줄에 붙인다
    const many = table.tBodies.length > 1;
    const units = [];
    if (many) Array.from(table.tBodies).forEach((b) => { if (b.rows.length) units.push({ nodes: [b], row: b.rows[0] }); });
    const fixed = many ? [] : Array.from(table.tBodies[0].rows).filter((r) => r.classList.contains('bd-count'));   // 합계 줄은 늘 맨 아래
    if (!many) Array.from(table.tBodies[0].rows).filter((r) => !fixed.includes(r)).forEach((r) => {
      if (units.length && r.cells[0] && r.cells[0].colSpan > 1) units[units.length - 1].nodes.push(r); else units.push({ nodes: [r], row: r });
    });
    units.forEach((u) => { u.text = cellValue(u.row.cells[state.col]); u.num = numberOf(u.text); });
    const numeric = units.every((u) => u.text === '' || u.num !== null);
    const last = (u) => (u.row.hasAttribute('data-gone') ? 1 : 0); // 종결한 분과 퇴사한 직원은 늘 뒤에 모은다
    units.sort((a, b) => {
      if (last(a) !== last(b)) return last(a) - last(b);
      if ((a.text === '') !== (b.text === '')) return a.text === '' ? 1 : -1; // 빈칸은 늘 아래
      return (numeric ? a.num - b.num : collator.compare(a.text, b.text)) * state.dir;
    });
    const parent = many ? table : table.tBodies[0], before = many ? table.tFoot : null;
    units.forEach((u) => u.nodes.forEach((n) => parent.insertBefore(n, before)));
    fixed.forEach((r) => parent.appendChild(r));
    // 연번 칸은 정렬한 뒤 다시 1부터 매긴다
    Array.from(table.tHead.rows[0].cells).forEach((th, i) => { if (th.textContent.replace(/[▲▼\s]/g, '') === '연번') units.forEach((u, k) => { if (u.row.cells[i]) u.row.cells[i].textContent = k + 1; }); });
    Array.from(table.tHead.rows[0].cells).forEach((th, i) => {
      const b = th.querySelector('button.sort');
      if (!b) return;
      const on = i === state.col && state.on;
      if (on) th.setAttribute('aria-sort', state.dir > 0 ? 'ascending' : 'descending'); else th.removeAttribute('aria-sort');
      b.lastElementChild.textContent = on ? (state.dir > 0 ? '▲' : '▼') : '';
    });
  }
  function sortTables() {
    sortableTables().forEach((table, n) => {
      const heads = Array.from(table.tHead.rows[0].cells);
      const can = heads.map((th) => !!th.textContent.trim() && !th.querySelector('input, select, button') && !(th.querySelector('.sr') && th.textContent.trim() === th.querySelector('.sr').textContent.trim()));
      const first = can.indexOf(true);
      if (first < 0) return;
      const key = `${n}:${heads.map((th) => th.textContent.trim()).join('|')}`;
      table.dataset.sortKey = key;
      heads.forEach((th, i) => {
        if (!can[i]) return;
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'sort'; b.dataset.col = i; b.dataset.key = `sort${n}-${i}`; b.title = `${th.textContent.trim()} 순서로 정렬`;
        while (th.firstChild) b.appendChild(th.firstChild);
        const mark = document.createElement('span'); mark.setAttribute('aria-hidden', 'true'); b.appendChild(mark);
        th.appendChild(b);
      });
      // 맨 앞 칸이 글자를 넣는 칸이면 치는 동안 줄이 움직이지 않게 처음에는 그대로 둔다
      const typing = Array.from(table.tBodies).some((b) => Array.from(b.rows).some((r) => r.cells[first] && r.cells[first].querySelector('input:not([type=checkbox]), select')));
      const state = sorts[key] = sorts[key] || { col: first, dir: 1, on: !typing && !table.hasAttribute('data-sort-keep') };
      if (state.col >= heads.length || !can[state.col]) { state.col = first; state.dir = 1; }
      table.firstRows = Array.from(table.tBodies).length > 1 ? Array.from(table.tBodies) : Array.from(table.tBodies[0].rows); // 처음 순서
      if (!('was' in state)) state.was = state.on; // 처음부터 줄을 세워 두는 표인지
      if (state.on) applySort(table, state);
    });
  }
  // 정렬을 풀고 처음 순서로
  function clearSort(table, state) {
    const rows = table.firstRows || [], many = table.tBodies.length > 1, parent = many ? table : table.tBodies[0], first = Array.from(table.tHead.rows[0].cells).findIndex((th) => th.querySelector('button.sort'));
    state.col = first; state.dir = 1; state.on = state.was;
    rows.forEach((r) => parent.insertBefore(r, many ? table.tFoot : null));
    if (state.on) { applySort(table, state); return; }
    Array.from(table.tHead.rows[0].cells).forEach((th, i) => { if (th.textContent.replace(/[▲▼\s]/g, '') === '연번') rows.forEach((u, k) => { const c = (many ? u.rows[0] : u).cells[i]; if (c) c.textContent = k + 1; }); th.removeAttribute('aria-sort'); const b = th.querySelector('button.sort'); if (b) b.lastElementChild.textContent = ''; });
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest ? e.target.closest('button.sort[data-col]') : null;
    if (!b) return;
    const table = b.closest('table'), state = sorts[table.dataset.sortKey], col = Number(b.dataset.col);
    if (!state) return;
    // 첫 번째는 오름차순, 두 번째는 내림차순, 세 번째는 처음 순서
    if (state.on && state.col === col && state.dir < 0) { clearSort(table, state); return; }
    if (state.on && state.col === col) state.dir = -1; else { state.col = col; state.dir = 1; state.on = true; }
    applySort(table, state);
  });
  function render() { pending = true; setTimeout(() => { if (pending) flush(); }, 0); }
  /* 곧바로 다시 그린다. 이어서 창을 열 때 쓴다: 나중에 그리면 방금 연 창까지 지워진다 */
  function renderNow() { pointerDown = false; flush(); }

  /* 날짜 칸에 붙여 넣기: 2026-11-03, 2026.11.3., 26.11.03, 2026년 11월 3일, 20261103 같은 글을 날짜로 넣는다. 복사는 2026-11-03으로 */
  function dateText(text) {
    const t = String(text || '').normalize('NFKC').replace(/[\u200b\ufeff]/g, '').trim(), m = /^['"]?(\d{4}|\d{2})\s*[-.\/년]\s*(\d{1,2})\s*[-.\/월]\s*(\d{1,2})\s*[-.\/일]?(?:\s*\(?[일월화수목금토](?:요일)?\)?)?(?:\s+\d{1,2}:\d{2}(?::\d{2})?)?['"]?$/.exec(t) || /^(\d{4}|\d{2})(\d{2})(\d{2})$/.exec(t);
    if (!m) return '';
    const s = `${m[1].length === 4 ? m[1] : (Number(m[1]) + 2000 > new Date().getFullYear() + 10 ? '19' : '20') + m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`, d = new Date(`${s}T00:00:00Z`);
    return !isNaN(d) && d.toISOString().slice(0, 10) === s ? s : '';
  }
  document.addEventListener('paste', (e) => {
    const el = e.target; if (!el || el.tagName !== 'INPUT' || !['date', 'month'].includes(el.type) || el.disabled || el.readOnly || !e.clipboardData) return;
    const raw = e.clipboardData.getData('text'), ym = el.type === 'month' && /^\s*(\d{4}|\d{2})\s*[-.\/년]\s*(\d{1,2})\s*[-.월]?\s*$/.exec(raw), d = ym ? `${ym[1].length === 2 ? '20' + ym[1] : ym[1]}-${ym[2].padStart(2, '0')}` : el.type === 'month' ? dateText(raw).slice(0, 7) : dateText(raw);
    e.preventDefault(); if (!d) { toast('날짜로 읽을 수 없는 글입니다. 2026-11-03처럼 넣어 주세요.'); return; }
    if ((el.max && d > el.max) || (el.min && d < el.min)) { toast(el.max && d > el.max ? `${el.max.replace(/-/g, '.')}까지만 넣을 수 있는 칸입니다.` : `${el.min.replace(/-/g, '.')}부터 넣을 수 있는 칸입니다.`); return; }
    el.value = d; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
  });
  document.addEventListener('copy', (e) => { const el = e.target; if (el && el.tagName === 'INPUT' && ['date', 'month'].includes(el.type) && el.value && e.clipboardData) { e.clipboardData.setData('text/plain', el.value); e.preventDefault(); } });

  /* 보는 방식(달력·목록)과 표의 칸 너비. 다른 컴퓨터에서도 그대로 보이게 자료와 함께 서버에 둔다 */
  const look = (k) => ((store.data.look || {})[k]) || {}, setLook = (k, id, v) => { const all = Object.assign({}, store.data.look), o = Object.assign({}, all[k]); if (v === undefined) delete o[id]; else o[id] = v; all[k] = o; store.data.look = all; store.save(); };
  const mode = (key) => (look('mode')[key] === 'list' ? 'list' : 'cal');
  const modeBox = (key) => `<span class="vmode" role="group" aria-label="보는 방식">${[['cal', '달력보기'], ['list', '목록보기']].map(([k, l]) => `<button type="button" data-vmode="${key}|${k}" data-key="vm-${key}-${k}" aria-pressed="${mode(key) === k}">${l}</button>`).join('')}</span>`;
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-vmode]'); if (!b) return; const [key, k] = b.dataset.vmode.split('|'); if (mode(key) === k) return; setLook('mode', key, k === 'list' ? 'list' : undefined); if (b.closest('dialog')) document.dispatchEvent(new CustomEvent('ltc-mode', { detail: key })); else render(); });
  /* 월 달력. at(날짜) → {in: 칸 안, day: 날짜 단추의 data 속성, off: 회색 칸}. mini는 상자·창 안에 넣는 작은 달력 */
  const CAL_W = ['월', '화', '수', '목', '금', '토', '일'];
  function cal(ym, at, o) {
    const opt = o || {}, y = Number(ym.slice(0, 4)), m = Number(ym.slice(5, 7)), n = new Date(Date.UTC(y, m, 0)).getUTCDate(), lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7, now = new Date(), t = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const l = Array.from({ length: lead }, () => '').concat(Array.from({ length: n }, (_, i) => `${ym}-${String(i + 1).padStart(2, '0')}`)); while (l.length % 7) l.push('');
    const one = (d, i) => { if (!d) return '<div class="cal-d off" role="gridcell"></div>'; const c = at(d) || {}, hol = LTC.attend ? LTC.attend.holiday(d) : '', cls = i % 7 === 6 || hol ? 'sun' : i % 7 === 5 ? 'sat' : '', no = `${Number(d.slice(8))}${hol ? `<small>${esc(hol)}</small>` : ''}${d === t ? '<i>오늘</i>' : ''}`;
      return `<div class="cal-d${d === t ? ' today' : ''}${c.off ? ' gray' : ''}" role="gridcell"><div class="cv-t">${c.day ? `<button type="button" class="cv-n ${cls}" ${c.day}>${no}</button>` : `<b class="cv-n ${cls}">${no}</b>`}${c.top || ''}</div><div class="cv-in">${c.in || ''}</div></div>`; };
    return `<div class="cal cv ${opt.mini ? 'mini' : 'sc'}" role="grid" aria-label="${esc(opt.label || monthLabel(ym))} 달력"><div class="cal-h" role="row">${CAL_W.map((w, i) => `<span role="columnheader"${i === 6 ? ' class="sun"' : i === 5 ? ' class="sat"' : ''}>${w}</span>`).join('')}</div>${Array.from({ length: l.length / 7 }, (_, r) => `<div class="cal-w" role="row">${l.slice(r * 7, r * 7 + 7).map(one).join('')}</div>`).join('')}</div>`;
  }
  const chip = (st, html, data, tip) => (data ? `<button type="button" class="sc-one ${st || ''}" ${data}${tip ? ` title="${esc(tip)}"` : ''}>${html}</button>` : `<span class="sc-one ${st || ''}"${tip ? ` title="${esc(tip)}"` : ''}>${html}</span>`);
  /* 왼쪽에 사람, 오른쪽에 그 사람 달력. list = [[아이디, 이름, 건수, 확인할 것]] */
  const pcal = (list, sel, inner) => `<div class="pcal"><nav class="pc-l" aria-label="사람 고르기">${list.map(([id, name, n, warn]) => `<button type="button" data-pcal="${esc(id)}" data-key="pc-${esc(id)}"${id === sel ? ' aria-current="true"' : ''}><span>${esc(name)}</span>${warn ? `<i class="tagu soon">확인 ${warn}</i>` : ''}<small>${esc(n)}</small></button>`).join('')}</nav>${inner}</div>`;

  /* 순번: 목록 표의 맨 앞에 늘 1부터 매긴 번호를 보인다. 숫자는 화면에서 위에서부터 세므로 정렬하거나 골라 보아도 1, 2, 3… 그대로다.
     인쇄물, 달력·반기 표, 이미 연번·순서가 있는 표에는 넣지 않는다 */
  const NO_NUM = '.nt-g, .ledger, .paysplit, .by, .cal, .papers *, .paper, .paper *, .pp *, .slip *, .static *, .print-only *, .fk-t, #fm-paper *, #lg-paper *, [data-nonum]';
  function numberTable(t) {
    if (!t.tHead || !t.tHead.rows.length || !t.tBodies.length || t.matches(NO_NUM)) return;
    const h = t.tHead.rows[0].cells[0]; if (!h || h.colSpan > 1 || /^(연번|순번|순서|번호|회차)$/.test(h.textContent.replace(/[▲▼\s]/g, ''))) return;
    let left = 0; const add = [];
    Array.from(t.tBodies).forEach((b) => { left = 0; Array.from(b.rows).forEach((r) => { if (left > 0) { left -= 1; return; } const c = r.cells[0]; if (!c) return; if (c.colSpan > 1 || r.classList.contains('bd-count')) return; left = c.rowSpan - 1; if (!c.classList.contains('n0')) add.push(c); }); });
    if (!h.classList.contains('nh')) { if (!add.length) return; const col = t.querySelector('colgroup > col'); if (col && /px$/.test(col.style.width)) col.style.width = `${parseFloat(col.style.width) + 34}px`; else if (getComputedStyle(t).tableLayout === 'fixed') { const w = h.getBoundingClientRect().width / zoomOf(h); if (w) h.style.width = `${Math.round(w) + 34}px`; } t.classList.add('numd'); h.classList.add('nh'); }
    add.forEach((c) => c.classList.add('n0'));
  }
  /* 표의 칸 너비: 제목 줄의 칸 사이를 끌면 왼쪽 칸이 넓어지고 좁아진다. 두 번 누르면 원래대로 */
  const NO_SIZE = '.ff-cal, .papers *, .paper, .paper *, .pp *, .print-only *, #fm-paper *, #lg-paper *', kept = new WeakMap();
  const colKey = (t) => `${document.body.dataset.page || ''}${(/[?&]v=(\w+)/.exec(location.search) || ['', ''])[1]}|${Array.from(t.tHead.rows[0].cells).slice(0, 5).map((h) => h.textContent.replace(/[▲▼\s]/g, '').slice(0, 8)).join('|')}`;
  const canSize = (t) => t && t.tHead && t.tHead.rows.length && !t.tHead.querySelector('[rowspan]') && t.tHead.rows[0].cells.length > 1 && !Array.from(t.tHead.rows[0].cells).some((h) => h.colSpan > 1) && !t.matches(NO_SIZE);
  function sizeTable(t, set) {
    const heads = Array.from(t.tHead.rows[0].cells), box = t.parentElement; let k = kept.get(t); if (!k && !Object.keys(set).some((i) => i < heads.length)) return;   // 이 표에 없는 열의 너비만 있으면 손대지 않는다
    if (!k) { const w = heads.map((h) => h.getBoundingClientRect().width / zoomOf(h)); if (!w.every(Boolean)) return; let g = t.querySelector('colgroup'); if (!g) { g = document.createElement('colgroup'); t.insertBefore(g, t.firstChild); } const own = g.children.length; while (g.children.length < heads.length) g.appendChild(document.createElement('col')); k = { w, g, own, css: Array.from(g.children).map((c) => c.style.width) }; kept.set(t, k); }
    const ids = Object.keys(set).filter((i) => i < heads.length); if (!ids.length) { t.classList.remove('szd'); t.style.width = ''; Array.from(k.g.children).forEach((c, i) => { c.style.width = k.css[i]; }); if (!k.own) k.g.remove(); kept.delete(t); return; }
    const w = k.w.map((n, i) => (set[i] ? Number(set[i]) : n)), room = box.clientWidth - 2, sum = w.reduce((a, n) => a + n, 0), first = Math.min(...ids.map(Number)); let free = w.map((_, i) => i).filter((i) => !set[i] && i > first); if (!free.length) free = w.map((_, i) => i).filter((i) => !set[i]);
    if (sum < room && free.length) { const s = free.reduce((a, i) => a + w[i], 0); free.forEach((i) => { w[i] *= (s + room - sum) / s; }); }
    t.classList.add('szd'); t.style.width = `${Math.round(w.reduce((a, n) => a + n, 0))}px`; Array.from(k.g.children).forEach((c, i) => { c.style.width = `${w[i].toFixed(1)}px`; });
  }
  const sizeAll = () => { const all = look('cols'); if (Object.keys(all).length) $$('table').forEach((t) => { if (!kept.has(t) && canSize(t) && t.offsetParent) { const set = all[colKey(t)]; if (set) sizeTable(t, set); } }); };
  function edgeOf(e) {
    const th = e.target.closest && e.target.closest('thead th'); if (!th || e.pointerType === 'touch') return null; const t = th.closest('table'), r = th.getBoundingClientRect(), i = th.cellIndex; if (!canSize(t)) return null;
    return r.right - e.clientX <= 6 ? { t, i } : e.clientX - r.left <= 5 && i > 0 ? { t, i: i - 1 } : null;
  }
  let drag = null, skip = false;
  document.addEventListener('pointermove', (e) => {
    if (drag) { const n = Math.max(drag.i ? 28 : 60, Math.round(drag.w + (e.clientX - drag.x) / zoomOf(drag.t))); if (n !== drag.set[drag.i]) { drag.moved = true; drag.set[drag.i] = n; sizeTable(drag.t, drag.set); } e.preventDefault(); return; }
    const at = edgeOf(e), old = document.querySelector('th.szh'), th = at && at.t.tHead.rows[0].cells[at.i]; if (old && old !== th) old.classList.remove('szh'); if (th) th.classList.add('szh'); document.documentElement.classList.toggle('szc', !!th);
  });
  document.addEventListener('pointerdown', (e) => { const at = e.button === 0 && edgeOf(e); if (!at) return; e.preventDefault(); skip = true; const key = colKey(at.t); drag = Object.assign(at, { key, x: e.clientX, w: at.t.tHead.rows[0].cells[at.i].getBoundingClientRect().width / zoomOf(at.t), set: Object.assign({}, look('cols')[key]) }); }, true);
  const drop = () => { if (!drag) return; const d = drag; drag = null; if (d.moved) setLook('cols', d.key, d.set); setTimeout(() => { skip = false; }, 0); };
  document.addEventListener('pointerup', drop); document.addEventListener('pointercancel', drop);
  document.addEventListener('click', (e) => { if (skip && e.target.closest && e.target.closest('thead')) { e.preventDefault(); e.stopPropagation(); } skip = false; }, true);
  document.addEventListener('dblclick', (e) => { const at = edgeOf(e); if (!at) return; e.preventDefault(); const key = colKey(at.t), set = Object.assign({}, look('cols')[key]); if (!set[at.i]) return; delete set[at.i]; setLook('cols', key, Object.keys(set).length ? set : undefined); sizeTable(at.t, set); });
  window.addEventListener('beforeprint', () => $$('table.szd').forEach((t) => { sizeTable(t, {}); }));
  window.addEventListener('afterprint', () => sizeAll());
  let wait = 0; window.addEventListener('resize', () => { clearTimeout(wait); wait = setTimeout(() => { $$('table.szd').forEach((t) => sizeTable(t, {})); sizeAll(); }, 150); });
  const numberAll = () => { $$('table').forEach(numberTable); sizeAll(); };
  new MutationObserver((l) => { if (l.some((m) => Array.from(m.addedNodes).some((n) => n.nodeType === 1 && !/^COL/.test(n.tagName) && !(n.classList && /^lns?$/.test(n.className))))) numberAll(); }).observe(document.body, { childList: true, subtree: true });

  function start(fn) {
    renderPage = fn;
    renderRail();
    draw();
  }

  /* ---------- 띠 그래프: 매출이 어디로 가는지 ---------- */
  const PARTS = [
    ['wage', '임금'], ['insurance', '사업주 보험료'], ['severance', '퇴직 적립'], ['expenses', '운영비'], ['profit', '남는 돈'],
  ];

  /* o: {wage, insurance, severance, expenses, profit}, opt.tall: 글자 들어가는 큰 띠, opt.unit(v): 칸 안 글자 */
  function band(o, opt) {
    const t = opt || {};
    const cost = o.wage + o.insurance + o.severance + o.expenses;
    const revenue = cost + o.profit;
    const full = Math.max(cost, revenue);
    if (full <= 0) return `<div class="band${t.tall ? ' tall' : ''} empty"></div>`;
    const parts = PARTS.filter(([k]) => o[k] > 0);
    const share = (v) => (revenue > 0 ? pct(v / revenue) : '–');
    const aria = parts.map(([k, l]) => `${l} ${won(o[k])}(${share(o[k])})`).join(', ') + (o.profit < 0 ? `, 모자라는 돈 ${won(-o.profit)}` : '');
    const loss = o.profit < 0 ? Math.min(1, -o.profit / full) : 0;
    return `<div class="band${t.tall ? ' tall' : ''}${loss ? ' short' : ''}" role="img" aria-label="${esc(aria)}">
      ${parts.map(([k, l]) => {
        const w = o[k] / full;
        const text = t.tall && w > (t.min || 0.1) ? `<span>${t.unit ? t.unit(o[k], l) : share(o[k])}</span>` : '';
        return `<i class="p-${k}" style="flex-grow:${(w * 1000).toFixed(2)}" title="${esc(`${l} ${won(o[k])} (${share(o[k])})`)}">${text}</i>`;
      }).join('')}
      ${loss ? `<b class="loss" style="width:${(loss * 100).toFixed(2)}%" title="${esc('모자라는 돈 ' + won(-o.profit))}"></b>` : ''}
    </div>`;
  }

  const legend = () => `<ul class="legend">${PARTS.map(([k, l]) => `<li><i class="p-${k}"></i>${l}</li>`).join('')}<li><i class="loss"></i>모자라는 돈</li></ul>`;

  /* ---------- 입력 부품 ---------- */
  const attrs = (o) => Object.entries(o || {}).map(([k, v]) => (v === false || v === undefined || v === null ? '' : v === true ? ' ' + k : ` ${k}="${esc(v)}"`)).join('');
  const options = (list, value) => list.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(value === undefined || value === null ? '' : value) ? ' selected' : ''}>${esc(l)}</option>`).join('');
  const select = (list, value, o) => `<select${attrs(o)}>${options(list, value)}</select>`;
  // 숫자 칸. 0과 빈칸은 비워서 보여 준다
  const number = (value, o) => {
    const n = num(value);
    return `<input type="text" inputmode="decimal" autocomplete="off" class="num" value="${value === '' || value === undefined || value === null || (n === 0 && !(o && o.zero)) ? '' : fmt(n)}"${attrs(Object.assign({}, o, { zero: false }))}>`;
  };

  // 수급자·직원처럼 목록이 길면 고를 때 채운다. 줄이 수백 개여도 화면이 느려지지 않는다
  const lists = {};
  function lazySelect(name, list, value, o) {
    lists[name] = list;
    const now = list.find(([v]) => String(v) === String(value || '')) || list[0];
    return `<select${attrs(Object.assign({ 'data-lazy': name }, o))}>${options([now], now[0])}</select>`;
  }
  const fill = (e) => {
    const el = e.target;
    if (!el.dataset || !el.dataset.lazy) return;
    const list = lists[el.dataset.lazy];
    delete el.dataset.lazy;
    el.innerHTML = options(list, el.value);
  };
  document.addEventListener('pointerdown', fill, true);
  document.addEventListener('focusin', fill, true);

  // 이름 찾기: 같은 [data-list] 안에서 data-name에 글자가 없는 줄을 숨긴다
  const finds = {};
  const finder = (key, label) => `<input type="search" class="find" data-find="${key}" data-key="find-${key}" placeholder="${label || '이름 찾기'}" aria-label="${label || '이름 찾기'}" value="${esc(finds[key] || '')}" autocomplete="off">`;
  function applyFind(el) {
    const text = el.value.replace(/\s/g, '');
    finds[el.dataset.find] = el.value;
    $$('[data-name]', el.closest('[data-list]')).forEach((x) => { x.hidden = !has(x.dataset.name, text); });
  }
  document.addEventListener('input', (e) => { if (e.target.dataset.find) applyFind(e.target); });

  /* 여러 줄을 골라 한꺼번에 지우기. key마다 고른 id를 기억해 화면을 다시 그려도 남는다 */
  const picks = {};
  const picksOf = (key) => (picks[key] = picks[key] || new Set());
  const pickBox = (key, id, label) => `<input type="checkbox" data-pick="${key}" data-key="pick-${key}-${id}" value="${id}" aria-label="${esc(label)} 고르기"${picksOf(key).has(id) ? ' checked' : ''}>`;
  // ids: 지금 목록에 있는 줄. 목록에서 사라진 줄은 고른 것에서 뺀다
  function pickAll(key, ids) {
    const set = picksOf(key);
    Array.from(set).forEach((id) => { if (!ids.includes(id)) set.delete(id); });
    return `<input type="checkbox" data-pick-all="${key}" data-key="pick-all-${key}" aria-label="모두 고르기"${ids.length && set.size === ids.length ? ' checked' : ''}>`;
  }
  const pickText = (key, unit) => (picksOf(key).size ? `고른 ${picksOf(key).size}${unit} 삭제` : '고른 것 삭제');
  const pickDel = (key, unit) => `<button type="button" class="btn danger small" data-pick-del="${key}" data-unit="${unit}"${picksOf(key).size ? '' : ' disabled'}>${pickText(key, unit)}</button>`;
  const editText = (key, unit) => (picksOf(key).size ? `고른 ${picksOf(key).size}${unit} 고치기` : '고른 것 고치기');
  const pickEdit = (key, unit) => `<button type="button" class="btn small" data-pick-edit="${key}" data-unit="${unit}"${picksOf(key).size ? '' : ' disabled'}>${editText(key, unit)}</button>`;
  function syncPicks(key) {
    const set = picksOf(key), boxes = $$(`[data-pick="${key}"]`);
    $$(`[data-pick-all="${key}"]`).forEach((b) => { b.checked = boxes.length > 0 && boxes.every((x) => x.checked); });
    $$(`[data-pick-del="${key}"]`).forEach((b) => { b.disabled = !set.size; b.textContent = pickText(key, b.dataset.unit); });
    $$(`[data-pick-edit="${key}"]`).forEach((b) => { b.disabled = !set.size; b.textContent = editText(key, b.dataset.unit); });
  }
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.pick) { if (t.checked) picksOf(t.dataset.pick).add(t.value); else picksOf(t.dataset.pick).delete(t.value); syncPicks(t.dataset.pick); }
    if (t.dataset.pickAll) {
      // 이름 찾기로 숨긴 줄은 그대로 둔다
      $$(`[data-pick="${t.dataset.pickAll}"]`).filter((b) => !b.closest('[hidden]')).forEach((b) => { b.checked = t.checked; if (t.checked) picksOf(b.dataset.pick).add(b.value); else picksOf(b.dataset.pick).delete(b.value); });
      syncPicks(t.dataset.pickAll);
    }
  });
  /* 체크박스가 있는 줄은 줄 아무 데나 눌러도 체크된다. 이름 링크, 단추, 입력 칸, 눌러서 창을 여는 칸은 원래 동작을 그대로 둔다 */
  const rowBox = (tr) => { if (!tr || tr.closest('thead, tfoot, [data-m], .ff-cal')) return null; for (const td of Array.from(tr.cells).slice(0, 2)) { const b = td.querySelector('input[type="checkbox"]'); if (b) return b.disabled || (b.closest('label') && b.closest('label').textContent.trim()) ? null : b; } return null; };
  document.addEventListener('click', (e) => {
    const t = e.target; if (e.defaultPrevented || e.button || !t.closest || !t.isConnected || t.closest('a, button, input, select, textarea, label, summary, [role="button"], [contenteditable="true"], [draggable="true"]')) return;
    if (String(window.getSelection ? window.getSelection() : '').trim()) return; // 글자를 끌어 고르는 중
    const b = rowBox(t.closest('tr')); if (b) b.click();
  });
  const picked = (key) => Array.from(picksOf(key));
  const clearPicks = (key) => picksOf(key).clear();

  /* 압축파일은 안의 파일을 꺼내 함께 넘긴다. accept: 받는 확장자 목록(없으면 모두) */
  async function unzipAll(files, accept) {
    const exts = String(accept || '').split(',').map((s) => s.trim().toLowerCase()).filter((s) => s && s !== '.zip'), img = exts.some((s) => s.startsWith('image/'));
    const ok = (name) => !exts.length || exts.some((x) => x.startsWith('.') && name.toLowerCase().endsWith(x)) || (img && /\.(jpe?g|png|gif|webp|bmp|tiff?)$/i.test(name));
    const out = [];
    for (const file of files) {
      if (!/\.zip$/i.test(file.name) || !LTC.pdfText) { out.push(file); continue; }
      try { const list = (await LTC.pdfText.zipList(file)).filter((z) => ok(z.name)); for (const z of list) out.push(new File([await z.bytes()], z.name)); if (!list.length) toast(`${file.name} 안에 올릴 수 있는 파일이 없습니다.`); }
      catch (e) { toast(`${file.name}을 열지 못했습니다.`); }
    }
    return out;
  }
  /* 파일 고르는 칸 어디서나: 압축파일이 섞여 있으면 풀어서 다시 알린다(스스로 푸는 칸은 data-zip="own") */
  if (typeof document !== 'undefined') document.addEventListener('change', async (e) => {
    const t = e.target; if (!t || t.type !== 'file' || t.dataset.zip === 'own' || !t.multiple || t.dataset.unzipped) return;
    const files = Array.from(t.files || []); if (!files.some((f) => /\.zip$/i.test(f.name))) return;
    e.stopImmediatePropagation();
    const all = await unzipAll(files, t.accept), dt = new DataTransfer(); all.forEach((f) => dt.items.add(f));
    if (!all.length) { t.value = ''; return; }
    t.files = dt.files; t.dataset.unzipped = '1'; t.dispatchEvent(new Event('change', { bubbles: true })); delete t.dataset.unzipped;
  }, true);
  // 파일을 끌어다 놓거나 골라서 받는 자리
  function dropzone(el, onFiles) {
    const on = (yes) => (e) => { e.preventDefault(); el.classList.toggle('over', yes); };
    el.addEventListener('dragover', on(true));
    el.addEventListener('dragleave', on(false));
    el.addEventListener('drop', (e) => { on(false)(e); const fs = Array.from(e.dataTransfer.files); if (fs.length) unzipAll(fs, ($('input[type=file]', el) || {}).accept).then((all) => { if (all.length) onFiles(all); }); });
    const input = $('input[type=file]', el);
    input.addEventListener('change', () => { if (input.files.length) onFiles(Array.from(input.files)); input.value = ''; });
  }

  // 계약에 적힌 금액
  function payText(c) {
    const [label, amount] = c.payType === 'monthly' ? ['월', c.monthly] : c.payType === 'visit' ? ['1회', c.perVisit] : ['시급', c.hourly];
    return num(amount) ? `${label} ${won(num(amount))}` : '금액 없음';
  }
  // 계약 이름. 수급자를 정한 계약이면 수급자 이름을 붙인다
  function contractName(c) {
    const who = c.clientId && store.data.clients.find((x) => x.id === c.clientId);
    return LTC.contractLabel(c) + (c.clientId ? ` (${who ? who.name : '지운 수급자'})` : '');
  }
  function periodText(c) {
    if (c.from && c.to) return `${monthLabel(c.from)}~${c.from.slice(0, 4) === c.to.slice(0, 4) ? `${Number(c.to.slice(5))}월` : monthLabel(c.to)}`;
    return c.from ? monthLabel(c.from) + '부터' : c.to ? monthLabel(c.to) + '까지' : '처음부터';
  }
  function payNote(c) {
    const annual = LTC.annualOn(c), name = LTC.extraNameOf(c);
    const inside = c.payType === 'monthly' ? (annual ? '연차 포함' : '') : c.juhyuIncluded ? (annual ? '주휴·연차 포함' : '주휴 포함') : annual ? '연차 포함, 주휴 별도' : '주휴 별도';
    const adds = (c.adds || []).map((a) => `${a.name || '수당'} ${{ visit: '1회', hour: '1시간', month: '월' }[a.per] || '월'} ${LTC.fmt(a.amount)}원 ${(a.nontax ?? !!LTC.allowanceKind(a.name)) ? "비과세" : "과세"}`);
    return [inside, name !== LTC.OTHER_PAY && `나머지는 ${name}`, c.copayDeduct && '본인부담금 급여공제'].concat(adds).filter(Boolean).join(', ');
  }

  /* 한 직원의 이달 급여를 직접 고친다: 지급·공제 금액, 이달 수당, 기타 공제 */
  function openFix(staffId) {
    const m = monthNow(), p = m.pays.find((x) => x.staff.id === staffId);
    if (!p) return;
    if (m.ledger) { toast('옮겨 온 급여대장의 금액이라 여기서 고치지 않습니다.'); return; }
    if (m.month.closed) { toast('마감한 달입니다. 급여대장에서 마감을 풀고 고치세요.'); return; }
    let dlg = $('#fixdlg');
    if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'fixdlg'; dlg.setAttribute('aria-labelledby', 'fix-title'); document.body.appendChild(dlg); }
    const work = store.monthOf(ym).work, e = work[staffId] || {};
    // 계산된 줄에 기본 항목을 더해 늘 같은 순서로 보여 준다
    const got = p.lines.filter((l) => l.key !== 'allow'), idOf = (l) => `${l.key}|${l.label}`;
    const std = LTC.PAY_ITEMS.map(([key, label, nontax]) => got.find((l) => idOf(l) === `${key}|${label}`) || { key, label, amount: 0, nontax: nontax ? 1 : 0, blank: true });
    const pays = got.filter((l) => !std.includes(l) && l.key.startsWith('base')).concat(std, got.filter((l) => !std.includes(l) && !l.key.startsWith('base')));
    const names = (list) => new Set((list || []).map((a) => a.name));
    const allows = (e.allow || []).concat(LTC.ALLOW_ITEMS.filter(([n]) => !names(e.allow).has(n) && !got.some((l) => l.label === n)).map(([name, nontax]) => ({ name, nontax: !!nontax, amount: 0 })));
    const deducts = (e.deduct || []).concat(LTC.DEDUCT_ITEMS.filter((n) => !names(e.deduct).has(n)).map((name) => ({ name, amount: 0 })));
    const copay = p.deductions.find((d) => d.key === 'copay');
    const auto = (x) => (x.auto === undefined ? x.amount : x.auto);
    const row = (kind, id, x) => `<tr><th scope="row">${esc(x.label)}<span class="sub">${kind === 'pay' ? (x.nontax ? '비과세, ' : '과세, ') : ''}자동 계산 ${won(auto(x))}${x.auto !== undefined ? ', 직접 고침' : ''}</span></th><td class="r">${number(x.amount, { 'data-fix': kind, 'data-id': id, 'data-auto': auto(x), zero: true, 'aria-label': `${x.label} 금액` })}</td></tr>`;
    const extra = (kind, a) => `<div class="row" data-extra="${kind}"><input type="text" data-n aria-label="이름" placeholder="${kind === 'allow' ? '예: 명절 상여' : '예: 가불금'}" value="${esc(a.name || '')}">${number(a.amount, { 'data-a': true, 'aria-label': '금액' })}${kind === 'allow' ? `<span style="display:flex;gap:12px"><label><input type="checkbox" data-nontax${a.nontax ? ' checked' : ''}>비과세</label><label><input type="checkbox" data-grant${a.grant ? ' checked' : ''}>공단 지원금</label></span>` : '<span></span>'}<button type="button" class="link del" data-rowdel>지우기</button></div>`;
    const DED = ['np', 'hi', 'ltc', 'ei', 'tax', 'ltax'];
    dlg.innerHTML = `<form method="dialog" novalidate><div class="body"><h2 id="fix-title">${esc(p.staff.name)} ${monthLabel(ym)} 급여 고치기</h2>
      <p class="hint">금액을 바꾸면 자동 계산 대신 그 금액으로 지급합니다. 세금과 보험료는 바뀐 급여로 다시 계산합니다. 칸을 비우면 자동 계산으로 돌아갑니다. 이달 급여만 바뀝니다.</p>
      ${kpis([['지급 총액 (세전)', won(p.gross)], ['공제 합계', won(p.gross - p.net)], ['실수령액', won(p.net), '', 'plum'], ['사업주 부담 보험료', won(p.employer.total)]])}
      <div class="fixcols"><div><h3>지급 항목</h3>
        ${pays.length ? `<table class="bulk"><tbody>${pays.map((l) => row('pay', `${l.key}|${l.label}`, l)).join('')}</tbody></table>` : '<p class="hint">계산된 지급 항목이 없습니다.</p>'}
        <h3>이달 수당</h3><p class="hint">금액을 넣은 줄만 저장합니다. 이름과 비과세 여부는 바꿀 수 있습니다.</p><div class="mini" data-list="allow">${allows.map((a) => extra('allow', a)).join('')}</div><button type="button" class="link" data-add="allow">수당 추가</button></div>
      <div><h3>공제 항목</h3>
        <table class="bulk"><tbody>${p.deductions.filter((d) => DED.includes(d.key)).map((d) => row('ded', d.key, d)).join('')}
          ${row('ded', 'copay', Object.assign({}, copay || { amount: 0 }, { label: '가족요양 본인부담금 공제' }))}</tbody></table>
        <h3>기타 공제</h3><div class="mini" data-list="deduct">${deducts.map((a) => extra('deduct', a)).join('')}</div><button type="button" class="link" data-add="deduct">공제 추가</button></div></div>
      <p class="hint">계속 쓰는 금액은 <a href="${link('contracts')}">급여계약</a>에서, 보험 적용은 <a href="${link('staff')}">직원</a>에서, 연장·휴일 시간은 <a href="${link('work')}">근무·수당</a>에서 고치세요.</p></div>
      <div class="foot">${p.fixes ? '<button type="button" class="btn danger" id="fix-reset">자동 계산으로 되돌리기</button>' : ''}<button type="button" class="btn" id="fix-cancel">닫기</button><button type="submit" class="btn main">저장</button></div></form>`;
    const form = $('form', dlg);
    const done = (text) => { store.save(); dlg.close(); renderRail(); render(); toast(text); };
    form.addEventListener('click', async (ev) => {
      if (ev.target.id === 'fix-cancel') dlg.close();
      if (ev.target.dataset.add) { const k = ev.target.dataset.add; $(`[data-list="${k}"]`, form).insertAdjacentHTML('beforeend', extra(k, {})); $(`[data-list="${k}"] .row:last-child [data-n]`, form).focus(); }
      if (ev.target.matches('[data-rowdel]')) ev.target.closest('.row').remove();
      if (ev.target.id === 'fix-reset') {
        if (!await ask('직접 고친 금액을 지우고 자동 계산으로 되돌릴까요? 이달 수당과 기타 공제는 그대로 둡니다.')) return;
        const en = work[staffId] || {}; delete en.fix; done('자동 계산으로 되돌렸습니다.');
      }
    });
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const en = work[staffId] = work[staffId] || {}, fix = { pay: {}, ded: {} };
      $$('[data-fix]', form).forEach((x) => {
        if (x.value.trim() === '' || num(x.value) === num(x.dataset.auto)) return;
        fix[x.dataset.fix][x.dataset.id] = Math.max(0, num(x.value));
      });
      if (Object.keys(fix.pay).length + Object.keys(fix.ded).length) en.fix = fix; else delete en.fix;
      const read = (kind) => $$(`[data-extra="${kind}"]`, form).map((r) => {
        const a = { name: r.querySelector('[data-n]').value.trim(), amount: Math.max(0, num(r.querySelector('[data-a]').value)) };
        if (kind === 'allow') { if (r.querySelector('[data-nontax]').checked) a.nontax = true; if (r.querySelector('[data-grant]').checked) a.grant = true; }
        return a;
      }).filter((a) => a.amount);
      en.allow = read('allow'); en.deduct = read('deduct');
      done('저장했습니다.');
    });
    dlg.showModal();
  }

  /* 저장·백업 이력. 이 기기에만 남기고 서버로 보내지 않는다 */
  const LOGKEY = 'ltc-pay.log';
  const eventLog = () => { try { return JSON.parse(localStorage.getItem(LOGKEY)) || []; } catch (e) { return []; } };
  function logEvent(kind) {
    const d = store.data, note = `직원 ${d.staff.length}명 · 수급자 ${d.clients.length}명 · ${Object.keys(d.months).length}개월`;
    try { localStorage.setItem(LOGKEY, JSON.stringify([{ at: new Date().toISOString(), kind, note }].concat(eventLog()).slice(0, 30))); } catch (e) { /* 무시 */ }
  }
  // 서버에 저장한 때가 바뀌면 적어 둔다
  LTC.whenReady(() => {
    if (!LTC.cloud) return;
    let last = LTC.cloud.state.at; if (LTC.arch) setTimeout(() => LTC.arch.flush(), 6000);
    railSave();
    LTC.cloud.onChange(() => { railSave(); saveCard(); const at = LTC.cloud.state.at; if (at && at !== last) { last = at; logEvent('서버 저장'); } });
  });

  async function backup() {
    const pw = await LTC.safe.ask(true); if (!pw) return;
    try { await lockAndSave(pw); } catch (e) { toast('백업 파일을 만들지 못했습니다. 다시 눌러 주세요.'); }
  }
  async function lockAndSave(pw) {
    let kept = null; if (LTC.arch && Object.keys(store.data.arch || {}).length) { toast('보관한 지난 달 기록까지 모으는 중입니다. 잠시 기다려 주세요.'); kept = await LTC.arch.dump(); LTC.arch.rest([ym]); if (kept.miss.length && !await ask(`지난 달 기록 ${kept.miss.length}개월을 불러오지 못했습니다. 나머지만 백업할까요?`)) return; }
    const { loadError, ...plain } = store.data; if (kept) plain.archFull = kept.out;
    const file = await LTC.safe.lock(JSON.stringify(plain), pw); logEvent('백업 파일 받기'); if (LTC.cloud && LTC.cloud.jot) LTC.cloud.jot('백업', '백업 파일');
    download(`마음이음_백업_${new Date(Date.now() + 324e5).toISOString().slice(0, 10)}.mieum`, file, 'application/octet-stream');
  }
  /* 확인 창. 지우는 일은 붉은 단추로 묻는다. 누른 답을 돌려준다 */
  const nativeConfirm = window.confirm;
  function ask(text) {
    if (window.confirm !== nativeConfirm) return Promise.resolve(window.confirm(text)); // 점검 도구가 바꿔 끼운 경우
    const danger = /삭제|지울|지우고|되돌릴 수 없/.test(text), cut = text.indexOf('?') + 1;
    const dlg = document.createElement('dialog'); dlg.className = 'ask'; dlg.setAttribute('aria-labelledby', 'ask-title');
    dlg.innerHTML = `<form method="dialog"><div class="body"><h2 id="ask-title">${esc(cut ? text.slice(0, cut) : text)}</h2>${cut && text.slice(cut).trim() ? `<p>${esc(text.slice(cut).trim())}</p>` : ''}</div>
      <div class="foot"><button type="submit" class="btn" value="no">취소</button><button type="submit" class="btn ${danger ? 'danger solid' : 'main'}" value="yes">${danger ? (/삭제/.test(text) ? '삭제하기' : '지우기') : '확인'}</button></div></form>`;
    document.body.appendChild(dlg);
    return new Promise((done) => {
      dlg.addEventListener('close', () => { const yes = dlg.returnValue === 'yes'; dlg.parentNode.removeChild(dlg); done(yes); });
      dlg.showModal(); $('button[value=no]', dlg).focus();
    });
  }

  /* 창을 열 때마다 ‘목록으로’ 줄을 달고, 소제목마다 카드로 묶는다. 칸과 단추는 그대로 옮기기만 한다 */
  function dress(dlg) {
    if (dlg.id !== 'dlg' && dlg.id !== 'fixdlg') return;
    const body = $('.body', dlg), title = body && $('h2', body);
    if (!body || !title || $('.dlg-back', body)) return;
    const page = ($('.pagehead h1') || {}).textContent || '';
    const back = document.createElement('button'); back.type = 'button'; back.className = 'link dlg-back';
    back.textContent = `← ${page.replace(/^\d+년 /, '')} 목록으로`;
    back.onclick = () => { const no = $$('.foot button', dlg).find((b) => /^(취소|닫기)$/.test(b.textContent.trim())); if (no) no.click(); else dlg.close(); };
    body.insertBefore(back, body.firstChild);
    if (dlg.id !== 'dlg' || !Array.from(body.children).some((x) => x.tagName === 'H3')) return;
    let card = null, seen = false;
    Array.from(body.children).forEach((x) => {
      if (x === back || x === title) return;
      if (!seen && x.tagName === 'P') return; // 제목 바로 아래 안내 글
      if (x.tagName === 'H3' || !card) { card = document.createElement('section'); card.className = 'dcard'; body.insertBefore(card, x); }
      seen = true; card.appendChild(x);
    });
  }
  /* 칸 이름 뒤의 별표를 이름과 한 덩어리로 묶는다. 따로 두면 표 모양 칸에서 별표가 줄을 차지한다 */
  function stars(dlg) { dlg.querySelectorAll('.f > .req').forEach((r) => { const p = r.parentElement, s = document.createElement('span'); s.className = 'f-n'; p.insertBefore(s, p.firstChild); while (s.nextSibling && s.nextSibling !== r) s.append(s.nextSibling); s.append(r); }); }
  const showModal = HTMLDialogElement.prototype.showModal;
  HTMLDialogElement.prototype.showModal = function () {
    dress(this); stars(this); setTimeout(() => stars(this), 0);
    if (!this.dressed) { this.dressed = true; new MutationObserver(() => { dress(this); setTimeout(() => stars(this), 0); }).observe(this, { childList: true }); }
    return showModal.call(this);
  };

  function toast(text) {
    // 창이 열려 있을 때 뜨는 말은 대개 빠진 칸 안내라, 창 맨 위에도 붉게 보여 준다
    const open = $$('dialog[open]').pop(), body = open && !open.classList.contains('ask') && $('.body', open);
    if (body && !/했습니다\.?$|됐습니다\.?$|불러왔습니다\.?$/.test(text)) {
      let warn = $('.dlg-err', body);
      if (!warn) { warn = document.createElement('p'); warn.className = 'notice error dlg-err'; warn.setAttribute('role', 'alert'); const h = $('h2', body); if (h) h.after(warn); else body.insertBefore(warn, body.firstChild); }
      warn.textContent = text; body.scrollTop = 0;
      // 안내 글에 이름이 나온 칸에 붉은 테두리를 친다. 그 칸을 고치면 지운다
      $$('label.f.bad', body).forEach((l) => l.classList.remove('bad'));
      $$('label.f', body).forEach((l) => {
        const name = (l.firstChild && l.firstChild.nodeType === 3 ? l.firstChild.textContent : (l.querySelector('span') || {}).textContent || '').replace(/\(.*?\)/g, ' ').trim();
        if (!name || !name.split(/\s+/).some((w) => w.length >= 2 && text.includes(w))) return;
        l.classList.add('bad');
        const clear = () => { l.classList.remove('bad'); l.removeEventListener('input', clear); l.removeEventListener('change', clear); };
        l.addEventListener('input', clear); l.addEventListener('change', clear);
      });
    }
    let el = $('#toast');
    if (!el) { el = document.createElement('div'); el.id = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.textContent = text;
    el.classList.add('on');
    clearTimeout(toast.t);
    toast.t = setTimeout(() => el.classList.remove('on'), 2600);
  }

  function download(name, text, type) {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function csv(name, rows) {
    const cell = (c) => {
      let s = String(c === null || c === undefined ? '' : c);
      if (typeof c === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s; // 엑셀 수식으로 실행되지 않게
      return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    download(name, '\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n'), 'text/csv;charset=utf-8');
  }

  /* 화면 위 숫자 카드. list: [이름, 값, 설명, 모양(teal·plum·bad·surplus)] */
  // 긴 안내는 표 옆에 늘어놓지 않고 '도움말'을 눌러 본다
  const help = (html) => `<details class="helpd"><summary class="btn small">도움말</summary><div>${html}</div></details>`;
  document.addEventListener('click', (e) => { document.querySelectorAll('details.helpd[open]').forEach((d) => { if (!d.contains(e.target)) d.open = false; }); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') document.querySelectorAll('details.helpd[open]').forEach((d) => { d.open = false; }); });
  /* 파일을 올린 이력. 무엇을 언제 올려 어떻게 채웠는지만 적는다(파일 이름·사람 이름은 적지 않는다) */
  const upLog = {
    add(page, what, rows, note) { const l = Array.isArray(store.data.upLog) ? store.data.upLog : [], d = new Date(); store.data.upLog = [{ id: store.id(), at: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, page, what, rows, note }].concat(l).slice(0, 120); },
    html(page, guide) { const l = (Array.isArray(store.data.upLog) ? store.data.upLog : []).filter((x) => x.page === page), day = (d) => `${d.slice(2, 4)}.${d.slice(5).replace('-', '.')}`;
      return `<div class="two-pn"><section class="pn"><header><h2>어떤 파일을 올리면 무엇이 채워지나</h2></header><div class="scroll">${guide}</div></section><section class="pn"><header><h2>올린 이력</h2><small>${l.length}건</small></header><div class="scroll"><table class="bd v2 lk" data-sort-keep><thead><tr><th scope="col">올린 날</th><th scope="col">자료</th><th scope="col">줄 수</th><th scope="col">채운 결과</th></tr></thead><tbody>${l.map((x) => `<tr><td>${day(x.at)}</td><td class="l">${esc(x.what)}</td><td>${LTC.fmt(x.rows)}</td><td class="l">${esc(x.note)}</td></tr>`).join('') || '<tr class="bd-none"><td colspan="4">아직 올린 자료가 없습니다.</td></tr>'}</tbody></table></div></section></div>`; },
  };
  const kpis = (list, big) => `<div class="kpis${big ? ' big' : ''}">${list.filter(Boolean).map(([k, v, s, c]) => `<div class="kpi${c ? ' ' + c : ''}"><span class="k">${k}</span><span class="v">${v}</span>${s ? `<span class="s">${s}</span>` : ''}</div>`).join('')}</div>`;

  /* ---------- 공통 알림 ---------- */
  const empty = (text, action) => `<div class="empty-state"><p>${text}</p>${action || ''}</div>`;
  // 같은 일이 여러 명에게 있으면 한 줄로 묶고, 수정할 일을 먼저 보여 준다
  function groupWarnings(list) {
    const groups = new Map();
    list.forEach((w) => { const k = w.level + (w.group || w.text); groups.set(k, (groups.get(k) || []).concat(w)); });
    return Array.from(groups.values()).map((g) => {
      const names = Array.from(new Set(g.map((w) => w.who).filter(Boolean)));
      return { level: g[0].level, tag: g[0].tag, text: g.length > 1 ? g[0].group || g[0].text : g[0].text, who: names.length > 1 ? `${names[0]} 외 ${names.length - 1}명` : names[0] || '', names, page: pageOf(g[0]) };
    }).sort((a, b) => (a.level !== 'error') - (b.level !== 'error') || !a.tag - !b.tag);
  }
  const warningsHtml = (list) => `<ul class="checks">${groupWarnings(list).map((w) => `<li class="${w.level}"><b>${w.tag || (w.level === 'error' ? '수정' : '확인')}</b><span>${w.who ? `<strong${w.names.length > 1 ? ` title="${esc(w.names.join(', '))}"` : ''}>${esc(w.who)}</strong> ` : ''}${esc(w.text)}${w.page && here !== w.page ? ` <a href="${link(w.page)}">${FIX_LABEL[w.page]}</a>` : ''}</span></li>`).join('')}</ul>`;

  // 예전에 국민연금과 건강보험을 함께 꺼 둔 직원. 이제 60시간과 나이로 자동 판단하므로 바꿀지 묻는다
  const oldIns = () => store.data.staff.filter((s) => s.ins && !s.ins.set && s.ins.np === false && s.ins.hi === false);
  function oldInsNotice() {
    const n = oldIns().length;
    return n ? `<div class="notice"><p>국민연금과 건강보험을 함께 꺼 둔 직원이 ${n}명 있습니다. 이제 월 60시간과 나이를 보고 자동으로 떼거나 빼므로 꺼 둘 필요가 없습니다.</p><div class="actions"><button type="button" class="btn small" data-old-ins="auto">자동 판단으로 바꾸기</button><button type="button" class="btn small" data-old-ins="keep">꺼 둔 채로 두기</button></div></div>` : '';
  }
  document.addEventListener('click', (e) => {
    const how = e.target.dataset && e.target.dataset.oldIns;
    if (!how) return;
    const ids = new Set(oldIns().map((s) => s.id));
    store.data.staff = store.data.staff.map((s) => (ids.has(s.id) ? Object.assign({}, s, { ins: Object.assign({}, s.ins, how === 'auto' ? { np: true, hi: true } : {}, { set: true }) }) : s));
    store.save(); render(); toast(how === 'auto' ? `${ids.size}명을 자동 판단으로 바꿨습니다.` : '그대로 두었습니다.');
  });

  function notices(month) {
    const r = month.rates;
    const out = [];
    if (store.data.loadError) out.push('<p class="notice error">저장된 자료를 읽지 못했습니다. 지금 입력하면 기존 자료를 덮어씁니다. 설정·백업에서 백업 파일을 먼저 불러오세요.</p>');
    if (month.month.closed) out.push(`<p class="notice">${monthLabel(month.ym)} 급여는 마감했습니다. 고치려면 <a href="${link('payroll')}">급여대장</a>에서 마감을 푸세요.</p>`);
    if (store.data.sample) out.push(`<p class="notice">예시 자료를 보고 있습니다. 실제 자료를 넣기 전에 <a href="${link('settings')}#data">설정·백업</a>에서 모두 지우세요.</p>`);
    if (month.ledger && ['paynow', 'payroll', 'profit', 'payslip'].includes(document.body.dataset.page)) {
      const g = month.ledger; out.push(g.bad ? `<p class="notice error">${monthLabel(month.ym)} 급여대장을 불러오지 못했습니다. 인터넷과 <a href="${link('settings')}">서버 로그인</a>을 확인하세요. <button type="button" class="btn small" id="arch-again">다시 불러오기</button></p>` : g.wait ? `<p class="notice" role="status">${monthLabel(month.ym)} 급여대장을 불러오는 중입니다…</p>` : `<p class="notice no-print">${monthLabel(month.ym)}은 옮겨 온 급여대장의 금액 그대로입니다.${g.miss.length ? ` 방문 기록은 있는데 급여대장에 없는 직원: ${g.miss.map(esc).join(', ')}.` : ''}${month.part && document.body.dataset.page === 'profit' ? ' 방문 실적이 일부만 들어 있어 매출과 수익률은 맞지 않습니다.' : ''} <a class="btn small" href="${link(`pays?v=old&ym=${month.ym}`)}">항목별로 보기</a></p>`);
    }
    if (month.noPay && ['paynow', 'payroll', 'profit'].includes(document.body.dataset.page)) {
      out.push(`<p class="notice error">일한 직원 ${month.noPay}명의 급여가 빠져 있습니다${unready(month) ? '' : '. 실제로 남는 돈은 아래보다 적습니다'}. <a href="${link('contracts')}">급여계약에서 금액 정하기</a></p>`);
    }
    if (r.fallback) out.push(`<p class="notice error">${month.ym.slice(0, 4)}년 기준값이 없어 ${r.year}년 값으로 계산했습니다.${r.wageYear !== r.year ? ` 최저임금은 ${r.wageYear}년 값(${won(r.minWage)})을 썼습니다.` : ''} <a href="${link('settings')}">설정</a>에서 확인하세요.</p>`);
    return out.join('');
  }

  // 지출·매출 요약을 띠 그래프 값으로
  const bandOf = (m) => ({ wage: m.cost.wage, insurance: m.cost.employer, severance: m.cost.severance, expenses: m.cost.expenses, profit: m.profit });

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-month]');
    if (b) changeMonth(store.shiftMonth(ym, Number(b.dataset.month)));
  });
  document.addEventListener('change', (e) => { if (e.target.id === 'month-input' || e.target.matches('[data-ympick]')) changeMonth(e.target.value); if (e.target.name === 'ui-year') { const t = today(); changeMonth(t.slice(0, 4) === e.target.value ? t.slice(0, 7) : `${e.target.value}-12`); } });
  // 다른 창이 한꺼번에 넣은 기록을 큰 저장소에서 다시 읽었다. 글자를 넣는 중이면 끝난 뒤에 그린다
  document.addEventListener('ltc-big', () => { const go = () => { if (LTC.ui.typing && LTC.ui.typing()) { setTimeout(go, 3000); return; } renderRail(); render(); }; go(); });
  // 다른 창에서 고친 내용을 덮어쓰지 않도록 다시 읽는다
  window.addEventListener('storage', (e) => { if (LTC.big && !LTC.cloud && e.newValue && (e.key === LTC.big.KEY || LTC.big.news(e.key, e.newValue))) { store.load(); renderRail(); render(); } }); // 서버 저장이 켜진 화면은 cloud.js가 맡는다

  /* 연락처 양식 통일: 010-0000-0000, 02-000-0000, 031-000-0000, 1588-0000. 자릿수가 맞지 않으면 적은 그대로 둔다 */
  LTC.phone = (v) => {
    const s = String(v == null ? '' : v).trim(), d = s.replace(/^\+82[\s-]?/, '0').replace(/\D/g, '');
    if (!d || /[^\d\s().+-]/.test(s)) return s;
    if (/^02\d{7,8}$/.test(d)) return `02-${d.slice(2, -4)}-${d.slice(-4)}`;
    if (/^0\d{9,10}$/.test(d)) return `${d.slice(0, 3)}-${d.slice(3, -4)}-${d.slice(-4)}`;
    if (/^1\d{7}$/.test(d)) return `${d.slice(0, 4)}-${d.slice(4)}`;
    return s;
  };
  // 연락처 칸은 적고 나가면 바로 양식을 맞춘다. 저장하는 쪽보다 먼저 돈다
  const isTel = (el) => el && el.tagName === 'INPUT' && (el.type === 'tel' || /^(tel|fax|phone|slipPhone|guardianTel)$/.test(el.name || el.dataset.org || el.dataset.f || ''));
  document.addEventListener('change', (e) => { if (isTel(e.target)) e.target.value = LTC.phone(e.target.value); }, true);

  /* 저절로 다시 여는 일은 하지 않는다. 새 판이 올라오면 메뉴를 누를 때 주소에 번호(ver)를 붙여, 브라우저가 기억해 둔 옛 화면 대신 처음부터 새 화면을 연다. 번호는 화면이 열리자마자 주소에서 뗀다 */
  // 지금 무엇을 적는 중인지: 창이 열려 있거나, 적은 글이 아직 들어가지 않았거나, 방금 칸을 눌렀을 때. 목록상자·찾기·달 고르기를 누른 채 둔 것은 적는 중이 아니다
  const isField = (el) => !!el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && !/^(checkbox|radio|search|button|submit)$/.test(el.type); let editAt = null, editMs = 0;
  document.addEventListener('focusin', (e) => { if (isField(e.target)) editMs = Date.now(); });
  document.addEventListener('input', (e) => { if (isField(e.target) && e.target.tagName !== 'SELECT') { editAt = e.target; editMs = Date.now(); } }, true);
  ['change', 'focusout'].forEach((n) => document.addEventListener(n, (e) => { if (e.target === editAt) editAt = null; }, true));
  const typing = () => { const a = document.activeElement; return !!document.querySelector('dialog[open]') || (isField(a) && (a === editAt || Date.now() - editMs < 20000)); };
  let looked = 0;
  function lookNew() {
    if (document.visibilityState === 'hidden' || Date.now() - looked < 60000 || /[?&]link=1\b/.test(location.search)) return; looked = Date.now();
    const x = document.createElement('script'); x.src = `assets/js/version.js?t=${looked}`;
    x.onload = () => { x.remove(); railSave(); }; x.onerror = () => x.remove(); document.head.appendChild(x);
  }
  document.addEventListener('visibilitychange', lookNew); window.addEventListener('focus', lookNew); setInterval(lookNew, 300000);
  window.addEventListener('pageshow', (e) => { if (e.persisted) looked = 0; lookNew(); });
  const fresh = (url) => { const u = new URL(url, location.href), n = newest(); if (n && u.origin === location.origin && /(\/|\.html)$/.test(u.pathname) && !/\/view\.html$/.test(u.pathname)) u.searchParams.set('ver', n); return u.href; };
  /* 수급자·직원 기본정보 아래 줄: 이 사람의 서비스 기록을 쓰는 화면으로 바로 간다 */
  const goList = (label, list, id) => { const l = list.filter(([p]) => canOpen(p)), q = id ? encodeURIComponent(id) : ''; return l.length ? `<div class="wide pv-go no-print"><dt>${label}</dt><dd>${l.map(([p, t]) => `<a href="${link(p)}${!q ? '' : p === 'weekly' ? `?sel=${q}` : `&c=${q}`}">${t}</a>`).join('')}</dd></div>` : ''; };
  const goTo = (url) => { location.href = fresh(url); };
  document.addEventListener('click', (e) => {   // 다른 처리가 끝난 뒤, 그대로 넘어가는 링크만
    const a = e.target.closest ? e.target.closest('a[href]') : null; if (!a || a.hasAttribute('download') || /^(#|blob:|data:|mailto:|tel:|javascript:)/.test(a.getAttribute('href')) || (a.pathname === location.pathname && a.search === location.search && a.hash)) return;
    const was = a.getAttribute('href'), to = fresh(a.href); if (to === a.href) return; a.href = to; setTimeout(() => a.setAttribute('href', was), 0);
  }, true);

  /* 왼쪽 명단의 맨 윗줄: 누르면 그 칸 차례로, 다시 누르면 거꾸로 */
  /* 명단 폭: 칸마다 글자가 들어가는 만큼만 쓴다. 첫 칸은 이름. 화면이 넓어져도 늘어나지 않는다. more: 고르기 칸 */
  const listWidth = (cols, more) => `--cols:34px minmax(${cols[0]}px, 1fr) ${cols.slice(1).map((n) => `${n}px`).join(' ')};--lw:${Math.max(310, cols.reduce((a, n) => a + n, 0) + 72 + (more || 0))}px`;
  const longest = (list, least) => Math.max(least, ...list.map((t) => String(t || '').length));
  const sortHead = (cls, cols, ord) => `<div class="${cls}">${cols.map(([k, l]) => `<button type="button" data-ord="${k}" title="${l} 차례로 보기" aria-pressed="${ord.k === k}">${l}<i aria-hidden="true">${ord.k === k ? (ord.d > 0 ? '▲' : '▼') : ''}</i></button>`).join('')}</div>`;
  const onSort = (cls, ord, base = { k: ord.k, d: ord.d }) => document.addEventListener('click', (e) => { const b = e.target.closest(`.${cls} [data-ord]`); if (!b) return; if (ord.k === b.dataset.ord && ord.d < 0) { ord.k = base.k; ord.d = base.d; } else if (ord.k === b.dataset.ord) ord.d = -1; else { ord.k = b.dataset.ord; ord.d = 1; } render(); });

  /* 인정번호 - 발행번호 - 시퀀스 번호를 한 줄에. 이름은 인정번호만 보이고 뒤 두 칸은 화면 읽기 이름만 둔다.
     o: cls 칸 너비, hint 아래 글, fixed 인정번호는 보기만, bare 칸만(자료 올리기 표) */
  function certNo(v, o) {
    const p = o || {}, box = (k, l, max, ph) => `<input type="text" class="cn-${k}" ${p.bare ? `data-v="${k}"` : `name="${k}"`} value="${esc(v[k] || '')}" maxlength="${max}" placeholder="${ph}" aria-label="${l}" title="${l}"${k === 'no' ? (p.fixed ? ' disabled' : '') : ' inputmode="numeric"'} autocomplete="off">`;
    const row = `<div class="cn">${box('no', '인정번호', 26, 'L0000000000')}<i aria-hidden="true">-</i>${box('issueNo', '발행번호', 3, '000')}<i aria-hidden="true">-</i>${box('seqNo', '시퀀스 번호', 5, '000')}</div>`;
    return p.bare ? row : `<div class="f${p.cls ? ` ${p.cls}` : ''}"><span>인정번호</span>${row}${p.hint ? `<span class="hint">${p.hint}</span>` : ''}</div>`;
  }
  /* 읽는 글: 서류에 적힌 모양 그대로 L0000000000-000 (000) */
  const certText = (no, issue, seq) => `${no || ''}${issue ? `${no ? '-' : ''}${issue}` : ''}${seq ? ` (${seq})` : ''}`.trim();
  // 번호를 통째로 붙여 넣으면 세 칸에 나눠 넣는다
  document.addEventListener('input', (e) => { const t = e.target; if (!t.matches || !t.matches('.cn .cn-no') || !LTC.clientImport) return; const P = LTC.clientImport.partsOf(t.value), at = t.closest('.cn'); if (!P.no || !P.issueNo) return; t.value = P.no; [['issueNo', P.issueNo], ['seqNo', P.seqNo]].forEach(([k, x]) => { const b = at.querySelector(`.cn-${k}`); if (x) { b.value = x; if (b.dataset.v) b.dispatchEvent(new Event('change', { bubbles: true })); } }); });
  LTC.ui = {
    payTo, certNo, certText,
    pages: PAGES,
    me, noPay: () => !level(5), canOpen, mayMonth, level, lvl, gate, menuOf: (id) => PAGES.findIndex((g) => g.items.some((x) => Array.isArray(x) && (x[0] === id || (x[3] || []).includes(id)))),
    sortHead, onSort, goTo, goList, listWidth, longest, dateText, has, renderNow, typing, mode, modeBox, monthNav, monthWait, cal, chip, pcal, tut,
    $, $$, esc, won, pct, monthLabel, link, start, render, renderRail, band, legend, PARTS, select, lazySelect, number, finder, openFix, pickBox, pickAll, pickDel, pickEdit, picked, clearPicks, dropzone, payText, payNote, contractName, periodText, bar, icon, kpis, help, upLog, ask, eventLog, toast, download, backup, pageOf, csv, empty, groupWarnings, unready, warningsHtml, notices, oldInsNotice, bandOf,
    looks: { now: lookNow, put: putLook, save: saveLook, lch, unlch, onOf, contrast, MAIN, GROUND, BAR },
    get ym() { return ym; },
    goMonth: changeMonth,
    month: monthNow,
    app: $('#app'),
  };
})();
