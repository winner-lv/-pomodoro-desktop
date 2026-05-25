const { app, BrowserWindow, Tray, Menu, Notification, ipcMain, nativeImage } = require('electron');
const path = require('path');
const db = require('./db');

let win = null;
let tray = null;
let isQuitting = false;

// ── Tray icon generator ──────────────────────────────────────────
function createTrayIcon() {
  const size = 16;
  const buf = Buffer.alloc(size * size * 4, 0);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - 7.5, dy = y - 7.5;
      if (dx * dx + dy * dy <= 42.25) {
        const i = (y * size + x) * 4;
        buf[i] = 0xE5;
        buf[i + 1] = 0x3E;
        buf[i + 2] = 0x3E;
        buf[i + 3] = 0xFF;
      }
    }
  }
  return nativeImage.createFromBuffer(buf, { width: size, height: size });
}

// ── Window ────────────────────────────────────────────────────────
function createWindow() {
  win = new BrowserWindow({
    width: 700,
    height: 480,
    minWidth: 500,
    minHeight: 360,
    title: '墨言番茄钟',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    show: false,
  });

  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  win.once('ready-to-show', () => win.show());

  win.on('close', (e) => {
    if (!isQuitting) {
      e.preventDefault();
      win.hide();
    }
  });
}

// ── Tray ──────────────────────────────────────────────────────────
function createTray() {
  tray = new Tray(createTrayIcon());
  tray.setToolTip('墨言番茄钟');

  tray.on('click', () => win.isVisible() ? win.hide() : win.show());
  tray.on('right-click', updateTrayMenu);
}

function updateTrayMenu() {
  const alwaysOnTop = db.getSetting('always_on_top') === '1';
  const menu = Menu.buildFromTemplate([
    { label: '显示/隐藏', click: () => win.isVisible() ? win.hide() : win.show() },
    { type: 'separator' },
    { label: '窗口置顶', type: 'checkbox', checked: alwaysOnTop, click: (mi) => {
      win.setAlwaysOnTop(mi.checked);
      db.setSetting('always_on_top', mi.checked ? '1' : '0');
    }},
    { type: 'separator' },
    { label: '退出', click: () => { isQuitting = true; app.quit(); } },
  ]);
  tray.setContextMenu(menu);
}

// ── IPC handlers ──────────────────────────────────────────────────
function setupIPC() {
  ipcMain.handle('tasks:list', () => db.listTasks());
  ipcMain.handle('tasks:create', (_e, name, color) => db.createTask(name, color));
  ipcMain.handle('tasks:update', (_e, id, name, color) => db.updateTask(id, name, color));
  ipcMain.handle('tasks:archive', (_e, id) => db.archiveTask(id));
  ipcMain.handle('tasks:delete', (_e, id) => db.deleteTask(id));

  ipcMain.handle('sessions:create', (_e, taskId, type, plannedDuration) =>
    db.createSession(taskId, type, plannedDuration)
  );
  ipcMain.handle('sessions:complete', (_e, id, actualDuration) =>
    db.completeSession(id, actualDuration)
  );

  ipcMain.handle('settings:get', (_e, key) => db.getSetting(key));
  ipcMain.handle('settings:set', (_e, key, value) => db.setSetting(key, value));
  ipcMain.handle('settings:getAll', () => db.getAllSettings());

  ipcMain.handle('stats:today', () => db.getTodayStats());

  ipcMain.handle('notify', (_e, title, body) => {
    if (Notification.isSupported()) {
      new Notification({ title, body, icon: createTrayIcon() }).show();
    }
  });

  ipcMain.handle('tray:setTooltip', (_e, text) => {
    if (tray) tray.setToolTip(text);
  });
}

// ── App lifecycle ─────────────────────────────────────────────────
app.whenReady().then(async () => {
  await db.init();
  createWindow();
  createTray();
  setupIPC();

  const alwaysOnTop = db.getSetting('always_on_top') === '1';
  if (alwaysOnTop) win.setAlwaysOnTop(true);
});

app.on('window-all-closed', () => {
  // Don't quit on window close — tray keeps it alive
});

app.on('before-quit', () => {
  isQuitting = true;
});
