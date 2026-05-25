const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');
const { app } = require('electron');

let db;
let SQL;
let dbPath;

async function init() {
  SQL = await initSqlJs();
  const dataDir = app.getPath('userData');
  dbPath = path.join(dataDir, 'pomodoro.db');

  try {
    const buf = fs.readFileSync(dbPath);
    db = new SQL.Database(buf);
  } catch {
    db = new SQL.Database();
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      color_tag TEXT NOT NULL DEFAULT '#059669',
      archived INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
    )
  `);
  db.run(`
    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id INTEGER,
      type TEXT NOT NULL,
      planned_duration INTEGER NOT NULL,
      actual_duration INTEGER,
      started_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
      ended_at TEXT,
      completed INTEGER NOT NULL DEFAULT 0
    )
  `);
  db.run(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )
  `);

  const defaults = [
    ['work_duration', '25'],
    ['short_break_duration', '5'],
    ['long_break_duration', '15'],
    ['long_break_interval', '4'],
    ['always_on_top', '0'],
    ['sound_enabled', '1'],
  ];
  for (const [k, v] of defaults) {
    db.run('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)', [k, v]);
  }

  save();
}

function save() {
  const data = db.export();
  fs.writeFileSync(dbPath, Buffer.from(data));
}

function queryAll(sql, params = []) {
  const stmt = db.prepare(sql);
  if (params.length) stmt.bind(params);
  const rows = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }
  stmt.free();
  return rows;
}

function queryOne(sql, params = []) {
  const rows = queryAll(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

function run(sql, params = []) {
  db.run(sql, params);
  save();
}

function lastId() {
  const row = queryOne('SELECT last_insert_rowid() as id');
  return row ? row.id : 0;
}

module.exports = {
  init,

  listTasks() {
    return queryAll('SELECT * FROM tasks WHERE archived = 0 ORDER BY created_at DESC');
  },

  createTask(name, color) {
    run('INSERT INTO tasks (name, color_tag) VALUES (?, ?)', [name, color || '#059669']);
    const id = lastId();
    return { id, name, color_tag: color || '#059669', archived: 0 };
  },

  updateTask(id, name, color) {
    run('UPDATE tasks SET name = ?, color_tag = ? WHERE id = ?', [name, color, Number(id)]);
  },

  archiveTask(id) {
    run('UPDATE tasks SET archived = 1 WHERE id = ?', [Number(id)]);
  },

  deleteTask(id) {
    run('DELETE FROM tasks WHERE id = ?', [Number(id)]);
  },

  createSession(taskId, type, plannedDuration) {
    run('INSERT INTO sessions (task_id, type, planned_duration) VALUES (?, ?, ?)',
      [taskId || null, type, plannedDuration]);
    return lastId();
  },

  completeSession(id, actualDuration) {
    run(`UPDATE sessions SET actual_duration = ?, ended_at = datetime('now','localtime'), completed = 1 WHERE id = ?`,
      [actualDuration, Number(id)]);
  },

  getSetting(key) {
    const row = queryOne('SELECT value FROM settings WHERE key = ?', [key]);
    return row ? row.value : null;
  },

  setSetting(key, value) {
    run('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [key, String(value)]);
  },

  getAllSettings() {
    const rows = queryAll('SELECT * FROM settings');
    const obj = {};
    for (const r of rows) obj[r.key] = r.value;
    return obj;
  },

  getTodayStats() {
    const row = queryOne(`
      SELECT COUNT(*) as count, COALESCE(SUM(actual_duration), 0) as total_seconds
      FROM sessions
      WHERE type = 'work' AND completed = 1
      AND date(started_at) = date('now','localtime')
    `);
    return { count: row.count, totalSeconds: row.total_seconds };
  },
};
