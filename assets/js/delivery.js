(() => {
  const enc = new TextEncoder();
  function birth6(month, day) {
    const iso = month+'-'+String(day||'').padStart(2,'0');
    if (!/^\d{4}-\d\d-\d\d$/.test(iso) || !Number.isFinite(Date.parse(iso)) || new Date(iso).toISOString().slice(0,10)!==iso) return '';
    return iso.slice(2).replaceAll('-','');
  }
  async function proofOf(name, birth) {
    if(!name.trim() || !/^\d{6}$/.test(birth)) throw Error('이름과 생년월일 6자리를 확인하세요.');
    const raw=enc.encode(name.normalize('NFC').replace(/\s/g,'')+'|'+birth);
    return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),b=>b.toString(16).padStart(2,'0')).join('');
  }
  const maskPhone = (to) => (/^010\d{8}$/.test(to || '') ? '010-****-' + to.slice(-4) : '');
  /* 일괄 발송 대상. pays: 그달 급여 줄, staff: 지금 직원 정보, log: 그달 발송 기록 {직원 id: {state, at, group}}
     status: ready 보낼 수 있음, sent 이미 접수함, check 접수 여부를 확인해야 함, fix 직원 정보를 고쳐야 함 */
  function slipTargets(pays, staff, log) {
    const rows = pays.filter((p) => p.gross > 0).map((p) => {
      const cur = staff.find((s) => s.id === p.staff.id), to = cur ? cur.slipPhone || '' : '';
      const birth = cur ? birth6(cur.birth, cur.birthDay) : '', done = (log || {})[p.staff.id];
      const reason = !cur ? '직원 정보가 지워졌습니다' : cur.name !== p.staff.name ? '마감한 뒤 이름이 바뀌었습니다'
        : !/^010\d{8}$/.test(to) ? '휴대전화 미등록' : !birth ? '생년월일 미등록' : '';
      const status = done && done.state === 'ok' ? 'sent' : done && done.state === 'check' ? 'check' : reason ? 'fix' : 'ready';
      return { id: p.staff.id, name: p.staff.name, to, phone: maskPhone(to), birth, gross: p.gross, net: p.net, status, reason: status === 'fix' ? reason : '', at: done ? done.at || '' : '', same: 0,
        again: (status === 'sent' || status === 'check') && !reason }; // 이미 접수한 직원 가운데 다시 보낼 수 있는 사람
    }).sort((a, b) => a.name.trim().localeCompare(b.name.trim(), 'ko', { numeric: true }));
    const count = {};
    rows.forEach((r) => { if (r.to) count[r.to] = (count[r.to] || 0) + 1; });
    rows.forEach((r) => { r.same = r.to ? count[r.to] : 0; });
    return rows;
  }
  // 한 번에 보낼 사람: ids를 주면 그중 보낼 수 있는 사람만, 없으면 보낼 수 있는 모든 사람
  const slipPick = (rows, ids, again) => rows.filter((r) => (again ? r.again : r.status === 'ready') && (!ids || ids.includes(r.id)));
  /* 솔라피가 알려 준 한 접수 건의 메시지들 [{type, status, code, reason}] → 전달 결과 {s: ok 전달됨 | wait 전달 중 | fail 실패, via, why}.
     알림톡이 실패해 문자로 대신 갔으면 문자 쪽 결과를 본다 */
  function resultOf(list) {
    const ms = Array.isArray(list) ? list : [];
    if (!ms.length) return null;
    const via = (m) => (m.type === 'ATA' ? '알림톡' : /^(SMS|LMS|MMS)$/.test(m.type) ? '문자' : String(m.type || ''));
    const ok = ms.find((m) => m.code === '4000');
    if (ok) return { s: 'ok', via: via(ok), why: '' };
    if (ms.some((m) => m.status !== 'COMPLETE' || m.code === '2000' || m.code === '3000')) return { s: 'wait', via: '', why: '' };
    const bad = ms.find((m) => m.type === 'ATA') || ms[0];
    return { s: 'fail', via: via(bad), why: String(bad.reason || '사유 없음').slice(0, 60) + (bad.code ? ` (${bad.code})` : '') };
  }
  const resultLabel = (r) => (!r ? '' : r.s === 'none' ? `전달 결과 확인 못함 (${r.why})` : r.s === 'ok' ? `전달됨 (${r.via})` : r.s === 'wait' ? '전달 중' : `전달 실패: ${r.why}`);
  const SLIP_COST = 14.3; // 알림톡 1건 값(원, 부가세 포함). 문자로 대체되면 달라진다
  if(typeof module !== 'undefined' && module.exports) {module.exports={birth6,proofOf,slipTargets,slipPick,maskPhone,SLIP_COST,resultOf,resultLabel}; return;}
  const $ = s => document.querySelector(s);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const num = (n) => Number(n || 0).toLocaleString('ko-KR');
  /* 예전에 글로 보낸 명세서를 항목별 자료로 바꾼다. 모양이 다르면 null (그때는 글 그대로 보여 준다) */
  function fromText(text) {
    const L = String(text).split('\n').map((x) => x.replace(/\s+$/, ''));
    const n = (t) => Number(String(t || '').replace(/[^0-9-]/g, ''));
    const after = (label) => { const i = L.indexOf(label); return i < 0 ? '' : (L[i + 1] || ''); };
    const table = (head, end) => {
      const i = L.findIndex((x) => x.startsWith(head + '\t'));
      if (i < 0) return null;
      const rows = [];
      let total = null;
      for (let k = i + 1; k < L.length && L[k]; k++) {
        const c = L[k].split('\t');
        if (end && c[0] === end) { total = n(c[c.length - 1]); break; }
        rows.push(c);
      }
      return { rows, total };
    };
    const pay = table('지급 항목', '지급총액'), ded = table('공제 항목', '공제총액'), svc = table('서비스별 기본급');
    const name = after('성명'), net = after('실수령액');
    if (!pay || !ded || pay.total === null || ded.total === null || !name || !net || !pay.rows.every((r) => r.length === 3)) return null;
    const sp = (L.find((x) => x.startsWith('연장근로')) || '').match(/(연장근로|야간근로|휴일근로)\s*([0-9.]+시간)/g) || [];
    return {
      v: 1, title: L[0], org: (L[1] || '').replace(/\s*금액 고치기$/, ''), name, job: after('직종'), payday: after('지급일'),
      hours: after('근무시간'), join: after('입사일'), special: sp.map((x) => x.split(/\s+/)),
      pay: pay.rows.map((r) => [r[0], r[1], n(r[2])]), gross: pay.total,
      ded: ded.rows.map((r) => [r[0], n(r[r.length - 1])]), deducted: ded.total, net: n(net),
      services: svc ? svc.rows.filter((r) => r.length === 3).map((r) => [r[0], r[1], n(r[2])]) : [],
      note: (L.find((x) => x.startsWith('과세 대상')) || '') + ' 금액 단위는 원입니다.',
    };
  }
  /* ---------- PDF 저장 ----------
     명세서를 A4 한 장 그림으로 그린 뒤 PDF 파일로 싼다. 인쇄 기능이 없는 카카오톡 화면에서도 되게 하려는 것이다 */
  let shown = null, shownText = '', carry = '';
  let signed = null, canSign = false; // 근로계약서: 근로자 서명 {sig, at}, 서명할 수 있는 상태인지
  // 서명한 날짜(한국 시각)
  const dayOf = (at) => { const d = new Date(Number(at) + 9 * 3600000); return `${d.getUTCFullYear()}년 ${String(d.getUTCMonth() + 1).padStart(2, '0')}월 ${String(d.getUTCDate()).padStart(2, '0')}일`; };
  const signInfo = async () => (signed ? { img: await bitmapOf(signed.sig), date: dayOf(signed.at) } : null);
  async function paintContract() {
    window.LaborView.show($('#slip'), shown.d, await sealOf(shown), await signInfo());
    const b = $('#sign'); if (b) b.hidden = !!signed || !canSign;
  }
  function drawSlip(d, text, seal) {
    const W = 1240, M = 80, IN = W - M * 2, F = '"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR",sans-serif';
    const c = document.createElement('canvas'), g = c.getContext('2d');
    const plan = []; // 그릴 일을 먼저 모아 높이를 잰 뒤 한 번에 그린다
    let y = M;
    const font = (px, bold) => `${bold ? '700' : '400'} ${px}px ${F}`;
    const fit = (t, max, px, bold) => { let p = px; g.font = font(p, bold); while (p > 15 && g.measureText(t).width > max) { p -= 1; g.font = font(p, bold); } let s = String(t); while (s.length > 1 && g.measureText(s).width > max) s = s.slice(0, -2) + '…'; return [s, p]; };
    const text_ = (t, x, yy, px, o = {}) => plan.push(() => { const [s, p] = fit(t, o.max || IN, px, o.bold); g.font = font(p, o.bold); g.fillStyle = o.color || '#17304e'; g.textAlign = o.align || 'left'; g.textBaseline = 'middle'; g.fillText(s, x, yy); });
    const rect = (x, yy, w, h, color) => plan.push(() => { g.fillStyle = color; g.fillRect(x, yy, w, h); });
    const line = (yy, color = '#d9e2ec', h = 1) => rect(M, yy, IN, h, color);
    if (!d) {
      String(text).split('\n').forEach((t) => { text_(t.replace(/\t/g, '   '), M, y + 16, 22); y += 36; });
    } else {
      text_(d.org || '', M, y + 12, 22, { color: '#5b6f84' }); y += 40;
      text_(d.title, M, y + 22, 40, { bold: true }); y += 64;
      line(y, '#17304e', 3); y += 3;
      const info = [['성명', d.name], ['직종', d.job || '–'], ['지급일', d.payday || '–'], ['근무시간', d.hours || '–'], ['입사일', d.join || '–']].concat((d.special || []).filter(([, v]) => v && !/^0시간$/.test(v)));
      const cw = IN / 3;
      info.forEach(([k, v], i) => { const x = M + (i % 3) * cw, yy = y + Math.floor(i / 3) * 46 + 23; text_(k, x + 12, yy, 19, { color: '#5b6f84', max: 90 }); text_(v, x + 110, yy, 21, { bold: true, max: cw - 122 }); });
      y += Math.ceil(info.length / 3) * 46; line(y); y += 22;
      const table = (title, rows, sumLabel, sum, tint) => {
        rect(M, y, IN, 46, tint); text_(title, M + 14, y + 23, 22, { bold: true });
        if (rows.some((r) => r[1])) text_('계산 방법', M + 330, y + 23, 19, { color: '#5b6f84' });
        text_('금액(원)', M + IN - 14, y + 23, 19, { color: '#5b6f84', align: 'right' }); y += 46;
        rows.forEach(([label, note, amount]) => { text_(label, M + 14, y + 20, 21, { max: 300 }); if (note) text_(note, M + 330, y + 20, 18, { color: '#5b6f84', max: IN - 330 - 190 }); text_(num(amount), M + IN - 14, y + 20, 21, { align: 'right' }); y += 40; line(y); });
        if (sumLabel) { rect(M, y, IN, 2, '#17304e'); text_(sumLabel, M + 14, y + 26, 22, { bold: true }); text_(num(sum), M + IN - 14, y + 26, 23, { bold: true, align: 'right' }); y += 50; }
        y += 18;
      };
      table('지급 내역', d.pay, '지급총액', d.gross, '#e6f0fa');
      table('공제 내역', d.ded.length ? d.ded.map(([l, a]) => [l, '', a]) : [['공제 없음', '', 0]], '공제총액', d.deducted, '#fdecea');
      rect(M, y, IN, 84, '#133b60'); text_('실수령액', M + 24, y + 42, 24, { color: '#fff' }); text_(num(d.net) + '원', M + IN - 24, y + 42, 40, { bold: true, color: '#fff', align: 'right' }); y += 84 + 26;
      if (d.services && d.services.length) table('서비스별 기본급', d.services, '', 0, '#eef3f8');
      text_(d.note || '', M, y + 12, 18, { color: '#5b6f84' }); y += 30;
      if (d.org) {
        // 기관 이름과 직인. 도장은 이름 끝 글자에 반쯤 걸치게 찍는다
        const S = 132, sw = seal ? Math.round(S * Math.min(1, seal.width / seal.height)) : 0, sh = seal ? Math.round(S * Math.min(1, seal.height / seal.width)) : 0;
        const top = y + 36, right = M + IN - (seal ? Math.round(sw * 0.55) : 0);
        text_(d.org, right, top + S / 2, 34, { bold: true, align: 'right', max: IN - sw });
        if (seal) plan.push(() => { g.save(); g.globalCompositeOperation = 'multiply'; g.drawImage(seal, M + IN - sw, top + (S - sh) / 2, sw, sh); g.restore(); });
        y = top + S + 10;
      }
    }
    const H = Math.max(1754, y + M); // A4 한 장, 항목이 많으면 아래로 길어진다
    c.width = W; c.height = H;
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
    plan.forEach((f) => f());
    return c;
  }
  /* 그림 한 장을 PDF로 싼다 (JPEG를 그대로 넣는 가장 단순한 PDF) */
  /* 명세서에 든 직인 그림을 푼다. 못 풀면 직인 없이 만든다 */
  const sealOf = (d) => bitmapOf(d && (d.stamp || d.seal));
  async function bitmapOf(src) {
    const m = typeof src === 'string' && /^data:(image\/(?:png|jpeg));base64,([A-Za-z0-9+/=]+)$/.exec(src);
    if (!m || !window.createImageBitmap) return null;
    try { return await createImageBitmap(new Blob([Uint8Array.from(atob(m[2]), (ch) => ch.charCodeAt(0))], { type: m[1] })); } catch (e) { return null; }
  }
  function pdfOf(canvases) {
    const list = Array.isArray(canvases) ? canvases : [canvases], pw = 595.28;
    const enc = new TextEncoder(), parts = [], at = [];
    let size = 0;
    const put = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); size += b.length; };
    const obj = (n, body, stream) => { at[n] = size; put(`${n} 0 obj\n${body}\n`); if (stream) { put('stream\n'); put(stream); put('\nendstream\n'); } put('endobj\n'); };
    put('%PDF-1.4\n');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, `<< /Type /Pages /Kids [${list.map((c, i) => `${3 + i * 3} 0 R`).join(' ')}] /Count ${list.length} >>`);
    list.forEach((canvas, i) => {
      const jpg = Uint8Array.from(atob(canvas.toDataURL('image/jpeg', 0.92).split(',')[1]), (ch) => ch.charCodeAt(0));
      const ph = Math.round(pw * canvas.height / canvas.width * 100) / 100, n = 3 + i * 3;
      const draw = enc.encode(`q ${pw} 0 0 ${ph} 0 0 cm /Im0 Do Q`);
      obj(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 ${n + 1} 0 R >> >> /Contents ${n + 2} 0 R >>`);
      obj(n + 1, `<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>`, jpg);
      obj(n + 2, `<< /Length ${draw.length} >>`, draw);
    });
    const xref = size, count = 3 + list.length * 3;
    put(`xref\n0 ${count}\n0000000000 65535 f \n` + at.slice(1).map((v) => String(v).padStart(10, '0') + ' 00000 n \n').join(''));
    put(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(parts, { type: 'application/pdf' });
  }
  // 저장할 그림들: 근로계약서는 여러 장, 명세서는 한 장
  const drawAll = async () => (shown && shown.kind === 'contract' ? window.LaborView.pages(shown.d, await sealOf(shown), await signInfo()) : [drawSlip(shown, shownText, await sealOf(shown))]);
  async function savePdf(auto) {
    const msg = $('#pdfmsg');
    msg.textContent = '';
    try {
      const blob = pdfOf(await drawAll());
      const name = (shown ? `${shown.title}_${shown.name}` : '임금명세서').replace(/[\\/:*?"<>|\s]+/g, '_') + '.pdf';
      const file = new File([blob], name, { type: 'application/pdf' });
      if (!auto && navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
      }
      if (/KAKAOTALK/i.test(navigator.userAgent)) {
        // 카카오톡 안의 화면은 파일 저장을 막는다. 기본 브라우저로 다시 열어 준다
        msg.textContent = '카카오톡 화면에서는 저장이 되지 않아 기본 브라우저로 엽니다. 다시 확인하지 않고 바로 저장합니다.';
        const [cid, cp] = carry.split('.');
        location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(`${location.origin}${location.pathname}?k=${cid}&p=${cp}&pdf=1&t=${Date.now()}#${carry}`);
        return;
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = name;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      msg.textContent = 'PDF 파일을 저장했습니다. 내려받기(다운로드) 폴더에서 볼 수 있습니다. 저장되지 않았으면 PDF 저장을 한 번 더 눌러 주세요.';
    } catch (e) { msg.textContent = 'PDF를 만들지 못했습니다. 잠시 뒤 다시 눌러 주세요.'; }
  }
  window.__slipPdf = async () => pdfOf(await drawAll()); // 시험용
  window.__slipCanvas = async (i) => (await drawAll())[i || 0].toDataURL('image/png'); // 시험용
  window.__slipShow = (text, sign, can) => { $('#unlock').hidden = true; canSign = !!can; return showSlip(text, sign); }; // 시험용

  function showSlip(text, sign) {
    let d = null;
    shownText = text; shown = null;
    try { d = JSON.parse(text); } catch (e) { d = fromText(text); }
    if (d && d.v === 1 && d.kind === 'contract' && d.d && window.LaborView) {
      shown = d; signed = sign || null;
      paintContract();
      document.title = '근로계약서';
      return;
    }
    if (!d || d.v !== 1 || !Array.isArray(d.pay)) { $('#doc').textContent = text; $('#old').hidden = false; return; }
    shown = d;
    const box = $('#slip');
    box.textContent = '';
    const card = (cls) => el('section', 'card ' + cls);
    const top = card('s-top');
    const head = el('div', 's-head');
    head.append(el('p', 's-org', d.org), el('h1', '', d.title));
    const who = el('div', 's-who');
    who.append(el('span', 's-name', d.name + ' 님'));
    if (d.job) who.append(el('span', 's-job', d.job));
    head.append(who);
    const net = el('div', 's-net');
    net.append(el('span', '', '실수령액'), el('strong', '', num(d.net) + '원'));
    const calc = el('div', 's-calc');
    [['지급', num(d.gross)], ['−', ''], ['공제', num(d.deducted)]].forEach(([k, v]) => { const c = el('span', v ? '' : 'op', k); if (v) c.append(el('b', '', v)); calc.append(c); });
    net.append(calc);
    const meta = el('dl', 's-meta');
    [['지급일', d.payday], ['근무시간', d.hours], ['입사일', d.join || '–']].forEach(([k, v]) => { const c = el('div'); c.append(el('dt', '', k), el('dd', '', v)); meta.append(c); });
    top.append(head, net, meta);
    const rows = (cls, title, list, sumLabel, sum) => {
      const sec = card('s-sec ' + cls), h = el('div', 's-bar');
      h.append(el('h2', '', title));
      if (sumLabel) h.append(el('b', '', num(sum) + '원'));
      sec.append(h);
      list.forEach(([label, note, amount]) => {
        const r = el('div', 's-row'), l = el('div', 'l');
        l.append(el('b', '', label));
        if (note) l.append(el('small', '', note));
        r.append(l, el('div', 'a', num(amount)));
        sec.append(r);
      });
      if (sumLabel) { const r = el('div', 's-row sum'); r.append(el('div', 'l', sumLabel), el('div', 'a', num(sum) + '원')); sec.append(r); }
      return sec;
    };
    box.append(top, rows('plus', '지급 내역', d.pay, '지급총액', d.gross),
      rows('minus', '공제 내역', d.ded.length ? d.ded.map(([l, a]) => [l, '', a]) : [['공제 없음', '', 0]], '공제총액', d.deducted));
    if (d.services && d.services.length) {
      const sv = rows('etc', '서비스별 기본급', d.services);
      sv.append(el('p', 's-tip', '서비스마다 맺은 계약 금액입니다. 지급 내역에는 시급, 주휴·연차수당, 기타수당으로 나눠 적었습니다.'));
      box.append(sv);
    }
    const sp = (d.special || []).filter(([, v]) => v && !/^0시간$/.test(v));
    const foot = card('s-foot');
    if (sp.length) { const chips = el('div', 's-chips'); sp.forEach(([k, v]) => chips.append(el('span', '', k + ' ' + v))); foot.append(chips); }
    foot.append(el('p', '', d.note || ''));
    box.append(foot);
    box.hidden = false;
    document.title = d.title;
  }
  if ($('#unlock')) {
    // 주소 끝의 열람 번호 (#번호 또는 ?k=번호). 카카오톡에서 기본 브라우저로 넘어올 때는 #번호.확인값.pdf 로 와서 다시 묻지 않는다
    // (카카오톡이 # 뒤를 떼고 넘기는 일이 있어 ?k=번호&p=확인값&pdf=1 로도 받는다)
    const q = new URLSearchParams(location.search), [hid, hp, hpdf] = location.hash.slice(1).split('.');
    const id=hid || q.get('k') || '', carried = hp || q.get('p') || '', wantPdf = hpdf || (q.get('pdf') ? 'pdf' : '');
    if (carried) history.replaceState(null, '', location.pathname + '#' + id);
    if (/c0c0$/.test(id)) { // 근로계약서 열람 번호
      document.title = '근로계약서 열람'; $('.top').textContent = '근로계약서'; $('#unlock h1').textContent = '근로계약서 열람';
      $('#unlock .lead').textContent = '본인 확인을 하면 근로계약서를 볼 수 있습니다.'; $('#unlock button').textContent = '근로계약서 열기';
    } // 확인값은 주소와 방문 기록에 남기지 않는다
    const openWith = async (proof, auto) => {
      try {
        if (!/^[a-f0-9]{64}$/.test(id)) throw Error();
        const anon='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imtjb3F1Z254dW5zZmpmY3Jyb25wIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTE5MzAzMjAsImV4cCI6MjEwNzUwNjMyMH0.zduShdy0TRtj1hdz010wys7tnueKwbLeDgzkvgJwub4';
        const call=(body)=>fetch('https://kcoqugnxunsfjfcrronp.supabase.co/functions/v1/payroll-slip',{
          method:'POST',cache:'no-store',referrerPolicy:'no-referrer',
          headers:{apikey:anon,Authorization:'Bearer '+anon,'Content-Type':'application/json'},
          body:JSON.stringify(body)
        });
        const res=await call({action:'read',id,proof});
        if (res.status===429) {$('#msg').textContent='입력 횟수를 초과했습니다. 15분 후 다시 시도하세요.';return;}
        const doc=await res.json();
        if(!res.ok || !doc.text) throw Error();
        canSign=true;
        showSlip(doc.text, doc.sig ? {sig:doc.sig,at:doc.at} : null);
        window.__signSend=(sig)=>call({action:'sign',id,proof,sig});
        $('#unlock').reset();
        $('#unlock').hidden = true;
        $('#print').hidden = false;
        $('#print').onclick = () => savePdf(false);
        carry = id + '.' + encodeURIComponent(proof) + '.pdf';
        if (auto) savePdf(true);
      } catch { $('#msg').textContent=auto ? '이름과 생년월일을 넣어 다시 열어 주세요.' : '열람 주소와 이름, 생년월일를 확인하세요. 90일이 지났다면 센터에 문의하세요.'; }
    };
    /* ---------- 서명 ---------- 화면 가득 큰 칸에 손가락으로 쓴다 */
    const pad = $('#pad'), pc = $('#pad-c'), note = $('#pad-msg');
    let ink = false, box = null, last = null, pg = null;
    const clearPad = () => {
      const r = pc.getBoundingClientRect(), k = window.devicePixelRatio || 1;
      pc.width = Math.round(r.width * k); pc.height = Math.round(r.height * k);
      pg = pc.getContext('2d'); pg.lineWidth = 3.2 * k; pg.lineCap = pg.lineJoin = 'round'; pg.strokeStyle = '#111827';
      ink = false; box = null; note.textContent = '';
    };
    const at = (e) => { const r = pc.getBoundingClientRect(); return [(e.clientX - r.left) * pc.width / r.width, (e.clientY - r.top) * pc.height / r.height]; };
    const grow = ([x, y]) => { box = box ? [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)] : [x, y, x, y]; };
    pc.onpointerdown = (e) => { e.preventDefault(); pc.setPointerCapture(e.pointerId); last = at(e); grow(last); pg.beginPath(); pg.arc(last[0], last[1], pg.lineWidth / 2, 0, 7); pg.fillStyle = '#111827'; pg.fill(); ink = true; };
    pc.onpointermove = (e) => { if (!last) return; e.preventDefault(); const p = at(e); pg.beginPath(); pg.moveTo(last[0], last[1]); pg.lineTo(p[0], p[1]); pg.stroke(); last = p; grow(p); };
    pc.onpointerup = pc.onpointercancel = () => { last = null; };
    // 쓴 부분만 잘라 작은 그림으로 줄인다
    const sigOf = () => {
      const m = pg.lineWidth * 2, x = Math.max(0, box[0] - m), y = Math.max(0, box[1] - m), w = Math.min(pc.width, box[2] + m) - x, h = Math.min(pc.height, box[3] + m) - y;
      let k = Math.min(1, 420 / w, 210 / h), out = '';
      for (let i = 0; i < 6; i += 1, k *= 0.8) {
        const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
        c.getContext('2d').drawImage(pc, x, y, w, h, 0, 0, c.width, c.height);
        out = c.toDataURL('image/png');
        if (out.length <= 16000) return out;
      }
      return '';
    };
    if ($('#sign')) {
      $('#sign').onclick = () => { pad.hidden = false; document.body.style.overflow = 'hidden'; clearPad(); };
      const shut = () => { pad.hidden = true; document.body.style.overflow = ''; };
      $('#pad-close').onclick = shut;
      $('#pad-clear').onclick = clearPad;
      $('#pad-ok').onclick = async () => {
        if (!ink || !box || (box[2] - box[0] < 30 && box[3] - box[1] < 30)) { note.textContent = '칸 안에 서명을 써 주세요.'; return; }
        const sig = sigOf();
        if (!sig) { note.textContent = '서명이 너무 복잡합니다. 지우고 조금 간단히 써 주세요.'; return; }
        if (!confirm('이 서명으로 제출할까요? 제출한 뒤에는 고칠 수 없습니다.')) return;
        const ok = $('#pad-ok'); ok.disabled = true; note.textContent = '제출하는 중입니다…';
        try {
          const res = await window.__signSend(sig), out = await res.json().catch(() => ({}));
          if (res.status === 409) { note.textContent = '이미 서명한 계약서입니다. 화면을 닫고 다시 열어 주세요.'; return; }
          if (!res.ok || !out.at) throw Error();
          signed = { sig, at: out.at };
          shut(); await paintContract();
          $('#pdfmsg').textContent = '서명을 제출했습니다. PDF 저장을 누르면 서명이 들어간 계약서를 보관할 수 있습니다.';
        } catch (e) { note.textContent = '제출하지 못했습니다. 잠시 뒤 다시 눌러 주세요.'; }
        finally { ok.disabled = false; }
      };
    }
    $('#unlock').onsubmit = async e => { e.preventDefault(); openWith(await proofOf($('#person').value,$('#birth').value), false); };
    if (carried) openWith(decodeURIComponent(carried), wantPdf === 'pdf');
    return;
  }
  Object.assign(window.LTC, { slipTargets, slipPick, birth6, proofOf, SLIP_COST, resultOf, resultLabel });
  /* 접수 번호들의 실제 전달 결과를 솔라피에서 가져온다 → {접수 번호: 결과} */
  window.LTC.RESULT_GAP = 1500; // 나눠 묻는 사이 쉬는 시간(ms)
  window.LTC.deliveryResults = async (groups) => {
    const L = window.LTC, list = Array.from(new Set(groups.filter(Boolean))), out = {};
    if (!list.length) return out;
    if (!(await L.cloud.delivery({ action: 'status' })).result) throw Error('서버의 발송 기능이 아직 전달 결과 확인을 지원하지 않습니다.');
    // 솔라피는 짧은 시간에 많이 물으면 막는다(429). 몇 건씩 나눠 쉬어 가며 묻고, 막힌 건은 조금 뒤 다시 묻는다
    const rest = (ms) => new Promise((r) => setTimeout(r, ms));
    const ask = async (part) => {
      const r = await L.cloud.delivery({ action: 'result', groups: part });
      (r.results || []).forEach((x) => { if (!x) return; const v = x.error ? { s: 'none', via: '', why: '솔라피 응답 오류' + (typeof x.error === 'string' ? ' ' + x.error : '') } : resultOf(x.messages) || { s: 'none', via: '', why: '솔라피에 내역 없음' }; out[x.group] = Object.assign(v, { at: new Date().toISOString() }); });
    };
    const round = async (items, size, gap) => { for (let i = 0; i < items.length; i += size) { if (i) await rest(gap); await ask(items.slice(i, i + size)); } };
    await round(list, 4, window.LTC.RESULT_GAP);
    for (let n = 0; n < 2; n++) {
      const again = list.filter((g) => out[g] && out[g].s === 'none' && /오류/.test(out[g].why));
      if (!again.length) break;
      await rest(window.LTC.RESULT_GAP * 3);
      await round(again, 2, window.LTC.RESULT_GAP * 1.5);
    }
    return out;
  };
  window.LTC.prepareSlip = async id => {
    const L=window.LTC, m=L.ui.month(), dlg=$('#delivery');
    const phone=()=>L.store.data.staff.find(s=>s.id===id)?.slipPhone;
    const to=phone(), person=m.pays.find(x=>x.staff.id===id);
    if (!person || !to) return L.ui.toast('직원 화면에서 명세서 수신 휴대전화를 등록하세요.');
    const current=L.store.data.staff.find(s=>s.id===id);
    const birth=birth6(current.birth,current.birthDay);
    if(!birth || current.name!==person.staff.name) return L.ui.toast('직원 화면에서 이름과 태어난 달, 생일(일)을 확인하세요.');
    if (!m.month.closed) return L.ui.toast('발송 전 현황에서 해당 월 급여를 마감하세요.');
    if (!/^\d{4}년\s*\d{1,2}월\s*\d{1,2}일$|^\d{4}-\d\d-\d\d$/.test([...$('.slip').querySelectorAll('dd')][2].textContent)) return L.ui.toast('지급일을 확인하세요.');
    const visible=$('.slip').innerText;
    const text=L.slipPayload ? L.slipPayload(person,m) : m.ctx.clients.reduce((out,c)=>c.name ? out.replaceAll(' ('+c.name+')',' (수급자)') : out,visible);
    dlg.innerHTML='<div class="body"><h2>임금명세서 발송</h2><p id="recipient"></p><p id="send-status" role="status">발송 설정 확인 중…</p><section hidden><p>직원은 링크에서 이름과 생년월일 6자리를 입력해 열람합니다.</p><p><label><input type="checkbox"> 수신번호와 생년월일, 명세서를 확인했습니다.</label></p><button class="btn main" disabled>알림톡 발송</button></section></div><div class="foot"><button class="btn">닫기</button></div>';
    const note=dlg.querySelector('[role=status]'), close=dlg.querySelector('.foot button');
    let canAgain=false;
    close.onclick=()=>dlg.close();
    dlg.onclose=()=>{dlg.innerHTML='';};
    dlg.querySelector('#recipient').textContent=m.ym+'  '+person.staff.name+'  '+to+' · 알림톡 실패 시 문자 대체 · 열람 90일';
    dlg.showModal();
    try {
      canAgain=!!(await L.cloud.delivery({action:'status'})).again;
      if(!note.isConnected) return;
      const area=dlg.querySelector('section'), btn=area.querySelector('button'), check=area.querySelector('[type=checkbox]');
      area.hidden=false;
      note.textContent='발송 비용이 발생합니다. 이미 보낸 직원은 다시 보낼지 한 번 더 묻습니다.';
      check.onchange=()=>{btn.disabled=!check.checked;};
      btn.onclick=async()=>{
        if (!check.checked || btn.disabled || to!==phone() || L.ui.ym!==m.ym || !L.ui.month().month.closed || $('.slip').innerText!==visible) {note.textContent='자료를 다시 확인하세요.';return;}
        if (!confirm('선택한 직원에게 실제로 발송할까요?')) return;
        btn.disabled=check.disabled=close.disabled=true;
        dlg.oncancel=e=>e.preventDefault();
        try {
          const proof=await proofOf(current.name,birth);
          const body={action:'send',ym:m.ym,to,ref:id,proof,text,name:current.name};
          let r;
          try { r=await L.cloud.delivery(body); }
          catch(err){
            if(err.status!==409 || !canAgain || !confirm('이 직원에게는 이미 보낸 기록이 있습니다. 다시 보낼까요? 발송 비용이 한 번 더 듭니다.')) throw err;
            r=await L.cloud.delivery(Object.assign({again:true},body));
          }
          const month=L.store.data.months[m.ym];
          if(month){month.slips=Object.assign({},month.slips,{[id]:{state:'ok',at:new Date().toISOString(),group:r.group||''}});L.store.save();}
          note.textContent='접수 번호 '+r.group+' · 최종 전달 결과는 솔라피에서 확인하세요.';
        } catch(err){note.textContent=err.message+' 중복 발송 전 접수 여부를 확인하세요.';}
        finally {close.disabled=false;dlg.oncancel=null;}
      };
    } catch(err){note.textContent=err.message+' 설정 안내는 저장소의 발송 안내를 확인하세요.';}
  };
})();
