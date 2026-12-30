/* 급여제공 결과평가 자동작성: 평가 기간의 기록을 모으고, 고른 답과 정해 둔 문장 틀로 공단 서식을 채운다. 화면과 무관한 순수 함수만 둔다
   - 달성률과 향후계획은 담당자가 정한 것만 쓴다
   - 총평은 우리 기관이 쓰던 차례를 따른다: 일상생활 → 인지·정서 → 낙상·욕창 위험 → 계획 유지·재작성(변화가 없으면 같다고 본 근거도 적는다)
   - 급여제공기록에서 센 것은 글에 넣지 않는다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {}, K = LTC.formKit, A = LTC.autoDuty, G = LTC.gather, josa = A.josa;
  const SP = () => K.SPECS.review, key = (re) => K.keyOf(SP(), re), cut = (t) => String(t || '').trim().replace(/[.\s]+$/, ''), and = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} 및 ${l[l.length - 1]}` : l[0] || '');
  const eKeyOf = (it) => { const r = K.rowsOf(SP()).find((x) => x.type === 'e' && it.e.test(x.label)); return r ? r.key : ''; };
  const eDuty = (it) => K.rowsOf(K.SPECS.duty).find((x) => x.type === 'e' && it.e.test(x.label)).key;
  const LEVEL = { fall: (s) => (s >= 11 ? '고위험' : s >= 5 ? '위험' : '낮음'), sore: (s) => (s <= 12 ? '고위험' : s <= 18 ? '위험' : '낮음') };
  /* 평가 기간의 기록. o {clientId, date 평가한 날, kind, not, from 직접 고른 시작일} */
  function gather(data, o) {
    const bath = G.isBath(o.kind), mine = (data.notes || []).filter((r) => r.clientId === o.clientId && r.id !== o.not && r.date <= o.date && !G.hollow(r)).sort((a, b) => b.date.localeCompare(a.date)), same = (r) => !r.kind || G.isBath(r.kind) === bath, of = (t) => mine.filter((r) => r.type === t);
    const PK = K.keyOf(K.SPECS.plan, /^급여제공계획 내용$/), plan = of('plan').filter(same)[0] || of('plan').find((r) => ((r.form || {})[PK] || []).some((v) => v[0] && G.isBath(v[0]) === bath)) || null, last = of('review').filter((r) => same(r) && r.date < o.date)[0] || null, low = G.plus(o.date, -183), start = [last && G.plus(last.date, 1), plan && plan.date].filter((d) => d && d >= G.plus(o.date, -400) && d < o.date).sort().pop() || low, from = o.from || start;
    const duties = of('duty').filter((r) => same(r) && r.date >= from).reverse(), score = (t) => { const r = of(t).find((x) => x.score !== undefined && x.score !== ''); return r ? { id: r.id, date: r.date, score: Number(r.score), level: LEVEL[t] ? LEVEL[t](Number(r.score)) : r.result || '' } : null; };
    return { date: o.date, from, kind: o.kind, plan, last, duties, need: of('need')[0] || null, fall: score('fall'), sore: score('sore'), cog: score('cog'), talks: of('consult').filter((r) => same(r) && r.date >= from), visits: G.visits(data, { clientId: o.clientId, kind: o.kind, from, date: o.date }) };
  }
  /* 기간 안 업무수행일지에 적힌 항목별 유지·악화·호전 → {값: 하나로 모이면 그 값, 아니면 '', list: [{date, t}]} */
  function trendOf(g, it) {
    const k = eDuty(it), list = g.duties.map((r) => ({ date: r.date, t: (r.form || {})[k] })).filter((x) => x.t !== undefined && x.t !== null && x.t !== '').map((x) => ({ date: x.date, t: Number(x.t) })), set = [...new Set(list.map((x) => x.t))];
    return { list, value: set.length === 1 ? set[0] : '' };
  }
  /* 계획의 표를 필요영역·세부목표로 묶는다 → [{svc, area, goal, items: [{what, detail, give: '제공'|''}]}] */
  function goals(g) {
    const p = g.plan; if (!p || !p.form) return []; const k = K.keyOf(K.SPECS.plan, /^급여제공계획 내용$/), out = [], bath = G.isBath(g.kind); let a = ['', '', ''], cur = null;
    (p.form[k] || []).forEach((r) => {
      const head = [r[0] || a[0], r[1] || a[1], r[2] || (r[1] && r[1] !== a[1] ? '' : a[2])], turn = !cur || head.some((x, i) => x !== a[i]); a = head; if (a[0] && G.isBath(a[0]) !== bath) return; const what = cut(r[3] || r[4]); if (!what && !turn) return;
      if (turn) { cur = out.find((x) => x.area === a[1] && x.goal === a[2]) || null; if (!cur) { cur = { svc: a[0] || g.kind, area: a[1], goal: a[2], items: [] }; out.push(cur); } } if (!what || cur.items.some((x) => x.what === what)) return;
      const part = bath ? '' : A.partOf(`${what} ${r[4] || ''}`) || A.partOf(a[1]), n = bath ? g.visits.n : part ? g.visits.did[part] || 0 : 0; cur.items.push({ what, detail: cut(r[4]), give: n ? '제공' : '' });
    });
    return out.filter((x) => x.items.length);
  }
  /* 가장 늦은 업무수행일지(없으면 욕구사정)에 적힌 상태 */
  const formOf = (g) => { const d = g.duties.slice().reverse().find((r) => A.ITEMS.some((it) => A.rowsFor(it).some((q) => (r.form || {})[q.key] !== undefined))); return d ? { form: d.form, date: d.date, src: '업무수행일지' } : g.need && g.need.form ? { form: A.fromNeed(g.need.form), date: g.need.date, src: '욕구사정' } : null; };
  const DO = { eat: '식사·영양', walk: '이동', body: '신체기능', wc: '배뇨·배변', wash: '개인위생', life: '일상생활 수행' };
  const HELP = { eat: '식사 도움과 섭취량 확인', walk: '이동 시 부축', body: '자세 변경 도움', wc: '화장실 이용과 청결관리 도움', wash: '개인위생 도움', life: '일상생활 지원', mind: '인지자극 활동', act: '정서적 지지와 행동변화 관찰' };
  /* g: gather 결과, x: {goal: {번호: 달성률}, give: {'번호-줄': '제공'|'미제공'}, why: {'번호-줄': 사유}, trend: {항목: 0·1·2}, memo: {항목: {by, t}}, type 0 정기·1 수시, want, wantText, next: [향후계획 번호], keep 유지 사유, etc} → {rows, ask} */
  function write(g, x) {
    const rows = [], ask = [], bath = G.isBath(g.kind), GL = goals(g), now = formOf(g), tr = {}, items = bath ? A.ITEMS.filter((it) => ['walk', 'body', 'wash', 'mind', 'act', 'home'].includes(it.id)) : A.ITEMS, dot = (d) => d.replace(/-/g, '.');
    if (x.type === 0 || x.type === 1) rows.push({ id: 'type', key: key(/^평가종류$/), kind: 'r', name: '평가종류', value: x.type, why: ['직접 고름'] });
    rows.push({ id: 'span', key: key(/^서비스기간$/), kind: 't', name: '서비스기간', value: `${dot(g.from)} ~ ${dot(g.date)}`, why: [g.last && G.plus(g.last.date, 1) === g.from ? `직전 결과평가 ${dot(g.last.date)} 다음 날부터` : g.plan && g.plan.date === g.from ? '급여제공계획을 세운 날부터' : '고른 기간'] });
    /* 1. 급여제공계획 결과평가 */
    if (GL.length) {
      const list = []; let blank = 0, noRate = 0, noWhy = 0; GL.forEach((q, i) => { const rate = (x.goal || {})[i]; if (rate === undefined || rate === '') noRate += 1; q.items.forEach((t, j) => { const give = (x.give || {})[`${i}-${j}`] || t.give, why = cut((x.why || {})[`${i}-${j}`]); if (!give) blank += 1; if (give === '미제공' && !why) noWhy += 1; list.push([j || (i && GL[i - 1].svc === q.svc) ? '' : q.svc, j ? '' : q.area, t.what, give, give === '제공' ? t.what : '', give === '미제공' ? why : '', j ? '' : q.goal, j || rate === undefined || rate === '' ? '' : String(rate)]); }); });
      rows.push({ id: 'plan', key: key(/^급여제공계획 결과평가$/), kind: 'g', name: '급여제공계획 결과평가', value: list, why: [`급여제공계획 ${dot(g.plan.date)}`] }); if (noRate) ask.push(`세부목표 달성률: ${noRate}개를 정해 주세요.`); if (blank) ask.push(`필요내용 ${blank}줄은 제공·미제공을 골라 주세요.`); if (noWhy) ask.push(`미제공 ${noWhy}줄에 사유를 적어 주세요.`);
    } else ask.push(g.plan ? '급여제공계획에 표 내용이 없어 1번 표를 만들지 못했습니다. 계획을 먼저 채워 주세요.' : '급여제공계획이 없어 1번 표를 만들지 못했습니다.');
    /* 2. 심신상태 및 환경변화 평가 */
    const memoOf = (id) => { const m = (x.memo || {})[id] || {}; return !cut(m.t) ? '' : m.by === '수급자' || m.by === '보호자' ? A.heard(m.by, m.t) : A.seen(m.t); };
    items.forEach((it) => {
      const pick = (x.trend || {})[it.id], got = trendOf(g, it), t = pick === undefined || pick === '' ? got.value : Number(pick); if (t === '') { ask.push(`${it.name}: ${got.list.length ? '기간 안에 유지와 변화가 함께 있습니다. 하나를 골라 주세요.' : '업무수행일지에 적은 것이 없습니다. 유지·악화·호전을 골라 주세요.'}`); return; } tr[it.id] = t;
      const memo = memoOf(it.id), mv = A.MOVE[it.id][t], one = now && t === 0 && A.stateOf(it, now.form, '').split('. ').length === 1 && !/[며,] /.test(A.stateOf(it, now.form, '')), st = now ? A.stateOf(it, now.form, one ? mv : '') : '', text = [st, one && st ? '' : `${mv}.`, memo].filter(Boolean).join(' ');
      rows.push({ id: it.id, key: eKeyOf(it), kind: 'e', name: it.name, trend: t, value: text, why: [st && `${now.src} ${dot(now.date)}에 적힌 상태`, got.list.length && `업무수행일지: ${got.list.map((v) => `${dot(v.date).slice(5)} ${['유지', '악화', '호전'][v.t]}`).join(', ')}`, pick !== undefined && pick !== '' && '직접 고름', memo && '메모'].filter(Boolean) });
    });
    /* 총평 */
    const seen = items.filter((it) => tr[it.id] !== undefined), of = (n, l) => (l || seen).filter((it) => tr[it.id] === n), body = seen.filter((it) => DO[it.id]), mind = seen.filter((it) => it.id === 'mind' || it.id === 'act'), areas = GL.map((q) => q.area).join(' '), next = x.next || [], redo = next.includes(1), P = [], than = () => (P.some((s) => /계획 수립 당시/.test(s)) ? '이전보다' : '계획 수립 당시보다'), N = (l) => and(l.map((it) => DO[it.id])), help = (l) => and(l.map((it) => HELP[it.id]).filter(Boolean));
    const bathed = g.visits.n ? '전신목욕과 머리감기 등 방문목욕을 계획에 따라 제공하였으며, ' : '';
    if (bath && body.length) { const bad = of(1, body), up = of(2, body); P.push(bad.length ? `${bathed}${josa(N(bad), '이/가')} 계획 수립 당시보다 저하되어 목욕 시 도움이 더 필요한 상태임.` : `${bathed}청결상태와 목욕 시 도움이 필요한 수준은 계획 수립 당시와 비교하여 ${up.length ? '나아지고 있음' : '유지되고 있음'}.`); }
    else if (body.length) { const bad = of(1, body), up = of(2, body), keep = of(0, body); P.push(!bad.length && !up.length ? `${N(body)} 상태는 계획 수립 당시와 비교하여 전반적으로 유지되고 있으며 필요한 도움을 지속 제공하고 있음.` : [bad.length ? `${josa(N(bad), '이/가')} ${than()} 저하되어 ${josa(help(bad), '이/가')} 더 필요한 상태임.` : '', up.length ? `${josa(N(up), '은/는')} ${bad.length ? '' : `${than()} `}나아진 모습이 확인됨.` : '', keep.length ? `${bad.length || up.length ? '그 외 ' : ''}${N(keep)} 상태는 기존 수준을 유지하고 있음.` : ''].filter(Boolean).join(' ')); }
    if (mind.length) { const bad = of(1, mind), up = of(2, mind), nm = (l) => and(l.map((it) => (it.id === 'mind' ? '인지기능' : '행동증상'))), sup = [/인지/.test(areas) && '인지자극', /정서|행동/.test(areas) && '정서지원'].filter(Boolean).join('과 '); P.push(bad.length ? `${josa(nm(bad), '이/가')} ${than()} 저하되어 지속적인 관찰과 ${sup || '인지·정서지원'}이 필요함.` : `${josa(up.length ? nm(up) : mind.length > 1 ? '인지기능과 행동증상' : nm(mind), '은/는')} ${up.length ? `${than()} 나아진 모습이며` : '특별한 변화 없이 유지되고 있으며'} ${sup ? `${josa(sup, '을/를')} 지속하고 있음.` : '지속적인 관찰이 필요함.'}`); }
    { const f = g.fall && g.fall.level !== '낮음' ? g.fall : null, s = g.sore && g.sore.level !== '낮음' ? g.sore : null, t = [f && (f.level === '고위험' ? '낙상위험이 매우 높고' : '낙상위험이 있고'), s && (s.level === '고위험' ? '욕창위험이 매우 높아' : '욕창위험이 있어')]; if (f && s) P.push(`${t[0]} ${t[1]} ${bath ? '목욕 시 부축과 안전한 이동, 피부상태 관찰을' : '이동 시 부축과 안전관리, 피부상태 관찰을'} 지속할 필요가 있음.`); else if (f) P.push(`낙상위험이 ${f.level === '고위험' ? '매우 높아' : '있어'} ${bath ? '목욕 전후 이동 시' : '이동 시'} 부축과 안전관리를 지속할 필요가 있음.`); else if (s) P.push(`${t[1]} 피부상태 관찰과 청결관리를 지속할 필요가 있음.`); if (!g.fall) ask.push('낙상위험도 평가가 없어 총평에 위험 정도를 적지 않았습니다.'); if (!g.sore) ask.push('욕창위험도 평가가 없어 총평에 위험 정도를 적지 않았습니다.'); }
    const etc = A.seen(x.etc); if (etc) P.push(etc);
    const changed = of(1).length + of(2).length, want = cut(x.wantText), svc = bath ? '방문목욕' : '방문요양';
    if (seen.length || next.length) {
      const s = [x.want ? `수급자와 보호자가 ${want ? josa(want, '을/를') : '새로운 급여를'} 희망하고 있어 계획에 반영할지 검토할 필요가 있음.` : '']; if (redo) s.push(`${changed ? '달라진 상태를 반영하여 ' : ''}욕구조사를 다시 실시하고 급여제공계획서를 재작성할 예정임.`);
      else if (next.includes(0)) { const base = []; if (!changed && seen.length === items.length) { if (g.duties.length) base.push('업무수행일지'); if (g.fall || g.sore) base.push('위험도 평가'); } s.push(!changed && seen.length === items.length ? `${base.length ? `평가 기간의 ${josa(base.join('와 '), '을/를')} 살펴본 결과 ` : ''}상태가 동일하여 현재의 ${svc} 급여제공계획을 지속하는 것이 적절함.` : `${cut(x.keep) ? `${A.tidy(x.keep)} ` : ''}기존 ${svc} 급여제공계획을 유지할 예정임.`); }
      if (next.includes(2)) s.push('필요한 지원 방법은 사례회의에서 논의할 예정임.'); if (next.includes(6)) s.push('급여제공을 종료할 예정임.'); if (s.filter(Boolean).length) P.push(s.filter(Boolean).join(' '));
    }
    if (P.length) rows.push({ id: 'sum', key: key(/기타 및 종합의견/), kind: 'T', name: '기타 및 종합의견(총평)', value: P.join('\n'), both: true, why: ['항목별 유지·악화·호전'].concat(g.fall ? `낙상위험도 ${dot(g.fall.date)} ${g.fall.score}점(${g.fall.level})` : [], g.sore ? `욕창위험도 ${dot(g.sore.date)} ${g.sore.score}점(${g.sore.level})` : [], next.length ? '직접 고른 향후계획' : [], etc ? '더 적은 것' : []) });
    /* 3. 종합의견 및 향후계획 */
    if (seen.length) { const v = [x.want ? 0 : '', changed ? 1 : ''].filter((n) => n !== ''); rows.push({ id: 'want', key: key(/^수급자 욕구 확인$/), kind: 'c', name: '수급자 욕구 확인', value: v.length ? v : [2], why: [v.length ? [x.want && '새로 바라는 급여가 있음', changed && `달라진 항목: ${of(1).concat(of(2)).map((it) => it.name).join(', ')}`].filter(Boolean).join(', ') : '달라진 항목이 없음'] }); }
    if (next.length) { const k = key(/^향후계획$/); rows.push({ id: 'next', key: k, kind: 'c', name: '향후계획', value: next.slice().sort((a, b) => a - b), more: next.includes(0) ? { [`${k}:0`]: cut(x.keep) || (changed ? '' : '상태가 계획 수립 당시와 동일함') } : {}, why: ['직접 고름'] }); if (next.includes(0) && changed && !cut(x.keep)) ask.push('향후계획: 달라진 항목이 있는데 계획을 유지합니다. 유지 사유를 적어 주세요.'); } else ask.push('향후계획: 직접 골라 주세요.');
    if (redo && next.includes(0)) ask.push('향후계획: 계획 유지와 재작성을 함께 골랐습니다. 하나만 남겨 주세요.');
    return { rows, ask };
  }
  LTC.autoReview = { gather, trendOf, goals, formOf, write, eKeyOf };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
