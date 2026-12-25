/* ============ 数据访问层：包装 todoAPI，维护内存缓存 ============ */
const state = {
  tasks: [],          // 未删除任务
  deletedTasks: [],   // 回收站任务
  tags: [],           // [{id,name}]
  categories: [],     // [{id,name}]
};

async function reloadTasks() {
  const [tasks, trash] = await Promise.all([
    window.todoAPI.tasks.list(),
    window.todoAPI.tasks.listTrash(),
  ]);
  state.tasks = tasks;
  state.deletedTasks = trash;
}
async function reloadTagsCats() {
  const [tags, cats] = await Promise.all([
    window.todoAPI.tags.list(),
    window.todoAPI.categories.list(),
  ]);
  state.tags = tags;
  state.categories = cats;
}
async function reloadAll() {
  await Promise.all([reloadTasks(), reloadTagsCats()]);
}

/* 所有写操作后调用：刷新缓存并重绘 */
async function afterWrite() {
  await reloadAll();
  renderAll();
  if (currentView === 'stats') renderStats();
  if (typeof scheduleAutoMarkdownSync === 'function') scheduleAutoMarkdownSync();
}

const tagNames = () => state.tags.map(t => t.name);
const catNames = () => state.categories.map(c => c.name);
