/* 케어포 입금 확인(copay?v=proof): 케어포에서 옮긴 입금내역을 통장·급여대장과 견주어 보여 주고, 확인한 것만 입금으로 저장한다. 확인하지 않은 것은 남겨 둔다 */
(() => {
  const LTC = window.LTC, { store } = LTC, P = LTC.payproof, L = LTC.billing, K = LTC.kit, { app, esc, won, render, select, toast, link } = LTC.ui, { cell } = K;
  const SRC = { bank: '통장과 같음', wage: '급여에서 공제', none: '근거 없음' };
  LTC.proofUI = (h) => {
    const { f, line, find, box, hit, rowsC, paidAll, adopt, waiting, boxOf, nmOf, gapOf, gapBox, putNon, gaps, bases, baseOf, baseBox, bulkBox, cap, softly, whoBox } = h, m = { state: '', list: null, items: [], bills: {}, own: {} };
    const rows = () => (store.data.payProof || {}).rows || [], open = new Set(), mk = (id, ym) => `${id}|${ym}`;

    /* 급여대장과 가족요양 짝을 불러와 견준다. 지난 달 일정은 보관에서 꺼내 짝만 적고 덜어 낸다 */
    async function load() {
      m.state = 'wait'; const A = LTC.arch, D = store.data, wage = {}, lost = [];
      try {
        const wy = Object.keys((D.arch || {}).wage || {}), vy = Object.keys(D.months), plans = [];
        await Promise.all(wy.map(async (ym) => { const v = await A.get('wage', ym); if (v) wage[ym] = v; else lost.push(ym); }));
        for (const ym of vy) { if (A.waiting('visits', ym)) await A.get('visits', ym); plans.push(P.kinOf([(D.months[ym] || {}).plans])); }
        m.kin = new Map(); plans.forEach((x) => x.forEach((s, id) => { const o = m.kin.get(id) || new Set(); s.forEach((v) => o.add(v)); m.kin.set(id, o); })); m.wage = wage; m.lost = lost.length; A.rest([LTC.ui.ym]);
      } catch (e) { m.wage = wage; m.kin = m.kin || new Map(); m.lost = 1; }
      calc(); m.state = 'ok'; render();
    }
    function calc() {
      const D = store.data, months = L.monthsWith(D), bills = [], keep = new Map(m.items.map((x) => [x.id, x])); m.bills = {}; m.own = {};
      months.forEach((ym) => rowsC(ym).forEach((r) => { if (r.self <= 0) return; const left = r.left > 0 ? r.left : r.can; m.bills[mk(r.id, ym)] = left; (m.own[r.id] = m.own[r.id] || []).push(ym); if (left > 0) bills.push({ id: r.id, ym, left }); }));
      const has = {}; Object.entries(m.own).forEach(([id, l]) => l.forEach((ym) => { has[mk(id, ym)] = 1; }));
      m.items = P.build({ rows: rows(), deps: waiting().filter((d) => !d.out && !d.hold), wage: m.wage, kin: m.kin, clients: D.clients, bills, active: (id, ym) => !!has[mk(id, ym)], pays: paidAll().map((x) => x.p) });
      m.items.forEach((x) => { x.auto = x.picks.length > 0; const o = keep.get(x.id); if (o && o.hand) { if (x.cid !== o.cid) { x.src = o.src; x.w = o.w; } x.asked = o.asked; x.cid = o.cid; x.picks = o.picks; x.on = o.on; x.hand = true; } else x.on = x.src !== 'none' && x.picks.length > 0; });
      m.stamp = stamp(); m.dirty = false;
    }
    const stamp = () => `${rows().length}|${waiting().length}|${paidAll().length}|${store.data.clients.length}|${L.monthsWith(store.data).length}`;
    const groupOf = (x) => (!x.cid ? 'who' : x.src === 'none' ? 'none' : x.auto ? x.src : 'month');
    const used = () => { const u = {}; m.items.forEach((x) => { if (x.on) x.picks.forEach((p) => { const k = mk(x.cid, p.ym); u[k] = (u[k] || 0) + p.amount; }); }); return u; };
    const freeOf = (u, cid, ym) => Math.max(0, (m.bills[mk(cid, ym)] || 0) - (u[mk(cid, ym)] || 0));

    // 고른 달에 들어갈 돈과 그달 받을 돈의 차액. 더 받은 것은 5-3 미납 관리의 '더 받은 돈'에, 모자란 것은 '못 받은 돈'에 남는다
    const over = (u, cid, ym) => (u[mk(cid, ym)] || 0) - (m.bills[mk(cid, ym)] || 0), gap = (u, x, ym) => { const d = over(u, x.cid, ym); return d ? `<small class="gap">${won(Math.abs(d))} ${d < 0 ? '모자람' : gapOf(x.id).n ? '비급여' : '더 받음'}</small>` : ''; };
    /* 급여 월: 고른 달과, 입금한 달의 앞 달에서 가까운 아직 못 받은 달 */
    function months(x, u) {
      if (!x.cid) return '<span class="mut">수급자를 먼저 고르세요</span>';
      const at = P.back(x.r.date.slice(0, 7), 1), n = (ym) => Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5)), far = (ym) => { const d = n(ym) - n(at); return d > 0 ? d * 2 + 0.5 : -d; }, on = new Set(x.on ? x.picks.map((p) => p.ym) : []);
      const all = Array.from(new Set((m.own[x.cid] || []).filter((ym) => on.has(ym) || freeOf(u, x.cid, ym) > 0).concat(x.picks.map((p) => p.ym)))).sort((a, b) => far(a) - far(b)), show = (open.has(x.id) ? all : all.filter((ym, i) => on.has(ym) || i < (on.size ? 0 : 3))).sort();
      if (!all.length) return `<span class="mut">${(m.own[x.cid] || []).length ? '못 받은 달 없음' : '청구자료 없음'}</span>`;
      return `<div class="cp-due">${show.map((ym) => { const p = on.has(ym) && x.picks.find((y) => y.ym === ym), k = mk(x.cid, ym), n = p ? Math.max(0, (m.bills[k] || 0) - (u[k] || 0) + p.amount) : freeOf(u, x.cid, ym); return `<label class="${p ? 'on' : ''}"><input type="checkbox" data-pm="${esc(`${x.id}~${ym}`)}"${p ? ' checked' : ''}> ${nmOf(ym)} <b>${won(n)}</b>${n === x.r.amount ? '<small class="eq">입금과 같음</small>' : ''}${p ? gap(u, x, ym) : ''}</label>`; }).join('')}${all.length > show.length ? `<button type="button" class="link" data-pmore="${esc(x.id)}">${on.size ? '다른 달' : `+${all.length - show.length}달 더`}</button>` : ''}</div>${on.size && x.picks.some((p) => over(u, x.cid, p.ym)) ? gapBox(x.id, x.picks.some((p) => over(u, x.cid, p.ym) > 0)) : ''}`;
    }
    /* 수급자 칸: 이름이 같은 분이 있으면 ‘수급자-보호자’로 고른다. 저절로 정해진 것도 바꿀 수 있다 */
    const whoCell = (x, T) => { const same = T.find(x.r.name), link0 = x.cid ? K.nameLink(x.cid, x.r.name, 'pay') : esc(x.r.name); return x.cid && same.length < 2 ? link0 : link0 + whoBox(x.id, same.length ? same : store.data.clients.slice().sort(K.byName).map((c) => c.id), x.cid, T); };
    /* 고른 분으로 다시 견준다: 통장에 없는 줄은 이분을 돌보는 가족의 급여 공제를 찾고, 남은 돈이 입금액과 똑같은 달이 있으면 그 달을 체크한다 */
    function pick(id, cid) {
      const x = at(id); if (!x) return; if (!x.cid) x.asked = true; x.cid = cid; x.picks = []; x.on = false;
      if (!x.dep) { const taken = paidAll().map((v) => v.p).concat(m.items.filter((y) => y !== x && y.src === 'wage' && y.w).map((y) => ({ sid: y.w.sid, wym: y.w.ym }))); x.w = (cid && P.wages([x.r], m.wage, m.kin, new Map([[x.r, cid]]), taken).get(x.r)) || null; x.src = x.w && x.w.ok ? 'wage' : 'none'; }
      const u = used(), ym = cid && x.src !== 'none' && (x.w ? [x.w.ym] : [1, 2, 3].map((n) => P.back(x.r.date.slice(0, 7), n))).find((y) => freeOf(u, cid, y) === x.r.amount); x.auto = !!ym; if (ym) put(x, [ym]); else touch(x);
    }
    const baseV = (x) => baseOf(x.id, x.r.basis).v.trim(), noBase = (x) => x.src === 'none' && !baseV(x), whys = () => m.items.filter((x) => x.src === 'none' && bases.has(x.id) && baseV(x) !== (x.r.basis || ''));
    // 저장 단추: 고른 입금이 없어도 사유만 저장할 수 있다
    const button = () => { const b = document.getElementById('cp-psave'); if (!b) return; const n = m.items.filter((x) => x.on && x.picks.length).length, w = whys().length; b.disabled = !n && !w; b.textContent = n ? `최종 확인하고 저장 ${LTC.fmt(n)}건` : w ? `사유 저장 ${LTC.fmt(w)}건` : '최종 확인하고 저장'; };
    const putWhys = () => { const l = whys(); l.forEach((x) => { const v = baseV(x), r = rows().find((y) => y.key === x.id); if (!r) return; if (v) r.basis = v; else delete r.basis; x.r = r; bases.delete(x.id); }); return l.length; };
    const from = (name, src) => `${name}<small class="th-src">${src}</small>`;   // 제목 아래에 어디 기록인지 적는다
    const why = (x) => (x.src === 'bank' ? cell('done', '통장과 같음', `${x.dep.date.slice(2).replace(/-/g, '.')} ${esc(x.dep.name || '')}${x.dep.amount !== x.r.amount ? ` ${won(x.dep.amount)} 가운데` : ''}`)
      : x.w ? cell(x.w.ok ? 'done' : 'todo', x.w.ok ? '급여에서 공제' : '급여 공제와 금액 다름', `${nmOf(x.w.ym)} ${esc(K.staffName(x.w.sid) || '')}${x.w.ded !== x.r.amount ? ` ${won(x.w.ded)}` : ''}`) : cell('none', '근거 없음', '통장·급여대장에 없음')) + (x.src === 'none' ? baseBox(x.id, x.r.basis) : '');
    const state = (x) => (x.on && x.picks.length ? cell('done', '저장할 것') : !x.cid ? cell('soon', '수급자 고르기') : x.src === 'none' ? cell('plain', '남겨 둠') : cell('soon', '달 고르기'));
    const shownList = () => m.items.filter((x) => hit(x.r.name, x.r.payer, x.r.note) && (!f.state || groupOf(x) === f.state || (f.state === 'who' && x.asked)) && (!f.year || x.r.date.startsWith(f.year)) && (!f.todo || (f.todo === 'why' ? noBase(x) || bases.has(x.id) : (f.todo === 'on') === !!(x.on && x.picks.length))));

    function view() {
      if (!rows().length) return `<p class="mut">확인을 기다리는 케어포 입금이 없습니다. <a href="${link('carefor')}">시스템 옮겨 오기</a>에 케어포 본인부담금 입금내역을 올리면 여기에서 확인합니다.</p>`;
      if (!m.state) load(); if (m.state !== 'ok') return `<p class="mut" role="status">통장내역·급여대장과 견주는 중입니다…</p>`;
      if (m.stamp !== stamp()) calc();
      const n = (k) => m.items.filter((x) => groupOf(x) === k).length, ys = Array.from(new Set(m.items.map((x) => x.r.date.slice(0, 4)))).sort().reverse(), list = shownList(), u = used(), bank = waiting().filter((d) => !d.out), linked = new Set(m.items.filter((x) => x.dep).map((x) => x.dep.id)), alone = bank.filter((d) => !linked.has(d.id)).length, T = LTC.copay.tags(store.data.clients), can = f.state ? list : list.filter((x) => x.picks.length);
      button(); const bareN = f.state === 'none' || f.todo === 'why' ? list.filter(noBase).length : 0;
      const cards = !Object.keys((store.data.arch || {}).wage || {}).length ? ' <b>지난 급여대장</b>을 아직 옮기지 않아 급여에서 공제한 것을 확인할 수 없습니다.' : m.lost ? ' 급여대장 일부를 불러오지 못했습니다. 로그인하고 다시 열어 주세요.' : '';
      return `${bank.length ? '' : `<div class="notice">아직 통장내역이 없습니다. ‘은행 입금내역 올리기’로 통장 거래내역을 올리면 케어포 입금과 견줍니다.</div>`}${cards ? `<div class="notice">${cards}</div>` : ''}
        ${K.stats([['bank', n('bank'), '통장·달 모두 맞음', 'consult'], ['wage', n('wage'), '급여 공제·달 맞음', 'payroll'], ['month', n('month'), '달만 고르면 됨', 'case'], ['who', n('who'), '수급자 고르기', 'assess'], ['none', n('none'), '근거 없음', 'close']], f.state)}
        ${line(`${find('수급자, 입금한 분')}${box('todo', '저장', [['', '전체'], ['on', '저장할 것'], ['off', '남겨 둘 것'], ['why', `사유 안 쓴 것 ${LTC.fmt(m.items.filter(noBase).length)}`]])}${bulkBox(bareN)}${box('year', '입금 연도', [['', '전체']].concat(ys.map((y) => [y, y])))}${alone ? `<a class="btn" href="${link('copay?v=match')}">통장에만 있는 입금 ${LTC.fmt(alone)}건 맞추기</a>` : ''}`, `${LTC.fmt(list.length)}건, ${won(LTC.sum(list, (x) => x.r.amount))}`)}
        <p class="pf-how"><b>케어포에 적힌 입금</b>이 <b>공단 청구자료의 어느 달 본인부담금</b>인지 누른 뒤 저장하세요. 금액이 똑같은 달에는 ‘입금과 같음’이 붙습니다.</p>
        ${K.table([`<input type="checkbox" id="pf-all" aria-label="보이는 입금 모두 고르기"${can.length && can.every((x) => x.on && x.picks.length) ? ' checked' : ''}>`, from('입금일', '케어포 기록'), from('수급자', '케어포 기록'), from('입금한 분', '케어포 기록'), from('입금한 돈', '케어포 기록'), from('같은 돈을 찾은 곳', '은행 통장, 급여대장'), from('어느 달 본인부담금인가요?', '공단 청구자료에서 아직 못 받은 달과 금액'), '상태'], cap.cut(list).map((x) => `<tr data-row="${esc(x.id)}"><td><input type="checkbox" data-pf="${esc(x.id)}" aria-label="${esc(`${x.r.date} ${x.r.name} 저장`)}"${x.on && x.picks.length ? ' checked' : ''}></td><td class="nw">${x.r.date.replace(/-/g, '.')}</td><th scope="row">${whoCell(x, T)}</th><td>${esc(x.r.payer || '–')}${x.r.note || x.r.why ? `<small class="mut cp-kin">${esc([x.r.note, x.r.why].filter(Boolean).join(', '))}</small>` : ''}</td><td class="r nw">${won(x.r.amount)}</td><td>${why(x)}</td><td class="l">${months(x, u)}</td><td>${state(x)}</td></tr>`), { cls: 'cp-dep cp-pf', none: '고른 조건에 맞는 입금이 없습니다.', hint: '사람은 이름으로만 맞춥니다. 입금한 달보다 앞선 달에 똑같은 금액이 있으면 미리 체크합니다. 다른 달이면 그 달을 누르세요. 체크하지 않은 것은 이 목록에 남습니다. 저장한 뒤 더 받은 돈과 모자란 돈은 ‘미납 관리’에서 봅니다.' })}
        ${cap.more(list)}`;
    }

    const at = (id) => m.items.find((x) => x.id === id), touch = (x) => { x.hand = true; m.dirty = true; document.body.dataset.unsaved = '1'; };
    // 고른 달들에 나눈다. 오래된 달부터 남은 돈만큼
    function put(x, yms) { x.on = false; const u = used(); x.picks = LTC.copay.split(x.r.amount, yms.map((ym) => ({ ym, left: freeOf(u, x.cid, ym) }))); x.on = x.picks.length > 0; touch(x); }
    const prev = (x) => { const u = used(), a = P.back(x.r.date.slice(0, 7), 1); return freeOf(u, x.cid, a) > 0 ? a : ''; };
    function turn(x, on) { if (!on) { x.on = false; touch(x); return true; } if (!x.cid) return false; if (x.picks.length) { x.on = true; touch(x); return true; } const p = prev(x); if (!p) return false; put(x, [p]); return true; }
    const again = (id, sel) => softly(id, sel);
    app.addEventListener('change', (e) => {
      const t = e.target, d = t.dataset;
      if (d.pf) { const x = at(d.pf), ok = turn(x, t.checked); if (!ok) toast(x.cid ? '앞 달에 받을 돈이 없습니다. 급여 월을 직접 누르세요.' : '수급자를 먼저 고르세요.'); again(d.pf, `[data-pf="${CSS.escape(d.pf)}"]`); }
      else if (d.pm) { const i = d.pm.lastIndexOf('~'), x = at(d.pm.slice(0, i)), ym = d.pm.slice(i + 1), cur = x.on ? x.picks.map((p) => p.ym) : []; if (!t.checked) { const l = cur.filter((y) => y !== ym); if (l.length) put(x, l); else { x.picks = []; x.on = false; touch(x); } } else { x.on = false; const u = used(), full = cur.length && LTC.sum(cur, (y) => freeOf(u, x.cid, y)) >= x.r.amount; put(x, full ? [ym] : cur.concat(ym)); if (full) toast(`${nmOf(cur[0])}에서 ${nmOf(ym)}로 옮겼습니다.`); } again(x.id, `[data-pm="${CSS.escape(d.pm)}"]`); }
      else if (t.id === 'pf-all') { const l = shownList(), can = f.state ? l : l.filter((x) => x.picks.length); let miss = 0; can.forEach((x) => { if (!turn(x, t.checked)) miss += 1; }); if (miss) toast(`${miss}건은 앞 달에 받을 돈이 없거나 수급자를 고르지 않아 체크하지 못했습니다.`); again('', '#pf-all'); }
    });
    app.addEventListener('click', (e) => { const b = e.target.closest('[data-pmore]'); if (!b) return; open.add(b.dataset.pmore); softly(b.dataset.pmore, '[data-none]'); });
    window.addEventListener('beforeunload', (e) => { if (m.dirty) { e.preventDefault(); e.returnValue = ''; } });

    /* 최종 확인 창: 무엇을 얼마나 저장하는지 보여 준 다음 저장한다 */
    function confirm() {
      const go = m.items.filter((x) => x.on && x.picks.length), rest = m.items.filter((x) => !go.includes(x)), sum = (l) => won(LTC.sum(l, (x) => x.r.amount)); if (!go.length) { const n = putWhys(); if (!n) { toast('저장할 것이 없습니다.'); return; } m.dirty = m.items.some((x) => x.hand); if (!m.dirty) delete document.body.dataset.unsaved; store.save(); render(); toast(`사유 ${LTC.fmt(n)}건을 저장했습니다. 입금은 달을 체크하고 저장해야 들어갑니다.`); return; }
      const over = {}; go.forEach((x) => x.picks.forEach((p) => { const k = mk(x.cid, p.ym); over[k] = (over[k] || 0) + p.amount; })); const nm = LTC.copay.tags(store.data.clients).name;
      const diff = Object.entries(over).filter(([k, v]) => v !== m.bills[k]).map(([k, v]) => { const [id, ym] = k.split('|'); const xs = go.filter((x) => x.cid === id && x.picks.some((p) => p.ym === ym)); return { id, ym, v, b: m.bills[k] || 0, say: xs.map((x) => gapOf(x.id).t.trim()).filter(Boolean).join(', '), non: v > (m.bills[k] || 0) && xs.some((x) => gapOf(x.id).n) }; }).sort((a, b) => a.ym.localeCompare(b.ym)), kinds = [['bank', SRC.bank], ['wage', SRC.wage]].map(([k, l]) => [l, go.filter((x) => x.src === k)]).concat(Array.from(new Set(go.filter((x) => x.src === 'none').map(baseV))).sort((a, b) => !a - !b || a.localeCompare(b, 'ko')).map((v) => [`근거 없음: ${esc(v || '사유 안 씀')}`, go.filter((x) => x.src === 'none' && baseV(x) === v)])).filter((x) => x[1].length), ys = Array.from(new Set(go.map((x) => x.r.date.slice(0, 4)))).sort();
      K.win('입금 최종 확인', `<dl class="cp-sum"><div class="ok"><dt>저장할 입금</dt><dd>${LTC.fmt(go.length)}건 ${sum(go)}</dd></div><div${rest.length ? ' class="todo"' : ''}><dt>남겨 둘 입금</dt><dd>${LTC.fmt(rest.length)}건 ${sum(rest)}</dd></div></dl>
        <h3>근거와 연도</h3><table class="flowlog" data-sort-keep data-nonum><thead><tr><th scope="col">근거</th>${ys.map((y) => `<th scope="col">${y}년</th>`).join('')}<th scope="col">합계</th></tr></thead><tbody>${kinds.map(([l, xs]) => `<tr><th scope="row">${l}</th>${ys.map((y) => { const s = xs.filter((x) => x.r.date.startsWith(y)); return `<td class="r">${s.length ? `${LTC.fmt(s.length)}건<br>${sum(s)}` : '–'}</td>`; }).join('')}<td class="r"><b>${LTC.fmt(xs.length)}건</b><br>${sum(xs)}</td></tr>`).join('')}</tbody></table>
        ${diff.length ? `<h3>본인부담금과 다르게 들어가는 달 ${diff.length}건</h3><div class="scroll pf-diff"><table class="flowlog" data-sort-keep><thead><tr><th scope="col">급여 월</th><th scope="col">수급자</th><th scope="col">받을 돈</th><th scope="col">저장할 입금</th><th scope="col">차이</th><th scope="col">사유</th></tr></thead><tbody>${diff.map((x) => `<tr><td class="nw">${nmOf(x.ym)}</td><td>${esc(nm[x.id] || '')}</td><td class="r">${won(x.b)}</td><td class="r">${won(x.v)}</td><td class="r">${x.v > x.b ? x.non ? '비급여 ' : '더 받음 ' : '모자람 '}${won(Math.abs(x.v - x.b))}</td><td${x.say || x.non ? '' : ' class="blank"'}>${esc(x.say || (x.non ? '비급여 이용' : '안 씀'))}</td></tr>`).join('')}</tbody></table></div>` : '<p class="hint">모두 그달 본인부담금과 똑같습니다.</p>'}
        <p class="hint">저장한 입금은 급여 월마다 들어가고, 통장 입금은 ‘입금 맞추기’에서도 저장한 것으로 바뀝니다. 남겨 둔 것은 이 목록에 그대로 있습니다.</p>`, '<button type="submit" class="btn main">저장</button>', (form, g, dlg) => form.addEventListener('submit', () => { dlg.close(); save(go); }));
    }
    function save(go) {
      adopt(); putWhys(); const now = used(), non = {}, D = store.data, done = new Set(go.map((x) => x.id)), lines = {}, HOW = /현금/, CARD = /카드/; m.items.forEach((x) => { if (x.dep) (lines[x.dep.id] = lines[x.dep.id] || []).push(x); }); let n = 0, wait = 0; const saved = new Set();
      go.forEach((x) => {
        if (x.dep && lines[x.dep.id].some((y) => !done.has(y.id))) { wait += 1; return; }   // 한 입금이 여러 분 몫이면 모두 확인한 뒤에
        const part = x.picks.length > 1 || (x.dep && x.dep.amount !== x.r.amount);
        x.picks.forEach((p) => boxOf(p.ym).pays.push(Object.assign({ id: store.id(), clientId: x.cid, date: x.dep ? x.dep.date : x.r.date, amount: p.amount, name: (x.dep && x.dep.name) || x.r.payer || x.r.name, how: x.src === 'wage' ? '급여 공제' : x.src === 'none' && L.BASIS_HOW[baseV(x)] ? L.BASIS_HOW[baseV(x)] : HOW.test(x.r.how) ? '현금' : CARD.test(x.r.how) ? '카드' : '계좌이체', src: x.src === 'bank' ? 'bank' : 'carefor', by: 'proof', cf: x.id }, x.dep ? { dep: x.dep.id } : x.picks.length > 1 ? { dep: x.id } : {}, part ? { sum: x.dep ? x.dep.amount : x.r.amount } : {}, x.src === 'wage' ? { sid: x.w.sid, wym: x.w.ym } : {}, (x.dep || {}).memo ? { memo: x.dep.memo } : x.r.note || x.r.why ? { memo: [x.r.note, x.r.why].filter(Boolean).join(', ') } : {}, over(now, x.cid, p.ym) && gapOf(x.id).t.trim() ? { gap: gapOf(x.id).t.trim() } : {}, x.src === 'none' && baseV(x) ? { basis: baseV(x) } : {})));
        const pays = x.picks.map((p) => { const l = boxOf(p.ym).pays; return Object.assign({ id: x.cid, pay: l[l.length - 1].dep || l[l.length - 1].id }, p); }); putNon(x.id, pays.map((p) => Object.assign({}, p, { id: x.cid })), (k) => (now[k] || 0) - (m.bills[k] || 0), non, x.dep ? x.dep.date : x.r.date); gaps.delete(x.id); saved.add(x.id); n += 1;
      });
      const gone = new Set(go.filter((x) => x.dep && saved.has(x.id)).map((x) => x.dep.id)); D.deposits = (D.deposits || []).filter((d) => !gone.has(d.id)); const left = new Set(m.items.filter((x) => !saved.has(x.id)).map((x) => x.id)); D.payProof.rows = rows().filter((r) => left.has(r.key));
      m.items = m.items.filter((x) => !saved.has(x.id)); m.stamp = ''; delete document.body.dataset.unsaved; m.dirty = false; store.save(); render(); toast(`입금 ${LTC.fmt(n)}건을 저장했습니다.${wait ? ` ${wait}건은 같은 통장 입금의 다른 분 몫을 확인하지 않아 남겨 두었습니다.` : ''}${D.payProof.rows.length ? ` 남은 것 ${LTC.fmt(D.payProof.rows.length)}건.` : ' 모두 확인했습니다.'}`);
    }
    /* 남은 목록 지우기 */
    async function clear() { const l = rows(); if (!l.length) return; if (!(await LTC.links.ask({ title: `확인하지 않은 케어포 입금 ${LTC.fmt(l.length)}건을 목록에서 지울까요?`, sections: [], note: '이미 저장한 입금은 그대로 있습니다. 케어포 파일을 다시 올리면 저장하지 않은 것이 다시 나옵니다.' }))) return; store.data.payProof.rows = []; m.items = []; m.state = ''; store.save(); render(); toast('목록을 지웠습니다.'); }
    return { view, button, pick, confirm, clear, touch: () => { button(); if (whys().length) { m.dirty = true; document.body.dataset.unsaved = '1'; } }, bare: () => shownList().filter(noBase).map((x) => x.id), count: () => rows().length };
  };
})();
