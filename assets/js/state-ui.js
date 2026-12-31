/* 상태변동: 이용 중인 수급자를 보류(장기입원, 수급자·보호자 요청)나 해지로 바꾸고, 보류한 분을 다시 이용하게 한다.
   보류는 flow.hold(지금)와 flow.holds(지난 것)에 남고, 해지는 종결 서류 창으로 이어진다 */
(() => {
  const LTC = window.LTC, { store } = LTC, { esc, toast } = LTC.ui, F = LTC.clientFlow;
  const today = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  const END = ['타기관 이용', '타서비스 이용', '등급변동', '사망', '계약기간 종료', '기타'], who = (id) => store.data.clients.find((c) => c.id === id), dot = (d) => (d || '').replace(/-/g, '.');
  const plansOf = (id, from, to) => Object.values(store.data.months || {}).flatMap((m) => m.plans || []).filter((p) => p.clientId === id && !p.done && !p.rf && p.date >= from && (!to || p.date < to));
  function win(title, body, foot, go) {
    const dlg = document.getElementById('dlg'); if (dlg.open) dlg.close(); dlg.classList.remove('big');
    dlg.innerHTML = `<form method="dialog" class="win st-win" data-noread="1" novalidate><div class="body"><h2 id="dlg-title">${esc(title)}</h2>${body}</div><div class="foot">${foot}<button type="button" class="btn" data-x>닫기</button></div></form>`;
    const form = dlg.querySelector('form'), f = (n) => form.elements.namedItem(n);
    form.addEventListener('click', (e) => { if (e.target.closest('[data-x]')) dlg.close(); }); form.addEventListener('submit', (e) => e.preventDefault()); go(form, f, dlg); dlg.showModal();
  }
  const pick = (v, l, on) => `<label class="check"><input type="radio" name="why" value="${esc(v)}"${on ? ' checked' : ''}> ${esc(l)}</label>`, row = (t, b, cls) => `<div class="st-row${cls ? ` ${cls}` : ''}"><b>${t}</b><div>${b}</div></div>`;
  const done = (text, after) => { const ok = store.save(); document.getElementById('dlg').close(); (after || LTC.ui.render)(); toast(ok === false ? '저장하지 못했습니다. 로그인했는지 확인하세요.' : text); };

  function open(id, after) {
    const c = who(id); if (!c) return; const f0 = c.flow || {}, H = f0.hold;
    win(`${c.name || '수급자'} 상태변동`, `<div class="st-box">${row('지금 상태', H ? `<strong>보류</strong> ${esc(dot(H.date))}부터 · ${esc(H.why)} <button type="button" class="btn small" id="st-fix">수정</button>` : `<strong>${esc(LTC.board ? LTC.board.stageOf(c, store.data, today()) : '이용 중')}</strong>`)}
      ${H ? row('다시 이용', pick('back', '이용 재개', true)) : row('보류', F.HOLD_WHY.map((w) => pick(w, w)).join(''))}
      ${row('해지', END.map((w) => pick(`x:${w}`, w)).join(''))}
      ${row('<span id="st-dl"></span>', `<input type="date" name="date" value="${today()}" max="2099-12-31" aria-label="날짜">`)}
      ${row('메모', '<textarea name="memo" rows="2" aria-label="메모"></textarea>', 'st-memo')}</div>
      <label class="check st-cut" hidden><input type="checkbox" name="cut" checked> <span></span></label><p class="st-say" role="status"></p>`, '<button type="submit" class="btn main" id="st-ok"></button>', (form, f, dlg) => {
      const kind = () => { const v = (form.querySelector('[name=why]:checked') || {}).value || ''; return !v ? '' : v === 'back' ? 'back' : v.startsWith('x:') ? 'end' : 'hold'; };
      const show = () => { const k = kind(), n = k === 'hold' && f('date').value ? plansOf(id, f('date').value).length : 0; form.querySelector('#st-dl').textContent = { hold: '보류일', end: '해지일', back: '재개일' }[k] || '날짜'; form.querySelector('.st-memo').hidden = k !== 'hold'; const cut = form.querySelector('.st-cut'); cut.hidden = !n; cut.querySelector('span').textContent = `보류일부터 짜 둔 방문 일정 ${n}건도 뺍니다`;
        form.querySelector('.st-say').textContent = { hold: "저장하면 '보류'로 바뀝니다. 보류한 동안의 기록은 할 일로 알리지 않습니다.", end: '다음 창에서 종결 신청·안내를 마저 쓰고 저장하면 해지됩니다.', back: "저장하면 다시 '이용 중'이 됩니다. 방문 일정은 이용 일정에서 다시 넣으세요." }[k] || '보류나 해지에서 까닭을 고르세요.'; form.querySelector('#st-ok').textContent = k === 'end' ? '다음' : '저장'; };
      form.addEventListener('change', show); show(); const fix = form.querySelector('#st-fix'); if (fix) fix.addEventListener('click', () => edit(id, -1, after));
      form.addEventListener('submit', () => { const k = kind(), date = f('date').value, w = (form.querySelector('[name=why]:checked') || {}).value; if (!k) { toast('보류나 해지에서 까닭을 골라 주세요.'); return; } if (!date) { toast('날짜를 넣어 주세요.'); return; }
        if (k === 'end') { dlg.close(); const cl = LTC.notes.closing(c, store.data.notes || []); LTC.notesUI.open('client', id, 'close', cl.close ? cl.close.id : '', cl.close ? undefined : { date, why: w.slice(2), write: 1 }); return; }
        const no = k === 'back' ? F.holdBad(c, -1, { from: H.date, to: date }) : F.holdBad(c, -1, { from: date, to: '' }); if (no) { toast(no); f('date').focus(); return; }
        if (k === 'back') { c.flow = F.resume(f0, date); done("다시 '이용 중'으로 바꿨습니다.", after); return; }
        if (f('cut').checked) { const off = new Set(plansOf(id, date)); Object.values(store.data.months || {}).forEach((m) => { if (m.plans && m.plans.some((p) => off.has(p))) m.plans = m.plans.filter((p) => !off.has(p)); }); }
        c.flow = Object.assign({}, f0, { hold: { date, why: w, memo: f('memo').value.trim() } }); done("'보류'로 바꿨습니다.", after); });
    });
  }
  /* 보류 한 건 고치기. i: 지난 보류의 차례, 지금 보류면 -1 */
  function edit(id, i, after) {
    const c = who(id), l = ((c || {}).flow || {}).holds || [], x = i < 0 ? { from: c.flow.hold.date, to: '', why: c.flow.hold.why, memo: c.flow.hold.memo } : l[i]; if (!x) return;
    win(`${c.name || '수급자'} 보류 수정`, `<div class="st-box">${row('까닭', F.HOLD_WHY.map((w) => pick(w, w, w === x.why)).join(''))}${row('보류일', `<input type="date" name="from" value="${esc(x.from)}" max="2099-12-31" aria-label="보류일">`)}${i < 0 ? '' : row('재개일', `<input type="date" name="to" value="${esc(x.to)}" max="2099-12-31" aria-label="재개일">`)}${row('메모', `<textarea name="memo" rows="2" aria-label="메모">${esc(x.memo || '')}</textarea>`)}</div>`, '<button type="button" class="btn danger" id="st-del">지우기</button><button type="submit" class="btn main">저장</button>', (form, f, dlg) => {
      const put = (y) => { const flow = Object.assign({}, c.flow), a = l.slice(); if (i < 0) { if (y) flow.hold = { date: y.from, why: y.why, memo: y.memo }; else delete flow.hold; } else if (y) a[i] = y; else a.splice(i, 1); if (a.length) flow.holds = a; else delete flow.holds; c.flow = flow; };
      form.querySelector('#st-del').addEventListener('click', async () => { dlg.close(); if (!(await LTC.links.ask({ title: `${dot(x.from)} 보류를 지울까요?`, sections: LTC.links.list('이 보류를 쓰는 곳', '함께 바뀜', ['상태', '기록 칸의 보류 표시']) }))) return; put(null); store.save(); (after || LTC.ui.render)(); toast('지웠습니다.'); });
      form.addEventListener('submit', () => { const y = { from: f('from').value, to: i < 0 ? '' : f('to').value, why: form.querySelector('[name=why]:checked') ? form.querySelector('[name=why]:checked').value : x.why, memo: f('memo').value.trim() }; if (!y.from || (i >= 0 && !y.to)) { toast('날짜를 넣어 주세요.'); return; } const no = F.holdBad(c, i, y); if (no) { toast(no); return; } put(y); done('저장했습니다.', after); });
    });
  }
  /* 수급자 정보의 보류 이력 */
  function card(c) {
    const f = c.flow || {}, l = (f.holds || []).map((x, i) => Object.assign({ i }, x)).concat(f.hold ? [{ i: -1, from: f.hold.date, to: '', why: f.hold.why, memo: f.hold.memo }] : []).reverse(); if (!l.length) return '';
    return `<section class="dcard"><h3>보류</h3><table class="flowlog" data-sort-keep><thead><tr><th scope="col">보류일</th><th scope="col">재개일</th><th scope="col">까닭</th><th scope="col">메모</th><th scope="col">수정</th></tr></thead><tbody>${l.map((x) => `<tr><td class="nw">${esc(x.from)}</td><td class="nw">${x.to ? esc(x.to) : F.ended(c) ? '–' : '보류 중'}</td><td>${esc(x.why)}</td><td>${esc(x.memo || '') || '–'}</td><td><button type="button" class="btn small no-print" data-hold="${x.i}">수정</button></td></tr>`).join('')}</tbody></table></section>`;
  }
  const gate = (f) => (...a) => LTC.ui.gate((LTC.roles || { NOTE: {} }).NOTE.close, () => f(...a));
  LTC.stateUI = { open: gate(open), edit: gate(edit), card };
})();
