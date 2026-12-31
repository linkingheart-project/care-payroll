/* 따라 해 보기: 실제 업무 화면을 연습용 가상 자료로 띄우고, 누를 자리를 하나씩 밝혀 보여 준다. 자료는 이 창 안에만 있고 닫으면 사라진다 */
(() => {
  const LTC = window.LTC, { esc, link } = LTC.ui, F = LTC.flowmap;
  const same = (s) => String(s || '').replace(/\s+/g, ''), seen = (e) => !!e && e.getClientRects().length > 0 && e.getBoundingClientRect().width > 0;
  const text = (e) => same(e.innerText || e.textContent);
  let T = null;
  const LOOK = () => document.documentElement.dataset.look === '1';   // 보기만: 누르거나 적지 못하고 '다음'으로만 넘긴다
  const nameOf = (id) => { let out = null; LTC.ui.pages.forEach((g, i) => g.items.filter(Array.isArray).forEach((x, j) => { if (x[0] === id) out = { no: `${i + 1}-${j + 1}`, name: x[1], group: `${i + 1}. ${g.group}` }; })); if (out) return out; const sub = ((F.SUB || {})[id] || []); return sub[0] ? Object.assign(nameOf(sub[0]), { sub: sub[1] }) : { no: '', name: id, group: '' }; };

  /* 자리 찾기: 연습 화면 안에서 말로 적은 자리를 찾는다. 열린 창이 있으면 그 안부터 본다 */
  function find(doc, at) {
    const dlgs = Array.from(doc.querySelectorAll('dialog[open]')), dlg = dlgs[dlgs.length - 1], app = doc.querySelector('#app');
    for (const one of at.split(', ')) {
      const kind = /^([thfbwm]):(.*)$/.exec(one), k = kind ? kind[1] : '', q = kind ? same(kind[2]) : one;
      const where = dlg ? [dlg, app] : [app];
      if (k === 'w') { if (dlg) return { el: dlg.querySelector('.win') || dlg, dlg }; continue; }
      if (k === 'm') { const el = doc.querySelector('#rail a[aria-current="page"]'); if (seen(el)) return { el }; const m = doc.querySelector('#mnav [aria-current="page"], #mnav [data-mmenu]'); if (seen(m)) return { el: m }; continue; }
      if (one === 'main') { if (seen(app)) return { el: app }; continue; }
      for (const root of where) {
        if (!root) continue;
        const sel = k === 't' ? 'tbody td.bd-click, tbody button, tbody a, tbody th, tbody td' : k === 'h' ? 'thead th' : k === 'f' ? '.fsel' : k === 'b' ? 'button, a.btn' : one;
        const list = Array.from(root.querySelectorAll(sel)).filter((e) => seen(e) && (root === dlg || !e.closest('dialog')) && !(e.classList && e.classList.contains('only-print')));
        const hit = !k ? list[0] : k === 'f' ? list.find((e) => text(e.querySelector('span') || e) === q) || list.find((e) => text(e).startsWith(q)) : k === 't' ? list.find((e) => e.matches('.bd-click, button, a') && text(e).includes(q)) || list.find((e) => text(e).includes(q)) : list.find((e) => text(e) === q) || list.find((e) => text(e).includes(q));
        if (hit) return { el: hit, dlg: root === dlg ? dlg : null, under: !!dlg && root !== dlg };
      }
    }
    return null;
  }

  function box() {
    let d = document.getElementById('tour');
    if (!d) {
      d = document.createElement('dialog'); d.id = 'tour'; d.setAttribute('aria-labelledby', 'tour-title');
      d.innerHTML = `<div class="tour-in"><header><h2 id="tour-title"></h2><p>연습용 자료입니다. 실제 자료에는 저장되지 않습니다.</p><span class="tour-act"><button type="button" class="btn small" data-tour="auto">자동으로 보기</button><button type="button" class="btn small" data-tour="again">처음부터</button><a class="btn small" data-tour="real">실제 화면으로 가기</a><button type="button" class="btn small" data-tour="close">닫기</button></span><ol class="tour-dots" aria-hidden="true"></ol></header>
        <div class="tour-stage"><iframe title="연습 화면" data-practice></iframe><div class="tour-hole" hidden></div><div class="tour-say" role="status"></div></div></div>`;
      document.body.appendChild(d);
      d.addEventListener('click', (e) => { const b = e.target.closest('[data-tour]'); if (!b) return; const k = b.dataset.tour; if (k === 'close') d.close(); else if (k === 'again') start(T.id); else if (k === 'next') next(true); else if (k === 'prev') prev(); else if (k === 'auto') auto(!T.auto); else if (k === 'go') open(b.dataset.id); });
      d.addEventListener('close', () => { stop(); d.querySelector('iframe').removeAttribute('src'); d.querySelector('iframe').remove(); d.remove(); window.LTC_PRACTICE = null; if (T && T.done) T.done(); T = null; });
    }
    return d;
  }
  const stop = () => { if (!T) return; cancelAnimationFrame(T.raf); clearTimeout(T.wait); clearTimeout(T.play); clearInterval(T.tick); };
  const auto = (on) => { T.auto = on; const b = T.d.querySelector('[data-tour="auto"]'); b.textContent = on ? '멈추기' : '자동으로 보기'; b.setAttribute('aria-pressed', on); clearTimeout(T.play); if (on) plan(); };
  const plan = () => { clearTimeout(T.play); if (T.auto && T.i < T.steps.length - 1) T.play = setTimeout(() => next(true), 2600 + T.steps[T.i].say.length * 55); else if (T.auto) auto(false); };

  function start(id) {
    stop(); const n = F.node(id), at = nameOf(id), d = box(), old = T && T.done;
    T = { id, n, at, d, i: 0, done: old, steps: [{ at: 'm:', say: `왼쪽 메뉴 '${at.group}'에서 ${at.no} ${at.name}${eul(at.name)} 누르${at.sub ? `고 위에서 '${at.sub}'${eul(at.sub)} 고르` : ''}면 이 화면이 나옵니다. ${n.what}` }].concat(n.steps, [{ end: true, at: '', say: '다 해 보았습니다.' }]) };
    window.LTC_PRACTICE = { mem: new Map(), ses: new Map() };
    window.LTC_PRACTICE.mem.set(LTC.big ? LTC.big.KEY : 'ltc-pay.v2', LTC.pack.enc(JSON.stringify(LTC.practice.build(new Date().toLocaleDateString('sv')))));
    d.querySelector('h2').textContent = `${at.no} ${at.name}${at.sub ? ` (${at.sub})` : ''} 따라 해 보기`; d.querySelector('[data-tour="real"]').href = link(id); d.querySelector('[data-tour="real"]').hidden = LOOK() || !document.querySelector('.fl-board'); d.querySelector('header p').textContent = LOOK() ? '보기 전용입니다. 다음을 눌러 넘겨 보세요.' : '연습용 자료입니다. 실제 자료에는 저장되지 않습니다.';
    d.querySelector('.tour-dots').innerHTML = T.steps.map(() => '<li></li>').join('');
    let f = d.querySelector('iframe'); const fresh = document.createElement('iframe'); fresh.title = '연습 화면'; fresh.dataset.practice = ''; fresh.inert = LOOK(); f.replaceWith(fresh); f = T.f = fresh;
    d.querySelector('.tour-say').innerHTML = '<p>연습 화면을 여는 중입니다…</p>'; d.querySelector('.tour-hole').hidden = true;
    const me = T; f.addEventListener('load', () => { if (T !== me) return; let k = 0; const ready = () => { if (T !== me) return; const w = f.contentWindow; if (w && w.document.documentElement.dataset.ready === '1') { hook(w); show(); } else if ((k += 1) < 200) T.wait = setTimeout(ready, 50); }; ready(); });
    f.src = link(id); if (!d.open) d.showModal();
  }
  // 밝힌 자리를 직접 눌러도 다음 차례로 간다
  function hook(w) {
    w.document.addEventListener('click', (e) => { if (!T || !e.isTrusted) return; const s = T.steps[T.i]; if (T.pass && T.el && (T.el === e.target || T.el.contains(e.target))) { setTimeout(() => { if (T) show(); }, 80); return; } if (!s.press || !T.el || !(T.el === e.target || T.el.contains(e.target))) return; const i = T.i; setTimeout(() => { if (T && T.i === i) { T.i += 1; show(); } }, 60); }, true);
  }
  function show() {
    const s = T.steps[T.i], me = T, i = T.i; clearTimeout(T.wait); clearTimeout(T.play); cancelAnimationFrame(T.raf); T.el = null; let k = 0;
    say(s); place();
    if (s.end) { shut(); T.d.querySelector('.tour-hole').hidden = true; place(); plan(); return; }
    const look = () => {
      if (T !== me || T.i !== i) return; let doc = null; try { doc = T.f.contentWindow.document; } catch (e) { /* 다른 곳으로 나감 */ }
      let r = doc && find(doc, s.at); if (r && r.under) { shut(); r = find(doc, s.at); }
      const ed = doc && (doc.querySelector('dialog[open] [data-rd-edit]') || (!r && doc.querySelector('[data-pg-edit].main'))); T.pass = false;   // 읽기 화면으로 열렸으면 먼저 '수정'을 누르게 한다
      if (ed && seen(ed) && (!r || r.dlg) && !/닫기|수정/.test(s.at)) { r = { el: ed }; T.pass = true; const b = T.d.querySelector('.tour-say p'); if (b) b.textContent = "먼저 읽기 화면이 나옵니다. '수정'을 눌러야 쓰거나 고칠 수 있습니다."; }
      if (r) { T.el = r.el; T.miss = false; const q = r.el.getBoundingClientRect(), v = T.f.contentWindow; if (q.top < 60 || q.bottom > v.innerHeight - 10 || q.left < 0 || q.right > v.innerWidth) r.el.scrollIntoView({ block: q.height > v.innerHeight * .7 ? 'start' : 'center', inline: 'center' }); follow(); plan(); return; }
      if ((k += 1) < 36) T.wait = setTimeout(look, 70); else { T.miss = true; plan(); }
    }; look();
  }
  const shut = () => { try { Array.from(T.f.contentWindow.document.querySelectorAll('dialog[open]')).reverse().forEach((d) => d.close()); } catch (e) { /* 열린 창이 없다 */ } };
  function say(s) {
    const n = T.steps.length, to = s.end ? T.n.to.slice(0, 5) : [];
    T.d.querySelectorAll('.tour-dots li').forEach((x, j) => { x.className = j < T.i ? 'done' : j === T.i ? 'on' : ''; });
    T.d.querySelector('.tour-say').innerHTML = `<b>${T.i + 1} / ${n}</b><p>${esc(s.say)}</p>${s.press && !LOOK() ? '<small>밝은 자리를 누르거나 \'다음\'을 누르세요.</small>' : ''}${s.end ? `${T.n.when ? `<p class="tour-when">기한: ${esc(T.n.when)}</p>` : ''}${to.length ? `<p>이어서 해 보기</p><div class="tour-to">${to.map(([id, why]) => { const a = nameOf(id); return `<button type="button" class="btn small" data-tour="go" data-id="${id}" title="${esc(why)}">${a.no} ${esc(a.name)}</button>`; }).join('')}</div>` : ''}` : ''}
      <div class="tour-foot">${T.i ? '<button type="button" class="btn small" data-tour="prev">이전</button>' : ''}${s.end ? '<button type="button" class="btn small" data-tour="again">처음부터</button><button type="button" class="btn small main" data-tour="close">마치기</button>' : '<button type="button" class="btn small main" data-tour="next">다음</button>'}</div>`;
    const b = T.d.querySelector('.tour-say .btn.main'); if (b) b.focus({ preventScroll: true });
  }
  function next(press) { if (!T || T.i >= T.steps.length - 1) return; const s = T.steps[T.i]; if (T.pass && T.el && T.el.isConnected) { T.el.click(); show(); return; } if (press && s.press && T.el && T.el.isConnected) T.el.click(); T.i += 1; show(); }
  function prev() { if (T.i) { T.i -= 1; if (!/^w:|^b:|^\.nt-flow/.test(T.steps[T.i].at)) shut(); show(); } }
  function follow() { if (!T) return; place(); T.raf = requestAnimationFrame(follow); }
  function place() {
    const stage = T.d.querySelector('.tour-stage'), hole = T.d.querySelector('.tour-hole'), say = T.d.querySelector('.tour-say'), W = stage.clientWidth, H = stage.clientHeight, sw = say.offsetWidth, sh = say.offsetHeight;
    if (!T.el || !T.el.isConnected || !seen(T.el)) { hole.hidden = true; const s = T.steps[T.i]; say.style.left = `${Math.max(8, (W - sw) / 2)}px`; say.style.top = `${s.end ? Math.max(8, (H - sh) / 2) : H - sh - 24}px`; return; }
    const r = T.el.getBoundingClientRect(), p = 5, x = Math.max(2, r.left - p), y = Math.max(2, r.top - p), x2 = Math.min(W - 2, r.right + p), y2 = Math.min(H - 2, r.bottom + p);
    hole.hidden = false; Object.assign(hole.style, { left: `${x}px`, top: `${y}px`, width: `${x2 - x}px`, height: `${y2 - y}px` });
    if (W < 760) { say.style.left = `${(W - sw) / 2}px`; say.style.top = y2 > H - sh - 20 && y > sh + 16 ? '8px' : `${H - sh - 8}px`; return; }
    const g = 14, spots = [[x2 + g, y], [x, y2 + g], [x - sw - g, y], [x, y - sh - g]].map(([a, b]) => [a, Math.min(Math.max(8, b), H - sh - 8)]), ok = spots.find(([a, b], i) => a >= 8 && a + sw <= W - 8 && (i % 2 === 0 || (i === 1 ? y2 + g + sh <= H - 8 : y - sh - g >= 8))) || [Math.min(Math.max(8, x), W - sw - 8), y2 + g + sh <= H - 8 ? y2 + g : y - sh - g >= 8 ? y - sh - g : H - sh - 16];
    say.style.left = `${Math.min(Math.max(8, ok[0]), W - sw - 8)}px`; say.style.top = `${ok[1]}px`;
  }
  function eul(w) { const c = String(w).charCodeAt(String(w).length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 === 0 ? '를' : '을'; }
  const open = (id, done) => { if (done && !T) T = { done }; start(id); };
  LTC.tour = { open, find, nameOf, get now() { return T; } };
})();
