const excel = require('./excel');
const path = require('path');
const { app } = require('electron');

function register(db, dialog, markdown) {
  const handlers = {
    'app:version': () => app.getVersion(),
    'tasks:list': (e, opts) => db.listTasks(opts),
    'tasks:listTrash': () => db.listTasks({ trash: true }),
    'tasks:create': (e, data) => db.createTask(data),
    'tasks:update': (e, id, data) => db.updateTask(id, data),
    'tasks:setPriority': (e, id, priority) => db.setPriority(id, priority),
    'tasks:toggleStatus': (e, id) => db.toggleStatus(id),
    'tasks:trash': (e, id) => db.trashTask(id),
    'tasks:restore': (e, id) => db.restoreTask(id),
    'tasks:purge': (e, id) => db.purgeTask(id),
    'tasks:emptyTrash': () => db.emptyTrash(),
    'images:forTask': (e, taskId) => db.getTaskImages(taskId),

    'tags:list': () => db.listTags(),
    'tags:create': (e, name) => db.createTag(name),
    'tags:delete': (e, id) => db.deleteTag(id),
    'categories:list': () => db.listCategories(),
    'categories:create': (e, name) => db.createCategory(name),
    'categories:delete': (e, id) => db.deleteCategory(id),

    'subtasks:add': (e, taskId, title) => db.addSubtask(taskId, title),
    'subtasks:setDone': (e, id, done) => db.setSubtaskDone(id, done),
    'subtasks:delete': (e, id) => db.deleteSubtask(id),

    'stats:overview': () => db.statsOverview(),
    'stats:daily': (e, days) => db.statsDaily(days),

    'data:exportJSON': async () => {
      const { filePath, canceled } = await dialog.showSaveDialog({
        title: '导出 JSON 备份',
        defaultPath: `todo-备份-${stamp()}.json`,
        filters: [{ name: 'JSON', extensions: ['json'] }],
      });
      if (canceled || !filePath) return { canceled: true };
      require('fs').writeFileSync(filePath, JSON.stringify(db.exportJSON(), null, 2), 'utf8');
      return { canceled: false, filePath };
    },
    'data:importJSON': async () => {
      const { filePaths, canceled } = await dialog.showOpenDialog({
        title: '导入 JSON 备份（覆盖现有数据）',
        filters: [{ name: 'JSON', extensions: ['json'] }],
        properties: ['openFile'],
      });
      if (canceled || !filePaths.length) return { canceled: true };
      const data = JSON.parse(require('fs').readFileSync(filePaths[0], 'utf8'));
      return { canceled: false, ...db.importJSON(data) };
    },
    'data:exportExcel': async () => {
      const { filePath, canceled } = await dialog.showSaveDialog({
        title: '导出 Excel',
        defaultPath: `todo-导出-${stamp()}.xlsx`,
        filters: [{ name: 'Excel', extensions: ['xlsx'] }],
      });
      if (canceled || !filePath) return { canceled: true };
      await excel.exportExcel(db, filePath);
      return { canceled: false, filePath };
    },
    'data:importExcel': async (e, mode) => {
      const { filePaths, canceled } = await dialog.showOpenDialog({
        title: '导入 Excel',
        filters: [{ name: 'Excel', extensions: ['xlsx'] }],
        properties: ['openFile'],
      });
      if (canceled || !filePaths.length) return { canceled: true };
      return { canceled: false, ...await excel.importExcel(db, filePaths[0], mode) };
    },

    'markdown:getConfig': () => markdown.getConfig(),
    'markdown:pickDir': async () => {
      const { filePaths, canceled } = await dialog.showOpenDialog({
        title: '选择 Markdown 导出目录',
        properties: ['openDirectory', 'createDirectory'],
      });
      if (canceled || !filePaths.length) return { canceled: true };
      return { canceled: false, dir: markdown.validateDir(filePaths[0]) };
    },
    'markdown:setConfig': (e, patch) => markdown.setConfig(patch),
    'markdown:sync': () => {
      const res = markdown.sync(db);
      if (res.syncedAt) markdown.setConfig({ lastSyncAt: res.syncedAt });
      return res;
    },
    'markdown:openDir': async () => {
      const dir = markdown.getConfig().dir;
      if (!dir) throw new Error('尚未设置 Markdown 导出目录');
      await markdown.openDir(dir);
      return { ok: true };
    },
  };

  for (const [channel, fn] of Object.entries(handlers)) {
    require('electron').ipcMain.handle(channel, async (event, ...args) => {
      try {
        return { ok: true, data: await fn(event, ...args) };
      } catch (err) {
        return { ok: false, message: err.message || String(err) };
      }
    });
  }
}

function stamp() {
  const d = new Date();
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

module.exports = { register };
