// 문제은행 화면 (design.md 문제은행): 거르기 줄(과목·난이도·학습 개념·검색), 문제 표, 수정·삭제.
// Firestore 저장 함수는 main.js에서 넘겨받는다 (store: { add, addMany, update, remove, importDefaults, share, reshare }).
// '여러 문제 한꺼번에 넣기'는 bulkImport.js
import { reasonText } from '../firebase/errors.js';
import {
  SUBJECTS, DIFFICULTIES, conceptFilterOptions, filterQuestions,
  addedAt, DATE_RANGES, filterByDate, SORTS, sortQuestions, GROUPS, groupQuestions, dateLabel,
} from './bankRules.js';
import {
  setupBankForm, openForm, closeForm, isEditing, refreshConcepts,
} from './bankForm.js';
import { confirmDelete } from './confirmDialog.js';
import { ShareError } from './sharedBank.js';
import {
  setupBulk, openBulk, closeBulk, isBulkOpen, refreshBulk,
} from './bulkImport.js';

const $ = (id) => document.getElementById(id);
const COLUMNS = ['과목', '난이도', '학습 개념', '문제', '정답', '출처', '넣은 날짜', '공유', ''];
const folded = new Set(); // 접은 묶음 (2026-11-29)

// 출처: 직접 만든 문제 / 기본 문제 / 공유 문제은행에서 가져온 문제(작성자 공유 이름)
function sourceText(q) {
  if (q.source === 'shared') return `공유: ${q.origin?.authorName ?? ''}`;
  if (q.source === 'default') return '기본 문제';
  return '직접 만듦'; // 공유했는지는 '공유' 칸에 따로 보인다
}

let questions = [];
let loaded = false;
let store = null;
let noticeTimer = null;
const toShare = new Set(); // 골라서 공유할 내 문제 id (2026-11-29)

function message(text, className) {
  const p = document.createElement('p');
  p.className = `small-text ${className}`;
  p.textContent = text;
  $('q-list').replaceChildren(p);
}

function showNotice(text) {
  clearTimeout(noticeTimer);
  $('bank-notice').textContent = text;
  noticeTimer = setTimeout(() => { $('bank-notice').textContent = ''; }, 2000);
}

function currentFilter() {
  return {
    subject: $('f-subject').value,
    difficulty: $('f-difficulty').value,
    concept: $('f-concept').value,
    keyword: $('f-keyword').value,
  };
}

// 과목에 맞게 학습 개념 거르기 목록을 다시 만든다. 고르던 개념이 사라지면 '전체'로
function fillConceptFilter() {
  const select = $('f-concept');
  const selected = select.value;
  const options = conceptFilterOptions(questions, $('f-subject').value);
  select.replaceChildren(new Option('전체', ''), ...options.map((o) => new Option(o.label, o.value)));
  select.value = options.some((o) => o.value === selected) ? selected : '';
}

function textButton(label, onClick, danger = false) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = danger ? 'link-btn danger' : 'link-btn';
  b.textContent = label;
  b.addEventListener('click', onClick);
  return b;
}

async function onDelete(q) {
  const ok = await confirmDelete(`'${q.question}' 문제를 삭제할까요? 이미 만든 활동과 공유 문제은행에 올린 문제는 남아 있어요.`);
  if (!ok) return;
  try {
    await store.remove(q.id);
    if (isEditing(q.id)) closeForm();
    showNotice('삭제했어요');
  } catch (e) {
    $('bank-error').textContent = `문제를 삭제하지 못했어요 (${reasonText(e)})`;
  }
}

// 고른 문제 한꺼번에 공유: 하나씩 올리고, 공유 이름이 없으면 바로 멈춘다
async function onShareMany() {
  const list = questions.filter((q) => toShare.has(q.id) && q.source === 'teacher' && !q.sharedId);
  if (list.length === 0) return;
  $('bank-error').textContent = '';
  $('q-share-many-btn').disabled = true;
  let done = 0;
  try {
    for (const q of list) {
      await store.share(q);
      toShare.delete(q.id);
      done += 1;
    }
    showNotice(`문제 ${done}개를 공유 문제은행에 올렸어요`);
  } catch (e) {
    const why = e instanceof ShareError ? e.message : `공유하지 못했어요 (${reasonText(e)})`;
    $('bank-error').textContent = done ? `${done}개는 올렸고, 나머지는 멈췄어요 — ${why}` : why;
  } finally {
    render();
  }
}

