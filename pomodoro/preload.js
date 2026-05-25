const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pomodoroAPI', {
  // Tasks
  listTasks: () => ipcRenderer.invoke('tasks:list'),
  createTask: (name, color) => ipcRenderer.invoke('tasks:create', name, color),
  updateTask: (id, name, color) => ipcRenderer.invoke('tasks:update', id, name, color),
  archiveTask: (id) => ipcRenderer.invoke('tasks:archive', id),
  deleteTask: (id) => ipcRenderer.invoke('tasks:delete', id),

  // Sessions
  createSession: (taskId, type, plannedDuration) =>
    ipcRenderer.invoke('sessions:create', taskId, type, plannedDuration),
  completeSession: (id, actualDuration) =>
    ipcRenderer.invoke('sessions:complete', id, actualDuration),

  // Settings
  getSetting: (key) => ipcRenderer.invoke('settings:get', key),
  setSetting: (key, value) => ipcRenderer.invoke('settings:set', key, value),
  getAllSettings: () => ipcRenderer.invoke('settings:getAll'),

  // Stats
  getTodayStats: () => ipcRenderer.invoke('stats:today'),

  // System
  notify: (title, body) => ipcRenderer.invoke('notify', title, body),
  setTrayTooltip: (text) => ipcRenderer.invoke('tray:setTooltip', text),
});
