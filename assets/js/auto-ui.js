/* 자동작성 창: 불러온 자료 → 이번 방문에서 확인한 것(빈 것만 묻기) → 만든 글과 근거 → 확정하면 작성 창에 넣는다.
   글은 auto-duty.js의 정해 둔 문장 틀로 만들고, 저장은 작성 창의 [저장]을 눌러야 된다 */
(function () {
  const LTC = window.LTC, { store } = LTC, { esc, toast, select } = LTC.ui, K = LTC.formKit, A = LTC.autoDuty, G = LTC.gather;
  const dot = (d) => String(d || '').replace(/-/g, '.'), sn = (id) => (store.data.staff.find((s) => s.id === id) || {}).name || '', SP = K.SPECS.duty, ROWS = K.rowsOf(SP), LV = ['혼자 할 수 있음', '지시(준비) 도움', '직접(부축) 도움', '전혀 못함'], TREND = [['0', '유지'], ['1', '악화'], ['2', '호전']];
  const BASIC = ROWS.filter((r) => (r.secNo === 0 && /^방문 구분$|^방문장소$/.test(r.label)) || (r.secNo === 1 && /보유질환/.test(r.label)));
  /* 주간 상태변화기록은 서버의 따로 둔 칸에 있다. 못 불러오면 null */
  async function weeklyOf() { const W = LTC.cloud && LTC.cloud.weeklyStore; if (W && W.on) { try { return (await W.load()).list || []; } catch (e) { return null; } } return Array.isArray(store.data.weekly) ? store.data.weekly : []; }
  const filled = (v, r) => v[r.key] !== undefined && !(Array.isArray(v[r.key]) && !v[r.key].length);
  function choice(r, v) {
    const k = esc(r.key), on = [].concat(v[r.key] === undefined ? [] : v[r.key]).map(String), opts = r.type === 's' ? LV.map((x) => ({ label: x })) : r.opts;
    return `<div class="au-c" role="group" aria-label="${esc(r.label)}"><span class="au-l">${esc(r.label.replace(/^[가-힣\d][.)]\s*/, ''))}</span><div class="au-o">${opts.filter((o) => !o.only).map((o, i) => `<label class="au-p"><input type="${r.type === 'c' ? 'checkbox' : 'radio'}" name="${k}" value="${i}"${on.includes(String(i)) ? ' checked' : ''}><span>${esc(o.label)}</span></label>${o.text ? `<input type="text" name="${k}:${i}" value="${esc(v[`${r.key}:${i}`] || '')}" aria-label="${esc(`${r.label} ${o.label}`)}" placeholder="내용">` : ''}${o.sub ? `<span class="au-s">${o.sub.map((s, j) => `<label><input type="checkbox" name="${k}>${i}" value="${j}"${(v[`${r.key}>${i}`] || []).map(String).includes(String(j)) ? ' checked' : ''}> ${esc(s)}</label>`).join('')}</span>` : ''}`).join('')}</div></div>`;
  }
  /* 만든 글과 근거. 업무수행일지·결과평가·기초평가가 함께 쓴다. x {S 고른 것, had 작성 창에 적어 둔 값, SP 서식, out 만든 것} */
  const byKey = (SP2, k) => K.rowsOf(SP2).find((q) => q.key === k), wasOf = (x, r) => { const h = x.had; return r.kind === 'e' ? [h[r.key] === undefined ? '' : TREND[h[r.key]][1], h[`${r.key}:why`]].filter(Boolean).join(' · ') : r.kind === 'g' ? ((h[r.key] || []).length ? `${h[r.key].length}줄` : '') : r.kind === 'T' || r.kind === 't' ? h[r.key] || '' : K.say(byKey(x.SP, r.key), h); };
  const textOf = (x, r) => (r.kind === 'c' || r.kind === 'r' ? K.say(byKey(x.SP, r.key), Object.assign({ [r.key]: r.value }, r.more)) : r.value), sameOf = (x, r) => (r.kind === 'e' ? String(x.had[r.key]) === String(r.trend) && x.had[`${r.key}:why`] === r.value : r.kind === 'g' ? JSON.stringify(x.had[r.key]) === JSON.stringify(r.value) : wasOf(x, r) === textOf(x, r)), useOf = (x, r) => (x.S.use[r.id] === undefined ? !wasOf(x, r) || sameOf(x, r) : x.S.use[r.id]);
  function sheet(x) {
    const { S, out } = x, HEAD = { duty: ['필요영역', '필요내용', '제공여부', '확인내용'], review: ['필요영역', '필요내용', '제공여부', '미제공 사유', '세부목표', '달성률(%)'] }[x.SP === K.SPECS.review ? 'review' : 'duty'], cols = x.SP === K.SPECS.review ? [1, 2, 3, 5, 6, 7] : [1, 2, 3, 4];
    if (!out.rows.length) return `<p class="au-say">확인한 것이 없어 만든 글이 없습니다. [이전]을 눌러 이번 방문에서 확인한 것을 골라 주세요.</p>`; const same = out.rows.filter((r) => r.same).map((r) => r.name);
      return `<p class="au-say">글을 읽고 틀린 곳은 바로 고치세요. 체크한 칸만 작성 창에 들어갑니다.</p>${out.ask.length ? `<section class="au-ask"><h3>확인 필요 ${out.ask.length}가지</h3><ul>${out.ask.map((q) => `<li>${esc(q)}</li>`).join('')}</ul></section>` : ''}${same.length ? `<p class="au-warn">${esc(same.join(', '))}: 지난번 글과 거의 같습니다. 이번에 확인한 내용을 더해 주세요.</p>` : ''}
        ${out.rows.map((r) => { const was = wasOf(x, r), use = useOf(x, r), text = S.edit[r.id] !== undefined ? S.edit[r.id] : r.value; return `<section class="au-w${use ? '' : ' off'}" data-w="${r.id}"><h3><label><input type="checkbox" data-use="${r.id}"${use ? ' checked' : ''}> ${esc(r.name)}</label>${r.kind === 'e' ? `<span class="au-o">${TREND.map(([v, l]) => `<label class="au-p t${v}"><input type="radio" name="au-t-${r.id}" value="${v}" data-t3="${r.id}"${String(r.trend) === v ? ' checked' : ''}><span>${l}</span></label>`).join('')}</span>` : ''}</h3>${was && !sameOf(x, r) ? `<p class="au-was"><b>이미 적은 글</b> ${esc(was)}<br>체크하면 아래 글로 바뀝니다.</p>` : ''}
          ${r.kind === 'g' ? `<div class="scroll"><table class="bd" data-nonum data-nosort data-sort-keep><thead><tr>${HEAD.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${r.value.map((v) => `<tr>${cols.map((c) => `<td>${esc(v[c]) || (c === 3 ? '직접 적기' : '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : r.kind === 'e' || r.kind === 'T' ? `<textarea rows="3" data-ed="${r.id}" aria-label="${esc(r.name)} 글">${esc(text)}</textarea>` : `<p class="au-v">${esc(textOf(x, r))}</p>`}
          <details${r === out.rows.find((q) => q.kind === 'e' || q.kind === 'T') ? ' open' : ''}><summary>근거 ${r.why.length}가지</summary><ul>${r.why.map((q) => `<li>${esc(q)}</li>`).join('')}</ul>${r.tip ? `<p class="hint">참고(글에는 넣지 않음) ${esc(r.tip)}</p>` : ''}</details></section>`; }).join('')}`;
  }
  /* 확정: 체크한 칸만 모은다 → {values, fields, why} */
  function gathered(x) {
    const values = {}, fields = [], why = [];
    x.out.rows.forEach((r) => { if (!useOf(x, r)) return; const S = x.S, text = S.edit[r.id] !== undefined ? S.edit[r.id].trim() : r.value, at = byKey(x.SP, r.key), say = textOf(x, r); if (r.kind === 'e') { if (r.trend !== null) values[r.key] = r.trend; values[`${r.key}:why`] = text; } else { values[r.key] = r.kind === 'T' ? text : r.value; Object.assign(values, r.more); } if (r.both) values.text = text;
      fields.push({ key: r.key, sec: at ? at.secNo : 0, name: r.name, text: r.kind === 'g' ? `${r.value.length}줄` : r.kind === 'e' ? [r.trend === null ? '' : TREND[r.trend][1], text].filter(Boolean).join(' · ') : r.kind === 'T' ? text : say }); why.push([r.name, r.why.join(' / ') + (S.edit[r.id] !== undefined && S.edit[r.id].trim() !== r.value ? ' / 만든 뒤 직접 고침' : '')]); });
    return { values, fields, why };
  }
  /* o {client, date, kind, not 고치는 기록, link 이어진 상담일지, form 작성 창에 적어 둔 값} → done({values, fields, left, auto}) */
  async function duty(o, done) {
    const dlg = document.createElement('dialog'); dlg.id = 'au-win'; dlg.setAttribute('aria-labelledby', 'au-t'); document.body.appendChild(dlg); dlg.addEventListener('close', () => dlg.remove());
    const title = (n) => `<h2 id="au-t">${esc(o.client.name)} 업무수행일지 자동작성 <small>${dot(o.date)} ${esc(o.kind)}</small>${n ? `<span class="sr"> ${n}단계</span>` : ''}</h2>`; // 단계가 바뀌면 창 이름도 바뀌어 맨 위부터 보인다
    dlg.innerHTML = `<form method="dialog" novalidate>${title(0)}<div class="au-b"><p class="hint">자료를 불러오는 중입니다.</p></div><div class="foot"><button type="button" class="btn" data-x>닫기</button></div></form>`; dlg.addEventListener('click', (e) => { if (e.target.closest('[data-x]')) dlg.close(); }); dlg.showModal();
    const wk = await weeklyOf(), g0 = G.gather(store.data, { clientId: o.client.id, date: o.date, kind: o.kind, not: o.not, link: o.link, weekly: wk || [] });
    if (LTC.arch) for (const ym of G.months(g0.from, o.date)) if (LTC.arch.waiting('visits', ym)) { try { await LTC.arch.get('visits', ym); } catch (e) { /* 못 불러오면 없는 것으로 둔다 */ } }
    if (!dlg.isConnected) return; const g = G.gather(store.data, { clientId: o.client.id, date: o.date, kind: o.kind, not: o.not, link: o.link, weekly: wk || [] }), refs = A.refsOf(g), late = LTC.arch ? G.months(g.from, o.date).filter((ym) => LTC.arch.waiting('visits', ym)) : [];
    const S = { step: 1, off: [], now: JSON.parse(JSON.stringify(o.form || {})), trend: {}, memo: {}, refs: refs.map((r) => ({ on: false, to: r.guess })), talk: {}, want: false, wantText: '', etc: '', replan: '', edit: {}, use: {}, open: {} };
    { const k = K.keyOf(SP, /^급여제공계획 재작성 여부$/); if (S.now[k] !== undefined) S.replan = String(S.now[k]); } const had = JSON.parse(JSON.stringify(o.form || {})), start = {}; A.ITEMS.forEach((it) => { start[it.id] = A.rowsFor(it).length > 0 && A.rowsFor(it).every((r) => filled(had, r)); });
    if (o.seed && LTC.autoAI) { LTC.autoAI.FILL.duty(S, o.seed); S.step = 2; if ((o.seed.want || []).some((p) => /목욕/.test(p.text))) S.wantText = '방문목욕'; }   // 상담녹음에서 나눈 말
    const baseNow = () => A.baseOf(S.off.includes('last') ? Object.assign({}, g, { last: null }) : g);
    /* 1. 불러온 자료 */
    function one() {
      const V = g.visits, st = Object.keys(V.state).map((k) => `${k} 유지 ${V.state[k].유지}${V.state[k].호전 ? ` · 호전 ${V.state[k].호전}` : ''}${V.state[k].악화 ? ` · 악화 ${V.state[k].악화}` : ''}`), did = Object.keys(V.did).map((k) => `${k} ${V.did[k]}회`), blank = g.talks.filter((x) => x.blank).length, baseIt = g.last || !g.need ? null : g.need;
      const base = A.baseOf(g), sum = base ? ROWS.filter((r) => r.secNo === 1 && r.type !== 'h' && base.form[r.key] !== undefined).map((r) => `${r.label.replace(/^[가-힣\d][.)]\s*/, '')}: ${K.say(r, base.form)}`) : [];
      const line = (k, name, date, text, more) => `<tr class="${text ? '' : 'no'}"><td>${k && text ? `<input type="checkbox" data-src="${k}"${S.off.includes(k) ? '' : ' checked'} aria-label="${name} 쓰기">` : ''}</td><td><b>${name}</b></td><td>${date || '–'}</td><td>${text || '없음'}${more && more.length ? `<details><summary>내용 보기</summary><ul>${more.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></details>` : ''}</td></tr>`;
      return `<p class="au-say">쓰는 날(${dot(o.date)})까지의 ${esc(o.kind)} 기록입니다. 쓰지 않을 자료는 체크를 푸세요.</p><table class="bd au-t" data-nonum data-nosort data-sort-keep><colgroup><col style="width:44px"><col style="width:150px"><col style="width:178px"><col></colgroup><thead><tr><th scope="col">쓰기</th><th scope="col">자료</th><th scope="col">날짜</th><th scope="col">내용</th></tr></thead><tbody>
        ${line('last', '직전 업무수행일지', g.last ? dot(g.last.date) : '', g.last ? (base && base.id === g.last.id ? '상태를 비교하는 바탕' : '체크한 상태가 없어 비교에 쓰지 못함') : '', base && g.last && base.id === g.last.id ? sum : [])}
        ${line('', '욕구사정', g.need ? dot(g.need.date) : '', g.need ? (baseIt || (base && base.id === g.need.id) ? '직전 일지가 없어 비교하는 바탕으로 씀' : '직전 일지를 쓰지 않을 때 비교하는 바탕') : '', base && g.need && base.id === g.need.id ? sum : [])}
        ${line('plan', '급여제공계획', g.plan ? dot(g.plan.date) : '', g.plan ? '급여종류별 확인 표에 필요영역과 필요내용을 넣음' : '', g.plan ? A.planRows(g.plan, null, o.kind).map((r) => `${r[1]} · ${r[2]}`) : [])}
        ${line('visits', '급여제공기록', V.n ? `${dot(g.from)} ~ ${dot(o.date).slice(5)}` : '', V.n ? `방문 ${V.n}회${V.noted < V.n ? ` (기록이 있는 방문 ${V.noted}회)` : ''}` : late.length ? '서버에서 불러오지 못함' : '', V.n ? st.concat(did, V.wet ? `소변 실수 ${V.wet}회` : [], V.soil ? `대변 실수 ${V.soil}회` : [], V.memos.map((m) => `${dot(m.date)} ${m.text}`)) : [])}
        ${line('', '상태변화기록', g.weekly.length ? `${dot(g.weekly[g.weekly.length - 1].week)} 주부터` : '', g.weekly.length ? `${g.weekly.length}건` : wk ? '' : '서버에서 불러오지 못함', g.weekly.map((w) => `${dot(w.week)} 주: ${w.text}`))}
        ${line('', '방문상담', g.talks.length ? dot(g.talks[0].r.date) : '', g.talks.length ? `${g.talks.length}건${blank ? ` (내용 없음 ${blank}건은 쓰지 않음)` : ''}` : '', g.talks.filter((x) => !x.blank).map((x) => `${dot(x.r.date)} ${x.r.text}`))}
        ${line('', '확정한 방문 출장', g.trip ? dot(o.date) : '', g.trip ? esc([g.trip.start, sn(g.trip.staffId)].filter(Boolean).join(' · ')) || '방문 확정' : '')}</tbody></table>`;
    }
    /* 2. 이번 방문에서 확인한 것 */
    const HINT = { eat: '예: 식사량이 한 공기에서 반 공기로 줄었습니다', walk: '예: 무릎 통증으로 산책을 쉬고 있습니다', body: '예: 허리가 아파 누워 있는 시간이 늘었습니다', wc: '예: 이틀에 한 번 규칙적으로 대변을 봅니다', wash: '예: 양치질을 귀찮아합니다', life: '예: 빨래 개기를 요양보호사와 함께 합니다', mind: '예: 같은 질문을 여러 번 합니다', act: '예: 새벽에 자주 깹니다', home: '예: 주말마다 자녀가 방문합니다' };
    function two() {
      const base = baseNow(), old = (r) => (base && filled(base.form, r) ? K.say(r, base.form) : ''), need = BASIC.filter((r) => !filled(had, r));
      const card = (it) => { const R = A.rowsFor(it), m = S.memo[it.id] || {}, shut = start[it.id] && !S.open[it.id], was = R.map(old).filter(Boolean).join(', ');
        return `<section class="au-i" data-it="${it.id}"><h3>${esc(it.name)}${was ? `<small>${esc(base.name === '욕구사정' ? '욕구사정' : '직전')} ${dot(base.date).slice(5)} ${esc(was)}</small>${shut ? '' : `<button type="button" class="btn small" data-same="${it.id}">직전과 같음</button>`}` : ''}</h3>${shut ? `<p class="au-have">${R.map((r) => esc(K.say(r, S.now))).join(', ')} <button type="button" class="link" data-open="${it.id}">고치기</button></p>` : R.map((r) => choice(r, S.now)).join('')}
          <div class="au-m"><label>변화${select([['', R.length && base ? '직전과 자동 비교' : '고르기']].concat(TREND), S.trend[it.id] || '', { 'data-tr': it.id })}</label><label class="au-by">메모${select([['본 것', '직접 본 것'], ['수급자', '수급자가 한 말'], ['보호자', '보호자가 한 말']], m.by || '본 것', { 'data-by': it.id })}</label><textarea rows="1" data-mm="${it.id}" aria-label="${esc(it.name)} 메모" placeholder="${HINT[it.id]}">${esc(m.t || '')}</textarea></div></section>`; };
      const names = [['', '항목 고르기']].concat(A.ITEMS.map((it) => [it.id, it.name]));
      return `<p class="au-say">이번 방문에서 확인한 것만 고르세요. 고르지 않은 항목은 글을 만들지 않습니다.</p>${LTC.autoAI ? LTC.autoAI.box(S, 'duty') : ''}${need.length ? `<section class="au-i"><h3>방문과 질환</h3>${need.map((r) => choice(r, S.now)).join('')}</section>` : ''}${A.ITEMS.map(card).join('')}
        ${refs.length ? `<section class="au-i"><h3>글에 넣을 기록 <small>체크한 문장만 고른 항목에 넣습니다</small></h3><ul class="au-r">${refs.map((r, i) => `<li><label><input type="checkbox" data-ref="${i}"${S.refs[i].on ? ' checked' : ''}><span><b>${esc(r.src)} ${dot(r.date).slice(5)}</b> ${esc(r.t)}</span></label>${select(names, S.refs[i].to, { 'data-rto': i, 'aria-label': '넣을 항목' })}</li>`).join('')}</ul></section>` : ''}
        <section class="au-i"><h3>상담한 내용</h3><label class="au-f">수급자가 한 말<textarea rows="2" data-tk="client">${esc(S.talk.client || '')}</textarea></label><label class="au-f">보호자가 한 말<textarea rows="2" data-tk="keeper">${esc(S.talk.keeper || '')}</textarea></label><label class="au-f">안내하고 조치한 것<textarea rows="2" data-tk="told">${esc(S.talk.told || '')}</textarea></label><label class="au-f">종합의견에 더할 것<textarea rows="2" data-etc>${esc(S.etc)}</textarea></label></section>
        <section class="au-i"><h3>향후계획</h3><div class="au-c"><span class="au-l">새로 바라는 급여</span><div class="au-o"><label class="au-p"><input type="checkbox" data-want${S.want ? ' checked' : ''}><span>있음</span></label><input type="text" data-wantt value="${esc(S.wantText)}" aria-label="새로 바라는 급여" placeholder="예: 방문목욕 주 1회"></div></div><div class="au-c"><span class="au-l">급여제공계획</span><div class="au-o">${[['0', '유지'], ['1', '욕구조사 다시 하고 재작성']].map(([v, l]) => `<label class="au-p"><input type="radio" name="au-re" value="${v}"${S.replan === v ? ' checked' : ''}><span>${l}</span></label>`).join('')}</div></div></section>`;
    }
    function keep() { // 2단계에서 고른 것을 모아 둔다
      const b = dlg.querySelector('.au-b'); if (S.step === 1) { S.off = Array.from(b.querySelectorAll('[data-src]')).filter((x) => !x.checked).map((x) => x.dataset.src); return; } if (S.step !== 2) return;
      const got = K.collect(SP, b), shown = BASIC.concat(...A.ITEMS.map((it) => A.rowsFor(it))).filter((r) => b.querySelector(`[name="${r.key.replace(/"/g, '\\"')}"]`)); shown.forEach((r) => { Object.keys(S.now).forEach((k) => { if (k === r.key || k.startsWith(r.key + ':') || k.startsWith(r.key + '>')) delete S.now[k]; }); Object.keys(got).forEach((k) => { if (k === r.key || k.startsWith(r.key + ':') || k.startsWith(r.key + '>')) S.now[k] = got[k]; }); });
      b.querySelectorAll('[data-tr]').forEach((x) => { S.trend[x.dataset.tr] = x.value; }); b.querySelectorAll('[data-mm]').forEach((x) => { S.memo[x.dataset.mm] = { by: b.querySelector(`[data-by="${x.dataset.mm}"]`).value, t: x.value }; }); b.querySelectorAll('[data-ref]').forEach((x) => { const i = Number(x.dataset.ref); S.refs[i] = { on: x.checked, to: b.querySelector(`[data-rto="${i}"]`).value }; });
      b.querySelectorAll('[data-tk]').forEach((x) => { S.talk[x.dataset.tk] = x.value; }); S.etc = b.querySelector('[data-etc]').value; S.want = b.querySelector('[data-want]').checked || !!b.querySelector('[data-wantt]').value.trim(); S.wantText = b.querySelector('[data-wantt]').value; const re = b.querySelector('[name="au-re"]:checked'); S.replan = re ? re.value : '';
    }
    const make = () => A.write(g, { off: S.off, now: S.now, trend: S.trend, memo: S.memo, refs: refs.map((r, i) => Object.assign({}, r, S.refs[i])).filter((r) => r.on && r.to), talk: S.talk, etc: S.etc, want: S.want, wantText: S.wantText, replan: S.replan }, { kind: o.kind });
    /* 3. 만든 글과 근거 */
    let out = null;
    function three() {
      out = make(); return sheet({ S, had, SP, out });
    }
    const STEP = ['불러온 자료', '이번에 확인한 것', '만든 글과 근거'];
    function draw(top) {
      const b0 = dlg.querySelector('.au-b'), y = top ? 0 : b0.scrollTop, f = dlg.querySelector('form');
      f.innerHTML = `${title(S.step)}<ol class="au-n">${STEP.map((s, i) => `<li${S.step === i + 1 ? ' aria-current="step"' : ''}>${i + 1}. ${s}</li>`).join('')}</ol><div class="au-b">${[one, two, three][S.step - 1]()}</div><div class="foot">${S.step > 1 ? '<button type="button" class="btn" data-go="-1">이전</button>' : ''}${S.step < 3 ? `<button type="button" class="btn main" data-go="1">${S.step === 1 ? '다음' : '글 만들기'}</button>` : `<button type="button" class="btn main" data-ok${out && out.rows.length ? '' : ' disabled'}>확정</button>`}<button type="button" class="btn" data-x>닫기</button></div>`; dlg.querySelector('.au-b').scrollTop = y;
    }
    dlg.addEventListener('submit', (e) => e.preventDefault());
    dlg.addEventListener('input', (e) => { const ed = e.target.dataset.ed; if (ed) S.edit[ed] = e.target.value; if (e.target.dataset.mm !== undefined || e.target.type === 'text') e.stopPropagation(); });
    dlg.addEventListener('change', (e) => { const d = e.target.dataset; if (d.use) { S.use[d.use] = e.target.checked; e.target.closest('.au-w').classList.toggle('off', !e.target.checked); } if (d.t3) { S.trend[d.t3] = e.target.value; delete S.edit[d.t3]; draw(); } if (d.ref !== undefined && e.target.checked) { const s = dlg.querySelector(`[data-rto="${d.ref}"]`); if (!s.value) s.focus(); }
      if (e.target.type === 'checkbox' && e.target.name && !/>/.test(e.target.name)) { const r = ROWS.find((x) => x.key === e.target.name); if (r && r.type === 'c' && r.opts[0].label === '양호' && e.target.checked) dlg.querySelectorAll(`[name="${e.target.name.replace(/"/g, '\\"')}"]`).forEach((x) => { if (x !== e.target && (e.target.value === '0' || x.value === '0')) x.checked = false; }); } }); // 양호와 증상은 함께 고를 수 없다
    dlg.addEventListener('click', (e) => {
      const go = e.target.closest('[data-go]'), sm = e.target.closest('[data-same]'), op = e.target.closest('[data-open]');
      if (go) { keep(); if (S.step === 2 && Number(go.dataset.go) > 0) { const no = S.refs.filter((r) => r.on && !r.to).length; if (no) { toast(`체크한 기록 ${no}건을 넣을 항목을 골라 주세요.`); return; } S.edit = {}; } S.step += Number(go.dataset.go); draw(true); return; }
      if (sm) { keep(); const f = baseNow().form; A.rowsFor(A.ITEMS.find((it) => it.id === sm.dataset.same)).forEach((r) => Object.keys(f).forEach((k) => { if (k === r.key || k.startsWith(r.key + ':') || k.startsWith(r.key + '>')) S.now[k] = f[k]; })); draw(); return; }
      if (op) { keep(); S.open[op.dataset.open] = true; draw(); return; }
      if (e.target.closest('[data-ok]')) {
        const values = {}, fields = [], why = []; BASIC.concat(...A.ITEMS.map((it) => A.rowsFor(it))).forEach((r) => { Object.keys(S.now).forEach((k) => { if (k === r.key || k.startsWith(r.key + ':') || k.startsWith(r.key + '>')) values[k] = S.now[k]; }); if (filled(S.now, r) && K.say(r, S.now) !== K.say(r, had)) fields.push({ key: r.key, sec: r.secNo, name: r.label.replace(/^[가-힣\d][.)]\s*/, ''), text: K.say(r, S.now) }); });
        { const got = gathered({ S, had, SP, out }); Object.assign(values, got.values); fields.push(...got.fields); why.push(...got.why); }
        if (!fields.length) { toast('넣을 칸을 체크해 주세요.'); return; } dlg.close(); done({ values, fields, auto: { at: new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10), why } });
      }
    });
    if (LTC.autoAI) LTC.autoAI.wire(dlg, { S, kind: 'duty', client: o.client, keep, draw }); draw(true);
  }
  /* 넣은 곳과 빈 칸. 누르면 그 칸으로 간다 */
  function placed(spec, fields, left, go) {
    const d = document.createElement('dialog'); d.id = 'au-done'; d.setAttribute('aria-labelledby', 'aud-t'); const by = new Map(); fields.forEach((f) => { const s = f.key === 'text' ? '특이사항' : (spec || SP).sections[f.sec].t; if (!by.has(s)) by.set(s, []); by.get(s).push(f); });
    d.innerHTML = `<form method="dialog"><h2 id="aud-t">넣은 곳 <small>${fields.length}칸</small></h2><div class="au-b"><p class="au-say">아직 저장하지 않았습니다. 살펴본 뒤 작성 창에서 [저장]을 눌러 주세요. 줄을 누르면 그 칸으로 갑니다.</p>${Array.from(by).map(([s, l]) => `<h3>${esc(s)}</h3><ul class="au-g">${l.map((f) => `<li><button type="button" data-k="${esc(f.key)}" data-s="${f.sec}"><b>${esc(f.name === s ? '의견 및 판단근거' : f.name)}</b><span>${esc(f.text)}</span></button></li>`).join('')}</ul>`).join('')}${left.length ? `<h3>비어 있는 칸 ${left.length}곳</h3><ul class="au-g no">${left.map((f) => `<li><button type="button" data-k="${esc(f.key)}" data-s="${f.sec}"><b>${esc(f.name)}</b><span>직접 적기</span></button></li>`).join('')}</ul>` : ''}</div><div class="foot"><button type="submit" class="btn main">확인</button></div></form>`;
    d.addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (b) { d.close(); go(b.dataset.k, Number(b.dataset.s)); } }); d.addEventListener('close', () => d.remove()); document.body.appendChild(d); d.showModal();
  }
  /* 저장된 근거 보기 */
  function why(auto) {
    const d = document.createElement('dialog'); d.id = 'au-done'; d.innerHTML = `<form method="dialog"><h2>자동작성 근거 <small>${dot(auto.at)}</small></h2><div class="au-b"><ul class="au-g">${auto.why.map(([n, t]) => `<li><div><b>${esc(n)}</b><span>${esc(t)}</span></div></li>`).join('')}</ul></div><div class="foot"><button type="submit" class="btn main">확인</button></div></form>`; d.addEventListener('close', () => d.remove()); document.body.appendChild(d); d.showModal();
  }
  LTC.autoUI = { duty, placed, why, sheet, gathered, choice, weeklyOf, TREND };
})();
