/* 욕구사정 판단근거 여러 줄과 근거로 체크하기. 이름과 내용은 모두 지어낸 것이다 */
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
['tax-table', 'rates', 'engine', 'form-kit', 'form-specs', 'gather', 'auto-duty', 'need-lines', 'med-read', 'auto-need'].forEach((f) => require(path.join(__dirname, '../assets/js', f + '.js')));
const only = (t) => String(t || '').replace(/^[\s\S]*?판단근거: /, '').replace(/\n\n투약중인 약품[\s\S]*$/, '');
const LTC = globalThis.LTC, N = LTC.autoNeed, L = LTC.needLines, K = LTC.formKit, R = K.rowsOf(K.SPECS.need), row = (s, re) => R.find((r) => r.type !== 'h' && r.secNo === s && re.test(r.label)), k = (s, re) => row(s, re).key, full = (w, n) => (w.rows.find((r) => r.id === `s${n}`) || {}).value || '', sec = (w, n) => only(full(w, n));
const P = (t, l) => Object.fromEntries(K.rowsOf(K.SPECS[t]).filter((r) => r.type === 'p').map((r, i) => [r.key, l[i]]));
const F = { [k(1, /순환/)]: [0], [k(2, /몸 씻/)]: 2, [k(2, /배뇨기능/)]: [1], [k(3, /^보행상태/)]: [1], [k(3, /보장구/)]: [0] }, fall = { date: '2026-12-01', form: P('fall', [3, 0, 3, 2, 3, 2, 4]) }, sore = { date: '2026-12-01', form: P('sore', [3, 3, 3, 3, 2, 2]) };
const med = { on: [1], text: { 1: '고혈압(햇살내과의원, 월 1회)' }, lack: [], use: ['고혈압', '혈전 예방'], drugs: [{ name: '노바스크', use: '고혈압', mg: '5' }], from: ['2026-11-03'] };

