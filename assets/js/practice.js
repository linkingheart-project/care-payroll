/* 따라 해 보기(업무흐름도)의 연습 화면 안에서만 움직인다: 저장 공간을 통째로 가상 자료로 바꾸고 서버와 잇지 않는다.
   다른 화면 파일보다 먼저 열려야 한다. 연습 창이 아니면 아무 일도 하지 않는다 */
(function (root) {
  if (typeof document === 'undefined') return;
  let box = null;
  for (let w = root; ; w = w.parent) { try { if (w.frameElement && w.frameElement.dataset.practice !== undefined) { box = w.parent.LTC_PRACTICE || null; if (!box) w.stop(); break; } } catch (e) { break; } if (w === w.parent) break; }
  if (!box) return;
  const store = (m) => ({ getItem: (k) => (m.has(String(k)) ? m.get(String(k)) : null), setItem: (k, v) => { m.set(String(k), String(v)); }, removeItem: (k) => { m.delete(String(k)); }, clear: () => m.clear(), key: (i) => { const k = Array.from(m.keys())[i]; return k === undefined ? null : k; }, get length() { return m.size; } });
  const put = (k, v) => Object.defineProperty(root, k, { value: v, configurable: true });
  put('localStorage', store(box.mem)); put('sessionStorage', store(box.ses)); put('indexedDB', undefined);
  put('LTC_PRACTICE_ON', true);
  const say = (t) => { try { root.LTC.ui.toast(t); } catch (e) { /* 화면이 다 열리기 전 */ } };
  put('fetch', () => Promise.reject(new TypeError('연습 화면은 서버와 잇지 않습니다')));
  put('open', () => { say('연습 화면에서는 새 창을 열지 않습니다.'); return null; });
  root.addEventListener('storage', (e) => e.stopImmediatePropagation(), true);   // 다른 창에서 고친 실제 자료를 따라가지 않는다
  document.addEventListener('click', (e) => { const a = e.target.closest && e.target.closest('a[href]'); if (!a) return; const u = new URL(a.href, location.href); if (a.target === '_blank' || (/^https?:$/.test(u.protocol) && u.origin !== location.origin)) { e.preventDefault(); e.stopImmediatePropagation(); say('연습 화면에서는 새 창을 열지 않습니다.'); } }, true);
  document.documentElement.dataset.practice = '1';
})(typeof window === 'undefined' ? globalThis : window);
