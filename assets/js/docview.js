/* 서류 조회 창: 적힌 내용, 서류 모양, 붙인 파일을 내려받지 않고 그 자리에서 보여 준다
   open({ title, facts: [[이름, 글]], paper: 종이 글, files: [{ path, name }], say, acts: [[단추 글, 할 일, 모양]] }) */
(() => {
  const LTC = window.LTC, { esc, toast } = LTC.ui, FS = () => (LTC.cloud && LTC.cloud.files) || { on: false }, extOf = (n) => (/\.([A-Za-z0-9]{1,5})$/.exec(n || '') || ['', ''])[1].toLowerCase();
  const IMG = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp'], TEXT = ['hwp', 'hwpx', 'docx', 'txt'], SHEET = ['xlsx', 'xls', 'csv'], STEP = 6;
  const size = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1)}MB` : n ? `${Math.max(1, Math.round(n / 1024))}KB` : '');

  /* 엑셀 표: 아무것도 없는 칸은 빼고 보인다 */
  function sheetRows(rows) { const cols = Array.from({ length: 40 }, (_, i) => i).filter((i) => rows.some((r) => r[i] != null && String(r[i]).trim())); return rows.map((r) => `<tr>${cols.map((i) => `<td>${esc(r[i] == null ? '' : String(r[i]))}</td>`).join('')}</tr>`).join(''); }
  function save(name, blob) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name || 'file'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); }
  async function download(file) { const blob = await FS().get(file.path); if (!blob) { toast('파일을 불러오지 못했습니다. 로그인 상태를 확인하세요.'); return; } save(file.name, blob); }

  /* 파일 하나를 칸 안에 그린다: 사진과 PDF는 그림으로, 한글·워드는 글로, 엑셀은 표로 */
  async function draw(box, file, alive) {
    const say = (t) => { box.innerHTML = `<p class="dv-say">${esc(t)}</p>`; }, e = extOf(file.name); say('불러오는 중입니다.');
    let blob = null; try { blob = await FS().get(file.path); } catch (err) { /* 아래에서 알린다 */ } if (!alive()) return; if (!blob) { say(FS().on ? '파일을 불러오지 못했습니다. 인터넷 연결을 확인하고 다시 여세요.' : '로그인하면 파일을 볼 수 있습니다.'); return; }
    const item = { name: file.name, blob: async () => blob }, R = LTC.fileRead;
    if ((IMG.includes(e) || e === 'pdf') && R) {
      box.innerHTML = ''; let at = 1;
      const more = async () => { const l = await R.view(item, at); if (!alive()) return 0; l.forEach((c, i) => { c.className = 'dv-page'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', e === 'pdf' ? `${file.name} ${at + i}쪽` : file.name); box.append(c); }); at += l.length; return l.length; };
      const n = await more(); if (!alive()) return; if (!n) { say('이 파일은 미리 볼 수 없습니다. 내려받아 확인하세요.'); return; }
      if (e === 'pdf' && n === STEP) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn dv-more'; b.textContent = '다음 쪽 보기'; b.onclick = async () => { b.disabled = true; const k = await more(); b.disabled = false; if (k === STEP) box.append(b); else b.remove(); }; box.append(b); } return;
    }
    if (TEXT.includes(e) && R) { const r = await R.read(item, () => true); if (!alive()) return; const t = (r.pages || []).join('\n').trim(); if (t) { box.innerHTML = `<pre class="dv-text">${esc(t.slice(0, 60000))}</pre>`; return; } }
    if (SHEET.includes(e) && LTC.sheet && e !== 'csv') { try { const s = (await LTC.sheet.readSheets(await blob.arrayBuffer())).filter((x) => x.rows.length); if (!alive()) return; if (s.length) { box.innerHTML = s.slice(0, 5).map((x) => `<div class="scroll"><table class="dv-sheet" data-nosort data-nonum><caption>${esc(x.name || '')}</caption><tbody>${sheetRows(x.rows.slice(0, 200))}</tbody></table></div>`).join(''); return; } } catch (err) { /* 아래에서 알린다 */ } }
    if (alive()) say('이 파일은 미리 볼 수 없습니다. 내려받아 확인하세요.');
  }

  function open(o) {
    const old = document.getElementById('dv-dlg'); if (old) old.close();
    const files = (o.files || []).filter((x) => x && x.path), dlg = document.createElement('dialog'), facts = (o.facts || []).filter(([k]) => k); let on = true, view = o.paper || !files.length ? 'paper' : 'file';   // 적은 내용이 먼저, 붙인 파일은 누르면
    dlg.id = 'dv-dlg'; dlg.setAttribute('aria-labelledby', 'dv-title');
    const both = !!o.paper && files.length > 0;
    dlg.innerHTML = `<div class="dv"><div class="dv-top"><h2 id="dv-title">${esc(o.title || '서류')}</h2>${both ? `<span class="vmode" role="group" aria-label="보는 것"><button type="button" data-dv="paper" aria-pressed="true">적은 내용</button><button type="button" data-dv="file" aria-pressed="false">붙인 파일 ${files.length}</button></span>` : ''}${LTC.stepBar ? LTC.stepBar(o.steps) : ''}<button type="button" class="dv-x" data-dv="close" aria-label="닫기">✕</button></div>
      <div class="dv-body" tabindex="0" role="region" aria-label="서류 내용">${o.say ? `<p class="dv-note">${esc(o.say)}</p>` : ''}${facts.length ? `<dl class="blk-t dv-facts">${facts.map(([k, v, wide]) => `<div${wide ? ' class="full"' : ''}><dt>${esc(k)}</dt><dd${v ? '' : ' class="no"'}>${v ? esc(v) : '안 씀'}</dd></div>`).join('')}</dl>` : ''}
      <div class="dv-files"${view === 'file' && files.length ? '' : ' hidden'}>${files.map((x, i) => `<section class="dv-file"><header><b>${esc(x.name || '파일')}</b><span class="hint">${size(x.size)}</span><button type="button" class="btn small" data-dvget="${i}">내려받기</button></header><div class="dv-draw" data-i="${i}"></div></section>`).join('')}</div>
      ${o.paper ? `<div class="dv-paper ppw-body"${view === 'paper' ? '' : ' hidden'}>${o.paper}</div>` : ''}</div>
      <div class="foot">${(o.acts || []).map(([l, , c], i) => `<button type="button" class="btn${c ? ` ${c}` : ''}" data-dvact="${i}">${esc(l)}</button>`).join('')}${o.paper ? '<button type="button" class="btn" data-dv="print">인쇄</button>' : ''}<button type="button" class="btn" data-dv="close">닫기</button></div></div>`;
    document.body.append(dlg);
    const paper = dlg.querySelector('.dv-paper'), fit = () => { if (!paper || paper.hidden) return; if (LTC.formPapers) LTC.formPapers.fit(paper); const pp = Array.from(paper.querySelectorAll('.pp')); if (!pp.length) return; paper.style.setProperty('--z', 1); const w = Math.max(...pp.map((x) => x.offsetWidth)); paper.style.setProperty('--z', Math.min(1, (paper.clientWidth - 24) / w).toFixed(3)); };
    const size0 = () => fit(); window.addEventListener('resize', size0); dlg.addEventListener('close', () => { on = false; window.removeEventListener('resize', size0); dlg.remove(); });
    dlg.addEventListener('click', (e) => {
      const st = e.target.closest('[data-rd-step]'); if (st) { const d = st.dataset.rdStep; o.steps.go(Number(d)); const n = document.querySelector(`#dv-dlg [data-rd-step="${d}"]:not([disabled])`); if (n) n.focus({ preventScroll: true }); return; }
      const g = e.target.closest('[data-dvget]'), a = e.target.closest('[data-dvact]'), b = e.target.closest('[data-dv]');
      if (g) download(files[Number(g.dataset.dvget)]); else if (a) { const f = o.acts[Number(a.dataset.dvact)][1]; dlg.close(); f(); }
      else if (b) { const k = b.dataset.dv; if (k === 'close') dlg.close(); else if (k === 'print') { if (LTC.print) LTC.print.open({ title: `${o.title} 인쇄`, sign: false, jobs: () => [() => o.paper] }); } else { view = k; dlg.querySelectorAll('.vmode [data-dv]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.dv === k))); dlg.querySelector('.dv-files').hidden = k !== 'file'; paper.hidden = k !== 'paper'; fit(); load(); } }
    });
    let got = false; const load = () => { if (got || view !== 'file') return; got = true; dlg.querySelectorAll('.dv-draw').forEach((x) => draw(x, files[Number(x.dataset.i)], () => on).catch(() => { if (on) x.innerHTML = '<p class="dv-say">파일을 읽지 못했습니다. 내려받아 확인하세요.</p>'; })); };
    dlg.showModal(); dlg.querySelector('.dv-body').focus({ preventScroll: true }); fit(); load();
    return dlg;
  }
  /* 파일만 볼 때 */
  const files = (list, title) => open({ title: title || (list[0] || {}).name || '붙인 파일', files: list });
  LTC.docView = { open, files, draw, download };
})();
