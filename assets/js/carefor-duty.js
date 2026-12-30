/* 케어포 자료 옮겨 오기 4: 업무수행일지(별지 제24호의 새 서식·옛 서식·방문불가 서식), 직원변경 상담일지, 내용 없는 방문상담 내역 목록.
   시트 한 장이 한 사람의 하루 기록이다. 화면과 무관한 순수 함수만 둔다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  const txt = (s) => String(s == null ? '' : s).replace(/[\u200e\u200f]/g, '').replace(/[ \t\u00a0]+/g, ' ').trim(), flat = (s) => txt(s).replace(/\s/g, '');
  const dayOf = (s) => { const m = /(\d{4})\.(\d{1,2})\.(\d{1,2})/.exec(String(s || '')); return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : ''; };
  const timeOf = (s) => (/\d{1,2}:\d{2}\s*~\s*\d{1,2}:\d{2}/.exec(String(s || '')) || [''])[0].replace(/\s/g, '');
  const NAME = /^[가-힣A-Za-z]{2,}[0-9A-Za-z]*$/, SKIP = /^(방문자|작성자|확인자|\(서명\)|서명)$/;
  /* 체크한 보기 → [{label, memo}]. 괄호 안에 괄호가 또 있어도 바깥 괄호까지 읽는다 */
  function ticks(v) {
    const out = []; txt(v).split(/(?=[●○■□])/).forEach((p) => { if (!/^[●■]/.test(p)) return; const s = p.slice(1).trim(), i = s.indexOf('('), j = s.lastIndexOf(')'); out.push(i > 0 ? { label: s.slice(0, i).trim(), memo: (j > i ? s.slice(i + 1, j) : s.slice(i + 1)).trim() } : { label: s, memo: '' }); });
    return out.filter((x) => x.label);
  }
  const kindOf = (rows) => {
    const t = (rows || []).slice(0, 4).map((r) => flat((r || []).join(''))).join('|');
    return /별지제24호/.test(t) && /업무수행일지/.test(t) || /^\|*[^|]*업무수행일지\|/.test(`${t}|`) && (rows || []).some((r) => /^(1\.기본정보|욕구사정)$/.test(flat((r || [])[0]))) ? 'duty' : /직원변경상담일지/.test(t) ? 'change' : /^매월방문상담실시/.test(t) ? 'list' : null;
  };

  function readDuty(rows0) {
    const T = rows0.map((r) => (r || []).map(txt)), F0 = T.map((r) => flat(r[0])), find = (re, from) => { for (let i = from || 0; i < T.length; i += 1) if (re.test(F0[i] || '')) return i; return -1; };
    const rest = (r) => (r || []).slice(1).find((c) => c) || '', K = LTC.formKit, SP = K && K.SPECS.duty, form = {}, no = (/L\d{10}/.exec(T.slice(0, 12).map((r) => r.join(' ')).join(' ')) || [''])[0];
    const key = (re, sec) => K.keyOf(SP, re, sec), put = (re, v, sec) => { const s = txt(v); if (SP && s) form[key(re, sec)] = s; }, tick = (re, v) => { if (SP) ticks(v).forEach((x) => K.tick(SP, form, re, x.label, x.memo)); };
    const out = { type: 'duty', kind: '방문요양', to: '', text: '', action: '' }; let name = '', writer = '', helper = '', when = '';
    const old = find(/^욕구사정$/); // 옛 서식은 '욕구사정' 줄로 시작한다
    const span = (from, to) => { const l = []; for (let i = from; i < to; i += 1) { const s = T[i].filter(Boolean).join(' '); if (s && s !== '.') l.push(s); } return l.join('\n'); };
    if (find(/^1\.기본정보$/) >= 0) {
      const at = find(/^수급자$/), vi = find(/^방문정보$/), wr = find(/^방문(\(확인\))?자$/); name = at >= 0 ? rest(T[at]) : ''; when = vi >= 0 ? T[vi].slice(1).join(' ') : ''; writer = wr >= 0 ? T[wr].slice(1).find((c) => NAME.test(flat(c)) && !/시설장/.test(c)) || '' : '';
      const sign = find(/^수급자\(보호자\)성명$/); if (sign >= 0) { const j = T[sign].findIndex((c) => /^급여제공자성명/.test(flat(c))); helper = j >= 0 ? T[sign].slice(j + 1).find((c) => c && !SKIP.test(flat(c))) || '' : ''; }
      tick(/^방문 구분$/, when); { const p = vi >= 0 ? (T[vi + 1] || []).find((c) => /^방문장소/.test(flat(c))) : ''; if (p) tick(/^방문장소$/, p.replace(/기타 장소\(/, '기타장소(')); }
      const no1 = find(/^방문불가사유$/); if (no1 >= 0) { tick(/^방문불가 사유$/, rest(T[no1])); const c = rest(T[no1 + 1]).replace(/^내용\s*:\s*/, ''); put(/^방문불가 내용$/, c); out.text = [`방문하지 못함: ${ticks(rest(T[no1])).map((x) => x.label + (x.memo ? ` (${x.memo})` : '')).join(', ')}`, c].filter((x) => x && !/: $/.test(x)).join('\n'); }
      const pair = (re, spec) => { const i = find(re); if (i < 0 || !SP) return; [T[i].slice(1).find((c) => /[●■]/.test(c)), T[i + 1] && !F0[i + 1] ? T[i + 1].find((c) => /[●■]/.test(c)) : ''].filter(Boolean).forEach((v) => { const k = key(spec), row = K.rowsOf(SP).find((r) => r.key === k); ticks(v).forEach((x) => { K.tick(SP, form, spec, x.label, x.memo); const o = row.opts.findIndex((q) => flat(q.label) === flat(x.label)), subs = o >= 0 && row.opts[o].sub; if (subs && x.memo) { const on = subs.map((s, n) => (x.memo.includes(s) ? n : -1)).filter((n) => n >= 0); if (on.length) form[`${k}>${o}`] = on; const m = /기타\((.+)\)/.exec(x.memo); if (m) out.food = m[1]; } }); }); };
      pair(/^가\.보유질환$/, /^가\. 보유질환$/); pair(/^나\.영양상태$/, /^나\. 영양상태$/); pair(/^2\)행동증상$/, /^2\) 행동증상$/);
      const walk = find(/^1\)보행상태$/); if (walk >= 0) T[walk].slice(1).forEach((c) => tick(/^1\) 보행상태$/, c));
      const body = find(/^2\)신체기능$/); if (body >= 0) [[body, /^2\) 바닥에/], [body + 1, /^2\) 누운/]].forEach(([i, re]) => tick(re, ((T[i] || []).find((c) => /[●■]/.test(c)) || '').replace(/\)\s+도움/g, ')도움')));
      [[/^3\)배뇨기능$/, /^3\) 배뇨기능$/], [/^4\)배변기능$/, /^4\) 배변기능$/], [/^바\.동거인$/, /^바\. 동거인$/]].forEach(([re, spec]) => { const i = find(re); if (i >= 0) tick(spec, rest(T[i])); });
      if (SP) { const words = K.rowsOf(SP).filter((r) => r.type === 's'); T.forEach((r) => r.forEach((c, j) => { const w = words.find((x) => flat(x.label) === flat(c)); if (!w) return; const m = /\[(\d)\]/.exec(r.slice(j + 1).find(Boolean) || ''); if (m) form[w.key] = Number(m[1]); })); }
      const mind = find(/^1\)인지기능$/); if (mind >= 0 && SP) { const k = key(/^1\) 인지기능$/), row = K.rowsOf(SP).find((r) => r.key === k); ticks(rest(T[mind])).forEach((x) => { K.tick(SP, form, /^1\) 인지기능$/, x.label); const o = row.opts.findIndex((q) => flat(q.label) === flat(x.label)), subs = o >= 0 && row.opts[o].sub; if (subs) { const on = subs.map((s, n) => (new RegExp(`\\[\\s*[^\\]\\s]\\s*\\]\\s*${s}`).test(x.memo) ? n : -1)).filter((n) => n >= 0); if (on.length) form[`${k}>${o}`] = on; } }); }
      const h3 = find(/^심신상태구분$/), h4 = find(/^4\.급여제공계획/), h5 = find(/^5\.인지활동형/), h6 = find(/^6\.수급자/), h7 = find(/^7\.향후/), end = sign >= 0 ? sign : T.length, stop = (i, ...l) => l.find((x) => x > i) || T.length;
      if (h3 >= 0 && SP) { const c = ['유지', '악화', '호전'].map((w) => T[h3].findIndex((x) => flat(x) === w)), why = T[h3].findIndex((x) => /^판단근거/.test(flat(x))), sum = find(/^사\.기타및종합의견$/, h3), list = K.rowsOf(SP).filter((r) => r.type === 'e'); let n = 0;
        for (let i = h3 + 1; i < (sum > 0 ? sum : stop(h3, h4, h5, h6, h7)) && n < list.length; i += 1) { if (!c.some((j) => /[●■○□]/.test(T[i][j] || ''))) { const more = T[i][why]; if (more && n) form[`${list[n - 1].key}:why`] = [form[`${list[n - 1].key}:why`], more].filter(Boolean).join('\n'); continue; } const on = c.findIndex((j) => /[●■]/.test(T[i][j] || '')); if (on >= 0) form[list[n].key] = on; if (T[i][why]) form[`${list[n].key}:why`] = T[i][why]; n += 1; }
        if (sum > 0) { const s = [T[sum].slice(1).filter(Boolean).join(' '), span(sum + 1, stop(sum, h4, h5, h6, h7, end))].filter(Boolean).join('\n'); put(/^사\. 기타 및 종합의견$/, s); out.text = s; } }
      const table = (h, to, cols, skip, sec) => { if (h < 0 || !SP) return []; const l = []; for (let i = h + skip; i < to; i += 1) { const r = T[i], v = cols.map((j) => r[j] || ''); if (!v.some(Boolean)) continue; const g = v.findIndex((x) => /[●■○□]/.test(x)); if (g >= 0) { const on = /[●■]/.test(v[g]), b = v.filter((x, j) => j && j !== g && x).length; v[g] = ticks(v[g]).map((x) => x.label).join(', '); if (!on && !b) continue; } l.push(v); } if (l.length) form[K.keyOf(SP, /확인$/, sec)] = l; return l; };
      const give = table(h4, stop(h4, h5, h6, h7, end), [0, 2, 7, 16, 19, 24], 3, 3), kinds = new Set(give.map((r) => r[0]).filter(Boolean)); if (kinds.size === 1 && kinds.has('방문목욕')) out.kind = '방문목욕';
      table(h5, stop(h5, h6, h7, end), [0, 2, 7, 14, 20, 25], 3, 4);
      if (h6 >= 0) { const who = T[h6 + 1] && /^상담자성명/.test(F0[h6 + 1]) ? rest(T[h6 + 1]) : '', s = span(h6 + (who || /^상담자성명/.test(F0[h6 + 1] || '') ? 2 : 1), stop(h6, h7, end)); put(/^상담 내용$/, [s && who ? `상담자: ${who}` : '', s].filter(Boolean).join('\n')); if (!out.text) out.text = s; }
      if (h7 >= 0) { [[/^수급자욕구확인$/, /^수급자 욕구 확인$/], [/^급여제공계획재작성여부$/, /^급여제공계획 재작성 여부$/]].forEach(([re, spec]) => { const i = find(re, h7); if (i >= 0) T[i].slice(1).forEach((c) => tick(spec, c)); }); const i = find(/^급여제공관련/, h7); if (i >= 0) { const re0 = find(/^급여제공계획재작성여부$/, h7), top = re0 >= 0 && re0 < i ? T.slice(re0 + 1, i).filter((r) => !flat(r[0]) && !r.some((c) => /[●○■□]/.test(c))) : []; /* 칸을 합친 줄은 글의 앞부분이 줄 이름보다 위에 있다 */ const s = top.concat(T.slice(i, end)).map((r) => r.slice(1).filter(Boolean).join(' ')).filter(Boolean).join('\n'); /* 쪽이 나뉘면 줄 이름도 두 줄로 갈라진다 */ put(/^급여제공 관련 유의사항/, s); out.action = s; } }
      if (out.food) { out.text = [out.text, `영양상태 기타: ${out.food}`].filter(Boolean).join('\n'); } delete out.food;
    } else if (old >= 0) {
      const v = {}, NAMES = /^(신체상태|질병|인지상태|의사소통|영양상태|가족및환경|종합|급여목표|필요급여내용|제공방법|인지자극|신체능력잔존유지|확인내용|조치사항|급여제공자)$/; let cur = '', cog = '';
      for (let i = old; i < T.length; i += 1) { const r = T[i], c1 = flat(r[1]), tail = r.filter((c, j) => c && j > 0 && !(j === 1 && NAMES.test(c1)));
        if (/^(보호자상담|요양보호사방문일정|방문장소|급여제공중방문여부|방문불가사유|방문일시)$/.test(F0[i])) { cur = F0[i]; v[cur] = tail.join(' '); if (/^방문일시$/.test(cur)) { when = v[cur]; writer = r.slice(2).find((c, j) => c && !/\d{4}\./.test(c) && NAME.test(flat(c)) && !SKIP.test(flat(c))) || ''; } continue; }
        if (NAMES.test(c1)) { cur = c1; if (/^(인지자극|신체능력잔존유지)$/.test(c1)) cog = c1; }
        const inner = tail.findIndex((c) => /^(필요내용|제공방법)$/.test(flat(c))); if (cog && inner >= 0) cur = `${cog}|${flat(tail.splice(inner, 1)[0])}`;
        const s = tail.join(cur === '급여제공자' ? ', ' : ' '); if (s && s !== '.' && s !== '-') v[cur] = v[cur] ? `${v[cur]}\n${s}` : s; }
      { const h = T.slice(0, old).find((r) => /^수급자명$/.test(flat(r[0]))); name = h ? rest(h) : ''; } helper = [...new Set((v['급여제공자'] || '').split(', ').filter(Boolean))].join(', ');
      const LB = [['신체상태', '신체상태'], ['질병', '질병'], ['인지상태', '인지상태'], ['의사소통', '의사소통'], ['영양상태', '영양상태'], ['가족및환경', '가족 및 환경'], ['종합', '종합'], ['급여목표', '급여목표'], ['제공방법', '제공방법']];
      out.text = LB.filter(([k]) => v[k]).map(([k, l]) => `${l}: ${v[k]}`).join('\n'); out.action = v['조치사항'] || '';
      if (SP) { if (/^방문$/.test(flat(v['급여제공중방문여부']))) K.tick(SP, form, /^방문 구분$/, '급여제공 중 방문'); const p = flat(v['방문장소']); if (/^수급자(가정|자택)$/.test(p)) K.tick(SP, form, /^방문장소$/, '수급자 자택'); else if (p) K.tick(SP, form, /^방문장소$/, '기타장소', txt(v['방문장소']));
        const n = v['방문불가사유']; if (n && !/해당없음|해당사항없음/.test(flat(n))) { K.tick(SP, form, /^방문불가 사유$/, /입원/.test(n) ? '입원' : /사망/.test(n) ? '사망' : /종료/.test(n) ? '월 중 급여제공 종료' : '기타', n); put(/^방문불가 내용$/, n); }
        if (v['필요급여내용'] || v['확인내용']) form[K.keyOf(SP, /확인$/, 3)] = [['방문요양', '', v['필요급여내용'] || '', '', v['확인내용'] || '', '']];
        const c = [['인지자극', '인지자극활동'], ['신체능력잔존유지', '신체능력 잔존·유지']].map(([k, l]) => [l, ['필요내용', '제공방법'].map((w) => v[`${k}|${w}`]).filter(Boolean).join('\n'), '', '', '', '']).filter((r) => r[1]); if (c.length) form[K.keyOf(SP, /확인$/, 4)] = c;
        put(/^상담 내용$/, v['보호자상담']); }
      if (v['요양보호사방문일정']) helper = [timeOf(v['요양보호사방문일정']) && `급여 ${timeOf(v['요양보호사방문일정'])}`, helper].filter(Boolean).join(' ');
    } else return null;
    const date = dayOf(when); if (!name || !date) return null;
    out.to = [timeOf(when), helper].filter(Boolean).join(' · '); out.date = date; if (Object.keys(form).length) out.form = form;
    return { kind: 'duty', name, no, writer, rec: out };
  }

  function readChange(rows0) {
    const T = rows0.map((r) => (r || []).map(txt)), of = (re) => { for (const r of T) { const j = r.findIndex((c) => re.test(flat(c))); if (j >= 0) return r.slice(j + 1).find(Boolean) || ''; } return ''; };
    const name = of(/^수급자(명)?$/), when = of(/^상담일시$/), date = dayOf(when), who = of(/^상담대상자명/), K = LTC.formKit, SP = K && K.SPECS.consult, form = {}; if (!name || !date) return null;
    const rel = (/\(([^)]*)\)/.exec(who) || ['', ''])[1], time = timeOf(when), from = of(/^변경전직원/), next = of(/^변경후직원/), day = of(/^변경일/);
    if (SP) { if (rel) form[K.keyOf(SP, /^관계$/)] = rel; if (time) form[K.keyOf(SP, /^상담시간$/)] = time; }
    const text = [[of(/^상담종류$/) && `상담종류: ${of(/^상담종류$/)}`, time].filter(Boolean).join(' · '), [from && `바뀌기 전 직원: ${from}`, next && `바뀐 직원: ${next}`, day && `바뀐 날: ${day}`].filter(Boolean).join(' · '), of(/^상담내용$/)].filter(Boolean).join('\n');
    return { kind: 'consult', name, no: (/L\d{10}/.exec(T.slice(0, 8).map((r) => r.join(' ')).join(' ')) || [''])[0], writer: of(/^상담직원/), rec: Object.assign({ type: 'consult', date, kind: '직원변경 상담', method: /전화/.test(of(/^상담방법$/)) ? '전화' : '방문', to: who, text, action: of(/^조치내용$/) }, Object.keys(form).length ? { form } : {}) };
  }

  /* 내용 없는 내역 목록 → 날짜만 든 기록 여러 건. 같은 날 상담일지가 있으면 넣지 않는다(careforForms.apply) */
  function readList(rows0) {
    const T = rows0.map((r) => (r || []).map(txt)), h = T.findIndex((r) => flat(r[0]) === '연번'); if (h < 0) return [];
    const head = T[h].map(flat), c = (w) => head.findIndex((x) => x.startsWith(w)), top = T.slice(0, h).map((r) => r.join(' ')).join(' '), name = (/수급자(?:명)?\s*:\s*([^\s,/|(]+)/.exec(top) || ['', ''])[1], no = (/L\d{10}/.exec(top) || [''])[0];
    return T.slice(h + 1).filter((r) => dayOf(r[c('상담일시')])).map((r) => ({ kind: 'consult', list: true, name, no, writer: r[c('상담직원')] || '', rec: { type: 'consult', date: dayOf(r[c('상담일시')]), kind: /목욕/.test(r[c('상담종류')] || '') ? '상담(목욕)' : '방문상담(요양)', method: /전화/.test(r[c('상담종류')] || '') ? '전화' : '방문', to: r[c('상담대상자')] || '', text: '케어포에서 옮김 (내역 목록이라 내용 없음)' } }));
  }
  const read = (rows) => { const k = kindOf(rows); return k === 'duty' ? readDuty(rows) : k === 'change' ? readChange(rows) : null; };
  LTC.careforDuty = { kindOf, read, readList, ticks };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
