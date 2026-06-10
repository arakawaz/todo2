/* ============================================================
   TODOアプリ ロジック
   - localStorage にタスクを保存（ブラウザを閉じても残る）
   - 機能: 追加 / 完了切り替え / 削除 / 締切日 / 優先度(3段階) / フィルタ
   ============================================================ */

const STORAGE_KEY = "todo-app.tasks";

// 優先度の表示順（高→中→低）と日本語ラベル
const PRIORITY_ORDER = { high: 0, mid: 1, low: 2 };
const PRIORITY_LABEL = { high: "高", mid: "中", low: "低" };

// ---- DOM参照 ----
const form = document.getElementById("todo-form");
const taskInput = document.getElementById("task-input");
const dueInput = document.getElementById("due-input");
const priorityInput = document.getElementById("priority-input");
const listEl = document.getElementById("todo-list");
const emptyMsg = document.getElementById("empty-msg");
const footer = document.getElementById("footer");
const countEl = document.getElementById("count");
const clearDoneBtn = document.getElementById("clear-done");
const filtersEl = document.getElementById("filters");

// ---- 状態 ----
let tasks = loadTasks();
let currentFilter = "all"; // all | active | done

// ============================================================
// 永続化
// ============================================================
function loadTasks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    // 保存データが壊れていても起動できるようにする
    console.error("タスクの読み込みに失敗しました:", e);
    return [];
  }
}

function saveTasks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

// ============================================================
// ユーティリティ
// ============================================================

// 衝突しにくいID（時刻＋乱数）
function createId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

// 今日の日付を "YYYY-MM-DD" で返す（ローカル時間基準）
function todayStr() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

// 締切が過ぎているか（未完了タスクのみ対象）
function isOverdue(task) {
  return !task.done && task.due && task.due < todayStr();
}

// "YYYY-MM-DD" を "M/D（曜）" 形式に整形
function formatDue(due) {
  const [y, m, d] = due.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  const week = ["日", "月", "火", "水", "木", "金", "土"][date.getDay()];
  return `${m}/${d}（${week}）`;
}

// 表示用に並び替え: 未完了→完了、次に優先度、次に締切日
function sortedTasks(items) {
  return [...items].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    if (PRIORITY_ORDER[a.priority] !== PRIORITY_ORDER[b.priority]) {
      return PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
    }
    // 締切なしは後ろへ
    if (a.due && b.due) return a.due.localeCompare(b.due);
    if (a.due) return -1;
    if (b.due) return 1;
    return 0;
  });
}

// ============================================================
// 描画
// ============================================================
function render() {
  // フィルタ適用
  const filtered = tasks.filter((t) => {
    if (currentFilter === "active") return !t.done;
    if (currentFilter === "done") return t.done;
    return true;
  });

  listEl.innerHTML = "";

  for (const task of sortedTasks(filtered)) {
    listEl.appendChild(createTaskElement(task));
  }

  // 空表示の切り替え
  const hasAny = tasks.length > 0;
  emptyMsg.hidden = filtered.length > 0;
  footer.hidden = !hasAny;

  // 件数表示
  const remaining = tasks.filter((t) => !t.done).length;
  countEl.textContent = `未完了 ${remaining} 件 / 全 ${tasks.length} 件`;
}

// 1タスクの要素を生成
function createTaskElement(task) {
  const li = document.createElement("li");
  li.className = `todo-item priority-${task.priority}`;
  if (task.done) li.classList.add("done");

  // チェックボックス
  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.className = "todo-checkbox";
  checkbox.checked = task.done;
  checkbox.addEventListener("change", () => toggleTask(task.id));

  // 本文（テキスト＋メタ情報）
  const body = document.createElement("div");
  body.className = "todo-body";

  const text = document.createElement("div");
  text.className = "todo-text";
  text.textContent = task.text;
  body.appendChild(text);

  const meta = document.createElement("div");
  meta.className = "todo-meta";

  // 優先度バッジ
  const badge = document.createElement("span");
  badge.className = `badge ${task.priority}`;
  badge.textContent = `優先度: ${PRIORITY_LABEL[task.priority]}`;
  meta.appendChild(badge);

  // 締切日
  if (task.due) {
    const due = document.createElement("span");
    due.className = "due";
    if (isOverdue(task)) {
      due.classList.add("overdue");
      due.textContent = `⚠ 期限切れ ${formatDue(task.due)}`;
    } else {
      due.textContent = `📅 ${formatDue(task.due)}`;
    }
    meta.appendChild(due);
  }

  body.appendChild(meta);

  // 削除ボタン
  const delBtn = document.createElement("button");
  delBtn.className = "delete-btn";
  delBtn.type = "button";
  delBtn.textContent = "×";
  delBtn.title = "削除";
  delBtn.setAttribute("aria-label", "削除");
  delBtn.addEventListener("click", () => deleteTask(task.id));

  li.appendChild(checkbox);
  li.appendChild(body);
  li.appendChild(delBtn);
  return li;
}

// ============================================================
// 操作（追加・完了・削除）
// ============================================================
function addTask(text, due, priority) {
  tasks.push({
    id: createId(),
    text: text,
    due: due || "",
    priority: priority,
    done: false,
    createdAt: Date.now(),
  });
  saveTasks();
  render();
}

function toggleTask(id) {
  const task = tasks.find((t) => t.id === id);
  if (!task) return;
  task.done = !task.done;
  saveTasks();
  render();
}

function deleteTask(id) {
  tasks = tasks.filter((t) => t.id !== id);
  saveTasks();
  render();
}

function clearDone() {
  const doneCount = tasks.filter((t) => t.done).length;
  if (doneCount === 0) return;
  if (!confirm(`完了した ${doneCount} 件のタスクを削除しますか？`)) return;
  tasks = tasks.filter((t) => !t.done);
  saveTasks();
  render();
}

// ============================================================
// イベント登録
// ============================================================
form.addEventListener("submit", (e) => {
  e.preventDefault();
  const text = taskInput.value.trim();
  if (!text) return; // 空白のみは追加しない

  addTask(text, dueInput.value, priorityInput.value);

  // 入力欄をリセット（優先度は「中」に戻す）
  form.reset();
  priorityInput.value = "mid";
  taskInput.focus();
});

clearDoneBtn.addEventListener("click", clearDone);

filtersEl.addEventListener("click", (e) => {
  const btn = e.target.closest(".filter-btn");
  if (!btn) return;
  currentFilter = btn.dataset.filter;
  // ボタンの選択状態を更新
  filtersEl.querySelectorAll(".filter-btn").forEach((b) => {
    b.classList.toggle("active", b === btn);
  });
  render();
});

// ---- 初期表示 ----
render();
