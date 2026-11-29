// 여러 문제 한꺼번에 넣기 (2026-11-29): 붙여 넣은 글을 문제로 나눈다. 화면·Firebase와 상관없는 순수 함수 (노드 시험)
// 두 가지 형식을 알아본다
// 1) 표: 엑셀·구글 시트에서 복사(탭으로 나뉨)하거나 CSV 파일. 칸 순서
//    - 9칸: 과목, 난이도, 학습 개념, 문제, 보기1, 보기2, 보기3, 보기4, 정답
//    - 6칸: 문제, 보기1, 보기2, 보기3, 보기4, 정답 (과목·난이도·개념은 위에서 고른 값)
//    첫 줄이 머리줄('문제'라는 칸이 있음)이면 건너뛴다
// 2) 시험지 글: 문제 줄(번호는 있어도 없어도 됨) → 보기 4개(① 1) (1) 1. ㄱ. 가. a) 등, 한 줄에 몰아 써도 됨) → '정답: ②'
//    정답 줄 대신 보기 끝에 '*' 또는 '(정답)'을 붙여도 된다
// 돌려줌: [{ question, choices, answer(0~3 또는 null), subject?, difficulty?, learningConcept?, line(시작 줄 번호, 1부터) }]

const CIRCLED = ['①', '②', '③', '④'];
const KOR = ['ㄱ', 'ㄴ', 'ㄷ', 'ㄹ'];
const GANADA = ['가', '나', '다', '라'];
const ALPHA = ['a', 'b', 'c', 'd'];

// 정답 글 → 보기 번호(0~3). 숫자·①·ㄱ·가·a 또는 보기 글과 같으면 그 보기
export function answerIndex(raw, choices = []) {
  const v = String(raw ?? '').trim().replace(/^[([]|[)\].번]$/g, '').trim();
  if (!v) return null;
  const tries = [
    CIRCLED.indexOf(v), KOR.indexOf(v), GANADA.indexOf(v), ALPHA.indexOf(v.toLowerCase()),
    /^[1-4]$/.test(v) ? Number(v) - 1 : -1,
  ];
  const hit = tries.find((i) => i >= 0);
  if (hit !== undefined) return hit;
  const byText = choices.findIndex((c) => c && c.trim() === v);
  if (byText >= 0) return byText;
  const first = v.split(/\s+/)[0]; // '② 잎'처럼 번호 뒤에 보기 글을 같이 쓴 경우
  return first !== v ? answerIndex(first, choices) : null;
}

// ── 1) 표 ──
// CSV 한 줄을 칸으로 (따옴표 안의 쉼표·줄바꿈은 그대로)
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i += 1; } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell === '') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; } else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; } else if (ch !== '\r') cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

function looksLikeTable(lines) {
  const tabbed = lines.filter((l) => l.split('\t').length >= 6).length;
  if (tabbed >= Math.max(1, lines.length / 2)) return 'tab';
  const commas = lines.filter((l) => l.split(',').length >= 6).length;
  if (commas >= Math.max(1, lines.length * 0.8)) return 'csv';
  return null;
}

function fromTable(rows) {
  const out = [];
  rows.forEach((cells, k) => {
    const c = cells.map((x) => String(x ?? '').trim());
    while (c.length && c[c.length - 1] === '') c.pop();
    if (c.length === 0) return;
    if (k === 0 && c.some((x) => x === '문제' || x === '문항')) return; // 머리줄
    let q;
    if (c.length >= 9) {
      const choices = c.slice(4, 8);
      q = { subject: c[0], difficulty: c[1], learningConcept: c[2], question: c[3], choices, answer: answerIndex(c[8], choices) };
    } else {
      const choices = c.slice(1, 5);
      q = { question: c[0], choices, answer: answerIndex(c[5], choices) };
    }
    while (q.choices.length < 4) q.choices.push('');
    out.push({ ...q, line: k + 1 });
  });
  return out;
}

// ── 2) 시험지 글 ──
const ANSWER_LINE = /^(?:정답|답|answer)\s*(?:[:：)\].]|은|는|\s)\s*(.+)$/i; // '답이 아닌 것은?' 같은 문제는 정답 줄이 아니다
const QUESTION_NO = /^(?:문제|문항|Q)?\s*(\d{1,3})\s*(?:\.(?!\d)|\)|번)\s*(.*)$/i; // '3.14는?'의 3.은 번호가 아니다
// 보기 표시: ① / 1) (1) 1. / ㄱ. ㄱ) / 가. 가) / a) a.
const CHOICE_MARK = /^(?:([①②③④])|\(?([1-4])\)|([1-4])\.(?!\d)|([ㄱㄴㄷㄹ])[.)]|([가나다라])[.)]|\(?([a-dA-D])[.)])\s*(.*)$/;

