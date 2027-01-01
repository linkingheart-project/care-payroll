/* 서명·사진 화면: 서명 파일(압축파일)을 읽어 사람마다 보관하고, 이름 칸에 사진과 서명을 보이고, 자격증 사본에서 증명사진을 잘라 넣는다.
   서명과 사진은 서버의 비공개 보관함에만 둔다 */
(() => {
  const LTC = window.LTC, { store } = LTC, S = LTC.signs, { esc, toast, select } = LTC.ui, FS = () => (LTC.cloud || {}).files || {};
  const today = () => new Date().toLocaleDateString('sv'), people = (who) => (who === 'staff' ? store.data.staff : store.data.clients) || [], one = (who, id) => people(who).find((x) => x.id === id), board = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const png = (c, type, q) => new Promise((r) => c.toBlob(r, type || 'image/png', q)), hash = async (buf) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-1', buf))).slice(0, 6).map((b) => b.toString(16).padStart(2, '0')).join('');

  /* ---------- 창 ---------- */
  function win(title, body, foot, cls, nested = false) {
    const old = !nested && document.getElementById('sg-dlg'); if (old) old.close(); const d = document.createElement('dialog'); d.id = nested ? 'sg-editor' : 'sg-dlg'; d.className = cls || ''; d.setAttribute('aria-labelledby', d.id + '-title');
    d.innerHTML = `<div class="sgw"><h2 id="${d.id}-title">${esc(title)}</h2><div class="sgw-b">${body}</div><div class="foot">${foot || ''}<button type="button" class="btn" data-sg="close">닫기</button></div></div>`; document.body.append(d);
    d.addEventListener('close', () => d.remove()); d.addEventListener('click', (e) => { const b = e.target.closest('[data-sg]'); if (b && b.dataset.sg === 'close') d.close(); }); d.showModal(); return d;
  }

  /* ---------- 서명 그림: 바탕을 없애고 여백을 잘라 가볍게 ---------- */
  async function trim(blob) {
    const b = await createImageBitmap(blob), k = Math.min(1, 900 / b.width), c = board(b.width * k, b.height * k), x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height);
    const im = x.getImageData(0, 0, c.width, c.height), d = im.data; let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
    for (let i = 0, p = 0; i < d.length; i += 4, p += 1) { const dark = 255 - (d[i] * 3 + d[i + 1] * 6 + d[i + 2]) / 10, a = dark < 26 ? 0 : Math.min(255, dark * 1.35); d[i] = d[i + 1] = d[i + 2] = 17; d[i + 3] = a; if (a > 60) { const px = p % c.width, py = (p - px) / c.width; if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py; } }
    if (x1 < 0) return null; x.putImageData(im, 0, 0); const m = 4, w = x1 - x0 + 1 + m * 2, h = y1 - y0 + 1 + m * 2, z = Math.min(1, 300 / w, 130 / h), o = board(w * z, h * z), y = o.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(c, x0 - m, y0 - m, w, h, 0, 0, o.width, o.height); return png(o);
  }

  /* ---------- 서명 파일 읽기 ---------- */
  /* 파일들 가운데 서명 그림을 고른다 → { signs: [{name, bytes()}], rest: [File] } */
  const NOTE = /^서명없는.*목록\.csv$/;
  async function split(files) {
    const signs = [], rest = []; for (const f of files) { if (/\.zip$/i.test(f.name) && LTC.pdfText) { let l = []; try { l = await LTC.pdfText.zipList(f); } catch (e) { l = []; } const hit = l.filter((z) => S.isSign(z.name)); if (hit.length) { hit.forEach((z) => signs.push({ name: z.name, bytes: () => z.bytes() })); if (!l.some((z) => !S.isSign(z.name) && !NOTE.test(z.name))) continue; } } else if (S.isSign(f.name)) { signs.push({ name: f.name, bytes: () => f.arrayBuffer() }); continue; } rest.push(f); }
    return { signs, rest };
  }
  const SIDE = { c: '수급자', g: '보호자', s: '직원' }, WHY = { none: '이 이름이 명단에 없습니다', twin: '같은 이름이 여럿입니다', key: '이름은 같은데 번호가 다릅니다' };
  function open(signs, done) {
    const m = S.match(signs, store.data), sure = m.list.filter((x) => !x.why), ask = m.list.filter((x) => x.why), n = (f) => sure.filter(f).length, off = !FS().on;
    const opts = (x) => { const w = x.p.who, l = (x.ids.length ? x.ids.map((id) => one(w, id)) : people(w).filter((p) => p.name).slice().sort((a, b) => a.name.localeCompare(b.name, 'ko'))).filter(Boolean); return [['', '넣지 않음']].concat(l.map((p) => [p.id, `${p.name}${w === 'staff' ? ` (${[p.birth, p.leave && '퇴사'].filter(Boolean).join(', ') || '생년월 없음'})` : ` (${p.no ? `끝 ${String(p.no).slice(-4)}` : '인정번호 없음'})`}`])); };
    const d = win('서명 파일 넣기', `<ul class="sg-n"><li><b>${n((x) => x.p.side === 'c' && !x.p.old)}</b>수급자</li><li><b>${n((x) => x.p.side === 'g' && !x.p.old)}</b>보호자</li><li><b>${n((x) => x.p.old)}</b>이전 계약</li><li><b>${n((x) => x.p.side === 's')}</b>직원</li>${ask.length ? `<li class="bad"><b>${ask.length}</b>확인할 것</li>` : ''}</ul>
      <p class="hint">케어포에서 옮긴 서류와 지금까지 올린 서류의 서명 자리에 이 서명이 붙습니다. 이전 계약의 서명은 그 계약 기간의 서류에 붙입니다.${m.same ? ` 이름만 다르고 같은 사람의 것인 파일 ${m.same}개는 뺐습니다.` : ''}</p>
      ${ask.length ? `<h3>누구 것인지 골라 주세요</h3><div class="scroll sg-ask"><table data-nosort data-nonum><thead><tr><th scope="col">파일의 이름</th><th scope="col">누구 서명</th><th scope="col">까닭</th><th scope="col">넣을 사람</th></tr></thead><tbody>${ask.map((x, i) => `<tr><th scope="row">${esc(x.p.name)}${x.p.key ? ` ${esc(x.p.key)}` : ''}</th><td>${SIDE[x.p.side]}${x.p.old ? ` (${S.dot(x.p.old)} 계약)` : ''}</td><td>${WHY[x.why]}</td><td>${select(opts(x), '', { name: `sg-${i}`, 'aria-label': `${x.p.name} 넣을 사람` })}</td></tr>`).join('')}</tbody></table></div>` : ''}
      ${off ? '<p class="neg">서버에 로그인해야 서명을 보관할 수 있습니다.</p>' : ''}<p class="sg-go" aria-live="polite" hidden></p>`, `<button type="button" class="btn main" data-sg="save"${off || !m.list.length ? ' disabled' : ''}>저장</button>`);
    d.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-sg=save]'); if (!b) return; b.disabled = true;
      ask.forEach((x, i) => { const el = d.querySelector(`[name="sg-${i}"]`); x.to = el && el.value ? [el.value] : []; }); const jobs = sure.map((x) => ({ x, ids: x.ids })).concat(ask.filter((x) => x.to.length).map((x) => ({ x, ids: x.to }))), say = d.querySelector('.sg-go'); say.hidden = false;
      const stay = (ev) => { ev.preventDefault(); ev.returnValue = ''; }; window.addEventListener('beforeunload', stay); let at = 0, ok = 0, same = 0; const bad = [], blank = []; if (LTC.up) LTC.up.busy = true;
      const run = async ({ x, ids }) => {
        try { const raw = new Uint8Array(await x.file.bytes()), h = await hash(raw), need = ids.filter((id) => (S.kept(store.data, x.p, id) || {}).h !== h); if (!need.length) { same += 1; return; } const small = await trim(new Blob([raw], { type: 'image/png' })); if (!small) { blank.push(`${x.p.name}(${SIDE[x.p.side]})`); return; }
          for (const id of need) { const path = `${x.p.who}/${id}/sg-${x.p.side}${x.p.old ? x.p.old.replace(/-/g, '') : ''}-${h}.png`, r = await FS().put(path, small, 'image/png'); if (!r.ok) { bad.push(x.file.name); return; } S.put(store.data, x.p, id, { f: path, h, at: today() }); } ok += 1; if (ok % 80 === 0) store.save();
        } catch (err) { bad.push(x.file.name); } finally { say.textContent = `서버에 올리는 중 ${ok + same + bad.length + blank.length} / ${jobs.length}. 창을 닫지 마세요.`; } };
      await Promise.all([0, 1, 2, 3, 4, 5].map(async () => { while (at < jobs.length) { const j = jobs[at]; at += 1; await run(j); } })); const saved = store.save(); window.removeEventListener('beforeunload', stay); if (LTC.up) LTC.up.busy = false;
      const skip = ask.filter((x) => !x.to.length), l = S.lacks(store.data);
      d.querySelector('.sgw-b').innerHTML = `<p class="strong">${saved === false ? '서명은 올렸지만 자료에 적지 못했습니다. 다시 올려 주세요.' : `서명 ${ok}개를 보관했습니다.${same ? ` 이미 있던 것 ${same}개는 그대로 두었습니다.` : ''}`}</p>${bad.length ? `<p class="neg">올리지 못한 파일 ${bad.length}개. 같은 파일을 다시 올리면 빠진 것만 올립니다.</p>` : ''}${blank.length ? `<p>그림이 비어 있어 넣지 않은 것: ${esc(blank.join(', '))}</p>` : ''}${skip.length ? `<h3>넣지 않은 서명 ${skip.length}개</h3><p>${skip.map((x) => esc(`${x.p.name}(${SIDE[x.p.side]})`)).join(', ')}</p>` : ''}<h3>서명이 없는 서류</h3><p>${l.length ? `서명이 없어 붙이지 못한 자리가 ${LTC.fmt(l.length)}곳 있습니다. <button type="button" class="btn" data-sglack>서명 없는 서류 엑셀 받기</button>` : '모든 서류에 서명이 붙었습니다.'}</p>`; b.remove(); if (done) done();
    }); return d;
  }

  /* ---------- 서명 없는 서류 엑셀 ---------- */
  function lackBook() {
    const B = S.lackBook(store.data), org = (store.data.org || {}).name || '', day = S.dot(today()), C = (v, a) => ({ v, a: a || 'c' });
    return LTC.sheet.writeBook([
      { name: '사람별', title: '서명이 없는 사람', left: `${org}   ${day} 기준`, unit: '', widths: [6, 9, 12, 12, 60, 8], head: [['번호', '구분', '이름', '수급자', '서명이 빠진 서류', '건수']], body: [B.people.map((x, i) => [i + 1, x.who, x.name, x.of, C(x.docs.join(', '), 'l'), x.n])], note: '구분이 보호자이면 수급자 칸에 돌보는 분의 이름을 적었습니다.' },
      { name: '서류별', title: '서명이 없는 서류', left: `${org}   ${day} 기준`, unit: '', widths: [6, 9, 12, 30, 13, 16, 14], land: true, head: [['번호', '구분', '이름', '서류', '날짜', '빠진 서명', '대상']], body: [B.each.map((x, i) => [i + 1, x.who, x.name, C(x.doc, 'l'), x.date || '', x.lack, C(x.of || '', 'l')])], note: '케어포에서 옮긴 서류와 지금까지 올린 서류 가운데 보관한 서명이 없는 자리입니다.' }]);
  }
  function lackXlsx() { const n = S.lacks(store.data).length; if (!n) { toast((store.data.org || {}).sgAt ? '서명이 없는 서류가 없습니다.' : '먼저 서명 파일을 올려 주세요.'); return; } LTC.ui.download(`서명 없는 서류_${today()}.xlsx`, lackBook(), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); }

  /* ---------- 이름 칸의 사진과 서명 ---------- */
  const has = (x) => !!(x && x.f), pic = (path, alt) => (/^data:/.test(path || '') ? `<img alt="${alt}" src="${esc(path)}">` : `<img alt="${alt}" data-sgf="${esc(path)}">`);
  /* 사진 칸: 누르면 왼쪽 위에 작은 첨부 버튼이 나온다. 사진이나 자격증 사본이 있으면 한 번 더 눌러 크게 보고, 바꾸고, 삭제한다 */
  let lit = ''; const photoBox = (who, p) => { const k = `${who}:${p.id}`; return `<div class="pv-pw${lit === k ? ' on' : ''}" data-sgpw="${esc(k)}"><button type="button" class="pv-pic" data-sgpic="${esc(k)}" aria-label="${esc(p.name)} 사진${p.photo ? '' : ' 없음'}">${p.photo ? pic(p.photo.path, '') : '<span>사진</span>'}</button><label class="pv-add no-print">첨부<input type="file" class="sr" accept="image/*,.pdf" data-zip="own" data-sgadd="${esc(k)}" aria-label="${esc(p.name)} 사진 첨부"></label></div>`; };
  const signBox = (who, p, side, label) => { const g = p.sgn || {}, x = side === 's' ? S.ofStaff(p) : S.ofClient(p, side, today()); return `<button type="button" class="pv-sg${x ? '' : ' no'}" data-sgof="${who}:${esc(p.id)}" aria-label="${esc(p.name)} ${label || ''} 서명 ${x ? '보기' : '없음'}">${label ? `<small>${label}</small>` : ''}${x ? S.img(x) : '<span>서명 없음</span>'}</button>`; };
  const staffTop = (s) => photoBox('staff', s), clientTop = (c) => photoBox('client', c), staffEnd = (s) => signBox('staff', s, 's', ''), clientEnd = (c) => `<div class="pv-sgs">${signBox('client', c, 'c', '수급자')}${c.guardian || has((c.sgn || {}).g) || ((c.sgn || {}).old || []).some((x) => x.g) ? signBox('client', c, 'g', '보호자') : ''}</div>`;

  /* 한 사람의 서명 모두 보기·바꾸기·지우기 */
  function show(who, id) {
    const p = one(who, id); if (!p) return; const g = p.sgn || {}, lab = { c: '본인 서명', g: '보호자 서명', s: '서명' }, row = (x, side, old) => `<li><div><b>${lab[side]}</b><small>${old ? `${S.dot(old)} 계약 때` : x ? `${S.dot(x.at)}에 넣음` : '없음'}${x && x.name ? ` · ${esc(x.name)}` : ''}</small></div><span class="sg-big">${x ? S.img(x) : '<i>서명 없음</i>'}</span><span class="acts"><label class="btn small">${x ? '바꾸기' : '넣기'}<input type="file" class="sr" accept="image/*" data-zip="own" data-sgin="${side}|${old || ''}"></label>${x ? `<button type="button" class="btn small" data-sgdel="${side}|${old || ''}">삭제</button>` : ''}</span></li>`;
    const sides = who === 'staff' ? ['s'] : ['c', 'g'], d = win(`${p.name} 서명`, `<ul class="sg-l">${sides.map((k) => row(g[k], k)).join('')}${(g.old || []).slice().reverse().flatMap((o) => ['c', 'g'].filter((k) => o[k]).map((k) => row(o[k], k, o.d))).join('')}</ul><p class="hint">옮겨 온 서류에는 서류 날짜에 맞는 서명이 붙습니다. 흰 종이에 쓴 서명 사진도 바탕을 지우고 넣습니다.</p>`);
    d.addEventListener('change', async (e) => { const el = e.target; if (!el.dataset.sgin || !el.files[0]) return; if (!FS().on) { toast('서버에 로그인한 뒤에 넣을 수 있습니다.'); return; } const [side, old] = el.dataset.sgin.split('|'); try { const raw = await el.files[0].arrayBuffer(), h = await hash(raw), b = await trim(new Blob([raw], { type: el.files[0].type })); if (!b) throw new Error(); const path = `${who}/${id}/sg-${side}${old.replace(/-/g, '')}-${h}.png`, r = await FS().put(path, b, 'image/png'); if (!r.ok) throw new Error(); const was = S.put(store.data, { who, side, old, guard: '' }, id, { f: path, h, at: today() }); store.save(); if (was && was.f !== path) drop(was.f); LTC.ui.render(); show(who, id); toast('서명을 넣었습니다.'); } catch (err) { toast('서명을 넣지 못했습니다. 그림 파일인지 확인해 주세요.'); } });
    d.addEventListener('click', async (e) => { const b = e.target.closest('[data-sgdel]'); if (!b) return; if (!(await LTC.ui.ask(`${p.name} 님의 이 서명을 삭제할까요? 이 서명을 붙인 서류에서도 사라집니다.`))) return; const [side, old] = b.dataset.sgdel.split('|'), o = old ? g.old.find((x) => x.d === old) : g, was = o[side]; delete o[side]; if (old && !o.c && !o.g) g.old = g.old.filter((x) => x !== o); store.save(); if (was) drop(was.f); LTC.ui.render(); show(who, id); });
  }
  const drop = (path) => { if (/^(client|staff)\//.test(path || '')) { S.forget(path); FS().remove(path); } };

  /* ---------- 자격증에서 증명사진 찾기 ---------- */
  // Pico (Nenad Markus, MIT), github.com/nenadmarkus/pico/blob/master/bench/cascades/facefinder
  // 모델만 한 번 내려받고 문서 픽셀은 브라우저 안에서 처리한다.
  let model, loading;
  function loadModel() {
    if (!loading) loading = fetch('assets/js/facefinder.bin').then(async response => {
      if (!response.ok) throw Error();
      const data = await response.arrayBuffer(), header = new Int32Array(data, 0, 4);
      if (data.byteLength !== 239632 || header[2] !== 6 || header[3] !== 468) throw Error();
      model = { offsets: new Int8Array(data), scores: new Float32Array(data) };
    }).catch(() => { loading = null; }); // 모델이 없으면 직접 자르기만 허용
    return loading;
  }

  function scanFaces(gray, W, H, { offsets, scores }) {
    const hits = [];
    // 트리마다 분기 63개, 말단 점수 64개, 통과 기준 1개
    for (let size = 24; size <= Math.min(W, H); size = Math.ceil(size * 1.10)) {
      const half = Math.ceil(size / 2), step = Math.max(2, Math.floor(size * 0.055));
      const delta = new Int32Array(256);
      for (let i = 0; i < 256; i++) delta[i] = ((i - 128) * size) >> 8;
      for (let y = half; y <= H - half; y += step) {
        candidate: for (let x = half; x <= W - half; x += step) {
          const center = y * W + x;
          let score = 0;
          for (let t = 4; t < scores.length; t += 128) {
            let node = 1;
            while (node < 64) {
              const j = (t + node - 1) * 4;
              const a = center + delta[offsets[j] + 128] * W + delta[offsets[j + 1] + 128];
              const b = center + delta[offsets[j + 2] + 128] * W + delta[offsets[j + 3] + 128];
              node = node * 2 + (gray[a] <= gray[b] ? 1 : 0);
            }
            score += scores[t + node - 1];
            if (score <= scores[t + 127]) continue candidate;
          }
          hits.push({ x, y, size, score: score - scores[scores.length - 1] });
          if (hits.length > 2000) return null;
        }
      }
    }
    // 같은 얼굴이 여러 크기와 위치에서 반복 검출된 경우만 채택한다.
    const groups = [];
    for (const hit of hits.sort((a, b) => b.score - a.score)) {
      let g = groups.find(p => Math.hypot(hit.x - p.x, hit.y - p.y) < (hit.size + p.size) * 0.26);
      if (!g) { g = { ...hit, total: 0, count: 0 }; groups.push(g); }
      for (const key of ['x', 'y', 'size']) g[key] += (hit[key] - g[key]) / (g.count + 1);
      g.count++;
      g.total += hit.score;
    }
    const faces = groups.filter(g => g.count >= 3 && g.total >= 18).sort((a, b) => b.total - a.total);
    if (!faces.length) return null;
    const { x, y, size, total } = faces[0];
    const w = Math.min(size * 1.35, W, H * 0.75), h = w * 4 / 3;
    return {
      x: Math.max(0, Math.min(W - w, x - w / 2)) / W,
      y: Math.max(0, Math.min(H - h, y - h * 0.43)) / H,
      w: w / W, h: h / H, sure: faces.length === 1 && total >= 65
    };
  }

  const scanned = new WeakMap();
  function findPhoto(c) {
    if (!model) return null;
    if (!scanned.has(c)) {
      const scale = Math.min(1, 1050 / Math.max(c.width, c.height));
      const s = board(c.width * scale, c.height * scale), W = s.width, H = s.height;
      const ctx = s.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, W, H);
      ctx.drawImage(c, 0, 0, W, H);
      const rgba = ctx.getImageData(0, 0, W, H).data, gray = new Uint8Array(W * H);
      for (let i = 0; i < gray.length; i++) gray[i] = (rgba[4*i]*3 + rgba[4*i+1]*6 + rgba[4*i+2]) / 10;
      scanned.set(c, scanFaces(gray, W, H, model));
    }
    return scanned.get(c);
  }
  const cut = async (c, r) => { const w = r.w * c.width, h = r.h * c.height, z = Math.min(1.6, 330 / w), o = board(w * z, h * z), x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, r.x * c.width, r.y * c.height, w, h, 0, 0, o.width, o.height); return png(o, 'image/jpeg', 0.86); };
  async function keep(s, blob, by, who = 'staff') { const path = `${who}/${s.id}/photo-${Date.now().toString(36)}.jpg`, r = await FS().put(path, blob, 'image/jpeg'); if (!r.ok) return false; const now = one(who, s.id); if (!now) return false; const was = now.photo; now.photo = { path, at: today(), by }; if (store.save() === false) return false; if (was) drop(was.path); return true; }
  const isPic = (n) => /\.(jpe?g|png|webp|bmp|gif|jfif|pdf)$/i.test(n || ''), certs = (id) => { const s = one('staff', id) || {}, l = (store.data.snotes || []).filter((r) => r.clientId === id && r.type === 'cert').sort((a, b) => /요양/.test(b.kind || '') - /요양/.test(a.kind || '')).concat((s.docs || []).filter((x) => /자격증|면허증/.test(x.name || ''))), seen = new Set(); return l.flatMap((r) => [r.file].concat(r.more || [])).filter((f) => f && f.path && isPic(f.name || f.path) && !seen.has(f.path) && seen.add(f.path)); };
  const pages = async (name, blob, n) => {
    if (!LTC.fileRead) return [];
    const [list] = await Promise.all([LTC.fileRead.view({ name, blob: async () => blob }, 1, n || 2), loadModel()]);
    return list;
  };
  /* 자격증을 올리면 사진이 없는 직원의 사진을 바로 채운다. 뚜렷하지 않으면 넣지 않는다 */
  async function fromCert(id, blob, name) { const s = one('staff', id); if (!s || s.photo || !isPic(name) || !FS().on) return false; try { for (const c of await pages(name, blob)) { const r = findPhoto(c); if (r && r.sure) {
      const photo = await cut(c, r), current = one('staff', id);
      return !!current && !current.photo && await keep(current, photo, 'cert');
    } } } catch (e) { /* 직접 넣을 수 있다 */ } return false; }

  /* 네모를 옮겨 자르는 창. src: [{name, blob}] */
  async function crop(s, src, by, who, batch) {
    let list = []; for (const f of src) { try { list = list.concat(await pages(f.name, f.blob)); } catch (e) { /* 다음 파일 */ } } if (!list.length) { toast('그림을 열지 못했습니다. 사진이나 PDF 파일을 골라 주세요.'); return; }
    let at = 0, r = null; const good = list.findIndex((c) => { const q = findPhoto(c); return q && q.sure; }); if (good >= 0) at = good;
    else if (batch) at = Math.max(0, list.findIndex(c => findPhoto(c)));
    if (batch && !batch.parent.open) return;
    const d = win(`${s.name} 사진 자르기`, `<p class="hint">${batch ? '사진을 누르면 네모가 이동합니다. ' : ''}네모를 끌어 옮기고, 오른쪽 아래 모서리를 끌어 크기를 맞추세요.</p><div class="sg-cut"><canvas></canvas><div class="sg-box" tabindex="0" role="application" aria-label="자를 자리. 화살표로 옮기고 더하기 빼기로 크기를 바꿉니다"><i></i></div></div>`, `${list.length > 1 ? '<button type="button" class="btn" data-sg="next">다음 그림</button>' : ''}<button type="button" class="btn" data-sg="turn">돌리기</button><button type="button" class="btn main" data-sg="ok">${batch ? '선택 목록에 넣기' : '이 사진으로 저장'}</button>`, 'cut', !!batch), cv = d.querySelector('canvas'), bx = d.querySelector('.sg-box');
    const place = () => { bx.style.left = `${r.x * 100}%`; bx.style.top = `${r.y * 100}%`; bx.style.width = `${r.w * 100}%`; bx.style.height = `${r.h * 100}%`; }, fit = () => { const c = list[at]; r.w = Math.max(0.05, Math.min(1, r.w)); r.h = r.w * c.width * 4 / 3 / c.height; if (r.h > 1) { r.h = 1; r.w = c.height * 3 / 4 / c.width; } r.x = Math.max(0, Math.min(1 - r.w, r.x)); r.y = Math.max(0, Math.min(1 - r.h, r.y)); place(); };
    const draw = () => { const c = list[at]; cv.width = c.width; cv.height = c.height; cv.getContext('2d').drawImage(c, 0, 0); const q = findPhoto(c), whole = !q || (by === 'up' && (!q.sure || q.w > 0.6)); r = batch && !q ? { x: 0.4, y: 0.35, w: 0.2 } : whole ? { x: 0, y: 0, w: 1, h: 1 } : { x: q.x, y: q.y, w: q.w, h: q.h }; fit(); if (whole) { r.x = (1 - r.w) / 2; place(); } }; draw();
    if (batch) cv.addEventListener('click', e => {
      const bounds = cv.getBoundingClientRect();
      r.x = (e.clientX - bounds.left) / bounds.width - r.w / 2;
      r.y = (e.clientY - bounds.top) / bounds.height - r.h / 2;
      fit();
    });
    let hold = null; bx.addEventListener('pointerdown', (e) => { e.preventDefault(); bx.focus(); bx.setPointerCapture(e.pointerId); hold = { x: e.clientX, y: e.clientY, r: Object.assign({}, r), size: e.target.tagName === 'I' }; }); bx.addEventListener('pointermove', (e) => { if (!hold) return; const b = cv.getBoundingClientRect(), dx = (e.clientX - hold.x) / b.width, dy = (e.clientY - hold.y) / b.height; if (hold.size) r = Object.assign({}, hold.r, { w: hold.r.w + dx }); else r = Object.assign({}, hold.r, { x: hold.r.x + dx, y: hold.r.y + dy }); fit(); }); ['pointerup', 'pointercancel'].forEach((k) => bx.addEventListener(k, () => { hold = null; }));
    bx.addEventListener('keydown', (e) => { const M = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (M) { r.x += M[0] * 0.008; r.y += M[1] * 0.008; } else if (e.key === '+' || e.key === '=') r.w *= 1.05; else if (e.key === '-') r.w *= 0.95; else return; e.preventDefault(); fit(); });
    d.addEventListener('click', async (e) => { const b = e.target.closest('[data-sg]'); if (!b) return; const k = b.dataset.sg; if (k === 'next') { at = (at + 1) % list.length; draw(); } else if (k === 'turn') { const c = list[at], o = board(c.height, c.width), x = o.getContext('2d'); x.translate(o.width, 0); x.rotate(Math.PI / 2); x.drawImage(c, 0, 0); list[at] = o; draw(); } else if (k === 'ok') { b.disabled = true; const blob = await cut(list[at], r);
      if (!blob) { b.disabled = false; toast('사진을 자르지 못했습니다.'); return; }
      if (batch) { if (d.open) { batch.preview(blob); d.close(); } return; }
      const ok = await keep(s, blob, by, who); if (!ok) { b.disabled = false; toast('사진을 저장하지 못했습니다. 로그인 상태를 확인해 주세요.'); return; } d.close(); toast('사진을 넣었습니다.'); lit = ''; LTC.ui.render(); } });
  }
  function photo(who, id) {
    const s = one(who, id); if (!s) return; const l = who === 'staff' ? certs(id) : [], d = win(`${s.name} 사진`, `<div class="sg-ph">${s.photo ? pic(s.photo.path, `${esc(s.name)} 사진`) : '<span>아직 사진이 없습니다</span>'}</div>${s.photo ? `<p class="hint">${S.dot(s.photo.at)}에 ${s.photo.by === 'cert' ? '자격증에서 잘라' : '파일로'} 넣었습니다.</p>` : ''}${l.length || who !== 'staff' ? '' : '<p class="hint">올려 둔 자격증 사본이 없습니다. 자격증을 올리면 거기서 증명사진을 가져올 수 있습니다.</p>'}`, `${s.photo ? '<button type="button" class="btn danger" data-sg="del">삭제</button>' : ''}${l.length ? '<button type="button" class="btn" data-sg="cert">자격증에서 가져오기</button>' : ''}<label class="btn main">${s.photo ? '사진 바꾸기' : '사진 올리기'}<input type="file" class="sr" accept="image/*,.pdf" data-zip="own"></label>`);
    d.addEventListener('change', (e) => { const f = e.target.files && e.target.files[0]; if (f) crop(s, [{ name: f.name, blob: f }], 'up', who); });
    d.addEventListener('click', async (e) => { const b = e.target.closest('[data-sg]'); if (!b) return; if (b.dataset.sg === 'cert') { b.disabled = true; b.textContent = '불러오는 중'; const src = []; for (const f of l.slice(0, 4)) { const blob = await FS().get(f.path); if (blob) src.push({ name: f.name || f.path, blob }); } if (!src.length) { toast('자격증 파일을 불러오지 못했습니다. 로그인 상태를 확인해 주세요.'); b.disabled = false; b.textContent = '자격증에서 가져오기'; return; } crop(s, src, 'cert'); } else if (b.dataset.sg === 'del') { if (!(await LTC.ui.ask(`${s.name} 님의 사진을 삭제할까요?`))) return; const was = s.photo; delete s.photo; store.save(); if (was) drop(was.path); d.close(); LTC.ui.render(); toast('사진을 삭제했습니다.'); } });
  }
  /* 사진이 없는 직원 모두: 올려 둔 자격증에서 찾아 보여 주고, 뺄 것만 뺀 뒤 저장 */
  async function many() {
    const l = people('staff').filter((s) => s.name && !s.photo && certs(s.id).length).sort((a, b) => !!a.leave - !!b.leave || a.name.localeCompare(b.name, 'ko')); if (!l.length) { toast('사진이 없으면서 자격증 사본이 있는 직원이 없습니다.'); return; } if (!FS().on) { toast('서버에 로그인한 뒤에 가져올 수 있습니다.'); return; }
    const d = win('자격증에서 사진 가져오기', `<p class="sg-go" aria-live="polite"></p>
      <section hidden><h3>직접 확인할 사진</h3><p class="hint">자격증을 열어 사진을 직접 잘라 주세요. 고른 사진만 마지막에 저장됩니다.</p><div class="sg-review"></div></section>
      <div class="sg-grid"></div>`, '<button type="button" class="btn main" data-sg="save" disabled>고른 사진 저장</button>', 'wide');
    const say = d.querySelector('.sg-go'), grid = d.querySelector('.sg-grid'), review = d.querySelector('.sg-review');
    const go = d.querySelector('[data-sg=save]'), got = new Map(), urls = new Map();
    let busy = false, at = 0, n = 0;
    const selected = () => Array.from(grid.querySelectorAll('input:checked'), x => x.value);
    const update = () => {
      review.parentElement.hidden = !review.childElementCount;
      const count = selected().length;
      say.textContent = n < l.length ? `자격증을 여는 중 ${n} / ${l.length}` :
        `선택한 사진 ${count}장 · 직접 확인할 직원 ${review.childElementCount}명`;
      go.disabled = busy || n < l.length || !count;
    };
    grid.addEventListener('change', update);
    d.addEventListener('close', () => urls.forEach(url => URL.revokeObjectURL(url)));
    function showResult(s, hit, reason) {
      const card = document.createElement('div'), edit = document.createElement('button');
      edit.type = 'button';
      edit.className = 'btn small';
      edit.setAttribute('aria-label', s.name + ' 사진 직접 자르기');
      function preview(blob) {
        if (!d.open) return;
        if (urls.has(s.id)) URL.revokeObjectURL(urls.get(s.id));
        const url = URL.createObjectURL(blob);
        got.set(s.id, blob);
        urls.set(s.id, url);
        card.innerHTML = `<label><img alt=""><span><input type="checkbox" checked> ${esc(s.name)}</span></label>`;
        card.querySelector('img').src = url;
        card.querySelector('input').value = s.id;
        edit.textContent = '다시 자르기';
        card.append(edit);
        if (card.parentNode !== grid) grid.prepend(card);
        update();
      }
      edit.onclick = async () => {
        if (busy) return;
        busy = edit.disabled = true;
        const label = edit.textContent;
        edit.textContent = '불러오는 중';
        update();
        try {
          const src = [];
          for (const f of certs(s.id)) {
            if (!d.open) return;
            try {
              const blob = await FS().get(f.path);
              if (blob) src.push({ name: f.name || f.path, blob });
            } catch { /* 다른 사본도 확인한다 */ }
          }
          if (!d.open) return;
          if (!src.length) toast('자격증 파일을 불러오지 못했습니다. 로그인 상태를 확인해 주세요.');
          else await crop(s, src, 'cert', 'staff', { parent: d, preview });
        } finally {
          busy = edit.disabled = false;
          edit.textContent = label;
          update();
        }
      };
      if (hit) preview(hit);
      else {
        card.innerHTML = `<span><b>${esc(s.name)}</b> · ${reason}</span>`;
        edit.textContent = '직접 자르기';
        card.append(edit);
        review.append(card);
      }
    }
    update();
    await Promise.all([0, 1].map(async () => {
      while (at < l.length && d.open) {
        const s = l[at++];
        let hit = null, seen = false, candidate = false;
        for (const f of certs(s.id).slice(0, 3)) {
          try {
            const b = await FS().get(f.path);
            if (!b) continue;
            for (const c of await pages(f.name || f.path, b)) {
              seen = true;
              const r = findPhoto(c);
              if (r) candidate = true;
              if (r && r.sure) { hit = await cut(c, r); break; }
            }
          } catch { /* 다음 사본 */ }
          if (hit || !d.open) break;
        }
        if (!d.open) return;
        showResult(s, hit, candidate ? '인식 불확실' : seen ? '얼굴 미검출' : '파일 열기 실패');
        n++;
        update();
      }
    }));
    go.onclick = async () => {
      if (busy) return;
      busy = true;
      const ids = selected();
      d.querySelectorAll('button,input').forEach(el => { el.disabled = true; });
      let ok = 0;
      for (const [i, id] of ids.entries()) {
        say.textContent = `저장하는 중 ${i + 1} / ${ids.length}`;
        const current = one('staff', id);
        if (current && !current.photo && await keep(current, got.get(id), 'cert')) ok++;
      }
      d.close();
      LTC.ui.render();
      toast(`직원 ${ok}명의 사진을 넣었습니다.`);
    };
  }

  document.addEventListener('change', (e) => { const k = e.target.dataset && e.target.dataset.sgadd, f = k && e.target.files[0]; if (!f) return; if (!FS().on) { toast('서버에 로그인한 뒤에 사진을 넣을 수 있습니다.'); return; } const [w, id] = k.split(':'), p = one(w, id); e.target.value = ''; if (p) crop(p, [{ name: f.name, blob: f }], 'up', w); });
  document.addEventListener('click', (e) => { if (lit && e.target.closest && !e.target.closest('.pv-pw, #sg-dlg')) { lit = ''; document.querySelectorAll('.pv-pw.on').forEach((x) => x.classList.remove('on')); } });
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-sgpic],[data-sgof],[data-sglack],[data-sgmany]'); if (!b) return; if (b.dataset.sgpic !== undefined) { const k = b.dataset.sgpic, [w, id] = k.split(':'), p = one(w, id); if (lit === k && p && (p.photo || (w === 'staff' && certs(id).length))) { photo(w, id); return; } lit = k; b.parentNode.classList.add('on'); } else if (b.dataset.sgof) { const [w, id] = b.dataset.sgof.split(':'); show(w, id); } else if (b.dataset.sglack !== undefined) lackXlsx(); else many(); });
  LTC.signsUI = { split, open, lackBook, staffTop, clientTop, staffEnd, clientEnd, findPhoto, fromCert, trim };
})();