function renderShareBar() {
  const shareable = new Set(questions.filter((q) => q.source === 'teacher' && !q.sharedId).map((q) => q.id));
  [...toShare].forEach((id) => { if (!shareable.has(id)) toShare.delete(id); });
  $('q-share-bar').hidden = shareable.size === 0;
  $('q-share-count').textContent = `공유할 문제 ${toShare.size}개 골랐어요`;
  $('q-share-many-btn').disabled = toShare.size === 0;
}

async function onShare(q) {
  $('bank-error').textContent = '';
  try {
    if (q.sharedId) {
      await store.reshare(q);
      showNotice('공유 문제를 지금 내용으로 고쳤어요');
    } else {
      await store.share(q);
      showNotice('공유 문제은행에 올렸어요');
    }
  } catch (e) {
    $('bank-error').textContent = e instanceof ShareError ? e.message : `공유하지 못했어요 (${reasonText(e)})`;
  }
}

function render() {
  if (!loaded) return;
  renderShareBar();
  if (questions.length === 0) {
    message('아직 문제가 없어요. 문제 추가를 눌러 첫 문제를 만들어 보세요.', 'muted');
    return;
  }
  const shown = sortQuestions(filterByDate(filterQuestions(questions, currentFilter()), $('f-date').value), $('f-sort').value);
  if (shown.length === 0) {
    message('조건에 맞는 문제가 없어요. 거르기나 검색어를 바꿔 보세요.', 'muted');
    return;
  }

  const table = document.createElement('table');
  table.className = 'table';
  const head = table.createTHead().insertRow();
  COLUMNS.forEach((label) => {
    const th = document.createElement('th');
    th.textContent = label;
    if (!label) { th.textContent = '관리'; th.className = 'sr-only-text'; } // 화면 읽기용 이름 (보이지 않음)
    head.appendChild(th);
  });
  const body = table.createTBody();
  // 묶어 보기: 묶음 머리줄(이름 · n문제)을 누르면 접고 편다
  const by = $('f-group').value;
  const entries = []; // 묶음 머리줄과 문제 줄을 순서대로
  groupQuestions(shown, by).forEach((g) => {
    const open = !folded.has(`${by}\n${g.key}`);
    if (by) entries.push({ head: g, open });
    if (open) g.items.forEach((q) => entries.push({ q }));
  });
  entries.forEach(({ head: g, open, q }) => {
    if (g) {
      const head = body.insertRow();
      head.className = 'group-row clickable';
      const cell = head.insertCell();
      cell.colSpan = COLUMNS.length;
      cell.textContent = `${open ? '▾' : '▸'} ${g.label} · ${g.items.length}문제`;
      head.addEventListener('click', () => {
        const k = `${by}\n${g.key}`;
        if (folded.has(k)) folded.delete(k); else folded.add(k);
        render();
      });
      return;
    }
    const row = body.insertRow();
    row.dataset.questionId = q.id;
    [q.subject, q.difficulty, q.learningConcept, q.question, q.choices[q.answer], sourceText(q), dateLabel(addedAt(q))].forEach((value) => {
      row.insertCell().textContent = value ?? '';
    });
    // 공유 칸: 직접 만든 문제만 눈에 띄는 버튼. 이미 공유했으면 '공유됨' 표시와 '공유 갱신'(지금 내용으로 고치기)
    const shareCell = row.insertCell();
    shareCell.className = 'share-cell';
    if (q.source === 'teacher') {
      if (q.sharedId) {
        const badge = document.createElement('span');
        badge.className = 'share-badge';
        badge.textContent = '✓ 공유됨';
        shareCell.append(badge);
      }
      if (!q.sharedId) {
        const box = document.createElement('input');
        box.type = 'checkbox';
        box.className = 'share-pick';
        box.checked = toShare.has(q.id);
        box.setAttribute('aria-label', '골라서 공유할 문제로 고르기');
        box.addEventListener('change', () => { if (box.checked) toShare.add(q.id); else toShare.delete(q.id); renderShareBar(); });
        shareCell.append(box);
      }
      const b = document.createElement('button');
      b.type = 'button';
      b.className = q.sharedId ? 'btn small' : 'btn small share-btn';
      b.textContent = q.sharedId ? '공유 갱신' : '공유하기';
      b.title = q.sharedId ? '공유 문제은행의 문제를 지금 내용으로 고쳐요' : '다른 선생님이 쓸 수 있게 공유 문제은행에 올려요';
      b.addEventListener('click', () => onShare(q));
      shareCell.append(b);
    } else {
      // 버튼이 없는 이유를 그 자리에 적는다 (기본 문제는 모든 선생님이 이미 불러올 수 있고, 가져온 문제는 원래 작성자 것)
      shareCell.textContent = q.source === 'shared' ? '가져온 문제' : '—';
      shareCell.title = q.source === 'shared' ? '가져온 문제는 원래 작성자 것이라 다시 공유하지 않아요' : '기본 문제는 모든 선생님이 이미 불러올 수 있어 공유하지 않아요';
      shareCell.classList.add('muted', 'share-none');
    }
    const actionsCell = row.insertCell();
    actionsCell.className = 'row-actions';
    actionsCell.append(textButton('수정', () => openForm(q)));
    actionsCell.append(textButton('삭제', () => onDelete(q), true));
  });
  $('q-list').replaceChildren(table);
}

