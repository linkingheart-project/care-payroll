/* 공지·자료실, 업무 인계, 비품, 목욕장비 소독, 직원 복지·포상, 발송 내역: 화면은 확인만 하고 칸을 누르면 창이 열려 쓰거나 고친다 */
(() => {
  const LTC = window.LTC, { store } = LTC, K = LTC.kit, D = LTC.desk, P = LTC.papers;
  const { app, bar, esc, start, render, toast, select, link } = LTC.ui, { cell, click } = K;
  const VIEW = (/[?&]v=(hand|goods|bath|gift|sent)\b/.exec(location.search) || [])[1] || 'board', $d = (d) => String(d || '').replace(/-/g, '.'), DASH = '<span class="mut">–</span>';
  const f = { q: '', kind: '', to: '', year: '', state: VIEW === 'goods' ? D.STATE[0] : '', todo: '' }, { box, find, hit, line } = K.filters(f);
  const all = (k) => { if (!Array.isArray(store.data[k])) store.data[k] = []; return store.data[k]; }, one = (k, id) => all(k).find((x) => x.id === id);
  const put = (k, r) => { store.data[k] = all(k).filter((x) => x.id !== r.id).concat(r); }, drop = (k, id) => { store.data[k] = all(k).filter((x) => x.id !== id); };
  const FS = () => (LTC.cloud && LTC.cloud.files) || { on: false }, cn = (id) => (store.data.clients.find((c) => c.id === id) || {}).name || '지워진 수급자', sn = K.staffName, orgName = () => store.data.org.name || '';
  const staffList = (keep) => store.data.staff.filter((s) => !s.leave || s.leave > K.today() || (keep || []).includes(s.id)).sort(K.byName), pickStaff = (cur, name, first) => select([['', first || '고르기']].concat(staffList([cur]).map((s) => [s.id, s.name])), cur || '', { name });
  const REQ = ' <b class="req">*</b>', F = (label, html, need, cls) => `<label class="f${cls ? ' ' + cls : ''}"><span>${label}${need ? REQ : ''}</span>${html}</label>`, date = (n, v) => `<input type="date" name="${n}" value="${esc(v || '')}">`, text = (n, v, ph) => `<input type="text" name="${n}" value="${esc(v || '')}" autocomplete="off"${ph ? ` placeholder="${ph}"` : ''}>`, area = (n, v, rows) => `<textarea name="${n}" rows="${rows}">${esc(v || '')}</textarea>`, num = (n, v) => `<input type="text" inputmode="numeric" name="${n}" value="${v ? LTC.fmt(v) : ''}" autocomplete="off">`;
  const need = (el, l) => { const bad = l.find(([n]) => !String(el(n).value || '').trim()); if (bad) { toast(bad[1]); el(bad[0]).focus(); } return !bad; };
  const DEL = (old) => (old ? '<button type="button" class="btn danger" data-del>지우기</button>' : ''), PRT = (old) => (old ? '<button type="button" class="btn" data-prt>인쇄</button>' : '');
  const year = () => f.year || K.today().slice(0, 4), years = (k) => Array.from(new Set([K.today().slice(0, 4)].concat(all(k).map((r) => r.date.slice(0, 4))))).sort().reverse().map((y) => [y, y]);

  /* 붙이는 파일: 서버의 비공개 보관함에 둔다 */
  const fileBox = (r) => F('붙일 파일', FS().on ? '<span><input type="file" name="files" multiple><small class="hint">여러 개를 고를 수 있고, 하나에 20MB까지입니다.</small></span>' : '<p class="hint">로그인하면 파일을 붙일 수 있습니다.</p>') + ((r.files || []).length ? `<div class="nt-files dk-files">${r.files.map((x, i) => `<span class="nt-f1"><button type="button" class="link" data-get="${i}">${esc(x.name)}</button><button type="button" class="link nt-rm" data-rm="${i}">빼기</button></span>`).join('')}</div>` : '');
  function fileAct(form, r, cut) { form.addEventListener('click', (e) => { const g = e.target.closest('[data-get]'), x = e.target.closest('[data-rm]'); if (g) LTC.docView.files([r.files[Number(g.dataset.get)]]); if (x) { cut.push(r.files[Number(x.dataset.rm)].path); x.parentElement.remove(); } }); }
  async function sendFiles(where, id, inp, had, cut) {
    const out = (had || []).filter((x) => !cut.includes(x.path)), bad = [], TYPE = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg' };
    for (const x of inp ? Array.from(inp.files) : []) { const ext = (/\.([A-Za-z0-9]{1,5})$/.exec(x.name) || ['', 'bin'])[1].toLowerCase(), path = `${where}/${id}/${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}.${ext}`; if (x.size > 20 * 1024 * 1024 || !(await FS().put(path, x, TYPE[ext])).ok) bad.push(x.name); else out.push({ path, name: x.name, size: x.size }); }
    return { out, bad };
  }
  const saved = (dlg, bad) => { store.save(); dlg.close(); render(); toast(bad && bad.length ? `저장했습니다. 올리지 못한 파일: ${bad.join(', ')}` : '저장했습니다.'); };
  async function remove(dlg, k, r, what) { dlg.close(); if (!(await LTC.links.ask({ title: `${what} 지울까요?`, sections: LTC.links.any(store.data, r) }))) return; drop(k, r.id); store.save(); (r.files || []).forEach((x) => FS().remove(x.path)); render(); toast('지웠습니다.'); }
  const busy = (form) => { const b = form.querySelector('[type=submit]'); if (b.disabled) return true; b.disabled = true; b.textContent = '저장하는 중'; return false; };

  /* ---------- 공지·자료실 ---------- */
  const toText = (p) => (p.to === 'pick' ? ((p.toIds || []).length > 2 ? `${sn(p.toIds[0])} 외 ${p.toIds.length - 1}명` : (p.toIds || []).map(sn).join(', ')) : (D.TO.find(([k]) => k === p.to) || D.TO[0])[1]);
  function boardView() {
    const l = D.board(store.data, K.today()), rows = l.filter((p) => (!f.kind || p.kind === f.kind) && (!f.to || p.to === f.to) && hit(p.title, p.text));
    return `${line(`${find('제목, 내용')}${box('kind', '종류', [['', '전체'], ['출시노트', '출시노트']].concat(D.KINDS.map((k) => [k, k])))}${box('to', '보는 사람', [['', '전체']].concat(D.TO))}`, `${rows.length}건`)}
      ${K.table(['올린 날', '종류', '제목', '보는 사람', '붙인 파일', '쓴 직원'], rows.map((p) => `<tr><td class="nw">${$d(p.date)}</td><td class="nw">${esc(p.kind)}</td>${click(`post=${p.id}`, `${D.pinned(p, K.today()) ? '<span class="pill">위에 고정</span> ' : ''}<b>${esc(p.title)}</b>`, 'l')}<td>${esc(toText(p))}</td><td>${(p.files || []).length ? `<button type="button" class="link" data-files="${p.id}">${p.files.length > 1 ? `${p.files.length}개 받기` : '받기'}</button>` : DASH}</td><td class="nw">${p.rel ? '마음이음' : esc(sn(p.by)) || DASH}</td></tr>`),
      { cls: 'od dk1', none: l.length ? '고른 조건에 맞는 글이 없습니다.' : '아직 올린 글이 없습니다. ‘공지 쓰기’로 공지나 자료를 올리세요.', hint: '제목을 누르면 내용이 열립니다. 인쇄하면 공지문과 직원 서명 목록이 나옵니다.' })}`;
  }
  /* 출시노트: 읽기만 한다 */
  const relRows = (r, fn) => LTC.releases.KINDS.map(([k, t]) => [t, LTC.releases.lines(r, k)]).filter(([, l]) => l.length).map(([t, l]) => fn(t, l));
  function openRelease(v) {
    const r = LTC.RELEASES.find((x) => x.v === v); if (!r) { toast('그 출시노트를 찾지 못했습니다.'); return; }
    const i = LTC.RELEASES.indexOf(r), side = (x, t) => (x ? `<button type="button" class="btn" data-rel="${x.v}">${t}</button>` : '');
    K.win(`v${r.v} ${r.title}`, `<p class="hint">${$d(r.date)} 출시</p>${relRows(r, (t, l) => `<h3>${t}</h3><ul class="dk-rel">${l.map((x) => `<li>${x.page && LTC.ui.canOpen(x.page) ? K.go(x.page, esc(x.where)) : `<b>${esc(x.where)}</b>`}<span>${esc(x.text)}</span></li>`).join('')}</ul>`).join('')}`, side(LTC.RELEASES[i + 1], '이전 판') + side(LTC.RELEASES[i - 1], '다음 판') + PRT(1), (form, el, dlg) => {
      form.addEventListener('click', (e) => { const b = e.target.closest('[data-rel]'); if (b) openRelease(b.dataset.rel); });
      form.querySelector('[data-prt]').addEventListener('click', () => { dlg.close(); LTC.print.open({ title: '출시노트 인쇄', start: { v }, fields: () => [['v', '판', LTC.RELEASES.map((x) => [x.v, `v${x.v} ${x.title}`])]], jobs: (o) => { const x = LTC.RELEASES.find((y) => y.v === o.v); return x ? [() => P.record({ title: '출시노트', left: `${$d(x.date)} 출시`, org: orgName(), rows: [['판', `v${x.v} ${x.title}`]].concat(relRows(x, (t, l) => [t, l.map((y) => `${y.where}: ${y.text}`).join('\n'), true])) })] : []; } }); });
    });
  }
  /* 이전·다음: 같은 묶음의 앞뒤 기록 */
  const stepTo = (form, key, old, open, ok) => { if (!old || !LTC.steps) return; const l = all(key).filter((x) => !ok || ok(x)).sort((a, b) => String(b.date).localeCompare(String(a.date))); form.steps = LTC.steps(l, l.findIndex((x) => x.id === old.id), (x) => String(x.date || '').replace(/-/g, '.'), (x) => open(x.id)); };
  function openPost(id) {
    if (/^rel:/.test(id || '')) { openRelease(id.slice(4)); return; }
    const old = one('posts', id), r = old || { date: K.today(), kind: f.kind || D.KINDS[0], to: 'all', toIds: [], files: [] }, cut = [];
    K.win(old ? r.title : '공지 쓰기', `<div class="grid2">${F('올린 날', date('date', r.date), 1)}${F('쓴 직원', pickStaff(r.by, 'by'))}</div><h3>종류</h3>${K.radios('kind', D.KINDS.map((k) => [k, k]), r.kind, '종류')}<h3>보는 사람</h3>${K.radios('to', D.TO, r.to, '보는 사람')}
      <div class="nt-people" id="dk-who"${r.to === 'pick' ? '' : ' hidden'}>${staffList(r.toIds).map((s) => `<label class="check"><input type="checkbox" name="who" value="${s.id}"${(r.toIds || []).includes(s.id) ? ' checked' : ''}> ${esc(s.name)}</label>`).join('')}</div>
      ${F('제목', text('title', r.title), 1, 'dk-t')}${F('내용', area('text', r.text, 10), 0, 'dk-t')}<div class="dk-t">${fileBox(r)}</div>
      <div class="grid2 dk-t"><label class="check"><input type="checkbox" name="pin"${r.pin ? ' checked' : ''}> 목록 맨 위에 고정</label>${F('고정 끝나는 날', date('pinTo', r.pinTo))}</div>
      ${K.flow('<span class="hint">처음 쓰는 곳입니다</span>', `${K.go('meetings', '회의록')}${K.go('board?g=s-edu', '교육')}`)}`, DEL(old) + PRT(old) + K.SAVE, (form, el, dlg) => {
      stepTo(form, 'posts', old, openPost, (x) => !/^rel:/.test(x.id)); fileAct(form, r, cut); form.addEventListener('change', (e) => { if (e.target.name === 'to') form.querySelector('#dk-who').hidden = e.target.value !== 'pick'; if (e.target.name === 'pinTo' && e.target.value) el('pin').checked = true; });
      form.addEventListener('submit', async () => {
        if (!need(el, [['date', '올린 날을 넣어 주세요.'], ['title', '제목을 넣어 주세요.']])) return; const toIds = Array.from(form.querySelectorAll('[name=who]:checked')).map((x) => x.value);
        if (el('to').value === 'pick' && !toIds.length) { toast('볼 직원을 골라 주세요.'); return; } if (busy(form)) return;
        const n = { id: r.id || store.id(), date: el('date').value, by: el('by').value, kind: el('kind').value, to: el('to').value, toIds: el('to').value === 'pick' ? toIds : [], title: el('title').value.trim(), text: el('text').value.trim(), pin: el('pin').checked, pinTo: el('pin').checked ? el('pinTo').value : '' }, x = await sendFiles('posts', n.id, el('files'), r.files, cut);
        n.files = x.out; put('posts', n); cut.forEach((p) => FS().remove(p)); saved(dlg, x.bad);
      });
      if (old) { form.querySelector('[data-del]').addEventListener('click', () => remove(dlg, 'posts', old, `‘${old.title}’ 글을`)); form.querySelector('[data-prt]').addEventListener('click', () => { dlg.close(); printPost(old.id); }); }
    });
  }
  const printPost = (id) => LTC.print.open({ title: '공지 인쇄', start: { id, kind: 'both' }, fields: () => [['id', '글', D.posts(store.data, K.today()).map((p) => [p.id, `${$d(p.date)} ${p.title}`])], ['kind', '종이', [['both', '공지문과 서명 목록'], ['text', '공지문'], ['sign', '서명 목록']]]],
    jobs: (v) => { const p = one('posts', v.id); if (!p) return []; const names = (p.to === 'pick' ? store.data.staff.filter((s) => p.toIds.includes(s.id)) : staffList()).slice().sort(K.byName).map((s) => s.name);
      return [v.kind !== 'sign' && (() => P.record({ title: p.kind === '공지' ? '공지' : p.title, left: `올린 날: ${$d(p.date)}`, org: orgName(), rows: [['제목', p.title], ['보는 사람', toText(p)], ['쓴 직원', sn(p.by)], ['내용', p.text, true]].concat((p.files || []).length ? [['붙인 파일', p.files.map((x) => x.name).join(', ')]] : []) })), v.kind !== 'text' && p.to !== 'guard' && (() => P.sign({ title: '공지 확인 서명 목록', left: `${p.title} (${$d(p.date)})`, org: orgName(), names }))]; } });

  /* ---------- 업무 인계 ---------- */
  function handView() {
    const l = all('hands'), rows = l.filter((r) => r.date.slice(0, 4) === year() && hit(sn(r.from), sn(r.to), r.text, (r.clients || []).map(cn).join(' ')) && (!f.todo || (f.todo === 'yes') === !r.ok)).sort((a, b) => b.date.localeCompare(a.date));
    return `${line(`${find('직원, 수급자, 남은 일')}${box('year', '연도', years('hands'))}${box('todo', '확인', [['', '전체'], ['yes', '확인 전'], ['no', '확인함']])}`, `${rows.length}건`)}
      ${K.table(['인계일', '까닭', '넘기는 사람', '받는 사람', '맡은 수급자', '남은 일', '받는 사람 확인'], rows.map((r) => `<tr>${click(`hand=${r.id}`, cell('done', $d(r.date)))}<td class="nw">${esc(r.why || '') || DASH}</td><td class="nw">${esc(sn(r.from))}</td><td class="nw">${esc(sn(r.to))}</td><td>${(r.clients || []).length ? `${r.clients.length}명` : DASH}</td><td class="l dk-cut" title="${esc(r.text)}">${esc(r.text)}</td>${click(`hand=${r.id}`, r.ok ? cell('done', `${$d(r.ok).slice(5)} 확인함`) : cell('soon', '확인 전'))}</tr>`),
      { cls: 'od dk2', none: l.length ? '고른 조건에 맞는 인계가 없습니다.' : '아직 쓴 인계가 없습니다. ‘인계 쓰기’를 누르세요.', hint: '넘기는 사람을 고르면 맡은 수급자와 남은 할 일을 저절로 불러옵니다. 수급자 한 분의 담당 요양보호사가 바뀐 기록은 수급자의 ‘직원변경·사례관리’에 씁니다.' })}`;
  }
  function openHand(id) {
    const old = one('hands', id), r = old || { date: K.today(), clients: [], why: '' }, keep = K.keeperMap(), opts = { today: K.today(), ym: K.today().slice(0, 7), copay: LTC.board.copayer(store.data) }; let text0 = r.text || '';
    const listOf = (from, on) => { const l = D.clientsOf(store.data, from, K.today(), keep), ids = l.map((c) => c.id), rest = store.data.clients.filter((c) => on.includes(c.id) && !ids.includes(c.id)); return l.concat(rest); };
    const boxes = (from, on) => { const l = listOf(from, on); return !from ? '<p class="hint">넘기는 사람을 고르면 나옵니다.</p>' : l.length ? `<div class="nt-people dk-pick">${l.map((c) => `<label class="check"><input type="checkbox" name="cl" value="${c.id}"${on.includes(c.id) ? ' checked' : ''}> ${esc(c.name)}</label>`).join('')}</div>` : '<p class="hint">맡은 수급자가 없습니다.</p>'; };
    K.win(old ? '업무 인계 고치기' : '업무 인계 쓰기', `<div class="grid2">${F('인계일', date('date', r.date), 1)}${F('까닭', select([['', '고르기']].concat(D.WHY.map((x) => [x, x])), r.why || '', { name: 'why' }))}${F('넘기는 사람', pickStaff(r.from, 'from'), 1)}${F('받는 사람', pickStaff(r.to, 'to'), 1)}</div>
      <h3>맡은 수급자 <button type="button" class="btn small" id="dk-all">모두 고르기</button></h3><div id="dk-cl">${boxes(r.from, r.clients || [])}</div>
      <h3>남은 일${REQ} <button type="button" class="btn small" id="dk-left">할 일 다시 불러오기</button></h3><textarea name="text" rows="8" aria-label="남은 일">${esc(r.text || '')}</textarea>
      ${F('함께 넘긴 것', area('things', r.things, 2).replace('<textarea', '<textarea placeholder="예: 서류철 3권, 사무실 열쇠"'), 0, 'dk-t')}<div class="grid2 dk-t">${F('받은 확인일', date('ok', r.ok))}</div>
      ${K.flow(`${K.go('board?g=c-home', '수급자 할 일')}${K.go('schedule?v=staff', '요양보호사별 일정')}`, `${K.go('board?g=c-case', '직원변경·사례관리')}${K.go('board?g=s-out', '퇴사 관리')}`)}`, DEL(old) + PRT(old) + K.SAVE, (form, el, dlg) => {
      stepTo(form, 'hands', old, openHand);
      const on = () => Array.from(form.querySelectorAll('[name=cl]:checked')).map((x) => x.value), fill = () => { text0 = D.leftText(store.data, on(), opts).join('\n'); el('text').value = text0; };
      form.addEventListener('change', (e) => { if (e.target.name === 'from') { const ids = listOf(e.target.value, []).map((c) => c.id); form.querySelector('#dk-cl').innerHTML = boxes(e.target.value, ids); } if ((e.target.name === 'from' || e.target.name === 'cl') && el('text').value === text0) fill(); }); // 직접 고친 글은 그대로 둔다
      form.querySelector('#dk-all').addEventListener('click', () => { const l = Array.from(form.querySelectorAll('[name=cl]')), t = l.some((x) => !x.checked); l.forEach((x) => { x.checked = t; }); if (el('text').value === text0) fill(); });
      form.querySelector('#dk-left').addEventListener('click', () => { const mine = el('text').value === text0 ? '' : el('text').value.trim(); fill(); if (mine) el('text').value = `${mine}\n${text0}`; });
      form.addEventListener('submit', () => {
        if (!need(el, [['date', '인계일을 넣어 주세요.'], ['from', '넘기는 사람을 골라 주세요.'], ['to', '받는 사람을 골라 주세요.'], ['text', '남은 일을 적어 주세요. 없으면 ‘없음’이라고 적습니다.']])) return;
        if (el('from').value === el('to').value) { toast('넘기는 사람과 받는 사람이 같습니다.'); el('to').focus(); return; }
        put('hands', { id: r.id || store.id(), date: el('date').value, why: el('why').value, from: el('from').value, to: el('to').value, clients: on(), text: el('text').value.trim(), things: el('things').value.trim(), ok: el('ok').value }); f.year = el('date').value.slice(0, 4); saved(dlg);
      });
      if (old) { form.querySelector('[data-del]').addEventListener('click', () => remove(dlg, 'hands', old, `${$d(old.date)} ${sn(old.from)}의 업무 인계를`)); form.querySelector('[data-prt]').addEventListener('click', () => { dlg.close(); printHand(old.id); }); }
    });
  }
  const printHand = (id) => LTC.print.open({ title: '업무 인계서 인쇄', start: { id }, fields: () => [['id', '인계', all('hands').slice().sort((a, b) => b.date.localeCompare(a.date)).map((r) => [r.id, `${$d(r.date)} ${sn(r.from)} → ${sn(r.to)}`])]], jobs: (v) => { const r = one('hands', v.id); return r ? [() => P.record({ title: '업무 인계서', left: `인계일: ${$d(r.date)}`, org: orgName(), rows: [['까닭', r.why], ['넘기는 사람', sn(r.from)], ['받는 사람', sn(r.to)], [`맡은 수급자 (${r.clients.length}명)`, r.clients.map(cn).join(', ')], ['남은 일', r.text, true], ['함께 넘긴 것', r.things], ['확인한 날', $d(r.ok)]], sign: [['넘기는 사람', sn(r.from)], ['받는 사람', sn(r.to)]] })] : []; } });

  /* ---------- 비품 ---------- */
  const goodsRows = () => all('goods').filter((g) => (!f.state || g.state === f.state) && (!f.kind || g.kind === f.kind) && hit(g.name, g.place, g.model)).sort((a, b) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name, 'ko'));
  function goodsView() {
    const l = all('goods'), t = K.today(), rows = goodsRows(), won = (n) => (n ? `${LTC.fmt(n)}원` : DASH);
    return `${line(`${find('이름, 있는 곳, 모델')}${box('state', '상태', [['', '전체']].concat(D.STATE.map((x) => [x, x])))}${box('kind', '종류', [['', '전체']].concat(D.GKIND.map((x) => [x, x])))}`, `${rows.length}개`)}
      ${K.table(['산 날', '종류', '이름', '모델·규격', '수량', '금액', '있는 곳', '소비기한', '상태'], rows.map((g) => { const s = D.goodsState(g, t); return `<tr><td class="nw">${$d(g.date)}</td><td class="nw">${esc(g.kind || '') || DASH}</td>${click(`good=${g.id}`, `<b>${esc(g.name)}</b>`, 'l')}<td>${esc(g.model || '') || DASH}</td><td>${LTC.fmt(g.n || 1)}</td><td class="r">${won(g.price * (g.n || 1))}</td><td>${esc(g.place || '') || DASH}</td><td class="nw">${$d(g.exp) || DASH}</td>${click(`good=${g.id}`, cell(s.st, s.t, s.s))}</tr>`; }),
      { cls: 'od dk3', none: l.length ? '고른 조건에 맞는 비품이 없습니다.' : '아직 넣은 비품이 없습니다. ‘비품 넣기’를 누르세요.', hint: '목욕비누, 샴푸, 로션 같은 목욕용품은 소비기한을 넣으면 30일 전부터 알려 줍니다. 방문목욕 평가에서 기한이 지난 용품은 인정하지 않습니다.' })}`;
  }
  function openGood(id) {
    const old = one('goods', id), r = old || { date: K.today(), kind: f.kind, how: D.HOW[0], n: 1, state: D.STATE[0], files: [] }, cut = [], toNum = (v) => Number(String(v).replace(/[^\d]/g, '')) || 0;
    K.win(old ? `${r.name} 고치기` : '비품 넣기', `<div class="grid2">${F('이름', text('name', r.name), 1)}${F('종류', select([['', '고르기']].concat(D.GKIND.map((x) => [x, x])), r.kind || '', { name: 'kind' }))}${F('산 날', date('date', r.date), 1)}${F('마련한 방법', select(D.HOW.map((x) => [x, x]), r.how || D.HOW[0], { name: 'how' }))}${F('모델·규격', text('model', r.model))}${F('있는 곳', text('place', r.place, '예: 사무실, 목욕 창고'))}${F('수량', num('n', r.n || 1), 1)}${F('하나에 얼마 (원)', num('price', r.price))}${F('내용연수 (년)', num('life', r.life))}${F('소비기한', date('exp', r.exp))}</div>
      <h3>상태</h3>${K.radios('state', D.STATE.map((x) => [x, x]), r.state, '상태')}<div class="grid2 dk-t" id="dk-off"${r.state === D.STATE[1] ? '' : ' hidden'}>${F('버린 날', date('off', r.off))}</div>${F('메모', area('memo', r.memo, 2), 0, 'dk-t')}<div class="dk-t">${fileBox(r)}</div>
      ${K.flow(K.go('expenses', '운영비'), `${K.go('desk?v=bath', '목욕장비 소독')}${K.go('eval', '지표별 현황')}`)}`, DEL(old) + K.SAVE, (form, el, dlg) => {
      fileAct(form, r, cut); form.addEventListener('change', (e) => { if (e.target.name === 'state') { const off = e.target.value === D.STATE[1]; form.querySelector('#dk-off').hidden = !off; if (off && !el('off').value) el('off').value = K.today(); } });
      form.addEventListener('submit', async () => { if (!need(el, [['name', '이름을 넣어 주세요.'], ['date', '산 날을 넣어 주세요.'], ['n', '수량을 넣어 주세요.']]) || busy(form)) return;
        const st = el('state').value, n = { id: r.id || store.id(), date: el('date').value, name: el('name').value.trim(), kind: el('kind').value, how: el('how').value, model: el('model').value.trim(), place: el('place').value.trim(), n: toNum(el('n').value) || 1, price: toNum(el('price').value), life: toNum(el('life').value), exp: el('exp').value, state: st, off: st === D.STATE[1] ? el('off').value : '', memo: el('memo').value.trim() }, x = await sendFiles('goods', n.id, el('files'), r.files, cut);
        n.files = x.out; put('goods', n); cut.forEach((p) => FS().remove(p)); saved(dlg, x.bad); });
      if (old) form.querySelector('[data-del]').addEventListener('click', () => remove(dlg, 'goods', old, `비품 ‘${old.name}’을`));
    });
  }

  /* ---------- 목욕장비 소독 ---------- */
  const uniq = (l) => Array.from(new Set(l)), some = (l) => (l.length > 3 ? `${l.slice(0, 3).join(', ')} 외 ${l.length - 3}명` : l.join(', '));
  function bathView() {
    const ym = LTC.ui.ym, all0 = D.bathDays(store.data, ym, K.today()), rows = all0.filter((d) => (!f.todo || (f.todo === 'yes') === (d.done < d.need)) && hit(d.list.map((x) => cn(x.clientId)).join(' '), d.list.flatMap((x) => x.staffIds.map(sn)).join(' '))), claimed = D.bathClaimed(store.data, ym), sum = (k) => all0.reduce((a, d) => a + d[k], 0);
    return `${line(`${find('수급자, 요양보호사')}${box('todo', '할 일', [['', '전체'], ['yes', '있음'], ['no', '없음']])}${LTC.ui.modeBox('bathday')}`, `목욕 ${sum('need')}번 중 ${sum('done')}번 씀`)}
      ${claimed ? `<div class="notice">${Number(ym.slice(5))}월은 청구한 방문목욕이 ${claimed}번인데 목욕한 날짜가 없습니다. <a href="${link('nhis')}">공단 자료 올리기</a>에서 그달의 급여제공 자료를 올리면 날짜가 저절로 나옵니다.</div>` : ''}
      ${LTC.ui.mode('bathday') === 'cal' ? LTC.ui.cal(ym, (d) => { const x = rows.find((r) => r.date === d); return x ? { in: LTC.ui.chip(x.done === x.need ? (x.fix ? 'soon' : 'done') : d < K.today() ? 'soon' : 'todo', x.done === x.need ? (x.fix ? '고칠 것 있음' : `소독 ${x.need}번 모두 씀`) : `소독 쓰기 ${x.need - x.done}번`, `data-clean="${d}"`) + x.list.map((y) => `<span class="cv-n0">${esc(cn(y.clientId))}</span>`).join('') } : {}; }) : K.table(['목욕한 날', '수급자', '요양보호사', '소독 기록', '빠진 것'], rows.map((d) => { const ids = uniq(d.list.flatMap((x) => x.staffIds)).map(sn).filter(Boolean), names = d.list.map((x) => cn(x.clientId)); return `<tr><th scope="row" class="nw">${K.dayText(d.date)}</th><td class="l" title="${esc(names.join(', '))}">${esc(some(names))}</td><td class="l" title="${esc(ids.join(', '))}">${esc(some(ids)) || DASH}</td>${click(`clean=${d.date}`, d.done === d.need ? cell(d.fix ? 'soon' : 'done', d.fix ? '고칠 것 있음' : `${d.need}번 모두 씀`) : cell(d.date < K.today() ? 'soon' : 'todo', '쓰기', d.done ? `${d.need}번 중 ${d.done}번 씀` : `${d.need}번`))}<td class="l">${esc(d.lack.join(', ')) || DASH}</td></tr>`; }),
      { cls: 'od dk4', none: all0.length ? '고른 조건에 맞는 날이 없습니다.' : claimed ? '목욕한 날짜가 아직 없습니다.' : `${Number(ym.slice(5))}월에 방문목욕이 없습니다.`, hint: '목욕할 때마다 욕조를 소독하고 일시, 수급자, 소독제품명, 욕조 구분, 소독한 사람을 적습니다. 살균표백제도 됩니다. 날짜는 방문목욕 일정에서 저절로 들어옵니다.' })}`;
  }
  function openClean(d0) {
    const isNew = !/^\d{4}-/.test(d0 || ''), day = isNew ? K.today() : d0, dayOf = (d) => D.bathDays(store.data, d.slice(0, 7), d > K.today() ? d : K.today()).find((x) => x.date === d) || { date: d, list: [] }; let list = dayOf(day).list.slice();
    const row = (x, i) => { const r = x.rec || D.cleanDraft(store.data, x, day);
      return `<tr data-i="${i}"><td><input type="checkbox" name="on" aria-label="이 줄 쓰기" checked></td><td class="nw">${x.pick ? select([['', '수급자 고르기']].concat(store.data.clients.slice().sort(K.byName).map((c) => [c.id, c.name])), x.clientId || '', { name: 'cid' }) : `<b>${esc(cn(x.clientId))}</b>`}</td><td><input type="time" name="time" aria-label="시각" value="${esc((x.rec ? x.rec.time : x.time) || '')}"></td><td>${select([['', '고르기']].concat(D.TUB.map((t) => [t, t])), r.tub || '', { name: 'tub', 'aria-label': '욕조 구분' })}</td><td><input type="text" name="product" list="dk-prod" aria-label="소독제품명" value="${esc(r.product || '')}"></td><td>${pickStaff(r.by, 'by')}</td><td>${select([['', '이상 없음'], ['1', '고쳐야 함']], r.fix ? '1' : '', { name: 'fix', 'aria-label': '이상 여부' })}</td><td><input type="text" name="memo" aria-label="비고" value="${esc(r.memo || '')}"></td></tr>`; };
    const prods = uniq(all('cleans').map((r) => r.product).filter(Boolean));
    const body = () => (list.length ? list.map(row).join('') : `<tr class="bd-none"><td colspan="8">이날은 방문목욕 일정이 없습니다. ‘줄 더하기’로 직접 넣으세요.</td></tr>`);
    const has = list.some((x) => x.rec), dlg0 = K.win(isNew ? '소독 기록 쓰기' : `${K.dayText(day)} 목욕장비 소독`, `<datalist id="dk-prod">${prods.map((p) => `<option value="${esc(p)}">`).join('')}</datalist>
      <div class="dk-all">${isNew ? F('목욕한 날', `<input type="date" name="day" max="${K.today()}" value="${day}">`, 1) : ''}${F('소독제품명', '<input type="text" name="same" list="dk-prod" autocomplete="off">')}<button type="button" class="btn" id="dk-same">빈칸에 넣기</button></div>
      <div class="scroll"><table class="dk-clean"><thead><tr><th scope="col">쓰기</th><th scope="col">수급자</th><th scope="col">시각</th><th scope="col">욕조 구분${REQ}</th><th scope="col">소독제품명${REQ}</th><th scope="col">소독한 사람${REQ}</th><th scope="col">이상 여부</th><th scope="col">비고</th></tr></thead><tbody></tbody></table></div>
      <p class="hint">실제로 소독한 것만 저장하세요. 아직 안 한 줄은 앞의 표시를 끄면 됩니다. 욕조를 쓰지 않았으면 ‘욕조 안 씀’을 고르고 비고에 입욕이 어려운 까닭을 적습니다. <button type="button" class="btn small" id="dk-add">줄 더하기</button></p>
      ${K.flow(K.go('schedule', '일정 짜기'), `${K.go('desk?v=goods', '비품')}${K.go('eval', '지표별 현황')}`)}`, `${has ? '<button type="button" class="btn danger" data-del>이날 기록 지우기</button>' : ''}${K.SAVE}`, (form, el, dlg) => {
      if (!isNew && LTC.steps) { const l = [...new Set(all('cleans').map((x) => x.date).filter(Boolean))].sort().reverse(); form.steps = LTC.steps(l, l.indexOf(day), (x) => x.replace(/-/g, '.'), (x) => openClean(x)); }
      const tb = form.querySelector('tbody'), draw = () => { tb.innerHTML = body(); }; let cur = day; draw();
      const read = () => Array.from(tb.querySelectorAll('tr[data-i]')).map((tr) => { const v = (n) => tr.querySelector(`[name=${n}]`), x = list[Number(tr.dataset.i)]; return { x, tr, v, r: { clientId: x.pick ? v('cid').value : x.clientId, time: v('time').value, tub: v('tub').value, product: v('product').value.trim(), by: v('by').value, fix: !!v('fix').value, memo: v('memo').value.trim() }, on: v('on').checked }; });
      form.addEventListener('change', (e) => { if (e.target.name === 'day' && e.target.value) { cur = e.target.value; list = dayOf(cur).list.slice(); draw(); } });
      form.querySelector('#dk-same').addEventListener('click', () => { const v = el('same').value.trim(); if (!v) { el('same').focus(); toast('소독제품명을 적어 주세요.'); return; } read().forEach((o) => { if (o.on && !o.r.product && o.r.tub !== D.NOTUB) o.v('product').value = v; }); });
      form.querySelector('#dk-add').addEventListener('click', () => { const x = { pick: true, clientId: '', staffIds: [], time: '', code: '', rec: null }; list.push(x); if (list.length === 1) tb.innerHTML = ''; tb.insertAdjacentHTML('beforeend', row(x, list.length - 1)); });
      form.addEventListener('submit', () => {
        const l = read(), on = l.filter((o) => o.on); if (!l.length || (!on.length && !l.some((o) => o.x.rec))) { toast('쓸 줄이 없습니다.'); return; }
        const bad = on.map((o) => [o, o.r.clientId ? D.lackOf(o.r) : '수급자']).find(([, t]) => t); if (bad) { const [o, t] = bad; toast(`${o.r.clientId ? cn(o.r.clientId) + ': ' : ''}빈칸을 채워 주세요 (${t}).`); const n = !o.r.clientId ? 'cid' : !o.r.tub ? 'tub' : o.r.tub === D.NOTUB ? 'memo' : !o.r.product ? 'product' : 'by'; o.v(n).focus(); return; }
        l.forEach((o) => { if (o.x.rec && !o.on) drop('cleans', o.x.rec.id); }); on.forEach((o) => put('cleans', Object.assign({ id: o.x.rec ? o.x.rec.id : store.id(), date: cur }, o.r))); saved(dlg);
      });
      if (has) form.querySelector('[data-del]').addEventListener('click', async () => { dlg.close(); if (!(await LTC.links.ask({ title: `${K.dayText(day)} 소독 기록을 모두 지울까요?`, sections: LTC.links.list('이날의 소독 기록', LTC.links.GONE, list.filter((x) => x.rec).map((x) => ({ d: x.rec.date, t: LTC.kit.staffName(x.rec.by) || '' }))).concat(LTC.links.any(store.data, list.map((x) => x.rec))) }))) return; list.forEach((x) => { if (x.rec) drop('cleans', x.rec.id); }); store.save(); render(); toast('지웠습니다.'); });
    }); dlg0.classList.add('big');
  }
  const printBath = () => { const ms = uniq([LTC.ui.ym].concat(all('cleans').map((r) => r.date.slice(0, 7)))).sort().reverse();
    LTC.print.open({ title: '목욕장비 소독일지 인쇄', start: { ym: LTC.ui.ym }, fields: () => [['ym', '달', ms.map((m) => [m, P.ymText(m)])]], none: () => '이 달에 쓴 소독 기록이 없습니다. 다른 달을 고르거나 먼저 기록을 써 주세요.',
      jobs: (v) => { const l = all('cleans').filter((r) => r.date.slice(0, 7) === v.ym && D.okRec(r)).sort((a, b) => a.date.localeCompare(b.date) || String(a.time).localeCompare(String(b.time))); return l.length ? [() => P.list({ title: '목욕장비 소독일지', left: P.ymText(v.ym), org: orgName(), land: true, heads: ['연번', '일자', '시간', '수급자', '욕조 구분', '소독제품명', '소독한 사람', '이상 여부', '비고', '서명'], rows: l.map((r, i) => [i + 1, $d(r.date), r.time, cn(r.clientId), r.tub, r.product, sn(r.by), r.fix ? '고쳐야 함' : '이상 없음', { t: r.memo || '', l: 1 }, '']) })] : []; } }); };

  /* ---------- 직원 복지·포상 제공대장 ---------- */
  const total = (r) => (r.price || 0) * (r.ids || []).length, w1 = (n) => (n ? `${LTC.fmt(n)}원` : DASH);
  function giftView() {
    const l = all('welfares'), t = K.today(), Q = D.giftYear(store.data, year(), t), rows = l.filter((r) => r.date.slice(0, 4) === year() && (!f.kind || r.kind === f.kind) && hit(r.kind, r.item, r.ids.map(sn).join(' '))).sort((a, b) => b.date.localeCompare(a.date));
    const lackCell = (r) => { const x = D.giftLack(store.data, r); return !x.ok ? cell('none', '인정 안 됨', x.l[0]) : x.l.length ? cell('soon', '모자람', x.l.join(', ')) : cell('done', '다 갖춤'); };
    return `${line(`${find('직원, 내용')}${box('year', '연도', years('welfares'))}${box('kind', '종류', [['', '전체']].concat(D.WKIND.concat(D.WNOT).map((x) => [x, x])))}`, `${rows.length}건, ${LTC.fmt(rows.reduce((a, r) => a + total(r), 0))}원`)}
      <div class="scroll"><table class="nt-g edu-g dk-q"><thead><tr>${Q.map((q) => `<th scope="col">${q.name}<small>${Number(q.from.slice(5, 7))}~${Number(q.to.slice(5, 7))}월</small></th>`).join('')}</tr></thead><tbody><tr>${Q.map((q) => `<td>${!q.due ? '<span class="nt-cell na">–</span>' : q.ok ? `<button type="button" class="nt-cell ${q.full ? 'ok' : 'no soon'}" data-gift="${(q.list.find((r) => { const x = D.giftLack(store.data, r); return x.ok && (q.full ? !x.l.length : true); }) || {}).id}"><b>${q.list.length}건</b><small>${q.full ? '다 갖춤' : esc(q.lack.join(', ') + ' 없음')}</small></button>` : `<button type="button" class="nt-cell no ${LTC.board.urgent(q.to, t)}" data-gift="+${q.to < t ? q.to : t}">쓰기</button>`}</td>`).join('')}</tr></tbody></table></div>
      ${K.table(['제공한 날', '종류', '내용', '받은 직원', '한 사람에 얼마', '합계', '관련자료', '평가 준비'], rows.map((r) => `<tr>${click(`gift=${r.id}`, cell('done', $d(r.date)))}<td class="nw">${esc(r.kind)}</td><td class="l">${esc(r.item || '') || DASH}</td><td class="l" title="${esc(r.ids.map(sn).join(', '))}">${esc(some(r.ids.map(sn)))}</td><td class="r">${w1(r.price)}</td><td class="r">${w1(total(r))}</td><td>${(r.files || []).length ? `<button type="button" class="link" data-gfile="${r.id}">${r.files.length > 1 ? `${r.files.length}개 받기` : '받기'}</button>` : esc(r.proof || '') || DASH}</td>${click(`gift=${r.id}`, lackCell(r))}</tr>`),
      { cls: 'od dk5', none: l.length ? '고른 조건에 맞는 기록이 없습니다.' : '아직 쓴 것이 없습니다. ‘복지·포상 쓰기’를 누르세요.', hint: '분기마다 한 번 이상 제공해야 하고, 산 날이 아니라 제공한 날로 분기를 정합니다. 평가에서는 제공대장(제공일자, 포상품, 수령인 서명)과 영수증·이체내역을 봅니다. 회식, 상장만 준 것, 후원품, 대표자가 받은 것은 인정하지 않습니다.' })}`;
  }
  function openGift(id) {
    const old = one('welfares', id), r = old || { date: /^\+/.test(id || '') ? id.slice(1) : K.today(), kind: '', ids: null, files: [] }, cut = [], toNum = (v) => Number(String(v).replace(/[^\d]/g, '')) || 0;
    const at = (d, on) => store.data.staff.filter((s) => (on || []).includes(s.id) || ((!s.join || s.join <= d) && (!s.leave || s.leave >= d))).sort(K.byName), who = (d, on) => at(d, on).map((s) => `<label class="check"><input type="checkbox" name="who" value="${s.id}"${(on ? on.includes(s.id) : !D.isOwner(s)) ? ' checked' : ''}> ${esc(s.name)}${D.isOwner(s) ? ' <small class="mut">대표</small>' : ''}</label>`).join('') || '<p class="hint">그날 일하던 직원이 없습니다.</p>';
    K.win(old ? '복지·포상 고치기' : '복지·포상 쓰기', `<div class="grid2">${F('제공한 날', date('date', r.date), 1)}${F('종류', `<select name="kind"><option value="">고르기</option>${D.WKIND.map((x) => `<option${x === r.kind ? ' selected' : ''}>${x}</option>`).join('')}<optgroup label="평가에서 인정하지 않는 것">${D.WNOT.map((x) => `<option${x === r.kind ? ' selected' : ''}>${x}</option>`).join('')}</optgroup></select>`, 1)}${F('내용', text('item', r.item, '예: 설 선물세트, 문화상품권'), 1)}${F('한 사람에 얼마 (원)', num('price', r.price))}${F('산 날', date('buy', r.buy))}${F('나눠 준 직원', pickStaff(r.by, 'by'))}</div>
      <h3>받은 직원${REQ} <span id="dk-n" class="mut"></span> <button type="button" class="btn small" id="dk-all">모두 고르기</button></h3><div class="nt-people dk-pick" id="dk-who">${who(r.date, r.ids)}</div>
      <div class="dk-t"><label class="check"><input type="checkbox" name="signed"${r.signed ? ' checked' : ''}> 받은 직원의 서명을 받았습니다</label><small class="hint">저장한 뒤 ‘인쇄’로 서명 칸이 있는 제공대장을 뽑을 수 있습니다.</small></div>
      <div class="dk-t">${fileBox(r).replace('붙일 파일', '영수증·이체내역')}</div>${F('관련자료를 둔 곳 (파일이 없을 때)', text('proof', r.proof, '예: 사무실 2번 서류철'), 0, 'dk-t')}${F('비고', area('memo', r.memo, 2), 0, 'dk-t')}
      ${K.flow(`${K.go('office?v=docs', '운영규정')}${K.go('expenses', '운영비')}`, `${K.go('staff', '직원 정보의 받은 복지')}${K.go('eval', '지표별 현황')}`)}`, DEL(old) + PRT(old) + K.SAVE, (form, el, dlg) => {
      stepTo(form, 'welfares', old, openGift);
      const boxes = () => Array.from(form.querySelectorAll('[name=who]')), on = () => boxes().filter((x) => x.checked).map((x) => x.value), count = () => { const n = on().length, p = toNum(el('price').value); form.querySelector('#dk-n').textContent = `${n}명${p && n ? `, 모두 ${LTC.fmt(p * n)}원` : ''}`; }; let touched = !!old; count(); fileAct(form, r, cut);
      form.addEventListener('input', count);
      form.addEventListener('change', (e) => { if (e.target.name === 'who') touched = true; if (e.target.name === 'date' && e.target.value) form.querySelector('#dk-who').innerHTML = who(e.target.value, touched ? on() : null); count(); });
      form.querySelector('#dk-all').addEventListener('click', () => { const l = boxes(), mine = l.filter((x) => !D.isOwner(store.data.staff.find((s) => s.id === x.value))), v = mine.some((x) => !x.checked); (v ? mine : l).forEach((x) => { x.checked = v; }); touched = true; count(); });
      form.addEventListener('submit', async () => {
        if (!need(el, [['date', '제공한 날을 넣어 주세요.'], ['kind', '종류를 골라 주세요.'], ['item', '무엇을 주었는지 적어 주세요.']])) return; if (!on().length) { toast('받은 직원을 골라 주세요.'); return; } if (busy(form)) return;
        const n = { id: r.id || store.id(), date: el('date').value, kind: el('kind').value, item: el('item').value.trim(), price: toNum(el('price').value), buy: el('buy').value, by: el('by').value, ids: on(), signed: el('signed').checked, proof: el('proof').value.trim(), memo: el('memo').value.trim() }, x = await sendFiles('welfares', n.id, el('files'), r.files, cut);
        n.files = x.out; put('welfares', n); cut.forEach((p) => FS().remove(p)); f.year = n.date.slice(0, 4); saved(dlg, x.bad);
      });
      if (old) { form.querySelector('[data-del]').addEventListener('click', () => remove(dlg, 'welfares', old, `${$d(old.date)} ‘${old.item}’ 기록을`)); form.querySelector('[data-prt]').addEventListener('click', () => { dlg.close(); printGift(old.id); }); }
    });
  }
  const printGift = (id) => LTC.print.open({ title: '복지(포상) 제공대장 인쇄', start: { y: id ? one('welfares', id).date.slice(0, 4) : year(), r: id || '' }, fields: (v) => [['y', '연도', years('welfares')], ['r', '기록', [['', '그해 모두']].concat(all('welfares').filter((x) => x.date.slice(0, 4) === v.y).sort((a, b) => a.date.localeCompare(b.date)).map((x) => [x.id, `${$d(x.date)} ${x.item}`]))]], none: () => '그해에 쓴 것이 없습니다. 다른 연도를 고르세요.',
    jobs: (v) => { const l = all('welfares').filter((x) => x.date.slice(0, 4) === v.y && (!v.r || x.id === v.r)).sort((a, b) => a.date.localeCompare(b.date)), rows = l.flatMap((x) => x.ids.map((s) => [$d(x.date), x.kind, { t: x.item, l: 1 }, { t: x.price ? LTC.fmt(x.price) : '', r: 1 }, sn(s), '', { t: (x.files || []).map((y) => y.name).join(', ') || x.proof || '', l: 1 }, { t: x.memo || '', l: 1 }])); return rows.length ? [() => P.list({ title: '복지(포상) 제공대장', left: `${v.y}년, 받은 사람 연 ${rows.length}명`, org: orgName(), land: true, heads: ['연번', '제공일자', '종류', '포상품·내용', '금액(원)', '수령인', '서명', '관련자료', '비고'], rows: rows.map((x, i) => [i + 1].concat(x)) })] : []; } });

  /* ---------- 발송 내역: 보낸 화면에 남은 기록을 모아 보여 준다 ---------- */
  function sentView() {
    const l = D.sentList(store.data), Y = Array.from(new Set([K.today().slice(0, 4)].concat(l.map((r) => r.day.slice(0, 4))))).sort().reverse(), base = l.filter((r) => r.day.slice(0, 4) === year() && (!f.kind || r.kind === f.kind) && hit(r.name, r.kind, r.why)), rows = base.filter((r) => !f.state || r.s === f.state), term = (r) => (r.term.length > 4 ? `${r.term.slice(0, 4)}년 ${Number(r.term.slice(5))}월` : `${r.term}년`);
    return `${line(box('year', '보낸 해', Y.map((y) => [y, `${y}년`])) + box('kind', '종류', [['', '전체'], ['임금명세서', '임금명세서'], ['근로계약서', '근로계약서']]) + box('state', '결과', [['', '전체']].concat(D.RESULT.map(([k, t]) => [k, `${t} ${base.filter((r) => r.s === k).length}`]))) + find('이름, 실패한 까닭'), `${rows.length}건`)}
      ${K.table(['보낸 때', '종류', '해당 달·해', '받는 분', '결과', '전달 방법', '실패·확인할 까닭'], rows.map((r) => { const q = D.RESULT.find((x) => x[0] === r.s); return `<tr><td class="nw">${$d(r.day)} ${r.time}</td><td class="nw">${r.kind}</td>${click(`sent=${r.kind === '임금명세서' ? 'slip' : 'labor'}|${r.term}|${r.id}`, term(r))}<td>${K.staffLink(r.id, r.name)}</td><td>${cell(q[2], q[1])}</td><td>${r.via || DASH}</td><td class="l">${esc(r.why) || DASH}</td></tr>`; }), { none: l.length ? '조건에 맞는 기록이 없습니다.' : '아직 보낸 기록이 없습니다. 임금명세서나 근로계약서를 보내면 여기에 모입니다.', hint: '같은 달 임금명세서나 같은 해 근로계약서를 다시 보내면 마지막에 보낸 것만 남습니다. 해당 달·해를 누르면 보낸 화면으로 갑니다. 결과는 그 화면을 열 때 새로 확인합니다.' })}`;
  }
  const openSent = (v) => { const [k, term, id] = String(v || '').split('|'); if (k === 'slip') { store.setMonth(term); LTC.ui.goTo(`${link('payslip')}?id=${encodeURIComponent(id)}`); } else if (k === 'labor') LTC.ui.goTo(link('labor')); };

  const PB = '<button type="button" class="btn" id="dk-print">인쇄</button>', NEW = (t) => `<button type="button" class="btn main" id="dk-new">${t}</button>`;
  const V = { board: ['공지·자료실', boardView, PB + NEW('공지 쓰기'), openPost, () => (all('posts').length ? printPost(D.posts(store.data, K.today())[0].id) : toast('인쇄할 글이 없습니다.'))], hand: ['업무 인계', handView, PB + NEW('인계 쓰기'), openHand, () => (all('hands').length ? printHand(all('hands').slice().sort((a, b) => b.date.localeCompare(a.date))[0].id) : toast('인쇄할 인계가 없습니다.'))], goods: ['비품', goodsView, '<button type="button" class="btn" id="dk-lab">라벨지</button>' + PB + NEW('비품 넣기'), openGood, () => LTC.print.table({ title: '비품 관리대장', left: `${$d(K.today())} 기준` })], bath: ['목욕장비 소독', bathView, PB + NEW('소독 기록 쓰기'), openClean, printBath], gift: ['복지·포상', giftView, PB + NEW('복지·포상 쓰기'), openGift, () => (all('welfares').length ? printGift('') : toast('인쇄할 기록이 없습니다.'))], sent: ['발송 내역', sentView, PB, () => {}, () => LTC.print.table({ title: '알림톡·문자 발송 내역', left: `${year()}년` })] }[VIEW];
  start(() => { if (!f.year && (VIEW === 'hand' || VIEW === 'gift' || VIEW === 'sent')) f.year = K.today().slice(0, 4); app.innerHTML = `${bar(V[0], V[2])}${V[1]()}${K.DIALOG}`; const id = (/[?&]open=([^&]+)/.exec(location.search) || [])[1]; if (id && !start.opened) { start.opened = true; setTimeout(() => V[3](decodeURIComponent(id)), 0); } });
  K.clicks({ sent: openSent, post: openPost, hand: openHand, good: openGood, clean: openClean, gift: openGift, gfile: (id) => LTC.docView.files(one('welfares', id).files || [], '복지·포상 증빙'), files: (id) => (one('posts', id).files || []).forEach((x, i) => setTimeout(() => LTC.notesUI.download(x), i * 400)) }, { 'dk-lab': () => LTC.labels.open({ title: '비품 라벨지', heads: ['이름', '종류', '모델·규격', '있는 곳', '산 날'], none: '화면에 나온 비품이 없습니다. 찾는 말이나 상태를 바꿔 주세요.', items: goodsRows().map((g) => ({ id: g.id, on: true, cells: [g.name, g.kind || '', g.model || '', g.place || '', $d(g.date)], lines: LTC.labels.goods(g, orgName()) })) }), 'dk-new': () => V[3](''), 'dk-print': () => V[4]() });
})();
