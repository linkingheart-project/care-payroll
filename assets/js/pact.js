/* 이용계약서(표준약관): 계약 한 건을 그때의 이용자·대리인·제공자 정보까지 통째로 남긴다. formDocs에 { fid: 'c-standard', pact: {…} }로 저장한다. 화면과 무관한 순수 함수만 둔다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {}, isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || ''), t = (v, n) => String(v === undefined || v === null ? '' : v).trim().slice(0, n || 120);
  const FID = 'c-standard', NAME = '장기요양급여 이용계약서', SVC = [['care', '방문요양'], ['bath', '방문목욕'], ['nurse', '방문간호']];
  /* 표준약관 마지막 쪽 '확인 및 동의'의 여덟 줄 */
  const SAID = ['계약의 중요한 사항(내용, 기간, 비용, 손해배상책임, 개인정보보호, 이용방법)', '알기 쉬운 설명', '계약서 부본을 드림', '급여제공범위와 급여 외 행위', '직원의 인권보호', '수급자 안전관리 교육과 자료(욕창·낙상·탈수 예방 등)', '노인인권보호지침 설명', '노인인권보호지침 자료를 드림'];
  const WHO = ['name', 'birth', 'no', 'grade', 'copay', 'tel', 'addr', 'guardian', 'guardianRel', 'guardianTel', 'guardianBirth', 'guardianAddr'], ORG = ['name', 'owner', 'tel', 'zip', 'address'], HOW = ['대면', '전화', '우편', '문자·이메일'];
  const signOf = (d) => (/^[ML\d ]{4,9000}$/.test(d || '') ? d : ''), pick = (o, l) => l.reduce((a, k) => { const v = t((o || {})[k], k === 'addr' || k === 'address' || k === 'guardianAddr' ? 200 : 80); if (v) a[k] = v; return a; }, {});
  const list = (data, cid) => ((data || {}).formDocs || []).filter((d) => d.fid === FID && d.pact && (cid === undefined || d.pid === cid)).sort((a, b) => (b.pact.date || '').localeCompare(a.pact.date || '') || String(b.at).localeCompare(String(a.at)));
  /* 지금 이용하는 계약. 여러 건이면 오늘이 든 것, 없으면 가장 나중 것 */
  const now = (data, cid, today) => { const l = list(data, cid); return l.find((d) => (d.pact.from || '') <= today && (!d.pact.to || d.pact.to >= today)) || l[0] || null; };

  function clean(x) {
    const p = x || {}, out = { svc: SVC.map(([k]) => k).filter((k) => (p.svc || []).includes(k)), who: pick(p.who, WHO), org: pick(p.org, ORG), said: SAID.map((_, i) => ((p.said || [])[i] ? 1 : 0)) };
    ['date', 'from', 'to', 'told', 'signed', 'copy', 'sent'].forEach((k) => { if (isDate(p[k])) out[k] = p[k]; });
    ['calcDay', 'billDay'].forEach((k) => { const n = Number(p[k]); if (n >= 1 && n <= 31) out[k] = n; });
    if (p.toldBy) out.toldBy = t(p.toldBy, 60); if (HOW.includes(p.how)) out.how = p.how; if (t(p.heardBy)) out.heardBy = t(p.heardBy, 40); if (t(p.memo)) out.memo = t(p.memo, 500); out.heard = !!(out.told && p.heard !== false);
    const c = signOf(p.sgC), g = signOf(p.sgG); if (c) out.sgC = c; if (g) out.sgG = g; if (p.paper && out.signed) out.paper = true; else if (p.app && out.signed && !out.sgC && !out.sgG) out.app = true;
    out.rt = (p.rt || []).slice(0, 6).map((r) => ({ service: t(r.service, 12), days: (r.days || []).map(Number).filter((d) => d >= 0 && d <= 6), time: t(r.time, 5), code: t(r.code, 6) }));
    return out;
  }
  /* 새 계약의 처음 값: 지금 수급자 정보, 인정 유효기간, 공단 자료의 계약, 지난 계약서에서 가져온다 */
  function draft(c, data, today) {
    const last = list(data, c.id)[0], prev = last ? last.pact : {}, flow = c.flow || {}, deals = (c.deals || []).filter((d) => isDate(d.from)).sort((a, b) => b.from.localeCompare(a.from)), d0 = last ? null : deals[0] || null, back = !last && !d0 ? (flow.contract || {}).date || '' : '';
    const kinds = new Set((c.routine || []).map((r) => (r.service === 'family' || r.service === 'cognitive' ? 'care' : r.service))); if (d0) deals.filter((d) => d.from === d0.from).forEach((d) => kinds.add(d.svc === 'family' ? 'care' : d.svc)); (prev.svc || []).forEach((k) => kinds.add(k)); if (!SVC.some(([k]) => kinds.has(k))) kinds.add('care');
    const date = d0 ? d0.sign || d0.from : back || today, from = d0 ? d0.from : last && prev.to && prev.to >= today ? LTC.dayAfter(prev.to) : isDate((flow.service || {}).date) && !last ? flow.service.date : today, to = d0 && isDate(d0.to) ? d0.to : isDate(c.certTo) && c.certTo >= from ? c.certTo : '';
    return clean({ svc: Array.from(kinds), date, from, to, calcDay: prev.calcDay, billDay: prev.billDay, who: Object.assign({}, pick(c, WHO), { guardianBirth: (prev.who || {}).guardianBirth, guardianAddr: (prev.who || {}).guardianAddr }), org: (data || {}).org, rt: c.routine, said: SAID.map(() => 1), how: '대면', heardBy: c.guardian || c.name });
  }
  const LACK = [['date', '계약일'], ['from', '계약 시작'], ['to', '계약 끝'], ['told', '설명한 날'], ['signed', '서명한 날'], ['copy', '부본 드린 날'], ['sent', '계약통보서 보낸 날']];
  const lack = (p) => LACK.filter(([k]) => !p[k]).map(([, l]) => l);
  /* 상태: 서명까지 받았으면 done, 아니면 wait */
  const signed = (p) => !!(p && p.signed);
  const fresh = (p, c) => (signed(p) ? p : Object.assign({}, p, { who: Object.assign({}, p.who, pick(c, WHO)) }));
  LTC.dayAfter = LTC.dayAfter || ((d) => { const x = new Date(`${d}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); });
  LTC.pact = { fresh, FID, NAME, SVC, SAID, HOW, list, now, clean, draft, lack, signed, signOf, svcText: (p) => SVC.filter(([k]) => (p.svc || []).includes(k)).map(([, l]) => l).join(', ') };
  if (typeof module !== 'undefined' && module.exports) module.exports = LTC;
})(typeof window !== 'undefined' ? window : globalThis);
