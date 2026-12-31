/* 기초평가(욕구사정·낙상위험도·욕창위험도·인지기능) 자동작성: 서식에 체크한 것과 면담에서 적은 말을 정해 둔 문장 틀에 끼워 '의견 및 판단근거'와 특이사항을 만든다.
   같은 것을 체크하면 언제나 같은 글이 나온다. 화면과 무관한 순수 함수만 둔다
   - 체크하지 않은 칸은 '없음'으로 쓰지 않고 '확인 필요'에 남긴다
   - 낙상 고위험은 넘어진 일이 아니고, 욕창 고위험은 욕창이 생긴 것이 아니며, 인지 점수는 치매 진단이 아니다. 글에도 그렇게 적는다
   - 구역마다 맺는말을 다르게 두어 같은 말이 되풀이되지 않게 한다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {}, K = LTC.formKit, A = LTC.autoDuty, G = LTC.gather, josa = A.josa, SP = () => K.SPECS.need;
  const cut = (t) => String(t || '').trim().replace(/[.\s]+$/, ''), two = (l) => (l.length === 2 ? `${josa(l[0], '과/와')} ${l[1]}` : l.join(', ')), uniq = (l) => Array.from(new Set(l));
  const has = (v, r) => !!r && v[r.key] !== undefined && !(Array.isArray(v[r.key]) && !v[r.key].length), arr = (v, r) => (has(v, r) ? [].concat(v[r.key]).map(Number).sort((a, b) => a - b) : []);
  const find = (sec, re, sub) => K.rowsOf(SP()).find((r) => r.type !== 'h' && r.secNo === sec && re.test(r.label) && (!sub || sub.test(r.sub)));
  const txt = (v, r, i) => cut(v[`${r.key}:${i}`]), subOf = (v, r, i) => (v[`${r.key}>${i}`] || []).map((j) => r.opts[i].sub[j]);
  /* 고른 보기의 이름: 괄호 설명은 빼고, 직접 적은 말이 있으면 그 말을 쓴다 */
  const names = (v, r) => arr(v, r).map((i) => { const l = r.opts[i].label.replace(/\(.*\)$/, ''), t = txt(v, r, i); return l === '기타' ? t : t ? `${l}(${t})` : l; }).filter(Boolean);
  /* 문장을 잇는다. 토막은 [이어지는 꼴, 맺는 꼴] */
  const chain = (l) => { const out = []; for (let i = 0; i < l.length; i += 2) out.push(l[i + 1] ? `${l[i][0]} ${l[i + 1][1]}` : l[i][1]); return out.join('. '); }, it = (a, mid, end) => [a + mid, a + end], dot = (t) => (t ? `${t}.` : '');
  /* 도움 수준 네 가지: '세수, 양치는 스스로 할 수 있으나 목욕은 전적인 도움이 필요함' */
  const NEED = ['', '지시나 준비 도움', '직접 도움', '전적인 도움'];
  function levels(v, list) {
    const by = [[], [], [], []]; list.forEach(([r, n]) => { if (has(v, r)) by[Number(v[r.key])].push(n); }); const need = [1, 2, 3].filter((x) => by[x].length), self = by[0].length ? josa(two(by[0]), '은/는') : '';
    if (!self && !need.length) return ''; if (!need.length) return `${self} 스스로 할 수 있음`; const t = need.map((x, i) => `${josa(two(by[x]), '은/는')} ${NEED[x]}${i < need.length - 1 ? '' : '이 필요함'}`).join(', ');
    return self ? `${self} 스스로 할 수 있으나 ${t}` : t;
  }
  const BASIC = [[2, /세수/, '세수'], [2, /양치/, '양치질'], [2, /식사하기/, '식사'], [2, /삼키기/, '음식 삼키기'], [2, /옷 벗고/, '옷 갈아입기'], [2, /화장실/, '화장실 이용'], [2, /몸 씻기/, '몸 씻기']], TOOL = [[2, /청소/, '청소'], [2, /식사 준비/, '식사 준비'], [2, /빨래/, '빨래'], [2, /교통수단/, '교통수단 이용'], [2, /약 챙겨/, '약 챙겨 먹기'], [2, /물건사기/, '장보기']], BODY = [[3, /돌아눕기/, '돌아눕기'], [3, /일으켜 앉기/, '일어나 앉기'], [3, /일어서기/, '바닥에서 일어서기'], [3, /실내 보행/, '실내 보행']];
  const rowsL = (L) => L.map(([s, re, n]) => [find(s, re), n]), helped = (v, L) => rowsL(L).filter(([r]) => has(v, r) && Number(v[r.key]) > 0).map(([, n]) => n), selfs = (v, L) => rowsL(L).some(([r]) => has(v, r) && Number(v[r.key]) === 0);
  const ILL = [/^뇌신경계/, /^호흡·순환/, /^내분비·대사/, /^근골격계/, /^비뇨생식/, /^감각계/, /^감염/, /^기타 질환/];
  const ills = (v) => ILL.flatMap((re) => names(v, find(1, re))).map((x) => (/후유증$/.test(x) || !/^골절/.test(x) ? x : `${x} 후유증`)), noIll = (v) => arr(v, find(1, /^보유질환$/)).includes(0);
  /* 보행: 보장구 이름까지 */
  function walk(v) {
    const r = find(3, /^보행상태$/), t = find(3, /^보장구 종류$/); if (!has(v, r)) return null; const tool = josa(two(names(v, t).map((x) => x.replace('성인용 ', ''))) || '보장구', '을/를'), i = arr(v, r)[0];
    return [it('스스로 보행할 수 있', '으며', '음'), it(`${tool} 사용하여 스스로 보행할 수 있`, '으며', '음'), it('부축을 받아 보행하고 있', '으며', '음'), it(`${tool} 사용하고 부축을 받아 보행하고 있`, '으며', '음'), it('스스로 보행하기 어려운 상태', '이며', '임')][i];
  }
  const cogRow = () => find(5, /인지기능/), cogs = (v) => { const r = cogRow(); return arr(v, r).filter((i) => i > 0).map((i) => { const s = subOf(v, r, i); return `${s.length ? `${s.join('·')} ` : ''}${r.opts[i].label}`; }); };
  const falls = (v) => { const r = find(3, /낙상/); if (!has(v, r)) return null; if (arr(v, r).includes(0)) return { n: 0, t: '지난 3개월간 넘어진 일은 없음' }; const t = txt(v, r, 1); return { n: 1, t: `지난 3개월간 ${t ? `${/^\d+$/.test(t) ? `${t}회 ` : /[회번]$/.test(t) ? `${t} ` : `${t} `}` : ''}넘어진 일이 있음` }; };
  /* ---------- 구역마다의 글: 문장들 {body 앞 문장, end 맺는말} ---------- */
  const SAY = {
    1: (v) => {
      const ill = ills(v), med = find(1, /^복약/), mi = arr(v, med), out = [], m = [];
      if (mi.includes(0)) m.push(it('복용하는 약은 없', '으며', '음')); if (mi.includes(1)) m.push(it(`${txt(v, med, 1) ? `${txt(v, med, 1)} ` : ''}약을 정기적으로 복용하고 있`.replace(/약 약을/, '약을'), '으며', '음')); if (mi.includes(2)) m.push(it(`${txt(v, med, 2) ? `${txt(v, med, 2)} ` : ''}약을 필요할 때 복용하고 있`.replace(/약 약을/, '약을'), '으며', '음')); if (mi.includes(3)) m.push(it('수면장애로 약을 복용하고 있', '으며', '음')); if (mi.includes(4) && txt(v, med, 4)) m.push([txt(v, med, 4), txt(v, med, 4)]);
      const h = ill.length ? it(`${josa(two(ill), '으로/로')} 건강관리를 받고 있`.replace(/.*/, `${josa(two(ill), '을/를')} 앓고 있`), '으며', '음') : noIll(v) ? it('앓고 있는 질환은 없', '으며', '음') : null; const a = [h].concat(m).filter(Boolean); if (a.length) out.push(chain(a));
      const mo = find(1, /구강상태/), mh = find(1, /구강건강/), fd = find(1, /식사형태/), cure = find(1, /^치료식$/), nu = find(1, /영양상태/), b = [];
      { const x = arr(v, mo), y = arr(v, mh), bad = names(v, mh).filter((q) => q !== '양호').map((q) => ({ '구취/위생불량': '구취와 위생불량', '잇몸출혈/통증': '잇몸출혈과 통증' }[q] || q)), tt = [x.includes(1) ? `${subOf(v, mo, 1).join('·')}틀니를 착용하고 있` : '', x.includes(2) ? '남아 있는 치아가 없' : ''].filter(Boolean); if (tt.length) b.push(it(tt.join('고 '), '으며', '음')); else if (x.includes(3) && txt(v, mo, 3)) b.push(it(`구강에 ${josa(txt(v, mo, 3), '이/가')} 있`, '으며', '음')); if (bad.length) b.push(it(`${josa(bad.join(', '), '이/가')} 있`, '으며', '음')); else if (x.includes(0) || y.includes(0)) b.push(it(x.includes(0) ? '구강상태는 양호' : '구강건강은 양호', '하며', '함')); }
      { const f = names(v, fd), c = arr(v, cure).includes(0) ? [] : names(v, cure).filter((q) => q !== '식사제공 유의사항'), n = arr(v, nu), g = []; if (f.length) g.push(it(`식사는 ${josa(two(f) + (c.length ? `(${c.join(', ')})` : ''), '으로/로')} 하고 있`, '으며', '음')); if (n.includes(0)) g.push(it('영양상태는 양호', '하며', '함')); if (n.includes(1)) { const s = subOf(v, nu, 1).filter((q) => q !== '기타'); g.push(it(`${s.length ? `${josa(two(s), '으로/로')} ` : ''}영양상태가 좋지 않`, '으며', '음')); } if (b.length) out.push(chain(b)); if (g.length) out.push(chain(g)); const w = cure ? cut(v[`${cure.key}:4`]) : ''; if (w) out.push(`식사할 때 ${josa(w, '을/를')} 유의해야 함`); if (n.includes(1)) return { body: out, end: '식사량을 살피고 규칙적으로 드실 수 있도록 지원이 필요함' }; }
      return { body: out, end: ill.length || mi.some((i) => i > 0) ? '약을 거르지 않도록 돕고 건강상태를 꾸준히 살펴야 함' : '' };
    },
    2: (v) => {
      const out = [levels(v, rowsL(BASIC)), levels(v, rowsL(TOOL))].filter(Boolean), w = [];
      [[/배뇨기능/, /배뇨방법/, '배뇨'], [/배변기능/, /배변방법/, '배변']].forEach(([f, m, n]) => { const a = find(2, f), b = find(2, m), i = arr(v, a), how = names(v, b), bad = names(v, a).filter((q) => q !== '양호').map((q) => q.replace(/의 느끼지/, '의를 느끼지')), by = how.length ? `${josa(two(how), '을/를')} 이용하고 있` : '';
        if (bad.length) w.push(it(`${josa(bad.join(', '), '이/가')} 있${by ? `${/^화장실/.test(by) ? '으나' : '어'} ${by}` : ''}`.replace(/느끼지 못함이 있(어|으나)/, (m, e) => (e === '어' ? '느끼지 못하여' : '느끼지 못하나')).replace(/느끼지 못함이 있$/, '느끼지 못하는 상태에 있'), '으며', '음')); else if (i.includes(0)) w.push(by ? it(`${n}기능은 양호하여 ${by}`, '으며', '음') : it(`${n}기능은 양호`, '하며', '함')); else if (by) w.push(it(`${n}은 ${by}`, '으며', '음')); });
      if (w.length === 2 && /기능은 양호하여/.test(w[0][0]) && w[0][0].replace('배뇨', '배변') === w[1][0]) out.push(w[1][1].replace('배변기능은', '배뇨·배변기능은')); else if (w.length) out.push(chain(w));
      const need = helped(v, BASIC).concat(helped(v, TOOL)), self = selfs(v, BASIC) || selfs(v, TOOL), pad = [/배뇨방법/, /배변방법/].some((re) => arr(v, find(2, re)).includes(2));
      return { body: out, end: pad ? '기저귀를 제때 갈고 피부 상태를 함께 살펴야 함' : need.length ? (self ? '스스로 할 수 있는 동작은 유지하도록 격려하고 어려운 동작은 곁에서 도와야 함' : '하루 생활 전반을 곁에서 도와야 함') : '' };
    },
    3: (v) => {
      const out = [], w = walk(v), lv = levels(v, rowsL(BODY)); if (w) out.push(w[1]); if (lv) out.push(lv);
      const P = [[/관절구축/, '관절구축'], [/운동장애/, '운동장애'], [/마비/, '마비'], [/절단/, '절단']].map(([re, n]) => [find(3, re), n]), bad = P.map(([r, n]) => { const p = arr(v, r).filter((i) => i === 1 || i === 2).map((i) => { const s = subOf(v, r, i); return `${s.length === 2 ? '양쪽 ' : s[0] === '좌' ? '왼쪽 ' : s[0] === '우' ? '오른쪽 ' : ''}${i === 1 ? '팔' : '다리'}`; }), where = cut(v[`${r.key}:3`]); return p.length || where ? `${p.length ? `${two(p)}${where ? `(${where})` : ''}` : where}에 ${josa(n, '이/가')} 있` : ''; }).filter(Boolean), none = P.filter(([r]) => arr(v, r).includes(0)).map(([, n]) => n);
      if (bad.length) out.push(`${bad.join('고 ')}음`); else if (none.length) out.push(`${josa(none.join(', '), '은/는')} 없음`);
      const f = falls(v); if (f) out.push(f.t); const i = arr(v, find(3, /^보행상태$/))[0];
      return { body: out, end: i === 4 ? '자세를 자주 바꾸고 옮겨 앉을 때 안전하게 도와야 함' : (f && f.n) || i >= 1 ? '이동할 때 부축하고 넘어지지 않도록 예방 관리가 필요함' : helped(v, BODY).length ? '일어서고 앉을 때 곁에서 살펴야 함' : '' };
    },
    4: (v) => {
      const L = [[/호흡기/, '호흡기'], [/피부/, '피부'], [/소화기/, '소화기'], [/통증간호/, '통증'], [/배뇨간호/, '배뇨'], [/배변간호/, '배변'], [/내분비/, '내분비']].map(([re, n]) => [find(4, re), n]), none = L.filter(([r]) => arr(v, r).includes(0)).map(([, n]) => n), care = [], out = []; let pain = false, sore = false;
      L.forEach(([r, n]) => { arr(v, r).filter((i) => i > 0).forEach((i) => { const o = r.opts[i].label.replace(/\(.*\)$/, ''), t = txt(v, r, i), s = r.opts[i].sub ? subOf(v, r, i) : []; if (n === '통증') { pain = true; const c = names(v, find(4, /통증관리/)), q = names(v, find(4, /통증빈도/))[0], w = { '일 1회 이상': '하루 한 번 이상 ', '주 1회 이상': '일주일에 한 번 이상 ' }[q] || ''; out.push(`${t ? (/\d/.test(t) ? `통증(${t})` : `${t} 통증`) : '통증'}이 ${w}있${c.length ? `어 ${josa(two(c), '으로/로')} 관리하고 있음` : '음'}`.replace(/통증 통증/, '통증')); } else if (o === '욕창') { sore = true; out.push(`${t ? `${t}에 ` : ''}${s.length ? `${s.join('·')} ` : ''}욕창이 있음`); } else care.push(o === '기타' ? t : `${o === '투석' && s.length ? `${s.join('·')}투석` : o}${t ? `(${t})` : ''}`); }); });
      const c = care.filter(Boolean); if (c.length) out.unshift(`${josa(two(c), '으로/로')} 간호 관리를 받고 있음`); if (none.length) out.push(out.length ? `${josa(none.join(', '), '은/는')} 따로 간호가 필요한 상태가 아님` : `${none.join(', ')} 간호가 필요한 상태는 없음`);
      return { body: out, end: sore ? '욕창 부위와 피부 상태를 매 방문 확인하고 자세를 바꾸어 드려야 함' : pain ? '통증의 정도와 부위를 살피고 무리한 동작을 피하도록 도와야 함' : c.length ? '간호 처치가 필요한 때를 놓치지 않도록 보호자·의료기관과 연락해야 함' : '' };
    },
    5: (v) => {
      const out = [], c = cogs(v), r = cogRow(), be = find(5, /행동증상/), mo = find(5, /심리증상/), a = [], good = arr(v, r).includes(0); if (c.length) a.push(it(`${josa(two(c), '이/가')} 있`, '으며', '음')); else if (good) a.push(it('인지기능은 양호', '하며', '함'));
      const bs = names(v, be).filter((q) => q !== '없음'), ms = names(v, mo).filter((q) => q !== '없음').map((q) => q.replace('·무감동', '')), nb = arr(v, be).includes(0) && !bs.length, nm = arr(v, mo).includes(0) && !ms.length; if (bs.length) a.push(it(`행동증상으로 ${josa(bs.join(', '), '이/가')} 있`, '으며', '음')); if (ms.length) a.push(it(`${josa(two(ms), '이/가')} 나타나고 있`, '으며', '음')); if (nb && nm) a.push(it('행동·심리증상은 관찰되지 않', '으며', '음')); else if (nb) a.push(it('행동증상은 관찰되지 않', '으며', '음')); else if (nm) a.push(it('심리증상은 관찰되지 않', '으며', '음')); if (a.length) out.push(chain(a));
      const u = find(5, /이해능력/), e = find(5, /표현능력/), ui = has(v, u) ? Number(v[u.key]) : null, ei = has(v, e) ? Number(v[e.key]) : null, U = ['말을 잘 이해', '말을 이해하는 데 약간 어려움이 있', '간단한 말만 이해', '말을 이해하지 못'], X = ['의사 표현도 원활함', '의사 표현에 약간 어려움이 있음', '간단한 표현만 가능함', '의사를 표현하지 못함'];
      if (ui === 0 && ei === 0) out.push('이해와 표현이 원활하여 의사소통에 어려움이 없음'); else if (ui === 1 && ei === 1) out.push('말을 이해하고 표현하는 데 약간 어려움이 있음'); else if (ui !== null && ui < 4 && ei !== null && ei < 4) out.push(`${U[ui]}${ui === 1 ? '으며' : '하며'} ${ei === 0 ? (ui ? '의사 표현은 원활함' : X[0]) : X[ei]}`); else if (ui !== null && ui < 4) out.push(`${U[ui]}${ui === 1 ? '음' : '함'}`); else if (ei !== null && ei < 4) out.push(X[ei].replace('표현도', '표현은'));
      const s = find(5, /시력/), h = find(5, /청력/), g = arr(v, find(5, /^안경$/)).length, y = arr(v, find(5, /^보청기$/)).length, si = has(v, s) ? Number(v[s.key]) : null, hi = has(v, h) ? Number(v[h.key]) : null, S = ['시력은 정상', '시력은 1미터 거리의 사물까지 보이는 상태', '시력은 가까운 사물만 보이는 상태', '앞이 보이지 않는 상태'], H = ['청력은 정상', '청력은 먼 곳의 소리를 잘 듣지 못하는 상태', '청력은 큰 소리만 들리는 상태', '소리를 듣지 못하는 상태'], q = [];
      if (si === 0 && hi === 0) q.push(it(`${g ? '안경을 사용하고 ' : ''}${y ? '보청기를 사용하고 ' : ''}시력과 청력은 정상`, '이며', '임')); else { if (si !== null && si < 4) q.push(it(`${g ? '안경을 사용하고 ' : ''}${S[si]}`, '이며', '임')); if (hi !== null && hi < 4) q.push(it(`${y ? '보청기를 사용하고 ' : ''}${H[hi]}`, '이며', '임')); } if (q.length) out.push(chain(q));
      return { body: out, end: bs.length ? '증상이 나타날 때 안심시키고 안전하게 지낼 수 있도록 살펴야 함' : c.length ? '말벗과 인지활동을 함께 하며 남아 있는 기능이 유지되도록 도와야 함' : ms.length ? '말벗과 정서지원으로 마음을 편하게 해 드릴 필요가 있음' : hi > 0 && hi < 4 ? '가까이에서 또박또박 말씀드려야 함' : '' };
    },
    6: (v) => {
      const out = [], home = find(6, /주거형태/), w = find(6, /동거인/), hn = names(v, home), wi = arr(v, w), alone = wi.includes(0), wn = names(v, w).filter((q) => q !== '독거'); if (hn.length || alone || wn.length) { const h = hn.length ? `${hn[0]}에서 ` : ''; out.push(alone ? `${h}혼자 생활하고 있음` : wn.length ? `${h}${josa(two(wn), '과/와')} 함께 생활하고 있음` : `${hn[0]}에서 생활하고 있음`); }
      const kid = find(6, /^1\) 자녀$/), mainR = find(6, /^2\) 주 수발자$/), rel = names(v, find(6, /주 수발자의 관계/)), bur = find(6, /부양부담/), bi = has(v, bur) ? Number(v[bur.key]) : null, a = []; if (arr(v, kid).includes(0)) a.push(it('자녀는 없', '으며', '음')); else if (txt(v, kid, 1)) a.push(it(`자녀는 ${txt(v, kid, 1).replace(/ ?명, ?/, '명, ')}이 있`.replace(/([^명])이 있$/, (m, c) => `${josa(c, '이/가')} 있`), '으며', '음'));
      if (arr(v, mainR).includes(0) && !rel.length) a.push(it('주로 돌보는 분이 없', '으며', '음')); else if (rel.length) a.push(it(`${josa(two(rel), '이/가')} 주로 돌보고 있`, '으며', '음')); if (a.length) out.push(chain(a)); if (bi !== null) out.push(['돌봄에 부담을 느끼지 않음', '돌봄 부담은 거의 없음', '가끔 돌봄에 부담을 느낌', '돌봄에 자주 부담을 느낌', '돌봄에 늘 부담을 느낌'][bi]);
      const al = find(6, /혼자있음/), ai = has(v, al) ? Number(v[al.key]) : null, fr = find(6, /가족 교류/), nb = find(6, /이웃 교류/), T = ['주 1~2회', '월 1~2회', '분기 1~2회', '연 1~2회', '없음'], b = []; if (ai === 0) b.push(it('하루 종일 혼자 지내는 날이 많', '으며', '음')); if (has(v, fr)) b.push(Number(v[fr.key]) === 4 ? it('가족과 교류가 없', '으며', '음') : it(`가족과는 ${T[v[fr.key]]} 만나거나 연락하고 있`, '으며', '음')); if (has(v, nb)) b.push(Number(v[nb.key]) === 4 ? it('친구나 이웃과는 교류가 없', '으며', '음') : it(`친구나 이웃과는 ${T[v[nb.key]]} 어울리고 있`, '으며', '음')); if (b.length) out.push(chain(b));
      const res = find(6, /지역사회 자원/), rn = names(v, res).filter((q) => q !== '없음'); if (rn.length) out.push(`지역사회 자원으로 ${josa(two(rn), '을/를')} 이용하고 있음`); else if (arr(v, res).includes(0)) out.push('이용 중인 지역사회 자원은 없음');
      return { body: out, end: bi >= 3 ? '가족이 돌봄에서 쉴 수 있도록 재가급여를 꾸준히 이용할 필요가 있음' : alone || ai === 0 ? '방문할 때마다 안부를 확인하고 말벗이 되어 드려야 함' : '' };
    },
    7: (v) => {
      const fl = find(7, /층수/), R = (re) => { const r = find(7, re); return has(v, r) ? Number(v[r.key]) : null; }, out = [], bad = [], good = [], lift = R(/엘리베이터/), step = R(/계단/), sill = R(/문턱/), f = has(v, fl) ? Number(v[fl.key]) : null;
      if (f !== null) out.push(`${['지하층', '1층', '2층', '3층 이상'][f]}에 거주하고 있${f !== 1 && lift !== null ? `으며 엘리베이터가 ${lift === 0 ? '있' : '없'}음` : '음'}`);
      const ob = [step === 0 ? '계단' : '', sill === 0 ? '문턱' : ''].filter(Boolean), no = [step === 1 ? '계단' : '', sill === 1 ? '문턱' : ''].filter(Boolean); if (ob.length) out.push(`${josa(two(ob), '이/가')} 있어 드나들 때 걸려 넘어질 위험이 있음`); else if (no.length) out.push(`${josa(two(no), '은/는')} 없음`);
      [[/바닥/, '바닥·벽지'], [/냉·난방/, '냉·난방과 환기'], [/조명/, '조명'], [/주방/, '주방']].forEach(([re, n]) => { const x = R(re); if (x === 1) bad.push(n); else if (x === 0) good.push(n); }); const lack = [[/좌변기/, '좌변기'], [/온수/, '온수'], [/샤워기/, '샤워기'], [/세면대/, '세면대']], nl = lack.filter(([re]) => R(re) === 1).map(([, n]) => n), yl = lack.filter(([re]) => R(re) === 0).map(([, n]) => n), a = [];
      if (good.length) a.push(it(`${josa(good.join(', '), '은/는')} 양호`, '하며', '함')); if (bad.length) a.push(it(`${josa(bad.join(', '), '이/가')} 불량`, '하며', '함')); if (a.length) out.push(chain(a)); const wc = R(/화장실 위치/), c = []; if (wc === 1) c.push(it('화장실이 집 밖에 있', '으며', '음')); else if (wc === 0) c.push(it('화장실은 집 안에 있', '으며', '음')); if (nl.length) c.push(it(`${josa(nl.join(', '), '이/가')} 없`, '으며', '음')); else if (yl.length) c.push(it(`${josa(yl.join(', '), '을/를')} 갖추고 있`, '으며', '음')); if (c.length) out.push(chain(c));
      const wash = nl.some((n) => n !== '좌변기') || wc === 1; return { body: out, end: ob.length ? '다니는 길을 정리하고 문턱과 계단에서는 부축해야 함' : R(/조명/) === 1 ? '어두운 곳에서 넘어지지 않도록 조명을 살펴야 함' : wash ? '씻고 용변을 볼 때 불편하지 않도록 도와야 함' : '' };
    },
    8: (v) => {
      const W = [], add = (re) => { const r = find(8, re); arr(v, r).forEach((i) => { const o = r.opts[i], s = o.sub ? subOf(v, r, i) : [], t = txt(v, r, i), l = o.label.replace(/\(.*\)$/, '').replace(/하기$/, (m, p, all) => (/체위변경|식사|이용/.test(all) ? '' : m)); if (o.label === '기타') { if (t) W.push(t); return; } if (l === '개인위생') W.push(s.length ? s.join(', ') : '개인위생 관리'); else if (l === '외출 동행') W.push(s.length ? `${s.filter((x) => x !== '기타').join('·')} 동행`.replace(/^ /, '외출 ') : l); else if (/차량을/.test(l)) W.push('방문목욕'); else W.push(l); }); };
      [/신체활동 지원/, /일상생활 지원/, /기능회복/, /인지관리/, /건강 및 간호/, /방문목욕/].forEach(add); const out = [], l = uniq(W); if (l.length) out.push(`${/(지원|도움|목욕|훈련|관리|동행)$/.test(l[l.length - 1]) ? josa(l.join(', '), '을/를') : `${l.join(', ')} 지원을`} 받기를 희망함`); const g = cut(v[find(8, /복지용구/).key]); if (g) out.push(`복지용구는 ${josa(g, '을/를')} 바라고 있음`);
      const x = find(8, /지역사회 자원/), n = names(v, x).filter((q) => q !== '없음'); if (n.length) out.push(`장기요양급여 외에 ${josa(two(n), '을/를')} 이용하고 싶어 함`); else if (arr(v, x).includes(0)) out.push('장기요양급여 외에 따로 바라는 지역사회 자원은 없음'); return { body: out, end: '' };
    },
  };
  /* ---------- 종합의견 ---------- */
  const DO = [[/신체활동 지원/, '신체활동 지원'], [/일상생활 지원/, '가사 및 일상생활 지원'], [/기능회복/, '기능회복훈련'], [/인지관리/, '인지관리 및 정서지원'], [/건강 및 간호/, '건강 및 간호관리'], [/방문목욕/, '방문목욕']];
  const wants = (v) => { const l = DO.filter(([re]) => has(v, find(8, re))).map(([, n]) => n); return l.length ? l : [helped(v, BASIC).length || helped(v, BODY).length ? '신체활동 지원' : '', helped(v, TOOL).length ? '가사 및 일상생활 지원' : '', cogs(v).length ? '인지관리 및 정서지원' : ''].filter(Boolean); };
  /* 지난 욕구사정과 견주어 도움이 늘거나 준 동작 */
  function moved(v, was) { const up = [], down = []; if (was) rowsL(BASIC.concat(TOOL, BODY)).forEach(([r, n]) => { if (has(v, r) && has(was, r)) { const d = Number(v[r.key]) - Number(was[r.key]); if (d > 0) up.push(n); else if (d < 0) down.push(n); } }); return { up, down }; }
  const some = (l, n) => (l.length > n ? `${l.slice(0, n).join(', ')} 등` : two(l));
  function overall(v, o) {
    const out = [], ill = ills(v), g = o.grade ? `장기요양 ${o.grade}` : '', h = ill.length ? `${josa(some(ill, 4), '을/를')} 앓고 있` : noIll(v) ? '앓고 있는 질환은 없' : ''; if (g || h) out.push(g && h ? `${g}이며 ${h}음` : g ? `${g}임` : `${h}음`);
    const need = helped(v, BASIC), tool = helped(v, TOOL), w = walk(v), a = []; if (need.length || tool.length) a.push([`${some(need.concat(tool), 5)}에 도움이 필요하며`, `${some(need.concat(tool), 5)}에 도움이 필요함`]); else if (selfs(v, BASIC)) a.push(['기본적인 일상생활은 스스로 하고 있으며', '기본적인 일상생활은 스스로 하고 있음']); if (w) a.push(w); if (a.length) out.push(chain(a));
    const m = moved(v, o.last); if (m.up.length || m.down.length) out.push(`지난 욕구사정에 비해 ${[m.up.length ? `${some(m.up, 3)}에 필요한 도움이 늘었` : '', m.down.length ? `${some(m.down, 3)}에 필요한 도움이 줄었` : ''].filter(Boolean).join('고 ')}음`);
    const c = cogs(v), fr = find(6, /동거인/), rel = names(v, find(6, /주 수발자의 관계/)), wn = names(v, fr).filter((q) => q !== '독거'), b = []; if (c.length) b.push(it(`${josa(two(c.map((x) => x.replace(/^.* (?=\S+ 저하$)/, ''))), '이/가')} 있`, '으며', '음')); else if (arr(v, cogRow()).includes(0)) b.push(it('인지기능은 양호', '하며', '함')); if (arr(v, fr).includes(0)) b.push(it('혼자 생활하고 있', '으며', '음')); else if (wn.length) b.push(it(`${josa(two(wn), '과/와')} 함께 생활하고 있`, '으며', '음')); if (b.length) out.push(chain(b)); if (rel.length) out.push(`${josa(two(rel), '이/가')} 주로 돌보고 있음`);
    const d = wants(v); return { body: out, end: d.length && out.length ? `안정적인 재가생활을 위해 ${josa(two(d), '이/가')} 필요함` : '' };
  }
  const NAME = { 1: '일반적 건강상태', 2: '일상생활기능', 3: '재활 및 신체기능', 4: '간호관리', 5: '인지 및 의사소통', 6: '가족 및 지지체계', 7: '거주환경', 8: '희망하는 서비스', 9: '종합의견' };
  const opinion = (n) => K.rowsOf(SP()).find((r) => r.type === 'T' && r.secNo === n), picks = (n) => K.rowsOf(SP()).filter((r) => r.secNo === n && r.type !== 'h' && r.type !== 'T'), bare = (r) => r.label.replace(/^[가-힣\d]{1,2}[.)]\s*/, ''), done = (v, n) => picks(n).filter((r) => K.say(r, v));
  /* 골라야 하는데 비어 있는 칸. 다른 칸의 답으로 비어도 되는 칸(안경, 통증이 없을 때의 통증빈도, 주 수발자가 없을 때의 관계)은 뺀다 */
  function blank(v, n) {
    const pain = arr(v, find(4, /통증간호/)).some((i) => i > 0), aid = [1, 3].includes(arr(v, find(3, /^보행상태$/))[0]), main = find(6, /^2\) 주 수발자$/), who = has(v, find(6, /주 수발자의 관계/));
    return picks(n).filter((r) => !K.say(r, v)).filter((r) => { const l = r.label; if (/^안경$|^보청기$|키\/체중/.test(l)) return false; if (/통증빈도|통증관리/.test(l)) return pain; if (/보장구 종류/.test(l)) return aid; if (n === 1 && ILL.some((re) => re.test(l))) return false; if (n === 1 && l === '보유질환') return !ills(v).length; if (r === main || l === main.label) return !who; if (n === 6 && /관계|부담/.test(l)) return !arr(v, main).includes(0); return true; }).map((r) => r.key);
  }
  /* 체크한 값 → 판단근거 → 투약중인 약품 차례. 평가지에 적던 모양 그대로 */
  const shape = (head, text, drugs) => [head.join('\n'), text.length ? `${head.length ? '판단근거: ' : ''}${text.join('\n')}` : ''].filter(Boolean).concat(drugs.length ? ['', drugs.join('\n')] : []).join('\n');
  /* 글은 한 줄에 한 문장씩(need-lines.js). docs {fall, sore, cog, med} 함께 볼 평가지와 투약 서류
     o {memo {구역: {seen 본 것, client 수급자 말, keeper 보호자 말}}, grade 등급 글, last 지난 욕구사정 값, fall 낙상위험도 값} → {rows, ask} */
  function write(form, o) {
    const v = form || {}, x = o || {}, rows = [], ask = [], none = []; [1, 2, 3, 4, 5, 6, 7, 8, 9].forEach((n) => {
      const m = (x.memo || {})[n] || {}, s = n === 9 ? overall(v, x) : SAY[n](v), said = [m.client ? A.heard('수급자', m.client).replace('수급자에 따르면 ', '면담 중 수급자가 ').replace(/고 함\./g, '고 진술함.') : '', m.keeper ? A.heard('보호자', m.keeper).replace('보호자에 따르면 ', '보호자 상담 결과 ') : '', m.seen ? `관찰 결과 ${A.seen(m.seen)}` : ''].filter(Boolean), body = s.body.filter(Boolean), L = LTC.needLines, D = x.docs || {}; if (!body.length && !said.length) { none.push(NAME[n]); return; }
      const why = n === 9 ? [`위 구역에 체크한 것과 ${x.grade ? `인정등급(${x.grade})` : '적은 것'}`].concat(moved(v, x.last).up.length || moved(v, x.last).down.length ? ['지난 욕구사정과 견준 도움 수준'] : []) : done(v, n).map((r) => `${bare(r)}: ${K.say(r, v)}`); if (m.client) why.push(`면담 중 수급자가 한 말: ${m.client}`); if (m.keeper) why.push(`면담 중 보호자가 한 말: ${m.keeper}`); if (m.seen) why.push(`방문해서 본 것: ${m.seen}`);
      rows.push({ id: `s${n}`, key: opinion(n).key, kind: 'T', name: `${n + 1}. ${NAME[n]}`, value: L ? shape(n === 9 ? [] : done(v, n).map((r) => `${bare(r)}: ${K.say(r, v)}`), L.lines(n, v, D, body, said, s.end), n === 1 ? L.drugList(D.med) : []) : body.map(dot).concat(said, dot(s.end)).filter(Boolean).join(' '), why: why.concat(L ? L.seen(n, D) : []), more: {}, trend: null });
      if (n < 8) { const gone = blank(v, n), left = picks(n).filter((r) => gone.includes(r.key)).map(bare); if (left.length) ask.push(`${NAME[n]}에서 고르지 않은 칸: ${left.slice(0, 5).join(', ')}${left.length > 5 ? ` 외 ${left.length - 5}` : ''}`); }
    });
    if (none.length) ask.unshift(`체크한 것이 없어 만들지 않은 글: ${none.join(', ')}`); if (!x.grade) ask.push('인정등급이 없어 종합의견에 넣지 못했습니다');
    if (noIll(v) && ills(v).length) ask.push("보유질환을 '없음'과 질환에 함께 체크했습니다"); { const w = arr(v, find(3, /^보행상태$/))[0], i = v[find(3, /실내 보행/).key]; if ((w === 0 || w === 1) && Number(i) >= 2) ask.push('보행상태는 스스로 가능한데 실내 보행하기는 도움이 필요하다고 체크했습니다'); if (w === 4 && i !== undefined && Number(i) < 2) ask.push('보행 불가인데 실내 보행하기는 스스로 하거나 준비 도움만 받는다고 체크했습니다'); }
    { const f = falls(v), q = x.fall && x.fall[(K.rowsOf(K.SPECS.fall).find((r) => r.label === '낙상경험') || {}).key]; if (f && q !== undefined && (f.n === 0) !== (Number(q) === 0)) ask.push('낙상위험도의 낙상경험과 지난 3개월간 낙상이 다릅니다'); }
    return { rows, ask };
  }
  /* ---------- 낙상·욕창·인지 특이사항 ---------- */
  const FALL = { 정신상태: { 4: '혼란스러움', 2: '때때로 나타나는 혼란스러움' }, 배변: { 4: '소변·대변 실금', 3: '@화장실 이용', 1: '유치도뇨관이나 인공항루 사용' }, 낙상경험: { 4: '세 번 이상의 낙상경험', 2: '낙상경험' }, 활동: { 4: '@활동 전반', 3: '@일어나 앉기' }, '걸음걸이 및 균형': { 4: '불안정한 균형', 3: '일어서거나 걸을 때의 어지러움', 2: '보행장애' }, '지난 7일간 약복용이나 계획된 약물': { 4: '여러 약의 복용', 3: '두 가지 약의 복용' } };
  const SORE = { '감각인지 정도': '감각 저하', 습기여부: '피부의 습기', 활동상태: '활동량 저하', 움직임: '움직임 제한', 영양상태: '영양 부족', '마찰력과 응전력': '이동할 때의 피부 마찰' };
  function risk(type, form, o) {
    const v = form || {}, x = o || {}, S = K.SPECS[type], R = K.rowsOf(S).filter((r) => r.type === 'p' || r.type === 'n'), on = R.filter((r) => v[r.key] !== undefined), left = R.filter((r) => v[r.key] === undefined).map((r) => r.label), ask = left.length ? [`고르지 않은 항목: ${left.join(', ')}`] : [], t = K.total(S, v), m = x.memo || {}, high = []; if (!on.length) return { rows: [], ask };
    let text = ''; const why = [`합계 ${t}점`];
    if (type === 'fall') {
      on.forEach((r) => { const n = Number(v[r.key]), l = (FALL[r.label] || {})[n]; if (l) high.push([n, l]); }); high.sort((a, b) => b[0] - a[0]); const l = high.slice(0, 3).map((q) => q[1]), up = t >= 5, walkBad = Number(v[(R.find((r) => /걸음/.test(r.label)) || {}).key]) >= 2;
      const fact = l.filter((q) => q[0] !== '@'), aid = l.filter((q) => q[0] === '@').map((q) => q.slice(1)); text = l.length ? `${[fact.length ? `${josa(two(fact), '이/가')} 확인되${aid.length ? '고' : '어'}` : '', aid.length ? `${two(aid)}에 도움이 필요하여` : ''].filter(Boolean).join(' ')} ${up ? (walkBad ? '이동 시 부축과 지속적인 낙상예방 관리가 필요함' : '생활공간을 정리하고 낙상예방 관리를 이어 갈 필요가 있음') : '넘어지지 않도록 살펴볼 필요가 있음'}` : '낙상위험을 높이는 항목은 확인되지 않아 지금의 상태가 유지되는지 살펴볼 필요가 있음';
    } else if (type === 'sore') {
      on.forEach((r) => { const n = Number(v[r.key]), max = Math.max(...r.pts.map((p) => p[1])); if (n < max) high.push([n / max, SORE[r.label]]); }); high.sort((a, b) => a[0] - b[0]); const l = high.slice(0, 3).map((q) => q[1]);
      text = l.length ? `${josa(two(l), '이/가')} 확인되어 ${t <= 12 ? '자세를 자주 바꾸고 피부 상태를 매 방문 확인해야 함' : t <= 18 ? '피부 상태를 지속적으로 살피고 압박을 줄이는 관리가 필요함' : '피부 상태를 살펴볼 필요가 있음'}` : '욕창위험을 높이는 항목은 확인되지 않아 지금의 피부 상태가 유지되는지 살펴볼 필요가 있음';
    } else {
      const by = {}; on.forEach((r) => { const a = r.sub.replace(/\s*\(.*$/, ''); by[a] = by[a] || [0, 0]; by[a][0] += Number(v[r.key]) || 0; by[a][1] += Number(r.max); }); const l = Object.keys(by).map((a) => [by[a][0] / by[a][1], a]).filter((q) => q[0] <= 0.5).sort((a, b) => a[0] - b[0]).slice(0, 3).map((q) => q[1]), all = Object.values(by).reduce((a, q) => [a[0] + q[0], a[1] + q[1]], [0, 0]), good = all[0] / all[1] >= 0.7;
      l.forEach((a) => high.push([0, `${a} ${by[a][0]}/${by[a][1]}점`])); text = l.length ? `${good ? '전반적인 인지기능은 유지되고 있으나 ' : ''}${two(l)}에서 어려움이 확인되어 ${good ? '변화가 있는지 지속적으로 살펴볼 필요가 있음' : '말벗과 인지활동을 함께 하며 변화를 살펴야 함'}` : '검사 항목 전반에서 큰 어려움은 확인되지 않아 지금의 인지기능이 유지되도록 도울 필요가 있음';
      ask.push('이 점수만으로 치매 여부를 정하지 않습니다. 걱정되는 점이 있으면 병원이나 치매안심센터 검사를 안내해 주세요');
    }
    if (high.length) why.push(...(type === 'cog' ? high.map((q) => q[1]) : on.filter((r) => K.say(r, v)).map((r) => `${r.label}: ${K.say(r, v)}`)));
    const said = [m.client ? A.heard('수급자', m.client) : '', m.keeper ? A.heard('보호자', m.keeper) : '', m.seen ? A.seen(m.seen) : ''].filter(Boolean); if (m.client) why.push(`수급자가 한 말: ${m.client}`); if (m.keeper) why.push(`보호자가 한 말: ${m.keeper}`); if (m.seen) why.push(`본 것: ${m.seen}`);
    if (type === 'fall' && t >= 11) ask.push('고위험은 넘어질 위험이 높다는 뜻입니다. 실제로 넘어졌다면 낙상 사고 기록을 따로 남겨 주세요');
    return { rows: [{ id: 'sum', key: 'text', kind: 'T', name: '특이사항', value: said.concat(dot(text)).join(' '), why, more: {}, trend: null, both: true }], ask };
  }
  /* 참고로 보여 줄 앞선 기록. o {clientId, date, not, type} */
  function gather(data, o) { const mine = (data.notes || []).filter((r) => r.clientId === o.clientId && r.id !== o.not && r.date <= o.date && !G.hollow(r)).sort((a, b) => b.date.localeCompare(a.date)), of = (t) => mine.filter((r) => r.type === t); return { last: of(o.type).find((r) => r.date < o.date) || null, fall: of('fall')[0] || null, sore: of('sore')[0] || null, cog: of('cog')[0] || null, duty: of('duty')[0] || null, talks: of('consult').filter((r) => r.date >= G.plus(o.date, -60)).slice(0, 5) }; }
  /* 급여제공계획 자동작성(auto-plan.js)도 같은 말로 읽는다 */
  const SET = { BASIC, TOOL, BODY }, tool = { find, arr, names, subOf, two, txt, ills, noIll, cogs, walk, lv: (v, s, re) => { const r = find(s, re); return has(v, r) ? Number(v[r.key]) : null; }, levels: (v, n) => levels(v, rowsL(SET[n])), helped: (v, n) => helped(v, SET[n]) };
  LTC.autoNeed = { tool, NAME, write, risk, gather, moved, picks, opinion, blank, done, bare, wants };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
