/* 인쇄물: 종이 한 장(한 묶음)의 글을 만든다. 화면과 무관한 순수 함수만 둔다.
   틀 5가지: 목록표(list) · 기록지(record) · 달력(cal) · 1~31일 표(list의 grid) · 서명 목록(sign)
   법정 서식 4가지는 공단 '장기요양기관 업무용 서식 모음집'(2026. 2.)에 실린 시행규칙 별지의 칸과 문구를 그대로 쓴다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const p2 = (n) => String(n).padStart(2, '0'), dot = (d) => String(d || '').replace(/-/g, '.'), won = (n) => (n ? Math.round(n).toLocaleString('ko-KR') : ''), DAYS = ['일', '월', '화', '수', '목', '금', '토'];
  const lastDay = (ym) => new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0)).getUTCDate(), dow = (d) => new Date(d + 'T00:00:00Z').getUTCDay();
  const gradeOf = (c) => (((LTC.GRADES || []).find((g) => g.id === (c || {}).grade)) || {}).label || '', rateOf = (c) => { const r = (LTC.COPAY || {})[(c || {}).copay]; return r ? `${r.home}%` : ''; };
  const jobOf = (s) => String(((LTC.JOBS || []).find((j) => j.id === ((s || {}).job || 'caregiver')) || {}).label || '').split(' · ')[0];

  /* 종이 한 묶음. land: 가로, law: 법정 서식(위 제목 줄과 쪽 번호를 넣지 않는다) */
  const sheet = (o) => `<section class="pp${o.land ? ' land' : ''}${o.law ? ' law' : ''}${o.cls ? ' ' + o.cls : ''}">${o.law ? '' : `<header class="pp-h"><h1>${esc(o.title)}</h1><p><span>${esc(o.left || '')}</span><span>기관명: ${esc(o.org || '')}</span></p></header>`}${o.body}</section>`;
  const who = (list) => `<p class="pp-who">${list.filter(([, v]) => v).map(([k, v]) => `<span><b>${k}</b> ${esc(v)}</span>`).join('')}</p>`;
  const clientLine = (c) => who([['이름', c.name], ['생년월일', dot(c.birth)], ['등급', gradeOf(c)], ['인정번호', c.no || (c.tail ? `끝 ${c.tail}` : '')], ['본인부담률', rateOf(c)], ['급여개시일', dot(((c.flow || {}).service || {}).date)]]);
  const staffLine = (s) => who([['이름', s.name], ['생년월일', dot(s.birth)], ['직종', jobOf(s)], ['입사일', dot(s.join)]]);

  /* A·D. 표: heads [글], rows [[{t, r(오른쪽), l(왼쪽), b(굵게), span}]] */
  function list(o) {
    const td = (c, tag) => { const x = c && typeof c === 'object' ? c : { t: c }; return `<${tag || 'td'}${x.span > 1 ? ` colspan="${x.span}"` : ''}${x.r ? ' class="r"' : x.l ? ' class="l"' : ''}>${x.html ? x.html : x.ink ? `<svg class="sgv" viewBox="0 0 300 100"><path d="${esc(x.ink)}"/></svg>` : x.b ? `<b>${esc(x.t)}</b>` : esc(x.t)}</${tag || 'td'}>`; };
    return sheet(Object.assign({ land: o.heads.length > 8 }, o, { cls: o.roster ? 'pgrid ros' : o.heads.length > 25 ? `pgrid${o.lim ? ' lim' : ''}` : '', body: `<table class="pp-t"><thead><tr>${o.heads.map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${o.rows.map((r) => `<tr>${r.map((c) => td(c)).join('')}</tr>`).join('')}${(o.foot || []).map((r) => `<tr class="sum">${r.map((c) => td(c)).join('')}</tr>`).join('')}</tbody></table>${o.note ? `<p class="pp-note">${esc(o.note)}</p>` : ''}` }));
  }
  /* B. 기록지: rows [[칸 이름, 글, 높이(tall)]], 글이 {html}이면 그대로 */
  const signs = (l) => (l && l.length ? `<div class="pp-sign">${l.map(([k, name, ink]) => `<p><b>${esc(k)}</b><span>${esc(name || '')}</span><i>${ink || '(서명 또는 인)'}</i></p>`).join('')}</div>` : '');
  /* 짧은 칸은 두 개씩 한 줄에 놓아 빈 자리를 줄인다. 긴 글은 한 줄을 다 쓴다 */
  const short = (r) => r && r[0] !== '#' && !r[2] && !(r[1] && typeof r[1] === 'object') && String(r[0]).length <= 9 && String(r[1] === undefined || r[1] === null ? '' : r[1]).length <= 22 && !/\n/.test(String(r[1] || ''));
  function recordRows(rows) {
    let out = '', i = 0; const one = ([k, v], wide) => `<th scope="row">${esc(k)}</th><td${wide ? ' colspan="3"' : ''}>${v && v.html !== undefined ? v.html : esc(v)}</td>`;
    while (i < rows.length) { const r = rows[i], n = rows[i + 1]; if (r[0] === '#') out += `<tr class="hd"><th scope="colgroup" colspan="4" class="sec">${esc(r[1])}</th></tr>`; else if (short(r) && short(n)) { out += `<tr>${one(r)}${one(n)}</tr>`; i += 1; } else out += `<tr${r[2] ? ' class="tall"' : ''}>${one(r, true)}</tr>`; i += 1; }
    return out;
  }
  function record(o) {
    return sheet(Object.assign({}, o, { body: `${o.who || ''}<table class="pp-r two"><tbody>${recordRows(o.rows)}</tbody></table>${o.after || ''}${signs(o.sign)}` }));
  }
  /* C. 달력: days {날짜: [글]} */
  function cal(o) {
    const n = lastDay(o.ym), pad = (dow(`${o.ym}-01`) + 6) % 7, cells = Array(pad).fill('').concat(Array.from({ length: n }, (_, i) => `${o.ym}-${p2(i + 1)}`)); while (cells.length % 7) cells.push('');
    let rows = ''; for (let i = 0; i < cells.length; i += 7) rows += `<tr>${cells.slice(i, i + 7).map((d) => `<td>${d ? `<b${dow(d) === 0 ? ' class="sun"' : ''}>${Number(d.slice(8))}</b>${(o.days[d] || []).map((x) => `<span>${esc(x)}</span>`).join('')}` : ''}</td>`).join('')}</tr>`;
    return sheet(Object.assign({ land: true }, o, { body: `${o.who || ''}<table class="pp-c${cells.length > 35 ? ' wk6' : ''}"><thead><tr>${[1, 2, 3, 4, 5, 6, 0].map((i) => `<th scope="col">${DAYS[i]}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>${o.lim || ''}<p class="pp-sum">${esc(o.sum || '')}</p>` }));
  }
  /* E. 서명 목록: 좌우 2단 */
  function sign(o) {
    const n = Math.max(o.names.length, 8), half = Math.ceil(n / 2), at = (i) => (i < n ? `<td>${i + 1}</td><td>${esc(o.names[i] || '')}</td><td>${/^</.test((o.inks || [])[i] || '') ? o.inks[i] : (o.inks || [])[i] ? `<svg class="sgv" viewBox="0 0 300 100"><path d="${o.inks[i]}"/></svg>` : ''}</td>` : '<td></td><td></td><td></td>'), H = '<th scope="col">연번</th><th scope="col">이름</th><th scope="col">서명</th>';
    return sheet(Object.assign({}, o, { left: `${o.left}, 참석 ${o.names.length}명`, body: `<table class="pp-s"><thead><tr>${H}<th class="gap"></th>${H}</tr></thead><tbody>${Array.from({ length: half }, (_, i) => `<tr>${at(i)}<td class="gap"></td>${at(i + half)}</tr>`).join('')}</tbody></table>` }));
  }

  /* 기록 한 건 → 기록지. 창의 칸과 같은 순서 */
  function formRows(spec, form) {
    const K = LTC.formKit, v = form || {}, out = []; let sec = '';
    const G = spec === K.SPECS.cog ? LTC.cogForm : null, old = G && v[G.KEY.how] === undefined;   // 인지평가는 쓴 방법의 칸만 보인다
    K.rowsOf(spec).forEach((r) => {
      if (G && (!G.on(r, v) || (old && r.type !== 'h' && !K.say(r, v)) || (old && r.type === 'h' && r.sec !== '점수표'))) return;
      if (r.sec !== sec) { sec = r.sec; out.push(['#', sec.replace(/^[①-⑳\s]+/, '')]); }
      if (r.type === 'h') { if (r.label) out.push(['#', r.label]); return; }
      if (r.type === 'c' || r.type === 'r') { const on = [].concat(v[r.key] === undefined ? [] : v[r.key]).map(Number); out.push([r.label, { html: r.opts.map((o, i) => { const t = v[`${r.key}:${i}`], s = v[`${r.key}>${i}`] || []; return `<span class="ck">${o.only ? '' : on.includes(i) ? '☑ ' : '☐ '}${esc(o.label)}${t ? ` (${esc(t)})` : ''}${o.sub ? ` (${o.sub.map((x, j) => `${s.map(Number).includes(j) ? '☑' : '☐'} ${esc(x)}`).join(' ')})` : ''}</span>`; }).join('') }]); return; }
      if (r.type === 'e') { out.push([r.label, { html: `${['유지', '악화', '호전'].map((x, i) => `<span class="ck">${v[r.key] === i ? '☑' : '☐'} ${x}</span>`).join('')}${v[`${r.key}:why`] ? `<br>${esc(v[`${r.key}:why`])}` : ''}` }]); return; }
      if (r.type === 'g') { const l = (v[r.key] || []); out.push([r.label, { html: `<table class="in"><thead><tr>${r.cols.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${mergedRows((l.length ? l : [[]]).map((row) => r.cols.map((c, j) => row[j] || '')), l.length > 1 ? Math.min(2, r.cols.length - 1) : 0)}</tbody></table>` }]); return; }
      if (r.type === 'k') { if (K.say(r, v)) out.push([r.label, { html: `<span class="fk-pic">${K.sketch(v[r.key])}</span>` }]); return; }
      if (spec === K.SPECS.cog && ['t', 'T', 'd'].includes(r.type) && !K.say(r, v)) return; out.push([r.label, K.say(r, v), r.type === 'T']);
    });
    return out;
  }
  /* 옮겨 온 서류에 붙이는 보관 서명과 기관 도장. 도장은 (인) 글 위에 겹친다 */
  const SG = () => LTC.signs, seal = (src, text) => `<span class="pp-seal">${text || '(인)'}${src ? `<img src="${esc(src)}" alt="">` : ''}</span>`;
  function note(r, data, o) {
    const held = SG() && SG().old(r, data) ? SG().line(r, data) : null; r = LTC.notes.consultView(r); const N = LTC.notes, T = N.TYPES[r.type], staff = T.who === 'staff', p = ((staff ? data.staff : data.clients) || []).find((x) => x.id === r.clientId) || {}, by = ((data.staff || []).find((s) => s.id === r.staffId) || {}).name || '', K = LTC.formKit, SP = K && K.SPECS[r.type], rows = [[T.dateLabel || (r.type === 'consult' ? '상담한 날' : r.type === 'guide' ? '제공한 날' : '평가한 날'), dot(r.date)]];
    if (r.kind) rows.push([T.kindLabel || '구분', r.kind]); if (r.method) rows.push(['방법', r.method]); if (by) rows.push([r.type === 'consult' || r.type === 'talk' ? '상담한 직원' : T.byLabel || '작성자', by]); if (T.to && r.to) rows.push([T.to, r.to]);
    if (T.score && r.score !== undefined && r.score !== '' && r.score !== null) rows.push(['점수', [`${r.score}점`, r.result || (T.judge ? T.judge(Number(r.score)) : '')].filter(Boolean).join(', ')]); else if (r.result) rows.push(['결과', r.result]); if (SP && r.form && (r.type === 'fall' || r.type === 'sore')) { const [tool, ...cut] = SP.note.split(' · '); rows.push(['평가 도구', tool], ['판정 기준', cut.join(' · ')]); }
    if (r.type === 'close') return closeSheet(r, p, data);
    if (r.type === 'consult' && SP) { const v = (re) => String((r.form || {})[K.keyOf(SP, re)] || ''); rows.length = 0; rows.push(['상담한 날', dot(r.date)], ['상담시간', v(/^상담시간$/).replace('~', ' ~ ')], ['구분', r.kind || ''], ['방법', r.method || ''], ['상담 대상', r.to || ''], ['관계', v(/^관계$/)], ['상담한 직원', by]); }
    if (T.fields) { const L = N.fieldRows(r, data.staff); (r.type === 'transfer' ? L : L.filter((x) => x[1])).forEach(([k, v, how]) => rows.push([k, v, how === 'area'])); }
    if (r.type === 'cog' && LTC.cogForm) rows.push(...LTC.cogForm.lines(r, p)); if (SP && r.type !== 'consult') rows.push(...formRows(SP, r.form)); if (!r.form && r.areas) Object.keys(r.areas).forEach((k) => { if (r.areas[k]) rows.push([k, r.areas[k]]); });
    if (r.text || !SP) rows.push([(T.textLabel || (r.type === 'consult' ? '상담 내용' : '특이사항')).replace(/ \(.*\)$/, ''), r.text || '', true]); if (T.action) rows.push([T.action, r.action || '', true]);
    const A = LTC.agree; if (A && r.ag) rows.push(...A.rows(r, (id) => nameOf(data, id)));
    const title = { consult: /변경/.test(r.kind || '') ? '직원변경 상담 일지' : '방문상담 일지', talk: '직원상담 일지', grief: '고충처리 기록지', guide: '안내사항 제공 확인서', edu: '교육 기록지', health: '건강검진 기록', assign: '업무 인계인수 확인서', settle: '종결 정산·서류 확인서', notice: '급여내역 안내 확인서', gear: '복지용구 급여제공기록 (정기점검)' }[r.type] || (SP ? SP.title : T.label);
    return record({ title, left: `작성일: ${dot(r.date)}`, org: (data.org || {}).name, who: staff ? staffLine(p) : clientLine(p), rows, sign: held ? held : o && o.sign ? [[T.byLabel || '작성자', by]].concat(r.type === 'guide' ? [['받은 분', (r.ag || {}).to || r.to, A ? A.ink(r.ag) : '']] : A && r.ag && ['edu', 'review', 'gear'].includes(r.type) ? [[r.type === 'edu' ? '교육받은 분' : '설명 들은 분', r.ag.to, A.ink(r.ag)]] : r.type === 'notice' ? [['받은 분', (r.x || {}).to || '']] : r.type === 'talk' ? [['직원', p.name]] : r.type === 'assign' ? [['인계자', nameOf(data, (r.x || {}).from)], ['인수자', nameOf(data, (r.x || {}).to)]] : []) : [] });
  }
  /* 연차 대장과 휴가 사용대장 */
  const jobName = (s) => ((LTC.JOBS || []).find((j) => j.id === (s.job || 'caregiver')) || { label: '' }).label.split(' · ')[0];
  function leaveBook(staff, data, at) {
    return list({ title: '연차 대장', left: `${dot(at)} 기준`, org: (data.org || {}).name, heads: ['연번', '이름', '직종', '입사일', '근무년수', '발생', '사용', '남은 날', '없어지는 날'],
      rows: staff.map((s, i) => { const L = LTC.leave.of(s, data, at), off = !L.period || (L.why && !L.own), n = L.period ? L.period.n : 0, d = (v) => (off ? '' : LTC.fmt(v)); return [i + 1, s.name, jobName(s), dot(s.join), L.period ? (n ? `${n}년` : '1년 미만') : '', off ? L.why : d(L.grant), d(L.used), d(L.left), off ? '' : dot(L.period.to)]; }) });
  }
  function leaveUse(staff, data, year) {
    const by = {}; staff.forEach((s) => { by[s.id] = s; });
    return list({ title: '휴가 사용대장', left: `${year}년`, org: (data.org || {}).name, heads: ['연번', '사용일', '종류', '날수', '이름', '직종', '사유', '서명'],
      rows: LTC.leave.recsOf(data).filter((r) => by[r.clientId] && r.date.slice(0, 4) === year).reverse().map((r, i) => [i + 1, dot(r.date) + (LTC.leave.lastOf(r) > r.date ? ` ~ ${dot(LTC.leave.lastOf(r))}` : ''), r.kind, LTC.fmt(LTC.leave.daysOf(r)), by[r.clientId].name, jobName(by[r.clientId]), r.text || '', SG() ? { html: SG().mark(r, data, '직원') } : '']) });
  }
  /* 종결 신청서·안내서. 공단 서식 모음집의 '장기요양기관 퇴소 신청서' 예시의 칸과 순서를 따른다 */
  function closeSheet(r, c, data) {
    const x = r.x || {}, WHYS = LTC.notes.TYPES.close.fields[0][3], f = c.flow || {}, from = (f.service || {}).date || (f.contract || {}).date || '', ask = r.kind === '이용자 신청', org = (data.org || {}).name || '', day = x.signed || x.asked || r.date, [y, m, d] = day.split('-').map(Number);
    return sheet({ title: ask ? '장기요양기관 이용 종결 신청서' : '장기요양기관 이용 종결 안내서', left: '', org, body: `<ul class="pp-close">${[['성명', c.name], ['주소', c.addr], ['계약기간', [(f.contract || {}).date, r.date].filter(Boolean).map(dot).join(' ~ ')], ['이용기간', [from, r.date].filter(Boolean).map(dot).join(' ~ ')], ['주보호자', [c.guardian, c.guardianRel ? `(${c.guardianRel})` : ''].filter(Boolean).join(' ')], ['주연락처', c.guardianTel || c.tel]].map(([k, v]) => `<li><b>${k}</b> : ${esc(v || '')}</li>`).join('')}</ul>
      <p class="pp-say">${ask ? '상기인은 아래와 같은 사유로 장기요양기관 이용 종결을 신청합니다.' : '상기인의 장기요양기관 이용이 아래와 같은 사유로 종결됨을 안내합니다.'}</p><p class="pp-say mid">- 아　래 -</p>
      <p class="pp-say"><b>1. 종결 사유</b><br>${WHYS.map((w) => `<span class="ck">${x.why === w ? '☑' : '☐'} ${esc(w)}</span>`).join(' ')}</p><p class="pp-say"><b>2. 종결 일자</b> : ${dot(r.date)}</p>${x.where ? `<p class="pp-say"><b>3. 옮겨 가는 곳</b> : ${esc(x.where)}</p>` : ''}${r.text ? `<p class="pp-say"><b>${x.where ? 4 : 3}. 종결 전 상담 내용</b><br>${esc(r.text)}</p>` : ''}
      <p class="pp-say mid big">${y}년　${m}월　${d}일</p>${signs(ask ? [['신청인', x.who || c.name, SG() ? SG().mark(r, data, '신청인', day) : '']] : [['기관명', org, seal((data.org || {}).stamp)], ['확인한 분', x.who || '', SG() ? SG().mark(r, data, '확인한 분', day) : '']])}` });
  }
  /* 같은 날 같은 교육을 받은 사람을 한 번의 교육으로 묶는다 */
  function sessions(data, from, to) {
    const by = {}; (data.snotes || []).filter((r) => r.type === 'edu' && r.date >= from && r.date <= to).forEach((r) => { const k = `${r.date}|${r.kind}`; const s = by[k] = by[k] || { key: k, date: r.date, kind: r.kind, to: '', text: '', names: [], recs: {} }; const n = ((data.staff || []).find((x) => x.id === r.clientId) || {}).name; if (n && !s.names.includes(n)) { s.names.push(n); s.recs[n] = r; } if (!s.to) s.to = r.to || ''; if (!s.text) s.text = r.text || ''; });
    return Object.values(by).map((s) => Object.assign(s, { names: s.names.sort((a, b) => a.localeCompare(b, 'ko')) })).sort((a, b) => b.date.localeCompare(a.date) || a.kind.localeCompare(b.kind, 'ko'));
  }
  const eduSheet = (s, data, signOn) => (signOn ? sign({ title: `${s.kind} 교육 서명 목록`, left: `날짜: ${dot(s.date)}`, org: (data.org || {}).name, names: s.names, inks: s.names.map((n) => { const r = (s.recs || {})[n], a = r && r.ag && LTC.agree ? r.ag.sg : ''; return a || (r && SG() ? SG().mark(r, data, '교육받은 분') : ''); }) })
    : record({ title: '교육 기록지', left: `교육일: ${dot(s.date)}`, org: (data.org || {}).name, rows: [['교육명', s.kind], ['교육한 날', dot(s.date)], ['교육 시간·기관', s.to], ['참석', `${s.names.length}명: ${s.names.join(', ')}`], ['내용', s.text, true]] }));
  function meeting(m, data, mode) {
    const M = LTC.meet, sn = (id) => ((data.staff || []).find((s) => s.id === id) || {}).name || '', people = m.staffIds.map(sn).concat(String(m.others || '').split(',').map((x) => x.trim())).filter(Boolean), isCase = m.kind === 'case', c = (data.clients || []).find((x) => x.id === m.clientId), org = (data.org || {}).name, L = M.label(m.kind);
    if (mode === 'sign') return sign({ title: `${L} 서명 목록`, left: `날짜: ${dot(m.date)}`, org, names: people, inks: m.staffIds.map((id) => ((m.say || []).find((x) => x.staffId === id) || {}).sg || (SG() && SG().old(m, data) ? SG().by(data, 'staff', id, m.date) : '')) });
    return record({ title: /회의$/.test(L) ? `${L}록` : `${L} 회의록`, left: `회의일: ${dot(m.date)}`, org, who: c ? clientLine(c) : '', rows: [['회의한 날', dot(m.date)], ['시각·장소', m.place], ['작성자', sn(m.by)], ['참석', people.join(', ')], [isCase ? '선정 사유 (문제점)' : '주제', m.topic, isCase], ['회의 내용', m.text, true], [isCase ? '사례관리 계획' : '정한 것', m.plan, true]].concat(isCase ? (m.say || []).filter((x) => x.t).map((x) => [`${sn(x.staffId)} 의견`, x.t]).concat([['급여제공 반영', [m.applyOn && dot(m.applyOn), m.apply].filter(Boolean).join('\n'), true], ['회의 평가', [[m.reviewOn && dot(m.reviewOn), sn(m.reviewBy), m.solved].filter(Boolean).join(' · '), m.review, m.more && `더 할 일: ${m.more}`].filter(Boolean).join('\n'), true]]) : []) });
  }
  const weeklySheet = (c, rows, data) => sheet({ title: '상태변화 기록지', left: '', org: (data.org || {}).name, body: `${clientLine(c)}<table class="pp-t wk"><thead><tr><th scope="col">기간</th><th scope="col">상태변화 내용</th><th scope="col">작성일</th><th scope="col">작성자</th><th scope="col">서명</th></tr></thead><tbody>${rows.map((x) => `<tr><td>${dot(x.from)}<br>~ ${dot(x.to)}</td><td class="l">${esc(x.record.text)}</td><td>${dot(x.record.written)}</td><td>${esc(((data.staff || []).find((s) => s.id === x.record.staffId) || {}).name || '')}</td><td>${SG() && SG().week(x.record, data) ? SG().by(data, 'staff', x.record.staffId, x.record.written) : ''}</td></tr>`).join('')}</tbody></table><p class="pp-note">주 1회 이상 상태변화를 위주로 문제점, 사고 내용, 앞으로의 돌봄 계획을 적고 시설장에게 보고합니다.</p>` });

  /* ---------- 법정 서식 ---------- */
  /* 장기요양급여비용 명세서 (시행규칙 별지 제24호서식 <개정 2013. 6. 10.>). r: billing.monthRows의 한 줄 */
  function bill(r, data, today) {
    const o = data.org || {}, c = r.client, biz = String(o.bizNo || '').replace(/\D/g, ''), no = /^\d{10,11}$/.test(biz) && Number(biz) ? `${biz.slice(0, 3)}-${biz.slice(3, 5)}-${biz.slice(5, 10)}` : '', y = r.ym.slice(0, 4), s0 = ((c.flow || {}).service || {}).date || '', e0 = ((c.flow || {}).end || {}).date || '', a = `${r.ym}-01`, z = `${r.ym}-${p2(lastDay(r.ym))}`;
    const from = s0 > a && s0 <= z ? s0 : a, to = e0 >= a && e0 < z ? e0 : z, how = LTC.billing.howOf, cardSum = r.pays.filter((p) => how(p) === '카드').reduce((x, p) => x + p.amount, 0), rest = r.paid - cardSum + r.fromPay, got = r.paid + r.fromPay, rc = /^\d{9}$/.test(r.receipt) ? r.receipt : '', last = r.pays.length ? r.pays[r.pays.length - 1].date : today;
    const memo = [r.fromPay ? `가족요양보호사 급여에서 공제 ${won(r.fromPay)}원` : '', got && r.left ? `남은 금액 ${won(r.left)}원` : ''].filter(Boolean).join(', '), num = String(c.no || c.tail || '').replace(/\D/g, '').slice(-4), n = (v) => `<td class="r">${won(v)}</td>`;
    return sheet({ law: true, cls: 'l24', body: `<p class="lw">■ 노인장기요양보험법 시행규칙 [별지 제24호서식] &lt;개정 2013.6.10&gt;</p><div class="l24-h"><h1>장기요양급여비용 명세서</h1><p><span>[ &nbsp; ] 퇴 소</span><span>[ &nbsp; ] 중 간</span></p></div>
      <table><colgroup>${[8, 7.5, 15, 22, 17, 13.5, 17].map((w) => `<col style="width:${w}%">`).join('')}</colgroup><tbody>
      <tr><th>장기요양<br>기관기호</th><td colspan="3">${esc(o.careNo || '')}</td><th>장기요양기관명</th><td colspan="2">${esc(o.name || '')}</td></tr>
      <tr><th>주소</th><td colspan="3">${o.zip ? `(${esc(o.zip)}) ` : ''}${esc(o.address || '')}</td><th>사업자등록번호</th><td colspan="2">${no}</td></tr>
      <tr><th>성명</th><th colspan="2">장기요양인정번호</th><th>급여제공기간</th><th colspan="3">영수증 번호</th></tr>
      <tr><td class="c">${esc(c.name)}</td><td class="c" colspan="2">${esc(c.no || '')}</td><td class="c">${dot(from)} ~ ${dot(to)}</td><td class="c" colspan="3">${num ? `${r.ym.replace('-', '')}-${num}` : ''}</td></tr>
      <tr><th colspan="3">항목</th><th>금액</th><th colspan="3">금액산정내역</th></tr>
      <tr><th rowspan="3">급여</th><th colspan="2">본인부담금①</th>${n(r.self)}<th rowspan="2">총액(급여+비급여)<br>⑨(③+⑧)</th><td class="r" rowspan="2" colspan="2">${won(r.total)}</td></tr>
      <tr><th colspan="2">공단부담금②</th>${n(r.total - r.self)}</tr>
      <tr><th colspan="2">급여 계③(①+②)</th>${n(r.total)}<th>본인부담총액<br>⑩(①+⑧)</th><td class="r" colspan="2">${won(r.self)}</td></tr>
      <tr><th rowspan="9">비급여</th><th colspan="2">식사재료비④</th><td></td><th>이미 납부한<br>금액⑪</th><td colspan="2"></td></tr>
      <tr><th colspan="2">상급침실 이용에 따른<br>추가비용⑤</th><td></td><th rowspan="4">수납금액<br>⑫<br>(⑩-⑪)</th><th>카드</th>${n(cardSum)}</tr>
      <tr><th colspan="2">이ㆍ미용비⑥</th><td></td><th>현금영수증</th>${n(rc ? rest : 0)}</tr>
      <tr><th rowspan="5">기타<br>⑦</th><td></td><td></td><th>현금</th>${n(rc ? 0 : rest)}</tr>
      <tr><td></td><td></td><th>합계</th>${n(got)}</tr>
      <tr><td></td><td></td><th colspan="3">현금영수증</th></tr>
      <tr><td></td><td></td><th>신분확인번호</th><td colspan="2"></td></tr>
      <tr><td></td><td></td><th>현금승인번호</th><td colspan="2" class="c">${rc}</td></tr>
      <tr><th colspan="2">비급여 계<br>⑧(④+⑤+⑥+⑦)</th><td></td><td colspan="3">※ 비고 ${esc(memo)}</td></tr></tbody></table>
      <table class="mid"><colgroup>${[14, 8, 15, 11, 17, 10, 10, 15].map((w) => `<col style="width:${w}%">`).join('')}</colgroup><tbody><tr><th rowspan="2">신용카드를<br>사용하실때</th><th>회원<br>번호</th><td></td><th>승인번호</th><td></td><th>할부</th><td></td><th>사용금액</th></tr><tr><th>카드<br>종류</th><td></td><th>유효기간</th><td></td><th>가맹점<br>번호</th><td></td><td></td></tr></tbody></table>
      <p class="l24-d">${dot(last).split('.').map(Number).map((v, i) => `${v}${['년', '월', '일'][i]}`).join(' &nbsp; ')}</p><p class="l24-s"><span>장기요양기관명 : ${esc(o.name || '')}</span><span>대표자 : ${esc(o.owner || '')}</span><span class="seal">(인)${o.stamp ? `<img src="${esc(o.stamp)}" alt="">` : ''}</span></p>
      <div class="lw-f"><p>* 이 명세서(영수증)는 「소득세법」에 따른 의료비 또는 「조세특례제한법」에 따른 현금영수증(현금영수증 승인번호가 적힌 경우) 공제신청에 사용할 수 있습니다. 다만, 지출증빙용으로 발급된 현금영수증(지출증빙)은 공제신청에 사용할 수 없습니다.</p><p>* 이 명세서(영수증)에 대한 세부내역을 요구할 수 있습니다.</p><p>* 비고란은 장기요양기관의 임의활용 란으로 사용합니다. 다만, 복지용구의 경우 품목과 구입ㆍ대여를 구분하여 적으시기 바랍니다.</p></div>` });
  }

  const nameOf = (data, id) => ((data.staff || []).find((s) => s.id === id) || {}).name || '', minOf = (t) => { const m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
  /* 기록한 시각만 적는다. 기록하지 않은 방문은 날짜만 넣고 비워 둔다 */
  const timeOf = (p) => { if (!p || !p.done) return { a: '', b: '', n: '' }; const end = LTC.schedule && Number(p.code) && p.service !== 'bath' ? LTC.schedule.endText(p) : '', a = p.from || p.time || '', b = p.to || (p.from ? '' : end), x = minOf(a), y = minOf(b); return { a, b, n: x === null || y === null ? '' : (y - x + 1440) % 1440 }; };
  const idTable = (c, o) => `<table class="id"><tbody><tr><td>수급자 성명 <b>${esc(c.name || '')}</b></td><td>생년월일 <b>${dot(c.birth)}</b></td><td>장기요양등급 <b>${esc(gradeOf(c))}</b></td><td>장기요양인정번호 <b>${esc(c.no || '')}</b></td></tr><tr><td colspan="2">장기요양기관명 <b>${esc(o.name || '')}</b></td><td colspan="2">장기요양기관기호 <b>${esc(o.careNo || '')}</b></td></tr></tbody></table>`;
  /* 장기요양급여 제공기록지(방문요양) (별지 제12호서식 <개정 2025. 12. 12.>): 한 주(월~일)에 한 장. 하루에 두 번 이상이면 칸을 더 쓰고 7칸이 넘으면 다음 장
     month: 수기 기록지. 수급자 댁에 두고 태그를 못 찍은 날만 적는 종이라 주로 나누지 않고 한 달 치를 이어 적는다. 7칸이 넘으면 다음 장 */
  function careSheets(c, ym, data, month) {
    const V = ['care', 'family', 'cognitive'], plans = (((data.months || {})[ym] || {}).plans || []).filter((p) => p.clientId === c.id && V.includes(p.service)).sort((a, b) => a.date.localeCompare(b.date) || String(a.time || '').localeCompare(String(b.time || ''))), weeks = {};
    plans.forEach((p) => { const d = new Date(p.date + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); const k = month ? ym : d.toISOString().slice(0, 10); (weeks[k] = weeks[k] || []).push(p); });
    const pages = []; Object.keys(weeks).sort().forEach((k) => { for (let i = 0; i < weeks[k].length; i += 7) pages.push(weeks[k].slice(i, i + 7)); });
    const PL = LTC.careRec ? LTC.careRec.plansOf(data, c.id) : []; return (pages.length ? pages : [[]]).map((l) => careSheet(c, ym, data, l, PL));
  }
  const sgOf = (p, k) => { const d = LTC.careRec && p && p.rec && p.rec.sg ? LTC.careRec.clean(p.rec.sg[k]) : ''; return d ? `<svg class="sgv" viewBox="0 0 300 100"><path d="${d}"/></svg>` : ''; };
  /* 방문 기록지 서명 칸: 화면에서 받은 서명이 먼저, 옮겨 온 기록이면 보관한 서명 */
  const heldOf = (data, p, who, id) => (id && SG() && SG().visit(p, data) ? SG().by(data, who, id, p.date) : '');
  const byOf = (p, c, data) => { if (data && !(p && p.rec && p.rec.sg && p.rec.sg.c) && heldOf(data, p, 'near', c.id)) { const g = SG().pick(data, 'guard', c.id, p.date); return esc(g ? g.name || c.guardian || '' : c.name || ''); } const by = p && p.rec && p.rec.sg && p.rec.sg.c ? p.rec.by : ''; return by ? esc(by === '본인' ? c.name || '' : `${c.guardian || ''}(${by})`) : ''; };
  /* 특이사항: 다녀온 날마다 한 줄. 그날 적은 특이사항과 고시에 따라 적는 사유를 함께 넣고, 적은 것이 없으면 날짜만 두고 비운다. 같은 날 두 번 갔으면 시작 시각도 적는다. 서식처럼 적어도 두 줄은 둔다 */
  function saidOf(l) {
    const V = l.filter((p) => p && p.done), md = (p) => `${Number(p.date.slice(5, 7))}/${Number(p.date.slice(8))}`, twice = (p) => V.filter((x) => x.date === p.date).length > 1;
    const out = V.map((p) => [md(p), twice(p) ? timeOf(p).a : '', LTC.careRec ? [LTC.careRec.of(p).memo, p.diff && p.why, ...Object.values(p.rs || {})].filter(Boolean).join('. ') : '']); while (out.length < 2) out.push(['/', '', '']); return out;
  }
  /* blank: 빈 기록지에 미리 적을 요양보호사들. 날짜·시간·체크·서명은 비운다 */
  function careSheet(c, ym, data, l, PL, blank) {
    const S = Array.from({ length: 7 }, (_, i) => l[i] || null), each = (f) => S.map((p) => `<td class="c">${f(p)}</td>`).join(''), times = S.map(timeOf), C = LTC.careRec, V = S.map((p) => (C && p && p.done ? C.withPlan(p, PL) : null)), ck = (i) => S.map((p, j) => `<td class="c">${V[j] && V[j].it.includes(i) ? '☑' : '□'}</td>`).join(''), mn = (k) => V.map((v) => `<td class="r">${(v && v.did[k]) || ''} 분</td>`).join(''), st = (k) => V.map((v) => `<td class="c">${['호전', '유지', '악화'].map((h, n) => `<span class="n3${v && v.state[k] === h ? ' on' : ''}">${n + 1}</span>`).join('')}</td>`).join(''), cnt = (k) => V.map((v) => `<td class="r">${(v && v[k]) || ''} 회</td>`).join(''), said = blank ? S.map(() => ['/', '', '']) : saidOf(l);
    const row = (t, v) => `<tr>${t}${v}</tr>`, th = (t, o) => `<th${o || ''}>${t}</th>`;
    return sheet({ law: true, cls: said.length > 3 ? 'l12 many' : 'l12', body: `<p class="lw">■ 노인장기요양보험법 시행규칙 [별지 제12호서식] &lt;개정 2025. 12. 12.&gt;</p><h1>장기요양급여 제공기록지(방문요양)</h1><p class="lw-p">(앞쪽)</p>${idTable(c, data.org || {})}
      <table class="g"><colgroup><col style="width:7%"><col style="width:10%"><col style="width:26%">${'<col>'.repeat(7)}</colgroup><tbody>
      ${row(th('일정<br>관리', ' rowspan="4"') + th(`( ${ym.slice(0, 4)} )년 &nbsp; 월/일`, ' colspan="2"'), each((p) => (p ? `${Number(p.date.slice(5, 7))}/${Number(p.date.slice(8))}` : '/')))}
      ${row(th('제공<br>시간', ' rowspan="3"') + th('총시간'), times.map((t) => `<td class="r">${t.n} 분</td>`).join(''))}${row(th('시작시간'), times.map((t) => `<td class="c">${esc(t.a) || ':'}</td>`).join(''))}${row(th('종료시간'), times.map((t) => `<td class="c">${esc(t.b) || ':'}</td>`).join(''))}
      ${row(th('서<br>비<br>스<br><br>제<br>공', ' rowspan="14"') + th('신체<br>활동<br>지원', ' rowspan="7"') + th('개인위생(옷갈아입기, 세면,<br>구강청결, 몸단장 도움 등 )'), ck(0))}
      ${['몸 씻기 도움', '식사 도움<br>(영양관리 등)', '체위변경', '이동 도움(보행,<br>보장구사용 등 도움)', '화장실이용하기'].map((t, i) => row(th(t), ck(i + 1))).join('')}${row(th('제공시간'), mn('신체활동'))}
      ${row(th('인지활동<br>지원', ' rowspan="2"') + th('인지자극활동'), mn('인지자극활동'))}${row(th('일상생활 함께하기'), mn('일상생활 함께하기'))}${row(th('인지관리<br>지원') + th('인지행동변화 관리 등'), mn('인지행동변화 관리'))}${row(th('정서지원') + th('의사소통 도움 등<br>말벗, 격려'), mn('정서지원'))}
      ${row(th('가사 및<br>일상생활<br>지원', ' rowspan="3"') + th('식사준비, 청소 및 주변정리<br>정돈, 세탁 등'), ck(6))}${row(th('개인활동지원<br>(외출시 동행 등)'), ck(7))}${row(th('제공시간'), mn('가사 및 일상생활'))}
      ${['신체기능', '식사기능', '인지기능'].map((t, i) => row((i ? '' : th('변화<br>상태', ' rowspan="5"')) + th(t) + th('<span class="n3">1</span>호전 <span class="n3">2</span>유지 <span class="n3">3</span>악화'), st(t))).join('')}
      ${row(th('배변변화', ' rowspan="2"') + th('대변 실수 횟수'), cnt('soil'))}${row(th('소변 실수 횟수'), cnt('wet'))}
      ${said.map(([d, h, t], i) => `<tr class="sd">${i ? '' : th('특이<br>사항', ` rowspan="${said.length}"`)}${th(`${d}${h ? ` <small>${esc(h)}</small>` : ''}`)}<td colspan="8" class="say">${esc(t)}</td></tr>`).join('')}
      ${row(th('서명', ' colspan="2" rowspan="2"') + th('장기요양요원 성명<br>(서명)'), S.map((p) => `<td class="c sg">${esc((p ? [p.staffId, p.staffId2].filter(Boolean) : blank || []).map((x) => nameOf(data, x)).join(' '))}${sgOf(p, 'w') || (p ? heldOf(data, p, 'staff', p.staffId) : '')}</td>`).join(''))}${row(th('수급자 또는 보호자 성명<br>(서명)'), S.map((p) => `<td class="c sg">${byOf(p, c, data)}${sgOf(p, 'c') || (p ? heldOf(data, p, 'near', c.id) : '')}</td>`).join(''))}</tbody></table><p class="lw-e">210mm×297mm[백상지 80g/㎡(재활용품)]</p>` });
  }
  /* 장기요양급여 제공기록지(방문목욕) (별지 제13호서식 <개정 2025. 12. 12.>): 한 장에 세 번 */
  const careBlank = (c, ym, data, who) => careSheet(c, ym, data, [], [], who || []), bathBlank = (c, ym, data, who) => bathSheets(c, ym, { ...data, months: {} }, who || []).join('');
  function bathSheets(c, ym, data, blank) {
    const plans = (((data.months || {})[ym] || {}).plans || []).filter((p) => p.clientId === c.id && p.service === 'bath').sort((a, b) => a.date.localeCompare(b.date)), pages = [], PL = LTC.careRec ? LTC.careRec.plansOf(data, c.id) : [];
    for (let i = 0; i < Math.max(plans.length, 1); i += 3) pages.push([0, 1, 2].map((j) => plans[i + j] || null));
    const part = (p) => { const t = timeOf(p), d = p ? p.date : '', C = LTC.careRec, v = C && p && p.done ? C.withPlan(p, PL) : null, place = v ? v.place : '', k = (x, on) => `[ ${on ? '✓' : '&nbsp;'} ] ${x}`, h = (g, x) => k(x, v && v[g].includes(x)), pl = (x) => k(x, place === x), note = p && p.done && C ? [C.of(p).memo, p.diff && p.why, ...Object.values(p.rs || {})].filter(Boolean).join('. ') : '';
      return `<table class="b"><colgroup><col style="width:9%"><col style="width:22%"><col style="width:23%"><col style="width:23%"><col style="width:23%"></colgroup><tbody><tr><td colspan="5" class="t"><span>( ${d ? d.slice(0, 4) : Array.isArray(blank) ? ym.slice(0, 4) : '&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;'} )년 &nbsp; ${d ? Number(d.slice(5, 7)) : '&nbsp;&nbsp;'} 월 &nbsp; ${d ? Number(d.slice(8)) : '&nbsp;&nbsp;'} 일</span><span>총시간 &nbsp; ${t.n} 분</span><span>시작시간 &nbsp; ${t.a || ':'}</span><span>종료시간 &nbsp; ${t.b || ':'}</span></td></tr>
        <tr><th rowspan="2">차 량</th><th>차량 이용<br>※ 차량번호<br>( &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; &nbsp; )</th><td colspan="3" class="two"><span>${pl('차량내 목욕')}</span><span>${pl('가정내 목욕')}</span></td></tr><tr><th>차량 미이용</th><td>${pl('가정내(이동식)욕조')}</td><td>${pl('장기요양기관')}</td><td>${pl('대중목욕탕')}</td></tr>
        <tr><th colspan="2">제공 방법</th><td>${h('way', '전신 입욕')}</td><td>${h('way', '침상')}</td><td>${h('way', '목욕의자')}</td></tr><tr><th rowspan="2">상 태<br>확 인</th><th>목욕 전</th><td>${h('pre', '배뇨·배변')}</td><td>${h('pre', '욕창')}</td><td>${h('pre', '얼굴색·피부색')}</td></tr><tr><th>목욕 후</th><td>${h('post', '얼굴색·피부색')}</td><td>${h('post', '몸단장')}</td><td>${h('post', '주변정리')}</td></tr>
        <tr class="sp"><th>특이<br>사항</th><td colspan="4" class="say">${esc(note)}</td></tr><tr class="sg"><th>서명</th><th>장기요양요원<br>성명</th><td><p>${esc(p ? nameOf(data, p.staffId) : Array.isArray(blank) ? nameOf(data, blank[0]) : '')}${sgOf(p, 'w') || (p ? heldOf(data, p, 'staff', p.staffId) : '')}<i>(서명)</i></p><p>${esc(p ? nameOf(data, p.staffId2) : Array.isArray(blank) ? nameOf(data, blank[1]) : '')}${sgOf(p, 'w2') || (p ? heldOf(data, p, 'staff', p.staffId2) : '')}<i>(서명)</i></p></td><th>수급자 또는 보호자<br>성명</th><td class="r">${byOf(p, c, data)}${sgOf(p, 'c') || (p ? heldOf(data, p, 'near', c.id) : '')}(서명)</td></tr></tbody></table>`; };
    return pages.map((l) => sheet({ law: true, cls: 'l13', body: `<p class="lw">■ 노인장기요양보험법 시행규칙 [별지 제13호서식] &lt;개정 2025.12.12.&gt;</p><h1>장기요양급여 제공기록지(방문목욕)</h1><p class="lw-p">(앞쪽)</p>${idTable(c, data.org || {})}${l.map(part).join('')}<p class="lw-e">210mm×297mm[백상지 80g/㎡]</p>` }));
  }
  /* 표의 빈 칸 합치기. 앞쪽 lead칸은 비었거나 위와 같으면(그 앞 칸도 이어질 때) 위 칸에 합친다. pack의 칸은 비었을 때만, tail은 pack이 모두 합쳐질 때만 합친다 → 줄마다 [칸 번호, 글, 몇 줄] */
  function merged(rows, lead, pack, tail) {
    const top = [], out = rows.map(() => []), t = (r, j) => String(r[j] == null ? '' : r[j]).trim();
    rows.forEach((r, i) => { let on = i > 0, all = true; const up = (j) => { top[j][2] += 1; }, put = (j) => { top[j] = [j, t(r, j), 1]; out[i].push(top[j]); }, n = Math.max(r.length, lead);
      for (let j = 0; j < n; j += 1) { const same = i > 0 && top[j] && (!t(r, j) || t(r, j) === top[j][1]);
        if (j < lead) { on = on && same; if (on) up(j); else put(j); } else if ((pack || []).includes(j)) { const go = on && i > 0 && !!top[j] && !t(r, j) && (pack || []).every((k) => !t(r, k)); if (go) up(j); else { put(j); all = false; } } else if (j === tail) { if (on && all && same) up(j); else put(j); } else put(j); } });
    return out;
  }
  const mergedRows = (rows, lead, pack, tail) => merged(rows, lead, pack, tail).map((l) => `<tr>${l.map(([, v, n]) => `<td${n > 1 ? ` rowspan="${n}"` : ''}>${esc(v)}</td>`).join('')}</tr>`).join('');
  /* 계획 기록 하나에 들어 있는 급여 종류. 계획서는 종류마다 한 장이다 */
  const PLAN_KIND = ['방문요양', '방문목욕', '방문간호'];
  function planKinds(r) {
    const K = LTC.formKit, SP = K.SPECS.plan, v = r.form || {}, of = (x) => PLAN_KIND.find((k) => String(x || '').includes(k)), own = r.kind || '방문요양';
    const has = [K.keyOf(SP, /^급여제공계획 작성$/), K.keyOf(SP, /^급여제공계획 내용$/)].flatMap((k) => (Array.isArray(v[k]) ? v[k] : []).map((x) => of(x[0]))).filter(Boolean); const l = PLAN_KIND.filter((k) => has.includes(k)); return !l.length ? [own] : l;
  }
  const planSheet = (r, data) => planKinds(r).map((k) => planOne(r, data, k)).join('');
  /* 장기요양급여 제공 계획서(방문요양, 방문목욕, 방문간호) (별지 제11호의3서식 <개정 2021. 6. 30.>). 고른 급여 종류의 줄만 넣는다 */
  function planOne(r, data, only) {
    const K = LTC.formKit, SP = K.SPECS.plan, v = r.form || {}, g = (re) => { const k = K.keyOf(SP, re); return k === undefined ? '' : v[k]; }, o = data.org || {}, c = (data.clients || []).find((x) => x.id === r.clientId) || {}, KIND = [only], made = Array.isArray(g(/^급여제공계획 작성$/)) ? g(/^급여제공계획 작성$/) : [], all = Array.isArray(g(/^급여제공계획 내용$/)) ? g(/^급여제공계획 내용$/) : []; let kd = ''; const rows = all.filter((x) => { kd = PLAN_KIND.find((k) => String(x[0] || '').includes(k)) || (x[0] ? '' : kd); return !kd || kd === only; });
    const line = (k) => { const own = (r.kind || '방문요양') === k ? [k, dot(((c.flow || {}).contract || {}).date), '', r.to || '', dot(r.date), dot(r.sent)] : [], got = made.find((x) => String(x[0] || '').includes(k)), m = got ? got.map((x, i) => x || own[i] || '') : own; return `<tr><td>${esc(k)}</td>${[1, 2, 3, 4, 5].map((i) => `<td class="c">${esc(m[i] || '')}</td>`).join('')}</tr>`; }, aim = (k) => { const x = g(new RegExp(`^목표 \\(${k}\\)`)); return x || ''; };
    const f = (t, val) => `<small>${t}</small><b>${esc(val || '')}</b>`, body = rows.length ? rows : [[r.kind || '', '', '', r.text || '', '', '', '', nameOf(data, r.staffId)]], pad = Math.max(0, 4 - body.length), day = r.sent || r.date;
    return sheet({ law: true, cls: 'l11', body: `<p class="lw">■ 노인장기요양보험법 시행규칙 [별지 제11호의3서식] &lt;개정 2021. 6. 30.&gt;</p><h1>장기요양급여 제공 계획서(방문요양, 방문목욕, 방문간호)</h1><p class="lw-n"><span>※ 뒤쪽의 작성방법 및 유의사항을 읽고 작성하시기 바라며, 색상이 어두운 란은 적지 않습니다.</span><span>(앞쪽)</span></p>
      <table class="gray"><tbody><tr><td>접수번호</td><td>접수일</td></tr></tbody></table>
      <table class="f"><tbody><tr><th rowspan="4">①수급자</th><td>${f('수급자 성명', c.name)}</td><td>${f('생년월일', dot(c.birth))}</td></tr><tr><td colspan="2">${f('전화번호(휴대전화번호)', c.tel)}</td></tr><tr><td>${f('장기요양등급', gradeOf(c))}</td><td>${f('장기요양인정번호', c.no)}</td></tr><tr><td>${f('장기요양 인정유효기간', [dot(c.certFrom), dot(c.certTo)].some(Boolean) ? `${dot(c.certFrom)} ~ ${dot(c.certTo)}` : '')}</td><td>${f('개인별장기요양이용계획서 번호', g(/이용계획서 번호/) || (c.no && c.issueNo && c.seqNo ? `${c.no}-${c.issueNo} (${c.seqNo})` : ''))}</td></tr></tbody></table>
      <table class="f"><tbody><tr><th rowspan="2">②동의자</th><td>${f('성명', g(/^성명$/) || c.guardian)}</td><td>${f('수급자와의 관계', g(/^수급자와의 관계/) || c.guardianRel)}</td></tr><tr><td>${f('전화번호(휴대전화번호)', g(/^전화번호/))}</td><td>${f('동의일', dot(g(/^동의일/) || r.told))}</td></tr></tbody></table>
      <table class="f"><tbody><tr><th>③장기<br>요양기관</th><td>${f('장기요양기관명', o.name)}</td><td>${f('장기요양기관기호', o.careNo)}</td></tr></tbody></table>
      <table><colgroup><col style="width:10%"><col style="width:13%"><col style="width:13%"><col style="width:17%"><col style="width:23%"><col><col></colgroup><tbody><tr><th rowspan="${KIND.length + 1}">④<br>급여제공<br>계획<br>작성</th><th>장기요양급여<br>종류</th><th>장기요양급여<br>계약일</th><th>장기요양급여<br>계약기간</th><th>장기요양급여<br>제공 계획서<br>적용기간</th><th>작성일</th><th>통보일</th></tr>${KIND.map(line).join('')}</tbody></table>
      <table class="k"><colgroup><col style="width:10%"><col style="width:12%"><col style="width:18%"><col style="width:13%"><col style="width:21%"><col style="width:8%"><col style="width:9%"><col></colgroup><tbody><tr><th colspan="8">⑤급여제공계획 내용</th></tr>${KIND.map((k, i) => `<tr>${i ? '' : `<th rowspan="${KIND.length}">목표</th>`}<th>${esc(k)}</th><td colspan="6">${esc(aim(k))}</td></tr>`).join('')}
        <tr><th>급여종류</th><th>장기요양<br>필요영역</th><th>장기요양<br>세부목표</th><th>장기요양<br>필요내용</th><th>세부 제공내용</th><th>횟수</th><th>시간</th><th>작성자</th></tr>${mergedRows(body.map((x) => Array.from({ length: 8 }, (_, i) => x[i] || '')), 3, [5, 6], 7)}${`<tr>${'<td></td>'.repeat(8)}</tr>`.repeat(pad)}</tbody></table>
      <table class="op"><tbody><tr><th>종합의견</th><td>${esc(r.action || '')}<p>총괄 확인자 <b>${esc(g(/^총괄 확인자/) || '')}</b></p></td></tr></tbody></table>
      <p class="say">「노인장기요양보험법」 제27조 및 같은 법 시행령 제13조, 같은 법 시행규칙 제21조의2에 따라 수급자의 장기요양급여 제공 계획서 내용을 국민건강보험공단에 통보합니다.</p><p class="day">${String(day).split('-').map(Number).map((n, i) => `${n}${['년', '월', '일'][i]}`).join(' &nbsp; ')}</p>
      <div class="sgn"><p><span>장기요양기관의 장(대표자)</span><b>${esc(o.owner || '')}</b><i>${seal(o.ownerSeal || o.stamp, '(서명 또는 인)')}</i></p><p><span>동의자</span><b>${esc((LTC.agree && r.ag && r.ag.to) || g(/^성명$/) || c.guardian || '')}</b><i>${(r.ag && r.ag.sg && LTC.agree.ink(r.ag)) || (SG() && SG().mark(r, data, '동의자', g(/^동의일/) || (r.ag || {}).signed || r.told || r.date)) || (LTC.agree && LTC.agree.ink(r.ag)) || '(서명 또는 인)'}</i></p></div><p class="to">국민건강보험공단 이사장 <small>귀하</small></p><p class="lw-e">210mm×297mm[백상지 80g/㎡]</p>` });
  }

  /* 법정 서식의 뒤쪽: 작성방법과 유의사항 (원문 그대로) */
  const BACK = {
    plan: ['작성방법', `※ 급여제공계획은 개인별장기요양이용계획서의 급여종류 범위 내에서 수급자의 기능상태 및 욕구 등을 고려하여 급여개시 전에 작성하고, 수급자 또는 그 가족에게 충분한 설명을 한 이후 수급자 또는 그 가족의 동의를 받아 공단으로 통보해야 합니다.

① 수급자: 수급자 성명, 생년월일, 전화번호, 장기요양등급, 장기요양인정번호, 장기요양 인정유효기간, 개인별장기요양이용계획서 번호를 적습니다.

② 동의자
 - 해당 급여제공계획에 동의하는 사람의 성명, 수급자와의 관계, 전화번호(휴대전화번호)를 적습니다. 다만, 수급자와 동의자가 같은 사람일 경우 작성을 생략할 수 있습니다.
 - 동의일: 해당 급여제공계획 내용에 대해 동의한 날짜를 적습니다.

③ 장기요양기관
 - 장기요양기관명, 장기요양기관기호를 적습니다.

④ 급여제공계획 작성
 - 급여종류: 수급자와 계약이 체결되어 작성하고자 하는 급여제공계획서의 급여를 종류별로 작성합니다.
 - 급여계약일: 수급자와 장기요양기관이 최초로 급여계약을 체결한 날짜를 적습니다.
 - 계약기간: 급여종류별 전체 계약기간(계약 시작일과 종료일)을 적습니다.
 - 적용기간: 급여종별로 급여제공계획서에 따라 실제 급여를 제공하는 기간(시작일과 종료일)을 적습니다.
 - 작성일: 급여제공계획서의 실제 작성 날짜를 적습니다.
 - 통보일: 급여제공계획서의 실제 공단 통보날짜를 적습니다.

⑤ 급여제공계획 내용
 - 목표: 장기요양급여 제공으로 얻고자 하는 종합적인 효과를 적습니다.
 - 장기요양 필요영역: 개인별장기요양이용계획서의 영역과 급여제공에 필요한 영역을 적습니다.
 - 장기요양 세부목표: 세부 제공내용으로 얻고자 하는 수급자의 기능상태 향상 또는 욕구해결 등의 효과를 적습니다.
 - 장기요양 필요내용: 개인별장기요양이용계획서의 장기요양 필요내용 또는 제공할 급여내용을 적습니다.
 - 세부 제공내용: 급여내용의 세부적인 내용을 적습니다.(예시: 옷 갈아입기 도움 → 옷 준비와 상의 단추 채우기 도움)
 - 횟수/시간: 세부 제공내용의 일간(주간, 월간, 수시 등) 제공 횟수와 급여를 제공하는 데 소요되는 시간을 적습니다.
 - 작성자: 급여제공계획 작성자의 직종과 성명을 적습니다.
 - 종합의견 : 급여제공계획에 따른 서비스 제공에 필요한 사항으로 직접 서비스제공자와 가족 등이 공유할 내용 및 유의 사항 등 개인별장기요양이용계획서의 필요내용과 다르게 급여를 제공하는 경우 그 사유를 적습니다.
 - 총괄 확인자 : 급여제공계획서에 대한 총괄 관리자(목표달성 확인, 모니터링 등 역할 수행자)의 직종과 성명을 적습니다.`, '유의사항', `1. 급여종류별 또는 기관별로 장기요양급여제공계획서 작성합니다.
2. 복지용구에 대한 급여제공계획서는 작성하지 않습니다.`],
    care: ['', '', '유의사항', `1. 일정관리란, 서비스제공란에 날짜 및 급여제공시간을 기록합니다.
2. 변화상태란에 √표를 하고, 배변변화란은 실수횟수를 기록합니다(기저귀를 사용하는 경우 교환 횟수를 기록합니다).
3. 인지활동형 방문요양을 제공하는 경우 인지활동지원란에 급여제공시간을 기록하고 특이사항란에 프로그램 운영내용을 자세히 기록합니다.
4. 특이사항란은 급여제공시 확인한 사항 및 조치사항 등을 기록합니다(여백 부족 시 별지 사용 가능합니다).
  예) 엉덩이 짓물러 파우더 바름, 혈액투석 받으러 병원 동행함 등
5. 서명은 제공받은 장기요양급여에 대해 확인이 가능한 수급자 또는 보호자가 합니다. 다만, 수급자의 심신장애 또는 보호자의 부재 등으로 직접 서명을 할 수 없을 때에는 장기요양요원이 그 사유를 서명란에 기재합니다.`],
    bath: ['', '', '유의사항', `1. 차량이용인 경우 차량 내 또는 가정 내 목욕 여부를 √표를 하고, 차량번호를 기록, 차량 미이용인 경우 제공장소(가정, 장기요양기관, 대중목욕탕)에 √표를 합니다.
2. 제공방법란은 해당 사항에 √표를 합니다.
3. 상태확인란은 목욕 전ㆍ후 해당 사항을 확인한 경우 √표를 합니다.
4. 특이사항란은 급여제공 시 관찰한 수급자의 상태 등을 자세히 기록합니다(여백 부족 시 별지 사용가능합니다).
  예) 발진, 창백, 멍 등 피부상태, 욕창발생 부위, 오한, 발열 여부, 상태변화 시 조치사항 등
5. 서명은 제공받은 장기요양등급에 대해 확인이 가능한 수급자 또는 보호자가 합니다. 다만, 수급자의 심신장애 또는 보호자의 부재 등으로 직접 서명을 할 수 없을 때에는 장기요양요원이 그 사유를 서명란에 기재합니다.`],
  };
  const CARE_L = [['#', '신체활동 지원'], ['세면도움', '얼굴과 목, 손 씻기 등, 사용 물품 정리, 세면대까지의 이동 포함'], ['구강청결 도움', '구강청결(양치질 등), 양치 지켜보기, 가글액ㆍ물 양치, 틀니손질, 필요물품 준비 및 사용물품의 정리'], ['식사도움', '식사 차리기, 식사보조, 구토물 정리'], ['몸단장', '머리단장, 손발톱 깎기, 면도, 면도지켜 보기, 화장하기, 필요물품 준비 및 사용물품의 정리'], ['옷갈아입기 도움', '의복준비(양말, 신발 포함), 지켜보기 및 지도, 겉옷 및 속옷 갈아입히기, 의복정리'], ['머리감기 도움', '세면대까지의 이동보조 포함, 머리감기, 머리 말리기, 필요물품 준비 및 사용물품의 정리'], ['몸 씻기 도움', '욕실이동과 몸 씻기 준비, 입욕준비, 입욕 시 이동보조, 몸 씻기(샤워 포함), 옷 갈아 입히기, 사용물품 정리'], ['화장실 이용하기', '화장실 이동지원, 이동변기 사용 도움, 배뇨ㆍ배변 도움, 지켜보기, 기저귀 교환, 용변 후 처리지원, 필요물품 준비 및 사용물품의 정리'], ['이동도움', '침대에서 휠체어로 옮겨 타기, 보행도움, 보조기구(보장구)를 이용한 도움'], ['체위변경', '체위변경, 일어나 앉기 도움'], ['신체기능의 유지ㆍ증진', '관절오그라듦 예방활동, 보행 및 서있기 연습 보조, 기구사용운동보조, 보장구 이용 도움, 복약도움']];
  const CARE_R = [['#', '인지활동 지원(인지활동형 방문요양)'], ['인지자극 활동', '인지자극 프로그램 준비, 교재 또는 도구를 활용하여 프로그램 실행, 준비물품 정리'], ['일상생활 함께하기', '잔존기능 유지ㆍ향상을 위한 수급자와 함께 신체활동, 개인활동 및 가사활동을 수행'], ['#', '인지관리 지원'], ['인지행동 변화관리 등', '행동변화 감소도움 및 대처, 수급자 및 수발자 안전관리 도움, 정서적 안정과 생활의욕 향상 도움, 인지기능향상을 위한 인지활동 지원 등'], ['#', '정서 지원'], ['의사소통 도움, 말벗, 격려 등', '의사소통 도움, 말벗 및 격려ㆍ위로 등 정서적 지원, 사회적 지지체계 연계와 관계망 연결, 비상연락망 준비 등 안부확인을 위한 방문 및 생활상의 문제 상담, 대화ㆍ편지ㆍ전화 등의 방법으로 수급자의 욕구 파악 및 의사 전달 대행'], ['#', '가사 및 일상생활지원'], ['개인활동 지원', '외출시 동행, 장보기, 산책, 은행, 관공서, 병원 등 방문 시 부축 또는 동행(차량 이용 포함)하고 책임 귀가'], ['식사준비, 청소 및 주변정돈, 세탁', '수급자를 위한 음식물 조리, 설거지, 주방정리, 청소 및 주변정리 정돈, 의복세탁 및 관리']];
  function back(kind) {
    const [a, b, c, d] = BACK[kind], half = (l) => `<table><colgroup><col style="width:28%"><col></colgroup><thead><tr><th>구분</th><th>세부내용</th></tr></thead><tbody>${l.map(([k, v]) => (k === '#' ? `<tr><th colspan="2"><b>${v}</b></th></tr>` : `<tr><th>${k}</th><td>${v}</td></tr>`)).join('')}</tbody></table>`;
    return sheet({ law: true, cls: 'lback', body: `<p class="lw-p">(뒤쪽)</p>${a ? `<h2>${a}</h2><div class="tx">${b}</div>` : ''}${kind === 'care' ? `<div class="two2">${half(CARE_L)}${half(CARE_R)}</div>` : ''}<h2>${c}</h2><div class="tx">${d}</div>` });
  }

  /* 청구대장·입금대장·퇴직적립금·입금 영수증 */
  const org = (data) => (data.org || {}).name || '', ymText = (ym) => `${Number(ym.slice(0, 4))}년 ${Number(ym.slice(5))}월`, sumOf = (l, k) => l.reduce((a, r) => a + (r[k] || 0), 0), R = (v) => ({ t: won(v) || '0', r: 1 }), B = (v) => ({ t: won(v) || '0', r: 1, b: 1 });
  const dueBook = (rows, ym, data) => list({ title: '본인부담금 청구대장', left: `급여 월: ${ymText(ym)}`, org: org(data), heads: ['연번', '수급자', '등급', '본인부담률', '공단부담금', '본인부담금', '비급여', '합계'], rows: rows.map((r, i) => [i + 1, r.client.name, gradeOf(r.client), rateOf(r.client), R(r.total - r.self), R(r.self), R(0), R(r.total)]), foot: [[{ t: `합계 ${rows.length}명`, span: 4, b: 1 }, B(sumOf(rows, 'total') - sumOf(rows, 'self')), B(sumOf(rows, 'self')), B(0), B(sumOf(rows, 'total'))]] });
  function paidBook(rows, ym, data) {
    const l = rows.flatMap((r) => r.pays.map((p) => [r.client.name, dot(p.date), p.name || '', LTC.billing.howOf(p), p.amount]).concat(r.fromPay ? [[r.client.name, '', '가족요양보호사', '급여에서 공제', r.fromPay]] : []).concat((r.backs || []).map((b) => [r.client.name, dot(b.date), b.name || '', LTC.billing.backText(b), -b.amount]))).sort((a, b) => (a[1] || '9').localeCompare(b[1] || '9') || a[0].localeCompare(b[0], 'ko'));
    return list({ title: '본인부담금 입금대장', left: `급여 월: ${ymText(ym)}`, org: org(data), heads: ['연번', '수급자', '입금일', '입금한 분', '방법', '금액'], rows: l.map((x, i) => [i + 1, x[0], x[1], x[2], x[3], R(x[4])]), foot: [[{ t: `합계 ${l.length}건`, span: 5, b: 1 }, B(l.reduce((a, x) => a + x[4], 0))]] });
  }
  /* 입금 영수증: 가로 한 장에 수급자 보관용과 기관 보관용 */
  function receipt(r, p, data) {
    const o = data.org || {}, one = (t) => `<div class="rc"><p class="rc-k">${t}</p><h1>입금 영수증</h1><table class="pp-r"><tbody>${[['수급자', r.client.name], ['급여 월', ymText(r.ym)], ['입금일', dot(p.date)], ['입금한 분', p.name], ['방법', LTC.billing.howOf(p)], ['금액', `${won(p.amount)}원`]].map(([k, v]) => `<tr><th scope="row">${k}</th><td>${esc(v || '')}</td></tr>`).join('')}</tbody></table><p class="rc-t">위 금액을 받았습니다.</p><p class="rc-d">${dot(p.date)}</p><p class="rc-o">${esc(o.name || '')}</p></div>`;
    return sheet({ law: true, land: true, cls: 'rcp', body: `${one('수급자 보관용')}<div class="rc-m"><span>직인</span>${o.stamp ? `<img src="${esc(o.stamp)}" alt="">` : ''}</div>${one('기관 보관용')}` });
  }
  const retireBook = (rows, ym, data) => list({ title: '퇴직적립금 목록', left: ymText(ym), org: org(data), heads: ['연번', '이름', '직종', '입사일', '임금', '퇴직적립금', '넣은 날', '방법'], rows: rows.map((r, i) => [i + 1, r.name, r.job, dot(r.join), R(r.gross), R(r.save), dot((r.retire || {}).date), (r.retire || {}).how || '']), foot: [[{ t: `합계 ${rows.length}명`, span: 4, b: 1 }, B(sumOf(rows, 'gross')), B(sumOf(rows, 'save')), { t: '', span: 2 }]] });

  /* 일정표. who: 'c' 수급자, 's' 요양보호사. id가 없으면 기관 전체 */
  const SVC = { care: '요양', family: '가족', cognitive: '인지', bath: '목욕' }, plansOf = (data, ym) => (((data.months || {})[ym] || {}).plans || []).slice().sort((a, b) => a.date.localeCompare(b.date) || String(a.time || '99').localeCompare(String(b.time || '99')));
  const hm = (n) => `${Math.floor(n / 60)}시간${n % 60 ? ` ${n % 60}분` : ''}`;
  const limLine = (data, ym, id) => { const x = LTC.precheck && LTC.precheck.limits(data, ym)[id]; return x ? `<p class="pp-lim"><span>월 한도액 <b>${R(x.limit).t}원</b></span><span>${x.from === 'claim' ? '청구한 금액' : '짜 둔 일정'} <b>${R(x.used).t}원</b></span>${x.over ? `<b class="x">${R(x.over).t}원 초과</b>` : `<b class="o">${R(x.left).t}원 남음</b>`}</p>` : ''; };
  function monthCal(data, ym, who, id) {
    const cl = {}, st = {}; (data.clients || []).forEach((c) => { cl[c.id] = c; }); (data.staff || []).forEach((s) => { st[s.id] = s; });
    const all = plansOf(data, ym).filter((p) => !id || (who === 'c' ? p.clientId === id : p.staffId === id || p.staffId2 === id)), days = {}, S = LTC.schedule, helpers = (p) => [p.staffId, p.staffId2].filter(Boolean).map((x) => (st[x] || {}).name || '').join('·');
    all.forEach((p) => { const t = p.time ? (id && p.service !== 'bath' ? `${p.time}~${S.endText(p)}` : p.time) : '시간 미정', c = (cl[p.clientId] || {}).name || ''; (days[p.date] = days[p.date] || []).push(!id ? `${t} ${c}` : who === 'c' ? `${t} ${SVC[p.service] || ''} ${helpers(p)}` : `${t} ${SVC[p.service] || ''} ${c}`); });
    // 기관 전체는 같은 시각의 이름을 한 줄에 모은다
    if (!id) Object.keys(days).forEach((d) => { const g = {}; all.filter((x) => x.date === d).forEach((x) => { const t = x.time || '미정'; (g[t] = g[t] || []).push((cl[x.clientId] || {}).name || ''); }); days[d] = Object.keys(g).sort().map((t) => `${t} ${g[t].join(', ')}`); });
    const p = id ? (who === 'c' ? cl[id] : st[id]) || {} : null, by = {}, min = all.filter((x) => x.service !== 'bath').reduce((a, x) => a + S.minutesOf(x), 0); all.forEach((x) => { by[SVC[x.service] || '그 밖'] = (by[SVC[x.service] || '그 밖'] || 0) + 1; });
    return cal({ title: `${ymText(ym)} 일정표`, left: p ? '' : '기관 전체', org: org(data), ym, days, who: p ? (who === 'c' ? clientLine(p) : staffLine(p)) : '', lim: p && who === 'c' ? limLine(data, ym, id) : '', cls: id ? '' : 'many', sum: `모두 ${all.length}번${Object.keys(by).length ? ` (${Object.keys(by).map((k) => `${k} ${by[k]}`).join(', ')})` : ''}${min ? `, 방문요양 ${hm(min)}` : ''}` });
  }
  function dayGrid(data, ym, who) {
    const n = lastDay(ym), all = plansOf(data, ym), D = Array.from({ length: n }, (_, i) => `${ym}-${p2(i + 1)}`), people = (who === 'c' ? data.clients : data.staff) || [], mine = (p) => all.filter((x) => (who === 'c' ? x.clientId === p.id : x.staffId === p.id || x.staffId2 === p.id));
    const lim = who === 'c' && LTC.precheck ? LTC.precheck.limits(data, ym) : null, rows = people.map((p) => [p, mine(p)]).filter((x) => x[1].length).sort((a, b) => a[0].name.localeCompare(b[0].name, 'ko')).map(([p, l]) => [p.name].concat(D.map((d) => { const t = l.filter((x) => x.date === d); return !t.length ? '' : who === 'c' ? t.map((x) => (x.time ? `${Number(x.time.slice(0, 2))}${x.service === 'bath' ? '목' : ''}` : '?')).join(' ') : new Set(t.map((x) => x.clientId)).size; }), l.length, lim ? [!lim[p.id] ? '' : lim[p.id].over ? { t: `${R(lim[p.id].over).t} 초과`, b: 1 } : R(lim[p.id].left).t] : []));
    return !rows.length ? '' : list({ title: `${ymText(ym)} ${who === 'c' ? '수급자별' : '요양보호사별'} 일정`, left: who === 'c' ? '숫자는 방문을 시작하는 시각, 목은 방문목욕' : '숫자는 그날 찾아가는 수급자 수', org: org(data), land: true, heads: [who === 'c' ? '수급자' : '요양보호사'].concat(D.map((d) => `${Number(d.slice(8))} ${DAYS[dow(d)]}`), '합계', lim ? '한도 잔액' : []), rows, lim: !!lim });
  }

  /* 급여내역 안내 대장: 보낸 날, 방법, 받는 분. 직접 드린 것은 서명을 받는다 */
  const giveBook = (l, ym, data) => list({ title: '급여제공기록지 제공대장', left: `급여 월: ${ymText(ym)}`, org: org(data), heads: ['연번', '수급자', '기록지 기간', '방문한 날', '드린 날', '방법', '드린 사람', '받은 분', '서명'], rows: l.map((x, i) => { const c = (data.clients || []).find((y) => y.id === x.clientId) || {}; return [i + 1, c.name || '', `${dot(x.week)} ~ ${dot(x.end)}`, x.dates.map((d) => `${Number(d.slice(8))}일`).join(', '), dot(x.gave), x.given.how || '', nameOf(data, x.given.by), x.given.to || '', x.given.sg ? { ink: x.given.sg } : '']; }) });
  const noticeBook = (rows, ym, data) => list({ title: '급여내역 안내 대장', left: `급여 월: ${ymText(ym)}`, org: org(data), heads: ['연번', '수급자', '등급', '보낸 날', '방법', '받는 분', '보낸 내용', '보낸 직원', '확인·서명'], rows: rows.flatMap((r) => r.recs.slice().reverse().map((x) => [r.c.name, gradeOf(r.c), dot(x.date), x.kind, (x.x || {}).to || '', ((x.x || {}).what || []).join(', '), nameOf(data, x.staffId), (x.x || {}).got || (SG() ? { html: SG().mark(x, data, '받은 분') } : '')])).map((l, i) => [i + 1].concat(l)) });

  /* 출퇴근 근무표: 직원 한 명의 한 달을 한 장에. 서명은 날마다 직원이 한다 */
  function attendSheet(s, data, ym, today) {
    const A = LTC.attend, m = A.month(s, data, ym, today), row = (x) => { const wd = dow(x.d), off = ['off', 'before', 'unset'].includes(x.st), why = x.memo || (x.leave ? x.leave.kind : x.st === 'off' ? A.holiday(x.d) : '') || (x.visit && x.n ? `방문 ${x.n}회` : ''); return `<tr><td class="${wd === 0 || A.holiday(x.d) ? 'sun' : ''}">${Number(x.d.slice(8))} (${DAYS[wd]})</td><td>${x.from && !off ? `${x.from} ~ ${x.to}` : ''}</td><td>${x.in}</td><td>${x.out}</td><td>${x.mins ? A.hoursText(x.mins) : ''}</td><td>${esc(why)}</td><td></td></tr>`; };
    return sheet({ title: '출퇴근 근무표', left: ymText(ym), org: org(data), cls: 'att', body: `${staffLine(s)}<table class="pp-t"><thead><tr>${['날짜', '정한 시간', '출근', '퇴근', '근무시간', '비고', '서명'].map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${m.days.map(row).join('')}<tr class="sum"><td><b>합계</b></td><td>근무 ${m.work}일</td><td colspan="2">휴가 ${m.leave}일</td><td><b>${A.hoursText(m.mins)}</b></td><td colspan="2">${m.base === null ? '' : `월 기준 근무시간 ${m.base}시간`}</td></tr></tbody></table><p class="pp-note">${m.src === 'claim' ? '근무시간 합계는 공단 청구자료의 서비스 시간입니다.' : m.visit ? '출근과 퇴근은 방문을 시작하고 마친 시각이고, 근무시간은 방문한 시간의 합계입니다.' : '근무시간은 휴게시간을 뺀 시간입니다.'}</p>` });
  }
  /* 근무일정표: 한 줄에 한 명, 1~31일 */
  function rosterGrid(data, ym, today, people) {
    const A = LTC.attend, D = A.daysIn(ym), rows = people.map((s) => { const m = A.month(s, data, ym, today); return [s.name, jobOf(s), A.rosterDays(m)].concat(m.days.map((x) => { const k = A.mark(x); return k === '근' && A.holiday(x.d) ? { t: k, b: true } : k; })); }).filter((r) => r.slice(3).some(Boolean));
    return !rows.length ? '' : list({ title: `${ymText(ym)} 근무일정표`, left: '근: 근무, 휴: 휴가, 반: 반차, 굵은 글씨: 유급휴일 근무, 빈칸: 쉬는 날', org: org(data), land: true, roster: true, heads: ['직원', '직종', '근무일'].concat(D.map((d) => `${Number(d.slice(8))} ${DAYS[dow(d)]}`)), rows });
  }
  /* 유급휴일 근무 관리대장: 세부사항 별지 제27호서식. 한 장에 15줄 */
  function holidayBook(data, year, rows) {
    const A = LTC.attend, l = rows.filter((r) => r.carry > 0 && r.st !== 'calc'), pages = []; for (let i = 0; i < Math.max(1, l.length); i += 15) pages.push(l.slice(i, i + 15)); const h = (n) => A.hoursText(n), paid = l.some((r) => r.paid);
    return pages.map((p, n) => sheet({ law: true, cls: 'l27', body: `<p class="lw">[별지 제27호서식]</p><h1>유급휴일 근무 관리대장</h1><p class="l27-y">( ${esc(year)} ) 년</p>
      <table class="l27-o"><tbody><tr><th scope="row">장기요양기관명</th><td>${esc(org(data))}</td><th scope="row">장기요양기관기호</th><td>${esc((data.org || {}).careNo || '')}</td></tr></tbody></table>
      <table class="l27-t"><colgroup>${[6, 12, 12, 12, 10, 10, 10, 10, 9, 9].map((w) => `<col style="width:${w}%">`).join('')}</colgroup><thead><tr><th scope="col" rowspan="2">연번</th><th scope="col" colspan="2">해당 일자</th><th scope="col" rowspan="2">종사자<br>(직종)</th><th scope="col" rowspan="2">성명</th><th scope="col" colspan="3">해당 월(유급휴일)</th><th scope="col" colspan="2">서명</th></tr><tr><th scope="col">근무일자<br>(유급휴일)</th><th scope="col">사용 예정 일자</th><th scope="col">월 기준<br>근무시간</th><th scope="col">실<br>근무시간</th><th scope="col">이월<br>가능시간</th><th scope="col">종사자</th><th scope="col">시설장</th></tr></thead>
      <tbody>${Array.from({ length: 15 }, (_, i) => { const r = p[i]; return `<tr><td>${n * 15 + i + 1}</td>${r ? [dot(r.date), r.use ? dot(r.use.date) : '', jobOf(r.s), r.s.name, h(r.base), h(r.real), h(r.carry), '', ''].map((t) => `<td>${esc(t)}</td>`).join('') : '<td></td>'.repeat(9)}</tr>`; }).join('')}</tbody></table>
      <table class="l27-n"><tbody><tr><th scope="col">작 성 요 령</th></tr><tr><td>1. 본 서식은 참고용 서식이나 서식에서 제시하고 있는 내용을 포함하여야 합니다.<br>2. 고시 제20조제1항제4호에 따른 유급휴일에 근무한 종사자 중 해당 월에 월 기준 근무시간을 초과한 근무자에 한하여 작성합니다.<br>3. 이월가능 시간은 최대 8시간 범위 내에서 작성합니다.<br>4. 「근로기준법」제55조제2항에 따라 근로자대표와 서면 합의한 증빙자료는 본 관리대장과 함께 별도 보관하여야 합니다.</td></tr></tbody></table>${paid ? '<p class="lw">실 근무시간에는 근무시간으로 인정하는 연차 휴가 시간이 들어 있습니다.</p>' : ''}` })).join('');
  }
  function logBook(s, data, ym) {
    const l = (data.snotes || []).filter((r) => r.type === 'log' && r.clientId === s.id && r.date.slice(0, 7) === ym).sort((a, b) => a.date.localeCompare(b.date)), br = (t) => esc(t || '').replace(/\n/g, '<br>'); if (!l.length) return '';
    return sheet({ title: '근무일지', left: ymText(ym), org: org(data), cls: 'logb', body: `${staffLine(s)}<table class="pp-t"><thead><tr><th scope="col">작성일</th><th scope="col">오늘 한 일</th><th scope="col">내일 할 일</th><th scope="col">특이사항</th></tr></thead><tbody>${l.map((r) => `<tr><td>${dot(r.date.slice(5))} (${DAYS[dow(r.date)]})</td><td class="l">${br((r.x || {}).did)}</td><td class="l">${br((r.x || {}).next)}</td><td class="l">${br(r.text)}</td></tr>`).join('')}</tbody></table>` });
  }

  LTC.papers = { giveBook, rosterGrid, holidayBook, attendSheet, logBook, noticeBook, leaveBook, leaveUse, back, dueBook, paidBook, receipt, retireBook, monthCal, dayGrid, ymText, gradeOf, rateOf, jobOf, sheet, list, record, cal, sign, note, sessions, eduSheet, meeting, weeklySheet, bill, careBlank, bathBlank, careSheets, bathSheets, planSheet, planKinds, merged, clientLine, staffLine, dot, formRows, timeOf };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
