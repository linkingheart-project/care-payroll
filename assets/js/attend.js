/* 출퇴근: 직원마다 정한 시간, 날마다 나온 시각과 들어간 시각, 한 달 근무시간을 센다.
   세부사항 제12조 제4항(근무일자와 출·퇴근시간을 적은 근무일지를 작성·보관), 고시 제49조(월 기준 근무시간), 제51조(휴게시간은 뺀다).
   data.workSet[직원] = {from, to, rest(분), days: [0~6], start(적기 시작하는 날)}, data.attend[날짜][직원] = {in, out, rest, memo, s: [정한 시작, 끝]}
   data.workDay[날짜][직원] = 그날만 다르게 정한 근무 {from, to, rest} 또는 쉬는 날 {off: true}, 둘 다 memo(까닭)
   data.holwork = 손으로 적은 유급휴일 근무 [{id, staffId, date, real(그달 실 근무 분), carry(이월 분)}]
   정한 시간이 없는 요양보호사는 방문 일정과 급여기록 시각을 쓴다. 여기 적은 시간은 급여 계산을 바꾸지 않는다. */
(function (root) {
  const LTC = root.LTC = root.LTC || {}, p2 = (n) => String(n).padStart(2, '0');
  /* 관공서 공휴일과 대체공휴일. 노동절·제헌절은 2026년부터 공휴일(그 전에도 근로자의 날은 유급휴일) */
  const HOLI = {
    2025: '0101신정 0127임시공휴일 0128설 연휴 0129설날 0130설 연휴 0301삼일절 0303대체공휴일 0501근로자의 날 0505어린이날 0506대체공휴일 0603대통령 선거일 0606현충일 0815광복절 1003개천절 1005추석 연휴 1006추석 1007추석 연휴 1008대체공휴일 1009한글날 1225성탄절',
    2026: '0101신정 0216설 연휴 0217설날 0218설 연휴 0301삼일절 0302대체공휴일 0501노동절 0505어린이날 0524부처님오신날 0525대체공휴일 0603지방선거일 0606현충일 0717제헌절 0815광복절 0817대체공휴일 0924추석 연휴 0925추석 0926추석 연휴 1003개천절 1005대체공휴일 1009한글날 1225성탄절',
    2027: '0101신정 0206설 연휴 0207설날 0208설 연휴 0209대체공휴일 0301삼일절 0501노동절 0503대체공휴일 0505어린이날 0513부처님오신날 0606현충일 0717제헌절 0719대체공휴일 0815광복절 0816대체공휴일 0914추석 연휴 0915추석 0916추석 연휴 1003개천절 1004대체공휴일 1009한글날 1011대체공휴일 1225성탄절 1227대체공휴일',
  };
  const book = {};
  Object.keys(HOLI).forEach((y) => { HOLI[y].split(/ (?=\d{4})/).forEach((x) => { book[`${y}-${x.slice(0, 2)}-${x.slice(2, 4)}`] = x.slice(4); }); });
  const holiday = (d) => book[d] || '', dow = (d) => new Date(`${d}T00:00:00Z`).getUTCDay(), plus = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
  const lastDay = (ym) => new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0)).getUTCDate(), daysIn = (ym) => Array.from({ length: lastDay(ym) }, (_, i) => `${ym}-${p2(i + 1)}`);
  /* 월 기준 근무시간. 공휴일을 모르는 해는 null */
  const baseHours = (ym) => (HOLI[ym.slice(0, 4)] ? daysIn(ym).filter((d) => dow(d) % 6 && !holiday(d)).length * 8 : null);
  const isTime = (t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t || ''), minOf = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  /* 휴게시간을 뺀 분. 다음 날로 넘어가면 이어서 센다 */
  const span = (a, b, rest) => (isTime(a) && isTime(b) ? Math.max(0, (minOf(b) - minOf(a) + 1440) % 1440 - (Number(rest) || 0)) : 0);
  // 근로기준법 제54조: 4시간이면 30분, 8시간이면 1시간
  const restFor = (a, b) => { const n = span(a, b, 0); return n >= 540 ? 60 : n >= 270 ? 30 : 0; };
  const hoursText = (m) => { const h = Math.floor(m / 60), r = Math.round(m % 60); return h && r ? `${h}시간 ${r}분` : r ? `${r}분` : `${h}시간`; };
  function setOf(data, id) { const w = (data.workSet || {})[id]; return w && isTime(w.from) && isTime(w.to) ? { from: w.from, to: w.to, rest: Number(w.rest) || 0, days: Array.isArray(w.days) ? w.days : [1, 2, 3, 4, 5], start: w.start || '' } : null; }
  const changeOf = (data, id, d) => ((data.workDay || {})[d] || {})[id] || null;
  /* 그날 일하기로 정한 시간. 쉬는 날이면 null */
  function planFor(data, id, d) {
    const ch = changeOf(data, id, d), set = setOf(data, id); if (ch) return ch.off ? null : { from: ch.from, to: ch.to, rest: Number(ch.rest) || 0 };
    return set && d >= set.start && set.days.includes(dow(d)) && !holiday(d) ? set : null;
  }
  /* 하루의 근무를 다르게 정한다. rec이 없으면 정한 요일대로 되돌린다 */
  function change(data, id, d, rec) {
    const all = data.workDay = data.workDay || {}, r = !rec ? null : rec.off ? { off: true } : isTime(rec.from) && isTime(rec.to) ? { from: rec.from, to: rec.to, rest: Number(rec.rest) || 0 } : null;
    if (!r) { if (all[d]) { delete all[d][id]; if (!Object.keys(all[d]).length) delete all[d]; } return false; }
    if (String(rec.memo || '').trim()) r.memo = String(rec.memo).trim(); (all[d] = all[d] || {})[id] = r; return true;
  }
  const same = (a, b) => (!a && !b) || !!(a && b && a.from === b.from && a.to === b.to && (Number(a.rest) || 0) === (Number(b.rest) || 0));
  /* 한 달을 한꺼번에: want[날짜] = {from, to, rest} 또는 null(쉬는 날). 늘 일하는 요일과 같으면 따로 적지 않는다. 바뀐 날수를 돌려준다 */
  function fill(data, id, want) {
    const set = setOf(data, id), days = Object.keys(want), any = days.some((d) => want[d]); let n = 0;
    days.forEach((d) => {
      const now = planFor(data, id, d), w = want[d] || null, ch = changeOf(data, id, d), usual = set && d >= set.start && set.days.includes(dow(d)) && !holiday(d) ? set : null;
      if (same(now, w)) { if (!set && !w) change(data, id, d, any ? { off: true, memo: (ch || {}).memo } : null); return; }
      n += 1; change(data, id, d, same(usual, w) ? (set || any ? (set ? null : { off: true }) : null) : w ? { from: w.from, to: w.to, rest: w.rest } : { off: true });
    });
    return n;
  }
  /* 이미 쓰고 있는 근무시간. 많이 쓰는 차례 */
  function shifts(data) {
    const by = {}, add = (w, n) => { if (w && isTime(w.from) && isTime(w.to)) { const k = `${w.from}|${w.to}|${Number(w.rest) || 0}`; by[k] = (by[k] || 0) + n; } };
    Object.values(data.workSet || {}).forEach((w) => add(w, 20)); Object.values(data.workDay || {}).forEach((o) => Object.values(o).forEach((w) => add(w, 1)));
    const l = Object.keys(by).sort((a, b) => by[b] - by[a] || a.localeCompare(b)); if (!l.length) l.push('09:00|18:00|60'); return l;
  }
  const plansOf = (data, id, ym) => (((data.months || {})[ym] || {}).plans || []).filter((p) => p.staffId === id || p.staffId2 === id);
  // 방문하는 시각이 곧 근무시간인 직원
  // 사회복지사 등은 달력에서 근무를 정한 달이면 방문이 있어도 정한 시간으로 센다
  const dayset = (data, id, ym) => Object.keys(data.workDay || {}).some((d) => d.slice(0, 7) === ym && data.workDay[d][id] && !data.workDay[d][id].off);
  const isVisitor = (s, data, ym) => !setOf(data, s.id) && !((s.job || 'caregiver') !== 'caregiver' && dayset(data, s.id, ym)) && ((s.job || 'caregiver') === 'caregiver' || plansOf(data, s.id, ym).length > 0);
  const here = (s, d) => !(s.join && s.join > d) && !(s.leave && s.leave < d);
  const leaveOn = (data, id, d) => (data.snotes || []).find((r) => r.type === 'leave' && r.clientId === id && d >= r.date && d <= LTC.leave.lastOf(r)) || null;
  const endOf = (p) => (isTime(p.to) ? p.to : p.service !== 'bath' && Number(p.code) && LTC.schedule ? LTC.schedule.endText(p) : '');
  const startOf = (p) => (isTime(p.from) ? p.from : isTime(p.time) ? p.time : '');
  /* 하루. st: before 근무 전·퇴사 뒤 / unset 정한 시간 없음 / off 쉬는 날 / leave 휴가 / wait 앞날 / now 오늘 아직 / miss 빠짐 / in 근무 중 / noout 퇴근 빠짐 / ok 적음 */
  function day(s, data, d, today, plans) {
    const o = { d, st: '', from: '', to: '', in: '', out: '', mins: 0, need: 0, memo: '', why: '', n: 0, leave: null, visit: false }; if (!here(s, d)) { o.st = 'before'; return o; }
    const rec = ((data.attend || {})[d] || {})[s.id], set = setOf(data, s.id); o.leave = leaveOn(data, s.id, d) || (LTC.leave.pauseOn(s, d) ? { kind: '휴직', pause: true } : null); if (o.leave) o.why = o.leave.kind;
    if (!rec && isVisitor(s, data, d.slice(0, 7))) {
      const l = (plans || plansOf(data, s.id, d.slice(0, 7))).filter((p) => p.date === d).sort((a, b) => startOf(a).localeCompare(startOf(b))), done = l.filter((p) => p.done); o.visit = true; o.n = l.length;
      if (!l.length) { o.st = o.leave ? 'leave' : 'off'; return o; }
      const ends = (x) => x.map(endOf).filter(Boolean).sort().pop() || ''; o.from = startOf(l[0]); o.to = ends(l);
      if (done.length) { o.in = startOf(done[0]); o.out = ends(done); done.forEach((p) => { o.mins += isTime(p.from) && isTime(p.to) ? span(p.from, p.to, 0) : LTC.schedule ? LTC.schedule.minutesOf(p) : 0; }); }
      o.need = o.mins; o.st = done.length === l.length ? 'ok' : d > today ? 'wait' : d === today ? (done.length ? 'in' : 'now') : 'miss'; return o;
    }
    const ch = changeOf(data, s.id, d), plan = planFor(data, s.id, d), early = !ch && set && d < set.start; if (plan) { o.from = plan.from; o.to = plan.to; o.need = span(plan.from, plan.to, plan.rest); } o.change = !!ch;
    if (rec) {
      if (Array.isArray(rec.s)) { o.from = rec.s[0] || ''; o.to = rec.s[1] || ''; o.need = span(o.from, o.to, rec.rest); } // 적을 때 정해져 있던 시간. 나중에 바꿔도 지난 기록은 그대로
      o.in = rec.in || ''; o.out = rec.out || ''; o.memo = rec.memo || ''; o.rest = Number(rec.rest) || 0; o.mins = span(o.in, o.out, rec.rest); o.st = o.in && o.out ? 'ok' : d >= today ? 'in' : 'noout';
      o.short = o.st === 'ok' && !o.leave && o.need > o.mins ? o.need - o.mins : 0; return o;
    }
    if (o.leave && o.leave.kind !== '반차') { o.st = 'leave'; return o; }
    if (!set && !ch) { o.st = 'unset'; return o; }
    if (early && set.days.includes(dow(d)) && !holiday(d)) { o.st = 'off'; o.why = '적기 전'; return o; }
    if (!plan) { o.st = 'off'; o.why = (ch && ch.memo) || holiday(d) || '쉬는 날'; return o; }
    o.st = d > today ? 'wait' : d === today ? 'now' : 'miss'; return o;
  }
  const NEED = ['miss', 'noout'];
  /* 한 달. mins는 적은 시각으로 센 시간. 방문 기록이 없고 청구자료만 있으면 그 시간(src: 'claim') */
  function month(s, data, ym, today) {
    const plans = plansOf(data, s.id, ym), days = daysIn(ym).map((d) => day(s, data, d, today, plans)), out = { days, visit: isVisitor(s, data, ym), mins: days.reduce((a, x) => a + x.mins, 0), work: days.filter((x) => x.mins > 0 || x.st === 'in').length, miss: days.filter((x) => NEED.includes(x.st)).length, leave: days.filter((x) => x.leave && !x.leave.pause && x.st !== 'off' && x.st !== 'before').length, base: baseHours(ym), src: '' };
    if (out.visit && !out.mins && LTC.hoursByStaff && (((data.months || {})[ym] || {}).visits || []).length) { try { const h = (LTC.hoursByStaff(data, ym) || {})[s.id]; if (h) { out.mins = h * 60; out.src = 'claim'; } } catch (e) { /* 계산할 수 없는 달 */ } }
    return out;
  }
  function put(data, id, d, rec) {
    const all = data.attend = data.attend || {}, r = {}; if (rec && isTime(rec.in)) r.in = rec.in; if (rec && isTime(rec.out)) r.out = rec.out;
    if (!r.in && !r.out) { if (all[d]) { delete all[d][id]; if (!Object.keys(all[d]).length) delete all[d]; } return false; }
    const plan = planFor(data, id, d), old = (all[d] || {})[id]; r.rest = Number(rec.rest) || 0; if (String(rec.memo || '').trim()) r.memo = String(rec.memo).trim();
    if (old && old.s) r.s = old.s; else if (plan) r.s = [plan.from, plan.to];
    (all[d] = all[d] || {})[id] = r; return true;
  }
  /* 근무일정표의 칸: 근 일하는 날, 휴 휴가, 반 반차, 빈칸 쉬는 날 */
  const WORK = ['ok', 'in', 'noout', 'miss', 'now', 'wait'];
  const mark = (x) => (x.st === 'leave' ? '휴' : !WORK.includes(x.st) ? '' : x.leave && x.leave.kind === '반차' ? '반' : '근');
  const rosterDays = (m) => m.days.filter((x) => { const k = mark(x); return k === '근' || k === '반'; }).length;

  /* 유급휴일 근무: 유급휴일에 일해 그달 근무시간이 월 기준 근무시간을 넘으면, 넘은 시간을 휴일마다 8시간까지 같은 해의 다른 날 근무시간으로 넘길 수 있다(세부사항 제12조 제2항). 나누어 쓰지 못한다.
     연차·반차는 근무시간으로 인정하는 시간이라 함께 센다(같은 조 제1항). st: calc 그달이 안 끝남 / under 넘지 않음 / todo 쓸 날을 정할 것 / used 정함 / lost 해가 지남 */
  const useOf = (data, id, date) => (data.snotes || []).find((r) => r.type === 'leave' && r.clientId === id && r.kind === '유급휴일 대체' && (r.x || {}).holi === date) || null;
  const paidLeave = (m) => m.days.reduce((a, x) => { const k = (x.leave || {}).kind; if (k === '연차' && x.st === 'leave' && dow(x.d) % 6 && !holiday(x.d)) return a + 480; return k === '반차' && WORK.includes(x.st) ? a + 240 : a; }, 0);
  function holidayRows(data, year, today) {
    const y = String(year), out = [], hand = (data.holwork || []).filter((h) => h.date.slice(0, 4) === y), days = Object.keys(book).filter((d) => d.slice(0, 4) === y && d <= today), end = (r) => { r.use = useOf(data, r.s.id, r.date); r.st = !r.id && r.date.slice(0, 7) >= today.slice(0, 7) ? 'calc' : !r.carry ? 'under' : r.use ? 'used' : y < today.slice(0, 4) ? 'lost' : 'todo'; out.push(r); };
    (data.staff || []).forEach((s) => {
      if ((s.ins || {}).owner) return; const by = {}, mine = hand.filter((h) => h.staffId === s.id);
      days.forEach((d) => { if (mine.some((h) => h.date === d)) return; const x = day(s, data, d, today); if (x.mins > 0 && !x.leave) (by[d.slice(0, 7)] = by[d.slice(0, 7)] || []).push({ d, mins: x.mins }); });
      Object.keys(by).forEach((ym) => { const m = month(s, data, ym, today), paid = paidLeave(m), base = m.base * 60; let over = Math.max(0, m.mins + paid - base);
        by[ym].forEach((h) => { const carry = Math.min(480, h.mins, over); over -= carry; end({ s, date: h.d, worked: h.mins, base, real: m.mins + paid, paid, carry }); }); });
      mine.forEach((h) => end({ id: h.id, s, date: h.date, worked: 0, base: (baseHours(h.date.slice(0, 7)) || 0) * 60, real: Number(h.real) || 0, paid: 0, carry: Math.min(480, Number(h.carry) || 0) }));
    });
    return out.sort((a, b) => a.date.localeCompare(b.date) || a.s.name.localeCompare(b.s.name, 'ko'));
  }
  const holidaysIn = (y) => Object.keys(book).filter((d) => d.slice(0, 4) === String(y)), years = Object.keys(HOLI);
  const logOf = (data, id, d) => (data.snotes || []).find((r) => r.type === 'log' && r.clientId === id && r.date === d) || null;
  /* 그날보다 앞의 마지막 근무일(보름 안) */
  function before(s, data, d, today) { for (let i = 1; i <= 15; i += 1) { const x = day(s, data, plus(d, -i), today); if (['ok', 'in', 'noout', 'miss'].includes(x.st)) return x.d; } return ''; }
  /* 그날 이 직원이 남긴 기록으로 '오늘 한 일'을 만든다 → 한 줄에 한 종류 */
  function doneOn(data, s, d) {
    const by = {}, T = LTC.notes.TYPES, name = (l, id) => ((l || []).find((x) => x.id === id) || {}).name || '', add = (k, n) => { if (n && !(by[k] = by[k] || []).includes(n)) by[k].push(n); };
    (data.notes || []).forEach((r) => { if (r.staffId === s.id && r.date === d && T[r.type]) add(T[r.type].label, name(data.clients, r.clientId)); });
    (data.snotes || []).forEach((r) => { if (r.staffId === s.id && r.date === d && T[r.type] && r.type !== 'log' && r.clientId !== s.id) add(T[r.type].label, name(data.staff, r.clientId)); });
    return Object.keys(by).map((k) => `${k}: ${by[k].join(', ')}`).join('\n');
  }
  LTC.attend = { fill, shifts, same, planFor, changeOf, change, mark, rosterDays, useOf, holidayRows, holidaysIn, years, plansOf, holiday, baseHours, daysIn, isTime, span, restFor, hoursText, setOf, isVisitor, here, day, month, put, logOf, before, doneOn, dow, plus, NEED };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
