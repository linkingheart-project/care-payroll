/* 평가 준비: 지표마다 평가기준을 충족했는지 살피고, 이 프로그램에 쌓인 기록으로 볼 수 있는 기준은 자동으로 확인한다 */
(() => {
  const LTC = window.LTC, { store } = LTC, E = LTC.evals;
  const { app, bar, esc, start, render, toast, link } = LTC.ui;
  const today = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  const PILL = { ok: ['ok', '충족'], no: ['err', '미충족'], none: ['gray', '확인 전'] };
  let kind = 'care', sel = 1, filt = 'all';
  const checks = () => { if (!store.data.evalCheck || typeof store.data.evalCheck !== 'object') store.data.evalCheck = {}; return store.data.evalCheck; };

  let pick = [];
  const NEED = [['contract', '계약'], ['assess', '욕구사정·위험도'], ['plan', '급여제공계획'], ['visit', '방문상담']];
  start(() => {
    const t = today(), ch = checks(), sum = E.summary(kind, ch, store.data, t);
    const shown = sum.rows.filter((r) => filt === 'all' || r.state === filt || (filt === 'staff' && r.item.criteria.some((c) => c.who === '직원')));
    if (!shown.some((r) => r.item.no === sel)) sel = (shown[0] || sum.rows[0]).item.no;
    const cur = sum.rows.find((r) => r.item.no === sel), it = cur.item;
    const chip = (name, k, label, on) => `<button type="button" class="btn small" data-${name}="${k}" aria-pressed="${on}">${label}</button>`;
    let area = '';
    const list = shown.map((r) => {
      const head = r.item.area !== area ? (() => { area = r.item.area; const g = sum.rows.filter((x) => x.item.area === area); return `<li class="ev-area"><span>${esc(area)}</span><span class="gr">${g.reduce((n, x) => n + (Number(x.item.pts) || 0), 0)}점 · ${g.length}개</span></li>`; })() : '';
      return `${head}<li${r.item.no === sel ? ' class="on"' : ''}><button type="button" class="cl-row" data-eno="${r.item.no}"${r.item.no === sel ? ' aria-current="true"' : ''}><span class="gr">${r.item.no}</span><span class="nm">${esc(r.item.name)}</span>${r.item.isNew ? '<span class="tagc">신설</span>' : ''}<span class="gr">${r.item.pts}점</span><span class="pill ${PILL[r.state][0]}">${PILL[r.state][1]}</span></button></li>`;
    }).join('');
    const asks = sum.rows.flatMap((r) => r.item.criteria.filter((c) => c.who === '직원').map((c) => ({ no: r.item.no, text: c.text })));
    const actives = store.data.clients.filter((x) => !((x.flow || {}).end || {}).date), picked = pick.map((id) => actives.find((x) => x.id === id)).filter(Boolean);
    const crit = it.criteria.map((c, i) => {
      const st = cur.states[i], a = E.autoOf(c.key, store.data, t), m = ch[c.key] || {};
      const hand = m.state === 'ok' || m.state === 'no';
      const page = a ? (/수급자/.test(a.label) ? 'clients' : 'staff') : '';
      return `<div class="ev-c ${st}"><p class="ev-t"><span class="tagc">${c.who}</span> <strong>${'①②③④⑤'[i]}</strong> ${esc(c.text)}</p>
        ${a ? `<div class="ev-auto"><p><strong>자동 확인</strong> ${esc(a.label)}: ${a.total ? `${a.done} / ${a.total}명` : '대상 없음'}${hand ? ' <span class="hint">(아래에서 직접 정한 값을 씁니다)</span>' : ''}</p>${a.miss.length ? `<p class="neg">빠진 사람 ${a.miss.length}명: ${esc(a.miss.slice(0, 12).join(', '))}${a.miss.length > 12 ? ` 외 ${a.miss.length - 12}명` : ''}</p>` : ''}<p class="hint">${page === 'clients' ? `<a href="${link('clients')}">수급자 관리</a>` : `<a href="${link('staff')}">직원 관리</a>`}의 전 과정 기록에서 날짜를 넣으면 여기에 반영됩니다. 가장 최근 기록 하나로 보므로 지난 기간은 직접 확인하세요.</p></div>` : ''}
        <div class="actions"><span class="chips" role="group" aria-label="기준 ${i + 1} 상태">${[['ok', '충족'], ['no', '미충족'], ['', a ? '자동 확인대로' : '확인 전']].map(([k, label]) => `<button type="button" class="btn small" data-set="${c.key}" data-val="${k}" aria-pressed="${(m.state || '') === k}">${label}</button>`).join('')}</span></div>
        <label class="f">메모·근거 자료<textarea rows="2" data-memo="${c.key}" placeholder="예: 직원 상담일지 2026년 4분기, 사무실 캐비닛 2번">${esc(m.memo || '')}</textarea></label></div>`;
    }).join('');
    app.innerHTML = `${bar('평가 준비', '<button type="button" class="btn" id="ev-print">지표별 점검표 인쇄</button>')}
      <p class="lead">2027년 장기요양기관 재가급여 평가 매뉴얼(2026. 12.)의 지표와 평가기준입니다. 기준마다 충족 여부를 살피고 근거 자료가 어디 있는지 적어 두세요.</p>
      <div class="actions no-print" style="margin:12px 0"><span class="chips" role="group" aria-label="급여 종류">${Object.entries(E.KINDS).map(([k, label]) => chip('ekind', k, `${label} ${E.ITEMS[k].length}개 지표`, kind === k)).join('')}</span></div>
      ${LTC.ui.kpis([['어림 점수', `${sum.score} / ${sum.total}점`], ['충족', `${sum.ok}개`, '', 'teal'], ['미충족', `${sum.no}개`, '', sum.no ? 'neg' : ''], ['확인 전', `${sum.none}개`]])}
      <p class="hint">어림 점수는 지표 점수를 평가기준 수로 고르게 나눠 충족한 만큼 더한 값입니다. 실제 평가는 기준별 배점과 현장 확인으로 정해지므로 준비 정도를 보는 참고로만 쓰세요.</p>
      <div class="cl2"><section class="cl-list" aria-label="평가지표"><div class="cl-tools"><span class="chips" role="group" aria-label="골라 보기">${[['all', '전체'], ['no', '미충족'], ['none', '확인 전'], ['staff', '직원 면담']].map(([k, label]) => chip('efilt', k, label, filt === k)).join('')}</span></div><ul>${list || '<li class="ev-area">해당하는 지표가 없습니다</li>'}</ul></section>
        <section class="cl-detail"><header class="cl-head"><div><h2>${it.no}. ${esc(it.name)}</h2><p class="sub">${E.KINDS[kind]} · ${it.area} · ${it.pts}점${it.isNew ? ' · 신설 지표' : ''} · 어림 ${cur.score}점</p></div><span class="pill ${PILL[cur.state][0]}">${PILL[cur.state][1]}</span></header>
        <div class="ev-list">${crit}</div>
        <section class="ev-meet"><header><div><h3>직원 면담 대비</h3><p class="hint">평가 때 직원에게 직접 확인하는 평가기준 ${asks.length}개입니다. 직원들이 이 내용을 알고 답할 수 있는지 미리 살펴 두세요.</p></div>
          <button type="button" class="btn small no-print" id="ev-pick">표본 수급자 뽑아 보기</button></header>
          <ol class="ev-q">${asks.map((q) => `<li><button type="button" class="link" data-eno="${q.no}">지표 ${q.no}</button> ${esc(q.text)}</li>`).join('')}</ol>
          ${picked.length ? `<h4>무작위로 뽑은 수급자 ${picked.length}명의 기록 상태 <small class="hint">이용 중 ${actives.length}명 가운데</small></h4><div class="ev-pick">${picked.map((x) => { const miss = NEED.filter(([k]) => !((x.flow || {})[k] || {}).date).map(([, label]) => label); return `<div class="ev-p"><p><strong>${esc(x.name)}</strong> <span class="pill ${miss.length ? 'err' : 'ok'}">${miss.length ? '기록 빠짐' : '기록 갖춤'}</span></p><p class="hint">${miss.length ? `빠진 기록: ${miss.join(', ')}` : '계약, 욕구사정, 급여제공계획, 방문상담 기록이 모두 있습니다.'}</p></div>`; }).join('')}</div>
            <p class="hint">기록한 날이 있는지만 봅니다. 서식 내용과 기한은 <a href="${link('clients')}">수급자 관리</a>에서 직접 확인하세요.</p>` : ''}</section></section></div>
      <div class="print-only ev-print"><h2>${E.KINDS[kind]} 평가 준비 점검표 (${t})</h2><table><thead><tr><th>번호</th><th>지표</th><th>점수</th><th>평가기준</th><th>상태</th><th>메모·근거 자료</th></tr></thead><tbody>${sum.rows.map((r) => r.item.criteria.map((c, i) => `<tr>${i ? '' : `<td rowspan="${r.item.criteria.length}">${r.item.no}</td><td rowspan="${r.item.criteria.length}">${esc(r.item.name)}</td><td rowspan="${r.item.criteria.length}">${r.item.pts}</td>`}<td>${'①②③④⑤'[i]} (${c.who}) ${esc(c.text)}</td><td>${PILL[r.states[i]][1]}</td><td>${esc((ch[c.key] || {}).memo || '')}</td></tr>`).join('')).join('')}</tbody></table></div>`;
  });

  app.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ekind], [data-efilt], [data-eno], [data-set], #ev-print, #ev-pick');
    if (!b) return;
    if (b.id === 'ev-pick') { const pool = store.data.clients.filter((x) => !((x.flow || {}).end || {}).date).map((x) => x.id); pick = []; while (pool.length && pick.length < 3) pick.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]); if (!pick.length) toast('이용 중인 수급자가 없습니다.'); render(); return; }
    const d = b.dataset;
    if (b.id === 'ev-print') { window.print(); return; }
    if (d.set) {
      const ch = checks(), cur = Object.assign({}, ch[d.set]);
      if (d.val) cur.state = d.val; else delete cur.state;
      if (cur.state || cur.memo) ch[d.set] = cur; else delete ch[d.set];
      store.save();
    } else if (d.ekind) { kind = d.ekind; sel = 1; } else if (d.efilt) filt = d.efilt; else sel = Number(d.eno);
    render();
  });
  app.addEventListener('change', (e) => {
    const k = e.target.dataset.memo;
    if (!k) return;
    const ch = checks(), cur = Object.assign({}, ch[k]), v = e.target.value.trim();
    if (v) cur.memo = v; else delete cur.memo;
    if (cur.state || cur.memo) ch[k] = cur; else delete ch[k];
    store.save(); toast('메모를 저장했습니다.');
  });
})();
