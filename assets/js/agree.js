/* 설명과 서명: 설명한 것, 설명한 날, 서명한 날을 따로 남긴다. 급여제공계획, 안내사항, 결과평가, 직원교육 기록의 ag 칸이 함께 쓴다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {}, isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || ''), t = (v, n) => String(v === undefined || v === null ? '' : v).trim().slice(0, n || 60), sig = (d) => (/^[ML\d ]{4,9000}$/.test(d || '') ? d : '');
  const HOW = ['대면', '비대면'], MAIL = ['우편', '문자·카카오톡', '이메일', '팩스'];
  /* 설명할 것. 8가지는 평가매뉴얼 방문요양·방문목욕 '노인인권보호'의 지침 이름 그대로다 */
  const ITEMS = {
    '수급자 안전관리 자료': ['낙상 예방', '욕창 예방', '탈수 예방', '배변 도움', '관절 구축 예방', '치매 예방', '감염 예방', '노인 인권 보호'],
    '직원인권 보호지침': ['폭언·폭행·상해', '성희롱·성폭력', '급여 외 행위 요구', '기관의 조치'],
    '급여제공범위 안내': ['수급자의 가족만을 위한 행위는 하지 않음', '수급자나 가족의 생업을 돕는 행위는 하지 않음', '그 밖에 수급자의 일상생활과 관계없는 행위는 하지 않음'],
  };
  /* copy·home: 드린 날과 집에 둔 날의 이름, crew: 요양보호사에게 설명, know: 아는지 확인, may: 꼭 받지 않아도 되는 서명 */
  const CONF = {
    plan: { what: '급여제공계획', remote: true, copy: '1부 드린 날', home: '집에 둔 날', crew: true },
    guide: { what: '안내 자료', home: '집에 둔 것을 확인한 날' },
    review: { what: '결과평가', remote: true, copy: '1부 드린 날', may: true },
    gear: { what: '사용법', copy: '기록지 드린 날', may: true },
    edu: { what: '교육', staff: true, know: '아는지 확인한 날' },
  };
  const itemsOf = (r) => (r && r.type === 'guide' ? ITEMS[r.kind] || [] : []);
  /* 옛 기록: '설명·서명한 날' 하나만 있던 급여제공계획은 두 날을 같은 날로 본다. 화면에 받은 서명이 아니므로 종이로 본다 */
  const get = (r) => (r && r.ag ? r.ag : r && r.told ? { told: r.told, signed: r.told, heard: true, paper: true, how: '대면' } : null);
  function clean(x, r) {
    const C = CONF[(r || {}).type]; if (!C || !x) return null; const out = {}, L = itemsOf(r);
    ['told', 'signed', 'mail', 'call'].concat(C.copy ? 'copy' : [], C.home ? 'home' : [], C.know ? 'know' : []).forEach((k) => { if (isDate(x[k])) out[k] = x[k]; });
    ['by', 'to', 'rel', 'callBy'].forEach((k) => { if (t(x[k])) out[k] = t(x[k]); });
    { const on = L.filter((i) => (x.items || []).includes(i)); if (on.length) out.items = on; }
    if (C.remote && x.how === '비대면') out.how = '비대면'; else ['mail', 'call', 'callBy'].forEach((k) => { delete out[k]; });
    if (out.mail && MAIL.includes(x.mailHow)) out.mailHow = x.mailHow;
    if (sig(x.sg)) out.sg = sig(x.sg); if (x.paper && out.signed && !out.sg) out.paper = true;
    if (C.crew) { const seen = {}, l = (x.crew || []).filter((c) => c && c.staffId && !seen[c.staffId] && (seen[c.staffId] = 1)).map((c) => { const o = { staffId: String(c.staffId) }; ['told', 'know', 'copy'].forEach((k) => { if (isDate(c[k])) o[k] = c[k]; }); return o; }).filter((c) => c.told || c.know || c.copy); if (l.length) out.crew = l; }
    if (!Object.keys(out).some((k) => !['how', 'by', 'to', 'rel'].includes(k))) return null;
    if (x.fill) out.fill = 1; if (!out.how && C.remote) out.how = '대면'; if (x.heard !== false && (out.told || out.call)) out.heard = true; return out;
  }
  /* 동의까지 끝난 날. 대면은 서명한 날, 비대면은 전문을 보내고 전화로 설명한 날(평가매뉴얼 급여제공계획 기준②) */
  const doneOn = (a) => (!a ? '' : a.signed || (a.how === '비대면' && a.mail && a.call ? (a.call > a.mail ? a.call : a.mail) : ''));
  /* 다음에 할 일. 끝났으면 빈 글 */
  const next = (r) => { const a = get(r); return doneOn(a) ? '' : !a ? '설명' : a.how === '비대면' ? (!a.mail ? '전문 보내기' : '전화 설명') : a.told ? '서명' : '설명'; };
  /* 저장해도 되는지. 되면 빈 글 */
  const bad = (a, r) => { if (!a) return ''; const C = CONF[r.type], said = a.how === '비대면' ? a.call : a.told, L = itemsOf(r);
    if ((a.sg || a.signed) && !said) return a.how === '비대면' ? '전화로 설명한 날을 넣어 주세요.' : `${C.staff ? '교육한' : '설명한'} 날을 넣어 주세요.`; if ((a.sg || a.signed) && !a.heard) return `'${C.staff ? '교육을 받았습니다.' : '설명을 들었습니다.'}'에 체크한 뒤 서명을 받아 주세요.`;
    if (a.sg && !a.signed) return '서명한 날을 넣어 주세요.'; if (a.signed && !a.sg && !a.paper) return '화면에 서명을 받거나, 종이에 받았으면 ‘종이·다른 앱에 받음’에 체크해 주세요.'; if (a.signed && said > a.signed) return '설명한 날이 서명한 날보다 늦습니다.';
    if (a.mail && a.call && a.mail > a.call) return '전문을 보낸 날이 전화로 설명한 날보다 늦습니다.'; if (a.signed && L.length && !(a.items || []).length) return '설명한 것을 체크해 주세요.'; return ''; };
  /* 종이와 읽기 화면에 넣을 줄 */
  function rows(r, name) {
    const a = get(r), C = CONF[(r || {}).type]; if (!a || !C) return []; const d = (v) => (v ? v.replace(/-/g, '.') : ''), n = name || ((x) => x), out = [], put = (k, v) => { if (v) out.push([k, v]); }, L = itemsOf(r);
    if (L.length && a.items) put('설명한 것', L.map((i) => `${a.items.includes(i) ? '☑' : '☐'} ${i}`).join('  ')); if (a.how === '비대면') { put('전문 보낸 날', [d(a.mail), a.mailHow].filter(Boolean).join(' ')); put('전화로 설명한 날', [d(a.call), n(a.callBy)].filter(Boolean).join(' ')); } else put(C.staff ? '교육한 날' : '설명한 날', [d(a.told), n(a.by)].filter(Boolean).join(' '));
    put(C.staff ? '교육받은 분' : '설명 들은 분', [a.to, a.rel].filter(Boolean).join(' · ')); put('서명한 날', d(a.signed) + (a.paper ? ' (종이에 받음)' : '')); put(C.copy, d(a.copy)); put(C.home, d(a.home)); put(C.know, d(a.know));
    if (a.crew) put('요양보호사', a.crew.map((c) => `${n(c.staffId)}: ${[['설명', c.told], ['숙지 확인', c.know], ['1부 받음', c.copy]].filter((x) => x[1]).map((x) => `${x[0]} ${d(x[1])}`).join(', ')}`).join(' / ')); return out;
  }
  const ink = (a) => (a && sig(a.sg) ? `<svg class="sgv" viewBox="0 0 300 100"><path d="${sig(a.sg)}"/></svg>` : '');
  LTC.agree = { HOW, MAIL, ITEMS, CONF, itemsOf, get, clean, doneOn, next, bad, rows, ink };
  if (typeof module !== 'undefined' && module.exports) { module.exports = LTC; return; }

  /* 기록 창에 넣는 칸. c: 수급자나 직원, crew: 맡은 요양보호사 id, staff: 고를 직원 [id, 이름] */
  function html(r, o) {
    const { esc, select } = LTC.ui, C = CONF[r.type], a = get(r) || { heard: true, by: r.staffId, told: ['guide', 'edu'].includes(r.type) ? r.date : '', to: C.staff ? o.c.name : r.to && r.type === 'guide' ? r.to : o.c.guardian || o.c.name || '', rel: C.staff ? '' : o.c.guardian ? o.c.guardianRel || '' : '본인' }, crew = C.crew ? [...new Set((a.crew || []).map((x) => x.staffId).concat(o.crew))] : [];
    const F = (l, x, on) => `<label class="f"${on ? ` data-ag="${on}"` : ''}>${l}${x}</label>`, D = (l, k, on) => F(l, `<input type="date" name="ag-${k}" value="${esc(a[k] || '')}" max="2099-12-31">`, on), T = (l, k) => F(l, `<input type="text" name="ag-${k}" value="${esc(a[k] || '')}" maxlength="60">`), P = (l, k, on) => F(l, select(o.staff, a[k] || '', { name: `ag-${k}` }), on), L = itemsOf(r);
    const nm = (id) => (o.staff.find((x) => x[0] === id) || [id, ''])[1];
    return `<section class="ag"${C.may ? ' data-may' : ''}><h3>${C.staff ? '교육과 서명' : `${C.what} 설명과 서명`}${C.may ? ' <span class="hint">받은 경우에만 적습니다</span>' : ''}</h3>
      ${a.fill ? '<p class="hint ag-fill">옮겨 온 서류라 정해 둔 기준으로 채웠습니다. 다르면 고쳐서 저장하세요.</p>' : ''}<div class="ag-items"${L.length ? '' : ' hidden'}><button type="button" class="btn small" data-agall>모두 설명함</button><span class="ag-l">${L.map((i) => `<label class="ck"><input type="checkbox" name="ag-items" value="${i}"${(a.items || []).includes(i) ? ' checked' : ''}> ${i}</label>`).join('')}</span></div>
      <div class="grid2">${C.remote ? F('방법', select([['대면', '만나서 설명'], ['비대면', '보내 드리고 전화로 설명']], a.how || '대면', { name: 'ag-how' })) : ''}${D(C.staff ? '교육한 날' : '설명한 날', 'told', '대면')}${P(C.staff ? '교육한 사람' : '설명한 사람', 'by', '대면')}${C.remote ? `${D('전문 보낸 날', 'mail', '비대면')}${F('보낸 방법', select(MAIL.map((x) => [x, x]), a.mailHow || MAIL[0], { name: 'ag-mailHow' }), '비대면')}${D('전화로 설명한 날', 'call', '비대면')}${P('전화한 사람', 'callBy', '비대면')}` : ''}${T(C.staff ? '교육받은 분' : '들은 분', 'to')}${C.staff ? '' : T('수급자와의 관계', 'rel')}</div>
      <label class="ck ag-heard"><input type="checkbox" name="ag-heard"${a.heard !== false ? ' checked' : ''}> <b>${C.staff ? '교육을 받았습니다.' : '설명을 들었습니다.'}</b></label>
      <div class="ag-sign">${LTC.signPad.pad('ag', C.staff ? '교육받은 분' : '들은 분', a.sg, o.ink)}<div class="grid2">${D('서명한 날', 'signed')}<div class="f"><span>다른 곳에 서명</span><label class="ck"><input type="checkbox" name="ag-paper"${a.paper ? ' checked' : ''}> 종이·다른 앱에 받음</label></div>${C.copy ? D(C.copy, 'copy') : ''}${C.home ? D(C.home, 'home') : ''}${C.know ? D(C.know, 'know') : ''}</div></div>
      ${C.crew ? `<h3>요양보호사에게 설명</h3>${crew.length ? `<div class="scroll"><table class="ag-t" data-nonum><thead><tr><th scope="col">요양보호사</th><th scope="col">설명한 날</th><th scope="col">아는지 확인한 날</th><th scope="col">1부 받은 날</th></tr></thead><tbody>${crew.map((id) => { const x = (a.crew || []).find((y) => y.staffId === id) || {}; return `<tr data-agc="${esc(id)}"><th scope="row">${esc(nm(id))}</th>${[['told', '설명한 날'], ['know', '아는지 확인한 날'], ['copy', '1부 받은 날']].map(([k, l]) => `<td><input type="date" data-k="${k}" value="${esc(x[k] || '')}" aria-label="${esc(nm(id))} ${l}"></td>`).join('')}</tr>`; }).join('')}</tbody></table></div>` : '<p class="hint">일정에 맡은 요양보호사가 없습니다. 일정을 넣으면 여기에 나옵니다.</p>'}` : ''}</section>`;
  }
  function read(form, r) {
    const g = (k) => form.elements.namedItem(`ag-${k}`), v = (k) => (g(k) ? String(g(k).value || '').trim() : ''), x = { heard: g('heard').checked, paper: g('paper').checked, sg: LTC.signPad.signOf(form, 'ag'), items: Array.from(form.querySelectorAll('[name="ag-items"]:checked')).map((b) => b.value) };
    ['how', 'told', 'by', 'mail', 'mailHow', 'call', 'callBy', 'to', 'rel', 'signed', 'copy', 'home', 'know'].forEach((k) => { x[k] = v(k); }); if (x.how === '비대면') { x.told = ''; x.by = ''; } x.crew = Array.from(form.querySelectorAll('[data-agc]')).map((tr) => { const c = { staffId: tr.dataset.agc }; tr.querySelectorAll('[data-k]').forEach((i) => { c[i.dataset.k] = i.value; }); return c; }); return clean(x, r);
  }
  function bind(form, r) {
    const today = () => new Date().toLocaleDateString('sv'), g = (k) => form.elements.namedItem(`ag-${k}`), box = form.querySelector('.ag');
    const how = () => { const h = g('how') ? g('how').value : '대면'; box.querySelectorAll('.f[data-ag]').forEach((e) => { e.hidden = e.dataset.ag !== h; }); }, heard = () => box.querySelector('.sg-pad').classList.toggle('off', !g('heard').checked); how(); heard();
    if (g('how')) g('how').addEventListener('change', how); g('heard').addEventListener('change', heard);
    LTC.signPad.pads(box, () => { if (!g('signed').value) g('signed').value = today(); g('paper').checked = false; const k = g('how') && g('how').value === '비대면' ? 'call' : 'told'; if (!g(k).value) g(k).value = g('signed').value; form.dispatchEvent(new Event('input', { bubbles: true })); });
    box.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.sgx) { const o = box.querySelector('.sg-pad'); o.querySelector('path').setAttribute('d', ''); o.querySelector('.sg-hint').hidden = false; const k = o.querySelector('.sg-kept'); if (k) k.remove(); } else if (b.dataset.agall !== undefined) { const l = Array.from(box.querySelectorAll('[name="ag-items"]')), all = l.every((x) => x.checked); l.forEach((x) => { x.checked = !all; }); } });
    /* 안내사항의 구분을 바꾸면 설명할 것도 바뀐다 */
    const kind = form.elements.namedItem('kind'); if (r.type === 'guide' && kind) kind.addEventListener('change', () => { const L = itemsOf({ type: 'guide', kind: kind.value }); box.querySelector('.ag-items').hidden = !L.length; box.querySelector('.ag-l').innerHTML = L.map((i) => `<label class="ck"><input type="checkbox" name="ag-items" value="${i}"> ${i}</label>`).join(''); });
  }
  Object.assign(LTC.agree, { html, read, bind });
})(typeof window !== 'undefined' ? window : globalThis);
