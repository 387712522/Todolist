const Database = require('better-sqlite3');

let _db = null;

/* ---------- 时间工具 ---------- */
function pad(n) { return String(n).padStart(2, '0'); }
function nowStr(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/* ---------- 初始化 ---------- */
function init(dbPath) {
  _db = new Database(dbPath);
  _db.pragma('journal_mode = WAL');
  _db.pragma('foreign_keys = ON');
  _db.exec(`
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
    );
    CREATE TABLE IF NOT EXISTS tags (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
    );
    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      priority TEXT NOT NULL DEFAULT '中',
      due_date TEXT,
      category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
      status TEXT NOT NULL DEFAULT '未开始',
      progress_note TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
      completed_at TEXT,
      deleted_at TEXT
    );
    CREATE TABLE IF NOT EXISTS task_tags (
      task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
      tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
      PRIMARY KEY (task_id, tag_id)
    );
    CREATE TABLE IF NOT EXISTS subtasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      done INTEGER NOT NULL DEFAULT 0,
      sort INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
    );
    CREATE TABLE IF NOT EXISTS task_images (
      id TEXT PRIMARY KEY,
      task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
      mime TEXT NOT NULL,
      width INTEGER NOT NULL,
      height INTEGER NOT NULL,
      data BLOB NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
    );
    CREATE INDEX IF NOT EXISTS idx_task_images_task ON task_images(task_id);
    CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
    CREATE INDEX IF NOT EXISTS idx_tasks_priority ON tasks(priority);
    CREATE INDEX IF NOT EXISTS idx_tasks_due_date ON tasks(due_date);
    CREATE INDEX IF NOT EXISTS idx_tasks_completed_at ON tasks(completed_at);
    CREATE INDEX IF NOT EXISTS idx_tasks_created_at ON tasks(created_at);
    CREATE INDEX IF NOT EXISTS idx_subtasks_task ON subtasks(task_id);
  `);
  seed();
}

function seed() {
  const ensureTag = _db.prepare("INSERT OR IGNORE INTO tags (name) VALUES (?)");
  for (const t of ['工作', '生活', '学习']) ensureTag.run(t);
  // 旧版内置"未分类"迁移：相关任务分类置空并移除该分类
  _db.prepare("UPDATE tasks SET category_id = NULL WHERE category_id IN (SELECT id FROM categories WHERE name = '未分类')").run();
  _db.prepare("DELETE FROM categories WHERE name = '未分类'").run();
  // 旧版仅日期的截止日期迁移为日期+时间（截止时刻按当天 23:59:59）
  _db.prepare("UPDATE tasks SET due_date = due_date || ' 23:59:59' WHERE due_date IS NOT NULL AND length(due_date) = 10").run();
  // 状态「未完成」统一更名为「未开始」
  _db.prepare("UPDATE tasks SET status = '未开始' WHERE status = '未完成'").run();
}

/* ---------- 截止日期归一化：统一为 'YYYY-MM-DD HH:MM:SS' ---------- */
function normDueDate(v) {
  if (!v) return null;
  const s = String(v).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s + ' 23:59:59';       // 仅日期（兼容旧数据/导入）
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(s)) return s + ':00'; // 精确到分钟
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(s)) return s;   // 完整格式
  return null; // 非法格式视为无期限
}

