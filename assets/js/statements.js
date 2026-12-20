/* 공단 청구명세서(.xls) 읽기: 수급자별 명세서 끝의 가산기준금·가산점수·수급자 수·가산금액을 뽑는다.
   예전 엑셀 형식(BIFF8)을 이 브라우저 안에서 직접 읽고, 어디로도 보내지 않는다. 이름은 저장하지 않는다. */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  const fail = (text) => { throw Object.assign(new Error(text), { friendly: true }); };

  /* ---------- 예전 엑셀 파일(.xls) → [{name, rows}] ---------- */
  function workbookStream(bytes) {
    const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const u16 = (o) => dv.getUint16(o, true), u32 = (o) => dv.getUint32(o, true);
    if (bytes.length < 1024 || u32(0) !== 0xe011cfd0) fail('엑셀(.xls) 파일이 아닙니다.');
    const size = 1 << u16(30), mini = 1 << u16(32), cutoff = u32(56), END = 0xfffffffe;
    const at = (sector) => (sector + 1) * size;
    const per = size / 4;
    // FAT이 있는 자리 목록
    const fatSectors = [];
    for (let i = 0; i < 109 && fatSectors.length < u32(44); i++) fatSectors.push(u32(76 + i * 4));
    for (let next = u32(68), guard = 0; next < END && guard < 10000 && fatSectors.length < u32(44); guard++) {
      for (let i = 0; i < per - 1 && fatSectors.length < u32(44); i++) fatSectors.push(u32(at(next) + i * 4));
      next = u32(at(next) + (per - 1) * 4);
    }
    const fat = [];
    fatSectors.forEach((s) => { if (at(s) + size <= bytes.length) for (let i = 0; i < per; i++) fat.push(u32(at(s) + i * 4)); });
    const chain = (start, table) => {
      const out = [];
      for (let s = start, guard = 0; s < END && s < table.length && guard <= table.length; s = table[s], guard++) out.push(s);
      return out;
    };
    const readChain = (start, length) => {
      const list = chain(start, fat), out = new Uint8Array(list.length * size);
      list.forEach((s, i) => out.set(bytes.subarray(at(s), Math.min(bytes.length, at(s) + size)), i * size));
      return length === undefined ? out : out.subarray(0, Math.min(length, out.length));
    };
    const dir = readChain(u32(48)), dd = new DataView(dir.buffer, dir.byteOffset, dir.byteLength);
    let found = null, rootEntry = null;
    for (let o = 0; o + 128 <= dir.length; o += 128) {
      const len = Math.max(0, dd.getUint16(o + 64, true) - 2), type = dir[o + 66];
      let name = '';
      for (let i = 0; i < len && i < 64; i += 2) name += String.fromCharCode(dd.getUint16(o + i, true));
      const entry = { start: dd.getUint32(o + 116, true), size: dd.getUint32(o + 120, true) };
      if (type === 5) rootEntry = entry;
      if (type === 2 && (name === 'Workbook' || name === 'Book') && !found) found = entry;
    }
    if (!found) fail('엑셀 파일 안에서 표를 찾지 못했습니다. 암호가 걸린 파일일 수 있습니다.');
    if (found.size >= cutoff || !rootEntry) return readChain(found.start, found.size);
    // 작은 파일은 작은 칸 묶음 안에 들어 있다
    const miniFatBytes = readChain(u32(60)), md = new DataView(miniFatBytes.buffer, miniFatBytes.byteOffset, miniFatBytes.byteLength);
    const miniFat = [];
    for (let i = 0; i + 4 <= miniFatBytes.length; i += 4) miniFat.push(md.getUint32(i, true));
    const pool = readChain(rootEntry.start, rootEntry.size), list = chain(found.start, miniFat), out = new Uint8Array(list.length * mini);
    list.forEach((s, i) => out.set(pool.subarray(s * mini, s * mini + mini), i * mini));
    return out.subarray(0, found.size);
  }

  function readXls(buffer) {
    const b = workbookStream(new Uint8Array(buffer));
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    const u16 = (o) => dv.getUint16(o, true), u32 = (o) => dv.getUint32(o, true);
    const text = (o, count, wide) => {
      let s = '';
      for (let i = 0; i < count; i++) s += String.fromCharCode(wide ? u16(o + i * 2) : b[o + i]);
      return s;
    };
    const rk = (v) => {
      let n;
      if (v & 2) n = v >> 2;
      else { const t = new DataView(new ArrayBuffer(8)); t.setUint32(4, v & 0xfffffffc, true); n = t.getFloat64(0, true); }
      return v & 1 ? n / 100 : n;
    };
    // 전체 설정: 시트 목록과 글자 모음(SST). 글자 모음은 여러 조각(CONTINUE)에 나뉘어 있다
    const sheets = [], strings = [];
    let pos = 0, sst = null;
    for (; pos + 4 <= b.length;) {
      const id = u16(pos), len = u16(pos + 2), o = pos + 4;
      if (id === 0x0085) {
        const count = b[o + 6], wide = b[o + 7] & 1;
        if (b[o + 5] === 0) sheets.push({ offset: u32(o), name: text(o + 8, count, wide) });
      } else if (id === 0x00fc) { sst = [[o, o + len]]; } else if (id === 0x003c && sst && !sst.done) { sst.push([o, o + len]); } else if (sst) { sst.done = true; }
      pos = o + len;
      if (id === 0x000a) break;
    }
    if (sst) {
      let seg = 0, p = sst[0][0] + 8;
      const total = u32(sst[0][0] + 4);
      const room = () => sst[seg][1] - p;
      const step = () => { seg++; if (seg >= sst.length) return false; p = sst[seg][0]; return true; };
      const need = () => (room() > 0 ? true : step());
      const skip = (n) => { while (n > 0) { if (!need()) return; const k = Math.min(n, room()); p += k; n -= k; } };
      for (let i = 0; i < total; i++) {
        if (!need() || room() < 3) break;
        let count = u16(p); const flags = b[p + 2]; p += 3;
        let wide = flags & 1, runs = 0, ext = 0;
        if (flags & 8) { runs = u16(p); p += 2; }
        if (flags & 4) { ext = u32(p); p += 4; }
        let s = '';
        while (count > 0) {
          if (room() <= 0) { if (!step()) break; wide = b[p] & 1; p += 1; } // 이어지는 조각은 글자 형식을 다시 알려 준다
          const k = Math.min(count, Math.floor(room() / (wide ? 2 : 1)));
          if (k <= 0) { p = sst[seg][1]; continue; }
          s += text(p, k, wide); p += k * (wide ? 2 : 1); count -= k;
        }
        skip(runs * 4 + ext);
        strings.push(s);
      }
    }
    return sheets.map((sheet) => {
      const rows = [];
      const put = (r, c, v) => { if (r > 65535 || c > 255) return; (rows[r] = rows[r] || [])[c] = v; };
      for (let q = sheet.offset; q + 4 <= b.length;) {
        const id = u16(q), len = u16(q + 2), o = q + 4;
        if (id === 0x00fd) put(u16(o), u16(o + 2), strings[u32(o + 6)] || '');
        else if (id === 0x0203) put(u16(o), u16(o + 2), dv.getFloat64(o + 6, true));
        else if (id === 0x027e) put(u16(o), u16(o + 2), rk(u32(o + 6)));
        else if (id === 0x00bd) { const first = u16(o + 2); for (let i = 0; o + 4 + i * 6 + 6 <= o + len - 2; i++) put(u16(o), first + i, rk(u32(o + 4 + i * 6 + 2))); }
        else if (id === 0x0204) put(u16(o), u16(o + 2), text(o + 9, u16(o + 6), b[o + 8] & 1));
        else if (id === 0x0006 && u16(o + 12) !== 0xffff) put(u16(o), u16(o + 2), dv.getFloat64(o + 6, true));
        q = o + len;
        if (id === 0x000a) break;
      }
      const width = rows.reduce((w, r) => Math.max(w, r ? r.length : 0), 0);
      return { name: sheet.name, rows: Array.from(rows, (r) => Array.from({ length: width }, (x, i) => (r && r[i] !== undefined ? r[i] : ''))) };
    });
  }

  /* ---------- 청구명세서에서 가산금 뽑기 ---------- */
  const KINDS = [['방문요양', 'care'], ['방문목욕', 'bath'], ['방문간호', 'nurse'], ['주야간보호', 'day'], ['단기보호', 'short']];
  const flat = (v) => String(v).replace(/\s+/g, '');
  const number = (v) => { const n = typeof v === 'number' ? v : Number(String(v).replace(/[,\s원%]/g, '')); return Number.isFinite(n) ? n : 0; };
  // 인정번호는 그대로 두지 않고, 같은 사람인지 가리는 표시로만 바꿔 쓴다
  const mark = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36); };

  // sheets → [{ ym, kind, count, total, base, amount, points, clients, items: { 표시: [가산금액, 가산기준금, 급여비용 총액] } }]
  function parseStatements(sheets) {
    const groups = {};
    let kind = '', ym = '', who = '', serial = '';
    sheets.forEach(({ rows }) => {
      rows.forEach((row, r) => {
        const labels = row.map(flat);
        const after = (i) => { for (let c = i + 1; c < row.length; c++) if (row[c] !== '') return row[c]; return ''; };
        labels.forEach((t, c) => {
          if (!t) return;
          if (/청구명세서$/.test(t)) { const k = KINDS.find(([name]) => t.includes(name)); kind = k ? k[1] : ''; }
          else if (t.startsWith('당월급여')) { const m = /^(\d{4})\D(\d{1,2})/.exec(flat(after(c))); if (m) ym = `${m[1]}-${m[2].padStart(2, '0')}`; }
          else if (t === '장기요양인정번호') who = flat(after(c));
          else if (t === '기관기호') { const s = labels.indexOf('일련번호'); serial = s >= 0 ? flat(after(s)) : ''; }
        });
        const a = labels.indexOf('가산금액'), b = labels.indexOf('가산기준금');
        if (a < 0 || b < 0 || !rows[r + 1] || !kind || !ym) return;
        const next = rows[r + 1], at = (label) => { const i = labels.indexOf(label); return i < 0 ? 0 : number(next[i]); };
        const g = groups[`${ym}|${kind}`] = groups[`${ym}|${kind}`] || { ym, kind, count: 0, total: 0, base: 0, amount: 0, points: 0, clients: 0, items: {} };
        const item = [at('가산금액'), at('가산기준금'), at('총액')];
        let key = `${mark(who)}-${serial}`;
        while (g.items[key]) key += '+';
        g.items[key] = item;
        g.count += 1; g.amount += item[0]; g.base += item[1]; g.total += item[2];
        g.points = at('점수') || g.points; g.clients = at('수급자수') || g.clients;
      });
    });
    return Object.keys(groups).sort().map((k) => groups[k]);
  }

  // 읽은 묶음을 그달 자료에 넣는다. 같은 명세서를 다시 올리면 그 명세서만 바뀐다
  function applyStatements(month, group, file, at) {
    month.addPaid = month.addPaid || {};
    const slot = month.addPaid[group.kind] = month.addPaid[group.kind] || { items: {} };
    Object.assign(slot.items, group.items);
    Object.assign(slot, { at, file, points: group.points || slot.points || 0, clients: group.clients || slot.clients || 0 });
  }

  LTC.statements = { readXls, parse: parseStatements, apply: applyStatements };
})(typeof window !== 'undefined' ? window : globalThis);
