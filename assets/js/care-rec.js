/* 장기요양급여 제공기록지(별지 제12호·제13호서식)의 칸. 태그로 들어온 글에서 분·상태·횟수를 읽고, 태그가 없는 방문은 손으로 적은 것을 쓴다.
   시간·상태·횟수·특이사항은 방문의 note 한 줄에 태그 자료와 같은 모양으로 남겨 다른 기록이 그대로 읽는다. 한 일·목욕 방법·서명은 rec에 둔다. 화면과 무관한 순수 함수만 둔다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {}, DAY = 864e5;
  const DID = ['신체활동', '인지자극활동', '일상생활 함께하기', '인지행동변화 관리', '정서지원', '가사 및 일상생활'], STATE = ['신체기능', '식사기능', '인지기능'], HOW = ['호전', '유지', '악화'];
  const ITEMS = ['개인위생', '몸 씻기 도움', '식사 도움', '체위변경', '이동 도움', '화장실 이용하기', '식사준비·청소·세탁', '개인활동지원(외출 동행)'];   // 앞 6가지는 신체활동, 뒤 2가지는 가사 및 일상생활
  const BATH = { place: ['차량내 목욕', '가정내 목욕', '가정내(이동식)욕조', '장기요양기관', '대중목욕탕'], way: ['전신 입욕', '침상', '목욕의자'], pre: ['배뇨·배변', '욕창', '얼굴색·피부색'], post: ['얼굴색·피부색', '몸단장', '주변정리'] };
  const blank = () => ({ did: {}, state: {}, wet: 0, soil: 0, memo: '', it: [], place: '', way: [], pre: [], post: [], sg: {}, by: '' });
  const clean = (d) => (/^[ML\d ]{4,9000}$/.test(d || '') ? d : '');   // 서명 획: 숫자와 M·L만
  function of(p) { const v = LTC.gather.visitOf((p || {}).note), r = (p || {}).rec || {}; const own = /특이사항:\s*([\s\S]*)$/.exec((p || {}).note || ''); return Object.assign(blank(), v, own ? { memo: own[1].trim() } : {}, r, { sg: Object.fromEntries(Object.entries(r.sg || {}).filter(([, d]) => clean(d))) }); }
  const has = (p) => { if (!p) return false; if (p.rec) return true; const v = LTC.gather.visitOf(p.note); return !!(Object.keys(v.did).length || Object.keys(v.state).length || v.memo); };
  /* 태그 자료와 같은 모양의 한 줄 */
  function noteOf(v, bath) {
    const did = bath ? [v.place, ...(v.way || [])].filter(Boolean) : DID.filter((k) => Number(v.did[k])).map((k) => `${k} ${Number(v.did[k])}분`), st = bath ? [] : STATE.filter((k) => v.state[k]).map((k) => `${k} ${v.state[k]}`).concat(Number(v.soil) ? `대변 실수 ${Number(v.soil)}회` : [], Number(v.wet) ? `소변 실수 ${Number(v.wet)}회` : []);
    return [did.join(', '), st.join(', '), v.memo && `특이사항: ${v.memo}`].filter(Boolean).join(' / ');
  }
  const kindOf = (p) => (p.service === 'bath' ? 'bath' : p.service === 'nurse' ? 'nurse' : 'care'), at = (p) => p.date + (p.from || p.time || '');
  /* 바로 앞 방문에서 가져올 것: 한 일, 시간, 상태. 실수 횟수와 특이사항, 서명은 그날 것이라 비운다 */
  function before(data, p) {
    let hit = null; Object.keys(data.months || {}).filter((ym) => ym <= p.date.slice(0, 7)).forEach((ym) => ((data.months[ym] || {}).plans || []).forEach((q) => { if (q.id !== p.id && q.clientId === p.clientId && q.done && kindOf(q) === kindOf(p) && at(q) < at(p) && has(q) && (!hit || at(q) > at(hit))) hit = q; }));
    if (!hit) return null; const v = of(hit); return { from: hit.date, v: Object.assign(v, { wet: 0, soil: 0, memo: '', sg: {}, by: '' }) };
  }
  const sum = (v) => DID.reduce((a, k) => a + (Number(v.did[k]) || 0), 0);
  const weekOf = (d) => { const t = Date.parse(`${d}T00:00:00Z`), w = (new Date(t).getUTCDay() + 6) % 7; return new Date(t - w * DAY).toISOString().slice(0, 10); }, plus = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
  /* 손으로 쓴 기록지는 한 주(월~일)에 한 번 이상 드린다(고시 제7조제2항). 끝난 주 가운데 아직 드리지 않은 것 */
  const HAND = ['직접 드림', '우편', '문자·카카오톡', '이메일', '팩스'], day = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : '');
  /* 드린 기록 한 줄. 옛 기록은 날짜 글 하나, 지금은 { on 드린 날, how, by 드린 직원, to 받은 분, sg 서명 } */
  function gaveOf(v) {
    if (!v || typeof v === 'string') return { on: day(v) }; const o = { on: day(v.on) }, s = (x) => String(x || '').trim().slice(0, 60); if (!o.on) return o;
    if (HAND.includes(v.how)) o.how = v.how; ['by', 'to'].forEach((k) => { if (s(v[k])) o[k] = s(v[k]); }); if (clean(v.sg)) o.sg = clean(v.sg); return o;
  }
  /* 수기 기록지인지: fill 청구 시각으로 채운 것, sent 전송내역에 '직접'으로 표시된 것, own 태그 없이 직접 쓴 것. 태그로 전송한 것과 내용이 없는 방문은 '' */
  const byHand = (p) => (!p || !p.done || p.service === 'nurse' ? '' : p.af ? 'fill' : p.rf ? (p.hand ? 'sent' : '') : has(p) ? 'own' : '');
  function toGive(data, ym, today) {
    const m = (data.months || {})[ym] || {}, by = {}; (m.plans || []).forEach((p) => { if (!p.done || (p.rf ? !p.hand : !p.rec)) return; const w = weekOf(p.date), k = `${p.clientId}|${w}`; (by[k] = by[k] || { key: k, clientId: p.clientId, week: w, end: plus(w, 6), ids: [], dates: [] }).ids.push(p.id); if (!by[k].dates.includes(p.date)) by[k].dates.push(p.date); });
    return Object.values(by).map((x) => Object.assign(x, { dates: x.dates.sort(), gave: gaveOf((m.gave || {})[x.key]).on, given: gaveOf((m.gave || {})[x.key]) })).filter((x) => x.gave || x.end < today).sort((a, b) => a.week.localeCompare(b.week));
  }
  /* 태그를 올린 달에 태그도 기록지도 없는 방문 */
  const noSheet = (data, ym) => { const l = ((data.months || {})[ym] || {}).plans || []; return l.some((p) => p.rf) ? l.filter((p) => p.done && !p.rf && p.service !== 'nurse' && !has(p)) : []; };
  LTC.careRec = { DID, STATE, HOW, ITEMS, BATH, HAND, gaveOf, of, has, noteOf, before, sum, clean, toGive, byHand, noSheet, weekOf, plus, blank };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
