/* 서류 대장: 수급자·직원마다 갖춰야 할 서류와 유효기간을 적어 둔다. 화면과 무관한 순수 함수만 둔다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  const KINDS = { client: [['in', '받은 문서'], ['deal', '계약'], ['plan', '평가'], ['log', '기록']], staff: [['hire', '채용'], ['deal', '계약'], ['care', '교육·검진'], ['etc', '기타']] };
  // 기본으로 챙기는 서류. 해당 없는 것은 사람마다 ‘해당 없음’으로 뺄 수 있다
  const BASE = {
    client: [['장기요양인정서', 'in'], ['개인별장기요양이용계획서', 'in'], ['장기요양급여 이용계약서', 'deal'], ['개인정보 수집·이용 동의서', 'deal'], ['욕구사정 평가서', 'plan'], ['급여제공계획서', 'plan']],
    staff: [['근로계약서', 'deal'], ['자격증 사본', 'hire'], ['범죄경력 조회 회신서', 'hire'], ['건강검진 결과서', 'care'], ['개인정보 수집·이용 동의서', 'deal']],
  };
  // 사람에 따라 챙기는 서류: link()가 돌려주는 목록의 need에 담는다
  const EQUIP = '복지용구 급여확인서';
  const SIGNS = [['', '해당 없음'], ['done', '서명 완료'], ['wait', '서명 대기']];
  const SOON = 30; // 유효기간이 이만큼 남으면 알린다
  const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
  const dayNo = (s) => { const [y, m, d] = s.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400000); };

  /* 서류 한 건의 상태: ok(갖춤) · soon(기한 임박) · over(기한 지남) · sign(서명 대기) */
  function statusOf(d, today) {
    if (isDate(d.until) && isDate(today)) { const left = dayNo(d.until) - dayNo(today); if (left < 0) return 'over'; if (left <= SOON) return 'soon'; }
    return d.sign === 'wait' ? 'sign' : 'ok';
  }
  /* 한 사람의 서류 줄: 적어 둔 서류 + 아직 없는 기본 서류(miss). 해당 없음으로 뺀 것은 skip에 */
  // 수급자 서류는 일하는 순서대로 놓는다: 인정서·이용계획서·복지용구 급여확인서(늘 이 차례) → 그 밖에 받은 문서 → 계약 → 평가 → 기록
  const place = (name, kind) => { const i = BASE.client.findIndex(([n]) => n === name), k = i >= 0 ? BASE.client[i][1] : name === EQUIP ? 'in' : kind, n = KINDS.client.findIndex(([x]) => x === k); return (n < 0 ? KINDS.client.length : n) * 100 + (name === EQUIP ? 2 : i > 1 ? i + 1 : i >= 0 ? i : 50); };
  function rows(person, type, today, auto) {
    const over = (auto || []).filter((a) => a.over).map((a) => a.name), docs = (Array.isArray(person.docs) ? person.docs : []).filter((d) => !over.includes(d.name)), skip = Array.isArray(person.docsSkip) ? person.docsSkip : [];
    // 대장에 적지 않았어도 프로그램의 다른 기록으로 확인되는 서류는 갖춘 것으로 본다(auto)
    const linked = (auto || []).filter((a) => !skip.includes(a.name) && !docs.some((d) => d.name === a.name && !(a.both && a.date > (d.date || ''))));
    const have = docs.concat(linked).map((d) => ({ doc: d, name: d.name, kind: d.kind, state: statusOf(d, today) }));
    const base = BASE[type].concat((auto || {}).need || []);
    const miss = base.filter(([name]) => !skip.includes(name) && !docs.some((d) => d.name === name) && !linked.some((d) => d.name === name)).map(([name, kind]) => ({ doc: null, name, kind, state: 'miss' }));
    const order = { miss: 0, over: 1, soon: 2, sign: 3, ok: 4 };
    return { list: miss.concat(have).sort(type === 'client' ? (a, b) => place(a.name, a.kind) - place(b.name, b.kind) || a.name.localeCompare(b.name, 'ko') || String((b.doc || {}).date || '').localeCompare((a.doc || {}).date || '') : (a, b) => order[a.state] - order[b.state] || a.name.localeCompare(b.name, 'ko')), skipped: base.filter(([name]) => skip.includes(name)).map(([name]) => name) };
  }
  /* 요약: 전체·빠짐·기한(임박+지남)·서명 대기 건수와 가장 급한 수준 */
  function summary(person, type, today, auto) {
    const list = rows(person, type, today, auto).list, n = (s) => list.filter((x) => x.state === s).length;
    const miss = n('miss'), over = n('over'), soon = n('soon'), sign = n('sign');
    return { total: list.length, miss, over, soon, sign, level: miss || over ? 'err' : soon || sign ? 'warn' : 'ok' };
  }
  /* 넣기·고치기. 같은 id면 바꾸고 없으면 더한다. 이름이 없으면 null */
  function put(person, doc, newId) {
    const name = String(doc.name || '').trim();
    if (!name) return null;
    const clean = { id: doc.id || newId(), name, kind: doc.kind || '', date: isDate(doc.date) ? doc.date : '', until: isDate(doc.until) ? doc.until : '', sign: doc.sign === 'done' || doc.sign === 'wait' ? doc.sign : '', where: String(doc.where || '').trim(), memo: String(doc.memo || '').trim() };
    const num = String(doc.num === undefined ? ((Array.isArray(person.docs) ? person.docs : []).find((d) => d.id === clean.id) || {}).num || '' : doc.num).trim().slice(0, 30); if (num) clean.num = num; // 서류에 적힌 발행번호와 시퀀스 번호
    const old = (Array.isArray(person.docs) ? person.docs : []).find((d) => d.id === clean.id) || {}, file = doc.file || old.file, more = doc.more || old.more; // 붙여 둔 파일은 고칠 때도 남긴다
    if (file && file.path) { clean.file = file; if (more && more.length) clean.more = more; }
    const docs = (Array.isArray(person.docs) ? person.docs : []).filter((d) => d.id !== clean.id);
    person.docs = docs.concat(clean);
    person.docsSkip = (person.docsSkip || []).filter((x) => x !== name);
    return clean;
  }
  const remove = (person, id) => { person.docs = (person.docs || []).filter((d) => d.id !== id); };
  const skip = (person, name, on) => { const s = (person.docsSkip || []).filter((x) => x !== name); person.docsSkip = on ? s.concat(name) : s; };

  /* 노인학대 관련 범죄경력은 채용하기 전에 확인한다(노인복지법 제39조의17). 회신 받은 날이 비었거나 입사일보다 늦으면 알린다 */
  const CRIME = '범죄경력 조회 회신서', lateOf = (person, d) => (!d || d.name !== CRIME || !isDate((person || {}).join) ? '' : !isDate(d.date) ? '회신 받은 날 없음' : d.date > person.join ? '입사일보다 늦음' : '');
  /* 다른 기록에서 찾은 서류: 인정서(인정 유효기간), 욕구사정 기록, 저장한 동의서 서식, 서명한 근로계약서, 자격증·건강검진 기록 */
  function link(person, type, data, today) {
    const out = [], kindOf = (name) => (BASE[type].find(([n]) => n === name) || ['', ''])[1], add = (name, date, where, more) => out.push(Object.assign({ auto: true, name, kind: kindOf(name), date: isDate(date) ? date : '', until: '', sign: '', where, memo: '' }, more));
    const last = (list) => list.map((r) => r.date).filter(isDate).sort().pop();
    const form = (...fids) => last(((data && data.formDocs) || []).filter((d) => fids.includes(d.fid) && d.pid === person.id).map((d) => ({ date: String(d.at).slice(0, 10) })));
    // 동의서: 서명까지 남긴 것이 먼저고, 없으면 서식 모음에 저장한 것
    const agree = (fid, was) => { const d = ((data && data.formDocs) || []).filter((x) => x.fid === fid && x.pid === person.id && x.ag).sort((a, b) => String(b.at).localeCompare(String(a.at)))[0]; if (d) { add('개인정보 수집·이용 동의서', d.ag.signed || String(d.at).slice(0, 10), '여기서 작성한 동의서', { sign: d.ag.signed ? 'done' : 'wait', over: true }); return; } const f = form(fid, was); if (f) add('개인정보 수집·이용 동의서', f, '서식 모음에 저장한 서식'); };
    if (type === 'client') {
      if (isDate(person.certTo)) add('장기요양인정서', person.certFrom, '수급자 정보의 인정 유효기간', { until: person.certTo });
      const need = last(((data && data.notes) || []).filter((r) => r.clientId === person.id && r.type === 'need')); if (need) add('욕구사정 평가서', need, '수급자 기록 (욕구사정)');
      if (((data && data.equip) || []).some((r) => r.clientId === person.id)) out.need = [[EQUIP, 'in']];   // 복지용구를 쓰는 분만 챙긴다
      agree('c-agree', 'c-privacy');
      { const d = LTC.pact && LTC.pact.now(data, person.id, today || new Date().toLocaleDateString('sv')); if (d) add('장기요양급여 이용계약서', d.pact.date, '이용계약서', { until: d.pact.to || '', sign: d.pact.signed ? 'done' : 'wait', over: true }); }   // 계약서를 썼으면 날짜만 적어 둔 줄 대신 계약서를 보인다
    } else {
      const signed = ((data && data.org && data.org.laborSigned) || {}), ys = Object.keys(signed).filter((y) => signed[y] && signed[y][person.id]).sort(), y = ys.pop();
      if (y) add('근로계약서', String(signed[y][person.id].at || '').slice(0, 10), `${y}년 근로계약서 (서명 완료)`, { sign: 'done', both: true });
      const mine = ((data && data.snotes) || []).filter((r) => r.clientId === person.id);
      const cert = mine.filter((r) => r.type === 'cert'); if (cert.length) add('자격증 사본', last(cert) || '', '직원 기록 (자격증)');
      const health = last(mine.filter((r) => r.type === 'health')); if (health) add('건강검진 결과서', health, '직원 기록 (건강검진)');
      agree('s-agree', 's-privacy');
    }
    return out;
  }
  LTC.docs = { lateOf, EQUIP, KINDS, BASE, SIGNS, SOON, statusOf, rows, summary, put, remove, skip, link };
  if (typeof module !== 'undefined' && module.exports) module.exports = LTC;
})(typeof window !== 'undefined' ? window : globalThis);
