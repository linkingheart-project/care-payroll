/* 급여제공기록지 쓰기 창. 태그가 없는 방문은 여기서 적고 화면에 서명을 받는다. 저장하면 그 방문의 급여기록이 된다 */
(() => {
  const LTC = window.LTC, { store } = LTC, R = LTC.careRec, S = LTC.schedule, { esc, toast, render, select } = LTC.ui;
  const DAYS = ['일', '월', '화', '수', '목', '금', '토'], dayText = (d) => `${Number(d.slice(5, 7))}.${d.slice(8)} (${DAYS[S.weekday(d)]})`, nameOf = (id) => (store.data.staff.find((s) => s.id === id) || {}).name || '';
  const min = (t) => { const m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); return m ? Number(m[1]) * 60 + Number(m[2]) : null; }, len = (a, b) => { const x = min(a), y = min(b); return x === null || y === null ? 0 : (y - x + 1440) % 1440; };
  const WHO = ['본인', '배우자', '자녀', '며느리·사위', '손자녀', '형제·자매', '그 밖의 보호자'];
  const pad = (k, title, d) => `<div class="sg-one"><b>${title}</b><div class="sg-pad" data-sg="${k}" role="img" aria-label="${title} 서명 칸"><svg viewBox="0 0 300 100" preserveAspectRatio="none"><path d="${R.clean(d)}"/></svg><span class="sg-hint"${R.clean(d) ? ' hidden' : ''}>여기에 서명</span></div><button type="button" class="link" data-sgx="${k}">다시 쓰기</button></div>`;
  /* 손가락·펜·마우스로 그은 획을 짧은 글로 남긴다 */
  function pads(form) {
    form.querySelectorAll('.sg-pad').forEach((el) => { const path = el.querySelector('path'), hint = el.querySelector('.sg-hint'); let on = false, last = null;
      const at = (e) => { const b = el.getBoundingClientRect(); return [Math.round((e.clientX - b.left) / b.width * 300), Math.round((e.clientY - b.top) / b.height * 100)].map((v, i) => Math.max(0, Math.min(i ? 100 : 300, v))); };
      el.addEventListener('pointerdown', (e) => { e.preventDefault(); on = true; try { el.setPointerCapture(e.pointerId); } catch (x) { /* 못 잡아도 그린다 */ } last = at(e); hint.hidden = true; path.setAttribute('d', `${path.getAttribute('d')}M${last.join(' ')}L${last.join(' ')}`); });
      el.addEventListener('pointermove', (e) => { if (!on) return; const p = at(e); if (Math.abs(p[0] - last[0]) + Math.abs(p[1] - last[1]) < 3) return; last = p; const d = path.getAttribute('d'); if (d.length < 8800) path.setAttribute('d', `${d}L${p.join(' ')}`); });
      ['pointerup', 'pointercancel'].forEach((n) => el.addEventListener(n, () => { on = false; }));
    });
  }
  const signOf = (form, k) => { const el = form.querySelector(`[data-sg="${k}"] path`); return el ? R.clean(el.getAttribute('d')) : ''; };
  const checks = (name, list, on, idx) => `<div class="chips">${list.map((t, i) => `<label class="check"><input type="checkbox" name="${name}" value="${idx ? i + idx - 1 : t}"${on.includes(idx ? i + idx - 1 : t) ? ' checked' : ''}> ${t}</label>`).join('')}</div>`;
  const mins = (k, v) => `<label class="rcm">${k === '신체활동' || k === '가사 및 일상생활' ? '제공시간' : k}<input type="number" min="0" max="1440" step="5" inputmode="numeric" name="m-${R.DID.indexOf(k)}" value="${v.did[k] || ''}"><span>분</span></label>`;

  function open(ym, id) {
    const p = ((store.data.months[ym] || {}).plans || []).find((x) => x.id === id), dlg = document.getElementById('dlg'); if (!p) return; const c = store.data.clients.find((x) => x.id === p.clientId) || {}, bath = p.service === 'bath', B = R.BATH, prev = R.before(store.data, p);
    if (dlg.open) dlg.close(); dlg.classList.remove('big');
    const place0 = { in: '차량내 목욕', home: '가정내 목욕' }[p.code] || '';
    const body = (v) => (bath ? `<section class="sc-rec"><h3>목욕한 곳과 방법</h3><div class="chips" role="radiogroup" aria-label="목욕한 곳">${B.place.map((t) => `<label class="check"><input type="radio" name="place" value="${t}"${(v.place || place0) === t ? ' checked' : ''}> ${t}</label>`).join('')}</div>${checks('way', B.way, v.way)}</section>
      <section class="sc-rec"><h3>상태 확인</h3><div class="rc-l"><b>목욕 전</b>${checks('pre', B.pre, v.pre)}</div><div class="rc-l"><b>목욕 후</b>${checks('post', B.post, v.post)}</div></section>`
      : `<section class="sc-rec"><h3>신체활동 지원</h3>${checks('it', R.ITEMS.slice(0, 6), v.it, 1)}${mins(R.DID[0], v)}</section>
      <section class="sc-rec"><h3>인지·정서 지원</h3><div class="rc-g">${R.DID.slice(1, 5).map((k) => mins(k, v)).join('')}</div></section>
      <section class="sc-rec"><h3>가사 및 일상생활 지원</h3>${checks('it', R.ITEMS.slice(6), v.it, 7)}${mins(R.DID[5], v)}<p class="rc-sum" aria-live="polite"></p></section>
      <section class="sc-rec"><h3>변화 상태</h3>${R.STATE.map((k, i) => `<div class="rc-l" role="radiogroup" aria-label="${k}"><b>${k}</b><div class="chips">${R.HOW.map((h) => `<label class="check"><input type="radio" name="st-${i}" value="${h}"${v.state[k] === h ? ' checked' : ''}> ${h}</label>`).join('')}</div></div>`).join('')}
        <div class="rc-g"><label class="rcm">대변 실수<input type="number" min="0" max="50" inputmode="numeric" name="soil" value="${v.soil || ''}"><span>회</span></label><label class="rcm">소변 실수<input type="number" min="0" max="50" inputmode="numeric" name="wet" value="${v.wet || ''}"><span>회</span></label></div></section>`);
    const v0 = R.of(p), a = p.from || p.time || '', b = p.to || (p.service !== 'bath' ? S.endText(p) : '');
    dlg.innerHTML = `<form method="dialog" class="win rc-win" novalidate><div class="body"><h2 id="dlg-title">${esc(c.name || '')} ${dayText(p.date)} 제공기록지</h2>
      <p class="pl-info"><span>${esc((LTC.SERVICES[p.service] || {}).label || '')}</span><span>${esc([p.staffId, p.staffId2].map(nameOf).filter(Boolean).join(', ') || '직원 미정')}</span>${p.rf ? '<span class="tagu ok">태그로 들어온 기록</span>' : ''}${prev ? `<button type="button" class="btn small" id="rc-prev">직전 방문 불러오기 (${Number(prev.from.slice(5, 7))}.${prev.from.slice(8)})</button>` : ''}</p>
      <div class="grid"><label class="f">실제 시작<input type="time" name="from" value="${esc(a)}"></label><label class="f">실제 끝<input type="time" name="to" value="${esc(b)}"></label></div>
      <div id="rc-body">${body(v0)}</div>
      <section class="sc-rec"><h3>특이사항</h3><textarea name="memo" rows="3" aria-label="특이사항" placeholder="그날 본 것만 적습니다. 직전 기록에서 가져오지 않습니다.">${esc(v0.memo)}</textarea></section>
      <section class="sc-rec"><h3>서명</h3><div class="sg-row">${pad('w', `요양보호사 ${esc(nameOf(p.staffId))}`, v0.sg.w)}${bath && p.staffId2 ? pad('w2', `요양보호사 ${esc(nameOf(p.staffId2))}`, v0.sg.w2) : ''}${pad('c', '수급자 또는 보호자', v0.sg.c)}</div>
        <label class="f">서명한 사람${select([['', '고르기']].concat(WHO.map((w) => [w, w])), v0.by || '', { name: 'by' })}</label></section></div>
      <div class="foot"><button type="button" class="btn" id="rc-print">인쇄</button><button type="submit" class="btn main">저장</button><button type="button" class="btn" id="rc-close">닫기</button></div></form>`;
    const form = dlg.querySelector('form'), g = (n) => form.elements.namedItem(n), on = (n) => Array.from(form.querySelectorAll(`[name="${n}"]:checked`)).map((x) => x.value);
    const read = () => { const v = R.blank(); if (bath) { v.place = on('place')[0] || ''; ['way', 'pre', 'post'].forEach((k) => { v[k] = on(k); }); } else { v.it = on('it').map(Number); R.DID.forEach((k, i) => { const n = Math.max(0, Math.round(Number(g(`m-${i}`).value) || 0)); if (n) v.did[k] = n; }); R.STATE.forEach((k, i) => { const h = on(`st-${i}`)[0]; if (h) v.state[k] = h; }); v.soil = Math.max(0, Number(g('soil').value) || 0); v.wet = Math.max(0, Number(g('wet').value) || 0); }
      v.memo = g('memo').value.trim().replace(/\s+/g, ' '); v.by = g('by').value; ['w', 'w2', 'c'].forEach((k) => { const d = signOf(form, k); if (d) v.sg[k] = d; }); return v; };
    const tell = () => { const el = form.querySelector('.rc-sum'); if (!el) return; const n = len(g('from').value, g('to').value), s = R.sum(read()); el.textContent = !s ? (n ? `방문 ${n}분입니다. 한 일마다 분을 적으면 여기서 합계를 견줍니다.` : '') : n ? `적은 시간 ${s}분, 방문 ${n}분${s > n ? `. ${s - n}분 많습니다` : n - s >= 10 ? `. ${n - s}분이 비었습니다` : ''}` : `적은 시간 ${s}분`; el.classList.toggle('neg', !!n && s > n); };
    pads(form); tell();
    form.addEventListener('input', tell);
    form.addEventListener('click', (e) => { const x = e.target.closest('button'); if (!x) return; if (x.id === 'rc-close') dlg.close();
      if (x.id === 'rc-prev') { form.querySelector('#rc-body').innerHTML = body(prev.v); tell(); toast('실수 횟수, 특이사항, 서명은 비워 두고 직전 방문 내용을 불러왔습니다.'); }
      if (x.dataset.sgx) { const el = form.querySelector(`[data-sg="${x.dataset.sgx}"]`); el.querySelector('path').setAttribute('d', ''); el.querySelector('.sg-hint').hidden = false; }
      if (x.id === 'rc-print') { if (keep()) { dlg.close(); render(); printWeek(ym, p.clientId, p); } } });
    /* 저장: 다녀온 방문으로 표시하고, 한 줄 글은 태그 자료와 같은 모양으로 남긴다 */
    function keep() {
      const from = g('from').value, to = g('to').value, v = read(), n = len(from, to); if (!from || !to) { toast('시작과 끝 시각을 넣어 주세요.'); g(from ? 'to' : 'from').focus(); return false; }
      if (!bath && R.sum(v) > n) { toast(`한 일의 시간이 방문한 ${n}분보다 많습니다.`); return false; } if (v.sg.c && !v.by) { toast('서명한 사람을 골라 주세요.'); g('by').focus(); return false; }
      p.done = true; p.from = from; p.to = to; p.note = R.noteOf(v, bath); p.rec = bath ? { place: v.place, way: v.way, pre: v.pre, post: v.post } : { it: v.it }; if (Object.keys(v.sg).length) p.rec.sg = v.sg; if (v.by) p.rec.by = v.by; store.save(); return true;
    }
    form.addEventListener('submit', (e) => { e.preventDefault(); if (!keep()) return; dlg.close(); render(); toast('기록지를 저장했습니다.'); });
    dlg.showModal();
  }
  /* 그 주 기록지 인쇄 */
  function printWeek(ym, cid, p) {
    const c = store.data.clients.find((x) => x.id === cid) || {}, w = R.weekOf(p.date), end = R.plus(w, 6), bath = p.service === 'bath', only = (l) => (q) => q.date >= w && q.date <= end && l(q), cut = { ...store.data, months: { [ym]: { ...store.data.months[ym], plans: store.data.months[ym].plans.filter(only((q) => q.clientId === cid)) } } };
    LTC.print.open({ title: `${c.name || ''} 제공기록지 인쇄`, back: () => true, jobs: (v) => [() => (bath ? LTC.papers.bathSheets(c, ym, cut) : LTC.papers.careSheets(c, ym, cut)).join('') + (v.back ? LTC.papers.back(bath ? 'bath' : 'care') : '')] });
  }
  /* 손으로 쓴 기록지를 드렸는지: 끝난 주마다 날짜를 남긴다 */
  function give(ym, cid) {
    const dlg = document.getElementById('dlg'), c = store.data.clients.find((x) => x.id === cid) || {}, today = new Date().toLocaleDateString('sv'), l = R.toGive(store.data, ym, today).filter((x) => x.clientId === cid); if (dlg.open) dlg.close(); dlg.classList.remove('big');
    dlg.innerHTML = `<form method="dialog" class="win" novalidate><div class="body"><h2 id="dlg-title">${esc(c.name || '')} 기록지 전달</h2><p>손으로 쓴 기록지는 한 주(월~일)에 한 번 이상 수급자나 보호자에게 드립니다. 드린 날을 적으면 목록에서 빠집니다.</p>
      <table class="flowlog gv-t" data-nosort><thead><tr><th scope="col">주</th><th scope="col">방문한 날</th><th scope="col">기록지</th><th scope="col">드린 날</th></tr></thead><tbody>${l.map((x, i) => `<tr><th scope="row" class="nw">${Number(x.week.slice(5, 7))}.${x.week.slice(8)} ~ ${Number(x.end.slice(5, 7))}.${x.end.slice(8)}</th><td>${x.dates.map((d) => `${Number(d.slice(8))}일`).join(', ')}</td><td><button type="button" class="link" data-gp="${x.ids[0]}">인쇄</button></td><td><input type="date" name="gv-${i}" value="${x.gave || today}" min="${x.week}" aria-label="드린 날"></td></tr>`).join('')}</tbody></table></div>
      <div class="foot"><button type="submit" class="btn main">저장</button><button type="button" class="btn" data-close>닫기</button></div></form>`;
    const form = dlg.querySelector('form');
    form.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) dlg.close(); const b = e.target.closest('[data-gp]'); if (b) printWeek(ym, cid, store.data.months[ym].plans.find((p) => p.id === b.dataset.gp)); });
    form.addEventListener('submit', (e) => { e.preventDefault(); const m = store.monthOf(ym), o = m.gave = m.gave || {}; l.forEach((x, i) => { const v = form.elements.namedItem(`gv-${i}`).value; if (v) o[x.key] = v; else delete o[x.key]; }); store.save(); dlg.close(); render(); toast('기록지를 드린 날을 적었습니다.'); });
    dlg.showModal();
  }
  LTC.careRecUI = { open, give, printWeek };
})();
