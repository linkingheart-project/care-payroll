/* 수급자 일괄 추가: 한 줄을 수급자 한 명으로 바꾼다.
   장기요양인정번호는 전체(L + 숫자 10자리)를 저장하고, 끝 네 자리(tail)는 예전 자료와 맞출 때 쓴다. */
(function (root) {
  const LTC = root.LTC = root.LTC || {};

  const FIELDS = LTC.sheet.toFields([
    ['name', '이름', ['이름', '성명', '수급자', '어르신', '관리번호', '별칭'], ['수급자명', '수급자성명', '수급자이름', '어르신성명']],
    ['tail', '장기요양인정번호', ['인정번호', '장기요양번호'], ['인정관리번호', '장기요양인정번호']],
    ['grade', '등급', ['인정등급', '장기요양등급', '요양등급'], ['등급']],
    ['copay', '본인부담 구분', ['자격', '자격구분', '수급자구분', '구분', '감경', '감경구분'], ['본인부담', '부담률', '부담율']],
    ['status', '이용 상태', ['상태', '현황', '이용여부'], ['이용상태', '수급상태']],
  ]);
  const TEMPLATE = FIELDS.filter((f) => f.id !== 'status').map((f) => f.label);

  // L0012345678-101 처럼 뒤에 붙는 번호는 떼고 본번호의 끝 네 자리만 쓴다
  // 전체 번호: L0012345678 (뒤에 붙는 -101 같은 번호는 뗀다). 모양이 맞지 않으면 빈 값
  const noOf = (no) => { const m = /L\d{10}/i.exec(String(no).replace(/[\s-]/g, '').replace(/^(\d{10})$/, 'L$1')); return m ? m[0].toUpperCase() : ''; };
  /* 서류에 적힌 번호 'L0012345678-102 (002)'를 셋으로 나눈다: 인정번호, 발행번호 102, 시퀀스 번호 002.
     글자 읽기에서 L을 빠뜨리거나 1, I로 잘못 읽은 것은 뒤에 발행번호가 붙어 있을 때만 인정번호로 본다 */
  const three = (v) => { const d = String(v == null ? '' : v).replace(/\D/g, ''); return d && d.length <= 3 ? d.padStart(3, '0') : ''; };
  function partsOf(text) {
    const s = String(text == null ? '' : text).normalize('NFKC').replace(/[ \t\u00a0]+/g, '').replace(/[\u2010-\u2015\u2212~]/g, '-'), D = '[0-9Oo]', fix = (x) => String(x || '').replace(/o/gi, '0');
    const seq = `(?:[(\\[{](${D}{3})[)\\]}])?`, m = new RegExp(`(?<![0-9A-Za-z])L(${D}{10})(?:-?(${D}{3}))?(?!${D})${seq}`, 'i').exec(s) || new RegExp(`(?<![0-9A-Za-z])[1I|!ㄴ]?(${D}{10})-(${D}{3})(?!${D})${seq}`).exec(s);
    if (m) return { no: `L${fix(m[1])}`, issueNo: fix(m[2]), seqNo: fix(m[3]) };
    /* 숫자가 하나 빠지거나 더 붙어 읽힌 인정번호는 넣지 않고(사람이 확인한다) 뒤의 두 번호만 읽는다 */
    const h = new RegExp(`(?<!${D})(?:${D}{9}|${D}{11})-(${D}{3})(?!${D})${seq}`).exec(s);
    return { no: '', issueNo: h ? fix(h[1]) : '', seqNo: h ? fix(h[2]) : '' };
  }
  const tailOf = (no) => (/(\d{4})(?:-\d{1,3})?$/.exec(String(no).replace(/\s/g, '')) || ['', ''])[1];

  function parseGrade(text) {
    const s = String(text).replace(/[\s()]/g, '');
    if (/인지/.test(s) || s === '6' || s === '6등급') return '6';
    const m = /^(?:장기요양|요양)?([1-5])(?:등급|급)?$/.exec(s);
    return m ? m[1] : null;
  }

  // 부담률(재가 15·9·6·0%, 시설 20·12·8%)이나 자격 이름으로 찾는다. '감경'만 적혀 있으면 40%인지 60%인지 알 수 없다
  const RATES = { 15: 'general', 20: 'general', 9: 'cut40', 12: 'cut40', 40: 'cut40', 6: 'cut60', 8: 'cut60', 60: 'cut60', 0: 'none' };
  function parseCopay(text) {
    const s = String(text).replace(/\s/g, '');
    const rate = /^(\d+(?:\.\d+)?)(%?)$/.exec(s);
    if (rate) {
      // 엑셀에서 15%는 0.15로 읽힌다
      const n = !rate[2] && Number(rate[1]) < 1 ? Number(rate[1]) * 100 : Number(rate[1]);
      return RATES[Math.round(n)] || null;
    }
    if (/기초|면제|생계/.test(s)) return 'none';
    if (/의료급여|의료|60%?/.test(s)) return 'cut60';
    if (/40/.test(s)) return 'cut40';
    const inside = /(\d+)%/.exec(s);
    if (inside) return RATES[inside[1]] || null;
    return /일반|건강보험/.test(s) ? 'general' : null;
  }

  /* 이름 뒤에 붙은 등급을 뗀다: 홍길동 (5등급) → 홍길동 */
  const bare = (n) => String(n || '').replace(/\s*[(（]\s*(?:[1-5]\s*등급|인지[^)）]*|등급\s*외[^)）]*)\s*[)）]\s*$/, '').trim();
  const sameName = (a, b) => a.replace(/\s/g, '') === b.replace(/\s/g, '');
  // 인정번호가 같으면 이름이 조금 달라도 같은 분이다
  const sameClient = (a, b) => (!!a.no && a.no === b.no) || sameName(bare(a.name), bare(b.name)) && !(a.no && b.no && a.no !== b.no) && !(a.tail && b.tail && a.tail !== b.tail);

  /* 이미 등록된 분 찾기: 인정번호가 같은 분이 먼저, 없으면 이름으로 */
  const findClient = (clients, c) => (c.no && clients.find((x) => x.no === c.no)) || clients.find((x) => sameClient(x, c));

  // 제목 줄이 없으면 값의 생김새로 맞춘다
  function mapByValue(rows) {
    const sample = rows.slice(0, 30);
    const mapping = (rows[0] || []).map(() => '');
    const set = (id, test) => {
      if (mapping.includes(id)) return;
      const i = mapping.findIndex((m, at) => {
        const filled = sample.map((r) => r[at]).filter((c) => c !== '');
        return !m && filled.length > 0 && filled.filter(test).length / filled.length >= 0.7;
      });
      if (i >= 0) mapping[i] = id;
    };
    set('tail', (c) => /^L\d{10}/.test(c));
    set('grade', (c) => /등급|인지/.test(c) && !!parseGrade(c));
    set('copay', (c) => /[%가-힣]/.test(c) && !!parseCopay(c));
    set('name', (c) => /^[가-힣]{2,5}$/.test(c));
    set('grade', (c) => !!parseGrade(c));
    return mapping;
  }
  const detect = (rows) => LTC.sheet.detect(rows, FIELDS, 'name', mapByValue);

  const TOTAL = /^(합계|소계|총계|총합계|계|평균|총인원|인원)$/;

  function build({ rows, header, mapping, defaults, existing }) {
    const at = {};
    mapping.forEach((id, i) => { if (id) at[id] = i; });
    const out = [];
    rows.forEach((r, i) => {
      if (i <= header) return;
      const get = (id) => (at[id] === undefined ? '' : String(r[at[id]] || '').trim());
      const name = bare(get('name').replace(/\s+/g, ' '));
      if (!name || TOTAL.test(name.replace(/\s/g, ''))) return;
      const problems = [], notes = [], given = new Set();
      const read = (id, label, parse) => {
        const text = get(id);
        if (!text) return '';
        const value = parse(text);
        if (!value) { problems.push(`${label} ‘${text.slice(0, 20)}’ 값을 읽지 못해 비웠습니다.`); return ''; }
        given.add(id);
        return value;
      };
      const client = {
        name,
        grade: read('grade', '등급', parseGrade),
        copay: read('copay', '본인부담 구분', parseCopay) || (defaults && defaults.copay) || '',
        tail: tailOf(get('tail')),
        no: noOf(get('tail')),
        issueNo: partsOf(get('tail')).issueNo,
      };
      if (client.tail) given.add('tail');
      if (client.no) given.add('no');
      if (client.issueNo) given.add('issueNo'); else delete client.issueNo;
      if (!client.grade && !get('grade')) notes.push('등급이 비어 있습니다.');
      if (!client.copay && !get('copay')) notes.push('본인부담 구분이 비어 있습니다.');
      if (/종료|해지|퇴소|사망|중단|상실/.test(get('status'))) problems.push(`이용 상태가 ‘${get('status').slice(0, 10)}’입니다.`);
      const item = { line: i + 1, client, given, problems, notes, same: '' };
      const old = findClient(existing, client);
      const twin = out.find((x) => sameClient(x.client, client));
      if (old) { item.old = old.id; item.same = '이미 등록된 수급자입니다.'; } else if (twin) item.same = `이 표의 ${twin.line}번째 줄과 같은 사람으로 보입니다.`;
      item.ok = !item.same && !problems.length;
      out.push(item);
    });
    return out;
  }

  const create = (item, newId) => Object.assign({ id: newId() }, item.client);

  // 이미 있는 수급자: 표에 적힌 항목만 바꾼다
  function merge(old, item) {
    const next = Object.assign({}, old);
    ['grade', 'copay', 'tail', 'no', 'issueNo'].forEach((k) => { if (item.given.has(k)) next[k] = item.client[k]; });
    if (!next.copay) next.copay = item.client.copay;
    return next;
  }

  /* 지금 등록된 수급자로 채운 양식 */
  const COPAY_TEXT = { general: '일반', cut40: '40% 감경', cut60: '60% 감경', none: '기초수급(면제)' };
  const filled = (clients) => [TEMPLATE].concat(clients.slice().sort((a, b) => a.name.localeCompare(b.name, 'ko'))
    .map((c) => [c.name, c.no || '', c.grade === '6' ? '인지지원등급' : c.grade ? c.grade + '등급' : '', COPAY_TEXT[c.copay] || '']));

  LTC.clientImport = { filled, FIELDS, TEMPLATE, detect, build, create, merge, parseGrade, parseCopay, tailOf, noOf, partsOf, three, sameClient, findClient, bare };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
