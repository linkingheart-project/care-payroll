/* PDF에서 글자만 뽑는다(수료증 읽기용). 글자가 들어 있는 PDF만 되고, 사진·스캔본은 빈 글이 나온다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  const latin = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return s; };
  async function inflate(u8) {
    const ds = new DecompressionStream('deflate'), w = ds.writable.getWriter();
    w.write(u8).catch(() => {}); w.close().catch(() => {});
    // 끝에 남는 바이트가 있어도 읽은 데까지는 쓴다
    const r = ds.readable.getReader(), parts = []; let n = 0;
    try { for (;;) { const { done, value } = await r.read(); if (done) break; parts.push(value); n += value.length; } } catch (e) { if (!n) throw e; }
    const out = new Uint8Array(n); let at = 0; parts.forEach((p) => { out.set(p, at); at += p.length; });
    return out;
  }
  const u16 = (hex) => { let s = ''; for (let i = 0; i + 4 <= hex.length; i += 4) s += String.fromCharCode(parseInt(hex.slice(i, i + 4), 16)); return s; };
  /* ToUnicode 표 → { 코드(16진 소문자): 글자 } */
  function cmapOf(text) {
    const map = {}; let len = 4;
    (text.match(/beginbfchar([\s\S]*?)endbfchar/g) || []).forEach((b) => { const re = /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g; let m; while ((m = re.exec(b))) { len = m[1].length; map[m[1].toLowerCase()] = u16(m[2]); } });
    (text.match(/beginbfrange([\s\S]*?)endbfrange/g) || []).forEach((b) => {
      const re = /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*(?:<([0-9a-fA-F]+)>|\[([^\]]*)\])/g; let m;
      while ((m = re.exec(b))) { len = m[1].length; const a = parseInt(m[1], 16), z = Math.min(parseInt(m[2], 16), a + 20000), list = m[4] ? m[4].match(/[0-9a-fA-F]+/g) || [] : null, base = m[3] ? parseInt(m[3].slice(-4), 16) : 0, pre = m[3] ? u16(m[3].slice(0, -4)) : '';
        for (let c = a; c <= z; c++) map[c.toString(16).padStart(len, '0')] = list ? u16(list[c - a] || '') : pre + String.fromCharCode(base + c - a); }
    });
    return { map, len };
  }
  const unesc = (s) => s.replace(/\\([nrtbf()\\]|[0-7]{1,3}|\r?\n)/g, (_, c) => ({ n: '\n', r: '\r', t: '\t', b: '\b', f: '\f' }[c] || (/^[0-7]/.test(c) ? String.fromCharCode(parseInt(c, 8)) : /\n/.test(c) ? '' : c)));
  const hexOf = (s) => Array.from(s, (ch) => (ch.charCodeAt(0) & 255).toString(16).padStart(2, '0')).join('');
  /* 내용 흐름의 글자 조각을 순서대로: {hex} 또는 줄바꿈 표시 */
  function tokens(content) {
    const out = [], re = /<([0-9a-fA-F\s]*)>|\(((?:\\[\s\S]|[^\\()])*)\)|\b(ET|T\*|Td|TD|Tm)\b/g; let m;
    while ((m = re.exec(content))) { if (m[3]) out.push(null); else if (m[1] !== undefined) out.push({ hex: m[1].replace(/\s/g, '').toLowerCase() }); else { const raw = unesc(m[2]); out.push({ hex: hexOf(raw), raw }); } }
    return out;
  }
  async function read(buffer) {
    const u8 = new Uint8Array(buffer), s = latin(u8), cmaps = [], contents = [], re = /stream\r?\n/g; let m;
    if (s.slice(0, 5) !== '%PDF-') return '';
    while ((m = re.exec(s))) {
      const from = m.index + m[0].length, to = s.indexOf('endstream', from); if (to < 0) break;
      const dict = s.slice(Math.max(0, s.lastIndexOf('obj', m.index)), m.index); const L = /\/Length\s+(\d+)(?!\s+\d+\s+R)/.exec(dict); let end = L && from + Number(L[1]) <= to ? from + Number(L[1]) : to; if (!L) { if (u8[end - 1] === 10) end -= 1; if (u8[end - 1] === 13) end -= 1; }
      let body = u8.subarray(from, end);
      if (/\/(DCTDecode|JPXDecode|CCITTFaxDecode|JBIG2Decode)/.test(dict) || /\/Subtype\s*\/Image/.test(dict)) { re.lastIndex = to + 9; continue; }
      if (/FlateDecode/.test(dict)) { try { body = await inflate(body); } catch (e) { re.lastIndex = to + 9; continue; } }
      const text = latin(body);
      if (/beginbf(char|range)/.test(text)) cmaps.push(cmapOf(text)); else if (/\bBT\b/.test(text) && /T[jJ]\b/.test(text)) contents.push(text);
      re.lastIndex = to + 9;
    }
    const lines = [];
    contents.forEach((c) => { const tk = tokens(c);
      lines.push(tk.map((x) => (x === null ? '\n' : x.raw && /^[\x20-\x7e]*$/.test(x.raw) ? x.raw : '')).join(''));
      cmaps.forEach(({ map, len }) => lines.push(tk.map((x) => { if (x === null) return '\n'; let o = ''; for (let i = 0; i + len <= x.hex.length; i += len) o += map[x.hex.slice(i, i + len)] || ''; return o; }).join(''))); });
    return lines.join('\n');
  }
  /* 압축파일(zip)을 통째로 메모리에 올리지 않고 안의 파일을 하나씩 꺼낸다. file: File 또는 Blob → [{name, bytes()}] */
  async function zipList(file) {
    const buf = async (a, b) => new Uint8Array(await file.slice(a, b).arrayBuffer()), size = file.size;
    const tail = await buf(Math.max(0, size - 70000), size), dv = new DataView(tail.buffer); let at = -1;
    for (let i = tail.length - 22; i >= 0; i--) if (dv.getUint32(i, true) === 0x06054b50) { at = i; break; }
    if (at < 0) return [];
    const count = dv.getUint16(at + 10, true), cdSize = dv.getUint32(at + 12, true), cdAt = dv.getUint32(at + 16, true);
    const cd = await buf(cdAt, cdAt + cdSize), v = new DataView(cd.buffer), out = []; let p = 0;
    for (let i = 0; i < count && p + 46 <= cd.length && v.getUint32(p, true) === 0x02014b50; i++) {
      const flag = v.getUint16(p + 8, true), method = v.getUint16(p + 10, true), csize = v.getUint32(p + 20, true), nlen = v.getUint16(p + 28, true), xlen = v.getUint16(p + 30, true), clen = v.getUint16(p + 32, true), off = v.getUint32(p + 42, true);
      const raw = cd.subarray(p + 46, p + 46 + nlen); let name;
      try { name = new TextDecoder(flag & 0x800 ? 'utf-8' : 'euc-kr', { fatal: true }).decode(raw); } catch (e) { name = new TextDecoder('utf-8').decode(raw); }
      p += 46 + nlen + xlen + clen;
      if (/\/$/.test(name) || (method !== 0 && method !== 8)) continue;
      const dd = v.getUint16(p - (46 + nlen + xlen + clen) + 14, true), made = dd ? `${1980 + (dd >> 9)}-${String((dd >> 5) & 15).padStart(2, '0')}-${String(dd & 31).padStart(2, '0')}` : '';
      out.push({ name: name.split('/').pop(), path: name, made, size: csize, async bytes() {
        const h = await buf(off, off + 30), hv = new DataView(h.buffer), from = off + 30 + hv.getUint16(26, true) + hv.getUint16(28, true), body = await buf(from, from + csize);
        if (method === 0) return body;
        const ds = new DecompressionStream('deflate-raw'), w = ds.writable.getWriter(); w.write(body).catch(() => {}); w.close().catch(() => {});
        return new Uint8Array(await new Response(ds.readable).arrayBuffer());
      } });
    }
    return out;
  }
  /* 파일이 만들어진 날: PDF의 만든 날, 사진의 찍은 날. 글자를 못 읽는 수료증의 날짜 대신 쓴다 */
  function madeOn(buffer) {
    const u = new Uint8Array(buffer), part = (a, b) => { let s = ''; for (let i = Math.max(0, a); i < Math.min(u.length, b); i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, Math.min(u.length, b, i + 8192))); return s; };
    const s = u.length > 600000 ? part(0, 300000) + part(u.length - 300000, u.length) : part(0, u.length);
    const m = /\/CreationDate\s*\(\s*D:(\d{4})(\d{2})(\d{2})/.exec(s) || /CreateDate>\s*(\d{4})-(\d{2})-(\d{2})/.exec(s) || /(20\d{2}):(\d{2}):(\d{2}) \d{2}:\d{2}:\d{2}/.exec(s.slice(0, 70000)) || /\/ModDate\s*\(\s*D:(\d{4})(\d{2})(\d{2})/.exec(s);
    return m && m[2] >= '01' && m[2] <= '12' && m[3] >= '01' && m[3] <= '31' ? `${m[1]}-${m[2]}-${m[3]}` : '';
  }
  LTC.pdfText = { read, cmapOf, tokens, zipList, madeOn };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
