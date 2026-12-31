/* 자료 올리기 창: 올린 파일이 무슨 자료인지, 누구 것인지, 날짜와 값을 읽어 보여 주고 확인한 것만 넣는다. 파일은 이 컴퓨터 안에서만 읽는다 */
(() => {
  const LTC = window.LTC, { store } = LTC, { app, esc, start, renderNow, toast, link, select, lazySelect } = LTC.ui, Q = LTC.equip, D = LTC.docread, FR = LTC.fileRead, N = LTC.notes, K = LTC.kit;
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
    const own = [['client', '수급자명', '수급자 기록 양식'], ['staff', '직원명', '직원 기록 양식']].find(([, col]) => some(list.slice(0, 1), (r) => r.some((x) => x.some((c) => flat(c) === col) && x.some((c) => flat(c) === '종류')))); if (own) return { note: own[0], label: own[2] };   // 우리 프로그램에서 받은 기록 엑셀
    const top = list.slice(0, 1).flatMap((s) => s.rows.slice(0, 4).map((r) => (r || []).map(flat).join(''))).join('|');
    if (/평가사전준비자료/.test(top)) return { odd: '평가 사전 준비자료는 다른 자료로 만든 표라 넣지 않습니다. 수급자목록이나 직원목록 파일을 올리세요' };
    if (/표준약관|신청서\||통지문|인계인수/.test(`${top}|`)) return null;   // 사람 이름 칸이 있는 서식. 명단이 아니라 서류로 읽는다
    try { if (N.bosu(list, store.data.staff, [], store.id)) return { note: 'staff', label: '보수교육 명단' }; } catch (e) { /* 다른 자료 */ }
    try { const b = N.eduBook(list, store.data.staff, [], store.id); if (b && b.books) return { note: 'staff', label: '교육일지', info: `${b.books}장 · 참석 직원 ${b.add}건` }; } catch (e) { /* 다른 자료 */ }
    try { const w = LTC.weekly.parseCarefor(list); if (w && w.length) return { hand: 'weekly' }; } catch (e) { /* 다른 자료 */ }
    if (some(list, LTC.careforForms.readSheet) || some(list, (r) => LTC.careforDuty.kindOf(r)) || some(list, LTC.careforMore.kindOf) || some(list, LTC.carefor.kindOf)) return { hand: 'carefor' };
    if (some(list, (r) => (LTC.nhis.kindOf(r) || {}).kind)) return { hand: 'nhis' };
    if (some(list, (r) => { const d = LTC.claims.detect(r); return d.header >= 0 && !LTC.claims.missing(d.mapping).length; })) return { hand: 'claims' };
    if (LTC.xlsRead.isXls(buf)) { try { if (LTC.statements.parse(LTC.statements.readXls(buf)).length) return { hand: 'claims' }; } catch (e) { /* 다른 자료 */ } }
    for (const s of list) { const h = LTC.nhis.kindOf(s.rows); if (h && h.other) return { odd: h.other }; }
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
  const alts = new Map(); // 읽은 글 → 같은 쪽을 한 번 더 읽은 글
  const opt = (who, ocr, force, text) => ({ alt: alts.get(text) || '', who, people: people(who), staff: store.data.staff, today: today(), owner: (store.data.org || {}).owner || '', ocr, force });
  const points = (r, who) => (r.kind ? (r.ask.includes('kind?') ? 1 : 3) : 0) + (r.pid ? (r.by === 'no' ? 4 : r.by === 'tag' ? 2.5 : 1.5) : 0) - (r.other ? 2.5 : 0) + (job.who === who ? 0.5 : 0);
  // 수급자 자료와 직원 자료로 각각 읽어 보고 더 맞는 쪽을 쓴다. 올린 단추는 비슷할 때만 참고한다
  function best(text, name, ocr) {
    const l = (job.pid ? [job.who] : ['client', 'staff']).map((who) => { const r = D.read(text, name, opt(who, ocr, '', text)); return Object.assign(r, { who, pt: points(r, who) }); }).sort((a, b) => b.pt - a.pt), r = l[0];
    if (!r.kind && job.kind && job.who) { const f = D.read(text, name, opt(job.who, ocr, job.kind, text)); f.ask.push('kind?'); return Object.assign(f, { who: job.who }); }
    return r;
  }
  const clear = (r) => !r.ask.length && r.pid && r.date && r.kind;
  function add(text, item, ocr, span) {
    const r = best(text, item.name, ocr); if (!r.who) r.who = job.who || 'client';
    mine(r); Object.assign(r, { id: store.id(), name: item.name, item, text, span, ocr, etc: '' }); if (!r.kind) r.kind = 'etc';
    r.sure = !!clear(r); r.on = r.sure && state(r) !== 'same'; rows.push(r);
  }
  // 서류 줄에서 올렸으면 그 사람으로 둔다. 서류에서 다른 사람으로 읽혔으면 정하지 않고 묻는다
  function mine(r) {
    if (!job.pid || r.who !== job.who) return; r.ask = r.ask.filter((a) => !['who', 'who?', 'who-many'].includes(a));
    if (!r.pid) { r.ask.push((r.many || []).includes(job.pid) ? 'who?' : 'who-none'); r.pid = job.pid; r.many = []; } else if (r.pid !== job.pid) { r.many = [job.pid, r.pid]; r.pid = ''; r.ask.push('who-other'); }
    if (r.kind && r.kind !== job.kind) r.ask.push('kind-other');
  }
  async function paper(item) {
    const got = await FR.read(item, good); const all = got.pages.join('\n');
    if (got.bad || !all.replace(/\s/g, '')) { rows.push({ id: store.id(), name: item.name, item, text: '', who: job.who || 'client', kind: job.kind || 'etc', pid: '', many: [], date: '', from: '', until: '', v: {}, ask: ['blank'], etc: '', sure: false, on: false }); guess(rows[rows.length - 1]); mine(rows[rows.length - 1]); return; }
    const book = [{ name: item.name, rows: N.eduText(all) }]; let b = null; try { b = N.eduBook(book, store.data.staff, [], store.id); } catch (e) { b = null; }
    if (b && b.add) { sheets.push({ note: 'staff', label: '교육일지', info: `참석 직원 ${b.add}건`, name: item.name, book, on: true }); return; }
    const who = best(all, item.name, got.ocr).who || job.who || 'client', parts = got.pages.length > 1 ? D.split(got.pages, item.name, opt(who, got.ocr)) : [{ from: 1, to: 1, text: all }];
    if (got.alts) parts.forEach((p) => alts.set(p.text, got.alts.slice(p.from - 1, p.to).filter(Boolean).join('\n')));
    parts.forEach((p) => add(p.text, item, got.ocr, parts.length > 1 ? (p.from === p.to ? `${p.from}쪽` : `${p.from}~${p.to}쪽`) : ''));
    if (got.cut) odd.push(`${item.name}: ${got.cut}쪽 가운데 앞의 40쪽까지만 읽었습니다.`);
  }
  // 글자를 읽지 못한 파일은 파일 이름에서만 찾는다
  function guess(r) { const g = best('', r.name, false); if (g.kind || g.pid) Object.assign(r, { who: g.who, kind: g.kind || r.kind, pid: g.pid || '', many: g.many, date: g.date, v: g.v }); }

  async function read() {
    /* 서명 파일은 사람마다 보관하는 창으로 */
    if (LTC.signsUI && job.files.length) { const s = await LTC.signsUI.split(job.files); if (s.signs.length) { LTC.signsUI.open(s.signs, () => LTC.ui.render()); job.files = s.rest; if (!s.rest.length) { step = 'wait'; renderNow(); return; } } }
    /* 이름_서류_날짜로 된 첨부서류가 여럿이면 글자를 읽지 않고 이름으로 나눠 넣는다 */
    if (LTC.attachUI && job.files.length) { const s = await LTC.attachUI.split(job.files, 10); if (s.pack.length) { LTC.attachUI.open(s.pack, s.odd, () => LTC.ui.render()); job.files = s.rest; if (!s.rest.length) { step = 'wait'; renderNow(); return; } } }
    const { items, bad } = await FR.list(job.files); bad.forEach((n) => odd.push(`${n}: 읽을 수 없는 파일입니다.`)); count = [0, items.length]; renderNow();
    const tick = () => { count[0] += 1; const el = document.getElementById('up-n'); if (el) el.textContent = `${count[0]} / ${count[1]}`; };
    const one = async (item) => {
      try {
        if (!FR.isSheet(item.name)) { await paper(item); return; }
        const blob = await item.blob(), buf = await blob.arrayBuffer(); let list = null; try { list = (await LTC.sheet.readSheets(buf)).filter((s) => s.rows.length); } catch (e) { list = null; }
        const file = new File([blob], item.name), hit = list || LTC.xlsRead.isXls(buf) ? sheetKind(list || [], buf) : null;
        if (hit && hit.hand) { const g = hand.find((x) => x.id === hit.hand), h = HAND[hit.hand]; if (g) g.files.push(file); else hand.push({ id: hit.hand, page: h[0], q: h[1], sel: h[2], label: h[3], to: h[4], files: [file] }); return; }
        if (hit && hit.odd) { odd.push(`${item.name}: ${hit.odd}.`); return; }
        if (hit) { sheets.push(Object.assign(hit, { name: item.name, file, on: true })); return; }
        if (list && list.length) add(list.map((s) => s.rows.map((r) => r.filter((v) => v !== '' && v != null).join(' ')).join('\n')).join('\n'), item, false, ''); else odd.push(`${item.name}: 읽지 못했습니다. 암호가 걸려 있으면 풀어서 올려 주세요.`);
      } catch (e) { odd.push(`${item.name}: 읽지 못했습니다.`); } finally { tick(); }
    };
    let at = 0; await Promise.all(Array.from({ length: FR.lanes() }, async () => { while (at < items.length) { const i = at; at += 1; await one(items[i]); } })); FR.stop();
    if (host) host.queue(hand);
    if (!rows.length && !sheets.length && hand.length === 1 && !odd.length && host) { host.go(0); return; } // 한 가지 표만 올렸으면 바로 그 화면으로
    rows.sort((a, b) => a.sure - b.sure); if (job.pid || rows.length <= 3) rows.forEach((r) => { r.big = twoUp(r); }); step = rows.length || sheets.length ? 'check' : 'done'; renderNow();
  }

  /* ---------- 확인 ---------- */
  const WHY = { kind: '자료 종류를 찾지 못했습니다', 'kind?': '자료 종류를 확인하세요', who: '누구 것인지 찾지 못했습니다', 'who-many': '같은 이름이 여럿입니다', 'who?': '사람을 확인하세요', date: '날짜를 찾지 못했습니다', 'date?': '날짜를 확인하세요', edu: '과목을 확인하세요', result: '결과를 확인하세요', svc: '요양·목욕을 고르세요', until: '유효기간을 확인하세요', blank: '글자를 읽지 못했습니다', 'who-none': '서류에서 이름을 찾지 못했습니다. 이분 서류가 맞는지 보세요', 'who-other': '서류의 이름이 고른 분과 다릅니다. 누구 것인지 고르세요', 'kind-other': '누른 줄과 다른 서류로 읽었습니다', items: '읽지 못한 품목이 있습니다', limits: '적용구간을 확인하세요', look: '사진에서 읽었습니다. 품목이 원본과 맞는지 보세요' };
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
      const c = people('client').find((p) => p.id === r.pid), L = { no: '인정번호', issueNo: '발행번호', seqNo: '시퀀스 번호', grade: '등급', copay: '본인부담', certFrom: '유효기간 시작', certTo: '유효기간 끝' }, S = (f, v) => (!v ? '없음' : f === 'grade' ? (LTC.GRADES.find((g) => g.id === v) || {}).label : f === 'copay' ? `${(LTC.COPAY[v] || {}).home}%` : /^cert/.test(f) ? dot(v) : v), chg = D.infoOf(c, r); if (chg.length) out.push(`<p class="up-chg"><b>수급자 정보가 바뀝니다</b> ${chg.map(([f, a, b]) => `${L[f]} ${esc(S(f, a))} → <b>${b ? esc(S(f, b)) : '비움'}</b>`).join(' · ')}</p>`); }
    if (['consult', 'talk', 'duty', 'review'].includes(k.type)) out.push(`<label class="up-f wide"><span>내용</span><textarea data-v="text" rows="2">${esc(r.v.text || '')}</textarea></label>`);
    if (k.type === 'need' && r.v.areas) out.push(`<p class="up-chg">읽은 영역 ${Object.keys(r.v.areas).length}가지: ${esc(Object.keys(r.v.areas).join(', '))}</p>`);
    return out.join('');
  }
  function rowHtml(r) {
    const st = state(r), ask = r.ask.map((a) => WHY[a]).filter(Boolean);
    return `<tr data-id="${r.id}"${r.on ? '' : ' class="off"'}><td><input type="checkbox" data-r="on"${r.on ? ' checked' : ''} aria-label="${esc(r.name)} 넣기"></td>
      <td class="l up-file"><b title="${esc(r.name)}">${esc(r.name)}</b>${r.span ? ` <small>${r.span}</small>` : ''}${!r.done && ask.length ? `<ul>${ask.map((a) => `<li>${a}</li>`).join('')}</ul>` : ''}${r.text ? `<details><summary>읽은 글</summary><pre>${esc(r.text.slice(0, 4000))}</pre></details>` : ''}${twoUp(r) ? '<button type="button" class="btn small" data-big>원본과 나란히 보기</button>' : ''}</td>
      <td>${kindSel(r)}<small class="up-to">${st === 'same' ? '이미 넣은 파일입니다' : st === 'file' ? '있는 기록에 파일을 붙입니다' : ''}</small></td><td>${whoSel(r)}</td><td>${dateIn('date', r.date, r.date ? '' : 'need')}</td><td class="l"><div class="up-d">${detail(r)}</div></td></tr>`;
  }
  /* ---------- 원본과 나란히: 인정서·이용계획서·급여확인서 ---------- */
  const twoUp = (r) => !!(D.kindOf(r.who, r.kind) || {}).info;
  const NAMES = { no: '인정번호', issueNo: '발행번호', seqNo: '시퀀스 번호', grade: '등급', copay: '본인부담', certFrom: '유효기간 시작', certTo: '유효기간 끝' }, say = (f, v) => (!v ? '' : f === 'grade' ? (LTC.GRADES.find((g) => g.id === v) || {}).label || v : f === 'copay' ? `${(LTC.COPAY[v] || {}).home}%` : /^cert/.test(f) ? dot(v) : v);
  function sideBySide(r) {
    const k = D.kindOf(r.who, r.kind), c = people('client').find((p) => p.id === r.pid), stale = D.staleOf(c, r), chg = D.infoOf(c, Object.assign({}, r, { leave: null })), has = { no: r.v.no, issueNo: r.v.issueNo, seqNo: r.v.seqNo, grade: r.v.grade, copay: r.v.copay, certFrom: r.from, certTo: r.until };
    const edit = { no: () => LTC.ui.certNo(r.v, { bare: true }), grade: () => V(r, 'grade', LTC.GRADES.map((g) => [g.id, g.label])), copay: () => V(r, 'copay', Object.entries(LTC.COPAY).map(([id, x]) => [id, `${x.home}%`])), certFrom: () => dateIn('from', r.from, r.from ? '' : 'need'), certTo: () => dateIn('until', r.until, r.until ? '' : 'need') };
    const line = (f) => { const ch = chg.find((x) => x[0] === f), left = r.leave && r.leave[f]; return `<tr${ch && !left ? ' class="ch"' : ''}><th scope="row">${NAMES[f]}</th><td>${esc(say(f, c && c[f])) || '–'}</td><td>${edit[f]()}</td><td>${ch ? `<label class="ck"><input type="checkbox" data-take="${f}"${left ? '' : ' checked'}> ${ch[2] ? '바꾸기' : '비우기'}</label>` : has[f] ? (stale === 'older' ? '그대로 둠' : stale === 'equal' || !c || String(c[f] || '') === String(has[f]) || f === 'no' ? '같음' : '그대로 둠') : '읽지 못함'}</td></tr>`; };
    /* 인정번호 - 발행번호 - 시퀀스 번호는 한 줄에서 함께 본다 */
    const noLine = () => { const T3 = ['no', 'issueNo', 'seqNo'], ch = chg.filter((x) => T3.includes(x[0])), left = ch.length && ch.every((x) => r.leave && r.leave[x[0]]), any = T3.some((f) => has[f]); return `<tr${ch.length && !left ? ' class="ch"' : ''}><th scope="row">인정번호</th><td>${esc(c ? LTC.ui.certText(c.no, c.issueNo, c.seqNo) : '') || '–'}</td><td>${edit.no()}</td><td>${ch.length ? `<label class="ck"><input type="checkbox" data-take="${ch.map((x) => x[0]).join(' ')}"${left ? '' : ' checked'}> ${ch.some((x) => x[2]) ? '바꾸기' : '비우기'}</label>` : any ? (stale === 'older' ? '그대로 둠' : '같음') : '읽지 못함'}</td></tr>`; };
    const fs = k.paper ? ['grade', 'certFrom', 'certTo'] : ['no', 'grade', 'copay', 'certFrom', 'certTo'];
    return `<div class="up-pair"><label class="up-f"><span>서류</span>${kindSel(r)}</label><label class="up-f"><span>누구</span>${whoSel(r)}</label><label class="up-f"><span>${k.paper ? '발행일' : '발급일'}</span>${dateIn('date', r.date, r.date ? '' : 'need')}</label></div>
      <h4>수급자 정보</h4>${stale === 'older' ? `<p class="up-note">지금 유효기간(${dot(c.certTo)}까지)보다 앞선 서류입니다. 서류로 보관하고 수급자 정보는 바꾸지 않습니다.</p>` : ''}
      <table class="bd v2 up-now" data-nosort data-nonum><thead><tr><th scope="col">칸</th><th scope="col">지금</th><th scope="col">서류에서 읽은 값</th><th scope="col">넣기</th></tr></thead><tbody>${fs.map((f) => (f === 'no' ? noLine() : line(f))).join('')}</tbody></table>${k.paper ? items(r) : ''}`;
  }
  function items(r) {
    const m = r.v.marks || (r.v.marks = {}), t = today(), past = r.until && r.until < t, l = Q.FORM.filter((f) => !f.extra || m[f.id]), blank = l.filter((f) => !m[f.id]).length, more = Q.FORM.filter((f) => f.extra && !m[f.id]);
    const one = (f) => `<li class="${m[f.id] || 'ask'}"><span>${esc(f.name)}</span><span class="seg" role="group" aria-label="${esc(f.name)}"><button type="button" data-mk="${f.id}:can" aria-pressed="${m[f.id] === 'can'}">가능</button><button type="button" data-mk="${f.id}:no" aria-pressed="${m[f.id] === 'no'}">불필요</button></span></li>`;
    const side = (kind, label) => `<div><h5>${label}</h5><ul class="up-items">${l.filter((f) => f.kind === kind).map(one).join('')}</ul></div>`, lim = r.v.limits || [], got = r.v.got || [];
    return `<h4>복지용구 품목 ${past ? '<span class="pill gray">유효기간 지남</span>' : ''}</h4>${past ? '<p class="up-note">유효기간이 지난 확인서입니다. 서류로만 보관하고 지금 품목은 바꾸지 않습니다.</p>' : ''}
      ${blank ? `<p class="up-note">읽지 못한 품목 ${blank}개는 왼쪽 원본을 보고 골라 주세요. <button type="button" class="btn small" data-rest="can">남은 것 모두 가능</button> <button type="button" class="btn small" data-rest="no">남은 것 모두 불필요</button></p>` : ''}
      <div class="up-two">${side('buy', '구입')}${side('rent', '대여')}</div>${more.length ? `<div class="up-pair"><label class="up-f"><span>더 적혀 있는 품목</span>${select([['', '고르기']].concat(more.map((f) => [f.id, `${f.name} (${f.kind === 'buy' ? '구입' : '대여'})`])), '', { 'data-more': '1' })}</label></div>` : ''}
      <h4>연 한도액 적용구간</h4><div class="up-pair"><label class="up-f"><span>첫 구간 시작일</span><input type="date" data-lim value="${esc((lim[0] || {}).from || '')}"></label><p class="up-lim">${lim.length ? lim.map((x) => `${dot(x.from)} ~ ${dot(x.to)}`).join('<br>') : '읽지 못했습니다. 비워 두면 인정 유효기간 시작일부터 1년씩 셉니다.'}</p></div>
      <h4>발행일에 이미 받은 품목</h4><ul class="up-got">${got.map((g, i) => `<li>${select([['', g.id ? '고르기' : `${g.name || '고르기'}`]].concat(Q.ITEMS.map((x) => [x.id, x.name])), g.id, { 'data-gid': String(i), 'aria-label': '품목' })}<input type="text" data-gcode="${i}" value="${esc(g.code || '')}" placeholder="제품 번호" aria-label="제품 번호"><button type="button" class="btn small" data-gdel="${i}">빼기</button></li>`).join('')}</ul><button type="button" class="btn small" data-gadd>품목 더하기</button>${got.length ? '' : ' <span class="hint">적힌 품목이 없습니다.</span>'}`;
  }
  const askList = (r) => { const l = r.done ? r.ask.filter((a) => a === 'items' && r.v.marks && Q.FORM.some((f) => !f.extra && !r.v.marks[f.id])) : r.ask; return l.length ? `<ul class="up-ask">${l.map((a) => `<li>${WHY[a] || ''}</li>`).join('')}</ul>` : ''; };
  const valHtml = (r) => { const st = state(r); return `${askList(r)}${sideBySide(r)}<label class="up-take"><input type="checkbox" data-r="on"${r.on ? ' checked' : ''}${st === 'same' ? ' disabled' : ''}> <b>${st === 'same' ? '이미 넣은 파일입니다' : '원본과 맞습니다. 이 서류를 넣습니다'}</b></label>`; };
  const cardHtml = (r) => `<section class="up-one" data-id="${r.id}"><div class="up-pic"><div class="up-pich"><b title="${esc(r.name)}">${esc(r.name)}${r.span ? ` <small>${r.span}</small>` : ''}</b><button type="button" class="btn small" data-zoom>크게 보기</button></div><div class="up-pics" tabindex="0" aria-label="올린 서류 원본"><p class="hint">원본을 여는 중입니다</p></div>${r.text ? `<details><summary>읽은 글</summary><pre>${esc(r.text.slice(0, 4000))}</pre></details>` : ''}</div><div class="up-val">${valHtml(r)}</div></section>`;
  // 원본 그림은 한 번만 만들어 두고 다시 그릴 때 그대로 붙인다
  function paint() { rows.filter((r) => r.big).forEach(async (r) => { const span = /^(\d+)(?:~(\d+))?쪽$/.exec(r.span || ''); r.pics = r.pics || FR.view(r.item, span ? Number(span[1]) : 1, span ? Number(span[2] || span[1]) : 0); const l = await r.pics, el = app.querySelector(`.up-one[data-id="${r.id}"] .up-pics`); if (el) { if (l.length) el.replaceChildren(...l); else el.innerHTML = '<p class="hint">이 파일은 그림으로 볼 수 없습니다. 아래 읽은 글을 보세요.</p>'; } }); }
  const table = (l) => `<div class="scroll"><table class="bd v2 up-t" data-nosort><colgroup><col style="width:44px"><col style="width:21%"><col style="width:178px"><col style="width:150px"><col style="width:150px"><col></colgroup><thead><tr><th scope="col">넣기</th><th scope="col">파일</th><th scope="col">자료</th><th scope="col">누구</th><th scope="col">날짜</th><th scope="col">읽은 내용</th></tr></thead><tbody>${l.map(rowHtml).join('')}</tbody></table></div>`;
  const nOn = () => rows.filter((r) => r.on).length + sheets.filter((s) => s.on).length;
  const goLabel = () => (rows.length && rows.every((r) => r.big) && !sheets.length ? (rows.length > 1 ? `${nOn()}건 확정` : '확정') : `${nOn()}건 넣기`);
  const later = () => (hand.length ? `<section class="up-later"><h3>다른 화면에서 이어서 넣을 자료</h3><p class="hint">표로 된 자료는 그 화면에서 미리 보고 넣습니다. 누르면 이 창에서 바로 이어집니다.</p><div class="actions">${hand.map((h, i) => `<button type="button" class="btn" data-hand="${i}">${esc(h.label)} ${h.files.length}개 → ${esc(h.to)}</button>`).join('')}</div></section>` : '');
  const oddHtml = () => (odd.length ? `<ul class="cl-todo">${odd.map((x) => `<li class="warn">${esc(x)}</li>`).join('')}</ul>` : '');

  /* 넣은 곳: 무엇이 어디에 들어갔는지 한 줄씩 */
  function where(d) {
    const go = (to, label, what) => `<li><a href="${link(to)}" target="_top">${label}</a>${what ? ` <span>${what}</span>` : ''}</li>`, id = encodeURIComponent(d.pid || ''), n = (v) => Object.values(d.marks || {}).filter((x) => x === v).length;
    if (!(d.info || []).length && !d.paper) return `<a href="${link(d.to)}" target="_top">보기</a>`;
    return `<ul class="up-where">${go(d.to, '서류 대장', d.kind)}${d.info.length ? go(`clients?sel=${id}&tab=base`, '수급자 정보', d.info.map(([f, a, b]) => `${NAMES[f]} ${a ? esc(say(f, a)) + ' → ' : ''}<b>${b ? esc(say(f, b)) : '비움'}</b>`).join(', ')) : ''}${d.paper === 'now' ? go(`equip?sel=${id}`, '복지용구', `가능 ${n('can')}개, 불필요 ${n('no')}개`) : d.paper ? `<li><span>${d.paper === 'past' ? '유효기간이 지나' : '더 새로운 확인서가 있어'} 복지용구 품목은 바꾸지 않았습니다</span></li>` : ''}</ul>`;
  }
  const VIEW = {
    wait: () => `<label class="up-drop btn main">자료 고르기<input type="file" class="sr" id="up-file" data-zip="own" multiple></label>`,
    read: () => `<div class="up-read" role="status"><b>자료를 읽는 중입니다 <span id="up-n">${count[0]} / ${count[1]}</span></b><p class="hint">사진과 스캔한 서류는 글자를 하나씩 읽어 조금 더 걸립니다. 파일은 이 컴퓨터 안에서만 읽습니다.</p></div>`,
    check() {
      const big = rows.filter((r) => r.big), bad = rows.filter((r) => !r.sure && !r.big), ok = rows.filter((r) => r.sure && !r.big); setTimeout(paint, 0);
      return `${oddHtml()}${FS().on ? '' : '<p class="notice warn">로그인하지 않아 파일 원본은 저장하지 않고, 읽은 내용만 넣습니다.</p>'}
        ${sheets.length ? `<section><h3>표·일지 ${sheets.length}개</h3><ul class="up-sheets">${sheets.map((s, i) => `<li><label class="check"><input type="checkbox" data-sheet="${i}"${s.on ? ' checked' : ''}> <b>${esc(s.label)}</b> ${esc(s.name)}${s.info ? ` <span class="hint">${esc(s.info)}</span>` : ''}</label></li>`).join('')}</ul></section>` : ''}
        ${big.map(cardHtml).join('')}
        ${bad.length ? `<section><h3>확인할 것 ${bad.length}건</h3><p class="hint">빨간 칸을 채우면 넣기에 체크됩니다. 그대로 두면 넣지 않습니다.</p>${table(bad)}</section>` : ''}
        ${ok.length ? `<section><h3>찾은 것 ${ok.length}건</h3>${table(ok)}</section>` : ''}${later()}
        <div class="up-foot"><button type="button" class="btn main" id="up-save"${nOn() ? '' : ' disabled'}>${goLabel()}</button></div>`;
    },
    done: () => `${said ? `<p class="up-said">${esc(said)}</p>` : ''}${oddHtml()}${did.length ? `<div class="scroll"><table class="bd v2 up-t" data-nosort><thead><tr><th scope="col">이름</th><th scope="col">자료</th><th scope="col">날짜</th><th scope="col">한 일</th><th scope="col">파일</th><th scope="col">들어간 곳</th></tr></thead><tbody>${did.map((d) => `<tr><td>${esc(d.name)}</td><td>${esc(d.kind)}</td><td>${dot(d.date)}</td><td>${d.what}</td><td>${d.file}</td><td class="l">${where(d)}</td></tr>`).join('')}</tbody></table></div>` : !said && !hand.length ? '<p class="hint">넣은 자료가 없습니다.</p>' : ''}${later()}`,
  };
  start(() => { app.innerHTML = `<h1 class="up-h">${{ wait: '자료 올리기', read: '자료 올리기', check: '읽은 내용을 확인하고 넣으세요', done: did.length || said ? '넣었습니다' : '자료 올리기' }[step]}</h1>${VIEW[step]()}<dialog id="dlg" aria-labelledby="dlg-title"></dialog>`; });

  /* ---------- 고치기 ---------- */
  const rowOf = (el) => { const tr = el.closest('[data-id]'); return tr && rows.find((r) => r.id === tr.dataset.id); };
  function redraw(r) { const one = app.querySelector(`.up-one[data-id="${r.id}"]`); if (one) { if (!twoUp(r)) { r.big = false; renderNow(); return; } const v = one.querySelector('.up-val'), y = v.scrollTop; v.innerHTML = valHtml(r); v.scrollTop = y; tally(); return; } const tr = app.querySelector(`tr[data-id="${r.id}"]`), box = document.createElement('tbody'); box.innerHTML = rowHtml(r); tr.replaceWith(box.firstElementChild); tally(); }
  const tally = () => { const b = document.getElementById('up-save'); if (b) { b.disabled = !nOn(); b.textContent = goLabel(); } };
  const full = (r) => r.pid && r.date && r.date <= today() && r.kind && (r.kind !== 'etc' || r.etc.trim()) && (!['edu', 'cert'].includes(r.kind) || r.v.kind);
  app.addEventListener('change', (e) => {
    const t = e.target, d = t.dataset;
    if (t.id === 'up-file') { job.files = Array.from(t.files); if (job.files.length) { step = 'read'; renderNow(); read(); } return; }
    if (d.sheet !== undefined) { sheets[Number(d.sheet)].on = t.checked; tally(); return; }
    const r = rowOf(t); if (!r) return;
    if (d.r === 'on') { if (t.checked && !full(r)) { t.checked = false; toast(!r.pid ? '누구 자료인지 고르세요.' : !r.date ? '날짜를 넣으세요.' : r.kind === 'etc' ? '서류 이름을 넣으세요.' : r.date > today() ? '앞날의 날짜는 넣을 수 없습니다.' : '과목이나 구분을 고르세요.'); return; } r.on = t.checked; if (!r.big) t.closest('tr').classList.toggle('off', !r.on); tally(); return; }
    if (d.take) { r.leave = Object.assign({}, r.leave, ...d.take.split(' ').map((x) => ({ [x]: !t.checked }))); redraw(r); return; }
    if (d.lim !== undefined) r.v.limits = Q.chain(t.value, r.from, r.until); else if (d.gid !== undefined) { const g = r.v.got[Number(d.gid)]; g.id = t.value; g.name = (Q.itemOf(t.value) || {}).name || g.name; } else if (d.gcode !== undefined) { r.v.got[Number(d.gcode)].code = t.value.trim(); return; } else if (d.more) { if (t.value) r.v.marks[t.value] = 'can'; }
    if ((d.r === 'from' || d.r === 'until') && r.v.limits && r.v.limits.length) { r[d.r] = t.value; r.v.limits = Q.chain(r.v.limits[0].from, r.from, r.until); }
    if (d.r === 'kind') { const [who, kind] = t.value.split(':'), pid = who === r.who ? r.pid : '', x = D.read(r.text, r.name, opt(who, r.ocr, kind, r.text)); Object.assign(r, { who, kind, pid: pid || x.pid, many: x.many, date: r.date || x.date, from: x.from, until: x.until, v: x.v, ask: [] }); }
    else if (d.r) r[d.r] = t.value; else if (d.v) { if (t.value === '') delete r.v[d.v]; else if (d.v === 'no') { const P = LTC.clientImport.partsOf(t.value); if (P.no) r.v.no = P.no; else { delete r.v.no; toast('인정번호는 L과 숫자 10자리로 넣어 주세요.'); } if (P.issueNo) r.v.issueNo = P.issueNo; if (P.seqNo) r.v.seqNo = P.seqNo; } else if (d.v === 'issueNo' || d.v === 'seqNo') { const x = LTC.clientImport.three(t.value); if (x) r.v[d.v] = x; else { delete r.v[d.v]; toast('숫자 세 자리로 넣어 주세요.'); } } else r.v[d.v] = t.value; }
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
      did = made.map(({ r, a, filed }) => { const k = D.kindOf(r.who, r.kind); return { name: nameOf(r), kind: k.id === 'etc' ? r.etc : k.label, date: r.date, what: a.act === 'new' ? '새로 넣음' : a.act === 'file' ? '있는 기록에 붙임' : '이미 있음', file: a.act === 'same' ? '있음' : filed ? '저장함' : FS().on ? '<span class="pill err">저장 못 함</span>' : '저장 안 함', to: `${r.who === 'staff' ? 'staff' : 'clients'}?sel=${encodeURIComponent(r.pid)}&tab=${TAB[r.who][k.type || 'doc'] || 'base'}`, info: a.info || [], paper: a.paper || '', pid: r.pid, marks: r.v.marks || {} }; });
      const lost = made.filter((m) => m.a.act !== 'same' && !m.filed).length; if (FS().on && lost) lines.push(`파일 ${lost}개는 서버에 저장하지 못했습니다(하나에 20MB까지).`);
      if (did.length) lines.unshift(`${did.length}건을 넣었습니다.`); said = lines.join(' '); step = 'done'; renderNow();
    } finally { if (host) host.busy = false; }
  }
  app.addEventListener('click', (e) => {
    const b = e.target.closest('[data-mk], [data-rest], [data-gdel], [data-gadd], [data-zoom], [data-big]'), r = b && rowOf(b); if (!r) return; const d = b.dataset;
    if (d.zoom !== undefined) { const on = b.closest('.up-pic').classList.toggle('zoom'); b.textContent = on ? '맞춰 보기' : '크게 보기'; return; }
    if (d.big !== undefined) { r.big = true; renderNow(); return; }
    const m = r.v.marks = r.v.marks || {};
    if (d.mk) { const [id, v] = d.mk.split(':'); if (m[id] === v) delete m[id]; else m[id] = v; } else if (d.rest) Q.FORM.forEach((f) => { if (!f.extra && !m[f.id]) m[f.id] = d.rest; });
    else if (d.gadd !== undefined) (r.v.got = r.v.got || []).push({ name: '', code: '', id: '' }); else r.v.got.splice(Number(d.gdel), 1);
    r.done = true; r.on = !!full(r) && state(r) !== 'same'; redraw(r); if (d.mk) { const x = app.querySelector(`.up-one[data-id="${r.id}"] [data-mk="${d.mk}"]`); if (x) x.focus({ preventScroll: true }); }
  });
  app.addEventListener('click', (e) => { const h = e.target.closest('[data-hand]'); if (e.target.id === 'up-save') save(e.target); else if (h) { const i = Number(h.dataset.hand); if (host) host.go(i); } });
  if (step === 'read') read();
})();
