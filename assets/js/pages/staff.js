/* 직원 목록과 등록 창 */
(() => {
  const LTC = window.LTC, { store, num, JOBS, SERVICES } = LTC;
  const { app, $, esc, won, start, render, select, number, toast, empty, notices } = LTC.ui;
  const jobLabel = (id) => (JOBS.find((j) => j.id === id) || JOBS[0]).label;

  start(() => {
    const ym = LTC.ui.ym;
    const list = store.data.staff.slice().sort((a, b) => (!!a.leave - !!b.leave) || a.name.localeCompare(b.name, 'ko'));
    app.innerHTML = `
      ${notices(LTC.ui.month())}
      <div class="head"><div><h1>직원</h1><p class="lead">급여 조건은 다음 달에도 그대로 쓰입니다. 시급을 바꾸기 전에 지난달 급여를 먼저 마감하세요.</p></div>
        <div class="actions"><button type="button" class="btn main" data-edit="">직원 추가</button></div></div>
      ${list.length ? `<div class="scroll"><table>
        <thead><tr><th scope="col">이름</th><th scope="col">담당</th><th scope="col" class="r">급여</th><th scope="col">입사일</th><th scope="col" class="r">근속</th><th scope="col">4대보험</th><th scope="col"><span class="sr">고치기</span></th></tr></thead>
        <tbody>${list.map((s) => row(s, ym)).join('')}</tbody></table></div>` : empty('등록한 직원이 없습니다. 이름과 시급(또는 월급)만 넣어도 계산할 수 있습니다.')}
      <dialog id="dlg" aria-labelledby="dlg-title"></dialog>`;
  });

  function row(s, ym) {
    const i = LTC.insuranceOf(s);
    const names = [i.np && '국민', i.hi && '건강·요양', i.ei === 'full' ? '고용' : i.ei === 'stab' && '고용(사업주만)', i.wc && '산재'].filter(Boolean);
    return `<tr><th scope="row">${esc(s.name)}<span class="sub">${jobLabel(s.job)}</span></th><td>${SERVICES[s.unit || 'care'].label}</td>
      <td class="r">${s.payType === 'monthly' ? `월 ${won(num(s.monthly))}` : `시급 ${won(num(s.hourly))}<span class="sub">${s.juhyuIncluded ? '주휴 포함' : '주휴 별도'}</span>`}</td>
      <td class="nw">${esc(s.join || '–')}${s.leave ? `<span class="sub">${esc(s.leave)} 퇴사</span>` : ''}</td>
      <td class="r">${s.join || s.longevityFrom ? LTC.serviceMonths(s, ym) + '개월' : '–'}</td><td class="nw">${names.join(', ') || '없음'}</td>
      <td class="r"><button type="button" class="link" data-edit="${s.id}">고치기<span class="sr"> ${esc(s.name)}</span></button></td></tr>`;
  }

  const fixedRow = (f) => `<div class="row" data-fixed><input type="text" data-n placeholder="예: 직책수당" aria-label="고정 수당 이름" value="${esc(f.name || '')}">${number(f.amount, { 'data-a': true, 'aria-label': '고정 수당 금액' })}<button type="button" class="link del" data-rowdel>지우기</button></div>`;

  function open(id) {
    const s = store.data.staff.find((x) => x.id === id) || { job: 'caregiver', unit: 'care', payType: 'hourly', juhyuIncluded: true, family: 1, taxPct: 100, longevity: 'auto' };
    const i = LTC.insuranceOf(s);
    const r = LTC.ratesFor(LTC.ui.ym, store.data.rateOverrides);
    const dlg = $('#dlg');
    const field = (name, label, type) => `<label class="f">${label}<input type="${type || 'text'}" name="${name}" value="${esc(s[name] || '')}"></label>`;
    const n = (name, label, hint) => `<label class="f">${label}${number(s[name], { name })}${hint ? `<span class="hint">${hint}</span>` : ''}</label>`;
    const chk = (name, on, label, hint) => `<label class="k"><input type="checkbox" name="${name}"${on ? ' checked' : ''}><span>${label}${hint ? `<span class="hint">${hint}</span>` : ''}</span></label>`;
    dlg.innerHTML = `<form method="dialog" novalidate>
      <div class="body"><h2 id="dlg-title">${id ? esc(s.name) + ' 고치기' : '직원 추가'}</h2>
        <div class="grid">
          ${field('name', '이름')}
          <label class="f">직종${select(JOBS.map((j) => [j.id, j.label]), s.job, { name: 'job' })}</label>
          <label class="f">담당 급여 유형${select(Object.entries(SERVICES).filter(([k]) => k !== 'family').map(([k, v]) => [k, v.label]), s.unit, { name: 'unit' })}</label>
          ${field('join', '입사일', 'date')}
          ${field('leave', '퇴사일', 'date')}
          <label class="f">태어난 달<input type="month" name="birth" value="${esc(s.birth || '')}"><span class="hint">국민연금 나이 확인용</span></label>
        </div>
        <h3>급여 조건</h3>
        <div class="grid">
          <label class="f">급여 형태${select([['hourly', '시급제'], ['monthly', '월급제']], s.payType, { name: 'payType' })}</label>
          <div data-for="hourly">${n('hourly', '시급(원)', `${r.year}년 최저임금 ${won(r.minWage)}, 주휴 포함이면 ${won(Math.ceil(r.minWage * 1.2))}`)}</div>
          <div data-for="monthly">${n('monthly', '월 기본급(원)', `주 40시간 최저 ${won(r.minWage * 209)}`)}</div>
          ${n('weekly', '주 소정근로시간', '비우면 시급제는 실제 근무시간, 월급제는 40시간으로 계산')}
          <div data-for="hourly">${n('bathPay', '방문목욕 1회 수당(원)', '비우면 1시간 시급으로 계산')}</div>
          <div data-for="hourly">${n('nursePay', '방문간호 1회 수당(원)', '비우면 시간당 시급으로 계산')}</div>
          ${n('meal', '식대(월, 원)', '20만 원까지 비과세')}
          ${n('car', '자가운전보조금(월, 원)', '20만 원까지 비과세')}
        </div>
        <div data-for="hourly">${chk('juhyuIncluded', s.juhyuIncluded, '시급에 주휴수당이 들어 있음', '명세서에는 기본급과 주휴수당을 나눠 적습니다. 주 15시간 미만이면 전액 기본급입니다.')}</div>
        <h3>매월 고정 수당</h3>
        <div class="mini" id="fixed">${(s.fixed || []).map(fixedRow).join('')}</div>
        <button type="button" class="link" id="add-fixed">고정 수당 추가</button>
        <h3>4대보험과 세금</h3>
        <div class="grid">
          <div>${chk('np', i.np, '국민연금', '만 60세부터 제외')}${chk('hi', i.hi, '건강보험, 장기요양보험')}${chk('wc', i.wc, '산재보험')}</div>
          <label class="f">고용보험${select([['full', '가입'], ['stab', '만 65세 이후 입사 (사업주만)'], ['none', '가입 안 함']], i.ei, { name: 'ei' })}</label>
          ${n('family', '공제대상가족 수', '본인 포함')}
          ${n('children', '그중 8~20세 자녀 수')}
          <label class="f">소득세 원천징수 비율${select([['80', '80%'], ['100', '100%'], ['120', '120%']], s.taxPct || 100, { name: 'taxPct' })}</label>
          ${n('npBase', '국민연금 신고 소득월액', '비우면 이달 과세 급여')}
          ${n('hiBase', '건강보험 신고 보수월액', '비우면 이달 과세 급여')}
        </div>
        <h3>퇴직 적립과 장기근속</h3>
        ${chk('severance', s.severance !== false, '퇴직금 적립(월 급여의 12분의 1)', '주 15시간 이상 근무한 달에만 적립합니다.')}
        ${chk('longevity', s.longevity !== 'none', '장기근속 장려금 자동 계산', '방문형 월 60시간, 시설형 월 120시간 이상 근무한 달에 근속 개월 수로 정합니다.')}
        <div class="grid" style="margin-top:8px"><label class="f">근속 기산일<input type="date" name="longevityFrom" value="${esc(s.longevityFrom || '')}"><span class="hint">휴직 등으로 입사일과 다를 때만</span></label></div>
      </div>
      <div class="foot">${id ? '<button type="button" class="btn danger" id="remove">직원 삭제</button>' : ''}<button type="button" class="btn" id="cancel">취소</button><button type="submit" class="btn main">저장</button></div>
    </form>`;

    const form = $('form', dlg);
    const el = (name) => form.elements.namedItem(name);
    const sync = () => dlg.querySelectorAll('[data-for]').forEach((x) => { x.hidden = x.dataset.for !== el('payType').value; });
    sync();
    el('payType').addEventListener('change', sync);
    el('birth').addEventListener('change', () => {
      const age = LTC.ageAt({ birth: el('birth').value }, LTC.ui.ym);
      if (age !== null && !id) el('np').checked = age < 60;
    });
    form.addEventListener('click', (e) => {
      if (e.target.id === 'cancel') dlg.close();
      if (e.target.id === 'add-fixed') $('#fixed').insertAdjacentHTML('beforeend', fixedRow({}));
      if (e.target.matches('[data-rowdel]')) e.target.closest('.row').remove();
      if (e.target.id === 'remove') remove(s, dlg);
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = el('name').value.trim();
      if (!name) { el('name').focus(); toast('이름을 넣어 주세요.'); return; }
      if (el('leave').value && el('join').value && el('leave').value < el('join').value) { el('leave').focus(); toast('퇴사일이 입사일보다 빠릅니다.'); return; }
      const next = Object.assign({}, s, { id: s.id || store.id(), name });
      ['job', 'unit', 'payType', 'join', 'leave', 'birth', 'longevityFrom'].forEach((k) => { next[k] = el(k).value; });
      ['hourly', 'monthly', 'weekly', 'bathPay', 'nursePay', 'meal', 'car', 'children', 'npBase', 'hiBase'].forEach((k) => { next[k] = Math.max(0, num(el(k).value)); });
      next.family = Math.max(1, num(el('family').value));
      next.taxPct = num(el('taxPct').value);
      next.juhyuIncluded = el('juhyuIncluded').checked;
      next.ins = { np: el('np').checked, hi: el('hi').checked, ei: el('ei').value, wc: el('wc').checked };
      next.severance = el('severance').checked;
      next.longevity = el('longevity').checked ? 'auto' : 'none';
      next.fixed = Array.from(form.querySelectorAll('[data-fixed]'))
        .map((x) => ({ name: x.querySelector('[data-n]').value.trim(), amount: num(x.querySelector('[data-a]').value) }))
        .filter((f) => f.amount);
      const at = store.data.staff.findIndex((x) => x.id === next.id);
      if (at >= 0) store.data.staff[at] = next; else store.data.staff.push(next);
      store.save(); dlg.close(); render(); toast('저장했습니다.');
    });
    dlg.showModal();
  }

  function remove(s, dlg) {
    const used = Object.values(store.data.months).some((m) => !m.closed && (m.work[s.id] || m.visits.some((v) => v.staffId === s.id || v.staffId2 === s.id)));
    if (!confirm(`${s.name} 님을 삭제할까요?${used ? ' 마감하지 않은 달의 급여와 방문 실적에서도 빠집니다.' : ''} 퇴사한 직원이라면 삭제 대신 퇴사일을 넣으세요.`)) return;
    store.data.staff = store.data.staff.filter((x) => x.id !== s.id);
    store.save(); dlg.close(); render(); toast('직원을 삭제했습니다.');
  }

  app.addEventListener('click', (e) => { const b = e.target.closest('[data-edit]'); if (b) open(b.dataset.edit); });
})();
