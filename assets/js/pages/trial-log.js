/* 체험 페이지 접속 기록: 다른 센터가 체험 페이지에 들어온 때와 실제로 쓴 시간. 대표 계정으로 로그인했을 때만 서버가 내어 준다 */
(() => {
  const LTC = window.LTC, K = LTC.kit, SITE = 'https://linkingheart-project.github.io/maeumieum-trial/';
  const { app, bar, esc, start, render, empty } = LTC.ui, { click } = K, p2 = (n) => String(n).padStart(2, '0'), DASH = '<span class="mut">–</span>';
  const f = { what: '', when: '', on: '' }, { box, line } = K.filters(f);
  let got = null, error = '', loading = false;
  const day = (t) => { const d = new Date(t); return `${d.getFullYear()}.${p2(d.getMonth() + 1)}.${p2(d.getDate())}`; }, clock = (t) => { const d = new Date(t); return `${p2(d.getHours())}:${p2(d.getMinutes())}`; }, at = (t) => `${day(t)} ${clock(t)}`;
  const span = (sec) => { const m = Math.round((sec || 0) / 60), h = Math.floor(m / 60); return !sec ? '0분' : m < 1 ? '1분 안쪽' : `${h ? `${h}시간 ` : ''}${m % 60 || !h ? `${m % 60}분` : ''}`.trim(); };
  const stateOf = (x) => (x.free && got.now - x.last >= 600000 ? 'free' : x.again && got.now >= x.end ? 'again' : got.now >= x.end ? 'over' : got.now - x.last < 600000 ? 'on' : 'left'), STATE = { on: '쓰는 중', left: '시간 남음', over: '24시간 끝남', free: '무제한', again: '다시 쓸 수 있음' }, visits = (x) => (x.v.length ? x.v : [[x.start, x.last, x.use || 0]]);
  const ready = () => { const s = LTC.cloud && LTC.cloud.state; return !!(s && s.on && !s.member); };
  async function load() { if (loading || !ready()) return; loading = true; error = ''; try { got = await LTC.cloud.trial({ act: 'list' }); } catch (e) { error = e.message || '서버에 닿지 못했습니다.'; } loading = false; if (!document.querySelector('dialog[open]')) render(); }
  const list = () => { const today = day(got.now); return got.rows.map((x, i) => Object.assign({ i, no: got.total - i }, x)).filter((x) => (!f.when || (f.when === 'day' ? day(x.start) === today : got.now - x.start < 7 * 86400000)) && (!f.on || stateOf(x) === f.on)); };

  /* 이 컴퓨터만 시간 제한 없이: 체험 페이지가 이 브라우저에 남긴 번호를 대표 계정으로 등록한다 */
  const MY = 'mie-trial', mine = (v) => { try { if (v) localStorage.setItem(MY, JSON.stringify(v)); return JSON.parse(localStorage.getItem(MY)) || {}; } catch (e) { return {}; } }, isFree = () => { const s = mine(); return !!s.id && (!!s.free || s.end - Date.now() > 31536e6); };
  async function free(on) {
    try { const r = await LTC.cloud.trial({ act: 'free', id: mine().id, on }), was = mine(), known = was.id === r.id && was.end;
      mine(Object.assign({ id: r.id, free: r.free }, known ? { end: r.end, gap: r.now - Date.now(), at: Date.now() } : {})); LTC.ui.toast(r.free ? '이 컴퓨터에서는 체험 페이지를 시간 제한 없이 씁니다.' : '이 컴퓨터도 24시간까지만 쓰도록 되돌렸습니다.'); await load(); } catch (e) { LTC.ui.toast(e.message || '등록하지 못했습니다. 다시 눌러 주세요.'); }
  }
  /* 전체 리셋: 모든 기기가 다시 들어올 때 24시간을 새로 쓴다 */
  async function reset() {
    if (!(await LTC.ui.ask('모든 기기의 체험 시간을 리셋할까요? 24시간이 끝난 기기도 다시 들어오면 새로 24시간을 씁니다. 접속 기록과 베타테스터 신청은 그대로 둡니다.'))) return;
    try { await LTC.cloud.trial({ act: 'reset' }); LTC.ui.toast('모든 기기의 체험 시간을 리셋했습니다.'); await load(); } catch (e) { LTC.ui.toast(e.message || '리셋하지 못했습니다. 다시 눌러 주세요.'); }
  }
  function view() {
    if (!ready()) return empty('대표 계정으로 로그인하면 체험 페이지 접속 기록을 볼 수 있습니다.', '<a class="btn main" href="settings.html#cloud">로그인하기</a>');
    if (!got) return error ? empty(esc(error), '<button type="button" class="btn main" id="tl-again">다시 불러오기</button>') : '<p class="hint">접속 기록을 불러오는 중입니다.</p>';
    const what = box('what', '보기', [['', '접속 기록'], ['beta', `베타테스터 신청 ${(got.beta || []).length}`]]); if (f.what) return beta(what);
    const rows = list(), timed = rows.filter((x) => x.use !== undefined), sum = timed.reduce((n, x) => n + x.use, 0);
    return `${line(`${what}${box('when', '기간', [['', '전체'], ['day', '오늘'], ['week', '최근 7일']])}${box('on', '상태', [['', '전체'], ['on', '쓰는 중'], ['left', '시간 남음'], ['over', '24시간 끝남'], ['again', '다시 쓸 수 있음'], ['free', '무제한']])}`, `${rows.length}대 · 평균 사용 ${span(timed.length ? sum / timed.length : 0)}`)}
      ${K.table(['처음 들어온 때', '기기', '브라우저', '사용한 시간', '접속 횟수', '지피티', '마지막 사용', '상태'], rows.map((x) => `<tr>${click(`vis=${x.i}`, `<b>${at(x.start)}</b>`)}<td class="nw">${esc(x.form)} <span class="mut">${esc(x.os)}</span></td><td class="nw">${esc(x.browser)}</td><td class="r nw">${x.use === undefined ? DASH : `<b>${span(x.use)}</b>`}</td><td class="r nw">${visits(x).length}번</td><td class="r nw">${x.ai ? `${x.ai}번` : DASH}</td><td class="nw">${at(x.last)}</td><td class="nw">${STATE[stateOf(x)]}</td></tr>`),
      { cls: 'od tl1', none: got.rows.length ? '고른 조건에 맞는 접속이 없습니다.' : '아직 체험 페이지에 들어온 기기가 없습니다.', hint: `칸을 누르면 들어온 때마다 쓴 시간이 나옵니다. 사용한 시간은 화면을 보며 누르거나 움직인 시간이고, 최대 5분 늦게 반영됩니다. 이름과 접속 주소는 남기지 않아 어느 센터인지는 알 수 없습니다.${got.total > got.rows.length ? ` 최근 ${got.rows.length}대까지 보여 줍니다.` : ''}` })}`;
  }
  /* 베타테스터 신청: 체험 페이지에서 받은 선착순 목록 */
  function beta(what) {
    const l = got.beta || [], seats = got.seats || 50, wait = l.filter((x) => !x.mailed).length;
    return `${line(what, `${l.length}곳 신청 · ${Math.max(0, seats - l.length)}자리 남음`)}${got.mail ? '' : '<p class="hint">메일을 보낼 아이디와 비밀번호가 아직 서버에 등록되지 않았습니다. 등록하면 그동안 들어온 신청도 메일로 보냅니다.</p>'}
      ${K.table(['번호', '신청한 때', '기관명', '주소', '이메일', '연락처', '수급자 수', '메일'], l.map((x) => `<tr><td class="r nw">${x.no}</td><td class="nw">${at(x.at)}</td>${click(`join=${x.no}`, `<b>${esc(x.org)}</b>`)}<td>${esc(x.addr)}</td><td class="nw">${esc(x.email)}</td><td class="nw">${esc(x.phone)}</td><td class="r nw">${Number(x.count)}명</td><td class="nw">${x.mailed ? '보냄' : '못 보냄'}</td></tr>`),
      { cls: 'od tl2', none: '아직 신청한 기관이 없습니다.', hint: `체험 페이지의 ‘베타테스터 모집’ 창에서 받은 신청입니다.${wait && got.mail ? ' 못 보낸 메일은 이 화면을 열 때마다 다시 보냅니다.' : ''}` })}`;
  }
  function openBeta(no) {
    const x = (got.beta || []).find((y) => y.no === no); if (!x) return;
    K.win(x.org, `<table class="nt-g"><tbody>${[['신청한 때', at(x.at)], ['주소', x.addr], ['이메일', x.email], ['연락처', x.phone], ['현재 수급자 수', `${Number(x.count)}명`], ['개인정보 동의', at(x.agree)], ['메일', x.mailed ? '보냄' : '못 보냄']].map(([k, v]) => `<tr><th scope="row" class="tl-k">${k}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table>`,
      `<button type="button" class="btn danger" data-gone="${x.no}">신청 지우기</button>`);
  }
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-gone]'); if (!b) return; const x = (got.beta || []).find((y) => y.no === Number(b.dataset.gone)); if (!x) return;
    if (!(await LTC.links.ask({ title: `${x.org}의 베타테스터 신청을 지울까요?`, note: '기관명과 연락처가 서버에서 지워지고 되돌릴 수 없습니다. 빈자리는 다음 신청이 채웁니다.' }))) return;
    try { await LTC.cloud.trial({ act: 'beta-del', no: x.no, email: x.email }); document.querySelectorAll('dialog[open]').forEach((d) => d.close()); LTC.ui.toast('신청을 지웠습니다.'); await load(); } catch (er) { LTC.ui.toast(er.message || '지우지 못했습니다.'); }
  });
  function open(i) {
    const x = got.rows[i]; if (!x) return;
    K.win(`${at(x.start)}에 들어온 ${x.form}`, `<p class="hint">${esc(x.os)} · ${esc(x.browser)} · 사용한 시간 ${x.use === undefined ? '기록 전' : span(x.use)} · ${x.free ? '시간 제한 없음' : x.again ? '다시 들어오면 새로 24시간 사용 가능' : `${at(x.end)}까지 사용 가능`}</p>
      ${K.table(['들어온 때', '마지막 사용', '사용한 시간'], visits(x).map(([a, z, u]) => `<tr><td class="nw">${at(a)}</td><td class="nw">${day(a) === day(z) ? clock(z) : at(z)}</td><td class="r nw">${x.use === undefined ? DASH : span(u)}</td></tr>`), { cls: 'od' })}`);
  }
  K.clicks({ vis: (i) => open(Number(i)), join: (n) => openBeta(Number(n)) }, { 'tl-load': load, 'tl-reset': reset, 'tl-free': () => free(!isFree()), 'tl-again': () => { error = ''; load(); render(); } });
  document.body.insertAdjacentHTML('beforeend', K.DIALOG);
  start(() => { app.innerHTML = bar('체험 페이지 접속 기록', `<a class="btn" href="${SITE}" target="_blank" rel="noopener">체험 페이지 열기</a>${ready() && got ? `<button type="button" class="btn up" id="tl-reset">전체 시간 리셋</button><button type="button" class="btn up" id="tl-free">${isFree() ? '이 컴퓨터 무제한 끄기' : '이 컴퓨터 무제한으로 쓰기'}</button>` : ''}${ready() && got ? '<button type="button" class="btn main" id="tl-load">새로고침</button>' : ''}`) + view(); });
  if (LTC.cloud) { load(); LTC.cloud.onChange(() => { if (ready() && !got && !error) load(); }); }
})();
