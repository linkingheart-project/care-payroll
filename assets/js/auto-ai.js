/* 자동작성의 메모 나누기: 통째로 적은 메모를 지피티가 항목별로 나눈다. 글은 여전히 정해 둔 문장 틀로 만든다
   - 이름·번호·주소는 이 화면에서 먼저 가리고 보낸다. 지피티가 돌려준 말은 메모에 있던 말인지 하나씩 견주고, 어긋나면 메모에 적은 그대로 쓴다
   - 한 번 나눈 메모는 저장해 두고 다시 쓴다. 같은 메모면 늘 같은 결과가 나온다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {}, A = LTC.autoDuty, KEEP = 30, VER = 1;
  const cut = (t) => String(t || '').trim().replace(/[.!~\s]+$/, ''), rx = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const HONOR = '(?:\\s?(?:님|씨|어르신|할머니|할아버지|요양보호사|보호사|사회복지사|복지사|선생님?|센터장))';
  const SUR = '[김이박최정강조윤장임한오서신권황안송류유전홍고문양손배백허남심노하곽성차주우구민진지엄채원천방공현함변염여추도소석선설마길연위표명기반왕금옥육인맹제모탁국어은편용]';
  const KIN = /^(이웃|이모|고모|손주|손녀|손자|주치|담당|보호|우리|주간|주말|지난|오전|오후|어머|아버|사모|형수|제수|며느|사돈|동네|노인|원장|기사|간호|의사|선생|방문|여자|남자|모든|다른|아드|따|자녀|장모|장인|시어|친정|요양|가족|사회|수급|환우|주인|이장|통장|반장|조카|부부|부인|남편)/;
  /* 가리기 → {text, hits: [[이름, 개수]]} */
  function mask(text, data, client) {
    let t = String(text || ''); const n = {}, hit = (k) => { n[k] = (n[k] || 0) + 1; }, sub = (re, to, k) => { t = t.replace(re, (...m) => { hit(k); return typeof to === 'function' ? to(...m) : to; }); }, d = data || {}, c = client || {};
    sub(/\d{6}\s*-\s*[1-8]\d{6}/g, '[번호]', '주민등록번호'); sub(/L\s*\d{10}(?:-\d{3})?(?:\s*\(\d{3}\))?/gi, '[번호]', '인정번호'); sub(/(?:\+82[-.\s]?|0)\d{1,2}[-.\s]?\d{3,4}[-.\s]?\d{4}(?!\d)/g, '[전화]', '전화번호'); sub(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[메일]', '메일 주소'); sub(/\d{2,6}-\d{2,6}-\d{2,7}(?:-\d+)?/g, '[번호]', '번호');
    sub(/19[0-6]\d\s*(?:[.\-/]\s*\d{1,2}\s*[.\-/]\s*\d{1,2}|년\s*\d{1,2}월\s*\d{1,2}일|년\s?생)/g, '[생년월일]', '생년월일');
    const home = [c.addr, c.guardianAddr].concat((c.contacts || []).map((x) => x && x.addr)).filter((x) => typeof x === 'string' && x.trim().length > 5); home.forEach((h) => sub(new RegExp(rx(h.trim()).replace(/\s+/g, '\\s*'), 'g'), '[주소]', '주소'));
    sub(/(?:[가-힣]+(?:시|도|군|구)\s+)*(?:[가-힣\d]+(?:읍|면|동|리)\s+)?[가-힣\d]*[가-힣](?:대로|로|길)\s?\d+(?:-\d+)?(?:번길\s?\d+(?:-\d+)?)?(?=\s|,|$|\)|에|의|입|번지)(?!\s?(?:번 |회|시간|분|일|주|개|명))/g, '[주소]', '주소'); sub(/\d{1,4}동\s?\d{2,4}호/g, '[주소]', '주소');
    const seen = new Set(), who = [], add = (name, to) => { const s = String(name || '').replace(/\s|\(.*\)/g, ''); if (/^[가-힣]{2,5}$/.test(s) && !seen.has(s)) { seen.add(s); who.push([s, to]); } };
    add(c.name, '수급자'); add(c.guardian, '보호자'); (c.contacts || []).forEach((x) => add(x && x.name, '보호자')); (d.staff || []).forEach((s) => add(s && s.name, s && s.job === 'social' ? '사회복지사' : s && s.job === 'director' ? '센터장' : '요양보호사')); (d.clients || []).forEach((x) => { if (x && x.id !== c.id) { add(x.name, '다른 수급자'); add(x.guardian, '다른 보호자'); } });
    who.sort((a, b) => b[0].length - a[0].length).forEach(([s, to]) => { sub(new RegExp(`${s.split('').join('\\s?')}${s.length > 2 ? HONOR + '?' : `(?:${HONOR}|(?=\\s|,|$|이|가|은|는|의|께))`}`, 'g'), to, '이름'); });   // 두 글자 이름은 낱말과 헷갈려 부르는 말이 붙은 때만
    who.filter(([s]) => s.length === 3).forEach(([s, to]) => sub(new RegExp(`${s.slice(1)}(?:이)?${HONOR}`, 'g'), to, '이름'));
    t = t.replace(new RegExp(`(^|[\\s,(])(${SUR}[가-힣]{2})(${HONOR})`, 'g'), (m, a, b, h) => { if (KIN.test(b)) return m; hit('이름'); return `${a}[이름]${/보호사/.test(h) ? ' 요양보호사' : /복지사/.test(h) ? ' 사회복지사' : ''}`; });
    return { text: t, hits: Object.entries(n) };
  }
  /* 메모를 한 줄에 한 이야기씩 */
  const lines = (t) => String(t || '').split(/\n|(?<=[가-힣)\]])[.!?](?=\s|$)/).map((s) => cut(s).replace(/^[\s\-·•*▪◦○●□■\d]+[.)]\s*|^[-·•*▪◦○●□■]\s*/, '')).filter((s) => /[가-힣]/.test(s)).flatMap((s) => (s.length <= 380 ? [s] : s.match(/.{1,380}/g)));
  /* '~다고 하십니다'처럼 전하는 꼬리를 뗀다. 전하는 말은 문장 틀이 붙인다 */
  const TOLD = '(?:하|말씀하|얘기하|이야기하|말)?(?:십니다|셨습니다|였습니다|셨음|심|심다)|(?:말|얘기|이야기)?(?:합니다|했습니다|함|했음|한다|하네요)|하심|하셨음|말씀함';
  const TAIL = new RegExp(`^(.*[가-힣])고\\s?(?:${TOLD})$`), untold = (t) => { const s = cut(t), m = TAIL.exec(s); if (!m) return s; const b = m[1]; if (/달라$/.test(b)) return `${b.replace(/\s?달라$/, '')} 주세요`; return /[가-힣]다$/.test(b) ? b : s; };
  /* 돌려준 말이 메모에 있던 말인지: 숫자는 모두 같고, 낱말은 앞 글자가 메모에 있어야 하고, '못·안·없'이 사라지거나 생기지 않아야 한다 */
  const NO = /못|않|없|안\s|아니|안(?=하|먹|드|씻|가|오|되|돼|자|주)/, digits = (s) => (s.match(/\d+/g) || []).sort().join(), VERB = /(니다|다|고|며|서|면|지|는|은|을|던|게|도록|요|음|함|심)$/, FREE = /^(있|없|하|합|됩|되|않|못)/;
  function honest(list, src) {
    const all = list.map((p) => p.text).join(' '), flat = src.replace(/\s/g, '');
    if (!list.every((p) => cut(p.text) && p.text.length <= src.length * 1.6 + 12)) return false; if (digits(src) !== digits(all)) return false; if (NO.test(src) !== NO.test(all)) return false;
    return all.split(/[\s,.()"'·]+/).filter(Boolean).every((w) => flat.includes(w.slice(0, 2)) || (VERB.test(w) && (flat.includes(w[0]) || FREE.test(w))));
  }
  const MOVED = /줄|늘|나빠|심해|심하|악화|저하|좋아|나아|호전|덜|더|전보다|예전|요즘|자주|어려워|힘들어|못하게|수월|비슷|그대로|여전|똑같|유지|변화|변함/;
  /* 지피티가 나눈 것을 검사해 쓸 것과 넣지 못한 줄로 가른다. src: 가린 메모의 줄 */
  function settle(src, pieces, items) {
    const out = [], left = []; let raw = 0;
    src.forEach((s, i) => {
      let l = (pieces || []).filter((p) => p && p.line === i + 1 && items.includes(p.item) && typeof p.text === 'string').map((p) => ({ item: p.item, by: ['수급자', '보호자'].includes(p.by) ? p.by : '본 것', trend: MOVED.test(s) ? { 유지: 0, 악화: 1, 호전: 2 }[p.trend] : undefined, text: untold(p.text) }));
      l = l.filter((p, k) => l.findIndex((q) => q.item === p.item && q.text === p.text) === k); if (!l.length) { left.push(s); return; }
      if (!honest(l, s)) { raw += 1; const said = /^(?:보호자|수급자|어르신|따님|아드님|딸|아들|배우자|며느리)[가-힣]*\s?(?:말로는|말씀으로는|말씀에|말에)[가-힣\s]*?[,\s]/; l = [{ item: l[0].item, by: l[0].by, trend: l[0].trend, text: untold(l[0].by === '본 것' ? s : s.replace(said, '').replace(/\((?:어르신|수급자|보호자|본인)\)/g, '')) }]; }
      out.push(...l);
    });
    return { pieces: out, left, raw };
  }
  /* 한 칸에 모으기. 말한 사람이 섞이면 누가 한 말인지 글에 적어 둔다. m: 이미 적은 메모 {by, t} */
  function merge(m, list) {
    const l = (m && cut(m.t) ? [{ by: m.by || '본 것', text: m.t.trim() }] : []).concat(list).filter((p, i, a) => a.findIndex((q) => q.text === p.text && q.by === p.by) === i); if (!l.length) return { by: '본 것', t: '' };
    if (l.every((p) => p.by === l[0].by)) return { by: l[0].by, t: l.map((p) => p.text).join('\n') };
    return { by: '본 것', t: l.map((p) => (p.by === '본 것' ? A.seen(p.text) : A.heard(p.by, p.text))).join('\n') };
  }
  const group = (pieces) => { const g = {}; pieces.forEach((p) => { (g[p.item] = g[p.item] || []).push(p); }); return g; };
  const say = (l) => l.map((p) => (p.by === '본 것' ? A.seen(p.text) : A.heard(p.by, p.text))).join('\n'), join = (a, b) => [String(a || '').trim(), b].filter(Boolean).join('\n');
  const IT = A.ITEMS.map((it) => it.id), ITEMS = { duty: IT.concat('client', 'keeper', 'told', 'want', 'etc'), review: IT.concat('want', 'etc'), need: [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `z${n}`) };
  const NAME = Object.assign(Object.fromEntries(A.ITEMS.map((it) => [it.id, it.name])), { client: '수급자가 한 말', keeper: '보호자가 한 말', told: '안내하고 조치한 것', want: '새로 바라는 급여', etc: '종합의견' });
  /* 고를 것(S)에 넣는다 → 넣은 항목 이름들 */
  const FILL = {
    duty(S, g) {
      const talk = (k, l) => { S.talk[k] = join(S.talk[k], l.map((p) => p.text).join('\n')); };
      IT.forEach((id) => { if (!g[id]) return; S.memo[id] = merge(S.memo[id], g[id]); const t = g[id].map((p) => p.trend).filter((x) => x !== undefined); if (t.length) S.trend[id] = String(t.includes(1) ? 1 : t.includes(2) ? 2 : 0); if (S.open) S.open[id] = true; });
      (g.client || []).concat(g.keeper || [], g.want || []).forEach((p) => talk(p.by === '보호자' ? 'keeper' : 'client', [p])); if (g.told) talk('told', g.told); if (g.want) S.want = true; if (g.etc) S.etc = join(S.etc, say(g.etc));
    },
    review(S, g) {
      IT.forEach((id) => { if (!g[id]) return; const t = g[id].map((p) => p.trend).filter((x) => x !== undefined); if (!t.some((x) => x > 0)) { S.etc = join(S.etc, say(g[id])); return; } S.trend[id] = String(t.includes(1) ? 1 : 2); const m = merge(S.memo[id], g[id]); S.memo[id] = { by: m.by, t: m.t.replace(/\n/g, m.by === '본 것' ? ' ' : '. ') }; });
      if (g.want) { S.want = true; S.etc = join(S.etc, say(g.want)); } if (g.etc) S.etc = join(S.etc, say(g.etc));
    },
    need(S, g) { const TO = { '본 것': 'seen', 수급자: 'client', 보호자: 'keeper' }, BACK = { seen: '본 것', client: '수급자', keeper: '보호자' }; Object.keys(g).forEach((z) => { const n = z.slice(1), was = S.memo[n], m = merge(was && { by: BACK[was.by], t: was.t }, g[z]); S.memo[n] = { by: TO[m.by], t: m.t }; }); },
  };
  /* 이름을 가리고 나면 어긋나는 조사: 수급자은 → 수급자는. 맨 앞의 '수급자는'은 글에 되풀이되어 뗀다 */
  const fixJosa = (t) => String(t || '').replace(/(수급자|보호자|사회복지사|요양보호사)(은|이|을|과)(?=\s|$)/g, (m, w, j) => w + { 은: '는', 이: '가', 을: '를', 과: '와' }[j]);
  const KINW = '보호자|따님|아드님|며느님|사위분|딸|아들|며느리|사위|배우자|남편|아내|자녀|가족', SAIDBY = new RegExp(`^(${KINW}|수급자|어르신|본인)(?:분|님)?(?:께서|이|가|은|는)?\\s?(?:말로는|말씀으로는|말씀에|말에|말로|에 따르면|에게 들으니)[\\s,]*`), QUOTE = /(?:다|라|자)고\s?(?:함|하심|하셨음|말함|말씀하심|했음|합니다|했습니다|하십니다|하셨습니다|하네요|하시네요|한다)$/;
  const DID = /(?:안내|설명|전달|권유|권고|당부|연락|조치|신청|상의|협의)(?:해 ?드림|드림|함|하였음|했음|해 줌|해드렸음|합니다|했습니다|하였습니다|드렸습니다)?$|(?:권|알려 드리|일러 드리)함$|[가-힣] ?드(?:림|렸음|렸습니다|립니다)$/;
  const NOUN = /(비슷|동일|양호|불량|원활|건강|무난|감소|증가|유지|사용|이용|복용|착용|거부|호소|악화|호전|외출|식사|안정|불편|필요)$/, noun = (s) => (/그대로$/.test(s) ? `${s}임` : NOUN.test(s) ? `${s}함` : s), ALLSAME = /(?:전반|전체|대체)적|전체로|특별한|특이\s?사항|별다른/;
  /* 지피티를 쓰지 않을 때: 화면 안의 낱말로 나눈다. 알 수 없는 줄은 종합의견에 두고, 뜻을 알기 어려운 줄은 넣지 않는다 */
  function local(src) {
    const T = LTC.talkFile || {}, out = [], fog = [], item = (s) => (T.itemOf && T.itemOf(s)) || A.guess(s);
    src.forEach((s0, i) => {
      if (T.FOG && T.FOG.test(s0)) { fog.push(s0); return; } if (DID.test(s0) && !QUOTE.test(s0)) { out.push({ line: i + 1, item: 'told', by: '본 것', text: s0 }); return; }
      let by = '본 것', s = s0, m; if ((m = SAIDBY.exec(s))) { by = /수급자|어르신|본인/.test(m[1]) ? '수급자' : '보호자'; s = s.slice(m[0].length); } if ((m = /\s?\((어르신|수급자|본인|보호자|따님|아드님|딸|아들|배우자|며느리)\)$/.exec(s))) { by = /수급자|어르신|본인/.test(m[1]) ? '수급자' : '보호자'; s = s.slice(0, m.index); }
      if (QUOTE.test(s) || /달라고\s?하/.test(s)) { if (by === '본 것') { const k = new RegExp(`^(보호자|수급자|어르신|본인)(?:분|님)?(?:께서|이|가|은|는)\\s`).exec(s); if (k) { by = k[1] === '보호자' ? '보호자' : '수급자'; s = s.slice(k[0].length); } } if (by !== '본 것') s = untold(s); } if (/[가-힣]다\s(?:하심|하셨음|함|했음)$/.test(s)) s = s.replace(/다\s(하심|하셨음|함|했음)$/, by === '본 것' ? '다고 $1' : '다'); if (/[가-힣]대요$/.test(s)) s = s.replace(/대요$/, by === '본 것' ? '다고 함' : '다'); s = s.replace(/^(?:수급자|어르신)(?:분|님)?(?:께서|께서는|은|는|이|가)\s+/, '');
      const wish = T.wishOf ? T.wishOf(s) : ''; if (wish) { out.push({ line: i + 1, item: wish === 'want' ? 'want' : by === '보호자' ? 'keeper' : 'client', by: by === '본 것' && !/(?:함|하심|하셨음)$/.test(s) ? '수급자' : by, text: s }); return; }
      (T.parts ? T.parts(s) : [s]).forEach((p) => { const t = noun(cut(p)), id = ALLSAME.test(t) && A.trendOf(t) === 0 && !item(t.replace(/(?:전반|전체|대체)적(?:으로|인)?/, '')) ? 'etc' : item(t); if (!id && /(?:고|는데|은데|인데|면서)$/.test(t)) { fog.push(t); return; } out.push({ line: i + 1, item: id || 'etc', by, text: t, trend: id && id !== 'etc' ? A.trendOf(t, id) : undefined }); });
    });
    return { pieces: out, fog };
  }
  /* 전반적으로 그대로라는 한마디를 항목마다 유지로 퍼뜨리지 않는다 */
  function tame(src, pieces) {
    const T = LTC.talkFile || {}, wide = (s) => ALLSAME.test(s) && A.trendOf(s) === 0 && !(T.itemOf && T.itemOf(s)), seen = new Set(); return (pieces || []).flatMap((p) => { const s = p && src[p.line - 1]; if (!s || !wide(s)) return [p]; if (seen.has(p.line)) return []; seen.add(p.line); return [Object.assign({}, p, { item: 'etc', trend: '없음', text: s })]; });
  }
  const hash = (s) => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i += 1) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
  const keyOf = (kind, src) => `m${VER}${hash(`${kind}\n${src.join('\n')}`)}`;
  LTC.autoAI = { local, tame, fixJosa, mask, lines, untold, honest, settle, merge, group, FILL, ITEMS, NAME, keyOf };
  if (typeof document === 'undefined') { if (typeof module === 'object') module.exports = LTC; return; }

  /* ---------- 화면 ---------- */
  const { store } = LTC, { esc, toast } = LTC.ui, ready = () => { const c = LTC.cloud; return !!(c && c.memo && c.state && c.state.on && !c.state.member && !store.data.sample && !root.LTC_PRACTICE_ON); };
  const EX = { duty: '예) 식사량이 반 공기로 줄었음\n보호자 말로는 밤에 두 번 깬다고 함\n지팡이 짚고 마당까지 걸으심, 지난달과 비슷', review: '예) 밤에 화장실 가다 자주 휘청거리심\n식사는 전보다 잘 드심', need: '예) 무릎이 아파 오래 서 있기 힘들다고 하심\n딸이 저녁마다 전화한다고 함' };
  /* 로그인한 때에만 나온다. 지피티 없이도 아래 칸에 직접 적으면 글은 똑같이 만들어진다 */
  function box(S, kind) {
    if (!ready()) return ''; const x = S.ai = S.ai || { t: '' }, r = x.r;
    return `<section class="au-i au-ai" data-ai="${kind}"><h3>메모 한 번에 넣기 <small>통째로 적은 메모를 지피티가 아래 항목에 나눠 넣습니다</small></h3><textarea rows="3" data-ai-t aria-label="나눌 메모" placeholder="${esc(EX[kind])}">${esc(x.t)}</textarea>
      <div class="au-aib"><button type="button" class="btn main" data-ai-go${x.busy ? ' disabled' : ''}>${x.busy ? '나누는 중' : '나눠 넣기'}</button><span>이름·번호·주소는 가리고 보냅니다.</span><button type="button" class="link" data-ai-see>${x.see ? '보낼 글 닫기' : '보낼 글 보기'}</button></div>
      <div data-ai-pre${x.see ? '' : ' hidden'}></div>${r ? `<p class="au-ok" role="status">${esc(r.names.join(', '))}에 ${r.n}가지를 넣었습니다. 아래에서 확인하고 고치세요.${r.raw ? ` ${r.raw}줄은 메모에 적은 말 그대로 넣었습니다.` : ''}${r.want ? ' 새로 바라는 급여의 이름을 적어 주세요.' : ''}</p>${r.left.length ? `<div class="au-ask"><h3>넣지 못한 줄 ${r.left.length}개</h3><ul>${r.left.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></div>` : ''}` : ''}</section>`;
  }
  /* 처음 한 번: 보내는 것과 동의서 문구를 확인한다 */
  function agree(what) {
    const key = what === 'talk' ? 'aiTalk' : 'aiOk'; if ((store.data.org || {})[key]) return Promise.resolve(true);
    return new Promise((ok) => {
      const d = document.createElement('dialog'); d.className = 'ask'; d.id = 'au-agree'; d.setAttribute('aria-labelledby', 'aa-t'); let yes = false;
      d.innerHTML = `<form method="dialog"><div class="body"><h2 id="aa-t">지피티에 보내기 전에 확인해 주세요</h2><p>${what === 'talk' ? '상담 대화에는 건강 상태가 들어 있습니다. 화면에 나온 말만 오픈AI(미국 회사)로 보냅니다.' : '메모에는 건강 상태가 들어 있습니다. 적은 메모만 오픈AI(미국 회사)로 보냅니다.'}</p><ul><li>가리는 것: 이름, 전화번호, 주소, 인정번호, 주민등록번호, 생년월일</li><li>보내지 않는 것: 수급자 정보, 급여 자료, 지난 기록, 올린 파일</li><li>오픈AI 안내: 보낸 글을 학습에 쓰지 않으며, 점검 기록에 최대 30일 남을 수 있음</li></ul><label class="ck"><input type="checkbox" id="aa-c"> 수급자 동의서에 ‘외부 AI에 처리를 맡김’ 내용이 있는 것을 확인했습니다</label></div><div class="foot"><button type="submit" class="btn main" id="aa-ok" disabled>확인하고 쓰기</button><button type="button" class="btn" id="aa-no">닫기</button></div></form>`;
      d.addEventListener('change', () => { d.querySelector('#aa-ok').disabled = !d.querySelector('#aa-c').checked; }); d.addEventListener('submit', () => { if (!d.querySelector('#aa-c').checked) return; yes = true; }); d.querySelector('#aa-no').addEventListener('click', () => d.close());
      d.addEventListener('close', () => { d.remove(); if (yes) { store.data.org[key] = { at: new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10), v: 1 }; store.save(); } ok(yes); }); document.body.appendChild(d); d.showModal();
    });
  }
  /* 같은 글은 나눠 둔 것을 다시 쓴다 */
  async function fetched(kind, src, at) {
    const id = keyOf(kind, src), kept = (store.data.aiMemos || []).find((q) => q.id === id); let pieces = kept && kept.pieces;
    if (!pieces) { pieces = (await LTC.cloud.memo({ action: 'split', kind, lines: src, agreed: at })).pieces; if (!Array.isArray(pieces)) throw Error('지피티의 답을 읽지 못했습니다. 다시 해 주세요.'); store.data.aiMemos = [{ id, at: new Date().toISOString(), pieces }].concat(store.data.aiMemos || []).slice(0, KEEP); store.save(); }
    return pieces;
  }
  /* 상담녹음에서 고른 말을 다시 나눈다. 말한 사람은 녹음 글에 나온 대로 둔다. rows [{by, text, item}] → 새 rows */
  async function talk(rows, client) {
    const list = rows.filter((r) => String(r.text || '').trim()), src = list.map((r) => cut(mask(r.text, store.data, client).text).replace(/\n+/g, ' ').slice(0, 380)); if (!src.length) { toast('나눌 말이 없습니다.'); return false; } if (!await agree('talk')) return false;
    let pieces = []; for (let i = 0; i < src.length; i += 60) pieces.push(...(await fetched('duty', src.slice(i, i + 60), store.data.org.aiTalk.at)).filter((p) => p && p.line >= 1 && p.line <= 60).map((p) => Object.assign({}, p, { line: p.line + i }))); pieces = tame(src, pieces);
    return src.flatMap((s, i) => { const got = settle([s], pieces.filter((p) => p && p.line === i + 1).map((p) => Object.assign({}, p, { line: 1 })), ITEMS.duty).pieces, r = list[i]; return got.length ? got.map((p) => ({ item: r.item === 'told' && p.item !== 'told' ? 'told' : p.item === 'client' && r.by === '보호자' ? 'keeper' : p.item === 'keeper' && r.by === '수급자' ? 'client' : p.item, by: r.by, text: r.item === 'told' ? r.text : p.text, ask: r.ask || '', at: r.at })) : [Object.assign({}, r, { item: '' })]; });
  }
  /* 업무수행일지의 메모 → {pieces, left 넣지 못한 줄, fog, how: 'ai'·'word', note}. 지피티를 쓸 수 없거나 닿지 못하면 화면 안의 낱말로 나눈다 */
  async function sorted(text, client) {
    const own = lines(text), word = (note) => Object.assign({ left: [], how: 'word', note: note || '' }, local(own.map((s) => fixJosa(mask(s, store.data, client).text)))); if (!own.length) return { pieces: [], left: [], fog: [], how: 'word', note: '' }; if (!ready()) return word();
    if (!await agree()) return word('지피티에 보내지 않고 이 화면에서 낱말로 나눴습니다.'); const src = lines(mask(text, store.data, client).text).map(fixJosa), T = LTC.talkFile || {}, fog = src.filter((s) => T.FOG && T.FOG.test(s)), send = src.filter((s) => !fog.includes(s)); if (!send.length) return { pieces: [], left: [], fog, how: 'ai', note: '' };
    try { const all = []; for (let i = 0; i < send.length; i += 60) { const part = send.slice(i, i + 60); (await fetched('duty', part, store.data.org.aiOk.at)).forEach((p) => { if (p && p.line >= 1 && p.line <= part.length) all.push(Object.assign({}, p, { line: p.line + i })); }); } const got = settle(send, tame(send, all), ITEMS.duty); return { pieces: got.pieces, left: got.left, fog, how: 'ai', note: '' }; } catch (err) { return word(`${err.message || '지피티에 닿지 못했습니다.'} 이 화면에서 낱말로 나눴으니 들어간 칸을 확인해 주세요.`); }
  }
  async function run(kind, S, client, seedNames) {
    const x = S.ai, m = mask(x.t, store.data, client), src = lines(m.text); if (!src.length) { toast('나눌 메모를 적어 주세요.'); return false; } if (src.length > 60) { toast('한 번에 60줄까지 나눌 수 있습니다.'); return false; } if (!await agree()) return false;
    const pieces = await fetched(kind, src, store.data.org.aiOk.at);
    const got = settle(src, pieces, ITEMS[kind]), g = group(got.pieces); return { g, r: { n: got.pieces.length, raw: got.raw, left: got.left, want: !!g.want, names: ITEMS[kind].filter((k) => g[k]).map((k) => (seedNames && seedNames[k]) || NAME[k] || k) } };
  }
  /* 창에 단다. o {S, kind, client, keep, draw, names} */
  function wire(dlg, o) {
    const S = o.S, pre = () => { const p = dlg.querySelector('[data-ai-pre]'); if (!p) return; p.hidden = !S.ai.see; if (!S.ai.see) return; const m = mask(S.ai.t, store.data, o.client), l = lines(m.text); p.innerHTML = l.length ? `<p class="au-was">${m.hits.length ? `<b>가린 것</b> ${esc(m.hits.map(([k, n]) => `${k} ${n}곳`).join(', '))}<br>` : ''}${l.map(esc).join('<br>')}</p>` : '<p class="au-was">아직 적은 메모가 없습니다.</p>'; };
    dlg.addEventListener('input', (e) => { if (e.target.dataset.aiT === undefined) return; S.ai.t = e.target.value; e.stopPropagation(); pre(); });
    dlg.addEventListener('click', async (e) => {
      if (e.target.closest('[data-ai-see]')) { S.ai.see = !S.ai.see; e.target.closest('[data-ai-see]').textContent = S.ai.see ? '보낼 글 닫기' : '보낼 글 보기'; pre(); return; }
      if (!e.target.closest('[data-ai-go]') || S.ai.busy) return; const step = S.step; o.keep(); S.ai.busy = true; const b = dlg.querySelector('[data-ai-go]'); b.disabled = true; b.textContent = '나누는 중'; let res = null;
      try { res = await run(o.kind, S, o.client, o.names); } catch (err) { toast(err.message || '지피티에 닿지 못했습니다. 인터넷을 확인해 주세요.'); } S.ai.busy = false; if (!dlg.isConnected) return; if (S.step === step) o.keep();
      if (res) { FILL[o.kind](S, res.g); S.ai.r = res.r; S.ai.t = ''; S.ai.see = false; } if (S.step === step) o.draw();
    });
  }
  /* 업무수행일지의 메모 상자. '작성'을 누르면 나누기와 글 만들기를 한 번에 한다. x {t 메모, see} */
  function memo(x) {
    const on = ready(); return `<section class="au-i au-ai" data-ai="duty"><h3>메모 한 번에 넣기 <small>통째로 적은 메모를 ${on ? '지피티가 ' : ''}아래 항목에 나눠 넣습니다</small></h3><textarea rows="6" data-ai-t aria-label="방문 메모" placeholder="${esc(EX.duty)}">${esc(x.t)}</textarea>
      <div class="au-aib">${on ? `<span>이름·번호·주소는 가리고 보냅니다.</span><button type="button" class="link" data-ai-see>${x.see ? '보낼 글 닫기' : '보낼 글 보기'}</button>` : '<span>적은 메모는 이 화면에서만 나누고 밖으로 보내지 않습니다.</span>'}</div><div data-ai-pre hidden></div></section>`;
  }
  Object.assign(LTC.autoAI, { box, wire, ready, talk, memo, sorted });
})(typeof window === 'undefined' ? globalThis : window);
