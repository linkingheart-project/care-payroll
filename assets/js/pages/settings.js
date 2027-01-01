/* 설정·백업: 기관 정보, 연도별 기준값, 자료 백업 */
(() => {
  const LTC = window.LTC, { store, num, fmt, YEARS, SERVICES, GRADES } = LTC;
  const { app, bar, esc, start, render, renderRail, select, number, toast, download } = LTC.ui;
  let year = null;

  const cloud = LTC.cloud;
  const when = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' }); };
  let cloudNote = '', half = null;   // half: 비밀번호까지 맞아 여섯 자리 번호를 기다리는 로그인
  // 저절로 로그아웃해 이 화면으로 온 까닭
  if (cloud && cloud.came && cloud.came.why === 'idle' && !cloud.state.on) cloudNote = { text: '두 시간 동안 쓰지 않아 자동으로 로그아웃했습니다. 자료는 서버에 그대로 있습니다.' };
  /* 로그인할 때 고른 것(아이디 기억하기, 로그인 상태 유지)은 이 컴퓨터에만 적는다. 비밀번호는 적지 않고 브라우저의 비밀번호 저장에 맡긴다 */
  const PREF = 'ltc-pay.cloud.id', pref = () => { try { return JSON.parse(localStorage.getItem(PREF)) || {}; } catch (e) { return {}; } };
  const keepPref = (p) => { try { localStorage.setItem(PREF, JSON.stringify(p)); } catch (e) { /* 무시 */ } };
  async function keepLogin(id, pw, mem, stay) {
    keepPref(mem ? { id, mem: 1, stay: stay ? 1 : 0 } : { stay: stay ? 1 : 0 });
    try { if (mem && window.PasswordCredential) await navigator.credentials.store(new window.PasswordCredential({ id, password: pw, name: '마음이음' })); else if (!mem && navigator.credentials && navigator.credentials.preventSilentAccess) await navigator.credentials.preventSilentAccess(); } catch (e) { /* 브라우저가 저장하지 않아도 로그인은 된다 */ }
  }
  let asked = false;
  async function fillLogin() {
    const id = document.getElementById('cloud-email'), pw = document.getElementById('cloud-pw'); if (!id || asked || !pref().mem) return; asked = true;
    try { const c = window.PasswordCredential && await navigator.credentials.get({ password: true, mediation: 'silent' }), b = document.getElementById('cloud-pw'); if (c && c.password && b && !b.value && document.getElementById('cloud-email').value === c.id) b.value = c.password; } catch (e) { /* 직접 넣으면 된다 */ }
  }
  const stayBox = (on) => `<label class="k"><input type="checkbox" id="cloud-stay"${on ? ' checked' : ''}><span>로그인 상태 유지<span class="hint">체크하지 않으면 두 시간 동안 쓰지 않을 때 로그아웃합니다.</span></span></label>`;
  function cloudBox() {
    if (!cloud) return '';
    const c = cloud.state;
    const note = cloudNote ? `<p class="notice${cloudNote.bad ? ' error' : ''}" role="status">${esc(cloudNote.text)}</p>` : '';
    if (c.on && c.member) {
      return `<h2 id="cloud">내 계정</h2>
      <p><strong>${esc(c.member.name)}</strong> (${esc(LTC.roles.idOf(c.email))}) 계정으로 로그인했습니다. 고칠 때마다 서버에 저장합니다.</p>${note}${c.error ? `<p class="notice error">${esc(c.error)}</p>` : ''}
      ${c.member.fresh ? '<p class="notice">처음 받은 비밀번호를 나만 아는 것으로 바꿔 주세요.</p>' : ''}
      <form id="cloud-pwform" class="cloudform"><p class="hint">4자 이상이면 됩니다. 영문·숫자·기호를 섞지 않아도 됩니다.</p><label class="f"><span>새 비밀번호</span><input type="password" id="cloud-new" autocomplete="new-password" required minlength="4"></label><label class="f"><span>새 비밀번호 한 번 더</span><input type="password" id="cloud-new2" autocomplete="new-password" required minlength="4"></label>
      <div class="actions"><button type="submit" class="btn main">비밀번호 바꾸기</button><button type="button" class="btn" id="cloud-out">로그아웃</button></div></form>
      ${stayBox(c.stay)}
      <h2>내가 볼 수 있는 메뉴</h2><table class="ac-mine"><tbody>${LTC.roles.MENUS.map(([k, l], i) => `<tr><th scope="row">${l}</th><td>${LTC.roles.LEVELS[c.member.perm[k] || 0]}</td><td class="l">${LTC.ui.pages[i].items.filter((x) => Array.isArray(x) && !['entry', 'carefor', 'access', 'settings'].includes(x[0]) && LTC.ui.lvl(x[0]) < (c.member.perm[k] || 0)).map((x) => `${esc(x[1])}: ${LTC.roles.LEVELS[LTC.ui.lvl(x[0])]}`).join(', ')}</td></tr>`).join('')}</tbody></table>
      <p class="hint">다른 메뉴가 필요하면 기관 대표에게 말씀해 주세요. 로그아웃하면 이 컴퓨터에 받아 둔 자료가 지워집니다.</p>`;
    }
    if (!c.on && half) return `<h2 id="cloud">인증번호</h2><p>${esc(half.email)} 계정의 비밀번호가 맞습니다. 등록한 기기의 인증 앱에 보이는 여섯 자리 번호를 넣어 주세요.</p>${note}
      <form id="cloud-codeform" class="cloudform"><label class="f"><span>여섯 자리 번호</span><input type="text" id="cloud-code" class="two-c" inputmode="numeric" autocomplete="one-time-code" maxlength="7" required></label>
      <div class="actions"><button type="submit" class="btn main" id="cloud-in">로그인</button><button type="button" class="btn" id="cloud-back">처음으로</button></div></form>
      <ul class="two-l"><li>번호는 30초마다 바뀝니다.</li><li>휴대폰이 없으면 함께 등록한 다른 기기의 번호를 넣어도 됩니다.</li></ul>`;
    if (!c.on) {
      return `<h2 id="cloud">서버 저장</h2>
      <p>로그인하면 자료를 서버에도 저장합니다. 다른 컴퓨터나 휴대폰에서 같은 계정으로 로그인하면 이어서 쓸 수 있습니다. 자료는 로그인한 본인만 볼 수 있습니다.</p>
      ${c.expired ? '<p class="notice error">서버 로그인이 끝났습니다. 다시 로그인하세요. 자료는 이 기기에 그대로 있습니다.</p>' : ''}${note}
      <form id="cloud-form" class="cloudform"><label class="f"><span>아이디 또는 이메일</span><input type="text" id="cloud-email" autocomplete="username" autocapitalize="none" spellcheck="false" required value="${esc(pref().id || LTC.roles.idOf(c.email))}"></label>
      <label class="f"><span>비밀번호</span><input type="password" id="cloud-pw" autocomplete="current-password" required minlength="4"></label>
      <label class="k"><input type="checkbox" id="cloud-mem"${pref().mem ? ' checked' : ''}><span>아이디·비밀번호 기억하기<span class="hint">브라우저가 저장할지 물으면 ‘저장’을 누르세요.</span></span></label>
      ${stayBox(pref().stay)}
      <div class="actions"><button type="submit" class="btn main" id="cloud-in">로그인</button></div></form>
      <p class="hint" style="margin-top:10px">서버에는 직원 급여와 수급자 정보가 올라갑니다. 여러 사람이 쓰는 컴퓨터에서는 두 칸 모두 체크하지 마세요. 직원 계정은 4자 이상, 대표 계정은 8자 이상입니다.</p>`;
    }
    const pending = c.pending ? `<p class="notice error">서버에 있는 자료와 이 기기의 자료가 서로 다릅니다. 어느 쪽을 쓸지 고르세요. 고르기 전에는 서버에 저장하지 않습니다. 걱정되면 먼저 아래에서 백업 파일을 받아 두세요.</p>
      <div class="actions"><button type="button" class="btn main" id="cloud-pull">서버 자료 불러오기</button><button type="button" class="btn" id="cloud-push">이 기기 자료를 서버에 올리기</button></div>` : '';
    const b = cloud.backup;
    const kept = b ? `<p class="notice">자료가 서로 달라 더 나중에 고친 쪽으로 맞췄습니다. 덮인 자료(${b.from === 'server' ? '서버에 있던 것' : '이 기기에 있던 것'}${b.at ? ', ' + esc(when(b.at)) : ''})는 이 브라우저에 보관해 두었습니다.</p>
      <div class="actions" style="margin-bottom:14px"><button type="button" class="btn" id="cloud-restore">보관한 자료로 되돌리기</button><button type="button" class="btn" id="cloud-drop">보관한 자료 지우기</button></div>` : '';
    const status = c.pending ? '' : c.error ? `<p class="notice error">${esc(c.error)}</p>`
      : `<p>${c.at ? `서버에 마지막으로 저장한 때: <strong>${esc(when(c.at))}</strong>` : '아직 서버에 저장한 자료가 없습니다.'}${c.dirty ? ' · 올리지 못한 변경이 있습니다.' : ''}${store.data.sample ? ' · 예시 자료는 서버에 올리지 않습니다.' : ''}</p>`;
    return `<h2 id="cloud">서버 저장</h2>
      <p><strong>${esc(c.email)}</strong> 계정으로 로그인했습니다. 고칠 때마다 서버에 저장하고, 다른 기기에서 고친 것은 1분 안에 알아서 불러옵니다.</p>${note}${pending}${kept}${status}
      <div class="actions">${c.pending ? '' : '<button type="button" class="btn main" id="cloud-save">지금 서버에 저장</button><button type="button" class="btn" id="cloud-pull">서버 자료 불러오기</button>'}<button type="button" class="btn" id="cloud-out">로그아웃</button></div>${stayBox(c.stay)}<p class="hint">로그아웃하면 서버에 다 올라간 것을 확인한 뒤 이 컴퓨터에 받아 둔 자료를 지웁니다.</p>${LTC.twoUI ? LTC.twoUI.box() : ''}${aiBox()}`;
  }
  /* 자동작성의 지피티 연결: 동의서 문구를 확인한 날과 이번 달 쓴 횟수 */
  let ai = null;
  function aiBox() {
    if (!cloud.memo || store.data.sample || window.LTC_PRACTICE_ON) return ''; const ok = store.data.org.aiOk;
    if (!ai) { ai = {}; cloud.memo({ action: 'status' }).then((r) => { ai = r; render(); }).catch((e) => { ai = { error: e.message }; render(); }); }
    return `<h2 id="ai">지피티 연결</h2><p>자동작성 창의 ‘메모 한 번에 넣기’에서 메모를 항목별로 나누는 데만 씁니다. 이름·번호·주소는 가리고 보냅니다.</p>
      <p>${ai.error ? `<span class="neg">${esc(ai.error)}</span>` : ai.limit ? `${ai.ready ? '연결됨' : '<span class="neg">서버에 열쇠가 등록되지 않았습니다</span>'} · 이번 달 ${ai.n}번 씀 (한 달 ${ai.limit}번까지)` : '연결을 확인하는 중입니다.'}</p>
      <p>${ok ? `동의서 문구 확인: ${esc(String(ok.at).replace(/-/g, '.'))} <button type="button" class="btn small" id="ai-stop">그만 쓰기</button>` : '동의서 문구 확인: 아직 안 함. 처음 쓸 때 확인 창이 나옵니다.'}</p>`;
  }
  if (cloud) cloud.onChange(() => { const a = document.activeElement; if (!(a && a.closest && a.closest('#cloud-form'))) render(); });

  const get = (obj, path) => path.split('.').reduce((o, k) => (o === undefined || o === null ? undefined : o[k]), obj);
  function setOverride(path, value) {
    const all = store.data.rateOverrides;
    const root = (all[year] = all[year] || {});
    const keys = path.split('.');
    let at = root;
    keys.slice(0, -1).forEach((k) => { at = at[k] = at[k] || {}; });
    const last = keys[keys.length - 1];
    if (value === null || value === get(YEARS[year], path)) delete at[last]; else at[last] = value;
    (function prune(o) {
      Object.keys(o).forEach((k) => { if (o[k] && typeof o[k] === 'object') { prune(o[k]); if (!Object.keys(o[k]).length) delete o[k]; } });
    })(all);
  }

  // 기준값 입력칸. 기본값과 다르면 원래 값을 함께 보여 준다
  function rate(path, label) {
    const base = get(YEARS[year], path);
    const own = get(store.data.rateOverrides[year] || {}, path);
    return `<label class="f">${label}${number(own === undefined ? base : own, { 'data-rate': path, 'data-key': 'r-' + path, zero: true })}${own === undefined ? '' : `<span class="hint neg">기본값 ${fmt(base)}</span>`}</label>`;
  }
  function rateCell(path, label) {
    const base = get(YEARS[year], path);
    const own = get(store.data.rateOverrides[year] || {}, path);
    return `<td class="w3">${number(own === undefined ? base : own, { 'data-rate': path, 'data-key': 'r-' + path, 'aria-label': label, zero: true })}${own === undefined ? '' : `<span class="sub neg r">기본 ${fmt(base)}</span>`}</td>`;
  }

  function priceTables() {
    const grades = GRADES.map((g) => `<th scope="col" class="r">${g.label}</th>`).join('');
    const line = (title, path) => `<tr><th scope="row" class="nw">${title}</th>${GRADES.map((g) => rateCell(`${path}.${g.id}`, `${title} ${g.label}`)).join('')}</tr>`;
    return `
      <h3>월 한도액과 하루 단위 수가(원)</h3>
      <div class="scroll"><table data-sort-keep><thead><tr><th scope="col">구분</th>${grades}</tr></thead><tbody>
        ${line('재가 월 한도액', 'limit')}
        ${SERVICES.day.codes.map((c) => line('주야간 ' + c.label, 'day.' + c.id)).join('')}
        ${line('단기보호 1일', 'short.d')}${line('노인요양시설 1일', 'home.d')}${line('공동생활가정 1일', 'group.d')}
      </tbody></table></div>
      <h3>방문요양 1회 수가(원)</h3>
      <div class="grid">${SERVICES.care.codes.filter((c) => Number(c.id) <= 240).map((c) => rate('care.' + c.id, c.label)).join('')}</div>
      <h3>방문목욕, 방문간호 1회 수가(원)</h3>
      <div class="grid">${SERVICES.bath.codes.map((c) => rate('bath.' + c.id, '목욕, ' + c.label)).join('')}${SERVICES.nurse.codes.map((c) => rate('nurse.' + c.id, '간호, ' + c.label)).join('')}</div>
      <h3>가산</h3>
      <div class="grid">${rate('add.sunday', '방문 일요일(%)')}${rate('add.holiday', '방문요양 유급휴일(%)')}${rate('add.nurseHoliday', '방문간호 유급휴일(%)')}${rate('add.night', '방문 22~06시(%)')}${rate('add.dayHoliday', '주야간 공휴일(%)')}${rate('add.dayEvening', '주야간 18~22시(%)')}${rate('add.nurseVisit', '간호사 방문당(원)')}</div>
      <h3>인건비 지출비율 기준(%)</h3>
      <div class="grid">${Object.keys(YEARS[year].laborRatio).map((k) => rate('laborRatio.' + k, SERVICES[k].label)).join('')}</div>`;
  }

  /* 디자인 설정: 색상표 위에서 마우스를 움직이면 이 화면 전체가 그 색으로 바뀌고, 누르면 정해진다. 저장을 눌러야 모든 화면에 쓴다 */
  const L = LTC.ui.looks, CW = 440, CH = 170, GRAY = 84;
  const THEMES = [['파랑', L.MAIN, L.GROUND, L.BAR], ['하늘', '#6cb4ee', '#f1f7fc', '#8cc4ef'], ['민트', '#5cc9b1', '#f0f9f7', '#86d5c4'], ['새싹', '#8fce6a', '#f4f9f0', '#a9d88c'], ['라벤더', '#a594ec', '#f5f3fd', '#b9acf0'], ['벚꽃', '#f39bb2', '#fdf4f6', '#f4b0c2'], ['살구', '#f8b06a', '#fdf6ef', '#f7c08b'],
    ['바다', '#0f7f9a', '#eff6f8', '#7dbdd0'], ['숲', '#2f8557', '#f1f6f2', '#8cc49f'], ['보라', '#7252c4', '#f5f3fa', '#ae9ade'], ['장미', '#c2456a', '#faf3f5', '#e09ab0'], ['먹', '#51617a', '#f3f4f6', '#a3adbb']];
  const COLORS = [['main', '대표 색', '고른 메뉴, 단추, 표 머리에 쓰는 색입니다. 밝은 색을 고르면 그 위의 글자는 저절로 진해집니다.'], ['bg', '바탕 색', '메뉴와 상자 뒤에 깔리는 색입니다.'], ['bar', '스크롤 색', '마우스를 올렸을 때의 색입니다.']];
  const OPTS = [['round', '모서리', [['sharp', '각지게'], ['', '보통'], ['round', '둥글게']]], ['row', '표 줄 높이', [['', '보통'], ['wide', '넉넉하게']]], ['thick', '스크롤 굵기', [['thin', '가늘게'], ['', '보통'], ['thick', '굵게']]], ['rest', '평소 스크롤', [['', '연하게 보이기'], ['hide', '숨기기']]]];
  const SIZES = [['zoom', '화면 크기', [[0, '자동'], [.9, '90%'], [.95, '95%'], [1, '100%'], [1.05, '105%'], [1.1, '110%']]], ['edge', '둘레 여백', [['narrow', '좁게'], ['', '보통'], ['wide', '넓게']]]];
  let look = null, colorOf = 'main', spots = {};
  // 가로는 색깔, 세로는 위가 연하고 아래가 진함, 오른쪽 끝으로 갈수록 색이 빠져 회색이 된다
  const hsl = (h, s, l) => { const a = s * Math.min(l, 1 - l), f = (n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return `#${f(0)}${f(8)}${f(4)}`; };
  const colorAt = (x, y, kind = colorOf) => { const t = Math.min(1, Math.max(0, y / CH)), H = Math.min(345, Math.max(0, x) / (CW - GRAY) * 345), f = Math.min(1, Math.max(0, (x - (CW - GRAY)) / (GRAY - 12))), g = (1 + Math.cos(Math.PI * f)) / 2; return kind === 'bg' ? hsl(H, g * .75, .985 - .075 * t) : hsl(H, g * (.9 - .12 * t), .9 - .5 * t); };
  const seg = (list) => list.map(([k, l, o]) => `<div class="dz-row"><span id="dz-${k}">${l}</span><div role="group" aria-labelledby="dz-${k}">${o.map(([v, t]) => `<button type="button" class="btn small" data-dz="${k}|${v}"${k === 'zoom' && v && window.innerWidth < 1240 * v ? ' disabled' : ''}>${t}</button>`).join('')}</div></div>`).join('');
  const designBox = () => `<div class="dz"><div class="dz-set">
      <h2>한 번에 고르기</h2>
      <div class="sb-ready" role="group" aria-label="한 번에 고르기">${THEMES.map(([l, m, b, s], i) => `<button type="button" class="btn small" data-theme="${i}"><i style="background:${m}"></i><i style="background:${s}"></i>${l}</button>`).join('')}</div>
      <h2>색 고르기</h2>
      <div class="dz-tabs" role="group" aria-label="바꿀 색">${COLORS.map(([k, l]) => `<button type="button" class="btn small" data-color="${k}"><i></i>${l}</button>`).join('')}</div>
      <p class="hint" id="dz-about"></p>
      <div class="sb-map"><canvas id="sb-map" width="${CW}" height="${CH}" tabindex="0" role="img" aria-label="색상표. 화살표 키로도 옮길 수 있습니다"></canvas><i id="sb-dot" hidden></i></div>
      <h2>모양</h2>${seg(OPTS)}
      <div class="dz-size"><h2>이 모니터에서 보이는 크기</h2>${seg(SIZES)}
      <p class="hint">110%처럼 크게 하면 스크롤이 생길 수 있습니다.</p></div>
    </div><div class="dz-see"><h2>보기</h2>
      <div class="dz-box" id="sb-demo"><div class="dz-bar"><button type="button" class="btn main" tabindex="-1">저장</button><button type="button" class="btn" tabindex="-1">인쇄</button><button type="button" class="btn up" tabindex="-1">자료 올리기</button></div>
        <div class="scroll sb-list" tabindex="0" aria-label="표와 스크롤 보기"><table data-sort-keep><thead><tr><th scope="col">순번</th><th scope="col">이름</th><th scope="col">할 일</th></tr></thead><tbody>${['강보리', '나들꽃', '도라지', '마루한', '바다솔', '사과향', '송나래', '오름별', '자작숲', '차오름', '파란샘', '하늘빛'].map((n, i) => `<tr><td class="c">${i + 1}</td><td class="c"><span class="link">${n}</span></td><td class="c">${['<b class="dz-do">쓰기</b>', '<b class="dz-ok">갖춤</b>', '<b class="dz-no">지남</b>'][i % 3]}</td></tr>`).join('')}</tbody></table></div></div>
      <p class="hint">할 일·갖춤·지남처럼 뜻이 있는 색과 인쇄물은 바뀌지 않습니다.</p>
      <div class="actions"><button type="button" class="btn main" id="dz-save">저장</button><button type="button" class="btn" id="dz-undo">저장 전으로</button><button type="button" class="btn" id="dz-first">처음 모양으로</button></div>
      <p class="hint" id="dz-state" role="status"></p></div></div>`;
  const first = () => ({ main: L.MAIN, bg: L.GROUND, bar: L.BAR, round: '', row: '', thick: '', rest: '', zoom: 0, edge: '' });
  let wait = 0; const see = (k) => { cancelAnimationFrame(wait); wait = requestAnimationFrame(() => L.put(k)); };   // 마우스를 따라 바뀌는 보기. 저장하지 않는다
  function designSync() {
    see(look); const was = JSON.stringify(L.now()) === JSON.stringify(look), dot = document.getElementById('sb-dot'), at = spots[colorOf];
    app.querySelectorAll('[data-dz]').forEach((b) => { const [k, v] = b.dataset.dz.split('|'); b.setAttribute('aria-pressed', String(String(look[k]) === v)); });
    app.querySelectorAll('[data-color]').forEach((b) => { b.setAttribute('aria-pressed', String(b.dataset.color === colorOf)); b.firstElementChild.style.background = look[b.dataset.color]; });
    app.querySelectorAll('[data-theme]').forEach((b) => { const t = THEMES[b.dataset.theme]; b.setAttribute('aria-pressed', String(t[1] === look.main && t[2] === look.bg && t[3] === look.bar)); });
    document.getElementById('dz-about').textContent = `${COLORS.find((x) => x[0] === colorOf)[2]} 마음에 드는 곳을 누르세요.`;
    dot.hidden = !at; if (at) { dot.style.left = `${at[0] / CW * 100}%`; dot.style.top = `${at[1] / CH * 100}%`; }
    document.getElementById('dz-save').disabled = was; document.getElementById('dz-undo').disabled = was; document.getElementById('dz-state').textContent = was ? '' : '아직 저장하지 않았습니다. 저장하면 모든 화면에 적용됩니다.';
  }
  function mapDraw() { const cv = document.getElementById('sb-map'), g = cv.getContext('2d'); for (let x = 0; x < CW; x += 2) for (let y = 0; y < CH; y += 2) { g.fillStyle = colorAt(x, y); g.fillRect(x, y, 2, 2); } }
  function pickAt(x, y) { spots[colorOf] = [x, y]; look[colorOf] = colorAt(x, y); designSync(); }
  function designStart() {
    if (part !== 'view') { if (look) { look = null; spots = {}; L.put(); } return; }
    if (!look) look = L.now(); const cv = document.getElementById('sb-map'); mapDraw();
    const at = (e) => { const r = cv.getBoundingClientRect(); return [Math.min(CW - 1, Math.max(0, (e.clientX - r.left) / r.width * CW)), Math.min(CH, Math.max(0, (e.clientY - r.top) / r.height * CH))]; };
    cv.onpointerdown = (e) => { cv.setPointerCapture(e.pointerId); pickAt(...at(e)); };
    cv.onpointermove = (e) => { const p = at(e); if (e.buttons) pickAt(...p); else see(Object.assign({}, look, { [colorOf]: colorAt(...p) })); };
    cv.onpointerleave = () => see(look);
    cv.onkeydown = (e) => { const d = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, -6], ArrowDown: [0, 6] }[e.key]; if (!d) return; e.preventDefault(); const [x, y] = spots[colorOf] || [CW / 2, CH / 2]; pickAt(Math.min(CW - 1, Math.max(0, x + d[0])), Math.min(CH, Math.max(0, y + d[1]))); };
    designSync();
  }
  function designClick(e) {
    const on = (a) => e.target.closest(`[data-${a}]`), t = on('theme'), c = on('color'), o = on('dz');
    if (t) { const [, main, bg, bar] = THEMES[t.dataset.theme]; Object.assign(look, { main, bg, bar }); spots = {}; designSync(); return true; }
    if (c) { colorOf = c.dataset.color; mapDraw(); designSync(); return true; }
    if (o) { const [k, v] = o.dataset.dz.split('|'); look[k] = k === 'zoom' ? Number(v) : v; designSync(); return true; }
    if (e.target.id === 'dz-save') { L.save(look); cancelAnimationFrame(wait); look = L.now(); designSync(); toast('디자인을 저장했습니다. 모든 화면에 적용됩니다.'); return true; }
    if (e.target.id === 'dz-undo') { look = L.now(); spots = {}; designSync(); return true; }
    if (e.target.id === 'dz-first') { look = first(); spots = {}; designSync(); return true; }
    return false;
  }
  let openPrices = false;
  const PARTS = [['org', '기관', '이름, 지급일, 직인'], ['pay', '급여 기준', '가산, 수당'], ['rate', '연도별 기준값', '요율, 수가, 한도액'], ['filing', '4대보험 신고', '신고서에 넣을 정보'], ['view', '디자인', '색, 모양, 크기'], ['login', '로그인', '서버 저장'], ['data', '백업', '백업 파일, 이력']];
  const partOf = () => { const h = location.hash.slice(1); return h === 'cloud' ? 'login' : PARTS.some((x) => x[0] === h) ? h : ''; };
  let part = partOf() || 'org';
  window.addEventListener('hashchange', () => { const h = partOf(); if (h && h !== part) { part = h; render(); } });
  app.addEventListener('click', (e) => { const b = e.target.closest('[data-goto]'); if (!b) return; part = b.dataset.goto; try { history.replaceState(null, '', `#${part}`); } catch (err) { /* 주소를 못 바꿔도 화면은 바뀐다 */ } render(); const m = document.querySelector('.st-main'); if (m) m.scrollTop = 0; });
  start(() => {
    if (LTC.ui.me()) { app.innerHTML = bar('내 계정') + cloudBox(); return; } // 직원 계정에는 기관 설정과 백업을 두지 않는다
    const { org } = store.data;
    if (!year) year = String(LTC.ratesFor(LTC.ui.ym, {}).year);
    const changed = Object.keys(store.data.rateOverrides[year] || {}).length > 0;
    const check = (f, label, hint) => `<label class="k"><input type="checkbox" data-org="${f}" data-key="o-${f}"${org[f] !== false ? ' checked' : ''}><span>${label}<span class="hint">${hint}</span></span></label>`;
    const text = (f, label) => `<label class="f">${label}<input type="text" data-org="${f}" data-key="o-${f}" value="${esc(org[f])}" autocomplete="off"></label>`;
    const sealBox = (key, label, use) => `<div class="stampbox">
        <div class="stamp-view">${org[key] ? `<img src="${esc(org[key])}" alt="등록한 ${label}">` : `<span>${label} 없음</span>`}</div>
        <div>
          <strong>${label}</strong>
          <p class="hint">${use} 흰 종이에 찍은 도장 사진(PNG, JPG)을 올리세요. 흰 바탕은 비쳐 보이게 처리합니다.</p>
          <label class="btn small">${label} 사진 고르기<input type="file" data-seal="${key}" accept="image/png,image/jpeg" hidden></label>
          ${org[key] ? `<button type="button" class="btn small" data-seal-del="${key}">${label} 지우기</button>` : ''}
        </div>
      </div>`;
    const Y = YEARS[year];
    app.innerHTML = `
      ${bar('설정·백업')}
      <div class="st-two"><nav class="st-nav no-print" aria-label="설정 묶음">${PARTS.map(([k, l, d]) => `<button type="button" data-goto="${k}" aria-pressed="${part === k}">${l}<small>${d}</small></button>`).join('')}</nav><div class="st-main">
      <section data-part="org"${part === 'org' ? '' : ' hidden'}>
      <h2>기관</h2>
      <div class="grid narrow">
        <label class="f">기관 이름<input type="text" data-org="name" data-key="o-name" value="${esc(org.name)}"></label>
        <label class="f">급여 지급일<input type="text" data-org="payday" data-key="o-payday" value="${esc(org.payday)}"><span class="hint">예: 다음 달 10일</span></label>
      </div>
      <h2 style="margin-top:22px">직인과 인장</h2>
      ${sealBox('stamp', '직인', '임금명세서 아래에 기관 이름과 함께 찍힙니다.')}
      ${sealBox('ownerSeal', '대표자 인장', '근로계약서의 사업주 대표자 (서명 또는 인) 자리에 찍힙니다.')}
      </section>
      <section data-part="pay"${part === 'pay' ? '' : ' hidden'}>
      <p class="hint">마감한 달은 여기서 값을 바꿔도 금액이 변하지 않습니다.</p>
      <h2>급여 기준</h2>
      <div class="st-chk">
        ${check('five', '상시근로자 5인 이상 사업장', '연장·야간·휴일근로에 50% 가산수당을 줍니다. 끄면 가산 없이 계산합니다.')}
        ${check('sundayPremium', '일요일 방문을 휴일근로로 계산', '주휴일이 일요일인 기관에 맞습니다. 다른 요일을 주휴일로 정했다면 끄세요.')}
        ${check('holidayPay', '공휴일에 일한 시급제 직원에게 유급휴일수당도 지급', '공휴일은 쉬어도 유급이라, 일한 몫 1.5배에 유급휴일분 1배를 더해 2.5배가 됩니다. 근로계약에서 공휴일을 근무일이 아닌 날로 정했다면 끄세요.')}
        ${check('eiSupport', '가족요양·방문목욕 직원의 고용보험료를 센터가 지원', '직원이 낼 고용보험료만큼을 ‘고용보험료 지원’ 수당으로 자동으로 넣습니다. 다른 수당처럼 세금과 4대보험을 매기는 과세 급여로 계산합니다. 다른 서비스도 한 직원은 가족요양·방문목욕으로 번 몫만큼만 넣습니다.')}
      </div>
      <div class="grid narrow" style="margin-top:14px">
        <label class="f">1년 이상 일반요양 근속수당 (1시간에)<input type="text" inputmode="numeric" data-org="tenurePay" data-key="o-tenurePay" value="${esc(org.tenurePay === undefined ? 500 : org.tenurePay)}"><span class="hint">입사한 지 1년이 지난 직원이 일반요양을 한 시간마다 자동으로 더합니다. 0을 넣으면 주지 않습니다.</span></label>
      </div>

      </section>
      <section data-part="rate"${part === 'rate' ? '' : ' hidden'}>
      <h2>연도별 기준값</h2>
      <div class="head" style="margin-bottom:14px"><div style="width:140px">${select(Object.keys(YEARS).map((y) => [y, y + '년']), year, { id: 'year', 'data-key': 'year', 'aria-label': '연도' })}</div>
      ${changed ? '<button type="button" class="btn" id="rate-reset">이 연도 기본값으로 되돌리기</button>' : ''}</div>
      <p class="hint">수가 근거: ${esc(Y.status)}</p>
      ${Y.pending.length ? `<ul class="checks" style="margin-bottom:20px">${Y.pending.map((p) => `<li class="info"><b>확인</b><span>${esc(p.text)}</span></li>`).join('')}</ul>` : ''}
      <div class="grid">
        ${rate('minWage', '최저임금(시급, 원)')}${rate('np', '국민연금 총 요율(%)')}${rate('hi', '건강보험 총 요율(%)')}${rate('ltc', '장기요양(건강보험료의 %)')}
        ${rate('ei', '고용보험 실업급여, 각각(%)')}${rate('eiStab', '고용안정 등, 사업주(%)')}${rate('wc', '산재보험, 출퇴근재해 포함(%)')}
      </div>
      <details style="margin-top:20px"${openPrices ? ' open' : ''}><summary style="cursor:pointer;font-weight:600">수가와 월 한도액 보기·고치기</summary>${priceTables()}</details>

      </section>
      <section data-part="filing"${part === 'filing' ? '' : ' hidden'}>
      <h2 id="filing">4대보험 신고서에 넣을 기관 정보</h2>
      <p class="hint">한 번 적어 두면 <a href="${LTC.ui.link('report')}">4대보험 신고서</a>에 자동으로 들어갑니다.</p>
      <div class="grid">
        ${text('bizNo', '사업장관리번호')}${text('owner', '대표자 이름')}${text('tel', '전화번호')}${text('fax', '팩스번호')}${text('zip', '우편번호')}
      </div>
      <div style="max-width:720px;margin-top:16px">${text('address', '소재지')}</div>

      </section>
      <section data-part="view"${part === 'view' ? '' : ' hidden'}>
      ${part === 'view' ? designBox() : ''}
      </section>
      <section data-part="login"${part === 'login' ? '' : ' hidden'}>
      <h2 class="no-print">저장 상태</h2>
      ${LTC.ui.kpis([['저장하는 곳', cloud && cloud.state.on ? '서버 저장 중' : '이 기기에만 저장', cloud && cloud.state.on && cloud.state.at ? `마지막 저장 ${esc(when(cloud.state.at))}` : '', cloud && cloud.state.on ? 'teal' : ''], ['저장된 자료', `직원 ${store.data.staff.length}명 · 수급자 ${store.data.clients.length}명`, `${Object.keys(store.data.months).length}개월`], ((n) => ['올리지 못한 변경', n ? '있음' : '없음', '', n ? 'bad' : ''])(cloud && cloud.state.on && cloud.state.dirty)])}
      ${(() => { let used = 0; try { for (let i = 0; i < localStorage.length; i += 1) { const k = localStorage.key(i); used += k.length + (localStorage.getItem(k) || '').length; } } catch (e) { /* 무시 */ } const pct = Math.round(used / 5200000 * 100), on = cloud && cloud.state.on;
        return `<p class="${pct >= 80 ? 'notice error' : 'hint'}">이 브라우저 저장 공간을 약 ${pct}% 쓰고 있습니다. ${on ? '모든 자료는 고칠 때마다 서버에도 저장됩니다. 이 브라우저의 것은 빨리 열려고 둔 사본입니다.' : '지금은 이 기기에만 저장하고 있습니다. 아래에서 로그인하면 모든 자료가 서버에 저장됩니다.'}${pct >= 80 ? ' 공간이 얼마 남지 않았으니 백업 파일을 받아 두고 알려 주세요.' : ''}</p>`; })()}
      ${cloudBox()}
      </section>
      <section data-part="data"${part === 'data' ? '' : ' hidden'}>
      <h2 id="data">자료 백업</h2>
      <p>${cloud && cloud.state.on ? '서버에 저장하고 있어도 급여를 마감할 때마다 백업 파일을 받아 두면 안전합니다.' : '로그인하지 않으면 입력한 자료는 이 브라우저에만 있습니다. 브라우저 기록을 지우거나 컴퓨터를 바꾸면 사라지니 급여를 마감할 때마다 백업 파일을 받아 두세요.'}</p>
      <div class="actions"><button type="button" class="btn main" id="backup">백업 파일 받기</button><button type="button" class="btn" id="restore">백업 파일 불러오기</button><input type="file" id="file" accept=".mieum,.json,application/json" hidden>
      <button type="button" class="btn danger" id="wipe">모든 자료 지우기</button></div>
      <div class="no-print"><h3>최근 저장 및 백업 이력</h3>
      ${LTC.ui.eventLog().length ? `<div class="scroll"><table class="narrow" data-sort-keep><thead><tr><th scope="col">일시</th><th scope="col">작업</th><th scope="col">그때 자료</th></tr></thead>
        <tbody>${LTC.ui.eventLog().slice(0, 10).map((x) => `<tr><td class="nw">${esc(when(x.at))}</td><td class="c nw">${esc(x.kind)}</td><td class="c">${esc(x.note)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="hint">아직 기록이 없습니다. 이제부터 서버에 저장하거나 백업 파일을 받으면 여기에 적힙니다.</p>'}
      <p class="hint">이력은 이 기기에서 한 일만, 최근 것부터 10건 보여 줍니다.</p></div>
      <p class="hint" style="margin-top:14px">백업 파일에는 직원 급여와 수급자 정보가 들어 있어 받을 때 정한 암호로 잠급니다. 암호를 잊으면 누구도 열 수 없으니 따로 적어 두세요. 예전에 받은 .json 백업 파일은 잠겨 있지 않으니 안전한 곳에 두세요. 그대로 불러올 수 있습니다.</p>
      </section>
      </div></div>`;
    designStart(); fillLogin();
    const d = app.querySelector('details');
    d.addEventListener('toggle', () => { openPrices = d.open; });
  });

  /* 직인 사진을 작게 줄여 저장한다. 명세서와 함께 서버로 보내므로 2만 4천 글자 안에 맞춘다 */
  async function stampOf(file) {
    const url = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(file); });
    {
      const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
      for (const size of [220, 180, 150, 120, 100, 80]) {
        const k = Math.min(1, size / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        const out = c.toDataURL('image/png');
        if (out.length <= 24000) return out;
      }
      return '';
    }
  }

  app.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.seal) {
      const key = t.dataset.seal === 'ownerSeal' ? 'ownerSeal' : 'stamp', label = key === 'stamp' ? '직인' : '대표자 인장';
      const file = t.files && t.files[0];
      if (!file) return;
      stampOf(file).then((s) => {
        if (!s) { toast('사진이 너무 복잡해 줄일 수 없습니다. 도장만 보이게 잘라서 다시 올려 주세요.'); return; }
        store.data.org[key] = s; store.save(); render(); toast(`${label}을 저장했습니다.`);
      }).catch(() => toast('사진을 읽지 못했습니다. PNG나 JPG 파일인지 확인해 주세요.'));
      return;
    }
    if (t.dataset.org) {
      store.data.org[t.dataset.org] = t.type === 'checkbox' ? t.checked : t.dataset.org === 'tenurePay' ? Math.max(0, num(t.value.replace(/[,원\s]/g, ''))) : t.value.trim();
      store.save(); renderRail(); render();
    }
    if (t.dataset.rate) {
      setOverride(t.dataset.rate, t.value.trim() === '' ? null : Math.max(0, num(t.value)));
      store.save(); render();
    }
    if (t.id === 'year') { year = t.value; render(); }
    if (t.id === 'file' && t.files[0]) restore(t.files[0]);
  });

  async function unlocked(file) { const u = new Uint8Array(await file.arrayBuffer()); if (!LTC.safe.locked(u)) return new TextDecoder().decode(u); let text = null; await LTC.safe.ask(false, async (pw) => { text = await LTC.safe.open(u, pw); return text !== null; }); return text; }
  function restore(file) {
    unlocked(file).then(async (text) => {
      if (text === null) return; let next;
      try { next = JSON.parse(text); } catch (err) { next = null; }
      const ok = next && [1, 2].includes(next.version) && Array.isArray(next.staff) && Array.isArray(next.clients) && next.months && typeof next.months === 'object' && !Array.isArray(next.months);
      if (!ok) { alert('이 프로그램에서 받은 백업 파일이 아닙니다. 파일을 다시 골라 주세요. 지금 자료는 그대로입니다.'); return; }
      if (!await LTC.ui.ask(`직원 ${next.staff.length}명, 수급자 ${next.clients.length}명, ${Object.keys(next.months).length}개월 자료를 불러올까요? 지금 있는 자료는 모두 바뀝니다.`)) return;
      if (next.archFull && LTC.arch) await LTC.arch.restore(next.archFull, next); delete next.archFull;   // 보관한 지난 달 기록도 되돌리고 서버에 다시 올린다
      store.replaceAll(next); renderRail(); render(); toast('백업 파일을 불러왔습니다.'); if (LTC.arch) LTC.arch.flush();
    }).finally(() => { const f = document.getElementById('file'); if (f) f.value = ''; });
  }

  app.addEventListener('click', async (e) => {
    if (e.target.dataset.sealDel) {
      const key = e.target.dataset.sealDel === 'ownerSeal' ? 'ownerSeal' : 'stamp', label = key === 'stamp' ? '직인' : '대표자 인장';
      if (!await LTC.links.ask({ title: `등록한 ${label}을 지울까요?`, sections: LTC.links.list('이 도장이 찍히는 서류', '도장 없이 나옴', ['근로계약서', '급여명세서와 공문 등 기관 서류']) })) return;
      delete store.data.org[key]; store.save(); render(); toast(`${label}을 지웠습니다.`);
    }
    if (e.target.id === 'rate-reset') {
      if (!await LTC.links.ask({ title: `${year}년 기준값을 모두 기본값으로 되돌릴까요?`, sections: LTC.links.list('이 기준으로 계산한 달', LTC.links.REDO, Object.keys(store.data.months).filter((m) => m.slice(0, 4) === String(year) && !store.data.months[m].closed).sort().reverse().map((m) => ({ d: m, t: '' }))), verb: '되돌리기' })) return;
      delete store.data.rateOverrides[year]; store.save(); render(); toast('기본값으로 되돌렸습니다.');
    }
    if (look && designClick(e)) return;
    if (e.target.id === 'backup') { LTC.ui.backup(); return; }
    if (e.target.id === 'restore') document.getElementById('file').click();
    if (e.target.id === 'wipe') {
      const on = cloud && cloud.state.on;
      if (!await LTC.links.ask({ title: on ? '이 기기의 직원, 수급자, 실적, 설정을 모두 지우고 서버에서 로그아웃할까요?' : '직원, 수급자, 실적, 설정을 모두 지울까요?', sections: LTC.links.whole(store.data), note: on ? '서버에 저장된 자료는 지우지 않습니다.' : '백업 파일이 없으면 되살릴 수 없습니다.' })) return;
      // 서버 자료까지 빈 자료로 덮지 않게 먼저 로그아웃한다
      (on ? cloud.signOut() : Promise.resolve()).then(async () => { if (LTC.arch) await LTC.arch.clear(); store.reset(); renderRail(); render(); toast(on ? '이 기기의 자료를 지우고 로그아웃했습니다.' : '모든 자료를 지웠습니다.'); });
    }
    const id = e.target.id;
    if (id === 'ai-stop') { delete store.data.org.aiOk; store.save(); render(); toast('지피티 연결을 껐습니다. 다시 쓸 때 확인 창이 나옵니다.'); return; }
    if (!cloud || !/^cloud-/.test(id)) return;
    const done = (text, bad) => { cloudNote = text ? { text, bad } : ''; render(); };
    if (id === 'cloud-up') {
      const form = document.getElementById('cloud-form');
      if (!form.reportValidity()) return;
      const email = document.getElementById('cloud-email').value.trim(), pw = document.getElementById('cloud-pw').value;
      e.target.disabled = true;
      cloud.signUp(email, pw).then((r) => done(r === 'confirm' ? '확인 메일을 보냈습니다. 메일의 링크를 누른 다음 여기서 로그인하세요.' : r || '가입하고 로그인했습니다.', !!r && r !== 'confirm'))
        .catch(() => done('서버에 닿지 못했습니다. 인터넷을 확인하세요.', true));
    }
    if (id === 'cloud-back') { half = null; done(''); return; }
    if (id === 'cloud-save') cloud.saveNow().then((ok) => done(ok ? '서버에 저장했습니다.' : cloud.state.error || '서버에 저장하지 못했습니다.', !ok));
    if (id === 'cloud-pull') {
      if (!await LTC.ui.ask('서버에 저장된 자료를 불러올까요? 이 기기에 있는 자료는 서버 자료로 바뀝니다.')) return;
      cloud.useServer().then(() => done(cloud.state.pending ? '서버 자료를 불러오지 못했습니다.' : '서버 자료를 불러왔습니다.', cloud.state.pending));
    }
    if (id === 'cloud-push') {
      if (!await LTC.ui.ask('이 기기의 자료를 서버에 올릴까요? 서버에 있던 자료는 이 기기 자료로 바뀝니다.')) return;
      cloud.useLocal().then(() => done(cloud.state.pending ? '서버에 올리지 못했습니다.' : '이 기기 자료를 서버에 올렸습니다.', cloud.state.pending));
    }
    if (id === 'cloud-restore') {
      if (!await LTC.ui.ask('보관한 자료로 되돌릴까요? 지금 자료는 그 자리에 보관해서 다시 되돌릴 수 있습니다.')) return;
      done(await cloud.restoreBackup() ? '보관한 자료로 되돌렸습니다.' : '보관한 자료가 없습니다.');
    }
    if (id === 'cloud-drop') { if (await LTC.links.ask({ title: '보관한 자료를 지울까요?', note: '지금 쓰는 자료에는 영향이 없습니다.' })) { await cloud.dropBackup(); done('보관한 자료를 지웠습니다.'); } }
    if (id === 'cloud-out') { e.target.disabled = true; toast('서버에 다 올라갔는지 확인하는 중입니다.'); cloud.signOut().then((r) => { done(r === 'clean' ? '로그아웃했습니다. 이 컴퓨터에 받아 둔 자료를 지웠습니다.' : '로그아웃했습니다. 서버에 올리지 못한 것이 있어 이 컴퓨터의 자료는 지우지 않았습니다. 인터넷을 확인하고 다시 로그인하면 마저 올립니다.', r !== 'clean'); renderRail(); }); }
  });
  app.addEventListener('change', (e) => { if (e.target.id === 'cloud-stay' && cloud.state.on) { const p = pref(); p.stay = e.target.checked ? 1 : 0; keepPref(p); cloud.stay(e.target.checked); toast(e.target.checked ? '로그인 상태를 유지합니다.' : '두 시간 동안 쓰지 않으면 자동으로 로그아웃합니다.'); } });
  app.addEventListener('submit', (e) => {
    if (e.target.id === 'cloud-pwform') {
      e.preventDefault(); const a = document.getElementById('cloud-new').value, say = (text, bad) => { cloudNote = { text, bad }; render(); };
      if (a !== document.getElementById('cloud-new2').value) { say('두 칸의 비밀번호가 서로 다릅니다.', true); return; }
      cloud.password(a).then((r) => say(r || '비밀번호를 바꿨습니다.', !!r)).catch(() => say('서버에 닿지 못했습니다. 인터넷을 확인하세요.', true)); return;
    }
    const coded = e.target.id === 'cloud-codeform'; if (e.target.id !== 'cloud-form' && !coded) return;
    e.preventDefault(); if (coded && !half) return;
    const code = coded && document.getElementById('cloud-code').value, { email, pw, mem, stay } = coded ? half : { email: document.getElementById('cloud-email').value.trim(), pw: document.getElementById('cloud-pw').value, mem: document.getElementById('cloud-mem').checked, stay: document.getElementById('cloud-stay').checked };
    const b = document.getElementById('cloud-in'); b.disabled = true; b.textContent = '불러오는 중';
    const done = (text, bad) => { cloudNote = text ? { text, bad } : ''; render(); renderRail(); };
    const go = async (ok) => {
      const r = coded ? await cloud.code(code, ok) : await cloud.signIn(email, pw, ok, stay);
      if (r !== 'replace') return r;
      return (await LTC.ui.ask('이 컴퓨터에 다른 계정의 자료가 남아 있습니다. 지우고 이 계정의 자료를 불러올까요? 서버에 있는 자료는 지워지지 않습니다.')) ? go(true) : '로그인하지 않았습니다. 이 컴퓨터의 자료는 그대로 있습니다.';
    };
    go().then(async (r) => { if (r === 'code') { half = { email, pw, mem, stay }; done(''); const q = document.getElementById('cloud-code'); if (q) q.focus(); return; } if (coded && /^비밀번호부터|비밀번호부터 다시/.test(r || '')) half = null; if (!r) { half = null; await keepLogin(email, pw, mem, stay); const back = cloud.came.back; cloud.here(); if (back && !cloud.state.pending && !cloud.state.error) { location.href = back; return; } } done(r || (cloud.state.pending ? '' : '로그인했습니다.'), !!r); }).catch(() => done('서버에 닿지 못했습니다. 인터넷을 확인하세요.', true));
  });
})();
