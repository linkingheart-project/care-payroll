/* 급여계약 입력칸(①~⑤)과 공제 항목 입력칸. 급여계약 화면과 직원 화면이 같이 쓴다 */
(() => {
  const LTC = window.LTC, { store, num, fmt, SERVICES, contractKey, OTHER_PAY, EXTRA_NAMES, NONTAX_CAP } = LTC;
  const { $, esc, won, select, number } = LTC.ui;

  const amountOf = (c) => num(c.payType === 'monthly' ? c.monthly : c.payType === 'visit' ? c.perVisit : c.hourly);
  const hasPay = (c) => amountOf(c) > 0;
  const codesOf = (target) => [['', '제공시간과 상관없이']].concat(target === 'base' || target === 'bath' ? [] : SERVICES[target].codes.map((c) => [c.id, c.label]));
  const typesOf = (target) => (target === 'base' ? [['hourly', '시급'], ['monthly', '월급']] : [['visit', '1회 금액'], ['hourly', '시급']]);
  const blank = () => ({ target: 'family', code: '60', payType: 'visit', hourly: 0, perVisit: 0, monthly: 0, juhyuIncluded: true, annualIncluded: true, extraName: OTHER_PAY, copayDeduct: false, name: '' });

  // 금액을 나눌 시간. 제공시간을 정하지 않은 1회 금액은 방문마다 시간이 달라 미리 나눌 수 없다(null)
  function hoursOf(c) {
    if (c.payType !== 'visit' || c.target === 'bath') return 1;
    const code = SERVICES[c.target].codes.find((x) => x.id === c.code);
    return code ? code.hours : null;
  }

  /* ---------- 급여계약 ---------- */

  // 기본급과 따로 더 주는 수당. per: visit 1회마다, hour 1시간마다, month 매월
  const persOf = (target) => (target === 'base' ? [['month', '매월'], ['hour', '1시간마다']] : [['visit', '1회마다'], ['hour', '1시간마다'], ['month', '매월']]);
  const addRow = (a, target) => `<div class="row" data-add><input type="text" data-n placeholder="예: 교통비" aria-label="수당 이름" value="${esc(a.name || '')}">${select(persOf(target), a.per, { 'data-per': true, 'aria-label': '주는 방식' })}${select([['tax','과세'],['free','비과세']], (a.nontax ?? !!LTC.allowanceKind(a.name || '')) ? 'free':'tax', {'data-tax': true,'aria-label':'과세 구분'})}${number(a.amount, { 'data-a': true, 'aria-label': '수당 금액' })}<button type="button" class="link del" data-rowdel>지우기</button></div>`;

  const line = (mark, key, name, box) => `<tr><td class="w0">${box || ''}</td><th scope="row">${mark} ${name}<span class="sub" data-how="${key}"></span></th><td class="r" data-sum="${key}"></td></tr>`;

  // baseOnly: 직원 화면처럼 기본 계약만 고칠 때. clients: 수급자를 정할 수 있을 때 [[id, 이름]]
  function fields(c, { baseOnly, clients } = {}) {
    const base = contractKey(c) === 'base';
    const n = (name, label, hint) => `<label class="f">${label}${number(c[name], { name })}${hint ? `<span class="hint">${hint}</span>` : ''}</label>`;
    const tick = (name, on, label) => `<input type="checkbox" name="${name}"${on ? ' checked' : ''} aria-label="기본급에 ${label} 포함">`;
    const extra = LTC.extraNameOf(c), known = EXTRA_NAMES.includes(extra);
    return `<div class="grid">
      ${baseOnly ? '' : `<label class="f">어떤 근무에 쓰나요${select([['base', '모든 근무 (기본 계약)'], ['family', '가족요양'], ['care', '일반요양 (방문요양)'], ['bath', '방문목욕'], ['nurse', '방문간호']], c.target, { name: 'target' })}</label>`}
      ${!baseOnly && codesOf(c.target).length > 1 ? `<label class="f">1회 제공시간${select(codesOf(c.target), c.code, { name: 'code' })}</label>` : ''}
      ${clients && !base ? `<label class="f">수급자${select([['', '모든 수급자']].concat(clients), c.clientId, { name: 'client' })}<span class="hint">이 수급자에게 간 방문에만 씁니다.</span></label>` : ''}
      <label class="f">금액 방식${select(typesOf(c.target), c.payType, { name: 'payType' })}</label>
      ${base ? n('weekly', '주 소정근로시간', '비우면 시급제는 실제 근무시간, 월급제는 40시간') : ''}
    </div>
    <table class="paysplit"><tbody>
      <tr><td class="w0"></td><th scope="row"><label for="pay-amount">① 기본급</label><span class="sub">${{ monthly: '한 달 금액', visit: '방문 1회 금액', hourly: '1시간 금액' }[c.payType]}. 아래 ②~⑤를 모두 더한 돈입니다.</span></th><td class="r">${number(amountOf(c), { name: 'amount', id: 'pay-amount' })}</td></tr>
      ${line('②', 'wage', '시급')}
      ${line('③', 'juhyu', '주휴수당', c.payType === 'monthly' ? '' : tick('juhyuIncluded', c.juhyuIncluded, '주휴수당'))}
      ${line('④', 'annual', '연차수당', tick('annualIncluded', LTC.annualOn(c), '연차수당'))}
      <tr><td class="w0"></td><th scope="row"><span class="pick-name">⑤ ${select(EXTRA_NAMES.map((x) => [x, x]).concat([['', '직접 쓰기']]), known ? extra : '', { name: 'extraPick', 'aria-label': '⑤ 수당 이름' })}<input type="text" name="extraName" aria-label="⑤ 수당 이름 직접 쓰기" placeholder="수당 이름" value="${known ? '' : esc(extra)}"${known ? ' hidden' : ''}></span><span class="sub" data-how="extra"></span></th><td class="r" data-sum="extra"></td></tr>
      <tr data-over hidden><td class="w0"></td><th scope="row">${OTHER_PAY}<span class="sub">월 한도 20만 원을 넘은 금액</span></th><td class="r" data-sum="over"></td></tr>
    </tbody></table>
    <p class="hint" id="check" aria-live="polite"></p>
    ${baseOnly ? '' : `<h3>추가 수당</h3><p class="hint">기본급과 따로 더 주는 수당입니다. ${base ? '' : '‘매월’은 그달에 이 근무를 한 직원에게 한 번 줍니다. '}비과세 요건을 확인한 항목만 비과세로 선택하세요. 비과세 식대와 차량유지비는 각각 월 20만 원까지 적용합니다.</p>
    <div class="mini adds" id="adds">${(c.adds || []).map((a) => addRow(a, c.target)).join('')}</div><button type="button" class="link" id="add-add">수당 추가</button>`}
    ${base ? `<div class="grid">${n('meal', '식대(월, 원)', '기본급과 따로 주는 식대')}${n('car', '차량유지비(월, 원)', '기본급과 따로 주는 차량유지비')}</div><p class="hint">식대와 차량유지비는 각각 월 20만 원까지 세금과 보험료가 붙지 않습니다. 넘는 금액은 기타수당으로 자동으로 옮깁니다.</p>` : ''}
    ${c.target === 'family' ? `<label class="k"><input type="checkbox" name="copayDeduct"${c.copayDeduct ? ' checked' : ''}><span>수급자 본인부담금을 급여에서 공제<span class="hint">이 직원이 한 가족요양의 본인부담금을 세금과 보험료를 뗀 급여에서 뺍니다. 직원의 서면 동의를 받아 두세요. 2027년 1월 급여부터는 통장 입금내역을 올리면 입금이 있는 달은 공제하지 않고, 입금이 없는 달은 공제합니다.</span></span></label>` : ''}`;
  }

  // 화면에 적힌 값으로 계약을 만든다
  function read(form, c) {
    const el = (name) => form.elements.namedItem(name);
    const next = Object.assign({}, c, { target: el('target') ? el('target').value : c.target });
    const types = typesOf(next.target).map(([id]) => id);
    next.payType = types.includes(el('payType').value) ? el('payType').value : types[0];
    if (el('target')) next.code = el('code') && codesOf(next.target).some(([id]) => id === el('code').value) ? el('code').value : '';
    if (next.target === 'base') next.clientId = '';
    else if (el('client')) next.clientId = el('client').value;
    const amount = Math.max(0, num(el('amount').value));
    next.hourly = next.payType === 'hourly' ? amount : 0;
    next.perVisit = next.payType === 'visit' ? amount : 0;
    next.monthly = next.payType === 'monthly' ? amount : 0;
    if (el('juhyuIncluded')) next.juhyuIncluded = el('juhyuIncluded').checked;
    next.annualIncluded = el('annualIncluded').checked;
    next.extraName = (el('extraPick').value || el('extraName').value).trim() || OTHER_PAY;
    if (el('copayDeduct')) next.copayDeduct = next.target === 'family' && el('copayDeduct').checked;
    else if (next.target !== 'family') next.copayDeduct = false;
    ['weekly', 'meal', 'car'].forEach((k) => { if (el(k)) next[k] = Math.max(0, num(el(k).value)); });
    const adds = $('#adds', form);
    if (adds) {
      const pers = persOf(next.target).map(([id]) => id);
      next.adds = Array.from(adds.querySelectorAll('[data-add]')).map((x) => ({
        nontax: x.querySelector('[data-tax]').value === 'free', name: x.querySelector('[data-n]').value.trim(), per: pers.includes(x.querySelector('[data-per]').value) ? x.querySelector('[data-per]').value : pers[0], amount: Math.max(0, num(x.querySelector('[data-a]').value)),
      })).filter((a) => a.amount);
    }
    return next;
  }

  // ②~⑤ 금액과 모자라는 돈을 다시 적는다
  function refresh(form, c) {
    const put = (key, sum, how) => {
      $(`[data-sum="${key}"]`, form).textContent = sum;
      const h = $(`[data-how="${key}"]`, form);
      if (h) h.textContent = how || '';
    };
    const r = LTC.ratesFor(c.from || LTC.ui.ym, store.data.rateOverrides), min = r.minWage, u = LTC.hourUnits(min);
    const h = hoursOf(c), amount = amountOf(c), monthly = c.payType === 'monthly';
    const note = $('#check', form), over = $('[data-over]', form);
    const say = (text, bad) => { note.textContent = text; note.classList.toggle('neg', !!bad); };
    form.elements.namedItem('extraName').hidden = form.elements.namedItem('extraPick').value !== '';
    over.hidden = true;
    const kind = LTC.allowanceKind(c.extraName);
    const label = kind === 'meal' ? '식대는' : '차량유지비는';
    if (h === null) {
      put('wage', '–', `${r.wageYear}년 최저시급 ${fmt(min)}원 × 제공시간`); put('juhyu', '–', `${fmt(u.juhyu)}원 × 제공시간`); put('annual', '–', `${fmt(u.annual)}원 × 제공시간`);
      put('extra', '–', '① − (② + ③ + ④)');
      say('1회 제공시간을 고르면 나눈 금액이 보입니다. 이대로 두면 급여를 계산할 때 방문마다 실제 제공시간으로 나눕니다.');
      return;
    }
    const s = LTC.splitPay(c, amount, h, min), need = s.need;
    const times = (unit, hours) => `${fmt(unit)}원${c.payType === 'hourly' ? '' : ` × ${fmt(hours)}시간`}`;
    const show = (key) => won(amount ? s[key] : need[key]); // 아직 금액이 없으면 최저시급으로 있어야 할 금액
    const out = !monthly && !c.juhyuIncluded;
    put('wage', show('wage'), `${r.wageYear}년 최저시급 ${times(min, need.hours)}`);
    put('juhyu', out ? '따로 지급' : show('juhyu'), out ? '주 15시간 이상 일한 달에 기본급과 별도로 더합니다.' : monthly ? times(min, need.rest) : `최저시급의 20%, ${times(u.juhyu, h)}`);
    put('annual', LTC.annualOn(c) ? show('annual') : '따로 지급', LTC.annualOn(c) ? `연차 15일을 근무시간으로 나눈 값, ${times(u.annual, need.hours)}` : '연차를 쓰거나 남겼을 때 근무·수당에서 넣습니다.');
    // 월급은 한도를 넘는 금액을 바로 알 수 있다. 시급과 1회 금액은 한 달치를 합쳐 급여대장에서 옮긴다
    const room = kind ? Math.max(0, NONTAX_CAP - num(c[kind])) : 0;
    const moved = monthly && kind ? Math.max(0, s.extra - room) : 0;
    put('extra', amount ? won(s.extra - moved) : '–', `① − (② + ③ + ④)${kind ? `. ${label} 한 달 합계 20만 원까지, ${kind === 'meal' ? '식사를 따로 주지 않는' : '자기 차를 업무에 쓰는'} 직원만` : ''}`);
    over.hidden = !moved;
    put('over', won(moved));
    const full = need.wage + need.juhyu + need.annual;
    if (!amount) { say(`②~④를 모두 채우려면 ${won(full)} 이상이어야 합니다.`); return; }
    if (s.wage < need.wage) { say(`최저시급보다 ${won(need.wage - s.wage)} 모자랍니다. ②~④를 모두 채우려면 ${won(full)} 이상이어야 합니다.`, true); return; }
    if (s.juhyu < need.juhyu) { say(`주휴수당이 ${won(need.juhyu - s.juhyu)} 모자랍니다. 주 15시간 이상 일하는 직원이면 최저임금보다 적게 주는 셈입니다.`, true); return; }
    if (s.annual < need.annual) { say(`연차수당이 ${won(need.annual - s.annual)} 모자랍니다. 다 채우려면 ${won(full)} 이상이어야 합니다.`); return; }
    if (kind && !monthly && s.extra) {
      const times20 = Math.floor(NONTAX_CAP / s.extra);
      if (times20 > (c.payType === 'visit' ? 62 : 209)) { say('넘는 금액은 기타수당으로 자동으로 옮깁니다.'); return; }
      say(`이 계약만 보면 한 달 ${fmt(times20)}${c.payType === 'visit' ? '회' : '시간'}까지 ${label} 20만 원 안입니다. 넘는 금액은 기타수당으로 자동으로 옮깁니다.`);
      return;
    }
    say('');
  }

  /* 계약 기간: 처음에는 회계연도(1월~12월)로 채운다 */
  const periodFields = (c) => `<label class="f">계약 시작<input type="month" name="from" value="${esc(c.from || '')}"><span class="hint">비우면 처음부터</span></label>
    <label class="f">계약 끝<input type="month" name="to" value="${esc(c.to || '')}"><span class="hint">비우면 끝나는 달 없음</span></label>`;
  function readPeriod(form) {
    const from = form.elements.namedItem('from').value, to = form.elements.namedItem('to').value;
    if (!from || !to || from <= to) return { from, to };
    form.elements.namedItem('to').focus();
    LTC.ui.toast('계약이 끝나는 달이 시작하는 달보다 빠릅니다.');
    return null;
  }

  // 대상이나 금액 방식을 바꾸면 칸을 다시 그린다
  function wire(form, current, o) {
    const box = $('#terms', form);
    const draw = () => { box.innerHTML = fields(current.c, o); refresh(form, current.c); };
    const again = () => {
      current.c = read(form, current.c);
      if (form.elements.namedItem('from')) current.c.from = form.elements.namedItem('from').value;
      refresh(form, current.c);
    };
    draw();
    box.addEventListener('input', again);
    box.addEventListener('click', (e) => {
      if (e.target.id === 'add-add') { $('#adds', box).insertAdjacentHTML('beforeend', addRow({}, current.c.target)); $('#adds [data-add]:last-child [data-n]', box).focus(); }
      if (e.target.matches('[data-rowdel]') && e.target.closest('[data-add]')) { e.target.closest('[data-add]').remove(); again(); }
    });
    form.addEventListener('change', (e) => {
      if (!box.contains(e.target) && e.target.name !== 'from') return;
      again();
      if (e.target.name === 'extraPick' && !e.target.value) form.elements.namedItem('extraName').focus();
      if (!['target', 'payType'].includes(e.target.name)) return;
      draw();
      form.elements.namedItem(e.target.name).focus();
    });
  }

  /* ---------- 공제 항목: 계약이 여러 개여도 직원 한 명에 하나 ---------- */

  // 이달에 보험료를 떼는지와 안 떼는 까닭
  function insuredText(p) {
    if (!p || !p.insured || !p.workedHours) return '';
    const a = p.insured;
    const one = (name, on, why) => `${name} ${on ? '뗌' : `안 뗌(${why})`}`;
    return `${LTC.ui.monthLabel(p.ym)} ${fmt(Math.round(a.hours * 10) / 10)}시간${a.age === null ? ', 나이 모름' : `, 만 ${a.age}세`}: ${one('국민연금', a.np, a.npWhy)}, ${one('건강보험', a.hi, a.hiWhy)}`;
  }

  function insuranceFields(staff) {
    // 대표자여도 고용·산재 칸에는 따로 골라 둔 값을 보여 준다. 대표자 표시를 풀면 그 값으로 돌아간다
    const i = LTC.insuranceOf(Object.assign({}, staff, { ins: Object.assign({}, staff.ins, { owner: false }) })), ei = LTC.eiParts(i.ei);
    const owner = !!(staff.ins && staff.ins.owner);
    const chk = (name, on, label, hint) => `<label class="k"><input type="checkbox" name="${name}"${on ? ' checked' : ''}><span>${label}${hint ? `<span class="hint">${hint}</span>` : ''}</span></label>`;
    const n = (name, label) => `<label class="unitline"><span>${label}</span>${number(i[name], { name, zero: true })}</label>`;
    const now = staff.id ? insuredText(LTC.ui.month().pays.find((p) => p.staff.id === staff.id)) : '';
    return `<p class="hint">월 60시간 미만이면 국민연금과 건강보험을, 만 60세가 지나면 국민연금을 자동으로 떼지 않습니다. 아래는 그와 다르게 할 때만 고르세요.${now ? `<br><strong>${esc(now)}</strong>` : ''}</p>
      ${chk('owner', owner, '대표자', '고용보험과 산재보험을 계산하지 않습니다. 대표자는 근로자가 아니라서 두 보험의 대상이 아닙니다.')}
      <div class="insbox">
        <fieldset><legend>국민연금</legend>${chk('npOff', !i.np, '제외')}${chk('npKeep', i.npKeep, '60시간 미만, 만 60세 이상도 적용', '본인이 원해서 가입한 직원')}</fieldset>
        <fieldset><legend>건강보험, 장기요양보험</legend>${chk('hiOff', !i.hi, '제외')}${chk('hiKeep', i.hiKeep, '60시간 미만도 적용')}
          ${n('hiCut', '건강보험 감경(%)')}${n('hiFix', '건강보험 고정(원)')}${n('ltcCut', '장기요양 감경(%)')}${n('ltcFix', '장기요양 고정(원)')}</fieldset>
        <fieldset><legend>고용보험</legend>${chk('eiNoBenefit', !ei.benefit, '실업급여 제외', '만 65세가 지나 입사한 직원')}${chk('eiNoStab', !ei.stab, '고용안정보험 제외', '기관만 내는 몫입니다. 둘 다 고르면 고용보험 미가입')}
          ${n('eiFix', '실업급여 고정(원)')}</fieldset>
        <fieldset><legend>산재보험</legend>${chk('wcOff', !i.wc, '제외')}${n('wcFix', '기관 부담 고정(원)')}</fieldset>
      </div>
      ${chk('duru', i.duru, '두루누리 지원', '지원 결정을 받은 직원만. 국민연금과 고용보험료의 80%를 빼고 계산합니다.')}
      <p class="hint">고정 금액을 넣으면 계산하지 않고 그 금액을 뗍니다. 0을 넣으면 떼지 않습니다.</p>`;
  }

  function readInsurance(form) {
    const el = (name) => form.elements.namedItem(name);
    const benefit = !el('eiNoBenefit').checked, stab = !el('eiNoStab').checked;
    const ins = { np: !el('npOff').checked, hi: !el('hiOff').checked, ei: benefit && stab ? 'full' : stab ? 'stab' : benefit ? 'benefit' : 'none', wc: !el('wcOff').checked, set: true };
    ['npKeep', 'hiKeep', 'duru'].forEach((k) => { if (el(k).checked) ins[k] = true; });
    ins.owner = el('owner').checked; // 푼 것도 적어 둬야 이름이 같다고 다시 켜지지 않는다
    ['hiCut', 'ltcCut'].forEach((k) => { const v = Math.min(100, Math.max(0, num(el(k).value))); if (v) ins[k] = v; });
    ['hiFix', 'ltcFix', 'eiFix', 'wcFix'].forEach((k) => { if (el(k).value.trim() !== '') ins[k] = Math.max(0, num(el(k).value)); });
    return ins;
  }

  // 설정을 한 줄로. at이 있으면 그달에 실제로 떼는 보험을 적는다
  function insText(staff, at) {
    const i = LTC.insuranceOf(staff), ei = LTC.eiParts(i.ei);
    return [i.owner && '대표자', (at ? at.np : i.np) && '국민', (at ? at.hi : i.hi) && `건강·요양${num(i.hiCut) ? ` ${num(i.hiCut)}% 감경` : ''}`, ei.benefit ? '고용' : ei.stab && '고용(기관만)', i.wc && '산재', i.duru && '두루누리'].filter(Boolean).join(', ') || '없음';
  }

  LTC.form = { amountOf, hasPay, blank, read, wire, periodFields, readPeriod, insuranceFields, readInsurance, insText, insuredText };
})();
