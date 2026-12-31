/* 지난 근로계약(pays?v=deal): 옮겨 온 급여대장을 거꾸로 셈해 정리한 근무자마다의 계약 조건. 서명한 계약서가 아니며 지금 급여 계산에는 쓰지 않는다 */
(() => {
  const LTC = window.LTC, { store, fmt } = LTC, P = LTC.pastDeals, K = LTC.kit, { app, esc, won, render, toast, link, monthLabel, empty } = LTC.ui, { cell, click } = K;
  const UNTIL = '2025-12', NOTE = '급여대장을 바탕으로 정리한 것(서명본 아님)', dot = (d) => String(d || '').replace(/-/g, '.'), hm = (v) => String(Math.round(v * 10) / 10), range = ([a, b], f) => (a === b ? f(a) : `${f(a)}~${f(b)}`);
  const nameOf = (d) => P.SVC[d.svc] || d.svc, payOf = (d) => `${d.unit === 'month' ? '한 달' : '1시간'} ${won(d.rate)}`, partOf = (d) => (d.base ? [['기본시급', d.base], ['주휴', d.juhyu], ['연차', d.annual], ['그 밖', d.rate - d.base - d.juhyu - d.annual > 3 ? d.rate - d.base - d.juhyu - d.annual : 0]].filter((x) => x[1]) : []), itemOf = (d) => Object.entries(d.items || {}).map(([k, v]) => `${k.replace('(비과세)', '')} ${range(v, (n) => won(n))}${v[2] < d.n ? ` (${v[2]}달)` : ''}`);
  const wagesIn = () => Object.keys((store.data.arch || {}).wage || {}).filter((ym) => ym <= UNTIL).sort();
  /* 보관한 급여대장과 지난 일정으로 근무자마다 지난 근로계약을 정리해 넣는다. 급여대장을 올린 뒤에도 바로 부른다 → { n, checks, kept, miss } */
  LTC.dealsMake = async () => {
    const ms = wagesIn(), A = LTC.arch, wage = {}, hours = {}; let miss = 0; if (!ms.length) return { n: 0, checks: 0, kept: 0, miss: 0 };
    try { await Promise.all(ms.map(async (ym) => { const v = await A.get('wage', ym); if (v) wage[ym] = v; else miss += 1; }));
      for (let i = 0; i < ms.length; i += 4) await Promise.all(ms.slice(i, i + 4).map(async (ym) => { if (A.waiting('visits', ym) && !(await A.get('visits', ym))) miss += 1; hours[ym] = P.hoursOf(((store.data.months || {})[ym] || {}).plans); })); A.rest([LTC.ui.ym]); } catch (e) { miss += 1; }
    if (miss) return { n: 0, checks: 0, kept: 0, miss };
    const leave = {}; store.data.staff.forEach((s) => { if (s.leave) leave[s.id] = s.leave; }); const r = P.apply(store.data.staff, P.build({ wage, hours, from: '2022-11', until: UNTIL, leave }), store.id); store.data.staff = r.list; r.miss = store.save() === false ? 1 : 0; return r;
  };
  const madeText = (r) => `지난 근로계약 ${fmt(r.n)}건을 정리했습니다.${r.checks ? ` 확인할 달 ${fmt(r.checks)}건은 목록에 남겼습니다.` : ''}${r.kept ? ` 확인한 ${fmt(r.kept)}건은 그대로 두었습니다.` : ''}`;
  LTC.dealsMake.text = madeText; let tried = false;
  /* 지난 근로계약을 쓰는 화면에서 먼저 부른다 → '' 준비됨 · 'wait' 정리하는 중 · 'none' 급여대장 없음 · 'bad' 불러오지 못함 */
  let making = '';
  LTC.dealsReady = () => {
    if (making) return making; if (store.data.staff.some((s) => (s.pastDeals || []).length || (s.pastChecks || []).length)) return ''; if (!wagesIn().length || (LTC.ui.me() && LTC.ui.level(5) < 2)) return 'none';
    making = 'wait'; LTC.dealsMake().then((r) => { making = r.miss ? 'bad' : ''; render(); }); return making;
  };
  LTC.dealsReady.again = () => { making = ''; LTC.arch.again(); render(); };
  /* 그 해에 걸친 계약과 확인할 달을 직원마다 */
  LTC.dealsYear = (y) => store.data.staff.map((s) => ({ s, ds: (s.pastDeals || []).filter((d) => d.from.slice(0, 4) <= y && d.to.slice(0, 4) >= y), cs: (s.pastChecks || []).filter((c) => !c.ok && c.ym.slice(0, 4) === y) })).filter((x) => x.ds.length || x.cs.length).sort((a, b) => a.s.name.localeCompare(b.s.name, 'ko'));
  LTC.dealsYear.UNTIL = UNTIL.slice(0, 4); LTC.dealsYear.nameOf = nameOf; LTC.dealsYear.payOf = payOf; LTC.dealsYear.partOf = partOf;
  LTC.dealsYear.note = (st) => (st === 'wait' ? '<p class="notice" role="status">옮겨 온 급여대장으로 그때 근로계약을 정리하는 중입니다…</p>' : st === 'bad' ? '<p class="notice error">지난 급여대장이나 일정을 불러오지 못했습니다. 인터넷과 서버 로그인을 확인하세요. <button type="button" class="btn small" id="dl-retry">다시 불러오기</button></p>' : '');
  document.addEventListener('click', (e) => { if (e.target.id === 'dl-retry') LTC.dealsReady.again(); });
  LTC.dealsUI = ({ f, line, find, box, hit }) => {
    let busy = false; const all = () => store.data.staff.flatMap((s) => (s.pastDeals || []).map((d) => ({ s, d }))), marks = () => store.data.staff.flatMap((s) => (s.pastChecks || []).filter((c) => !c.ok).map((c) => ({ s, c }))), wages = wagesIn, sees = () => !(LTC.ui.me() && LTC.ui.level(5) < 2);
    function view() {
      const ds = all(), cs = marks(), ms = wages(); if (!busy && !tried && !ds.length && !cs.length && ms.length && sees()) { tried = true; setTimeout(make, 0); return '<p class="mut" role="status">급여대장을 읽어 계약을 정리하는 중입니다…</p>'; }
      if (busy) return '<p class="mut" role="status">급여대장을 읽어 계약을 정리하는 중입니다…</p>';
      if (!ds.length && !cs.length) return ms.length ? empty(`옮겨 온 급여대장 ${ms.length}개월로 근무자마다 근로계약을 정리할 수 있습니다.`, '<button type="button" class="btn main" id="dl-make">급여대장으로 정리하기</button>') : empty('옮겨 온 급여대장이 없습니다.', `<a class="btn main" href="${link('upload')}">급여대장 파일 올리기</a>`);
      const tab = f.kind || 'deal', people = new Set(ds.map((x) => x.s.id)).size, ys = Array.from(new Set(ds.flatMap(({ d }) => { const o = []; for (let y = Number(d.from.slice(0, 4)); y <= Number(d.to.slice(0, 4)); y += 1) o.push(String(y)); return o; }))).sort().reverse(), inY = (a, b) => !f.year || (a.slice(0, 4) <= f.year && b.slice(0, 4) >= f.year);
      const top = `${K.stats([['deal', ds.length, `계약 (${people}명)`, 'payroll'], ['check', cs.length, '확인할 달', 'case']], tab)}`, bars = (extra, n) => line(`${find('직원')}${box('year', '연도', [['', '전체']].concat(ys.map((y) => [y, `${y}년`])))}${extra}`, n);
      if (tab === 'check') { const l = cs.filter(({ s, c }) => hit(s.name) && inY(c.ym, c.ym)).sort((a, b) => a.s.name.localeCompare(b.s.name, 'ko') || a.c.ym.localeCompare(b.c.ym));
        return `${top}${bars('', `${l.length}건`)}${K.table(['직원', '급여 월', '근무', '근로시간', '받은 금액', '시간당', '까닭', '확인'], l.map(({ s, c }) => `<tr><th scope="row">${K.staffLink(s.id, s.name, 'pay')}</th><td class="nw">${monthLabel(c.ym)}</td><td>${esc(P.SVC[c.svc] || '섞임')}</td><td class="r">${c.h ? hm(c.h) : '–'}</td><td class="r">${won(c.won)}</td><td class="r">${c.rate ? won(c.rate) : '–'}</td><td>${esc(c.why)}</td>${click(`deal=${s.id}||${c.ym}|${c.svc}`, cell('todo', '확인하기'))}</tr>`), { none: '확인할 달이 없습니다.', hint: '받은 금액을 근로시간으로 나눈 값이 앞뒤 달의 계약과 맞지 않는 달입니다. 계약으로 만들지 않았습니다. 누르면 그 직원의 달마다 근거를 보고 계약을 더하거나 확인한 것으로 표시합니다.' })}`; }
      const l = ds.filter(({ s, d }) => hit(s.name) && inY(d.from, d.to) && (!f.job || d.svc === f.job) && (!f.todo || (f.todo === 'yes') === !!d.ok)).sort((a, b) => a.s.name.localeCompare(b.s.name, 'ko') || (a.s.id < b.s.id ? -1 : a.s.id > b.s.id ? 1 : 0) || a.d.from.localeCompare(b.d.from));
      return `${top}${bars(`${box('job', '근무', [['', '전체']].concat(Object.entries(P.SVC)))}${box('todo', '확인', [['', '전체'], ['yes', '확인함'], ['no', '확인 전']])}`, `${l.length}건`)}
        ${K.table(['직원', '직책', '근무', '계약 기간', '금액', '구성', '따로 받은 수당', '한 달 근로시간', '확인'], l.map(({ s, d }) => `<tr><th scope="row">${K.staffLink(s.id, s.name, 'pay')}</th><td class="nw">${esc(String(d.job || '').replace(/\(.*\)/, ''))}</td><td class="nw">${nameOf(d)}</td><td class="nw">${dot(d.from)} ~ ${dot(d.to)}<small class="mut cp-kin">급여 ${d.n}달${d.gap ? `, 쉰 달 ${d.gap}` : ''}</small></td><td class="r nw"><b>${payOf(d)}</b></td><td>${partOf(d).map(([k, v]) => `<span class="nw">${k} ${fmt(v)}</span>`).join(' + ') || '–'}</td><td>${itemOf(d).slice(0, 2).map(esc).join('<br>') || '–'}${itemOf(d).length > 2 ? `<small class="mut cp-kin">외 ${itemOf(d).length - 2}가지</small>` : ''}</td><td class="r nw">${d.hours[1] ? range(d.hours, hm) : '–'}</td>${click(`deal=${s.id}|${d.id}`, d.ok ? cell('done', d.hand ? '고침' : '확인함') : cell('plain', '보기'))}</tr>`), { cls: 'dl-t', hint: `${NOTE}입니다. 1시간 금액은 서비스별 급여를 근로시간으로 나눈 값이고, 기본시급은 기본급을 근로시간으로 나눈 값입니다. 서명일은 기록이 없어 적지 않았습니다. 지금 급여 계산에는 쓰지 않습니다.` })}`;
    }
    /* 급여대장과 지난 일정을 불러와 다시 정리한다 */
    async function make() {
      const ms = wages(), A = LTC.arch; if (!ms.length || busy) return; if (all().length && !(await LTC.links.ask({ title: '급여대장으로 다시 정리할까요?', sections: [], verb: '다시 정리', note: '확인했거나 고친 계약은 그대로 둡니다. 그 밖의 계약은 새로 정리한 것으로 바뀝니다.' }))) return;
      busy = true; render(); const r = await LTC.dealsMake(); busy = false; render(); toast(r.miss ? '지난 급여대장이나 일정을 일부 불러오지 못했습니다. 로그인한 뒤 다시 눌러 주세요.' : madeText(r));
    }
    /* 계약 한 건 또는 확인할 달: 달마다의 근거를 보고 고치거나 확인한다 */
    async function open(v) {
      const [sid, did, ym, svc] = v.split('|'), s = store.data.staff.find((x) => x.id === sid); if (!s) return; const d = did && (s.pastDeals || []).find((x) => x.id === did), c = !d && (s.pastChecks || []).find((x) => x.ym === ym && x.svc === svc), a = d ? d.from.slice(0, 7) : '', b = d ? d.to.slice(0, 7) : '';
      const near = wages().filter((m) => (d ? m >= a && m <= b : Math.abs((Number(m.slice(0, 4)) - Number(ym.slice(0, 4))) * 12 + Number(m.slice(5)) - Number(ym.slice(5))) <= 3)), got = (await Promise.all(near.map(async (m) => [m, ((await LTC.arch.get('wage', m)) || []).find((x) => x.id === sid)]))).filter((x) => x[1]), t = d || { svc: c.svc || 'care', from: `${c.ym}-01`, to: '', rate: c.rate || 0, unit: c.svc === 'month' ? 'month' : 'hour' }, end = d ? d.to : `${ym}-${new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5)), 0)).getUTCDate()}`;
      const rates = Array.from(new Set((s.pastDeals || []).map((x) => `${nameOf(x)} ${dot(x.from.slice(0, 7))}~${dot(x.to.slice(0, 7))} ${payOf(x)}`)));
      const dlg = K.win(`${s.name} ${d ? '지난 근로계약' : `${monthLabel(ym)} 확인`}`, `<p class="hint">${NOTE}${c ? `. ${esc(c.why)}` : ''}</p>${c && rates.length ? `<p class="hint">정리한 계약: ${rates.map(esc).join(', ')}</p>` : ''}
        <div class="grid"><label class="f">근무${LTC.ui.select(Object.entries(P.SVC), t.svc, { name: 'svc' })}</label><label class="f">금액 (${t.unit === 'month' ? '한 달' : '1시간'})<input type="text" inputmode="numeric" name="rate" value="${fmt(t.rate)}"></label><label class="f">시작일<input type="date" name="from" max="2099-12-31" value="${t.from}"></label><label class="f">끝나는 날<input type="date" name="to" max="2099-12-31" value="${end}"></label></div><label class="f">메모<textarea name="memo" rows="2">${esc((d || {}).memo || '')}</textarea></label>
        ${d && partOf(d).length ? `<h3>구성</h3><p>${partOf(d).map(([k, n]) => `${k} ${won(n)}`).join(' + ')}</p>` : ''}${d && itemOf(d).length ? `<h3>따로 받은 수당</h3><p>${itemOf(d).map(esc).join(', ')}</p>` : ''}
        <h3>급여대장 근거</h3><div class="scroll"><table class="flowlog" data-sort-keep><thead><tr><th scope="col">급여 월</th><th scope="col">근로시간</th><th scope="col">기본급</th><th scope="col">기본급÷시간</th><th scope="col">방문요양</th><th scope="col">방문목욕</th><th scope="col">소득합계</th></tr></thead><tbody>${got.map(([m, x]) => `<tr${m === ym ? ' class="on"' : ''}><td class="nw">${monthLabel(m)}</td><td class="r">${x.h ? hm(x.h) : '–'}</td><td class="r">${won(x.pay['기본급'] || 0)}</td><td class="r">${x.h ? fmt(Math.round((x.pay['기본급'] || 0) / x.h)) : '–'}</td><td class="r">${x.svc['방문요양'] ? won(x.svc['방문요양']) : '–'}</td><td class="r">${x.svc['방문목욕'] ? won(x.svc['방문목욕']) : '–'}</td><td class="r">${won(x.sum)}</td></tr>`).join('') || '<tr><td colspan="7">급여대장을 불러오지 못했습니다.</td></tr>'}</tbody></table></div>
        ${K.flow('<span>지난 급여대장</span>', K.go(`pays?v=old&id=${sid}`, '이 직원의 지난 급여대장') + K.go('contracts', '지금 급여계약'))}`, `${c ? '<button type="button" class="btn" id="dl-skip">계약 없이 확인만</button>' : ''}<button type="submit" class="btn main">${d ? '저장' : '계약으로 저장'}</button>`, (form, g, box2) => {
        const put = (fn) => { store.data.staff = store.data.staff.map((x) => (x.id === sid ? fn(Object.assign({}, x)) : x)); store.save(); box2.close(); render(); }, seen = (x) => { if (c) x.pastChecks = (x.pastChecks || []).map((y) => (y.ym === c.ym && y.svc === c.svc && y.why === c.why ? Object.assign({}, y, { ok: true }) : y)); return x; };
        const sk = form.querySelector('#dl-skip'); if (sk) sk.addEventListener('click', () => { put(seen); toast('확인한 것으로 표시했습니다.'); });
        form.addEventListener('submit', () => {
          const rate = LTC.copay ? LTC.copay.money(g('rate').value) : Number(g('rate').value.replace(/\D/g, '')), from = g('from').value, to = g('to').value; if (!rate || !from || !to || to < from) { toast(!rate ? '금액을 넣어 주세요.' : '계약 기간을 확인해 주세요.'); return; }
          const sv = g('svc').value, memo = g('memo').value.trim(), next = Object.assign({}, d || { id: store.id(), n: 1, hours: [c.h || 0, c.h || 0], items: {}, job: (got.find((x) => x[0] === ym) || [0, {}])[1].job || '' }, { svc: sv, rate, from, to, unit: sv === 'month' ? 'month' : 'hour', ok: true }); if (memo) next.memo = memo; else delete next.memo; if (!d || d.rate !== rate || d.from !== from || d.to !== to || d.svc !== sv) next.hand = true; if (d && d.rate !== rate) ['base', 'juhyu', 'annual'].forEach((k) => delete next[k]);
          put((x) => { x.pastDeals = (x.pastDeals || []).filter((y) => y.id !== next.id).concat(next).sort((p, q) => p.from.localeCompare(q.from)); return seen(x); }); toast('지난 근로계약을 저장했습니다.');
        });
      }); return dlg;
    }
    /* 인쇄: 근무자마다 한 장. 서명 칸 대신 서명본이 아님을 적는다 */
    function print() {
      const L = LTC.papers, on = store.data.staff.filter((s) => (s.pastDeals || []).length).sort(K.byName); if (!on.length) { toast('정리한 근로계약이 없습니다.'); return; }
      LTC.print.open({ title: '지난 근로계약 인쇄', start: { who: '' }, fields: () => [['who', '직원', [['', '전체']].concat(on.map((s) => [s.id, s.name]))]],
        jobs: (v) => on.filter((s) => !v.who || s.id === v.who).map((s) => () => { const memo = s.pastDeals.some((d) => d.memo); return L.list({ title: '근로계약 내용 정리표', left: `${s.name}${s.birth ? `, ${dot(s.birth)}` : ''}${s.join ? `, 입사일 ${dot(s.join)}` : ''}${s.leave ? `, 퇴사일 ${dot(s.leave)}` : ''}`, org: (store.data.org || {}).name, land: true, heads: ['연번', '근무', '계약 기간', '금액', '구성', '따로 받은 수당', '한 달 근로시간'].concat(memo ? '메모' : []), rows: s.pastDeals.map((d, i) => [i + 1, nameOf(d), `${dot(d.from)} ~ ${dot(d.to)}`, { t: payOf(d), r: true }, { t: partOf(d).map(([k, n]) => `${k} ${fmt(n)}`).join(' + '), l: true }, { t: itemOf(d).join(', '), l: true }, d.hours[1] ? range(d.hours, hm) : ''].concat(memo ? { t: d.memo || '', l: true } : [])), note: `${NOTE}입니다. 서명한 근로계약서가 아니며, 서명일은 기록이 없습니다.` }); }), none: () => '정리한 근로계약이 없습니다.' });
    }
    return { view, make, open, print };
  };
})();
