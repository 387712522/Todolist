const ExcelJS = require('exceljs');

const PRI = ['急', '高', '中', '低'];
const STATUS = ['未开始', '进行中', '已完成'];
const HEADERS = ['标题', '重要程度', '截止日期', '分类', '标签', '状态', '进展记录', '备注', '创建时间', '完成时间', '更新时间'];

/* ---------- 导出 ---------- */
async function exportExcel(db, filePath) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('任务');
  ws.columns = HEADERS.map(h => ({ header: h, width: h === '标题' || h === '进展记录' ? 36 : h === '备注' ? 24 : 14 }));
  ws.getRow(1).font = { bold: true };
  ws.views = [{ state: 'frozen', ySplit: 1 }];

  for (const t of db.listTasks()) {
    ws.addRow([
      t.title, t.priority, t.dueDate || '', t.category,
      t.tags.join('、'), t.status, t.progressNote || '', t.notes || '',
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
function normDate(v) {
  if (v == null || v === '') return null;
  if (v instanceof Date) {
    const p = n => String(n).padStart(2, '0');
    return `${v.getFullYear()}-${p(v.getMonth() + 1)}-${p(v.getDate())} 23:59:59`;
  }
  const s = String(v).trim();
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(s)) return s;
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(s)) return s + ':00';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s + ' 23:59:59';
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
      status: String(get(6) ?? '').trim(),
      progressNote: String(get(7) ?? '').trim(),
      notes: String(get(8) ?? '').trim(),
      createdAt: get(9) ? normDate(get(9)) : null,
      completedAt: normDate(get(10)),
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
      });
      success++;
    }
  });
  return { success, skipped };
}

module.exports = { exportExcel, importExcel };
