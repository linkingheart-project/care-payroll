/* 청구내역 올리기: 공단 청구내역상세 엑셀을 읽어 달마다 실적에 넣는다 */
(() => {
  const LTC = window.LTC, { store, fmt, claims } = LTC;
  const { app, $, bar, esc, won, monthLabel, start, render, select, dropzone, toast, notices, link } = LTC.ui;

  let files = [];       // { name, rows, header, mapping, parsed, error }
  let reading = false;
  let keepManual = false;
  let done = null;      // 방금 넣은 결과
  const skip = new Set(); // 넣지 않기로 한 달
  let modes = {};         // 달마다 고른 심사불능 처리. 고르지 않으면 그 달에 전에 고른 것, 없으면 마지막에 고른 것
  const MODES = { sales: '모두 넣기 (급여와 매출)', hours: '근무시간만 넣기 (급여만, 매출 제외)', skip: '모두 빼기 (급여와 매출 모두 제외)' };
  function modeOf(ym) {
    const last = (store.data.claimLog || []).filter((x) => x.ym === ym && x.mode).pop();
    return [modes[ym], last && last.mode, store.data.claimRejected].find((k) => MODES[k]) || 'hours';
  }

  const read = (f) => { f.parsed = claims.parse(f); return f; };

  async function open(list) {
    reading = true; done = null; render();
    const next = [];
    for (const file of list) {
      try {
        const sheets = await LTC.sheet.readSheets(await file.arrayBuffer());
        const s = sheets.map((x) => ({ rows: x.rows, found: claims.detect(x.rows) })).sort((a, b) => b.found.mapping.filter(Boolean).length - a.found.mapping.filter(Boolean).length)[0];
        if (!s) throw Object.assign(new Error('파일에 읽을 표가 없습니다.'), { friendly: true });
        next.push(read({ name: file.name, rows: s.rows, header: Math.max(0, s.found.header), mapping: s.found.mapping }));
      } catch (err) {
        next.push({ name: file.name, error: err.friendly ? err.message : '파일을 읽지 못했습니다. 공단에서 받은 엑셀 파일인지 확인하세요.' });
      }
    }
    files = files.filter((f) => !next.some((x) => x.name === f.name)).concat(next);
    skip.clear();
    reading = false; render();
  }

  // 파일마다 읽은 달을 모은다. 같은 달이 두 파일에 있으면 방문이 많은 쪽을 쓴다
  function months() {
    const best = {};
    files.filter((f) => f.parsed).forEach((f) => f.parsed.months.forEach((m) => {
      const x = { m, file: f.name };
      if (!best[m.ym] || best[m.ym].m.count < m.count) best[m.ym] = Object.assign(x, { other: best[m.ym] && best[m.ym].file }); else best[m.ym].other = f.name;
    }));
    const list = Object.values(best).sort((a, b) => (a.m.ym < b.m.ym ? -1 : 1));
    list.forEach((x) => {
      x.denied = { count: x.m.rejected, amount: x.m.lost, mode: modeOf(x.m.ym) };
      x.m = claims.choose(x.m, x.denied.mode);
      x.plan = claims.plan(store.data, x.m);
    });
    const usual = list.map((x) => x.m.clients.length).concat(Object.values(store.data.months).map((m) => new Set(m.visits.map((v) => v.clientId)).size)).sort((a, b) => b - a)[0] || 0;
    list.forEach((x) => { x.few = usual >= 4 && x.m.clients.length < usual / 3; });
    return list;
  }

  function notesOf({ m, plan, few, other, denied }) {
    const out = [];
    const add = (bad, text) => out.push(`<span class="line${bad ? ' neg' : ' hint'}">${text}</span>`);
    if (plan.closed) add(true, '급여를 마감한 달이라 넣을 수 없습니다. 급여대장에서 마감을 먼저 푸세요.');
    if (few) add(true, `수급자가 ${m.clients.length}명으로 다른 달보다 훨씬 적습니다. 일부만 조회해서 받은 파일인지 확인하세요.`);
    if (plan.before) add(false, `전에 올린 ${fmt(plan.before)}건을 이 파일로 바꿉니다.`);
    if (m.repeated) add(false, `심사불능 뒤 다시 청구한 ${m.repeated}줄은 한 번만 셌습니다.`);
    if (denied.count) {
      out.push(`<label class="line denied"><span class="neg">심사불능으로 남은 ${fmt(denied.count)}건 (${won(denied.amount)})</span>${select(claims.REJECTED_MODES.map((k) => [k, MODES[k]]), denied.mode, { 'data-denied': m.ym, 'data-key': 'denied-' + m.ym, disabled: plan.closed ? '' : null })}</label>`);
      if (denied.mode === 'skip') add(false, '실제로 일한 방문이면 급여는 줘야 합니다. 잘못 올린 건일 때만 빼세요.');
      if (denied.mode === 'sales') add(false, '공단에서 받지 못하면 매출이 실제보다 많게 나옵니다.');
    }
    if (m.over) add(false, `월 한도 초과 ${m.over}건은 공단 청구액만 매출로 잡습니다.`);
    if (m.noWorker) add(true, `직원 이름이 없는 방문이 ${m.noWorker}건 있습니다.`);
    Object.entries(m.unknown).forEach(([label, n]) => add(true, `모르는 수가라 넣지 않음: ${esc(label)} ${n}건`));
    if (other) add(false, `같은 달 파일이 둘이라 방문이 많은 쪽을 씁니다(${esc(other)} 제외).`);
    return out.join('') || '–';
  }

  function dropHtml() {
    return `<div class="drop big" id="drop"><p class="strong">${reading ? '파일을 읽고 있습니다…' : '공단 청구내역상세 엑셀을 여기에 끌어다 놓으세요'}</p>
      <p class="hint">여러 달 파일을 한꺼번에 올려도 됩니다. 파일은 이 컴퓨터에서만 읽고 어디로도 보내지 않습니다.</p>
      <label class="btn${files.length ? '' : ' main'}">파일 고르기<input type="file" class="sr" multiple accept=".xlsx,.csv,.xls"></label></div>`;
  }

  function mapHtml() {
    const f = files.find((x) => x.parsed);
    if (!f) return `<section class="panel"><h2>자동으로 맞추는 열</h2><ul class="plain">${claims.FIELDS.map((x) => `<li>${x.label.replace(/\(.*\)/, '')}</li>`).join('')}</ul></section>`;
    const head = f.rows[f.header];
    const bad = files.some((x) => x.parsed && x.parsed.missing.length);
    return `<section class="panel"><h2>자동으로 맞춘 열</h2>
      <details${bad ? ' open' : ''}><summary>${head.filter((h, i) => f.mapping[i]).length}개 열을 맞췄습니다. 확인하거나 바꾸기</summary>
      <div class="maps one">${head.map((h, i) => `<label class="f"><span>${esc(h || `${i + 1}번째 열`)}</span>${select([['', '사용 안 함']].concat(claims.FIELDS.map((x) => [x.id, x.label])), f.mapping[i], { 'data-col': i, 'data-key': 'col-' + i })}</label>`).join('')}</div></details>
      <p class="hint">인정관리번호는 같은 이름을 가리는 데 쓰는 끝 네 자리만 저장합니다.</p></section>`;
  }

  function resultHtml(list) {
    const errors = files.filter((f) => f.error || f.parsed.missing.length);
    const use = list.filter((x) => !x.plan.closed && !skip.has(x.m.ym));
    const uniq = (f) => new Set(use.flatMap(f)).size;
    const manual = LTC.sum(use, (x) => x.plan.manual);
    const blocked = errors.length ? `<ul class="checks">${errors.map((f) => `<li class="error"><b>수정</b><span><strong>${esc(f.name)}</strong> ${esc(f.error || `${f.parsed.missing.join(', ')} 열을 찾지 못했습니다. 위에서 열을 맞춰 주세요.`)}</span></li>`).join('')}</ul>` : '';
    if (!list.length) return blocked;
    return `${blocked}
      <h2>읽은 결과</h2>
      <dl class="figures"><div><dt>방문</dt><dd>${fmt(LTC.sum(use, (x) => x.m.count))}건</dd></div><div><dt>수급자</dt><dd>${uniq((x) => x.m.clients.map((c) => c.name + c.tail))}명</dd></div>
        <div><dt>직원</dt><dd>${uniq((x) => x.m.workers)}명</dd></div><div><dt>공단 수가 합계</dt><dd>${won(LTC.sum(use, (x) => x.m.total))}</dd></div></dl>
      <div class="scroll"><table><thead><tr><th scope="col" class="w0"><span class="sr">넣을지</span></th><th scope="col">달</th><th scope="col" class="r">방문</th><th scope="col" class="r">수급자</th><th scope="col" class="r">직원</th><th scope="col" class="r">수가 합계</th><th scope="col">확인할 점</th></tr></thead>
        <tbody>${list.map((x) => `<tr class="${use.includes(x) ? '' : 'dim'}"><td><input type="checkbox" data-month-use="${x.m.ym}" data-key="use-${x.m.ym}" aria-label="${monthLabel(x.m.ym)} 넣기"${use.includes(x) ? ' checked' : ''}${x.plan.closed ? ' disabled' : ''}></td>
          <th scope="row" class="nw">${monthLabel(x.m.ym)}</th><td class="r">${fmt(x.m.count)}건</td><td class="r">${x.m.clients.length}명</td><td class="r">${x.m.workers.length}명</td><td class="r">${won(x.m.total)}</td><td>${notesOf(x)}</td></tr>`).join('')}</tbody></table></div>
      ${manual ? `<label class="f" style="max-width:420px;margin-top:18px">직접 넣은 방문 실적 ${manual}줄${select([['', '지우고 청구내역으로 바꾸기'], ['keep', '그대로 두고 청구내역 더하기']], keepManual ? 'keep' : '', { id: 'manual', 'data-key': 'manual' })}<span class="hint">같은 방문이 양쪽에 있으면 두 번 세게 됩니다.</span></label>` : ''}
      <button type="button" class="btn main full" id="apply" style="margin-top:18px"${use.length ? '' : ' disabled'}>${use.length === 1 ? `${monthLabel(use[0].m.ym)} 실적에 넣기` : `${use.length}개월 실적에 넣기`}</button>`;
  }

  function doneHtml() {
    const { staff, clients, short, months: list } = done;
    return `<section class="panel good"><h2>${list.length === 1 ? monthLabel(list[0]) : `${list.length}개월`} 실적을 넣었습니다</h2>
      <p>${staff || clients ? `새 직원 ${staff}명, 새 수급자 ${clients}명을 함께 등록했습니다.` : '모두 이미 등록된 직원과 수급자입니다.'}${short ? ` 새 직원 중 월 60시간 미만으로 일한 ${short}명은 국민연금과 건강보험을 꺼 두었으니 실제 가입 여부를 확인하세요.` : ''}</p>
      <h3>청구내역에 없어서 직접 넣어야 하는 것</h3>
      <ul><li>직원 급여: <a href="${link('contracts')}">급여계약</a>에서 템플릿에 금액을 넣고 한 번에 적용하세요. 그 방문을 한 직원이 골라져 있습니다.</li>
      <li>수급자 등급과 본인부담 구분: <a href="${link('clients')}">수급자</a>의 ‘여러 명 추가’에 명단을 붙여 넣으면 한 번에 채워집니다.</li></ul>
      <div class="actions"><a class="btn main" href="${link('contracts')}">급여계약으로 가기</a><a class="btn" href="${link('services')}">서비스 실적 보기</a></div></section>`;
  }

  function logHtml() {
    const log = store.data.claimLog || [];
    if (!log.length) return '';
    return `<h2>올린 기록</h2><div class="scroll"><table><thead><tr><th scope="col">올린 날</th><th scope="col">달</th><th scope="col">파일</th><th scope="col" class="r">방문</th><th scope="col" class="r">수가 합계</th></tr></thead>
      <tbody>${log.slice().reverse().slice(0, 24).map((x) => `<tr><td class="nw">${esc(x.at)}</td><td class="nw">${monthLabel(x.ym)}</td><td>${esc(x.file)}${x.denied ? `<span class="sub">심사불능 ${fmt(x.denied)}건 ${MODES[x.mode].split(' (')[0]}</span>` : ''}</td><td class="r">${fmt(x.count)}건</td><td class="r">${won(x.total)}</td></tr>`).join('')}</tbody></table></div>`;
  }

  start(() => {
    const list = months();
    app.innerHTML = `${bar('청구내역 올리기', files.length ? '<button type="button" class="btn" id="clear">파일 모두 빼기</button>' : '')}${notices(LTC.ui.month())}
      ${done ? doneHtml() : ''}
      <div class="split">${dropHtml()}${mapHtml()}</div>
      ${files.length ? resultHtml(list) : ''}
      ${logHtml()}`;
    dropzone($('#drop'), open);
  });

  app.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.col) {
      const col = Number(t.dataset.col), first = files.find((f) => f.parsed), head = first.rows[first.header].join('|');
      // 열 구성이 같은 파일에는 똑같이 적용한다
      files.filter((f) => f.parsed && f.rows[f.header].join('|') === head).forEach((f) => {
        f.mapping = f.mapping.map((id, i) => (i === col ? t.value : id === t.value ? '' : id)); read(f);
      });
      render();
    }
    if (t.dataset.monthUse) { if (t.checked) skip.delete(t.dataset.monthUse); else skip.add(t.dataset.monthUse); render(); }
    if (t.dataset.denied) { modes[t.dataset.denied] = t.value; render(); }
    if (t.id === 'manual') { keepManual = t.value === 'keep'; render(); }
  });

  app.addEventListener('click', (e) => {
    if (e.target.id === 'clear') { files = []; modes = {}; skip.clear(); render(); }
    if (e.target.id !== 'apply') return;
    if (store.data.sample) {
      if (!confirm('지금은 예시 자료입니다. 예시 자료를 모두 지우고 청구내역을 넣을까요?')) return;
      store.reset();
    }
    const use = months().filter((x) => !x.plan.closed && !skip.has(x.m.ym));
    const now = new Date();
    const at = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const total = { staff: 0, clients: 0, short: 0, months: use.map((x) => x.m.ym) };
    const before = JSON.stringify(store.data);
    use.forEach(({ m, file, denied }) => {
      const added = claims.apply(store.data, m, { newId: store.id, keepManual });
      total.staff += added.staff.length; total.clients += added.clients.length; total.short += added.short.length;
      store.data.claimLog = (store.data.claimLog || []).concat(Object.assign({ at, ym: m.ym, file, count: m.count, total: m.total }, denied.count ? { denied: denied.count, mode: denied.mode } : {})).slice(-60);
      if (denied.count) store.data.claimRejected = denied.mode;
    });
    // 저장 공간이 모자라면 넣기 전으로 되돌린다
    if (!store.save()) { store.replaceAll(JSON.parse(before)); render(); return; }
    done = total; files = []; modes = {}; skip.clear();
    LTC.ui.goMonth(total.months[total.months.length - 1]);
    window.scrollTo(0, 0);
    toast('실적을 넣었습니다.');
  });
})();
