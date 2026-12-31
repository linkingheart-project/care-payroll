/* 업무흐름도: 왼쪽 메뉴의 모든 화면을 업무 차례대로 놓고, 마우스를 올리면 이어지는 자료와 평가 지표·모니터링 항목을 메모로 보여 준다. 누르면 따라 해 보기 */
(() => {
  const LTC = window.LTC, F = LTC.flowmap, { app, bar, esc, start, pages } = LTC.ui, NODES = {}, NAME = LTC.tour.nameOf;
  Object.keys(F.MENUS).forEach((id) => { NODES[id] = F.node(id); });
  const VIEWS = [['all', '전체'], ['care', '방문요양 평가'], ['bath', '방문목욕 평가'], ['mon', '모니터링']]; let view = 'all', cur = '', timer = 0, touch = false;
  const SEQ = ['이용 시작 전', '이용 중', '입사', '청구 전 확인', '청구와 입금'];
  const few = (l, k) => (view === 'all' && l.length > 2 ? `${l.slice(0, 2).map((x) => x[k]).join('·')} +${l.length - 2}` : l.map((x) => x[k]).join('·'));
  const tag = (n, k) => { const l = n[k]; if (!l.length) return ''; const t = k === 'mon' ? '모' : '평', key = k === 'mon' ? 'n' : 'no'; return `<i class="fl-${k === 'mon' ? 'mo' : 'ev'}">${t} ${n.all[k] ? '전체' : few(l, key)}</i>`; };
  const tags = (n) => (view === 'all' ? (tag(n, 'care') || tag(n, 'bath').replace('평 ', '목욕 ')) + tag(n, 'mon') : tag(n, view));
  const box = (x) => { const n = NODES[x[0]], a = NAME(x[0]), off = view !== 'all' && !n[view].length; return `<button type="button" class="fl-n${off ? ' off' : ''}" data-n="${x[0]}" data-key="fl-${x[0]}" aria-describedby="fl-memo"><b><small>${a.no}</small> ${esc(x[1])}</b><span>${tags(n)}</span></button>`; };
  // 메뉴가 많으면 두 줄로 나눈다. 묶음 이름은 줄마다 왼쪽에 적는다
  function row(g, i) {
    const parts = []; let p = { t: '', l: [] }; g.items.forEach((x) => { if (Array.isArray(x)) p.l.push(x); else { if (p.l.length) parts.push(p); p = { t: x, l: [] }; } }); parts.push(p);
    const all = parts.reduce((a, q) => a + q.l.length, 0), lines = [[], []]; let n = 0; const half = all > 8 ? Math.ceil(all / 2) : 99;
    parts.forEach((q) => { const room = half - n; if (room <= 0) lines[1].push(q); else if (q.l.length <= room + (room > 1 ? 1 : 0)) { lines[0].push(q); n += q.l.length; } else if (room < 2) { n = half; lines[1].push(q); } else { lines[0].push({ t: q.t, l: q.l.slice(0, room) }); lines[1].push({ t: q.t, l: q.l.slice(room) }); n = half; } });
    const draw = (q) => `${q.t ? `<h3>${esc(q.t)}</h3>` : ''}<div class="fl-part${SEQ.includes(q.t) ? ' seq' : ''}" style="flex-grow:${q.l.length}">${q.l.map(box).join('')}</div>`, two = lines[1].length > 0;
    return `<section class="fl-row k${i + 1}${two ? ' two' : ''}"><h2>${i + 1}. ${esc(g.group)}</h2><div class="fl-lines">${lines.filter((l) => l.length).map((l) => `<div class="fl-parts">${l.map(draw).join('')}</div>`).join('')}</div></section>`;
  }
  const list = (l) => l.map(([id, why]) => { const a = NAME(id); return `<li><b>${a.no} ${esc(a.name)}</b><span>${esc(why)}</span></li>`; }).join('');
  function memo(id) {
    const n = NODES[id], a = NAME(id), ev = (k, t) => (n[k].length ? `<dt>${t}</dt><dd>${n.all[k] ? `모든 지표 ${n[k].length}개` : n[k].map((x) => `<span><b>${x.no}</b> ${esc(x.name)} <em>${x.pts}점</em></span>`).join('')}</dd>` : '');
    return `<h3>${a.no} ${esc(a.name)}</h3><p>${esc(n.what)}</p>${n.when ? `<p class="fl-when"><b>기한·주기</b> ${esc(n.when)}</p>` : ''}
      <div class="fl-two">${n.from.length ? `<div class="from"><h4>앞에서 온 자료</h4><ul>${list(n.from)}</ul></div>` : ''}${n.to.length ? `<div class="to"><h4>이어지는 곳</h4><ul>${list(n.to)}</ul></div>` : ''}</div>
      ${n.care.length || n.bath.length || n.mon.length ? `<dl class="fl-ev">${ev('care', '방문요양 평가')}${ev('bath', '방문목욕 평가')}${n.mon.length ? `<dt>모니터링</dt><dd>${n.all.mon ? `점검항목 ${n.mon.length}개 모두` : n.mon.map((x) => `<span class="wide"><b>${x.n}</b> ${esc(x.t)}</span>`).join('')}</dd>` : ''}</dl>` : '<p class="fl-none">평가 지표와 모니터링에 바로 걸리지 않는 화면입니다.</p>'}
      <p class="fl-go">${touch ? `<button type="button" class="btn main small" data-play="${id}">따라 해 보기</button><button type="button" class="btn small" data-hide>닫기</button>` : '누르면 따라 해 보기가 열립니다'}</p>`;
  }
  const $ = (q) => app.querySelector(q), at = (id) => app.querySelector(`[data-n="${id}"]`);
  function wire(id) {
    const n = NODES[id], bd = $('.fl-board'), o = bd.getBoundingClientRect(), z = bd.currentCSSZoom || 1, mid = (e) => { const r = e.getBoundingClientRect(); return { x: (r.left - o.left + r.width / 2) / z, y: (r.top - o.top + r.height / 2) / z, h: r.height / 2 / z, w: r.width / 2 / z }; };
    const path = (a, b, c) => { const p = mid(at(a)), q = mid(at(b)), flat = Math.abs(p.y - q.y) < 8; let d;
      if (flat) { const s = q.x > p.x ? 1 : -1, near = Math.abs(q.x - p.x) < p.w + q.w + 30; d = near ? `M${p.x + s * p.w} ${p.y}L${q.x - s * (q.w + 7)} ${q.y}` : `M${p.x} ${p.y - p.h}C${p.x} ${p.y - p.h - 24} ${q.x} ${q.y - q.h - 24} ${q.x} ${q.y - q.h - 7}`; } else { const s = q.y > p.y ? 1 : -1, y1 = p.y + s * p.h, y2 = q.y - s * (q.h + 7), k = Math.max(18, Math.abs(y2 - y1) / 2); d = `M${p.x} ${y1}C${p.x} ${y1 + s * k} ${q.x} ${y2 - s * k} ${q.x} ${y2}`; }
      return `<path class="${c}" d="${d}" marker-end="url(#fl-${c})"/>`; };
    const mk = (c, f) => `<marker id="fl-${c}" viewBox="0 0 8 8" refX="4" refY="4" markerWidth="7" markerHeight="7" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0L8 4L0 8z" fill="${f}"/></marker>`;
    $('.fl-line').innerHTML = `<defs>${mk('from', '#4d8f62')}${mk('to', '#1c62c4')}</defs>${n.from.map(([x]) => path(x, id, 'from')).join('')}${n.to.map(([x]) => path(id, x, 'to')).join('')}`;
  }
  function on(id) {
    clearTimeout(timer); if (!at(id)) return; if (cur === id && !$('.fl-memo').hidden) return; off(); cur = id; const n = NODES[id], bd = $('.fl-board'), m = $('.fl-memo'); bd.classList.add('look');
    at(id).classList.add('me'); n.from.forEach(([x]) => at(x).classList.add('from')); n.to.forEach(([x]) => at(x).classList.add('to')); m.innerHTML = memo(id); m.hidden = false; if (innerWidth > 760) wire(id);
    const r = at(id).getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight, g = 14;
    if (innerWidth <= 760) { m.style.left = m.style.top = ''; return; }
    // 이어진 상자를 되도록 가리지 않는 자리를 고른다
    const cx = (x) => Math.max(8, Math.min(x, innerWidth - w - 8)), cy = (y) => Math.max(8, Math.min(y, innerHeight - h - 8)), rest = Array.from(bd.querySelectorAll('.from,.to')).filter((e) => e.classList.contains('fl-n')).map((e) => e.getBoundingClientRect());
    const over = (x, y, q) => Math.max(0, Math.min(x + w, q.right) - Math.max(x, q.left)) * Math.max(0, Math.min(y + h, q.bottom) - Math.max(y, q.top)), spots = [];
    [r.right + g, r.left - g - w].forEach((x) => [r.top - 10, r.bottom - h + 10, 8, innerHeight - h - 8].forEach((y) => spots.push([cx(x), cy(y)]))); [r.bottom + g, r.top - g - h].forEach((y) => [r.left, r.right - w, r.left - w / 2].forEach((x) => spots.push([cx(x), cy(y)])));
    const best = spots.map(([x, y], i) => ({ x, y, s: over(x, y, r) * 50 + rest.reduce((a, q) => a + over(x, y, q), 0) + i * 60 })).sort((a, b) => a.s - b.s)[0];
    m.style.left = `${best.x}px`; m.style.top = `${best.y}px`;
  }
  function off() { clearTimeout(timer); cur = ''; const bd = $('.fl-board'); if (!bd) return; bd.classList.remove('look'); bd.querySelectorAll('.me,.from,.to').forEach((e) => { if (e.classList.contains('fl-n')) e.classList.remove('me', 'from', 'to'); }); $('.fl-line').innerHTML = ''; $('.fl-memo').hidden = true; }
  start(() => {
    app.innerHTML = `${bar('업무흐름도').replace('</h1>', `</h1><span class="vmode" role="group" aria-label="무엇을 볼까요">${VIEWS.map(([k, l]) => `<button type="button" data-view="${k}" aria-pressed="${view === k}">${l}</button>`).join('')}</span><span class="fl-key"><i class="fl-ev">평</i>공단 평가 지표<i class="fl-mo">모</i>모니터링 항목<u class="from"></u>앞에서 온 자료<u class="to"></u>이어지는 곳</span>`)}
      <div class="fl-board"><svg class="fl-line" aria-hidden="true"></svg>${pages.map(row).join('')}</div><p class="fl-tip">메뉴에 마우스를 올리면 이어지는 자료와 평가 내용이 나오고, 누르면 연습용 자료로 따라 해 볼 수 있습니다. 평가 지표는 2027년 재가급여 평가 매뉴얼, 모니터링 항목은 2026년 서비스 모니터링 매뉴얼 기준입니다.</p><div class="fl-memo" id="fl-memo" role="tooltip" hidden></div>`;
  });
  app.addEventListener('pointerdown', (e) => { touch = e.pointerType === 'touch'; }, true);
  app.addEventListener('pointerover', (e) => { const b = e.target.closest('.fl-n'); if (b && e.pointerType !== 'touch') { touch = false; clearTimeout(timer); timer = setTimeout(() => on(b.dataset.n), cur ? 40 : 120); } });
  app.addEventListener('pointerout', (e) => { if (e.pointerType !== 'touch' && e.target.closest('.fl-n') && !(e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.fl-n'))) { clearTimeout(timer); timer = setTimeout(off, 180); } });
  app.addEventListener('focusin', (e) => { const b = e.target.closest('.fl-n'); if (b && b.matches(':focus-visible')) on(b.dataset.n); });
  app.addEventListener('focusout', (e) => { if (e.target.closest('.fl-n') && !touch) { clearTimeout(timer); timer = setTimeout(off, 180); } });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && cur) off(); });
  app.addEventListener('click', (e) => {
    const v = e.target.closest('[data-view]'), b = e.target.closest('.fl-n'), p = e.target.closest('[data-play]');
    if (v) { view = v.dataset.view; LTC.ui.renderNow(); return; } if (e.target.closest('[data-hide]')) { off(); return; }
    const id = p ? p.dataset.play : b && b.dataset.n; if (!id) { if (touch) off(); return; }
    if (b && touch) { on(id); return; } off(); LTC.tour.open(id, () => { const x = at(id); if (x) x.focus({ preventScroll: true }); });
  });
})();
