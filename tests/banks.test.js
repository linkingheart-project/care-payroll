const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
['tax-table.js', 'rates.js', 'engine.js'].forEach((f) => require(path.join(__dirname, '..', 'assets', 'js', f)));
const { BANKS, bankCode, bankName } = globalThis.LTC;
test('금융결제원 기관코드 132곳이 모두 있고 이름과 번호로 저마다 자기 코드를 찾는다', () => {
  assert.equal(BANKS.length, 132); assert.equal(new Set(BANKS.map((b) => b[0])).size, 132);
  BANKS.forEach(([c, n]) => { assert.equal(bankCode(n), c, n); assert.equal(bankCode(c), c); assert.equal(bankCode(`${n} (${c})`), c); assert.equal(bankCode(String(Number(c))), c); assert.equal(bankName(c), n); });
});
test('줄여 적거나 예전 이름으로 적어도 맞는 곳을 찾는다', () => {
  const M = { 국민: '004', 'KB': '004', 신한: '088', 우리: '020', 하나: '081', 외환은행: '081', 농협: '011', NH농협: '011', 단위농협: '012', '가나농협': '012', '가나축협': '012', 농축협: '012', 기업: '003', 산업은행: '002', 수협: '007', '가나수협': '030', 제일은행: '023', 씨티은행: '027', 대구은행: '031', 아이엠뱅크: '031', 새마을금고: '045', '가나새마을금고': '045', 신협: '048', 우체국: '071', 산림조합: '064', 카카오: '090', 카카오뱅크: '090', 토스: '092', 케이뱅크: '089', 'SBI저축은행': '050', 하나저축은행: '050', 신한저축은행: '050',
    신한투자증권: '278', 신한금융투자: '278', 하나증권: '270', 하나금융투자: '270', KB증권: '218', 우리투자증권: '294', '기업은행 (003)': '003', 하이투자증권: '262', iM증권: '262', 이베스트투자증권: '265', LS증권: '265', 카카오페이증권: '288', 토스증권: '271', 미래에셋대우: '238', 한국투자증권: '243', 삼성증권: '240', IBK투자증권: '225', '(주)신한은행': '088', 중국은행: '063', 농협생명: '440', 'KDB산업은행': '002' };
  Object.entries(M).forEach(([k, c]) => assert.equal(bankCode(k), c, k)); ['', null, '없는곳', '999', '12345'].forEach((k) => assert.equal(bankCode(k), null, String(k)));
});
