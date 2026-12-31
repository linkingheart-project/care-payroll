/* 달력: 한 달의 일정·회의·교육·상담·기한을 모아 보고, 날짜를 눌러 메모를 넣는다 */
(() => {
  const LTC = window.LTC, { store } = LTC, C = LTC.calendar, S = LTC.schedule;
  const { app, bar, esc, start, render, toast } = LTC.ui;
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const off = {};
  // 달력은 월요일부터
  const weeks = (ym) => { const l = S.weeks(ym).flat().filter(Boolean), at = (new Date(`${ym}-01T00:00:00Z`).getUTCDay() + 6) % 7, a = Array(at).fill('').concat(l); while (a.length % 7) a.push(''); return Array.from({ length: a.length / 7 }, (_, i) => a.slice(i * 7, i * 7 + 7)); };
  start(() => {
    const ym = LTC.ui.ym, t = today(), all = C.events(store.data, ym, t), shown = all.filter((e) => !off[e.kind]), MAX = 4;
    const ev = (e) => (e.kind === 'memo' ? `<button type="button" class="ev cl-memo" data-memo="${e.id}">${esc(e.text)}</button>` : `<a class="ev cl-${e.kind}${e.tone ? ' cl-' + e.tone : ''}" href="${e.href}">${esc(e.text)}</a>`);
    const due = (m) => C.events(store.data, m, t).filter((e) => e.kind === 'due'), gap = (d) => Math.round((Date.parse(d) - Date.parse(t)) / 864e5), md = (d) => `${Number(d.slice(5, 7))}.${d.slice(8)} ${'일월화수목금토'[new Date(`${d}T00:00:00Z`).getUTCDay()]}`;
    const tag = (e) => { const g = gap(e.date); return e.tone === 'err' ? `<span class="tagu over">${-g}일 지남</span>` : g === 0 ? '<span class="tagu soon">오늘</span>' : g < 0 ? '<span class="tagu">지남</span>' : `<span class="tagu ${g <= 7 ? 'soon' : ''}">${g}일 남음</span>`; };
    const side = (title, l) => `<section><h2>${title}<b>${l.length}건</b></h2>${l.length ? `<ul>${l.map((e) => `<li><a href="${e.href}"><span>${md(e.date)}</span><b>${esc(e.text)}</b>${tag(e)}</a></li>`).join('')}</ul>` : '<p class="hint">기한이 있는 일이 없습니다.</p>'}</section>`;
    app.innerHTML = `${bar('달력', '<button type="button" class="btn" id="cl-new">메모 넣기</button><button type="button" class="btn main" id="cl-print">인쇄</button>')}
      <div class="bd-bar cl-kinds" role="group" aria-label="보일 것">${C.KINDS.map(([k, l]) => `<label class="check"><input type="checkbox" data-kind="${k}" data-key="kind-${k}"${off[k] ? '' : ' checked'}><i class="ck-${k}"></i>${l} ${all.filter((e) => e.kind === k).length}</label>`).join('')}${LTC.ui.help('<p>날짜 숫자를 누르면 메모를 넣습니다. 나머지는 프로그램에 적은 내용에서 저절로 모은 것이라, 누르면 그 화면으로 갑니다.</p><p>기한은 노랑, 지난 기한은 빨강으로 보입니다.</p>')}</div>
      <div class="cl-two"><div class="cal cl" role="grid" aria-label="${esc(LTC.ui.monthLabel(ym))} 달력"><div class="cal-h" role="row">${['월', '화', '수', '목', '금', '토', '일'].map((d, i) => `<span role="columnheader"${i === 6 ? ' class="sun"' : ''}>${d}</span>`).join('')}</div>
        ${weeks(ym).map((w) => `<div class="cal-w" role="row">${w.map((d, i) => { if (!d) return '<div class="cal-d off" role="gridcell"></div>'; const mine = shown.filter((e) => e.date === d);
          return `<div class="cal-d${d === t ? ' today' : ''}" role="gridcell"><button type="button" class="cal-n${i === 6 ? ' sun' : ''}" data-day="${d}" aria-label="${Number(d.slice(8))}일에 메모 넣기">${Number(d.slice(8))}${d === t ? '<i>오늘</i>' : ''}</button>${mine.slice(0, MAX).map(ev).join('')}${mine.length > MAX ? `<button type="button" class="link cl-more" data-more="${d}">+${mine.length - MAX}건 더</button>` : ''}</div>`; }).join('')}</div>`).join('')}</div>
      <aside class="cl-side no-print">${side(`${Number(ym.slice(5))}월 기한`, due(ym))}${side(`${Number(store.shiftMonth(ym, 1).slice(5))}월 기한`, due(store.shiftMonth(ym, 1)))}</aside></div>
      <dialog id="dlg" aria-labelledby="dlg-title"></dialog>`;
  });
  function memo(date, id) {
    const list = store.data.calendar = store.data.calendar || [], old = list.find((m) => m.id === id), dlg = document.getElementById('dlg');
    dlg.classList.remove('big');
    dlg.innerHTML = `<form method="dialog" class="win" novalidate><div class="body"><h2 id="dlg-title">메모 ${old ? '고치기' : '넣기'}</h2>
      <label class="f">날짜<input type="date" name="date" value="${esc(old ? old.date : date)}"></label><label class="f" style="margin-top:14px">내용<input type="text" name="text" value="${esc(old ? old.text : '')}" maxlength="60" placeholder="예: 공단 현지조사, 직원 회식"></label></div>
      <div class="foot">${old ? '<button type="button" class="btn danger" id="cl-del">지우기</button>' : ''}<button type="button" class="btn" id="cl-cancel">닫기</button><button type="submit" class="btn main">저장</button></div></form>`;
    const form = dlg.querySelector('form');
    form.addEventListener('click', async (e) => { if (e.target.id === 'cl-cancel') dlg.close(); if (e.target.id === 'cl-del') { if (!(await LTC.links.ask({ title: `${old.date} 메모를 지울까요?`, sections: LTC.links.any(store.data, old) }))) return; store.data.calendar = list.filter((m) => m.id !== old.id); store.save(); dlg.close(); render(); toast('메모를 지웠습니다.'); } });
    form.addEventListener('submit', (e) => { e.preventDefault(); const d = form.elements.date.value, text = form.elements.text.value.trim(); if (!d || !text) { toast('날짜와 내용을 넣어 주세요.'); return; }
      store.data.calendar = list.filter((m) => !old || m.id !== old.id).concat({ id: old ? old.id : store.id(), date: d, text }); store.save(); dlg.close(); render(); toast('저장했습니다.'); });
    dlg.showModal();
  }
  function more(date) {
    const dlg = document.getElementById('dlg'), mine = C.events(store.data, LTC.ui.ym, today()).filter((e) => e.date === date && !off[e.kind]);
    dlg.classList.remove('big');
    dlg.innerHTML = `<form method="dialog"><div class="body"><h2 id="dlg-title">${Number(date.slice(5, 7))}월 ${Number(date.slice(8))}일</h2><ul class="cl-evlist">${mine.map((e) => `<li>${e.href ? `<a href="${e.href}">${esc(e.text)}</a>` : esc(e.text)}</li>`).join('')}</ul></div><div class="foot"><button type="submit" class="btn main">닫기</button></div></form>`;
    dlg.showModal();
  }
  app.addEventListener('click', (e) => {
    const b = e.target.closest('[data-day],[data-memo],[data-more],#cl-print,#cl-new'); if (!b) return;
    if (b.id === 'cl-print') window.print(); else if (b.id === 'cl-new') memo(today().slice(0, 7) === LTC.ui.ym ? today() : `${LTC.ui.ym}-01`, ''); else if (b.dataset.day) memo(b.dataset.day, ''); else if (b.dataset.memo) memo('', b.dataset.memo); else if (b.dataset.more) more(b.dataset.more);
  });
  app.addEventListener('change', (e) => { const k = e.target.dataset.kind; if (k) { off[k] = !e.target.checked; render(); } });
})();
