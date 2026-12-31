/* 체험 페이지 접속 기록: 다른 센터가 체험 페이지에 들어온 때와 실제로 쓴 시간. 대표 계정으로 로그인했을 때만 서버가 내어 준다 */
(() => {
  const LTC = window.LTC, K = LTC.kit, SITE = 'https://linkingheart-project.github.io/maeumieum-trial/';
  const { app, bar, esc, start, render, empty } = LTC.ui, { click } = K, p2 = (n) => String(n).padStart(2, '0'), DASH = '<span class="mut">–</span>';
  const f = { when: '', on: '' }, { box, line } = K.filters(f);
  let got = null, error = '', loading = false;
  const day = (t) => { const d = new Date(t); return `${d.getFullYear()}.${p2(d.getMonth() + 1)}.${p2(d.getDate())}`; }, clock = (t) => { const d = new Date(t); return `${p2(d.getHours())}:${p2(d.getMinutes())}`; }, at = (t) => `${day(t)} ${clock(t)}`;
  const span = (sec) => { const m = Math.round((sec || 0) / 60), h = Math.floor(m / 60); return !sec ? '0분' : m < 1 ? '1분 안쪽' : `${h ? `${h}시간 ` : ''}${m % 60 || !h ? `${m % 60}분` : ''}`.trim(); };
  const stateOf = (x) => (got.now >= x.end ? 'over' : got.now - x.last < 600000 ? 'on' : 'left'), STATE = { on: '쓰는 중', left: '시간 남음', over: '4시간 끝남' }, visits = (x) => (x.v.length ? x.v : [[x.start, x.last, x.use || 0]]);
  const ready = () => { const s = LTC.cloud && LTC.cloud.state; return !!(s && s.on && !s.member); };
  async function load() { if (loading || !ready()) return; loading = true; error = ''; try { got = await LTC.cloud.trial({ act: 'list' }); } catch (e) { error = e.message || '서버에 닿지 못했습니다.'; } loading = false; if (!document.querySelector('dialog[open]')) render(); }
  const list = () => { const today = day(got.now); return got.rows.map((x, i) => Object.assign({ i, no: got.total - i }, x)).filter((x) => (!f.when || (f.when === 'day' ? day(x.start) === today : got.now - x.start < 7 * 86400000)) && (!f.on || stateOf(x) === f.on)); };

  function view() {
    if (!ready()) return empty('대표 계정으로 로그인하면 체험 페이지 접속 기록을 볼 수 있습니다.', '<a class="btn main" href="settings.html#cloud">로그인하기</a>');
    if (!got) return error ? empty(esc(error), '<button type="button" class="btn main" id="tl-again">다시 불러오기</button>') : '<p class="hint">접속 기록을 불러오는 중입니다.</p>';
    const rows = list(), timed = rows.filter((x) => x.use !== undefined), sum = timed.reduce((n, x) => n + x.use, 0);
    return `${line(`${box('when', '기간', [['', '전체'], ['day', '오늘'], ['week', '최근 7일']])}${box('on', '상태', [['', '전체'], ['on', '쓰는 중'], ['left', '시간 남음'], ['over', '4시간 끝남']])}`, `${rows.length}대 · 평균 사용 ${span(timed.length ? sum / timed.length : 0)}`)}
      ${K.table(['처음 들어온 때', '기기', '브라우저', '사용한 시간', '접속 횟수', '지피티', '마지막 사용', '상태'], rows.map((x) => `<tr>${click(`vis=${x.i}`, `<b>${at(x.start)}</b>`)}<td class="nw">${esc(x.form)} <span class="mut">${esc(x.os)}</span></td><td class="nw">${esc(x.browser)}</td><td class="r nw">${x.use === undefined ? DASH : `<b>${span(x.use)}</b>`}</td><td class="r nw">${visits(x).length}번</td><td class="r nw">${x.ai ? `${x.ai}번` : DASH}</td><td class="nw">${at(x.last)}</td><td class="nw">${STATE[stateOf(x)]}</td></tr>`),
      { cls: 'od tl1', none: got.rows.length ? '고른 조건에 맞는 접속이 없습니다.' : '아직 체험 페이지에 들어온 기기가 없습니다.', hint: `칸을 누르면 들어온 때마다 쓴 시간이 나옵니다. 사용한 시간은 화면을 보며 누르거나 움직인 시간이고, 최대 5분 늦게 반영됩니다. 이름과 접속 주소는 남기지 않아 어느 센터인지는 알 수 없습니다.${got.total > got.rows.length ? ` 최근 ${got.rows.length}대까지 보여 줍니다.` : ''}` })}`;
  }
  function open(i) {
    const x = got.rows[i]; if (!x) return;
    K.win(`${at(x.start)}에 들어온 ${x.form}`, `<p class="hint">${esc(x.os)} · ${esc(x.browser)} · 사용한 시간 ${x.use === undefined ? '기록 전' : span(x.use)} · ${clock(x.end)}까지 사용 가능</p>
      ${K.table(['들어온 때', '마지막 사용', '사용한 시간'], visits(x).map(([a, z, u]) => `<tr><td class="nw">${at(a)}</td><td class="nw">${day(a) === day(z) ? clock(z) : at(z)}</td><td class="r nw">${x.use === undefined ? DASH : span(u)}</td></tr>`), { cls: 'od' })}`);
  }
  K.clicks({ vis: (i) => open(Number(i)) }, { 'tl-load': load, 'tl-again': () => { error = ''; load(); render(); } });
  document.body.insertAdjacentHTML('beforeend', K.DIALOG);
  start(() => { app.innerHTML = bar('체험 페이지 접속 기록', `<a class="btn" href="${SITE}" target="_blank" rel="noopener">체험 페이지 열기</a>${ready() && got ? '<button type="button" class="btn main" id="tl-load">새로고침</button>' : ''}`) + view(); });
  if (LTC.cloud) { load(); LTC.cloud.onChange(() => { if (ready() && !got && !error) load(); }); }
})();
