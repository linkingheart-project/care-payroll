/* 읽기 화면 먼저: 저장 단추가 있는 창은 읽기로 열린다. '수정'을 눌러야 고칠 수 있고, 안 쓴 칸은 빨갛게 보이며 그 칸만 눌러 바로 넣을 수 있다.
   정해진 서식이 있는 창은 form.paper = () => 종이 글 을 달아 두면 서식 모양을 먼저 보여 준다. 표에 바로 적는 화면(PAGE)도 '수정'을 눌러야 적힌다 */
(() => {
  const LTC = window.LTC, { esc } = LTC.ui, tidy = (t) => String(t || '').replace(/\s+/g, ' ').trim(), here = document.body.dataset.page;
  const GO = /^변경$|(쓰기|적기|넣기|추가|고치기|수정|등록|시작|바꾸기|처리|다시 쓰기)( ?\(?\d+건?\)?)?$/, STAY = /인쇄|지우기|삭제|닫기|취소|이전|다음 분|근거|보기|열기|내려받기|받기|풀기/, TAIL = /\s*(고치기|쓰기|넣기|적기)$/;
  const CTL = 'input:not([type=hidden]), select, textarea, .sg-pad', NO = document.body.dataset.page === 'budget';
  /* 무엇을 눌러 창이 열렸는지: '쓰기·고치기'라고 적힌 단추면 바로 쓰는 창, 표의 칸이나 이름이면 읽기 화면 */
  let want = { at: 0, how: '' }, was = 'read';
  const say = (el) => { const c = el.cloneNode(true); c.querySelectorAll('.sr, small').forEach((x) => x.remove()); return tidy(c.textContent); };
  function howOf(t) {
    const el = t.closest && t.closest('button, a, [role=button], td'); if (!el) return ''; if (el.matches('[data-pnew], [data-rd-edit]')) return 'write';
    if (el.closest('dialog')) return el.matches('[data-wgo]') ? 'same' : (el.type === 'submit' && /다음|저장/.test(el.textContent)) || (el.matches('button, a') && !el.matches('.bd-click *') && GO.test(say(el))) ? 'write' : '';
    if (el.closest('td.bd-click') || el.matches('.nt-cell')) return /^(다시 )?쓰기/.test(say(el)) ? 'write' : '';   // 표 칸의 '쓰기'도 바로 쓰는 창. 이미 쓴 칸은 읽기 화면 먼저
    return el.matches('button.btn, a.btn') && GO.test(say(el)) ? 'write' : '';
  }
  document.addEventListener('click', (e) => { want = { at: Date.now(), how: howOf(e.target) }; }, true);
  const intent = () => (Date.now() - want.at < 6000 ? want.how : /[?&](write|new|add)=/.test(location.search) ? 'write' : '');

  const bodyOf = (form) => form.querySelector('.body') || form, ctls = (form) => Array.from(bodyOf(form).querySelectorAll(CTL)).filter((x) => !x.closest('.foot, .rd-top')), pick = (x) => x.type === 'checkbox' || x.type === 'radio';
  const wrap = (l) => { let p = l[0].parentElement; while (p && !l.every((x) => p.contains(x))) p = p.parentElement; if (l.length === 1 || (p && p.tagName === 'LABEL')) p = l[0].closest('fieldset, .chips, [role=radiogroup], [role=group]') || (l[0].closest('label') || l[0]).parentElement; return p; };
  const empty = (x) => (x.matches('.sg-pad') ? !x.querySelector('.sg-kept') && !(x.querySelector('path') || { getAttribute: () => '' }).getAttribute('d') : x.type === 'file' ? false : !String(x.value || '').trim());
  function names(el) { const own = el.closest('label'), box = el.closest('fieldset, section, .sc-rec, .rc-l, td, div'), c = own && !pick(el) ? own.cloneNode(true) : null; if (c) { c.querySelectorAll('input, select, textarea, .hint, small, .req, button, option').forEach((x) => x.remove()); const t = tidy(c.textContent).replace(/(\S)\s?(분|회|명|개|원)$/, (m, p, u) => (el.type === 'number' ? p : m)); if (t) return t; }
    const lab = el.getAttribute('aria-label') || (el.querySelector && el.querySelector('[aria-label]') || { getAttribute: () => '' }).getAttribute('aria-label'); if (lab) return tidy(lab); const h = (el.matches('fieldset') ? el : box) && (el.matches('fieldset') ? el : box).querySelector('legend, h3, b, th'); return h ? tidy(h.firstChild ? h.firstChild.textContent : h.textContent) : ''; }

  /* 해당할 때만 쓰는 칸(기타, 방문하지 못한 까닭 등)은 비어 있어도 안 쓴 칸으로 세지 않는다 */
  const MAYBE = /기타|불가|미제공|있음$|그 밖|그밖|비고|메모|해당 시|선택|\(방문목욕\)|인지활동형|실수|인지자극활동|일상생활 함께|인지행동변화|원문/;
  // 위 줄과 같아 비워 둔 칸: 같은 줄의 뒤 칸은 적혀 있다
  const ditto = (x) => { const tr = x.closest('tbody tr'); if (!tr || !tr.previousElementSibling) return false; const l = Array.from(tr.querySelectorAll('input:not([type=checkbox]):not([type=radio]), select, textarea')), i = l.indexOf(x); return i >= 0 && l.slice(i + 1).some((y) => !empty(y)); };
  const maybe = (x) => { const hid = x.closest('[hidden]'); if ((hid && !hid.matches('.fk-sec')) || x.closest('[data-may]') || ditto(x)) return true; const o = x.closest('label, fieldset, .f') || x; return !o.querySelector('.req') && MAYBE.test(names(x)); };

  /* 칸마다 채웠는지 표시한다 */
  function mark(form) {
    const all = ctls(form), groups = new Map(), boxes = Array.from(form.querySelectorAll('fieldset, section, .chips, [role=radiogroup], td')); form.querySelectorAll('.rd-no').forEach((x) => { if (!x.matches('.rd-on, .rd-on *')) x.classList.remove('rd-no'); });
    all.forEach((x) => { if (x.closest('.rd-on')) return;
      if (pick(x)) { const lab = x.closest('label') || x.parentElement; lab.classList.toggle('rd-off', !x.checked); const k = x.type === 'radio' && x.name ? x.name : `${x.name || x.id}|${boxes.indexOf(x.closest('fieldset, section, .chips, [role=radiogroup], td'))}`; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(x); return; }
      if (x.type === 'file') { x.classList.add('rd-h'); return; }
      if (x.placeholder !== undefined && x.dataset.rdPh === undefined) { x.dataset.rdPh = x.placeholder || ''; x.placeholder = '안 씀'; }
      if (empty(x) && !x.disabled && !maybe(x)) x.classList.add('rd-no'); if (x.tagName === 'TEXTAREA' && x.offsetParent) { x.style.height = 'auto'; x.style.height = `${x.scrollHeight + 2}px`; } });
    groups.forEach((l) => { if (l.length === 1 && l[0].type === 'checkbox') { const lab = l[0].closest('label') || l[0].parentElement; lab.classList.remove('rd-off'); lab.classList.add('rd-one'); return; } if (l.some((x) => x.checked)) return; const w = wrap(l); if (w && w !== bodyOf(form) && !w.querySelector('.rd-on') && !maybe(w)) w.classList.add('rd-no', 'rd-g'); });
    // 여러 줄 표에서 모두 빈 줄은 감춘다. 다 비었으면 첫 줄만 보인다
    form.querySelectorAll('.body tbody').forEach((tb) => { const rows = Array.from(tb.rows).filter((r) => { const l = Array.from(r.querySelectorAll(CTL)).filter((x) => !pick(x)); return l.length > 2; }); if (rows.length < 2) return; const none = rows.filter((r) => Array.from(r.querySelectorAll(CTL)).every((x) => (pick(x) ? !x.checked : empty(x)))); none.forEach((r, i) => { const h = none.length < rows.length || i > 0; r.classList.toggle('rd-row', h); if (h) r.querySelectorAll('.rd-no').forEach((x) => x.classList.remove('rd-no')); }); });
    all.forEach((x) => { x.tabIndex = x.classList.contains('rd-no') ? 0 : x.closest('.rd-on') ? 0 : -1; });
    return Array.from(form.querySelectorAll('.rd-no'));
  }
  function strip(form) { const at = form.querySelector('.rd-lack'); if (!at) return; const l = mark(form).map((x) => ({ x, t: names(x), req: !!(x.closest('label, fieldset, section') || x).querySelector('.req') })).filter((o) => o.t), seen = new Set(), u = l.filter((o) => !seen.has(o.t) && seen.add(o.t)).sort((a, b) => b.req - a.req); form.rdLack = u;
    at.hidden = !u.length; at.innerHTML = u.length ? `<b>안 쓴 칸 ${u.length}</b>${u.slice(0, 8).map((o, i) => `<button type="button" data-rd-go="${i}">${esc(o.t.length > 16 ? `${o.t.slice(0, 15)}…` : o.t)}</button>`).join('')}${u.length > 8 ? '<button type="button" data-rd-view="form">더 보기</button>' : ''}` : ''; }
  function view(form, k) { form.classList.toggle('rd-p', k === 'paper'); form.querySelectorAll('[data-rd-view]').forEach((b) => { if (b.closest('.vmode')) b.setAttribute('aria-pressed', String(b.dataset.rdView === k)); }); if (k === 'form') mark(form); else fit(form); }
  function fit(form) { const o = form.querySelector('.rd-paper'); if (!o || !o.clientWidth) return; if (LTC.formPapers) LTC.formPapers.fit(o); if (!o.querySelector('.pp')) return; o.style.setProperty('--z', 1); const w = Math.max(...Array.from(o.querySelectorAll('.pp')).map((x) => x.offsetWidth)); o.style.setProperty('--z', Math.min(1, (o.clientWidth - 16) / w).toFixed(3)); }
  /* 안 쓴 칸 하나만 푼다 */
  function one(form, el) {
    if (form.classList.contains('rd-p')) view(form, 'form'); const sec = el.closest('.fk-sec[hidden]'); if (sec) { const i = Array.from(form.querySelectorAll('.fk-sec')).indexOf(sec), b = form.querySelector(`[data-fksec="${i}"]`); if (b) b.click(); }
    const at = el.matches(CTL) ? el : null; el.classList.remove('rd-no', 'rd-g'); el.classList.add('rd-on'); el.querySelectorAll('.rd-off').forEach((x) => x.classList.remove('rd-off')); if (at && at.dataset.rdPh !== undefined) { at.placeholder = at.dataset.rdPh; delete at.dataset.rdPh; }
    form.classList.add('rd-part'); el.querySelectorAll(CTL).forEach((x) => { x.tabIndex = 0; }); const f = at || el.querySelector(CTL); if (f) { f.tabIndex = 0; f.focus({ preventScroll: true }); el.scrollIntoView({ block: 'nearest' }); }
  }
  /* 전체를 고칠 수 있게 푼다 */
  function edit(form) {
    was = 'write'; const first = form.querySelector('.rd-no'); form.classList.remove('rd', 'rd-p', 'rd-part'); form.querySelectorAll('.rd-top, .rd-paper, .rd-lack, .rd-new, [data-rd-edit]').forEach((x) => x.remove());
    ['rd-no', 'rd-g', 'rd-on', 'rd-off', 'rd-one', 'rd-h', 'rd-row'].forEach((c) => form.querySelectorAll(`.${c}`).forEach((x) => x.classList.remove(c))); ctls(form).forEach((x) => { x.removeAttribute('tabindex'); if (x.dataset.rdPh !== undefined) { x.placeholder = x.dataset.rdPh; delete x.dataset.rdPh; } });
    if (form.rdTail) { form.rdTail[0].nodeValue = form.rdTail[1]; form.rdTail = null; }
    const f = first && (first.matches(CTL) ? first : first.querySelector(CTL)); if (f && f.offsetParent && window.innerWidth > 760) f.focus({ preventScroll: true });
  }
  /* 이전·다음: 같은 사람(같은 종류)의 앞 기록과 뒤 기록으로 넘긴다. list는 최근 것부터, at은 지금 보는 것 */
  LTC.steps = (list, at, label, open) => (at < 0 || list.length < 2 ? null : { at, n: list.length, label: label(list[at]), go: (d) => { const x = list[at + d]; if (x) open(x, at + d); }, names: [list[at + 1], list[at - 1]].map((x) => (x ? label(x) : '')) });
  LTC.stepBar = (s) => (!s ? '' : `<span class="rd-step" role="group" aria-label="앞뒤 기록"><button type="button" data-rd-step="1"${s.names[0] ? ` title="${esc(s.names[0])}"` : ' disabled'}>‹ 이전</button><b>${esc(s.label)} <small>${s.n - s.at}/${s.n}</small></b><button type="button" data-rd-step="-1"${s.names[1] ? ` title="${esc(s.names[1])}"` : ' disabled'}>다음 ›</button></span>`);
  function read(form) {
    was = 'read'; const body = bodyOf(form), foot = form.querySelector('.foot'), h2 = form.querySelector('h2'); form.classList.add('rd'); let fresh = false;
    if (h2) { const t = Array.from(h2.childNodes).filter((n) => n.nodeType === 3 && TAIL.test(n.nodeValue)).pop(); if (t) { form.rdTail = [t, t.nodeValue]; fresh = /(쓰기|넣기)\s*$/.test(t.nodeValue); t.nodeValue = t.nodeValue.replace(TAIL, ''); } }
    foot.querySelectorAll('button, a').forEach((b) => { if (b.type === 'submit' ? !/^닫기|취소$/.test(tidy(b.textContent)) : !STAY.test(b.textContent)) b.classList.add(b.type === 'submit' && /^저장$/.test(tidy(b.textContent)) ? 'rd-save' : 'rd-h'); }); foot.querySelectorAll('.nt-load').forEach((x) => x.classList.add('rd-h'));
    body.querySelectorAll('button').forEach((b) => { if (b.closest('h2') || b.matches('.dlg-back') || /닫기/.test(`${b.getAttribute('aria-label') || ''}${b.title}`)) return; if (!STAY.test(b.textContent) && !b.closest('.vmode, .fk-nav, .nt-flow, .nt-gap, summary, thead') && !b.matches('[data-wgo], [data-ndl], #p-rec, .sort')) b.classList.add('rd-h'); if (/빼기|다시 쓰기/.test(b.textContent)) b.classList.add('rd-h'); });
    foot.insertAdjacentHTML('afterbegin', '<button type="button" class="btn main" data-rd-edit>수정</button>');
    let html = ''; if (form.paper) { try { html = form.paper() || ''; } catch (e) { html = ''; } }
    const top = `${fresh ? '<p class="rd-new">아직 쓰지 않았습니다. 수정을 누르면 쓸 수 있습니다.</p>' : ''}<div class="rd-top">${LTC.stepBar(form.steps)}${html ? '<span class="vmode" role="group" aria-label="보는 방식"><button type="button" data-rd-view="paper" aria-pressed="true">' + (form.dataset.paperName || '서식') + '</button><button type="button" data-rd-view="form" aria-pressed="false">적은 내용</button></span>' : ''}<div class="rd-lack"></div></div>${html ? `<div class="rd-paper ppw-body" tabindex="0" role="region" aria-label="서식">${html}</div>` : ''}`;
    if (h2 && h2.parentElement === body) h2.insertAdjacentHTML('afterend', top); else body.insertAdjacentHTML('afterbegin', top);
    const kinds = form.querySelector('.pl-kinds'), bar = form.querySelector('.rd-top'); if (kinds && bar) bar.before(kinds); const gap = form.querySelector('.nt-gap'); if (gap && bar) bar.after(gap);   // 급여 종류 단추는 서식 위에
    if (html) { form.classList.add('rd-p'); form.querySelectorAll('.rd-paper .pp th + td').forEach((x) => { if (!tidy(x.textContent) && !x.querySelector('img, svg') && !MAYBE.test(tidy(x.previousElementSibling.textContent))) x.classList.add('pp-no'); }); }
    strip(form); if (html) fit(form); const b = form.querySelector('[data-rd-edit]'); if (b) b.focus({ preventScroll: true });
  }
  function setup(dlg) {
    const form = dlg.querySelector('form'); if (NO || !form || form.rdSeen || dlg.id !== 'dlg') return; form.rdSeen = true; if (form.dataset.noread !== undefined || !form.querySelector('.foot')) return;
    if (!Array.from(form.querySelectorAll('button[type=submit]')).some((b) => /^저장/.test(tidy(b.textContent))) || !ctls(form).length) return;
    const how = intent(); if (how === 'write' || (how === 'same' && was === 'write')) { was = 'write'; return; } read(form);
  }
  const show = HTMLDialogElement.prototype.showModal;
  HTMLDialogElement.prototype.showModal = function () { const out = show.call(this); if (this.id !== 'dlg') return out; setup(this); if (!this.rdWatch) { this.rdWatch = true; new MutationObserver(() => { if (this.open) setup(this); }).observe(this, { childList: true }); } return out; };

  /* 읽기 화면에서는 칸이 바뀌지 않는다 */
  const lockOf = (t) => { const f = t.closest && t.closest('form.rd'); return f && !t.closest('.rd-on, .foot, .rd-top, .rd-lack') ? f : null; };
  document.addEventListener('click', (e) => {
    const t = e.target, b = t.closest && t.closest('[data-rd-edit], [data-rd-view], [data-rd-go]'); if (b) { const f = b.closest('form'); e.preventDefault(); if (b.dataset.rdEdit !== undefined) edit(f); else if (b.dataset.rdView) view(f, b.dataset.rdView); else one(f, f.rdLack[Number(b.dataset.rdGo)].x); return; }
    const f = lockOf(t); if (!f) return; const no = t.closest('.pp-no'); if (no) { const n = tidy(no.previousElementSibling.textContent).replace(/\s/g, ''), hit = (f.rdLack || []).find((o) => { const k = o.t.replace(/\s/g, ''); return k === n || k.includes(n) || n.includes(k); }); if (hit) one(f, hit.x); else view(f, 'form'); return; }
    if (e.detail) { const at = Array.from(f.querySelectorAll('.rd-no')).find((x) => { const r = x.getBoundingClientRect(); return r.width && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; }); if (at) { e.preventDefault(); e.stopPropagation(); one(f, at); return; } }
    if (t.closest('label, input, select, textarea, .sg-pad')) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('dialog#dlg [data-rd-step]'), f = b && b.closest('form'); if (!f || !f.steps) return; e.preventDefault(); const d = b.dataset.rdStep; f.steps.go(Number(d)); const again = () => { const g = document.querySelector(`dialog#dlg[open] [data-rd-step="${d}"]:not([disabled])`); if (g) g.focus({ preventScroll: true }); }; again(); });
  document.addEventListener('submit', (e) => { const f = e.target; if (f.classList && f.classList.contains('rd') && !f.classList.contains('rd-part')) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  document.addEventListener('keydown', (e) => { const t = e.target, f = t.matches && t.matches(CTL) ? lockOf(t) : null; if (f) { if (e.key === 'Tab' || e.key === 'Escape') return; e.preventDefault(); if ((e.key === 'Enter' || e.key === ' ') && t.classList.contains('rd-no')) one(f, t); } else if (pageLock(t) && !['Tab', 'Escape'].includes(e.key)) e.preventDefault(); }, true);
  ['beforeinput', 'paste', 'drop', 'pointerdown'].forEach((n) => document.addEventListener(n, (e) => { const t = e.target; if (!t.closest) return; if ((t.matches(CTL) || t.closest('.sg-pad')) && lockOf(t)) { if (n !== 'pointerdown') e.preventDefault(); e.stopPropagation(); } else if (n !== 'pointerdown' && pageLock(t)) e.preventDefault(); }, true));
  window.addEventListener('resize', () => { const f = document.querySelector('dialog[open] form.rd-p'); if (f) fit(f); });

  /* 표에 바로 적는 화면 */
  const PAGE = { services: 1, work: 1, expenses: 1, monitor: 1 }[here] || (/^(clients|staff)$/.test(here) && /[?&](view|mode)=table|[?&]many=1/.test(location.search)); let open = false;
  const pageLock = (t) => PAGE && !open && !!t.closest && !!t.closest('#app table') && !t.closest('dialog, .mo-un') && t.matches('input, select, textarea, button:not(.sort)');
  function paint() {
    if (!PAGE) return; const act = document.querySelector('#app > .pagehead'); if (!act) return; document.body.classList.toggle('pg-rd', !open); let box = act.querySelector('.actions'); if (!box) { box = document.createElement('div'); box.className = 'actions'; act.append(box); }
    let b = act.querySelector('[data-pg-edit]'); if (!document.querySelector('#app table input, #app table select, #app .mo-a, #app table textarea')) { if (b) b.remove(); return; } if (!b) { b = document.createElement('button'); b.type = 'button'; b.dataset.pgEdit = ''; box.prepend(b); } const cls = open ? 'btn' : 'btn main', txt = open ? '수정 끝' : '수정'; if (b.className !== cls) b.className = cls; if (b.textContent !== txt) b.textContent = txt;
    document.querySelectorAll('#app button').forEach((x) => { if (!x.closest('dialog') && /추가$|삭제( \d+건)?$|초기화$|지우기$|^[×✕]$/.test(tidy(x.textContent))) { const h = !open; if (x.classList.contains('rd-h') !== h) x.classList.toggle('rd-h', h); } });
  }
  if (PAGE) {
    const app = LTC.ui.app; let t = 0; new MutationObserver(() => { clearTimeout(t); t = setTimeout(paint, 0); }).observe(app, { childList: true, subtree: true }); setTimeout(paint, 0);
    document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-pg-edit]'); if (b) { open = !open; paint(); return; } if (pageLock(e.target.closest('button, input, select, textarea') || e.target)) { e.preventDefault(); e.stopImmediatePropagation(); LTC.ui.toast("고치려면 위의 '수정'을 누르세요."); } }, true);
  }
  LTC.readmode = { read, edit, isRead: (form) => !!form && form.classList.contains('rd') };
})();
