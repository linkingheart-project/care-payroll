/* 휴대폰 화면의 틀: 위 한 줄, 아래 다섯 칸, 펼치는 메뉴. 단추와 조건 칸은 한 줄로 접고, 명단은 누른 사람만 크게 보인다. 컴퓨터 화면에는 아무것도 바꾸지 않는다 */
(function () {
  const LTC = window.LTC, B = document.body, inner = B.classList.contains('embed') || B.classList.contains('solo'); if (inner || !document.getElementById('rail')) return;
  const mq = window.matchMedia('(max-width: 760px)'), $ = (s) => document.querySelector(s), { link, esc } = LTC.ui, here = B.dataset.page, q = location.search;
  const svg = (p) => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const ICON = { home: '<path d="m4 11 8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>', who: '<circle cx="12" cy="8" r="4"/><path d="M4.500 20c.6-4 3.700-6 7.500-6s6.900 2 7.500 6"/>', day: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>', log: '<path d="M6 3h9l4 4v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M9 11h7M9 15h7"/>', menu: '<path d="M4 7h16M4 12h16M4 17h16"/>' };
  const TABS = [['index', '홈', ICON.home, here === 'index'], ['clients', '수급자', ICON.who, here === 'clients'], ['schedule?v=day', '오늘 방문', ICON.day, here === 'schedule' && /v=day/.test(q)], ['board?g=c-duty', '업무일지', ICON.log, here === 'board' && /g=c-duty/.test(q)]].filter((t) => LTC.ui.canOpen(t[0]));
  const top = document.createElement('div'); top.id = 'mtop'; top.innerHTML = `<button type="button" class="m-back" data-mback>${svg('<path d="m15 5-7 7 7 7"/>')}명단</button><a class="m-brand" href="${link('index')}"><img src="assets/logo.png" alt="" width="29" height="28"><strong>마음이음</strong></a><span id="msave"></span>`;
  const nav = document.createElement('nav'); nav.id = 'mnav'; nav.setAttribute('aria-label', '자주 쓰는 화면'); nav.innerHTML = TABS.map(([id, l, i, on]) => `<a href="${link(id)}"${on ? ' aria-current="page"' : ''}>${svg(i)}<span>${l}</span></a>`).join('') + `<button type="button" data-mmenu aria-expanded="false" aria-controls="rail"${TABS.some((t) => t[3]) ? '' : ' class="here"'}>${svg(ICON.menu)}<span>메뉴</span></button>`;
  B.insertBefore(top, $('#rail')); B.appendChild(nav);
  if (window.LTC_PRACTICE_ON) B.classList.add('m-act', 'm-fil', 'm-all');   // 따라 해 보기에서는 접지 않는다

  /* 펼치는 메뉴 */
  const menu = (on) => { B.classList.toggle('m-menu', on); nav.querySelector('[data-mmenu]').setAttribute('aria-expanded', String(on)); if (on) { const a = $('#rail .rgroup.on'); $('#rail').scrollTop = a ? Math.max(0, a.offsetTop - 70) : 0; } };
  /* 서버에 저장하지 못할 때만 위 줄에 알린다 */
  const save = () => { const n = $('#railnew'), f = $('#railfix b'), el = $('#msave'), t = n ? '새 화면으로 바꾸기' : f ? (/저장하지 않는/.test(f.textContent) ? '로그인하기' : f.textContent) : '', h = t ? `<button type="button" data-msave class="${n ? 'new' : 'bad'}">${esc(t)}</button>` : ''; if (el.dataset.t !== h) { el.dataset.t = h; el.innerHTML = h; } };
  /* 명단에서 한 사람을 누르면 그 사람만, 뒤로 가면 다시 명단 */
  const one = (on) => { B.classList.toggle('m-one', on); window.scrollTo(0, 0); };
  if (/[?&](sel|tab|id)=/.test(q)) B.classList.add('m-one');
  window.addEventListener('popstate', () => { if (B.classList.contains('m-one')) one(false); });

  /* 화면을 새로 그릴 때마다 접는 단추를 단다 */
  function dress() {
    document.querySelectorAll('#app > .pagehead .actions').forEach((a) => { if (!a.querySelector(':scope > .m-more')) a.insertAdjacentHTML('beforeend', '<button type="button" class="btn m-more" data-mact aria-label="단추 더 보기"></button>'); const n = Array.from(a.querySelectorAll('.btn:not(.main):not(.up):not(.m-more)')).filter((b) => !b.hidden).length; a.classList.toggle('m-few', n < 2); });
    document.querySelectorAll('#app .bd-bar').forEach((x) => { const l = Array.from(x.querySelectorAll(':scope > .fsel')); l.forEach((f) => { if (/^(연도|월|날짜|보기)/.test(f.textContent.trim())) f.classList.add('m-keep'); }); if (l.filter((f) => !f.classList.contains('m-keep') && !f.classList.contains('on')).length > 1 && !x.querySelector(':scope > .m-fsw')) { const at = x.querySelector(':scope > .find'), h = '<button type="button" class="btn m-fsw" data-mfil>조건</button>'; if (at) at.insertAdjacentHTML('afterend', h); else x.insertAdjacentHTML('afterbegin', h); } });
  }
  let wait = 0; const later = () => { if (!wait && mq.matches) wait = requestAnimationFrame(() => { wait = 0; dress(); save(); }); };
  [$('#app'), $('#rail')].forEach((x) => new MutationObserver(later).observe(x, { childList: true, subtree: true })); mq.addEventListener('change', () => { menu(false); later(); }); later();

  document.addEventListener('click', (e) => {
    const t = e.target; if (!t.closest || !mq.matches) return;
    if (t.closest('[data-mmenu]')) { menu(!B.classList.contains('m-menu')); return; } if (t.closest('[data-mact]')) { B.classList.toggle('m-act'); return; } if (t.closest('[data-mfil]')) { B.classList.toggle('m-fil'); return; }
    if (t.closest('[data-msave]')) { const b = $('#railnew') || $('#railfix'); if (b) b.click(); return; }
    if (t.closest('[data-mback]')) { if (history.state && history.state.ltcOne) history.back(); else one(false); return; }
    { const r = t.closest('#rail .rbtn'); if (r) { setTimeout(() => { $('#rail').scrollTop = Math.max(0, r.getBoundingClientRect().top - $('#rail').getBoundingClientRect().top + $('#rail').scrollTop - 12); }, 0); return; } }
    if (t.closest('#rail a, #railfix')) { menu(false); return; }
    if (!B.classList.contains('m-all') && t.closest('.cl2 > .cl-list .cl-row') && !t.closest('.picking')) { if (!B.classList.contains('m-one')) { try { history.pushState({ ltcOne: 1 }, ''); } catch (x) { /* 주소를 못 바꾸면 단추로만 돌아간다 */ } } setTimeout(() => one(true), 0); }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && B.classList.contains('m-menu')) menu(false); });
})();
