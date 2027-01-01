/* 업무수행일지 자동작성: 고른 상태와 불러온 기록을 정해 둔 문장 틀에 끼워 글을 만든다. 같은 자료면 언제나 같은 글이 나온다. 화면과 무관한 순수 함수만 둔다
   - 문체는 우리 기관이 쓰던 업무수행일지에 맞춘다: 상태와 변화를 한 문장으로 잇고(~하고 있으며 ~유지되고 있음), 들은 말과 필요한 도움을 붙인다
   - '지난 방문보다'는 달라진 항목에만, '관찰할 계획임'은 종합의견에 한 번만 쓴다. 급여제공기록에서 센 것은 글에 넣지 않고 참고로만 보여 준다(담당자가 하나하나 확인하고 쓰는 것이 아니다). 견준 날짜와 출처는 근거에만 둔다
   - 확인하지 않은 항목은 글을 만들지 않고 '확인 필요'에 남긴다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {}, G = LTC.gather, K = LTC.formKit;
  /* ---------- 글자 다루기 ---------- */
  const code = (c) => c.charCodeAt(0) - 0xac00, isK = (c) => !!c && code(c) >= 0 && code(c) < 11172, jong = (c) => (isK(c) ? code(c) % 28 : -1), withJong = (c, j) => String.fromCharCode(0xac00 + code(c) - (code(c) % 28) + j);   // 받침: 4 ㄴ, 8 ㄹ, 16 ㅁ, 17 ㅂ, 20 ㅆ
  const josa = (w, pair) => { const c = String(w).replace(/([가-힣])\([^()]*\)$/, '$1').replace(/[)\]'"\s]+$/, '').slice(-1), [a, b] = pair.split('/'); return w + (jong(c) > 0 ? (a === '으로' && jong(c) === 8 ? b : a) : b); };
  const ADJ = /(아프|크|나쁘|바쁘|예쁘|기쁘|슬프|고프|좋|많|적|같|괜찮|싫|낮|높|좁|넓|길|짧|힘들|가늘|어렵|무겁|가볍|덥|춥|맵|쉽|귀찮|편하|불편하|건강하|피곤하|심하|약하|강하|양호하|불안하|답답하|원활하|부족하|필요하|가능하|시리|저리|느리|빠르|이)$/;
  // '~하다' 가운데 상태를 나타내는 말. 여기 없으면 동작으로 본다
  const CALM = /(우울|깨끗|편안|불편|편|조용|불안|답답|심심|원활|양호|불량|건강|피곤|심|약|강|부족|필요|가능|불가|불가능|충분|비슷|동일|따뜻|시원|지저분|위험|안전|무기력|허약|예민|민감|활발|온순|명료|흐릿|희미|뚜렷|정확|부정확|온전|궁금|섭섭|서운|뻐근|시큰|저릿|묵직|몽롱|시무룩|뻣뻣|축축|건조|창백|왕성|저조|적절|부적절|나른|멍|갑갑|쓸쓸|허전|행복|친절|복잡|한산|얼얼|욱신욱신|느긋|차분|산만|초조|귀중|중요|튼튼|빈번|잦|청결|불결|미흡|곤란|미약|둔|착|급|독|선명|완고|(.)\2|딱딱|말랑|통통|홀쭉|뚱뚱|날씬|야윈|푸석|꾸준|여전|이상|유사|같)하$/;
  const LIKE = (b) => { if (/하$/.test(b)) return CALM.test(b) || ADJ.test(b); const e = b.slice(-1); if (jong(e) === 17) return !/(돕|눕|굽|줍|집|잡|입|씹|꼽|뽑|접|업|뵙)$/.test(b); return ADJ.test(b) || /(밝|맑|젊|얇|굵|붉|작|깊|얕|가쁘|슬기롭|뿌옇|빨갛|하얗|노랗|까맣|퍼렇|그렇|흐리|어지럽)$/.test(b); };
  const cut = (t) => String(t || '').trim().replace(/[.!~\s]+$/, '');
  /* 적은 말의 끝을 '~다' 꼴로 되돌린다. 모르는 꼴이면 null */
  function plain(t) {
    const s = cut(t); let m;
    if ((m = /^(.*?[가-힣])(습니다|어요|아요|네요|음|다|죠|지요)$/.exec(s)) && jong(m[1].slice(-1)) === 20) return m[1] + '다';                                 // 줄었습니다, 줄었음
    if ((m = /^(.*(?:있|없))(습니다|어요|네요|으세요|으십니다|음|다)$/.exec(s))) return m[1] + (/으/.test(m[2]) ? '으시다' : '다');
    if ((m = /^(.*)(하십니다|하세요|하심|하신다)$/.exec(s))) return m[1] + '하신다'; if ((m = /^(.*[가-힣])(합니다|해요|하네요|함|한다)$/.exec(s))) return LIKE(m[1] + '하') ? m[1] + '하다' : m[1] + '한다';
    if ((m = /^(.*)(됩니다|돼요|되네요|됨|된다)$/.exec(s))) return m[1] + '된다'; if ((m = /^(.*[가-힣])(입니다|이에요|예요|이다|임)$/.exec(s)) && !/(보|먹|쓰|움직|기울|줄|늘|높)$/.test(m[1])) return m[1] + (m[2] === '예요' || jong(m[1].slice(-1)) === 0 ? '라' : '이라');
    if ((m = /^(.*)([려여져겨쳐])요$/.exec(s))) { const b = m[1] + { 려: '리', 여: '이', 져: '지', 겨: '기', 쳐: '치' }[m[2]]; return /시리$/.test(b) ? b + '다' : b.slice(0, -1) + withJong(b.slice(-1), 4) + '다'; }                    // 휘청거려요, 보여요, 넘어져요
    if ((m = /^(.*)([가-힣])워요$/.exec(s))) return /[배세지비싸피재치채태키깨]/.test(m[2]) ? m[1] + m[2] + '운다' : m[1] + withJong(m[2], 17) + '다';                                              // 어려워요, 세워요
    if ((m = /^(.*)(아파|고파|나빠|바빠|슬퍼|기뻐)요$/.exec(s))) return m[1] + { 아파: '아프', 고파: '고프', 나빠: '나쁘', 바빠: '바쁘', 슬퍼: '슬프', 기뻐: '기쁘' }[m[2]] + '다'; if ((m = /^(.*(?:하고|고) )계(세요|십니다|셔요)$/.exec(s))) return m[1] + '계신다';
    if ((m = /^(.*)([가-힣])니다$/.exec(s)) && jong(m[2]) === 17 && m[2] !== '습') { const b = m[1] + withJong(m[2], 0); return LIKE(b) ? b + '다' : m[1] + withJong(m[2], 4) + '다'; }              // 갑니다, 아픕니다
    if ((m = /^(.*[가-힣])(습니다|음)$/.exec(s))) return LIKE(m[1]) ? m[1] + '다' : m[1] + '는다';                                                                    // 좋습니다, 먹습니다
    if ((m = /^(.*)([와봐줘둬])요$/.exec(s))) return m[1] + { 와: '온', 봐: '본', 줘: '준', 둬: '둔' }[m[2]] + '다'; if ((m = /^(.*)([가자사타나서켜펴])요$/.exec(s)) && !/(혼|남|여|환|각|급|용)자요$/.test(s) && !/(병원|가족|누군|요양보호사)[가나사]요$/.test(s) && /(^|\s|[가-힣])$/.test(m[1])) return m[1] + withJong(m[2], 4) + '다';   // 와요, 가요, 주무세요는 위에서
    if (/[가-힣]다$/.test(s) && !/니다$/.test(s)) return s; return null;
  }
  /* 기록체(~함, ~됨, ~음)로 맺는다 */
  function tidy(t) {
    const s = cut(t); if (!s) return ''; if (/했(습니다|어요|다|음|네요)$/.test(s)) return s.replace(/했(습니다|어요|다|음|네요)$/, '함') + '.'; if (/(되었|됐)(습니다|어요|다|음|네요)$/.test(s)) return s.replace(/(되었|됐)(습니다|어요|다|음|네요)$/, '됨') + '.';
    if (jong(s.slice(-1)) === 16) return s + '.'; const p = plain(s); if (!p) return s + '.'; if (/이라$/.test(p)) return p.replace(/이라$/, '임') + '.'; if (/라$/.test(p) && /(입니다|예요|이에요|임)$/.test(s)) return p.replace(/라$/, '임') + '.';
    const b = p.slice(0, -1), e = b.slice(-1), h = b.slice(0, -1); { const w = b.split(/\s/).pop(); if (LONG[w]) return b.slice(0, -w.length) + LONG[w] + '.'; } if (e === '는' && jong(h.slice(-1)) > 0) return eum(h); if (jong(e) === 4) return h + withJong(e, 16) + '.'; if (jong(e) === 0) return h + withJong(e, 16) + '.'; if (jong(e) === 8) return h + withJong(e, 10) + '.'; return eum(b);   // 10 ㄻ: 힘들다 → 힘듦
  }
  // 소리가 바뀌는 말: 어둡다 → 어두움, 걷는다 → 걸음, 산다 → 삶
  const eum = (h) => { const e = h.slice(-1), a = h.slice(0, -1); if (jong(e) === 17 && !/[좁집잡입씹꼽뽑접업뵙굽]/.test(e)) return a + withJong(e, 0) + '움.'; if (/[붓낫짓잇]/.test(e)) return a + withJong(e, 0) + '음.'; if (/(걷|깨닫|듣)$/.test(h)) return a + withJong(e, 8) + '음.'; return h + '음.'; };
  const LONG = { 산: '삶', 만든: '만듦', 든: '듦', 논: '놂', 운: '욺', 떤: '떪', 흔든: '흔듦' };
  const cuts = (t) => String(t || '').split(/\n|(?<=[가-힣)])[.!]\s*/).map(cut).filter(Boolean);
  /* 들은 말: '수급자에 따르면 ~고 함'. 끝맺음을 바꿀 수 없으면 말한 그대로 따옴표에 넣는다 */
  function heard(who, t) {
    let told = false; return cuts(t).map((s) => { let m; if ((m = /^(.*[가-힣]) ?(주세요|주십시오|주면 좋겠어요|주셨으면 좋겠어요)$/.exec(s))) return `${josa(who, '은/는')} ${m[1]} 달라고 함.`; if (/[?？]$/.test(s) || ASK(s)) return `${josa(who, '이/가')} "${s.replace(/[?？]$/, '')}?"라고 물음.`; const p = plain(s); if (p) { const first = !told; told = true; return `${first ? `${who}에 따르면 ` : ''}${p}고 함.`; } told = false; return `${josa(who, '이/가')} "${s}"${jong(s.slice(-1)) > 0 ? '이라고' : '라고'} 말함.`; }).join(' ');
  }
  // 물음표 없이 적은 물음: 오시나요, 다듬어 주시나요, 옮길까요. '겁이 나요, 열나요'는 물음이 아니다
  const ASK = (s) => /까요$|[가-힣](는|은|인|던)가요$/.test(s) || (/[가-힣]나요$/.test(s) && !/(열|신|화|끝|만|어|벗|겁|빛|각|증|장|떠|혼|살아|긋)나요$/.test(s));
  const seen = (t) => cuts(t).map(tidy).join(' ');
  /* ---------- 항목 ---------- */
  const SP = () => K.SPECS.duty, row = (re, sec) => K.rowsOf(SP()).find((r) => r.type !== 'h' && r.secNo === sec && re.test(r.label));
  const ITEMS = [
    { id: 'eat', name: '식사 및 영양상태', e: /식사 및 영양상태/, q: [/^나\. 영양상태/, /식사하기/], state: '식사기능', look: '식사량과 영양상태' },
    { id: 'walk', name: '보행', e: /보행$/, q: [/보행상태/], look: '보행 상태' },
    { id: 'body', name: '신체기능', e: /신체기능$/, q: [/일어서기/, /일으켜 앉기/], state: '신체기능', look: '일어서고 앉는 동작' },
    { id: 'wc', name: '배뇨·배변기능', e: /배뇨·배변기능$/, q: [/배뇨기능/, /배변기능/, /화장실/], look: '배뇨·배변 상태' },
    { id: 'wash', name: '위생관리', e: /위생관리$/, q: [/세수하기/, /양치질하기/], did: '신체활동', look: '위생 상태' },
    { id: 'life', name: '일상생활수행', e: /일상생활수행$/, q: [], did: '가사 및 일상생활', look: '일상생활 수행 정도' },
    { id: 'mind', name: '인지기능', e: /^라\. 인지기능/, q: [/^1\) 인지기능/], state: '인지기능', look: '인지 상태' },
    { id: 'act', name: '행동증상', e: /^마\. 행동증상/, q: [/행동증상/], look: '행동증상이 나타나는지' },
    { id: 'home', name: '가족 및 생활환경', e: /가족 및 생활환경/, q: [/동거인/], look: '가족과 생활환경의 변화' },
  ];
  const rowsFor = (it) => it.q.map((re) => row(re, 1)), eKey = (it) => row(it.e, 2).key;
  const has = (v, r) => v && v[r.key] !== undefined && !(Array.isArray(v[r.key]) && !v[r.key].length), arr = (v, r) => [].concat(v[r.key]).map(Number);
  const subs = (v, r) => arr(v, r).filter((i) => r.opts[i]).map((i) => { const o = r.opts[i], t = v[`${r.key}:${i}`], s = (v[`${r.key}>${i}`] || []).map((j) => o.sub[j]).join('·'), l = o.label.replace(/\(.*\)$/, ''); return o.label === '기타' && t ? t : l + (s ? `(${s})` : '') + (t && o.label !== '기타' && o.label !== '있음' ? `(${t})` : ''); });
  /* 상태 토막 [이어지는 꼴, 맺는 꼴]. 도움 수준은 네 가지로만 적는다 */
  const LEVEL = [['스스로 하고 있으며', '스스로 하고 있음'], ['지시나 준비 도움을 받아 하고 있으며', '지시나 준비 도움을 받아 하고 있음'], ['직접 도움을 받아 하고 있으며', '직접 도움을 받아 하고 있음'], ['스스로 하기 어려워 전적인 도움을 받고 있으며', '스스로 하기 어려워 전적인 도움을 받고 있음']];
  const levels = (list) => { const by = {}; list.forEach(([n, x]) => { (by[x] = by[x] || []).push(n); }); return Object.keys(by).sort().map((x) => { const l = by[x], w = l.length > 1 ? `${l.slice(0, -1).map((n) => josa(n, '과/와')).join(' ')} ${l[l.length - 1]}` : l[0]; return LEVEL[x].map((e) => `${josa(w, '은/는')} ${e}`); }); };
  const pair = (t, mid, end) => [t + mid, t + end];
  /* 고른 상태 → 상태 토막들 */
  const SAY = {
    eat: (v, [a, b]) => (has(v, b) ? levels([['식사', v[b.key]]]) : []).concat(has(v, a) ? [Number(v[a.key]) === 0 ? pair('영양상태는 양호', '하며', '함') : (() => { const s = (v[`${a.key}>1`] || []).map((j) => a.opts[1].sub[j]).filter((x) => x !== '기타').join(', '); return pair(`${s ? `${josa(s, '으로/로')} ` : ''}영양상태가 불량`, '하며', '함'); })()] : []),
    walk: (v, [a]) => (has(v, a) ? [[['스스로 보행이 가능', '하며', '함'], ['보장구를 사용하여 스스로 보행하고 있', '으며', '음'], ['부축을 받아 보행하고 있', '으며', '음'], ['보장구를 사용하고 부축을 받아 보행하고 있', '으며', '음'], ['보행이 불가능한 상태', '이며', '임']][v[a.key]]].map((x) => pair(...x)) : []),
    body: (v, [a, b]) => levels([[a, '바닥에서 일어서기'], [b, '누운 상태에서 일어나 앉기']].filter(([r]) => has(v, r)).map(([r, n]) => [n, v[r.key]])),
    wc: (v, [a, b, c]) => { const one = (r, n) => { if (!has(v, r)) return []; const l = arr(v, r); return l.includes(0) ? [n] : [[n, josa(subs(v, r).map((x) => (x === '변의 느끼지 못함' ? '변의를 느끼지 못함' : x === '요의 느끼지 못함' ? '요의를 느끼지 못함' : x)).join(', '), '이/가')]]; }, all = one(a, '배뇨기능').concat(one(b, '배변기능')), fine = all.filter((x) => typeof x === 'string'), bad = all.filter((x) => typeof x !== 'string');
      return bad.map(([n, t]) => pair(`${n}에 ${t} 있`, '으며', '음')).concat(fine.length ? [pair(`${josa(fine.length > 1 ? '배뇨·배변기능' : fine[0], '은/는')} 양호`, '하며', '함')] : [], has(v, c) ? levels([['화장실 이용', v[c.key]]]) : []); },
    wash: (v, [a, b]) => levels([[a, '세수'], [b, '양치']].filter(([r]) => has(v, r)).map(([r, n]) => [n, v[r.key]])),
    life: () => [],
    mind: (v, [a]) => (has(v, a) ? [arr(v, a).includes(0) ? pair('인지기능은 양호', '하며', '함') : pair(`${josa(subs(v, a).join(', '), '이/가')} 관찰되`, '며', '').map((x, i) => (i ? x.replace(/되$/, '됨') : x))] : []),
    act: (v, [a]) => (has(v, a) ? [Number(v[a.key]) === 0 ? pair('행동증상은 관찰되지 않', '으며', '음') : pair(v[`${a.key}:1`] ? `행동증상으로 ${josa(cut(v[`${a.key}:1`]), '이/가')} 있` : '행동증상이 있', '으며', '음')] : []),
    home: (v, [a]) => { if (!has(v, a)) return []; const l = arr(v, a); return [pair(l.includes(0) ? '혼자 생활하고 있' : `${josa(subs(v, a).join(', '), '과/와')} 함께 생활하고 있`, '으며', '음')]; },
  };
  /* 변화를 적는 말: [유지, 악화, 호전]. 항목마다 하나씩 정해 두어 한 장 안에서 같은 말이 되풀이되지 않게 한다 */
  const MOVE = {
    eat: ['전반적인 식사 상태는 평소와 비슷함', '식사 및 영양상태가 저하된 모습이 확인됨', '식사 및 영양상태가 나아진 모습이 확인됨'],
    walk: ['기존 보행 수준을 유지하고 있음', '보행이 불편해진 모습이 관찰됨', '보행이 안정된 모습이 관찰됨'],
    body: ['전반적인 신체기능은 비슷한 수준임', '일어서고 앉는 동작이 어려워진 상태임', '일어서고 앉는 동작이 수월해진 모습이 관찰됨'],
    wc: ['배뇨·배변 양상에 특별한 변화는 없음', '배뇨·배변 상태가 나빠진 것으로 확인됨', '배뇨·배변 상태가 호전된 것으로 확인됨'],
    wash: ['위생관리는 기존과 같이 이루어지고 있음', '위생관리에 필요한 도움이 늘어남', '스스로 하는 위생관리가 늘어남'],
    life: ['일상생활 수행능력은 기존 수준을 유지하고 있음', '일상생활 수행에 필요한 도움이 늘어남', '스스로 하는 일상생활이 늘어남'],
    mind: ['큰 변화 없이 유지되고 있음', '인지기능이 저하된 상태임', '인지기능이 호전된 모습이 관찰됨'],
    act: ['평소와 비슷하게 지내고 있음', '행동증상이 심해진 모습이 관찰됨', '행동증상이 줄어든 모습이 관찰됨'],
    home: ['돌봄 환경에 새로운 변화는 없음', '가족 및 생활환경에 어려움이 늘어남', '가족 및 생활환경이 나아짐'],
  };
  /* 견주기: 0 유지 · 1 악화 · 2 호전 · null 견줄 것이 없음. 여러 줄이면 하나라도 나빠지면 악화 */
  function compare(it, now, was) {
    const l = rowsFor(it).map((r) => { if (!has(now, r) || !has(was, r)) return null; const mult = r.type === 'c' && it.id !== 'home';
      if (it.id === 'home') return arr(now, r).slice().sort().join() === arr(was, r).slice().sort().join() ? 0 : null;
      const deg = (v) => (mult ? (arr(v, r).includes(0) ? 0 : arr(v, r).reduce((a, i) => a + 1 + (v[`${r.key}>${i}`] || []).length * 0.1, 0)) : Number(v[r.key]) + (it.id === 'eat' && r.type === 'r' ? (v[`${r.key}>1`] || []).length * 0.1 : 0)), a = deg(now), b = deg(was);
      return a > b ? 1 : a < b ? 2 : mult && arr(now, r).slice().sort().join() !== arr(was, r).slice().sort().join() ? null : 0; });
    const real = l.filter((x) => x !== null); return !real.length ? null : real.includes(1) ? 1 : real.includes(2) ? 2 : 0;
  }
  /* 욕구사정에서 같은 이름의 칸을 찾아 업무수행일지의 칸으로 옮긴다: 직전 일지가 없을 때 견줄 바탕 */
  function fromNeed(form) {
    const N = K.rowsOf(K.SPECS.need), out = {}, find = (re) => N.find((r) => r.type !== 'h' && re.test(r.label)), M = [[/^나\. 영양상태/, /4\) 영양상태/], [/식사하기/, /2\) 식사하기/], [/보행상태/, /^보행상태$/], [/일어서기/, /바닥에 앉은 상태에서 일어서기/], [/일으켜 앉기/, /누운 상태에서 몸 일으켜 앉기/], [/배뇨기능/, /1\) 배뇨기능/], [/배변기능/, /1\) 배변기능/], [/화장실/, /3\) 화장실/], [/세수하기/, /1\) 세수하기/], [/양치질하기/, /2\) 양치질하기/], [/^1\) 인지기능/, /가\. 인지기능/], [/동거인/, /2\) 동거인/]];
    M.forEach(([d, n]) => { const a = row(d, 1), b = find(n); if (!a || !b || (form || {})[b.key] === undefined) return; const l = [].concat(form[b.key]).map(Number); if (a.type !== 'c' && l.length !== 1) return; out[a.key] = a.type === 'c' ? l : l[0]; l.forEach((i) => { if (form[`${b.key}:${i}`]) out[`${a.key}:${i}`] = form[`${b.key}:${i}`]; if (form[`${b.key}>${i}`]) out[`${a.key}>${i}`] = form[`${b.key}>${i}`]; }); });
    const act = find(/나\. 행동증상/), t = row(/^2\) 행동증상/, 1); if (act && (form || {})[act.key]) { const l = [].concat(form[act.key]).map(Number); out[t.key] = l.includes(0) ? 0 : 1; if (!l.includes(0)) out[`${t.key}:1`] = l.map((i) => act.opts[i].label.replace(/\(.*\)/, '')).join(', '); }
    return out;
  }
  /* 견줄 바탕: 직전 업무수행일지, 없으면 욕구사정 → {form, date, name} */
  const baseOf = (g) => { const ok = (f) => f && ITEMS.some((it) => rowsFor(it).some((r) => has(f, r))); if (g.last && ok(g.last.form)) return { form: g.last.form, date: g.last.date, name: '직전 업무수행일지', id: g.last.id }; if (g.need && g.need.form) { const f = fromNeed(g.need.form); if (ok(f)) return { form: f, date: g.need.date, name: '욕구사정', id: g.need.id }; } return null; };
  /* 필요한 도움: 고른 상태의 정도에 따라 정해진 문장. 도움이 필요 없는 상태면 쓰지 않는다 */
  function aid(it, v) {
    const R = rowsFor(it), max = (l) => Math.max(...l.map((r) => (has(v, r) ? Number([].concat(v[r.key])[0]) : 0)), 0), bad = (r) => r && has(v, r) && !arr(v, r).includes(0);
    if (it.id === 'eat') return max([R[1]]) >= 2 ? '식사 시 가까이에서 도우며 섭취량을 살필 필요가 있음.' : max([R[1]]) || bad(R[0]) ? '식사 준비를 돕고 섭취량을 살필 필요가 있음.' : ''; if (it.id === 'walk') return max(R) >= 4 ? '체위 변경과 피부 관리에 지속적인 도움이 필요한 상태임.' : max(R) >= 2 ? '이동 시 부축이 필요하며 낙상 예방에 유의해야 함.' : max(R) ? '이동 시 낙상 예방에 유의해야 함.' : '';
    if (it.id === 'body') return max(R) >= 2 ? '자세를 바꿀 때 부축이 필요한 상태임.' : max(R) ? '자세를 바꿀 때 곁에서 지켜보는 도움이 필요한 상태임.' : ''; if (it.id === 'wc') return bad(R[0]) || bad(R[1]) ? '배설 후 청결 유지와 피부 관리가 필요함.' : max([R[2]]) ? '화장실 이용 시 안전한 이동을 위한 도움이 필요함.' : '';
    if (it.id === 'wash') return max(R) ? '스스로 할 수 있는 부분은 직접 하고 어려운 부분은 도움이 필요한 상태임.' : ''; if (it.id === 'mind') return bad(R[0]) ? '이해하기 쉬운 표현으로 반복하여 안내할 필요가 있음.' : ''; if (it.id === 'act') return bad(R[0]) ? '안정된 환경과 정서적 지지가 필요함.' : ''; if (it.id === 'home') return has(v, R[0]) && arr(v, R[0]).includes(0) ? '정기적인 안부 확인과 정서적 지지가 필요함.' : ''; return '';
  }
  /* 급여를 제공할 때 할 일 */
  const CARE = { eat: '식사량과 수분 섭취를 확인하고 끼니를 거르지 않도록 지원함.', walk: '이동할 때 가까이에서 살피고 다니는 길을 정돈하여 낙상을 예방하도록 함.', body: '일어서고 앉을 때 무리한 움직임을 피하고 천천히 움직이도록 함.', wc: '배설 후 바로 씻고 말려 피부 발적과 손상을 예방하도록 함.', wash: '세면과 구강 청결은 스스로 할 수 있는 부분까지 직접 하도록 격려함.', life: '남아 있는 기능을 활용하여 할 수 있는 활동을 함께 하도록 함.', mind: '일상적인 대화와 말벗으로 인지 자극을 이어 가도록 함.', act: '증상이 나타나면 때와 정도를 기록하고 차분하게 대하도록 함.', home: '안부와 생활환경을 살피고 불편한 점이 있으면 알리도록 함.' };
  /* 급여제공기록에서 센 것(참고로만 보여 주고 글과 근거에 넣지 않는다) */
  function fromVisits(it, V) {
    if (!V || !V.noted) return ''; const s = it.state && V.state[it.state], n = s ? s.유지 + s.호전 + s.악화 : 0;
    if (n) { const part = [['악화', s.악화], ['호전', s.호전]].filter((x) => x[1]).map(([k, c]) => `${c}회는 ${josa(k, '으로/로')}`); return part.length ? `${josa(it.state, '은/는')} ${n}회 중 ${part.join(', ')} 기록됨` : `${josa(it.state, '은/는')} ${n}회 모두 유지`; }
    if (it.id === 'wc') { const l = [['소변 실수', V.wet], ['대변 실수', V.soil]].filter((x) => x[1]).map(([k, c]) => `${k} ${c}회`); return l.length ? l.join(', ') : ''; }
    if (it.did && V.did[it.did]) return `${it.did} 지원 ${V.did[it.did]}회`; return '';
  }
  const alike = (a, b) => { const f = (s) => String(s || '').replace(/[\d.\s,'"]/g, ''); return !!f(a) && f(a) === f(b); };
  /* 계획의 필요내용 → 급여제공기록의 갈래 */
  const partOf = (t) => (/인지\s*자극|인지활동/.test(t) ? '인지자극활동' : /함께\s*하기/.test(t) ? '일상생활 함께하기' : /인지행동|행동변화|인지관리/.test(t) ? '인지행동변화 관리' : /정서|말벗|의사소통/.test(t) ? '정서지원' : /가사|취사|청소|세탁|빨래|주변\s*정돈|식사\s*준비|장보기|외출|개인활동|일상생활\s*지원/.test(t) ? '가사 및 일상생활' : /신체|세면|구강|머리|몸\s*씻|목욕|식사|체위|이동|화장실|배설|기저귀|옷/.test(t) ? '신체활동' : '');
  function planRows(plan, V, kind) {
    if (!plan || !plan.form) return []; const k = K.keyOf(K.SPECS.plan, /^급여제공계획 내용$/), out = [], seenKey = new Set(); let a = ['', '', ''];
    (plan.form[k] || []).forEach((r) => { a = [r[0] || a[0], r[1] || a[1], r[3] || (r[1] ? '' : a[2])]; const svc = a[0] || kind; if (a[0] && G.isBath(a[0]) !== G.isBath(kind)) return; const what = a[2] || r[4] || '', key = `${a[1]}|${what}`; if (!what || seenKey.has(key)) return; seenKey.add(key); const p = G.isBath(kind) ? '' : partOf(`${what} ${r[4] || ''}`) || partOf(a[1]), n = p && V ? V.did[p] || 0 : 0; out.push([svc, a[1], what, n ? '제공' : '', n ? what : '', '']); });
    return out;
  }
  /* 자동작성. g: gather 결과, x: {now 2번 구역의 값, trend {항목: 0·1·2}, memo {항목: {by: '본 것'·'수급자'·'보호자', t}}, talk {client, keeper, told}, want 새로 바라는 급여, replan 0·1, off: ['visits'·'last'·'plan']}
     → {rows: [{key, kind: 'e'·'T'·'c'·'r'·'g', name, value, trend, why: [근거], same}], ask: [확인 필요], base} */
  function write(g, x, o) {
    const off = x.off || [], base = off.includes('last') ? baseOf(Object.assign({}, g, { last: null })) : baseOf(g), V = off.includes('visits') ? null : g.visits, now = x.now || {}, rows = [], ask = [], tr = {}, kind = (o && o.kind) || '방문요양';
    ITEMS.forEach((it) => {
      const R = rowsFor(it), said = SAY[it.id](now, R), m = (x.memo || {})[it.id] || {}, memo = !cut(m.t) ? '' : m.by === '수급자' || m.by === '보호자' ? heard(m.by, m.t) : seen(m.t), auto = base ? compare(it, now, base.form) : null, pick = (x.trend || {})[it.id], t = pick === undefined || pick === '' || pick === null ? auto : Number(pick), rec = fromVisits(it, V), refs = (x.refs || []).filter((r) => r.to === it.id && cut(r.t)), cite = refs.map((r) => seen(r.t));
      if (!said.length && !memo && !cite.length && (t === null || t === undefined)) { ask.push(`${it.name}: 이번 방문에서 확인한 것이 없어 글을 만들지 않았습니다.`); return; }
      const was = base && R.length ? R.filter((r) => has(base.form, r)).map((r) => K.say(r, base.form)).filter(Boolean).join(', ') : '', why = [];
      const move = t === null || t === undefined ? '' : t === 0 ? MOVE[it.id][0] : `${base && base.name === '욕구사정' ? '욕구사정 때보다' : '지난 방문보다'} ${MOVE[it.id][t]}`, n = said.length; tr[it.id] = t === undefined ? null : t;
      if (t === null || t === undefined) ask.push(`${it.name}: 견줄 지난 기록이 없습니다. 유지·악화·호전을 직접 골라 주세요.`);
      // 토막이 하나이고 그대로면 변화까지 한 문장으로, 아니면 상태 문장과 변화 문장으로 나눈다
      const one = n === 1 && t === 0, state = !n ? '' : one ? `${said[0][0]} ${move}.` : said.map((x, i) => (i % 2 === 0 && i < n - 1 ? x[0] : `${x[1]}.`)).join(' ') , text = [state, one || !move ? '' : `${move}.`, memo].concat(cite, aid(it, now)).filter(Boolean).join(' ');
      if (said.length) why.push(`이번 방문에서 고른 상태${R.length ? `: ${R.filter((r) => has(now, r)).map((r) => K.say(r, now)).join(', ')}` : ''}`); if (memo) why.push(`메모(${m.by || '본 것'}): ${cut(m.t)}`); if (move && base) why.push(`${base.name} ${base.date.replace(/-/g, '.')}${was ? `: ${was}` : ''}`); refs.forEach((r) => why.push(`${r.src} ${r.date.replace(/-/g, '.')}: ${cut(r.t)}`));
      rows.push({ id: it.id, key: eKey(it), kind: 'e', name: it.name, value: text, trend: tr[it.id], why, tip: rec ? `급여제공기록 ${V.from.slice(5).replace('-', '.')} ~ ${V.to.slice(5).replace('-', '.')}: ${rec}` : '', same: !!(g.last && g.last.form && alike(g.last.form[`${eKey(it)}:why`], text)) });
    });
    const done = rows.map((r) => r.id), of = (n) => ITEMS.filter((it) => done.includes(it.id) && tr[it.id] === n).map((it) => it.name), bad = of(1), up = of(2), keep = of(0), T = (re) => K.keyOf(SP(), re), etc = seen(x.etc);
    if (done.length) { const all = keep.length === done.length, s = [];
      const looks = ITEMS.filter((it) => bad.includes(it.name)).map((it) => it.look), rest = keep.length ? (done.length >= 7 ? '그 외 전반적인 상태는 기존 수준으로 유지되고 있음.' : '그 외 확인한 항목은 유지되고 있음.') : '';
      if (all) s.push(done.length >= 7 ? '전반적인 건강상태와 일상생활은 큰 변화 없이 유지되고 있음.' : `${josa(keep.join(', '), '은/는')} 큰 변화 없이 유지되고 있음.`);
      else if (bad.length || up.length) s.push(`${bad.length ? `${josa(bad.join(', '), '이/가')} 악화${up.length ? '되고 ' : rest ? '되었으나 ' : '됨.'}` : ''}${up.length ? `${josa(up.join(', '), '이/가')} 호전${rest ? '되었으며 ' : '됨.'}` : ''}${rest}`);
      if (etc) s.push(etc);
      if (Number(x.replan) === 1) s.push('욕구조사를 다시 실시하고 급여제공계획서를 재작성할 예정임.'); else if (looks.length) s.push(`${josa(looks.join(', '), '을/를')} 지속적으로 관찰하며 필요한 도움을 제공할 계획임.`); else s.push('현재 급여제공계획에 따라 지원하며 상태 변화를 지속적으로 관찰할 계획임.');
      rows.push({ id: 'sum', key: T(/기타 및 종합의견/), kind: 'T', name: '기타 및 종합의견', value: s.join(' '), why: ['위 항목의 유지·악화·호전'].concat(etc ? `메모: ${cut(x.etc)}` : []), same: !!(g.last && g.last.form && alike(g.last.form[T(/기타 및 종합의견/)], s.join(' '))) }); }
    const pr = off.includes('plan') ? [] : planRows(g.plan, V, kind); if (pr.length) { rows.push({ id: 'give', key: T(/^급여종류별 확인$/), kind: 'g', name: '급여종류별 확인', value: pr, why: [`급여제공계획 ${g.plan.date.replace(/-/g, '.')}`] }); const no = pr.filter((r) => !r[3]).length; if (no) ask.push(`급여종류별 확인: ${no}줄은 제공여부를 직접 적어 주세요.`); }
    if (pr.some((r) => r[3])) ask.push('급여종류별 확인: 제공으로 채운 줄이 맞는지 살펴보세요.');
    const tk = x.talk || {}, talk = [cut(tk.client) && heard('수급자', tk.client), cut(tk.keeper) && heard('보호자', tk.keeper), cut(tk.told) && seen(tk.told)].filter(Boolean).join(' ');
    if (talk) rows.push({ id: 'talk', key: T(/^상담 내용$/), kind: 'T', name: '상담 내용', value: talk, why: [tk.client && '수급자가 한 말', tk.keeper && '보호자가 한 말', tk.told && '안내하고 조치한 것'].filter(Boolean) }); else ask.push('상담 내용: 상담한 말을 적지 않아 비워 두었습니다.');
    if (done.length) { const ch = [x.want ? 0 : '', bad.length || up.length ? 2 : ''].filter((v) => v !== ''); rows.push({ id: 'want', key: T(/^수급자 욕구 확인$/), kind: 'c', name: '수급자 욕구 확인', value: ch.length ? ch : [1], why: [ch.length ? [x.want && '새로 바라는 급여가 있음', (bad.length || up.length) && `달라진 항목: ${bad.concat(up).join(', ')}`].filter(Boolean).join(', ') : '달라진 항목이 없음'] }); }
    if (x.replan === 0 || x.replan === 1 || x.replan === '0' || x.replan === '1') rows.push({ id: 'again', key: T(/^급여제공계획 재작성 여부$/), kind: 'r', name: '급여제공계획 재작성 여부', value: Number(x.replan), why: ['직접 고름'] }); else ask.push('급여제공계획 재작성 여부: 직접 골라 주세요.');
    if (done.length) {
      const l = ITEMS.filter((it) => done.includes(it.id) && (bad.includes(it.name) || aid(it, now))).sort((p, q) => bad.includes(q.name) - bad.includes(p.name)).slice(0, 4), s = l.map((it) => CARE[it.id]); if (bad.length) s.push('상태가 계속 나빠지면 보호자와 상의하여 진료를 권하도록 함.'); if (!l.length) s.push('현재 급여제공계획을 유지하며 스스로 할 수 있는 활동을 이어 가도록 지원함.');
      if (x.want) s.push(`새로 바라는 급여(${cut(x.wantText) || '내용 확인 필요'})를 급여제공계획에 반영할지 검토하기로 함.`); rows.push({ id: 'care', key: T(/^급여제공 관련 유의사항/), kind: 'T', name: '유의사항 및 세부계획', value: s.join(' '), why: [l.length ? `악화되었거나 도움이 필요한 항목: ${l.map((it) => it.name).join(', ')}` : '도움이 필요한 항목이 없음'].concat(x.want ? '새로 바라는 급여' : []) }); }
    rows.forEach((r) => { if (typeof r.value === 'string' && r.value.length > 300) r.long = true; }); return { rows, ask, base };
  }
  /* ---------- 업무수행일지 14칸: 기존 자료 + 상태변화기록 + 메모(또는 상담녹음 글) ----------
     - 이번에 확인한 말(pieces)이 먼저이고, 고른 기록(refs)은 '그동안'으로 이어 붙인다. 직전 일지는 견주는 데만 쓴다
     - 근거가 없는 칸의 글은 비워 두고 '상담내용에서 확인되지 않음'으로 보인다
     - 특이사항(아프다, 못 한다, 새로 생겼다 같은 말)이 없는 항목은 유지로 체크한다. 있는데 견줄 것이 없으면 직접 고르게 둔다 */
  const CELLS = { eat: '식사 및 영양상태', walk: '신체상태(보행)', body: '신체상태(신체기능)', wc: '신체상태(배뇨ㆍ배변기능)', wash: '일상생활기능(위생관리)', life: '일상생활기능(일상생활수행)', mind: '인지기능', act: '행동증상', home: '가족 및 생활환경', sum: '기타 및 종합의견', talk: '상담내용', want: '수급자 욕구 및 상태 변화', again: '급여제공계획 재작성 여부', care: '급여제공 관련 유의사항 및 세부계획' };
  const NONE = '상담내용에서 확인되지 않음', LONGEST = 200, BRIEF = { eat: '식사', walk: '보행', body: '신체기능', wc: '배뇨·배변', wash: '위생관리', life: '일상생활', mind: '인지', act: '수면과 행동', home: '가족과 생활환경' };
  /* 적은 말에 달라졌다는 말이 있을 때만 유지 0 · 악화 1 · 호전 2 */
  function trendOf(t, id) {
    const s = String(t || ''), sym = /통증|아프|아픔|실수|증상|붓|부기|부종|어지|불안|화를|깨시|깨는|깬|가려|불편/.test(s); if (/것 같|거 같/.test(s)) return undefined;
    if (/변화 ?(?:가 |는 |도 )?없|비슷|그대로|여전|똑같|같(?:다|음|으|아|습|고)|유지|마찬가지/.test(s)) return 0; if (/나빠|악화|저하|심해|(?:어려워|힘들어)(?:졌|지|짐)/.test(s)) return 1; if (/좋아(?:졌|지|짐)|나아(?:졌|지|짐)|호전|수월해/.test(s)) return 2;
    if (/외출|밖에|산책/.test(s)) return undefined; if (/줄었|줄어|줄고|감소/.test(s)) return sym ? 2 : ['eat', 'body', 'life'].includes(id) ? 1 : undefined; if (/늘었|늘어|늘고|증가/.test(s)) return sym ? 1 : id === 'eat' ? 2 : undefined; return undefined;
  }
  /* 특이사항이 적힌 말인지. '불편 없음', '아프지 않음'처럼 없다는 말은 뺀다 */
  const NOPE = /(?:[가-힣]+(?:은|는|이|가|도)?\s?){1,2}없[가-힣]*|(?:아프|불편하|어렵|힘들|어지럽|붓|쓰|사용하|심하)지는?\s?않[가-힣]*/g, SIGN = /통증|아프|아파|아픔|쑤시|저리|저림|실수|붓|부기|부종|부었|어지|불안|우울|화를|깨시|깨는|깨서|깬|설치|가려|불편|힘들|힘듦|힘겨|어려|못|않|거르|거름|덜\s|넘어|낙상|떨어|다쳤|다침|골절|입원|수술|응급|상처|욕창|멍|설사|변비|요실금|망상|환각|배회|폭언|폭력|거부|반 ?공기|남기|입맛|부터|새로|갑자기|처음|나빠|악화|저하|심해/;
  const sign = (t) => SIGN.test(String(t || '').replace(NOPE, ' '));
  /* 이미 쓴 일지: 같은 날이거나 같은 달. o {clientId, date, kind, type, not} */
  function wrote(data, o) {
    const type = o.type || 'duty', full = (r) => !!String(r.text || '').trim() || Object.values(r.form || {}).some((v) => (Array.isArray(v) ? v.length : v !== '' && v !== null && v !== undefined));
    return !o.clientId || !o.date ? [] : (data.notes || []).filter((r) => r.clientId === o.clientId && r.type === type && r.id !== o.not && r.date && full(r) && (r.date === o.date || (type === 'duty' && r.date.slice(0, 7) === o.date.slice(0, 7) && (!o.kind || !r.kind || r.kind === o.kind)))).sort((a, b) => (b.date === o.date) - (a.date === o.date) || b.date.localeCompare(a.date));
  }
  const NEG = /못|않|없|안\s|아니|거르|덜/, clock = (n) => (n === null || n === undefined ? '' : `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')} `);
  /* 상담녹음으로 쓰는 일지(x.full): 한 칸을 '지금 상태 → 달라진 점 → 필요한 도움' 차례로 쓴다. 끝맺음이 되풀이되지 않게 칸마다 다른 문장을 둔다 */
  const TAIL = { eat: '규칙적인 식사와 충분한 수분 섭취가 이어지도록 살필 필요가 있음.', walk: '다니는 길을 정돈하여 낙상을 예방하도록 함.', body: '무리하지 않는 활동으로 현재의 신체기능을 유지하도록 함.', wc: '화장실을 오갈 때 안전에 유의하도록 함.', wash: '스스로 할 수 있는 부분은 직접 하도록 지원이 필요함.', life: '무리하지 않는 범위에서 일상활동을 이어 가도록 지원이 필요함.', mind: '일상적인 대화와 말벗으로 인지 자극을 이어 가는 것이 좋음.', act: '편안하고 안정된 분위기에서 지낼 수 있도록 함.', home: '생활환경과 돌봄 상황의 변화도 함께 살피기로 함.' };
  /* 불편한 일이 나온 칸의 필요한 도움 */
  const HELP = { eat: '먹기 편한 음식으로 준비하고 식사량과 영양상태를 살필 필요가 있음.', walk: '이동할 때 가까이에서 살펴 낙상을 예방할 필요가 있음.', body: '통증과 기력의 변화를 살피고 무리한 움직임은 피하도록 함.', wc: '배설 상태를 확인하고 청결과 피부 관리에 도움이 필요함.', wash: '어려워하는 부분을 도와 청결을 유지하도록 함.', life: '어려워하는 일은 곁에서 도와 생활에 불편이 없도록 함.', mind: '이해하기 쉬운 말로 천천히 안내하고 익숙한 환경을 유지하도록 함.', act: '불편한 마음을 들어 주며 정서적 안정을 도울 필요가 있음.', home: '안부를 자주 살피고 생활환경의 불편을 덜어 줄 필요가 있음.' };
  /* 녹음에 이야기가 없던 칸 */
  const QUIET = { eat: '식사와 관련하여 달라진 점은 전달되지 않음.', walk: '보행에 대해 별다른 변화는 듣지 못함.', body: '신체기능에 대한 새로운 불편은 이야기되지 않음.', wc: '배뇨·배변과 관련한 불편은 이야기하지 않음.', wash: '위생관리에 대한 변화사항은 따로 전달받지 않음.', life: '일상생활에서 달라졌다는 말은 없었음.', mind: '인지상태에서 새로 나타난 증상은 전해 듣지 못함.', act: '새로운 행동증상에 대한 이야기는 나오지 않음.', home: '가족과 생활환경에 대해 새로 전달된 내용은 없음.' };
  const SLEEP = ['낮 동안 알맞게 움직이고 편안하게 잠들 수 있도록 도울 필요가 있음.', '낮 활동을 함께 하고 잠들기 편한 환경을 마련하도록 함.'];
  const NEEDS = { eat: '영양 섭취', walk: '낙상 예방', body: '통증과 기력 관리', wc: '배뇨·배변 관리', wash: '개인위생 관리', life: '일상생활 지원', mind: '인지기능 유지', act: '정서적 안정', home: '생활환경 살피기' };
  const seasonOf = (d) => { const m = Number(String(d || '').slice(5, 7)); return [12, 1, 2].includes(m) ? '추운 날씨에 실내 온도를 알맞게 유지하고 미끄러운 길에 유의하도록 함.' : [6, 7, 8].includes(m) ? '더운 날씨에 물을 자주 마시고 실내 온도를 알맞게 유지하도록 함.' : ''; };
  /* x: {pieces [{item, by, text, trend, at}], refs 고른 기록 [{src, date, t, to}], now 작성 창에 체크한 상태, trend 직접 고른 변화, want 직접 고른 욕구, replan, off, fog 뜻을 알기 어려운 말, src '메모'·'상담녹음'} */
  function compose(g, x, o) {
    const off = x.off || [], base = off.includes('last') ? baseOf(Object.assign({}, g, { last: null })) : baseOf(g), now = off.includes('now') ? {} : x.now || {}, V = g.visits, cells = [], ask = [], tr = {}, SRC = x.src || '메모', T = (re) => K.keyOf(SP(), re), kind = (o && o.kind) || '방문요양', P = (x.pieces || []).filter((p) => p.item && cut(p.text)), R0 = (x.refs || []).filter((r) => r.to && cut(r.t)); let than = false; const FULL = !!x.full, sleepy = (it) => it.id === 'act' && P.filter((p) => p.item === 'act' && p.bad).every((p) => p.bad === '수면 불편'), heardAny = FULL && ITEMS.some((it) => P.some((p) => p.item === it.id));
    const of = (id) => P.filter((p) => p.item === id), say = (l) => { const own = new Set(l.filter((p) => p.log).map((p) => p.by)).size === 1 ? l.filter((p) => p.log) : [], w = l.filter((p) => !own.includes(p)); return [own.map((p) => `${p.log}.`).join(' '), told(w)].filter(Boolean).join(' '); }, told = (l) => ['본 것', '수급자', '보호자'].map((by) => { const q = l.filter((p) => p.by === by).map((p) => cut(p.text)).join('\n'); return !q ? '' : by === '본 것' ? seen(q) : heard(by, q); }).filter(Boolean).join(' '), whyP = (l) => l.map((p) => `${SRC} ${clock(p.at)}${p.by === '본 것' ? '사회복지사' : p.by}: ${cut(p.raw || p.text)}`), last = (re, t) => !!(g.last && g.last.form && t && alike(g.last.form[re], t)), lent = [], same0 = [], odd = [], bads = (w) => Array.from(new Set(P.filter((p) => p.bad && (!w || p.by === w)).map((p) => p.bad)));
    /* 고른 기록을 이어 붙인다. 한 칸이 200자를 넘지 않는 데까지, 최근 것부터 */
    const cite = (id, head) => { const got = [], over = []; let n = head.length; R0.filter((r) => r.to === id).sort((a, b) => b.date.localeCompare(a.date)).forEach((r) => { const s = seen(cut(r.t).replace(/^(?:오늘|금일|어제|현재)(?:은|는|도)?\s+/, '')), f = s.replace(/[\s.]/g, ''); if (!s || got.concat(over).some((q) => q.f === f) || head.replace(/[\s.]/g, '').includes(f)) return; if (n && n + s.length > LONGEST) { over.push({ r, s, f }); return; } n += s.length + 1; got.push({ r, s, f }); });
      got.sort((a, b) => a.r.date.localeCompare(b.r.date)); const text = got.map((q) => q.s).join(' '); return { text: text && !/^(?:최근|요즘|지난|이번|평소|그동안|\d)/.test(text) ? `그동안 ${text}` : text, why: got.map((q) => `${q.r.src} ${q.r.date.replace(/-/g, '.')}: ${cut(q.r.t)}`), over: over.map((q) => `${q.r.src} ${q.r.date.replace(/-/g, '.')}: ${cut(q.r.t)}`) }; };
    const put = (id, c) => cells.push(Object.assign({ id, no: cells.length + 1, name: CELLS[id], why: [], over: [], tip: '' }, c, { none: c.kind === 'c' ? !c.value.length : c.kind === 'r' ? c.value === null : !c.value }));
    ITEMS.forEach((it) => {
      const R = rowsFor(it), said = SAY[it.id](now, R), l = of(it.id), mine = (x.trend || {})[it.id], hand = mine !== undefined && mine !== '' && mine !== null, ts = l.map((p) => (p.trend === undefined ? trendOf(p.text, it.id) : p.trend)).filter((t) => t !== undefined), auto = said.length && base ? compare(it, now, base.form) : null; let t = hand ? Number(mine) : ts.length ? (ts.includes(1) ? 1 : ts.includes(2) ? 2 : 0) : auto; tr[it.id] = t;
      let move = ''; if (t !== null && (hand || (auto !== null && !ts.length)) && !(hand && ts.includes(t))) { const pre = t && base && !than ? (base.name === '욕구사정' ? '욕구사정 때보다 ' : '지난 방문보다 ') : ''; if (pre) than = true; move = pre + MOVE[it.id][t]; }
      const n = said.length, one = n === 1 && t === 0 && move, state = !n ? '' : one ? `${said[0][0]} ${move}.` : said.map((q, i) => (i % 2 === 0 && i < n - 1 ? q[0] : `${q[1]}.`)).join(' '), head = [state, say(l), one || !move ? '' : `${move}.`].filter(Boolean).join(' '), c = cite(it.id, head), sore = l.some((p) => p.bad), text = [head, c.text, aid(it, now) || (FULL && head ? (sore ? (sleepy(it) ? SLEEP[0] : HELP[it.id]) : TAIL[it.id]) : '')].filter(Boolean).join(' ');
      /* 녹음에 나오지 않은 칸은 지난 기록이나 욕구사정의 상태로 보완한다. 달라졌는지는 짐작하지 않는다 */
      const old = !text && base && FULL ? stateOf(it, base.form) : ''; if (old) { lent.push(it); if (t === null && heardAny) { t = 0; tr[it.id] = 0; } }
      const lastText = (g.last && g.last.form && g.last.form[`${eKey(it)}:why`]) || '', again0 = tr[it.id] === null && sore && !off.includes('last') && l.filter((p) => p.bad).every((p) => lastText.includes(p.log) || lastText.includes(p.bad)); if (again0) { t = 0; tr[it.id] = 0; }
      if (tr[it.id] === null && base && l.length && l.every((p) => p.log) && !l.some((p) => p.bad) && (it.id === 'home' || !aid(it, base.form))) { t = 0; tr[it.id] = 0; same0.push(it); }
      /* 특이사항이 없으면 유지 */
      let calm = false; if (tr[it.id] === null || tr[it.id] === undefined) { if (sore || l.some((p) => sign(p.raw && p.log ? p.log : p.text)) || c.why.some((w) => sign(w.slice(w.indexOf(': ') + 2)))) odd.push(it); else { calm = true; t = 0; tr[it.id] = 0; } }
      const why = whyP(l); if (calm && !(old && heardAny)) why.push('특이사항이 없어 유지로 체크함'); if (again0) why.push(`직전 업무수행일지 ${g.last.date.replace(/-/g, '.')}에도 같은 불편이 적혀 있어 유지로 봄`); if (old) why.push(`${base.name} ${base.date.replace(/-/g, '.')}에 적힌 상태로 보완함${heardAny && t === 0 ? '. 달라졌다는 말이 없어 유지로 둠' : ''}`); if (same0.includes(it)) why.push(`${base.name} ${base.date.replace(/-/g, '.')}와 견주어 나빠졌다는 말이 없어 유지로 둠`); if (n) why.push(`작성 창에 체크한 상태: ${R.filter((r) => has(now, r)).map((r) => K.say(r, now)).join(', ')}`); if (move && !hand && base) why.push(`${base.name} ${base.date.replace(/-/g, '.')}와 견줌`); if (hand) why.push('유지·악화·호전은 직접 고름');
      const a = l.filter((p) => p.by === '수급자'), b = l.filter((p) => p.by !== '수급자'), ta = a.map((p) => trendOf(p.text, it.id)), tb = b.map((p) => trendOf(p.text, it.id)); if (a.length && b.length && (a.some((p) => NEG.test(p.text)) !== b.some((p) => NEG.test(p.text)) || (ta.includes(1) && tb.some((q) => q === 0 || q === 2)) || (tb.includes(1) && ta.some((q) => q === 0 || q === 2)))) ask.push(`${CELLS[it.id]}: 수급자와 ${b[0].by === '보호자' ? '보호자' : '담당자'}가 한 말이 서로 다를 수 있습니다. 두 말을 모두 적었으니 어느 쪽이 맞는지 확인해 주세요.`);
      const rec = fromVisits(it, V); put(it.id, { key: eKey(it), kind: 'e', value: text || (old ? [old, heardAny ? QUIET[it.id] : '', aid(it, base.form) || TAIL[it.id]].filter(Boolean).join(' ') : ''), trend: t, why: why.concat(c.why), over: c.over, tip: rec ? `급여제공기록 ${V.from.slice(5).replace('-', '.')} ~ ${V.to.slice(5).replace('-', '.')}: ${rec}` : '', same: last(`${eKey(it)}:why`, text) });
    });
    const by = (v) => ITEMS.filter((it) => tr[it.id] === v && !cells.find((c) => c.id === it.id).none), nm = (l) => l.map((it) => it.name).join(', '), bad = by(1), up = by(2), keep = by(0), fresh = ITEMS.filter((it) => of(it.id).length || SAY[it.id](now, rowsFor(it)).length), rest = fresh.filter((it) => tr[it.id] === null), wish = of('want');
    { const s = []; const hard = bads(), fine = ITEMS.filter((it) => of(it.id).some((p) => p.log) && !of(it.id).some((p) => p.bad)); if (bad.length || up.length) s.push(`${bad.length ? `${josa(nm(bad), '이/가')} 악화${up.length ? '되고 ' : '됨.'}` : ''}${up.length ? `${josa(nm(up), '이/가')} 호전됨.` : ''}`); if (keep.length) s.push(FULL && keep.length > 4 ? (bad.length || up.length || hard.length ? '그 외 전반적인 상태는 기존 수준으로 유지되고 있음.' : '전반적인 건강상태와 일상생활은 큰 변화 없이 유지되고 있음.') : `${josa(nm(keep), '은/는')} 기존 수준으로 유지되고 있음.`); if (hard.length) { const need = ITEMS.filter((it) => of(it.id).some((p) => p.bad)).map((it) => NEEDS[it.id]); s.unshift(`${josa(hard.slice(0, 5).join(', '), '이/가')} 확인됨.`); s.push(`${josa(need.slice(0, 4).join(', '), '을/를')} 위한 지원이 필요함.`); if (fine.length && !keep.length) s.push(`${fine.map((it) => BRIEF[it.id]).join(', ')}에서는 특별한 불편이 확인되지 않음.`); } else if (rest.length) s.push(`${rest.map((it) => BRIEF[it.id]).join(', ')} 상태를 확인함.`);
      const e = say(of('etc')); if (e) s.push(e); const c = cite('etc', s.join(' ')); if (c.text) s.push(c.text); if (Number(x.replan) === 1 && x.replan !== '' && x.replan !== null) s.push('욕구조사를 다시 실시하고 급여제공계획서를 재작성할 예정임.'); else if (bad.length) s.push(`${josa(bad.map((it) => it.look).join(', '), '을/를')} 지속적으로 관찰하며 필요한 도움을 제공할 계획임.`);
      const text = s.join(' '); put('sum', { key: T(/기타 및 종합의견/), kind: 'T', value: text, why: (fresh.length ? [`위 1~9번에서 확인한 항목: ${nm(fresh)}`] : []).concat(whyP(of('etc')), c.why), over: c.over, same: last(T(/기타 및 종합의견/), text) }); }
    { const told = of('told'), ST = ITEMS.map((it) => it.id), from = ['수급자', '보호자'].filter((w) => P.some((p) => p.by === w && ST.includes(p.item))), heardOf = ITEMS.filter((it) => of(it.id).some((p) => p.by !== '본 것')), asked = P.filter((p) => ['client', 'keeper', 'want'].includes(p.item)), fact = from.length && P.some((p) => p.log), s = [fact ? `${josa(from.length > 1 ? '수급자와 보호자' : from[0], '과/와')} 상담하며 ${heardOf.length > 4 ? '전반적인 생활 상태' : `${heardOf.map((it) => BRIEF[it.id]).join(', ')} 상태`}를 확인함.${from.map((w) => (bads(w).length ? ` ${josa(w, '이/가')} ${josa(bads(w).slice(0, 5).join(', '), '을/를')} 이야기함.` : '')).join('')}${((ok) => (ok.length ? ` ${josa(ok.map((it) => BRIEF[it.id]).join(', '), '은/는')} 불편 없이 지낸다고 함.` : ''))(heardOf.filter((it) => of(it.id).some((p) => p.log) && !of(it.id).some((p) => p.bad || /도움을|병원|입원|수술|휠체어|기저귀|꺼려|거의 하지/.test(p.log || '')) && it.id !== 'home'))}` : from.length ? `${josa(from.length > 1 ? '수급자와 보호자' : from[0], '을/를')} 통해 ${heardOf.map((it) => BRIEF[it.id]).join(', ')} 상태를 확인함.` : '', say(asked), say(told)].filter(Boolean).join(' ');
      put('talk', { key: T(/^상담 내용$/), kind: 'T', value: s, why: (from.length ? [`${from.join('와 ')}가 말한 항목: ${nm(heardOf)}`] : []).concat(whyP(asked), whyP(told)) }); }
    { const rec = [wish.length ? 0 : '', bad.length || up.length ? 2 : ''].filter((v) => v !== ''), all = keep.length === ITEMS.length || (heardAny && keep.length && !rest.length) ? [1] : [], value = Array.isArray(x.want) ? x.want : rec.length ? rec : all; put('want', { key: T(/^수급자 욕구 확인$/), kind: 'c', value, why: Array.isArray(x.want) ? ['직접 고름'] : rec.length ? [wish.length ? `새로 바라는 급여: ${wish.map((p) => cut(p.text)).join(', ')}` : '', bad.length || up.length ? `달라진 항목: ${nm(bad.concat(up))}` : ''].filter(Boolean) : all.length ? [keep.length === ITEMS.length && !lent.length ? '아홉 항목을 모두 유지로 확인함' : '달라졌다는 말이 없어 변화 없음으로 둠'] : [] }); }
    const chose = !(x.replan === '' || x.replan === undefined || x.replan === null), stay = !chose && heardAny && !!g.plan && !wish.length && !bad.length;
    put('again', { key: T(/^급여제공계획 재작성 여부$/), kind: 'r', value: x.replan === 0 || x.replan === 1 || x.replan === '0' || x.replan === '1' ? Number(x.replan) : stay ? 0 : null, why: chose ? ['직접 고름'] : stay ? ['나빠졌거나 새로 바라는 급여가 없어 지금 급여제공계획 유지로 둠'] : [] });
    { const l = ITEMS.filter((it) => bad.includes(it) || of(it.id).some((p) => p.bad) || (SAY[it.id](now, rowsFor(it)).length && aid(it, now))).sort((p, q) => bad.includes(q) - bad.includes(p)).slice(0, 4), s = l.map((it) => (heardAny && of(it.id).some((p) => p.bad) && sleepy(it) ? SLEEP[1] : CARE[it.id])); if (heardAny && !l.length) s.push('현재 급여제공계획에 따라 서비스를 이어 가며 규칙적인 식사와 알맞은 활동을 유지하도록 지원함.'); if (heardAny && seasonOf(g.date)) s.push(seasonOf(g.date)); if (bad.length) s.push('상태가 계속 나빠지면 보호자와 상의하여 진료를 권하도록 함.'); if (wish.length) s.push('새로 바라는 급여를 급여제공계획에 반영할지 검토하기로 함.'); put('care', { key: T(/^급여제공 관련 유의사항/), kind: 'T', value: s.join(' '), why: [l.length ? `악화되었거나 도움이 필요한 항목: ${nm(l)}` : '', wish.length ? `새로 바라는 급여: ${wish.map((p) => cut(p.text)).join(', ')}` : ''].filter(Boolean) }); }
    const pr = off.includes('plan') ? [] : planRows(g.plan, V, kind), give = pr.length ? { id: 'give', no: 0, key: T(/^급여종류별 확인$/), kind: 'g', name: '급여종류별 확인', value: pr, why: [`급여제공계획 ${g.plan.date.replace(/-/g, '.')}`], over: [], tip: '' } : null;
    (x.fog || []).forEach((t) => ask.push(`뜻을 알기 어려운 말: “${t}” 확인한 뒤 알맞은 칸에 적어 주세요.`)); if (lent.length) ask.push(`${base.name} ${base.date.replace(/-/g, '.')}로 채운 칸: ${lent.map((it) => CELLS[it.id]).join(', ')}. 지금도 같은지 확인해 주세요.`); if (stay) ask.push('급여제공계획 재작성 여부: 유지로 두었습니다. 맞는지 확인해 주세요.'); if (odd.length) ask.push(`특이사항이 적혀 있습니다. 유지·악화·호전을 골라 주세요: ${odd.map((it) => CELLS[it.id]).join(', ')}`);
    const none = cells.slice(0, 9).filter((c) => c.none); if (none.length) ask.push(`${NONE}: ${none.map((c) => c.name).join(', ')}`);
    { const l = cells.filter((c) => (c.id === 'want' || c.id === 'again') && c.none).map((c) => c.name); if (l.length) ask.push(`${l.join(', ')}: 근거가 충분하지 않아 비워 두었습니다. 직접 골라 주세요.`); } if (give) { const no = pr.filter((r) => !r[3]).length; ask.push(no ? `급여종류별 확인: ${no}줄은 제공여부를 직접 적어 주세요.` : '급여종류별 확인: 제공으로 채운 줄이 맞는지 살펴보세요.'); }
    return { cells, give, ask, base };
  }
  /* 참고할 기록을 문장으로 나누고, 어느 항목 이야기인지 낱말로 짐작한다(넣을지는 사람이 고른다) */
  const WORD = { eat: /식사|식욕|밥|반찬|영양|체중|음식|드시|삼키|간식/, wc: /소변|대변|배뇨|배변|기저귀|요실금|변비|설사|화장실/, act: /배회|망상|환각|폭언|거부|불안|우울|화를|수면|잠을/, mind: /기억|인지|치매|시간을|날짜|알아보|대화|의사소통|카드|회상|퍼즐|색칠|짝 ?맞추/, walk: /보행|걷|걸음|걸으|이동|낙상|넘어|지팡이|워커|휠체어|산책/, body: /일어|앉|무릎|허리|다리|어깨|통증|관절|힘이|마비|붓/, wash: /세수|세면|양치|구강|목욕|위생|머리|씻|피부/, life: /청소|세탁|빨래|취사|정돈|외출|장보기|설거지/, home: /가족|아들|딸|배우자|이웃|집\s*안|이사|문턱|난방/ };
  const guess = (s) => Object.keys(WORD).find((k) => WORD[k].test(s)) || '';
  function refsOf(g) {
    const out = [], add = (src, date, text) => cuts(text).forEach((s) => { if (s.length > 3 && !out.some((r) => r.t === s)) out.push({ src, date, t: s, guess: guess(s) }); });
    /* 급여제공기록의 특이사항은 읽지 않는다. 상태변화기록은 제목 줄을 빼고, 한 횟수는 옮기지 않는다 */
    (g.weekly || []).forEach((w) => add('상태변화기록', w.written && w.written <= g.date ? w.written : w.week, cuts(w.text).filter((s) => !/(?:내용|기록|결과)(?:입니다|임)?$/.test(s) || s.length > 40).map((s) => s.replace(/\s?\d+\s?회(?:에 걸쳐)?(?=\s?(?:함께|수행|참여|진행|실시))/g, '')).join('\n'))); (g.talks || []).filter((x) => !x.blank).forEach((x) => add('방문상담', x.r.date, x.r.text)); return out.sort((a, b) => b.date.localeCompare(a.date));
  }
  /* 다른 서류에서 쓸 상태 글. tail이 있으면 마지막 토막에 이어 붙인다 */
  function stateOf(it, v, tail) { const l = SAY[it.id](v || {}, rowsFor(it)), n = l.length; if (!n) return ''; if (tail && n === 1) return `${l[0][0]} ${tail}.`; return l.map((x, i) => (i % 2 === 0 && i < n - 1 ? x[0] : `${x[1]}.`)).join(' ') + (tail ? ` ${josa(it.name, '은/는')} ${tail}.` : ''); }
  LTC.autoDuty = { compose, sign, wrote, trendOf, CELLS, NONE, stateOf, partOf, MOVE, refsOf, guess, ITEMS, rowsFor, compare, baseOf, fromNeed, write, planRows, heard, seen, tidy, plain, josa };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
