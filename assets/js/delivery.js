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
      return { id: p.staff.id, name: p.staff.name, to, phone: maskPhone(to), birth, gross: p.gross, net: p.net, status, reason: status === 'fix' ? reason : '', at: done ? done.at || '' : '', same: 0 };
    }).sort((a, b) => a.name.trim().localeCompare(b.name.trim(), 'ko', { numeric: true }));
    const count = {};
    rows.forEach((r) => { if (r.to) count[r.to] = (count[r.to] || 0) + 1; });
    rows.forEach((r) => { r.same = r.to ? count[r.to] : 0; });
    return rows;
  }
  // 한 번에 보낼 사람: ids를 주면 그중 보낼 수 있는 사람만, 없으면 보낼 수 있는 모든 사람
  const slipPick = (rows, ids) => rows.filter((r) => r.status === 'ready' && (!ids || ids.includes(r.id)));
  const SLIP_COST = 14.3; // 알림톡 1건 값(원, 부가세 포함). 문자로 대체되면 달라진다
  if(typeof module !== 'undefined' && module.exports) {module.exports={birth6,proofOf,slipTargets,slipPick,maskPhone,SLIP_COST}; return;}
  const $ = s => document.querySelector(s);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const num = (n) => Number(n || 0).toLocaleString('ko-KR');
  function showSlip(text) {
    let d = null;
    try { d = JSON.parse(text); } catch (e) { /* 예전 글 명세서 */ }
    if (!d || d.v !== 1 || !Array.isArray(d.pay)) { $('#doc').textContent = text; $('#old').hidden = false; return; }
    const box = $('#slip');
    box.textContent = '';
    const head = el('div', 's-head');
    head.append(el('p', 's-org', d.org), el('h1', '', d.title));
    const who = el('div', 's-who');
    who.append(el('span', 's-name', d.name + ' 님'), el('span', 's-job', d.job));
    head.append(who);
    const net = el('div', 's-net');
    net.append(el('span', '', '실수령액'), el('strong', '', num(d.net) + '원'));
    const three = el('div', 's-three');
    [['지급총액', num(d.gross) + '원'], ['공제총액', num(d.deducted) + '원'], ['근무시간', d.hours]].forEach(([k, v]) => { const c = el('div'); c.append(el('span', '', k), el('b', '', v)); three.append(c); });
    const rows = (title, list, sumLabel, sum) => {
      const sec = el('section', 's-sec');
      sec.append(el('h2', '', title));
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
    box.append(head, net, three, rows('지급 내역', d.pay, '지급총액', d.gross),
      rows('공제 내역', d.ded.length ? d.ded.map(([l, a]) => [l, '', a]) : [['공제 없음', '', 0]], '공제총액', d.deducted));
    if (d.services && d.services.length) box.append(rows('서비스별 기본급', d.services));
    const info = el('section', 's-sec'), dl = el('dl', 's-info');
    info.append(el('h2', '', '근무 정보'));
    [['지급일', d.payday], ['입사일', d.join || '–']].concat(d.special || []).forEach(([k, v]) => { const c = el('div'); c.append(el('dt', '', k), el('dd', '', v)); dl.append(c); });
    info.append(dl);
    box.append(info, el('p', 's-foot', d.note || ''));
    box.hidden = false;
    document.title = d.title;
  }
  if ($('#unlock')) {
    const id=location.hash.slice(1) || new URLSearchParams(location.search).get('k') || ''; // 주소 끝의 열람 번호 (#번호 또는 ?k=번호)
    $('#unlock').onsubmit = async e => {
      e.preventDefault();
      try {
        if (!/^[a-f0-9]{64}$/.test(id)) throw Error();
        const proof=await proofOf($('#person').value,$('#birth').value);
        const anon='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imtjb3F1Z254dW5zZmpmY3Jyb25wIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTE5MzAzMjAsImV4cCI6MjEwNzUwNjMyMH0.zduShdy0TRtj1hdz010wys7tnueKwbLeDgzkvgJwub4';
        const res=await fetch('https://kcoqugnxunsfjfcrronp.supabase.co/functions/v1/payroll-slip',{
          method:'POST',cache:'no-store',referrerPolicy:'no-referrer',
          headers:{apikey:anon,Authorization:'Bearer '+anon,'Content-Type':'application/json'},
          body:JSON.stringify({action:'read',id,proof})
        });
        if (res.status===429) {$('#msg').textContent='입력 횟수를 초과했습니다. 15분 후 다시 시도하세요.';return;}
        const doc=await res.json();
        if(!res.ok || !doc.text) throw Error();
        showSlip(doc.text);
        $('#unlock').reset();
        $('#unlock').hidden = true;
        $('#print').hidden = false;
        $('#print').onclick = () => window.print();
      } catch { $('#msg').textContent='열람 주소와 이름, 생년월일를 확인하세요. 90일이 지났다면 센터에 문의하세요.'; }
    };
    return;
  }
  Object.assign(window.LTC, { slipTargets, slipPick, birth6, proofOf, SLIP_COST });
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
    close.onclick=()=>dlg.close();
    dlg.onclose=()=>{dlg.innerHTML='';};
    dlg.querySelector('#recipient').textContent=m.ym+'  '+person.staff.name+'  '+to+' · 알림톡 실패 시 문자 대체 · 열람 90일';
    dlg.showModal();
    try {
      await L.cloud.delivery({action:'status'});
      if(!note.isConnected) return;
      const area=dlg.querySelector('section'), btn=area.querySelector('button'), check=area.querySelector('[type=checkbox]');
      area.hidden=false;
      note.textContent='발송 비용이 발생합니다. 직원별로 한 달에 한 번 접수할 수 있습니다.';
      check.onchange=()=>{btn.disabled=!check.checked;};
      btn.onclick=async()=>{
        if (!check.checked || btn.disabled || to!==phone() || L.ui.ym!==m.ym || !L.ui.month().month.closed || $('.slip').innerText!==visible) {note.textContent='자료를 다시 확인하세요.';return;}
        if (!confirm('선택한 직원에게 실제로 발송할까요?')) return;
        btn.disabled=check.disabled=close.disabled=true;
        dlg.oncancel=e=>e.preventDefault();
        try {
          const proof=await proofOf(current.name,birth);
          const r=await L.cloud.delivery({action:'send',ym:m.ym,to,ref:id,proof,text});
          note.textContent='접수 번호 '+r.group+' · 최종 전달 결과는 솔라피에서 확인하세요.';
        } catch(err){note.textContent=err.message+' 중복 발송 전 접수 여부를 확인하세요.';}
        finally {close.disabled=false;dlg.oncancel=null;}
      };
    } catch(err){note.textContent=err.message+' 설정 안내는 저장소의 발송 안내를 확인하세요.';}
  };
})();
