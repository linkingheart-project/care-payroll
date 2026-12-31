/* 첨부서류 한꺼번에 넣기 창: 폴더나 압축파일을 놓으면 서류 종류마다 묶어 보이고, 고른 것을 사람마다 찾아 넣는다. 끊겨도 같은 파일을 다시 놓으면 빠진 것부터 이어진다 */
(() => {
  const LTC = window.LTC, { store, fmt } = LTC, { esc, toast, select } = LTC.ui, K = LTC.kit, A = LTC.attachIn, FS = () => (LTC.cloud && LTC.cloud.files) || { on: false };
  const GB = 1024 * 1024 * 1024, MB = 1024 * 1024, TYPE = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp', tif: 'image/tiff', tiff: 'image/tiff' };
  const big = (n) => (n >= GB ? `${(n / GB).toFixed(2)}GB` : `${fmt(Math.max(n ? 1 : 0, Math.round(n / MB)))}MB`), SIDE = { client: '수급자', staff: '직원' }, caps = [['1', '1GB (무료)'], ['100', '100GB (유료)']];
  const people = (who) => store.data[who === 'client' ? 'clients' : 'staff'];

  /* 올린 파일에서 이름 규칙에 맞는 첨부서류만 가려낸다. least: 이보다 적으면 글자를 읽는 보통 올리기에 맡긴다 */
  async function split(files, least) {
    const pack = [], rest = [], odd = [];
    for (const f of Array.from(files)) {
      if (/\.zip$/i.test(f.name) && LTC.pdfText) { let l = []; try { l = await LTC.pdfText.zipList(f); } catch (e) { l = []; }
        const hit = l.map((z) => [A.read(z.name, z.path), z]).filter(([x]) => x); if (hit.length) { hit.forEach(([x, z]) => pack.push(Object.assign(x, { name: z.name, size: z.size, get: async () => new Blob([await z.bytes()], { type: TYPE[x.ext] || '' }) }))); l.filter((z) => !A.read(z.name, z.path)).forEach((z) => odd.push(z.name)); if (hit.length < l.length / 2) rest.push(f); continue; } rest.push(f); continue; }
      const x = A.read(f.name, f.webkitRelativePath || ''); if (x) pack.push(Object.assign(x, { name: f.name, size: f.size, get: async () => f, raw: f })); else rest.push(f);
    }
    if (pack.length < (least || 1)) return { pack: [], rest: Array.from(files), odd: [] };
    return { pack, rest, odd };
  }

  function open(pack, odd, done) {
    const seen = new Set(), items = pack.filter((x) => { const k = `${x.who}|${x.hash}`; if (seen.has(k)) return false; seen.add(k); return true; }), off = new Set(), pick = {}, today = K.today(), base = A.used(store.data);
    const keyOf = (x) => `${x.who}|${x.n}|${x.key}`;
    const settle = () => { const have = A.havePaths(store.data), memo = new Map(); items.forEach((x) => { const k = keyOf(x); if (!memo.has(k)) memo.set(k, A.match(x, people(x.who))); const m = memo.get(k); x.ask = !m.id; x.why = m.why; x.many = m.many; x.pid = m.id || pick[k] || ''; x.have = !!x.pid && have.has(A.pathOf(x, x.pid)); }); };
    const cap = () => Number((store.data.org || {}).fileCap || 1) * GB, todo = () => items.filter((x) => x.pid && !x.have && !off.has(`${x.who}|${x.k}`));
    const count = () => { const l = todo(), size = l.reduce((a, x) => a + x.size, 0); return { l, size, over: base + size > cap(), people: new Set(l.map((x) => x.pid)).size }; };
    const asks = () => { const m = new Map(); items.filter((x) => x.ask).forEach((x) => { const k = keyOf(x); if (!m.has(k)) m.set(k, { k, x, n: 0, kinds: new Set() }); m.get(k).n += 1; m.get(k).kinds.add(A.kindOf(x.who, x.k).label); }); return [...m.values()].sort((a, b) => a.x.n.localeCompare(b.x.n, 'ko')); };
    const say = (p, who) => `${p.name} (${who === 'staff' ? [p.birth, p.leave && '퇴사'].filter(Boolean).join(', ') || '생년월 없음' : p.no ? `인정번호 끝 ${String(p.no).replace(/\D/g, '').slice(0, 10).slice(-4)}` : '인정번호 없음'})`;
    const opts = (a) => { const l = people(a.x.who).filter((p) => p.name), top = a.x.many.map((id) => l.find((p) => p.id === id)).filter(Boolean); return [['', '넣지 않음']].concat(top.concat(l.filter((p) => !top.includes(p)).sort((p, q) => p.name.localeCompare(q.name, 'ko'))).map((p) => [p.id, say(p, a.x.who)])); };
    if (!document.getElementById('dlg')) document.body.insertAdjacentHTML('beforeend', K.DIALOG);
    settle(); const allAsk = asks();
    const cell = (l, v, sub, cls) => `<li${cls ? ` class="${cls}"` : ''}><span>${l}</span><b>${v}</b>${sub ? `<small>${sub}</small>` : ''}</li>`;
    const nums = () => { const c = count(), gone = items.filter((x) => x.have).length, l = allAsk.filter((a) => !pick[a.k]), left = l.length, pct = (v) => Math.max(0, Math.min(100, v / cap() * 100)); return `<ul class="pk-n">${cell('넣을 파일', `${fmt(c.l.length)}개`)}${cell('사람', `${fmt(c.people)}명`)}${cell('확인할 것', `${fmt(left)}명`, left ? `파일 ${fmt(l.reduce((a, x) => a + x.n, 0))}개` : '', left ? 'ask' : '')}${cell('이미 있는 것', `${fmt(gone)}개`, gone ? '다시 넣지 않음' : '')}</ul>
      <div class="pk-cap${c.over ? ' over' : ''}"><p><b>서버 자리</b><span>지금 ${big(base)} + 이번에 ${big(c.size)} = ${big(base + c.size)}</span><label><span>한도</span>${select(caps, String((store.data.org || {}).fileCap || 1), { name: 'pk-cap' })}</label></p><div class="pk-bar" role="img" aria-label="한도의 ${Math.round((base + c.size) / cap() * 100)}%"><i style="width:${pct(base)}%"></i><em style="width:${Math.min(100 - pct(base), pct(c.size))}%"></em></div>${c.over ? `<p class="pk-warn">한도를 ${big(base + c.size - cap())} 넘습니다. 넣을 종류를 줄이거나, 서버 요금제를 바꾼 뒤 한도를 고쳐 주세요.</p>` : ''}</div>`; };
    const table = () => K.table(['넣기', '구분', '서류', '파일', '사람', '크기', '이미 있음', '들어가는 곳'], A.groups(items).map((g) => `<tr><td><input type="checkbox" data-pkk="${g.key}"${off.has(g.key) ? '' : ' checked'} aria-label="${g.label} 넣기"></td><td>${SIDE[g.who]}</td><th scope="row">${g.label}</th><td class="r">${fmt(g.n)}개</td><td class="r">${fmt(g.people)}명</td><td class="r">${big(g.size)}</td><td class="r">${g.have ? `${fmt(g.have)}개` : '–'}</td><td>${g.to}</td></tr>`), { cls: 'pk-t' });
    const askBox = () => (allAsk.length ? `<section class="pk-a"><h3>확인할 것 ${allAsk.length}명 <span>고르지 않으면 넣지 않습니다</span></h3><div>${allAsk.map((a) => `<div class="pk-q"><p><b>${esc(a.x.n)}${a.x.key ? ` ${a.x.key}` : ''}</b><span>${SIDE[a.x.who]}, ${a.x.why}</span></p><p><span>${esc([...a.kinds][0])}${a.kinds.size > 1 ? ` 외 ${a.kinds.size - 1}가지` : ''}, ${a.n}개</span>${select(opts(a), pick[a.k] || '', { 'data-pkw': a.k, 'aria-label': `${a.x.n} 누구인지` })}</p></div>`).join('')}</div></section>` : '');
    const ok = FS().on, btn = () => { const c = count(); return [c.over ? '한도를 넘어 넣을 수 없음' : c.l.length ? `${fmt(c.l.length)}개 넣기` : '넣을 파일 없음', !ok || c.over || !c.l.length]; };
    K.win('첨부서류 한꺼번에 넣기', `<div class="pk-top">${nums()}</div>${ok ? '' : '<p class="pk-warn">서버에 로그인해야 파일을 넣을 수 있습니다.</p>'}<div class="pk-body${allAsk.length ? ' two' : ''}"><div>${new Set(items.map((x) => x.who)).size > 1 ? `<div class="pk-w"><b>넣을 자료</b>${K.radios('pk-side', [['', '모두'], ['client', '수급자만'], ['staff', '직원만']], '', '넣을 자료')}</div>` : ''}<div class="pk-k">${table()}</div></div>${askBox()}</div>${odd.length ? `<p class="hint">이름에서 사람과 서류를 찾지 못한 파일 ${fmt(odd.length)}개는 넣지 않습니다: ${esc(odd.slice(0, 5).join(', '))}${odd.length > 5 ? ' 등' : ''}</p>` : ''}`, `<button type="submit" class="btn main" id="pk-go"${btn()[1] ? ' disabled' : ''}>${btn()[0]}</button>`, (form, el, dlg) => {
      form.dataset.noread = '1'; form.classList.add('pk-win'); const $ = (s) => form.querySelector(s), fresh = (t) => { settle(); $('.pk-top').innerHTML = nums(); if (t) $('.pk-k').innerHTML = table(); const [w, no] = btn(); $('#pk-go').textContent = w; $('#pk-go').disabled = no; };
      form.addEventListener('change', (e) => { const d = e.target.dataset; if (d.pkk) { if (e.target.checked) off.delete(d.pkk); else off.add(d.pkk); fresh(); } else if (d.pkw !== undefined) { pick[d.pkw] = e.target.value; fresh(true); } else if (e.target.name === 'pk-side') { off.clear(); A.groups(items).forEach((g) => { if (e.target.value && g.who !== e.target.value) off.add(g.key); }); fresh(true); } else if (e.target.name === 'pk-cap') { store.data.org = Object.assign({}, store.data.org, { fileCap: Number(e.target.value) }); store.save(); fresh(); } });
      form.addEventListener('submit', (e) => { e.preventDefault(); if (count().l.length && !btn()[1]) run(form, dlg, count().l, done); });
    });
  }

  /* 넣는 동안: 네 개씩 나란히 올리고, 올라간 것만 적는다. 계속 실패하면 멈춘다 */
  async function run(form, dlg, list, done) {
    const total = list.length, bad = [], t0 = Date.now(), ids = new Set(); let at = 0, n = 0, dry = 0, stop = false, full = false, unsaved = 0, saved = true, busy = null; const today = K.today(), certs = [], kinds = A.groups(list).map((g) => Object.assign(g, { all: g.n, ok: 0, bad: 0 })), of = (x) => kinds.find((g) => g.key === `${x.who}|${x.k}`);
    list = list.slice().sort((a, b) => kinds.indexOf(of(a)) - kinds.indexOf(of(b)));
    const stay = (e) => { e.preventDefault(); e.returnValue = ''; }, hold = (e) => e.preventDefault(); window.addEventListener('beforeunload', stay); dlg.addEventListener('cancel', hold); if (LTC.up) LTC.up.busy = true;
    form.querySelector('.body').innerHTML = `<h2 id="dlg-title">첨부서류 넣는 중</h2><div class="pk-run"><p><b><span id="pk-c">0</span> / ${fmt(total)}개</b></p><progress id="pk-p" max="${total}" value="0"></progress><p class="pk-sub"><span id="pk-s">남은 시간을 재는 중입니다.</span><span id="pk-e"></span></p><p class="hint">이 창을 열어 두세요. 중간에 멈추거나 끊겨도 같은 파일을 다시 놓으면 빠진 것부터 이어집니다.</p></div>${K.table(['서류', '넣은 것 / 전체', '상태'], kinds.map((g) => `<tr data-pkr="${g.key}"><th scope="row">${SIDE[g.who]} ${g.label}</th><td class="r">0 / ${fmt(g.all)}</td><td>${K.cell('none', '기다림')}</td></tr>`), { cls: 'pk-r' })}`;
    form.querySelector('.foot').innerHTML = '<button type="button" class="btn" id="pk-stop">멈추기</button>'; form.querySelector('#pk-stop').addEventListener('click', (e) => { stop = true; e.target.disabled = true; e.target.textContent = '마무리하는 중'; });
    const x2 = dlg.querySelector('.dlg-x, .win-x, [data-x]'); if (x2) x2.hidden = true;
    const show = (x) => { const c = form.querySelector('#pk-c'); if (!c) return; c.textContent = fmt(n); form.querySelector('#pk-p').value = n + bad.length; form.querySelector('#pk-e').textContent = bad.length ? `못 넣은 것 ${fmt(bad.length)}개` : ''; if (x) { const g = of(x), tr = form.querySelector(`[data-pkr="${g.key}"]`), end = g.ok + g.bad >= g.all; tr.cells[tr.cells.length - 2].textContent = `${fmt(g.ok)} / ${fmt(g.all)}`; tr.cells[tr.cells.length - 1].innerHTML = end ? (g.bad ? K.cell('over', `${fmt(g.bad)}개 못 넣음`) : K.cell('done', '끝남')) : K.cell('todo', '넣는 중'); } const left = total - n - bad.length, s = n ? (Date.now() - t0) / n * left / 1000 : 0; form.querySelector('#pk-s').textContent = !n ? '남은 시간을 재는 중입니다.' : s < 60 ? '1분 안에 끝납니다.' : `${Math.ceil(s / 60)}분쯤 남았습니다.`; };
    const keep = () => { if (!unsaved) return; unsaved = 0; if (store.save() === false) saved = false; };
    const one = async (x) => { let won = false;
      try { const blob = await x.get(); if (!blob.size || blob.size > 20 * MB) { bad.push([x, blob.size ? '20MB가 넘음' : '빈 파일']); return; }
        const path = A.pathOf(x, x.pid); let r = await FS().put(path, blob, TYPE[x.ext]); if (!r.ok && ![401, 403, 413].includes(r.status)) { await new Promise((k) => setTimeout(k, 1500)); r = await FS().put(path, blob, TYPE[x.ext]); }
        if (!r.ok) { dry += 1; if (r.status === 413 || r.status === 402 || r.status === 507) full = true; if (dry >= 6 || full) stop = true; bad.push([x, full ? '서버 자리가 모자람' : '올리지 못함']); return; }
        dry = 0; if (!A.place(store.data, x, x.pid, blob.size, today, store.id)) { bad.push([x, '넣을 사람을 찾지 못함']); return; } n += 1; won = true; unsaved += 1; ids.add(`${x.who}|${x.pid}`);
        if (x.who === 'staff' && x.k === 'cert' && LTC.signsUI) { const p = store.data.staff.find((y) => y.id === x.pid); if (p && !p.photo) certs.push([x.pid, blob, x.name]); }
      } catch (e) { dry += 1; if (dry >= 6) stop = true; bad.push([x, '파일을 열지 못함']); } finally { const g = of(x); if (won) g.ok += 1; else g.bad += 1; show(x); }
    };
    busy = setInterval(keep, 20000);
    await Promise.all([0, 1, 2, 3].map(async () => { while (at < list.length && !stop) { const x = list[at]; at += 1; await one(x); } })); clearInterval(busy); keep();
    let pics = 0; if (certs.length && !stop) { const s = form.querySelector('#pk-s'); if (s) s.textContent = '자격증에서 직원 사진을 찾는 중입니다.'; for (const [id, blob, name] of certs) { if (stop) break; const p = store.data.staff.find((y) => y.id === id); if (p && !p.photo) { try { if (await LTC.signsUI.fromCert(id, blob, name)) pics += 1; } catch (e) { /* 직접 넣을 수 있다 */ } } } if (pics && store.save() === false) saved = false; }
    window.removeEventListener('beforeunload', stay); dlg.removeEventListener('cancel', hold); if (LTC.up) LTC.up.busy = false;
    const left = total - n - bad.length, many = (w) => [...ids].filter((k) => k.startsWith(w)).length;
    form.querySelector('.body').innerHTML = `<h2 id="dlg-title">첨부서류를 ${left || bad.length ? '일부 ' : ''}넣었습니다</h2><ul class="pk-n"><li><b>${fmt(n)}개</b><span>넣은 파일</span></li><li><b>${fmt(many('client'))}명</b><span>수급자</span></li><li><b>${fmt(many('staff'))}명</b><span>직원</span></li>${pics ? `<li><b>${fmt(pics)}명</b><span>넣은 사진</span></li>` : ''}<li class="${bad.length + left ? 'ask' : ''}"><b>${fmt(bad.length + left)}개</b><span>못 넣은 파일</span></li></ul>
      ${saved ? '' : '<p class="pk-warn">파일은 올라갔지만 목록을 저장하지 못했습니다. 로그인을 확인하고 같은 파일을 다시 놓아 주세요.</p>'}${full ? '<p class="pk-warn">서버 자리가 모자라 멈췄습니다. 요금제를 바꾼 뒤 같은 파일을 다시 놓으면 이어집니다.</p>' : left ? `<p class="pk-warn">${fmt(left)}개가 남았습니다. 같은 파일을 다시 놓으면 이어집니다.</p>` : ''}${bad.length ? K.table(['파일', '까닭'], bad.slice(0, 200).map(([x, w]) => `<tr><td class="l">${esc(x.name)}</td><td>${w}</td></tr>`)) : ''}`;
    form.querySelector('.foot').innerHTML = `${ids.size && many('client') ? `<a class="btn" href="${LTC.ui.link('clients')}">수급자 관리</a>` : ''}${many('staff') ? `<a class="btn" href="${LTC.ui.link('staff')}">직원 관리</a>` : ''}<button type="button" class="btn main" data-close>닫기</button>`;
    if (done) done(n); toast(`첨부서류 ${fmt(n)}개를 넣었습니다.`);
  }
  LTC.attachUI = { split, open };
})();