test('한 줄에 한 문장이고, 다른 평가지에서 본 것을 함께 적는다', () => {
  const w = N.write(F, { docs: { fall, sore, med } }), l = sec(w, 3).split('\n'); assert.ok(l.length >= 4 && l.length <= 8); l.forEach((t) => assert.match(t, /[음함됨임]$/)); assert.ok(l.some((t) => /낙상위험도 평가\(2026\.12\.01\) 결과 17점으로 낙상 위험이 높은 상태임/.test(t)));
  w.rows.forEach((r) => { const a = only(r.value).split('\n'); assert.equal(new Set(a).size, a.length, '같은 줄이 두 번'); assert.ok(a.length <= 9); a.forEach((t) => assert.ok(!/해야 함|필요가 있음/.test(t), `돌봄 요령: ${t}`)); if (r.id !== 's8') assert.match(a[a.length - 1], /판단됨$/); assert.ok(!/undefined|null|NaN|\.\./.test(r.value)); }); assert.match(sec(w, 1), /투약 서류\(2026\.11\.03\) 확인 결과 고혈압과 혈전 예방 관련 약 1가지를 복용하고 있음/); assert.ok(!/판단근거:|^호흡|키\/체중/.test(full(w, 1)), '체크한 것을 옮겨 적지 않는다'); assert.match(full(w, 1), /[\s\S]+\n\n투약중인 약품\n노바스크 5mg \/ 혈압을 낮춤 \/ 어지러움, 두통, 부종 가능함$/); assert.ok(w.rows.find((r) => r.id === 's3').why.some((t) => t === '함께 본 낙상위험도: 2026.12.01'));
});
test('체크한 것이 없는 구역은 다른 평가지가 있어도 만들지 않는다', () => { const w = N.write({ [k(2, /몸 씻/)]: 2 }, { docs: { fall, sore, med } }); assert.equal(sec(w, 3), ''); assert.equal(sec(w, 7), ''); });
test('투약 서류가 없으면 평가지 글에 못 봤다는 말을 남기지 않고 복용하는 것만 적는다', () => {
  const v = { [k(1, /복약/)]: [1] }; [false, null].forEach((med) => { const s = sec(N.write(v, { docs: { med } }), 1); assert.ok(!/확인하지 못|투약 서류|사유, 병원명/.test(s)); assert.match(s, /정기적으로 약을 복용하고 있음/); });
});
test('근거로 체크: 비어 있는 칸만, 서류에 적힌 것만', () => {
  const e = L.evidence({}, { med, sore, fall, cog: null, duty: null }), of = (s, re) => e.find((q) => q.key === k(s, re)); assert.deepEqual(of(1, /복약/).value, [1]); assert.equal(L.valuesOf(e)[`${k(1, /복약/)}:1`], '고혈압(햇살내과의원, 월 1회)'); assert.match(of(1, /순환/).say, /^고혈압/); assert.deepEqual(of(1, /영양상태/).value, [1]);
  assert.equal(of(3, /낙상/), undefined, '넘어진 횟수는 위험도만으로 모른다'); assert.equal(of(5, /인지기능/), undefined); assert.equal(L.evidence(F, { med }).some((q) => q.key === k(1, /순환/)), false, '이미 고른 칸'); assert.deepEqual(L.evidence({}, {}), []);
});
test('업무수행일지의 같은 칸은 그대로 옮긴다', () => {
  const D = K.rowsOf(K.SPECS.duty), d = D.find((r) => r.type === 's' && /세수/.test(r.label)), e = L.evidence({}, { duty: { date: '2026-12-10', form: { [d.key]: 1 } } }); assert.equal(e.length, 1); assert.equal(e[0].key, k(2, /세수/)); assert.equal(e[0].value, 1); assert.equal(e[0].src, '업무수행일지 2026.12.10');
});
test('도움 동작을 서식에서 고른 만큼만 쓰고, 거주형태만 고르면 글이 깨지지 않는다', () => { const w = N.write({ [k(6, /동거인/)]: [8], [k(6, /주거형태/)]: [4] }, {}); w.rows.forEach((r) => assert.ok(!/undefined/.test(r.value))); });
test('체크한 것을 되풀이하지 않고 병·식사·약·생활을 이어 적으며, 질문지에서 받은 식사량도 쓴다', () => {
  const v = { [k(1, /뇌신경/)]: [1, 3], [k(1, /내분비/)]: [0], [k(1, /순환/)]: [0], [k(1, /복약/)]: [1], [k(1, /식사형태/)]: [0], [k(1, /영양상태/)]: [1], [k(5, /인지기능/)]: [1], [k(5, /심리증상/)]: [2], [k(3, /^보행상태/)]: [2], [k(2, /약 챙겨/)]: 1, [k(6, /혼자있음/)]: 0, [k(6, /동거인/)]: [1] }, ask = { date: '2026-12-02', ans: { by: 0, amount: 2, mix: 1 } }, w = N.write(v, { docs: { ask, med: false } }), a = sec(w, 1), b = sec(N.write(v, { docs: { med: false } }), 1);
  assert.match(a, /한 끼 식사량이 반 정도에 그치는/); assert.ok(!/반 정도/.test(b), '질문지가 없으면 식사량은 모른다'); assert.match(a, /당뇨가 있으나 식사량이 적어 약 복용 중 저혈당이 나타날 가능성이 있음/); assert.match(a, /치매로 기억력 저하가 있어 약 챙겨 먹기에/); assert.match(a, /우울증이 있고 의욕 저하가 함께 확인되어/); assert.match(sec(w, 6), /혼자 지내는 시간이 길어 낙상이나 응급상황에/);
  assert.ok(!/저혈당/.test(sec(N.write({ [k(1, /내분비/)]: [0], [k(1, /복약/)]: [1], [k(1, /영양상태/)]: [0] }, {}), 1)), '잘 드시면 적지 않는다'); assert.ok(w.rows.find((r) => r.id === 's1').why.some((t) => /보호자 질문지 답: 2026\.12\.02/.test(t)));
});
