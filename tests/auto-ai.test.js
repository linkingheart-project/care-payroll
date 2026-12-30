/* 자동작성의 메모 나누기. 이름과 내용은 모두 지어낸 것이다 */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
['tax-table', 'rates', 'engine', 'form-kit', 'form-specs', 'gather', 'auto-duty', 'auto-ai'].forEach((f) => require(path.join(__dirname, '../assets/js', f + '.js')));
const LTC = globalThis.LTC, I = LTC.autoAI;
const C = { id: 'c', name: '강보리', guardian: '강해솔', addr: '가온시 나래구 다솜로 12, 101동 202호' }, D = { clients: [C, { id: 'e', name: '문바다', guardian: '문하늘' }], staff: [{ id: 's', name: '한여울', job: 'caregiver' }, { id: 't', name: '이슬', job: 'social' }] };
const M = (t) => I.mask(t, D, C).text;

test('이름·번호·주소를 가린다', () => {
  assert.equal(M('강보리 어르신은 식사를 잘 드심'), '수급자은 식사를 잘 드심'); assert.equal(M('보리님 무릎이 아픔'), '수급자 무릎이 아픔'); assert.equal(M('강 보 리 식사함'), '수급자 식사함');
  assert.equal(M('강해솔님이 전화함 010-1234-5678'), '보호자이 전화함 [전화]'); assert.equal(M('한여울 요양보호사와 산책함'), '요양보호사와 산책함'); assert.equal(M('문바다 어르신과 함께 외출'), '다른 수급자과 함께 외출');
  assert.equal(M('이웃 박가람 할머니가 자주 오심'), '이웃 [이름]가 자주 오심'); assert.equal(M('L1234567890-101 (002) 확인'), '[번호] 확인'); assert.equal(M('420315-2345678'), '[번호]'); assert.equal(M('1942.03.15 생신'), '[생년월일] 생신');
  assert.equal(M('가온시 나래구 다솜로 12, 101동 202호 방문'), '[주소] 방문'); assert.equal(M('라온시 마루구 바람길 34 로 이사 예정'), '[주소] 로 이사 예정');
});
test('이름이 아닌 말은 건드리지 않는다', () => {
  ['이웃 할머니가 반찬을 주심', '이모님이 주말에 오심', '아침이슬에 미끄러짐', '스스로 2회 걸음', '산책로 3바퀴 걸으심', '혈압 130/80', '체중 48kg, 식사 반 공기', '주치의 선생님 진료', '하루 2번 약 드심'].forEach((t) => assert.equal(M(t), t));
});
test('한 줄에 한 이야기씩 나누고 줄머리표를 뗀다', () => {
  assert.deepEqual(I.lines('- 식사 잘 하심. 물도 드심\n1) 산책함\n\n·  양치 거부'), ['식사 잘 하심', '물도 드심', '산책함', '양치 거부']); assert.deepEqual(I.lines('체중 48.5kg 임'), ['체중 48.5kg 임']);
});
test('전하는 꼬리를 떼고, 메모에 없는 말과 숫자·부정이 바뀐 것은 메모 그대로 쓴다', () => {
  assert.equal(I.untold('밤에 자주 깨신다고 합니다.'), '밤에 자주 깨신다'); assert.equal(I.untold('오전에 와달라고 하십니다'), '오전에 와 주세요'); assert.equal(I.untold('한 번 더 해주면 좋겠다고 하십니다'), '한 번 더 해주면 좋겠다'); assert.equal(I.untold('식사를 잘 하십니다'), '식사를 잘 하십니다');
  const one = (s, t, o) => I.settle([s], [Object.assign({ line: 1, item: 'eat', by: '본 것', trend: '없음', text: t }, o)], I.ITEMS.duty);
  assert.equal(one('식사 반공기로 줄었음', '식사가 반공기로 줄었습니다.', { trend: '악화' }).raw, 0); assert.equal(one('식사 반공기로 줄었음', '식사가 반공기로 줄었습니다.', { trend: '악화' }).pieces[0].trend, 1);
  [['식사 반공기 드심', '치매로 식사를 반공기 드십니다.'], ['물 2컵 드심', '물 3컵 드십니다.'], ['단추 못 채우심', '단추 채우십니다.'], ['혼자 식사하심', '혼자 식사하지 못합니다.']].forEach(([s, t]) => { const r = one(s, t); assert.equal(r.raw, 1, t); assert.equal(r.pieces[0].text, s); });
  assert.equal(one('산책함', '산책합니다.', { trend: '악화' }).pieces[0].trend, undefined);   // 달라졌다는 말이 없으면 변화를 고르지 않는다
  const l = I.settle(['식사 잘 하심', '안녕하세요'], [{ line: 1, item: 'eat', by: '본 것', trend: '없음', text: '식사 잘 하십니다.' }, { line: 9, item: 'eat', by: '본 것', trend: '없음', text: '없는 줄' }, { line: 2, item: '모름', by: '본 것', trend: '없음', text: '안녕하세요' }], I.ITEMS.duty); assert.equal(l.pieces.length, 1); assert.deepEqual(l.left, ['안녕하세요']);
});
test('업무수행일지에 넣으면 정해 둔 문장 틀로 글이 나온다', () => {
  const S = { memo: { eat: { by: '본 것', t: '국을 잘 드십니다' } }, trend: {}, talk: {}, etc: '', want: false, open: {} };
  const P = [['eat', '본 것', 1, '식사가 반 공기로 줄었습니다'], ['wc', '보호자', undefined, '밤에 두 번 깨신다'], ['wc', '본 것', undefined, '기저귀를 쓰지 않습니다'], ['told', '본 것', undefined, '낙상에 유의하시라고 안내합니다'], ['want', '수급자', undefined, '목욕을 한 번 더 해 주세요'], ['etc', '본 것', undefined, '표정이 밝습니다']].map(([item, by, trend, text]) => ({ item, by, trend, text }));
  I.FILL.duty(S, I.group(P)); assert.deepEqual(S.memo.eat, { by: '본 것', t: '국을 잘 드십니다\n식사가 반 공기로 줄었습니다' }); assert.equal(S.trend.eat, '1'); assert.deepEqual(S.memo.wc, { by: '본 것', t: '보호자에 따르면 밤에 두 번 깨신다고 함.\n기저귀를 쓰지 않음.' }); assert.equal(S.want, true); assert.equal(S.talk.client, '목욕을 한 번 더 해 주세요');
  const out = LTC.autoDuty.write({ date: '2026-12-15', talks: [], weekly: [] }, { now: {}, trend: S.trend, memo: S.memo, talk: S.talk, etc: S.etc, want: S.want }), v = (id) => out.rows.find((r) => r.id === id).value;
  assert.match(v('eat'), /국을 잘 드심\. 식사가 반 공기로 줄었음\./); assert.match(v('wc'), /보호자에 따르면 밤에 두 번 깨신다고 함\. 기저귀를 쓰지 않음\./); assert.match(v('talk'), /수급자는 목욕을 한 번 더 해 달라고 함\. 낙상에 유의하시라고 안내함\./); assert.match(v('sum'), /표정이 밝음/);
});
test('결과평가는 달라진 항목만 메모로, 나머지는 총평에 더하고, 욕구사정은 구역마다 넣는다', () => {
  const R = { memo: {}, trend: {}, etc: '', want: false }; I.FILL.review(R, I.group([{ item: 'walk', by: '수급자', trend: 1, text: '자주 휘청거린다' }, { item: 'eat', by: '본 것', text: '식사를 잘 하십니다' }])); assert.equal(R.trend.walk, '1'); assert.deepEqual(R.memo.walk, { by: '수급자', t: '자주 휘청거린다' }); assert.equal(R.memo.eat, undefined); assert.equal(R.etc, '식사를 잘 하심.');
  const N = { memo: {} }; I.FILL.need(N, I.group([{ item: 'z6', by: '보호자', text: '딸이 매일 전화한다' }, { item: 'z7', by: '본 것', text: '화장실 바닥이 미끄럽습니다' }])); assert.deepEqual(N.memo, { 6: { by: 'keeper', t: '딸이 매일 전화한다' }, 7: { by: 'seen', t: '화장실 바닥이 미끄럽습니다' } });
});
test('같은 메모면 같은 번호로 저장한다', () => { assert.equal(I.keyOf('duty', ['가', '나']), I.keyOf('duty', ['가', '나'])); assert.notEqual(I.keyOf('duty', ['가']), I.keyOf('need', ['가'])); });
