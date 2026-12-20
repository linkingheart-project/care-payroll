/* 설정·백업: 기관 정보, 연도별 기준값, 자료 백업 */
(() => {
  const LTC = window.LTC, { store, num, fmt, YEARS, SERVICES, GRADES } = LTC;
  const { app, bar, esc, start, render, renderRail, select, number, toast, download } = LTC.ui;
  let year = null;

  const get = (obj, path) => path.split('.').reduce((o, k) => (o === undefined || o === null ? undefined : o[k]), obj);
  function setOverride(path, value) {
    const all = store.data.rateOverrides;
    const root = (all[year] = all[year] || {});
    const keys = path.split('.');
    let at = root;
    keys.slice(0, -1).forEach((k) => { at = at[k] = at[k] || {}; });
    const last = keys[keys.length - 1];
    if (value === null || value === get(YEARS[year], path)) delete at[last]; else at[last] = value;
    (function prune(o) {
      Object.keys(o).forEach((k) => { if (o[k] && typeof o[k] === 'object') { prune(o[k]); if (!Object.keys(o[k]).length) delete o[k]; } });
    })(all);
  }

  // 기준값 입력칸. 기본값과 다르면 원래 값을 함께 보여 준다
  function rate(path, label) {
    const base = get(YEARS[year], path);
    const own = get(store.data.rateOverrides[year] || {}, path);
    return `<label class="f">${label}${number(own === undefined ? base : own, { 'data-rate': path, 'data-key': 'r-' + path, zero: true })}${own === undefined ? '' : `<span class="hint neg">기본값 ${fmt(base)}</span>`}</label>`;
  }
  function rateCell(path, label) {
    const base = get(YEARS[year], path);
    const own = get(store.data.rateOverrides[year] || {}, path);
    return `<td class="w3">${number(own === undefined ? base : own, { 'data-rate': path, 'data-key': 'r-' + path, 'aria-label': label, zero: true })}${own === undefined ? '' : `<span class="sub neg r">기본 ${fmt(base)}</span>`}</td>`;
  }

  function priceTables() {
    const grades = GRADES.map((g) => `<th scope="col" class="r">${g.label}</th>`).join('');
    const line = (title, path) => `<tr><th scope="row" class="nw">${title}</th>${GRADES.map((g) => rateCell(`${path}.${g.id}`, `${title} ${g.label}`)).join('')}</tr>`;
    return `
      <h3>월 한도액과 하루 단위 수가(원)</h3>
      <div class="scroll"><table><thead><tr><th scope="col">구분</th>${grades}</tr></thead><tbody>
        ${line('재가 월 한도액', 'limit')}
        ${SERVICES.day.codes.map((c) => line('주야간 ' + c.label, 'day.' + c.id)).join('')}
        ${line('단기보호 1일', 'short.d')}${line('노인요양시설 1일', 'home.d')}${line('공동생활가정 1일', 'group.d')}
      </tbody></table></div>
      <h3>방문요양 1회 수가(원)</h3>
      <div class="grid">${SERVICES.care.codes.filter((c) => c.id !== '270').map((c) => rate('care.' + c.id, c.label)).join('')}</div>
      <h3>방문목욕, 방문간호 1회 수가(원)</h3>
      <div class="grid">${SERVICES.bath.codes.map((c) => rate('bath.' + c.id, '목욕, ' + c.label)).join('')}${SERVICES.nurse.codes.map((c) => rate('nurse.' + c.id, '간호, ' + c.label)).join('')}</div>
      <h3>가산</h3>
      <div class="grid">${rate('add.sunday', '방문 일요일(%)')}${rate('add.holiday', '방문요양 유급휴일(%)')}${rate('add.nurseHoliday', '방문간호 유급휴일(%)')}${rate('add.night', '방문 22~06시(%)')}${rate('add.dayHoliday', '주야간 공휴일(%)')}${rate('add.dayEvening', '주야간 18~22시(%)')}${rate('add.nurseVisit', '간호사 방문당(원)')}</div>
      <h3>인건비 지출비율 기준(%)</h3>
      <div class="grid">${Object.keys(YEARS[year].laborRatio).map((k) => rate('laborRatio.' + k, SERVICES[k].label)).join('')}</div>`;
  }

  let openPrices = false;
  start(() => {
    const { org } = store.data;
    if (!year) year = String(LTC.ratesFor(LTC.ui.ym, {}).year);
    const changed = Object.keys(store.data.rateOverrides[year] || {}).length > 0;
    const check = (f, label, hint) => `<label class="k"><input type="checkbox" data-org="${f}" data-key="o-${f}"${org[f] !== false ? ' checked' : ''}><span>${label}<span class="hint">${hint}</span></span></label>`;
    const text = (f, label) => `<label class="f">${label}<input type="text" data-org="${f}" data-key="o-${f}" value="${esc(org[f])}" autocomplete="off"></label>`;
    const Y = YEARS[year];
    app.innerHTML = `
      ${bar('설정·백업')}
      <p class="lead">마감한 달은 여기서 값을 바꿔도 금액이 변하지 않습니다.</p>

      <h2>기관</h2>
      <div class="grid narrow">
        <label class="f">기관 이름<input type="text" data-org="name" data-key="o-name" value="${esc(org.name)}"></label>
        <label class="f">급여 지급일<input type="text" data-org="payday" data-key="o-payday" value="${esc(org.payday)}"><span class="hint">예: 다음 달 10일</span></label>
      </div>
      <div style="margin-top:14px">
        ${check('five', '상시근로자 5인 이상 사업장', '연장·야간·휴일근로에 50% 가산수당을 줍니다. 끄면 가산 없이 계산합니다.')}
        ${check('sundayPremium', '일요일 방문을 휴일근로로 계산', '주휴일이 일요일인 기관에 맞습니다. 다른 요일을 주휴일로 정했다면 끄세요.')}
        ${check('holidayPay', '공휴일에 일한 시급제 직원에게 유급휴일수당도 지급', '공휴일은 쉬어도 유급이라, 일한 몫 1.5배에 유급휴일분 1배를 더해 2.5배가 됩니다. 근로계약에서 공휴일을 근무일이 아닌 날로 정했다면 끄세요.')}
        ${check('eiSupport', '가족요양·방문목욕 직원의 고용보험료를 센터가 지원', '직원이 낼 고용보험료만큼을 ‘고용보험료 지원’ 수당으로 자동으로 넣습니다. 다른 수당처럼 세금과 4대보험을 매기는 과세 급여로 계산합니다. 다른 서비스도 한 직원은 가족요양·방문목욕으로 번 몫만큼만 넣습니다.')}
        ${check('longevityNet', '장기근속 장려금에서 기관부담분 빼고 지급', '장려금에는 사업주 보험료와 퇴직적립금이 포함되어 있습니다. 끄면 전액을 직원에게 줍니다.')}
      </div>
      <div class="grid narrow" style="margin-top:14px">
        <label class="f">1년 이상 일반요양 근속수당 (1시간에)<input type="text" inputmode="numeric" data-org="tenurePay" data-key="o-tenurePay" value="${esc(org.tenurePay === undefined ? 500 : org.tenurePay)}"><span class="hint">입사한 지 1년이 지난 직원이 일반요양을 한 시간마다 자동으로 더합니다. 0을 넣으면 주지 않습니다.</span></label>
      </div>

      <h2 id="filing">4대보험 신고서에 넣을 기관 정보</h2>
      <p class="hint">한 번 적어 두면 <a href="${LTC.ui.link('report')}">4대보험 신고서</a>에 자동으로 들어갑니다.</p>
      <div class="grid">
        ${text('bizNo', '사업장관리번호')}${text('owner', '대표자 이름')}${text('tel', '전화번호')}${text('fax', '팩스번호')}${text('zip', '우편번호')}
      </div>
      <div style="max-width:720px;margin-top:16px">${text('address', '소재지')}</div>

      <h2>연도별 기준값</h2>
      <div class="head" style="margin-bottom:14px"><div style="width:140px">${select(Object.keys(YEARS).map((y) => [y, y + '년']), year, { id: 'year', 'data-key': 'year', 'aria-label': '연도' })}</div>
      ${changed ? '<button type="button" class="btn" id="rate-reset">이 연도 기본값으로 되돌리기</button>' : ''}</div>
      <p class="hint">수가 근거: ${esc(Y.status)}</p>
      ${Y.pending.length ? `<ul class="checks" style="margin-bottom:20px">${Y.pending.map((p) => `<li class="info"><b>확인</b><span>${esc(p.text)}</span></li>`).join('')}</ul>` : ''}
      <div class="grid">
        ${rate('minWage', '최저임금(시급, 원)')}${rate('np', '국민연금 총 요율(%)')}${rate('hi', '건강보험 총 요율(%)')}${rate('ltc', '장기요양(건강보험료의 %)')}
        ${rate('ei', '고용보험 실업급여, 각각(%)')}${rate('eiStab', '고용안정 등, 사업주(%)')}${rate('wc', '산재보험, 출퇴근재해 포함(%)')}
      </div>
      <details style="margin-top:20px"${openPrices ? ' open' : ''}><summary style="cursor:pointer;font-weight:600">수가와 월 한도액 보기·고치기</summary>${priceTables()}</details>

      <h2 id="data">자료 백업</h2>
      <p>입력한 자료는 이 브라우저에만 있습니다. 브라우저 기록을 지우거나 컴퓨터를 바꾸면 사라지니 급여를 마감할 때마다 백업 파일을 받아 두세요.</p>
      <div class="actions"><button type="button" class="btn main" id="backup">백업 파일 받기</button><button type="button" class="btn" id="restore">백업 파일 불러오기</button><input type="file" id="file" accept="application/json,.json" hidden>
      <button type="button" class="btn danger" id="wipe">모든 자료 지우기</button></div>
      <p class="hint" style="margin-top:14px">백업 파일에는 직원 급여와 수급자 정보가 암호화되지 않은 채 들어 있습니다. 여러 사람이 쓰는 컴퓨터라면 사용 후 자료를 지우고, 파일은 안전한 곳에 보관하세요.</p>`;
    const d = app.querySelector('details');
    d.addEventListener('toggle', () => { openPrices = d.open; });
  });

  app.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.org) {
      store.data.org[t.dataset.org] = t.type === 'checkbox' ? t.checked : t.dataset.org === 'tenurePay' ? Math.max(0, num(t.value.replace(/[,원\s]/g, ''))) : t.value.trim();
      store.save(); renderRail(); render();
    }
    if (t.dataset.rate) {
      setOverride(t.dataset.rate, t.value.trim() === '' ? null : Math.max(0, num(t.value)));
      store.save(); render();
    }
    if (t.id === 'year') { year = t.value; render(); }
    if (t.id === 'file' && t.files[0]) restore(t.files[0]);
  });

  function restore(file) {
    file.text().then((text) => {
      let next;
      try { next = JSON.parse(text); } catch (err) { next = null; }
      const ok = next && [1, 2].includes(next.version) && Array.isArray(next.staff) && Array.isArray(next.clients) && next.months && typeof next.months === 'object' && !Array.isArray(next.months);
      if (!ok) { alert('이 프로그램에서 받은 백업 파일이 아닙니다. 파일을 다시 골라 주세요. 지금 자료는 그대로입니다.'); return; }
      if (!confirm(`직원 ${next.staff.length}명, 수급자 ${next.clients.length}명, ${Object.keys(next.months).length}개월 자료를 불러올까요? 지금 있는 자료는 모두 바뀝니다.`)) return;
      store.replaceAll(next); renderRail(); render(); toast('백업 파일을 불러왔습니다.');
    }).finally(() => { const f = document.getElementById('file'); if (f) f.value = ''; });
  }

  app.addEventListener('click', (e) => {
    if (e.target.id === 'rate-reset') {
      if (!confirm(`${year}년 기준값을 모두 기본값으로 되돌릴까요?`)) return;
      delete store.data.rateOverrides[year]; store.save(); render(); toast('기본값으로 되돌렸습니다.');
    }
    if (e.target.id === 'backup') LTC.ui.backup();
    if (e.target.id === 'restore') document.getElementById('file').click();
    if (e.target.id === 'wipe') {
      if (!confirm('직원, 수급자, 실적, 설정을 모두 지울까요? 백업 파일이 없으면 되돌릴 수 없습니다.')) return;
      store.reset(); renderRail(); render(); toast('모든 자료를 지웠습니다.');
    }
  });
})();
