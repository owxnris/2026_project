// 학생 사용설명서 (2026-12-01, 사용자 요청): 처음 들어온 기기에서 시작 화면 위에 한 창으로 띄운다.
// 여러 쪽을 [이전]/[다음]으로 넘기고, 오른쪽 위 [건너뛰기]. 다 보거나 건너뛰면 이 기기에서는 다시 띄우지 않는다
// 시작 화면의 [사용법]으로 언제든 다시 본다
import { CSS, LAYOUT } from './config.js';
import { text, createButton } from './ui.js';
import {
  panel, sprite, UI, TD, SCALE,
} from './art.js';

const KEY = 'dd.guide.student';
const { W, H } = LAYOUT;
const cx = W / 2;
const cy = H / 2 + 6;
const DEPTH = 50;

export const PAGES = [
  {
    title: '던전 대시에 온 걸 환영해요!',
    icon: TD.hero,
    lines: ['퀴즈를 풀어 코인을 모으고, 코인으로 능력을 사서', '던전을 달려 깃발까지 가는 게임이에요.', '방 8개를 모두 깨 보세요!'],
  },
  {
    title: '① 수업에 참여해요',
    icon: TD.bat,
    lines: ['[학생으로 참여]를 누르고', '선생님이 알려 준 참여 코드 6자리와 닉네임을 넣어요.', '선생님이 시작하면 던전 지도가 열려요.'],
  },
  {
    title: '② 퀴즈 → 능력 → 던전',
    icon: TD.spider,
    lines: ['지도에서 방을 고르면 입장 퀴즈가 나와요 (정답마다 코인 10).', '코인으로 대시·보호막·이단 점프를 사고 던전에 들어가요.', '안 사도 깰 수 있어요!'],
  },
  {
    title: '③ 이렇게 움직여요',
    icon: TD.snail,
    lines: ['←→ 이동 · Space 점프 · Shift 대시', '(휴대폰·태블릿은 화면 아래 버튼)', '떨어지면 지나온 문에서 다시 시작, 부딪히면 코인 -10.', '코인이 없을 때 부딪히면 회복 퀴즈를 맞혀요.'],
  },
  {
    title: '④ 골드로 더 즐겨요',
    icon: TD.hero,
    lines: ['방을 깨면 골드를 받아요.', '[꾸미기]로 말랑이를 꾸미고, [보물상자]에 골드를 모아', '반 친구들과 함께 상자를 열어요. 시간이 끝나면 결과가 저장돼요.'],
  },
];

export function studentGuideSeen() {
  try { return localStorage.getItem(KEY) === '1'; } catch { return true; } // 저장소를 못 쓰면 매번 띄우지 않는다
}

function markSeen() {
  try { localStorage.setItem(KEY, '1'); } catch { /* 이번만 */ }
}

// 창을 띄운다. 돌려준 객체의 close()로 닫을 수 있다 (시험용)
export function showStudentGuide(scene, onClose = () => {}) {
  const all = [];
  const add = (o) => { o.setDepth?.(DEPTH + 1); all.push(o); return o; };
  // 뒤 화면을 어둡게 하고 누름을 막는다
  const dim = scene.add.rectangle(cx, H / 2, W, H, 0x1b1f2a, 0.78).setDepth(DEPTH).setInteractive();
  all.push(dim);
  add(panel(scene, cx, cy, 660, 420, UI.wood, 0x8a6a8a));
  let page = 0;
  let items = [];
  const guide = { page: () => page, close, next: () => go(page + 1), skip: close };

  function close() {
    markSeen();
    items.forEach((o) => o.destroy());
    all.forEach((o) => o.destroy());
    scene.studentGuide = null;
    onClose();
  }

  function button(x, y, label, fn, opts) {
    const b = createButton(scene, x, y, label, fn, opts);
    // createButton은 깊이를 따로 받지 않으므로, 방금 만든 게임 객체들을 창 위로 올린다
    scene.children.list.slice(-3).forEach((o) => o.setDepth(DEPTH + 2 + (o.type === 'Text' ? 1 : 0)));
    return b;
  }

  function go(n) {
    if (n >= PAGES.length) { close(); return; }
    page = Math.max(0, n);
    items.forEach((o) => o.destroy());
    items = [];
    const p = PAGES[page];
    const put = (o) => { o.setDepth?.(DEPTH + 1); items.push(o); return o; };
    put(text(scene, cx, cy - 132, p.title, 'body', CSS.good).setOrigin(0.5).setStroke('#3f2631', 4));
    put(sprite(scene, cx, cy - 74, 'td', p.icon, SCALE + 1).setOrigin(0.5));
    p.lines.forEach((l, i) => put(text(scene, cx, cy - 20 + i * 26, l, 'small').setOrigin(0.5)));
    // 쪽 표시 (지금 쪽은 금색)
    PAGES.forEach((_, i) => put(scene.add.circle(cx - (PAGES.length - 1) * 10 + i * 20, cy + 106, 5, i === page ? 0xffd54f : 0xf5f5f5, i === page ? 1 : 0.4)));
    const last = page === PAGES.length - 1;
    if (page > 0) items.push(button(cx - 150, cy + 158, '이전', () => go(page - 1), { w: 160, h: 48 }));
    items.push(button(cx + 150, cy + 158, last ? '시작하기' : '다음', () => go(page + 1), { primary: true, w: 180, h: 48 }));
  }

  all.push(button(cx + 242, cy - 178, '건너뛰기', close, { w: 130, h: 40 }));
  go(0);
  scene.studentGuide = guide;
  scene.events.once('shutdown', () => { if (scene.studentGuide === guide) { items = []; all.length = 0; scene.studentGuide = null; } });
  return guide;
}
