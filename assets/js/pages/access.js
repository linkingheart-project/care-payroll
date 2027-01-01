/* 직원 계정·권한: 대표 계정이 직원마다 아이디를 만들고, 메뉴마다 숨김·읽기·쓰기를 정한다. 자료를 가리고 막는 일은 서버가 큰 메뉴로 하고, 세부 메뉴는 화면에서 숨기고 막는다. 직원상담·고충처리는 서버도 가린다 */
(() => {
  const LTC = window.LTC, { store } = LTC, K = LTC.kit, R = LTC.roles;
  const { app, bar, esc, start, render, toast, select, empty } = LTC.ui, { click } = K, p2 = (n) => String(n).padStart(2, '0'), DASH = '<span class="mut">–</span>';
  const f = { q: '', on: '' }, { box, find, hit, line } = K.filters(f);
  let team = null, error = '', loading = false, locks = [];
  const locked = (u) => locks.find((x) => x.user === u), ACT = { 열람: '자료 열어 봄', 고침: '고침', 접속: '접속', 백업: '백업 파일 받기', 파일: '붙인 파일 열기' };
  const F = (label, html, need, hint) => `<label class="f"><span>${label}${need ? ' <b class="req">*</b>' : ''}</span>${html}${hint ? `<small class="hint">${hint}</small>` : ''}</label>`;
  const when = (iso) => { const d = new Date(iso); return !iso || Number.isNaN(d.getTime()) ? '' : `${d.getFullYear()}.${p2(d.getMonth() + 1)}.${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`; };
  const ready = () => { const s = LTC.cloud && LTC.cloud.state; return !!(s && s.on && !s.member && !store.data.sample); };
  async function load() { if (loading || !ready()) return; loading = true; error = ''; try { team = await LTC.cloud.team({ op: 'list' }); error = ''; if (team.members.length) LTC.cloud.member({ op: 'locks' }).then((r) => { locks = r.locks || []; if (locks.length && !document.querySelector('dialog[open]')) render(); }, () => {}); } catch (e) { error = e.message || '서버에 닿지 못했습니다.'; } loading = false; if (!document.querySelector('dialog[open]')) render(); }

  // 고친 묶음의 이름
  const WHAT = { staff: '직원 정보', clients: '수급자 정보', org: '기관 정보', notes: '수급자 기록', snotes: '직원 기록', intakes: '초기상담', formDocs: '서식', meetings: '회의록', bosu: '보수교육', attend: '출퇴근', workSet: '근무시간', workDay: '근무일정', holwork: '유급휴일 근무', leaveSet: '연차', trips: '방문 출장', claimLog: '청구자료', claimRejected: '심사불능 처리', equip: '복지용구', equipLimit: '복지용구 한도', deposits: '입금', hands: '업무 인계', goods: '비품', cleans: '목욕장비 소독', budget: '예산', budgetSched: '예산 일정', office: '기관 서류', selfcheck: '자가진단', evalCheck: '평가 확인', posts: '공지', calendar: '기관 일정', templates: '급여 틀', rateOverrides: '요율', weekly: '상태변화기록', aiMemos: '나눈 메모', respites: '가족휴가', payProof: '현금영수증·입금 확인', upLog: '자료 올린 이력', arch: '보관한 지난 달' };
  const MWHAT = { visits: '실적', stays: '실적', plans: '일정', copay: '본인부담금', closed: '급여 마감', snapshot: '급여 마감', work: '근무·수당', slips: '명세서', addPaid: '가산금', filed: '신고', expenses: '운영비', income: '수입', claimed: '청구 실적', claimedEtc: '청구 실적', sw: '복지사 방문', gave: '제공기록지 준 날', cv: '청구자료 요약', retire: '퇴직금' };
  const nameOf = (u) => { const [a, b] = u.split('/'); if (/^\d{4}-\d\d$/.test(a)) return `${Number(a.slice(0, 4))}년 ${Number(a.slice(5))}월 ${MWHAT[b] || b}`; const x = b && (a === 'staff' || a === 'clients') ? store.data[a].find((p) => p.id === b) : null; return (WHAT[a] || a) + (x ? `(${x.name})` : ''); };
  const whatText = (l) => { const names = Array.from(new Set((l.what || []).map(nameOf))); return names.length ? names.slice(0, 4).join(', ') + (names.length > 4 ? ` 외 ${names.length - 4}` : '') : ''; };

  function view() {
    if (!ready()) return empty(store.data.sample ? '예시 자료에서는 계정을 만들 수 없습니다. 실제 자료로 로그인한 뒤에 쓰세요.' : '대표 계정으로 로그인하면 직원 계정을 만들 수 있습니다.', '<a class="btn main" href="settings.html#cloud">로그인하러 가기</a>');
    if (!team) return error ? empty(esc(error), '<button type="button" class="btn main" id="ac-again">다시 불러오기</button>') : '<p class="hint">계정을 불러오는 중입니다.</p>';
    const rows = team.members.filter((m) => (!f.on || (f.on === 'on') === m.active) && hit(m.name, R.idOf(m.login))), lower = (perm, k) => GROUPS.find(([g]) => g === k)[1].filter((id) => perm.sub && id in perm.sub && R.subLevel(perm, id, k) < R.most(perm, id, k)).length, cellOf = (perm, k) => { const n = perm[k] || 0, l = lower(perm, k); return n ? `${n === 2 ? '<b>쓰기</b>' : '읽기'}${l ? `<small class="ac-low">${l}개 낮춤</small>` : ''}` : DASH; };
    return `${line(`${find('직원, 아이디')}${box('on', '상태', [['', '전체'], ['on', '쓰는 중'], ['off', '멈춤']])}`, `${rows.length}명`)}
      ${K.table(['직원', '아이디', '권한 묶음'].concat(R.MENUS.map(([, l]) => l), ['상태', '마지막 사용']), rows.map((m) => `<tr>${click(`acc=${m.user}`, `<b>${esc(m.name)}</b>`)}<td class="nw">${esc(R.idOf(m.login))}</td><td class="nw">${R.setName(m.perm)}</td>${R.MENUS.map(([k]) => click(`acc=${m.user}`, cellOf(m.perm, k))).join('')}<td class="nw">${m.active && locked(m.user) ? '<b class="ac-lock">잠김</b>' : m.active ? (m.fresh ? '첫 로그인 전' : '쓰는 중') : '<span class="mut">멈춤</span>'}</td><td class="nw">${when(m.last) || DASH}</td></tr>`),
      { cls: 'od ac1', none: team.members.length ? '고른 조건에 맞는 계정이 없습니다.' : '아직 만든 직원 계정이 없습니다. ‘직원 계정 만들기’를 누르세요.', hint: '칸을 누르면 권한을 바꿀 수 있습니다. 큰 메뉴를 ‘숨김’으로 두면 그 메뉴의 자료는 그 직원의 컴퓨터로 보내지 않습니다. 직원과 수급자를 지우는 일은 대표 계정에서만 됩니다.' })}
      <h2 class="ac-h">접속하고 자료를 보거나 고친 기록</h2>
      ${K.table(['때', '쓴 사람', '한 일', '내용'], team.log.map((l) => `<tr><td class="nw">${when(l.at)}</td><td class="nw">${esc(l.name)}</td><td class="nw">${ACT[l.act] || esc(l.act)}</td><td class="l">${esc(l.act === '접속' ? (l.what || [])[0] || '' : l.act === '백업' ? '' : whatText(l)) || DASH}</td></tr>`), { cls: 'od ac2', none: '아직 기록이 없습니다.', hint: '가장 최근 200건을 보여 줍니다. 접속·자료 열어 봄·파일 열기는 같은 것을 한 시간에 한 번만 적습니다.' })}`;
  }

  /* 세부 메뉴: 대표 계정에만 있는 화면은 뺀다. 번호는 왼쪽 메뉴와 같다 */
  const ONLY = ['entry', 'carefor', 'access', 'settings'], INFO = {};
  const GROUPS = R.MENUS.map(([k], i) => { let n = 0; const ids = []; LTC.ui.pages[i].items.forEach((x) => { if (!Array.isArray(x)) return; n += 1; INFO[x[0]] = { no: `${i + 1}-${n}`, name: x[1], k }; if (!ONLY.includes(x[0])) ids.push(x[0]); }); return [k, ids]; });
  /* 메뉴 안에서 보고 쓰는 것. 앞에 =가 있으면 쓰기여도 보기만 하는 것 */
  const IN = {
    'board?g=c-home': '=수급자별 할 일|=진행 단계|=기본정보 표', clients: '기본정보|인정등급·본인부담률 이력|기본 일정|수급자 더하기', intake: '초기상담 기록|수급자로 바꾸기', 'board?g=c-docs': '인정서·이용계획서 넣기|이용계약서 작성·서명|개인정보 동의서 작성·서명|안내한 날', 'board?g=c-assess': '낙상위험도|욕창위험도|인지기능|욕구사정', 'board?g=c-plan': '급여제공계획서|설명·서명한 날|공단 통보한 날',
    'board?g=c-case': '직원 배정·인계|직원변경 상담', 'board?g=c-review': '결과평가', 'board?g=c-end': '종결 신청·안내|연계기록지|정산·서류 확인', roster: '=수급자 명단|=등급별·급여별 인원',
    'board?g=s-home': '=직원별 할 일|=진행 단계|=기본정보 표', staff: '기본정보|자격·보험|직원 더하기', 'board?g=s-docs': '입사 서류 넣기|개인정보 동의서 작성·서명', labor: '근로계약서 만들기|서명 보내기와 확인', 'board?g=s-edu': '법정 교육|평가 교육|수료증 올리기', 'board?g=s-health': '건강검진 날짜와 결과', 'board?g=s-talk': '직원상담 기록', 'board?g=s-griev': '고충 접수와 처리 결과',
    'attend?v=plan': '한 달 근무 정하기', attend: '출근·퇴근 시각|근무일지', 'board?g=s-leave': '=발생·사용·남은 연차|연차 쓴 날', 'attend?v=holi': '휴일에 일한 시간|=휴일수당·이월', 'desk?v=gift': '선물·포상·복지 기록', 'board?g=s-out': '휴직 처리|퇴사 처리',
    'schedule?v=day': '하루 방문 일정|급여제공기록지', schedule: '방문 일정 짜기|수급자별 한 달 방문|요양보호사별 한 달 방문', 'board?g=c-visit': '급여제공기록지|빠진 기록 쓰기|일정과 다른 기록 고치기|=청구 전 점검|기록지 드린 날과 서명', weekly: '상태변화 기록|최종 기록|=주마다 보기', 'trip?v=home': '=이달 방문한 집과 남은 집|방문 차례와 시각 짜기|출장 달력|=확정 일정표|방문을 받을 수 없는 날', 'board?g=c-duty': '업무수행일지|방문상담 일지|상담녹음 글 올리기', 'trip?v=ask': '일정 수정 요청과 처리',
    billing: '=수급자별 청구 진행', claims: '청구자료 올리기', nhis: '공단 자료 올리기', 'billing?v=diff': '=일정·기록·청구 횟수 비교', 'billing?v=notice': '급여내역 안내 기록', services: '=직원별 방문 횟수와 매출', equip: '복지용구 확인서와 품목|매월 정기점검',
    copay: '청구액과 입금|명세서', 'copay?v=match': '은행 입금내역 올리기|입금 맞추기', 'copay?v=unpaid': '미납 안내 기록|더 받은 돈 처리|=미납 달과 금액', 'board?g=c-copay': '수급자별 열두 달 납부', ledger: '=청구·입금·미납 대장', 'ledger?v=tax': '=납부확인서', 'copay?v=calc': '=본인부담금 미리 계산', 'ledger?v=year': '=달마다 급여비용·본인부담금',
    paynow: '=이달 급여 진행', contracts: '시급·월급·수당·공제', 'pays?v=rule': '수당·공제 기준', work: '근무시간|수당', payroll: '이달 급여 계산과 마감|=지난 급여대장', payslip: '임금명세서 출력·보내기', 'pays?v=report': '4대보험·국세청 신고 자료', 'pays?v=retire': '퇴직금 적립', 'pays?v=long': '=장기근속장려금', 'pays?v=edu': '보수교육 시간', 'pays?v=ratio': '=인건비 지출비율', profit: '=수급자별·직원별 수익', expenses: '기관이 쓴 돈',
    office: '기관 할 일 확인|기관 연간 일정과 메모', 'office?v=info': '기관 정보|배상책임보험', 'office?v=report': '변경신고·계좌변경 기한|위험성평가·산업재해|개인정보 파기·위탁·유출', desk: '공지 쓰기|자료 올리기', forms: '공단 서식 작성·인쇄', 'desk?v=goods': '비품 수량·소비기한', 'desk?v=bath': '목욕장비 소독 기록', meetings: '사례회의·직원회의 회의록', 'desk?v=hand': '업무 인계 기록', budget: '예산서|결산서|추가경정예산', 'desk?v=sent': '=알림톡·문자 보낸 내역',
    eval: '지표별 확인', 'office?v=client': '=수급자마다 빠진 서류', 'office?v=staff': '=직원마다 빠진 서류', 'office?v=docs': '기관 서류', 'office?v=pre': '=평가 전에 낼 명단', monitor: '달마다 하는 자가진단',
  };
  const NEED = (id) => (id === 'labor' || id === 'budget'), lv = (n) => `<b class="ac-l${n}">${R.LEVELS[n]}</b>`;
  const three = (name, cur, label, off) => R.LEVELS.map((t, n) => `<td><label><input type="radio" name="${name}" value="${n}"${cur === n ? ' checked' : ''}${off ? ' disabled' : ''}><span class="sr">${label} ${t}</span></label></td>`).join('');
  const heads = (l) => `<thead><tr><th scope="col">${l}</th>${R.LEVELS.map((t) => `<th scope="col">${t}</th>`).join('')}</tr></thead>`;
  // 큰 메뉴 줄: 세부 메뉴가 모두 같으면 그 칸을 고르고, 섞여 있으면 비워 두고 '섞임'으로 적는다
  const bigRows = (want, now) => `<table class="ac-p" data-nonum>${heads('큰 메뉴')}<tbody>${GROUPS.map(([k, ids], i) => { const s = new Set(ids.map((id) => want[id])), one = s.size === 1 ? want[ids[0]] : -1, l = R.MENUS[i][1]; return `<tr${k === now ? ' class="on"' : ''}><th scope="row"><button type="button" class="link" data-big="${k}" aria-pressed="${k === now}">${i + 1}. ${l}</button>${one < 0 ? '<small>섞임</small>' : ''}</th>${three(`p-${k}`, one, l)}</tr>`; }).join('')}</tbody></table>`;
  const subRows = (want, now) => { const [, ids] = GROUPS.find(([k]) => k === now), pay = GROUPS.find(([k]) => k === 'pay')[1].some((id) => want[id]); return `<table class="ac-p ac-s" data-nonum>${heads('세부 메뉴')}<tbody>${ids.map((id) => { const f = INFO[id]; return `<tr data-in="${id}"><th scope="row"><button type="button" class="link" data-see="${id}">${f.no} ${esc(f.name)}</button></th>${NEED(id) && !pay ? '<td colspan="3" class="mut">‘직원 급여’를 열어야 보임</td>' : three(`s-${id}`, want[id], `${f.no} ${f.name}`)}</tr>`; }).join('')}</tbody></table>`; };
  // 마우스를 올리거나 누른 세부 메뉴 안의 내용이 지금 권한에서 어떻게 되는지
  const inside = (want, id) => { const f = INFO[id], n = want[id]; return `<h4>${f.no} ${esc(f.name)} ${lv(n)}</h4><table class="ac-i" data-nonum><tbody>${(IN[id] || `=${f.name}`).split('|').map((t) => { const see = t[0] === '='; return `<tr><th scope="row">${esc(t.replace(/^=/, ''))}</th><td>${lv(see ? Math.min(1, n) : n)}</td></tr>`; }).join('')}</tbody></table>`; };
  function open(user) {
    const old = user ? team.members.find((m) => m.user === user) : null, perm = R.clean(old ? old.perm : R.SETS[1][1]), used = new Set(team.members.filter((m) => m.user !== user).map((m) => m.staff));
    const fill = (p) => Object.fromEntries(GROUPS.flatMap(([k, ids]) => ids.map((id) => [id, NEED(id) ? Math.min(p[k] || 0, p.sub && id in p.sub ? p.sub[id] : 2) : R.subLevel(p, id, k)])));
    let want = fill(perm), big = 'client', see = GROUPS[0][1][0];
    const people = store.data.staff.filter((s) => (!s.leave || s.leave > K.today()) && !used.has(s.id) || (old && old.staff === s.id)).sort(K.byName);
    K.win(old ? `${old.name} 권한` : '직원 계정 만들기', `<div class="grid2">${F('직원', select([['', '고르기']].concat(people.map((s) => [s.id, s.name])), old ? old.staff : '', { name: 'staff' }), 1)}
      ${old ? F('아이디', `<input type="text" value="${esc(R.idOf(old.login))}" readonly>`) : F('아이디', '<input type="text" name="login" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="20">', 1)}</div>${old ? '' : `<p class="hint">${R.ID_RULE} 나중에 바꿀 수 없습니다.</p>`}
      <div class="ac-sets"><b>권한 묶음</b>${R.SETS.map(([n], i) => `<button type="button" class="btn small" data-set="${i}">${n}</button>`).join('')}<span class="hint" id="ac-name">${R.setName(perm)}</span><span class="ac-with" id="ac-with" hidden>일지나 상태변화기록을 열어 두어 수급자 자료도 함께 갑니다.</span></div>
      <div class="ac-perm"><div id="ac-big"></div><div id="ac-sub"></div><div class="ac-r"><div id="ac-in" aria-live="polite"></div><p class="hint">큰 메뉴를 숨기면 그 자료를 직원 컴퓨터로 보내지 않습니다. 직원상담과 고충처리는 세부 메뉴만 숨겨도 보내지 않습니다. 그 밖의 세부 메뉴만 숨기면 화면에서 가리고 저장을 막지만, 자료는 그 컴퓨터에 함께 갑니다.</p>${old ? '' : '<p class="hint">저장하면 처음 쓸 비밀번호가 나옵니다. 직원은 처음 로그인할 때 자기 비밀번호로 바꿉니다. 4자 이상이면 되고, 영문·숫자를 섞지 않아도 됩니다.</p>'}</div></div>
      ${old ? `<div class="ac-sets"><b>계정</b>${locked(user) ? '<button type="button" class="btn small" data-free>잠김 풀기</button>' : ''}<button type="button" class="btn small" data-pw>새 비밀번호 만들기</button><button type="button" class="btn small" data-on>${old.active ? '계정 멈추기' : '다시 쓰게 하기'}</button></div>` : ''}`, K.SAVE, (form, el, dlg) => {
      form.classList.add('ac-win'); form.dataset.noread = '1'; // 고르는 칸이 곧 지금 권한이라 읽기 화면을 따로 두지 않는다. 저장을 눌러야 바뀐다
      const $ = (id) => form.querySelector(id), now = () => R.build(GROUPS, want), show = () => { $('#ac-in').innerHTML = inside(want, see); form.querySelectorAll('[data-in]').forEach((r) => r.classList.toggle('on', r.dataset.in === see)); };
      const draw = () => { const f = form.contains(document.activeElement) && document.activeElement.name, v = f && document.activeElement.value; $('#ac-big').innerHTML = bigRows(want, big); $('#ac-sub').innerHTML = subRows(want, big); { const p = now(); $('#ac-name').textContent = R.setName(p); $('#ac-with').hidden = p.client <= Math.max(...GROUPS[0][1].map((id) => want[id])); } show(); if (f) { const b = form.querySelector(`[name="${CSS.escape(f)}"][value="${CSS.escape(v)}"]`); if (b) b.focus(); } };
      const pickBig = (k) => { if (big === k) return; big = k; see = GROUPS.find(([x]) => x === k)[1][0]; };
      form.addEventListener('change', (e) => { const n = e.target.name || '', v = Number(e.target.value); if (n.startsWith('p-')) { pickBig(n.slice(2)); GROUPS.find(([k]) => k === big)[1].forEach((id) => { want[id] = v; }); draw(); } else if (n.startsWith('s-')) { see = n.slice(2); want[see] = v; draw(); } });
      form.addEventListener('mouseover', (e) => { const r = e.target.closest('[data-in]'); if (r && r.dataset.in !== see) { see = r.dataset.in; show(); } });
      form.addEventListener('focusin', (e) => { const r = e.target.closest('[data-in]'); if (r && r.dataset.in !== see) { see = r.dataset.in; show(); } });
      draw();
      // 메뉴마다 줄 수가 달라도 창 크기가 그대로이게, 가장 긴 것에 맞춰 자리를 잡아 둔다
      const room = () => { if (!form.isConnected || !form.offsetWidth) return; const S = $('#ac-sub'), I = $('#ac-in'); let a = 0, b = 0; S.style.minHeight = I.style.minHeight = '';
        GROUPS.forEach(([k, ids]) => { S.innerHTML = subRows(want, k); a = Math.max(a, S.offsetHeight); ids.forEach((id) => { I.innerHTML = inside(want, id); b = Math.max(b, I.offsetHeight); }); });
        S.style.minHeight = `${a}px`; I.style.minHeight = `${b}px`; draw(); };
      setTimeout(room, 0); window.addEventListener('resize', room); dlg.addEventListener('close', () => window.removeEventListener('resize', room), { once: true });
      const act = async (job, text) => { const b = form.querySelector('[type=submit]'); if (b.disabled) return; b.disabled = true; try { await job(); if (text) { dlg.close(); render(); toast(text); } } catch (e) { b.disabled = false; toast(e.message || '저장하지 못했습니다.'); } };
      form.addEventListener('click', (e) => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.big) { pickBig(b.dataset.big); draw(); } if (b.dataset.see) { see = b.dataset.see; show(); }
        if (b.dataset.set) { want = fill(R.clean(R.SETS[Number(b.dataset.set)][1])); draw(); }
        if ('on' in b.dataset) act(async () => { team = await LTC.cloud.team({ op: 'set', user, active: !old.active }); }, old.active ? `${old.name} 계정을 멈췄습니다. 1분 안에 그 컴퓨터에서 자료가 지워집니다.` : `${old.name} 계정을 다시 쓸 수 있습니다.`);
        if ('free' in b.dataset) act(async () => { await LTC.cloud.member({ op: 'unlock', user }); locks = locks.filter((x) => x.user !== user); }, `${old.name} 계정의 잠김을 풀었습니다. 바로 로그인할 수 있습니다.`);
        if ('pw' in b.dataset) act(async () => { const r = await LTC.cloud.member({ op: 'reset', user }); locks = locks.filter((x) => x.user !== user); await after(dlg); showPw(old.name, R.idOf(old.login), r.password); });
      });
      form.addEventListener('submit', () => {
        const s = store.data.staff.find((x) => x.id === el('staff').value), p = now(); if (!s) { toast('직원을 골라 주세요.'); el('staff').focus(); return; }
        if (!R.MENUS.some(([k]) => p[k])) { toast('메뉴를 하나 이상 열어 주세요.'); return; }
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
