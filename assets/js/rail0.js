/* 메뉴를 옮길 때 왼쪽 메뉴가 사라졌다 다시 나오지 않게 한다: 앞 화면의 메뉴를 첫 화면부터 그대로 보이고, 오른쪽은 새 화면이 다 되면 한 번에 바뀐다.
   화면을 그리기 전에 돌아야 해서 #rail 바로 뒤에 적는다. 실제 메뉴는 ui.js가 달라진 곳만 고쳐 그린다 */
(() => {
  try { const c = localStorage.getItem('ltc-look'); if (c && !document.getElementById('ltc-look')) { const s = document.createElement('style'); s.id = 'ltc-look'; s.textContent = c; document.head.appendChild(s); } } catch (e) { /* 저장 못 하는 브라우저 */ }   // 디자인 설정에서 고른 모양을 첫 화면부터
  if (window !== window.top || /[?&](embed|solo)=/.test(location.search)) return;
  const KEY = 'ltc-pay.rail', rail = document.getElementById('rail'), root = document.documentElement;
  try { if (localStorage.getItem('ltc-rail') === 'mini') root.classList.add('rail-mini'); } catch (e) { /* 저장 못 하는 브라우저 */ }   // 접어 둔 메뉴는 첫 화면부터 접힌 채로
  const put = () => { try { const f = rail.querySelector('.fly:not([hidden])'); if (rail.querySelector('nav')) sessionStorage.setItem(KEY, JSON.stringify({ html: rail.innerHTML, top: f ? f.scrollTop : 0 })); } catch (e) { /* 저장 못 하는 브라우저 */ } };
  window.addEventListener('pagehide', put);
  // 메뉴에 마우스를 올리거나 손을 대면 그 화면을 미리 받아 둔다(화면 글만, 자료는 아님)
  const got = new Set(), warm = (e) => { const a = e.target.closest && e.target.closest('a[href]'); if (!a || a.target || a.origin !== location.origin || !/\.html$/.test(a.pathname)) return; const u = a.href.split('#')[0]; if (got.has(u) || u === location.href.split('#')[0]) return; got.add(u); const l = document.createElement('link'); l.rel = 'prefetch'; l.as = 'document'; l.href = u; document.head.appendChild(l); };
  let slow = 0; rail.addEventListener('pointerover', (e) => { clearTimeout(slow); slow = setTimeout(() => warm(e), 60); }); document.addEventListener('pointerdown', warm, { passive: true });
  try {
    const was = JSON.parse(sessionStorage.getItem(KEY)); if (was && was.html) {
      rail.innerHTML = was.html; const page = location.pathname.split('/').pop() || './', all = Array.from(rail.querySelectorAll('a[href]')), q = new URLSearchParams(location.search);
      // 주소가 가장 많이 맞는 메뉴를 고른다
      const fit = (a) => { const [p, s] = a.getAttribute('href').split('?'); if (p !== page) return -1; const l = Array.from(new URLSearchParams(s || '')); return l.every(([k, v]) => q.get(k) === v) ? l.length : -1; };
      const to = all.map((a) => [fit(a), a]).filter(([n]) => n >= 0).sort((a, b) => b[0] - a[0])[0];
      if (to) {
        all.forEach((a) => a.removeAttribute('aria-current')); to[1].setAttribute('aria-current', 'page');
        rail.querySelectorAll('.rgroup').forEach((g) => { const on = g.contains(to[1]), b = g.querySelector('.rbtn'), f = g.querySelector('.fly'); g.classList.toggle('on', on); b.setAttribute('aria-expanded', String(on)); if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); f.hidden = !on; });
      }
      if (root.classList.contains('rail-mini') && matchMedia('(min-width: 1024px)').matches) rail.querySelectorAll('.rgroup').forEach((g) => { g.querySelector('.rbtn').setAttribute('aria-expanded', 'false'); const f = g.querySelector('.fly'); f.hidden = true; f.removeAttribute('style'); });
      const f = rail.querySelector('.fly:not([hidden])'); if (f && was.top) f.scrollTop = was.top;
    }
  } catch (e) { /* 처음 여는 화면 */ }
  // 오른쪽은 새 화면이 다 그려질 때까지 앞 화면을 보여 준다(오래 걸려도 app.css에 적은 시간까지만)
  window.addEventListener('pagereveal', (e) => {
    const t = e.viewTransition; if (!t) return; [t.ready, t.finished, t.updateCallbackDone].forEach((p) => p && p.catch(() => {}));
    const end = () => { if (root.dataset.ready !== '1') return false; requestAnimationFrame(() => setTimeout(() => t.skipTransition(), 0)); return true; };
    if (!end()) { const o = new MutationObserver(() => { if (end()) o.disconnect(); }); o.observe(root, { attributes: true, attributeFilter: ['data-ready'] }); }
  });
})();
