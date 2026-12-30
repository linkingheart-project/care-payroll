/* 라벨지: A4 라벨 용지에 주소나 비품 이름을 찍는다. LTC.labels.open({ title, heads, items: [{ id, cells, on, no, lines }], none }) */
(function (root) {
  const LTC = root.LTC = root.LTC || {};
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  /* 줄 × 칸과 한 칸의 크기(mm). x는 옆 칸과의 틈. 남는 폭과 높이는 용지 둘레에 고르게 둔다 */
  const SIZES = { 8: { c: 2, r: 4, w: 99.1, h: 67.7, x: 2.5 }, 12: { c: 2, r: 6, w: 99.1, h: 42.3, x: 2.5 }, 14: { c: 2, r: 7, w: 99.1, h: 38.1, x: 2.5 }, 16: { c: 2, r: 8, w: 99.1, h: 33.9, x: 2.5 }, 24: { c: 3, r: 8, w: 63.5, h: 33.9, x: 2.5 } };
  const sizeList = () => Object.keys(SIZES).map((k) => { const s = SIZES[k]; return [k, `${k}칸 (${s.w}×${s.h}mm)`]; });
  /* 이미 쓴 칸(skip)만큼 비우고 채운다. 한 장씩 */
  function pages(list, size, skip) {
    const s = SIZES[size] || SIZES[16], n = s.c * s.r, all = Array(Math.max(0, Math.min(n - 1, Number(skip) || 0))).fill(null).concat(list), out = [];
    if (!list.length) return out;
    for (let i = 0; i < all.length; i += n) out.push(all.slice(i, i + n));
    const left = ((210 - s.c * s.w - (s.c - 1) * s.x) / 2).toFixed(2), top = ((297 - s.r * s.h) / 2).toFixed(2);
    return out.map((one) => `<section class="pp label" style="padding:${top}mm ${left}mm 0"><div class="lab-g" style="grid-template-columns:repeat(${s.c},${s.w}mm);grid-auto-rows:${s.h}mm;column-gap:${s.x}mm">${one.map((x) => (x ? `<div class="lab${s.w < 80 ? ' small' : ''}">${x.lines.filter(([, t]) => t).map(([k, t]) => `<p class="lab-${k}">${esc(t)}</p>`).join('')}</div>` : '<div class="lab"></div>')).join('')}</div></section>`);
  }
  /* 청구서를 받을 분: 보호자가 있으면 보호자, 없으면 수급자 본인 */
  function address(c) {
    const to = c.guardian ? `${c.guardian}${c.guardianRel ? ` (${c.name} 님 ${c.guardianRel})` : ` (${c.name} 님 보호자)`}` : c.name;
    return [['a', c.addr || ''], ['n', `${to} 귀하`]];
  }
  const goods = (g, org) => [['o', org || ''], ['n', g.name], ['s', [g.kind, g.model].filter(Boolean).join(' · ')], ['s', [g.place, g.date ? `산 날 ${g.date.replace(/-/g, '.')}` : ''].filter(Boolean).join(' · ')]];
  function open(o) {
    const K = LTC.kit, can = o.items.filter((x) => !x.no);
    K.win(o.title, `${o.items.length ? `<div class="scroll lab-pick"><table class="bd v2 lk" data-nonum><thead><tr><th scope="col"><input type="checkbox" id="lab-all" aria-label="모두 고르기"></th>${o.heads.map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${o.items.map((x) => `<tr><td><input type="checkbox" name="lab" value="${esc(x.id)}"${x.on && !x.no ? ' checked' : ''}${x.no ? ' disabled' : ''} aria-label="${esc(x.cells[0])} 고르기"></td>${x.cells.map((c, i) => (i ? `<td class="l">${esc(c) || '–'}</td>` : `<th scope="row">${esc(c)}</th>`)).join('')}</tr>`).join('')}</tbody></table></div><p class="hint" id="lab-n" role="status"></p>` : `<p>${esc(o.none)}</p>`}`,
      o.items.length ? '<button type="submit" class="btn main">라벨 미리보기</button>' : '', (form, el, dlg) => {
        if (!o.items.length) return;
        const boxes = Array.from(form.querySelectorAll('[name=lab]:not(:disabled)')), all = form.querySelector('#lab-all'), picked = () => boxes.filter((b) => b.checked).map((b) => b.value);
        const say = () => { const n = picked().length; all.checked = n > 0 && n === boxes.length; all.indeterminate = n > 0 && n < boxes.length; form.querySelector('#lab-n').textContent = `${n}개를 골랐습니다.${can.length < o.items.length ? ` ${o.lack} ${o.items.length - can.length}명은 고를 수 없습니다.` : ''}`; };
        all.addEventListener('change', () => { boxes.forEach((b) => { b.checked = all.checked; }); say(); }); form.addEventListener('change', say); say();
        form.addEventListener('submit', () => {
          const ids = picked(); if (!ids.length) { LTC.ui.toast('라벨을 만들 줄을 골라 주세요.'); return; } dlg.close();
          const rows = o.items.filter((x) => ids.includes(x.id)), skips = (v) => { const s = SIZES[v.size] || SIZES[16]; return Array.from({ length: s.c * s.r }, (_, i) => [String(i), i ? `${i}칸 씀` : '새 용지']); };
          LTC.print.open({ title: o.title, sign: false, start: { size: '16', skip: '0', copy: '1' }, fields: (v) => [['size', '라벨 용지', sizeList()], ['skip', '이미 쓴 칸', skips(v)], ['copy', '한 줄에', ['1', '2', '3', '5', '10'].map((n) => [n, `${n}장`])]],
            jobs: (v) => pages(rows.flatMap((x) => Array(Number(v.copy) || 1).fill(x)), v.size, v.skip).map((h) => () => h) });
        });
      });
  }
  LTC.labels = { SIZES, sizeList, pages, address, goods, open };
  if (typeof module === 'object') module.exports = LTC;
})(typeof window === 'undefined' ? globalThis : window);
