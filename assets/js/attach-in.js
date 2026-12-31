/* 첨부서류 한꺼번에 넣기: 파일 이름(이름_서류_날짜)만 보고 누구의 무슨 서류인지 찾아 서류 대장과 직원 기록에 붙인다. 화면과 무관한 순수 함수만 둔다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  const isDate = (s) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(s || '')) return false; const t = new Date(`${s}T00:00:00Z`); return !isNaN(t) && t.toISOString().slice(0, 10) === s; };
  const nfc = (v) => String(v || '').normalize('NFC'), flat = (v) => nfc(v).replace(/\s/g, ''), digits = (v) => String(v || '').replace(/\D/g, '');
  /* [id, 이름, 제목에서 알아볼 말, 넣는 곳: [서류 이름, 갈래] 또는 기록 종류] */
  const K = (id, label, test, doc, note) => ({ id, label, test, doc, note });
  const KINDS = {
    client: [K('useplan', '개인별장기요양이용계획서', /이용\s*계획/, ['개인별장기요양이용계획서', 'in']), K('equip', '복지용구 급여확인서', /복지\s*용구|급여\s*확/, ['복지용구 급여확인서', 'in']), K('certi', '장기요양인정서', /인정서/, ['장기요양인정서', 'in']), K('med', '투약 서류', /투약|처방/, ['투약 서류', 'in']), K('doctor', '진단서·소견서', /소견서|진단서/, ['진단서·소견서', 'in'])],
    staff: [K('crime', '범죄경력 조회 회신서', /범죄/, ['범죄경력 조회 회신서', 'hire']), K('health', '건강검진', /검진|건강\s*진단/, null, 'health'), K('labor', '근로계약서', /근로\s*계/, ['근로계약서', 'deal']), K('quit', '사직서', /사직/, ['사직서', 'etc']), K('cert', '자격증', /요양보호사|사회복지사|간호|물리치료|작업치료|자격|면허/, null, 'cert')],
  };
  const ETC = { id: 'etc', label: '그 밖의 서류' };
  const kindOf = (who, id) => KINDS[who].find((k) => k.id === id) || ETC;
  const PLACE = (who, k) => (k.note === 'health' ? '직원 기록의 건강검진' : k.note === 'cert' ? '직원 기록의 자격증' : who === 'client' ? '수급자 서류 대장' : '직원 서류 대장');
  const NAME = /^([^_]+)(?:_(\d{4}|\d{6}))?_(.+)_(\d{4}-\d{2}-\d{2}|일자없음)(?:_(\d+))?\.(pdf|jpe?g|png|gif|webp|bmp|tiff?|heic|hwpx?|docx)$/i;
  function hash(s) { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i += 1) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); }

  /* 파일 이름 읽기 → { who, k, n 이름, key 생년월일·인정번호 뒷자리, title, date, seq, ext } | null. dir: 들어 있던 폴더 */
  function read(name, dir) {
    const m = NAME.exec(nfc(name)); if (!m) return null; const title = m[3].trim(), d = flat(dir);
    let who = /수급자/.test(d) ? 'client' : /직원|자격증|종사자|요양보호사/.test(d) ? 'staff' : ''; const find = (w) => KINDS[w].find((k) => k.test.test(title));
    if (!who) who = find('client') ? 'client' : find('staff') ? 'staff' : ''; if (!who) return null;
    let k = find(who); if (!k && who === 'staff' && /자격증/.test(d)) k = kindOf('staff', 'cert');
    const x = { who, k: k ? k.id : 'etc', n: m[1].trim(), key: m[2] || '', title, date: isDate(m[4]) ? m[4] : '', seq: m[5] || '', ext: m[6].toLowerCase() };
    if (x.k === 'health') { const on = /검진일\s*\((\d{4}-\d{2}-\d{2})\)/.exec(title); if (on && isDate(on[1])) x.date = on[1]; }   // 등록한 날이 아니라 검진한 날
    x.tag = (/^\((갱신|재수급|변경)\)/.exec(title) || ['', ''])[1]; x.hash = hash(nfc(name)); return x;
  }
  /* 사람 찾기 → { id, many: [후보 id], why } */
  function match(x, people) {
    const same = people.filter((p) => flat(p.name) === flat(x.n)); if (!same.length) return { id: '', many: [], why: '명단에 없는 이름' };
    const tail = (p) => digits(p.no).slice(0, 10).slice(-4) || String(p.tail || ''), born = (p) => digits(p.birth).slice(2);
    const fit = !x.key ? same : same.filter((p) => { const v = x.who === 'client' ? tail(p) : born(p); return v.length >= 4 && (x.who === 'client' ? v === x.key : x.key.startsWith(v.slice(0, 6)) || v.startsWith(x.key.slice(0, 4))); });
    if (fit.length === 1) return { id: fit[0].id, many: [], why: '' }; if (!fit.length && same.length === 1 && x.key && !(x.who === 'client' ? tail(same[0]) : born(same[0]))) return { id: same[0].id, many: [], why: '' };
    return { id: '', many: (fit.length ? fit : same).map((p) => p.id), why: fit.length > 1 ? `같은 이름이 ${fit.length}명` : x.who === 'client' ? '인정번호가 다름' : '생년월일이 다름' };
  }
  const pathOf = (x, pid) => `${x.who}/${pid}/a${x.hash}.${x.ext}`;
  /* 붙인 파일에 보일 이름: 서류 이름과 날짜 */
  const showName = (x) => { const k = kindOf(x.who, x.k), base = x.k === 'etc' || x.k === 'cert' ? x.title.replace(/[\\/:*?"<>|]/g, ' ') : x.k === 'health' ? (/입사/.test(x.title) ? '입사 전 건강검진' : '건강검진') : k.label; return `${base}${x.tag ? `(${x.tag})` : ''}${x.date ? ` ${x.date}` : ''}${x.seq ? ` ${x.seq}` : ''}.${x.ext}`; };
  const filesOf = (r) => (r && r.file && r.file.path ? [r.file].concat(r.more || []) : []);
  /* 이미 붙어 있는 파일의 주소 */
  function havePaths(data) { const s = new Set(), add = (r) => filesOf(r).forEach((f) => s.add(f.path)); ['clients', 'staff'].forEach((b) => (data[b] || []).forEach((p) => (p.docs || []).forEach(add))); (data.snotes || []).forEach(add); return s; }
  /* 프로그램이 서버에 올려 둔 파일의 크기 합(같은 파일은 한 번만) */
  function used(data) { const m = new Map(); (function walk(v, n) { if (!v || typeof v !== 'object' || n > 9) return; if (typeof v.path === 'string' && Number(v.size)) m.set(v.path, Number(v.size)); (Array.isArray(v) ? v : Object.values(v)).forEach((y) => walk(y, n + 1)); })({ a: data.clients, b: data.staff, c: data.notes, d: data.snotes, e: data.posts, f: data.goods, g: data.org }, 0); return [...m.values()].reduce((a, v) => a + v, 0); }

  const dateIn = (f) => (/(\d{4}-\d{2}-\d{2})/.exec(f.name || '') || ['', ''])[1];
  function join(r, file) { const l = filesOf(r).filter((f) => f.path !== file.path).concat(file), at = (f) => dateIn(f) || r.date || ''; l.sort((a, b) => at(b).localeCompare(at(a)) || String(a.name).localeCompare(String(b.name), 'ko')); r.file = l[0]; if (l.length > 1) r.more = l.slice(1); else delete r.more; return l; }
  const CERT = [['요양보호사', /요양보호사/], ['사회복지사', /사회복지사/], ['간호조무사', /간호조무사/], ['간호사', /간호사/], ['물리치료사', /물리치료/]];
  /* 올린 파일 하나를 그 사람의 서류에 붙인다 → 붙은 곳 { doc } 또는 { rec } | null */
  function place(data, x, pid, size, today, newId) {
    const p = (data[x.who === 'client' ? 'clients' : 'staff'] || []).find((y) => y.id === pid); if (!p) return null;
    const file = { path: pathOf(x, pid), name: showName(x), size: Number(size) || 0 }, k = kindOf(x.who, x.k), N = LTC.notes;
    if (k.note && (x.date || k.note === 'cert')) {
      const mine = (data.snotes || []).filter((r) => r.clientId === pid && r.type === k.note), kind = k.note === 'cert' ? (CERT.find(([, t]) => t.test(x.title)) || ['그 밖'])[0] : /입사/.test(x.title) ? '입사 전 건강검진' : '일반 건강검진';
      let r = k.note === 'health' ? mine.find((y) => y.date === x.date && y.kind === kind) || mine.find((y) => y.date === x.date) : mine.find((y) => filesOf(y).some((f) => f.path === file.path)) || (kind !== '그 밖' && (mine.find((y) => y.kind === kind && y.date === x.date) || mine.find((y) => y.kind === kind && !y.file))) || (kind === '그 밖' && mine.find((y) => !y.file || y.date === x.date)) || (!x.date && mine[0]);
      if (!r && x.date) { const got = N.put(data.snotes || [], { clientId: pid, type: k.note, date: x.date, kind, to: k.note === 'cert' ? (/\d{6,}|제\s*\d/.exec(x.title) ? x.title : '') : '' }, newId); if (!got) return null; data.snotes = got.list; r = got.rec; N.touchFlow(p, r); }
      if (r) { join(r, file); return { rec: r }; }
    }
    const name = k.doc ? k.doc[0] : k.note === 'cert' ? '자격증 사본' : k.note === 'health' ? '건강검진 결과서' : x.title.slice(0, 40), group = k.doc ? k.doc[1] : k.note === 'health' ? 'care' : k.note === 'cert' ? 'hire' : x.who === 'client' ? 'in' : 'etc';
    let d = (p.docs || []).find((y) => y.name === name); const was = d && d.date;
    if (!d) { d = LTC.docs.put(p, { name, kind: group, date: x.date }, newId); if (!d) return null; }
    const own = filesOf(d).map(dateIn), l = join(d, file), ds = l.map(dateIn).concat(was || []).filter(isDate).sort();
    if (x.k === 'crime') { if (!was || own.includes(was)) d.date = ds.filter((y) => isDate(p.join) && y <= p.join).pop() || ds[0] || ''; }   // 채용 전에 확인한 날을 대표 날짜로. 손으로 적은 날은 두고
    else if (ds.length && ds[ds.length - 1] > (was || '')) { d.date = ds[ds.length - 1]; if (was && isDate(d.until) && d.until < today) d.until = ''; }
    return { doc: d };
  }
  /* 종류마다 묶기 → [{ key, who, k, label, to, n, people, size, have }] */
  function groups(items) {
    const m = new Map(); items.forEach((x) => { const key = `${x.who}|${x.k}`; if (!m.has(key)) { const k = kindOf(x.who, x.k); m.set(key, { key, who: x.who, k: x.k, label: k.label, to: PLACE(x.who, k), n: 0, size: 0, have: 0, wait: 0, ids: new Set() }); } const g = m.get(key); if (x.have) { g.have += 1; return; } if (!x.pid) { g.wait += 1; return; } g.n += 1; g.size += x.size; g.ids.add(x.pid); });
    const at = (g) => (g.who === 'client' ? 0 : 100) + (KINDS[g.who].findIndex((k) => k.id === g.k) + 1 || 50); return [...m.values()].map((g) => Object.assign(g, { people: g.ids.size })).sort((a, b) => at(a) - at(b));
  }
  LTC.attachIn = { KINDS, kindOf, read, match, pathOf, showName, havePaths, used, place, groups, hash };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
