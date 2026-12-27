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
  if(typeof module !== 'undefined' && module.exports) {module.exports={birth6,proofOf}; return;}
  const $ = s => document.querySelector(s);
  if ($('#unlock')) {
    const id=location.hash.slice(1);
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
        $('#doc').textContent=doc.text;
        $('#unlock').reset();
        $('#unlock').hidden = true;
        $('#print').hidden = false;
        $('#print').onclick = () => window.print();
      } catch { $('#msg').textContent='열람 주소와 이름, 생년월일를 확인하세요. 90일이 지났다면 센터에 문의하세요.'; }
    };
    return;
  }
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
    const text=m.ctx.clients.reduce((out,c)=>c.name ? out.replaceAll(' ('+c.name+')',' (수급자)') : out,visible);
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
