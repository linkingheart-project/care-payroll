/* 평가 준비: 지표마다 갖춘 것과 모자란 것을 기록에서 모아 한 줄로 본다. 지표를 누르면 평가기준을 하나씩 살피고 메모를 적는 창이 열린다 */
(() => {
  const LTC = window.LTC, { store } = LTC, E = LTC.evals, K = LTC.kit, R = LTC.ready;
  const { app, bar, esc, start, render, toast, link } = LTC.ui, WS = LTC.cloud && LTC.cloud.weeklyStore;
  const f = { q: '', kind: (/[?&]kind=(care|bath|equip)\b/.exec(location.search) || [0, 'care'])[1], year: '', state: '', where: '' }, { box, find, hit, line } = K.filters(f), NUM = '①②③④⑤';
  const checks = () => { if (!store.data.evalCheck || typeof store.data.evalCheck !== 'object') store.data.evalCheck = {}; return store.data.evalCheck; };
  const year = () => f.year || K.today().slice(0, 4), years = () => Array.from(new Set([K.today().slice(0, 4)].concat(Object.keys(store.data.months).map((m) => m.slice(0, 4))))).sort().reverse().map((y) => [y, y]);
  let weekly = null, asked = false, failed = false, rows = [];
  function loadWeekly() { if (asked) return; asked = true; if (!(WS && WS.on)) { weekly = Array.isArray(store.data.weekly) ? store.data.weekly : []; return; } WS.load().then((r) => { weekly = r.list || []; render(); }, () => { failed = true; render(); }); }
  const STATE = { lack: ['모자란 것 있음', 'consult'], ok: ['다 갖춤', 'record'], see: ['면담·현장에서 확인', 'close'], nhis: ['공단 전산으로 확인', 'schedule'] };
  const person = (x, who) => (who === 'c' ? K.nameLink(x.id, x.name) + (x.s ? ` <small class="mut">(${esc(x.s)})</small>` : '') : who === 's' ? K.staffLink(x.id, x.name) : esc(x.name));
  function lackText(r) {
    const l = r.cr.filter((x) => x.st === 'no'), n = r.cr.filter((x) => x.st === 'none').length;
    if (l.length) return l.map((x) => (x.a && !x.hand && x.a.miss.length ? `<span class="ev-l"><b class="ev-n">${esc(x.a.who === 'o' ? '확인 전' : `${x.a.label} ${x.a.miss.length}${x.a.unit || (x.a.who === 'x' ? '건' : '명')}`)}</b> ${x.a.miss.slice(0, 4).map((p) => person(p, x.a.who)).join(', ')}${x.a.miss.length > 4 ? ` 외 ${x.a.miss.length - 4}` : ''}</span>` : `<span class="ev-l"><b class="ev-n">기준 ${NUM[r.cr.indexOf(x)]}</b> 직접 미충족으로 적음</span>`)).join('');
    return `<span class="mut">${r.state === 'ok' ? '없음' : r.state === 'nhis' ? '공단 전산이 기준' : `직접 확인할 기준 ${n}가지`}</span>`;
  }

  start(() => {
    if (!f.year) f.year = K.today().slice(0, 4); loadWeekly();
    rows = R.items(f.kind, store.data, { today: K.today(), year: year(), weekly });
    const n = (s) => rows.filter((r) => r.state === s).length, list = rows.filter((r) => hit(r.it.name, r.it.no) && (!f.state || r.state === f.state) && (!f.where || r.where.includes(f.where))), score = Math.round(rows.reduce((a, r) => a + r.score, 0) * 10) / 10, total = rows.reduce((a, r) => a + r.it.pts, 0);
    app.innerHTML = `${bar('지표별 현황', '<button type="button" class="btn" id="ev-ask">면담 질문</button><button type="button" class="btn" id="ev-pick">표본 수급자 뽑기</button><button type="button" class="btn" id="ev-print">점검표 인쇄</button>')}
      ${K.stats(Object.keys(STATE).map((s) => [s, n(s), STATE[s][0], STATE[s][1]]), f.state)}
      ${line(`${find('지표 이름')}${box('kind', '급여', Object.entries(E.KINDS))}${box('year', '연도', years())}${box('state', '상태', [['', '전체']].concat(Object.keys(STATE).map((s) => [s, STATE[s][0]])))}${box('where', '확인하는 곳', [['', '전체'], ['기관', '기관 서류'], ['직원', '직원 면담'], ['수급자', '수급자 면담']])}`, `${list.length}가지, 어림 ${score} / ${total}점`)}
      ${K.table(['지표', '이름', '평가자가 보는 것', '점수', '갖춤', '모자란 것', '자료'], list.map((r) => `<tr><td>${r.it.no}</td><th scope="row"><button type="button" class="link" data-item="${r.it.no}">${esc(r.it.name)}</button>${r.it.isNew ? ' <small class="mut">신설</small>' : ''}</th><td class="l">${esc(r.look)}</td><td>${r.it.pts}</td>${K.click(`item=${r.it.no}`, K.cell(r.state === 'ok' ? 'done' : r.state === 'lack' ? 'todo' : 'none', r.done))}<td class="l">${lackText(r)}</td><td>${/^eval/.test(r.page) ? `<button type="button" class="link" data-ask="${r.it.no}">면담 질문</button>` : `<a href="${link(r.page)}">열기</a>`}</td></tr>`),
      { cls: 'ev', none: '고른 조건에 맞는 지표가 없습니다.', hint: `2027년 재가급여 평가 매뉴얼(2026. 12.)의 지표입니다. 지표를 누르면 평가기준을 하나씩 살피고 근거 자료를 적습니다. 어림 점수는 기준 수로 고르게 나눈 참고 값입니다.${failed ? ' 서버에 닿지 않아 상태변화기록은 뺐습니다.' : ''}` })}
      <div class="print-only ev-print"><h2>${E.KINDS[f.kind]} 평가 준비 점검표 (${K.today()})</h2><table><thead><tr><th>번호</th><th>지표</th><th>점수</th><th>평가기준</th><th>상태</th><th>메모·근거 자료</th></tr></thead><tbody>${rows.map((r) => r.cr.map((x, i) => `<tr>${i ? '' : `<td rowspan="${r.cr.length}">${r.it.no}</td><td rowspan="${r.cr.length}">${esc(r.it.name)}</td><td rowspan="${r.cr.length}">${r.it.pts}</td>`}<td>${NUM[i]} ${esc(x.c.text)}</td><td>${{ ok: '충족', no: '미충족', none: '확인 전' }[x.st]}</td><td>${esc(x.m.memo || '')}</td></tr>`).join('')).join('')}</tbody></table></div>${K.DIALOG}`;
    if (/[?&]ask=1\b/.test(location.search) && !start.asked) { start.asked = true; setTimeout(() => openAsk(), 0); }
  });

  function openItem(no) {
    const r = rows.find((x) => x.it.no === Number(no)); if (!r) return;
    K.win(`${r.it.no}. ${r.it.name}`, `<p class="hint">${E.KINDS[f.kind]}, ${r.it.area}, ${r.it.pts}점, 지금 어림 ${r.score}점</p>${r.cr.map((x, i) => `<section class="ev-c2"><p><b>${NUM[i]}</b> ${esc(x.c.text)} <small class="mut">${{ '기관': '기관 서류로 확인', '직원': '직원에게 물어봄', '수급자': '수급자에게 물어봄' }[x.c.who]}</small></p>
        ${x.a ? `<div class="ev-a">${x.a.who === 'n' ? esc(x.a.label) : x.a.need ? (x.a.miss.length ? `<b class="ev-n">${esc(x.a.label)} ${x.a.miss.length}${x.a.unit || (x.a.who === 's' || x.a.who === 'c' ? '명' : '건')} 모자람</b> ${x.a.miss.map((p) => person(p, x.a.who)).join(', ')}` : `<b class="ev-y">${esc(x.a.label)} 갖춤</b> ${x.a.done} / ${x.a.need}`) : `${esc(x.a.label)}: 챙길 대상이 없습니다`}</div>` : ''}
        ${K.radios(`st${i}`, [['ok', '충족'], ['no', '미충족'], ['', x.a ? '기록대로' : '확인 전']], x.m.state || '', `기준 ${i + 1} 상태`)}
        <label class="f"><span>메모·근거 자료</span><textarea rows="2" name="memo${i}" placeholder="예: 직원 상담일지 4분기, 사무실 캐비닛 2번">${esc(x.m.memo || '')}</textarea></label></section>`).join('')}
      ${K.flow(/^eval/.test(r.page) ? '<span class="hint">면담으로 확인합니다</span>' : K.go(r.page, '자료 열기'), `${K.go('office?v=client', '수급자 서류')}${K.go('office?v=staff', '직원 서류')}${K.go('office?v=docs', '기관 서류')}`)}`, K.SAVE, (form, el, dlg) => {
      form.addEventListener('submit', () => { const ch = checks(); r.cr.forEach((x, i) => { const state = el(`st${i}`).value, memo = el(`memo${i}`).value.trim(); if (state || memo) { ch[x.c.key] = {}; if (state) ch[x.c.key].state = state; if (memo) ch[x.c.key].memo = memo; } else delete ch[x.c.key]; }); store.save(); dlg.close(); render(); toast('저장했습니다.'); });
    });
  }
  /* 평가 때 직원과 수급자에게 직접 묻는 기준. no가 있으면 그 지표만 */
  function openAsk(no) {
    const one = rows.find((r) => String(r.it.no) === String(no)), l = (one ? [one] : rows).flatMap((r) => r.cr.filter((x) => x.c.who !== '기관').map((x) => [r.it, x.c.text, x.c.who]));
    K.win(one ? `${one.it.no}. ${one.it.name} 면담 질문` : `${E.KINDS[f.kind]} 면담 질문`, `<p class="hint">평가 때 직원과 수급자(보호자)에게 직접 확인하는 평가기준 ${l.length}가지입니다. 알고 답할 수 있는지 미리 살펴 두세요.</p><table class="flowlog" data-sort-keep><thead><tr><th scope="col">지표</th><th scope="col">누구에게</th><th scope="col">확인하는 것</th></tr></thead><tbody>${l.map(([it, t, w]) => `<tr><td class="nw">${it.no}. ${esc(it.name)}</td><td class="nw">${w}</td><td class="l">${esc(t)}</td></tr>`).join('')}</tbody></table>`);
  }
  /* 이용 중인 분 가운데 셋을 뽑아 서류가 있는지 미리 본다 */
  function openPick() {
    const pool = R.clientRows(store.data, { today: K.today(), year: year(), weekly }).filter((r) => r.stage === '이용 중'), size = pool.length, pick = []; while (pool.length && pick.length < 3) pick.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    if (!pick.length) { toast('이용 중인 수급자가 없습니다.'); return; }
    K.win('표본 수급자 뽑기', `<p class="hint">이용 중인 ${size}명 가운데 ${pick.length}명을 무작위로 뽑았습니다. ${year()}년 서류 기준입니다.</p><table class="flowlog" data-sort-keep><thead><tr><th scope="col">서류</th>${pick.map((r) => `<th scope="col">${K.nameLink(r.p.id, r.p.name)}</th>`).join('')}</tr></thead><tbody>${R.CDOCS.map(([k, name, no]) => `<tr><td class="nw">${name} <small class="mut">지표 ${no}</small></td>${pick.map((r) => `<td>${K.cell(r.docs[k].st, r.docs[k].t, r.docs[k].s)}</td>`).join('')}</tr>`).join('')}</tbody></table>`,
      '<button type="button" class="btn" id="ev-again">다시 뽑기</button>', (form) => { form.querySelector('#ev-again').addEventListener('click', openPick); });
  }
  K.clicks({ item: openItem, ask: openAsk, stat: (s) => { f.state = f.state === s ? '' : s; render(); } }, { 'ev-print': () => window.print(), 'ev-ask': () => openAsk(), 'ev-pick': openPick });
})();
