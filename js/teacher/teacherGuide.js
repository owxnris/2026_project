// 교사 사용설명서 (2026-12-01, 사용자 요청): 처음 들어온 브라우저에서 한 창으로 띄운다.
// [이전]/[다음]으로 넘기고 [건너뛰기](또는 Esc)로 닫는다. 다 보거나 건너뛰면 이 브라우저에서는 다시 띄우지 않는다
// 로그인 화면과 위쪽 메뉴의 '사용법'으로 다시 본다
const $ = (id) => document.getElementById(id);
const KEY = 'dd.guide.teacher';

export const PAGES = [
  {
    title: '던전 대시 교사 플랫폼',
    body: [
      '문제를 준비하고, 수업 활동을 열고, 학생 결과를 보는 곳이에요.',
      'Google 계정으로 로그인해요. 로그인할 때마다 계정을 고를 수 있어요.',
      '먼저 둘러보려면 로그인 화면의 <b>로그인 없이 체험해 보기</b>를 누르세요. 예시 학급으로 교사·학생 화면을 모두 써 볼 수 있어요.',
    ],
  },
  {
    title: '① 학급 만들기',
    body: [
      '<b>학급</b>에서 학급 이름을 넣고 <b>학급 만들기</b>를 누르세요.',
      '학급마다 <b>참여 코드 6자리</b>가 생겨요. 학생에게 알려 주세요.',
      '학생은 같은 주소의 첫 화면에서 <b>학생으로 참여</b> → 참여 코드와 닉네임을 넣어요. 학생은 계정이 필요 없어요.',
    ],
  },
  {
    title: '② 문제 준비하기',
    body: [
      '<b>문제은행</b> → <b>문제 추가</b>로 하나씩, 또는 <b>여러 문제 한꺼번에 넣기</b>로 시험지 글·엑셀 표를 붙여 넣거나 .txt·.csv 파일을 끌어다 놓으세요.',
      '문제마다 과목·난이도·학습 개념을 정해요. 넣은 날짜·과목별로 거르고 묶어 볼 수 있어요.',
      '<b>공유 문제은행</b>에서 다른 선생님이 올린 문제를 가져올 수도 있어요.',
    ],
  },
  {
    title: '③ 수업 활동 열기',
    body: [
      '학급을 열고 <b>활동</b> 탭 → <b>활동 만들기</b>: 제목·전체 시간·종류(던전 모험 / 골드 러시)·문제를 고르고 저장해요.',
      '수업 때 활동을 눌러 <b>시작</b>하면 학생 화면이 열려요. 진행 중에는 실시간 순위를 보고, <b>+5분 늘리기</b>나 <b>종료</b>를 할 수 있어요.',
      '시작 전에는 <b>수정</b>으로 내용을 고칠 수 있어요.',
    ],
  },
  {
    title: '④ 결과 보고 다음 수업 준비',
    body: [
      '<b>결과</b> 탭: 요약·학생별·문제별·개념별로 보고, 학생 줄을 누르면 자세한 기록이 나와요.',
      '취약 개념이 보이면 <b>보충 개념 문제로 활동 만들기</b>, 엑셀(CSV)로 내려받기도 돼요.',
      '<b>학생</b> 탭에서 학생별 모험 진행(깬 방·골드)을 보고, <b>학급 보물상자</b> 목표·보상을 정해 학생들이 골드를 함께 모으게 할 수 있어요.',
    ],
  },
];

let page = 0;
let lastFocus = null;

export function teacherGuideSeen() {
  try { return localStorage.getItem(KEY) === '1'; } catch { return true; }
}

function render() {
  const p = PAGES[page];
  $('guide-title').textContent = p.title;
  $('guide-body').innerHTML = p.body.map((t) => `<p>${t}</p>`).join(''); // 위 고정 글만 (사용자 입력 없음)
  $('guide-dots').replaceChildren(...PAGES.map((_, i) => {
    const d = document.createElement('span');
    d.className = i === page ? 'guide-dot current' : 'guide-dot';
    return d;
  }));
  $('guide-step').textContent = `${page + 1} / ${PAGES.length}`;
  $('guide-prev').hidden = page === 0;
  $('guide-next').textContent = page === PAGES.length - 1 ? '시작하기' : '다음';
}

export function openTeacherGuide() {
  page = 0;
  lastFocus = document.activeElement;
  render();
  $('guide').hidden = false;
  $('guide-next').focus();
}

export function closeTeacherGuide() {
  try { localStorage.setItem(KEY, '1'); } catch { /* 이번만 */ }
  $('guide').hidden = true;
  lastFocus?.focus?.();
}

export function setupTeacherGuide() {
  $('guide-skip').addEventListener('click', closeTeacherGuide);
  $('guide-prev').addEventListener('click', () => { page = Math.max(0, page - 1); render(); });
  $('guide-next').addEventListener('click', () => {
    if (page === PAGES.length - 1) closeTeacherGuide();
    else { page += 1; render(); }
  });
  document.addEventListener('keydown', (e) => {
    if ($('guide').hidden) return;
    if (e.key === 'Escape') closeTeacherGuide();
  });
  document.querySelectorAll('[data-open-guide]').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); openTeacherGuide(); }));
  if (!teacherGuideSeen()) openTeacherGuide();
}
