const { app, BrowserWindow, dialog, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const db = require('./db');
const markdown = require('./markdown');
const ipc = require('./ipc');

let win = null;

/* ---------- 单实例锁 ----------
   系统中已运行 TodoList 时再次启动（双击 exe / 开始菜单），
   不打开新窗口，而是唤起已有窗口（还原最小化并置前）。 */
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    if (!win.isVisible()) win.show();
    win.focus();
  });
}

/* 数据目录：打包安装后跟随安装位置（<安装目录>\data）；
   安装到只读目录（如 Program Files）时自动回退到系统 userData 目录；
   开发态直接使用 userData */
function resolveDataDir() {
  if (app.isPackaged) {
    try {
      const dir = path.join(path.dirname(app.getPath('exe')), 'data');
      fs.mkdirSync(dir, { recursive: true });
      const probe = path.join(dir, '.write-test');
      fs.writeFileSync(probe, '');
      fs.unlinkSync(probe);
      return dir;
    } catch { /* 只读目录，回退 */ }
  }
  return app.getPath('userData');
}
const DATA_DIR = resolveDataDir();

/* 安装器"清空原有任务数据"选项处理：
   安装时若用户选择清空，NSIS 会在数据目录写入 reset-data.flag 标记文件；
   应用启动时检测到标记则删除数据库文件（等效清空所有任务数据），随后移除标记 */
function consumeResetFlag() {
  const exeDataDir = path.join(path.dirname(app.getPath('exe')), 'data');
  const flags = [...new Set([
    path.join(DATA_DIR, 'reset-data.flag'),
    path.join(exeDataDir, 'reset-data.flag'),
  ])];
  for (const flag of flags) {
    if (!fs.existsSync(flag)) continue;
    for (const name of ['todo.db', 'todo.db-wal', 'todo.db-shm']) {
      try { fs.unlinkSync(path.join(DATA_DIR, name)); } catch { /* 文件不存在则忽略 */ }
    }
    try { fs.unlinkSync(flag); } catch { /* 忽略 */ }
    break;
  }
}

function loadWindowState() {
  try {
    const file = path.join(DATA_DIR, 'window-state.json');
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch { return null; }
}
function saveWindowState() {
  if (!win || win.isMaximized()) return; // 最大化状态不保存尺寸，还原时用上次的窗口大小
  try {
    const file = path.join(DATA_DIR, 'window-state.json');
    fs.writeFileSync(file, JSON.stringify(win.getBounds()));
  } catch { /* 忽略 */ }
}

function createWindow() {
  const state = loadWindowState() || {};
  win = new BrowserWindow({
    width: state.width || 1100,
    height: state.height || 720,
    x: state.x, y: state.y,
    minWidth: 900, minHeight: 600,
    title: 'Todo 清单',
    icon: path.join(__dirname, '../build/icon.ico'),
    autoHideMenuBar: true,
    frame: false, // 无边框窗口，使用应用内自定义标题栏
    webPreferences: {
      preload: path.join(__dirname, '../preload/preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.loadFile(path.join(__dirname, '../renderer/index.html'));
  win.on('close', saveWindowState);
}

/* 自定义标题栏窗口控制 */
ipcMain.on('win:minimize', () => win && win.minimize());
ipcMain.on('win:maximize', () => win && (win.isMaximized() ? win.unmaximize() : win.maximize()));
ipcMain.on('win:close', () => win && win.close());

app.whenReady().then(() => {
  try {
    consumeResetFlag();
    db.init(path.join(DATA_DIR, 'todo.db'));
    markdown.init(path.join(DATA_DIR, 'markdown-export.json'));
    ipc.register(db, dialog, markdown);
    createWindow();
  } catch (err) {
    dialog.showErrorBox('启动失败', '数据库初始化失败：' + err.message + '\n请关闭应用后重试。');
    app.quit();
  }
});

app.on('window-all-closed', () => app.quit());
