/* ============ Markdown 只读镜像导出 ============
   SQLite 仍是唯一数据源；本模块只把任务、图片与年度汇总写入用户指定目录，
   不读取、不监听、不回写 Markdown，避免双向同步冲突。 */

const fs = require('fs');
const path = require('path');
const { shell } = require('electron');

const DEFAULT_CONFIG = {
  enabled: false,
  dir: '',
  includeImages: true,
  excludeTags: [],
  lastSyncAt: null,
};
const MANIFEST = '.todo-md-manifest.json';
const TOKEN_RE = /\[\[img:([A-Za-z0-9_-]{8,64})\|(\d{1,4})x(\d{1,4})\]\]/g;
const MIME_EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp' };

let _configPath = null;

function init(configPath) { _configPath = configPath; }
function nowStamp(d = new Date()) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}
function getConfig() {
  try { return { ...DEFAULT_CONFIG, ...JSON.parse(fs.readFileSync(_configPath, 'utf8')) }; }
  catch { return { ...DEFAULT_CONFIG }; }
}
function saveConfig(cfg) {
  const merged = { ...DEFAULT_CONFIG, ...cfg };
  fs.writeFileSync(_configPath, JSON.stringify(merged, null, 2), 'utf8');
  return merged;
}
function validateDir(dir) {
  if (!dir || typeof dir !== 'string') throw new Error('请先选择 Markdown 导出目录');
  const resolved = path.resolve(dir);
  fs.mkdirSync(resolved, { recursive: true });
  const probe = path.join(resolved, '.todo-write-test');
  fs.writeFileSync(probe, '');
  fs.unlinkSync(probe);
  return resolved;
}
function setConfig(patch) {
  const cur = getConfig();
  const next = { ...cur, ...(patch || {}) };
  if (next.excludeTags && !Array.isArray(next.excludeTags)) {
    next.excludeTags = String(next.excludeTags).split(/[,，、\n]+/).map(s => s.trim()).filter(Boolean);
  }
  next.excludeTags = [...new Set((next.excludeTags || []).map(String).filter(Boolean))];
  if (next.dir) next.dir = validateDir(next.dir);
  else next.enabled = false;
  return saveConfig(next);
}
function openDir(dir) {
  const target = validateDir(dir || getConfig().dir);
  return shell.openPath(target);
}
function safeJoin(root, rel) {
  const base = path.resolve(root);
  const full = path.resolve(base, rel);
  if (full !== base && !full.startsWith(base + path.sep)) throw new Error('非法导出路径');
  return full;
}
function quoteYaml(s) { return JSON.stringify(String(s ?? '')); }
function slugTitle(title) {
  return String(title || '').replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ').trim().slice(0, 40) || '未命名';
}
function fileForTask(t) {
  const day = String(t.createdAt || t.completedAt || '').slice(0, 10).replace(/-/g, '') || '00000000';
  return `tasks/${day}-${String(t.id).padStart(4, '0')}-${slugTitle(t.title)}.md`;
}
function mdLink(rel, label) {
  const url = rel.split('/').map(encodeURIComponent).join('/');
  return `[${String(label).replace(/[\[\]]/g, '\\$&')}](${url})`;
}
function isExcluded(t, excludeTags) {
  const set = new Set((excludeTags || []).map(String));
  return (t.tags || []).some(tag => set.has(tag));
}

/* 把文本中的 [[img:id|WxH]] 标记转换为 Markdown 图片链接或 [图片] 占位 */
function bodyTextToMd(text, imageMap, config, usedImages) {
  const s = String(text || '');
  const map = imageMap || {};
  let out = '', last = 0, m;
  TOKEN_RE.lastIndex = 0;
  while ((m = TOKEN_RE.exec(s))) {
    out += s.slice(last, m.index);
    const id = m[1], w = m[2], h = m[3];
    const img = map[id];
    const ext = img ? MIME_EXT[img.mime] : null;
    if (config.includeImages && img && ext) {
      usedImages.add(`${id}.${ext}`);
      out += `![截图|${w}x${h}](images/${id}.${ext})`;
    } else {
      out += '[图片]';
    }
    last = TOKEN_RE.lastIndex;
  }
  return out + s.slice(last);
}
function snippet(text) {
  return String(text || '').replace(/\s+/g, ' ').trim().slice(0, 300);
}

