// ── Constants ──────────────────────────────────────────────────────
const PHASE = { WORK: 'work', SHORT_BREAK: 'short_break', LONG_BREAK: 'long_break' };

// ── State ──────────────────────────────────────────────────────────
let settings = { work_duration: 25, short_break_duration: 5, long_break_duration: 15, long_break_interval: 4, sound_enabled: '1' };
let phase = PHASE.WORK;
let isRunning = false;
let secondsRemaining = 25 * 60;
let roundCount = 0;
let currentSessionId = null;
let currentTaskId = null;
let intervalId = null;

// ── DOM refs ───────────────────────────────────────────────────────
const el = {
  phaseLabel: document.getElementById('phase-label'),
  timerDisplay: document.getElementById('timer-display'),
  currentTaskDisplay: document.getElementById('current-task-display'),
  btnStart: document.getElementById('btn-start'),
  btnPause: document.getElementById('btn-pause'),
  btnSkip: document.getElementById('btn-skip'),
  btnReset: document.getElementById('btn-reset'),
  progressDots: document.getElementById('progress-dots'),
  taskList: document.getElementById('task-list'),
  emptyHint: document.getElementById('empty-hint'),
  statCount: document.getElementById('stat-count'),
  statMinutes: document.getElementById('stat-minutes'),
  btnAddTask: document.getElementById('btn-add-task'),
  addTaskForm: document.getElementById('add-task-form'),
  inputTaskName: document.getElementById('input-task-name'),
  btnConfirmAdd: document.getElementById('btn-confirm-add'),
  btnCancelAdd: document.getElementById('btn-cancel-add'),
};

// ── Audio ──────────────────────────────────────────────────────────
function playChime() {
  if (settings.sound_enabled !== '1') return;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const notes = [880, 1100, 1320];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.2, ctx.currentTime + i * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.12 + 0.2);
      osc.start(ctx.currentTime + i * 0.12);
      osc.stop(ctx.currentTime + i * 0.12 + 0.2);
    });
  } catch (_) { /* ignore audio errors */ }
}

// ── Display ────────────────────────────────────────────────────────
function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}

function updateDisplay() {
  el.timerDisplay.textContent = formatTime(secondsRemaining);

  if (phase === PHASE.WORK) {
    el.phaseLabel.textContent = '专注中';
    el.phaseLabel.className = 'phase-label working';
    el.timerDisplay.className = 'timer-display working';
  } else {
    el.phaseLabel.textContent = '休息中';
    el.phaseLabel.className = 'phase-label break';
    el.timerDisplay.className = 'timer-display break';
  }

  if (!isRunning && secondsRemaining === settings.work_duration * 60) {
    el.phaseLabel.textContent = '准备开始';
    el.phaseLabel.className = 'phase-label';
    el.timerDisplay.className = 'timer-display';
  }
}

function updateProgressDots() {
  const interval = settings.long_break_interval;
  el.progressDots.innerHTML = '';
  for (let i = 0; i < interval; i++) {
    const dot = document.createElement('span');
    dot.className = 'dot';
    if (i < roundCount) dot.classList.add('done');
    if (i === roundCount && phase === PHASE.WORK && (isRunning || secondsRemaining < settings.work_duration * 60)) {
      dot.classList.add('current');
    }
    el.progressDots.appendChild(dot);
  }
}

function updateControls() {
  if (isRunning) {
    el.btnStart.classList.add('hidden');
    el.btnPause.classList.remove('hidden');
    el.btnSkip.disabled = false;
    el.btnReset.disabled = false;
  } else {
    el.btnStart.classList.remove('hidden');
    el.btnPause.classList.add('hidden');
    el.btnSkip.disabled = (secondsRemaining === settings.work_duration * 60);
    el.btnReset.disabled = (secondsRemaining === settings.work_duration * 60);
  }
}

function updateTrayTooltip() {
  const status = isRunning ? formatTime(secondsRemaining) : '已暂停';
  window.pomodoroAPI.setTrayTooltip('墨言番茄钟 - ' + status);
}

function refreshAll() {
  updateDisplay();
  updateProgressDots();
  updateControls();
  updateTrayTooltip();
}

// ── Timer logic ────────────────────────────────────────────────────
function tick() {
  secondsRemaining--;
  refreshAll();

  if (secondsRemaining <= 0) {
    completePhase();
  }
}

async function completePhase() {
  clearInterval(intervalId);
  isRunning = false;
  intervalId = null;
  playChime();

  // Complete session record
  if (currentSessionId) {
    const planned = phase === PHASE.WORK
      ? settings.work_duration * 60
      : phase === PHASE.SHORT_BREAK
        ? settings.short_break_duration * 60
        : settings.long_break_duration * 60;
    await window.pomodoroAPI.completeSession(currentSessionId, planned);
    currentSessionId = null;
  }

  if (phase === PHASE.WORK) {
    roundCount++;
    await window.pomodoroAPI.notify('番茄钟完成', `已完成 ${roundCount} 个番茄，休息一下吧！`);
    if (roundCount >= settings.long_break_interval) {
      startBreak(PHASE.LONG_BREAK);
    } else {
      startBreak(PHASE.SHORT_BREAK);
    }
  } else {
    if (phase === PHASE.LONG_BREAK) roundCount = 0;
    await window.pomodoroAPI.notify('休息结束', '准备开始下一个番茄钟！');
    startWork();
  }

  refreshAll();
  loadTodayStats();
}

