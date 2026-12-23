import test from 'node:test';
import assert from 'node:assert/strict';
import { toRows } from './server.mjs';

const body = (TIME, DATA_VALUE) => ({ StatisticSearch: { row: [{ TIME, DATA_VALUE }] } });

test('ECOS 응답을 날짜와 숫자로 바꾼다', () => {
  assert.deepEqual(toRows(body('20260102', '1000.5')), [{ date: '2026-01-02', rate: 1000.5 }]);
});

test('ECOS 오류와 비정상 값은 환율로 표시하지 않는다', () => {
  assert.throws(() => toRows({ RESULT: { CODE: 'INFO-100', MESSAGE: '인증키가 유효하지 않습니다.' } }), /인증키/);
  assert.throws(() => toRows(body('20260102', '')), /형식/);
  assert.throws(() => toRows(body('202601', '1000.5')), /형식/);
});
