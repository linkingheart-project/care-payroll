/* 표 화면에서 함께 쓰는 부품: 표 위 한 줄(찾기·목록상자·건수), 색 칸, 표, 세로로 긴 창 */
(() => {
  const LTC = window.LTC, { store } = LTC, { app, esc, render, select, link } = LTC.ui;
  const DAYS = ['일', '월', '화', '수', '목', '금', '토'], p2 = (n) => String(n).padStart(2, '0'), squash = (s) => String(s || '').replace(/\s/g, '');
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
  const dayText = (d) => (d ? `${Number(d.slice(5, 7))}.${d.slice(8)} (${DAYS[new Date(d + 'T00:00:00Z').getUTCDay()]})` : '');
  // 종결한 분과 퇴사한 직원은 뒤에 모으고, 그 안에서 이름 차례
  const goneAt = (p) => (((p.flow || {}).end || {}).date) || p.leave || '', isGone = (p) => { const d = goneAt(p); return d && d <= today() ? 1 : 0; };
  const byName = (a, b) => isGone(a) - isGone(b) || a.name.localeCompare(b.name, 'ko');
  const gradeOf = (c) => String((LTC.GRADES.find((g) => g.id === (c || {}).grade) || {}).label || '–').replace('등급', '');
  const GRADE = () => [['', '전체']].concat(LTC.GRADES.map((g) => [g.id, g.label]));
  const rateOf = (c) => `${(LTC.COPAY[(c || {}).copay] || LTC.COPAY.general).home}%`;
  const staffName = (id) => (store.data.staff.find((s) => s.id === id) || {}).name || '';
  /* 담당: 가장 최근에 업무수행일지나 방문상담을 쓴 직원 */
  const keeperMap = () => { const o = {}, at = {}; (store.data.clients || []).forEach((c) => { if (c.keeper) o[c.id] = c.keeper; }); (store.data.notes || []).forEach((r) => { if ((r.type === 'duty' || r.type === 'consult') && r.staffId && (!at[r.clientId] || r.date > at[r.clientId])) { at[r.clientId] = r.date; o[r.clientId] = r.staffId; } }); return o; };
  const cell = (st, text, sub) => `<span class="cb ${st}"><span>${esc(text)}</span>${sub ? `<small>${esc(sub)}</small>` : ''}</span>`;
  // 누르는 칸. data는 'pay=아이디' 꼴
  const click = (data, html, cls) => { const i = data.indexOf('='); return `<td class="bd-click${cls ? ' ' + cls : ''}" tabindex="0" role="button" data-${data.slice(0, i)}="${esc(data.slice(i + 1))}">${html}</td>`; };
  const nameLink = (id, name, tab) => `<a href="${link('clients')}?sel=${encodeURIComponent(id)}${tab ? `&tab=${tab}` : ''}">${esc(name || '지워진 수급자')}</a>`;
  const staffLink = (id, name, tab) => `<a href="${link('staff')}?sel=${encodeURIComponent(id)}${tab ? `&tab=${tab}` : ''}">${esc(name || '지워진 직원')}</a>`;
  function table(heads, rows, o) {
    const opt = o || {};
    return `<div class="scroll bd-wrap"><table class="bd v2 lk${opt.cls ? ' ' + opt.cls : ''}" data-sort-keep><thead><tr>${heads.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.join('') || `<tr class="bd-none"><td colspan="${heads.length}">${opt.none || '조건에 맞는 것이 없습니다.'}</td></tr>`}</tbody>${opt.foot && rows.length ? `<tfoot>${opt.foot}</tfoot>` : ''}</table></div>${opt.hint ? `<p class="hint bd-legend">${opt.hint}</p>` : ''}`;
  }
  function stats(list, cur) { return `<div class="bd-stat">${list.map(([k, n, l, hue]) => `<button type="button" data-stat="${k}" aria-pressed="${cur === k}"><b>${n}</b><span>${l}</span><i class="mdot d-${hue}"></i></button>`).join('')}</div>`; }
  /* 찾기와 목록상자. f의 값이 바뀌면 다시 그린다 */
  function filters(f) {
    let soon = 0; const later = (v) => { f.q = v; clearTimeout(soon); soon = setTimeout(render, 160); };
    app.addEventListener('input', (e) => { if (e.target.id === 'lk-q') { if (e.isComposing) { f.q = e.target.value; clearTimeout(soon); } else later(e.target.value); } });
    app.addEventListener('compositionend', (e) => { if (e.target.id === 'lk-q') later(e.target.value); });
    app.addEventListener('change', (e) => { const n = e.target.name || ''; if (n.startsWith('f-') && !e.target.closest('dialog')) { f[n.slice(2)] = e.target.value; render(); } });
    return {
      box: (name, label, list) => `<label class="fsel${f[name] ? ' on' : ''}"><span>${label}</span>${select(list, f[name], { name: `f-${name}` })}</label>`,
      find: (ph) => `<input type="search" class="find" id="lk-q" data-key="lk-q" placeholder="${ph}" aria-label="찾기" value="${esc(f.q)}">`,
      hit: (...w) => !f.q || LTC.ui.has(w.join(' '), f.q),
      line: (inner, n) => `<div class="bd-bar">${inner}<b class="bd-n">${n}</b></div>`,
    };
  }
  const SAVE = '<button type="submit" class="btn main">저장</button>';
  function win(title, body, foot, after) {
    const dlg = document.getElementById('dlg'); if (dlg.open) dlg.close(); dlg.classList.remove('big');
    dlg.innerHTML = `<form method="dialog" class="win lk-win" novalidate><div class="body"><h2 id="dlg-title">${esc(title)}</h2>${body}</div><div class="foot">${foot || ''}<button type="button" class="btn" data-close>닫기</button></div></form>`;
    const form = dlg.querySelector('form'); form.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) dlg.close(); }); form.addEventListener('submit', (e) => e.preventDefault());
    if (after) after(form, (n) => form.elements.namedItem(n), dlg); dlg.showModal(); return dlg;
  }
  const flow = (from, to) => `<div class="nt-flow"><div><b>앞에서 온 자료</b>${from}</div><div><b>이어지는 곳</b>${to}</div></div>`;
  const go = (page, text) => `<a href="${link(page)}">${text}</a>`;
  const radios = (name, list, cur, label) => `<div class="chips" role="radiogroup" aria-label="${label}">${list.map(([k, l]) => `<label class="check"><input type="radio" name="${name}" value="${esc(k)}"${k === cur ? ' checked' : ''}> ${esc(l)}</label>`).join('')}</div>`;
  /* 누르는 것: {pay: (값) => …} 는 data-pay를 누를 때 */
  function clicks(map, ids) {
    const sel = Object.keys(map).map((k) => `[data-${k}]`).concat(Object.keys(ids || {}).map((k) => `#${k}`)).join(',');
    app.addEventListener('click', (e) => { const b = e.target.closest(sel); if (!b || b.closest('dialog') || b.disabled) return; if (ids && ids[b.id]) { ids[b.id](b); return; } const k = Object.keys(map).find((x) => b.dataset[x] !== undefined); map[k](b.dataset[k], b); });
    app.addEventListener('keydown', (e) => { const td = e.target.matches && e.target.matches('td.bd-click') ? e.target : null; if (td && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); td.click(); } });
  }
  LTC.kit = { today, dayText, byName, gradeOf, GRADE, rateOf, staffName, keeperMap, cell, click, nameLink, staffLink, table, stats, filters, win, SAVE, flow, go, radios, clicks, DIALOG: '<dialog id="dlg" aria-labelledby="dlg-title"></dialog>' };
})();
