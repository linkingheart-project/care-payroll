/* 알림톡으로 받는 서명 묶음: 서류를 모아 보낼 묶음을 만들고, 받은 서명을 원래 서류에 넣는다. 화면과 무관하고, 보내는 일은 하지 않는다.
   종이에는 서명과 서명한 날의 자리표(MARK, DAY)를 넣어 두고, 받는 분 화면(sign.js)이 진짜 서명으로 바꿔 보여 준다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {}, MARK = 'M9 9L9 9', DAY = '1900-01-01', t = (v) => String(v === undefined || v === null ? '' : v).trim(), dot = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(d || '') ? `${d.slice(0, 4)}.${Number(d.slice(5, 7))}.${Number(d.slice(8))}.` : '');
  const GUIDES = ['급여제공범위 안내', '수급자 안전관리 자료'];
  /* 동의 항목마다 무엇에 쓰는지. 동의서 종이의 글을 짧게 옮긴 것 */
  const SAY = ['이름, 연락처, 인정번호 등을 계약과 급여 기록, 비용 청구에 씁니다.', '질병과 투약, 신체·인지 상태를 급여제공계획과 안전관리에 씁니다.', '서비스 연계나 응급처치가 필요할 때 공단, 지방자치단체, 의료기관에 알립니다.', '얼굴과 활동 모습을 본인 확인과 활동 기록에 씁니다.', '센터 소식과 안내를 알림톡이나 문자로 보냅니다.'];
  /* 글이 바뀌었는지 가리는 짧은 표시 */
  function mark(x) { const s = JSON.stringify(x); let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i += 1) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); }
  const last = (l) => l.slice().sort((a, b) => b.date.localeCompare(a.date))[0] || null, notes = (data, c, type) => (data.notes || []).filter((r) => r.clientId === c.id && r.type === type);

  function deal(data, c, today) {
    const d = LTC.pact.now(data, c.id, today); if (!d) return { ref: '', lack: ['계약서 쓰기'], done: '' };
    const p = d.pact, lack = [['date', '계약일'], ['from', '계약 시작'], ['to', '계약 끝']].filter(([k]) => !p[k]).map((x) => x[1]).concat((p.svc || []).length ? [] : '급여 종류'), days = new Set((p.rt || []).flatMap((r) => r.days || [])).size, rate = (LTC.COPAY || {})[c.copay];
    return { ref: d.id, lack, done: p.signed || '', fp: mark([p.svc, p.date, p.from, p.to, p.calcDay, p.billDay, p.who, p.rt, p.memo]), lines: [['급여 종류', LTC.pact.svcText(p)], ['계약 기간', `${dot(p.from)} ~ ${dot(p.to)}`], ['이용 요일', days ? `주 ${days}일` : ''], ['본인부담', rate ? `이용 금액의 ${rate.home}%` : ''], ['이용료 내는 날', p.billDay ? `매월 ${p.billDay}일까지` : '']].filter((x) => x[1]),
      html: (s) => LTC.formPapers.saved(Object.assign({}, d, { pact: put({ deal: Object.assign({}, p) }, s, DAY, MARK).deal }), data) };
  }
  function privacy(data, c) {
    const C = LTC.consent, d = C.list(data, 'client', c.id)[0] || null, a = (d && d.ag) || {};
    return { ref: d ? d.id : '', lack: [], done: a.signed || '', fp: mark([C.ASK.client, c.name]), ask: C.ASK.client.map((x) => x.slice()), say: SAY, lines: [], html: (s) => LTC.formPapers.saved({ fid: C.FID.client, pid: c.id, on: [], ag: agOf(data, s, DAY, MARK, a, c) }, data) };
  }
  const planRows = (r) => { const K = LTC.formKit, k = K.keyOf(K.SPECS.plan, /^급여제공계획 내용$/), l = (r.form || {})[k]; return Array.isArray(l) ? l : []; };
  function plan(data, c) {
    const r = last(notes(data, c, 'plan')), K = LTC.formKit; if (!r) return { ref: '', lack: ['급여제공계획 쓰기'], done: '' };
    const lack = K.missing(K.SPECS.plan, r.form).filter((x) => !/동의|성명|관계|전화번호/.test(x)).map((x) => x.replace(/^[①-⑩]\s*/, '').replace(/^(.+) \1$/, '$1')).concat(t(r.action) ? [] : '종합의견'), a = r.ag || {};
    return { ref: r.id, lack, done: LTC.agree.doneOn(LTC.agree.get(r)) || '', fp: mark([r.kind, r.date, r.to, r.text, r.action, r.form]), lines: [['급여 종류', r.kind || '방문요양'], ['해 드리는 일', planRows(r).filter((x) => x[3]).map((x) => [x[3], x[5]].filter(Boolean).join(' ')).join(', ')], ['종합의견', t(r.action)]].filter((x) => x[1]),
      html: (s) => LTC.papers.planSheet(Object.assign({}, r, { told: DAY, ag: noteAg(r, s, DAY, MARK, a) }), data) };
  }
  function guide(data, c) {
    const l = GUIDES.map((k) => last(notes(data, c, 'guide').filter((r) => r.kind === k))), lack = GUIDES.filter((_, i) => !l[i]).map((k) => `${k} 쓰기`), on = l.filter(Boolean);
    return { ref: on.map((r) => r.id).join(','), lack, done: on.length === 2 && on.every((r) => (r.ag || {}).signed) ? on[0].ag.signed : '', fp: mark(on.map((r) => [r.kind, r.date, r.text])), lines: [['해 드릴 수 없는 일', LTC.agree.ITEMS[GUIDES[0]].join('\n')], ['안전관리 자료', LTC.agree.ITEMS[GUIDES[1]].join(', ')]],
      html: (s) => on.map((r) => LTC.papers.note(Object.assign({}, r, { ag: noteAg(r, s, DAY, MARK, r.ag) }), data, { sign: true })).join('') };
  }
  const START = [['pact', '이용계약서', deal], ['privacy', '개인정보 동의서', privacy], ['plan', '급여제공계획서', plan], ['guide', '급여범위·안전관리 안내', guide]];
  /* s: { told, by(직원 id), how(대면·전화), to: { by: keeper·client, name, rel } } */
  function put(x, s, day, sg) { const p = x.deal; Object.assign(p, { told: s.told, toldBy: s.by, how: s.how, heardBy: s.to.name, heard: true, signed: day }); delete p.sgC; delete p.sgG; delete p.paper; p[s.to.by === 'client' ? 'sgC' : 'sgG'] = sg; return x; }
  function agOf(data, s, day, sg, was, c) { const a = LTC.consent.clean(Object.assign({}, was, { name: c.name, guardian: s.to.by === 'keeper' ? s.to.name : was.guardian || c.guardian, rel: s.to.by === 'keeper' ? s.to.rel : was.rel || c.guardianRel, officer: was.officer || (data.org || {}).owner, told: s.told, toldBy: s.by, how: s.how, heardBy: s.to.name, heard: true, signed: day, sgC: '', sgG: '', paper: false })); a[s.to.by === 'client' ? 'sgC' : 'sgG'] = sg; return a; }
  function noteAg(r, s, day, sg, was) {
    const far = r.type === 'plan' && s.how === '전화', x = Object.assign({}, was, { told: s.told, by: s.by, to: s.to.name, rel: s.to.rel, heard: true, signed: day, sg, paper: false, items: LTC.agree.itemsOf(r) });
    if (far) Object.assign(x, { how: '비대면', mail: s.sent, mailHow: '문자·카카오톡', call: s.told >= s.sent ? s.told : '', callBy: s.by }); else x.how = '대면'; return LTC.agree.clean(x, r);
  }

  /* 묶음에 넣을 서류마다 {key, title, lack: 아직 안 쓴 것, done: 서명 받은 날, …} */
  const docs = (data, c, today) => START.map(([key, title, f]) => Object.assign({ key, title }, f(data, c, today)));
  /* 보낼 묶음. pick: 넣을 서류 key */
  function build(data, c, s, pick, today) {
    const l = docs(data, c, today).filter((d) => pick.includes(d.key) && !d.lack.length), o = data.org || {};
    return { pack: { v: 1, org: { name: o.name || '', tel: o.tel || '' }, name: c.name || '', to: s.to, docs: l.map((d) => Object.assign({ key: d.key, title: d.title, lines: d.lines, html: d.html(s) }, d.ask ? { ask: d.ask, say: d.say } : {})) }, keep: { cid: c.id, s, docs: l.map((d) => ({ key: d.key, title: d.title, ref: d.ref, fp: d.fp })) } };
  }
  /* 받은 서명을 원래 서류에 넣는다. 보낸 뒤에 내용이 바뀐 서류는 건드리지 않는다 → {done: [이름], changed: [이름]} */
  function apply(data, keep, got, today) {
    const c = (data.clients || []).find((x) => x.id === keep.cid), out = { done: [], changed: [] }; if (!c || !got || !got.docs) return out;
    const day = new Date(got.at + 9 * 3600000).toISOString().slice(0, 10), s = Object.assign({}, keep.s, { to: { by: got.by, name: got.name, rel: got.rel } }), now = docs(data, c, today || day), stamp = `${day} ${new Date(got.at + 9 * 3600000).toISOString().slice(11, 16)}`;
    keep.docs.forEach((k) => {
      const d = now.find((x) => x.key === k.key), x = got.docs[k.key]; if (!x) return; if (!d || d.ref !== k.ref || d.fp !== k.fp) { out.changed.push(k.title); return; }
      if (k.key === 'pact') { const f = data.formDocs.find((y) => y.id === k.ref); f.pact = LTC.pact.clean(put({ deal: f.pact }, s, day, x.sg).deal); }
      else if (k.key === 'privacy') { const l = data.formDocs = data.formDocs || [], f = l.find((y) => y.id === k.ref), n = { at: stamp, on: LTC.consent.toOn('client', x.pick || []), ag: agOf(data, s, day, x.sg, (f && f.ag) || {}, c) }; if (f) { delete f.text; Object.assign(f, n); } else l.push(Object.assign({ id: LTC.store.id(), fid: LTC.consent.FID.client, pid: c.id }, n)); }
      else k.ref.split(',').forEach((id) => { const r = data.notes.find((y) => y.id === id); r.ag = noteAg(r, s, day, x.sg, r.ag); if (r.type === 'plan') r.told = LTC.agree.doneOn(r.ag); });
      out.done.push(k.title);
    });
    return out;
  }
  LTC.signPack = { MARK, DAY, docs, build, apply };
  if (typeof module !== 'undefined' && module.exports) module.exports = LTC;
})(typeof window !== 'undefined' ? window : globalThis);
