/* 상담녹음 글을 읽어 바로 업무수행일지로 쓰는 일. 이름과 이야기는 모두 지어낸 것이다 */
const test = require('node:test'), assert = require('node:assert/strict'), P = '../assets/js/';
['form-kit', 'form-specs', 'gather', 'talk-file', 'auto-duty', 'talk-read'].forEach((f) => { try { require(P + f + '.js'); } catch (e) { if (f !== 'gather') throw e; } });
const L = globalThis.LTC, T = L.talkFile, R = L.talkRead, A = L.autoDuty, K = L.formKit;
const read = (t) => R.read(T.turns(t), { staff: [] }), key = (re) => K.keyOf(K.SPECS.duty, re);
const write = (t, g, x) => { const o = A.compose(Object.assign({ date: '2026-12-10', weekly: [], talks: [] }, g), Object.assign({ pieces: read(t).pieces, refs: [], src: '상담녹음', full: true }, x)); o.by = Object.fromEntries(o.cells.map((c) => [c.id, c])); return o; };
const SAY = '어르신 식사는 잘 하세요? 네 밥은 잘 먹어요. 밤에 잠은 잘 주무세요? 자꾸 깨서 잘 못 자요. 무릎은 어떠세요? 무릎이 아파요.';
test('말한 사람이 나뉘지 않은 글도 앞뒤를 보고 정한다', () => { const r = read(SAY); assert.ok(r.pieces.length >= 3); assert.ok(r.pieces.every((p) => p.by === '수급자')); });
test('들은 말을 정해 둔 문장으로 옮기고, 한 칸에 상태와 필요한 도움을 잇는다', () => { const o = write(SAY); assert.match(o.by.eat.value, /^식사는 잘 하고 있음\. .*살필 필요가 있음\.$/); assert.match(o.by.body.value, /무릎 통증을 호소함\./); assert.match(o.by.act.value, /잠을 깊이 자지 못하고 있음\. .*잠들/); assert.match(o.by.sum.value, /수면 불편/); });
test('다른 집 이야기와 만약 이야기는 적지 않는다', () => { const r = read('옆집 할머니는 허리가 아파서 못 걸어요. 혹시 입맛이 없으면 죽을 드셔도 돼요. 네 밥은 잘 먹어요.'); assert.deepEqual(r.pieces.filter((p) => p.item !== 'told').map((p) => p.text), ['식사를 잘 한다']); });
test('이야기가 없던 칸은 지난 일지의 상태로 채우고 확인할 것에 남긴다', () => { const o = write(SAY, { last: { id: 'x', date: '2026-11-10', form: { [key(/2\) 세수하기/)]: 1, [key(/3\) 양치질하기/)]: 1 } } }); assert.ok(o.by.wash.value); assert.equal(o.by.wash.trend, 0); assert.ok(o.ask.some((a) => /채운 칸.*위생관리/.test(a))); assert.ok(o.by.wc.none); });
test('견줄 기록이 없으면 나빠졌다고도 그대로라고도 하지 않는다', () => { const o = write(SAY); assert.equal(o.by.body.trend, null); assert.ok(o.by.want.none && o.by.again.none); });
test('나빠지거나 새로 바라는 것이 없으면 급여제공계획은 유지로 두고 확인을 부탁한다', () => { const o = write('식사는 잘 하세요? 네 밥은 잘 먹어요.', { plan: { date: '2026-09-01', form: {} } }); assert.equal(o.by.again.value, 0); assert.ok(o.ask.some((a) => /재작성 여부: 유지로 두었습니다/.test(a))); });
test('상태 이야기가 없는 통화는 유지로 채우지 않는다', () => { const o = write('지금 댁에 계세요? 네 있어요. 달력 하나 가져다주세요.', { last: { id: 'x', date: '2026-11-10', form: { [key(/2\) 세수하기/)]: 1 } }, plan: { date: '2026-09-01', form: {} } }); assert.ok(o.cells.slice(0, 9).every((c) => c.trend === null || c.trend === undefined)); assert.ok(o.by.want.none && o.by.again.none); });
test('급여제공기록의 특이사항은 읽지 않는다', () => { const l = A.refsOf({ date: '2026-12-10', visits: { memos: [{ date: '2026-12-01', t: '낮에 산책을 다녀옴' }] }, weekly: [], talks: [] }); assert.deepEqual(l, []); });
test('글로 바꾼 때가 아니라 녹음한 때를 읽는다', () => { const w = T.whenIn('음성 261210_143205 (transcribed on 31-Dec-2026 18-07-29).txt'); assert.equal(w.date, '2026-12-10'); assert.match(String(w.time), /14:32/); });
test('이름의 시각이 끝낸 때여도 방문을 찾는다', () => { const d = { clients: [{ id: 'a', name: '강보리' }], staff: [], trips: { plans: [{ staffId: 's', visits: [{ clientId: 'a', day: '2026-12-10', start: '14:00' }] }] } }; const m = T.match(d, { date: '2026-12-10', time: '14:50', min: 45 }, '음성.txt', ''); assert.ok(m); });
test('같은 끝맺음을 아홉 칸에 되풀이하지 않는다', () => { const o = write('식사는 잘 하세요? 네 밥은 잘 먹어요. 화장실은 혼자 가세요? 네 혼자 다녀요. 약은 드세요? 약은 꼬박꼬박 먹어요.'), l = o.cells.slice(0, 9).map((c) => String(c.value || '').split('. ').pop()).filter(Boolean); assert.equal(new Set(l).size, l.length); });
