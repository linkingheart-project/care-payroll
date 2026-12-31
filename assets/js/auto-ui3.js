/* 기초평가(욕구사정·낙상·욕창·인지) 자동작성 창. 서식에 체크한 것을 구역마다 보여 주고, 면담에서 들은 말과 본 것만 더 적으면 글이 나온다. 글은 auto-need.js가 만든다 */
(function () {
  const LTC = window.LTC, { store } = LTC, { esc, select } = LTC.ui, K = LTC.formKit, N = LTC.autoNeed, U = LTC.autoUI, dot = (d) => String(d || '').replace(/-/g, '.');
  const BY = [['client', '수급자가 한 말'], ['keeper', '보호자가 한 말'], ['seen', '직접 본 것']], EX = { 1: '무릎이 아파 오래 서 있기 힘들어요', 2: '단추를 채우기 어려워요', 3: '벽을 짚고 걸어요', 4: '파스를 붙이고 지내요', 5: '날짜를 자주 물어보세요', 6: '딸이 저녁마다 전화해요', 7: '화장실 바닥이 미끄러워요', 8: '오전에 와 주셨으면 좋겠어요', 9: '' };
  const memoOf = (S) => Object.fromEntries(Object.entries(S.memo).filter(([, m]) => m.t.trim()).map(([n, m]) => [n, { [m.by]: m.t.trim() }]));
  const box = (S, n, ex) => { const m = S.memo[n] || { by: 'client', t: '' }; return `<div class="nd-m"><label class="sr" for="nd-b${n}">누가</label>${select(BY, m.by, { 'data-nb': n, id: `nd-b${n}` })}<textarea rows="2" data-nm="${n}" aria-label="면담에서 들은 말이나 본 것"${ex ? ` placeholder="예: ${ex}"` : ''}>${esc(m.t)}</textarea></div>`; };
  const take = (S, b) => { b.querySelectorAll('[data-nm]').forEach((e) => { S.memo[e.dataset.nm] = { by: b.querySelector(`[data-nb="${e.dataset.nm}"]`).value, t: e.value }; }); };
  /* 체크한 것을 짧게: 도움 수준은 같은 것끼리 묶는다 */
  const LV = ['혼자 함', '지시·준비 도움', '직접 도움', '전혀 못함'], brief = (l, v) => { const s = l.filter((r) => r.type === 's'), g = [0, 1, 2, 3].map((n) => [n, s.filter((r) => Number(v[r.key]) === n)]).filter(([, q]) => q.length); return g.map(([n, q]) => `<b>${LV[n]}</b> ${q.map((r) => esc(N.bare(r).replace(/\(.*\)/, '').replace(/^누운 상태에서 |^바닥에 앉은 상태에서 /, ''))).join(', ')}`).concat(l.filter((r) => r.type !== 's').map((r) => `${esc(N.bare(r))} <b>${esc(K.say(r, v))}</b>`)).map((t) => `<li>${t}</li>`).join(''); };
  const gradeOf = (c) => (c.grade ? (LTC.GRADES.find((g) => g.id === c.grade) || {}).label || c.grade : ''), start = (o) => ({ step: 1, off: [], memo: {}, edit: {}, use: {}, trend: {} });
  /* 그 평가 앞뒤 한 달 안에 받은 질문지 답(식사량처럼 서식에 칸이 없는 것까지 글에 쓴다) */
  const day = (t) => { const d = new Date(t); return isNaN(d) ? '' : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const askOf = (c, date) => (c.asks || []).filter((a) => a.ans && a.docs.includes('need')).map((a) => ({ date: day(a.at), ans: a.ans })).filter((a) => a.date && a.date >= LTC.gather.plus(date, -31) && a.date <= LTC.gather.plus(date, 31)).sort((a, b) => b.date.localeCompare(a.date))[0] || null;
  /* o {client, date, not, form, type} */
  function need(o, done) {
    const SP = K.SPECS.need, S = start(), had = JSON.parse(JSON.stringify(o.form || {})), g = N.gather(store.data, { clientId: o.client.id, date: o.date, not: o.not, type: 'need' }); S.cmp = !!g.last;
    const L = LTC.needLines, X = { fall: g.fall, sore: g.sore, cog: g.cog, duty: g.duty && g.duty.date >= LTC.gather.plus(o.date, -92) ? g.duty : null, med: null, ask: askOf(o.client, o.date) }; let packs = [];   // 함께 볼 평가지와 석 달 안의 업무수행일지
    const picked = () => packs.filter((p) => S.use[`ck:${p.key}`] !== false), now = () => Object.assign({}, had, L.valuesOf(picked()));
    return U.stage({ title: `${o.client.name} 욕구사정 판단근거 자동작성`, sub: dot(o.date), SP, S, had, done, ai: { kind: 'need', client: o.client, names: Object.fromEntries(Object.entries(N.NAME).map(([n, t]) => [`z${n}`, t])) }, steps: ['더 적을 것', '만든 글과 근거'], load: async () => { const m = LTC.medUI ? await LTC.medUI.load(o.client, o.date) : { st: 'none' }; X.med = m.st === 'ok' ? m.got : m.st === 'none' ? false : null; packs = L.evidence(had, X); if (packs.length || Object.keys(had).length) S.step = 2; },
      two: () => `<p class="au-say">체크한 것으로 글을 만듭니다. 면담에서 들은 말이나 본 것이 있으면 적어 주세요. 비워 두어도 됩니다.</p>${LTC.autoAI ? LTC.autoAI.box(S, 'need') : ''}${g.last ? `<label class="nd-c"><input type="checkbox" data-cmp${S.cmp ? ' checked' : ''}> 지난 욕구사정(${dot(g.last.date)})과 견주어 달라진 도움을 종합의견에 넣기</label>` : ''}
        ${[1, 2, 3, 4, 5, 6, 7, 8].map((n) => { const v = now(), l = N.done(v, n); return `<section class="nd-s${l.length || (S.memo[n] && S.memo[n].t) ? '' : ' no'}"><div><h3>${n + 1}. ${N.NAME[n]}</h3>${l.length ? `<ul>${brief(l, v)}</ul>` : `<p>${S.memo[n] && S.memo[n].t ? '체크한 것 없이 메모로만 만듦' : '체크한 것이 없어 만들지 않음'}</p>`}</div>${l.length || (S.memo[n] && S.memo[n].t) ? box(S, n, EX[n]) : ''}</section>`; }).join('')}
        <section class="nd-s"><div><h3>10. 종합의견</h3><p>위에 체크한 것을 모아 씁니다.</p></div>${box(S, 9, '')}</section>`,
      keep: (b) => { take(S, b); const c = b.querySelector('[data-cmp]'); if (c) S.cmp = c.checked; },
      make: () => { const w = N.write(now(), { memo: memoOf(S), grade: gradeOf(o.client), last: S.cmp && g.last ? g.last.form : null, fall: g.fall && g.fall.form, docs: X }); return { rows: packs.map((p) => ({ id: `ck:${p.key}`, key: p.key, kind: 'c', pack: true, name: p.name, value: p.value, more: p.more, say: p.say, src: p.src, why: [p.src], trend: null })).concat(w.rows), ask: (X.med === false && Object.keys(had).some((q) => /^1\|.*복약/.test(q) && (had[q] || []).includes && had[q].includes(1)) ? ['투약 서류가 없어 약 이름은 글에 넣지 않았습니다'] : []).concat(X.med && X.med.lack.length ? [`투약 서류에서 읽지 못한 것: ${X.med.lack.join(', ')}`] : []).concat(w.ask) }; } });
  }
  const T = { fall: '낙상위험도', sore: '욕창위험도', cog: '인지기능평가' }, HI = { fall: '밤에 화장실 가다가 휘청거렸어요', sore: '엉덩이가 빨개져 있었어요', cog: '약속을 자주 잊으세요' };
  function risk(o, done) {
    const SP = K.SPECS[o.type], S = start(), had = JSON.parse(JSON.stringify(o.form || {})), g = N.gather(store.data, { clientId: o.client.id, date: o.date, not: o.not, type: o.type }), rows = K.rowsOf(SP).filter((r) => (r.type === 'p' || r.type === 'n') && K.say(r, had)), t = K.total(SP, had), was = g.last && K.total(SP, g.last.form || {}), ws = g.last ? (was === null ? g.last.score : was) : null;
    return U.stage({ title: `${o.client.name} ${T[o.type]} 특이사항 자동작성`, sub: dot(o.date), SP, S, had, done, steps: ['더 적을 것', '만든 글과 근거'], load: async () => {},
      two: () => (rows.length ? `<section class="nd-s one" data-fit><div><h3>합계 ${t}점${ws !== null && ws !== undefined ? ` <small>지난번 ${dot(g.last.date)} ${ws}점</small>` : ''}</h3><ul class="nd-l">${rows.map((r) => `<li><span>${esc(r.label)}</span><b>${esc(K.say(r, had))}</b></li>`).join('')}</ul></div><div><h3>면담에서 들은 말이나 본 것 <small>비워 두어도 됩니다</small></h3>${box(S, 'x', HI[o.type])}</div></section>` : '<p class="au-warn">작성 창에서 항목을 먼저 골라 주세요. 고른 항목으로 글을 만듭니다.</p>'),
      keep: (b) => take(S, b), make: () => N.risk(o.type, had, { memo: memoOf(S).x || {} }) });
  }
  Object.assign(U, { need, risk });
})();
