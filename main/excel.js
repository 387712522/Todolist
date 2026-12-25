const ExcelJS = require('exceljs');

const PRI = ['急', '高', '中', '低'];
const STATUS = ['未开始', '进行中', '挂起', '已完成'];
const HEADERS = ['标题', '重要程度', '截止日期', '分类', '标签', '子任务', '状态', '进展记录', '备注', '创建时间', '完成时间', '更新时间'];

/* 子任务序列化：✓ 已完成；○ 未完成，分号分隔 */
const subText = subs => (subs || []).map(s => `${s.done ? '✓' : '○'} ${s.title}`).join('；');
/* 图片标记在 Excel 中以占位文字呈现，避免 base64 撑爆单元格 */
const plainText = s => String(s || '').replace(/\[\[img:[A-Za-z0-9_-]{8,64}\|\d{1,4}x\d{1,4}\]\]/g, '[图片]');
/* 子任务解析：兼容 ✓/√/☑ 为完成，○/无标记为未完成 */
function parseSubtasks(v) {
  const s = String(v ?? '').trim();
  if (!s) return [];
  return s.split(/[；;\n]+/).map(x => x.trim()).filter(Boolean).map(item => {
    const m = item.match(/^([✓√☑○◯☐]?)\s*(.+)$/);
    return { title: (m[2] || '').trim(), done: /[✓√☑]/.test(m[1] || '') };
  }).filter(x => x.title);
}

/* ---------- 导出 ---------- */
async function exportExcel(db, filePath) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('任务');
  ws.columns = HEADERS.map(h => ({ header: h, width: h === '标题' || h === '进展记录' ? 36 : h === '备注' || h === '子任务' ? 24 : 14 }));
  ws.getRow(1).font = { bold: true };
  ws.views = [{ state: 'frozen', ySplit: 1 }];

  for (const t of db.listTasks()) {
    ws.addRow([
      t.title, t.priority, t.dueDate || '', t.category,
      t.tags.join('、'), subText(t.subtasks), t.status, plainText(t.progressNote), plainText(t.notes),
      t.createdAt || '', t.completedAt || '', t.updatedAt || '',
    ]);
  }
  const tagSheet = wb.addWorksheet('标签池');
  tagSheet.columns = [{ header: '标签', width: 20 }];
  tagSheet.getRow(1).font = { bold: true };
  for (const t of db.listTags()) tagSheet.addRow([t.name]);

  const catSheet = wb.addWorksheet('分类池');
  catSheet.columns = [{ header: '分类', width: 20 }];
  catSheet.getRow(1).font = { bold: true };
  for (const c of db.listCategories()) catSheet.addRow([c.name]);

  await wb.xlsx.writeFile(filePath);
  return filePath;
}

/* ---------- 导入 ---------- */
/* 日期归一化；keepTime=true 用于创建/完成/更新时间（保留 Excel 单元格中的时分秒，如 2026-11-30 15:20:30） */
function normDate(v, keepTime = false) {
  if (v == null || v === '') return null;
  if (v instanceof Date) {
    const p = n => String(n).padStart(2, '0');
    const d = `${v.getFullYear()}-${p(v.getMonth() + 1)}-${p(v.getDate())}`;
    if (keepTime) return `${d} ${p(v.getHours())}:${p(v.getMinutes())}:${p(v.getSeconds())}`;
    return `${d} 23:59:59`;
  }
  const s = String(v).trim();
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(s)) return s;
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(s)) return s + ':00';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s + (keepTime ? ' 00:00:00' : ' 23:59:59');
  return null;
}

async function importExcel(db, filePath, mode) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(filePath);
  const ws = wb.getWorksheet('任务');
  if (!ws) throw new Error('不是本应用导出的 Excel 文件（缺少"任务"工作表）');

  const rows = [];
  ws.eachRow((row, num) => {
    if (num === 1) return; // 跳过表头
    const v = row.values || [];
    const get = i => (v[i] && v[i].text !== undefined ? v[i].text : v[i]);
    rows.push({
      title: String(get(1) ?? '').trim(),
      priority: String(get(2) ?? '').trim(),
      dueDate: normDate(get(3)),
      category: String(get(4) ?? '').trim(),
      tags: String(get(5) ?? '').split(/[、,，]/).map(s => s.trim()).filter(Boolean),
      subtasks: parseSubtasks(get(6)),
      status: String(get(7) ?? '').trim(),
      progressNote: String(get(8) ?? '').trim(),
      notes: String(get(9) ?? '').trim(),
      createdAt: normDate(get(10), true),
      completedAt: normDate(get(11), true),
      updatedAt: normDate(get(12), true),
    });
  });

  let success = 0, skipped = 0;
  if (mode === '覆盖导入') {
    db.purgeAllTasks();
  }
  db.transactionImport(() => {
    for (const r of rows) {
      if (!r.title) { skipped++; continue; }
      db.createTask({
        title: r.title,
        priority: PRI.includes(r.priority) ? r.priority : '中',
        dueDate: r.dueDate,
        category: r.category || '未分类',
        tags: r.tags,
        status: STATUS.includes(r.status) ? r.status : '未开始',
        progressNote: r.progressNote,
        notes: r.notes,
        subtasks: r.subtasks,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
        completedAt: r.completedAt,
      });
      success++;
    }
  });
  return { success, skipped };
}

module.exports = { exportExcel, importExcel };
