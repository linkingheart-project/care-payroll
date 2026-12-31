/* 보호자 사정 질문지(ask.html#번호). 생년월일로 열어 묶음마다 답하고 보낸다. 로그인은 없다.
   적던 답은 이 전화기에 잠가서만 남긴다(열쇠는 생년월일을 맞혀야 서버가 준다). 보내면 지운다 */
(() => {
  const FN = 'https://kcoqugnxunsfjfcrronp.supabase.co/functions/v1/care-ask', KEY = 'sb_publishable_yO3tJ_jJWJDmu7Hzz7VWvQ_RyDSmszs', F = window.LTC.askForm, id = location.hash.slice(1), BOX = `ask:${id.slice(0, 32)}`;
  const app = document.getElementById('app'), live = document.getElementById('live'), esc = (s) => String(s === undefined || s === null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const NO = ['⓪', '①', '②', '③'], GUIDE = [['혼자 함', '스스로 하심'], ['지시·준비 도움', '말로 하거나 준비해 드림'], ['직접·부축 도움', '잡아 드리거나 일부 해 드림'], ['전혀 못 함', '모두 해 드림']];
  let head = null, pack = null, birth = '', agree = [false, false], a = {}, due = 0, key = null, at = 'wait', step = 0, back = false, miss = false, msg = '', busy = false, sent = 0, left = 10, stop = null;
  async function call(body) { const r = await fetch(FN, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: KEY }, body: JSON.stringify(Object.assign({ id, birth }, body)) }), j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(Error(j.error || '서버에서 처리하지 못했습니다. 잠시 뒤에 다시 해 주세요.'), j); return j; }
  const say = (e) => (e instanceof TypeError ? '인터넷에 연결되지 않았습니다. 연결을 확인하고 다시 눌러 주세요.' : e.message), GONE = ['none', 'cancel', 'done', 'late', 'lock'];
  const md = (t) => { const d = new Date(t + 9 * 3600000); return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일`; }, secs = () => F.secsFor(pack.docs), tel = () => (pack && /^[\d-]{8,14}$/.test(pack.org.tel || '') ? `<a class="btn btn-block" href="tel:${pack.org.tel.replace(/-/g, '')}">센터에 전화하기 ${esc(pack.org.tel)}</a>` : '');

  /* ---------- 적던 답 ---------- 잠근 글만 남긴다 */
  const un = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0)), b64 = (u) => btoa(String.fromCharCode(...u)); let wait = 0;
  async function keep() { if (!key) return; const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify({ a, step })))), u = new Uint8Array(12 + c.length); u.set(iv); u.set(c, 12); if (!key) return; try { localStorage.setItem(BOX, b64(u)); } catch (e) { /* 남기지 못해도 답은 할 수 있다 */ } }
  async function kept() { try { const u = un(localStorage.getItem(BOX) || ''); if (u.length < 30) return null; return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(0, 12) }, key, u.subarray(12)))); } catch (e) { return null; } }
  const later = () => { clearTimeout(wait); wait = setTimeout(keep, 400); }; window.addEventListener('pagehide', () => { if (at === 'q') keep(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && at === 'q') keep(); });

  /* ---------- 화면 ---------- */
  const start = () => `<main class="main-area"><p class="start-org">${esc(head.org)}</p><h1 class="start-title">${esc(head.nick)} 님의 생활 상태를 알려 주세요</h1><div class="start-facts"><span class="fact-pill">약 7분</span><span class="fact-pill">${md(head.due)}까지</span></div><p class="start-desc">아는 만큼만 고르시면 됩니다. 중간에 닫아도 답은 이 전화기에 남습니다.</p>
    <form id="startForm" novalidate><div class="birth-field"><label class="birth-label" for="birthInput">${esc(head.nick)} 님 생년월일 6자리</label><input id="birthInput" class="birth-input" type="text" inputmode="numeric" maxlength="6" autocomplete="off" aria-describedby="birthEx" value="${esc(birth)}"><p class="birth-example" id="birthEx">예: 1938년 5월 2일이면 380502</p></div>
    <section class="agree"><h2>개인정보 동의</h2><dl><dt>받는 것</dt><dd>답하는 분의 이름과 관계, 어르신의 생활과 가족, 사는 집</dd><dt>쓰는 곳</dt><dd>어르신 상태 평가와 급여제공계획</dd><dt>보관</dt><dd>장기요양급여가 끝난 날부터 5년</dd></dl><label class="opt-label${agree[0] ? ' is-chosen' : ''}"><input class="opt-input" type="checkbox" data-agree="0"${agree[0] ? ' checked' : ''}><span class="opt-mark is-box" aria-hidden="true"></span><span>동의합니다</span></label></section>
    <section class="agree"><h2>건강 정보 동의</h2><dl><dt>받는 것</dt><dd>병과 드시는 약, 통증, 몸의 움직임, 대소변과 피부, 기억과 기분</dd><dt>쓰는 곳</dt><dd>낙상·욕창·욕구 평가와 안전관리</dd><dt>보관</dt><dd>위와 같음</dd></dl><label class="opt-label${agree[1] ? ' is-chosen' : ''}"><input class="opt-input" type="checkbox" data-agree="1"${agree[1] ? ' checked' : ''}><span class="opt-mark is-box" aria-hidden="true"></span><span>동의합니다</span></label></section>
    <p class="agree-no">동의하지 않으셔도 됩니다. 그때는 센터에서 만나 뵙고 여쭤봅니다.</p><p class="field-error" id="err" role="alert">${esc(msg)}</p><button type="submit" class="btn btn-main btn-block"${busy ? ' disabled' : ''}>${busy ? '여는 중입니다' : '시작'}</button></form><p class="start-privacy">답은 ${esc(head.org)} 직원만 봅니다.</p></main>`;
  const mark = (box) => `<span class="opt-mark${box ? ' is-box' : ''}" aria-hidden="true"></span>`, NEED = (q) => !q.may && F.shown(q, a) && !F.done(q, a), tip = (on, c) => `<p class="${c}" data-miss role="alert"${on ? '' : ' hidden'}>답을 골라 주세요</p>`;
  function card(q) {
    const off = F.shown(q, a) ? '' : ' hidden', no = miss && NEED(q);
    if (q.k === 'text') return `<div class="q-card${no ? ' is-missing' : ''}" id="c-${q.id}" data-q="${q.id}" tabindex="-1"${off}><label class="q-legend" for="t-${q.id}">${esc(q.q)}</label>${q.hint || q.may ? `<p class="q-hint">${esc([q.hint, q.may ? '안 적어도 됩니다' : ''].filter(Boolean).join('. '))}</p>` : ''}<p class="q-miss-msg" data-miss role="alert"${no ? '' : ' hidden'}>적어 주세요</p>${q.id === 'say' ? `<textarea class="text-area" id="t-${q.id}" data-t="${q.id}" maxlength="300">${esc(a[q.id])}</textarea>` : `<input class="text-input" type="text"${q.num ? ' inputmode="decimal"' : ''} id="t-${q.id}" data-t="${q.id}" maxlength="${q.num ? 6 : 100}" value="${esc(a[q.id])}">`}</div>`;
    if (q.k === 'grid') { const help = q.opts === F.HELP; return `<section id="c-${q.id}" data-q="${q.id}"${off}>${help ? `<div class="help4-guide"><p class="help4-guide-title">도움 정도</p><ul class="help4-guide-list">${GUIDE.map(([k, v], n) => `<li><strong>${NO[n]} ${k}</strong>: ${v}</li>`).join('')}</ul></div>` : ''}<h2 class="grid-title">${esc(q.q)}</h2><div class="help4-group">${q.rows.map((w, i) => { const o = w[2] || q.opts, k = `${q.id}/${i}`, m = miss && a[k] === undefined; return `<fieldset class="help4-item${m ? ' is-missing' : ''}" data-r="${k}" tabindex="-1"><legend class="help4-name">${esc(w[0])}</legend>${tip(m, 'help4-miss-note')}<div class="help4-btns n${o.length}">${o.map((t, n) => `<label class="help4-btn${a[k] === n ? ' is-chosen' : ''}"><input class="opt-input" type="radio" name="${k}" value="${n}"${a[k] === n ? ' checked' : ''}>${help ? `<i>${NO[n]}</i>` : ''}<span>${esc(t)}</span></label>`).join('')}</div></fieldset>`; }).join('')}</div></section>`; }
    const many = q.k === 'many', on = [].concat(a[q.id] === undefined ? [] : a[q.id]);
    return `<fieldset class="q-card${no ? ' is-missing' : ''}" id="c-${q.id}" data-q="${q.id}" tabindex="-1"${off}><legend class="q-legend">${esc(q.q)}</legend>${q.hint || many ? `<p class="q-hint">${esc([q.hint, many ? '여러 개 고를 수 있습니다' : ''].filter(Boolean).join('. '))}</p>` : ''}${tip(no, 'q-miss-msg')}<div class="${q.opts.length > 8 ? 'opt-grid' : 'opt-stack'}">${q.opts.map((o, n) => { const c = on.includes(n); return `<label class="opt-label${c ? ' is-chosen' : ''}${q.opts.length > 8 && o[2] === 'x' ? ' opt-grid-full' : ''}"><input class="opt-input" type="${many ? 'checkbox' : 'radio'}" name="${q.id}" value="${n}"${c ? ' checked' : ''}>${mark(many)}<span>${esc(o[0])}</span></label>${o[2] === 't' ? `<div class="opt-more" data-more="${n}"${c ? '' : ' hidden'}><input class="text-input" type="text" data-t="${q.id}:${n}" maxlength="100" value="${esc(a[`${q.id}:${n}`])}" aria-label="${esc(`${o[0]} ${o[3] || ''}`)}" placeholder="${esc(o[3] || '')}"></div>` : ''}`; }).join('')}</div></fieldset>`;
  }
  /* 묶음마다 답한 것과 전체. 여러 줄 질문은 줄마다 센다 */
  const tally = (s) => { let all = 0, ok = 0; s.qs.forEach((q) => { if (q.may || !F.shown(q, a)) return; if (q.k === 'grid') { all += q.rows.length; ok += q.rows.filter((_, i) => a[`${q.id}/${i}`] !== undefined).length; } else { all += 1; if (F.done(q, a)) ok += 1; } }); return { all, ok, no: all - ok }; };
  function question() {
    const L = secs(), s = L[step], c = tally(s);
    return `<header class="q-head"><div class="q-head-row"><h1 class="q-head-title">${step + 1}/${L.length} ${esc(s.t)}</h1><span class="q-head-count" id="cnt">답한 것 ${c.ok} / ${c.all}</span></div><div class="progress-track" role="progressbar" aria-label="질문 진행" aria-valuemin="1" aria-valuemax="${L.length}" aria-valuenow="${step + 1}"><div class="progress-fill" style="width:${Math.round(((step + 1) / L.length) * 100)}%"></div></div></header>
      <main class="main-area with-bars"><div class="q-list">${s.qs.map(card).join('')}</div></main><footer class="q-foot-wrap"><div class="missing-bar"${miss && c.no ? '' : ' hidden'}><span class="missing-bar-text" id="mn">빠진 답 ${c.no}개</span><div class="missing-bar-actions"><button type="button" class="btn" data-go="find">답하기</button><button type="button" class="btn" data-go="skip">모르면 그냥 넘어가기</button></div></div><div class="q-foot"><button type="button" class="btn btn-prev" data-go="prev">이전</button><button type="button" class="btn btn-main btn-next" data-go="next">${back ? '확인 화면으로' : '다음'}</button></div></footer>`;
  }
  const review = () => { const L = secs().map((s) => Object.assign({ t: s.t }, tally(s))), no = L.reduce((n, c) => n + c.no, 0); return `<main class="main-area with-foot-only"><h1 class="page-title">보내기 전에 확인해 주세요</h1>${no ? `<p class="review-quiet">빠진 답 ${no}개는 직원이 여쭤봅니다.</p>` : ''}${msg ? `<p class="send-fail" role="alert">${esc(msg)}</p>` : ''}<div class="review-list">${L.map((c, i) => `<div class="review-row${c.no ? ' is-missing' : ''}"><div class="review-info"><div class="review-name">${i + 1}. ${esc(c.t)}</div><div class="review-count">${c.all ? (c.no ? `${c.all}개 가운데 ${c.ok}개 답함` : '모두 답함') : '적고 싶을 때만'}</div></div><button type="button" class="btn review-edit-btn" data-step="${i}" aria-label="${esc(c.t)} ${c.no ? '답하기' : '고치기'}">${c.no ? '답하기' : '고치기'}</button></div>`).join('')}</div></main><footer class="q-foot-wrap"><div class="q-foot"><button type="button" class="btn btn-prev" data-go="prev">이전</button><button type="button" class="btn btn-main btn-next" data-go="send"${busy ? ' disabled' : ''}>${busy ? '보내는 중입니다' : '보내기'}</button></div></footer>`; };
  const done = () => `<main class="main-area"><div class="done-box"><h1 class="done-title">잘 받았습니다. 고맙습니다.</h1><p class="done-line">${esc(pack.org.name)}에서 확인한 뒤 연락드리겠습니다.</p><p class="done-line">이 창은 닫으셔도 됩니다.</p><div class="done-actions">${left > 0 ? `<button type="button" class="btn btn-block" data-go="edit">답 고치기</button><p class="done-until">${md(due)}까지 고칠 수 있습니다.</p>` : ''}${tel()}</div></div></main>`;
  function draw() {
    const H = { wait: () => '<main class="main-area"><p class="q-count-msg" role="status">여는 중입니다.</p></main>', stop: () => `<main class="main-area"><div class="stop"><h1>${esc(stop[0])}</h1><p>${esc(stop[1] || '')}</p>${stop[2] ? '<button type="button" class="btn btn-block" data-go="again">다시 열기</button>' : ''}${tel()}</div></main>`, start, q: question, review, done };
    app.innerHTML = H[at](); fit();
  }
  /* 위아래에 붙은 줄이 마지막 칸을 가리지 않게 */
  function fit() { const m = app.querySelector('.main-area'), h = app.querySelector('.q-head'), f = app.querySelector('.q-foot-wrap'), r = document.documentElement.style; if (h) { m.style.paddingTop = `${h.offsetHeight + 14}px`; r.scrollPaddingTop = `${h.offsetHeight + 14}px`; } if (f) { m.style.paddingBottom = `${f.offsetHeight + 20}px`; r.scrollPaddingBottom = `${f.offsetHeight + 14}px`; } }
  const show = () => { draw(); window.scrollTo(0, 0); const h = app.querySelector('h1'); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); } if (at === 'q' && miss) find(); };
  const go = (to, n, fromReview, showMiss) => { at = to; if (n !== undefined) step = n; back = !!fromReview; miss = !!showMiss; msg = ''; history.pushState({ at, step, back }, ''); show(); };
  const find = () => { const e = app.querySelector('.q-card.is-missing:not([hidden]), .help4-item.is-missing'); if (e) { e.scrollIntoView({ block: 'start' }); e.focus({ preventScroll: true }); } };
  const halt = (e) => { stop = [e.code === 'done' ? '답을 확인했습니다' : e.code === 'late' ? '기한이 지났습니다' : e.code === 'none' ? '주소가 올바르지 않습니다' : e.code === 'cancel' ? '거둔 질문지입니다' : e.code === 'lock' ? '질문지가 잠겼습니다' : '열지 못했습니다', say(e), !GONE.includes(e.code)]; at = 'stop'; if (GONE.includes(e.code) && e.code !== 'lock') { key = null; try { localStorage.removeItem(BOX); } catch (x) { /* 없으면 그만 */ } } show(); };

  /* 답 하나를 고르면 그 칸과 세는 글만 바꾼다 */
  function touch(el) {
    const s = secs()[step], c = tally(s); document.getElementById('cnt').textContent = `답한 것 ${c.ok} / ${c.all}`; document.getElementById('mn').textContent = `빠진 답 ${c.no}개`; live.textContent = `답한 것 ${c.ok} / ${c.all}`;
    s.qs.forEach((q) => { const e = document.getElementById(`c-${q.id}`), on = F.shown(q, a); if (e.hidden === on) e.hidden = !on; if (q.k !== 'grid' && miss) { const no = NEED(q); e.classList.toggle('is-missing', no); const m = e.querySelector('[data-miss]'); if (m) m.hidden = !no; } });
    if (el && miss) { const r = el.closest('[data-r]'); if (r) { const no = a[r.dataset.r] === undefined; r.classList.toggle('is-missing', no); r.querySelector('[data-miss]').hidden = !no; } }
    const b = app.querySelector('.missing-bar'), h = !(miss && c.no); if (b.hidden !== h) { b.hidden = h; fit(); } later();
  }
  const paint = (box) => box.querySelectorAll('.opt-input').forEach((i) => { const l = i.closest('label'); l.classList.toggle('is-chosen', i.checked); const m = box.querySelector(`[data-more="${i.value}"]`); if (m) m.hidden = !i.checked; });
  app.addEventListener('change', (e) => {
    const i = e.target; if (i.dataset.agree) { agree[+i.dataset.agree] = i.checked; i.closest('label').classList.toggle('is-chosen', i.checked); if (i.checked) i.closest('.agree').classList.remove('is-missing'); return; }
    if (at !== 'q' || !i.classList.contains('opt-input')) return; const v = Number(i.value), k = i.name;
    if (i.type === 'radio') a[k] = v;
    else { const q = F.one(k), x = q.opts[v][2] === 'x'; let l = [].concat(a[k] === undefined ? [] : a[k]).filter((n) => n !== v && !(i.checked && (x || q.opts[n][2] === 'x'))); if (i.checked) l.push(v); l.sort((m, n) => m - n); if (l.length) a[k] = l; else delete a[k]; i.closest('[data-q]').querySelectorAll('.opt-input').forEach((c) => { c.checked = l.includes(Number(c.value)); }); }
    paint(i.closest('[data-r], [data-q]')); touch(i);
  });
  /* 고른 것을 다시 누르면 풀린다 */
  let was = null; const down = (e) => { const l = e.target.closest('label'), i = l && l.querySelector('input[type="radio"]'); was = i && i.checked ? i : null; };
  app.addEventListener('pointerdown', down);
  app.addEventListener('input', (e) => { const i = e.target; if (i.id === 'birthInput') { birth = i.value = i.value.replace(/\D/g, '').slice(0, 6); i.classList.remove('is-error'); document.getElementById('err').textContent = ''; return; } if (i.dataset.t) { const t = i.value; if (t.trim()) a[i.dataset.t] = t; else delete a[i.dataset.t]; touch(i); } });
  app.addEventListener('submit', async (e) => {
    e.preventDefault(); if (busy) return; const box = app.querySelectorAll('.agree'), no = agree.findIndex((x) => !x), bad = (t, el) => { msg = t; document.getElementById('err').textContent = t; el.focus({ preventScroll: true }); el.scrollIntoView({ block: 'center' }); }; const b = document.getElementById('birthInput');
    if (birth.length !== 6) { b.classList.add('is-error'); bad('생년월일 6자리를 넣어 주세요.', b); return; } if (no >= 0) { box.forEach((x, i) => x.classList.toggle('is-missing', !agree[i])); bad(`${no ? '건강 정보' : '개인정보'} 동의에 체크해 주세요.`, box[no].querySelector('input')); return; }
    busy = true; msg = ''; draw();
    try { const r = await call({ act: 'read' }); pack = r.pack; due = r.due; left = r.left; sent = r.done ? r.done.at : 0; key = await crypto.subtle.importKey('raw', un(r.key), 'AES-GCM', false, ['encrypt', 'decrypt']); const k = await kept(); busy = false; document.title = `${pack.org.name} 질문지`;
      a = F.clean(k ? k.a : r.done ? r.done.ans : {}); if (!k && !r.done) { a.by = pack.to.by === 'client' ? 1 : 0; if (pack.to.by !== 'client' && pack.to.name) a.name = pack.to.name; }
      if (!k && r.done) { at = 'done'; history.replaceState({ at }, ''); show(); return; } const n = k ? Math.min(Math.max(0, k.step | 0), secs().length - 1) : 0; go('q', n); if (k) live.textContent = '전에 답하던 곳부터 이어서 합니다.'; }
    catch (x) { busy = false; if (GONE.includes(x.code)) { halt(x); return; } msg = say(x) + (x.left > 0 ? ` ${x.left}번 더 할 수 있습니다.` : ''); if (x.code === 'birth') birth = ''; draw(); const i = document.getElementById('birthInput'); if (x.code === 'birth') i.classList.add('is-error'); i.focus(); }
  });
  async function send() {
    if (busy) return; busy = true; msg = ''; draw();
    try { const r = await call({ act: 'send', agree, ans: F.clean(a) }); sent = r.done.at; left = r.left; busy = false; clearTimeout(wait); try { localStorage.removeItem(BOX); } catch (x) { /* 없으면 그만 */ } at = 'done'; history.replaceState({ at }, ''); show(); }
    catch (x) { busy = false; if (GONE.includes(x.code)) { halt(x); return; } msg = say(x); draw(); window.scrollTo(0, 0); }
  }
  app.addEventListener('click', (e) => {
    const l = e.target.closest('label'); if (l && was && l.contains(was) && at === 'q') { e.preventDefault(); const i = was; was = null; i.checked = false; delete a[i.name]; paint(i.closest('[data-r], [data-q]')); touch(i); return; }
    const b = e.target.closest('button'); if (!b) return; if (b.dataset.step) { const n = Number(b.dataset.step); go('q', n, true, tally(secs()[n]).no > 0); return; }
    const g = b.dataset.go, L = pack ? secs() : [], on = () => { if (back || step === L.length - 1) go('review'); else go('q', step + 1); };
    if (g === 'again') open(); else if (g === 'edit') go('review'); else if (g === 'send') send(); else if (g === 'find') find(); else if (g === 'skip') on();
    else if (g === 'next') { if (tally(L[step]).no) { miss = true; draw(); find(); } else on(); }
    else if (g === 'prev') { if (at === 'review') go('q', L.length - 1); else if (back) go('review'); else if (step) go('q', step - 1); else go('start'); }
  });
  window.addEventListener('popstate', (e) => { const s = e.state; if (!s || at === 'stop' || busy) return; if (!pack || (sent && at === 'done')) { if (at === 'done') { history.pushState({ at }, ''); } return; } at = s.at === 'done' ? 'review' : s.at; step = s.step || 0; back = !!s.back; miss = false; show(); });
  window.addEventListener('resize', fit);
  async function open() { at = 'wait'; draw(); if (!/^[0-9a-f]{64}$/.test(id)) { halt(Object.assign(Error('받은 메시지의 주소를 다시 눌러 주세요. 계속 열리지 않으면 센터에 전화해 주세요.'), { code: 'none' })); return; } try { head = await call({ act: 'head' }); at = 'start'; history.replaceState({ at }, ''); show(); } catch (e) { halt(e); } }
  open();
})();
