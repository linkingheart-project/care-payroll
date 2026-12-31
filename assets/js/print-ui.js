/* 인쇄 창: 종이 모양을 먼저 보여 주고, 위에서 종류·기간·대상을 고친 뒤 인쇄한다.
   open({ title, fields(v) → [[이름, 글, 목록]], sign, jobs(v) → [() => 종이 글], none(v) → 자료가 없을 때의 글, start }) */
(() => {
  const LTC = window.LTC, { esc, select } = LTC.ui, P = LTC.papers;
  const text = (el) => { const act = el.querySelector && el.querySelector('.cb > span'); if (act && /(쓰기|넣기|열기|고치기|맞추기|보기|보내기)$/.test(act.textContent.trim())) return ''; const c = el.cloneNode(true); c.querySelectorAll('.sr,.no-print,i.mdot').forEach((x) => x.remove()); c.querySelectorAll('small,br').forEach((x) => x.before(' ')); return c.textContent.replace(/\s+/g, ' ').trim(); };
  function open(o) {
    const v = Object.assign({ sign: true }, o.start); let turn = 0;
    const dlg = document.createElement('dialog'); dlg.id = 'pp-dlg'; dlg.setAttribute('aria-labelledby', 'pp-title');
    dlg.innerHTML = `<div class="ppw"><div class="ppw-top"><h2 id="pp-title">${esc(o.title || '인쇄')}</h2><div class="ppw-f"></div><b class="ppw-n" aria-live="polite"></b></div><div class="ppw-body" tabindex="0" role="region" aria-label="종이 미리보기"></div><div class="foot"><button type="button" class="btn main" data-pp="go">인쇄</button><button type="button" class="btn" data-pp="close">닫기</button></div></div>`;
    document.body.appendChild(dlg); const $ = (s) => dlg.querySelector(s), out = $('.ppw-body'), num = $('.ppw-n'), goBtn = $('[data-pp=go]');
    const fit = () => { const one = out.querySelector('.pp'); if (!one) return; out.style.setProperty('--z', 1); const w = Math.max(...Array.from(out.querySelectorAll('.pp')).slice(0, 4).map((x) => x.offsetWidth)); out.style.setProperty('--z', Math.min(1, (out.clientWidth - 24) / w).toFixed(3)); };
    async function draw() {
      const me = ++turn, fs = o.fields ? o.fields(v) : [];
      fs.forEach(([k, , list]) => { if (!list.some(([x]) => x === (v[k] || ''))) v[k] = (list[0] || [''])[0]; });
      $('.ppw-f').innerHTML = fs.map(([k, l, list]) => `<label class="fsel"><span>${esc(l)}</span>${select(list, v[k] || '', { name: `pp-${k}` })}</label>`).join('') + ((typeof o.sign === 'function' ? o.sign(v) : o.sign) ? `<label class="check"><input type="checkbox" name="pp-sign"${v.sign ? ' checked' : ''}> 서명 칸 넣기</label>` : '') + (o.back && o.back(v) ? `<label class="check"><input type="checkbox" name="pp-back"${v.back ? ' checked' : ''}> 뒤쪽(작성방법)도 넣기</label>` : '');
      goBtn.disabled = true; out.innerHTML = ''; const w = o.wait && o.wait(v); if (w) { num.textContent = '기록을 불러오는 중'; await w; if (me !== turn || !dlg.isConnected) return; draw(); return; }
      const jobs = o.jobs(v).filter(Boolean);
      if (!jobs.length) { num.textContent = ''; out.innerHTML = `<p class="ppw-none">${esc(o.none ? o.none(v) : '인쇄할 자료가 없습니다. 다른 달이나 대상을 골라 주세요.')}</p>`; return; }
      for (let i = 0; i < jobs.length; i++) {
        if (jobs.length > 5) { num.textContent = `${jobs.length}건 중 ${i + 1}건째 만드는 중`; if (i % 5 === 0) await new Promise((r) => setTimeout(r, 0)); if (me !== turn || !dlg.isConnected) return; }
        out.insertAdjacentHTML('beforeend', jobs[i]());
      }
      { const n = out.querySelectorAll('.pp').length; num.textContent = n > 1 ? `${n}장` : ''; } goBtn.disabled = false; fit(); out.scrollTop = 0;
    }
    async function go() {
      if (LTC.signs && out.querySelector('.sgi')) { goBtn.disabled = true; const was = num.textContent; num.textContent = '서명을 불러오는 중'; await LTC.signs.ready(out); if (!dlg.isConnected) return; num.textContent = was; goBtn.disabled = false; }
      const p = document.createElement('div'); p.id = 'pp-out'; p.innerHTML = out.innerHTML; document.body.appendChild(p); document.body.classList.add('pp-printing');
      const end = () => { document.body.classList.remove('pp-printing'); p.remove(); }; window.addEventListener('afterprint', end, { once: true });
      Promise.all(Array.from(p.querySelectorAll('img')).map((x) => (x.decode ? x.decode().catch(() => 0) : 0))).then(() => setTimeout(() => window.print(), 50));
    }
    dlg.addEventListener('click', (e) => { const b = e.target.closest('[data-pp]'); if (!b) return; if (b.dataset.pp === 'close') dlg.close(); else go(); });
    dlg.addEventListener('change', (e) => { e.stopPropagation(); const n = (e.target.name || '').replace(/^pp-/, ''); v[n] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; draw(); const el = dlg.querySelector(`[name="pp-${n}"]`); if (el) el.focus(); });
    const onSize = () => fit(); window.addEventListener('resize', onSize);
    dlg.addEventListener('close', () => { turn += 1; window.removeEventListener('resize', onSize); dlg.remove(); });
    dlg.showModal(); draw(); return dlg;
  }
  /* 지금 화면에 보이는 표를 목록표로. el: 표, skip: 뺄 열 번호 */
  function tableSheet(el, o) {
    const skip = o.skip || [], keep = (_, i) => !skip.includes(i), rowOf = (tr) => Array.from(tr.cells).map((c) => ({ t: text(c).replace(/^–$/, ''), r: c.classList.contains('r'), l: c.classList.contains('l'), span: c.colSpan, b: !!c.querySelector('b') && c.classList.contains('r') }));
    const head = Array.from(el.tHead.rows).filter((tr) => tr.offsetParent !== null && !tr.classList.contains('bd-count'))[0], body = Array.from(el.tBodies).flatMap((b) => Array.from(b.rows)).filter((tr) => !tr.hidden && !tr.classList.contains('bd-none'));
    if (!body.length) return '';
    const no = !/^(연번|번호)$/.test(text(head.cells[0]));
    return P.list(Object.assign({}, o, { org: o.org || (LTC.store.data.org || {}).name, heads: (no ? ['연번'] : []).concat(Array.from(head.cells).map(text).filter(keep)), rows: body.map((tr, i) => (no ? [i + 1] : []).concat(rowOf(tr).filter(keep))), foot: el.tFoot && !skip.length ? Array.from(el.tFoot.rows).map((tr) => { const r = rowOf(tr); if (no) r[0] = Object.assign({}, r[0], { span: (r[0].span || 1) + 1 }); return r; }) : [] }));
  }
  const table = (o) => { const el = o.el || document.querySelector('#app table.bd'), html = el ? tableSheet(el, o) : ''; return open({ title: `${o.title} 인쇄`, jobs: () => (html ? [() => html] : []), none: () => '화면의 표에 나온 것이 없습니다. 찾는 말이나 조건을 바꾼 뒤 다시 누르세요.' }); };
  LTC.print = { open, table, tableSheet, text };
})();
