/* 상태변화기록 점검과 글 만들기. 이름과 내용은 모두 지어낸 것이다 */
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
['tax-table', 'rates', 'engine', 'form-kit', 'form-specs', 'gather', 'auto-duty', 'weekly', 'auto-week'].forEach((f) => require(path.join(__dirname, '../assets/js', f + '.js')));
const X = globalThis.LTC.autoWeek, LONG = '점심을 반 공기 정도만 드시고 반찬을 남기는 날이 있었습니다. 지팡이를 짚고 거실을 걸으실 때 오른쪽 다리를 끄십니다. 대화는 평소처럼 잘하시고 표정도 밝으셨습니다. 화장실은 혼자 다니시고 밤에는 잘 주무셨다고 하셨습니다.';
const ids = (r, last) => X.check(r, last).map((x) => x.id);

test('줄여 쓴 원문을 존대 기록체로 바꾼다', () => {
  [['점심을 반쯤 남기심', '점심을 반쯤 남기십니다.'], ['넘어지셨다고 함', '넘어지셨다고 합니다.'], ['약을 새로 받아왔음', '약을 새로 받아왔습니다.'], ['허리가 아파서 누워 계심', '허리가 아파서 누워 계십니다.'], ['병원 다녀오셨어요', '병원 다녀오셨습니다.'], ['상태 양호함', '상태는 양호합니다.'], ['특별한 변화 없음', '특별한 변화는 없습니다.'], ['기분이 좋습니다', '기분이 좋습니다.'], ['계단을 어려워함', '계단을 어려워합니다.'], ['식사는 죽', '식사는 죽.']].forEach(([a, b]) => assert.equal(X.polite(a), b));
});
test('원문의 줄머리와 날짜를 빼고 같은 말은 한 번만 쓴다', () => {
  assert.equal(X.make('- 산책을 다녀오심\n12.24 산책을 다녀오심\n* 낮잠을 주무심.'), '산책을 다녀오십니다. 낮잠을 주무십니다.'); assert.equal(X.make(''), ''); assert.equal(X.make(LONG), X.make(LONG));
});
test('짧은 글, 변화 없음, 지난 기록과 같은 글을 알린다', () => {
  assert.deepEqual(ids({ text: LONG }, null), []); assert.deepEqual(ids({ text: '특별한 변화 없음' }, null), ['plain', 'short']); assert.deepEqual(ids({ text: '식사를 잘 하십니다. 변화 없음' }, null), ['short']); assert.deepEqual(ids({ text: LONG }, { text: LONG }), ['same']); assert.deepEqual(ids({ text: '' }, null), []);
});
test('원문의 넘어짐·통증이 빠지면 알리고, 없었다는 말은 세지 않는다', () => {
  assert.match(X.check({ text: LONG, raw: '침대에서 넘어지셨음. 무릎이 아프다고 하심' }, null)[0].t, /넘어짐, 통증/); assert.deepEqual(ids({ text: LONG, raw: '통증은 없었습니다. 넘어지지 않게 부축함' }, null), []); [['무릎이 아파 잠을 못 주무심', '통증'], ['무릎이 아파서 걷지 않으려 하심', '통증'], ['넘어진 뒤로 밖에 나가지 않으심', '넘어짐'], ['통증은 많이 나아지심', ''], ['피부에 상처나 붉은 곳은 보이지 않았습니다.', '']].forEach(([a, b]) => assert.equal(X.signs(a).join(), b)); assert.deepEqual(ids({ text: `${LONG} 무릎 통증이 있어 파스를 붙이셨습니다.`, raw: '무릎이 아프다고 하심' }, null), []);
});
test('이미 적은 내용은 묻지 않고, 고른 말은 한 번만 붙인다', () => {
  assert.ok(!X.padsFor('식사를 잘 하셨습니다.').some((p) => p.id === 'eat')); const a = X.add('특별한 변화 없음', 'eat', 0); assert.equal(a, '특별한 변화 없음. 식사는 평소처럼 잘 드셨습니다.'); assert.equal(X.add(a, 'eat', 0), a);
});
test('나온 말에 맞는 다음 기록을 권한다', () => { assert.deepEqual(X.nexts({ raw: '화장실에서 넘어지심', text: '' }), ['consult', 'fall']); assert.deepEqual(X.nexts({ raw: '엉덩이에 욕창이 보임', text: '' }), ['consult', 'sore']); assert.deepEqual(X.nexts({ text: LONG }), []); });
test('눈에 띄게 할 자리를 나눠도 글은 그대로다', () => { const t = '아침에 넘어져 무릎이 아프다고 함\n약을 드심'; assert.equal(X.marks(t).map((x) => x[0]).join(''), t); assert.equal(X.marks(t).filter((x) => x[1]).length, 2); });
