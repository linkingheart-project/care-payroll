/* 수급자 기록: 기초평가·상담일지·안내사항을 수급자별로 쓰고, 엑셀로 여러 건 올리고, 인쇄한다 */
(() => {
  const LTC = window.LTC, { store } = LTC, N = LTC.notes, F = LTC.clientFlow;
  const { app, bar, esc, start, render, toast, link, select, finder, empty } = LTC.ui;
  const STAFF = document.body.dataset.page === 'snotes', WHO = STAFF ? 'staff' : 'client', KEY = STAFF ? 'snotes' : 'notes', TABS = STAFF ? N.STAFF_TABS : N.TABS, NOUN = STAFF ? '직원' : '수급자';
  const gone = (p) => (STAFF ? !!p.leave : F.ended(p)), pool = () => (STAFF ? store.data.staff : store.data.clients);
  let sel = '', tab = TABS[0][0], all = false;
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const recs = () => { if (!Array.isArray(store.data[KEY])) store.data[KEY] = []; return store.data[KEY]; };
  const sn = (id) => (store.data.staff.find((s) => s.id === id) || {}).name || '';
  const mine = (cid) => recs().filter((r) => r.clientId === cid && N.TYPES[r.type].tab === tab).sort((a, b) => b.date.localeCompare(a.date));
  const full = (r) => { const T = N.TYPES[r.type]; return T.areas ? T.areas.map((a) => [a, (r.areas || {})[a] || '']).concat([['그 밖', r.text || '']]) : (T.to ? [[T.to, r.to || '']] : []).concat(N.fieldRows(r, store.data.staff).map((x) => x.slice(0, 2)), [[T.textLabel || '내용', r.text || '']], T.action ? [[T.action, r.action || '']] : []); };

  start(() => {
    const clients = pool().filter((c) => all || !gone(c)).sort((a, b) => a.name.localeCompare(b.name, 'ko'));
    const head = bar(`${NOUN} 기록`, (STAFF ? '<button type="button" class="btn" id="nt-cert">수료증·이수증 올리기</button><input type="file" id="nt-certfile" data-zip="own" accept=".pdf,.zip,image/*" multiple hidden><button type="button" class="btn" id="nt-many">교육 일괄 작성</button>' : '') + '<button type="button" class="btn" id="nt-blank">빈 양식 받기</button><button type="button" class="btn" id="nt-filled">채운 양식 받기</button><button type="button" class="btn main" id="nt-up">기록 파일 올리기</button><input type="file" id="nt-file" accept=".xlsx,.xls,.csv,.zip" multiple hidden>');
    if (!clients.length) { app.innerHTML = `${head}${empty(`먼저 <a href="${link(STAFF ? 'staff' : 'clients')}">${NOUN}</a>을 등록하세요.`)}<dialog id="dlg" aria-labelledby="dlg-title"></dialog>`; return; }
    if (!clients.some((c) => c.id === sel)) sel = clients[0].id;
    const cur = clients.find((c) => c.id === sel), list = mine(sel), types = Object.keys(N.TYPES).filter((k) => N.TYPES[k].tab === tab);
    app.innerHTML = `${head}
      <div class="cl2" data-list><section class="cl-list" aria-label="${NOUN} 명단"><div class="cl-tools">${finder(KEY, '이름 찾기')}<label class="check"><input type="checkbox" id="nt-all"${all ? ' checked' : ''}> ${STAFF ? '퇴사한 직원 포함' : '이용이 끝난 수급자 포함'}</label></div>
        <ul>${clients.map((c) => { const n = recs().filter((r) => r.clientId === c.id).length; return `<li data-name="${esc(c.name)}"${c.id === sel ? ' class="on"' : ''}><button type="button" class="cl-row" data-csel="${c.id}"${c.id === sel ? ' aria-current="true"' : ''}><span class="nm">${esc(c.name)}</span><span class="pill ${n ? 'ok' : 'gray'}">${n}건</span></button></li>`; }).join('')}</ul></section>
      <section class="cl-detail"><header class="cl-head"><div><h2>${esc(cur.name)}</h2><p class="sub">${(STAFF ? [esc((LTC.JOBS.find((j) => j.id === cur.job) || {}).label || ''), cur.join && `입사 ${esc(cur.join)}`, cur.leave && `${esc(cur.leave)} 퇴사`] : [cur.grade && `${esc(cur.grade)}등급`, cur.no && esc(cur.no), F.ended(cur) && '이용 종결']).filter(Boolean).join(' · ') || '기본 정보 없음'}</p></div>
          <div class="actions"><button type="button" class="btn" id="nt-print"${list.length ? '' : ' disabled'}>이 기록 인쇄</button></div></header>
        <div class="chips" role="group" aria-label="기록 종류">${TABS.map(([k, label]) => `<button type="button" class="btn" data-tab="${k}" aria-pressed="${tab === k}">${label} (${recs().filter((r) => r.clientId === sel && N.TYPES[r.type].tab === k).length})</button>`).join('')}</div>
        ${LTC.notesUI.card(cur, WHO, [tab], true)}
        <p class="hint">${STAFF ? { cert: '자격증 이름, 번호, 발급일을 적어 둡니다.', edu: '법정 교육 12과목과 평가 매뉴얼의 교육(운영규정, 급여제공지침, 신규직원 교육, 인지프로그램)을 적습니다. 수료증과 보수교육 이수증은 ‘수료증·이수증 올리기’로 한꺼번에 넣고, 공단의 ‘요양보호사 보수교육 대상자 명단’ 엑셀은 ‘기록 파일 올리기’에 넣으면 이수한 사람이 보수교육으로 들어갑니다. 여러 직원이 함께 받았으면 ‘교육 일괄 작성’을 쓰세요.', health: '건강검진은 한 해에 한 번, 입사 전 건강검진은 입사할 때 적습니다.', talk: '직원 상담은 한 해에 한 번 이상, 고충은 접수한 날과 처리 결과를 적습니다.' }[tab] : tab === 'assess' ? '낙상위험도·욕창위험도·인지기능은 반기에 한 번, 욕구사정은 한 해에 한 번 적습니다.' : tab === 'consult' ? '상담일지는 수급자마다 한 달에 한 번 이상 적습니다. 적으면 수급자 전 과정의 방문상담 날짜도 함께 맞춥니다.' : tab === 'due' ? '본인부담금이 밀린 수급자에게 연락하거나 조정한 날과 내용을 적습니다.' : tab === 'duty' ? '사회복지사가 수급자 가정을 방문해 급여 제공을 확인한 날마다 적습니다.' : '안전관리 자료는 이용을 시작할 때, 직원인권 보호지침은 한 해에 한 번 안내합니다.'} 전체 수급자를 한눈에 보려면 <a href="${link('board')}">통합 현황</a>을 여세요.</p>
      </section></div>
      <section class="print-only nt-print"><h1>${esc(cur.name)} ${esc(TABS.find(([k]) => k === tab)[1])}</h1><p>${(STAFF ? [(LTC.JOBS.find((j) => j.id === cur.job) || {}).label, cur.join && `입사 ${cur.join}`] : [cur.no, cur.grade && `${cur.grade}등급`]).filter(Boolean).map(esc).join(' · ')}</p>
        ${list.slice().reverse().map((r) => `<article><h2>${esc(r.date)} ${esc(N.TYPES[r.type].label)} <small>${esc(N.summaryOf(r))} · 작성 ${esc(sn(r.staffId)) || '–'}</small></h2><table><tbody>${full(r).filter(([, v]) => v).map(([k, v]) => `<tr><th scope="row">${esc(k)}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table></article>`).join('')}</section>
      <dialog id="dlg" aria-labelledby="dlg-title"></dialog>`;
  });

  // 여러 직원이 함께 받은 교육을 한 번에 적는다
  function openMany() {
    const T = N.TYPES.edu, dlg = document.getElementById('dlg'), list = store.data.staff.filter((s) => !s.leave).sort((a, b) => a.name.localeCompare(b.name, 'ko'));
    dlg.classList.add('big');
    dlg.innerHTML = `<form method="dialog" novalidate><div class="body"><h2 id="dlg-title">교육 일괄 작성</h2>
      <div class="grid2"><label class="f">교육한 날<input type="date" name="date" value="${today()}" max="${today()}"></label><label class="f">구분${select(T.kinds.map((k) => [k, k]), T.kinds[0], { name: 'kind' })}</label><label class="f">교육 시간·기관<input type="text" name="to" placeholder="예: 2시간, 자체 교육"></label><label class="f">작성자${select([['', '고르기']].concat(list.map((s) => [s.id, s.name])), '', { name: 'staffId' })}</label></div>
      <label class="f" style="margin-top:14px">교육 내용<textarea name="text" rows="3"></textarea></label>
      <fieldset class="rt-row"><legend>받은 직원</legend><label class="check"><input type="checkbox" id="nt-every"> 모두 고르기</label><div class="nt-people">${list.map((s) => `<label class="check"><input type="checkbox" name="who" value="${s.id}"> ${esc(s.name)}</label>`).join('')}</div></fieldset></div>
      <div class="foot"><button type="button" class="btn" id="nt-cancel">닫기</button><button type="submit" class="btn main">저장</button></div></form>`;
    const form = dlg.querySelector('form'), f = (n) => form.elements.namedItem(n);
    form.addEventListener('click', (e) => { if (e.target.id === 'nt-cancel') dlg.close(); });
    form.addEventListener('change', (e) => { if (e.target.id === 'nt-every') form.querySelectorAll('[name=who]').forEach((x) => { x.checked = e.target.checked; }); });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const ids = Array.from(form.querySelectorAll('[name=who]:checked')).map((x) => x.value), date = f('date').value, kind = f('kind').value;
      if (!date || !ids.length) { toast('날짜와 받은 직원을 골라 주세요.'); return; }
      let n = 0;
      ids.forEach((id) => { if (recs().some((r) => r.clientId === id && r.type === 'edu' && r.kind === kind && r.date === date)) return;
        const got = N.put(recs(), { clientId: id, type: 'edu', date, kind, to: f('to').value, text: f('text').value, staffId: f('staffId').value }, store.id);
        if (got) { store.data[KEY] = got.list; N.touchFlow(store.data.staff.find((s) => s.id === id), got.rec); n += 1; } });
      store.save(); dlg.close(); tab = 'edu'; render(); toast(`${n}명의 교육 기록을 넣었습니다.${ids.length - n ? ` 이미 있는 ${ids.length - n}명은 넣지 않았습니다.` : ''}`);
    });
    dlg.showModal();
  }

  // 수료증 여러 장을 읽어 직원·과목·날짜를 찾고, 확인 창에서 고친 뒤 교육 기록에 넣는다
  /* 사진·스캔 수료증의 글자 읽기(OCR). 이 컴퓨터 안에서만 읽고 밖으로 보내지 않는다 */
  const ocr = { pool: null,
    async start() { if (this.pool) return this.pool; if (!window.Tesseract) return (this.pool = []);
      const n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)), base = new URL('assets/ocr/', location.href).href, made = [];
      try { for (let i = 0; i < n; i++) made.push(await window.Tesseract.createWorker('kor', 1, { workerPath: base + 'worker.min.js', corePath: base, langPath: base, gzip: false, workerBlobURL: false })); } catch (e) { /* 만든 만큼만 쓴다 */ }
      return (this.pool = made); },
    async image(name, buf) { let u = new Uint8Array(buf), type = /\.png$/i.test(name) ? 'image/png' : 'image/jpeg';
      if (/\.pdf$/i.test(name)) { let s = -1, e = -1; for (let i = 0; i < u.length - 2; i++) if (u[i] === 0xff && u[i + 1] === 0xd8 && u[i + 2] === 0xff) { s = i; break; } for (let i = u.length - 2; i > s; i--) if (u[i] === 0xff && u[i + 1] === 0xd9) { e = i + 2; break; } if (s < 0 || e < 0) return null; u = u.subarray(s, e); type = 'image/jpeg'; }
      let blob = new Blob([u], { type });
      try { const bmp = await createImageBitmap(blob), max = Math.max(bmp.width, bmp.height); if (max > 2000) { const k = 2000 / max, c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.9)); } if (bmp.close) bmp.close(); } catch (e) { return null; }
      return blob; },
    async read(worker, name, buf) { try { const img = await this.image(name, buf); return img ? (await worker.recognize(img)).data.text || '' : ''; } catch (e) { return ''; } },
    async stop() { const p = this.pool || []; this.pool = null; for (const w of p) { try { await w.terminate(); } catch (e) { /* 넘어간다 */ } } } };

  async function certs(files) {
    const staff = store.data.staff.slice().sort((a, b) => a.name.localeCompare(b.name, 'ko')), T = N.TYPES.edu, rows = [];
    toast('수료증을 읽는 중입니다. 파일이 많으면 조금 걸립니다.');
    const items = [];
    for (const file of files) {
      if (/\.zip$/i.test(file.name)) { try { (await LTC.pdfText.zipList(file)).filter((z) => /\.(pdf|jpe?g|png|gif|webp|bmp|tiff?)$/i.test(z.name)).forEach((z) => items.push({ name: z.name, path: z.path, made: z.made, buffer: async () => (await z.bytes()).buffer })); } catch (e) { toast(`${file.name}을 열지 못했습니다.`); } }
      else items.push({ name: file.name, made: file.lastModified ? new Date(file.lastModified - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10) : '', buffer: () => file.arrayBuffer() });
    }
    if (!items.length) { toast('읽을 수료증 파일(PDF, 사진)이 없습니다.'); return; }
    const workers = await ocr.start(); let done = 0, nextAt = 0; const slots = new Array(items.length);
    const one = async (file, worker) => {
      let text = '', made = '', seen = false;
      try { const buf = await file.buffer(); made = LTC.pdfText.madeOn(buf); if (/\.pdf$/i.test(file.name)) text = await LTC.pdfText.read(buf);
        if (worker && (text.match(/[가-힣]/g) || []).length < 10) { const t2 = await ocr.read(worker, file.name, buf); if (t2.replace(/\s/g, '')) { text = t2; seen = true; } } } catch (e) { text = ''; }
      const got = N.certOf(text, (file.path || file.name).replace(/\.[^.]+$/, ''), staff, today()); if (seen) got.seen = true;
      // 폴더·파일 이름에 과목이 있으면 그쪽을 먼저 믿는다
      const byName = N.certOf('', (file.path || file.name).replace(/\.[^.]+$/, ''), staff, today()); if (byName.kind) got.kind = byName.kind; if (seen && byName.staffId && !got.staffId) { got.staffId = byName.staffId; got.by = 'name'; }
      return [file, text, made, got]; };
    const run = async (worker) => { while (nextAt < items.length) { const i = nextAt++; slots[i] = await one(items[i], worker); done += 1; if (done % 10 === 0 || done === items.length) toast(`수료증을 읽는 중입니다. ${done} / ${items.length}`); } };
    await Promise.all((workers.length ? workers : [null]).map((w) => run(w))); await ocr.stop();
    for (const [file, text, made, got] of slots) {
      if (!got.date) { const d = [made, file.made].find((x) => x && x <= today() && x >= '2000-01-01'); if (d) { got.date = d; got.dateBy = 'file'; } }
      rows.push(Object.assign({ file: file.name, buffer: file.buffer, read: !!text.replace(/\s/g, '') }, got));
    }
    const dlg = document.getElementById('dlg'); dlg.classList.add('big');
    dlg.innerHTML = `<form method="dialog" novalidate><div class="body"><h2 id="dlg-title">수료증 ${rows.length}개 확인</h2>
      <p class="hint">파일에서 찾은 직원·과목·날짜입니다. 틀린 곳은 고치고, 넣지 않을 줄은 체크를 끄세요. 글자를 읽을 수 없는 파일(사진·스캔본)은 파일 이름·폴더 이름에서 찾고, 날짜는 파일이 만들어진 날로 넣습니다(‘날짜 확인’ 표시).</p>
      <div class="chips nt-bulk"><label class="f">과목${select([['', '전체']].concat(T.kinds.map((k) => [k, k])), '', { name: 'bk' })}</label><label class="f">교육한 날<input type="date" name="bd" max="${today()}"></label><button type="button" class="btn small" id="nt-fill">빈 날짜에 넣기</button><button type="button" class="btn small" id="nt-fillall">그 과목 전부 이 날짜로</button><button type="button" class="btn small" id="nt-all">모두 체크</button><button type="button" class="btn small" id="nt-none">모두 끄기</button><span class="hint" id="nt-count"></span></div>
      <div class="scroll"><table data-nosort><thead><tr><th scope="col">넣기</th><th scope="col" class="l">파일</th><th scope="col">직원</th><th scope="col">과목</th><th scope="col">교육한 날</th></tr></thead>
      <tbody>${rows.map((r, i) => `<tr><td><input type="checkbox" name="on${i}" aria-label="넣기"${r.staffId && r.date ? ' checked' : ''}></td><td class="l">${esc(r.file)}<br><span class="pill ${r.by === 'text' ? 'ok' : r.by === 'name' ? 'warn' : 'err'}">${r.by === 'text' ? '파일 내용에서 찾음' : r.by === 'name' ? '파일 이름에서 찾음' : r.read ? '직원을 찾지 못함' : '글자를 읽지 못함'}</span></td>
        <td>${select([['', '고르기']].concat(staff.map((s) => [s.id, s.name + (s.leave ? ' (퇴사)' : '')])), r.staffId, { name: `s${i}`, class: r.staffId ? null : 'need' })}</td><td>${select(T.kinds.map((k) => [k, k]), r.kind || T.kinds[T.kinds.length - 1], { name: `k${i}` })}</td><td><input type="date" name="d${i}" value="${esc(r.date)}" max="${today()}"${r.date ? '' : ' class="need"'}>${r.dateBy === 'file' ? '<br><span class="pill warn">날짜 확인 (파일 만든 날)</span>' : r.seen ? '<br><span class="pill gray">사진에서 읽음</span>' : ''}</td></tr>`).join('')}</tbody></table></div></div>
      <div class="foot"><button type="button" class="btn" id="nt-cancel">닫기</button><button type="submit" class="btn main">교육 기록에 넣기</button></div></form>`;
    const form = dlg.querySelector('form'), f = (n) => form.elements.namedItem(n);
    const count = () => { let on = 0, noDate = 0; rows.forEach((r, i) => { if (f(`on${i}`).checked) on += 1; if (!f(`d${i}`).value) noDate += 1; }); form.querySelector('#nt-count').textContent = `넣을 것 ${on}개 · 날짜 없는 것 ${noDate}개`; };
    count(); form.addEventListener('change', count);
    form.addEventListener('click', (e) => { const id = e.target.id;
      if (id === 'nt-cancel') dlg.close();
      else if (id === 'nt-all' || id === 'nt-none') { rows.forEach((r, i) => { f(`on${i}`).checked = id === 'nt-all' && !!f(`s${i}`).value && !!f(`d${i}`).value; }); count(); }
      else if (id === 'nt-fill' || id === 'nt-fillall') { const k = f('bk').value, d = f('bd').value; if (!d) { toast('넣을 날짜를 고르세요.'); return; }
        let n = 0; rows.forEach((r, i) => { if (k && f(`k${i}`).value !== k) return; const el = f(`d${i}`); if (id === 'nt-fill' && el.value) return; el.value = d; el.classList.remove('need'); if (f(`s${i}`).value) f(`on${i}`).checked = true; n += 1; });
        count(); toast(`${n}개에 날짜를 넣었습니다.`); } });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      let add = 0, same = 0, skip = 0, filed = 0, dup = 0; const made = [], pairs = [], refile = [];
      rows.forEach((r, i) => { if (!f(`on${i}`).checked) return;
        const id = f(`s${i}`).value, date = f(`d${i}`).value, kind = f(`k${i}`).value;
        if (!id || !date) { skip += 1; return; }
        const rec = { clientId: id, type: 'edu', date, kind, to: '수료증', text: `수료증 파일: ${r.file}` };
        // 같은 직원이 같은 해에 같은 과목을 이미 받았으면 나란히 보여 주고 고르게 한다
        const old = recs().find((x) => x.clientId === id && x.type === 'edu' && x.kind === kind && x.date.slice(0, 4) === date.slice(0, 4));
        // 같은 파일을 다시 올린 것이면 묻지 않고 건너뛴다 (파일이 아직 안 붙어 있으면 붙이기만 한다)
        const twin = recs().find((x) => x.clientId === id && x.type === 'edu' && x.kind === kind && x.date === date && (x.text === rec.text || (x.file && x.file.name === r.file)));
        if (twin) { dup += 1; if (!twin.file) refile.push([twin, r]); return; }
        if (old) { pairs.push({ old, rec, src: r }); return; }
        const got = N.put(recs(), rec, store.id);
        if (got) { store.data[KEY] = got.list; N.touchFlow(store.data.staff.find((s) => s.id === id), got.rec); add += 1; made.push([got.rec, r]); } });
      if (skip && !add && !pairs.length && !dup) { toast('직원과 교육한 날을 넣어 주세요.'); return; }
      store.save(); dlg.close(); tab = 'edu'; if (!pairs.length) render();
      const canFile = LTC.cloud && LTC.cloud.files && LTC.cloud.files.on;
      const finish = async (extra, kept) => {
        const all2 = made.concat(extra, canFile ? refile : []); add += extra.length; same += kept;
        if (canFile && all2.length) { toast(`수료증 파일 ${all2.length}개를 서버에 올리는 중입니다. 창을 닫지 마세요.`); for (const [rec, r] of all2) { try { if (await LTC.notesUI.attach('staff', rec, r.file, await r.buffer())) filed += 1; } catch (err) { /* 다음 파일로 */ } } store.save(); render(); }
        toast([`교육 기록 ${add}건을 넣었습니다`, dup && `같은 파일 ${dup}건은 건너뛰었습니다`, same && `이미 있는 ${same}건은 그대로 두었습니다`, skip && `직원이나 날짜가 빈 ${skip}건은 건너뛰었습니다`, (add || refile.length) && (canFile ? `파일 ${filed}개를 그 직원 기록에 붙여 저장했습니다${all2.length - filed ? ` (${all2.length - filed}개는 올리지 못함)` : ''}` : '파일은 저장하지 않았습니다(설정에서 서버 저장에 로그인하면 저장됩니다)')].filter(Boolean).join(' · ') + '.');
      };
      if (pairs.length) resolve(pairs, finish); else finish([], 0);
    });
    dlg.showModal();
  }

  /* 이미 있는 기록과 겹치는 것을 나란히 보여 주고 고르게 한다. pairs: [{old, rec, src}] → done([[넣은 기록, src]], 그대로 둔 건수) */
  function resolve(pairs, done) {
    const dlg = document.getElementById('dlg'), nm = (id) => (pool().find((p) => p.id === id) || {}).name || '';
    const say = (r) => [r.date, N.summaryOf(N.clean(r) || r), r.to, r.text, r.action, r.file && '파일 있음'].filter(Boolean).join(' · '), len = (r) => [r.to, r.text, r.action, Object.values(r.areas || {}).join('')].join('').length;
    dlg.classList.add('big');
    dlg.innerHTML = `<form method="dialog" novalidate><div class="body"><h2 id="dlg-title">겹치는 기록 ${pairs.length}건 확인</h2>
      <p class="hint">이미 있는 기록과 새 기록을 견주어 보고 줄마다 고르세요. 내용이 더 많은 쪽을 먼저 골라 두었습니다.</p>
      <div class="scroll"><table data-sort-keep><thead><tr><th scope="col">${NOUN}</th><th scope="col">종류</th><th scope="col" class="l">이미 있는 기록</th><th scope="col" class="l">새 기록</th><th scope="col">고르기</th></tr></thead>
      <tbody>${pairs.map((p, i) => `<tr><td class="nw">${esc(nm(p.old.clientId))}</td><td class="nw">${esc(N.TYPES[p.old.type].label)}</td><td class="l">${esc(say(p.old))}</td><td class="l">${esc(say(p.rec))}</td><td>${select([['old', '기존 것 두기'], ['new', '새것으로 바꾸기'], ['both', '둘 다 두기']], len(p.rec) > len(p.old) ? 'new' : 'old', { name: `c${i}` })}</td></tr>`).join('')}</tbody></table></div></div>
      <div class="foot"><button type="button" class="btn" id="nt-cancel">모두 기존 것 두기</button><button type="submit" class="btn main">고른 대로 정리</button></div></form>`;
    const form = dlg.querySelector('form');
    form.addEventListener('click', (e) => { if (e.target.id === 'nt-cancel') { dlg.close(); render(); done([], pairs.length); } });
    form.addEventListener('submit', (e) => {
      e.preventDefault(); const out = []; let kept = 0;
      pairs.forEach((p, i) => { const pick = form.elements.namedItem(`c${i}`).value;
        if (pick === 'old') { kept += 1; return; }
        const got = N.put(recs(), Object.assign({}, p.rec, pick === 'new' ? { id: p.old.id, file: p.old.file, more: p.old.more, staffId: p.rec.staffId || p.old.staffId } : {}), store.id);
        if (got) { store.data[KEY] = got.list; N.touchFlow(pool().find((x) => x.id === got.rec.clientId), got.rec); out.push([got.rec, p.src]); } });
      store.save(); dlg.close(); render(); done(out, kept);
    });
    dlg.showModal();
  }

  async function upload(files) {
    let add = 0, same = 0, bad = 0; const unknown = [], fail = [], pairs = [], twin = [], book = { n: 0, fill: 0, cert: 0 }, bosu = { n: 0, undone: 0, exempt: 0 };
    const before = JSON.stringify(store.data);
    for (const file of files) {
      try {
        const sheets = await LTC.sheet.readSheets(await file.arrayBuffer());
        const bo = STAFF ? N.bosu(sheets, store.data.staff, recs(), store.id) : null;
        if (bo) { const ex = store.data.bosu = store.data.bosu || {}; bo.dones.forEach(([y, id]) => { if (ex[y]) delete ex[y][id]; }); bo.exempts.forEach(([y, id]) => { (ex[y] = ex[y] || {})[id] = 1; }); store.save(); store.data[KEY] = bo.list; add += bo.add; same += bo.same; bosu.n += 1; bosu.undone += bo.undone; bosu.exempt += bo.exempt; bo.unknown.forEach((n) => { if (!unknown.includes(n)) unknown.push(n); }); continue; }
        const eb = STAFF ? N.eduBook(sheets, store.data.staff, recs(), store.id) : null;
        if (eb) { store.data[KEY] = eb.list; add += eb.add; same += eb.same; book.n += eb.books; book.fill += eb.fill; book.cert += eb.cert; eb.unknown.forEach((n) => { if (!unknown.includes(n)) unknown.push(n); }); eb.twin.forEach((n) => { if (!twin.includes(n)) twin.push(n); }); eb.odd.forEach((n) => fail.push(n)); continue; }
        const r = N.merge(recs(), (sheets[0] || { rows: [] }).rows, store.data.clients, store.data.staff, store.id, WHO);
        if (r.noHead) { fail.push(file.name); continue; }
        store.data[KEY] = r.list; add += r.add; same += r.same; bad += r.bad; (r.dups || []).forEach((d) => pairs.push(d)); r.unknown.forEach((n) => { if (!unknown.includes(n)) unknown.push(n); });
      } catch (e) { fail.push(file.name); }
    }
    if ((add || book.fill || book.cert) && store.save() === false) { store.replaceAll(JSON.parse(before)); toast('저장하지 못했습니다.'); render(); return; }
    if (!pairs.length) render();
    const tell = (extra, kept) => { add += extra; same += kept; toast([`${book.n ? `교육일지 ${book.n}장에서 ` : ''}${add}건을 넣었습니다`, book.cert && `수료증이 있는 ${book.cert}건은 교육 내용만 더했습니다`, book.fill && `이미 있던 ${book.fill}건은 빈칸을 채웠습니다`, twin.length && `같은 이름이 여럿이라 넣지 않은 분 ${twin.length}명 (${twin.join(', ')})`, bosu.n && `보수교육 명단 ${bosu.n}개: 이수하지 않은 ${bosu.undone}줄, 면제 가능 ${bosu.exempt}줄은 기록하지 않았습니다(면제 가능은 통합 현황에 표시)`, same && `이미 있는 ${same}건은 넣지 않았습니다`, bad && `종류나 날짜를 알 수 없는 ${bad}줄은 건너뛰었습니다`, unknown.length && `찾지 못한 ${NOUN} ${unknown.length}명 (${unknown.slice(0, 3).join(', ')}${unknown.length > 3 ? ' 외' : ''})`, fail.length && `읽지 못한 파일 ${fail.length}개 (첫 줄에 '${NOUN}명'과 '종류'가 있어야 합니다)`].filter(Boolean).join(' · ') + '.'); };
    if (pairs.length) resolve(pairs, (out, kept) => tell(out.length, kept)); else tell(0, 0);
  }

  app.addEventListener('click', (e) => {
    if (LTC.notesUI.click(e)) return;
    const b = e.target.closest('[data-csel],[data-tab],#nt-cert,#nt-many,#nt-blank,#nt-filled,#nt-up,#nt-print');
    if (!b) return;
    if (b.dataset.csel) { sel = b.dataset.csel; render(); }
    else if (b.dataset.tab) { tab = b.dataset.tab; render(); }
    else if (b.id === 'nt-blank') LTC.ui.download(`${NOUN}기록_빈양식.xlsx`, LTC.sheet.writeXlsx(N.template(WHO), `${NOUN} 기록`));
    else if (b.id === 'nt-filled') LTC.ui.download(`${NOUN}기록_${today()}.xlsx`, LTC.sheet.writeXlsx(N.rowsOf(recs(), store.data.clients, store.data.staff, WHO), `${NOUN} 기록`));
    else if (b.id === 'nt-many') openMany();
    else if (b.id === 'nt-cert') document.getElementById('nt-certfile').click();
    else if (b.id === 'nt-up') document.getElementById('nt-file').click();
    else if (b.id === 'nt-print') window.print();
  });
  app.addEventListener('change', (e) => {
    if (e.target.id === 'nt-all') { all = e.target.checked; render(); }
    if (e.target.id === 'nt-certfile') { const files = Array.from(e.target.files || []); e.target.value = ''; if (files.length) certs(files); }
    if (e.target.id === 'nt-file') { const files = Array.from(e.target.files || []); e.target.value = ''; if (files.length) upload(files); }
  });
})();
