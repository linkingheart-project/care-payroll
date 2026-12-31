/* 직원 목록과 등록 창 */
(() => {
  const LTC = window.LTC, { store, num, JOBS, SERVICES } = LTC;
  const { app, $, bar, finder, esc, start, render, select, number, payText, payNote, contractName, periodText, toast, empty, notices, oldInsNotice, link } = LTC.ui;
  const { insText } = LTC.form;
  /* 성별, 자격증, 4대보험 취득·상실일처럼 있을 때만 보이는 것 */
  const moreText = (s) => [[s.lic && '자격증', `${s.lic || ''}${s.licNo ? ` (${[s.licDate, s.licNo].filter(Boolean).join(', ')})` : ''}`], [s.mail && '이메일', s.mail], [s.tel2 && '다른 전화', s.tel2]].concat([['np', '국민연금'], ['hi', '건강보험'], ['ei', '고용보험'], ['wc', '산재보험']].map(([k, l]) => { const a = (s.insAt || {})[k]; return [a && l, a && `${a[0] || '?'} 취득${a[1] ? `, ${a[1]} 상실` : ''}`]; })).filter((x) => x[0]).map(([k, v]) => `<span class="pv-more"><span class="hint">${k}</span> ${esc(v)}</span>`).join(' ');
  const jobLabel = (id) => (JOBS.find((j) => j.id === id) || JOBS[0]).label;

  let todo = {}; // 직원마다 직원 정보에서 고치거나 확인할 일
  let wantEdit = new URLSearchParams(location.search).get('edit') || ''; // 다른 화면에서 넘어와 바로 고칠 직원
  let view = 'now'; // now 재직, left 퇴사, all 전체

  /* ---------- 명단과 상세: 왼쪽에서 고르면 오른쪽에 전 과정과 이달 근무·급여가 나온다 ---------- */
  const SF = LTC.staffFlow, B = LTC.board;
  // 탭마다 이어진 세부 메뉴. 모두 숨긴 계정에는 그 탭도 보이지 않는다
  const SHOW = { docs: ['board?g=s-docs', 'labor'], edu: ['board?g=s-edu', 'board?g=s-health'], work: ['attend?v=plan', 'attend', 'board?g=s-leave'], talk: ['board?g=s-talk', 'board?g=s-griev'] };
  const TABS = [['base', '기본정보', '', []], ['docs', '입사 서류', 'consult', ['docs']], ['edu', '교육·검진', 'assess', ['edu', 'health']], ['work', '근무 일정', 'record', ['work']], ['talk', '상담·고충', 'case', ['talk']], ['pay', '급여', 'copay', ['pay']]].filter(([k]) => !SHOW[k] || SHOW[k].some((id) => LTC.ui.canOpen(id)));
  const STEPS = ['입사 준비', '근무 중', '퇴사'], OLD = { sum: 'base', info: 'base', care: 'edu', cert: 'docs', health: 'edu' }; // OLD: 전에 쓰던 탭 이름
  const tabOf = (k) => OLD[k] || (TABS.some(([x]) => x === k) ? k : 'base');
  let mode = 'list', sel = '', stab = 'base', filt = 'on', svcF = '';
  let work = {}; // 직원마다 남은 일(board.js staffWork)
  { const q = new URLSearchParams(location.search), t = q.get('tab'), later = LTC.whenReady;
    if (q.get('sel')) { sel = q.get('sel'); filt = 'all'; } if (t && t !== 'pause') stab = tabOf(t); if (q.get('mode') === 'table') mode = 'table';
    if (t === 'info') later(() => open(sel)); if (t === 'retire') later(() => { const s = store.data.staff.find((x) => x.id === sel); if (s) (s.leave ? openRehire : openRetire)([sel]); }); if (t === 'pause') later(() => { if (sel) openPause(sel); }); if (q.get('add')) later(() => open(''));
    if (q.get('many')) LTC.whenReady(() => setTimeout(() => openMany(), 300)); }
  const today = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  const modeChips = () => `<span class="chips no-print" role="group" aria-label="보는 방식" style="margin:0 0 0 auto" hidden><button type="button" class="btn small" data-smode="list" aria-pressed="${mode === 'list'}">명단과 상세</button><button type="button" class="btn small" data-smode="table" aria-pressed="${mode === 'table'}">표로 보기 · 여러 명 고치기</button></span>`;
  // 급여 계산에서 나온 알림과 전 과정 할 일을 함께 본다
  function workOf(s, t) {
    const w = B.staffWork(s, store.data, { today: t }), more = (todo[s.id] || []).map((x) => ({ g: 'pay', v: '', text: x.text, by: '', u: x.level === 'error' ? 'over' : 'soon', tag: x.level === 'error' ? '수정 필요' : '확인 필요', tab: 'info' }));
    w.by.pay.list = more.concat(w.by.pay.list); const R = { over: 0, soon: 1, todo: 2 };
    w.all = w.all.concat(more).map((x, i) => [x, i]).sort((a, b) => R[a[0].u] - R[b[0].u] || a[1] - b[1]).map(([x]) => x);
    return w;
  }
  const tabList = (w, k) => (k === 'base' ? w.all : w.all.filter((x) => TABS.find(([t]) => t === k)[3].includes(x.g)));
  const todoLine = (list, all, max) => (list.length ? `<div class="pv-todo no-print" role="group" aria-label="할 일"><b>할 일</b>${list.slice(0, max).map((x) => `<button type="button" class="tdb ${x.u}" data-todo="${all.indexOf(x)}">${esc(x.text)}<small>${B.tagOf(x, today())}</small></button>`).join('')}${list.length > max ? `<span class="mut">외 ${list.length - max}</span>` : ''}</div>` : '');
  function doTodo(x) {
    if (!x) return;
    if (x.n) LTC.notesUI.open(x.n.who, x.n.pid, x.n.type, x.n.id, x.n.kind ? { kind: x.n.kind } : null);
    else if (x.tab === 'info') open(sel);
    else { stab = tabOf(x.tab); render(); }
  }
  const nameOfClient = (id) => (store.data.clients.find((c) => c.id === id) || {}).name || '이름 없음';
  const svcOf = (g) => (g.service === 'family' ? `가족요양 ${g.code}분` : g.service === 'care' ? `방문요양 ${g.code}분` : (SERVICES[g.service] || {}).label || g.service);
  const md = (d) => d.slice(2).replace(/-/g, '.');
  /* 그 해 교육과 최근 3년 검진을 한눈에. 칸을 누르면 그 기록이 열리거나 새로 쓴다 */
  function eduCard(s, t) {
    const N = LTC.notes, year = t.slice(0, 4), Y = [`${year}-01-01`, `${year}-12-31`], recs = LTC.notesUI.recsOf('staff').filter((r) => r.clientId === s.id), at = `data-nwho="staff" data-npid="${s.id}"`, left = s.leave && s.leave <= t;
    const latest = (type, kind, a, b) => recs.filter((r) => r.type === type && (!kind || r.kind === kind) && r.date >= a && r.date <= b).sort((x, y) => y.date.localeCompare(x.date))[0];
    const ok = (r, sub) => `<button type="button" class="nt-cell ok" data-nedit="${r.id}" ${at}><b>${r.date.slice(5).replace('-', '.')}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</button>`;
    const no = (type, kind, by, label) => `<button type="button" class="nt-cell no ${B.urgent(by, t)}" data-ekind="${esc(kind)}" data-etype="${type}">${label || '쓰기'}</button>`, na = (x) => `<span class="nt-cell na">${x || '–'}</span>`;
    const half = ['노인인권', '인지프로그램'], due = (a, b) => a <= t && !(s.join && s.join > b) && !(s.leave && s.leave < a), H = B.halves(year), skip = (type, kind, why, lab) => `<button type="button" class="nt-cell add free" data-ekind="${esc(kind)}" data-etype="${type}" title="평가에서 확인하지 않습니다. 쓰려면 누르세요">${lab ? `<b>${lab}</b><small>${N.SKIP}<br>${why}</small>` : `<b>${N.SKIP}</b><small>${why}</small>`}</button>`,
      ask = (type, kind, a, b, lab) => { if (!due(a, b)) return na(N.outStaff(s, a, b) || lab); const why = N.freeStaff(s, kind || type, a, b) || (N.LAW_EDU.includes(kind) ? N.freeStaff(s, kind, Y[0], Y[1]) : ''); /* 법정 교육은 그해 말일에 근무 중인 직원만 대상 */ return why ? skip(type, kind, why, lab) : no(type, kind, b, lab); };
    const one = (k) => { const r = latest('edu', k, Y[0], Y[1]); if (r) return ok(r, r.to); if (k === '보수교육' && !N.freeStaff(s, k, Y[0], Y[1]) && !B.bosuDue(s, year, store.data)) return na(((store.data.bosu || {})[year] || {})[s.id] ? '면제' : '대상 아님'); if (k === '신규직원 교육') return s.join && s.join.slice(0, 4) === year && !left ? no('edu', k, new Date(Date.parse(s.join) + 6 * 86400000).toISOString().slice(0, 10)) : na(); return ask('edu', k, Y[0], Y[1]); };
    const cell = (k) => (half.includes(k) ? `<div class="edu-h">${H.map((h) => { const r = latest('edu', k, h[0], h[1]); return r ? ok(r, h[2]) : k === '노인인권' && h[2] === '하반기' && !B.rightsDue(s, year) ? na('대상 아님') : ask('edu', k, h[0], h[1], h[2]); }).join('')}</div>` : one(k));
    const safe = () => { const S = N.safeEdu(recs, s.id, year), hrs = (g) => (g.min ? N.timeText(g.min) : '시간 안 적음'), box = (g, kind, lab) => `<td><div class="edu-h">${g.rec ? ok(g.rec, `합계 ${hrs(g)}`) : ''}<button type="button" class="nt-cell add" data-ekind="${kind}" data-etype="edu">${g.rec ? '더 쓰기' : lab}</button></div></td>`;
      return `<table class="nt-g edu-g"><thead><tr><th scope="col">산업안전보건 (채용 시)<small>8시간 · 한 달 이하 계약 4시간 · 일용 1시간</small></th>${['상반기', '하반기'].map((h) => `<th scope="col">산업안전보건 (정기) ${h}<small>12시간 · 사무직 6시간</small></th>`).join('')}</tr></thead><tbody><tr>${box(S.hire, '산업안전보건(채용 시)', '쓰기')}${S.half.map((g) => box(g, '산업안전보건(정기)', '쓰기')).join('')}</tr></tbody></table><p class="hint">시간은 교육 시간 칸에 ‘2시간’이나 ‘13:00~15:00’처럼 적으면 저절로 더합니다. 업종에 따라 절반으로 줄어드는 곳이 있으니 우리 센터에 맞는 시간은 안전보건공단에 확인하세요.</p>`; };
    const list = N.LAW_EDU.concat(N.EVAL_EDU), rows = [0, 1].map((i) => list.slice(i * 8, i * 8 + 8)), ys = [0, 1, 2].map((n) => String(Number(year) - n));
    return `<section class="dcard"><h3>${year}년 교육</h3><div class="scroll">${rows.map((r) => `<table class="nt-g edu-g"><thead><tr>${r.map((k) => `<th scope="col">${esc(k)}<small>${half.includes(k) ? '반기 1회' : k === '보수교육' ? '2년 1회' : k === '신규직원 교육' ? '7일 안' : '연 1회'}</small></th>`).join('')}</tr></thead><tbody><tr>${r.map((k) => `<td>${cell(k)}</td>`).join('')}</tr></tbody></table>`).join('')}${safe()}</div></section>
      <section class="dcard"><h3>건강검진</h3><table class="nt-g edu-g"><thead><tr>${ys.map((y) => `<th scope="col">${y}년</th>`).join('')}</tr></thead><tbody><tr>${ys.map((y) => { const r = latest('health', '', `${y}-01-01`, `${y}-12-31`) || (s.join && s.join.slice(0, 4) === y ? latest('health', '', `${Number(y) - 1}${s.join.slice(4)}`, s.join) : null); return `<td>${r ? ok(r, r.result) : s.join && s.join > t && s.join.slice(0, 4) === y ? no('health', '', s.join) : ask('health', '', `${y}-01-01`, `${y}-12-31`)}</td>`; }).join('')}</tr></tbody></table></section>`;
  }
  function talkCard(s, t) {
    const N = LTC.notes, year = t.slice(0, 4), recs = LTC.notesUI.recsOf('staff').filter((r) => r.clientId === s.id && r.type === 'talk'), at = `data-nwho="staff" data-npid="${s.id}"`, Q = B.quarters(year);
    return `<section class="dcard"><h3>${year}년 분기 상담</h3><table class="nt-g edu-g"><thead><tr>${Q.map((q) => `<th scope="col">${q[2]}</th>`).join('')}</tr></thead><tbody><tr>${Q.map((q) => { const r = recs.filter((x) => x.date >= q[0] && x.date <= q[1]).sort((a, b) => b.date.localeCompare(a.date))[0]; return `<td>${r ? `<button type="button" class="nt-cell ok" data-nedit="${r.id}" ${at}><b>${r.date.slice(5).replace('-', '.')}</b><small>${esc(r.method || '')}</small></button>` : B.talkDue(s, q, t) ? `<button type="button" class="nt-cell no ${B.urgent(q[1], t)}" data-nnew="talk" data-nspan="${q[0]}|${q[1]}" ${at}>쓰기</button>` : (s.job || 'caregiver') === 'caregiver' && q[0] <= t && N.freeStaff(s, 'talk', q[0], q[1]) ? `<button type="button" class="nt-cell add free" data-nnew="talk" data-nspan="${q[0]}|${q[1]}" ${at} title="평가에서 확인하지 않습니다. 쓰려면 누르세요"><b>${N.SKIP}</b><small>${N.freeStaff(s, 'talk', q[0], q[1])}</small></button>` : `<span class="nt-cell na">${(s.job || 'caregiver') === 'caregiver' ? N.outStaff(s, q[0], q[1]) || '–' : '대상 아님'}</span>`}</td>`; }).join('')}</tr></tbody></table></section>`;
  }
  function giftCard(s, t) {   // 그해에 받은 복지·포상
    if (!LTC.desk) return ''; const year = t.slice(0, 4), l = LTC.desk.giftsTo(store.data, s.id, year);
    return `<section class="dcard"><h3>${year}년 받은 복지·포상</h3>${l.length ? `<table class="flowlog" data-sort-keep><thead><tr><th scope="col">받은 날</th><th scope="col">종류</th><th scope="col">내용</th><th scope="col" class="r">금액</th></tr></thead><tbody>${l.map((r) => `<tr><th scope="row" class="nw"><a href="${link(`desk?v=gift&open=${encodeURIComponent(r.id)}`)}">${r.date.slice(5).replace('-', '.')}</a></th><td>${esc(r.kind)}</td><td class="l">${esc(r.item || '')}</td><td class="r">${r.price ? LTC.ui.won(r.price) : '–'}</td></tr>`).join('')}</tbody></table>` : `<p class="hint">받은 것이 없습니다. <a href="${link('desk?v=gift')}">복지·포상</a>에서 씁니다.</p>`}</section>`;
  }
  function planCard(s, m, t) {
    const wait = LTC.arch ? LTC.arch.need(m.ym) : '', nav = `<div class="month" role="group" aria-label="급여 월"><button type="button" data-month="-1" data-key="pc-prev" aria-label="이전 달">‹</button><b>${LTC.ui.monthLabel(m.ym)}</b><button type="button" data-month="1" data-key="pc-next" aria-label="다음 달">›</button></div>`;
    if (wait) return `<section class="dcard"><h3>방문 일정과 기록</h3><div class="vm-r">${nav}</div><p class="hint${wait === 'bad' ? ' err' : ''}" role="status">${wait === 'bad' ? '이 달 방문을 불러오지 못했습니다. 로그인했는지 확인하세요.' : '이 달 방문을 불러오는 중입니다…'}</p></section>`;
    const list = ((store.data.months[m.ym] || {}).plans || []).filter((p) => p.staffId === s.id || p.staffId2 === s.id).sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || ''))), DAY = ['일', '월', '화', '수', '목', '금', '토'];
    const st = (p) => (p.done ? ['done', '기록함'] : p.date < t ? ['over', '기록 없음'] : ['todo', '예정']);
    return `<section class="dcard"><h3>방문 일정과 기록${list.length ? ` ${list.length}회` : ''}</h3><div class="vm-r">${nav}${list.length ? LTC.ui.modeBox('staffday') : ''}${list.some((p) => st(p)[0] === 'over') ? `<span class="vm-go"><button type="button" class="btn main small" data-smonth="${s.id}">기록할 것 ${list.filter((p) => st(p)[0] === 'over').length}건 쓰기</button></span>` : ''}</div>${list.length ? `${LTC.ui.mode('staffday') === 'cal' ? LTC.ui.cal(m.ym, (d) => ({ in: list.filter((p) => p.date === d).map((p) => LTC.ui.chip({ done: 'done', over: 'soon', todo: '' }[st(p)[0]], `${esc(p.time || '미정')} ${esc(nameOfClient(p.clientId))}`, `data-vrec="${m.ym}|${p.id}"`, `${(SERVICES[p.service] || {}).label || p.service}, ${st(p)[1]}`)).join('') }), { mini: true }) : `<div class="scroll"><table class="flowlog" data-sort-keep><thead><tr><th scope="col">날짜</th><th scope="col">시각</th><th scope="col">수급자</th><th scope="col">급여</th><th scope="col">급여기록</th></tr></thead><tbody>${list.map((p) => `<tr><th scope="row" class="nw">${Number(p.date.slice(5, 7))}.${p.date.slice(8)} (${DAY[new Date(p.date + 'T00:00:00Z').getUTCDay()]})</th><td class="nw">${esc(p.time || '시간 미정')}</td><td><a href="${link('clients')}?sel=${encodeURIComponent(p.clientId)}">${esc(nameOfClient(p.clientId))}</a></td><td>${esc((SERVICES[p.service] || {}).label || p.service)}</td><td><button type="button" class="btn small${st(p)[0] === 'over' ? ' main' : ''}" data-vrec="${m.ym}|${p.id}">${{ done: '보기', over: '기록지 쓰기', todo: '예정' }[st(p)[0]]}</button></td></tr>`).join('')}</tbody></table></div>`}` : '<p class="hint">이 달에 넣은 일정이 없습니다.</p>'}
      <p class="hint">방문을 누르면 기록지를 쓰거나 고칩니다. 새 일정은 <a href="${link('schedule?v=staff')}">요양보호사별 일정</a>에서 넣습니다.</p></section>`;
  }
  app.addEventListener('click', (e) => { const b = e.target.closest('[data-smonth]'); if (b) LTC.careRecUI.month(LTC.ui.ym, '', b.dataset.smonth); });
  const oldPays = {}; // 지난달들의 계산 결과
  /* 지난 급여대장으로 정리한 근로계약 */
  function pastCard(s) {
    const l = s.pastDeals || [], dot = (d) => esc(d.replace(/-/g, '.')); if (!l.length) return '';
    return `<section class="dcard"><h3>지난 근로계약 ${l.length}건</h3><table class="flowlog" data-sort-keep><thead><tr><th scope="col">기간</th><th scope="col">근무</th><th scope="col">금액</th></tr></thead><tbody>${l.map((d) => `<tr><td class="nw">${dot(d.from)} ~ ${dot(d.to)}</td><td>${{ care: '일반요양', family: '가족요양', bath: '방문목욕', month: '월급' }[d.svc] || ''}</td><td class="r nw">${d.unit === 'month' ? '한 달' : '1시간'} <b>${LTC.ui.won(d.rate)}</b></td></tr>`).join('')}</tbody></table><p class="hint">급여대장을 바탕으로 정리한 것(서명본 아님)입니다. <a href="${link('pays?v=deal')}">지난 근로계약</a>에서 근거를 봅니다.</p></section>`;
  }
  function payCard(s, m, terms) {
    const cur = m.ym, keys = Object.keys(store.data.months || {}).filter((k) => k <= cur).sort().reverse().slice(0, 6), rows = [];
    keys.forEach((k) => { let pays; if (k === cur) pays = m.pays; else { try { pays = oldPays[k] = oldPays[k] || ((x) => (LTC.pastPay ? LTC.pastPay.put(x) : x))(LTC.computeMonth(store.data, k)).pays; } catch (e) { pays = []; } } const p = pays.find((x) => x.staff.id === s.id); if (p && (p.gross || p.workedHours)) rows.push([k, p]); });
    return `<section class="dcard"><h3>급여계약</h3>${terms.length ? `<table class="flowlog" data-sort-keep><thead><tr><th scope="col">계약</th><th scope="col">금액</th><th scope="col">기간</th></tr></thead><tbody>${terms.map((c) => `<tr><th scope="row">${LTC.contractKey(c) === 'base' ? '기본 계약' : esc(contractName(c))}</th><td><b>${payText(c)}</b>${payNote(c) ? `<br><span class="hint">${payNote(c)}</span>` : ''}</td><td class="nw">${esc(periodText(c) || '')}</td></tr>`).join('')}</tbody></table>` : '<p class="neg">급여계약이 없습니다.</p>'}
        <p class="hint">금액과 템플릿은 <a href="${link('contracts')}">급여계약</a>에서, 근로계약서는 <a href="${link('labor')}">근로계약</a>에서 고칩니다.</p></section>
      ${pastCard(s)}
      <section class="dcard"><h3>달마다 받은 급여</h3>${rows.length ? `<table class="flowlog" data-sort-keep><thead><tr><th scope="col">급여 월</th><th scope="col" class="r">근무시간</th><th scope="col" class="r">지급 합계</th><th scope="col" class="r">공제 합계</th><th scope="col" class="r">실수령액</th><th scope="col">명세서</th></tr></thead><tbody>${rows.map(([k, p]) => `<tr><th scope="row" class="nw">${LTC.ui.monthLabel(k)}</th><td class="r">${LTC.fmt(Math.round(p.workedHours * 10) / 10)}</td><td class="r">${LTC.ui.won(p.gross)}</td><td class="r">${LTC.ui.won(p.gross - p.net)}</td><td class="r"><b>${LTC.ui.won(p.net)}</b></td><td>${k === cur ? `<a href="${link('payslip')}?id=${encodeURIComponent(s.id)}">보기</a>` : '–'}</td></tr>`).join('')}</tbody></table>` : '<p class="hint">계산된 급여가 없습니다.</p>'}${(store.data.arch || {}).wage ? `<p class="hint"><a href="${link(`pays?v=old&id=${encodeURIComponent(s.id)}`)}">지난 급여대장에서 이 직원 보기</a></p>` : ''}</section>`;
  }
  function baseCards(s, m, st) {
    const info = LTC.clientFlow.staffInfo(s.id, store.data.months, m.ym), gr = (id) => { const c = store.data.clients.find((x) => x.id === id) || {}; return (LTC.GRADES.find((g) => g.id === c.grade) || {}).label || '–'; };
    return `<div class="dgrid"><section class="dcard"><h3>맡은 수급자${info ? ` (${LTC.ui.monthLabel(info.ym)})` : ''}</h3>${info ? `<table class="flowlog" data-sort-keep><thead><tr><th scope="col">수급자</th><th scope="col">등급</th><th scope="col">급여</th><th scope="col">방문</th></tr></thead><tbody>${info.items.map((g) => `<tr><th scope="row"><a href="${link('clients')}?sel=${encodeURIComponent(g.clientId)}">${esc(nameOfClient(g.clientId))}</a></th><td>${gr(g.clientId)}</td><td>${esc(svcOf(g))}</td><td>${LTC.fmt(g.count)}회</td></tr>`).join('')}</tbody></table>` : '<p class="hint">청구내역을 올리면 저절로 채워집니다.</p>'}
        ${(s.past || []).length ? `<h3>이전 근무</h3><table class="flowlog" data-sort-keep><thead><tr><th scope="col">입사일</th><th scope="col">퇴사일</th></tr></thead><tbody>${s.past.map((p) => `<tr><td>${esc(p.join)}</td><td>${esc(p.leave)}</td></tr>`).join('')}</tbody></table>` : ''}</section>
      <section class="dcard"><h3>진행 단계</h3><table class="flowlog" data-sort-keep><thead><tr><th scope="col">단계</th><th scope="col">한 날</th><th scope="col">메모</th><th scope="col"><span class="sr">기록</span></th></tr></thead>
        <tbody>${st.map((x) => `<tr><th scope="row" class="nw">${x.label}</th><td class="nw">${x.date || '<span class="hint">–</span>'}</td><td>${esc(x.memo)}</td><td class="r">${x.auto ? '' : `<button type="button" class="link no-print" data-sstage="${x.id}">${x.date ? '고치기' : '기록'}<span class="sr"> ${x.label}</span></button>`}</td></tr>`).join('')}</tbody></table></section></div>`;
  }
  // 기록 창에서 쓴 가장 최근 날짜를 진행 단계에도 보여 준다
  const STAGE_REC = { train: 'edu', consult: 'talk', health: 'health' };
  const withRecs = (s, st) => st.map((x) => { const k = STAGE_REC[x.id], l = k ? LTC.notesUI.recsOf('staff').filter((r) => r.clientId === s.id && r.type === k && (x.id !== 'train' || r.kind === '신규직원 교육')).map((r) => r.date).sort() : []; return l.length && l[l.length - 1] > (x.date || '') ? Object.assign({}, x, { date: l[l.length - 1], memo: `기록 ${l.length}건` }) : x; });

  function staffDetail(s, ym, at, m, t) {
    const w = work[s.id], st = withRecs(s, SF.states(s, t)), age = LTC.ageAt(s, ym), first = w.all[0], info = LTC.clientFlow.staffInfo(s.id, store.data.months, ym), clients = info && !s.leave ? new Set(info.items.map((g) => g.clientId)).size : 0;
    const terms = Object.values(LTC.termsAt(s, ym)).filter((c) => LTC.contractKey(c) !== 'base' || num(c.hourly) || num(c.monthly)), base = terms.find((c) => LTC.contractKey(c) === 'base') || terms[0], mon = s.join || s.longevityFrom ? LTC.serviceMonths(s, ym) : 0;
    const kv = (k, v, cls) => `<div${cls ? ` class="${cls}"` : ''}><dt>${k}</dt><dd>${v || '–'}</dd></div>`, need = '<span class="neg">넣어 주세요</span>', bank = (LTC.BANKS.find((x) => x[0] === s.bank) || [])[1] || s.bank || '';
    const body = stab === 'docs' ? LTC.docsUI.card(s, 'staff') + LTC.notesUI.card(s, 'staff', ['cert']) : stab === 'edu' ? eduCard(s, t) + LTC.notesUI.card(s, 'staff', ['edu', 'health'])
      : stab === 'work' ? planCard(s, m, t) + LTC.notesUI.card(s, 'staff', ['leave']) + LTC.notesUI.card(s, 'staff', ['log']) : stab === 'talk' ? talkCard(s, t) + giftCard(s, t) + LTC.notesUI.card(s, 'staff', ['talk']) : stab === 'pay' ? payCard(s, m, terms) : baseCards(s, m, st);
    return `<section class="pv-id" aria-label="${esc(s.name || '')} 기본정보"><div class="pv-who st">${LTC.signsUI ? LTC.signsUI.staffTop(s) : ''}<div class="nm"><h2>${esc(s.name || '이름 없는 직원')}</h2><p>${[s.sex, age !== null && s.birth && `만 ${age}세`].filter(Boolean).map(esc).join(' · ')}</p></div><dl class="dt"><div><dt>입사일</dt><dd>${esc(s.join || '-')}</dd></div><div><dt>퇴사일</dt><dd>${esc(s.leave || '-')}</dd></div></dl>${LTC.signsUI ? LTC.signsUI.staffEnd(s) : ''}</div>
        <header class="pv-bar">
        <ol class="pv-steps" aria-label="진행 상태">${STEPS.map((x) => (x === '근무 중' && w.stage === '휴직 중' ? w.stage : x)).map((x) => `<li${x === w.stage ? ' class="on" aria-current="step"' : ''}>${x}</li>`).join('')}</ol>
        ${first ? `<button type="button" class="pv-chip ${first.u} no-print" data-todo="0">${B.tagOf(first, t)} · ${esc(first.text)}</button>` : ''}
        <div class="actions no-print"><button type="button" class="btn small" data-edit="${s.id}">기본정보 고치기</button>${LTC.ui.tut()}<button type="button" class="btn small" data-proof="${s.id}">${s.leave ? '경력증명서' : '재직증명서'}</button>${s.leave ? `<button type="button" class="btn small" data-unleave="${s.id}">퇴사 취소</button><button type="button" class="btn small" data-again="${s.id}">재입사</button>` : `<button type="button" class="btn small" data-pause="${s.id}">${LTC.leave.pauseOn(s, t) ? '휴직·복직' : '휴직 처리'}</button><button type="button" class="btn small" data-out="${s.id}">퇴사 처리</button>`}</div></header>
      <dl class="pinfo pv-info">${kv('직종', esc(jobLabel(s.job)))}${kv('입사일', s.join ? `${esc(s.join)}${mon ? ` <span class="hint">(${mon >= 12 ? `${Math.floor(mon / 12)}년 ` : ''}${mon % 12}개월)</span>` : ''}` : need)}${s.leave ? kv('퇴사일', esc(s.leave)) : ((p) => kv('휴직', p ? `${esc(p.from)} ~ ${esc(p.to || '')} <span class="hint">(${esc(p.why)})</span>` : ''))(LTC.leave.pausesOf(s).filter((p) => !p.to || p.to >= t)[0])}
        ${kv('태어난 달', s.birth ? `${esc(s.birth)}${age === null ? '' : ` <span class="hint">(만 ${age}세)</span>`}` : need)}${kv('휴대폰', esc(LTC.phone(s.slipPhone || s.phone || '')))}${kv('담당 급여', esc(SERVICES[s.unit || 'care'].label))}
        ${LTC.ui.noPay() ? kv('맡은 수급자', clients ? `${clients}명` : '') + kv('주소', esc(s.address || ''), 'w2') : `${kv('급여 형태', base ? `${payText(base)}${terms.length > 1 ? ` <span class="hint">외 ${terms.length - 1}</span>` : ''}` : '<span class="neg">계약 없음</span>')}${kv('맡은 수급자', clients ? `${clients}명` : '')}${kv('계좌', s.account ? `${esc(bank)} ${esc(s.account)}` : '')}
        ${kv('4대보험', insText(s, at), 'w2')}${kv('계약 기간', base ? esc(periodText(base) || '') : '')}${kv('주소', esc(s.address || ''), 'wide')}`}${moreText(s) ? kv('그 밖의 정보', moreText(s), 'wide') : ''}${s.memo ? kv('메모', esc(s.memo), 'wide') : ''}${LTC.ui.goList('서비스', (s.job || 'caregiver') === 'caregiver' ? [['schedule?v=staff', '이달 일정'], ['board?g=c-visit', '급여제공기록'], ['schedule?v=miss', '빠진 기록']] : [['trip?v=home', '가정방문 짜기'], ['board?g=c-duty', '업무수행일지'], ['board?g=c-consult', '방문상담']], (s.job || 'caregiver') === 'caregiver' ? s.id : '')}</dl></section>
      <nav class="wtabs no-print" aria-label="업무">${TABS.filter(([k]) => k !== 'pay' || !LTC.ui.noPay()).map(([k, label, hue]) => { const l = k === 'base' ? [] : tabList(w, k); return `<button type="button" class="wtab${hue ? ` d-${hue}` : ''}" data-stab="${k}" aria-pressed="${stab === k}">${label}${l.length ? `<span class="tcnt ${l[0].u}">${l.length}</span>` : ''}</button>`; }).join('')}</nav>
      <div class="pv-body">${todoLine(tabList(w, stab), w.all, stab === 'base' ? 4 : 8)}${body}</div>`;
  }

  const SVCF = [['', '급여 전체'], ['care', '방문요양'], ['family', '가족요양'], ['bath', '방문목욕']];
  document.addEventListener('change', (e) => { if (e.target.name === 'svcf') svcF = e.target.value; else if (e.target.name === 'sfilt') filt = e.target.value; else return; render(); });

  const ord = { k: 'name', d: 1 }; // 명단 차례: 맨 윗줄을 누르면 바뀐다
  LTC.ui.onSort('pv-lh', ord);
  function staffList(everyone, ym, at, m) {
    const t = today(); work = {}; everyone.forEach((s) => { work[s.id] = workOf(s, t); });
    const FILT = [['on', '근무·준비 중', (s) => work[s.id].stage !== '퇴사'], ['todo', '할 일 있음', (s) => work[s.id].all.length > 0], ['ready', '입사 준비', (s) => work[s.id].stage === '입사 준비'], ['now', '근무 중', (s) => work[s.id].stage === '근무 중'], ['pause', '휴직 중', (s) => work[s.id].stage === '휴직 중'], ['left', '퇴사', (s) => work[s.id].stage === '퇴사'], ['all', '전체', () => true]], n = {};
    FILT.forEach(([k, , fn]) => { n[k] = everyone.filter(fn).length; }); if (filt !== 'all' && !n[filt]) filt = n.on ? 'on' : 'all';
    const svcHit = (s) => !svcF || (s.unit || 'care') === svcF || ((m && m.visits) || []).some((x) => { const v = x.v || x; return v.service === svcF && (v.staffId === s.id || (v.service === 'bath' && v.staffId2 === s.id)); });
    const list = everyone.filter(svcHit).filter(FILT.find(([k]) => k === filt)[2]).sort((a, b) => a.name.localeCompare(b.name, 'ko'));
    { const v = { name: (s) => s.name, job: (s) => jobLabel(s.job), stage: (s) => work[s.id].stage }[ord.k]; const gone = (s) => (work[s.id].stage === '퇴사' ? 1 : 0); list.sort((a, b) => gone(a) - gone(b) || ord.d * (v ? v(a).localeCompare(v(b), 'ko') : work[b.id].all.length - work[a.id].all.length)); }
    if (!list.some((s) => s.id === sel)) sel = list.length ? list[0].id : '';
    const cur = list.find((s) => s.id === sel);
    return `<div class="cl2 pv st" data-list style="${LTC.ui.listWidth([Math.min(5, LTC.ui.longest(list.map((s) => s.name), 3)) * 14 + 8, LTC.ui.longest(list.map((s) => jobLabel(s.job).split(' · ')[0]), 3) * 13 + 8, list.some((s) => work[s.id].stage.length > 4) ? 62 : 50, 48])}"><section class="cl-list" aria-label="직원 명단">
        <div class="cl-tools"><div class="pv-two">${select(FILT.map(([k, l]) => [k, `${l} (${n[k]})`]), filt, { name: 'sfilt', 'aria-label': '상태로 골라 보기' })}${select(SVCF, svcF, { name: 'svcf', 'aria-label': '급여로 골라 보기' })}</div>${finder('staff', '이름 찾기')}</div>
        ${LTC.ui.sortHead('pv-lh', [['name', '이름'], ['job', '직종'], ['stage', '상태'], ['todo', '할 일']], ord)}
        <ul>${list.map((s) => { const w = work[s.id]; return `<li data-name="${esc(s.name)}"${s.id === sel ? ' class="on"' : ''}><button type="button" class="cl-row pv-row" data-ssel="${s.id}"${s.id === sel ? ' aria-current="true"' : ''}><span class="nm">${esc(s.name)}</span><span class="gr">${esc(jobLabel(s.job).split(' · ')[0])}</span><span class="sg${w.stage === '근무 중' ? '' : ' hi'}">${w.stage}</span><span>${w.all.length ? `<span class="tcnt ${w.all[0].u}">${w.all.length}</span>` : ''}</span></button></li>`; }).join('')}</ul>
        <div class="pv-foot no-print"><b>${list.length}명</b>${LTC.ui.noPay() ? '' : `<a class="btn small" href="${link('staff')}?mode=table">여러 명 고치기</a>`}<button type="button" class="btn main small" data-edit="">직원 추가</button><span class="more">${LTC.up.btn('staff')}<button type="button" class="btn small" data-sgmany>자격증에서 사진 가져오기</button>${store.data.staff.some((s) => !s.leave && !(s.birth && s.join)) ? '<button type="button" class="btn small" id="dates3">생년월·입사일 넣기</button>' : ''}</span></div></section>
      <section class="cl-detail" aria-label="직원 상세">${cur ? staffDetail(cur, ym, at[cur.id], m, t) : empty('왼쪽 명단에서 직원을 고르세요.')}</section></div>`;
  }

  function openStage(sid, stage) {
    const s = store.data.staff.find((x) => x.id === sid), st = SF.STAGES.find((x) => x.id === stage);
    if (!s || !st) return;
    if (st.auto === 'join') { open(sid); return; }
    if (st.auto === 'leave') { openRetire([sid]); return; }
    const rec = (s.flow || {})[stage] || {}, dlg = document.getElementById('dlg');
    dlg.classList.remove('big');
    dlg.innerHTML = `<form method="dialog" class="win" novalidate><div class="body"><h2 id="dlg-title">${esc(s.name)} · ${st.label}</h2>
      <p class="hint">${st.hint}을 적습니다.</p>
      <label class="f">한 날<input type="date" name="date" value="${esc(rec.date || '')}" max="2099-12-31"></label>
      <label class="f" style="margin-top:14px">메모<textarea name="memo" rows="3">${esc(rec.memo || '')}</textarea></label></div>
      <div class="foot">${rec.date ? '<button type="button" class="btn danger" id="s-clear">기록 지우기</button>' : ''}<button type="submit" class="btn main">저장</button><button type="button" class="btn" id="s-cancel">닫기</button></div></form>`;
    const form = dlg.querySelector('form');
    form.addEventListener('click', async (e) => {
      if (e.target.id === 's-cancel') dlg.close();
      if (e.target.id === 's-clear') { const b4 = (s.flow || {})[stage] || {}; if (!(await LTC.links.ask({ title: `${b4.date || ''} 단계 날짜를 지울까요?` }))) return; const flow = Object.assign({}, s.flow); delete flow[stage]; s.flow = flow; store.save(); dlg.close(); render(); toast('기록을 지웠습니다.'); }
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const date = form.elements.namedItem('date').value;
      if (!date) { toast('한 날을 넣어 주세요.'); return; }
      s.flow = Object.assign({}, s.flow, { [stage]: { date, memo: form.elements.namedItem('memo').value.trim() } });
      store.save(); dlg.close(); render(); toast('저장했습니다.');
    });
    dlg.showModal();
  }
  app.addEventListener('click', (e) => {
    if (LTC.docsUI.click(e) || LTC.notesUI.click(e)) return;
    const b = e.target.closest('[data-ssel], [data-smode], [data-sstage], [data-stab], [data-todo], [data-etype], [data-out], [data-pause], [data-again], [data-unleave]');
    if (!b) return; const d = b.dataset;
    if (d.sstage) { openStage(sel, d.sstage); return; }
    if (d.todo) { doTodo((work[sel] || { all: [] }).all[Number(d.todo)]); return; }
    if (d.etype) { LTC.notesUI.open('staff', sel, d.etype, '', d.ekind ? { kind: d.ekind } : null); return; }
    if (d.out) { openRetire([d.out]); return; } if (d.pause) { openPause(d.pause); return; } if (d.again) { openRehire([d.again]); return; } if (d.unleave) { unleave([d.unleave]); return; }
    if (d.stab) stab = d.stab; else if (d.ssel) sel = d.ssel; else { mode = d.smode; LTC.ui.clearPicks('staff'); }
    render();
  });
  /* 퇴사 취소: 퇴사일만 지운다 */
  async function unleave(ids) {
    const people = store.data.staff.filter((s) => ids.includes(s.id) && s.leave);
    if (!people.length) { toast('퇴사를 취소할 직원을 먼저 고르세요.'); return; }
    if (!await LTC.ui.ask(`${people.length === 1 ? `${people[0].name} 님` : `${people.length}명`}의 퇴사를 취소하고 근무 중으로 바꿀까요?`)) return;
    store.data.staff = store.data.staff.map((s) => (people.some((p) => p.id === s.id) ? Object.assign({}, s, { leave: '' }) : s));
    LTC.ui.clearPicks('staff'); store.save(); render(); toast(`${people.length}명을 재직으로 되돌렸습니다.`);
  }

  start(() => {
    const ym = LTC.ui.ym;
    const at = {};
    const m = LTC.ui.month();
    m.pays.forEach((p) => { if (p.workedHours) at[p.staff.id] = p.insured; });
    // 직원 정보에서 고칠 일이 있는 직원을 위로 올리고 붉은 글씨로 알린다
    todo = {};
    m.warnings.filter((w) => w.staffId && !LTC.ui.noPay() && LTC.ui.pageOf(w) === 'staff').forEach((w) => { (todo[w.staffId] = todo[w.staffId] || []).push(w); });
    const everyone = store.data.staff.slice().sort((a, b) => (!!todo[b.id] - !!todo[a.id]) || (!!a.leave - !!b.leave) || a.name.localeCompare(b.name, 'ko'));
    // 퇴사일을 넣은 직원은 지우지 않고 퇴사 목록으로 옮겨 둔다. 지난 급여와 실적은 그대로 남는다
    const count = { now: everyone.filter((s) => !s.leave).length, left: everyone.filter((s) => s.leave).length, all: everyone.length };
    if (view === 'left' && !count.left) view = 'now';
    const list = everyone.filter((s) => view === 'all' || (view === 'left') === !!s.leave);
    const tabs = [['now', '재직'], ['left', '퇴사'], ['all', '전체']].map(([k, label]) => `<button type="button" class="btn small" data-view="${k}" data-key="view-${k}" aria-pressed="${view === k}">${label} ${count[k]}명</button>`).join('');
    { const ul0 = app.querySelector('.cl-list ul'), top0 = ul0 ? ul0.scrollTop : 0; if (ul0) setTimeout(() => { const ul1 = app.querySelector('.cl-list ul'); if (ul1) ul1.scrollTop = top0; }, 0); } /* 다시 그려도 명단은 보던 자리에 */
    app.innerHTML = `
      ${bar(mode === 'table' ? '직원 표로 고치기' : '직원 관리', '<button type="button" class="btn" data-sgmany>자격증에서 사진 가져오기</button><button type="button" class="btn" id="dates">생년월·입사일 넣기</button><button type="button" class="btn" id="many" hidden>여러 명 추가</button>' + (mode === 'list' && everyone.length ? '' : '<button type="button" class="btn main" data-edit="">직원 추가</button>'))}${notices(LTC.ui.month())}${oldInsNotice()}
      ${everyone.length && mode === 'table' ? LTC.ui.kpis([['전체 재직 직원', `${count.now}명`], ['요양보호사', `${everyone.filter((s) => !s.leave && jobLabel(s.job) === '요양보호사').length}명`, '', 'plum'], ['그 밖의 직종', `${everyone.filter((s) => !s.leave && jobLabel(s.job) !== '요양보호사').length}명`, '', 'teal'], ['이번 달 입사', `${everyone.filter((s) => String(s.join || '').slice(0, 7) === ym).length}명`]]) : ''}
      ${missing(everyone.filter((x) => !x.leave), ym)}
      ${everyone.length && mode === 'table' ? `<div class="actions" style="margin-bottom:14px">${tabs}${modeChips()}</div>` : ''}
      ${mode === 'table' && everyone.length && !list.length ? empty('재직 중인 직원이 없습니다. 퇴사한 직원은 ‘퇴사’에서 볼 수 있습니다.') : ''}
      ${mode === 'list' && everyone.length ? staffList(everyone, ym, at, m) : list.length ? `<div data-list><div class="head"><p class="lead">${view === 'left' ? `퇴사한 직원 ${list.length}명. 지난 급여와 실적은 그대로 남아 있습니다.` : `직원 ${list.length}명. 금액을 올리거나 여러 명에게 같은 조건을 줄 때는 <a href="${link('contracts')}">급여계약</a>을 쓰세요.`}</p><div class="actions">${view === 'left' ? '<button type="button" class="btn small" id="rehire">고른 것 재입사</button><button type="button" class="btn small" id="rejoin">고른 것 퇴사 취소</button>' : '<button type="button" class="btn small" id="retire">고른 것 퇴사 처리</button>'}${LTC.ui.pickEdit('staff', '명')}${LTC.ui.pickDel('staff', '명')}${list.length > 8 ? finder('staff') : ''}</div></div>
        <div class="scroll"><table>
        <thead><tr><th scope="col" class="w0">${LTC.ui.pickAll('staff', list.map((s) => s.id))}</th><th scope="col">이름</th><th scope="col">담당</th><th scope="col" style="min-width:170px">급여계약</th><th scope="col">입사일</th><th scope="col" class="r">근속</th><th scope="col">${Number(ym.slice(5))}월 4대보험</th><th scope="col"><span class="sr">고치기</span></th></tr></thead>
        <tbody>${list.map((s) => row(s, ym, at[s.id])).join('')}</tbody></table></div></div>` : everyone.length ? '' : empty('등록한 직원이 없습니다. 이름과 시급(또는 월급)만 넣어도 계산할 수 있습니다. 엑셀 명단이 있으면 ‘여러 명 추가’로 한 번에 넣으세요.')}
      <dialog id="dlg" aria-labelledby="dlg-title"></dialog>`;
    if (wantEdit) { const e = wantEdit; wantEdit = ''; sel = e; filt = 'all'; if (store.data.staff.some((x) => x.id === e)) setTimeout(() => open(e), 0); }
  });

  // 태어난 달이나 입사일이 없으면 나이와 입사일로 정하는 보험을 맞출 수 없다
  function missing(list, ym) {
    const now = list.filter((s) => (!s.leave || s.leave.slice(0, 7) >= ym) && (!s.join || s.join.slice(0, 7) <= ym));
    const b = now.filter((s) => !s.birth).length, j = now.filter((s) => !s.join).length;
    if (!b && !j) return '';
    return `<div class="notice"><p>${[b && `태어난 달이 없는 직원 ${b}명`, j && `입사일이 없는 직원 ${j}명`].filter(Boolean).join(', ')}. 넣어야 나이와 입사일에 맞춰 국민연금, 고용보험, 장기근속 장려금을 계산합니다.</p><div class="actions"><button type="button" class="btn small" id="dates2">한꺼번에 넣기</button></div></div>`;
  }

  // 태어난 달과 입사일로 정해지는 보험
  function byAge(birth, join, ym) {
    const age = birth ? LTC.ageAt({ birth }, ym) : null, out = [];
    if (age === null) out.push('태어난 달이 없어 나이를 모름');
    else out.push(age >= 60 ? `만 ${age}세: 국민연금 안 뗌` : `만 ${age}세: 국민연금 대상`);
    if (birth && join && LTC.ageAt({ birth }, join.slice(0, 7)) >= 65) out.push('만 65세 지나 입사: 실업급여 제외');
    if (join && join.slice(0, 7) === ym && join.slice(8, 10) > '01') out.push('입사한 달은 국민연금·건강보험 안 뗌');
    if (!join) out.push('입사일이 없어 근속을 모름');
    return out.join(', ');
  }

  /* 재입사: 지난 근무 기간(입사일~퇴사일)을 남겨 두고 새 입사일로 다시 재직으로 만든다 */
  function openRehire(ids) {
    const dlg = $('#dlg');
    const people = store.data.staff.filter((s) => ids.includes(s.id) && s.leave);
    if (!people.length) { toast('재입사 처리할 직원을 먼저 고르세요.'); return; }
    const pad = (n) => String(n).padStart(2, '0'), d = new Date(), today = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const names = people.map((s) => s.name).sort((a, b) => a.localeCompare(b, 'ko'));
    dlg.innerHTML = `<form method="dialog" class="win" novalidate><div class="body"><h2 id="dlg-title">${people.length === 1 ? esc(people[0].name) : `${people.length}명`} 재입사</h2>
      <p class="hint"${people.length === 1 ? ' hidden' : ''}>${esc(names.slice(0, 12).join(', '))}${names.length > 12 ? ` 외 ${names.length - 12}명` : ''}</p>
      <label class="f">재입사일<input type="date" name="join" value="${today}" required></label>
      <ul class="plain" style="margin-top:14px"><li>지난 근무 기간(입사일~퇴사일)은 ‘이전 근무’로 남고, 그때의 급여와 실적도 그대로입니다.</li><li>재입사한 달의 4대보험 신고서에 취득 신고가 나옵니다.</li><li id="re-long"></li><li>근속수당(센터)은 이전 근무 기간까지 더해 1년을 따집니다.</li><li>급여계약은 재입사일에 맞춰 급여계약에서 다시 확인하세요.</li></ul></div>
      <div class="foot"><button type="submit" class="btn main">재입사</button><button type="button" class="btn" id="cancel">닫기</button></div></form>`;
    const form = $('form', dlg);
    $('#cancel', form).addEventListener('click', () => dlg.close());
    const tell = () => { const at = form.elements.namedItem('join').value, l = people.map((s) => LTC.staffFlow.rehire(s, at)), on = l.filter((x) => x.from).length, may = l.filter((x) => x.maybe).length, head = '장기근속 장려금(공단): ';
      $('#re-long', form).textContent = head + (people.length === 1 ? (l[0].from ? `퇴사한 지 6개월 안이라 지난 근무 ${l[0].months}개월에 이어서 셉니다. 쉰 기간은 빼고 셉니다.` : '재입사일부터 다시 셉니다.') : `퇴사한 지 6개월 안인 ${on}명은 지난 근무에 이어서 세고, 나머지 ${l.length - on}명은 재입사일부터 다시 셉니다.`) + (may ? ` 방문요양은 첫 장려금을 받기 전이면 12개월까지 이어서 셀 수 있습니다${people.length > 1 ? `(${may}명)` : ''}. 해당하면 직원 정보의 ‘근속 기산일’을 고치세요.` : ''); };
    form.elements.namedItem('join').addEventListener('input', tell); tell();
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const join = form.elements.namedItem('join').value;
      if (!join) { toast('재입사일을 넣어 주세요.'); return; }
      let done = 0, skipped = 0;
      store.data.staff = store.data.staff.map((s) => {
        if (!people.some((p) => p.id === s.id)) return s;
        if (join <= s.leave) { skipped += 1; return s; }
        done += 1;
        return Object.assign({}, s, { past: (s.past || []).concat(s.join ? [{ join: s.join, leave: s.leave }] : []), join, leave: '', longevityFrom: LTC.staffFlow.rehire(s, join).from });
      });
      LTC.ui.clearPicks('staff'); store.save(); dlg.close(); render();
      toast(`${done}명을 재입사 처리했습니다.${skipped ? ` 재입사일이 퇴사일보다 빠른 ${skipped}명은 그대로 두었습니다.` : ''}`);
    });
    dlg.classList.remove('big');
    dlg.showModal();
  }

  /* 휴직과 복직: 기간을 넣으면 근무일정에 '휴직'으로 나오고, 끝나는 날이 지나면 저절로 근무 중으로 돌아온다. at: 고칠 기간의 번호 */
  function openPause(id, at) {
    const V = LTC.leave, s = store.data.staff.find((x) => x.id === id), dlg = $('#dlg'), t = today(); if (!s) return; if (s.leave && at === undefined && !V.pausesOf(s).length) { toast('퇴사한 직원입니다.'); return; }
    const all = V.pausesOf(s), now = V.pauseOn(s, t), old = at === undefined ? now : all[at] || null, back = !!old && old === now && !old.to, p = old || { from: t, to: '', why: '', memo: '' }, monthly = Object.values(LTC.termsAt(s, LTC.ui.ym)).some((c) => c.payType === 'monthly' && num(c.monthly));
    dlg.innerHTML = `<form method="dialog" class="win" novalidate><div class="body"><h2 id="dlg-title">${esc(s.name)} ${old ? '휴직 고치기' : '휴직 처리'}</h2>
      ${all.length ? `<table class="bd v2 ps-l" data-nosort><thead><tr><th scope="col">휴직 기간</th><th scope="col">까닭</th><th scope="col">메모</th></tr></thead><tbody>${all.map((x, i) => `<tr${x === old ? ' class="on"' : ''}><td><button type="button" class="link" data-pi="${i}">${md(x.from)} ~ ${x.to ? md(x.to) : '복직일 미정'}</button></td><td>${esc(x.why)}</td><td class="l">${esc(x.memo || '') || '–'}</td></tr>`).join('')}</tbody></table>${old ? '<p><button type="button" class="btn small" data-pi="new">새 휴직 넣기</button></p>' : ''}` : ''}
      <div class="grid"><label class="f"><span>휴직 시작 <b class="req">*</b></span><input type="date" name="from" value="${esc(p.from)}" max="2099-12-31"></label><label class="f">복직하는 날<input type="date" name="back" value="${p.to ? V.dayAfter(p.to, 1) : ''}" max="2099-12-31"></label>
      <label class="f"><span>까닭 <b class="req">*</b></span>${select([['', '고르기']].concat(V.PAUSE_WHY.map((w) => [w, w])), p.why, { name: 'why' })}</label></div><label class="f">메모<textarea name="memo" rows="2">${esc(p.memo || '')}</textarea></label>
      <p class="hint" id="ps-say" role="status"></p>
      <ul class="plain"><li>복직하는 날은 정해지면 넣습니다. 그날이 되면 저절로 근무 중으로 바뀝니다.</li><li>휴직하는 동안 근무일정에 ‘휴직’으로 나오고, 새 방문을 넣을 수 없습니다. 분기 내내 쉬면 직원상담 대상에서 빠집니다.</li>${monthly ? '<li><b>월급은 저절로 줄지 않습니다.</b> 휴직하는 달의 금액을 <a href="' + link('contracts') + '">급여계약</a>에서 고쳐 주세요.</li>' : '<li>급여는 서비스 실적과 급여계약대로 계산합니다.</li>'}<li>국민연금 납부예외, 건강보험 납입고지 유예, 고용·산재보험 휴직 신고는 공단에 따로 합니다.</li></ul>
      <div class="nt-flow"><div><b>앞에서 온 자료</b><a href="${link('forms')}">휴직·복직 신청서</a></div><div><b>이어지는 곳</b><a href="${link('attend?v=plan')}">근무일정</a><a href="${link('schedule')}">일정 짜기</a></div></div></div>
      <div class="foot">${old ? '<button type="button" class="btn danger" id="ps-del">지우기</button>' : ''}<button type="submit" class="btn main">저장</button><button type="button" class="btn" id="cancel">닫기</button></div></form>`;
    const form = $('form', dlg), el = (n) => form.elements.namedItem(n), val = () => ({ from: el('from').value, to: el('back').value ? V.dayAfter(el('back').value, -1) : '', why: el('why').value, memo: el('memo').value.trim() });
    const say = () => { const x = val(), n = V.pauseBad(s, x, old) ? 0 : V.pauseVisits(store.data, s, x).length; $('#ps-say', form).innerHTML = n ? `<span class="neg">이 기간에 잡힌 방문이 ${n}건 있습니다. 저장한 뒤 <a href="${link('schedule')}">일정 짜기</a>에서 대신 갈 직원으로 바꿔 주세요.</span>` : ''; };
    form.addEventListener('change', say); say(); if (back) el('back').focus();
    form.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-pi]'); if (b) { dlg.close(); openPause(id, b.dataset.pi === 'new' ? -1 : Number(b.dataset.pi)); return; }
      if (e.target.id === 'cancel') dlg.close();
      if (e.target.id === 'ps-del') { if (!(await LTC.links.ask({ title: `${old.from} ~ ${old.to || '복직일 미정'} 휴직 기록을 지울까요?`, note: '지우면 그 기간은 근무한 것으로 나옵니다.' }))) return; save(all.filter((x) => x !== old), '지웠습니다.'); }
    });
    const save = (list, text) => { store.data.staff = store.data.staff.map((x) => (x.id === id ? Object.assign({}, x, { pauses: list }) : x)); store.save(); dlg.close(); render(); toast(text); };
    form.addEventListener('submit', (e) => { e.preventDefault(); const x = val(), bad = V.pauseBad(s, x, old) || (!x.why ? '까닭을 골라 주세요.' : ''); if (bad) { toast(bad); return; }
      save(all.filter((y) => y !== old).concat(x).sort((a, b) => a.from.localeCompare(b.from)), '저장했습니다.'); });
    dlg.classList.remove('big'); dlg.showModal();
  }

  /* 퇴사 처리: 퇴사일만 넣는다. 직원 정보, 지난 급여, 방문 실적은 지우지 않는다 */
  function openRetire(ids) {
    const dlg = $('#dlg'), ym = LTC.ui.ym;
    const people = store.data.staff.filter((s) => ids.includes(s.id) && !s.leave);
    if (!people.length) { toast('퇴사 처리할 직원을 먼저 고르세요.'); return; }
    const pad = (n) => String(n).padStart(2, '0'), d = new Date();
    const today = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    // 지난달을 보고 있으면 그달 마지막 날, 아니면 오늘
    const first = ym < today.slice(0, 7) ? `${ym}-${pad(new Date(Number(ym.slice(0, 4)), Number(ym.slice(5)), 0).getDate())}` : today;
    const names = people.map((s) => s.name).sort((a, b) => a.localeCompare(b, 'ko'));
    dlg.innerHTML = `<form method="dialog" class="win" novalidate><div class="body"><h2 id="dlg-title">${people.length === 1 ? esc(people[0].name) : `${people.length}명`} 퇴사 처리</h2>
      <p class="hint"${people.length === 1 ? ' hidden' : ''}>${esc(names.slice(0, 12).join(', '))}${names.length > 12 ? ` 외 ${names.length - 12}명` : ''}</p>
      <label class="f">퇴사일 (마지막으로 일한 날)<input type="date" name="leave" value="${first}" required></label>
      <ul class="plain" style="margin-top:14px"><li>직원 정보, 지난 급여, 방문 실적은 지우지 않습니다.</li><li>퇴사한 달은 퇴사일까지 계산하고, 그다음 달부터는 급여 계산에서 빠집니다.</li><li>퇴사한 달의 4대보험 신고서에 상실 신고가 나옵니다.</li><li>‘퇴사’ 목록에서 언제든 다시 볼 수 있고, 퇴사 취소도 할 수 있습니다.</li></ul></div>
      <div class="foot"><button type="submit" class="btn main">퇴사 처리</button><button type="button" class="btn" id="cancel">닫기</button></div></form>`;
    const form = $('form', dlg);
    $('#cancel', form).addEventListener('click', () => dlg.close());
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const leave = form.elements.namedItem('leave').value;
      if (!leave) { toast('퇴사일을 넣어 주세요.'); return; }
      let done = 0, skipped = 0;
      store.data.staff = store.data.staff.map((s) => {
        if (!people.some((p) => p.id === s.id)) return s;
        if (s.join && leave < s.join) { skipped += 1; return s; }
        done += 1;
        return Object.assign({}, s, { leave });
      });
      LTC.ui.clearPicks('staff'); store.save(); dlg.close(); render();
      toast(`${done}명을 퇴사 처리했습니다.${skipped ? ` 퇴사일이 입사일보다 빠른 ${skipped}명은 그대로 두었습니다.` : ''}`);
    });
    dlg.classList.remove('big');
    dlg.showModal();
  }

  /* 고른 직원을 한꺼번에 고친다. 바꿀 항목만 체크하고 나머지는 그대로 둔다 */
  function openBulk() {
    const ids = LTC.ui.picked('staff'), ym = LTC.ui.ym, dlg = $('#dlg');
    const people = store.data.staff.filter((s) => ids.includes(s.id));
    if (!people.length) return;
    const names = people.map((s) => s.name).sort((a, b) => a.localeCompare(b, 'ko'));
    const row = (key, label, control, hint) => `<tr><td class="w0"><input type="checkbox" data-use="${key}" aria-label="${label} 바꾸기"></td><th scope="row">${label}${hint ? `<span class="sub">${hint}</span>` : ''}</th><td>${control}</td></tr>`;
    const pick = (name, options) => select(options, options[0][0], { name, 'data-for-use': name });
    dlg.innerHTML = `<form method="dialog" novalidate><div class="body"><h2 id="dlg-title">고른 ${people.length}명 고치기</h2>
      <p class="hint">${esc(names.slice(0, 12).join(', '))}${names.length > 12 ? ` 외 ${names.length - 12}명` : ''}</p>
      <p>바꿀 항목만 체크하세요. 체크하지 않은 항목은 직원마다 지금 값 그대로 둡니다.</p>
      <div class="scroll"><table class="bulk"><thead><tr><th scope="col" class="w0"><span class="sr">바꾸기</span></th><th scope="col">항목</th><th scope="col">바꿀 값</th></tr></thead><tbody>
        ${row('weekly', '주 소정근로시간', `<input type="text" inputmode="decimal" name="weekly" data-for-use="weekly" placeholder="예: 15" style="max-width:140px">`, '근로계약에 정한 주당 시간. 주휴수당과 신고서의 1주 소정근로시간에 씁니다. 4대보험 60시간은 실제 근무시간으로 봅니다.')}
        ${row('ei', '고용보험 실업급여', pick('ei', [['off', '제외 (만 65세 지나 입사)'], ['on', '적용']]))}
        ${row('np', '국민연금', pick('np', [['auto', '자동 판단 (60시간, 만 60세)'], ['keep', '60시간 미만, 만 60세 이상도 적용'], ['off', '제외']]))}
        ${row('hi', '건강보험, 장기요양보험', pick('hi', [['auto', '자동 판단 (60시간)'], ['keep', '60시간 미만도 적용'], ['off', '제외']]))}
        ${row('wc', '산재보험', pick('wc', [['on', '적용'], ['off', '제외']]))}
        ${row('severance', '퇴직금 적립', pick('severance', [['on', '적립'], ['off', '적립 안 함']]))}
        ${row('longevity', '장기근속 장려금 자동 계산', pick('longevity', [['auto', '자동 계산'], ['none', '넣지 않음']]))}
        ${row('job', '직종', pick('job', JOBS.map((j) => [j.id, j.label])))}
        ${row('unit', '담당 급여 유형', pick('unit', Object.entries(SERVICES).filter(([k]) => k !== 'family').map(([k, v]) => [k, v.label])))}
        ${row('join', '입사일', '<input type="date" name="join" data-for-use="join" style="max-width:200px">')}
        ${row('leave', '퇴사일', '<input type="date" name="leave" data-for-use="leave" style="max-width:200px">', '비우고 체크하면 퇴사일을 지웁니다.')}
      </tbody></table></div>
      <p class="hint">마감하지 않은 달의 급여는 바뀐 값으로 다시 계산합니다.</p></div>
      <div class="foot"><button type="submit" class="btn main" id="save" disabled>저장</button><button type="button" class="btn" id="cancel">닫기</button></div></form>`;
    const form = $('form', dlg), el = (name) => form.elements.namedItem(name);
    const uses = () => Array.from(form.querySelectorAll('[data-use]')).filter((b) => b.checked).map((b) => b.dataset.use);
    const sync = () => { const n = uses().length; $('#save', form).disabled = !n; $('#save', form).textContent = n ? `${people.length}명의 ${n}개 항목 저장` : '저장'; };
    // 값을 건드리면 그 항목을 바꾸는 것으로 본다
    form.addEventListener('input', (e) => { const k = e.target.dataset.forUse; if (k) form.querySelector(`[data-use="${k}"]`).checked = true; sync(); });
    form.addEventListener('change', sync);
    $('#cancel', form).addEventListener('click', () => dlg.close());
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const use = uses(), has = (k) => use.includes(k);
      if (has('join') && !el('join').value) { el('join').focus(); toast('입사일을 넣어 주세요.'); return; }
      const weekly = Math.max(0, num(el('weekly').value));
      if (has('weekly') && weekly > 52) { el('weekly').focus(); toast('주 소정근로시간은 52시간까지 넣을 수 있습니다.'); return; }
      let skipped = 0;
      store.data.staff = store.data.staff.map((s) => {
        if (!ids.includes(s.id)) return s;
        let next = Object.assign({}, s);
        const join = has('join') ? el('join').value : s.join, leave = has('leave') ? el('leave').value : s.leave;
        if (join && leave && leave < join) skipped += 1; // 퇴사일이 입사일보다 빨라지는 직원은 날짜를 그대로 둔다
        else { next.join = join || ''; next.leave = leave || ''; }
        ['job', 'unit'].forEach((k) => { if (has(k)) next[k] = el(k).value; });
        if (has('severance')) next.severance = el('severance').value === 'on';
        if (has('longevity')) next.longevity = el('longevity').value;
        if (['ei', 'np', 'hi', 'wc'].some(has)) {
          const ins = Object.assign({}, LTC.insuranceOf(s), { set: true });
          if (has('ei')) { const stab = LTC.eiParts(ins.ei).stab; ins.ei = el('ei').value === 'on' ? (stab ? 'full' : 'benefit') : (stab ? 'stab' : 'none'); }
          if (has('np')) { ins.np = el('np').value !== 'off'; if (el('np').value === 'keep') ins.npKeep = true; else delete ins.npKeep; }
          if (has('hi')) { ins.hi = el('hi').value !== 'off'; if (el('hi').value === 'keep') ins.hiKeep = true; else delete ins.hiKeep; }
          if (has('wc')) ins.wc = el('wc').value === 'on';
          next.ins = ins;
        }
        if (has('weekly')) {
          // 주 소정근로시간은 이달에 쓰는 기본 계약에 넣는다. 기본 계약이 없으면 금액 없이 만든다
          const base = LTC.termsAt(s, ym).base || { target: 'base', code: '', name: '', payType: 'hourly', hourly: 0, juhyuIncluded: true, annualIncluded: true, from: '' };
          next = LTC.withContract(next, Object.assign({}, base, { id: base.id || store.id(), weekly }));
        }
        return next;
      });
      LTC.ui.clearPicks('staff'); store.save(); dlg.close(); render();
      toast(`${people.length}명을 고쳤습니다.${skipped ? ` 퇴사일이 입사일보다 빨라지는 ${skipped}명은 날짜를 그대로 두었습니다.` : ''}`);
    });
    dlg.classList.remove('big');
    dlg.showModal();
  }

  /* 태어난 달과 입사일을 여러 명 한꺼번에 넣는다 */
  function openDates() {
    const ym = LTC.ui.ym, dlg = $('#dlg');
    const list = store.data.staff.filter((s) => !s.leave || s.leave.slice(0, 7) >= ym).sort((a, b) => (!!a.birth + !!a.join) - (!!b.birth + !!b.join) || a.name.localeCompare(b.name, 'ko'));
    dlg.innerHTML = `<form method="dialog" novalidate><div class="body" data-list><h2 id="dlg-title">생년월·입사일 넣기</h2>
      <p class="hint">태어난 달과 입사일에 따라 국민연금(만 60세), 고용보험(만 65세 이후 입사), 입사한 달의 보험료, 장기근속 장려금이 정해집니다. 엑셀 명단이 있으면 ‘여러 명 추가’에서 이름, 생년월일, 입사일 열을 붙여 넣고 올려도 됩니다. 이미 등록된 직원은 새 자료로 덮어씁니다. 주민등록번호는 저장하지 않고 태어난 달만 씁니다.</p>
      <div class="head"><label class="k"><input type="checkbox" id="blank-only"><span>빈 직원만 보기</span></label>${finder('dates')}</div>
      <div class="scroll tall" tabindex="0"><table><thead><tr><th scope="col">이름</th><th scope="col">태어난 달</th><th scope="col">입사일</th><th scope="col">${Number(ym.slice(5))}월 기준</th></tr></thead>
      <tbody>${list.map((s) => `<tr data-name="${esc(s.name)}" data-row="${s.id}"><th scope="row" class="nw">${esc(s.name)}<span class="sub">${jobLabel(s.job)}</span></th>
        <td class="w4"><input type="month" data-b aria-label="${esc(s.name)} 태어난 달" value="${esc(s.birth || '')}" max="${Number(ym.slice(0, 4)) - 14}-12"></td>
        <td class="w4"><input type="date" data-j aria-label="${esc(s.name)} 입사일" value="${esc(s.join || '')}"></td>
        <td class="hint" data-info>${byAge(s.birth, s.join, ym)}</td></tr>`).join('')}</tbody></table></div></div>
      <div class="foot"><button type="submit" class="btn main">저장</button><button type="button" class="btn" id="cancel">닫기</button></div></form>`;
    const form = $('form', dlg);
    $('.find', form).value = '';
    const rows = Array.from(form.querySelectorAll('[data-row]'));
    const val = (tr) => ({ birth: tr.querySelector('[data-b]').value, join: tr.querySelector('[data-j]').value });
    form.addEventListener('input', (e) => {
      const tr = e.target.closest('[data-row]');
      if (tr) { const v = val(tr); tr.querySelector('[data-info]').textContent = byAge(v.birth, v.join, ym); }
    });
    form.addEventListener('change', (e) => {
      if (e.target.id !== 'blank-only') return;
      rows.forEach((tr) => { const v = val(tr); tr.classList.toggle('gone', e.target.checked && !!v.birth && !!v.join); });
    });
    $('#cancel', form).addEventListener('click', () => dlg.close());
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const next = {};
      rows.forEach((tr) => { next[tr.dataset.row] = val(tr); });
      let n = 0, ei = 0;
      store.data.staff = store.data.staff.map((s) => {
        const v = next[s.id];
        if (!v || ((s.birth || '') === v.birth && (s.join || '') === v.join)) return s;
        if (v.join && s.leave && s.leave < v.join) return s; // 퇴사일보다 늦은 입사일은 넣지 않는다
        n += 1;
        const out = Object.assign({}, s, v);
        if (v.birth !== s.birth) out.birthDay = "";
        // 만 65세가 지나 입사한 직원은 실업급여 보험료 대상이 아니다
        const ins = LTC.insuranceOf(s), parts = LTC.eiParts(ins.ei);
        if (v.birth && v.join && parts.benefit && LTC.ageAt({ birth: v.birth }, v.join.slice(0, 7)) >= 65) {
          out.ins = Object.assign({}, ins, { ei: parts.stab ? 'stab' : 'none', set: true });
          ei += 1;
        }
        return out;
      });
      store.save(); dlg.close(); render();
      toast(n ? `${n}명을 고쳤습니다.${ei ? ` 만 65세가 지나 입사한 ${ei}명은 실업급여를 제외했습니다.` : ''}` : '바뀐 내용이 없습니다.');
    });
    dlg.classList.add('big');
    dlg.showModal();
  }

  function row(s, ym, at) {
    const now = Object.values(LTC.termsAt(s, ym)).filter((c) => LTC.contractKey(c) !== 'base' || num(c.hourly) || num(c.monthly));
    return `<tr data-name="${esc(s.name)}"><td class="w0">${LTC.ui.pickBox('staff', s.id, s.name)}</td><th scope="row" class="nw"><button type="button" class="link name" data-detail="${s.id}">${esc(s.name)}</button><span class="sub">${jobLabel(s.job)}${LTC.ageAt(s, ym) === null ? '' : `, 만 ${LTC.ageAt(s, ym)}세`}</span></th><td class="nw">${SERVICES[s.unit || 'care'].label}</td>
      <td>${now.map((c) => `<span class="line">${LTC.contractKey(c) === 'base' ? '' : esc(contractName(c)) + ' '}<strong>${payText(c)}</strong> <span class="hint">${payNote(c)}</span></span>`).join('') || '<span class="neg">계약 없음</span>'}</td>
      <td class="nw">${esc(s.join || '–')}${s.leave ? `<span class="sub">${esc(s.leave)} 퇴사</span>` : ''}</td>
      <td class="r">${s.join || s.longevityFrom ? LTC.serviceMonths(s, ym) + '개월' : '–'}</td><td>${insText(s, at)}${(todo[s.id] || []).map((w) => `<span class="sub neg"><strong>${w.level === 'error' ? '수정 필요' : '확인 필요'}</strong> ${esc(w.text)}</span>`).join('')}</td>
      <td class="r"><button type="button" class="link" data-edit="${s.id}">고치기<span class="sr"> ${esc(s.name)}</span></button></td></tr>`;
  }

  const fixedRow = (f) => `<div class="row" data-fixed><input type="text" data-n placeholder="예: 직책수당" aria-label="고정 수당 이름" value="${esc(f.name || '')}">${select([['tax','과세'],['free','비과세']], (f.nontax ?? !!LTC.allowanceKind(f.name)) ? 'free':'tax', {'data-tax':true,'aria-label':'과세 구분'})}${number(f.amount, { 'data-a': true, 'aria-label': '고정 수당 금액' })}<button type="button" class="link del" data-rowdel>지우기</button></div>`;

  function open(id) {
    const person = store.data.staff.find((x) => x.id === id) || { job: 'caregiver', unit: 'care', family: 1, taxPct: 100, longevity: 'auto', contracts: [] };
    // 이달에 쓰는 기본 계약을 함께 보여 준다
    const found = LTC.termsAt(person, LTC.ui.ym).base, ended = found && LTC.isEnded(found, LTC.ui.ym);
    const base = found && !ended ? found : Object.assign({ target: 'base', code: '', name: '', payType: 'hourly', juhyuIncluded: true, annualIncluded: true }, found, { id: '' }, LTC.fiscalYear(LTC.ui.ym));
    const own = Object.values(LTC.termsAt(person, LTC.ui.ym)).filter((c) => LTC.contractKey(c) !== 'base');
    const s = Object.assign({}, person);
    LTC.TERMS.forEach((k) => { s[k] = base[k]; });
    const dlg = $('#dlg');
    const field = (name, label, type) => `<label class="f">${label}<input type="${type || 'text'}" name="${name}" value="${esc(s[name] || '')}"></label>`;
    const n = (name, label, hint) => `<label class="f">${label}${number(s[name], { name })}${hint ? `<span class="hint">${hint}</span>` : ''}</label>`;
    const chk = (name, on, label, hint) => `<label class="k"><input type="checkbox" name="${name}"${on ? ' checked' : ''}><span>${label}${hint ? `<span class="hint">${hint}</span>` : ''}</span></label>`;
    dlg.innerHTML = `<form method="dialog" class="win" id="sinfo" novalidate>
      <div class="body"><h2 id="dlg-title">${id ? esc(s.name) + ' 기본정보' : '직원 추가'}</h2>
        <h3>직원</h3>
        <div class="grid g3">
          ${field('name', '이름')}
          <label class="f">직종${select(JOBS.map((j) => [j.id, j.label]), s.job, { name: 'job' })}</label>
          <label class="f">급여 유형${select(Object.entries(SERVICES).filter(([k]) => k !== 'family').map(([k, v]) => [k, v.label]), s.unit, { name: 'unit' })}</label>
          ${field('join', '입사일', 'date')}
          ${field('leave', '퇴사일', 'date')}
          <label class="f">성별${select([['', '고르기'], ['여', '여'], ['남', '남']], s.sex || '', { name: 'sex' })}</label>
          <label class="f" title="국민연금·고용보험 나이 확인과 명세서 열람에 씁니다">태어난 달<input type="month" name="birth" value="${esc(s.birth || '')}"></label>
          <label class="f">생일(일)<input type="number" min="1" max="31" name="birthDay" value="${esc(s.birthDay || '')}"></label>
          <label class="f" title="급여명세서를 받는 번호">휴대전화<input name="slipPhone" type="tel" placeholder="010-0000-0000" value="${esc(LTC.phone(s.slipPhone))}"></label>
          ${field('tel2', '다른 전화', 'tel')}${field('mail', '이메일')}
          <label class="f full">주소<input type="text" name="address" autocomplete="off" value="${esc(s.address || '')}"></label>
        </div>
        <h3>자격증</h3>
        <div class="grid g3">${field('lic', '자격증')}${field('licNo', '자격증 번호')}${field('licDate', '발급일', 'date')}</div>
        <h3>4대보험 취득·상실</h3>
        <div class="grid">${[['np', '국민연금'], ['hi', '건강보험'], ['ei', '고용보험'], ['wc', '산재보험']].map(([k, l]) => [0, 1].map((i) => `<label class="f">${l} ${i ? '상실' : '취득'}<input type="date" name="at-${k}${i}" value="${esc(((s.insAt || {})[k] || [])[i] || '')}" max="2099-12-31"></label>`).join('')).join('')}</div>
        <h3>급여 받는 계좌</h3>
        <div class="grid"><label class="f">은행<select name="bank"><option value="">고르기</option>${['은행', '증권', '그 밖'].map((k) => `<optgroup label="${k}">${LTC.BANKS.filter((b) => b[2] === k).map((b) => `<option value="${b[0]}"${b[0] === s.bank ? ' selected' : ''}>${esc(b[1])} (${b[0]})</option>`).join('')}</optgroup>`).join('')}</select></label>
          <label class="f">계좌번호<input type="text" inputmode="numeric" autocomplete="off" name="account" value="${esc(s.account || '')}" placeholder="숫자만"></label></div>
        <h3>메모</h3>
        <div class="grid"><label class="f full">메모<textarea name="memo" rows="2">${esc(s.memo || '')}</textarea></label></div>
        <h3>급여 조건${id ? ' (기본 계약)' : ''}</h3>
        ${id ? `<p class="hint">${own.length ? `${own.map((c) => `${esc(contractName(c))} ${payText(c)}`).join(', ')} 계약이 따로 있습니다. 여기 금액은 그 밖의 근무에 씁니다. ` : ''}${ended ? `${periodText(found)} 계약이 끝났습니다. 저장하면 아래 기간으로 새 계약이 됩니다.` : `여기서 고치면 이 계약을 쓴 지난달 급여도 바뀝니다(마감한 달 제외). 몇 월부터 바꾸려면 <a href="${link('contracts')}">급여계약</a>에서 새 시작 달로 추가하세요.`}</p>` : ''}
        <div class="grid" style="margin-bottom:16px">${LTC.form.periodFields(base)}</div>
        <div id="terms"></div>
        <div class="grid" data-for="hourly">${n('bathPay', '방문목욕 1회 수당(원)', '비우면 1시간 시급으로 계산')}${n('nursePay', '방문간호 1회 수당(원)', '비우면 시간당 시급으로 계산')}</div>
        <h3>매월 고정 수당</h3>
        <div class="mini" id="fixed">${(s.fixed || []).map(fixedRow).join('')}</div>
        <button type="button" class="link" id="add-fixed">고정 수당 추가</button>
        <h3>공제 항목</h3>
        ${LTC.form.insuranceFields(s)}
        <h3>세금과 신고 금액</h3>
        <div class="grid">
          ${n('family', '공제대상가족 수', '본인 포함')}
          ${n('children', '그중 8~20세 자녀 수')}
          <label class="f">소득세 원천징수 비율${select([['80', '80%'], ['100', '100%'], ['120', '120%']], s.taxPct || 100, { name: 'taxPct' })}</label>
          ${n('npBase', '국민연금 신고 소득월액', '비우면 이달 과세 급여')}
          ${n('hiBase', '건강보험 신고 보수월액', '비우면 이달 과세 급여')}
        </div>
        <h3>퇴직 적립과 장기근속</h3>
        ${chk('severance', s.severance !== false, '퇴직금 적립(월 급여의 12분의 1)', '주 15시간 이상 근무한 달에만 적립합니다.')}
        ${chk('longevity', s.longevity !== 'none', '장기근속 장려금 자동 계산', '방문형 월 60시간, 시설형 월 120시간 이상 근무한 달에 근속 개월 수로 정합니다.')}
        <div class="grid" style="margin-top:8px"><label class="f">근속 기산일<input type="date" name="longevityFrom" value="${esc(s.longevityFrom || '')}"><span class="hint">휴직 등으로 입사일과 다를 때만</span></label></div>
      </div>
      <div class="foot">${id ? '<button type="button" class="btn danger" id="remove">직원 삭제</button>' : ''}<button type="submit" class="btn main">저장</button><button type="button" class="btn" id="cancel">닫기</button></div>
    </form>`;

    const form = $('form', dlg), noPay = LTC.ui.noPay();
    // 급여를 볼 수 없는 계정에는 계좌와 급여 조건 칸을 보이지 않는다. 저장할 때도 그 칸은 건드리지 않는다
    if (noPay) { const hs = Array.from(form.querySelectorAll('.body > h3')), from = hs.find((h) => h.textContent.startsWith('급여 조건'));  const cut = document.createElement('div'), bank = hs.find((h) => h.textContent.startsWith('급여 받는 계좌')); cut.hidden = true; cut.append(bank.nextElementSibling, bank); let x = from, y; while (x) { y = x.nextElementSibling; cut.append(x); x = y; } form.append(cut); }
    /* 묶음이 많은 창은 왼쪽에 묶음 이름 목록을 두고 한 묶음씩 보여 준다 */
    setTimeout(() => { const body = $('.body', dlg); if (!body || body.classList.contains('secnav')) return; const secs = Array.from(body.querySelectorAll(':scope > section.dcard')), cut = secs.findIndex((x) => /^급여 조건/.test((x.querySelector(':scope > h3') || {}).textContent || '')), tabs = cut > 0 ? [secs.slice(0, cut)].concat(secs.slice(cut).map((x) => [x])) : [];   // 기본정보는 한 화면에 다 보이고, 급여 조건부터는 묶음마다
      if (tabs.length) { const nav = document.createElement('div'); nav.className = 'fk-nav sec-nav no-print'; nav.setAttribute('role', 'group'); nav.setAttribute('aria-label', '묶음');
        nav.innerHTML = tabs.map((l, i) => `<button type="button" class="btn small" data-sec="${i}">${i ? esc(((l[0].querySelector(':scope > h3') || {}).textContent || '').replace(/\s*\(.*$/, '')) : '기본정보'}</button>`).join('') + '<button type="button" class="btn small" data-sec="all">전체 보기</button>';
        body.classList.add('secnav'); secs[0].before(nav);
        const show = (i) => { tabs.forEach((l, j) => l.forEach((x) => { x.hidden = i !== 'all' && j !== Number(i); })); nav.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.sec === String(i)))); };
        show(0); nav.addEventListener('click', (e) => { const x = e.target.closest('[data-sec]'); if (x) show(x.dataset.sec); }); } }, 0);
    const el = (name) => form.elements.namedItem(name);
    const current = { c: Object.assign({}, base) };
    LTC.form.wire(form, current, { baseOnly: true });
    const sync = () => dlg.querySelectorAll('[data-for]').forEach((x) => { x.hidden = x.dataset.for !== el('payType').value; });
    sync();
    form.addEventListener('change', sync);
    form.addEventListener('click', (e) => {
      if (e.target.id === 'cancel') dlg.close();
      if (e.target.id === 'add-fixed') $('#fixed').insertAdjacentHTML('beforeend', fixedRow({}));
      if (e.target.matches('[data-rowdel]')) e.target.closest('.row').remove();
      if (e.target.id === 'remove') remove(s, dlg);
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = el('name').value.trim();
      if (!name) { el('name').focus(); toast('이름을 넣어 주세요.'); return; }
      if (el('leave').value && el('join').value && el('leave').value < el('join').value) { el('leave').focus(); toast('퇴사일이 입사일보다 빠릅니다.'); return; }
      const account = el('account').value.replace(/[\s-]/g, '');
      if (account && !/^\d{6,20}$/.test(account)) { el('account').focus(); toast('계좌번호는 숫자만 넣어 주세요.'); return; }
      const period = noPay ? {} : LTC.form.readPeriod(form);
      if (!period) return;
      let next = Object.assign({}, person, { id: person.id || store.id(), name });
      ['job', 'unit', 'join', 'leave', 'birth', 'longevityFrom'].forEach((k) => { next[k] = el(k).value; });
      ['children', 'npBase', 'hiBase'].forEach((k) => { next[k] = Math.max(0, num(el(k).value)); });
      next.family = Math.max(1, num(el('family').value));
      next.taxPct = num(el('taxPct').value);
      next.birthDay = el('birthDay').value;
      if(next.birthDay) {
        const iso = next.birth+'-'+next.birthDay.padStart(2,'0');
        if (!Number.isFinite(Date.parse(iso)) || new Date(iso).toISOString().slice(0,10)!==iso) return toast('태어난 달과 생일을 확인하세요.');
      }
      next.address = el('address').value.trim();
      ['sex', 'tel2', 'mail', 'lic', 'licNo', 'licDate', 'memo'].forEach((k) => { const x = k === 'tel2' ? LTC.phone(el(k).value.trim()) : el(k).value.trim(); if (x || next[k]) next[k] = x; });
      { const at = {}; ['np', 'hi', 'ei', 'wc'].forEach((k) => { const a = [el(`at-${k}0`).value, el(`at-${k}1`).value]; if (a[0] || a[1]) at[k] = a; }); if (Object.keys(at).length || next.insAt) next.insAt = at; }
      next.slipPhone = el('slipPhone').value.replace(/[\s-]/g,'');
      if(next.slipPhone && !/^010\d{8}$/.test(next.slipPhone)) return toast('휴대전화 번호 11자리를 확인하세요.');
      next.bank = el('bank').value; next.account = account;
      next.ins = LTC.form.readInsurance(form);
      next.severance = el('severance').checked;
      next.longevity = el('longevity').checked ? 'auto' : 'none';
      const terms = Object.assign(LTC.form.read(form, current.c), period, { id: base.id || store.id() });
      ['bathPay', 'nursePay'].forEach((k) => { terms[k] = Math.max(0, num(el(k).value)); });
      terms.fixed = Array.from(form.querySelectorAll('[data-fixed]'))
        .map((x) => ({ nontax: x.querySelector('[data-tax]').value === 'free', name: x.querySelector('[data-n]').value.trim(), amount: num(x.querySelector('[data-a]').value) }))
        .filter((f) => f.amount);
      if (noPay) { const mine = LTC.roles.view({ staff: [next] }, LTC.ui.me().perm).staff[0]; next = Object.assign({}, person.id ? person : { contracts: [] }, mine); } else next = LTC.withContract(next, terms);
      const at = store.data.staff.findIndex((x) => x.id === next.id), moved = at >= 0 && LTC.clientFlow ? LTC.clientFlow.telMove(store.data, next, store.data.staff[at].slipPhone) : 0;
      if (at >= 0) store.data.staff[at] = next; else { store.data.staff.push(next); filt = 'all'; } sel = next.id;
      store.save(); dlg.close(); render(); toast(moved ? `저장했습니다. 보호자 연락처 ${moved}곳도 같은 번호로 바꿨습니다.` : '저장했습니다.');
    });
    dlg.classList.remove('big');
    dlg.showModal();
  }

  async function remove(s, dlg) {
    const got = await LTC.links.askPerson('staff', [s.id], s.leave ? '' : '퇴사한 직원이라면 삭제하지 말고 퇴사 처리를 하세요.'); if (!got.how) return; if (got.how === 'alt') { dlg.close(); openRetire([s.id]); return; }
    store.data.staff = store.data.staff.filter((x) => x.id !== s.id);
    store.save(); dlg.close(); render(); toast('직원을 삭제했습니다.');
  }

  /* ---------- 여러 명 추가 ---------- */

  function openMany() {
    const rules = LTC.staffImport, ym = LTC.ui.ym;
    const templates = store.data.templates;
    const units = Object.entries(SERVICES).filter(([k]) => k !== 'family').map(([k, v]) => [k, v.label]);
    LTC.openImport($('#dlg'), {
      title: '직원 여러 명 추가', who: '직원', rules,
      example: '이름\t직종\t시급\t입사일\t생년월일(YYYYMMDD)\t명세서 수신 휴대전화\n김하나\t요양보호사\t12,900\t2024-03-02\t19700511\t010-0000-0000',
      blankName: '직원 명단 양식.csv', filledName: '직원 명단 (채운 양식).xlsx', filled: () => rules.filled(store.data.staff),
      defaults: (d) => {
        const v = Object.assign({ template: '' }, LTC.fiscalYear(ym), rules.DEFAULTS, d);
        return `<div class="grid">
          <label class="f">직종${select(JOBS.map((j) => [j.id, j.label]), v.job, { name: 'd-job' })}</label>
          <label class="f">담당 급여 유형${select(units, v.unit, { name: 'd-unit' })}</label>
          <label class="f">시급에 주휴·연차수당${select([['1', '들어 있음'], ['', '따로 줌']], v.juhyuIncluded ? '1' : '', { name: 'd-juhyu' })}</label>
          <label class="f">급여계약 템플릿${select([['', '적용 안 함']].concat(templates.map((t) => [t.id, `${t.name}, ${payText(t)}`])), v.template, { name: 'd-template' })}</label>
          <label class="f">계약 시작<input type="month" name="d-from" value="${esc(v.from)}"><span class="hint">비우면 처음부터</span></label>
          <label class="f">계약 끝<input type="month" name="d-to" value="${esc(v.to)}"><span class="hint">비우면 끝나는 달 없음</span></label></div>`;
      },
      read: (form) => {
        if (!form) return Object.assign({ template: '' }, LTC.fiscalYear(ym), rules.DEFAULTS);
        const v = (k) => form.elements.namedItem('d-' + k).value;
        return Object.assign({}, rules.DEFAULTS, { job: v('job'), unit: v('unit'), juhyuIncluded: !!v('juhyu'), template: v('template'), from: v('from'), to: v('to') });
      },
      build: (info) => rules.build(Object.assign({ existing: store.data.staff, ym, rates: LTC.ratesFor(ym, store.data.rateOverrides), templates }, info)),
      columns: [
        ['이름', (x) => `${esc(x.staff.name)}<span class="sub">${jobLabel(x.staff.job)}</span>`],
        ['급여', (x) => {
          const list = (num(x.staff.hourly) || num(x.staff.monthly) ? [payText(x.staff)] : []).concat(x.templates.map((t) => `${esc(t.name)} ${payText(t)}`));
          return list.map((t) => `<span class="line">${t}</span>`).join('') || '–';
        }],
        ['입사일', (x) => `<span class="nw">${x.staff.join || '–'}</span>${x.staff.leave ? `<span class="sub">${x.staff.leave} 퇴사</span>` : ''}`],
        ['생년월일', (x) => (x.staff.birth || '–')+(x.staff.birthDay ? '-'+x.staff.birthDay:'')],
        ['명세서 휴대전화', (x) => x.staff.slipPhone ? '010-****-'+x.staff.slipPhone.slice(-4) : '–'],
        ['4대보험', (x) => insText(x.staff)],
      ],
      commit: (add, fix, d) => {
        fix.forEach((x) => { store.data.staff = store.data.staff.map((s) => { if (s.id !== x.old) return s; const n = rules.merge(s, x, store.id, ym, d.from, d.to); LTC.clientFlow.telMove(store.data, n, s.slipPhone); return n; }); });
        store.data.staff = store.data.staff.concat(add.map((x) => rules.create(x, store.id, d.from, d.to)));
        store.save(); render();
        return [add.length && `직원 ${add.length}명을 추가했습니다.`, fix.length && `${fix.length}명을 고쳤습니다.`].filter(Boolean).join(' ');
      },
    });
  }

  /* 직원 상세 조회: 등록한 내용을 읽기만 한다. 고치려면 ‘정보 수정’ */
  function openDetail(sid) {
    const s = store.data.staff.find((x) => x.id === sid), ym = LTC.ui.ym;
    if (!s) return;
    const now = Object.values(LTC.termsAt(s, ym)).filter((c) => LTC.contractKey(c) !== 'base' || num(c.hourly) || num(c.monthly));
    const bank = (LTC.BANKS.find((x) => x[0] === s.bank) || [])[1] || '', age = LTC.ageAt(s, ym);
    const dl = (rows) => `<dl class="dl2">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v || '<span class="hint">없음</span>'}</dd></div>`).join('')}</dl>`;
    let dlg = document.querySelector('#detaildlg');
    if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'detaildlg'; dlg.className = 'big'; dlg.setAttribute('aria-labelledby', 'detail-title'); document.body.appendChild(dlg); }
    dlg.innerHTML = `<div class="sheet"><div class="body"><button type="button" class="link dlg-back" data-close>← 직원 관리 목록으로</button>
      <h2 id="detail-title">${esc(s.name)} 직원 상세정보 <span class="pill">${jobLabel(s.job)}</span> <span class="pill ${s.leave ? 'gray' : 'ok'}">${s.leave ? '퇴사' : '재직 중'}</span></h2>
      <div class="dgrid"><section class="dcard"><h3>인적사항 · 재직 정보</h3>${dl([['성명', esc(s.name)], ['태어난 달', s.birth ? `${esc(s.birth)}${age === null ? '' : ` (만 ${age}세)`}` : ''], ['명세서 수신 휴대전화', esc(LTC.phone(s.slipPhone))], ['주소', esc(s.address || '')], ['담당 급여 유형', SERVICES[s.unit || 'care'].label], ['입사일', esc(s.join || '')], ['퇴사일', esc(s.leave || '')], ...((s.past || []).length ? [['이전 근무', s.past.map((p) => `${esc(p.join)} ~ ${esc(p.leave)}`).join('<br>')]] : []), ['근속', s.join || s.longevityFrom ? LTC.serviceMonths(s, ym) + '개월' : '']])}</section>
      <section class="dcard"><h3>급여 지급 계좌 · 4대보험</h3>${dl([['은행', esc(bank)], ['계좌번호', esc(s.account || '')], ['4대보험', insText(s)]])}</section></div>
      <section class="dcard"><h3>급여계약</h3>${now.length ? `<div class="kpis">${now.map((c) => `<div class="kpi"><span class="k">${LTC.contractKey(c) === 'base' ? '기본 계약' : esc(contractName(c))}</span><span class="v">${payText(c)}</span><span class="s">${payNote(c)}</span></div>`).join('')}</div>` : '<p class="neg">급여계약이 없습니다.</p>'}<p class="hint"><a href="${link('contracts')}">급여계약</a>에서 템플릿을 적용하거나 금액을 바꿀 수 있습니다.</p></section></div>
      <div class="foot"><button type="button" class="btn" data-close>닫기</button><button type="button" class="btn main" data-go>정보 수정</button></div></div>`;
    dlg.onclick = (e) => {
      if (e.target === dlg || e.target.closest('[data-close]')) dlg.close();
      else if (e.target.closest('[data-go]')) { dlg.close(); open(sid); }
    };
    dlg.showModal();
  }

  app.addEventListener('click', async (e) => {
    if (e.target.dataset.proof) { location.href = `forms.html?f=s-cert&p=${encodeURIComponent(e.target.dataset.proof)}`; return; }
    const b = e.target.closest('[data-edit]');
    if (b) open(b.dataset.edit);
    const d = e.target.closest('[data-detail]');
    if (d) openDetail(d.dataset.detail);
    if (e.target.id === 'many') openMany();
    if (e.target.dataset.pickEdit === 'staff') openBulk();
    if (e.target.dataset.view) { view = e.target.dataset.view; LTC.ui.clearPicks('staff'); render(); }
    if (e.target.id === 'retire') openRetire(LTC.ui.picked('staff'));
    if (e.target.id === 'rehire') openRehire(LTC.ui.picked('staff'));
    if (e.target.id === 'rejoin') unleave(LTC.ui.picked('staff'));
    if (e.target.dataset.pickDel === 'staff') {
      const got = await LTC.links.askPerson('staff', LTC.ui.picked('staff'), '퇴사한 직원이라면 삭제하지 말고 퇴사 처리를 하세요.'), ids = got.ids; if (!got.how) return; if (got.how === 'alt') { openRetire(ids); return; }
      store.data.staff = store.data.staff.filter((s) => !ids.includes(s.id));
      LTC.ui.clearPicks('staff'); store.save(); render(); toast(`직원 ${ids.length}명을 삭제했습니다.`);
    }
    if (e.target.id === 'dates' || e.target.id === 'dates2' || e.target.id === 'dates3') openDates();
  });
})();
