/* 도움말 글을 문장마다 나누기 */
const test = require('node:test'), assert = require('node:assert/strict'); global.window = global.window || globalThis; require('../assets/js/say-lines.js');
const P = (t) => (globalThis.LTC || window.LTC).sayLines.parts(t).map((x) => x.trim()).filter(Boolean);
test('문장마다 나눈다', () => assert.deepEqual(P('이름으로만 맞춥니다. 다른 달이면 누르세요. 남습니다.'), ['이름으로만 맞춥니다.', '다른 달이면 누르세요.', '남습니다.']));
test('날짜·소수·한 문장은 나누지 않는다', () => { assert.equal(P('2026. 1. 1.부터 0.5점을 더합니다.').length, 1); assert.equal(P('한 문장입니다.').length, 1); });
test('괄호나 따옴표로 끝난 문장도 나눈다', () => assert.equal(P('봅니다(제53조). ‘저장’을 누르세요.').length, 2));
