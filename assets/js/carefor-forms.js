/* 케어포 자료 옮겨 오기 3: 내용이 든 실제 기록 서식(욕구사정 평가지, 낙상위험도, 욕창위험도, 인지선별검사, 급여제공계획, 급여제공 결과평가).
   시트마다 한 사람의 기록이 한 건씩 들어 있고, 한 파일에 여러 사람이 섞여 있어도 시트마다 따로 사람을 맞춘다. 화면과 무관한 순수 함수만 둔다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  const flat = (s) => String(s == null ? '' : s).replace(/\s/g, '');
  const txt = (s) => String(s == null ? '' : s).replace(/[\u200e\u200f]/g, '').replace(/[ \t]+/g, ' ').trim();
  const p2 = (n) => String(n).padStart(2, '0');
  const dateOf = (v) => { const m = /(\d{4})\s*[.년-]\s*(\d{1,2})\s*[.월-]\s*(\d{1,2})/.exec(String(v == null ? '' : v)); return m && m[2] >= 1 && m[2] <= 12 && m[3] >= 1 && m[3] <= 31 ? `${m[1]}-${p2(m[2])}-${p2(m[3])}` : ''; };
  const title = (rows) => rows.slice(0, 2).map((r) => flat((r || []).join(''))).join('|');
  const KINDS = [['need', /욕구사정평가지/], ['fall', /^낙상위험도/], ['sore', /^욕창위험도/], ['cog', /인지선별검사/], ['plan', /급여제공계획수립|급여제공계획재작성/], ['review', /^급여제공결과평가/], ['talk', /^요양보호사상담일지/], ['consult', /수급자\(보호자\)와상담|^(방문요양|방문목욕)?상담일지/]];
  const LABEL = { need: '욕구사정 평가지', fall: '낙상위험도', sore: '욕창위험도', cog: '인지선별검사', plan: '급여제공계획', review: '급여제공 결과평가', consult: '수급자 상담일지', duty: '업무수행일지', talk: '요양보호사 상담일지' };
  const kindOf = (rows) => { const t = title(rows || []); return (KINDS.find(([, re]) => re.test(t)) || [null])[0]; };
  // 글자가 word로 시작하는 칸의 자리 [줄, 칸]
  const at = (rows, word, from) => { for (let i = from || 0; i < rows.length; i += 1) { const j = (rows[i] || []).findIndex((c) => flat(c).startsWith(word)); if (j >= 0) return [i, j]; } return null; };
  const right = (rows, pos) => { if (!pos) return ''; const r = rows[pos[0]] || []; for (let j = pos[1] + 1; j < r.length; j += 1) if (txt(r[j])) return txt(r[j]); return ''; };
  const val = (rows, word, from) => right(rows, at(rows, word, from));
  const num = (v) => { const m = /-?\d+/.exec(String(v == null ? '' : v)); return m ? Number(m[0]) : undefined; };
  /* '● 양호 ○ 불량 □ 기타 ( )' → 고른 것만 '양호'. 표시가 없으면 글 그대로 */
  function picked(v) {
    const s = txt(v); if (!/[●○■□]/.test(s)) return s;
    const out = []; s.replace(/([●■])([^●○■□]*)/g, (_, m, body) => { const b = body.replace(/\(\s*\)/g, '').replace(/[(\s]+$/, '').replace(/^\s*\)\s*/, '').trim(); if (b) out.push(b.split('(').length > b.split(')').length ? b + ')' : b); return ''; });
    return out.join(', ');
  }
  const AREA = [[/일반상태|영양|구강/, '영양 상태'], [/질병/, '질병'], [/신체상태/, '신체 상태'], [/인지상태/, '인지 상태'], [/의사소통/, '의사소통'], [/가족/, '가족 및 환경'], [/자원/, '자원 이용'], [/주관적욕구/, '주관적 욕구'], [/총평/, '총평']];

  /* 케어포 욕구사정 → 공단 욕구조사기록지. 의견 칸에는 원본의 '판단근거' 글만 넣고, 체크한 보기는 뜻이 같은 칸에 체크한다.
     맞는 칸이 없거나 뜻이 넓어지는 보기(뇌경색 → 뇌졸중)는 원본 말 그대로 '그 밖에 적을 것'에 남긴다. 값 [서식 줄, 보기, 메모로 남길 말, 원본 말도 남기기] */
  const ETC = '기타', SICK = /^기타 질환$/, sick = (w) => [SICK, ETC, w], same = (re, l) => l.reduce((o, w) => { o[flat(w)] = [re, w]; return o; }, {});
  const PUT = [
    [/^영양상태/, { 양호: [/영양상태/, '양호'] }],
    [/^식사형태/, Object.assign(same(/식사형태/, ['일반식', '다진식', '유동식']), { 죽식: [/식사형태/, '죽'], 미음: [/식사형태/, ETC, '미음'], 연하식: [/식사형태/, ETC, '연하식'], 갈은식: [/식사형태/, ETC, '갈은식'], 기타: [/식사형태/, ETC], 치료식이: 'sub', 고단백식: [/^치료식$/, ETC, '고단백식'], 체중조절식: [/^치료식$/, ETC, '체중조절식'] }, same(/^치료식$/, ['당뇨식', '저염식']))],
    [/^(치아상태|구강상태)/, { 양호: [/구강상태/, '양호'], 틀니: [/구강상태/, '틀니착용'], 잔존치아없음: [/구강상태/, '잔존치아 없음'], 치아약함: [/구강상태/, ETC, '치아 약함'], 청결불량: [/구강건강/, '구취/위생불량'], 기타: [/구강상태/, ETC] }],
    [/^잇몸상태/, { 치은염증: [/구강건강/, ETC, '치은염증'], 치석: [/구강건강/, ETC, '치석'], 기타: [/구강건강/, ETC] }],
    [/^소변상태/, Object.assign(same(/배뇨기능/, ['양호', '요실금', '배뇨곤란', '기타']), { 유치도뇨관: [/배뇨방법/, '배뇨관', '', 1], 방광루: [/배뇨방법/, '배뇨관', '', 1], 요루: [/배뇨간호/, '요루'] })],
    [/^대변상태/, Object.assign(same(/배변기능/, ['양호', '변비', '기타']), { 지속적인설사: [/배변기능/, '잦은 설사'], 장루: [/배변방법/, '장루'] })],
    [/^기저귀착용/, { 착용: [/배뇨방법/, '기저귀'] }],
    [/^(만성질환|순환기계|신경계|근골격계|정신|호흡기계|만성신장|기타질환)/, { 당뇨: [/내분비/, '당뇨'], 고혈압: [/순환기계/, '고혈압'], 협심증: [/순환기계/, '협심증'], 심근경색증: [/순환기계/, '심근경색증'], 뇌경색: [/뇌신경계/, '뇌졸중', '', 1], 뇌출혈: [/뇌신경계/, '뇌졸중', '', 1], 중풍: [/뇌신경계/, '뇌졸중', '', 1], 치매: [/뇌신경계/, '치매'], 중등도치매: [/뇌신경계/, '치매', '', 1], 중증치매: [/뇌신경계/, '치매', '', 1], 파킨슨병: [/뇌신경계/, '파킨슨병'], 우울증: [/뇌신경계/, '우울증'],
      관절염: [/^근골격계$/, '관절염'], 골절등후유증: [/^근골격계$/, '골절', '', 1], 만성신부전증: [/비뇨생식기계/, '만성신부전'], 결핵: [/^감염$/, '결핵'], 암: [SICK, '암(진단명)'], 알레르기: [SICK, '알레르기'], 기관지절개관: [/호흡기간호/, '기관절개관'], 흡인: [/호흡기간호/, '흡인'], 산소요법: [/호흡기간호/, '산소요법'],
      만성호흡기질환: sick('만성 호흡기질환'), 간질: sick('간질'), 경도인지장애: sick('경도인지장애'), '요통,좌골통': sick('요통, 좌골통'), 수면장애: sick('수면장애'), 정신질환: sick('정신질환'), 호흡곤란: sick('호흡곤란'), 기타: [SICK, ETC] }],
    [/^암발생부위/, ['폐', '위', '대장', '간', '전립선', '유방', '담낭 및 기타담도'].reduce((o, w) => { o[flat(w)] = [SICK, '암(진단명)', w]; return o; }, { 기타: [SICK, '암(진단명)'] })],
    [/^청력상태/, { 정상: [/청력상태/, '정상'], '가까운곳에서대화는가능하나먼곳의말소리는듣지못한다.': [/청력상태/, '먼 곳의 소리는 들리지 않음'], '큰소리만들을수있다.': [/청력상태/, '큰 소리만 들림'], '소리에거의반응이없다.': [/청력상태/, '들리지 않음'], 들리는지판단불능: [/청력상태/, '판단불능'] }],
    [/^동거인/, Object.assign(same(/동거인/, ['독거', '배우자', '부모', '자녀', '손자녀', '친척', '기타']), { '자부,사위': [/동거인/, '며느리·사위'], '친구,이웃': [/동거인/, ETC, '친구, 이웃'] })],
    [/^자녀수/, { 무: [/^1\) 자녀$/, '없음'], 유: [/^1\) 자녀$/, '있음'] }], [/^유무$/, { 무: [/^2\) 주 수발자$/, '없음'], 유: [/^2\) 주 수발자$/, '있음'] }],
    [/^관계$/, Object.assign(same(/주 수발자의 관계/, ['배우자', '자녀', '친척', '기타']), { 형제자매: [/주 수발자의 관계/, '형제·자매'], 자부: [/주 수발자의 관계/, '며느리·사위'], 사위: [/주 수발자의 관계/, '며느리·사위'] })],
    [/^수발부담/, same(/부양부담/, ['전혀 부담되지 않음', '아주 가끔 부담됨', '가끔 부담됨', '자주 부담됨', '항상 부담됨'])],
    [/^지역사회자원/, { 노인맞춤돌봄서비스: [/^현재 이용/, '노인맞춤돌봄서비스', '', 1], 급식및도시락배달: [/^현재 이용/, '식사지원'], 치매안심센터: [/^현재 이용/, '보건의료서비스'], 보건소사업: [/^현재 이용/, '보건의료서비스'], 이동서비스: [/^현재 이용/, '이동지원서비스'], 종교단체: [/^현재 이용/, '종교단체 지원'], '이ㆍ미용': [/^현재 이용/, '이미용서비스'], 주거개선사업: [/^현재 이용/, '주거지원서비스'], 재가복지: [/^현재 이용/, ETC, '재가복지'], 가사간병: [/^현재 이용/, ETC, '가사간병'] }],
    [/^문제행동/, { 망상: [/행동증상/, '망상'], 환각: [/행동증상/, '환각'], 배회: [/행동증상/, '배회'], 반복적인행동: [/행동증상/, '반복적인 말이나 행동'], 부적절한행동: [/행동증상/, '부적절한 행동'], 폭력적행동: [/행동증상/, '공격성'], 우울: [/심리증상/, '우울감'], 불안: [/심리증상/, '불안·초조'] }],
  ];
  const ADL = { '완전자립': 0, '부분도움': 2, '완전도움': 3 }, ADL_AS = { '목욕하기': '몸씻기', '화장실사용하기': '화장실이동변기사용하기', '일어나앉기': '누운상태에서몸일으켜앉기' };
  const TO_SEC = { '영양 상태': '질병', '의사소통': '인지 상태', '자원 이용': '가족 및 환경' };
  /* 체크한 보기 [{label, memo}]. 괄호 안에 다시 보기가 있는 것(치매 (경도인지장애…))은 저마다 하나로 센다 */
  function picksOf(raw) {
    const out = []; String(raw).replace(/([●■○□])([^●○■□]*)/g, (_, m, body) => { if (!/[●■]/.test(m)) return ''; let b = body.replace(/_{2,}/g, ' ').replace(/\s+/g, ' ').trim(); const i = b.indexOf('('), sub = i < 0 && / - /.test(` ${b}`); let memo = '';
      if (i >= 0) { memo = b.slice(i + 1).replace(/\)\s*$/, '').trim(); b = b.slice(0, i); } else b = b.replace(/\)\s*$/, ''); if (sub) { const p = b.split(' - '); b = p[0]; memo = p.slice(1).join(' - ').trim(); } if (b.trim()) out.push({ label: b.trim(), memo, sub }); return ''; });
    return out;
  }
  /* items [{label, raw, choice}] 원본 차례 · why {구역: [판단근거 글]} · left 칸 없이 글로만 있던 줄 → {form, rest} */
  function needForm(items, why) {
    const K = LTC.formKit, SP = K && K.SPECS.need; if (!SP) return null;
    const form = {}, rest = [], etc = {}, rows = K.rowsOf(SP), f2 = (s) => flat(s).replace(/[·.,()\/]/g, ''), rowOf = (re) => rows.find((r) => (r.type === 'c' || r.type === 'r') && re.test(r.label));
    const note = (re, opt, w) => { const r = rowOf(re), i = r ? r.opts.findIndex((o) => o.text && flat(o.label).startsWith(flat(opt))) : -1; if (i < 0 || !w) return; const k = `${r.key}:${i}`; etc[k] = (etc[k] || []).includes(w) ? etc[k] : (etc[k] || []).concat(w); };
    items.forEach((it) => {
      if (it.line !== undefined) { if (it.line) rest.push(it.line); return; }
      const picks = it.choice ? [{ label: it.choice, memo: '' }] : picksOf(it.raw), lab = flat(it.label).replace(/\(.*$/, ''), left = []; if (!picks.length) return;
      if (picks.length === 1 && ADL[f2(picks[0].label)] !== undefined) { const want = ADL_AS[f2(it.label)] || f2(it.label), row = rows.find((x) => x.type === 's' && f2(x.label.replace(/^\d+\)/, '')).startsWith(want)); if (row) form[row.key] = ADL[f2(picks[0].label)]; else rest.push(`${it.label}: ${picks[0].label}`); return; }
      if (/희망하는복지용구/.test(lab)) { form[K.keyOf(SP, /복지용구 희망품목/)] = picks.map((p) => p.label + (p.memo ? `(${p.memo})` : '')).join(', '); return; }
      const map = (PUT.find(([re]) => re.test(lab)) || [])[1] || {}; let up = '';
      picks.forEach((p, i) => { const say = p.label + (p.memo && !/^(경관식|보청기 사용 포함)$/.test(p.memo) ? ` (${p.memo})` : ''), to = map[flat(p.label)];
        if (/^기타질환/.test(lab) && p.sub) { note(SICK, '알레르기', `${p.label} ${p.memo}`.trim()); return; } if (/^(복막|혈액)투석$/.test(p.label) && /^만성신장/.test(lab)) { K.tick(SP, form, /배뇨간호/, '투석'); const r = rowOf(/배뇨간호/), k = `${r.key}>${r.opts.findIndex((o) => o.label === '투석')}`; form[k] = Array.from(new Set((form[k] || []).concat(p.label === '혈액투석' ? 0 : 1))).sort(); return; }
        if (to === 'sub') { if (i === picks.length - 1) left.push(say); return; } up = p.label;
        /* '기타 (고지혈증)'처럼 메모가 서식의 병 이름과 똑같으면 그 칸에 체크한다 */
        if (p.label === ETC && to && to[0] === SICK && p.memo) { const r = rows.find((q) => q.type === 'c' && q.secNo === 1 && /보유질환/.test(q.sub || '') && !SICK.test(q.label) && q.opts.some((o) => !o.text && flat(o.label) === flat(p.memo))); if (r && K.tick(SP, form, new RegExp(`^${r.label}$`), p.memo)) return; }
        if (!to || !K.tick(SP, form, to[0], to[1])) { left.push(say); return; }
        if (to[2]) note(to[0], to[1], to[2]); if (p.memo) { const r = rowOf(to[0]), o = r && r.opts.find((q) => flat(q.label).startsWith(flat(to[1]))); if (o && o.text) note(to[0], to[1], p.memo); else if (say !== p.label) { left.push(say); return; } } if (to[3]) left.push(say); });
      if (left.length) rest.push(`${it.label}: ${left.join(', ')}`);
    });
    Object.keys(etc).forEach((k) => { form[k] = etc[k].join(', '); });
    Object.keys(why).forEach((a) => { const row = rows.find((x) => x.type === 'T' && x.area === (TO_SEC[a] || a)); if (row) form[row.key] = (form[row.key] ? [form[row.key]] : []).concat(why[a]).join('\n\n'); });
    return { form, rest: rest.length ? `케어포에 체크되어 있으나 이 서식에 같은 칸이 없는 것\n${rest.join('\n')}` : '' };
  }
  function readNeed(rows) {
    const areas = {}, items = [], why = {}; let cur = '', group = '';
    const add = (line) => { if (cur && line) areas[cur] = areas[cur] ? areas[cur] + '\n' + line : line; };
    for (let i = 7; i < rows.length; i += 1) {
      const r = (rows[i] || []).map(txt), c0 = r[0] || '', sec = /^\d{1,2}\.\s*(\D.*)$/.exec(c0); // '2024.08.28 기준'은 구역 제목이 아니다
      if (sec && r.slice(1).every((c) => !c)) { cur = (AREA.find(([re]) => re.test(flat(sec[1]))) || [null, ''])[1]; group = ''; continue; }
      if (!cur || c0 === '구분') continue;
      if (c0 === '인지영역') { const v = (rows[i + 1] || []).map(txt), parts = r.map((h, j) => (j > 0 && h && v[j] ? `${h} ${v[j]}` : '')).filter(Boolean); add(parts.join(', ')); items.push({ line: parts.length ? `인지검사: ${parts.join(', ')}` : '' }); i += 1; continue; }
      const last = r.reduce((a, c, j) => (c ? j : a), -1); if (last < 0) continue;
      if (/^\d+$/.test(c0) && r[1]) { if (/[■●]/.test(r[last])) { add(r[1].replace(/\s*\(.*$/, '')); items.push({ label: '문제행동', raw: '', choice: r[1].replace(/\s*\(.*$/, '') }); } continue; } // 문제행동 체크
      if (last === 0) { add(c0); if (!/^판단근거|^총평$|개별 ?욕구$|^과거 병력$|^현 진단명$|^진료 병원$|^종교활동$/.test(c0)) items.push({ line: c0 }); continue; }  // 이름만 있고 비어 있는 칸은 옮기지 않는다
      const li = r.findIndex((c, j) => j > 0 && j < last && c), label = c0 && li > 0 ? (group = c0, r[li]) : c0 || (li > 0 ? r[li] : '');
      if (c0 && li < 0) group = '';
      if (!label) continue;
      const because = /^판단근거/.test(label), v = because ? r[last] : picked(r[last]); if (!v) continue;
      if (!because && /[●■]/.test(r[last])) items.push({ label, raw: r[last] }); else if (because || cur === '총평' || cur === '주관적 욕구') (why[cur] = why[cur] || []).push(v); else if (!/^(병원명|전화번호)/.test(v)) items.push({ line: `${label}: ${v}` });
      add(because ? `판단근거: ${v}` : cur === '총평' || cur === '주관적 욕구' ? v : `${label}: ${v}`);
    }
    const made = needForm(items, why), form = made && made.form, body = /([\d.]+)\s*cm\s*\/\s*([\d.]+)?\s*(?:kg)?/i.exec(val(rows.slice(0, 12), '키/체중'));
    if (form && body) { const k = LTC.formKit.keyOf(LTC.formKit.SPECS.need, /^키\/체중$/), h = Number(body[1]), w = Number(body[2]); if (h) form[`${k}:0`] = String(h); if (w) form[`${k}:1`] = String(w); if (h && w) form[`${k}:2`] = String(Math.round(w / (h / 100) ** 2 * 10) / 10); }
    return form ? Object.assign({ areas, form }, made.rest ? { text: made.rest } : {}) : { areas };
  }
  function scoreTable(rows) { // 낙상·욕창: '구 분' 줄의 '점수' 칸 아래 숫자
    const h = at(rows, '구분'); if (!h) return {};
    const sc = (rows[h[0]] || []).findIndex((c) => flat(c) === '점수'), end = at(rows, '합계점수', h[0]); let label = ''; const items = [], pairs = [];
    for (let i = h[0] + 1; i < (end ? end[0] : rows.length); i += 1) { const r = rows[i] || []; if (txt(r[0])) label = txt(r[0]); const n = sc >= 0 && txt(r[sc]) !== '' ? num(r[sc]) : undefined; if (label && n !== undefined) { items.push(`${label} ${n}점`); pairs.push([label, n]); } }
    return { score: end ? num(right(rows, end)) : undefined, items, pairs };
  }
  /* 항목 이름이 같은 점수 칸에 점수를 넣는다 (낙상·욕창·인지 공통) */
  function scoreForm(kinds, pairs, rows) {
    const K = LTC.formKit; if (!K) return undefined; let best = null;
    kinds.forEach((k) => { const SP = K.SPECS[k]; if (!SP) return; const form = {}; let hit = 0;
      K.rowsOf(SP).forEach((r) => { if (r.type !== 'p' && r.type !== 'n') return; const p = pairs.find(([l]) => flat(l) === flat(r.label)); if (p && (r.type === 'n' || r.pts.some((o) => o[1] === p[1]))) { form[r.key] = p[1]; hit += 1; } });
      const why = rows.map((r) => (r || []).map(txt).find((c) => /[■●]/.test(c) && /신규|재사정|상태변화/.test(c))).find(Boolean); if (why && hit) K.tick(SP, form, /조사사유/, picked(why).replace(/^\d+\.\s*/, ''));
      if (hit && (!best || hit > best.hit)) best = { hit, form }; });
    return best ? best.form : undefined;
  }
  function readScore(rows) { const t = scoreTable(rows), memo = val(rows, '비고'); return { score: t.score, text: [(t.items || []).join(', '), memo].filter(Boolean).join('\n'), form: scoreForm(['fall', 'sore'], t.pairs || [], rows) }; }
  function readCog(rows) {
    const sum = at(rows, '결과요약표') || [0, 0], h = at(rows, '인지영역', sum[0]), out = {};
    if (h) { const head = (rows[h[0]] || []).map(txt), v = (rows[h[0] + 1] || []).map(txt), parts = head.map((x, j) => (j > 0 && x && v[j] ? `${x} ${v[j]}` : '')).filter(Boolean); const tj = head.findIndex((x) => flat(x) === '총점'); out.score = tj >= 0 ? num(v[tj]) : undefined; out.text = parts.join(', '); }
    const j = at(rows, '판정', sum[0]), on = j ? picked((rows[j[0]] || []).map(txt).filter((c) => /[■●]/.test(c)).join(' ')) : '';
    out.result = /치매/.test(on) ? '치매진단' : /저하|의심/.test(on) ? '저하의심' : on ? '정상' : undefined;
    const memo = val(rows, '비고'); if (memo) out.text = [out.text, memo].filter(Boolean).join('\n');
    { const st = at(rows, '점수표'), pairs = []; if (st) for (let i = st[0] + 1; i < (sum[0] || rows.length); i += 1) { const r = (rows[i] || []).map(txt).filter((c) => c !== ''); r.forEach((c, j2) => { if (/^\d+$/.test(r[j2 + 1] || '') && !/^\d+$/.test(c)) pairs.push([c, Number(r[j2 + 1])]); }); }
      out.form = scoreForm(['cog'], pairs, []);
      if (out.form) { const SP = LTC.formKit.SPECS.cog, cell = (re) => { for (const r of rows) { const l = (r || []).map(txt), j2 = l.findIndex((c) => re.test(flat(c)) && c.length < 40); if (j2 >= 0) return l.slice(j2 + 1).find(Boolean) || ''; } return ''; }, put = (re, v) => { if (v) out.form[LTC.formKit.keyOf(SP, re)] = v; }, edu = cell(/^학력/), yr = /(\d{1,2})\s*년/.exec(edu);
        put(/^검사 장소$/, cell(/^검사장소/)); if (yr) put(/^교육받은 햇수$/, `${yr[1]}년`); const lv = /무학|문맹/.test(edu) ? (/문해|글을/.test(edu) && !/비문해|문맹/.test(edu) ? 1 : 0) : /초등|초졸|국졸|국민/.test(edu) ? 2 : /중등|중졸|중학/.test(edu) ? 3 : /고등|고졸/.test(edu) ? 4 : /대학|대졸|전문대/.test(edu) ? 5 : -1; if (lv >= 0) out.form[LTC.formKit.keyOf(SP, /^학력$/)] = lv; out.form[LTC.formKit.keyOf(SP, /^검사 도구$/)] = 0; } }
    return out;
  }
  /* 계획서 머리글: 개인별장기요양이용계획서 번호(L 뒤 13자리는 인정번호와 발행번호, 끝 세 자리는 시퀀스 번호), 인정유효기간, 등급 */
  const planNo = (rows) => { const p = at(rows, '개인별장기요양이용'); return p ? right(rows, p) : ''; };
  function planHead(rows) {
    const p = at(rows, '장기요양인정유효기간'), m = p ? right(rows, p).match(/\d{4}\s*[.-]\s*\d{1,2}\s*[.-]\s*\d{1,2}/g) || [] : [], g = /^([1-5])등급/.exec(flat(val(rows.slice(0, 14), '장기요양등급'))), n = /L\d{10}-?(\d{3})/.exec(flat(planNo(rows)));
    const from = dateOf(m[0]), to = dateOf(m[1]), gr = g ? g[1] : /인지/.test(val(rows.slice(0, 14), '장기요양등급')) ? '6' : ''; return from && gr ? { from, to, grade: gr, seq: n ? n[1] : '' } : null;
  }
  function readPlan(rows) {
    const h4 = at(rows, '④'), hr = h4 ? (rows[h4[0]] || []).map(flat) : [], vr = h4 ? (rows[h4[0] + 1] || []).map(txt) : [], col = (w) => hr.findIndex((c) => c.startsWith(w));
    const kind = vr[col('장기요양급여종류')] || '', span = vr[col('장기요양급여제공계획서적용기간')] || '';
    const th = at(rows, '급여종류', h4 ? h4[0] + 2 : 0), end = at(rows, '종합의견') || [rows.length], lines = [];
    const goal = at(rows, '목표'); if (goal) { const r = (rows[goal[0]] || []).map(txt).filter(Boolean); if (r.length > 1) lines.push(`목표: ${r[r.length - 1]}`); }
    if (th) { const head = (rows[th[0]] || []).map(flat), c = (w) => head.findIndex((x) => x.startsWith(w)), ca = c('장기요양필요영역'), cg = c('장기요양세부목표'), cn = c('장기요양필요내용'), cd = c('세부제공내용'), cf = c('횟수'), cm = c('시간');
      let area = '', aim = '';
      for (let i = th[0] + 1; i < end[0]; i += 1) { const r = (rows[i] || []).map(txt); if (r[ca] && r[ca] !== area) { area = r[ca]; lines.push(`[${area}]`); } if (r[cg] && r[cg] !== aim) { aim = r[cg]; lines.push(`· 세부목표: ${aim}`); }
        if (r[cn] || r[cd]) lines.push(`  - ${[r[cn], r[cd]].filter(Boolean).join(': ')}${r[cf] || r[cm] ? ` (${[r[cf], r[cm] ? r[cm] + '분' : ''].filter(Boolean).join(', ')})` : ''}`); } }
    const K = LTC.formKit, SP = K && K.SPECS.plan, form = {};
    if (SP && th) { const head = (rows[th[0]] || []).map(flat), c = (w) => head.findIndex((x) => x.startsWith(w)), cols = ['급여종류', '장기요양필요영역', '장기요양세부목표', '장기요양필요내용', '세부제공내용', '횟수', '시간', '작성자'].map(c), list = [];
      let keep = []; for (let i = th[0] + 1; i < end[0]; i += 1) { const r = (rows[i] || []).map(txt), row = cols.map((j) => (j >= 0 ? r[j] || '' : '')); if (!row.some(Boolean)) continue; keep = row.map((x, j) => (j < 3 ? x || keep[j] || '' : x)); list.push(row.map((x, j) => (j < 3 && x === (list.length ? list[list.length - 1].k[j] : null) ? '' : x))); list[list.length - 1].k = keep; }
      if (list.length) form[K.keyOf(SP, /^급여제공계획 내용$/)] = list.map((x) => x.slice());
      if (goal) { const g = (rows[goal[0]] || []).map(txt).filter(Boolean); if (g.length > 2) form[K.keyOf(SP, /방문목욕/.test(g[1]) ? /^목표 \(방문목욕\)/ : /^목표 \(방문요양\)/)] = g[g.length - 1]; }
      if (h4) form[K.keyOf(SP, /^급여제공계획 작성$/)] = [['장기요양급여종류', '장기요양급여계약일', '장기요양급여계약기간', '장기요양급여제공계획서적용기간', '작성일', '통보일'].map((w) => vr[col(w)] || '')];
      const ag = at(rows, '②'); if (ag) { const set = (re2, w) => { const v2 = val(rows, w, ag[0]); if (v2) form[K.keyOf(SP, re2)] = v2; }; set(/^성명$/, '성명'); { const p = val(rows, '전화번호', ag[0]); if (/\d{3,}/.test(p)) form[K.keyOf(SP, /^전화번호/)] = p; } set(/^수급자와의 관계$/, '수급자와의관계'); set(/^동의일$/, '동의일'); }
      { const p = planNo(rows); if (p) form[K.keyOf(SP, /이용계획서 번호$/)] = p; }
      const boss = val(rows, '총괄확인자'); if (boss) form[K.keyOf(SP, /^총괄 확인자$/)] = boss; }
    return { kind, to: span, text: lines.join('\n'), action: right(rows, end.length > 1 ? end : null), date: h4 ? dateOf(vr[col('작성일')]) : '', form: Object.keys(form).length ? form : undefined };
  }
  /* 결과평가: 총평은 서식의 '사. 기타 및 종합의견' 칸에도 넣는다 */
  function readReview(rows) { const K = LTC.formKit, SP = K && K.SPECS.review, all = val(rows, '총평'), form = {}; if (SP && all) form[K.keyOf(SP, /기타 및 종합의견/)] = all;
    return { kind: val(rows, '급여구분'), text: all, form: Object.keys(form).length ? form : undefined }; }
  function readTalk(rows, kind) {
    const when = val(rows, '상담일시'), time = (/\d{1,2}:\d{2}\s*~\s*\d{1,2}:\d{2}/.exec(when) || [''])[0].replace(/\s/g, ''), how = val(rows, '상담방법'), sort = val(rows, '상담구분'), body = val(rows, '상담내용'), who = val(rows, '상담대상자명');
    if (kind === 'talk') { const need = val(rows, '조치대상'), act = val(rows, '조치내용'); return { date: dateOf(when), method: /전화/.test(how) ? '전화' : '대면', text: body, action: [need, act].filter(Boolean).join(' · ') }; }
    return { date: dateOf(when), kind: /직원/.test(sort) ? '직원변경 상담' : /목욕/.test(val(rows, '상담종류')) ? '상담(목욕)' : '방문상담(요양)', method: /전화/.test(how) ? '전화' : '방문', to: who,
      text: [[sort && `상담구분: ${sort}`, time].filter(Boolean).join(' · '), body].filter(Boolean).join('\n'), action: val(rows, '조치내용'), form: (() => { const K = LTC.formKit, SP = K && K.SPECS.consult; if (!SP) return undefined; const o = {}, rel = LTC.notes.nameRel(who)[1]; if (rel) o[K.keyOf(SP, /^관계$/)] = rel; if (time) o[K.keyOf(SP, /^상담시간$/)] = time; return Object.keys(o).length ? o : undefined; })() };
  }
  /* 시트 한 장 → {kind, name, no, writer, rec} 날짜가 없으면 null */
  function readSheet(rows) {
    if (LTC.careforDuty && LTC.careforDuty.kindOf(rows)) return LTC.careforDuty.read(rows); // 업무수행일지와 직원변경 상담일지
    const kind = kindOf(rows); if (!kind) return null;
    const head = rows.slice(0, 20), name = kind === 'plan' ? val(head, '성명') : kind === 'talk' ? val(head, '상담대상자명').replace(/\s*\(.*$/, '') : val(head, '수급자'), no = (/L\d{10}/.exec(head.map((r) => (r || []).join(' ')).join(' ')) || [''])[0];
    const body = kind === 'need' ? readNeed(rows) : kind === 'cog' ? readCog(rows) : kind === 'plan' ? readPlan(rows) : kind === 'review' ? readReview(rows) : kind === 'talk' || kind === 'consult' ? readTalk(rows, kind) : readScore(rows);
    const date = body.date || dateOf(val(head, kind === 'cog' ? '검사일자' : '작성일')); if (!date || !name) return null;
    const writer = kind === 'plan' ? val(rows, '총괄확인자') : kind === 'talk' || kind === 'consult' ? val(rows, '상담직원') || val(rows, '상담자') || val(rows, '작성자') : kind === 'cog' ? val(rows, '검사자') || val(rows, '작성자') : val(rows, '작성자'); // 인지선별검사는 쓴 사람이 '검사자' 칸에 있다
    const out = { kind, name, no, writer, rec: Object.assign({ type: kind, date }, body, { date }) }; if (kind === 'plan') { const c = planHead(rows.slice(0, 20)); if (c) out.cert = Object.assign(c, { no }); } return out;
  }
  /* 수급자 맞추기: 인정번호가 같으면 그 사람, 없으면 이름이 같은 사람이 한 명일 때만 */
  function match(item, clients, staff) {
    if (item.pick) { const w = (staff || []).filter((s) => flat(s.name) === flat(item.writer)); return { clientId: item.pick, staffId: w.length === 1 ? w[0].id : '' }; } // 확인 목록에서 직접 고른 사람
    const k = flat(item.name), byNo = item.no ? (clients || []).filter((c) => c.no === item.no) : [], byName = (clients || []).filter((c) => flat(c.name) === k && !(c.no && item.no && c.no !== item.no));
    const c = byNo.length === 1 ? byNo[0] : byName.length === 1 ? byName[0] : null, w = (staff || []).filter((s) => flat(s.name) === flat(item.writer));
    return { clientId: c ? c.id : '', staffId: w.length === 1 ? w[0].id : '' };
  }
  const sizeOf = (r) => [r.text, r.to, r.action, Object.values(r.areas || {}).join('')].join('').length;
  // 케어포는 같은 계획을 '수립'과 '재작성' 두 이름으로 내보낸다. 예전에 붙인 말은 빼고 견준다
  const toOf = (r) => String(r.to || '').replace(/^결과평가 반영 재작성( · )?/, '');
  const bodyOf = (r) => JSON.stringify([r.score, r.result, r.kind, r.method, toOf(r), r.text || '', r.action || '', Object.keys(r.areas || {}).sort().map((k) => [k, r.areas[k]])]);
  /* 상담일지: b의 글이 a에 모두 들어 있나(머리의 상담구분·상담종류 줄은 빼고 본다). 들어 있으면 a가 더 많이 적힌 같은 기록이다 */
  const covers = (a, b) => { const body = flat(a.text), act = flat(a.action); return a.type === 'consult' && b.type === 'consult' && a.method === b.method && !!flat(b.text) && String(b.text).split('\n').filter((x) => x.trim() && !/^상담(구분|종류):/.test(x)).every((x) => body.includes(flat(x))) && (!flat(b.action) || act.includes(flat(b.action))); };
  /* 구역별 글과 점수 서식: 옛 기록 b의 글이 새 기록 a에 모두 들어 있으면 a가 더 많이 읽힌 같은 기록이다 */
  const wider = (a, b) => { if (a.type !== b.type || a.type === 'consult' || a.score !== b.score || (a.kind || '') !== (b.kind || '') || toOf(a) !== toOf(b)) return false; const has = (x, y) => flat(x).includes(flat(y)), A = a.areas || {}, B = b.areas || {}; return !!(flat(b.text) || Object.keys(B).length) && has(a.text, b.text) && has(a.action, b.action) && Object.keys(B).every((k) => String(B[k]).split('\n').every((l) => has(A[k], l))); };
  /* 넣기. 같은 사람·종류·날짜가 있으면: 케어포 현황에서 날짜만 옮긴 기록이거나 over면 바꾸고, 내용이 같으면 건너뛰고,
     내용이 다르면 ask일 때 pairs로 돌려주어 고르게 하고 아니면 건너뛴다 → {list, add, fill, dup, filed, miss, touched, pairs} */
  function apply(list, items, clients, staff, newId, over, ask) {
    let out = (list || []).slice(), add = 0, fill = 0, dup = 0, filed = 0, named = 0; const miss = [], touched = [], pairs = [];
    const blank = (x) => String(x.text || '').startsWith('케어포에서 옮김') && !Object.keys(x.areas || {}).length;
    // 상담과 업무수행일지는 같은 날 요양·목욕·직원변경이 따로 있을 수 있어 구분까지, 그것도 같으면 시각까지 본다. 날짜만 옮긴 기록은 먼저 만난 것으로 채운다
    // 급여제공계획과 결과평가도 요양과 목욕을 같은 날 따로 쓴다. 구분을 적지 않은 옛 기록이 있으면 그것과 견준다
    const split = (it) => it.kind === 'plan' || it.kind === 'review', byKind = (it) => it.kind === 'consult' || it.kind === 'duty' || split(it), used = new Set(), at = new Map(), keyAt = (c, k, d) => `${c}|${k}|${d}`;
    out.forEach((x) => { const k = keyAt(x.clientId, x.type, x.date); at.set(k, (at.get(k) || []).concat(x.id)); });
    const find = (it, cid) => { const ids = at.get(keyAt(cid, it.kind, it.rec.date)); if (!ids) return undefined; const same = ids.map((id) => out.find((x) => x.id === id)).filter(Boolean); if (!byKind(it)) return same[0];
      if (it.list) return same[0]; const l = same.filter((x) => !used.has(x.id) && !blank(x) && (x.kind || '') === (it.rec.kind || '')); return (split(it) && l.find((x) => toOf(x) === toOf(it.rec) && (x.text || '') === (it.rec.text || ''))) || l.find((x) => toOf(x) === toOf(it.rec)) || l[0] || same.find((x) => !used.has(x.id) && (blank(x) || (split(it) && !(x.kind && it.rec.kind)))); };
    items.slice().sort((a, b) => (a.list ? 1 : 0) - (b.list ? 1 : 0)).forEach((it) => {
      const m = match(it, clients, staff); if (!m.clientId) { if (!miss.includes(it.name)) miss.push(it.name); return; }
      let old = find(it, m.clientId), only = false; if (it.list && old) { dup += 1; return; } // 내용 없는 목록: 그날 기록이 있으면 넣지 않는다
      if (old && byKind(it)) used.add(old.id);
      if (old && !old.staffId && m.staffId) { const now = Object.assign({}, old, { staffId: m.staffId }); out = out.map((x) => (x === old ? now : x)); old = now; only = true; named += 1; } // 쓴 사람이 빠져 있던 기록: 이름을 채운다
      if (old && !blank(old) && !(over && sizeOf(it.rec) > 0)) {
        const neu = LTC.notes.clean(Object.assign({}, it.rec, { clientId: m.clientId, staffId: m.staffId || old.staffId || '', id: old.id }));
        if (neu && neu.form && !old.form && bodyOf(neu) === bodyOf(old)) { out = out.map((x) => (x === old ? Object.assign({}, neu, { file: neu.file || old.file }) : x)); fill += 1; return; } // 내용은 같고 서식 칸만 비어 있던 기록: 칸을 채운다
        if (neu && bodyOf(neu) !== bodyOf(old) && (covers(neu, old) || wider(neu, old))) { const now = Object.assign({}, old, neu, { file: neu.file || old.file }); if (!now.file) delete now.file; out = out.map((x) => (x === old ? now : x)); fill += 1; return; } // 적힌 것은 그대로 있고 더 담긴 기록: 묻지 않고 채운다
        if (ask && neu && bodyOf(neu) !== bodyOf(old) && !covers(old, neu)) { pairs.push({ old, rec: neu }); return; }
        if (!only) dup += 1; if (it.rec.file && !old.file) { out = out.map((x) => (x === old ? Object.assign({}, x, { file: it.rec.file }) : x)); filed += 1; } return; } // 내용은 두고 원본 파일만 붙인다
      const got = LTC.notes.put(out, Object.assign({}, it.rec, { clientId: m.clientId, staffId: m.staffId || (old && old.staffId) || '', id: old ? old.id : '' }), newId);
      if (!got) return; out = got.list; if (!old) { const k = keyAt(m.clientId, it.kind, it.rec.date); at.set(k, (at.get(k) || []).concat(got.rec.id)); } if (byKind(it)) used.add(got.rec.id); if (old) fill += 1; else add += 1; touched.push(got.rec);
    });
    return { list: out, add, fill, dup, filed, named, miss, touched, pairs };
  }
  /* 고른 대로: pick이 'new'면 새 내용으로 바꾸고(원본 파일은 새것, 없으면 기존 것), 'old'면 내용은 두고 파일만 붙인다 → {list, rec} */
  function choose(list, pair, pick) {
    const rec = pick === 'new' ? Object.assign({}, pair.rec, { file: pair.rec.file || pair.old.file }) : Object.assign({}, pair.old, { file: pair.old.file || pair.rec.file });
    return { list: (list || []).map((x) => (x.id === pair.old.id ? rec : x)), rec };
  }
  LTC.careforForms = { kindOf, readSheet, match, apply, choose, sizeOf, picked, LABEL };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
