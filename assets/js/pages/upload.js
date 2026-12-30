/* 자료 올리기 창: 올린 파일이 무슨 자료인지, 누구 것인지, 날짜와 값을 읽어 보여 주고 확인한 것만 넣는다. 파일은 이 컴퓨터 안에서만 읽는다 */
(() => {
  const LTC = window.LTC, { store } = LTC, { app, esc, start, renderNow, toast, link, select, lazySelect } = LTC.ui, D = LTC.docread, FR = LTC.fileRead, N = LTC.notes, K = LTC.kit;
  const host = (() => { try { return window.parent !== window && window.parent.LTC && window.parent.LTC.up || null; } catch (e) { return null; } })();
  const today = K.today, FS = () => (LTC.cloud && LTC.cloud.files) || { on: false }, dot = (d) => (d ? d.replace(/-/g, '.') : '');
  const people = (who) => (who === 'staff' ? store.data.staff : store.data.clients), nameOf = (r) => (people(r.who).find((p) => p.id === r.pid) || {}).name || '';
  let step = host && host.job ? 'read' : 'wait', job = (host && host.job) || { who: '', kind: '', files: [] }, rows = [], sheets = [], hand = [], odd = [], said = '', did = [], count = [0, 0];

  /* ---------- 무슨 자료인가: 표(엑셀) ---------- */
  const HAND = {
    claims: ['claims', '', '#drop input[type=file]', '공단 청구자료', '청구자료 올리기'], nhis: ['nhis', '', '#nh-file', '공단 자료', '공단 자료 올리기'], carefor: ['carefor', '', '#cf-file', '케어포 자료', '시스템 옮겨 오기'],
    weekly: ['weekly', '', '#wk-file', '상태변화 기록', '상태변화기록'], bank: ['copay', 'v=match', '#cp-file', '은행 입금내역', '입금 맞추기'], cash: ['copay', 'up=rc', '#cp-file', '현금영수증 번호', '본인부담금'],
    clients: ['clients', 'many=1', '#dlg[open] #drop input[type=file]', '수급자 명단', '수급자 여러 명 추가'], staff: ['staff', 'many=1', '#dlg[open] #drop input[type=file]', '직원 명단', '직원 여러 명 추가'],
  };
  const some = (list, f) => list.some((s) => { try { return !!f(s.rows); } catch (e) { return false; } });
  function sheetKind(list, buf) {
    const flat = (v) => String(v == null ? '' : v).replace(/\s/g, ''), known = store.data.clients.flatMap((c) => [c.name, c.guardian]).filter(Boolean);
    try { if (N.bosu(list, store.data.staff, [], store.id)) return { note: 'staff', label: '보수교육 명단' }; } catch (e) { /* 다른 자료 */ }
    try { const b = N.eduBook(list, store.data.staff, [], store.id); if (b && b.books) return { note: 'staff', label: '교육일지', info: `${b.books}장 · 참석 직원 ${b.add}건` }; } catch (e) { /* 다른 자료 */ }
    for (const [who, col, label] of [['client', '수급자명', '수급자 기록 양식'], ['staff', '직원명', '직원 기록 양식']]) if (some(list.slice(0, 1), (r) => r.some((x) => x.some((c) => flat(c) === col) && x.some((c) => flat(c) === '종류')))) return { note: who, label };
    try { const w = LTC.weekly.parseCarefor(list); if (w && w.length) return { hand: 'weekly' }; } catch (e) { /* 다른 자료 */ }
    if (some(list, LTC.careforForms.readSheet) || some(list, (r) => LTC.careforDuty.kindOf(r)) || some(list, LTC.careforMore.kindOf) || some(list, LTC.carefor.kindOf)) return { hand: 'carefor' };
    if (some(list, (r) => (LTC.nhis.kindOf(r) || {}).kind)) return { hand: 'nhis' };
    if (some(list, (r) => { const d = LTC.claims.detect(r); return d.header >= 0 && !LTC.claims.missing(d.mapping).length; })) return { hand: 'claims' };
    if (LTC.xlsRead.isXls(buf)) { try { if (LTC.statements.parse(LTC.statements.readXls(buf)).length) return { hand: 'claims' }; } catch (e) { /* 다른 자료 */ } }
    if (some(list, (r) => r.slice(0, 15).some((x) => x.some((c) => /승인번호/.test(flat(c))) && x.some((c) => /수급자|성명|이름/.test(flat(c)))))) return { hand: 'cash' };
    if (some(list, (r) => (LTC.copay.parseDeposits(r, known) || []).length)) return { hand: 'bank' };
    if (some(list, (r) => LTC.weekly.parseExport(r, LTC.weekly.weekOf(today())))) return { hand: 'weekly' };
    if (list.length && list.every((s) => LTC.sheet.isPaper(s.rows))) return null; // 일지·평가 서식에도 이름 칸이 있어 명단으로 잘못 읽히지 않게 한다
    const score = (d, own) => (d.header < 0 ? 0 : d.mapping.filter((m) => own.includes(m)).length), most = (f) => Math.max(0, ...list.map((s) => { try { return f(s.rows); } catch (e) { return 0; } }));
    const c = most((r) => score(LTC.clientImport.detect(r), ['tail', 'grade', 'copay'])), s = most((r) => score(LTC.staffImport.detect(r), ['job', 'join', 'hourly', 'monthly', 'bank', 'account', 'payType', 'template', 'slipPhone', 'weekly']));
    if (c || s) return { hand: c > s || (c === s && job.who !== 'staff') ? 'clients' : 'staff' };
    return null;
  }

  /* ---------- 무슨 자료인가: 서류(PDF·사진·한글·워드) ---------- */
  const TITLES = Object.values(D.KINDS).flat().flatMap((k) => k.titles), good = (t) => { const b = D.flat(t); return TITLES.some((x) => b.includes(x)); };
  const opt = (who, ocr, force) => ({ who, people: people(who), staff: store.data.staff, today: today(), owner: (store.data.org || {}).owner || '', ocr, force });
  const points = (r, who) => (r.kind ? (r.ask.includes('kind?') ? 1 : 3) : 0) + (r.pid ? (r.by === 'no' ? 4 : r.by === 'tag' ? 2.5 : 1.5) : 0) - (r.other ? 2.5 : 0) + (job.who === who ? 0.5 : 0);
  // 수급자 자료와 직원 자료로 각각 읽어 보고 더 맞는 쪽을 쓴다. 올린 단추는 비슷할 때만 참고한다
  function best(text, name, ocr) {
    const l = ['client', 'staff'].map((who) => { const r = D.read(text, name, opt(who, ocr)); return Object.assign(r, { who, pt: points(r, who) }); }).sort((a, b) => b.pt - a.pt), r = l[0];
    if (!r.kind && job.kind && job.who) { const f = D.read(text, name, opt(job.who, ocr, job.kind)); f.ask.push('kind?'); return Object.assign(f, { who: job.who }); }
    return r;
  }
  const clear = (r) => !r.ask.length && r.pid && r.date && r.kind;
  function add(text, item, ocr, span) {
    const r = best(text, item.name, ocr); if (!r.who) r.who = job.who || 'client';
    Object.assign(r, { id: store.id(), name: item.name, item, text, span, ocr, etc: '' }); if (!r.kind) r.kind = 'etc';
    r.sure = !!clear(r); r.on = r.sure && state(r) !== 'same'; rows.push(r);
  }
  async function paper(item) {
    const got = await FR.read(item, good); const all = got.pages.join('\n');
    if (got.bad || !all.replace(/\s/g, '')) { rows.push({ id: store.id(), name: item.name, item, text: '', who: job.who || 'client', kind: job.kind || 'etc', pid: '', many: [], date: '', from: '', until: '', v: {}, ask: ['blank'], etc: '', sure: false, on: false }); guess(rows[rows.length - 1]); return; }
    const book = [{ name: item.name, rows: N.eduText(all) }]; let b = null; try { b = N.eduBook(book, store.data.staff, [], store.id); } catch (e) { b = null; }
    if (b && b.add) { sheets.push({ note: 'staff', label: '교육일지', info: `참석 직원 ${b.add}건`, name: item.name, book, on: true }); return; }
    const who = best(all, item.name, got.ocr).who || job.who || 'client', parts = got.pages.length > 1 ? D.split(got.pages, item.name, opt(who, got.ocr)) : [{ from: 1, to: 1, text: all }];
    parts.forEach((p) => add(p.text, item, got.ocr, parts.length > 1 ? (p.from === p.to ? `${p.from}쪽` : `${p.from}~${p.to}쪽`) : ''));
    if (got.cut) odd.push(`${item.name}: ${got.cut}쪽 가운데 앞의 40쪽까지만 읽었습니다.`);
  }
  // 글자를 읽지 못한 파일은 파일 이름에서만 찾는다
  function guess(r) { const g = best('', r.name, false); if (g.kind || g.pid) Object.assign(r, { who: g.who, kind: g.kind || r.kind, pid: g.pid || '', many: g.many, date: g.date, v: g.v }); }

  async function read() {
    const { items, bad } = await FR.list(job.files); bad.forEach((n) => odd.push(`${n}: 읽을 수 없는 파일입니다.`)); count = [0, items.length]; renderNow();
    const tick = () => { count[0] += 1; const el = document.getElementById('up-n'); if (el) el.textContent = `${count[0]} / ${count[1]}`; };
    const one = async (item) => {
      try {
        if (!FR.isSheet(item.name)) { await paper(item); return; }
        const blob = await item.blob(), buf = await blob.arrayBuffer(); let list = null; try { list = (await LTC.sheet.readSheets(buf)).filter((s) => s.rows.length); } catch (e) { list = null; }
        const file = new File([blob], item.name), hit = list || LTC.xlsRead.isXls(buf) ? sheetKind(list || [], buf) : null;
        if (hit && hit.hand) { const g = hand.find((x) => x.id === hit.hand), h = HAND[hit.hand]; if (g) g.files.push(file); else hand.push({ id: hit.hand, page: h[0], q: h[1], sel: h[2], label: h[3], to: h[4], files: [file] }); return; }
        if (hit) { sheets.push(Object.assign(hit, { name: item.name, file, on: true })); return; }
        if (list && list.length) add(list.map((s) => s.rows.map((r) => r.filter((v) => v !== '' && v != null).join(' ')).join('\n')).join('\n'), item, false, ''); else odd.push(`${item.name}: 읽지 못했습니다. 암호가 걸려 있으면 풀어서 올려 주세요.`);
      } catch (e) { odd.push(`${item.name}: 읽지 못했습니다.`); } finally { tick(); }
    };
    let at = 0; await Promise.all(Array.from({ length: FR.lanes() }, async () => { while (at < items.length) { const i = at; at += 1; await one(items[i]); } })); FR.stop();
    if (host) host.queue(hand);
    if (!rows.length && !sheets.length && hand.length === 1 && !odd.length && host) { host.go(0); return; } // 한 가지 표만 올렸으면 바로 그 화면으로
    rows.sort((a, b) => a.sure - b.sure); step = rows.length || sheets.length ? 'check' : 'done'; renderNow();
  }

  /* ---------- 확인 ---------- */
  const WHY = { kind: '자료 종류를 찾지 못했습니다', 'kind?': '자료 종류를 확인하세요', who: '누구 것인지 찾지 못했습니다', 'who-many': '같은 이름이 여럿입니다', 'who?': '사람을 확인하세요', date: '날짜를 찾지 못했습니다', 'date?': '날짜를 확인하세요', edu: '과목을 확인하세요', result: '결과를 확인하세요', svc: '요양·목욕을 고르세요', until: '유효기간을 확인하세요', blank: '글자를 읽지 못했습니다' };
  const kindSel = (r) => `<select data-r="kind" aria-label="자료 종류">${[['client', '수급자 자료'], ['staff', '직원 자료']].map(([w, l]) => `<optgroup label="${l}">${D.KINDS[w].concat(D.ETC).map((k) => `<option value="${w}:${k.id}"${r.who === w && r.kind === k.id ? ' selected' : ''}>${esc(k.label)}</option>`).join('')}</optgroup>`).join('')}</select>`;
  const lists = {}, whoSel = (r) => { const l = lists[r.who] = lists[r.who] || [['', '고르기']].concat(people(r.who).filter((p) => p.name).sort(K.byName).map((p) => [p.id, `${p.name}${r.who === 'staff' ? (p.leave ? ' (퇴사)' : '') : ((p.flow || {}).end || {}).date ? ' (종결)' : ''}`])), many = (r.many || []).length > 1 ? [['', '고르기']].concat(r.many.map((id) => people(r.who).find((p) => p.id === id)).filter(Boolean).map((p) => [p.id, `${p.name} ${(p.no || p.birth || p.join || '').slice(0, 11)}`])) : null;
    return many ? select(many, r.pid, { 'data-r': 'pid', 'aria-label': '누구', class: r.pid ? null : 'need' }) : lazySelect(`up-${r.who}`, l, r.pid, { 'data-r': 'pid', 'aria-label': '누구', class: r.pid ? null : 'need' }); };
  const state = (r) => { if (!r.pid || !r.date) return ''; try { const t = D.target(store.data, r), has = (x) => x && [x.file].concat(x.more || []).some((f) => f && f.name === r.name); return !t.old ? 'new' : has(t.old) ? 'same' : 'file'; } catch (e) { return ''; } };
  const F = (label, html) => `<label class="up-f"><span>${label}</span>${html}</label>`, V = (r, k, l, need) => select([['', '–']].concat(l), r.v[k] || '', { 'data-v': k, class: need ? 'need' : null }), T = (r, k, ph) => `<input type="text" data-v="${k}" value="${esc(r.v[k] || '')}" placeholder="${esc(ph || '')}">`, dateIn = (k, v, cls) => `<input type="date" data-r="${k}" value="${esc(v || '')}"${cls ? ` class="${cls}"` : ''}>`;
  const pairs = (l) => l.map((x) => [x, x]);
  function detail(r) {
    const k = D.kindOf(r.who, r.kind) || D.ETC, Ty = k.type ? N.TYPES[k.type] : null, out = [];
    if (k.id === 'etc') out.push(F('서류 이름', `<input type="text" data-r="etc" value="${esc(r.etc)}" placeholder="예: 통화 녹취록">`));
    if (Ty && Ty.score) out.push(F('점수', `<input type="number" data-v="score" min="${Ty.score[0]}" max="${Ty.score[1]}" value="${esc(r.v.score || '')}">`));
    if (Ty && Ty.kinds && k.type !== 'guide') out.push(F(k.type === 'edu' ? '과목' : '구분', V(r, 'kind', pairs(Ty.kinds))));
    if (Ty && Ty.results) out.push(F('결과', V(r, 'result', pairs(Ty.results), r.ask.includes('result') && !r.v.result)));
    if (Ty && Ty.methods) out.push(F('방법', V(r, 'method', pairs(Ty.methods))));
    if (k.type === 'cert') out.push(F('번호', T(r, 'to')), F('발급기관', T(r, 'text')));
    if (k.span) out.push(F('기간', `${dateIn('from', r.from)}<i>~</i>${dateIn('until', r.until)}`));
    if (k.info) { out.push(F('등급', V(r, 'grade', LTC.GRADES.map((g) => [g.id, g.label]))), F('본인부담', V(r, 'copay', Object.entries(LTC.COPAY).map(([id, c]) => [id, `${c.home}%`]))));
      const c = people('client').find((p) => p.id === r.pid), L = { no: '인정번호', grade: '등급', copay: '본인부담', certFrom: '유효기간 시작', certTo: '유효기간 끝' }, S = (f, v) => (!v ? '없음' : f === 'grade' ? (LTC.GRADES.find((g) => g.id === v) || {}).label : f === 'copay' ? `${(LTC.COPAY[v] || {}).home}%` : /^cert/.test(f) ? dot(v) : v), chg = D.infoOf(c, r); if (chg.length) out.push(`<p class="up-chg"><b>수급자 정보가 바뀝니다</b> ${chg.map(([f, a, b]) => `${L[f]} ${esc(S(f, a))} → <b>${esc(S(f, b))}</b>`).join(' · ')}</p>`); }
    if (['consult', 'talk', 'duty', 'review'].includes(k.type)) out.push(`<label class="up-f wide"><span>내용</span><textarea data-v="text" rows="2">${esc(r.v.text || '')}</textarea></label>`);
    if (k.type === 'need' && r.v.areas) out.push(`<p class="up-chg">읽은 영역 ${Object.keys(r.v.areas).length}가지: ${esc(Object.keys(r.v.areas).join(', '))}</p>`);
    return out.join('');
  }
  function rowHtml(r) {
    const st = state(r), ask = r.ask.map((a) => WHY[a]).filter(Boolean);
    return `<tr data-id="${r.id}"${r.on ? '' : ' class="off"'}><td><input type="checkbox" data-r="on"${r.on ? ' checked' : ''} aria-label="${esc(r.name)} 넣기"></td>
      <td class="l up-file"><b title="${esc(r.name)}">${esc(r.name)}</b>${r.span ? ` <small>${r.span}</small>` : ''}${!r.done && ask.length ? `<ul>${ask.map((a) => `<li>${a}</li>`).join('')}</ul>` : ''}${r.text ? `<details><summary>읽은 글</summary><pre>${esc(r.text.slice(0, 4000))}</pre></details>` : ''}</td>
      <td>${kindSel(r)}<small class="up-to">${st === 'same' ? '이미 넣은 파일입니다' : st === 'file' ? '있는 기록에 파일을 붙입니다' : ''}</small></td><td>${whoSel(r)}</td><td>${dateIn('date', r.date, r.date ? '' : 'need')}</td><td class="l"><div class="up-d">${detail(r)}</div></td></tr>`;
  }
  const table = (l) => `<div class="scroll"><table class="bd v2 up-t" data-nosort><colgroup><col style="width:44px"><col style="width:21%"><col style="width:178px"><col style="width:150px"><col style="width:150px"><col></colgroup><thead><tr><th scope="col">넣기</th><th scope="col">파일</th><th scope="col">자료</th><th scope="col">누구</th><th scope="col">날짜</th><th scope="col">읽은 내용</th></tr></thead><tbody>${l.map(rowHtml).join('')}</tbody></table></div>`;
  const nOn = () => rows.filter((r) => r.on).length + sheets.filter((s) => s.on).length;
  const later = () => (hand.length ? `<section class="up-later"><h3>다른 화면에서 이어서 넣을 자료</h3><p class="hint">표로 된 자료는 그 화면에서 미리 보고 넣습니다. 누르면 이 창에서 바로 이어집니다.</p><div class="actions">${hand.map((h, i) => `<button type="button" class="btn" data-hand="${i}">${esc(h.label)} ${h.files.length}개 → ${esc(h.to)}</button>`).join('')}</div></section>` : '');
  const oddHtml = () => (odd.length ? `<ul class="cl-todo">${odd.map((x) => `<li class="warn">${esc(x)}</li>`).join('')}</ul>` : '');

  const VIEW = {
    wait: () => `<label class="up-drop btn main">자료 고르기<input type="file" class="sr" id="up-file" data-zip="own" multiple></label>`,
    read: () => `<div class="up-read" role="status"><b>자료를 읽는 중입니다 <span id="up-n">${count[0]} / ${count[1]}</span></b><p class="hint">사진과 스캔한 서류는 글자를 하나씩 읽어 조금 더 걸립니다. 파일은 이 컴퓨터 안에서만 읽습니다.</p></div>`,
    check() {
      const bad = rows.filter((r) => !r.sure), ok = rows.filter((r) => r.sure);
      return `${oddHtml()}${FS().on ? '' : '<p class="notice warn">로그인하지 않아 파일 원본은 저장하지 않고, 읽은 내용만 넣습니다.</p>'}
        ${sheets.length ? `<section><h3>표·일지 ${sheets.length}개</h3><ul class="up-sheets">${sheets.map((s, i) => `<li><label class="check"><input type="checkbox" data-sheet="${i}"${s.on ? ' checked' : ''}> <b>${esc(s.label)}</b> ${esc(s.name)}${s.info ? ` <span class="hint">${esc(s.info)}</span>` : ''}</label></li>`).join('')}</ul></section>` : ''}
        ${bad.length ? `<section><h3>확인할 것 ${bad.length}건</h3><p class="hint">빨간 칸을 채우면 넣기에 체크됩니다. 그대로 두면 넣지 않습니다.</p>${table(bad)}</section>` : ''}
        ${ok.length ? `<section><h3>찾은 것 ${ok.length}건</h3>${table(ok)}</section>` : ''}${later()}
        <div class="up-foot"><button type="button" class="btn main" id="up-save"${nOn() ? '' : ' disabled'}>${nOn()}건 넣기</button></div>`;
    },
    done: () => `${said ? `<p class="up-said">${esc(said)}</p>` : ''}${oddHtml()}${did.length ? `<div class="scroll"><table class="bd v2 up-t" data-nosort><thead><tr><th scope="col">이름</th><th scope="col">자료</th><th scope="col">날짜</th><th scope="col">한 일</th><th scope="col">파일</th><th scope="col">들어간 곳</th></tr></thead><tbody>${did.map((d) => `<tr><td>${esc(d.name)}</td><td>${esc(d.kind)}</td><td>${dot(d.date)}</td><td>${d.what}</td><td>${d.file}</td><td><a href="${link(d.to)}" target="_top">보기</a></td></tr>`).join('')}</tbody></table></div>` : !said && !hand.length ? '<p class="hint">넣은 자료가 없습니다.</p>' : ''}${later()}`,
  };
  start(() => { app.innerHTML = `<h1 class="up-h">${{ wait: '자료 올리기', read: '자료 올리기', check: '읽은 내용을 확인하고 넣으세요', done: did.length || said ? '넣었습니다' : '자료 올리기' }[step]}</h1>${VIEW[step]()}<dialog id="dlg" aria-labelledby="dlg-title"></dialog>`; });

  /* ---------- 고치기 ---------- */
  const rowOf = (el) => { const tr = el.closest('tr[data-id]'); return tr && rows.find((r) => r.id === tr.dataset.id); };
  function redraw(r) { const tr = app.querySelector(`tr[data-id="${r.id}"]`), box = document.createElement('tbody'); box.innerHTML = rowHtml(r); tr.replaceWith(box.firstElementChild); tally(); }
  const tally = () => { const b = document.getElementById('up-save'); if (b) { b.disabled = !nOn(); b.textContent = `${nOn()}건 넣기`; } };
  const full = (r) => r.pid && r.date && r.date <= today() && r.kind && (r.kind !== 'etc' || r.etc.trim()) && (!['edu', 'cert'].includes(r.kind) || r.v.kind);
  app.addEventListener('change', (e) => {
    const t = e.target, d = t.dataset;
    if (t.id === 'up-file') { job.files = Array.from(t.files); if (job.files.length) { step = 'read'; renderNow(); read(); } return; }
    if (d.sheet !== undefined) { sheets[Number(d.sheet)].on = t.checked; tally(); return; }
    const r = rowOf(t); if (!r) return;
    if (d.r === 'on') { if (t.checked && !full(r)) { t.checked = false; toast(!r.pid ? '누구 자료인지 고르세요.' : !r.date ? '날짜를 넣으세요.' : r.kind === 'etc' ? '서류 이름을 넣으세요.' : r.date > today() ? '앞날의 날짜는 넣을 수 없습니다.' : '과목이나 구분을 고르세요.'); return; } r.on = t.checked; t.closest('tr').classList.toggle('off', !r.on); tally(); return; }
    if (d.r === 'kind') { const [who, kind] = t.value.split(':'), pid = who === r.who ? r.pid : '', x = D.read(r.text, r.name, opt(who, r.ocr, kind)); Object.assign(r, { who, kind, pid: pid || x.pid, many: x.many, date: r.date || x.date, from: x.from, until: x.until, v: x.v, ask: [] }); }
    else if (d.r) r[d.r] = t.value; else if (d.v) { if (t.value === '') delete r.v[d.v]; else r.v[d.v] = t.value; }
    r.done = true; r.on = !!full(r) && state(r) !== 'same'; redraw(r);
  });

  /* ---------- 넣기 ---------- */
  const TAB = { client: { doc: 'start', fall: 'assess', sore: 'assess', cog: 'assess', need: 'assess', plan: 'assess', review: 'assess', consult: 'case', duty: 'case', guide: 'start' }, staff: { doc: 'docs', edu: 'edu', health: 'edu', cert: 'docs', talk: 'talk' } };
  // 파일을 올리는 사이 서버 자료로 바뀌었으면 새 자료의 같은 기록에 파일을 적는다
  function keep({ r, a }) {
    const b = a.box, k = D.kindOf(r.who, r.kind), at = k.to === 'note' ? (store.data[r.who === 'staff' ? 'snotes' : 'notes'] || []).find((x) => x.id === b.id) : ((people(r.who).find((p) => p.id === r.pid) || {}).docs || []).find((x) => x.id === b.id);
    if (at && at !== b) { at.file = b.file; if (b.more) at.more = b.more; }
  }
  async function save(btn) {
    const use = rows.filter((r) => r.on && full(r)), sh = sheets.filter((s) => s.on); if (!use.length && !sh.length) return;
    btn.disabled = true; if (host) host.busy = true; const lines = [];
    try {
      for (const who of ['client', 'staff']) { const l = sh.filter((s) => s.note === who && s.file).map((s) => s.file); if (l.length) { const w = await LTC.noteUp(who, () => {}).upload(l, true); if (w) lines.push(w); } }
      const before = JSON.stringify(store.data), books = sh.filter((s) => s.book); let bn = 0;
      books.forEach((s) => { const b = N.eduBook(s.book, store.data.staff, store.data.snotes || [], store.id); if (b) { store.data.snotes = b.list; bn += b.add + b.fill + b.cert; } }); if (bn) lines.push(`교육일지 ${books.length}장에서 ${bn}건을 넣었습니다.`);
      const made = use.map((r) => { const a = D.apply(store.data, r, today(), store.id); return a ? { r, a } : null; }).filter(Boolean);
      if (store.save() === false) { store.replaceAll(JSON.parse(before)); toast('저장하지 못했습니다. 아무것도 넣지 않았습니다.'); btn.disabled = false; return; }
      const up = FS().on ? made.filter((m) => m.a.act !== 'same' && m.a.box) : []; let n = 0, at = 0;
      if (up.length) { btn.textContent = `파일 저장 0 / ${up.length}`; LTC.notesUI.attach.add = true;
        await Promise.all([0, 1, 2].map(async () => { while (at < up.length) { const m = up[at]; at += 1; try { m.filed = await LTC.notesUI.attach(m.r.who === 'staff' ? 'staff' : 'client', m.a.box, m.r.name, await m.r.item.blob()); if (m.filed) { m.a.seal(); keep(m); } } catch (e) { m.filed = false; } n += 1; btn.textContent = `파일 저장 ${n} / ${up.length}`; } }));
        LTC.notesUI.attach.add = false; store.save(); }
      did = made.map(({ r, a, filed }) => { const k = D.kindOf(r.who, r.kind); return { name: nameOf(r), kind: k.id === 'etc' ? r.etc : k.label, date: r.date, what: a.act === 'new' ? '새로 넣음' : a.act === 'file' ? '있는 기록에 붙임' : '이미 있음', file: a.act === 'same' ? '있음' : filed ? '저장함' : FS().on ? '<span class="pill err">저장 못 함</span>' : '저장 안 함', to: `${r.who === 'staff' ? 'staff' : 'clients'}?sel=${encodeURIComponent(r.pid)}&tab=${TAB[r.who][k.type || 'doc'] || 'base'}` }; });
      const lost = made.filter((m) => m.a.act !== 'same' && !m.filed).length; if (FS().on && lost) lines.push(`파일 ${lost}개는 서버에 저장하지 못했습니다(하나에 20MB까지).`);
      if (did.length) lines.unshift(`${did.length}건을 넣었습니다.`); said = lines.join(' '); step = 'done'; renderNow();
    } finally { if (host) host.busy = false; }
  }
  app.addEventListener('click', (e) => { const h = e.target.closest('[data-hand]'); if (e.target.id === 'up-save') save(e.target); else if (h) { const i = Number(h.dataset.hand); if (host) host.go(i); } });
  if (step === 'read') read();
})();
