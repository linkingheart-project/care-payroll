/* 떠 있는 창: 제목 줄을 끌어 옮기고, ‘새 창’을 누르면 따로 떼어 낸다.
   새 창은 같은 화면을 한 번 더 열어 똑같은 창을 띄운 것이다. 창의 글이 같으면 넘기고, 다르면 새 창에는 보기만 하는 사본을 띄우고 원래 창을 그대로 둔다. 새 창이 저절로 닫히는 일은 없다 */
(() => {
  const LTC = window.LTC, app = document.getElementById('app'), KEY = (/[?&]solo=([\w-]+)/.exec(location.search) || [])[1], wide = () => window.innerWidth > 760;
  const NOT = '#tour, .ask, #lk-ask, #nt-pick, #au-win, #au-done, #delivery, #up-win, #bd-frame', tidy = (t) => String(t || '').replace(/\s+/g, ' ').trim(), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const openOnes = () => Array.from(document.querySelectorAll('dialog[open]')), titleOf = (d) => tidy((d.querySelector('h2') || {}).textContent || d.getAttribute('aria-label'));

  /* ---------- 옮기기 ---------- */
  let drag = null;
  const back = (d) => { ['margin', 'left', 'top', 'right', 'bottom', 'position'].forEach((k) => { d.style[k] = ''; }); };
  function grip(e) {   // 끌 수 있는 자리: 제목 줄과 아래 단추 줄의 빈 곳
    const t = e.target, d = t.closest && t.closest('dialog[open]'); if (!d || KEY || !wide()) return null; const c = t.closest('button, a, input, select, textarea, label, [tabindex]:not(.ppw-body)'); if (c && c !== d && d.contains(c)) return null;
    const h = t.closest('h2, .ppw-top, .foot'); if (!h || h.closest('dialog') !== d) return null;
    return h.matches('.foot') || h.getBoundingClientRect().top - d.getBoundingClientRect().top < 40 ? d : null;
  }
  document.addEventListener('pointerdown', (e) => {
    if (e.button) return; const d = grip(e); if (!d) return; const r = d.getBoundingClientRect();
    drag = { d, dx: e.clientX - r.left, dy: e.clientY - r.top, x: e.clientX, y: e.clientY, w: r.width, h: r.height, on: false };
  });
  document.addEventListener('pointermove', (e) => {
    if (!drag) return; if (!(e.buttons & 1)) { stop(); return; }
    if (!drag.on) { if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) < 5) return; drag.on = true; document.body.classList.add('win-drag'); }
    const x = Math.min(window.innerWidth - 140, Math.max(140 - drag.w, e.clientX - drag.dx)), y = Math.min(window.innerHeight - 50, Math.max(0, e.clientY - drag.dy));   // 제목 줄은 늘 화면 안에 남는다
    Object.assign(drag.d.style, { position: 'fixed', margin: '0', right: 'auto', bottom: 'auto', left: `${x}px`, top: `${y}px` }); e.preventDefault();
  });
  function stop() { if (drag && drag.on) document.body.classList.remove('win-drag'); drag = null; }
  document.addEventListener('pointerup', stop); document.addEventListener('pointercancel', stop);
  document.addEventListener('dblclick', (e) => { const d = grip(e); if (d) back(d); });   // 두 번 누르면 가운데로
  document.addEventListener('close', (e) => { if (e.target.tagName === 'DIALOG') back(e.target); }, true);
  window.addEventListener('resize', () => openOnes().forEach(back));

  /* ---------- 지금 화면과 창을 알아보는 표시 ---------- */
  function mark(root, skip) {   // 보이는 글과 고른 값. 차례는 따지지 않는다
    const out = [], w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, { acceptNode: (n) => (n.nodeType === 1 && ((skip && n.tagName === 'DIALOG') || n.matches('.wm-out, .dlg-err, option, script, #tr-bar, .tr-time, #tr-time')) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
    while (w.nextNode()) { const n = w.currentNode; if (n.nodeType === 3) { const t = tidy(n.nodeValue); if (t && !/^[▲▼]$/.test(t)) out.push(t); } else if (n.tagName === 'SELECT') out.push(`${n.name}=${n.value}`); else if (n.type === 'checkbox' || n.type === 'radio') { if (n.checked) out.push(`${n.name}:${n.value}`); } }
    return out.sort().join('\n');
  }
  const PICK = 'button, a, summary, tr, li, label, input, [role=button], [data-ord]';
  const attr = (n, k) => { const v = n.getAttribute(k); if (k !== 'href' || !v || v[0] === '#') return v; const u = new URL(v, location.href); u.searchParams.delete('ver'); u.searchParams.delete('solo'); return u.pathname + u.search; };   // 주소 뒤 판 번호는 누르는 때에 붙으므로 견주지 않는다
  function sign(el) {   // 누른 것을 다른 창에서도 찾을 수 있게 적는다
    const n = (el.closest && el.closest('td[role=button], ' + PICK)) || el, d = n.closest('dialog'), attrs = Array.from(n.attributes).filter((a) => /^(id|name|value|href|type|data-.+)$/.test(a.name) && a.name !== 'data-key').map((a) => [a.name, attr(n, a.name)]);
    const s = { tag: n.tagName, attrs, text: tidy(n.textContent).slice(0, 80), dlg: !!d, rail: !!n.closest('#rail') }; s.at = same(s, d || document).indexOf(n); return s;
  }
  function same(s, root) { return Array.from(root.querySelectorAll(s.tag)).filter((n) => (s.dlg || !n.closest('dialog')) && s.attrs.every(([k, v]) => attr(n, k) === v) && tidy(n.textContent).slice(0, 80) === s.text); }
  const locate = (s) => { const d = s.dlg ? openOnes().pop() : document; return d ? same(s, d)[s.at] : null; };

  /* 화면에서 누르고 고른 것을 차례로 적어 둔다. 창 안에서 누른 것은 그 창이 다른 창을 열었을 때만 쓴다 */
  let trail = [], last = null, page = '';
  function noteClick(e) {
    if (!wide() || !e.target.closest) return; const d = e.target.closest('dialog');
    if (d) { last = { s: d.matches(NOT) || e.target.closest('[type=submit]') ? null : sign(e.target), from: d.wmPath || null }; return; }
    if (openOnes().length) return; page = mark(app, true); last = { s: sign(e.target), from: [] }; if (!last.s.rail) trail.push({ s: last.s, t: Date.now() }); if (trail.length > 40) trail.shift();
  }
  document.addEventListener('click', noteClick, true);
  document.addEventListener('change', (e) => { const n = e.target; if (n.closest && !n.closest('dialog, #rail') && /^(SELECT|INPUT)$/.test(n.tagName) && !/checkbox|radio|file/.test(n.type)) trail.push({ s: sign(n), v: n.value, t: Date.now() }); }, true);
  ['save', 'closeMonth', 'reopenMonth', 'replaceAll'].forEach((k) => { const was = LTC.store[k]; LTC.store[k] = function () { if (playing) { if (replay) broke = true; return false; } trail = trail.filter((x) => Date.now() - x.t > 5000); return was.apply(this, arguments); }; });   // 자료를 바꾼 누름은 되풀이하지 않는다
  let playing = !!KEY, replay = false, broke = false;

  /* 창 안에서 무엇을 눌러 내용이 짧아져도 창은 가장 컸던 크기를 지킨다. 새로 열 때만 다시 잰다. 이전·다음으로 넘길 때는 이어서 지킨다 */
  const TALL = [[/업무수행일지 쓰기$/, 812], [/안내사항 제공 쓰기$/, 812], [/공지 쓰기$/, 812], [/근무시간$/, 812], [/근무일정 한꺼번에 넣기$/, 780], [/업무 인계 쓰기$/, 736], [/입금 쓰기$/, 688], [/입금 맞추기$/, 596], [/상태변동$/, 456], [/급여계약$/, 812], [/비품 넣기$/, 640]];   // 고르는 대로 칸이 늘어나는 창은 처음부터 다 늘어난 크기로 연다
  const sizer = new ResizeObserver((l) => l.forEach(({ target: d }) => {
    const f = d.open && wide() && !d.matches('#tour, .ask, #bd-frame') ? d.querySelector(':scope > form, :scope > .sheet') : null; if (!f) return;
    const big = d.wmHold ? null : TALL.find(([r]) => r.test(titleOf(d))), h = Math.max(Math.ceil(f.getBoundingClientRect().height), big ? big[1] : 0); if (h > (d.wmHold || 0)) { d.wmHold = h; d.style.setProperty('--hold', `${h}px`); }
  }));
  const loose = (d) => { d.wmHold = 0; d.style.removeProperty('--hold'); };
  let turned = 0; document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('dialog button'); turned = b && /^[‹›◀▶\s]*(이전|다음)?[‹›◀▶\s]*$/.test(b.textContent) && /이전|다음|[‹›◀▶]/.test(b.textContent) ? Date.now() : 0; }, true);
  let touched = 0, held = '', picked = false; ['click', 'change'].forEach((k) => document.addEventListener(k, (e) => { const d = e.target.closest && e.target.closest('dialog[open]'); if (d) { touched = Date.now(); held = titleOf(d); picked = k === 'change'; } }, true));
  window.addEventListener('resize', () => openOnes().forEach((d) => { loose(d); sizer.unobserve(d); sizer.observe(d); }));
  const showModal = HTMLDialogElement.prototype.showModal;
  HTMLDialogElement.prototype.showModal = function () {
    if (!(turned && Date.now() - turned < 1500) && !(Date.now() - touched < 1500 && (picked || (held && held === titleOf(this))))) loose(this);
    const out = showModal.call(this); sizer.unobserve(this); sizer.observe(this); if (this.matches(NOT)) return out; if (KEY) { this.style.setProperty('width', '100vw', 'important'); this.style.setProperty('max-width', 'none', 'important'); }
    this.wmPath = last ? (last.s && last.from ? last.from.concat(last.s) : null) : []; this.wmPage = last ? page : mark(app, true); this.wmText = mark(this); if (last) last = { s: null, from: null };
    if (!KEY) { button(this); if (!this.wmSeen) { this.wmSeen = true; new MutationObserver(() => { if (this.open) { button(this); place(this); } }).observe(this, { childList: true }); } }
    return out;
  };
  function button(d) {
    if (d.querySelector(':scope > .wm-out') || !titleOf(d) || !d.wmPath) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'wm-out'; b.textContent = '새 창'; b.title = '이 창을 따로 떼어 새 창으로 봅니다'; b.addEventListener('click', (e) => { e.stopPropagation(); take(d); }); d.append(b); place(d); [0, 150].forEach((n) => setTimeout(() => place(d), n));   // 읽기 화면으로 바뀌며 제목이 짧아진 뒤에 한 번 더
  }
  /* 새 창 단추는 제목 글 바로 옆에 둔다. 닫기(✕)와 떨어져 있어야 잘못 누르지 않는다 */
  function place(d) {
    const b = d.querySelector(':scope > .wm-out'), h = d.querySelector('h2'); if (!b || !h || !d.open || !b.offsetWidth) return; const r = document.createRange(); r.selectNodeContents(h); const l = Array.from(r.getClientRects()).filter((x) => x.width), t = l[l.length - 1]; if (!t) return;
    const a = d.getBoundingClientRect(), left = Math.min(t.right - a.left + 12, d.clientWidth - b.offsetWidth - 72); b.style.left = `${Math.round(left)}px`; b.style.top = `${Math.max(4, Math.round((t.top + t.bottom) / 2 - a.top - b.offsetHeight / 2))}px`; b.style.right = 'auto';
  }
  window.addEventListener('resize', () => openOnes().forEach(place)); document.addEventListener('click', () => setTimeout(() => openOnes().forEach(place), 0)); if (document.fonts) document.fonts.ready.then(() => openOnes().forEach(place));

  /* ---------- 새 창으로 ---------- */
  const fields = (d) => Array.from(d.querySelectorAll('input, select, textarea')).filter((n) => !/^(button|submit|hidden)$/.test(n.type)), nameOf = (n) => `${n.tagName}|${n.type}|${n.name}|${n.id}|${/checkbox|radio/.test(n.type) ? n.getAttribute('value') : ''}`, valueOf = (n) => (/checkbox|radio/.test(n.type) ? n.checked : n.value);
  const jobs = {}; let turn = 0;
  function take(d) {
    if (fields(d).some((n) => n.type === 'file' && n.files.length)) { LTC.ui.toast('고른 파일은 새 창으로 옮길 수 없습니다. 먼저 저장한 뒤 새 창을 눌러 주세요.'); return; }
    const r = d.getBoundingClientRect(), key = `w${Date.now().toString(36)}${turn++}`, u = new URL(location.href); u.searchParams.set('solo', key);
    const w = Math.round(Math.max(800, r.width)), h = Math.round(Math.min(screen.availHeight - 90, Math.max(480, r.height + 10))), win = window.open(u.href, key, `popup,width=${w},height=${h},left=${Math.round(window.screenX + Math.max(0, r.left))},top=${Math.round(window.screenY + 60)}`);
    if (!win) { LTC.ui.toast('브라우저가 새 창을 막았습니다. 주소 줄 오른쪽의 알림을 눌러 이 사이트의 팝업을 허용해 주세요.'); return; }
    const b = d.querySelector('.wm-out'); if (b) b.disabled = true;
    const end = (say) => { if (!jobs[key]) return; delete jobs[key]; clearTimeout(late); if (b) b.disabled = false; if (say) LTC.ui.toast(say); };
    const late = setTimeout(() => { if (win.closed) end(''); else if (b) b.disabled = false; }, 20000);
    jobs[key] = { d, page: d.wmPage, path: d.wmPath, text: d.wmText, title: titleOf(d), trail: trail.map((x) => ({ s: x.s, v: x.v })), file: !!d.querySelector('[data-dv=file][aria-pressed=true]'), names: fields(d).map(nameOf), values: fields(d).map(valueOf),
      done: () => { end(''); if (d.open) d.close(); }, copied: () => end('새 창에 보기만 하는 사본을 띄웠습니다. 고치기는 이 창에서 합니다.') };
  }
  LTC.winmove = { job: (k) => jobs[k] || null, mark, busy: () => playing };

  if (!KEY) return;
  /* ---------- 새 창 쪽 ---------- */
  const bye = window.close.bind(window); window.close = () => {};   // 원래 창(이전 판일 수 있음)이 닫으라고 해도 닫지 않는다. 이 창은 여기서만 닫는다
  document.body.classList.add('solo', 'solo-wait'); const say = document.createElement('p'); say.id = 'solo-say'; say.textContent = '창을 여는 중입니다.'; document.body.append(say);
  const home = () => { try { return window.opener && !window.opener.closed && window.opener.LTC ? window.opener : null; } catch (e) { return null; } };
  const till = async (ok, ms) => { for (const end = Date.now() + ms; Date.now() < end;) { if (ok()) return true; await wait(60); } return ok(); };
  async function play() {
    const h = home(), job = h && h.LTC.winmove && h.LTC.winmove.job(KEY); if (!job) { playing = false; const u = new URL(location.href); u.searchParams.delete('solo'); location.replace(u.href); return; }   // 새로고침했거나 원래 창이 닫혔으면 그 화면을 그대로 연다
    const send = LTC.cloud && LTC.cloud.delivery; if (send) LTC.cloud.delivery = (b) => (playing && b.action !== 'status' ? Promise.reject(Error('')) : send(b));
    const bad = () => { throw Error('다름'); }, right = () => mark(app, true) === job.page;
    try {
      if (!(await till(right, job.trail.length ? 700 : 4000))) {
        replay = true; for (const x of job.trail) { const n = locate(x.s) || (x.v !== undefined && x.s.attrs.some(([k]) => k === 'name') ? app.querySelector(`[name="${CSS.escape(x.s.attrs.find(([k]) => k === 'name')[1])}"]`) : null); if (!n) continue; if (x.v !== undefined) { n.value = x.v; n.dispatchEvent(new Event('input', { bubbles: true })); n.dispatchEvent(new Event('change', { bubbles: true })); } else n.click(); if (await till(right, 250)) break; }
        await till(right, 600);   // 화면의 다른 자리가 조금 달라도, 띄운 창의 글이 같으면 넘긴다
      }
      replay = true; for (const s of job.path) { const was = openOnes().pop(), n = locate(s); if (!n) bad(); if (was) was.wmText = ''; n.click(); await till(() => { const d = openOnes().pop(); return d && d.wmText; }, 5000); }
      const top = () => openOnes().filter((d) => !d.matches(NOT)).pop(); await till(() => top() && top().wmText === job.text, 4000); const d = top();
      if (!d || d.wmText !== job.text || titleOf(d) !== job.title) bad();
      if (broke) bad();
      const set = () => fields(d).forEach((n, i) => { if (n.type === 'file' || valueOf(n) === job.values[i] || nameOf(n) !== job.names[i]) return; if (/checkbox|radio/.test(n.type)) { if (n.type === 'checkbox' || job.values[i]) n.click(); } else { n.value = job.values[i]; n.dispatchEvent(new Event('input', { bubbles: true })); n.dispatchEvent(new Event('change', { bubbles: true })); } });
      const ok = () => { const l = fields(d); return l.length === job.names.length && l.every((n, i) => nameOf(n) === job.names[i] && (n.type === 'file' || valueOf(n) === job.values[i])); };
      for (let i = 0; i < 3 && !ok(); i += 1) { set(); await wait(80); }
      if (!ok() || broke) bad();
      ready(send); if (job.file) { const v = d.querySelector('[data-dv=file]'); if (v) v.click(); } if (home() && home().LTC.winmove.job(KEY)) job.done(); window.focus();
    } catch (e) { copy(job); ready(null); if (job.copied) job.copied(); return; }
    let last1 = openOnes().filter((x) => !x.matches(NOT)).pop(), none = 0;   // 저장하면 화면이 다시 그려져 닫힘 신호가 오지 않을 수 있으므로, 떠 있는 창이 있는지를 직접 지켜본다
    setInterval(() => { const l = openOnes(); if (l.length) { none = 0; last1 = l.filter((x) => !x.matches(NOT)).pop() || last1; return; } none += 1; if (none >= 2 && !again(last1)) leave(); }, 250);
  }
  const ready = (send) => { playing = replay = false; if (send) LTC.cloud.delivery = send; const t = titleOf(openOnes().pop() || document.body); document.title = `${t || '새 창'} | 마음이음`; document.body.classList.remove('solo-wait'); say.remove(); };
  /* 똑같이 다시 띄우지 못한 창: 원래 창의 모습을 그대로 옮겨 보기만 하게 한다. 이 화면의 자료는 쓰지 않는다 */
  function copy(job) {
    openOnes().forEach((x) => { x.wmText = ''; x.close(); x.remove(); }); const src = job.d || Array.from(home().document.querySelectorAll('dialog[open]')).filter((x) => !x.matches(NOT)).pop(), d = document.importNode(src, true), was = fields(src), ink = Array.from(src.querySelectorAll('canvas'));
    fields(d).forEach((n, i) => { if (was[i] && n.type !== 'file') { if (/checkbox|radio/.test(n.type)) n.checked = was[i].checked; else n.value = was[i].value; } n.disabled = true; });
    d.querySelectorAll('canvas').forEach((n, i) => { try { n.getContext('2d').drawImage(ink[i], 0, 0); } catch (e) { /* 그림을 옮기지 못하면 빈 칸 */ } });
    d.querySelectorAll('.wm-out, .foot').forEach((n) => n.remove()); d.querySelectorAll('button').forEach((n) => { n.disabled = true; }); d.removeAttribute('open'); back(d); d.classList.add('wm-copy');
    const f = document.createElement('div'); f.className = 'foot'; f.innerHTML = '<span class="hint">보기만 하는 창입니다. 고치기는 원래 창에서 합니다.</span><button type="button" class="btn">닫기</button>'; f.querySelector('button').addEventListener('click', bye);
    (d.querySelector('form') || d).append(f); document.body.append(d); showModal.call(d); d.style.setProperty('width', '100vw', 'important'); d.style.setProperty('max-width', 'none', 'important'); d.addEventListener('close', () => { if (!again(d)) bye(); });
    d.querySelectorAll('form').forEach((x) => x.addEventListener('submit', (e) => e.preventDefault()));
  }
  /* 사람이 단추나 Esc를 누르지 않았는데 안의 창이 닫혔으면(서버 자료를 새로 받아 화면이 다시 그려진 때 등) 그 창을 도로 띄운다 */
  let asked = 0; document.addEventListener('click', (e) => { if (e.isTrusted && e.target.closest && e.target.closest('dialog button, dialog [type=submit]')) asked = Date.now(); }, true);
  document.addEventListener('keydown', (e) => { if (e.isTrusted && /^(Escape|Enter)$/.test(e.key)) asked = Date.now(); }, true); document.addEventListener('cancel', () => { asked = Date.now(); }, true);
  const again = (d) => { if (Date.now() - asked < 60000 || !d || !d.children.length) return false; if (!d.isConnected) document.body.append(d); if (!d.open) showModal.call(d); return true; };
  /* 새 창은 띄운 창만 보인다. 서버 자료를 받은 뒤의 다시 그리기는 떠 있는 창을 지우므로, 사람이 단추를 누른 뒤가 아니면 하지 않는다 */
  ['render', 'renderNow'].forEach((k) => { const was = LTC.ui[k]; if (was) LTC.ui[k] = (...a) => { if (!playing && openOnes().length && Date.now() - asked > 60000) return undefined; return was(...a); }; });
  let leaving = false;
  async function leave() {   // 창을 닫으면 새 창도 닫는다. 서버에 올릴 것이 남았으면 올린 뒤에
    if (leaving || openOnes().length) return; leaving = true; const C = LTC.cloud;
    if (C && C.state && C.state.on && C.state.dirty) { document.body.classList.add('solo-wait'); say.textContent = '저장한 것을 서버에 올리고 있습니다.'; document.body.append(say); await Promise.race([C.saveNow(), wait(8000)]); }
    if (openOnes().length) { leaving = false; document.body.classList.remove('solo-wait'); say.remove(); return; } bye();
  }
  document.addEventListener('click', (e) => {   // 다른 화면으로 가는 글자는 원래 창에서 연다
    if (playing) return; const a = e.target.closest && e.target.closest('dialog a[href]'); if (!a || a.target || a.hasAttribute('download') || /^(#|blob:|data:|mailto:|tel:|sms:)/.test(a.getAttribute('href'))) return;
    const h = home(); e.preventDefault(); e.stopImmediatePropagation(); if (h && !h.document.querySelector('dialog[open]')) { h.LTC.ui.goTo(a.href); h.focus(); } else window.open(a.href, '_blank');
  }, true);
  setTimeout(play, 0);
})();
