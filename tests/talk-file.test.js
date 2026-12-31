const test = require('node:test'), assert = require('node:assert/strict');
const LTC = require('../assets/js/talk-file.js'), T = LTC.talkFile, W = (s) => { const r = T.whenIn(s, '2026-12-31'); return `${r.date} ${r.time}`.trim(); };
test('파일 이름에서 날짜와 시각을 읽는다', () => {
  [['음성 261230_143012', '2026-12-30 14:30'], ['20261230_143012', '2026-12-30 14:30'], ['20261230143012', '2026-12-30 14:30'], ['2026-12-30 14.30.12', '2026-12-30 14:30'], ['새로운 노트 2026.12.30 수 오후 2:30', '2026-12-30 14:30'], ['2026년 12월 30일 오후 2시 30분', '2026-12-30 14:30'], ['12월 30일 오전 9시 반 상담', '2026-12-30 09:30'],
    ['통화 녹음 가상님_261230_0905', '2026-12-30 09:05'], ['2026_12_30_14_30', '2026-12-30 14:30'], ['2026-12-30 가상님', '2026-12-30'], ['새로운 녹음 3', ''], ['261330_143012', ''], ['1월 5일 10시', '2026-01-05 10:00'], ['Recording 20261230 2-30 PM', '2026-12-30 14:30']].forEach(([a, b]) => assert.equal(W(a), b, a));
});
const NOTE = '새로운 노트\n2026.12.30 수 오후 2:32 ・ 31분 10초\n작성자\n\n참석자 1 00:03\n안녕하세요 센터에서 나온 사회복지사입니다. 식사는 잘 하세요?\n\n참석자 2 00:12\n네, 밥은 요새 반 공기밖에 못 먹어요. 입맛이 없어요.\n\n참석자 1 00:30\n화장실은 혼자 가세요?\n\n참석자 2 00:35\n지팡이 짚고 혼자 가요.\n\n참석자 3 01:02\n어머니가 밤에 두 번씩 깨세요. 목욕도 추가로 받고 싶어요. 오전에 와 주세요.\n\n참석자 1 02:10\n방문목욕은 제가 신청 안내해 드릴게요.\n';
test('대화를 말한 사람별로 나누고 누구인지 어림한다', () => {
  const l = T.turns(NOTE); assert.equal(l.length, 6); assert.equal(l[1].at, 12); assert.deepEqual(T.rolesOf(l, { staff: [] }), { '참석자 1': '사회복지사', '참석자 2': '수급자', '참석자 3': '보호자' }); assert.equal(T.lengthOf(l), 3);
  assert.deepEqual(T.turns('[00:12] 화자1: 안녕하세요\n[00:20] 화자2: 무릎이 아파요').map((t) => [t.who, t.at]), [['화자1', 12], ['화자2', 20]]); assert.equal(T.turns('1\n00:00:01,000 --> 00:00:03,000\n무릎이 아파요\n').length, 1);
  assert.deepEqual(T.turns('사회복지사: 잘 지내셨어요?\n보호자: 네').map((t) => t.who), ['사회복지사', '보호자']);
});
test('말을 일지 항목으로 나누고 묻는 말과 인사는 뺀다', () => {
  const l = T.turns(NOTE), r = T.sort(l, T.rolesOf(l, { staff: [] })), by = (i) => r.pieces.filter((p) => p.item === i).map((p) => p.text);
  assert.deepEqual(by('eat'), ['밥은 요새 반 공기밖에 못 먹는다', '입맛이 없어요']); assert.deepEqual(by('walk'), ['지팡이 짚고 혼자 가요']); assert.deepEqual(by('act'), ['어머니가 밤에 두 번씩 깨신다']); assert.deepEqual(by('want'), ['목욕도 추가로 받고 싶다']); assert.deepEqual(by('keeper'), ['오전에 와 주세요']); assert.deepEqual(by('told'), ['방문목욕은 신청 안내해 드리기로 함']);
  const s = T.sort([{ who: 'a', text: '화장실은 혼자 가세요?' }, { who: 'b', text: '네, 혼자 다녀요' }], { a: '사회복지사', b: '수급자' }).pieces[0]; assert.equal(s.item, 'wc'); assert.ok(s.ask);
});
const V = (id, clientId, start) => ({ id, clientId, day: '2026-12-30', seq: 1, start, confirmedAt: 'x' });
const D = (visits, notes) => ({ clients: [{ id: 'a', name: '가상님' }, { id: 'b', name: '나무새' }, { id: 'c', name: '다람이' }], staff: [], notes: notes || [], trips: { plans: [{ staffId: 's', month: '2026-12', visits }] } });
test('시각이 맞는 방문이 하나일 때만 정한다', () => {
  const at = (d, time, name, text) => { const m = T.match(d, { date: '2026-12-30', time }, name || 'x.txt', text || ''); return m.pick ? m.pick.clientId : ''; };
  const two = D([V('1', 'a', '14:00'), V('2', 'b', '15:00')]); assert.equal(at(two, '14:05'), 'a'); assert.equal(at(two, '15:10'), 'b'); assert.equal(at(two, '14:30'), ''); assert.equal(at(two, '18:00'), ''); assert.equal(at(D([]), '14:00'), '');
  assert.equal(at(two, '18:00', '나무새 상담.txt'), 'b'); assert.equal(at(two, '14:05', '나무새.txt'), ''); assert.equal(at(two, '14:05', 'x.txt', '다람이 어르신 안녕하세요'), ''); assert.equal(at(two, '', '새 녹음.txt'), '');
  const m = T.match(D([V('1', 'a', '14:00')], [{ id: 'n1', clientId: 'a', type: 'duty', date: '2026-12-30', staffId: 's' }]), { date: '2026-12-30', time: '14:00' }, 'x', ''); assert.equal(m.pick.duty, 'n1'); assert.equal(m.list.length, 1); assert.equal(T.endOf('14:00', 31), '14:31');
});
test('말끝을 일지 문장 틀이 아는 꼴로 바꾼다', () => {
  [['오래 못 걸어요', '오래 못 걷는다'], ['혼자 다녀요', '혼자 다닌다'], ['계단이 힘들어요', '계단이 힘들다'], ['잠이 안 들어요', '잠이 안 든다'], ['물을 잘 마셔요', '물을 잘 마신다'], ['밤에 자주 깨요', '밤에 자주 깬다'], ['딸이랑 살아요', '딸이랑 산다'], ['참 재미있더라고', '참 재미있다'], ['입맛이 좋아요', '입맛이 좋다'], ['무릎이 아파요', '무릎이 아파요']].forEach(([a, b]) => assert.equal(T.plainEnd(a, '수급자'), b)); assert.equal(T.plainEnd('이쪽으로 와 주세요', '보호자'), '이쪽으로 와 주세요');
});
