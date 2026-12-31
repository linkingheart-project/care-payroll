/* 공단 청구내역상세 읽기: 방문 한 건이 한 줄인 표를 수급자·직원·서비스별 한 달 실적으로 묶는다.
   금액은 계산하지 않고 공단 표의 수가를 그대로 쓴다. */
(function (root) {
  const LTC = root.LTC = root.LTC || {};

  const FIELDS = LTC.sheet.toFields([
    ['status', '처리상태', ['상태'], ['처리상태']],
    ['client', '수급자', ['수급자', '성명'], ['수급자성명', '수급자명']],
    ['no', '장기요양인정번호', ['인정번호'], ['인정관리번호', '장기요양인정번호']],
    ['date', '날짜', ['일자', '날짜', '급여일'], ['급여제공일자', '제공일자', '서비스일자']],
    ['start', '시작시간', ['시작'], ['시작시간', '시작시각']],
    ['end', '종료시간', ['종료'], ['종료시간', '종료시각']],
    ['worker', '담당 직원', ['직원명', '종사자명', '제공자'], ['요양보호사명', '요양요원명', '급여제공자']],
    ['code', '수가코드', [], ['수가코드']],
    ['label', '수가명', [], ['수가명']],
    ['price', '수가', ['수가', '금액', '급여비용'], []],
  ]);
  const REQUIRED = ['client', 'date', 'worker', 'label', 'price'];

  const detect = (rows) => LTC.sheet.detect(rows, FIELDS, 'client');
  const missing = (mapping) => REQUIRED.filter((id) => !mapping.includes(id)).map((id) => FIELDS.find((f) => f.id === id).label);

  const minutesOf = (t) => { const m = /^(\d{1,2}):?(\d{2})/.exec(t || ''); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
  function duration(a, b) {
    const x = minutesOf(a), y = minutesOf(b);
    return x === null || y === null ? 0 : (y - x + 1440) % 1440;
  }

  /* 수가명과 수가코드 → 서비스, 제공시간, 가산. 모르는 수가면 null */
  function kindOf(row) {
    const { label, code } = row;
    if (/중증.*가산/.test(label)) return { severe: true, bath: /^B29/.test(code) || /목욕/.test(label) };
    const over = /한도/.test(label) && /초과/.test(label);
    const day = new Date(row.date + 'T00:00:00Z').getUTCDay();
    const extra = /공휴일/.test(label) ? 'holiday' : /심야|일요일/.test(label) ? (day === 0 ? 'sunday' : 'night') : '';
    const named = Number((/(\d+)\s*분/.exec(label) || [])[1]) || 0;
    if (/목욕/.test(label)) return { service: 'bath', code: /이용하지/.test(label) ? 'none' : /가정\s*내/.test(label) ? 'home' : 'in', extra: '', over };
    if (/간호/.test(label) && !/조무/.test(label)) {
      const min = named || duration(row.start, row.end);
      if (!min) return null;
      return { service: 'nurse', code: /미만/.test(label) && min <= 30 ? '15' : min >= 60 ? '60' : min >= 30 ? '30' : '15', extra, over };
    }
    if (!/^B1/.test(code) && !/방문요양/.test(label)) return null;
    // 한도 초과 줄에는 제공시간이 없어 시작·종료 시각으로 정한다
    const min = over ? duration(row.start, row.end) : named || duration(row.start, row.end);
    if (!min) return null;
    if (/가족/.test(label)) return { service: 'family', code: min >= 90 ? '90' : '60', extra: '', over };
    const step = min >= 270 ? 270 : Math.min(240, Math.max(30, Math.floor(min / 30) * 30));
    return { service: 'care', code: String(step), extra, over, long: step === 270 };
  }

  function sameTime(a, b) {
    const [a1, a2, b1, b2] = [a.start, a.end, b.start, b.end].map(minutesOf);
    if (a1 === null || b1 === null) return a.start === b.start && a.status !== b.status;
    return a1 === b1 || (a2 !== null && b2 !== null && a1 < b2 && b1 < a2);
  }

  const REJECTED = /불능|반려|취소|삭제/;
  const rank = (status) => (REJECTED.test(status) ? 3 : /지급/.test(status) ? 0 : /청구/.test(status) ? 1 : 2);

  /* 표 → { missing, unread, months: [{ ym, visits, ... }] }
     visits 한 줄: { client: {name, tail}, worker, worker2, service, code, count, sunday, holiday, night, amount, severe, hours, over, rejected, lost }
     rejected: 심사불능으로 남은 방문. amount·severe는 0이고 청구했던 금액은 lost에 둔다 */
  function parse({ rows, header, mapping }) {
    const lack = missing(mapping);
    if (lack.length) return { missing: lack, unread: 0, months: [] };
    const at = {};
    mapping.forEach((id, i) => { if (id) at[id] = i; });
    const get = (r, id) => (at[id] === undefined ? '' : String(r[at[id]] || '').trim());

    const byMonth = {};
    let unread = 0;
    rows.slice(header + 1).forEach((r) => {
      const date = LTC.staffImport.parseDate(get(r, 'date'), 'day');
      const price = LTC.staffImport.parseMoney(get(r, 'price'));
      const client = LTC.clientImport.bare(get(r, 'client'));
      if (!date || price === null || !client) { unread += 1; return; }
      const row = {
        status: get(r, 'status'), client, no: get(r, 'no'), date, start: get(r, 'start'), end: get(r, 'end'),
        worker: get(r, 'worker'), code: get(r, 'code'), label: get(r, 'label'), price,
      };
      const ym = date.slice(0, 7);
      (byMonth[ym] = byMonth[ym] || []).push(row);
    });
    return { missing: [], unread, months: Object.keys(byMonth).sort().map((ym) => readMonth(ym, byMonth[ym])) };
  }

  function readMonth(ym, all) {
    // 심사불능 뒤 다시 청구하면 같은 방문이 여러 번 나온다. 시작 시각이 몇 분 다르게 적히기도 해서,
    // 같은 직원이 같은 수급자에게 겹치는 시간에 한 같은 수가는 한 번으로 본다
    const kept = {};
    const rows = all.slice().sort((x, y) => rank(x.status) - rank(y.status)).filter((r) => {
      const key = [r.client, r.no, r.date, r.worker, r.code, r.label].join('|');
      const list = kept[key] = kept[key] || [];
      if (list.some((x) => sameTime(x, r))) return false;
      list.push(r);
      return true;
    });
    const out = { ym, rows: all.length, repeated: all.length - rows.length, unknown: {} };
    const miss = (label) => { out.unknown[label] = (out.unknown[label] || 0) + 1; };
    const visits = [], severe = [], baths = {};

    rows.forEach((r) => {
      const kind = kindOf(r);
      const rejected = REJECTED.test(r.status);
      if (!kind) { miss(r.label || r.code || '수가명 없음'); return; }
      if (kind.severe) { severe.push({ r, kind, rejected }); return; }
      const v = { r, kind, rejected, workers: [r.worker], amount: rejected ? 0 : r.price, severe: 0, lost: { amount: rejected ? r.price : 0, severe: 0 }, hours: kind.long ? Math.floor(duration(r.start, r.end) / 30) / 2 || 4.5 : null };
      if (kind.service === 'bath') { const k = [r.client, r.no, r.date].join('|'); (baths[k] = baths[k] || []).push(v); } else visits.push(v);
    });

    // 방문목욕은 직원마다 한 줄씩 같은 수가가 적혀 있다. 두 줄을 한 번의 방문으로 묶는다
    Object.values(baths).forEach((list) => {
      const left = list.sort((a, b) => (a.rejected - b.rejected) || (a.r.start > b.r.start) - (a.r.start < b.r.start));
      while (left.length) {
        const a = left.shift();
        // 한 명의 줄만 심사불능이어도 같은 방문이다
        const other = (test) => left.findIndex((b) => b.r.worker !== a.r.worker && test(b));
        const same = other((b) => b.rejected === a.rejected);
        const i = same >= 0 ? same : other(() => true);
        if (i >= 0) a.workers.push(left.splice(i, 1)[0].r.worker);
        visits.push(a);
      }
    });

    severe.forEach(({ r, kind, rejected }) => {
      const same = visits.filter((v) => v.rejected === rejected && v.r.client === r.client && v.r.no === r.no && v.r.date === r.date && (v.kind.service === 'bath') === kind.bath);
      const v = same.find((x) => x.workers.includes(r.worker)) || same[0];
      if (v && rejected) v.lost.severe += r.price; else if (v) v.severe += r.price; else if (!rejected) miss(r.label + ', 짝이 되는 방문 없음');
    });

    // 그날 가족요양도 한 직원은 다른 방문의 휴일(일요일·공휴일) 가산수당 대상이 아니다. 직원마다 그런 방문 수를 함께 센다
    const famDay = new Set(visits.filter((v) => v.kind.service === 'family' && !v.rejected).flatMap((v) => v.workers.filter(Boolean).map((w) => `${w}|${v.r.date}`)));
    const groups = {};
    visits.forEach((v) => {
      const workers = v.workers.filter(Boolean).sort();
      const key = [v.r.client, v.r.no, workers.join('+'), v.kind.service, v.kind.code, v.rejected].join('|');
      const g = groups[key] = groups[key] || {
        client: { name: v.r.client, tail: LTC.clientImport.tailOf(v.r.no), no: LTC.clientImport.noOf(v.r.no) }, worker: workers[0] || '', worker2: workers[1] || '', service: v.kind.service, code: v.kind.code,
        count: 0, sunday: 0, holiday: 0, night: 0, amount: 0, severe: 0, hours: v.hours === null ? null : 0, over: 0, rejected: v.rejected, lost: { amount: 0, severe: 0 },
      };
      g.count += 1;
      if (v.kind.extra) g[v.kind.extra] += 1;
      if (['holiday', 'sunday'].includes(v.kind.extra) && v.kind.service !== 'family') (v.kind.extra === 'holiday' ? ['holFam', 'holFam2'] : ['sunFam', 'sunFam2']).forEach((k, i) => { if (workers[i] && famDay.has(`${workers[i]}|${v.r.date}`)) g[k] = (g[k] || 0) + 1; });
      g.amount += v.amount;
      g.severe += v.severe;
      g.lost.amount += v.lost.amount;
      g.lost.severe += v.lost.severe;
      if (v.hours !== null) g.hours += v.hours;
      if (v.kind.over) g.over += 1;
    });
    // 방문마다의 날짜와 시각. 급여기록과 견줄 때 쓴다
    out.lines = visits.map((v) => ({ client: { name: v.r.client, tail: LTC.clientImport.tailOf(v.r.no), no: LTC.clientImport.noOf(v.r.no) }, worker: v.workers.filter(Boolean).sort()[0] || '', service: v.kind.service, code: v.kind.code, date: v.r.date, start: v.r.start, end: v.r.end, bad: v.rejected }));
    out.visits = Object.values(groups).sort((a, b) => a.client.name.localeCompare(b.client.name, 'ko') || a.worker.localeCompare(b.worker, 'ko') || a.service.localeCompare(b.service));
    return sumUp(out);
  }

  // 방문 줄에서 합계와 사람 목록을 낸다
  function sumUp(out) {
    const count = (test) => LTC.sum(out.visits.filter(test), (v) => v.count);
    out.count = count(() => true);
    out.rejected = count((v) => v.rejected);
    out.noWorker = count((v) => !v.worker);
    out.over = LTC.sum(out.visits, (v) => v.over);
    out.total = LTC.sum(out.visits, (v) => v.amount + v.severe);
    out.lost = LTC.sum(out.visits.filter((v) => v.rejected), (v) => v.lost.amount + v.lost.severe);
    const uniq = (list) => Array.from(new Set(list.filter(Boolean)));
    out.clients = uniq(out.visits.map((v) => v.client.name + '|' + v.client.tail + '|' + (v.client.no || ''))).map((k) => ({ name: k.split('|')[0], tail: k.split('|')[1], no: k.split('|')[2] }));
    out.workers = uniq(out.visits.flatMap((v) => [v.worker, v.worker2]));
    return out;
  }

  /* 심사불능으로 남은 방문을 어떻게 넣을지
     hours: 근무시간에만, skip: 모두 빼기, sales: 청구했던 금액을 매출에도 */
  const REJECTED_MODES = ['sales', 'hours', 'skip'];
  function choose(month, mode) {
    if (mode !== 'skip' && mode !== 'sales') return month;
    const visits = mode === 'skip' ? month.visits.filter((v) => !v.rejected)
      : month.visits.map((v) => (v.rejected ? Object.assign({}, v, v.lost) : v));
    return sumUp(Object.assign({}, month, { visits }));
  }

  const flat = (s) => String(s).replace(/\s/g, '');
  const findStaff = (staff, name) => staff.find((s) => flat(s.name) === flat(name) && !s.leave) || staff.find((s) => flat(s.name) === flat(name));
  const findClient = (clients, c) => LTC.clientImport.findClient(clients, c);

  // 이 달을 넣으면 새로 등록될 사람과 바뀔 줄
  function plan(data, month) {
    const visits = (data.months[month.ym] || { visits: [] }).visits;
    return {
      staff: month.workers.filter((n) => !findStaff(data.staff, n)),
      clients: month.clients.filter((c) => !findClient(data.clients, c)),
      manual: visits.filter((v) => v.src !== 'claim').length,
      before: LTC.sum(visits.filter((v) => v.src === 'claim'), (v) => v.count),
      closed: !!(data.months[month.ym] && data.months[month.ym].closed),
    };
  }

  /* 실적에 넣기. 전에 청구내역에서 가져온 줄은 새것으로 바꾸고, keepManual이면 직접 넣은 줄은 둔다 */
  function apply(data, month, { newId, keepManual }) {
    const added = plan(data, month);
    added.staff.forEach((name) => data.staff.push({
      id: newId(), name, job: 'caregiver', unit: 'care', join: '', leave: '', birth: '', family: 1, children: 0, taxPct: 100, npBase: 0, hiBase: 0,
      ins: { np: true, hi: true, ei: 'full', wc: true, set: true }, severance: true, longevity: 'auto', longevityFrom: '', contracts: [],
    }));
    added.clients.forEach((c) => data.clients.push({ id: newId(), name: c.name, grade: '', copay: '', tail: c.tail, no: c.no || '' }));
    // 월 60시간 미만이라 국민연금·건강보험을 떼지 않는 새 직원 수를 알린다
    const hours = {};
    month.visits.forEach((v) => {
      const c = LTC.SERVICES[v.service].codes.find((x) => x.id === v.code);
      [v.worker, v.worker2].forEach((w) => { hours[w] = (hours[w] || 0) + (v.hours === null ? c.hours * v.count : v.hours); });
    });
    added.short = added.staff.filter((name) => hours[name] < 60);
    const staffId = (name) => (name ? findStaff(data.staff, name).id : '');
    const target = data.months[month.ym] = Object.assign(LTC.emptyMonth(), data.months[month.ym]);
    const rows = month.visits.map((v) => {
      const client = findClient(data.clients, v.client);
      if (!client.tail) client.tail = v.client.tail;
      if (!client.no && v.client.no) client.no = v.client.no;
      const row = {
        id: newId(), src: 'claim', clientId: client.id, staffId: staffId(v.worker), service: v.service, code: v.code,
        count: v.count, sunday: v.sunday, holiday: v.holiday, night: v.night, amount: v.amount, severe: v.severe,
      };
      ['holFam', 'holFam2', 'sunFam', 'sunFam2'].forEach((k) => { if (v[k]) row[k] = v[k]; });
      if (v.service === 'bath') row.staffId2 = staffId(v.worker2);
      if (v.hours !== null) row.hours = v.hours;
      if (v.rejected) row.rejected = true;
      return row;
    });
    target.visits = target.visits.filter((v) => keepManual && v.src !== 'claim').concat(rows);
    times(data, month);
    return added;
  }
  /* 방문마다의 시작·끝 시각만 넣는다. 급여를 마감한 달은 실적을 두고 이것만 넣는다 → 넣은 방문 수 */
  function times(data, month) {
    const target = data.months[month.ym]; if (!target || !LTC.precheck || !month.lines) return 0;
    const l = month.lines.map((x) => ({ x, c: findClient(data.clients, x.client), s: x.worker ? findStaff(data.staff, x.worker) : null })).filter((o) => o.c); target.cv = LTC.precheck.pack(l.map(({ x, c, s }) => ({ clientId: c.id, staffId: s ? s.id : '', service: x.service, code: x.code, date: x.date, start: x.start, end: x.end, bad: x.bad }))); return l.length;
  }

  // 청구내역에서 온 줄을 손으로 고치면 공단 금액을 버리고 수가표로 다시 계산한다
  function release(v) {
    ['amount', 'severe', 'hours', 'src', 'rejected'].forEach((k) => { delete v[k]; });
    return v;
  }

  LTC.claims = { FIELDS, REQUIRED, detect, missing, REJECTED_MODES, kindOf, parse, choose, plan, apply, times, release };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
