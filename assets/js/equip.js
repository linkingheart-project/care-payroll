/* 복지용구: 품목별 급여방식·사용 가능 햇수·급여 한도(「복지용구 급여범위 및 급여기준 등에 관한 고시」 별표 2)와 연 한도액 계산.
   화면과 무관한 순수 함수만 둔다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  // [id, 품목명, 급여방식(buy 구입 · rent 대여 · both 구입 또는 대여), 사용 가능 햇수(0은 없음), 급여 한도(개), 같은 품목으로 보는 묶음]
  const ITEMS = [
    ['toilet', '이동변기', 'buy', 5, 1], ['diaper', '기저귀센서', 'buy', 3, 1], ['bathchair', '목욕의자', 'buy', 5, 1], ['oral', '구강세척기(마우스피스형)', 'buy', 5, 1],
    ['walker', '성인용보행기', 'buy', 5, 2], ['handle', '안전손잡이', 'buy', 0, 10], ['socks', '미끄럼방지양말', 'buy', 0, 6], ['mat', '미끄럼방지매트·미끄럼방지액', 'buy', 0, 5],
    ['urinal', '간이변기', 'buy', 0, 2], ['cane', '지팡이', 'buy', 2, 1], ['cushion', '욕창예방방석', 'buy', 3, 1], ['posture', '자세변환용구', 'buy', 0, 5],
    ['pants', '요실금팬티', 'buy', 0, 4], ['tag', '배회감지기(태그형)', 'buy', 2, 2], ['hip', '고관절보호대', 'buy', 2, 1], ['fall', '낙상알림시스템', 'buy', 5, 1],
    ['wheel', '수동휠체어', 'rent', 5, 1], ['ebed', '전동침대', 'rent', 10, 1, 'bed'], ['mbed', '수동침대', 'rent', 10, 1, 'bed'], ['tub', '이동욕조', 'rent', 5, 1],
    ['lift', '목욕리프트', 'rent', 3, 1], ['gps', '배회감지기', 'rent', 5, 1],
    ['mattress', '욕창예방매트리스', 'both', 3, 1], ['rampout', '경사로(실외용)', 'rent', 8, 1], ['rampin', '경사로(실내용)', 'buy', 2, 6], ['transfer', '이승보조기기', 'both', 5, 1], ['talk', '대화형 정서지원기기', 'both', 5, 1],
  ].map(([id, name, mode, years, max, group]) => ({ id, name, mode, years, max, group: group || id }));
  const itemOf = (id) => ITEMS.find((x) => x.id === id);
  const YEAR_LIMIT = 1600000; // 연 한도액. 설정에서 고칠 수 있게 기본값으로만 쓴다
  const MODE = { buy: '구입', rent: '대여', both: '구입 또는 대여' };

  const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');
  const p2 = (n) => String(n).padStart(2, '0');
  const dayNo = (s) => Math.round(Date.UTC(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10))) / 86400000);
  const addYears = (date, n) => { const y = Number(date.slice(0, 4)) + n, md = date.slice(4); return md === '-02-29' ? `${y}-02-28` : `${y}${md}`; };
  const dayBefore = (date) => { const d = new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)) - 1)); return `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}`; };

  /* 연 한도액 적용기간: 인정 유효기간 시작일부터 1년 단위. 시작일을 모르면 그해 1월 1일~12월 31일 */
  function windowOf(certFrom, today) {
    if (!isDate(certFrom) || certFrom > today) return { from: `${today.slice(0, 4)}-01-01`, to: `${today.slice(0, 4)}-12-31`, guess: true };
    let from = certFrom;
    while (addYears(from, 1) <= today) from = addYears(from, 1);
    return { from, to: dayBefore(addYears(from, 1)), guess: false };
  }

  // 대여는 걸친 달 수만큼 월 대여료를 센다(일할 계산은 하지 않는 어림값)
  const monthsIn = (from, to) => (from > to ? 0 : (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5, 7)) - Number(from.slice(5, 7)) + 1);
  function costIn(r, win) {
    const amount = Math.max(0, Number(r.amount) || 0);
    if (r.kind === 'rent') { const a = r.date > win.from ? r.date : win.from, b = isDate(r.to) && r.to < win.to ? r.to : win.to; return amount * monthsIn(a, b); }
    return r.date >= win.from && r.date <= win.to ? amount * Math.max(1, Number(r.qty) || 1) : 0;
  }
  const active = (r, today) => r.kind === 'rent' && r.date <= today && (!isDate(r.to) || r.to >= today);

  /* 수급자 한 명의 복지용구 현황과 확인할 일 */
  function summary(records, client, today, limit) {
    const win = windowOf(client.certFrom, today), list = records.filter((r) => r.clientId === client.id && isDate(r.date) && itemOf(r.itemId));
    const used = list.reduce((a, r) => a + costIn(r, win), 0), max = Number(limit) || YEAR_LIMIT, warns = [];
    if (used > max) warns.push({ level: 'err', text: `연 한도액을 ${(used - max).toLocaleString('ko-KR')}원 넘었습니다` });
    const groups = {};
    list.forEach((r) => { const it = itemOf(r.itemId); (groups[it.group] = groups[it.group] || []).push(r); });
    Object.values(groups).forEach((rs) => {
      const it = itemOf(rs[0].itemId), name = it.group === 'bed' ? '전동침대·수동침대' : it.name;
      const rents = rs.filter((r) => active(r, today)), buys = rs.filter((r) => r.kind === 'buy');
      const since = it.years ? addYears(today, -it.years) : win.from;
      const bought = buys.filter((r) => r.date > since && r.date <= (it.years ? today : win.to)).reduce((a, r) => a + Math.max(1, Number(r.qty) || 1), 0);
      if (bought > it.max) warns.push({ level: 'err', text: `${name}: ${it.years ? `사용 가능 햇수 ${it.years}년 안에` : '연 한도액 적용기간 안에'} ${bought}개를 구입했습니다 (한도 ${it.max}개)` });
      if (rents.length > it.max) warns.push({ level: 'err', text: `${name}: 같은 품목을 ${rents.length}개 대여 중입니다 (한도 ${it.max}개)` });
      if (rents.length && bought) warns.push({ level: 'err', text: `${name}: 구입과 대여를 함께 하고 있습니다` });
      rs.forEach((r) => { const m = itemOf(r.itemId).mode; if (m !== 'both' && m !== r.kind) warns.push({ level: 'err', text: `${itemOf(r.itemId).name}: ${MODE[m]}만 되는 품목인데 ${MODE[r.kind]}(으)로 적었습니다` }); });
    });
    list.filter((r) => active(r, today) && isDate(r.to) && dayNo(r.to) - dayNo(today) <= 31).forEach((r) => warns.push({ level: 'warn', text: `${itemOf(r.itemId).name}: 대여가 ${r.to}에 끝납니다` }));
    return { win, list, used, limit: max, left: Math.max(0, max - used), warns, renting: list.filter((r) => active(r, today)).length };
  }

  LTC.equip = { ITEMS, MODE, YEAR_LIMIT, itemOf, windowOf, costIn, active, summary };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
