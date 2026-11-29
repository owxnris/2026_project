// 문제은행 '여러 문제 한꺼번에 넣기' 화면 (2026-11-29): 붙여 넣기·파일 끌어다 놓기 → 미리보기 표 → 저장
// 글 나누기는 bulkParse.js(순수 함수), 저장 함수는 bankView.js가 넘겨준다 (store.addMany)
import { reasonText } from '../firebase/errors.js';
import { parseBulk } from './bulkParse.js';
import {
  SUBJECTS, DIFFICULTIES, normalizeConcept, findSameConcept, conceptsOf, validateQuestion,
} from './bankRules.js';

const $ = (id) => document.getElementById(id);
export const BULK_MAX = 200; // 한 번에 넣는 문제 수 (무료 요금제 하루 쓰기 한도를 생각해)
const CIRCLED = ['①', '②', '③', '④'];

const EXAMPLE = `1. 광합성이 주로 일어나는 곳은?
① 뿌리 ② 잎 ③ 줄기 ④ 꽃
정답: ②

2. 대한민국의 수도는?
1) 부산
2) 대구
3) 서울
4) 인천
정답: 3`;

let getQuestions = () => [];
let actions = null; // { addMany(list), onSaved(message), onToggle(open) }
let rows = []; // 미리보기: { fields, errors(글 목록), duplicate }

// 위에서 고른 과목·난이도·개념을 채우고, 같은 과목의 비슷한 개념은 있는 개념으로 합친다
function complete(q, mine) {
  const subject = (q.subject || $('bulk-subject').value).trim();
  const difficulty = (q.difficulty || $('bulk-difficulty').value).trim();
  const concept = normalizeConcept(q.learningConcept || $('bulk-concept').value);
  return {
    subject,
    difficulty,
    learningConcept: concept ? (findSameConcept(mine, subject, concept) ?? concept) : '',
    question: q.question.trim(),
    choices: q.choices.map((c) => c.trim()),
    answer: q.answer,
  };
}

function errorsOf(fields, q) {
  const e = validateQuestion(fields);
  const list = [];
  if (e.subject) list.push(SUBJECTS.includes(fields.subject) || !fields.subject ? '과목을 골라 주세요' : `'${fields.subject}'은(는) 없는 과목이에요`);
  if (e.difficulty) list.push('난이도를 골라 주세요');
  if (e.learningConcept) list.push('학습 개념을 적어 주세요');
  if (e.question) list.push('문제 글이 없어요');
  if (q.tooMany) list.push('보기가 5개 이상이에요');
  else if (e.choices) list.push(`보기 ${4 - e.emptyChoices.length}개 — 4개가 필요해요`);
  if (e.answer) list.push('정답을 찾지 못했어요');
  return list;
}

function refresh() {
  const mine = getQuestions();
  const parsed = parseBulk($('bulk-text').value);
  const seen = new Set(mine.map((q) => `${q.subject}\n${q.question.trim()}`));
  rows = parsed.map((q) => {
    const fields = complete(q, mine);
    const key = `${fields.subject}\n${fields.question}`;
    const duplicate = seen.has(key);
    seen.add(key);
    return { fields, errors: errorsOf(fields, q), duplicate, line: q.line };
  });
  const ok = rows.filter((r) => !r.errors.length && !r.duplicate);
  const bad = rows.filter((r) => r.errors.length).length;
  const dup = rows.filter((r) => !r.errors.length && r.duplicate).length;
  if (rows.length === 0) {
    $('bulk-summary').textContent = $('bulk-text').value.trim() ? '문제를 찾지 못했어요. 아래 형식을 확인해 주세요.' : '';
  } else {
    $('bulk-summary').textContent = `문제 ${rows.length}개를 찾았어요 · 저장할 수 있는 문제 ${ok.length}개`
      + `${bad ? ` · 고칠 문제 ${bad}개(빨간 줄)` : ''}${dup ? ` · 이미 있는 문제 ${dup}개는 건너뛰어요` : ''}`;
  }
  $('bulk-save-btn').disabled = ok.length === 0 || ok.length > BULK_MAX;
  $('bulk-save-btn').textContent = ok.length ? `${ok.length}개 저장` : '저장';
  $('bulk-error').textContent = ok.length > BULK_MAX ? `한 번에 ${BULK_MAX}개까지 넣을 수 있어요. 나눠서 넣어 주세요.` : '';
  renderPreview();
}

function renderPreview() {
  if (rows.length === 0) { $('bulk-preview').replaceChildren(); return; }
  const t = document.createElement('table');
  t.className = 'table bulk-table';
  const head = t.createTHead().insertRow();
  ['줄', '과목', '난이도', '학습 개념', '문제', '보기', '정답', '확인'].forEach((h) => {
    const th = document.createElement('th');
    th.textContent = h;
    head.appendChild(th);
  });
  const body = t.createTBody();
  rows.forEach((r) => {
    const f = r.fields;
    const row = body.insertRow();
    if (r.errors.length) row.className = 'bulk-bad';
    else if (r.duplicate) row.className = 'bulk-dup';
    [r.line, f.subject, f.difficulty, f.learningConcept, f.question,
      f.choices.map((c, i) => `${CIRCLED[i]} ${c || '(빈칸)'}`).join('  '),
      Number.isInteger(f.answer) ? `${CIRCLED[f.answer]} ${f.choices[f.answer]}` : '—',
      r.errors.length ? r.errors.join(' · ') : r.duplicate ? '이미 있음 — 건너뜀' : '✓',
    ].forEach((v) => { row.insertCell().textContent = v ?? ''; });
  });
  $('bulk-preview').replaceChildren(t);
}

