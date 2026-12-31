/* 상담녹음 글 올리기: 파일 → 누구의 어느 방문인지 → 바로 다 된 일지(작성 창). 말을 줄마다 고르게 하지 않는다.
   누가 한 말인지와 일지에 쓸 사실은 talk-read.js가 정한다. 저장은 작성 창의 [저장]을 눌러야 된다 */
(function () {
  const LTC = window.LTC, { store } = LTC, { esc, toast, select } = LTC.ui, T = LTC.talkFile, dot = (d) => String(d || '').replace(/-/g, '.');
  const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }, ACCEPT = '.txt,.srt,.vtt,.docx,.hwpx,.hwp,.pdf', KINDS = ['방문요양', '방문목욕'];
  let dlg = null, S = null;

  async function textOf(file) {
    if (/\.(txt|srt|vtt)$/i.test(file.name)) { const b = await file.arrayBuffer(), u = new Uint8Array(b, 0, Math.min(b.byteLength, 400)), bom = u.slice(0, 2).join(), zero = [0, 0]; u.forEach((n, i) => { if (!n) zero[i % 2] += 1; });
      if (bom === '255,254' || (zero[1] > 4 && zero[1] > zero[0] * 2)) return new TextDecoder('utf-16le').decode(b); if (bom === '254,255' || (zero[0] > 4 && zero[0] > zero[1] * 2)) return new TextDecoder('utf-16be').decode(b);
      try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { return new TextDecoder('euc-kr').decode(b); } }
    const r = await LTC.fileRead.read({ name: file.name, blob: async () => file }, () => true); return (r.pages || []).join('\n');
  }
  async function load(file) {
    const x = { file, name: file.name, keep: true, doc: 'duty', kind: KINDS[0], done: false }; try { x.text = await textOf(file); } catch (e) { x.text = ''; }
    x.bad = T.broken(x.text); if (x.bad) x.text = ''; x.list = T.turns(x.text); x.min = T.lengthOf(x.list); { const got = LTC.talkRead.read(x.list, store.data); x.call = T.callOnly(x.list, got.pieces); x.list = got.list; x.roles = got.roles; x.rows = got.pieces.concat(got.left.map((p) => Object.assign({ item: '' }, p))); }
    const base = file.name.replace(/\.[^.]+$/, ''), a = T.whenIn(base, today()), b = T.whenIn(x.text.slice(0, 300).split('\n').slice(0, 4).join(' '), today()); x.when = a.date ? '파일 이름' : b.date ? '글 첫머리' : '';
    if (a.date) { x.date = a.date; x.time = a.time || (b.date === a.date ? b.time : ''); } else if (b.date) { x.date = b.date; x.time = b.time; } else { const m = file.lastModified ? new Date(file.lastModified - new Date().getTimezoneOffset() * 60000).toISOString() : ''; x.date = m.slice(0, 10); x.time = ''; x.when = m ? '파일이 만들어진 날' : ''; }
    if (x.date > today()) { x.date = ''; x.time = ''; } find(x); return x;
  }
  function find(x) {
    const m = T.match(store.data, { date: x.date, time: x.time, min: x.min || Math.round(x.text.replace(/\s/g, '').length / 300) }, x.name, x.text); x.visits = m.list; x.why = m.why; x.sure = m.sure; x.clientId = m.pick ? m.pick.clientId : ''; if (x.when === '파일이 만들어진 날' && x.sure && !/이름/.test(x.why)) x.sure = false; who(x);
  }
  /* 수급자가 정해지면 작성자와 급여 종류를 채운다 */
  function who(x) {
    const v = x.visits.find((y) => y.clientId === x.clientId), G = LTC.gather; x.staffId = (v && v.staffId) || x.staffId || ''; x.dutyId = v && v.duty; x.consultId = v && v.consult;
    if (x.clientId && x.date && G) { const n = (kind) => { try { return G.visits(store.data, { clientId: x.clientId, kind, from: G.plus(x.date, -30), date: x.date }).n; } catch (e) { return 0; } }; x.kind = !n(KINDS[0]) && n(KINDS[1]) ? KINDS[1] : KINDS[0]; }
  }
  const client = (x) => store.data.clients.find((c) => c.id === x.clientId);
  /* 이 녹음이 고른 수급자의 것인지. 다른 수급자의 녹음이면 넣지 않고, 알 수 없으면 확인을 받는다 */
  function belong(x) {
    const o = T.owner(store.data, x.clientId, x.name, x.text), me = (client(x) || {}).name || '';
    if (o.state === 'other' && o.where === '파일 이름') return { stop: true, say: `파일 이름에 다른 수급자(${o.name})의 이름이 있습니다. ${me} 님의 일지에는 넣지 않았습니다. 파일을 다시 확인해 주세요.` };
    if (o.state === 'other') return { say: `대화에 다른 수급자(${o.name})의 이름이 나옵니다. ${me} 님과의 상담이 맞는지 확인해 주세요.` }; return {};
  }

  const frame = (title, on, body, foot) => `<form method="dialog" novalidate><h2 id="au-t">${title}</h2><ol class="au-n">${['방문 확인', '업무수행일지'].map((s, i) => `<li${on === i ? ' aria-current="step"' : ''}>${i + 1}. ${s}</li>`).join('')}</ol><div class="au-b">${body}</div><div class="foot">${foot}<button type="button" class="btn" data-x>닫기</button></div><input type="file" data-more accept="${ACCEPT}" data-zip="own" multiple hidden></form>`;
  /* 이 수급자의 일지를 이미 썼는지 */
  const wrote = (x) => (x.done || !x.clientId || !x.date ? [] : LTC.autoDuty.wrote(store.data, { clientId: x.clientId, date: x.date, kind: x.kind, type: x.doc }));
  const hadBox = (x, i, l) => { const on = l[0].date === x.date, n = x.doc === 'duty' ? '업무수행일지' : '상담일지'; return `<div class="au-had" role="status"><b>${on ? '이미' : '이 달에 이미'} 쓴 ${n}가 있습니다</b><ul>${l.slice(0, 3).map((r) => `<li>${esc([dot(r.date), r.kind, (store.data.staff.find((s) => s.id === r.staffId) || {}).name].filter(Boolean).join(' '))} <button type="button" class="link" data-had="${esc(r.id)}" data-at="${i}">쓴 일지 보기</button></li>`).join('')}<li>${on ? '[다시 쓰기]를 누르면 이미 적은 글과 나란히 보고 바꿀 칸만 고릅니다.' : `${dot(x.date)} 일지를 따로 쓰려면 [새로 쓰기]를 누르세요.`}</li></ul></div>`; };
  /* 1. 파일마다 누구의 어느 방문인지 */
  function files() {
    const all = store.data.clients.slice().sort((a, b) => a.name.localeCompare(b.name, 'ko')), name = (id) => (store.data.clients.find((c) => c.id === id) || {}).name || '';
    return frame(`상담녹음 글 올리기 <small>${S.files.length}개</small>`, 0, `<p class="au-say">파일 이름의 날짜와 시각으로 방문을 찾았습니다. 수급자가 맞는지 보고 [일지 쓰기]를 누르세요.</p>${S.files.map((x, i) => { const v = new Set(x.visits.map((y) => y.clientId)), had = x.list.length ? wrote(x) : [];
      return `<section class="tk-f${x.done ? ' done' : ''}" data-i="${i}"><h3><span>${esc(x.name)}</span><small>${[x.list.length ? `말 ${x.list.length}번` : '', x.min ? `약 ${x.min}분` : ''].filter(Boolean).join(' · ')}</small></h3>${x.list.length ? `<div class="tk-g"><label>방문한 날<input type="date" data-k="date" value="${esc(x.date)}" max="${today()}"></label><label>시각<input type="time" data-k="time" value="${esc(x.time)}"></label>
        <label class="tk-c">수급자<select data-k="clientId"${x.clientId ? '' : ' class="need"'}><option value="">고르기</option>${x.visits.length ? `<optgroup label="그날의 방문">${x.visits.map((y) => `<option value="${esc(y.clientId)}"${y.clientId === x.clientId ? ' selected' : ''}>${esc([y.start, name(y.clientId), y.src].filter(Boolean).join(' · '))}</option>`).join('')}</optgroup>` : ''}<optgroup label="모든 수급자">${all.filter((c) => !v.has(c.id)).map((c) => `<option value="${esc(c.id)}"${c.id === x.clientId ? ' selected' : ''}>${esc([c.name, (c.birth || '').slice(0, 4), c.end ? '종결' : ''].filter(Boolean).join(' · '))}</option>`).join('')}</optgroup></select></label><label>쓸 서류${select([['duty', '업무수행일지 (상담일지도 함께)'], ['consult', '상담일지만']], x.doc, { 'data-k': 'doc' })}</label>
        <span class="pill ${x.done || (x.clientId && x.sure) ? 'ok' : 'warn tk-q'}">${esc(x.done ? '일지를 썼습니다' : x.why)}</span><button type="button" class="btn${x.done || had.length ? '' : ' main'}" data-next="${i}">${x.done || (had.length && had[0].date === x.date) ? '다시 쓰기' : had.length ? '새로 쓰기' : '일지 쓰기'}</button></div>${had.length ? hadBox(x, i, had) : ''}` : `<p class="hint">${x.bad ? '글자가 깨져 읽지 못했습니다. 녹음 앱에서 다시 내보내거나 대화를 복사해 붙여넣어 주세요.' : '읽을 수 있는 대화가 없습니다. 녹음 앱에서 글(txt)로 내보낸 파일을 올려 주세요.'}</p>`}</section>`; }).join('')}`, '<button type="button" class="btn" data-add>파일 더 올리기</button>');
  }
  function draw(top) { const b = dlg.querySelector('.au-b'), y = top || !b ? 0 : b.scrollTop, open = Array.from(dlg.querySelectorAll('details')).map((d) => d.open); dlg.innerHTML = files(); if (!top) dlg.querySelectorAll('details').forEach((d, i) => { if (open[i]) d.open = true; }); dlg.querySelector('.au-b').scrollTop = y; }

  /* 상담일지 글: 상담 내용과 조치 */
  const consultText = (rows) => { const A = LTC.autoDuty; return { text: rows.filter((r) => r.item !== 'told').map((r) => (r.by === '본 것' ? A.seen(r.text) : A.heard(r.by, r.text))).join('\n'), action: rows.filter((r) => r.item === 'told').map((r) => A.seen(r.text)).join('\n') }; };
  function result(x, warn) { const rows = x.rows.filter((r) => r.item && r.text.trim()), c = client(x) || {}, by = new Set(rows.map((r) => r.by)); return Object.assign({ seed: LTC.autoAI.group(rows.map((r) => ({ item: r.item, by: r.by, text: r.text.trim(), at: r.at, raw: r.raw, log: r.log, bad: r.bad }))), rows: x.rows, warn, list: x.list, roles: x.roles, name: x.name, file: x.keep && !x.pasted ? x.file : null, time: x.time, to: [by.has('수급자') || !by.has('보호자') ? `${c.name || ''} (본인)` : '', by.has('보호자') ? `${c.guardian || '보호자'}${c.guardianRel ? ` (${c.guardianRel})` : ''}` : ''].filter(Boolean).join(', '), n: rows.length }, consultText(rows)); }
  /* 작성 창으로. 저장하고 닫히면 파일 목록으로 돌아와 다음 파일을 잇는다 */
  function put(x) {
    const own = belong(x); if (own.stop) { toast(own.say); return; }
    const day = S.one && S.one.date && x.date && !x.pasted && x.when !== '파일이 만들어진 날' && S.one.date !== x.date, got = result(x, [own.say, day && `녹음한 날(${dot(x.date)})이 작성 창의 방문한 날(${dot(S.one.date)})과 다릅니다. 날짜는 바꾸지 않았습니다.`, x.call && '방문하기 전에 나눈 통화로 보입니다. 방문해서 나눈 상담이 맞는지 확인해 주세요.', !x.rows.some((r) => r.item) && '녹음 글에서 일지에 쓸 내용을 찾지 못했습니다. 우리 시스템 자료로만 썼습니다.'].filter(Boolean));
    if (!got.n && ((S.one && !S.one.steps) || x.doc === 'consult')) { toast('녹음 글에서 상담일지에 쓸 내용을 찾지 못했습니다.'); return; } if (S.one) { const cb = S.one.done; if (!S.one.steps) got.warn.forEach((w) => toast(w)); cb(got); return; }
    const keep = S, main = document.getElementById('dlg'), id = (x.doc === 'duty' ? x.dutyId : x.consultId) || (wrote(x).find((r) => r.date === x.date) || {}).id || '', mark = () => JSON.stringify((store.data.notes || []).filter((r) => r.clientId === x.clientId && r.date === x.date && r.type === x.doc)), was = mark(), kinds = x.doc === 'duty' ? x.kind : x.kind === KINDS[1] ? '상담(목욕)' : '방문상담(요양)';
    dlg.close(); LTC.notesUI.open('client', x.clientId, x.doc, id, { date: x.date, staffId: x.staffId, kind: kinds, to: x.doc === 'duty' ? got.time : got.to, talk: got });
    if (!main.open) return; const back = () => setTimeout(() => { if (main.open) return; main.removeEventListener('close', back); x.done = mark() !== was; if (keep.files.length < 2 && x.done) return; keep.files.forEach((y) => { if (!y.done && y !== x) { const c = y.clientId, sure = y.sure, why = y.why; find(y); if (c && !y.clientId) { y.clientId = c; y.sure = sure; y.why = why; who(y); } } }); who(x); show(keep); }, 60); main.addEventListener('close', back);
  }
  function show(state) {
    S = state; dlg = document.createElement('dialog'); dlg.id = 'au-win'; dlg.className = 'tk'; dlg.setAttribute('aria-labelledby', 'au-t'); document.body.appendChild(dlg); const d = dlg; d.addEventListener('close', () => d.remove());
    d.addEventListener('submit', (e) => e.preventDefault());
    d.addEventListener('input', (e) => e.stopPropagation());
    d.addEventListener('change', (e) => { const t = e.target, k = t.dataset.k; e.stopPropagation(); if (t.dataset.more !== undefined) { const l = Array.from(t.files); add(l); return; }
      const x = S.files[(t.closest('[data-i]') || { dataset: {} }).dataset.i]; if (!x) return;
      if (k === 'date' || k === 'time') { x[k] = t.value; x.when = '직접'; find(x); draw(); return; } if (k === 'clientId') { x.clientId = t.value; x.sure = true; x.why = t.value ? '직접 고름' : '고르지 않음'; x.staffId = ''; who(x); draw(); return; } if (k) { x[k] = t.value; draw(); } });
    d.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.x !== undefined) { d.close(); return; } if (b.dataset.add !== undefined) { d.querySelector('[data-more]').click(); return; }
      if (b.dataset.had) { const keep = S, x = S.files[b.dataset.at], main = document.getElementById('dlg'); d.close(); LTC.notesUI.open('client', x.clientId, x.doc, b.dataset.had, {}); if (main.open) main.addEventListener('close', function back() { setTimeout(() => { if (main.open) return; main.removeEventListener('close', back); show(keep); }, 60); }); return; }
      if (b.dataset.next !== undefined) { const y = S.files[b.dataset.next]; if (!y.date) { toast('방문한 날을 골라 주세요.'); return; } if (!y.clientId) { toast('수급자를 골라 주세요.'); d.querySelector(`[data-i="${b.dataset.next}"] [data-k=clientId]`).focus(); return; } put(y); } });
    d.showModal(); draw(true);
  }
  async function add(list) { const l = list.filter((f) => new RegExp(`(${ACCEPT.replace(/\./g, '\\.').replace(/,/g, '|')})$`, 'i').test(f.name)); if (!l.length) { toast('글 파일(txt, docx 등)을 올려 주세요. 소리 파일은 녹음 앱에서 글로 바꿔 주세요.'); return; } for (const f of l) S.files.push(await load(f)); S.files.sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`)); draw(); }
  async function open(list) {
    const l = Array.from(list).filter((f) => ACCEPT.split(',').some((a) => f.name.toLowerCase().endsWith(a))); if (!l.length) { toast('글 파일(txt, docx 등)을 올려 주세요. 소리 파일은 녹음 앱에서 글로 바꿔 주세요.'); return; }
    toast('상담녹음 글을 읽는 중입니다.'); const got = []; for (const f of l) got.push(await load(f)); got.sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`)); show({ files: got, one: null });
  }
  const pick = (many, go) => { const i = document.createElement('input'); i.type = 'file'; i.accept = ACCEPT; i.multiple = many; i.dataset.zip = 'own'; i.addEventListener('change', () => { if (i.files.length) go(Array.from(i.files)); }); i.click(); };
  /* 작성 창에서 바로: 그 수급자의 일지에 파일 하나를 넣는다. o {clientId, date, done(넣을 것), file 이미 고른 파일, text 붙여넣은 글, steps 위에 보일 차례} */
  const readOne = async (o, file) => { const x = await load(file); if (!x.list.length) { toast(x.bad ? '글자가 깨져 읽지 못했습니다. 녹음 앱에서 다시 내보내거나 대화를 복사해 붙여넣어 주세요.' : '읽을 수 있는 대화가 없습니다. 녹음 앱에서 글(txt)로 내보낸 파일을 올려 주세요.'); return; } x.clientId = o.clientId; x.pasted = !!o.text; if (x.pasted) { x.date = o.date; x.time = ''; } S = { files: [x], one: o }; put(x); };
  const one = (o) => (o.text ? readOne(o, new File([o.text], '붙여넣은 대화.txt', { type: 'text/plain' })) : o.file ? readOne(o, o.file) : pick(false, (l) => readOne(o, l[0])));
  const looks = async (list) => { for (const f of list) { if (!T.looks(f.name, await textOf(f).catch(() => ''))) return false; } return true; };
  LTC.talkUI = { open, pick: () => pick(true, open), one, looks, btn: '<button type="button" class="btn up" data-talk>상담녹음 글 올리기</button>' };
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('[data-talk]')) LTC.talkUI.pick(); });
})();
