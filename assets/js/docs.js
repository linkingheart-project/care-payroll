/* 서류 대장: 수급자·직원마다 갖춰야 할 서류와 유효기간을 적어 둔다. 화면과 무관한 순수 함수만 둔다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  const KINDS = { client: [['in', '받은 문서'], ['deal', '계약'], ['plan', '평가'], ['log', '기록']], staff: [['hire', '채용'], ['deal', '계약'], ['care', '교육·검진'], ['etc', '기타']] };
  // 기본으로 챙기는 서류. 해당 없는 것은 사람마다 ‘해당 없음’으로 뺄 수 있다
  const BASE = {
    client: [['장기요양인정서', 'in'], ['표준장기요양이용계획서', 'in'], ['장기요양급여 이용계약서', 'deal'], ['개인정보 수집·이용 동의서', 'deal'], ['욕구사정 평가서', 'plan'], ['급여제공계획서', 'plan']],
    staff: [['근로계약서', 'deal'], ['자격증 사본', 'hire'], ['범죄경력 조회 회신서', 'hire'], ['건강검진 결과서', 'care'], ['개인정보 수집·이용 동의서', 'deal']],
  };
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
  function rows(person, type, today) {
    const docs = Array.isArray(person.docs) ? person.docs : [], skip = Array.isArray(person.docsSkip) ? person.docsSkip : [];
    const have = docs.map((d) => ({ doc: d, name: d.name, kind: d.kind, state: statusOf(d, today) }));
    const miss = BASE[type].filter(([name]) => !skip.includes(name) && !docs.some((d) => d.name === name)).map(([name, kind]) => ({ doc: null, name, kind, state: 'miss' }));
    const order = { miss: 0, over: 1, soon: 2, sign: 3, ok: 4 };
    return { list: miss.concat(have).sort((a, b) => order[a.state] - order[b.state] || a.name.localeCompare(b.name, 'ko')), skipped: BASE[type].filter(([name]) => skip.includes(name)).map(([name]) => name) };
  }
  /* 요약: 전체·빠짐·기한(임박+지남)·서명 대기 건수와 가장 급한 수준 */
  function summary(person, type, today) {
    const list = rows(person, type, today).list, n = (s) => list.filter((x) => x.state === s).length;
    const miss = n('miss'), over = n('over'), soon = n('soon'), sign = n('sign');
    return { total: list.length, miss, over, soon, sign, level: miss || over ? 'err' : soon || sign ? 'warn' : 'ok' };
  }
  /* 넣기·고치기. 같은 id면 바꾸고 없으면 더한다. 이름이 없으면 null */
  function put(person, doc, newId) {
    const name = String(doc.name || '').trim();
    if (!name) return null;
    const clean = { id: doc.id || newId(), name, kind: doc.kind || '', date: isDate(doc.date) ? doc.date : '', until: isDate(doc.until) ? doc.until : '', sign: doc.sign === 'done' || doc.sign === 'wait' ? doc.sign : '', where: String(doc.where || '').trim(), memo: String(doc.memo || '').trim() };
    const docs = (Array.isArray(person.docs) ? person.docs : []).filter((d) => d.id !== clean.id);
    person.docs = docs.concat(clean);
    person.docsSkip = (person.docsSkip || []).filter((x) => x !== name);
    return clean;
  }
  const remove = (person, id) => { person.docs = (person.docs || []).filter((d) => d.id !== id); };
  const skip = (person, name, on) => { const s = (person.docsSkip || []).filter((x) => x !== name); person.docsSkip = on ? s.concat(name) : s; };

  LTC.docs = { KINDS, BASE, SIGNS, SOON, statusOf, rows, summary, put, remove, skip };
  if (typeof module !== 'undefined' && module.exports) module.exports = LTC;
})(typeof window !== 'undefined' ? window : globalThis);
