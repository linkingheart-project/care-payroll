/* 욕구사정 판단근거: 체크한 것과 다른 평가지에서 확인한 사실을 한 줄에 하나씩 적고 마지막 한 줄로 판단한다.
   근거가 있는 칸의 체크도 여기서 정한다. 화면과 무관한 순수 함수만 둔다
   - 체크하지 않은 것을 '없음'이라고 쓰지 않는다. 돌봄 요령은 적지 않는다
   - 체크는 투약 서류·낙상·욕창·인지 평가·업무수행일지에 적힌 것만. 이미 고른 칸은 건드리지 않는다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {}, K = LTC.formKit, josa = (w, p) => LTC.autoDuty.josa(w, p), dot = (d) => String(d || '').replace(/-/g, '.');
  const uniq = (l) => Array.from(new Set(l)), two = (l) => (l.length === 2 ? `${josa(l[0], '과/와')} ${l[1]}` : l.join(', '));
  const bare = (l) => l.replace(/^[가-힣\d]{1,2}[.)]\s*/, ''), rows = () => K.rowsOf(K.SPECS.need), find = (sec, re) => rows().find((r) => r.type !== 'h' && r.secNo === sec && re.test(r.label));
  const arr = (v, r) => (r && v[r.key] !== undefined ? [].concat(v[r.key]).map(Number) : []), lv = (v, sec, re) => { const r = find(sec, re); return r && v[r.key] !== undefined ? Number(v[r.key]) : null; };
  const on = (v, sec, re, i) => arr(v, find(sec, re)).includes(i), named = (v, sec, re, word) => { const r = find(sec, re); return arr(v, r).some((i) => word.test(r.opts[i].label)); };
  /* 다른 평가지에서 고른 점수 */
  const pt = (rec, type, re) => { const r = rec && K.SPECS[type] && K.rowsOf(K.SPECS[type]).find((q) => q.type === 'p' && re.test(q.label)); return r && (rec.form || {})[r.key] !== undefined ? Number(rec.form[r.key]) : null; };
  const total = (rec, type) => { if (!rec) return null; const t = K.total(K.SPECS[type], rec.form || {}); return t === null || t === undefined ? (rec.score === undefined || rec.score === '' ? null : Number(rec.score)) : t; };
  /* 인지 영역마다 [얻은 점수, 만점] */
  function areas(rec) { const by = {}; if (rec) K.rowsOf(K.SPECS.cog).filter((r) => r.type === 'n' && (rec.form || {})[r.key] !== undefined).forEach((r) => { const a = (r.sub || '').replace(/\s*\(.*$/, ''); by[a] = by[a] || [0, 0]; by[a][0] += Number(rec.form[r.key]) || 0; by[a][1] += Number(r.max); }); return by; }
  const cogWay = (rec) => { const r = K.rowsOf(K.SPECS.cog).find((q) => q.label === '평가 방법'), v = rec && (rec.form || {})[r.key]; return v === undefined || v === null ? null : Number(v); };
  const fallSay = (t) => (t >= 11 ? '낙상 위험이 높음' : t >= 5 ? '낙상 위험이 있음' : '낙상 위험이 낮음'), soreSay = (t) => (t <= 12 ? '욕창 위험이 높음' : t <= 18 ? '욕창 위험이 있음' : '욕창 위험이 낮음');
  const fallLine = (x) => { const t = total(x.fall, 'fall'); return t === null ? '' : `낙상위험도 평가(${dot(x.fall.date)}) 결과 ${t}점으로 ${fallSay(t)}`; }, soreLine = (x) => { const t = total(x.sore, 'sore'); return t === null ? '' : `욕창위험도 평가(${dot(x.sore.date)}) 결과 ${t}점으로 ${soreSay(t)}`; };
  function cogLine(x) { const w = cogWay(x.cog); if (!x.cog) return ''; if (w === 2) return `인지기능평가는 치매진단 자료로 대신함(${dot(x.cog.date)})`; if (w === 3) return `검사하기 어려운 상태로 인지기능 점수는 확인하지 못함(${dot(x.cog.date)})`; const t = total(x.cog, 'cog'); return t === null ? '' : `인지기능평가(${dot(x.cog.date)}) 결과 ${t}점으로 확인됨`; }

  const illOf = (v) => rows().filter((r) => r.secNo === 1 && (r.sub || '').includes('보유질환') && r.label !== '보유질환').flatMap((r) => arr(v, r).map((i) => r.opts[i].label.replace(/\(.*\)$/, '')));

  /* 약의 쓰임마다 [하는 일, 흔히 살피는 부작용]. 낱낱의 약이 아니라 같은 쓰임의 약에서 흔한 것만 적는다 */
  const DRUGS = { 고혈압: ['혈압을 낮춤', '어지러움, 두통, 부종'], 당뇨: ['혈당을 조절함', '저혈당, 소화불량, 설사'], 고지혈증: ['콜레스테롤을 낮춤', '근육통, 소화불량'], 치매: ['치매 증상을 완화함', '오심, 설사, 어지러움, 불면'], 파킨슨병: ['떨림과 몸이 굳는 증상을 완화함', '오심, 어지러움, 졸림'], '혈전 예방': ['피가 굳는 것을 막음', '멍, 출혈, 위장장애'], 전립선비대: ['소변 보기 불편한 증상을 완화함', '일어설 때 어지러움'], '과민성 방광': ['소변이 잦고 급한 증상을 완화함', '입마름, 변비'], 골다공증: ['뼈가 약해지는 것을 늦춤', '위장장애, 근육통'], 우울증: ['우울한 기분을 완화함', '오심, 졸림, 어지러움'], 불안: ['불안과 긴장을 완화함', '졸림, 어지러움'], 수면장애: ['잠드는 것을 도움', '졸림, 어지러움'], 갑상선질환: ['갑상선호르몬을 보충함', '두근거림, 손떨림, 불면'], 관절염: ['관절 통증과 염증을 완화함', '위장장애, 부종'], 통증: ['통증을 완화함', '오심, 졸림, 위장장애'], 천식: ['기도의 염증을 완화함', '두통, 복통'], 변비: ['배변을 도움', '복부팽만, 설사'] };
  /* 투약중인 약품: 이름 / 효능 / 주의할 부작용 */
  const drugList = (m) => (m && m.drugs && m.drugs.length ? ['투약중인 약품'].concat(m.drugs.slice(0, 15).map((d) => `${d.name}${d.mg ? ` ${d.mg}mg` : ''} / ${DRUGS[d.use] ? `${DRUGS[d.use][0]} / ${DRUGS[d.use][1]} 가능함` : `${d.use} / 부작용은 약봉투의 안내를 확인해야 함`}`)) : []);

  /* ---------- 판단근거 쓰는 법: 센터가 실제로 쓰던 평가지를 따른다 ----------
     면담·관찰·평가지·투약 서류에서 확인한 사실을 한 줄에 하나씩 적고, 까닭이 이어지는 것을 잇고, 마지막 한 줄만 '~ 상태로 판단됨'으로 맺는다.
     도움을 주는 요령(~해야 함)은 적지 않는다. 그것은 급여제공계획에 적을 말이다 */
  const sure = (t, w) => { const e = w || '확인됨'; return t.replace(/좋지 않음$/, `좋지 않은 것으로 ${e}`).replace(/(있|없|않)음$/, `$1는 것으로 ${e}`).replace(/높음$/, `높은 것으로 ${e}`).replace(/낮음$/, `낮은 것으로 ${e}`).replace(/(필요|양호|불량|원활|가능)함$/, `$1한 것으로 ${e}`).replace(/느낌$/, `느끼는 것으로 ${e}`).replace(/임$/, `인 것으로 ${e}`).replace(/([^망])함$/, `$1하는 것으로 ${e}`); };
  const state = (t) => (/나타나고 있음$/.test(t) ? t : t.replace(/좋지 않음$/, '좋지 않은 상태임').replace(/(있|없|않)음$/, '$1는 상태임')).replace(/높음$/, '높은 상태임').replace(/낮음$/, '낮은 상태임').replace(/(필요|양호|불량|원활)함$/, '$1한 상태임');
  const T = () => LTC.autoNeed.tool, few = (l, n) => (l.length > n ? `${l.slice(0, n).join(', ')} 등` : two(l)), judge = (t) => `전반적으로 ${t} 상태로 판단됨`;
  /* 누구와 이야기했는지: 면담자 칸 */
  const asked = (v) => { const a = arr(v, rows().find((r) => r.label === '면담자' || /면담자$/.test(r.label))), c = a.includes(0), k = a.includes(1) || a.includes(2); return c && k ? '수급자와 보호자 면담 결과' : k ? '보호자 면담 결과' : '면담 결과'; };
  /* 몸을 움직이기 어려운 까닭: 다른 구역에서 체크한 것 */
  const bodyWhy = (v) => { const out = []; [[/관절구축/, '관절구축'], [/운동장애/, '운동장애'], [/마비/, '마비']].forEach(([re, n]) => { if (arr(v, find(3, re)).some((i) => i > 0)) out.push(n); }); if (arr(v, find(4, /통증간호/)).some((i) => i > 0)) out.push('통증'); if (lv(v, 3, /^보행상태$/) >= 2) out.push('보행 불안정'); return out; };
  const lows = (c) => `${c.slice(0, 3).map((t) => t.replace(/ 저하$/, '')).join('·')} 저하`;
  const cogSay = (v) => T().cogs(v).map((t) => t.replace(/^.* (?=\S+ 저하$)/, '')), acts = (v) => T().names(v, find(5, /행동증상/)).filter((t) => t !== '없음'), moods = (v) => T().names(v, find(5, /심리증상/)).filter((t) => t !== '없음');
  /* 구역마다 {from 첫말(그 줄의 말로 고른다), more 이어 적을 사실, end 판단 한 줄} */
  const WHY = {
    1: (v, x) => { const more = [], ill = T().ills(v), m = x.med, mi = arr(v, find(1, /^복약/)), took = mi.some((i) => i > 0), c = cogSay(v), bad = on(v, 1, /영양상태/, 1), fine = on(v, 1, /영양상태/, 0), n = pt(x.sore, 'sore', /영양/), kg = find(1, /키\/체중/), w = kg && String(v[`${kg.key}:1`] || '').trim().replace(/kg$/i, '');
      if (m && m.drugs && m.drugs.length) { const u = uniq((m.use || []).filter((t) => t && !/확인|모름|기타/.test(t))); more.push(`투약 서류(${m.from.map(dot).join(', ')}) 확인 결과 ${u.length ? `${few(u, 4)}${/등$/.test(few(u, 4)) ? '' : ' 관련'} ` : ''}약 ${m.drugs.length}가지를 복용하고 있음`); } else if (took && m === false) more.push('투약 서류가 첨부되지 않아 약 이름과 효능은 확인하지 못함');
      if (took && lv(v, 2, /약 챙겨/) > 0) more.push(`${c.length ? `${josa(c[0], '으로/로')} ` : ''}약을 스스로 챙기기 어려운 것으로 파악됨`); if (pt(x.fall, 'fall', /약복용/) === 4 && !(m && m.drugs && m.drugs.length < 3)) more.push('세 가지 이상의 약을 복용하고 있어 어지러움이나 졸림이 나타날 수 있는 상태임'); if (w) more.push(`현재 체중은 ${w}kg으로 확인됨`); if (bad && (n === 1 || n === 2)) more.push('욕창위험도 평가에서도 영양이 부족한 것으로 확인됨');
      const care = took ? '복약 관리와 건강상태에 대한 지속적인 관찰' : '건강상태에 대한 지속적인 관찰', long = ill.length > 1 ? '여러 만성질환이 있어' : ill.length ? `${josa(ill[0], '이/가')} 있어` : '';
      return { from: [[/앓고|복용|질환은/, asked(v)], [/구강|틀니|치아|구취|잇몸/, '관찰 결과']], more, end: bad ? judge(`${ill.length ? `${josa(few(ill, 2), '과/와')} 함께 ` : ''}영양 섭취가 충분하지 않아 식사량과 건강상태에 대한 지속적인 관찰이 필요한`) : ill.length ? judge(`${fine ? '영양 섭취는 안정적이나 ' : ''}${long} ${care}이 필요한`) : fine ? judge('영양과 건강이 안정적으로 유지되고 있는') : '' }; },
    2: (v, x) => { const more = [], b = T().helped(v, 'BASIC'), t = T().helped(v, 'TOOL'), y = bodyWhy(v), hard = b.filter((n) => /갈아입기|화장실|씻기/.test(n)), w = pt(x.sore, 'sore', /습기/), pad = [/배뇨방법/, /배변방법/].some((re) => on(v, 2, re, 2)), self = [/세수/, /양치/, /식사하기/, /옷 벗고/, /화장실/, /몸 씻기/].some((re) => lv(v, 2, re) === 0);
      if (y.length && hard.length) more.push(`${josa(few(y, 3), '으로/로')} 인해 ${hard.join(', ')} 동작에 제한이 있는 것으로 파악됨`); if (w !== null && w <= 3) more.push('욕창위험도 평가에서도 피부가 젖어 있는 때가 있는 것으로 확인됨');
      const what = b.length && t.length ? '신체활동과 가사, 외출' : b.length ? '신체활동' : t.length ? '가사와 외출' : ''; return { from: [[/할 수 있|도움이 필요/, '관찰 결과'], [/배뇨|배변|요실금|변실금|변비|설사|기저귀|요의|변의/, asked(v)]], more, end: what ? judge(`${self ? '기본적인 동작은 일부 스스로 하고 있으나 ' : ''}${what}에 ${pad ? '도움과 배설 후 위생관리가' : '지속적인 도움이'} 필요한`) : self ? judge('기본적인 일상생활을 스스로 유지하고 있는') : '' }; },
    3: (v, x) => { const more = [], w = lv(v, 3, /^보행상태$/), hx = pt(x.fall, 'fall', /낙상경험/), wk = pt(x.fall, 'fall', /걸음걸이/), ac = pt(x.sore, 'sore', /활동상태/), mv = pt(x.sore, 'sore', /움직임/), t = total(x.fall, 'fall'), fell = on(v, 3, /낙상/, 1) || hx > 0, aid = T().helped(v, 'BODY');
      if (t !== null) more.push(state(fallLine(x))); if (hx === 4) more.push('낙상위험도 평가에서 세 번 이상 넘어진 일이 있는 것으로 확인됨'); if (wk === 4) more.push('서 있거나 걸을 때 균형을 잡기 어려운 모습이 확인됨'); else if (wk === 3) more.push('일어서거나 걸을 때 어지러움이 있는 것으로 확인됨'); if (ac !== null && ac <= 3 && !(ac === 1 && w === 4)) more.push({ 1: '하루 대부분을 누워서 지내고 있음', 2: '의자에 앉아 지내는 시간이 많고 걷는 활동이 제한적임', 3: '짧은 거리만 걸을 수 있어 하루 활동량이 적은 편임' }[ac]); if (mv !== null && mv <= 2) more.push('스스로 자세를 바꾸는 데 제한이 있음');
      const why = [w >= 1 && w < 4 ? '보행 불안정' : '', fell ? '낙상경험' : ''].filter(Boolean); return { from: [[/보행|부축/, '관찰 결과'], [/넘어진/, asked(v)]], more, end: w === 4 ? judge('스스로 움직이기 어려워 자세 변경과 이동 전반에 도움이 필요한') : why.length ? judge(`${josa(two(why), '으로/로')} 낙상 위험이 있어 이동 시 부축과 관찰이 필요한`) : t !== null && t >= 5 ? judge('낙상 위험이 있어 이동 시 관찰이 필요한') : aid.length ? judge(`${few(aid, 2)} 동작에 도움이 필요한`) : w === 0 ? judge('신체기능이 비교적 유지되고 있는') : '' }; },
    4: (v, x) => { const more = [], t = total(x.sore, 'sore'), se = pt(x.sore, 'sore', /감각/), fr = pt(x.sore, 'sore', /마찰력/), pain = arr(v, find(4, /통증간호/)).some((i) => i > 0), sore = on(v, 4, /피부간호/, 1), care = [/호흡기간호/, /소화기간호/, /배뇨간호/, /배변간호/, /내분비간호/].some((re) => arr(v, find(4, re)).some((i) => i > 0));
      if (t !== null) more.push(state(soreLine(x))); if (se !== null && se <= 3) more.push('불편한 느낌을 말로 표현하기 어려운 때가 있는 것으로 확인됨'); if (fr !== null && fr <= 2) more.push('자세를 바꾸거나 옮겨 앉을 때 피부가 쓸릴 수 있는 상태임');
      const w = [pain ? '통증' : '', t !== null && t <= 18 && !sore ? '욕창 위험' : ''].filter(Boolean); return { from: [[/통증/, asked(v)], [/욕창이|간호/, '관찰 결과']], more, end: sore ? judge('욕창 부위의 처치와 피부 상태에 대한 지속적인 관찰이 필요한') : care ? judge(`간호 처치가 이어지고 있어 ${w.length ? `${josa(two(w), '과/와')} 함께 ` : ''}의료기관과의 연계와 관찰이 필요한`) : w.length ? judge(`${two(w)}에 대한 지속적인 관찰이 필요한`) : arr(v, find(4, /피부간호/)).includes(0) ? judge('피부와 건강상태가 안정적으로 유지되고 있는') : '' }; },
    5: (v, x) => { const more = [], c = cogSay(v), b = acts(v), m = moods(v), by = areas(x.cog), low = Object.keys(by).filter((a) => by[a][1] && by[a][0] / by[a][1] <= 0.5), t = total(x.cog, 'cog'), way = cogWay(x.cog) || 0, full = Object.values(by).reduce((a, q) => a + q[1], 0), u = lv(v, 5, /이해능력/);
      if (x.cog) more.push(way < 2 && t !== null ? `인지기능평가(${dot(x.cog.date)}) 결과 ${full ? `${full}점 중 ` : ''}${t}점이${low.length ? `며 ${low.slice(0, 4).join(', ')} 점수가 낮은 것으로 확인됨` : '고 영역별로 크게 낮은 점수는 없는 것으로 확인됨'}` : cogLine(x));
      return { from: [[/저하|인지기능은|증상/, asked(v)], [/이해|표현|의사소통/, '면담 중']], more, end: b.length ? judge(`${c.length ? `${josa(lows(c), '과/와')} 행동증상으로` : '행동증상으로'} 곁에서 지속적인 관찰과 안내가 필요한`) : c.length ? judge(`${josa(lows(c), '으로/로')} 일상생활에서 반복적인 안내와 확인이 필요한`) : m.length ? judge(`${josa(two(m.slice(0, 2)), '으로/로')} 정서적 지지가 필요한`) : u > 0 && u < 4 ? judge('의사소통할 때 반복 설명과 확인이 필요한') : on(v, 5, /인지기능/, 0) ? judge('인지기능과 의사소통이 안정적으로 유지되고 있는') : '' }; },
    6: (v) => { const alone = on(v, 6, /동거인/, 0), bi = lv(v, 6, /부양부담/), rel = arr(v, find(6, /주 수발자의 관계/)).length; return { from: [[/생활하고|돌보고|자녀는/, asked(v)]], more: [], end: bi >= 3 ? judge('가족의 돌봄은 이어지고 있으나 수발 부담이 커 재가급여를 통한 부담 경감이 필요한') : alone ? judge(`${rel ? '가족의 돌봄이 있으나 ' : ''}혼자 생활하고 있어 안부 확인과 정서적 지지가 필요한`) : bi === 1 || bi === 2 ? judge('가족의 지지체계는 유지되고 있으나 수발 부담이 늘어날 가능성이 있는') : bi === 0 || rel ? judge('가족의 지지체계가 안정적으로 유지되고 있는') : '' }; },
    7: (v, x) => { const R = (re) => lv(v, 7, re), more = [], risk = [R(/계단/) === 0 && '계단', R(/문턱/) === 0 && '문턱', R(/조명/) === 1 && '어두운 조명', R(/바닥/) === 1 && '불량한 바닥 상태'].filter(Boolean), lack = [/좌변기/, /온수/, /샤워기/, /세면대/].some((re) => R(re) === 1) || R(/화장실 위치/) === 1, t = total(x.fall, 'fall'); if (R(/엘리베이터/) === 1 && R(/층수/) > 1 && lv(v, 3, /^보행상태$/) > 0) more.push('엘리베이터가 없고 보행이 불안정하여 외출에 제한이 있는 것으로 파악됨'); if (risk.length && t >= 5) more.push(`${josa(two(risk), '은/는')} 낙상위험도 평가에서 확인된 낙상 위험을 높이는 요인으로 파악됨`);
      return { from: [[/거주|위험이|양호|불량|화장실|갖추|없/, '방문 관찰 결과']], more, end: risk.length ? judge(`${risk.length > 1 ? '실내에 낙상 위험요인이 있어' : `${josa(risk[0], '이/가')} 낙상 위험요인이 되고 있어`} 환경 정비와 이동 시 관찰이 필요한`) : lack ? judge('위생시설이 충분하지 않아 씻기와 배설에 불편이 있는') : [/조명/, /바닥/, /주방/].some((re) => R(re) === 0) ? judge('주거환경이 양호하게 유지되고 있는') : '' }; },
    8: (v) => { const g = (re) => arr(v, find(8, re)).length, h = (g(/신체활동 지원/) || g(/방문목욕/) || g(/기능회복/) ? T().helped(v, 'BASIC').concat(T().helped(v, 'BODY')) : []).concat(g(/일상생활 지원/) ? T().helped(v, 'TOOL') : []), bi = lv(v, 6, /부양부담/); return { from: [[/희망|바라/, asked(v)]], more: [], end: h.length ? `${few(h, 3)}에 도움이 필요한 현재 상태${bi >= 2 ? '와 보호자의 수발 부담' : ''}을 고려할 때 요청한 급여가 필요한 것으로 판단됨`.replace('상태을', '상태를') : '' }; },
    9: (v, x) => { const more = [], f = total(x.fall, 'fall'), s = total(x.sore, 'sore'), c = (cogWay(x.cog) || 0) < 2 ? total(x.cog, 'cog') : null, b = acts(v), bi = lv(v, 6, /부양부담/), p = [f === null ? '' : `낙상위험도 ${f}점`, s === null ? '' : `욕창위험도 ${s}점`, c === null ? '' : `인지기능평가 ${c}점`].filter(Boolean), risk = [f >= 5 && f !== null ? '낙상' : '', s !== null && s <= 18 ? '욕창' : ''].filter(Boolean);
      if (p.length) more.push(`${josa(p.join(', '), '으로/로')} ${f === null && s === null ? '확인됨' : risk.length ? `${risk.join('과 ')} 위험이 있는 상태임` : '낙상과 욕창 위험은 낮은 상태임'}`.replace(/낙상과 욕창 위험은/, f === null ? '욕창 위험은' : s === null ? '낙상 위험은' : '낙상과 욕창 위험은')); if (b.length) more.push(`${josa(few(b, 2), '이/가')} 있어 곁에서 살피는 시간이 필요한 상태임`); if (bi >= 2) more.push(bi >= 3 ? '보호자의 수발 부담이 커 부담 경감을 위한 지원이 요구됨' : '가족의 돌봄은 유지되고 있으나 보호자의 수발 부담이 있는 상태임');
      return { from: [], more, end: '' }; },
  };
  /* 사실 줄 → 들은 말과 본 것 → 이어지는 사실 → 판단 한 줄. 한 구역 8줄, 종합의견 9줄까지 */
  function lines(n, v, x, facts, said, end) {
    const cut = (t) => String(t || '').trim().replace(/[.\s]+$/, ''), split = (t) => String(t || '').split(/\.\s+|\n/).map(cut).filter(Boolean), talk = said.flatMap((t) => String(t).split('\n')).map(cut).filter(Boolean), base = uniq(facts.flatMap(split)); if (!base.length) return uniq(talk);
    const W = WHY[n](v, x), used = new Set(); let head = base.map((t) => { const f = W.from.find(([re]) => re.test(t)); if (!f || used.has(f[1])) return n === 9 ? t : state(t); used.add(f[1]); return `${f[1]} ${sure(t)}`; });
    if (n === 2) head = head.map((t) => t.replace(/([이가]) 있으나 화장실을 이용하고 있으며 배변기능은 양호하여 화장실을 이용하고/, '$1 있으나 배뇨와 배변은 모두 화장실에서 하고'));
    if (n === 6) head = head.map((t) => t.replace(/^(가끔 돌봄에.*|돌봄에.*) 느낌$/, '주 수발자는 $1 느끼는 것으로 파악됨').replace(/^돌봄에 부담을 느끼지 않는 상태임$/, '주 수발자는 돌봄에 부담을 느끼지 않는 것으로 파악됨').replace(/^돌봄 부담은 거의 없는 상태임$/, '주 수발자의 돌봄 부담은 거의 없는 것으로 파악됨'));
    if (n === 9) head = head.map((t, i) => (i ? state(t) : state(t.replace(/^장기요양 (\S+급)이며 /, '본 수급자는 $1으로 ').replace(/^장기요양 (\S+급)임$/, '본 수급자는 $1임'))));
    if (n === 6 || n === 9) head = head.map((t) => t.replace(/^(.*)(?:이|가) 주로 돌보고 있는 상태임$/, (m, a) => `주 수발자는 ${josa(a, '으로/로')} 확인됨`));
    const last = n === 9 ? (end ? cut(end).replace(/^안정적인 재가생활을 위해 (.*)[이가] 필요함$/, '종합적으로 안정적인 재가생활을 위해 $1을 중심으로 한 지속적인 급여 제공이 필요한 상태로 판단됨') : '') : W.end, max = n === 9 ? 9 : 8, room = max - head.length - talk.length - (last ? 1 : 0);
    return uniq(head.concat(talk, uniq(W.more.filter(Boolean)).slice(0, Math.max(0, room)), last ? [last] : []));
  }
  /* 그 구역 글에 함께 본 자료(근거에 적는다) */
  const WITH = { 1: ['med', 'fall', 'sore'], 2: ['sore'], 3: ['fall', 'sore'], 4: ['sore'], 5: ['cog', 'fall'], 7: ['fall'], 9: ['fall', 'sore', 'cog'] }, TITLE = { fall: '낙상위험도', sore: '욕창위험도', cog: '인지기능평가' };
  const seen = (n, x) => (WITH[n] || []).filter((k) => x[k]).map((k) => (k === 'med' ? `함께 본 투약 서류: ${x.med.from.map(dot).join(', ')}` : `함께 본 ${TITLE[k]}: ${dot(x[k].date)}`));

  /* ---------- 근거가 있는 칸 체크 ---------- */
  const FROM = { fall: '낙상위험도', sore: '욕창위험도', cog: '인지기능평가', duty: '업무수행일지', med: '투약 서류' };
  /* x {med, fall, sore, cog, duty} → [{key, value, more, name, say, src}] 비어 있는 칸만 */
  function evidence(form, x) {
    const v = form || {}, out = [], empty = (r) => v[r.key] === undefined || (Array.isArray(v[r.key]) && !v[r.key].length), add = (r, value, src, more) => { if (!r || !empty(r)) return; const had = out.find((q) => q.key === r.key); if (had) { if (r.type === 'c') had.value = uniq(had.value.concat(value)).filter((i, _, a) => i !== 0 || a.length === 1).sort((a, b) => a - b); return; } out.push({ key: r.key, value: r.type === 'c' ? [].concat(value) : value, more: more || {}, r, name: bare(r.label), src }); }, at = (k) => `${FROM[k]} ${dot(x[k].date)}`;
    if (x.med) { const src = `투약 서류 ${x.med.from.map(dot).join(', ')}`, r = find(1, /^복약/), more = {}; Object.keys(x.med.text || {}).forEach((i) => { more[`${r.key}:${i}`] = x.med.text[i]; }); add(r, x.med.on, src, more);
      /* 약 쓰임이 병 이름과 똑같은 것만 */
      (x.med.use || []).forEach((u) => { if (!/^(고혈압|당뇨|고지혈증|치매|파킨슨병|골다공증|전립선비대|천식|만성폐쇄성폐질환|협심증|만성신부전)$/.test(u)) return; const q = rows().find((r2) => r2.secNo === 1 && /보유질환/.test(r2.sub || '') && r2.label !== '보유질환' && r2.opts.some((o) => o.label.replace(/\(.*\)$/, '') === u)); if (q) add(q, [q.opts.findIndex((o) => o.label.replace(/\(.*\)$/, '') === u)], src); }); }
    if (x.cog) { if (cogWay(x.cog) === 2) add(find(1, /^뇌신경계$/), [1], at('cog')); else if ((cogWay(x.cog) || 0) < 2) { const by = areas(x.cog), low = (a) => by[a] && by[a][1] && by[a][0] / by[a][1] <= 0.5, r = find(5, /인지기능/), l = [['기억력', 1], ['지남력', 2], ['주의력', 5]].filter(([a]) => low(a)).map(([, i]) => i), all = Object.values(by); if (l.length) add(r, l, at('cog')); else if (all.length === 6 && all.every(([a, b]) => a / b >= 0.7)) add(r, [0], at('cog')); } }
    if (x.sore) { const n = pt(x.sore, 'sore', /영양/), a = pt(x.sore, 'sore', /활동상태/); if (n >= 3) add(find(1, /영양상태/), [0], at('sore')); else if (n) add(find(1, /영양상태/), [1], at('sore')); if (a === 1) add(find(3, /^보행상태$/), [4], at('sore')); }
    if (x.fall) { const h = pt(x.fall, 'fall', /낙상경험/); if (h === 0) add(find(3, /낙상/), [0], at('fall')); }
    /* 업무수행일지의 같은 이름, 같은 보기 칸(석 달 안의 것만 받는다) */
    if (x.duty) K.rowsOf(K.SPECS.duty).filter((d) => 'src'.includes(d.type) && (x.duty.form || {})[d.key] !== undefined && K.say(d, x.duty.form)).forEach((d) => { const r = rows().find((q) => q.type === d.type && 'src'.includes(q.type) && bare(q.label) === bare(d.label) && JSON.stringify((q.opts || []).map((o) => o.label)) === JSON.stringify((d.opts || []).map((o) => o.label))); if (!r) return; const more = {}; Object.keys(x.duty.form).forEach((k) => { if (k !== d.key && (k.startsWith(`${d.key}:`) || k.startsWith(`${d.key}>`)) && k !== `${d.key}:why`) more[r.key + k.slice(d.key.length)] = x.duty.form[k]; }); add(r, x.duty.form[d.key], at('duty'), more); });
    return out.map((q) => ({ key: q.key, value: q.value, more: q.more, name: q.name, sec: q.r.secNo, src: q.src, say: K.say(q.r, Object.assign({ [q.key]: q.value }, q.more)) }));
  }
  const valuesOf = (list) => Object.assign({}, ...list.map((q) => Object.assign({ [q.key]: q.value }, q.more)));
  LTC.needLines = { drugList, lines, seen, evidence, valuesOf, areas, total, fallSay, soreSay, fallLine, soreLine, cogLine, cogWay, pt, illOf };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
