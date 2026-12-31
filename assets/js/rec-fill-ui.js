/* 기록지 없는 방문을 청구 시각으로 채우는 창. 모두 골라 두고, 뺄 것만 뺀 뒤 한 번에 채운다 */
(() => {
  const LTC = window.LTC, { store } = LTC, F = LTC.recFill, R = LTC.careRec, { esc, toast, monthLabel, link } = LTC.ui, S = LTC.schedule;
  const now = () => new Date().toLocaleDateString('sv'), DAYS = ['일', '월', '화', '수', '목', '금', '토'], day = (d) => `${Number(d.slice(5, 7))}.${d.slice(8)} (${DAYS[S.weekday(d)]})`, SHORT = ['신체', '인지자극', '함께하기', '인지관리', '정서', '가사'];
  const get = (ym, cid) => { const g = F.list(store.data, ym, now()); return cid ? Object.assign(g, { list: g.list.filter((o) => o.c.clientId === cid) }) : g; };
  /* 화면 위 단추: 채울 것이 있을 때만 */
  const btn = (ym, cid, small) => { const g = get(ym, cid); return g.list.length || (g.filled && !cid) ? `<button type="button" class="btn${small ? '' : ' main'}" data-recfill="${ym}|${cid || ''}">${g.list.length ? `청구 시각으로 기록지 채우기 ${g.list.length}` : '청구 시각으로 채운 기록'}</button>` : ''; };
  async function open(ym, cid, back) {
    const A = LTC.arch, before = store.shiftMonth(ym, -1); if (A) for (const y of [ym, before]) if (A.waiting('visits', y)) await A.get('visits', y);
    if (A && A.waiting('visits', ym)) { toast('이 달 방문을 불러오지 못했습니다. 로그인했는지 확인해 주세요.'); return; }
    const g = get(ym, cid), dlg = document.getElementById('dlg'), name = (l, id) => (l.find((x) => x.id === id) || {}).name || '', D = store.data, undo = ((D.months[ym] || {}).plans || []).filter((p) => F.canUndo(p) && (!cid || p.clientId === cid)).length;
    if (dlg.open) dlg.close(); dlg.classList.remove('big');
    const did = (o) => (o.only ? '<span class="tagu todo">시각만</span>' : o.c.service === 'bath' ? esc([o.v.place, ...o.v.way].join(', ')) : R.DID.map((k, i) => (o.v.did[k] ? `<span class="nw">${SHORT[i]} ${o.v.did[k]}</span>` : '')).filter(Boolean).join(' · '));
    dlg.innerHTML = `<form method="dialog" class="win rf-win" novalidate><div class="body"><h2 id="dlg-title">${cid ? `${esc(name(D.clients, cid))} ` : ''}${monthLabel(ym)} 기록지 채우기</h2>
      <p>기록지가 없는 방문에 <b>청구내역상세의 시작·끝 시각</b>을 넣습니다. 한 일과 시간 나눔은 지난 기록에서 가져오고, 정한 시간을 넘는 분은 모두 신체활동에 더합니다. 특이사항과 서명은 비어 있습니다.</p>
      <p class="hint">저장하기 전에 그날 실제로 한 일과 맞는지 보세요. 다른 방문은 체크를 빼고 기록지에서 직접 씁니다.</p>
      ${g.list.length ? `<div class="bd-bar"><input type="search" class="find" id="rf-q" placeholder="수급자, 요양보호사" aria-label="찾기"><label class="check"><input type="checkbox" id="rf-all" checked> 모두 고르기</label><b class="bd-n" id="rf-n"></b></div>
      <div class="scroll rf-list"><table class="flowlog rf-t" data-sort-keep><thead><tr><th scope="col"><span class="sr">고르기</span></th><th scope="col">날짜</th><th scope="col">수급자</th><th scope="col">급여</th><th scope="col">요양보호사</th><th scope="col">청구한 시각</th><th scope="col">채울 시간 (분)</th><th scope="col">가져온 기록</th></tr></thead><tbody>${g.list.map((o, i) => { const c = o.c, who = name(D.clients, c.clientId), by = [o.p ? o.p.staffId || c.staffId : c.staffId, o.p ? o.p.staffId2 : o.with].map((x) => name(D.staff, x)).filter(Boolean).join(', '); return `<tr data-w="${esc(`${who} ${by}`)}"><td><input type="checkbox" name="rf" value="${i}"${c.bad ? '' : ' checked'} aria-label="${esc(who)} ${day(c.date)} 채우기"></td><th scope="row" class="nw">${day(c.date)}</th><td class="nw">${esc(who)}</td><td class="nw">${esc((LTC.SERVICES[c.service] || {}).label || '')}${c.bad ? '<small class="neg">심사불능</small>' : ''}</td><td>${esc(by) || '직원 미정'}</td><td class="nw">${esc(c.start)} ~ ${esc(c.end)}<small>${o.n}분${o.p ? '' : ' · 일정 없던 방문'}</small></td><td>${did(o)}</td><td class="nw">${o.from ? day(o.from) : '지난 기록 없음'}</td></tr>`; }).join('')}</tbody></table></div>`
        : `<p class="rm-none">${g.has ? '채울 방문이 없습니다. 청구한 방문은 모두 기록지가 있습니다.' : `이 달은 청구한 시각이 아직 없습니다. <a href="${link('claims')}">청구자료 올리기</a>에서 이 달 청구내역상세를 올리면 채울 수 있습니다.`}</p>`}
      ${g.list.some((o) => o.only) ? '<p class="hint">‘시각만’은 가져올 지난 기록이 없는 방문입니다. 시작·끝 시각만 넣으니 한 일은 기록지에서 적어 주세요.</p>' : ''}${g.lost && !cid ? `<p class="hint">청구자료에도 없는 방문 ${g.lost}건은 채우지 않습니다.</p>` : ''}</div>
      <div class="foot">${undo ? `<button type="button" class="btn danger" id="rf-undo">채운 것 되돌리기 ${undo}</button>` : ''}${g.list.length ? '<button type="submit" class="btn main" id="rf-go"></button>' : ''}<button type="button" class="btn" data-close>닫기</button></div></form>`;
    const form = dlg.querySelector('form'), q = (s) => form.querySelector(s), boxes = () => Array.from(form.querySelectorAll('[name=rf]')), seen = (b) => !b.closest('tr').hidden; form.dataset.noread = '1';
    const tell = () => { if (!q('#rf-go')) return; const n = boxes().filter((b) => b.checked).length, l = boxes().filter(seen); q('#rf-go').textContent = `${n}건 채우고 저장`; q('#rf-go').disabled = !n; q('#rf-n').textContent = `${n} / ${boxes().length}건`; q('#rf-all').checked = l.length > 0 && l.every((b) => b.checked); };
    const done = (word) => { if (store.save() === false) return; dlg.close(); LTC.ui.renderNow(); toast(word); if (back) back(); };
    form.addEventListener('change', (e) => { if (e.target.id === 'rf-all') boxes().filter(seen).forEach((b) => { b.checked = e.target.checked; }); tell(); });
    form.addEventListener('input', (e) => { if (e.target.id !== 'rf-q') return; const w = e.target.value; form.querySelectorAll('tr[data-w]').forEach((r) => { r.hidden = !!w.trim() && !LTC.ui.has(r.dataset.w, w.replace(/\s/g, '')); }); tell(); });
    form.addEventListener('click', async (e) => { if (e.target.closest('[data-close]')) { dlg.close(); if (back) back(); return; }
      if (e.target.id === 'rf-undo') { if (!(await LTC.ui.ask(`청구 시각으로 채운 기록 ${undo}건을 채우기 전으로 되돌릴까요? 서명을 받았거나 고쳐 저장한 기록은 그대로 둡니다.`))) return; const all = D.months[ym].plans, only = cid ? all.filter((p) => p.af && p.clientId !== cid).map((p) => [p, p.af]) : []; only.forEach(([p]) => { delete p.af; }); const n = F.undo(D, ym); only.forEach(([p, a]) => { p.af = a; }); done(`${n}건을 되돌렸습니다.`); } });
    form.addEventListener('submit', (e) => { e.preventDefault(); const l = boxes().filter((b) => b.checked).map((b) => g.list[Number(b.value)]); if (!l.length) return; const n = F.apply(D, ym, l, store.id); done(`기록지 ${n}건을 채웠습니다. 특이사항과 서명은 비어 있습니다.`); });
    tell(); dlg.showModal();
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-recfill]'); if (!b || b.closest('dialog')) return; const [ym, cid] = b.dataset.recfill.split('|'); open(ym, cid); });
  LTC.recFillUI = { open, btn, get };
})();
