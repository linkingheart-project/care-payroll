/* 일정·기록: 날짜별 방문 일정과 한 일 기록. 급여 계산에 쓰는 서비스 실적과는 따로 둔다. 화면과 무관한 순수 함수만 둔다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  const p2 = (n) => String(n).padStart(2, '0');
  const lastDay = (ym) => new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0)).getUTCDate();
  const weekday = (date) => new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)))).getUTCDay();
  const prevMonth = (ym) => { const y = Number(ym.slice(0, 4)), m = Number(ym.slice(5, 7)); return m === 1 ? `${y - 1}-12` : `${y}-${p2(m - 1)}`; };

  /* 달력 한 달: 일요일부터 시작하는 주 단위(mon이면 월요일부터). 그달이 아닌 칸은 '' */
  function weeks(ym, mon) {
    const first = (weekday(ym + '-01') + (mon ? 6 : 0)) % 7, n = lastDay(ym), cells = [];
    for (let i = 0; i < first; i++) cells.push('');
    for (let d = 1; d <= n; d++) cells.push(`${ym}-${p2(d)}`);
    while (cells.length % 7) cells.push('');
    const out = [];
    for (let i = 0; i < cells.length; i += 7) out.push(cells.slice(i, i + 7));
    return out;
  }

  /* from 날짜부터 그달 말까지, 고른 요일(0 일 ~ 6 토)에 해당하는 날짜. 요일을 고르지 않으면 그날 하루 */
  function repeatDates(from, days) {
    const ym = from.slice(0, 7), set = new Set((days || []).map(Number)), out = [];
    if (!set.size) return [from];
    for (let d = Number(from.slice(8, 10)); d <= lastDay(ym); d++) { const date = `${ym}-${p2(d)}`; if (set.has(weekday(date))) out.push(date); }
    return out;
  }

  /* 수급자의 기본 이용 일정(요일·시각·담당)으로 그달 일정을 만든다. 같은 날 같은 서비스·시각이 이미 있으면 넣지 않는다. from: 이 날부터(없으면 1일부터) */
  function fromRoutine(routine, clientId, ym, plans, newId, from) {
    const out = [];
    (routine || []).forEach((r) => { if (!(r.days || []).length || !r.service) return;
      repeatDates(from && from.slice(0, 7) === ym ? from : `${ym}-01`, r.days).forEach((date) => {
        if (plans.concat(out).some((p) => p.clientId === clientId && p.date === date && p.service === r.service && (p.time || '') === (r.time || ''))) return;
        out.push({ id: newId(), date, time: r.time || '', clientId, staffId: r.staffId || '', staffId2: r.service === 'bath' ? r.staffId2 || '' : '', service: r.service, code: r.code, done: false, note: '' });
      }); });
    return out;
  }

  const minutesOf = (p) => Number(p.code) || 60; // 방문요양은 제공시간(분), 목욕·간호처럼 분이 아닌 것은 60분으로 본다
  const startOf = (p) => { const m = /^(\d{1,2}):(\d{2})$/.exec(p.time || ''); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
  const endText = (p) => { const s = startOf(p); if (s === null) return ''; const e = s + minutesOf(p); return `${p2(Math.floor(e / 60) % 24)}:${p2(e % 60)}`; };

  /* 같은 직원이 같은 날 겹치는 시간에 잡힌 일정의 id */
  function clashes(plans) {
    const by = {}, hit = new Set();
    plans.forEach((p) => { const s = startOf(p); if (s === null) return; [p.staffId, p.staffId2].filter(Boolean).forEach((sid) => { (by[sid + '|' + p.date] = by[sid + '|' + p.date] || []).push({ id: p.id, s, e: s + minutesOf(p) }); }); });
    Object.values(by).forEach((list) => list.forEach((a, i) => list.slice(i + 1).forEach((b) => { if (a.id !== b.id && a.s < b.e && b.s < a.e) { hit.add(a.id); hit.add(b.id); } })));
    return hit;
  }

  // done 기록함 · miss 날짜가 지났는데 기록 없음 · plan 예정
  const statusOf = (p, today) => (p.done ? 'done' : p.date < today ? 'miss' : 'plan');

  /* 지난달 일정을 이달로: 같은 주차·같은 요일로 옮긴다(둘째 화요일 → 둘째 화요일). 이달에 없는 날은 뺀다. 기록은 비운다 */
  function copyMonth(plans, toYm, newId) {
    const n = lastDay(toYm), first = weekday(toYm + '-01');
    return plans.map((p) => {
      const wd = weekday(p.date), nth = Math.floor((Number(p.date.slice(8, 10)) - 1) / 7);
      const day = 1 + ((wd - first + 7) % 7) + nth * 7;
      if (day > n) return null;
      return { id: newId(), date: `${toYm}-${p2(day)}`, time: p.time || '', clientId: p.clientId, staffId: p.staffId || '', staffId2: p.staffId2 || '', service: p.service, code: p.code, done: false, note: '' };
    }).filter(Boolean);
  }

  LTC.schedule = { fromRoutine, weeks, repeatDates, clashes, statusOf, copyMonth, prevMonth, endText, minutesOf, weekday, lastDay };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
