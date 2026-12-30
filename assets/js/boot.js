/* 기록을 큰 저장소에서 먼저 읽은 뒤 나머지 화면 파일을 차례대로 연다. 파일 목록은 이 줄의 data-next에 있다 */
(() => {
  const LTC = window.LTC, me = document.currentScript, v = (me.src.split('?')[1] || ''), list = (me.dataset.next || '').split(' ').filter(Boolean), late = []; let done = false;
  LTC.whenReady = (f) => { if (done) setTimeout(f, 0); else late.push(f); };   // 화면 파일을 모두 연 뒤에 할 일
  list.forEach((n) => { const l = document.createElement('link'); l.rel = 'preload'; l.as = 'script'; l.href = `assets/js/${n}.js?${v}`; document.head.appendChild(l); });
  const go = () => list.forEach((n, i) => { const s = document.createElement('script'); s.src = `assets/js/${n}.js?${v}`; s.async = false; if (i === list.length - 1) s.onload = () => { done = true; document.documentElement.dataset.ready = '1'; late.splice(0).forEach((f) => setTimeout(f, 0)); }; document.body.appendChild(s); });
  // 화면이 늦게 그려져 브라우저가 못 하는 두 가지: 주소의 #자리로 가기, 새로고침·뒤로 가기 때 보던 높이로 돌아가기
  const SK = 'ltc-pay.scroll', mark = () => location.pathname + location.search;
  window.addEventListener('pagehide', () => { try { sessionStorage.setItem(SK, JSON.stringify([mark(), window.scrollY])); } catch (e) { /* 무시 */ } });
  LTC.whenReady(() => {
    const nav = (performance.getEntriesByType('navigation')[0] || {}).type, el = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (nav === 'reload' || nav === 'back_forward') { try { const [u, y] = JSON.parse(sessionStorage.getItem(SK)) || []; if (u === mark() && y && !window.scrollY) { window.scrollTo(0, y); return; } } catch (e) { /* 무시 */ } }
    if (el && !window.scrollY) el.scrollIntoView();
  });
  LTC.big.boot().then(go, go);
})();
