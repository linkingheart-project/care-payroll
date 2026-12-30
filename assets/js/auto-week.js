/* 주간 상태변화기록 점검과 글 만들기. 요양보호사가 쓴 원문을 존대 기록체(~습니다)로 정리하고, 빠진 것을 알린다. 화면과 무관한 순수 함수만 둔다
   - 고치지 않고 표시만 한다. 글은 원문에 있는 말과 담당자가 고른 말로만 만들고, 없는 내용은 지어 쓰지 않는다
   - 같은 원문과 같은 답이면 언제나 같은 글이 나온다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {}, A = LTC.autoDuty, W = LTC.weekly;
  const code = (c) => c.charCodeAt(0) - 0xac00, isK = (c) => !!c && code(c) >= 0 && code(c) < 11172, jong = (c) => (isK(c) ? code(c) % 28 : -1), put = (c, j) => String.fromCharCode(0xac00 + code(c) - (code(c) % 28) + j);
  /* 넘기면 안 되는 말. [이름, 찾는 말, 이어 쓸 기록] */
  const SIGN = [['넘어짐', /넘어[지져졌진짐질]|낙상|쓰러[지져졌진짐]|미끄러[지져졌진짐]|주저앉/, ['consult', 'fall']], ['통증', /통증|아프|아파|아픈|아픔|쑤[시셔]|결[리려린]/, ['consult']], ['병원', /병원|응급|입원|퇴원|진료|수술|119/, ['consult']], ['열·호흡', /열이|발열|기침|숨이|숨[을 ]*차|호흡곤란/, ['consult']], ['피부', /욕창|상처|멍이|물집|발진|붉[은어]|짓무/, ['consult', 'sore']], ['삼킴', /사레|체하|토하|토함|구토|설사/, ['consult']], ['인지·행동', /헛것|헛소리|길을 잃|배회|못 알아보|폭언|때리/, ['consult', 'cog']]];
  /* '통증은 없었습니다'는 빼고 '아파서 걷지 않으려 하심'은 남긴다: 찾은 말 뒤에 이어 주는 말 없이 아니라는 말이 오는지 본다 */
  const NOT = /(없|않|괜찮|아니|나아지|가라앉)/, JOIN = /(서|고|며|면|데|뒤|후|로|에|져|파|해|러|시나|으나|지만)\s|않으려/;
  const denied = (s, re) => { const all = Array.from(s.matchAll(new RegExp(re.source, 'g'))); return all.every((m) => { const rest = m[0].slice(-1) + s.slice(m.index + m[0].length), n = NOT.exec(rest); return n && !JOIN.test(rest.slice(0, n.index + 3)); }); };
  const cuts = (t) => W.stripLead(String(t || '')).split(/\n+|(?<=[가-힣)])[.!]+\s*|(?<=[함됨음임심짐])\s*[,/]\s*/).map((s) => s.replace(/^[\s\-·•*○▶\d.)]*(?=[가-힣A-Za-z(])/, '').replace(/^\(?\d{1,2}[./월]\s*\d{1,2}일?\)?\s*/, '').trim().replace(/[.\s]+$/, '')).filter(Boolean);
  const signs = (t) => SIGN.filter(([, re]) => cuts(t).some((s) => re.test(s) && !denied(s, re))).map(([n]) => n);
  /* 원문에서 눈에 띄게 할 자리 → [[글, 표시할지]] */
  function marks(t) { const re = new RegExp(SIGN.map(([, r]) => r.source).join('|'), 'g'), s = String(t || ''), out = []; let at = 0, m; while ((m = re.exec(s))) { if (m.index > at) out.push([s.slice(at, m.index), false]); out.push([m[0], true]); at = m.index + m[0].length; } if (at < s.length) out.push([s.slice(at), false]); return out; }
  const flat = (t) => String(t || '').replace(/[\s.,·]/g, ''), grams = (t) => { const s = flat(t), g = new Map(); for (let i = 0; i < s.length - 1; i += 1) { const k = s.slice(i, i + 2); g.set(k, (g.get(k) || 0) + 1); } return g; };
  /* 두 글이 얼마나 같은지 0~1 */
  function same(a, b) { const x = grams(a), y = grams(b); let n = 0, all = 0; x.forEach((v, k) => { n += Math.min(v, y.get(k) || 0); all += v; }); y.forEach((v) => { all += v; }); return all ? 2 * n / all : 0; }
  const PLAIN = /^(특별한|특이한|별다른|큰|특이)?(상태)?(변화|특이사항|이상|이상소견|특이점)?(은|는|이|가)?(없음|없습니다|없었습니다|없다|동일|유지|양호)(함|합니다|하십니다|하심)?$/;
  /* 보완할 것 [{id, t 짧은 말, d 설명}]. last: 바로 앞 기록 */
  function check(r, last) {
    const out = [], text = r ? String(r.text || '') : '', n = W.count(text); if (!n) return out; const p = cuts(text);
    if (p.length && p.every((s) => PLAIN.test(flat(s)))) out.push({ id: 'plain', t: "'변화 없음'만 있음", d: "'변화 없음'만 적혀 있습니다. 이번 주에 본 모습을 적어 주세요" }); if (n < W.MIN) out.push({ id: 'short', t: `${W.MIN}자 미만`, d: `${W.MIN}자보다 짧습니다 (${n}자)` });
    if (last && W.count(last.text) && same(text, last.text) >= 0.85) out.push({ id: 'same', t: '지난 기록과 거의 같음', d: '지난 기록과 거의 같습니다. 이번 주에 달라진 점을 적어 주세요' });
    const miss = signs(r.raw).filter((s) => !signs(text).includes(s)); if (miss.length) out.push({ id: 'miss', t: `원문의 ${miss.join(', ')} 이야기가 빠짐`, d: `원문에 있는 ${miss.join(', ')} 이야기가 최종 기록에 없습니다` }); return out;
  }
  /* '~다'로 되돌린 말 → 존대 기록체 */
  const NOUN = /(점심|(^|\s)(잠|몸|힘|봄|숨|땀|밤|꿈)|마음|처음|도움|모임|그림|사람|아침|다음|걸음|웃음|울음|얼음|가슴|기침|이름|여름|구름|게임|설렘)$/, SEW = /[배세지비싸피재치채태키깨]움$/;
  /* 기록에서 줄여 쓴 말에 조사를 채운다: '변화 없음' → '변화는 없음' */
  const fillIn = (t) => t.replace(/(변화|이상|특이사항|문제|불편|통증|상처) (없)/g, (m, a, b) => `${A.josa(a, '은/는')} ${b}`).replace(/(변화|이상|문제|불편|통증|상처|기침) (있)/g, (m, a, b) => `${A.josa(a, '이/가')} ${b}`).replace(/(상태|기분) (양호|좋)/g, (m, a, b) => `${A.josa(a, '은/는')} ${b}`);
  function polite(s) {
    const t = fillIn(String(s || '').trim().replace(/[.\s]+$/, '')); if (!t) return ''; if (/(습니다|입니다|[가-힣]니다)$/.test(t) && jong(t.slice(-3, -2)) !== 0) return `${t}.`;
    { const e = t.slice(-1), h = t.slice(0, -1), q = h.slice(-1); if (/\d$/.test(t)) return `${t}입니다.`; if (jong(e) === 16 || jong(e) === 10) { if (NOUN.test(t)) return `${t}.`; if (e === '음') return `${h}습니다.`; if (e === '움' && !SEW.test(t) && isK(q) && jong(q) === 0) return `${h.slice(0, -1)}${put(q, 17)}습니다.`; if (e !== '함' || !/했$/.test(h)) return `${h}${put(e, 17)}니다.`; } }
    let p = null; if (/했음$/.test(t)) p = t.replace(/했음$/, '했다'); else p = A.plain(t); if (!p) return `${t}.`; if (/이라$/.test(p)) return `${p.replace(/이라$/, '')}입니다.`; if (/[^다]라$/.test(p) && !/다$/.test(p)) return `${p.slice(0, -1)}입니다.`;
    const b = p.slice(0, -1), e = b.slice(-1), h = b.slice(0, -1); if (e === '는' && jong(h.slice(-1)) > 0) return `${h}습니다.`; if (jong(e) === 4) return `${h}${put(e, 17)}니다.`; if (jong(e) === 0) return `${h}${put(e, 17)}니다.`; if (jong(e) === 8) return `${h}${put(e, 17)}니다.`; return `${b}습니다.`;
  }
  /* 원문에 없는 것을 담당자가 골라 더하는 말. re: 글에 이미 있으면 묻지 않는다 */
  const PADS = [
    { id: 'eat', name: '식사', re: /식사|드[시셨십심]|입맛|식욕|밥|반찬/, opts: [['잘 드심', '식사는 평소처럼 잘 드셨습니다.'], ['줄어듦', '식사량이 평소보다 줄었습니다.'], ['남기심', '식사를 남기시는 날이 있었습니다.']] },
    { id: 'walk', name: '움직임', re: /걷|걸[으음어]|보행|일어[서나]|이동|지팡이|워커|휠체어|누워/, opts: [['평소와 비슷', '걷거나 일어서는 동작은 평소와 비슷했습니다.'], ['힘들어하심', '걷거나 일어설 때 평소보다 힘들어하셨습니다.'], ['나아지심', '걷거나 일어서는 동작이 평소보다 수월해지셨습니다.']] },
    { id: 'wc', name: '배설', re: /소변|대변|화장실|기저귀|변비|설사|배변|배뇨/, opts: [['변화 없음', '소변과 대변 상태에 달라진 점은 없었습니다.'], ['실수 있음', '소변이나 대변 실수가 있어 옷과 자리를 정리해 드렸습니다.'], ['변비', '대변을 보기 힘들어하셨습니다.']] },
    { id: 'mind', name: '대화·기분', re: /대화|말씀|표정|기분|우울|웃|말수|기억|질문/, opts: [['밝으심', '대화를 잘 나누시고 표정도 밝으셨습니다.'], ['말수 줄어듦', '말수가 줄고 기운이 없어 보이셨습니다.'], ['같은 말 되풀이', '같은 말씀을 여러 번 되풀이하셨습니다.']] },
    { id: 'sleep', name: '잠', re: /잠|주무|수면|깨[시셨]/, opts: [['잘 주무심', '밤에 잘 주무셨다고 하셨습니다.'], ['설치심', '밤에 잠을 설치셨다고 하셨습니다.']] },
    { id: 'skin', name: '피부', re: /피부|상처|욕창|멍|발진/, opts: [['이상 없음', '피부에 상처나 붉은 곳은 보이지 않았습니다.'], ['붉은 곳 있음', '피부에 붉은 곳이 있어 살펴보고 있습니다.']] },
  ];
  const padsFor = (text) => PADS.filter((p) => !p.re.test(String(text || '')));
  /* 원문을 문장마다 정리한다. 같은 말은 한 번만 */
  function make(raw) { const out = []; cuts(raw).forEach((s) => { const t = polite(s); if (t && !out.some((x) => same(x, t) >= 0.9)) out.push(t); }); return out.join(' '); }
  const add = (text, id, i) => { const p = PADS.find((x) => x.id === id), s = p && p.opts[i] && p.opts[i][1], t = String(text || '').trim(); return !s || t.includes(s) ? t : [t && !/[.!?]$/.test(t) ? `${t}.` : t, s].filter(Boolean).join(' '); };
  /* 이어 쓸 기록: 글과 원문에 나온 말로 정한다 */
  const NEXT = { consult: '방문상담 쓰기', fall: '낙상위험도 다시 평가하기', sore: '욕창위험도 다시 평가하기', cog: '인지기능 다시 평가하기' };
  const nexts = (r) => { const s = signs(`${r.raw || ''}\n${r.text || ''}`), out = []; SIGN.forEach(([n, , l]) => { if (s.includes(n)) l.forEach((x) => { if (!out.includes(x)) out.push(x); }); }); return out; };
  LTC.autoWeek = { SIGN, signs, marks, same, check, polite, make, PADS, padsFor, add, NEXT, nexts };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
