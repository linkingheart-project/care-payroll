/* 예산서 작성 화면: 기본 정보 · 수급자 및 세입 · 인력 및 인건비 · 운영비 및 세출 · 검토 및 출력 다섯 단계와 오른쪽 예산 요약.
   계산은 budget-doc.js, 다섯째 단계와 요율 화면은 budget-review-ui.js, 저장과 목록은 budget-home-ui.js */
(() => {
  const LTC = window.LTC, D = LTC.bdoc, G = LTC.bguide; const { app, esc, toast } = LTC.ui, K = LTC.kit, { won, won2, sum } = D;
  const STEPS = ['기본 정보', '수급자 및 세입', '인력 및 인건비', '운영비 및 세출', '검토 및 출력'];
  const show = (v, dec) => (Number(v) || 0).toLocaleString('ko-KR', { maximumFractionDigits: dec === undefined ? 2 : dec });

  /* ---------- 그림 ---------- */
  const PATHS = {
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/>', bin: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>', down: '<path d="m6 9 6 6 6-6"/>', right: '<path d="m9 6 6 6-6 6"/>', left: '<path d="M19 12H5m6-6-6 6 6 6"/>', go: '<path d="M5 12h14m-6-6 6 6-6 6"/>', plus: '<path d="M12 5v14M5 12h14"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.1"/>', ok: '<path d="m5 12 5 5 9-10"/>', save: '<path d="M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6"/>', open: '<path d="M3 19V6h6l2 2h8v3M3 19l3-8h15l-3 8z"/>', org: '<path d="M5 21V4h9v17M14 9h5v12M3 21h18M8 8h3M8 12h3M8 16h3"/>', clock: '<path d="M3 18V6h6l2 2h9v3"/><circle cx="16" cy="16" r="5"/><path d="M16 14v2l1.5 1"/>', shield: '<path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6z"/><path d="m9 12 2 2 4-4"/>', users: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-4 3-6 6-6s6 2 6 6M16 5a3.5 3.5 0 0 1 0 6.5M18 14.5c2 1 3 3 3 5.5"/>', cal: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>', list: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 3h6v3H9zM9 11h6M9 15h4"/>', gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>', scale: '<path d="M12 4v16M7 20h10M5 7h14M5 7l-3 6h6zM19 7l-3 6h6z"/>', back: '<path d="M4 9h10a5 5 0 0 1 0 10H8M4 9l4-4M4 9l4 4"/>', file: '<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"/>', add: '<path d="M6 3h8l4 4v14H6zM12 11v6M9 14h6"/>', print: '<path d="M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z"/>', inn: '<path d="m7 7 10 10M17 9v8H9"/>', out: '<path d="M7 17 17 7M9 7h8v8"/>', ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>' };
  const ico = (n, s) => `<svg class="bw-i" width="${s || 16}" height="${s || 16}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[n] || ''}</svg>`;
  // 기관 유형마다 한 장씩. 두 가지 연한 색으로만 그린다
  const ART = [['#cfe0f7', '#5b8fd6', '<path d="M12 34 32 16l20 18v20H12z" fill="A"/><path d="M8 36 32 13l24 23" fill="none" stroke="B" stroke-width="4"/><path d="M32 49c-11-7-9-15-4-15 2 0 4 2 4 4 0-2 2-4 4-4 5 0 7 8-4 15z" fill="B"/>'],
    ['#cdeaec', '#4aa3ad', '<path d="M8 34h48c0 13-7 19-14 19H22C15 53 8 47 8 34z" fill="A"/><path d="M5 34h54M17 34V17c0-7 11-7 11 0M23 20h10" fill="none" stroke="B" stroke-width="4"/><circle cx="42" cy="24" r="4" fill="B"/><circle cx="50" cy="16" r="2.5" fill="B"/>'],
    ['#f8e5bd', '#d39b3a', '<circle cx="32" cy="22" r="9" fill="B"/><path d="M32 5v5M16 11l4 4M48 11l-4 4M10 24h5M49 24h5" stroke="B" stroke-width="3"/><path d="M10 36h44v18H10z" fill="A"/><path d="M27 42h10v12H27z" fill="B"/>'],
    ['#f5d3d4', '#d3717a', '<rect x="9" y="20" width="46" height="34" rx="6" fill="A"/><path d="M24 20v-7h16v7M32 28v18M23 37h18" fill="none" stroke="B" stroke-width="5"/>'],
    ['#e3dbf6', '#8f77cc', '<path d="M8 32h48v14H8z" fill="A"/><rect x="13" y="23" width="17" height="11" rx="4" fill="B"/><path d="M8 18v36M56 34v20M8 46h48" stroke="B" stroke-width="4"/>'],
    ['#cfeae4', '#4a9f91', '<path d="M14 14h36v41H14z" fill="A"/><path d="M22 22h6v6h-6zM36 22h6v6h-6zM22 33h6v6h-6zM36 33h6v6h-6zM28 44h8v11h-8z" fill="B"/><path d="M9 55h46" stroke="B" stroke-width="3"/>'],
    ['#f8dccd', '#d5835d', '<path d="M7 33 21 21l14 12v21H7z" fill="A"/><path d="M31 27 44 16l13 11v27H35V32z" fill="B" opacity=".55"/><path d="M4 35 21 20l17 15" fill="none" stroke="B" stroke-width="3.5"/><path d="M17 42h8v12h-8z" fill="B"/>'],
    ['#d5dff5', '#6480c4', '<circle cx="27" cy="42" r="13" fill="A"/><circle cx="27" cy="42" r="13" fill="none" stroke="B" stroke-width="4"/><path d="M24 12v20h17l7 18h6M24 21h13" fill="none" stroke="B" stroke-width="4"/><circle cx="24" cy="10" r="4" fill="B"/>']];
  const art = (i) => `<svg class="bw-art" viewBox="0 0 64 64" width="54" height="54" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ART[i][2].replace(/"A"/g, `"${ART[i][0]}"`).replace(/"B"/g, `"${ART[i][1]}"`)}</svg>`;
  const HERO = '<svg class="bw-hero" viewBox="0 0 120 96" width="118" height="94" aria-hidden="true"><path d="M20 96C48 60 70 24 120 12V96z" fill="#fff" opacity=".09"/><rect x="42" y="14" width="46" height="62" rx="7" fill="#eaf1fd" transform="rotate(9 65 45)"/><g transform="rotate(9 65 45)" fill="#9dbcec"><rect x="50" y="23" width="26" height="4" rx="2"/><rect x="50" y="31" width="18" height="4" rx="2"/><rect x="51" y="55" width="6" height="12"/><rect x="61" y="47" width="6" height="20"/><rect x="71" y="51" width="6" height="16"/></g><circle cx="90" cy="66" r="17" fill="#f0cf86" stroke="#dcb35c" stroke-width="3"/><path d="m82 59 4 14 4-11 4 11 4-14M81 65h18" fill="none" stroke="#8a6416" stroke-width="2.5" stroke-linecap="round"/></svg>';

  /* ---------- 칸 ---------- */
  const E = { d: null, c: null, ref: null, step: 0, dirty: false, saved: '', shown: new Set(), view: { open: 0, det: new Set() }, adj: {}, side: false };
  const val = (v) => esc(JSON.stringify(v === undefined ? null : v)), bad = (path) => (E.shown.has(path) ? (E.issues.get(path) || '') : '');
  const num = (path, v, o) => { const x = o || {}, dec = x.dec === undefined ? 2 : x.dec; return `<span class="bw-c n"><input type="text" inputmode="${dec ? 'decimal' : 'numeric'}" data-p="${path}" data-t="n" data-dec="${dec}" data-max="${x.max || 999999999}" value="${v ? show(v, dec) : ''}" placeholder="0"${x.unit ? ` style="padding-right:${14 + x.unit.length * 14}px"` : ''}${x.label ? ` aria-label="${esc(x.label)}"` : ''}${bad(path) ? ' aria-invalid="true"' : ''}${x.off ? ' disabled' : ''} autocomplete="off">${x.unit ? `<em>${x.unit}</em>` : ''}</span>`; };
  const txt = (path, v, o) => { const x = o || {}; return `<input type="text" data-p="${path}" data-t="s" value="${esc(v || '')}" maxlength="${x.max || 48}"${x.ph ? ` placeholder="${esc(x.ph)}"` : ''}${x.label ? ` aria-label="${esc(x.label)}"` : ''}${x.mode ? ` inputmode="${x.mode}"` : ''}${x.lock ? ' readonly' : ''}${bad(path) ? ' aria-invalid="true"' : ''} autocomplete="off">`; };
  const sel = (path, items, values, v, o) => { const x = o || {}; return `<select data-p="${path}" data-t="v"${x.label ? ` aria-label="${esc(x.label)}"` : ''}${x.off ? ' disabled' : ''}${bad(path) ? ' aria-invalid="true"' : ''}>${items.map((t, i) => `<option value="${val(values ? values[i] : i)}"${(values ? values[i] : i) === v ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`; };
  const chk = (path, on, text, o) => `<label class="bw-chk"><input type="checkbox" data-p="${path}" data-t="b"${on ? ' checked' : ''}${(o || {}).off ? ' disabled' : ''}${(o || {}).label ? ` aria-label="${esc(o.label)}"` : ''}>${text}</label>`;
  const fld = (title, html, o) => { const x = o || {}, e = x.path ? bad(x.path) : ''; return `<label class="bw-f${x.wide ? ' wide' : ''}${e ? ' bad' : ''}"${x.path ? ` data-at="${x.path}"` : ''}><span>${title}${x.need ? ' <b class="req">*</b>' : ''}</span>${html}${e ? `<small class="bw-err">* ${esc(e)}</small>` : ''}</label>`; };
  const btn = (act, text, cls, o) => `<button type="button" class="${cls || 'bw-line'}" data-a="${act}"${(o || {}).label ? ` aria-label="${esc(o.label)}" title="${esc(o.tip || o.label)}"` : ''}${(o || {}).off ? ' disabled' : ''}${(o || {}).attr || ''}>${text}</button>`;
  const live = (key, html, tag, cls) => `<${tag || 'span'} data-c="${key}"${cls ? ` class="${cls}"` : ''}>${html}</${tag || 'span'}>`;
  const fold = (key, head, body, cls) => `<details class="${cls || 'bw-more'}" data-d="${key}"${E.view.det.has(key) ? ' open' : ''}><summary>${head}${ico('down', 15)}</summary>${body}</details>`;
  const note = (html, warn) => `<div class="bw-note${warn ? ' warn' : ''}">${ico('info', 17)}<div>${html}</div></div>`;
  const heading = (t, hint, need) => `<div class="bw-title"><div><h2>${t}</h2>${hint ? `<p>${hint}</p>` : ''}</div>${need ? '<small><b class="req">*</b> 필수 입력 항목</small>' : ''}</div>`;
  const head = (t, copy, del) => `<div class="bw-row"><h3>${t}</h3><div class="bw-g">${copy ? btn(copy, ico('copy'), 'bw-ic', { label: `${t} 복제`, tip: '복제' }) : ''}${del ? btn(del, ico('bin'), 'bw-ic red', { label: `${t} 삭제`, tip: '삭제' }) : ''}</div></div>`;
  const more = (act, text, path) => { const e = path && bad(path); return `<button type="button" class="bw-add" data-a="${act}"${path ? ` data-at="${path}"` : ''}>${ico('plus', 17)}${text}</button>${e ? `<small class="bw-err">* ${esc(e)}</small>` : ''}`; };
  // 청구·급여·장부에서 바로 채우는 단추. 우리 프로그램에 자료가 있어서 되는 일
  const ours = (list) => `<div class="bw-ours"><b>우리 자료로 채우기</b>${list.map(([a, t]) => btn(a, t, 'bw-line s')).join('')}</div>`;

  /* ---------- 1 기본 정보 ---------- */
  function basic(d) {
    const lock = !!(d.revision || d.priorYear);
    return `
      ${d.priorYear ? `<p class="bw-pol">전년도 기준 · ${esc(d.priorYear.title)}<br>전년도 금액은 비교 칸에 그대로 두고, ${d.carried ? `수가와 보험료율은 ${d.year}년 것으로 다시 계산했습니다. 수급자는 ${d.carried.groups === 'now' ? '지금 이용 중인 분' : '기존 예산서 그대로'}, 인건비는 ${d.carried.staff === 'deal' ? `${d.year}년 근로계약` : `기존 인력${d.carried.raise ? ` ${d.carried.raise}% 인상` : ' 그대로'}`}, 운영비는 ${d.carried.cost ? `${d.carried.cost}% 바꾼 금액` : '기존 금액 그대로'}입니다.` : `수가·보험료·최저임금은 ${d.year}년 것으로 바꿨습니다. 급여와 운영비는 다시 확인하세요.`}</p>` : ''}
      ${heading('기관 기본 정보', '', true).replace(/<\/div>$/, '')}<div class="bw-tools">${btn('org', `${ico('org')}내 기관 관리`, 'link')}${d.year > 2023 && !d.kind ? btn('from:prior', `${ico('clock')}기존 예산서로 만들기`, 'link') : ''}</div></div><div class="bw-2">
      ${fld('회계연도', sel('year', D.YEARS().map((y) => `${y}년`), D.YEARS(), d.year, { off: lock }), { need: 1 })}
      ${fld('예산 구분', `<span class="bw-g">${sel('kind', D.KINDS, null, d.kind, { off: !!d.revision, label: '예산 구분' })}${d.revision ? `<strong class="nw">제${d.round}차</strong>` : d.kind ? num('round', d.round, { unit: '차', max: 99, dec: 0, label: '추경 차수' }) : ''}</span>`, { need: 1, path: 'round' })}
      <div class="bw-f wide"><span>기관 유형 <b class="req">*</b></span><div class="bw-types" role="group" aria-label="기관 유형">${D.TYPES.map((n, i) => `<button type="button" class="bw-type${d.type === i ? ' on' : ''}" data-a="type:${i}" aria-pressed="${d.type === i}"${lock ? ' disabled' : ''}>${d.type === i ? `<i>${ico('ok', 12)}</i>` : ''}${art(i)}<span>${n}</span></button>`).join('')}</div></div>
      ${fld('기관명', txt('name', d.name, { ph: '기관명을 입력해 주세요' }), { need: 1, path: 'name' })}
      ${fld('장기요양기관기호', txt('code', d.code, { max: 11, ph: '숫자 11자리 입력', mode: 'numeric', lock: !!(d.revision || {}).external }), { path: 'code' })}
      ${D.stays(d.type) ? fld('정원 (선택)', num('capacity', d.capacity, { unit: '명', max: 9999, label: '정원' })) : ''}
      ${d.kind ? `<div class="wide">${note(`${d.revision ? `<b>${esc(d.revision.title)}</b>에서 가져왔습니다. 원본과 기정예산액은 바뀌지 않습니다.` : '기정예산액은 운영비 및 세출 단계에서 직접 적으세요.'} ${btn('from:revision', `기준 예산서 ${d.revision ? '변경' : '불러오기'}`, 'link')}`)}${fld('추경 편성 사유', txt('reason', d.reason, { max: 180, ph: '예산이 정해진 뒤 달라진 점을 적으세요' }))}</div>`
      : `<div class="wide">${btn('from:hope', `${ico('file', 22)}<span><b>희망이음 예산서 불러오기</b><small>기존 예산서 파일로 추경이나 다음 해 예산서 시작</small></span>${ico('right', 17)}`, 'bw-card')}</div>`}</div>`;
  }

  /* ---------- 2 수급자 및 세입 ---------- */
  const autoGuide = (key, title, cats) => fold(key, `${ico('info')}${title}`, cats.map((c) => { const g = G.of(c); return `<div><b>${c}</b><p>${g.text}</p><small>예시　${g.example}</small></div>`; }).join(''), 'bw-guide');
  function groupBox(d, c, g, i) {
    const t = d.type, x = c.groups[i], p = `groups.${i}.`, day = D.stays(t), dev = t === 7, name = `이용 그룹 ${i + 1}`, unit = { 월: '개월', 주: '주', 연: '년' }[g.period];
    if (g.fix) return `<section class="bw-b">${head(name, '', d.groups.length > 1 ? `gdel:${i}` : '')}${note(`과목 표에서 적은 금액을 그대로 옮긴 것입니다. ${btn(`gnew:${i}`, '이용 조건으로 다시 적기', 'link')}`)}<div class="bw-2">${fld('본인부담금', num(`${p}fix.self`, g.fix.self, { unit: '원', dec: 0, max: 99999999999 }))}${fld('공단부담금', num(`${p}fix.fund`, g.fix.fund, { unit: '원', dec: 0, max: 99999999999 }))}</div><div class="bw-sum"><span></span>${live(`g${i}t`, `급여비용 ${won(x.total)}`, 'b')}</div></section>`;
    const co = D.coRates(t);
    return `<section class="bw-b">${head(name, `gcopy:${i}`, d.groups.length > 1 ? `gdel:${i}` : '')}<div class="bw-3">
      ${fld(t === 1 ? '목욕 방식' : t === 5 ? '요양보호사 배치' : day && t !== 2 ? '이용 구분' : dev ? '제공 방식' : '제공 시간', sel(`${p}tier`, D.options(d.year, t), null, g.tier), { need: 1 })}
      ${dev ? fld('품목', txt(`${p}item`, g.item, { max: 30, ph: '제품명' }), { need: 1, path: `${p}item` }) : fld('장기요양등급', D.joined(t) ? sel(`${p}grade`, D.BANDS.map((b) => b[1]), D.BANDS.map((b) => b[0]), D.band(t, g.grade)) : sel(`${p}grade`, D.GRADES.slice(0, t === 2 ? 6 : 5), null, g.grade), { need: 1 })}
      ${fld('본인부담률', sel(`${p}co`, co.map((r, k) => `${['일반', '감경', '감경', '면제'][k]} ${r}%`), co, g.co), { need: 1 })}
      ${fld('이용 인원', num(`${p}count`, g.count, { unit: '명', max: 9999 }), { need: 1, path: `${p}count` })}
      ${fld(`1인당 ${day ? '이용일수' : '이용 횟수'}`, `<span class="bw-g per">${sel(`${p}period`, ['월', '주', '연'], ['월', '주', '연'], g.period, { label: '횟수 단위' })}${num(`${p}freq`, g.freq, { unit: day ? '일' : '회', max: 999, label: '이용 횟수' })}</span>`, { need: 1, path: `${p}freq` })}
      ${fld('산정 기간', num(`${p}span`, g.span, { unit, max: 53 }), { need: 1, path: `${p}span` })}
      ${dev ? fld('제품별 급여 단가', num(`${p}unit`, g.unit, { unit: '원', max: 10000000 }), { need: 1, path: `${p}unit` }) : ''}</div>
      ${x.familyHours != null ? live(`g${i}h`, `1인당 ${g.period} ${g.freq}회 × ${g.tier === 8 ? 1 : 1.5}시간 = <b>${x.familyHours}시간</b>`, 'p', 'bw-hours') : ''}
      <div class="bw-sum">${btn('rates', live(`g${i}u`, `적용 단가 ${won2(x.unit)}`) + ico('right', 15), 'link')}${live(`g${i}t`, `급여비용 ${won(x.total)}`, 'b')}</div>
      <div class="bw-row sub">${live(`g${i}s`, `본인부담 ${won(x.self)}`)}${live(`g${i}f`, `공단부담 ${won(x.fund)}`)}</div></section>`;
  }
  function income(d, c) {
    return `${heading('수급자 및 세입', '이용 조건이 같은 수급자를 한 그룹으로 입력하세요. 인원·횟수·기간은 소수점 둘째 자리까지 입력할 수 있습니다.')}
      ${d.type === 7 ? '' : ours([['fillnow', '지금 수급자로 이용 그룹'], ['fillg', '지난 실적으로 이용 그룹'], ['filli', '작년 실적으로 추가 세입']])}
      ${autoGuide('gi', '본인부담금과 공단부담금은 어떻게 나뉘나요?', ['본인부담금수입', '장기요양급여수입'])}
      ${(d.revision || {}).external ? note(`기정 본인부담금 ${won(c.incoming[0].prev)} · 공단부담금 ${won(c.incoming[1].prev)}입니다. 이번 추경의 이용 인원과 횟수를 넣으면 경정액을 계산합니다.`) : ''}
      ${D.isAuto(d) ? note(`지금 이용 중인 수급자 ${show(d.auto.people)}명으로 채웠습니다. 등급과 본인부담률은 지금 값이고, 횟수는 ${d.auto.months.map((m) => `${Number(m.slice(0, 4))}년 ${Number(m.slice(5))}월`).join(', ')} 이용 횟수입니다. 아래 칸에서 고칠 수 있습니다.${d.auto.none ? ` 최근 이용 기록이 없는 ${show(d.auto.none)}명은 넣지 않았습니다.` : ''}`) : ''}
      ${d.groups.map((g, i) => groupBox(d, c, g, i)).join('')}${more('gadd', '이용 그룹 추가', 'groups')}
      ${note(d.type === 7 ? '복지용구 고시에서 품목별 가격을 찾아 넣으세요. 대여는 한 달 단가와 빌려주는 개월 수로 계산합니다.' : '표준 기본수가를 적용합니다. 월 한도 및 급여 산정 요건을 확인하고, 중증·야간 등 가산액은 추가 세입에서 입력하세요.')}
      <div class="bw-sec">추가 세입 <small>선택</small></div>${extras(d, c, 'income')}`;
  }
  /* 세입·세출 항목 상자 */
  function detailTable(row, p) {
    return `<div class="bw-detail"><p>매달 같은 금액이면 횟수에 12를, 한 번이면 1을 넣으세요. ${row.byPoint || row.price > 0 ? '기본입력 값은 그대로 두고 합계에서만 뺍니다.' : ''}</p><div class="bw-ph" aria-hidden="true"><span>세부 항목</span><span>금액</span><span>수량 / 인원</span><span>횟수</span><span>연간 금액</span></div>
      ${(row.details || []).map((x, j) => { const q = `${p}details.${j}.`, n = String(x.name || '').trim() || `직접 입력 ${j + 1}`; return `<div class="bw-part${x.price ? ' has' : ''}" role="group" aria-label="${esc(n)}"><div>${x.custom ? fld('세부 항목', txt(`${q}name`, x.name, { max: 36, ph: '항목명 직접 입력', label: '세부 항목명' }), { path: `${q}name` }) : `<b>${esc(x.name)}</b>`}</div>${[['price', '금액', '원', 99999999999], ['qty', '수량 / 인원', '', 9999], ['times', '횟수', '회', 9999]].map(([k, l, u, m]) => fld(l, num(q + k, x[k], { unit: u, max: m, label: `${n} ${l}` }), { path: q + k })).join('')}${live(`${q}a`, x.price ? won(D.detailAmount(x)) : '—', 'span', 'bw-pa')}${x.custom ? btn(`ddel:${p}${j}`, ico('bin', 15), 'bw-ic red', { label: `${n} 삭제` }) : ''}</div>`; }).join('')}
      ${btn(`dadd:${p}`, `${ico('plus', 15)}직접 입력 추가`, 'link', { off: (row.details || []).length >= 100 })}</div>`;
  }
  function entry(d, c, side, row, i) {
    const inc = side === 'income', p = `${side}.${i}.`, rule = D.regimeOf(d), list = D.choices(d, side), has = list.includes(row.cat), g = G.of(row.cat), a = D.account(side, row.cat) || {}, r = (inc ? c.incoming : c.outgoing).find((x) => x.src === i) || { amount: 0 }, name = `${inc ? '세입' : '세출'} ${i + 1}`;
    return `<section class="bw-b">${head(name, '', `ldel:${side}.${i}`)}<div class="bw-2">
      ${fld('계정과목', sel(`${p}cat`, (has ? [] : [`${D.label(side, row.cat, rule)} · 확인 필요`]).concat(list.map((n) => D.label(side, n, rule))), (has ? [] : [row.cat]).concat(list), row.cat), { path: `${p}cat` })}
      ${fld(row.detailed ? '공통 메모' : '세부 내역', txt(`${p}memo`, row.memo, { ph: '선택 입력' }))}</div>
      ${inc && D.isAutoAdd(d, row) ? note(`위 이용 그룹의 급여비용(공단부담금 + 본인부담금)에 가산 비율을 곱한 금액입니다. 비율은 ${d.autoAdd.base.months.map((m) => `${Number(m.slice(0, 4))}년 ${Number(m.slice(5))}월`).join(', ')} 청구 자료의 가산금 ÷ 급여비용입니다.<br>${D.addRates(d).map((x) => `${esc(x.name)}: ${x.heavy ? '1~2등급 ' : ''}월 급여비용 ${Math.round(x.base).toLocaleString('ko-KR')}원 × ${(x.rate * 100).toFixed(2)}%`).join('<br>')}<br>이용 그룹을 고치면 함께 바뀌고, 금액을 직접 고치면 적은 값이 그대로 남습니다.`) : ''}
      <div class="bw-tip">${ico('info')}<div>${g.text}<small><b>예시</b>${g.example}</small></div></div>
      <div class="bw-modes" role="group" aria-label="금액 입력 방식">${btn(`mode:${p}0`, '기본입력', 'bw-line', { attr: ` aria-pressed="${!row.detailed}"` })}${btn(`mode:${p}1`, '세부입력', 'bw-line', { attr: ` aria-pressed="${!!row.detailed}"` })}<span>${row.detailed ? '금액을 적은 항목만 더합니다.' : (row.details || []).some((x) => x.price) ? '세부입력 값은 그대로 두고 합계에서만 뺍니다.' : '여러 항목을 나눠 적으려면 세부입력을 고르세요.'}</span></div>
      ${!row.detailed && row.cat === '가산금수입' ? `<div class="bw-chks">${chk(`${p}byPoint`, row.byPoint, '공단부담금 기준 점수로 추산')}</div>` : ''}
      ${row.detailed ? detailTable(row, p) : row.byPoint ? `<div class="bw-3">${[['points', '가산점수', 100], ['qty', '기준 인원', 9999], ['factor', '적용 계수', 100]].map(([k, l, m]) => fld(l, num(p + k, row[k], { max: m }), { need: 1, path: p + k })).join('')}</div><p class="bw-mut">공단부담금 × 가산점수 ÷ 기준 인원 × 적용 계수로 어림합니다. 적용 요건과 점수는 기관에서 확인하세요.</p>`
      : `<div class="bw-4">${[['price', '단가', '원', 99999999999], ['qty', '수량 / 인원', '', 9999], ['times', '횟수 / 일수', '', 9999], ['cycles', '주기 수', '', 365]].map(([k, l, u, m]) => fld(l, num(p + k, row[k], { unit: u, max: m }), { need: 1, path: p + k })).join('')}</div>`}
      <div class="bw-sum"><span>${esc(a.gwan === a.hang ? `${a.gwan || ''} › ${a.hang || ''}` : `${a.gwan || ''} › ${a.hang || ''}`)}</span>${live(`${p}t`, `${row.detailed ? '세부 합계　' : ''}${won(r.amount)}`, 'b')}</div></section>`;
  }
  const QUICK = { income: ['가산금수입', '식재료비수입', '직원식재료비수입', '기타전입금', '전년도이월금', '기타예금이자수입'], cost: ['임차료', '수용비 및 수수료', '공공요금 및 제세공과금', '차량비', '프로그램 사업비', '예비비'] };
  function extras(d, c, side) {
    const inc = side === 'income', food = ['식재료비수입', '직원식재료비수입'];
    return `${D.regimeOf(d) ? '' : '<p class="bw-mut">기관기호를 넣으면 그 기관이 쓰는 예산 과목만 보입니다.</p>'}<div class="bw-quick">${QUICK[side].filter((n) => D.stays(d.type) || !food.includes(n)).map((n) => btn(`ladd:${side}.${n}`, `${ico('plus', 14)}${n === '공공요금 및 제세공과금' ? '공공요금' : n}`, 'bw-line s')).join('')}</div>
      ${d[side].map((row, i) => entry(d, c, side, row, i)).join('')}${more(`ladd:${side}.${inc ? '기타잡수입' : '기타운영비'}`, `${inc ? '세입' : '세출'} 항목 추가`)}`;
  }

  /* ---------- 4 운영비 및 세출 ---------- */
  function costs(d, c) {
    const fixed = !!(d.revision || d.priorYear);
    return `${heading('운영비 및 기타 세출', '인건비 외에 지출할 과목을 추가하세요. 세부입력에서 전기요금, 수도요금 등을 나눠 적을 수 있습니다.')}
      ${ours([['fillc', '작년 실적으로 운영비']])}
      <div class="bw-sum top"><span>인건비 자동 반영</span>${live('labor', won(c.labor), 'b')}</div>${extras(d, c, 'cost')}
      <div class="bw-sec">${d.revision ? '기정예산 확인' : d.priorYear ? '전년도 예산 확인' : '비교 예산 입력'} <small>${fixed ? '자동 반영' : '선택'}</small></div>
      ${fold('prev', `과목별 ${d.kind ? '기정' : '전년도'} 예산액`, [['세입', c.incoming], ['세출', c.outgoing]].map(([t, rows]) => `<h3>${t}</h3>${rows.map((r) => `<div class="bw-prev"><span>${esc(r.cat)}${r.src != null ? ` #${r.src + 1}` : ''}</span>${fixed ? `<b>${won(r.prev)}</b>` : num(`previous.${r.key}`, d.previous[r.key], { unit: '원', max: 999999999999, dec: 0, label: `${t} ${r.cat}` })}</div>`).join('')}`).join(''), 'bw-set')}
      ${note(`예산 차액은 현재 ${live('gapnow', won(c.balance))}입니다. 수입, 운영비 등 실제 계획을 반영해 세입과 세출을 맞춰 주세요.`)}
      <p class="bw-mut">예비비는 예측할 수 없는 예산 외 지출이나 초과 지출에 대비하는 경우에만 편성하세요.</p>`;
  }

  /* ---------- 오른쪽 예산 요약 ---------- */
  function insTable(d) { const r = D.insurance(d); return `<div class="bw-ins">${D.INS.map((n, i) => `<div><span>${n}${i === 2 ? '<small>건강보험료 기준</small>' : ''}</span><b>${i === 2 ? '약 ' : ''}${r[i]}%</b></div>`).join('')}</div>`; }
  function aside(d, c) {
    const open = D.openYear(d.year), people = sum(c.groups, (g) => (g.fix ? 0 : g.count));
    return `<section class="bw-p bw-sumbox"><div class="bw-blue"><div><h2>예산 요약</h2><p>${d.year}년 · ${D.TYPES[d.type]}</p></div>${HERO}</div><div class="bw-fig"><div><span><i class="in">${ico('inn')}</i>총 세입</span><b>${won(c.income)}</b></div><div><span><i class="out">${ico('out')}</i>총 세출</span><b>${won(c.expense)}</b></div><div class="bal"><span>예산 차액</span><b${c.balance < 0 ? ' class="neg"' : ''}>${won(c.balance)}</b></div>
      ${c.denom > 0 && c.threshold > 0 ? `<div class="bw-ratio"><div class="bw-row"><span>인건비 지출비율</span><b>${c.ratio.toFixed(1)}%</b></div><div class="bar"><div style="width:${Math.min(100, c.ratio)}%"></div><i style="left:${c.threshold}%"></i></div><small>${D.ratioOpen(d.year) ? '참고 기준' : '고시 기준'} ${c.threshold}% 이상 · 추정치</small></div>` : ''}</div></section>
      <section class="bw-p bw-pad"><div class="bw-row"><h3>${ico('shield', 21)}${d.year}년 5대 보험요율</h3>${btn('ins', `상세보기${ico('right', 15)}`, 'link', { label: '보험요율 상세보기' })}</div>${insTable(d)}<p class="bw-foot">사업주 부담분 기준${open ? ' · 하반기 국민연금은 지금 상·하한' : ''}</p></section>
      ${people ? `<section class="bw-p bw-pad bw-who"><div class="bw-row"><h3>${ico('users', 21)}수급자 정보</h3><span class="bw-pill">총 ${show(people)}명</span></div><ol>${c.groups.map((g, i) => (g.fix || !g.count ? '' : `<li><div class="t"><i>${i + 1}</i><strong>${esc(d.type === 7 && !String(g.item).trim() ? `품목 미입력${g.label}` : g.label)}</strong><b>${show(g.count)}명</b></div><div><span>${g.period} ${g.freq || '–'}${D.stays(d.type) ? '일' : '회'}${g.familyHours != null ? ` (${g.familyHours}시간)` : ''} × ${g.span || '–'}${{ 월: '개월', 주: '주', 연: '년' }[g.period]}</span><span>본인부담 ${g.co ? `${g.co}%` : '면제'}</span></div><div><span>단가 ${g.unit ? won2(g.unit) : '미입력'}</span><span>급여비용 <b>${g.total ? won(g.total) : '–'}</b></span></div></li>`)).join('')}</ol></section>` : ''}`;
  }

  /* ---------- 전체 ---------- */
  const TIPS = [['기관 정보', '기관기호 11자리와 기관 유형을 먼저 확인하세요. 본예산은 새로 쓰고, 추경은 바로 앞에 확정한 예산을 불러와 씁니다.'], ['수급자와 세입', '등급이 같아도 본인부담률이 다르면 그룹을 나누세요. 3등급 일반 15%가 7명, 감경 9%가 3명이면 그룹이 두 개입니다.'], ['직원과 급여', '한 사람 급여와 근무량을 적고, 조건이 같은 사람 수를 넣으세요. 총시급 13,000원으로 월 60시간 일하면 한 사람에 월 78만 원입니다.'], ['운영비와 세출', '공공요금은 세부입력을 열어 전기·수도를 따로 적으세요. 전기요금이 달마다 7만 원이면 금액 7만 원, 횟수 12입니다.'], ['검토와 출력', '빨간 줄부터 확인하세요. 세입과 세출이 다르거나 인건비 비율이 모자라면 예산 조정 도우미에서 맞출 곳을 찾을 수 있습니다.']];
  const status = () => (E.dirty ? '저장하지 않은 내용이 있습니다' : E.saved ? `저장됨 · ${stamp(E.saved)}` : '아직 저장하지 않았습니다');
  const stamp = (t) => { const x = new Date(t); return Number.isNaN(x.getTime()) ? '' : `${x.getFullYear()}. ${x.getMonth() + 1}. ${x.getDate()}. ${x.toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' })}`; };
  const panels = { 0: basic, 1: income, 3: costs };
  function html() {
    if (E.screen === 'rates') return LTC.bwrite.rates(E.d);
    const d = E.d, c = E.c, s = E.step, tip = TIPS[s];
    return `<div class="bw-head"><div><h1>장기요양 예산서 작성</h1>${live('status', status(), 'p', 'bw-st')}</div><div class="bw-g">${btn('list', `${ico('open', 17)}불러오기`)}${btn('save', `${ico('save')}임시저장`)}</div></div>
      <div class="bw-steps">${STEPS.map((t, i) => `${i ? `<i${i <= s ? ' class="on"' : ''}></i>` : ''}<button type="button" class="${i === s ? 'on' : i < s ? 'past' : ''}" data-a="step:${i}"${i === s ? ' aria-current="step"' : ''}><b>${i < s ? ico('ok', 17) : i + 1}</b><span>${t}</span></button>`).join('')}</div>
      ${fold(`tip${s}`, `${ico('list', 17)}처음이라면 · ${tip[0]} 입력 예시`, `<p>${tip[1]}</p>`, 'bw-first')}
      <button type="button" class="bw-mini" data-a="side" aria-expanded="${E.side}">${live('mini', `차액 <b${c.balance < 0 ? ' class="neg"' : ''}>${won(c.balance)}</b>${c.denom > 0 && c.threshold > 0 ? `　인건비 <b>${c.ratio.toFixed(1)}%</b>` : ''}`)}<span class="link">${E.side ? '접기' : '요약'}</span></button>
      <div class="bw-lay${E.side ? ' open' : ''}"><div class="bw-p bw-form">${(panels[s] || LTC.bwrite.panels[s])(d, c)}
        <div class="bw-act">${s ? btn(`step:${s - 1}`, `${ico('left', 17)}이전 단계`) : d.revision ? btn('from:revision', `${ico('list', 17)}기준 예산서 변경`, 'link') : btn('demo', `${ico('list', 17)}예시로 채우기`, 'link')}${s < 4 ? btn(`step:${s + 1}`, `다음 단계 ${ico('go', 18)}`, 'bw-main') : btn('save', `${ico('save', 17)}예산서 저장`, 'bw-main')}</div></div>
        <aside class="bw-aside">${live('aside', aside(d, c), 'div', 'bw-stick')}</aside></div>`;
  }

  /* ---------- 고치기 ---------- */
  const at = (o, keys) => keys.reduce((a, k) => a[k], o);
  function edit(path, v) {
    const d = E.d, k = path.split('.'), i = Number(k[1]);
    if (k[0] === 'previous') { d.previous = Object.assign({}, d.previous, { [path.slice(9)]: v }); return; }
    if (path === 'year') { Object.assign(d, { year: v, yearSet: true, accident: null, pensionMin: null, pensionMax: null, ratioOverride: null }); if (d.type === 5 && v >= 2027) d.groups.forEach((g) => { g.tier = 0; }); return; }
    if (path === 'code') { d.code = String(v).replace(/\D/g, '').slice(0, 11); d.regime = D.regimeOf(d); return; }
    if (k[0] === 'groups') {
      const g = d.groups[i]; if (k[2] === 'fix') { g.fix[k[3]] = v; return; }
      const o = k[2] === 'tier' ? D.pickTier(d.type, g, v) : k[2] === 'period' ? D.pickPeriod(d.type, g, v) : { [k[2]]: v }, staff = D.sameHours(d, g, o); d.groups[i] = Object.assign({}, g, o); if (staff) d.staff = staff; return;
    }
    if (k[0] === 'staff') { LTC.bwrite.staffEdit(i, k.slice(2), v); return; }
    if (k[2] === 'cat') { const row = d[k[0]][i]; Object.assign(row, { cat: v, byPoint: false }); if (row.detailed) row.details = G.suggest(v); else delete row.details; return; }
    if (k.length === 1) { d[path] = v; return; }
    at(d, k.slice(0, -1))[k[k.length - 1]] = v;
  }
  const calc = () => { if (LTC.bwrite.fillNow) LTC.bwrite.fillNow(E.d); E.c = D.calculate(E.d); E.issues = new Map(D.issues(E.d, E.step).map((x) => [x.path, x.text])); E.shown.forEach((p) => { if (!E.issues.has(p)) E.shown.delete(p); }); };
  const root = () => document.getElementById('bw');
  const stash = () => { try { sessionStorage.setItem('ltc-bw', JSON.stringify({ d: E.d, ref: E.ref, step: E.step, dirty: E.dirty, saved: E.saved })); } catch (e) { /* 담지 못해도 화면은 그대로 쓴다 */ } };
  function paint(focus) {
    const el = root(); if (!el || !E.d) return; const was = focus || (document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.p : ''), y = window.scrollY, side = el.querySelector('.bw-stick') ? 1 : 0;
    el.innerHTML = html(); if (side) window.scrollTo(0, y); const n = was && el.querySelector(`[data-p="${CSS.escape(was)}"]`); if (n) n.focus({ preventScroll: true });
  }
  // 적는 동안에는 계산된 글만 바꿔 넣는다. 칸 구성이 달라지면 화면을 새로 그린다
  function refresh(now) {
    const el = root(), t = document.createElement('template'); t.innerHTML = html(); const next = t.content, keys = (r, a) => Array.from(r.querySelectorAll(`[${a}]`)).map((n) => n.getAttribute(a)).join('|');
    if (keys(el, 'data-p') !== keys(next, 'data-p') || keys(el, 'data-c') !== keys(next, 'data-c') || el.querySelectorAll('.bw-err').length !== next.querySelectorAll('.bw-err').length) { paint(now && now.dataset.p); const n = now && el.querySelector(`[data-p="${CSS.escape(now.dataset.p)}"]`); if (n && n.setSelectionRange && now.value !== undefined && n.type === 'text') { n.value = now.value; n.setSelectionRange(n.value.length, n.value.length); } return; }
    const live2 = next.querySelectorAll('[data-c]'); el.querySelectorAll('[data-c]').forEach((n, i) => { if (n.innerHTML !== live2[i].innerHTML) n.innerHTML = live2[i].innerHTML; if (n.className !== live2[i].className) n.className = live2[i].className; });
    const in2 = next.querySelectorAll('[data-p]'); el.querySelectorAll('[data-p]').forEach((n, i) => { if (n === now) return; if (n.type === 'checkbox') n.checked = in2[i].checked; else if (n.value !== in2[i].value) n.value = in2[i].value; });
  }
  const touched = () => { E.dirty = true; stash(); };
  function change(path, v, el, whole) { edit(path, v); touched(); calc(); if (whole) paint(path); else refresh(el); }

  app.addEventListener('focusin', (e) => { if (e.target.dataset && e.target.dataset.t === 'n') e.target.select(); });
  app.addEventListener('input', (e) => {
    const n = e.target; if (!n.dataset || !n.dataset.p || !E.d || !n.closest('#bw') || n.dataset.t === 'v' || n.dataset.t === 'b') return;
    if (n.dataset.t === 's') { change(n.dataset.p, n.dataset.p === 'code' ? (n.value = n.value.replace(/\D/g, '').slice(0, 11)) : n.value, n); return; }
    const dec = Number(n.dataset.dec), s = n.value.replace(/[,\s원]/g, ''), ok = /^\d*\.?\d*$/.test(s) && (dec || !s.includes('.')) && (s.split('.')[1] || '').length <= dec && Number(s) <= Number(n.dataset.max);
    if (!ok) { n.value = n.dataset.was === undefined ? '' : n.dataset.was; return; } n.dataset.was = n.value; change(n.dataset.p, Number(s) || 0, n);
  });
  app.addEventListener('change', (e) => {
    const n = e.target; if (!n.dataset || !n.dataset.p || !E.d || !n.closest('#bw')) return; const t = n.dataset.t;
    if (t === 'b') change(n.dataset.p, n.checked, n, true);
    else if (t === 'v') { const v = JSON.parse(n.value), p = n.dataset.p; if (p === 'kind') { LTC.bwrite.kind(v); return; } const m = /^(income|cost)\.(\d+)\.cat$/.exec(p), row = m && E.d[m[1]][Number(m[2])]; if (row && (row.details || []).some((x) => x.price || (x.custom && String(x.name).trim()))) { LTC.ui.ask('과목을 바꾸면 이 항목의 세부입력 내역이 지워집니다. 바꿀까요?').then((yes) => { if (yes) change(p, v, null, true); else paint(); }); return; } change(p, v, n, true); }
    else if (t === 'n') { delete n.dataset.was; const dec = Number(n.dataset.dec), v = Number(n.value.replace(/,/g, '')) || 0; n.value = v ? show(v, dec) : ''; }
  });
  app.addEventListener('toggle', (e) => { const k = e.target.dataset && e.target.dataset.d; if (k) { if (e.target.open) E.view.det.add(k); else E.view.det.delete(k); } }, true);

  /* 다음 단계로 갈 때 빠진 칸이 있으면 창으로 알려 준다. 누르면 그 칸으로 간다 */
  function step(to) {
    if (to > E.step) for (let s = E.step; s < to; s += 1) { const l = D.issues(E.d, s); if (l.length) { E.step = s; calc(); l.forEach((x) => E.shown.add(x.path)); if (s === 2) { const p = /^staff\.(\d+)/.exec(l[0].path); if (p) E.view.open = Number(p[1]); } paint(); missing(l); return; } }
    E.step = to; E.shown.clear(); calc(); stash(); paint(); const n = root(); if (n) window.scrollTo(0, 0);
  }
  function missing(list) {
    K.win(`입력이 필요한 항목 ${list.length}개`, `<p class="hint">줄을 누르면 그 칸으로 갑니다.</p><div class="bw-miss">${list.map((x) => `<button type="button" data-miss="${esc(x.path)}"><b>${esc([x.section, x.title].filter(Boolean).join(' · '))}</b><span>${esc(x.text)}</span>${ico('right', 15)}</button>`).join('')}</div>`, '', (form, el, dlg) => { form.addEventListener('click', (e) => { const b = e.target.closest('[data-miss]'); if (b) { dlg.close(); reach(b.dataset.miss); } }); });
  }
  function reach(path) {
    const m = /^staff\.(\d+)/.exec(path || ''); if (m && E.view.open !== Number(m[1])) { E.view.open = Number(m[1]); paint(); }
    const n = root().querySelector(`[data-at="${CSS.escape(path || '')}"]`) || root().querySelector(`[data-p="${CSS.escape(path || '')}"]`); if (!n) return; const f = n.closest('details'); if (f) f.open = true; n.scrollIntoView({ block: 'center' }); const i = n.matches('[data-p]') ? n : n.querySelector('[data-p]'); if (i) i.focus({ preventScroll: true });
  }
  const jump = (s, path) => { E.step = s; E.shown.clear(); calc(); stash(); paint(); window.scrollTo(0, 0); if (path) reach(path); };

  /* ---------- 단추 ---------- */
  const redo = () => { touched(); calc(); paint(); };
  const row = (arg) => { const [side, i] = arg.split('.'); return E.d[side][Number(i)]; };
  const ACT = {
    step: (a) => step(Number(a)), side: () => { E.side = !E.side; paint(); },
    type: async (a) => { const t = Number(a), d = E.d; if (t === d.type) return; if (!D.empty(d) && !(await LTC.ui.ask('기관 유형을 바꾸면 적어 둔 수급자·인력·세입·세출이 지워집니다. 바꿀까요?'))) return; E.d = Object.assign(D.blank(d.year, t), { name: d.name, code: d.code, regime: d.regime, kind: d.kind, round: d.round, reason: d.reason }); E.view.open = 0; redo(); },
    gadd: () => { E.d.groups.push(D.newGroup(E.d.type)); redo(); }, gcopy: (a) => { E.d.groups.push(D.clone(E.d.groups[Number(a)])); redo(); }, gdel: (a) => { E.d.groups.splice(Number(a), 1); redo(); }, gnew: (a) => { E.d.groups[Number(a)] = D.newGroup(E.d.type); redo(); },
    ladd: (a) => { const k = a.indexOf('.'), side = a.slice(0, k), cat = a.slice(k + 1); if (cat === '가산금수입' && LTC.bwrite.addNow && !E.d.income.some((r) => D.isAutoAdd(E.d, r)) && LTC.bwrite.addNow(E.d)) { redo(); toast('최근 달 가산금으로 채웠습니다.'); return; } E.d[side].push(D.newLine(cat, 0, ['임차료', '차량비', '수용비 및 수수료', '공공요금 및 제세공과금'].includes(cat) ? 12 : 1)); redo(); const n = root().querySelector(`[data-p="${side}.${E.d[side].length - 1}.price"]`); if (n) { n.closest('.bw-b').scrollIntoView({ block: 'nearest' }); n.focus({ preventScroll: true }); } },
    ldel: (a) => { const [side, i] = a.split('.'); E.d[side].splice(Number(i), 1); redo(); },
    mode: (a) => { const r = row(a), on = a.endsWith('.1'); r.detailed = on; if (on && !r.details) r.details = G.suggest(r.cat); redo(); },
    dadd: (a) => { const r = row(a); r.details = (r.details || []).concat({ name: '', custom: true, price: 0, qty: 1, times: 1 }); redo(); const n = root().querySelector(`[data-p="${a}details.${r.details.length - 1}.name"]`); if (n) n.focus(); },
    ddel: (a) => { row(a).details.splice(Number(a.split('.')[2]), 1); redo(); },
    demo: async () => { if (!D.empty(E.d) && !(await LTC.ui.ask('지금 적은 내용을 예시로 바꿀까요?'))) return; const d = E.d, n = D.demo(d); E.d = Object.assign(n, { name: d.name || n.name, code: d.code || n.code }); redo(); toast('가상의 예시로 채웠습니다. 실제 내용으로 바꿔 쓰세요.'); },
  };
  app.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (!b || b.disabled || b.closest('dialog')) return; const s = b.dataset.a, k = s.indexOf(':'), name = k < 0 ? s : s.slice(0, k), fn = ACT[name]; if (fn) { e.preventDefault(); fn(k < 0 ? '' : s.slice(k + 1), b); } });

  function open(d, o) { const x = o || {}; Object.assign(E, { d: D.clone(d), ref: x.ref || null, step: x.step || 0, dirty: !!x.dirty, saved: x.saved || '', view: { open: 0, det: new Set() }, adj: {}, side: false }); E.shown.clear(); calc(); stash(); }
  function restore() { if (E.d) return; try { const s = JSON.parse(sessionStorage.getItem('ltc-bw') || 'null'); if (s && s.d && Array.isArray(s.d.groups)) open(s.d, s); } catch (e) { sessionStorage.removeItem('ltc-bw'); } }
  function close() { E.d = null; E.ref = null; E.dirty = false; try { sessionStorage.removeItem('ltc-bw'); } catch (e) { /* 지울 것이 없다 */ } }

  LTC.bwrite = { E, ACT, STEPS, panels: {}, show, ico, art, num, txt, sel, chk, fld, btn, live, fold, note, heading, head, more, ours, autoGuide, insTable, stamp, html, calc, paint, redo, touched, stash, change, jump, reach, open, restore, close, view: () => { calc(); return html(); } };
})();
