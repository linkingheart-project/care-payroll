/* 직원이 알림톡으로 받은 근로계약서: 화면에 보여 주고, PDF로 저장할 A4 그림을 그린다.
   조항의 글은 프로그램 안의 계약서(pages/labor.js)와 같아야 한다. 한쪽을 고치면 다른 쪽도 고친다 */
(() => {
  const won = (n) => Number(n || 0).toLocaleString('ko-KR') + '원';
  const B = (v) => v || '–';

  /* 계약서 내용 → 조항 목록 [번호, 제목, 줄들]. 줄: ['p', 글] ['note', 글] ['li', 번호, 글] ['kv', [[이름, 값]]] ['table', 급여표] ['ins', [[이름, 가입]]] */
  function blocksOf(d) {
    const ins = d.ins || {};
    return [
      ['1', '근로개시일', [['p', `${B(d.start)}부터 (기한이 없는 근로계약)`]]],
      ['2', '근무장소', [['p', `${d.org} 내, 수급자 자택 및 기타 협의된 장소`],
        ['note', '사업주가 지정하는 장소. 업무상 필요한 경우 사업주가 근로자와 협의하여 근무장소를 변경할 수 있다.']]],
      ['3', '근무직종 및 업무 내용', [['li', '1', `직종 : ${d.job}`],
        ['li', '2', `업무내용 : 노인복지법 및 노인장기요양보험법 등에서 정한 ${d.caregiver ? '장기요양요원의 업무 중 요양보호사 업무' : d.job + ' 업무'} 및 대표자가 지정한 업무`]]],
      ['4', '근로시간 및 휴게시간', [['li', '1', '근무형태, 근무시간, 휴게시간은 다음과 같다.'],
        ['kv', [['근무형태', `정규직(${d.form})`], ['근무시간', d.caregiver ? '수급자 계약 시간에 따른 근무' : '근무 일정표에 따른 근무'], ['휴게시간', '4시간 근무 시 30분, 8시간 근무 시 1시간을 원칙으로 한다.']]],
        ['li', '2', '방문 요양보호사의 경우 근무 일정표에 따른다.'],
        ['li', '3', '1주간의 근로시간은 휴게시간을 제외하고 40시간을 초과할 수 없다. 단, 당사자 간의 합의에 따라 1주 12시간을 한도로 근무시간을 연장할 수 있다.']]],
      ['5', '근무일 및 휴일', [['li', '1', `근무일 : ${d.workdays}`], ['li', '2', '휴일 : 매주 1회의 유급휴가를 부여한다.'],
        ['kv', [['①', '주휴일(매주 일요일)'], ['②', '근로자의 날(5.1.)'], ['③', '근로기준법 시행령 제30조 제2항에서 정하고 있는 공휴일 및 대체공휴일']]],
        ['note', '위 휴일에는 근무하지 않음을 원칙으로 하나, 불가피한 사유로 수급자(보호자) 요청이 있을 시 근무할 수 있다.']]],
      ['6', '임금', [['li', '1', `급여적용기간 : ${B(d.from)}부터 ${B(d.to)}까지`], ['li', '2', `급여항목 : ${d.form}`]]
        .concat((d.wages || []).map((w) => ['table', w]), [
          ['note', '식대가 법정 비과세 범위(20만원)를 넘으면 넘는 금액은 기타수당으로 지급한다.'],
          ['li', '3', '연장, 야간, 휴일근로를 한 경우에는 해당 시간에 대해 근로기준법 제56조에 따라 가산수당을 지급한다.'],
          ['li', '4', `임금지급일 : 급여는 매월 1일부터 말일까지 정산하여 ${d.payday}에 지급한다. (휴일의 경우는 전일 또는 익일 지급)`],
          ['li', '5', '임금지급방법 : 계좌이체(등록된 본인의 예금계좌로 입금)로 지급한다.'],
          ['kv', [['은행', B(d.bank)], ['계좌번호', B(d.account)], ['예금주', d.name]]]], d.quit ? [['li', '6', `퇴직 시 지급일 : 근로자가 퇴직하면 퇴직한 달의 급여와 퇴직금(지급 대상자에 한함)은 그달 급여의 임금지급일(${d.payday})에 지급한다. 이날이 퇴직일부터 14일을 넘으면 근로기준법 제36조 단서와 근로자퇴직급여보장법 제9조제1항 단서에 따라 지급기일을 이날까지 연장하기로 당사자가 합의한다.`]] : [])],
      ['7', '연차유급휴가', [
        ['li', '1', '1년간 80퍼센트 이상 출근한 경우 15일의 유급휴가를 부여한다. 계속하여 근로한 기간이 1년 미만인 경우 또는 1년간 80퍼센트 미만 출근한 경우에는 1개월 개근 시 1일의 유급휴가를 부여한다.'],
        ['li', '2', '사용자는 근로자가 청구한 시기에 휴가를 주어야 한다. 다만, 청구한 시기에 휴가를 주는 것이 시설 운영에 막대한 지장이 있는 경우에는 그 시기를 변경할 수 있다.'],
        ['li', '3', '기타 사항은 근로기준법 및 취업규칙 등에서 정하는 바에 따른다.']]],
      ['8', '사회보험 적용 및 신고', [['p', '사업주는 근로자에 대하여 관계법령에 따라 사회보험을 신고한다.'],
        ['ins', [['고용보험', !!ins.ei], ['산재보험', !!ins.wc], ['국민연금', !!ins.np], ['건강보험', !!ins.hi]]]]],
      ['9', '퇴직급여', [['li', '1', `퇴직급여제도의 종류 : ${d.retire}`],
        ['li', '2', '사업주는 계속근로기간이 1년 이상, 1주간 평균 15시간 이상 근무한 자가 퇴직하는 경우 그 지급 사유가 발생한 날로부터 14일 이내에 퇴직급여를 지급하여야 한다.' + (d.quit ? ' 다만, 지급일을 제6조에서 합의한 경우에는 그에 따른다.' : '')],
        ['li', '3', '근로자가 퇴직금을 받을 권리는 3년간 보장된다.'], ['li', '4', '퇴직금과 관련한 그 외 구체적인 사항은 근로자퇴직급여보장법이 정한 바에 따른다.']]],
      ['10', '근로계약 해지 및 해고의 제한', [['p', '수급자의 사망, 시설입소 등의 사유 또는 보호자의 근무자 교체 요청 시 근로계약은 종료된 것으로 본다. 단체협약, 취업규칙, 근로기준법 등 노동관계법령에 따른다.']]],
      ['11', '근로계약서 교부', [['p', '근로계약서 1부를 각각 작성하여 보관하도록 한다.']]],
      ['12', '기타', [['p', '이 계약서에 명시되지 않은 사항은 단체협약, 취업규칙, 근로기준법 등 노동관계법령에 따르며, 사업주는 근로자의 권리와 의무를 명확히 설명해야 한다.']]],
    ];
  }
  const INTRO = '위 사업주(사업주의 위임을 받은 사용자 포함)와 근로자는 다음과 같이 근로계약을 체결한다.';
  const ownerRows = (d) => [['기관명', B(d.org)], ['주소', B(d.address)], ['연락처', B(d.tel)], ['대표자', B(d.owner)]];
  const workerRows = (d) => [['생년월일', B(d.birth)], ['주소', B(d.home)], ['연락처', B(d.phone)], ['성명', d.name]];
  const SIGN = '(서명 또는 인)';

  /* ---------- 화면 ---------- */
  /* sign: 근로자가 서명했으면 {img, date}. 근로계약일은 근로 시작일이고, 서명 아래의 서명일도 근로계약일로 적는다 (실제 서명한 때는 기록으로만 둔다) */
  function show(box, d, seal, sign) {
    const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
    box.textContent = '';
    const top = el('section', 'card');
    const head = el('div', 's-head');
    head.append(el('p', 's-org', '재가장기요양기관용'), el('h1', '', '표준근로계약서'));
    const who = el('dl', 'c-kv');
    [['사업주', B(d.org)], ['근로자', d.name]].forEach(([k, v]) => { const r = el('div'); r.append(el('dt', '', k), el('dd', '', v)); who.append(r); });
    head.append(who, el('p', 'c-note', INTRO));
    top.append(head);
    box.append(top);
    const kv = (list) => { const dl = el('dl', 'c-kv'); list.forEach(([k, v]) => { const r = el('div'); r.append(el('dt', '', k), el('dd', '', v)); dl.append(r); }); return dl; };
    blocksOf(d).forEach(([no, title, lines]) => {
      const sec = el('section', 'card s-sec etc'), bar = el('div', 's-bar');
      bar.append(el('h2', '', `제${no}조 ${title}`));
      const body = el('div', 'c-body');
      lines.forEach((x) => {
        if (x[0] === 'p') body.append(el('p', '', x[1]));
        if (x[0] === 'note') body.append(el('p', 'c-note', x[1]));
        if (x[0] === 'li') { const p = el('p', 'c-li'); p.append(el('span', '', x[1] + ')'), el('span', '', x[2])); body.append(p); }
        if (x[0] === 'kv') body.append(kv(x[1]));
        if (x[0] === 'ins') { const c = el('div', 's-chips'); x[1].forEach(([k, on]) => c.append(el('span', on ? '' : 'off', (on ? '✔ ' : '') + k + (on ? '' : ' 미가입')))); body.append(c); }
        if (x[0] === 'table') {
          const w = x[1], t = el('div', 'c-table');
          t.append(el('p', 'c-cap', w.label));
          w.rows.forEach(([k, v]) => { const r = el('div', 's-row'); r.append(el('div', 'l', k), el('div', 'a', won(v))); t.append(r); });
          const sum = el('div', 's-row sum'); sum.append(el('div', 'l', `${w.unit} 합계`), el('div', 'a', won(w.amount))); t.append(sum);
          (w.after || []).forEach(([k, v]) => { const r = el('div', 's-row'); r.append(el('div', 'l', k), el('div', 'a', won(v))); t.append(r); });
          body.append(t);
        }
      });
      sec.append(bar, body);
      box.append(sec);
    });
    const end = el('section', 'card'), eb = el('div', 'c-body');
    eb.append(el('p', 'c-date', `근로계약일  ${B(d.signed)}`));
    [['사업주', ownerRows(d), seal], ['근로자', workerRows(d), null]].forEach(([name, rows, mark], n) => {
      eb.append(el('p', 'c-cap', name), kv(rows));
      const s = el('p', 'c-sign', SIGN);
      if (mark) { const c = el('canvas'); c.width = c.height = 120; c.getContext('2d').drawImage(mark, 0, 0, 120, 120); s.append(c); }
      if (n && sign && sign.img) { const c = el('canvas', 'c-sig'); c.width = sign.img.width; c.height = sign.img.height; c.getContext('2d').drawImage(sign.img, 0, 0); s.textContent = ''; s.append(c); }
      eb.append(s);
      if (n && sign) eb.append(el('p', 'c-when', `서명일  ${B(d.signed)}`));
    });
    end.append(eb);
    box.append(end);
    box.hidden = false;
  }

  /* ---------- PDF로 저장할 그림: A4 여러 장 ---------- */
  function pages(d, seal, sign) {
    const W = 1240, H = 1754, M = 84, IN = W - M * 2, TW = 190, BX = M + TW + 22, BW = W - M - BX;
    const F = '"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif', INK = '#17304e', SOFT = '#5b6f84', LINE = '#d9e2ec';
    const out = [];
    let g, y;
    const font = (px, bold) => `${bold ? '700' : '400'} ${px}px ${F}`;
    const page = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.textBaseline = 'middle'; out.push(c); y = M; };
    const need = (h) => { if (y + h > H - M) page(); };
    const wrap = (t, max, px, bold) => {
      g.font = font(px, bold);
      const lines = [];
      let s = '';
      for (const ch of String(t)) {
        if (s && g.measureText(s + ch).width > max) {
          const k = s.lastIndexOf(' ');
          if (ch !== ' ' && k > s.length * 0.5) { lines.push(s.slice(0, k)); s = s.slice(k + 1) + ch; } else { lines.push(s.trimEnd()); s = ch === ' ' ? '' : ch; }
        } else s += ch;
      }
      if (s) lines.push(s);
      return lines.length ? lines : [''];
    };
    const one = (t, x, yy, px, o = {}) => { g.font = font(px, o.bold); g.fillStyle = o.color || INK; g.textAlign = o.align || 'left'; g.fillText(t, x, yy); };
    const put = (t, x, max, px, o = {}) => { const lh = Math.round(px * 1.62); wrap(t, max, px, o.bold).forEach((ln) => { need(lh); one(ln, x, y + lh / 2, px, o); y += lh; }); };
    const rule = (x, w, color = LINE, h = 1) => { g.fillStyle = color; g.fillRect(x, y, w, h); };

    page();
    one('표준근로계약서', W / 2, y + 28, 44, { bold: true, align: 'center' }); y += 66;
    one('재가장기요양기관용', W / 2, y + 12, 20, { color: SOFT, align: 'center' }); y += 38;
    rule(M, IN, INK, 3); y += 20;
    const half = (IN - 20) / 2;
    [['사업주', B(d.org)], ['근로자', d.name]].forEach(([k, v], i) => {
      const x = M + i * (half + 20);
      g.fillStyle = '#eef3f8'; g.fillRect(x, y, half, 56);
      one(k, x + 18, y + 28, 19, { color: SOFT }); one(wrap(v, half - 130, 24, true)[0], x + 110, y + 28, 24, { bold: true });
    });
    y += 74;
    put(INTRO, M, IN, 20); y += 12;

    blocksOf(d).forEach(([no, title, lines]) => {
      need(70);
      rule(M, IN); y += 14;
      const top = y, onPage = out.length;
      lines.forEach((x) => {
        if (x[0] === 'p') put(x[1], BX, BW, 20);
        if (x[0] === 'note') put(x[1], BX, BW, 17, { color: SOFT });
        if (x[0] === 'li') { need(32); one(x[1] + ')', BX, y + 16, 20, { color: SOFT }); put(x[2], BX + 34, BW - 34, 20); }
        if (x[0] === 'kv') x[1].forEach(([k, v]) => { const wide = k.length > 1 ? 118 : 34; need(30); one(k, BX + 34, y + 15, 18, { color: SOFT }); put(v, BX + 34 + wide, BW - 34 - wide, 19); });
        if (x[0] === 'ins') {
          need(46); y += 6;
          x[1].forEach(([k, on], i) => {
            const bx = BX + i * 190;
            g.strokeStyle = INK; g.lineWidth = 2; g.strokeRect(bx, y + 6, 22, 22);
            if (on) { g.beginPath(); g.moveTo(bx + 4, y + 17); g.lineTo(bx + 10, y + 23); g.lineTo(bx + 19, y + 10); g.lineWidth = 3; g.stroke(); }
            one(k, bx + 32, y + 17, 20, { bold: on });
          });
          y += 40;
        }
        if (x[0] === 'table') {
          const w = x[1], tx = BX + 34, tw = BW - 34;
          need(40 + (w.rows.length + 1 + (w.after || []).length) * 36 + 16);
          y += 6;
          g.fillStyle = '#e6f0fa'; g.fillRect(tx, y, tw, 38); one(w.label, tx + 14, y + 19, 19, { bold: true }); y += 38;
          w.rows.forEach(([k, v]) => { one(k, tx + 14, y + 18, 19); one(won(v), tx + tw - 14, y + 18, 19, { align: 'right' }); y += 36; rule(tx, tw); });
          rule(tx, tw, INK, 2); one(`${w.unit} 합계`, tx + 14, y + 20, 19, { bold: true }); one(won(w.amount), tx + tw - 14, y + 20, 20, { bold: true, align: 'right' }); y += 46;
          (w.after || []).forEach(([k, v]) => { one(k, tx + 14, y + 18, 19); one(won(v), tx + tw - 14, y + 18, 19, { align: 'right' }); y += 36; rule(tx, tw); });
        }
      });
      // 조 번호와 제목은 그 조가 시작한 쪽의 왼쪽에 적는다
      const c = out[onPage - 1].getContext('2d'), keep = g;
      g = c; g.textBaseline = 'middle';
      one(`제${no}조`, M + 4, top + 12, 16, { color: SOFT });
      wrap(title, TW - 8, 19, true).forEach((ln, i) => one(ln, M + 4, top + 40 + i * 28, 19, { bold: true }));
      g = keep;
      if (out.length === onPage) y = Math.max(y, top + 40 + wrap(title, TW - 8, 19, true).length * 28);
      y += 12;
    });

    // 서명란은 한 덩어리로 둔다
    const colW = (IN - 24) / 2, vw = colW - 150;
    const cols = [ownerRows(d), workerRows(d)].map((rows) => rows.map(([k, v], i) => [k, wrap(v, i === 3 ? vw - 170 : vw, i === 3 ? 23 : 19, i === 3)]));
    const hOf = (rows) => rows.reduce((a, [, ls], i) => a + Math.max(1, ls.length) * 30 + (i === 3 ? 30 : 16), 0);
    const boxH = 44 + Math.max(hOf(cols[0]), hOf(cols[1])) + 16 + (sign ? 30 : 0);
    need(100 + boxH);
    rule(M, IN); y += 34;
    one(`근로계약일   ${B(d.signed)}`, W / 2, y + 14, 25, { bold: true, align: 'center' }); y += 52;
    cols.forEach((rows, n) => {
      const x = M + n * (colW + 24);
      let yy = y;
      g.strokeStyle = '#c3ced9'; g.lineWidth = 1; g.strokeRect(x + 0.5, yy + 0.5, colW, boxH);
      g.fillStyle = INK; g.fillRect(x, yy, colW, 44); one(n ? '근로자' : '사업주', x + 18, yy + 22, 20, { bold: true, color: '#fff' }); yy += 44 + 8;
      rows.forEach(([k, ls], i) => {
        const last = i === 3, h = Math.max(1, ls.length) * 30 + (last ? 30 : 16);
        one(k, x + 18, yy + (last ? 30 : 23), 18, { color: SOFT });
        ls.forEach((ln, j) => one(ln, x + 130, yy + (last ? 30 : 23) + j * 30, last ? 23 : 19, { bold: last }));
        if (last) {
          one(SIGN, x + colW - 18, yy + 30, 17, { color: SOFT, align: 'right' });
          if (sign && n) one(`서명일  ${B(d.signed)}`, x + colW - 18, yy + h + 12, 16, { color: SOFT, align: 'right' });
          if (sign && sign.img && n) { const k = Math.min(190 / sign.img.width, 54 / sign.img.height), sw = sign.img.width * k, sh = sign.img.height * k; g.drawImage(sign.img, x + colW - 14 - sw, yy + 28 - sh / 2, sw, sh); }
          if (seal && !n) { const S = 104, sw = S * Math.min(1, seal.width / seal.height), sh = S * Math.min(1, seal.height / seal.width); g.save(); g.globalCompositeOperation = 'multiply'; g.drawImage(seal, x + colW - 18 - sw * 0.85, yy + 30 - sh / 2, sw, sh); g.restore(); }
        } else { g.fillStyle = LINE; g.fillRect(x + 18, yy + h - 1, colW - 36, 1); }
        yy += h;
      });
    });
    y += boxH;
    return out;
  }

  window.LaborView = { blocksOf, show, pages };
})();
