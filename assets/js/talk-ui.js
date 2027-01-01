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
    return frame(`상담녹음 글 올리기 <small>${S.files.length}개</small>`, 0, `<p class="au-say">파일 이름의 날짜와 시각으로 방문을 찾았습니다. 수급자가 맞는지 보고 ${ready().length > 1 ? '아래 [한꺼번에 쓰기]나 파일마다 있는 [일지 쓰기]' : '[일지 쓰기]'}를 누르세요.</p>${S.files.map((x, i) => { const v = new Set(x.visits.map((y) => y.clientId)), had = x.list.length ? wrote(x) : [];
      return `<section class="tk-f${x.done ? ' done' : ''}" data-i="${i}"><h3><span>${esc(x.name)}</span><small>${[x.list.length ? `말 ${x.list.length}번` : '', x.min ? `약 ${x.min}분` : ''].filter(Boolean).join(' · ')}</small></h3>${x.list.length ? `<div class="tk-g"><label>방문한 날<input type="date" data-k="date" value="${esc(x.date)}" max="${today()}"></label><label>시각<input type="time" data-k="time" value="${esc(x.time)}"></label>
        <label class="tk-c">수급자<select data-k="clientId"${x.clientId ? '' : ' class="need"'}><option value="">고르기</option>${x.visits.length ? `<optgroup label="그날의 방문">${x.visits.map((y) => `<option value="${esc(y.clientId)}"${y.clientId === x.clientId ? ' selected' : ''}>${esc([y.start, name(y.clientId), y.src].filter(Boolean).join(' · '))}</option>`).join('')}</optgroup>` : ''}<optgroup label="모든 수급자">${all.filter((c) => !v.has(c.id)).map((c) => `<option value="${esc(c.id)}"${c.id === x.clientId ? ' selected' : ''}>${esc([c.name, (c.birth || '').slice(0, 4), c.end ? '종결' : ''].filter(Boolean).join(' · '))}</option>`).join('')}</optgroup></select></label><label>쓸 서류${select([['duty', '업무수행일지 (상담일지도 함께)'], ['consult', '상담일지만']], x.doc, { 'data-k': 'doc' })}</label>
        <span class="pill ${x.done || (x.clientId && x.sure) ? 'ok' : 'warn tk-q'}">${esc(x.done ? '일지를 썼습니다' : x.why)}</span><button type="button" class="btn${x.done || had.length || ready().length > 1 ? '' : ' main'}" data-next="${i}">${x.done || (had.length && had[0].date === x.date) ? '다시 쓰기' : had.length ? '새로 쓰기' : '일지 쓰기'}</button></div>${had.length ? hadBox(x, i, had) : ''}` : `<p class="hint">${x.bad ? '글자가 깨져 읽지 못했습니다. 녹음 앱에서 다시 내보내거나 대화를 복사해 붙여넣어 주세요.' : '읽을 수 있는 대화가 없습니다. 녹음 앱에서 글(txt)로 내보낸 파일을 올려 주세요.'}</p>`}</section>`; }).join('')}`, `<button type="button" class="btn" data-add>파일 더 올리기</button>${S.files.length > 1 && ready().length > 1 ? `<button type="button" class="btn main" data-batch>${ready().length}개 한꺼번에 쓰기</button>` : ''}`);
  }
  /* ---------- 여러 녹음을 한꺼번에: 파일마다 일지를 써서 한 목록으로 보이고, 체크한 것만 [저장]을 눌러 넣는다 ---------- */
  const blank = (x) => (x.done ? '이미 일지를 쓴 파일입니다' : !x.list.length ? '읽을 수 있는 대화가 없습니다' : x.doc !== 'duty' ? '상담일지만 쓰는 파일은 따로 써 주세요' : !x.date ? '방문한 날을 골라 주세요' : !x.clientId ? '수급자를 골라 주세요' : '');
  const ready = () => S.files.filter((x) => !blank(x));
  async function batch() {
    const st = S, skip = [], ok = [], best = new Map(), cut = (x, t) => skip.push({ x, t }); st.busy = '이미 쓴 일지가 있는지 보는 중입니다.'; draw(true);
    st.files.forEach((x) => { const no = blank(x); if (no) { if (!x.done) cut(x, no); return; } const had = wrote(x), own = belong(x), c = client(x) || {}, out = LTC.notes.blockOf(c, 'duty', x.date);
      if (had.length) { cut(x, `${c.name} 님은 ${dot(had[0].date)}에 이미 쓴 일지가 있습니다`); return; } if (own.stop) { cut(x, own.say); return; } if (out) { cut(x, out); return; }
      const got = result(x, [own.say, !x.sure && `수급자가 맞는지 확인해 주세요. ${x.why}`, x.call && '방문하기 전에 나눈 통화로 보입니다. 방문해서 나눈 상담이 맞는지 확인해 주세요.'].filter(Boolean)); if (!got.n) { cut(x, '일지에 쓸 내용을 찾지 못했습니다'); return; }
      const k = [x.clientId, x.date.slice(0, 7), x.kind].join('|'), was = best.get(k), d = { x, got, warn: got.warn, on: !got.warn.length }; if (was && was.got.n >= got.n) { cut(x, `같은 달에 같은 분의 녹음이 또 있어 내용이 많은 ${was.x.name}만 썼습니다`); return; } if (was) cut(was.x, `같은 달에 같은 분의 녹음이 또 있어 내용이 많은 ${x.name}만 썼습니다`); best.set(k, d); });
    st.wk = await LTC.autoUI.weeklyOf(); const list = Array.from(best.values());
    for (let i = 0; i < list.length; i += 1) {
      if (!dlg.isConnected || S !== st) return; st.busy = `일지를 쓰는 중입니다. ${i + 1} / ${list.length}`; draw(true); await new Promise((r) => setTimeout(r, 0)); const d = list[i], x = d.x;
      try { Object.assign(d, await LTC.autoUI.draft({ client: client(x), date: x.date, kind: x.kind, talk: d.got, wk: st.wk })); ok.push(d); } catch (e) { cut(x, '일지를 만들지 못했습니다. [일지 쓰기]로 따로 써 주세요'); }
    }
    if (!dlg.isConnected || S !== st) return; st.busy = ''; st.drafts = ok; st.skip = skip; if (!ok.length) toast('새로 쓸 일지가 없습니다.'); draw(true);
  }
  function drafts() {
    const l = S.drafts, on = l.filter((d) => d.on).length, bare = l.filter((d) => !d.x.staffId).length, staff = (id) => [['', '작성자 고르기']].concat(store.data.staff.filter((s) => !s.leave || s.id === id).sort((a, b) => a.name.localeCompare(b.name, 'ko')).map((s) => [s.id, s.name])), part = (d, id) => (d.fields.find((f) => f.id === id) || {}).text || '';
    return frame(`업무수행일지 ${l.length}개 <small>상담일지도 함께 만듭니다</small>`, 1, `${l.length ? `<ul class="tk-h"><li>이름을 누르면 일지 전체를 읽고 고칠 수 있습니다</li><li>체크한 것만 저장합니다</li></ul><div class="tk-t"><label class="tk-a"><input type="checkbox" data-dall${on === l.length ? ' checked' : ''}> 전체 선택 <b>${on}</b> / ${l.length}</label>${bare ? `<label class="tk-w1">작성자가 비어 있는 일지 ${bare}개 ${select(staff('').map(([v, t]) => [v, v ? t : '한 번에 넣기']), '', { 'data-dfill': '' })}</label>` : ''}</div>${l.map((d, i) => `<section class="tk-d${d.on ? '' : ' off'}" data-d="${i}"><input type="checkbox" data-don${d.on ? ' checked' : ''} aria-label="${esc((client(d.x) || {}).name || '')} 일지 저장"><div><h3><button type="button" class="link" data-read="${i}">${esc((client(d.x) || {}).name || '')}</button><span>${dot(d.x.date)} ${esc(d.x.time || '')}</span><span>${esc(d.x.kind)}</span>${select(staff(d.x.staffId), d.x.staffId || '', { 'data-dstaff': i, 'aria-label': '작성자' })}${d.state ? '<span class="pill ok">읽음</span>' : ''}<button type="button" class="btn small" data-read="${i}">읽고 고치기</button></h3>${d.warn.map((w) => `<p class="au-warn">${esc(w)}</p>`).join('')}<dl><dt>종합의견</dt><dd>${esc(part(d, 'sum')) || '–'}</dd><dt>상담 내용</dt><dd>${esc(part(d, 'talk')) || '–'}</dd></dl>${d.ask.length ? `<details><summary>확인할 것 ${d.ask.length}가지</summary><ul>${d.ask.map((q) => `<li>${esc(q)}</li>`).join('')}</ul></details>` : ''}</div></section>`).join('')}` : ''}${S.skip.length ? `<section class="au-had tk-s"><b>쓰지 않은 파일 ${S.skip.length}개</b><ul>${S.skip.map((k) => `<li>${esc(k.x.name)}<br><span>${esc(k.t)}</span></li>`).join('')}</ul></section>` : ''}`,
      `<button type="button" class="btn" data-files>파일 목록으로</button>${l.length ? `<button type="button" class="btn main" data-saveall${on && !S.saving ? '' : ' disabled'}>${S.saving || `저장 (${on}개)`}</button>` : ''}`);
  }
  /* 한 일지를 전체로 읽고 고친다. 이전·다음으로 옮겨 가도 고친 것은 남는다 */
  function read(i) {
    const st = S, d = st.drafts[i]; if (!d) return; const x = d.x;
    LTC.autoUI.duty({ client: client(x), date: x.date, kind: x.kind, not: '', link: '', staffId: x.staffId, form: {}, way: 'file', talk: d.got, state: d.state, wk: st.wk, step: { at: i + 1, n: st.drafts.length } }, (r) => { if (!dlg.isConnected || S !== st) return; Object.assign(d, { values: r.values, fields: r.fields, auto: r.auto, ask: r.ask, state: r.state, seen: true }); draw(); if (r.dir) read(i + r.dir); });
  }
  async function saveAll() {
    const st = S, go = st.drafts.filter((d) => d.on), no = go.find((d) => !d.x.staffId); if (!go.length || st.saving) return; if (no && !(await LTC.ui.ask(`작성자를 고르지 않은 일지가 ${go.filter((d) => !d.x.staffId).length}개 있습니다. 그대로 저장할까요?`))) return;
    st.saving = '저장하는 중'; draw(); const saved = [], left = [];
    go.forEach((d) => { const x = d.x; if (wrote(x).length) { left.push(d); return; } const rec = LTC.notesUI.putDuty({ clientId: x.clientId, date: x.date, staffId: x.staffId, kind: x.kind, to: d.got.time, values: d.values, auto: d.auto }); if (rec) { saved.push({ rec, d }); x.done = true; } else left.push(d); });
    if (saved.length) store.save(); let up = 0, files = 0; const F = LTC.cloud && LTC.cloud.files;
    for (const { rec, d } of saved) { if (!d.got.file) continue; files += 1; if (F && F.on) { st.saving = `파일 붙이는 중 ${files} / ${saved.length}`; if (dlg.isConnected) draw(); try { if (await LTC.notesUI.attach('client', rec, d.got.file.name, d.got.file)) up += 1; } catch (e) { /* 못 붙여도 일지는 남는다 */ } } } if (up) store.save();
    st.saving = ''; st.drafts = st.drafts.filter((d) => !saved.some((s) => s.d === d)); toast(`업무수행일지와 상담일지를 ${saved.length}개씩 저장했습니다.${left.length ? ` ${left.length}개는 저장하지 못했습니다.` : ''}${files && up < files ? ` 녹음 글 파일은 ${files}개 중 ${up}개만 붙였습니다.` : ''}`);
    LTC.ui.render(); if (!dlg.isConnected || S !== st) return; if (!st.drafts.length) st.drafts = null; draw(true);
  }
  const unsaved = () => (S.drafts || []).length;
  const leave = async (say) => !unsaved() || LTC.ui.ask(`저장하지 않은 일지가 ${unsaved()}개 있습니다. ${say}`);
  function draw(top) { const b = dlg.querySelector('.au-b'), y = top || !b ? 0 : b.scrollTop, open = Array.from(dlg.querySelectorAll('details')).map((d) => d.open); dlg.classList.toggle('tk2', !!S.drafts); dlg.innerHTML = S.busy ? frame(`상담녹음 글 올리기 <small>${S.files.length}개</small>`, 1, `<p class="au-say" role="status">${S.busy}</p>`, '') : S.drafts ? drafts() : files(); if (!top) dlg.querySelectorAll('details').forEach((d, i) => { if (open[i]) d.open = true; }); dlg.querySelector('.au-b').scrollTop = y; }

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
    d.addEventListener('submit', (e) => e.preventDefault()); d.addEventListener('cancel', (e) => { if (e.target === d && (unsaved() || S.busy || S.saving)) { e.preventDefault(); if (!S.saving) leave('닫으면 사라집니다. 닫을까요?').then((y) => { if (y) d.close(); }); } });
    d.addEventListener('input', (e) => e.stopPropagation());
    d.addEventListener('change', (e) => { const t = e.target, k = t.dataset.k; e.stopPropagation(); if (t.dataset.more !== undefined) { const l = Array.from(t.files); add(l); return; }
      if (t.dataset.dall !== undefined) { S.drafts.forEach((y) => { y.on = t.checked; }); draw(); return; } if (t.dataset.don !== undefined) { S.drafts[t.closest('[data-d]').dataset.d].on = t.checked; draw(); return; } if (t.dataset.dstaff !== undefined) { S.drafts[t.dataset.dstaff].x.staffId = t.value; draw(); return; } if (t.dataset.dfill !== undefined) { if (t.value) S.drafts.forEach((y) => { if (!y.x.staffId) y.x.staffId = t.value; }); draw(); return; }
      const x = S.files[(t.closest('[data-i]') || { dataset: {} }).dataset.i]; if (!x) return;
      if (k === 'date' || k === 'time') { x[k] = t.value; x.when = '직접'; find(x); draw(); return; } if (k === 'clientId') { x.clientId = t.value; x.sure = true; x.why = t.value ? '직접 고름' : '고르지 않음'; x.staffId = ''; who(x); draw(); return; } if (k) { x[k] = t.value; draw(); } });
    d.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.x !== undefined) { if (!S.saving) leave('닫으면 사라집니다. 닫을까요?').then((y) => { if (y) d.close(); }); return; } if (b.dataset.batch !== undefined) { batch(); return; } if (b.dataset.read !== undefined) { read(Number(b.dataset.read)); return; } if (b.dataset.saveall !== undefined) { saveAll(); return; }
      if (b.dataset.files !== undefined) { leave('파일 목록으로 가면 사라집니다. 갈까요?').then((y) => { if (y && dlg === d) { S.drafts = null; draw(true); } }); return; } if (b.dataset.add !== undefined) { d.querySelector('[data-more]').click(); return; }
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