function markIndex(m) {
  if (m[1]) return CIRCLED.indexOf(m[1]);
  if (m[2]) return Number(m[2]) - 1;
  if (m[3]) return Number(m[3]) - 1;
  if (m[4]) return KOR.indexOf(m[4]);
  if (m[5]) return GANADA.indexOf(m[5]);
  return ALPHA.indexOf(m[6].toLowerCase());
}

// 한 줄에 보기를 몰아 쓴 경우: '① 뿌리 ② 잎 ③ 줄기 ④ 꽃' 또는 '1) 뿌리 2) 잎 …'
function splitInline(line) {
  if ((line.match(/[①②③④]/g) || []).length >= 2) {
    return line.split(/(?=[①②③④])/).map((s) => s.trim()).filter(Boolean);
  }
  const parts = line.split(/\s+(?=\(?[1-4]\)\s*\S)/);
  if (parts.length >= 2 && /^\(?1\)/.test(parts[0])) return parts.map((s) => s.trim());
  return [line];
}

// 보기 끝의 정답 표시('*', '(정답)', '✔')를 떼어 낸다
function stripMark(text) {
  const m = text.match(/^\*\s*(.*)$|^(.*?)\s*(?:\*|\(정답\)|✔|✓)$/);
  if (!m) return { text: text.trim(), marked: false };
  return { text: (m[1] ?? m[2]).trim(), marked: true };
}

function fromText(lines) {
  const out = [];
  let cur = null;
  const finish = () => { if (cur) out.push(cur); cur = null; };
  const start = (text, line) => { finish(); cur = { question: text, choices: [], answer: null, line, markAnswer: null }; };

  lines.forEach(({ text: raw, line }) => {
    const ans = raw.match(ANSWER_LINE);
    if (ans && cur) { cur.answerRaw = ans[1].trim(); return; }

    const pieces = splitInline(raw);
    const isChoice = (p) => {
      const m = p.match(CHOICE_MARK);
      return m && cur && cur.question && cur.answerRaw === undefined && cur.choices.length < 4 && markIndex(m) === cur.choices.length ? m : null; // 정답 줄 뒤에는 새 문제
    };
    if (cur && pieces.every((p) => p.match(CHOICE_MARK)) && isChoice(pieces[0])) {
      pieces.forEach((p) => {
        const m = isChoice(p);
        if (!m) return;
        const { text, marked } = stripMark(m[7]);
        if (marked) cur.markAnswer = cur.choices.length;
        cur.choices.push(text);
      });
      return;
    }
    const qm = raw.match(QUESTION_NO);
    if (qm && (!cur || cur.choices.length >= 4 || cur.answerRaw !== undefined)) { start(qm[2].trim(), line); return; }
    if (!cur || cur.choices.length >= 4 || cur.answerRaw !== undefined) { start(raw, line); return; }
    if (cur.choices.length === 0) cur.question = `${cur.question} ${raw}`.trim(); // 문제가 여러 줄
    else cur.choices[cur.choices.length - 1] += ` ${raw}`; // 보기가 여러 줄
  });
  finish();
  return out.map(({ answerRaw, markAnswer, ...q }) => {
    const choices = [...q.choices];
    while (choices.length < 4) choices.push('');
    const answer = answerRaw !== undefined ? answerIndex(answerRaw, choices) : markAnswer;
    return { ...q, choices: choices.slice(0, 4), answer: answer ?? null, tooMany: q.choices.length > 4 };
  });
}

export function parseBulk(text) {
  const src = String(text ?? '').replace(/\r\n?/g, '\n').replace(/^﻿/, '');
  const lines = src.split('\n');
  const filled = lines.filter((l) => l.trim());
  if (filled.length === 0) return [];
  const kind = looksLikeTable(filled);
  if (kind === 'tab') return fromTable(lines.map((l) => l.split('\t')));
  if (kind === 'csv') return fromTable(parseCsv(src));
  return fromText(lines.map((l, i) => ({ text: l.trim(), line: i + 1 })).filter((l) => l.text));
}
