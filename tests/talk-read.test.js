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
test('상태 이야기가 없는 통화도 특이사항이 없으면 유지로 체크하고, 욕구와 재작성 여부는 비워 둔다', () => { const o = write('지금 댁에 계세요? 네 있어요. 달력 하나 가져다주세요.', { last: { id: 'x', date: '2026-11-10', form: { [key(/2\) 세수하기/)]: 1 } }, plan: { date: '2026-09-01', form: {} } }); assert.ok(o.cells.slice(0, 9).every((c) => c.trend === 0)); assert.ok(o.by.want.none && o.by.again.none); });
test('급여제공기록의 특이사항은 읽지 않는다', () => { const l = A.refsOf({ date: '2026-12-10', visits: { memos: [{ date: '2026-12-01', t: '낮에 산책을 다녀옴' }] }, weekly: [], talks: [] }); assert.deepEqual(l, []); });
test('글로 바꾼 때가 아니라 녹음한 때를 읽는다', () => { const w = T.whenIn('음성 261210_143205 (transcribed on 31-Dec-2026 18-07-29).txt'); assert.equal(w.date, '2026-12-10'); assert.match(String(w.time), /14:32/); });
test('이름의 시각이 끝낸 때여도 방문을 찾는다', () => { const d = { clients: [{ id: 'a', name: '강보리' }], staff: [], trips: { plans: [{ staffId: 's', visits: [{ clientId: 'a', day: '2026-12-10', start: '14:00' }] }] } }; const m = T.match(d, { date: '2026-12-10', time: '14:50', min: 45 }, '음성.txt', ''); assert.ok(m); });
test('같은 끝맺음을 아홉 칸에 되풀이하지 않는다', () => { const o = write('식사는 잘 하세요? 네 밥은 잘 먹어요. 화장실은 혼자 가세요? 네 혼자 다녀요. 약은 드세요? 약은 꼬박꼬박 먹어요.'), l = o.cells.slice(0, 9).map((c) => String(c.value || '').split('. ').pop()).filter(Boolean); assert.equal(new Set(l).size, l.length); });
test('정해 둔 문장으로 옮기지 못한 말과 사회복지사의 말은 일지에 넣지 않는다', () => {
  const RAW = ['요즘 어떠세요? 머리 아파 선생님 얼마나 고생하셨을까 제가 어머니 손을 붙잡고 얘기를 듣고 있었거든요 주사 맞아도 감기 걸려가지고 혼났거든요 요즘은 다리에 힘이 없어요', '식사는 잘 하세요? 네 밥은 잘 먹어요. 그러다가 이제 벌떡 일어나는 거예요. 물이 새 가지고 정신이 없었거든요. 추천 좀 해 주세요. 오늘 차가 막혀가지고 늦었어요.', '참석자 1 00:01\n요즘 잠은 잘 주무세요?\n참석자 2 00:05\n잠을 잘 못 자요. 그래 가지고 제가 놀랬거든요.\n참석자 1 00:12\n아이고 얼마나 놀라셨을까'];
  RAW.forEach((t) => { const o = write(t), all = Object.values(o.by).map((c) => (typeof c.value === 'string' ? c.value : '')).join('\n'); assert.doesNotMatch(all, /거든요|는다고 함|을까|가지고|거라고 함|라고 말함|선생님|추천|벌떡|손을 붙잡|, 손/); });
  assert.match(write(RAW[0]).by.body.value, /머리.*통증|머리가 아프다고/); assert.doesNotMatch(write(RAW[0]).by.body.value, /힘이 어 /);
});

test('비슷한 말을 잘못 옮기지 않는다: 머리 감기, 오래 걷기, 화장실, 잦은 소변, 보호자가 한 말', () => {
  const r = read('참석자 1 00:03\n어르신 안녕하세요. 사회복지사입니다. 씻는 건 어떠세요?\n\n참석자 2 00:10\n세수는 혼자 하는데 머리 감는 건 힘들어요. 무릎이 아파서 오래는 못 걸어요.\n\n참석자 1 00:20\n화장실은 혼자 다녀오세요?\n\n참석자 2 00:25\n네, 혼자 다녀요. 소변을 자주 봐요. 밥은 반 공기밖에 못 먹어요.\n\n참석자 3 00:40\n어머니가 보행기는 이번 주부터 쓰세요. 청소하고 빨래는 선생님이 다 해 주세요.\n'), l = r.pieces.map((p) => p.text);
  ['세수는 혼자 한다', '머리 감기가 힘들다', '오래 걷지 못한다', '화장실은 혼자 다닌다', '소변을 자주 본다', '식사를 잘 못한다', '보행기를 밀고 걷는다', '집안일은 요양보호사가 돕는다'].forEach((t) => assert.ok(l.includes(t), `${t} 없음: ${l.join(' / ')}`));
  ['혼자 씻는다', '혼자 걸어 다닌다', '밤에 화장실에 자주 간다'].forEach((t) => assert.ok(!l.includes(t), `${t} 있음`));
  r.pieces.forEach((p) => assert.ok(p.item === 'told' || p.log || R.logOf(p.text).length || p.text === '한 끼에 반 공기 정도 먹는다', p.text));
});
