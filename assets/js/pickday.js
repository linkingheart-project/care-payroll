/* 날짜·달 고르기. 모든 날짜 칸(type=date)과 달 칸(type=month)을 누르면 이 창이 열린다. 왼쪽은 빠른 단추와 연도, 오른쪽은 달력.
   칸 자체는 그대로 두어 숫자를 직접 쓰거나 날짜를 붙여 넣는 것도 되고, 고르면 바로 들어간다. 열린 창(dialog) 안에서는 그 창 안에 붙여 함께 쓴다 */
(() => {
  const LTC = window.LTC, p2 = (n) => String(n).padStart(2, '0'), iso = (y, m, d) => `${y}-${p2(m)}-${p2(d)}`, now = () => new Date().toLocaleDateString('sv'), WD = ['일', '월', '화', '수', '목', '금', '토'];
  if (/iP(hone|ad|od)/.test(navigator.userAgent) || !HTMLElement.prototype.showPopover) return;   // 아이폰은 칸을 누르면 전화기의 고르기 창이 함께 떠서 그대로 쓴다
  const parse = (v) => { const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(v || ''); return m ? { y: +m[1], m: +m[2], d: +(m[3] || 1) } : null; }, plus = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10), dow = (d) => new Date(`${d}T00:00:00Z`).getUTCDay(), last = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate(), hol = (d) => (LTC.HOLIDAYS || {})[d] || '';
  const long = (d) => { const x = parse(d); return `${x.y}년 ${x.m}월 ${x.d}일 ${WD[dow(d)]}요일${hol(d) ? ` (${hol(d)})` : ''}`; };
  let box = null, el = null, s = null;   // s: { y, m 보는 달, from 연도 묶음의 첫 해, side 왼쪽에 연도를 보이는지, dec 연대를 보이는지, err }
  const isMonth = () => el.type === 'month', lim = () => ({ lo: el.min || (isMonth() ? '1950-01' : '1900-01-01'), hi: el.max || (isMonth() ? '2099-12' : '2099-12-31') }), yLo = () => +lim().lo.slice(0, 4), yHi = () => +lim().hi.slice(0, 4), fits = (v) => v >= lim().lo && v <= lim().hi;
  const group = (y) => { const base = Math.max(yLo(), 2022); s.from = y >= base ? base + Math.floor((y - base) / 12) * 12 : Math.floor(y / 12) * 12; };
  /* 위의 작업 월에서는 마감한 달과 자료가 있는 달을 보인다 */
  const stateOf = (ym) => { if (!(el.id === 'month-input' || el.matches('[data-ympick], [data-rmpick]')) || !LTC.store) return ''; const m = (LTC.store.data.months || {})[ym]; return !m ? '' : m.closed ? '마감' : (m.visits || []).length || (m.plans || []).length || m.cv ? '자료 있음' : ''; };

  const B = (act, text, o) => `<button type="button" class="pk-btn${(o || {}).cls ? ` ${o.cls}` : ''}" data-a="${act}"${(o || {}).off ? ' disabled' : ''}${(o || {}).say ? ` aria-label="${o.say}"` : ''}>${text}</button>`;
  function years() {
    const cells = s.dec ? Array.from({ length: Math.floor((isMonth() ? yHi() : Math.min(yHi(), +now().slice(0, 4) + 20)) / 10) - Math.floor(yLo() / 10) + 1 }, (_, i) => (Math.floor(yLo() / 10) + i) * 10) : Array.from({ length: 12 }, (_, i) => s.from + i);
    return `<div class="pk-ynav">${B('yb', '앞 연도', { off: s.dec || s.from <= yLo() })}${B('yn', '다음 연도', { off: s.dec || s.from + 12 > yHi() })}</div><div class="pk-ys${s.dec ? ' dec' : ''}" data-grid="3">${cells.map((y) => `<button type="button" class="pk-c${(s.dec ? Math.floor(s.y / 10) * 10 === y : s.y === y) ? ' on' : ''}" data-${s.dec ? 'dec' : 'y'}="${y}"${!s.dec && (y < yLo() || y > yHi()) ? ' disabled' : ''}>${y}${s.dec ? (isMonth() ? '년대' : '~') : ''}</button>`).join('')}</div>${B('far', s.dec ? '돌아가기' : '다른 연도')}`;
  }
  function draw() {
    const v = el.value, t = now(); let h;
    if (isMonth()) {
      const cur = parse(v); h = `<p class="pk-now">고른 달 <b>${cur ? `${cur.y}년 ${cur.m}월` : '없음'}</b>${cur && stateOf(v) ? ` · ${stateOf(v)}` : ''}</p><div class="pk-two m"><div class="pk-left">${years()}</div><div><p class="pk-t">${s.y}년 달 고르기</p><div class="pk-ms" data-grid="3">${Array.from({ length: 12 }, (_, i) => { const ym = `${s.y}-${p2(i + 1)}`, on = ym === v, st = stateOf(ym), sub = on ? '고른 달' : ym === t.slice(0, 7) ? '이번 달' : st; return `<button type="button" class="pk-c pk-m${on ? ' on' : ''}${ym === t.slice(0, 7) ? ' this' : ''}" data-m="${i + 1}"${fits(ym) ? '' : ' disabled'} aria-label="${s.y}년 ${i + 1}월${sub ? ` ${sub}` : ''}${st && st !== sub ? ` ${st}` : ''}">${st ? `<i class="${st === '마감' ? 'shut' : ''}" aria-hidden="true"></i>` : ''}<b>${i + 1}월</b>${sub ? `<small>${sub}</small>` : ''}</button>`; }).join('')}</div></div></div>
        <div class="pk-foot">${B('this', '이번 달', { off: !fits(t.slice(0, 7)) })}${el.required || el.id === 'month-input' ? '' : B('clear', '비우기', { cls: 'quiet' })}<span></span>${B('close', '닫기')}</div>`;
    } else {
      const first = iso(s.y, s.m, 1), start = plus(first, -((dow(first) + 6) % 7)), end = iso(s.y, s.m, last(s.y, s.m)), hs = []; for (let d = first; d <= end; d = plus(d, 1)) if (hol(d)) { const p = hs[hs.length - 1]; if (p && p.name.replace(/ .*/, '') === hol(d).replace(/ .*/, '') && plus(p.to, 1) === d) p.to = d; else hs.push({ from: d, to: d, name: hol(d) }); }
      const quick = [['today', '오늘', t], ['yday', '어제', plus(t, -1)], ['tmr', '내일', plus(t, 1)], ['first', '이번 달 1일', `${t.slice(0, 7)}-01`], ['last', '이번 달 말일', iso(+t.slice(0, 4), +t.slice(5, 7), last(+t.slice(0, 4), +t.slice(5, 7)))], ['next', '다음 달 1일', plus(iso(+t.slice(0, 4), +t.slice(5, 7), last(+t.slice(0, 4), +t.slice(5, 7))), 1)]];
      h = `<p class="pk-now">고른 날 <b>${parse(v) ? long(v) : '없음'}</b></p><div class="pk-two"><div class="pk-left">${s.side ? years() : `<div class="pk-quick">${quick.map(([k, w, d]) => `<button type="button" class="pk-btn" data-q="${d}"${fits(d) ? '' : ' disabled'}>${w}</button>`).join('')}</div>`}<div class="pk-type"><label for="pk-in">직접 쓰기</label><input type="text" id="pk-in" inputmode="numeric" autocomplete="off" placeholder="2026-09-08">${B('type', '넣기')}</div>${s.err ? `<p class="pk-err" role="alert">${s.err}</p>` : ''}</div>
        <div><div class="pk-step"><span>${B('py', '‹', { say: '지난해', off: s.y <= yLo() })}<button type="button" class="pk-btn" data-a="side" aria-pressed="${!!s.side}" aria-label="${s.y}년, 눌러서 연도 고르기">${s.y}년</button>${B('ny', '›', { say: '다음 해', off: s.y >= yHi() })}</span><span>${B('pm', '‹', { say: '이전 달', off: s.y === yLo() && s.m === 1 })}<b>${s.m}월</b>${B('nm', '›', { say: '다음 달', off: s.y === yHi() && s.m === 12 })}</span></div>
        <div class="pk-dow" aria-hidden="true">${['월', '화', '수', '목', '금', '토', '일'].map((x) => `<span>${x}</span>`).join('')}</div><div class="pk-ds" data-grid="7">${Array.from({ length: 42 }, (_, i) => { const d = plus(start, i), out = d.slice(0, 7) !== first.slice(0, 7); return `<button type="button" class="pk-c pk-d${out ? ' out' : ''}${i % 7 === 6 || hol(d) ? ' red' : ''}${d === t ? ' this' : ''}${d === v ? ' on' : ''}" data-d="${d}"${fits(d) ? '' : ' disabled'} aria-label="${long(d)}${d === t ? ' 오늘' : ''}${d === v ? ' 고른 날' : ''}">${+d.slice(8)}${d === t ? '<small>오늘</small>' : ''}</button>`; }).join('')}</div>
        <p class="pk-hol">${hs.length ? `휴일: ${hs.map((x) => `${+x.from.slice(8)}${x.to > x.from ? `~${+x.to.slice(8)}` : ''}일 ${x.name.replace(/ 연휴$|날$/, (w) => (x.to > x.from ? ' 연휴' : w))}`).join(', ')}` : ''}</p></div></div>
        <div class="pk-foot">${el.required ? '' : B('clear', '비우기', { cls: 'quiet' })}<span></span>${B('close', '닫기')}</div>`;
    }
    const a = document.activeElement, was = box.contains(a) ? (a.id ? `#${a.id}` : ['a', 'q', 'y', 'dec', 'm', 'd'].filter((k) => a.dataset[k] !== undefined).map((k) => `[data-${k}="${a.dataset[k]}"]`)[0]) || '.on' : ''; box.innerHTML = h;
    box.querySelectorAll('[data-grid]').forEach((g) => { const l = Array.from(g.children).filter((c) => !c.disabled), on = g.querySelector('.on:not(:disabled)') || g.querySelector('.this:not(:disabled)') || l.find((c) => !c.classList.contains('out')); l.forEach((c) => { c.tabIndex = c === on ? 0 : -1; }); });
    if (was) { const x = box.querySelector(was) || box.querySelector('.on, .this, [tabindex="0"]'); if (x && !x.disabled) x.focus({ preventScroll: true }); else (box.querySelector('[tabindex="0"]') || box.querySelector('button')).focus({ preventScroll: true }); }
    place();
  }
  /* 칸 바로 아래. 자리가 모자라면 위나 옆으로, 휴대폰은 화면 아래에 붙인다 */
  function place() {
    if (!box) return; const small = innerWidth < 640; box.classList.toggle('sheet', small); if (small) { box.style.left = box.style.top = ''; return; }
    const r = (el.closest('.month') || el).getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight, max = innerHeight - h - 8; let x = Math.max(8, Math.min(r.left, innerWidth - w - 8)), y = r.bottom + 6;
    if (y > max) { y = r.top - h - 6; if (y < 8) { y = Math.max(8, max); if (r.right + 8 + w < innerWidth) x = r.right + 8; else if (r.left - 8 - w > 0) x = r.left - 8 - w; } } box.style.left = `${Math.round(x)}px`; box.style.top = `${Math.round(y)}px`;
  }
  function close(back) { if (!box) return; const b = box, i = el; box = el = s = null; try { b.hidePopover(); } catch (e) { /* 이미 닫힘 */ } b.remove(); if (back && i.isConnected) i.focus({ preventScroll: true }); }
  function put(v) { const i = el; close(true); if (i.value === v) return; i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); }
  function open(i) {
    if (el === i) return; close(); el = i; const c = parse(i.value) || parse(isMonth() ? now().slice(0, 7) : now()), y = Math.min(Math.max(c.y, yLo()), yHi()); s = { y, m: c.m, from: 0, side: false, dec: false, err: '' }; group(y);
    box = document.createElement('div'); box.className = 'pk'; box.setAttribute('popover', 'manual'); box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', isMonth() ? '달 고르기' : '날짜 고르기'); (i.closest('dialog') || document.body).appendChild(box); box.showPopover(); draw();
    ['click', 'input', 'change', 'pointerdown', 'mousedown'].forEach((k) => box.addEventListener(k, (e) => { if (k === 'click') hit(e); e.stopPropagation(); })); box.addEventListener('keydown', keys);
  }
  const typed = () => { const raw = box.querySelector('#pk-in').value, d = LTC.ui.dateText(raw); if (d && fits(d)) { put(d); return; } s.err = d ? `${lim().lo.slice(0, 4)}년부터 ${lim().hi.slice(0, 4)}년 사이로, 넣을 수 있는 날이어야 합니다.` : '날짜를 다시 확인해 주세요. 예: 2026-09-08'; draw(); const n = box.querySelector('#pk-in'); n.value = raw; n.focus(); };
  const month = (n) => { s.m += n; if (s.m < 1) { s.m = 12; s.y -= 1; } if (s.m > 12) { s.m = 1; s.y += 1; } s.y = Math.min(Math.max(s.y, yLo()), yHi()); };
  function hit(e) {
    const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset, a = d.a; s.err = '';
    if (d.d || d.q) { put(d.d || d.q); return; } if (d.m) { put(`${s.y}-${p2(d.m)}`); return; } if (a === 'close') { close(true); return; } if (a === 'clear') { put(''); return; } if (a === 'this') { put(now().slice(0, 7)); return; } if (a === 'type') { typed(); return; }
    if (d.y) { s.y = +d.y; if (!isMonth()) s.side = false; } else if (d.dec) { s.from = Math.max(yLo(), Math.min(+d.dec, yHi() - 11)); s.dec = false; } else if (a === 'far') s.dec = !s.dec; else if (a === 'side') { s.side = !s.side; s.dec = false; group(s.y); }
    else if (a === 'yb') s.from = Math.max(yLo(), s.from - 12); else if (a === 'yn') s.from += 12; else if (a === 'py') s.y -= 1; else if (a === 'ny') s.y += 1; else if (a === 'pm') month(-1); else if (a === 'nm') month(1); draw();
  }
  function keys(e) {
    const a = document.activeElement; if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); return; } if (e.key === 'Enter' && a.id === 'pk-in') { e.preventDefault(); e.stopPropagation(); typed(); return; }
    if (e.key === 'PageUp' || e.key === 'PageDown') { e.preventDefault(); const n = e.key === 'PageUp' ? -1 : 1; if (isMonth()) { s.y = Math.min(Math.max(s.y + n, yLo()), yHi()); group(s.y); } else month(n); draw(); return; }
    if (e.key === 'Tab') { const l = Array.from(box.querySelectorAll('button:not(:disabled):not([tabindex="-1"]), input')), f = l[0], z = l[l.length - 1]; if (e.shiftKey && a === f) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && a === z) { e.preventDefault(); f.focus(); } return; }
    const g = a.closest && a.closest('[data-grid]'); if (!g) return; const l = Array.from(g.children), i = l.indexOf(a), n = +g.dataset.grid, k = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -n, ArrowDown: n }[e.key]; if (!k) return; e.preventDefault();
    if (a.dataset.d) { const d = plus(a.dataset.d, k); if (!fits(d)) return; let x = box.querySelector(`[data-d="${d}"]`); if (!x) { s.y = +d.slice(0, 4); s.m = +d.slice(5, 7); draw(); x = box.querySelector(`[data-d="${d}"]`); } if (x) x.focus(); return; } if (l[i + k] && !l[i + k].disabled) l[i + k].focus();
  }
  const ours = (t) => (t && t.tagName === 'INPUT' && (t.type === 'date' || t.type === 'month') && !t.disabled && !t.readOnly && !t.closest('form.rd') ? t : null);
  document.addEventListener('click', (e) => { const i = ours(e.target); if (i) { e.preventDefault(); if (el === i) { if (i.closest('.month')) close(true); } else open(i); } }, true);
  document.addEventListener('keydown', (e) => { const i = ours(e.target); if (!i) return;
    if (el === i && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); } else if (e.key === 'F4' || (e.altKey && e.key === 'ArrowDown') || (i.type === 'month' && i.closest('.month') && ['Enter', ' '].includes(e.key)) || (e.key === ' ')) { e.preventDefault(); open(i); const g = box.querySelector('.pk-ms, .pk-ds'), x = g.querySelector('[tabindex="0"]'); if (x) x.focus(); } else if (el === i && e.key === 'Tab') close(); }, true);
  document.addEventListener('focusin', (e) => { const i = ours(e.target); if (i && i.type === 'date' && !i.max) i.max = '2099-12-31'; }, true);   // 연도를 네 자리까지만 받아 20260203처럼 이어 쓸 수 있다
  document.addEventListener('input', (e) => { if (e.target === el && parse(el.value)) { const c = parse(el.value); if (c.y >= yLo() && c.y <= yHi()) { s.y = c.y; s.m = c.m; draw(); } } }, true);   // 칸에 직접 쓰면 달력도 따라간다
  document.addEventListener('pointerdown', (e) => { if (box && !box.contains(e.target) && e.target !== el && !(e.target.closest && e.target.closest('label') && e.target.closest('label').contains(el))) close(); }, true);
  addEventListener('resize', place); document.addEventListener('scroll', (e) => { if (box && !box.contains(e.target)) { if (!el.isConnected) close(); else place(); } }, true);
  new MutationObserver(() => { if (el && !el.isConnected) close(); }).observe(document.body, { childList: true, subtree: true });   // 화면을 다시 그려 칸이 없어졌으면 함께 닫는다
  LTC.pickDay = { open, close, get on() { return !!box; } };
})();