function taskMarkdown(t, imageMap, config, usedImages) {
  const lines = [
    '---',
    `id: ${Number(t.id) || 0}`,
    `title: ${quoteYaml(t.title)}`,
    `status: ${quoteYaml(t.status)}`,
    `priority: ${quoteYaml(t.priority)}`,
    `created: ${quoteYaml(t.createdAt || '')}`,
    `updated: ${quoteYaml(t.updatedAt || '')}`,
    `completed: ${quoteYaml(t.completedAt || '')}`,
    `due: ${quoteYaml(t.dueDate || '')}`,
    `tags: [${(t.tags || []).map(quoteYaml).join(', ')}]`,
    `category: ${quoteYaml(t.category || '')}`,
    '---',
    '',
    `# ${t.title}`,
    '',
  ];
  const subs = t.subtasks || [];
  if (subs.length) {
    lines.push('## 子任务', '');
    for (const s of subs) lines.push(`- [${s.done ? 'x' : ' '}] ${s.title}`);
    lines.push('');
  }
  const notes = bodyTextToMd(t.notes, imageMap, config, usedImages).trim();
  lines.push('## 备注', '', notes || '无', '');
  const progress = bodyTextToMd(t.progressNote, imageMap, config, usedImages).trim();
  lines.push('## 任务进展', '', progress || '暂无进展记录', '');
  return lines.join('\n') + '\n';
}

function buildIndex(tasks, files, generatedAt, config) {
  const status = {}, monthCreated = {}, monthCompleted = {}, tagCount = {}, catCount = {};
  const bump = (obj, key) => { const k = key || '未填写'; obj[k] = (obj[k] || 0) + 1; };
  for (const t of tasks) {
    bump(status, t.status);
    bump(monthCreated, String(t.createdAt || '').slice(0, 7));
    if (t.completedAt) bump(monthCompleted, String(t.completedAt).slice(0, 7));
    for (const tag of t.tags || []) bump(tagCount, tag);
    bump(catCount, t.category);
  }
  const months = [...new Set([...Object.keys(monthCreated), ...Object.keys(monthCompleted)])].sort().filter(m => m !== '未填写');
  const table = rows => rows.length ? rows.map(r => `| ${r.join(' | ')} |`).join('\n') : '| 暂无 | --- |';
  const lines = [
    '# Todo 清单索引',
    '',
    `> 由 TodoList 自动生成，最后同步：${generatedAt}；仅作只读导出，修改此目录不会回写应用。`,
    '',
    `任务总数：**${tasks.length}**`,
    '',
    '## 状态分布',
    '',
    '| 状态 | 数量 |',
    '| --- | ---: |',
    table(Object.entries(status).map(([k, v]) => [k, v])),
    '',
    '## 按月统计',
    '',
    '| 月份 | 创建 | 完成 |',
    '| --- | ---: | ---: |',
    table(months.map(m => [m, monthCreated[m] || 0, monthCompleted[m] || 0])),
    '',
    '## 标签分布',
    '',
    '| 标签 | 数量 |',
    '| --- | ---: |',
    table(Object.entries(tagCount).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, v])),
    '',
    '## 分类分布',
    '',
    '| 分类 | 数量 |',
    '| --- | ---: |',
    table(Object.entries(catCount).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, v])),
    '',
    '## 任务明细',
    '',
  ];
  const sorted = [...tasks].sort((a, b) => String(b.completedAt || b.createdAt || '').localeCompare(String(a.completedAt || a.createdAt || '')));
  for (const t of sorted) {
    const rel = files.get(t.id);
    if (!rel) continue;
    const meta = [t.status, t.category, t.completedAt ? `完成 ${t.completedAt.slice(0, 10)}` : `创建 ${String(t.createdAt || '').slice(0, 10)}`].filter(Boolean).join(' · ');
    lines.push(`- ${mdLink(rel, t.title)} — ${meta}`);
  }
  if (!sorted.length) lines.push('- 暂无任务');
  if ((config.excludeTags || []).length) {
    lines.push('', `> 已排除标签：${config.excludeTags.join('、')}`);
  }
  return lines.join('\n') + '\n';
}

