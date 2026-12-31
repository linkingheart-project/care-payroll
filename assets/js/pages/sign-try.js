/* 서명 받기 눌러 보기: 가상 수급자의 '이용 시작' 서류를 보내는 창부터 받는 분 화면, 서류 대장까지 차례로 눌러 본다.
   자료는 이 화면 안에서만 만들어 쓰고 LTC.store.data는 읽지도 고치지도 않는다. 알림톡은 보내지 않는다 */
(() => {
  const LTC = window.LTC, K = LTC.kit, P = LTC.signPack, { app, bar, esc, start, render, empty, toast, select } = LTC.ui, today = K.today(), DAYS = 7;
  const ready = () => { const s = LTC.cloud && LTC.cloud.state; return !!(s && s.on && !s.member); }, dot = (d) => (d ? d.replace(/-/g, '.') : ''), at = (t) => new Date(t + 9 * 3600000).toISOString().slice(0, 16).replace(/-/g, '.').replace('T', ' ');
  let data, c, sent, state, out, busy;
  /* 다 써 둔 가상 서류 네 가지 */
  function fresh() {
    data = LTC.practice.build(today); c = data.clients.find((x) => x.name === '강보리'); sent = null; state = null; out = null; busy = '';
    Object.assign(c, { birth: '1940-01-01', guardian: '강하늘', guardianRel: '딸', guardianTel: '010-0000-0000', tel: '', certTo: c.certTo }); Object.assign(data.org, { tel: '02-000-0000', owner: '한나래', address: '예시시 예시로 1' });
    const by = data.staff.find((s) => s.job === 'social') || data.staff[0], S = LTC.formKit.SPECS.plan, r = data.notes.find((n) => n.clientId === c.id && n.type === 'plan'), set = (re, v) => { const k = LTC.formKit.keyOf(S, re); if (k !== undefined) r.form[k] = v; };
    data.formDocs = [{ id: 'st-pact', fid: 'c-standard', pid: c.id, at: today, year: LTC.formPapers.yearOf(c), pact: Object.assign(LTC.pact.draft(c, data, today), { calcDay: 1, billDay: 15, from: today }) }];
    delete r.told; delete r.ag; Object.assign(r, { date: today, staffId: by.id, action: '일어설 때 어지러워할 수 있어 천천히 일으켜 드림. 이용계획서의 필요내용과 같게 제공함.' }); set(/^급여제공계획 작성$/, [['방문요양', today, `${today} ~ ${c.certTo || ''}`, `${today} ~ ${c.certTo || ''}`, today, today]]); set(/^총괄 확인자/, `${by.name} (사회복지사)`); set(/^목표 \(방문요양\)/, '집 안에서 안전하게 움직이고 끼니를 거르지 않는다.');
    ['급여제공범위 안내', '수급자 안전관리 자료'].forEach((k, i) => data.notes.push({ id: `st-g${i}`, type: 'guide', kind: k, clientId: c.id, date: today, staffId: by.id, text: i ? '집에서 지킬 안전 수칙을 자료로 드리고 설명함.' : '요양보호사가 할 수 없는 일을 설명함.' }));
  }
  const S = () => ({ told: today, by: data.staff.find((s) => s.job === 'social').id, how: '대면', sent: today, to: { by: 'keeper', name: c.guardian, rel: c.guardianRel } });
  const link = () => `${location.origin}${location.pathname.replace(/[^/]*$/, '')}sign.html#${sent.id}`;
  const show = (title, html) => LTC.docView.open({ title, facts: [], paper: html, files: [], acts: [] });

  /* ---------- 보내는 창 ---------- */
  function sendWin() {
    const l = P.docs(data, c, today), s = S(), on = new Set(l.filter((d) => !d.lack.length && !d.done).map((d) => d.key)), staff = data.staff.filter((x) => ['social', 'director'].includes(x.job)).map((x) => [x.id, x.name]);
    const talk = (g) => { const to = g('to').value === 'client' ? c.name : c.guardian, names = l.filter((d) => on.has(d.key)).map((d) => d.title); return `${esc(to)}님, ${esc(data.org.name)}입니다.\n\n요청하신 장기요양 서비스 이용에 필요한 서류를 보내 드립니다. 아래 단추를 눌러 내용을 확인하고 서명해 주세요.\n\n서류: ${esc(names.join(', '))}\n기한: ${dot(new Date(Date.parse(`${today}T00:00:00Z`) + (DAYS - 1) * 86400000).toISOString().slice(0, 10))}<span>서류 확인하기</span>`; };
    K.win('서명 받기 보내기', `<div class="sd-top"><b>수급자 ${esc(c.name)}</b>${K.radios('to', [['keeper', `보호자 ${c.guardian} (${c.guardianRel})`], ['client', '수급자 본인']], 'keeper', '받는 사람')}<label>전화번호 <input type="tel" name="tel" value="${esc(c.guardianTel)}" maxlength="14"></label></div>
      <div class="sd-b"><div><table class="od" data-nonum data-nosort><thead><tr><th scope="col">넣기</th><th scope="col">서류 이름</th><th scope="col">상태</th><th scope="col">확인</th></tr></thead><tbody>${l.map((d) => `<tr><td><input type="checkbox" data-in="${d.key}" aria-label="${d.title} 넣기"${on.has(d.key) ? ' checked' : ''}${d.lack.length ? ' disabled' : ''}></td><td class="l">${d.title}${d.lack.length ? `<small>${esc(d.lack.join(', '))}</small>` : ''}</td><td>${d.lack.length ? K.cell('over', `안 쓴 칸 ${d.lack.length}개`) : K.cell('done', d.done ? '서명 받음' : '다 씀')}</td><td><button type="button" class="btn small" data-look="${d.key}">보기</button></td></tr>`).join('')}</tbody></table>
        <h3>설명</h3><div class="grid"><label class="f">설명한 날<input type="date" name="told" value="${s.told}" max="${today}"></label><label class="f">설명한 사람${select(staff, s.by, { name: 'by' })}</label><label class="f">방법${select([['대면', '만나서'], ['전화', '전화로']], '대면', { name: 'how' })}</label></div></div>
      <div class="sd-talk"><b>받는 분이 볼 알림톡</b><div></div></div></div>`, '<button type="submit" class="btn main">보내기 (연습)</button>', (form, g) => {
      const pv = form.querySelector('.sd-talk div'), paint = () => { pv.innerHTML = talk(g); }; paint(); form.dataset.noread = '1';
      form.addEventListener('change', (e) => { const k = e.target.dataset.in; if (k) { if (e.target.checked) on.add(k); else on.delete(k); } if (e.target.name === 'to') g('tel').value = e.target.value === 'client' ? c.tel || '' : c.guardianTel; paint(); });
      form.addEventListener('click', (e) => { const b = e.target.closest('[data-look]'); if (b) { const d = l.find((x) => x.key === b.dataset.look); show(`${c.name} ${d.title}`, plain(d.html(s))); } });
      form.addEventListener('submit', async () => {
        if (!on.size) { toast('보낼 서류를 고르세요.'); return; } if (!g('told').value) { toast('설명한 날을 넣어 주세요.'); return; } const mine = g('to').value === 'client', x = { told: g('told').value, by: g('by').value, how: g('how').value, sent: today, to: mine ? { by: 'client', name: c.name, rel: '본인' } : { by: 'keeper', name: c.guardian, rel: c.guardianRel } }, b = form.querySelector('[type=submit]');
        const { pack, keep } = P.build(data, c, x, Array.from(on), today); b.disabled = true; b.textContent = '맡기는 중입니다';
        try { const r = await LTC.cloud.sign({ act: 'put', birth: c.birth.slice(2).replace(/-/g, ''), days: DAYS, who: x.to.by, pack }); sent = Object.assign({ keep }, r); state = null; out = null; document.getElementById('dlg').close(); render(); toast('서류를 맡겼습니다. 받는 분 화면이 열렸습니다.'); } catch (e) { b.disabled = false; b.textContent = '보내기 (연습)'; toast(e.message || '서버에 닿지 못했습니다.'); }
      });
    });
  }
  /* 자리표가 든 종이를 서명 전 모양으로 */
  const plain = (html) => html.replace(/<path d="M9 9L9 9"\/?>/g, '<path d=""/>').replace(/1900(년 |\. ?|-)0?1(월 |\. ?|-)0?1(일|\.)?/g, '');
  async function pull() {
    if (!sent || busy) return; busy = 'pull'; render(); try { state = (await LTC.cloud.sign({ act: 'check', ids: [sent.id] })).rows[0]; if (state.state === 'signed' && !out) out = P.apply(data, sent.keep, state.result, today); } catch (e) { toast(e.message || '서버에 닿지 못했습니다.'); } busy = ''; render();
  }
  const SAY = { wait: ['todo', '아직 열지 않음'], seen: ['soon', '열어 봄, 서명 기다림'], signed: ['done', '서명 마침'], late: ['over', '기한 지남'], cancel: ['none', '거둠'], lock: ['over', '생년월일이 여러 번 틀려 잠김'], none: ['none', '없는 서류'] };
  const HAS = { pact: '이용계약서', privacy: '개인정보 수집·이용 동의서' };
  function ledger() {
    const l = P.docs(data, c, today), saved = { pact: () => LTC.formPapers.saved(data.formDocs.find((f) => f.pact), data), privacy: () => { const d = LTC.consent.list(data, 'client', c.id)[0]; return d ? LTC.formPapers.saved(d, data) : ''; }, plan: () => LTC.papers.planSheet(data.notes.find((n) => n.clientId === c.id && n.type === 'plan'), data), guide: () => data.notes.filter((n) => /^st-g/.test(n.id)).map((n) => LTC.papers.note(n, data, { sign: true })).join('') };
    ledger.see = (k) => { const h = saved[k](); if (h) show(`${c.name} ${l.find((d) => d.key === k).title}`, h); else toast('아직 쓴 서류가 없습니다.'); };
    return `<table class="od" data-nonum data-nosort><thead><tr><th scope="col">서류</th><th scope="col">상태</th><th scope="col">서명한 날</th><th scope="col">확인</th></tr></thead><tbody>${l.map((d) => `<tr><td class="l">${HAS[d.key] || d.title}</td><td>${d.done ? K.cell('done', '갖춤') : K.cell('todo', '서명 기다림')}</td><td>${dot(d.done) || '–'}</td><td><button type="button" class="btn small" data-paper="${d.key}">보기</button></td></tr>`).join('')}</tbody></table>`;
  }
  function view() {
    if (!ready()) return empty('대표 계정으로 로그인하면 눌러 볼 수 있습니다.', '<a class="btn main" href="settings.html#cloud">로그인하기</a>'); if (!data) fresh();
    return `<div class="st-g"><div class="st-l">${left()}</div><div class="st-ph"></div></div>`;
  }
  function left() {
    const m = state && SAY[state.state];
    return `<section class="st-c"><h2>1. 서류를 모아 보냅니다</h2><p>가상 수급자 ${esc(c.name)} 님의 이용 시작 서류 네 가지를 한 번에 보내는 창입니다. 실제 알림톡은 나가지 않습니다.</p><div class="actions"><button type="button" class="btn${sent ? '' : ' main'}" id="st-send">${sent ? '다시 보내 보기' : '보내는 창 열기'}</button>${sent ? '<button type="button" class="btn" id="st-new">처음부터 다시</button>' : ''}</div></section>
      <section class="st-c${sent ? '' : ' off'}"><h2>2. 받는 분이 열어 서명합니다</h2>${sent ? `<p>생년월일 칸에 <b>400101</b>을 넣으면 열립니다. 옆의 휴대폰 모양에서 바로 해 보거나, 아래 주소를 휴대폰에서 열어 보세요.</p><input class="st-url" id="st-url" readonly value="${esc(link())}" aria-label="받는 분 주소"><div class="actions"><button type="button" class="btn" id="st-copy">주소 복사</button><a class="btn" href="${esc(link())}" target="_blank" rel="noopener">새 창에서 열기</a></div>` : '<p class="hint">보내기를 누르면 여기에 받는 분 주소가 나옵니다.</p>'}</section>
      <section class="st-c${sent ? '' : ' off'}"><h2>3. 서류 대장에 저절로 들어갑니다</h2>${sent ? `<div class="actions"><button type="button" class="btn main" id="st-pull"${busy ? ' disabled' : ''}>${busy ? '확인하는 중입니다' : '결과 가져오기'}</button>${m ? K.cell(m[0], `${m[1]}${state.state === 'signed' ? ` ${at(state.at)}` : ''}`) : ''}</div>${state && state.state === 'signed' ? `<p>서명한 분: <b>${esc(state.result.name)}</b> (${esc(state.result.rel)}) · ${esc(state.result.device)}${out && out.changed.length ? ` · 보낸 뒤 내용이 바뀌어 다시 받을 서류: ${esc(out.changed.join(', '))}` : ''}</p>` : ''}` : ''}${ledger()}</section>`;
  }
  /* 다시 그릴 때 왼쪽만 바꾼다. 휴대폰 화면은 옮기면 처음으로 돌아가므로 새로 보냈을 때만 바꾼다 */
  let shown = null;
  function phone() { const box = app.querySelector('.st-ph'), k = sent ? sent.id : ''; if (!box || (shown === k && box.firstChild)) return; shown = k; if (!k) { box.innerHTML = '<p>보내기를 누르면 받는 분의 휴대폰 화면이 여기에 나옵니다.</p>'; return; } const f = document.createElement('iframe'); f.title = '받는 분 화면'; f.src = link(); box.replaceChildren(f); }
  K.clicks({ paper: (k) => ledger.see(k) }, { 'st-send': sendWin, 'st-new': () => { fresh(); render(); }, 'st-pull': pull, 'st-copy': async () => { const i = document.getElementById('st-url'); i.select(); try { await navigator.clipboard.writeText(i.value); toast('주소를 복사했습니다.'); } catch (e) { toast('주소가 선택되었습니다. Ctrl+C로 복사하세요.'); } } });
  document.body.insertAdjacentHTML('beforeend', K.DIALOG);
  start(() => { const l = ready() && data && app.querySelector('.st-l'); if (l) l.innerHTML = left(); else app.innerHTML = bar('서명 받기 눌러 보기', '') + view(); phone(); });
  if (LTC.cloud) LTC.cloud.onChange(() => { if (ready() && !data) render(); });
})();
