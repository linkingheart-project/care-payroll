/* 모든 페이지가 함께 쓰는 화면 부품: 왼쪽 색인, 월 선택, 띠 그래프, 입력 처리 */
(function () {
  const LTC = window.LTC;
  const store = LTC.store;
  const { fmt, num } = LTC;

  store.load();

  const PAGES = [
    { group: '이달 업무', items: [
      ['index', '현황'], ['services', '서비스 실적'], ['work', '근무·수당'], ['payroll', '급여대장'], ['expenses', '운영비'], ['profit', '수익률'],
    ] },
    { group: '기본 정보', items: [['staff', '직원'], ['clients', '수급자']] },
    { group: '도구', items: [['simulator', '시급 시뮬레이션']] },
    { group: '관리', items: [['settings', '설정·백업'], ['guide', '계산 기준']] },
  ];

  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (s) => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, (c) => ESC[c]);
  const won = (n) => fmt(Math.round(n)) + '원';
  const pct = (n, d) => (n === null || !Number.isFinite(n) ? '–' : (n * 100).toFixed(d === undefined ? 1 : d) + '%');
  const monthLabel = (ym) => Number(ym.slice(0, 4)) + '년 ' + Number(ym.slice(5, 7)) + '월';
  const href = (page) => (page === 'index' ? './' : page + '.html');
  const here = document.body.dataset.page;
  const filePage = location.protocol === 'file:';
  const link = (page) => (page === 'index' && filePage ? 'index.html' : href(page));

  const $ = (sel, el) => (el || document).querySelector(sel);
  const $$ = (sel, el) => Array.from((el || document).querySelectorAll(sel));

  let ym = store.currentMonth();
  let renderPage = () => {};

  /* ---------- 왼쪽 색인 ---------- */
  function renderRail() {
    const active = here === 'payslip' ? 'payroll' : here;
    const closed = store.data.months[ym] && store.data.months[ym].closed;
    $('#rail').innerHTML = `
      <a class="brand" href="${link('index')}">${esc(store.data.org.name || '요양기관 급여·수익')}</a>
      <div class="month" role="group" aria-label="작업 월">
        <button type="button" data-month="-1" aria-label="이전 달">‹</button>
        <label><span class="sr">작업 월 선택</span><input type="month" id="month-input" value="${ym}" min="2026-01" max="2099-12"><span aria-hidden="true">${monthLabel(ym)}</span></label>
        <button type="button" data-month="1" aria-label="다음 달">›</button>
      </div>
      ${closed ? '<p class="closed-tag">급여 마감됨</p>' : ''}
      <nav aria-label="페이지">
        ${PAGES.map((g) => `<div class="tabs"><p>${g.group}</p>${g.items.map(([id, label]) =>
          `<a href="${link(id)}"${id === active ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</div>`).join('')}
      </nav>`;
    // 좁은 화면에서는 탭이 가로로 넘치므로 지금 페이지가 보이게 민다
    const nav = $('#rail nav'), now = $('#rail [aria-current]');
    if (nav.scrollWidth > nav.clientWidth) nav.scrollLeft = now.offsetLeft - nav.offsetLeft - 40;
  }

  function changeMonth(next) {
    if (!/^\d{4}-\d{2}$/.test(next) || next < '2026-01') return;
    ym = next;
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

  function flush() {
    if (pointerDown) return;
    pending = false;
    const a = document.activeElement;
    const key = a && a.dataset ? a.dataset.key : null;
    const scrollers = $$('.scroll').map((x) => x.scrollLeft);
    renderPage();
    $$('.scroll').forEach((x, i) => { x.scrollLeft = scrollers[i] || 0; });
    if (key) {
      const el = document.querySelector(`[data-key="${CSS.escape(key)}"]`);
      if (el) { el.focus({ preventScroll: true }); if (el.select && el.tagName === 'INPUT' && el.type === 'text') el.select(); }
    }
  }
  function render() { pending = true; setTimeout(flush, 0); }

  function start(fn) {
    renderPage = fn;
    renderRail();
    fn();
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

  function toast(text) {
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

  /* ---------- 공통 알림 ---------- */
  const empty = (text, action) => `<div class="empty-state"><p>${text}</p>${action || ''}</div>`;
  const warningsHtml = (list) => `<ul class="checks">${list.map((w) => `<li class="${w.level}"><b>${w.level === 'error' ? '수정' : '확인'}</b><span>${w.who ? `<strong>${esc(w.who)}</strong> ` : ''}${esc(w.text)}</span></li>`).join('')}</ul>`;

  function notices(month) {
    const r = month.rates;
    const out = [];
    if (store.data.loadError) out.push('<p class="notice error">저장된 자료를 읽지 못했습니다. 지금 입력하면 기존 자료를 덮어씁니다. 설정·백업에서 백업 파일을 먼저 불러오세요.</p>');
    if (month.month.closed) out.push(`<p class="notice">${monthLabel(month.ym)} 급여는 마감했습니다. 고치려면 <a href="${link('payroll')}">급여대장</a>에서 마감을 푸세요.</p>`);
    if (store.data.sample) out.push(`<p class="notice">예시 자료를 보고 있습니다. 실제 자료를 넣기 전에 <a href="${link('settings')}#data">설정·백업</a>에서 모두 지우세요.</p>`);
    if (r.fallback) out.push(`<p class="notice error">${month.ym.slice(0, 4)}년 기준값이 없어 ${r.year}년 값으로 계산했습니다. <a href="${link('settings')}">설정</a>에서 확인하세요.</p>`);
    return out.join('');
  }

  // 지출·매출 요약을 띠 그래프 값으로
  const bandOf = (m) => ({ wage: m.cost.wage, insurance: m.cost.employer, severance: m.cost.severance, expenses: m.cost.expenses, profit: m.profit });

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-month]');
    if (b) changeMonth(store.shiftMonth(ym, Number(b.dataset.month)));
  });
  document.addEventListener('change', (e) => { if (e.target.id === 'month-input') changeMonth(e.target.value); });
  // 다른 창에서 고친 내용을 덮어쓰지 않도록 다시 읽는다
  window.addEventListener('storage', (e) => { if (e.key === 'ltc-pay.v1') { store.load(); renderRail(); render(); } });

  LTC.ui = {
    $, $$, esc, won, pct, monthLabel, link, start, render, renderRail, band, legend, PARTS, select, number, toast, download, csv, empty, warningsHtml, notices, bandOf,
    get ym() { return ym; },
    month: () => LTC.computeMonth(store.data, ym),
    app: $('#app'),
  };
})();
