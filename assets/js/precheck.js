/* 청구 전 점검: 방문 일정과 급여기록을 장기요양급여 제공기준 고시와 견주어 청구가 막히거나 깎일 것을 미리 찾는다.
   월 한도액, 가족요양 채운 날, 태그와 청구 시각도 여기서 센다. 금액은 rates와 engine에서만 온다. 화면과 무관한 순수 함수만 둔다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  const p2 = (n) => String(n).padStart(2, '0'), min = (t) => { const m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
  const CARE = ['care', 'family', 'cognitive'], heavy = (g) => g === '1' || g === '2';
  /* 기록지에 사유를 적어야 하는 여섯 가지. need가 없으면 적지 않아도 된다 */
  const WHY = {
    twice: ['하루 2회 이상 방문', '동의 내용과 요청한 사유', '제19조 제1항'], long: ['긴 시간 연속 방문', '동의 내용과 특별히 요청한 사유', '제19조 제4항'], pair: ['요양보호사 두 명이 함께 방문', '동의 내용과 그때의 몸·마음 상태', '제19조 제7항'],
    extra: ['밤·일요일·공휴일 방문', '그 시간에 방문해야 하는 사유', '제20조 제3항'], wash: ['한 명이 몸 씻기', '수치심 때문에 한 명이 한 사유', '제26조 제2항'], bath: ['7일 안에 목욕 두 번 이상', '변실금·요실금 등 피할 수 없는 사유', '제26조 제3항'],
  };
  const RULES = {
    grade: ['등급에 없는 급여', 'over', '제2조 제3항'], g5: ['5등급 방문요양', 'over', '제17조 제7항'], term: ['인정 유효기간 밖', 'over', '법 제19조'], gone: ['종결·보류한 동안의 방문', 'over', ''], many: ['하루 3회 넘음', 'over', '제19조 제1항'], gap: ['방문 간격 2시간 미만', 'soon', '제19조 제1항'],
    longday: ['긴 방문과 같은 날 다른 방문', 'over', '제19조 제2항·제5항'], longn: ['긴 방문 날 수 넘음', 'over', '제19조 제4항'], both: ['같은 시간 두 급여', 'over', '제14조'], cog1: ['인지활동형 하루 1회 넘음', 'over', '제17조 제5항'], cogm: ['인지활동형 특이사항 없음', 'todo', ''], cogt: ['인지활동형 시간', 'soon', '제17조 제5항·제19조 제13항'],
    fam1: ['가족요양 하루 1회 넘음', 'over', '제23조 제5항'], fam20: ['가족요양 월 20일 넘음', 'over', '제23조 제5항'], famother: ['가족요양과 같은 날 방문요양', 'over', '제23조 제5항'], fam160: ['가족요양보호사 다른 근무 160시간', 'over', '제23조 제3항'], famt: ['가족요양 시간 모자람', 'soon', '제23조 제4항'],
    solo: ['목욕 한 명', 'over', '제26조 제2항'], batht: ['목욕 시간 모자람', 'soon', '제26조 제1항'], staff: ['요양보호사 시간 겹침', 'over', '제15조 제2항'], stafft: ['근무하지 않는 직원', 'over', ''], limit: ['월 한도액 넘음', 'soon', '제13조 제6항'], why: ['기록지에 사유 없음', 'todo', ''],
    famless: ['가족요양 모자란 날', 'soon', '제23조'], conly: ['기록 없이 청구한 방문', 'over', ''], norec: ['제공기록지 없음', 'todo', '제7조 제1항'], give: ['기록지 전달 전', 'soon', '제7조 제2항'], cnone: ['청구하지 않은 방문', 'soon', ''], ctime: ['청구 시각이 기록과 다름', 'soon', ''],
  };
  const mark = (p) => p.cog || /인지자극활동\s*[1-9]/.test(p.note || '');
  /* 방문의 시작과 끝(분). 다녀온 방문은 실제 시각, 아니면 정한 시각. 자정을 넘으면 1440을 넘긴다 */
  function span(p) {
    const real = p.done && min(p.from) !== null && min(p.to) !== null, a = real ? min(p.from) : min(p.time); if (a === null) return null;
    const len = real ? (min(p.to) - a + 1440) % 1440 : p.service === 'bath' ? 60 : Number(p.code) || 60; return { a, b: a + len, len, real };
  }
  const weekOf = (d) => { const x = new Date(`${d}T00:00:00Z`); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); return x.toISOString().slice(0, 10); };
  const next = (d) => new Date(Date.parse(`${d}T00:00:00Z`) + 86400000).toISOString().slice(0, 10), sun = (d) => new Date(`${d}T00:00:00Z`).getUTCDay() === 0, hol = (d) => (LTC.attend ? LTC.attend.holiday(d) : '');
  /* 가산이 붙는 분: 공휴일 > 일요일 > 밤(22~06시). 겹치면 하나만 센다 */
  function extraOf(p) {
    const s = span(p), o = { holiday: 0, sunday: 0, night: 0 }; if (!s || p.service !== 'care') return o; const end = Math.min(s.b, s.a + Math.max(30, Number(p.code) || 30)), d2 = next(p.date);
    if (!hol(p.date) && !sun(p.date) && s.a >= 360 && end <= 1320) return o;
    for (let t = s.a; t < end; t += 1) { const d = t < 1440 ? p.date : d2, h = t % 1440; if (hol(d)) o.holiday += 1; else if (sun(d)) o.sunday += 1; else if (h >= 1320 || h < 360) o.night += 1; }
    if (mark(p)) o.night = 0; return o;
  }
  /* 방문 한 번의 급여비용(중증 가산 빼고). 공단 일정계획에서 온 수가가 있으면 그 금액을 쓴다 */
  function priceOf(p, r) {
    if (Number(p.won) > 0) return Number(p.won); const base = LTC.visitPrice(p.service, p.code, r); if (p.service !== 'care' || !base) return base;
    const x = extraOf(p), len = Math.max(30, Number(p.code) || 30), part = (n, pct) => Math.floor(base * pct / 100 * Math.min(1, n / len)); return base + Math.round((part(x.holiday, r.add.holiday) + part(x.sunday, r.add.sunday) + part(x.night, r.add.night)) / 10) * 10;
  }
  const cap = (data, c, ym) => { const x = LTC.clientAsOf ? LTC.clientAsOf(c, ym) : c; return LTC.ratesFor(ym, data.rateOverrides).limit[x.grade] || 0; };
  /* 수급자마다 월 한도액, 쓴 금액, 남은 금액. 청구자료를 올린 달은 청구한 금액(from 'claim'), 아니면 짜 둔 일정(from 'plan')으로 센다 */
  function limits(data, ym, computed) {
    const m = (data.months || {})[ym] || {}, r = LTC.ratesFor(ym, data.rateOverrides), out = {}, by = {}; (data.clients || []).forEach((c) => { by[c.id] = c; });
    const claimed = new Set((m.visits || []).filter((v) => v.src === 'claim').map((v) => v.clientId)), bills = {}; if (claimed.size) ((computed || LTC.computeMonth(data, ym)).bills || []).forEach((b) => { bills[b.client.id] = b; });
    const put = (id, used, from, limit) => { if (limit) out[id] = { limit, used, from, left: limit - used, over: Math.max(0, used - limit) }; };
    (m.plans || []).forEach((p) => { if (!claimed.has(p.clientId) && by[p.clientId]) { const x = out[p.clientId]; if (x) { x.used += priceOf(p, r); } else out[p.clientId] = { used: priceOf(p, r) }; } });
    Object.keys(out).forEach((id) => { const u = out[id].used; delete out[id]; put(id, u, 'plan', cap(data, by[id], ym)); });
    claimed.forEach((id) => { if (bills[id] && by[id]) put(id, bills[id].home, 'claim', bills[id].limit); }); return out;
  }
  /* 가족요양: 90분은 이용할 수 있는 날마다, 60분은 한 달 20일. 이용 시작 전, 끝난 뒤, 인정 유효기간 밖은 뺀다
     → {code, need 채울 날, got 채운 날(다녀왔거나 앞으로 갈 날), short 모자란 날, miss 빠진 날짜} 또는 null */
  function family(data, ym, c, today) {
    const m = (data.months || {})[ym] || {}, l = (m.plans || []).filter((p) => p.clientId === c.id && p.service === 'family'), rt = (c.routine || []).filter((x) => x.service === 'family'); if (!l.length && !rt.length) return null;
    const n90 = l.filter((p) => String(p.code) === '90').length, code = l.length ? (n90 * 2 >= l.length ? '90' : '60') : String(rt[0].code) === '90' ? '90' : '60', fl = c.flow || {}, from = (fl.service || {}).date || '', end = (fl.end || {}).date || '', cert = LTC.terms ? LTC.terms.until(c) : c.certTo || '';
    const last = new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0)).getUTCDate(), can = Array.from({ length: last }, (_, i) => `${ym}-${p2(i + 1)}`).filter((d) => (!from || d >= from) && (!end || d <= end) && (!cert || d <= cert) && (!c.certFrom || d >= c.certFrom || (c.certs || []).length > 1));
    const ok = new Set(l.filter((p) => p.done || p.date >= today).map((p) => p.date)), need = code === '90' ? can.length : Math.min(20, can.length), got = can.filter((d) => ok.has(d)).length;
    return { code, need, got, short: Math.max(0, need - got), miss: can.filter((d) => !ok.has(d)), can: can.length };
  }
  /* 그 방문의 기록지에 사유를 적어야 하는 것 */
  function whysOf(p, list, c) {
    const out = [], g = (c || {}).grade, s = span(p), day = list.filter((x) => x.clientId === p.clientId && x.date === p.date), me = (x) => x.id === p.id;
    if (p.service === 'care' || p.service === 'cognitive') {
      const others = day.filter((x) => !me(x) && (x.service === 'care' || x.service === 'cognitive')), pair = others.some((x) => { const y = span(x); return s && y && s.a < y.b && y.a < s.b && x.staffId !== p.staffId; });
      if (pair) out.push('pair'); if (others.some((x) => { const y = span(x); return !(s && y && s.a < y.b && y.a < s.b); })) out.push('twice');
      const len = s && s.real ? s.len : Number(p.code) || 0; if (len >= (heavy(g) ? 270 : 210)) out.push('long');
      const e = extraOf(p); if (e.holiday + e.sunday + e.night > 0) out.push('extra');
    }
    if (p.service === 'bath') { if (!p.staffId2) out.push('wash'); const l = list.filter((x) => x.clientId === p.clientId && x.service === 'bath').sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || ''))), day = (d) => Date.parse(d + 'T00:00:00Z') / 864e5; let first = null; for (const x of l) { const over = first !== null && day(x.date) - first < 7; if (!over) first = day(x.date); if (me(x)) { if (over) out.push('bath'); break; } } } // 주 1회: 앞 목욕 날부터 7일. 8일째부터 새로 센다
    return out;
  }
  const said = (p, k) => String(((p || {}).rs || {})[k] || '').trim();
  /* 한 달 점검 → [{rule, lv, clientId, staffId, ids: [방문], dates, text}]. 앞날 일정도 본다 */
  function run(data, ym, today, computed) {
    const m = (data.months || {})[ym] || {}, plans = (m.plans || []).slice().sort((a, b) => (a.date + (a.time || '99')).localeCompare(b.date + (b.time || '99'))), cl = {}, st = {}, out = [], per = {};
    (data.clients || []).forEach((c) => { cl[c.id] = LTC.clientAsOf ? LTC.clientAsOf(c, ym) : c; }); (data.staff || []).forEach((s) => { st[s.id] = s; });
    const add = (rule, clientId, l, text, o) => { if (l.length || o) out.push(Object.assign({ rule, lv: RULES[rule][1], clientId, staffId: '', ids: l.map((p) => p.id), dates: [...new Set(l.map((p) => p.date))], text }, o)); };
    plans.forEach((p) => { if (cl[p.clientId]) (per[p.clientId] = per[p.clientId] || []).push(p); });
    const dayBox = new Set((m.stays || []).filter((s) => s.service === 'day').map((s) => s.clientId)), kinHours = {};
    plans.forEach((p) => { if (p.service !== 'family') [p.staffId, p.staffId2].filter(Boolean).forEach((id) => { const s = span(p); kinHours[id] = (kinHours[id] || 0) + (s ? s.len : 0); }); });
    Object.keys(per).forEach((id) => {
      const c = cl[id], l = per[id], g = c.grade, by = {}, fl = c.flow || {}, end = (fl.end || {}).date || '', cert = LTC.terms ? LTC.terms.until(c) : c.certTo || ''; l.forEach((p) => { (by[p.date] = by[p.date] || []).push(p); });
      const care = (d) => by[d].filter((p) => p.service === 'care' || p.service === 'cognitive'), fam = (d) => by[d].filter((p) => p.service === 'family'), D = Object.keys(by).sort(), pick = (f) => D.flatMap(f), W = whysOf;
      if (g === '6') add('grade', id, l.filter((p) => CARE.includes(p.service) || p.service === 'bath'), '인지지원등급은 방문요양과 방문목욕을 이용할 수 없습니다.');
      if (g === '5') { const bad = l.filter((p) => (p.service === 'care' || p.service === 'family') && !mark(p)); if (bad.length) add('g5', id, bad, dayBox.has(id) ? '주야간보호를 8시간 이상 이용한 날만 앞뒤로 2시간까지 됩니다. 그날 이용했는지 보세요.' : '5등급은 인지활동형 방문요양만 됩니다. 인지활동형이면 방문을 열어 표시하세요.', dayBox.has(id) || bad.some((p) => p.service === 'family') ? { lv: 'soon' } : null); }
      if (cert) add('term', id, l.filter((p) => p.date > cert), `인정 유효기간이 ${Number(cert.slice(5, 7))}월 ${Number(cert.slice(8))}일에 끝납니다. 갱신한 인정서를 넣으세요.`);
      if (end) add('gone', id, l.filter((p) => p.date > end), `${Number(end.slice(5, 7))}월 ${Number(end.slice(8))}일에 이용이 끝난 분입니다.`);
      { const H = LTC.clientFlow, on = H && H.holdOn ? l.filter((p) => H.holdOn(c, p.date)) : []; if (on.length) add('gone', id, on, `보류 중인 날의 방문입니다(${H.holdOn(c, on[0].date).why}).`); }
      // 겹치지 않는 방문만 횟수로 센다
      const turns = (d) => { const o = []; care(d).forEach((p) => { const s = span(p), q = s && o.find((x) => x.s && s.a < x.s.b && x.s.a < s.b); if (q) q.l.push(p); else o.push({ s, l: [p] }); }); return o; };
      add('many', id, pick((d) => (turns(d).length > 3 ? care(d) : [])), '방문요양은 하루 3회까지 청구합니다.');
      add('gap', id, pick((d) => { const t = turns(d).filter((x) => x.s).sort((a, b) => a.s.a - b.s.a); return t.flatMap((x, i) => (i && x.s.a - t[i - 1].s.b < 120 ? x.l : [])); }), '앞 방문이 끝나고 2시간이 안 되어 시작했습니다. 두 방문을 합쳐 1회로 청구합니다.');
      const L = (p) => { const s = span(p); return s && s.real ? s.len : Number(p.code) || 0; }, longs = l.filter((p) => p.service === 'care' && L(p) >= 210), big = l.filter((p) => p.service === 'care' && L(p) >= (heavy(g) ? 270 : 210)), room = heavy(g) ? 8 : 4;
      add('longday', id, longs.filter((p) => turns(p.date).length > 1), '210분 이상 방문한 날에는 다른 방문요양을 함께 청구할 수 없습니다.');
      const bigDays = [...new Set(big.map((p) => p.date))]; if (g !== '5' && g !== '6') add('longn', id, big.filter((p) => bigDays.indexOf(p.date) >= room), `${heavy(g) ? '270분 이상은 한 달 8일' : '210분 이상은 한 달 4일'}까지입니다. 이달 ${bigDays.length}일입니다.`);
      add('both', id, pick((d) => by[d].filter((p) => p.service === 'bath' && by[d].some((x) => { const a = span(p), b = span(x); return CARE.includes(x.service) && a && b && a.a < b.b && b.a < a.b; }))), '방문요양과 방문목욕은 같은 시간에 함께 할 수 없습니다.');
      const cog = l.filter((p) => p.service !== 'bath' && (p.cog || p.service === 'cognitive')); add('cog1', id, cog.filter((p, i) => cog.findIndex((x) => x.date === p.date) !== i), '인지활동형 방문요양은 하루 1회입니다.');
      add('cogt', id, cog.filter((p) => p.service !== 'family' && (L(p) < 120 || L(p) > 180)), '인지활동형은 120분 이상 180분 이하입니다. 모자라거나 넘으면 사유를 기록지에 적습니다.');
      add('cogm', id, cog.filter((p) => p.done && !/특이사항:\s*\S/.test(p.note || '')), '인지활동형은 한 프로그램 내용을 특이사항에 자세히 적습니다.');
      const f90 = l.filter((p) => p.service === 'family'), f60 = f90.filter((p) => String(p.code) !== '90'), f60d = [...new Set(f60.map((p) => p.date))];
      add('fam1', id, pick((d) => fam(d).slice(1)), '가족요양은 하루 1회만 청구합니다.'); add('fam20', id, f60.filter((p) => f60d.indexOf(p.date) >= 20), `60분 가족요양은 한 달 20일까지입니다. 이달 ${f60d.length}일입니다.`);
      add('famother', id, pick((d) => (fam(d).length ? care(d) : [])), '가족요양을 한 날에는 다른 방문요양을 청구할 수 없습니다.');
      add('famt', id, f90.filter((p) => { const s = span(p); return s && s.real && s.len < (String(p.code) === '90' ? 90 : 60); }), '정한 시간보다 짧게 기록되었습니다.');
      [...new Set(f90.map((p) => p.staffId).filter(Boolean))].forEach((sid) => { const h = (kinHours[sid] || 0) / 60; if (h >= 160) add('fam160', id, f90.filter((p) => p.staffId === sid), `${(st[sid] || {}).name || '요양보호사'} 님이 다른 수급자에게 이달 ${Math.floor(h)}시간 근무해 가족요양을 청구할 수 없습니다.`); });
      const baths = l.filter((p) => p.service === 'bath'); add('solo', id, baths.filter((p) => !p.staffId2 && !said(p, 'wash')), '방문목욕은 두 명이 해야 합니다. 두 번째 직원을 넣거나 한 명이 한 사유를 적으세요.');
      add('batht', id, baths.filter((p) => { const s = span(p); return s && s.real && s.len < 60; }), '40분 이상 60분 미만은 80%만, 40분 미만은 청구하지 못합니다.');
      const no = {}; l.forEach((p) => { if (!p.done && p.date > today) return; W(p, l, c).filter((k) => k !== 'wash' && !said(p, k)).forEach((k) => { (no[k] = no[k] || []).push(p); }); });
      Object.keys(no).forEach((k) => add('why', id, no[k], `${WHY[k][0]}: ${WHY[k][1]}을 기록지에 적어야 합니다.`.replace(/([태유])을/, '$1를'), { why: k }));
    });
    const hit = LTC.schedule ? LTC.schedule.clashes(plans) : new Set(); [...new Set(plans.filter((p) => hit.has(p.id)).map((p) => p.clientId))].filter((id) => cl[id]).forEach((id) => add('staff', id, per[id].filter((p) => hit.has(p.id)), '같은 요양보호사가 같은 시간에 다른 분에게도 가 있습니다. 한집에 사는 두 분이면 시간을 나누어 청구합니다.'));
    Object.keys(per).forEach((id) => add('stafft', id, per[id].filter((p) => [p.staffId, p.staffId2].some((s) => st[s] && ((st[s].leave && p.date > st[s].leave) || (st[s].join && p.date < st[s].join)))), '입사하기 전이거나 퇴사한 뒤의 방문입니다.'));
    const lim = limits(data, ym, computed); Object.keys(lim).filter((id) => lim[id].over > 0 && cl[id]).forEach((id) => out.push({ rule: 'limit', lv: 'soon', clientId: id, staffId: '', ids: [], dates: [], text: `${lim[id].from === 'claim' ? '청구한' : '짜 둔'} 급여가 한도보다 ${lim[id].over.toLocaleString('ko-KR')}원 많습니다. 넘은 금액은 수급자가 모두 냅니다.` }));
    const O = { over: 0, soon: 1, todo: 2 }; return out.sort((a, b) => O[a.lv] - O[b.lv]);
  }

  /* 청구내역의 방문 시각을 달에 작게 남긴다: {'수급자|직원|급여|코드': '010900120003 …'} (날 2자리, 시작 4자리, 끝 4자리, 심사불능이면 x) */
  const four = (t) => { const v = min(t); return v === null ? '----' : p2(Math.floor(v / 60)) + p2(v % 60); }, clock = (s) => (/^\d{4}$/.test(s) ? `${s.slice(0, 2)}:${s.slice(2)}` : '');
  function pack(rows) { const o = {}; rows.forEach((r) => { const k = [r.clientId, r.staffId || '', r.service, r.code].join('|'); (o[k] = o[k] || []).push(r.date.slice(8) + four(r.start) + four(r.end) + (r.bad ? 'x' : '')); }); Object.keys(o).forEach((k) => { o[k] = o[k].sort().join(' '); }); return o; }
  const unpack = (ym, o) => Object.keys(o || {}).flatMap((k) => { const [clientId, staffId, service, code] = k.split('|'); return String(o[k]).split(' ').filter(Boolean).map((s) => ({ clientId, staffId, service, code, date: `${ym}-${s.slice(0, 2)}`, start: clock(s.slice(2, 6)), end: clock(s.slice(6, 10)), bad: s.slice(10) === 'x' })); });
  /* 급여기록(태그)과 청구한 방문을 한 건씩 짝짓는다 → {of: Map(방문 id → {c, state, off}), only: [청구에만 있는 것], has}
     state: same 같음 · time 시각 다름 · none 청구 없음 · bad 심사불능 */
  function pairs(data, ym) {
    const m = (data.months || {})[ym] || {}, cs = unpack(ym, m.cv), of = new Map(), used = new Set(), box = (s) => (s === 'bath' ? 'bath' : s === 'nurse' ? 'nurse' : 'care'), key = (x) => `${x.clientId}|${x.date}|${box(x.service)}`, by = {}; if (!cs.length) return { of, only: [], has: false };
    cs.forEach((c) => { (by[key(c)] = by[key(c)] || []).push(c); }); const gap = (a, b) => { const x = min(a), y = min(b); return x === null || y === null ? 0 : Math.abs(x - y); };
    (m.plans || []).filter((p) => p.done).slice().sort((a, b) => String(a.from || a.time).localeCompare(String(b.from || b.time))).forEach((p) => {
      const l = (by[key(p)] || []).filter((c) => !used.has(c)).sort((a, b) => gap(a.start, p.from || p.time) - gap(b.start, p.from || p.time)), c = l[0]; if (!c) { of.set(p.id, { c: null, state: 'none', off: 0 }); return; }
      used.add(c); const off = Math.max(gap(c.start, p.from || p.time), p.to ? gap(c.end, p.to) : 0); of.set(p.id, { c, off, state: c.bad ? 'bad' : off > 10 ? 'time' : 'same' });
    });
    return { of, only: cs.filter((c) => !used.has(c)), has: true };
  }

  /* 화면에 보일 모든 점검: 고시 규칙 + 모자란 가족요양 + 청구와 견준 것 */
  const dayList = (l) => l.map((d) => Number(d.slice(8))).join(', ');
  function all(data, ym, today, computed) {
    const m = (data.months || {})[ym] || {}, out = run(data, ym, today, computed), z = pairs(data, ym), by = {}; if (!(m.plans || []).length) return [];
    (data.clients || []).forEach((c) => { if (!m.plans.some((p) => p.clientId === c.id && p.service === 'family')) return; const f = family(data, ym, c, today); if (f && f.short) out.push({ rule: 'famless', lv: 'soon', clientId: c.id, staffId: '', ids: [], dates: f.code === '90' || f.miss.length < 12 ? f.miss : [], text: `${f.code}분 가족요양은 이달 ${f.need}일까지 할 수 있는데 ${f.got}일입니다. ${f.short}일이 모자랍니다.` }); });
    if (LTC.careRec) { const R = LTC.careRec, on = (l, f) => { const g = {}; l.forEach((x) => { const o = g[x.clientId] = g[x.clientId] || { clientId: x.clientId, staffId: '', ids: [], dates: [] }; f(o, x); }); return Object.values(g); };
      on(R.noSheet(data, ym), (o, p) => { o.ids.push(p.id); if (!o.dates.includes(p.date)) o.dates.push(p.date); }).forEach((o) => out.push(Object.assign(o, { rule: 'norec', lv: 'todo', text: '태그가 없는 방문입니다. 제공기록지를 직접 적고 서명을 받아야 합니다.' })));
      on(R.toGive(data, ym, today).filter((x) => !x.gave && !x.free), (o, x) => { o.dates.push(...x.dates); }).forEach((o) => out.push(Object.assign(o, { rule: 'give', lv: 'soon', text: '손으로 쓴 기록지는 한 주에 한 번 이상 드려야 합니다. 드린 날을 적어 주세요.' }))); }
    if (z.has) { const put = (rule, id, p, date, text) => { const k = `${rule}|${id}`, x = by[k] = by[k] || { rule, lv: RULES[rule][1], clientId: id, staffId: '', ids: [], dates: [], text }; if (p) x.ids.push(p.id); if (!x.dates.includes(date)) x.dates.push(date); };
      m.plans.filter((p) => z.of.has(p.id)).forEach((p) => { const r = z.of.get(p.id); if (r.state === 'none') put('cnone', p.clientId, p, p.date, '급여기록은 있는데 청구자료에 없습니다.'); if (r.state === 'time') put('ctime', p.clientId, p, p.date, '기록한 시작이나 끝 시각이 청구한 시각과 10분 넘게 다릅니다.'); });
      z.only.forEach((c) => put('conly', c.clientId, null, c.date, '청구자료에는 있는데 급여기록이 없습니다.')); }
    const O = { over: 0, soon: 1, todo: 2 }; return out.concat(Object.values(by)).map((x) => Object.assign(x, { dates: x.dates.slice().sort() })).sort((a, b) => O[a.lv] - O[b.lv]);
  }

  LTC.precheck = { all, dayList, WHY, RULES, run, whysOf, said, limits, family, priceOf, extraOf, span, weekOf, pack, unpack, pairs };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
