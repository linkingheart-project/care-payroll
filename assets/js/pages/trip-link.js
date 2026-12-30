/* 출장 시스템과 서로 맞추기: 출장 시스템의 '마음이음 연동' 단추가 이 화면을 새 창으로 연다.
   받는 창과 주고받기만 여기서 하고, 계산은 triplink.js 에 있다 */
(() => {
  const ORIGIN = 'https://trip.linkingheart.kr', LTC = window.LTC, { store } = LTC, T = LTC.trip, L = LTC.tripLink, { esc, select, render, toast } = LTC.ui;
  const Q = new URLSearchParams(location.search), box = window.opener; if (!box || Q.get('link') !== '1') return;
  const DAYS = ['일', '월', '화', '수', '목', '금', '토'], KIND = { v: '방문', d: '출발·도착', b: '방문 불가', p: '방문 조건', l: '자주 쓰는 장소', c: '방문 약속' }, SAY = { ok: '약속함', change: '바꿔 달라고 함' };
  const post = (m) => { try { box.postMessage(m, ORIGIN); } catch (e) { /* 닫힌 창 */ } }, sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
  let waiting = null, over = false;
  window.addEventListener('message', (e) => { if (e.origin !== ORIGIN || e.source !== box || !e.data) return; if (waiting && ['trip-data', 'trip-done', 'trip-error'].includes(e.data.type)) { const w = waiting; waiting = null; if (e.data.type === 'trip-error') w.no(Error(String(e.data.text || '').slice(0, 200))); else w.ok(e.data); } });
  const ask = (msg, ms) => new Promise((ok, no) => { waiting = { ok, no }; post(msg); setTimeout(() => { if (waiting && waiting.ok === ok) { waiting = null; no(Error('출장 시스템 창이 답하지 않습니다. 그 창을 열어 둔 채 다시 눌러 주세요.')); } }, ms); });
  const end = (text) => { if (over) return; over = true; post({ type: 'care-end', text }); const u = new URL(location.href); u.searchParams.delete('link'); history.replaceState(null, '', u); };

  const dlg = document.createElement('dialog'); dlg.id = 'dlg'; dlg.className = 'big'; dlg.setAttribute('aria-labelledby', 'tl-title'); document.body.append(dlg);
  const show = (body, foot) => { dlg.innerHTML = `<form method="dialog" class="win tr-win" novalidate><div class="body"><h2 id="tl-title">출장 시스템과 맞추기</h2>${body}</div><div class="foot">${foot || ''}<button type="button" class="btn" data-close>닫기</button></div></form>`; if (!dlg.open) dlg.showModal(); return dlg.querySelector('form'); };
  dlg.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) dlg.close(); });
  let busy = false; dlg.addEventListener('cancel', (e) => { if (busy) e.preventDefault(); }); dlg.addEventListener('close', () => end('마음이음 창을 닫았습니다. 바뀐 것은 없습니다.'));
  const fail = (text) => { busy = false; show(`<p class="tr-say over" role="alert">${esc(text)}</p>`); end(text); };

  const own = () => { const t = store.data.trips || T.blank(); return Object.assign(T.blank(), t); };
  const clients = () => store.data.clients.map((c) => ({ id: c.id, name: c.name, addr: c.addr || '' })), endOf = (c) => (((c.flow || {}).end || {}).date) || '';
  const person = (id) => (store.data.clients.find((c) => c.id === id) || {}).name || '', worker = (id) => (store.data.staff.find((s) => s.id === id) || {}).name || '';
  const md = (d) => `${Number(d.slice(5, 7))}.${d.slice(8)}(${DAYS[T.dow(d)]})`;
  /* 한 줄에 보일 글: 누구, 무엇 */
  function words(x) {
    const p = x.key.split('|'), v = (o) => (o ? `${md(o.day)} ${o.start || o.arrive || '시각 없음'}${o.end ? `~${o.end}` : ''}${o.confirmedAt ? ' 확정' : ''}` : '없음');
    if (x.kind === 'v') { const same = x.mine && x.his && v(x.mine) === v(x.his), more = (o) => v(o) + (same ? ` (도착 ${o.arrive || '–'}, 출발 ${o.depart || '–'}, 이동 ${o.driveMin == null ? '–' : `${o.driveMin}분`})` : ''); return [person(p[3]), worker(p[2]), more(x.his), more(x.mine)]; }
    if (x.kind === 'd') { const t = (o) => (o ? [o.origin && `출발지 ${o.origin}`, o.destination && `도착지 ${o.destination}`, o.depart && `${o.depart} 출발`, o.end && `${o.end}까지`, o.returnMin != null && `돌아오는 데 ${o.returnMin}분`].filter(Boolean).join(', ') : '기본대로'); return [md(p[3]), worker(p[2]), t(x.his), t(x.mine)]; }
    if (x.kind === 'c') return [person(p[3]), worker(p[2]), SAY[x.his] || '약속 전', SAY[x.mine] || '약속 전'];
    if (x.kind === 'b') { const t = (o) => (o ? `${p[2]} ${md(o.from)}${o.to ? `~${md(o.to)}` : '부터'}` : '없음'); return [person(p[1]), '', t(x.his), t(x.mine)]; }
    if (x.kind === 'p') { const t = (o) => (o ? [o.blockedDays.length && `${o.blockedDays.map((d) => DAYS[d]).join('·')} 안 됨`, ...o.windows.map((w) => `${DAYS[w.dow]} ${w.from}~${w.to} ${w.kind}`), o.excluded.length && `안 되는 날짜 ${o.excluded.length}일`].filter(Boolean).join(', ') : '없음'); return [person(p[1]), '', t(x.his), t(x.mine)]; }
    const t = (o) => (o ? o.address : '없음'); return [(x.his || x.mine).name, '', t(x.his), t(x.mine)];
  }
  const table = (list, pick) => `<table class="flowlog tl-tab" data-sort-keep><thead><tr><th scope="col">종류</th><th scope="col">누구·언제</th><th scope="col">담당</th><th scope="col">출장 시스템</th><th scope="col">마음이음</th></tr></thead><tbody>${list.map((x, i) => { const w = words(x), cell = (side, text) => (pick ? `<label class="check"><input type="radio" name="a${i}" data-k="${esc(x.key)}" value="${side}"> ${esc(text)}</label>` : (side === 'take') === (x.act === 'take') ? `<b>${esc(text)}</b>` : text === '없음' ? '<span class="mut">없음</span>' : `<s>${esc(text)}</s>`); return `<tr><td class="nw">${KIND[x.kind]}</td><th scope="row">${esc(w[0])}</th><td class="nw">${esc(w[1])}</td><td class="l">${cell('take', w[2])}</td><td class="l">${cell('send', w[3])}</td></tr>`; }).join('')}</tbody></table>`;

  async function ready() {
    if (store.data.sample) throw Error('마음이음이 예시 자료를 보고 있습니다. 이 창에서 먼저 로그인한 뒤, 출장 시스템에서 연동 단추를 다시 눌러 주세요.');
    for (let i = 0; i < 20; i += 1) { if (LTC.cloud && LTC.cloud.state.on) break; await sleep(300); }
    if (!LTC.cloud || !LTC.cloud.state.on || LTC.cloud.state.expired) throw Error('마음이음에 로그인되어 있지 않습니다. 이 창에서 먼저 로그인한 뒤, 출장 시스템에서 연동 단추를 다시 눌러 주세요.');
    if (!(await LTC.cloud.syncNow())) throw Error('마음이음이 서버 자료를 불러오지 못했습니다. 잠시 뒤 다시 눌러 주세요.');
  }
  const around = () => { const d = new Date(), at = (n) => { const x = new Date(d.getFullYear(), d.getMonth() + n, 1); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`; }; return Array.from(new Set([at(-1), at(0), at(1), at(2)].concat(own().plans.filter((p) => p.visits.length).map((p) => p.month)))).sort().slice(-12); };

  async function go() {
    const form0 = show('<p role="status">두 곳의 자료를 견주는 중입니다…</p>'); void form0;
    await ready(); const months0 = around(), msg = await ask({ type: 'care-ready', months: months0 }, 60000), who = {}, pick = {}, choice = {};
    const ended = Object.fromEntries(store.data.clients.filter(endOf).map((c) => [c.id, endOf(c)])), months = msg.months.map((m) => m.month), link = own().link || {};
    const read = (m) => L.theirs(m, { clients: clients(), staff: store.data.staff, link, who, pick, ended, newId: store.id, now: new Date().toISOString() });
    let him, list; const calc = () => { him = read(msg); list = L.first(L.compare(L.ours(own(), months), him.items, link.base, L.reach(him), L.waiting(him)), link, own().plans); list.forEach((x) => { if (x.pre && !choice[x.key]) choice[x.key] = x.pre; }); };
    him = read(msg); if (!link.base) Object.assign(pick, L.guess(him, own().plans)); calc();
    const save = (trips, him2, done) => { trips.link = { users: Object.assign({}, link.users, Object.fromEntries(Object.entries(him2.who).filter((x) => x[1]))), people: Object.assign({}, link.people, him2.people.same), base: L.remember(L.ours(trips, months), him2.items, link.base, done, months), at: new Date().toISOString() }; T.settleAsks(trips, LTC.ui.today ? LTC.ui.today() : new Date(Date.now() + 324e5).toISOString().slice(0, 10), store.id); T.addLog(trips, store.data.trips || T.blank(), new Date(Date.now() + 324e5).toISOString().slice(0, 16).replace('T', ' ')); store.data.trips = trips; store.save(); };
    if (!list.length && !him.unmapped.length && !him.people.ask.length) { save(own(), him, new Set()); await LTC.cloud.syncNow(); over = false; const text = '두 곳의 출장 일정이 서로 같습니다.'; end(text); show(`<p class="tr-say" role="status">${text}</p>`); render(); return; }

    const draw = () => {
      const by = (a) => list.filter((x) => x.act === a), asks = by('ask'), takes = by('take'), sends = by('send'), staff = [['', '맞추지 않음']].concat(store.data.staff.slice().sort((a, b) => a.name.localeCompare(b.name, 'ko')).map((s) => [s.id, s.name]));
      const again = sends.concat(asks.filter((x) => choice[x.key] !== 'take')).filter((x) => x.kind === 'v' && x.his && x.his.confirmedAt && L.vSig(x.his) !== (x.mine ? L.vSig(x.mine) : '')).length;
      const form = show(`<p class="hint">견준 달: ${months.map((m) => `${Number(m.slice(0, 4))}년 ${Number(m.slice(5))}월`).join(', ')}. 굵은 글자가 맞춘 뒤의 내용입니다.</p>
        ${him.unmapped.length ? `<h3>누구인지 고를 아이디</h3><div class="grid">${him.unmapped.map((u) => `<label class="f">${esc(u)}${him.names[u] ? ` (${esc(him.names[u])})` : ''}${select(staff, who[u] || '', { name: 'who', 'data-u': u })}</label>`).join('')}</div>` : ''}
        ${him.people.ask.length ? `<h3>이름만 같은 분</h3><p class="hint">주소를 견주어 같은 분이면 고르세요. 고르지 않은 분의 일정은 맞추지 않습니다.</p><table class="flowlog tr-ask" data-sort-keep><thead><tr><th scope="col">이름</th><th scope="col">출장 시스템 주소</th><th scope="col">마음이음 수급자</th></tr></thead><tbody>${him.people.ask.map((r) => `<tr><th scope="row">${esc(r.name)}</th><td class="l">${esc(r.address)}</td><td class="l">${select([['', '맞추지 않음']].concat(r.list.map((c) => [c.id, c.addr || '주소 없음'])), pick[r.id] || '', { name: 'pick', 'data-p': r.id, 'aria-label': r.name })}</td></tr>`).join('')}</tbody></table>` : ''}
        ${asks.length ? `<h3>${asks.some((x) => x.pre) ? '두 곳이 서로 다른 것' : '양쪽에서 다르게 고친 것'} ${asks.length}건</h3><p class="tl-all"><span>${asks.some((x) => x.pre) ? '첫 연동이라 출장 시스템 쪽을 골라 두었습니다. 마음이음에서 고친 것만 바꿔 고르세요.' : '어느 쪽으로 할지 고르세요. 고르지 않은 것은 그대로 둡니다.'}</span><button type="button" class="btn" data-all="take">모두 출장 시스템대로</button><button type="button" class="btn" data-all="send">모두 마음이음대로</button></p>${table(asks, true)}` : ''}
        ${takes.length ? `<h3>마음이음에 넣을 것 ${takes.length}건</h3>${table(takes)}` : ''}${sends.length ? `<h3>출장 시스템에 넣을 것 ${sends.length}건</h3>${table(sends)}` : ''}
        ${again ? `<p class="hint">출장 시스템에서 확정한 방문 ${again}건을 고칩니다. 시각이 바뀐 분은 방문 약속을 다시 받아야 합니다.</p>` : ''}${list.length ? '' : '<p>맞출 것이 없습니다.</p>'}`, `<button type="submit" class="btn main"${list.length ? '' : ' disabled'}>맞추기</button>`);
      asks.forEach((x, i) => form.querySelectorAll(`[name="a${i}"]`).forEach((r) => { r.checked = choice[x.key] === r.value; }));
      form.addEventListener('change', (e) => { const t = e.target; if (t.dataset.k) { choice[t.dataset.k] = t.value; const at = dlg.querySelector('.body').scrollTop; draw(); dlg.querySelector('.body').scrollTop = at; return; } if (t.name === 'who') who[t.dataset.u] = t.value; else if (t.name === 'pick') { if (t.value) pick[t.dataset.p] = t.value; else delete pick[t.dataset.p]; } else return; calc(); draw(); });
      form.addEventListener('click', (e) => { const b = e.target.closest('[data-all]'); if (b) { asks.forEach((x) => { choice[x.key] = b.dataset.all; }); draw(); } });
      form.addEventListener('submit', (e) => { e.preventDefault(); apply().catch((err) => fail(err.message)); });
    };
    async function apply() {
      busy = true; const pickd = list.map((x) => (x.act === 'ask' ? Object.assign({}, x, { act: choice[x.key] || '' }) : x)), takes = pickd.filter((x) => x.act === 'take'), sends = pickd.filter((x) => x.act === 'send'), out = L.send(sends, him, own().plans);
      show('<p role="status">맞추는 중입니다. 두 창을 닫지 마세요…</p>'); dlg.querySelector('[data-close]').disabled = true;
      let him2 = him, bad = out.no.slice(), sent = [];
      if (out.ops.length) { const r = await ask({ type: 'care-ops', ops: out.ops, months: months0 }, 600000); him2 = read(r); bad = bad.concat(r.bad || []); sent = r.done || []; }
      const trips = L.take(own(), takes, store.id, him), done = new Set(sent.concat(takes.filter((x) => (him2.items[x.key] || {}).sig === (him.items[x.key] || {}).sig).map((x) => x.key)));
      save(trips, him2, done); const up = await LTC.cloud.syncNow(); busy = false;
      const badKeys = new Map(bad.map((b) => [b.key, b.why])), rows = sends.filter((x) => badKeys.has(x.key)), left = pickd.filter((x) => !x.act).length;
      const text = `마음이음에 ${takes.length}건, 출장 시스템에 ${sent.length}건을 넣었습니다.${rows.length ? ` 넣지 못한 것 ${rows.length}건.` : ''}${left ? ` 고르지 않은 것 ${left}건.` : ''}`; end(text); render(); toast(text);
      show(`<p class="tr-say" role="status">${esc(text)}</p>${up ? '' : '<p class="tr-say over">마음이음 서버에는 아직 올리지 못했습니다. 창을 닫지 말고 잠시 기다리세요.</p>'}${rows.length ? `<h3>출장 시스템에 넣지 못한 것</h3><table class="flowlog" data-sort-keep><thead><tr><th scope="col">종류</th><th scope="col">누구·언제</th><th scope="col">담당</th><th scope="col">까닭</th></tr></thead><tbody>${rows.map((x) => { const w = words(x); return `<tr><td class="nw">${KIND[x.kind]}</td><th scope="row">${esc(w[0])}</th><td class="nw">${esc(w[1])}</td><td class="l">${esc(badKeys.get(x.key))}</td></tr>`; }).join('')}</tbody></table>` : ''}`);
    }
    draw();
  }
  go().catch((e) => fail(e.message));
})();
