/* 백업 파일 잠그기: 암호로 열쇠를 만들어(PBKDF2) 줄인 자료를 잠근다(AES-GCM). 암호가 없으면 아무도 열 수 없다.
   파일 모양: 표시 8자 · 되풀이 수 4 · 소금 16 · 처음 값 12 · 잠근 내용 */
(function (root) {
  const LTC = (root.LTC = root.LTC || {}), MARK = 'MIEUMBK1', TURNS = 600000, MIN = 8, HEAD = 40, enc = new TextEncoder(), dec = new TextDecoder();
  const through = async (u, s) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(s)).arrayBuffer());
  async function keyOf(pw, salt, turns, use) { const k = await crypto.subtle.importKey('raw', enc.encode(String(pw).normalize('NFC')), 'PBKDF2', false, ['deriveKey']); return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: turns }, k, { name: 'AES-GCM', length: 256 }, false, [use]); }
  async function lock(text, pw) {
    if (String(pw).length < MIN) throw Error('short'); const head = new Uint8Array(HEAD); head.set(enc.encode(MARK)); new DataView(head.buffer).setUint32(8, TURNS); crypto.getRandomValues(head.subarray(12));
    const key = await keyOf(pw, head.slice(12, 28), TURNS, 'encrypt'), body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: head.slice(28, 40), additionalData: head }, key, await through(enc.encode(text), new CompressionStream('gzip'))));
    const out = new Uint8Array(HEAD + body.length); out.set(head); out.set(body, HEAD); return out;
  }
  const locked = (u) => u.length > HEAD && dec.decode(u.subarray(0, 8)) === MARK;
  // 암호가 틀리면 null
  async function open(u, pw) {
    const head = u.slice(0, HEAD), turns = new DataView(head.buffer).getUint32(8); if (!locked(u) || turns < 1000 || turns > 5000000) throw Error('file');
    const key = await keyOf(pw, head.slice(12, 28), turns, 'decrypt'); let z; try { z = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: head.slice(28, 40), additionalData: head }, key, u.slice(HEAD))); } catch (e) { return null; }
    return dec.decode(await through(z, new DecompressionStream('gzip')));
  }
  /* 백업 파일의 암호를 묻는 창 → 암호, 그만두면 ''. check가 false를 돌려주면 창을 닫지 않고 다시 묻는다 */
  function ask(make, check) {
    const d = document.createElement('dialog'), two = make ? '<label class="f"><span>암호 한 번 더</span><input type="password" name="b" autocomplete="off" required></label>' : ''; d.className = 'ask'; d.setAttribute('aria-labelledby', 'lock-t');
    d.innerHTML = `<form class="lock"><div class="body"><h2 id="lock-t">${make ? '백업 파일의 암호를 정해 주세요' : '백업 파일의 암호를 넣어 주세요'}</h2>${make ? `<p>이 파일을 불러올 때 쓰는 암호입니다. ${MIN}자 이상으로 정하세요.</p><p class="notice">암호를 잊으면 이 파일은 누구도 열 수 없습니다.</p>` : ''}<label class="f"><span>암호</span><input type="password" name="a" autocomplete="off" required${make ? ` minlength="${MIN}"` : ''}></label>${two}<p class="err" role="alert"></p></div><div class="foot"><button type="button" class="btn" value="no">취소</button><button type="submit" class="btn main">${make ? '잠그고 받기' : '불러오기'}</button></div></form>`;
    document.body.appendChild(d); const f = d.querySelector('form'), say = (t) => { d.querySelector('.err').textContent = t; };
    return new Promise((ok) => {
      let out = ''; d.addEventListener('close', () => { d.remove(); ok(out); }); f.querySelector('[value=no]').onclick = () => d.close();
      f.addEventListener('submit', async (e) => { e.preventDefault(); e.stopPropagation(); const a = f.a.value, b = f.querySelector('[type=submit]'); if (make && a !== f.b.value) { say('두 칸의 암호가 서로 다릅니다.'); f.b.focus(); return; } b.disabled = true; say(make ? '' : '암호를 확인하는 중입니다.'); if (check && !await check(a)) { b.disabled = false; say('암호가 맞지 않습니다.'); f.a.select(); return; } out = a; d.close(); });
      d.showModal(); f.a.focus();
    });
  }
  LTC.safe = { lock, open, locked, ask, MIN };
  if (typeof module !== 'undefined') module.exports = LTC.safe;
})(typeof window !== 'undefined' ? window : globalThis);
