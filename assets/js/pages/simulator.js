/* 시급 시뮬레이션: 등록된 자료와 상관없이 방문 1회의 손익을 본다 */
(() => {
  const LTC = window.LTC, { num, CARE_CODES } = LTC;
  const { app, bar, won, pct, start, render, select, number, band, legend } = LTC.ui;
  const o = { year: '', hourly: 13000, juhyu: 'included', dayType: 'normal', heavy: false, np: true, hi: true, ei: 'full', severance: true, overhead: 8, target: 5 };

  const pick = (f, label, list, value) => `<label class="f">${label}${select(list, value, { 'data-f': f, 'data-key': f })}</label>`;
  const check = (f, label) => `<label class="k"><input type="checkbox" data-f="${f}" data-key="${f}"${o[f] ? ' checked' : ''}><span>${label}</span></label>`;

  function row(x) {
    const cls = x.profit < 0 ? 'neg' : '';
    return `<tr${x.code === '180' ? ' class="pick"' : ''}><th scope="row" class="nw">${x.label.replace(' 이상', '')}</th><td class="r">${won(x.price)}</td><td class="r">${won(x.wage)}</td><td class="r">${won(x.insurance + x.severance)}</td><td class="r">${won(x.expenses)}</td><td class="r ${cls}">${won(x.profit)}</td><td class="r strong ${cls}">${pct(x.margin)}</td><td>${band(x)}</td><td class="r strong">${x.maxHourly ? won(x.maxHourly) : '–'}</td></tr>`;
  }

  // 고른 날에 임금이 얼마나 붙는지
  function premium(five) {
    if (o.dayType === 'normal') return '';
    if (!five) return '5인 미만 사업장으로 보아 휴일·야간 임금 가산을 하지 않았습니다.';
    if (o.dayType === 'night') return '야간이라 임금에 50%를 더했습니다.';
    if (o.juhyu === 'none') return '주 15시간 미만이면 휴일 규정이 적용되지 않아 임금 가산을 하지 않았습니다.';
    return o.dayType === 'holiday' && LTC.store.data.org.holidayPay !== false ? '휴일 가산 50%와 유급휴일수당 100%를 임금에 더했습니다.' : '휴일이라 임금에 50%를 더했습니다.';
  }

  start(() => {
    const overrides = LTC.store.data.rateOverrides;
    const r = LTC.ratesFor(o.year ? o.year + '-12' : LTC.ui.ym, overrides);
    const five = LTC.store.data.org.five !== false;
    const rows = CARE_CODES.map((c) => LTC.simulateVisit({
      rates: r, service: 'care', code: String(c), hourly: o.hourly, juhyu: o.juhyu, dayType: o.dayType, heavy: o.heavy,
      ins: { np: o.np, hi: o.hi, ei: o.ei }, severance: o.severance, overhead: o.overhead, target: o.target, five, holidayPay: LTC.store.data.org.holidayPay,
    }));
    const main = rows.find((x) => x.code === '180');
    app.innerHTML = `
      ${bar('시급 시뮬레이션')}
      <p class="lead">시급을 바꾸면 방문요양 1회에 얼마가 남는지 바로 보입니다. 등록한 직원이나 실적에는 영향을 주지 않습니다.</p>
      <div class="grid" style="margin-bottom:8px">
        <label class="f">시급(원)${number(o.hourly, { 'data-f': 'hourly', 'data-key': 'hourly' })}<span class="hint${main.belowMin ? ' neg' : ''}">${main.belowMin ? `주휴를 뺀 시급 ${won(Math.floor(main.ordinary))}으로 최저임금 ${won(r.minWage)}보다 낮음` : `${r.year}년 최저임금 ${won(r.minWage)}`}</span></label>
        ${pick('juhyu', '주휴수당', [['included', '시급에 포함'], ['extra', '시급과 별도 지급'], ['none', '주 15시간 미만 (없음)']], o.juhyu)}
        ${pick('dayType', '방문하는 날', [['normal', '평일·토요일'], ['sunday', `일요일 (수가 ${r.add.sunday}% 가산)`], ['holiday', `유급휴일 (수가 ${r.add.holiday}% 가산)`], ['night', `22~06시 (수가 ${r.add.night}% 가산)`]], o.dayType)}
        ${pick('year', '수가 연도', Object.keys(LTC.YEARS).map((y) => [y, y + '년']), r.year)}
        <label class="f">운영비(매출의 %)${number(o.overhead, { 'data-f': 'overhead', 'data-key': 'overhead', zero: true })}<span class="hint">임차료, 관리 인건비 등</span></label>
        <label class="f">목표 수익률(%)${number(o.target, { 'data-f': 'target', 'data-key': 'target', zero: true })}</label>
        ${pick('ei', '고용보험', [['full', '가입'], ['stab', '만 65세 이후 입사'], ['none', '가입 안 함']], o.ei)}
        <div>${check('np', '국민연금 가입')}${check('hi', '건강보험 가입')}</div>
        <div>${check('severance', '퇴직금 적립')}${check('heavy', '1·2등급 수급자')}</div>
      </div>
      <h2>3시간 방문 1회, 수가 ${won(main.price)}</h2>
      ${band(main, { tall: true, unit: (v) => won(v) })}${legend()}
      <h2>제공시간별 결과</h2>
      <div class="scroll"><table><thead><tr><th scope="col">제공시간</th><th scope="col" class="r">수가</th><th scope="col" class="r">임금</th><th scope="col" class="r">보험·퇴직</th><th scope="col" class="r">운영비</th><th scope="col" class="r">남는 돈</th><th scope="col" class="r">수익률</th><th scope="col" style="width:20%"><span class="sr">비율 그림</span></th><th scope="col" class="r">목표를 지키는<br>최대 시급</th></tr></thead>
        <tbody>${rows.map(row).join('')}</tbody></table></div>
      <p class="hint" style="margin-top:12px">${o.heavy ? '1·2등급 중증 가산금은 수가에 더하고 요양보호사에게 전액 지급하는 것으로 계산했습니다. ' : ''}${premium(five)} 이동시간, 따로 주는 연차수당, 장기근속 장려금은 넣지 않았습니다.</p>`;
  });

  app.addEventListener('change', (e) => {
    const f = e.target.dataset.f;
    if (!f) return;
    if (e.target.type === 'checkbox') o[f] = e.target.checked;
    else if (f === 'hourly') o[f] = Math.min(1000000, Math.max(0, num(e.target.value)));
    else if (f === 'overhead' || f === 'target') o[f] = Math.min(90, Math.max(0, num(e.target.value)));
    else o[f] = e.target.value;
    render();
  });
})();
