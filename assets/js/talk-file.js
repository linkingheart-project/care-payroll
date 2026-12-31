/* 상담녹음 글(클로바노트, 휴대폰 녹음 앱에서 글로 바꾼 파일)을 읽는다: 파일 이름의 날짜·시각 → 그때의 방문 → 수급자, 대화 → 말한 사람 → 일지 항목.
   - 누구의 방문인지 하나로 정해지지 않으면 고르지 않고 비워 둔다. 저장은 사람이 확인하고 작성 창에서 한다
   - 한 말은 바꾸지 않는다. 끝맺음만 문장 틀(auto-duty.js)이 고친다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {}, p2 = (n) => String(n).padStart(2, '0'), WORKER = '사회복지사', WHO = ['수급자', '보호자', WORKER, '넣지 않음'];
  const okDate = (y, m, d) => { const x = new Date(Date.UTC(y, m - 1, d)); return y >= 2015 && y <= 2099 && x.getUTCMonth() === m - 1 && x.getUTCDate() === d ? `${y}-${p2(m)}-${p2(d)}` : ''; };
  const okTime = (h, m) => (h >= 0 && h < 24 && m >= 0 && m < 60 ? `${p2(h)}:${p2(m)}` : '');
  const half = (ap, h) => (/오후|pm/i.test(ap || '') && h < 12 ? h + 12 : /오전|am/i.test(ap || '') && h === 12 ? 0 : h);
  /* 글에서 날짜와 시각을 찾는다 → {date, time}. 해가 없으면 오늘까지의 가장 가까운 해로 본다 */
  function whenIn(text, today) {
    const s = String(text || '').replace(/[([]\s*(?:transcribed|converted|exported)[^)\]]*[)\]]?/gi, ' '); let date = '', time = '', rest = s, m;   // 글로 바꾼 때는 녹음한 때가 아니다
    const D = [[/(20\d{2})\s*(?:[.\-_/]|년)\s*(\d{1,2})\s*(?:[.\-_/]|월)\s*(\d{1,2})(?!\d)\s*(?:일|\.)?/, 0], [/(?:^|\D)(20\d{2})(\d{2})(\d{2})(?=\D|\d{4}(?:\d{2})?(?:\D|$)|$)/, 0], [/(?:^|\D)(\d{2})(\d{2})(\d{2})(?=[ _\-T]+\d{4}(?:\d{2})?(?:\D|$)|\D|$)/, 2000], [/(?:^|\D)(\d{1,2})월\s*(\d{1,2})일/, -1]];
    for (const [re, add] of D) { m = re.exec(s); if (!m) continue; if (add < 0) { const y = Number(String(today).slice(0, 4)), a = okDate(y, +m[1], +m[2]); date = a && a > today ? okDate(y - 1, +m[1], +m[2]) : a; } else date = okDate(+m[1] + add, +m[2], +m[3]); if (date) { rest = s.slice(m.index + m[0].length); break; } }
    if (!date) return { date: '', time: '' };
    if ((m = /(오전|오후|AM|PM)?\s*(\d{1,2})\s*시\s*(?:(\d{1,2})\s*분|(반))?/i.exec(rest))) time = okTime(half(m[1], +m[2]), m[4] ? 30 : +(m[3] || 0));
    if (!time && (m = /(오전|오후|AM|PM)?\s*(\d{1,2})\s*[:.\-_]\s*(\d{2})(?:[:.\-_]\d{2})?(?!\d)\s*(AM|PM)?/i.exec(rest))) time = okTime(half(m[1] || m[4], +m[2]), +m[3]);
    if (!time && (m = /^[^\d가-힣]{0,3}(\d{2})(\d{2})(?:\d{2})?(?!\d)/.exec(rest))) time = okTime(+m[1], +m[2]);
    return { date, time };
  }
  const stampOf = (t) => { const a = t.split(':').map(Number); return a.length === 3 ? a[0] * 3600 + a[1] * 60 + a[2] : a[0] * 60 + a[1]; };
  /* 대화를 말한 차례대로 → [{who, at 초, text}]. 클로바노트(이름과 시각이 한 줄, 말은 아래 줄), '이름: 말', '[00:12] 이름: 말', 자막(srt) */
  const TIME = '\\d{1,2}:\\d{2}(?::\\d{2})?', TALKER = '(?:참석자|화자|발화자|발언자|말한 ?사람|speaker)\\s?\\d{1,2}', NAME = TALKER + '|[가-힣]{2,5}(?:\\s?(?:님|씨|어르신|사회복지사|복지사|선생님|보호자|수급자))?(?:\\s?\\(.{1,8}\\))?|[A-Za-z][\\w ]{0,14}';
  function turns(text) {
    const L = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').replace(/^WEBVTT.*$/m, '').replace(/^(?:\d+\n)?\d{2}:(\d{2}:\d{2})[.,]\d{3} --> .*$/gm, '[$1]').split('\n').map((x) => x.trim()), out = []; let cur = null, named = false;
    const RUN = new RegExp(`^(${TALKER})\\s*[\\[(]?(${TIME})[\\])]?\\s+(.+)$`, 'i'), HEAD = new RegExp(`^(${NAME})\\s+\\[?\\(?(${TIME})\\)?\\]?$`, 'i'), HEAD2 = new RegExp(`^\\[?\\(?(${TIME})\\)?\\]?\\s+(${NAME})$`, 'i'), INLINE = new RegExp(`^(?:\\[?\\(?(${TIME})(?:[.,]\\d+)?\\)?\\]?\\s*)?(${NAME})\\s*(?:\\[?\\(?(${TIME})\\)?\\]?)?\\s*[:：]\\s*(.+)$`, 'i'), ONLY = new RegExp(`^(${TALKER})$`, 'i'), STAMP = new RegExp(`^\\[?\\(?(${TIME})\\)?\\]?\\s*(.*)$`);
    const start = (who, at, t) => { cur = { who: String(who || '').replace(/\s+/g, ' ').trim(), at: at ? stampOf(at) : null, text: t || '' }; out.push(cur); if (cur.who) named = true; };
    L.forEach((s) => { let m; if (!s) return;
      if ((m = HEAD.exec(s))) { start(m[1], m[2]); return; } if ((m = HEAD2.exec(s))) { start(m[2], m[1]); return; } if ((m = RUN.exec(s))) { start(m[1], m[2], m[3]); return; } if ((m = INLINE.exec(s)) && !/^(날짜|일시|장소|제목|작성자|참석자|시간|주제|요약|메모|파일|키워드)$/.test(m[2])) { start(m[2], m[1] || m[3], m[4]); return; } if ((m = ONLY.exec(s))) { start(m[1], ''); return; }
      if ((m = STAMP.exec(s))) { if (cur && !cur.text && !m[2]) { cur.at = stampOf(m[1]); return; } start(named && cur ? cur.who : '', m[1], m[2]); return; }
      if (!cur) start('', ''); cur.text = `${cur.text}${cur.text ? '\n' : ''}${s}`; });
    return out.filter((t) => /[가-힣]/.test(t.text) && !(named && !t.who));
  }
  const said = (list, who) => list.filter((t) => t.who === who).map((t) => t.text).join('\n');
  /* 말버릇으로 누구인지 어림한다. 사람이 고칠 수 있다 → {말한 사람: 수급자·보호자·사회복지사} */
  function rolesOf(list, data) {
    const names = Array.from(new Set(list.map((t) => t.who))), staff = (data.staff || []).map((s) => s.name), n = (s, re) => (s.match(re) || []).length, out = {};
    if (names.length === 1 && !names[0]) return { '': '' };
    const pt = names.map((w) => { const t = said(list, w), len = Math.max(1, t.length / 200); return { w, ask: (n(t, /\?|까요|나요|으세요|시죠|신가요/g) * 1.2 + n(t, /복지사|센터에서|방문했|말씀드|안내|기록해|확인해|신청해 드|알려 드|해 드릴|전달하/g) * 2) / len, kin: n(t, /어머니|아버지|엄마|아빠|시어머|시아버|장모|장인|우리 (?:영감|집사람)|모시고/g) / len }; });
    names.forEach((w) => { if (/복지사|상담사|센터장/.test(w) || staff.some((s) => s && w.replace(/\s/g, '').startsWith(s))) out[w] = WORKER; else if (/보호자/.test(w)) out[w] = '보호자'; else if (/수급자|어르신/.test(w)) out[w] = '수급자'; });
    if (!Object.values(out).includes(WORKER)) { const top = pt.filter((x) => !out[x.w]).sort((a, b) => b.ask - a.ask)[0]; if (top && top.ask > 0) out[top.w] = WORKER; }
    pt.forEach((x) => { if (!out[x.w]) out[x.w] = x.kin > 0.4 ? '보호자' : '수급자'; });
    return out;
  }
  /* ---------- 방문 찾기 ---------- */
  const toMin = (t) => { const m = /(\d{1,2}):(\d{2})/.exec(t || ''); return m ? +m[1] * 60 + +m[2] : null; }, live = (c, date) => !!c && (!c.end || c.end >= date);
  /* 그날의 방문 → [{clientId, staffId, start, src}] : 출장 일정, 이미 쓴 일지·상담 */
  function visitsOn(data, date) {
    const out = [], byId = Object.fromEntries((data.clients || []).map((c) => [c.id, c])), put = (v) => { const h = out.find((x) => x.clientId === v.clientId); if (h) { if (!h.start && v.start) h.start = v.start; if (!h.staffId) h.staffId = v.staffId; if (v.noteId) { h[v.key] = v.noteId; } return; } const w = Object.assign({}, v); if (v.noteId) w[v.key] = v.noteId; out.push(w); };
    ((data.trips || {}).plans || []).filter((p) => p.month === date.slice(0, 7)).forEach((p) => { const day = (p.visits.find((v) => Number(String(v.day).slice(-2)) === +date.slice(8)) || {}).day; if (day === undefined) return;
      let line = null; try { line = LTC.trip && LTC.trip.dayLine ? LTC.trip.dayLine(p, day, byId, data.trips) : null; } catch (e) { line = null; }
      p.visits.filter((v) => v.day === day).forEach((v) => { const s = line && (line.stops || []).find((x) => x.visit.id === v.id), at = v.start || (s && s.start !== null && s.start !== undefined ? okTime(Math.floor(s.start / 60), s.start % 60) : ''); put({ clientId: v.clientId, staffId: p.staffId, start: at, src: v.confirmedAt ? '확정한 방문' : '출장 일정' }); }); });
    (data.notes || []).filter((r) => r.date === date && (r.type === 'duty' || r.type === 'consult')).forEach((r) => put({ clientId: r.clientId, staffId: r.staffId, start: (/\d{1,2}:\d{2}/.exec(r.to || '') || [''])[0].padStart(5, '0').replace(/^0+$/, ''), src: r.type === 'duty' ? '이미 쓴 업무수행일지' : '이미 쓴 상담일지', noteId: r.id, key: r.type }));
    return out.filter((v) => byId[v.clientId]);
  }
  const callName = (t, name) => { const n = String(name || '').replace(/\s|\(.*\)/g, ''); return n.length >= 2 && (n.length > 2 ? t.replace(/\s/g, '').includes(n) : new RegExp(`${n}\\s?(?:님|씨|어르신|할머니|할아버지)`).test(t)); };
  /* 녹음 앱에 따라 이름의 시각이 시작한 때이기도 하고 끝낸 때이기도 하다. 둘 다 견주어 가까운 쪽을 쓴다(w.min 녹음 길이) */
  /* 파일이 누구의 어느 방문인지 → {pick 하나로 정해졌으면 그 방문, list 그날의 방문(가까운 차례), why, sure} */
  function match(data, w, fileName, text) {
    const list = w.date ? visitsOn(data, w.date) : [], at = toMin(w.time), all = (data.clients || []).filter((c) => live(c, w.date || '9999')), base = String(fileName || '').replace(/\.[^.]+$/, '');
    list.forEach((v) => { const s = toMin(v.start); v.gap = at === null || s === null ? null : Math.min(Math.abs(at - s), w.min ? Math.abs(at - w.min - s) : 1e4); }); list.sort((a, b) => (a.gap === null ? 9999 : a.gap) - (b.gap === null ? 9999 : b.gap));
    const of = (id) => list.find((v) => v.clientId === id) || { clientId: id, staffId: '', start: '', src: '' }, inFile = all.filter((c) => callName(base, c.name)), inText = all.filter((c) => callName(String(text || '').slice(0, 1500), c.name));
    const near = list.filter((v) => v.gap !== null && v.gap <= 30), byTime = near.length && (near.length === 1 || near[1].gap - near[0].gap >= 20) ? near[0] : null;
    if (inFile.length === 1) { const c = inFile[0]; if (byTime && byTime.clientId !== c.id) return { pick: null, list, sure: false, why: '파일 이름의 수급자와 그 시각의 방문이 다릅니다' }; return { pick: of(c.id), list, sure: true, why: byTime ? '파일 이름과 방문 시각이 맞음' : '파일 이름에 적힌 수급자' }; }
    if (inFile.length > 1) return { pick: null, list, sure: false, why: '파일 이름과 같은 이름의 수급자가 여럿입니다' };
    if (byTime) { const other = inText.length === 1 && inText[0].id !== byTime.clientId; return other ? { pick: null, list, sure: false, why: '대화 속 이름과 그 시각의 방문이 다릅니다' } : { pick: byTime, list, sure: true, why: `${byTime.start} 방문과 ${byTime.gap ? `${byTime.gap}분 차이` : '시각이 같음'}` }; }
    if (inText.length === 1) return { pick: of(inText[0].id), list, sure: false, why: '대화에 나온 이름으로 찾음' };
    return { pick: null, list, sure: false, why: !w.date ? '날짜를 찾지 못했습니다' : near.length > 1 ? '비슷한 시각의 방문이 둘 이상입니다' : list.length ? '시각이 맞는 방문이 없습니다' : '그날 잡힌 방문이 없습니다' };
  }
  /* ---------- 항목 나누기 ---------- */
  const KEY = [
    ['act', /잠을|잠이|잠은|잠도|(?:^|\s)잠 |수면|주무|자다가|밤에.*(?:깨|깬|돌아다|소리)|새벽에|우울|불안|배회|화를|화가|짜증|욕을|소리를 지|헛것|의심|외로|심심/], ['mind', /기억|깜빡|깜박|치매|날짜를|못 알아보|같은 (?:말|질문)|정신이|헷갈|길을 잃/],
    ['wc', /화장실|소변|대변|변비|설사|기저귀|요실금|실수를|변을|변기/], ['eat', /식사|밥을|밥은|밥도|밥 |식욕|입맛|반찬|드시|드세|먹어|먹는|먹고|삼키|식사량|국을|간식|체중|살이 (?:빠|찌)|몸무게|죽을|죽만|국물|물을 (?:자주|많이|잘|안)/],
    ['wash', /씻|목욕|세수|양치|머리를 감|이를 닦|틀니|손톱|발톱|피부|가려|욕창|상처/], ['walk', /외출|(?:^|\s)밖에(?:는|도)? ?(?:조금 |좀 |잘 |자주 )?(?:덜|안|못|나가|나갔)|(?:실내|집 ?안)에?서?.*움직|걷|걸어|걸으|걸음|지팡이|보행기|워커|휠체어|넘어|낙상|산책|계단|부축/], ['body', /무릎|허리|어깨|다리|팔이|손이|관절|통증|아프|아파|저리|저려|쑤시|쑤셔|일어나|일어서|힘이 (?:없|빠)|붓|부어|마비|어지러/],
    ['life', /청소|빨래|설거지|요리|장을 보|시장|병원|약을|약은|약도|복용|티비|텔레비전|운동|전화를|외출|경로당|교회|성당|취미/], ['home', /아들|아드님|딸|따님|며느리|며느님|사위|손주|손자|손녀|가족|자녀|이웃|혼자 (?:살|있|계)|같이 살|집에 (?:와|오)|집이|난방|보일러|문턱|이사/],
  ];
  const ASK = /[?？]$|까요$|(?:나|은가|는가|신가|던가)요$|으세요$|시죠$|습니까$/, WANT = /(?:더|추가로|늘려|새로|도) ?(?:받고 싶|했으면|하고 싶|이용하고)|(?:시간|횟수|요일)[을를]? ?(?:늘|바꾸|바꿔|추가|옮)|방문목욕|목욕차|주야간|단기보호/, BEG = /주세요|주셨으면|주시면|좋겠|부탁|바꿔 ?(?:주|달)|싶어요|싶습니다|싶다/, TOLD = /드릴게요|드리겠|드렸|하겠습니다|할게요|해 보세요|하셔야|하시면|조심하|주의하|신청하|전달하|안내|말씀드|챙겨|드세요|하세요|가져다|연락드/;
  const HELLO = /^(?:네+|예+|응+|어+|아+|음+|그래요?|맞아요?|맞습니다|그렇죠|그럼요|아니요?|아니에요|글쎄요?|안녕하세요|안녕하십니까|안녕히 (?:계세요|가세요)|감사합니다|고맙습니다|고마워요?|괜찮아요?|좋아요?|알겠습니다|알겠어요|들어오세요|앉으세요|수고하세요|수고하셨습니다|반갑습니다|그러세요|그렇군요|그러시구나|그러셨구나|다행이네요|잘 지내셨어요|어서 오세요)$/;
  const FILL = /^(?:(?:네|예|응|어|아|음|그|저기|저|뭐|이제|그냥|아니|그래서|그런데|근데|그러니까|그니까|있잖아요|막|좀|글쎄|아이고|에이)[\s,.]+)+/, cut = (s) => String(s || '').trim().replace(/[.!~…,\s]+$/, '');
  const sents = (t) => String(t || '').split(/\n|(?<=[.!?？…])\s+|(?<=(?:[가-힣]요|니다|니까|까요|구나|거든|잖아))[.,]?\s+(?=[가-힣])/).map((s) => cut(s).replace(FILL, '').trim()).filter(Boolean);
  /* 보호자가 높여 한 말의 끝을 문장 틀이 아는 꼴로: 깨세요 → 깨신다, 먹어요 → 먹는다 */
  const jo = (c, n) => String.fromCharCode(c.charCodeAt(0) - ((c.charCodeAt(0) - 0xac00) % 28) + n);   // 받침 바꾸기: 4 ㄴ
  const END = [[/(싶|좋|싫|많|적|같|낮|높|좁|넓|짧)(?:아|어)요$/, (m, a) => `${a}다`], [/(먹|입|씻|벗|앉|잡|참|잊|읽|닦|눕|찾|받|웃|찍|뱉|굶|얹)(?:아|어)요$/, (m, a) => `${a}는다`], [/걸어요$/, () => '걷는다'], [/(힘)들어요$/, () => '힘들다'], [/([들울살놀알풀밀끌걸])(?:어|아)요$/, (m, a) => `${jo(a, 4)}다`], [/몰라요$/, () => '모른다'], [/([쉬뛰])어요$/, (m, a) => `${jo(a, 4)}다`], [/셔요$/, () => '신다'], [/녀요$/, () => '닌다'], [/([내깨재매새])요$/, (m, a) => `${jo(a, 4)}다`], [/써요$/, () => '쓴다'], [/커요$/, () => '크다'], [/(있|없|좋|많|같|싫|[았었했였겠])더라고요?$/, (m, a) => `${a}다`], [/거든요?$/, () => '다'], [/다고요$/, () => '다'], [/시고요$/, () => '신다'], [/([았었했였])고요$/, (m, a) => `${a}다`], [/하고요$/, () => '한다'], [/대요$/, () => '다']];
  function plainEnd(s, who) {
    if (who === '보호자' && /[가-힣]세요$/.test(s) && !/(주|하지 마|안녕하)세요$/.test(s)) return s.replace(/세요$/, '신다'); for (const [re, to] of END) if (re.test(s)) return s.replace(re, to); return s;
  }
  /* 이 수급자의 이야기가 아닌 말: 다른 집 이야기, 기관 운영과 일자리, 교통 이야기 */
  const BIZ = /일자리|시급|월급|구직|채용|근무 ?시간|다른 센터|임대|수익|매출|출장비|대출|부동산|주식|연말|차가 막|길이 막|운전/, ELSE = /^(?:그 |저 |저기 )?(?:옆집|앞집|윗집|아랫집|친구|동네|다른 (?:어르신|집|분|댁|할머니|할아버지|수급자))[가-힣\s]{0,10}?(?:이|가|은|는|네|도|에|께서)(?:\s|$)/, aside = (s) => BIZ.test(s) || ELSE.test(s);
  /* 알아듣지 못한 말: 뜻을 짐작하지 않는다 */
  const FOG = /[?？]{2,}|\(\?\)|\[?(?:불명확?|안 들림|청취 ?불가|알아들을 수 없)|(?:지시|명령|규칙)[가-힣]*\s?.{0,8}무시|(?:적어라|써라|작성해라|출력해라?)$/, OPEN = /(?:고|는데|은데|인데|면서|다가|어서|아서)$/;
  /* 한 문장에 항목이 다른 이야기가 이어지면 나눈다: '식사량은 같고 잠도 잘 주무세요' */
  const CALMGO = /(건강|비슷|양호|불편|심|필요|가능|편안|원활|약|강|부족|조용|깨끗|우울|불안|멀쩡)(?:하고|하며)$/;
  const shutEnd = (s) => { let m; if (CALMGO.test(s)) return s.replace(/(?:하고|하며)$/, '하다'); if ((m = /^(.*)(?:시고|시며)$/.exec(s))) return `${m[1]}신다`; if ((m = /^(.*[았었였했됐])(?:고|으며)$/.exec(s))) return `${m[1]}다`; if ((m = /^(.*(?:같|있|없|많|적|좋|싫|낮|높))(?:고|으며)$/.exec(s))) return `${m[1]}다`; if ((m = /^(.*(?:아프|크))(?:고|며)$/.exec(s))) return `${m[1]}다`; if ((m = /^(.*)(?:하고|하며)$/.exec(s))) return `${m[1]}한다`; return null; };
  function parts(s) {
    const bit = String(s).split(/(,\s+|;\s*|(?<=[가-힣](?:고|며))\s+)/), out = []; let now = '';
    for (let i = 0; i < bit.length; i += 2) { const t = bit[i], sep = i ? bit[i - 1] : '', a = itemOf(now), b = itemOf(t); if (now && a && b && a !== b) { const e = /[,;]/.test(sep) ? now : shutEnd(now); if (e) { out.push(e); now = t; continue; } } now += sep + t; }
    out.push(now); return out.map((t) => t.trim()).filter(Boolean);
  }
  /* 짧은 대답에는 물은 말의 주제를 붙인다: '화장실은 혼자 가세요?' → '화장실은 혼자 다닌다' */
  const aboutOf = (ask, t) => { const m = /^((?:[가-힣]+\s)?[가-힣]+(?:은|는))\s/.exec(ask || ''); return m && !/요즘|요새|오늘|어제|어르신|지금|혹시|그동안|지난|이번|어머니|아버님|님은|저는/.test(m[1]) && !/^(?:[가-힣]+\s)?[가-힣]+(?:은|는|이|가|을|를|도)\s/.test(t) ? `${m[1]} ${t}` : t; };
  /* 담당자가 안내한 말: 안내해 드릴게요 → 안내해 드리기로 함, 조심하세요 → 조심하시도록 안내함 */
  const HINT = /^(.*[가-힣]시)는 ?(?:게|것이|것도|건) ?(?:어떨까요|어떠세요|어떠신가요|어때요|좋을 것 같(?:아요|습니다)|좋겠(?:어요|습니다))\??$/;
  const toldEnd = (t) => { const h = HINT.exec(t); if (h) return `${h[1]}기를 권함`; const s = t.replace(/^(?:제가|저희가|제가요)\s+/, '').replace(/\s(?:제가|저희가)\s/, ' '); return s.replace(/드(?:릴게요|릴께요|리겠습니다|리겠어요)$/, '드리기로 함').replace(/(?:할게요|할께요|하겠습니다|하겠어요)$/, '하기로 함').replace(/(?:하셔야 (?:돼요|해요|합니다|됩니다)|하시면 (?:돼요|됩니다)|하세요|하십시오)$/, '하시도록 안내함').replace(/(드|보|챙기|주무)세요$/, '$1시도록 안내함'); };
  const itemOf = (s) => { let best = '', at = 1e9; KEY.forEach(([id, re]) => { const m = re.exec(s); if (m && m.index < at) { best = id; at = m.index; } }); return best; };
  /* 말 → {pieces [{line, item, by, text, ask}], left [{who, text}]}. item: 상태 항목 9가지, client·keeper(부탁), told(안내·조치), want(새로 바라는 급여) */
  function sort(list, roles) {
    const pieces = [], left = []; let topic = '', asked = '', age = 0;
    list.forEach((t) => { const who = roles[t.who] || '';
      sents(t.text).flatMap((s) => (who === WORKER ? [s] : parts(s))).forEach((s) => {
        if (who === '넣지 않음' || /안녕(?:하세요|하십니까|하셨어요|히)|(?:센터|기관)에서 (?:나온|온|왔)/.test(s)) return; if (aside(s)) { if (who !== WORKER) { topic = ''; left.push({ by: who || '수급자', text: s, ask: '', at: t.at }); } return; } if (FOG.test(s)) { left.push({ by: who || '수급자', text: s, ask: '', at: t.at, fog: true }); return; }
        if (who === WORKER && HINT.test(s)) { pieces.push({ item: 'told', by: '본 것', text: toldEnd(s), ask: '', at: t.at }); topic = ''; return; }
        const q = ASK.test(s) || /\?$/.test(s);
        if (who === WORKER || (!who && q)) { if (q) { topic = itemOf(s) || ''; asked = s; age = 0; } else if (who === WORKER && TOLD.test(s) && s.length >= 8 && !HELLO.test(s)) { pieces.push({ item: 'told', by: '본 것', text: toldEnd(s), ask: '', at: t.at }); topic = ''; } return; }
        if (HELLO.test(s) || s.replace(/\s/g, '').length < 4) return;
        const own = itemOf(s), by = who || '수급자', text = plainEnd(s, by);
        if (WANT.test(s) && (BEG.test(s) || /받고 싶|늘려|추가/.test(s))) { pieces.push({ item: 'want', by, text, ask: '', at: t.at }); return; } if (BEG.test(s) && !q) { pieces.push({ item: by === '보호자' ? 'keeper' : 'client', by, text, ask: '', at: t.at }); return; }
        if (q) { left.push({ by, text: s, ask: '', at: t.at }); return; }
        const lone = !own && topic, vague = lone && OPEN.test(s), item = own || (lone && !vague && (age += 1) <= 3 ? topic : ''); if (item) pieces.push({ item, by, text: own ? text : aboutOf(asked, text), ask: own ? '' : asked, at: t.at }); else if (vague || s.replace(/\s/g, '').length >= 8) left.push({ by, text, ask: vague ? asked : '', at: t.at, fog: vague || undefined });   // 묻는 말에 이어 답한 몇 마디까지만 그 항목으로 본다
      }); });
    const key = (p) => `${p.by}|${p.text.replace(/\s/g, '')}`, seen = new Set(), once = (l) => l.filter((p) => !seen.has(key(p)) && seen.add(key(p))); return { pieces: once(pieces), left: once(left) };
  }
  /* 선택한 수급자의 녹음인지: 이름이 나오면 same, 다른 수급자 이름만 나오면 other, 아무 이름도 없으면 none. 이름을 찾았다고 다른 사람의 기록을 열지는 않는다 */
  function owner(data, clientId, fileName, text) {
    const all = (data.clients || []), me = all.find((c) => c.id === clientId), base = String(fileName || '').replace(/\.[^.]+$/, ''), head = String(text || '').slice(0, 1500); if (!me) return { state: 'none', where: '', name: '' };
    const inFile = all.filter((c) => callName(base, c.name)), inText = all.filter((c) => callName(head, c.name)), mine = (l) => l.some((c) => c.id === clientId);
    if (inFile.length && !mine(inFile)) return { state: 'other', where: '파일 이름', name: inFile[0].name }; if (mine(inFile) || mine(inText)) return { state: 'same', where: '', name: me.name }; if (inText.length) return { state: 'other', where: '대화', name: inText[0].name }; return { state: 'none', where: '', name: '' };
  }
  /* 방문 전에 가도 되는지만 물은 통화인지 */
  const callOnly = (list, pieces) => { const t = list.map((x) => x.text).join(' '), ST = ['client', 'keeper', 'told', 'etc']; return /(?:방문|찾아뵈|찾아봬|들러|가도|갈게|출발).{0,14}(?:될까|돼요|되나|괜찮|할게|드릴게|하려고|드려도|뵐게)|댁에 계(?:세|신|시)|집에 계(?:세|신|시)/.test(t) && list.length <= 14 && t.replace(/\s/g, '').length < 420 && !pieces.some((p) => p.item && !ST.includes(p.item)); };
  /* 부탁한 말인지, 새로 바라는 급여인지 */
  const wishOf = (s) => (WANT.test(s) && (BEG.test(s) || /받고 싶|늘려|추가/.test(s)) ? 'want' : BEG.test(s) || /달라고/.test(s) ? 'beg' : '');
  const broken = (t) => { const s = String(t || ''), bad = (s.match(/[\uFFFD\u0000]/g) || []).length; return !!s.trim() && (bad > 2 || !/[가-힣]/.test(s)); };
  const looks = (name, text) => /\.(srt|vtt)$/i.test(name) || turns(text).filter((t) => t.who).length >= 4 || (/녹음|음성|통화|voice|record|clova|클로바|노트/i.test(name) && /\.(txt|docx)$/i.test(name));
  const lengthOf = (list) => { const l = list.map((t) => t.at).filter((x) => x !== null); return l.length ? Math.max(1, Math.round((l[l.length - 1] + 20) / 60)) : 0; };
  const endOf = (time, min) => { const s = toMin(time); return s === null || !min ? '' : okTime(Math.floor(Math.min(1439, s + min) / 60), Math.min(1439, s + min) % 60); };
  LTC.talkFile = { WHO, WORKER, whenIn, turns, rolesOf, visitsOn, match, sort, looks, lengthOf, endOf, itemOf, plainEnd, toldEnd, parts, owner, callOnly, wishOf, broken, FOG };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
