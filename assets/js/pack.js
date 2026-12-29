/* 브라우저 저장 공간을 아끼려고 글을 줄여 담는다. LTC.pack.enc(글) → 줄인 글, LTC.pack.dec(줄인 글 또는 옛 글) → 원래 글 */
(function (root) {
  const LTC = (root.LTC = root.LTC || {});
  const MARK = '\u0001LZ1', MIN = 4, HB = 17;
  function enc(str) {
    const n = str.length;
    if (n < 64) return str;
    const src = new Uint16Array(n); for (let i = 0; i < n; i += 1) src[i] = str.charCodeAt(i);
    let out = new Uint16Array(Math.max(1024, n >> 1)), o = 0;
    const need = (k) => { if (o + k > out.length) { const b = new Uint16Array(Math.max(out.length * 2, o + k)); b.set(out); out = b; } };
    const num = (v) => { need(5); while (v > 0x3fff) { out[o] = 0x4020 + (v & 0x3fff); o += 1; v = Math.floor(v / 0x4000); } out[o] = 0x20 + v; o += 1; };
    const table = new Int32Array(1 << HB).fill(-1);
    const hash = (i) => (Math.imul(src[i] ^ Math.imul(src[i + 1], 0x9e3779b1) ^ Math.imul(src[i + 2], 0x85ebca6b) ^ Math.imul(src[i + 3], 0xc2b2ae35), 0x27d4eb2f) >>> (32 - HB));
    let i = 0, lit = 0;
    const flush = (end) => { num(end - lit); need(end - lit); out.set(src.subarray(lit, end), o); o += end - lit; };
    while (i + MIN <= n) {
      const h = hash(i), c = table[h]; table[h] = i;
      if (c >= 0 && src[c] === src[i] && src[c + 1] === src[i + 1] && src[c + 2] === src[i + 2] && src[c + 3] === src[i + 3]) {
        let len = MIN; while (i + len < n && src[c + len] === src[i + len]) len += 1;
        flush(i); num(len - MIN); num(i - c);
        const end = i + len; for (let j = i + 1; j < end && j + MIN <= n; j += 2) table[hash(j)] = j;
        i = end; lit = i;
      } else i += 1;
    }
    flush(n);
    let s = MARK + n + ':';
    for (let p = 0; p < o; p += 8192) s += String.fromCharCode.apply(null, out.subarray(p, Math.min(o, p + 8192)));
    return s;
  }
  function dec(s) {
    if (typeof s !== 'string' || s.slice(0, MARK.length) !== MARK) return s;
    const colon = s.indexOf(':', MARK.length), n = Number(s.slice(MARK.length, colon)), out = new Uint16Array(n);
    let p = colon + 1, o = 0;
    const num = () => { let v = 0, m = 1; for (;;) { const u = s.charCodeAt(p) - 0x20; p += 1; v += (u & 0x3fff) * m; if (!(u & 0x4000)) return v; m *= 0x4000; } };
    while (p < s.length) {
      const l = num(); for (let k = 0; k < l; k += 1) { out[o] = s.charCodeAt(p); o += 1; p += 1; }
      if (p >= s.length) break;
      const len = num() + MIN, off = num(); let from = o - off;
      for (let k = 0; k < len; k += 1) { out[o] = out[from]; o += 1; from += 1; }
    }
    if (o !== n) throw new Error('저장된 자료를 풀지 못했습니다.');
    let r = ''; for (let q = 0; q < n; q += 8192) r += String.fromCharCode.apply(null, out.subarray(q, Math.min(n, q + 8192)));
    return r;
  }
  LTC.pack = { enc, dec };
  if (typeof module === 'object') module.exports = LTC.pack;
})(typeof window === 'undefined' ? globalThis : window);
