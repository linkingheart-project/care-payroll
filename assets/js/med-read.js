/* 투약 서류(처방전·약봉투·복약안내문)에서 읽은 글 → 욕구사정 '복약 및 의료이용' 칸. 화면과 무관한 순수 함수만 둔다
   - 약의 쓰임은 세 곳에서만 찾는다: 서류에 적힌 효능(고혈압 치료제), 처방전의 질병분류기호, 널리 쓰는 약 이름. 셋 다 없으면 사유를 비운다
   - '당뇨 환자는 주의'처럼 조심할 점에 나온 병 이름은 쓰임이 아니다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {}, uniq = (l) => Array.from(new Set(l)), flat = (t) => String(t || '').normalize('NFC').replace(/\s+/g, '');
  const TREAT = '(?:증|병|성)?(?:의|및)?(?:치료|개선|예방|약|용제|용약|강하|조절)';
  /* 서류에 적힌 효능 → 쓰임 */
  const SAYS = [['고혈압', `고혈압${TREAT}|혈압강하|혈압약|혈압을?(?:낮|내리|내려|조절)`], ['당뇨', `당뇨${TREAT}|혈당강하|혈당을?(?:낮|내리|내려|조절)`], ['고지혈증', `고지혈증?${TREAT}|이상지질|콜레스테롤|지질강하`], ['치매', `치매${TREAT}|알츠하이머${TREAT}|인지기능(?:을)?(?:개선|장애)`], ['파킨슨병', `파킨슨(?:증후군)?${TREAT}|항파킨슨`], ['뇌졸중', `뇌졸중${TREAT}|뇌경색${TREAT}`],
    ['혈전 예방', '항혈전|항혈소판|항응고|혈전(?:을|의|생성)?(?:예방|억제|생성|막)|혈소판응집'], ['협심증', `협심증${TREAT}`], ['부정맥', `부정맥${TREAT}`], ['심부전', `심부전${TREAT}`], ['전립선비대', `전립선(?:비대)?${TREAT}`], ['과민성 방광', `과민성방광|요실금${TREAT}|빈뇨${TREAT}`], ['골다공증', `골다공${TREAT}`], ['관절염', `관절염${TREAT}`],
    ['우울증', `항우울|우울${TREAT}`], ['불안', `항불안|신경안정제|불안${TREAT}`], ['수면장애', `수면제|수면유도|수면진정|최면진정|불면${TREAT}`], ['갑상선질환', '갑상선(?:기능(?:저하|항진)증?|호르몬|치료)'], ['천식', `천식${TREAT}`], ['변비', `변비${TREAT}|완하제`], ['통증', '진통제|소염진통|해열진통|진통소염']].map(([n, re]) => [n, new RegExp(re)]);
  /* 처방전의 질병분류기호 → 쓰임 */
  const CODE = [['고혈압', /^I1[0-3]/], ['당뇨', /^E1[0-4]/], ['고지혈증', /^E78/], ['치매', /^(F0[0-3]|G30)/], ['파킨슨병', /^G20/], ['뇌졸중', /^(I6[0-4]|I69)/], ['협심증', /^I20/], ['부정맥', /^I4[7-9]/], ['심부전', /^I50/], ['만성폐쇄성폐질환', /^J44/], ['천식', /^J45/], ['관절염', /^(M0[56]|M1[5-9])/], ['골다공증', /^M8[0-2]/], ['허리 통증', /^M54/], ['척추관협착', /^M48/], ['전립선비대', /^N40/], ['우울증', /^F3[23]/], ['불안', /^F41/], ['수면장애', /^(F51|G47)/], ['위식도역류', /^K21/], ['만성신부전', /^N18/], ['갑상선질환', /^E0[35]/]];
  /* 널리 쓰는 약 이름(성분·상품) → 쓰임. 쓰임이 여럿인 약은 넣지 않는다 */
  const DRUG = [['고혈압', '암로디핀 노바스크 아모디핀 텔미사르탄 미카르디스 트윈스타 로사르탄 코자정 아모잘탄 발사르탄 디오반 엑스포지 올메사르탄 올메텍 세비카 칸데사르탄 아타칸 이르베사르탄 아프로벨 피마사르탄 카나브 듀카브 레르카니디핀 실니디핀 베니디핀 다이크로짇'], ['당뇨', '메트포르민 다이아벡스 글루코파지 글리메피리드 아마릴 시타글립틴 자누비아 자누메트 리나글립틴 트라젠타 빌다글립틴 가브스 제미글로 제미메트 테네리글립틴 테넬리아 슈가논 피오글리타존 액토스 란투스 노보래피드'],
    ['고지혈증', '아토르바스타틴 리피토 로수바스타틴 크레스토 로수젯 에제티미브 아토젯 피타바스타틴 리바로 심바스타틴 프라바스타틴 페노피브레이트'], ['치매', '도네페질 아리셉트 메만틴 에빅사 리바스티그민 엑셀론 갈란타민 레미닐'], ['파킨슨병', '레보도파 마도파 시네메트 스타레보 라사길린 아질렉트'], ['혈전 예방', '아스피린 아스트릭스 클로피도그렐 플라빅스 플라비톨 실로스타졸 프레탈 와파린 쿠마딘 아픽사반 엘리퀴스 리바록사반 자렐토 에독사반 릭시아나 다비가트란 프라닥사'],
    ['전립선비대', '탐스로신 탐스날 하루날 알푸조신 실로도신 트루패스 두타스테리드 아보다트 피나스테리드 프로스카'], ['과민성 방광', '솔리페나신 베시케어 미라베그론 베타미가'], ['골다공증', '알렌드론 포사맥스 리세드론 악토넬 이반드론 본비바 라록시펜 에비스타 바제독시펜 비비안트'], ['우울증', '에스시탈로프람 렉사프로 설트랄린 졸로푸트 플루옥세틴 파록세틴 미르타자핀 레메론 벤라팍신'], ['불안', '알프라졸람 자낙스 로라제팜 아티반 에티졸람'], ['수면장애', '졸피뎀 스틸녹스 트리아졸람 할시온 에스조피클론 조피스타 멜라토닌 서카딘 사일레노'],
    ['갑상선질환', '레보티록신 씬지로이드 씬지록신'], ['관절염', '세레콕시브 쎄레브렉스'], ['통증', '아세트아미노펜 타이레놀 트라마돌 울트라셋'], ['천식', '몬테루카스트 싱귤레어'], ['변비', '락툴로오스 락툴로즈 듀파락']].flatMap(([n, l]) => l.split(' ').map((d) => [d, n]));
  /* 꾸준히 먹는 약으로 보는 쓰임 */
  const LONG = ['고혈압', '당뇨', '고지혈증', '치매', '파킨슨병', '뇌졸중', '혈전 예방', '협심증', '부정맥', '심부전', '전립선비대', '과민성 방광', '골다공증', '우울증', '갑상선질환', '천식', '만성폐쇄성폐질환', '만성신부전'];
  const isMed = (t) => (flat(t).match(/처방|조제|투약|복약|약국|약제비|1일\d회|일분/g) || []).length >= 2;
  const NOT = /(또는|혹은|상급|종합|의료|처방|발행|동네|해당|다른|가까운|기관|명칭|저희|본인|주의|내에|이내|사용|환자|번호|약국|방문|진료)$/;
  /* 병원 이름: '처방전 발행기관' 옆이 먼저, 다음은 서류에 가장 많이 나온 이름 */
  function hospital(text) {
    const got = new Map(); String(text || '').normalize('NFC').split(/\n/).forEach((line) => { const s = line.replace(/([가-힣]) (?=[가-힣](?: |$))/g, '$1'), re = /([가-힣A-Za-z0-9]{2,16}?)\s?(병원|한의원|의원|보건소|보건지소|보건진료소)(?![가-힣]{0,2}(?:약국|또는))/g; let m; while ((m = re.exec(s))) { let n = m[1].replace(/^.*(?:발행기관|처방기관|의료기관|기관명?|명칭|병원명)/, ''); n = n.replace(/^\d+/, ''); if (n.length < 2 || NOT.test(n) || !/[가-힣]{2}/.test(n)) continue; const full = n + m[2], w = /발행|처방기관|의료기관/.test(s.slice(0, m.index + 6)) ? 3 : 1; got.set(full, (got.get(full) || 0) + w); } });
    return Array.from(got).sort((a, b) => b[1] - a[1] || b[0].length - a[0].length).map((x) => x[0])[0] || '';
  }
  /* 며칠 치인가: '투약일수 30', '30일분' 가운데 가장 많이 나온 수 */
  function daysOf(text) {
    const s = flat(text), n = new Map(), add = (v) => { v = Number(v); if (v >= 2 && v <= 200) n.set(v, (n.get(v) || 0) + 1); }; let m; const a = /투약일수[^\d]{0,4}(\d{1,3})(?!\d)/g, b = /(?<!\d)(\d{1,3})일(?:분|치)/g; while ((m = a.exec(s))) add(m[1]); while ((m = b.exec(s))) add(m[1]);
    return (Array.from(n).sort((x, y) => y[1] - x[1] || y[0] - x[0])[0] || [0])[0];
  }
  function cycle(d) { return !d ? '' : d <= 8 ? '월 4회' : d <= 16 ? '월 2회' : d < 25 ? `${d}일마다 1회` : d <= 35 ? '월 1회' : d <= 49 ? `${d}일마다 1회` : `${Math.round(d / 30)}개월에 1회`; }
  /* 서류 한 장의 글 → { med 투약 서류인가, use [쓰임], drugs [{name, use}], hosp, days } */
  function parse(text) {
    const s = flat(text), use = []; if (!isMed(text)) return { med: false, use, drugs: [], hosp: '', days: 0 };
    SAYS.forEach(([n, re]) => { if (re.test(s)) use.push(n); }); const drugs = DRUG.filter(([d]) => s.includes(d)).map(([name, u]) => { const mg = /^[가-힣]{0,8}?(\d{1,4}(?:[./]\d{1,4})*)(?:mg|㎎|밀리그[램람])/i.exec(s.slice(s.indexOf(name) + name.length)); return Object.assign({ name: name.replace(/정$/, ''), use: u }, mg ? { mg: mg[1] } : {}); }); drugs.forEach((d) => use.push(d.use));
    if (/처방전|분류기호|상병/.test(s)) { const re = /(?<![A-Za-z0-9])([A-Z]\d{2})\.?\d{0,2}(?![0-9A-Za-z])/g; let m; while ((m = re.exec(String(text)))) { const h = CODE.find(([, c]) => c.test(m[1])); if (h) use.push(h[0]); } }
    return { med: true, use: uniq(use), drugs, hosp: hospital(text), days: daysOf(text) };
  }
  /* 여러 장 → 복약 칸. list [{date, …parse}] → { on [고를 보기], text {보기: 글}, lack [못 읽은 것], drugs, from [쓴 서류의 날짜] } | null
     보기: 1 정기적 약 복용, 2 비정기적 약 복용, 3 수면장애로 인한 약 복용 */
  function fill(list) {
    const L = (list || []).filter((x) => x && x.med); if (!L.length) return null; const reg = [], now = [], seen = new Map(); let sleep = false;
    L.slice().sort((a, b) => String(b.date).localeCompare(String(a.date))).forEach((x) => { const k = x.hosp || `?${x.date}`, had = seen.get(k) || (!x.hosp && seen.size === 1 ? seen.values().next().value : null); if (had) { had.n += 1; x.use.forEach((u) => { if (!had.use.includes(u)) had.use.push(u); }); had.days = had.days || x.days; } else seen.set(k, { hosp: x.hosp, use: x.use.slice(), days: x.days, n: 1 }); });
    seen.forEach((g) => { if (g.use.includes('수면장애')) { sleep = true; g.use = g.use.filter((u) => u !== '수면장애'); } (g.days >= 25 || g.n > 1 || g.use.some((u) => LONG.includes(u)) ? reg : now).push(g); });
    const say = (g, reg1) => { const tail = [g.hosp, reg1 ? cycle(g.days) : ''].filter(Boolean).join(', '); return `${g.use.join(', ') || '처방약'}${tail ? `(${tail})` : ''}`; }, on = [], text = {};
    if (reg.length) { on.push(1); text[1] = reg.map((g) => say(g, true)).join(', '); } if (now.length && !(sleep && now.every((g) => !g.use.length))) { on.push(2); text[2] = now.map((g) => say(g)).join(', '); } if (sleep) on.push(3);
    const all = reg.concat(now), lack = []; if (all.some((g) => !g.use.length) && !sleep) lack.push('사유'); if (all.some((g) => !g.hosp)) lack.push('병원명'); if (reg.some((g) => !g.days)) lack.push('진료주기');
    return { on, text, lack, use: uniq(L.flatMap((x) => x.use)), drugs: L.flatMap((x) => x.drugs).filter((d, i, a) => a.findIndex((y) => y.name === d.name) === i), from: uniq(L.map((x) => x.date).filter(Boolean)) };
  }
  /* ---------- 약에 따라 살필 점 ---------- 급여제공계획에 쓴다. 요양보호사가 보고 알리는 일만 적고, 약을 바꾸거나 끊는 말은 쓰지 않는다
     근거: 식약처 어르신 의약품 안전사용(혈압약 어지럼, 당뇨약 저혈당의 식은땀·떨림, 안정제·수면제 졸림과 낙상, 우울증약 기립성 저혈압), 약학정보원(항혈전제 멍·출혈, 치매약 구역·식욕부진·어지럼, 레보도파 기립성 저혈압·졸음·환각, 탐스로신 기립성 저혈압), 알렌드론산 허가사항(30분 눕지 않기) */
  const WORD = [['고혈압', /고혈압|혈압약|혈압/], ['당뇨', /당뇨|혈당/], ['고지혈증', /고지혈|콜레스테롤|이상지질/], ['치매', /치매|알츠하이머/], ['파킨슨병', /파킨슨/], ['뇌졸중', /뇌졸중|뇌경색|뇌출혈|중풍/], ['혈전 예방', /혈전|항응고|혈소판|아스피린/], ['협심증', /협심증/], ['부정맥', /부정맥/], ['심부전', /심부전/], ['전립선비대', /전립선/], ['과민성 방광', /과민성방광/], ['골다공증', /골다공/], ['관절염', /관절염/], ['우울증', /우울/], ['불안', /불안|안정제/], ['수면장애', /수면|불면/], ['갑상선질환', /갑상선/], ['천식', /천식/], ['만성폐쇄성폐질환', /폐쇄성폐/], ['위식도역류', /역류/], ['통증', /통증|진통/], ['변비', /변비/]];
  const LOOK = [['일어설 때 어지럼', /^(고혈압|전립선비대|파킨슨병|우울증)$/], ['졸림', /^(수면장애|불안|파킨슨병)$/], ['저혈당(식은땀, 떨림)', /^당뇨$/], ['멍과 출혈', /^혈전 예방$/], ['메스꺼움과 식욕저하', /^치매$/], ['헛것이 보이는 증상', /^파킨슨병$/]], BONE = /^(알렌드론|포사맥스|리세드론|악토넬|이반드론|본비바)$/;
  /* 글 → 약의 쓰임. 괄호 안은 병원과 주기라 보지 않는다 */
  const usesOf = (t) => { const s = flat(String(t || '').replace(/\([^)]*\)?/g, ' ')); return WORD.filter(([n, re]) => re.test(s) || DRUG.some(([d, u]) => u === n && s.includes(d))).map(([n]) => n); };
  /* o {text 복약 칸의 글, sleep 수면약, use·drugs 투약 서류에서 읽은 것, many 3가지 이상, often '정기적으로 ', lie 누워 지냄, bath} → {use, lines [상태 한 줄, 살필 점 한 줄]} */
  function care(o) {
    const use = uniq(usesOf(o.text).concat(o.use || [], o.sleep ? ['수면장애'] : [])), look = LOOK.filter(([, re]) => use.some((u) => re.test(u))).map(([n], i) => (!i && o.lie ? '자세를 바꿀 때 어지럼' : n)), bone = (o.drugs || []).some((d) => BONE.test(d.name)) || (DRUG.some(([d]) => BONE.test(d) && flat(o.text).includes(d)));
    const what = use.length ? `${use.slice(0, 6).join(', ')}${use.length > 6 ? ' 등' : ''} 약을` : o.many ? '3가지 이상의 약을' : '처방약을', see = look.length ? look : o.many || !use.length ? ['어지럼', '졸림'] : [];
    const last = (t) => { const c = t.replace(/\([^)]*\)$/, '').charCodeAt(t.replace(/\([^)]*\)$/, '').length - 1); return (c - 44032) % 28 ? '이' : '가'; };
    return { use, lines: [`투약상태는 ${what} ${o.often || ''}복용하고 있어 ${o.bath ? '목욕 전 복약 여부 확인이 필요함' : '정해진 시간과 용량에 맞는 복약확인이 필요함'}`, see.length ? `${o.bath ? '목욕 전후' : '약 복용 후'} ${see.join(', ')}${last(see[see.length - 1])} 있는지 관찰하고 이상 시 보호자에게 알리도록 함` : '', bone && !o.bath ? '골다공증 약은 충분한 물과 함께 복용하고 30분 동안 눕지 않도록 도움' : ''].filter(Boolean) };
  }
  LTC.medRead = { parse, fill, hospital, daysOf, cycle, isMed, usesOf, care };
  if (typeof module !== 'undefined' && module.exports) module.exports = LTC.medRead;
})(typeof window !== 'undefined' ? window : globalThis);
