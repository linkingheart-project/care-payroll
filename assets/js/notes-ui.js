/* 수급자·직원 기록을 쓰는 공용 부품: 여러 화면(수급자 관리, 직원 관리, 기록 화면)에서 같은 카드와 쓰기 창을 쓴다 */
(() => {
  const LTC = window.LTC, { store } = LTC, N = LTC.notes;
  const { esc, render, toast, select } = LTC.ui;
  const KEYS = { client: 'notes', staff: 'snotes' };
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const recsOf = (who) => { const k = KEYS[who]; if (!Array.isArray(store.data[k])) store.data[k] = []; return store.data[k]; };
  const sn = (id) => (store.data.staff.find((s) => s.id === id) || {}).name || '';
  const tabsOf = (who) => (who === 'staff' ? N.STAFF_TABS : N.TABS);
  /* 한 사람의 기록 카드. keys: 보여 줄 묶음(assess, consult, duty, guide / cert, edu, health, talk). bare: 카드 테두리 없이 */
  function card(p, who, keys, bare) {
    return keys.map((key) => {
      const types = Object.keys(N.TYPES).filter((k) => N.whoOf(k) === who && N.TYPES[k].tab === key), label = (tabsOf(who).find(([k]) => k === key) || ['', key])[1];
      const list = recsOf(who).filter((r) => r.clientId === p.id && types.includes(r.type)).sort((a, b) => b.date.localeCompare(a.date));
      const inner = `<div class="actions nt-new no-print">${types.map((k) => `<button type="button" class="btn small" data-nnew="${k}" data-nwho="${who}" data-npid="${p.id}">${esc(N.TYPES[k].label)} 새로 쓰기</button>`).join('')}</div>
        ${list.length ? `<div class="scroll"><table class="nt-t"><thead><tr><th scope="col">날짜</th><th scope="col">종류</th><th scope="col">결과·구분</th><th scope="col">작성자</th><th scope="col" class="l">내용</th><th scope="col"></th></tr></thead>
          <tbody>${list.map((r) => `<tr><td class="nw">${esc(r.date)}</td><td class="nw">${esc(N.TYPES[r.type].label)}</td><td>${esc(N.summaryOf(r))}${r.result === '고위험' || r.result === '치매진단' || r.result === '유소견' || r.result === '재검' || (r.type === 'grief' && !r.action) ? ' <span class="pill err">확인</span>' : ''}</td><td class="nw">${esc(sn(r.staffId)) || '–'}</td><td class="l nt-text">${esc(([r.type === 'cert' || r.type === 'edu' ? r.to : '', r.text].filter(Boolean).join(' · ') || Object.values(r.areas || {}).join(' / ') || '').slice(0, 90))}</td><td class="nw"><button type="button" class="link no-print" data-nedit="${r.id}" data-nwho="${who}" data-npid="${p.id}">고치기</button></td></tr>`).join('')}</tbody></table></div>`
        : `<p class="hint">아직 적은 ${esc(label)} 기록이 없습니다.</p>`}`;
      return bare ? inner : `<section class="dcard"><h3>${esc(label)}</h3>${inner}</section>`;
    }).join('');
  }
  function click(e) {
    const b = e.target.closest('[data-nnew],[data-nedit]');
    if (!b) return false;
    open(b.dataset.nwho, b.dataset.npid, b.dataset.nnew || '', b.dataset.nedit || '');
    return true;
  }
  function open(who, sel, type, id, preset) {
    const KEY = KEYS[who], recs = () => recsOf(who), pool = () => (who === 'staff' ? store.data.staff : store.data.clients);
    const old = recs().find((r) => r.id === id), T = N.TYPES[old ? old.type : type], ty = old ? old.type : type, dlg = document.getElementById('dlg');
    const r = old || { date: today(), staffId: '', kind: (preset && preset.kind) || (T.kinds || [])[0], method: (T.methods || [])[0] };
    const people = [['', '고르기']].concat(store.data.staff.filter((s) => !s.leave || s.id === r.staffId).sort((a, b) => a.name.localeCompare(b.name, 'ko')).map((s) => [s.id, s.name]));
    dlg.classList.toggle('big', !!T.areas);
    dlg.innerHTML = `<form method="dialog" novalidate><div class="body"><h2 id="dlg-title">${esc(T.label)} ${old ? '고치기' : '새로 쓰기'}</h2>
      <div class="grid2"><label class="f">${T.dateLabel || (ty === 'guide' ? '제공한 날' : ty === 'consult' ? '상담한 날' : '평가한 날')}<input type="date" name="date" value="${esc(r.date)}" max="${today()}"></label><label class="f">${ty === 'guide' ? '제공한 직원' : '작성자'}${select(people, r.staffId || '', { name: 'staffId' })}</label></div>
      ${T.kinds || T.methods || T.to ? `<div class="grid2" style="margin-top:14px">${T.kinds ? `<label class="f">구분${select(T.kinds.map((k) => [k, k]), r.kind, { name: 'kind' })}</label>` : ''}${T.methods ? `<label class="f">방법${select(T.methods.map((k) => [k, k]), r.method, { name: 'method' })}</label>` : ''}${T.to ? `<label class="f">${esc(T.to)}<input type="text" name="to" value="${esc(r.to || '')}"></label>` : ''}${T.results && !T.score ? `<label class="f">결과${select(T.results.map((k) => [k, k]), r.result || T.results[0], { name: 'result' })}</label>` : ''}</div>` : ''}
      ${T.score ? `<div class="grid2" style="margin-top:14px"><label class="f">점수 (${T.score[0]}~${T.score[1]}점)<input type="number" name="score" min="${T.score[0]}" max="${T.score[1]}" value="${r.score === undefined ? '' : r.score}"></label>${T.results ? `<label class="f">결과${select(T.results.map((k) => [k, k]), r.result || T.results[0], { name: 'result' })}</label>` : `<p class="f">판정<output id="nt-judge" class="nt-judge">${r.score === undefined ? '점수를 넣으면 나옵니다' : esc(T.judge(r.score))}</output><span class="hint">${esc(T.hint)}</span></p>`}</div>` : ''}
      ${T.areas ? `<div class="nt-areas">${T.areas.map((a, i) => `<label class="f">${i + 1}. ${esc(a)}<textarea name="area${i}" rows="2">${esc((r.areas || {})[a] || '')}</textarea></label>`).join('')}</div>` : ''}
      <label class="f" style="margin-top:14px">${T.textLabel || (T.areas ? '그 밖에 적을 것' : ty === 'guide' ? '메모' : ty === 'consult' ? '상담 내용' : '특이사항')}<textarea name="text" rows="${ty === 'consult' || ty === 'talk' || ty === 'grief' ? 5 : 2}">${esc(r.text || '')}</textarea></label>
      ${T.action ? `<label class="f" style="margin-top:14px">${esc(T.action)}<textarea name="action" rows="2">${esc(r.action || '')}</textarea></label>` : ''}</div>
      <div class="foot">${old ? '<button type="button" class="btn danger" id="nt-del">기록 지우기</button>' : ''}<button type="button" class="btn" id="nt-cancel">취소</button><button type="submit" class="btn main">저장</button></div></form>`;
    const form = dlg.querySelector('form'), f = (n) => form.elements.namedItem(n);
    form.addEventListener('input', (e) => { const j = form.querySelector('#nt-judge'); if (e.target.name === 'score' && j) j.textContent = e.target.value === '' ? '점수를 넣으면 나옵니다' : T.judge(Number(e.target.value)); });
    form.addEventListener('click', async (e) => {
      if (e.target.id === 'nt-cancel') dlg.close();
      if (e.target.id === 'nt-del') { dlg.close(); if (!(await LTC.ui.ask(`${old.date} ${T.label} 기록을 지울까요? 되돌릴 수 없습니다.`))) return; store.data[KEY] = recs().filter((x) => x.id !== old.id); store.save(); render(); toast('기록을 지웠습니다.'); }
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const date = f('date').value;
      if (!date) { toast('날짜를 넣어 주세요.'); return; }
      if (T.score && !T.results && f('score').value === '') { toast('점수를 넣어 주세요.'); return; }
      const areas = {}; (T.areas || []).forEach((a, i) => { areas[a] = f(`area${i}`).value; });
      const got = N.put(recs(), { id: old ? old.id : '', clientId: sel, type: ty, date, staffId: f('staffId').value, kind: f('kind') ? f('kind').value : '', method: f('method') ? f('method').value : '', to: f('to') ? f('to').value : '', score: f('score') ? f('score').value : '', result: f('result') ? f('result').value : '', text: f('text').value, action: f('action') ? f('action').value : '', areas }, store.id);
      if (!got) { toast('저장하지 못했습니다. 날짜를 확인해 주세요.'); return; }
      store.data[KEY] = got.list; N.touchFlow(pool().find((c) => c.id === sel), got.rec);
      store.save(); dlg.close(); render(); toast('저장했습니다.');
    });
    dlg.showModal();
  }

  LTC.notesUI = { card, click, open, recsOf };
})();
