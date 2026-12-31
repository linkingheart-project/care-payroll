/* 떠 있는 창: 제목 줄을 끌어 옮기고, ‘새 창’을 누르면 따로 떼어 낸다.
   새 창은 같은 화면을 한 번 더 열어 똑같은 창을 띄운 것이다. 화면과 창의 글이 모두 같을 때만 넘기고, 다르면 원래 창을 그대로 둔다 */
(() => {
  const LTC = window.LTC, app = document.getElementById('app'), KEY = (/[?&]solo=([\w-]+)/.exec(location.search) || [])[1], wide = () => window.innerWidth > 760;
  const NOT = '#tour, .ask, #lk-ask, #nt-pick, #au-win, #au-done, #delivery, #up-win, #bd-frame, #dv-dlg', tidy = (t) => String(t || '').replace(/\s+/g, ' ').trim(), wait = (ms) => new Promise((r) => setTimeout(r, ms));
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
    const out = [], w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, { acceptNode: (n) => (n.nodeType === 1 && ((skip && n.tagName === 'DIALOG') || n.matches('.wm-out, .dlg-err, option, script')) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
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
  ['save', 'closeMonth', 'reopenMonth', 'replaceAll'].forEach((k) => { const was = LTC.store[k]; LTC.store[k] = function () { if (playing) { broke = true; return false; } trail = trail.filter((x) => Date.now() - x.t > 5000); return was.apply(this, arguments); }; });   // 자료를 바꾼 누름은 되풀이하지 않는다
  let playing = !!KEY, broke = false;

  const showModal = HTMLDialogElement.prototype.showModal;
  HTMLDialogElement.prototype.showModal = function () {
    const out = showModal.call(this); if (this.matches(NOT)) return out; if (KEY) { this.style.setProperty('width', '100vw', 'important'); this.style.setProperty('max-width', 'none', 'important'); }
    this.wmPath = last ? (last.s && last.from ? last.from.concat(last.s) : null) : []; this.wmPage = last ? page : mark(app, true); this.wmText = mark(this); if (last) last = { s: null, from: null };
    if (!KEY) { button(this); if (!this.wmSeen) { this.wmSeen = true; new MutationObserver(() => { if (this.open) button(this); }).observe(this, { childList: true }); } }
    return out;
  };
  function button(d) {
    if (d.querySelector(':scope > .wm-out') || !titleOf(d) || !d.wmPath) return;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'wm-out'; b.textContent = '새 창'; b.title = '이 창을 따로 떼어 새 창으로 봅니다'; b.addEventListener('click', (e) => { e.stopPropagation(); take(d); }); d.append(b);
  }

  /* ---------- 새 창으로 ---------- */
  const fields = (d) => Array.from(d.querySelectorAll('input, select, textarea')).filter((n) => !/^(button|submit|hidden)$/.test(n.type)), nameOf = (n) => `${n.tagName}|${n.type}|${n.name}|${n.id}|${/checkbox|radio/.test(n.type) ? n.getAttribute('value') : ''}`, valueOf = (n) => (/checkbox|radio/.test(n.type) ? n.checked : n.value);
  const jobs = {}; let turn = 0;
  function take(d) {
    if (fields(d).some((n) => n.type === 'file' && n.files.length)) { LTC.ui.toast('고른 파일은 새 창으로 옮길 수 없습니다. 먼저 저장한 뒤 새 창을 눌러 주세요.'); return; }
    const r = d.getBoundingClientRect(), key = `w${Date.now().toString(36)}${turn++}`, u = new URL(location.href); u.searchParams.set('solo', key);
    const w = Math.round(Math.max(800, r.width)), h = Math.round(Math.min(screen.availHeight - 90, Math.max(480, r.height + 10))), win = window.open(u.href, key, `popup,width=${w},height=${h},left=${Math.round(window.screenX + Math.max(0, r.left))},top=${Math.round(window.screenY + 60)}`);
    if (!win) { LTC.ui.toast('브라우저가 새 창을 막았습니다. 주소 줄 오른쪽의 알림을 눌러 이 사이트의 팝업을 허용해 주세요.'); return; }
    const b = d.querySelector('.wm-out'); if (b) b.disabled = true;
    const end = (say) => { if (!jobs[key]) return; delete jobs[key]; clearTimeout(late); if (b) b.disabled = false; if (say) { try { win.close(); } catch (e) { /* 이미 닫힘 */ } LTC.ui.toast(say); } };
    const late = setTimeout(() => end('새 창을 여는 데 오래 걸려 그만두었습니다. 이 창에서 계속 쓰시면 됩니다.'), 20000);
    jobs[key] = { page: d.wmPage, path: d.wmPath, text: d.wmText, title: titleOf(d), trail: trail.map((x) => ({ s: x.s, v: x.v })), names: fields(d).map(nameOf), values: fields(d).map(valueOf),
      done: () => { end(''); if (d.open) d.close(); }, fail: (why) => end(why) };
  }
  LTC.winmove = { job: (k) => jobs[k] || null, mark };

  if (!KEY) return;
  /* ---------- 새 창 쪽 ---------- */
  document.body.classList.add('solo', 'solo-wait'); const say = document.createElement('p'); say.id = 'solo-say'; say.textContent = '창을 여는 중입니다.'; document.body.append(say);
  const home = () => { try { return window.opener && !window.opener.closed && window.opener.LTC ? window.opener : null; } catch (e) { return null; } };
  const till = async (ok, ms) => { for (const end = Date.now() + ms; Date.now() < end;) { if (ok()) return true; await wait(60); } return ok(); };
  async function play() {
    const h = home(), job = h && h.LTC.winmove && h.LTC.winmove.job(KEY); if (!job) { window.close(); location.replace(location.pathname); return; }
    const send = LTC.cloud && LTC.cloud.delivery; if (send) LTC.cloud.delivery = (b) => (playing && b.action !== 'status' ? Promise.reject(Error('')) : send(b));
    const no = 'WHY', bad = (t) => { const e = Error(t); e.no = no; throw e; }, right = () => mark(app, true) === job.page;
    try {
      if (!(await till(right, job.trail.length ? 700 : 4000))) {
        for (const x of job.trail) { const n = locate(x.s) || (x.v !== undefined && x.s.attrs.some(([k]) => k === 'name') ? app.querySelector(`[name="${CSS.escape(x.s.attrs.find(([k]) => k === 'name')[1])}"]`) : null); if (!n) continue; if (x.v !== undefined) { n.value = x.v; n.dispatchEvent(new Event('input', { bubbles: true })); n.dispatchEvent(new Event('change', { bubbles: true })); } else n.click(); if (await till(right, 250)) break; }
        if (!(await till(right, 3000))) bad('이 화면은 새 창에서 똑같이 열리지 않아 그대로 두었습니다. 여기에서 계속 쓰시면 됩니다.');
      }
      for (const s of job.path) { const was = openOnes().pop(), n = locate(s); if (!n) bad('새 창에서 같은 자리를 찾지 못해 그대로 두었습니다.'); if (was) was.wmText = ''; n.click(); await till(() => { const d = openOnes().pop(); return d && d.wmText; }, 5000); }
      const top = () => openOnes().filter((d) => !d.matches(NOT)).pop(); await till(() => top() && top().wmText === job.text, 4000); const d = top();
      if (!d || d.wmText !== job.text || titleOf(d) !== job.title && !fields(d).length) bad('새 창에 같은 내용이 뜨지 않아 그대로 두었습니다. 여기에서 계속 쓰시면 됩니다.');
      if (broke) bad('새 창으로 옮길 수 없는 창입니다. 여기에서 계속 쓰시면 됩니다.');
      const set = () => fields(d).forEach((n, i) => { if (n.type === 'file' || valueOf(n) === job.values[i] || nameOf(n) !== job.names[i]) return; if (/checkbox|radio/.test(n.type)) { if (n.type === 'checkbox' || job.values[i]) n.click(); } else { n.value = job.values[i]; n.dispatchEvent(new Event('input', { bubbles: true })); n.dispatchEvent(new Event('change', { bubbles: true })); } });
      const ok = () => { const l = fields(d); return l.length === job.names.length && l.every((n, i) => nameOf(n) === job.names[i] && (n.type === 'file' || valueOf(n) === job.values[i])); };
      for (let i = 0; i < 3 && !ok(); i += 1) { set(); await wait(80); }
      if (!ok()) bad('적던 내용을 새 창에 그대로 옮기지 못해 여기 두었습니다. 저장한 뒤 새 창을 눌러 주세요.');
      if (!home() || !home().LTC.winmove.job(KEY)) { window.close(); return; }
      playing = false; if (send) LTC.cloud.delivery = send; document.title = `${job.title} | 마음이음`; document.body.classList.remove('solo-wait'); say.remove(); job.done(); window.focus();
    } catch (e) { job.fail(e.no ? e.message : '새 창으로 옮기지 못했습니다. 여기에서 계속 쓰시면 됩니다.'); window.close(); return; }
    document.addEventListener('close', () => setTimeout(leave, 300), true);
  }
  let leaving = false;
  async function leave() {   // 창을 닫으면 새 창도 닫는다. 서버에 올릴 것이 남았으면 올린 뒤에
    if (leaving || openOnes().length) return; leaving = true; const C = LTC.cloud;
    if (C && C.state && C.state.on && C.state.dirty) { document.body.classList.add('solo-wait'); say.textContent = '저장한 것을 서버에 올리고 있습니다.'; document.body.append(say); await Promise.race([C.saveNow(), wait(8000)]); }
    if (openOnes().length) { leaving = false; document.body.classList.remove('solo-wait'); say.remove(); return; } window.close();
  }
  document.addEventListener('click', (e) => {   // 다른 화면으로 가는 글자는 원래 창에서 연다
    if (playing) return; const a = e.target.closest && e.target.closest('dialog a[href]'); if (!a || a.target || a.hasAttribute('download') || /^(#|blob:|data:|mailto:|tel:|sms:)/.test(a.getAttribute('href'))) return;
    const h = home(); e.preventDefault(); e.stopImmediatePropagation(); if (h && !h.document.querySelector('dialog[open]')) { h.LTC.ui.goTo(a.href); h.focus(); } else window.open(a.href, '_blank');
  }, true);
  setTimeout(play, 0);
})();
