/* 휴대폰에 앱으로 설치하기. 브라우저가 설치를 허락하면 바로 설치 창을 띄우고, 아니면 어디를 눌러야 하는지 알려 준다 */
(function () {
  const LTC = window.LTC = window.LTC || {}, inside = window.top !== window; let ask = null;
  const on = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true, phone = () => window.matchMedia('(max-width: 1023px) and (pointer: coarse)').matches;
  const ua = navigator.userAgent, apple = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), inApp = /KAKAOTALK|NAVER\(|Instagram|FBAN|FBAV|Line\//i.test(ua), samsung = /SamsungBrowser/.test(ua);
  const show = () => document.querySelectorAll('[data-app-add]').forEach((b) => { b.hidden = inside || on() || !(ask || phone()); });
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ask = e; show(); });
  window.addEventListener('appinstalled', () => { ask = null; show(); if (LTC.ui) LTC.ui.toast('휴대폰에 설치했습니다. 홈 화면의 마음이음을 누르면 열립니다.'); });
  const steps = () => (inApp ? ['오른쪽 위(또는 아래)의 메뉴를 누릅니다.', "'다른 브라우저로 열기'를 눌러 크롬으로 엽니다.", "크롬에서 '앱 설치'를 다시 누릅니다."] : apple ? ['사파리 아래쪽의 공유 단추(네모에 위쪽 화살표)를 누릅니다.', "'홈 화면에 추가'를 누릅니다.", "오른쪽 위 '추가'를 누릅니다."] : samsung ? ['아래쪽의 메뉴 단추(세 줄)를 누릅니다.', "'현재 페이지 추가'를 누르고 '홈 화면'을 고릅니다.", "'추가'를 누릅니다."] : ['크롬 오른쪽 위의 점 세 개(⋮)를 누릅니다.', "'앱 설치' 또는 '홈 화면에 추가'를 누릅니다.", "'설치'를 누릅니다."]);
  function help() {
    const d = document.createElement('dialog'); d.id = 'app-add'; d.setAttribute('aria-labelledby', 'app-add-t');
    d.innerHTML = `<form method="dialog"><h2 id="app-add-t">휴대폰에 앱으로 설치하기</h2><ol>${steps().map((s) => `<li>${s}</li>`).join('')}</ol><p>설치하면 홈 화면에 마음이음이 생깁니다. 이미 설치했다면 홈 화면에서 여세요.</p><div class="foot"><button type="submit" class="btn main">확인</button></div></form>`;
    d.addEventListener('close', () => d.remove()); document.body.appendChild(d); d.showModal();
  }
  document.addEventListener('click', async (e) => {
    const b = e.target.closest && e.target.closest('[data-app-add]'); if (!b) return; if (!ask) { help(); return; }
    const p = ask; ask = null; try { await p.prompt(); await p.userChoice; } catch (x) { help(); } show();
  });
  LTC.app = { btn: (text) => `<button type="button" class="btn app-add" data-app-add${inside || on() || !(ask || phone()) ? ' hidden' : ''}>${text || '앱 설치'}</button>`, on, show };
  if (!inside && 'serviceWorker' in navigator && location.protocol === 'https:' || (!inside && 'serviceWorker' in navigator && location.hostname === '127.0.0.1')) window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => { /* 설치만 안 될 뿐 쓰는 데는 지장이 없다 */ }); });
})();
