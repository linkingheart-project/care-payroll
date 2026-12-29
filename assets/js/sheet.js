/* 표 읽기: 붙여 넣은 글자, CSV, 엑셀(.xlsx)을 [[칸, 칸, ...], ...]으로 바꾸고 제목 줄을 항목에 맞춘다.
   외부 라이브러리 없이 이 브라우저 안에서만 열고, 어디로도 보내지 않는다. */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  const MAX_ROWS = 30000, MAX_COLS = 80;
  const MAX_UNZIPPED = 40 * 1024 * 1024;

  const fail = (text) => { throw Object.assign(new Error(text), { friendly: true }); };
  const pad = (n) => String(n).padStart(2, '0');

  /* ---------- 글자로 된 표 ---------- */

  function splitTable(text, delimiter, useQuotes) {
    const rows = [];
    let row = [], cell = '', quoted = false;
    const endCell = () => { row.push(cell.trim()); cell = ''; };
    const endRow = () => { endCell(); rows.push(row); row = []; };
    for (let i = 0; i < text.length; i += 1) {
      const c = text[i];
      if (quoted) {
        if (c !== '"') cell += c;
        else if (text[i + 1] === '"') { cell += '"'; i += 1; } else quoted = false;
      } else if (c === '"' && useQuotes && cell === '') quoted = true;
      else if (c === delimiter) endCell();
      else if (c === '\n') endRow();
      else if (c !== '\r') cell += c;
    }
    if (cell !== '' || row.length) endRow();
    return quoted ? null : rows;
  }

  function parseText(text) {
    const t = String(text || '').replace(/^\ufeff/, '').replace(/\r\n?/g, '\n');
    const head = t.split('\n').slice(0, 10).join('\n');
    const delimiter = head.includes('\t') ? '\t' : ',';
    // 따옴표가 닫히지 않았으면 따옴표를 보통 글자로 본다
    return tidy(splitTable(t, delimiter, true) || splitTable(t, delimiter, false));
  }

  // 빈 줄과 오른쪽 빈 열을 없앤다
  function tidy(rows) {
    const full = rows.filter((r) => r.some((c) => c !== ''));
    if (full.length > MAX_ROWS) fail(`줄이 ${MAX_ROWS.toLocaleString('ko-KR')}개를 넘습니다. 필요한 줄만 남기고 다시 시도하세요.`);
    const width = Math.min(MAX_COLS, full.reduce((w, r) => {
      let n = r.length;
      while (n && r[n - 1] === '') n -= 1;
      return Math.max(w, n);
    }, 0));
    return full.map((r) => Array.from({ length: width }, (_, i) => r[i] || ''));
  }

  function decodeText(bytes) {
    if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch (e) {
      return new TextDecoder('euc-kr').decode(bytes); // 한국어 엑셀이 저장한 CSV
    }
  }

  /* ---------- XML, HTML 조각 ---------- */

  const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
  const decode = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (all, k) => {
    if (k[0] !== '#') return ENTITIES[k.toLowerCase()] || all;
    const code = /^#x/i.test(k) ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
  });
  const attr = (s, name) => {
    const m = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`).exec(s);
    return m ? decode(m[1] === undefined ? m[2] : m[1]) : '';
  };
  // <x:태그 속성>내용</x:태그> 를 모두 찾는다
  const tags = (xml, name) => Array.from(xml.matchAll(new RegExp(`<(?:\\w+:)?${name}(\\s[^>]*?)?(?:/>|>([\\s\\S]*?)</(?:\\w+:)?${name}>)`, 'g')))
    .map((m) => ({ attrs: m[1] || '', body: m[2] || '' }));
  const textOf = (xml) => tags(xml.replace(/<(?:\w+:)?rPh[\s\S]*?<\/(?:\w+:)?rPh>/g, ''), 't').map((t) => decode(t.body)).join('');

  // 확장자는 .xls 인데 속은 HTML 표인 파일. 국내 업무 프로그램이 자주 내보낸다
  function parseHtml(html) {
    const rows = Array.from(html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)).map((tr) => {
      const row = [];
      Array.from(tr[1].matchAll(/<t[dh]\b([^>]*)>([\s\S]*?)<\/t[dh]>/gi)).forEach((c) => {
        row.push(decode(c[2].replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim());
        const span = Math.min(MAX_COLS, Number((/colspan\s*=\s*["']?(\d+)/i.exec(c[1]) || [])[1]) || 1);
        for (let i = 1; i < span; i += 1) row.push('');
      });
      return row;
    });
    return tidy(rows);
  }

  /* ---------- 엑셀(.xlsx): ZIP 안의 XML ---------- */

  function zipEntries(bytes) {
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let end = bytes.length - 22;
    while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end -= 1;
    if (end < 0) fail('엑셀 파일이 깨져 있어 열 수 없습니다. 엑셀에서 다시 저장한 뒤 시도하세요.');
    const entries = {};
    let at = v.getUint32(end + 16, true);
    for (let i = v.getUint16(end + 10, true); i > 0; i -= 1) {
      if (v.getUint32(at, true) !== 0x02014b50) break;
      const nameLength = v.getUint16(at + 28, true);
      const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLength));
      entries[name] = { method: v.getUint16(at + 10, true), size: v.getUint32(at + 20, true), offset: v.getUint32(at + 42, true) };
      at += 46 + nameLength + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
    }
    return { v, bytes, entries, budget: MAX_UNZIPPED };
  }

  async function unzip(zip, name) {
    const e = zip.entries[name];
    if (!e) return '';
    const start = e.offset + 30 + zip.v.getUint16(e.offset + 26, true) + zip.v.getUint16(e.offset + 28, true);
    const packed = zip.bytes.subarray(start, start + e.size);
    if (e.method === 0) return new TextDecoder().decode(packed);
    if (e.method !== 8) fail('지원하지 않는 방식으로 압축된 엑셀 파일입니다. 엑셀에서 다시 저장한 뒤 시도하세요.');
    const reader = new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    const decoder = new TextDecoder();
    let text = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return text + decoder.decode();
      zip.budget -= value.length;
      if (zip.budget < 0) { reader.cancel(); fail('엑셀 파일이 너무 큽니다. 필요한 표만 새 파일로 저장한 뒤 시도하세요.'); }
      text += decoder.decode(value, { stream: true });
    }
  }

  // 1900년 기준 날짜 번호를 'YYYY-MM-DD'로
  function serialDate(n) {
    const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(n) * 86400000);
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  }

  function dateStyles(xml) {
    const custom = {};
    tags(xml, 'numFmt').forEach((f) => { custom[attr(f.attrs, 'numFmtId')] = attr(f.attrs, 'formatCode'); });
    const xfs = (tags(xml, 'cellXfs')[0] || { body: '' }).body;
    return tags(xfs, 'xf').map((x) => {
      const id = Number(attr(x.attrs, 'numFmtId'));
      if (custom[id] !== undefined) return /[yd년일]/i.test(custom[id].replace(/"[^"]*"|\[[^\]]*\]|\\./g, ''));
      return (id >= 14 && id <= 17) || id === 22 || (id >= 27 && id <= 36) || (id >= 50 && id <= 58);
    });
  }

  const columnIndex = (ref) => {
    const letters = (/^[A-Z]+/.exec(ref) || [''])[0];
    return Array.from(letters).reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
  };

  function sheetRows(xml, shared, isDate, base1904) {
    const rows = [];
    tags(xml, 'row').forEach((r) => {
      const row = [];
      tags(r.body, 'c').forEach((c) => {
        const ref = columnIndex(attr(c.attrs, 'r'));
        const at = ref >= 0 ? ref : row.length;
        if (at >= MAX_COLS) return;
        const type = attr(c.attrs, 't');
        const raw = decode((tags(c.body, 'v')[0] || { body: '' }).body);
        let value = raw;
        if (type === 's') value = shared[Number(raw)] || '';
        else if (type === 'inlineStr') value = textOf(c.body);
        else if (type === 'b') value = raw === '1' ? 'O' : 'X';
        else if (type === 'e') value = '';
        else if (type === 'd') value = raw.slice(0, 10);
        else if (type !== 'str' && raw !== '') {
          const n = Number(raw);
          value = isDate[Number(attr(c.attrs, 's'))] ? serialDate(n + (base1904 ? 1462 : 0)) : String(Number(n.toPrecision(15)));
        }
        while (row.length < at) row.push('');
        row[at] = value.replace(/\s+/g, ' ').trim();
      });
      rows.push(row);
    });
    return tidy(rows);
  }

  async function readXlsx(bytes) {
    const zip = zipEntries(bytes);
    const book = await unzip(zip, 'xl/workbook.xml');
    if (!book) fail('엑셀 통합 문서(.xlsx)가 아닙니다. 엑셀에서 .xlsx로 저장한 뒤 시도하세요.');
    const targets = {};
    tags(await unzip(zip, 'xl/_rels/workbook.xml.rels'), 'Relationship').forEach((r) => {
      const target = attr(r.attrs, 'Target');
      targets[attr(r.attrs, 'Id')] = target[0] === '/' ? target.slice(1) : 'xl/' + target.replace(/^\.\//, '');
    });
    const find = (name) => Object.values(targets).find((t) => t.toLowerCase().endsWith(name.toLowerCase())) || 'xl/' + name;
    const shared = tags(await unzip(zip, find('sharedStrings.xml')), 'si').map((s) => textOf(s.body));
    const isDate = dateStyles(await unzip(zip, find('styles.xml')));
    const base1904 = /date1904\s*=\s*["'](1|true)["']/.test(book);
    const sheets = [];
    for (const s of tags(book, 'sheet')) {
      const id = attr(s.attrs, '(?:\\w+:)?id');
      if (attr(s.attrs, 'state') || !targets[id]) continue; // 숨긴 시트는 건너뛴다
      const rows = sheetRows(await unzip(zip, targets[id]), shared, isDate, base1904);
      if (rows.length) sheets.push({ name: attr(s.attrs, 'name'), rows });
    }
    return sheets;
  }

  /* 파일 내용 → [{name, rows}] */
  async function readSheets(buffer) {
    const bytes = new Uint8Array(buffer);
    if (!bytes.length) fail('빈 파일입니다.');
    if (bytes[0] === 0x50 && bytes[1] === 0x4b) return readXlsx(bytes);
    if (bytes[0] === 0xd0 && bytes[1] === 0xcf) {
      // 예전 엑셀(.xls): 읽을 수 있으면 읽는다. 인쇄 창에서 받은 파일은 쪽마다 시트가 나뉘어 있어 한 장으로 이어 붙인 것을 맨 앞에 둔다
      if (LTC.xlsRead) {
        let old = null;
        try { old = LTC.xlsRead.read(buffer).map((s) => ({ name: s.name, rows: s.rows.map((r) => r.map((v) => (v == null ? '' : String(v)))) })).filter((s) => s.rows.length); } catch (e) { old = null; }
        if (old && old.length) return old.length > 1 ? [{ name: '', rows: old.flatMap((s) => s.rows.filter((r) => r.some((v) => v !== ''))) }].concat(old) : old;
      }
      fail('암호가 걸렸거나 예전 형식(.xls)인 엑셀 파일입니다. 엑셀에서 열어 암호 없이 .xlsx로 저장하거나, 표를 복사해 붙여 넣으세요.');
    }
    const text = decodeText(bytes);
    const rows = /^\s*(<|\ufeff<)/.test(text) && /<table\b/i.test(text) ? parseHtml(text) : parseText(text);
    return rows.length ? [{ name: '', rows }] : [];
  }

  /* ---------- 열 이름을 항목에 맞추기 ---------- */

  const clean = (h) => String(h).replace(/\([^)]*\)|\[[^\]]*\]/g, '').replace(/[\s·.,*:_/~-]/g, '');

  // fields: [{id, label, exact: 똑같아야 하는 이름들, part: 들어 있기만 해도 되는 이름들}]
  function mapHeader(cells, fields) {
    const heads = cells.map(clean);
    const mapping = cells.map(() => '');
    const used = new Set();
    const take = (test) => heads.forEach((h, i) => {
      if (!h || mapping[i]) return;
      const f = fields.find((x) => !used.has(x.id) && test(x, h));
      if (f) { mapping[i] = f.id; used.add(f.id); }
    });
    take((f, h) => clean(f.label) === h || f.exact.includes(h) || f.part.includes(h));
    take((f, h) => f.part.some((p) => h.includes(p)));
    return mapping;
  }

  /* 앞쪽 줄에서 제목 줄을 찾는다. key 항목이 있어야 제목 줄로 본다. 없으면 header는 -1 */
  function detect(rows, fields, key, guess) {
    let best = { header: -1, mapping: null, score: 0 };
    rows.slice(0, 15).forEach((r, i) => {
      const mapping = mapHeader(r, fields);
      const score = mapping.includes(key) ? mapping.filter(Boolean).length : 0;
      if (score > best.score) best = { header: i, mapping, score };
    });
    return { header: best.header, mapping: best.mapping || (guess ? guess(rows) : (rows[0] || []).map(() => '')) };
  }

  // [항목, 화면 이름, 똑같아야 하는 이름들, 들어 있기만 해도 되는 이름들]
  const toFields = (list) => list.map(([id, label, exact, part]) => ({ id, label, exact, part }));

  /* 표 → 엑셀(.xlsx) 파일. 모든 칸을 글자로 넣어 계좌번호나 0으로 시작하는 번호가 바뀌지 않게 한다 */
  const CRC = (() => { const t = []; for (let n = 0; n < 256; n += 1) { let c = n; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t.push(c >>> 0); } return t; })();
  const crc32 = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i += 1) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  function writeXlsx(rows, sheetName) {
    const x = (s) => String(s === null || s === undefined ? '' : s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const col = (i) => { let s = ''; for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s; };
    const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
    const width = Math.max(1, ...rows.map((r) => r.length));
    const files = {
      '[Content_Types].xml': head + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
      '_rels/.rels': head + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
      'xl/workbook.xml': head + `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${x(sheetName || 'Sheet1')}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
      'xl/_rels/workbook.xml.rels': head + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
      'xl/worksheets/sheet1.xml': head + `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols><col min="1" max="${width}" width="16" customWidth="1"/></cols><sheetData>${rows.map((r, y) => `<row r="${y + 1}">${r.map((v, i) => (v === '' || v === null || v === undefined ? '' : `<c r="${col(i)}${y + 1}" t="inlineStr"><is><t xml:space="preserve">${x(v)}</t></is></c>`)).join('')}</row>`).join('')}</sheetData></worksheet>`,
    };
    const enc = new TextEncoder(), parts = [], dir = [];
    let at = 0;
    const u16 = (n) => [n & 255, (n >> 8) & 255], u32 = (n) => [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255];
    Object.entries(files).forEach(([name, text]) => {
      const body = enc.encode(text), label = enc.encode(name);
      const mid = u16(20).concat(u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc32(body)), u32(body.length), u32(body.length), u16(label.length), u16(0));
      parts.push(Uint8Array.from(u32(0x04034b50).concat(mid)), label, body);
      dir.push(Uint8Array.from(u32(0x02014b50).concat(u16(20), mid, u16(0), u16(0), u16(0), u32(0), u32(at))), label);
      at += 30 + label.length + body.length;
    });
    const dirSize = dir.reduce((a, b) => a + b.length, 0), count = Object.keys(files).length;
    const all = parts.concat(dir, [Uint8Array.from(u32(0x06054b50).concat(u16(0), u16(0), u16(count), u16(count), u32(dirSize), u32(at), u16(0)))]);
    const out = new Uint8Array(all.reduce((a, b) => a + b.length, 0));
    let o = 0; all.forEach((b) => { out.set(b, o); o += b.length; });
    return out;
  }

  LTC.sheet = { writeXlsx, parseText, decodeText, parseHtml, readSheets, serialDate, clean, mapHeader, detect, toFields };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
