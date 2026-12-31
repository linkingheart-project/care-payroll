/* 기관 운영: 공지·자료실(data.posts), 업무 인계(data.hands), 비품(data.goods), 목욕장비 소독(data.cleans), 직원 복지·포상(data.welfares). 화면과 무관한 순수 함수만 둔다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  const KINDS = ['공지', '평가 매뉴얼', '고시·세부사항', '서식', '그 밖'], TO = [['all', '모든 직원'], ['admin', '관리자'], ['guard', '보호자'], ['pick', '고른 직원']];
  const WHY = ['교체', '퇴직', '휴직', '인사발령', '휴가·병가', '그 밖'], GKIND = ['사무용품', '목욕장비', '목욕용품', '간호용품', '차량', '그 밖'], HOW = ['구매', '렌탈', '그 밖'], STATE = ['쓰는 중', '버림'];
  const TUB = ['가정용 욕조', '기관용 이동욕조', '차량욕조', '욕조 안 씀'], NOTUB = TUB[3];
  const last = (ym) => `${ym}-${String(new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0)).getUTCDate()).padStart(2, '0')}`;
  const plus = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10), days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

  /* ---------- 공지·자료실 ---------- */
  const pinned = (p, today) => !!p.pin && !(p.pinTo && p.pinTo < today);
  const posts = (data, today) => (data.posts || []).slice().sort((a, b) => pinned(b, today) - pinned(a, today) || b.date.localeCompare(a.date) || String(b.id).localeCompare(String(a.id)));

  /* 공지 목록: 출시노트를 날짜 자리에 함께 놓는다. one이면 가장 새 판 하나만(홈) */
  const board = (data, today, one) => { const rel = LTC.releases ? LTC.releases.posts() : []; return posts({ posts: (data.posts || []).concat(one ? rel.slice(0, 1) : rel) }, today); };

  /* ---------- 업무 인계 ---------- */
  // 넘기는 사람이 맡은 수급자. 요양보호사: 가장 최근에 방문이 있는 두 달의 방문. 그 밖의 직원: 가장 최근에 업무수행일지나 방문상담을 쓴 직원(keep)
  function clientsOf(data, staffId, today, keep) {
    const s = (data.staff || []).find((x) => x.id === staffId), end = (c) => ((c.flow || {}).end || {}).date, live = (data.clients || []).filter((c) => !(end(c) && end(c) <= today)); if (!s) return [];
    const ids = new Set(); if ((s.job || 'caregiver') !== 'caregiver') Object.keys(keep || {}).forEach((id) => { if (keep[id] === staffId) ids.add(id); });
    const at = (m) => ['visits', 'plans'].flatMap((k) => (data.months[m] || {})[k] || []).filter((v) => v.staffId === staffId || v.staffId2 === staffId);
    Object.keys(data.months || {}).filter((m) => m <= today.slice(0, 7) && at(m).length).sort().slice(-2).forEach((m) => at(m).forEach((v) => ids.add(v.clientId)));
    return live.filter((c) => ids.has(c.id)).sort((a, b) => a.name.localeCompare(b.name, 'ko'));
  }
  /* 그분들의 남은 할 일을 한 줄씩 */
  const leftText = (data, ids, opts) => (data.clients || []).filter((c) => ids.includes(c.id)).sort((a, b) => a.name.localeCompare(b.name, 'ko')).map((c) => [c, LTC.board.workOf(c, data, opts).all]).filter(([, l]) => l.length).map(([c, l]) => `${c.name}: ${l.map((t) => t.text).join(', ')}`);

  /* ---------- 비품 ---------- */
  function goodsState(g, today) {
    if (g.state === STATE[1]) return { st: 'none', t: '버림', s: g.off ? `${g.off.slice(2).replace(/-/g, '.')}` : '' };
    if (g.exp) { const n = days(today, g.exp); if (n < 0) return { st: 'over', t: '기한 지남', s: '' }; if (n <= 30) return { st: 'soon', t: `${n}일 남음`, s: '' }; }
    return { st: 'done', t: STATE[0], s: '' };
  }

  /* ---------- 목욕장비 소독: 목욕한 날마다 한 줄 ---------- */
  const isBath = (p) => p.service === 'bath', okRec = (r) => !!(r && r.tub && (r.tub === NOTUB ? r.memo : r.product && r.by));
  const lackOf = (r) => (!r ? '소독 기록 없음' : !r.tub ? '욕조 구분' : r.tub === NOTUB ? (r.memo ? '' : '입욕이 어려운 까닭') : [!r.product && '소독제품명', !r.by && '소독한 사람'].filter(Boolean).join(', '));
  function bathDays(data, ym, today) {
    const m = (data.months || {})[ym] || {}, by = {}, recs = (data.cleans || []).filter((r) => r.date.slice(0, 7) === ym), used = new Set(), day = (d) => (by[d] = by[d] || { date: d, list: [] });
    (m.plans || []).filter((p) => isBath(p) && p.date <= today).sort((a, b) => a.date.localeCompare(b.date) || String(a.time || '').localeCompare(String(b.time || ''))).forEach((p) => {
      const l = recs.filter((r) => r.date === p.date && r.clientId === p.clientId && !used.has(r.id)), rec = l.find((r) => (r.time || '') === (p.time || '')) || l[0] || null; if (rec) used.add(rec.id);
      day(p.date).list.push({ clientId: p.clientId, staffIds: [p.staffId, p.staffId2].filter(Boolean), time: p.time || '', code: p.code || '', rec });
    });
    recs.filter((r) => !used.has(r.id)).forEach((r) => day(r.date).list.push({ clientId: r.clientId, staffIds: r.by ? [r.by] : [], time: r.time || '', code: '', rec: r, own: true }));
    return Object.values(by).sort((a, b) => b.date.localeCompare(a.date)).map((d) => { const bad = d.list.filter((x) => !okRec(x.rec)); return Object.assign(d, { need: d.list.length, done: d.list.length - bad.length, fix: d.list.some((x) => x.rec && x.rec.fix), lack: Array.from(new Set(bad.map((x) => lackOf(x.rec)))) }); });
  }
  /* 새로 쓸 때 채워 둘 값: 그분의 가장 가까운 날 기록, 없으면 청구 구분(차량 안에서 한 목욕은 차량욕조)과 마지막에 쓴 제품 */
  function cleanDraft(data, x, date) {
    const l = (data.cleans || []).filter((r) => r.tub).sort((a, b) => Math.abs(days(a.date, date)) - Math.abs(days(b.date, date))), mine = l.find((r) => r.clientId === x.clientId), any = l.find((r) => r.product);
    return { tub: mine ? mine.tub : x.code === 'in' ? TUB[2] : '', product: (mine && mine.product) || (any && any.product) || '', by: x.staffIds[0] || '', memo: mine && mine.tub === NOTUB ? mine.memo || '' : '', fix: false };
  }
  // 그해에 목욕한 횟수와 소독 기록을 다 갖춘 횟수
  function bathYear(data, year, today) {
    const o = { need: 0, done: 0, months: [] };
    Object.keys(data.months || {}).filter((m) => m.slice(0, 4) === year && m <= today.slice(0, 7)).sort().forEach((m) => { const l = bathDays(data, m, today), need = l.reduce((a, d) => a + d.need, 0), done = l.reduce((a, d) => a + d.done, 0); o.need += need; o.done += done; if (need > done) o.months.push({ ym: m, left: need - done }); });
    return o;
  }
  // 청구에는 방문목욕이 있는데 날짜가 든 일정이 없는 달: 청구 횟수
  const bathClaimed = (data, ym) => { const m = (data.months || {})[ym] || {}; return (m.plans || []).some(isBath) ? 0 : (m.visits || []).filter((v) => isBath(v) && !v.rejected).reduce((a, v) => a + (Number(v.count) || 0), 0); };

  /* ---------- 직원 복지·포상: 분기마다 한 번 이상. 분기는 산 날이 아니라 제공한 날로 본다 ---------- */
  const WKIND = ['명절선물', '상품권·현물', '도서', '포상금', '포상휴가', '교육·훈련비', '의료비·예방접종비', '교통비·피복비·휴가비', '단체(상해)보험', '동호회', '특별수당', '그 밖'], WNOT = ['회식', '상장·상패만', '후원품 증정'];
  const isOwner = (s) => !!(s && s.ins && s.ins.owner);
  // 평가에서 인정하는 제공인가: 종류가 맞고 대표가 아닌 직원이 받았다
  const giftLack = (data, r) => { const got = (r.ids || []).filter((id) => !isOwner((data.staff || []).find((s) => s.id === id))); return { ok: !WNOT.includes(r.kind) && got.length > 0, l: WNOT.includes(r.kind) ? ['평가에서 인정하지 않는 종류'] : !got.length ? [(r.ids || []).length ? '대표자만 받음' : '받은 직원'] : [!r.signed && '수령인 서명', !(r.files || []).length && !r.proof && '관련자료'].filter(Boolean) }; };
  const giftsOf = (data, a, b) => (data.welfares || []).filter((r) => r.date >= a && r.date <= b).sort((x, y) => x.date.localeCompare(y.date) || String(x.id).localeCompare(String(y.id)));
  function giftYear(data, year, today) {
    return [1, 2, 3, 4].map((q) => { const p = (n) => String(n).padStart(2, '0'), from = `${year}-${p(q * 3 - 2)}-01`, to = last(`${year}-${p(q * 3)}`), list = giftsOf(data, from, to), good = list.map((r) => giftLack(data, r)).filter((x) => x.ok), full = good.some((x) => !x.l.length); return { q, name: `${q}분기`, from, to, list, due: from <= today, ok: good.length > 0, full, lack: good.length && !full ? good[0].l : [] }; });
  }
  // 그해에 그 직원이 받은 것
  const giftsTo = (data, id, year) => giftsOf(data, `${year}-01-01`, `${year}-12-31`).filter((r) => (r.ids || []).includes(id));

  /* 알림톡·문자로 보낸 것: 임금명세서(달마다)와 근로계약서(해마다). 사람마다 마지막으로 보낸 것이 남아 있다 */
  const RESULT = [['ok', '전달됨', 'done'], ['wait', '전달 중', 'soon'], ['fail', '실패', 'over'], ['none', '결과 확인 못함', 'todo'], ['got', '접수함', 'todo'], ['check', '접수 확인 필요', 'over']];
  function sentList(data) {
    const out = [], who = (id) => ((data.staff || []).find((s) => s.id === id) || {}).name || '지워진 직원', add = (kind, term, book) => Object.keys(book || {}).forEach((id) => {
      const x = book[id]; if (!x || !x.at) return; const t = new Date(/^\d+$/.test(x.at) ? Number(x.at) : x.at); if (Number.isNaN(t.getTime())) return;
      const r = x.res && x.res.g === x.group ? x.res : null, s = x.state === 'check' ? 'check' : r ? r.s : 'got', k = new Date(t.getTime() + 9 * 3600000).toISOString();
      out.push({ kind, term, id, name: who(id), day: k.slice(0, 10), time: k.slice(11, 16), s: RESULT.some((q) => q[0] === s) ? s : 'got', via: (r && r.via) || '', why: (r && r.why) || '' });
    });
    Object.keys(data.months || {}).forEach((ym) => add('임금명세서', ym, (data.months[ym] || {}).slips)); Object.keys((data.org || {}).laborSent || {}).forEach((y) => add('근로계약서', y, data.org.laborSent[y]));
    return out.sort((a, b) => (b.day + b.time).localeCompare(a.day + a.time) || a.name.localeCompare(b.name, 'ko'));
  }
  LTC.desk = { sentList, RESULT, board, WKIND, WNOT, isOwner, giftLack, giftYear, giftsTo, KINDS, TO, WHY, GKIND, HOW, STATE, TUB, NOTUB, pinned, posts, clientsOf, leftText, goodsState, bathDays, cleanDraft, okRec, lackOf, bathYear, bathClaimed, last, plus };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
