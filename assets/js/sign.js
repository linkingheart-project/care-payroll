/* 받는 분 서명 화면(sign.html#번호). 생년월일로 서류를 열고, 서류마다 확인하고 서명해 한 번에 낸다. 로그인도 저장도 없다: 창을 닫으면 쓰던 것은 사라진다 */
(() => {
  const FN = 'https://kcoqugnxunsfjfcrronp.supabase.co/functions/v1/care-sign', KEY = 'sb_publishable_yO3tJ_jJWJDmu7Hzz7VWvQ_RyDSmszs', MARK = 'M9 9L9 9', INK = /^[ML\d ]{4,9000}$/;
  const box = document.getElementById('sg'), esc = (s) => String(s === undefined || s === null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), id = location.hash.slice(1);
  let pack = null, birth = '', due = 0, who = null, at = 'open', done = null, busy = false, msg = '', left = null, edit = false, back = ''; const put = {}; // put[key] = {heard, pick, raw: 그은 획, sg}
  async function call(body) { const r = await fetch(FN, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: KEY }, body: JSON.stringify(Object.assign({ id, birth }, body)) }), j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(Error(j.error || '서버에서 처리하지 못했습니다. 잠시 뒤에 다시 해 주세요.'), j); return j; }
  const say = (e) => (e instanceof TypeError ? '인터넷에 연결되지 않았습니다. 연결을 확인하고 다시 눌러 주세요.' : e.message);
  const dayOf = (t) => { const d = new Date(t + 9 * 3600000); return [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes()]; }, when = (t) => { const [y, m, d, h, n] = dayOf(t); return `${y}년 ${m}월 ${d}일 ${h < 12 ? '오전' : '오후'} ${h % 12 || 12}시 ${n}분`; };

  /* ---------- 서류 종이 ---------- 기관이 보낸 html에서 표와 글만 남긴다 */
  const TAGS = 'SECTION HEADER DIV P H1 H2 H3 H4 TABLE THEAD TBODY TFOOT TR TH TD COLGROUP COL SPAN B STRONG I EM U SMALL BR UL OL LI IMG SVG PATH'.split(' '), ATTR = ['class', 'colspan', 'rowspan', 'scope', 'viewBox', 'preserveAspectRatio', 'd', 'alt', 'data-on', 'data-nonum'];
  function clean(html) {
    const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
    doc.body.querySelectorAll('*').forEach((e) => { if (!TAGS.includes(e.tagName.toUpperCase())) { e.remove(); return; }
      Array.from(e.attributes).forEach(({ name, value }) => { const ok = ATTR.includes(name) || (name === 'id' && value === 'fm-paper') || (name === 'style' && !/url|expression|@|\\/i.test(value)) || (name === 'src' && /^(assets\/forms\/std-\d\.svg|data:image\/(png|jpeg|webp);base64,[\w+/=]+)$/.test(value)); if (!ok) e.removeAttribute(name); }); });
    return doc.body;
  }
  /* 자리표를 지금 서명과 날짜, 고른 동의로 바꾼다 */
  function paper(d) {
    const x = done ? done.docs[d.key] || {} : put[d.key] || {}, el = clean(d.html), day = done ? dayOf(done.at) : x.sg ? dayOf(Date.now()) : null;
    el.querySelectorAll('path').forEach((p) => { if (p.getAttribute('d') === MARK) { if (INK.test(x.sg || '')) p.setAttribute('d', x.sg); else p.closest('svg').remove(); } });
    const w = document.createTreeWalker(el, window.NodeFilter.SHOW_TEXT); while (w.nextNode()) { const n = w.currentNode; if (n.data.includes('1900')) n.data = n.data.replace(/1900(년 |\. ?|-)(0?)1(월 |\. ?|-)(0?)1(일|\.)?/g, (_, a, z, b, y, c) => (day ? `${day[0]}${a}${z ? String(day[1]).padStart(2, '0') : day[1]}${b}${y ? String(day[2]).padStart(2, '0') : day[2]}${c || ''}` : '')); }
    if (d.ask && x.pick) { const m = el.querySelectorAll('.fm-b'); x.pick.forEach((v, i) => { const s = v && m[i * 2 + (v === 'y' ? 0 : 1)]; if (s) { s.classList.add('on'); const k = s.querySelector('i'); if (k) k.textContent = '☑'; } }); }
    const out = document.createElement('div'); out.className = 's-paper'; out.append(...el.childNodes); return out;
  }
  const fitIn = (el, z) => { el.firstElementChild.style.zoom = z; };
  function view(d) {
    const v = document.createElement('div'); let z = 1; v.className = 's-view'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-label', d.title); v.innerHTML = '<header><button type="button" class="s-btn" data-z="-1">작게</button><button type="button" class="s-btn" data-z="1">크게</button><button type="button" class="s-btn main" data-z="0">닫기</button></header><div tabindex="0"></div>';
    const b = v.lastElementChild; b.append(paper(d)); document.body.append(v); const base = (b.clientWidth - 20) / 794, set = () => fitIn(b, base * z); set(); v.querySelector('[data-z="0"]').focus(); history.pushState({ v: 1 }, '');
    const off = () => { window.removeEventListener('popstate', off); v.remove(); }; window.addEventListener('popstate', off);
    v.addEventListener('click', (e) => { const k = e.target.closest('[data-z]'); if (!k) return; if (k.dataset.z === '0') history.back(); else { z = Math.min(4, Math.max(1, z * (k.dataset.z === '1' ? 1.4 : 1 / 1.4))); set(); } });
    v.addEventListener('keydown', (e) => { if (e.key === 'Escape') history.back(); });
  }

  /* ---------- 화면 ---------- */
  const shell = (top, main, bar) => { box.innerHTML = `<div class="s-shell">${top ? `<header class="s-top">${top}</header>` : ''}<div class="s-main">${main}</div>${bar ? `<div class="s-bar${bar[1] ? '' : ' one'}">${bar.join('')}</div>` : ''}</div>`; };
  const btn = (go, label, cls, more) => `<button type="button" class="s-btn${cls ? ` ${cls}` : ''}" data-go="${go}"${more || ''}>${label}</button>`, org = () => `<p class="s-org">${esc(pack.org.name)}</p>`, tel = () => (/^[\d-]{8,14}$/.test(pack.org.tel || '') ? `<a class="s-btn" href="tel:${pack.org.tel.replace(/-/g, '')}">센터에 전화하기 ${esc(pack.org.tel)}</a>` : '');
  const of = (k) => put[k] || (put[k] = { heard: true, raw: [], sg: '' }), n = () => pack.docs.filter((d) => of(d.key).sg).length, sure = (d) => { const x = of(d.key); return !!x.sg && x.heard && (!d.ask || d.ask.every(([, must], i) => (must ? (x.pick || [])[i] === 'y' : (x.pick || [])[i]))); };
  const ink = (d) => `<svg class="s-ink" viewBox="0 0 300 100" role="img" aria-label="서명"><path d="${INK.test(d || '') ? d : ''}"/></svg>`, bad = () => `<p class="s-msg bad" role="alert">${esc(msg)}</p>`;

  function draw(keep) {
    const y = window.scrollY, d = pack && pack.docs.find((x) => x.key === at);
    if (!/^[0-9a-f]{64}$/.test(id)) shell('', '<h1 tabindex="-1">주소가 올바르지 않습니다</h1><p>받은 메시지의 단추를 다시 눌러 주세요. 계속 열리지 않으면 센터에 전화해 주세요.</p>');
    else if (at === 'open') shell('', `<h1 tabindex="-1">서류를 확인하고 서명해 주세요</h1><form class="s-card" id="s-open" novalidate><label class="s-lab" for="s-b">수급자 생년월일 6자리</label><p class="s-sub" id="s-ex">예: 1940년 1월 1일이면 400101</p><input class="s-birth" id="s-b" inputmode="numeric" autocomplete="off" maxlength="6" value="${esc(birth)}" aria-describedby="s-ex">${bad()}<button type="submit" class="s-btn main"${birth.length === 6 && !busy ? '' : ' disabled'}>${busy ? '여는 중입니다' : '서류 열기'}</button></form><p class="s-sub">모르는 메시지라면 열지 말고 센터에 전화로 확인해 주세요.</p>`);
    else if (at === 'done') shell('', `${org()}<div class="s-msg ok"><h1 tabindex="-1">서명을 마쳤습니다</h1><p style="margin:4px 0 0">${when(done.at)}</p></div><p>${esc(done.name)}${done.rel && done.rel !== '본인' ? ` (${esc(done.rel)})` : ''} 님이 서류 ${pack.docs.length}개에 서명했습니다.</p><div class="s-card"><h2>서명한 서류 보기</h2>${pack.docs.map((x) => `<button type="button" class="s-row" data-see="${x.key}"><span>${esc(x.title)}</span><span class="s-tag ok">보기</span></button>`).join('')}<p class="s-sub">${dayOf(due)[1]}월 ${dayOf(due)[2]}일 뒤에도 같은 메시지로 다시 볼 수 있습니다.</p></div>${tel() ? `<p>궁금한 점이 있으면 센터로 전화해 주세요.</p>${tel()}` : ''}`);
    else if (at === 'list') shell('', `${org()}<h1 tabindex="-1">${esc(pack.name)} 님 서류 ${pack.docs.length}개</h1><p class="s-sub">${pack.docs.length}개 중 ${n()}개 서명함 · ${dayOf(due)[1]}월 ${dayOf(due)[2]}일까지</p>${pack.docs.map((x) => `<button type="button" class="s-row" data-go="${x.key}"><span>${esc(x.title)}</span><span class="s-tag${sure(x) ? ' ok">서명함' : '">서명 전'}</span></button>`).join('')}
      <div class="s-card"><p>서명하는 분: <b>${esc(who.name)}${who.by === 'keeper' && who.rel ? ` (${esc(who.rel)})` : ' (본인)'}</b></p>${edit ? `<label class="s-lab">이름<input class="s-in" id="s-name" maxlength="40" value="${esc(who.name)}"></label><label class="s-lab">수급자와의 관계<input class="s-in" id="s-rel" maxlength="40" value="${esc(who.by === 'client' ? '본인' : who.rel)}" placeholder="예: 딸, 배우자, 본인"></label>${bad()}<button type="button" class="s-btn" data-who="1">바꾸기</button>` : '<button type="button" class="s-btn" data-who="0">다른 분이 서명합니다</button>'}</div>`, [btn('next', n() ? '이어서 서명' : '차례로 시작', 'main')]);
    else if (at === 'last') shell('제출 전 확인', `${pack.docs.map((x) => { const p = of(x.key), l = x.ask ? x.ask.map((_, i) => p.pick[i]) : []; return `<section class="s-card"><div class="s-two" style="align-items:center"><h2>${esc(x.title)}</h2><button type="button" class="s-btn" data-re="${x.key}">다시 보기</button></div>${l.length ? `<p class="s-sub">동의 ${l.filter((v) => v === 'y').length}개, 동의하지 않음 ${l.filter((v) => v === 'n').length}개</p>` : ''}${ink(p.sg)}</section>`; }).join('')}<p class="s-msg warn">제출하면 고칠 수 없습니다. 한 번 더 확인해 주세요.</p>${bad()}`, [btn('back', '이전'), btn('send', busy ? '제출하는 중입니다' : '제출하기', 'main', busy ? ' disabled' : '')]);
    else if (d) one(d);
    if (at === 'open' && !keep) { const i = document.getElementById('s-b'); if (i) i.focus(); } else if (!keep) { window.scrollTo(0, 0); const h = box.querySelector('h1'); (h || box).focus({ preventScroll: true }); } else window.scrollTo(0, y);
  }
  function one(d) {
    const i = pack.docs.indexOf(d), x = of(d.key), prev = pack.docs.slice(0, i).reverse().map((p) => of(p.key)).find((p) => p.sg), no = d.ask && d.ask.findIndex(([, must], k) => must && (x.pick || [])[k] === 'n');
    shell(`<b>${i + 1}/${pack.docs.length}</b> ${esc(d.title)}`, `${(d.lines || []).length ? `<section class="s-card"><h2>꼭 확인할 내용</h2><dl class="s-lines">${d.lines.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl></section>` : ''}
      ${d.ask ? `<section class="s-card"><h2>항목마다 골라 주세요</h2><button type="button" class="s-btn" data-all>꼭 필요한 항목 모두 동의</button><p class="s-sub">선택 항목은 동의하지 않아도 서비스를 받을 수 있습니다.</p>${d.ask.map(([l, must], k) => `<div class="s-ask" data-ask="${k}" role="radiogroup" aria-label="${esc(l)}"><div><span>${esc(l)}</span><span class="s-tag ${must ? 'must">꼭 필요' : 'may">선택'}</span></div><p>${esc((d.say || [])[k])}</p><div class="s-two">${[['y', '동의'], ['n', '동의하지 않음']].map(([v, t]) => { const on = (x.pick || [])[k] === v; return `<label class="s-pick${on ? ` ${v}` : ''}"><input type="radio" name="a${k}" value="${v}"${on ? ' checked' : ''}>${t}</label>`; }).join('')}</div>${must && (x.pick || [])[k] === 'n' ? '<p class="s-msg bad">이 항목에 동의하지 않으면 서비스를 시작할 수 없습니다. 센터와 이야기해 주세요.</p>' : ''}</div>`).join('')}</section>` : ''}
      <section class="s-card"><h2>서류 전문</h2><button type="button" class="s-frame" data-see="${d.key}" aria-label="${esc(d.title)} 크게 보기"></button><button type="button" class="s-btn" data-see="${d.key}">크게 보기</button></section>
      <label class="s-heard"><input type="checkbox" id="s-h"${x.heard ? ' checked' : ''}>설명을 들었습니다.</label>
      <section class="s-card"><h2>서명</h2><p>${esc(who.name)}${who.by === 'keeper' && who.rel ? ` (${esc(who.rel)})` : ''}</p>${x.wiped ? '<p class="s-msg warn">동의한 내용이 바뀌었습니다. 아래에서 다시 서명해 주세요.</p>' : ''}<div class="s-pad${x.heard ? '' : ' off'}" id="s-pad" role="img" aria-label="서명 칸"><svg><path/></svg><span></span></div><div class="s-two"><button type="button" class="s-btn" data-wipe>다시 쓰기</button><button type="button" class="s-btn" data-same${prev && x.heard ? '' : ' disabled'}>앞에 쓴 서명 쓰기</button></div></section>${bad()}`, [btn('back', '이전'), btn('next', back === 'last' ? '서명하고 확인으로' : i + 1 < pack.docs.length ? '서명하고 다음' : '서명하고 확인으로', 'main', no >= 0 && d.ask ? ' disabled' : '')]);
    const f = box.querySelector('.s-frame'); f.append(paper(d)); fitIn(f, f.clientWidth / 794); pad(x);
  }

  /* ---------- 서명 칸 ---------- 그은 획은 칸의 점 그대로 두고, 낼 때 300×100 안에 모양이 눌리지 않게 맞춘다 */
  const pathOf = (raw) => raw.map((s) => `M${s[0].join(' ')}L${(s.length > 1 ? s.slice(1) : [s[0]]).map((p) => p.join(' ')).join('L')}`).join('');
  function fit(raw) {
    const p = raw.flat(); if (p.length < 6) return ''; let len = 0; raw.forEach((s) => s.forEach((q, i) => { if (i) len += Math.hypot(q[0] - s[i - 1][0], q[1] - s[i - 1][1]); })); const X = p.map((q) => q[0]), Y = p.map((q) => q[1]), x0 = Math.min(...X), y0 = Math.min(...Y), w = Math.max(...X) - x0, h = Math.max(...Y) - y0; if (len < 70 || Math.max(w, h) < 30) return ''; // 점이나 짧은 줄은 서명이 아니다
    const z = Math.min(280 / (w || 1), 90 / (h || 1)), dx = (300 - w * z) / 2, dy = (100 - h * z) / 2; for (let k = 1; k < 40; k += 1) { const d = pathOf(raw.map((s) => s.filter((_, i) => i % k === 0 || i === s.length - 1).map((q) => [Math.round((q[0] - x0) * z + dx), Math.round((q[1] - y0) * z + dy)]))); if (d.length <= 8800) return d; } return '';
  }
  function pad(x) {
    const el = document.getElementById('s-pad'), p = el.querySelector('path'), hint = el.querySelector('span'); let on = null;
    const show = () => { p.setAttribute('d', pathOf(x.raw)); hint.hidden = x.raw.length > 0; hint.textContent = x.heard ? '여기에 손가락으로 이름을 써 주세요' : '설명을 들었습니다.에 체크하면 서명할 수 있습니다'; hint.style.display = hint.hidden ? 'none' : ''; }, pt = (e) => { const b = el.getBoundingClientRect(); return [Math.round(Math.min(b.width, Math.max(0, e.clientX - b.left))), Math.round(Math.min(b.height, Math.max(0, e.clientY - b.top)))]; };
    el.addEventListener('pointerdown', (e) => { if (!x.heard || on !== null) return; e.preventDefault(); on = e.pointerId; try { el.setPointerCapture(on); } catch (z) { /* 못 잡아도 그린다 */ } x.raw.push([pt(e)]); show(); });
    el.addEventListener('pointermove', (e) => { if (e.pointerId !== on) return; (e.getCoalescedEvents ? e.getCoalescedEvents() : [e]).concat(e).forEach((v) => { const s = x.raw[x.raw.length - 1], q = pt(v), l = s[s.length - 1]; if (Math.abs(q[0] - l[0]) + Math.abs(q[1] - l[1]) >= 2) s.push(q); }); show(); });
    ['pointerup', 'pointercancel'].forEach((k) => el.addEventListener(k, (e) => { if (e.pointerId !== on) return; on = null; x.sg = ''; if (fit(x.raw)) x.wiped = false; })); show();
  }

  /* ---------- 움직임 ---------- */
  const go = (to, add) => { at = to; msg = ''; edit = false; if (add) history.pushState({ at }, ''); draw(); };
  function leave() { // 이 서류를 마칠 수 있는지. 되면 빈 글
    const d = pack.docs.find((x) => x.key === at), x = of(at); if (d.ask) { const k = d.ask.findIndex((_, i) => !(x.pick || [])[i]); if (k >= 0) { box.querySelectorAll('.s-ask')[k].classList.add('need'); box.querySelectorAll('.s-ask')[k].scrollIntoView({ block: 'center' }); return `'${d.ask[k][0]}'의 동의 여부를 골라 주세요.`; } }
    if (!x.heard) return "'설명을 들었습니다.'에 체크해 주세요."; const sg = x.raw.length ? fit(x.raw) : ''; if (!sg) return x.raw.length ? '서명이 너무 짧습니다. 이름을 써 주세요.' : '서명 칸에 이름을 써 주세요.'; x.sg = sg; return '';
  }
  const warn = (t) => { msg = t; const p = box.querySelector('.s-msg.bad[role=alert]'); if (p) p.textContent = t; };
  async function send() {
    if (busy) return; busy = true; msg = ''; draw(true); try { const docs = {}; pack.docs.forEach((d) => { const x = of(d.key); docs[d.key] = Object.assign({ heard: x.heard, sg: x.sg }, d.ask ? { pick: x.pick } : {}); }); done = (await call({ act: 'sign', result: { by: who.by, name: who.name, rel: who.rel, docs } })).done; }
    catch (e) { if (e.code === 'done') { try { done = (await call({ act: 'read' })).done || null; } catch (z) { /* 아래에서 알린다 */ } } if (!done) msg = say(e); }
    busy = false; if (done) { history.replaceState({ at: 'done' }, ''); go('done'); } else draw(true);
  }
  window.addEventListener('popstate', (e) => { if (document.querySelector('.s-view')) return; if (done) { at = 'done'; draw(); return; } if (!pack) return; back = ''; const to = (e.state || {}).at; at = to && to !== 'done' ? to : 'list'; msg = ''; draw(); });
  box.addEventListener('submit', async (e) => { e.preventDefault(); if (busy || birth.length !== 6) return; busy = true; msg = ''; draw(true);
    try { const r = await call({ act: 'read' }); pack = r.pack; due = r.due; who = Object.assign({}, pack.to); done = r.done || null; busy = false; document.title = `${pack.org.name} 서류 서명`; history.replaceState({ at: done ? 'done' : 'list' }, ''); go(done ? 'done' : 'list'); }
    catch (x) { busy = false; msg = say(x) + (x.left > 0 ? ` ${x.left}번 더 할 수 있습니다.` : x.left === 0 ? ' 15분 뒤에 다시 할 수 있습니다.' : ''); if (x.code === 'birth') birth = ''; draw(true); const i = document.getElementById('s-b'); if (i) i.focus(); } });
  box.addEventListener('input', (e) => { if (e.target.id === 's-b') { birth = e.target.value = e.target.value.replace(/\D/g, '').slice(0, 6); box.querySelector('[type=submit]').disabled = birth.length !== 6; } });
  box.addEventListener('change', (e) => { const x = put[at]; if (!x) return;
    if (e.target.id === 's-h') { x.heard = e.target.checked; if (!x.heard) { x.raw = []; x.sg = ''; } draw(true); }
    else if (/^a\d/.test(e.target.name)) { x.pick = x.pick || []; x.pick[+e.target.name.slice(1)] = e.target.value; if (x.raw.length) { x.raw = []; x.sg = ''; x.wiped = true; } draw(true); } });
  box.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; const D = b.dataset;
    if (D.see) view(pack.docs.find((d) => d.key === D.see)); else if (D.re) { back = 'last'; go(D.re, true); }
    else if (D.wipe !== undefined) { const x = of(at); x.raw = []; x.sg = ''; draw(true); } else if (D.same !== undefined) { const i = pack.docs.findIndex((d) => d.key === at), p = pack.docs.slice(0, i).reverse().map((d) => of(d.key)).find((y) => y.sg), x = of(at); x.raw = p.raw.map((s) => s.map((q) => q.slice())); x.wiped = false; draw(true); }
    else if (D.all !== undefined) { const x = of(at), d = pack.docs.find((y) => y.key === at), was = JSON.stringify(x.pick || []); x.pick = d.ask.map(([, must], i) => (must ? 'y' : (x.pick || [])[i] || '')); if (x.raw.length && was !== JSON.stringify(x.pick)) { x.raw = []; x.sg = ''; x.wiped = true; } draw(true); }
    else if (D.who === '0') { edit = true; draw(true); document.getElementById('s-name').focus(); }
    else if (D.who === '1') { const a = document.getElementById('s-name').value.trim(), r = document.getElementById('s-rel').value.trim(); if (!a || !r) { warn('이름과 관계를 모두 넣어 주세요.'); return; } if (a !== who.name) Object.keys(put).forEach((k) => { put[k].raw = []; put[k].sg = ''; }); who = r === '본인' ? { by: 'client', name: a, rel: '본인' } : { by: 'keeper', name: a, rel: r }; edit = false; msg = ''; draw(true); }
    else if (D.go === 'back') { if (at === 'last') { back = ''; go(pack.docs[pack.docs.length - 1].key); } else { const i = pack.docs.findIndex((d) => d.key === at); go(back === 'last' ? 'last' : i > 0 ? pack.docs[i - 1].key : 'list'); back = ''; } }
    else if (D.go === 'send') send();
    else if (D.go === 'next') { if (at === 'list') { const d = pack.docs.find((x) => !sure(x)); go(d ? d.key : 'last', true); return; } const m = leave(); if (m) { warn(m); return; } const i = pack.docs.findIndex((d) => d.key === at), rest = pack.docs.slice(i + 1).concat(pack.docs.slice(0, i)).find((d) => !sure(d)); const to = back === 'last' && !rest ? 'last' : i + 1 < pack.docs.length && back !== 'last' ? pack.docs[i + 1].key : rest ? rest.key : 'last'; back = ''; go(to, true); }
    else if (D.go) go(D.go, true);
  });
  draw();
})();
