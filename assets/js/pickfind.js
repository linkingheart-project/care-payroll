/* 사람을 고르는 목록상자: 직원이나 수급자가 든 목록상자를 누르면 이름을 쳐서 찾는 칸이 함께 열린다.
   원래 목록상자는 그대로 두고 고른 값을 넣어 준 뒤 바뀜을 알리므로, 화면마다 따로 고칠 것이 없다 */
(() => {
  const LTC = window.LTC, { esc, has } = LTC.ui; let open = null, seq = 0;
  /* 목록상자에 든 것이 직원인가 수급자인가. 보기의 절반 넘게 그쪽 사람이면 그렇다고 본다 */
  function kindOf(options, data) {
    const l = options.filter((o) => String(o.value) !== ''), d = data || {}; if (!l.length) return '';
    const of = (list) => { const ids = new Set((list || []).map((p) => String(p.id))), names = new Set((list || []).map((p) => p.name).filter(Boolean)); return l.filter((o) => ids.has(String(o.value)) || names.has(String(o.value)) || names.has(String(o.text).trim())).length; };
    const s = of(d.staff), c = of(d.clients); if (Math.max(s, c) * 2 <= l.length) return ''; return c > s ? 'client' : 'staff';
  }
  LTC.pickFind = { kindOf };
  if (typeof document === 'undefined') return;

  const who = (s) => (!s || s.tagName !== 'SELECT' || s.disabled || s.multiple || s.size > 1 || s.closest('form.rd') && !s.closest('.rd-on') && !s.matches('.rd-on') ? '' : kindOf(Array.from(s.options), LTC.store.data));
  function shut(back) { if (!open) return; const { s, box } = open; open = null; box.remove(); s.removeAttribute('aria-expanded'); if (back && s.isConnected) s.focus({ preventScroll: true }); }
  function place() {
    if (!open) return; const { s, box } = open; if (!s.isConnected) { shut(); return; }
    const r = s.getBoundingClientRect(), V = window.visualViewport, H = V ? V.height : innerHeight, W = innerWidth, w = Math.min(Math.max(r.width, 260), W - 16), low = H - r.bottom - 10, high = r.top - 10, up = low < 240 && high > low;
    box.style.width = `${w}px`; box.style.left = `${Math.max(8, Math.min(r.left, W - w - 8))}px`;
    if (W <= 760) { box.style.top = '56px'; box.style.bottom = 'auto'; box.style.maxHeight = `${Math.max(180, H - 70)}px`; box.style.left = '8px'; box.style.width = `${W - 16}px`; return; }
    box.style.maxHeight = `${Math.min(380, Math.max(180, up ? high : low))}px`; box.style.top = up ? 'auto' : `${r.bottom + 4}px`; box.style.bottom = up ? `${innerHeight - r.top + 4}px` : 'auto';
  }
  function draw() {
    const { s, box, q } = open, ul = box.querySelector('ul'), l = Array.from(s.options).map((o, i) => ({ o, i })).filter(({ o }) => !o.disabled && !o.hidden && (String(o.value) === '' ? !q.value.trim() : has(o.text, q.value)));
    open.list = l; open.at = Math.max(0, q.value.trim() ? 0 : l.findIndex((x) => x.i === s.selectedIndex));
    ul.innerHTML = l.map(({ o, i }, n) => `<li role="option" id="pf-${open.n}-${n}" data-pf="${n}" aria-selected="${i === s.selectedIndex}">${esc(o.text)}</li>`).join('') || '<li class="none">찾는 이름이 없습니다</li>'; mark();
  }
  function mark() { const { box, at, q, n } = open; box.querySelectorAll('li[data-pf]').forEach((x, i) => x.classList.toggle('on', i === at)); const x = box.querySelector('li.on'); if (x) { x.scrollIntoView({ block: 'nearest' }); q.setAttribute('aria-activedescendant', `pf-${n}-${at}`); } else q.removeAttribute('aria-activedescendant'); }
  function take(n) { const { s, list } = open, x = list[n]; if (!x) return; const same = s.selectedIndex === x.i; shut(true); if (same) return; s.selectedIndex = x.i; s.dispatchEvent(new Event('input', { bubbles: true })); s.dispatchEvent(new Event('change', { bubbles: true })); }
  function show(s, kind, first) {
    shut(); const n = seq += 1, box = document.createElement('div'), label = kind === 'client' ? '수급자 이름 찾기' : '직원 이름 찾기'; box.className = 'pf no-print'; if ('popover' in box) box.popover = 'manual';
    box.innerHTML = `<input type="search" role="combobox" aria-expanded="true" aria-controls="pf-l${n}" aria-label="${label}" placeholder="${label}" autocomplete="off"><ul role="listbox" id="pf-l${n}" aria-label="${kind === 'client' ? '수급자' : '직원'}"></ul>`;
    (s.closest('dialog') || document.body).appendChild(box); if (box.showPopover) box.showPopover(); const q = box.querySelector('input'); open = { s, box, q, list: [], at: 0, n }; s.setAttribute('aria-expanded', 'true');
    if (first) q.value = first; place(); draw(); q.focus({ preventScroll: true });
    q.addEventListener('input', (e) => { e.stopPropagation(); if (open) draw(); }); q.addEventListener('change', (e) => e.stopPropagation());
    q.addEventListener('keydown', (e) => { if (!open) return; const l = open.list.length, k = e.key;
      if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); shut(true); } else if (k === 'Tab') shut(true); else if (k === 'Enter') { e.preventDefault(); e.stopPropagation(); if (!e.isComposing) take(open.at); }
      else if (l && ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp'].includes(k)) { e.preventDefault(); const d = { ArrowDown: 1, ArrowUp: -1, PageDown: 8, PageUp: -8 }[k]; open.at = Math.max(0, Math.min(l - 1, open.at + d)); mark(); } });
    box.addEventListener('mousedown', (e) => { if (e.target !== q) e.preventDefault(); });
    box.addEventListener('click', (e) => { e.stopPropagation(); const li = e.target.closest('[data-pf]'); if (li) take(Number(li.dataset.pf)); });
  }
  document.addEventListener('mousedown', (e) => {
    if (open && !open.box.contains(e.target)) { const was = open.s; shut(); if (e.target === was) { e.preventDefault(); return; } }
    if (e.button) return; const s = e.target.closest && e.target.closest('select'), k = who(s); if (!k) return; e.preventDefault(); s.focus({ preventScroll: true }); show(s, k);
  }, true);
  document.addEventListener('keydown', (e) => {
    const s = e.target; if (!s || s.tagName !== 'SELECT' || e.ctrlKey || e.metaKey || !(e.key.length === 1 || e.key === 'Enter' || e.key === 'Process' || e.keyCode === 229 || (e.altKey && e.key === 'ArrowDown'))) return; const k = who(s); if (!k) return;
    const typed = e.key.length === 1 && e.key !== ' ' ? e.key : ''; if (e.key !== 'Process' && e.keyCode !== 229) e.preventDefault(); show(s, k, typed);
  }, true);
  document.addEventListener('scroll', (e) => { if (open && !open.box.contains(e.target) && innerWidth > 760) place(); }, true);
  window.addEventListener('resize', place); if (window.visualViewport) window.visualViewport.addEventListener('resize', place);
})();
