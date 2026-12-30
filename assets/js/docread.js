/* 자료 읽기: 올린 서류의 글에서 무슨 자료인지, 누구 것인지, 날짜와 값을 찾는다. 화면과 무관한 순수 함수만 둔다.
   찾지 못했거나 여럿으로 읽히는 것은 고르지 않고 비워 두며, 까닭을 ask에 적는다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  /* [id, 이름, 제목으로 쓰는 말(붙여 쓴 것), 파일 이름에서 알아볼 말, 넣는 곳] — to: note(기록) · doc(서류 대장) */
  const K = (id, label, titles, file, to, more) => Object.assign({ id, label, titles, file, to }, more);
  const KINDS = {
    client: [
      K('certi', '장기요양인정서', ['장기요양인정서'], /인정서/, 'doc', { doc: ['장기요양인정서', 'in'], info: true, dates: ['발급일', '발급일자', '교부일'], span: true }),
      K('useplan', '개인별장기요양이용계획서', ['개인별장기요양이용계획서', '표준장기요양이용계획서', '장기요양이용계획서'], /이용계획/, 'doc', { marks: ['장기요양필요영역', '장기요양목표', '장기요양필요내용', '장기요양이용계획및비용', '수급자희망급여', '이용계획서로장기요양기관과'], doc: ['개인별장기요양이용계획서', 'in'], info: true, dates: ['발급일', '발급일자', '작성일', '작성일자'], span: true }),
      K('equip', '복지용구 급여확인서', ['복지용구급여확인서'], /급여\s*확인서|복지\s*용구/, 'doc', { marks: ['연한도액적용구간', '복지용구급여내용', '구입품목', '대여품목', '사용이가능한', '사용이불필요한', '제공받은복지용구'], doc: ['복지용구 급여확인서', 'in'], info: true, paper: true, dates: ['발행일자', '발행일'], span: true }),
      K('deal', '이용계약서', ['장기요양급여이용계약서', '장기요양급여이용표준약관', '급여이용계약서', '이용계약서', '방문요양계약서', '방문목욕계약서'], /이용\s*계약|계약서/, 'doc', { doc: ['장기요양급여 이용계약서', 'deal'], dates: ['계약일', '계약체결일', '계약일자', '체결일'], span: true, flow: 'contract' }),
      K('privacy', '개인정보 동의서', ['개인정보수집이용동의서', '개인정보수집및이용동의서', '개인정보제공동의서', '개인정보활용동의서', '개인정보수집이용및제공동의서', '개인정보처리동의서'], /동의서/, 'doc', { doc: ['개인정보 수집·이용 동의서', 'deal'], dates: ['동의일', '동의일자', '작성일'] }),
      K('fall', '낙상위험도', ['낙상위험도평가', '낙상위험도측정', '낙상위험측정', '낙상위험평가', '낙상위험도'], /낙상/, 'note', { type: 'fall', dates: ['평가일', '평가일자', '평가일시', '측정일', '작성일', '작성일자'] }),
      K('sore', '욕창위험도', ['욕창위험도평가', '욕창위험도측정', '욕창위험평가', '욕창예측', '욕창위험도'], /욕창/, 'note', { type: 'sore', dates: ['평가일', '평가일자', '평가일시', '측정일', '작성일', '작성일자'] }),
      K('cog', '인지기능', ['인지선별검사', '인지기능평가', '인지기능검사', '간이정신상태검사', '인지기능'], /인지|CIST|MMSE/i, 'note', { type: 'cog', dates: ['검사일', '검사일자', '평가일', '평가일자', '실시일', '작성일'] }),
      K('need', '욕구사정', ['장기요양급여욕구사정', '욕구사정기록지', '욕구사정평가', '욕구사정'], /욕구/, 'note', { type: 'need', dates: ['사정일', '사정일자', '평가일', '작성일', '작성일자', '작성연월일'] }),
      K('plan', '급여제공계획', ['장기요양급여제공계획서', '급여제공계획서', '급여제공계획'], /제공\s*계획/, 'note', { type: 'plan', dates: ['작성일', '작성일자', '작성연월일', '수립일'], bath: true }),
      K('review', '결과평가', ['급여제공결과평가서', '급여제공결과평가', '급여제공평가', '결과평가표', '결과평가'], /결과\s*평가/, 'note', { type: 'review', dates: ['평가일', '평가일자', '작성일', '작성일자'], bath: true }),
      K('duty', '업무수행일지', ['사회복지사업무수행일지', '업무수행일지', '급여제공확인방문'], /업무\s*수행/, 'note', { type: 'duty', dates: ['방문일', '방문일시', '방문일자', '작성일', '점검일'], bath: true }),
      K('consult', '상담일지', ['수급자상담일지', '방문상담일지', '상담일지', '상담기록지', '방문상담', '상담기록'], /상담/, 'note', { type: 'consult', dates: ['상담일', '상담일시', '상담일자', '방문일', '작성일'] }),
      K('safe', '안전관리 자료 안내', ['수급자안전관리', '안전관리자료'], /안전\s*관리/, 'note', { type: 'guide', kind: '수급자 안전관리 자료', dates: ['제공일', '안내일', '교육일', '작성일'] }),
      K('given', '급여제공기록지', ['장기요양급여제공기록지', '급여제공기록지'], /제공\s*기록/, 'doc', { doc: ['급여제공기록지', 'log'], dates: ['제공일', '작성일'] }),
      K('bill', '급여비용 명세서', ['장기요양급여비용명세서', '급여비용명세서'], /명세서/, 'doc', { doc: ['급여비용 명세서', 'log'], dates: ['발행일', '작성일', '발급일'] }),
      K('doctor', '진단서·소견서', ['의사소견서', '진단서', '소견서', '진료확인서', '처방전', '투약기록'], /진단서|소견서|처방|진료/, 'doc', { doc: ['진단서·소견서', 'in'], dates: ['발행일', '발급일', '진단일', '작성일', '교부일'] }),
      K('poor', '감경·수급자 증명서', ['본인부담금감경', '본인일부부담금감경', '국민기초생활수급자증명서', '수급자증명서', '의료급여증', '차상위계층확인서', '차상위본인부담경감'], /감경|증명서|의료급여|차상위/, 'doc', { doc: ['감경·수급자 증명서', 'in'], dates: ['발급일', '발행일', '적용일'] }),
      K('family', '가족관계증명서', ['가족관계증명서'], /가족\s*관계/, 'doc', { doc: ['가족관계증명서', 'in'], dates: ['발급일', '발행일'] }),
    ],
    staff: [
      K('health', '건강검진', ['일반건강검진결과통보서', '건강검진결과통보서', '건강검진결과', '건강진단결과서', '건강진단서', '채용건강검진', '채용신체검사서', '일반건강검진', '건강검진'], /건강\s*(검진|진단)|검진|신체\s*검사/, 'note', { type: 'health', dates: ['검진일', '검진일자', '건강검진일', '진단일', '검사일', '판정일', '발급일'] }),
      K('crime', '범죄경력 회신서', ['범죄경력조회회신서', '범죄전력조회회신서', '범죄경력회신서', '노인학대관련범죄전력', '성범죄경력', '아동학대관련범죄전력', '범죄경력'], /범죄/, 'doc', { doc: ['범죄경력 조회 회신서', 'hire'], dates: ['회신일', '조회일', '발급일', '회보일', '확인일'] }),
      K('labor', '근로계약서', ['표준근로계약서', '근로계약서'], /근로\s*계약|계약서/, 'doc', { doc: ['근로계약서', 'deal'], dates: ['계약일', '계약체결일', '작성일', '체결일'], span: true }),
      K('privacy', '개인정보 동의서', ['개인정보수집이용동의서', '개인정보수집및이용동의서', '개인정보제공동의서', '개인정보활용동의서', '개인정보수집이용및제공동의서', '개인정보처리동의서'], /동의서/, 'doc', { doc: ['개인정보 수집·이용 동의서', 'deal'], dates: ['동의일', '작성일'] }),
      K('drive', '운전면허증', ['자동차운전면허증', '운전면허증'], /운전/, 'doc', { doc: ['운전면허증', 'hire'], dates: ['발급일'] }),
      K('talk', '직원 상담', ['직원상담일지', '종사자상담일지', '직원상담', '고충상담'], /상담/, 'note', { type: 'talk', dates: ['상담일', '상담일시', '상담일자', '작성일'] }),
      K('edu', '교육 수료증', ['교육이수증', '교육수료증', '보수교육', '수료증', '이수증', '수료확인서', '이수확인서', '교육확인증', '교육참석확인서'], /수료|이수|교육/, 'note', { type: 'edu', dates: ['수료일', '수료일자', '이수일', '이수일자', '교육일', '교육일자', '수료연월일', '발급일'] }),
      K('cert', '자격증', ['요양보호사자격증', '사회복지사자격증', '간호사면허증', '간호조무사자격증', '물리치료사면허증', '작업치료사면허증', '자격증', '면허증'], /자격증|면허증/, 'note', { type: 'cert', dates: ['발급일', '발급일자', '교부일', '자격취득일', '발행일', '취득일'] }),
      K('career', '경력증명서', ['경력증명서', '재직증명서', '경력확인서'], /경력\s*증명|재직\s*증명/, 'doc', { doc: ['경력증명서', 'hire'], dates: ['발급일', '발행일'] }),
      K('resume', '이력서', ['이력서', '자기소개서', '입사지원서'], /이력서|지원서/, 'doc', { doc: ['이력서', 'hire'], dates: ['작성일'] }),
      K('resident', '주민등록 등본·초본', ['주민등록표', '주민등록등본', '주민등록초본'], /등본|초본/, 'doc', { doc: ['주민등록 등본·초본', 'hire'], dates: ['발급일'] }),
      K('idcard', '신분증 사본', ['주민등록증', '외국인등록증'], /신분증|주민등록증/, 'doc', { doc: ['신분증 사본', 'hire'], dates: ['발급일'] }),
      K('bank', '통장 사본', ['통장사본', '예금통장', '계좌개설확인서'], /통장|계좌/, 'doc', { doc: ['통장 사본', 'hire'], dates: ['발급일', '개설일'] }),
      K('quit', '사직서', ['사직서', '사직원', '퇴직원'], /사직|퇴직원/, 'doc', { doc: ['사직서', 'etc'], dates: ['작성일', '제출일', '사직일', '퇴직일'] }),
    ],
  };
  const ETC = { id: 'etc', label: '그 밖의 서류', titles: [], to: 'doc', doc: ['', ''], dates: ['작성일', '발급일', '발행일'] };
  const kindOf = (who, id) => KINDS[who].find((k) => k.id === id) || (id === 'etc' ? ETC : null);
  const flat = (v) => String(v || '').normalize('NFC').replace(/[\s·ㆍ․.,()[\]<>「」『』"'|_-]/g, ''), p2 = (n) => String(n).padStart(2, '0');
  const isDate = (s) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(s || '')) return false; const t = new Date(`${s}T00:00:00Z`); return !isNaN(t) && t.toISOString().slice(0, 10) === s; };
  const ymd = (y, m, d) => { const s = `${y.length === 2 ? '20' + y : y}-${p2(m)}-${p2(d)}`; return isDate(s) ? s : ''; };

  /* ---------- 무슨 자료인가 ---------- */
  // 제목 글자가 한두 자 잘못 읽힌 것도 찾는다(앞쪽 700자 안에서만)
  function seek(body, title) {
    const at = body.indexOf(title); if (at >= 0) return { at, off: 0 };
    const n = title.length, max = n >= 10 ? 2 : n >= 6 ? 1 : 0; if (!max) return null;
    for (let i = 0; i + n <= Math.min(body.length, 700); i += 1) { let off = 0; for (let j = 0; j < n && off <= max; j += 1) if (body[i + j] !== title[j]) off += 1; if (off <= max) return { at: i, off }; }
    return null;
  }
  function kindsIn(raw, name, who) {
    const body = raw.replace(/인정번호?/g, '◇◇◇'); // '장기요양인정번호'를 인정서 제목으로 보지 않는다
    return KINDS[who].map((k) => { let best = 0; if (k.marks && k.marks.filter((m) => body.includes(m)).length >= 2) best = 96; // 제목을 못 읽었어도 그 서식에만 있는 말이 둘 이상이면 알아본다
      k.titles.forEach((t) => { const hit = seek(body, t); if (hit) best = Math.max(best, Math.max(14, 100 - hit.at / 6) - hit.off * 8 + Math.min(t.length, 12)); });
      const file = !!k.file && k.file.test(name); return { id: k.id, score: best + (file ? 45 : 0), title: best > 60, file }; }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score);
  }

  /* ---------- 날짜 ---------- */
  const DATE = '(20\\d{2}|(?<!\\d)\\d{2})\\s*[년.\\-/]\\s*(\\d{1,2})\\s*[월.\\-/]\\s*(\\d{1,2})(?!\\d)\\s*[일.]?', SEP = '\\s*(?:\\([^)]{1,3}\\))?\\s*(?:부터)?\\s*[~∼〜\\-–―]\\s*';
  const line = (v) => String(v || '').normalize('NFC').replace(/;(?=\s)/g, ':').replace(/[ \t\u00a0]+/g, ' ');
  function spans(text) { const out = []; let m; const re = new RegExp(`${DATE}(?:${SEP}|\\s*부터\\s*)${DATE}`, 'g'); while ((m = re.exec(text))) { const a = ymd(m[1], m[2], m[3]), b = ymd(m[4], m[5], m[6]); if (a && b && a < b) out.push({ from: a, to: b, at: m.index, end: m.index + m[0].length }); } return out; }
  function dates(text) { const out = [], re = new RegExp(DATE, 'g'); let m; while ((m = re.exec(text))) { const d = ymd(m[1], m[2], m[3]); if (d) out.push({ d, at: m.index, full: m[1].length === 4 }); } return out; }
  const loose = (w) => w.split('').join('\\s*');
  /* 이름표가 붙은 날짜 → 없으면 '' */
  function labelled(text, labels) { for (const l of labels || []) { const m = new RegExp(`${loose(l)}\\s*(?:\\([^)]{0,12}\\))?\\s*[:：|_]?\\s*${DATE}`).exec(text); if (m) { const d = ymd(m[1], m[2], m[3]); if (d) return d; } } return ''; }
  function nameDate(name) { const m = /(20\d{2})[년.\-_ ]?\s?(\d{1,2})[월.\-_ ]\s?(\d{1,2})/.exec(name) || /(?<!\d)(20\d{2})(0[1-9]|1[0-2])([0-3]\d)(?!\d)/.exec(name) || /(?<!\d)(2\d)(0[1-9]|1[0-2])([0-3]\d)(?!\d)/.exec(name); return m ? ymd(m[1], m[2], m[3]) : ''; }

  /* ---------- 누구 것인가 ---------- */
  const TAG = { client: ['수급자성명', '수급자명', '수급자', '성명', '이용자', '어르신성함', '어르신', '대상자', '이름', '환자명', '환자의성명'], staff: ['성명', '이름', '직원명', '근로자성명', '근로자', '교육생', '수료자', '이수자', '수검자', '성함', '대상자', '상담자', '피상담자', '을'] };
  /* → { id, by: no·tag·text·name, many: 여럿이면 후보 id들 } */
  function person(text, name, who, people, skip) {
    const body = flat(text), file = flat(name), pool = people.filter((p) => flat(p.name).length >= 2), one = (l, by) => { const ids = Array.from(new Set(l.map((p) => p.id))); return ids.length === 1 ? { id: ids[0], by } : ids.length ? { id: '', by, many: ids } : null; };
    const birthIn = (p) => { const b = String(p.birth || '').slice(0, 10); if (b.length < 7) return false; const [y, m, d] = b.split('-'); return new RegExp(`${y}\\s*[년.\\-/]\\s*0?${Number(m)}${d ? `\\s*[월.\\-/]\\s*0?${Number(d)}(?!\\d)` : ''}`).test(text) || (d && new RegExp(`(?<!\\d)${y.slice(2)}${m}${d}(?!\\d)`).test(text)); };
    const narrow = (l) => { const ids = new Set(l.map((p) => p.id)); if (ids.size < 2) return l; const b = l.filter(birthIn); if (b.length) return b; const names = new Set(l.map((p) => p.name)); if (names.size === 1) { const on = l.filter((p) => !(p.leave || ((p.flow || {}).end || {}).date)); if (on.length === 1) return on; } return l; };
    if (who === 'client') { const nos = (String(text).replace(/\s/g, '').match(/L?\d{10}(?=-?\d{3}|\D|$)/g) || []).map((x) => x.replace(/\D/g, '')); const hit = pool.filter((p) => { const n = String(p.no || '').replace(/\D/g, '').slice(0, 10); return n.length === 10 && nos.includes(n); }); if (hit.length) return one(hit, 'no'); }
    const tagged = []; TAG[who].forEach((t) => { let at = body.indexOf(t); while (at >= 0) { const rest = body.slice(at + t.length, at + t.length + 14).replace(/^[:：)]+/, '').replace(/^(성명|이름|명)[:：]?/, ''); const hit = pool.filter((p) => rest.startsWith(flat(p.name))); hit.forEach((p) => { if (!tagged.includes(p)) tagged.push(p); }); at = body.indexOf(t, at + 1); } });
    const usable = (l) => { const rest = l.filter((p) => !(skip || []).includes(flat(p.name))); return rest.length ? rest : l; };
    if (tagged.length) { const long = tagged.filter((p) => !tagged.some((q) => q !== p && flat(q.name) !== flat(p.name) && flat(q.name).startsWith(flat(p.name)))), r = one(narrow(usable(long)), 'tag'); if (r) return r; }
    const inName = pool.filter((p) => file.includes(flat(p.name))), inText = pool.filter((p) => flat(p.name).length >= 3 && body.includes(flat(p.name)));
    const both = inText.filter((p) => inName.includes(p)); if (both.length) return one(narrow(both), 'tag');
    if (inText.length) { const r = one(narrow(usable(inText)), 'text'); if (r.id || !inName.length) return r; }
    return inName.length ? one(narrow(inName), 'name') : { id: '', by: '' };
  }

  /* 쓴 사람(직원)의 id → 하나로 정해지지 않으면 '' */
  function writer(text, staff) { const body = flat(text), got = []; ['작성자성명', '작성자', '평가자', '검사자', '상담자', '사정자', '방문자', '담당자', '사회복지사'].some((t) => { let at = body.indexOf(t); while (at >= 0) { const rest = body.slice(at + t.length, at + t.length + 12).replace(/^[:：)]+/, '').replace(/^(성명|이름|사회복지사)[:：]?/, ''); (staff || []).filter((s) => flat(s.name).length >= 2 && rest.startsWith(flat(s.name))).forEach((s) => { if (!got.includes(s.id)) got.push(s.id); }); at = body.indexOf(t, at + 1); } return got.length; }); return got.length === 1 ? got[0] : ''; }

  /* ---------- 값 ---------- */
  const num = (text, labels, lo, hi) => { for (const l of labels) { const m = new RegExp(`${loose(l)}\\s*(?:\\([^)]{0,14}\\))?\\s*[:：|]?\\s*(\\d{1,2})\\s*(?:점|/|\\s|$)`).exec(text); if (m && Number(m[1]) >= lo && Number(m[1]) <= hi) return m[1]; } return ''; };
  /* 이름표 뒤의 글을 다음 이름표 앞까지 */
  function part(text, labels, stops) {
    for (const l of labels) { const m = new RegExp(`(?:^|\\n|\\s)${loose(l)}\\s*[:：|]?\\s*`).exec(text); if (!m) continue;
      const from = m.index + m[0].length, rest = text.slice(from), cut = stops.filter((s) => s !== l).map((s) => { const x = new RegExp(`(?:\\n|\\s)${loose(s)}\\s*(?:[:：|\\n]|$)`).exec(rest); return x ? x.index : -1; }).filter((n) => n >= 0), v = rest.slice(0, cut.length ? Math.min(...cut) : 1500).split('\n').map((x) => x.trim()).filter(Boolean).join('\n').slice(0, 1500); if (flat(v).length >= 2) return v; }
    return '';
  }
  const CHECK = '[☑☒■✔✓√●◉Ⅴ]', picked = (text, words) => { const l = words.filter((w) => new RegExp(`${CHECK}\\s*${loose(w)}`).test(text)); return l.length === 1 ? l[0] : ''; };
  const ISSUER = /((?:서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충청?[남북]|충청[남북]도|전라?[남북]|전라[남북]도|전북|경상?[남북]|경상[남북]도|제주)[가-힣]{0,8}(?:도지사|시장)|보건복지부장관)/;

  function values(k, text, name, today, alt) {
    const body = flat(text), v = {}, all = body + flat(name);
    if (k.info) {
      const g = /(?:장기요양)?등급(?:판정)?[:：]?(인지지원|[1-5])등급/.exec(body) || /(?:장기요양)?등급[:：]([1-5])/.exec(body); let gr = g ? g[1] : '';
      if (!gr) { const l = Array.from(new Set((body.match(/(인지지원|[1-5])등급/g) || []))); if (l.length === 1) gr = l[0].replace('등급', ''); }
      if (gr) v.grade = gr === '인지지원' ? '6' : gr;
      const P = LTC.clientImport ? LTC.clientImport.partsOf(text) : {}; ['no', 'issueNo', 'seqNo'].forEach((x) => { if (P[x] && (x !== 'seqNo' || k.id === 'useplan')) v[x] = P[x]; });
      if (!v.no) { const n = /인정번호[^\d]{0,4}(\d{10})(?:\d{3})?(?!\d)/.exec(body); if (n) v.no = `L${n[1]}`; }
      const r = /본인(?:일부)?부담(?:금|금액)?(?:률|율|비율)?[^\d]{0,8}(15|9|6|0)%/.exec(body); if (r) v.copay = { 15: 'general', 9: 'cut40', 6: 'cut60', 0: 'none' }[r[1]];
    }
    if (k.paper && LTC.equip) { const e = LTC.equip.readPaper(text, alt); v.marks = e.marks; v.limits = e.limits; v.got = e.got; v.weak = e.weak; v.pfrom = e.from; v.puntil = e.until; delete v.copay; }
    if (k.type === 'fall') { const n = num(text, ['총점', '합계', '총합', '점수합계', '총점수'], 0, 40); if (n) v.score = n; }
    if (k.type === 'sore') { const n = num(text, ['총점', '합계', '총합', '총점수'], 6, 23); if (n) v.score = n; }
    if (k.type === 'cog') { const n = num(text, ['총점', '합계', '총합', '총점수'], 0, 30); if (n) v.score = n; const r = picked(text, ['정상', '인지저하의심', '저하의심', '치매진단']) || (/(?:결과|판정)[:：]?(정상|인지저하의심|저하의심|치매진단)/.exec(body) || [])[1] || ''; if (r) v.result = r.replace('인지저하', '저하'); }
    if (k.bath) { const b = /방문목욕/.test(all), c = /방문요양/.test(all), p = picked(text, ['방문요양', '방문목욕']); v.kind = p || (b && !c ? '방문목욕' : c && !b ? '방문요양' : ''); }
    if (k.kind) v.kind = k.kind;
    if (k.type === 'consult') { v.kind = /직원변경|요양보호사변경/.test(body.slice(0, 400)) ? '직원변경 상담' : /목욕/.test(all) && !/방문요양/.test(all) ? '상담(목욕)' : '방문상담(요양)'; v.method = picked(text, ['방문', '전화']) || (/(?:상담방법|방법)[:：]?(방문|전화)/.exec(body) || [])[1] || ''; const S = ['상담내용', '상담 내용', '조치사항', '조치', '급여반영', '반영내용', '상담결과', '결과', '작성자', '상담자', '확인자', '서명', '비고', '상담대상', '상담방법', '상담일']; v.to = part(text, ['상담대상자', '상담대상', '내담자'], S).split('\n')[0].slice(0, 40); v.text = part(text, ['상담내용'], S); v.action = part(text, ['조치사항', '급여반영', '반영내용', '상담결과', '조치'], S); }
    if (k.type === 'duty') { const S = ['확인내용', '점검내용', '수급자상태', '조치사항', '조치', '특이사항', '작성자', '확인자', '서명', '방문시간', '방문일']; v.text = part(text, ['확인내용', '점검내용', '방문내용', '수급자상태', '특이사항'], S); v.action = part(text, ['조치사항', '조치'], S); }
    if (k.type === 'plan') { const s = spans(text); if (s.length) v.to = `${s[0].from} ~ ${s[0].to}`; v.action = part(text, ['종합의견'], ['작성자', '서명', '확인', '수급자', '설명']); }
    if (k.type === 'review') v.text = part(text, ['종합소견', '총평', '종합의견'], ['작성자', '서명', '확인', '평가자', '수급자']);
    if (k.type === 'talk') { const S = ['상담내용', '조치사항', '조치', '상담결과', '작성자', '상담자', '서명', '비고']; v.text = part(text, ['상담내용'], S); v.action = part(text, ['조치사항', '상담결과', '조치'], S); v.method = picked(text, ['대면', '전화']); }
    if (k.type === 'need') { v.areas = {}; const A = (LTC.notes || {}).AREAS || [], S = A.map((a) => a.replace(/\s/g, '')).concat(['작성자', '서명']); A.forEach((a) => { const x = part(text, [a.replace(/\s/g, '')], S); if (x) v.areas[a] = x; }); }
    if (k.type === 'cert') { const J = ['요양보호사', '사회복지사', '간호조무사', '간호사', '물리치료사']; v.kind = J.find((j) => all.includes(j)) || '그 밖'; const n = /(?:자격(?:증)?번호|면허(?:증)?번호|제)\s*[:：]?\s*제?\s*([0-9][0-9-]{4,16})\s*호?/.exec(line(text)); if (n) v.to = n[1].replace(/-+$/, ''); const i = ISSUER.exec(body); if (i) v.text = i[1]; }
    if (k.type === 'health') { v.kind = /채용|입사|신체검사/.test(all) ? '입사 전 건강검진' : /결핵/.test(all) && !/일반건강/.test(all) ? '결핵 검진' : '일반 건강검진'; const r = picked(text, ['정상', '유소견', '재검']) || (/(?:종합판정|판정결과|종합소견|검진결과|판정)[:：]?(정상|유소견|재검|유질환|질환의심|이상없음)/.exec(body) || [])[1] || ''; if (r) v.result = r === '이상없음' ? '정상' : r === '유질환' || r === '질환의심' ? '유소견' : r; }
    Object.keys(v).forEach((x) => { if (v[x] === '' || v[x] === undefined || (x === 'areas' && !Object.keys(v.areas).length)) delete v[x]; });
    return v;
  }

  /* ---------- 한 장(한 묶음) 읽기 ----------
     o: { who, people, today, owner: 대표자 이름, ocr: 사진에서 읽었는가 }
     → { kind, pid, many, date, until, from, v, ask: [확인할 까닭], other: 다른 칸 자료로 보이면 'client'·'staff' } */
  function read(text, name, o) {
    const src = line(text), body = flat(src), nm = String(name || '').normalize('NFC'), found = kindsIn(body, nm, o.who), top = found[0], next = found[1], ask = [], out = { kind: '', pid: '', many: [], date: '', until: '', from: '', v: {}, ask };
    const alt = kindsIn(body, nm, o.who === 'client' ? 'staff' : 'client').filter((x) => x.title && !['privacy'].includes(x.id))[0];
    if (o.force) out.kind = o.force; else if (top) out.kind = top.id;
    if (o.force) { /* 사람이 고른 종류 */ } else if (!top) ask.push('kind'); else if ((!top.title && !top.file) || (next && next.title && top.score - next.score < 6 && top.file === next.file)) ask.push('kind?');
    const who = person(src, nm, o.who, o.people, o.owner ? [flat(o.owner)] : []); out.pid = who.id; out.many = who.many || []; out.by = who.by;
    if (alt && (!top || alt.score > top.score + 15) && !who.id) out.other = o.who === 'client' ? 'staff' : 'client';
    if (!who.id) ask.push(out.many.length ? 'who-many' : 'who'); else if (who.by === 'text' && o.ocr) ask.push('who?');
    const k = kindOf(o.who, out.kind) || ETC; out.v = values(k, src, nm, o.today, o.alt ? line(o.alt) : '');
    if (k.type && o.who === 'client') { const w = writer(src, o.staff); if (w) out.v.staffId = w; }
    const past = (d) => d && d <= o.today && d >= (k.info ? '2008-04-01' : '2000-01-01') && !(k.info && d === out.until), sp = spans(src);
    if (k.span) { const near = sp.filter((s) => /유\s*효\s*기\s*간|계\s*약\s*기\s*간|인\s*정\s*기\s*간|근\s*로\s*계\s*약\s*기\s*간/.test(src.slice(Math.max(0, s.at - 40), s.at)))[0] || (k.info ? sp[0] : null); if (near) { out.from = near.from; out.until = near.to; } }
    if (k.paper && LTC.equip) { out.from = out.v.pfrom || ''; out.until = out.v.puntil || ''; const w = out.v.weak || []; if (w.includes('until') && out.until) ask.push('until'); if (w.includes('label') || w.includes('items')) ask.push('items'); else if (o.ocr) ask.push('look'); if (w.includes('limits')) ask.push('limits'); ['weak', 'pfrom', 'puntil'].forEach((x) => { delete out.v[x]; }); }
    // 장기요양보험이 생기기 전 날짜나 너무 긴 기간은 잘못 읽은 것이다
    if (k.info && out.from && (out.from < '2008-04-01' || Number(out.until.slice(0, 4)) - Number(out.from.slice(0, 4)) > 10)) { out.from = out.from < '2008-04-01' ? '' : out.from; if (!ask.includes('until')) ask.push('until'); }
    let d = labelled(src, k.dates), sure = !!d; if (!past(d)) { d = ''; sure = false; }
    if (!d && k.type === 'edu' && LTC.notes) { const c = LTC.notes.certOf(src, '', [], o.today); if (past(c.date)) { d = c.date; sure = true; } }
    if (!d) { const alone = dates(src).filter((x) => past(x.d) && x.full && !sp.some((s) => x.at >= s.at && x.at < s.end) && !/생\s*년\s*월\s*일[^\n]{0,8}$|출\s*생[^\n]{0,6}$/.test(src.slice(Math.max(0, x.at - 16), x.at))); const u = Array.from(new Set(alone.map((x) => x.d)));
      if (u.length === 1) { d = u[0]; sure = true; } else if (u.length) d = alone[alone.length - 1].d; }
    if (!d && past(nameDate(nm))) d = nameDate(nm);
    if (!d && k.info && past(out.from)) { d = out.from; sure = !o.ocr; }
    out.date = d; if (!d) ask.push('date'); else if (!sure) ask.push('date?');
    if (k.type === 'edu') { const c = LTC.notes ? LTC.notes.certOf(src, nm, [], o.today) : {}; if (c.kind) out.v.kind = c.kind; else ask.push('edu'); }
    if (k.type === 'health' && !out.v.result) ask.push('result');
    if (k.bath && !out.v.kind) ask.push('svc');
    if (k.info && !out.until && !ask.includes('until')) ask.push('until');
    return out;
  }
  /* 여러 쪽이면 제목과 사람이 바뀌는 곳에서 나눈다. pages: [글] → [{from, to, text}] (1쪽부터) */
  function split(pages, name, o) {
    const out = []; let cur = null;
    pages.forEach((text, i) => { const body = flat(text).slice(0, 260), k = kindsIn(body, '', o.who).filter((x) => x.title)[0], w = person(text, '', o.who, o.people, o.owner ? [flat(o.owner)] : []), pid = w.by === 'no' || w.by === 'tag' ? w.id : '';
      const fresh = !cur || (k && ((pid && cur.pid && pid !== cur.pid) || (cur.kind && k.id !== cur.kind)));
      if (fresh) { cur = { from: i + 1, to: i + 1, text, kind: k ? k.id : '', pid }; out.push(cur); } else { cur.to = i + 1; cur.text += '\n' + text; cur.kind = cur.kind || (k ? k.id : ''); cur.pid = cur.pid || pid; } });
    return out;
  }
  /* ---------- 넣기 ----------
     r: { who, kind, pid, date, from, until, v, name: 파일 이름, etc: 그 밖의 서류 이름 } → { act: new(새로 넣음) · file(있는 기록에 파일만 붙임) · same(이미 있음), box: 파일을 붙일 기록, seal(): 붙인 파일을 적는다, info: 바뀐 정보 } */
  const holder = (r) => (r.who === 'client' ? 'clients' : 'staff'), bookOf = (r) => (r.who === 'client' ? 'notes' : 'snotes');
  const hasFile = (x, name) => !!x && [x.file].concat(x.more || []).some((f) => f && f.name === name);
  /* 바뀔 수급자 정보 → [[칸, 지금, 새것]]. 지금 유효기간보다 앞선 서류면 바꾸지 않는다 */
  function infoOf(c, r) {
    const k = kindOf(r.who, r.kind); if (!c || !k || !k.info || !isDate(r.until) || (isDate(c.certTo) && c.certTo > r.until)) return [];
    if (k.paper && isDate(c.certTo) && c.certTo >= r.until) return [];   // 급여확인서는 지금 유효기간보다 새로울 때만 바꾼다
    const out = [['no', k.paper ? '' : r.v.no], ['issueNo', k.paper ? '' : r.v.issueNo], ['seqNo', k.paper ? '' : r.v.seqNo], ['grade', r.v.grade], ['copay', r.v.copay], ['certFrom', r.from], ['certTo', r.until]].filter(([f, v]) => v && !(r.leave && r.leave[f]) && String(c[f] || '') !== v && !(f === 'no' && String(c.no || '').replace(/\D/g, '').slice(0, 10) === v.replace(/\D/g, '').slice(0, 10))).map(([f, v]) => [f, c[f] || '', v]);
    // 인정서를 새로 받아 발행번호가 바뀌면 앞 발행번호에 딸린 시퀀스 번호는 비운다
    if (c.issueNo && c.seqNo && !r.v.seqNo && out.some((x) => x[0] === 'issueNo') && !(r.leave && r.leave.seqNo)) out.push(['seqNo', c.seqNo, '']);
    return out;
  }
  /* 수급자 정보를 바꾸지 않는 까닭: older(지금 유효기간보다 앞선 서류) · equal(급여확인서의 유효기간이 지금과 같음) */
  const staleOf = (c, r) => (!c || !isDate(r.until) || !isDate(c.certTo) ? '' : c.certTo > r.until ? 'older' : (kindOf(r.who, r.kind) || {}).paper && c.certTo === r.until ? 'equal' : '');
  function target(data, r) {
    const p = (data[holder(r)] || []).find((x) => x.id === r.pid), k = kindOf(r.who, r.kind); if (!p || !k) return { p: null };
    if (k.to === 'note') { const T = LTC.notes.TYPES[k.type], mine = (data[bookOf(r)] || []).filter((x) => x.clientId === r.pid && x.type === k.type && (!T.kinds || !r.v.kind || x.kind === r.v.kind)); return { p, k, old: mine.find((x) => x.date === r.date), near: k.type === 'edu' ? mine.find((x) => x.date !== r.date && x.date.slice(0, 4) === r.date.slice(0, 4)) : k.type === 'cert' ? mine[0] : null }; }
    const name = k.id === 'etc' ? String(r.etc || '').trim() : k.doc[0]; return { p, k, name, old: (p.docs || []).find((d) => d.name === name && (k.doc[1] !== 'log' || d.date === r.date)) };
  }
  const v0 = (r) => r.v || {};
  function apply(data, r, today, newId) {
    const t = target(data, r), k = t.k; if (!t.p || !isDate(r.date)) return null;
    if (hasFile(t.old, r.name)) return { act: 'same', box: null };
    if (k.to === 'note') {
      if (t.old) return { act: 'file', box: t.old, seal() {} };
      const N = LTC.notes, key = bookOf(r), v = r.v, rec = Object.assign({}, v, { clientId: r.pid, type: k.type, date: r.date }); if (k.type === 'edu') { rec.to = v.to || '수료증'; rec.text = `수료증 파일: ${r.name}`; }
      const got = N.put(data[key] || [], rec, newId); if (!got) return null; data[key] = got.list; N.touchFlow(t.p, got.rec); return { act: 'new', box: got.rec, seal() {} };
    }
    const newer = !t.old || !t.old.date || r.date >= t.old.date, info = infoOf(t.p, r), F = LTC.clientFlow;
    const doc = t.old && !newer ? t.old : LTC.docs.put(t.p, { id: t.old && t.old.id, name: t.name, kind: k.id === 'etc' ? (r.who === 'client' ? 'log' : 'etc') : k.doc[1], date: r.date, until: k.span ? r.until || (t.old || {}).until || '' : '', sign: (t.old || {}).sign, where: (t.old || {}).where, memo: (t.old || {}).memo, num: k.info ? [v0(r).issueNo, v0(r).seqNo && `(${v0(r).seqNo})`].filter(Boolean).join(' ') : '' }, newId);
    // 인정서·이용계획서의 유효기간과 등급은 이력에 넣는다. 앞선 것도 이력에는 남고, 갱신해 미리 받은 것은 시작하는 날부터 지금 값이 된다
    const term = LTC.terms && k.info && !k.paper && isDate(r.from) && isDate(r.until) && r.v.grade && !['grade', 'certFrom', 'certTo'].some((f) => (r.leave || {})[f]);
    if (term) LTC.terms.add(t.p, 'grade', [{ from: r.from, to: r.until, grade: r.v.grade, no: r.v.no || '', seq: r.v.issueNo || '', src: k.label }], today);
    if (info.length) { const on = r.from || r.date; info.filter(([f]) => !(term && ['grade', 'certFrom', 'certTo', 'issueNo'].includes(f))).forEach(([f, , v]) => { if (f === 'grade' || f === 'copay') F.logTerms(t.p, f, [{ at: on, to: v }], today, k.label); else { if (f === 'certTo') F.track(t.p, { certTo: v }, today); if (v) t.p[f] = v; else delete t.p[f]; if (f === 'no') t.p.tail = LTC.clientImport.tailOf(v); } }); if (LTC.terms && !term) LTC.terms.touch(t.p, k.label, today); }
    if (k.flow && !((t.p.flow || {})[k.flow] || {}).date) t.p.flow = Object.assign({}, t.p.flow, { [k.flow]: { date: r.date, memo: k.label } });
    /* 급여확인서의 품목과 적용구간: 유효기간이 남은 확인서이고 지금 것보다 앞서지 않을 때만 지금 정보로 쓴다 */
    let paper = ''; if (k.paper) { const was = t.p.equipCert, m = v0(r).marks || {}, on = Object.keys(m); if (!isDate(r.until) || r.until < today) paper = 'past'; else if (was && isDate(was.date) && was.date > r.date) paper = 'older'; else { t.p.equipCert = { date: r.date, from: isDate(r.from) ? r.from : '', until: r.until, limits: (r.v.limits || []).filter((x) => isDate(x.from) && isDate(x.to)), can: on.filter((x) => m[x] === 'can'), no: on.filter((x) => m[x] === 'no'), got: (r.v.got || []).map((g) => ({ name: String(g.name || '').slice(0, 30), code: String(g.code || '').slice(0, 30), id: g.id || '' })), docId: doc.id }; paper = 'now'; } }
    const box = { clientId: t.p.id, id: doc.id, file: doc.file, more: doc.more };
    return { act: t.old ? 'file' : 'new', box, info, paper, seal() { if (box.file) doc.file = box.file; if (box.more) doc.more = box.more; } };
  }
  LTC.docread = { staleOf, target, infoOf, apply, writer, KINDS, ETC, kindOf, read, split, person, flat, isDate };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
