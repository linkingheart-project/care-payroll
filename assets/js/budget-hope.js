/* 희망이음 예산서(예산서목록 · 공문용 예산서내역 엑셀) 읽기. 표에서 과목과 금액을 찾아 기정예산으로 만든다.
   화면과 무관한 순수 함수만 둔다. 직원 이름은 어디에도 담지 않는다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {}, D = LTC.bdoc, { sum } = D, SIDES = ['income', 'cost'], NAME = { income: '세입', cost: '세출' };
  const stop = (text) => { const e = new Error(text); e.friendly = true; throw e; };
  const bare = (v) => String(v == null ? '' : v).normalize('NFKC').replace(/[\sㆍ·.,:：_~\-/()[\]{}<>「」○□■※*]/g, '');
  const HEADS = D.PAYS, cats = (side, rule) => (side === 'income' ? [D.SELF, D.FUND] : HEADS.flatMap((h) => [`${h}(직접비)`, `${h}(간접비)`])).concat(D.choices({ regime: rule || 0, code: '' }, side)); // 고를 수 있는 과목 전체
  const ALIAS = { 본인부담금: '본인부담금수입', 본인부담수입: '본인부담금수입', 공단부담금: '장기요양급여수입', 공단부담금수입: '장기요양급여수입', 장기요양급여비용수입: '장기요양급여수입', 직원식대: '직원식재료비수입', 기타후생경비: '기타운영비', 공공요금: '공공요금및제세공과금', 제세공과금: '공공요금및제세공과금', 직원식사대: '직원식재료비수입', 직원식비: '직원식재료비수입', 입소비용수입: '입소이용비용수입', 예금이자수입: '기타예금이자수입', 공공요금및각종세금공과금: '공공요금및제세공과금', 공공요금및제세공과: '공공요금및제세공과금' };
  const table = {}; SIDES.forEach((s) => { table[s] = {}; cats(s, 0).forEach((c) => { table[s][bare(c)] = c; const n = D.nameOf(c); if (!table[s][bare(n)] && !HEADS.includes(n)) table[s][bare(n)] = c; }); });

  /* 과목 이름을 우리 과목으로 바꾼다. 인건비는 직접비·간접비를 알아야 정해진다 */
  function find(side, raw, dir) {
    let s = bare(raw), code = (/^\d{3,4}/.exec(s) || [''])[0]; s = s.replace(/^\d{3,4}(?=[가-힣])/, ''); if (/^가산금수입.*(제외|미반영)/.test(s)) s = '가산금수입비율제외'; else s = s.replace(/^(가산금수입).*반영$/, '$1');
    s = s.replace(/^(퇴직급여및퇴직적립금|퇴직급여충당금|퇴직금적립금|퇴직적립금|퇴직금)(?=직접|간접|$)/, '퇴직금및퇴직적립금').replace(/^(사회보험료|4대보험부담금)/, '사회보험부담금').replace('일용잡금', '일용잡급'); s = ALIAS[s] || s;
    const way = /직접/.test(s.slice(-3)) ? '직접비' : /간접/.test(s.slice(-3)) ? '간접비' : /^직접/.test(bare(dir)) ? '직접비' : /^간접/.test(bare(dir)) ? '간접비' : '', head = side === 'cost' && HEADS.find((h) => bare(h) === s.replace(/(직접|간접)비?$/, ''));
    if (head) return way ? { cat: `${head}(${way})` } : { cat: '', pay: head }; if (table[side][s]) return { cat: table[side][s] };
    if (code && !s) { const hit = cats(side, 0).filter((c) => (D.account(side, c) || {}).code === Number(code)); if (hit.length === 1) return { cat: hit[0] }; const h = HEADS.find((n) => (D.account('cost', `${n}(직접비)`) || {}).code === Number(code)); if (side === 'cost' && h) return { cat: '', pay: h }; } return { cat: '' };
  }
  const sideOf = (v) => { const s = bare(v); if (/세입.*세출|세출.*세입/.test(s)) return ''; const m = /^(세입|수입|세출|지출)(부|내역|명세|예산|총괄|계|합계|총계|소계|금액|항목|과목|$)/.exec(s); return !m ? '' : /세입|수입/.test(m[1]) ? 'income' : 'cost'; };
  // 금액 열의 순서: 경정·추경 > 당해 > 예산액 > 금액. 전년도·증감 열은 고르지 않는다
  function weight(v) {
    const s = bare(v).replace(/(원|천원|[A-Z])$/, ''); if (!s || /증감|비교|전년|전회|전기|기정|예산차|증액|감액|집행|결산|잔액|비율|차액|구분|산출|예산서|일자|코드/.test(s)) return 0;
    if (/(경정|추경|변경후|최종|확정|수정)(예산)?(금액|액)?$/.test(s)) return 5; if (/(금년|당해|당년|해당|현년|본년|금회|당기)(연도|년도|도)?(예산)?(금액|액)?$/.test(s)) return 4;
    if (/^(세입|세출|20\d\d년?도?)?(본|당초)?예산(액|금액|현액|합계|총액)?$|^(당초|본예산)액?$/.test(s)) return 3; return /^(금액|편성액|계상액|예산편성액|총금액)$/.test(s) ? 2 : 0;
  }
  const isTotal = (s) => /^(세입|세출|수입|지출)?(합계|총계|총합계|계|예산합계|예산총계)$|^(세입|세출)소계$/.test(s), isSub = (s) => !isTotal(s) && !s.endsWith('회계') && (/(소계|합계|총계)$/.test(s) || /^[관항목]계$/.test(s) || /[가-힣]계$/.test(s));
  const NAMES = /^(목|목명|목과목|계정과목명|계정명|계정과목|예산과목명|과목명|과목|세목명|세목|과목코드|계정코드)$/;
  // 제목 줄 찾기: 과목 열이 있고 같은 줄이나 바로 위 두 줄에 금액 열이 있어야 한다
  function header(rows, i) {
    const low = rows[i].map(bare), names = low.map((s, k) => (NAMES.test(s) ? k : -1)).filter((k) => k >= 0); if (!names.length) return null; const exact = low.findIndex((s) => s === '목' || s === '목명'); if (exact < 0 && (rows[i + 1] || []).some((v) => ['목', '목명'].includes(bare(v)))) return null;
    const col = (re) => { for (let j = i; j >= Math.max(0, i - 1); j -= 1) { const k = rows[j].findIndex((v) => re.test(bare(v))); if (k >= 0) return k; } return -1; };
    for (let j = i; j >= Math.max(0, i - 2); j -= 1) { const pick = rows[j].map((v, k) => ({ col: k, w: weight(v), label: String(v).replace(/\s+/g, ' ').slice(0, 40) })).filter((x) => x.w && !/증감|비교/.test(bare((rows[j - 1] || [])[x.col]))).sort((a, b) => b.w - a.w || b.col - a.col); if (pick.length) return { cat: exact >= 0 ? exact : names.find((k) => /명$/.test(low[k])) || names[0], sub: low.findIndex((s) => /^세목명?$/.test(s)), dir: col(/직접.*간접|직간접|인건비구분/), side: col(/세입.*세출|^세입출구분$|^수지구분$|^구분$/), why: col(/^산출(근거|내역|기초)/), pick }; } return null;
  }
  /* 시트 한 장: 과목 줄과 합계 줄, 그리고 연도·차수·기관기호·단위 같은 실마리 */
  function scan(name, rows) {
    const out = { name, parts: [], years: new Set(), rounds: new Set(), codes: new Set(), types: new Set(), units: new Set() }; let side = sideOf(name), head = null, over = '';
    rows.forEach((r0, i) => {
      const r = r0 || [], filled = r.filter((v) => bare(v)); if (!filled.length) return; const first = bare(filled[0]), at = `${name} ${i + 1}행`, all = r.map((v) => String(v == null ? '' : v)).join(' ').replace(/\s+/g, '');
      if (/^(20\d\d년도?)?(적립금및준비금(지출)?)?특별회계/.test(first) || /특별회계/.test(bare(name))) stop(`${at}은 특별회계입니다. 일반회계만 따로 저장해 올려 주세요.`);
      if (i < 10 || !head) {
        if (/단위[:：]?(백만원|만원|억원)/.test(all)) stop(`${at}의 단위는 읽을 수 없습니다. 원이나 천원 단위로 저장해 주세요.`); if (/단위[:：]?천원|금액\(천원\)|예산액\(천원\)/.test(all)) out.units.add(1000); else if (/단위[:：]?원/.test(all)) out.units.add(1);
        if (/예산|회계연도|명세/.test(all) && !/전년|증감/.test(all)) { const y = /(20\d\d)(?:회계)?년|(?:회계연도|예산연도)[:：]?(20\d\d)/.exec(all), n = /(?:제)?(\d{1,2})차(?:추가경정|추경)|(?:추가경정|추경)(\d{1,2})차/.exec(all); if (y) out.years.add(Number(y[1] || y[2])); if (n) out.rounds.add(Number(n[1] || n[2])); else if (/본예산/.test(all)) out.rounds.add(0); typesIn(all).forEach((t) => out.types.add(t)); }
        (all.match(/(?:기관기호|기관번호|시설코드)[:：]?\d{11}(?!\d)/g) || []).forEach((s) => out.codes.add(s.slice(-11)));
      }
      const made = header(rows.map((x) => x || []), i), here = sideOf(filled[0]); if (made) { head = Object.assign(made, { at, items: [] }); out.parts.push(head); over = ''; return; } if (here && !isTotal(first)) side = here; if (!head) return;
      const money = head.pick.map((x) => r[x.col]), words = r.slice(0, Math.min(...head.pick.map((x) => x.col))).map(bare).filter(Boolean), total = words.some(isTotal); if (!total && words.some(isSub)) return; if (!money.some((v) => bare(v) || v === 0)) return;
      let raw = String(r[head.cat] == null ? '' : r[head.cat]).trim(); const sub = head.sub >= 0 && head.sub !== head.cat ? String(r[head.sub] || '').trim() : ''; if (!total) { if (raw) over = raw; if (sub) raw = /^(직접|간접)비?$/.test(bare(sub)) ? `${over}${sub}` : find('cost', sub).cat || find('income', sub).cat || !over ? sub : over; if (!raw) { if (!money.some((v) => Number(v))) return; raw = words[words.length - 1] || '과목명 없음'; } if (NAMES.test(bare(raw)) || /^(관|항)$/.test(bare(raw))) return; }
      const dir = head.dir >= 0 ? r[head.dir] : ''; let s = sideOf(r[head.side]) || here || side; if (total) s = (words.map(sideOf).find(Boolean)) || s; else if (!s) { const a = find('income', raw), b = find('cost', raw, dir); s = a.cat && !b.cat && !b.pay ? 'income' : (b.cat || b.pay) && !a.cat ? 'cost' : ''; }
      head.items.push({ at, side: s, raw: raw.slice(0, 120), dir, total, money, why: String((head.why >= 0 && r[head.why]) || '').trim().slice(0, 3000) });
    });
    out.parts = out.parts.filter((p) => p.items.length); return out;
  }
  const typesIn = (s) => D.TYPES.map((t, i) => (s.includes(t) || (i === 2 && /주[·ㆍ]?야간보호|주간보호/.test(s)) ? i : -1)).filter((i) => i >= 0);
  function merge(list) {
    const used = list.filter((x) => x.parts.length), all = (k) => Array.from(new Set(used.flatMap((x) => Array.from(x[k])))); if (!used.length) stop('과목과 예산액이 적힌 세입·세출 표를 찾지 못했습니다. 예산서목록이나 예산서내역 엑셀을 골라 주세요. 총괄표만 있는 파일은 읽을 수 없습니다.');
    const o = { parts: used.flatMap((x) => x.parts), years: all('years'), rounds: all('rounds'), codes: all('codes'), types: all('types'), units: all('units') }; if ([o.years, o.rounds, o.codes, o.units].some((l) => l.length > 1)) stop('파일마다 회계연도, 기관기호, 차수, 금액 단위가 다릅니다. 같은 예산의 세입과 세출만 골라 주세요.'); if (o.years.some((y) => !D.YEARS().includes(y))) stop(`읽을 수 있는 회계연도는 ${Math.min(...D.YEARS())}~${Math.max(...D.YEARS())}년입니다.`); return o;
  }

  /* 공문용 서식은 사업마다 묶여 있다. 사업명을 찾아 나눈다 */
  const KIND = ['예산서내역', '예산총괄표', '임직원보수일람표'];
  function paper(rows) {
    const top = rows.slice(0, 12).flat().map(bare), kind = KIND.find((k) => top.includes(k)); if (!kind) return null; const by = new Map(); let now = null;
    rows.forEach((r, i) => { const k = r.findIndex((v) => bare(v) === '사업명'), one = r.map((v) => /사업명[\s:：]*(.+?)(?:\u3000|$)/.exec(String(v || ''))).find(Boolean), p = k >= 0 ? String(r.slice(k + 1).find((v) => bare(v)) || '').trim() : one ? one[1].trim() : ''; if (p) { if (!by.has(p)) by.set(p, []); now = by.get(p); } if (now) now[i] = r; }); return by.size ? { kind, by } : null;
  }
  const whole = (v) => { const s = String(v == null ? '' : v).replace(/[\s,원₩]/g, ''); return s === '-' ? 0 : /^\d+$/.test(s) ? Number(s) : NaN; };
  const same = (p, project) => { const l = p ? Array.from(p.by).filter(([k]) => bare(k) === bare(project)) : []; return l.length === 1 ? l[0][1].filter(Boolean) : []; };
  function payOf(rows) { let cols = null; const got = {}; for (const r of rows) { const s = r.map((v) => bare(v).replace('일용잡금', '일용잡급').replace('사회보험부담비용', '사회보험부담금')); if (s.includes('직종')) { cols = ['급여', '각종수당', '일용잡급', '퇴직금및퇴직적립금', '사회보험부담금', '계'].map((h) => s.indexOf(h)); if (cols.includes(-1)) return null; } const k = ['직접인건비계', '간접인건비계', '총인건비계'].find((n) => s.includes(n)); if (k && cols) { got[k] = cols.map((c) => whole(r[c])); if (got[k].some(Number.isNaN)) return null; } } const [a, b, c] = ['직접인건비계', '간접인건비계', '총인건비계'].map((k) => got[k]); return a && b && c && c.every((v, i) => v === a[i] + b[i]) ? [0, 1, 2, 3, 4].map((i) => [a[i], b[i]]) : null; }
  function totalOf(rows) { let cols = null, out = null; rows.forEach((r) => { const s = r.map(bare), l = s.map((v, i) => (/^(당해|경정)/.test(v) ? i : -1)).filter((i) => i >= 0); if (l.length === 2) cols = l; if (cols && s.includes('세입합계') && s.includes('세출합계')) out = cols.map((c) => whole(r[c])); }); return out && out.every(Number.isFinite) ? out : null; }
  /* 고른 파일들의 시트를 읽는다. 공문용이면 사업마다 하나씩, 아니면 하나로 돌려준다 */
  function read(sheets) {
    const got = {}, plain = []; let list = false, guess = 0;
    sheets.forEach(({ name, rows }) => { const p = paper(rows); if (p) { if (got[p.kind]) stop(`${p.kind}은(는) 한 개만 골라 주세요.`); got[p.kind] = p; return; } if (/총괄|일람표/.test(bare(name))) return; if (rows.some((r) => r.some((v) => bare(v) === '세입합계')) && rows.slice(0, 7).some((r) => r.some((v) => bare(v) === '예산과목'))) { list = true; const y = rows.slice(0, 5).flat().map((v) => /전년도(20\d\d)/.exec(bare(v))).find(Boolean); if (y) guess = Number(y[1]) + 1; } const s = scan(name, rows); if (s.parts.length) plain.push(s); });
    const main = got[KIND[0]]; if (!main) return { list: [Object.assign(merge(plain), { guess, isList: list })] }; if (plain.length) stop('예산서목록과 공문용 예산서내역 가운데 하나만 골라 주세요.');
    return { official: true, list: Array.from(main.by, ([project, rows]) => { const o = merge([scan(KIND[0], Array.from(rows, (r) => r || []))]), t = typesIn(project.replace(/\s/g, '')); if (t.length) o.types = t; else if (/요양원/.test(project)) o.types = [5]; return Object.assign(o, { project: project.slice(0, 72), pays: got[KIND[2]] ? payOf(same(got[KIND[2]], project)) : undefined, total: got[KIND[1]] ? totalOf(same(got[KIND[1]], project)) : undefined }); }) };
  }

  /* 금액으로 바꾼다. o={unit, pick:{표 번호:열 번호}, rule, type} */
  function amounts(data, o) {
    const rows = [], ends = { income: [], cost: [] }, bad = [], notes = [], out = { rows, bad, notes, split: {} };
    data.parts.forEach((p, k) => p.items.forEach((x) => {
      const v = x.money[(o.pick || {})[k] || 0], s = String(v == null ? '' : v).replace(/[\s,₩원]/g, ''), n = !s || /^[-–—]$/.test(s) ? 0 : /^\d+(\.\d+)?$/.test(s) ? Number(s) * o.unit : NaN; if (Number.isNaN(n)) { bad.push(`${x.at}의 금액을 읽지 못했습니다. 음수나 오류가 있는지 확인하세요.`); return; }
      if (x.total) { if (x.side) ends[x.side].push(n); return; } if (!n) return; if (!x.side) { bad.push(`${x.at}이 세입인지 세출인지 알 수 없습니다.`); return; } if (/특별회계|^운영충당적립금|^시설환경개선준비금/.test(bare(x.raw).replace(/^\d+/, ''))) { bad.push(`${x.at}은 특별회계 과목입니다. 일반회계와 나눠 주세요.`); return; }
      const f = find(x.side, x.raw, x.dir); let cat = f.cat; if (f.pay && o.type === 7) cat = `${f.pay}(간접비)`; if (o.rule) [['장례비', '장의비'], ['이자지급금', '이자지불금']].forEach((q) => { if (q.includes(cat)) cat = q[o.rule - 1]; }); rows.push({ side: x.side, raw: x.raw, at: x.at, cat: cat && D.permitted(o.rule, x.side, cat) ? cat : '', pay: f.pay || '', exact: n, amount: Math.floor(n + 1e-6), why: x.why });
    }));
    if (rows.length > 600) bad.push('한 번에 과목 600개까지 읽을 수 있습니다.');
    SIDES.forEach((side) => { const part = rows.filter((r) => r.side === side), all = Math.round(sum(part, (r) => r.exact)), odd = part.filter((r) => r.exact - r.amount > 1e-6).sort((a, b) => (b.exact - b.amount) - (a.exact - a.amount)); odd.slice(0, Math.max(0, all - sum(part, (r) => r.amount))).forEach((r) => { r.amount += 1; }); if (odd.length) notes.push(`${NAME[side]} ${odd.length}개 줄에 1원보다 작은 금액이 있어 합계에 맞춰 1원씩 나눴습니다.`); if (!part.length) bad.push(`${NAME[side]} 과목이 없습니다. 파일이 나뉘어 있으면 두 파일을 함께 골라 주세요.`); const off = ends[side].find((v) => Math.round(v) !== all); if (off !== undefined) bad.push(`${NAME[side]} 과목을 더한 금액이 파일의 합계와 ${Math.abs(all - Math.round(off)).toLocaleString('ko-KR')}원 다릅니다. 금액 열과 빠진 줄을 확인하세요.`); out[side] = all; out[`${side}Ok`] = ends[side].length > 0 && off === undefined; });
    if (out.income !== out.cost) notes.push('이 예산은 세입과 세출이 다릅니다. 확정한 예산이 맞는지 확인하세요.'); if (data.total === null) notes.push('예산총괄표에서 같은 사업의 합계를 찾지 못했습니다.'); if (data.total) { out.totalOk = data.total[0] === out.income && data.total[1] === out.cost; if (!out.totalOk) notes.push('예산총괄표와 예산서내역의 합계가 다릅니다. 예산서내역의 금액을 씁니다.'); } if (data.pays === null) notes.push('보수일람표에서 같은 사업의 합계를 찾지 못했습니다. 인건비는 직접 나눠 주세요.');
    if (data.pays && o.type !== 7 && o.unit === 1 && !bad.length && out.totalOk !== false) HEADS.forEach((h, i) => { const l = rows.filter((r) => r.pay === h || r.cat.startsWith(`${h}(`)), [a, b] = data.pays[i]; if (sum(l, (r) => r.amount) !== a + b) notes.push(`${h} 금액이 보수일람표와 다릅니다. 예산서내역의 금액을 씁니다.`); else if (l.length === 1 && l[0].pay && !l[0].cat) out.split[rows.indexOf(l[0])] = a; }); return out;
  }
  // 직접비·간접비로 나눈 줄을 두 줄로 편다. 과목이 'split'이면 splits[줄]이 직접비다
  const spread = (rows, splits) => rows.flatMap((r, i) => { if (r.cat !== 'split') return [r]; const a = splits[i]; if (!(a >= 0 && a <= r.amount)) stop(`${r.at}의 직접비를 확인하세요.`); return [[a, '직접비'], [r.amount - a, '간접비']].filter((x) => x[0]).map(([v, w]) => Object.assign({}, r, { amount: v, cat: `${r.pay}(${w})` })); });
  /* 읽은 예산을 기정예산으로 굳힌 다음 차수 추경. keep이면 지금 적던 수급자·인력을 이어 쓴다 */
  function revision(base, meta, rows, keep) {
    const { year, type, round, code, name } = meta; if (!/^\d{11}$/.test(code || '') || !String(name || '').trim() || !(round >= 0 && round < 99)) stop('기관명, 기관기호 11자리, 차수를 확인하세요.'); const like = base && base.year === year && base.type === type && (!base.code || base.code === code), d = Object.assign(D.blank(year, type), { code, name: name.trim(), kind: 1, round: round + 1 }); d.regime = D.regimeOf(d); if (like) d.capacity = base.capacity || 0; if (keep && like) ['groups', 'staff', 'pensionMin', 'pensionMax', 'employment', 'accident', 'ratioOverride'].forEach((k) => { if (base[k] != null) d[k] = D.clone(base[k]); });
    const main = {}, all = { income: 0, cost: 0 }; rows.forEach((r) => { if (!r.cat || !D.permitted(d.regime, r.side, r.cat) || !(r.amount > 0)) stop('과목을 정하지 않은 줄이 있습니다.'); all[r.side] += r.amount; if (/\((직접비|간접비)\)$/.test(r.cat) || r.cat === D.SELF || r.cat === D.FUND) main[r.cat] = (main[r.cat] || 0) + r.amount; else d[r.side].push(Object.assign(D.newLine(r.cat, r.amount), { memo: '기정예산 기준' })); });
    const c = D.calculate(d), lines = []; c.incoming.concat(c.outgoing).forEach((r) => { d.previous[r.key] = r.src == null ? main[r.cat] || 0 : r.amount; if (r.src != null) lines.push({ key: r.key, major: r.major, sub: r.sub, cat: r.cat }); }); d.revision = { title: `희망이음 · ${year}년 ${D.TYPES[type]} ${round ? `제${round}차 추경` : '본예산'}`, lines, external: { income: all.income, cost: all.cost, code, type, year, round } };
    const x = D.calculate(d); if (sum(x.incoming, (r) => r.prev) !== all.income || sum(x.outgoing, (r) => r.prev) !== all.cost) stop('기정예산 합계가 파일과 달라 멈췄습니다. 과목을 다시 확인하세요.'); return d;
  }
  // 결산에 쓸 때: 과목별 금액만 모은다
  const planFrom = (rows) => { const p = {}; rows.forEach((r) => { const a = D.account(r.side, r.pay && (!r.cat || r.cat === 'split') ? `${r.pay}(직접비)` : r.cat); if (!a) stop('과목을 정하지 않은 줄이 있습니다.'); p[a.key] = (p[a.key] || 0) + r.amount; }); return p; };
  LTC.bhope = { read, amounts, spread, revision, planFrom, find, cats, NAME };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