function startCountdown() {
  isRunning = true;
  intervalId = setInterval(tick, 1000);
  refreshAll();
}

async function startWork() {
  phase = PHASE.WORK;
  secondsRemaining = settings.work_duration * 60;
  currentSessionId = await window.pomodoroAPI.createSession(
    currentTaskId, 'work', secondsRemaining
  );
  startCountdown();
}

async function startBreak(type) {
  phase = type;
  const dur = type === PHASE.SHORT_BREAK
    ? settings.short_break_duration : settings.long_break_duration;
  secondsRemaining = dur * 60;
  currentSessionId = await window.pomodoroAPI.createSession(
    currentTaskId, type, secondsRemaining
  );
  startCountdown();
}

function pause() {
  clearInterval(intervalId);
  isRunning = false;
  intervalId = null;
  refreshAll();
}

function skip() {
  clearInterval(intervalId);
  isRunning = false;
  intervalId = null;
  currentSessionId = null;
  secondsRemaining = 0;
  completePhase();
}

async function reset() {
  clearInterval(intervalId);
  isRunning = false;
  intervalId = null;
  currentSessionId = null;
  phase = PHASE.WORK;
  secondsRemaining = settings.work_duration * 60;
  roundCount = 0;
  await loadTodayStats();
  refreshAll();
}

// ── Task UI ────────────────────────────────────────────────────────
async function loadTasks() {
  const tasks = await window.pomodoroAPI.listTasks();
  el.taskList.innerHTML = '';
  if (tasks.length === 0) {
    el.emptyHint.classList.remove('hidden');
  } else {
    el.emptyHint.classList.add('hidden');
  }
  tasks.forEach(task => {
    const li = document.createElement('li');
    li.className = 'task-item' + (task.id === currentTaskId ? ' active' : '');
    li.innerHTML = `
      <span class="task-color" style="background:${task.color_tag}"></span>
      <span class="task-name">${escapeHtml(task.name)}</span>
      <button class="task-delete" data-id="${task.id}">&times;</button>
    `;
    li.addEventListener('click', (e) => {
      if (e.target.classList.contains('task-delete')) return;
      selectTask(task.id, task.name);
    });
    li.querySelector('.task-delete').addEventListener('click', async (e) => {
      e.stopPropagation();
      await window.pomodoroAPI.archiveTask(task.id);
      if (currentTaskId === task.id) selectTask(null, null);
      loadTasks();
    });
    el.taskList.appendChild(li);
  });
}

function selectTask(id, name) {
  currentTaskId = id;
  el.currentTaskDisplay.textContent = name ? '当前：' + name : '未选择任务';
  document.querySelectorAll('.task-item').forEach(el => el.classList.remove('active'));
  if (id) {
    const items = document.querySelectorAll('.task-item');
    items.forEach(item => {
      if (item.querySelector('.task-delete')?.dataset.id == id) {
        item.classList.add('active');
      }
    });
  }
}

async function addTask() {
  const name = el.inputTaskName.value.trim();
  if (!name) return;
  await window.pomodoroAPI.createTask(name, '#059669');
  el.inputTaskName.value = '';
  el.addTaskForm.classList.add('hidden');
  loadTasks();
}

async function loadTodayStats() {
  const stats = await window.pomodoroAPI.getTodayStats();
  el.statCount.textContent = stats.count;
  el.statMinutes.textContent = Math.floor(stats.totalSeconds / 60);
}

// ── Settings ────────────────────────────────────────────────────────
async function loadSettings() {
  const raw = await window.pomodoroAPI.getAllSettings();
  settings.work_duration = parseInt(raw.work_duration) || 25;
  settings.short_break_duration = parseInt(raw.short_break_duration) || 5;
  settings.long_break_duration = parseInt(raw.long_break_duration) || 15;
  settings.long_break_interval = parseInt(raw.long_break_interval) || 4;
  settings.sound_enabled = raw.sound_enabled || '1';
  secondsRemaining = settings.work_duration * 60;
}

// ── Utils ───────────────────────────────────────────────────────────
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// ── Event bindings ──────────────────────────────────────────────────
el.btnStart.addEventListener('click', () => {
  if (secondsRemaining === settings.work_duration * 60 && !currentSessionId) {
    startWork();
  } else if (!isRunning) {
    startCountdown();
  }
});

el.btnPause.addEventListener('click', pause);
el.btnSkip.addEventListener('click', skip);
el.btnReset.addEventListener('click', reset);

el.btnAddTask.addEventListener('click', () => {
  el.addTaskForm.classList.toggle('hidden');
  if (!el.addTaskForm.classList.contains('hidden')) el.inputTaskName.focus();
});

el.btnCancelAdd.addEventListener('click', () => {
  el.addTaskForm.classList.add('hidden');
  el.inputTaskName.value = '';
});

el.btnConfirmAdd.addEventListener('click', addTask);
el.inputTaskName.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') addTask();
  if (e.key === 'Escape') {
    el.addTaskForm.classList.add('hidden');
    el.inputTaskName.value = '';
  }
});

// ── Init ────────────────────────────────────────────────────────────
async function init() {
  await loadSettings();
  refreshAll();
  await loadTasks();
  await loadTodayStats();
}

init();
