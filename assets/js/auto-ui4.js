/* 급여제공계획 자동작성 창. 기초평가 네 가지와 이용할 급여, 지난 계획을 읽어 만든 계획표와 종합의견을 보여 준다. 만드는 일은 auto-plan.js가 한다 */
(function () {
  const LTC = window.LTC, { store } = LTC, { esc } = LTC.ui, K = LTC.formKit, P = LTC.autoPlan, U = LTC.autoUI, G = LTC.gather, dot = (d) => String(d || '').replace(/-/g, '.');
  const D = { need: '욕구사정', fall: '낙상위험도', sore: '욕창위험도', cog: '인지기능' }, KIN = (id) => P.ITEM[id][6] || '';
  /* o {client, date, kind, not, form(작성 창에 적어 둔 값), staffId} */
  function plan(o, done) {
    const SP = K.SPECS.plan, bath = G.isBath(o.kind), had = JSON.parse(JSON.stringify(o.form || {})), kind = bath ? '방문목욕' : '방문요양', g = P.gather(store.data, { clientId: o.client.id, date: o.date, kind, not: o.not }), by = ((store.data.staff || []).find((s) => s.id === o.staffId) || {}).name || '', uses = P.uses(store.data, o.client, o.date, kind), v = (g.need && g.need.form) || {};
    const S = { step: 1, off: [], edit: {}, use: {}, trend: {}, svc: P.useText(uses), pick: {}, drop: [] }, auto = bath ? { on: {}, own: [] } : P.plan(v, g), is = (id) => (S.pick[id] === undefined ? !!auto.on[id] : S.pick[id]);
    const row = (id) => `<li><label><input type="checkbox" data-pn="${id}" data-kin="${KIN(id)}"${is(id) ? ' checked' : ''}><span><b>${esc(P.ITEM[id][1])}</b>${auto.on[id] ? `<small>${esc(auto.on[id].join(' / '))}</small>` : ''}</span></label></li>`;
    return U.stage({ cls: 'pl', title: `${o.client.name} 급여제공계획 자동작성`, sub: `${dot(o.date)} ${kind}`, SP, S, had, done, steps: ['급여와 필요내용', '만든 계획과 근거'], load: async () => { if (g.need && S.svc) S.step = 2; },
      two: () => `<ul class="au-pt">${bath ? '<li>방문목욕은 목욕 준비, 이동 도움, 목욕 수행, 뒷정리 네 줄로 만듭니다</li><li>횟수와 시간은 아래 이용할 급여에서 가져옵니다</li>' : '<li>평가에 근거가 있는 필요내용만 체크했습니다</li><li>뺄 것은 체크를 풀고, 더할 것은 [더 넣기]에서 고르세요</li>'}</ul>
        <section class="pl-top"><label class="au-f">이용할 급여<input type="text" data-svc value="${esc(S.svc)}" placeholder="예: ${bath ? '방문목욕 주 1회 60분' : '방문요양 주 5회 180분'}">${uses.length ? `<small>${esc(uses[0].from)}에서 불러옴</small>` : ''}</label>
          <div class="au-f pl-re"><span>지난 계획</span><b>${g.last ? dot(g.last.date) : '없음'}</b></div></section>
        <ul class="pl-ev">${Object.keys(D).map((k) => { const n = k !== 'need' && g[k] ? P.total(g[k], k) : null; return `<li class="${g[k] ? '' : 'no'}"><b>${D[k]}</b><span>${g[k] ? `${dot(g[k].date)}${n === null ? '' : ` ${n}점`}` : '평가 없음'}</span></li>`; }).join('')}</ul>
        ${bath ? '' : P.AREAS.map((a) => { const all = P.IDS.filter((id) => P.GROUP[P.ITEM[id][0]] === a), on = all.filter((id) => auto.on[id] || is(id)), off = all.filter((id) => !on.includes(id)), own = auto.own.filter((r) => r.area === a || (a === P.AREAS[0] && !P.AREAS.includes(r.area))); return `<section class="pl-a"><h3>${esc(a.replace(',', ', '))} <small>${on.filter(is).length + own.filter((r) => !S.drop.includes(r.need)).length}가지</small></h3>${on.length || own.length ? `<ul class="pl-l">${on.map(row).join('')}${own.map((r) => `<li><label><input type="checkbox" data-pd="${esc(r.need)}"${S.drop.includes(r.need) ? '' : ' checked'}><span><b>${esc(r.need)}</b><small>지난 계획(${dot(g.last.date)})에서 이어 옴</small></span></label></li>`).join('')}</ul>` : ''}${off.length ? `<details><summary>더 넣기 ${off.length}가지</summary><ul class="pl-l">${off.map(row).join('')}</ul></details>` : ''}</section>`; }).join('')}`,
      keep: (b) => { S.svc = b.querySelector('[data-svc]').value.trim(); b.querySelectorAll('[data-pn]').forEach((c) => { const id = c.dataset.pn; if (c.checked === !!auto.on[id]) delete S.pick[id]; else S.pick[id] = c.checked; }); S.drop = Array.from(b.querySelectorAll('[data-pd]')).filter((c) => !c.checked).map((c) => c.dataset.pd); },
      change: (e) => { const c = e.target; if (c.dataset.kin && c.checked) c.closest('.au-b').querySelectorAll(`[data-kin="${c.dataset.kin}"]`).forEach((q) => { if (q !== c) q.checked = false; }); const s = c.closest('.pl-a'); if (s) s.querySelector('h3 small').textContent = `${s.querySelectorAll('input:checked').length}가지`; return false; },
      make: () => P.write(Object.assign({}, g, { kind, date: o.date, use: S.svc, by, pick: S.pick, drop: S.drop })) });
  }
  Object.assign(U, { plan });
})();
