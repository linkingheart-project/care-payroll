/* 본인부담금: 청구·입금 현황 · 입금 맞추기 · 미납 관리 · 본인부담금 계산. 화면은 확인만 하고, 누르면 창에서 쓴다 */
(() => {
  const LTC = window.LTC, { store } = LTC, C = LTC.copay, L = LTC.billing, K = LTC.kit;
  const { app, bar, esc, won, start, render, select, toast, empty, link, monthLabel } = LTC.ui, { cell, click } = K;
  const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const Q = new URLSearchParams(location.search), VIEW = ['match', 'unpaid', 'calc', 'proof'].includes(Q.get('v')) ? Q.get('v') : 'home';
  const f = { q: '', state: '', rate: '', who: '', todo: '', how: '', rec: '', year: '', dep: '', back: '', from: '', to: '' }, F = K.filters(f), { box, find, hit, line } = F;
  const boxOf = (ym) => { const m = store.monthOf(ym); if (!m.copay || typeof m.copay !== 'object') m.copay = {}; const b = m.copay; b.pays = b.pays || []; b.pending = b.pending || []; b.receipts = b.receipts || {}; return b; };
  const thisMonth = () => K.today().slice(0, 7), late = (ym) => ym < thisMonth(), mm = (ym) => `${Number(ym.slice(5))}월분`;
  const rowsOf = (ym) => L.monthRows(store.data, ym, ym === LTC.ui.ym ? LTC.ui.month() : null);
  const RATE = [['', '전체'], ['general', '15%'], ['cut40', '9%'], ['cut60', '6%'], ['none', '0%']], kindOf = (c) => (LTC.COPAY[c.copay] ? c.copay : 'general');
  const people = (keep, rows) => [['', '전체']].concat(Array.from(new Set(rows.map((r) => keep[r.id]).filter(Boolean))).map((id) => [id, K.staffName(id)]).sort((a, b) => a[1].localeCompare(b[1], 'ko')));
  const none = `이달에 청구할 급여가 없습니다. <a href="${link('claims')}">청구자료</a>를 올리거나 <a href="${link('services')}">서비스 실적</a>을 넣으세요.`;
  const grp = (r) => (r.self <= 0 && r.paid <= 0 ? 'zero' : r.left <= 0 ? 'paid' : 'left');
  /* 입금 칸 */
  const payCell = (r) => (r.back < 0 && !r.pays.length && r.left <= 0 ? cell('done', '넘긴 돈으로 냄', won(r.paid)) : r.self <= 0 && r.paid <= 0 ? cell('none', '낼 돈 없음') : r.due <= 0 && r.paid <= 0 ? cell('done', '급여에서 공제', won(r.fromPay)) : r.state === 'paid' ? cell('done', r.pays.length ? K.dayText(r.pays[r.pays.length - 1].date) : '받음', !r.pays.length ? '' : r.back > 0 ? `${won(r.back)} ${L.backText(r.backs.find((b) => b.amount > 0) || r.backs[0])}` : r.ded > r.fromPay ? '급여 공제와 겹침' : L.howOf(r.pays[r.pays.length - 1])) : r.state === 'over' ? cell('todo', '더 받음', won(r.paid - r.due)) : cell(late(r.ym) ? 'over' : 'todo', r.state === 'part' ? '일부 받음' : late(r.ym) ? '미납' : '입금 전', `${won(r.left)} 남음`));

  /* ---- 청구·입금 현황 ---- */
  function homeView(ym) {
    const all = rowsOf(ym), keep = K.keeperMap(), n = (k) => all.filter((r) => grp(r) === k).length; if (!all.length) return empty(none);
    const rows = all.filter((r) => hit(r.client.name) && (!f.state || (f.state === 'due' ? r.self > 0 : grp(r) === f.state)) && (!f.rate || kindOf(r.client) === f.rate) && (!f.who || keep[r.id] === f.who) && (!f.rec || (f.rec === 'no') === (r.paid > 0 && !C.receiptOk(r.receipt)))), s = (k) => won(LTC.sum(rows, (r) => r[k]));
    return `${K.stats([['due', all.filter((r) => r.self > 0).length, '낼 돈 있음', 'consult'], ['paid', n('paid'), '받음', 'record'], ['left', n('left'), late(ym) ? '미납' : '입금 전', 'case'], ['zero', n('zero'), '낼 돈 없음', 'schedule']], f.state)}
      ${line(`${find('수급자')}${box('state', '입금', [['', '전체'], ['due', '낼 돈 있음'], ['paid', '받음'], ['left', late(ym) ? '미납' : '입금 전'], ['zero', '낼 돈 없음']])}${box('rate', '본인부담률', RATE)}${box('rec', '현금영수증', [['', '전체'], ['no', '번호 없음']])}${box('who', '담당', people(keep, all))}`, `${rows.length}명`)}
      ${K.table(['수급자', '등급', '본인부담률', '급여비용', '본인부담금', '입금', '현금영수증 번호', '명세서', '담당'], rows.map((r) => `<tr><th scope="row">${K.nameLink(r.id, r.client.name, 'pay')}</th><td>${esc(K.gradeOf(r.client))}</td><td>${K.rateOf(r.client)}</td><td class="r">${won(r.total)}</td><td class="r"><b>${won(r.self)}</b><small>${r.fixed ? '공단 확정' : '계산한 금액'}${r.fromPay && r.due > 0 ? `, ${won(r.fromPay)} 급여에서 공제` : ''}</small></td>${r.self > 0 || r.paid > 0 ? click(`pay=${r.id}`, payCell(r)) : `<td>${payCell(r)}</td>`}${r.paid > 0 ? click(`pay=${r.id}`, r.receipt ? cell(C.receiptOk(r.receipt) ? 'done' : 'over', r.receipt, C.receiptOk(r.receipt) ? '' : '9자리가 아님') : cell('todo', '번호 넣기')) : '<td>–</td>'}${click(`bill=${r.id}`, cell('plain', '열기'))}<td>${esc(K.staffName(keep[r.id]) || '–')}</td></tr>`),
      { foot: `<tr><th scope="row" colspan="3">합계 ${rows.length}명</th><td class="r">${s('total')}</td><td class="r">${s('self')}</td><td colspan="4">받은 돈 ${s('paid')}, 남은 돈 ${s('left')}</td></tr>`, hint: `공단 청구확정내역을 올리면 확정 금액으로 바뀝니다. 현금영수증은 홈택스나 발행 서비스에서 발행한 뒤 승인번호를 넣어 두세요.` })}`;
  }

  /* ---- 입금 맞추기: 달을 나누지 않고 올린 입금 전체를 본다 ----
     아직 맞추지 못한 입금은 data.deposits에, 맞춘 입금은 급여 월의 pays에 있다 */
  const deposits = () => store.data.deposits || [];
  function adopt() {   // 예전에 달 안에 넣어 둔 입금을 한 목록으로 모은다
    const d = store.data; d.deposits = d.deposits || [];
    Object.values(d.months).forEach((m) => { if (m.copay && (m.copay.pending || []).length) { d.deposits.push(...m.copay.pending); m.copay.pending = []; } });
    return d.deposits;
  }
  const waiting = () => deposits().concat(Object.values(store.data.months).flatMap((m) => (m.copay || {}).pending || []));
  const paidAll = () => Object.keys(store.data.months).flatMap((ym) => ((store.data.months[ym].copay || {}).pays || []).map((p) => ({ p, ym })));
  /* 한 번에 그리는 줄 수. 제목을 눌러 정렬하면 모든 줄을 그린 다음 정렬한다 */
  const cap = { n: 100, all: false, cut: (l) => (cap.all ? l : l.slice(0, cap.n)), more: (l) => (cap.all || l.length <= cap.n ? '' : `<p class="pf-more"><button type="button" class="btn" id="cp-more">${LTC.fmt(l.length - cap.n)}건 더 보기</button></p>`) };
  app.addEventListener('click', (e) => { if (e.target.id === 'cp-more') { cap.n += 200; LTC.ui.renderNow(); } });
  app.addEventListener('click', (e) => { const b = e.target.closest('.cp-dep button.sort'); if (!b || cap.all || !document.getElementById('cp-more')) return; e.stopPropagation(); const k = b.dataset.key; cap.all = true; LTC.ui.renderNow(); const n = app.querySelector(`[data-key="${CSS.escape(k)}"]`); if (n) n.click(); }, true);
  app.addEventListener('change', (e) => { if (/^(f-|per-)/.test(e.target.name || '')) { cap.n = 100; cap.all = false; } }, true);
  /* 체크 하나에 화면 전체를 다시 그리지 않는다. 새로 만든 글과 앞서 그린 글을 줄마다 견주어 달라진 칸만 바꾼다. id: 방금 누른 줄 */
  let drawn = null; const bodyOf = () => ({ match: matchView, proof: () => `<div class="pf">${proof.view()}</div>`, unpaid: unpaidView })[VIEW]();
  // 그린 글을 줄(표식 → 글)과 나머지로 가른다. 달라진 줄만 읽어 바꾸면 되므로 줄이 많아도 빠르다
  const partOf = (h) => { const rows = new Map(), rest = h.replace(/<tr data-row="([^"]*)">[\s\S]*?<\/tr>/g, (m, k) => { rows.set(k, m); return ''; }), t = document.createElement('template'); t.innerHTML = rest; return { rows, box: t.content }; };
  const rowEl = (h) => { const t = document.createElement('template'); t.innerHTML = `<table><tbody>${h}</tbody></table>`; return document.importNode(t.content.querySelector('tr'), true); };
  function soft(id) {
    const tb = app.querySelector('table.cp-dep tbody'), whole = () => { LTC.ui.renderNow(); return false; }; if (!drawn || !tb) return whole();
    const old = typeof drawn === 'string' ? partOf(drawn) : drawn, now = partOf(bodyOf()), next = Array.from(now.rows.keys()), live = new Map(Array.from(tb.querySelectorAll('tr[data-row]')).map((r) => [esc(r.dataset.row), r])), hot = esc(id);
    const known = next.map((k) => live.has(k)), end = known.lastIndexOf(true), all = (x, s) => Array.from(x.querySelectorAll(s)), pairs = ['.bd-stat b', '.bd-bar .fsel > span', '.bd-bar .fsel option', '.bd-bar .bd-n'].map((s) => [all(app, s), all(now.box, s)]);
    if (end < 0 || (known.indexOf(false) !== -1 && known.indexOf(false) < end) || pairs.some(([a, b]) => a.length !== b.length) || all(now.box, '.notice, .pf-more').length !== all(old.box, '.notice, .pf-more').length) return whole();
    pairs.forEach(([a, b]) => a.forEach((x, i) => { if (x.textContent !== b[i].textContent) x.textContent = b[i].textContent; })); const more = [app, now.box].map((x) => x.querySelector('#cp-more')); if (more[0] && more[1]) more[0].textContent = more[1].textContent;
    const gone = Array.from(live).filter(([k]) => !now.rows.has(k)).map(([, r]) => r), added = []; gone.forEach((r) => r.remove());
    now.rows.forEach((h, k) => {
      const at = live.get(k), was0 = old.rows.get(k); if (!at) { const r = rowEl(h); added.push(r); tb.appendChild(r); return; } if (k !== hot && was0 === h) return;
      const r = rowEl(h), o = was0 ? rowEl(was0) : null; Array.from(r.cells).forEach((c, j) => { if ((k === hot && c.querySelector('input,select')) || !o || !o.cells[j] || o.cells[j].outerHTML !== c.outerHTML) at.cells[j].replaceWith(c.cloneNode(true)); });
    });
    const t = tb.closest('table'), top = (x) => x.querySelector('#pf-all, #cp-all'); if (t.firstRows) t.firstRows = t.firstRows.filter((r) => !gone.includes(r)).concat(added); if (top(now.box) && top(app)) top(app).checked = top(now.box).hasAttribute('checked');
    drawn = now; if (VIEW === 'match' || VIEW === 'unpaid') { saveBtn(); keep(); } return true;
  }
  const softly = (id, sel) => { soft(id); const el = app.querySelector(sel); if (el && document.activeElement !== el) el.focus({ preventScroll: true }); };
  const checked = new Set(); let shown = [], ready = [];
  /* 달마다의 청구액 셈은 한 번만 한다. 입금만 바뀌면 다시 셈하지 않는다 */
  const comp = {};
  const rowsC = (ym) => { if (comp.data !== store.data) { comp.data = store.data; comp.m = {}; } const ps = ((store.data.months[ym] || {}).copay || {}).pays || [], k = ym < '2027-01' ? ym : `${ym}|${ps.length}|${ps.map((p) => p.clientId).join()}`; return L.monthRows(store.data, ym, comp.m[k] || (comp.m[k] = LTC.computeMonth(store.data, ym))); };
  const mk = (id, ym) => `${id}|${ym}`, nmOf = (m) => `${m.slice(2, 4)}년 ${Number(m.slice(5))}월`, prevYm = (d) => C.payMonth(d), namesOf = (c) => [c.name, c.guardian].concat((c.contacts || []).map((x) => x.name)).filter((x, i) => i === 0 || x);
  /* 체크한 달. draft: 입금 번호 → 손으로 바꾼 체크 [{id, ym}]. 저장을 누르기 전에는 자료에 넣지 않는다 */
  const draft = new Map();
  /* 이름이 같거나 후보가 여럿일 때 고른 수급자. 입금 번호 → 수급자. 저장을 눌러야 들어간다 */
  const whos = new Map(), whoBox = (id, ids, cur, T, split) => `<select data-wh="${esc(id)}" class="who-sel${cur || split ? '' : ' blank'}" aria-label="입금한 분의 수급자">${[['', split ? '나누어 넣음' : '수급자-보호자 고르기']].concat(ids.map((x) => [x, T.label[x] || '지워진 수급자'])).map(([v, l]) => `<option value="${esc(v)}"${v === (cur || '') ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  // 고를 분이 둘 이상인가: 후보, 이미 나누어 넣은 분, 이름이 같은 분
  const candOf = (x, T) => (x.out || !x.cid ? [] : Array.from(new Set([x.cid].concat(x.also0 || x.also, x.picks.map((p) => p.id), T.same(x.cid), T.any(x.name))))), curOf = (x) => { const l = Array.from(new Set(x.picks.map((p) => p.id))); return l.length === 1 ? l[0] : l.length > 1 ? '' : whos.get(x.id) || (x.also.length ? '' : x.cid); };
  function setWho(id, cid) {
    const x = depBook().items.find((y) => y.id === id); if (!x) return; draft.delete(id); if (!cid) { whos.delete(id); return; }
    if (!x.saved) { if (cid === x.d.clientId && !(x.d.also || []).length) whos.delete(id); else whos.set(id, cid); return; }
    if (x.parts.every((q) => q.p.clientId === cid)) { whos.delete(id); return; } whos.set(id, cid);   // 저장한 입금: 같은 달에 이분의 받을 돈이 있으면 그 달로 옮긴다
    draft.set(id, []); const B = depBook(); draft.set(id, Array.from(new Set(x.parts.map((q) => q.ym))).filter((ym) => B.free(mk(cid, ym)) > 0).map((ym) => ({ id: cid, ym })));
  }
  app.addEventListener('change', (e) => { const k = e.target.dataset.wh; if (!k) return; const v = e.target.value, sel = `[data-wh="${CSS.escape(k)}"]`; if (VIEW === 'proof') proof.pick(k, v); else setWho(k, v); softly(rowId(e.target), sel); });
  const keep = () => { if (draft.size || whos.size || ready.some((x) => x.saved)) document.body.dataset.unsaved = '1'; else delete document.body.dataset.unsaved; };
  window.addEventListener('beforeunload', (e) => { if (draft.size || whos.size) { e.preventDefault(); e.returnValue = ''; } });
  /* 입금마다 {id, date, name, memo, amount, how, cid, out, saved, parts, picks, base}. picks [{id, ym, amount}]: 지금 체크한 달, 저장한 것·손으로 바꾼 것·미리 체크해 둔 것의 차례 */
  function depBook() {
    const months = L.monthsWith(store.data), left = new Map(), own = {}, ded = new Set(); months.forEach((ym) => rowsC(ym).forEach((r) => { if (r.due > 0 || r.paid > 0 || r.can > 0) { if (r.ded > 0 && r.left <= 0) ded.add(mk(r.id, ym)); left.set(mk(r.id, ym), r.left > 0 ? r.left : r.can > 0 ? r.can : r.due - r.paid); (own[r.id] = own[r.id] || []).push(ym); } }));
    const items = waiting().map((d) => ({ id: d.id, d, date: d.date, name: d.name, memo: d.memo, amount: d.amount, how: d.how || '계좌이체', cid: whos.get(d.id) || d.clientId || '', also: whos.has(d.id) ? [] : d.also || [], also0: d.also || [], out: d.out, saved: false, parts: [], picks: [] })), by = {};
    paidAll().forEach(({ p, ym }) => { const id = p.dep || p.id, x = by[id] || (by[id] = { id, p0: p, date: p.date, name: p.name, memo: p.memo, amount: 0, how: L.howOf(p), cid: whos.get(id) || p.clientId, also: [], also0: Array.from(new Set(whos.has(id) ? [p.clientId] : [])), saved: true, parts: [], picks: [] }); x.amount += p.amount; x.parts.push({ ym, p }); x.picks.push({ id: p.clientId, ym, amount: p.amount }); });
    last = items; was.clear(); nons.clear(); Object.keys(store.data.months).forEach((ym) => ((store.data.months[ym].copay || {}).backs || []).forEach((b) => { if (b.how === '비급여' && b.pay) nons.set(b.pay, (nons.get(b.pay) || []).concat({ ym, b })); }));
    Object.values(by).forEach((x) => was.set(x.id, { t: Array.from(new Set(x.parts.map((q) => q.p.gap).filter(Boolean))).join(', '), n: nons.has(x.id) }));
    items.push(...Object.values(by)); const free = (k) => Math.max(0, left.get(k) || 0), use = (l, s) => l.forEach((x) => left.set(mk(x.id, x.ym), (left.get(mk(x.id, x.ym)) || 0) + s * x.amount));
    items.forEach((x) => { if (x.saved && draft.has(x.id)) { use(x.picks, 1); (nons.get(x.id) || []).forEach(({ ym, b }) => use([{ id: b.clientId, ym, amount: b.amount }], -1)); } });
    items.filter((x) => draft.has(x.id)).sort((a, b) => String(a.date).localeCompare(String(b.date))).forEach((x) => { const l = draft.get(x.id); x.picks = share(x.amount, l.map((p) => Object.assign({ left: free(mk(p.id, p.ym)) }, p))); use(x.picks, -1); });
    const auto = items.filter((x) => !x.saved && !x.out && !draft.has(x.id) && x.cid && !x.d.hold), bills = []; left.forEach((n, k) => { const [id, ym] = k.split('|'); bills.push({ id, ym, left: Math.max(0, n) }); });
    if (auto.length) { const at = {}; auto.forEach((x) => { at[x.id] = x; }); C.matchAll(auto.map((x) => (whos.has(x.id) ? Object.assign({}, x.d, { clientId: x.cid, also: [] }) : x.d)), [], bills).forEach((r) => { const x = at[r.dep.id]; x.picks = r.parts; use(x.picks, -1); }); }
    const same = (x) => x.picks.length === x.parts.length && x.picks.every((p) => x.parts.some((q) => q.ym === p.ym && q.p.clientId === p.id));
    items.forEach((x) => { x.base = x.out ? 'out' : x.saved ? 'done' : !x.cid ? 'open' : months.includes(prevYm(x)) || own[x.cid] && own[x.cid].some((m) => m <= String(x.date).slice(0, 7) && !ded.has(mk(x.cid, m)) && free(mk(x.cid, m)) > 0) || x.picks.length ? 'month' : 'old'; x.dirty = x.out ? false : x.saved ? draft.has(x.id) && !same(x) : x.picks.length > 0 || (draft.has(x.id) && !x.d.hold) || whos.has(x.id); });
    return { items, months, own, free, ded, raw: (k) => left.get(k) || 0, off: (x, p) => { const k = mk(p.id, p.ym), v = left.get(k) || 0; return x.saved && !draft.has(x.id) ? (ded.has(k) && v > 0 ? 0 : v) - LTC.sum((nons.get(x.id) || []).filter((y) => y.ym === p.ym && y.b.clientId === p.id), (y) => y.b.amount) : v; } };
  }
  // 고른 달에 나눈다. 두 분 몫이면 분과 달마다 남은 돈만큼
  const share = (amount, l) => { const s = l.slice().sort((a, b) => a.ym.localeCompare(b.ym)), k = C.split(amount, s.map((x, i) => ({ ym: String(i).padStart(3, '0'), left: x.left }))); return k.map((x) => ({ id: s[Number(x.ym)].id, ym: s[Number(x.ym)].ym, amount: x.amount })); };
  const from = (name, src) => `${name}<small class="th-src">${src}</small>`;   // 제목 아래에 어디 기록인지 적는다
  /* 모자라거나 더 받은 까닭. 입금 번호 → { t: 사유, n: 비급여 이용 }. 저장하면 입금 기록(gap)과 비급여 기록(backs)으로 들어간다 */
  const gaps = new Map(), was = new Map(), nons = new Map(); let last = [];   // was: 저장해 둔 사유, nons: 저장해 둔 비급여 기록, last: 화면에 그린 입금들
  const gapOf = (id) => gaps.get(id) || was.get(id) || { t: '', n: false };
  /* 통장에도 급여대장에도 없는 입금의 사유. 입금 번호 → { v: 사유, own: 직접 쓰기 } */
  const bases = new Map(), baseOf = (id, saved) => bases.get(id) || { v: saved || '', own: !!saved && !L.BASIS.includes(saved) };
  const baseBox = (id, saved) => { const b = baseOf(id, saved); return `<div class="gap-why base-why">${select([['', '사유 고르기']].concat(L.BASIS.map((x) => [x, x]), [['*', '직접 쓰기']]), b.own ? '*' : b.v, { 'data-bs': id, class: b.v || b.own ? null : 'blank', 'aria-label': '근거 없는 입금의 사유' })}${b.own ? `<input type="text" data-bt="${esc(id)}" class="${b.v.trim() ? '' : 'blank'}" value="${esc(b.v)}" maxlength="60" autocomplete="off" aria-label="사유 직접 쓰기" placeholder="사유">` : ''}</div>`; };
  const bulkBox = (n) => (n ? `<label class="fsel"><span>사유 없는 ${LTC.fmt(n)}건에</span>${select([['', '사유 한꺼번에 넣기']].concat(L.BASIS.map((x) => [x, x])), '', { 'data-bulk': '1' })}</label>` : '');
  // 저장한 입금 가운데 통장·급여대장 근거가 없는 것
  const bare = (x) => x.saved && x.p0.src === 'carefor' && !x.p0.sid, baseV = (x) => baseOf(x.id, (x.p0 || {}).basis).v.trim();
  const hasGap = (x, B) => !x.out && x.picks.length > 0 && (x.saved || x.dirty) && x.picks.some((p) => B.off(x, p)), noWhy = (x, B) => (hasGap(x, B) && !gapOf(x.id).t.trim() && !gapOf(x.id).n) || (bare(x) && !baseV(x));
  // 저장한 입금에서 사유만 고친 것
  const sayOn = (x) => x.saved && !x.dirty && (gaps.has(x.id) || bases.has(x.id)) && (gapOf(x.id).t.trim() !== was.get(x.id).t || gapOf(x.id).n !== was.get(x.id).n || baseV(x) !== (x.p0.basis || ''));
  const saveBtn = () => { const b = document.getElementById('cp-save'); if (b) { b.disabled = !ready.length; b.textContent = ready.length ? `저장 ${ready.length}건` : '저장'; } };
  const touched = (id) => { if (VIEW === 'proof') { proof.touch(); return; } const x = last.find((y) => y.id === id); if (!x || !x.saved || x.dirty) return; ready = ready.filter((y) => y.id !== id).concat(sayOn(x) ? [x] : []); saveBtn(); keep(); };
  /* 저장한 입금의 사유를 그 자리에서 고친다. o {t: 차액 사유, n: 비급여 이용, basis: 근거 없는 사유} */
  function setWhy(id, o) {
    const ps = paidAll().filter(({ p }) => (p.dep || p.id) === id), rowOf = (p, ym) => rowsC(ym).find((r) => r.id === p.clientId) || { paid: 0, due: 0 }; if (!ps.length) return; const mine = (b) => b.how === '비급여' && b.pay === id;
    if (o.basis !== undefined) ps.forEach(({ p }) => { const old = L.BASIS_HOW[p.basis], how = L.BASIS_HOW[o.basis]; if (how) p.how = how; else if (old && p.how === old) p.how = '계좌이체'; if (o.basis) p.basis = o.basis; else delete p.basis; });
    const have = ps.some(({ ym }) => ((store.data.months[ym].copay || {}).backs || []).some(mine)), at = ps.filter(({ p, ym }) => { const r = rowOf(p, ym); return r.paid !== r.due || p.gap || (boxOf(ym).backs || []).some(mine); }), to = at.length ? at : ps.slice(0, 1);
    if (o.t !== undefined) to.forEach(({ p }) => { if (o.t) p.gap = o.t; else delete p.gap; });
    if (o.n !== undefined && o.n !== have) { if (have) ps.forEach(({ ym }) => { const b = boxOf(ym); if (b.backs) { b.backs = b.backs.filter((x) => !mine(x)); if (!b.backs.length) delete b.backs; } }); else ps.forEach(({ p, ym }) => { const r = rowOf(p, ym), v = Math.min(p.amount, r.paid - r.due); if (v > 0) L.putBack(boxOf, { id: store.id(), cid: p.clientId, ym, date: p.date, amount: v, non: true, pay: id, memo: o.t || '' }); }); }
    else if (have && o.t !== undefined) ps.forEach(({ ym }) => (boxOf(ym).backs || []).filter(mine).forEach((b) => { if (o.t) b.memo = o.t; else delete b.memo; }));
  }
  const gapBox = (id, over) => { const g = gapOf(id); return `<div class="gap-why"><input type="text" data-gw="${esc(id)}" class="${g.t.trim() ? '' : 'blank'}" value="${esc(g.t)}" list="${over ? 'gap-over' : 'gap-less'}" maxlength="60" autocomplete="off" aria-label="${over ? '더 받은' : '모자란'} 사유" placeholder="${over ? '더 받은' : '모자란'} 사유">${over ? `<label><input type="checkbox" data-gn="${esc(id)}"${g.n ? ' checked' : ''}> 비급여 이용</label>` : ''}</div>`; };
  const GAPS = `<datalist id="gap-over">${['비급여 이용', '끝자리 맞춰 입금', '금액을 잘못 입금', '다음 달 몫 미리 입금'].map((x) => `<option value="${x}">`).join('')}</datalist><datalist id="gap-less">${['나누어 입금', '금액을 잘못 입금', '끝자리 맞춰 입금', '형편이 어려움'].map((x) => `<option value="${x}">`).join('')}</datalist><datalist id="base-list">${L.BASIS.map((x) => `<option value="${x}">`).join('')}</datalist>`;
  app.addEventListener('input', (e) => { const k = e.target.dataset.gw; if (!k) return; gaps.set(k, Object.assign({}, gapOf(k), { t: e.target.value })); e.target.classList.toggle('blank', !e.target.value.trim()); touched(k); });
  app.addEventListener('input', (e) => { const k = e.target.dataset.bt; if (!k) return; bases.set(k, { v: e.target.value, own: true }); e.target.classList.toggle('blank', !e.target.value.trim()); touched(k); });
  app.addEventListener('change', (e) => {
    const d = e.target.dataset, v = e.target.value; if (d.bs) { bases.set(d.bs, v === '*' ? { v: '', own: true } : { v, own: false }); softly(rowId(e.target), v === '*' ? `[data-bt="${CSS.escape(d.bs)}"]` : `[data-bs="${CSS.escape(d.bs)}"]`); touched(d.bs); return; }
    if (d.bulk && v) { const ids = VIEW === 'proof' ? proof.bare() : bulk; ids.forEach((id) => bases.set(id, { v, own: false })); LTC.ui.renderNow(); if (VIEW === 'proof') proof.touch(); toast(`${LTC.fmt(ids.length)}건에 ‘${v}’을 넣었습니다. 저장을 누르세요.`); }
  }); let bulk = [];
  app.addEventListener('change', (e) => { const k = e.target.dataset.gn; if (!k) return; gaps.set(k, Object.assign({}, gapOf(k), { n: e.target.checked })); softly(rowId(e.target), `[data-gn="${CSS.escape(k)}"]`); touched(k); });
  function rowId(el) { const r = el.closest('tr[data-row]'); return r ? r.dataset.row : ''; }
  // 저장할 때 한 입금의 더 받은 돈을 비급여로 적는다. over(k): 그달에 더 받은 돈, used: 이미 비급여로 적은 돈
  const putNon = (id, picks, over, used, date) => { const g = gapOf(id); if (!g.n) return; picks.forEach((p) => { const k = mk(p.id, p.ym), v = Math.min(p.amount, over(k) - (used[k] || 0)); if (!(v > 0)) return; used[k] = (used[k] || 0) + v; L.putBack(boxOf, { id: store.id(), cid: p.id, ym: p.ym, date, amount: v, non: true, pay: p.pay, memo: g.t.trim() }); }); };
  /* 한 줄의 미납 월: 체크한 달, 그리고 못 받은 달 가운데 입금일의 앞 달에서 가까운 것부터 */
  function dueCell(x, B, nm, only) {
    if (x.out) return '–'; if (!x.cid) return '<span class="mut">수급자를 먼저 고르세요</span>';
    const ids = only ? [only] : Array.from(new Set([x.cid].concat(x.also, x.picks.map((p) => p.id)))), on = x.picks.filter((p) => !only || p.id === only).map((p) => Object.assign({ on: true, left: Math.max(0, B.raw(mk(p.id, p.ym)) + p.amount) }, p)), at = prevYm(x), far = (m) => { const n = (Number(m.slice(0, 4)) - Number(at.slice(0, 4))) * 12 + Number(m.slice(5)) - Number(at.slice(5)); return n > 0 ? n * 2 + 0.5 : -n; };
    const rest = x.saved && !draft.has(x.id) ? [] : ids.flatMap((id) => (B.own[id] || []).filter((ym) => B.free(mk(id, ym)) > 0 && (!B.ded.has(mk(id, ym)) || B.free(mk(id, ym)) === x.amount) && !on.some((p) => p.id === id && p.ym === ym)).map((ym) => ({ id, ym, left: B.free(mk(id, ym)) }))).sort((a, b) => far(a.ym) - far(b.ym));
    const show = on.concat(rest.slice(0, Math.max(0, 3 - on.length))).sort((a, b) => a.ym.localeCompare(b.ym) || (a.id < b.id ? -1 : 1)), more = rest.length - (show.length - on.length);
    if (!show.length) return `<span class="mut">${(B.own[only || x.cid] || []).length ? B.own[only || x.cid].every((m) => B.ded.has(mk(only || x.cid, m))) ? '급여에서 공제하는 분' : '못 받은 달 없음' : '청구자료 없음'}</span>`;
    return `<div class="cp-due">${show.map((p) => `<label class="${p.on ? 'on' : ''}"><input type="checkbox" data-due="${esc(`${x.id}|${p.id}|${p.ym}`)}"${p.on ? ' checked' : ''}> ${ids.length > 1 ? `${esc(nm[p.id] || '')} ` : ''}${nmOf(p.ym)} <b>${won(x.saved && !draft.has(x.id) ? p.amount : p.left)}</b>${!x.saved && p.left === x.amount ? '<small class="eq">입금과 같음</small>' : ''}${p.on && B.off(x, p) ? `<small class="gap">${won(Math.abs(B.off(x, p)))} ${B.off(x, p) < 0 ? gapOf(x.id).n ? '비급여' : '더 받음' : '모자람'}</small>` : ''}${B.ded.has(mk(p.id, p.ym)) ? '<small class="mut">급여 공제로 잡힌 달</small>' : ''}</label>`).join('')}${more > 0 ? `<button type="button" class="link" data-pend="${x.id}">+${more}달 더</button>` : ''}</div>${on.some((p) => B.off(x, p)) ? gapBox(x.id, on.some((p) => B.off(x, p) < 0)) : ''}${bare(x) ? baseBox(x.id, x.p0.basis) : ''}`;
  }
  // 입금일 기간. 시작과 끝을 거꾸로 넣어도 되고, 한쪽만 넣어도 된다
  const inPer = (d) => { const [a, b] = f.from && f.to && f.from > f.to ? [f.to, f.from] : [f.from, f.to]; return (!a || String(d) >= a) && (!b || String(d) <= b); };
  const perBox = () => `<span class="fsel cp-per${f.from || f.to ? ' on' : ''}" role="group" aria-label="입금 기간"><span>입금 기간</span><input type="date" name="per-from" value="${f.from}" max="2099-12-31" aria-label="기간 시작"><i>~</i><input type="date" name="per-to" value="${f.to}" max="2099-12-31" aria-label="기간 끝">${f.from || f.to ? '<button type="button" class="link" id="per-off">지우기</button>' : ''}</span>`;
  app.addEventListener('change', (e) => { const k = { 'per-from': 'from', 'per-to': 'to' }[e.target.name], v = e.target.value; if (!k || (v && v < '1990')) return; f[k] = v; if (v) f.year = ''; render(); }); // 연도를 치는 중(0202년)에는 기다린다
  app.addEventListener('click', (e) => { if (e.target.id === 'per-off') { f.from = ''; f.to = ''; render(); } });
  app.addEventListener('change', (e) => { if (e.target.name === 'f-year' && e.target.value) { f.from = ''; f.to = ''; } }, true);
  const proof = LTC.proofUI({ f, line, find, box, hit, rowsC, paidAll, adopt, waiting, boxOf, nmOf, gapOf, gapBox, putNon, gaps, bases, baseOf, baseBox, bulkBox, cap, softly, whoBox });
  function matchView() {
    unforce(); again(); keep();
    const nm = {}, by0 = {}; store.data.clients.forEach((c) => { nm[c.id] = c.name; by0[c.id] = c; });
    const T = C.tags(store.data.clients), nmx = T.name;   // 이름이 같은 분은 ‘수급자-보호자’로
    const kin = (x) => { const c = by0[x.cid], s = `${x.name || ''} ${x.memo || ''}`.replace(/\s/g, ''), g = c ? namesOf(c).slice(1).find((n) => s.includes(n.replace(/\s/g, ''))) : ''; return g ? `<small class="mut cp-kin">보호자 ${esc(g)}</small>` : ''; };
    const B = depBook(), all = B.items, ys = Array.from(new Set(all.map((x) => String(x.date).slice(0, 4)).filter(Boolean))).sort().reverse(), rank = { open: 0, month: 1, done: 2, old: 3, out: 4 }, key = (x) => `${x.saved ? 'p' : 'd'}|${x.id}`;
    const list = all.filter((x) => hit(x.name, nm[x.cid], x.memo) && (f.todo ? (f.todo === 'why' ? noWhy(x, B) || sayOn(x) : f.todo === 'yes' ? x.base === 'open' || x.base === 'month' || x.dirty : x.base === f.todo) : x.base !== 'out') && (!f.how || x.how === f.how) && (!f.year || String(x.date).startsWith(f.year)) && inPer(x.date)).sort((x, y) => rank[x.base] - rank[y.base] || String(y.date).localeCompare(String(x.date)));
    shown = list.map(key); ready = list.filter((x) => x.dirty || sayOn(x)); bulk = f.todo === 'why' ? list.filter((x) => bare(x) && !baseV(x)).map((x) => x.id) : []; Array.from(checked).forEach((k) => { if (!shown.includes(k)) checked.delete(k); });
    const whoCell = (x) => { const l = candOf(x, T), cur = curOf(x); return l.length > 1 ? `${cur ? K.nameLink(cur, nm[cur], 'pay') : ''}${whoBox(x.id, l, cur, T, new Set(x.picks.map((p) => p.id)).size > 1)}` : K.nameLink(x.cid, nm[x.cid], 'pay') + kin(x); };
    const n = (k) => all.filter((x) => x.base === k).length, act = (x) => (x.saved ? `pay=${x.cid}|${x.parts[0].ym}|${x.parts[0].p.id}` : `pend=${x.id}`);
    const state = (x) => (sayOn(x) ? cell('todo', '저장 전', '사유') : x.dirty ? cell('todo', '저장 전', x.picks.length ? '' : whos.has(x.id) ? '수급자만' : '체크 끔') : x.base === 'open' || (x.base === 'month' && !curOf(x)) ? cell('soon', '수급자 고르기') : x.base === 'month' ? cell('soon', '달 고르기') : x.base === 'old' ? cell('plain', '청구자료 없는 달') : x.base === 'out' ? cell('plain', '제외', /요양|재가장기|건강보험|건보공단|공단부담금/.test(x.out) ? '공단 급여비용' : x.out) : cell('done', '저장함'));
    return `${proof.count() ? `<div class="notice pf-go">케어포 입금내역 ${LTC.fmt(proof.count())}건이 확인을 기다립니다. 통장·급여대장과 견주어 한꺼번에 저장할 수 있습니다. <a class="btn" href="${link('copay?v=proof')}">케어포 입금 확인</a></div>` : ''}${line(`${find('입금한 분, 수급자')}${box('todo', '할 일', [['', '전체'], ['yes', `맞출 것 ${all.filter((x) => x.base === 'open' || x.base === 'month' || x.dirty).length}`], ['done', `저장함 ${n('done')}`], ['why', `사유 안 쓴 것 ${all.filter((x) => noWhy(x, B)).length}`], ['old', `청구자료 없는 달 ${n('old')}`], ['out', `제외 ${n('out')}`]])}${box('how', '방법', [['', '전체']].concat(L.HOWS.map((h) => [h, h])))}${box('year', '입금 연도', [['', '전체']].concat(ys.map((y) => [y, y])))}${bulkBox(bulk.length)}${perBox()}<button type="button" class="btn danger" id="cp-kill"${checked.size ? '' : ' disabled'}>선택 삭제 ${checked.size}건</button>`, `${list.length}건, ${won(LTC.sum(list, (x) => x.amount))}`)}
      ${K.table([`<input type="checkbox" id="cp-all" aria-label="보이는 입금 모두 고르기"${list.length && checked.size === list.length ? ' checked' : ''}>`, from('입금일', '은행 통장'), from('입금한 분', '은행 통장'), from('입금한 돈', '은행 통장'), '방법', from('맞춘 수급자', '이름으로 찾음'), from('어느 달 본인부담금인가요?', '공단 청구자료에서 아직 못 받은 달과 금액'), '상태'], cap.cut(list).map((x) => `<tr data-row="${esc(key(x))}"><td><input type="checkbox" data-ck="${esc(key(x))}" aria-label="${esc(`${x.date} ${x.name || ''} 고르기`)}"${checked.has(key(x)) ? ' checked' : ''}></td><td class="nw">${x.date ? `${x.date.slice(0, 7).replace('-', '.')}.${K.dayText(x.date).split('.')[1]}` : '–'}</td><td${x.memo ? ` title="${esc(x.memo)}"` : ''}>${esc(x.name || '–')}</td><td class="r nw">${won(x.amount)}</td><td class="nw">${esc(x.how || '–')}</td><th scope="row">${x.cid ? whoCell(x) : x.base === 'out' ? '–' : '<span class="mut">맞추기 전</span>'}</th><td class="l">${dueCell(x, B, nmx)}</td>${click(act(x), state(x))}</tr>`), { cls: 'cp-dep', none: all.length ? '고른 조건에 맞는 입금이 없습니다.' : '올린 입금내역이 없습니다. 은행에서 받은 입금내역을 올리거나 ‘입금 쓰기’를 누르세요.', hint: '입금한 분 칸에 적힌 이름과 달로 찾습니다. 미납 금액과 입금액이 똑같을 때만 미리 체크합니다. ‘저장’을 눌러야 입금으로 들어갑니다. 저장한 것도 체크를 끄면 다른 달로 바꿀 수 있습니다. 공단 급여비용·전입금·할인·이자는 저절로 뺍니다.' })}${cap.more(list)}`;
  }
  /* 체크를 켜고 끈다. 이미 고른 달이 입금액을 다 쓰면 새로 누른 달로 옮긴다 */
  function tick(id, cid, ym) {
    const B = depBook(), x = B.items.find((y) => y.id === id); if (!x) return; const cur = x.picks.map((p) => ({ id: p.id, ym: p.ym })), has = cur.some((p) => p.id === cid && p.ym === ym);
    const full = LTC.sum(x.picks, (p) => B.free(mk(p.id, p.ym)) + p.amount) >= x.amount; draft.set(id, has ? cur.filter((p) => p.id !== cid || p.ym !== ym) : cur.length && full ? [{ id: cid, ym }] : cur.concat({ id: cid, ym }));
    if (!has && cur.length && full) toast(`${nmOf(cur[0].ym)}에서 ${nmOf(ym)}로 옮겼습니다. 저장을 누르면 반영됩니다.`);
    softly(VIEW === 'match' ? `${x.saved ? 'p' : 'd'}|${id}` : cid, `[data-due="${CSS.escape(`${id}|${cid}|${ym}`)}"]`);
  }
  /* 보이는 줄에서 체크한 대로 입금을 넣는다 */
  function saveTicks() {
    const say = ready.filter((x) => !x.dirty), l = ready.filter((x) => x.dirty); if (say.length) { say.forEach((x) => { const g = gapOf(x.id); setWhy(x.id, { t: g.t.trim(), n: g.n, basis: bare(x) ? baseV(x) : undefined }); gaps.delete(x.id); bases.delete(x.id); }); if (!l.length) { ready = []; keep(); store.save(); render(); toast(`사유 ${LTC.fmt(say.length)}건을 저장했습니다.`); return; } } if (!l.length) { toast('저장할 것이 없습니다. 미납 월을 체크하세요.'); return; } const B = depBook(), non = {}; adopt(); let n = 0, off = 0, who = 0;
    l.forEach((x) => {
      if (!x.saved && !x.picks.length) { if (whos.has(x.id)) { x.d.clientId = x.cid; delete x.d.also; who += 1; } else off += 1; if (draft.has(x.id)) x.d.hold = true; draft.delete(x.id); whos.delete(x.id); return; }
      Object.values(store.data.months).forEach((m) => { if (m.copay && m.copay.pays) m.copay.pays = m.copay.pays.filter((p) => (p.dep || p.id) !== x.id); });
      store.data.deposits = store.data.deposits.filter((d) => d.id !== x.id); const o = x.p0 || {}, more = Object.assign({}, x.memo ? { memo: x.memo } : {}, o.how || (x.d || {}).how ? { how: L.BASIS_HOW[bare(x) ? baseV(x) : ''] || o.how || x.d.how } : {}, o.cf ? { cf: o.cf } : {}, o.sid ? { sid: o.sid, wym: o.wym } : {}, x.saved && bare(x) && baseV(x) ? { basis: baseV(x) } : {}); const g0 = gapOf(x.id); gaps.set(x.id, g0); if (nons.has(x.id)) Object.values(store.data.months).forEach((m) => { const b = m.copay; if (b && b.backs) { b.backs = b.backs.filter((y) => y.how !== '비급여' || y.pay !== x.id); if (!b.backs.length) delete b.backs; } });
      if (x.picks.length) { x.picks.forEach((p) => boxOf(p.ym).pays.push(Object.assign({ id: store.id(), clientId: p.id, date: x.date, amount: p.amount, name: x.name, src: o.src || (x.d || {}).src || 'bank', dep: x.id, by: 'hand' }, x.picks.length > 1 ? { sum: x.amount } : {}, more, B.raw(mk(p.id, p.ym)) && gapOf(x.id).t.trim() ? { gap: gapOf(x.id).t.trim() } : {}))); L.tidy(store.data); putNon(x.id, x.picks.map((p) => Object.assign({ pay: x.id }, p)), (k) => -B.raw(k), non, x.date); gaps.delete(x.id); bases.delete(x.id); n += 1; } else { store.data.deposits.push(Object.assign({ id: x.id, date: x.date, amount: x.amount, name: x.name, clientId: x.cid, hold: true }, o.src === 'hand' ? { src: 'hand' } : {}, more)); off += 1; }
      draft.delete(x.id); whos.delete(x.id);
    });
    L.tidy(store.data); store.data.org.depRule = 4; ready = []; keep(); store.save(); render(); toast([n ? `입금 ${n}건을 저장했습니다.` : '', who ? `수급자만 정한 것 ${who}건은 달을 체크하면 저장할 수 있습니다.` : '', off ? `체크를 끈 ${off}건은 ‘달 고르기’로 남겨 두었습니다.` : ''].filter(Boolean).join(' '));
  }
  /* 예전 방식으로 금액만 보고 붙은 입금을 한 번 풀어 이름으로 다시 맞춘다 */
  function unforce() {
    const D = store.data; if (D.sample || D.org.depRule >= 2) return; const bad = C.forced(paidAll()); if (!bad.size && !paidAll().some((x) => x.p.src === 'bank')) return;
    D.org.depRule = 2; const back = {}, list = adopt();
    Object.values(D.months).forEach((m) => { if (!m.copay || !m.copay.pays) return; m.copay.pays = m.copay.pays.filter((p) => { if (!bad.has(p.dep)) return true; back[p.dep] = back[p.dep] || Object.assign({ id: p.dep, date: p.date, amount: p.sum || p.amount, name: p.name }, p.why === 'amount' || p.sum ? {} : { clientId: p.clientId }, p.memo ? { memo: p.memo } : {}); return false; }); });
    list.push(...Object.values(back)); if (bad.size) runMatch(); store.save();
    if (bad.size) setTimeout(() => toast(`금액만 같아 맞춰졌던 입금 ${bad.size}건을 풀었습니다. 미납 월을 확인하고 저장을 누르세요.`), 300);
  }
  /* 이름 찾는 방식이 바뀌면 아직 수급자를 못 찾은 입금만 한 번 더 찾는다 */
  function again() {
    const D = store.data; if (D.sample || LTC.ui.level(4) < 2 || D.org.depRule >= 4 || !(D.deposits || []).some((d) => !d.clientId && !d.out && !d.hold)) return; D.org.depRule = 4; runMatch(); store.save();
  }
  /* 아직 맞추지 못한 입금의 수급자를 이름으로 찾는다. 급여 월은 화면에 체크만 해 두고 넣지 않는다. 결과 건수를 돌려준다 */
  function runMatch() {
    const D = store.data, list = adopt(), bills = L.monthsWith(D).flatMap((ym) => rowsC(ym).filter((r) => r.self > 0 || r.paid > 0).map((r) => ({ id: r.id, ym, left: r.can }))), n = { done: 0, month: 0, old: 0, out: 0, open: 0 };
    C.matchAll(list, D.clients.map((c) => ({ id: c.id, names: namesOf(c) })), bills, { org: D.org.name, more: D.org.depSkip, paid: paidAll().filter((x) => x.p.why !== 'amount').map((x) => x.p).concat(list.filter((d) => d.clientId)) }).forEach((x) => {
      const d = x.dep; if (x.skip) { d.out = x.skip; n.out += 1; return; } if (d.out) { n.out += 1; return; } if (!x.clientId) { n.open += 1; return; }
      d.clientId = x.clientId; if (x.also) d.also = x.also; else delete d.also;
      n[x.parts.length ? 'done' : x.wait === 'nodata' ? 'old' : 'month'] += 1;
    });
    return n;
  }
  const seenDeps = () => { const by = {}; return waiting().concat(paidAll().map((x) => x.p).filter((p) => !p.dep || (!by[p.dep] && (by[p.dep] = 1)))); };
  const told = (n) => [`미납 월까지 체크해 둔 것 ${n.done}건`, n.month ? `달을 골라야 할 것 ${n.month}건` : '', n.old ? `청구자료가 없는 달 ${n.old}건` : '', n.open ? `수급자를 골라야 할 것 ${n.open}건` : ''].filter(Boolean).join(', ') + (n.done ? '. 확인하고 ‘저장’을 누르세요' : '');
  async function killChecked() {
    const keys = Array.from(checked), paid = keys.filter((k) => k[0] === 'p').length; if (!keys.length) return;
    const ks = new Set(keys.map((k) => k.slice(2))), rs = waiting().filter((d) => ks.has(d.id)).concat(paidAll().map((x) => x.p).filter((p) => ks.has(p.dep || p.id)));
    if (!(await LTC.links.ask({ title: `고른 입금 ${keys.length}건을 지울까요?`, sections: LTC.links.pays(store.data, rs), note: `${paid ? `이 가운데 ${paid}건은 수급자에게 맞춘 입금입니다. ` : ''}은행 기록에는 영향이 없습니다.` }))) return;
    const kill = new Set(keys); store.data.deposits = adopt().filter((d) => !kill.has(`d|${d.id}`));
    Object.keys(store.data.months).forEach((ym) => { const b = store.data.months[ym].copay; if (b && b.pays) b.pays = b.pays.filter((p) => !kill.has(`p|${p.dep || p.id}`)); });
    keys.forEach((k) => draft.delete(k.slice(2))); checked.clear(); L.tidy(store.data); store.save(); render(); toast(`입금 ${keys.length}건을 지웠습니다.`);
  }
  function openSkip() {
    const more = store.data.org.depSkip || [];
    K.win('제외할 입금', `<p>입금한 분 이름에 아래 말이 들어 있으면 저절로 뺍니다.</p><p class="hint">늘 빼는 것: ${C.SKIP.join(', ')}, 우리 기관 이름${store.data.org.name ? '' : ' (기관 운영 › 설정에 기관 이름을 넣으면 됩니다)'}</p><label class="f">더 뺄 말 (쉼표로 나누어 적기)<textarea name="more" rows="4">${esc(more.join(', '))}</textarea></label>`, K.SAVE, (form, g, dlg) => form.addEventListener('submit', () => {
      const next = Array.from(new Set(g('more').value.split(/[,\n]/).map((x) => x.trim()).filter((x) => x.replace(/\s/g, '').length >= 2))), base = new Set(C.SKIP.concat('기관 이름')); store.data.org.depSkip = next;
      adopt().forEach((d) => { if (d.out && d.out !== '직접 뺌' && !base.has(d.out) && !next.some((x) => x.replace(/\s/g, '') === d.out)) delete d.out; });
      const n = runMatch(); store.save(); dlg.close(); render(); toast(`저장했습니다. ${told(n)}.`);
    }));
  }

  /* ---- 미납 관리 ---- */
  /* 입금 맞추기에 올려 둔 입금을 함께 불러와 여기서도 체크하고 저장한다(depBook, dueCell, saveTicks를 그대로 쓴다) */
  let side = Q.get('m') === 'over' ? 'over' : 'left';
  const sideBar = () => `<span class="vmode" role="group" aria-label="미납과 더 받은 돈">${[['left', '못 받은 돈'], ['over', `더 받은 돈${overN ? ` ${overN}` : ''}`]].map(([k, l]) => `<button type="button" data-side="${k}" aria-pressed="${side === k}">${l}</button>`).join('')}</span>`; let overN = 0;
  function overView() {
    const all = L.overs(store.data, rowsC), rows = all.filter((x) => hit(x.client.name) && (!f.back || (f.back === 'no') === !!x.done)); overN = all.filter((x) => !x.done).length; depBook(); ready = last.filter(sayOn); const whyOf = (x) => { const id = x.done ? x.done.how === '비급여' ? x.done.pay : '' : L.payId(x.pays); return id && was.has(id) ? gapBox(id, true) : esc((x.done || {}).memo || '–'); };
    return `${line(`${sideBar()}${find('수급자')}${box('back', '처리', [['', '전체'], ['yes', `처리 전 ${overN}`], ['no', `처리함 ${all.length - overN}`]])}`, `${rows.length}건, 처리 전 ${won(LTC.sum(rows.filter((x) => !x.done), (x) => x.over))}`)}
      ${K.table(['수급자', '급여 월', '본인부담금', '받은 돈', '더 받은 돈', '받은 날', '사유', '처리'], rows.map((x) => { const b = x.done, last = x.pays[x.pays.length - 1]; return `<tr data-row="${esc(`${x.id}|${x.ym}|${b ? b.id : ''}`)}"><th scope="row">${K.nameLink(x.id, x.client.name, 'pay')}</th><td class="nw">${nmOf(x.ym)}</td><td class="r">${won(x.due)}</td><td class="r">${won(x.got)}</td><td class="r"><b>${won(x.over)}</b></td><td class="nw">${last ? K.dayText(last.date) : '–'}</td><td class="l">${whyOf(x)}</td>${click(`back=${x.id}|${x.ym}|${b ? b.id : ''}`, b ? cell('done', L.backText(b), `${K.dayText(b.date)} ${b.to ? nmOf(b.to) : esc(b.way || '')}`) : cell('soon', '처리 전', '눌러서 적기'))}</tr>`; }), { cls: 'cp-dep cp-un', none: '청구한 것보다 더 받은 본인부담금이 없습니다.', hint: '달마다 청구한 본인부담금보다 더 들어온 돈입니다. 공단 확정 금액이 줄어 남은 돈도 여기에 나옵니다. 돌려준 것, 다른 달로 넘긴 것, 비급여 이용으로 받은 것을 적으면 처리됩니다.' })}`;
  }
  /* 더 받은 돈 처리: 돌려주기, 못 받은 달로 넘기기. 적은 것은 보기만 하고, 잘못 적었으면 지우고 다시 적는다 */
  function openBack(cid, ym, id) {
    const x = L.overs(store.data).find((v) => v.id === cid && v.ym === ym && (id ? v.done && v.done.id === id : !v.done)); if (!x) return; const b = x.done, c = x.client, sum = `<dl class="cp-sum"><div><dt>${nmOf(ym)} 본인부담금</dt><dd>${won(x.due)}</dd></div><div><dt>받은 돈</dt><dd>${won(x.got)}</dd></div><div class="${b ? 'ok' : 'todo'}"><dt>${b ? L.backText(b) : '더 받은 돈'}</dt><dd>${won(x.over)}</dd></div></dl>`;
    if (b) { K.win(`${c.name} 더 받은 돈 처리`, `${sum}<div class="pp cb-p"><table class="pp-r"><tbody>${[['처리', L.backText(b)], ['날짜', b.date.replace(/-/g, '.')], b.to ? ['넘긴 달', nmOf(b.to)] : b.how === '비급여' ? null : ['방법', b.way || '–'], b.to || b.how === '비급여' ? null : ['받은 분', b.name || '–'], [b.how === '비급여' ? '이용한 비급여' : '메모', b.memo || '–']].filter(Boolean).map(([k, v]) => `<tr><th scope="row">${k}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table></div>`, '<button type="button" class="btn danger" id="cb-del">지우기</button>', (form, g, dlg) => { form.dataset.noread = '1'; form.querySelector('#cb-del').addEventListener('click', async () => { dlg.close(); if (!(await LTC.links.ask({ title: `${c.name} ${nmOf(ym)} ${L.backText(b)} ${won(b.amount)} 기록을 지울까요?`, sections: b.to ? LTC.links.list('함께 바뀌는 달', '다시 미납', [`${nmOf(b.to)} ${won(b.amount)}`]) : [], note: b.to ? `${nmOf(ym)}은 더 받은 돈으로, ${nmOf(b.to)}은 못 받은 돈으로 돌아갑니다.` : `${nmOf(ym)}의 더 받은 돈으로 돌아갑니다.` }))) return; L.dropBack(store.data, b.id); store.save(); render(); toast('처리 기록을 지웠습니다.'); }); }); return; }
    const owe = L.unpaid(store.data, '9999-12').filter((v) => v.id === cid).flatMap((v) => v.months).filter((m) => m.ym !== ym);
    K.win(`${c.name} 더 받은 돈 처리`, `${sum}${K.radios('kind', [['out', '돌려주기'], ['to', '못 받은 달로 넘기기'], ['non', '비급여 이용']], x.pays.some((p) => /비급여/.test(p.gap || '')) ? 'non' : owe.length ? 'to' : 'out', '처리')}${owe.length ? '' : '<p class="hint">이분은 못 받은 달이 없습니다. 다음 달로 넘기려면 그달 청구자료가 들어온 뒤에 적으세요.</p>'}
      <div class="grid"><label class="f"><span>날짜 <b class="req">*</b></span><input type="date" name="date" max="2099-12-31" value="${K.today()}"></label><label class="f"><span>금액 <b class="req">*</b></span><input type="text" inputmode="numeric" name="amount" value="${x.over}"></label><label class="f" data-k="to"><span>넘길 달 <b class="req">*</b></span>${select(owe.map((m) => [m.ym, `${nmOf(m.ym)}, 남은 돈 ${won(m.left)}`]), owe.length ? owe[0].ym : '', { name: 'to' })}</label><label class="f" data-k="out"><span>방법 <b class="req">*</b></span>${select(['계좌이체', '현금', '카드 취소'].map((v) => [v, v]), '계좌이체', { name: 'way' })}</label><label class="f" data-k="out"><span>받은 분</span><input type="text" name="who" value="${esc(c.guardian || c.name)}"></label><label class="f wide" data-k="non">이용한 비급여<input type="text" name="item" value="${esc(x.pays.map((p) => p.gap).filter(Boolean).join(', '))}"></label><label class="f wide">메모<input type="text" name="memo"></label></div>
      <p class="hint" data-k="out">계좌로 돌려주는 일은 은행에서 하고, 여기에는 돌려준 날과 금액을 적습니다.</p>`, K.SAVE, (form, g, dlg) => {
      form.dataset.noread = '1'; const kind = () => (form.querySelector('[name=kind]:checked') || {}).value, room = () => (owe.find((m) => m.ym === g('to').value) || { left: 0 }).left;
      const show = (first) => { form.querySelectorAll('[data-k]').forEach((e) => { e.hidden = e.dataset.k !== kind(); }); if (first) g('amount').value = kind() === 'to' ? Math.min(x.over, room()) : x.over; };
      if (!owe.length) form.querySelector('[name=kind][value=to]').disabled = true; show(true); form.addEventListener('change', (e) => { if (e.target.name === 'kind' || e.target.name === 'to') show(true); });
      form.addEventListener('submit', () => {
        const n = C.money(g('amount').value), to = kind() === 'to' ? g('to').value : ''; if (!g('date').value || !(n > 0)) { toast('날짜와 금액을 적으세요.'); return; } if (n > x.over) { toast(`더 받은 돈은 ${won(x.over)}입니다.`); return; } if (to && n > room()) { toast(`${nmOf(to)}에 남은 돈은 ${won(room())}입니다.`); return; }
        if (kind() === 'non') { L.putBack(boxOf, { id: store.id(), cid, ym, date: g('date').value, amount: n, non: true, pay: ((x.pays[x.pays.length - 1] || {}).dep || (x.pays[x.pays.length - 1] || {}).id || ''), memo: [g('item').value.trim(), g('memo').value.trim()].filter(Boolean).join(', ') }); store.save(); dlg.close(); render(); toast(`비급여 이용으로 ${won(n)}을 적었습니다.`); return; }
        L.putBack(boxOf, { id: store.id(), cid, ym, date: g('date').value, amount: n, to, way: g('way').value, name: g('who').value.trim(), memo: g('memo').value.trim() }); store.save(); dlg.close(); render(); toast(to ? `${nmOf(to)}로 ${won(n)}을 넘겼습니다.` : `돌려준 것으로 ${won(n)}을 적었습니다.`);
      });
    });
  }
  function unpaidView() {
    if (side === 'over') return overView(); overN = L.overs(store.data, rowsC).filter((x) => !x.done).length;
    unforce(); again(); keep();
    const list = L.unpaid(store.data, thisMonth(), rowsC), notes = store.data.notes || [], B = depBook(), mine = {}, nm = {}, open = B.items.filter((x) => x.base === 'open').length;
    Object.assign(nm, C.tags(store.data.clients).name); B.items.forEach((x) => { if (!x.out && !x.saved && x.cid) [x.cid].concat(x.also).forEach((id) => (mine[id] = mine[id] || []).push(x)); });
    const all = list.map((x) => ({ x, deps: (mine[x.id] || []).slice().sort((p, q) => String(q.date).localeCompare(String(p.date))), stage: LTC.board.stageOf(store.data.clients.find((c) => c.id === x.id) || x.client, store.data), note: notes.filter((r) => r.clientId === x.id && r.type === 'due').sort((p, q) => q.date.localeCompare(p.date))[0] })), has = all.filter((r) => r.deps.length).length;
    const rows = all.filter((r) => hit(r.x.client.name) && (!f.todo || (f.todo === 'yes') === !r.note) && (!f.dep || (f.dep === 'yes') === !!r.deps.length)).sort((p, q) => !!q.deps.length - !!p.deps.length); ready = Array.from(new Set(rows.flatMap((r) => r.deps))).filter((x) => x.dirty).concat(B.items.filter(sayOn));
    const day = (d) => `${String(d).slice(2, 7).replace('-', '.')}.${K.dayText(d).split('.')[1]}`, got = (r) => LTC.sum(r.deps.flatMap((x) => x.picks), (p) => (p.id === r.x.id && r.x.months.some((m) => m.ym === p.ym) ? p.amount : 0));
    const depCell = (r) => `${r.deps.slice(0, 4).map((x) => `<div class="cp-in"><button type="button" class="link" data-pend="${esc(x.id)}">${day(x.date)} ${esc(x.name || '이름 없음')} <b>${won(x.amount)}</b></button>${x.also.length ? `<small class="mut">이름이 맞는 분 ${x.also.length + 1}명</small>` : ''}${dueCell(x, B, nm, r.x.id)}</div>`).join('')}${r.deps.length > 4 ? `<a href="${link('copay?v=match')}">입금 ${r.deps.length - 4}건 더 보기</a>` : ''}${open ? `<button type="button" class="link" data-findin="${esc(r.x.id)}">${r.deps.length ? '다른 입금 찾기' : '입금 찾기'}</button>` : r.deps.length ? '' : '–'}`;
    return `${line(`${sideBar()}${find('수급자')}${box('dep', '올려 둔 입금', [['', '전체'], ['yes', `맞출 입금 있음 ${has}`], ['no', `맞출 입금 없음 ${all.length - has}`]])}${box('todo', '안내', [['', '전체'], ['yes', '안내 전'], ['no', '안내함']])}`, `${rows.length}명, ${won(LTC.sum(rows, (r) => r.x.left))}`)}
      ${K.table(['수급자', '상태', '못 받은 달', '못 받은 금액', '올려 둔 입금과 맞출 달', '마지막 안내', '입금'], rows.map((r) => { const { x, stage, note } = r, g = Math.min(got(r), x.left); return `<tr data-row="${esc(x.id)}"><th scope="row">${K.nameLink(x.id, nm[x.id] || x.client.name, 'pay')}</th><td>${esc(stage)}</td><td>${x.months.map((m) => `<div><span class="nw">${nmOf(m.ym)} ${won(m.left)}</span>${m.pay && was.has(m.pay) ? gapBox(m.pay, false) : ''}</div>`).join('')}</td><td class="r nw"><b>${won(x.left)}</b>${g ? `<small>저장하면 ${won(x.left - g)}</small>` : ''}</td><td class="l">${depCell(r)}</td>${click(`due=${x.id}|${note ? note.id : ''}`, note ? cell('done', K.dayText(note.date), note.kind) : cell('soon', '안내 쓰기'))}${click(`pay=${x.id}|${x.months[0].ym}`, cell('over', '입금 쓰기', `${mm(x.months[0].ym)}부터`))}</tr>`; }), { cls: 'cp-dep cp-un', none: '지난달까지 못 받은 본인부담금이 없습니다.', hint: '지난달 급여분까지 셉니다. 입금한 분 칸에 적힌 수급자나 보호자 이름으로만 찾습니다. 체크한 달이 맞는지 보고 ‘저장’을 누르세요.' })}`;
  }
  /* 이름으로 찾지 못한 입금 가운데 이분의 것을 고른다. 고르면 ‘입금 맞추기’ 창이 이분으로 열린다 */
  function openFind(cid) {
    const c = store.data.clients.find((x) => x.id === cid), list = depBook().items.filter((x) => x.base === 'open').sort((a, b) => String(b.date).localeCompare(String(a.date))), left = ((L.unpaid(store.data, thisMonth()).find((x) => x.id === cid) || {}).months || []).map((m) => m.left); if (!c) return;
    K.win(`${c.name} 입금 찾기`, `<p class="hint">수급자를 찾지 못한 입금 ${list.length}건입니다. 이분이 낸 입금을 누르세요.</p><label class="f"><span>입금한 분, 금액 찾기</span><input type="search" name="fq" autocomplete="off"></label><div class="scroll cp-ms"><table data-sort-keep><thead><tr><th scope="col">입금일</th><th scope="col">입금한 분</th><th scope="col">금액</th><th scope="col">고르기</th></tr></thead><tbody>${list.map((x) => `<tr data-in="${esc(x.id)}" data-t="${esc(`${x.name || ''}${x.memo || ''}${x.amount}${won(x.amount)}`.replace(/\s/g, ''))}"><td class="nw">${esc(String(x.date).replace(/-/g, '.'))}</td><th scope="row">${esc(x.name || '–')}${x.memo && x.memo !== x.name ? `<small class="mut">${esc(x.memo)}</small>` : ''}</th><td class="r nw">${won(x.amount)}${left.includes(x.amount) ? ' <span class="cp-st eq">미납액과 같음</span>' : ''}</td><td><button type="button" class="btn small" data-in="${esc(x.id)}">고르기</button></td></tr>`).join('')}</tbody></table></div>`, '', (form, g, dlg) => {
      form.dataset.noread = '1'; form.addEventListener('input', (e) => { if (e.target.name !== 'fq') return; const q = e.target.value.replace(/\s/g, ''); form.querySelectorAll('tr[data-in]').forEach((t) => { t.hidden = !!q && !t.dataset.t.includes(q); }); });
      form.addEventListener('click', (e) => { const t = e.target.closest('[data-in]'); if (!t) return; dlg.close(); setTimeout(() => openPend(t.dataset.in, cid), 0); });
    });
  }

  /* ---- 본인부담금 계산 ---- */
  const calc = { grade: '3', copay: 'general', care: '180', careN: '20', sun: '0', bath: 'in', bathN: '0' };
  function calcView(ym) {
    const S = LTC.SERVICES, opt = (svc) => S[svc].codes.map((c) => [String(c.id), c.label]), bathHas = S.bath.codes.some((c) => String(c.id) === calc.bath), q = L.quote(store.data, ym, { grade: calc.grade, copay: calc.copay, visits: [{ service: 'care', code: calc.care, count: Number(calc.careN) || 0, sunday: Math.min(Number(calc.sun) || 0, Number(calc.careN) || 0) }, { service: 'bath', code: bathHas ? calc.bath : String(S.bath.codes[0].id), count: Number(calc.bathN) || 0 }] });
    const num = (k, l) => `<label class="f">${l}<input type="number" name="c-${k}" min="0" max="99" inputmode="numeric" data-key="c-${k}" value="${esc(calc[k])}"></label>`, sel = (k, l, list) => `<label class="f">${l}${select(list, calc[k], { name: `c-${k}`, 'data-key': `c-${k}` })}</label>`, row = (l, v, big) => `<div${big ? ' class="big"' : ''}><dt>${l}</dt><dd>${won(v)}</dd></div>`;
    return `<div class="cq"><section class="win"><h2>한 달 이용</h2><div class="grid">${sel('grade', '등급', LTC.GRADES.map((g) => [g.id, g.label]))}${sel('copay', '본인부담률', Object.entries(LTC.COPAY).map(([k, c]) => [k, `${c.home}% ${c.label}`]))}${sel('care', '방문요양', opt('care'))}${num('careN', '한 달 횟수')}${sel('bath', '방문목욕', opt('bath'))}${num('bathN', '한 달 횟수')}${num('sun', '요양 중 일요일')}</div></section>
      <section class="cq-out" aria-live="polite"><h2>${monthLabel(ym)} 수가로 계산</h2><dl>${row('급여비용', q.cost)}${row('월 한도액', q.limit)}${row('공단이 내는 돈', q.nhis)}${row('한도 안 본인부담금', q.inside)}${row('한도를 넘은 금액', q.over)}${row('수급자가 낼 돈', q.pay, true)}</dl><a class="btn main" href="${link('intake')}">초기상담 쓰러 가기</a></section></div>
      <p class="hint">한도를 넘은 금액은 전액 수급자가 냅니다. 중증 가산은 공단이 모두 내므로 넣지 않았습니다. 실제 청구 금액은 방문한 날의 가산에 따라 달라집니다.</p>`;
  }

  const FILE = '<input type="file" id="cp-file" accept=".xlsx,.csv,.txt,.xls,.htm,.html,.zip" multiple hidden>', BANK = '<button type="button" class="btn" id="cp-bank">은행 입금내역 올리기</button>';
  const TOP = { home: ['본인부담금', `<button type="button" class="btn" id="cp-paper">인쇄</button><button type="button" class="btn" id="cp-lab">주소 라벨지</button><button type="button" class="btn" id="cp-filled">엑셀로 받기</button><button type="button" class="btn" id="cp-rc">현금영수증 번호 올리기</button>${BANK}<button type="button" class="btn main" id="cp-new">입금 쓰기</button>`], match: ['입금 맞추기', `<button type="button" class="btn" id="cp-blank">빈 양식 받기</button><button type="button" class="btn" id="cp-skip">제외할 입금</button><button type="button" class="btn" id="cp-auto">저절로 맞추기</button>${BANK}<button type="button" class="btn" id="cp-new">입금 쓰기</button><button type="button" class="btn main" id="cp-save">저장</button>`], proof: ['케어포 입금 확인', `<a class="btn" href="${link('copay?v=match')}">입금 맞추기로</a><button type="button" class="btn" id="cp-pclear">남은 목록 지우기</button>${BANK}<button type="button" class="btn main" id="cp-psave">최종 확인하고 저장</button>`], unpaid: ['미납 관리', `<button type="button" class="btn" id="cp-print">인쇄</button>${BANK}<button type="button" class="btn main" id="cp-save">저장</button>`], calc: ['본인부담금 계산', ''] };
  let first = Q.get('pay') || '';
  start(() => {
    const ym = LTC.ui.ym;
    drawn = VIEW === 'home' ? homeView(ym) : VIEW === 'calc' ? calcView(ym) : bodyOf(); app.innerHTML = `${bar(...TOP[VIEW])}${FILE}${GAPS}${drawn}${K.DIALOG}`; if (VIEW === 'proof') proof.button();
    if (VIEW === 'match' || VIEW === 'unpaid') { saveBtn(); keep(); }
    if (first) { const id = first; first = ''; setTimeout(() => openPay(id), 0); }
  });

  /* 입금 쓰기: 수급자와 맞출 달을 고르고, 이미 쓴 입금도 여기서 고친다 */
  function openPay(cid, at, pid, typed) {
    const ym = at || LTC.ui.ym, b = boxOf(ym), r = rowsOf(ym).find((x) => x.id === cid), old = pid && b.pays.find((p) => p.id === pid), c = store.data.clients.find((x) => x.id === cid) || (r || {}).client, v = typed || {};
    const owed = c ? L.unpaid(store.data, '9999-12').filter((x) => x.id === cid).flatMap((x) => x.months) : [], months = Array.from(new Set([ym, LTC.ui.ym].concat(owed.map((m) => m.ym)))).sort().reverse(), val = (k, d) => esc(v[k] !== undefined ? v[k] : old ? old[k] || '' : d);
    const list = rowsOf(ym).filter((x) => x.due > 0 || x.paid > 0), pays = (r ? r.pays : b.pays.filter((p) => p.clientId === cid)).filter((p) => p.id !== pid);
    const T = C.tags(store.data.clients); K.win(`${c ? `${T.name[c.id] || c.name} ` : ''}입금 ${old ? '고치기' : '쓰기'}`, `<div class="grid"><label class="f"><span>수급자 <b class="req">*</b></span>${select([['', '수급자 고르기']].concat((c && !list.some((x) => x.id === cid) ? [{ id: cid, client: c, left: 0 }] : []).concat(list).map((x) => [x.id, `${T.name[x.id] || x.client.name}${x.left ? ` (남은 돈 ${won(x.left)})` : ''}`])), cid || '', { name: 'cid', disabled: old ? '' : null })}</label><label class="f"><span>급여 월 <b class="req">*</b></span>${select(months.map((m) => [m, monthLabel(m)]), ym, { name: 'ym', disabled: old ? '' : null })}</label></div>
      ${r ? `<dl class="cp-sum"><div><dt>본인부담금</dt><dd>${won(r.self)}</dd></div>${r.fromPay ? `<div><dt>급여에서 공제</dt><dd>${won(r.fromPay)}</dd></div>` : ''}<div><dt>받은 돈</dt><dd>${won(r.paid + r.back)}</dd></div>${r.backs.map((b) => `<div><dt>${L.backText(b)}</dt><dd>${won(-b.amount)}</dd></div>`).join('')}<div class="${r.left ? late(ym) ? 'over' : 'todo' : 'ok'}"><dt>남은 돈</dt><dd>${won(r.left)}</dd></div></dl>` : ''}
      ${!old && owed.some((m) => m.ym !== ym) ? `<h3>못 받은 달 ${owed.length}달, ${won(LTC.sum(owed, (m) => m.left))}</h3><div class="chips cp-owe">${owed.map((m) => `<button type="button" class="btn" data-owe="${m.ym}" aria-pressed="${m.ym === ym}">${m.ym.slice(2, 4)}년 ${Number(m.ym.slice(5))}월 <small>${won(m.left)}</small></button>`).join('')}</div>` : ''}
      ${pays.length ? `<h3>받은 기록</h3><table class="flowlog" data-sort-keep><thead><tr><th scope="col">입금일</th><th scope="col">입금한 분</th><th scope="col">금액</th><th scope="col">방법</th><th scope="col">고치기</th></tr></thead><tbody>${pays.map((p) => `<tr><td class="nw">${esc(p.date)}</td><td>${esc(p.name || '')}</td><td class="r">${won(p.amount)}</td><td>${esc(L.howOf(p) || '–')}</td><td><button type="button" class="link" data-edit="${p.id}">고치기</button></td></tr>`).join('')}</tbody></table><h3>새 입금</h3>` : old ? '' : '<h3>입금</h3>'}
      <div class="grid"><label class="f"><span>입금일 <b class="req">*</b></span><input type="date" name="date" max="2099-12-31" value="${val('date', K.today())}"></label><label class="f"><span>금액 <b class="req">*</b></span><input type="text" inputmode="numeric" name="amount" value="${val('amount', (r && r.left) || '')}"></label><label class="f"><span>입금한 분 <b class="req">*</b></span><input type="text" name="name" value="${val('name', c ? c.guardian || c.name : '')}"></label><label class="f">현금영수증 번호<input type="text" inputmode="numeric" maxlength="9" name="rc" placeholder="승인번호 9자리" value="${esc(v.rc !== undefined ? v.rc : (r || {}).receipt || '')}"></label></div>
      ${old && r && r.state === 'paid' && !old.gap && !r.backs.length ? '' : `<label class="f wide">모자라거나 더 받은 사유<input type="text" name="gap" list="${r && r.state === 'over' ? 'gap-over' : 'gap-less'}" maxlength="60" autocomplete="off" value="${val('gap', '')}"></label>`}${old && r && (r.state === 'over' || r.backs.some((x) => x.how === '비급여' && x.pay === (old.dep || old.id))) ? `<label class="check"><input type="checkbox" name="non"${r.backs.some((x) => x.how === '비급여' && x.pay === (old.dep || old.id)) ? ' checked' : ''}> 더 받은 돈은 비급여 이용</label>` : ''}${old && old.src === 'carefor' && !old.sid ? `<label class="f wide">통장·급여대장에 없는 사유<input type="text" name="basis" list="base-list" maxlength="60" autocomplete="off" value="${val('basis', '')}"></label>` : ''}
      <h3>방법 <span class="req">*</span></h3>${K.radios('how', L.HOWS.map((h) => [h, h]), v.how || (old ? L.howOf(old) : L.HOWS[0]), '방법')}
      ${K.flow(`${K.go('billing?v=diff', '일정·청구 비교')}${K.go('claims', '청구자료 올리기')}`, `${K.go('ledger', '대장 조회')}${K.go('ledger?v=tax', '의료비공제·납부확인')}`)}`, `${old ? `<button type="button" class="btn danger" id="cp-del">지우기</button>${old.src === 'bank' ? '<button type="button" class="btn" id="cp-undo">맞춤 풀기</button>' : ''}` : ''}${K.SAVE}`, (form, g, dlg) => {
      const now = () => ({ date: g('date').value, how: g('how').value, gap: g('gap') ? g('gap').value : '' }), money = () => C.money(g('amount').value);
      form.addEventListener('change', (e) => { if (e.target.name === 'cid' || e.target.name === 'ym') openPay(g('cid').value, g('ym').value, '', now()); });
      form.addEventListener('click', async (e) => {
        if (e.target.dataset.edit) openPay(cid, ym, e.target.dataset.edit); const w = e.target.closest('[data-owe]'); if (w && w.dataset.owe !== ym) openPay(cid, w.dataset.owe, '', now());
        if (e.target.id === 'cp-undo') {   // 잘못 맞춘 은행 입금을 ‘맞출 것’으로 되돌린다. 여러 달로 나눈 입금은 한 건으로 다시 모은다
          const same = (p) => p.id === old.id || (old.dep && old.sum && p.dep === old.dep), back = { id: old.dep || old.id, date: old.date, amount: old.sum || old.amount, name: old.name, hold: true }; if (old.memo) back.memo = old.memo;
          Object.values(store.data.months).forEach((m) => { if (m.copay && m.copay.pays) m.copay.pays = m.copay.pays.filter((p) => !same(p)); }); adopt().push(back); L.tidy(store.data); store.save(); dlg.close(); render(); toast('맞춤을 풀었습니다. ‘입금 맞추기’에서 다시 고르세요.');
        }
        if (e.target.id === 'cp-del') { dlg.close(); if (!(await LTC.links.ask({ title: `${c.name} ${old.date} 입금 ${won(old.amount)} 기록을 지울까요?`, sections: LTC.links.pays(store.data, [{ id: old.id }]) }))) return; b.pays = b.pays.filter((p) => p.id !== pid); L.tidy(store.data); store.save(); render(); toast('입금 기록을 지웠습니다.'); }
      });
      form.addEventListener('submit', () => {
        const no = g('rc').value.replace(/\D/g, ''), was = (r || {}).receipt || '', amount = money(), onlyRc = !old && !g('amount').value.trim() && no !== was;
        if (!cid) { toast('수급자를 고르세요.'); return; } if (no && !C.receiptOk(no)) { toast('현금영수증 승인번호는 숫자 9자리입니다.'); return; }
        if (!onlyRc && (!g('date').value || amount <= 0 || !g('name').value.trim())) { toast(!g('date').value ? '입금일을 넣어 주세요.' : amount <= 0 ? '금액을 넣어 주세요.' : '입금한 분을 넣어 주세요.'); return; }
        if (no) b.receipts[cid] = { no }; else delete b.receipts[cid];
        if (!onlyRc) { const x = { date: g('date').value, amount, name: g('name').value.trim(), how: g('how').value }; const say = g('gap') ? g('gap').value.trim() : ''; if (say) x.gap = say; else if (old) delete old.gap; if (old) { Object.assign(old, x); setWhy(old.dep || old.id, { t: say, n: g('non') ? g('non').checked : undefined }); if (g('basis')) { const v = g('basis').value.trim(); if (v) old.basis = v; else delete old.basis; } } else b.pays.push(Object.assign({ id: store.id(), clientId: cid, src: 'hand' }, x)); }
        store.save(); dlg.close(); render(); toast(onlyRc ? '현금영수증 번호를 저장했습니다.' : '입금을 저장했습니다.');
      });
    });
  }

  /* 입금 하나를 수급자와 급여 월에 맞춘다. 금액이 같은 분은 참고로만 보여 주고 미리 고르지 않는다 */
  function openPend(id, forId) {
    const d = waiting().find((x) => x.id === id); if (!d) return; const who = forId || whos.get(id) || d.clientId, TAG = C.tags(store.data.clients);
    const book = L.monthsWith(store.data).map((ym) => [ym, rowsC(ym)]), rowAt = (cid, ym) => ((book.find((b) => b[0] === ym) || [])[1] || []).find((x) => x.id === cid), at = d.date.slice(0, 7), owed = book.flatMap(([ym, l]) => l.filter((r) => r.left > 0).map((r) => ({ id: r.id, name: TAG.name[r.id] || r.client.name, ym, left: r.left }))).filter((x) => x.ym <= at || x.id === d.clientId).sort((x, y) => (y.id === d.clientId) - (x.id === d.clientId) || (y.left === d.amount) - (x.left === d.amount) || y.ym.localeCompare(x.ym) || K.byName(x, y)), eq = owed.filter((x) => x.left === d.amount), twin = waiting().filter((x) => x.id !== id && !x.clientId && x.name === d.name && x.name), months = book.map((b) => b[0]).reverse();
    const prev = months.find((m) => m < at) || '', prevOf = (cid) => { const m = C.monthIn(d) ? C.payMonth(d) : prev; return !cid || rowAt(cid, m) ? m : ''; }, pick = who ? { id: who, ym: prevOf(who) } : null; // 그달에 청구한 것이 없으면 비워 두고 아래에서 고르게 한다
    K.win('입금 맞추기', `<dl class="cp-sum"><div><dt>입금일</dt><dd>${esc(d.date)}</dd></div><div><dt>입금한 분</dt><dd>${esc(d.name || '–')}</dd></div><div class="todo"><dt>금액</dt><dd>${won(d.amount)}</dd></div></dl>${d.memo ? `<p class="hint">은행에 적힌 것: ${esc(d.memo)}</p>` : ''}
      ${eq.length ? `<h3>남은 돈이 ${won(d.amount)}인 분</h3><div class="chips">${eq.slice(0, 12).map((x) => `<button type="button" class="btn" data-pick="${x.id}|${x.ym}">${esc(x.name)}, ${x.ym.slice(2, 4)}년 ${mm(x.ym)}</button>`).join('')}</div>` : ''}
      <div class="grid"><label class="f"><span>수급자 <b class="req">*</b></span>${select([['', '수급자 고르기']].concat(store.data.clients.slice().sort(K.byName).map((c) => [c.id, TAG.label[c.id]])), pick ? pick.id : '', { name: 'cid' })}</label><label class="f"><span>급여 월</span>${select([['', '청구자료 없는 달']].concat(months.map((m) => [m, monthLabel(m)])), pick ? pick.ym : prev, { name: 'ym' })}</label></div><p class="hint" id="cp-left"></p><div id="cp-months"></div>
      ${twin.length ? `<label class="check"><input type="checkbox" name="twin" checked> ‘${esc(d.name)}’ 이름으로 들어온 다른 입금 ${twin.length}건도 이 수급자에게 맞추기</label>` : ''}
      ${K.flow('<span>은행 입금내역</span>', K.go('copay', '청구·입금 현황') + K.go('ledger', '대장 조회'))}`, `<button type="button" class="btn danger" id="cp-kill1">지우기</button><button type="button" class="btn" id="cp-no">${d.out ? '제외 풀기' : '본인부담금 아님'}</button>${K.SAVE}`, (form, g, dlg) => {
      const had = d.clientId ? ((depBook().items.find((x) => x.id === id) || {}).picks || []).filter((p) => p.id === d.clientId).map((p) => p.ym) : []; if (had.length || draft.has(id)) g('ym').value = had[0] || '';
      let picks = had.length ? had.slice().sort() : g('ym').value ? [g('ym').value] : [], auto = !had.length, paidToo = false;
      const nm = (m) => `${m.slice(2, 4)}년 ${Number(m.slice(5))}월`, plan = () => C.split(d.amount, picks.map((m) => ({ ym: m, left: (rowAt(g('cid').value, m) || {}).can || 0 })));
      /* 그분의 달마다 청구한 돈과 받은 돈. 처음에는 못 받은 달만 보이고, 줄을 누르면 그 달로 정한다 */
      const table = () => {
        const cid = g('cid').value, out = form.querySelector('#cp-months'); if (!cid) { out.innerHTML = ''; return; }
        const rs = book.map(([ym]) => rowAt(cid, ym)).filter((r) => r && (r.due > 0 || r.paid > 0 || r.can > 0)), un = rs.filter((r) => r.left > 0), list = paidToo ? rs : rs.filter((r) => r.left > 0 || r.can === d.amount), was = (out.querySelector('.scroll') || {}).scrollTop;
        out.innerHTML = `<h3>${un.length ? `못 받은 달 ${un.length}달, ${won(LTC.sum(un, (r) => r.left))}` : rs.length ? '못 받은 달이 없습니다' : '이분의 청구자료가 없습니다'}${rs.length > list.length || paidToo ? ` <button type="button" class="btn small" id="cp-all-m">${paidToo ? '못 받은 달만 보기' : `받은 ${rs.length - list.length}달도 보기`}</button>` : ''}</h3>
          ${list.length ? `<div class="scroll cp-ms"><table data-sort-keep><thead><tr><th scope="col">고르기</th><th scope="col">급여 월</th><th scope="col" class="pc">본인부담금</th><th scope="col" class="pc">받은 돈</th><th scope="col">남은 돈</th><th scope="col">상태</th></tr></thead><tbody>${list.map((r) => `<tr data-m="${r.ym}"${picks.includes(r.ym) ? ' class="on"' : ''}><td><input type="checkbox" data-mck aria-label="${nm(r.ym)}"${picks.includes(r.ym) ? ' checked' : ''}></td><th scope="row" class="nw">${nm(r.ym)}</th><td class="r pc">${won(r.self)}</td><td class="r pc">${r.paid ? won(r.paid) : '–'}</td><td class="r"><b>${r.can ? won(r.can) : '–'}</b></td><td class="nw">${r.left > 0 ? `<span class="cp-st ${late(r.ym) ? 'late' : 'wait'}">${r.paid ? '일부 받음' : late(r.ym) ? '미납' : '입금 전'}</span>${r.left === d.amount ? ' <span class="cp-st eq">금액 같음</span>' : ''}` : `<span class="cp-st fin">${r.can ? '급여에서 공제' : r.paid > r.due ? '더 받음' : '다 받음'}</span>${r.can === d.amount ? ' <span class="cp-st eq">금액 같음</span>' : ''}`}</td></tr>`).join('')}</tbody></table></div>` : rs.length ? '' : `<p class="hint"><a href="${link('claims')}">청구자료 올리기</a>에서 그 기간의 청구자료를 올리면 달마다 나옵니다.</p>`}`;
        const sc = out.querySelector('.scroll'), on = out.querySelector('tr.on'); if (sc) sc.scrollTop = was !== undefined ? was : on ? Math.max(0, on.offsetTop - 70) : sc.scrollHeight;
      };
      const tell = () => { if (picks.length > 1) { const l = plan(), need = LTC.sum(picks, (m) => (rowAt(g('cid').value, m) || {}).can || 0); form.querySelector('#cp-left').textContent = `${picks.length}달에 나눠 넣습니다. ${l.map((x) => `${nm(x.ym)} ${won(x.amount)}`).join(', ')}${need > d.amount ? `. 고른 달에서 ${won(need - d.amount)}이 남습니다.` : need < d.amount ? `. 고른 달보다 ${won(d.amount - need)} 더 받았습니다.` : ''}`; table(); return; }
        const r = g('cid').value && g('ym').value && rowAt(g('cid').value, g('ym').value); table(); form.querySelector('#cp-left').textContent = !g('cid').value ? '' : r ? `${mm(g('ym').value)} 본인부담금 ${won(r.self)}, 남은 돈 ${won(r.left)}` : g('ym').value ? `${mm(g('ym').value)}에 청구한 급여가 없습니다.` : '아래에서 급여 월을 누르세요. 고르지 않고 저장하면 수급자만 정해 둡니다.'; };
      const one = (m) => { picks = m ? [m] : []; g('ym').value = m; };
      const toggle = (m) => { if (auto) { auto = false; if (picks.includes(m)) { tell(); return; } picks = []; } picks = picks.includes(m) ? picks.filter((x) => x !== m) : picks.length && LTC.sum(picks, (y) => (rowAt(g('cid').value, y) || {}).can || 0) >= d.amount ? [m] : picks.concat(m); picks.sort(); g('ym').value = picks[0] || ''; tell(); };
      tell(); form.addEventListener('change', (e) => { if (e.target.name === 'cid') { auto = true; one(prevOf(g('cid').value)); } else if (e.target.name === 'ym') { auto = true; one(g('ym').value); } else return; tell(); });
      form.addEventListener('click', async (e) => {
        if (e.target.dataset.pick) { const [c, m] = e.target.dataset.pick.split('|'); g('cid').value = c; auto = false; one(m); tell(); }
        const tr = e.target.closest('tr[data-m]'); if (tr) toggle(tr.dataset.m); if (e.target.id === 'cp-all-m') { paidToo = !paidToo; table(); }
        if (e.target.id === 'cp-kill1') { dlg.close(); if (!(await LTC.links.ask({ title: `${d.date} ${d.name || ''} ${won(d.amount)} 입금을 지울까요?`, sections: LTC.links.pays(store.data, [d]), note: '은행 기록에는 영향이 없습니다.' }))) return; store.data.deposits = adopt().filter((x) => x.id !== id); store.save(); render(); toast('입금을 지웠습니다.'); }
        if (e.target.id === 'cp-no') { adopt(); if (d.out) { delete d.out; d.hold = true; } else { d.out = '직접 뺌'; delete d.clientId; delete d.wait; } store.save(); dlg.close(); render(); toast(d.out ? '제외했습니다. ‘할 일’에서 ‘제외’를 고르면 다시 볼 수 있습니다.' : '제외를 풀었습니다.'); }
      });
      form.addEventListener('submit', () => {
        const cid = g('cid').value, ym = g('ym').value; if (!cid) { toast('수급자를 고르세요.'); return; }
        adopt(); draft.delete(id); whos.delete(id); delete d.out; delete d.hold; delete d.also;
        if (ym) { const parts = picks.length > 1 ? plan() : [{ ym, amount: d.amount }]; parts.forEach((x) => boxOf(x.ym).pays.push(Object.assign({ id: store.id(), clientId: cid, date: d.date, amount: x.amount, name: d.name, src: 'bank', dep: d.id, by: 'hand' }, parts.length > 1 ? { sum: d.amount } : {}, d.memo ? { memo: d.memo } : {}))); store.data.deposits = store.data.deposits.filter((x) => x.id !== id); } else { d.clientId = cid; d.hold = true; }
        let n = null; if (g('twin') && g('twin').checked) { twin.forEach((x) => { x.clientId = cid; delete x.out; delete x.hold; }); n = runMatch(); }
        store.save(); dlg.close(); render(); toast(n ? `입금을 맞췄습니다. 같은 이름 ${twin.length}건은 이 수급자로 정하고 미납 월을 체크해 두었습니다. 확인하고 ‘저장’을 누르세요.` : '입금을 맞췄습니다.');
      });
    });
  }

  // 올린 통장으로 정해진 이달 가족요양 본인부담금 공제
  const kinSum = () => { const t = thisMonth(), l = [store.shiftMonth(t, -1), t].map((ym) => ((store.data.months[ym] || {}).closed ? null : LTC.kinCopay(store.data, ym) && { ym, by: Object.values(LTC.kinCopay(store.data, ym).by) })).filter(Boolean), n = (x, k) => x.by.filter((v) => v === k).length; return l.map((x) => ` ${Number(x.ym.slice(5))}월 급여의 가족요양 본인부담금: 입금 있어 공제 안 함 ${n(x, 'paid')}명, 입금 없어 공제 ${n(x, 'none')}명${n(x, 'wait') ? `, 저장하면 정해짐 ${n(x, 'wait')}명` : ''}.`).join(''); };
  /* 은행 입금내역 올리기: 달을 가리지 않고 모두 읽어 맞춘다 */
  async function readBank(file, say = toast) {
    let deps = null; const known = store.data.clients.flatMap(namesOf).filter(Boolean);
    try { const sheets = await LTC.sheet.readSheets(await file.arrayBuffer()); for (const s of sheets) { deps = C.parseDeposits(s.rows, known); if (deps) break; } } catch (err) { say(err.friendly ? err.message : '파일을 읽지 못했습니다.'); return; }
    if (!deps && LTC.up.other([file], 'client')) return;
    if (!deps) { say('거래일, 입금액, 입금자명(적요·내용) 칸을 찾지 못했습니다. ‘빈 양식 받기’의 양식으로 올려 보세요.'); return; }
    const { add, fix } = C.repair(C.fresh(deps, seenDeps()), seenDeps()), pend = adopt();
    fix.forEach(({ old, dep }) => { // 이름이 빠졌던 입금: 이름을 넣고 다시 맞춘다. 금액만 보고 맞춘 것은 풀고 새로 맞춘다
      const p = pend.find((x) => x === old); if (p) { p.name = dep.name; p.memo = dep.memo; if (p.out !== '직접 뺌') delete p.out; return; }
      const mine = (x) => x === old || (old.dep && x.dep === old.dep);
      if (old.why !== 'amount') { paidAll().forEach((x) => { if (mine(x.p)) { x.p.name = dep.name; x.p.memo = dep.memo; } }); return; }
      Object.values(store.data.months).forEach((m) => { if (m.copay && m.copay.pays) m.copay.pays = m.copay.pays.filter((x) => !mine(x)); });
      pend.push(Object.assign({ id: store.id() }, dep));
    });
    pend.push(...add.map((d) => Object.assign({ id: store.id() }, d)));
    const n = runMatch(); store.save(); render(); const kin = kinSum();
    say(`입금 ${deps.length}건을 읽었습니다. ${told(n)}.${fix.length ? ` 이름이 빠져 있던 ${fix.length}건은 이름을 채웠습니다.` : ''}${deps.length - add.length - fix.length ? ` 이미 올린 ${deps.length - add.length - fix.length}건은 건너뛰었습니다.` : ''}${kin}`);
  }

  /* 승인번호 한꺼번에 올리기: 수급자 이름과 승인번호 칸이 있는 표 */
  async function readReceipts(file, say = toast) {
    const b = boxOf(LTC.ui.ym), rows = rowsOf(LTC.ui.ym);
    let n = 0, found = false;
    try {
      const sheets = await LTC.sheet.readSheets(await file.arrayBuffer());
      sheets.forEach((s) => {
        const at = s.rows.findIndex((r) => (r || []).some((x) => /수급자|성명|이름/.test(C.flat(x))) && (r || []).some((x) => /승인번호/.test(C.flat(x))));
        if (at < 0) return;
        found = true;
        const head = s.rows[at].map(C.flat), ni = head.findIndex((x) => /수급자|성명|이름/.test(x)), ri = head.findIndex((x) => /승인번호/.test(x));
        s.rows.slice(at + 1).forEach((r) => {
          const name = String(r[ni] == null ? '' : r[ni]).replace(/\s/g, ''), no = String(r[ri] == null ? '' : r[ri]).replace(/\D/g, '');
          const hit = rows.filter((x) => x.client.name.replace(/\s/g, '') === name);
          if (hit.length === 1 && C.receiptOk(no)) { b.receipts[hit[0].id] = { no }; n += 1; }
        });
      });
    } catch (err) { say(err.friendly ? err.message : '파일을 읽지 못했습니다.'); return; }
    if (!found && LTC.up.other([file], 'client')) return;
    if (!found) { say('수급자 이름과 승인번호 칸을 찾지 못했습니다. ‘엑셀로 받기’로 받은 파일에 번호를 적어 올리세요.'); return; }
    store.save(); render(); say(`승인번호 ${n}건을 넣었습니다. 이름이 같은 수급자가 여럿이거나 9자리가 아닌 번호는 건너뜁니다.`);
  }

  function sheetOut(filled) {
    const ym = LTC.ui.ym, rows = rowsOf(ym).filter((r) => r.self > 0 || r.paid > 0);
    if (!filled) { LTC.ui.download('본인부담금_입금내역_빈양식.xlsx', LTC.sheet.writeXlsx([['거래일', '입금자명', '입금액'], ['2026-12-24', '홍길동', 150000]], '입금내역'), XLSX); return; }
    const head = ['수급자', '청구액', '입금일', '입금자명', '입금액', '미납액', '현금영수증 승인번호'];
    LTC.ui.download(`본인부담금_${ym}.xlsx`, LTC.sheet.writeXlsx([head].concat(rows.map((r) => { const last = r.pays[r.pays.length - 1] || {}; return [r.client.name, r.due, last.date || '', last.name || '', r.paid, r.left, r.receipt]; })), '본인부담금'), XLSX);
  }

  /* 인쇄: 명세서(별지 제24호서식), 입금 영수증, 청구대장, 입금대장 */
  const PAPER = [['bill', '급여비용 명세서'], ['receipt', '입금 영수증'], ['due', '청구대장'], ['paid', '입금대장']];
  function openPaper(kind, cid) {
    const P = LTC.papers, got = L.monthsWith(store.data), months = got.slice().reverse().map((m) => [m, monthLabel(m)]), of = (v) => rowsOf(v.ym).filter((r) => r.total > 0 && (!v.who || r.id === v.who));
    LTC.print.open({ title: '본인부담금 인쇄', start: { kind, ym: got.includes(LTC.ui.ym) ? LTC.ui.ym : got[got.length - 1], who: cid || '' },
      fields: (v) => [['kind', '종류', PAPER], ['ym', '급여 월', months.length ? months : [[LTC.ui.ym, monthLabel(LTC.ui.ym)]]]].concat(v.kind === 'bill' || v.kind === 'receipt' ? [['who', '수급자', [['', '전체']].concat(rowsOf(v.ym).filter((r) => r.total > 0).map((r) => [r.id, r.client.name]))]] : []),
      jobs: (v) => { const l = of(v), all = rowsOf(v.ym).filter((r) => r.total > 0); return v.kind === 'bill' ? l.map((r) => () => P.bill(r, store.data, K.today())) : v.kind === 'receipt' ? l.flatMap((r) => r.pays.map((p) => () => P.receipt(r, p, store.data))) : v.kind === 'due' ? (all.length ? [() => P.dueBook(all, v.ym, store.data)] : []) : all.some((r) => r.paid || r.fromPay) ? [() => P.paidBook(all, v.ym, store.data)] : []; },
      none: (v) => (v.kind === 'receipt' || v.kind === 'paid' ? `${monthLabel(v.ym)}분으로 받은 돈이 없습니다. 다른 달이나 수급자를 골라 주세요.` : `${monthLabel(v.ym)}에 청구한 것이 없습니다. 다른 달을 골라 주세요.`) });
  }
  let mode = Q.get('up') === 'rc' ? 'rc' : 'bank';
  const pickFile = (m) => { mode = m; const el = document.getElementById('cp-file'); el.value = ''; el.click(); };
  K.clicks({ bill: (id) => openPaper('bill', id), pay: (v) => openPay(...v.split('|')), pend: openPend, back: (v) => openBack(...v.split('|')), due: (v, b) => { if (b.tagName === 'INPUT') return; const [cid, id] = v.split('|'); LTC.notesUI.open('client', cid, 'due', id); }, stat: (v) => { f.state = f.state === v ? '' : v; render(); } },
    { 'cp-lab': () => LTC.labels.open({ title: '주소 라벨지', heads: ['수급자', '받는 분', '주소', '본인부담금'], lack: '주소가 없는', none: '이달에 청구한 분이 없습니다.', items: rowsOf(LTC.ui.ym).slice().sort((a, b) => K.byName(a.client, b.client)).map((r) => ({ id: r.id, on: r.self > 0, no: !r.client.addr, cells: [r.client.name, r.client.guardian ? `${r.client.guardian}${r.client.guardianRel ? ` (${r.client.guardianRel})` : ''}` : r.client.name, r.client.addr || '주소 없음', won(r.self)], lines: LTC.labels.address(r.client) })) }), 'cp-bank': () => pickFile('bank'), 'cp-rc': () => pickFile('rc'), 'cp-blank': () => sheetOut(false), 'cp-skip': openSkip, 'cp-kill': killChecked, 'cp-save': saveTicks, 'cp-psave': proof.confirm, 'cp-pclear': proof.clear, 'cp-auto': () => { const n = runMatch(); store.save(); render(); toast(`${told(n)}.`); }, 'cp-filled': () => sheetOut(true), 'cp-new': () => openPay(''), 'cp-paper': () => openPaper('bill', ''), 'cp-print': () => LTC.print.table({ title: side === 'over' ? '더 받은 본인부담금' : '미납 현황', left: `${K.today().replace(/-/g, '.')} 기준` }) });
  app.addEventListener('click', (e) => { const s = e.target.closest('[data-side]'); if (s) { side = s.dataset.side; render(); return; } const b = e.target.closest('[data-findin]'); if (b) openFind(b.dataset.findin); });
  app.addEventListener('change', (e) => {
    const t = e.target; if (t.dataset.due) { tick(...t.dataset.due.split('|')); return; }
    if (t.id === 'cp-all' || t.dataset.ck) {   // 줄마다, 또는 보이는 것 모두 고르기
      if (t.id === 'cp-all') { checked.clear(); if (t.checked) shown.forEach((k) => checked.add(k)); app.querySelectorAll('[data-ck]').forEach((x) => { x.checked = t.checked; }); } else if (t.checked) checked.add(t.dataset.ck); else checked.delete(t.dataset.ck);
      const all = document.getElementById('cp-all'), b = document.getElementById('cp-kill'); all.checked = !!shown.length && checked.size === shown.length; all.indeterminate = checked.size > 0 && checked.size < shown.length;
      b.disabled = !checked.size; b.textContent = `선택 삭제${checked.size ? ` ${checked.size}건` : ''}`;
    }
    if (t.id === 'cp-file' && t.files.length) {   // 여러 파일을 차례로 읽고 결과를 모아 알린다
      const files = Array.from(t.files), msgs = [];
      (async () => { for (const x of files) await (mode === 'bank' ? readBank : readReceipts)(x, (m) => msgs.push(files.length > 1 ? `[${x.name}] ${m}` : m)); toast(msgs.join(' ')); })();
    }
  });
  const calcIn = (e) => { const n = e.target.name || ''; if (n.startsWith('c-') && !e.target.closest('dialog')) { calc[n.slice(2)] = e.target.value; render(); } };
  app.addEventListener('input', (e) => { if (e.target.type === 'number') calcIn(e); }); app.addEventListener('change', (e) => { if (e.target.type !== 'number') calcIn(e); });
})();
