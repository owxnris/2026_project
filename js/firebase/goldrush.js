// 골드 러시 현황: 이 활동의 진행 상황(progress)에서 참가자 수·총 골드·순위를 만든다.
// 무료 요금제 읽기 한도(하루 5만) 때문에 실시간으로 전부 받지 않고 BOARD_POLL_MS마다 상위 5명(5번 읽기)과
// 세기·합계 질의(각 1번 읽기)만 읽는다 (2026-12-01): 학생 30명이 5분 하면 약 2.8만 → 약 7천 번
// 진행 상황 문서의 coins = 이벤트에서 모은 골드 (학생이 정답을 맞힐 때마다 씀 — progress.js).
// 실제로 참가한 학생 데이터만 보여 준다 (가짜 참가자 없음). Firebase가 없는 예비 흐름은 이 기기 한 명만
import {
  collection, query, where, orderBy, limit, getDocs, getCountFromServer, getAggregateFromServer, sum,
} from './sdk.js';
import { db, auth } from './app.js';
import { session } from '../session.js';
import { state } from '../state.js';
import { boardOf } from '../goldrushBoard.js';

// cb(현황)을 바뀔 때마다 부른다. 돌려준 함수를 부르면 그만 받는다
export const BOARD_POLL_MS = 10000;
export function liveBoard(cb) {
  if (!session.online) {
    const me = [{ uid: 'me', nickname: session.nickname || '나', coins: state.coins }];
    cb(boardOf(me, 'me'));
    const t = setInterval(() => cb(boardOf([{ ...me[0], coins: state.coins }], 'me')), 1000);
    return () => clearInterval(t);
  }
  const col = collection(db, 'classes', session.classId, 'activities', session.activityId, 'progress');
  const me = auth.currentUser?.uid;
  let alive = true;
  const load = async () => {
    try {
      const myGold = state.coins;
      const [top, count, total, above] = await Promise.all([
        getDocs(query(col, orderBy('coins', 'desc'), limit(5))),
        getCountFromServer(col),
        getAggregateFromServer(col, { gold: sum('coins') }),
        getCountFromServer(query(col, where('coins', '>', myGold))),
      ]);
      if (!alive) return;
      const b = boardOf(top.docs.map((d) => ({ uid: d.id, ...d.data() })), me);
      cb({
        participants: count.data().count, totalGold: total.data().gold ?? 0, top: b.top, rank: above.data().count + 1, me,
      });
    } catch {
      if (alive) cb({ participants: 0, totalGold: 0, top: [], rank: null, error: true });
    }
  };
  load();
  const t = setInterval(load, BOARD_POLL_MS);
  return () => { alive = false; clearInterval(t); };
}
