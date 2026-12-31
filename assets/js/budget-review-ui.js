/* 예산서 다섯째 단계 '검토 및 출력'과 '수가·보험요율' 화면. 계산은 budget-doc.js, 출력물은 budget-out.js */
(() => {
  const LTC = window.LTC, D = LTC.bdoc, W = LTC.bwrite, O = LTC.bout, B = LTC.budget, F = LTC.budgetForms, K = LTC.kit, { E, ACT, ico, btn, fold, note, heading, fld, sel } = W;
  const { app, esc, toast } = LTC.ui, { won, won2, sum } = D, n0 = (v) => Math.round(Number(v) || 0).toLocaleString('ko-KR'), XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const cellv = (v) => `<td class="r${v < 0 ? ' neg' : ''}">${n0(v)}</td>`;

  /* ---------- 예산 조정 도우미 ---------- */
  const agree = (text, act, label, off) => `<label class="bw-chk"><input type="checkbox" data-j="ok"${E.adj.ok ? ' checked' : ''}>${text}</label>${btn(act, label, 'bw-main', { off: off || !E.adj.ok })}`;
  function balance(d, c) {
    if (!c.balance) return '<p>세입과 세출이 같습니다. 산출근거와 실제 지출 계획을 확인하세요.</p>';
    const j = E.adj, up = c.balance > 0, list = D.fixes(d, c), pick = list.find((x) => x.key === j.key), plan = j.key ? D.balancePlan(d, c, j.key, j.memo) : null, more = up ? ['수용비 및 수수료', '프로그램 사업비', '시설장비유지비', '차량비', '예비비'] : ['전년도이월금', '기타예금이자수입', '기타잡수입'], op = (v, t) => `<option value="${esc(v)}"${v === j.key ? ' selected' : ''}>${esc(t)}</option>`;
    return `<div class="bw-adj"><p>${up ? '빠뜨린 비용이 없는지 먼저 살펴보세요. 내년에 바꿀 비품이 있다면 견적서를 확인해 넣으면 됩니다.' : '줄일 수 있는 지출이나 빠뜨린 수입이 있는지 살펴보세요. 전년도이월금은 실제로 넘어올 돈만 적습니다.'} 숫자만 맞추려고 근거 없이 넣지는 마세요.</p>
      <label class="bw-f"><span>조정할 과목</span><select data-j="key"><option value="">과목 선택</option>${list.length ? `<optgroup label="기존 세출 단가 ${up ? '증액' : '감액'}">${list.map((x) => op(x.key, `${x.name} · ${won(x.now)}`)).join('')}</optgroup>` : ''}<optgroup label="${up ? '누락된 연간 세출 추가' : '누락된 연간 세입 추가'}">${more.map((x) => op(x, x)).join('')}</optgroup></select></label>
      ${j.key && !pick ? `<label class="bw-f"><span>산출근거 · 연간 ${won(Math.abs(c.balance))} 1회</span><input type="text" data-j="memo" maxlength="48" value="${esc(j.memo || '')}" placeholder="${up ? '예) 프린터 교체 견적 1건' : '예) 작년 일반회계 남은 돈'}"></label>` : ''}
      ${plan ? `<div class="bw-proj">${pick ? `<div>단가 <b>${won2(d.cost[pick.i].price)} → ${won2(pick.unit)}</b></div><div>연간 세출 <b>${won(pick.now)} → ${won(pick.to)}</b></div>` : ''}<div>조정 후 세입·세출 각 <b>${won(plan.after.income)}</b></div><div>조정 후 차액 <b>0원</b></div></div>` : j.key && (pick || String(j.memo || '').trim()) ? '<p class="bw-err">이 과목으로는 맞출 수 없습니다. 운영비 및 세출에서 직접 고치세요.</p>' : ''}
      ${plan ? agree('산출근거와 실제 예산 계획을 확인했습니다.', 'jbal', '균형 조정 적용') : ''}${btn('go:3.', '운영비 및 세출에서 직접 수정', 'link')}</div>`;
  }
  function bonus(d, c, gap) {
    const j = E.adj, can = d.staff.flatMap((p, i) => (p.direct && p.count && p.months && !p.fix ? [i] : [])), i = can.includes(j.idx) ? j.idx : can[0], name = j.name === undefined ? '직무수당' : j.name;
    const head = `<p>${D.ratioOpen(d.year) ? '참고 ' : ''}기준 ${c.threshold}%까지 반올림 전 직접 인건비가 <b>${won(gap.targetGap)}</b> 모자랍니다. 한 인력 줄에 달마다 수당을 더 주면 어떻게 바뀌는지 셈해 봅니다.</p>`; if (i === undefined) return `<div class="bw-adj">${head}${btn('go:2.', '직접비로 인정되는 인력 확인하기', 'link')}</div>`;
    const hint = D.bonusHint(d, c, i), amt = j.amt === undefined ? (hint || '') : j.amt, plan = D.bonusPlan(d, i, Number(amt), name), a = plan && plan.after;
    return `<div class="bw-adj">${head}<label class="bw-f"><span>직접 인건비 대상</span><select data-j="idx">${can.map((k) => `<option value="${k}"${k === i ? ' selected' : ''}>인력 ${k + 1} · ${esc(d.staff[k].role)} ${d.staff[k].count}명 × ${d.staff[k].months}개월</option>`).join('')}</select></label>
      <div class="bw-2"><label class="bw-f"><span>추가할 수당명</span><input type="text" data-j="name" maxlength="24" value="${esc(name)}"></label><label class="bw-f"><span>1인당 월 추가액(원)</span><input type="text" data-j="amt" inputmode="decimal" class="r" value="${esc(amt)}" placeholder="월 추가액 입력"></label></div>
      ${hint > 0 && j.amt !== undefined ? btn('jhint', `기준 충족 예상액 ${won(hint)} 넣어 보기`, 'link') : ''}${hint === null ? '<p>한 줄만으로는 기준을 맞출 수 없습니다. 여러 줄에 나눠 보세요.</p>' : ''}
      ${plan ? `<div class="bw-proj"><div>연간 수당 증가 <b>${won(a.staff[i].values[1] - c.staff[i].values[1])}</b></div><div>퇴직적립금·사회보험 증가 <b>${won([3, 4].reduce((s, k) => s + a.staff[i].values[k] - c.staff[i].values[k], 0))}</b></div><div>지출비율 <b>${c.ratio}% → ${a.ratio}%</b></div><div>조정 후 예산 차액 <b${a.balance < 0 ? ' class="neg"' : ''}>${won(a.balance)}</b></div></div>${a.balance < 0 ? '<p class="bw-err">세출이 세입보다 많아집니다. 재원도 함께 확인하세요.</p>' : ''}${agree('인정 직종과 실제 지급 계획을 확인했습니다.', 'jbon', '수당 추가 적용')}` : amt ? '<p class="bw-err">수당명, 추가액, 인력 입력값을 확인하세요.</p>' : ''}</div>`;
  }
  function adjust(d, c) {
    const j = E.adj, gap = D.laborGap(c), undo = j.undo && JSON.stringify(d[j.undo.key]) === j.undo.to;
    return `<section class="bw-abox"><div class="bw-row"><h3>예산 조정 도우미</h3>${undo ? btn('jundo', `${ico('back', 15)}조정 취소`, 'link') : ''}</div><div class="bw-aopt"><button type="button" data-a="jmode:balance" aria-expanded="${j.mode === 'balance'}">${ico('scale', 18)}<span>세입·세출 균형<b>${!c.balance ? '균형이 맞습니다' : `${c.balance > 0 ? '세입이' : '세출이'} ${won(Math.abs(c.balance))} 많습니다`}</b></span></button>
      ${gap ? `<button type="button" data-a="jmode:staff" aria-expanded="${j.mode === 'staff'}">${ico('users', 18)}<span>인건비 지출비율<b>${c.ratio}% · ${gap.shortage ? `${won(gap.shortage)} 부족` : '기준 충족'}</b></span></button>` : ''}</div>
      ${j.mode === 'balance' ? balance(d, c) : j.mode === 'staff' && gap ? bonus(d, c, gap) : undo ? `<p role="status">조정을 반영했습니다. 지금 예산 차액은 ${won(c.balance)}입니다.</p>` : ''}</section>`;
  }
  const apply = (plan) => { if (!plan) return; const key = Object.keys(plan.patch)[0]; E.adj = { undo: { key, was: E.d[key], to: JSON.stringify(plan.patch[key]) } }; Object.assign(E.d, plan.patch); W.redo(); toast('조정을 반영했습니다.'); };
  Object.assign(ACT, {
    jmode: (a) => { E.adj = { mode: E.adj.mode === a ? '' : a, undo: E.adj.undo }; W.paint(); }, jbal: () => apply(D.balancePlan(E.d, E.c, E.adj.key, E.adj.memo)),
    jbon: () => { const can = E.d.staff.flatMap((p, i) => (p.direct && p.count && p.months && !p.fix ? [i] : [])), i = can.includes(E.adj.idx) ? E.adj.idx : can[0]; apply(D.bonusPlan(E.d, i, Number(E.adj.amt === undefined ? D.bonusHint(E.d, E.c, i) : E.adj.amt), E.adj.name === undefined ? '직무수당' : E.adj.name)); },
    jhint: () => { delete E.adj.amt; W.paint(); }, jundo: () => { E.d[E.adj.undo.key] = E.adj.undo.was; E.adj = {}; W.redo(); }, go: (a) => { const k = a.indexOf('.'); W.jump(Number(a.slice(0, k)), a.slice(k + 1)); },
  });
  const jset = (n) => { const k = n.dataset.j; E.adj[k] = k === 'ok' ? n.checked : k === 'idx' ? Number(n.value) : n.value; if (k !== 'ok') E.adj.ok = false; if (k === 'key') E.adj.memo = ''; if (k === 'idx') delete E.adj.amt; };
  app.addEventListener('change', (e) => { const n = e.target; if (!n.dataset || !n.dataset.j || !E.d) return; jset(n); const k = n.dataset.j; setTimeout(() => { W.paint(); const m = app.querySelector(`[data-j="${k}"]`); if (m && document.activeElement === document.body) m.focus({ preventScroll: true }); }, 0); });
  app.addEventListener('input', (e) => { const n = e.target; if (n.dataset && n.dataset.j && n.type === 'text') { if (n.dataset.j === 'amt') n.value = n.value.replace(/[^\d.]/g, ''); jset(n); } });

  /* ---------- 최종 점검 ---------- */
  function checks(d, c) {
    const rows = D.audit(d, c), gap = D.laborGap(c), left = rows.filter((x) => x.state !== 'ok').length;
    return `<section class="bw-chkp"><div class="bw-row"><h3>${ico('list', 19)}최종 점검</h3><span>${left ? `확인할 항목 ${left}개` : '자동 점검 완료'}</span></div>${rows.map((x) => `<button type="button" class="bw-aud ${x.state}" data-a="go:${x.step}.${esc(x.path || '')}"><strong>${ico(x.state === 'ok' ? 'ok' : 'info')}${x.name}</strong><span>${esc(x.text)}</span>${ico('right', 15)}</button>`).join('')}
      ${gap ? `<div class="bw-math"><b>직접 인건비 ${won(c.direct)}</b> · 산정 대상 급여비용 ${won(c.denom)}<br>지출비율을 소수 첫째 자리로 반올림하면 적어도 ${won(gap.minimum)}이 있어야 합니다.${gap.targetGap > 0 ? ` 반올림하지 않고 ${c.threshold}%를 채우려면 <b>${won(gap.targetGap)}</b>이 더 필요합니다.` : ''}</div>` : ''}</section>`;
  }
  const ROUND = [['급여비용', '한 사람의 한 주기 급여비용과 본인부담금에서 각각 10원 미만을 버립니다. 인원과 기간을 곱한 뒤 다시 10원 미만을 버리고, 나머지를 공단부담금으로 둡니다. 복지용구 한 달 대여비와 점수로 어림한 가산금은 10원 단위로 반올림합니다.'], ['보험료', '기관이 내는 몫은 한 사람·한 달마다 10원 미만을 버립니다. 국민연금은 기준소득월액의 1,000원 미만을 버린 뒤 상·하한을 적용하고, 장기요양보험은 건강보험료로 계산합니다.'], ['인건비 지출비율', '소수 둘째 자리에서 반올림해 첫째 자리까지 견줍니다.'], ['급여 예산', '총시급·총일급을 나눌 때 원 미만은 올리고, 자동 주휴·연차수당의 원 단위 차이는 마지막 자동 수당에 맞춥니다. 월 급여의 원 미만은 올립니다. 퇴직적립금은 한 해 보수의 12분의 1을 원 단위로 올립니다.'], ['그 밖의 세입·세출', '원 단위로 반올림합니다. 평균 인원과 횟수는 어림값이므로 실제 청구액과 다를 수 있습니다.']];
  const law = (name, art) => `<a href="https://www.law.go.kr/법령/${name.replace(/[\s]/g, '')}${art ? `/${art}` : ''}" target="_blank" rel="noreferrer">${name}${art ? ` ${art}` : ''}</a>`;
  const RULE = [null, { law: '장기요양기관 재무·회계 규칙', head: '장기요양기관 재무·회계 규칙 제4조~제7조, 별표 1·2', pdf: ['108155943', '108155951'], no: ['별표 1 세입예산과목', '별표 2 세출예산과목'] }, { law: '사회복지법인 및 사회복지시설 재무·회계 규칙', head: '사회복지법인 및 사회복지시설 재무·회계 규칙 제10조·제11조·제13조·제14조, 별표 9·10', pdf: ['122917917', '122917925'], no: ['별표 9 세입예산과목', '별표 10 세출예산과목'] }];
  function before(d) {
    const r = D.regimeOf(d), x = RULE[r], due = d.kind ? `예산이 정해진 뒤 바꿀 일이 생기면 추경을 짜고, ${r === 2 ? '확정한' : '편성한'} 날부터 7일 안에 시·군·구에 냅니다.` : '회계연도가 시작되기 5일 전까지 시·군·구에 냅니다.';
    const list = r === 1 ? [`${due} 희망이음(정보시스템)으로 냅니다.`, '세입·세출명세서(별지 제1호서식)와 임직원 보수 일람표(별지 제2호서식)를 붙입니다.', '낸 날부터 20일 안에 세입·세출명세서를 정보시스템에 올립니다.'] : r === 2 ? ['시설운영위원회에 보고합니다. 법인이 세운 시설은 보고한 뒤 이사회 의결도 받습니다.', due, '세입·세출명세서(별지 제1호서식), 임직원 보수 일람표(별지 제4호의2서식), 이사회나 시설운영위원회 회의록 사본을 붙입니다.', '예산총칙과 추정재무상태표·추정수지계산서도 붙입니다. 단식부기로 적는 시설은 추정 서류 두 가지를 빼도 됩니다.', '국가·지자체·법인이 아닌 사람이 운영하고 정원이나 하루 평균 이용자가 20명 이하인 시설은 셋째 줄의 서류만 붙여도 됩니다.', '세입·세출명세서를 시설 게시판과 홈페이지에 20일 이상 공고합니다. 규칙에서 정한 정보시스템에 올리면 공고한 것으로 봅니다.'] : ['기본 정보에 기관기호를 넣으면 쓰는 과목, 내는 날, 붙일 서류가 나옵니다.'];
    return `<section class="bw-rule"><div class="bw-row"><h3>제출 전 확인</h3>${x ? law(x.law).replace(/>[^<]*</, '>법령 원문<') : ''}</div><strong>${x ? x.head : '설치 근거를 먼저 확인하세요'}</strong><ul>${list.concat('들어올 돈과 나갈 돈을 빠짐없이 넣고 인건비 지출비율을 확인하세요. 이 예산서는 일반회계용이며, 내는 일과 공고는 직접 하셔야 합니다.', D.openYear(d.year) ? [W.last(d.year)] : []).map((t) => `<li>${t}</li>`).join('')}</ul>${x ? `<p>기관기호로 고른 규칙이 우리 기관의 설치 근거와 맞는지 확인하세요.</p><p class="bw-links">${x.pdf.map((id, i) => `<a href="https://www.law.go.kr/LSW/flDownload.do?gubun=&flSeq=${id}&bylClsCd=110201" target="_blank" rel="noreferrer">${x.no[i]} PDF${ico('ext', 14)}</a>`).join('')}</p>` : ''}</section>`;
  }

  /* ---------- 출력 ---------- */
  const stampNow = () => { const x = new Date(), p = (v) => String(v).padStart(2, '0'); return `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())} ${p(x.getHours())}:${p(x.getMinutes())}`; };
  /* 법정 별지에 넣을 예산. 산출근거는 과목마다 계산식까지 적는다 */
  function asPlan(d, c) {
    const { plan } = D.planOf(d, c), whys = {}, was = {}, rule = D.regimeOf(d) || 1; [['income', 'i'], ['cost', 'o']].forEach(([s]) => O.accounts(d, c, s).forEach((r) => { const a = D.account(s, r.title) || D.account(s, D.nameOf(r.title)); if (a) whys[a.key] = r.why; })); c.incoming.concat(c.outgoing).forEach((r) => { const a = D.account(r.side, r.cat); if (a && r.prev) was[a.key] = (was[a.key] || 0) + r.prev; });
    const v = { name: d.kind ? `${d.round}차 추가경정예산` : '본예산', round: d.kind ? d.round : undefined, plan, whys, why: d.reason || '', date: '', doc: d, rules: d.rules || '' }, prev = Object.keys(was).length ? { plan: was, whys: {} } : null, o = { org: Object.assign({}, LTC.store.data.org, { name: d.name, careNo: d.code }), year: String(d.year), biz: D.BIZ[d.type], rule }; return { v, prev, o };
  }
  function bookOf(d, c) { const { v, prev, o } = asPlan(d, c), all = F.planBook(v, prev, o), legal = all.filter((f) => ['i', 'o', 'staff'].includes(f.id)).map((f) => (f.id === 'staff' ? Object.assign(f, { name: '임직원 보수 일람표(별지)' }) : f)), rules = B.rulesOf(v, prev, o); return O.book(d, c, { rules, legal }, { now: stampNow() }); }
  const file = (d, t) => `${d.year}년_${D.TYPES[d.type]}_${d.kind ? `${d.round}차추경` : '본예산'}_${t}.xlsx`;
  const save = (d, name, forms) => { LTC.ui.download(file(d, name), LTC.sheet.writeBook(forms), XLSX); toast('엑셀 파일을 받았습니다.'); };
  const print = (d, title, forms, pick) => LTC.print.open({ title: `${d.year}년 ${D.TYPES[d.type]} ${title}`, sign: false, start: { form: pick || '' }, fields: () => [['form', '서식', (forms.length > 1 ? [['', '전체']] : []).concat(forms.map((q) => [q.id, q.name]))]], jobs: (v) => forms.filter((q) => !v.form || q.id === v.form).map((q) => () => F.html(q)) });
  /* 기관명과 기관기호가 있어야 내보낸다 */
  const ready = () => { const l = [0, 1, 2, 3].flatMap((s) => D.issues(E.d, s).map((x) => Object.assign({ s }, x))); if (!E.d.code) l.unshift({ s: 0, path: 'code', title: '장기요양기관기호', text: '기관기호 11자리를 넣어야 출력할 수 있습니다.' }); if (!l.length) return true; W.jump(l[0].s, l[0].path); l.filter((x) => x.s === l[0].s).forEach((x) => E.shown.add(x.path)); W.calc(); W.paint(); W.reach(l[0].path); toast(`${l[0].title}을(를) 먼저 채워 주세요.`); return false; };
  Object.assign(ACT, {
    hall: () => { if (ready()) save(E.d, '희망이음_첨부서류', [2, 1, 3, 0].map((i) => O.official(E.d, E.c, i, { now: stampNow() }))); },
    hx: (a) => { if (ready()) save(E.d, O.TITLES[a], [O.official(E.d, E.c, Number(a), { now: stampNow() })]); }, hp: (a) => { if (ready()) print(E.d, O.TITLES[a], [O.official(E.d, E.c, Number(a), { now: stampNow() })]); },
    xcalc: () => { if (ready()) save(E.d, '세부산출표', O.calcs(E.d, E.c)); }, xbook: () => { if (ready()) save(E.d, '통합예산서', bookOf(E.d, E.c).concat(O.prices(E.d) || [], O.subjects(E.d))); }, pbook: () => { if (ready()) print(E.d, '예산서', bookOf(E.d, E.c)); },
    rules: () => { const { v, prev, o } = asPlan(E.d, E.c), all = B.rulesOf(v, prev, o); K.win('예산총칙 고치기', `<p>${esc(all[0])}</p><label class="f full"><span>둘째 줄부터</span><textarea name="t" rows="12">${esc(all.slice(1).join('\n'))}</textarea><small class="hint">첫 줄은 예산 총액으로 저절로 씁니다. 모두 지우고 저장하면 처음 글로 돌아갑니다.</small></label>`, K.SAVE, (form, el, dlg) => { form.addEventListener('submit', () => { const h = {}; B.setRules(h, el('t').value, o.rule); if (h.rules) E.d.rules = h.rules; else delete E.d.rules; dlg.close(); W.redo(); }); }); },
  });
  function official(d) {
    const r = d.report || {}, box = (k, l, max, ph) => `<label class="bw-f"><span>${l}</span><input type="text" data-p="report.${k}" data-t="s" maxlength="${max}" value="${esc(r[k] || '')}" placeholder="${esc(ph)}"></label>`, two = (i, pdf) => `${btn(`hx:${i}`, `${ico('file')}엑셀`, 'bw-line', { label: `${O.TITLES[i]} 엑셀` })}${pdf ? btn(`hp:${i}`, `${ico('print')}인쇄·PDF`, 'bw-line', { label: `${O.TITLES[i]} 인쇄·PDF` }) : ''}`;
    return `<section class="bw-off"><div class="bw-row"><h3>희망이음 공문 첨부서류</h3>${btn('hall', `${ico('file')}목록 포함 전체 받기`, 'bw-main')}</div><p>지금 작성한 사업 기준으로 만듭니다. 공문제출번호와 출력자명은 적은 때만 나옵니다.</p><div class="bw-offm">${box('project', '사업명', 72, O.project(Object.assign({}, d, { report: null })))}${box('number', '공문제출번호', 48, '번호 입력 (선택)')}${box('author', '출력자명', 24, '이름 입력 (선택)')}</div>
      ${[2, 1, 3].map((i) => `<div class="bw-offr"><b>${O.TITLES[i]}</b>${two(i, 1)}</div>`).join('')}<div class="bw-offr"><div><b>예산서목록</b><small>희망이음 예산서 목록에서 내려받는 형식</small></div>${two(0)}</div></section>
      <section class="bw-form2"><h3>${D.TYPES[d.type]} 통합 예산서</h3><p>예산총괄표 · 예산서 내역 · 임직원 보수 일람표 · 예산총칙 · 세입·세출명세서(별지)</p><p>엑셀에는 기본정보${d.type === 7 ? '' : ', 수가표'}와 예산과목도 들어갑니다.</p></section>
      <div class="bw-outs">${btn('xcalc', '세부 산출표 받기', 'link')}${btn('pbook', `${ico('print', 17)}인쇄용 PDF`, 'bw-line')}${btn('xbook', `${ico('file', 18)}엑셀 다운로드`, 'bw-main')}</div>${btn('pbook', `${ico('print', 15)}인쇄하기`, 'link bw-pr')}`;
  }
  const tbl = (heads, rows, foot) => `<div class="scroll"><table class="bw-t" data-nosort><thead><tr>${heads.map((t, i) => `<th scope="col"${i ? ' class="r"' : ''}>${t}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody>${foot ? `<tfoot>${foot}</tfoot>` : ''}</table></div>`;
  function report(d, c) {
    const side = (name, rows, s) => `<h3>${name}</h3>${tbl(['관 · 항 · 목', d.kind ? '기정' : '전년도', d.kind ? '경정' : '당해연도', '증감'], rows.filter((r) => r.amount || r.prev).map((r) => `<tr><td class="l"><small>${esc(r.major)} › ${esc(r.sub)}</small>${esc(D.label(s, r.cat, D.regimeOf(d)))}${(r.parts || [{ why: r.why }]).map((p) => `<small>${esc(p.why)}</small>`).join('')}</td>${cellv(r.prev)}${cellv(r.amount)}${cellv(r.amount - r.prev)}</tr>`), `<tr><td class="l">${name} 합계</td>${cellv(sum(rows, (r) => r.prev))}${cellv(sum(rows, (r) => r.amount))}${cellv(sum(rows, (r) => r.amount - r.prev))}</tr>`)}`;
    const end = (name, list) => `<tr><td class="l">${name}</td>${[0, 1, 2, 3, 4].map((k) => cellv(sum(list, (p) => p.values[k]))).join('')}${cellv(sum(list, (p) => p.total))}</tr>`, { v, prev, o } = asPlan(d, c), ins = D.insurance(d);
    return `<div class="bw-rep"><h3>급여 산출표</h3>${tbl(['구분', '단가', '연간 횟수', '본인부담', '공단부담'], c.groups.map((g) => `<tr><td class="l">${esc(g.label)}${g.fix ? '' : `<small>${g.count}명 × ${g.period} ${g.freq}${D.stays(d.type) ? '일' : '회'}${g.familyHours != null ? ` (${g.familyHours}시간)` : ''} × ${g.span}${{ 월: '개월', 주: '주', 연: '년' }[g.period]} · ${g.co}%</small>`}</td>${cellv(g.unit)}<td class="r">${W.show(g.sessions)}</td>${cellv(g.self)}${cellv(g.fund)}</tr>`))}
      ${side('세입', c.incoming, 'income')}${side('세출', c.outgoing, 'cost')}
      <h3>임직원 보수 일람표</h3>${tbl(['직종 · 인원', '급여', '각종수당', '일용잡급', '퇴직적립금', '사회보험', '합계'], c.staff.map((p) => `<tr><td class="l">${esc(p.role)} ${p.count}명<small>${p.direct ? '직접비' : '간접비'} ${esc(p.nickname || '')}</small></td>${p.values.map(cellv).join('')}${cellv(p.total)}</tr>`), end('직접 인건비 계', c.staff.filter((p) => p.direct)) + end('간접 인건비 계', c.staff.filter((p) => !p.direct)) + end('총 인건비 계', c.staff))}
      ${c.threshold ? `<p class="bw-mut">직접 인건비 ${won(c.direct)} ÷ 산정 대상 급여비용 ${won(c.denom)} · 예상 지출비율 ${c.denom ? `${c.ratio.toFixed(1)}%` : '셈할 수 없음'} · ${D.ratioOpen(d.year) ? '참고 기준' : '고시 기준'} ${c.threshold}%</p>` : ''}
      <h3>1인 급여 및 수당 산출 내역</h3>${tbl(['직종', '항목', '단가', '월 금액', '연간 합계 · 전원'], c.staff.flatMap((p, i) => (p.fix ? [] : [`<tr><td class="l">${i + 1}. ${esc(p.role)}<small>${p.count}명 × ${p.months}개월</small></td><td>기본${p.basis}</td><td class="r">${n0(p.baseRate)}<small>${p.basis === '일급' ? `× ${p.days || 0}일 · 총일급 ${won(p.totalDaily)}` : p.basis === '시급' ? `× ${p.hours}시간` : ''}</small></td>${cellv(p.base)}${cellv(p.values[0])}</tr>`].concat(p.items.filter((r) => r.amount > 0).map((r) => `<tr><td class="l">${i + 1}. ${esc(p.role)}</td><td>${esc(r.name)}${r.auto ? '<small>자동 계산</small>' : ''}</td><td class="r">${n0(r.amount)}<small>${r.unit === '일당' ? `× ${p.days || 0}일` : r.unit === '시간당' ? (p.basis === '일급' && p.dayHours != null ? `× ${p.dayHours}시간 × ${p.days || 0}일` : `× ${p.hours}시간`) : r.unit}</small></td>${cellv(r.monthlyAmount)}${cellv(r.annual)}</tr>`)))))}
      <h3>사업주 보험 부담금</h3><div class="bw-ins">${D.INS.map((t, i) => `<div><span>${t} · ${ins[i]}%${i === 2 ? ' (건강보험료 대비 근사치)' : ''}</span><b>${won(sum(c.staff, (p) => p.fees[i]))}</b></div>`).join('')}</div>
      ${fold('rules', '예산총칙', `${B.rulesOf(v, prev, o).map((t) => `<p>${esc(t)}</p>`).join('')}${btn('rules', '예산총칙 고치기', 'bw-line')}`, 'bw-set')}
      <p class="bw-mut">단위 원 · ${d.year}년 기본수가로 어림한 예산입니다. 내기 전에 시·군·구의 서식과 직원마다 적용할 기준을 확인하세요.</p></div>`;
  }
  W.panels[4] = (d, c) => {
    const rows = [['세입', c.incoming, c.income], ['세출', c.outgoing, c.expense]];
    return `<div class="bw-review">${heading('예산서 검토 및 출력', esc(D.titleOf(d)) + (d.code ? ` · ${esc(d.code)}` : ''))}${d.kind ? note(`기정예산 · ${esc((d.revision || {}).title || '직접 입력')}<br>추경 사유 · ${esc(d.reason || '입력 전')}`) : ''}
      <div class="bw-tot">${[['세입 합계', c.income], ['세출 합계', c.expense], ['차액', c.balance]].map(([l, v]) => `<div><small>${l}</small><strong${v < 0 ? ' class="neg"' : ''}>${won(v)}</strong></div>`).join('')}</div>
      ${d.kind ? `<div class="scroll"><table class="bw-t" data-nosort data-nonum aria-label="추경 증감 총괄"><thead><tr><th>구분</th><th class="r">기정예산</th><th class="r">경정예산</th><th class="r">증감액</th></tr></thead><tbody>${rows.map(([n, l, t]) => { const p = sum(l, (r) => r.prev); return `<tr><td>${n}</td><td class="r">${won(p)}</td><td class="r">${won(t)}</td><td class="r">${t > p ? '+' : ''}${won(t - p)}</td></tr>`; }).join('')}</tbody></table></div>` : ''}
      ${adjust(d, c)}${checks(d, c)}${c.warnings.length ? note(Array.from(new Set(c.warnings)).map((t) => `<div${c.wageWarnings.includes(t) ? ' class="neg"' : ''}>• ${esc(t)}</div>`).join(''), 1) : note('세입과 세출이 같습니다. 실제 적용 요건과 산정 내역을 확인하세요.')}
      ${fold('round', '금액과 비율 계산 기준', `${ROUND.map(([t, s]) => `<p><b>${t}</b>　${s}</p>`).join('')}<p class="bw-links">${law('국민연금법', '제117조')}${law('국민건강보험법', '제107조')}${law('노인장기요양보험법', '제64조')}${law('근로기준법', '제43조')}${law('근로자퇴직급여보장법', '제20조')}</p>`, 'bw-set')}
      ${before(d)}${official(d)}${report(d, c)}</div>`;
  };

  /* ---------- 수가·보험요율 ---------- */
  const R = { tab: 0, year: 0, type: -1 };
  function rates(d0) {
    const d = d0 || D.blank(R.year || Number(LTC.ui.ym.slice(0, 4)), R.type < 0 ? 0 : R.type), y = R.year || d.year, t = R.type < 0 ? d.type : R.type, at = d0 && y === d0.year ? d0 : D.blank(y, t), doc = Object.assign({}, at, { type: t }), by = [2, 4, 5, 6].includes(t), n = by ? (t === 2 ? 6 : 5) : 1, a = D.rates(doc);
    const pick = (k, items, values, v) => `<select data-r="${k}">${items.map((s, i) => `<option value="${values[i]}"${values[i] === v ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select>`;
    return `<div class="bw-page wide"><div class="bw-tabs">${['장기요양 수가', '5대 보험요율'].map((s, i) => `<button type="button" data-a="rtab:${i}" class="${i === R.tab ? 'on' : ''}">${s}</button>`).join('')}</div><section class="bw-p bw-form"><div class="bw-2">${fld('기준 연도', pick('year', D.YEARS().map((v) => `${v}년`), D.YEARS(), y))}${R.tab ? '' : fld('기관 유형', pick('type', D.TYPES, D.TYPES.map((_, i) => i), t))}</div>
      ${R.tab ? `<div class="bw-sec">사업주 부담률</div>${W.insTable(at)}${note(`장기요양보험은 건강보험료에 ${a.care}% ÷ ${Number((a.health * 2).toFixed(4))}%를 곱해 셈합니다. 국민연금은 상·하반기 기준소득월액 상·하한을 적용합니다. 예산용 어림값이라 고지서와 다를 수 있습니다.`)}${d0 && y === d0.year ? `<div class="bw-sec">작성 중인 예산서의 요율 설정</div>${W.rateForm(d0)}` : `<p class="bw-mut">${d0 ? '작성 중인 회계연도에서 요율을 고칠 수 있습니다.' : '예산서를 열면 그 예산서의 요율을 고칠 수 있습니다.'}</p>`}`
      : t === 7 ? note('제품마다 사고 빌리는 값이 다릅니다. 복지용구 급여비용 고시에서 제품을 찾아 예산서에 직접 넣으세요.')
      : `<div class="bw-sec">기본수가 <small>단위 원</small></div><div class="scroll"><table class="bw-t" data-nosort><thead><tr><th>${t === 5 ? '인력 배치' : '구분'}</th>${(by ? D.GRADES.slice(0, n) : ['1회당 수가']).map((g) => `<th class="r">${g}</th>`).join('')}</tr></thead><tbody>${D.options(y, t).map((s, i) => `<tr><td class="l">${esc(s)}</td>${Array.from({ length: n }, (_, g) => cellv(D.price(doc, { tier: i, grade: g }))).join('')}</tr>`).join('')}</tbody></table></div>${note(`${D.TYPES[t]}의 인건비 지출비율은 ${D.openYear(y) ? '참고 기준' : '고시 기준'} ${D.threshold(doc)}% 이상입니다. 기본수가는 가산·감액을 적용하기 전 금액입니다.`)}`}
      ${D.openYear(y) ? note(`${W.last(y)} 고지서를 확인하세요.`, 1) : ''}<div class="bw-sec">기준 자료</div><p class="bw-links">${R.tab ? `<a href="https://www.nps.or.kr/" target="_blank" rel="noreferrer">국민연금공단${ico('ext', 14)}</a><a href="https://www.minimumwage.go.kr/" target="_blank" rel="noreferrer">최저임금위원회${ico('ext', 14)}</a>` : ''}<a href="https://www.longtermcare.or.kr/" target="_blank" rel="noreferrer">노인장기요양보험${ico('ext', 14)}</a></p></section></div>`;
  }
  ACT.rtab = (a) => { R.tab = Number(a); LTC.ui.render(); }; ACT.rates = () => { R.tab = 0; R.year = E.d.year; R.type = E.d.type; W.show2('rates'); }; ACT.ins = () => { R.tab = 1; R.year = E.d.year; W.show2('rates'); };
  app.addEventListener('change', (e) => { const n = e.target; if (n.dataset && n.dataset.r) { R[n.dataset.r] = Number(n.value); LTC.ui.render(); } });
  Object.assign(W, { rates, asPlan, printBook: () => ACT.pbook() });
})();
