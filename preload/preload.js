const { contextBridge, ipcRenderer } = require('electron');

async function call(channel, ...args) {
  const res = await ipcRenderer.invoke(channel, ...args);
  if (!res.ok) throw new Error(res.message);
  return res.data;
}

contextBridge.exposeInMainWorld('todoAPI', {
  app: {
    version: () => call('app:version'),
  },
  tasks: {
    list: opts => call('tasks:list', opts),
    listTrash: () => call('tasks:listTrash'),
    create: data => call('tasks:create', data),
    update: (id, data) => call('tasks:update', id, data),
    setPriority: (id, priority) => call('tasks:setPriority', id, priority),
    toggleStatus: id => call('tasks:toggleStatus', id),
    trash: id => call('tasks:trash', id),
    restore: id => call('tasks:restore', id),
    purge: id => call('tasks:purge', id),
    emptyTrash: () => call('tasks:emptyTrash'),
  },
  images: {
    forTask: taskId => call('images:forTask', taskId),
  },
  tags: {
    list: () => call('tags:list'),
    create: name => call('tags:create', name),
    delete: id => call('tags:delete', id),
  },
  categories: {
    list: () => call('categories:list'),
    create: name => call('categories:create', name),
    delete: id => call('categories:delete', id),
  },
  subtasks: {
    add: (taskId, title) => call('subtasks:add', taskId, title),
    setDone: (id, done) => call('subtasks:setDone', id, done),
    delete: id => call('subtasks:delete', id),
  },
  stats: {
    overview: () => call('stats:overview'),
    daily: days => call('stats:daily', days),
  },
  markdown: {
    getConfig: () => call('markdown:getConfig'),
    pickDir: () => call('markdown:pickDir'),
    setConfig: patch => call('markdown:setConfig', patch),
    sync: () => call('markdown:sync'),
    openDir: () => call('markdown:openDir'),
  },
  data: {
    exportJSON: () => call('data:exportJSON'),
    importJSON: () => call('data:importJSON'),
    exportExcel: () => call('data:exportExcel'),
    importExcel: mode => call('data:importExcel', mode),
  },
  window: {
    minimize: () => ipcRenderer.send('win:minimize'),
    maximize: () => ipcRenderer.send('win:maximize'),
    close: () => ipcRenderer.send('win:close'),
  },
});
