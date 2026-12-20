/* 엑셀 97-2003(.xls) 파일 만들기. 은행 대량이체처럼 .xls만 받는 곳에 올릴 표를 만든다.
   외부 라이브러리 없이 시트 하나짜리 파일을 만든다. 칸은 글자 또는 숫자 */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  const u16 = (n) => [n & 255, (n >> 8) & 255];
  const u32 = (n) => [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255];
  const chars = (s) => { const out = []; for (let i = 0; i < s.length; i += 1) out.push(...u16(s.charCodeAt(i))); return out; };
  const rec = (id, data) => u16(id).concat(u16(data.length), data);
  const f64 = (n) => Array.from(new Uint8Array(new Float64Array([n]).buffer));

  // 통합 문서 스트림
  function workbook(rows, widths, sheetName) {
    const strings = [], index = new Map();
    const sst = (s) => { if (!index.has(s)) { index.set(s, strings.length); strings.push(s); } return index.get(s); };
    const cols = Math.max(...rows.map((r) => r.length));
    const cells = [];
    let count = 0;
    rows.forEach((r, y) => r.forEach((v, x) => {
      if (v === '' || v === null || v === undefined) return;
      if (typeof v === 'number') cells.push(rec(0x0203, u16(y).concat(u16(x), u16(17), f64(v))));
      else { count += 1; cells.push(rec(0x00FD, u16(y).concat(u16(x), u16(16), u32(sst(String(v)))))); }
    }));

    const bof = (type) => rec(0x0809, u16(0x0600).concat(u16(type), u16(0x0DBB), u16(0x07CC), u32(0x41), u32(6)));
    const fontName = '맑은 고딕';
    const font = rec(0x0031, u16(220).concat(u16(0), u16(0x7FFF), u16(400), u16(0), [0, 0, 0x81, 0], [fontName.length, 1], chars(fontName)));
    const xf = (format, parent, used) => rec(0x00E0, u16(0).concat(u16(format), u16(parent), [0x20, 0, 0, used], u32(0), u32(0), u16(0x20C0)));
    const name = sheetName || 'Sheet1';
    // 글자 표. 한 레코드에 8224바이트까지라 넘으면 글자와 글자 사이에서 잇는다
    const sstRecs = [];
    let chunk = u32(count).concat(u32(strings.length)), id = 0x00FC;
    strings.forEach((s) => {
      const one = u16(s.length).concat([1], chars(s));
      if (chunk.length + one.length > 8224) { sstRecs.push(rec(id, chunk)); chunk = []; id = 0x003C; }
      chunk = chunk.concat(one);
    });
    sstRecs.push(rec(id, chunk));

    const head = [].concat(bof(5), rec(0x0042, u16(1200)), rec(0x003D, u16(0).concat(u16(0), u16(25000), u16(12000), u16(0x38), u16(0), u16(0), u16(1), u16(600))), rec(0x0022, u16(0)),
      font, font, font, font, font,
      ...Array.from({ length: 15 }, () => xf(0, 0xFFF5, 0xF4)), xf(0, 1, 0), xf(49, 1, 0x04), xf(3, 1, 0x04),
      rec(0x0293, u16(0x8000).concat([0, 0xFF])));
    const tail = [].concat(...sstRecs, rec(0x000A, []));
    const bound = (offset) => rec(0x0085, u32(offset).concat([0, 0], [name.length, 1], chars(name)));
    const globals = head.concat(bound(head.length + bound(0).length + tail.length), tail);
    const sheet = [].concat(bof(0x10),
      ...Array.from({ length: cols }, (x, i) => rec(0x007D, u16(i).concat(u16(i), u16((widths && widths[i]) || 3000), u16(15), u16(0), u16(0)))),
      rec(0x0200, u32(0).concat(u32(rows.length), u16(0), u16(cols), u16(0))),
      ...cells,
      rec(0x023E, u16(0x06B6).concat(u16(0), u16(0), u32(0x40), u16(0), u16(0), u32(0))),
      rec(0x000A, []));
    return globals.concat(sheet);
  }

  // 복합 파일(OLE)에 스트림 하나를 담는다
  function container(stream) {
    const SEC = 512, END = 0xFFFFFFFE, FREE = 0xFFFFFFFF;
    const size = Math.max(4096, Math.ceil(stream.length / SEC) * SEC), nData = size / SEC;
    let nFat = 1;
    while (nFat * 128 < nFat + 1 + nData) nFat += 1;
    const dirAt = nFat, dataAt = nFat + 1;
    const out = new Uint8Array((1 + nFat + 1 + nData) * SEC);
    const v = new DataView(out.buffer);
    [0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1].forEach((b, i) => { out[i] = b; });
    v.setUint16(24, 0x3E, true); v.setUint16(26, 3, true); v.setUint16(28, 0xFFFE, true); v.setUint16(30, 9, true); v.setUint16(32, 6, true);
    v.setUint32(44, nFat, true); v.setUint32(48, dirAt, true); v.setUint32(56, 4096, true);
    v.setUint32(60, END, true); v.setUint32(64, 0, true); v.setUint32(68, END, true); v.setUint32(72, 0, true);
    for (let i = 0; i < 109; i += 1) v.setUint32(76 + i * 4, i < nFat ? i : FREE, true);
    const fat = (i, n) => v.setUint32(SEC + i * 4, n, true);
    for (let i = 0; i < nFat * 128; i += 1) fat(i, FREE);
    for (let i = 0; i < nFat; i += 1) fat(i, 0xFFFFFFFD);
    fat(dirAt, END);
    for (let i = 0; i < nData; i += 1) fat(dataAt + i, i === nData - 1 ? END : dataAt + i + 1);
    const dir = (n, name, type, child, start, len) => {
      const at = (1 + dirAt) * SEC + n * 128;
      for (let i = 0; i < name.length; i += 1) v.setUint16(at + i * 2, name.charCodeAt(i), true);
      v.setUint16(at + 64, name ? (name.length + 1) * 2 : 0, true);
      out[at + 66] = type; out[at + 67] = 1;
      v.setUint32(at + 68, FREE, true); v.setUint32(at + 72, FREE, true); v.setUint32(at + 76, child, true);
      v.setUint32(at + 116, start, true); v.setUint32(at + 120, len, true);
    };
    dir(0, 'Root Entry', 5, 1, END, 0);
    dir(1, 'Workbook', 2, FREE, dataAt, size);
    dir(2, '', 0, FREE, 0, 0); dir(3, '', 0, FREE, 0, 0);
    out.set(stream, (1 + dataAt) * SEC);
    return out;
  }

  /* rows: [[칸, ...], ...] 글자는 글자 그대로, 숫자는 천 단위 쉼표 숫자로. widths: 열 너비(엑셀 단위, 256이 한 글자) */
  LTC.xls = (rows, widths, sheetName) => container(workbook(rows, widths, sheetName));
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
