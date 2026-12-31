/* 화면에 서명 받는 칸. 손가락·펜·마우스로 그은 획을 짧은 글로 남긴다. 제공기록지, 계약서, 급여제공계획이 함께 쓴다 */
(() => {
  const LTC = window.LTC, clean = (d) => (/^[ML\d ]{4,9000}$/.test(d || '') ? d : '');
  // kept: 보관함에 있는 서명 그림. 새로 그으면 없어진다
  const pad = (k, title, d, kept) => `<div class="sg-one"><b>${title}</b><div class="sg-pad" data-sg="${k}" role="img" aria-label="${title} 서명 칸"><svg viewBox="0 0 300 100" preserveAspectRatio="none"><path d="${clean(d)}"/></svg><span class="sg-hint"${clean(d) || kept ? ' hidden' : ''}>여기에 서명</span>${kept && !clean(d) ? `<span class="sg-kept">${kept}</span>` : ''}</div><button type="button" class="link" data-sgx="${k}">다시 쓰기</button></div>`;
  /* done(k): 한 획을 긋거나 지울 때 부른다 */
  function pads(form, done) {
    form.querySelectorAll('.sg-pad').forEach((el) => { const path = el.querySelector('path'), hint = el.querySelector('.sg-hint'); let on = false, last = null;
      const at = (e) => { const b = el.getBoundingClientRect(); return [Math.round((e.clientX - b.left) / b.width * 300), Math.round((e.clientY - b.top) / b.height * 100)].map((v, i) => Math.max(0, Math.min(i ? 100 : 300, v))); };
      el.addEventListener('pointerdown', (e) => { if (el.classList.contains('off')) return; e.preventDefault(); on = true; try { el.setPointerCapture(e.pointerId); } catch (x) { /* 못 잡아도 그린다 */ } last = at(e); hint.hidden = true; const k = el.querySelector('.sg-kept'); if (k) k.remove(); path.setAttribute('d', `${path.getAttribute('d')}M${last.join(' ')}L${last.join(' ')}`); });
      el.addEventListener('pointermove', (e) => { if (!on) return; const p = at(e); if (Math.abs(p[0] - last[0]) + Math.abs(p[1] - last[1]) < 3) return; last = p; const d = path.getAttribute('d'); if (d.length < 8800) path.setAttribute('d', `${d}L${p.join(' ')}`); });
      ['pointerup', 'pointercancel'].forEach((n) => el.addEventListener(n, () => { if (on) setWay(form.closest('form') || form, 'app'); if (on && done) done(el.dataset.sg); on = false; }));
    });
  }
  const signOf = (form, k) => { const el = form.querySelector(`[data-sg="${k}"] path`); return el ? clean(el.getAttribute('d')) : ''; };
  /* 서명방법: 앱 서명과 출력물 서명 가운데 하나. 화면에 그으면 앱 서명이 된다 */
  const way = (x) => { const v = x.paper ? 'paper' : x.app || x.sg || x.sgC || x.sgG ? 'app' : ''; return `<div class="f"><span>서명방법</span><span class="sg-way" data-sgway role="group" aria-label="서명방법">${[['app', '앱 서명'], ['paper', '출력물 서명']].map(([k, l]) => `<label class="ck"><input type="checkbox" name="sg-way" value="${k}"${v === k ? ' checked' : ''}> ${l}</label>`).join('')}</span></div>`; };
  const wayOf = (form) => { const e = form.querySelector('[data-sgway] input:checked'); return e ? e.value : ''; };
  const setWay = (form, k) => { if (form) form.querySelectorAll('[data-sgway] input').forEach((e) => { e.checked = e.value === k; }); };
  document.addEventListener('change', (e) => { if (e.target.name === 'sg-way' && e.target.checked) setWay(e.target.form, e.target.value); });
  LTC.signPad = { pad, pads, signOf, clean, way, wayOf };
})();