function buildYearSummary(year, tasks, files, generatedAt) {
  const created = tasks.filter(t => String(t.createdAt || '').startsWith(year));
  const completed = tasks.filter(t => String(t.completedAt || '').startsWith(year));
  const lines = [
    `# ${year} 年度任务汇总`,
    '',
    `> 由 TodoList 自动生成，最后同步：${generatedAt}；AI 总结可先读本文件，再按需查看任务明细。`,
    '',
    `- 当年创建：**${created.length}** 条`,
    `- 当年完成：**${completed.length}** 条`,
    `- 当前未完成任务：**${tasks.filter(t => t.status !== '已完成').length}** 条（含往年创建）`,
    '',
  ];
  const months = [...new Set([...created, ...completed]
    .flatMap(t => [String(t.createdAt || '').slice(0, 7), String(t.completedAt || '').slice(0, 7)])
    .filter(m => m.startsWith(`${year}-`)))].sort();
  for (const month of months) {
    const mCreated = created.filter(t => String(t.createdAt || '').startsWith(month));
    const mCompleted = completed.filter(t => String(t.completedAt || '').startsWith(month));
    const open = mCreated.filter(t => t.status !== '已完成');
    if (!mCreated.length && !mCompleted.length) continue;
    lines.push(`## ${Number(month.slice(5))} 月`, '', `- 创建 ${mCreated.length} / 完成 ${mCompleted.length}`, '');
    if (mCompleted.length) {
      lines.push('### 已完成', '');
      for (const t of mCompleted) {
        const tags = (t.tags || []).length ? ` · 标签：${t.tags.join('、')}` : '';
        lines.push(`- ${mdLink(files.get(t.id), t.title)}（完成：${t.completedAt}）${tags}`);
        const prog = snippet(bodyTextToMd(t.progressNote, {}, { includeImages: false }, new Set()));
        if (prog) lines.push(`  - 进展：${prog}`);
      }
      lines.push('');
    }
    if (open.length) {
      lines.push('### 当月创建、尚未完成', '');
      for (const t of open) {
        lines.push(`- ${mdLink(files.get(t.id), t.title)} · ${t.status}`);
      }
      lines.push('');
    }
  }
  return lines.join('\n') + '\n';
}

function readManifest(dir) {
  try {
    const m = JSON.parse(fs.readFileSync(path.join(dir, MANIFEST), 'utf8'));
    return Array.isArray(m.files) ? m : null;
  } catch { return null; }
}
function writeIfChanged(dir, rel, content) {
  const full = safeJoin(dir, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  if (fs.existsSync(full) && fs.readFileSync(full, 'utf8') === content) return false;
  fs.writeFileSync(full, content, 'utf8');
  return true;
}
function writeImageIfChanged(dir, filename, dataUrl) {
  const m = /^data:image\/(?:png|jpeg|gif|webp);base64,([A-Za-z0-9+/=]+)$/i.exec(String(dataUrl || ''));
  if (!m) return false;
  const buf = Buffer.from(m[1], 'base64');
  const full = safeJoin(dir, `images/${filename}`);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  if (fs.existsSync(full) && fs.statSync(full).size === buf.length) return false;
  fs.writeFileSync(full, buf);
  return true;
}

function sync(db, cfg) {
  const config = cfg || getConfig();
  if (!config.dir) return { disabled: true };
  const dir = validateDir(config.dir);
  const generatedAt = nowStamp();
  const prev = readManifest(dir);
  const tasks = db.listTasks().filter(t => !isExcluded(t, config.excludeTags));
  const files = new Map();
  const imageUrls = new Map();
  const current = new Set();

  for (const t of tasks) {
    const imageMap = db.getTaskImages(t.id);
    const used = new Set();
    const rel = fileForTask(t);
    files.set(t.id, rel);
    writeIfChanged(dir, rel, taskMarkdown(t, imageMap, config, used));
    current.add(rel);
    for (const fname of used) {
      const id = fname.replace(/\.[^.]+$/, '');
      if (imageMap[id]) imageUrls.set(fname, imageMap[id].dataUrl);
    }
  }
  if (config.includeImages) {
    for (const [fname, dataUrl] of imageUrls) {
      writeImageIfChanged(dir, fname, dataUrl);
      current.add(`images/${fname}`);
    }
  }

  current.add('INDEX.md');
  writeIfChanged(dir, 'INDEX.md', buildIndex(tasks, files, generatedAt, config));
  const years = [...new Set(tasks.flatMap(t => [
    String(t.createdAt || '').slice(0, 4), String(t.completedAt || '').slice(0, 4),
  ]).filter(y => /^\d{4}$/.test(y)))];
  for (const year of years) {
    const name = `${year}-年度汇总.md`;
    current.add(name);
    writeIfChanged(dir, name, buildYearSummary(year, tasks, files, generatedAt));
  }

  /* 只清理本应用清单中记录、且当前不再引用的文件，不触碰用户放在目录里的其它文件 */
  if (prev) {
    for (const rel of prev.files || []) {
      if (current.has(rel)) continue;
      try { fs.unlinkSync(safeJoin(dir, rel)); } catch { /* 忽略已不存在 */ }
    }
  }
  fs.writeFileSync(path.join(dir, MANIFEST), JSON.stringify({ version: 1, generatedAt, files: [...current].sort() }, null, 2), 'utf8');
  return { syncedAt: generatedAt, dir, taskCount: tasks.length, fileCount: current.size };
}

module.exports = { init, getConfig, setConfig, validateDir, openDir, sync, buildIndex, buildYearSummary, taskMarkdown, bodyTextToMd, fileForTask };
