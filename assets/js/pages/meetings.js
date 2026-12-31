/* 회의록: 사례관리 회의, 직원 회의, 운영위원회. 쓰고, 한 건씩 인쇄하고, 엑셀로 받는다 */
(() => {
  const LTC = window.LTC, { store } = LTC, M = LTC.meet;
  const { app, bar, esc, start, render, toast, select } = LTC.ui;
  const K = LTC.kit, f = { q: '', year: '', kind: '' }, { box, find, hit, line } = K.filters(f), today = K.today;
  const list = () => { if (!Array.isArray(store.data.meetings)) store.data.meetings = []; return store.data.meetings; };
  const sn = (id) => (store.data.staff.find((s) => s.id === id) || {}).name || '', cn = (id) => (store.data.clients.find((c) => c.id === id) || {}).name || '';
  const year = () => f.year || LTC.ui.ym.slice(0, 4), years = () => Array.from(new Set([today().slice(0, 4), LTC.ui.ym.slice(0, 4)].concat(list().map((m) => m.date.slice(0, 4))))).sort().reverse().map((y) => [y, y]);

  const nPeople = (m) => m.staffIds.length + (m.others ? m.others.split(',').filter((x) => x.trim()).length : 0);
  start(() => {
    if (!f.year) f.year = year();
    const y = year(), all = list().filter((m) => m.date.slice(0, 4) === y), mine = all.filter((m) => (!f.kind || m.kind === f.kind) && hit(m.topic, m.text, m.plan, cn(m.clientId))).sort((a, b) => b.date.localeCompare(a.date)), sum = M.summary(list(), y), now = today(), lack = [[0, '상반기', `${y}-01-01`], [1, '하반기', `${y}-07-01`]].filter(([i, , from]) => !sum.case[i] && from <= now).map(([, l]) => l);
    app.innerHTML = `${bar('회의록', '<button type="button" class="btn" id="mt-xlsx">엑셀로 받기</button><button type="button" class="btn main" id="mt-new">회의록 쓰기</button>')}
      ${line(`${find('주제, 내용, 수급자')}${box('year', '연도', years())}${box('kind', '종류', [['', '전체']].concat(M.KINDS))}${lack.length ? `<button type="button" class="btn small warn" id="mt-case">${lack.join('·')} 사례관리 회의가 없습니다</button>` : ''}`, `${mine.length}건`)}
      ${K.table(['회의일', '종류', '주제', '참석', '정한 것', '이어진 곳'], mine.map((m) => `<tr>${K.click(`edit=${m.id}`, K.cell('done', m.date.replace(/-/g, '.')))}<td class="nw">${esc(M.label(m.kind))}</td><td class="l">${m.clientId ? `<b>${K.nameLink(m.clientId, cn(m.clientId))}</b> ` : ''}${esc(m.topic || '')}</td><td>${nPeople(m)}명</td><td class="l">${esc(m.plan || '') || '<span class="mut">–</span>'}</td>
        ${m.kind !== 'case' ? '<td class="mut">–</td>' : K.click(`edit=${m.id}`, !m.apply ? K.cell('todo', '급여 반영 쓰기') : !m.review ? K.cell('todo', '회의 평가 쓰기') : K.cell('done', '반영하고 평가함'))}</tr>`),
      { cls: 'od', none: all.length ? '고른 조건에 맞는 회의록이 없습니다.' : `${y}년에 쓴 회의록이 없습니다.`, hint: '사례관리 회의는 반기마다 한 번 이상 하고, 다음 날부터 30일 안에 급여에 반영하고 평가합니다. 회의일을 누르면 고치거나 인쇄합니다.' })}${K.DIALOG}`;
    const id = (/[?&]open=([^&]+)/.exec(location.search) || [])[1]; if (id && !start.opened) { start.opened = true; const m = list().find((x) => x.id === decodeURIComponent(id)); if (m) { f.year = m.date.slice(0, 4); setTimeout(() => open('', m.id), 0); } }
  });

  function open(k, id, keep) {
    const old = list().find((m) => m.id === id), m = old || Object.assign({ date: today(), staffIds: [], by: '' }, keep, { kind: k }), isCase = m.kind === 'case', dlg = document.getElementById('dlg');
    const staff = store.data.staff.filter((s) => !s.leave || m.staffIds.includes(s.id)).sort((a, b) => a.name.localeCompare(b.name, 'ko'));
    const clients = [['', '고르기']].concat(store.data.clients.slice().sort((a, b) => a.name.localeCompare(b.name, 'ko')).map((c) => [c.id, c.name]));
    const ta = (name, label, rows) => `<label class="f" style="margin-top:14px">${label}<textarea name="${name}" rows="${rows || 3}">${esc(m[name] || '')}</textarea></label>`;
    const dayIn = (n, l) => `<label class="f">${l}<input type="date" name="${n}" value="${esc(m[n] || '')}"></label>`, day = (n, l) => `<div class="ag"><div class="grid2">${dayIn(n, l)}</div></div>`;
    if (dlg.open) dlg.close(); dlg.innerHTML = `<form method="dialog" class="win lk-win" novalidate><div class="body"><h2 id="dlg-title">${esc(M.label(m.kind))} ${old ? '고치기' : '쓰기'}</h2>
      ${old ? '' : `<h3>종류</h3>${K.radios('kind', M.KINDS, m.kind, '회의 종류')}`}
      <div class="grid2"><label class="f">회의한 날<input type="date" name="date" value="${esc(m.date)}"></label><label class="f">시각·장소<input type="text" name="place" value="${esc(m.place || '')}" placeholder="예: 14:00 사무실"></label>
        ${isCase ? `<label class="f">대상 수급자${select(clients, m.clientId || '', { name: 'clientId' })}</label>` : ''}<label class="f">작성자${select([['', '고르기']].concat(staff.map((s) => [s.id, s.name])), m.by || '', { name: 'by' })}</label></div>
      <fieldset class="rt-row"><legend>참석한 직원</legend><div class="nt-people">${staff.map((s) => `<label class="check"><input type="checkbox" name="who" value="${s.id}"${m.staffIds.includes(s.id) ? ' checked' : ''}> ${esc(s.name)}</label>`).join('')}</div>
        <label class="f" style="margin-top:10px">그 밖의 참석자 (쉼표로 나눔)<input type="text" name="others" value="${esc(m.others || '')}" placeholder="예: 보호자 대표, 지역 위원"></label></fieldset>
      ${ta('topic', isCase ? '선정 사유 (문제점)' : '안건', 2)}${ta('text', '회의 내용', 5)}${ta('plan', isCase ? '사례관리 계획' : '결정한 것', 3)}${isCase ? `<h3>참석한 사람의 의견과 서명</h3><p class="hint" id="mt-lack"></p><div class="scroll"><table class="ag-t mt-say" data-nonum><thead><tr><th scope="col">이름</th><th scope="col">의견 (없으면 ‘의견 없음’)</th><th scope="col">서명</th></tr></thead><tbody></tbody></table></div><h3>급여에 반영</h3>${day('applyOn', '반영한 날')}${ta('apply', '반영한 것', 2)}<h3>회의 평가</h3><div class="ag"><div class="grid2">${dayIn('reviewOn', '평가한 날')}<label class="f">평가한 사람${select([['', '고르기']].concat(staff.map((s) => [s.id, s.name])), m.reviewBy || '', { name: 'reviewBy' })}</label><label class="f">선정 사유 해결${select([['', '고르기'], ['해결됨', '해결됨'], ['해결 안 됨', '해결 안 됨']], m.solved || '', { name: 'solved' })}</label></div></div>${ta('review', '평가 내용', 2)}${ta('more', '더 할 일 (해결되지 않았을 때)', 2)}` + K.flow(K.go('board?g=c-consult', '방문상담'), `${K.go('board?g=c-plan', '급여제공계획')}${K.go('board?g=c-case', '직원변경·사례관리')}`) : ''}</div>
      <div class="foot">${old ? '<button type="button" class="btn danger" id="mt-del">회의록 지우기</button><button type="button" class="btn" id="mt-print">인쇄</button>' : ''}<button type="submit" class="btn main">저장</button><button type="button" class="btn" id="mt-cancel">닫기</button></div></form>`;
    dlg.querySelector('form').paper = () => LTC.papers.meeting(m, store.data);
    if (old && LTC.steps) { const l = list().filter((x) => x.kind === old.kind).sort((a, b) => b.date.localeCompare(a.date)); dlg.querySelector('form').steps = LTC.steps(l, l.indexOf(old), (x) => x.date.replace(/-/g, '.'), (x) => open(x.kind, x.id)); }
    const form = dlg.querySelector('form'), f2 = (n) => form.elements.namedItem(n);
    /* 참석한 사람을 고르면 의견과 서명 줄이 생긴다. 적던 의견과 서명은 그대로 둔다 */
    const said = {}; (m.say || []).forEach((x) => { said[x.staffId] = { t: x.t || '', sg: x.sg || '' }; });
    const whos = () => Array.from(form.querySelectorAll('[name=who]:checked')).map((x) => x.value), keepSay = () => form.querySelectorAll('.mt-say tr[data-w]').forEach((tr) => { said[tr.dataset.w] = { t: tr.querySelector('input').value, sg: LTC.signPad.signOf(tr, `w${tr.dataset.w}`) }; });
    const drawSay = () => { if (!isCase) return; keepSay(); const tb = form.querySelector('.mt-say tbody'), l = whos(); tb.innerHTML = l.length ? l.map((w) => { const x = said[w] || { t: '', sg: '' }; return `<tr data-w="${esc(w)}"><th scope="row">${esc(sn(w))}</th><td><input type="text" value="${esc(x.t)}" maxlength="500" aria-label="${esc(sn(w))} 의견"></td><td class="mt-sg">${LTC.signPad.pad(`w${esc(w)}`, esc(sn(w)), x.sg)}</td></tr>`; }).join('') : '<tr><td colspan="3">참석한 직원을 체크하면 여기에 줄이 생깁니다.</td></tr>'; LTC.signPad.pads(tb); const no = M.short({ staffIds: l, others: f2('others').value }, store.data.staff), p = form.querySelector('#mt-lack'); p.textContent = no ? `아직 모자란 것: ${no}. 3명 이상이고 시설장과 요양보호사가 함께해야 평가에서 인정됩니다.` : ''; p.hidden = !no; };
    drawSay(); form.addEventListener('change', (e) => { if (e.target.name === 'who' || e.target.name === 'others') drawSay(); }); form.addEventListener('click', (e) => { const b = e.target.closest('[data-sgx]'); if (!b) return; const o = b.parentNode.querySelector('.sg-pad'); o.querySelector('path').setAttribute('d', ''); o.querySelector('.sg-hint').hidden = false; });
    form.addEventListener('click', async (e) => {
      if (e.target.id === 'mt-cancel') dlg.close();
      if (e.target.id === 'mt-print') { dlg.close(); print(old.id); }
      if (e.target.id === 'mt-del') { dlg.close(); if (!(await LTC.links.ask({ title: `${old.date} ${M.label(old.kind)} 회의록을 지울까요?`, sections: LTC.links.meeting(store.data, old) }))) return; store.data.meetings = list().filter((x) => x.id !== old.id); store.save(); render(); toast('회의록을 지웠습니다.'); }
    });
    form.addEventListener('change', (e) => { if (e.target.name === 'kind') open(e.target.value, '', { date: f2('date').value, place: f2('place').value, by: f2('by').value, others: f2('others').value, topic: f2('topic').value, text: f2('text').value, plan: f2('plan').value, staffIds: Array.from(form.querySelectorAll('[name=who]:checked')).map((x) => x.value) }); });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      keepSay(); const g2 = (n) => (f2(n) ? f2(n).value : '');
      if (isCase && g2('applyOn') && g2('applyOn') <= f2('date').value) { toast('반영한 날은 회의 다음 날부터 넣습니다.'); return; }
      const rec = M.clean({ applyOn: g2('applyOn'), reviewOn: g2('reviewOn'), reviewBy: g2('reviewBy'), solved: g2('solved'), more: g2('more'), say: Object.keys(said).map((w) => Object.assign({ staffId: w }, said[w])), id: old ? old.id : store.id(), kind: m.kind, date: f2('date').value, place: f2('place').value, clientId: f2('clientId') ? f2('clientId').value : '', by: f2('by').value, staffIds: Array.from(form.querySelectorAll('[name=who]:checked')).map((x) => x.value), others: f2('others').value, topic: f2('topic').value, text: f2('text').value, plan: f2('plan').value, apply: f2('apply') ? f2('apply').value : '', review: f2('review') ? f2('review').value : '' });
      if (!rec) { toast('회의한 날을 넣어 주세요.'); return; }
      if (isCase && !rec.clientId) { toast('대상 수급자를 골라 주세요.'); return; }
      store.data.meetings = list().filter((x) => x.id !== rec.id).concat(rec); store.save(); dlg.close(); render(); toast('저장했습니다.');
    });
    LTC.notes.star(dlg.querySelector('form'), LTC.notes.REQ[isCase ? 'caseMeet' : 'meet']);
    dlg.showModal();
  }

  const print = (id) => LTC.print.open({ title: '회의록 인쇄', start: { id, kind: 'both' }, fields: () => [['id', '회의', list().slice().sort((a, b) => b.date.localeCompare(a.date)).map((m) => [m.id, `${m.date.replace(/-/g, '.')} ${M.label(m.kind)}${m.clientId ? ` ${cn(m.clientId)}` : ''}`])], ['kind', '종이', [['both', '회의록과 서명 목록'], ['text', '회의록'], ['sign', '서명 목록']]]],
    jobs: (v) => { const m = list().find((x) => x.id === v.id); return m ? [v.kind !== 'sign' && (() => LTC.papers.meeting(m, store.data)), v.kind !== 'text' && (() => LTC.papers.meeting(m, store.data, 'sign'))] : []; } });

  K.clicks({ edit: (id) => open('', id) }, { 'mt-new': () => open(f.kind || 'case'), 'mt-case': () => open('case'),
    'mt-xlsx': () => LTC.ui.download(`회의록_${year()}.xlsx`, LTC.sheet.writeXlsx(M.rowsOf(list().filter((m) => m.date.slice(0, 4) === year()), store.data.clients, store.data.staff), '회의록')) });
})();
