// 문제은행 넣은 날짜·정렬·묶어 보기 (js/teacher/bankRules.js, 2026-11-29)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addedAt, filterByDate, sortQuestions, groupQuestions, dateLabel,
} from '../../js/teacher/bankRules.js';

const NOW = new Date(2026, 10, 29, 15, 0).getTime();
const ts = (ms) => ({ toMillis: () => ms });
const day = 24 * 60 * 60 * 1000;
const qs = [
  { id: 'a', subject: '과학', difficulty: '중', learningConcept: '광합성', createdAt: ts(NOW - 2 * 60 * 60 * 1000) }, // 오늘
  { id: 'b', subject: '수학', difficulty: '하', learningConcept: '분수', createdAt: ts(NOW - 3 * day) },
  { id: 'c', subject: '수학', difficulty: '상', learningConcept: '곱셈', updatedAt: ts(NOW - 20 * day) }, // 예전 문제(createdAt 없음)
  { id: 'd', subject: '국어', difficulty: '하', learningConcept: '속담', createdAt: ts(NOW - 400 * day) },
];
const ids = (l) => l.map((q) => q.id).join('');

test('넣은 시각: createdAt, 없으면 updatedAt', () => {
  assert.equal(addedAt(qs[2]), NOW - 20 * day);
  assert.equal(addedAt({}), 0);
});

test('넣은 날짜 거르기', () => {
  assert.equal(ids(filterByDate(qs, 'today', NOW)), 'a');
  assert.equal(ids(filterByDate(qs, '7', NOW)), 'ab');
  assert.equal(ids(filterByDate(qs, '30', NOW)), 'abc');
  assert.equal(ids(filterByDate(qs, '', NOW)), 'abcd');
});

test('정렬', () => {
  assert.equal(ids(sortQuestions(qs, 'new')), 'abcd');
  assert.equal(ids(sortQuestions(qs, 'old')), 'dcba');
  assert.equal(ids(sortQuestions(qs, 'subject')), 'cbad'); // 수학(곱셈·분수) → 과학 → 국어 (과목 목록 순)
});

test('묶어 보기', () => {
  const bySubject = groupQuestions(sortQuestions(qs, 'new'), 'subject', NOW);
  assert.deepEqual(bySubject.map((g) => [g.label, ids(g.items)]), [['수학', 'bc'], ['과학', 'a'], ['국어', 'd']]);
  assert.deepEqual(groupQuestions(qs, 'difficulty', NOW).map((g) => g.label), ['난이도 하', '난이도 중', '난이도 상']);
  assert.equal(groupQuestions(qs, '', NOW).length, 1);
  assert.deepEqual(groupQuestions(qs, 'date', NOW).map((g) => g.label), ['11/29', '11/26', '11/9', '2025/10/25']);
});

test('날짜 글', () => {
  assert.equal(dateLabel(0, NOW), '—');
  assert.equal(dateLabel(new Date(2026, 0, 5).getTime(), NOW), '1/5');
});
