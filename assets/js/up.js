/* 자료 올리기 단추: 자료가 반영되는 화면마다 같은 창을 연다. 창(upload.html)이 무슨 자료인지, 누구 것인지 읽고, 다른 화면에서 넣는 표(청구자료, 공단 자료, 입금내역 등)는 그 화면으로 이어 준다 */
(() => {
  const LTC = window.LTC, { esc, toast, icon } = LTC.ui, INSIDE = document.body.classList.contains('embed');
  /* 화면 → [누구 자료, 종류, 단추 글]. 단추를 누른 곳은 읽은 글만으로 정하지 못할 때 참고만 하고, 다른 자료면 맞는 곳에 넣는다 */
  const AT = { home: ['', '', '자료 올리기'], clients: ['client', '', '자료 올리기'], staff: ['staff', '', '자료 올리기'], schedule: ['client', '', '일정·기록 올리기'], trip: ['', '', '공단 전송내역 올리기'], labor: ['staff', 'labor', '근로계약서 올리기'], billing: ['', '', '청구자료 올리기'], ledger: ['client', '', '입금내역 올리기'], eval: ['', '', '자료 올리기'],
    'c-home': ['client', '', '자료 올리기'], 'c-flow': ['client', '', '자료 올리기'], 'c-basic': ['client', '', '자료 올리기'], 'c-docs': ['client', '', '계약·동의서 올리기'], 'c-guide': ['client', 'safe', '안내자료 올리기'], 'c-assess': ['client', '', '기초평가 올리기'], 'c-plan': ['client', 'plan', '제공계획 올리기'], 'c-review': ['client', 'review', '결과평가 올리기'], 'c-visit': ['client', 'given', '급여기록 올리기'], 'c-weekly': ['client', '', '상태변화 올리기'], 'c-consult': ['client', 'consult', '상담일지 올리기'], 'c-duty': ['client', 'duty', '업무일지 올리기'], 'c-copay': ['client', '', '입금내역 올리기'], 'c-case': ['client', '', '자료 올리기'], 'c-end': ['client', '', '자료 올리기'],
    's-home': ['staff', '', '자료 올리기'], 's-flow': ['staff', '', '자료 올리기'], 's-basic': ['staff', '', '자료 올리기'], 's-docs': ['staff', '', '입사 서류 올리기'], 's-health': ['staff', 'health', '건강검진 올리기'], 's-notes': ['staff', '', '자료 올리기'], 's-talk': ['staff', 'talk', '상담일지 올리기'], 's-griev': ['staff', '', '자료 올리기'], 's-leave': ['staff', '', '자료 올리기'], 's-out': ['staff', '', '퇴사 서류 올리기'] };
  const btn = (at) => (AT[at] && !INSIDE ? `<button type="button" class="btn up" data-up="${esc(at)}">${icon('upload')}${AT[at][2]}</button>` : '');

  let dlg = null, job = null, queue = [], now = -1, loaded = 0; const late = { files: [], t: 0 };
  function box() {
    if (dlg) return dlg;
    dlg = document.createElement('dialog'); dlg.id = 'up-win'; dlg.className = 'big'; dlg.setAttribute('aria-label', '자료 올리기');
    dlg.innerHTML = '<div class="sheet"><div class="up-next" hidden></div><iframe title="자료 올리기"></iframe><div class="foot"><button type="button" class="btn" data-upclose autofocus>닫기</button></div></div>';
    document.body.appendChild(dlg);
    dlg.addEventListener('click', (e) => { if (e.target.closest('[data-upclose]')) shut(); const g = e.target.closest('[data-upgo]'); if (g) go(Number(g.dataset.upgo)); });
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); shut(); });
    dlg.querySelector('iframe').addEventListener('load', () => { loaded += 1; if (now >= 0) feed(queue[now], loaded); });
    return dlg;
  }
  async function shut() {
    if (up.busy) { toast('파일을 서버에 올리는 중입니다. 끝나면 닫아 주세요.'); return; }
    try { const w = dlg.querySelector('iframe').contentWindow; if (w.LTC && w.LTC.big) await w.LTC.big.idle(); } catch (e) { /* 이미 닫힌 창 */ }   // 넣은 기록을 다 적은 뒤에 닫는다
    now = -1; queue = []; job = null; dlg.querySelector('iframe').src = 'about:blank'; dlg.close();
    LTC.store.load(); LTC.ui.renderRail(); LTC.ui.render(); document.dispatchEvent(new Event('up-done'));
  }
  function strip() {
    const el = dlg.querySelector('.up-next'); el.hidden = !queue.length || now < 0;
    el.innerHTML = queue.length ? `<b>이어서 확인할 자료</b>${queue.map((q, i) => `<button type="button" class="btn small" data-upgo="${i}" aria-pressed="${i === now}">${q.seen && i !== now ? '✓ ' : ''}${esc(q.label)} ${q.files.length}개 → ${esc(q.to)}</button>`).join('')}` : '';
  }
  function go(i) { if (!queue[i]) return; now = i; queue[i].seen = true; strip(); dlg.querySelector('iframe').src = `${queue[i].page}.html?embed=1${queue[i].q ? '&' + queue[i].q : ''}`; }
  /* 다른 화면의 올리기 칸에 파일을 넘긴다: 그 칸이 생길 때까지 잠깐 기다린다 */
  function feed(q, turn, n = 0) {
    if (!q || turn !== loaded) return; const w = dlg.querySelector('iframe').contentWindow, el = w.document.querySelector(q.sel);
    if (!el) { if (n < 150) setTimeout(() => feed(q, turn, n + 1), 100); else toast('올리는 칸을 열지 못했습니다. 창을 닫고 다시 올려 주세요.'); return; }
    const dt = new w.DataTransfer(); q.files.forEach((f) => dt.items.add(new w.File([f], f.name))); el.files = dt.files; el.dispatchEvent(new w.Event('change', { bubbles: true }));
  }
  const up = LTC.up = {
    btn, AT, inside: INSIDE, busy: false, get job() { return job; },
    /* o: { who: client·staff·'', kind, pid: 서류 줄에서 올렸으면 그 사람, files: [File] } */
    open(o) { if (LTC.talkUI && !INSIDE && !o.plain && (o.files || []).length && o.files.every((f) => /\.(txt|srt|vtt)$/i.test(f.name))) { LTC.talkUI.looks(o.files).then((y) => (y ? LTC.talkUI.open(o.files) : up.open(Object.assign({}, o, { plain: true })))); return; }   // 상담녹음 글이면 방문과 수급자를 찾는 창으로
      box(); job = o; queue = []; now = -1; strip(); dlg.querySelector('iframe').src = 'upload.html?embed=1'; if (!dlg.open) dlg.showModal(); },
    pick(o) { const inp = document.createElement('input'); inp.type = 'file'; inp.multiple = true; if (o.accept) inp.accept = o.accept; inp.dataset.zip = 'own'; inp.addEventListener('change', () => { if (inp.files.length) up.open(Object.assign({ files: Array.from(inp.files) }, o)); }); inp.click(); },
    /* 창 안에서 부른다: 다른 화면에서 넣을 자료를 알려 두고(queue), 그 화면으로 옮긴다(go) */
    queue(list) { queue = list; }, go,
    /* 올린 칸에서 알아보지 못한 파일: 자료 올리기 창으로 넘겨 맞는 곳을 찾는다 → 넘겼는지 */
    other(files, who) { if (INSIDE || !files.length) return false; clearTimeout(late.t); late.files.push(...files); late.t = setTimeout(() => { const l = late.files; late.files = []; up.open({ who: who || '', kind: '', files: l }); }, 250); return true; },
  };
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-up]'); if (b) { const a = AT[b.dataset.up] || [b.dataset.up, '']; up.pick({ who: a[0], kind: a[1] }); } });
  /* ---------- 끌어다 놓기: 어느 화면에서나 파일이나 폴더를 놓으면 올라간다 ----------
     창이 열려 있으면 그 창의 파일 칸에, 그 화면에 올리는 칸이 있고 맞는 꼴이면 그 칸에, 아니면 자료 올리기 창으로 넘겨 맞는 곳을 찾는다 */
  const HERE = `#nh-file, #cf-file, #wk-file, #up-file, #drop input[type=file]${INSIDE ? ', #cp-file' : ''}`,   // 본인부담금 화면은 입금내역과 현금영수증을 가려야 해서 자료 올리기 창이 알아본다
    isFiles = (e) => !!e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
  const top = () => Array.from(document.querySelectorAll('dialog[open]')).pop(), slot = () => { const d = top(); return d ? d.querySelector('input[type=file]:not([data-seal])') : document.querySelector(HERE); };
  const fits = (f, accept) => !accept || accept.split(',').some((a) => { const k = a.trim().toLowerCase(); return k.endsWith('/*') ? f.type.startsWith(k.slice(0, -1)) : k[0] === '.' ? f.name.toLowerCase().endsWith(k) : f.type === k; });
  let veil = null, gone = 0; const hint = (on) => {
    clearTimeout(gone); if (on) gone = setTimeout(() => hint(false), 700);   // 끌고 있는 동안은 신호가 이어진다. 끊기면 치운다
    const d = top(); document.querySelectorAll('dialog.dropping').forEach((x) => { if (!on || x !== d) x.classList.remove('dropping'); });
    if (on && d) { if (slot()) d.classList.add('dropping'); return; }
    if (on && !veil) { veil = document.createElement('div'); veil.id = 'drop-veil'; veil.innerHTML = '<b>여기에 놓으면 올라갑니다</b>'; document.body.appendChild(veil); } else if (!on && veil) { veil.remove(); veil = null; }
  };
  // 폴더를 놓으면 그 안의 파일을 모두 꺼낸다
  async function dropped(dt) {
    const all = Array.from(dt.files), items = Array.from(dt.items || []).map((i) => (i.webkitGetAsEntry ? i.webkitGetAsEntry() : null)).filter(Boolean); if (!items.some((x) => x.isDirectory)) return all;
    const out = [], walk = async (x) => { if (x.isFile) { const f = await new Promise((ok, no) => x.file(ok, no)); if (!/^(\.|~\$)|^(Thumbs\.db|desktop\.ini)$/i.test(f.name)) out.push(f); return; } const rd = x.createReader(); for (;;) { const l = await new Promise((ok, no) => rd.readEntries(ok, no)); if (!l.length) break; for (const y of l) await walk(y); } };
    for (const x of items) await walk(x); return out;
  }
  document.addEventListener('dragover', (e) => { if (!isFiles(e)) return; if (e.defaultPrevented) { hint(false); return; } e.preventDefault(); const no = top() && !slot(); e.dataTransfer.dropEffect = no ? 'none' : 'copy'; hint(!no); });
  document.addEventListener('dragleave', (e) => { if (!e.relatedTarget) hint(false); });
  document.addEventListener('drop', async (e) => {
    hint(false); if (!isFiles(e) || e.defaultPrevented) return; e.preventDefault();
    const el = slot(), inDlg = !!top(); if (inDlg && !el) return;
    let files; try { files = await dropped(e.dataTransfer); } catch (err) { toast('놓은 파일을 읽지 못했습니다. 다시 놓아 주세요.'); return; } if (!files.length) { toast('폴더 안에 파일이 없습니다.'); return; }
    if (!inDlg && !INSIDE && !(el && files.every((f) => fits(f, el.accept)))) { up.open({ who: '', kind: '', files }); return; }
    if (!el) return; const ok = files.filter((f) => fits(f, el.accept)); if (!ok.length) { toast('이 칸에는 올릴 수 없는 파일입니다.'); return; }
    const dt = new DataTransfer(); (el.multiple ? (el.name ? Array.from(el.files || []) : []).concat(ok) : ok.slice(0, 1)).forEach((f) => dt.items.add(f)); el.files = dt.files; el.dispatchEvent(new Event('change', { bubbles: true }));
    if (ok.length < files.length) toast(`${files.length - ok.length}개는 이 칸에 올릴 수 없는 파일이라 뺐습니다.`); else if (el.name) toast(`파일 ${ok.length}개를 붙였습니다. 저장을 누르세요.`);
  });
  // '자료 올리기' 칸에는 파일을 끌어다 놓아도 된다
  ['dragover', 'dragleave', 'drop'].forEach((k) => document.addEventListener(k, (e) => { const b = e.target.closest && e.target.closest('[data-up]'); if (!b) return; e.preventDefault(); b.classList.toggle('over', k === 'dragover'); if (k === 'drop' && isFiles(e)) { const a = AT[b.dataset.up] || [b.dataset.up, '']; dropped(e.dataTransfer).then((files) => { if (files.length) up.open({ who: a[0], kind: a[1], files }); }); } }));
})();
