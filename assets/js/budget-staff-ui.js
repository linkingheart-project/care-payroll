/* 예산서 셋째 단계 '인력 및 인건비': 인력 줄을 늘어놓고 하나만 펼쳐 고친다. 계산은 budget-doc.js */
(() => {
  const LTC = window.LTC, D = LTC.bdoc, W = LTC.bwrite, { E, ACT, show, ico, num, txt, sel, chk, fld, btn, live, fold, note, heading, more } = W;
  const { esc } = LTC.ui, { won, sum, UNITS } = D, WEB = 'https://www.minimumwage.go.kr/';

  const payLabel = (p, x) => (p.fix ? '전에 적은 금액' : p.basis === '월급' ? `월급 ${won(x.base)}` : p.basis === '일급' ? `일급 ${won(x.totalDaily)} · 월 ${p.days || 0}일` : `시급 ${won(x.totalHourly)} · 월 ${p.hours || 0}시간`);
  const period = (p) => (p.start && p.months ? `${p.start}월부터 ${p.months}개월` : '기간 입력 필요');

  // 사업장 보험요율과 비율
  function rateForm(d) {
    const r = D.insurance(d), b = D.pensionBounds(d)[1], open = D.openYear(d.year);
    return `<div class="bw-2">${fld('고용보험 사업주 부담률', sel('employment', [`기본 · ${D.rates(d).employment || 1.15}%`, '150명 미만 · 1.15%', '우선지원 150명 이상 · 1.35%', '기타 150~999명 · 1.55%', '1,000명 이상 등 · 1.75%'], [null, 1.15, 1.35, 1.55, 1.75], d.employment == null ? null : d.employment))}
      ${fld('산재보험 고지 요율', num('accident', r[4], { unit: '%', max: 50 }))}
      ${open ? `${fld('하반기 국민연금 하한액', num('pensionMin', b[0], { unit: '원', max: 99999999 }), { path: 'pensionMin' })}${fld('하반기 국민연금 상한액', num('pensionMax', b[1], { unit: '원', max: 99999999 }), { path: 'pensionMax' })}${d.type === 7 || !D.ratioOpen(d.year) ? '' : fld('인건비 지출비율 참고 기준', num('ratioOverride', D.threshold(d), { unit: '%', max: 100 }), { path: 'ratioOverride' })}` : ''}</div>
      ${open ? `<p class="bw-mut">${last(d.year)}</p>` : ''}<p class="bw-mut">산재보험 기본값은 보건 및 사회복지사업 요율에 출퇴근재해를 더한 것입니다. 우리 기관 고지서와 다르면 고지서대로 고치세요.</p>${btn('ratereset', '연도별 기본값 복원', 'link')}`;
  }
  const LAST = '고용보험은 확정된 1.25%(실업급여 1.0% + 고용안정·직업능력개발 0.25%)입니다. 산재보험 0.66%와 인건비 지출비율은 2026년 12월 31일 확정 고시된 값입니다. 하반기 국민연금 상·하한은 해마다 7월에 바뀌므로 지금 값을 참고로 씁니다.', last = (y) => (D.ratioOpen(y) ? `${y}년 고시가 아직 나오지 않아 앞 해의 값을 참고로 씁니다.` : LAST);

  function role(d, p, q) {
    const own = p.customRole || !D.ROLES.includes(p.role), main = D.MAIN[d.type], op = (n) => `<option value="${esc(JSON.stringify(n))}"${!own && n === p.role ? ' selected' : ''}>${esc(n)}</option>`;
    return fld('직종', `<select data-p="${q}pick" data-t="v" aria-label="직종"><optgroup label="${D.TYPES[d.type]} 주요 직종">${main.map(op).join('')}</optgroup><optgroup label="기타 직종">${D.ROLES.filter((n) => !main.includes(n)).map(op).join('')}</optgroup><option value="&quot;&quot;"${own ? ' selected' : ''}>직접 입력</option></select>`, { need: 1 }) + (own ? fld('직종 직접 입력', txt(`${q}role`, p.role, { max: 24 }), { need: 1, path: `${q}role` }) : '');
  }
  // 총시급(총일급)을 기본·주휴·연차로 나눈 모양
  function split(d, p, x, q) {
    const day = p.basis === '일급', part = (r) => (day ? r.dailyAmount : r.unit === '시간당' ? r.amount : 0), etc = sum(x.items.slice(2), part), base = day ? '기본일급' : '기본시급', timed = day && D.needsHours(x);
    const say = x.split && !x.split.valid && (x.wage > 0 || x.split.fixed > 0) ? ['직접 정한 수당보다 큰 총액을 넣으세요.', 1] : timed && !x.dayHours ? ['시간당 수당을 계산하려면 1일 근무시간을 넣으세요.', 1] : day && !timed && !x.dayHours && x.baseRate > 0 && x.dayHours != null ? ['1일 근무시간을 넣으면 최저시급과 견주어 볼 수 있습니다.'] : null;
    return `<div class="wide bw-split"><div class="bw-row"><h4>${day ? '일급 구성' : '시간당 급여 구성'}</h4><span>${day ? '총일급' : '총시급'} ${live(`${q}tot`, won(day ? x.totalDaily : x.totalHourly), 'strong')}</span></div>
      <div class="bw-sn">${fld(base, num(`${q}wage`, x.baseRate, { unit: '원', max: 99999999, label: base }), { path: `${q}baseRate` })}${x.items.slice(0, 2).map((r, i) => `<div>${r.name}${live(`${q}s${i}`, won(part(r)), 'b')}</div>`).join('')}${etc > 0 ? `<div>기타수당${live(`${q}etc`, won(etc), 'b')}</div>` : ''}</div>
      ${day ? `<div class="bw-day">${x.dayHours != null ? fld('1일 근무시간', num(`${q}dayHours`, x.dayHours, { unit: '시간', max: 24 }), { need: timed, path: `${q}dayHours` }) : ''}<div>${x.dayHours > 0 ? live(`${q}bh`, `환산 기본시급 <b>${won(x.baseHourly)}</b> · 월 ${x.hours}시간`, 'div') : ''}${live(`${q}bm`, `월 ${p.days || 0}일 기준 <b>${won(x.monthlyRatePay)}</b>`, 'div')}</div></div>` : ''}
      ${say ? `<p class="${say[1] ? 'bw-err' : ''}">${say[0]}</p>` : ''}<p>${day ? `총일급이나 기본일급을 고치면 나머지를 계산합니다. ${x.dayHours == null ? '예전 시간당 수당은 월 근무시간으로 따로 계산합니다.' : '시간당 수당은 하루 근무시간을 곱해 총일급에 넣습니다.'} 월정액은 따로 더합니다.` : '총시급이나 기본시급을 고치면 나머지를 계산합니다. 시간당 수당은 총시급에 넣고, 일당과 월정액은 따로 더합니다.'}</p></div>`;
  }
  function allowances(d, p, x, q) {
    const rows = D.extras(p), day = p.basis === '일급', hour = p.basis === '시급', auto = day || (D.visits(d.type) && hour);
    const line = (r, i) => {
      const name = D.extraName(r, i), it = x.items[i], a = `${q}allowances.${i}.`, plain = /^기타수당 \d+$/.test(r.name || ''), own = i > 1 && (r.customName || (!plain && !D.EXTRA.includes(r.name)));
      return `<div class="bw-pay"><div>${i < 2 ? `<strong>${name}</strong>${auto ? chk(`${a}auto`, it.auto, '자동', { label: `${name} 자동 계산` }) : ''}` : `${own ? txt(`${a}name`, r.name, { max: 24, ph: '직접 입력', label: `기타수당 ${i - 1} 명칭` }) : ''}<select data-p="${a}pick" data-t="v" aria-label="기타수당 ${i - 1} 항목">${[[plain ? r.name : `기타수당 ${i - 1}`, plain ? r.name : `기타수당 ${i - 1}`]].concat(D.EXTRA.map((n) => [n, n]), [['', '직접 입력']]).map(([v, t]) => `<option value="${esc(JSON.stringify(v))}"${(own ? v === '' : v === r.name) ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`}</div>
        ${sel(`${a}unit`, UNITS, UNITS, it.unit, { label: `${name} 지급 단위` })}${num(`${a}amount`, it.amount, { unit: '원', max: 99999999, label: `${name} 금액` })}${live(`${a}m`, it.unit === '일당' && it.amount > 0 && !p.days ? '월 근무일수 입력 필요' : `월 ${won(it.monthlyAmount)}`, 'small')}${i > 1 ? btn(`adel:${i}`, ico('bin', 15), 'bw-ic red', { label: `${name} 삭제` }) : '<span></span>'}</div>`;
    };
    const plus = btn('aadd', `${ico('plus', 14)}기타수당 추가`, 'link', { off: rows.length >= 100 });
    return `<div class="bw-allow"><h4>수당 내역 · 1인 기준</h4>${rows.slice(0, 2).map(line).join('')}${rows.length > 2 ? fold(`al${E.view.open}`, live(`${q}alh`, `기타수당 ${rows.length - 2}건 · 월 ${won(sum(x.items.slice(2), (r) => r.monthlyAmount))}`), rows.slice(2).map((r, i) => line(r, i + 2)).join('') + plus) : plus}
      <div class="bw-ptot">${live(`${q}pt`, hour ? `수당 포함 시급 <b>${won(x.totalHourly)}</b> · 월 ${p.hours || 0}시간` : day ? `총일급 <b>${won(x.totalDaily)}</b> · 월 ${p.days || 0}일` : `기본 월급 <b>${won(x.base)}</b>`)}${live(`${q}pa`, `월 수당 합계 <b>${won(x.allowance)}</b>`)}</div>
      <p class="bw-mut">${day ? '일당 수당은 월 근무일수를 곱합니다. ' : auto ? '일당은 월 근무일수를 곱하고, 월정액은 달마다 한 번 더합니다. ' : '시간당은 월 근무시간, 일당은 월 근무일수를 곱하고, 월정액은 달마다 한 번 더합니다. 기본급에 넣은 수당은 빼세요.'}${auto ? '주휴·연차수당의 단위나 금액을 고치면 그 항목만 직접 입력으로 바뀝니다.' : ''}</p></div>`;
  }
  function wageGuide(d, p, x) {
    const min = D.rates(d).min, w = D.wageParts(min), src = `<a href="${WEB}" target="_blank" rel="noreferrer">최저임금위원회</a>`, visit = D.visits(d.type) && p.basis === '시급', start = `${d.year}년 최저시급 ${won(min)}`;
    const top = p.basis === '월급' ? `${start} · 월 209시간 ${won(min * 209)}` : visit ? `${start} + 주휴 ${won(w.holiday)} + 연차 ${won(w.leave)} = ${won(w.total)}` : start;
    const body = p.basis === '일급' ? `<p>${x.dayHours > 0 ? `하루 ${x.dayHours}시간이면 최저임금은 ${won(Math.ceil(min * x.dayHours - 1e-7))}입니다. ` : ''}주휴수당은 기본일급 × 8 ÷ 40, 연차수당은 기본일급 × 8 × 15 ÷ (174 × 12)로 어림합니다(주 40시간, 안 쓴 연차 15일). 해당하지 않는 수당은 자동 체크를 푸세요. ${src}</p>` : visit ? `<p>주휴수당은 기본시급 × 8 ÷ 40, 연차수당은 기본시급 × 8 × 15 ÷ (174 × 12)로 어림합니다(주 40시간, 안 쓴 연차 15일). 총시급에서 직접 정한 시간당 수당을 먼저 빼고 기본시급을 거꾸로 계산하며, 원 단위 차이는 마지막 자동 수당에 맞춥니다. 실제 수당은 근로조건에 맞게 고치세요. ${src}</p>` : `<p>주 40시간이면 유급주휴를 넣어 한 달 209시간, ${won(min * 209)}입니다. ${src}</p>`;
    return fold('wg', top, body);
  }
  function person(d, c, p, i) {
    const x = c.staff[i], q = `staff.${i}.`, t = d.type, hour = p.basis === '시급', day = p.basis === '일급', visit = hour && D.visits(t), has = (u) => x.items.some((r) => r.unit === u);
    const direct = fld('인건비 구분', sel(`${q}direct`, ['직접비', '간접비'], [true, false], p.direct), { need: 1 }), n = (k, title, unit, max, need) => fld(title, num(q + k, p[k], { unit, max }), { need, path: q + k });
    if (p.fix) return `${note(`예전에 적은 한 해 금액을 그대로 옮긴 것입니다. ${btn('pnew', '급여 조건으로 다시 적기', 'link')}`)}<div class="bw-3">${role(d, p, q)}${direct}${n('count', '인원', '명', 9999, 1)}${D.PAYS.map((l, k) => fld(l, num(`${q}fix.${k}`, p.fix[k], { unit: '원', dec: 0, max: 99999999999 }))).join('')}</div><div class="bw-sum"><span></span>${live(`${q}y`, `연 인건비 ${won(x.total)}`, 'b')}</div>`;
    const hours = hour && D.planned(c, t), ins = sum(p.cover.slice(0, 5).map((v) => (v ? 1 : 0)));
    return `<div class="bw-3">${role(d, p, q)}${direct}${n('count', '인원', '명', 9999, 1)}${fld('급여 방식', sel(`${q}basis`, ['시급', '일급', '월급'], ['시급', '일급', '월급'], p.basis))}
      ${day || visit ? fld(day ? '총일급' : '총시급', num(`${q}${day ? 'targetDaily' : 'targetHourly'}`, day ? (p.targetDaily == null ? x.totalDaily : p.targetDaily) : (p.targetHourly == null ? x.totalHourly : p.targetHourly), { unit: '원', max: 99999999, label: day ? '총일급' : '총시급' }), { need: 1, path: `${q}wage` }) : n('wage', hour ? '기본시급' : '기본 월급', '원', 99999999, 1)}
      ${day || has('일당') ? n('days', '월 근무일수', '일', 31, D.needsDays(p)) : ''}${(!day || x.dayHours == null) && (hour || has('시간당')) ? n('hours', '월 근무시간', '시간', 744, D.needsHours(x)) : ''}
      ${visit || day ? split(d, p, x, q) : ''}${x.wageWarning ? `<div class="wide bw-low" role="alert">${ico('info', 17)}<div><strong>최저임금 미달 가능성</strong> · ${esc(x.wageWarning)}<br>실제 근로시간과 최저임금에 들어가는 수당을 확인하세요.</div></div>` : ''}</div>
      ${hours ? fold('hours', '이용 그룹에서 월 근무시간 가져오기', `<p class="bw-mut">한 해 서비스 시간을 이 줄의 인원과 근무 개월 수로 나눕니다. ${t === 1 ? '목욕 1회는 두 사람이 1시간씩 일한 것으로 봅니다.' : '제공 시간의 시작 시간으로 셈합니다.'} 주휴수당을 따로 주면 주휴시간은 넣지 마세요.</p><div class="bw-quick">${hours.map((h, j) => { const v = Math.round(h * 100 / (p.count * p.months) + 1e-7) / 100, ok = v > 0 && v <= 744; return btn(`hset:${ok ? v : 0}`, `${j + 1}번 · ${ok ? `${v}시간` : '인원·기간 확인'}`, 'bw-line s', { off: !ok }); }).join('')}</div>`) : ''}
      ${allowances(d, p, x, q)}${wageGuide(d, p, x)}
      ${fold('period', `근무 기간·일용잡급·표시명 <em>${period(p)}</em>`, `<div class="bw-4 even">${fld('근무 시작월', sel(`${q}start`, Array.from({ length: 12 }, (_, j) => `${j + 1}월`), Array.from({ length: 12 }, (_, j) => j + 1), p.start), { path: `${q}start` })}${n('months', '근무 기간', '개월', 12, 1)}${n('daily', '월 일용잡급 / 인', '원', 99999999)}${fld('성명 또는 그룹명', txt(`${q}nickname`, p.nickname, { max: 24, ph: '선택 입력' }))}</div>`)}
      ${fold('cover', `가입 보험·퇴직적립금 ${live(`${q}ch`, `보험 ${ins}개${p.cover[5] ? ' · 퇴직적립' : ''} · 사업주 부담금 ${won(sum(x.fees))}`, 'em')}`, `<div class="bw-chks">${D.INS.concat('퇴직적립금').map((l, j) => chk(`${q}cover.${j}`, p.cover[j], l, { off: j === 2 && !p.cover[1] })).join('')}</div><div class="bw-ins">${D.INS.concat('퇴직적립금').map((l, j) => `<div><span>${l}</span>${live(`${q}f${j}`, won(j === 5 ? x.values[3] : x.fees[j]), 'b')}</div>`).join('')}</div>`)}
      ${t === 0 && ['사회복지사', '간호사', '간호조무사', '팀장급 요양보호사'].includes(p.role) ? note('방문요양의 사회복지사 등은 고시 제11조의2 제5항의 인정 요건과 인원 한도를 확인한 뒤 직접비와 간접비를 나누세요.') : ''}${t === 6 && p.role === '사회복지사' ? note('사회복지사는 시설장이나 사무국장이 배치된 공동생활가정에서만 직접 인건비로 인정됩니다.') : ''}
      <div class="bw-sum">${live(`${q}mm`, `월 보수 ${won(x.monthly)} / 인`)}${live(`${q}y`, `연 인건비 ${won(x.total)}`, 'b')}</div>`;
  }

  const nameList = (l) => (l.length > 8 ? `${l.slice(0, 8).map(esc).join(', ')} 외 ${l.length - 8}명` : l.map(esc).join(', '));
  const staffWhy = (d) => { const a = d.autoStaff; return `직원 ${show(sum(d.staff, (p) => p.count))}명을 지금 급여계약으로 채우고, 급여 조건이 같은 직원은 이름 없이 한 줄로 묶었습니다(${show(d.staff.length)}줄). 묶은 줄의 근무시간은 평균입니다. 계약 금액에 ${a.months.map((m) => `${Number(m.slice(0, 4))}년 ${Number(m.slice(5))}월`).join(', ')} 평균 근무시간을 곱했고, 보험료는 ${d.year}년 요율로 계산했습니다. 보험료와 퇴직적립금은 급여대장에서 해당하는 직원에게만 넣었습니다. ${d.year}년 계약을 넣어 둔 직원은 그 계약을 씁니다. 아래에서 고칠 수 있습니다.${a.low.length ? `<br><b>${d.year}년 최저임금 ${won(a.min)}(주휴수당이 든 계약은 주휴수당 포함)보다 계약 금액이 낮은 직원 ${a.low.length}명</b>: ${nameList(a.low)}. ${d.year}년 계약 금액을 올린 뒤 다시 채우세요.` : ''}${a.none.length ? `<br>최근 근무시간이나 계약 금액이 없어 넣지 않은 직원 ${a.none.length}명: ${nameList(a.none)}` : ''}`; };
  W.panels[2] = (d, c) => {
    const miss = {}, now = E.view.open != null && E.view.open < d.staff.length ? E.view.open : null; D.issues(d, 2).forEach((x) => { const m = /^staff\.(\d+)/.exec(x.path); if (m) miss[m[1]] = (miss[m[1]] || 0) + 1; });
    const part = (dir) => sum(c.staff.filter((p) => p.direct === dir), (p) => p.total), check = c.staff.filter((p, i) => miss[i] || p.wageWarning).length;
    return `${heading('인력 및 인건비', '급여와 보험 조건이 같은 인력은 한 행에 묶어 입력하세요. 소수점 둘째 자리까지 입력할 수 있고 급여는 원 단위로 계산합니다.')}
      ${W.ours([['fillpay', '지금 급여계약으로 인력'], ['fills', '지난 급여 실적으로 인력']])}
      ${D.isAutoStaff(d) ? note(staffWhy(d)) : ''}${W.autoGuide('gs', '인건비에는 어떤 항목이 들어가나요?', D.PAYS)}
      ${(d.revision || {}).external ? note(`기정 인건비는 ${won(sum(c.outgoing.filter((r) => r.index != null), (r) => r.prev))}입니다. 직원별 근무조건과 급여를 넣어 경정 인건비와 보수 일람표를 만드세요.`) : ''}
      ${fold('ins', `${ico('gear', 17)}사업장 보험요율 및 지출비율 설정`, rateForm(d), 'bw-set')}
      ${live('stot', `<div><dt>총인원</dt><dd>${show(sum(d.staff, (p) => p.count))}명</dd></div><div><dt>직접 인건비</dt><dd>${won(part(true))}</dd></div><div><dt>간접 인건비</dt><dd>${won(part(false))}</dd></div><div${check ? ' class="att"' : ''}><dt>확인 필요</dt><dd>${check}행</dd></div>`, 'dl', 'bw-stot')}
      <ul class="bw-staff">${d.staff.map((p, i) => { const x = c.staff[i], on = i === now, t = `인력 ${i + 1}`, name = [String(p.role || '').trim() || '직종 미입력', String(p.nickname || '').trim()].filter(Boolean).join(' · '); return `<li class="${on ? 'on' : ''}"><div class="ln"><button type="button" class="op" data-a="sopen:${i}" aria-expanded="${on}">${live(`st${i}n`, `<b>${esc(name)}</b><small>${p.direct ? '직접비' : '간접비'} · ${p.count || 0}명</small>`)}${live(`st${i}p`, `${payLabel(p, x)}<small>월 보수 ${won(x.monthly)} / 인</small>`)}${live(`st${i}t`, `<b>${won(x.total)}</b><small>${miss[i] ? `<em>입력 필요 ${miss[i]}</em>` : x.wageWarning ? '<em>최저임금 확인</em>' : '연 인건비'}</small>`)}${ico('down', 17)}</button>${btn(`scopy:${i}`, ico('copy'), 'bw-ic', { label: `${t} 복제`, tip: '복제' })}${d.staff.length > 1 ? btn(`sdel:${i}`, ico('bin'), 'bw-ic red', { label: `${t} 삭제`, tip: '삭제' }) : ''}</div>
        ${on ? `<div class="bw-b ed"><div class="bw-row">${btn('sopen:', `${ico('left')}인력 목록`, 'link')}<span class="bw-mut">${t} / ${d.staff.length}</span></div>${person(d, c, p, i)}${btn('sopen:', '입력 마치고 목록 보기', 'bw-line full')}</div>` : ''}</li>`; }).join('')}</ul>${more('sadd', '인력 추가', 'staff')}
      ${note('직종별 인건비 구분은 추천값입니다. 그해 고시와 실제 업무를 확인하고, 시설장처럼 대상이 아닌 직종은 간접비로 두세요. 넣은 보수는 모두 과세로 보고 보험료를 셈하며, 퇴직적립금은 한 해 보수의 12분의 1로 어림합니다.')}`;
  };

  /* 고치기 */
  const put = (i, o) => { E.d.staff[i] = Object.assign({}, E.d.staff[i], D.personEdit(E.d.type, E.d.staff[i], o)); };
  W.staffEdit = (i, k, v) => {
    const p = E.d.staff[i], t = E.d.type;
    if (k[0] === 'fix') { p.fix[Number(k[1])] = v; return; }
    if (k[0] === 'pick') { if (!v) { put(i, { role: '', customRole: true }); return; } const def = D.roleOf(t, v), blank = !p.wage && !D.extras(p).some((r) => r.amount); put(i, Object.assign({ role: v, customRole: false, direct: def.direct }, blank && !p.fix ? { basis: def.basis } : {})); return; }
    if (k[0] === 'cover') { const j = Number(k[1]); put(i, { cover: p.cover.map((x, n) => (n === j || (j === 1 && n === 2) ? v : x)) }); return; }
    if (k[0] === 'start') { put(i, { start: v, months: Math.min(p.months, 13 - v) }); return; }
    if (k[0] === 'allowances') {
      const j = Number(k[1]), it = (E.c.staff[i].items || [])[j] || {}, day = p.basis === '일급', rows = D.extras(p), o = k[2] === 'auto' ? { auto: v, unit: day ? '일당' : '시간당', amount: v ? 0 : it.amount || 0 } : k[2] === 'pick' ? { name: v, customName: !v } : k[2] === 'name' ? { name: v, customName: true } : j < 2 ? Object.assign({ unit: it.unit, amount: it.amount, auto: false }, { [k[2]]: v }) : { [k[2]]: v };
      put(i, { allowance: 0, allowances: rows.map((r, n) => (n === j ? Object.assign({}, r, o) : r)) }); return;
    }
    put(i, { [k[0]]: v });
  };
  const here = () => E.view.open;
  Object.assign(ACT, {
    sopen: (a) => { const i = a === '' ? null : Number(a); E.view.open = i === E.view.open ? null : i; W.paint(); const li = document.querySelector('#bw .bw-staff li.on'); if (li) { const top = li.getBoundingClientRect().top; if (top < 0 || top > innerHeight * 0.6) window.scrollBy(0, top - 90); } },
    sadd: () => { E.d.staff.push(D.newPerson(E.d.type)); E.view.open = E.d.staff.length - 1; W.redo(); }, scopy: (a) => { E.d.staff.push(D.clone(E.d.staff[Number(a)])); E.view.open = E.d.staff.length - 1; W.redo(); },
    sdel: (a) => { const i = Number(a), o = E.view.open; E.d.staff.splice(i, 1); E.view.open = o === i ? null : o > i ? o - 1 : o; W.redo(); },
    pnew: () => { const p = E.d.staff[here()], n = Object.assign(D.newPerson(E.d.type), { role: D.ROLES.includes(p.role) ? p.role : D.MAIN[E.d.type][0], direct: p.direct, nickname: p.nickname, count: p.count, months: p.months }); E.d.staff[here()] = n; W.redo(); },
    hset: (a) => { put(here(), { hours: Number(a) }); W.redo(); },
    aadd: () => { const i = here(), p = E.d.staff[i], rows = D.extras(p); let n = rows.length - 1; while (rows.some((r, k) => D.extraName(r, k) === `기타수당 ${n}`)) n += 1; put(i, { allowance: 0, allowances: rows.concat({ name: `기타수당 ${n}`, unit: p.basis === '일급' ? '일당' : p.basis === '시급' ? '시간당' : '월정액', amount: 0 }) }); E.view.det.add(`al${i}`); W.redo(); },
    adel: (a) => { const i = here(); put(i, { allowance: 0, allowances: D.extras(E.d.staff[i]).filter((_, k) => k !== Number(a)) }); W.redo(); },
    ratereset: () => { Object.assign(E.d, { accident: null, employment: null, pensionMin: null, pensionMax: null, ratioOverride: null }); W.redo(); },
  });
  Object.assign(W, { rateForm, last, period, payLabel });
})();
