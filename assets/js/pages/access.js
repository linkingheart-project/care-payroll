/* 직원 계정·권한: 대표 계정이 직원마다 아이디를 만들고, 메뉴마다 안 보임·보기·고치기를 정한다. 자료를 가리고 막는 일은 서버가 한다 */
(() => {
  const LTC = window.LTC, { store } = LTC, K = LTC.kit, R = LTC.roles;
  const { app, bar, esc, start, render, toast, select, empty } = LTC.ui, { click } = K, p2 = (n) => String(n).padStart(2, '0'), DASH = '<span class="mut">–</span>';
  const f = { q: '', on: '' }, { box, find, hit, line } = K.filters(f);
  let team = null, error = '', loading = false;
  const F = (label, html, need, hint) => `<label class="f"><span>${label}${need ? ' <b class="req">*</b>' : ''}</span>${html}${hint ? `<small class="hint">${hint}</small>` : ''}</label>`;
  const when = (iso) => { const d = new Date(iso); return !iso || Number.isNaN(d.getTime()) ? '' : `${d.getFullYear()}.${p2(d.getMonth() + 1)}.${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`; };
  const ready = () => { const s = LTC.cloud && LTC.cloud.state; return !!(s && s.on && !s.member && !store.data.sample); };
  async function load() { if (loading || !ready()) return; loading = true; error = ''; try { team = await LTC.cloud.team({ op: 'list' }); error = ''; } catch (e) { error = e.message || '서버에 닿지 못했습니다.'; } loading = false; if (!document.querySelector('dialog[open]')) render(); }

  // 고친 묶음의 이름
  const WHAT = { staff: '직원 정보', clients: '수급자 정보', org: '기관 정보', notes: '수급자 기록', snotes: '직원 기록', intakes: '초기상담', formDocs: '서식', meetings: '회의록', bosu: '보수교육', attend: '출퇴근', workSet: '근무시간', workDay: '근무일정', holwork: '유급휴일 근무', leaveSet: '연차', trips: '방문 출장', claimLog: '청구자료', claimRejected: '심사불능 처리', equip: '복지용구', equipLimit: '복지용구 한도', deposits: '입금', hands: '업무 인계', goods: '비품', cleans: '목욕장비 소독', budget: '예산', budgetSched: '예산 일정', office: '기관 서류', selfcheck: '자가진단', evalCheck: '평가 확인', posts: '공지', calendar: '기관 일정', templates: '급여 틀', rateOverrides: '요율', weekly: '상태변화기록', aiMemos: '나눈 메모', respites: '가족휴가', payProof: '현금영수증·입금 확인', upLog: '자료 올린 이력', arch: '보관한 지난 달' };
  const MWHAT = { visits: '실적', stays: '실적', plans: '일정', copay: '본인부담금', closed: '급여 마감', snapshot: '급여 마감', work: '근무·수당', slips: '명세서', addPaid: '가산금', filed: '신고', expenses: '운영비', income: '수입', claimed: '청구 실적', claimedEtc: '청구 실적', sw: '복지사 방문', gave: '제공기록지 준 날', cv: '청구자료 요약', retire: '퇴직금' };
  const nameOf = (u) => { const [a, b] = u.split('/'); if (/^\d{4}-\d\d$/.test(a)) return `${Number(a.slice(0, 4))}년 ${Number(a.slice(5))}월 ${MWHAT[b] || b}`; const x = b && (a === 'staff' || a === 'clients') ? store.data[a].find((p) => p.id === b) : null; return (WHAT[a] || a) + (x ? `(${x.name})` : ''); };
  const whatText = (l) => { const names = Array.from(new Set((l.what || []).map(nameOf))); return names.length ? names.slice(0, 4).join(', ') + (names.length > 4 ? ` 외 ${names.length - 4}` : '') : ''; };

  function view() {
    if (!ready()) return empty(store.data.sample ? '예시 자료에서는 계정을 만들 수 없습니다. 실제 자료로 로그인한 뒤에 쓰세요.' : '대표 계정으로 로그인하면 직원 계정을 만들 수 있습니다.', '<a class="btn main" href="settings.html#cloud">로그인하러 가기</a>');
    if (!team) return error ? empty(esc(error), '<button type="button" class="btn main" id="ac-again">다시 불러오기</button>') : '<p class="hint">계정을 불러오는 중입니다.</p>';
    const rows = team.members.filter((m) => (!f.on || (f.on === 'on') === m.active) && hit(m.name, R.idOf(m.login))), cellOf = (n) => (n === 2 ? '<b>고치기</b>' : n === 1 ? '보기' : DASH);
    return `${line(`${find('직원, 아이디')}${box('on', '상태', [['', '전체'], ['on', '쓰는 중'], ['off', '멈춤']])}`, `${rows.length}명`)}
      ${K.table(['직원', '아이디', '권한 묶음'].concat(R.MENUS.map(([, l]) => l), ['상태', '마지막 사용']), rows.map((m) => `<tr>${click(`acc=${m.user}`, `<b>${esc(m.name)}</b>`)}<td class="nw">${esc(R.idOf(m.login))}</td><td class="nw">${R.setName(m.perm)}</td>${R.MENUS.map(([k]) => click(`acc=${m.user}`, cellOf(m.perm[k] || 0))).join('')}<td class="nw">${m.active ? (m.fresh ? '첫 로그인 전' : '쓰는 중') : '<span class="mut">멈춤</span>'}</td><td class="nw">${when(m.last) || DASH}</td></tr>`),
      { cls: 'od ac1', none: team.members.length ? '고른 조건에 맞는 계정이 없습니다.' : '아직 만든 직원 계정이 없습니다. ‘직원 계정 만들기’를 누르세요.', hint: '칸을 누르면 권한을 바꿀 수 있습니다. ‘안 보임’으로 둔 메뉴의 자료는 그 직원의 컴퓨터로 보내지 않습니다. 직원과 수급자를 지우는 일은 대표 계정에서만 됩니다.' })}
      <h2 class="ac-h">직원 계정이 자료를 보고 고친 기록</h2>
      ${K.table(['때', '직원', '한 일', '고친 것'], team.log.map((l) => `<tr><td class="nw">${when(l.at)}</td><td class="nw">${esc(l.name)}</td><td class="nw">${l.act === '열람' ? '자료 열어 봄' : '고침'}</td><td class="l">${esc(whatText(l)) || DASH}</td></tr>`), { cls: 'od ac2', none: '아직 기록이 없습니다.', hint: '가장 최근 200건을 보여 줍니다. 자료 열어 봄은 한 시간에 한 번만 적습니다.' })}`;
  }

  const permRows = (perm) => `<table class="ac-p"><thead><tr><th scope="col">메뉴</th>${R.LEVELS.map((l) => `<th scope="col">${l}</th>`).join('')}</tr></thead><tbody>${R.MENUS.map(([k, l]) => `<tr><th scope="row">${l}</th>${R.LEVELS.map((t, n) => `<td><label><input type="radio" name="p-${k}" value="${n}"${(perm[k] || 0) === n ? ' checked' : ''}><span class="sr">${l} ${t}</span></label></td>`).join('')}</tr>`).join('')}</tbody></table>`;
  function open(user) {
    const old = user ? team.members.find((m) => m.user === user) : null, perm = R.clean(old ? old.perm : R.SETS[1][1]), used = new Set(team.members.filter((m) => m.user !== user).map((m) => m.staff));
    const people = store.data.staff.filter((s) => (!s.leave || s.leave > K.today()) && !used.has(s.id) || (old && old.staff === s.id)).sort(K.byName);
    K.win(old ? `${old.name} 권한` : '직원 계정 만들기', `<div class="grid2">${F('직원', select([['', '고르기']].concat(people.map((s) => [s.id, s.name])), old ? old.staff : '', { name: 'staff' }), 1)}
      ${old ? F('아이디', `<input type="text" value="${esc(R.idOf(old.login))}" readonly>`) : F('아이디', '<input type="text" name="login" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="20">', 1)}</div>${old ? '' : `<p class="hint">${R.ID_RULE} 나중에 바꿀 수 없습니다.</p>`}
      <h3>권한 묶음</h3><div class="ac-sets">${R.SETS.map(([n], i) => `<button type="button" class="btn small" data-set="${i}">${n}</button>`).join('')}<span class="hint" id="ac-name">${R.setName(perm)}</span></div>
      <h3>메뉴마다 정하기</h3>${permRows(perm)}
      <p class="hint">계좌·급여계약·급여대장·예산·결산은 ‘직원 급여’를 볼 수 있을 때만 보입니다. ‘일정’이나 ‘급여청구’만 열어도 이름·등급처럼 꼭 필요한 것은 함께 보입니다.</p>
      ${old ? `<h3>계정</h3><div class="ac-sets"><button type="button" class="btn small" data-pw>새 비밀번호 만들기</button><button type="button" class="btn small" data-on>${old.active ? '계정 멈추기' : '다시 쓰게 하기'}</button></div>` : '<p class="hint">저장하면 처음 쓸 비밀번호가 나옵니다. 직원은 처음 로그인할 때 자기 비밀번호로 바꿉니다. 4자 이상이면 되고, 영문·숫자를 섞지 않아도 됩니다.</p>'}`, K.SAVE, (form, el, dlg) => {
      if (!old) form.dataset.noread = '1'; // 새 계정은 바로 쓰는 창
      const now = () => R.clean(Object.fromEntries(R.MENUS.map(([k]) => [k, (form.querySelector(`[name="p-${k}"]:checked`) || {}).value]))), tell = () => { form.querySelector('#ac-name').textContent = R.setName(now()); };
      form.addEventListener('change', tell);
      const act = async (job, text) => { const b = form.querySelector('[type=submit]'); if (b.disabled) return; b.disabled = true; try { await job(); if (text) { dlg.close(); render(); toast(text); } } catch (e) { b.disabled = false; toast(e.message || '저장하지 못했습니다.'); } };
      form.addEventListener('click', (e) => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.set) { const p = R.clean(R.SETS[Number(b.dataset.set)][1]); R.MENUS.forEach(([k]) => { form.querySelector(`[name="p-${k}"][value="${p[k]}"]`).checked = true; }); tell(); }
        if ('on' in b.dataset) act(async () => { team = await LTC.cloud.team({ op: 'set', user, active: !old.active }); }, old.active ? `${old.name} 계정을 멈췄습니다. 1분 안에 그 컴퓨터에서 자료가 지워집니다.` : `${old.name} 계정을 다시 쓸 수 있습니다.`);
        if ('pw' in b.dataset) act(async () => { const r = await LTC.cloud.member({ op: 'reset', user }); await after(dlg); showPw(old.name, R.idOf(old.login), r.password); });
      });
      form.addEventListener('submit', () => {
        const s = store.data.staff.find((x) => x.id === el('staff').value), p = now(); if (!s) { toast('직원을 골라 주세요.'); el('staff').focus(); return; }
        if (!Object.values(p).some(Boolean)) { toast('메뉴를 하나 이상 열어 주세요.'); return; }
        if (old) { act(async () => { team = await LTC.cloud.team({ op: 'set', user, name: s.name, staff: s.id, perm: p }); }, '저장했습니다. 그 직원 화면에는 1분 안에 바뀝니다.'); return; }
        const id = R.tidyId(el('login').value); if (!R.idOk(id)) { toast(R.ID_RULE); el('login').focus(); return; }
        act(async () => { const r = await LTC.cloud.member({ op: 'create', login: R.mailOf(id), name: s.name, staff: s.id, perm: p }); await after(dlg); showPw(s.name, id, r.password); });
      });
    });
  }
  // 화면을 새로 그린 뒤에 비밀번호 창을 연다. 목록을 못 불러와도 비밀번호는 반드시 보여 준다
  const after = async (dlg) => { try { team = await LTC.cloud.team({ op: 'list' }); } catch (e) { team = null; } dlg.close(); render(); await new Promise((ok) => setTimeout(ok, 60)); if (!team) load(); };
  function showPw(name, id, pw) {
    const text = `마음이음 직원 계정\n주소: ${location.origin + location.pathname.replace(/access\.html$/, '')}settings.html#cloud\n아이디: ${id}\n처음 비밀번호: ${pw}`;
    K.win(`${name} 계정`, `<p>아래 아이디와 비밀번호를 직원에게 알려 주세요. <b>창을 닫으면 비밀번호를 다시 볼 수 없습니다.</b> 잊으면 새로 만들 수 있습니다.</p><dl class="ac-pw"><dt>아이디</dt><dd>${esc(id)}</dd><dt>처음 비밀번호</dt><dd>${esc(pw)}</dd></dl><button type="button" class="btn small" data-copy>복사하기</button>`, '<button type="submit" class="btn main">확인</button>', (form, el, dlg) => {
      form.addEventListener('submit', () => dlg.close()); form.querySelector('[data-copy]').addEventListener('click', () => navigator.clipboard.writeText(text).then(() => toast('복사했습니다.'), () => toast('복사하지 못했습니다. 직접 적어 주세요.')));
    });
  }
  app.addEventListener('click', (e) => { const b = e.target.closest('[data-acc]'); if (b) open(b.dataset.acc); else if (e.target.id === 'ac-new') open(''); else if (e.target.id === 'ac-again') { error = ''; load(); render(); } });
  document.body.insertAdjacentHTML('beforeend', K.DIALOG); // 화면이 새로 그려져도 비밀번호 창이 닫히지 않게 화면 바깥에 둔다
  start(() => { app.innerHTML = bar('직원 계정·권한', ready() && team ? '<a class="btn" href="trial-log.html">체험 페이지 접속 기록</a><button type="button" class="btn main" id="ac-new">직원 계정 만들기</button>' : '') + view(); });
  if (LTC.cloud) { load(); LTC.cloud.onChange(() => { if (ready() && !team && !error) load(); }); }
})();
