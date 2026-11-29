// 학생 모험 기록: 깬 방 수·누적 골드·말랑이 꾸미기(산 물건·입은 것·쓴 골드)를 수업(활동)이 바뀌어도 이어 간다.
// - 온라인: Firestore classes/{학급}/adventure/{학생 uid} (학생 본인만 쓰고, 소유 교사가 읽는다 — firestore.rules)
// - Firebase 설정값이 없는 예비 흐름: 이 브라우저(localStorage)
// 학생 계정이 익명이라 같은 브라우저 + 같은 닉네임일 때 이어진다 (다른 기기로 옮기면 새 기록)
import { doc, getDoc, setDoc, serverTimestamp } from './sdk.js';
import { db, auth } from './app.js';
import { session } from '../session.js';
import { normalize } from '../cosmetics.js';

const LOCAL_KEY = 'dd.adventure';
const ref = () => doc(db, 'classes', session.classId, 'adventure', auth.currentUser.uid);
const EMPTY = { clearedCount: 0, gold: 0, donated: 0, ...normalize() };

// 돌려줌: { clearedCount, gold, spent, owned, look }
// 온라인에서 읽지 못하면 잠깐 쉬고 두 번 더 읽는다. 그래도 안 되면 오류를 던진다 (2026-11-29):
// 0부터 시작하면 그 뒤 저장이 규칙(깬 방·골드는 줄일 수 없다)에 막혀 이번 수업에서 얻은 것이 모두 저장되지 않는다
const RETRY_MS = [500, 1500];
const toAdventure = (raw) => ({ clearedCount: raw.clearedCount ?? 0, gold: raw.gold ?? 0, donated: raw.donated ?? 0, ...normalize(raw) });
export async function loadAdventure() {
  if (!session.online) {
    try {
      return toAdventure(JSON.parse(localStorage.getItem(LOCAL_KEY) || '{}'));
    } catch {
      return { ...EMPTY }; // 이 브라우저 기록이 깨졌으면 처음부터
    }
  }
  for (let i = 0; ; i += 1) {
    try {
      const snap = await getDoc(ref());
      return toAdventure(snap.exists() ? snap.data() : {});
    } catch (e) {
      if (i >= RETRY_MS.length) throw e;
      await new Promise((r) => setTimeout(r, RETRY_MS[i]));
    }
  }
}

// 깬 방 수·모은 골드·쓴 골드는 줄어들지 않는다 (규칙도 같은 조건)
let last = { ...EMPTY };
export function saveAdventure({
  clearedCount, gold, spent = last.spent, owned = last.owned, look = last.look, donated = last.donated,
}) {
  const next = {
    clearedCount: Math.max(clearedCount, last.clearedCount),
    gold: Math.max(gold, last.gold),
    spent: Math.max(spent, last.spent),
    owned: [...owned],
    look: { ...look },
    donated: Math.max(donated ?? 0, last.donated ?? 0),
  };
  if (JSON.stringify(next) === JSON.stringify(last)) return Promise.resolve();
  const prev = last;
  last = next;
  if (!session.online) {
    try { localStorage.setItem(LOCAL_KEY, JSON.stringify(next)); } catch { /* 이번 탭만 */ }
    return Promise.resolve();
  }
  return setDoc(ref(), { nickname: session.nickname, ...next, updatedAt: serverTimestamp() }).catch(() => {
    last = prev; // 다음에 다시 쓰도록
  });
}

// 불러온 값을 기준점으로 삼는다 (다른 학생으로 바뀌었을 때 이전 값이 남지 않게)
export function setAdventureBase(adv) {
  last = {
    clearedCount: adv.clearedCount, gold: adv.gold, spent: adv.spent ?? 0, owned: [...(adv.owned ?? EMPTY.owned)], look: { ...(adv.look ?? EMPTY.look) }, donated: adv.donated ?? 0,
  };
}

// 프롤로그를 본 적 있는지 (이 브라우저·학생마다)
export function prologueSeen() {
  try { return localStorage.getItem(`dd.prologue.${auth.currentUser?.uid ?? 'local'}`) === '1'; } catch { return true; }
}
export function markPrologueSeen() {
  try { localStorage.setItem(`dd.prologue.${auth.currentUser?.uid ?? 'local'}`, '1'); } catch { /* 무시 */ }
}
