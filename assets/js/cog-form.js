/* 인지기능평가 서식: 어떤 방법으로 했는지에 따라 쓸 칸을 고르고, 영역별 점수와 빠진 것을 알려 주고, 그림 칸을 움직인다.
   근거: 2027 방문요양 평가매뉴얼 16번(대면, 해당급여직원 또는 외부 전문기관, 반기 1회, 신규는 급여 시작일까지), 평가 QnA Q54~57(그림 등 도구의 모든 기록, 치매진단 자료의 유효기간) */
(function (root) {
  const LTC = root.LTC = root.LTC || {}, K = LTC.formKit, SP = K.SPECS.cog, R = K.rowsOf(SP), k = (re) => (R.find((r) => r.type !== 'h' && re.test(r.label)) || {}).key;
  const KEY = { how: k(/^평가 방법$/), tool: k(/^검사 도구$/), meet: k(/^만나서 검사$/), pic: k(/^도형모사 그림$/), ext: k(/^검사한 기관$/), extDay: k(/^검사한 날$/), paper: k(/^자료 종류$/), from: k(/^유효기간 시작$/), to: k(/^유효기간 끝$/), given: k(/^발급일$/), why: k(/^검사하기 어려운 까닭$/), look: k(/^대신 확인한 자료$/), use: k(/^계획에 반영할 것$/), real: k(/^실제 생년월일/) };
  /* 만 나이. 실제 생년월일이 주민등록과 다르면 실제 것으로 센다 */
  const ageOf = (rec, c) => { const own = ((rec || {}).form || {})[KEY.real], b = own || (c || {}).birth || '', d = (rec || {}).date || ''; if (!/^\d{4}-\d{2}-\d{2}$/.test(b) || !/^\d{4}-\d{2}-\d{2}$/.test(d) || d < b) return ''; return `${Number(d.slice(0, 4)) - Number(b.slice(0, 4)) - (d.slice(5) < b.slice(5) ? 1 : 0)}세${own ? ' (실제 생년월일)' : ''}`; };
  const HOW = { staff: 0, out: 1, sick: 2, cannot: 3 }, how = (f) => (f && f[KEY.how] !== undefined ? Number(f[KEY.how]) : 0), cist = (f) => !(f && Number(f[KEY.tool]) > 0), PATH = /^[ML\d ]{4,20000}$/, pathOf = (d) => (PATH.test(d || '') ? d : '');
  const START = /^\d{4}-\d{2}-\d{2}$/;
  /* 이 줄을 지금 쓰는가: 평가 방법과 도구에 따라 */
  function on(r, f) {
    const h = how(f), t = SP.sections[r.secNo].t, sub = r.type === 'h' ? r.label : r.sub;
    if (t === '점수표') return h <= 1 && cist(f); if (t === '그림과 답') return h <= 1;
    if (/^외부/.test(sub)) return h === 1; if (/^치매진단/.test(sub)) return h === 2; if (/^검사하기 어려운/.test(sub)) return h === 3; if (/^검사한/.test(sub)) return h <= 1; return true;
  }
  /* 지금 쓰지 않는 칸의 값은 남기지 않는다 */
  function tidy(f) { const out = Object.assign({}, f); R.forEach((r) => { if (r.type === 'h' || on(r, f)) return; Object.keys(out).forEach((x) => { if (x === r.key || x.startsWith(`${r.key}:`) || x.startsWith(`${r.key}>`)) delete out[x]; }); }); return out; }
  /* 영역별 점수 [{name, got, max, left}] */
  function domains(f) {
    const v = f || {}, by = []; R.filter((r) => r.type === 'n').forEach((r) => { const name = r.sub.replace(/\s*\(.*$/, ''); let d = by.find((x) => x.name === name); if (!d) by.push(d = { name, got: 0, max: 0, left: 0 }); d.max += r.max; if (v[r.key] === undefined) d.left += 1; else d.got += Number(v[r.key]) || 0; });
    return by.some((d) => d.got || d.left < R.filter((r) => r.type === 'n' && r.sub.startsWith(d.name)).length) ? by : [];
  }
  const empty = (f) => R.filter((r) => r.type === 'n' && (f || {})[r.key] === undefined), over = (f) => R.find((r) => r.type === 'n' && Number((f || {})[r.key]) > r.max);
  /* 평가에서 볼 때 빠진 것. o {start 급여 시작일, files 붙인 파일 수, prev 앞 검사} → [글] */
  function lack(rec, o) {
    const f = rec.form || {}, h = how(f), out = [], x = o || {}, files = x.files !== undefined ? x.files : (rec.file ? 1 : 0) + (rec.more || []).length;
    if (!rec.date) out.push('평가한 날'); if (!rec.staffId) out.push('작성자');
    if (h <= 1) {
      if (cist(f) && h === 0) { const e = empty(f); if (e.length) out.push(e.length === R.filter((r) => r.type === 'n').length ? '문항별 점수' : `점수 안 적은 문항: ${e.map((r) => r.label).join(', ')}`); } else if (rec.score === undefined || rec.score === '') out.push('총점');
      if (h === 0 && f[KEY.meet] === undefined) out.push('만나서 검사했는지'); if (h === 1 && !f[KEY.ext]) out.push('검사한 기관');
      if (!pathOf(f[KEY.pic]) && !files) out.push(h === 0 ? '수급자가 직접 그린 그림 (화면에 그리거나 검사지 붙이기)' : '검사 결과지 붙이기');
    } else if (h === 2) {
      if (f[KEY.paper] === undefined) out.push('치매진단 자료 종류'); if (!f[KEY.from] || !f[KEY.to]) out.push('자료의 유효기간'); else if (f[KEY.to] < f[KEY.from]) out.push('유효기간 끝이 시작보다 빠름'); else if (rec.date && !covers(rec, halfOf(rec.date))) out.push('유효기간이 이 반기에 걸치지 않음');
      if (!files) out.push('처방전이나 진단서 붙이기');
    } else { if (f[KEY.why] === undefined) out.push('검사하기 어려운 까닭'); if (f[KEY.look] === undefined) out.push('대신 확인한 자료'); }
    if (h <= 1 && !rec.result) out.push('판정'); if (START.test(x.start || '') && !x.prev && rec.date > x.start) out.push(`급여 시작일(${x.start.replace(/-/g, '.')})보다 늦게 평가함`);
    return out;
  }
  const halfOf = (d) => (d.slice(5, 7) <= '06' ? [`${d.slice(0, 4)}-01-01`, `${d.slice(0, 4)}-06-30`] : [`${d.slice(0, 4)}-07-01`, `${d.slice(0, 4)}-12-31`]);
  /* 치매진단 자료로 대신한 기록은 자료의 유효기간이 걸친 반기도 채운다 */
  function covers(rec, p) { const f = rec.form || {}; if (rec.type && rec.type !== 'cog') return false; return how(f) === 2 && START.test(f[KEY.from] || '') && START.test(f[KEY.to] || '') && f[KEY.from] <= p[1] && f[KEY.to] >= p[0]; }
  /* 기록이 그 기간의 것인가: 쓴 날이 들었거나, 치매진단 자료의 유효기간이 걸쳤거나 */
  const inside = (rec, from, to) => (rec.date >= from && rec.date <= to) || covers(rec, [from, to]);
  /* 인쇄할 때 점수 아래에 붙는 영역별 요약 */
  const lines = (rec, c) => { const age = how(rec.form) <= 1 ? ageOf(rec, c) : '', l = how(rec.form) <= 1 && cist(rec.form) ? domains(rec.form) : []; return (age ? [['검사한 날 만 나이', age]] : []).concat(l.length ? [['영역별 점수', l.map((d) => `${d.name} ${d.got}/${d.max}`).join(', ')]] : []); };
  LTC.cogForm = { KEY, HOW, how, on, tidy, domains, empty, over, lack, covers, inside, lines, ageOf, pathOf };
  if (typeof document === 'undefined') return;

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  /* 기록 창에 붙인다. o {start, prev 앞 검사 기록, old 고치는 기록} */
  function bind(form, o) {
    const x = o || {}, box = form.querySelector('.fk'), q = (n) => box.querySelector(`[name="${n.replace(/"/g, '\\"')}"]`), secs = Array.from(box.querySelectorAll('.fk-sec')), F = (n) => form.elements.namedItem(n);
    const score = secs[SP.sections.findIndex((s) => s.t === '점수표')], end = secs[SP.sections.findIndex((s) => s.t === '결과와 반영')];
    if (score) { const d = document.createElement('div'); d.className = 'cg-bar no-print'; d.innerHTML = '<b></b><span></span><button type="button" class="btn small" data-cgzero>빈 문항은 0점으로</button>'; score.appendChild(d); }
    if (end) { const d = document.createElement('div'); d.className = 'cg-end'; d.dataset.may = '1'; end.querySelector('h3').after(d); }
    const rowOf = (r) => { const e = r.type === 'k' ? box.querySelector(`[data-sg="${r.key.replace(/"/g, '\\"')}"]`) : q(r.key); return e && e.closest('.fk-row'); };
    const aged = !!(x.old && !(x.old.form && x.old.form[KEY.how] !== undefined));   // 이 칸들이 생기기 전에 쓴 기록은 새 칸을 빨갛게 보이지 않는다
    const files = () => (form.querySelectorAll('.nt-f1:not(.rm)').length) + (F('nfile') ? F('nfile').files.length : 0);
    function show() {
      const f = K.collect(SP, form), h = how(f), rec = { type: 'cog', form: f, date: F('date').value, staffId: F('staffId').value, score: F('score').value, result: F('result').value };
      SP.sections.forEach((s, i) => { const l = R.filter((r) => r.secNo === i), any = l.some((r) => r.type !== 'h' && on(r, f)), h4 = Array.from(secs[i].querySelectorAll('h4')); let hn = 0;
        secs[i].classList.toggle('fk-gone', !any); if (any && !(aged && s.t !== '점수표')) secs[i].removeAttribute('data-may'); else secs[i].dataset.may = '1'; const nb = form.querySelector(`.fk-nav [data-fksec="${i}"]`); if (nb) { nb.hidden = !any; if (!any && nb.getAttribute('aria-pressed') === 'true') form.querySelector('.fk-nav [data-fksec="0"]').click(); }
        l.forEach((r) => { if (r.type === 'h') { if (h4[hn]) h4[hn].hidden = !on(r, f); hn += 1; return; } const w = rowOf(r); if (w) w.hidden = !on(r, f); }); });
      const sb = F('score').closest('.f'); sb.classList.toggle('cg-off', h > 1); if (h > 1 || aged) sb.dataset.may = '1'; else sb.removeAttribute('data-may'); if (h > 1 && F('score').value) F('score').value = ''; if (h === 2 && !F('result').value) F('result').value = '치매진단';
      const D = domains(f), left = empty(f).length, sum = D.reduce((a, d) => a + d.got, 0), bar = box.querySelector('.cg-bar'); if (bar) { bar.querySelector('b').textContent = `합계 ${sum} / 30점`; bar.querySelector('span').textContent = left ? `안 적은 문항 ${left}개` : '모든 문항을 적었습니다'; bar.querySelector('button').hidden = !left || !D.length; }
      const e = box.querySelector('.cg-end'); if (e) { const P = x.prev && x.prev.form ? domains(x.prev.form) : [], L = lack(rec, { start: x.start, prev: x.prev, files: files() }), dot = (d) => (d || '').replace(/-/g, '.');
        const was = x.prev ? `<p class="cg-was">앞 검사 ${dot(x.prev.date)}${x.prev.score !== undefined ? ` ${x.prev.score}점` : ''}${x.prev.result ? `, ${esc(x.prev.result)}` : ''}${h <= 1 && rec.score !== '' && x.prev.score !== undefined ? `. 이번에 ${Number(rec.score) === x.prev.score ? '같음' : `${Math.abs(Number(rec.score) - x.prev.score)}점 ${Number(rec.score) > x.prev.score ? '높아짐' : '낮아짐'}`}` : ''}</p>` : '';
        e.innerHTML = `${h <= 1 && cist(f) ? `<table class="cg-t" data-nonum data-sort-keep><thead><tr><th scope="col">영역</th>${(D.length ? D : domains(Object.fromEntries(R.filter((r) => r.type === 'n').map((r) => [r.key, 0])))).map((d) => `<th scope="col">${esc(d.name)}</th>`).join('')}<th scope="col">총점</th></tr></thead><tbody><tr><th scope="row">이번 점수</th>${D.length ? D.map((d) => `<td>${d.got} / ${d.max}</td>`).join('') : '<td>–</td>'.repeat(6)}<td><b>${D.length ? `${sum} / 30` : '–'}</b></td></tr>${P.length ? `<tr><th scope="row">앞 검사</th>${P.map((d) => `<td>${d.got} / ${d.max}</td>`).join('')}<td>${P.reduce((a, d) => a + d.got, 0)} / 30</td></tr>` : ''}</tbody></table>` : ''}${was}
          <div class="cg-lack${L.length ? '' : ' ok'}"><b>${L.length ? '평가 전에 채울 것' : '평가에 필요한 칸을 모두 채웠습니다'}</b>${L.length ? `<ul>${L.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}</div>`; }
    }
    form.addEventListener('input', show); form.addEventListener('change', show); form.addEventListener('click', (e) => { if (e.target.closest('.nt-rm, [data-fkwipe]')) setTimeout(show, 0); const z = e.target.closest('[data-cgzero]'); if (!z) return; const f = K.collect(SP, form); empty(f).forEach((r) => { q(r.key).value = '0'; }); const one = q(R.find((r) => r.type === 'n').key); one.dispatchEvent(new Event('input', { bubbles: true })); one.dispatchEvent(new Event('change', { bubbles: true })); });
    R.forEach((r) => { if (!r.star && ['t', 'T', 'd', 'c', 'r'].includes(r.type)) { const w = rowOf(r); if (w) w.dataset.may = '1'; } }); show(); return show;
  }
  LTC.cogForm.bind = bind;
})(typeof window !== 'undefined' ? window : globalThis);
