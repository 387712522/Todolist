/* ============ 数据管理：JSON / Excel 导入导出 ============ */
const settings = {
  async exportExcel() {
    try {
      const r = await window.todoAPI.data.exportExcel();
      if (!r.canceled) toast(`Excel 已导出：${r.filePath}`);
    } catch (err) { toast('导出失败：' + err.message); }
  },
  async importExcel() {
    const mode = await uiConfirmSelect();
    if (!mode) return;
    try {
      const r = await window.todoAPI.data.importExcel(mode);
      if (!r.canceled) {
        await afterWrite();
        toast(`导入完成：成功 ${r.success} 条，跳过 ${r.skipped} 行`);
      }
    } catch (err) { toast('导入失败：' + err.message); }
  },
  async exportJSON() {
    try {
      const r = await window.todoAPI.data.exportJSON();
      if (!r.canceled) toast(`备份已导出：${r.filePath}`);
    } catch (err) { toast('导出失败：' + err.message); }
  },
  async importJSON() {
    if (!await uiConfirm('导入 JSON 备份', '导入将覆盖现有全部数据（标签/分类/任务），确定继续吗？')) return;
    try {
      const r = await window.todoAPI.data.importJSON();
      if (!r.canceled) {
        await afterWrite();
        toast(`恢复完成：共 ${r.success} 条任务`);
      }
    } catch (err) { toast('导入失败：' + err.message); }
  },
};

/* Excel 导入模式选择（基于迷你对话框的轻量选择） */
async function uiConfirmSelect() {
  const mode = await _miniSelect();
  return mode;
}
function _miniSelect() {
  return new Promise(resolve => {
    $('#miniTitle').textContent = '导入 Excel';
    $('#miniMsg').textContent = '请选择导入方式：';
    $('#miniMsg').style.display = '';
    $('#miniInputRow').style.display = 'none';
    $('#miniOk').textContent = '追加导入';
    const cancel = $('#miniCancel');
    cancel.textContent = '覆盖导入';
    $('#miniMask').classList.add('show');
    const done = val => {
      $('#miniMask').classList.remove('show');
      $('#miniOk').onclick = null; cancel.onclick = null;
      cancel.textContent = '取消';
      resolve(val);
    };
    $('#miniOk').onclick = () => done('追加导入');
    cancel.onclick = () => done('覆盖导入');
  });
}
