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
  const x = (s) => String(s === null || s === undefined ? '' : s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const col = (i) => { let s = ''; for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s; };
  const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  /* 파일 묶음 → .xlsx 내용 */
  function zipFiles(files) {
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

  function writeXlsx(rows, sheetName) {
    const width = Math.max(1, ...rows.map((r) => r.length));
    const files = {
      '[Content_Types].xml': head + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
      '_rels/.rels': head + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
      'xl/workbook.xml': head + `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${x(sheetName || 'Sheet1')}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
      'xl/_rels/workbook.xml.rels': head + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
      'xl/worksheets/sheet1.xml': head + `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols><col min="1" max="${width}" width="16" customWidth="1"/></cols><sheetData>${rows.map((r, y) => `<row r="${y + 1}">${r.map((v, i) => (v === '' || v === null || v === undefined ? '' : `<c r="${col(i)}${y + 1}" t="inlineStr"><is><t xml:space="preserve">${x(v)}</t></is></c>`)).join('')}</row>`).join('')}</sheetData></worksheet>`,
    };
    return zipFiles(files);
  }

  /* 서식이 있는 엑셀: 시트 여러 장, 숫자는 숫자로(천 단위 쉼표, 0보다 작으면 ▲), 칸 합치기·테두리·제목·단위.
     sheets [{name, title, law 서식 근거, left 제목 아래 글, unit, widths [칸 너비], land 가로, head [줄], body [묶음: [줄]], note}]
     줄은 칸의 목록이고, 칸은 글·숫자 또는 {v, cs 가로 합침, rs 세로 합침, b 굵게, a 'l'|'c'|'r'}. 합쳐진 자리는 적지 않는다(웹 표와 같다) */
  function gridOf(rows, w) {
    const grid = rows.map(() => Array(w).fill(null)), merges = [];
    rows.forEach((r, y) => { let i = 0; r.forEach((c) => {
      const o = c && typeof c === 'object' ? c : { v: c }, cs = o.cs || 1, rs = o.rs || 1; while (grid[y][i]) i += 1;
      for (let a = 0; a < rs && y + a < rows.length; a += 1) for (let b = 0; b < cs; b += 1) grid[y + a][i + b] = Object.assign({}, o, { v: a || b ? '' : o.v, top: !a && !b });
      if (cs > 1 || rs > 1) merges.push([i, y, i + cs - 1, y + rs - 1]); i += cs;
    }); });
    return { grid, merges };
  }
  // 모양 번호: 0 보통, 1 제목, 2 작은 글(왼쪽), 3 작은 글(오른쪽), 4 머리칸, 5~7 가운데·왼쪽·오른쪽, 8~10 굵은 가운데·왼쪽·오른쪽
  const BOOK_STYLE = (() => {
    const font = (sz, b, c) => `<font>${b ? '<b/>' : ''}<sz val="${sz}"/>${c ? `<color rgb="${c}"/>` : ''}<name val="맑은 고딕"/><family val="3"/></font>`, side = ['left', 'right', 'top', 'bottom'].map((k) => `<${k} style="thin"><color auto="1"/></${k}>`).join('');
    const xf = (f, fill, line, a) => `<xf numFmtId="${a === 'right' ? 164 : 0}" fontId="${f}" fillId="${fill}" borderId="${line}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="${a}" vertical="center" wrapText="1"/></xf>`, LCR = ['center', 'left', 'right'];
    return `${head}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0;&quot;▲&quot;#,##0;0"/></numFmts><fonts count="4">${font(10)}${font(16, 1)}${font(10, 1)}${font(9, 0, 'FF445064')}</fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF1F3F6"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>${side}<diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="12">${xf(0, 0, 0, 'left')}${xf(1, 0, 0, 'center')}${xf(3, 0, 0, 'left')}${xf(3, 0, 0, 'right')}${xf(2, 2, 1, 'center')}${LCR.map((k) => xf(0, 0, 1, k)).join('')}${LCR.map((k) => xf(2, 0, 1, k)).join('')}${xf(0, 0, 0, 'left').replace('vertical="center"', 'vertical="top"')}</cellXfs></styleSheet>`;
  })();
  function bookSheet(f) {
    const w = f.widths.length, size = f.widths.reduce((a, b) => a + b, 0), cols = f.widths.map((v) => v * (f.land ? 125 : 95) / size), rows = [], merges = [];
    // 숫자가 칸보다 길면 엑셀이 ####로 보이므로 그 칸을 넓힌다
    f.body.forEach((b) => gridOf(b, w).grid.forEach((r) => r.forEach((c, i) => { if (c && c.top && typeof c.v === 'number' && !(c.cs > 1)) cols[i] = Math.max(cols[i], Math.round(c.v).toLocaleString('ko-KR').length * 1.15 + (c.v < 0 ? 3 : 2)); })));
    const put = (cells, style, ht) => { const y = rows.length + 1; rows.push(`<row r="${y}" ht="${Math.min(409, Math.ceil(ht))}" customHeight="1">${cells.map((c, i) => { if (!c) return ''; const at = `<c r="${col(i)}${y}" s="${style(c)}"`; return c.v === '' || c.v === null || c.v === undefined ? `${at}/>` : typeof c.v === 'number' ? `${at}><v>${Number.isFinite(c.v) ? c.v : 0}</v></c>` : `${at} t="inlineStr"><is><t xml:space="preserve">${x(c.v)}</t></is></c>`; }).join('')}</row>`); };
    const lines = (v, cw) => String(v === null || v === undefined ? '' : v).split('\n').reduce((a, t) => a + Math.max(1, Math.ceil((t.replace(/[^\x00-\x7f]/g, '##').length + 1) / cw)), 0);
    const wide = (v, style, ht) => { if (w > 1) merges.push(`A${rows.length + 1}:${col(w - 1)}${rows.length + 1}`); put([{ v }].concat(Array(w - 1).fill({ v: '' })), () => style, Math.max(ht, lines(v, cols.reduce((a, b) => a + b, 0)) * 14 + 4)); };
    const block = (list, style) => {
      const g = gridOf(list, w), top = rows.length;
      g.merges.forEach(([a, b, c, d]) => merges.push(`${col(a)}${top + b + 1}:${col(c)}${top + d + 1}`));
      g.grid.forEach((r) => put(r, style, Math.max(19, ...r.map((c, i) => (!c || !c.top || typeof c.v === 'number' ? 0 : (lines(c.v, cols.slice(i, i + (c.cs || 1)).reduce((a, b) => a + b, 0)) * 14 + 5) / (c.rs || 1))))));
    };
    if (f.law) wide(f.law, 2, 16); wide(f.title, 1, 34); wide([f.left, f.unit === '' ? '' : `(단위: ${f.unit || '원'})`].filter(Boolean).join('   '), 3, 18);
    const from = rows.length + 1; block(f.head, () => 4); const repeat = f.head.length ? [from, rows.length] : [1, rows.length];
    // 0번 모양은 엑셀이 기본 칸으로 보아 줄바꿈이 듣지 않는다. 테두리 없는 글은 위쪽에 맞춘 11번을 쓴다(0번과 똑같이 두면 엑셀이 합쳐 버린다)
    f.body.forEach((b) => block(b, (c) => (c.h ? 4 : c.cap ? 11 : (c.b ? 8 : 5) + ['c', 'l', 'r'].indexOf(c.a || (typeof c.v === 'number' ? 'r' : 'c')))));
    if (f.note) wide(f.note, 2, 18);
    return { repeat, xml: `${head}<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="0" workbookViewId="0"><pane ySplit="${repeat[1]}" topLeftCell="A${repeat[1] + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols.map((v, i) => `<col min="${i + 1}" max="${i + 1}" width="${v.toFixed(2)}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.join('')}</sheetData>${merges.length ? `<mergeCells count="${merges.length}">${merges.map((m) => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : ''}<printOptions horizontalCentered="1"/><pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="${f.land ? 'landscape' : 'portrait'}" fitToWidth="1" fitToHeight="0"/><headerFooter><oddFooter>&amp;C&amp;P / &amp;N</oddFooter></headerFooter></worksheet>` };
  }
  function writeBook(sheets) {
    const made = sheets.map(bookSheet), used = new Set(), M = 'http://schemas.openxmlformats.org/', R = `${M}officeDocument/2006/relationships`, T = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
    // 시트 이름: 엑셀이 받지 않는 글자를 빼고 31자까지, 같은 이름은 번호를 붙인다
    const names = sheets.map((f, i) => { const base = String(f.name || f.title || `시트${i + 1}`).replace(/[[\]:*?/\\']/g, ' ').trim().slice(0, 28) || `시트${i + 1}`; let s = base; for (let k = 2; used.has(s.toLowerCase()); k += 1) s = `${base} ${k}`; used.add(s.toLowerCase()); return s; });
    const files = {
      '[Content_Types].xml': `${head}<Types xmlns="${M}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${T}sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${T}styles+xml"/>${made.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${T}worksheet+xml"/>`).join('')}</Types>`,
      '_rels/.rels': `${head}<Relationships xmlns="${M}package/2006/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
      'xl/workbook.xml': `${head}<workbook xmlns="${M}spreadsheetml/2006/main" xmlns:r="${R}"><sheets>${names.map((s, i) => `<sheet name="${x(s)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><definedNames>${made.map((m, i) => `<definedName name="_xlnm.Print_Titles" localSheetId="${i}">'${x(names[i])}'!$${m.repeat[0]}:$${m.repeat[1]}</definedName>`).join('')}</definedNames></workbook>`,
      'xl/_rels/workbook.xml.rels': `${head}<Relationships xmlns="${M}package/2006/relationships">${made.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${made.length + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`,
      'xl/styles.xml': BOOK_STYLE,
    };
    made.forEach((m, i) => { files[`xl/worksheets/sheet${i + 1}.xml`] = m.xml; });
    return zipFiles(files);
  }

  /* 명단이 아니라 일지·평가 같은 기록 서식인가: 윗줄에 제목만 홀로 적힌 칸으로 가린다. 명단·목록·현황은 아니다 */
  const isPaper = (rows) => (rows || []).slice(0, 8).some((r) => { const c = (r || []).map((v) => String(v == null ? '' : v).replace(/\s/g, '')).filter(Boolean);
    return c.length > 0 && c.length <= 2 && c[0].length <= 60 && !/명단|목록|명부|현황|대장/.test(c[0]) && /업무수행일지|상담일지|업무일지|평가지|위험도|선별검사|인지기능평가|결과평가|급여제공계획|급여제공기록|상담기록/.test(c[0]); });

  LTC.sheet = { isPaper, writeXlsx, writeBook, gridOf, parseText, decodeText, parseHtml, readSheets, serialDate, clean, mapHeader, detect, toFields };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
