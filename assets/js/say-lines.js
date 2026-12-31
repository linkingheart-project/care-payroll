/* 도움말·안내 글이 두 문장보다 길면 문장마다 줄을 바꾸고 앞에 ㆍ를 붙인다. 화면마다 따로 쓰지 않고 여기 한 곳에서 한다 */
(() => {
  const LTC = window.LTC = window.LTC || {}, SAY = 'p.hint,div.hint,small.hint,span.hint,.notice,p.lead,.pf-how,p.bw-mut,p.stHint,p.au-say,p.au-warn,p.up-note,p.cf-sum,p.pk-warn,p.bn-note,p.tr-say,dialog .body > p:not([class])';
  const SKIP = '.fk-o,.maps,.pp,.ppw,.lw-p,#lg-paper,[contenteditable],td,th', HOLD = 'p,div,ul,ol,dl,table,label,input,select,textarea,h2,h3';
  // 문장이 끝나는 곳: 한글이나 닫는 괄호·따옴표 뒤의 마침표와 빈칸. ‘2026. 1. 1.’ 같은 날짜와 ‘0.5점’은 나누지 않는다
  const CUT = /([가-힣)’”'"]\.)(\s+)/, parts = (t) => { const out = []; let s = t, m; while ((m = CUT.exec(s))) { const at = m.index + m[1].length + m[2].length; out.push(s.slice(0, at)); s = s.slice(at); } out.push(s); return out; }, done = (t) => /[가-힣)’”'"]\.\s*$/.test(t);
  function lines(el) {
    const all = el.textContent; if (!CUT.test(all) || !CUT.test(all.trim()) || el.closest(SKIP) || el.querySelector(HOLD) || el.querySelector(':scope > .ln, :scope > .lns')) return;
    const css = getComputedStyle(el), flex = /flex|grid/.test(css.display); if (css.display === '-webkit-box') return;
    const groups = [[]], tail = [], text = (g) => g.map((n) => n.textContent).join(''), last = () => groups[groups.length - 1];
    Array.from(el.childNodes).forEach((n) => {
      if (n.nodeType === 3) { parts(n.textContent).forEach((t) => { if (!t) return; if (!t.trim()) { last().push(document.createTextNode(t)); return; } if (done(text(last()))) groups.push([]); last().push(document.createTextNode(t)); }); return; }
      if (n.nodeType !== 1) return; if (n.tagName === 'BR') { groups.push([]); return; } const btn = n.matches('a.btn,button.btn') || !n.textContent.trim(); if (btn && flex) { tail.push(n); return; }
      if (!btn && done(text(last())) && /\s$/.test(text(last()))) groups.push([]); last().push(n);
    });
    const real = groups.filter((g) => text(g).trim()); if (real.length < 2) return;
    const rows = real.map((g) => { const s = document.createElement('span'); s.className = 'ln'; s.append(...g); return s; }); let put = rows; if (flex) { const w = document.createElement('span'); w.className = 'lns'; w.append(...rows); put = [w]; } el.replaceChildren(...put, ...tail);
  }
  LTC.sayLines = { parts, lines };
  if (typeof document === 'undefined' || !window.MutationObserver) return;
  const own = (n) => n.classList && (n.classList.contains('ln') || n.classList.contains('lns'));
  const see = (n) => { if (n.nodeType !== 1 || own(n)) return; if (n.matches(SAY)) lines(n); if (n.firstElementChild) n.querySelectorAll(SAY).forEach(lines); };
  const go = () => { see(document.body); new MutationObserver((l) => l.forEach((m) => { const t = m.target; if (t.nodeType === 1 && t.matches(SAY)) { lines(t); return; } m.addedNodes.forEach(see); })).observe(document.body, { childList: true, subtree: true }); };
  if (document.body) go(); else document.addEventListener('DOMContentLoaded', go);
})();
