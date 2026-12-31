/* 옮겨 온 서류의 설명·서명 칸을 정한 규칙으로 채운다. 이미 적은 칸은 건드리지 않고, 채운 기록에는 ag.fill을 남긴다(사람이 고쳐 저장하면 없어진다)
   방법은 '보내 드리고 전화로 설명', 문자·카카오톡, 전화한 사람은 시설장
   보낸 날·전화한 날·서명한 날은 동의일(없으면 작성일), 통보한 날은 서식의 통보일(없으면 서명한 날)
   1부 드린 날·집에 둔 날은 그 뒤 첫 가정방문일(업무수행일지, 방문상담, 공단에 전송한 사회복지사 방문). 아직 방문하지 않았으면 비워 두고, 방문이 들어오면 채운다. 서명방법은 앱 서명. 들은 분은 보호자, 없으면 본인 */
(function (root) {
  const LTC = root.LTC = root.LTC || {}, iso = (v) => { const m = /(\d{4})\D+(\d{1,2})\D+(\d{1,2})/.exec(String(v || '')); return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : ''; };
  function run(data) {
    const A = LTC.agree, S = LTC.signs, K = LTC.formKit, SP = K && K.SPECS.plan; if (!A || !S) return 0; let n = 0, visits = null; const today = new Date().toLocaleDateString('sv'); const C = new Map((data.clients || []).map((c) => [c.id, c]));
    const wrote = {}; (data.notes || []).forEach((r) => { if (r.type === 'plan') wrote[r.staffId] = (wrote[r.staffId] || 0) + 1; }); const boss = (data.staff || []).filter((s) => s.job === 'director' && !s.leave).sort((a, b) => (wrote[b.id] || 0) - (wrote[a.id] || 0))[0] || {};
    const caller = (day, r) => (boss.id && !(boss.join && boss.join > day) ? boss.id : r.staffId);   // 시설장이 입사하기 전 서류는 쓴 사람
    const next = (id, d) => { if (!visits) { visits = {}; (data.notes || []).forEach((r) => { if (r.date && (r.type === 'duty' || (r.type === 'consult' && /방문/.test(r.method || '')))) (visits[r.clientId] = visits[r.clientId] || []).push(r.date); }); Object.keys(data.months || {}).forEach((ym) => (data.months[ym].sw || []).forEach((x) => { const d = `${ym}-${String(x[2]).padStart(2, '0')}`; if (d <= today) (visits[x[0]] = visits[x[0]] || []).push(d); })); C.forEach((c, id) => { const d = ((c.flow || {}).visit || {}).date; if (d && d <= today) (visits[id] = visits[id] || []).push(d); }); Object.values(visits).forEach((l) => l.sort()); } return (visits[id] || []).find((x) => x > d) || ''; };
    const each = (r) => { const conf = A.CONF[r.type]; if (!conf || conf.staff || !r.date) return; const a = r.ag;
      if (a) { if (!a.fill) return; let hit = false; const v = next(r.clientId, a.signed || r.date); if (a.paper) { delete a.paper; a.app = true; hit = true; } ['copy', 'home'].forEach((k) => { if (v && conf[k] && a[k] !== v) { a[k] = v; hit = true; } }); if (hit) n += 1; return; }
      if (r.told || !S.old(r, data)) return;
      const c = C.get(r.clientId), plan = r.type === 'plan'; if (!c || (plan && !SP)) return; const key = (re) => (plan && SP ? K.keyOf(SP, re) : undefined), form = r.form || {}, at = (re) => { const k = key(re); return k === undefined ? '' : form[k]; }, made = at(/^급여제공계획 작성$/), told = Array.isArray(made) ? made.map((x) => iso(x[5])).filter(Boolean).pop() : '';
      const day = iso(at(/^동의일/)) || r.date, to = String(at(/^성명$/) || c.guardian || c.name || ''), rel = String(at(/^수급자와의 관계/) || (c.guardian ? c.guardianRel || '' : '본인')), v = next(r.clientId, day);
      r.ag = A.clean({ how: conf.remote ? '비대면' : '대면', mailHow: '문자·카카오톡', mail: day, call: day, callBy: caller(day, r), told: conf.remote ? '' : day, by: conf.remote ? '' : r.staffId, to, rel, heard: true, signed: day, app: true, items: A.itemsOf(r), copy: v, home: v }, r); if (!r.ag) { delete r.ag; return; } r.ag.fill = 1; n += 1;
      if (!plan) return; r.told = A.doneOn(r.ag); if (!r.sent) r.sent = told || day;
      if (SP) { const f = Object.assign({}, r.form), put = (re, x) => { const k = key(re); if (k !== undefined && x && !String(f[k] || '').trim()) f[k] = x; }; put(/^성명$/, to); put(/^수급자와의 관계/, rel); put(/^전화번호/, c.guardian ? c.guardianTel : c.tel); put(/^동의일/, day.replace(/-/g, '.')); r.form = f; } };
    (data.notes || []).forEach(each); return n;   // 직원 교육 기록은 채우지 않는다
  }
  LTC.agreeFill = run; if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
