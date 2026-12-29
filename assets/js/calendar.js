/* 달력: 프로그램 곳곳에 적힌 날짜(일정, 회의, 교육, 상담, 기한)를 한 달에 모아 본다. 화면과 무관한 순수 함수만 둔다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  const KINDS = [['plan', '방문 일정'], ['meet', '회의'], ['edu', '교육'], ['talk', '상담·기록'], ['due', '기한'], ['staff', '입사·퇴사'], ['memo', '메모']];
  /* 그 달의 일: [{ date, kind, text, tone(''|'warn'|'err'|'ok'), href, id }] */
  function events(data, ym, today) {
    const out = [], inM = (d) => typeof d === 'string' && d.slice(0, 7) === ym, add = (date, kind, text, href, tone, id) => out.push({ date, kind, text, href: href || '', tone: tone || '', id: id || '' });
    const cn = (id) => ((data.clients || []).find((c) => c.id === id) || {}).name || '', sn = (id) => ((data.staff || []).find((s) => s.id === id) || {}).name || '';
    const last = `${ym}-${String(new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0)).getUTCDate()).padStart(2, '0')}`;
    // 방문 일정: 날마다 건수
    const plans = (((data.months || {})[ym] || {}).plans || []), per = {}; plans.forEach((p) => { if (inM(p.date)) { per[p.date] = per[p.date] || { n: 0, done: 0 }; per[p.date].n += 1; if (p.done) per[p.date].done += 1; } });
    Object.keys(per).forEach((d) => add(d, 'plan', `방문 일정 ${per[d].n}건${per[d].done ? ` (한 일 ${per[d].done})` : ''}`, 'schedule.html', per[d].done === per[d].n ? 'ok' : ''));
    (data.meetings || []).forEach((m) => { if (inM(m.date)) add(m.date, 'meet', `${LTC.meet ? LTC.meet.label(m.kind) : '회의'}${m.clientId ? ` · ${cn(m.clientId)}` : ''}`, 'meetings.html'); });
    // 교육: 같은 날 같은 과목은 한 줄로
    const edu = {}; (data.snotes || []).forEach((r) => { if (r.type === 'edu' && inM(r.date)) { const k = `${r.date}|${r.kind}`; edu[k] = (edu[k] || 0) + 1; } });
    Object.keys(edu).forEach((k) => { const [d, kind] = k.split('|'); add(d, 'edu', `교육: ${kind} (${edu[k]}명)`, 'snotes.html', 'ok'); });
    (data.snotes || []).forEach((r) => { if (inM(r.date) && (r.type === 'talk' || r.type === 'grief' || r.type === 'health')) add(r.date, 'talk', `${r.type === 'talk' ? '직원 상담' : r.type === 'grief' ? '고충 접수' : '건강검진'}: ${sn(r.clientId)}`, 'snotes.html'); });
    (data.notes || []).forEach((r) => { if (inM(r.date) && (r.type === 'consult' || r.type === 'duty')) add(r.date, 'talk', `${r.type === 'consult' ? '상담' : '업무수행일지'}: ${cn(r.clientId)}`, 'notes.html'); });
    (data.intakes || []).forEach((r) => { if (inM(r.date)) add(r.date, 'talk', `이용 상담: ${r.name}`, 'intake.html'); });
    // 기한: 인정 만료, 서류 유효기간, 예산·결산, 급여일, 자가진단
    (data.clients || []).forEach((c) => { if (inM(c.certTo) && !((c.flow || {}).end || {}).date) add(c.certTo, 'due', `인정 만료: ${c.name}`, 'clients.html', c.certTo < today ? 'err' : 'warn'); });
    [['clients', 'clients.html'], ['staff', 'staff.html']].forEach(([key, href]) => (data[key] || []).forEach((p) => (p.docs || []).forEach((d) => { if (inM(d.until)) add(d.until, 'due', `서류 기한: ${p.name} ${d.name}`, href, d.until < today ? 'err' : 'warn'); })));
    if (LTC.budget && LTC.budget.schedule) [Number(ym.slice(0, 4)), Number(ym.slice(0, 4)) + 1].forEach((y) => LTC.budget.schedule(y, data.budgetSched, today).forEach((r) => { if (inM(r.due) && !r.at && !out.some((e) => e.id === r.key)) add(r.due, 'due', r.name, 'budget.html', r.state === 'err' ? 'err' : 'warn', r.key); }));
    const pd = /(\d{1,2})\s*일/.exec(String((data.org || {}).payday || '')); if (pd) { const d = `${ym}-${String(Math.min(Number(pd[1]), Number(last.slice(8)))).padStart(2, '0')}`; add(d, 'due', '급여일', 'payroll.html'); }
    const sc = (data.selfcheck || {})[ym]; if (!sc || !sc.reg) add(last, 'due', '모니터링 자가진단 등록 (이번 달)', 'monitor.html', last < today ? 'err' : 'warn');
    (data.staff || []).forEach((s) => { if (inM(s.join)) add(s.join, 'staff', `입사: ${s.name}`, 'staff.html'); if (inM(s.leave)) add(s.leave, 'staff', `퇴사: ${s.name}`, 'staff.html'); });
    (data.calendar || []).forEach((m) => { if (inM(m.date)) add(m.date, 'memo', m.text, '', '', m.id); });
    const order = KINDS.map(([k]) => k);
    return out.sort((a, b) => a.date.localeCompare(b.date) || order.indexOf(a.kind) - order.indexOf(b.kind) || a.text.localeCompare(b.text, 'ko'));
  }
  LTC.calendar = { KINDS, events };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
