// 학급 광산 (학생 쪽): 이번 활동의 진행 상황(광산 안 인원·참여 인원)과 광산 문서(캔 양)를 실시간으로 보고, 캔 양을 더한다.
// classes/{학급}/activities/{활동}/mine/main { dug, done } — 캔 양은 increment로 더해 여러 학생이 동시에 캐도 맞다.
// Firebase가 없는 예비 흐름에는 광산이 없다 (반 친구들과 함께 해야 하므로)
import {
  doc, collection, query, where, onSnapshot, getDoc, getCountFromServer, setDoc, updateDoc, increment, serverTimestamp,
} from './sdk.js';
import { db } from './app.js';
import { session } from '../session.js';
import { mineFromCounts, HEARTBEAT_MS } from '../mine.js';

const mineRef = () => doc(db, 'classes', session.classId, 'activities', session.activityId, 'mine', 'main');

// cb(광산 상태). 돌려준 함수를 부르면 그만 받는다
// 무료 요금제 읽기 한도 때문에 (2026-12-01): 인원은 진행 상황 문서를 모두 받지 않고 HEARTBEAT_MS마다 개수만 센다
// (참여 인원·광산 안 인원 = 세기 질의 2번 = 읽기 2번). 캔 양(광산 문서 하나)만 실시간.
// 광산 안 인원은 inMine 표시로 센다 — 나갈 때와 창을 닫을 때(pagehide) 지운다 (progress.js)
export function watchMine(cb) {
  const col = collection(db, 'classes', session.classId, 'activities', session.activityId, 'progress');
  let counts = null;
  let mine = null;
  let alive = true;
  const emit = () => { if (counts) cb(mineFromCounts(counts.participants, counts.miners, mine)); };
  const load = async () => {
    try {
      const [all, inside] = await Promise.all([getCountFromServer(col), getCountFromServer(query(col, where('inMine', '==', true)))]);
      if (!alive) return;
      counts = { participants: all.data().count, miners: inside.data().count };
      emit();
    } catch { /* 다음 차례에 다시 */ }
  };
  load();
  const first = setTimeout(load, 1500); // 방금 쓴 '광산 안' 표시가 반영된 뒤 한 번 더
  const t = setInterval(load, HEARTBEAT_MS);
  const stopMine = onSnapshot(mineRef(), (snap) => { mine = snap.exists() ? snap.data() : null; emit(); }, () => {});
  return () => { alive = false; clearTimeout(first); clearInterval(t); stopMine(); };
}

// 캔 양 더하기 (n: 1~30). 광산 문서가 아직 없으면 만든다
export async function dig(n) {
  try {
    await updateDoc(mineRef(), { dug: increment(n), updatedAt: serverTimestamp() });
  } catch (e) {
    if (e?.code !== 'not-found') throw e;
    await setDoc(mineRef(), { dug: n, done: false, updatedAt: serverTimestamp() });
  }
}

// 목표에 닿으면 완성으로 기록한다 (그 뒤 인원이 늘어 목표가 커져도 완성 그대로)
export function markDone() {
  return updateDoc(mineRef(), { done: true, updatedAt: serverTimestamp() });
}

// 지원 코인을 줄지: 광산이 완성됐는지 한 번 읽는다 (예비 흐름·읽기 실패는 false)
export async function mineDone() {
  if (!session.online || !session.activityId) return false;
  try {
    const snap = await getDoc(mineRef());
    return snap.exists() && snap.data().done === true;
  } catch {
    return false;
  }
}
