const Database = require('better-sqlite3');
const path = require('path');
const { app } = require('electron');

let db;
let stmts = {};

function init() {
  const dataDir = app.getPath('userData');
  db = new Database(path.join(dataDir, 'pomodoro.db'));
  db.pragma('journal_mode = WAL');

  db.exec(`
    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      color_tag TEXT NOT NULL DEFAULT '#059669',
      archived INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
    );
    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id INTEGER,
      type TEXT NOT NULL,
      planned_duration INTEGER NOT NULL,
      actual_duration INTEGER,
      started_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
      ended_at TEXT,
      completed INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  stmts.insertSetting = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  const defaults = [
    ['work_duration', '25'],
    ['short_break_duration', '5'],
    ['long_break_duration', '15'],
    ['long_break_interval', '4'],
    ['always_on_top', '0'],
    ['sound_enabled', '1'],
  ];
  for (const [k, v] of defaults) stmts.insertSetting.run(k, v);

  stmts.listTasks = db.prepare('SELECT * FROM tasks WHERE archived = 0 ORDER BY created_at DESC');
  stmts.createTask = db.prepare('INSERT INTO tasks (name, color_tag) VALUES (?, ?)');
  stmts.updateTask = db.prepare('UPDATE tasks SET name = ?, color_tag = ? WHERE id = ?');
  stmts.archiveTask = db.prepare('UPDATE tasks SET archived = 1 WHERE id = ?');
  stmts.deleteTask = db.prepare('DELETE FROM tasks WHERE id = ?');

  stmts.createSession = db.prepare('INSERT INTO sessions (task_id, type, planned_duration) VALUES (?, ?, ?)');
  stmts.completeSession = db.prepare(
    "UPDATE sessions SET actual_duration = ?, ended_at = datetime('now','localtime'), completed = 1 WHERE id = ?"
  );

  stmts.getSetting = db.prepare('SELECT value FROM settings WHERE key = ?');
  stmts.setSetting = db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)');
  stmts.getAllSettings = db.prepare('SELECT * FROM settings');

  stmts.todayStats = db.prepare(`
    SELECT COUNT(*) as count, COALESCE(SUM(actual_duration), 0) as total_seconds
    FROM sessions
    WHERE type = 'work' AND completed = 1
    AND date(started_at) = date('now','localtime')
  `);
}

module.exports = {
  init,

  listTasks() { return stmts.listTasks.all(); },
  createTask(name, color) {
    const info = stmts.createTask.run(name, color || '#059669');
    return { id: Number(info.lastInsertRowid), name, color_tag: color || '#059669', archived: 0 };
  },
  updateTask(id, name, color) { stmts.updateTask.run(name, color, Number(id)); },
  archiveTask(id) { stmts.archiveTask.run(Number(id)); },
  deleteTask(id) { stmts.deleteTask.run(Number(id)); },

  createSession(taskId, type, plannedDuration) {
    const info = stmts.createSession.run(taskId || null, type, plannedDuration);
    return Number(info.lastInsertRowid);
  },
  completeSession(id, actualDuration) {
    stmts.completeSession.run(actualDuration, Number(id));
  },

  getSetting(key) {
    const row = stmts.getSetting.get(key);
    return row ? row.value : null;
  },
  setSetting(key, value) { stmts.setSetting.run(key, String(value)); },
  getAllSettings() {
    const rows = stmts.getAllSettings.all();
    const obj = {};
    for (const r of rows) obj[r.key] = r.value;
    return obj;
  },

  getTodayStats() {
    const row = stmts.todayStats.get();
    return { count: row.count, totalSeconds: row.total_seconds };
  },
};
