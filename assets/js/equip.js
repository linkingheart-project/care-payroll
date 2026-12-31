/* 복지용구: 품목별 급여방식·사용 가능 햇수·급여 한도(「복지용구 급여범위 및 급여기준 등에 관한 고시」 별표 2)와 연 한도액 계산.
   화면과 무관한 순수 함수만 둔다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  // [id, 품목명, 급여방식(buy 구입 · rent 대여 · both 구입 또는 대여), 사용 가능 햇수(0은 없음), 급여 한도(개), 같은 품목으로 보는 묶음]
  const ITEMS = [
    ['toilet', '이동변기', 'buy', 5, 1], ['diaper', '기저귀센서', 'buy', 3, 1], ['bathchair', '목욕의자', 'buy', 5, 1], ['oral', '구강세척기(마우스피스형)', 'buy', 5, 1],
    ['walker', '성인용보행기', 'buy', 5, 2], ['handle', '안전손잡이', 'buy', 0, 10], ['socks', '미끄럼방지양말', 'buy', 0, 6], ['mat', '미끄럼방지매트·미끄럼방지액', 'buy', 0, 5],
    ['urinal', '간이변기', 'buy', 0, 2], ['cane', '지팡이', 'buy', 2, 1], ['cushion', '욕창예방방석', 'buy', 3, 1], ['posture', '자세변환용구', 'buy', 0, 5],
    ['pants', '요실금팬티', 'buy', 0, 4], ['tag', '배회감지기(태그형)', 'buy', 2, 2], ['hip', '고관절보호대', 'buy', 2, 1], ['fall', '낙상알림시스템', 'buy', 5, 1],
    ['wheel', '수동휠체어', 'rent', 5, 1], ['ebed', '전동침대', 'rent', 10, 1, 'bed'], ['mbed', '수동침대', 'rent', 10, 1, 'bed'], ['tub', '이동욕조', 'rent', 5, 1],
    ['lift', '목욕리프트', 'rent', 3, 1], ['gps', '배회감지기', 'rent', 5, 1],
    ['mattress', '욕창예방매트리스', 'both', 3, 1], ['rampout', '경사로(실외용)', 'rent', 8, 1], ['rampin', '경사로(실내용)', 'buy', 2, 6], ['transfer', '이승보조기기', 'both', 5, 1], ['talk', '대화형 정서지원기기', 'both', 5, 1],
  ].map(([id, name, mode, years, max, group]) => ({ id, name, mode, years, max, group: group || id }));
  const itemOf = (id) => ITEMS.find((x) => x.id === id);
  const YEAR_LIMIT = 1600000; // 연 한도액. 설정에서 고칠 수 있게 기본값으로만 쓴다
  const MODE = { buy: '구입', rent: '대여', both: '구입 또는 대여' };

  const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
  const p2 = (n) => String(n).padStart(2, '0');
  const dayNo = (s) => Math.round(Date.UTC(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10))) / 86400000);
  const addYears = (date, n) => { const y = Number(date.slice(0, 4)) + n, md = date.slice(4); return md === '-02-29' ? `${y}-02-28` : `${y}${md}`; };
  const dayBefore = (date) => { const d = new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)) - 1)); return `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}`; };

  /* 연 한도액 적용기간: 인정 유효기간 시작일부터 1년 단위. 시작일을 모르면 그해 1월 1일~12월 31일 */
  function windowOf(certFrom, today, limits) {
    // 공단 급여확인서에 적힌 적용구간이 있으면 그것을 따른다. 적힌 구간이 끝났으면 거기서부터 1년씩 잇는다
    const l = (limits || []).filter((x) => isDate(x.from) && isDate(x.to) && x.from <= today); if (l.length) { const hit = l.find((x) => x.to >= today); if (hit) return { from: hit.from, to: hit.to, guess: false, paper: true }; certFrom = l.map((x) => x.from).sort().pop(); }
    if (!isDate(certFrom) || certFrom > today) return { from: `${today.slice(0, 4)}-01-01`, to: `${today.slice(0, 4)}-12-31`, guess: true };
    let from = certFrom;
    while (addYears(from, 1) <= today) from = addYears(from, 1);
    return { from, to: dayBefore(addYears(from, 1)), guess: false };
  }

  // 대여는 걸친 달 수만큼 월 대여료를 센다(일할 계산은 하지 않는 어림값)
  const monthsIn = (from, to) => (from > to ? 0 : (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5, 7)) - Number(from.slice(5, 7)) + 1);
  function costIn(r, win) {
    const amount = Math.max(0, Number(r.amount) || 0);
    if (r.kind === 'rent') { const a = r.date > win.from ? r.date : win.from, b = isDate(r.to) && r.to < win.to ? r.to : win.to; return amount * monthsIn(a, b); }
    return r.date >= win.from && r.date <= win.to ? amount * Math.max(1, Number(r.qty) || 1) : 0;
  }
  const active = (r, today) => r.kind === 'rent' && r.date <= today && (!isDate(r.to) || r.to >= today);

  /* ---------- 복지용구 급여확인서 ----------
     서식의 품목 [id, 이름, 구입·대여, 우리 품목, 다르게 적히는 이름]. 앞의 20가지는 서식에 늘 있고(가능 아니면 불필요), extra는 새로 생긴 품목이라 적혀 있을 때만 본다 */
  const FORM = [
    ['toilet', '이동변기', 'buy', ['toilet']], ['bathchair', '목욕의자', 'buy', ['bathchair']], ['handle', '안전손잡이', 'buy', ['handle']],
    ['nonslip', '미끄럼방지용품', 'buy', ['socks', 'mat'], ['미끄럼방지양말', '미끄럼방지매트', '미끄럼방지액']], ['urinal', '간이변기', 'buy', ['urinal']], ['cane', '지팡이', 'buy', ['cane']], ['cushion', '욕창예방방석', 'buy', ['cushion']],
    ['posture', '자세변환용구', 'buy', ['posture']], ['mattress-buy', '욕창예방매트리스', 'buy', ['mattress']], ['walker', '성인용보행기', 'buy', ['walker'], ['보행기']], ['pants', '요실금팬티', 'buy', ['pants']], ['rampin', '경사로(실내용)', 'buy', ['rampin']],
    ['wheel', '수동휠체어', 'rent', ['wheel']], ['ebed', '전동침대', 'rent', ['ebed']], ['mbed', '수동침대', 'rent', ['mbed']], ['mattress-rent', '욕창예방매트리스', 'rent', ['mattress']], ['tub', '이동욕조', 'rent', ['tub']],
    ['lift', '목욕리프트', 'rent', ['lift']], ['gps', '배회감지기', 'rent', ['gps']], ['rampout', '경사로(실외용)', 'rent', ['rampout']],
    ['diaper', '기저귀센서', 'buy', ['diaper'], [], 1], ['oral', '구강세척기', 'buy', ['oral'], [], 1], ['tag', '배회감지기(태그형)', 'buy', ['tag'], [], 1], ['hip', '고관절보호대', 'buy', ['hip'], [], 1], ['fall', '낙상알림시스템', 'buy', ['fall'], [], 1],
    ['transfer-buy', '이승보조기기', 'buy', ['transfer'], [], 1], ['talk-buy', '대화형정서지원기기', 'buy', ['talk'], [], 1], ['transfer-rent', '이승보조기기', 'rent', ['transfer'], [], 1], ['talk-rent', '대화형정서지원기기', 'rent', ['talk'], [], 1],
  ].map(([id, name, kind, items, also, extra]) => ({ id, name, kind, items, also: also || [], extra: !!extra }));
  const ORDER = ['toilet', 'bathchair', 'handle', 'nonslip', 'urinal', 'cane', 'cushion', 'posture', 'mattress-buy', 'walker', 'pants', 'rampin', 'wheel', 'ebed', 'mbed', 'mattress-rent', 'tub', 'lift', 'gps', 'rampout'];
  const formOf = (id) => FORM.find((x) => x.id === id);
  /* 글자 읽기가 한두 획 틀린 이름도 찾는다: 첫소리·가운뎃소리·끝소리 셋 가운데 몇 개가 다른지로 잰다(한 글자 전체가 다르면 1) */
  const cut = (c) => { const n = c.charCodeAt(0) - 0xac00; return n < 0 || n > 11171 ? null : [Math.floor(n / 588), Math.floor(n % 588 / 28), n % 28]; };
  const gap = (a, b) => { if (a === b) return 0; const x = cut(a), y = cut(b); return !x || !y ? 1 : ((x[0] !== y[0]) + (x[1] !== y[1]) + (x[2] !== y[2])) / 3; };
  /* 글에서 이름과 비슷한 곳들 → [{ at, end, cost }] (겹치지 않는 것은 뒤에서 고른다) */
  function near(text, name, limit) {
    const n = name.length, m = text.length, max = limit == null ? n * 0.25 : limit, out = []; let prev = Array.from({ length: n + 1 }, (_, i) => ({ c: i, at: 0 }));
    for (let j = 1; j <= m; j += 1) { const cur = [{ c: 0, at: j }]; for (let i = 1; i <= n; i += 1) { const s = prev[i - 1].c + gap(text[j - 1], name[i - 1]), d = prev[i].c + 1, u = cur[i - 1].c + 1; cur[i] = s <= d && s <= u ? { c: s, at: prev[i - 1].at } : d <= u ? { c: d, at: prev[i].at } : { c: u, at: cur[i - 1].at }; } if (cur[n].c <= max + 1e-9) out.push({ at: cur[n].at, end: j, cost: cur[n].c }); prev = cur; }
    return out;
  }
  const bare = (v) => String(v || '').normalize('NFKC').replace(/[^가-힣A-Za-z0-9]/g, '');
  /* 한 칸의 글에서 품목을 찾는다. side: 구입 칸이면 buy, 대여 칸이면 rent, 나뉘지 않았으면 '' */
  const NAMES = FORM.flatMap((f) => [f.name].concat(f.also).map((n) => ({ f, n: bare(n) })));
  function itemsIn(text, side) {
    const t = bare(text), hits = []; NAMES.forEach(({ f, n }) => near(t, n).forEach((h) => hits.push(Object.assign(h, { f, n, r: h.cost / n.length })))); hits.sort((a, b) => a.r - b.r || b.n.length - a.n.length);
    const got = [], used = []; hits.forEach((h) => { if (used.some((u) => h.at < u.end && u.at < h.end)) return; used.push(h); got.push(h); });
    return got.sort((a, b) => a.at - b.at).map((h) => { const twin = FORM.filter((x) => x.name === h.f.name), rent = twin.find((x) => x.kind === 'rent'), buy = twin.find((x) => x.kind === 'buy'); let f = h.f; if (rent && buy) f = side === 'rent' ? rent : side === 'buy' ? buy : null; else if (f.id === 'gps' && side === 'buy') f = formOf('tag'); return { f, twin: rent && buy ? [buy, rent] : null, cost: h.cost, at: h.at }; });
  }
  const DAY = '(20\\d{2})\\s*[.,]\\s*(\\d{1,2})\\s*[.,]\\s*(\\d{1,2})';
  function terms(text) { const out = [], re = new RegExp(`${DAY}[.,]?\\s*[~∼〜\\-–]\\s*${DAY}`, 'g'); let m; while ((m = re.exec(text))) { const a = `${m[1]}-${p2(m[2])}-${p2(m[3])}`, b = `${m[4]}-${p2(m[5])}-${p2(m[6])}`; if (real(a) && real(b) && a < b) out.push({ from: a, to: b, at: m.index }); } return out; }
  const real = (s) => { const d = new Date(`${s}T00:00:00Z`); return isDate(s) && !isNaN(d) && d.toISOString().slice(0, 10) === s; };
  /* 적용구간: 시작일부터 1년씩, 유효기간에 걸친 것만 */
  function chain(start, from, until) { const out = []; if (!isDate(start) || !isDate(until)) return out; let d = start; if (isDate(from)) while (addYears(d, -1) > addYears(from, -1)) d = addYears(d, -1); for (; d <= until && out.length < 8; d = addYears(d, 1)) { const e = dayBefore(addYears(d, 1)); out.push({ from: d, to: e < until ? e : until }); } return out; }
  /* 급여확인서 글 → { from, until, limits: [{from, to}], marks: {품목: can·no}, got: [{name, code, id}], weak: 확실하지 않은 까닭들 } */
  function readPaper(text, alt) {
    const a = readOne(text); if (!alt) return a; const b = readOne(alt), ok = (x) => x.until && !x.weak.includes('until');
    if (!ok(a) && ok(b)) { a.from = b.from; a.until = b.until; a.weak = a.weak.filter((x) => x !== 'until'); } if ((!a.limits.length || a.weak.includes('limits')) && b.limits.length) { a.limits = b.limits; a.weak = a.weak.filter((x) => x !== 'limits'); }
    // 두 번 읽은 것이 서로 다른 품목은 비워 둔다
    const m = {}; new Set(Object.keys(a.marks).concat(Object.keys(b.marks))).forEach((k) => { const x = a.marks[k], y = b.marks[k]; if (!x || !y || x === y) m[k] = x || y; }); a.marks = m; if (b.got.length > a.got.length) a.got = b.got;
    a.weak = a.weak.filter((x) => x !== 'label' && x !== 'items').concat(FORM.some((f) => !f.extra && !m[f.id]) ? ['items'] : []); return a;
  }
  function readOne(text) {
    const lines = String(text || '').normalize('NFKC').split('\n').map((x) => x.replace(/[ \t\u00a0]{4,}/g, ' | ').trim()).filter(Boolean), flatLine = lines.map(bare), out = { from: '', until: '', limits: [], marks: {}, got: [], weak: [] };
    const find = (label, from, to, limit) => { let best = null; for (let i = from; i < (to == null ? lines.length : to); i += 1) { const h = near(flatLine[i], bare(label), limit).sort((a, b) => a.cost - b.cost)[0]; if (h && (!best || h.cost < best.cost - 0.01)) best = { i, cost: h.cost, end: h.end }; } return best; };
    const note = find('유의사항', 0, null, 0.7) || find('수급자는연한도액적용구간동안', 0, null, 3), stop = note ? note.i : lines.length;
    const lim = find('연한도액적용구간', 0, stop, 2.4), body = find('복지용구급여내용', 0, stop, 2), can = find('사용이가능한', 0, stop, 1.4) || find('가능한', 0, stop, 0.34), no = find('사용이불필요한', 0, stop, 1.8) || find('불필요한', 0, stop, 0.7), got = find('발행일현재', 0, stop, 1.2) || find('제공받은복지용구', 0, stop, 1.8), day = find('발행일자', got ? got.i + 1 : 0, stop, 1);
    // 유효기간과 연 한도액 적용구간(1년씩)
    const top = lines.slice(0, body ? body.i : can ? can.i : stop).join(' ').replace(/(\d)\s*,\s*(?=\d{1,2}\s*[.,]\s*\d{1,2}(?!\d{2}))/g, '$1.'), days = (x) => dayNo(x.to) - dayNo(x.from), all = terms(top), year = all.filter((x) => days(x) >= 363 && days(x) <= 366);
    const label = /유\s*효\s*기\s*간/.exec(top), long = all.filter((x) => days(x) > 366 && days(x) < 3700), span = (label && all.find((x) => x.at > label.index && x.at - label.index < 40)) || long[0] || (all.length > 1 && all[0].from === all[1].from ? all[0] : null);
    if (span && days(span) < 3700 && days(span) > 150) { out.from = span.from; out.until = span.to; }
    let lims = year.filter((x) => x !== span || (lim && year.length === 1)).map(({ from, to }) => ({ from, to })).filter((x, i, l) => l.findIndex((y) => y.from === x.from) === i).sort((a, b) => a.from.localeCompare(b.from));
    // 적용구간은 같은 날짜로 1년씩 이어진다. 한두 구간을 못 읽었으면 읽은 구간에서 이어 채운다
    if (lims.length && lims.every((x) => x.from.slice(5) === lims[0].from.slice(5)) && out.until) lims = chain(lims[0].from, out.from, out.until); else if (lims.length > 1 && lims.some((x) => x.from.slice(5) !== lims[0].from.slice(5))) out.weak.push('limits');
    out.limits = lims; if (!out.until || !Array.from({ length: 8 }, (_, i) => dayBefore(addYears(out.from, i + 1))).includes(out.until)) out.weak.push('until');
    // 가능·불필요 칸. 이름표를 찾지 못한 칸은 품목을 정하지 않는다
    const part = (a, b) => { const left = [], right = []; let mixed = false, vague = false; for (let i = a; i < b; i += 1) { let raw = lines[i].replace(/^.{0,14}?(?:(?:불\s*필\s*요|가\s*능)\s*한(?=\s|[|ㅣ│,.:：_])|사\s*용\s*이.{0,8}?한(?=\s|[|ㅣ│,])|복\s*지\s*용\s*구(?!\s*급)|복\s*지\s*용(?=\s))\s*/, ''); const cell = raw.split(/\s*[|ㅣ│]\s*/).filter((x) => bare(x).length); if (!cell.length) continue; if (cell.length > 1) { left.push(cell.slice(0, -1).join(' ')); right.push(cell[cell.length - 1]); } else { mixed = true; const k = itemsIn(cell[0], ''), b2 = k.filter((x) => x.f && x.f.kind === 'buy').length, r2 = k.filter((x) => x.f && x.f.kind === 'rent').length; if (b2 && r2) {
        // 구입·대여 칸이 한 줄로 붙어 읽혔으면 대여 품목이 처음 나오는 데서 가른다. 그 바로 앞의 욕창예방매트리스는 어느 칸 것인지 알 수 없어 정하지 않는다
        const t = bare(cell[0]), rentAt = Math.min(...k.filter((x) => x.f && x.f.kind === 'rent').map((x) => x.at)), buyAt = Math.max(...k.filter((x) => x.f && x.f.kind === 'buy').map((x) => x.at)), clean = buyAt < rentAt;
        if (k.some((x) => x.twin && (!clean || (x.at > buyAt && x.at < rentAt)))) vague = true; left.push(clean ? t.slice(0, rentAt) : t); right.push(clean ? t.slice(rentAt) : t);
      } else (r2 ? right : left).push(cell[0]); } } const gps = itemsIn(right.join(' '), 'rent').some((x) => x.f.id === 'gps'); const sure = (x) => !(vague && x.twin); return { l: itemsIn(left.join(' '), 'buy').filter(sure).filter((x) => (x.f.kind === 'buy' || x.twin) && !(mixed && gps && x.f.id === 'tag')), r: itemsIn(right.join(' '), 'rent').filter(sure).filter((x) => x.f.kind === 'rent'), stray: itemsIn(left.join(' '), 'rent').filter((x) => !x.twin && x.f.kind === 'rent' && x.f.id !== 'gps').concat(itemsIn(right.join(' '), 'buy').filter((x) => !x.twin && x.f.kind === 'buy' && x.f.id !== 'tag')), mixed }; };
    const end = got ? got.i : day ? day.i : stop, put = (p, v) => p.l.concat(p.r, p.stray).forEach(({ f }) => { if (!f) return; out.marks[f.id] = out.marks[f.id] && out.marks[f.id] !== v ? '?' : v; });
    const head = body && (!can || body.i < can.i) ? body.i + 1 : can ? can.i : lim ? lim.i + 1 : -1; // '사용이 가능한'을 못 읽었으면 '복지용구 급여내용' 다음 줄부터
    // 품목은 늘 같은 차례로 적힌다. 차례가 처음으로 돌아가면 그 줄은 불필요 칸이다
    const seq = (l) => l.map((h) => ORDER.indexOf((h.f || {}).id)).filter((n) => n >= 0), back = (x, y) => { const p = seq(x), q = seq(y); return p.length && q.length && q[0] < p[p.length - 1]; }, restart = (i) => { const up = part(head, i), at = part(i, i + 1); return back(up.l, at.l) || back(up.r, at.r); };
    let turn = no ? no.i : 0; if (head >= 0 && no && no.i - 1 > head && restart(no.i - 1)) turn = no.i - 1; else if (head >= 0 && !no) for (let i = head + 1; i < end && !turn; i += 1) if (restart(i)) turn = i; // '불필요한'을 못 읽었으면 차례가 돌아가는 줄을 찾는다
    if (turn && head >= 0 && head < turn) { put(part(head, turn), 'can'); put(part(turn, end), 'no'); } else out.weak.push('label');
    Object.keys(out.marks).forEach((k) => { if (out.marks[k] === '?') delete out.marks[k]; });
    if (FORM.some((f) => !f.extra && !out.marks[f.id])) out.weak.push('items');
    // 이미 받은 품목: 이름 [제품 번호]
    if (got) { const t = lines.slice(got.i, day ? day.i : Math.min(stop, got.i + 6)).join(' ').replace(/[|ㅣ│]/g, ' '), re = /([가-힣][가-힣()\s]{2,18}?)\s*[[(]\s*([0-9A-Za-z|?\-\s.]{3,18})\s*[\])]/g; let m; while ((m = re.exec(t))) { const h = itemsIn(m[1], '')[0]; if (h) { const f = h.f || h.twin[0]; out.got.push({ name: h.twin ? h.twin[0].name : f.name, code: m[2].replace(/\s/g, ''), id: h.twin ? h.twin[0].items[0] : f.items[0] }); } else out.got.push({ name: m[1].trim(), code: m[2].replace(/\s/g, ''), id: '' }); } }
    return out;
  }
  /* 지금 쓰는 급여확인서(유효기간 안) */
  const certOf = (c, today) => { const p = c && c.equipCert; return p && isDate(p.until) && p.until >= today && (!isDate(p.from) || p.from <= today) ? p : null; };
  /* 이 품목을 구입·대여해도 되나: can · no · ''(확인서가 없거나 적히지 않음) */
  function allowed(c, itemId, kind, today) { const p = certOf(c, today), f = p && FORM.find((x) => x.items.includes(itemId) && (x.kind === kind || !FORM.some((y) => y !== x && y.items.includes(itemId) && y.kind === kind))); return f ? ((p.can || []).includes(f.id) ? 'can' : (p.no || []).includes(f.id) ? 'no' : '') : ''; }

  /* 수급자 한 명의 복지용구 현황과 확인할 일 */
  function summary(records, client, today, limit) {
    const paper = certOf(client, today), win = windowOf(client.certFrom, today, (paper || {}).limits), list = records.filter((r) => r.clientId === client.id && r.kind !== 'fix' && isDate(r.date) && itemOf(r.itemId));
    const used = list.reduce((a, r) => a + costIn(r, win), 0), max = Number(limit) || YEAR_LIMIT, warns = [];
    if (used > max) warns.push({ level: 'err', text: `연 한도액을 ${(used - max).toLocaleString('ko-KR')}원 넘었습니다` });
    const groups = {};
    list.forEach((r) => { const it = itemOf(r.itemId); (groups[it.group] = groups[it.group] || []).push(r); });
    Object.values(groups).forEach((rs) => {
      const it = itemOf(rs[0].itemId), name = it.group === 'bed' ? '전동침대·수동침대' : it.name;
      const rents = rs.filter((r) => active(r, today)), buys = rs.filter((r) => r.kind === 'buy');
      const since = it.years ? addYears(today, -it.years) : win.from;
      const bought = buys.filter((r) => r.date > since && r.date <= (it.years ? today : win.to)).reduce((a, r) => a + Math.max(1, Number(r.qty) || 1), 0);
      if (bought > it.max) warns.push({ level: 'err', text: `${name}: ${it.years ? `사용 가능 햇수 ${it.years}년 안에` : '연 한도액 적용기간 안에'} ${bought}개를 구입했습니다 (한도 ${it.max}개)` });
      if (rents.length > it.max) warns.push({ level: 'err', text: `${name}: 같은 품목을 ${rents.length}개 대여 중입니다 (한도 ${it.max}개)` });
      if (rents.length && bought) warns.push({ level: 'err', text: `${name}: 구입과 대여를 함께 하고 있습니다` });
      rs.forEach((r) => { const m = itemOf(r.itemId).mode; if (m !== 'both' && m !== r.kind) warns.push({ level: 'err', text: `${itemOf(r.itemId).name}: ${MODE[m]}만 되는 품목인데 ${MODE[r.kind]}(으)로 적었습니다` }); });
    });
    if (paper) { const now = list.filter((r) => (active(r, today) || (r.kind === 'buy' && r.date >= win.from)) && r.date >= paper.from && allowed(client, r.itemId, r.kind, today) === 'no'); Array.from(new Set(now.map((r) => itemOf(r.itemId).name))).forEach((n) => warns.push({ level: 'err', text: `${n}: 급여확인서에 사용이 불필요한 품목으로 적혀 있습니다` })); }
    list.filter((r) => active(r, today) && isDate(r.to) && dayNo(r.to) - dayNo(today) <= 31).forEach((r) => warns.push({ level: 'warn', text: `${itemOf(r.itemId).name}: 대여가 ${r.to}에 끝납니다` }));
    return { win, paper, list, used, limit: max, left: Math.max(0, max - used), warns, renting: list.filter((r) => active(r, today)).length };
  }

  /* 대여 정기점검: 빌린 다음 달부터 매월 한 번 이상, 분기마다 한 번은 방문(복지용구 평가 매뉴얼 5번, 고시 제5조제3호).
     months: [{ym, need, recs, u}], quarters: [{q, need, ok}], lack: 이번 달이나 이번 분기에 할 일이 남음 */
  function visits(records, notes, c, year, today) {
    const now = today.slice(0, 7), rents = (records || []).filter((r) => r.clientId === c.id && r.kind === 'rent' && isDate(r.date)), out = isDate(((c.flow || {}).end || {}).date) ? c.flow.end.date.slice(0, 7) : '';
    const recs = (notes || []).filter((r) => r.type === 'gear' && r.clientId === c.id).sort((a, b) => a.date.localeCompare(b.date)), seen = (r) => r.method === '방문' || !!(r.x || {}).noGo;
    const months = Array.from({ length: 12 }, (_, i) => { const ym = `${year}-${String(i + 1).padStart(2, '0')}`, l = recs.filter((r) => r.date.slice(0, 7) === ym), on = ym <= now && (!out || ym <= out) && rents.some((r) => r.date.slice(0, 7) < ym && (!isDate(r.to) || r.to.slice(0, 7) >= ym)); return { ym, need: on, recs: l, u: l.length ? 'done' : !on ? 'none' : ym < now ? 'over' : 'todo' }; });
    const quarters = [0, 1, 2, 3].map((q) => { const m = months.slice(q * 3, q * 3 + 3), need = m.some((x) => x.need), ok = m.some((x) => x.recs.some(seen)), last = `${year}-${String(q * 3 + 3).padStart(2, '0')}`; return { q: q + 1, need, ok, u: ok ? 'done' : !need ? 'none' : last < now ? 'over' : 'todo' }; });
    const m = months.find((x) => x.ym === now), q = quarters[Math.floor((Number(now.slice(5)) - 1) / 3)], here = year === now.slice(0, 4);
    return { rents, months, quarters, lack: here && ((m.need && !m.recs.length) || (q.need && !q.ok && Number(now.slice(5)) % 3 === 0)) };
  }

  LTC.equip = { visits, FORM, formOf, readPaper, chain, certOf, allowed, ITEMS, MODE, YEAR_LIMIT, itemOf, windowOf, costIn, active, summary };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