/* ---------- 行 → Task 映射 ---------- */
function allTaskTags() {
  return _db.prepare(`
    SELECT tt.task_id, t.name FROM task_tags tt
    JOIN tags t ON t.id = tt.tag_id ORDER BY t.id`).all();
}
function allSubtasks() {
  return _db.prepare('SELECT id, task_id, title, done FROM subtasks ORDER BY sort, id').all();
}
function rowsToTasks(rows) {
  const byTask = {};
  for (const r of allTaskTags()) (byTask[r.task_id] ??= []).push(r.name);
  const subByTask = {};
  for (const s of allSubtasks()) (subByTask[s.task_id] ??= []).push({ id: s.id, title: s.title, done: !!s.done });
  return rows.map(r => ({
    id: r.id,
    title: r.title,
    priority: r.priority,
    dueDate: r.due_date,
    category: r.category_name || '',
    tags: byTask[r.id] || [],
    subtasks: subByTask[r.id] || [],
    status: r.status,
    progressNote: r.progress_note || '',
    notes: r.notes || '',
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    completedAt: r.completed_at,
    deletedAt: r.deleted_at,
  }));
}
function getTaskRaw(id) {
  return _db.prepare(`
    SELECT t.*, c.name AS category_name FROM tasks t
    LEFT JOIN categories c ON c.id = t.category_id
    WHERE t.id = ?`).get(id);
}
function getTask(id) {
  const row = getTaskRaw(id);
  return row ? rowsToTasks([row])[0] : null;
}

/* ---------- 任务 CRUD ---------- */
function listTasks({ status, priority, keyword, trash } = {}) {
  let sql = `SELECT t.*, c.name AS category_name FROM tasks t
             LEFT JOIN categories c ON c.id = t.category_id WHERE 1=1`;
  const args = [];
  if (trash) sql += ' AND t.deleted_at IS NOT NULL';
  else sql += ' AND t.deleted_at IS NULL';
  if (status) { sql += ' AND t.status = ?'; args.push(status); }
  if (priority) { sql += ' AND t.priority = ?'; args.push(priority); }
  if (keyword) { sql += " AND (t.title LIKE ? OR t.notes LIKE ?)"; args.push(`%${keyword}%`, `%${keyword}%`); }
  sql += ' ORDER BY t.id DESC';
  return rowsToTasks(_db.prepare(sql).all(...args));
}

const ensureCategory = name => {
  if (!name) return null; // 分类默认为空，不再自动归入"未分类"
  _db.prepare("INSERT OR IGNORE INTO categories (name) VALUES (?)").run(name);
  return _db.prepare('SELECT id FROM categories WHERE name = ?').get(name).id;
};
const ensureTag = name => {
  _db.prepare("INSERT OR IGNORE INTO tags (name) VALUES (?)").run(name);
  return _db.prepare('SELECT id FROM tags WHERE name = ?').get(name).id;
};

function setTaskTags(taskId, tagNames) {
  _db.prepare('DELETE FROM task_tags WHERE task_id = ?').run(taskId);
  const ins = _db.prepare('INSERT OR IGNORE INTO task_tags (task_id, tag_id) VALUES (?, ?)');
  for (const name of tagNames || []) ins.run(taskId, ensureTag(name));
}

/* ---------- 子任务 ---------- */
/* 每个任务的子任务数量上限 */
const MAX_SUBTASKS = 50;
/* 整体替换某任务的子任务（新增/编辑弹窗保存、JSON/Excel 导入用），超出上限的部分截断 */
function setSubtasks(taskId, list) {
  _db.prepare('DELETE FROM subtasks WHERE task_id = ?').run(taskId);
  const ins = _db.prepare('INSERT INTO subtasks (task_id, title, done, sort) VALUES (?, ?, ?, ?)');
  (list || []).slice(0, MAX_SUBTASKS).forEach((s, i) => {
    if (s && s.title && String(s.title).trim()) ins.run(taskId, String(s.title).trim(), s.done ? 1 : 0, i);
  });
}
function addSubtask(taskId, title) {
  const t = String(title || '').trim();
  if (!t) throw new Error('子任务标题不能为空');
  const count = _db.prepare('SELECT COUNT(*) c FROM subtasks WHERE task_id = ?').get(taskId).c;
  if (count >= MAX_SUBTASKS) throw new Error(`子任务最多 ${MAX_SUBTASKS} 条`);
  const sort = (_db.prepare('SELECT COALESCE(MAX(sort), -1) m FROM subtasks WHERE task_id = ?').get(taskId).m) + 1;
  const info = _db.prepare('INSERT INTO subtasks (task_id, title, done, sort) VALUES (?, ?, 0, ?)').run(taskId, t, sort);
  return { id: info.lastInsertRowid, title: t, done: false };
}
function setSubtaskDone(id, done) {
  _db.prepare('UPDATE subtasks SET done = ? WHERE id = ?').run(done ? 1 : 0, id);
}
function deleteSubtask(id) {
  _db.prepare('DELETE FROM subtasks WHERE id = ?').run(id);
}
/* 主任务完成/恢复时批量同步子任务完成状态 */
function markAllSubtasksDone(taskId, done) {
  _db.prepare('UPDATE subtasks SET done = ? WHERE task_id = ?').run(done ? 1 : 0, taskId);
}

