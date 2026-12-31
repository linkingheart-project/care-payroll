/* 보호자 화면 눌러 보기: 가상 수급자로 주소를 만들고, 보호자가 보는 화면을 열고, 입금을 넣어 새로 맞추고, 닫아 본다.
   자료는 이 화면 안에서만 만들어 쓰고 LTC.store.data는 읽지도 고치지도 않는다. 문자와 알림톡은 보내지 않는다 */
(() => {
  const LTC = window.LTC, K = LTC.kit, F = LTC.family, B = LTC.billing, { app, bar, esc, won, start, render, empty, toast } = LTC.ui, today = K.today();
  const ready = () => { const s = LTC.cloud && LTC.cloud.state; return !!(s && s.on && !s.member); }, at = (t) => new Date(t + 9 * 3600000).toISOString().slice(0, 16).replace(/-/g, '.').replace('T', ' ');
  let data, c, state, busy, cost = true, turn = 0, shown = null;
  function fresh() {
    data = LTC.practice.build(today); c = data.clients.find((x) => x.name === '강보리') || data.clients[0]; state = null; busy = ''; delete c.fam;
    Object.assign(c, { birth: '1940-01-01', guardian: '강하늘', guardianRel: '딸' }); Object.assign(data.org, { name: '예시방문요양센터', tel: '02-000-0000' }); data.staff.forEach((s, i) => { s.name = ['윤새봄', '한가람', '서단비', '문다온', '임솔잎'][i] || s.name; });
    const l = B.monthsWith(data).filter((ym) => ym < today.slice(0, 7)); l.slice(0, -1).forEach((ym) => pay(ym)); // 가장 가까운 달만 아직 안 낸 것으로 둔다
    if (!data.months[F.prev(today.slice(0, 7), -1)]) data.months[F.prev(today.slice(0, 7), -1)] = { plans: next() };
  }
  /* 다음 달 첫 두 주의 가상 방문: 이달 것과 같은 요일과 시각 */
  function next() { const l = (data.months[today.slice(0, 7)] || {}).plans || [], to = F.prev(today.slice(0, 7), -1); return l.filter((p) => p.clientId === c.id).slice(0, 60).map((p, i) => Object.assign({}, p, { id: `fn${i}`, date: F.plus(p.date, 35), done: false, from: '', to: '' })).filter((p) => p.date.slice(0, 7) === to); }
  function pay(ym) { const r = B.monthRows(data, ym).find((x) => x.id === c.id); if (!r || r.left <= 0) return false; const m = data.months[ym]; m.copay = m.copay || {}; m.copay.pays = (m.copay.pays || []).concat({ id: `fp${ym}`, clientId: c.id, date: today < `${F.prev(ym, -1)}-05` ? today : `${F.prev(ym, -1)}-05`, amount: r.left, how: '계좌이체' }); return true; }
  const link = () => `${location.origin}${location.pathname.replace(/[^/]*$/, '')}family.html#${c.fam.id}`, owe = () => F.months(data, c.id, '2000-01', today).filter((m) => m.left > 0);
  const pack = () => F.pack(data, c, { cost, from: '2000-01' }, today);
  async function run(name, f) { if (busy) return; busy = name; render(); try { await f(); } catch (e) { toast(e.message || '서버에 닿지 못했습니다. 잠시 뒤에 다시 눌러 주세요.'); } busy = ''; render(); }
  const check = async () => { state = (await LTC.cloud.family({ act: 'check', ids: [c.fam.id] })).rows[0]; };
  const put = (id) => run('put', async () => { const r = await LTC.cloud.family(Object.assign({ act: 'put', birth: F.birthOf(c), pack: pack() }, id ? { id } : {})); c.fam = { id: r.id, at: today, cost }; turn += 1; await check(); toast(id ? '새로 맞췄습니다. 보호자 화면을 다시 열어 보세요.' : '주소를 만들었습니다.'); });
  const SAY = { wait: ['todo', '아직 열어 보지 않음'], seen: ['done', '열어 봄'], shut: ['none', '닫음'], late: ['over', '오래되어 닫힘'], lock: ['over', '생년월일이 여러 번 틀려 잠김'], none: ['none', '없는 주소'] };
  function left() {
    const on = !!c.fam && (!state || state.state !== 'shut'), m = state && SAY[state.state], debt = owe(), dis = busy ? ' disabled' : '';
    return `<section class="st-c"><h2>1. 보여 줄 것을 고르고 주소를 만듭니다</h2><p>가상 수급자 ${esc(c.name)} 님의 보호자 ${esc(c.guardian)} 님(${esc(c.guardianRel)})에게 보여 줄 화면입니다. 문자와 알림톡은 나가지 않습니다.</p><div class="checks-in"><label><input type="checkbox" checked disabled> 방문 (앞뒤 네 주)</label> <label><input type="checkbox" id="ft-cost"${cost ? ' checked' : ''}${dis}> 본인부담금과 낸 돈</label></div><div class="actions">${on ? `<button type="button" class="btn" id="ft-put"${dis}>새로 맞추기</button><button type="button" class="btn" id="ft-new"${dis}>처음부터 다시</button>` : `<button type="button" class="btn main" id="ft-make"${dis}>${busy === 'put' ? '만드는 중입니다' : '주소 만들기'}</button>`}</div></section>
      <section class="st-c${on ? '' : ' off'}"><h2>2. 보호자가 열어 봅니다</h2>${on ? `<p>생년월일 칸에 <b>400101</b>을 넣으면 열립니다. 옆의 휴대폰 모양에서 바로 해 보거나, 아래 주소를 휴대폰에서 열어 보세요.</p><input class="st-url" id="ft-url" readonly value="${esc(link())}" aria-label="보호자 주소"><div class="actions"><button type="button" class="btn" id="ft-copy">주소 복사</button><a class="btn" href="${esc(link())}" target="_blank" rel="noopener">새 창에서 열기</a></div>` : '<p class="hint">주소를 만들면 여기에 나옵니다.</p>'}</section>
      <section class="st-c${on ? '' : ' off'}"><h2>3. 돈이 들어오면 새로 맞춥니다</h2>${debt.length ? `<p>아직 받지 못한 돈: <b>${won(debt.reduce((a, x) => a + x.left, 0))}</b> (${debt.map((x) => `${Number(x.ym.slice(5))}월분`).join(', ')})</p>${on && cost ? `<div class="actions"><button type="button" class="btn" id="ft-pay"${dis}>받은 것으로 적고 새로 맞추기</button></div>` : ''}` : '<p>본인부담금을 모두 받았습니다. 보호자 화면에도 낸 날짜와 방법이 나옵니다.</p>'}</section>
      <section class="st-c${on ? '' : ' off'}"><h2>4. 열어 봤는지 보고, 필요 없으면 닫습니다</h2><div class="actions">${on ? `<button type="button" class="btn" id="ft-check"${dis}>열어 봤는지 확인</button><button type="button" class="btn" id="ft-shut"${dis}>주소 닫기</button>` : ''}${m ? K.cell(m[0], `${m[1]}${state.state === 'seen' && state.seen ? ` ${at(state.seen)}` : ''}`) : ''}</div>${state && state.state === 'shut' ? '<p>닫은 주소는 다시 열리지 않고, 서버에 있던 내용도 지워집니다.</p>' : ''}</section>`;
  }
  function view() { if (!ready()) return empty('대표 계정으로 로그인하면 눌러 볼 수 있습니다.', '<a class="btn main" href="settings.html#cloud">로그인하기</a>'); if (!data) fresh(); return `<div class="st-g"><div class="st-l">${left()}</div><div class="st-ph"></div></div>`; }
  /* 휴대폰 화면은 새로 맞췄을 때만 다시 연다 */
  function phone() { const box = app.querySelector('.st-ph'), k = c && c.fam ? `${c.fam.id}/${turn}` : ''; if (!box || (shown === k && box.firstChild)) return; shown = k; if (!k) { box.innerHTML = '<p>주소를 만들면 보호자의 휴대폰 화면이 여기에 나옵니다.</p>'; return; } const f = document.createElement('iframe'); f.title = '보호자 화면'; f.src = link(); box.replaceChildren(f); }
  K.clicks({}, { 'ft-make': () => put(''), 'ft-put': () => put(c.fam.id), 'ft-new': () => run('new', async () => { await LTC.cloud.family({ act: 'shut', id: c.fam.id }); fresh(); }), 'ft-pay': () => { owe().forEach((m) => pay(m.ym)); put(c.fam.id); }, 'ft-check': () => run('check', check), 'ft-shut': () => run('shut', async () => { await LTC.cloud.family({ act: 'shut', id: c.fam.id }); turn += 1; await check(); }),
    'ft-copy': async () => { const i = document.getElementById('ft-url'); i.select(); try { await navigator.clipboard.writeText(i.value); toast('주소를 복사했습니다.'); } catch (e) { toast('주소가 선택되었습니다. Ctrl+C로 복사하세요.'); } } });
  app.addEventListener('change', (e) => { if (e.target.id === 'ft-cost') cost = e.target.checked; });
  document.body.insertAdjacentHTML('beforeend', K.DIALOG);
  start(() => { const l = ready() && data && app.querySelector('.st-l'); if (l) l.innerHTML = left(); else app.innerHTML = bar('보호자 화면 눌러 보기', '') + view(); phone(); });
  if (LTC.cloud) LTC.cloud.onChange(() => { if (ready() && !data) render(); });
})();
