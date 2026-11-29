// 여러 문제 한꺼번에 넣기(js/teacher/bulkParse.js) 시험 — 선생님이 실제로 붙여 넣을 만한 글 모양들
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseBulk, answerIndex, parseCsv } from '../../js/teacher/bulkParse.js';

const brief = (qs) => qs.map((q) => [q.question, q.choices.join('|'), q.answer]);

test('시험지 글: 번호·보기 ①~④ 한 줄씩·정답 줄', () => {
  const qs = parseBulk(`1. 광합성이 주로 일어나는 곳은?
① 뿌리
② 잎
③ 줄기
④ 꽃
정답: ②

2. 대한민국의 수도는?
① 부산
② 대구
③ 서울
④ 인천
답: 3`);
  assert.deepEqual(brief(qs), [
    ['광합성이 주로 일어나는 곳은?', '뿌리|잎|줄기|꽃', 1],
    ['대한민국의 수도는?', '부산|대구|서울|인천', 2],
  ]);
  assert.equal(qs[1].line, 8);
});

test('보기를 한 줄에 몰아 쓰기, 번호 없는 문제, 정답 글로 쓰기', () => {
  const qs = parseBulk(`12 × 8 은?
① 86 ② 96 ③ 106 ④ 116
정답은 96
1년은 보통 며칠인가요?
1) 360일 2) 364일 3) 365일 4) 366일
정답 ③ 365일`);
  assert.deepEqual(brief(qs), [
    ['12 × 8 은?', '86|96|106|116', 1],
    ['1년은 보통 며칠인가요?', '360일|364일|365일|366일', 2],
  ]);
});

test('여러 가지 보기 표시: (1) / 1. / ㄱ. / 가) / a) 와 정답 표시 *', () => {
  const qs = parseBulk(`문제 1) 물이 끓는 온도는?
(1) 50℃
(2) 100℃ *
(3) 0℃
(4) 200℃
2번 'apple'의 뜻은?
ㄱ. 포도
ㄴ. 사과 (정답)
ㄷ. 배
ㄹ. 귤
3. 셋 중 가장 큰 수는?
가) 3
나) 7
다) 5
라) 1
정답: 나
4. 영어 철자는?
a) one
b) two
c) three
d) four
answer: d`);
  assert.deepEqual(brief(qs), [
    ['물이 끓는 온도는?', '50℃|100℃|0℃|200℃', 1],
    ["'apple'의 뜻은?", '포도|사과|배|귤', 1],
    ['셋 중 가장 큰 수는?', '3|7|5|1', 1],
    ['영어 철자는?', 'one|two|three|four', 3],
  ]);
});

test('여러 줄 문제, 1. 보기와 다음 문제 번호 구분, 3.14는 번호가 아님', () => {
  const qs = parseBulk(`1. 다음 글을 읽고
알맞은 것을 고르세요.
1. 가
2. 나
3. 다
4. 라
정답: 4
2. 3.14는 무엇의 근삿값인가요?
1. 원주율
2. 자연상수
3. 황금비
4. 루트 2
정답: 1`);
  assert.deepEqual(brief(qs), [
    ['다음 글을 읽고 알맞은 것을 고르세요.', '가|나|다|라', 3],
    ['3.14는 무엇의 근삿값인가요?', '원주율|자연상수|황금비|루트 2', 0],
  ]);
});

test("'답이 아닌 것은?' 같은 문제는 정답 줄로 보지 않는다", () => {
  const qs = parseBulk(`답이 아닌 것은?
① 가 ② 나 ③ 다 ④ 라
정답: ①`);
  assert.deepEqual(brief(qs), [['답이 아닌 것은?', '가|나|다|라', 0]]);
});

test('보기가 모자라거나 정답이 없으면 빈칸·null로 남겨 화면이 고칠 것을 알린다', () => {
  const qs = parseBulk(`1. 보기가 셋뿐
① 가 ② 나 ③ 다
정답: ①
2. 정답 없음
① 가 ② 나 ③ 다 ④ 라`);
  assert.deepEqual(brief(qs), [
    ['보기가 셋뿐', '가|나|다|', 0],
    ['정답 없음', '가|나|다|라', null],
  ]);
});

test('엑셀·구글 시트 복사(탭): 9칸(과목 포함)과 6칸, 머리줄 건너뜀', () => {
  const nine = parseBulk('과목\t난이도\t학습 개념\t문제\t보기1\t보기2\t보기3\t보기4\t정답\n수학\t하\t곱셈\t2×3은?\t5\t6\t7\t8\t2\n과학\t중\t광합성\t광합성 장소는?\t뿌리\t잎\t줄기\t꽃\t잎');
  assert.deepEqual(nine.map((q) => [q.subject, q.difficulty, q.learningConcept, q.question, q.answer]), [
    ['수학', '하', '곱셈', '2×3은?', 1],
    ['과학', '중', '광합성', '광합성 장소는?', 1],
  ]);
  const six = parseBulk('수도는?\t부산\t서울\t대구\t광주\t②');
  assert.deepEqual(brief(six), [['수도는?', '부산|서울|대구|광주', 1]]);
  assert.equal(six[0].subject, undefined);
});

test('CSV 파일: 따옴표 안 쉼표, 엑셀 BOM', () => {
  const qs = parseBulk('﻿문제,보기1,보기2,보기3,보기4,정답\r\n"1, 2, 3 다음 수는?",4,5,6,7,1\r\n');
  assert.deepEqual(brief(qs), [['1, 2, 3 다음 수는?', '4|5|6|7', 0]]);
  assert.deepEqual(parseCsv('a,"b ""c""",d'), [['a', 'b "c"', 'd']]);
});

test('정답 글 읽기', () => {
  ['1', '①', 'ㄱ', '가', 'a', '(1)', '1번', '1)'].forEach((v) => assert.equal(answerIndex(v, []), 0, v));
  assert.equal(answerIndex('④', []), 3);
  assert.equal(answerIndex('잎', ['뿌리', '잎', '줄기', '꽃']), 1);
  assert.equal(answerIndex('5', []), null);
  assert.equal(answerIndex('', []), null);
});

test('빈 글은 빈 목록', () => {
  assert.deepEqual(parseBulk('  \n \n'), []);
});

test('정답 줄이 나온 뒤의 번호 줄은 보기가 아니라 다음 문제', () => {
  const qs = parseBulk(`3. 보기가 셋뿐인 문제
① 가 ② 나 ③ 다
정답: ①
4. 다음 문제?
① a ② b ③ c ④ d
정답: ①`);
  assert.deepEqual(brief(qs), [
    ['보기가 셋뿐인 문제', '가|나|다|', 0],
    ['다음 문제?', 'a|b|c|d', 0],
  ]);
});
