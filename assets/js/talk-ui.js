/* 상담녹음 글 올리기 창: 파일 → 누구의 어느 방문인지 확인 → 한 말을 일지 칸으로 나눈 것 확인 → 작성 창에 넣는다.
   저장은 작성 창의 [저장]을 눌러야 된다. 나누는 일은 이 화면 안에서 하고, 지피티는 단추를 눌러 동의서 문구를 확인한 때에만 쓴다 */
(function () {
  const LTC = window.LTC, { store } = LTC, { esc, toast, select } = LTC.ui, T = LTC.talkFile, dot = (d) => String(d || '').replace(/-/g, '.');
  const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }, ACCEPT = '.txt,.srt,.vtt,.docx,.hwpx,.hwp,.pdf', KINDS = ['방문요양', '방문목욕'];
  const NAME = (k) => (LTC.autoAI && LTC.autoAI.NAME[k]) || k, ITEMS = ['eat', 'walk', 'body', 'wc', 'wash', 'life', 'mind', 'act', 'home', 'client', 'keeper', 'told', 'want', 'etc'];
  let dlg = null, S = null;

  async function textOf(file) {
    if (/\.(txt|srt|vtt)$/i.test(file.name)) { const b = await file.arrayBuffer(), u = new Uint8Array(b, 0, Math.min(b.byteLength, 400)), bom = u.slice(0, 2).join(), zero = [0, 0]; u.forEach((n, i) => { if (!n) zero[i % 2] += 1; });
      if (bom === '255,254' || (zero[1] > 4 && zero[1] > zero[0] * 2)) return new TextDecoder('utf-16le').decode(b); if (bom === '254,255' || (zero[0] > 4 && zero[0] > zero[1] * 2)) return new TextDecoder('utf-16be').decode(b);
      try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { return new TextDecoder('euc-kr').decode(b); } }
    const r = await LTC.fileRead.read({ name: file.name, blob: async () => file }, () => true); return (r.pages || []).join('\n');
  }
  async function load(file) {
    const x = { file, name: file.name, keep: true, doc: 'duty', kind: KINDS[0], done: false }; try { x.text = await textOf(file); } catch (e) { x.text = ''; }
    x.bad = T.broken(x.text); if (x.bad) x.text = ''; x.list = T.turns(x.text); x.min = T.lengthOf(x.list); x.roles = T.rolesOf(x.list, store.data);
    const base = file.name.replace(/\.[^.]+$/, ''), a = T.whenIn(base, today()), b = T.whenIn(x.text.slice(0, 300).split('\n').slice(0, 4).join(' '), today()); x.when = a.date ? '파일 이름' : b.date ? '글 첫머리' : '';
    if (a.date) { x.date = a.date; x.time = a.time || (b.date === a.date ? b.time : ''); } else if (b.date) { x.date = b.date; x.time = b.time; } else { const m = file.lastModified ? new Date(file.lastModified - new Date().getTimezoneOffset() * 60000).toISOString() : ''; x.date = m.slice(0, 10); x.time = ''; x.when = m ? '파일이 만들어진 날' : ''; }
    if (x.date > today()) { x.date = ''; x.time = ''; } find(x); return x;
  }
  function find(x) {
    const m = T.match(store.data, { date: x.date, time: x.time }, x.name, x.text); x.visits = m.list; x.why = m.why; x.sure = m.sure; x.clientId = m.pick ? m.pick.clientId : ''; if (x.when === '파일이 만들어진 날' && x.sure && !/이름/.test(x.why)) x.sure = false; who(x);
  }
  /* 수급자가 정해지면 작성자와 급여 종류를 채운다 */
  function who(x) {
    const v = x.visits.find((y) => y.clientId === x.clientId), G = LTC.gather; x.staffId = (v && v.staffId) || x.staffId || ''; x.dutyId = v && v.duty; x.consultId = v && v.consult;
    if (x.clientId && x.date && G) { const n = (kind) => { try { return G.visits(store.data, { clientId: x.clientId, kind, from: G.plus(x.date, -30), date: x.date }).n; } catch (e) { return 0; } }; x.kind = !n(KINDS[0]) && n(KINDS[1]) ? KINDS[1] : KINDS[0]; }
  }
  const client = (x) => store.data.clients.find((c) => c.id === x.clientId);
  const split = (x) => { const r = T.sort(x.list, x.roles); x.rows = r.pieces.concat(r.left.map((p) => Object.assign({ item: '' }, p))); x.ai = false; };
  /* 이 녹음이 고른 수급자의 것인지. 다른 수급자의 녹음이면 넣지 않고, 알 수 없으면 확인을 받는다 */
  function belong(x) {
    const o = T.owner(store.data, x.clientId, x.name, x.text), me = (client(x) || {}).name || '';
    if (o.state === 'other' && o.where === '파일 이름') return { stop: true, say: `파일 이름에 다른 수급자(${o.name})의 이름이 있습니다. ${me} 님의 일지에는 넣지 않았습니다. 파일을 다시 확인해 주세요.` };
    if (o.state === 'other') return { ask: true, say: `대화에 다른 수급자(${o.name})의 이름이 나옵니다.` }; if (o.state === 'none' && S.one) return { ask: true, say: '녹음 글에서 수급자 이름을 찾지 못했습니다.' }; return {};
  }

  const STEP = () => (S.one ? S.one.steps || ['내용 확인', '일지에 넣기'] : ['방문 확인', '내용 확인', '자료 고르기', '업무수행일지']);
  const frame = (title, on, body, foot) => `<form method="dialog" novalidate><h2 id="au-t">${title}</h2><ol class="au-n">${STEP().map((s, i) => `<li${on === i ? ' aria-current="step"' : ''}>${i + 1}. ${s}</li>`).join('')}</ol><div class="au-b">${body}</div><div class="foot">${foot}<button type="button" class="btn" data-x>닫기</button></div><input type="file" data-more accept="${ACCEPT}" data-zip="own" multiple hidden></form>`;
  /* 1. 파일마다 누구의 어느 방문인지 */
  function files() {
    const all = store.data.clients.slice().sort((a, b) => a.name.localeCompare(b.name, 'ko')), name = (id) => (store.data.clients.find((c) => c.id === id) || {}).name || '';
    return frame(`상담녹음 글 올리기 <small>${S.files.length}개</small>`, 0, `<p class="au-say">파일 이름의 날짜와 시각으로 방문을 찾았습니다. 수급자가 맞는지 확인하고 [내용 확인]을 누르세요.</p>${S.files.map((x, i) => { const v = new Set(x.visits.map((y) => y.clientId));
      return `<section class="tk-f${x.done ? ' done' : ''}" data-i="${i}"><h3><span>${esc(x.name)}</span><small>${[x.list.length ? `말 ${x.list.length}번` : '', x.min ? `약 ${x.min}분` : ''].filter(Boolean).join(' · ')}</small></h3>${x.list.length ? `<div class="tk-g"><label>방문한 날<input type="date" data-k="date" value="${esc(x.date)}" max="${today()}"></label><label>시각<input type="time" data-k="time" value="${esc(x.time)}"></label>
        <label class="tk-c">수급자<select data-k="clientId"${x.clientId ? '' : ' class="need"'}><option value="">고르기</option>${x.visits.length ? `<optgroup label="그날의 방문">${x.visits.map((y) => `<option value="${esc(y.clientId)}"${y.clientId === x.clientId ? ' selected' : ''}>${esc([y.start, name(y.clientId), y.src].filter(Boolean).join(' · '))}</option>`).join('')}</optgroup>` : ''}<optgroup label="모든 수급자">${all.filter((c) => !v.has(c.id)).map((c) => `<option value="${esc(c.id)}"${c.id === x.clientId ? ' selected' : ''}>${esc([c.name, (c.birth || '').slice(0, 4), c.end ? '종결' : ''].filter(Boolean).join(' · '))}</option>`).join('')}</optgroup></select></label>
        <span class="pill ${x.done || (x.clientId && x.sure) ? 'ok' : 'warn tk-q'}">${esc(x.done ? '일지를 썼습니다' : x.why)}</span><button type="button" class="btn${x.done ? '' : ' main'}" data-next="${i}">${x.done ? '다시 확인' : '내용 확인'}</button></div>` : `<p class="hint">${x.bad ? '글자가 깨져 읽지 못했습니다. 녹음 앱에서 다시 내보내거나 대화를 복사해 붙여넣어 주세요.' : '읽을 수 있는 대화가 없습니다. 녹음 앱에서 글(txt)로 내보낸 파일을 올려 주세요.'}</p>`}</section>`; }).join('')}`, '<button type="button" class="btn" data-add>파일 더 올리기</button>');
  }
  const where = (r) => `<option value="">넣지 않음</option>${[['상태', ITEMS.slice(0, 9)], ['상담', ITEMS.slice(9)]].map(([g, l]) => `<optgroup label="${g}">${l.map((k) => `<option value="${k}"${r.item === k ? ' selected' : ''}>${esc(NAME(k))}</option>`).join('')}</optgroup>`).join('')}`;
  const line = (r, i) => `<li data-r="${i}"${r.item ? '' : ' class="no"'}><select data-by aria-label="말한 사람">${['수급자', '보호자', '본 것'].map((b) => `<option value="${b}"${r.by === b ? ' selected' : ''}>${b === '본 것' ? '사회복지사' : b}</option>`).join('')}</select><span class="tk-t"><textarea rows="1" data-t aria-label="말한 내용">${esc(r.text)}</textarea>${r.ask ? `<small>물은 말: ${esc(r.ask)}</small>` : ''}</span><select data-to aria-label="넣을 곳">${where(r)}</select></li>`;
  /* 2. 한 말을 일지 칸으로 */
  function talk(x) {
    const c = client(x) || {}, own = belong(x), names = Object.keys(x.roles), use = x.rows.map((r, i) => [r, i]), on = use.filter(([r]) => r.item || r.kept), off = use.filter(([r]) => !r.item && !r.kept), staff = store.data.staff.filter((s) => !s.leave || s.id === x.staffId).sort((a, b) => a.name.localeCompare(b.name, 'ko')), had = x.doc === 'duty' ? x.dutyId : x.consultId;
    const first = (n) => { const l = x.list.filter((t) => t.who === n).map((t) => t.text.split('\n')[0]).sort((a, b) => b.length - a.length)[0] || ''; return l.length > 60 ? `${l.slice(0, 60)}…` : l; };
    return frame(`${esc(c.name || '')} 상담녹음 <small>${dot(x.date)} ${esc([x.time, x.min ? `녹음 약 ${x.min}분` : ''].filter(Boolean).join(' · '))}</small>`, S.one && !S.one.steps ? 0 : 1, `${own.stop ? `<p class="au-stop" role="alert">${esc(own.say)}</p>` : own.ask ? `<div class="au-warn">${esc(own.say)} <label class="check"><input type="checkbox" data-mine${x.mine ? ' checked' : ''}> 이 녹음은 ${esc(c.name || '')} 님과의 상담이 맞습니다</label></div>` : ''}${S.one && S.one.date && x.date && x.when !== '파일이 만들어진 날' && S.one.date !== x.date ? `<p class="au-warn">녹음한 날(${dot(x.date)})이 작성 창의 방문한 날(${dot(S.one.date)})과 다릅니다. 날짜는 바꾸지 않으니 맞는지 확인해 주세요.</p>` : ''}${T.callOnly(x.list, x.rows) ? '<p class="au-warn">방문하기 전에 나눈 통화로 보입니다. 방문해서 나눈 상담으로 쓰지 마세요.</p>' : ''}${S.one ? '' : `<div class="tk-g tk-o"><label>쓸 서류${select([['duty', '업무수행일지 (상담일지도 함께)'], ['consult', '상담일지만']], x.doc, { 'data-k': 'doc' })}</label><label>작성자${select([['', '고르기']].concat(staff.map((s) => [s.id, s.name])), x.staffId, { 'data-k': 'staffId' })}</label><label>급여 종류${select(KINDS.map((k) => [k, k]), x.kind, { 'data-k': 'kind' })}</label>${had ? '<span class="pill warn tk-q">이날 쓴 일지가 있어 그 일지에 더합니다</span>' : ''}</div>`}
      <section class="au-i"><h3>말한 사람</h3><div class="tk-w">${names.map((n) => `<label><b>${esc(n || '구분 없음')}</b><span>${esc(first(n))}</span>${select(T.WHO.map((w) => [w, w]).concat(n ? [] : [['', '고르기']]), x.roles[n] || '', { 'data-role': n })}</label>`).join('')}</div>${names.length === 1 && !names[0] ? '<p class="au-warn">글에 말한 사람이 나뉘어 있지 않습니다. 묻는 말은 빼고 나머지를 나누었으니, 줄마다 누가 한 말인지 확인해 주세요.</p>' : ''}</section>
      <section class="au-i"><h3>일지에 넣을 말 <small>${on.length}개</small>${LTC.autoAI && LTC.autoAI.ready && LTC.autoAI.ready() ? `<button type="button" class="btn small" data-ai2${x.busy ? ' disabled' : ''}>${x.busy ? '나누는 중' : '지피티로 다시 나누기'}</button>` : ''}</h3>${x.ai ? '<p class="au-ok" role="status">지피티가 나눈 것으로 바꾸었습니다. 이름과 번호는 가리고 보냈습니다.</p>' : ''}${on.length ? `<ul class="tk-l">${on.map(([r, i]) => line(r, i)).join('')}</ul>` : '<p class="hint">나눌 말을 찾지 못했습니다. 말한 사람을 고쳐 보거나 아래에서 넣을 말을 고르세요.</p>'}</section>
      ${off.length ? `<details class="au-i"${on.length ? '' : ' open'}><summary>넣지 않은 말 ${off.length}개${off.some(([r]) => r.fog) ? ` <small>뜻을 알기 어려운 말 ${off.filter(([r]) => r.fog).length}개</small>` : ''}</summary><p class="hint">넣을 곳을 고르면 들어갑니다.</p><ul class="tk-l">${off.map(([r, i]) => line(r, i)).join('')}</ul></details>` : ''}
      <details class="au-i"><summary>대화 전체 보기</summary><div class="tk-a">${x.list.map((t) => `<p><b>${esc([t.who, x.roles[t.who]].filter(Boolean).join(' · '))}</b> ${esc(t.text)}</p>`).join('')}</div></details>
      ${x.pasted ? '' : LTC.cloud && LTC.cloud.files && LTC.cloud.files.on ? `<label class="check"><input type="checkbox" data-keep${x.keep ? ' checked' : ''}> 녹음 글 파일도 일지에 붙이기</label>` : ''}`, `${S.one && !S.one.steps ? '' : '<button type="button" class="btn" data-back>이전</button>'}<button type="button" class="btn main" data-put${own.stop ? ' disabled' : ''}>${x.doc === 'duty' && !(S.one && !S.one.steps) ? '다음: 자료 고르기' : '일지에 넣기'}</button>`);
  }
  function draw(top) { const b = dlg.querySelector('.au-b'), y = top || !b ? 0 : b.scrollTop, open = Array.from(dlg.querySelectorAll('details')).map((d) => d.open); dlg.innerHTML = S.at < 0 ? files() : talk(S.files[S.at]); if (!top) dlg.querySelectorAll('details').forEach((d, i) => { if (open[i]) d.open = true; }); dlg.querySelector('.au-b').scrollTop = y; dlg.querySelectorAll('.tk-t textarea').forEach(fit); }
  const fit = (t) => { t.style.height = 'auto'; t.style.height = `${t.scrollHeight + 2}px`; };

  /* 상담일지 글: 상담 내용과 조치 */
  const consultText = (rows) => { const A = LTC.autoDuty; return { text: rows.filter((r) => r.item !== 'told').map((r) => (r.by === '본 것' ? A.seen(r.text) : A.heard(r.by, r.text))).join('\n'), action: rows.filter((r) => r.item === 'told').map((r) => A.seen(r.text)).join('\n') }; };
  function result(x) { const rows = x.rows.filter((r) => r.item && r.text.trim()), c = client(x) || {}, by = new Set(rows.map((r) => r.by)); return Object.assign({ seed: LTC.autoAI.group(rows.map((r) => ({ item: r.item, by: r.by, text: r.text.trim(), at: r.at }))), fog: x.rows.filter((r) => !r.item && r.fog).map((r) => r.text), list: x.list, roles: x.roles, name: x.name, ai: x.ai, file: x.keep && !x.pasted ? x.file : null, time: x.time, to: [by.has('수급자') || !by.has('보호자') ? `${c.name || ''} (본인)` : '', by.has('보호자') ? `${c.guardian || '보호자'}${c.guardianRel ? ` (${c.guardianRel})` : ''}` : ''].filter(Boolean).join(', '), n: rows.length }, consultText(rows)); }
  /* 3. 작성 창으로. 저장하고 닫히면 파일 목록으로 돌아와 다음 파일을 잇는다 */
  function put(x) {
    const own = belong(x); if (own.stop) { toast(own.say); return; } if (own.ask && !x.mine) { toast('이 수급자와의 상담이 맞는지 체크해 주세요.'); const e = dlg.querySelector('[data-mine]'); if (e) e.focus(); return; } const got = result(x); if (!got.n && !(S.one && S.one.steps)) { toast('일지에 넣을 말을 골라 주세요.'); return; }
    if (S.one) { const cb = S.one.done; dlg.close(); cb(got); return; }
    if (!x.staffId) { toast('작성자를 골라 주세요.'); const e = dlg.querySelector('[data-k=staffId]'); e.classList.add('need'); e.focus(); return; }
    const keep = S, main = document.getElementById('dlg'), id = (x.doc === 'duty' ? x.dutyId : x.consultId) || '', mark = () => JSON.stringify((store.data.notes || []).filter((r) => r.clientId === x.clientId && r.date === x.date && r.type === x.doc)), was = mark(), kinds = x.doc === 'duty' ? x.kind : x.kind === KINDS[1] ? '상담(목욕)' : '방문상담(요양)';
    dlg.close(); LTC.notesUI.open('client', x.clientId, x.doc, id, { date: x.date, staffId: x.staffId, kind: kinds, to: x.doc === 'duty' ? got.time : got.to, talk: got });
    if (!main.open) return; const back = () => setTimeout(() => { if (main.open) return; main.removeEventListener('close', back); x.done = mark() !== was; if (keep.files.length < 2 && x.done) return; keep.at = -1; keep.files.forEach((y) => { if (!y.done && y !== x) { const c = y.clientId, sure = y.sure, why = y.why; find(y); if (c && !y.clientId) { y.clientId = c; y.sure = sure; y.why = why; who(y); } } }); who(x); show(keep); }, 60); main.addEventListener('close', back);
  }
  function show(state) {
    S = state; dlg = document.createElement('dialog'); dlg.id = 'au-win'; dlg.className = 'tk'; dlg.setAttribute('aria-labelledby', 'au-t'); document.body.appendChild(dlg); const d = dlg; d.addEventListener('close', () => d.remove());
    d.addEventListener('submit', (e) => e.preventDefault());
    d.addEventListener('input', (e) => { e.stopPropagation(); if (e.target.dataset.t !== undefined) { S.files[S.at].rows[e.target.closest('[data-r]').dataset.r].text = e.target.value; fit(e.target); } });
    d.addEventListener('change', (e) => { const t = e.target, k = t.dataset.k; e.stopPropagation(); if (t.dataset.more !== undefined) { const l = Array.from(t.files); add(l); return; }
      const x = S.files[S.at < 0 ? (t.closest('[data-i]') || { dataset: {} }).dataset.i : S.at]; if (!x) return;
      if (t.dataset.mine !== undefined) { x.mine = t.checked; return; } if (k === 'date' || k === 'time') { x[k] = t.value; x.when = '직접'; find(x); draw(); return; } if (k === 'clientId') { x.clientId = t.value; x.sure = true; x.mine = false; x.why = t.value ? '직접 고름' : '고르지 않음'; x.staffId = ''; who(x); draw(); return; } if (k) { x[k] = t.value; draw(); return; }
      if (t.dataset.role !== undefined) { x.roles[t.dataset.role] = t.value; split(x); draw(); return; } if (t.dataset.keep !== undefined) { x.keep = t.checked; return; }
      const li = t.closest('[data-r]'), r = li && x.rows[li.dataset.r]; if (!r) return; if (t.dataset.by !== undefined) r.by = t.value; if (t.dataset.to !== undefined) { r.item = t.value; r.kept = true; li.classList.toggle('no', !t.value); } });
    d.addEventListener('click', async (e) => { const b = e.target.closest('button'); if (!b) return; const x = S.files[S.at];
      if (b.dataset.x !== undefined) { d.close(); return; } if (b.dataset.add !== undefined) { d.querySelector('[data-more]').click(); return; } if (b.dataset.back !== undefined) { if (S.one) { d.close(); return; } S.at = -1; draw(true); return; } if (b.dataset.put !== undefined) { put(x); return; }
      if (b.dataset.next !== undefined) { const y = S.files[b.dataset.next]; if (!y.date) { toast('방문한 날을 골라 주세요.'); return; } if (!y.clientId) { toast('수급자를 골라 주세요.'); d.querySelector(`[data-i="${b.dataset.next}"] [data-k=clientId]`).focus(); return; } S.at = +b.dataset.next; if (!y.rows) split(y); draw(true); return; }
      if (b.dataset.ai2 !== undefined) { x.busy = true; draw(); try { const got = await LTC.autoAI.talk(x.rows, client(x)); if (got) { x.rows = got; x.ai = true; } } catch (err) { toast(err.message || '지피티에 닿지 못했습니다. 인터넷을 확인해 주세요.'); } x.busy = false; if (d.isConnected && S.files[S.at] === x) draw(); } });
    d.showModal(); draw(true);
  }
  async function add(list) { const l = list.filter((f) => new RegExp(`(${ACCEPT.replace(/\./g, '\\.').replace(/,/g, '|')})$`, 'i').test(f.name)); if (!l.length) { toast('글 파일(txt, docx 등)을 올려 주세요. 소리 파일은 녹음 앱에서 글로 바꿔 주세요.'); return; } for (const f of l) S.files.push(await load(f)); S.files.sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`)); draw(); }
  async function open(list) {
    const l = Array.from(list).filter((f) => ACCEPT.split(',').some((a) => f.name.toLowerCase().endsWith(a))); if (!l.length) { toast('글 파일(txt, docx 등)을 올려 주세요. 소리 파일은 녹음 앱에서 글로 바꿔 주세요.'); return; }
    toast('상담녹음 글을 읽는 중입니다.'); const got = []; for (const f of l) got.push(await load(f)); got.sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`)); show({ files: got, at: -1, one: null });
  }
  const pick = (many, go) => { const i = document.createElement('input'); i.type = 'file'; i.accept = ACCEPT; i.multiple = many; i.dataset.zip = 'own'; i.addEventListener('change', () => { if (i.files.length) go(Array.from(i.files)); }); i.click(); };
  /* 작성 창에서 바로: 그 수급자의 일지에 파일 하나를 넣는다. o {clientId, date, done(넣을 것), file 이미 고른 파일, text 붙여넣은 글, steps 위에 보일 차례} */
  const readOne = async (o, file) => { const x = await load(file); if (!x.list.length) { toast(x.bad ? '글자가 깨져 읽지 못했습니다. 녹음 앱에서 다시 내보내거나 대화를 복사해 붙여넣어 주세요.' : '읽을 수 있는 대화가 없습니다. 녹음 앱에서 글(txt)로 내보낸 파일을 올려 주세요.'); return; } x.clientId = o.clientId; x.pasted = !!o.text; if (x.pasted) { x.date = o.date; x.time = ''; } split(x); show({ files: [x], at: 0, one: o }); };
  const one = (o) => (o.text ? readOne(o, new File([o.text], '붙여넣은 대화.txt', { type: 'text/plain' })) : o.file ? readOne(o, o.file) : pick(false, (l) => readOne(o, l[0])));
  const looks = async (list) => { for (const f of list) { if (!T.looks(f.name, await textOf(f).catch(() => ''))) return false; } return true; };
  LTC.talkUI = { open, pick: () => pick(true, open), one, looks, btn: '<button type="button" class="btn up" data-talk>상담녹음 글 올리기</button>' };
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('[data-talk]')) LTC.talkUI.pick(); });
})();
