/* 복지용구 대장: 제품관리대장(설치·설명 함께), 갱신·회수·소독, 수리·보수, 연장대여. 2027년 평가 매뉴얼 복지용구 1·2·3·5·7번의 필수사항을 따른다.
   모든 것은 계약(data.equip) 안에 둔다. 계약 r = {…, set, renew:[], back, clean, ext:[], first}, 수리는 kind:'fix'인 줄이다. 화면과 무관한 순수 함수만 둔다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {}, Q = LTC.equip || (typeof require === 'function' ? require('./equip.js').equip : null);
  const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || ''), p2 = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}`, at = (s) => new Date(`${s}T00:00:00Z`);
  const plus = (s, n) => { const d = at(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); };
  const addMonths = (s, n) => { const d = at(s), day = d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n); const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate(); d.setUTCDate(Math.min(day, last)); return iso(d); };
  const DELIVER = ['기관 직배송', '생산·공급업체 직배송', '소독업체 직배송', '택배 배송', '사업소 내방 직접 수령'], HOW = ['방문', '유선', '사업소 내방'];
  // 소독해야 하는 대여제품(매뉴얼 34~35쪽)
  const WASH = ['wheel', 'ebed', 'mbed', 'mattress', 'tub', 'lift', 'rampout', 'gps'];
  // 연장대여 때 살피는 것. 하나라도 이상이 있으면 연장하지 않는다
  const isDeal = (r) => r && (r.kind === 'buy' || r.kind === 'rent') && isDate(r.date) && !!Q.itemOf(r.itemId), deals = (list) => (list || []).filter(isDeal), fixes = (list) => (list || []).filter((r) => r && r.kind === 'fix');
  const lackOf = (rows) => rows.filter(([, ok]) => !ok).map(([l]) => l);

  /* 제품관리대장의 줄: 판매·대여한 날, 갱신한 날, 회수한 날마다 한 줄 */
  function events(list) {
    const out = [];
    deals(list).forEach((r) => {
      const base = [['제품명', r.product], ['제품코드', r.code]], s = r.set || {}, re = r.renew || [], rent = r.kind === 'rent', to = re.length ? re[0].was || (isDate(re[0].from) ? plus(re[0].from, -1) : '') : r.back ? r.back.was || r.back.date : r.to || '', inOffice = s.deliver === '사업소 내방 직접 수령';
      const goods = lackOf(base.concat(rent ? [['대여기간', to]] : [], [['배송구분', s.deliver]])), set = lackOf([['설치(설명)한 직원', s.by], ['설치장소', s.place || inOffice], ['방법', s.how], ['사용법 설명', s.told], ['확인한 분', s.who], ['관계', s.rel]]);
      const bad = s.deliver === '택배 배송' && s.how === '유선' ? '택배로 보낸 것은 직원이 직접 방문해 설명해야 인정됩니다' : '';
      out.push({ key: `${r.id}|start|0`, r, ev: 'start', name: rent ? '대여' : '판매', date: s.date || r.date, from: r.date, to: rent ? to : '', deliver: s.deliver || '', x: s, goods, set, bad });
      re.forEach((x, i) => out.push({ key: `${r.id}|renew|${i}`, r, ev: 'renew', i, name: '대여 갱신', date: x.date, from: x.from, to: x.to, deliver: '', x, goods: lackOf(base.concat([['대여기간', isDate(x.from) && isDate(x.to)]])), set: [], bad: '' }));
      if (r.back) out.push({ key: `${r.id}|back|0`, r, ev: 'back', name: '회수', date: r.back.date, from: '', to: '', deliver: r.back.deliver || '', x: r.back, goods: lackOf(base.concat([['배송구분', r.back.deliver]])), set: [], bad: '', wash: WASH.includes(r.itemId), clean: r.clean || null });
    });
    return out.sort((a, b) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name, 'ko'));
  }
  const washLeft = (list) => events(list).filter((e) => e.wash && !(e.clean && isDate(e.clean.date)));

  /* 연장대여: 사용 가능 햇수가 끝난 제품은 외형과 작동에 이상이 없으면 그 햇수의 반까지 더 빌려 드린다(고시 별표 2) */
  function extOf(r, today) {
    const it = Q.itemOf(r.itemId); if (r.kind !== 'rent' || !it || !it.years) return null;
    const first = isDate(r.first) ? r.first : r.date, end = plus(addMonths(first, it.years * 12), -1), max = plus(addMonths(first, it.years * 18), -1), list = (r.ext || []).slice().sort((a, b) => a.from.localeCompare(b.from)), last = list[list.length - 1] || null, on = Q.active(r, today) && !r.back;
    const lack = last ? lackOf([['제품명', r.product], ['제품코드', r.code], ['작동상태 점검', last.fit], ['점검한 날', last.checkAt], ['점검한 직원', last.checkBy], ['확인내용 체크', last.agreed], ['서명한 분', last.signer], ['서명받은 날', last.signed]]) : [];
    const cover = list.find((x) => x.from <= today && x.to >= today) || null, past = today > end, near = !past && plus(today, 31) > end; let u = 'none', t = '아직 아님';
    if (!on) t = '대여 끝남'; else if (today > max) { u = 'over'; t = '더 못 빌려 드림'; } else if (last && last.fit === '부적합') { u = 'over'; t = '부적합, 회수'; } else if (past && !cover) { u = 'over'; t = '동의서 받기'; } else if (last && lack.length) { u = 'todo'; t = `${lack[0]}${lack.length > 1 ? ` 외 ${lack.length - 1}` : ''}`; } else if (cover) { u = 'done'; t = '동의 받음'; } else if (near) { u = 'soon'; t = '곧 끝남'; }
    return { first, end, max, list, last, lack, past, near, on, u, t };
  }

  const num = (v) => String(v || '').trim();
  function cleanFix(o) { const r = { id: o.id, kind: 'fix', date: o.date, clientId: o.clientId || '', deal: o.deal || '', itemId: o.itemId || '', product: num(o.product), code: num(o.code), what: num(o.what), doneAt: o.doneAt || '', did: num(o.did), by: o.by || '' }; return isDate(r.date) && r.what ? r : null; }
  const fixLack = (r) => lackOf([['품목명', r.itemId], ['제품명', r.product], ['제품코드', r.code], ['처리일자', r.doneAt], ['처리내용', r.did]]);

  /* 평가 준비에서 보는 것: 한 해 동안 모자란 것 */
  function check(data, year, today) {
    const E = events(data.equip).filter((e) => e.date.slice(0, 4) === year && e.date <= today), who = (r) => (data.clients || []).find((c) => c.id === r.clientId) || { id: '', name: '지워진 수급자' }, mark = (e, what) => ({ id: who(e.r).id, name: `${who(e.r).name} ${Q.itemOf(e.r.itemId).name}${what ? ` (${what})` : ''}` });
    const res = (l, bad, what) => ({ need: l.length, done: l.length - bad.length, miss: bad.map((e) => mark(e, what(e))) }), S = E.filter((e) => e.ev === 'start'), W = E.filter((e) => e.wash), X = deals(data.equip).filter((r) => { const x = extOf(r, today); return x && x.on && (x.past || x.list.length); }), F = fixes(data.equip).filter((r) => r.date.slice(0, 4) === year);
    const V = (data.clients || []).map((c) => ({ c, v: Q.visits(data.equip, data.notes, c, year, today) })).filter((x) => x.v.months.some((m) => m.need)), late = V.map((x) => ({ x, m: x.v.months.filter((m) => m.need && m.u === 'over').length, q: x.v.quarters.filter((q) => q.u === 'over').length })).filter((x) => x.m || x.q);
    return {
      goods: res(E, E.filter((e) => e.goods.length), (e) => e.goods[0]), set: res(S, S.filter((e) => e.set.length || e.goods.length || e.bad), (e) => e.set[0] || e.goods[0] || '방문해 설명하기'), wash: res(W, W.filter((e) => !(e.clean && isDate(e.clean.date))), () => '소독'),
      ext: { need: X.length, done: X.filter((r) => extOf(r, today).u === 'done').length, miss: X.filter((r) => extOf(r, today).u !== 'done').map((r) => ({ id: who(r).id, name: `${who(r).name} ${Q.itemOf(r.itemId).name} (${extOf(r, today).t})` })) },
      fix: { need: F.length, done: F.filter((r) => !fixLack(r).length).length, miss: F.filter((r) => fixLack(r).length).map((r) => ({ id: r.clientId, name: `${r.date.slice(5).replace('-', '.')} ${r.product || (Q.itemOf(r.itemId) || {}).name || '제품'} (${fixLack(r)[0]})` })) },
      visit: { need: V.length, done: V.length - late.length, miss: late.map(({ x, m, q }) => ({ id: x.c.id, name: `${x.c.name} (${m ? `${m}달 빠짐` : `${q}분기 방문 빠짐`})` })) },
    };
  }

  /* 갱신·회수를 적고 지울 때 계약의 대여 끝나는 날도 함께 맞춘다 */
  const setTo = (r, v) => { if (r.back) r.back.was = v; else r.to = v; };
  function renew(r, i, x) { const l = r.renew = r.renew || []; if (i >= 0 && l[i]) l[i] = Object.assign({}, x, { was: l[i].was || '' }); else l.push(Object.assign({}, x, { was: (r.back ? r.back.was : r.to) || '' })); if (i < 0 || i === l.length - 1) setTo(r, x.to); return r; }
  function dropRenew(r, i) { const l = r.renew || [], x = l[i]; if (!x) return r; if (i === l.length - 1) setTo(r, x.was || ''); else l[i + 1].was = x.was || ''; l.splice(i, 1); if (!l.length) delete r.renew; return r; }
  function giveBack(r, x) { const was = r.back ? r.back.was || '' : r.to || ''; r.back = Object.assign({}, x, { was }); r.to = x.date; return r; }
  function dropBack(r) { if (r.back) { r.to = r.back.was || ''; delete r.back; delete r.clean; } return r; }

  LTC.equipBook = { DELIVER, HOW, WASH, deals, fixes, events, washLeft, extOf, cleanFix, fixLack, check, renew, dropRenew, giveBack, dropBack, addMonths, plus };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
