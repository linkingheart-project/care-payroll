/* 여러 명 추가 창: 붙여 넣기나 파일 → 열 맞추기 → 미리보기 → 추가. 직원과 수급자가 같이 쓴다 */
(() => {
  const LTC = window.LTC;
  const { $, esc, select, csv, toast, dropzone } = LTC.ui;

  /* o: { title, who, rules(LTC.staffImport 등), example, blankName, defaults(): html, read(form): 기본값,
          build(info): 줄 목록, columns: [[제목, (item) => html]], commit(추가할 줄, 고칠 줄) } */
  LTC.openImport = (dlg, o) => {
    const { FIELDS, TEMPLATE, detect } = o.rules;
    const hide = (v) => (/^L\d{10}/.test(v) ? 'L******' + v.replace(/-\d+$/, '').slice(-4) : o.rules.maskSample ? o.rules.maskSample(v) : v);
    let sheets = [], at = 0, header = -1, mapping = [], items = [], fix = true, source = ''; // 이미 등록된 사람은 새 자료로 덮어쓴다
    const picked = new Map(); // 직접 켜고 끈 줄

    dlg.innerHTML = `<form method="dialog" novalidate><div class="body"><h2 id="dlg-title">${o.title}</h2>
      <div class="drop" id="drop">
        <label class="f">엑셀에서 표를 복사해 여기에 붙여 넣으세요<textarea id="paste" rows="4" spellcheck="false" placeholder="${esc(o.example)}"></textarea></label>
        <div class="actions"><label class="btn">엑셀·CSV 파일 고르기<input type="file" class="sr" multiple accept=".xlsx,.csv,.tsv,.txt,.xls,.htm,.html,.zip"></label>
        <button type="button" class="link" id="blank">빈 양식 받기</button>${o.filled ? '<button type="button" class="link" id="filled">채운 양식 받기</button>' : ''}<span class="hint">파일을 끌어다 놓아도 됩니다. 파일은 이 컴퓨터에서만 읽습니다.</span></div>
      </div>
      <p class="notice error" id="problem" role="alert" hidden></p>
      <div id="result"></div></div>
      <div class="foot"><button type="button" class="btn" id="cancel">닫기</button><button type="submit" class="btn main" id="go" disabled>추가</button></div></form>`;
    const form = $('form', dlg), result = $('#result', dlg), go = $('#go', dlg), problem = $('#problem', dlg);

    const fail = (text) => { problem.textContent = text; problem.hidden = !text; };
    function load(list, from, raw) {
      sheets = list.filter((s) => s.rows.length); at = 0; source = from || ''; picked.clear();
      const paper = sheets.filter((s) => LTC.sheet.isPaper(s.rows)).length; // 업무수행일지·평가지에도 이름 칸이 있어 명단으로 잘못 읽히지 않게 한다
      if (paper && paper === sheets.length) {
        if (raw && !LTC.up.inside) { dlg.close(); LTC.up.other(raw, o.who === '직원' ? 'staff' : 'client'); return; }
        sheets = []; items = []; result.innerHTML = ''; count(); fail(`일지나 평가 서식이라 ${o.who} 명단으로 넣지 않습니다. ‘시스템 옮겨 오기’에 올리면 사람별로 나눠 기록에 넣습니다.`); return;
      }
      if (paper) { sheets = sheets.filter((s) => !LTC.sheet.isPaper(s.rows)); source = `${source} 일지·평가 서식 ${paper}장은 명단이 아니어서 뺐습니다. ‘시스템 옮겨 오기’에 올리세요.`.trim(); }
      if (!sheets.length) { result.innerHTML = ''; go.disabled = true; fail(from ? '표에 읽을 내용이 없습니다.' : ''); return; }
      // 이름 열이 있는 시트를 먼저 보여 준다
      const good = sheets.findIndex((s) => detect(s.rows).header >= 0);
      if (good < 0 && raw && !LTC.up.inside) { dlg.close(); LTC.up.other(raw, o.who === '직원' ? 'staff' : 'client'); return; } // 명단이 아니면 맞는 곳을 찾는다
      at = Math.max(0, good);
      fail(''); sheet();
    }
    function sheet() { ({ header, mapping } = detect(sheets[at].rows)); picked.clear(); draw(); }

    const usable = (it) => (it.old ? fix : true);
    const on = (it) => usable(it) && (picked.has(it.line) ? picked.get(it.line) : it.old ? !it.problems.length : it.ok);

    function draw() {
      const rows = sheets[at].rows;
      const keep = form.elements.namedItem('d-ready') ? o.read(form) : null;
      const named = mapping.includes('name');
      const sample = (i) => rows.slice(header + 1).map((r) => r[i]).filter(Boolean).slice(0, 2).map(hide).join(', ');
      const options = [['', '사용 안 함']].concat(FIELDS.map((f) => [f.id, f.label]));
      items = named ? o.build({ rows, header, mapping, defaults: keep || o.read(null) }) : [];
      const olds = items.filter((x) => x.old).length;
      result.innerHTML = `
        ${source ? `<p class="hint">${esc(source)}</p>` : ''}
        ${sheets.length > 1 ? `<label class="f" style="max-width:320px">시트${select(sheets.map((s, i) => [i, `${s.name} (${s.rows.length}줄)`]), at, { id: 'sheet' })}</label>` : ''}
        <h3>열 맞추기</h3>
        <p class="hint">${header >= 0 ? `${header + 1}번째 줄을 제목으로 보고 자동으로 맞췄습니다. 다르면 바꾸세요.` : '제목 줄이 없어 값을 보고 맞췄습니다. 꼭 확인하세요.'}</p>
        <div class="maps">${mapping.map((id, i) => ({ id, i })).filter(({ i }) => rows.some((r) => r[i])).map(({ id, i }) => `<label class="f${id ? '' : ' off'}"><span class="over">${esc((header >= 0 && rows[header][i]) || `${i + 1}번째 열`)}</span>${select(options, id, { 'data-col': i })}<span class="hint">${esc(sample(i)) || '빈 열'}</span></label>`).join('')}</div>
        <h3>표에 없는 항목</h3><input type="hidden" name="d-ready">${o.defaults(keep)}
        ${olds ? `<label class="k"><input type="checkbox" id="fix"${fix ? ' checked' : ''}><span>이미 등록된 ${o.who} ${olds}명은 새 자료로 덮어쓰기<span class="hint">표에 적힌 항목만 바꾸고 나머지는 그대로 둡니다. 끄면 새로 온 ${o.who}만 추가합니다.</span></span></label>` : ''}
        <div id="preview"></div>`;
      preview();
    }

    function preview() {
      const box = $('#preview', dlg);
      if (!mapping.includes('name')) { box.innerHTML = '<p class="notice error">이름 열을 골라야 추가할 수 있습니다.</p>'; count(); return; }
      if (!items.length) { box.innerHTML = '<p class="notice error">이름이 적힌 줄이 없습니다.</p>'; count(); return; }
      const sorted = items.slice().sort((a, b) => (!!b.problems.length - !!a.problems.length) || a.line - b.line);
      box.innerHTML = `<h3>미리보기 ${items.length}명</h3><div class="scroll tall" tabindex="0"><table>
        <thead><tr><th scope="col" class="w0"><span class="sr">추가할지</span></th>${o.columns.map(([t]) => `<th scope="col">${t}</th>`).join('')}<th scope="col">확인할 점</th></tr></thead>
        <tbody>${sorted.map((it) => `<tr class="${on(it) ? '' : 'dim'}"><td><input type="checkbox" data-line="${it.line}" aria-label="${esc((it.staff || it.client).name)} 추가"${on(it) ? ' checked' : ''}${usable(it) ? '' : ' disabled'}></td>
          ${o.columns.map(([, f], i) => (i ? `<td>${f(it)}</td>` : `<th scope="row">${f(it)}</th>`)).join('')}
          <td>${[it.same && `<span class="line">${esc(it.same)}</span>`].concat(it.problems.map((t) => `<span class="line neg">${esc(t)}</span>`), it.notes.map((t) => `<span class="line hint">${esc(t)}</span>`)).filter(Boolean).join('')}</td></tr>`).join('')}</tbody></table></div>`;
      count();
    }

    function count() {
      const use = items.filter(on), old = use.filter((x) => x.old).length, add = use.length - old;
      go.disabled = !use.length;
      go.textContent = [add && `${add}명 추가`, old && `${old}명 고치기`].filter(Boolean).join(', ') || '추가';
    }

    $('#paste', dlg).addEventListener('input', (e) => {
      try { load(e.target.value.trim() ? [{ name: '', rows: LTC.sheet.parseText(e.target.value) }] : [], ''); } catch (err) { fail(err.friendly ? err.message : '붙여 넣은 내용을 읽지 못했습니다. 표 전체를 다시 복사해 보세요.'); }
    });
    dropzone($('#drop', dlg), (files) => {
      $('#paste', dlg).value = '';
      const all = Array.from(files);   // 여러 파일을 고르면 시트 목록에 모두 넣는다
      Promise.all(all.map((file) => file.arrayBuffer().then(LTC.sheet.readSheets).then((list) => (all.length > 1 ? list.map((s) => ({ name: `${file.name}${s.name ? ` · ${s.name}` : ''}`, rows: s.rows })) : list))))
        .then((lists) => load([].concat(...lists), all.length > 1 ? `파일 ${all.length}개를 읽었습니다. ‘시트’에서 하나씩 골라 추가하세요.` : all[0].name, all))
        .catch((err) => { if (!LTC.up.inside) { dlg.close(); LTC.up.other(all, o.who === '직원' ? 'staff' : 'client'); return; } result.innerHTML = ''; items = []; count(); fail(err.friendly ? err.message : '파일을 읽지 못했습니다. 엑셀에서 .xlsx로 다시 저장한 뒤 시도하세요.'); });
    });
    dlg.onclick = (e) => {
      if (e.target.id === 'cancel') dlg.close();
      if (e.target.id === 'blank') csv(o.blankName, [TEMPLATE]);
      if (e.target.id === 'filled') {
        const rows = o.filled();
        if (rows.length < 2) { toast(`등록된 ${o.who}이 없습니다.`); return; }
        LTC.ui.download(o.filledName, LTC.sheet.writeXlsx(rows, o.who), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        toast(`등록된 ${o.who} ${rows.length - 1}명을 채운 양식을 받았습니다.`);
      }
    };
    dlg.onclose = () => { dlg.onclick = null; dlg.onclose = null; dlg.innerHTML = ''; };
    result.addEventListener('change', (e) => {
      const t = e.target;
      if (t.id === 'sheet') { at = Number(t.value); sheet(); return; }
      if (t.dataset.col) {
        const col = Number(t.dataset.col);
        mapping = mapping.map((id, i) => (i === col ? t.value : id === t.value ? '' : id)); // 한 항목은 한 열에만
        picked.clear(); draw();
        const again = $(`[data-col="${col}"]`, result); if (again) again.focus();
        return;
      }
      if (t.id === 'fix') { fix = t.checked; preview(); return; }
      if (t.dataset.line) { picked.set(Number(t.dataset.line), t.checked); t.closest('tr').classList.toggle('dim', !t.checked); count(); return; }
      if (t.name && t.name.startsWith('d-') && mapping.includes('name')) { items = o.build({ rows: sheets[at].rows, header, mapping, defaults: o.read(form) }); preview(); }
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const use = items.filter(on);
      if (!use.length) return;
      const text = o.commit(use.filter((x) => !x.old), use.filter((x) => x.old), o.read(form));
      dlg.close(); toast(text);
    });
    dlg.classList.add('big');
    dlg.showModal();
  };
})();
