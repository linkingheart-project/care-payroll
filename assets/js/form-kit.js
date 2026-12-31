/* 공단 서식 그대로 체크하고 적는 입력 틀. 서식 한 장을 '구역 → 줄'로 적어 두면 화면(체크 칸·적는 칸)을 그리고, 적은 값을 모으고, 한 줄 요약을 만든다.
   줄: ['h', 소제목] · ['c', 이름, [보기]] 여러 개 체크 · ['r', 이름, [보기]] 하나만 · ['s', 이름] 0~3 척도 · ['t', 이름] 한 줄 · ['T', 이름] 여러 줄
       ['e', 이름] 유지·악화·호전 + 판단근거 · ['g', 이름, [칸 이름]] 줄을 늘리는 표 · ['d', 이름] 날짜 · ['k', 이름] 손으로 그리는 칸
       ['n', 이름, 최고점, {ck: [맞힌 것]} | {pick: [고를 것]} | {cnt: [[개수, 점수]], unit}] 답을 체크하면 점수가 저절로 나오는 줄(답은 '이름표:ok'에). 구역의 no는 순서를 바꿔도 이름표를 지키는 번호
   보기 글자 끝의 '_' 는 괄호 안에 적는 칸, '>[가|나]' 는 딸린 체크 칸, 맨 앞 '=' 는 체크 없이 적기만 하는 칸. 줄 끝의 'R'·'B' 는 평가 필수(빨강)·모니터링(파랑) 별표.
   화면과 무관한 부분(값 모으기 뺀 전부)은 시험할 수 있게 순수 함수로 둔다 */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const flat = (s) => String(s == null ? '' : s).replace(/[\s·.,()\/]/g, '');
  const SCALE = ['⓪', '①', '②', '③'], TREND = ['유지', '악화', '호전'], HELP = ['혼자 함', '지시·준비 도움', '직접·부축 도움', '전혀 못 함'], PH = { '식사제공 유의사항': '기피식품과 까닭 (없으면 없음)' };
  const opt = (o) => { const m = /^(=?)(.*?)(_?)(?:>\[(.*)\])?$/.exec(o); return { only: !!m[1], label: m[2], text: !!m[3], sub: m[4] ? m[4].split('|') : null }; };
  /* 서식의 모든 줄에 이름표(key)를 붙여 펼친다 → [{sec, secNo, area, sub, type, label, key, opts, cols, star}] */
  function rowsOf(spec) {
    const out = [];
    spec.sections.forEach((s, si) => { let sub = ''; (s.rows || []).forEach((r) => {
      if (r[0] === 'h') { sub = r[1]; out.push({ sec: s.t, secNo: si, type: 'h', label: r[1], hint: r[2] || '' }); return; }
      const no = s.no === undefined ? si : s.no, star = typeof r[r.length - 1] === 'string' && /^[RB]$/.test(r[r.length - 1]) ? r[r.length - 1] : '';
      out.push({ sec: s.t, secNo: si, hint: r[0] === 'k' ? r[2] || '' : '', area: r.area || s.area || '', sub, type: r[0], label: r[1], key: `${no}|${flat(sub)}|${flat(r[1])}`, opts: r[0] === 'c' || r[0] === 'r' ? r[2].map(opt) : null, cols: r[0] === 'g' ? r[2] : null, pts: r[0] === 'p' ? r[2] : null, max: r[0] === 'n' ? r[2] : null, by: r[0] === 'n' && r[3] && typeof r[3] === 'object' ? r[3] : null, star });
    }); });
    return out;
  }
  const starOf = (s) => (s === 'R' ? ' <b class="req" title="평가 매뉴얼 필수사항">*</b>' : s === 'B' ? ' <b class="req blue" title="모니터링 점검항목">*</b>' : '');
  /* 표의 칸 너비(%): 글이 긴 칸은 넓게, 횟수나 시간처럼 짧은 칸은 좁게 */
  function widths(cols, list) {
    const w = cols.map((c, j) => { const len = Math.max(...list.map((row) => String(row[j] || '').length), 0), head = Math.max(...String(c).split(/\s+/).map((x) => x.length)); return Math.min(15, Math.max(4.6, head * 1.5, 2.2 * Math.sqrt(len) + 1.8)); }), sum = w.reduce((a, b) => a + b, 0);
    return w.map((x) => Math.round(x / sum * 1000) / 10);
  }
  /* 그린 획 → 점판 위의 그림 */
  const sketch = (d) => `<svg viewBox="0 0 300 300">${Array.from({ length: 25 }, (_, i) => `<circle cx="${30 + (i % 5) * 60}" cy="${30 + Math.floor(i / 5) * 60}" r="2.5" fill="#8a97aa"/>`).join('')}<path d="${/^[ML\d ]{4,20000}$/.test(d || '') ? d : ''}" fill="none" stroke="#1f2937" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  /* 화면 그리기. form: 적어 둔 값 */
  function render(spec, form) {
    const v = form || {}, rows = rowsOf(spec); let html = '', sec = -1, headSec = -1;
    const cols = Array.from(new Set(rows.filter((r) => r.type === 'p').reduce((a, r) => a.concat(r.pts.map((p) => p[1])), []))).sort((a, b) => b - a); // 점수 칸: 높은 점수부터
    rows.forEach((r) => {
      if (r.secNo !== sec) { if (sec >= 0) html += '</section>'; sec = r.secNo; const s = spec.sections[sec]; html += `<section class="fk-sec"><h3>${esc(s.t)}${starOf(s.star)}${s.hint ? ` <span class="hint">${esc(s.hint)}</span>` : ''}</h3>`; }
      if (r.type === 'h') { html += `<h4>${esc(r.label)}${r.hint ? ` <span class="hint">${esc(r.hint)}</span>` : ''}</h4>`; return; }
      const k = esc(r.key), lab = `<span class="fk-l">${esc(r.label)}${starOf(r.star)}</span>`;
      if (r.type === 'c' || r.type === 'r') {
        const on = [].concat(v[r.key] === undefined ? [] : v[r.key]).map(String);
        html += `<div class="fk-row" role="group" aria-label="${esc(r.label)}">${lab}<div class="fk-o">${r.opts.map((o, i) => {
          const subs = o.sub ? `<span class="fk-sub">(${o.sub.map((x, j) => `<label><input type="checkbox" name="${k}>${i}" value="${j}"${[].concat(v[`${r.key}>${i}`] || []).map(String).includes(String(j)) ? ' checked' : ''}> ${esc(x)}</label>`).join('')})</span>` : '';
          const tx = o.text || o.only ? `<input type="text" class="fk-in"${o.only ? '' : ' data-may'} name="${k}:${i}" value="${esc(v[`${r.key}:${i}`] || '')}" aria-label="${esc(r.label + ' ' + o.label)}"${PH[o.label] ? ` placeholder="${esc(PH[o.label])}"` : ''}>` : '';
          return o.only ? `<span class="fk-ck">${esc(o.label)} ${tx}</span>` : `<span class="fk-ck"><label><input type="${r.type === 'r' ? 'radio' : 'checkbox'}" name="${k}" value="${i}"${on.includes(String(i)) ? ' checked' : ''}> ${esc(o.label)}</label>${tx}${subs}</span>`; }).join('')}</div></div>`;
      } else if (r.type === 's') {
        html += `<div class="fk-row fk-s" role="group" aria-label="${esc(r.label)}">${lab}<div class="fk-o">${SCALE.map((x, i) => `<label class="fk-n"><input type="radio" name="${k}" value="${i}"${String(v[r.key]) === String(i) ? ' checked' : ''}> ${x} <span>${HELP[i]}</span></label>`).join('')}</div></div>`;
      } else if (r.type === 'e') {
        html += `<div class="fk-row" role="group" aria-label="${esc(r.label)}">${lab}<div class="fk-o">${TREND.map((x, i) => `<label class="fk-n"><input type="radio" name="${k}" value="${i}"${String(v[r.key]) === String(i) ? ' checked' : ''}> ${x}</label>`).join('')}<textarea class="fk-in wide" rows="1" name="${k}:why" placeholder="판단근거" aria-label="${esc(r.label)} 판단근거">${esc(v[`${r.key}:why`] || '')}</textarea></div></div>`;
      } else if (r.type === 'p') { // 점수가 붙은 보기 가운데 하나
        if (headSec !== r.secNo) { headSec = r.secNo; html += `<div class="fk-row fk-p fk-ph" aria-hidden="true"><span class="fk-l">구분</span><div class="fk-o" style="--n:${cols.length}">${cols.map((n) => `<b>${n}점</b>`).join('')}</div></div>`; } // 서식 표의 머리 줄
        html += `<div class="fk-row fk-p" role="group" aria-label="${esc(r.label)}">${lab}<div class="fk-o" style="--n:${cols.length}">${r.pts.map(([t, n, d]) => `<label class="fk-pt" style="--c:${cols.indexOf(n) + 1}"${d ? ` title="${esc(d)}"` : ''}><input type="radio" name="${k}" value="${n}" data-fkpt aria-label="${n}점 ${esc(t)}"${String(v[r.key]) === String(n) ? ' checked' : ''}> <span>${esc(t)}</span>${d ? `<span class="hint">${esc(d)}</span>` : ''}</label>`).join('')}</div></div>`;
      } else if (r.type === 'n' && r.by) { // 답을 체크하면 점수가 나온다
        const w = v[`${r.key}:ok`], a = r.by, on = [].concat(w === undefined ? [] : w).map(String), pts = [['', '고르기'], ['2', '스스로 떠올림'], ['1', '보기에서 고름'], ['0', '못 함']];
        const ans = a.ck ? a.ck.map((t, i) => `<label class="fk-n"><input type="checkbox" name="${k}:ok" value="${i}" data-fkq${on.includes(String(i)) ? ' checked' : ''}> ${esc(t)}</label>`).join('') : a.pick ? a.pick.map((t, i) => `<label class="fk-n">${esc(t)} <select name="${k}:ok" data-fkq aria-label="${esc(`${r.label} ${t}`)}">${pts.map(([n, l]) => `<option value="${n}"${String((Array.isArray(w) ? w : [])[i] === undefined ? '' : w[i]) === n ? ' selected' : ''}>${l}</option>`).join('')}</select></label>`).join('') : a.cnt ? `<label class="fk-n">말한 ${esc(a.unit)} <input type="number" class="fk-in" min="0" max="99" name="${k}:ok" data-fkq value="${w === undefined ? '' : esc(w)}"> 개</label>` : '';
        html += `<div class="fk-row fk-q" role="group" aria-label="${esc(r.label)}">${lab}<div class="fk-o"><span class="fk-qa" data-may>${ans}${a.hint ? `<span class="hint">${esc(a.hint)}</span>` : ''}</span><span class="fk-qs"><input type="number" class="fk-in" name="${k}" data-fkpt min="0" max="${r.max}" step="1" aria-label="${esc(r.label)} 점수" value="${v[r.key] === undefined ? '' : esc(v[r.key])}"> / ${r.max}점</span></div></div>`;
      } else if (r.type === 'k') { // 손으로 그리는 칸 (5×5 점판)
        const d = /^[ML\d ]{4,20000}$/.test(v[r.key] || '') ? v[r.key] : '';
        html += `<div class="fk-row fk-k" role="group" aria-label="${esc(r.label)}">${lab}<div class="fk-o"><div class="sg-pad fk-draw" data-sg="${k}" role="img" aria-label="${esc(r.label)} 그리는 칸">${sketch(d)}</div><span class="fk-kr">${r.hint ? `<span class="hint">${esc(r.hint)}</span>` : ''}<button type="button" class="btn small" data-fkwipe="${k}">다시 그리기</button></span></div></div>`;
      } else if (r.type === 'd') {
        html += `<label class="fk-row">${lab}<span class="fk-o"><input type="date" class="fk-in" name="${k}" value="${esc(v[r.key] || '')}"></span></label>`;
      } else if (r.type === 'n') { // 점수를 숫자로 적기
        html += `<label class="fk-row fk-num">${lab}<span class="fk-o"><input type="number" class="fk-in" name="${k}" data-fkpt min="0"${r.max ? ` max="${r.max}"` : ''} value="${v[r.key] === undefined ? '' : esc(v[r.key])}">${r.max ? `<span class="hint">/ ${r.max}점</span>` : ''}</span></label>`;
      } else if (r.type === 't') {
        html += `<label class="fk-row">${lab}<textarea class="fk-in wide" rows="1" name="${k}">${esc(v[r.key] || '')}</textarea></label>`;
      } else if (r.type === 'T') {
        html += `<label class="fk-row fk-T">${lab}<textarea name="${k}" rows="3">${esc(v[r.key] || '')}</textarea></label>`;
      } else if (r.type === 'g') {
        const list = Array.isArray(v[r.key]) && v[r.key].length ? v[r.key] : [r.cols.map(() => '')];
        const W = widths(r.cols, list), dup = flat(r.sec).includes(flat(r.label)); // 구역 제목과 같은 이름은 다시 보이지 않는다
        html += `<div class="fk-row fk-g">${dup ? lab.replace('fk-l', 'fk-l sr') : lab}<div class="scroll"><table class="fk-t" data-fkg="${k}" data-sort-keep><colgroup>${W.map((w) => `<col style="width:${w}%">`).join('')}<col style="width:30px"></colgroup><thead><tr>${r.cols.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}<th scope="col"></th></tr></thead><tbody>${list.map((row, at) => `<tr>${r.cols.map((c, j) => `<td><textarea rows="1" aria-label="${esc(c)}"${at && !row[j] && row.some(Boolean) ? ' placeholder="〃"' : ''}>${esc(row[j] || '')}</textarea></td>`).join('')}<td><button type="button" class="fk-x" data-fkdel aria-label="줄 지우기" title="줄 지우기">×</button></td></tr>`).join('')}</tbody></table></div><button type="button" class="btn small" data-fkadd="${k}">줄 더하기</button></div>`;
      }
    });
    return `<div class="fk">${html}${sec >= 0 ? '</section>' : ''}</div>`;
  }
  /* 화면에서 값 모으기 (box: 그린 곳) */
  function collect(spec, box) {
    const out = {}, q = (n) => Array.from(box.querySelectorAll(`[name="${n.replace(/"/g, '\\"')}"]`));
    rowsOf(spec).forEach((r) => {
      if (r.type === 'c' || r.type === 'r') {
        const on = q(r.key).filter((x) => x.checked).map((x) => Number(x.value)); if (on.length) out[r.key] = r.type === 'r' ? on[0] : on;
        r.opts.forEach((o, i) => { if (o.text || o.only) { const t = (q(`${r.key}:${i}`)[0] || {}).value || ''; if (t.trim()) out[`${r.key}:${i}`] = t.trim(); } if (o.sub) { const s = q(`${r.key}>${i}`).filter((x) => x.checked).map((x) => Number(x.value)); if (s.length) out[`${r.key}>${i}`] = s; } });
      } else if (r.type === 's' || r.type === 'e') { const on = q(r.key).find((x) => x.checked); if (on) out[r.key] = Number(on.value); if (r.type === 'e') { const t = (q(`${r.key}:why`)[0] || {}).value || ''; if (t.trim()) out[`${r.key}:why`] = t.trim(); } }
      else if (r.type === 'p') { const on = q(r.key).find((x) => x.checked); if (on) out[r.key] = Number(on.value); }
      else if (r.type === 'n') { const t = (q(r.key)[0] || {}).value; if (t !== '' && t !== undefined && isFinite(Number(t))) out[r.key] = Number(t);
        if (r.by) { const l = q(`${r.key}:ok`), a = r.by, w = a.ck ? l.filter((x) => x.checked).map((x) => Number(x.value)) : a.pick ? l.map((x) => (x.value === '' ? '' : Number(x.value))) : l[0] && l[0].value !== '' ? Number(l[0].value) : undefined; if (Array.isArray(w) ? w.some((x) => x !== '') : w !== undefined) out[`${r.key}:ok`] = w; } }
      else if (r.type === 'k') { const p = box.querySelector(`[data-sg="${r.key.replace(/"/g, '\\"')}"] path`), d = p ? p.getAttribute('d') : ''; if (/^[ML\d ]{4,20000}$/.test(d || '')) out[r.key] = d; }
      else if (r.type === 't' || r.type === 'T' || r.type === 'd') { const t = (q(r.key)[0] || {}).value || ''; if (t.trim()) out[r.key] = t.trim(); }
      else if (r.type === 'g') { const tb = box.querySelector(`[data-fkg="${r.key.replace(/"/g, '\\"')}"] tbody`); const list = tb ? Array.from(tb.rows).map((tr) => Array.from(tr.querySelectorAll('textarea')).map((x) => x.value.trim())).filter((row) => row.some(Boolean)) : []; if (list.length) out[r.key] = list; }
    });
    return out;
  }
  /* 값 몇 개를 그려 둔 화면에 넣는다. values: {이름표: 값} (collect와 같은 모양) */
  function fill(spec, box, values) {
    const q = (n) => Array.from(box.querySelectorAll(`[name="${n.replace(/"/g, '\\"')}"]`)), text = (n, s) => { const e = q(n)[0]; if (e) e.value = s || ''; };
    rowsOf(spec).forEach((r) => {
      if (r.type === 'e' && values[`${r.key}:why`] !== undefined) text(`${r.key}:why`, values[`${r.key}:why`]); if (values[r.key] === undefined) return; const v = values[r.key];
      if (r.type === 'c' || r.type === 'r' || r.type === 's' || r.type === 'e') { const on = [].concat(v).map(String); q(r.key).forEach((x) => { x.checked = on.includes(x.value); });
        if (r.opts) r.opts.forEach((o, i) => { if (o.text || o.only) text(`${r.key}:${i}`, values[`${r.key}:${i}`]); if (o.sub) { const s = [].concat(values[`${r.key}>${i}`] || []).map(String); q(`${r.key}>${i}`).forEach((x) => { x.checked = s.includes(x.value); }); } }); }
      else if (r.type === 'g') { const tb = box.querySelector(`[data-fkg="${r.key.replace(/"/g, '\\"')}"] tbody`); if (!tb) return; while (tb.rows.length < v.length) tb.appendChild(tb.rows[0].cloneNode(true)); while (tb.rows.length > Math.max(1, v.length)) tb.removeChild(tb.rows[tb.rows.length - 1]); Array.from(tb.rows).forEach((tr, i) => tr.querySelectorAll('textarea').forEach((x, j) => { x.value = (v[i] || [])[j] || ''; })); }
      else text(r.key, v);
    });
  }
  /* 답을 체크하면 점수를 채우고, 그리는 칸을 움직인다 */
  const scoreBy = (a, w) => (a.ck ? w.length : a.pick ? w.reduce((x, y) => x + (Number(y) || 0), 0) : ((a.cnt || []).find((c) => Number(w) >= c[0]) || [0, 0])[1]);
  function bind(spec, box) {
    box.addEventListener('input', (e) => { if (!e.target.hasAttribute || !e.target.hasAttribute('data-fkq')) return; const key = e.target.name.replace(/:ok$/, ''), r = rowsOf(spec).find((x) => x.key === key), w = collect(spec, box)[`${key}:ok`], s = Array.from(box.querySelectorAll('[data-fkpt]')).find((x) => x.name === key); if (!r || !s) return; s.value = w === undefined ? (r.by.ck ? 0 : '') : Math.min(r.max, scoreBy(r.by, w)); s.dispatchEvent(new Event('change', { bubbles: true })); });
    box.addEventListener('click', (e) => { const b = e.target.closest('[data-fkwipe]'); if (b) { b.closest('.fk-row').querySelector('path').setAttribute('d', ''); b.dispatchEvent(new Event('input', { bubbles: true })); } });
    box.querySelectorAll('.fk-draw').forEach((el) => { const path = el.querySelector('path'); let on = false, last = null;
      const at = (e) => { const b = el.querySelector('svg').getBoundingClientRect(); return [(e.clientX - b.left) / b.width * 300, (e.clientY - b.top) / b.height * 300].map((x) => Math.max(0, Math.min(300, Math.round(x)))); };
      el.addEventListener('pointerdown', (e) => { if (el.classList.contains('off') || e.button) return; e.preventDefault(); on = true; try { el.setPointerCapture(e.pointerId); } catch (x) { /* 못 잡아도 그린다 */ } last = at(e); path.setAttribute('d', `${path.getAttribute('d') || ''}M${last.join(' ')}L${last.join(' ')}`); });
      el.addEventListener('pointermove', (e) => { if (!on) return; const p = at(e); if (Math.abs(p[0] - last[0]) + Math.abs(p[1] - last[1]) < 3) return; last = p; const d = path.getAttribute('d'); if (d.length < 19900) path.setAttribute('d', `${d}L${p.join(' ')}`); });
      ['pointerup', 'pointercancel'].forEach((n) => el.addEventListener(n, () => { if (on) el.dispatchEvent(new Event('input', { bubbles: true })); on = false; })); });
  }
  /* 줄 더하기·지우기 단추. 누른 것이 이 틀의 단추였으면 true */
  function click(e) {
    const add = e.target.closest('[data-fkadd]'), del = e.target.closest('[data-fkdel]');
    if (add) { const tb = add.parentNode.querySelector('tbody'), tr = tb.rows[tb.rows.length - 1].cloneNode(true); tr.querySelectorAll('textarea').forEach((x) => { x.value = ''; }); tb.appendChild(tr); return true; }
    if (del) { const tr = del.closest('tr'), tb = tr.parentNode; if (tb.rows.length > 1) tb.removeChild(tr); else tr.querySelectorAll('textarea').forEach((x) => { x.value = ''; }); return true; }
    return false;
  }
  /* 한 줄의 값 → 읽는 글. 없으면 '' */
  function say(r, v) {
    if (r.type === 'c' || r.type === 'r') {
      const on = [].concat(v[r.key] === undefined ? [] : v[r.key]).map(Number);
      const parts = r.opts.map((o, i) => { const t = v[`${r.key}:${i}`], s = (v[`${r.key}>${i}`] || []).map((j) => o.sub[j]).join('·'); if (o.only) return t ? `${o.label} ${t}` : ''; if (!on.includes(i)) return ''; return o.label + (t || s ? ` (${[t, s].filter(Boolean).join(', ')})` : ''); }).filter(Boolean);
      return parts.join(', ');
    }
    if (r.type === 'p') { const o = r.pts.find((x) => x[1] === v[r.key]); return v[r.key] === undefined ? '' : `${v[r.key]}점${o ? ` (${o[0]})` : ''}`; }
    if (r.type === 'n') { if (v[r.key] === undefined) return ''; const w = v[`${r.key}:ok`], a = r.by || {}, t = a.ck ? (w || []).map((i) => a.ck[i]).join('·') : a.pick ? (w || []).map((x, i) => (x === '' || x === null ? '' : `${a.pick[i]} ${['못 함', '보기에서 고름', '스스로 떠올림'][x]}`)).filter(Boolean).join(', ') : a.cnt && w !== undefined ? `${w}개` : ''; return `${v[r.key]}점${r.by ? ` / ${r.max}점` : ''}${t ? ` (${t})` : ''}`; }
    if (r.type === 'k') return /^[ML\d ]{4,20000}$/.test(v[r.key] || '') ? '화면에 그림' : '';
    if (r.type === 'd') return String(v[r.key] || '').replace(/-/g, '.');
    if (r.type === 's') return v[r.key] === undefined ? '' : ['혼자 할 수 있음', '지시(준비) 도움', '직접(부축) 도움', '전혀 못함'][v[r.key]];
    if (r.type === 'e') return v[r.key] === undefined && !v[`${r.key}:why`] ? '' : [TREND[v[r.key]], v[`${r.key}:why`]].filter(Boolean).join(' · ');
    if (r.type === 'g') return (v[r.key] || []).map((row) => row.filter(Boolean).join(' / ')).join('\n');
    return v[r.key] || '';
  }
  /* 적은 값 → 구역(area)마다 읽는 글 {area: 글} */
  function areasOf(spec, form) {
    const out = {}, v = form || {};
    rowsOf(spec).forEach((r) => { if (r.type === 'h' || !r.area) return; const t = say(r, v); if (!t) return; const line = /판단근거|종합의견/.test(r.label) ? (/종합의견/.test(r.label) ? t : `판단근거: ${t}`) : `${r.label.replace(/^\d+\)\s*/, '')}: ${t}`; out[r.area] = out[r.area] ? out[r.area] + '\n' + line : line; });
    return out;
  }
  /* 점수 칸(p·n)의 합. 하나도 안 적었으면 null */
  function total(spec, form) { const v = form || {}; let n = 0, any = false; rowsOf(spec).forEach((r) => { if ((r.type === 'p' || r.type === 'n') && v[r.key] !== undefined) { n += Number(v[r.key]) || 0; any = true; } }); return any ? n : null; }
  /* 점수 항목을 읽는 글로: '연령 2점, 배변 4점' */
  const scoreText = (spec, form) => rowsOf(spec).filter((r) => (r.type === 'p' || r.type === 'n') && (form || {})[r.key] !== undefined).map((r) => `${r.label} ${form[r.key]}점`).join(', ');
  const filled = (spec, form) => rowsOf(spec).filter((r) => r.type !== 'h' && say(r, form || {})).length;
  /* 별표 붙은 줄 가운데 비어 있는 것의 이름 */
  const missing = (spec, form) => rowsOf(spec).filter((r) => r.star === 'R' && !say(r, form || {})).map((r) => `${r.sec.replace(/^\d+\.\s*/, '')} ${r.label}`);
  /* 보기 글자로 체크하기(케어포 자료 맞추기용): 그 줄에 같은 보기가 있으면 체크하고 true */
  function tick(spec, form, labelRe, choice, memo) {
    const c = flat(choice); if (!c) return false;
    const rows = rowsOf(spec).filter((r) => (r.type === 'c' || r.type === 'r') && labelRe.test(r.label)); let hit = false;
    rows.forEach((r) => { if (hit) return; const i = r.opts.findIndex((o) => !o.only && (flat(o.label) === c || (c.length >= 2 && flat(o.label).startsWith(c)) || (flat(o.label).length >= 2 && c.startsWith(flat(o.label))))); if (i < 0) return; hit = true;
      if (r.type === 'r') form[r.key] = i; else form[r.key] = Array.from(new Set((form[r.key] || []).concat(i))).sort((a, b) => a - b);
      if (memo && r.opts[i].text) form[`${r.key}:${i}`] = memo; });
    return hit;
  }
  const keyOf = (spec, labelRe, secNo) => (rowsOf(spec).find((r) => r.type !== 'h' && labelRe.test(r.label) && (secNo === undefined || r.secNo === secNo)) || {}).key;
  LTC.formKit = { sketch, bind, scoreBy, total, scoreText, rowsOf, render, collect, fill, click, say, areasOf, filled, missing, tick, keyOf, SPECS: {} };
})(typeof window !== 'undefined' ? window : globalThis);
