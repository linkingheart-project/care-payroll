/* 2단계 인증 등록: 대표가 설정·백업에서 인증 앱(구글 OTP 등)을 등록하고 지운다.
   비밀번호를 알아도 등록한 기기의 여섯 자리 번호가 없으면 서버가 자료를 내주지 않는다 */
(() => {
  const LTC = window.LTC, { esc, toast, render } = LTC.ui, T = () => LTC.cloud.two;
  let list = null, bad = '', busy = false;
  async function load() { if (busy) return; busy = true; try { list = await T().list(); bad = ''; } catch (e) { bad = e.message; } busy = false; if (document.getElementById('two') && !document.querySelector('dialog[open]')) render(); }
  const day = (x) => { const d = new Date(x); return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('ko-KR', { dateStyle: 'medium' }); };
  function box() {
    if (!T()) return '';
    if (!list && !bad) load();
    const n = (list || []).length;
    return `<section id="two"><h2>2단계 인증</h2>${bad ? `<p class="notice error">${esc(bad)}</p><div class="actions"><button type="button" class="btn" id="two-load">다시 확인</button></div>` : !list ? '<p class="hint">확인하는 중입니다.</p>'
      : !n ? `<p><strong>꺼져 있습니다.</strong> 켜면 로그인할 때 비밀번호 다음에 휴대폰의 여섯 자리 번호를 한 번 더 넣습니다.</p>
        <ul class="two-l"><li>휴대폰에 인증 앱이 있어야 합니다. (구글 OTP, 마이크로소프트 인증 앱 등, 무료)</li><li>휴대폰을 잃어버릴 때를 대비해 다른 기기 하나를 함께 등록합니다.</li><li>등록하면 다른 컴퓨터는 로그아웃됩니다.</li></ul>
        <div class="actions"><button type="button" class="btn main" id="two-add">2단계 인증 켜기</button></div>`
        : `<p><strong>켜져 있습니다.</strong> 로그인할 때 아래 기기 가운데 하나의 여섯 자리 번호를 넣습니다.</p>${n < 2 ? '<p class="notice">등록한 기기가 하나뿐입니다. 이 기기를 잃어버리면 로그인할 수 없으니 하나 더 등록해 주세요.</p>' : ''}
        <table class="two-t" data-nosort data-nonum><thead><tr><th scope="col">기기</th><th scope="col">등록한 날</th><th scope="col"></th></tr></thead><tbody>${list.map((f) => `<tr><td>${esc(f.name)}</td><td>${esc(day(f.at))}</td><td><button type="button" class="btn small" data-two-del="${esc(f.id)}">지우기</button></td></tr>`).join('')}</tbody></table>
        <div class="actions"><button type="button" class="btn${n < 2 ? ' main' : ''}" id="two-add">기기 하나 더 등록하기</button></div>`}</section>`;
  }
  /* 기기 하나를 등록하는 창 → 등록했으면 true */
  function add(name, lead) {
    const d = document.createElement('dialog'); d.className = 'ask two'; d.setAttribute('aria-labelledby', 'two-h');
    d.innerHTML = `<form class="lock"><div class="body"><h2 id="two-h">${esc(lead)}</h2><div class="two-g"><div class="two-q" aria-live="polite"><p class="hint">그림을 만드는 중입니다.</p></div><div><ol class="two-l"><li>등록할 기기에서 인증 앱을 엽니다.</li><li>앱의 <b>+</b> 를 누르고 이 그림을 찍습니다.</li><li>앱에 나온 여섯 자리 번호를 아래에 넣습니다.</li></ol><label class="f"><span>여섯 자리 번호</span><input type="text" name="c" class="two-c" inputmode="numeric" autocomplete="one-time-code" maxlength="7" required></label></div></div><p class="err" role="alert"></p></div><div class="foot"><button type="button" class="btn" value="no">취소</button><button type="submit" class="btn main" disabled>등록하기</button></div></form>`;
    document.body.appendChild(d); const f = d.querySelector('form'), say = (t) => { d.querySelector('.err').textContent = t; }, go = f.querySelector('[type=submit]');
    return new Promise((ok) => {
      let out = false, id = ''; d.addEventListener('close', () => { d.remove(); if (!out && id) T().drop(id).catch(() => {}); ok(out); }); f.querySelector('[value=no]').onclick = () => d.close();
      T().start(name).then((r) => { id = r.id; if (!d.isConnected) { T().drop(id).catch(() => {}); return; } d.querySelector('.two-q').innerHTML = `<img alt="인증 앱으로 찍을 그림" width="180" height="180" src="${esc(r.qr)}"><p class="hint">찍을 수 없으면 앱에 이 글자를 직접 넣으세요.</p><code>${esc(r.secret.replace(/(.{4})/g, '$1 ').trim())}</code>`; go.disabled = false; f.c.focus(); }, (e) => { d.querySelector('.two-q').innerHTML = ''; say(e.message); });
      f.addEventListener('submit', async (e) => { e.preventDefault(); e.stopPropagation(); go.disabled = true; say('번호를 확인하는 중입니다.'); const r = await T().finish(id, f.c.value).catch(() => '서버에 닿지 못했습니다. 인터넷을 확인하세요.'); if (r) { go.disabled = false; say(r); f.c.select(); return; } out = true; d.close(); });
      d.showModal();
    });
  }
  const NAMES = ['휴대폰', '두 번째 기기', '세 번째 기기', '네 번째 기기', '다섯 번째 기기'], free = (used) => NAMES.find((x) => !used.includes(x)) || `기기 ${Date.now().toString(36)}`;
  async function enroll() {
    const n = (list || []).length, used = (list || []).map((x) => x.name);
    if (!await add(free(used), n ? '기기를 하나 더 등록합니다' : '1. 휴대폰을 등록합니다')) return;
    if (!n && await LTC.ui.ask('다른 기기도 하나 더 등록할까요? 휴대폰 등록을 마쳐 2단계 인증이 켜졌습니다. 휴대폰을 잃어버려도 들어올 수 있게 태블릿이나 다른 휴대폰을 함께 등록해 두세요.')) await add('두 번째 기기', '2. 다른 기기를 등록합니다');
    toast('등록했습니다. 다음 로그인부터 번호를 넣습니다.'); list = null; render();
  }
  LTC.ui.app.addEventListener('click', async (e) => {
    if (e.target.id === 'two-add') enroll();
    if (e.target.id === 'two-load') { bad = ''; list = null; render(); }
    const id = e.target.dataset && e.target.dataset.twoDel; if (!id) return;
    const one = list.find((x) => x.id === id); if (!await LTC.ui.ask(`${one.name}의 등록을 지울까요? ${list.length < 2 ? '마지막 기기를 지우면 2단계 인증이 꺼지고 비밀번호만으로 로그인합니다.' : '이 기기의 번호로는 더 이상 로그인할 수 없습니다.'}`)) return;
    try { await T().drop(id); toast('지웠습니다.'); } catch (x) { toast(x.message); } list = null; render();
  });
  LTC.twoUI = { box };
})();