function fillConcepts() {
  const subject = $('bulk-subject').value;
  const list = subject ? conceptsOf(getQuestions(), subject) : [];
  $('bulk-concepts').replaceChildren(...list.map((c) => new Option(c)));
}

// 파일 글 읽기: UTF-8로 읽고, 깨지면 한국어 엑셀이 쓰는 EUC-KR로 다시 읽는다
export async function readTextFile(file) {
  const buf = await file.arrayBuffer();
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buf);
  } catch {
    return new TextDecoder('euc-kr').decode(buf);
  }
}

async function loadFile(file) {
  $('bulk-error').textContent = '';
  if (!file) return;
  if (!/\.(txt|csv|tsv)$/i.test(file.name) && !/^text\//.test(file.type)) {
    $('bulk-error').textContent = `'${file.name}'은(는) 읽을 수 없어요. .txt·.csv 파일만 돼요 — 엑셀·한글·PDF는 내용을 복사해 붙여 넣어 주세요.`;
    return;
  }
  try {
    $('bulk-text').value = await readTextFile(file);
    refresh();
  } catch (e) {
    $('bulk-error').textContent = `파일을 읽지 못했어요 (${reasonText(e)})`;
  }
}

export function openBulk() {
  $('bulk-form').hidden = false;
  actions.onToggle(true);
  fillConcepts();
  refresh();
  $('bulk-text').focus();
}

export function closeBulk() {
  $('bulk-form').hidden = true;
  $('bulk-text').value = '';
  $('bulk-error').textContent = '';
  rows = [];
  renderPreview();
  $('bulk-summary').textContent = '';
  actions?.onToggle(false);
}

export function isBulkOpen() {
  return !$('bulk-form').hidden;
}

// 문제은행이 바뀌면(저장 직후 등) 이미 있는 문제 표시·개념 목록을 다시
export function refreshBulk() {
  if (!isBulkOpen()) return;
  fillConcepts();
  refresh();
}

async function onSave() {
  const ok = rows.filter((r) => !r.errors.length && !r.duplicate).map((r) => r.fields);
  if (ok.length === 0 || ok.length > BULK_MAX) return;
  $('bulk-save-btn').disabled = true;
  $('bulk-error').textContent = '';
  try {
    const n = await actions.addMany(ok);
    const left = rows.length - ok.length;
    closeBulk();
    actions.onSaved(`문제 ${n}개를 넣었어요${left ? ` (넣지 않은 문제 ${left}개)` : ''}`);
  } catch (e) {
    $('bulk-error').textContent = `저장하지 못했어요 (${reasonText(e)})`;
    $('bulk-save-btn').disabled = false;
  }
}

// 끌어다 놓기: 넣기 칸과 문제은행 화면 어디든 (닫혀 있으면 열고 읽는다)
function setupDrop() {
  const area = $('bank-view');
  const hasFile = (e) => [...(e.dataTransfer?.types ?? [])].includes('Files');
  area.addEventListener('dragover', (e) => {
    if (!hasFile(e)) return;
    e.preventDefault();
    $('bulk-drop').classList.add('dragging');
  });
  area.addEventListener('dragleave', (e) => {
    if (e.relatedTarget && area.contains(e.relatedTarget)) return;
    $('bulk-drop').classList.remove('dragging');
  });
  area.addEventListener('drop', (e) => {
    if (!hasFile(e)) return;
    e.preventDefault();
    $('bulk-drop').classList.remove('dragging');
    if (!isBulkOpen()) openBulk();
    loadFile(e.dataTransfer.files[0] ?? e.dataTransfer.items?.[0]?.getAsFile());
  });
}

export function setupBulk(questions, bulkActions) {
  getQuestions = questions;
  actions = bulkActions;
  $('bulk-subject').replaceChildren(new Option('고르기', ''), ...SUBJECTS.map((s) => new Option(s, s)));
  $('bulk-difficulty').replaceChildren(new Option('고르기', ''), ...DIFFICULTIES.map((d) => new Option(d, d)));
  $('bulk-text').placeholder = EXAMPLE;
  $('bulk-text').addEventListener('input', refresh);
  $('bulk-subject').addEventListener('change', () => { fillConcepts(); refresh(); });
  $('bulk-difficulty').addEventListener('change', refresh);
  $('bulk-concept').addEventListener('input', refresh);
  $('bulk-file').addEventListener('change', (e) => { loadFile(e.target.files[0]); e.target.value = ''; });
  $('bulk-example').addEventListener('click', (e) => { e.preventDefault(); $('bulk-text').value = EXAMPLE; refresh(); });
  $('bulk-save-btn').addEventListener('click', onSave);
  $('bulk-cancel-btn').addEventListener('click', closeBulk);
  setupDrop();
}