/* ---------- 任务图片（备注 / 进展中的粘贴截图） ---------- */
const IMAGE_ID_RE = /^[A-Za-z0-9_-]{8,64}$/;
const IMAGE_TOKEN_RE = /\[\[img:([A-Za-z0-9_-]{8,64})\|(\d{1,4})x(\d{1,4})\]\]/g;
const ALLOWED_IMAGE_MIME = new Set(['image/png', 'image/jpeg', 'image/gif', 'image/webp']);
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const DATA_URL_RE = /^data:(image\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/i;

function imageIdsIn(text) {
  return [...String(text || '').matchAll(IMAGE_TOKEN_RE)].map(m => m[1]);
}
function normImageSize(v, fallback) {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n > 0 && n <= 10000 ? n : fallback;
}
function assertImageMagic(buf, mime) {
  const png = buf.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const jpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const gif = buf.subarray(0, 3).toString('ascii') === 'GIF';
  const webp = buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP';
  const ok = (mime === 'image/png' && png) || (mime === 'image/jpeg' && jpeg)
    || (mime === 'image/gif' && gif) || (mime === 'image/webp' && webp);
  if (!ok) throw new Error('图片内容无效或已损坏');
}
function parseImageInput(img) {
  if (!img || !IMAGE_ID_RE.test(String(img.id || ''))) throw new Error('图片标识无效');
  const m = DATA_URL_RE.exec(String(img.dataUrl || ''));
  if (!m || !ALLOWED_IMAGE_MIME.has(m[1].toLowerCase())) throw new Error('仅支持 PNG / JPEG / GIF / WebP 图片');
  const buf = Buffer.from(m[2].replace(/\s+/g, ''), 'base64');
  if (!buf.length || buf.length > MAX_IMAGE_BYTES) throw new Error('单张图片不能超过 10MB');
  const mime = m[1].toLowerCase();
  assertImageMagic(buf, mime);
  return { id: img.id, mime, width: normImageSize(img.width, 600), height: normImageSize(img.height, 400), buffer: buf };
}
function parseStoredImage(img) {
  if (!img || !IMAGE_ID_RE.test(String(img.id || ''))) throw new Error('备份中的图片标识无效');
  const mime = String(img.mime || '').toLowerCase();
  if (!ALLOWED_IMAGE_MIME.has(mime)) throw new Error('备份中包含不支持的图片格式');
  const buf = Buffer.from(String(img.dataBase64 || '').replace(/\s+/g, ''), 'base64');
  if (!buf.length || buf.length > MAX_IMAGE_BYTES) throw new Error('备份中的图片过大或已损坏');
  assertImageMagic(buf, mime);
  return { id: img.id, mime, width: normImageSize(img.width, 600), height: normImageSize(img.height, 400), buffer: buf };
}
/* 以文本中的图片标记为准：新增引用图片，清理已移除的图片 */
function syncTaskImages(taskId, images, texts) {
  const ids = new Set([...imageIdsIn(texts.notes), ...imageIdsIn(texts.progressNote)]);
  const ins = _db.prepare('INSERT OR IGNORE INTO task_images (id, task_id, mime, width, height, data) VALUES (?, ?, ?, ?, ?, ?)');
  for (const img of Array.isArray(images) ? images : []) {
    if (!ids.has(img?.id)) continue;
    const p = parseImageInput(img);
    ins.run(p.id, taskId, p.mime, p.width, p.height, p.buffer);
  }
  const del = _db.prepare('DELETE FROM task_images WHERE task_id = ? AND id = ?');
  for (const row of _db.prepare('SELECT id FROM task_images WHERE task_id = ?').all(taskId)) {
    if (!ids.has(row.id)) del.run(taskId, row.id);
  }
}
function getTaskImages(taskId) {
  const rows = _db.prepare('SELECT id, mime, width, height, data FROM task_images WHERE task_id = ?').all(taskId);
  const map = {};
  for (const r of rows) {
    map[r.id] = {
      mime: r.mime, width: r.width, height: r.height,
      dataUrl: `data:${r.mime};base64,${r.data.toString('base64')}`,
    };
  }
  return map;
}

function createTask(data) {
  /* 时间字段：导入场景可显式传入 createdAt/completedAt/updatedAt 保持原值；
     未传入时按默认规则（创建/更新=当前时间；状态为已完成且未给 completedAt → 当前时间） */
  const completed = data.completedAt || (data.status === '已完成' ? nowStr() : null);
  const created = data.createdAt || nowStr();
  const updated = data.updatedAt || data.createdAt || nowStr();
  return _db.transaction(() => {
    const catId = ensureCategory(data.category);
    const info = _db.prepare(`
      INSERT INTO tasks (title, priority, due_date, category_id, status, progress_note, notes, created_at, updated_at, completed_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(data.title, data.priority || '中', normDueDate(data.dueDate), catId,
      data.status || '未开始', data.progressNote || '', data.notes || '', created, updated, completed);
    const id = info.lastInsertRowid;
    setTaskTags(id, data.tags);
    syncTaskImages(id, data.images, { notes: data.notes, progressNote: data.progressNote });
    if (Array.isArray(data.subtasks)) {
      // 主任务创建即为已完成 → 子任务全部同步为完成
      setSubtasks(id, data.subtasks.map(s => ({ ...s, done: data.status === '已完成' ? true : !!s.done })));
    }
    return getTask(id);
  })();
}

function updateTask(id, data) {
  const old = getTaskRaw(id);
  if (!old) throw new Error('任务不存在');
  const becomingDone = data.status === '已完成' && old.status !== '已完成';
  const completedAt =
    data.status === '已完成' && old.status !== '已完成' ? nowStr()
    : data.status !== '已完成' ? null
    : old.completed_at;
  return _db.transaction(() => {
    const catId = ensureCategory(data.category);
    _db.prepare(`
      UPDATE tasks SET title=?, priority=?, due_date=?, category_id=?, status=?,
        progress_note=?, notes=?, updated_at=datetime('now','localtime'), completed_at=?
      WHERE id=?
    `).run(data.title, data.priority || '中', normDueDate(data.dueDate), catId,
      data.status || '未开始', data.progressNote || '', data.notes || '', completedAt, id);
    setTaskTags(id, data.tags);
    syncTaskImages(id, data.images, { notes: data.notes, progressNote: data.progressNote });
    if (Array.isArray(data.subtasks)) {
      // 主任务状态改为已完成 → 子任务自动全部同步为完成
      setSubtasks(id, data.subtasks.map(s => ({ ...s, done: becomingDone ? true : !!s.done })));
    }
    return getTask(id);
  })();
}

function setPriority(id, priority) {
  _db.prepare("UPDATE tasks SET priority=?, updated_at=datetime('now','localtime') WHERE id=?").run(priority, id);
  return getTask(id);
}

function toggleStatus(id) {
  const old = getTaskRaw(id);
  if (!old) throw new Error('任务不存在');
  const next = { '未开始': '进行中', '进行中': '已完成', '已完成': '未开始', '挂起': '进行中' }[old.status];
  const completedAt = next === '已完成' ? nowStr() : null;
  _db.prepare("UPDATE tasks SET status=?, completed_at=?, updated_at=datetime('now','localtime') WHERE id=?")
    .run(next, completedAt, id);
  if (next === '已完成') markAllSubtasksDone(id, 1); // 状态点轮换到已完成 → 子任务全部同步完成
  return getTask(id);
}

/* ---------- 回收站 ---------- */
function trashTask(id) {
  _db.prepare("UPDATE tasks SET deleted_at=datetime('now','localtime') WHERE id=?").run(id);
}
function restoreTask(id) {
  _db.prepare("UPDATE tasks SET deleted_at=NULL WHERE id=?").run(id);
}
function purgeTask(id) {
  _db.prepare('DELETE FROM subtasks WHERE task_id=?').run(id);
  _db.prepare('DELETE FROM task_tags WHERE task_id=?').run(id);
  _db.prepare('DELETE FROM tasks WHERE id=?').run(id);
}
function emptyTrash() {
  const rows = _db.prepare('SELECT id FROM tasks WHERE deleted_at IS NOT NULL').all();
  _db.prepare('DELETE FROM task_tags WHERE task_id IN (SELECT id FROM tasks WHERE deleted_at IS NOT NULL)').run();
  _db.prepare('DELETE FROM tasks WHERE deleted_at IS NOT NULL').run();
  return rows.length;
}

/* ---------- 供导入 / 测试使用的内部接口 ---------- */
function transactionImport(fn) {
  return _db.transaction(fn)();
}
function purgeAllTasks() {
  _db.prepare('DELETE FROM task_tags').run();
  _db.prepare('DELETE FROM tasks').run();
}

/* ---------- 标签 / 分类 ---------- */
function listTags() { return _db.prepare('SELECT id, name FROM tags ORDER BY id').all(); }
function createTag(name) {
  const dup = _db.prepare('SELECT id FROM tags WHERE name=?').get(name);
  if (dup) throw new Error(`标签「${name}」已存在`);
  const info = _db.prepare('INSERT INTO tags (name) VALUES (?)').run(name);
  return { id: info.lastInsertRowid, name };
}
function deleteTag(id) { _db.prepare('DELETE FROM tags WHERE id=?').run(id); } // task_tags 级联解除关联

function listCategories() { return _db.prepare('SELECT id, name FROM categories ORDER BY id').all(); }
function createCategory(name) {
  const dup = _db.prepare('SELECT id FROM categories WHERE name=?').get(name);
  if (dup) throw new Error(`分类「${name}」已存在`);
  const info = _db.prepare('INSERT INTO categories (name) VALUES (?)').run(name);
  return { id: info.lastInsertRowid, name };
}
function deleteCategory(id) {
  const c = _db.prepare('SELECT name FROM categories WHERE id=?').get(id);
  if (!c) throw new Error('分类不存在');
  // ON DELETE SET NULL：该分类下任务 category_id 置空（分类显示为空）
  _db.prepare('DELETE FROM categories WHERE id=?').run(id);
}

/* ---------- 统计 ---------- */
function statsOverview() {
  const today = nowStr().slice(0, 10);
  const one = sql => _db.prepare(sql).get().n;
  return {
    total: one('SELECT COUNT(*) n FROM tasks WHERE deleted_at IS NULL'),
    todo: one("SELECT COUNT(*) n FROM tasks WHERE deleted_at IS NULL AND status='未开始'"),
    doing: one("SELECT COUNT(*) n FROM tasks WHERE deleted_at IS NULL AND status='进行中'"),
    done: one("SELECT COUNT(*) n FROM tasks WHERE deleted_at IS NULL AND status='已完成'"),
    createdToday: one(`SELECT COUNT(*) n FROM tasks WHERE deleted_at IS NULL AND substr(created_at,1,10)='${today}'`),
    completedToday: one(`SELECT COUNT(*) n FROM tasks WHERE deleted_at IS NULL AND substr(completed_at,1,10)='${today}'`),
  };
}
function statsDaily(days) {
  const padD = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const collect = field => {
    const map = {};
    for (const r of _db.prepare(
      `SELECT substr(${field},1,10) d, COUNT(*) n FROM tasks WHERE deleted_at IS NULL AND ${field} IS NOT NULL GROUP BY d`).all())
      map[r.d] = r.n;
    return map;
  };
  const cMap = collect('created_at'), fMap = collect('completed_at');
  const build = (map, n) => {
    const arr = [];
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const key = padD(d);
      arr.push({ date: key, count: map[key] || 0 });
    }
    return arr;
  };
  return { created: build(cMap, days), completed: build(fMap, days) };
}

/* ---------- JSON 备份 / 恢复 ---------- */
function exportJSON() {
  const images = _db.prepare(`
    SELECT i.id, i.task_id, i.mime, i.width, i.height, i.data
    FROM task_images i JOIN tasks t ON t.id = i.task_id
    WHERE t.deleted_at IS NULL`).all().map(r => ({
      id: r.id, taskId: r.task_id, mime: r.mime, width: r.width, height: r.height,
      dataBase64: r.data.toString('base64'),
    }));
  return {
    exportedAt: nowStr(),
    tags: listTags(), categories: listCategories(),
    tasks: listTasks(), images,
  };
}
function importJSON(data) {
  if (!data || !Array.isArray(data.tasks)) throw new Error('不是本应用导出的 JSON 备份文件');
  _db.transaction(() => {
    _db.prepare('DELETE FROM task_tags').run();
    _db.prepare('DELETE FROM tasks').run();
    _db.prepare('DELETE FROM tags').run();
    _db.prepare('DELETE FROM categories').run();
    for (const c of data.categories || []) _db.prepare('INSERT OR IGNORE INTO categories (name) VALUES (?)').run(c.name);
    const idMap = new Map();
    for (const t of data.tasks) {
      const catId = t.category ? _db.prepare('SELECT id FROM categories WHERE name=?').get(t.category)?.id ?? null : null;
      const info = _db.prepare(`
        INSERT INTO tasks (title, priority, due_date, category_id, status, progress_note, notes,
          created_at, updated_at, completed_at, deleted_at)
        VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
        .run(t.title, t.priority || '中', t.dueDate || null, catId,
          t.status || '未开始', t.progressNote || '', t.notes || '',
          t.createdAt || nowStr(), t.updatedAt || t.createdAt || nowStr(),
          t.completedAt || null, t.deletedAt || null);
      idMap.set(t.id, info.lastInsertRowid);
      setTaskTags(info.lastInsertRowid, t.tags || []);
      if (Array.isArray(t.subtasks)) setSubtasks(info.lastInsertRowid, t.subtasks);
    }
    const insImg = _db.prepare('INSERT OR IGNORE INTO task_images (id, task_id, mime, width, height, data) VALUES (?, ?, ?, ?, ?, ?)');
    for (const img of data.images || []) {
      const taskId = idMap.get(img?.taskId);
      if (!taskId) continue;
      const p = parseStoredImage(img);
      insImg.run(p.id, taskId, p.mime, p.width, p.height, p.buffer);
    }
  })();
  return { success: data.tasks.length };
}

module.exports = {
  init, nowStr,
  listTasks, getTask, getTaskImages, createTask, updateTask, setPriority, toggleStatus,
  trashTask, restoreTask, purgeTask, emptyTrash, transactionImport, purgeAllTasks,
  listTags, createTag, deleteTag, listCategories, createCategory, deleteCategory,
  addSubtask, setSubtaskDone, deleteSubtask, setSubtasks,
  statsOverview, statsDaily, exportJSON, importJSON,
};
