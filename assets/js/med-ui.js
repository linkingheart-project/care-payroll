/* 욕구사정 '복약 및 의료이용' 칸을 수급자에게 붙여 둔 투약 서류에서 채운다. 글자는 이 컴퓨터 안에서만 읽고, 저장은 작성 창의 [저장]을 눌러야 된다.
   새로 쓰는 욕구사정에서 그 칸이 비어 있을 때만 저절로 채운다. 이미 적은 칸은 단추를 눌러 물어본 뒤에만 바꾼다 */
(() => {
  const LTC = window.LTC, M = LTC.medRead, K = LTC.formKit, dot = (d) => String(d || '').replace(/-/g, '.'), MANY = 4, seen = new Map();
  const isDoc = (d) => /투약|처방|복약|약봉투/.test(`${d.name || ''} ${d.kind || ''}`) && d.file && d.file.path, back = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) - n * 86400000).toISOString().slice(0, 10);
  /* 평가한 날 앞 1년 안의 서류를 새것부터. 날짜 없는 서류는 날짜 있는 것이 없을 때만 */
  function docsOf(client, date) { const l = (client.docs || []).filter(isDoc), on = l.filter((d) => d.date && (!date || (d.date <= date && d.date >= back(date, 366)))).sort((a, b) => String(b.date).localeCompare(String(a.date))); return (on.length ? on : l.filter((d) => !d.date)).slice(0, MANY); }
  async function one(f) { if (seen.has(f.path)) return seen.get(f.path); const b = await LTC.cloud.files.get(f.path); if (!b) return null; const r = await LTC.fileRead.read({ name: f.name || f.path, blob: async () => b }, (t) => M.isMed(t)), text = [].concat(r.pages || [], r.alts || []).filter(Boolean).join('\n'); if (text) seen.set(f.path, text); return text; }
  /* → {st: 'none' 서류 없음 · 'off' 받지 못함 · 'eye' 이 화면에서는 사진을 못 읽음 · 'blank' 읽은 것이 없음 · 'ok', n, got} */
  async function load(client, date, tell) {
    const l = docsOf(client, date); if (!l.length) return { st: 'none', n: 0 }; if (!(LTC.cloud && LTC.cloud.files && LTC.cloud.files.on)) return { st: 'off', n: l.length }; if (tell) tell(l.length);
    const list = []; let lost = 0, photo = 0; try { for (const d of l) { const part = []; for (const f of [d.file].concat(d.more || []).filter((x) => x && x.path).slice(0, 4)) { let t = ''; try { t = await one(f); } catch (e) { t = null; } if (t === null) lost += 1; else if (t) part.push(t); else if (!window.Tesseract) photo += 1; } if (part.length) list.push(Object.assign({ date: d.date || '' }, M.parse(part.join('\n')))); } } finally { if (window.Tesseract) LTC.fileRead.stop(); }
    const got = M.fill(list); return got && got.on.length ? { st: 'ok', n: l.length, got } : { st: photo ? 'eye' : lost && !list.length ? 'off' : 'blank', n: l.length };
  }
  const SAY = { none: ['최근 1년 안의 투약 서류가 없습니다. 직접 적어 주세요'], off: ['붙여 둔 투약 서류를 받지 못했습니다. 직접 적거나 다시 눌러 주세요'], eye: ['이 화면에서는 사진 속 글자를 읽지 못합니다', '<a class="link" href="board.html?g=c-assess">기초평가 화면</a>에서 쓰면 투약 서류에서 채웁니다'], blank: ['투약 서류에서 알아볼 수 있는 글이 없습니다. 직접 적어 주세요'] };
  const valuesOf = (key, got) => Object.assign({ [key]: got.on }, Object.fromEntries(Object.entries(got.text).map(([i, t]) => [`${key}:${i}`, t])));
  /* o {client, date() → 평가한 날, fresh 새로 쓰는 것인가, touched() 채운 뒤} */
  function attach(form, o) {
    const SP = K.SPECS.need, r = K.rowsOf(SP).find((q) => q.secNo === 1 && /복약/.test(q.label) && q.type === 'c'), el = r && form.querySelector(`[name="${r.key}"]`), row = el && el.closest('.fk-row'); if (!row) return;
    const p = document.createElement('div'); p.className = 'md-n no-print'; p.innerHTML = '<button type="button" class="btn small" data-med>투약 서류에서 채우기</button><ul role="status"></ul>'; row.after(p); const ul = p.querySelector('ul'), b = p.querySelector('button'), put = (l) => { ul.innerHTML = l.map((t) => `<li>${t}</li>`).join(''); }, empty = () => !K.say(r, K.collect(SP, form));
    let busy = false; const run = async (own) => {
      if (busy) return; busy = true; b.disabled = true; const res = await load(o.client, o.date(), (n) => put([`투약 서류 ${n}건을 읽고 있습니다. 다른 칸을 먼저 쓰셔도 됩니다`])); busy = false; b.disabled = false; if (!form.isConnected) return;
      if (res.st !== 'ok') { put(SAY[res.st]); return; }
      if (!empty()) { if (!own) { put(['이미 적은 내용이 있어 그대로 두었습니다']); return; } if (!(await LTC.ui.ask('복약 칸에 적은 내용이 투약 서류에서 읽은 내용으로 바뀝니다. 바꿀까요?')) || !form.isConnected) return; }
      K.fill(SP, form, valuesOf(r.key, res.got)); if (o.touched) o.touched(); row.classList.add('au-hit'); setTimeout(() => row.classList.remove('au-hit'), 2500);
      put([`투약 서류${res.got.from.length ? `(${res.got.from.map(dot).join(', ')})` : ''}에서 채웠습니다. 맞는지 확인해 주세요`].concat(res.got.lack.length ? [`읽지 못한 것: ${res.got.lack.join(', ')}. 직접 적어 주세요`] : []));
    };
    b.addEventListener('click', () => run(true)); if (o.fresh && empty() && docsOf(o.client, o.date()).length) run(false);
  }
  LTC.medUI = { docsOf, load, attach, valuesOf };
})();
