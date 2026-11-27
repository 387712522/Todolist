const { app, BrowserWindow, dialog, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const db = require('./db');
const ipc = require('./ipc');

let win = null;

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
    db.init(path.join(DATA_DIR, 'todo.db'));
    ipc.register(db, dialog);
    createWindow();
  } catch (err) {
    dialog.showErrorBox('启动失败', '数据库初始化失败：' + err.message + '\n请关闭应用后重试。');
    app.quit();
  }
});

app.on('window-all-closed', () => app.quit());
