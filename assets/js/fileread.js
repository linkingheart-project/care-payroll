/* 파일에서 글자 꺼내기: PDF·사진·한글(hwp·hwpx)·워드(docx)·엑셀. 모두 이 컴퓨터 안에서만 읽고 밖으로 보내지 않는다 */
(() => {
  const LTC = window.LTC, MAX_PAGES = 40, SIDE = 2200, ext = (n) => ((/\.([A-Za-z0-9]{1,5})$/.exec(n) || [])[1] || '').toLowerCase(), hangul = (t) => (String(t).match(/[가-힣]/g) || []).length;
  const IMG = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'jfif'], SHEET = ['xlsx', 'xls', 'csv'], OK = IMG.concat(SHEET, ['pdf', 'hwp', 'hwpx', 'docx', 'txt', 'zip', 'heic', 'heif', 'tif', 'tiff']);
  /* 올린 파일(압축파일이면 그 안의 파일) → [{ name, path, blob() }] */
  async function list(files) {
    const out = [], bad = [];
    for (const f of Array.from(files)) { const e = ext(f.name);
      if (!OK.includes(e)) { bad.push(f.name); continue; }
      if (e !== 'zip') { out.push({ name: f.name, path: f.name, blob: async () => f }); continue; }
      try { const inside = await LTC.pdfText.zipList(f), use = inside.filter((z) => OK.includes(ext(z.name)) && ext(z.name) !== 'zip' && !/^(__MACOSX|\.)/.test(z.path)); if (!use.length) bad.push(f.name); use.forEach((z) => out.push({ name: z.name, path: z.path, blob: async () => new Blob([await z.bytes()]) })); } catch (err) { bad.push(f.name); } }
    return { items: out, bad };
  }

  /* ---------- 사진 글자 읽기 ---------- */
  const eye = { idle: [], wait: [], all: null,
    start() { if (!this.all) this.all = (async () => { const made = []; if (!window.Tesseract) return made;
      const n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)), base = new URL('assets/ocr/', location.href).href;
      for (let i = 0; i < n; i += 1) { try { const w = await window.Tesseract.createWorker('kor', 1, { workerPath: base + 'worker.min.js', corePath: base, langPath: base, gzip: false, workerBlobURL: false }); made.push(w); this.give(w); } catch (e) { break; } }
      return made; })(); return this.all; },
    give(w) { const next = this.wait.shift(); if (next) next(w); else this.idle.push(w); },
    async read(canvas) { if (!(await this.start()).length) return { text: '', sure: 0 }; const w = this.idle.pop() || await new Promise((r) => this.wait.push(r));
      try { const d = (await w.recognize(canvas)).data; return { text: d.text || '', sure: d.confidence || 0 }; } catch (e) { return { text: '', sure: 0 }; } finally { this.give(w); } },
    async stop() { const p = this.all; this.all = null; this.idle = []; this.wait = []; if (p) for (const w of await p) { try { await w.terminate(); } catch (e) { /* 넘어간다 */ } } } };
  const board = (w, h) => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; };
  const turned = (c, deg) => { const side = deg % 180 !== 0, o = board(side ? c.height : c.width, side ? c.width : c.height), x = o.getContext('2d'); x.translate(o.width / 2, o.height / 2); x.rotate(deg * Math.PI / 180); x.drawImage(c, -c.width / 2, -c.height / 2); return o; };
  /* 옆으로 누운 사진이면 돌려서 다시 읽는다. good(글): 알아볼 만한 글인가 */
  async function see(c, good) { let best = await eye.read(c); if (best.sure >= 60 || good(best.text)) return best.text; for (const deg of [90, 270, 180]) { const r = await eye.read(turned(c, deg)); if (r.sure > best.sure) best = r; if (good(r.text) || r.sure >= 70) break; } return best.text; }
  async function picture(blob) { const b = await createImageBitmap(blob), k = Math.min(SIDE / Math.max(b.width, b.height), Math.max(1, Math.min(2, 1400 / Math.max(b.width, b.height)))), c = board(b.width * k, b.height * k), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height); if (b.close) b.close(); return c; }

  /* ---------- PDF ---------- */
  let lib = null;
  const pdfjs = () => (lib = lib || import(new URL('assets/pdfjs/pdf.min.mjs', location.href).href).then((m) => { m.GlobalWorkerOptions.workerSrc = new URL('assets/pdfjs/pdf.worker.min.mjs', location.href).href; return m; }));
  async function pdf(buf, good, tick) {
    const m = await pdfjs(), job = m.getDocument({ data: new Uint8Array(buf.slice(0)), cMapUrl: new URL('assets/pdfjs/cmaps/', location.href).href, cMapPacked: true, isEvalSupported: false, verbosity: 0 }), doc = await job.promise, n = Math.min(doc.numPages, MAX_PAGES), jobs = []; let ocr = false;
    try { for (let i = 1; i <= n; i += 1) { const pg = await doc.getPage(i), t = (await pg.getTextContent()).items.map((x) => (x.str || '') + (x.hasEOL ? '\n' : '')).join('');
      if (hangul(t) >= 10) { jobs.push(t); continue; }
      const v = pg.getViewport({ scale: 1 }), view = pg.getViewport({ scale: SIDE / Math.max(v.width, v.height) }), c = board(view.width, view.height); await pg.render({ canvasContext: c.getContext('2d'), viewport: view, intent: 'print', background: '#fff' }).promise; ocr = true; if (tick) tick(i, n);
      const reading = see(c, good).then((s) => (hangul(s) ? s : t)); jobs.push(reading); if (jobs.length % 4 === 0) await reading; }
    return { pages: await Promise.all(jobs), ocr, cut: doc.numPages > n ? doc.numPages : 0 }; } finally { job.destroy(); }
  }

  /* ---------- 한글·워드 ---------- */
  const strip = (xml) => { const d = new DOMParser().parseFromString(xml, 'application/xml'), out = []; (function walk(el) { for (const x of el.childNodes) { if (x.nodeType === 3) { if (/^(t|hp:t)$/i.test(el.nodeName.replace(/^w:/, ''))) out.push(x.nodeValue); } else if (x.nodeType === 1) { const n = x.localName; walk(x); if (n === 'p' || n === 'tr') out.push('\n'); else if (n === 'tc' || n === 'tab') out.push(' '); } } })(d); return out.join(''); };
  async function zipped(blob, want) { const l = (await LTC.pdfText.zipList(blob)).filter((z) => want.test(z.path)).sort((a, b) => a.path.localeCompare(b.path)), out = []; for (const z of l) out.push(strip(new TextDecoder().decode(await z.bytes()))); return out.join('\n'); }
  async function hwp(buf) {
    if (new Uint8Array(buf, 0, 5).join() === '60,63,120,109,108') return new TextDecoder().decode(buf).replace(/<BINDATA[\s\S]*?<\/BINDATA>/g, '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<\/(P|ROW)>/g, '\n').replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'); // 글로 저장한 한글 문서
    const part = LTC.xlsRead.part, head = part(buf, 'FileHeader'), flag = head[36], say = [];
    if (flag & 2) return ''; // 암호가 걸린 문서
    for (let s = 0; s < 20; s += 1) { let u; try { u = part(buf, `Section${s}`); } catch (e) { break; }
      if (flag & 1) { const ds = new DecompressionStream('deflate-raw'), w = ds.writable.getWriter(), rd = ds.readable.getReader(), got = []; w.write(u).catch(() => {}); w.close().catch(() => {}); try { for (;;) { const { done, value } = await rd.read(); if (done) break; got.push(value); } } catch (e) { /* 읽은 데까지 */ } u = new Uint8Array(await new Blob(got).arrayBuffer()); }
      const dv = new DataView(u.buffer, u.byteOffset, u.byteLength); let p = 0;
      while (p + 4 <= u.length) { const h = dv.getUint32(p, true), tag = h & 0x3ff; let size = h >>> 20; p += 4; if (size === 0xfff) { size = dv.getUint32(p, true); p += 4; }
        if (tag === 67) { let t = ''; for (let i = p; i + 2 <= Math.min(p + size, u.length); i += 2) { const c = dv.getUint16(i, true); if (c >= 32) t += String.fromCharCode(c); else if (c === 9) { t += ' '; i += 14; } else if (c === 10 || c === 13) t += '\n'; else if (c === 24) t += '-'; else if (c === 30 || c === 31) t += ' '; else if (c !== 0 && !(c >= 25 && c <= 29)) i += 14; } say.push(t); }
        p += size; } }
    return say.join('\n');
  }

  /* 파일 하나 → { pages: [쪽마다의 글], ocr, cut: 다 읽지 못했을 때 전체 쪽수, bad: 열지 못함 } */
  async function read(item, good, tick) {
    const e = ext(item.name);
    try { const blob = await item.blob();
      if (IMG.includes(e)) return { pages: [await see(await picture(blob), good)], ocr: true };
      if (e === 'pdf') { const buf = await blob.arrayBuffer(); try { return await pdf(buf, good, tick); } catch (err) { const t = await LTC.pdfText.read(buf); return { pages: [t], ocr: false, bad: !t }; } }
      if (e === 'hwpx') return { pages: [await zipped(blob, /^Contents\/section\d+\.xml$/i)] };
      if (e === 'docx') return { pages: [await zipped(blob, /^word\/(document|header\d*)\.xml$/i)] };
      if (e === 'hwp') return { pages: [await hwp(await blob.arrayBuffer())] };
      if (e === 'txt') { const b = await blob.arrayBuffer(); let t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (err) { t = new TextDecoder('euc-kr').decode(b); } return { pages: [t] }; }
    } catch (err) { /* 아래에서 알린다 */ }
    return { pages: [''], bad: true };
  }
  LTC.fileRead = { list, read, stop: () => eye.stop(), isSheet: (n) => SHEET.includes(ext(n)), lanes: () => Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 2) - 1)), ACCEPT: OK.map((x) => '.' + x).join(',') };
})();