// 기본 문제 불러오기: questions.json(기능 시험용 예시)을 내 문제은행에 넣는다. 이미 있는 문제는 건너뛴다.
async function onImportDefaults() {
  $('bank-error').textContent = '';
  $('q-import-btn').disabled = true;
  try {
    const res = await fetch('questions.json');
    if (!res.ok) throw new Error(`questions.json ${res.status}`);
    const { added, skipped } = await store.importDefaults(await res.json());
    showNotice(added > 0
      ? `기본 문제 ${added}개를 불러왔어요${skipped > 0 ? ` (이미 있는 ${skipped}개는 건너뜀)` : ''}`
      : '기본 문제가 이미 모두 있어요');
  } catch (e) {
    $('bank-error').textContent = `기본 문제를 불러오지 못했어요 (${reasonText(e)})`;
  } finally {
    $('q-import-btn').disabled = false;
  }
}

// 실시간 구독에서 받은 내 문제 목록
export function setQuestions(list) {
  questions = list;
  loaded = true;
  fillConceptFilter();
  refreshConcepts();
  refreshBulk();
  render();
}

export function showBankLoading() {
  loaded = false;
  questions = [];
  $('bank-error').textContent = '';
  message('불러오는 중…', 'muted');
}

export function showBankError(error) {
  message(`문제은행을 불러오지 못했어요 (${reasonText(error)})`, 'error');
}

// 로그아웃할 때: 양식을 닫고 목록을 비운다
export function resetBank() {
  closeForm();
  if (isBulkOpen()) closeBulk();
  questions = [];
  loaded = false;
  $('q-list').replaceChildren();
}

export function setupBank(bankStore) {
  store = bankStore;
  $('f-subject').replaceChildren(new Option('전체', ''), ...SUBJECTS.map((s) => new Option(s, s)));
  $('f-difficulty').replaceChildren(new Option('전체', ''), ...DIFFICULTIES.map((d) => new Option(d, d)));
  fillConceptFilter();
  $('f-subject').addEventListener('change', () => { fillConceptFilter(); render(); });
  $('f-difficulty').addEventListener('change', render);
  $('f-concept').addEventListener('change', render);
  $('f-keyword').addEventListener('input', render);
  $('f-date').replaceChildren(...DATE_RANGES.map(([v, t]) => new Option(t, v)));
  $('f-sort').replaceChildren(...SORTS.map(([v, t]) => new Option(t, v)));
  $('f-group').replaceChildren(...GROUPS.map(([v, t]) => new Option(t, v)));
  ['f-date', 'f-sort', 'f-group'].forEach((id) => $(id).addEventListener('change', render));

  setupBankForm(() => questions, {
    add: (fields) => store.add(fields),
    update: (id, fields) => store.update(id, fields),
    onSaved: showNotice,
    onToggle: (open) => { $('q-add-btn').hidden = open; $('q-bulk-btn').hidden = open; },
  });
  setupBulk(() => questions, {
    addMany: (list) => store.addMany(list),
    onSaved: showNotice,
    onToggle: (open) => { $('q-add-btn').hidden = open; $('q-bulk-btn').hidden = open; },
  });
  $('q-bulk-btn').addEventListener('click', () => {
    $('bank-error').textContent = '';
    closeForm();
    openBulk();
  });
  $('q-import-btn').addEventListener('click', onImportDefaults);
  $('q-share-many-btn').addEventListener('click', onShareMany);
  $('q-share-all-btn').addEventListener('click', () => {
    filterQuestions(questions, currentFilter()).filter((q) => q.source === 'teacher' && !q.sharedId).forEach((q) => toShare.add(q.id));
    render();
  });
  $('q-share-none-btn').addEventListener('click', () => { toShare.clear(); render(); });
  $('q-add-btn').addEventListener('click', () => {
    $('bank-error').textContent = '';
    if (isBulkOpen()) closeBulk();
    openForm();
  });
}
