/* 고친 부분만 서버에 올리는 셈. 화면도 서버도 건드리지 않는 순수한 계산만 둔다.
   LTC.sync.digest(자료) → 묶음마다 짧은 지문, diff(지문, 자료) → 바뀐 묶음(없으면 null), merge(자료, 바뀐 묶음) → 합친 자료
   묶음: 번호(id)가 있는 목록은 한 건씩, 달별 자료는 달 안의 항목씩, 그 밖의 묶음은 이름 하나씩.
   merge는 서버의 care_payroll_merge와 같은 결과를 내야 한다. */
(function (root) {
  const LTC = (root.LTC = root.LTC || {});
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const isMap = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  const put = (o, k, v) => Object.defineProperty(o, k, { value: v, enumerable: true, configurable: true, writable: true });
  const clean = (d) => { const o = JSON.parse(JSON.stringify(d)); delete o.loadError; return o; };
  // 이름 순서가 달라도 같은 글이 되게 적는다 (서버는 이름 순서를 지키지 않는다)
  function text(v) {
    if (Array.isArray(v)) return '[' + v.map(text).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + text(v[k])).join(',') + '}';
    return JSON.stringify(v);
  }
  function hash(v) {
    const t = text(v); let a = 0xdeadbeef, b = 0x41c6ce57;
    for (let i = 0; i < t.length; i += 1) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
  }
  const DEEP = { months: 1 }; // 두 겹으로 나누는 묶음
  function isList(v) {
    if (!Array.isArray(v) || !v.length) return false;
    const seen = new Set();
    return v.every((x) => isMap(x) && typeof x.id === 'string' && x.id && !seen.has(x.id) && seen.add(x.id));
  }
  const kindOf = (k, v) => (isList(v) ? 'l' : isMap(v) ? (DEEP[k] && Object.values(v).every(isMap) ? 'd' : 'm') : 'k');
  const each = (o, f) => { const r = {}; Object.keys(o).forEach((k) => put(r, k, f(o[k]))); return r; };
  function mark(k, v) {
    const t = kindOf(k, v);
    return { t, v: t === 'l' ? v.map((x) => [x.id, hash(x)]) : t === 'd' ? each(v, (m) => each(m, hash)) : t === 'm' ? each(v, hash) : hash(v) };
  }
  function digest(data) { const d = clean(data), r = {}; Object.keys(d).forEach((k) => put(r, k, mark(k, d[k]))); return r; }

  function diffMap(was, now) {
    const set = {}, del = Object.keys(was).filter((k) => !has(now, k));
    Object.keys(now).forEach((k) => { if (!has(was, k) || was[k] !== hash(now[k])) put(set, k, now[k]); });
    return Object.keys(set).length || del.length ? { set, del } : null;
  }
  const NONE = hash([]); // 비어 있던 목록에 새로 넣는 것도 목록으로 보내야 나눠 올릴 수 있다
  function diff(base, data) {
    const d = clean(data), p = { v: 1, keys: {}, drop: Object.keys(base).filter((k) => !has(d, k)), lists: {}, maps: {}, deep: {} };
    let any = p.drop.length > 0;
    Object.keys(d).forEach((k) => {
      const v = d[k]; let b = has(base, k) ? base[k] : null, t = kindOf(k, v); if (b && b.t === 'k' && b.v === NONE && t === 'l') b = { t: 'l', v: [] };
      if (b && b.t === 'l' && Array.isArray(v) && !v.length) t = 'l'; // 목록을 다 비운 때
      if (!b || b.t !== t) { put(p.keys, k, v); any = true; return; }
      if (t === 'k') { if (b.v !== hash(v)) { put(p.keys, k, v); any = true; } return; }
      if (t === 'm') { const m = diffMap(b.v, v); if (m) { put(p.maps, k, m); any = true; } return; }
      if (t === 'd') {
        const m = { set: {}, del: Object.keys(b.v).filter((s) => !has(v, s)), sub: {} };
        Object.keys(v).forEach((s) => { if (!has(b.v, s)) { put(m.set, s, v[s]); return; } const x = diffMap(b.v[s], v[s]); if (x) put(m.sub, s, x); });
        if (m.del.length || Object.keys(m.set).length || Object.keys(m.sub).length) { put(p.deep, k, m); any = true; }
        return;
      }
      const was = new Map(b.v), ids = new Set(v.map((x) => x.id));
      const set = v.filter((x) => was.get(x.id) !== hash(x)), del = b.v.map((x) => x[0]).filter((id) => !ids.has(id));
      // 있던 것은 제자리에, 새것은 끝에 붙는다. 그 순서와 다를 때만 순서를 함께 보낸다
      const plain = b.v.map((x) => x[0]).filter((id) => ids.has(id)).concat(set.map((x) => x.id).filter((id) => !was.has(id)));
      const moved = v.some((x, i) => x.id !== plain[i]);
      if (set.length || del.length || moved) { put(p.lists, k, Object.assign({ set, del }, moved ? { order: v.map((x) => x.id) } : {})); any = true; }
    });
    return any ? p : null;
  }

  /* 한꺼번에 보내기에 너무 큰 묶음에서 목록의 새 기록·고친 기록을 max 글자까지만 떼어 낸다. 나눌 것이 없으면 null.
     떼어 낸 것을 올린 뒤에는 advance로 지문을 옮기고 diff를 다시 하면 남은 것만 나온다 */
  function piece(p, max) {
    if (JSON.stringify(p).length <= max) return null;
    const out = { v: 1, keys: {}, drop: [], lists: {}, maps: {}, deep: {} }; let size = 0, n = 0, left = 0;
    Object.keys(p.lists).forEach((k) => p.lists[k].set.forEach((x) => {
      const len = JSON.stringify(x).length; if (left || (n && size + len > max)) { left += 1; return; }
      size += len; n += 1; if (!has(out.lists, k)) put(out.lists, k, { set: [], del: [] }); out.lists[k].set.push(x);
    }));
    return n && left ? out : null;
  }
  function advance(base, p) {
    const r = Object.assign({}, base);
    Object.keys(p.lists).forEach((k) => { const m = new Map(r[k].t === 'l' ? r[k].v : []); p.lists[k].set.forEach((x) => m.set(x.id, hash(x))); put(r, k, { t: 'l', v: Array.from(m) }); });
    return r;
  }

  const mergeMap = (o, m) => { const r = {}; if (isMap(o)) Object.keys(o).forEach((k) => { if (!m.del.includes(k)) put(r, k, o[k]); }); Object.keys(m.set).forEach((k) => put(r, k, m.set[k])); return r; };
  function merge(data, p) {
    const d = clean(data);
    p.drop.forEach((k) => { delete d[k]; });
    Object.keys(p.keys).forEach((k) => put(d, k, p.keys[k]));
    Object.keys(p.maps).forEach((k) => put(d, k, mergeMap(d[k], p.maps[k])));
    Object.keys(p.deep).forEach((k) => {
      const m = p.deep[k], o = mergeMap(d[k], m);
      Object.keys(m.sub).forEach((s) => put(o, s, mergeMap(o[s], m.sub[s])));
      put(d, k, o);
    });
    Object.keys(p.lists).forEach((k) => {
      const m = p.lists[k], fresh = new Map(m.set.map((x) => [x.id, x])), gone = new Set(m.del);
      let out = (Array.isArray(d[k]) ? d[k] : []).filter((x) => !gone.has(x && x.id)).map((x) => { const id = x && x.id; if (!fresh.has(id)) return x; const n = fresh.get(id); fresh.delete(id); return n; });
      out = out.concat([...fresh.values()]);
      if (m.order) { const at = new Map(m.order.map((id, i) => [id, i])); out = out.map((x, i) => [at.has(x && x.id) ? at.get(x.id) : 1e9 + i, x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]); }
      put(d, k, out);
    });
    return clean(d);
  }
  // 바뀐 묶음의 이름표. 두 기기가 같은 묶음을 고쳤는지 견줄 때 쓴다
  function units(p) {
    const r = p.drop.concat(Object.keys(p.keys)).map((k) => k);
    Object.keys(p.maps).forEach((k) => { r.push(...Object.keys(p.maps[k].set).concat(p.maps[k].del).map((s) => k + '/' + s)); });
    Object.keys(p.deep).forEach((k) => { const m = p.deep[k]; r.push(...Object.keys(m.set).concat(m.del).map((s) => k + '/' + s)); Object.keys(m.sub).forEach((s) => r.push(...Object.keys(m.sub[s].set).concat(m.sub[s].del).map((f) => k + '/' + s + '/' + f))); });
    Object.keys(p.lists).forEach((k) => { r.push(...p.lists[k].set.map((x) => x.id).concat(p.lists[k].del).map((id) => k + '/' + id)); });
    return r;
  }
  // 두 기기가 같은 묶음을 서로 다르게 고친 것의 수 (위아래로 겹치는 것도 센다)
  function clash(mine, theirs) {
    if (!mine || !theirs) return 0;
    const b = new Set(units(theirs)), up = new Set(); b.forEach((u) => { const a = u.split('/'); for (let i = 1; i < a.length; i += 1) up.add(a.slice(0, i).join('/')); });
    return units(mine).filter((u) => { const a = u.split('/'); return up.has(u) || a.some((x, i) => b.has(a.slice(0, i + 1).join('/'))); }).length;
  }
  /* 다른 기기에서 이미 지운 것은 지운 대로 둔다. 이 기기에서 (화면이 저절로 채운 것까지) 고쳤다고 되살리면 지운 사람·기록이 다시 나온다 → 뺀 수 */
  function giveWay(mine, theirs) {
    let n = 0; if (!mine || !theirs) return n;
    Object.keys(mine.lists).forEach((k) => { const t = theirs.lists[k], m = mine.lists[k]; if (!t || !t.del.length) return; const gone = new Set(t.del), left = m.set.filter((x) => !gone.has(x.id)); n += m.set.length - left.length; m.set = left; if (m.order) m.order = m.order.filter((id) => !gone.has(id)); if (!m.set.length && !m.del.length && !m.order) delete mine.lists[k]; });
    return n;
  }
  const none = (p) => !p || !(p.drop.length || ['keys', 'maps', 'deep', 'lists'].some((k) => Object.keys(p[k]).length));
  /* 합친 수급자: 남긴 분의 was에 없앤 등록 번호가 적혀 있다. 예전 자료를 가진 기기가 그 등록이나 기록을 다시 올려도 남긴 분에게 모으고, 똑같은 기록은 하나만 둔다.
     from: 합친 표시가 더 있을 수 있는 자료(서버의 것) → 고친 수 */
  function fold(data, from) {
    const cs = Array.isArray(data.clients) ? data.clients : [], to = new Map(); let n = 0;
    ((from && Array.isArray(from.clients)) ? from.clients : []).forEach((c) => { const o = Array.isArray(c.was) && c.was.length && cs.find((x) => x.id === c.id); if (o && text(o.was) !== text(c.was)) { o.was = c.was.slice(); n += 1; } });
    cs.forEach((c) => (Array.isArray(c.was) ? c.was : []).forEach((id) => { if (id && id !== c.id) to.set(id, c.id); })); if (!to.size) return n;
    const bare = (x) => { const o = Object.assign({}, x); delete o.id; delete o.file; if (o.type) { delete o.at; delete o.staffId; delete o.ag; } return text(o); };
    const turn = (v) => {
      if (typeof v === 'string') { if (to.has(v)) { n += 1; return to.get(v); } return v; }
      if (Array.isArray(v)) { const was = n; let hit = null; const out = v.map((x) => { const b = n, y = turn(x); if (n !== b && isMap(y) && typeof y.id === 'string') (hit = hit || new Set()).add(y); return y; }); if (n === was) return v; if (!hit) return out; const have = new Set(out.filter((x) => !hit.has(x)).map((x) => bare(x))); return out.filter((x) => !hit.has(x) || !have.has(bare(x))); }
      if (isMap(v)) { const was = n, o = {}; Object.keys(v).forEach((k) => { if (k === 'id' && typeof v[k] === 'string' && v[k].startsWith('ag-') && to.has(v[k].slice(3))) { n += 1; put(o, k, `ag-${to.get(v[k].slice(3))}`); } else if (to.has(k)) { n += 1; if (!has(v, to.get(k))) put(o, to.get(k), turn(v[k])); } else put(o, k, turn(v[k])); }); return n === was ? v : o; }
      return v;
    };
    if (cs.some((c) => to.has(c.id))) { data.clients = cs.filter((c) => !to.has(c.id)); n += 1; }
    Object.keys(data).forEach((k) => { if (k !== 'clients') data[k] = turn(data[k]); });
    if (Array.isArray(data.formDocs)) { const seen = new Set(), l = data.formDocs.filter((x) => { if (!x || !x.id) return true; if (seen.has(x.id)) return false; seen.add(x.id); return true; }); if (l.length !== data.formDocs.length) data.formDocs = l; }
    return n;
  }
  LTC.sync = { hash, giveWay, none, fold, digest, diff, piece, advance, merge, units, clash, text, clean };
  if (typeof module !== 'undefined') module.exports = LTC.sync;
})(typeof window !== 'undefined' ? window : globalThis);
