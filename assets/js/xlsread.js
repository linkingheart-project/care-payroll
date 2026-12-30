/* 옛 엑셀(.xls, BIFF8) 읽기: 글자와 숫자만. LTC.xlsRead.read(ArrayBuffer) → [{name, rows}] */
(function (root) {
  const LTC = (root.LTC = root.LTC || {});
  const isXls = (buf) => { const b = new Uint8Array(buf, 0, Math.min(8, buf.byteLength)); return b[0] === 0xd0 && b[1] === 0xcf && b[2] === 0x11 && b[3] === 0xe0; };
  const fail = () => { const e = new Error('이 엑셀 파일(.xls)은 읽지 못했습니다. 엑셀에서 열어 .xlsx로 다시 저장한 뒤 올려 주세요.'); e.friendly = true; return e; };

  /* 묶음 파일(CFB)에서 Workbook 흐름을 꺼낸다 */
  function workbook(buf, want) {
    const dv = new DataView(buf), u8 = new Uint8Array(buf), u32 = (o) => dv.getUint32(o, true), u16 = (o) => dv.getUint16(o, true);
    const ss = 1 << u16(30), ms = 1 << u16(32), cutoff = u32(56), off = (n) => (n + 1) * ss, END = 0xfffffffe;
    const fatSecs = [];
    for (let i = 0; i < 109; i += 1) { const s = u32(76 + i * 4); if (s < END) fatSecs.push(s); }
    for (let s = u32(68), guard = 0; s < END && guard < 10000; guard += 1) { for (let i = 0; i < ss / 4 - 1; i += 1) { const v = u32(off(s) + i * 4); if (v < END) fatSecs.push(v); } s = u32(off(s) + ss - 4); }
    const fat = []; fatSecs.forEach((s) => { for (let i = 0; i < ss / 4; i += 1) fat.push(u32(off(s) + i * 4)); });
    const chain = (start) => { const out = []; for (let s = start, g = 0; s < END && g < 1e6; g += 1) { out.push(s); s = fat[s]; if (s === undefined) throw fail(); } return out; };
    const stream = (start, size) => { const secs = chain(start), out = new Uint8Array(secs.length * ss); secs.forEach((s, i) => out.set(u8.subarray(off(s), Math.min(off(s) + ss, u8.length)), i * ss)); return size === undefined ? out : out.subarray(0, size); };
    const dir = stream(u32(48)), dd = new DataView(dir.buffer, dir.byteOffset, dir.byteLength);
    let root = null, wb = null;
    for (let o = 0; o + 128 <= dir.length; o += 128) {
      const len = dd.getUint16(o + 64, true); if (!len) continue;
      let name = ''; for (let i = 0; i < len - 2; i += 2) name += String.fromCharCode(dd.getUint16(o + i, true));
      const ent = { start: dd.getUint32(o + 116, true), size: dd.getUint32(o + 120, true) };
      if (dd.getUint8(o + 66) === 5) root = ent; else if (want ? name === want && !wb : name === 'Workbook' || (name === 'Book' && !wb)) wb = ent;
    }
    if (!wb) throw fail();
    if (wb.size >= cutoff) return stream(wb.start, wb.size);
    const mini = stream(root.start, root.size), mfat = stream(u32(60)), mv = new DataView(mfat.buffer, mfat.byteOffset, mfat.byteLength), out = new Uint8Array(wb.size);
    for (let s = wb.start, p = 0, g = 0; s < END && p < wb.size && g < 1e6; g += 1) { out.set(mini.subarray(s * ms, Math.min(s * ms + ms, s * ms + wb.size - p)), p); p += ms; s = mv.getUint32(s * 4, true); }
    return out;
  }

  function read(buf) {
    if (!isXls(buf)) throw fail();
    let b; try { b = workbook(buf); } catch (e) { throw fail(); }
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength), u16 = (o) => dv.getUint16(o, true), u32 = (o) => dv.getUint32(o, true);
    const str = (o, cch, wide) => { let s = ''; for (let i = 0; i < cch; i += 1) s += String.fromCharCode(wide ? u16(o + i * 2) : b[o + i]); return s; };
    const sheets = [], sst = [];
    // 통합 문서 머리: 시트 이름과 글자 모음
    let p = 0;
    while (p + 4 <= b.length) {
      const id = u16(p), len = u16(p + 2), d = p + 4;
      if (id === 0x85) { const cch = b[d + 6], wide = b[d + 7] & 1; sheets.push({ pos: u32(d), name: str(d + 8, cch, wide), rows: [] }); }
      else if (id === 0xfc) {
        const chunks = [[d + 8, d + len]]; let q = d + len;
        while (q + 4 <= b.length && u16(q) === 0x3c) { chunks.push([q + 4, q + 4 + u16(q + 2)]); q += 4 + u16(q + 2); }
        let ci = 0, at = chunks[0][0];
        const fix = () => { while (ci < chunks.length - 1 && at >= chunks[ci][1]) { ci += 1; at = chunks[ci][0]; } };
        const byte = () => { fix(); const v = b[at]; at += 1; return v; };
        const skip = (n) => { for (let i = 0; i < n; i += 1) byte(); };
        const total = u32(d + 4);
        for (let n = 0; n < total && !(ci === chunks.length - 1 && at >= chunks[ci][1]); n += 1) {
          const cch = byte() | (byte() << 8), fl = byte(); let wide = fl & 1, runs = 0, ext = 0, s = '';
          if (fl & 8) runs = byte() | (byte() << 8);
          if (fl & 4) ext = (byte() | (byte() << 8) | (byte() << 16) | (byte() << 24)) >>> 0;
          for (let i = 0; i < cch; i += 1) {
            if (at >= chunks[ci][1] && ci < chunks.length - 1) { ci += 1; at = chunks[ci][0]; wide = b[at] & 1; at += 1; }   // 이어지는 조각은 글자 폭 표시로 시작
            if (wide) { s += String.fromCharCode(b[at] | (b[at + 1] << 8)); at += 2; } else { s += String.fromCharCode(b[at]); at += 1; }
          }
          skip(runs * 4 + ext); sst.push(s);
        }
      } else if (id === 0x0a) break;
      p = d + len;
    }
    const rk = (v) => { let n; if (v & 2) n = v >> 2; else { const t = new DataView(new ArrayBuffer(8)); t.setUint32(4, v & 0xfffffffc, true); n = t.getFloat64(0, true); } return v & 1 ? n / 100 : n; };
    sheets.forEach((sh) => {
      const put = (r, c, v) => { (sh.rows[r] = sh.rows[r] || [])[c] = v; };
      let q = sh.pos, depth = 0;
      while (q + 4 <= b.length) {
        const id = u16(q), len = u16(q + 2), d = q + 4;
        if (id === 0x809) depth += 1;
        else if (id === 0x0a) { depth -= 1; if (depth <= 0) break; }
        else if (depth === 1) {
          if (id === 0xfd) put(u16(d), u16(d + 2), sst[u32(d + 6)] || '');
          else if (id === 0x204) put(u16(d), u16(d + 2), str(d + 9, u16(d + 6), b[d + 8] & 1));
          else if (id === 0x27e) put(u16(d), u16(d + 2), rk(u32(d + 6)));
          else if (id === 0x203) put(u16(d), u16(d + 2), dv.getFloat64(d + 6, true));
          else if (id === 0xbd) { const r = u16(d), c0 = u16(d + 2); for (let i = 0; d + 4 + i * 6 + 6 <= d + len - 2; i += 1) put(r, c0 + i, rk(u32(d + 4 + i * 6 + 2))); }
        }
        q = d + len;
      }
      for (let i = 0; i < sh.rows.length; i += 1) { const r = sh.rows[i] || []; for (let j = 0; j < r.length; j += 1) if (r[j] === undefined) r[j] = ''; sh.rows[i] = r; }
    });
    return sheets.map((s) => ({ name: s.name, rows: s.rows }));
  }
  LTC.xlsRead = { part: workbook, isXls, read };
})(typeof window !== 'undefined' ? window : globalThis);
